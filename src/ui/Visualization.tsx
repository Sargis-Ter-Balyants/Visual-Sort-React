import {
  memo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import type { SortEvent } from '../algorithms/events.ts';
import { PRESETS, type Preset } from '../datasets.ts';
import {
  type PlaybackController,
  type PlaybackSnapshot,
  type PlaybackStatus,
} from '../engine/playback.ts';
import { Icon } from './Icon.tsx';

const number = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact' });

const labels = {
  idle: 'Ready',
  running: 'Running',
  paused: 'Paused',
  stopped: 'Stopped',
  completed: 'Completed',
  error: 'Error',
} satisfies Record<PlaybackStatus, string>;

const legend = [
  ['default', 'Unsorted'],
  ['compare', 'Comparing'],
  ['swap', 'Swapping'],
  ['write', 'Writing'],
  ['pivot', 'Pivot'],
  ['inspect', 'Reading'],
  ['range', 'Active range'],
  ['sorted', 'Sorted'],
] as const;

type Axis = { min: number; max: number; ticks: number[] };

export function makeAxis(values: readonly number[]): Axis {
  const minValue = Math.min(0, ...values);
  const maxValue = Math.max(0, ...values);
  const extent = maxValue - minValue || 4;
  const power = 10 ** Math.floor(Math.log10(extent / 4));
  const step =
    ([1, 2, 2.5, 5, 10].find((unit) => unit * power >= extent / 4) ?? 10) *
    power;
  const interval = Math.max(1, Math.round(step));
  const min = Math.floor(minValue / interval) * interval;
  const max =
    minValue === 0 && maxValue === 0
      ? 4
      : Math.ceil(maxValue / interval) * interval;
  const ticks = Array.from(
    { length: (max - min) / interval + 1 },
    (_, i) => min + i * interval,
  );
  return { min, max, ticks };
}

function describe(event?: SortEvent): string {
  switch (event?.type) {
    case 'compare':
      return `Compare ${event.left.value} and ${event.right.value}`;
    case 'swap':
      return `Swap positions ${event.first + 1} and ${event.second + 1}`;
    case 'write':
      return `Write ${event.value} at position ${event.index + 1}`;
    case 'inspect':
      return event.detail;
    case 'range':
      return `Work on positions ${event.range[0] + 1}–${event.range[1] + 1}`;
    case 'pivot':
      return `Choose the pivot at position ${event.index + 1}`;
    case 'sorted':
      return event.range[0] === event.range[1]
        ? `Settle position ${event.range[0] + 1}`
        : `Settle positions ${event.range[0] + 1}–${event.range[1] + 1}`;
    case 'complete':
      return 'All values are sorted';
    default:
      return 'Play the run or step through one event at a time.';
  }
}

function highlight(
  index: number,
  sorted: boolean,
  pivot?: number,
  event?: SortEvent,
) {
  if (pivot === index) return 'pivot';
  switch (event?.type) {
    case 'compare':
      if (event.left.index === index || event.right.index === index)
        return 'compare';
      break;
    case 'swap':
      if (event.first === index || event.second === index) return 'swap';
      break;
    case 'write':
      if (event.index === index) return 'write';
      break;
    case 'inspect':
      if (event.index === index) return 'inspect';
      break;
  }
  return sorted ? 'sorted' : 'default';
}

const Bar = memo(function Bar({
  value,
  scale,
  index,
  state,
  showNumber,
}: {
  value: number;
  scale: number;
  index: number;
  state: ReturnType<typeof highlight>;
  showNumber: boolean;
}) {
  return (
    <div
      className={`bar-slot ${value < 0 ? 'negative' : value === 0 ? 'zero' : 'positive'}`}
      data-state={state}
      style={
        {
          '--magnitude': scale,
          '--settle-delay': `${Math.min(index * 9, 140)}ms`,
        } as CSSProperties
      }
    >
      <div className="bar-fill" />
      {showNumber && <span className="bar-number">{value}</span>}
    </div>
  );
});

const Plot = memo(function Plot({
  values,
  sorted,
  range,
  pivot,
  event,
  complete,
  axis,
  smooth,
}: {
  complete: boolean;
  axis: Axis;
  smooth: boolean;
} & Pick<PlaybackSnapshot, 'values' | 'sorted' | 'range' | 'pivot' | 'event'>) {
  const span = axis.max - axis.min;
  const count = values.length;
  return (
    <div
      className={`plot-viewport${smooth ? ' animate-bars' : ''}${complete ? ' is-complete' : ''}`}
      aria-hidden="true"
    >
      <div
        className="plot-surface"
        style={
          {
            '--zero': `${(-axis.min / span) * 100}%`,
            '--columns': count || 1,
          } as CSSProperties
        }
      >
        {axis.ticks.map((tick) => (
          <div
            key={tick}
            className={`chart-tick${tick === 0 ? ' zero-tick' : ''}`}
            style={{ bottom: `${((tick - axis.min) / span) * 100}%` }}
          >
            <span>{compact.format(tick)}</span>
          </div>
        ))}
        {range && (
          <div
            className="range-fill"
            style={{
              left: `${(range[0] / count) * 100}%`,
              right: `${((count - range[1] - 1) / count) * 100}%`,
            }}
          />
        )}
        <div
          className="plot-bars"
          data-labels={count <= 10 ? 'all' : count <= 27 ? 'wide' : 'hidden'}
        >
          {values.map((value, i) => (
            <Bar
              key={i}
              value={value}
              scale={Math.abs(value) / span}
              index={i}
              state={highlight(i, sorted[i], pivot, event)}
              showNumber={count <= 27}
            />
          ))}
        </div>
      </div>
    </div>
  );
});

type Props = {
  controller: PlaybackController;
  axis: Axis;
  preset: Preset;
  smooth: boolean;
  blocked?: string;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onReset: () => void;
  onStep: () => void;
};

const primaryLabel = {
  idle: 'Play',
  running: 'Pause',
  paused: 'Resume',
  stopped: 'Play again',
  completed: 'Replay',
  error: 'Try again',
} satisfies Record<PlaybackStatus, string>;

export function Visualization({
  controller,
  axis,
  preset,
  smooth,
  blocked,
  onPlay,
  onPause,
  onStop,
  onReset,
  onStep,
}: Props) {
  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const [showValues, setShowValues] = useState(false);
  const { status, values } = snapshot;
  const running = status === 'running';
  const active = running || status === 'paused';
  const error = blocked ?? snapshot.error;
  const eventLabel =
    status === 'stopped'
      ? 'Run stopped. Play again to start from the original values.'
      : describe(snapshot.event);
  return (
    <section
      className="panel visualization"
      aria-labelledby="visualization-title"
    >
      <div className="visualization-header">
        <div className="card-heading">
          <span className="heading-icon">
            <Icon name="chart" />
          </span>
          <div>
            <h2 id="visualization-title">Visualization</h2>
            <p>
              {values.length} {values.length === 1 ? 'value' : 'values'}{' '}
              <span aria-hidden="true">·</span> {PRESETS[preset]}
            </p>
          </div>
        </div>
        <span className={`playback-status status-${status}`} role="status">
          {status === 'completed' ? (
            <Icon name="check" size={14} />
          ) : (
            <span className="status-dot" />
          )}
          {labels[status]}
        </span>
      </div>
      <Plot
        values={values}
        sorted={snapshot.sorted}
        range={status === 'stopped' ? undefined : snapshot.range}
        pivot={snapshot.pivot}
        event={snapshot.event}
        complete={status === 'completed'}
        axis={axis}
        smooth={smooth}
      />
      <ul className="legend" aria-label="Bar state legend">
        {legend.map(([state, label]) => (
          <li key={state}>
            <span className={`legend-key key-${state}`} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
      <div className="playback-strip">
        <div
          className="playback-buttons"
          role="group"
          aria-label="Playback controls"
        >
          <button
            type="button"
            className="button primary-button"
            onClick={running ? onPause : onPlay}
            disabled={Boolean(blocked)}
          >
            <Icon name={running ? 'pause' : 'play'} />
            {primaryLabel[status]}
          </button>
          <button
            type="button"
            className="button playback-button"
            onClick={onStep}
            disabled={running || Boolean(blocked)}
          >
            <Icon name="step" />
            Step
          </button>
          <button
            type="button"
            className="button playback-button"
            onClick={onStop}
            disabled={!active}
          >
            <Icon name="stop" />
            Stop
          </button>
          <button
            type="button"
            className="button playback-button"
            onClick={onReset}
            disabled={status === 'idle'}
          >
            <Icon name="reset" />
            Reset
          </button>
        </div>
        <details
          className="values-details"
          onToggle={(event) => setShowValues(event.currentTarget.open)}
        >
          <summary>
            Array values
            <Icon name="chevron" size={14} />
          </summary>
          {showValues && <p className="current-values">{values.join(', ')}</p>}
        </details>
      </div>
      <p
        className={`event-detail${error ? ' form-error' : ''}`}
        aria-live={error || status === 'paused' ? 'polite' : 'off'}
      >
        {error ?? eventLabel}
      </p>
    </section>
  );
}

function formatElapsed(ms: number) {
  const elapsed = Math.floor(ms / 100);
  return `${Math.floor(elapsed / 600)}:${String(Math.floor(elapsed / 10) % 60).padStart(2, '0')}.${elapsed % 10}`;
}

export function LiveStatistics({
  controller,
}: {
  controller: PlaybackController;
}) {
  const { stats } = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const metrics = [
    [
      'Comparisons',
      number.format(stats.comparisons),
      'Key comparisons, including values held in a buffer',
    ],
    [
      'Swaps',
      number.format(stats.swaps),
      'Two different array positions exchanged',
    ],
    [
      'Writes',
      number.format(stats.writes),
      'Assignments to the displayed array, including two per swap',
    ],
    [
      'Operations',
      number.format(stats.operations),
      'Visualization events processed, excluding the completion signal',
    ],
    [
      'Elapsed',
      formatElapsed(stats.elapsedMs),
      'Active playback time excluding pauses',
    ],
  ];
  return (
    <section className="panel statistics" aria-labelledby="stats-title">
      <div className="card-heading">
        <span className="heading-icon">
          <Icon name="activity" />
        </span>
        <div>
          <h2 id="stats-title">Live statistics</h2>
          <p>Elapsed time measures playback.</p>
        </div>
      </div>
      <dl className="metrics">
        {metrics.map(([label, value, definition]) => (
          <div className="metric" key={label}>
            <dt title={definition}>{label}</dt>
            <dd aria-label={`${value}. ${definition}.`}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
