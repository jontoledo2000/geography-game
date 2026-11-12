import { useId } from 'react';
import { inkMotif } from './Emblem.tsx';

/**
 * A passport stamp (S7 Expedición): a rubber stamp, a ring of text (section · stage · where), the
 * region's motif in ink and a band with the state. Shared by the end of a stage and the passport in
 * Perfil. `pending` is the empty slot: a dotted ring with the motif faint.
 *
 * Ink colours are fixed: the stamp always sits on the passport's paper, in both themes.
 */
export type StampState = 'pending' | 'earned' | 'gold';

const INK: Readonly<Record<StampState, string>> = {
  earned: '#0e6f40',
  gold: '#855a00',
  pending: '#8a7a55',
};

export function PassportStamp({
  unitId,
  state,
  top,
  bottom,
  band,
  size,
  label,
  className,
}: {
  /** Didactic group id; null (or unknown) for the compass rose of a section. */
  unitId: string | null;
  state: StampState;
  /** Text along the top of the ring and, upright, along its bottom (upper-cased by the stamp). */
  top?: string;
  bottom?: string;
  band?: string;
  size: number;
  /** Accessible name; without it the stamp is decorative. */
  label?: string;
  className?: string;
}) {
  // Ids for the ring path, the clip and the shine, safe inside url(#…).
  const id = `stamp${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const ink = INK[state];
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  const classes = `stamp stamp--${state}${className ? ` ${className}` : ''}`;

  if (state === 'pending') {
    return (
      <svg width={size} height={size} viewBox="0 0 180 180" className={classes} {...a11y}>
        <circle
          cx="90"
          cy="90"
          r="82"
          fill="none"
          stroke={ink}
          strokeWidth="4"
          strokeDasharray="10 9"
          strokeLinecap="round"
        />
        <g transform="translate(51 51) scale(1.22)" opacity="0.45">
          {inkMotif(unitId, ink)}
        </g>
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 180 180" className={classes} {...a11y}>
      <defs>
        <path id={`${id}t`} d="M28 90 A62 62 0 0 1 152 90" />
        <path id={`${id}b`} d="M20 90 A70 70 0 0 0 160 90" />
        <clipPath id={`${id}c`}>
          <circle cx="90" cy="90" r="84" />
        </clipPath>
        {state === 'gold' && (
          <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#fff6d6" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff6d6" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fff6d6" stopOpacity="0" />
          </linearGradient>
        )}
      </defs>
      <circle
        cx="90"
        cy="90"
        r="84"
        fill={state === 'gold' ? 'rgba(176, 125, 0, 0.1)' : 'rgba(14, 111, 64, 0.06)'}
        stroke={ink}
        strokeWidth="6"
      />
      <circle
        cx="90"
        cy="90"
        r="75"
        fill="none"
        stroke={ink}
        strokeWidth="2"
        strokeDasharray={state === 'gold' ? '3 3' : undefined}
      />
      <circle cx="90" cy="90" r="57" fill="none" stroke={ink} strokeWidth="2" />
      {top && <ArcText href={`#${id}t`} text={top} fill={ink} room={176} />}
      {bottom && <ArcText href={`#${id}b`} text={bottom} fill={ink} room={150} />}
      {(top || bottom) && (
        <g fill={ink}>
          <circle cx="24" cy="90" r="2.6" />
          <circle cx="156" cy="90" r="2.6" />
        </g>
      )}
      <g transform="translate(52 34) scale(1.19)">{inkMotif(unitId, ink)}</g>
      {band && (
        <g transform="rotate(-4 90 123)">
          <rect x="44" y="112" width="92" height="22" rx="4" fill={ink} />
          <text
            x="90"
            y="127.5"
            textAnchor="middle"
            className="stamp__band"
            fill="#f4f0e4"
            textLength={Math.min(80, band.length * 9)}
            lengthAdjust="spacingAndGlyphs"
          >
            {band}
          </text>
        </g>
      )}
      {state === 'gold' && (
        <g clipPath={`url(#${id}c)`} aria-hidden="true">
          <rect
            className="stamp__shine"
            x="-60"
            y="0"
            width="60"
            height="180"
            fill={`url(#${id}g)`}
          />
        </g>
      )}
    </svg>
  );
}

/** Text centred on an arc; squeezed to `room` (user units) when it would not fit. */
function ArcText({
  href,
  text,
  fill,
  room,
}: {
  href: string;
  text: string;
  fill: string;
  room: number;
}) {
  // DM Mono at 10.5 with 1.2 of letter spacing: 7.5 units per character.
  const fits = text.length * 7.5 <= room;
  return (
    <text className="stamp__ring" fill={fill}>
      <textPath
        href={href}
        startOffset="50%"
        textAnchor="middle"
        {...(fits ? {} : { textLength: room, lengthAdjust: 'spacingAndGlyphs' })}
      >
        {text.toUpperCase()}
      </textPath>
    </text>
  );
}
