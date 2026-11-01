import { useImperativeHandle, useRef, type Ref } from 'react';
import type { Point } from '../../core/geo/types.ts';

/** Diameter (screen px) of the grab halo drawn around small pieces. */
export const PIECE_HALO_PX = 44;
const SHADOW_PX: Point = [2, 4];
const SHAKE_PX = 6;

export interface PieceLayerHandle {
  /** Moves the piece. `animateMs` > 0 tweens from where it is (snap, reveal). */
  setOffset(offset: Point | null, animateMs?: number): void;
  /** Current scale (screen px per map unit), for the halo and the shadow. */
  setScale(k: number): void;
  /** Short horizontal shake (a failed check). */
  shake(): void;
}

export interface PieceLayerProps {
  /** SVG path of the piece's polygons, in map units at its true position. */
  readonly d: string;
  /** Centre of the piece's bbox (true position), where the halo is drawn. */
  readonly centre: Point;
  /** Largest bbox side in map units: below PIECE_HALO_PX on screen the halo shows. */
  readonly size: number;
  readonly state: 'idle' | 'dragging' | 'correct' | 'wrong' | 'revealed';
  /** Failed placements of this question, drawn as faint dashed traces. */
  readonly traces: readonly Point[];
  readonly reducedMotion: boolean;
  readonly ref?: Ref<PieceLayerHandle>;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const translate = ([x, y]: Point) => `translate(${x} ${y})`;

/**
 * The draggable piece inside MapView's scene (map units). Position, scale-dependent details and
 * animations are written imperatively from MapView's frame callbacks: no React render per move.
 */
export function PieceLayer({
  d,
  centre,
  size,
  state,
  traces,
  reducedMotion,
  ref,
}: PieceLayerProps) {
  const groupRef = useRef<SVGGElement>(null);
  const shadowRef = useRef<SVGPathElement>(null);
  const haloRef = useRef<SVGCircleElement>(null);
  const live = useRef({ offset: null as Point | null, k: 1, shake: 0, anim: 0 });

  const write = () => {
    const g = groupRef.current;
    const { offset, k, shake } = live.current;
    if (!g) return;
    if (!offset) {
      g.setAttribute('visibility', 'hidden');
      return;
    }
    g.setAttribute('visibility', 'visible');
    g.setAttribute('transform', translate([offset[0] + shake / k, offset[1]]));
    shadowRef.current?.setAttribute('transform', translate([SHADOW_PX[0] / k, SHADOW_PX[1] / k]));
    const halo = haloRef.current;
    if (halo) {
      halo.setAttribute('r', String(PIECE_HALO_PX / 2 / k));
      halo.setAttribute('display', size * k < PIECE_HALO_PX ? 'inline' : 'none');
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      setOffset(offset, animateMs = 0) {
        cancelAnimationFrame(live.current.anim);
        const from = live.current.offset;
        if (!offset || !from || animateMs <= 0 || reducedMotion) {
          live.current.offset = offset;
          write();
          return;
        }
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / animateMs);
          const e = easeOut(t);
          live.current.offset = [
            from[0] + (offset[0] - from[0]) * e,
            from[1] + (offset[1] - from[1]) * e,
          ];
          write();
          if (t < 1) live.current.anim = requestAnimationFrame(step);
        };
        live.current.anim = requestAnimationFrame(step);
      },
      setScale(k) {
        live.current.k = k;
        write();
      },
      shake() {
        if (reducedMotion) return;
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / 250);
          live.current.shake = t < 1 ? Math.sin(t * Math.PI * 6) * SHAKE_PX * (1 - t) : 0;
          write();
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- write reads refs and props of this render
    [reducedMotion, size],
  );

  return (
    <g className="piece-layer">
      {traces.map((t, i) => (
        <path key={i} d={d} transform={translate(t)} className="piece__trace" />
      ))}
      <g ref={groupRef} className={`piece piece--${state}`} visibility="hidden">
        <path ref={shadowRef} d={d} className="piece__shadow" />
        <circle
          ref={haloRef}
          cx={centre[0]}
          cy={centre[1]}
          r={0}
          className="piece__halo"
          display="none"
        />
        <path d={d} className="piece__shape" />
      </g>
    </g>
  );
}
