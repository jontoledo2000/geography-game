import { describe, expect, it } from 'vitest';
import { LOCATE_RULES } from '../../core/game/locate.ts';
import { createSession } from '../../core/game/session.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended } from '../../data/gameSets.ts';
import {
  autoAdvanceDelay,
  highlightsFor,
  initLocateGame,
  locateGameReducer,
  type LocateGameState,
} from './locateGame.ts';
import { hasProgress } from '../game/progress.ts';

const reduce = locateGameReducer(europeExtended, europe, LOCATE_RULES);
/** A game whose first questions are known: FIN, then FRA. */
const game = (): LocateGameState => ({
  ...initLocateGame(europeExtended, europe, 1, 7),
  session: createSession(['FIN', 'FRA'], 1),
});
const select = (s: LocateGameState, id: string | null) => reduce(s, { type: 'select', id });

describe('initLocateGame', () => {
  it('starts a reproducible 10-question game with no feedback', () => {
    const a = initLocateGame(europeExtended, europe, 42, 1);
    expect(a.gameKey).toBe(1);
    expect(a.session.questions).toHaveLength(10);
    expect(initLocateGame(europeExtended, europe, 42, 2).session.questions).toEqual(
      a.session.questions,
    );
    expect(a.feedback).toBeNull();
    expect(a.focus).toBeNull();
  });
});

describe('locateGameReducer: select', () => {
  it('scores a correct answer and highlights it', () => {
    const s = select(game(), 'FIN');
    expect(s.feedback).toEqual({ kind: 'correct', points: 100 });
    expect(highlightsFor(s)).toEqual(new Map([['FIN', 'correct']]));
  });

  it('marks a wrong answer, then keeps earlier ones as discarded', () => {
    const one = select(game(), 'SWE');
    expect(one.feedback).toEqual({ kind: 'wrong', id: 'SWE', attemptsLeft: 2 });
    expect(highlightsFor(one)).toEqual(new Map([['SWE', 'wrong']]));
    const two = select(one, 'NOR');
    expect(two.feedback).toEqual({ kind: 'wrong', id: 'NOR', attemptsLeft: 1 });
    expect(highlightsFor(two)).toEqual(
      new Map([
        ['SWE', 'discarded'],
        ['NOR', 'wrong'],
      ]),
    );
  });

  it('does not charge a repeated discarded answer', () => {
    const one = select(game(), 'SWE');
    const again = select(one, 'SWE');
    expect(again.feedback).toEqual({ kind: 'repeated', id: 'SWE' });
    expect(again.session).toBe(one.session);
  });

  it('does not charge territories or countries outside the set', () => {
    const s = game();
    const ala = select(s, 'ALA');
    expect(ala.feedback).toEqual({ kind: 'not-in-game', id: 'ALA' });
    expect(ala.session).toBe(s.session);
    expect(select(s, 'TUR').session).toBe(s.session);
  });

  it('ignores the sea entirely', () => {
    const s = select(game(), 'SWE');
    expect(select(s, null)).toBe(s);
  });

  it('reveals after three wrong answers and asks the map to frame the answer', () => {
    let s = game();
    for (const id of ['SWE', 'NOR', 'EST']) s = select(s, id);
    expect(s.feedback).toEqual({ kind: 'revealed', id: 'FIN' });
    expect(s.focus).toEqual({ id: 'FIN', nonce: 1 });
    expect(highlightsFor(s)).toEqual(
      new Map([
        ['SWE', 'discarded'],
        ['NOR', 'discarded'],
        ['EST', 'discarded'],
        ['FIN', 'revealed'],
      ]),
    );
    // Taps while the answer is shown change nothing.
    expect(select(s, 'FIN')).toBe(s);
  });
});

describe('locateGameReducer: next', () => {
  it('moves on once, clearing feedback and highlights; stale or repeated next does nothing', () => {
    const answered = select(game(), 'FIN');
    const next = reduce(answered, { type: 'next', expectedIndex: 0 });
    expect(next.session.index).toBe(1);
    expect(next.feedback).toBeNull();
    expect(highlightsFor(next).size).toBe(0);
    expect(reduce(next, { type: 'next', expectedIndex: 0 })).toBe(next);
  });

  it('cannot skip a question that is still being asked (e.g. a timer from a previous game)', () => {
    const s = game();
    expect(reduce(s, { type: 'next', expectedIndex: 0 })).toBe(s);
  });

  it('plays a whole game to the end', () => {
    let s = initLocateGame(europeExtended, europe, 3, 1);
    while (s.session.phase.kind !== 'finished') {
      s = select(s, s.session.questions[s.session.index]!);
      s = reduce(s, { type: 'next', expectedIndex: s.session.index });
    }
    expect(s.session.score).toBe(1000);
  });
});

describe('autoAdvanceDelay', () => {
  it('advances automatically only after a correct answer', () => {
    expect(autoAdvanceDelay(game(), LOCATE_RULES)).toBeNull();
    expect(autoAdvanceDelay(select(game(), 'FIN'), LOCATE_RULES)).toBe(1200);
    let revealed = game();
    for (const id of ['SWE', 'NOR', 'EST']) revealed = select(revealed, id);
    expect(autoAdvanceDelay(revealed, LOCATE_RULES)).toBeNull();
  });
});

describe('hasProgress', () => {
  it('is false before any answer and true after any counted answer, including a correct first one', () => {
    expect(hasProgress(game().session)).toBe(false);
    expect(hasProgress(select(game(), 'ALA').session)).toBe(false);
    expect(hasProgress(select(game(), 'FIN').session)).toBe(true);
    expect(hasProgress(select(game(), 'SWE').session)).toBe(true);
  });
});

describe('initLocateGame with explicit questions', () => {
  it('uses them in order', () => {
    const s = initLocateGame(europeExtended, europe, 5, 1, ['LUX', 'ESP', 'BEL']);
    expect(s.session.questions).toEqual(['LUX', 'ESP', 'BEL']);
  });
});
