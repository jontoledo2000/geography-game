import type { CountryStatus } from '../src/core/geo/types.ts';

export interface GeoAnchor {
  readonly name: string;
  readonly lon: number;
  readonly lat: number;
}

/**
 * Europe dataset configuration. Every geopolitical choice here is explained in
 * docs/geo/europa-territorios.md — keep both in sync.
 */
export const europeConfig = {
  /** d3 rotate: projection centred on 10°E 52°N (same centre as ETRS89-LAEA, but spherical). */
  rotate: [-10, -52] as const,
  /** Map units across the coverage rectangle. */
  width: 1000,
  coordinateDecimals: 3,
  /** Mean Earth radius (IUGG), km: converts d3 steradians and radians to km. */
  earthRadiusKm: 6371.0088,

  /** Coverage = projected bbox of these points + margin. Islands must never fall outside. */
  coverageAnchors: [
    { name: 'Azores (Flores, W)', lon: -31.3, lat: 39.4 },
    { name: 'Canaries (El Hierro, SW)', lon: -18.2, lat: 27.6 },
    { name: 'Madeira', lon: -17.0, lat: 32.7 },
    { name: 'Iceland (W)', lon: -24.6, lat: 65.5 },
    { name: 'Svalbard (N)', lon: 20.0, lat: 80.8 },
    { name: 'Novaya Zemlya (N)', lon: 68.5, lat: 76.9 },
    { name: 'Ural (Yekaterinburg)', lon: 60.6, lat: 56.8 },
    { name: 'Caspian (Baku)', lon: 49.9, lat: 40.4 },
    { name: 'Cyprus (E)', lon: 34.6, lat: 35.7 },
    { name: 'Crete / Gavdos (S)', lon: 24.1, lat: 34.8 },
  ] satisfies GeoAnchor[],
  coverageMarginRatio: 0.02,

  /** Initial camera framing: continental Europe from Iceland to the Volga, Cyprus to North Cape. */
  initialViewAnchors: [
    { name: 'Iceland (W)', lon: -24.6, lat: 65.5 },
    { name: 'Portugal (SW)', lon: -9.5, lat: 37.0 },
    { name: 'Gibraltar', lon: -5.4, lat: 36.0 },
    { name: 'Crete (S)', lon: 24.1, lat: 34.8 },
    { name: 'Cyprus (E)', lon: 34.6, lat: 35.7 },
    { name: 'Volgograd', lon: 44.5, lat: 48.7 },
    { name: 'North Cape', lon: 25.8, lat: 71.2 },
  ] satisfies GeoAnchor[],
  initialViewMarginRatio: 0.03,

  /** Natural Earth ADM0_A3 → our id, when ISO_A3_EH is missing (-99) or must be overridden. */
  idOverrides: {
    KOS: 'XKX',
    CYN: 'CYP',
    CNM: 'CYP',
    ESB: 'CYP',
    WSB: 'CYP',
  } as Readonly<Record<string, string>>,

  /** Ids built from several source features (NE ADM0_A3). Any other merge is a build error. */
  expectedMerges: {
    CYP: ['CYP', 'CYN', 'CNM', 'ESB', 'WSB'],
    KAZ: ['KAZ', 'KAB'],
  } as Readonly<Record<string, readonly string[]>>,

  /** Default status is 'sovereign'. Features NE marks as non-sovereign must appear here or in reviewedSovereign. */
  statusOverrides: {
    XKX: 'partially_recognized',
    PSE: 'partially_recognized',
    ESH: 'territory',
    ALA: 'territory',
    FRO: 'territory',
    GRL: 'territory',
    GIB: 'territory',
    IMN: 'territory',
    JEY: 'territory',
    GGY: 'territory',
  } as Readonly<Record<string, CountryStatus>>,

  /** NE flags these as non-sovereign (TYPE "Disputed"…), reviewed and kept as sovereign UN members. */
  reviewedSovereign: ['ISR'] as readonly string[],

  sovereignIds: {
    ALA: 'FIN',
    FRO: 'DNK',
    GRL: 'DNK',
    GIB: 'GBR',
    IMN: 'GBR',
    JEY: 'GBR',
    GGY: 'GBR',
  } as Readonly<Record<string, string>>,

  simplification: {
    /** Visvalingam minimum triangle area, in map units². Tuned against the fidelity report. */
    minWeight: 0.02,
    /** Shapes smaller than this keep every vertex (microstates, small islands states). */
    protectBelowKm2: 3000,
    /** Rings (islands, enclaves) smaller than this keep every vertex, so they can never vanish. */
    protectRingsBelowKm2: 50,
  },
};
