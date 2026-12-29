import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { StaffRepository, UserWithRoles } from './staff.repository';
import { CreateStaffDto, UpdateWorkerProfileDto } from './dto/create-staff.dto';
import { AuditService } from '../audit/audit.service';
import { Role } from '../types/role.enum';
import { normalizePhone } from '../common/phone';
import {
  PaginatedResult,
  buildPaginatedResult,
  getPaginationParams,
} from '../common/pagination';
import { ListStaffQueryDto } from './dto/list-staff-query.dto';

export interface WorkerProfileView {
  displayName: string;
  whatsappNumber: string;
  referralCode: string;
  isActive: boolean;
}

export interface StaffView {
  id: string;
  email: string;
  username: string;
  roles: Role[];
  workerProfile: WorkerProfileView | null;
  createdAt: Date;
}

@Injectable()
export class StaffService {
  constructor(
    private readonly repo: StaffRepository,
    private readonly audit: AuditService,
  ) {}

  private toView(user: UserWithRoles): StaffView {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      roles: user.roles.map((r) => r.role as Role),
      workerProfile: user.workerProfile
        ? {
            displayName: user.workerProfile.displayName,
            whatsappNumber: user.workerProfile.whatsappNumber,
            referralCode: user.workerProfile.referralCode,
            isActive: user.workerProfile.isActive,
          }
        : null,
      createdAt: user.createdAt,
    };
  }

  async create(dto: CreateStaffDto, actorId: string): Promise<StaffView> {
    const email = dto.email.trim().toLowerCase();
    if (await this.repo.existsByEmail(email)) {
      throw new ConflictException('A user with this email already exists');
    }

    let workerProfile:
      | { displayName: string; whatsappNumber: string; referralCode: string }
      | undefined;

    if (dto.referralCode?.trim() || dto.whatsappNumber?.trim()) {
      const code = (
        dto.referralCode?.trim() ||
        dto.username
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '')
          .slice(0, 12) ||
        `w${Date.now().toString(36).slice(-4)}`
      ).toLowerCase();

      if (await this.repo.referralCodeExists(code)) {
        throw new ConflictException(
          `Referral code "${code}" is already in use`,
        );
      }

      workerProfile = {
        displayName: dto.workerDisplayName?.trim() || dto.username.trim(),
        whatsappNumber: normalizePhone(dto.whatsappNumber?.trim() || ''),
        referralCode: code,
      };
    }

    const user = await this.repo.create({
      email,
      username: dto.username.trim(),
      password: await bcrypt.hash(dto.password, 10),
      roles: dto.roles,
      workerProfile,
    });

    await this.audit.record({
      actorId,
      action: 'staff.create',
      entity: 'User',
      entityId: user.id,
      meta: { roles: dto.roles, referralCode: workerProfile?.referralCode },
    });
    return this.toView(user);
  }

  async findOne(id: string): Promise<StaffView> {
    const user = await this.repo.findById(id);
    if (!user) throw new NotFoundException('Staff member not found');
    return this.toView(user);
  }

  async list(query: ListStaffQueryDto): Promise<PaginatedResult<StaffView>> {
    const { skip, take, page, limit } = getPaginationParams(query);
    const filters = { search: query.search?.trim(), role: query.role };
    const [rows, total] = await Promise.all([
      this.repo.findManyStaff(filters, skip, take),
      this.repo.countStaff(filters),
    ]);
    return buildPaginatedResult(
      rows.map((u) => this.toView(u)),
      total,
      page,
      limit,
    );
  }

  async listWorkers(): Promise<StaffView[]> {
    const rows = await this.repo.findWorkers();
    return rows.map((u) => this.toView(u));
  }

  async replaceRoles(
    id: string,
    roles: Role[],
    actorId: string,
  ): Promise<StaffView> {
    const wanted = [...new Set(roles)];

    const current = await this.findOne(id);
    await this.assertSuperAdminsSurvive(current, wanted);

    const updated = await this.repo.replaceRoles(id, wanted);
    await this.audit.record({
      actorId,
      action: 'staff.roles.replace',
      entity: 'User',
      entityId: id,
      meta: { roles: wanted },
    });
    return this.toView(updated);
  }

  async updateWorkerProfile(
    id: string,
    dto: UpdateWorkerProfileDto,
    actorId: string,
  ): Promise<StaffView> {
    await this.findOne(id);
    const referralCode = dto.referralCode
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');
    if (!referralCode) {
      throw new BadRequestException('Referral code must contain letters or digits');
    }
    if (await this.repo.referralCodeExists(referralCode, id)) {
      throw new ConflictException(
        `Referral code "${referralCode}" is already in use`,
      );
    }

    const updated = await this.repo.upsertWorkerProfile(id, {
      displayName: dto.displayName.trim(),
      whatsappNumber: normalizePhone(dto.whatsappNumber),
      referralCode,
      isActive: dto.isActive,
    });

    await this.audit.record({
      actorId,
      action: 'staff.worker_profile.update',
      entity: 'User',
      entityId: id,
      meta: { referralCode },
    });
    return this.toView(updated);
  }

  async deactivate(
    id: string,
    actorId: string,
  ): Promise<{ deactivated: true }> {
    if (id === actorId) {
      throw new BadRequestException('You cannot revoke your own access');
    }

    const current = await this.findOne(id);
    await this.assertSuperAdminsSurvive(current, []);

    await this.repo.deactivate(id);
    await this.audit.record({
      actorId,
      action: 'staff.deactivate',
      entity: 'User',
      entityId: id,
    });
    return { deactivated: true };
  }

  private async assertSuperAdminsSurvive(
    current: StaffView,
    nextRoles: Role[],
  ): Promise<void> {
    const losingSuperAdmin =
      current.roles.includes(Role.SUPER_ADMIN) &&
      !nextRoles.includes(Role.SUPER_ADMIN);

    if (!losingSuperAdmin) return;

    const holders = await this.repo.countHoldersOfRole(Role.SUPER_ADMIN);
    if (holders <= 1) {
      throw new BadRequestException(
        'This is the last SUPER_ADMIN. Promote another account first, or nobody will be able to administer the system.',
      );
    }
  }
}
