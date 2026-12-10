import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The MedRelay mark: a cross in a rounded ink tile, with the wordmark. */
export function Logo({ className }: { readonly className?: string }): React.JSX.Element {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <span
        className="grid size-7 place-items-center rounded-lg bg-ink text-ink-foreground"
        aria-hidden="true"
      >
        <Plus className="size-4" strokeWidth={3} />
      </span>
      MedRelay
    </span>
  );
}
