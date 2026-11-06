import { mergeProgress, type MergeReport } from '../../core/learning/merge.ts';
import {
  parseProgress,
  PROGRESS_LIMITS,
  serializeProgress,
  type ProgressDoc,
} from '../../core/learning/progress.ts';

/** Backup files (spec §11.3): export the document, import by merging. Never replaces progress. */

export type ImportPlan =
  | { readonly kind: 'ok'; readonly doc: ProgressDoc; readonly report: MergeReport }
  | { readonly kind: 'invalid'; readonly reason: string }
  | { readonly kind: 'newer' }
  | { readonly kind: 'too-large' };

/** What importing `text` into `current` would give; nothing is applied unless it is 'ok'. */
export function planImport(
  text: string,
  current: ProgressDoc,
  maxChars: number = PROGRESS_LIMITS.maxChars,
): ImportPlan {
  const parsed = parseProgress(text);
  if (parsed.kind === 'invalid') return { kind: 'invalid', reason: parsed.reason };
  if (parsed.kind === 'newer') return { kind: 'newer' };
  const report = mergeProgress(current, parsed.doc);
  if (serializeProgress(report.doc).length > maxChars) return { kind: 'too-large' };
  return { kind: 'ok', doc: report.doc, report };
}

/** A file larger than this cannot hold a valid document (4 bytes per character at most in UTF-8). */
export function fileTooLarge(bytes: number): boolean {
  return bytes > PROGRESS_LIMITS.maxChars * 4;
}

export function exportFileName(day: string): string {
  return `geo-progreso-${day}.json`;
}
