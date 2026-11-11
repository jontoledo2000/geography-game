import { levelChanges, type LevelChange } from '../../core/learning/answers.ts';
import { FORMATS } from '../../core/learning/formats.ts';
import { itemKey, type ItemState, type Level } from '../../core/learning/mastery.ts';
import type { LessonAnswer } from '../../core/learning/progress.ts';
import { SKILLS, type Skill } from '../../core/learning/skills.ts';
import {
  challengeScore,
  pathNodes,
  type ContinentPath,
  type PathProgress,
  type UnitState,
} from '../../core/lesson/path.ts';
import type { Messages } from '../../i18n/messages.es.ts';
import type { AtlasSummary } from '../learning/levels.ts';

/** What the path, its end screens and the profile show. Pure. */

export interface ChallengeResult {
  readonly passed: boolean;
  /** Answers right at the first try. */
  readonly firstTry: number;
  readonly needed: number;
  readonly total: number;
  /** What was missed, once per country and skill, in the order it was asked. */
  readonly failed: readonly { readonly entity: string; readonly skill: Skill }[];
}

/** The challenge's result on its end screen: the path's own pass rule (core/lesson/path.ts). */
export function challengeResult(
  answers: readonly LessonAnswer[],
  planned: number,
): ChallengeResult {
  const { firstTry, needed, passed } = challengeScore(answers, planned);
  const failed: { entity: string; skill: Skill }[] = [];
  const seen = new Set<string>();
  for (const [entity, outcome, , format] of answers) {
    const skill = FORMATS[format].skill;
    const key = itemKey(entity, skill);
    if (outcome === 0 || seen.has(key)) continue;
    seen.add(key);
    failed.push({ entity, skill });
  }
  return {
    passed,
    firstTry,
    needed,
    total: planned,
    failed,
  };
}

/** Level changes of a lesson in every skill (a lesson asks about several). */
export function allLevelChanges(
  before: ReadonlyMap<string, ItemState>,
  after: ReadonlyMap<string, ItemState>,
  entities: readonly string[],
): readonly LevelChange[] {
  return SKILLS.flatMap((skill) => levelChanges(before, after, entities, skill));
}

export interface Stamp {
  readonly id: string;
  readonly kind: 'unit' | 'section';
  readonly state: 'pending' | 'earned' | 'gold';
}

const stampOf = (state: UnitState | undefined): Stamp['state'] =>
  state === 'gold' ? 'gold' : state === 'completed' ? 'earned' : 'pending';

/** The passport: one stamp per unit and one per section (earned when all its units are). */
export function stamps(path: ContinentPath, progress: PathProgress): readonly Stamp[] {
  return path.sections.flatMap((section): Stamp[] => {
    const units = section.unitIds.map((id): Stamp => ({
      id,
      kind: 'unit',
      state: stampOf(progress.units.get(id)),
    }));
    const state = units.every((u) => u.state === 'gold')
      ? 'gold'
      : units.every((u) => u.state !== 'pending')
        ? 'earned'
        : 'pending';
    return [...units, { id: section.id, kind: 'section', state }];
  });
}

/** Countries seen (any level but new) and mastered, for a skill chip or a practice header. */
export function skillCounts(summary: AtlasSummary): {
  readonly seen: number;
  readonly mastered: number;
  readonly total: number;
} {
  const count = (level: Level) => summary.counts[level];
  return {
    seen: count('learning') + count('known') + count('mastered'),
    mastered: count('mastered'),
    total: summary.total,
  };
}

/** The confusion repeated most in a session (first asked on a tie), e.g. LUX taken for BEL. */
export function topConfusion(
  answers: readonly LessonAnswer[],
): { readonly entity: string; readonly wrong: string } | null {
  const counts = new Map<string, { entity: string; wrong: string; n: number }>();
  for (const [entity, outcome, wrong] of answers) {
    // Only country for country: a wrong capital option (cap:…, city:…) is no confusion to name.
    if (outcome === 0 || wrong === 0 || !/^[A-Z]{3}$/.test(wrong[0] ?? '')) continue;
    const key = `${entity}>${wrong[0]}`;
    const c = counts.get(key) ?? { entity, wrong: wrong[0]!, n: 0 };
    c.n += 1;
    counts.set(key, c);
  }
  let best: { entity: string; wrong: string; n: number } | null = null;
  for (const c of counts.values()) if (!best || c.n > best.n) best = c;
  return best && { entity: best.entity, wrong: best.wrong };
}

const RANK: Readonly<Record<Level, number>> = { new: 0, learning: 1, known: 2, mastered: 3 };

/**
 * The map of an end screen: a practice shows the practised skill; a lesson, which asks several,
 * the best level of each country among all skills.
 */
export function endLevels(
  summaries: Readonly<Record<Skill, { readonly levels: ReadonlyMap<string, Level> }>>,
  entities: readonly string[],
  skill: Skill | null,
): ReadonlyMap<string, Level> {
  const out = new Map<string, Level>();
  for (const id of entities) {
    for (const s of skill ? [skill] : SKILLS) {
      const level = summaries[s].levels.get(id);
      const current = out.get(id);
      if (level && (!current || RANK[level] > RANK[current])) out.set(id, level);
    }
  }
  return out;
}

/** Accessible names of the path: every node and every «Ya me lo sé» says which unit it belongs to. */
export function pathLabels(
  path: ContinentPath,
  progress: PathProgress,
  t: Messages,
): { readonly nodes: ReadonlyMap<string, string>; readonly skips: ReadonlyMap<string, string> } {
  const p = t.routes.path;
  const nodes = new Map<string, string>();
  const skips = new Map<string, string>();
  for (const section of path.sections) {
    const sectionName = p.sections[section.id] ?? section.id;
    for (const unitId of section.unitIds)
      skips.set(unitId, p.skipLabel(t.learning.groups[unitId] ?? unitId));
    skips.set(section.id, p.skipLabel(p.nodes.exam));
    for (const node of pathNodes(path).filter((n) => n.sectionId === section.id)) {
      const owner = node.unitId ? (t.learning.groups[node.unitId] ?? node.unitId) : sectionName;
      const state = p.nodeState[progress.nodes.get(node.id) ?? 'locked'];
      nodes.set(node.id, p.nodeLabel(owner, p.nodes[node.kind], state));
    }
  }
  return { nodes, skips };
}

/** Horizontal positions of the trail's nodes, as a fraction of the column width (repeating). */
const ZIGZAG = [0.3, 0.6, 0.76, 0.52, 0.24, 0.44] as const;

/** Where each node of a stage sits on its trail: `step` px apart, starting `top` px down. */
export function trailLayout(
  count: number,
  step: number,
  top: number,
): {
  readonly points: readonly { readonly x: number; readonly y: number }[];
  readonly height: number;
} {
  const points = Array.from({ length: count }, (_, i) => ({
    x: ZIGZAG[i % ZIGZAG.length]!,
    y: top + i * step,
  }));
  return { points, height: count === 0 ? 0 : top * 2 + (count - 1) * step };
}

/** Index of the node where the walked (solid) part of a trail ends: the first one not done. */
export function walkedUntil(states: readonly string[]): number {
  const n = states.findIndex((s) => s !== 'done');
  return n < 0 ? Math.max(0, states.length - 1) : n;
}

/** SVG path through points `from`..`to` (inclusive), smooth vertical curves, in a 100-wide box. */
export function trailPath(
  points: readonly { readonly x: number; readonly y: number }[],
  from: number,
  to: number,
): string {
  if (to <= from) return '';
  const p = points.map((q) => [Math.round(q.x * 1000) / 10, q.y] as const);
  let d = `M${p[from]![0]} ${p[from]![1]}`;
  for (let i = from + 1; i <= to; i++) {
    const [x0, y0] = p[i - 1]!;
    const [x1, y1] = p[i]!;
    const mid = (y0 + y1) / 2;
    d += ` C${x0} ${mid} ${x1} ${mid} ${x1} ${y1}`;
  }
  return d;
}
