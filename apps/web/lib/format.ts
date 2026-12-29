export function minorToMajor(minor: number): number {
  return minor / 100;
}

/** Format a minor-unit price in its currency. Defaults to the Polish locale. */
export function formatMoney(minor: number, currency: string, locale = "pl-PL"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(minorToMajor(minor));
}

/** Format LKR amounts stored in minor units (cents), e.g. 4500000 -> "LKR 45,000". */
export function formatLkr(cents: number): string {
  const major = cents / 100;
  const hasDecimals = cents % 100 !== 0;
  return `LKR ${new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(major)}`;
}

/** Format an ISO date string (YYYY-MM-DD or full ISO) for display. */
export function formatDate(iso: string, locale = "pl-PL"): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(iso));
}

export function formatEventDate(iso: string | null | undefined): string {
  if (!iso) return "Date To Be Announced";
  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "full",
  }).format(new Date(iso));
}
