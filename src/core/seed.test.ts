import { describe, expect, it } from 'vitest';
import { formatSeed, parseSeed, randomSeed } from './seed.ts';

describe('parseSeed', () => {
  it('parses base-36 seeds, case-insensitively', () => {
    expect(parseSeed('1x9k2q')).toBe(parseInt('1x9k2q', 36));
    expect(parseSeed('1X9K2Q')).toBe(parseInt('1x9k2q', 36));
    expect(parseSeed('0')).toBe(0);
    expect(parseSeed('1z141z3')).toBe(4294967295);
  });

  it('rejects invalid seeds', () => {
    for (const raw of [null, '', '-1', 'abc!', '12345678', '1z141z4', ' 12', '1.5']) {
      expect(parseSeed(raw), String(raw)).toBeNull();
    }
  });
});

describe('formatSeed', () => {
  it('round-trips through parseSeed', () => {
    for (const s of [0, 1, 123456789, 4294967295]) expect(parseSeed(formatSeed(s))).toBe(s);
    expect(formatSeed(123)).toBe('3f');
  });
});

describe('randomSeed', () => {
  it('turns the source value into a uint32', () => {
    expect(randomSeed(() => 4294967295)).toBe(4294967295);
    expect(randomSeed(() => 4294967296)).toBe(0);
    expect(randomSeed(() => 12.7)).toBe(12);
  });
});
