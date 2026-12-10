import { describe, expect, it } from 'vitest';
import { addDays, daysBetween } from '../src/domain/dates';
import { capitalise, explainExpiry, explainShortage, sortInsights, trendWords } from '../src/domain/explain';
import { byExpiry, isAtRisk, makeNames, onHand, sumQuantity } from '../src/domain/inventory';
import { proposeTransfers } from '../src/domain/redistribution';
import { DEFAULT_SETTINGS } from '../src/domain/analyze';
import type { Forecast, Insight, Medicine, TransferProposal } from '../src/domain/types';

const names = makeNames({
  facilities: [
    { id: 'A', name: 'Alpha', distanceKm: { B: 10, C: 10 } },
    { id: 'B', name: 'Beta', distanceKm: { A: 10, C: 10 } },
    { id: 'C', name: 'Gamma', distanceKm: { A: 10, B: 10 } },
  ],
  medicines: [{ id: 'A', name: 'Med A', unit: 'u', leadTimeDays: 5, essential: true }],
});
const med: Medicine = { id: 'M', name: 'M', unit: 'u', leadTimeDays: 5, essential: true };
const fc = (facilityId: string, onHandUnits: number, demand: number, risk: Forecast['risk']): Forecast => ({
  facilityId,
  medicineId: 'M',
  onHand: onHandUnits,
  dailyDemand: demand,
  trendPerDay: 0,
  daysOfCover: onHandUnits / demand,
  stockoutDate: null,
  risk,
});
const transfer = (over: Partial<TransferProposal>): TransferProposal => ({
  id: 't',
  medicineId: 'M',
  fromFacilityId: 'B',
  toFacilityId: 'A',
  quantity: 10,
  batchId: 'b1',
  batchExpiry: '2027-06-30',
  distanceKm: 10,
  transitDays: 1,
  coverGainedDays: 5,
  wasteAvoided: 0,
  ...over,
});

describe('dates', () => {
  it('rejects malformed dates instead of returning NaN', () => {
    expect(() => daysBetween('2026-12-1', '2026-12-11')).toThrow(RangeError);
    expect(() => addDays('not a date', 1)).toThrow(RangeError);
  });
});

describe('inventory helpers', () => {
  it('does not count expired batches as stock on hand', () => {
    const record = {
      facilityId: 'A',
      medicineId: 'M',
      dailyConsumption: [],
      batches: [
        { batchId: 'old', quantity: 50, expiry: '2026-12-01' },
        { batchId: 'new', quantity: 7, expiry: '2027-12-01' },
      ],
    };
    expect(onHand(record, '2026-12-11')).toBe(7);
  });
  it('keeps facility and medicine names apart even when ids collide', () => {
    expect(names.facility('A')).toBe('Alpha');
    expect(names.medicine('A')).toBe('Med A');
    expect(names.facility('Z')).toBe('Z');
  });
  it('orders batches first-expiry-first-out and sums matching transfers', () => {
    const sorted = [
      { batchId: 'late', quantity: 1, expiry: '2027-02-01' },
      { batchId: 'early', quantity: 1, expiry: '2027-01-01' },
    ].sort(byExpiry);
    expect(sorted[0]?.batchId).toBe('early');
    expect(sumQuantity([transfer({}), transfer({ toFacilityId: 'C' })], (t) => t.toFacilityId === 'A')).toBe(
      10,
    );
    expect(isAtRisk('high')).toBe(true);
    expect(isAtRisk('moderate')).toBe(false);
  });
});

describe('redistribution never promises the same stock twice', () => {
  it('splits one donor batch between two receivers without exceeding it', () => {
    const proposals = proposeTransfers({
      medicine: med,
      facilities: [
        { id: 'A', name: 'A', distanceKm: { C: 10 } },
        { id: 'B', name: 'B', distanceKm: { C: 10 } },
        { id: 'C', name: 'C', distanceKm: { A: 10, B: 10 } },
      ],
      forecasts: [fc('A', 1, 2, 'critical'), fc('B', 2, 2, 'critical'), fc('C', 100, 1, 'ok')],
      records: [
        {
          facilityId: 'C',
          medicineId: 'M',
          dailyConsumption: [],
          batches: [{ batchId: 'c1', quantity: 50, expiry: '2027-06-30' }],
        },
      ],
      expiryRisks: [
        {
          facilityId: 'C',
          medicineId: 'M',
          batchId: 'c1',
          expiry: '2027-06-30',
          daysToExpiry: 201,
          quantity: 50,
          unitsAtRisk: 30,
          action: 'redistribute',
        },
      ],
      settings: DEFAULT_SETTINGS,
      today: '2026-12-11',
    });
    const sent = proposals.reduce((s, p) => s + p.quantity, 0);
    const rescued = proposals.reduce((s, p) => s + p.wasteAvoided, 0);
    expect(proposals).toHaveLength(2);
    expect(sent).toBeLessThanOrEqual(50);
    expect(rescued).toBeLessThanOrEqual(30);
    expect(proposals[0]?.toFacilityId).toBe('A');
  });
});

describe('explanations', () => {
  it('describes a rising or falling trend and ignores noise', () => {
    expect(trendWords(0.5)).toContain('rising');
    expect(trendWords(-0.5)).toContain('falling');
    expect(trendWords(0.01)).toBe('');
    expect(capitalise('order now')).toBe('Order now');
  });
  it('says a new order is too late when cover is within the lead time, and names the transfer', () => {
    const insight = explainShortage(fc('A', 4, 1, 'critical'), 5, [transfer({})], null, names);
    expect(insight.why).toContain('arrives too late');
    expect(insight.action).toMatch(/^Transfer 10 units from Beta/);
  });
  it('escalates when there is no transfer and no order', () => {
    const insight = explainShortage({ ...fc('A', 30, 1, 'high'), daysOfCover: Infinity }, 5, [], null, names);
    expect(insight.why).toContain('many days');
    expect(insight.action).toContain('escalate');
  });
  it('explains expiring stock and whether it is being moved', () => {
    const risk = {
      facilityId: 'B',
      medicineId: 'M',
      batchId: 'b1',
      expiry: '2027-01-01',
      daysToExpiry: 21,
      quantity: 40,
      unitsAtRisk: 30,
      action: 'redistribute' as const,
    };
    expect(explainExpiry(risk, [transfer({})], names).action).toContain('Send 10 units');
    expect(explainExpiry(risk, [], names).action).toContain('Offer it');
    expect(explainExpiry({ ...risk, unitsAtRisk: 5 }, [], names).severity).toBe('moderate');
  });
  it('sorts insights most severe first', () => {
    const mk = (severity: Insight['severity']): Insight => ({
      severity,
      medicineId: 'M',
      facilityId: 'A',
      why: '',
      action: '',
    });
    expect(sortInsights([mk('moderate'), mk('critical'), mk('high')]).map((i) => i.severity)).toEqual([
      'critical',
      'high',
      'moderate',
    ]);
  });
});
