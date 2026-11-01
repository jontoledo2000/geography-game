import { formatSeed } from '../../core/seed.ts';
import type { GameMode } from './launch.ts';

/** Link that replays the same game (same mode, set and seed). Contains no countries or answers. */
export function shareUrl(origin: string, mode: GameMode, setId: string, seed: number): string {
  const params = new URLSearchParams({ mode, set: setId, seed: formatSeed(seed) });
  return `${origin}/?${params}`;
}
