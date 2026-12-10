import type { Batch, Scenario, StockRecord } from '../domain/types';

/**
 * Simulated network built on the challenge's own example: three facilities holding
 * Medicine X, Y and Z at exactly the stated unit counts, plus one medicine (W) that
 * no facility can spare, to show when the platform falls back to procurement.
 * Consumption history is deterministic (no Math.random) so tests and demo always agree.
 */
export const TODAY = '2026-12-11';
const HISTORY_DAYS = 28;

/** Deterministic pseudo-noise in [-1, 1] so the history looks real but never changes. */
function noise(day: number, seed: number): number {
  return (((day * 7919 + seed * 104729) % 21) - 10) / 10;
}

/** A daily series around `base`, drifting by `drift` per day, with ±`jitter` noise. */
export function history(base: number, drift: number, jitter: number, seed: number): number[] {
  return Array.from({ length: HISTORY_DAYS }, (_, day) => {
    const value = base + drift * (day - HISTORY_DAYS + 1) + jitter * noise(day, seed);
    return Math.max(0, Math.round(value * 10) / 10);
  });
}

function rec(
  facilityId: string,
  medicineId: string,
  batches: Batch[],
  dailyConsumption: number[],
): StockRecord {
  return { facilityId, medicineId, batches, dailyConsumption };
}

export const sampleScenario: Scenario = {
  today: TODAY,
  facilities: [
    { id: 'A', name: 'Facility A · District Hospital', distanceKm: { B: 18, C: 42 } },
    { id: 'B', name: 'Facility B · Community Health Centre', distanceKm: { A: 18, C: 30 } },
    { id: 'C', name: 'Facility C · Primary Health Centre', distanceKm: { A: 42, B: 30 } },
  ],
  medicines: [
    { id: 'X', name: 'Medicine X · Amoxicillin 500 mg', unit: 'strip', leadTimeDays: 7, essential: true },
    { id: 'Y', name: 'Medicine Y · Oral Rehydration Salts', unit: 'box', leadTimeDays: 5, essential: true },
    { id: 'Z', name: 'Medicine Z · Paracetamol 500 mg', unit: 'strip', leadTimeDays: 4, essential: false },
    { id: 'W', name: 'Medicine W · Insulin (human) 10 ml', unit: 'vial', leadTimeDays: 10, essential: true },
  ],
  stock: [
    // Medicine X: A has 5, B has 100, C has 20 (challenge example).
    rec('A', 'X', [{ batchId: 'X-A-01', quantity: 5, expiry: '2027-06-30' }], history(1.2, 0.01, 0.3, 1)),
    rec(
      'B',
      'X',
      [
        { batchId: 'X-B-01', quantity: 60, expiry: '2027-01-05' },
        { batchId: 'X-B-02', quantity: 40, expiry: '2027-09-30' },
      ],
      history(1.1, 0, 0.3, 2),
    ),
    rec('C', 'X', [{ batchId: 'X-C-01', quantity: 20, expiry: '2027-04-15' }], history(0.8, 0, 0.2, 3)),
    // Medicine Y: A has 80, B has 10, C has 15.
    rec('A', 'Y', [{ batchId: 'Y-A-01', quantity: 80, expiry: '2027-08-31' }], history(1.6, 0, 0.4, 4)),
    rec('B', 'Y', [{ batchId: 'Y-B-01', quantity: 10, expiry: '2027-05-31' }], history(1.8, 0.03, 0.4, 5)),
    rec('C', 'Y', [{ batchId: 'Y-C-01', quantity: 15, expiry: '2027-07-31' }], history(0.5, 0, 0.2, 6)),
    // Medicine Z: A has 20, B has 15, C has 120.
    rec('A', 'Z', [{ batchId: 'Z-A-01', quantity: 20, expiry: '2027-10-31' }], history(2.6, 0.05, 0.5, 7)),
    rec('B', 'Z', [{ batchId: 'Z-B-01', quantity: 15, expiry: '2027-10-31' }], history(1, 0, 0.3, 8)),
    rec(
      'C',
      'Z',
      [
        { batchId: 'Z-C-01', quantity: 70, expiry: '2027-01-20' },
        { batchId: 'Z-C-02', quantity: 50, expiry: '2027-11-30' },
      ],
      history(1.2, 0, 0.3, 9),
    ),
    // Medicine W: short everywhere, so only a purchase order can help.
    rec('A', 'W', [{ batchId: 'W-A-01', quantity: 6, expiry: '2027-03-31' }], history(0.9, 0, 0.2, 10)),
    rec('B', 'W', [{ batchId: 'W-B-01', quantity: 4, expiry: '2027-03-31' }], history(0.4, 0, 0.1, 11)),
    rec('C', 'W', [{ batchId: 'W-C-01', quantity: 3, expiry: '2027-02-28' }], history(0.3, 0, 0.1, 12)),
  ],
};
