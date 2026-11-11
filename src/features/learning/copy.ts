import type { LevelChange } from '../../core/learning/answers.ts';
import type { Level } from '../../core/learning/mastery.ts';
import type { Recommendation } from '../../core/learning/today.ts';
import type { Messages } from '../../i18n/messages.es.ts';

/** First screen: a shared game link opens its game; no progress → welcome; otherwise Aprender. */
export function initialScreenKind(
  hasLink: boolean,
  sessions: number,
): 'link' | 'welcome' | 'learn' {
  if (hasLink) return 'link';
  return sessions === 0 ? 'welcome' : 'learn';
}

const MODE_NAME = {
  locate: 'locate',
  place: 'place',
  flags: 'flags',
  capitals: 'capitals',
} as const;

/** Hoy's card: one sentence and a duration, never a list of pending tasks. */
export function recommendationCopy(
  rec: Recommendation,
  t: Messages,
): { readonly title: string; readonly detail: string } {
  const today = t.learning.today;
  switch (rec.kind) {
    case 'review':
      return {
        title: today.reviewTitle,
        detail: today.reviewDetail(rec.questions.length, t.learning.nouns[rec.skill]),
      };
    case 'group':
      return {
        title: today.groupTitle(t.learning.groups[rec.group.id] ?? rec.group.id),
        detail: today.groupDetail(rec.group.countryIds.length),
      };
    case 'try-skill':
      return { title: today.tryTitle[rec.skill] ?? '', detail: today.tryDetail };
    case 'quick':
      return { title: today.quickTitle(t.home[MODE_NAME[rec.mode]]), detail: today.quickDetail };
  }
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
