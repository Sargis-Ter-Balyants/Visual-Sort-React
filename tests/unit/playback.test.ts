import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PlaybackController,
  type FrameScheduler,
} from '../../src/engine/playback.ts';

class TestFrames implements FrameScheduler {
  time = 0;
  next = 0;
  callbacks = new Map<number, (time: number) => void>();
  ignoreCancel = false;

  now = () => this.time;
  request = (callback: (time: number) => void) => {
    this.callbacks.set(++this.next, callback);
    return this.next;
  };
  cancel = (id: number) => {
    if (!this.ignoreCancel) this.callbacks.delete(id);
  };
  advance(ms: number) {
    this.time += ms;
    const current = [...this.callbacks.values()];
    this.callbacks.clear();
    current.forEach((callback) => callback(this.time));
  }
}

function runToEnd(controller: PlaybackController, frames: TestFrames) {
  for (let i = 0; i < 100 && controller.getSnapshot().status === 'running'; i++)
    frames.advance(16);
  assert.equal(controller.getSnapshot().status, 'completed');
  return controller.getSnapshot();
}

test('start, complete, replay, and count known Bubble Sort operations', () => {
  const frames = new TestFrames();
  const controller = new PlaybackController([3, 1, 2], 'bubble', frames);
  controller.setSpeed(60000);
  controller.play();
  controller.play();
  assert.equal(frames.callbacks.size, 1);
  const end = runToEnd(controller, frames);
  assert.deepEqual(end.values, [1, 2, 3]);
  assert.deepEqual(end.sorted, [true, true, true]);
  assert.deepEqual(end.stats, {
    comparisons: 3,
    swaps: 2,
    writes: 4,
    operations: 9,
    elapsedMs: 16,
  });
  assert.equal(frames.callbacks.size, 0);
  controller.play();
  assert.deepEqual(controller.getSnapshot().values, [3, 1, 2]);
  runToEnd(controller, frames);
});

test('pause and resume preserve the stream and count only active playback time', () => {
  const frames = new TestFrames();
  const controller = new PlaybackController([4, 3, 2, 1], 'bubble', frames);
  controller.setSpeed(10);
  controller.play();
  frames.advance(100);
  controller.pause();
  const paused = controller.getSnapshot();
  assert.equal(paused.status, 'paused');
  assert.equal(paused.stats.operations, 1);
  frames.advance(2500);
  assert.equal(controller.getSnapshot(), paused);
  controller.play();
  frames.advance(100);
  assert.equal(controller.getSnapshot().stats.operations, 2);
  assert.equal(controller.getSnapshot().stats.elapsedMs, 200);
  controller.setSpeed(60000);
  runToEnd(controller, frames);
});

test('stepping applies one event, snapshots retain their previous values, and reset restores source', () => {
  const controller = new PlaybackController(
    [3, 1, 2],
    'insertion',
    new TestFrames(),
  );
  controller.step();
  const compared = controller.getSnapshot();
  assert.equal(compared.status, 'paused');
  assert.equal(compared.stats.operations, 1);
  assert.equal(compared.stats.comparisons, 1);
  controller.step();
  assert.deepEqual(controller.getSnapshot().values, [3, 3, 2]);
  assert.deepEqual(compared.values, [3, 1, 2]);
  for (let i = 0; i < 6; i++) controller.step();
  assert.equal(controller.getSnapshot().status, 'completed');
  assert.deepEqual(controller.getSnapshot().stats, {
    comparisons: 3,
    swaps: 0,
    writes: 4,
    operations: 7,
    elapsedMs: 0,
  });
  controller.reset();
  assert.equal(controller.getSnapshot().status, 'idle');
  assert.deepEqual(controller.getSnapshot().values, [3, 1, 2]);
  assert.equal(controller.getSnapshot().stats.operations, 0);
});

test('stopped frames cannot consume from a replacement run even when cancellation cannot remove them', () => {
  const frames = new TestFrames();
  frames.ignoreCancel = true;
  const controller = new PlaybackController([8, 0, 9], 'cycle', frames);
  controller.play();
  controller.pause();
  controller.play();
  controller.stop();
  assert.equal(controller.getSnapshot().status, 'stopped');
  controller.load([3, 1, 1], 'counting');
  assert.equal(controller.getSnapshot().status, 'idle');
  controller.setSpeed(60000);
  controller.play();
  runToEnd(controller, frames);
  assert.deepEqual(controller.getSnapshot().values, [1, 1, 3]);
  assert.deepEqual(controller.getSnapshot().stats, {
    comparisons: 4,
    swaps: 0,
    writes: 3,
    operations: 13,
    elapsedMs: 16,
  });
  controller.play();
  controller.dispose();
  const last = controller.getSnapshot();
  frames.advance(20);
  assert.equal(controller.getSnapshot(), last);
});

test('reset and reentrant playback transitions leave one scheduler callback', () => {
  const frames = new TestFrames();
  const controller = new PlaybackController([3, 2, 1], 'quick', frames);
  const unsubscribe = controller.subscribe(() => {
    unsubscribe();
    controller.reset();
    controller.play();
  });
  controller.play();
  assert.equal(frames.callbacks.size, 1);
  controller.reset();
  assert.equal(frames.callbacks.size, 0);
});

test('reports constraint errors without scheduling another callback and recovers after load', () => {
  const frames = new TestFrames();
  const controller = new PlaybackController([-1], 'radix', frames);
  controller.step();
  assert.equal(controller.getSnapshot().status, 'error');
  assert.match(controller.getSnapshot().error ?? '', /non-negative/);
  assert.equal(frames.callbacks.size, 0);
  controller.load([], 'radix');
  controller.step();
  assert.equal(controller.getSnapshot().status, 'completed');
});
