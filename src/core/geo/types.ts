/**
 * Planar map model. All coordinates are in "map units": already projected by
 * the data pipeline, origin top-left, y growing downwards.
 */
export type Point = readonly [x: number, y: number];

/** Closed implicitly: the first point is not repeated at the end. */
export type Ring = readonly Point[];

/** `[exterior, ...holes]`. Exterior rings have positive `ringArea`, holes negative. */
export type Polygon = readonly Ring[];

export type BBox = readonly [minX: number, minY: number, maxX: number, maxY: number];

export type CountryStatus = 'sovereign' | 'partially_recognized' | 'territory';

export interface CountryShape {
  /** ISO 3166-1 alpha-3, or a documented exception (e.g. `XKX` for Kosovo). */
  readonly id: string;
  /** English display name (interim, until i18n data lands). */
  readonly name: string;
  readonly status: CountryStatus;
  /** For territories: the state responsible for them, so game rules can decide how to score a click. */
  readonly sovereignId?: string;
  /** Natural Earth `ADM0_A3` codes whose geometry was merged into this shape (provenance). */
  readonly sourceIds: readonly string[];
  readonly polygons: readonly Polygon[];
  readonly bbox: BBox;
  /** Point guaranteed inside the largest polygon (pole of inaccessibility). */
  readonly labelPoint: Point;
  /**
   * Spherical area of the unsimplified source features that reach the coverage, each counted in
   * full (not clipped). Source geometry, not official area: see data-pipeline/README.md.
   */
  readonly areaKm2: number;
}

export interface MapProjection {
  /** Spherical Lambert azimuthal equal-area as implemented by d3-geo (not EPSG:3035). */
  readonly type: 'd3.geoAzimuthalEqualArea';
  /** d3 `rotate` ([λ, φ] in degrees); the projection centre is (-λ, -φ). */
  readonly rotate: readonly [number, number];
  /** d3 `scale`: map units per Earth radius. */
  readonly scale: number;
  readonly translate: readonly [number, number];
  /** Kilometres per map unit at the projection centre (equal-area: exact for areas everywhere). */
  readonly kmPerUnit: number;
}

export interface MapDataset {
  readonly schemaVersion: 1;
  readonly region: 'europe';
  readonly source: {
    readonly name: string;
    readonly version: string;
    readonly url: string;
    readonly sha256: string;
  };
  readonly projection: MapProjection;
  /**
   * Coverage is the projected rectangle [0, 0, width, height]: geometry outside it is clipped.
   * It is derived from geographic anchors (see data-pipeline/europe.config.ts).
   */
  readonly width: number;
  readonly height: number;
  /** Default camera framing in map units. Independent from (and smaller than) coverage. */
  readonly initialView: BBox;
  readonly countries: readonly CountryShape[];
}
