import { describe, expect, it } from 'vitest';
import {
  emptyProgress,
  serializeProgress,
  type AnswerTuple,
  type ProgressDoc,
  type SessionRecord,
} from '../../core/learning/progress.ts';
import { getMessages } from '../../i18n/i18n.ts';
import { exportFileName, fileTooLarge, importMessage, planImport } from './importExport.ts';

const T0 = Date.UTC(2026, 10, 7, 10);
const session = (i: string, a: readonly AnswerTuple[]): SessionRecord => ({
  i,
  t: T0,
  z: -60,
  m: 'locate',
  g: 'europe-extended',
  s: '1',
  v: 1,
  x: 'free',
  o: 'play',
  a,
});
const doc = (...s: SessionRecord[]): ProgressDoc => ({ schema: 1, sessions: s });
const local = doc(session('aaaaaaaaaaaaaa', [['ESP', 0, 0]]));

describe('planImport', () => {
  it('merges a valid file and reports what it adds', () => {
    const file = serializeProgress(doc(session('bbbbbbbbbbbbbb', [['FRA', 0, 0]])));
    const r = planImport(file, local);
    expect(r.kind).toBe('ok');
    if (r.kind === 'ok') {
      expect(r.doc.sessions.map((s) => s.i)).toEqual(['aaaaaaaaaaaaaa', 'bbbbbbbbbbbbbb']);
      expect(r.report).toMatchObject({ added: 1, extended: 0, conflicts: [] });
    }
  });

  it('importing the same file twice adds nothing the second time', () => {
    const file = serializeProgress(doc(session('bbbbbbbbbbbbbb', [['FRA', 0, 0]])));
    const first = planImport(file, local);
    if (first.kind !== 'ok') throw new Error('expected ok');
    const second = planImport(file, first.doc);
    expect(second.kind === 'ok' && second.report.added + second.report.extended).toBe(0);
  });

  it('export → import into an empty store reproduces the same document', () => {
    const r = planImport(serializeProgress(local), emptyProgress());
    expect(r.kind === 'ok' && r.doc).toEqual(local);
  });

  it.each([
    ['garbage', 'not json at all'],
    ['hand-edited invalid session', '{"schema":1,"sessions":[{"i":"x"}]}'],
    ['too large', ' '.repeat(5_000_001)],
  ])('rejects %s without touching progress', (_, text) => {
    expect(planImport(text, local)).toMatchObject({ kind: 'invalid' });
  });

  it('rejects a file from a newer version', () => {
    expect(planImport('{"schema":2,"sessions":[]}', local)).toEqual({ kind: 'newer' });
  });

  it('rejects a merge that would exceed the size limit', () => {
    const big = doc(
      session(
        'cccccccccccccc',
        Array.from({ length: 400 }, (): AnswerTuple => ['ESP', 0, 0]),
      ),
    );
    expect(planImport(serializeProgress(big), local, 1_000)).toEqual({ kind: 'too-large' });
  });
});

describe('file helpers', () => {
  it('fileTooLarge refuses files that cannot fit before reading them', () => {
    expect(fileTooLarge(1_000)).toBe(false);
    expect(fileTooLarge(20_000_001)).toBe(true);
  });

  it('exportFileName uses the local date', () => {
    expect(exportFileName('2026-11-07')).toBe('geo-progreso-2026-11-07.json');
  });
});

describe('publication fixes: manipulated files, future dates, honest confirmation', () => {
  const t = getMessages('es').learning.data;
  const file = (sessions: unknown[]) => JSON.stringify({ schema: 1, sessions });
  const valid = session('dddddddddddddd', [['ITA', 0, 0]]);

  it.each([
    ['unknown mode', { ...valid, m: 'chess' }],
    ['extra field', { ...valid, admin: true }],
    ['answer with markup', { ...valid, a: [['<img>', 0, 0]] }],
    ['first-try answer carrying wrong answers', { ...valid, a: [['ITA', 0, ['FRA']]] }],
    ['date before 2017', { ...valid, t: Date.UTC(2001, 0, 1) }],
  ])('a hand-edited file with %s is rejected whole and changes nothing', (_, s) => {
    expect(planImport(file([valid, s]), local).kind).toBe('invalid');
  });

  it('counts the future-dated sessions the file adds (they will count once their date arrives)', () => {
    const today = Math.floor(T0 / 86_400_000);
    const future = { ...valid, i: 'eeeeeeeeeeeeee', t: T0 + 30 * 86_400_000 };
    const r = planImport(file([valid, future]), local, undefined, today);
    expect(r.kind === 'ok' && r.futureSessions).toBe(1);
  });

  it('only a saved import is reported as saved', () => {
    const plan = planImport(file([valid]), local);
    if (plan.kind !== 'ok') throw new Error('expected ok');
    const saved = importMessage(
      plan,
      { kind: 'saved', doc: plan.doc, size: 1, nearLimit: false },
      t,
    );
    expect(saved).toEqual({ ok: true, text: `${t.valid} ${t.merged(1, 0, 0)} ${t.saved}` });
    for (const failure of [
      { kind: 'failed', reason: 'write' },
      { kind: 'failed', reason: 'unavailable' },
      { kind: 'read-only' },
    ] as const) {
      const m = importMessage(plan, failure, t);
      expect(m.ok).toBe(false);
      expect(m.text).toBe(`${t.valid} ${t.merged(1, 0, 0)} ${t.notSaved}`);
      expect(m.text).not.toMatch(/Importado/);
    }
  });

  it('invalid, newer and too-large files say nothing was changed', () => {
    expect(importMessage({ kind: 'invalid', reason: 'x' }, null, t)).toEqual({
      ok: false,
      text: t.invalid,
    });
    expect(importMessage({ kind: 'newer' }, null, t)).toEqual({ ok: false, text: t.newer });
    expect(importMessage({ kind: 'too-large' }, null, t)).toEqual({ ok: false, text: t.tooLarge });
  });

  it('mentions future-dated sessions when there are some', () => {
    const today = Math.floor(T0 / 86_400_000);
    const future = { ...valid, i: 'eeeeeeeeeeeeee', t: T0 + 30 * 86_400_000 };
    const plan = planImport(file([future]), local, undefined, today);
    if (plan.kind !== 'ok') throw new Error('expected ok');
    const m = importMessage(plan, { kind: 'saved', doc: plan.doc, size: 1, nearLimit: false }, t);
    expect(m.text).toContain(t.future(1));
  });
});

describe('future sessions already stored', () => {
  it('only future sessions the file adds are counted', () => {
    const today = Math.floor(T0 / 86_400_000);
    const future = session('ffffffffffffff', [['ITA', 0, 0]]);
    const futureDated = { ...future, t: T0 + 30 * 86_400_000 };
    const current = doc(futureDated);
    const r = planImport(
      JSON.stringify({ schema: 1, sessions: [futureDated] }),
      current,
      undefined,
      today,
    );
    expect(r.kind === 'ok' && r.futureSessions).toBe(0);
  });
});
