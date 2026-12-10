/** Date helpers on ISO calendar dates (YYYY-MM-DD), computed in UTC so results never shift by timezone. */

const MS_PER_DAY = 86_400_000;

function toUtc(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((toUtc(toIso) - toUtc(fromIso)) / MS_PER_DAY);
}

export function addDays(iso: string, days: number): string {
  return new Date(toUtc(iso) + Math.floor(days) * MS_PER_DAY).toISOString().slice(0, 10);
}
