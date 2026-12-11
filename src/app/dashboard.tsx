import { useEffect, useRef, useState } from 'react';
import { CalendarDays, CircleCheck } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDate } from '@/lib/format';
import { AskPanel } from './ask-panel';
import { NetworkMap } from './network-map';
import { downloadPlan, planDocument } from './export-plan';
import { PlanBoard } from './plan-board';
import { ExpiryTable, ForecastTable, OrdersTable, TransfersTable } from './plan-tables';
import { ScenarioPopover } from './scenario';
import { Sidebar } from './sidebar';
import { StatCards } from './stat-cards';
import { Topbar } from './topbar';
import { VIEWS, type View } from './tabs';
import { usePlan, type Plan, type PlanActions } from './use-plan';

/** Confirmation after an approval; focus moves here because the button that was pressed is gone. */
function Notice({ message }: { readonly message: string }): React.JSX.Element {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (message) ref.current?.focus();
  }, [message]);
  return (
    <p
      ref={ref}
      tabIndex={-1}
      role="status"
      className={
        message
          ? 'flex items-center gap-2 rounded-xl border border-tag-green/20 bg-tag-green-bg px-4 py-3 text-sm font-medium text-tag-green'
          : 'sr-only'
      }
    >
      {message ? <CircleCheck className="size-4" aria-hidden="true" /> : null}
      {message}
    </p>
  );
}

function PlanTabs(props: {
  readonly plan: Plan;
  readonly actions: PlanActions;
  readonly view: View;
  readonly onView: (v: View) => void;
}): React.JSX.Element {
  const { plan, actions } = props;
  return (
    <Tabs
      value={props.view}
      onValueChange={(v) => {
        const next = VIEWS.find((x) => x.id === v);
        if (next) props.onView(next.id);
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="pr-2 text-lg font-semibold tracking-tight">My plan</h2>
        <Separator orientation="vertical" className="hidden h-5 sm:block" />
        <TabsList aria-label="Plan views" className="flex-wrap">
          {VIEWS.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id}>
              <Icon aria-hidden="true" /> {id === 'board' ? 'Board' : label}
            </TabsTrigger>
          ))}
        </TabsList>
        <span className="ml-auto flex h-9 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium shadow-xs">
          <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />{' '}
          {formatDate(plan.scenario.today)}
        </span>
      </div>
      <TabsContent value="board">
        <PlanBoard plan={plan} onApprove={actions.approve} onView={props.onView} />
      </TabsContent>
      <TabsContent value="forecast">
        <ForecastTable plan={plan} />
      </TabsContent>
      <TabsContent value="transfers">
        <TransfersTable plan={plan} onApprove={actions.approve} />
      </TabsContent>
      <TabsContent value="expiry">
        <ExpiryTable plan={plan} />
      </TabsContent>
      <TabsContent value="procurement">
        <OrdersTable plan={plan} />
      </TabsContent>
    </Tabs>
  );
}

/** The MedRelay product dashboard. */
export function Dashboard(): React.JSX.Element {
  const [plan, actions] = usePlan();
  const [view, setView] = useState<View>('board');
  const [asking, setAsking] = useState(false);
  const pending = plan.analysis.transfers.filter((t) => !plan.approved.has(t.id)).length;
  return (
    <div className="grid min-h-dvh lg:grid-cols-[17rem_minmax(0,1fr)]">
      <Sidebar plan={plan} view={view} onView={setView} />
      <div className="min-w-0 bg-card lg:bg-background">
        <Topbar
          view={view}
          query={plan.query}
          onQuery={actions.setQuery}
          pending={pending}
          onApproveAll={actions.approveAll}
          onAsk={() => {
            setAsking(true);
          }}
          onExport={() => {
            downloadPlan(planDocument(plan.analysis, plan.names, plan.approved), plan.scenario.today);
          }}
        />
        <main id="main" className="mx-auto grid max-w-[90rem] gap-6 p-5 lg:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Supply overview</h1>
              <p className="text-[0.9375rem] text-muted-foreground">
                {formatDate(plan.scenario.today)} · {plan.scenario.facilities.length} facilities ·{' '}
                {plan.scenario.medicines.length} essential medicines tracked
              </p>
            </div>
            <ScenarioPopover
              settings={plan.settings}
              changed={plan.baseline !== undefined}
              onChange={actions.setSetting}
              onReset={actions.resetSettings}
            />
          </div>
          <Notice message={plan.message} />
          <StatCards summary={plan.summary} baseline={plan.baseline} demand={plan.demand} />
          <NetworkMap plan={plan} />
          <Separator />
          <PlanTabs plan={plan} actions={actions} view={view} onView={setView} />
        </main>
      </div>
      {asking ? (
        <AskPanel
          plan={plan}
          onClose={() => {
            setAsking(false);
          }}
        />
      ) : null}
    </div>
  );
}
