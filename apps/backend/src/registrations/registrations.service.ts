import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LeadStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RegistrationPaymentStatus,
  RegistrationStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FilesService } from '../files/files.service';
import { AuditService } from '../audit/audit.service';
import { CeremoniesService } from '../ceremonies/ceremonies.service';
import { PayHereService } from '../payments/payhere.service';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Permission, permissionsForRoles } from '../types/permission.enum';
import { normalizePhone } from '../common/phone';
import { buildCsv } from '../common/csv';
import {
  buildPaginatedResult,
  getPaginationParams,
} from '../common/pagination';
import {
  ConfirmPublicReceiptUploadDto,
  ConfirmPublicUploadDto,
  CreateAdminRegistrationDto,
  CreatePublicRegistrationDto,
  InitPublicReceiptUploadDto,
  InitPublicUploadDto,
  ListRegistrationsQueryDto,
  UpdateRegistrationDto,
} from './dto/registration.dto';

@Injectable()
export class RegistrationsService {
  private static readonly EXPORT_CAP = 5000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
    private readonly ceremonies: CeremoniesService,
    private readonly payHere: PayHereService,
  ) {}

  private canReadAll(user: AuthenticatedUser): boolean {
    return permissionsForRoles(user.roles).has(
      Permission.REGISTRATIONS_READ_ALL,
    );
  }

  private async generateReferenceCode(ceremonyId: string): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.registration.count({
      where: { ceremonyId },
    });
    for (let offset = 1; offset <= 20; offset++) {
      const seq = String(count + offset).padStart(4, '0');
      const code = `RBEA-${year}-${seq}`;
      const exists = await this.prisma.registration.findUnique({
        where: { referenceCode: code },
        select: { id: true },
      });
      if (!exists) return code;
    }
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `RBEA-${year}-${Date.now().toString().slice(-4)}${rand}`;
  }

  async initPublicFormUpload(dto: InitPublicUploadDto) {
    return this.files.createUpload({
      visibility: 'private',
      kind: dto.kind,
      filename: dto.filename,
      contentType: dto.contentType,
    });
  }

  async confirmPublicFormUpload(dto: ConfirmPublicUploadDto) {
    const asset = await this.files.confirm(dto.assetId);
    return {
      assetId: asset.id,
      originalName: asset.originalName,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
    };
  }

  async createPublic(dto: CreatePublicRegistrationDto) {
    const pkg = await this.prisma.awardPackage.findFirst({
      where: {
        id: dto.packageId,
        deletedAt: null,
        isActive: true,
        ceremony: { deletedAt: null, isActive: true, registrationOpen: true },
      },
      include: {
        ceremony: {
          include: {
            formFields: {
              where: { isActive: true },
              orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            },
          },
        },
      },
    });
    if (!pkg) {
      throw new NotFoundException(
        'Selected award package is not currently open for registration',
      );
    }

    // Validate required custom form fields & sanitize answers
    const rawAnswers = dto.customAnswers ?? {};
    const sanitizedAnswers: Record<string, string | string[]> = {};
    for (const field of pkg.ceremony.formFields) {
      const val = rawAnswers[field.key];
      const hasValue = Array.isArray(val)
        ? val.filter((v) => String(v).trim().length > 0).length > 0
        : typeof val === 'string' && val.trim().length > 0;
      if (field.required && !hasValue) {
        throw new BadRequestException(
          `Please answer the required question: "${field.label}"`,
        );
      }
      if (hasValue) {
        sanitizedAnswers[field.key] = Array.isArray(val)
          ? val.map((v) => String(v).trim()).filter(Boolean)
          : String(val).trim();
      }
    }

    if (
      dto.paymentMethod === PaymentMethod.PAYHERE &&
      !this.ceremonies.isPayHereEnabled()
    ) {
      throw new BadRequestException(
        'Online PayHere payments are currently unavailable. Please select Bank Transfer.',
      );
    }

    const phoneNormalized = normalizePhone(dto.phone);
    if (!phoneNormalized) {
      throw new BadRequestException('Please enter a valid phone number');
    }

    // If applicant attached a bank transfer receipt directly on the form, verify it's READY
    let inlineReceiptId: string | null = null;
    if (
      dto.paymentMethod === PaymentMethod.BANK_TRANSFER &&
      dto.receiptAssetId?.trim()
    ) {
      const asset = await this.prisma.fileAsset.findFirst({
        where: {
          id: dto.receiptAssetId.trim(),
          status: 'READY',
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!asset) {
        throw new BadRequestException(
          'Uploaded bank receipt could not be verified. Please upload it again.',
        );
      }
      inlineReceiptId = asset.id;
    }

    // Resolve worker attribution & lead linkage
    let leadId: string | null = null;
    let assignedWorkerId: string | null = null;

    if (dto.leadToken) {
      const lead = await this.prisma.lead.findFirst({
        where: { publicToken: dto.leadToken, deletedAt: null },
        include: { registration: { select: { id: true } } },
      });
      if (lead && !lead.registration) {
        leadId = lead.id;
        assignedWorkerId = lead.assignedWorkerId;
      }
    }

    if (!assignedWorkerId && dto.referralCode?.trim()) {
      const worker = await this.prisma.workerProfile.findFirst({
        where: {
          referralCode: {
            equals: dto.referralCode.trim(),
            mode: 'insensitive',
          },
          isActive: true,
        },
        select: { userId: true },
      });
      if (worker) {
        assignedWorkerId = worker.userId;
      }
    }

    // Fallback: match an unconverted lead in the same ceremony by phone
    if (!leadId) {
      const phoneLead = await this.prisma.lead.findFirst({
        where: {
          ceremonyId: pkg.ceremonyId,
          phoneNormalized,
          deletedAt: null,
          registration: null,
        },
        select: { id: true, assignedWorkerId: true },
        orderBy: { createdAt: 'desc' },
      });
      if (phoneLead) {
        leadId = phoneLead.id;
        if (!assignedWorkerId) assignedWorkerId = phoneLead.assignedWorkerId;
      }
    }

    const referenceCode = await this.generateReferenceCode(pkg.ceremonyId);

    const registration = await this.prisma.$transaction(async (tx) => {
      const reg = await tx.registration.create({
        data: {
          referenceCode,
          ceremonyId: pkg.ceremonyId,
          packageId: pkg.id,
          leadId,
          assignedWorkerId,
          fullName: dto.fullName.trim(),
          businessName: dto.businessName?.trim() || null,
          designation: dto.designation?.trim() || null,
          awardCategory: dto.awardCategory?.trim() || null,
          phone: dto.phone.trim(),
          phoneNormalized,
          whatsappNumber: dto.whatsappNumber?.trim() || dto.phone.trim(),
          email: dto.email?.trim().toLowerCase() || null,
          address: dto.address.trim(),
          city: dto.city?.trim() || null,
          nicOrPassport: dto.nicOrPassport?.trim() || null,
          guestCount: dto.guestCount ?? 1,
          notes: dto.notes?.trim() || null,
          customAnswers:
            Object.keys(sanitizedAnswers).length > 0
              ? (sanitizedAnswers as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          packagePriceCents: pkg.priceCents,
          currency: pkg.currency,
          paymentMethod: dto.paymentMethod,
          paymentStatus: inlineReceiptId
            ? RegistrationPaymentStatus.RECEIPT_UPLOADED
            : RegistrationPaymentStatus.UNPAID,
          registrationStatus: RegistrationStatus.PENDING_PAYMENT,
        },
        include: {
          ceremony: { select: { id: true, name: true, eventDate: true, venue: true } },
          package: { select: { id: true, name: true, priceCents: true, currency: true } },
        },
      });

      if (inlineReceiptId) {
        await tx.payment.create({
          data: {
            registrationId: reg.id,
            method: PaymentMethod.BANK_TRANSFER,
            amountCents: pkg.priceCents,
            currency: pkg.currency,
            status: PaymentStatus.PENDING_VERIFICATION,
            receiptFileId: inlineReceiptId,
            bankReference: dto.bankReference?.trim() || null,
            transferDate: dto.transferDate ? new Date(dto.transferDate) : null,
          },
        });
      }

      if (leadId) {
        await tx.lead.update({
          where: { id: leadId },
          data: { status: LeadStatus.REGISTERED },
        });
      }

      return reg;
    });

    await this.audit.record({
      action: 'registrations.public.create',
      entity: 'Registration',
      entityId: registration.id,
      meta: {
        referenceCode: registration.referenceCode,
        paymentMethod: dto.paymentMethod,
        assignedWorkerId,
        inlineReceiptUploaded: Boolean(inlineReceiptId),
      },
    });

    const bankAccounts = await this.prisma.bankAccount.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const payHereCheckout =
      dto.paymentMethod === PaymentMethod.PAYHERE
        ? await this.payHere.initiateCheckout(registration.referenceCode)
        : null;

    return {
      registration: {
        referenceCode: registration.referenceCode,
        fullName: registration.fullName,
        businessName: registration.businessName,
        packagePriceCents: registration.packagePriceCents,
        currency: registration.currency,
        paymentMethod: registration.paymentMethod,
        paymentStatus: registration.paymentStatus,
        registrationStatus: registration.registrationStatus,
        ceremony: registration.ceremony,
        package: registration.package,
      },
      bankAccounts,
      payHereCheckout,
    };
  }

  async getPublicStatus(referenceCode: string) {
    const code = referenceCode.trim().toUpperCase();
    const reg = await this.prisma.registration.findFirst({
      where: { referenceCode: code, deletedAt: null },
      include: {
        ceremony: {
          select: {
            id: true,
            name: true,
            tagline: true,
            eventDate: true,
            venue: true,
          },
        },
        package: {
          select: { id: true, name: true, priceCents: true, currency: true },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: {
            id: true,
            method: true,
            amountCents: true,
            currency: true,
            status: true,
            bankReference: true,
            transferDate: true,
            rejectionReason: true,
            createdAt: true,
          },
        },
      },
    });
    if (!reg) throw new NotFoundException('Registration reference not found');

    const bankAccounts = await this.prisma.bankAccount.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    return {
      referenceCode: reg.referenceCode,
      fullName: reg.fullName,
      businessName: reg.businessName,
      packagePriceCents: reg.packagePriceCents,
      currency: reg.currency,
      paymentMethod: reg.paymentMethod,
      paymentStatus: reg.paymentStatus,
      registrationStatus: reg.registrationStatus,
      createdAt: reg.createdAt,
      ceremony: reg.ceremony,
      package: reg.package,
      latestPayment: reg.payments[0] ?? null,
      bankAccounts,
      payHereEnabled: this.ceremonies.isPayHereEnabled(),
    };
  }

  async initPublicReceiptUpload(
    referenceCode: string,
    dto: InitPublicReceiptUploadDto,
  ) {
    const code = referenceCode.trim().toUpperCase();
    const reg = await this.prisma.registration.findFirst({
      where: { referenceCode: code, deletedAt: null },
      select: { id: true, paymentStatus: true },
    });
    if (!reg) throw new NotFoundException('Registration reference not found');
    if (
      reg.paymentStatus === RegistrationPaymentStatus.VERIFIED ||
      reg.paymentStatus === RegistrationPaymentStatus.PAID_ONLINE
    ) {
      throw new BadRequestException('Payment has already been verified');
    }

    return this.files.createUpload({
      visibility: 'private',
      kind: 'receipt',
      filename: dto.filename,
      contentType: dto.contentType,
    });
  }

  async confirmPublicReceiptUpload(
    referenceCode: string,
    dto: ConfirmPublicReceiptUploadDto,
  ) {
    const code = referenceCode.trim().toUpperCase();
    const reg = await this.prisma.registration.findFirst({
      where: { referenceCode: code, deletedAt: null },
    });
    if (!reg) throw new NotFoundException('Registration reference not found');
    if (
      reg.paymentStatus === RegistrationPaymentStatus.VERIFIED ||
      reg.paymentStatus === RegistrationPaymentStatus.PAID_ONLINE
    ) {
      throw new BadRequestException('Payment has already been verified');
    }

    const asset = await this.files.confirm(dto.assetId);

    const payment = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          registrationId: reg.id,
          method: PaymentMethod.BANK_TRANSFER,
          amountCents: reg.packagePriceCents,
          currency: reg.currency,
          status: PaymentStatus.PENDING_VERIFICATION,
          receiptFileId: asset.id,
          bankReference: dto.bankReference?.trim() || null,
          transferDate: dto.transferDate ? new Date(dto.transferDate) : null,
        },
      });

      await tx.registration.update({
        where: { id: reg.id },
        data: {
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          paymentStatus: RegistrationPaymentStatus.RECEIPT_UPLOADED,
        },
      });

      return p;
    });

    await this.audit.record({
      action: 'registrations.public.receipt_upload',
      entity: 'Payment',
      entityId: payment.id,
      meta: { referenceCode: reg.referenceCode, receiptFileId: asset.id },
    });

    return {
      paymentId: payment.id,
      status: payment.status,
      referenceCode: reg.referenceCode,
    };
  }

  private buildAdminWhere(
    query: ListRegistrationsQueryDto,
    user: AuthenticatedUser,
  ): Prisma.RegistrationWhereInput {
    const where: Prisma.RegistrationWhereInput = { deletedAt: null };
    if (!this.canReadAll(user)) {
      where.assignedWorkerId = user.id;
    } else if (query.assignedWorkerId) {
      where.assignedWorkerId = query.assignedWorkerId;
    }

    if (query.ceremonyId) where.ceremonyId = query.ceremonyId;
    if (query.packageId) where.packageId = query.packageId;
    if (query.paymentMethod) where.paymentMethod = query.paymentMethod;
    if (query.paymentStatus) where.paymentStatus = query.paymentStatus;
    if (query.registrationStatus)
      where.registrationStatus = query.registrationStatus;

    if (query.q?.trim()) {
      const q = query.q.trim();
      const normalized = normalizePhone(q);
      where.OR = [
        { referenceCode: { contains: q, mode: 'insensitive' } },
        { fullName: { contains: q, mode: 'insensitive' } },
        { businessName: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        ...(normalized ? [{ phoneNormalized: { contains: normalized } }] : []),
      ];
    }

    return where;
  }

  async listAdmin(query: ListRegistrationsQueryDto, user: AuthenticatedUser) {
    const where = this.buildAdminWhere(query, user);
    const { skip, take, page, limit } = getPaginationParams(query);

    const [rows, total] = await Promise.all([
      this.prisma.registration.findMany({
        where,
        include: {
          ceremony: { select: { id: true, name: true } },
          package: { select: { id: true, name: true, priceCents: true } },
          assignedWorker: {
            select: {
              id: true,
              username: true,
              workerProfile: { select: { displayName: true, referralCode: true } },
            },
          },
          payments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              id: true,
              status: true,
              method: true,
              receiptFileId: true,
              bankReference: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.registration.count({ where }),
    ]);

    return buildPaginatedResult(rows, total, page, limit);
  }

  async exportAdminCsv(
    query: ListRegistrationsQueryDto,
    user: AuthenticatedUser,
  ): Promise<string> {
    const where = this.buildAdminWhere(query, user);
    const rows = await this.prisma.registration.findMany({
      where,
      include: {
        ceremony: { select: { name: true } },
        package: { select: { name: true } },
        assignedWorker: {
          select: {
            username: true,
            workerProfile: { select: { displayName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: RegistrationsService.EXPORT_CAP,
    });

    const formFields = await this.prisma.ceremonyFormField.findMany({
      where: query.ceremonyId ? { ceremonyId: query.ceremonyId } : {},
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const uniqueCustomFields: Array<{ key: string; label: string }> = [];
    const seenKeys = new Set<string>();
    for (const f of formFields) {
      if (!seenKeys.has(f.key)) {
        seenKeys.add(f.key);
        uniqueCustomFields.push({
          key: f.key,
          label: f.labelSi ? `${f.label} / ${f.labelSi}` : f.label,
        });
      }
    }

    const headers = [
      'Reference Code',
      'Full Name',
      'Business Name',
      'Designation',
      'Award Category',
      'Phone',
      'WhatsApp',
      'Email',
      'Address',
      'City',
      'NIC / Passport',
      'Guests',
      'Package',
      'Amount (LKR)',
      'Payment Method',
      'Payment Status',
      'Registration Status',
      'Assigned Worker',
      'Ceremony',
      'Registered At',
      ...uniqueCustomFields.map((f) => f.label),
    ];

    return buildCsv(
      headers,
      rows.map((r) => {
        const answers =
          r.customAnswers &&
          typeof r.customAnswers === 'object' &&
          !Array.isArray(r.customAnswers)
            ? (r.customAnswers as Record<string, unknown>)
            : {};
        return [
          r.referenceCode,
          r.fullName,
          r.businessName ?? '',
          r.designation ?? '',
          r.awardCategory ?? '',
          r.phone,
          r.whatsappNumber ?? r.phone,
          r.email ?? '',
          r.address,
          r.city ?? '',
          r.nicOrPassport ?? '',
          r.guestCount,
          r.package.name,
          (r.packagePriceCents / 100).toFixed(2),
          r.paymentMethod,
          r.paymentStatus,
          r.registrationStatus,
          r.assignedWorker
            ? (r.assignedWorker.workerProfile?.displayName ??
              r.assignedWorker.username)
            : 'Direct / Website',
          r.ceremony.name,
          r.createdAt.toISOString(),
          ...uniqueCustomFields.map((f) => {
            const v = answers[f.key];
            if (Array.isArray(v)) return v.join('; ');
            return typeof v === 'string' || typeof v === 'number'
              ? String(v)
              : '';
          }),
        ];
      }),
    );
  }

  async findAdminById(id: string, user: AuthenticatedUser) {
    const reg = await this.prisma.registration.findFirst({
      where: { id, deletedAt: null },
      include: {
        ceremony: {
          select: {
            id: true,
            name: true,
            eventDate: true,
            venue: true,
            formFields: {
              orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            },
          },
        },
        package: true,
        lead: { select: { id: true, fullName: true, status: true } },
        assignedWorker: {
          select: {
            id: true,
            username: true,
            email: true,
            workerProfile: {
              select: { displayName: true, whatsappNumber: true, referralCode: true },
            },
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          include: {
            reviewedBy: { select: { id: true, username: true, email: true } },
          },
        },
      },
    });
    if (!reg) throw new NotFoundException('Registration not found');
    if (!this.canReadAll(user) && reg.assignedWorkerId !== user.id) {
      throw new ForbiddenException(
        'You can only view registrations assigned to you',
      );
    }

    const receiptIds = reg.payments
      .map((p) => p.receiptFileId)
      .filter((fid): fid is string => Boolean(fid));

    const answersObj =
      reg.customAnswers &&
      typeof reg.customAnswers === 'object' &&
      !Array.isArray(reg.customAnswers)
        ? (reg.customAnswers as Record<string, string | string[]>)
        : {};

    const customFileIds: string[] = [];
    for (const field of reg.ceremony.formFields) {
      if (field.type === 'FILE') {
        const val = answersObj[field.key];
        if (typeof val === 'string' && val.trim()) {
          customFileIds.push(val.trim());
        }
      }
    }

    const files = await this.files.getManyWithUrls([
      ...receiptIds,
      ...customFileIds,
    ]);
    const fileMap = new Map(files.map((f) => [f.id, f]));

    const customAnswerViews = reg.ceremony.formFields
      .filter((f) => answersObj[f.key] !== undefined)
      .map((f) => {
        const val = answersObj[f.key];
        const file =
          f.type === 'FILE' && typeof val === 'string'
            ? (fileMap.get(val) ?? null)
            : null;
        return {
          key: f.key,
          label: f.label,
          labelSi: f.labelSi,
          type: f.type,
          value: val,
          file,
        };
      });

    return {
      ...reg,
      customAnswerViews,
      payments: reg.payments.map((p) => ({
        ...p,
        receipt: p.receiptFileId ? (fileMap.get(p.receiptFileId) ?? null) : null,
      })),
    };
  }

  async createAdmin(dto: CreateAdminRegistrationDto, user: AuthenticatedUser) {
    const pkg = await this.prisma.awardPackage.findFirst({
      where: { id: dto.packageId, deletedAt: null },
    });
    if (!pkg) throw new NotFoundException('Award package not found');

    const assignedWorkerId = this.canReadAll(user)
      ? (dto.assignedWorkerId ?? user.id)
      : user.id;

    let leadId: string | null = null;
    if (dto.leadId) {
      const lead = await this.prisma.lead.findFirst({
        where: { id: dto.leadId, deletedAt: null },
        include: { registration: { select: { id: true } } },
      });
      if (!lead) throw new NotFoundException('Lead not found');
      if (!this.canReadAll(user) && lead.assignedWorkerId !== user.id) {
        throw new ForbiddenException('You can only convert your own leads');
      }
      if (lead.registration) {
        throw new BadRequestException('This lead is already registered');
      }
      leadId = lead.id;
    }

    const phoneNormalized = normalizePhone(dto.phone);
    if (!phoneNormalized) {
      throw new BadRequestException('Please enter a valid phone number');
    }

    const referenceCode = await this.generateReferenceCode(pkg.ceremonyId);
    const hasReceipt = Boolean(dto.receiptFileId);

    const registration = await this.prisma.$transaction(async (tx) => {
      const reg = await tx.registration.create({
        data: {
          referenceCode,
          ceremonyId: pkg.ceremonyId,
          packageId: pkg.id,
          leadId,
          assignedWorkerId,
          fullName: dto.fullName.trim(),
          businessName: dto.businessName?.trim() || null,
          designation: dto.designation?.trim() || null,
          awardCategory: dto.awardCategory?.trim() || null,
          phone: dto.phone.trim(),
          phoneNormalized,
          whatsappNumber: dto.whatsappNumber?.trim() || dto.phone.trim(),
          email: dto.email?.trim().toLowerCase() || null,
          address: dto.address.trim(),
          city: dto.city?.trim() || null,
          nicOrPassport: dto.nicOrPassport?.trim() || null,
          guestCount: dto.guestCount ?? 1,
          notes: dto.notes?.trim() || null,
          packagePriceCents: pkg.priceCents,
          currency: pkg.currency,
          paymentMethod: dto.paymentMethod,
          paymentStatus: hasReceipt
            ? RegistrationPaymentStatus.RECEIPT_UPLOADED
            : RegistrationPaymentStatus.UNPAID,
          registrationStatus: RegistrationStatus.PENDING_PAYMENT,
        },
      });

      if (hasReceipt && dto.receiptFileId) {
        await tx.payment.create({
          data: {
            registrationId: reg.id,
            method: dto.paymentMethod,
            amountCents: pkg.priceCents,
            currency: pkg.currency,
            status: PaymentStatus.PENDING_VERIFICATION,
            receiptFileId: dto.receiptFileId,
            bankReference: dto.bankReference?.trim() || null,
            transferDate: dto.transferDate ? new Date(dto.transferDate) : null,
          },
        });
      }

      if (leadId) {
        await tx.lead.update({
          where: { id: leadId },
          data: { status: LeadStatus.REGISTERED },
        });
      }

      return reg;
    });

    await this.audit.record({
      actorId: user.id,
      action: 'registrations.admin.create',
      entity: 'Registration',
      entityId: registration.id,
      meta: { referenceCode, hasReceipt },
    });

    return registration;
  }

  async attachAdminReceipt(
    id: string,
    dto: ConfirmPublicReceiptUploadDto,
    user: AuthenticatedUser,
  ) {
    const reg = await this.prisma.registration.findFirst({
      where: { id, deletedAt: null },
    });
    if (!reg) throw new NotFoundException('Registration not found');
    if (!this.canReadAll(user) && reg.assignedWorkerId !== user.id) {
      throw new ForbiddenException(
        'You can only attach receipts to your own registrations',
      );
    }

    const payment = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          registrationId: reg.id,
          method: PaymentMethod.BANK_TRANSFER,
          amountCents: reg.packagePriceCents,
          currency: reg.currency,
          status: PaymentStatus.PENDING_VERIFICATION,
          receiptFileId: dto.assetId,
          bankReference: dto.bankReference?.trim() || null,
          transferDate: dto.transferDate ? new Date(dto.transferDate) : null,
        },
      });
      await tx.registration.update({
        where: { id: reg.id },
        data: {
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          paymentStatus: RegistrationPaymentStatus.RECEIPT_UPLOADED,
        },
      });
      return p;
    });

    await this.audit.record({
      actorId: user.id,
      action: 'registrations.admin.attach_receipt',
      entity: 'Payment',
      entityId: payment.id,
      meta: { registrationId: reg.id, receiptFileId: dto.assetId },
    });

    return payment;
  }

  async updateAdmin(
    id: string,
    dto: UpdateRegistrationDto,
    user: AuthenticatedUser,
  ) {
    const existing = await this.prisma.registration.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Registration not found');
    if (!this.canReadAll(user) && existing.assignedWorkerId !== user.id) {
      throw new ForbiddenException(
        'You can only update registrations assigned to you',
      );
    }

    const data: Prisma.RegistrationUncheckedUpdateInput = {};
    if (dto.fullName !== undefined) data.fullName = dto.fullName.trim();
    if (dto.businessName !== undefined)
      data.businessName = dto.businessName?.trim() || null;
    if (dto.designation !== undefined)
      data.designation = dto.designation?.trim() || null;
    if (dto.awardCategory !== undefined)
      data.awardCategory = dto.awardCategory?.trim() || null;
    if (dto.phone !== undefined) {
      data.phone = dto.phone.trim();
      data.phoneNormalized = normalizePhone(dto.phone);
    }
    if (dto.whatsappNumber !== undefined)
      data.whatsappNumber = dto.whatsappNumber?.trim() || null;
    if (dto.email !== undefined)
      data.email = dto.email?.trim().toLowerCase() || null;
    if (dto.address !== undefined) data.address = dto.address.trim();
    if (dto.city !== undefined) data.city = dto.city?.trim() || null;
    if (dto.guestCount !== undefined) data.guestCount = dto.guestCount;
    if (dto.notes !== undefined) data.notes = dto.notes?.trim() || null;
    if (dto.registrationStatus !== undefined && this.canReadAll(user)) {
      data.registrationStatus = dto.registrationStatus;
    }
    if (dto.assignedWorkerId !== undefined && this.canReadAll(user)) {
      data.assignedWorkerId = dto.assignedWorkerId || null;
    }

    const updated = await this.prisma.registration.update({
      where: { id },
      data,
    });

    await this.audit.record({
      actorId: user.id,
      action: 'registrations.admin.update',
      entity: 'Registration',
      entityId: id,
      meta: { changed: Object.keys(data) },
    });

    return updated;
  }
}
