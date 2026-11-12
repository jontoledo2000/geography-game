import type { ChoiceKind, ChoiceQuestion } from '../../core/game/choice.ts';
import { PLACE_RULES } from '../../core/game/place.ts';
import { pieceOf } from '../../core/geo/piece.ts';
import type { BBox, MapDataset } from '../../core/geo/types.ts';
import type { Exercise } from '../../core/lesson/exercise.ts';
import type { Reply } from '../../core/lesson/lesson.ts';
import type { HighlightKind } from '../../map/MapView.tsx';
import type { OptionState } from '../choice/choiceGame.ts';

/**
 * What the lesson screen shows for an exercise: pure, so every case is unit-tested. The screen owns
 * the timers and the single map that stays mounted for the whole lesson.
 */
export interface MapFrame {
  /** Countries drawn as part of the exercise (the rest are context). */
  readonly activeIds: readonly string[];
  readonly highlights: ReadonlyMap<string, HighlightKind>;
  /** Countries the camera frames together. */
  readonly focusIds: readonly string[];
  readonly selectable: boolean;
  readonly showLabel: boolean;
  /** Small-country markers always visible (presentations); otherwise only at regional zoom. */
  readonly markersAlways: boolean;
}

type TapExercise = Extract<Exercise, { readonly kind: 'tap' }>;
type ChoiceExercise = Extract<Exercise, { readonly kind: 'choice' }>;

const answerMarks = (entity: string, reply: Reply): Map<string, HighlightKind> => {
  const map = new Map<string, HighlightKind>();
  if (reply.outcome === 0) return map.set(entity, 'correct');
  for (const id of reply.wrong) map.set(id, 'wrong');
  return map.set(entity, 'revealed');
};

/**
 * The map of an exercise, or null when it has none (flags, capitals, matching, placing).
 * `all`: every country of the continent's set. `reply`: the answer on screen, if any.
 */
export function mapFrame(
  exercise: Exercise,
  reply: Reply | null,
  presentIndex: number,
  all: readonly string[],
): MapFrame | null {
  switch (exercise.kind) {
    case 'present': {
      const current = exercise.entities[Math.min(presentIndex, exercise.entities.length - 1)]!;
      return {
        activeIds: exercise.entities,
        highlights: new Map([[current, 'selected']]),
        focusIds: [current],
        selectable: true,
        showLabel: exercise.show === 'location',
        markersAlways: true,
      };
    }
    case 'tap': {
      const candidates = exercise.candidates;
      const idle = new Map<string, HighlightKind>((candidates ?? []).map((id) => [id, 'selected']));
      return {
        activeIds: candidates ?? all,
        highlights: reply ? answerMarks(exercise.entity, reply) : idle,
        // After a miss on the open map, the camera goes to the answer.
        focusIds: reply && reply.outcome !== 0 ? [exercise.entity] : (candidates ?? all),
        selectable: reply === null,
        showLabel: false,
        markersAlways: candidates !== null,
      };
    }
    case 'choice': {
      if (exercise.format !== 'mn' && exercise.format !== 'mn2') return null;
      const mark: HighlightKind = !reply
        ? 'selected'
        : reply.outcome === 0
          ? 'correct'
          : 'revealed';
      return {
        activeIds: all,
        highlights: new Map([[exercise.entity, mark]]),
        focusIds: [exercise.entity, ...exercise.options],
        selectable: false,
        showLabel: false,
        markersAlways: true,
      };
    }
    default:
      return null;
  }
}

/** A tap on the map as an answer; null when it is not one (sea, context, outside the candidates). */
export function tapReply(
  exercise: TapExercise,
  tappedId: string | null,
  all: readonly string[],
): Reply | null {
  if (tappedId === null) return null;
  if (!(exercise.candidates ?? all).includes(tappedId)) return null;
  return tappedId === exercise.entity
    ? { entity: exercise.entity, outcome: 0, wrong: [] }
    : { entity: exercise.entity, outcome: 2, wrong: [tappedId] };
}

export function choiceReply(exercise: ChoiceExercise, optionId: string): Reply | null {
  if (!exercise.options.includes(optionId)) return null;
  return optionId === exercise.correctId
    ? { entity: exercise.entity, outcome: 0, wrong: [] }
    : { entity: exercise.entity, outcome: 2, wrong: [optionId] };
}

const KIND: Readonly<Record<string, ChoiceKind>> = {
  fc: 'flag-to-country',
  cf: 'country-to-flag',
  kc: 'capital-to-country',
  ck: 'country-to-capital',
  // "Which country is highlighted?" draws like any question whose options are country names.
  mn: 'capital-to-country',
};

/** The exercise as the question the Flags/Capitals view draws. */
export function choiceQuestion(exercise: ChoiceExercise): ChoiceQuestion {
  return {
    countryId: exercise.entity,
    kind: KIND[exercise.format.slice(0, 2)]!,
    options: exercise.options,
    correctId: exercise.correctId,
  };
}

export function choiceOptionState(
  exercise: ChoiceExercise,
  reply: Reply | null,
  optionId: string,
): OptionState {
  if (!reply) return 'idle';
  if (optionId === exercise.correctId) return reply.outcome === 0 ? 'correct' : 'revealed';
  return reply.wrong.includes(optionId) ? 'wrong' : 'idle';
}

/**
 * Milliseconds before the lesson moves on by itself, or null to wait for "Continue": a right
 * answer moves on, a wrong one stays until the user has seen the answer. Placing has shown its own
 * feedback piece by piece.
 */
export function feedbackDelay(exercise: Exercise, correct: boolean): number | null {
  if (exercise.kind === 'place') return 400;
  return correct ? 900 : null;
}

/** The box around several countries (to frame them together), or null when none is known. */
/**
 * The box to frame a revealed country by: its main body (the rule of Place's pieces) when remote
 * islands would otherwise make the box huge (Spain and the Canaries); null when the country is all
 * one body, so the map frames it as usual (a microstate keeps its marker framing).
 */
export function revealBounds(
  id: string,
  dataset: Pick<MapDataset, 'countries' | 'projection'>,
): BBox | null {
  const country = dataset.countries.find((c) => c.id === id);
  if (!country) return null;
  const main = pieceOf(country, PLACE_RULES.piecePolicy, dataset.projection.kmPerUnit).bbox;
  return main.every((v, i) => v === country.bbox[i]) ? null : main;
}

/**
 * Bottom inset for framing on the lesson map: the part of it the feedback sheet covers, plus a
 * `gap`; 0 when the sheet lies wholly below the map (an options panel under it). The sheet sits at
 * the bottom of the stage (`stageBottom`), `sheetHeight` tall.
 */
export function sheetInset(
  mapBottom: number,
  stageBottom: number,
  sheetHeight: number,
  gap: number,
): number {
  const covered = mapBottom - (stageBottom - sheetHeight);
  return covered > 0 ? covered + gap : 0;
}

/** The box around the countries it knows; by their main bodies (`revealBounds`) when `main`. */
export function boundsOf(
  ids: readonly string[],
  dataset: Pick<MapDataset, 'countries' | 'projection'>,
  main = false,
): BBox | null {
  const wanted = new Set(ids);
  let box: BBox | null = null;
  for (const c of dataset.countries) {
    if (!wanted.has(c.id)) continue;
    const [x0, y0, x1, y1] = (main && revealBounds(c.id, dataset)) || c.bbox;
    box = box
      ? [Math.min(box[0], x0), Math.min(box[1], y0), Math.max(box[2], x1), Math.max(box[3], y1)]
      : [x0, y0, x1, y1];
  }
  return box;
}

/** What the feedback sheet says about an answer (S7): null when the exercise has no sheet. */
export interface FeedbackView {
  readonly kind: 'right' | 'wrong';
  /** The right answer, as the user would name it. */
  readonly answer: string;
  /** What the user picked instead (a wrong answer only). */
  readonly chosen: { readonly kind: 'country' | 'flag' | 'capital'; readonly name: string } | null;
  /** A wrong answer in a lesson: the exercise comes back at the end. */
  readonly comesBack: boolean;
}

export function feedbackOf(
  exercise: Exercise,
  reply: Reply | null,
  requeue: boolean,
  labels: { readonly country: (id: string) => string; readonly option: (id: string) => string },
): FeedbackView | null {
  if (exercise.kind !== 'tap' && exercise.kind !== 'choice') return null;
  const capitals = exercise.kind === 'choice' && exercise.format.startsWith('ck');
  const answer = capitals ? labels.option(exercise.correctId) : labels.country(exercise.entity);
  const right = !reply || reply.outcome === 0;
  if (right) return { kind: 'right', answer, chosen: null, comesBack: false };
  const picked = reply.wrong[0];
  const flags = exercise.kind === 'choice' && exercise.format.startsWith('cf');
  const chosen =
    picked === undefined
      ? null
      : capitals
        ? { kind: 'capital' as const, name: labels.option(picked) }
        : { kind: flags ? ('flag' as const) : ('country' as const), name: labels.country(picked) };
  return { kind: 'wrong', answer, chosen, comesBack: requeue };
}
