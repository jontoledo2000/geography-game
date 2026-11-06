import { describe, expect, it } from 'vitest';
import { dayString, localDay } from './day.ts';

describe('localDay', () => {
  it('uses the local calendar day of the session offset', () => {
    // 2026-11-07T23:30Z: Madrid (z = -60) is already 2026-11-08; New York (z = 300) is 2026-11-07
    const t = Date.UTC(2026, 10, 7, 23, 30);
    expect(dayString(localDay(t, -60))).toBe('2026-11-08');
    expect(dayString(localDay(t, 300))).toBe('2026-11-07');
  });

  it('is stable across a DST change within the same local day', () => {
    // 2026-10-25 Madrid: 01:30 at z = -120 and 10:00 at z = -60 are the same local day
    expect(localDay(Date.UTC(2026, 9, 24, 23, 30), -120)).toBe(
      localDay(Date.UTC(2026, 9, 25, 9, 0), -60),
    );
  });

  it('counts consecutive local days as consecutive integers', () => {
    const d1 = localDay(Date.UTC(2026, 10, 7, 12), -60);
    expect(localDay(Date.UTC(2026, 10, 8, 12), -60)).toBe(d1 + 1);
  });
});

describe('dayString', () => {
  it('formats the epoch and padded months and days', () => {
    expect(dayString(0)).toBe('1970-01-01');
    expect(dayString(localDay(Date.UTC(2026, 0, 5, 12), 0))).toBe('2026-01-05');
  });
});
