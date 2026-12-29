import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LeadActivityType, LeadStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Permission, permissionsForRoles } from '../types/permission.enum';
import { normalizePhone } from '../common/phone';
import { buildCsv } from '../common/csv';
import { buildOrderBy } from '../common/sorting';
import {
  buildPaginatedResult,
  getPaginationParams,
} from '../common/pagination';
import {
  AddLeadActivityDto,
  CheckDuplicateLeadQueryDto,
  CreateLeadDto,
  ListLeadsQueryDto,
  UpdateLeadDto,
} from './dto/lead.dto';

const SORTABLE = [
  'createdAt',
  'updatedAt',
  'nextFollowUpAt',
  'fullName',
  'status',
] as const;

const CLOSED_OR_CONVERTED: LeadStatus[] = [
  LeadStatus.REGISTERED,
  LeadStatus.PAID,
  LeadStatus.NOT_INTERESTED,
];

@Injectable()
export class LeadsService {
  private static readonly EXPORT_CAP = 5000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private canReadAll(user: AuthenticatedUser): boolean {
    return permissionsForRoles(user.roles).has(Permission.LEADS_READ_ALL);
  }

  private async resolveCeremonyId(ceremonyId?: string): Promise<string> {
    if (ceremonyId) {
      const exists = await this.prisma.ceremony.findFirst({
        where: { id: ceremonyId, deletedAt: null },
        select: { id: true },
      });
      if (!exists) throw new NotFoundException('Ceremony not found');
      return exists.id;
    }
    const active = await this.prisma.ceremony.findFirst({
      where: { deletedAt: null, isActive: true },
      select: { id: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!active) {
      throw new BadRequestException(
        'No active ceremony configured. Create and activate a ceremony first.',
      );
    }
    return active.id;
  }

  private buildWhere(
    query: ListLeadsQueryDto,
    user: AuthenticatedUser,
  ): Prisma.LeadWhereInput {
    const where: Prisma.LeadWhereInput = { deletedAt: null };

    if (!this.canReadAll(user)) {
      where.assignedWorkerId = user.id;
    } else if (query.assignedWorkerId) {
      where.assignedWorkerId = query.assignedWorkerId;
    }

    if (query.ceremonyId) where.ceremonyId = query.ceremonyId;
    if (query.status) where.status = query.status;

    if (query.q?.trim()) {
      const q = query.q.trim();
      const normalized = normalizePhone(q);
      where.OR = [
        { fullName: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { businessName: { contains: q, mode: 'insensitive' } },
        ...(normalized ? [{ phoneNormalized: { contains: normalized } }] : []),
      ];
    }

    if (query.followUpFilter) {
      const now = new Date();
      const startOfToday = new Date(now);
      startOfToday.setHours(0, 0, 0, 0);
      const endOfToday = new Date(now);
      endOfToday.setHours(23, 59, 59, 999);

      switch (query.followUpFilter) {
        case 'overdue':
          where.nextFollowUpAt = { lt: startOfToday };
          where.status = { notIn: CLOSED_OR_CONVERTED };
          break;
        case 'today':
          where.nextFollowUpAt = { gte: startOfToday, lte: endOfToday };
          where.status = { notIn: CLOSED_OR_CONVERTED };
          break;
        case 'due':
          where.nextFollowUpAt = { lte: endOfToday };
          where.status = { notIn: CLOSED_OR_CONVERTED };
          break;
        case 'callback':
          where.status = LeadStatus.NEED_CALLBACK;
          break;
        case 'unregistered':
          where.status = { notIn: CLOSED_OR_CONVERTED };
          break;
        case 'converted':
          where.status = { in: [LeadStatus.REGISTERED, LeadStatus.PAID] };
          break;
      }
    }

    return where;
  }

  async checkDuplicate(query: CheckDuplicateLeadQueryDto) {
    const normalized = normalizePhone(query.phone);
    if (!normalized) return { normalized: '', duplicates: [] };

    const ceremonyId = query.ceremonyId
      ? query.ceremonyId
      : (
          await this.prisma.ceremony.findFirst({
            where: { deletedAt: null, isActive: true },
            select: { id: true },
          })
        )?.id;

    const duplicates = await this.prisma.lead.findMany({
      where: {
        deletedAt: null,
        phoneNormalized: normalized,
        ...(ceremonyId ? { ceremonyId } : {}),
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        status: true,
        assignedWorker: {
          select: {
            id: true,
            username: true,
            workerProfile: { select: { displayName: true } },
          },
        },
        createdAt: true,
      },
      take: 5,
    });

    return { normalized, duplicates };
  }

  async list(query: ListLeadsQueryDto, user: AuthenticatedUser) {
    const where = this.buildWhere(query, user);
    const { skip, take, page, limit } = getPaginationParams(query);
    const orderBy = buildOrderBy(
      query.sortBy,
      query.order,
      SORTABLE,
      'createdAt',
    );

    const [rows, total] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        include: {
          ceremony: { select: { id: true, name: true } },
          interestedPackage: {
            select: { id: true, name: true, priceCents: true },
          },
          assignedWorker: {
            select: {
              id: true,
              username: true,
              email: true,
              workerProfile: {
                select: {
                  displayName: true,
                  whatsappNumber: true,
                  referralCode: true,
                },
              },
            },
          },
          registration: {
            select: {
              id: true,
              referenceCode: true,
              paymentStatus: true,
              registrationStatus: true,
            },
          },
          _count: { select: { activities: true } },
        },
        orderBy,
        skip,
        take,
      }),
      this.prisma.lead.count({ where }),
    ]);

    return buildPaginatedResult(rows, total, page, limit);
  }

  async exportCsv(
    query: ListLeadsQueryDto,
    user: AuthenticatedUser,
  ): Promise<string> {
    const where = this.buildWhere(query, user);
    const rows = await this.prisma.lead.findMany({
      where,
      include: {
        ceremony: { select: { name: true } },
        interestedPackage: { select: { name: true } },
        assignedWorker: {
          select: {
            username: true,
            workerProfile: { select: { displayName: true } },
          },
        },
        registration: { select: { referenceCode: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: LeadsService.EXPORT_CAP,
    });

    const headers = [
      'Full Name',
      'Phone',
      'WhatsApp',
      'Business Name',
      'Address',
      'Status',
      'Source',
      'Interested Package',
      'Next Follow-Up',
      'Assigned Worker',
      'Ceremony',
      'Registration Ref',
      'Notes',
      'Created At',
    ];

    return buildCsv(
      headers,
      rows.map((r) => [
        r.fullName,
        r.phone,
        r.whatsappNumber ?? r.phone,
        r.businessName ?? '',
        r.address ?? '',
        r.status,
        r.source,
        r.interestedPackage?.name ?? '',
        r.nextFollowUpAt ? r.nextFollowUpAt.toISOString() : '',
        r.assignedWorker.workerProfile?.displayName ??
          r.assignedWorker.username,
        r.ceremony.name,
        r.registration?.referenceCode ?? '',
        r.notes ?? '',
        r.createdAt.toISOString(),
      ]),
    );
  }

  async findById(id: string, user: AuthenticatedUser) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, deletedAt: null },
      include: {
        ceremony: { select: { id: true, name: true } },
        interestedPackage: {
          select: { id: true, name: true, priceCents: true },
        },
        assignedWorker: {
          select: {
            id: true,
            username: true,
            email: true,
            workerProfile: {
              select: {
                displayName: true,
                whatsappNumber: true,
                referralCode: true,
              },
            },
          },
        },
        activities: {
          orderBy: { createdAt: 'desc' },
          include: {
            actor: { select: { id: true, username: true, email: true } },
          },
        },
        registration: {
          select: {
            id: true,
            referenceCode: true,
            paymentStatus: true,
            registrationStatus: true,
            packagePriceCents: true,
          },
        },
      },
    });
    if (!lead) throw new NotFoundException('Lead not found');
    if (!this.canReadAll(user) && lead.assignedWorkerId !== user.id) {
      throw new ForbiddenException('You can only access leads assigned to you');
    }
    return lead;
  }

  async create(dto: CreateLeadDto, user: AuthenticatedUser) {
    const ceremonyId = await this.resolveCeremonyId(dto.ceremonyId);
    const assignedWorkerId = this.canReadAll(user)
      ? (dto.assignedWorkerId ?? user.id)
      : user.id;

    const phoneNormalized = normalizePhone(dto.phone);
    if (!phoneNormalized) {
      throw new BadRequestException('Please provide a valid phone number');
    }

    const lead = await this.prisma.lead.create({
      data: {
        ceremonyId,
        assignedWorkerId,
        fullName: dto.fullName.trim(),
        phone: dto.phone.trim(),
        phoneNormalized,
        whatsappNumber: dto.whatsappNumber?.trim() || dto.phone.trim(),
        businessName: dto.businessName?.trim() || null,
        address: dto.address?.trim() || null,
        source: dto.source,
        status: dto.status ?? LeadStatus.NEW,
        interestedPackageId: dto.interestedPackageId || null,
        nextFollowUpAt: dto.nextFollowUpAt ? new Date(dto.nextFollowUpAt) : null,
        notes: dto.notes?.trim() || null,
      },
      include: {
        interestedPackage: { select: { id: true, name: true } },
        assignedWorker: {
          select: {
            id: true,
            username: true,
            workerProfile: { select: { displayName: true, referralCode: true } },
          },
        },
      },
    });

    await this.audit.record({
      actorId: user.id,
      action: 'leads.create',
      entity: 'Lead',
      entityId: lead.id,
      meta: { fullName: lead.fullName, assignedWorkerId },
    });

    return lead;
  }

  async update(id: string, dto: UpdateLeadDto, user: AuthenticatedUser) {
    const existing = await this.prisma.lead.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Lead not found');
    if (!this.canReadAll(user) && existing.assignedWorkerId !== user.id) {
      throw new ForbiddenException('You can only update leads assigned to you');
    }

    const data: Prisma.LeadUncheckedUpdateInput = {};
    if (dto.assignedWorkerId !== undefined && this.canReadAll(user)) {
      data.assignedWorkerId = dto.assignedWorkerId;
    }
    if (dto.fullName !== undefined) data.fullName = dto.fullName.trim();
    if (dto.phone !== undefined) {
      data.phone = dto.phone.trim();
      data.phoneNormalized = normalizePhone(dto.phone);
    }
    if (dto.whatsappNumber !== undefined)
      data.whatsappNumber = dto.whatsappNumber?.trim() || null;
    if (dto.businessName !== undefined)
      data.businessName = dto.businessName?.trim() || null;
    if (dto.address !== undefined) data.address = dto.address?.trim() || null;
    if (dto.source !== undefined) data.source = dto.source;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.interestedPackageId !== undefined)
      data.interestedPackageId = dto.interestedPackageId || null;
    if (dto.nextFollowUpAt !== undefined) {
      data.nextFollowUpAt = dto.nextFollowUpAt
        ? new Date(dto.nextFollowUpAt)
        : null;
    }
    if (dto.lastContactedAt !== undefined) {
      data.lastContactedAt = dto.lastContactedAt
        ? new Date(dto.lastContactedAt)
        : null;
    }
    if (dto.notes !== undefined) data.notes = dto.notes?.trim() || null;

    const updated = await this.prisma.lead.update({ where: { id }, data });

    await this.audit.record({
      actorId: user.id,
      action: 'leads.update',
      entity: 'Lead',
      entityId: id,
      meta: { changed: Object.keys(data) },
    });

    return updated;
  }

  async addActivity(
    id: string,
    dto: AddLeadActivityDto,
    user: AuthenticatedUser,
  ) {
    const existing = await this.prisma.lead.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Lead not found');
    if (!this.canReadAll(user) && existing.assignedWorkerId !== user.id) {
      throw new ForbiddenException('You can only log activity on your own leads');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const activity = await tx.leadActivity.create({
        data: {
          leadId: id,
          actorId: user.id,
          type: dto.type ?? LeadActivityType.NOTE,
          note: dto.note.trim(),
        },
        include: {
          actor: { select: { id: true, username: true, email: true } },
        },
      });

      const leadUpdate: Prisma.LeadUncheckedUpdateInput = {
        lastContactedAt: new Date(),
      };
      if (dto.status !== undefined) leadUpdate.status = dto.status;
      if (dto.nextFollowUpAt !== undefined) {
        leadUpdate.nextFollowUpAt = dto.nextFollowUpAt
          ? new Date(dto.nextFollowUpAt)
          : null;
      }

      const lead = await tx.lead.update({
        where: { id },
        data: leadUpdate,
      });

      return { activity, lead };
    });

    await this.audit.record({
      actorId: user.id,
      action: 'leads.activity.create',
      entity: 'Lead',
      entityId: id,
      meta: { type: dto.type ?? LeadActivityType.NOTE, status: dto.status },
    });

    return result;
  }

  async remove(id: string, user: AuthenticatedUser) {
    const existing = await this.prisma.lead.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Lead not found');
    if (!this.canReadAll(user) && existing.assignedWorkerId !== user.id) {
      throw new ForbiddenException('You can only delete leads assigned to you');
    }

    await this.prisma.lead.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await this.audit.record({
      actorId: user.id,
      action: 'leads.delete',
      entity: 'Lead',
      entityId: id,
      meta: { fullName: existing.fullName },
    });
  }

  async getPublicLeadPrefill(publicToken: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { publicToken, deletedAt: null },
      select: {
        publicToken: true,
        fullName: true,
        phone: true,
        whatsappNumber: true,
        businessName: true,
        address: true,
        interestedPackageId: true,
        ceremonyId: true,
        assignedWorker: {
          select: {
            username: true,
            workerProfile: {
              select: { displayName: true, referralCode: true },
            },
          },
        },
      },
    });
    if (!lead) throw new NotFoundException('Registration invite not found');
    return {
      publicToken: lead.publicToken,
      fullName: lead.fullName,
      phone: lead.phone,
      whatsappNumber: lead.whatsappNumber ?? lead.phone,
      businessName: lead.businessName,
      address: lead.address,
      interestedPackageId: lead.interestedPackageId,
      ceremonyId: lead.ceremonyId,
      workerName:
        lead.assignedWorker.workerProfile?.displayName ??
        lead.assignedWorker.username,
      referralCode: lead.assignedWorker.workerProfile?.referralCode ?? null,
    };
  }
}
