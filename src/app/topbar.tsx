import { ChevronRight, Download, Network, Search, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { VIEWS, type View } from './tabs';

/** Breadcrumb, medicine search, export and the primary "approve all" action. */
export function Topbar(props: {
  readonly view: View;
  readonly query: string;
  readonly onQuery: (q: string) => void;
  readonly onExport: () => void;
  readonly pending: number;
  readonly onApproveAll: () => void;
  readonly onAsk: () => void;
}): React.JSX.Element {
  const current = VIEWS.find((v) => v.id === props.view)?.label ?? 'Overview';
  return (
    <header className="flex flex-wrap items-center gap-3 border-b bg-card px-5 py-3 lg:px-8">
      <p className="flex items-center gap-2 text-[0.9375rem] text-muted-foreground">
        <Network className="size-4" aria-hidden="true" />
        Network
        <ChevronRight className="size-4" aria-hidden="true" />
        <span className="font-medium text-foreground">{current}</span>
      </p>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Search medicines and facilities"
            placeholder="Search medicines…"
            value={props.query}
            onChange={(e) => {
              props.onQuery(e.target.value);
            }}
            className="w-56 bg-secondary pl-9 shadow-none"
          />
        </div>
        <Separator orientation="vertical" className="mx-1 hidden h-6 sm:block" />
        <Button variant="outline" onClick={props.onAsk}>
          <Sparkles aria-hidden="true" className="text-fill-violet" /> Ask MedRelay
        </Button>
        <Button variant="ghost" onClick={props.onExport}>
          <Download aria-hidden="true" /> Export
        </Button>
        <Button onClick={props.onApproveAll} disabled={props.pending === 0}>
          Approve all transfers
        </Button>
      </div>
    </header>
  );
}
