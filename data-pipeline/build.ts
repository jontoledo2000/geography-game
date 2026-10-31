import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { geoArea, geoAzimuthalEqualArea, geoStream, type GeoProjection } from 'd3-geo';
import type { Feature, FeatureCollection, MultiPolygon, Polygon as GeoPolygon } from 'geojson';
import polylabel from 'polylabel';
import { merge } from 'topojson-client';
import { topology } from 'topojson-server';
import { presimplify, simplify } from 'topojson-simplify';
import type {
  GeometryCollection,
  MultiPolygon as TopoMultiPolygon,
  Objects,
  Polygon as TopoPolygon,
  Topology as GenericTopology,
} from 'topojson-specification';

type Topology = GenericTopology<Objects<{ id: string }>>;
import { bboxOf, pointToSegmentDistance, polygonArea } from '../src/core/geo/geometry.ts';
import type {
  BBox,
  CountryShape,
  MapDataset,
  Point,
  Polygon,
  Ring,
} from '../src/core/geo/types.ts';
import { europeConfig, type GeoAnchor } from './europe.config.ts';
import { fetchSource } from './fetch.ts';
import { cleanRing, ringsToPolygons } from './rings.ts';
import { naturalEarthCountries10m as source } from './sources.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = join(ROOT, 'src', 'data', 'europe.json');
const REPORT = join(ROOT, 'data-pipeline', 'reports', 'europe.report.json');

const SOVEREIGN_TYPES = new Set(['Sovereign country', 'Country', 'Sovereignty']);
const cfg = europeConfig;

interface NeProps {
  ADM0_A3: string;
  ISO_A3_EH: string;
  NAME_EN: string;
  TYPE: string;
  SOVEREIGNT: string;
  ADMIN: string;
}
type NeFeature = Feature<GeoPolygon | MultiPolygon, NeProps>;

interface SourcePart {
  id: string;
  adm: string;
  feature: NeFeature;
  polygons: Polygon[];
}

function resolveId(p: NeProps): string {
  const id = cfg.idOverrides[p.ADM0_A3] ?? (p.ISO_A3_EH !== '-99' ? p.ISO_A3_EH : undefined);
  if (!id) throw new Error(`No id for ${p.ADM0_A3} (${p.NAME_EN}): add an idOverride`);
  return id;
}

function round(n: number, decimals = cfg.coordinateDecimals): number {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

function anchorsBBox(
  project: (p: [number, number]) => [number, number] | null,
  anchors: readonly GeoAnchor[],
): BBox {
  const points: Point[] = anchors.map((a) => {
    const p = project([a.lon, a.lat]);
    if (!p) throw new Error(`Anchor ${a.name} cannot be projected`);
    return p;
  });
  return bboxOf([[points]]);
}

function expand([x0, y0, x1, y1]: BBox, ratio: number): BBox {
  const m = ratio * Math.max(x1 - x0, y1 - y0);
  return [x0 - m, y0 - m, x1 + m, y1 + m];
}

/** Projects + clips a feature through d3's stream API and collects the output rings. */
function projectRings(feature: NeFeature, projection: GeoProjection): number[][][] {
  const rings: number[][][] = [];
  let ring: number[][] | null = null;
  geoStream(
    feature,
    projection.stream({
      point: (x, y) => ring?.push([x, y]),
      lineStart: () => (ring = []),
      lineEnd: () => {
        if (ring?.length) rings.push(ring);
        ring = null;
      },
      polygonStart: () => {},
      polygonEnd: () => {},
      sphere: () => {},
    }),
  );
  return rings;
}

function cleanPolygons(rings: readonly (readonly (readonly number[])[])[]): Polygon[] {
  const cleaned = rings
    .map((r) => cleanRing(r, cfg.coordinateDecimals))
    .filter((r): r is Ring => r !== null);
  return ringsToPolygons(cleaned);
}

function vertexCount(polygons: readonly Polygon[]): number {
  return polygons.reduce((n, poly) => n + poly.reduce((m, ring) => m + ring.length, 0), 0);
}

function totalArea(polygons: readonly Polygon[]): number {
  return polygons.reduce((a, p) => a + polygonArea(p), 0);
}

/**
 * Directed Hausdorff distance (map units): the farthest any original vertex lies from the
 * simplified boundary. Bbox-pruned brute force; fine for a build step.
 */
function maxVertexDeviation(original: readonly Polygon[], simplified: readonly Polygon[]): number {
  const segments: [Point, Point, BBox][] = [];
  for (const ring of simplified.flat()) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      segments.push([
        a,
        b,
        [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])],
      ]);
    });
  }
  let worst = 0;
  for (const p of original.flat(2)) {
    let best = Infinity;
    for (const [a, b, [x0, y0, x1, y1]] of segments) {
      // Lower bound from the segment bbox: skip segments that cannot beat the current best.
      const dx = Math.max(x0 - p[0], 0, p[0] - x1);
      const dy = Math.max(y0 - p[1], 0, p[1] - y1);
      if (dx >= best || dy >= best) continue;
      best = Math.min(best, pointToSegmentDistance(p, a, b));
      if (best === 0) break;
    }
    worst = Math.max(worst, best);
  }
  return worst;
}

function toGeoJsonPolygons(polygons: readonly Polygon[]): MultiPolygon {
  return {
    type: 'MultiPolygon',
    coordinates: polygons.map((poly) =>
      poly.map((ring) => [...ring.map((p) => [...p]), [...ring[0]!]]),
    ),
  };
}

/** Each ring of a topology geometry as a list of absolute arc indices. */
function ringArcs(geom: TopoPolygon | TopoMultiPolygon): number[][] {
  const rings = geom.type === 'Polygon' ? geom.arcs : geom.arcs.flat();
  return rings.map((ring) => ring.map((i) => (i < 0 ? ~i : i)));
}

/** Unsigned planar area of a ring rebuilt from (unquantized) topology arcs. */
function ringAreaFromArcs(topo: Topology, arcs: readonly number[]): number {
  const points: Point[] = arcs.flatMap((i) => topo.arcs[i]!.map(([x, y]) => [x!, y!] as const));
  return Math.abs(polygonArea([points]));
}

async function main(): Promise<void> {
  const sourcePath = await fetchSource(source);
  const fc = JSON.parse(await readFile(sourcePath, 'utf8')) as FeatureCollection<
    GeoPolygon | MultiPolygon,
    NeProps
  >;

  // 1. Projection fitted so the coverage anchors (plus margin) span `width` map units.
  const unit = geoAzimuthalEqualArea()
    .rotate([...cfg.rotate])
    .scale(1)
    .translate([0, 0]);
  const [cx0, cy0, cx1, cy1] = expand(
    anchorsBBox(unit, cfg.coverageAnchors),
    cfg.coverageMarginRatio,
  );
  const scale = cfg.width / (cx1 - cx0);
  const width = cfg.width;
  const height = round((cy1 - cy0) * scale);
  const translate: [number, number] = [-cx0 * scale, -cy0 * scale];
  const projection = geoAzimuthalEqualArea()
    .rotate([...cfg.rotate])
    .scale(scale)
    .translate(translate)
    .precision(0.01)
    .clipExtent([
      [0, 0],
      [width, height],
    ]);
  const kmPerUnit = cfg.earthRadiusKm / scale;

  // 2. Project, clip and clean every source feature; keep those inside coverage.
  const parts: SourcePart[] = [];
  for (const feature of fc.features as NeFeature[]) {
    const polygons = cleanPolygons(projectRings(feature, projection));
    if (polygons.length === 0) continue;
    parts.push({
      id: resolveId(feature.properties),
      adm: feature.properties.ADM0_A3,
      feature,
      polygons,
    });
  }

  const byId = new Map<string, SourcePart[]>();
  for (const part of parts) byId.set(part.id, [...(byId.get(part.id) ?? []), part]);

  // 3. Guard rails: merges and statuses must be explicit decisions.
  const errors: string[] = [];
  for (const [id, group] of byId) {
    const adms = group.map((g) => g.adm).sort();
    const expected = cfg.expectedMerges[id];
    // Parts outside coverage (e.g. Baikonur) are clipped away, so only presence of unexpected parts is an error.
    const unexpected = adms.filter((adm) => !(expected ?? [id]).includes(adm));
    if (group.length > 1 && unexpected.length) {
      errors.push(`Unexpected merge into ${id}: ${unexpected.join(', ')} (add to expectedMerges)`);
    }
    const primary = group.find((g) => g.adm === id) ?? group[0]!;
    const p = primary.feature.properties;
    const flagged = !SOVEREIGN_TYPES.has(p.TYPE) || p.SOVEREIGNT !== p.ADMIN;
    if (flagged && !(id in cfg.statusOverrides) && !cfg.reviewedSovereign.includes(id)) {
      errors.push(
        `${id} (${p.NAME_EN}): NE TYPE="${p.TYPE}", SOVEREIGNT="${p.SOVEREIGNT}" — decide its status in europe.config.ts`,
      );
    }
  }
  if (errors.length) throw new Error(`Configuration errors:\n- ${errors.join('\n- ')}`);

  // 4. Topology over the projected plane: shared borders become single arcs.
  const objects: FeatureCollection<MultiPolygon, { id: string }> = {
    type: 'FeatureCollection',
    features: parts.map((p) => ({
      type: 'Feature',
      properties: { id: p.id },
      geometry: toGeoJsonPolygons(p.polygons),
    })),
  };
  const areaKm2 = new Map(
    [...byId].map(([id, group]) => [
      id,
      group.reduce((a, g) => a + geoArea(g.feature), 0) * cfg.earthRadiusKm ** 2,
    ]),
  );

  const topo = presimplify(topology({ countries: objects }) as Topology) as Topology;
  const collection = topo.objects['countries'] as GeometryCollection<{ id: string }>;
  const geometries = collection.geometries as (
    TopoPolygon<{ id: string }> | TopoMultiPolygon<{ id: string }>
  )[];

  // Protection (weight = Infinity keeps a vertex), applied to whole arcs so shared borders stay
  // identical on both sides: (a) every arc of small countries, (b) every arc of small rings, so
  // islands and enclaves can be simplified away by neither the country nor its neighbour.
  const protectedIds = [...areaKm2]
    .filter(([, a]) => a < cfg.simplification.protectBelowKm2)
    .map(([id]) => id);
  const smallRingUnits = cfg.simplification.protectRingsBelowKm2 / kmPerUnit ** 2;
  const protectedArcs = new Set<number>();
  for (const geom of geometries) {
    const whole = protectedIds.includes(geom.properties!.id);
    for (const arcs of ringArcs(geom)) {
      if (whole || ringAreaFromArcs(topo, arcs) < smallRingUnits)
        arcs.forEach((i) => protectedArcs.add(i));
    }
  }
  for (const i of protectedArcs) for (const point of topo.arcs[i]!) point[2] = Infinity;

  // Reference geometry for metrics: merged (internal borders dissolved) but not simplified.
  const geometriesOf = (id: string) => geometries.filter((g) => g.properties!.id === id);
  const unsimplified = new Map(
    [...byId.keys()].map((id) => [
      id,
      cleanPolygons(merge(topo, geometriesOf(id)).coordinates.flat()),
    ]),
  );
  const simplified = simplify(topo, cfg.simplification.minWeight);

  // 5. Rebuild each country (merging parts dissolves internal borders) and compute metadata.
  const countries: CountryShape[] = [];
  const report: Record<string, unknown>[] = [];
  for (const [id, group] of [...byId].sort(([a], [b]) => a.localeCompare(b))) {
    const merged = merge(simplified, geometriesOf(id));
    const polygons = cleanPolygons(merged.coordinates.flat()).sort(
      (a, b) => polygonArea(b) - polygonArea(a),
    );
    const before = unsimplified.get(id)!;
    if (polygons.length === 0) throw new Error(`${id}: simplification removed every polygon`);

    const primary = group.find((g) => g.adm === id) ?? group[0]!;
    const label = polylabel(
      polygons[0]!.map((ring) => ring.map((p) => [...p])),
      0.001,
    );
    const sovereignId = cfg.sovereignIds[id];
    countries.push({
      id,
      name: primary.feature.properties.NAME_EN,
      status: cfg.statusOverrides[id] ?? 'sovereign',
      ...(sovereignId ? { sovereignId } : {}),
      sourceIds: group.map((g) => g.adm).sort(),
      polygons,
      bbox: bboxOf(polygons),
      labelPoint: [round(label[0]), round(label[1])],
      areaKm2: round(areaKm2.get(id)!, 2),
    });

    const areaBefore = totalArea(before);
    const areaAfter = totalArea(polygons);
    report.push({
      id,
      areaKm2: round(areaKm2.get(id)!, 2),
      // Coverage clipping, not rounding noise: needs both a relative and an absolute difference.
      clipped: (() => {
        const diff = Math.abs(areaBefore * kmPerUnit ** 2 - areaKm2.get(id)!);
        return diff / areaKm2.get(id)! > 0.005 && diff > 1;
      })(),
      protected: protectedIds.includes(id),
      verticesBefore: vertexCount(before),
      verticesAfter: vertexCount(polygons),
      polygonsBefore: before.length,
      polygonsAfter: polygons.length,
      projectedAreaBefore: round(areaBefore, 6),
      projectedAreaAfter: round(areaAfter, 6),
      areaDeviationPct: round(((areaAfter - areaBefore) / areaBefore) * 100, 3),
      maxVertexDeviationKm: round(maxVertexDeviation(before, polygons) * kmPerUnit, 3),
    });
  }

  // 6. Initial view, independent from coverage.
  const [vx0, vy0, vx1, vy1] = expand(
    anchorsBBox(projection, cfg.initialViewAnchors),
    cfg.initialViewMarginRatio,
  );
  const initialView: BBox = [
    round(Math.max(0, vx0)),
    round(Math.max(0, vy0)),
    round(Math.min(width, vx1)),
    round(Math.min(height, vy1)),
  ];

  const dataset: MapDataset = {
    schemaVersion: 1,
    region: 'europe',
    source: { name: source.name, version: source.version, url: source.url, sha256: source.sha256 },
    projection: {
      type: 'd3.geoAzimuthalEqualArea',
      rotate: cfg.rotate,
      scale: round(scale, 6),
      translate: [round(translate[0], 6), round(translate[1], 6)],
      kmPerUnit: round(kmPerUnit, 6),
    },
    width,
    height,
    initialView,
    countries,
  };

  const json = JSON.stringify(dataset);
  const gzipBytes = gzipSync(json).byteLength;
  await writeFile(OUTPUT, json);
  await mkdir(dirname(REPORT), { recursive: true });
  const totals = {
    countries: countries.length,
    verticesBefore: report.reduce((n, r) => n + (r['verticesBefore'] as number), 0),
    verticesAfter: report.reduce((n, r) => n + (r['verticesAfter'] as number), 0),
    bytes: json.length,
    gzipBytes,
    kmPerUnit: round(kmPerUnit, 4),
    width,
    height,
    simplification: cfg.simplification,
  };
  await writeFile(
    REPORT,
    JSON.stringify({ source: source.version, totals, countries: report }, null, 2) + '\n',
  );
  console.log(`[build] ${JSON.stringify(totals)}`);
}

await main();
