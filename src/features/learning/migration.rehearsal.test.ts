import { describe, expect, it } from 'vitest';
// Importing the fixture also registers the 3 compat fingerprint tests here; compat.test.ts stays
// untouched on purpose (it pins schema 1 behaviour).
import { schema1Text } from '../../core/learning/compat.test.ts';
import { deriveItems } from '../../core/learning/mastery.ts';
import {
  emptyProgress,
  parseProgress,
  serializeProgress,
  type LessonMeta,
} from '../../core/learning/progress.ts';
import {
  openProgressStore,
  PROGRESS_KEY,
  V1_BACKUP_KEY,
  type KeyValueStorage,
} from '../../platform/progressStore.ts';
import { planImport } from './importExport.ts';
import { recordAnswers } from './recording.ts';

/**
 * Migration rehearsal (plan D1, step 1): schema 1 documents like those of the cut 1 test version,
 * through the real store, a first lesson, a reload, an export and an import elsewhere.
 */
class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

const lesson: LessonMeta = {
  i: 'rehearsal00001',
  t: Date.UTC(2026, 10, 11, 10),
  z: -60,
  m: 'mixed',
  g: 'europe-extended',
  s: '1',
  v: 1,
  x: 'lesson',
  o: 'path',
  n: 'eu.anchors.1',
  q: 1,
};
const answers = (doc: { sessions: readonly { a: readonly unknown[] }[] }) =>
  doc.sessions.reduce((n, s) => n + s.a.length, 0);

describe('migration rehearsal: schema 1 → 2', () => {
  for (const [seed, guided] of [
    [1, false],
    [7, true],
    [42, true],
    [99, false],
  ] as const) {
    it(`document ${seed}${guided ? ' (with guided sessions)' : ''}: nothing is lost on the way`, () => {
      const original = schema1Text(seed, guided);
      const v1 = parseProgress(original);
      if (v1.kind !== 'ok') throw new Error(v1.kind);
      const storage = new MemoryStorage();
      storage.setItem(PROGRESS_KEY, original);

      // 1. Loaded as it was: same sessions, same answers, same items.
      const store = openProgressStore(storage, () => lesson.t);
      const loaded = store.load();
      expect(loaded.doc.sessions.length).toBe(v1.doc.sessions.length);
      expect(answers(loaded.doc)).toBe(answers(v1.doc));
      expect(deriveItems(loaded.doc)).toEqual(deriveItems(v1.doc));

      // 2. The first lesson answer: saved as schema 2, the original kept aside byte for byte.
      const next = recordAnswers(loaded.doc, lesson, [['ESP', 0, 0, 'th', 0]]).doc;
      expect(store.save(next).kind).toBe('saved');
      expect(storage.getItem(V1_BACKUP_KEY)).toBe(original);
      expect(JSON.parse(storage.getItem(PROGRESS_KEY)!).schema).toBe(2);

      // 3. A reload finds every old session and the new one.
      const reloaded = openProgressStore(storage, () => lesson.t).load().doc;
      expect(reloaded.sessions.length).toBe(v1.doc.sessions.length + 1);
      expect(answers(reloaded)).toBe(answers(v1.doc) + 1);

      // 4. Export, import in an empty browser, and again: identical, then nothing added.
      const file = serializeProgress(reloaded);
      const imported = planImport(file, emptyProgress());
      if (imported.kind !== 'ok') throw new Error(imported.kind);
      expect(serializeProgress(imported.doc)).toBe(serializeProgress(reloaded));
      const again = planImport(file, imported.doc);
      if (again.kind !== 'ok') throw new Error(again.kind);
      expect(again.report.added + again.report.extended).toBe(0);
    });
  }

  it('a schema 1 backup file still imports into a schema 2 browser and merges', () => {
    const current = parseProgress(schema1Text(3, false));
    if (current.kind !== 'ok') throw new Error(current.kind);
    const plan = planImport(schema1Text(5, true), current.doc);
    expect(plan.kind).toBe('ok');
  });
});
