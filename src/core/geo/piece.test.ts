import { describe, expect, it } from 'vitest';
import { europe } from '../../data/europe.ts';
import { polygonArea } from './geometry.ts';
import { bboxCentre, clampPieceOffset, pieceOf, piecePolygons, type PiecePolicy } from './piece.ts';
import type { CountryShape, Polygon } from './types.ts';

const square = (x: number, y: number, size: number): Polygon => [
  [
    [x, y],
    [x + size, y],
    [x + size, y + size],
    [x, y + size],
  ],
];

// 1 map unit = 10 km. Main square 10×10 units at the origin; islands at 300, 500 and a chain.
const KM = 10;
const country = (polygons: readonly Polygon[]): CountryShape => ({
  id: 'TST',
  name: 'Test',
  status: 'sovereign',
  sourceIds: ['TST'],
  polygons,
  bbox: [0, 0, 100, 100],
  labelPoint: [5, 5],
  areaKm2: 0,
});
const main = square(0, 0, 10);
const near = square(40, 0, 2); // gap 30 units = 300 km
const far = square(60, 0, 2); // gap 50 units = 500 km
const chained = square(72, 0, 2); // 300 km from `far`'s neighbour chain, 620 km from main
const cluster: PiecePolicy = { kind: 'main-cluster', maxGapKm: 400 };

describe('pieceOf', () => {
  it('keeps polygons within maxGapKm of the main polygon and omits the rest, without chaining', () => {
    const p = pieceOf(country([near, main, far, chained]), cluster, KM);
    expect(p.includedPolygons).toEqual([0, 1]);
    expect(p.omittedPolygons).toEqual([2, 3]);
    expect(p.bbox).toEqual([0, 0, 42, 10]);
    expect(p.areaKm2).toBeCloseTo((100 + 4) * KM * KM, 6);
  });

  it('the full policy includes every polygon', () => {
    const c = country([near, main, far, chained]);
    const p = pieceOf(c, { kind: 'full' }, KM);
    expect(p.includedPolygons).toEqual([0, 1, 2, 3]);
    expect(p.omittedPolygons).toEqual([]);
    expect(p.bbox).toEqual([0, 0, 74, 10]);
    expect(piecePolygons(c, p)).toHaveLength(4);
  });

  it('piecePolygons returns only the included polygons, in order', () => {
    const c = country([near, main, far]);
    expect(piecePolygons(c, pieceOf(c, cluster, KM))).toEqual([near, main]);
  });
});

describe('pieceOf on the real dataset (main-cluster, 400 km)', () => {
  const k = europe.projection.kmPerUnit;
  const omitted = new Map(
    europe.countries
      .map((c) => {
        const p = pieceOf(c, cluster, k);
        const area = p.omittedPolygons.reduce((s, i) => s + polygonArea(c.polygons[i]!), 0) * k * k;
        return [c.id, { n: p.omittedPolygons.length, area }] as const;
      })
      .filter(([, o]) => o.n > 0),
  );

  it('omits exactly the documented remote parts', () => {
    expect([...omitted.keys()].sort()).toEqual(['CAN', 'ESP', 'NOR', 'PRT']);
    expect(omitted.get('ESP')!.n).toBe(8);
    expect(omitted.get('PRT')!.n).toBe(14);
    expect(omitted.get('NOR')!.n).toBe(21);
    expect(omitted.get('CAN')!.n).toBe(5);
  });

  it('omitted areas match the documentation (±1 %)', () => {
    expect(Math.abs(omitted.get('ESP')!.area / 7441 - 1)).toBeLessThan(0.01);
    expect(Math.abs(omitted.get('PRT')!.area / 3402 - 1)).toBeLessThan(0.01);
    expect(Math.abs(omitted.get('NOR')!.area / 61352 - 1)).toBeLessThan(0.01);
  });

  it('keeps every Italian polygon (Sicily, Sardinia, …)', () => {
    const ita = europe.countries.find((c) => c.id === 'ITA')!;
    expect(pieceOf(ita, cluster, k).includedPolygons).toHaveLength(ita.polygons.length);
  });
});

describe('clampPieceOffset', () => {
  const p = pieceOf(country([main]), { kind: 'full' }, KM); // centre (5, 5)
  const coverage = [0, 0, 100, 80] as const;

  it('keeps the piece centre inside the coverage', () => {
    expect(bboxCentre(p.bbox)).toEqual([5, 5]);
    expect(clampPieceOffset([-20, 0], p, coverage)).toEqual([-5, 0]);
    expect(clampPieceOffset([200, 200], p, coverage)).toEqual([95, 75]);
  });

  it('leaves an offset inside the coverage untouched (geometry may stick out)', () => {
    expect(clampPieceOffset([-4, 30], p, coverage)).toEqual([-4, 30]);
  });
});
