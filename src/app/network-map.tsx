import { Card } from '@/components/ui/card';
import { facilityRollups } from '@/domain/rollup';
import type { Facility, Forecast, RiskLevel, TransferProposal } from '@/domain/types';
import { splitName } from '@/lib/format';
import type { Plan } from './use-plan';

interface Point {
  readonly x: number;
  readonly y: number;
}

const WIDTH = 640;
const HEIGHT = 320;
const PAD_X = 80;
/** Room above for arrow labels and below for facility names. */
const PAD_TOP = 40;
const PAD_BOTTOM = 80;
const RISK_RANK: Readonly<Record<RiskLevel, number>> = { critical: 0, high: 1, moderate: 2, ok: 3 };
const RISK_FILL: Readonly<Record<RiskLevel, string>> = {
  critical: 'var(--fill-red)',
  high: 'var(--fill-amber)',
  moderate: 'var(--fill-violet)',
  ok: 'var(--fill-green)',
};

function km(from: Facility, to: Facility): number {
  return from.distanceKm[to.id] ?? 0;
}

/** Three facilities placed by their real road distances: two on a baseline, the third triangulated. */
function triangulate(a: Facility, b: Facility, c: Facility): Map<string, Point> | null {
  const [ab, ac, bc] = [km(a, b), km(a, c), km(b, c)];
  if (ab <= 0) return null;
  const x = (ac * ac - bc * bc + ab * ab) / (2 * ab);
  const cPoint = { x, y: Math.sqrt(Math.max(0, ac * ac - x * x)) };
  // Turn the triangle so A to C runs left to right: the widest spread suits a wide card.
  const angle = -Math.atan2(cPoint.y, cPoint.x);
  const turn = (p: Point): Point => ({
    x: p.x * Math.cos(angle) - p.y * Math.sin(angle),
    y: p.x * Math.sin(angle) + p.y * Math.cos(angle),
  });
  return new Map<string, Point>()
    .set(a.id, turn({ x: 0, y: 0 }))
    .set(b.id, turn({ x: ab, y: 0 }))
    .set(c.id, turn(cPoint));
}

/** Facility positions: to scale for three facilities, otherwise evenly round a circle. */
export function layout(facilities: readonly Facility[]): Map<string, Point> {
  const [a, b, c] = facilities;
  const exact = facilities.length === 3 && a && b && c ? triangulate(a, b, c) : null;
  if (exact) return fit(exact);
  const circle = new Map<string, Point>();
  facilities.forEach((f, i) => {
    const angle = (2 * Math.PI * i) / Math.max(1, facilities.length);
    circle.set(f.id, { x: Math.cos(angle), y: Math.sin(angle) });
  });
  return fit(circle);
}

/** Scales raw coordinates into the drawing box, keeping proportions. */
function fit(raw: Map<string, Point>): Map<string, Point> {
  const xs = [...raw.values()].map((p) => p.x);
  const ys = [...raw.values()].map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const boxW = WIDTH - 2 * PAD_X;
  const boxH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const s = Math.min(boxW / Math.max(1e-9, maxX - minX), boxH / Math.max(1e-9, maxY - minY));
  const offX = PAD_X + (boxW - (maxX - minX) * s) / 2;
  const offY = PAD_TOP + (boxH - (maxY - minY) * s) / 2;
  return new Map([...raw].map(([id, p]) => [id, { x: offX + (p.x - minX) * s, y: offY + (p.y - minY) * s }]));
}

/** The worst risk among a facility's medicines. */
function worstRisk(forecasts: readonly Forecast[], facilityId: string): RiskLevel {
  return forecasts
    .filter((f) => f.facilityId === facilityId)
    .reduce<RiskLevel>((worst, f) => (RISK_RANK[f.risk] < RISK_RANK[worst] ? f.risk : worst), 'ok');
}

function Arrow(props: {
  readonly from: Point;
  readonly to: Point;
  readonly approved: boolean;
  readonly label: string;
  readonly offset: number;
}): React.JSX.Element {
  const { from, to, approved } = props;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const [nx, ny] = [-dy / len, dx / len];
  const shift = 10 + props.offset * 16;
  const start = { x: from.x + (dx / len) * 30 + nx * shift, y: from.y + (dy / len) * 30 + ny * shift };
  const end = { x: to.x - (dx / len) * 34 + nx * shift, y: to.y - (dy / len) * 34 + ny * shift };
  const colour = approved ? 'var(--fill-green)' : 'var(--fill-blue)';
  return (
    <g>
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke={colour}
        strokeWidth={2.5}
        strokeDasharray={approved ? undefined : '6 5'}
        markerEnd={approved ? 'url(#arrow-done)' : 'url(#arrow-todo)'}
      />
      <text
        x={(start.x + end.x) / 2 + nx * 12}
        y={(start.y + end.y) / 2 + ny * 12}
        textAnchor="middle"
        className="fill-foreground text-[0.75rem] font-medium"
      >
        {props.label}
      </text>
    </g>
  );
}

function Node(props: {
  readonly at: Point;
  readonly name: string;
  readonly risk: RiskLevel;
  readonly atRisk: number;
}): React.JSX.Element {
  return (
    <g>
      <circle cx={props.at.x} cy={props.at.y} r={24} fill={RISK_FILL[props.risk]} opacity={0.18} />
      <circle cx={props.at.x} cy={props.at.y} r={13} fill={RISK_FILL[props.risk]} />
      <text
        x={props.at.x}
        y={props.at.y + 42}
        textAnchor="middle"
        className="fill-foreground text-[0.8125rem] font-semibold"
      >
        {props.name}
      </text>
      <text
        x={props.at.x}
        y={props.at.y + 58}
        textAnchor="middle"
        className="fill-muted-foreground text-[0.75rem]"
      >
        {props.atRisk > 0 ? `${props.atRisk} at risk` : 'Stable'}
      </text>
    </g>
  );
}

/** Arrowheads for proposed (blue) and approved (green) transfers. */
function Markers(): React.JSX.Element {
  return (
    <defs>
      <marker
        id="arrow-todo"
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse"
      >
        <path d="M0,0 L10,5 L0,10 z" fill="var(--fill-blue)" />
      </marker>
      <marker
        id="arrow-done"
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse"
      >
        <path d="M0,0 L10,5 L0,10 z" fill="var(--fill-green)" />
      </marker>
    </defs>
  );
}

/** Words for one transfer arrow. */
function arrowLabel(t: TransferProposal, plan: Plan): string {
  const drug = splitName(plan.names.medicine(t.medicineId)).type.split(' ')[0] ?? '';
  return `${t.quantity} ${drug}`;
}

/** A live map of the district: facilities coloured by their worst risk, arrows for every proposed or approved transfer. */
export function NetworkMap({ plan }: { readonly plan: Plan }): React.JSX.Element {
  const points = layout(plan.scenario.facilities);
  const rollups = facilityRollups(plan.scenario, plan.analysis);
  const pairCount = new Map<string, number>();
  const summary = `${plan.analysis.transfers.length} transfers across ${plan.scenario.facilities.length} facilities; ${plan.approved.size} approved.`;
  return (
    <Card className="gap-2 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">District network</h2>
        <p className="text-sm text-muted-foreground">
          Distances to scale · dashed = proposed · green = approved
        </p>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`District network map. ${summary}`}
        className="h-auto w-full"
      >
        <Markers />
        {plan.analysis.transfers.map((t) => {
          const from = points.get(t.fromFacilityId);
          const to = points.get(t.toFacilityId);
          if (!from || !to) return null;
          const key = `${t.fromFacilityId}>${t.toFacilityId}`;
          const offset = pairCount.get(key) ?? 0;
          pairCount.set(key, offset + 1);
          return (
            <Arrow
              key={t.id}
              from={from}
              to={to}
              approved={plan.approved.has(t.id)}
              label={arrowLabel(t, plan)}
              offset={offset}
            />
          );
        })}
        {rollups.map((r) => {
          const at = points.get(r.facilityId);
          return at ? (
            <Node
              key={r.facilityId}
              at={at}
              name={splitName(plan.names.facility(r.facilityId)).name}
              risk={worstRisk(plan.analysis.forecasts, r.facilityId)}
              atRisk={r.atRisk}
            />
          ) : null;
        })}
      </svg>
    </Card>
  );
}
