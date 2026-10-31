import { describe, expect, it } from 'vitest';
import { resolveGameSet } from '../core/game/gameSet.ts';
import { bboxOf, pointInPolygon, ringArea } from '../core/geo/geometry.ts';
import type { CountryShape, MapDataset } from '../core/geo/types.ts';
import europeJson from './europe.json';
import { europeExtended, europeM49, europeWithTranscontinental, GAME_SETS } from './gameSets.ts';

const europe = europeJson as unknown as MapDataset;
const byId = new Map(europe.countries.map((c) => [c.id, c]));
const get = (id: string): CountryShape => {
  const c = byId.get(id);
  if (!c) throw new Error(`missing ${id}`);
  return c;
};
const insideCountry = (p: readonly [number, number], c: CountryShape) =>
  c.polygons.some((poly) => pointInPolygon(p, poly));

describe('europe.json: schema and identifiers', () => {
  it('declares its schema, source and projection', () => {
    expect(europe.schemaVersion).toBe(1);
    expect(europe.source.version).toBe('v5.1.2');
    expect(europe.source.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(europe.projection.type).toBe('d3.geoAzimuthalEqualArea');
    expect(europe.projection.kmPerUnit).toBeGreaterThan(0);
    expect(europe.width).toBe(1000);
  });

  it('has unique alpha-3 style ids', () => {
    const ids = europe.countries.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[A-Z]{3}$/);
  });

  it('keeps the initial view inside the coverage and smaller than it', () => {
    const [x0, y0, x1, y1] = europe.initialView;
    expect(x0).toBeGreaterThanOrEqual(0);
    expect(y0).toBeGreaterThanOrEqual(0);
    expect(x1).toBeLessThanOrEqual(europe.width);
    expect(y1).toBeLessThanOrEqual(europe.height);
    expect((x1 - x0) * (y1 - y0)).toBeLessThan(europe.width * europe.height);
  });
});

describe('europe.json: geometry integrity', () => {
  it.each(europe.countries.map((c) => [c.id, c] as const))('%s has valid rings', (_, c) => {
    expect(c.polygons.length).toBeGreaterThan(0);
    for (const [exterior, ...holes] of c.polygons) {
      expect(ringArea(exterior!)).toBeGreaterThan(0);
      for (const hole of holes) expect(ringArea(hole)).toBeLessThan(0);
      for (const ring of [exterior!, ...holes]) {
        expect(ring.length).toBeGreaterThanOrEqual(3);
        for (const [x, y] of ring) {
          expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
          expect(x >= 0 && x <= europe.width && y >= 0 && y <= europe.height).toBe(true);
        }
      }
    }
  });

  it.each(europe.countries.map((c) => [c.id, c] as const))(
    '%s has an exact bbox and a label point inside its largest polygon',
    (_, c) => {
      expect(c.bbox).toEqual(bboxOf(c.polygons));
      expect(pointInPolygon(c.labelPoint, c.polygons[0]!)).toBe(true);
    },
  );
});

describe('europe.json: special cases', () => {
  it('cuts San Marino and Vatican City out of Italy (enclaves)', () => {
    const ita = get('ITA');
    expect(ita.polygons.some((p) => p.length >= 3)).toBe(true); // mainland exterior + 2 holes
    for (const id of ['SMR', 'VAT']) {
      expect(insideCountry(get(id).labelPoint, ita)).toBe(false);
      expect(insideCountry(get(id).labelPoint, get(id))).toBe(true);
    }
  });

  it('does not let neighbours swallow microstates', () => {
    expect(insideCountry(get('MCO').labelPoint, get('FRA'))).toBe(false);
    expect(insideCountry(get('LIE').labelPoint, get('CHE'))).toBe(false);
    expect(insideCountry(get('LIE').labelPoint, get('AUT'))).toBe(false);
    expect(insideCountry(get('AND').labelPoint, get('ESP'))).toBe(false);
    expect(insideCountry(get('AND').labelPoint, get('FRA'))).toBe(false);
  });

  it('keeps island geometry as multipolygons', () => {
    for (const id of ['GRC', 'HRV', 'NOR', 'DNK', 'ITA', 'ESP', 'PRT', 'GBR']) {
      expect(get(id).polygons.length, id).toBeGreaterThan(1);
    }
    expect(get('MLT').polygons.length).toBe(2); // Malta + Gozo
    for (const id of ['ISL', 'IRL', 'CYP', 'FRO', 'IMN', 'JEY', 'GGY', 'ALA']) {
      expect(byId.has(id), id).toBe(true);
    }
  });

  it('merges Cyprus as documented and keeps provenance', () => {
    const cyp = get('CYP');
    expect([...cyp.sourceIds].sort()).toEqual(['CNM', 'CYN', 'CYP', 'ESB', 'WSB']);
    expect(byId.has('CYN')).toBe(false);
  });

  it('assigns the documented statuses', () => {
    expect(get('XKX').status).toBe('partially_recognized');
    expect(get('PSE').status).toBe('partially_recognized');
    expect(get('ISR').status).toBe('sovereign');
    expect(get('FRA').status).toBe('sovereign');
    for (const [id, sovereign] of [
      ['ALA', 'FIN'],
      ['FRO', 'DNK'],
      ['GRL', 'DNK'],
      ['GIB', 'GBR'],
      ['IMN', 'GBR'],
      ['JEY', 'GBR'],
      ['GGY', 'GBR'],
    ] as const) {
      expect(get(id).status, id).toBe('territory');
      expect(get(id).sovereignId, id).toBe(sovereign);
    }
  });
});

describe('GameSets', () => {
  it('resolve against the dataset with the documented sizes', () => {
    expect(resolveGameSet(europeM49, europe)).toHaveLength(44);
    expect(resolveGameSet(europeExtended, europe)).toHaveLength(46);
    expect(resolveGameSet(europeWithTranscontinental, europe)).toHaveLength(51);
  });

  it('have unique ids and only include states (no territories)', () => {
    expect(new Set(GAME_SETS.map((s) => s.id)).size).toBe(GAME_SETS.length);
    for (const set of GAME_SETS) {
      for (const c of resolveGameSet(set, europe)) expect(c.status, c.id).not.toBe('territory');
    }
  });
});
