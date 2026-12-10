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

/** Units that cover lead time + buffer days of a facility's own demand. */
export function targetUnits(forecast: Forecast, medicine: Medicine): number {
  return forecast.dailyDemand * (medicine.leadTimeDays + BUFFER_DAYS);
}

/** Units a donor can give away and still hold its own target. */
export function surplusUnits(forecast: Forecast, medicine: Medicine): number {
  return Math.max(0, Math.floor(forecast.onHand - targetUnits(forecast, medicine)));
}

/** Units a receiver needs to reach its target. */
export function shortfallUnits(forecast: Forecast, medicine: Medicine): number {
  return Math.max(0, Math.ceil(targetUnits(forecast, medicine) - forecast.onHand));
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

/** Units still free per donor and per batch, and still at risk per batch; decremented as transfers are made. */
interface Ledger {
  readonly surplus: Map<string, number>;
  readonly batchLeft: Map<string, number>;
  readonly atRiskLeft: Map<string, number>;
}

/** The matcher's working state for one medicine. */
interface MatchContext {
  readonly input: MatchInput;
  readonly ledger: Ledger;
  /** Units of expiring stock per facility, worked out once before ranking. */
  readonly waste: ReadonlyMap<string, number>;
}

/** One batch at one donor that could serve the current receiver. */
interface Candidate {
  readonly donor: Forecast;
  readonly batch: Batch;
  readonly distanceKm: number;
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
  for (const r of expiryRisks.filter((risk) => risk.action === 'redistribute')) {
    waste.set(r.facilityId, (waste.get(r.facilityId) ?? 0) + r.unitsAtRisk);
  }
  return waste;
}

function distancesFrom(
  facilities: readonly Facility[],
  facilityId: string,
): Readonly<Record<string, number>> {
  return facilities.find((f) => f.id === facilityId)?.distanceKm ?? {};
}

/**
 * Donor batches for one receiver, in the order they should be drawn from:
 * donors with surplus inside the distance limit, most waste first, then nearest;
 * within a donor, first-expiry-first-out.
 */
function candidatesFor(receiver: Forecast, ctx: MatchContext): Candidate[] {
  const { input, ledger, waste } = ctx;
  const distances = distancesFrom(input.facilities, receiver.facilityId);
  const km = (id: string): number => distances[id] ?? Infinity;
  const donors = input.forecasts
    .filter((d) => d.facilityId !== receiver.facilityId && (ledger.surplus.get(d.facilityId) ?? 0) > 0)
    .filter((d) => km(d.facilityId) <= input.settings.maxTransferKm)
    .sort(
      (a, b) =>
        (waste.get(b.facilityId) ?? 0) - (waste.get(a.facilityId) ?? 0) ||
        km(a.facilityId) - km(b.facilityId),
    );
  return donors.flatMap((donor) => {
    const batches = input.records.find((r) => r.facilityId === donor.facilityId)?.batches ?? [];
    return [...batches].sort(byExpiry).map((batch) => ({ donor, batch, distanceKm: km(donor.facilityId) }));
  });
}

/** Takes what one donor batch can safely give the receiver, records it in the ledger, and returns the proposal. */
function takeFromBatch(
  ctx: MatchContext,
  receiver: Forecast,
  candidate: Candidate,
  need: number,
): TransferProposal | null {
  const { input, ledger } = ctx;
  const { donor, batch, distanceKm } = candidate;
  const transit = transitDays(distanceKm, input.settings.kmPerDay);
  const usableDays = daysBetween(input.today, batch.expiry) - transit;
  const quantity = Math.min(
    need,
    ledger.surplus.get(donor.facilityId) ?? 0,
    ledger.batchLeft.get(batch.batchId) ?? 0,
    Math.floor(usableDays * receiver.dailyDemand),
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

/** Draws from donor batches in order until the receiver's shortfall is covered or nothing usable is left. */
function serveReceiver(receiver: Forecast, ctx: MatchContext): TransferProposal[] {
  let need = shortfallUnits(receiver, ctx.input.medicine);
  const proposals: TransferProposal[] = [];
  for (const candidate of candidatesFor(receiver, ctx)) {
    if (need <= 0) break;
    const proposal = takeFromBatch(ctx, receiver, candidate, need);
    if (proposal) {
      proposals.push(proposal);
      need -= proposal.quantity;
    }
  }
  return proposals;
}

/**
 * Greedy matching for one medicine: the receiver with the least cover is served first,
 * from the donor that would waste the most stock to expiry, then the nearest.
 * A batch is only sent if the receiver can use it before it expires (after transit),
 * and no batch or donor surplus is ever promised twice.
 */
export function proposeTransfers(input: MatchInput): TransferProposal[] {
  const ctx: MatchContext = { input, ledger: openLedger(input), waste: wasteByFacility(input.expiryRisks) };
  return input.forecasts
    .filter(forecastAtRisk)
    .sort((a, b) => a.daysOfCover - b.daysOfCover)
    .flatMap((receiver) => serveReceiver(receiver, ctx));
}
