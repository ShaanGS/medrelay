import {
  ArrowLeftRight,
  Clock3,
  PackageX,
  ShoppingCart,
  TriangleAlert,
  Truck,
  Warehouse,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RiskBadge } from '@/components/risk-badge';
import { forecastAtRisk, sumQuantity } from '@/domain/inventory';
import { BUFFER_DAYS } from '@/domain/redistribution';
import type { ExpiryRisk } from '@/domain/types';
import { days, formatShortDate, route, splitName, units } from '@/lib/format';
import { BoardCard, BoardColumn } from './board-card';
import type { View } from './tabs';
import { matches, type Plan } from './use-plan';

const EXPIRY_TAG: Readonly<
  Record<ExpiryRisk['action'], { readonly variant: 'amber' | 'red' | 'violet'; readonly label: string }>
> = {
  redistribute: { variant: 'amber', label: 'Redistribute' },
  expired: { variant: 'red', label: 'Expired' },
  'use-first': { variant: 'violet', label: 'Use first' },
};

/** Label helpers bound to one plan. */
function labels(plan: Plan): {
  drug: (id: string) => string;
  site: (id: string) => string;
  leadTime: (id: string) => number;
} {
  return {
    drug: (id) => splitName(plan.names.medicine(id)).type || plan.names.medicine(id),
    site: (id) => splitName(plan.names.facility(id)).name,
    leadTime: (id) => plan.scenario.medicines.find((m) => m.id === id)?.leadTimeDays ?? 0,
  };
}

function RiskColumn({
  plan,
  onView,
}: {
  readonly plan: Plan;
  readonly onView: (v: View) => void;
}): React.JSX.Element {
  const { drug, site, leadTime } = labels(plan);
  const rows = plan.analysis.forecasts
    .filter(forecastAtRisk)
    .filter((f) => matches(plan.query, drug(f.medicineId), site(f.facilityId)))
    .sort((a, b) => a.daysOfCover - b.daysOfCover);
  return (
    <BoardColumn
      icon={TriangleAlert}
      title="Stockout risks"
      count={rows.length}
      more="See full forecast"
      onMore={() => {
        onView('forecast');
      }}
    >
      {rows.map((f) => (
        <BoardCard
          key={`${f.medicineId}-${f.facilityId}`}
          icon={Warehouse}
          category={site(f.facilityId)}
          tag={<RiskBadge risk={f.risk} />}
          title={drug(f.medicineId)}
          value={days(f.daysOfCover)}
          suffix="left"
          progress={{
            value: Math.min(100, (f.daysOfCover / (leadTime(f.medicineId) + BUFFER_DAYS)) * 100),
            className: f.risk === 'critical' ? 'bg-fill-red' : 'bg-fill-amber',
            label: 'Cover against target',
          }}
          footer={[
            f.stockoutDate ? `Out ${formatShortDate(f.stockoutDate)}` : 'Beyond horizon',
            `${f.dailyDemand.toFixed(1)}/day`,
          ]}
        />
      ))}
    </BoardColumn>
  );
}

function TransferColumn({
  plan,
  onApprove,
  onView,
}: {
  readonly plan: Plan;
  readonly onApprove: Parameters<typeof PlanBoard>[0]['onApprove'];
  readonly onView: (v: View) => void;
}): React.JSX.Element {
  const { drug, site } = labels(plan);
  const rows = plan.analysis.transfers.filter((t) =>
    matches(plan.query, drug(t.medicineId), site(t.fromFacilityId), site(t.toFacilityId)),
  );
  return (
    <BoardColumn
      icon={ArrowLeftRight}
      title="Transfers"
      count={rows.length}
      more="See all transfers"
      onMore={() => {
        onView('transfers');
      }}
    >
      {rows.map((t) => {
        const done = plan.approved.has(t.id);
        return (
          <BoardCard
            key={t.id}
            icon={Truck}
            category={route(site(t.fromFacilityId), site(t.toFacilityId))}
            tag={done ? <Badge variant="green">Approved</Badge> : <Badge variant="blue">Proposed</Badge>}
            title={drug(t.medicineId)}
            value={units(t.quantity)}
            suffix={`+${t.coverGainedDays.toFixed(0)} days cover`}
            footer={[`${t.distanceKm} km · ${t.transitDays} d`, `Batch ${t.batchId}`]}
            action={
              done ? undefined : (
                <Button
                  variant="ink"
                  size="sm"
                  onClick={() => {
                    onApprove(t);
                  }}
                  aria-label={`Approve ${units(t.quantity)} of ${drug(t.medicineId)} from ${site(t.fromFacilityId)} to ${site(t.toFacilityId)}`}
                >
                  Approve transfer
                </Button>
              )
            }
          />
        );
      })}
    </BoardColumn>
  );
}

function ExpiryColumn({
  plan,
  onView,
}: {
  readonly plan: Plan;
  readonly onView: (v: View) => void;
}): React.JSX.Element {
  const { drug, site } = labels(plan);
  const rows = plan.analysis.expiryRisks.filter((r) =>
    matches(plan.query, drug(r.medicineId), site(r.facilityId)),
  );
  return (
    <BoardColumn
      icon={Clock3}
      title="Expiring stock"
      count={rows.length}
      more="See expiry watch"
      onMore={() => {
        onView('expiry');
      }}
    >
      {rows.map((r) => {
        const moved = sumQuantity(
          plan.analysis.transfers,
          (t) => t.batchId === r.batchId && t.fromFacilityId === r.facilityId,
        );
        const rescued = r.unitsAtRisk > 0 ? Math.min(100, (moved / r.unitsAtRisk) * 100) : 100;
        return (
          <BoardCard
            key={r.batchId}
            icon={PackageX}
            category={site(r.facilityId)}
            tag={<Badge variant={EXPIRY_TAG[r.action].variant}>{EXPIRY_TAG[r.action].label}</Badge>}
            title={drug(r.medicineId)}
            value={units(r.unitsAtRisk)}
            suffix={`of ${r.quantity} at risk`}
            progress={{ value: rescued, className: 'bg-fill-violet', label: 'Share rescued by transfers' }}
            footer={[`Expires ${formatShortDate(r.expiry)}`, `${Math.min(moved, r.unitsAtRisk)} rescued`]}
          />
        );
      })}
    </BoardColumn>
  );
}

function OrderColumn({
  plan,
  onView,
}: {
  readonly plan: Plan;
  readonly onView: (v: View) => void;
}): React.JSX.Element {
  const { drug, site, leadTime } = labels(plan);
  const rows = plan.analysis.purchases.filter((p) =>
    matches(plan.query, drug(p.medicineId), site(p.facilityId)),
  );
  return (
    <BoardColumn
      icon={ShoppingCart}
      title="Purchase orders"
      count={rows.length}
      more="See all orders"
      onMore={() => {
        onView('procurement');
      }}
    >
      {rows.map((p) => (
        <BoardCard
          key={`${p.medicineId}-${p.facilityId}`}
          icon={ShoppingCart}
          category={site(p.facilityId)}
          tag={
            p.orderBy === plan.scenario.today ? (
              <Badge variant="red">Order today</Badge>
            ) : (
              <Badge variant="amber">Order soon</Badge>
            )
          }
          title={drug(p.medicineId)}
          value={`+${units(p.quantity)}`}
          footer={[`Order by ${formatShortDate(p.orderBy)}`, `${leadTime(p.medicineId)}-day lead`]}
        />
      ))}
    </BoardColumn>
  );
}

/** The plan as a board: risks, the transfers that fix them, expiring stock, and what still needs ordering. */
export function PlanBoard(props: {
  readonly plan: Plan;
  readonly onApprove: (t: Plan['analysis']['transfers'][number]) => void;
  readonly onView: (v: View) => void;
}): React.JSX.Element {
  return (
    <div className="@container">
      <div className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-4">
        <RiskColumn plan={props.plan} onView={props.onView} />
        <TransferColumn plan={props.plan} onApprove={props.onApprove} onView={props.onView} />
        <ExpiryColumn plan={props.plan} onView={props.onView} />
        <OrderColumn plan={props.plan} onView={props.onView} />
      </div>
    </div>
  );
}
