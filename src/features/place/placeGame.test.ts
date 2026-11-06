import { describe, expect, it } from 'vitest';
import { PLACE_RULES } from '../../core/game/place.ts';
import { toleranceKm } from '../../core/game/placement.ts';
import { createSession } from '../../core/game/session.ts';
import { bboxCentre, pieceOf } from '../../core/geo/piece.ts';
import type { Point, Polygon } from '../../core/geo/types.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended } from '../../data/gameSets.ts';
import {
  canCheck,
  pieceHits,
  spawnFrame,
  initPlaceGame,
  landedOn,
  placeAutoAdvanceDelay,
  placeGameReducer,
  placeHighlights,
  type PlaceAction,
  type PlaceGameState,
} from './placeGame.ts';

const K = europe.projection.kmPerUnit;
const reduce = placeGameReducer(europe, PLACE_RULES);
const run = (s: PlaceGameState, ...actions: PlaceAction[]) => actions.reduce(reduce, s);
const country = (id: string) => europe.countries.find((c) => c.id === id)!;
const tolOf = (id: string) =>
  toleranceKm(pieceOf(country(id), PLACE_RULES.piecePolicy, K).areaKm2, PLACE_RULES.tolerance);

/** A game whose questions are known (BEL, then DEU). */
const game = (questions: readonly string[] = ['BEL', 'DEU']): PlaceGameState => ({
  ...initPlaceGame(europeExtended, europe, 1, 7),
  session: createSession(questions, 1),
  piece: pieceOf(country(questions[0]!), PLACE_RULES.piecePolicy, K),
});
/** Drop the piece `km` away from its true position (east), as a finished drag would. */
const dropAt = (km: number, angle = 0): PlaceAction[] => [
  { type: 'drag-start' },
  { type: 'drag-end', offset: [(Math.cos(angle) * km) / K, (Math.sin(angle) * km) / K] },
];
const check: PlaceAction = { type: 'check' };

describe('placing and checking', () => {
  it('starts with no piece on the map until it is spawned at the view centre', () => {
    const s = game();
    expect(s.offset).toBeNull();
    expect(canCheck(s)).toBe(false);
    const centre: Point = [500, 400];
    const spawned = run(s, { type: 'spawn', viewCentre: centre });
    const [cx, cy] = bboxCentre(spawned.piece.bbox);
    expect(spawned.offset![0] + cx).toBeCloseTo(500, 9);
    expect(spawned.offset![1] + cy).toBeCloseTo(400, 9);
  });

  it('check without a piece, while dragging, or without moving after a failure costs nothing', () => {
    const s = game();
    expect(run(s, check)).toBe(s);
    const dragging = run(s, { type: 'spawn', viewCentre: [0, 0] }, { type: 'drag-start' });
    expect(run(dragging, check)).toBe(dragging);
    const failed = run(s, ...dropAt(tolOf('BEL') * 1.1), check);
    expect(failed.session.wrongAnswers).toHaveLength(1);
    expect(canCheck(failed)).toBe(false);
    expect(run(failed, check)).toBe(failed);
  });

  it('a placement within tolerance is correct, scores 100 and snaps exactly to its place', () => {
    const s = run(game(), ...dropAt(tolOf('BEL') * 0.9, 1), check);
    expect(s.feedback).toEqual({ kind: 'correct', points: 100 });
    expect(s.session.score).toBe(100);
    expect(s.offset).toEqual([0, 0]);
    expect(placeAutoAdvanceDelay(s, PLACE_RULES)).toBe(1200);
  });

  it('a wrong placement gives neutral feedback: no country, no distance, no direction', () => {
    const s = run(game(), ...dropAt(tolOf('BEL') * 1.1), check);
    expect(s.feedback).toEqual({ kind: 'wrong', attemptsLeft: 2 });
    expect(Object.keys(s.feedback!).sort()).toEqual(['attemptsLeft', 'kind']);
    expect(s.attempts).toHaveLength(1);
    expect(s.attempts[0]!.errorKm).toBeCloseTo(tolOf('BEL') * 1.1, 6);
  });

  it('three failures reveal the answer and frame the piece, not the country with its islands', () => {
    const esp = game(['ESP', 'DEU']);
    const s = run(esp, ...dropAt(200), check, ...dropAt(300), check, ...dropAt(400), check);
    expect(s.feedback).toEqual({ kind: 'revealed', id: 'ESP' });
    expect(s.offset).toEqual([0, 0]);
    expect(s.focus).toEqual({ id: 'ESP', nonce: 1, bounds: s.piece.bbox });
    expect(s.piece.bbox).not.toEqual(country('ESP').bbox); // Canary Islands left out
    expect(placeAutoAdvanceDelay(s, PLACE_RULES)).toBeNull();
    expect(s.log).toEqual([{ questionId: 'ESP', outcome: 'revealed', attempts: s.attempts }]);
  });

  it('the evaluated position is the dropped one, lift included (nothing is subtracted)', () => {
    const tol = tolOf('BEL');
    // A drop whose lift alone pushes it just past the tolerance must fail.
    const s = run(
      game(),
      { type: 'drag-start' },
      { type: 'drag-end', offset: [0, -(tol * 1.01) / K] },
      check,
    );
    expect(s.feedback?.kind).toBe('wrong');
  });

  it('ignores moves and checks once the question is answered', () => {
    const s = run(game(), ...dropAt(0), check);
    expect(run(s, ...dropAt(500), check)).toEqual({ ...s, dragging: false });
  });
});

describe('moving on', () => {
  it('next advances once, marks the country as placed and brings a new piece', () => {
    const answered = run(game(), ...dropAt(0), check);
    const next = run(answered, { type: 'next', expectedIndex: 0 });
    expect(next.session.index).toBe(1);
    expect(next.placed).toEqual(['BEL']);
    expect(next.piece.countryId).toBe('DEU');
    expect(next.offset).toBeNull();
    expect(next.attempts).toEqual([]);
    expect(run(next, { type: 'next', expectedIndex: 0 })).toBe(next);
    expect(placeHighlights(next)).toEqual(new Map([['BEL', 'placed']]));
  });

  it('highlights the current answer as correct or revealed', () => {
    expect(placeHighlights(run(game(), ...dropAt(0), check)).get('BEL')).toBe('correct');
  });
});

describe('landedOn', () => {
  const bel = pieceOf(country('BEL'), PLACE_RULES.piecePolicy, K);
  const toPoint = (p: Point): Point => {
    const [cx, cy] = bboxCentre(bel.bbox);
    return [p[0] - cx, p[1] - cy];
  };

  it('names the country under the centre of the piece, or null at sea', () => {
    expect(landedOn(bel, toPoint(country('DEU').labelPoint), europe)).toBe('DEU');
    expect(landedOn(bel, toPoint([150, 650]), europe)).toBeNull(); // Atlantic, west of Portugal
  });

  it('respects enclaves (San Marino inside Italy)', () => {
    expect(landedOn(bel, toPoint(country('SMR').labelPoint), europe)).toBe('SMR');
  });
});

describe('requested cases', () => {
  it.each([
    ['PRT', 14, 89],
    ['HRV', 0, 70],
    ['GRC', 0, 109],
    ['NOR', 21, 120],
    ['MLT', 0, 25],
  ])(
    '%s: %i omitted polygons, tolerance ≈ %i km, exact and near-threshold placements',
    (id, omitted, tol) => {
      const piece = pieceOf(country(id), PLACE_RULES.piecePolicy, K);
      expect(piece.omittedPolygons).toHaveLength(omitted);
      expect(tolOf(id)).toBeCloseTo(tol, -0.3);
      const g = game([id, 'DEU']);
      expect(run(g, ...dropAt(0), check).feedback?.kind).toBe('correct');
      expect(run(g, ...dropAt(tolOf(id) * 0.999, 2), check).feedback?.kind).toBe('correct');
      expect(run(g, ...dropAt(tolOf(id) * 1.001, 4), check).feedback?.kind).toBe('wrong');
    },
  );
});

describe('pieceHits (press on the piece)', () => {
  const square: Polygon = [
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
  ];
  const ring: Polygon = [
    [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ],
    [
      [10, 10],
      [10, 90],
      [90, 90],
      [90, 10],
    ],
  ];

  it('hits the geometry at any size', () => {
    expect(pieceHits([5, 5], [square], [5, 5], 10, 10)).toBe(true);
  });

  it('a small piece (< 44 px on screen) is also grabbed within the 22 px halo', () => {
    // 10 units × 2 px = 20 px: halo shown; a press 20 px from the centre grabs it.
    expect(pieceHits([5 + 10, 5], [square], [5, 5], 10, 2)).toBe(true);
    expect(pieceHits([5 + 12, 5], [square], [5, 5], 10, 2)).toBe(false);
  });

  it('a large piece has no invisible halo: a press near its bbox centre outside the shape pans', () => {
    // A frame-shaped piece whose bbox centre is empty, 100 units × 2 px = 200 px on screen.
    expect(pieceHits([50, 50], [ring], [50, 50], 100, 2)).toBe(false);
  });
});

describe('spawnFrame (new piece too large for the view)', () => {
  const viewport = { width: 390, height: 700 };

  it('asks for no framing when the piece is at most 60 % of the shorter side', () => {
    expect(spawnFrame([0, 0, 100, 100], viewport, 2, 0.6)).toBeNull(); // 200 px ≤ 234 px
  });

  it('frames a piece above 60 % even if it still fits, so it ends at most at 60 %', () => {
    // 140 units × 2 px = 280 px: fits in 390 px, but above 234 px.
    const box = spawnFrame([0, 0, 140, 100], viewport, 2, 0.6)!;
    expect(box).not.toBeNull();
    const [x0, y0, x1, y1] = box;
    expect((x0 + x1) / 2).toBeCloseTo(70, 9);
    expect((y0 + y1) / 2).toBeCloseTo(50, 9);
    // Framing this box in the view leaves the piece at 60 % of the box's size.
    expect(140 / Math.max(x1 - x0, y1 - y0)).toBeCloseTo(0.6, 9);
    expect(Math.max(x1 - x0, y1 - y0) * 2).toBeGreaterThan(390); // does not fit: will be framed
  });
});

describe('initPlaceGame with explicit questions', () => {
  it('uses them in order and starts with the first piece', () => {
    const s = initPlaceGame(europeExtended, europe, 5, 1, undefined, ['ITA', 'ESP']);
    expect(s.session.questions).toEqual(['ITA', 'ESP']);
    expect(s.piece.countryId).toBe('ITA');
  });
});
