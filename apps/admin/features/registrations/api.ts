import { bffDownload, bffFetch } from "@/lib/api/bff";
import type { PageMeta } from "@/components/data/pagination";

export type PaymentMethod = "PAYHERE" | "BANK_TRANSFER" | "CASH";
export type RegistrationPaymentStatus =
  | "UNPAID"
  | "RECEIPT_UPLOADED"
  | "VERIFIED"
  | "PAID_ONLINE"
  | "REJECTED"
  | "REFUNDED";
export type RegistrationStatus = "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED" | "ATTENDED";

export interface ReceiptFileView {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  accessUrl: string;
}

export interface RegistrationRow {
  id: string;
  referenceCode: string;
  fullName: string;
  businessName: string | null;
  designation: string | null;
  awardCategory: string | null;
  phone: string;
  whatsappNumber: string | null;
  email: string | null;
  address: string;
  city: string | null;
  guestCount: number;
  packagePriceCents: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentStatus: RegistrationPaymentStatus;
  registrationStatus: RegistrationStatus;
  createdAt: string;
  ceremony: { id: string; name: string };
  package: { id: string; name: string; priceCents: number };
  assignedWorker: {
    id: string;
    username: string;
    workerProfile: { displayName: string; referralCode: string } | null;
  } | null;
}

export interface CustomAnswerView {
  key: string;
  label: string;
  labelSi: string | null;
  type: string;
  value: string | string[];
  file: ReceiptFileView | null;
}

export interface RegistrationDetail extends RegistrationRow {
  nicOrPassport: string | null;
  notes: string | null;
  lead: { id: string; fullName: string; status: string } | null;
  customAnswerViews?: CustomAnswerView[];
  payments: Array<{
    id: string;
    method: PaymentMethod;
    amountCents: number;
    currency: string;
    status: string;
    bankReference: string | null;
    transferDate: string | null;
    rejectionReason: string | null;
    reviewedAt: string | null;
    reviewedBy: { id: string; username: string; email: string } | null;
    gatewayOrderId: string | null;
    gatewayPaymentId: string | null;
    createdAt: string;
    receipt: ReceiptFileView | null;
  }>;
}

export interface RegistrationsQuery {
  page?: number;
  q?: string;
  ceremonyId?: string;
  packageId?: string;
  assignedWorkerId?: string;
  paymentMethod?: PaymentMethod;
  paymentStatus?: RegistrationPaymentStatus;
  registrationStatus?: RegistrationStatus;
}

function buildParams(query: RegistrationsQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  params.set("limit", "20");
  if (query.q) params.set("q", query.q);
  if (query.ceremonyId) params.set("ceremonyId", query.ceremonyId);
  if (query.packageId) params.set("packageId", query.packageId);
  if (query.assignedWorkerId) params.set("assignedWorkerId", query.assignedWorkerId);
  if (query.paymentMethod) params.set("paymentMethod", query.paymentMethod);
  if (query.paymentStatus) params.set("paymentStatus", query.paymentStatus);
  if (query.registrationStatus) params.set("registrationStatus", query.registrationStatus);
  return params;
}

export function listRegistrations(
  query: RegistrationsQuery = {},
): Promise<{ items: RegistrationRow[]; meta: PageMeta }> {
  return bffFetch(`admin/registrations?${buildParams(query)}`);
}

export function exportRegistrationsCsv(query: RegistrationsQuery = {}): Promise<void> {
  return bffDownload(
    `admin/registrations/export.csv?${buildParams(query)}`,
    "rbea-registrations.csv",
  );
}

export function getRegistration(id: string): Promise<RegistrationDetail> {
  return bffFetch<RegistrationDetail>(`admin/registrations/${id}`);
}

export function createAdminRegistration(body: {
  packageId: string;
  leadId?: string;
  assignedWorkerId?: string;
  fullName: string;
  businessName?: string;
  designation?: string;
  awardCategory?: string;
  phone: string;
  whatsappNumber?: string;
  email?: string;
  address: string;
  city?: string;
  nicOrPassport?: string;
  guestCount?: number;
  notes?: string;
  paymentMethod: PaymentMethod;
  receiptFileId?: string;
  bankReference?: string;
  transferDate?: string;
}): Promise<{ id: string; referenceCode: string }> {
  return bffFetch("admin/registrations", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function attachAdminReceipt(
  id: string,
  body: { assetId: string; bankReference?: string; transferDate?: string },
) {
  return bffFetch(`admin/registrations/${id}/receipt`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateRegistration(
  id: string,
  body: Partial<{
    registrationStatus: RegistrationStatus;
    notes: string | null;
    assignedWorkerId: string | null;
  }>,
) {
  return bffFetch(`admin/registrations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}
