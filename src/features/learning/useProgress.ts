import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  emptyProgress,
  type AnswerTuple,
  type LessonAnswer,
  type LessonMeta,
  type ProgressDoc,
  type SessionMeta,
} from '../../core/learning/progress.ts';
import {
  openProgressStore,
  PROGRESS_KEY,
  type KeyValueStorage,
  type LoadResult,
  type SaveResult,
} from '../../platform/progressStore.ts';
import { mergeProgress } from '../../core/learning/merge.ts';
import { recordAnswers, refusalReason } from './recording.ts';

/** Records a classic or a lesson session (the whole answer list so far). */
export interface Recorder {
  (meta: SessionMeta, answers: readonly AnswerTuple[]): void;
  (meta: LessonMeta, answers: readonly LessonAnswer[]): void;
}

export type SaveStatus = LoadResult['kind'] | SaveResult['kind'] | 'too-large';

export interface ProgressState {
  readonly progress: ProgressDoc;
  /** How the document was loaded (welcome screen when 'fresh' or empty). */
  readonly loaded: LoadResult;
  readonly status: SaveStatus;
  /** The stored document was unreadable when the app opened (kept aside, never deleted). */
  readonly loadedInvalid: boolean;
  readonly nearLimit: boolean;
  /** Another tab wrote progress since this one opened. */
  readonly otherTab: boolean;
  /** An answer was refused because the device clock is outside 2017–2100. */
  readonly clockWrong: boolean;
  /** An answer was refused for another reason than the clock (a bug): nothing silent. */
  readonly refused: boolean;
  record: Recorder;
  /** Replaces the in-memory document (import); saving merges it with the stored one. */
  replace(doc: ProgressDoc): void;
  /**
   * Applies an imported (already merged) document and saves it at once, returning the save result
   * so the screen only claims success once it is stored. On failure the stored progress is
   * untouched and the merged data stay in this tab (a superset: nothing is lost).
   */
  importDoc(doc: ProgressDoc): SaveResult;
}

function browserStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The progress document of this browser, saved after every change (spec §11.3). */
export function useProgress(): ProgressState {
  const store = useMemo(() => openProgressStore(browserStorage(), Date.now), []);
  const [loaded] = useState(() => store.load());
  const [progress, setProgress] = useState<ProgressDoc>(loaded.doc);
  const [status, setStatus] = useState<SaveStatus>(loaded.kind);
  const [nearLimit, setNearLimit] = useState(false);
  const [otherTab, setOtherTab] = useState(false);
  const [clockWrong, setClockWrong] = useState(false);
  const [refused, setRefused] = useState(false);
  const progressRef = useRef(progress);
  const savedRef = useRef(loaded.doc);

  const save = useCallback(
    (doc: ProgressDoc) => {
      savedRef.current = doc;
      const r = store.save(doc);
      setStatus(r.kind === 'failed' && r.reason === 'too-large' ? 'too-large' : r.kind);
      setNearLimit(r.kind === 'saved' && r.nearLimit);
    },
    [store],
  );

  useEffect(() => {
    progressRef.current = progress;
    if (progress !== savedRef.current) save(progress);
  }, [progress, save]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== PROGRESS_KEY) return;
      const change = store.external(e.newValue, progressRef.current);
      if (!change) return;
      setOtherTab(true);
      // Merge into the live state (not the ref): an answer recorded but not yet committed survives.
      if (change.changed) {
        setProgress((doc) => {
          const merged = mergeProgress(doc, change.incoming);
          return merged.added + merged.extended > 0 ? merged.doc : doc;
        });
      } else if (change.needsRepair) save(progressRef.current);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [store, save]);

  const record = useCallback(
    (meta: SessionMeta | LessonMeta, answers: readonly (AnswerTuple | LessonAnswer)[]) => {
      const apply = (doc: ProgressDoc) =>
        meta.m === 'mixed'
          ? recordAnswers(doc, meta, answers as readonly LessonAnswer[])
          : recordAnswers(doc, meta, answers as readonly AnswerTuple[]);
      if (apply(emptyProgress()).change === 'rejected') {
        if (refusalReason(meta) === 'clock') setClockWrong(true);
        else setRefused(true);
      }
      setProgress((doc) => apply(doc).doc);
    },
    [],
  ) as Recorder;

  const replace = useCallback((doc: ProgressDoc) => setProgress(doc), []);

  const importDoc = useCallback(
    (imported: ProgressDoc): SaveResult => {
      // Merge with the live state: another tab may have added data while the file was read.
      const doc = mergeProgress(progressRef.current, imported).doc;
      const r = store.save(doc);
      const next = r.kind === 'saved' ? r.doc : doc;
      savedRef.current = next;
      setStatus(r.kind === 'failed' && r.reason === 'too-large' ? 'too-large' : r.kind);
      setNearLimit(r.kind === 'saved' && r.nearLimit);
      setProgress(next);
      return r;
    },
    [store],
  );

  return {
    progress,
    loaded,
    status,
    loadedInvalid: loaded.kind === 'invalid',
    nearLimit,
    otherTab,
    clockWrong,
    refused,
    record,
    replace,
    importDoc,
  };
}
