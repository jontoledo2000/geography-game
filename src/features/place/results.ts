import type { Piece } from '../../core/geo/piece.ts';
import type { BBox, Point } from '../../core/geo/types.ts';
import type { Messages } from '../../i18n/messages.es.ts';
import type { PlaceQuestionLog } from './placeGame.ts';

/** Distances in results are nominal map km (see placement.ts): shown rounded to 10 km. */
export function formatErrorKm(km: number): number {
  return Math.round(km / 10) * 10;
}

/** Questions with at least one failed placement (including revealed ones). */
export function placeMistakes(log: readonly PlaceQuestionLog[]): readonly PlaceQuestionLog[] {
  return log.filter((l) => l.attempts.length > 0);
}

/** «Polonia: a 340 km (sobre Alemania), a 80 km (en el mar)». */
export function mistakeText(
  log: PlaceQuestionLog,
  m: Messages['results'],
  name: (id: string) => string,
): string {
  const attempts = log.attempts.map((a) =>
    m.placeAttempt(formatErrorKm(a.errorKm), a.landedOn ? m.landedOn(name(a.landedOn)) : m.atSea),
  );
  return m.placeMistake(name(log.questionId), attempts.join(', '));
}

/** Box framing the piece at its true place and every failed placement of it. */
export function reviewBounds(piece: Piece, offsets: readonly Point[]): BBox {
  const [x0, y0, x1, y1] = piece.bbox;
  return offsets.reduce<BBox>(
    (b, [dx, dy]) => [
      Math.min(b[0], x0 + dx),
      Math.min(b[1], y0 + dy),
      Math.max(b[2], x1 + dx),
      Math.max(b[3], y1 + dy),
    ],
    piece.bbox,
  );
}
