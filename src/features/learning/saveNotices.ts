import type { Messages } from '../../i18n/messages.es.ts';
import type { SaveStatus } from './useProgress.ts';

export interface SaveFlags {
  readonly status: SaveStatus;
  readonly loadedInvalid: boolean;
  readonly nearLimit: boolean;
  readonly otherTab: boolean;
  readonly clockWrong: boolean;
  /** An answer was refused for another reason (a bug): it was not saved. */
  readonly refused?: boolean;
}

/** The save notices to show, most serious first. Never promises that progress is kept for good. */
export function saveNotices(flags: SaveFlags, t: Messages['learning']['save']): readonly string[] {
  const out: string[] = [];
  if (flags.clockWrong) out.push(t.clock);
  if (flags.refused) out.push(t.refused);
  if (flags.loadedInvalid) out.push(t.preserved);
  if (flags.status === 'newer') out.push(t.newer);
  if (flags.status === 'too-large') out.push(t.tooLarge);
  if (['unavailable', 'failed', 'read-only'].includes(flags.status)) out.push(t.notSaving);
  if (flags.nearLimit) out.push(t.nearLimit);
  if (flags.otherTab) out.push(t.otherTab);
  return out;
}
