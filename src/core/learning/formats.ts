import type { Skill } from './skills.ts';

/** How much a right answer proves (spec S6 Atlas §6.2). */
export type Strength = 'weak' | 'medium' | 'strong';

/**
 * Exercise formats of a lesson (design S6 Rutas §4.3 and §13). The format of an answer fixes its
 * skill, its direction, whether the exercise gave help and how much a right answer proves. A closed
 * list: a document with an unknown format is invalid.
 */
export type Format =
  | 'th' // tap among highlighted countries
  | 'tf' // locate with no help
  | 'mn' // highlighted country → its name (4 options)
  | 'mn2'
  | 'fc' // flag → country
  | 'fc2'
  | 'cf' // country → flag
  | 'cf2'
  | 'kc' // capital → country
  | 'kc2'
  | 'ck' // country → capital
  | 'ck2'
  | 'fm' // flag → tap its country on the map
  | 'km' // capital → tap its country on the map
  | 'mf' // match flags and countries
  | 'mk' // match capitals and countries
  | 'pl'; // place the silhouette (inside a lesson)

export interface FormatInfo {
  readonly skill: Skill;
  /** Flags/Capitals: 0 towards the country, 1 from it. */
  readonly direction?: 0 | 1;
  /** The exercise gave help: its answers never count towards mastery. */
  readonly assisted: boolean;
  readonly strength: Strength;
}

const help = (skill: Skill, direction?: 0 | 1): FormatInfo =>
  direction === undefined
    ? { skill, assisted: true, strength: 'weak' }
    : { skill, direction, assisted: true, strength: 'weak' };
const medium = (skill: Skill, direction?: 0 | 1): FormatInfo =>
  direction === undefined
    ? { skill, assisted: false, strength: 'medium' }
    : { skill, direction, assisted: false, strength: 'medium' };

export const FORMATS: Readonly<Record<Format, FormatInfo>> = {
  th: help('location'),
  tf: { skill: 'location', assisted: false, strength: 'strong' },
  mn: medium('location'),
  mn2: help('location'),
  fc: medium('flag', 0),
  fc2: help('flag', 0),
  cf: medium('flag', 1),
  cf2: help('flag', 1),
  kc: medium('capital', 0),
  kc2: help('capital', 0),
  ck: medium('capital', 1),
  ck2: help('capital', 1),
  fm: medium('flag', 0),
  km: medium('capital', 0),
  mf: help('flag'),
  mk: help('capital'),
  pl: medium('shape'),
};

export function isFormat(v: unknown): v is Format {
  return typeof v === 'string' && Object.hasOwn(FORMATS, v);
}
