import { bffFetch } from "@/lib/api/bff";

export interface DashboardSummary {
  isGlobal: boolean;
  selectedCeremony: {
    id: string;
    name: string;
    isActive: boolean;
    eventDate: string | null;
    venue: string | null;
  } | null;
  ceremonies: Array<{
    id: string;
    name: string;
    isActive: boolean;
    eventDate: string | null;
    venue: string | null;
  }>;
  myWorkerProfile: {
    displayName: string;
    whatsappNumber: string;
    referralCode: string;
  } | null;
  kpis: {
    totalLeads: number;
    callbacksDue: number;
    overdueCallbacks: number;
    unregisteredLeads: number;
    totalRegistrations: number;
    paidRegistrations: number;
    pendingReceiptApprovals: number;
    confirmedRevenueCents: number;
  };
  dueLeads: Array<{
    id: string;
    fullName: string;
    phone: string;
    whatsappNumber: string | null;
    businessName: string | null;
    status: string;
    nextFollowUpAt: string | null;
    publicToken: string;
    interestedPackage: { name: string } | null;
    assignedWorker: {
      username: string;
      workerProfile: { displayName: string } | null;
    };
  }>;
  workerBreakdown: Array<{
    workerId: string;
    displayName: string;
    whatsappNumber: string | null;
    referralCode: string | null;
    totalLeads: number;
    callbacksDue: number;
    registrations: number;
    paidRegistrations: number;
    revenueCents: number;
  }>;
}

export function getDashboardSummary(ceremonyId?: string): Promise<DashboardSummary> {
  const qs = ceremonyId ? `?ceremonyId=${encodeURIComponent(ceremonyId)}` : "";
  return bffFetch<DashboardSummary>(`admin/dashboard/summary${qs}`);
}
