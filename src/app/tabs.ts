import { ArrowLeftRight, Clock3, LayoutGrid, LineChart, ShoppingCart, type LucideIcon } from 'lucide-react';

/** The dashboard's views; the sidebar and the tab strip share this list. */
export type View = 'board' | 'forecast' | 'transfers' | 'expiry' | 'procurement';

export const VIEWS: readonly { readonly id: View; readonly label: string; readonly icon: LucideIcon }[] = [
  { id: 'board', label: 'Overview', icon: LayoutGrid },
  { id: 'forecast', label: 'Forecast', icon: LineChart },
  { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
  { id: 'expiry', label: 'Expiry', icon: Clock3 },
  { id: 'procurement', label: 'Procurement', icon: ShoppingCart },
];
