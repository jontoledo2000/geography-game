import type { LevelChange } from '../../core/learning/answers.ts';
import type { Level } from '../../core/learning/mastery.ts';

/** First screen: a shared game link opens its game; no progress → welcome; otherwise Aprender. */
export function initialScreenKind(
  hasLink: boolean,
  sessions: number,
): 'link' | 'welcome' | 'learn' {
  if (hasLink) return 'link';
  return sessions === 0 ? 'welcome' : 'learn';
}

const RANK: Readonly<Record<Level, number>> = { new: 0, learning: 1, known: 2, mastered: 3 };

export function learningLineCounts(changes: readonly LevelChange[]): { up: number; down: number } {
  let up = 0;
  let down = 0;
  for (const c of changes) {
    if (RANK[c.to] > RANK[c.from]) up += 1;
    else down += 1;
  }
  return { up, down };
}
