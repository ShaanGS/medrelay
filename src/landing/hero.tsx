import {
  ArrowRight,
  Boxes,
  CalendarClock,
  ClipboardList,
  History,
  Pill,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const AVATARS: readonly { readonly icon: LucideIcon; readonly tile: string }[] = [
  { icon: Pill, tile: 'bg-fill-orange' },
  { icon: Truck, tile: 'bg-fill-blue' },
  { icon: CalendarClock, tile: 'bg-fill-violet' },
  { icon: Boxes, tile: 'bg-fill-green' },
];

/** The four kinds of data the platform runs on, shown where a logo strip usually sits. */
const SOURCES: readonly { readonly icon: LucideIcon; readonly label: string }[] = [
  { icon: ClipboardList, label: 'Inventory records' },
  { icon: History, label: 'Consumption history' },
  { icon: CalendarClock, label: 'Expiry dates' },
  { icon: Truck, label: 'Supply-chain data' },
];

/** Headline, promise and the call to action. */
export function Hero(): React.JSX.Element {
  return (
    <section
      aria-labelledby="hero-h"
      className="mx-auto grid max-w-5xl justify-items-center gap-8 px-5 pt-20 text-center md:pt-28"
    >
      <p className="flex items-center gap-3 text-base text-muted-foreground md:text-lg">
        <span className="flex -space-x-2" aria-hidden="true">
          {AVATARS.map(({ icon: Icon, tile }) => (
            <span
              key={tile}
              className={cn(
                'grid size-8 place-items-center rounded-full text-white ring-2 ring-background',
                tile,
              )}
            >
              <Icon className="size-4" />
            </span>
          ))}
        </span>
        For district health networks
      </p>
      <h1
        id="hero-h"
        className="text-[clamp(2.75rem,7vw,5.25rem)] leading-[0.95] font-semibold tracking-[-0.045em]"
      >
        <span className="block text-soft">Stop medicine stockouts</span>
        <span className="block">before a patient</span>
        <span className="block">is turned away.</span>
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground md:text-xl">
        MedRelay predicts shortages, finds stock about to expire at the next facility, and proposes the
        transfer for a pharmacist to approve.
      </p>
      <Button
        asChild
        variant="ink"
        size="pill"
        className="h-14 px-8 text-lg shadow-[0_18px_40px_-12px_rgb(11_11_15/0.45)]"
      >
        <a href="/app/">
          Open the dashboard <ArrowRight aria-hidden="true" />
        </a>
      </Button>
      <ul
        aria-label="Runs on"
        className="mt-8 flex flex-wrap justify-center gap-x-10 gap-y-4 text-xl font-semibold tracking-tight text-soft"
      >
        {SOURCES.map(({ icon: Icon, label }) => (
          <li key={label} className="flex items-center gap-2">
            <Icon className="size-5" aria-hidden="true" /> {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
