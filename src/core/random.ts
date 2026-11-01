/** Deterministic pseudo-random source in [0, 1). Same seed → same sequence on every platform. */
export interface Rng {
  next(): number;
}

/** mulberry32: small, fast, good enough for shuffling game questions (not cryptographic). */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** `count` distinct items (partial Fisher–Yates on a copy). Throws if `count` is out of range. */
export function sampleWithoutReplacement<T>(items: readonly T[], count: number, rng: Rng): T[] {
  if (!Number.isInteger(count) || count < 0 || count > items.length) {
    throw new Error(`sampleWithoutReplacement: cannot take ${count} of ${items.length}`);
  }
  const pool = [...items];
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rng.next() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, count);
}
