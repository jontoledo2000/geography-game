import type { ReactNode } from 'react';
import type { GroupList } from '../../core/learning/groups.ts';
import type { Skill } from '../../core/learning/skills.ts';
import {
  pathNodes,
  type ContinentPath,
  type NodeKind,
  type PathNode,
  type PathProgress,
} from '../../core/lesson/path.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { pathLabels } from './pathView.ts';
import { SkillChips, type SkillCount } from './SkillChips.tsx';
import './Path.css';

const ICON: Readonly<Record<NodeKind, string>> = {
  location: '1',
  flags: '2',
  capitals: '3',
  mix: '4',
  review: '↻',
  challenge: '★',
  exam: '✪',
};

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
 * Aprender: the visual path of a continent. The skill chips sit on one compact row above it; the
 * path takes the rest. Continents and sections without content say "coming soon" — they are never
 * shown as locked by progress.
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

  const nodeButton = (node: PathNode, offset: number) => {
    const state = progress.nodes.get(node.id) ?? 'locked';
    const current = next?.id === node.id;
    const name = p.nodes[node.kind];
    return (
      <li key={node.id} className={`path__step path__step--${offset}`}>
        <button
          type="button"
          className={`path__node path__node--${state}${current ? ' path__node--current' : ''}`}
          disabled={state === 'locked'}
          aria-label={labels.nodes.get(node.id)}
          aria-current={current ? 'step' : undefined}
          onClick={() => onStart(node)}
        >
          <span aria-hidden="true">{state === 'done' ? '✓' : ICON[node.kind]}</span>
        </button>
        <span className="path__node-name" aria-hidden="true">
          {name}
        </span>
      </li>
    );
  };

  return (
    <main className="path">
      <header className="path__header">
        <div className="path__continents" role="group" aria-label={t.routes.continents.label}>
          <span className="path__continent path__continent--current">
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
        const examState = progress.nodes.get(exam.id) ?? 'available';
        return (
          <section key={section.id} className="path__section">
            <h1 className="path__section-title">
              {p.section(s + 1, p.sections[section.id] ?? section.id)}
            </h1>
            {section.unitIds.map((unitId) => {
              const state = progress.units.get(unitId) ?? 'locked';
              const own = nodes.filter((n) => n.unitId === unitId);
              const challenge = own.find((n) => n.kind === 'challenge')!;
              const size = groups.groups.find((g) => g.id === unitId)?.countryIds.length ?? 0;
              return (
                <article key={unitId} className={`path__unit path__unit--${state}`}>
                  <header className="path__unit-header">
                    <div>
                      <h2 className="path__unit-title">{t.learning.groups[unitId] ?? unitId}</h2>
                      <p className="path__unit-meta">
                        {p.countries(size)} · {p.unitState[state]}
                      </p>
                    </div>
                    {state !== 'completed' && state !== 'gold' && (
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
                  <ol className="path__steps">{own.map((n, i) => nodeButton(n, i % 4))}</ol>
                </article>
              );
            })}
            <article className={`path__unit path__unit--exam path__unit--${examState}`}>
              <header className="path__unit-header">
                <div>
                  <h2 className="path__unit-title">{p.nodes.exam}</h2>
                  <p className="path__unit-meta">{p.nodeState[examState]}</p>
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
              <ol className="path__steps">{nodeButton(exam, 0)}</ol>
            </article>
          </section>
        );
      })}
      <p className="path__soon">{p.moreSections}</p>

      <div className="path__continue">
        {next ? (
          <button type="button" className="button button--primary" onClick={() => onStart(next)}>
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
