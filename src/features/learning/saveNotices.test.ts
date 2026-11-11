import { describe, expect, it } from 'vitest';
import { getMessages } from '../../i18n/i18n.ts';
import { saveNotices } from './saveNotices.ts';

const t = getMessages('es').learning.save;
const base = {
  status: 'saved',
  loadedInvalid: false,
  nearLimit: false,
  otherTab: false,
  clockWrong: false,
} as const;

describe('saveNotices', () => {
  it('a refused answer that is not the clock says it was not saved, without blaming the clock', () => {
    expect(saveNotices({ ...base, refused: true }, t)).toEqual([t.refused]);
  });

  it('nothing when saving works', () => {
    expect(saveNotices(base, t)).toEqual([]);
    expect(saveNotices({ ...base, status: 'ok' }, t)).toEqual([]);
    expect(saveNotices({ ...base, status: 'fresh' }, t)).toEqual([]);
  });

  it('tells when progress is not being saved', () => {
    for (const status of ['unavailable', 'failed', 'read-only'] as const) {
      expect(saveNotices({ ...base, status }, t)).toEqual([t.notSaving]);
    }
  });

  it('orders the clock warning first and adds soft notices', () => {
    expect(saveNotices({ ...base, clockWrong: true, nearLimit: true, otherTab: true }, t)).toEqual([
      t.clock,
      t.nearLimit,
      t.otherTab,
    ]);
  });

  it('keeps the unreadable-document notice for the whole session', () => {
    expect(saveNotices({ ...base, loadedInvalid: true }, t)).toEqual([t.preserved]);
  });

  it('never promises permanent storage', () => {
    for (const text of Object.values(t)) expect(text).not.toMatch(/siempre|protegid|garantiz/i);
  });
});
