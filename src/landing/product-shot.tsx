import { ArrowLeftRight, Clock3, LayoutGrid, LineChart, Search, ShoppingCart } from 'lucide-react';
import { Logo } from '@/components/logo';
import { PlanBoard } from '@/app/plan-board';
import { StatCards } from '@/app/stat-cards';
import { buildPlan } from '@/app/use-plan';

const PREVIEW_NAV = [
  { icon: LayoutGrid, label: 'Overview' },
  { icon: LineChart, label: 'Forecast' },
  { icon: ArrowLeftRight, label: 'Transfers' },
  { icon: Clock3, label: 'Expiry' },
  { icon: ShoppingCart, label: 'Procurement' },
] as const;

const noop = (): void => undefined;

/**
 * The real dashboard, rendered from live data inside a device frame. It is a picture of the product
 * here, so it is inert and hidden from assistive technology; the description below carries the content.
 */
export function ProductShot(): React.JSX.Element {
  const plan = buildPlan();
  return (
    <section aria-label="Product preview" className="mx-auto mt-20 max-w-6xl px-4">
      <div className="dot-grid rounded-[2rem] border bg-secondary/50 p-3 md:p-8">
        <div
          inert
          aria-hidden="true"
          className="relative max-h-[38rem] overflow-hidden rounded-2xl border bg-background shadow-2xl"
        >
          <div className="grid md:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="hidden flex-col gap-5 border-r bg-card p-4 md:flex">
              <Logo className="text-sm" />
              <ul className="grid gap-1 text-sm">
                {PREVIEW_NAV.map(({ icon: Icon, label }, i) => (
                  <li
                    key={label}
                    className={
                      i === 0
                        ? 'flex items-center gap-2 rounded-md bg-secondary px-2 py-1.5 font-medium'
                        : 'flex items-center gap-2 px-2 py-1.5 text-muted-foreground'
                    }
                  >
                    <Icon className="size-4" /> {label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid min-w-0 gap-5 p-5">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-muted-foreground">
                  Network / <span className="font-medium text-foreground">Overview</span>
                </span>
                <span className="flex w-48 items-center gap-2 rounded-md bg-secondary px-3 py-1.5 text-muted-foreground">
                  <Search className="size-4" /> Search medicines…
                </span>
              </div>
              <StatCards summary={plan.summary} baseline={undefined} demand={plan.demand} />
              <PlanBoard plan={plan} onApprove={noop} onView={noop} />
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        The live dashboard on simulated data: stockout risks, the transfers that fix them, expiring stock and
        what still needs ordering.
      </p>
    </section>
  );
}
