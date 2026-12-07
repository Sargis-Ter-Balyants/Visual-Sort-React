import { createSort, type AlgorithmId } from '../algorithms/registry.ts';
import type { Range, SortEvent } from '../algorithms/events.ts';

export type PlaybackStatus =
  'idle' | 'running' | 'paused' | 'stopped' | 'completed' | 'error';

export const SPEEDS = [
  2, 5, 12, 30, 90, 300, 1200, 6000, 24000, 60000,
] as const;
export const DEFAULT_SPEED = 3;

export type Statistics = {
  comparisons: number;
  swaps: number;
  writes: number;
  operations: number;
  elapsedMs: number;
};

export type PlaybackSnapshot = {
  status: PlaybackStatus;
  values: readonly number[];
  sorted: readonly boolean[];
  range?: Range;
  pivot?: number;
  event?: SortEvent;
  error?: string;
  stats: Readonly<Statistics>;
};

export type FrameScheduler = {
  now(): number;
  request(callback: (time: number) => void): number;
  cancel(id: number): void;
};

const browserScheduler: FrameScheduler = {
  now: () => performance.now(),
  request: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
};

const blankStats = (): Statistics => ({
  comparisons: 0,
  swaps: 0,
  writes: 0,
  operations: 0,
  elapsedMs: 0,
});

const MAX_EVENTS_PER_FRAME = 1200;
const FRAME_WORK_MS = 5;
const MAX_CREDIT_MS = 100;

export class PlaybackController {
  private readonly scheduler: FrameScheduler;
  private readonly onTone?: (value: number) => void;
  private listeners = new Set<() => void>();
  private source: number[] = [];
  private values: number[] = [];
  private sorted: boolean[] = [];
  private algorithm: AlgorithmId = 'bubble';
  private status: PlaybackStatus = 'idle';
  private snapshot!: PlaybackSnapshot;
  private stats = blankStats();
  private range?: Range;
  private pivot?: number;
  private event?: SortEvent;
  private error?: string;
  private valuesChanged = true;
  private sortedChanged = true;
  private iterator?: Generator<SortEvent, void>;
  private frame: number | null = null;
  private generation = 0;
  private rate: number = SPEEDS[DEFAULT_SPEED];
  private credit = 0;
  private lastTick = 0;
  private startedAt = 0;
  private elapsed = 0;

  constructor(
    source: readonly number[],
    algorithm: AlgorithmId,
    scheduler = browserScheduler,
    onTone?: (value: number) => void,
  ) {
    this.scheduler = scheduler;
    this.onTone = onTone;
    this.load(source, algorithm);
  }

  getSnapshot = (): PlaybackSnapshot => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  load(source: readonly number[], algorithm: AlgorithmId) {
    this.source = [...source];
    this.algorithm = algorithm;
    this.reset();
  }

  reset = () => {
    this.releaseRun();
    this.restore();
    this.status = 'idle';
    this.publish();
  };

  play = () => {
    if (this.status === 'running') return;
    if (this.status !== 'paused') this.begin();
    this.status = 'running';
    this.startedAt = this.scheduler.now();
    this.lastTick = this.startedAt;
    const generation = this.generation;
    this.publish(this.startedAt);
    if (this.status === 'running' && generation === this.generation)
      this.requestFrame();
  };

  pause = () => {
    if (this.status !== 'running') return;
    this.elapsed += this.scheduler.now() - this.startedAt;
    this.status = 'paused';
    this.invalidateFrame();
    this.publish();
  };

  stop = () => {
    if (this.status !== 'running' && this.status !== 'paused') return;
    if (this.status === 'running')
      this.elapsed += this.scheduler.now() - this.startedAt;
    this.status = 'stopped';
    this.releaseRun();
    this.publish();
  };

  step = () => {
    if (this.status === 'running') return;
    if (this.status !== 'paused') this.begin();
    this.status = 'paused';
    const tone = this.consume(this.scheduler.now());
    this.publish();
    if (tone !== undefined) this.onTone?.(tone);
  };

  setSpeed(rate: number) {
    if (!Number.isFinite(rate) || rate <= 0) return;
    if (this.status === 'running') this.accrue(this.scheduler.now());
    // Keep the fractional contribution toward the next event and discard old-rate backlog.
    this.credit %= 1;
    this.rate = rate;
  }

  dispose = () => {
    this.releaseRun();
  };

  private restore() {
    this.values = [...this.source];
    this.sorted = this.source.map(() => false);
    this.valuesChanged = this.sortedChanged = true;
    this.stats = blankStats();
    this.range = this.pivot = this.event = this.error = undefined;
    this.elapsed = this.credit = 0;
  }

  private begin() {
    this.releaseRun();
    this.restore();
    this.iterator = createSort(this.algorithm, this.source);
  }

  private publish(time = this.scheduler.now()) {
    this.stats.elapsedMs =
      this.elapsed + (this.status === 'running' ? time - this.startedAt : 0);
    this.snapshot = {
      status: this.status,
      values: this.valuesChanged ? [...this.values] : this.snapshot.values,
      sorted: this.sortedChanged ? [...this.sorted] : this.snapshot.sorted,
      range: this.range,
      pivot: this.pivot,
      event: this.event,
      error: this.error,
      stats: { ...this.stats },
    };
    this.valuesChanged = this.sortedChanged = false;
    this.listeners.forEach((listener) => listener());
  }

  private invalidateFrame() {
    this.generation++;
    if (this.frame !== null) this.scheduler.cancel(this.frame);
    this.frame = null;
  }

  private releaseRun() {
    this.invalidateFrame();
    this.iterator?.return();
    this.iterator = undefined;
  }

  private finish(status: 'completed' | 'error', time: number) {
    if (this.status === 'running') this.elapsed += time - this.startedAt;
    this.status = status;
    this.range = this.pivot = undefined;
    this.releaseRun();
  }

  private consume(time: number): number | undefined {
    try {
      const next = this.iterator?.next();
      if (!next || next.done)
        throw new Error('The algorithm ended before emitting completion.');
      const event = next.value;
      this.event = event;
      if (event.type === 'complete') {
        this.sorted.fill(true);
        this.sortedChanged = true;
        this.finish('completed', time);
        return;
      }
      this.stats.operations++;
      return this.apply(event);
    } catch (error) {
      this.error =
        error instanceof Error ? error.message : 'Playback could not continue.';
      this.finish('error', time);
    }
  }

  private apply(
    event: Exclude<SortEvent, { type: 'complete' }>,
  ): number | undefined {
    switch (event.type) {
      case 'compare':
        this.stats.comparisons++;
        return event.left.value;
      case 'swap': {
        const { first, second } = event;
        const value = this.values[first];
        this.values[first] = this.values[second];
        this.values[second] = value;
        this.valuesChanged = true;
        this.stats.swaps++;
        this.stats.writes += 2;
        if (this.pivot === first) this.pivot = second;
        else if (this.pivot === second) this.pivot = first;
        return value;
      }
      case 'write':
        this.values[event.index] = event.value;
        this.valuesChanged = true;
        this.stats.writes++;
        return event.value;
      case 'inspect':
        return this.values[event.index];
      case 'pivot':
        this.pivot = event.index;
        break;
      case 'range':
        this.range = event.range;
        break;
      case 'sorted':
        this.sorted.fill(true, event.range[0], event.range[1] + 1);
        this.sortedChanged = true;
        this.pivot = undefined;
        break;
    }
  }

  private accrue(time: number) {
    const delta = Math.max(0, Math.min(MAX_CREDIT_MS, time - this.lastTick));
    this.credit = Math.min(
      this.credit + (delta * this.rate) / 1000,
      MAX_EVENTS_PER_FRAME,
    );
    this.lastTick = time;
  }

  private requestFrame() {
    const generation = this.generation;
    this.frame = this.scheduler.request(() => {
      if (generation !== this.generation || this.status !== 'running') return;
      this.frame = null;
      const started = this.scheduler.now();
      this.accrue(started);
      let tone: number | undefined;
      let processed = false;

      while (this.credit >= 1 && this.status === 'running') {
        this.credit--;
        tone = this.consume(this.scheduler.now()) ?? tone;
        processed = true;
        if (this.scheduler.now() - started >= FRAME_WORK_MS) break;
      }

      const now = this.scheduler.now();
      if (
        processed ||
        now - this.startedAt + this.elapsed - this.stats.elapsedMs >= 100
      ) {
        this.publish(now);
      }
      if (this.status === 'running' && generation === this.generation) {
        if (tone !== undefined) this.onTone?.(tone);
        this.requestFrame();
      }
    });
  }
}
