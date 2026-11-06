import type { Direction } from '../../core/game/choice.ts';
import type { ModeId } from '../../core/learning/skills.ts';
import { parseSeed } from '../../core/seed.ts';
import { DEFAULT_GAME_SET, GAME_SETS } from '../../data/gameSets.ts';

export type LaunchNotice = 'invalid-seed' | 'unknown-set' | 'unknown-direction';

export type GameMode = ModeId;
const MODES: readonly GameMode[] = ['locate', 'place', 'flags', 'capitals'];
const DIRECTIONS: readonly Direction[] = ['mix', 'to-country', 'from-country'];

export interface LaunchParams {
  readonly mode: GameMode | null;
  readonly setId: string;
  /** null: no seed or an invalid one; the game then starts with a random seed. */
  readonly seed: number | null;
  /** Flags and Capitals: which way the questions go (`q`); 'mix' by default. */
  readonly direction: Direction;
  readonly notices: readonly LaunchNotice[];
}

/**
 * Reads `?mode=<locate|place|flags|capitals>&set=<id>&seed=<seed>&q=<direction>` (a shared or
 * replayed game). Never throws.
 */
export function readLaunchParams(search: string): LaunchParams {
  const params = new URLSearchParams(search);
  const notices: LaunchNotice[] = [];

  const rawSet = params.get('set');
  const knownSet = rawSet !== null && GAME_SETS.some((s) => s.id === rawSet);
  if (rawSet !== null && !knownSet) notices.push('unknown-set');

  const rawSeed = params.get('seed');
  const seed = rawSeed ? parseSeed(rawSeed) : null;
  if (rawSeed && seed === null) notices.push('invalid-seed');

  const rawDirection = params.get('q');
  const direction = DIRECTIONS.find((d) => d === rawDirection) ?? 'mix';
  if (rawDirection !== null && direction !== rawDirection) notices.push('unknown-direction');

  return {
    mode: MODES.find((m) => m === params.get('mode')) ?? null,
    setId: knownSet ? rawSet : DEFAULT_GAME_SET.id,
    seed,
    direction,
    notices,
  };
}
