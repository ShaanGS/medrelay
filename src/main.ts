import { sampleScenario } from './data/sample';
import { analyze, DEFAULT_SETTINGS } from './domain/analyze';
import type { Settings, TransferProposal } from './domain/types';
import { byId } from './ui/dom';
import { renderAll } from './ui/render';

const approved = new Set<string>();
let settings: Settings = DEFAULT_SETTINGS;

function slider(id: string, format: (v: number) => string, apply: (v: number) => Settings): void {
  const input = byId<HTMLInputElement>(id);
  const out = byId<HTMLOutputElement>(`${id}-out`);
  input.addEventListener('input', () => {
    const value = Number(input.value);
    out.textContent = format(value);
    settings = apply(value);
    update();
  });
}

function approve(t: TransferProposal): void {
  approved.add(t.id);
  byId('approved').textContent =
    `Transfer approved: ${t.quantity} units, batch ${t.batchId}, ${t.fromFacilityId} → ${t.toFacilityId}. ` +
    'A dispatch note is ready for the logistics team.';
  update();
}

function update(): void {
  renderAll(sampleScenario, analyze(sampleScenario, settings), approved, approve);
}

byId('today').textContent = sampleScenario.today;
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
