import type { Permission } from "@/lib/permissions";

export const NAV_ITEMS: { label: string; href: string; permission?: Permission }[] = [
  { label: "Dashboard", href: "/" },
  { label: "Leads & Follow-ups", href: "/leads", permission: "LEADS_READ" },
  { label: "Registrations", href: "/registrations", permission: "REGISTRATIONS_READ" },
  { label: "Payment Approvals", href: "/payments", permission: "PAYMENTS_READ" },
  { label: "Ceremonies & Packages", href: "/ceremonies", permission: "CEREMONIES_WRITE" },
  { label: "Form Builder", href: "/form-builder", permission: "CEREMONIES_WRITE" },
  { label: "Bank & Settings", href: "/settings", permission: "SETTINGS_READ" },
  { label: "Staff & Workers", href: "/staff", permission: "STAFF_READ" },
  { label: "Audit Log", href: "/audit", permission: "AUDIT_READ" },
];
