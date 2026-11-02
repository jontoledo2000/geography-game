import { describe, expect, it } from 'vitest';
import { readLaunchParams } from './launch.ts';
import { shareUrl } from './share.ts';

describe('shareUrl', () => {
  it.each(['locate', 'place'] as const)(
    'builds a %s replay link that readLaunchParams understands, without answers',
    (mode) => {
      const url = shareUrl('https://x.dev', mode, 'europe-extended', 123);
      expect(url).toBe(`https://x.dev/?mode=${mode}&set=europe-extended&seed=3f`);
      expect(readLaunchParams(new URL(url).search)).toEqual({
        mode,
        setId: 'europe-extended',
        seed: 123,
        direction: 'mix',
        notices: [],
      });
    },
  );
});

describe('shareUrl with a direction', () => {
  it('adds q for Flags and Capitals so the same questions come back', () => {
    const url = shareUrl('https://x.dev', 'flags', 'europe-m49', 123, 'from-country');
    expect(url).toBe('https://x.dev/?mode=flags&set=europe-m49&seed=3f&q=from-country');
    expect(readLaunchParams(new URL(url).search)).toMatchObject({
      mode: 'flags',
      seed: 123,
      direction: 'from-country',
    });
  });
});
