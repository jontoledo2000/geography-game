import type { GameSet } from '../game/gameSet.ts';
import type { GroupList } from '../learning/groups.ts';
import { isDue, isRecentError, itemKey, levelOf, type ItemState } from '../learning/mastery.ts';
import type { Skill } from '../learning/skills.ts';
import { createRng, sampleWithoutReplacement, type Rng } from '../random.ts';
import { answeredEntities, type ChoiceFormat, type Exercise, type TapFormat } from './exercise.ts';
import { choiceExercise, type OptionData } from './options.ts';
import { LESSON_RULES, type ContinentPath, type PathNode } from './path.ts';

/**
 * What each node of the path asks (design S6 Rutas §6.4): plain functions from a unit, what the
 * user already knows and a seed to a list of exercises. Rules they all keep:
 * - help (highlighted candidates, two options) only for countries of the unit the user does not
 *   know yet in that skill, and only after presenting them;
 * - anything about earlier units is asked without help;
 * - only what a skill can ask about (`pools`); a question that cannot be built is replaced or
 *   left out, never thrown.
 */
export interface BuildContext {
  readonly path: ContinentPath;
  readonly groups: GroupList;
  /** The continent's GameSet (name and region of the option sets). */
  readonly base: GameSet;
  readonly data: OptionData;
  readonly pools: Readonly<Record<Skill, readonly string[]>>;
  readonly items: ReadonlyMap<string, ItemState>;
  /** Today's local day number. */
  readonly day: number;
  readonly seed: number;
}

/** Skills a lesson can ask about one question at a time (shapes are placed, not asked). */
export type Asked = Exclude<Skill, 'shape'>;
const ASKED: readonly Asked[] = ['location', 'flag', 'capital'];
/** Unaided formats of each skill; the first is the plainest. */
const UNAIDED: Readonly<Record<Asked, readonly (ChoiceFormat | TapFormat)[]>> = {
  location: ['tf', 'mn'],
  flag: ['fc', 'cf', 'fm'],
  capital: ['kc', 'ck', 'km'],
};
const TAPS: readonly string[] = ['th', 'tf', 'fm', 'km'];

/** Everything a template needs about one node. */
interface Scope {
  readonly ctx: BuildContext;
  readonly rng: Rng;
  /** Countries of the node's unit (of its whole section for an exam), in teaching order. */
  readonly unit: readonly string[];
  /** Countries of the units before it, in path order. */
  readonly earlier: readonly string[];
}

const countriesOf = (ctx: BuildContext, unitId: string): readonly string[] =>
  ctx.groups.groups.find((g) => g.id === unitId)?.countryIds ?? [];

function scopeOf(node: PathNode, ctx: BuildContext): Scope {
  const units = ctx.path.sections.flatMap((s) => s.unitIds);
  const rng = createRng(ctx.seed);
  if (node.unitId === null) {
    const section = ctx.path.sections.find((s) => s.id === node.sectionId);
    const unit = (section?.unitIds ?? []).flatMap((id) => countriesOf(ctx, id));
    return { ctx, rng, unit, earlier: [] };
  }
  const index = units.indexOf(node.unitId);
  return {
    ctx,
    rng,
    unit: countriesOf(ctx, node.unitId),
    earlier: units.slice(0, Math.max(index, 0)).flatMap((id) => countriesOf(ctx, id)),
  };
}

const can = (s: Scope, id: string, skill: Skill) => s.ctx.pools[skill].includes(id);
const knows = (s: Scope, id: string, skill: Skill) => {
  const level = levelOf(s.ctx.items.get(itemKey(id, skill)), skill);
  return level === 'known' || level === 'mastered';
};
const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng.next() * list.length)]!;
const shuffled = <T>(rng: Rng, list: readonly T[]): T[] =>
  sampleWithoutReplacement(list, list.length, rng);

const tap = (
  entity: string,
  format: TapFormat,
  candidates: readonly string[] | null,
): Exercise => ({
  kind: 'tap',
  entity,
  candidates,
  format,
});

/** One exercise about `entity` in `format`, with options among `seen`; null if it cannot be built. */
function ask(s: Scope, entity: string, format: ChoiceFormat | TapFormat, seen: readonly string[]) {
  if (TAPS.includes(format)) return tap(entity, format as TapFormat, null);
  const seed = Math.floor(s.rng.next() * 2 ** 31);
  return choiceExercise(entity, format as ChoiceFormat, seen, s.ctx.base, s.ctx.data, seed);
}

/** An unaided exercise of `skill`; falls back to tapping the map, which can always be built. */
function unaided(
  s: Scope,
  entity: string,
  skill: Asked,
  seen: readonly string[],
  format?: ChoiceFormat | TapFormat,
): Exercise {
  // "Flag/capital → map" also asks where the country is: only once its location has been asked
  // in an earlier session (DT §13, P5). Otherwise a known flag would fail as a flag.
  const located = s.ctx.items.has(itemKey(entity, 'location'));
  const allowed = UNAIDED[skill].filter((f) => located || (f !== 'fm' && f !== 'km'));
  const chosen = format && allowed.includes(format) ? format : pick(s.rng, allowed);
  for (const f of [chosen, ...allowed.filter((f) => f !== chosen)]) {
    const built = ask(s, entity, f, seen);
    if (built) return built;
  }
  const fallback: TapFormat = skill === 'location' ? 'tf' : skill === 'flag' ? 'fm' : 'km';
  return tap(entity, fallback, null);
}

/**
 * Orders exercises so that the same country is not asked twice in a row when it can be avoided.
 * Keeps the given order otherwise.
 */
function spread(list: readonly Exercise[]): Exercise[] {
  const entity = (e: Exercise) => answeredEntities(e)[0];
  const rest = [...list];
  const out: Exercise[] = [];
  while (rest.length > 0) {
    const last = out.length > 0 ? entity(out[out.length - 1]!) : undefined;
    const n = rest.findIndex((e) => entity(e) !== last);
    out.push(...rest.splice(Math.max(n, 0), 1));
  }
  // What is left repeated at the end goes to the first gap where it fits.
  for (let i = out.length - 1; i > 0; i--) {
    if (entity(out[i]!) !== entity(out[i - 1]!)) continue;
    const [moved] = out.splice(i, 1);
    const gap = out.findIndex(
      (e, n) => entity(e) !== entity(moved!) && (n === 0 || entity(out[n - 1]!) !== entity(moved!)),
    );
    out.splice(gap >= 0 ? gap : out.length, 0, moved!);
  }
  return out;
}

/**
 * Countries of earlier units to ask again in `skill`, most needed first: a recent error, then what
 * is due, then the weakest; countries never seen go last, in path order (a user who skipped ahead).
 */
export function earlierPicks(
  node: PathNode,
  ctx: BuildContext,
  skill: Skill,
  count: number,
): readonly string[] {
  return picksOf(scopeOf(node, ctx), skill, count);
}

function picksOf(s: Scope, skill: Skill, count: number): readonly string[] {
  const eligible = s.earlier.filter((id) => can(s, id, skill));
  const seen = eligible
    .map((id) => ({ id, item: s.ctx.items.get(itemKey(id, skill)) }))
    .filter((c): c is { id: string; item: ItemState } => c.item !== undefined)
    .sort(
      (a, b) =>
        Number(isRecentError(b.item)) - Number(isRecentError(a.item)) ||
        Number(isDue(b.item, s.ctx.day)) - Number(isDue(a.item, s.ctx.day)) ||
        a.item.box - b.item.box ||
        (a.id < b.id ? -1 : 1),
    )
    .map((c) => c.id);
  const unseen = eligible.filter((id) => !seen.includes(id));
  return [...seen, ...unseen].slice(0, count);
}

const chunks = <T>(list: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, n) =>
    list.slice(n * size, n * size + size),
  );

function locationLesson(s: Scope): Exercise[] {
  const unit = s.unit.filter((id) => can(s, id, 'location'));
  const fresh = unit.filter((id) => !knows(s, id, 'location'));
  const all = [...s.earlier, ...unit];
  const out: Exercise[] = picksOf(s, 'location', 1).map((id) => tap(id, 'tf', null));
  if (fresh.length > 0) {
    const first = fresh.slice(0, 2);
    const rest = fresh.slice(2);
    const shown = unit.filter((id) => !fresh.includes(id));
    out.push({ kind: 'present', entities: first, show: 'location' });
    const among = (candidates: readonly string[], target: string) => {
      const list = candidates.length >= 2 ? candidates : [...candidates, ...shown].slice(0, 3);
      if (list.length >= 2) out.push(tap(target, 'th', list));
    };
    among(first, first[first.length - 1]!);
    if (rest.length > 0) {
      out.push({ kind: 'present', entities: rest, show: 'location' });
      among(rest.length >= 2 ? rest : fresh, rest[0]!);
      among(fresh, first[0]!);
    }
    // Every new country gets help once before its unaided tap: a first answer that is unaided and
    // right counts as "already known" (mastery), which a country just presented is not.
    const last = fresh[fresh.length - 1]!;
    const helped = new Set(out.flatMap((e) => (e.kind === 'tap' ? [e.entity] : [])));
    for (const id of fresh) if (id !== last && !helped.has(id)) among(fresh, id);
    const named = ask(s, last, 'mn2', all);
    if (named) out.push(named);
    else if (!helped.has(last)) among(fresh, last);
  }
  out.push(...shuffled(s.rng, unit).map((id) => tap(id, 'tf', null)));
  return out;
}

/** Lessons 2 and 3: the same shape for flags and for capitals. */
function pairedLesson(
  s: Scope,
  skill: 'flag' | 'capital',
  formats: {
    readonly helped: readonly [ChoiceFormat, ChoiceFormat];
    readonly plain: readonly [ChoiceFormat, ChoiceFormat];
    readonly map: TapFormat;
    readonly match: 'mf' | 'mk';
  },
  warmUp: () => Exercise | null,
): Exercise[] {
  const unit = s.unit.filter((id) => can(s, id, skill));
  const fresh = unit.filter((id) => !knows(s, id, skill));
  const all = [...s.earlier, ...unit];
  const out: Exercise[] = [];
  const earlier = picksOf(s, skill, 1)[0];
  const first = earlier ? unaided(s, earlier, skill, all, formats.plain[0]) : warmUp();
  if (first) out.push(first);

  // Options of a helped question: only what has been presented so far.
  const shown = [...s.earlier, ...unit.filter((id) => !fresh.includes(id))];
  chunks(fresh, 2).forEach((chunk, n) => {
    out.push({ kind: 'present', entities: chunk, show: skill });
    shown.push(...chunk);
    const helped = ask(s, chunk[chunk.length - 1]!, formats.helped[n % 2]!, shown);
    if (helped) out.push(helped);
  });

  const order = shuffled(s.rng, unit);
  const plain = order.map((id, n) => unaided(s, id, skill, all, formats.plain[n % 2]!));
  // Only countries whose location is already in the log (DT §13): otherwise a known flag fails.
  const onMap = order
    .filter((id) => can(s, id, 'location') && s.ctx.items.has(itemKey(id, 'location')))
    .slice(0, 2)
    .map((id) => tap(id, formats.map, null));
  out.push(...spread([...plain, ...onMap]));

  const paired = unit.length > 5 ? sampleWithoutReplacement(unit, 5, s.rng) : unit;
  if (paired.length >= 2) out.push({ kind: 'match', entities: paired, format: formats.match });
  return out;
}

function flagsLesson(s: Scope): Exercise[] {
  return pairedLesson(
    s,
    'flag',
    { helped: ['fc2', 'cf2'], plain: ['fc', 'cf'], map: 'fm', match: 'mf' },
    () => {
      const located = s.unit.filter((id) => can(s, id, 'location'));
      return located.length > 0 ? tap(pick(s.rng, located), 'tf', null) : null;
    },
  );
}

function capitalsLesson(s: Scope): Exercise[] {
  return pairedLesson(
    s,
    'capital',
    { helped: ['kc2', 'ck2'], plain: ['ck', 'kc'], map: 'km', match: 'mk' },
    () => {
      const flagged = s.unit.filter((id) => can(s, id, 'flag'));
      return flagged.length > 0 ? unaided(s, pick(s.rng, flagged), 'flag', s.unit, 'fc') : null;
    },
  );
}

function mixLesson(s: Scope): Exercise[] {
  const all = [...s.earlier, ...s.unit];
  const placed = s.unit.filter((id) => can(s, id, 'shape'));
  const questions: Exercise[] = [];
  for (const id of s.unit) {
    const skills = shuffled(
      s.rng,
      ASKED.filter((skill) => can(s, id, skill)),
    ).slice(0, 2);
    for (const skill of skills) questions.push(unaided(s, id, skill, all));
  }
  for (const skill of shuffled(s.rng, ASKED).slice(0, 2)) {
    for (const id of picksOf(s, skill, 1)) questions.push(unaided(s, id, skill, all));
  }
  const place: Exercise[] = placed.length > 0 ? [{ kind: 'place', entities: placed }] : [];
  return [...place, ...spread(shuffled(s.rng, questions))];
}

/** One unaided question per skill and country; location always by tapping the map. */
function checks(s: Scope, countries: readonly string[], seen: readonly string[]): Exercise[] {
  return countries.flatMap((id) =>
    ASKED.filter((skill) => can(s, id, skill)).map((skill) =>
      unaided(s, id, skill, seen, skill === 'location' ? 'tf' : undefined),
    ),
  );
}

function challenge(s: Scope): Exercise[] {
  const all = [...s.earlier, ...s.unit];
  const earlier = ASKED.slice(0, LESSON_RULES.earlierInChallenge).flatMap((skill) =>
    picksOf(s, skill, 1).map((id) =>
      unaided(s, id, skill, all, skill === 'location' ? 'tf' : undefined),
    ),
  );
  return spread(shuffled(s.rng, [...checks(s, s.unit, all), ...earlier]));
}

function reviewLesson(s: Scope): Exercise[] {
  const share = Math.ceil(LESSON_RULES.reviewSize / ASKED.length);
  const questions = ASKED.flatMap((skill) =>
    picksOf(s, skill, share).map((id) => unaided(s, id, skill, s.earlier)),
  );
  // Shapes are only placed: without this block they would never be reviewed on the path and the
  // unit could never turn gold there.
  const placed = picksOf(s, 'shape', LESSON_RULES.reviewPlace);
  const place: Exercise[] = placed.length > 0 ? [{ kind: 'place', entities: placed }] : [];
  return [...place, ...spread(shuffled(s.rng, questions.slice(0, LESSON_RULES.reviewSize)))];
}

function exam(s: Scope): Exercise[] {
  const order = shuffled(s.rng, s.unit);
  const share = Math.floor(LESSON_RULES.examSize / ASKED.length);
  // Each skill starts further along the shuffled list, so together they cover every country.
  const questions = ASKED.flatMap((skill, n) => {
    const start = (n * share) % Math.max(order.length, 1);
    const rotated = [...order.slice(start), ...order.slice(0, start)];
    return rotated
      .filter((id) => can(s, id, skill))
      .slice(0, share)
      .map((id) => unaided(s, id, skill, s.unit, skill === 'location' ? 'tf' : undefined));
  });
  return spread(shuffled(s.rng, questions));
}

export function buildNode(node: PathNode, ctx: BuildContext): readonly Exercise[] {
  const s = scopeOf(node, ctx);
  switch (node.kind) {
    case 'location':
      return locationLesson(s);
    case 'flags':
      return flagsLesson(s);
    case 'capitals':
      return capitalsLesson(s);
    case 'mix':
      return mixLesson(s);
    case 'review':
      return reviewLesson(s);
    case 'challenge':
      return challenge(s);
    case 'exam':
      return exam(s);
  }
}

/**
 * Practice of what a challenge showed the user does not know: for each failed item, a helped
 * exercise and then an unaided one, up to `fixSize` exercises. Shapes cannot be practised here.
 */
export function buildFix(
  failed: readonly { readonly entity: string; readonly skill: Skill }[],
  node: PathNode,
  ctx: BuildContext,
): readonly Exercise[] {
  const s = scopeOf(node, ctx);
  const seen = [...s.earlier, ...s.unit];
  const out: Exercise[] = [];
  const done = new Set<string>();
  for (const { entity, skill } of failed) {
    const key = itemKey(entity, skill);
    if (skill === 'shape' || done.has(key) || !can(s, entity, skill)) continue;
    if (out.length + 2 > LESSON_RULES.fixSize) break;
    done.add(key);
    if (skill === 'location') {
      const others = seen.filter((id) => id !== entity).slice(0, 2);
      if (others.length > 0) out.push(tap(entity, 'th', [entity, ...others]));
      out.push(tap(entity, 'tf', null));
      continue;
    }
    const helped = ask(s, entity, skill === 'flag' ? 'fc2' : 'kc2', seen);
    if (helped) out.push(helped);
    out.push(unaided(s, entity, skill, seen, skill === 'flag' ? 'cf' : 'ck'));
  }
  return out;
}

/**
 * A skill practice played with the lesson engine (design §7 and §13): the new countries are
 * presented and asked once with help, then everything picked is asked without help. `picks` come
 * from the mastery log (core/learning/practice.ts).
 */
export function buildPractice(
  skill: Asked,
  picks: { readonly review: readonly string[]; readonly fresh: readonly string[] },
  ctx: BuildContext,
): readonly Exercise[] {
  const s: Scope = { ctx, rng: createRng(ctx.seed), unit: picks.fresh, earlier: picks.review };
  const fresh = picks.fresh.filter((id) => can(s, id, skill));
  const review = picks.review.filter((id) => can(s, id, skill) && !fresh.includes(id));
  // Options come from what the user has met in this skill, plus what is being presented.
  const met = ctx.pools[skill].filter((id) => ctx.items.has(itemKey(id, skill)));
  const seen = [...new Set([...review, ...fresh, ...met])];
  const out: Exercise[] = [];
  if (fresh.length > 0) {
    out.push({ kind: 'present', entities: fresh, show: skill });
    for (const id of fresh) {
      if (skill === 'location') {
        const among = fresh.length >= 2 ? fresh : [id, ...review.slice(0, 2)];
        if (among.length >= 2) out.push(tap(id, 'th', among));
        continue;
      }
      const helped = ask(s, id, skill === 'flag' ? 'fc2' : 'kc2', seen);
      if (helped) out.push(helped);
    }
  }
  const questions = [...review, ...fresh].map((id) => unaided(s, id, skill, seen));
  return [...out, ...spread(shuffled(s.rng, questions))];
}
