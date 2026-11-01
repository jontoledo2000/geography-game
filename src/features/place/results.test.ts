import { describe, expect, it } from 'vitest';
import { PLACE_RULES } from '../../core/game/place.ts';
import { pieceOf } from '../../core/geo/piece.ts';
import { europe } from '../../data/europe.ts';
import { es } from '../../i18n/messages.es.ts';
import type { PlaceQuestionLog } from './placeGame.ts';
import { formatErrorKm, mistakeText, placeMistakes, reviewBounds } from './results.ts';

const log = (
  questionId: string,
  kms: readonly [number, string | null][],
  outcome: 'correct' | 'revealed' = 'correct',
): PlaceQuestionLog => ({
  questionId,
  outcome,
  attempts: kms.map(([errorKm, landedOn], i) => ({ offset: [i + 1, 0], errorKm, landedOn })),
});
const name = (id: string) => ({ POL: 'Polonia', DEU: 'Alemania' })[id as 'POL' | 'DEU'];

describe('formatErrorKm', () => {
  it('rounds to 10 km', () => {
    expect(formatErrorKm(334)).toBe(330);
    expect(formatErrorKm(335)).toBe(340);
    expect(formatErrorKm(26)).toBe(30);
  });
});

describe('placeMistakes', () => {
  it('keeps only questions with at least one failed attempt', () => {
    const logs = [
      log('FRA', []),
      log('POL', [[340, 'DEU']]),
      log(
        'ESP',
        [
          [200, null],
          [150, null],
          [130, null],
        ],
        'revealed',
      ),
    ];
    expect(placeMistakes(logs).map((l) => l.questionId)).toEqual(['POL', 'ESP']);
  });
});

describe('mistakeText', () => {
  it('lists each failed attempt with its rounded distance and where it landed', () => {
    expect(
      mistakeText(
        log('POL', [
          [337, 'DEU'],
          [82, null],
        ]),
        es.results,
        name,
      ),
    ).toBe('Polonia: a 340 km (sobre Alemania), a 80 km (en el mar)');
  });
});

describe('reviewBounds', () => {
  it('covers the piece at its true place and every failed placement', () => {
    const country = europe.countries.find((c) => c.id === 'POL')!;
    const piece = pieceOf(country, PLACE_RULES.piecePolicy, europe.projection.kmPerUnit);
    const b = reviewBounds(piece, [
      [-30, 10],
      [5, -40],
    ]);
    expect(b[0]).toBeCloseTo(piece.bbox[0] - 30, 9);
    expect(b[1]).toBeCloseTo(piece.bbox[1] - 40, 9);
    expect(b[2]).toBeCloseTo(piece.bbox[2] + 5, 9);
    expect(b[3]).toBeCloseTo(piece.bbox[3] + 10, 9);
  });
});
