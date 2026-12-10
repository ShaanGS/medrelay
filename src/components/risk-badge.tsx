import { Badge } from '@/components/ui/badge';
import type { RiskLevel } from '@/domain/types';

const RISK_BADGE: Readonly<
  Record<RiskLevel, { readonly variant: 'red' | 'amber' | 'violet' | 'green'; readonly label: string }>
> = {
  critical: { variant: 'red', label: 'Critical' },
  high: { variant: 'amber', label: 'High risk' },
  moderate: { variant: 'violet', label: 'Watch' },
  ok: { variant: 'green', label: 'Healthy' },
};

/** A status tag for a risk level; the text, not the colour, carries the meaning. */
export function RiskBadge({
  risk,
  label,
}: {
  readonly risk: RiskLevel;
  readonly label?: string;
}): React.JSX.Element {
  const { variant, label: fallback } = RISK_BADGE[risk];
  return <Badge variant={variant}>{label ?? fallback}</Badge>;
}
