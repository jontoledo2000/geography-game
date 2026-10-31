/** Fraction of the coverage width over which land fades into the sea at the coverage edges. */
const FADE = 0.03;

/**
 * Geometry is clipped to the coverage rectangle, so land would end in straight cuts where the
 * viewport shows beyond it (e.g. a phone in portrait). Fading the edges into the sea hides them.
 * Each band starts a bit outside the coverage (solid) so the border strokes along the cut, which
 * straddle the edge, are covered too. Drawn in map units inside the camera transform.
 */
export function CoverageFade({ width, height }: { width: number; height: number }) {
  const f = width * FADE;
  const out = f / 3;
  const solidUntil = String(out / (f + out) + 0.1);
  const stops = (
    <>
      <stop offset="0" className="map__fade-solid" />
      <stop offset={solidUntil} className="map__fade-solid" />
      <stop offset="1" className="map__fade-clear" />
    </>
  );
  return (
    <g>
      <defs>
        <linearGradient id="fade-down" x1="0" y1="0" x2="0" y2="1">
          {stops}
        </linearGradient>
        <linearGradient id="fade-up" x1="0" y1="1" x2="0" y2="0">
          {stops}
        </linearGradient>
        <linearGradient id="fade-right" x1="0" y1="0" x2="1" y2="0">
          {stops}
        </linearGradient>
        <linearGradient id="fade-left" x1="1" y1="0" x2="0" y2="0">
          {stops}
        </linearGradient>
      </defs>
      <rect x={-out} y={-out} width={width + 2 * out} height={f + out} fill="url(#fade-down)" />
      <rect x={-out} y={height - f} width={width + 2 * out} height={f + out} fill="url(#fade-up)" />
      <rect x={-out} y={-out} width={f + out} height={height + 2 * out} fill="url(#fade-right)" />
      <rect
        x={width - f}
        y={-out}
        width={f + out}
        height={height + 2 * out}
        fill="url(#fade-left)"
      />
    </g>
  );
}
