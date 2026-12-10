import { daysBetween } from './dates';
import type { ExpiryRisk, Forecast, StockRecord } from './types';

/** Batches expiring within this window get attention even when they will be used up. */
const WATCH_WINDOW_DAYS = 30;

/**
 * Walks batches first-expiry-first-out (FEFO), the dispensing rule pharmacies follow,
 * and works out how many units of each batch will still be unused on its expiry date.
 */
export function expiryRisks(
  record: StockRecord,
  forecast: Pick<Forecast, 'dailyDemand'>,
  today: string,
): ExpiryRisk[] {
  const sorted = [...record.batches].sort((a, b) => a.expiry.localeCompare(b.expiry));
  let daysConsumedBefore = 0;
  const risks: ExpiryRisk[] = [];
  for (const batch of sorted) {
    const daysToExpiry = daysBetween(today, batch.expiry);
    const usableDays = Math.max(0, daysToExpiry - daysConsumedBefore);
    const usedBeforeExpiry = Math.min(batch.quantity, usableDays * forecast.dailyDemand);
    const unitsAtRisk = Math.round(batch.quantity - usedBeforeExpiry);
    const daysToUse = forecast.dailyDemand > 0 ? batch.quantity / forecast.dailyDemand : Infinity;
    daysConsumedBefore += Math.min(daysToUse, Math.max(usableDays, 0));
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

export function pickAction(daysToExpiry: number, unitsAtRisk: number): ExpiryRisk['action'] | null {
  if (daysToExpiry <= 0) return 'expired';
  if (unitsAtRisk > 0) return 'redistribute';
  if (daysToExpiry <= WATCH_WINDOW_DAYS) return 'use-first';
  return null;
}
