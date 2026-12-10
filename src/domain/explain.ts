import type {
  ExpiryRisk,
  Forecast,
  Insight,
  PurchaseRecommendation,
  RiskLevel,
  TransferProposal,
} from './types';

export type NameOf = (id: string) => string;

const ORDER: Record<RiskLevel, number> = { critical: 0, high: 1, moderate: 2, ok: 3 };

/** Upper-cases the first letter so a sentence that starts with an action reads correctly. */
export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function trendWords(trend: number): string {
  if (trend > 0.02) return `, rising by ${trend.toFixed(2)}/day`;
  if (trend < -0.02) return `, falling by ${Math.abs(trend).toFixed(2)}/day`;
  return '';
}

/** Explains each at-risk forecast: why it may run out, who is affected, and which action lowers the risk. */
export function explainShortage(
  f: Forecast,
  leadTimeDays: number,
  transfers: readonly TransferProposal[],
  purchase: PurchaseRecommendation | null,
  name: NameOf,
): Insight {
  const cover = Number.isFinite(f.daysOfCover) ? f.daysOfCover.toFixed(1) : 'many';
  const why =
    `${name(f.facilityId)} uses about ${f.dailyDemand.toFixed(1)} units/day${trendWords(f.trendPerDay)}. ` +
    `${f.onHand} units on hand last ${cover} days` +
    (f.daysOfCover <= leadTimeDays
      ? `, less than the ${leadTimeDays}-day supplier lead time, so a new order alone arrives too late.`
      : `, close to the ${leadTimeDays}-day supplier lead time.`);
  const inbound = transfers.filter((t) => t.toFacilityId === f.facilityId && t.medicineId === f.medicineId);
  const parts: string[] = inbound.map(
    (t) =>
      `Transfer ${t.quantity} units from ${name(t.fromFacilityId)} (${t.distanceKm} km, ` +
      `${t.transitDays} day${t.transitDays === 1 ? '' : 's'} away, +${t.coverGainedDays.toFixed(0)} days of cover)`,
  );
  if (purchase) parts.push(`order ${purchase.quantity} units by ${purchase.orderBy}`);
  const action =
    parts.length > 0
      ? capitalise(`${parts.join('; then ')}.`)
      : 'No nearby surplus: escalate to the district store.';
  return { severity: f.risk, medicineId: f.medicineId, facilityId: f.facilityId, why, action };
}

export function explainExpiry(r: ExpiryRisk, transfers: readonly TransferProposal[], name: NameOf): Insight {
  const moved = transfers
    .filter((t) => t.batchId === r.batchId && t.fromFacilityId === r.facilityId)
    .reduce((s, t) => s + t.quantity, 0);
  const why =
    `Batch ${r.batchId} at ${name(r.facilityId)} expires in ${r.daysToExpiry} days; ` +
    `at current demand ${r.unitsAtRisk} of ${r.quantity} units will still be on the shelf.`;
  const action =
    moved > 0
      ? `Send ${moved} units to facilities short of it (see transfers); dispense this batch first.`
      : 'Offer it to facilities in the network and dispense it first (FEFO).';
  return {
    severity: r.unitsAtRisk >= r.quantity / 2 ? 'high' : 'moderate',
    medicineId: r.medicineId,
    facilityId: r.facilityId,
    why,
    action,
  };
}

export function sortInsights(insights: readonly Insight[]): Insight[] {
  return [...insights].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}
