import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import type { Achievement } from './achievements.ts';
import { Emblem } from './Emblem.tsx';
import './Celebration.css';

/**
 * A short recognition (S7) at the end of an Arcade game, a practice or a failed test, or when the
 * app opens with an achievement never shown: the stamps reached, grouped in one card over the
 * screen, with «Ver pasaporte». It never appears during the questions and is one card, never a
 * sequence. No animation it must wait for: its sound plays at once.
 */
export function AchievementBanner({
  achievements,
  onPassport,
  onClose,
  onSound,
}: {
  achievements: readonly Achievement[];
  onPassport: () => void;
  onClose: () => void;
  onSound: (kind: 'stamp' | 'gold', options: { readonly immediate: boolean }) => void;
}) {
  const { t } = useI18n();
  const m = t.routes.celebration;
  const titleId = useId();
  const nameOf = (a: Achievement) =>
    a.kind === 'section'
      ? (t.routes.path.sections[a.id] ?? a.id)
      : (t.learning.groups[a.id] ?? a.id);
  const gold = achievements.some((a) => a.level === 'gold');
  const one = achievements.length === 1 ? achievements[0]! : null;

  const sound = useRef(onSound);
  useLayoutEffect(() => {
    sound.current = onSound;
  });
  useEffect(() => {
    sound.current(gold ? 'gold' : 'stamp', { immediate: true });
  }, [gold]);

  return (
    <div className="achievement" role="dialog" aria-modal="false" aria-labelledby={titleId}>
      <ul className="achievement__emblems" aria-hidden="true">
        {achievements.map((a) => (
          <li key={`${a.kind}:${a.id}`}>
            <Emblem
              unitId={a.kind === 'unit' ? a.id : null}
              state={a.level === 'gold' ? 'gold' : 'sealed'}
              size={44}
            />
          </li>
        ))}
      </ul>
      <div className="achievement__text">
        <p className="achievement__eyebrow">{m.newAchievement(achievements.length)}</p>
        <h2 className="achievement__title" id={titleId}>
          {one
            ? m.title(nameOf(one), one.level === 'gold', one.kind === 'section')
            : m.many(achievements.length)}
        </h2>
        {!one && (
          <ul className="achievement__list">
            {achievements.map((a) => (
              <li key={`${a.kind}:${a.id}`}>
                {m.title(nameOf(a), a.level === 'gold', a.kind === 'section')}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="achievement__actions">
        <button type="button" className="achievement__passport" onClick={onPassport}>
          {m.toPassport}
        </button>
        <button type="button" className="achievement__close" onClick={onClose}>
          {m.close}
        </button>
      </div>
    </div>
  );
}
