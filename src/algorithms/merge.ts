import {
  compare,
  compareValues,
  swap,
  write,
  type Sort,
  type SortEvent,
} from './events.ts';

type Run = { start: number; length: number };

function* gallop(
  values: number[],
  start: number,
  other: number,
  includeEqual: boolean,
): Generator<SortEvent, number> {
  function* precedes(index: number): Generator<SortEvent, boolean> {
    yield compareValues({ value: values[index] }, { value: other }, 'gallop');
    return includeEqual ? values[index] <= other : values[index] < other;
  }

  let low = start;
  let offset = 0;
  while (start + offset < values.length) {
    if (!(yield* precedes(start + offset))) break;
    low = start + offset + 1;
    offset = offset * 2 + 1;
  }
  let high = Math.min(start + offset, values.length);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (yield* precedes(mid)) low = mid + 1;
    else high = mid;
  }
  return low;
}

function* merge(
  values: number[],
  start: number,
  middle: number,
  end: number,
  useGallop = false,
) {
  yield { type: 'range', range: [start, end - 1], line: 'merge' } as const;
  const left = values.slice(start, middle);
  const right = values.slice(middle, end);
  let a = 0;
  let b = 0;
  let output = start;
  let streak = 0;

  while (a < left.length && b < right.length) {
    yield compareValues({ value: left[a] }, { value: right[b] }, 'merge');
    if (left[a] <= right[b]) {
      yield write(values, output++, left[a++], 'merge');
      streak = Math.max(0, streak) + 1;
    } else {
      yield write(values, output++, right[b++], 'merge');
      streak = Math.min(0, streak) - 1;
    }
    if (useGallop && a < left.length && b < right.length) {
      if (streak >= 7) {
        const limit = yield* gallop(left, a, right[b], true);
        while (a < limit) yield write(values, output++, left[a++], 'gallop');
        streak = 0;
      } else if (streak <= -7) {
        const limit = yield* gallop(right, b, left[a], false);
        while (b < limit) yield write(values, output++, right[b++], 'gallop');
        streak = 0;
      }
    }
  }
  while (a < left.length) yield write(values, output++, left[a++], 'merge');
  while (b < right.length) yield write(values, output++, right[b++], 'merge');
}

export const mergeSort: Sort = function* (values) {
  function* split(start: number, end: number): Generator<SortEvent, void> {
    if (end - start < 2) return;
    yield { type: 'range', range: [start, end - 1], line: 'split' };
    const middle = Math.floor((start + end) / 2);
    yield* split(start, middle);
    yield* split(middle, end);
    yield* merge(values, start, middle, end);
  }
  yield* split(0, values.length);
};

function minimumRun(length: number) {
  let remainder = 0;
  while (length >= 64) {
    remainder |= length & 1;
    length = Math.floor(length / 2);
  }
  return length + remainder;
}

function* detectRun(
  values: number[],
  start: number,
): Generator<SortEvent, number> {
  let end = start + 1;
  if (end === values.length) return end;
  yield compare(values, end, start, 'run');
  const descending = values[end] < values[start];
  end++;
  while (end < values.length) {
    yield compare(values, end, end - 1, 'run');
    if (values[end] < values[end - 1] !== descending) break;
    end++;
  }
  if (descending) {
    for (let a = start, b = end - 1; a < b; a++, b--)
      yield* swap(values, a, b, 'reverse');
  }
  return end;
}

function* extendRun(
  values: number[],
  start: number,
  sortedEnd: number,
  end: number,
) {
  for (let i = sortedEnd; i < end; i++) {
    const held = values[i];
    let low = start;
    let high = i;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      yield compare(values, middle, i, 'extend');
      if (values[middle] <= held) low = middle + 1;
      else high = middle;
    }
    for (let j = i; j > low; j--)
      yield write(values, j, values[j - 1], 'extend');
    if (low !== i) yield write(values, low, held, 'extend');
  }
}

export const timSort: Sort = function* (values) {
  const minimum = minimumRun(values.length);
  const runs: Run[] = [];

  function* mergeAt(index: number) {
    const left = runs[index];
    const right = runs[index + 1];
    yield* merge(
      values,
      left.start,
      right.start,
      right.start + right.length,
      true,
    );
    runs.splice(index, 2, {
      start: left.start,
      length: left.length + right.length,
    });
  }

  for (let start = 0; start < values.length;) {
    const naturalEnd = yield* detectRun(values, start);
    const end = Math.max(naturalEnd, Math.min(values.length, start + minimum));
    yield { type: 'range', range: [start, end - 1], line: 'extend' };
    yield* extendRun(values, start, naturalEnd, end);
    runs.push({ start, length: end - start });
    start = end;

    // Keep the stack balanced, including the run immediately below the top three.
    while (runs.length > 1) {
      let i = runs.length - 2;
      const topViolation =
        i > 0 && runs[i - 1].length <= runs[i].length + runs[i + 1].length;
      const lowerViolation =
        i > 1 && runs[i - 2].length <= runs[i - 1].length + runs[i].length;
      if (topViolation || lowerViolation) {
        if (runs[i - 1].length < runs[i + 1].length) i--;
      } else if (runs[i].length > runs[i + 1].length) {
        break;
      }
      yield* mergeAt(i);
    }
  }

  while (runs.length > 1) {
    let i = runs.length - 2;
    if (i > 0 && runs[i - 1].length < runs[i + 1].length) i--;
    yield* mergeAt(i);
  }
};
