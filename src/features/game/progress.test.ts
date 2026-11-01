import { describe, expect, it } from 'vitest';
import { LOCATE_RULES } from '../../core/game/locate.ts';
import { createSession, nextQuestion, submitAnswer } from '../../core/game/session.ts';
import { hasProgress } from './progress.ts';

describe('hasProgress', () => {
  const s = createSession(['FIN', 'FRA'], 1);

  it('is false before any counted answer', () => {
    expect(hasProgress(s)).toBe(false);
  });

  it('is true after a wrong attempt, a correct first answer, or a finished question', () => {
    expect(hasProgress(submitAnswer(s, 'SWE', false, LOCATE_RULES).state)).toBe(true);
    const answered = submitAnswer(s, 'FIN', true, LOCATE_RULES).state;
    expect(hasProgress(answered)).toBe(true);
    expect(hasProgress(nextQuestion(answered, 0))).toBe(true);
  });
});
