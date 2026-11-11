import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { GroupList } from '../../core/learning/groups.ts';
import type { Skill } from '../../core/learning/skills.ts';
import {
  pathNodes,
  type ContinentPath,
  type NodeKind,
  type PathNode,
  type PathProgress,
  type UnitState,
} from '../../core/lesson/path.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { Emblem, type EmblemState } from './Emblem.tsx';
import { pathLabels, trailLayout, trailPath, walkedUntil } from './pathView.ts';
import { SkillChips, type SkillCount } from './SkillChips.tsx';
import './Path.css';

const ICON: Readonly<Record<NodeKind, IconName>> = {
  location: 'pin',
  flags: 'flag',
  capitals: 'capital',
  mix: 'mix',
  review: 'review',
  challenge: 'star',
  exam: 'exam',
};
/** Vertical distance between nodes, and space above the first and below the last (px). */
const STEP = 92;
const EDGE = 52;

const emblemState = (state: UnitState | undefined): EmblemState =>
  state === 'gold'
    ? 'gold'
    : state === 'completed'
      ? 'sealed'
      : state === 'open'
        ? 'normal'
        : 'locked';

export interface PathScreenProps {
  readonly path: ContinentPath;
  readonly groups: GroupList;
  readonly progress: PathProgress;
  readonly counts: Readonly<Record<Skill, SkillCount>>;
  readonly notice?: ReactNode;
  readonly onStart: (node: PathNode) => void;
  readonly onSkill: (skill: Skill) => void;
}

/**
 * Aprender (S7 Expedición): the continent's path as a journey. Continents and the four skill
 * practices stay on top; below, the section and its stages, each with its regional emblem and its
 * trail. The view opens on the current node. Continents and sections without content say "coming
 * soon" — they are never shown as locked by progress.
 */
export function PathScreen({
  path,
  groups,
  progress,
  counts,
  notice,
  onStart,
  onSkill,
}: PathScreenProps) {
  const { t } = useI18n();
  const p = t.routes.path;
  const nodes = pathNodes(path);
  const next = progress.next;
  const started = [...progress.nodes.values()].some((s) => s === 'done');
  const labels = pathLabels(path, progress, t);
  const stateOf = (node: PathNode) => progress.nodes.get(node.id) ?? 'locked';
  const unitName = (id: string) => t.learning.groups[id] ?? id;

  // Open on the current stage, without animation (also honours reduced motion): its header under
  // the sticky top bar when the current node then fits above «Continuar», else the node centred.
  const currentRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = currentRef.current;
    if (!node) return;
    const top = () =>
      node.closest('.path')?.querySelector('.path__top')?.getBoundingClientRect().bottom ?? 0;
    const limit = () => ctaRef.current?.getBoundingClientRect().top ?? innerHeight;
    const fits = () => {
      const r = node.getBoundingClientRect();
      return r.top >= top() && r.bottom <= limit() - 8;
    };
    if (fits()) return; // Already in view (e.g. a fresh path): keep the section intro visible.
    node.closest('.path__unit')?.scrollIntoView({ block: 'start', behavior: 'auto' });
    if (!fits()) node.scrollIntoView({ block: 'center', behavior: 'auto' });
  }, []);

  // The current node's bubble goes beside it, on the side with room; on a narrow column where
  // neither side fits, above it. Layout only: measured, never stored as app state.
  const bubbleRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    const column = bubble?.closest('.path__trail');
    if (!bubble || !column) return;
    const place = () => {
      const inside = () => {
        const r = bubble.getBoundingClientRect();
        const c = column.getBoundingClientRect();
        return r.left >= c.left - 8 && r.right <= c.right + 8;
      };
      for (const side of ['beside', 'flip', 'above']) {
        bubble.dataset.side = side;
        if (inside()) return;
      }
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  });

  const trail = (own: readonly PathNode[]) => {
    const { points, height } = trailLayout(own.length, STEP, EDGE);
    const states = own.map(stateOf);
    const walked = walkedUntil(states);
    return (
      <div className="path__trail" style={{ height }}>
        <svg
          className="path__trail-line"
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path className="path__trail-ahead" d={trailPath(points, walked, own.length - 1)} />
          <path className="path__trail-walked" d={trailPath(points, 0, walked)} />
        </svg>
        <ol className="path__steps">
          {own.map((node, i) => {
            const state = states[i]!;
            const current = next?.id === node.id;
            const at = points[i]!;
            const right = at.x < 0.5;
            const shape =
              node.kind === 'challenge' || node.kind === 'exam' ? ' path__node--test' : '';
            return (
              <li
                key={node.id}
                className={`path__step${right ? ' path__step--label-right' : ' path__step--label-left'}`}
                style={{ left: `${at.x * 100}%`, top: at.y }}
              >
                <div
                  className={current ? 'path__halo' : 'path__anchor'}
                  ref={current ? currentRef : undefined}
                >
                  <button
                    type="button"
                    className={`path__node path__node--${state}${current ? ' path__node--current' : ''}${shape}`}
                    disabled={state === 'locked'}
                    aria-label={labels.nodes.get(node.id)}
                    aria-current={current ? 'step' : undefined}
                    onClick={() => onStart(node)}
                  >
                    <span className="path__node-icon">
                      <Icon
                        name={
                          state === 'done' ? 'check' : state === 'locked' ? 'lock' : ICON[node.kind]
                        }
                        size={current ? 32 : 26}
                        strokeWidth={state === 'done' ? 3 : 2.3}
                      />
                    </span>
                  </button>
                </div>
                {current ? (
                  <span className="path__bubble" aria-hidden="true" ref={bubbleRef}>
                    <strong>{p.nodes[node.kind]}</strong>
                    {own.length > 1 && <span>{p.lessonOf(i + 1, own.length)}</span>}
                  </span>
                ) : (
                  <span className="path__node-name" aria-hidden="true">
                    {p.nodes[node.kind]}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  };

  return (
    <main className="path">
      <header className="path__top">
        <div className="path__continents" role="group" aria-label={t.routes.continents.label}>
          <span className="path__continent path__continent--current">
            <Icon name="compass" size={18} />
            {t.routes.continents.europe}
          </span>
          {t.routes.continents.others.map((name) => (
            <span key={name} className="path__continent path__continent--soon">
              {name}
              <small>{t.routes.continents.soon}</small>
            </span>
          ))}
        </div>
        <SkillChips counts={counts} onOpen={onSkill} />
      </header>
      {notice}

      {path.sections.map((section, s) => {
        const exam = nodes.find((n) => n.sectionId === section.id && n.kind === 'exam')!;
        const examState = stateOf(exam);
        const stages = section.unitIds.length;
        // The first stage not finished yet; all finished: the last one.
        const open = section.unitIds.findIndex((id) => {
          const st = progress.units.get(id);
          return st !== 'completed' && st !== 'gold';
        });
        const stageNumber = open < 0 ? stages : open + 1;
        return (
          <section key={section.id} className="path__section">
            <div className="path__intro">
              <span className="path__eyebrow">{p.sectionEyebrow(s + 1, stageNumber, stages)}</span>
              <h1 className="path__section-title">{p.sections[section.id] ?? section.id}</h1>
              <ol className="path__journey">
                {section.unitIds.map((unitId) => {
                  const own = nodes.filter((n) => n.unitId === unitId);
                  const done = own.filter((n) => stateOf(n) === 'done').length;
                  const state = progress.units.get(unitId);
                  return (
                    <li key={unitId} className="path__journey-stage">
                      <Emblem
                        unitId={unitId}
                        state={emblemState(state)}
                        size={30}
                        label={p.journey(unitName(unitId), p.unitState[state ?? 'locked'])}
                      />
                      <span className="path__journey-bar" aria-hidden="true">
                        <span style={{ width: `${own.length ? (done / own.length) * 100 : 0}%` }} />
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>

            {section.unitIds.map((unitId, u) => {
              const state = progress.units.get(unitId) ?? 'locked';
              const own = nodes.filter((n) => n.unitId === unitId);
              const challenge = own.find((n) => n.kind === 'challenge')!;
              const size = groups.groups.find((g) => g.id === unitId)?.countryIds.length ?? 0;
              const done = own.filter((n) => stateOf(n) === 'done').length;
              const finished = state === 'completed' || state === 'gold';
              return (
                <article key={unitId} className={`path__unit path__unit--${state}`}>
                  <header className="path__stage">
                    <Emblem unitId={unitId} state={emblemState(state)} size={52} />
                    <div className="path__stage-text">
                      <span className="path__eyebrow">{p.stageEyebrow(u + 1, size)}</span>
                      <h2 className="path__unit-title">{unitName(unitId)}</h2>
                      <span className="path__unit-meta">
                        {p.stageMeta(p.unitState[state], done, own.length)}
                      </span>
                    </div>
                    {finished ? (
                      <span className={`path__seal path__seal--${state}`} aria-hidden="true">
                        {state === 'gold' ? p.unitState.gold : p.sealed}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="path__skip"
                        aria-label={labels.skips.get(unitId)}
                        onClick={() => onStart(challenge)}
                      >
                        {p.skip}
                      </button>
                    )}
                  </header>
                  {trail(own)}
                </article>
              );
            })}

            <article className={`path__unit path__unit--exam path__unit--${examState}`}>
              <header className="path__stage">
                <Emblem
                  unitId={null}
                  state={examState === 'done' ? 'sealed' : 'normal'}
                  size={52}
                />
                <div className="path__stage-text">
                  <span className="path__eyebrow">{p.sections[section.id] ?? section.id}</span>
                  <h2 className="path__unit-title">{p.nodes.exam}</h2>
                  <span className="path__unit-meta">{p.nodeState[examState]}</span>
                </div>
                {examState !== 'done' && (
                  <button
                    type="button"
                    className="path__skip"
                    aria-label={labels.skips.get(section.id)}
                    onClick={() => onStart(exam)}
                  >
                    {p.skip}
                  </button>
                )}
              </header>
              {trail([exam])}
            </article>
          </section>
        );
      })}
      <p className="path__soon">{p.moreSections}</p>

      <div className="path__continue" ref={ctaRef}>
        {next ? (
          <button type="button" className="path__cta" onClick={() => onStart(next)}>
            {started ? p.continue : p.start}
            <span className="path__continue-node"> · {p.nodes[next.kind]}</span>
          </button>
        ) : (
          <p className="path__finished">{p.finished}</p>
        )}
      </div>
    </main>
  );
}
