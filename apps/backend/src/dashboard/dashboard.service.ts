import { Injectable } from '@nestjs/common';
import {
  LeadStatus,
  PaymentStatus,
  RegistrationPaymentStatus,
  Role as PrismaRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Permission, permissionsForRoles } from '../types/permission.enum';

const UNREGISTERED_STATUSES: LeadStatus[] = [
  LeadStatus.NEW,
  LeadStatus.CONTACTED,
  LeadStatus.NEED_CALLBACK,
  LeadStatus.INTERESTED,
  LeadStatus.FORM_SENT,
  LeadStatus.NO_ANSWER,
];

const PAID_REG_STATUSES: RegistrationPaymentStatus[] = [
  RegistrationPaymentStatus.VERIFIED,
  RegistrationPaymentStatus.PAID_ONLINE,
];

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(user: AuthenticatedUser, ceremonyId?: string) {
    const perms = permissionsForRoles(user.roles);
    const isGlobal = perms.has(Permission.LEADS_READ_ALL);

    const ceremonies = await this.prisma.ceremony.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, isActive: true, eventDate: true, venue: true },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });

    const selectedCeremony =
      ceremonies.find((c) => c.id === ceremonyId) ??
      ceremonies.find((c) => c.isActive) ??
      ceremonies[0] ??
      null;

    const cid = selectedCeremony?.id;
    const workerScope = isGlobal ? {} : { assignedWorkerId: user.id };
    const ceremonyScope = cid ? { ceremonyId: cid } : {};

    const now = new Date();
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const [
      totalLeads,
      callbacksDue,
      overdueCallbacks,
      unregisteredLeads,
      totalRegistrations,
      paidRegistrations,
      pendingReceiptApprovals,
      revenueAgg,
      dueLeadsList,
      myWorkerProfile,
    ] = await Promise.all([
      this.prisma.lead.count({
        where: { deletedAt: null, ...ceremonyScope, ...workerScope },
      }),
      this.prisma.lead.count({
        where: {
          deletedAt: null,
          ...ceremonyScope,
          ...workerScope,
          status: { in: UNREGISTERED_STATUSES },
          OR: [
            { status: LeadStatus.NEED_CALLBACK },
            { nextFollowUpAt: { lte: endOfToday } },
          ],
        },
      }),
      this.prisma.lead.count({
        where: {
          deletedAt: null,
          ...ceremonyScope,
          ...workerScope,
          status: { in: UNREGISTERED_STATUSES },
          nextFollowUpAt: { lt: startOfToday },
        },
      }),
      this.prisma.lead.count({
        where: {
          deletedAt: null,
          ...ceremonyScope,
          ...workerScope,
          status: { in: UNREGISTERED_STATUSES },
        },
      }),
      this.prisma.registration.count({
        where: { deletedAt: null, ...ceremonyScope, ...workerScope },
      }),
      this.prisma.registration.count({
        where: {
          deletedAt: null,
          ...ceremonyScope,
          ...workerScope,
          paymentStatus: { in: PAID_REG_STATUSES },
        },
      }),
      this.prisma.payment.count({
        where: {
          status: PaymentStatus.PENDING_VERIFICATION,
          registration: { deletedAt: null, ...ceremonyScope, ...workerScope },
        },
      }),
      this.prisma.registration.aggregate({
        where: {
          deletedAt: null,
          ...ceremonyScope,
          ...workerScope,
          paymentStatus: { in: PAID_REG_STATUSES },
        },
        _sum: { packagePriceCents: true },
      }),
      this.prisma.lead.findMany({
        where: {
          deletedAt: null,
          ...ceremonyScope,
          ...workerScope,
          status: { in: UNREGISTERED_STATUSES },
          OR: [
            { status: LeadStatus.NEED_CALLBACK },
            { nextFollowUpAt: { lte: endOfToday } },
          ],
        },
        include: {
          interestedPackage: { select: { name: true } },
          assignedWorker: {
            select: {
              username: true,
              workerProfile: { select: { displayName: true } },
            },
          },
        },
        orderBy: [{ nextFollowUpAt: 'asc' }, { updatedAt: 'asc' }],
        take: 10,
      }),
      this.prisma.workerProfile.findUnique({
        where: { userId: user.id },
        select: { displayName: true, whatsappNumber: true, referralCode: true },
      }),
    ]);

    let workerBreakdown: Array<{
      workerId: string;
      displayName: string;
      whatsappNumber: string | null;
      referralCode: string | null;
      totalLeads: number;
      callbacksDue: number;
      registrations: number;
      paidRegistrations: number;
      revenueCents: number;
    }> = [];

    if (isGlobal) {
      const workers = await this.prisma.user.findMany({
        where: {
          OR: [
            { roles: { some: { role: PrismaRole.WORKER } } },
            { workerProfile: { isNot: null } },
          ],
        },
        include: { workerProfile: true },
        orderBy: { createdAt: 'asc' },
      });

      workerBreakdown = await Promise.all(
        workers.map(async (w) => {
          const [wLeads, wCallbacks, wRegs, wPaid, wRev] = await Promise.all([
            this.prisma.lead.count({
              where: {
                deletedAt: null,
                ...ceremonyScope,
                assignedWorkerId: w.id,
              },
            }),
            this.prisma.lead.count({
              where: {
                deletedAt: null,
                ...ceremonyScope,
                assignedWorkerId: w.id,
                status: { in: UNREGISTERED_STATUSES },
                OR: [
                  { status: LeadStatus.NEED_CALLBACK },
                  { nextFollowUpAt: { lte: endOfToday } },
                ],
              },
            }),
            this.prisma.registration.count({
              where: {
                deletedAt: null,
                ...ceremonyScope,
                assignedWorkerId: w.id,
              },
            }),
            this.prisma.registration.count({
              where: {
                deletedAt: null,
                ...ceremonyScope,
                assignedWorkerId: w.id,
                paymentStatus: { in: PAID_REG_STATUSES },
              },
            }),
            this.prisma.registration.aggregate({
              where: {
                deletedAt: null,
                ...ceremonyScope,
                assignedWorkerId: w.id,
                paymentStatus: { in: PAID_REG_STATUSES },
              },
              _sum: { packagePriceCents: true },
            }),
          ]);

          return {
            workerId: w.id,
            displayName: w.workerProfile?.displayName ?? w.username,
            whatsappNumber: w.workerProfile?.whatsappNumber ?? null,
            referralCode: w.workerProfile?.referralCode ?? null,
            totalLeads: wLeads,
            callbacksDue: wCallbacks,
            registrations: wRegs,
            paidRegistrations: wPaid,
            revenueCents: wRev._sum.packagePriceCents ?? 0,
          };
        }),
      );
    }

    return {
      isGlobal,
      selectedCeremony,
      ceremonies,
      myWorkerProfile,
      kpis: {
        totalLeads,
        callbacksDue,
        overdueCallbacks,
        unregisteredLeads,
        totalRegistrations,
        paidRegistrations,
        pendingReceiptApprovals,
        confirmedRevenueCents: revenueAgg._sum.packagePriceCents ?? 0,
      },
      dueLeads: dueLeadsList,
      workerBreakdown,
    };
  }
}
