import placementSource from './placement.ts?raw';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PLACEMENT_TOLERANCE as TOL,
  evaluatePlacement,
  placementErrorKm,
  toleranceKm,
} from './placement.ts';

const K = 6.853264; // europe.json kmPerUnit

describe('toleranceKm', () => {
  it('is clamped to the floor for tiny areas', () => {
    expect(toleranceKm(0, TOL)).toBe(25);
    expect(toleranceKm((25 / 0.3) ** 2, TOL)).toBeCloseTo(25, 9);
    expect(toleranceKm((25 / 0.3) ** 2 * 1.01, TOL)).toBeGreaterThan(25);
  });

  it('is clamped to the ceiling for large areas', () => {
    expect(toleranceKm(400 ** 2, TOL)).toBeCloseTo(120, 9);
    expect(toleranceKm(400 ** 2 * 0.99, TOL)).toBeLessThan(120);
    expect(toleranceKm(17_000_000, TOL)).toBe(120);
  });

  it('is proportional to the square root of the area in between', () => {
    expect(toleranceKm(30_567, TOL)).toBeCloseTo(0.3 * Math.sqrt(30_567), 9);
  });

  it('rejects invalid configurations and areas', () => {
    expect(() => toleranceKm(100, { ...TOL, minKm: 0 })).toThrow();
    expect(() => toleranceKm(100, { ...TOL, maxKm: 10 })).toThrow();
    expect(() => toleranceKm(100, { ...TOL, factor: 0 })).toThrow();
    expect(() => toleranceKm(-1, TOL)).toThrow();
  });
});

describe('evaluatePlacement', () => {
  const at = (km: number, angleDeg = 0): [number, number] => {
    const a = (angleDeg * Math.PI) / 180;
    return [(Math.cos(a) * km) / K, (Math.sin(a) * km) / K];
  };

  it('an exact placement is correct with no error', () => {
    expect(evaluatePlacement([0, 0], K, 50)).toEqual({ correct: true, errorKm: 0 });
  });

  it('measures the error in km from the offset in map units', () => {
    expect(placementErrorKm([3, 4], K)).toBeCloseTo(5 * K, 9);
  });

  it('accepts the threshold and just under it, rejects just over it', () => {
    expect(evaluatePlacement([50 / K, 0], K, 50).correct).toBe(true);
    expect(evaluatePlacement(at(50 * (1 - 1e-9)), K, 50).correct).toBe(true);
    expect(evaluatePlacement(at(50 * (1 + 1e-6)), K, 50).correct).toBe(false);
  });

  it('does not depend on the direction', () => {
    const results = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) =>
      evaluatePlacement(at(49.9, deg), K, 50),
    );
    for (const r of results) {
      expect(r.correct).toBe(true);
      expect(r.errorKm).toBeCloseTo(49.9, 9);
    }
  });
});

describe('placement module boundaries', () => {
  it('does not depend on sessions, game rules or game sets', () => {
    expect(placementSource).not.toMatch(/from '\.\/(session|place|gameSet|locate)\.ts'/);
  });
});
