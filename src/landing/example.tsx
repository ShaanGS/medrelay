import { ArrowRight, CircleAlert, PackageX, Truck, type LucideIcon } from 'lucide-react';
import { sampleScenario } from '@/data/sample';
import { analyze } from '@/domain/analyze';
import { makeNames } from '@/domain/inventory';
import type { Analysis } from '@/domain/types';
import { days, splitName, units } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Beat {
  readonly icon: LucideIcon;
  readonly tile: string;
  readonly figure: string;
  readonly text: string;
}

/** The challenge's own example, told with the numbers the engine actually produces. */
export function exampleBeats(a: Analysis): Beat[] {
  const names = makeNames(sampleScenario);
  const t = a.transfers.find((x) => x.wasteAvoided > 0);
  const f = t && a.forecasts.find((x) => x.facilityId === t.toFacilityId && x.medicineId === t.medicineId);
  const r = t && a.expiryRisks.find((x) => x.batchId === t.batchId);
  if (!t || !f || !r) return [];
  const drug = splitName(names.medicine(t.medicineId)).type;
  const site = (id: string): string => splitName(names.facility(id)).name;
  return [
    {
      icon: CircleAlert,
      tile: 'bg-fill-red',
      figure: days(f.daysOfCover),
      text: `until ${site(f.facilityId)} runs out of ${drug}, faster than a new order can arrive.`,
    },
    {
      icon: PackageX,
      tile: 'bg-fill-violet',
      figure: units(r.unitsAtRisk),
      text: `of ${drug} at ${site(r.facilityId)} will expire on the shelf before anyone uses them.`,
    },
    {
      icon: Truck,
      tile: 'bg-fill-blue',
      figure: units(t.quantity),
      text: `move ${t.distanceKm} km from ${site(t.fromFacilityId)} to ${site(t.toFacilityId)}: no stockout, ${units(t.wasteAvoided)} saved from waste.`,
    },
  ];
}

/** Three beats: the shortage, the waste next door, and the one transfer that fixes both. */
export function Example(): React.JSX.Element {
  const beats = exampleBeats(analyze(sampleScenario));
  return (
    <section id="example" aria-labelledby="example-h" className="mx-auto max-w-6xl scroll-mt-28 px-5 pt-28">
      <h2 id="example-h" className="max-w-3xl text-4xl font-semibold tracking-[-0.035em] md:text-5xl">
        <span className="text-soft">The medicine exists.</span> It’s just in the wrong place.
      </h2>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
        The challenge’s own example, worked by MedRelay on the same unit counts.
      </p>
      <ol className="mt-12 grid items-stretch gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {beats.map(({ icon: Icon, tile, figure, text }, i) => (
          <li key={figure} className="contents">
            {i > 0 ? (
              <ArrowRight className="hidden size-6 self-center text-soft md:block" aria-hidden="true" />
            ) : null}
            <div className="grid content-start gap-4 rounded-2xl border bg-card p-6 shadow-xs">
              <span
                className={cn('grid size-10 place-items-center rounded-xl text-white', tile)}
                aria-hidden="true"
              >
                <Icon className="size-5" />
              </span>
              <p className="text-4xl font-semibold tracking-tight tabular-nums">{figure}</p>
              <p className="text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
