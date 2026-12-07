export type Theme = 'dark' | 'light';

export function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(`visual-sort:${key}`);
  } catch {
    return null;
  }
}

export function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(`visual-sort:${key}`, value);
  } catch {
    // Preferences are optional when storage is unavailable.
  }
}

export function initialVolume(): number {
  const stored = readPreference('volume');
  if (stored === null) return 0.45;
  const value = Number(stored);
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.45;
}
