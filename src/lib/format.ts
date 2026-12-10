/** Display formatting shared by the landing page and the dashboard. */

/** Formats an ISO date as "11 Dec 2026", in UTC so it never shifts by timezone. */
export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Formats an ISO date as "15 Dec" for tight spaces such as card footers. */
export function formatShortDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/** Splits "Facility A · District Hospital" into its short name and its type. */
export function splitName(full: string): { readonly name: string; readonly type: string } {
  const [name = full, type = ''] = full.split(' · ');
  return { name, type };
}

/** Days of cover for display; unlimited cover shows as a dash. */
export function days(n: number): string {
  return Number.isFinite(n) ? `${n.toFixed(1)} days` : '—';
}

/** "1 unit" / "3 units". */
export function units(n: number): string {
  return `${n} ${n === 1 ? 'unit' : 'units'}`;
}

/** "Facility B → A": drops the shared first word so a route fits a narrow label. */
export function route(from: string, to: string): string {
  const [head = '', ...rest] = to.split(' ');
  return from.split(' ')[0] === head && rest.length > 0 ? `${from} → ${rest.join(' ')}` : `${from} → ${to}`;
}
