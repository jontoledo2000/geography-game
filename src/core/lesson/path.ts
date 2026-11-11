import type { GroupList } from '../learning/groups.ts';
import { itemKey, levelOf, type ItemState } from '../learning/mastery.ts';
import {
  isLessonSession,
  type LessonAnswer,
  type LessonSession,
  type ProgressDoc,
  type SessionContext,
} from '../learning/progress.ts';
import { SKILLS, type Skill } from '../learning/skills.ts';
import { closesExercise } from './lesson.ts';

/**
 * The learning path of a continent and its state (design S6 Rutas §5.4). The path is an order, not
 * a store: which nodes are done is derived from the lesson sessions of the progress log, so
 * export, import and merging devices need nothing else.
 */
export const LESSON_RULES = {
  version: 1,
  /** Share of answers right at the first try that passes a challenge or an exam. */
  passRatio: 0.8,
  examSize: 24,
  /** Questions about earlier units in a unit challenge. */
  earlierInChallenge: 3,
  reviewSize: 8,
  /** Countries of earlier units placed at the start of a review (shapes are reviewed too). */
  reviewPlace: 3,
  fixSize: 6,
} as const;

export interface PathSection {
  readonly id: string;
  /** Didactic group ids, in order. */
  readonly unitIds: readonly string[];
}

export interface ContinentPath {
  readonly id: string;
  /** GameSet the units partition (the continent). */
  readonly setId: string;
  readonly sections: readonly PathSection[];
}

export type NodeKind = 'location' | 'flags' | 'capitals' | 'mix' | 'review' | 'challenge' | 'exam';

export interface PathNode {
  readonly id: string;
  readonly kind: NodeKind;
  readonly sectionId: string;
  /** null for the section exam. */
  readonly unitId: string | null;
}

const UNIT_NODES: readonly (readonly [suffix: string, kind: NodeKind])[] = [
  ['1', 'location'],
  ['2', 'flags'],
  ['3', 'capitals'],
  ['4', 'mix'],
  ['r', 'review'],
  ['c', 'challenge'],
];

/** Every node of the path, in order. The first unit of the path has no review node. */
export function pathNodes(path: ContinentPath): readonly PathNode[] {
  const nodes: PathNode[] = [];
  let first = true;
  for (const section of path.sections) {
    for (const unitId of section.unitIds) {
      for (const [suffix, kind] of UNIT_NODES) {
        if (kind === 'review' && first) continue;
        nodes.push({ id: `${path.id}.${unitId}.${suffix}`, kind, sectionId: section.id, unitId });
      }
      first = false;
    }
    nodes.push({
      id: `${path.id}.${section.id}.x`,
      kind: 'exam',
      sectionId: section.id,
      unitId: null,
    });
  }
  return nodes;
}

/** Whether an answer closes its exercise: in a challenge every answer does (nothing comes back). */
export function closes(answer: LessonAnswer, context: SessionContext): boolean {
  return closesExercise(answer, context !== 'challenge');
}

const isTest = (node: PathNode) => node.kind === 'challenge' || node.kind === 'exam';

/**
 * The one pass rule of challenges and exams: every planned answer given and at least
 * `passRatio` of them right at the first try.
 */
export function challengeScore(
  answers: readonly LessonAnswer[],
  planned: number,
): { readonly firstTry: number; readonly needed: number; readonly passed: boolean } {
  const needed = Math.ceil(LESSON_RULES.passRatio * planned);
  const firstTry = answers.filter((a) => a[1] === 0 && a[4] === 0).length;
  return { firstTry, needed, passed: answers.length >= planned && firstTry >= needed };
}

/**
 * Whether a session completes the node it was played for: a lesson with every planned exercise
 * closed, or a challenge (or exam) passed. Fixes and practices never complete a node.
 */
export function completesNode(s: LessonSession): boolean {
  if (s.x === 'challenge') return challengeScore(s.a, s.q).passed;
  return s.x === 'lesson' && s.a.filter((a) => closes(a, s.x)).length >= s.q;
}

function sessionCompletes(s: LessonSession, node: PathNode): boolean {
  return completesNode(s) && isTest(node) === (s.x === 'challenge');
}

/** Sessions of practising failures (`fix`) never complete a node. */
export function nodeDone(doc: ProgressDoc, node: PathNode): boolean {
  return doc.sessions.some(
    (s) => isLessonSession(s) && s.n === node.id && sessionCompletes(s, node),
  );
}

export type NodeState = 'done' | 'available' | 'locked';
export type UnitState = 'locked' | 'open' | 'completed' | 'gold';

export interface PathProgress {
  readonly nodes: ReadonlyMap<string, NodeState>;
  readonly units: ReadonlyMap<string, UnitState>;
  /** What "Continue" starts; null when the path is finished. */
  readonly next: PathNode | null;
}

function isGold(
  countryIds: readonly string[],
  items: ReadonlyMap<string, ItemState>,
  pools: Readonly<Record<Skill, readonly string[]>>,
): boolean {
  return SKILLS.every((skill) =>
    countryIds
      .filter((id) => pools[skill].includes(id))
      .every((id) => levelOf(items.get(itemKey(id, skill)), skill) === 'mastered'),
  );
}

export function pathProgress(
  path: ContinentPath,
  groups: GroupList,
  doc: ProgressDoc,
  items: ReadonlyMap<string, ItemState>,
  pools: Readonly<Record<Skill, readonly string[]>>,
): PathProgress {
  const all = pathNodes(path);
  const done = new Set(all.filter((n) => nodeDone(doc, n)).map((n) => n.id));
  const nodes = new Map<string, NodeState>();
  const units = new Map<string, UnitState>();
  let next: PathNode | null = null;
  let previousCompleted = true;

  for (const section of path.sections) {
    const exam = all.find((n) => n.sectionId === section.id && n.kind === 'exam')!;
    const examPassed = done.has(exam.id);
    for (const unitId of section.unitIds) {
      const own = all.filter((n) => n.unitId === unitId);
      const challenge = own.find((n) => n.kind === 'challenge')!;
      const completed = examPassed || done.has(challenge.id);
      const countryIds = groups.groups.find((g) => g.id === unitId)?.countryIds ?? [];
      const open = previousCompleted;
      units.set(
        unitId,
        completed
          ? isGold(countryIds, items, pools)
            ? 'gold'
            : 'completed'
          : open
            ? 'open'
            : 'locked',
      );
      let reachable = open;
      for (const node of own) {
        if (completed || done.has(node.id)) nodes.set(node.id, 'done');
        else if (node.kind === 'challenge') nodes.set(node.id, 'available');
        else {
          nodes.set(node.id, reachable ? 'available' : 'locked');
          reachable = false;
        }
        if (!next && open && !completed && nodes.get(node.id) === 'available') next = node;
      }
      previousCompleted = completed;
    }
    nodes.set(exam.id, examPassed ? 'done' : 'available');
    if (!next && previousCompleted && !examPassed) next = exam;
  }
  return { nodes, units, next };
}
