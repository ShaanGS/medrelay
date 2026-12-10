/** Data tables: forecast matrix, transfer proposals, expiry watch and purchase orders. */
import type { Names } from '../domain/inventory';
import type { Analysis, ExpiryRisk, RiskLevel, Scenario, TransferProposal } from '../domain/types';
import { byId, el, fillTable } from './dom';
import { days, formatDate, splitName, stacked, status } from './parts';

/** How each expiry action is shown: its severity colour and its label. */
const ACTION_BADGE: Readonly<
  Record<ExpiryRisk['action'], { readonly risk: RiskLevel; readonly label: string }>
> = {
  redistribute: { risk: 'high', label: 'Redistribute' },
  expired: { risk: 'critical', label: 'Expired' },
  'use-first': { risk: 'moderate', label: 'Use first' },
};

/** Medicine × facility matrix of days of cover. */
export function renderForecast(scenario: Scenario, a: Analysis): void {
  fillTable(
    byId('forecast', HTMLTableElement),
    'Days of stock left per medicine and facility',
    ['Medicine', ...scenario.facilities.map((f) => splitName(f.name).name)],
    scenario.medicines.map((m) => [
      stacked(splitName(m.name).type || m.name, splitName(m.name).name),
      ...scenario.facilities.map((fac) => {
        const f = a.forecasts.find((x) => x.medicineId === m.id && x.facilityId === fac.id);
        if (!f) return '—';
        const out = f.stockoutDate ? ` · out ${formatDate(f.stockoutDate)}` : '';
        return stacked(
          status(f.risk, days(f.daysOfCover)),
          `${f.onHand} on hand · ${f.dailyDemand.toFixed(1)}/day${out}`,
        );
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

/** Transfer proposals, each waiting for a human to approve it; the sidebar shows how many are pending. */
export function renderTransfers(
  a: Analysis,
  names: Names,
  approved: ReadonlySet<string>,
  onApprove: (t: TransferProposal) => void,
): void {
  const short = (id: string): string => splitName(names.facility(id)).name;
  fillTable(
    byId('transfers', HTMLTableElement),
    'Transfer proposals awaiting approval',
    ['Medicine', 'Route', 'Units', 'Batch', 'Cover gained', 'Waste avoided', 'Decision'],
    a.transfers.map((t) => [
      splitName(names.medicine(t.medicineId)).type || names.medicine(t.medicineId),
      stacked(
        `${short(t.fromFacilityId)} → ${short(t.toFacilityId)}`,
        `${t.distanceKm} km · ${t.transitDays} d transit`,
      ),
      String(t.quantity),
      stacked(t.batchId, `expires ${formatDate(t.batchExpiry)}`),
      `+${t.coverGainedDays.toFixed(0)} days`,
      `${t.wasteAvoided} units`,
      approveButton(t, approved.has(t.id), names, () => {
        onApprove(t);
      }),
    ]),
  );
  const pending = a.transfers.filter((t) => !approved.has(t.id)).length;
  byId('nav-transfers', HTMLElement).textContent = pending > 0 ? String(pending) : '';
}

/** Batches that will expire unused or should be dispensed first. */
export function renderExpiry(a: Analysis, names: Names): void {
  fillTable(
    byId('expiry', HTMLTableElement),
    'Batches at risk of expiring',
    ['Batch', 'Facility', 'Expires', 'At risk', 'Action'],
    a.expiryRisks.map((r) => [
      stacked(r.batchId, splitName(names.medicine(r.medicineId)).type),
      splitName(names.facility(r.facilityId)).name,
      stacked(`${r.daysToExpiry} days`, formatDate(r.expiry)),
      `${r.unitsAtRisk} of ${r.quantity}`,
      status(ACTION_BADGE[r.action].risk, ACTION_BADGE[r.action].label),
    ]),
  );
}

/** Purchase orders for what transfers can't cover. */
export function renderPurchases(a: Analysis, names: Names): void {
  fillTable(
    byId('purchases', HTMLTableElement),
    'Purchase recommendations',
    ['Medicine', 'Facility', 'Order', 'Order by'],
    a.purchases.map((p) => [
      stacked(splitName(names.medicine(p.medicineId)).type, p.reason),
      splitName(names.facility(p.facilityId)).name,
      `${p.quantity} units`,
      formatDate(p.orderBy),
    ]),
  );
}
