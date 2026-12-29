import { bffDownload, bffFetch } from "@/lib/api/bff";
import type { PageMeta } from "@/components/data/pagination";

export type LeadStatus =
  | "NEW"
  | "CONTACTED"
  | "NEED_CALLBACK"
  | "INTERESTED"
  | "FORM_SENT"
  | "REGISTERED"
  | "PAID"
  | "NOT_INTERESTED"
  | "NO_ANSWER";

export type LeadSource =
  | "FACEBOOK_AD"
  | "WHATSAPP_DIRECT"
  | "REFERRAL"
  | "WEBSITE"
  | "WALK_IN"
  | "OTHER";

export type LeadActivityType = "NOTE" | "CALL" | "WHATSAPP" | "STATUS_CHANGE";

export interface LeadItem {
  id: string;
  ceremonyId: string;
  assignedWorkerId: string;
  fullName: string;
  phone: string;
  phoneNormalized: string;
  whatsappNumber: string | null;
  businessName: string | null;
  address: string | null;
  source: LeadSource;
  status: LeadStatus;
  interestedPackageId: string | null;
  nextFollowUpAt: string | null;
  lastContactedAt: string | null;
  notes: string | null;
  publicToken: string;
  createdAt: string;
  updatedAt: string;
  ceremony: { id: string; name: string };
  interestedPackage: { id: string; name: string; priceCents: number } | null;
  assignedWorker: {
    id: string;
    username: string;
    email: string;
    workerProfile: {
      displayName: string;
      whatsappNumber: string;
      referralCode: string;
    } | null;
  };
  registration: {
    id: string;
    referenceCode: string;
    paymentStatus: string;
    registrationStatus: string;
  } | null;
  _count?: { activities: number };
}

export interface LeadDetail extends LeadItem {
  activities: Array<{
    id: string;
    type: LeadActivityType;
    note: string;
    createdAt: string;
    actor: { id: string; username: string; email: string };
  }>;
}

export interface LeadsQuery {
  page?: number;
  q?: string;
  ceremonyId?: string;
  assignedWorkerId?: string;
  status?: LeadStatus;
  followUpFilter?: "overdue" | "today" | "due" | "callback" | "unregistered" | "converted";
}

function buildLeadParams(query: LeadsQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  params.set("limit", "20");
  if (query.q) params.set("q", query.q);
  if (query.ceremonyId) params.set("ceremonyId", query.ceremonyId);
  if (query.assignedWorkerId) params.set("assignedWorkerId", query.assignedWorkerId);
  if (query.status) params.set("status", query.status);
  if (query.followUpFilter) params.set("followUpFilter", query.followUpFilter);
  return params;
}

export function listLeads(query: LeadsQuery = {}): Promise<{ items: LeadItem[]; meta: PageMeta }> {
  return bffFetch(`admin/leads?${buildLeadParams(query)}`);
}

export function exportLeadsCsv(query: LeadsQuery = {}): Promise<void> {
  return bffDownload(`admin/leads/export.csv?${buildLeadParams(query)}`, "rbea-leads.csv");
}

export function getLead(id: string): Promise<LeadDetail> {
  return bffFetch<LeadDetail>(`admin/leads/${id}`);
}

export function checkDuplicateLead(phone: string, ceremonyId?: string): Promise<{
  normalized: string;
  duplicates: Array<{
    id: string;
    fullName: string;
    phone: string;
    status: string;
    assignedWorker: {
      id: string;
      username: string;
      workerProfile: { displayName: string } | null;
    };
  }>;
}> {
  const params = new URLSearchParams({ phone });
  if (ceremonyId) params.set("ceremonyId", ceremonyId);
  return bffFetch(`admin/leads/check-duplicate?${params}`);
}

export function createLead(body: {
  ceremonyId?: string;
  assignedWorkerId?: string;
  fullName: string;
  phone: string;
  whatsappNumber?: string;
  businessName?: string;
  address?: string;
  source?: LeadSource;
  status?: LeadStatus;
  interestedPackageId?: string;
  nextFollowUpAt?: string;
  notes?: string;
}) {
  return bffFetch<LeadItem>("admin/leads", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateLead(
  id: string,
  body: Partial<{
    assignedWorkerId: string;
    fullName: string;
    phone: string;
    whatsappNumber: string | null;
    businessName: string | null;
    address: string | null;
    source: LeadSource;
    status: LeadStatus;
    interestedPackageId: string | null;
    nextFollowUpAt: string | null;
    notes: string | null;
  }>,
) {
  return bffFetch<LeadItem>(`admin/leads/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function addLeadActivity(
  id: string,
  body: {
    type?: LeadActivityType;
    note: string;
    status?: LeadStatus;
    nextFollowUpAt?: string | null;
  },
) {
  return bffFetch(`admin/leads/${id}/activities`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function deleteLead(id: string) {
  return bffFetch<void>(`admin/leads/${id}`, { method: "DELETE" });
}
