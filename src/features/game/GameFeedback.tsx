import type { ReactNode } from 'react';
import './Game.css';

/**
 * Feedback strip over the bottom of the map. It never captures taps meant for the map, except
 * on its own buttons (`children`).
 */
export function GameFeedback({
  kind,
  text,
  children,
}: {
  /** Styling hook (`correct`, `wrong`, `revealed`…); null when there is no feedback. */
  readonly kind: string | null;
  readonly text: string;
  readonly children?: ReactNode;
}) {
  return (
    <div
      className={kind ? `game__feedback game__feedback--${kind}` : 'game__feedback'}
      aria-live="polite"
    >
      {text && <span className="game__feedback-text">{text}</span>}
      {children}
    </div>
  );
}
