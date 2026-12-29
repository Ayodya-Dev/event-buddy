import { Injectable } from '@nestjs/common';
import { Prisma, User, UserRole, WorkerProfile } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '../types/role.enum';

export type UserWithRoles = User & {
  roles: UserRole[];
  workerProfile: WorkerProfile | null;
};

export interface StaffFilters {
  search?: string;
  role?: Role;
}

@Injectable()
export class StaffRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    email: string;
    username: string;
    password: string;
    roles: Role[];
    workerProfile?: {
      displayName: string;
      whatsappNumber: string;
      referralCode: string;
    };
  }): Promise<UserWithRoles> {
    return this.prisma.user.create({
      data: {
        email: data.email,
        username: data.username,
        password: data.password,
        roles: { create: data.roles.map((role) => ({ role })) },
        ...(data.workerProfile
          ? { workerProfile: { create: data.workerProfile } }
          : {}),
      },
      include: { roles: true, workerProfile: true },
    });
  }

  async findById(id: string): Promise<UserWithRoles | null> {
    return this.prisma.user.findUnique({
      where: { id },
      include: { roles: true, workerProfile: true },
    });
  }

  private staffWhere(filters: StaffFilters): Prisma.UserWhereInput {
    const and: Prisma.UserWhereInput[] = [
      { roles: { some: { role: { not: Role.USER } } } },
    ];
    if (filters.role) {
      and.push({ roles: { some: { role: filters.role } } });
    }
    if (filters.search) {
      and.push({
        OR: [
          { username: { contains: filters.search, mode: 'insensitive' } },
          { email: { contains: filters.search, mode: 'insensitive' } },
        ],
      });
    }
    return { AND: and };
  }

  async findManyStaff(
    filters: StaffFilters,
    skip: number,
    take: number,
  ): Promise<UserWithRoles[]> {
    return this.prisma.user.findMany({
      where: this.staffWhere(filters),
      include: { roles: true, workerProfile: true },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    });
  }

  async findWorkers(): Promise<UserWithRoles[]> {
    return this.prisma.user.findMany({
      where: {
        OR: [
          { roles: { some: { role: Role.WORKER } } },
          { workerProfile: { isNot: null } },
        ],
      },
      include: { roles: true, workerProfile: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async countStaff(filters: StaffFilters): Promise<number> {
    return this.prisma.user.count({ where: this.staffWhere(filters) });
  }

  async replaceRoles(id: string, roles: Role[]): Promise<UserWithRoles> {
    return this.prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.createMany({
        data: roles.map((role) => ({ userId: id, role })),
      });
      return tx.user.findUniqueOrThrow({
        where: { id },
        include: { roles: true, workerProfile: true },
      });
    });
  }

  async upsertWorkerProfile(
    userId: string,
    profile: {
      displayName: string;
      whatsappNumber: string;
      referralCode: string;
      isActive?: boolean;
    },
  ): Promise<UserWithRoles> {
    await this.prisma.workerProfile.upsert({
      where: { userId },
      update: {
        displayName: profile.displayName,
        whatsappNumber: profile.whatsappNumber,
        referralCode: profile.referralCode,
        ...(profile.isActive !== undefined
          ? { isActive: profile.isActive }
          : {}),
      },
      create: {
        userId,
        displayName: profile.displayName,
        whatsappNumber: profile.whatsappNumber,
        referralCode: profile.referralCode,
        isActive: profile.isActive ?? true,
      },
    });
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { roles: true, workerProfile: true },
    });
  }

  async referralCodeExists(
    referralCode: string,
    excludeUserId?: string,
  ): Promise<boolean> {
    const found = await this.prisma.workerProfile.findFirst({
      where: {
        referralCode: { equals: referralCode, mode: 'insensitive' },
        ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
      },
      select: { id: true },
    });
    return Boolean(found);
  }

  async deactivate(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.authSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  async existsByEmail(email: string): Promise<boolean> {
    const found = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    return Boolean(found);
  }

  async countHoldersOfRole(role: Role): Promise<number> {
    return this.prisma.userRole.count({ where: { role } });
  }
}
