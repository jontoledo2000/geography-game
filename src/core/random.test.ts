import { describe, expect, it } from 'vitest';
import { createRng, sampleWithoutReplacement } from './random.ts';

const take = (seed: number, n: number) => {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => rng.next());
};

describe('createRng', () => {
  it('is reproducible for the same seed and differs for another seed', () => {
    expect(take(42, 5)).toEqual(take(42, 5));
    expect(take(42, 5)).not.toEqual(take(43, 5));
  });

  it('returns values in [0, 1)', () => {
    for (const v of take(7, 1000)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('sampleWithoutReplacement', () => {
  const ids = Array.from({ length: 46 }, (_, i) => `C${i}`);

  it('returns count distinct items from the source', () => {
    const s = sampleWithoutReplacement(ids, 10, createRng(1));
    expect(s).toHaveLength(10);
    expect(new Set(s).size).toBe(10);
    for (const id of s) expect(ids).toContain(id);
  });

  it('is reproducible for the same seed', () => {
    expect(sampleWithoutReplacement(ids, 10, createRng(5))).toEqual(
      sampleWithoutReplacement(ids, 10, createRng(5)),
    );
  });

  it('returns a permutation when count equals the length', () => {
    const s = sampleWithoutReplacement(ids, ids.length, createRng(3));
    expect([...s].sort()).toEqual([...ids].sort());
  });

  it('throws when count is out of range', () => {
    expect(() => sampleWithoutReplacement(ids, 47, createRng(1))).toThrow();
    expect(() => sampleWithoutReplacement(ids, -1, createRng(1))).toThrow();
  });

  it('does not mutate the input', () => {
    const copy = [...ids];
    sampleWithoutReplacement(ids, 10, createRng(9));
    expect(ids).toEqual(copy);
  });

  it('is roughly uniform', () => {
    const counts = new Map<string, number>();
    const rng = createRng(2024);
    for (let i = 0; i < 10_000; i++) {
      const [x] = sampleWithoutReplacement(['a', 'b', 'c', 'd'], 1, rng);
      counts.set(x!, (counts.get(x!) ?? 0) + 1);
    }
    for (const k of ['a', 'b', 'c', 'd']) {
      expect(counts.get(k)).toBeGreaterThan(2200);
      expect(counts.get(k)).toBeLessThan(2800);
    }
  });
});
