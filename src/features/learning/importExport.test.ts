import { describe, expect, it } from 'vitest';
import {
  emptyProgress,
  serializeProgress,
  type AnswerTuple,
  type ProgressDoc,
  type SessionRecord,
} from '../../core/learning/progress.ts';
import { exportFileName, fileTooLarge, planImport } from './importExport.ts';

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
