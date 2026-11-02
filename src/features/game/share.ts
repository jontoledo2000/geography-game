import type { Direction } from '../../core/game/choice.ts';
import { formatSeed } from '../../core/seed.ts';
import type { GameMode } from './launch.ts';

/**
 * Link that replays the same game (same mode, set, seed and, for Flags and Capitals, direction).
 * Contains no countries or answers.
 */
export function shareUrl(
  origin: string,
  mode: GameMode,
  setId: string,
  seed: number,
  direction?: Direction,
): string {
  const params = new URLSearchParams({ mode, set: setId, seed: formatSeed(seed) });
  if (direction) params.set('q', direction);
  return `${origin}/?${params}`;
}
