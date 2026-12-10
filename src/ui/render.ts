/** Overview widgets: headline stats, action queue, stock health and facility tiles. */
import type { Summary } from '../domain/analyze';
import type { Names } from '../domain/inventory';
import type { FacilityRollup, RiskMix } from '../domain/rollup';
import type { Analysis, RiskLevel } from '../domain/types';
import { byId, el } from './dom';
import { RISK_LABEL, splitName, status } from './parts';

/** Draw order for the stock-health bar and legend: most urgent first. */
const RISK_ORDER: readonly RiskLevel[] = ['critical', 'high', 'moderate', 'ok'];

/** A change against the baseline scenario; `higherIsWorse` decides its colour. */
function delta(now: number, base: number | undefined, higherIsWorse: boolean): HTMLElement | null {
  if (base === undefined || now === base) return null;
  const diff = now - base;
  const worse = diff > 0 === higherIsWorse;
  return el('span', `${diff > 0 ? '+' : ''}${diff} vs baseline`, `delta ${worse ? 'worse' : 'better'}`);
}

function kpiCard(label: string, value: string, sub: string, extra: HTMLElement | null): HTMLElement {
  const card = el('div', undefined, 'kpi');
  const row = el('div', undefined, 'kpi-row');
  row.append(el('span', value, 'kpi-v'));
  if (extra) row.append(extra);
  card.append(el('span', label, 'kpi-l'), row, el('span', sub, 'kpi-sub'));
  return card;
}

function meter(share: number): HTMLElement {
  const track = el('div', undefined, 'meter');
  const fill = el('span');
  fill.style.width = `${Math.round(share * 100)}%`;
  track.append(fill);
  return track;
}

/** Headline numbers, each compared with the baseline when a scenario slider has moved. */
export function renderKpis(s: Summary, base?: Summary): void {
  const rescuedShare = s.expiringUnits > 0 ? s.expiringUnitsRescued / s.expiringUnits : 1;
  const rescued = kpiCard(
    'Expiring stock rescued',
    `${Math.round(rescuedShare * 100)}%`,
    `${s.expiringUnitsRescued} of ${s.expiringUnits} units moved before expiry`,
    null,
  );
  rescued.append(meter(rescuedShare));
  byId('kpis', HTMLElement).replaceChildren(
    kpiCard(
      'Stockouts predicted',
      String(s.stockoutsPredicted),
      'Critical or high risk',
      delta(s.stockoutsPredicted, base?.stockoutsPredicted, true),
    ),
    kpiCard(
      'Transfers proposed',
      String(s.transfersProposed),
      'Awaiting approval',
      delta(s.transfersProposed, base?.transfersProposed, false),
    ),
    rescued,
    kpiCard(
      'Purchase orders',
      String(s.purchaseOrders),
      'Where no facility can spare stock',
      delta(s.purchaseOrders, base?.purchaseOrders, true),
    ),
  );
  byId('baseline-note', HTMLElement).textContent = base
    ? 'Scenario applied. Changes are shown against the baseline.'
    : 'Baseline scenario';
  byId('summary', HTMLElement).textContent =
    `${s.stockoutsPredicted} stockouts predicted, ${s.transfersProposed} transfers proposed, ` +
    `${s.expiringUnitsRescued} of ${s.expiringUnits} expiring units rescued, ${s.purchaseOrders} purchase orders`;
}

/** The action queue: why each risk exists, who it affects and what to do, most urgent first. */
export function renderInsights(a: Analysis, names: Names): void {
  byId('insights', HTMLOListElement).replaceChildren(
    ...a.insights.map((i) => {
      const li = el('li');
      li.append(
        status(i.severity),
        el(
          'p',
          `${names.medicine(i.medicineId)} · ${splitName(names.facility(i.facilityId)).name}`,
          'queue-title',
        ),
        el('p', i.why, 'queue-why'),
        el('p', `Recommended: ${i.action}`, 'queue-action'),
      );
      return li;
    }),
  );
}

/** One bar split by risk level, with a legend that carries the numbers in text. */
export function renderHealth(mix: RiskMix): void {
  const total = RISK_ORDER.reduce((sum, r) => sum + mix[r], 0);
  byId('health-bar', HTMLElement).replaceChildren(
    ...RISK_ORDER.filter((r) => mix[r] > 0).map((r) => {
      const segment = el('span', undefined, `fill-${r}`);
      segment.style.flexGrow = String(mix[r]);
      return segment;
    }),
  );
  byId('health-legend', HTMLUListElement).replaceChildren(
    ...RISK_ORDER.map((r) => {
      const li = el('li');
      const share = total > 0 ? Math.round((mix[r] / total) * 100) : 0;
      li.append(el('span', undefined, `swatch fill-${r}`), el('span', RISK_LABEL[r]));
      li.append(el('strong', String(mix[r])), el('span', `${share}%`, 'share'));
      return li;
    }),
  );
}

function facilityStat(label: string, value: string): HTMLElement {
  const item = el('div');
  item.append(el('dt', label), el('dd', value));
  return item;
}

/** A tile per facility: its risk, and the stock moving in and out of it. */
export function renderFacilities(rollups: readonly FacilityRollup[], names: Names): void {
  byId('facilities', HTMLUListElement).replaceChildren(
    ...rollups.map((r) => {
      const { name, type } = splitName(names.facility(r.facilityId));
      const head = el('div', undefined, 'facility-head');
      const title = el('div');
      title.append(el('p', name, 'facility-name'), el('p', type, 'facility-type'));
      head.append(title, r.atRisk > 0 ? status('high', `${r.atRisk} at risk`) : status('ok', 'Stable'));
      const stats = el('dl', undefined, 'facility-stats');
      stats.append(
        facilityStat('Units in', String(r.unitsIn)),
        facilityStat('Units out', String(r.unitsOut)),
        facilityStat('Expiring', String(r.expiringUnits)),
      );
      const tile = el('li', undefined, 'facility');
      tile.append(head, stats);
      return tile;
    }),
  );
}
