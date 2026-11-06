import type { GameSet } from '../../core/game/gameSet.ts';
import {
  createPlaceGame,
  PLACE_RULES,
  placeAnswerId,
  type PlaceRules,
} from '../../core/game/place.ts';
import { evaluatePlacement, toleranceKm } from '../../core/game/placement.ts';
import {
  createSession,
  nextQuestion,
  submitAnswer,
  type SessionState,
} from '../../core/game/session.ts';
import { pointInPolygon } from '../../core/geo/geometry.ts';
import { bboxCentre, clampPieceOffset, pieceOf, type Piece } from '../../core/geo/piece.ts';
import type { BBox, MapDataset, Point, Polygon } from '../../core/geo/types.ts';
import type { HighlightKind } from '../../map/MapView.tsx';

/**
 * State of the Place game screen: the core session plus the piece being placed. Pure (no React,
 * no timers, no DOM), so every transition is unit-tested. Positions are offsets in map units.
 */
export interface PlaceAttempt {
  readonly offset: Point;
  readonly errorKm: number;
  /** Country under the centre of the piece, or null at sea. Shown in results only. */
  readonly landedOn: string | null;
}

export interface PlaceQuestionLog {
  readonly questionId: string;
  /** Failed attempts, in order. */
  readonly attempts: readonly PlaceAttempt[];
  readonly outcome: 'correct' | 'revealed';
}

/** Neutral by design: a failure never says where the piece is, how far, or in which direction. */
export type PlaceFeedback =
  | { readonly kind: 'correct'; readonly points: number }
  | { readonly kind: 'wrong'; readonly attemptsLeft: number }
  | { readonly kind: 'revealed'; readonly id: string };

export interface PlaceGameState {
  /** Identifies one game: a restart gets a new key, so nothing from the old game can act on it. */
  readonly gameKey: number;
  readonly session: SessionState;
  readonly piece: Piece;
  /** null until the piece is put on the map (it needs the view centre). */
  readonly offset: Point | null;
  readonly dragging: boolean;
  /** Check is only possible after moving the piece since the last failure. */
  readonly movedSinceCheck: boolean;
  /** Failed attempts of the current question. */
  readonly attempts: readonly PlaceAttempt[];
  readonly log: readonly PlaceQuestionLog[];
  /** Questions already closed (correct or revealed): drawn discreetly, never interactive. */
  readonly placed: readonly string[];
  readonly feedback: PlaceFeedback | null;
  readonly focus: { readonly id: string; readonly nonce: number; readonly bounds: BBox } | null;
}

export type PlaceAction =
  /** Put the piece (its bbox centre) at the view centre: start of a question, or "bring it back". */
  | { readonly type: 'spawn'; readonly viewCentre: Point }
  | { readonly type: 'drag-start' }
  /** A drag ended (release, cancel, second finger): the piece stays here. */
  | { readonly type: 'drag-end'; readonly offset: Point }
  /** Keyboard move to an absolute offset. */
  | { readonly type: 'nudge'; readonly offset: Point }
  | { readonly type: 'check' }
  /** Continue button, Enter, or the auto-advance timer. */
  | { readonly type: 'next'; readonly expectedIndex: number };

export type PlaceDataset = Pick<MapDataset, 'countries' | 'projection' | 'width' | 'height'>;

const pieceFor = (id: string, dataset: PlaceDataset, rules: PlaceRules): Piece => {
  const country = dataset.countries.find((c) => c.id === id);
  if (!country) throw new Error(`Place: unknown country ${id}`);
  return pieceOf(country, rules.piecePolicy, dataset.projection.kmPerUnit);
};

export function initPlaceGame(
  set: GameSet,
  dataset: PlaceDataset,
  seed: number,
  gameKey: number,
  rules: PlaceRules = PLACE_RULES,
  questions?: readonly string[],
): PlaceGameState {
  const session = questions
    ? createSession(questions, seed)
    : createPlaceGame(set, dataset, seed, rules);
  return {
    gameKey,
    session,
    piece: pieceFor(session.questions[0]!, dataset, rules),
    offset: null,
    dragging: false,
    movedSinceCheck: false,
    attempts: [],
    log: [],
    placed: [],
    feedback: null,
    focus: null,
  };
}

/** Country containing the centre of the moved piece (even-odd: enclaves are their own). */
export function landedOn(piece: Piece, offset: Point, dataset: PlaceDataset): string | null {
  const [cx, cy] = bboxCentre(piece.bbox);
  const p: Point = [cx + offset[0], cy + offset[1]];
  const inBox = ([x0, y0, x1, y1]: BBox) => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
  const hits = dataset.countries.filter(
    (c) => inBox(c.bbox) && c.polygons.some((poly) => pointInPolygon(p, poly)),
  );
  return hits[0]?.id ?? null;
}

export function canCheck(s: PlaceGameState): boolean {
  return s.session.phase.kind === 'asking' && s.offset !== null && !s.dragging && s.movedSinceCheck;
}

export function placeGameReducer(dataset: PlaceDataset, rules: PlaceRules) {
  const coverage: BBox = [0, 0, dataset.width, dataset.height];
  const kmPerUnit = dataset.projection.kmPerUnit;

  return (state: PlaceGameState, action: PlaceAction): PlaceGameState => {
    const asking = state.session.phase.kind === 'asking';
    const clamp = (o: Point) => clampPieceOffset(o, state.piece, coverage);

    switch (action.type) {
      case 'spawn': {
        if (!asking) return state;
        const [cx, cy] = bboxCentre(state.piece.bbox);
        const offset = clamp([action.viewCentre[0] - cx, action.viewCentre[1] - cy]);
        return { ...state, offset, dragging: false, movedSinceCheck: true };
      }
      case 'drag-start':
        return asking ? { ...state, dragging: true } : state;
      case 'drag-end':
        if (!asking) return state.dragging ? { ...state, dragging: false } : state;
        return { ...state, offset: clamp(action.offset), dragging: false, movedSinceCheck: true };
      case 'nudge':
        if (!asking || state.offset === null || state.dragging) return state;
        return { ...state, offset: clamp(action.offset), movedSinceCheck: true };
      case 'next': {
        const session = nextQuestion(state.session, action.expectedIndex);
        if (session === state.session) return state;
        const closed = state.session.questions[state.session.index]!;
        const nextId = session.questions[session.index];
        return {
          ...state,
          session,
          placed: [...state.placed, closed],
          piece:
            session.phase.kind === 'asking' && nextId
              ? pieceFor(nextId, dataset, rules)
              : state.piece,
          offset: session.phase.kind === 'asking' ? null : state.offset,
          dragging: false,
          movedSinceCheck: false,
          attempts: [],
          feedback: null,
        };
      }
      case 'check': {
        if (!canCheck(state)) return state;
        const offset = state.offset!;
        const tol = toleranceKm(state.piece.areaKm2, rules.tolerance);
        const { correct, errorKm } = evaluatePlacement(offset, kmPerUnit, tol);
        const answerId = placeAnswerId(state.attempts.length + 1);
        const { state: session, outcome } = submitAnswer(state.session, answerId, correct, rules);
        const attempts = correct
          ? state.attempts
          : [
              ...state.attempts,
              { offset, errorKm, landedOn: landedOn(state.piece, offset, dataset) },
            ];
        const questionId = state.session.questions[state.session.index]!;
        switch (outcome) {
          case 'wrong':
            return {
              ...state,
              session,
              attempts,
              movedSinceCheck: false,
              feedback: { kind: 'wrong', attemptsLeft: rules.maxAttempts - attempts.length },
            };
          case 'correct':
            return {
              ...state,
              session,
              attempts,
              offset: [0, 0],
              log: [...state.log, { questionId, attempts, outcome: 'correct' }],
              feedback: {
                kind: 'correct',
                points: session.phase.kind === 'answered' ? session.phase.result.points : 0,
              },
            };
          case 'revealed':
            return {
              ...state,
              session,
              attempts,
              offset: [0, 0],
              log: [...state.log, { questionId, attempts, outcome: 'revealed' }],
              feedback: { kind: 'revealed', id: questionId },
              focus: {
                id: questionId,
                nonce: (state.focus?.nonce ?? 0) + 1,
                bounds: state.piece.bbox,
              },
            };
          default:
            return state;
        }
      }
    }
  };
}

/** Placed countries (discreet) and the current answer (correct or revealed). */
export function placeHighlights(state: PlaceGameState): ReadonlyMap<string, HighlightKind> {
  const map = new Map<string, HighlightKind>(state.placed.map((id) => [id, 'placed']));
  const { phase } = state.session;
  if (phase.kind === 'answered') {
    map.set(phase.result.questionId, phase.result.outcome === 'correct' ? 'correct' : 'revealed');
  }
  return map;
}

/** Milliseconds before moving on automatically (after a correct answer only), or null. */
export function placeAutoAdvanceDelay(state: PlaceGameState, rules: PlaceRules): number | null {
  const { phase } = state.session;
  return phase.kind === 'answered' && phase.result.outcome === 'correct'
    ? rules.autoAdvanceMs
    : null;
}

/** Diameter (screen px) of the grab halo around small pieces (and the touch target size). */
export const PIECE_HALO_PX = 44;

/**
 * Whether a press at `local` (map point relative to the piece's true position) grabs the piece:
 * its geometry, or — only while the piece is smaller than the halo on screen, i.e. while the
 * halo is drawn — within the halo's radius of its bbox centre. Large pieces have no invisible
 * handle: a press beside them pans the map.
 */
export function pieceHits(
  local: Point,
  polygons: readonly Polygon[],
  centre: Point,
  size: number,
  k: number,
): boolean {
  if (polygons.some((poly) => pointInPolygon(local, poly))) return true;
  if (size * k >= PIECE_HALO_PX) return false;
  return Math.hypot(local[0] - centre[0], local[1] - centre[1]) * k <= PIECE_HALO_PX / 2;
}

/**
 * A new piece larger than `maxShare` of the view's shorter side: the box (around the piece) to
 * frame so it ends at most at that share. The box is the piece's box enlarged by 1 / maxShare,
 * which no longer fits in the view, so the map frames it. null: no framing needed.
 */
export function spawnFrame(
  box: BBox,
  viewport: { readonly width: number; readonly height: number },
  k: number,
  maxShare: number,
): BBox | null {
  const [x0, y0, x1, y1] = box;
  const size = Math.max(x1 - x0, y1 - y0);
  if (size * k <= maxShare * Math.min(viewport.width, viewport.height)) return null;
  const half = size / maxShare / 2;
  const [cx, cy] = bboxCentre(box);
  return [cx - half, cy - half, cx + half, cy + half];
}
