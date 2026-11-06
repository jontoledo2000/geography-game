import { useEffect, useMemo, useState } from 'react';
import type { DidacticGroup } from '../../core/learning/groups.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import './Learning.css';

/**
 * Presents a group before practising it: one country at a time (framed, highlighted, named). The
 * user moves on at their own pace — Next, tapping the country or Enter — or skips. No timer.
 */
export function GroupIntro({
  dataset,
  group,
  onDone,
  onExit,
}: {
  dataset: MapDataset;
  group: DidacticGroup;
  onDone: () => void;
  /** Leave without practising (back to Hoy, or to the welcome screen without progress). */
  onExit: () => void;
}) {
  const { t, countryName } = useI18n();
  const [index, setIndex] = useState(0);
  const ids = group.countryIds;
  const current = ids[index]!;
  const activeIds = useMemo(() => new Set(ids), [ids]);
  const highlights = useMemo<ReadonlyMap<string, HighlightKind>>(
    () => new Map([[current, 'selected']]),
    [current],
  );

  const next = () => (index + 1 >= ids.length ? onDone() : setIndex(index + 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, input, select, textarea, a')) return;
      e.preventDefault();
      if (index + 1 >= ids.length) onDone();
      else setIndex(index + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, ids.length, onDone]);

  return (
    <div className="intro">
      <div className="intro__map">
        <MapView
          dataset={dataset}
          activeIds={activeIds}
          highlights={highlights}
          showLabel
          markers="always"
          focusRequest={{ id: current, nonce: index + 1 }}
          nameOf={countryName}
          onSelect={(id) => {
            if (id === current) next();
          }}
        />
      </div>
      <section className="intro__panel" aria-live="polite">
        <p className="intro__progress">{t.learning.intro.progress(index + 1, ids.length)}</p>
        <h1 className="intro__name">{countryName(current)}</h1>
        <p className="learning__hint">{t.learning.intro.hint}</p>
        <div className="learning__actions">
          <button type="button" className="button button--primary" onClick={next}>
            {t.learning.intro.next}
          </button>
          <button type="button" className="learning__link" onClick={onDone}>
            {t.learning.intro.skip}
          </button>
          <button type="button" className="learning__link" onClick={onExit}>
            {t.learning.intro.back}
          </button>
        </div>
      </section>
    </div>
  );
}
