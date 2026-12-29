import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LeadStatus,
  PaymentStatus,
  Prisma,
  RegistrationPaymentStatus,
  RegistrationStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FilesService } from '../files/files.service';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Permission, permissionsForRoles } from '../types/permission.enum';
import {
  buildPaginatedResult,
  getPaginationParams,
} from '../common/pagination';
import { ListPaymentsQueryDto } from './dto/payment.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
  ) {}

  async list(query: ListPaymentsQueryDto, user: AuthenticatedUser) {
    const canReadAll = permissionsForRoles(user.roles).has(
      Permission.REGISTRATIONS_READ_ALL,
    );
    const { skip, take, page, limit } = getPaginationParams(query);

    const where: Prisma.PaymentWhereInput = {
      registration: {
        deletedAt: null,
        ...(!canReadAll ? { assignedWorkerId: user.id } : {}),
        ...(query.ceremonyId ? { ceremonyId: query.ceremonyId } : {}),
      },
    };
    if (query.status) where.status = query.status;
    if (query.method) where.method = query.method;

    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { bankReference: { contains: q, mode: 'insensitive' } },
        { gatewayOrderId: { contains: q, mode: 'insensitive' } },
        {
          registration: {
            OR: [
              { referenceCode: { contains: q, mode: 'insensitive' } },
              { fullName: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: {
          registration: {
            select: {
              id: true,
              referenceCode: true,
              fullName: true,
              businessName: true,
              phone: true,
              paymentStatus: true,
              registrationStatus: true,
              package: { select: { id: true, name: true } },
              ceremony: { select: { id: true, name: true } },
              assignedWorker: {
                select: {
                  id: true,
                  username: true,
                  workerProfile: { select: { displayName: true } },
                },
              },
            },
          },
          reviewedBy: { select: { id: true, username: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.payment.count({ where }),
    ]);

    const receiptIds = rows
      .map((r) => r.receiptFileId)
      .filter((id): id is string => Boolean(id));
    const files = await this.files.getManyWithUrls(receiptIds);
    const fileMap = new Map(files.map((f) => [f.id, f]));

    const enriched = rows.map((row) => ({
      ...row,
      receipt: row.receiptFileId
        ? (fileMap.get(row.receiptFileId) ?? null)
        : null,
    }));

    return buildPaginatedResult(enriched, total, page, limit);
  }

  async approve(id: string, actorId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: { registration: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status === PaymentStatus.SUCCEEDED) {
      throw new BadRequestException('Payment is already approved');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          reviewedById: actorId,
          reviewedAt: new Date(),
          rejectionReason: null,
        },
      });

      await tx.registration.update({
        where: { id: payment.registrationId },
        data: {
          paymentStatus: RegistrationPaymentStatus.VERIFIED,
          registrationStatus: RegistrationStatus.CONFIRMED,
        },
      });

      if (payment.registration.leadId) {
        await tx.lead.update({
          where: { id: payment.registration.leadId },
          data: { status: LeadStatus.PAID },
        });
      }

      return p;
    });

    await this.audit.record({
      actorId,
      action: 'payments.approve',
      entity: 'Payment',
      entityId: id,
      meta: {
        registrationId: payment.registrationId,
        referenceCode: payment.registration.referenceCode,
        amountCents: payment.amountCents,
      },
    });

    return updated;
  }

  async reject(id: string, reason: string, actorId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: { registration: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status === PaymentStatus.SUCCEEDED) {
      throw new BadRequestException('Cannot reject an already approved payment');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id },
        data: {
          status: PaymentStatus.REJECTED,
          reviewedById: actorId,
          reviewedAt: new Date(),
          rejectionReason: reason.trim(),
        },
      });

      await tx.registration.update({
        where: { id: payment.registrationId },
        data: {
          paymentStatus: RegistrationPaymentStatus.REJECTED,
        },
      });

      return p;
    });

    await this.audit.record({
      actorId,
      action: 'payments.reject',
      entity: 'Payment',
      entityId: id,
      meta: {
        registrationId: payment.registrationId,
        referenceCode: payment.registration.referenceCode,
        reason: reason.trim(),
      },
    });

    return updated;
  }
}
