import type { KeyValueStorage } from './progressStore.ts';

/**
 * What this browser has already celebrated of the passport (S7): the highest stamp level shown per
 * stamp (`unit:<id>`, `section:<id>`). Not progress: the passport itself is always derived from the
 * progress log; this only stops a celebration from coming twice. Kept in its own key, outside the
 * progress document (not exported, not merged): losing it at worst celebrates again, or not at all
 * for what was already there when the record starts.
 */
export type SeenRecord = Readonly<Record<string, 'earned' | 'gold'>>;

export const SEEN_KEY = 'geo-app:passport-seen';

export interface SeenStore {
  /** null until a first record is set (a browser that never recorded one). */
  get(): SeenRecord | null;
  /** Records `seen`, kept together with what is stored (another tab): the higher level wins. */
  set(seen: SeenRecord): void;
  /** Reads the stored record again (another tab changed it). */
  refresh(): void;
  /** Forgets the snapshot (after an import): the app then sets a new starting point. */
  rebase(): void;
  subscribe(listener: () => void): () => void;
}

const RANK = { earned: 1, gold: 2 } as const;

/** Both records, with the higher level of each stamp. */
function merge(a: SeenRecord, b: SeenRecord): SeenRecord {
  const out: Record<string, 'earned' | 'gold'> = { ...a };
  for (const [key, level] of Object.entries(b))
    if (!out[key] || RANK[level] > RANK[out[key]]) out[key] = level;
  return out;
}

function read(storage: KeyValueStorage | null): SeenRecord | null {
  try {
    const raw = storage?.getItem(SEEN_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    const seen = (value as { seen?: unknown } | null)?.seen;
    if (typeof seen !== 'object' || seen === null) return null;
    const out: Record<string, 'earned' | 'gold'> = {};
    for (const [key, level] of Object.entries(seen))
      if (level === 'earned' || level === 'gold') out[key] = level;
    return out;
  } catch {
    return null;
  }
}

export function createSeenStore(storage: KeyValueStorage | null): SeenStore {
  let current = read(storage);
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  return {
    get: () => current,
    set(seen) {
      current = merge(merge(read(storage) ?? {}, current ?? {}), seen);
      try {
        storage?.setItem(SEEN_KEY, JSON.stringify({ v: 1, seen: current }));
      } catch {
        // Still holds for this visit.
      }
      notify();
    },
    refresh() {
      const stored = read(storage);
      if (!stored) return;
      current = merge(current ?? {}, stored);
      notify();
    },
    rebase() {
      current = null;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The store of this browser (localStorage when there is one). */
export function browserSeenStore(): SeenStore {
  let storage: KeyValueStorage | null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  const store = createSeenStore(storage);
  // Another tab celebrated something: never celebrate it here again.
  window.addEventListener('storage', (event) => {
    if (event.key === SEEN_KEY) store.refresh();
  });
  return store;
}
