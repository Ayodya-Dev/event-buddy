export function formatLkr(cents: number): string {
  const major = cents / 100;
  const hasDecimals = cents % 100 !== 0;
  return `LKR ${new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(major)}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-LK", { dateStyle: "medium" }).format(new Date(iso));
}

export function normalizePhoneForWhatsApp(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  if (hasPlus) return digits;
  if (digits.startsWith("00") && digits.length > 4) return digits.slice(2);
  if (digits.startsWith("94") && digits.length >= 11) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `94${digits.slice(1)}`;
  if (digits.length === 9 && /^[1-9]/.test(digits)) return `94${digits}`;
  return digits;
}

export function buildWhatsAppLink(phone: string, message?: string): string {
  const num = normalizePhoneForWhatsApp(phone);
  if (!num) return "#";
  const base = `https://wa.me/${num}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function getPublicWebUrl(): string {
  return (process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}
