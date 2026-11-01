import type { QuestionResult } from '../../core/game/session.ts';
import type { HighlightKind } from '../../map/MapView.tsx';

/** Map highlights to review a mistake: the asked country and what the player tapped instead. */
export function reviewHighlights(result: QuestionResult): ReadonlyMap<string, HighlightKind> {
  const map = new Map<string, HighlightKind>(result.wrongAnswers.map((id) => [id, 'discarded']));
  map.set(result.questionId, 'revealed');
  return map;
}
