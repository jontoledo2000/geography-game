import { describe, expect, it } from 'vitest';
import { ringArea } from '../core/geo/geometry.ts';
import { polygonsToSvgPath } from '../core/geo/svgPath.ts';
import type { MapDataset, Point } from '../core/geo/types.ts';
import { europe } from './europe.ts';

/**
 * Guards against countries silently disappearing and against geometry that would render wrongly
 * (spikes from projection/antimeridian bugs, degenerate rings, invalid paths). Visual counterpart:
 * data-pipeline/reports/europe.preview.svg (`npm run data:preview`).
 */

// Every shape in coverage, GameSet members and context alike. Update deliberately.
const EXPECTED_IDS =
  `ALA ALB AND ARM AUT AZE BEL BGR BIH BLR CAN CHE CYP CZE DEU DNK DZA EGY ESP EST
FIN FRA FRO GBR GEO GGY GIB GRC GRL HRV HUN IMN IRL IRN IRQ ISL ISR ITA JEY JOR KAZ LBN LBY LIE LTU
LUX LVA MAR MCO MDA MKD MLT MNE NLD NOR POL PRT PSE ROU RUS SAU SMR SRB SVK SVN SWE SYR TKM TUN TUR
UKR VAT XKX`.split(/\s+/);

/** Longest legitimate edge today is 8.2 units (≈ 56 km); a spike is far longer. */
const MAX_EDGE_UNITS = 25;

const onCoverageEdge = (d: MapDataset, [x, y]: Point) =>
  x <= 1e-3 || y <= 1e-3 || x >= d.width - 1e-3 || y >= d.height - 1e-3;

/** Edges longer than `max`, except those running along the clipped coverage boundary. */
function longEdges(d: MapDataset, max: number): string[] {
  const found: string[] = [];
  for (const c of d.countries) {
    for (const polygon of c.polygons) {
      for (const ring of polygon) {
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length]!;
          if (onCoverageEdge(d, a) && onCoverageEdge(d, b)) return;
          const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (length > max) found.push(`${c.id} ${length.toFixed(1)} at ${a.join(',')}`);
        });
      }
    }
  }
  return found;
}

describe('dataset anomalies', () => {
  it('contains exactly the expected countries (none missing, none unexpected)', () => {
    expect(europe.countries.map((c) => c.id).sort()).toEqual([...EXPECTED_IDS].sort());
  });

  it('has no spikes: no edge longer than 25 units away from the coverage boundary', () => {
    expect(longEdges(europe, MAX_EDGE_UNITS)).toEqual([]);
  });

  it('detects a spike when one is injected (the check works)', () => {
    const fra = europe.countries.find((c) => c.id === 'FRA')!;
    const [exterior, ...holes] = fra.polygons[0]!;
    const spiked = [...exterior!.slice(0, 10), [900, 100] as Point, ...exterior!.slice(10)];
    const broken: MapDataset = {
      ...europe,
      countries: [{ ...fra, polygons: [[spiked, ...holes], ...fra.polygons.slice(1)] }],
    };
    expect(longEdges(broken, MAX_EDGE_UNITS).length).toBeGreaterThan(0);
  });

  it('has no degenerate rings (fewer than 3 vertices or zero area)', () => {
    const bad: string[] = [];
    for (const c of europe.countries) {
      c.polygons.flat().forEach((ring, i) => {
        if (ring.length < 3 || ringArea(ring) === 0) bad.push(`${c.id} ring ${i}`);
      });
    }
    expect(bad).toEqual([]);
  });

  it('renders a valid, non-empty SVG path for every country', () => {
    for (const c of europe.countries) {
      const d = polygonsToSvgPath(c.polygons);
      expect(d, c.id).toMatch(/^M[-\d.]+,[-\d.]+/);
      expect(d, c.id).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
});
