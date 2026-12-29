import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AwardPackage,
  BankAccount,
  Ceremony,
  CeremonyFormField,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { slugify } from '../common/slug';
import { CreateCeremonyDto, UpdateCeremonyDto } from './dto/ceremony.dto';
import { CreatePackageDto, UpdatePackageDto } from './dto/package.dto';
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
} from './dto/bank-account.dto';
import {
  CreateFormFieldDto,
  UpdateFormFieldDto,
} from './dto/form-field.dto';

export interface PublicCeremonyContext {
  ceremony:
    | (Ceremony & {
        packages: AwardPackage[];
        formFields: CeremonyFormField[];
      })
    | null;
  bankAccounts: BankAccount[];
  payHereEnabled: boolean;
  payHereSandbox: boolean;
}

@Injectable()
export class CeremoniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  isPayHereEnabled(): boolean {
    const merchantId = this.config.get<string>('PAYHERE_MERCHANT_ID')?.trim();
    const merchantSecret = this.config
      .get<string>('PAYHERE_MERCHANT_SECRET')
      ?.trim();
    return Boolean(merchantId && merchantSecret);
  }

  isPayHereSandbox(): boolean {
    const val = this.config.get<boolean | string>('PAYHERE_SANDBOX', true);
    return val === true || val === 'true';
  }

  async getPublicActiveContext(): Promise<PublicCeremonyContext> {
    const [ceremony, bankAccounts] = await Promise.all([
      this.prisma.ceremony.findFirst({
        where: { deletedAt: null, isActive: true },
        include: {
          packages: {
            where: { deletedAt: null, isActive: true },
            orderBy: [{ sortOrder: 'asc' }, { priceCents: 'asc' }],
          },
          formFields: {
            where: { isActive: true },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.bankAccount.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    return {
      ceremony,
      bankAccounts,
      payHereEnabled: this.isPayHereEnabled(),
      payHereSandbox: this.isPayHereSandbox(),
    };
  }

  async listCeremonies() {
    return this.prisma.ceremony.findMany({
      where: { deletedAt: null },
      include: {
        packages: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { priceCents: 'asc' }],
        },
        _count: {
          select: {
            leads: { where: { deletedAt: null } },
            registrations: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getCeremonyById(id: string) {
    const ceremony = await this.prisma.ceremony.findFirst({
      where: { id, deletedAt: null },
      include: {
        packages: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { priceCents: 'asc' }],
        },
      },
    });
    if (!ceremony) throw new NotFoundException('Ceremony not found');
    return ceremony;
  }

  async createCeremony(dto: CreateCeremonyDto, actorId: string) {
    const slug = slugify(dto.name);
    const existing = await this.prisma.ceremony.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException(
        `A ceremony with slug "${slug}" already exists`,
      );
    }

    const ceremony = await this.prisma.$transaction(async (tx) => {
      if (dto.isActive) {
        await tx.ceremony.updateMany({
          where: { isActive: true },
          data: { isActive: false },
        });
      }
      return tx.ceremony.create({
        data: {
          name: dto.name.trim(),
          slug,
          tagline: dto.tagline?.trim() ?? null,
          description: dto.description?.trim() ?? null,
          eventDate: dto.eventDate ? new Date(dto.eventDate) : null,
          venue: dto.venue?.trim() ?? null,
          isActive: dto.isActive ?? false,
          registrationOpen: dto.registrationOpen ?? true,
        },
      });
    });

    await this.audit.record({
      actorId,
      action: 'ceremonies.create',
      entity: 'Ceremony',
      entityId: ceremony.id,
      meta: { name: ceremony.name, isActive: ceremony.isActive },
    });

    return ceremony;
  }

  async updateCeremony(id: string, dto: UpdateCeremonyDto, actorId: string) {
    const existing = await this.prisma.ceremony.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Ceremony not found');

    const data: Prisma.CeremonyUpdateInput = {};
    if (dto.name !== undefined) {
      const nextName = dto.name.trim();
      data.name = nextName;
      if (nextName !== existing.name) {
        const slug = slugify(nextName);
        const clash = await this.prisma.ceremony.findUnique({
          where: { slug },
        });
        if (clash && clash.id !== id) {
          throw new ConflictException(
            `A ceremony with slug "${slug}" already exists`,
          );
        }
        data.slug = slug;
      }
    }
    if (dto.tagline !== undefined) data.tagline = dto.tagline.trim() || null;
    if (dto.description !== undefined)
      data.description = dto.description.trim() || null;
    if (dto.eventDate !== undefined) {
      data.eventDate = dto.eventDate ? new Date(dto.eventDate) : null;
    }
    if (dto.venue !== undefined) data.venue = dto.venue.trim() || null;
    if (dto.registrationOpen !== undefined)
      data.registrationOpen = dto.registrationOpen;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isActive === true) {
        await tx.ceremony.updateMany({
          where: { isActive: true, id: { not: id } },
          data: { isActive: false },
        });
      }
      return tx.ceremony.update({ where: { id }, data });
    });

    await this.audit.record({
      actorId,
      action: 'ceremonies.update',
      entity: 'Ceremony',
      entityId: id,
      meta: { changed: Object.keys(data) },
    });

    return updated;
  }

  async listPackages(ceremonyId?: string) {
    return this.prisma.awardPackage.findMany({
      where: {
        deletedAt: null,
        ...(ceremonyId ? { ceremonyId } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { priceCents: 'asc' }],
    });
  }

  async createPackage(dto: CreatePackageDto, actorId: string) {
    const ceremony = await this.prisma.ceremony.findFirst({
      where: { id: dto.ceremonyId, deletedAt: null },
    });
    if (!ceremony) throw new NotFoundException('Ceremony not found');

    const slug = slugify(dto.name);
    const clash = await this.prisma.awardPackage.findUnique({
      where: { ceremonyId_slug: { ceremonyId: dto.ceremonyId, slug } },
    });
    if (clash) {
      throw new ConflictException(
        `A package with slug "${slug}" already exists in this ceremony`,
      );
    }

    const pkg = await this.prisma.awardPackage.create({
      data: {
        ceremonyId: dto.ceremonyId,
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim() ?? null,
        priceCents: dto.priceCents,
        currency: dto.currency ?? 'LKR',
        features: (dto.features ?? []).map((f) => f.trim()).filter(Boolean),
        maxGuests: dto.maxGuests ?? 1,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
    });

    await this.audit.record({
      actorId,
      action: 'packages.create',
      entity: 'AwardPackage',
      entityId: pkg.id,
      meta: { name: pkg.name, priceCents: pkg.priceCents },
    });

    return pkg;
  }

  async updatePackage(id: string, dto: UpdatePackageDto, actorId: string) {
    const existing = await this.prisma.awardPackage.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Package not found');

    const data: Prisma.AwardPackageUpdateInput = {};
    if (dto.name !== undefined) {
      const nextName = dto.name.trim();
      data.name = nextName;
      if (nextName !== existing.name) {
        const slug = slugify(nextName);
        const clash = await this.prisma.awardPackage.findUnique({
          where: {
            ceremonyId_slug: { ceremonyId: existing.ceremonyId, slug },
          },
        });
        if (clash && clash.id !== id) {
          throw new ConflictException(
            `A package with slug "${slug}" already exists in this ceremony`,
          );
        }
        data.slug = slug;
      }
    }
    if (dto.description !== undefined)
      data.description = dto.description.trim() || null;
    if (dto.priceCents !== undefined) data.priceCents = dto.priceCents;
    if (dto.features !== undefined)
      data.features = dto.features.map((f) => f.trim()).filter(Boolean);
    if (dto.maxGuests !== undefined) data.maxGuests = dto.maxGuests;
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const updated = await this.prisma.awardPackage.update({
      where: { id },
      data,
    });

    await this.audit.record({
      actorId,
      action: 'packages.update',
      entity: 'AwardPackage',
      entityId: id,
      meta: { changed: Object.keys(data) },
    });

    return updated;
  }

  async deletePackage(id: string, actorId: string) {
    const existing = await this.prisma.awardPackage.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Package not found');

    await this.prisma.awardPackage.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isActive: false,
        slug: `${existing.slug}--deleted-${id}`,
      },
    });

    await this.audit.record({
      actorId,
      action: 'packages.delete',
      entity: 'AwardPackage',
      entityId: id,
      meta: { name: existing.name },
    });
  }

  async listBankAccounts() {
    return this.prisma.bankAccount.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createBankAccount(dto: CreateBankAccountDto, actorId: string) {
    const bank = await this.prisma.bankAccount.create({
      data: {
        bankName: dto.bankName.trim(),
        branchName: dto.branchName?.trim() ?? null,
        accountName: dto.accountName.trim(),
        accountNumber: dto.accountNumber.trim(),
        swiftCode: dto.swiftCode?.trim() ?? null,
        instructions: dto.instructions?.trim() ?? null,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });

    await this.audit.record({
      actorId,
      action: 'bank_accounts.create',
      entity: 'BankAccount',
      entityId: bank.id,
      meta: { bankName: bank.bankName },
    });

    return bank;
  }

  async updateBankAccount(
    id: string,
    dto: UpdateBankAccountDto,
    actorId: string,
  ) {
    const existing = await this.prisma.bankAccount.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Bank account not found');

    const updated = await this.prisma.bankAccount.update({
      where: { id },
      data: {
        ...(dto.bankName !== undefined ? { bankName: dto.bankName.trim() } : {}),
        ...(dto.branchName !== undefined
          ? { branchName: dto.branchName.trim() || null }
          : {}),
        ...(dto.accountName !== undefined
          ? { accountName: dto.accountName.trim() }
          : {}),
        ...(dto.accountNumber !== undefined
          ? { accountNumber: dto.accountNumber.trim() }
          : {}),
        ...(dto.swiftCode !== undefined
          ? { swiftCode: dto.swiftCode.trim() || null }
          : {}),
        ...(dto.instructions !== undefined
          ? { instructions: dto.instructions.trim() || null }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });

    await this.audit.record({
      actorId,
      action: 'bank_accounts.update',
      entity: 'BankAccount',
      entityId: id,
    });

    return updated;
  }

  async deleteBankAccount(id: string, actorId: string) {
    const existing = await this.prisma.bankAccount.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Bank account not found');

    await this.prisma.bankAccount.delete({ where: { id } });

    await this.audit.record({
      actorId,
      action: 'bank_accounts.delete',
      entity: 'BankAccount',
      entityId: id,
      meta: { bankName: existing.bankName },
    });
  }

  getPaymentSettingsStatus() {
    return {
      payHereEnabled: this.isPayHereEnabled(),
      payHereSandbox: this.isPayHereSandbox(),
      currency: 'LKR',
    };
  }

  async listFormFields(ceremonyId: string) {
    return this.prisma.ceremonyFormField.findMany({
      where: { ceremonyId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createFormField(
    ceremonyId: string,
    dto: CreateFormFieldDto,
    actorId: string,
  ) {
    const ceremony = await this.prisma.ceremony.findFirst({
      where: { id: ceremonyId, deletedAt: null },
      select: { id: true },
    });
    if (!ceremony) throw new NotFoundException('Ceremony not found');

    const baseKey =
      slugify(dto.label).replace(/-/g, '_').slice(0, 48) || 'question';
    let key = baseKey;
    for (let i = 2; i <= 30; i++) {
      const exists = await this.prisma.ceremonyFormField.findUnique({
        where: { ceremonyId_key: { ceremonyId, key } },
        select: { id: true },
      });
      if (!exists) break;
      key = `${baseKey}_${i}`;
    }

    const maxOrder = await this.prisma.ceremonyFormField.aggregate({
      where: { ceremonyId },
      _max: { sortOrder: true },
    });
    const nextSort = dto.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1;

    const field = await this.prisma.ceremonyFormField.create({
      data: {
        ceremonyId,
        key,
        label: dto.label.trim(),
        labelSi: dto.labelSi?.trim() || null,
        helpText: dto.helpText?.trim() || null,
        helpTextSi: dto.helpTextSi?.trim() || null,
        type: dto.type,
        options: dto.options
          ? (dto.options.map((o) => ({
              label: o.label.trim(),
              ...(o.labelSi?.trim() ? { labelSi: o.labelSi.trim() } : {}),
            })) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        required: dto.required ?? false,
        isActive: dto.isActive ?? true,
        sortOrder: nextSort,
      },
    });

    await this.audit.record({
      actorId,
      action: 'form_fields.create',
      entity: 'CeremonyFormField',
      entityId: field.id,
      meta: { ceremonyId, key: field.key, type: field.type },
    });

    return field;
  }

  async updateFormField(
    id: string,
    dto: UpdateFormFieldDto,
    actorId: string,
  ) {
    const existing = await this.prisma.ceremonyFormField.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Form question not found');

    const data: Prisma.CeremonyFormFieldUpdateInput = {};
    if (dto.label !== undefined) data.label = dto.label.trim();
    if (dto.labelSi !== undefined) data.labelSi = dto.labelSi?.trim() || null;
    if (dto.helpText !== undefined)
      data.helpText = dto.helpText?.trim() || null;
    if (dto.helpTextSi !== undefined)
      data.helpTextSi = dto.helpTextSi?.trim() || null;
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.options !== undefined) {
      data.options = dto.options.map((o) => ({
        label: o.label.trim(),
        ...(o.labelSi?.trim() ? { labelSi: o.labelSi.trim() } : {}),
      })) as Prisma.InputJsonValue;
    }
    if (dto.required !== undefined) data.required = dto.required;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;

    const updated = await this.prisma.ceremonyFormField.update({
      where: { id },
      data,
    });

    await this.audit.record({
      actorId,
      action: 'form_fields.update',
      entity: 'CeremonyFormField',
      entityId: id,
      meta: { changed: Object.keys(data) },
    });

    return updated;
  }

  async deleteFormField(id: string, actorId: string) {
    const existing = await this.prisma.ceremonyFormField.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Form question not found');

    await this.prisma.ceremonyFormField.delete({ where: { id } });

    await this.audit.record({
      actorId,
      action: 'form_fields.delete',
      entity: 'CeremonyFormField',
      entityId: id,
      meta: { label: existing.label },
    });
  }

  async reorderFormFields(
    ceremonyId: string,
    fieldIds: string[],
    actorId: string,
  ) {
    await this.prisma.$transaction(
      fieldIds.map((id, idx) =>
        this.prisma.ceremonyFormField.updateMany({
          where: { id, ceremonyId },
          data: { sortOrder: idx + 1 },
        }),
      ),
    );
    await this.audit.record({
      actorId,
      action: 'form_fields.reorder',
      entity: 'Ceremony',
      entityId: ceremonyId,
      meta: { count: fieldIds.length },
    });
    return this.listFormFields(ceremonyId);
  }
}
