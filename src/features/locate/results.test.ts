import { describe, expect, it } from 'vitest';
import { readLaunchParams } from './launch.ts';
import { reviewHighlights, shareUrl } from './results.ts';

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

describe('shareUrl', () => {
  it('builds a replay link that readLaunchParams understands, without answers', () => {
    const url = shareUrl('https://x.dev', 'europe-extended', 123);
    expect(url).toBe('https://x.dev/?mode=locate&set=europe-extended&seed=3f');
    expect(readLaunchParams(new URL(url).search)).toEqual({
      mode: 'locate',
      setId: 'europe-extended',
      seed: 123,
      notices: [],
    });
  });
});
