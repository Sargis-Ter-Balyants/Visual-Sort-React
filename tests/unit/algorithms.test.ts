import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALGORITHM_IDS,
  createSort,
  getAlgorithm,
  type AlgorithmId,
} from '../../src/algorithms/registry.ts';
import { generateDataset, MAX_SIZE, parseValues } from '../../src/datasets.ts';

function replay(id: AlgorithmId, input: readonly number[]) {
  const values = [...input];
  const finalPositions = new Set<number>();
  const lines = getAlgorithm(id).pseudocode;
  let completed = false;
  let count = 0;
  const seenLines = new Set<string>();

  for (const event of createSort(id, input)) {
    assert(!completed, 'Completion must be the last event');
    assert(
      ++count < 250_000,
      'Unexpected event count or nonterminating algorithm',
    );
    if (event.type !== 'complete') {
      assert(
        Object.hasOwn(lines, event.line),
        `Missing pseudocode for ${event.line}`,
      );
      seenLines.add(event.line);
    }
    switch (event.type) {
      case 'swap':
        assert.notEqual(event.first, event.second);
        assert(
          !finalPositions.has(event.first) && !finalPositions.has(event.second),
        );
        [values[event.first], values[event.second]] = [
          values[event.second],
          values[event.first],
        ];
        break;
      case 'write':
        assert(event.index >= 0 && event.index < input.length);
        assert(!finalPositions.has(event.index));
        values[event.index] = event.value;
        break;
      case 'compare':
        for (const operand of [event.left, event.right]) {
          if (operand.index !== undefined)
            assert.equal(values[operand.index], operand.value);
          assert(Number.isFinite(operand.value));
        }
        break;
      case 'pivot':
      case 'inspect':
        assert(event.index >= 0 && event.index < input.length);
        break;
      case 'sorted':
        for (let i = event.range[0]; i <= event.range[1]; i++)
          finalPositions.add(i);
        break;
      case 'range':
        assert(event.range[0] >= 0 && event.range[1] < input.length);
        assert(event.range[0] <= event.range[1]);
        break;
      case 'complete':
        completed = true;
        break;
    }
  }
  assert(completed);
  return { values, seenLines };
}

for (const id of ALGORITHM_IDS) {
  test(`${getAlgorithm(id).label} replays a deterministic, value-preserving sort`, () => {
    const fixtures = [
      [],
      [7],
      [0],
      [0, 0, 0],
      [6, 6, 6],
      [2, 1],
      [2, 1, 2, 0, 2, 1],
      [9999, 1, 10, 0, 100, 1000, 10],
      [1, 2, 3, 4, 5],
      [5, 4, 3, 2, 1],
      Array.from({ length: MAX_SIZE }, (_, i) => MAX_SIZE - i),
      generateDataset('random', MAX_SIZE, 'algorithm-tests').values,
    ];
    if (id !== 'radix')
      fixtures.push([-9999, -1, 5, 0, -1, 9999], [-1, -2, -3, -4]);
    for (let i = 1; i < 32; i++) {
      const values = generateDataset(
        i % 2 ? 'random' : 'unique',
        (i * 13) % 137,
        String(i),
      ).values;
      fixtures.push(
        id === 'radix' ? values : values.map((value) => value - 55),
      );
    }

    for (const fixture of fixtures) {
      const frozen = Object.freeze([...fixture]);
      assert.deepEqual(
        replay(id, frozen).values,
        [...fixture].sort((a, b) => a - b),
      );
    }
    const small = [4, 3, 4, 1, 2, 2];
    assert.deepEqual([...createSort(id, small)], [...createSort(id, small)]);
  });
}

test('Tim Sort detects runs, reverses descending runs, and gallops when merging', () => {
  const runs = Array.from({ length: 128 }, (_, i) =>
    i < 64 ? i + 100 : i - 64,
  );
  const { values, seenLines } = replay('tim', runs);
  assert.deepEqual(
    values,
    [...runs].sort((a, b) => a - b),
  );
  assert(seenLines.has('merge'));
  assert(seenLines.has('gallop'));
  assert(replay('tim', [5, 4, 3, 2, 1]).seenLines.has('reverse'));
});

test('validates input limits and algorithm requirements', () => {
  assert.throws(() => [...createSort('radix', [-1, 2])], /non-negative/);
  for (const id of ALGORITHM_IDS) {
    for (const invalid of [
      [10000],
      [Infinity],
      [0.5],
      Array(MAX_SIZE + 1).fill(0),
    ]) {
      assert.throws(() => [...createSort(id, invalid)]);
    }
  }
  assert.deepEqual(parseValues(' -4, 0  6\n+89 '), { values: [-4, 0, 6, 89] });
  for (const invalid of ['', '1e3', '1,,2', '1.2', '5,', '10000'])
    assert('error' in parseValues(invalid));
});

test('dataset presets keep size and reproduce the same values from a seed', () => {
  for (const preset of [
    'random',
    'nearly',
    'reverse',
    'sorted',
    'unique',
  ] as const) {
    const { values } = generateDataset(preset, 400, 'fixture');
    assert.equal(values.length, 400);
    assert.deepEqual(values, generateDataset(preset, 400, 'fixture').values);
    if (preset === 'sorted')
      assert(values.every((value, i) => i === 0 || value >= values[i - 1]));
    if (preset === 'reverse')
      assert(values.every((value, i) => i === 0 || value <= values[i - 1]));
    if (preset === 'unique') assert(new Set(values).size <= 5);
  }
  assert.notDeepEqual(
    generateDataset('random', 30, 'first'),
    generateDataset('random', 30, 'second'),
  );
});
