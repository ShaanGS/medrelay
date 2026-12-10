import { cn } from '@/lib/utils';

/** Rows of dots stacked per day: a dot-matrix sparkline. The last `highlight` days use the accent colour. */
export function DotSpark({
  values,
  highlight = 7,
  rows = 5,
}: {
  readonly values: readonly number[];
  readonly highlight?: number;
  readonly rows?: number;
}): React.JSX.Element {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-12 items-end gap-[3px]" aria-hidden="true">
      {values.map((v, i) => {
        const lit = Math.max(1, Math.round((v / max) * rows));
        const accent = i >= values.length - highlight;
        return (
          <div key={i} className="flex flex-col-reverse gap-[3px]">
            {Array.from({ length: rows }, (_, r) => (
              <span
                key={r}
                className={cn(
                  'size-1 rounded-full',
                  r < lit ? (accent ? 'bg-fill-orange' : 'bg-soft') : 'bg-transparent',
                )}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** Thin vertical bars: a bar sparkline. Bars at or above the recent average are drawn in the accent colour. */
export function BarSpark({ values }: { readonly values: readonly number[] }): React.JSX.Element {
  const max = Math.max(1, ...values);
  const recent = values.slice(-7);
  const average = recent.reduce((a, b) => a + b, 0) / Math.max(1, recent.length);
  return (
    <div className="flex h-12 items-end gap-[3px]" aria-hidden="true">
      {values.map((v, i) => (
        <span
          key={i}
          className={cn('w-[3px] rounded-full', v >= average ? 'bg-fill-blue' : 'bg-fill-idle')}
          style={{ height: `${Math.max(8, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}
