import { describe, expect, it } from 'vitest';
import { analyze, DEFAULT_SETTINGS } from '../src/domain/analyze';
import { addDays, daysBetween } from '../src/domain/dates';
import { BUFFER_DAYS } from '../src/domain/redistribution';
import { sampleScenario, TODAY } from '../src/data/sample';
import type { Forecast } from '../src/domain/types';
import { must } from './helpers';

const result = analyze(sampleScenario);
const fc = (f: string, m: string): Forecast =>
  must(
    result.forecasts.find((x) => x.facilityId === f && x.medicineId === m),
    `forecast ${m}@${f}`,
  );

describe('the challenge example (Medicine X at A/B/C)', () => {
  it('predicts Facility A runs out of Medicine X in about four days', () => {
    const a = fc('A', 'X');
    expect(a.onHand).toBe(5);
    expect(a.daysOfCover).toBeCloseTo(4.1, 1);
    expect(a.daysOfCover).toBeLessThan(5);
    expect(a.risk).toBe('critical');
  });

  it('finds Facility B has sufficient Medicine X', () => {
    expect(fc('B', 'X').risk).toBe('ok');
  });

  it("flags that some of Facility B's Medicine X expires before it is used", () => {
    const risk = must(
      result.expiryRisks.find((r) => r.batchId === 'X-B-01'),
      'expiry risk X-B-01',
    );
    expect(risk.action).toBe('redistribute');
    expect(risk.unitsAtRisk).toBe(31);
  });

  it('proposes a B → A transfer from the batch that would otherwise expire', () => {
    const t = must(
      result.transfers.find((x) => x.medicineId === 'X' && x.toFacilityId === 'A'),
      'transfer of X to A',
    );
    expect(t.fromFacilityId).toBe('B');
    expect(t.batchId).toBe('X-B-01');
    expect(t.quantity).toBe(21);
    expect(t.wasteAvoided).toBe(21);
    expect(t.coverGainedDays).toBeCloseTo(17.5, 0);
  });
});

describe('network-wide decisions', () => {
  it('covers Medicine Y at B from A’s surplus', () => {
    expect(fc('B', 'Y').risk).toMatch(/critical|high/);
    expect(
      result.transfers.some(
        (t) => t.medicineId === 'Y' && t.fromFacilityId === 'A' && t.toFacilityId === 'B',
      ),
    ).toBe(true);
  });

  it('falls back to purchase orders for Medicine W, which no facility can spare', () => {
    expect(result.transfers.filter((t) => t.medicineId === 'W')).toHaveLength(0);
    expect(result.purchases.filter((p) => p.medicineId === 'W').length).toBeGreaterThan(0);
  });

  it('never leaves a donor below its own lead time + buffer', () => {
    for (const t of result.transfers) {
      const donor = fc(t.fromFacilityId, t.medicineId);
      const med = must(
        sampleScenario.medicines.find((m) => m.id === t.medicineId),
        'medicine',
      );
      const sent = result.transfers
        .filter((x) => x.fromFacilityId === t.fromFacilityId && x.medicineId === t.medicineId)
        .reduce((s, x) => s + x.quantity, 0);
      expect(donor.onHand - sent).toBeGreaterThanOrEqual(
        donor.dailyDemand * (med.leadTimeDays + BUFFER_DAYS) - 1,
      );
    }
  });

  it('only sends stock the receiver can use before it expires', () => {
    for (const t of result.transfers) {
      const rx = fc(t.toFacilityId, t.medicineId);
      const usable = (daysBetween(TODAY, t.batchExpiry) - t.transitDays) * rx.dailyDemand;
      expect(t.quantity).toBeLessThanOrEqual(usable);
    }
  });

  it('respects the transport distance limit', () => {
    const tight = analyze(sampleScenario, { ...DEFAULT_SETTINGS, maxTransferKm: 20 });
    expect(tight.transfers.every((t) => t.distanceKm <= 20)).toBe(true);
    expect(tight.transfers.some((t) => t.medicineId === 'Z')).toBe(false);
  });

  it('a demand surge raises risk and shortens cover', () => {
    const surge = analyze(sampleScenario, { ...DEFAULT_SETTINGS, demandMultiplier: 2 });
    const before = fc('C', 'X').daysOfCover;
    const after = must(
      surge.forecasts.find((x) => x.facilityId === 'C' && x.medicineId === 'X'),
      'surged forecast',
    ).daysOfCover;
    expect(after).toBeLessThan(before);
  });

  it('explains every critical forecast with a reason and an action, critical first', () => {
    const critical = result.forecasts.filter((f) => f.risk === 'critical');
    expect(critical.length).toBeGreaterThan(0);
    for (const f of critical) {
      const insight = must(
        result.insights.find(
          (i) => i.facilityId === f.facilityId && i.medicineId === f.medicineId && i.severity === 'critical',
        ),
        'insight',
      );
      expect(insight.why).toContain('units/day');
      expect(insight.action.length).toBeGreaterThan(10);
    }
    expect(result.insights[0]?.severity).toBe('critical');
  });
});

describe('dates', () => {
  it('adds and diffs calendar days across a year boundary', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });
});
