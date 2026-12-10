/** Date helpers on ISO calendar dates (YYYY-MM-DD), computed in UTC so results never shift by timezone. */

const MS_PER_DAY = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses an ISO calendar date to UTC milliseconds; throws on anything else so bad data fails loudly. */
function toUtc(iso: string): number {
  const match = ISO_DATE.exec(iso);
  if (!match) throw new RangeError(`Invalid ISO date: "${iso}"`);
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Whole calendar days from `fromIso` to `toIso` (negative when `toIso` is earlier). */
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((toUtc(toIso) - toUtc(fromIso)) / MS_PER_DAY);
}

/** The ISO date `days` whole days after `iso` (fractions are dropped). */
export function addDays(iso: string, days: number): string {
  return new Date(toUtc(iso) + Math.floor(days) * MS_PER_DAY).toISOString().slice(0, 10);
}
