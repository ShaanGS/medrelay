/** Small shared helpers over stock, risk and transfers, so each rule is written once. */
import { daysBetween } from './dates';
import type { Batch, Forecast, RiskLevel, Scenario, StockRecord, TransferProposal } from './types';

/** Critical and high risks are the ones that need a transfer or an order now. */
export function isAtRisk(risk: RiskLevel): boolean {
  return risk === 'critical' || risk === 'high';
}

/** True when a forecast needs action now. */
export function forecastAtRisk(forecast: Pick<Forecast, 'risk'>): boolean {
  return isAtRisk(forecast.risk);
}

/** First-expiry-first-out order: the batch that expires soonest comes first. */
export function byExpiry(a: Batch, b: Batch): number {
  return a.expiry.localeCompare(b.expiry);
}

/** Usable units on hand: batches already expired on `today` cannot be dispensed, so they don't count. */
export function onHand(record: StockRecord, today: string): number {
  return record.batches
    .filter((b) => daysBetween(today, b.expiry) > 0)
    .reduce((sum, b) => sum + b.quantity, 0);
}

/** Total units across the transfers that match `predicate`. */
export function sumQuantity(
  transfers: readonly TransferProposal[],
  predicate: (t: TransferProposal) => boolean,
): number {
  return transfers.filter(predicate).reduce((sum, t) => sum + t.quantity, 0);
}

/** Resolves facility and medicine ids to display names, with separate lookups so ids never collide. */
export interface Names {
  readonly facility: (id: string) => string;
  readonly medicine: (id: string) => string;
}

/** Builds the id → name lookups for a scenario once. */
export function makeNames(scenario: Pick<Scenario, 'facilities' | 'medicines'>): Names {
  const facilities = new Map(scenario.facilities.map((f) => [f.id, f.name]));
  const medicines = new Map(scenario.medicines.map((m) => [m.id, m.name]));
  return {
    facility: (id) => facilities.get(id) ?? id,
    medicine: (id) => medicines.get(id) ?? id,
  };
}
