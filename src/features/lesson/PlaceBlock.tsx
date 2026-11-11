import { useCallback } from 'react';
import type { GameSet } from '../../core/game/gameSet.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import type { Reply } from '../../core/lesson/lesson.ts';
import { PlaceGame, type PlaceResult } from '../place/PlaceGame.tsx';
import { placeReplies } from './placeReplies.ts';

const NOTHING = () => {};

/** The Place game inside a lesson: the pieces of the exercise, no menu, no score. */
export function PlaceBlock({
  dataset,
  base,
  entities,
  seed,
  onDone,
  onProgress,
}: {
  dataset: MapDataset;
  base: GameSet;
  entities: readonly string[];
  seed: number;
  onDone: (replies: readonly Reply[]) => void;
  /** After every piece placed: the replies so far (saved before the block ends). */
  onProgress: (replies: readonly Reply[]) => void;
}) {
  const finish = useCallback(
    (result: PlaceResult) => onDone(placeReplies(result.session)),
    [onDone],
  );
  const progress = useCallback(
    (result: PlaceResult) => onProgress(placeReplies(result.session)),
    [onProgress],
  );
  return (
    <PlaceGame
      dataset={dataset}
      set={base}
      seed={seed}
      gameKey={seed}
      questions={entities}
      onFinish={finish}
      onAnswer={progress}
      onRestart={NOTHING}
      onAbandon={NOTHING}
      embedded
    />
  );
}
