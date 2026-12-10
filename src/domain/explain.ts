import { sumQuantity, type Names } from './inventory';
import type {
  ExpiryRisk,
  Forecast,
  Insight,
  PurchaseRecommendation,
  RiskLevel,
  TransferProposal,
} from './types';

/** A daily trend smaller than this (units/day per day) is noise, so it isn't mentioned. */
const TREND_NOISE = 0.02;
/** A batch losing at least this share of its units to expiry is a high-severity waste risk. */
const HIGH_WASTE_SHARE = 0.5;
const SEVERITY_ORDER: Record<RiskLevel, number> = { critical: 0, high: 1, moderate: 2, ok: 3 };

/** Upper-cases the first letter so a sentence that starts with an action reads correctly. */
export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Describes a demand trend in words, or nothing when it is within noise. */
export function trendWords(trend: number): string {
  if (trend > TREND_NOISE) return `, rising by ${trend.toFixed(2)}/day`;
  if (trend < -TREND_NOISE) return `, falling by ${Math.abs(trend).toFixed(2)}/day`;
  return '';
}

/** Explains an at-risk forecast: why it may run out, who is affected, and which action lowers the risk. */
export function explainShortage(
  f: Forecast,
  leadTimeDays: number,
  transfers: readonly TransferProposal[],
  purchase: PurchaseRecommendation | null,
  names: Names,
): Insight {
  const cover = Number.isFinite(f.daysOfCover) ? f.daysOfCover.toFixed(1) : 'many';
  const why =
    `${names.facility(f.facilityId)} uses about ${f.dailyDemand.toFixed(1)} units/day${trendWords(f.trendPerDay)}. ` +
    `${f.onHand} units on hand last ${cover} days` +
    (f.daysOfCover <= leadTimeDays
      ? `, no longer than the ${leadTimeDays}-day supplier lead time, so a new order alone arrives too late.`
      : `, close to the ${leadTimeDays}-day supplier lead time.`);
  const steps = transfers
    .filter((t) => t.toFacilityId === f.facilityId && t.medicineId === f.medicineId)
    .map(
      (t) =>
        `transfer ${t.quantity} units from ${names.facility(t.fromFacilityId)} (${t.distanceKm} km, ` +
        `${t.transitDays} day${t.transitDays === 1 ? '' : 's'} away, +${t.coverGainedDays.toFixed(0)} days of cover)`,
    );
  if (purchase) steps.push(`order ${purchase.quantity} units by ${purchase.orderBy}`);
  const action =
    steps.length > 0
      ? capitalise(`${steps.join('; then ')}.`)
      : 'No nearby surplus: escalate to the district store.';
  return { severity: f.risk, medicineId: f.medicineId, facilityId: f.facilityId, why, action };
}

/** Explains a batch that will expire unused, and what is being done with it. */
export function explainExpiry(r: ExpiryRisk, transfers: readonly TransferProposal[], names: Names): Insight {
  const moved = sumQuantity(transfers, (t) => t.batchId === r.batchId && t.fromFacilityId === r.facilityId);
  const why =
    `Batch ${r.batchId} at ${names.facility(r.facilityId)} expires in ${r.daysToExpiry} days; ` +
    `at current demand ${r.unitsAtRisk} of ${r.quantity} units will still be on the shelf.`;
  const action =
    moved > 0
      ? `Send ${moved} units to facilities short of it (see transfers); dispense this batch first.`
      : 'Offer it to facilities in the network and dispense it first (FEFO).';
  const severity: RiskLevel = r.unitsAtRisk >= r.quantity * HIGH_WASTE_SHARE ? 'high' : 'moderate';
  return { severity, medicineId: r.medicineId, facilityId: r.facilityId, why, action };
}

/** Most severe first; the sort is stable, so equal severities keep pipeline order. */
export function sortInsights(insights: readonly Insight[]): Insight[] {
  return [...insights].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}
