import { daysBetween } from './dates';
import { byExpiry, forecastAtRisk } from './inventory';
import type {
  Batch,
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

/** Whole days a delivery takes; even a short trip takes at least one day. */
export function transitDays(distanceKm: number, kmPerDay: number): number {
  return Math.max(1, Math.ceil(distanceKm / kmPerDay));
}

/** Everything the matcher needs for one medicine across the network. */
export interface MatchInput {
  readonly medicine: Medicine;
  readonly facilities: readonly Facility[];
  readonly forecasts: readonly Forecast[];
  readonly records: readonly StockRecord[];
  readonly expiryRisks: readonly ExpiryRisk[];
  readonly settings: Settings;
  readonly today: string;
}

/** Units still free in each batch and still at risk of expiring, decremented as transfers are made. */
interface Ledger {
  readonly surplus: Map<string, number>;
  readonly batchLeft: Map<string, number>;
  readonly atRiskLeft: Map<string, number>;
}

function openLedger(input: MatchInput): Ledger {
  const { forecasts, records, expiryRisks, medicine } = input;
  return {
    surplus: new Map(forecasts.map((f) => [f.facilityId, surplusUnits(f, medicine)])),
    batchLeft: new Map(records.flatMap((r) => r.batches.map((b) => [b.batchId, b.quantity] as const))),
    atRiskLeft: new Map(expiryRisks.map((r) => [r.batchId, r.unitsAtRisk])),
  };
}

/** Units of expiring stock per facility: donors that would waste most are asked first. */
function wasteByFacility(expiryRisks: readonly ExpiryRisk[]): Map<string, number> {
  const waste = new Map<string, number>();
  for (const r of expiryRisks) {
    if (r.action === 'redistribute') waste.set(r.facilityId, (waste.get(r.facilityId) ?? 0) + r.unitsAtRisk);
  }
  return waste;
}

/** Donors for one receiver: has surplus, within the distance limit, most waste first, then nearest. */
function rankDonors(
  receiver: Forecast,
  input: MatchInput,
  ledger: Ledger,
  waste: ReadonlyMap<string, number>,
): Forecast[] {
  const distances = input.facilities.find((f) => f.id === receiver.facilityId)?.distanceKm ?? {};
  const km = (id: string): number => distances[id] ?? Infinity;
  return input.forecasts
    .filter((d) => d.facilityId !== receiver.facilityId && (ledger.surplus.get(d.facilityId) ?? 0) > 0)
    .filter((d) => km(d.facilityId) <= input.settings.maxTransferKm)
    .sort(
      (a, b) =>
        (waste.get(b.facilityId) ?? 0) - (waste.get(a.facilityId) ?? 0) ||
        km(a.facilityId) - km(b.facilityId),
    );
}

/** Takes what one donor batch can safely give the receiver and records it in the ledger. */
function takeFromBatch(
  batch: Batch,
  need: number,
  donor: Forecast,
  receiver: Forecast,
  distanceKm: number,
  input: MatchInput,
  ledger: Ledger,
): TransferProposal | null {
  const transit = transitDays(distanceKm, input.settings.kmPerDay);
  const usableByReceiver = Math.floor(
    (daysBetween(input.today, batch.expiry) - transit) * receiver.dailyDemand,
  );
  const quantity = Math.min(
    need,
    ledger.surplus.get(donor.facilityId) ?? 0,
    ledger.batchLeft.get(batch.batchId) ?? 0,
    usableByReceiver,
  );
  if (quantity <= 0) return null;
  const atRisk = ledger.atRiskLeft.get(batch.batchId) ?? 0;
  const wasteAvoided = Math.min(quantity, atRisk);
  ledger.surplus.set(donor.facilityId, (ledger.surplus.get(donor.facilityId) ?? 0) - quantity);
  ledger.batchLeft.set(batch.batchId, (ledger.batchLeft.get(batch.batchId) ?? 0) - quantity);
  ledger.atRiskLeft.set(batch.batchId, atRisk - wasteAvoided);
  return {
    id: `${input.medicine.id}-${donor.facilityId}-${receiver.facilityId}-${batch.batchId}`,
    medicineId: input.medicine.id,
    fromFacilityId: donor.facilityId,
    toFacilityId: receiver.facilityId,
    quantity,
    batchId: batch.batchId,
    batchExpiry: batch.expiry,
    distanceKm,
    transitDays: transit,
    coverGainedDays: receiver.dailyDemand > 0 ? quantity / receiver.dailyDemand : 0,
    wasteAvoided,
  };
}

/**
 * Greedy matching for one medicine: the receiver with the least cover is served first,
 * from the donor that would waste the most stock to expiry, then the nearest.
 * A batch is only sent if the receiver can use it before it expires (after transit),
 * and no batch or donor surplus is ever promised twice.
 */
export function proposeTransfers(input: MatchInput): TransferProposal[] {
  const ledger = openLedger(input);
  const waste = wasteByFacility(input.expiryRisks);
  const receivers = input.forecasts.filter(forecastAtRisk).sort((a, b) => a.daysOfCover - b.daysOfCover);
  const proposals: TransferProposal[] = [];

  for (const receiver of receivers) {
    let need = shortfallUnits(receiver, input.medicine);
    const distances = input.facilities.find((f) => f.id === receiver.facilityId)?.distanceKm ?? {};
    for (const donor of rankDonors(receiver, input, ledger, waste)) {
      const batches = input.records.find((r) => r.facilityId === donor.facilityId)?.batches ?? [];
      for (const batch of [...batches].sort(byExpiry)) {
        if (need <= 0) break;
        const proposal = takeFromBatch(
          batch,
          need,
          donor,
          receiver,
          distances[donor.facilityId] ?? 0,
          input,
          ledger,
        );
        if (proposal) {
          proposals.push(proposal);
          need -= proposal.quantity;
        }
      }
    }
  }
  return proposals;
}
