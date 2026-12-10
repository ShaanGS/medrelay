import { expiryRisks } from './expiry';
import { explainExpiry, explainShortage, sortInsights } from './explain';
import { forecastRecord } from './forecast';
import { forecastAtRisk, makeNames, type Names } from './inventory';
import { recommendPurchase } from './procurement';
import { proposeTransfers } from './redistribution';
import type { Analysis, Insight, Medicine, PurchaseRecommendation, Scenario, Settings } from './types';

/** Starting what-if values: no surge, 50 km transfer limit, 40 km/day delivery. */
export const DEFAULT_SETTINGS: Settings = { demandMultiplier: 1, maxTransferKm: 50, kmPerDay: 40 };

/** Runs the pipeline for one medicine across every facility. */
function analyzeMedicine(scenario: Scenario, medicine: Medicine, settings: Settings, names: Names): Analysis {
  const { today } = scenario;
  const records = scenario.stock.filter((s) => s.medicineId === medicine.id);
  const forecasts = records.map((r) => forecastRecord(r, medicine.leadTimeDays, today, settings));
  const risks = records.flatMap((r, i) => {
    const f = forecasts[i];
    return f ? expiryRisks(r, f, today) : [];
  });
  const transfers = proposeTransfers({
    medicine,
    facilities: scenario.facilities,
    forecasts,
    records,
    expiryRisks: risks,
    settings,
    today,
  });
  const purchases = forecasts
    .map((f) => recommendPurchase(f, medicine, transfers, today))
    .filter((p): p is PurchaseRecommendation => p !== null);
  const insights: Insight[] = [
    ...forecasts.filter(forecastAtRisk).map((f) => {
      const purchase = purchases.find((p) => p.facilityId === f.facilityId) ?? null;
      return explainShortage(f, medicine.leadTimeDays, transfers, purchase, names);
    }),
    ...risks.filter((r) => r.action === 'redistribute').map((r) => explainExpiry(r, transfers, names)),
  ];
  return { forecasts, expiryRisks: risks, transfers, purchases, insights };
}

/**
 * The whole decision pipeline, one medicine at a time:
 * forecast → expiry risk → redistribution → procurement for what transfers can't cover → explanations.
 */
export function analyze(scenario: Scenario, settings: Settings = DEFAULT_SETTINGS): Analysis {
  const names = makeNames(scenario);
  const parts = scenario.medicines.map((m) => analyzeMedicine(scenario, m, settings, names));
  return {
    forecasts: parts.flatMap((p) => p.forecasts),
    expiryRisks: parts.flatMap((p) => p.expiryRisks),
    transfers: parts.flatMap((p) => p.transfers),
    purchases: parts.flatMap((p) => p.purchases),
    insights: sortInsights(parts.flatMap((p) => p.insights)),
  };
}
