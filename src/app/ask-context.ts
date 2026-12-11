import { forecastAtRisk } from '@/domain/inventory';
import { splitName } from '@/lib/format';
import type { Plan } from './use-plan';

/** A compact, human-readable JSON summary of the plan: the only thing the AI assistant may answer from. */
export function planContext(plan: Plan): string {
  const { analysis, names, scenario, settings, approved } = plan;
  const site = (id: string): string => splitName(names.facility(id)).name;
  const drug = (id: string): string => splitName(names.medicine(id)).type || names.medicine(id);
  const lead = (id: string): number => scenario.medicines.find((m) => m.id === id)?.leadTimeDays ?? 0;
  return JSON.stringify({
    today: scenario.today,
    scenario: settings,
    stockoutRisks: analysis.forecasts.filter(forecastAtRisk).map((f) => ({
      facility: site(f.facilityId),
      medicine: drug(f.medicineId),
      risk: f.risk,
      daysOfCover: Number(f.daysOfCover.toFixed(1)),
      stockoutDate: f.stockoutDate,
      supplierLeadTimeDays: lead(f.medicineId),
      unitsPerDay: Number(f.dailyDemand.toFixed(1)),
    })),
    transfers: analysis.transfers.map((t) => ({
      from: site(t.fromFacilityId),
      to: site(t.toFacilityId),
      medicine: drug(t.medicineId),
      units: t.quantity,
      km: t.distanceKm,
      transitDays: t.transitDays,
      batch: t.batchId,
      batchExpiry: t.batchExpiry,
      coverGainedDays: Math.round(t.coverGainedDays),
      unitsSavedFromExpiry: t.wasteAvoided,
      status: approved.has(t.id) ? 'approved' : 'awaiting approval',
    })),
    expiringStock: analysis.expiryRisks.map((r) => ({
      facility: site(r.facilityId),
      medicine: drug(r.medicineId),
      batch: r.batchId,
      expires: r.expiry,
      unitsAtRisk: r.unitsAtRisk,
      action: r.action,
    })),
    purchaseOrders: analysis.purchases.map((p) => ({
      facility: site(p.facilityId),
      medicine: drug(p.medicineId),
      units: p.quantity,
      orderBy: p.orderBy,
    })),
    explanations: analysis.insights.map((i) => `${i.why} Recommended: ${i.action}`),
  });
}

/** When the AI is unreachable, answer from the engine's own explanations so the panel is never empty. */
export function engineAnswer(plan: Plan): string {
  const lines = plan.analysis.insights.slice(0, 4).map((i) => `- ${i.action} (${i.why})`);
  return lines.length > 0
    ? `Most urgent actions from the plan:\n${lines.join('\n')}`
    : 'Nothing needs action in this plan.';
}

/** The answer the panel shows, and where it came from. */
export interface AskResult {
  readonly text: string;
  readonly source: 'ai' | 'engine';
}

/** Asks the server-side assistant; falls back to the engine's answer if the request fails. */
export async function askMedRelay(question: string, plan: Plan): Promise<AskResult> {
  try {
    const response = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question, context: planContext(plan) }),
    });
    const data = (await response.json()) as { answer?: unknown };
    if (response.ok && typeof data.answer === 'string' && data.answer.trim()) {
      return { text: data.answer.trim(), source: 'ai' };
    }
  } catch {
    /* network or parse failure: fall through to the engine's answer */
  }
  return { text: engineAnswer(plan), source: 'engine' };
}
