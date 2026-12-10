import { describe, expect, it } from 'vitest';
import { sampleScenario } from '../src/data/sample';
import { analyze } from '../src/domain/analyze';
import { facilityRollups, riskMix } from '../src/domain/rollup';
import { days, formatDate, formatShortDate, route, splitName, units } from '../src/lib/format';
import { must } from './helpers';

const analysis = analyze(sampleScenario);

describe('network rollups', () => {
  it('counts every medicine–facility pair exactly once across risk levels', () => {
    const mix = riskMix(analysis);
    expect(mix.critical + mix.high + mix.moderate + mix.ok).toBe(analysis.forecasts.length);
    expect(mix.critical).toBeGreaterThan(0);
  });

  it('balances transfers: units leaving donors equal units arriving at receivers', () => {
    const rollups = facilityRollups(sampleScenario, analysis);
    const totalIn = rollups.reduce((s, r) => s + r.unitsIn, 0);
    const totalOut = rollups.reduce((s, r) => s + r.unitsOut, 0);
    expect(totalIn).toBe(totalOut);
    expect(totalIn).toBeGreaterThan(0);
  });

  it("shows Facility B's expiring Medicine X and its outgoing stock", () => {
    const b = must(
      facilityRollups(sampleScenario, analysis).find((r) => r.facilityId === 'B'),
      'Facility B rollup',
    );
    expect(b.expiringUnits).toBeGreaterThanOrEqual(31);
    expect(b.unitsOut).toBeGreaterThan(0);
    expect(b.tracked).toBe(sampleScenario.medicines.length);
  });
});

describe('presentational helpers', () => {
  it('splits a display name into its short name and type', () => {
    expect(splitName('Facility A · District Hospital')).toEqual({
      name: 'Facility A',
      type: 'District Hospital',
    });
    expect(splitName('Plain')).toEqual({ name: 'Plain', type: '' });
  });

  it('formats dates for people, without timezone drift', () => {
    expect(formatDate('2026-12-11')).toBe('11 Dec 2026');
  });

  it('shortens routes and dates for narrow labels, and pluralises units', () => {
    expect(route('Facility B', 'Facility A')).toBe('Facility B → A');
    expect(route('Depot', 'Clinic North')).toBe('Depot → Clinic North');
    expect(formatShortDate('2026-12-15')).toBe('15 Dec');
    expect(units(1)).toBe('1 unit');
    expect(units(3)).toBe('3 units');
  });

  it('formats days of cover, with a dash for unlimited cover', () => {
    expect(days(4.06)).toBe('4.1 days');
    expect(days(Infinity)).toBe('—');
  });
});
