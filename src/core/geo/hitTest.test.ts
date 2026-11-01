import { describe, expect, it } from 'vitest';
import europeJson from '../../data/europe.json';
import { europeWithTranscontinental } from '../../data/gameSets.ts';
import { resolveGameSet } from '../game/gameSet.ts';
import { fitBounds, limitsFor, mapToScreen, type Camera, type Viewport } from '../camera/camera.ts';
import { bboxOf } from './geometry.ts';
import {
  DEFAULT_HIT_OPTIONS,
  hitTest,
  markersVisible,
  minKForMarkers,
  needsMarker,
  zoomToFocus,
} from './hitTest.ts';
import type { CountryShape, MapDataset, Point, Polygon } from './types.ts';

const europe = europeJson as unknown as MapDataset;
const byId = new Map(europe.countries.map((c) => [c.id, c]));
const get = (id: string): CountryShape => byId.get(id)!;

const desktop: Viewport = { width: 1280, height: 800 };
const phone: Viewport = { width: 390, height: 844 };
const initialCamera = (vp: Viewport): Camera => fitBounds(europe.initialView, vp, 0);

const rect = (x0: number, y0: number, x1: number, y1: number): Polygon => [
  [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ],
];
const shape = (id: string, polygons: Polygon[], labelPoint?: Point): CountryShape => {
  const bbox = bboxOf(polygons);
  return {
    id,
    name: id,
    status: 'sovereign',
    sourceIds: [id],
    polygons,
    bbox,
    labelPoint: labelPoint ?? [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2],
    areaKm2: 0,
  };
};
const identity: Camera = { x: 0, y: 0, k: 1 };

describe('needsMarker', () => {
  it('is true when the bbox is smaller than minScreenSizePx on screen', () => {
    const tiny = shape('T', [rect(0, 0, 5, 2)]);
    expect(needsMarker(tiny, 2, DEFAULT_HIT_OPTIONS)).toBe(true); // 10 px
    expect(needsMarker(tiny, 3, DEFAULT_HIT_OPTIONS)).toBe(false); // 15 px
  });
});

describe('hitTest on synthetic shapes', () => {
  // Container 0..200 with a 40×40 hole filled by an enclave (big enough not to need a marker).
  const container = shape('BIG', [[...rect(0, 0, 200, 200), ...rect(80, 80, 120, 120)]]);
  const enclave = shape('ENC', [rect(80, 80, 120, 120)]);

  it('selects the enclave inside the hole and the container elsewhere, by geometry', () => {
    const countries = [container, enclave];
    expect(hitTest(countries, identity, [100, 100])).toEqual({
      kind: 'country',
      id: 'ENC',
      via: 'geometry',
    });
    expect(hitTest(countries, identity, [20, 20])).toEqual({
      kind: 'country',
      id: 'BIG',
      via: 'geometry',
    });
  });

  it('returns none far from every country', () => {
    expect(hitTest([container], identity, [500, 500])).toEqual({ kind: 'none' });
  });

  it('selects a coast within tolerance, by tolerance', () => {
    expect(hitTest([container], identity, [205, 100])).toEqual({
      kind: 'country',
      id: 'BIG',
      via: 'tolerance',
    });
  });

  it('is ambiguous at sea between two coasts within tolerance', () => {
    const left = shape('L', [rect(0, 0, 100, 100)]);
    const right = shape('R', [rect(110, 0, 210, 100)]);
    const hit = hitTest([left, right], identity, [105, 50]);
    expect(hit.kind).toBe('ambiguous');
    if (hit.kind === 'ambiguous') expect([...hit.ids].sort()).toEqual(['L', 'R']);
  });

  it('is ambiguous when two visible marker discs overlap under the pointer', () => {
    const a = shape('A', [rect(100, 100, 102, 102)]);
    const b = shape('B', [rect(108, 100, 110, 102)]);
    const hit = hitTest([a, b], identity, [105, 101]);
    expect(hit.kind).toBe('ambiguous');
  });

  it('returns a focus box that contains the pointer and the candidate markers', () => {
    const land = shape('LAND', [rect(0, 0, 300, 300)]);
    const micro = shape('MICRO', [rect(150, 150, 151, 151)]);
    const hit = hitTest([land, micro], identity, [165, 150.5]);
    expect(hit.kind).toBe('ambiguous');
    if (hit.kind !== 'ambiguous') return;
    expect(hit.ids).toEqual(['LAND', 'MICRO']);
    const [x0, y0, x1, y1] = hit.focus;
    for (const [x, y] of [
      [165, 150.5],
      [150.5, 150.5],
    ] as const) {
      expect(x >= x0 && x <= x1 && y >= y0 && y <= y1).toBe(true);
    }
    // Local, not the union of whole countries.
    expect(x1 - x0).toBeLessThan(100);
  });
});

describe('hitTest on the Europe dataset', () => {
  it('selects every country of europe-with-transcontinental at its label point (desktop)', () => {
    const camera = initialCamera(desktop);
    const failures: string[] = [];
    for (const c of resolveGameSet(europeWithTranscontinental, europe)) {
      if (needsMarker(c, camera.k, DEFAULT_HIT_OPTIONS)) continue;
      const hit = hitTest(europe.countries, camera, mapToScreen(camera, c.labelPoint));
      if (hit.kind !== 'country' || hit.id !== c.id || hit.via !== 'geometry') {
        failures.push(`${c.id}: ${JSON.stringify(hit)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('selects the 6 microstates on a phone by tapping their marker', () => {
    const camera = initialCamera(phone);
    for (const id of ['VAT', 'MCO', 'SMR', 'LIE', 'AND', 'MLT']) {
      expect(needsMarker(get(id), camera.k, DEFAULT_HIT_OPTIONS), id).toBe(true);
      const hit = hitTest(europe.countries, camera, mapToScreen(camera, get(id).labelPoint));
      expect(hit, id).toEqual({ kind: 'country', id, via: 'marker' });
    }
  });

  it('reaches every marker country by tapping its marker, zooming in when markers overlap', () => {
    const limits = limitsFor([0, 0, europe.width, europe.height], phone);
    const start = initialCamera(phone);
    const withMarker = europe.countries.filter((c) => needsMarker(c, start.k, DEFAULT_HIT_OPTIONS));
    expect(withMarker.length).toBeGreaterThan(6);
    const zoomsNeeded: Record<string, number> = {};
    for (const c of withMarker) {
      let camera = start;
      let hit = hitTest(europe.countries, camera, mapToScreen(camera, c.labelPoint));
      let zooms = 0;
      while (hit.kind === 'ambiguous' && zooms < 4) {
        expect(hit.ids, c.id).toContain(c.id);
        camera = zoomToFocus(camera, hit.focus, limits, phone)!;
        hit = hitTest(europe.countries, camera, mapToScreen(camera, c.labelPoint));
        zooms++;
      }
      expect(hit.kind === 'country' && hit.id, c.id).toBe(c.id);
      if (zooms > 0) zoomsNeeded[c.id] = zooms;
    }
    // Documents which markers overlap at the phone's initial view (e.g. the Channel Islands).
    console.info('contextual zooms needed on phone:', zoomsNeeded);
  });

  it('never guesses near the Vatican: ambiguous, then Italy after the contextual zoom', () => {
    const camera = initialCamera(desktop);
    const limits = limitsFor([0, 0, europe.width, europe.height], desktop);
    // A point in Italy 15 px east of the Vatican marker: outside its disc, inside its touch radius.
    const [vx, vy] = mapToScreen(camera, get('VAT').labelPoint);
    const tap: Point = [vx + 15, vy];
    const mapTap: Point = [(tap[0] - camera.x) / camera.k, (tap[1] - camera.y) / camera.k];
    const hit = hitTest(europe.countries, camera, tap);
    expect(hit.kind).toBe('ambiguous');
    if (hit.kind !== 'ambiguous') return;
    expect([...hit.ids].sort()).toEqual(['ITA', 'VAT']);

    const zoomed = zoomToFocus(camera, hit.focus, limits, desktop);
    expect(zoomed).not.toBeNull();
    const again = hitTest(europe.countries, zoomed!, mapToScreen(zoomed!, mapTap));
    expect(again).toEqual({ kind: 'country', id: 'ITA', via: 'geometry' });
  });

  it('selects the Vatican by geometry once it is big enough on screen (enclave of Italy)', () => {
    // k = 1000 is beyond the app's max zoom: this checks the hole, not the UI.
    const vat = get('VAT');
    const k = 1000;
    expect(needsMarker(vat, k, DEFAULT_HIT_OPTIONS)).toBe(false);
    const camera: Camera = { k, x: 640 - vat.labelPoint[0] * k, y: 400 - vat.labelPoint[1] * k };
    expect(hitTest(europe.countries, camera, [640, 400])).toEqual({
      kind: 'country',
      id: 'VAT',
      via: 'geometry',
    });
  });

  it('selects San Marino by geometry when zoomed in, and Italy just outside it', () => {
    const smr = get('SMR');
    const k = 30;
    const camera: Camera = { k, x: 640 - smr.labelPoint[0] * k, y: 400 - smr.labelPoint[1] * k };
    expect(hitTest(europe.countries, camera, [640, 400])).toEqual({
      kind: 'country',
      id: 'SMR',
      via: 'geometry',
    });
    const outside = mapToScreen(camera, [smr.bbox[2] + 1, smr.labelPoint[1]]);
    expect(hitTest(europe.countries, camera, outside)).toEqual({
      kind: 'country',
      id: 'ITA',
      via: 'geometry',
    });
  });

  it('returns none outside the coverage, even next to land clipped at its edge', () => {
    const camera = initialCamera(desktop);
    const coverage = [0, 0, europe.width, europe.height] as const;
    // Just beyond the eastern edge, where Russia and Kazakhstan are clipped.
    const beyond = mapToScreen(camera, [europe.width + 3, 50]);
    expect(hitTest(europe.countries, camera, beyond).kind).not.toBe('none'); // without bounds
    expect(hitTest(europe.countries, camera, beyond, DEFAULT_HIT_OPTIONS, coverage)).toEqual({
      kind: 'none',
    });
    // Inside the coverage nothing changes.
    const deu = mapToScreen(camera, get('DEU').labelPoint);
    expect(hitTest(europe.countries, camera, deu, DEFAULT_HIT_OPTIONS, coverage)).toEqual({
      kind: 'country',
      id: 'DEU',
      via: 'geometry',
    });
  });

  it('returns none in the Atlantic far from any coast', () => {
    const camera = initialCamera(desktop);
    // ~ 45°N 20°W: open ocean between Iberia and the Azores.
    const atlantic = mapToScreen(camera, [175, 700]);
    expect(hitTest(europe.countries, camera, atlantic)).toEqual({ kind: 'none' });
  });

  it('selects Malta by tolerance 1 px off its coast when zoomed in', () => {
    const mlt = get('MLT');
    const k = 20;
    expect(needsMarker(mlt, k, DEFAULT_HIT_OPTIONS)).toBe(false);
    // The easternmost vertex, then 1 px further east (open sea).
    const east = mlt.polygons
      .flat(2)
      .reduce((best, p) => (p[0] > best[0] ? p : best), [-Infinity, 0] as Point);
    const camera: Camera = { k, x: 640 - east[0] * k, y: 400 - east[1] * k };
    expect(hitTest(europe.countries, camera, [641, 400])).toEqual({
      kind: 'country',
      id: 'MLT',
      via: 'tolerance',
    });
  });
});

describe('zoomToFocus', () => {
  const limits = limitsFor([0, 0, 1000, 850], desktop);

  it('zooms in at least 2× and centres the focus', () => {
    const camera = fitBounds([0, 0, 1000, 850], desktop, 0);
    const focus = [500, 400, 520, 410] as const;
    const z = zoomToFocus(camera, focus, limits, desktop)!;
    expect(z.k).toBeGreaterThanOrEqual(camera.k * 2);
    const [cx, cy] = mapToScreen(z, [510, 405]);
    expect(cx).toBeCloseTo(640, 0);
    expect(cy).toBeCloseTo(400, 0);
  });

  it('returns null when the camera cannot zoom in any further', () => {
    const camera: Camera = { k: limits.maxK, x: -500 * limits.maxK + 640, y: -400 * limits.maxK };
    expect(zoomToFocus(camera, [500, 400, 501, 401], limits, desktop)).toBeNull();
  });
});

describe('hidden markers (showMarkers: false)', () => {
  const hidden = { ...DEFAULT_HIT_OPTIONS, showMarkers: false };

  it('selects the container by geometry where a hidden microstate marker would be', () => {
    const camera = initialCamera(phone);
    // 1 px from the Vatican (0.01 px wide here): a real finger cannot hit its polygon.
    const [vx, vy] = mapToScreen(camera, get('VAT').labelPoint);
    expect(hitTest(europe.countries, camera, [vx + 1, vy], hidden)).toEqual({
      kind: 'country',
      id: 'ITA',
      via: 'geometry',
    });
  });

  it('creates no invisible ambiguous zone at sea either (coast tolerance near a hidden microstate)', () => {
    const camera = initialCamera(phone);
    const [vx, vy] = mapToScreen(camera, get('VAT').labelPoint);
    // Tyrrhenian Sea off Rome, within coast tolerance of both Italy and the Vatican.
    expect(hitTest(europe.countries, camera, [vx - 7, vy], hidden)).toEqual({
      kind: 'country',
      id: 'ITA',
      via: 'tolerance',
    });
  });

  it('keeps coast tolerance for a small country alone at sea (Malta)', () => {
    const camera = initialCamera(phone);
    const mlt = get('MLT');
    const east = mlt.polygons
      .flat(2)
      .reduce((best, p) => (p[0] > best[0] ? p : best), [-Infinity, 0] as Point);
    const [ex, ey] = mapToScreen(camera, east);
    expect(hitTest(europe.countries, camera, [ex + 3, ey], hidden)).toEqual({
      kind: 'country',
      id: 'MLT',
      via: 'tolerance',
    });
  });

  it('creates no invisible ambiguous zone around a hidden marker', () => {
    const camera = initialCamera(phone);
    const [vx, vy] = mapToScreen(camera, get('VAT').labelPoint);
    expect(hitTest(europe.countries, camera, [vx + 15, vy], hidden)).toEqual({
      kind: 'country',
      id: 'ITA',
      via: 'geometry',
    });
    // Visible markers keep the S2 behaviour.
    expect(hitTest(europe.countries, camera, [vx + 15, vy]).kind).toBe('ambiguous');
  });
});

describe('markersVisible / minKForMarkers', () => {
  const policy = { maxVisibleSpan: 219 };

  it('shows markers only once the shorter viewport side spans at most maxVisibleSpan', () => {
    expect(markersVisible(policy, 0.6, phone)).toBe(false);
    expect(markersVisible(policy, 1.8, phone)).toBe(true);
    expect(markersVisible('always', 0.01, phone)).toBe(true);
  });

  it('gives the zoom from which markers appear', () => {
    expect(minKForMarkers(policy, phone)).toBeCloseTo(390 / 219);
    expect(minKForMarkers('always', phone)).toBe(0);
    expect(markersVisible(policy, minKForMarkers(policy, phone), phone)).toBe(true);
  });
});
