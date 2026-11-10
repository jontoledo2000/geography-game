import { mergeProgress } from '../core/learning/merge.ts';
import {
  emptyProgress,
  parseProgress,
  PROGRESS_LIMITS,
  serializeProgress,
  type ProgressDoc,
} from '../core/learning/progress.ts';

/**
 * The progress document in localStorage (spec §11.3–11.5.1). Nothing here promises the browser
 * will keep it: Safari can erase it after 7 days of use without visiting the site.
 *
 * Several tabs: saving reads, merges and writes in one synchronous block, and the storage event
 * lets a tab repair a write that overwrote its sessions. That sequence is not atomic: if a tab
 * whose work was overwritten closes before repairing, its last answers are lost (documented).
 */

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const PROGRESS_KEY = 'geo-app:progress';
/** The schema 1 document exactly as it was, copied once before the first schema 2 write. */
export const V1_BACKUP_KEY = 'geo-app:progress:v1-backup';
/** Prudent budget (§11.4): ~5 MB may be counted in UTF-16 bytes. */
export const SIZE_BUDGET_CHARS = 2_500_000;
export const SIZE_WARN_RATIO = 0.7;

export type LoadResult =
  | { readonly kind: 'ok' | 'fresh' | 'unavailable'; readonly doc: ProgressDoc }
  /** Unreadable: kept untouched; the first save copies it aside before writing (never at load). */
  | { readonly kind: 'invalid'; readonly doc: ProgressDoc }
  | { readonly kind: 'newer'; readonly schema: number; readonly doc: ProgressDoc };

export type SaveResult =
  | {
      readonly kind: 'saved';
      readonly doc: ProgressDoc;
      readonly size: number;
      readonly nearLimit: boolean;
    }
  | { readonly kind: 'failed'; readonly reason: 'write' | 'unavailable' | 'too-large' }
  | { readonly kind: 'read-only' };

export interface ExternalChange {
  /** The other tab's document as parsed. */
  readonly incoming: ProgressDoc;
  /** Memory merged with the other tab's document. */
  readonly doc: ProgressDoc;
  /** Memory lacked something the other tab saved. */
  readonly changed: boolean;
  /** The stored document lacks something memory has (its write overwrote ours): save again. */
  readonly needsRepair: boolean;
}

export interface ProgressStore {
  load(): LoadResult;
  save(doc: ProgressDoc): SaveResult;
  external(raw: string | null, memory: ProgressDoc): ExternalChange | null;
}

const grew = (r: { added: number; extended: number }) => r.added + r.extended > 0;

export function openProgressStore(
  storage: KeyValueStorage | null,
  now: () => number,
  budgetChars: number = SIZE_BUDGET_CHARS,
  maxChars: number = PROGRESS_LIMITS.maxChars,
): ProgressStore {
  let mode: 'writable' | 'read-only' | 'unavailable' = storage ? 'writable' : 'unavailable';
  let lastText: string | null = null;
  let lastDoc: ProgressDoc | null = null;
  /** Schema the text of `lastText` was written in. */
  let lastFrom: 1 | 2 = 2;
  /** Unreadable texts already copied aside (each one at most once). */
  const preserved = new Set<string>();

  function load(): LoadResult {
    if (!storage) return { kind: 'unavailable', doc: emptyProgress() };
    let raw: string | null;
    try {
      raw = storage.getItem(PROGRESS_KEY);
    } catch {
      mode = 'unavailable';
      return { kind: 'unavailable', doc: emptyProgress() };
    }
    if (raw === null) return { kind: 'fresh', doc: emptyProgress() };
    const parsed = parseProgress(raw);
    if (parsed.kind === 'ok') {
      lastText = raw;
      lastDoc = parsed.doc;
      lastFrom = parsed.from;
      return { kind: 'ok', doc: parsed.doc };
    }
    if (parsed.kind === 'newer') {
      mode = 'read-only';
      return { kind: 'newer', schema: parsed.schema, doc: emptyProgress() };
    }
    // Pure: no write here (it may run during a render). save() preserves it before overwriting.
    return { kind: 'invalid', doc: emptyProgress() };
  }

  function save(doc: ProgressDoc): SaveResult {
    if (mode === 'read-only') return { kind: 'read-only' };
    if (mode === 'unavailable' || !storage) return { kind: 'failed', reason: 'unavailable' };
    try {
      // One synchronous block: read, merge, write.
      const raw = storage.getItem(PROGRESS_KEY);
      let stored: ProgressDoc | null = null;
      let from: 1 | 2 = 2;
      if (raw !== null) {
        if (raw === lastText && lastDoc) {
          stored = lastDoc;
          from = lastFrom;
        } else {
          const parsed = parseProgress(raw);
          if (parsed.kind === 'ok') {
            stored = parsed.doc;
            from = parsed.from;
          } else if (parsed.kind === 'newer') {
            mode = 'read-only';
            return { kind: 'read-only' };
          } else if (!preserved.has(raw)) {
            // Throws if it cannot be copied: then the unreadable text is never overwritten.
            storage.setItem(`${PROGRESS_KEY}:invalid:${now()}`, raw);
            preserved.add(raw);
          }
        }
      }
      // Before the first schema 2 write: keep the schema 1 text as it was. Throws if it cannot be
      // copied, and then nothing is overwritten.
      if (raw !== null && from === 1 && storage.getItem(V1_BACKUP_KEY) === null) {
        storage.setItem(V1_BACKUP_KEY, raw);
      }
      const merged = stored ? mergeProgress(stored, doc).doc : doc;
      const text = serializeProgress(merged);
      if (text.length > maxChars) return { kind: 'failed', reason: 'too-large' };
      if (text !== raw) storage.setItem(PROGRESS_KEY, text);
      lastText = text;
      lastDoc = merged;
      lastFrom = 2;
      return {
        kind: 'saved',
        doc: merged,
        size: text.length,
        nearLimit: text.length > budgetChars * SIZE_WARN_RATIO,
      };
    } catch {
      return { kind: 'failed', reason: 'write' };
    }
  }

  function external(raw: string | null, memory: ProgressDoc): ExternalChange | null {
    if (raw === null) return null;
    const parsed = parseProgress(raw);
    if (parsed.kind !== 'ok') return null;
    const intoMemory = mergeProgress(memory, parsed.doc);
    return {
      incoming: parsed.doc,
      doc: intoMemory.doc,
      changed: grew(intoMemory),
      needsRepair: grew(mergeProgress(parsed.doc, memory)),
    };
  }

  return { load, save, external };
}
