import { CalendarDays, type LucideIcon } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

/** A kanban card: category label and status tag, a title, one big number, an optional bar, and a footer. */
export function BoardCard(props: {
  readonly icon: LucideIcon;
  readonly category: string;
  readonly tag: React.ReactNode;
  readonly title: string;
  readonly value: string;
  readonly suffix?: string;
  readonly progress?: { readonly value: number; readonly className: string; readonly label: string };
  readonly footer: readonly [string, string];
  readonly action?: React.ReactNode;
}): React.JSX.Element {
  const Icon = props.icon;
  return (
    <li className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{props.category}</span>
        </span>
        {props.tag}
      </div>
      <div className="grid gap-0.5">
        <p className="text-[0.9375rem] text-foreground/80">{props.title}</p>
        <p className="text-2xl font-semibold tracking-tight tabular-nums">
          {props.value}
          {props.suffix ? (
            <span className="ml-1 text-sm font-normal text-muted-foreground">{props.suffix}</span>
          ) : null}
        </p>
      </div>
      {props.progress ? (
        <Progress
          value={props.progress.value}
          aria-label={props.progress.label}
          indicatorClassName={props.progress.className}
        />
      ) : null}
      <div className="flex items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{props.footer[0]}</span>
        </span>
        <span className="min-w-0 truncate">{props.footer[1]}</span>
      </div>
      {props.action}
    </li>
  );
}

/** A board column: icon, title, count, its cards, and a dashed link to the full view. */
export function BoardColumn(props: {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly count: number;
  readonly more: string;
  readonly onMore: () => void;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const Icon = props.icon;
  const id = `col-${props.title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section aria-labelledby={id} className="grid content-start gap-3 rounded-2xl bg-secondary/70 p-3">
      <h3 id={id} className="flex items-center gap-2 px-1 pt-1 text-[0.9375rem] font-semibold">
        <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
        {props.title}
        <span className="rounded-md border bg-card px-1.5 text-xs font-medium text-muted-foreground">
          {props.count}
        </span>
      </h3>
      {props.count > 0 ? (
        <ul className="grid gap-3">{props.children}</ul>
      ) : (
        <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
          Nothing needs action.
        </p>
      )}
      <button
        type="button"
        onClick={props.onMore}
        className="h-10 rounded-xl border border-dashed text-sm text-muted-foreground hover:bg-card hover:text-foreground"
      >
        {props.more}
      </button>
    </section>
  );
}
