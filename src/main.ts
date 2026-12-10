import { sampleScenario } from './data/sample';
import { analyze, DEFAULT_SETTINGS, summarize } from './domain/analyze';
import { makeNames } from './domain/inventory';
import type { Settings, TransferProposal } from './domain/types';
import { byId } from './ui/dom';
import {
  renderExpiry,
  renderForecast,
  renderInsights,
  renderKpis,
  renderPurchases,
  renderTransfers,
} from './ui/render';

const names = makeNames(sampleScenario);
const approved = new Set<string>();
let settings: Settings = DEFAULT_SETTINGS;

/** Wires a range input to a setting; non-numeric input is ignored rather than fed to the engine. */
function slider(id: string, format: (v: number) => string, apply: (v: number) => Settings): void {
  const input = byId(id, HTMLInputElement);
  const out = byId(`${id}-out`, HTMLOutputElement);
  input.addEventListener('input', () => {
    const value = Number(input.value);
    if (!Number.isFinite(value)) return;
    out.textContent = format(value);
    input.setAttribute('aria-valuetext', format(value));
    settings = apply(value);
    update();
  });
}

function approve(t: TransferProposal): void {
  approved.add(t.id);
  byId('approved', HTMLElement).textContent =
    `Transfer approved: ${t.quantity} units, batch ${t.batchId}, ` +
    `${names.facility(t.fromFacilityId)} → ${names.facility(t.toFacilityId)}. ` +
    'A dispatch note is ready for the logistics team.';
  update();
  // The table was redrawn, so return focus to the confirmation instead of losing it to the page.
  byId('approved', HTMLElement).focus();
}

/** Re-runs the full analysis and redraws every panel. */
function update(): void {
  const analysis = analyze(sampleScenario, settings);
  renderKpis(summarize(analysis));
  renderInsights(analysis, names);
  renderForecast(sampleScenario, analysis, names);
  renderTransfers(analysis, names, approved, approve);
  renderExpiry(analysis, names);
  renderPurchases(analysis, names);
}

const today = byId('today', HTMLTimeElement);
today.dateTime = sampleScenario.today;
today.textContent = sampleScenario.today;
slider(
  'surge',
  (v) => `${v.toFixed(1)}×`,
  (v) => ({ ...settings, demandMultiplier: v }),
);
slider(
  'maxkm',
  (v) => `${v} km`,
  (v) => ({ ...settings, maxTransferKm: v }),
);
slider(
  'speed',
  (v) => `${v} km/day`,
  (v) => ({ ...settings, kmPerDay: v }),
);
update();
