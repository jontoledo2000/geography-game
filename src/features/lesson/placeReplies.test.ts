import { describe, expect, it } from 'vitest';
import { PLACE_RULES } from '../../core/game/place.ts';
import { createSession, nextQuestion, submitAnswer } from '../../core/game/session.ts';
import { placeReplies } from './placeReplies.ts';

describe('placeReplies', () => {
  it('one reply per piece: first drop 0, later drop 1, revealed 2; never wrong answers', () => {
    let s = createSession(['ESP', 'FRA', 'ITA'], 1);
    const drop = (id: string, correct: boolean) => {
      s = submitAnswer(s, id, correct, PLACE_RULES).state;
    };
    const next = () => {
      s = nextQuestion(s, s.index);
    };
    drop('drop-1', true);
    next();
    drop('drop-1', false);
    drop('drop-2', true);
    next();
    drop('drop-1', false);
    drop('drop-2', false);
    drop('drop-3', false);
    next();
    expect(s.phase.kind).toBe('finished');
    expect(placeReplies(s)).toEqual([
      { entity: 'ESP', outcome: 0, wrong: [] },
      { entity: 'FRA', outcome: 1, wrong: [] },
      { entity: 'ITA', outcome: 2, wrong: [] },
    ]);
  });

  it('review B-2: a piece just placed counts before the game moves on', () => {
    let s = createSession(['ESP', 'FRA'], 1);
    s = submitAnswer(s, 'drop-1', true, PLACE_RULES).state;
    expect(s.phase.kind).toBe('answered');
    expect(placeReplies(s)).toEqual([{ entity: 'ESP', outcome: 0, wrong: [] }]);
  });
});
