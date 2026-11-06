import { localDay } from '../../core/learning/day.ts';
import { mergeProgress, type MergeReport } from '../../core/learning/merge.ts';
import {
  parseProgress,
  PROGRESS_LIMITS,
  serializeProgress,
  type ProgressDoc,
} from '../../core/learning/progress.ts';
import type { Messages } from '../../i18n/messages.es.ts';
import type { SaveResult } from '../../platform/progressStore.ts';

/** Backup files (spec §11.3): export the document, import by merging. Never replaces progress. */

export type ImportPlan =
  | {
      readonly kind: 'ok';
      readonly doc: ProgressDoc;
      readonly report: MergeReport;
      /** Sessions the file adds that are dated after today: they count once their date arrives. */
      readonly futureSessions: number;
    }
  | { readonly kind: 'invalid'; readonly reason: string }
  | { readonly kind: 'newer' }
  | { readonly kind: 'too-large' };

/** What importing `text` into `current` would give; nothing is applied unless it is 'ok'. */
export function planImport(
  text: string,
  current: ProgressDoc,
  maxChars: number = PROGRESS_LIMITS.maxChars,
  today?: number,
): ImportPlan {
  const parsed = parseProgress(text);
  if (parsed.kind === 'invalid') return { kind: 'invalid', reason: parsed.reason };
  if (parsed.kind === 'newer') return { kind: 'newer' };
  const report = mergeProgress(current, parsed.doc);
  if (serializeProgress(report.doc).length > maxChars) return { kind: 'too-large' };
  // Future-dated sessions this file brings (not those already stored here).
  const known = new Set(current.sessions.map((x) => x.i));
  const futureSessions =
    today === undefined
      ? 0
      : report.doc.sessions.filter((x) => !known.has(x.i) && localDay(x.t, x.z) > today).length;
  return { kind: 'ok', doc: report.doc, report, futureSessions };
}

/** A file larger than this cannot hold a valid document (4 bytes per character at most in UTF-8). */
export function fileTooLarge(bytes: number): boolean {
  return bytes > PROGRESS_LIMITS.maxChars * 4;
}

export function exportFileName(day: string): string {
  return `geo-progreso-${day}.json`;
}

/**
 * What the backup screen says after an import, in three steps: the file is valid, the data were
 * merged, and the progress was (or was not) saved. Success is only claimed once it is saved.
 */
export function importMessage(
  plan: ImportPlan,
  save: SaveResult | null,
  t: Messages['learning']['data'],
): { readonly ok: boolean; readonly text: string } {
  if (plan.kind === 'invalid') return { ok: false, text: t.invalid };
  if (plan.kind === 'newer') return { ok: false, text: t.newer };
  if (plan.kind === 'too-large') return { ok: false, text: t.tooLarge };
  const { added, extended, conflicts } = plan.report;
  if (added + extended === 0) return { ok: true, text: t.nothingNew };
  const parts = [t.valid, t.merged(added, extended, conflicts.length)];
  if (plan.futureSessions > 0) parts.push(t.future(plan.futureSessions));
  const ok = save?.kind === 'saved';
  parts.push(ok ? t.saved : t.notSaved);
  return { ok, text: parts.join(' ') };
}
