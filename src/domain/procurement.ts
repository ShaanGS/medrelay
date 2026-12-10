import { addDays } from './dates';
import { sumQuantity } from './inventory';
import type { Forecast, Medicine, PurchaseRecommendation, TransferProposal } from './types';

/** Days between routine order reviews: an order must last until the next review lands. */
export const REVIEW_PERIOD_DAYS = 30;
/** Safety days for essential medicines, where a stockout directly harms patients. */
export const ESSENTIAL_SAFETY_DAYS = 10;
/** Safety days for other medicines. */
export const STANDARD_SAFETY_DAYS = 5;

/** Extra days of stock kept against forecast error. */
export function safetyDays(medicine: Medicine): number {
  return medicine.essential ? ESSENTIAL_SAFETY_DAYS : STANDARD_SAFETY_DAYS;
}

/**
 * Order-up-to policy: after counting stock arriving or leaving by transfer, order enough to cover
 * lead time + review period + safety stock. The order date is the last day an order
 * still arrives before stock runs out.
 */
export function recommendPurchase(
  forecast: Forecast,
  medicine: Medicine,
  transfers: readonly TransferProposal[],
  today: string,
): PurchaseRecommendation | null {
  if (forecast.dailyDemand <= 0) return null;
  const sameMedicine = (t: TransferProposal): boolean => t.medicineId === medicine.id;
  const incoming = sumQuantity(transfers, (t) => sameMedicine(t) && t.toFacilityId === forecast.facilityId);
  const outgoing = sumQuantity(transfers, (t) => sameMedicine(t) && t.fromFacilityId === forecast.facilityId);
  const position = forecast.onHand + incoming - outgoing;
  const reorderPoint = forecast.dailyDemand * (medicine.leadTimeDays + safetyDays(medicine));
  if (position > reorderPoint) return null;

  const orderUpTo =
    forecast.dailyDemand * (medicine.leadTimeDays + REVIEW_PERIOD_DAYS + safetyDays(medicine));
  const coverDays = position / forecast.dailyDemand;
  const slackDays = Math.max(0, Math.floor(coverDays - medicine.leadTimeDays));
  return {
    facilityId: forecast.facilityId,
    medicineId: medicine.id,
    quantity: Math.ceil(orderUpTo - position),
    orderBy: addDays(today, slackDays),
    reason:
      `${position.toFixed(0)} units after transfers last ${coverDays.toFixed(1)} days; ` +
      `supplier lead time is ${medicine.leadTimeDays} days plus ${safetyDays(medicine)} safety days.`,
  };
}
