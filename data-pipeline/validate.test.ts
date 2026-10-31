import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { geoAzimuthalEqualArea } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { distanceToPolygon, polygonArea } from '../src/core/geo/geometry.ts';
import type { CountryShape, MapDataset, Point } from '../src/core/geo/types.ts';
import { europeConfig } from './europe.config.ts';

const datasetUrl = new URL('../src/data/europe.json', import.meta.url);
const europe = JSON.parse(readFileSync(datasetUrl, 'utf8')) as MapDataset;
const report = JSON.parse(
  readFileSync(new URL('./reports/europe.report.json', import.meta.url), 'utf8'),
) as {
  countries: {
    id: string;
    areaKm2: number;
    clipped: boolean;
    verticesAfter: number;
    polygonsBefore: number;
    polygonsAfter: number;
    areaDeviationPct: number;
    maxVertexDeviationKm: number;
  }[];
};
const byId = new Map(europe.countries.map((c) => [c.id, c]));
const get = (id: string): CountryShape => byId.get(id)!;

/** Rebuilds the projection from the parameters stored in the dataset (no clipping). */
const { rotate, scale, translate, kmPerUnit } = europe.projection;
const projection = geoAzimuthalEqualArea()
  .rotate([rotate[0], rotate[1]])
  .scale(scale)
  .translate([translate[0], translate[1]]);
const project = (lon: number, lat: number): Point => projection([lon, lat]) as Point;

const nearestCountryKm = (p: Point, c: CountryShape) =>
  Math.min(...c.polygons.map((poly) => distanceToPolygon(p, poly))) * kmPerUnit;

describe('projection and units', () => {
  it('stores parameters consistent with the configured centre and radius', () => {
    expect(rotate).toEqual([-10, -52]);
    expect(kmPerUnit).toBeCloseTo(europeConfig.earthRadiusKm / scale, 5);
  });

  it('places every coverage anchor inside the dataset (islands are not cut off)', () => {
    for (const a of europeConfig.coverageAnchors) {
      const [x, y] = project(a.lon, a.lat);
      expect(x >= 0 && x <= europe.width && y >= 0 && y <= europe.height, a.name).toBe(true);
    }
  });

  it('places outlying islands on their country (Azores, Madeira, Canaries)', () => {
    // Coordinates of points on each island; within 3 km of the country geometry.
    expect(nearestCountryKm(project(-31.2, 39.45), get('PRT'))).toBeLessThan(3); // Flores
    expect(nearestCountryKm(project(-16.95, 32.75), get('PRT'))).toBeLessThan(3); // Madeira
    expect(nearestCountryKm(project(-15.6, 28.0), get('ESP'))).toBeLessThan(3); // Gran Canaria
  });

  it('round-trips label points through the inverse projection to plausible places', () => {
    const lonLat = (id: string) => projection.invert!([...get(id).labelPoint])!;
    const [itaLon, itaLat] = lonLat('ITA');
    expect(itaLon).toBeGreaterThan(9);
    expect(itaLon).toBeLessThan(17);
    expect(itaLat).toBeGreaterThan(40);
    expect(itaLat).toBeLessThan(46);
    const [islLon, islLat] = lonLat('ISL');
    expect(islLon).toBeLessThan(-13);
    expect(islLat).toBeGreaterThan(63);
  });

  it('is equal-area: projected area × kmPerUnit² ≈ spherical source area (unclipped countries)', () => {
    for (const row of report.countries) {
      if (row.clipped || row.areaKm2 < 1000) continue;
      const projectedKm2 =
        get(row.id).polygons.reduce((a, p) => a + polygonArea(p), 0) * kmPerUnit ** 2;
      expect(Math.abs(projectedKm2 - row.areaKm2) / row.areaKm2, row.id).toBeLessThan(0.01);
    }
  });
});

describe('fidelity report', () => {
  it('matches the dataset it describes (no stale report)', () => {
    expect(report.countries.map((r) => r.id)).toEqual(europe.countries.map((c) => c.id));
    for (const row of report.countries) {
      expect(get(row.id).polygons.flat(2).length, row.id).toBe(row.verticesAfter);
    }
  });

  // Scope: simplification only. Rings below the 3-decimal grid are removed earlier, when
  // rounding, and clipping removes what lies outside coverage; both are documented.
  it('simplification never drops a polygon (islands, enclaves)', () => {
    for (const row of report.countries) {
      expect(row.polygonsAfter, row.id).toBe(row.polygonsBefore);
    }
  });

  it('keeps area within guideline thresholds (2 %, 5 % below 1000 km²)', () => {
    for (const row of report.countries) {
      const limit = row.areaKm2 < 1000 ? 5 : 2;
      expect(Math.abs(row.areaDeviationPct), row.id).toBeLessThanOrEqual(limit);
    }
  });

  it('keeps every original vertex within 5 km of the simplified border', () => {
    for (const row of report.countries) {
      expect(row.maxVertexDeviationKm, row.id).toBeLessThanOrEqual(5);
    }
  });
});

describe('size', () => {
  it('reports gzip size against the 400 KB guideline (hard guard: 600 KB)', () => {
    const gzipKb = gzipSync(readFileSync(datasetUrl)).byteLength / 1024;
    console.info(`europe.json gzip: ${gzipKb.toFixed(0)} KB (guideline 400 KB)`);
    expect(gzipKb).toBeLessThan(600);
  });
});
