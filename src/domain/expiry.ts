import { daysBetween } from './dates';
import { byExpiry } from './inventory';
import type { ExpiryRisk, Forecast, StockRecord } from './types';

/** Batches expiring within this window get attention even when they will be used up. */
export const WATCH_WINDOW_DAYS = 30;

/**
 * Walks batches first-expiry-first-out (FEFO), the dispensing rule pharmacies follow,
 * and works out how many units of each batch will still be unused on its expiry date.
 */
export function expiryRisks(
  record: StockRecord,
  forecast: Pick<Forecast, 'dailyDemand'>,
  today: string,
): ExpiryRisk[] {
  let daysConsumedBefore = 0;
  const risks: ExpiryRisk[] = [];
  for (const batch of [...record.batches].sort(byExpiry)) {
    const daysToExpiry = daysBetween(today, batch.expiry);
    const usableDays = Math.max(0, daysToExpiry - daysConsumedBefore);
    const usedBeforeExpiry = Math.min(batch.quantity, usableDays * forecast.dailyDemand);
    const unitsAtRisk = Math.round(batch.quantity - usedBeforeExpiry);
    const daysToUse = forecast.dailyDemand > 0 ? batch.quantity / forecast.dailyDemand : Infinity;
    daysConsumedBefore += Math.min(daysToUse, usableDays);
    const action = pickAction(daysToExpiry, unitsAtRisk);
    if (action !== null) {
      risks.push({
        facilityId: record.facilityId,
        medicineId: record.medicineId,
        batchId: batch.batchId,
        expiry: batch.expiry,
        daysToExpiry,
        quantity: batch.quantity,
        unitsAtRisk,
        action,
      });
    }
  }
  return risks;
}

/** The inventory action for one batch, or null when it needs none. */
export function pickAction(daysToExpiry: number, unitsAtRisk: number): ExpiryRisk['action'] | null {
  if (daysToExpiry <= 0) return 'expired';
  if (unitsAtRisk > 0) return 'redistribute';
  if (daysToExpiry <= WATCH_WINDOW_DAYS) return 'use-first';
  return null;
}
