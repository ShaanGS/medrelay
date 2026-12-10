import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Slider } from '@/components/ui/slider';
import type { Settings } from '@/domain/types';

interface Control {
  readonly key: keyof Settings;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly format: (v: number) => string;
}

/** The what-if assumptions a planner can change; each re-runs the whole plan. */
export const CONTROLS: readonly Control[] = [
  {
    key: 'demandMultiplier',
    label: 'Demand surge',
    min: 0.5,
    max: 2.5,
    step: 0.1,
    format: (v) => `${v.toFixed(1)}×`,
  },
  {
    key: 'maxTransferKm',
    label: 'Max transfer distance',
    min: 10,
    max: 100,
    step: 5,
    format: (v) => `${v} km`,
  },
  { key: 'kmPerDay', label: 'Delivery speed', min: 10, max: 120, step: 10, format: (v) => `${v} km/day` },
];

function ControlRow(props: {
  readonly control: Control;
  readonly value: number;
  readonly onChange: (v: number) => void;
}): React.JSX.Element {
  const { control: c } = props;
  const id = `ctl-${c.key}`;
  return (
    <div className="grid gap-2">
      <div className="flex justify-between text-sm font-medium">
        <span id={id}>{c.label}</span>
        <span className="text-muted-foreground tabular-nums">{c.format(props.value)}</span>
      </div>
      <Slider
        aria-labelledby={id}
        aria-label={c.label}
        aria-valuetext={c.format(props.value)}
        min={c.min}
        max={c.max}
        step={c.step}
        value={[props.value]}
        onValueChange={([v]) => {
          if (v !== undefined) props.onChange(v);
        }}
      />
    </div>
  );
}

/** A popover holding the scenario sliders. */
export function ScenarioPopover(props: {
  readonly settings: Settings;
  readonly changed: boolean;
  readonly onChange: (key: keyof Settings, value: number) => void;
  readonly onReset: () => void;
}): React.JSX.Element {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <SlidersHorizontal aria-hidden="true" /> Scenario
          {props.changed ? (
            <span className="size-2 rounded-full bg-fill-orange" aria-label="changed" />
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label="Scenario" className="grid gap-5">
        <div>
          <p className="font-semibold">Scenario</p>
          <p className="text-sm text-muted-foreground">Change an assumption and the whole plan updates.</p>
        </div>
        {CONTROLS.map((c) => (
          <ControlRow
            key={c.key}
            control={c}
            value={props.settings[c.key]}
            onChange={(v) => {
              props.onChange(c.key, v);
            }}
          />
        ))}
        <Button variant="secondary" onClick={props.onReset} disabled={!props.changed}>
          Reset to baseline
        </Button>
      </PopoverContent>
    </Popover>
  );
}
