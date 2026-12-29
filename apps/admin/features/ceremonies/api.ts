import { bffFetch } from "@/lib/api/bff";

export interface AwardPackage {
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
  isActive: boolean;
}

export interface Ceremony {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  eventDate: string | null;
  venue: string | null;
  isActive: boolean;
  registrationOpen: boolean;
  packages: AwardPackage[];
  _count?: { leads: number; registrations: number };
}

export interface BankAccount {
  id: string;
  bankName: string;
  branchName: string | null;
  accountName: string;
  accountNumber: string;
  swiftCode: string | null;
  instructions: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface PaymentSettingsStatus {
  payHereEnabled: boolean;
  payHereSandbox: boolean;
  currency: string;
}

export function listCeremonies(): Promise<Ceremony[]> {
  return bffFetch<Ceremony[]>("admin/ceremonies");
}

export function createCeremony(body: {
  name: string;
  tagline?: string;
  description?: string;
  eventDate?: string;
  venue?: string;
  isActive?: boolean;
  registrationOpen?: boolean;
}) {
  return bffFetch<Ceremony>("admin/ceremonies", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateCeremony(
  id: string,
  body: Partial<{
    name: string;
    tagline: string;
    description: string;
    eventDate: string | null;
    venue: string;
    isActive: boolean;
    registrationOpen: boolean;
  }>,
) {
  return bffFetch<Ceremony>(`admin/ceremonies/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function createPackage(body: {
  ceremonyId: string;
  name: string;
  description?: string;
  priceCents: number;
  features?: string[];
  maxGuests?: number;
  sortOrder?: number;
  isActive?: boolean;
}) {
  return bffFetch<AwardPackage>("admin/packages", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updatePackage(
  id: string,
  body: Partial<{
    name: string;
    description: string;
    priceCents: number;
    features: string[];
    maxGuests: number;
    sortOrder: number;
    isActive: boolean;
  }>,
) {
  return bffFetch<AwardPackage>(`admin/packages/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deletePackage(id: string) {
  return bffFetch<void>(`admin/packages/${id}`, { method: "DELETE" });
}

export function listBankAccounts(): Promise<BankAccount[]> {
  return bffFetch<BankAccount[]>("admin/bank-accounts");
}

export function createBankAccount(body: {
  bankName: string;
  branchName?: string;
  accountName: string;
  accountNumber: string;
  instructions?: string;
  isActive?: boolean;
}) {
  return bffFetch<BankAccount>("admin/bank-accounts", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateBankAccount(
  id: string,
  body: Partial<{
    bankName: string;
    branchName: string;
    accountName: string;
    accountNumber: string;
    instructions: string;
    isActive: boolean;
  }>,
) {
  return bffFetch<BankAccount>(`admin/bank-accounts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deleteBankAccount(id: string) {
  return bffFetch<void>(`admin/bank-accounts/${id}`, { method: "DELETE" });
}

export function getPaymentSettingsStatus(): Promise<PaymentSettingsStatus> {
  return bffFetch<PaymentSettingsStatus>("admin/settings/payment-status");
}
