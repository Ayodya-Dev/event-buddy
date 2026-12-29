import { bffFetch } from "@/lib/api/bff";
import type { PageMeta } from "@/components/data/pagination";
import type { ReceiptFileView } from "@/features/registrations/api";

export type PaymentStatus =
  | "INITIATED"
  | "PENDING_VERIFICATION"
  | "SUCCEEDED"
  | "REJECTED"
  | "FAILED"
  | "CANCELLED";

export interface PaymentItem {
  id: string;
  registrationId: string;
  method: "PAYHERE" | "BANK_TRANSFER" | "CASH";
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  bankReference: string | null;
  transferDate: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  gatewayOrderId: string | null;
  createdAt: string;
  receipt: ReceiptFileView | null;
  reviewedBy: { id: string; username: string; email: string } | null;
  registration: {
    id: string;
    referenceCode: string;
    fullName: string;
    businessName: string | null;
    phone: string;
    paymentStatus: string;
    registrationStatus: string;
    package: { id: string; name: string };
    ceremony: { id: string; name: string };
    assignedWorker: {
      id: string;
      username: string;
      workerProfile: { displayName: string } | null;
    } | null;
  };
}

export function listPayments(query: {
  page?: number;
  status?: PaymentStatus;
  q?: string;
}): Promise<{ items: PaymentItem[]; meta: PageMeta }> {
  const params = new URLSearchParams({
    page: String(query.page ?? 1),
    limit: "20",
  });
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  return bffFetch(`admin/payments?${params}`);
}

export function approvePayment(id: string) {
  return bffFetch(`admin/payments/${id}/approve`, { method: "POST" });
}

export function rejectPayment(id: string, reason: string) {
  return bffFetch(`admin/payments/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}
