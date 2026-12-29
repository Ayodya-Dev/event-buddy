export function csvCell(value: string | number | null | undefined): string {
  const str = value == null ? '' : String(value);
  // Mitigate Excel CSV formula injection on leading =, +, -, @
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Builds a UTF-8 BOM CSV string so Microsoft Excel opens Unicode names cleanly. */
export function buildCsv(
  headers: string[],
  rows: (string | number | null | undefined)[][],
): string {
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((row) => row.map(csvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}
