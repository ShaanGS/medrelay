import type { Summary } from '../domain/analyze';
import type { Names } from '../domain/inventory';
import type { Analysis, ExpiryRisk, RiskLevel, Scenario, TransferProposal } from '../domain/types';
import { byId, el, fillTable } from './dom';

const RISK_LABEL: Record<RiskLevel, string> = {
  critical: 'Critical',
  high: 'High',
  moderate: 'Watch',
  ok: 'OK',
};

/** A coloured risk pill; the text, not the colour, carries the meaning. */
function badge(risk: RiskLevel, text?: string): HTMLElement {
  return el('span', text ?? RISK_LABEL[risk], `badge ${risk}`);
}

/** How each expiry action is shown: its severity colour and its label. */
const ACTION_BADGE: Record<ExpiryRisk['action'], { readonly risk: RiskLevel; readonly label: string }> = {
  redistribute: { risk: 'high', label: 'Redistribute' },
  expired: { risk: 'high', label: 'Expired' },
  'use-first': { risk: 'moderate', label: 'Use first' },
};

function days(n: number): string {
  return Number.isFinite(n) ? `${n.toFixed(1)} d` : '—';
}

/** Network headline numbers, plus a one-line summary for screen readers. */
export function renderKpis(s: Summary): void {
  const items: readonly (readonly [string, string])[] = [
    [String(s.stockoutsPredicted), 'stockouts predicted'],
    [String(s.transfersProposed), 'transfers proposed'],
    [`${s.expiringUnitsRescued}/${s.expiringUnits}`, 'expiring units rescued'],
    [String(s.purchaseOrders), 'purchase orders'],
  ];
  byId('kpis', HTMLElement).replaceChildren(
    ...items.map(([value, label]) => {
      const card = el('div', undefined, 'kpi');
      card.append(el('span', value, 'kpi-v'), el('span', label, 'kpi-l'));
      return card;
    }),
  );
  byId('summary', HTMLElement).textContent = items.map(([value, label]) => `${value} ${label}`).join(', ');
}

/** The decision feed: why, who, and the recommended action, most severe first. */
export function renderInsights(a: Analysis, names: Names): void {
  byId('insights', HTMLOListElement).replaceChildren(
    ...a.insights.map((i) => {
      const li = el('li', undefined, `insight ${i.severity}`);
      const head = el('p', undefined, 'insight-head');
      head.append(
        badge(i.severity),
        el('strong', ` ${names.medicine(i.medicineId)} · ${names.facility(i.facilityId)}`),
      );
      li.append(head, el('p', i.why), el('p', `Recommended: ${i.action}`, 'action'));
      return li;
    }),
  );
}

/** Medicine × facility matrix of days of cover. */
export function renderForecast(scenario: Scenario, a: Analysis, names: Names): void {
  fillTable(
    byId('forecast', HTMLTableElement),
    'Days of stock left per medicine and facility',
    ['Medicine', ...scenario.facilities.map((f) => f.name)],
    scenario.medicines.map((m) => [
      names.medicine(m.id),
      ...scenario.facilities.map((fac) => {
        const f = a.forecasts.find((x) => x.medicineId === m.id && x.facilityId === fac.id);
        if (!f) return '—';
        const out = f.stockoutDate ? ` · out ${f.stockoutDate}` : '';
        const cell = el('span', undefined, 'cell');
        cell.append(
          badge(f.risk, days(f.daysOfCover)),
          el('small', ` ${f.onHand} on hand · ${f.dailyDemand.toFixed(1)}/day${out}`),
        );
        return cell;
      }),
    ]),
  );
}

function approveButton(t: TransferProposal, done: boolean, names: Names, onApprove: () => void): HTMLElement {
  const btn = el('button', done ? 'Approved' : 'Approve', done ? 'btn done' : 'btn');
  btn.type = 'button';
  btn.disabled = done;
  btn.setAttribute(
    'aria-label',
    `Approve transfer of ${t.quantity} units of ${names.medicine(t.medicineId)} ` +
      `from ${names.facility(t.fromFacilityId)} to ${names.facility(t.toFacilityId)}`,
  );
  btn.addEventListener('click', onApprove);
  return btn;
}

/** Transfer proposals, each waiting for a human to approve it. */
export function renderTransfers(
  a: Analysis,
  names: Names,
  approved: ReadonlySet<string>,
  onApprove: (t: TransferProposal) => void,
): void {
  fillTable(
    byId('transfers', HTMLTableElement),
    'Transfer proposals awaiting approval',
    [
      'Medicine',
      'From',
      'To',
      'Units',
      'Batch (expiry)',
      'Distance',
      'Cover gained',
      'Waste avoided',
      'Decision',
    ],
    a.transfers.map((t) => [
      names.medicine(t.medicineId),
      names.facility(t.fromFacilityId),
      names.facility(t.toFacilityId),
      String(t.quantity),
      `${t.batchId} (${t.batchExpiry})`,
      `${t.distanceKm} km · ${t.transitDays} d`,
      `+${t.coverGainedDays.toFixed(0)} d`,
      String(t.wasteAvoided),
      approveButton(t, approved.has(t.id), names, () => {
        onApprove(t);
      }),
    ]),
  );
}

/** Batches that will expire unused or should be dispensed first. */
export function renderExpiry(a: Analysis, names: Names): void {
  fillTable(
    byId('expiry', HTMLTableElement),
    'Batches at risk of expiring',
    ['Medicine', 'Facility', 'Batch', 'Expires', 'Units', 'Units at risk', 'Action'],
    a.expiryRisks.map((r) => [
      names.medicine(r.medicineId),
      names.facility(r.facilityId),
      r.batchId,
      `${r.expiry} (${r.daysToExpiry} d)`,
      String(r.quantity),
      String(r.unitsAtRisk),
      badge(ACTION_BADGE[r.action].risk, ACTION_BADGE[r.action].label),
    ]),
  );
}

/** Purchase orders for what transfers can't cover. */
export function renderPurchases(a: Analysis, names: Names): void {
  fillTable(
    byId('purchases', HTMLTableElement),
    'Purchase recommendations',
    ['Medicine', 'Facility', 'Order units', 'Order by', 'Why'],
    a.purchases.map((p) => [
      names.medicine(p.medicineId),
      names.facility(p.facilityId),
      String(p.quantity),
      p.orderBy,
      p.reason,
    ]),
  );
}
