import { useCallback, useMemo, useState } from 'react';
import { sampleScenario } from '@/data/sample';
import { analyze, DEFAULT_SETTINGS, summarize, type Summary } from '@/domain/analyze';
import { makeNames, type Names } from '@/domain/inventory';
import { networkDemand } from '@/domain/rollup';
import type { Analysis, Scenario, Settings, TransferProposal } from '@/domain/types';
import { splitName } from '@/lib/format';

/** Everything the dashboard renders, derived from the scenario, the what-if settings and the approvals. */
export interface Plan {
  readonly scenario: Scenario;
  readonly names: Names;
  readonly analysis: Analysis;
  readonly summary: Summary;
  /** The baseline summary, only when a setting differs from the defaults. */
  readonly baseline: Summary | undefined;
  /** Network units used per day, scaled by the demand surge. */
  readonly demand: readonly number[];
  readonly settings: Settings;
  readonly approved: ReadonlySet<string>;
  readonly query: string;
  readonly message: string;
}

/** The actions the dashboard can take on a plan. */
export interface PlanActions {
  readonly setSetting: (key: keyof Settings, value: number) => void;
  readonly resetSettings: () => void;
  readonly approve: (t: TransferProposal) => void;
  readonly approveAll: () => void;
  readonly setQuery: (q: string) => void;
}

const BASELINE = summarize(analyze(sampleScenario, DEFAULT_SETTINGS));
const NAMES = makeNames(sampleScenario);
const DEMAND = networkDemand(sampleScenario);

function sameSettings(a: Settings, b: Settings): boolean {
  return (
    a.demandMultiplier === b.demandMultiplier &&
    a.maxTransferKm === b.maxTransferKm &&
    a.kmPerDay === b.kmPerDay
  );
}

/** One sentence confirming a transfer approval, for the visible notice and screen readers. */
export function approvalMessage(t: TransferProposal, names: Names): string {
  const from = splitName(names.facility(t.fromFacilityId)).name;
  const to = splitName(names.facility(t.toFacilityId)).name;
  return `Transfer approved: ${t.quantity} units of ${splitName(names.medicine(t.medicineId)).type} from ${from} to ${to}. A dispatch note is ready.`;
}

/** Builds a plan from settings, approvals and search: pure, so the landing page and tests can use it too. */
export function buildPlan(
  settings: Settings = DEFAULT_SETTINGS,
  approved: ReadonlySet<string> = new Set(),
  query = '',
  message = '',
  analysis: Analysis = analyze(sampleScenario, settings),
): Plan {
  return {
    scenario: sampleScenario,
    names: NAMES,
    analysis,
    summary: summarize(analysis),
    baseline: sameSettings(settings, DEFAULT_SETTINGS) ? undefined : BASELINE,
    demand: DEMAND.map((d) => d * settings.demandMultiplier),
    settings,
    approved,
    query,
    message,
  };
}

/** Dashboard state: settings, approvals and search, with the analysis recomputed only when settings change. */
export function usePlan(): readonly [Plan, PlanActions] {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [approved, setApproved] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const analysis = useMemo(() => analyze(sampleScenario, settings), [settings]);

  const approve = useCallback((t: TransferProposal) => {
    setApproved((prev) => new Set(prev).add(t.id));
    setMessage(approvalMessage(t, NAMES));
  }, []);
  const approveAll = useCallback(() => {
    const pending = analysis.transfers.filter((t) => !approved.has(t.id));
    setApproved((prev) => new Set([...prev, ...pending.map((t) => t.id)]));
    setMessage(`${pending.length} transfers approved. Dispatch notes are ready.`);
  }, [analysis, approved]);

  const plan = buildPlan(settings, approved, query, message, analysis);
  const actions: PlanActions = {
    setSetting: (key, value) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    resetSettings: () => {
      setSettings(DEFAULT_SETTINGS);
    },
    approve,
    approveAll,
    setQuery,
  };
  return [plan, actions] as const;
}

/** True when a medicine or facility name contains the search text (case-insensitive). */
export function matches(query: string, ...labels: string[]): boolean {
  const q = query.trim().toLowerCase();
  return q === '' || labels.some((l) => l.toLowerCase().includes(q));
}
