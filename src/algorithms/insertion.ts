import { compareValues, write, type Sort, type SortEvent } from './events.ts';

function* gappedInsertion(
  values: number[],
  gap: number,
): Generator<SortEvent, void> {
  for (let i = gap; i < values.length; i++) {
    const held = values[i];
    let j = i;
    while (j >= gap) {
      const previous = values[j - gap];
      const operand = j === i ? { value: held, index: i } : { value: held };
      yield compareValues(
        { value: previous, index: j - gap },
        operand,
        'compare',
      );
      if (previous <= held) break;
      yield write(values, j, previous, 'shift');
      j -= gap;
    }
    if (j !== i) yield write(values, j, held, 'insert');
  }
}

export const insertionSort: Sort = function* (values) {
  yield* gappedInsertion(values, 1);
};

export const shellSort: Sort = function* (values) {
  for (
    let gap = Math.floor(values.length / 2);
    gap > 0;
    gap = Math.floor(gap / 2)
  ) {
    yield { type: 'range', range: [0, values.length - 1], line: 'gap' };
    yield* gappedInsertion(values, gap);
  }
};

export const cycleSort: Sort = function* (values) {
  function* destination(
    start: number,
    held: number,
    fromStart: boolean,
  ): Generator<SortEvent, number> {
    let target = start;
    const operand = fromStart ? { value: held, index: start } : { value: held };
    for (let i = start + 1; i < values.length; i++) {
      yield compareValues({ value: values[i], index: i }, operand, 'rank');
      if (values[i] < held) target++;
    }
    if (target === start && fromStart) return target;
    while (target < values.length) {
      yield compareValues(
        { value: values[target], index: target },
        operand,
        'duplicates',
      );
      if (values[target] !== held) return target;
      target++;
    }
    throw new Error('Cycle Sort could not place a value.');
  }

  for (let start = 0; start < values.length - 1; start++) {
    yield { type: 'range', range: [start, values.length - 1], line: 'cycle' };
    let held = values[start];
    let target = yield* destination(start, held, true);
    if (target !== start) {
      while (true) {
        const displaced = values[target];
        yield write(values, target, held, 'place');
        if (target === start) break;
        held = displaced;
        target = yield* destination(start, held, false);
      }
    }
    yield { type: 'sorted', range: [start, start], line: 'settle' };
  }
};
