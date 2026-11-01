/**
 * Game seeds as they appear in URLs: base 36, 1–7 characters, value within uint32.
 * Opaque on purpose: a seed never contains countries or answers.
 */
const SEED_PATTERN = /^[0-9a-z]{1,7}$/i;
const MAX_UINT32 = 4294967295;

/** The seed, or null when `raw` is missing or invalid (the caller then uses a random seed). */
export function parseSeed(raw: string | null): number | null {
  if (raw === null || !SEED_PATTERN.test(raw)) return null;
  const value = parseInt(raw, 36);
  return value <= MAX_UINT32 ? value : null;
}

export function formatSeed(seed: number): string {
  return (seed >>> 0).toString(36);
}

/** Normalises a value from a random source (e.g. crypto.getRandomValues) to a uint32 seed. */
export function randomSeed(source: () => number): number {
  return Math.trunc(source()) >>> 0;
}
