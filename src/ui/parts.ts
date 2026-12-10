/** Small presentational building blocks shared by the overview and the tables. */
import type { RiskLevel } from '../domain/types';
import { el } from './dom';

/** Default wording for each risk level. */
export const RISK_LABEL: Readonly<Record<RiskLevel, string>> = {
  critical: 'Critical',
  high: 'High',
  moderate: 'Watch',
  ok: 'Healthy',
};

/** A status label: coloured dot plus text, so colour never carries the meaning alone. */
export function status(risk: RiskLevel, text: string = RISK_LABEL[risk]): HTMLElement {
  const pill = el('span', undefined, `status ${risk}`);
  pill.append(el('span', undefined, 'dot'), document.createTextNode(text));
  return pill;
}

/** Days of cover for display; unlimited cover shows as a dash. */
export function days(n: number): string {
  return Number.isFinite(n) ? `${n.toFixed(1)} d` : '—';
}

/** Formats an ISO date as "11 Dec 2026", in UTC so it never shifts by timezone. */
export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Splits "Facility A · District Hospital" into its short name and its type. */
export function splitName(full: string): { readonly name: string; readonly type: string } {
  const [name = full, type = ''] = full.split(' · ');
  return { name, type };
}

/** A two-line cell: a main value and a muted detail underneath. */
export function stacked(main: string | Node, detail: string): HTMLElement {
  const cell = el('span', undefined, 'cell');
  cell.append(typeof main === 'string' ? el('span', main, 'cell-main') : main, el('small', detail));
  return cell;
}
