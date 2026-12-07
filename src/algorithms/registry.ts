import { validateValues } from '../datasets.ts';
import { bucketSort, countingSort, radixSort } from './distribution.ts';
import {
  bubbleSort,
  combSort,
  gnomeSort,
  heapSort,
  pancakeSort,
  quickSort,
  selectionSort,
} from './exchange.ts';
import { cycleSort, insertionSort, shellSort } from './insertion.ts';
import { mergeSort, timSort } from './merge.ts';
import type { Sort, SortEvent } from './events.ts';

type Algorithm = {
  label: string;
  family: string;
  sort: Sort;
  description: string;
  method: string;
  complexity: readonly [
    best: string,
    average: string,
    worst: string,
    space: string,
  ];
  costNote?: string;
  stable: boolean;
  inPlace: boolean;
  uses: string;
  pseudocode: Readonly<Record<string, string>>;
  input?: { message: string; accepts: (values: readonly number[]) => boolean };
};

export const ALGORITHMS = {
  bubble: {
    label: 'Bubble Sort',
    family: 'Exchange sort',
    sort: bubbleSort,
    description:
      'Repeatedly swap adjacent values that are out of order. Each pass moves the largest remaining value to the end.',
    method:
      'Scan neighboring pairs from left to right. Shrink the unsorted range after each pass and finish early if a pass makes no swaps.',
    complexity: ['O(n)', 'O(n²)', 'O(n²)', 'O(1)'],
    stable: true,
    inPlace: true,
    uses: 'Teaching adjacent comparisons, swaps, and early termination.',
    pseudocode: {
      pass: 'for end from n − 1 down to 1:',
      compare: '  compare each adjacent pair before end',
      swap: '  swap neighbors if left > right',
      settle: '  settle end; stop if no swaps occurred',
    },
  },
  merge: {
    label: 'Merge Sort',
    family: 'Divide and conquer',
    sort: mergeSort,
    description:
      'Split the array into halves, sort each half, then merge them back together.',
    method:
      'Recursively divide until each range has one value. Merge from temporary runs and take from the left run first when values tie.',
    complexity: ['O(n log n)', 'O(n log n)', 'O(n log n)', 'O(n)'],
    stable: true,
    inPlace: false,
    uses: 'Stable sorting and workflows that combine pre-sorted runs.',
    pseudocode: {
      split: 'split range into halves; sort each half',
      merge: 'merge buffered halves, preferring left on ties',
    },
  },
  heap: {
    label: 'Heap Sort',
    family: 'Heap-based sort',
    sort: heapSort,
    description:
      'Build a max heap so the largest remaining value is always at the root.',
    method:
      'Heapify bottom-up. Move the root to the end, shorten the heap, then sift the replacement root down to restore heap order.',
    complexity: ['O(n)', 'O(n log n)', 'O(n log n)', 'O(1)'],
    costNote:
      'Equal keys permit linear best-case time. Typical distinct-key inputs require logarithmic sift-downs.',
    stable: false,
    inPlace: true,
    uses: 'Sorting with constant extra storage and a strong worst-case bound.',
    pseudocode: {
      heapify: 'build a max heap by sifting bottom-up',
      extract: 'swap the root with the last heap value',
      settle: 'shrink heap by one',
      repair: 'sift the new root down',
    },
  },
  selection: {
    label: 'Selection Sort',
    family: 'Selection sort',
    sort: selectionSort,
    description:
      'Find the smallest remaining value and move it to the next output position.',
    method:
      'Keep a sorted prefix. Scan the entire unsorted suffix, swap its minimum into the first open position, and extend the prefix.',
    complexity: ['O(n²)', 'O(n²)', 'O(n²)', 'O(1)'],
    stable: false,
    inPlace: true,
    uses: 'Teaching order statistics or keeping the number of swaps low.',
    pseudocode: {
      pass: 'for each position in the unsorted suffix:',
      scan: '  scan suffix for its minimum',
      swap: '  swap the minimum into this position',
      settle: '  extend the sorted prefix',
    },
  },
  insertion: {
    label: 'Insertion Sort',
    family: 'Insertion sort',
    sort: insertionSort,
    description: 'Build a sorted prefix by inserting one value at a time.',
    method:
      'Hold the next value, shift larger values one position to the right, then write the held value in the open position.',
    complexity: ['O(n)', 'O(n²)', 'O(n²)', 'O(1)'],
    stable: true,
    inPlace: true,
    uses: 'Small arrays, nearly sorted data, and base cases in hybrid algorithms.',
    pseudocode: {
      compare: 'compare held value with previous key',
      shift: 'shift larger keys one position right',
      insert: 'insert held value in the open position',
    },
  },
  quick: {
    label: 'Quick Sort',
    family: 'Divide and conquer',
    sort: quickSort,
    description:
      'Partition values into groups smaller than, equal to, and larger than a pivot.',
    method:
      'Move the middle pivot to the end, partition in one pass, and settle the equal group. Recurse on the smaller side and loop over the larger side.',
    complexity: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'],
    costNote:
      'All-equal input gives one linear partition. Balanced partitions of distinct values take O(n log n). The recursion stack uses O(log n) space.',
    stable: false,
    inPlace: true,
    uses: 'General array sorting and demonstrating pivot selection, especially with repeated keys.',
    pseudocode: {
      range: 'choose an unsorted range',
      pivot: 'move the middle pivot to the end',
      partition: 'partition values into <, =, and > pivot',
      settle: 'settle equal keys; process the outer groups',
    },
  },
  radix: {
    label: 'Radix Sort',
    family: 'Distribution sort',
    sort: radixSort,
    description:
      'Sort non-negative integers one decimal digit at a time, starting with the units digit.',
    method:
      'Find the maximum to determine the digit count. For each digit, tally bins and place values in a buffer in stable order, then copy back.',
    complexity: ['O(d(n + 10))', 'O(d(n + 10))', 'O(d(n + 10))', 'O(n + 10)'],
    costNote:
      'd is at least 1 and represents the maximum number of decimal digits.',
    stable: true,
    inPlace: false,
    uses: 'Sorting non-negative integer keys with a limited number of digits.',
    pseudocode: {
      bounds: 'find the largest value',
      digit: 'for each digit, least to most significant:',
      count: '  tally 10 digit bins; take prefix sums',
      place: '  stage output from right to left',
      copy: '  copy the output back',
    },
    input: {
      message: 'Radix Sort needs non-negative whole numbers.',
      accepts: (values) => values.every((value) => value >= 0),
    },
  },
  counting: {
    label: 'Counting Sort',
    family: 'Distribution sort',
    sort: countingSort,
    description:
      'Count how often each integer occurs and use those counts to position values.',
    method:
      'Offset keys by the minimum, accumulate frequencies, and scan right to left to place each value stably before copying the buffer back.',
    complexity: ['O(n + k)', 'O(n + k)', 'O(n + k)', 'O(n + k)'],
    costNote:
      'k is the number of integers from the smallest to the largest input value, inclusive.',
    stable: true,
    inPlace: false,
    uses: 'Integer data with a compact range, including negative values.',
    pseudocode: {
      bounds: 'find the minimum and maximum',
      count: 'tally offset keys; take prefix sums',
      place: 'stage output from right to left',
      copy: 'copy the output back',
    },
  },
  bucket: {
    label: 'Bucket Sort',
    family: 'Distribution sort',
    sort: bucketSort,
    description:
      'Split the input range into buckets and sort each bucket separately.',
    method:
      'Distribute values across n buckets based on their magnitude. Insertion-sort each bucket and concatenate the buckets in order.',
    complexity: ['O(n)', 'O(n)', 'O(n²)', 'O(n)'],
    costNote:
      'Expected linear time assumes values spread roughly uniformly across buckets.',
    stable: true,
    inPlace: false,
    uses: 'Numeric data with values spread evenly over a known range.',
    pseudocode: {
      bounds: 'find the minimum and maximum',
      distribute: 'assign each value to a range bucket',
      sort: 'insertion-sort each bucket',
      copy: 'copy buckets back in order',
    },
  },
  shell: {
    label: 'Shell Sort',
    family: 'Insertion sort',
    sort: shellSort,
    description:
      'Use insertion sort at progressively smaller gaps so distant values can move early.',
    method:
      'Start at half the array length and halve the gap each pass. For each gap, shift earlier values in that subsequence. The final pass uses gap 1.',
    complexity: ['O(n log n)', 'O(n²)*', 'O(n²)', 'O(1)'],
    costNote:
      '* Average shown as an upper bound for this halving sequence. Performance depends on the gaps and input distribution.',
    stable: false,
    inPlace: true,
    uses: 'Low-memory sorting and studying the trade-offs of different gap sequences.',
    pseudocode: {
      gap: 'halve the gap on each pass until it is 1',
      compare: 'compare held value with predecessor at gap',
      shift: 'shift larger values forward by gap',
      insert: 'insert held value in the open position',
    },
  },
  comb: {
    label: 'Comb Sort',
    family: 'Exchange sort',
    sort: combSort,
    description:
      'Compare far-apart values before finishing with adjacent comparisons.',
    method:
      'Shrink the gap by a factor of 1.3. Compare and swap pairs at that distance until a gap-1 pass makes no swaps.',
    complexity: ['O(n log n)', 'O(n²)*', 'O(n²)', 'O(1)'],
    costNote: '* Average shown as a general upper bound for this variant.',
    stable: false,
    inPlace: true,
    uses: 'Demonstrating how larger gaps move small values toward the front faster.',
    pseudocode: {
      compare: 'shrink gap and compare pairs gap apart',
      swap: 'swap inverted pairs; repeat until settled',
    },
  },
  gnome: {
    label: 'Gnome Sort',
    family: 'Exchange sort',
    sort: gnomeSort,
    description:
      'Walk forward through ordered neighbors and take a step back after each swap.',
    method:
      'Compare the current value with its previous neighbor. Advance on an ordered pair or swap backward until the pair is ordered.',
    complexity: ['O(n)', 'O(n²)', 'O(n²)', 'O(1)'],
    stable: true,
    inPlace: true,
    uses: 'Teaching simple local corrections and sorting small, nearly sorted arrays.',
    pseudocode: {
      walk: 'compare neighbors; move forward if ordered',
      back: 'otherwise swap neighbors and step back',
    },
  },
  pancake: {
    label: 'Pancake Sort',
    family: 'Prefix reversal',
    sort: pancakeSort,
    description:
      'Sort by reversing prefixes, as if flipping a stack of pancakes.',
    method:
      'Find the largest value in the remaining range. Flip it to the front, then flip the whole unsorted prefix to put it at the end.',
    complexity: ['O(n²)', 'O(n²)', 'O(n²)', 'O(1)'],
    stable: false,
    inPlace: true,
    uses: 'Exploring sorting under a constrained operation, the prefix reversal.',
    pseudocode: {
      scan: 'find the largest value in the prefix',
      front: 'flip the largest value to the front',
      place: 'flip the prefix to move it to the end',
      settle: 'shorten the unsorted prefix',
    },
  },
  tim: {
    label: 'Tim Sort',
    family: 'Adaptive merge sort',
    sort: timSort,
    description:
      'Find runs that are already ordered, extend short runs, and merge them stably.',
    method:
      'Detect natural runs, reverse strictly descending runs, and extend to a minimum length with binary insertion. Balance adjacent runs on a stack and gallop when one run wins seven times in a row.',
    complexity: ['O(n)', 'O(n log n)', 'O(n log n)', 'O(n)'],
    stable: true,
    inPlace: false,
    uses: 'Stable general-purpose sorting when real-world input already contains ordered stretches.',
    pseudocode: {
      run: 'find the next ascending or descending run',
      reverse: 'reverse a strictly descending run',
      extend: 'extend short runs by binary insertion',
      merge: 'merge adjacent runs to balance the stack',
      gallop: 'search and copy blocks after a win streak',
    },
  },
  cycle: {
    label: 'Cycle Sort',
    family: 'Write-minimizing sort',
    sort: cycleSort,
    description:
      'Compute where each value belongs, then rotate values directly into their final positions.',
    method:
      'Count smaller keys to find the next destination, skip equal keys, and carry the displaced value until the cycle closes.',
    complexity: ['O(n²)', 'O(n²)', 'O(n²)', 'O(1)'],
    stable: false,
    inPlace: true,
    uses: 'Exploring sorting where writing to the array is more expensive than reading it.',
    pseudocode: {
      cycle: 'start a cycle at the next unsorted position',
      rank: 'count later keys smaller than the held key',
      duplicates: 'skip equal keys at the destination',
      place: 'write held key; carry displaced key',
      settle: 'finish when the cycle closes',
    },
  },
} satisfies Record<string, Algorithm>;

export type AlgorithmId = keyof typeof ALGORITHMS;
export const ALGORITHM_IDS = Object.keys(ALGORITHMS) as AlgorithmId[];

export function getAlgorithm(id: AlgorithmId): Algorithm {
  return ALGORITHMS[id];
}

export function validateAlgorithm(
  id: AlgorithmId,
  values: readonly number[],
): string | undefined {
  const input = getAlgorithm(id).input;
  return (
    validateValues(values, true) ??
    (input && !input.accepts(values) ? input.message : undefined)
  );
}

export function* createSort(
  id: AlgorithmId,
  source: readonly number[],
): Generator<SortEvent, void> {
  const error = validateAlgorithm(id, source);
  if (error) throw new Error(error);
  yield* getAlgorithm(id).sort([...source]);
  yield { type: 'complete' };
}
