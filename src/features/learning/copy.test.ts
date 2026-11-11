import { describe, expect, it } from 'vitest';
import { getMessages } from '../../i18n/i18n.ts';
import { EUROPE_GROUPS } from '../../data/didacticGroups.ts';
import { initialScreenKind, learningLineCounts, recommendationCopy } from './copy.ts';

const t = getMessages('es');

describe('initialScreenKind', () => {
  it('link → game; fresh or no sessions → welcome; otherwise learn', () => {
    expect(initialScreenKind(true, 0)).toBe('link');
    expect(initialScreenKind(true, 5)).toBe('link');
    expect(initialScreenKind(false, 0)).toBe('welcome');
    expect(initialScreenKind(false, 1)).toBe('learn');
  });
});

describe('recommendationCopy', () => {
  it('review uses the skill noun and count', () => {
    expect(
      recommendationCopy(
        { kind: 'review', skill: 'location', questions: ['A', 'B', 'C', 'D', 'E'] },
        t,
      ).title,
    ).toBe(t.learning.today.reviewTitle);
    expect(
      recommendationCopy({ kind: 'review', skill: 'flag', questions: ['A', 'B', 'C'] }, t).detail,
    ).toBe(t.learning.today.reviewDetail(3, t.learning.nouns.flag));
  });

  it('group names the group and its size', () => {
    const group = EUROPE_GROUPS.groups[2]!;
    expect(recommendationCopy({ kind: 'group', group }, t)).toEqual({
      title: t.learning.today.groupTitle(t.learning.groups.central!),
      detail: t.learning.today.groupDetail(6),
    });
  });

  it('try-skill and quick have their own copy', () => {
    expect(recommendationCopy({ kind: 'try-skill', skill: 'capital' }, t).title).toBe(
      t.learning.today.tryTitle.capital,
    );
    expect(recommendationCopy({ kind: 'quick', mode: 'flags' }, t).title).toBe(
      t.learning.today.quickTitle(t.home.flags),
    );
  });

  it('never reads like a task list (no counters of pending work)', () => {
    const all = [
      recommendationCopy({ kind: 'review', skill: 'location', questions: ['A', 'B', 'C'] }, t),
      recommendationCopy({ kind: 'quick', mode: 'locate' }, t),
    ];
    for (const c of all) expect(`${c.title} ${c.detail}`).not.toMatch(/pendiente|tarea/i);
  });
});

describe('learningLineCounts', () => {
  it('counts ups and downs by level rank', () => {
    expect(
      learningLineCounts([
        { entity: 'ESP', skill: 'location', from: 'learning', to: 'known' },
        { entity: 'FRA', skill: 'location', from: 'new', to: 'learning' },
        { entity: 'ITA', skill: 'location', from: 'mastered', to: 'known' },
      ]),
    ).toEqual({ up: 2, down: 1 });
  });
});
