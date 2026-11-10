import { describe, expect, it } from 'vitest';
import { createMatch, matchDone, matchReplies, pickItem } from './matchState.ts';

const start = () => createMatch(['ESP', 'FRA', 'ITA'], 4);

describe('matching exercise', () => {
  it('keeps the countries in order and shuffles the other side by seed', () => {
    const s = start();
    expect(s.left).toEqual(['ESP', 'FRA', 'ITA']);
    expect([...s.right].sort()).toEqual(['ESP', 'FRA', 'ITA']);
    expect(createMatch(['ESP', 'FRA', 'ITA'], 4).right).toEqual(s.right);
    const orders = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((n) => createMatch(s.left, n).right.join()),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('a country and its own item make a pair, whichever side is picked first', () => {
    let s = pickItem(start(), 'left', 'ESP');
    expect(s.picked).toEqual({ side: 'left', id: 'ESP' });
    s = pickItem(s, 'right', 'ESP');
    expect([s.matched, s.picked]).toEqual([['ESP'], null]);
    s = pickItem(pickItem(s, 'right', 'FRA'), 'left', 'FRA');
    expect(s.matched).toEqual(['ESP', 'FRA']);
  });

  it('a wrong pair is recorded on the country and nothing is matched', () => {
    let s = pickItem(pickItem(start(), 'left', 'ESP'), 'right', 'ITA');
    expect(s.matched).toEqual([]);
    expect(s.lastWrong).toEqual(['ESP', 'ITA']);
    expect(s.missed.get('ESP')).toEqual(['ITA']);
    // The same mistake again is not recorded twice; picked from the other side it lands on the country.
    s = pickItem(pickItem(s, 'right', 'ITA'), 'left', 'ESP');
    expect(s.missed.get('ESP')).toEqual(['ITA']);
    expect(s.missed.has('ITA')).toBe(false);
  });

  it('picking another item of the same side just changes the pick', () => {
    const s = pickItem(pickItem(start(), 'left', 'ESP'), 'left', 'FRA');
    expect(s.picked).toEqual({ side: 'left', id: 'FRA' });
    expect(s.matched).toEqual([]);
  });

  it('matched items and unknown ids cannot be picked', () => {
    const s = pickItem(pickItem(start(), 'left', 'ESP'), 'right', 'ESP');
    expect(pickItem(s, 'left', 'ESP')).toBe(s);
    expect(pickItem(s, 'right', 'ESP')).toBe(s);
    expect(pickItem(s, 'left', 'PRT')).toBe(s);
  });

  it('is done when every country is matched; replies say which were right at once', () => {
    let s = start();
    s = pickItem(pickItem(s, 'left', 'ESP'), 'right', 'FRA');
    s = pickItem(pickItem(s, 'left', 'ESP'), 'right', 'ITA');
    expect(matchDone(s)).toBe(false);
    for (const id of ['ESP', 'FRA', 'ITA']) s = pickItem(pickItem(s, 'left', id), 'right', id);
    expect(matchDone(s)).toBe(true);
    expect(matchReplies(s)).toEqual([
      { entity: 'ESP', outcome: 2, wrong: ['FRA', 'ITA'] },
      { entity: 'FRA', outcome: 0, wrong: [] },
      { entity: 'ITA', outcome: 0, wrong: [] },
    ]);
  });
});
