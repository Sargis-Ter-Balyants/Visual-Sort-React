import { compare, compareValues, swap, type Sort } from './events.ts';

export const bubbleSort: Sort = function* (values) {
  for (let end = values.length - 1; end > 0; end--) {
    yield { type: 'range', range: [0, end], line: 'pass' };
    let changed = false;
    for (let i = 0; i < end; i++) {
      yield compare(values, i, i + 1, 'compare');
      if (values[i] > values[i + 1]) {
        yield* swap(values, i, i + 1, 'swap');
        changed = true;
      }
    }
    yield { type: 'sorted', range: [end, end], line: 'settle' };
    if (!changed) break;
  }
};

export const selectionSort: Sort = function* (values) {
  for (let start = 0; start < values.length - 1; start++) {
    yield { type: 'range', range: [start, values.length - 1], line: 'pass' };
    let min = start;
    for (let i = start + 1; i < values.length; i++) {
      yield compare(values, i, min, 'scan');
      if (values[i] < values[min]) min = i;
    }
    yield* swap(values, start, min, 'swap');
    yield { type: 'sorted', range: [start, start], line: 'settle' };
  }
};

export const gnomeSort: Sort = function* (values) {
  let i = 1;
  while (i < values.length) {
    yield compare(values, i - 1, i, 'walk');
    if (values[i - 1] <= values[i]) {
      i++;
    } else {
      yield* swap(values, i - 1, i, 'back');
      i = Math.max(1, i - 1);
    }
  }
};

export const combSort: Sort = function* (values) {
  let gap = values.length;
  let changed = true;
  while (gap > 1 || changed) {
    gap = Math.max(1, Math.floor(gap / 1.3));
    changed = false;
    for (let i = 0; i + gap < values.length; i++) {
      yield compare(values, i, i + gap, 'compare');
      if (values[i] > values[i + gap]) {
        yield* swap(values, i, i + gap, 'swap');
        changed = true;
      }
    }
  }
};

export const pancakeSort: Sort = function* (values) {
  function* flip(end: number, line: string) {
    if (end === 0) return;
    yield { type: 'range', range: [0, end], line } as const;
    for (let start = 0; start < end; start++, end--) {
      yield* swap(values, start, end, line);
    }
  }

  for (let end = values.length - 1; end > 0; end--) {
    let largest = 0;
    yield { type: 'range', range: [0, end], line: 'scan' };
    for (let i = 1; i <= end; i++) {
      yield compare(values, i, largest, 'scan');
      if (values[i] > values[largest]) largest = i;
    }
    if (largest !== end) {
      yield* flip(largest, 'front');
      yield* flip(end, 'place');
    }
    yield { type: 'sorted', range: [end, end], line: 'settle' };
  }
};

export const quickSort: Sort = function* (values) {
  function* partitionAll(
    start: number,
    end: number,
  ): Generator<import('./events.ts').SortEvent, void> {
    while (start < end) {
      yield { type: 'range', range: [start, end], line: 'range' };
      const selected = Math.floor((start + end) / 2);
      yield { type: 'pivot', index: selected, line: 'pivot' };
      yield* swap(values, selected, end, 'pivot');
      const pivot = values[end];
      let lower = start;
      let upper = end - 1;
      let i = start;

      while (i <= upper) {
        const value = values[i];
        yield compareValues(
          { value, index: i },
          { value: pivot, index: end },
          'partition',
        );
        if (value < pivot) {
          yield* swap(values, i++, lower++, 'partition');
        } else if (value > pivot) {
          yield* swap(values, i, upper--, 'partition');
        } else {
          i++;
        }
      }

      yield* swap(values, upper + 1, end, 'settle');
      yield { type: 'sorted', range: [lower, upper + 1], line: 'settle' };
      // Recurse on the smaller partition and loop over the larger one.
      if (lower - start < end - upper - 1) {
        yield* partitionAll(start, lower - 1);
        start = upper + 2;
      } else {
        yield* partitionAll(upper + 2, end);
        end = lower - 1;
      }
    }
    if (start === end)
      yield { type: 'sorted', range: [start, end], line: 'settle' };
  }
  yield* partitionAll(0, values.length - 1);
};

export const heapSort: Sort = function* (values) {
  function* siftDown(root: number, size: number, line: string) {
    while (root * 2 + 1 < size) {
      let child = root * 2 + 1;
      if (child + 1 < size) {
        yield compare(values, child, child + 1, line);
        if (values[child + 1] > values[child]) child++;
      }
      yield compare(values, root, child, line);
      if (values[root] >= values[child]) break;
      yield* swap(values, root, child, line);
      root = child;
    }
  }

  for (let root = Math.floor(values.length / 2) - 1; root >= 0; root--) {
    yield* siftDown(root, values.length, 'heapify');
  }
  for (let end = values.length - 1; end > 0; end--) {
    yield { type: 'range', range: [0, end], line: 'extract' };
    yield* swap(values, 0, end, 'extract');
    yield { type: 'sorted', range: [end, end], line: 'settle' };
    yield* siftDown(0, end, 'repair');
  }
};
