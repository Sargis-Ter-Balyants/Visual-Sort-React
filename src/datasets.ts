export const MAX_SIZE = 400;
export const MIN_VALUE = -9999;
export const MAX_VALUE = 9999;

export const PRESETS = {
  random: 'Random',
  nearly: 'Nearly sorted',
  reverse: 'Reverse sorted',
  sorted: 'Already sorted',
  unique: 'Few unique values',
  custom: 'Custom values',
} as const;

export type Preset = keyof typeof PRESETS;
export type GeneratedPreset = Exclude<Preset, 'custom'>;
export type Dataset = { values: number[]; preset: Preset; seed?: string };

function seededRandom(seed: string) {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++)
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function newSeed(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function generateDataset(
  preset: GeneratedPreset,
  size: number,
  seed: string,
): Dataset {
  const random = seededRandom(seed);
  const sequence = (index: number) =>
    Math.round(8 + (92 * index) / Math.max(1, size - 1));
  const few = [17, 36, 55, 78, 99];
  const values = Array.from({ length: size }, (_, i) => {
    if (preset === 'random') return 8 + Math.floor(random() * 93);
    if (preset === 'unique') return few[Math.floor(random() * few.length)];
    if (preset === 'reverse') return sequence(size - i - 1);
    return sequence(i);
  });

  if (preset === 'nearly' && size > 1) {
    for (let i = 0; i < Math.max(1, Math.floor(size / 12)); i++) {
      const first = Math.floor(random() * (size - 1));
      const second = Math.min(size - 1, first + 1 + Math.floor(random() * 3));
      [values[first], values[second]] = [values[second], values[first]];
    }
  }

  return { values, preset, seed };
}

export function validateValues(
  values: readonly number[],
  allowEmpty = false,
): string | undefined {
  if ((!allowEmpty && values.length === 0) || values.length > MAX_SIZE) {
    return `Enter between 1 and ${MAX_SIZE} values.`;
  }
  if (
    values.some(
      (value) =>
        !Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE,
    )
  ) {
    return `Use whole numbers from ${MIN_VALUE} to ${MAX_VALUE}.`;
  }
}

export function parseValues(
  input: string,
): { values: number[] } | { error: string } {
  const clean = input.trim();
  if (!clean) return { error: 'Enter at least one whole number.' };
  const groups = clean.split(',').map((part) => part.trim());
  if (groups.some((part) => !/^[+-]?\d+(?:\s+[+-]?\d+)*$/.test(part))) {
    return { error: 'Separate whole numbers with commas or spaces.' };
  }
  const values = groups.flatMap((part) => part.split(/\s+/).map(Number));
  const error = validateValues(values);
  return error ? { error } : { values };
}
