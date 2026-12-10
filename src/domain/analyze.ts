import { expiryRisks } from './expiry';
import { explainExpiry, explainShortage, sortInsights } from './explain';
import { forecastRecord } from './forecast';
import { recommendPurchase } from './procurement';
import { proposeTransfers } from './redistribution';
import type { Analysis, PurchaseRecommendation, Scenario, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = { demandMultiplier: 1, maxTransferKm: 50, kmPerDay: 40 };

/**
 * The whole decision pipeline, one medicine at a time:
 * forecast → expiry risk → redistribution → procurement for what transfers can't cover → explanations.
 */
export function analyze(scenario: Scenario, settings: Settings = DEFAULT_SETTINGS): Analysis {
  const name = (id: string): string =>
    scenario.facilities.find((f) => f.id === id)?.name ??
    scenario.medicines.find((m) => m.id === id)?.name ??
    id;
  /** Mutable accumulator; the returned Analysis is read-only. */
  type Mutable<T> = { -readonly [K in keyof T]: T[K] extends readonly (infer U)[] ? U[] : T[K] };
  const all: Mutable<Analysis> = {
    forecasts: [],
    expiryRisks: [],
    transfers: [],
    purchases: [],
    insights: [],
  };

  for (const medicine of scenario.medicines) {
    const records = scenario.stock.filter((s) => s.medicineId === medicine.id);
    const forecasts = records.map((r) => forecastRecord(r, medicine.leadTimeDays, scenario.today, settings));
    const risks = records.flatMap((r, i) => {
      const f = forecasts[i];
      return f ? expiryRisks(r, f, scenario.today) : [];
    });
    const transfers = proposeTransfers({
      medicine,
      facilities: scenario.facilities,
      forecasts,
      records,
      expiryRisks: risks,
      settings,
      today: scenario.today,
    });
    const purchases = forecasts
      .map((f) => recommendPurchase(f, medicine, transfers, scenario.today))
      .filter((p): p is PurchaseRecommendation => p !== null);

    for (const f of forecasts.filter((x) => x.risk === 'critical' || x.risk === 'high')) {
      const purchase = purchases.find((p) => p.facilityId === f.facilityId) ?? null;
      all.insights.push(explainShortage(f, medicine.leadTimeDays, transfers, purchase, name));
    }
    for (const r of risks.filter((x) => x.action === 'redistribute')) {
      all.insights.push(explainExpiry(r, transfers, name));
    }
    all.forecasts.push(...forecasts);
    all.expiryRisks.push(...risks);
    all.transfers.push(...transfers);
    all.purchases.push(...purchases);
  }
  return { ...all, insights: sortInsights(all.insights) };
}
