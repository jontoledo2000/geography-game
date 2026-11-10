import { createRng, sampleWithoutReplacement } from '../random.ts';
import { localDay } from './day.ts';
import type { DidacticGroup, GroupList } from './groups.ts';
import { canPromote, isDue, isRecentError, itemKey, levelOf, type ItemState } from './mastery.ts';
import { isLessonSession, type ProgressDoc, type SessionRecord } from './progress.ts';
import { SKILLS, skillOfMode, type ModeId, type Skill } from './skills.ts';

/** What Hoy recommends and how reviews are built (spec §5). Thresholds live here, versioned. */
export interface TodayRules {
  readonly version: number;
  readonly reviewMin: number;
  readonly reviewSize: number;
  readonly maxReviewsPerDay: number;
  readonly maxNewGroupsPerDay: number;
  readonly tryMinKnown: number;
  /** Known items after a "Ya sé geografía" test that mark the user as not a beginner. */
  readonly placementMinKnown: number;
  readonly skillTieOrder: readonly Skill[];
  readonly quickModeOrder: readonly ModeId[];
}

export const TODAY_RULES: TodayRules = {
  version: 1,
  reviewMin: 3,
  reviewSize: 5,
  maxReviewsPerDay: 10,
  maxNewGroupsPerDay: 2,
  tryMinKnown: 10,
  placementMinKnown: 5,
  skillTieOrder: ['location', 'shape', 'capital', 'flag'],
  quickModeOrder: ['locate', 'flags', 'capitals', 'place'],
};

export interface LearningContext {
  readonly doc: ProgressDoc;
  readonly items: ReadonlyMap<string, ItemState>;
  /** Today's local day number. */
  readonly day: number;
  /** Entities each skill can ask about (skillPool); anything else is ignored. */
  readonly pools: Readonly<Record<Skill, readonly string[]>>;
  readonly groups: GroupList;
}

export type Recommendation =
  | { readonly kind: 'review'; readonly skill: Skill; readonly questions: readonly string[] }
  | { readonly kind: 'group'; readonly group: DidacticGroup }
  | { readonly kind: 'try-skill'; readonly skill: Skill }
  | { readonly kind: 'quick'; readonly mode: ModeId };

interface Candidate {
  readonly entity: string;
  readonly item: ItemState;
}

const byId = (a: Candidate, b: Candidate) =>
  a.entity < b.entity ? -1 : a.entity > b.entity ? 1 : 0;

function poolItems(ctx: LearningContext, skill: Skill): Candidate[] {
  const out: Candidate[] = [];
  for (const entity of ctx.pools[skill]) {
    const item = ctx.items.get(itemKey(entity, skill));
    if (item) out.push({ entity, item });
  }
  return out;
}

/**
 * Review candidates of a skill in priority order (§5.2 step 2), and how many of them are really
 * due (errors + due): early items only fill a review, they never trigger one.
 */
function candidatesOf(ctx: LearningContext, skill: Skill): { list: Candidate[]; dueCount: number } {
  const all = poolItems(ctx, skill);
  const errors = all
    .filter((c) => isRecentError(c.item) && isDue(c.item, ctx.day))
    .sort((a, b) => b.item.lastCountedOutcome - a.item.lastCountedOutcome || byId(a, b));
  const due = all
    .filter((c) => !isRecentError(c.item) && isDue(c.item, ctx.day))
    .sort((a, b) => a.item.dueDay - b.item.dueDay || a.item.box - b.item.box || byId(a, b));
  const early = all
    .filter((c) => !isRecentError(c.item) && !isDue(c.item, ctx.day) && canPromote(c.item, ctx.day))
    .sort((a, b) => a.item.dueDay - b.item.dueDay || byId(a, b));
  return { list: [...errors, ...due, ...early], dueCount: errors.length + due.length };
}

function priorityOf(ctx: LearningContext, skill: Skill): number {
  const all = poolItems(ctx, skill).filter((c) => isDue(c.item, ctx.day));
  const errors = all.filter((c) => isRecentError(c.item)).length;
  return 3 * errors + (all.length - errors);
}

/** The highest-box candidate without a recent error (ties by id), or undefined. */
function strongest(cands: readonly Candidate[]): Candidate | undefined {
  return cands
    .filter((c) => !isRecentError(c.item))
    .sort((a, b) => b.item.box - a.item.box || byId(a, b))[0];
}

/** §5.2: the review of the skill that needs it most, or null with fewer than `reviewMin` candidates. */
export function buildReview(
  ctx: LearningContext,
  rules: TodayRules = TODAY_RULES,
  size: number = rules.reviewSize,
): { readonly skill: Skill; readonly questions: readonly string[] } | null {
  const ranked = rules.skillTieOrder
    .map((skill) => ({ skill, priority: priorityOf(ctx, skill) }))
    .filter((s) => s.priority > 0)
    .sort((a, b) => b.priority - a.priority);
  for (const { skill } of ranked) {
    const { list, dueCount } = candidatesOf(ctx, skill);
    if (dueCount < rules.reviewMin) continue;
    const chosen = list.slice(0, size);
    if (chosen.length < rules.reviewMin) continue;
    const warmUp = strongest(chosen);
    let rest = chosen.filter((c) => c !== warmUp);
    const closer = strongest(rest.filter((c) => c.item.box >= 2));
    if (closer) rest = [...rest.filter((c) => c !== closer), closer];
    const ordered = warmUp ? [warmUp, ...rest] : rest;
    return { skill, questions: ordered.map((c) => c.entity) };
  }
  return null;
}

/** The first group with an entity whose location is still new. */
export function nextGroup(ctx: LearningContext): DidacticGroup | null {
  const pool = new Set(ctx.pools.location);
  return (
    ctx.groups.groups.find((g) =>
      g.countryIds.some((id) => pool.has(id) && !ctx.items.has(itemKey(id, 'location'))),
    ) ?? null
  );
}

/** A random order of the group's countries, stable per seed. */
export function groupQuestions(group: DidacticGroup, seed: number): readonly string[] {
  return sampleWithoutReplacement(group.countryIds, group.countryIds.length, createRng(seed));
}

const sessionsOfDay = (doc: ProgressDoc, day: number) =>
  doc.sessions.filter((s) => localDay(s.t, s.z) === day);

export function reviewsAnsweredToday(doc: ProgressDoc, day: number): number {
  return sessionsOfDay(doc, day)
    .filter((s) => s.x === 'review')
    .reduce((n, s) => n + s.a.length, 0);
}

export function groupsStartedToday(doc: ProgressDoc, day: number): number {
  return new Set(
    sessionsOfDay(doc, day)
      .filter((s) => s.x === 'guided')
      .map((s) => s.g),
  ).size;
}

function knownCount(ctx: LearningContext): number {
  let n = 0;
  for (const skill of SKILLS) {
    for (const { item } of poolItems(ctx, skill)) {
      const level = levelOf(item, skill);
      if (level === 'known' || level === 'mastered') n += 1;
    }
  }
  return n;
}

/**
 * Hoy's single recommendation (§5.1, rules 1, 2, 3 and 5; rule 4 — records — comes in cut 2).
 * Rule 2 (new group) applies while the user follows the guided path or has shown little
 * knowledge yet: an expert who started with "Ya sé geografía" is not sent to beginner groups.
 */
export function recommend(ctx: LearningContext, rules: TodayRules = TODAY_RULES): Recommendation {
  const room = rules.maxReviewsPerDay - reviewsAnsweredToday(ctx.doc, ctx.day);
  if (room >= rules.reviewMin) {
    const review = buildReview(ctx, rules, Math.min(rules.reviewSize, room));
    if (review) return { kind: 'review', ...review };
  }

  const known = knownCount(ctx);
  const onGuidedPath = ctx.doc.sessions.some((s) => s.x === 'guided');
  const placed = ctx.doc.sessions.some((s) => s.o === 'welcome' && s.x === 'free');
  const expert = placed && known >= rules.placementMinKnown;
  const group = nextGroup(ctx);
  if (
    group &&
    (onGuidedPath || (!expert && known < rules.tryMinKnown)) &&
    groupsStartedToday(ctx.doc, ctx.day) < rules.maxNewGroupsPerDay
  ) {
    return { kind: 'group', group };
  }

  const playable = rules.quickModeOrder.filter((m) => ctx.pools[skillOfMode(m)].length > 0);
  const classic = ctx.doc.sessions.filter((s): s is SessionRecord => !isLessonSession(s));
  const played = new Set(classic.map((s) => skillOfMode(s.m)));
  if (known >= rules.tryMinKnown || expert) {
    const unplayed = playable.map(skillOfMode).find((s) => !played.has(s));
    if (unplayed) return { kind: 'try-skill', skill: unplayed };
  }

  const answers = new Map<ModeId, number>();
  for (const s of classic) answers.set(s.m, (answers.get(s.m) ?? 0) + s.a.length);
  const mode =
    [...playable].sort((a, b) => (answers.get(a) ?? 0) - (answers.get(b) ?? 0))[0] ?? 'locate';
  return { kind: 'quick', mode };
}
