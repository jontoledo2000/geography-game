import type { Format } from '../learning/formats.ts';

/** Multiple-choice formats; the `2` variants offer two options and count as help. */
export type ChoiceFormat = 'mn' | 'mn2' | 'fc' | 'fc2' | 'cf' | 'cf2' | 'kc' | 'kc2' | 'ck' | 'ck2';

/** What a tap exercise shows: a name (`th`, `tf`), a flag (`fm`) or a capital (`km`). */
export type TapFormat = 'th' | 'tf' | 'fm' | 'km';

/**
 * One step of a lesson (design S6 Rutas §6.1). A closed union on purpose: a lesson is a list of
 * these and nothing else.
 */
export type Exercise =
  /** Shows countries one by one (where they are, their flag or their capital). No answer. */
  | {
      readonly kind: 'present';
      readonly entities: readonly string[];
      readonly show: 'location' | 'flag' | 'capital';
    }
  /** Tap a country on the map: among highlighted candidates, or with no help (`null`). */
  | {
      readonly kind: 'tap';
      readonly entity: string;
      readonly candidates: readonly string[] | null;
      readonly format: TapFormat;
    }
  /** Pick one option; what the ids stand for depends on the format (countries, capitals). */
  | {
      readonly kind: 'choice';
      readonly entity: string;
      readonly format: ChoiceFormat;
      readonly options: readonly string[];
      readonly correctId: string;
    }
  /** Pair every country with its flag (`mf`) or its capital (`mk`). */
  | {
      readonly kind: 'match';
      readonly entities: readonly string[];
      readonly format: 'mf' | 'mk';
    }
  /** Drag every silhouette to its place (the Place game, embedded). */
  | { readonly kind: 'place'; readonly entities: readonly string[] };

/** Format of the answers an exercise records, or null when it records none. */
export function formatOf(exercise: Exercise): Format | null {
  switch (exercise.kind) {
    case 'present':
      return null;
    case 'place':
      return 'pl';
    default:
      return exercise.format;
  }
}

/** Entities an exercise expects one answer for. */
export function answeredEntities(exercise: Exercise): readonly string[] {
  switch (exercise.kind) {
    case 'present':
      return [];
    case 'tap':
    case 'choice':
      return [exercise.entity];
    default:
      return exercise.entities;
  }
}

/** Answers a list of exercises records when nothing is failed (the `q` of its session). */
export function plannedAnswers(exercises: readonly Exercise[]): number {
  return exercises.reduce((n, e) => n + answeredEntities(e).length, 0);
}
