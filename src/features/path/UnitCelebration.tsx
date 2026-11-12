import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { Emblem } from './Emblem.tsx';
import { formatCoordinate, STAMP_PLACES, type Celebration } from './celebration.ts';
import { PassportPage } from './PassportPage.tsx';
import { PassportStamp } from './PassportStamp.tsx';
import type { Stamp } from './pathView.ts';
import './Celebration.css';

export interface CelebrationAction {
  readonly label: string;
  /** Where it leads, after the label (e.g. the next unit). */
  readonly detail?: string;
  readonly onClick: () => void;
}

/**
 * The end of a stage (S7 Expedición): the passport page with the new stamp landing on it, a short
 * summary and the way on. A unit completed is the achievement; mastery is the next goal, and gold
 * its own recognition. Nothing blocks the buttons while the stamp lands.
 */
export function UnitCelebration({
  celebration: c,
  page,
  primary,
  onPath,
  onPassport,
  notice,
  onSound,
}: {
  celebration: Celebration;
  /** The stamps of the stage's section, after the session. */
  page: readonly Stamp[];
  primary: CelebrationAction;
  /** null when the primary action already goes back to the path. */
  onPath: (() => void) | null;
  onPassport: () => void;
  notice?: ReactNode;
  onSound: (kind: 'stamp' | 'gold', options: { readonly immediate: boolean }) => void;
}) {
  const { t } = useI18n();
  const m = t.routes.celebration;
  const gold = c.level === 'gold';
  const unitName = (id: string) => t.learning.groups[id] ?? id;
  const sectionName = (id: string) => t.routes.path.sections[id] ?? id;
  const sectionId = c.kind === 'section' ? c.id : page.find((s) => s.kind === 'section')?.id;
  const name = c.kind === 'section' ? sectionName(c.id) : unitName(c.id);
  const place = STAMP_PLACES[c.id];
  const top = c.kind === 'section' ? name : `${sectionName(sectionId ?? '')} · ${name}`;
  const bottom = place ? formatCoordinate(place.lat, place.lon) : undefined;
  const others = page.filter((s) =>
    c.kind === 'section' ? s.kind === 'unit' : s.kind === 'unit' && s.id !== c.id,
  );

  // Each landing (the first, and every «Repetir sello») remounts the stamp and plays its sound.
  const [landing, setLanding] = useState(0);
  const sound = useRef(onSound);
  useLayoutEffect(() => {
    sound.current = onSound;
  });
  useEffect(() => {
    // With reduced motion the stamp is already down: its thump need not wait for it to land.
    const still =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    sound.current(gold ? 'gold' : 'stamp', { immediate: still });
  }, [landing, gold]);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);

  const figures: [string, string][] = [
    [String(c.countries), m.countries(c.countries)],
    ...(c.firstTry
      ? [[`${c.firstTry.right}/${c.firstTry.total}`, m.firstTry] as [string, string]]
      : []),
    [String(c.days), m.days(c.days)],
  ];

  return (
    <main className={`celebration${gold ? ' celebration--gold' : ''}`}>
      <svg className="celebration__rays" viewBox="0 0 390 520" aria-hidden="true">
        <path d="M195 230 L195 -40M195 230 L390 35M195 230 L470 230M195 230 L390 425M195 230 L195 500M195 230 L0 425M195 230 L-80 230M195 230 L0 35" />
        <circle cx="195" cy="230" r="170" />
      </svg>

      <div className="celebration__top">
        <span className="celebration__eyebrow">{m.eyebrow(c.section, c.stage)}</span>
        <button
          type="button"
          className="celebration__replay"
          onClick={() => setLanding((n) => n + 1)}
        >
          <Icon name="replay" size={18} />
          <span className="celebration__replay-text">{m.replay}</span>
        </button>
      </div>

      <PassportPage
        title={m.passport(t.routes.continents.europe)}
        page={m.page(c.section)}
        className="celebration__page"
      >
        <div className="celebration__hero" key={landing}>
          <span className="celebration__splash" aria-hidden="true" />
          <PassportStamp
            unitId={c.kind === 'unit' ? c.id : null}
            state={gold ? 'gold' : 'earned'}
            top={top}
            bottom={bottom}
            band={m.band(gold)}
            size={168}
            label={m.stampLabel(name, gold)}
            className="celebration__stamp"
          />
        </div>
        <ul className="celebration__slots">
          {others.map((s) => (
            <li key={s.id} className={`celebration__slot celebration__slot--${s.state}`}>
              <PassportStamp
                unitId={s.id}
                state={s.state}
                size={60}
                label={m.slot(unitName(s.id), s.state)}
              />
            </li>
          ))}
        </ul>
      </PassportPage>

      <div className="celebration__summary">
        <h1 className="celebration__title" ref={titleRef} tabIndex={-1}>
          {m.title(name, gold, c.kind === 'section')}
        </h1>
        <p className="celebration__lead">{m.lead(c.countries, gold)}</p>
        {notice}
        <dl className="celebration__figures">
          {figures.map(([value, label]) => (
            <div key={label} className="celebration__figure">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {c.also.length > 0 && (
          <ul className="celebration__also">
            <li className="celebration__also-label">{m.also}</li>
            {c.also.map((a) => (
              <li key={`${a.kind}:${a.id}`}>
                <Emblem
                  unitId={a.kind === 'unit' ? a.id : null}
                  state={a.level === 'gold' ? 'gold' : 'sealed'}
                  size={28}
                />
                {m.title(
                  a.kind === 'section' ? sectionName(a.id) : unitName(a.id),
                  a.level === 'gold',
                  a.kind === 'section',
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="celebration__state">
          <p className="celebration__badge">
            <span className="celebration__badge-icon" aria-hidden="true">
              <Icon name={gold ? 'star' : 'check'} size={14} strokeWidth={3.5} />
            </span>
            {gold ? m.gold : m.completed}
          </p>
          <p className="celebration__note">
            {gold ? m.goldNote : m.goal}
            {!gold && c.mastered > 0 && <> {m.already(c.mastered, c.items)}</>}
          </p>
        </div>
      </div>

      <div className="celebration__actions">
        <button type="button" className="celebration__next" onClick={primary.onClick}>
          {primary.label}
          {primary.detail && <span className="celebration__next-detail">· {primary.detail}</span>}
        </button>
        <div className="celebration__links">
          {onPath && (
            <button type="button" className="celebration__link" onClick={onPath}>
              {t.routes.end.toPath}
            </button>
          )}
          <button type="button" className="celebration__link" onClick={onPassport}>
            {m.toPassport}
          </button>
        </div>
      </div>
    </main>
  );
}
