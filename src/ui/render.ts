import type { Analysis, RiskLevel, Scenario, TransferProposal } from '../domain/types';
import { byId, el, fillTable } from './dom';

const RISK_LABEL: Record<RiskLevel, string> = {
  critical: 'Critical',
  high: 'High',
  moderate: 'Watch',
  ok: 'OK',
};

function badge(risk: RiskLevel, text?: string): HTMLElement {
  return el('span', text ?? RISK_LABEL[risk], `badge ${risk}`);
}

function days(n: number): string {
  return Number.isFinite(n) ? `${n.toFixed(1)} d` : '—';
}

export function renderAll(
  scenario: Scenario,
  analysis: Analysis,
  approved: ReadonlySet<string>,
  onApprove: (t: TransferProposal) => void,
): void {
  const name = (id: string): string =>
    scenario.facilities.find((f) => f.id === id)?.name ??
    scenario.medicines.find((m) => m.id === id)?.name ??
    id;

  renderKpis(analysis);

  const list = byId<HTMLOListElement>('insights');
  list.replaceChildren(
    ...analysis.insights.map((i) => {
      const li = el('li', undefined, `insight ${i.severity}`);
      const head = el('p', undefined, 'insight-head');
      head.append(badge(i.severity), el('strong', ` ${name(i.medicineId)} · ${name(i.facilityId)}`));
      li.append(head, el('p', i.why), el('p', `Recommended: ${i.action}`, 'action'));
      return li;
    }),
  );

  fillTable(
    byId('forecast'),
    'Days of stock left per medicine and facility',
    ['Medicine', ...scenario.facilities.map((f) => f.name)],
    scenario.medicines.map((m) => [
      name(m.id),
      ...scenario.facilities.map((fac) => {
        const f = analysis.forecasts.find((x) => x.medicineId === m.id && x.facilityId === fac.id);
        if (!f) return '—';
        const cell = el('span', undefined, 'cell');
        cell.append(
          badge(f.risk, days(f.daysOfCover)),
          el(
            'small',
            ` ${f.onHand} on hand · ${f.dailyDemand.toFixed(1)}/day${f.stockoutDate ? ` · out ${f.stockoutDate}` : ''}`,
          ),
        );
        return cell;
      }),
    ]),
  );

  fillTable(
    byId('transfers'),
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
    analysis.transfers.map((t) => {
      const done = approved.has(t.id);
      const btn = el('button', done ? 'Approved' : 'Approve', done ? 'btn done' : 'btn');
      btn.type = 'button';
      btn.disabled = done;
      btn.setAttribute(
        'aria-label',
        `Approve transfer of ${t.quantity} units of ${name(t.medicineId)} from ${name(t.fromFacilityId)} to ${name(t.toFacilityId)}`,
      );
      btn.addEventListener('click', () => onApprove(t));
      return [
        name(t.medicineId),
        name(t.fromFacilityId),
        name(t.toFacilityId),
        String(t.quantity),
        `${t.batchId} (${t.batchExpiry})`,
        `${t.distanceKm} km · ${t.transitDays} d`,
        `+${t.coverGainedDays.toFixed(0)} d`,
        String(t.wasteAvoided),
        btn,
      ];
    }),
  );

  fillTable(
    byId('expiry'),
    'Batches at risk of expiring',
    ['Medicine', 'Facility', 'Batch', 'Expires', 'Units', 'Units at risk', 'Action'],
    analysis.expiryRisks.map((r) => [
      name(r.medicineId),
      name(r.facilityId),
      r.batchId,
      `${r.expiry} (${r.daysToExpiry} d)`,
      String(r.quantity),
      String(r.unitsAtRisk),
      badge(
        r.action === 'redistribute' || r.action === 'expired' ? 'high' : 'moderate',
        r.action.replace('-', ' '),
      ),
    ]),
  );

  fillTable(
    byId('purchases'),
    'Purchase recommendations',
    ['Medicine', 'Facility', 'Order units', 'Order by', 'Why'],
    analysis.purchases.map((p) => [
      name(p.medicineId),
      name(p.facilityId),
      String(p.quantity),
      p.orderBy,
      p.reason,
    ]),
  );
}

function renderKpis(a: Analysis): void {
  const atRisk = a.forecasts.filter((f) => f.risk === 'critical' || f.risk === 'high').length;
  const waste = a.expiryRisks.reduce((s, r) => s + (r.action === 'redistribute' ? r.unitsAtRisk : 0), 0);
  const saved = a.transfers.reduce((s, t) => s + t.wasteAvoided, 0);
  const items: [string, string][] = [
    [String(atRisk), 'stockouts predicted'],
    [String(a.transfers.length), 'transfers proposed'],
    [`${saved}/${waste}`, 'expiring units rescued'],
    [String(a.purchases.length), 'purchase orders'],
  ];
  byId('kpis').replaceChildren(
    ...items.map(([value, label]) => {
      const card = el('div', undefined, 'kpi');
      card.append(el('span', value, 'kpi-v'), el('span', label, 'kpi-l'));
      return card;
    }),
  );
}
