import { describe, expect, it } from 'vitest';
import { emptyProgress, type AnswerTuple } from '../../core/learning/progress.ts';
import { recordAnswers, sessionMeta } from './recording.ts';

const T0 = Date.UTC(2026, 10, 7, 10);
let n = 0;
const random = () => (n = (n + 7919) % 4294967296);
const base = {
  t: T0,
  z: -60,
  m: 'locate',
  g: 'europe-extended',
  s: '1',
  v: 1,
  x: 'free',
  o: 'play',
} as const;
const meta = () => sessionMeta(base, random);
const X: AnswerTuple = ['ESP', 0, 0];
const Y: AnswerTuple = ['FRA', 1, ['BEL']];

describe('recording', () => {
  it('no session is stored before the first answer', () => {
    const r = recordAnswers(emptyProgress(), meta(), []);
    expect(r.doc.sessions).toEqual([]);
    expect(r.change).toBe('unchanged');
  });

  it('recording the same answers twice, or a stale shorter list, changes nothing', () => {
    const m = meta();
    const one = recordAnswers(emptyProgress(), m, [X]).doc;
    const two = recordAnswers(one, m, [X, Y]).doc;
    expect(recordAnswers(two, m, [X, Y]).doc).toBe(two);
    expect(recordAnswers(two, m, [X]).doc).toBe(two);
    expect(two.sessions).toHaveLength(1);
    expect(two.sessions[0]!.a).toEqual([X, Y]);
  });

  it('a restart is a new session: answers never mix', () => {
    const first = meta();
    const restart = meta();
    expect(restart.i).not.toBe(first.i);
    let doc = recordAnswers(emptyProgress(), first, [X]).doc;
    doc = recordAnswers(doc, restart, [Y]).doc;
    expect(doc.sessions.map((s) => s.a)).toEqual([[X], [Y]]);
  });

  it('an abandoned game keeps its answered questions', () => {
    const m = meta();
    const doc = recordAnswers(recordAnswers(emptyProgress(), m, [X]).doc, m, [X, Y]).doc;
    expect(doc.sessions[0]!.a).toHaveLength(2);
  });

  it('a wrong device clock is reported, never stored', () => {
    const m = sessionMeta({ ...base, t: Date.UTC(2001, 0, 1) }, random);
    expect(recordAnswers(emptyProgress(), m, [X])).toEqual({
      change: 'rejected',
      doc: emptyProgress(),
    });
  });
});
