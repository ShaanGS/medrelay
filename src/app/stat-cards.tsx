import { Activity, ArrowDownRight, ArrowUpRight, CircleAlert, Recycle, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { BarSpark, DotSpark } from '@/components/sparks';
import type { Summary } from '@/domain/analyze';
import { cn } from '@/lib/utils';

/** Days compared at each end of the demand history: last week against the first week. */
const WEEK = 7;

/** Percentage change from the first week of the series to the last week. */
export function weekOverWeek(series: readonly number[]): number {
  const avg = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const first = avg(series.slice(0, WEEK));
  return first === 0 ? 0 : ((avg(series.slice(-WEEK)) - first) / first) * 100;
}

function StatCard(props: {
  readonly icon: LucideIcon;
  readonly iconClass: string;
  readonly label: string;
  readonly corner?: React.ReactNode;
  readonly value: string;
  readonly sub: React.ReactNode;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const Icon = props.icon;
  return (
    <Card className="gap-0 p-5">
      <div className="flex items-center gap-2 text-[0.9375rem] font-medium text-muted-foreground">
        <Icon className={cn('size-4', props.iconClass)} aria-hidden="true" />
        {props.label}
        <span className="ml-auto">{props.corner}</span>
      </div>
      <p className="mt-4 text-4xl font-semibold tracking-tight tabular-nums">{props.value}</p>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">{props.sub}</p>
      <div className="mt-5">{props.children}</div>
    </Card>
  );
}

/** A "+2 vs baseline" chip; red when the change is bad news. */
function Delta({
  now,
  base,
}: {
  readonly now: number;
  readonly base: number | undefined;
}): React.JSX.Element | null {
  if (base === undefined || now === base) return null;
  const up = now > base;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold',
        up ? 'bg-tag-red-bg text-tag-red' : 'bg-tag-green-bg text-tag-green',
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {up ? '+' : ''}
      {now - base} vs baseline
    </span>
  );
}

/** The three headline cards: predicted stockouts, network demand and expiring stock rescued. */
export function StatCards(props: {
  readonly summary: Summary;
  readonly baseline: Summary | undefined;
  readonly demand: readonly number[];
}): React.JSX.Element {
  const { summary: s, demand } = props;
  const change = weekOverWeek(demand);
  const rescued = s.expiringUnits > 0 ? Math.round((s.expiringUnitsRescued / s.expiringUnits) * 100) : 100;
  return (
    <div className="@container">
      <div className="grid gap-4 @3xl:grid-cols-3">
        <StatCard
          icon={CircleAlert}
          iconClass="text-fill-red"
          label="Stockouts predicted"
          corner={<Delta now={s.stockoutsPredicted} base={props.baseline?.stockoutsPredicted} />}
          value={String(s.stockoutsPredicted)}
          sub="Critical or high risk"
        >
          <DotSpark values={demand} />
        </StatCard>
        <StatCard
          icon={Activity}
          iconClass="text-fill-blue"
          label="Network demand"
          value={`${(demand.at(-1) ?? 0).toFixed(0)} /day`}
          sub={
            <>
              <span className={change >= 0 ? 'text-tag-red' : 'text-tag-green'}>
                {change >= 0 ? '+' : ''}
                {change.toFixed(1)}%
              </span>{' '}
              vs four weeks ago
            </>
          }
        >
          <BarSpark values={demand} />
        </StatCard>
        <StatCard
          icon={Recycle}
          iconClass="text-fill-green"
          label="Expiring stock rescued"
          value={`${rescued}%`}
          sub={`${s.expiringUnitsRescued} of ${s.expiringUnits} units moved before expiry`}
        >
          <Progress
            value={rescued}
            aria-label="Share of expiring stock rescued"
            className="h-3 rounded-md"
            indicatorClassName="bg-fill-green rounded-md"
          />
        </StatCard>
      </div>
    </div>
  );
}
