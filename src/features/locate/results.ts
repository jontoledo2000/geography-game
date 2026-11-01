import type { QuestionResult } from '../../core/game/session.ts';
import { formatSeed } from '../../core/seed.ts';
import type { HighlightKind } from '../../map/MapView.tsx';

/** Map highlights to review a mistake: the asked country and what the player tapped instead. */
export function reviewHighlights(result: QuestionResult): ReadonlyMap<string, HighlightKind> {
  const map = new Map<string, HighlightKind>(result.wrongAnswers.map((id) => [id, 'discarded']));
  map.set(result.questionId, 'revealed');
  return map;
}

/** Link that replays the same game (same set and seed). Contains no countries or answers. */
export function shareUrl(origin: string, setId: string, seed: number): string {
  const params = new URLSearchParams({ mode: 'locate', set: setId, seed: formatSeed(seed) });
  return `${origin}/?${params}`;
}
