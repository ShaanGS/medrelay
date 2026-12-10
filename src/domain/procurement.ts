import { addDays } from './dates';
import type { Forecast, Medicine, PurchaseRecommendation, TransferProposal } from './types';

/** Days between routine order reviews: an order must last until the next review lands. */
export const REVIEW_PERIOD_DAYS = 30;
/** Extra safety days: essential medicines carry more, because a stockout there harms patients. */
export function safetyDays(medicine: Medicine): number {
  return medicine.essential ? 10 : 5;
}

/**
 * Order-up-to policy: after counting stock arriving by transfer, order enough to cover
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
  const incoming = transfers
    .filter((t) => t.toFacilityId === forecast.facilityId && t.medicineId === medicine.id)
    .reduce((s, t) => s + t.quantity, 0);
  const outgoing = transfers
    .filter((t) => t.fromFacilityId === forecast.facilityId && t.medicineId === medicine.id)
    .reduce((s, t) => s + t.quantity, 0);
  const position = forecast.onHand + incoming - outgoing;
  const reorderPoint = forecast.dailyDemand * (medicine.leadTimeDays + safetyDays(medicine));
  if (position > reorderPoint) return null;

  const orderUpTo =
    forecast.dailyDemand * (medicine.leadTimeDays + REVIEW_PERIOD_DAYS + safetyDays(medicine));
  const quantity = Math.ceil(orderUpTo - position);
  const coverDays = position / forecast.dailyDemand;
  const slack = Math.max(0, Math.floor(coverDays - medicine.leadTimeDays));
  return {
    facilityId: forecast.facilityId,
    medicineId: medicine.id,
    quantity,
    orderBy: addDays(today, slack),
    reason:
      `${position.toFixed(0)} units after transfers last ${coverDays.toFixed(1)} days; ` +
      `supplier lead time is ${medicine.leadTimeDays} days plus ${safetyDays(medicine)} safety days.`,
  };
}
