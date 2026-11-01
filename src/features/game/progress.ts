import type { SessionState } from '../../core/game/session.ts';

/** True once any answer has counted (attempt or score): restart/abandon then ask to confirm. */
export function hasProgress(session: SessionState): boolean {
  return (
    session.results.length > 0 || session.wrongAnswers.length > 0 || session.phase.kind !== 'asking'
  );
}
