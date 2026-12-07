import {
  compare,
  compareValues,
  write,
  type Sort,
  type SortEvent,
} from './events.ts';

function* extremes(
  values: number[],
  trackMin: boolean,
): Generator<SortEvent, [number, number]> {
  let min = 0;
  let max = 0;
  for (let i = 1; i < values.length; i++) {
    if (trackMin) {
      yield compare(values, i, min, 'bounds');
      if (values[i] < values[min]) min = i;
    }
    yield compare(values, i, max, 'bounds');
    if (values[i] > values[max]) max = i;
  }
  return [values[min], values[max]];
}

function* distribute(
  values: number[],
  bins: number,
  key: (value: number) => number,
) {
  const counts = new Uint32Array(bins);
  const output = new Array<number>(values.length);
  for (let i = 0; i < values.length; i++) {
    const bin = key(values[i]);
    counts[bin]++;
    yield {
      type: 'inspect',
      index: i,
      line: 'count',
      detail: `Tally bin ${bin} for ${values[i]}`,
    } as const;
  }
  for (let i = 1; i < counts.length; i++) counts[i] += counts[i - 1];
  for (let i = values.length - 1; i >= 0; i--) {
    const bin = key(values[i]);
    const target = --counts[bin];
    output[target] = values[i];
    yield {
      type: 'inspect',
      index: i,
      line: 'place',
      detail: `Stage ${values[i]} at output position ${target + 1}`,
    } as const;
  }
  for (let i = 0; i < values.length; i++)
    yield write(values, i, output[i], 'copy');
}

export const countingSort: Sort = function* (values) {
  if (values.length < 2) return;
  const [min, max] = yield* extremes(values, true);
  yield* distribute(values, max - min + 1, (value) => value - min);
};

export const radixSort: Sort = function* (values) {
  if (values.length < 2) return;
  const [, max] = yield* extremes(values, false);
  for (let place = 1; place <= max; place *= 10) {
    yield { type: 'range', range: [0, values.length - 1], line: 'digit' };
    yield* distribute(values, 10, (value) => Math.floor(value / place) % 10);
  }
};

export const bucketSort: Sort = function* (values) {
  if (values.length < 2) return;
  const [min, max] = yield* extremes(values, true);
  if (min === max) return;
  const buckets = Array.from({ length: values.length }, () => [] as number[]);
  for (let i = 0; i < values.length; i++) {
    const bin = Math.floor(
      ((values[i] - min) / (max - min + 1)) * buckets.length,
    );
    buckets[bin].push(values[i]);
    yield {
      type: 'inspect',
      index: i,
      line: 'distribute',
      detail: `Put ${values[i]} in bucket ${bin + 1}`,
    };
  }
  let index = 0;
  for (const bucket of buckets) {
    for (let i = 1; i < bucket.length; i++) {
      const held = bucket[i];
      let j = i;
      while (j > 0) {
        yield compareValues({ value: bucket[j - 1] }, { value: held }, 'sort');
        if (bucket[j - 1] <= held) break;
        bucket[j] = bucket[j - 1];
        j--;
      }
      bucket[j] = held;
    }
    for (const value of bucket) yield write(values, index++, value, 'copy');
  }
};
