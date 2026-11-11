import type { ReactNode } from 'react';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { Icon } from '../../ui/Icon.tsx';
import type { FeedbackView } from './lessonView.ts';

/**
 * The feedback sheet of a lesson (S7 Expedición). Short by design: a right answer is confirmed in
 * one line, a wrong one names the answer, what was picked and whether it comes back. `extra` is the
 * slot for a future hint or geographic fact; nothing fills it yet.
 */
export function LessonFeedback({
  view,
  tapped,
  extra,
  onContinue,
}: {
  view: FeedbackView;
  /** The exercise was answered on the map (the user tapped, not chose). */
  tapped: boolean;
  extra?: ReactNode;
  onContinue: () => void;
}) {
  const { t } = useI18n();
  const m = t.routes.lesson;
  const right = view.kind === 'right';
  const chosen = view.chosen
    ? view.chosen.kind === 'flag'
      ? m.choseFlag(view.chosen.name)
      : tapped
        ? m.tapped(view.chosen.name)
        : m.chose(view.chosen.name)
    : null;
  return (
    <div className={`feedback feedback--${view.kind}`} role="status">
      <div className="feedback__head">
        <span className="feedback__icon">
          <Icon name={right ? 'check' : 'alert'} size={24} strokeWidth={3} />
        </span>
        <div className="feedback__text">
          <strong className="feedback__title">{right ? m.right : m.wrong(view.answer)}</strong>
          {right ? (
            <span className="feedback__detail">{view.answer}</span>
          ) : (
            (chosen || view.comesBack) && (
              <span className="feedback__detail">
                {[chosen, view.comesBack ? m.comesBack : null].filter(Boolean).join(' ')}
              </span>
            )
          )}
        </div>
      </div>
      {extra && <div className="feedback__extra">{extra}</div>}
      <button type="button" className="feedback__continue" onClick={onContinue}>
        {t.game.continue}
      </button>
    </div>
  );
}
