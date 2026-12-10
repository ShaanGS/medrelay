import { daysBetween } from './dates';
import type {
  ExpiryRisk,
  Facility,
  Forecast,
  Medicine,
  Settings,
  StockRecord,
  TransferProposal,
} from './types';

/** Days of cover beyond the lead time that a receiver is topped up to, and a donor must keep. */
export const BUFFER_DAYS = 14;

/** Units a donor can give away and still hold lead time + buffer of its own demand. */
export function surplusUnits(forecast: Forecast, medicine: Medicine): number {
  const keep = forecast.dailyDemand * (medicine.leadTimeDays + BUFFER_DAYS);
  return Math.max(0, Math.floor(forecast.onHand - keep));
}

/** Units a receiver needs to reach lead time + buffer days of cover. */
export function shortfallUnits(forecast: Forecast, medicine: Medicine): number {
  const target = forecast.dailyDemand * (medicine.leadTimeDays + BUFFER_DAYS);
  return Math.max(0, Math.ceil(target - forecast.onHand));
}

export function transitDays(distanceKm: number, kmPerDay: number): number {
  return Math.max(1, Math.ceil(distanceKm / kmPerDay));
}

interface MatchInput {
  readonly medicine: Medicine;
  readonly facilities: readonly Facility[];
  readonly forecasts: readonly Forecast[];
  readonly records: readonly StockRecord[];
  readonly expiryRisks: readonly ExpiryRisk[];
  readonly settings: Settings;
  readonly today: string;
}

/**
 * Greedy matching for one medicine: the receiver with the least cover is served first,
 * from the donor that would waste the most stock to expiry, then the nearest.
 * A batch is only sent if the receiver can use it before it expires (after transit).
 */
export function proposeTransfers(input: MatchInput): TransferProposal[] {
  const { medicine, facilities, forecasts, records, expiryRisks, settings, today } = input;
  const receivers = forecasts
    .filter((f) => f.risk === 'critical' || f.risk === 'high')
    .sort((a, b) => a.daysOfCover - b.daysOfCover);
  const surplus = new Map(forecasts.map((f) => [f.facilityId, surplusUnits(f, medicine)]));
  const wasteAt = (facilityId: string): number =>
    expiryRisks
      .filter((r) => r.facilityId === facilityId && r.action === 'redistribute')
      .reduce((s, r) => s + r.unitsAtRisk, 0);
  const proposals: TransferProposal[] = [];

  for (const receiver of receivers) {
    let need = shortfallUnits(receiver, medicine);
    const distances = facilities.find((f) => f.id === receiver.facilityId)?.distanceKm ?? {};
    const donors = forecasts
      .filter((d) => d.facilityId !== receiver.facilityId && (surplus.get(d.facilityId) ?? 0) > 0)
      .filter((d) => (distances[d.facilityId] ?? Infinity) <= settings.maxTransferKm)
      .sort(
        (a, b) =>
          wasteAt(b.facilityId) - wasteAt(a.facilityId) ||
          (distances[a.facilityId] ?? 0) - (distances[b.facilityId] ?? 0),
      );

    for (const donor of donors) {
      if (need <= 0) break;
      const distanceKm = distances[donor.facilityId] ?? 0;
      const transit = transitDays(distanceKm, settings.kmPerDay);
      const record = records.find((r) => r.facilityId === donor.facilityId);
      const batches = [...(record?.batches ?? [])].sort((a, b) => a.expiry.localeCompare(b.expiry));
      for (const batch of batches) {
        const available = surplus.get(donor.facilityId) ?? 0;
        if (need <= 0 || available <= 0) break;
        const usableDays = daysBetween(today, batch.expiry) - transit;
        const usableByReceiver = Math.floor(usableDays * receiver.dailyDemand);
        const quantity = Math.min(need, available, batch.quantity, usableByReceiver);
        if (quantity <= 0) continue;
        const atRisk = expiryRisks.find(
          (r) => r.batchId === batch.batchId && r.facilityId === donor.facilityId,
        );
        proposals.push({
          id: `${medicine.id}-${donor.facilityId}-${receiver.facilityId}-${batch.batchId}`,
          medicineId: medicine.id,
          fromFacilityId: donor.facilityId,
          toFacilityId: receiver.facilityId,
          quantity,
          batchId: batch.batchId,
          batchExpiry: batch.expiry,
          distanceKm,
          transitDays: transit,
          coverGainedDays: receiver.dailyDemand > 0 ? quantity / receiver.dailyDemand : 0,
          wasteAvoided: Math.min(quantity, atRisk?.unitsAtRisk ?? 0),
        });
        need -= quantity;
        surplus.set(donor.facilityId, available - quantity);
      }
    }
  }
  return proposals;
}
