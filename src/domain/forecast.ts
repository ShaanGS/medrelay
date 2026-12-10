import { addDays } from './dates';
import { onHand } from './inventory';
import type { Forecast, RiskLevel, Settings, StockRecord } from './types';

/** Recent days count more: demand shifts (outbreaks, seasons) show up fast. */
const SMOOTHING_ALPHA = 0.3;
/** Forecasts beyond this many days are too uncertain to date a stockout. */
export const HORIZON_DAYS = 60;
/** The day-by-day simulation stops here; anything longer is reported as unlimited cover. */
const SIMULATION_LIMIT_DAYS = HORIZON_DAYS * 2;
/** Extra days past the lead time inside which a medicine is high risk: a transfer is still needed soon. */
export const HIGH_RISK_MARGIN_DAYS = 7;
/** Extra days past the lead time inside which a medicine is watched. */
export const WATCH_MARGIN_DAYS = 21;

/** Exponentially smoothed level of a series. Empty series → 0. */
export function smoothedLevel(series: readonly number[], alpha = SMOOTHING_ALPHA): number {
  if (series.length === 0) return 0;
  let level = series[0] ?? 0;
  for (const value of series.slice(1)) level = alpha * value + (1 - alpha) * level;
  return level;
}

/** Least-squares slope of the series per step. Fewer than 2 points → 0. */
export function linearTrend(series: readonly number[]): number {
  const n = series.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const meanY = series.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  series.forEach((y, x) => {
    num += (x - meanX) * (y - meanY);
    den += (x - meanX) ** 2;
  });
  return num / den;
}

/**
 * Days until `stock` runs out when demand starts at `demand` and changes by `trend` per day.
 * Simulated day by day so a rising trend shortens cover; demand never drops below zero.
 */
export function daysUntilEmpty(stock: number, demand: number, trend: number): number {
  if (stock <= 0) return 0;
  let remaining = stock;
  for (let day = 0; day < SIMULATION_LIMIT_DAYS; day++) {
    const used = Math.max(0, demand + trend * day);
    if (used >= remaining) return day + remaining / used;
    remaining -= used;
  }
  return Infinity;
}

/**
 * Risk is judged against the medicine's own resupply lead time:
 * critical when a new order can't arrive before stock runs out.
 */
export function classifyRisk(daysOfCover: number, leadTimeDays: number): RiskLevel {
  if (daysOfCover <= leadTimeDays) return 'critical';
  if (daysOfCover <= leadTimeDays + HIGH_RISK_MARGIN_DAYS) return 'high';
  if (daysOfCover <= leadTimeDays + WATCH_MARGIN_DAYS) return 'moderate';
  return 'ok';
}

/** Forecasts one medicine at one facility: demand, trend, days of cover, stockout date and risk. */
export function forecastRecord(
  record: StockRecord,
  leadTimeDays: number,
  today: string,
  settings: Pick<Settings, 'demandMultiplier'>,
): Forecast {
  const stock = onHand(record, today);
  const dailyDemand = smoothedLevel(record.dailyConsumption) * settings.demandMultiplier;
  const trendPerDay = linearTrend(record.dailyConsumption) * settings.demandMultiplier;
  const daysOfCover = daysUntilEmpty(stock, dailyDemand, trendPerDay);
  return {
    facilityId: record.facilityId,
    medicineId: record.medicineId,
    onHand: stock,
    dailyDemand,
    trendPerDay,
    daysOfCover,
    stockoutDate: daysOfCover <= HORIZON_DAYS ? addDays(today, daysOfCover) : null,
    risk: classifyRisk(daysOfCover, leadTimeDays),
  };
}
