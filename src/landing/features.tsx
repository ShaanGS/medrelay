import {
  ArrowLeftRight,
  BrainCircuit,
  Clock3,
  ShieldCheck,
  ShoppingCart,
  TrendingDown,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const FEATURES: readonly {
  readonly icon: LucideIcon;
  readonly tile: string;
  readonly title: string;
  readonly body: string;
}[] = [
  {
    icon: TrendingDown,
    tile: 'bg-fill-red',
    title: 'Predictive stockout intelligence',
    body: 'Smoothed demand and its trend, measured against each supplier’s lead time, say which medicines run out where, and when.',
  },
  {
    icon: Clock3,
    tile: 'bg-fill-violet',
    title: 'Medicine expiry intelligence',
    body: 'Batches are followed first-expiry-first-out to count the units that will still be on the shelf on their expiry date.',
  },
  {
    icon: ArrowLeftRight,
    tile: 'bg-fill-blue',
    title: 'Smart redistribution',
    body: 'Surplus is matched to shortage, never stripping a donor, never sending stock that expires in transit, within a distance limit.',
  },
  {
    icon: ShoppingCart,
    tile: 'bg-fill-amber',
    title: 'Procurement planning',
    body: 'Whatever transfers can’t cover becomes a purchase order, sized for lead time and safety stock, with a last day to order.',
  },
  {
    icon: BrainCircuit,
    tile: 'bg-fill-green',
    title: 'Decision intelligence',
    body: 'Every risk comes with why it may happen, who it affects and which action lowers it, in plain language.',
  },
  {
    icon: ShieldCheck,
    tile: 'bg-ink',
    title: 'People stay in charge',
    body: 'MedRelay recommends; an authorised pharmacist approves every transfer and order. Nothing moves on its own.',
  },
];

/** What the platform does, one card per core feature. */
export function Features(): React.JSX.Element {
  return (
    <section id="features" aria-labelledby="features-h" className="mx-auto max-w-6xl scroll-mt-28 px-5 pt-28">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="features-h" className="text-4xl font-semibold tracking-[-0.035em] md:text-5xl">
          <span className="text-soft">See the shortage coming.</span> Fix it before it lands.
        </h2>
      </div>
      <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, tile, title, body }) => (
          <li key={title} className="grid content-start gap-4 rounded-2xl border bg-card p-6 shadow-xs">
            <span
              className={cn('grid size-10 place-items-center rounded-xl text-white', tile)}
              aria-hidden="true"
            >
              <Icon className="size-5" />
            </span>
            <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
            <p className="text-muted-foreground">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
