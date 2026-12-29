/**
 * Normalize phone numbers for duplicate detection & WhatsApp links.
 * Defaults local Sri Lankan numbers (e.g. 077 123 4567 -> +94771234567) while
 * preserving explicit international prefixes (+44..., +971..., 0044...).
 */
export function normalizePhone(raw: string, defaultCountryCode = '94'): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  if (hasPlus) {
    return `+${digits}`;
  }
  if (digits.startsWith('00') && digits.length > 4) {
    return `+${digits.slice(2)}`;
  }
  if (digits.startsWith(defaultCountryCode) && digits.length >= 11) {
    return `+${digits}`;
  }
  if (digits.startsWith('0') && digits.length === 10) {
    return `+${defaultCountryCode}${digits.slice(1)}`;
  }
  if (digits.length === 9 && /^[1-9]/.test(digits)) {
    return `+${defaultCountryCode}${digits}`;
  }
  return `+${digits}`;
}

export function whatsappUrl(phone: string, message?: string): string {
  const normalized = normalizePhone(phone).replace(/^\+/, '');
  if (!normalized) return '';
  const base = `https://wa.me/${normalized}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
