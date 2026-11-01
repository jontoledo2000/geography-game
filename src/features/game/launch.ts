import { parseSeed } from '../../core/seed.ts';
import { DEFAULT_GAME_SET, GAME_SETS } from '../../data/gameSets.ts';

export type LaunchNotice = 'invalid-seed' | 'unknown-set';

export type GameMode = 'locate' | 'place';
const MODES: readonly GameMode[] = ['locate', 'place'];

export interface LaunchParams {
  readonly mode: GameMode | null;
  readonly setId: string;
  /** null: no seed or an invalid one; the game then starts with a random seed. */
  readonly seed: number | null;
  readonly notices: readonly LaunchNotice[];
}

/** Reads `?mode=<locate|place>&set=<id>&seed=<seed>` (a shared or replayed game). Never throws. */
export function readLaunchParams(search: string): LaunchParams {
  const params = new URLSearchParams(search);
  const notices: LaunchNotice[] = [];

  const rawSet = params.get('set');
  const knownSet = rawSet !== null && GAME_SETS.some((s) => s.id === rawSet);
  if (rawSet !== null && !knownSet) notices.push('unknown-set');

  const rawSeed = params.get('seed');
  const seed = rawSeed ? parseSeed(rawSeed) : null;
  if (rawSeed && seed === null) notices.push('invalid-seed');

  return {
    mode: MODES.find((m) => m === params.get('mode')) ?? null,
    setId: knownSet ? rawSet : DEFAULT_GAME_SET.id,
    seed,
    notices,
  };
}
