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
        notices: [],
      });
    },
  );
});
