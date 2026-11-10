import { describe, expect, it } from 'vitest';
import { FORMATS, isFormat, type Format } from './formats.ts';

describe('exercise formats (design §4.3, §13)', () => {
  it('pins skill, direction, help and strength of every format', () => {
    const row = (f: Format) => {
      const { skill, direction, assisted, strength } = FORMATS[f];
      return `${skill} ${direction ?? '-'} ${assisted ? 'assisted' : 'independent'} ${strength}`;
    };
    expect(Object.fromEntries((Object.keys(FORMATS) as Format[]).map((f) => [f, row(f)]))).toEqual({
      th: 'location - assisted weak',
      tf: 'location - independent strong',
      mn: 'location - independent medium',
      mn2: 'location - assisted weak',
      fc: 'flag 0 independent medium',
      fc2: 'flag 0 assisted weak',
      cf: 'flag 1 independent medium',
      cf2: 'flag 1 assisted weak',
      kc: 'capital 0 independent medium',
      kc2: 'capital 0 assisted weak',
      ck: 'capital 1 independent medium',
      ck2: 'capital 1 assisted weak',
      fm: 'flag 0 independent medium',
      km: 'capital 0 independent medium',
      mf: 'flag - assisted weak',
      mk: 'capital - assisted weak',
      pl: 'shape - independent medium',
    });
  });

  it('an assisted format is always weak, and only assisted formats are', () => {
    for (const info of Object.values(FORMATS)) {
      expect(info.assisted).toBe(info.strength === 'weak');
    }
  });

  it('isFormat accepts the list and nothing else', () => {
    expect(isFormat('tf')).toBe(true);
    expect(isFormat('zz')).toBe(false);
    expect(isFormat('toString')).toBe(false);
    expect(isFormat(3)).toBe(false);
  });
});
