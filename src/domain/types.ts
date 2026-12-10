/** Core domain types for MedRelay. Every engine module is a pure function over these. */

export interface Facility {
  readonly id: string;
  readonly name: string;
  /** Kilometres from each other facility, keyed by facility id. */
  readonly distanceKm: Readonly<Record<string, number>>;
}

export interface Medicine {
  readonly id: string;
  readonly name: string;
  readonly unit: string;
  /** Days between placing a purchase order and receiving it. */
  readonly leadTimeDays: number;
  /** Essential medicines get a higher service level (more safety stock). */
  readonly essential: boolean;
}

export interface Batch {
  readonly batchId: string;
  readonly quantity: number;
  /** ISO date (YYYY-MM-DD). */
  readonly expiry: string;
}

export interface StockRecord {
  readonly facilityId: string;
  readonly medicineId: string;
  readonly batches: readonly Batch[];
  /** Units consumed per day, oldest first. */
  readonly dailyConsumption: readonly number[];
}

export interface Scenario {
  readonly today: string;
  readonly facilities: readonly Facility[];
  readonly medicines: readonly Medicine[];
  readonly stock: readonly StockRecord[];
}

export type RiskLevel = 'critical' | 'high' | 'moderate' | 'ok';

export interface Forecast {
  readonly facilityId: string;
  readonly medicineId: string;
  readonly onHand: number;
  /** Forecast units per day. */
  readonly dailyDemand: number;
  /** Units per day change per day (positive = rising demand). */
  readonly trendPerDay: number;
  /** Days until stock reaches zero; Infinity when demand is zero. */
  readonly daysOfCover: number;
  /** ISO date of predicted stockout, or null if beyond the horizon. */
  readonly stockoutDate: string | null;
  readonly risk: RiskLevel;
}

export interface ExpiryRisk {
  readonly facilityId: string;
  readonly medicineId: string;
  readonly batchId: string;
  readonly expiry: string;
  readonly daysToExpiry: number;
  readonly quantity: number;
  /** Units forecast to still be on the shelf when the batch expires. */
  readonly unitsAtRisk: number;
  readonly action: 'redistribute' | 'use-first' | 'monitor' | 'expired';
}

export interface TransferProposal {
  readonly id: string;
  readonly medicineId: string;
  readonly fromFacilityId: string;
  readonly toFacilityId: string;
  readonly quantity: number;
  readonly batchId: string;
  readonly batchExpiry: string;
  readonly distanceKm: number;
  readonly transitDays: number;
  /** Days of cover the receiver gains. */
  readonly coverGainedDays: number;
  /** Units that would otherwise have expired at the donor. */
  readonly wasteAvoided: number;
}

export interface PurchaseRecommendation {
  readonly facilityId: string;
  readonly medicineId: string;
  readonly quantity: number;
  readonly orderBy: string;
  readonly reason: string;
}

export interface Insight {
  readonly severity: RiskLevel;
  readonly medicineId: string;
  readonly facilityId: string;
  readonly why: string;
  readonly action: string;
}

export interface Settings {
  /** Multiplies forecast demand, e.g. 1.5 for an outbreak surge. */
  readonly demandMultiplier: number;
  /** Max km a transfer may travel (transport constraint). */
  readonly maxTransferKm: number;
  /** Km a delivery covers per day. */
  readonly kmPerDay: number;
}

export interface Analysis {
  readonly forecasts: readonly Forecast[];
  readonly expiryRisks: readonly ExpiryRisk[];
  readonly transfers: readonly TransferProposal[];
  readonly purchases: readonly PurchaseRecommendation[];
  readonly insights: readonly Insight[];
}
