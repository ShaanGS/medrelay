import { describe, expect, it } from 'vitest';
import { pickAction, expiryRisks } from '../src/domain/expiry';
import { classifyRisk, daysUntilEmpty, linearTrend, smoothedLevel } from '../src/domain/forecast';
import { recommendPurchase } from '../src/domain/procurement';
import { shortfallUnits, surplusUnits, transitDays } from '../src/domain/redistribution';
import type { Forecast, Medicine } from '../src/domain/types';
import { must } from './helpers';

const med: Medicine = { id: 'M', name: 'M', unit: 'u', leadTimeDays: 7, essential: true };
const f = (onHand: number, dailyDemand: number): Forecast => ({
  facilityId: 'F',
  medicineId: 'M',
  onHand,
  dailyDemand,
  trendPerDay: 0,
  daysOfCover: dailyDemand > 0 ? onHand / dailyDemand : Infinity,
  stockoutDate: null,
  risk: 'ok',
});

describe('forecasting', () => {
  it('a flat series smooths to its own value', () => {
    expect(smoothedLevel([4, 4, 4, 4])).toBeCloseTo(4);
    expect(smoothedLevel([])).toBe(0);
  });
  it('a rising series has a positive trend; one point has none', () => {
    expect(linearTrend([1, 2, 3, 4])).toBeCloseTo(1);
    expect(linearTrend([5])).toBe(0);
  });
  it('rising demand empties stock sooner than flat demand', () => {
    expect(daysUntilEmpty(10, 2, 0)).toBeCloseTo(5);
    expect(daysUntilEmpty(10, 2, 0.5)).toBeLessThan(5);
    expect(daysUntilEmpty(0, 2, 0)).toBe(0);
    expect(daysUntilEmpty(10, 0, 0)).toBe(Infinity);
  });
  it('risk is judged against the lead time', () => {
    expect(classifyRisk(3, 7)).toBe('critical');
    expect(classifyRisk(12, 7)).toBe('high');
    expect(classifyRisk(25, 7)).toBe('moderate');
    expect(classifyRisk(60, 7)).toBe('ok');
  });
});

describe('expiry', () => {
  it('picks the right action for each case', () => {
    expect(pickAction(0, 5)).toBe('expired');
    expect(pickAction(10, 5)).toBe('redistribute');
    expect(pickAction(10, 0)).toBe('use-first');
    expect(pickAction(90, 0)).toBeNull();
  });
  it('applies first-expiry-first-out across batches', () => {
    const risks = expiryRisks(
      {
        facilityId: 'F',
        medicineId: 'M',
        dailyConsumption: [],
        batches: [
          { batchId: 'late', quantity: 10, expiry: '2027-01-21' },
          { batchId: 'early', quantity: 10, expiry: '2026-12-21' },
        ],
      },
      { dailyDemand: 1 },
      '2026-12-11',
    );
    // early: 10 days × 1/day uses all 10 → watched, not wasted. late: 41 days left minus 10 used → fine.
    expect(risks.find((r) => r.batchId === 'early')?.action).toBe('use-first');
    expect(risks.find((r) => r.batchId === 'late')).toBeUndefined();
  });
});

describe('redistribution sizing', () => {
  it('surplus keeps lead time + 14 days for the donor', () => {
    expect(surplusUnits(f(100, 2), med)).toBe(58);
    expect(surplusUnits(f(10, 2), med)).toBe(0);
  });
  it('shortfall tops the receiver up to lead time + 14 days', () => {
    expect(shortfallUnits(f(5, 1), med)).toBe(16);
    expect(shortfallUnits(f(100, 1), med)).toBe(0);
  });
  it('transit takes at least one day', () => {
    expect(transitDays(5, 40)).toBe(1);
    expect(transitDays(90, 40)).toBe(3);
  });
});

describe('procurement', () => {
  it('orders up to lead + review + safety when below the reorder point', () => {
    const p = must(recommendPurchase(f(5, 1), med, [], '2026-12-11'), 'purchase');
    expect(p.quantity).toBe(1 * (7 + 30 + 10) - 5);
    expect(p.orderBy).toBe('2026-12-11');
  });
  it('counts incoming transfers before ordering', () => {
    const incoming = [
      {
        id: 't',
        medicineId: 'M',
        fromFacilityId: 'G',
        toFacilityId: 'F',
        quantity: 50,
        batchId: 'b',
        batchExpiry: '2027-12-31',
        distanceKm: 1,
        transitDays: 1,
        coverGainedDays: 50,
        wasteAvoided: 0,
      },
    ];
    expect(recommendPurchase(f(5, 1), med, incoming, '2026-12-11')).toBeNull();
  });
  it('does not order for zero demand', () => {
    expect(recommendPurchase(f(0, 0), med, [], '2026-12-11')).toBeNull();
  });
});
