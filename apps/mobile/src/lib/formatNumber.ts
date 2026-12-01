// Plain number display (no Intl) so Vitest and Hermes format the same way.

/** "1,284,000" or "12,345.67": commas between thousands in the whole part of an already-formatted number. */
export function groupThousands(value: number | string): string {
  const text = typeof value === 'number' ? String(value) : value;
  const [whole = '', fraction] = text.split('.');
  const sign = whole.startsWith('-') ? '-' : '';
  const digits = sign ? whole.slice(1) : whole;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? `${sign}${grouped}` : `${sign}${grouped}.${fraction}`;
}

/** "1 activity", "0 activities", "1,284 activities". */
export function formatCount(count: number, singular: string, plural: string): string {
  return `${groupThousands(Math.max(0, Math.floor(count)))} ${count === 1 ? singular : plural}`;
}
