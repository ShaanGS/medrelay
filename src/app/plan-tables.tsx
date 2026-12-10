import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { RiskBadge } from '@/components/risk-badge';
import type { TransferProposal } from '@/domain/types';
import { days, formatDate, splitName, units } from '@/lib/format';
import { matches, type Plan } from './use-plan';

function useLabels(plan: Plan): { drug: (id: string) => string; site: (id: string) => string } {
  return {
    drug: (id) => splitName(plan.names.medicine(id)).type || plan.names.medicine(id),
    site: (id) => splitName(plan.names.facility(id)).name,
  };
}

/** A card holding one table, with headers and a caption for screen readers. */
function TableCard(props: {
  readonly caption: string;
  readonly headers: readonly string[];
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <Table>
        <TableCaption>{props.caption}</TableCaption>
        <TableHeader className="bg-secondary/60">
          <TableRow>
            {props.headers.map((h) => (
              <TableHead key={h} scope="col">
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>{props.children}</TableBody>
      </Table>
    </Card>
  );
}

/** Medicine × facility matrix of days of cover. */
export function ForecastTable({ plan }: { readonly plan: Plan }): React.JSX.Element {
  const { drug } = useLabels(plan);
  const meds = plan.scenario.medicines.filter((m) => matches(plan.query, drug(m.id)));
  return (
    <TableCard
      caption="Days of stock left per medicine and facility"
      headers={['Medicine', ...plan.scenario.facilities.map((f) => splitName(f.name).name)]}
    >
      {meds.map((m) => (
        <TableRow key={m.id}>
          <TableCell className="font-medium">
            {drug(m.id)}
            <span className="block text-xs font-normal text-muted-foreground">
              {m.leadTimeDays}-day lead time
            </span>
          </TableCell>
          {plan.scenario.facilities.map((fac) => {
            const f = plan.analysis.forecasts.find((x) => x.medicineId === m.id && x.facilityId === fac.id);
            return (
              <TableCell key={fac.id}>
                {f ? (
                  <span className="grid justify-items-start gap-1">
                    <RiskBadge risk={f.risk} label={days(f.daysOfCover)} />
                    <span className="text-xs text-muted-foreground">
                      {f.onHand} on hand · {f.dailyDemand.toFixed(1)}/day
                    </span>
                  </span>
                ) : (
                  '—'
                )}
              </TableCell>
            );
          })}
        </TableRow>
      ))}
    </TableCard>
  );
}

/** Every transfer proposal with its approval control. */
export function TransfersTable({
  plan,
  onApprove,
}: {
  readonly plan: Plan;
  readonly onApprove: (t: TransferProposal) => void;
}): React.JSX.Element {
  const { drug, site } = useLabels(plan);
  const rows = plan.analysis.transfers.filter((t) =>
    matches(plan.query, drug(t.medicineId), site(t.fromFacilityId), site(t.toFacilityId)),
  );
  return (
    <TableCard
      caption="Transfer proposals awaiting approval"
      headers={['Medicine', 'Route', 'Units', 'Batch', 'Cover gained', 'Waste avoided', 'Decision']}
    >
      {rows.map((t) => (
        <TableRow key={t.id}>
          <TableCell className="font-medium">{drug(t.medicineId)}</TableCell>
          <TableCell>
            {site(t.fromFacilityId)} → {site(t.toFacilityId)}
            <span className="block text-xs text-muted-foreground">
              {t.distanceKm} km · {t.transitDays} d transit
            </span>
          </TableCell>
          <TableCell className="tabular-nums">{t.quantity}</TableCell>
          <TableCell>
            {t.batchId}
            <span className="block text-xs text-muted-foreground">expires {formatDate(t.batchExpiry)}</span>
          </TableCell>
          <TableCell>+{t.coverGainedDays.toFixed(0)} days</TableCell>
          <TableCell>{units(t.wasteAvoided)}</TableCell>
          <TableCell>
            {plan.approved.has(t.id) ? (
              <Badge variant="green">Approved</Badge>
            ) : (
              <Button
                variant="ink"
                size="sm"
                onClick={() => {
                  onApprove(t);
                }}
                aria-label={`Approve ${units(t.quantity)} of ${drug(t.medicineId)} from ${site(t.fromFacilityId)} to ${site(t.toFacilityId)}`}
              >
                Approve
              </Button>
            )}
          </TableCell>
        </TableRow>
      ))}
    </TableCard>
  );
}

/** Batches that will expire unused or should be dispensed first. */
export function ExpiryTable({ plan }: { readonly plan: Plan }): React.JSX.Element {
  const { drug, site } = useLabels(plan);
  const rows = plan.analysis.expiryRisks.filter((r) =>
    matches(plan.query, drug(r.medicineId), site(r.facilityId)),
  );
  return (
    <TableCard
      caption="Batches at risk of expiring"
      headers={['Batch', 'Medicine', 'Facility', 'Expires', 'At risk', 'Action']}
    >
      {rows.map((r) => (
        <TableRow key={r.batchId}>
          <TableCell className="font-medium">{r.batchId}</TableCell>
          <TableCell>{drug(r.medicineId)}</TableCell>
          <TableCell>{site(r.facilityId)}</TableCell>
          <TableCell>
            {formatDate(r.expiry)}
            <span className="block text-xs text-muted-foreground">in {r.daysToExpiry} days</span>
          </TableCell>
          <TableCell>
            {r.unitsAtRisk} of {r.quantity}
          </TableCell>
          <TableCell>
            <Badge variant={r.action === 'use-first' ? 'violet' : 'amber'}>
              {r.action === 'use-first' ? 'Use first' : 'Redistribute'}
            </Badge>
          </TableCell>
        </TableRow>
      ))}
    </TableCard>
  );
}

/** Purchase orders for what transfers can't cover. */
export function OrdersTable({ plan }: { readonly plan: Plan }): React.JSX.Element {
  const { drug, site } = useLabels(plan);
  const rows = plan.analysis.purchases.filter((p) =>
    matches(plan.query, drug(p.medicineId), site(p.facilityId)),
  );
  return (
    <TableCard
      caption="Purchase recommendations"
      headers={['Medicine', 'Facility', 'Order', 'Order by', 'Why']}
    >
      {rows.map((p) => (
        <TableRow key={`${p.medicineId}-${p.facilityId}`}>
          <TableCell className="font-medium">{drug(p.medicineId)}</TableCell>
          <TableCell>{site(p.facilityId)}</TableCell>
          <TableCell className="tabular-nums">{units(p.quantity)}</TableCell>
          <TableCell>{formatDate(p.orderBy)}</TableCell>
          <TableCell className="whitespace-normal text-muted-foreground">{p.reason}</TableCell>
        </TableRow>
      ))}
    </TableCard>
  );
}
