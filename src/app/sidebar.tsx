import { Building2, ChevronDown, Hospital, Stethoscope, type LucideIcon } from 'lucide-react';
import { Logo } from '@/components/logo';
import { facilityRollups } from '@/domain/rollup';
import { splitName } from '@/lib/format';
import { cn } from '@/lib/utils';
import { VIEWS, type View } from './tabs';
import type { Plan } from './use-plan';

const FACILITY_ICON: readonly { readonly icon: LucideIcon; readonly tile: string }[] = [
  { icon: Hospital, tile: 'bg-fill-orange' },
  { icon: Building2, tile: 'bg-fill-blue' },
  { icon: Stethoscope, tile: 'bg-fill-green' },
];

function counts(plan: Plan): Partial<Record<View, number>> {
  const { analysis, approved } = plan;
  return {
    transfers: analysis.transfers.filter((t) => !approved.has(t.id)).length,
    expiry: analysis.expiryRisks.length,
    procurement: analysis.purchases.length,
  };
}

function NavItem(props: {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly active: boolean;
  readonly count: number | undefined;
  readonly onSelect: () => void;
}): React.JSX.Element {
  const Icon = props.icon;
  return (
    <li>
      <button
        type="button"
        onClick={props.onSelect}
        aria-current={props.active ? 'page' : undefined}
        className={cn(
          'flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium text-foreground/80 hover:bg-secondary',
          props.active && 'bg-secondary text-foreground',
        )}
      >
        <Icon className="size-[1.1rem]" aria-hidden="true" />
        {props.label}
        {props.count ? <span className="ml-auto text-sm text-muted-foreground">{props.count}</span> : null}
      </button>
    </li>
  );
}

function FacilityList({ plan }: { readonly plan: Plan }): React.JSX.Element {
  const rollups = facilityRollups(plan.scenario, plan.analysis);
  return (
    <ul className="grid gap-1">
      {rollups.map((r, i) => {
        const { icon: Icon, tile } = FACILITY_ICON[i % FACILITY_ICON.length] ?? {
          icon: Hospital,
          tile: 'bg-ink',
        };
        return (
          <li
            key={r.facilityId}
            className="flex h-10 items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium"
          >
            <span
              className={cn('grid size-6 place-items-center rounded-md text-white', tile)}
              aria-hidden="true"
            >
              <Icon className="size-3.5" />
            </span>
            {splitName(plan.names.facility(r.facilityId)).name}
            {r.atRisk > 0 ? (
              <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="size-2 rounded-full bg-fill-red" aria-hidden="true" />
                {r.atRisk} at risk
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Left navigation: views with live counts, facility shortcuts and the workspace card. */
export function Sidebar(props: {
  readonly plan: Plan;
  readonly view: View;
  readonly onView: (v: View) => void;
}): React.JSX.Element {
  const badge = counts(props.plan);
  return (
    <aside
      aria-label="MedRelay"
      className="flex flex-col gap-6 border-b bg-card px-4 py-5 lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0"
    >
      <a href="/" className="px-2">
        <Logo />
      </a>
      <nav aria-label="Views">
        <ul className="grid gap-0.5">
          {VIEWS.map((v) => (
            <NavItem
              key={v.id}
              label={v.label}
              icon={v.icon}
              active={props.view === v.id}
              count={badge[v.id]}
              onSelect={() => {
                props.onView(v.id);
              }}
            />
          ))}
        </ul>
      </nav>
      <section aria-label="Facilities" className="hidden lg:block">
        <p className="mb-2 flex items-center gap-1 px-3 text-sm font-medium text-muted-foreground">
          Facilities <ChevronDown className="size-3.5" aria-hidden="true" />
        </p>
        <FacilityList plan={props.plan} />
      </section>
      <div className="mt-auto hidden items-center gap-3 rounded-xl border p-3 shadow-xs lg:flex">
        <span
          className="grid size-9 place-items-center rounded-lg bg-secondary text-sm font-semibold"
          aria-hidden="true"
        >
          DS
        </span>
        <span className="grid leading-tight">
          <span className="text-sm font-semibold">District store</span>
          <span className="text-xs text-muted-foreground">Demo workspace</span>
        </span>
      </div>
    </aside>
  );
}
