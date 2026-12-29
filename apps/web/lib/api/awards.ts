import { ApiError, getPublic } from "./public";

export interface PublicAwardPackage {
  id: string;
  ceremonyId: string;
  name: string;
  slug: string;
  description: string | null;
  priceCents: number;
  currency: string;
  features: string[];
  maxGuests: number;
  sortOrder: number;
}

export interface PublicFormFieldOption {
  label: string;
  labelSi?: string;
}

export interface PublicFormField {
  id: string;
  key: string;
  label: string;
  labelSi: string | null;
  helpText: string | null;
  helpTextSi: string | null;
  type: "SHORT_TEXT" | "LONG_TEXT" | "NUMBER" | "SELECT" | "RADIO" | "CHECKBOX" | "DATE" | "FILE";
  options: PublicFormFieldOption[] | null;
  required: boolean;
  sortOrder: number;
}

export interface PublicCeremony {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  eventDate: string | null;
  venue: string | null;
  isActive: boolean;
  registrationOpen: boolean;
  packages: PublicAwardPackage[];
  formFields?: PublicFormField[];
}

export interface PublicBankAccount {
  id: string;
  bankName: string;
  branchName: string | null;
  accountName: string;
  accountNumber: string;
  swiftCode: string | null;
  instructions: string | null;
}

export interface PublicCeremonyContext {
  ceremony: PublicCeremony | null;
  bankAccounts: PublicBankAccount[];
  payHereEnabled: boolean;
  payHereSandbox: boolean;
}

export interface PublicLeadPrefill {
  publicToken: string;
  fullName: string;
  phone: string;
  whatsappNumber: string;
  businessName: string | null;
  address: string | null;
  interestedPackageId: string | null;
  ceremonyId: string;
  workerName: string;
  referralCode: string | null;
}

export interface PayHereCheckoutPayload {
  checkoutUrl: string;
  sandbox: boolean;
  fields: Record<string, string>;
}

export interface PublicRegistrationResponse {
  registration: {
    referenceCode: string;
    fullName: string;
    businessName: string | null;
    packagePriceCents: number;
    currency: string;
    paymentMethod: "PAYHERE" | "BANK_TRANSFER" | "CASH";
    paymentStatus: string;
    registrationStatus: string;
    ceremony: { id: string; name: string; eventDate: string | null; venue: string | null };
    package: { id: string; name: string; priceCents: number; currency: string };
  };
  bankAccounts: PublicBankAccount[];
  payHereCheckout: PayHereCheckoutPayload | null;
}

export interface PublicRegistrationStatus {
  referenceCode: string;
  fullName: string;
  businessName: string | null;
  packagePriceCents: number;
  currency: string;
  paymentMethod: "PAYHERE" | "BANK_TRANSFER" | "CASH";
  paymentStatus:
    | "UNPAID"
    | "RECEIPT_UPLOADED"
    | "VERIFIED"
    | "PAID_ONLINE"
    | "REJECTED"
    | "REFUNDED";
  registrationStatus: "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED" | "ATTENDED";
  createdAt: string;
  ceremony: {
    id: string;
    name: string;
    tagline: string | null;
    eventDate: string | null;
    venue: string | null;
  };
  package: { id: string; name: string; priceCents: number; currency: string };
  latestPayment: {
    id: string;
    method: string;
    amountCents: number;
    currency: string;
    status: string;
    bankReference: string | null;
    transferDate: string | null;
    rejectionReason: string | null;
    createdAt: string;
  } | null;
  bankAccounts: PublicBankAccount[];
  payHereEnabled: boolean;
}

export async function fetchActiveCeremonyServer(): Promise<PublicCeremonyContext> {
  try {
    return await getPublic<PublicCeremonyContext>("public/ceremony/active", {
      revalidate: false,
    });
  } catch {
    return {
      ceremony: null,
      bankAccounts: [],
      payHereEnabled: false,
      payHereSandbox: true,
    };
  }
}

export async function fetchRegistrationStatusServer(
  referenceCode: string,
): Promise<PublicRegistrationStatus | null> {
  try {
    return await getPublic<PublicRegistrationStatus>(
      `public/registrations/${encodeURIComponent(referenceCode)}`,
      { revalidate: false },
    );
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

async function clientPublicFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/public/${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const isJson = res.headers.get("content-type")?.includes("application/json");
  const body = isJson ? await res.json() : undefined;
  if (!res.ok) {
    const message = (body?.message as string) ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, message, body?.details);
  }
  return (body?.data ?? body) as T;
}

export function fetchLeadPrefill(token: string) {
  return clientPublicFetch<PublicLeadPrefill>(`public/leads/${encodeURIComponent(token)}`);
}

export function submitPublicRegistration(payload: {
  packageId: string;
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
  paymentMethod: "PAYHERE" | "BANK_TRANSFER";
  referralCode?: string;
  leadToken?: string;
  customAnswers?: Record<string, string | string[]>;
  receiptAssetId?: string;
  bankReference?: string;
  transferDate?: string;
}) {
  return clientPublicFetch<PublicRegistrationResponse>("public/registrations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function uploadPublicFormFile(
  kind: "receipt" | "form-attachment",
  file: File,
): Promise<{ assetId: string; originalName: string }> {
  if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
    throw new Error("Please upload a JPG, PNG, WebP image or PDF file.");
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    throw new Error("File is too large (max 25 MB).");
  }

  const ticket = await clientPublicFetch<{ assetId: string; uploadUrl: string }>(
    "public/registrations/upload-init",
    {
      method: "POST",
      body: JSON.stringify({
        kind,
        filename: file.name,
        contentType: file.type,
      }),
    },
  );

  const put = await fetch(ticket.uploadUrl, {
    method: "PUT",
    headers: { "content-type": file.type },
    body: file,
  });
  if (!put.ok) {
    throw new Error(`Upload failed (${put.status}). Please try again.`);
  }

  return clientPublicFetch<{ assetId: string; originalName: string }>(
    "public/registrations/upload-confirm",
    {
      method: "POST",
      body: JSON.stringify({ assetId: ticket.assetId }),
    },
  );
}

export function initiatePayHere(referenceCode: string) {
  return clientPublicFetch<PayHereCheckoutPayload>(
    `public/payments/payhere/initiate/${encodeURIComponent(referenceCode)}`,
    { method: "POST" },
  );
}

const ALLOWED_RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_RECEIPT_BYTES = 25 * 1024 * 1024;

export async function uploadPublicReceipt(params: {
  referenceCode: string;
  file: File;
  bankReference?: string;
  transferDate?: string;
}) {
  const { referenceCode, file, bankReference, transferDate } = params;
  if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
    throw new Error("Please upload a JPG, PNG, WebP image or PDF file.");
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    throw new Error("Receipt file is too large (max 25 MB).");
  }

  const ticket = await clientPublicFetch<{ assetId: string; uploadUrl: string }>(
    `public/registrations/${encodeURIComponent(referenceCode)}/receipt-upload-init`,
    {
      method: "POST",
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type,
      }),
    },
  );

  const put = await fetch(ticket.uploadUrl, {
    method: "PUT",
    headers: { "content-type": file.type },
    body: file,
  });
  if (!put.ok) {
    throw new Error(`Upload failed (${put.status}). Please try again.`);
  }

  return clientPublicFetch<{ paymentId: string; status: string; referenceCode: string }>(
    `public/registrations/${encodeURIComponent(referenceCode)}/receipt-confirm`,
    {
      method: "POST",
      body: JSON.stringify({
        assetId: ticket.assetId,
        bankReference: bankReference?.trim() || undefined,
        transferDate: transferDate || undefined,
      }),
    },
  );
}
