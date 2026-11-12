import type { ReactNode } from 'react';

/**
 * Regional emblems (S7 Expedición): one family of small illustrations, a circle on a 64 grid with an
 * ink outline, one regional fill and at most one accent, a geographic motif of the region (never a
 * monument or a flag). Static SVG: no animation, nothing drawn over the map.
 *
 * - normal: the illustration in colour;
 * - locked: muted, no accent;
 * - sealed: drawn in stamp ink (a completed stage);
 * - gold: drawn in gold ink (a mastered stage).
 *
 * Illustration colours are fixed (they carry their own light fill, readable on both themes).
 */
export type EmblemState = 'normal' | 'locked' | 'sealed' | 'gold';

const INK = '#10222d';
const SEAL = '#0e6f40';
const GOLD = '#b07d00';

interface Palette {
  readonly ink: string;
  readonly fill: string;
  readonly accent: string;
  readonly ground: string;
}

function paletteOf(base: { fill: string; accent: string }, state: EmblemState): Palette {
  // Stamp ink on a pale ground, so a sealed emblem reads on light and dark backgrounds alike.
  if (state === 'sealed') return { ink: SEAL, fill: 'none', accent: 'none', ground: '#e3f6eb' };
  if (state === 'gold') return { ink: GOLD, fill: 'none', accent: 'none', ground: '#fff1c2' };
  if (state === 'locked')
    return { ink: INK, fill: '#b9c8c2', accent: '#b9c8c2', ground: '#e4ece8' };
  return { ink: INK, fill: base.fill, accent: base.accent, ground: base.fill };
}

/** Anclas: an anchor, the five large countries that hold the map in place. */
function anchor(c: Palette) {
  return (
    <>
      <circle
        cx="32"
        cy="17"
        r="4"
        fill={c.accent === 'none' ? 'none' : '#ffb627'}
        stroke={c.ink}
        strokeWidth="3"
      />
      <path
        d="M32 21v26M24 27h16M18 37c2 8 8 11 14 11s12-3 14-11"
        fill="none"
        stroke={c.ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M15 37l3-3 3 4M49 37l-3-3-3 4"
        fill="none"
        stroke={c.ink}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

/** Atlántico: a lighthouse and the swell, the Atlantic façade. */
function lighthouse(c: Palette) {
  const lit = c.accent !== 'none' && c.accent !== '#b9c8c2';
  return (
    <>
      {lit && (
        <path d="M22 19l-6-3M42 19l6-3" stroke="#ffb627" strokeWidth="3" strokeLinecap="round" />
      )}
      <path
        d="M27 44l2-21h6l2 21z"
        fill={c.fill === 'none' ? 'none' : '#ffffff'}
        stroke={c.ink}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {lit && <path d="M28.6 31h6.8l.6 6h-8z" fill="#f05a47" />}
      <path
        d="M10 48c4-3 8-3 12 0s8 3 12 0 8-3 12 0 6 2 8 1"
        fill="none"
        stroke={c.ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  );
}

/** Centro: the Alps and the Danube, the heart of the continent. */
function mountains(c: Palette) {
  const coloured = c.accent !== 'none' && c.accent !== '#b9c8c2';
  return (
    <>
      <path
        d="M11 45l14-20 8 10 8-14 13 24z"
        fill={coloured ? '#1fa463' : c.fill}
        stroke={c.ink}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {coloured && (
        <path
          d="M41 21l-5 8.5 5-2.5 4.5 3z"
          fill="#ffffff"
          stroke={c.ink}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
      <path
        d="M13 52c8-4 14 2 22-1s12-4 17-2"
        fill="none"
        stroke={coloured ? '#0b3c5d' : c.ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  );
}

/** The section exam and any unit without its own emblem: a compass rose. */
function rose(c: Palette) {
  const coloured = c.accent !== 'none' && c.accent !== '#b9c8c2';
  return (
    <>
      <path
        d="M32 12l5 15 15 5-15 5-5 15-5-15-15-5 15-5z"
        fill={coloured ? '#ffb627' : c.fill}
        stroke={c.ink}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="3" fill={c.ink} />
    </>
  );
}

const MOTIFS: Readonly<
  Record<
    string,
    { readonly fill: string; readonly accent: string; readonly motif: (c: Palette) => ReactNode }
  >
> = {
  anchors: { fill: '#ffe3a3', accent: '#ffb627', motif: anchor },
  atlantic: { fill: '#cde7ee', accent: '#f05a47', motif: lighthouse },
  central: { fill: '#d6eedd', accent: '#1fa463', motif: mountains },
};
const ROSE = { fill: '#fff1c2', accent: '#ffb627', motif: rose };

/**
 * A region's motif drawn in one ink only (the stamp of the passport), on the same 64 grid as the
 * emblem; `unitId` null or unknown gives the compass rose.
 */
export function inkMotif(unitId: string | null, ink: string): ReactNode {
  const base = (unitId && MOTIFS[unitId]) || ROSE;
  return base.motif({ ink, fill: 'none', accent: 'none', ground: 'none' });
}

export function Emblem({
  unitId,
  state = 'normal',
  size = 48,
  label,
}: {
  /** Didactic group id (`anchors`, `atlantic`, `central`); anything else gets the compass rose. */
  unitId: string | null;
  state?: EmblemState;
  size?: number;
  label?: string;
}) {
  const base = (unitId && MOTIFS[unitId]) || ROSE;
  const c = paletteOf(base, state);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      focusable="false"
      className={`emblem emblem--${state}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <circle cx="32" cy="32" r="29" fill={c.ground} stroke={c.ink} strokeWidth="3" />
      {(state === 'sealed' || state === 'gold') && (
        <circle
          cx="32"
          cy="32"
          r="24"
          fill="none"
          stroke={c.ink}
          strokeWidth="1.2"
          strokeDasharray={state === 'gold' ? '2 2' : undefined}
        />
      )}
      {base.motif(c)}
    </svg>
  );
}
