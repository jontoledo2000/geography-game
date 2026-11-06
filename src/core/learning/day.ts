/**
 * Local calendar days. `core` never reads the clock: callers pass the instant `t` (ms UTC) and
 * `z`, the value of `Date#getTimezoneOffset()` when it happened (minutes, positive west of UTC).
 */

const MS_PER_DAY = 86_400_000;

/** Whole days since 1970-01-01 of the local calendar at offset `z`. */
export function localDay(t: number, z: number): number {
  return Math.floor((t - z * 60_000) / MS_PER_DAY);
}

/** `YYYY-MM-DD` of a local day number. */
export function dayString(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}
