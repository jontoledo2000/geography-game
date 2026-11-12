import { describe, expect, it } from 'vitest';
import { acknowledge, newAchievements, seenOf, stampKey } from './achievements.ts';
import type { Stamp } from './pathView.ts';

const stamps = (states: Record<string, Stamp['state']>): Stamp[] =>
  Object.entries(states).map(([key, state]) => {
    const [kind, id] = key.split(':') as ['unit' | 'section', string];
    return { kind, id, state };
  });

describe('achievements', () => {
  it('the seen record keeps every earned or gold stamp, by kind and id', () => {
    const now = stamps({
      'unit:anchors': 'gold',
      'unit:atlantic': 'earned',
      'section:s1': 'pending',
    });
    expect(seenOf(now)).toEqual({ 'unit:anchors': 'gold', 'unit:atlantic': 'earned' });
    expect(stampKey({ kind: 'section', id: 's1' })).toBe('section:s1');
  });

  it('a unit turned gold anywhere (Arcade, a practice, a lesson) is one achievement', () => {
    const seen = { 'unit:anchors': 'earned' } as const;
    const now = stamps({ 'unit:anchors': 'gold', 'unit:atlantic': 'pending' });
    expect(newAchievements(seen, now)).toEqual([{ kind: 'unit', id: 'anchors', level: 'gold' }]);
  });

  it('several achievements of one session come together, in path order', () => {
    const seen = {} as const;
    const now = stamps({
      'unit:anchors': 'gold',
      'unit:atlantic': 'earned',
      'unit:central': 'earned',
      'section:s1': 'earned',
    });
    expect(newAchievements(seen, now).map(stampKey)).toEqual([
      'unit:anchors',
      'unit:atlantic',
      'unit:central',
      'section:s1',
    ]);
  });

  it('what was already recognised is never celebrated again, even after losing and regaining it', () => {
    const seen = { 'unit:anchors': 'gold' } as const;
    // Gold lost (a lapse) and then regained: the stamp reads earned, then gold again.
    expect(newAchievements(seen, stamps({ 'unit:anchors': 'earned' }))).toEqual([]);
    expect(newAchievements(seen, stamps({ 'unit:anchors': 'gold' }))).toEqual([]);
  });

  it('acknowledging merges and never lowers a level', () => {
    const seen = { 'unit:anchors': 'gold' } as const;
    const next = acknowledge(seen, [
      { kind: 'unit', id: 'anchors', level: 'earned' },
      { kind: 'unit', id: 'atlantic', level: 'gold' },
    ]);
    expect(next).toEqual({ 'unit:anchors': 'gold', 'unit:atlantic': 'gold' });
  });
});
