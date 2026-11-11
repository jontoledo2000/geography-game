import { describe, expect, it } from 'vitest';
import type { Format } from '../../core/learning/formats.ts';
import type { Level } from '../../core/learning/mastery.ts';
import type { LessonAnswer, LessonSession, Outcome } from '../../core/learning/progress.ts';
import {
  challengeScore,
  completesNode,
  pathNodes,
  type PathProgress,
  type UnitState,
} from '../../core/lesson/path.ts';
import { EUROPE_PATH } from '../../data/paths.ts';
import { getMessages } from '../../i18n/i18n.ts';
import {
  challengeResult,
  endLevels,
  pathLabels,
  trailLayout,
  trailPath,
  walkedUntil,
  skillCounts,
  stamps,
  topConfusion,
} from './pathView.ts';

const a = (
  entity: string,
  outcome: Outcome,
  format: Format = 'tf',
  retry: 0 | 1 = 0,
): LessonAnswer => [entity, outcome, outcome === 0 ? 0 : ['FRA'], format, retry];
const many = (n: number, outcome: Outcome) =>
  Array.from({ length: n }, (_, i) => a(`C${String(i).padStart(2, '0')}`.slice(0, 3), outcome));

describe('challengeResult', () => {
  it('12 of 15 right at the first try passes; 11 does not', () => {
    expect(challengeResult([...many(12, 0), ...many(3, 2)], 15)).toMatchObject({
      passed: true,
      firstTry: 12,
      needed: 12,
      total: 15,
    });
    expect(challengeResult([...many(11, 0), ...many(4, 2)], 15).passed).toBe(false);
  });

  it('an unfinished challenge never passes', () => {
    expect(challengeResult(many(13, 0), 15).passed).toBe(false);
  });

  it('the exam needs 20 of 24', () => {
    expect(challengeResult([...many(20, 0), ...many(4, 2)], 24).passed).toBe(true);
    expect(challengeResult([...many(19, 0), ...many(5, 2)], 24).needed).toBe(20);
  });

  it('lists what was missed once per country and skill, in order', () => {
    const r = challengeResult(
      [
        a('ESP', 2, 'tf'),
        a('FRA', 0, 'fc'),
        a('ESP', 2, 'fm'),
        a('ITA', 1, 'pl'),
        a('ESP', 2, 'mn'),
      ],
      5,
    );
    expect(r.failed).toEqual([
      { entity: 'ESP', skill: 'location' },
      { entity: 'ESP', skill: 'flag' },
      { entity: 'ITA', skill: 'shape' },
    ]);
  });
});

describe('stamps', () => {
  const progress = (...states: UnitState[]): PathProgress => ({
    nodes: new Map(),
    units: new Map(EUROPE_PATH.sections[0]!.unitIds.map((id, n) => [id, states[n]!])),
    next: null,
  });

  it('one stamp per unit and one for the section, pending until earned', () => {
    expect(stamps(EUROPE_PATH, progress('completed', 'open', 'locked'))).toEqual([
      { id: 'anchors', kind: 'unit', state: 'earned' },
      { id: 'atlantic', kind: 'unit', state: 'pending' },
      { id: 'central', kind: 'unit', state: 'pending' },
      { id: 's1', kind: 'section', state: 'pending' },
    ]);
  });

  it('the section stamp is earned with its three units, and gold when all are gold', () => {
    expect(stamps(EUROPE_PATH, progress('completed', 'gold', 'completed')).at(-1)!.state).toBe(
      'earned',
    );
    expect(stamps(EUROPE_PATH, progress('gold', 'gold', 'gold')).at(-1)!.state).toBe('gold');
  });
});

describe('skillCounts', () => {
  it('seen is everything but new', () => {
    const counts = { new: 30, learning: 10, known: 4, mastered: 2 };
    expect(skillCounts({ levels: new Map(), review: new Set(), counts, total: 46 })).toEqual({
      seen: 16,
      mastered: 2,
      total: 46,
    });
  });
});

describe('topConfusion', () => {
  it('the pair confused most often, first asked on a tie; null without confusions', () => {
    expect(
      topConfusion([
        ['LUX', 1, ['BEL'], 'tf', 0],
        ['AUT', 1, ['CHE'], 'tf', 0],
        ['LUX', 1, ['BEL'], 'tf', 1],
        ['ESP', 0, 0, 'tf', 0],
      ]),
    ).toEqual({ entity: 'LUX', wrong: 'BEL' });
    expect(topConfusion([['ESP', 0, 0, 'tf', 0]])).toBeNull();
  });
});

describe('final review 1: confusions only between countries', () => {
  it('a wrong capital option (country → capital) is not a confusion to name', () => {
    expect(
      topConfusion([
        ['FRA', 1, ['cap:ITA'], 'ck', 0],
        ['FRA', 1, ['city:Q23482'], 'ck', 0],
        ['ESP', 1, ['PRT'], 'tf', 0],
      ]),
    ).toEqual({ entity: 'ESP', wrong: 'PRT' });
    expect(topConfusion([['FRA', 1, ['cap:ITA'], 'ck', 0]])).toBeNull();
  });
});

describe('endLevels (review C-5)', () => {
  const levels = (entries: [string, Level][]) => ({ levels: new Map(entries) });
  const summaries = {
    location: levels([
      ['ESP', 'mastered'],
      ['FRA', 'known'],
    ]),
    flag: levels([
      ['ESP', 'learning'],
      ['FRA', 'learning'],
    ]),
    capital: levels([
      ['ESP', 'new'],
      ['FRA', 'known'],
    ]),
    shape: levels([]),
  };
  it('a practice tints the map with the practised skill only', () => {
    expect(endLevels(summaries, ['ESP', 'FRA'], 'flag')).toEqual(
      new Map([
        ['ESP', 'learning'],
        ['FRA', 'learning'],
      ]),
    );
  });
  it('a lesson shows the best level of each country among all skills', () => {
    expect(endLevels(summaries, ['ESP', 'FRA'], null)).toEqual(
      new Map([
        ['ESP', 'mastered'],
        ['FRA', 'known'],
      ]),
    );
  });
});

describe('one pass rule (review B-5)', () => {
  it('the end screen and the path agree on every challenge, from the same predicate', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let n = 0; n < 300; n++) {
      const q = 1 + Math.floor(rnd() * 24);
      const a: LessonAnswer[] = Array.from({ length: Math.floor(rnd() * (q + 2)) }, (_, i) => [
        `C${i}`,
        rnd() < 0.75 ? 0 : 2,
        0,
        'tf',
        rnd() < 0.1 ? 1 : 0,
      ]);
      const session = { x: 'challenge', q, a } as unknown as LessonSession;
      expect(challengeResult(a, q).passed).toBe(completesNode(session));
      expect(challengeResult(a, q).passed).toBe(challengeScore(a, q).passed);
    }
  });
});

describe('pathLabels (review B-6)', () => {
  it('every node and every «Ya me lo sé» of the path has its own accessible name', () => {
    const t = getMessages('es');
    const nodes = pathNodes(EUROPE_PATH);
    const progress: PathProgress = {
      nodes: new Map(nodes.map((n) => [n.id, 'available'])),
      units: new Map(),
      next: null,
    };
    const labels = pathLabels(EUROPE_PATH, progress, t);
    const all = [...labels.nodes.values(), ...labels.skips.values()];
    expect(all.length).toBe(nodes.length + EUROPE_PATH.sections[0]!.unitIds.length + 1);
    expect(new Set(all).size).toBe(all.length);
    expect(labels.nodes.get('eu.anchors.1')).toBe('Anclas, Dónde están: disponible');
    expect(labels.skips.get('anchors')).toBe('Ya me lo sé: Anclas');
  });
});

describe('trail geometry (S7 Ruta)', () => {
  it('one point per node, top to bottom at a fixed step, zigzagging inside the column', () => {
    const t = trailLayout(6, 92, 46);
    expect(t.points).toHaveLength(6);
    expect(t.points.map((p) => p.y)).toEqual([46, 138, 230, 322, 414, 506]);
    expect(t.height).toBe(552);
    for (const p of t.points) {
      expect(p.x).toBeGreaterThanOrEqual(0.2);
      expect(p.x).toBeLessThanOrEqual(0.8);
    }
    // Consecutive nodes never stand on the same x: the trail always bends.
    for (let i = 1; i < t.points.length; i++) expect(t.points[i]!.x).not.toBe(t.points[i - 1]!.x);
  });
  it('the same count gives the same layout (stable between renders)', () => {
    expect(trailLayout(4, 92, 46)).toEqual(trailLayout(4, 92, 46));
  });
  it('the walked part ends at the first node that is not done', () => {
    expect(walkedUntil(['done', 'done', 'available', 'locked'])).toBe(2);
    expect(walkedUntil(['available', 'locked'])).toBe(0);
    expect(walkedUntil(['done', 'done'])).toBe(1);
    expect(walkedUntil([])).toBe(0);
  });
  it('trailPath draws curves through the points, in a 100-wide box', () => {
    const t = trailLayout(3, 92, 46);
    const d = trailPath(t.points, 0, 2);
    expect(d.startsWith(`M${t.points[0]!.x * 100} 46`)).toBe(true);
    expect(d.match(/C/g)).toHaveLength(2);
    expect(trailPath(t.points, 1, 1)).toBe('');
  });
});
