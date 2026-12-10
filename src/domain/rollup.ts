import { forecastAtRisk, sumQuantity } from './inventory';
import type { Analysis, RiskLevel, Scenario } from './types';

/** How many medicine–facility pairs sit at each risk level. */
export type RiskMix = Readonly<Record<RiskLevel, number>>;

/** Counts forecasts per risk level, so the UI can draw the network's stock health. */
export function riskMix(a: Pick<Analysis, 'forecasts'>): RiskMix {
  const mix: Record<RiskLevel, number> = { critical: 0, high: 0, moderate: 0, ok: 0 };
  for (const f of a.forecasts) mix[f.risk] += 1;
  return mix;
}

/** One facility's position in the plan. */
export interface FacilityRollup {
  readonly facilityId: string;
  /** Medicines predicted to run out here soon (critical or high). */
  readonly atRisk: number;
  /** Medicines tracked at this facility. */
  readonly tracked: number;
  readonly unitsIn: number;
  readonly unitsOut: number;
  /** Units here that will expire unused. */
  readonly expiringUnits: number;
}

/** Per-facility totals: what is at risk, what arrives and leaves by transfer, and what will expire. */
export function facilityRollups(scenario: Pick<Scenario, 'facilities'>, a: Analysis): FacilityRollup[] {
  return scenario.facilities.map(({ id }) => {
    const here = a.forecasts.filter((f) => f.facilityId === id);
    return {
      facilityId: id,
      atRisk: here.filter(forecastAtRisk).length,
      tracked: here.length,
      unitsIn: sumQuantity(a.transfers, (t) => t.toFacilityId === id),
      unitsOut: sumQuantity(a.transfers, (t) => t.fromFacilityId === id),
      expiringUnits: a.expiryRisks
        .filter((r) => r.facilityId === id && r.action === 'redistribute')
        .reduce((sum, r) => sum + r.unitsAtRisk, 0),
    };
  });
}

/** Total units used per day across the whole network, oldest first (for the demand sparkline). */
export function networkDemand(scenario: Pick<Scenario, 'stock'>): number[] {
  const length = Math.max(0, ...scenario.stock.map((s) => s.dailyConsumption.length));
  return Array.from({ length }, (_, day) =>
    scenario.stock.reduce((sum, s) => sum + (s.dailyConsumption[day] ?? 0), 0),
  );
}
