import type { Names } from '@/domain/inventory';
import type { Analysis } from '@/domain/types';

/** A portable, human-readable copy of the plan for the logistics team. */
export function planDocument(a: Analysis, names: Names, approved: ReadonlySet<string>): object {
  return {
    transfers: a.transfers.map((t) => ({
      medicine: names.medicine(t.medicineId),
      from: names.facility(t.fromFacilityId),
      to: names.facility(t.toFacilityId),
      units: t.quantity,
      batch: t.batchId,
      status: approved.has(t.id) ? 'approved' : 'awaiting approval',
    })),
    purchaseOrders: a.purchases.map((p) => ({
      medicine: names.medicine(p.medicineId),
      facility: names.facility(p.facilityId),
      units: p.quantity,
      orderBy: p.orderBy,
    })),
  };
}

/** Downloads the plan as JSON through a temporary object URL (no network request). */
export function downloadPlan(doc: object, today: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `medrelay-plan-${today}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
