import { describe, expect, it } from 'vitest';
import { initialScreenKind, learningLineCounts } from './copy.ts';

describe('initialScreenKind', () => {
  it('link → game; fresh or no sessions → welcome; otherwise learn', () => {
    expect(initialScreenKind(true, 0)).toBe('link');
    expect(initialScreenKind(true, 5)).toBe('link');
    expect(initialScreenKind(false, 0)).toBe('welcome');
    expect(initialScreenKind(false, 1)).toBe('learn');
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
