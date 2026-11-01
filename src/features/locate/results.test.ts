import { describe, expect, it } from 'vitest';
import { reviewHighlights } from './results.ts';

describe('reviewHighlights', () => {
  it('shows the asked country as revealed and what was tapped as discarded', () => {
    expect(
      reviewHighlights({
        questionId: 'SVN',
        wrongAnswers: ['HRV', 'AUT'],
        outcome: 'revealed',
        points: 0,
      }),
    ).toEqual(
      new Map([
        ['HRV', 'discarded'],
        ['AUT', 'discarded'],
        ['SVN', 'revealed'],
      ]),
    );
  });
});
