import type { Stamp } from './pathView.ts';

/**
 * Achievements (S7): a stamp of the passport reaching a level it never reached before in this
 * browser. Pure.
 *
 * The passport itself is derived from the progress log by the path's own rules (`stamps`); the only
 * extra record is what has already been celebrated: the highest level recognised per stamp, which
 * never goes down. So a unit gilded in Arcade, a practice or a lesson is celebrated once, wherever
 * it happened, and a gold lost (a lapse) and regained is not celebrated again.
 */
export type StampLevel = 'earned' | 'gold';

/** Highest level recognised per stamp, keyed `unit:<id>` or `section:<id>`. */
export type SeenStamps = Readonly<Record<string, StampLevel>>;

export interface Achievement {
  readonly kind: Stamp['kind'];
  readonly id: string;
  readonly level: StampLevel;
}

const RANK: Readonly<Record<Stamp['state'], number>> = { pending: 0, earned: 1, gold: 2 };

export const stampKey = (s: { readonly kind: Stamp['kind']; readonly id: string }): string =>
  `${s.kind}:${s.id}`;

/** What the passport shows now, as a seen record (the starting point of a browser). */
export function seenOf(stamps: readonly Stamp[]): SeenStamps {
  const seen: Record<string, StampLevel> = {};
  for (const s of stamps) if (s.state !== 'pending') seen[stampKey(s)] = s.state;
  return seen;
}

/** Stamps above their recognised level, in passport order. */
export function newAchievements(
  seen: SeenStamps,
  stamps: readonly Stamp[],
): readonly Achievement[] {
  return stamps.flatMap((s): Achievement[] =>
    s.state !== 'pending' && RANK[s.state] > RANK[seen[stampKey(s)] ?? 'pending']
      ? [{ kind: s.kind, id: s.id, level: s.state }]
      : [],
  );
}

/** The seen record after celebrating `achievements` (never lowers a level). */
export function acknowledge(seen: SeenStamps, achievements: readonly Achievement[]): SeenStamps {
  const next: Record<string, StampLevel> = { ...seen };
  for (const a of achievements) {
    const key = stampKey(a);
    if (RANK[a.level] > RANK[next[key] ?? 'pending']) next[key] = a.level;
  }
  return next;
}
