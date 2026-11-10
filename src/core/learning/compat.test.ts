import { describe, expect, it } from 'vitest';
import { deriveItems } from './mastery.ts';
import { conflictCopyId, fnv1a32, mergeProgress } from './merge.ts';
import { parseProgress, type ProgressDoc } from './progress.ts';

/**
 * Fingerprints of schema 1 behaviour, recorded on the code of S6 cut 1 before schema 2 and the
 * per-answer counting policy existed. Classic sessions must keep merging to the same bytes and the
 * same conflict-copy ids, and documents without assisted answers must derive the same items.
 * If one changes on purpose, say why in the commit that changes it.
 */
const ENTITIES = [
  'ESP',
  'FRA',
  'ITA',
  'DEU',
  'GBR',
  'PRT',
  'IRL',
  'BEL',
  'NLD',
  'LUX',
  'POL',
  'AUT',
];
const MODES = ['locate', 'place', 'flags', 'capitals'] as const;
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1, 9);

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** One schema 1 document as JSON text. `guided` adds assisted (Locate guided) sessions. */
export function schema1Text(seed: number, guided: boolean): string {
  const rnd = lcg(seed);
  const int = (n: number) => Math.floor(rnd() * n);
  const sessions = [];
  const count = 1 + int(30);
  for (let n = 0; n < count; n++) {
    const assisted = guided && int(4) === 0;
    const m = assisted ? 'locate' : MODES[int(4)]!;
    const order = [...ENTITIES].sort(() => rnd() - 0.5).slice(0, 1 + int(10));
    const a = order.map((entity) => {
      const outcome = [0, 0, 0, 1, 2][int(5)]!;
      const wrong = outcome !== 0 && m !== 'place' ? [ENTITIES[int(ENTITIES.length)]!] : 0;
      return m === 'flags' || m === 'capitals'
        ? [entity, outcome, wrong, int(2)]
        : [entity, outcome, wrong];
    });
    sessions.push({
      i: (seed * 1000 + n).toString(36).padStart(8, '0'),
      t: T0 + int(40) * DAY + int(3600) * 1000,
      z: -60,
      m,
      g: assisted ? 'group:anchors' : 'europe-extended',
      s: (1 + int(1000)).toString(36),
      v: 1,
      x: assisted ? 'guided' : int(2) === 0 ? 'review' : 'free',
      o: 'play',
      a,
    });
  }
  return JSON.stringify({ schema: 1, sessions });
}

function docs(guided: boolean): ProgressDoc[] {
  return Array.from({ length: 200 }, (_, n) => {
    const parsed = parseProgress(schema1Text(n + 1, guided));
    if (parsed.kind !== 'ok') throw new Error(`fixture ${n + 1} is not valid: ${parsed.kind}`);
    return parsed.doc;
  });
}

const print = (value: unknown) => fnv1a32(JSON.stringify(value)).toString(16);

describe('schema 1 compatibility fingerprints', () => {
  it('classic documents: merged sessions are unchanged', () => {
    const all = [...docs(false), ...docs(true)];
    expect(print(all.map((d) => mergeProgress(d, d).doc.sessions))).toBe('e78d2f7b');
  });

  it('conflict copy ids of classic sessions are unchanged', () => {
    const all = [...docs(false), ...docs(true)];
    expect(print(all.flatMap((d) => d.sessions.map(conflictCopyId)))).toBe('bd3848c7');
  });

  it('documents without assisted answers: derived items are unchanged', () => {
    expect(print(docs(false).map((d) => [...deriveItems(d)]))).toBe('f3213fb6');
  });
});
