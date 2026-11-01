import type { KeyboardEvent } from 'react';
import type { BBox } from '../../core/geo/types.ts';

export interface PieceThumbnailProps {
  readonly d: string;
  readonly bbox: BBox;
  readonly label: string;
  readonly description: string;
  readonly disabled: boolean;
  /** Bring the piece back to the centre of the view. */
  readonly onBring: () => void;
  /** Keyboard control of the piece: arrows (dx, dy in screen px) and Enter. */
  readonly onMove: (dx: number, dy: number) => void;
  readonly onCheck: () => void;
}

const KEY_STEP_PX = 8;
const FINE_STEP_PX = 1;

/**
 * The piece's silhouette in the bar, normalised (no scale, no position: no hint). It is also the
 * keyboard control of the piece, since the map's SVG is aria-hidden.
 */
export function PieceThumbnail({
  d,
  bbox,
  label,
  description,
  disabled,
  onBring,
  onMove,
  onCheck,
}: PieceThumbnailProps) {
  const [x0, y0, x1, y1] = bbox;
  const pad = Math.max(x1 - x0, y1 - y0) * 0.06;

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? FINE_STEP_PX : KEY_STEP_PX;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      onMove(...move);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onCheck();
    }
  };

  return (
    <button
      type="button"
      className="place__thumb"
      aria-label={label}
      aria-description={description}
      title={label}
      disabled={disabled}
      onClick={onBring}
      onKeyDown={onKeyDown}
    >
      <svg
        viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`}
        aria-hidden="true"
      >
        <path d={d} />
      </svg>
    </button>
  );
}
