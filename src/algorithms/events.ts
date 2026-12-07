export type Range = readonly [start: number, end: number];
export type Operand = { value: number; index?: number };

export type SortEvent =
  | { type: 'compare'; line: string; left: Operand; right: Operand }
  | { type: 'swap'; line: string; first: number; second: number }
  | { type: 'write'; line: string; index: number; value: number }
  | { type: 'inspect'; line: string; index: number; detail: string }
  | { type: 'pivot'; line: string; index: number }
  | { type: 'range'; line: string; range: Range }
  | { type: 'sorted'; line: string; range: Range }
  | { type: 'complete' };

export type Sort = (working: number[]) => Generator<SortEvent, void>;

export function compareValues(
  left: Operand,
  right: Operand,
  line: string,
): SortEvent {
  return { type: 'compare', line, left, right };
}

export function compare(
  values: number[],
  first: number,
  second: number,
  line: string,
): SortEvent {
  return compareValues(
    { value: values[first], index: first },
    { value: values[second], index: second },
    line,
  );
}

export function* swap(
  values: number[],
  first: number,
  second: number,
  line: string,
): Generator<SortEvent, void> {
  if (first === second) return;
  const value = values[first];
  values[first] = values[second];
  values[second] = value;
  yield { type: 'swap', line, first, second };
}

export function write(
  values: number[],
  index: number,
  value: number,
  line: string,
): SortEvent {
  values[index] = value;
  return { type: 'write', line, index, value };
}
