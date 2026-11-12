import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameSet } from '../../core/game/gameSet.ts';
import type { MarkerPolicy } from '../../core/geo/hitTest.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import type { LessonAnswer } from '../../core/learning/progress.ts';
import type { Exercise } from '../../core/lesson/exercise.ts';
import {
  advance,
  createLesson,
  currentExercise,
  lessonProgress,
  pendingAnswers,
  replyTo,
  type Reply,
} from '../../core/lesson/lesson.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView } from '../../map/MapView.tsx';
import type { SoundKind } from '../../platform/sound.ts';
import { ChoiceQuestionView } from '../choice/ChoiceQuestionView.tsx';
import { capitalPromptLabel, optionLabel } from '../choice/display.ts';
import { FlagImage } from '../choice/FlagImage.tsx';
import { LOCATE_MARKER_SPAN_KM } from '../locate/LocateGame.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { LessonFeedback } from './LessonFeedback.tsx';
import {
  boundsOf,
  revealBounds,
  sheetInset,
  choiceOptionState,
  choiceQuestion,
  choiceReply,
  feedbackDelay,
  feedbackOf,
  mapFrame,
  tapReply,
  type MapFrame,
} from './lessonView.ts';
import { MatchBoard } from './MatchBoard.tsx';
import { PlaceBlock } from './PlaceBlock.tsx';
import '../choice/Choice.css';
import './Lesson.css';

export interface LessonPlayerProps {
  readonly dataset: MapDataset;
  /** The continent's GameSet: the countries that can be tapped on the open map. */
  readonly base: GameSet;
  readonly exercises: readonly Exercise[];
  /** false in challenges: failed exercises do not come back. */
  readonly requeue: boolean;
  readonly seed: number;
  /** Called after every answer, with every answer so far. */
  readonly onAnswer: (answers: readonly LessonAnswer[]) => void;
  readonly onFinish: (answers: readonly LessonAnswer[]) => void;
  readonly onExit: () => void;
  readonly onSound?: (kind: SoundKind) => void;
}

/** How long after a new exercise appears pointer answers are ignored (ms). */
const INPUT_GUARD_MS = 300;
/** Air between a revealed country and the feedback sheet over the map (px). */
const SHEET_GAP_PX = 8;

const HIDDEN_FRAME: MapFrame = {
  activeIds: [],
  highlights: new Map(),
  focusIds: [],
  selectable: false,
  showLabel: false,
  markersAlways: false,
};

/**
 * Plays one lesson: one exercise at a time, a single attempt each. A single map stays mounted for
 * the whole lesson (hidden while an exercise has no map), so the camera moves between exercises
 * instead of starting over.
 */
export function LessonPlayer({
  dataset,
  base,
  exercises,
  requeue,
  seed,
  onAnswer,
  onFinish,
  onExit,
  onSound,
}: LessonPlayerProps) {
  const { t, locale, countryName } = useI18n();
  const m = t.routes.lesson;
  const [lesson, setLesson] = useState(() => createLesson(exercises, requeue));
  const [reply, setReply] = useState<Reply | null>(null);
  const [presentIndex, setPresentIndex] = useState(0);
  const [notice, setNotice] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  /** Pieces placed so far in a place block (its answers are saved before the block ends). */
  const [partial, setPartial] = useState<{ step: number; replies: readonly Reply[] } | null>(null);
  const noRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  // A revealed country is framed above the feedback sheet, which covers the bottom of the map.
  // offsetHeight, not the box: the sheet may still be sliding in.
  const frameInsets = useCallback(() => {
    const root = rootRef.current;
    const region = root?.querySelector<HTMLElement>('.lesson__feedback');
    const sheet = region?.querySelector<HTMLElement>('.feedback');
    const map = root?.querySelector<HTMLElement>('.lesson__map');
    const bottom =
      region && sheet && map
        ? sheetInset(
            map.getBoundingClientRect().bottom,
            region.getBoundingClientRect().bottom,
            sheet.offsetHeight,
            SHEET_GAP_PX,
          )
        : 0;
    return { top: 0, right: 0, left: 0, bottom };
  }, []);

  // A tap meant for the previous exercise (e.g. aimed at «Continuar» as the lesson moved on by
  // itself) must not answer the next one: pointer answers wait a moment after each new step.
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = performance.now();
  }, [lesson.step]);
  const settling = () => performance.now() - shownAt.current < INPUT_GUARD_MS;

  const current = currentExercise(lesson);
  const exercise = current?.exercise ?? null;
  const { step, phase } = lesson;
  const all = base.countryIds;

  const submit = useCallback(
    (replies: readonly Reply[]) => {
      const next = replyTo(lesson, lesson.step, replies);
      if (next === lesson) return;
      setLesson(next);
      setReply(replies.length === 1 ? replies[0]! : null);
      setNotice(false);
      onSound?.(next.lastCorrect ? 'right' : 'wrong');
    },
    [lesson, onSound],
  );
  const goOn = useCallback((expected: number) => {
    setLesson((s) => advance(s, expected));
    setReply(null);
    setPresentIndex(0);
    setNotice(false);
  }, []);
  const nextPresented = useCallback(() => {
    if (exercise?.kind !== 'present' || phase !== 'active') return;
    if (presentIndex + 1 >= exercise.entities.length) goOn(step);
    else setPresentIndex(presentIndex + 1);
  }, [exercise, phase, presentIndex, goOn, step]);

  // Every answer is recorded as soon as it is given: leaving right after it keeps it.
  const pending = useMemo(
    () => (partial ? pendingAnswers(lesson, partial.step, partial.replies) : []),
    [lesson, partial],
  );
  const reported = useRef(0);
  useEffect(() => {
    const all = pending.length > 0 ? [...lesson.answers, ...pending] : lesson.answers;
    if (all.length > reported.current) {
      reported.current = all.length;
      onAnswer(all);
    }
  }, [lesson.answers, pending, onAnswer]);

  const finished = useRef(false);
  useEffect(() => {
    if (phase !== 'finished' || finished.current) return;
    finished.current = true;
    onFinish(lesson.answers);
  }, [phase, lesson.answers, onFinish]);

  // A right answer moves on by itself. The timer carries its step: it can never skip an exercise.
  const delay =
    phase === 'feedback' && exercise ? feedbackDelay(exercise, lesson.lastCorrect === true) : null;
  useEffect(() => {
    if (delay === null) return;
    const timer = setTimeout(() => goOn(step), delay);
    return () => clearTimeout(timer);
  }, [delay, step, goOn]);

  useEffect(() => {
    if (confirmExit) noRef.current?.focus();
  }, [confirmExit]);

  // Keys: Enter continues (or passes a presentation); 1–4 choose an option.
  useEffect(() => {
    // The embedded Place game handles its own keys.
    if (exercise?.kind === 'place') return;
    const onKey = (e: KeyboardEvent) => {
      if (confirmExit || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, select, textarea')) return;
      if (e.key === 'Enter') {
        if (target?.closest('button, a')) return;
        if (phase === 'feedback') goOn(step);
        else nextPresented();
        return;
      }
      if (exercise?.kind !== 'choice' || phase !== 'active') return;
      const option = exercise.options[Number(e.key) - 1];
      const picked = option ? choiceReply(exercise, option) : null;
      if (picked) submit([picked]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exercise, phase, step, confirmExit, goOn, nextPresented, submit]);

  const frame = useMemo(
    () => (exercise ? mapFrame(exercise, reply, presentIndex, all) : null),
    [exercise, reply, presentIndex, all],
  );
  // While an exercise has no map, the map keeps what it last showed (hidden), inert.
  const shown = frame ?? HIDDEN_FRAME;
  const activeKey = shown.activeIds.join();
  const activeIds = useMemo(() => new Set(activeKey ? activeKey.split(',') : []), [activeKey]);
  const focusKey = shown.focusIds.join();
  const focusRequest = useMemo(() => {
    const ids = focusKey ? focusKey.split(',') : [];
    if (ids.length === 0) return null;
    const revealing = !!reply && reply.outcome !== 0;
    const bounds =
      ids.length > 1
        ? boundsOf(ids, dataset, revealing)
        : revealing
          ? revealBounds(ids[0]!, dataset)
          : null;
    // Pure nonce: a new framing whenever the exercise, the presented country or the reveal changes.
    const nonce = step * 1000 + presentIndex * 2 + (reply && reply.outcome !== 0 ? 1 : 0) + 1;
    return bounds ? { id: ids[0]!, nonce, bounds } : { id: ids[0]!, nonce };
  }, [focusKey, dataset, step, presentIndex, reply]);
  const regional = useMemo<MarkerPolicy>(
    () => ({ maxVisibleSpan: LOCATE_MARKER_SPAN_KM / dataset.projection.kmPerUnit }),
    [dataset],
  );

  const onSelect = (id: string | null) => {
    if (settling()) return;
    if (!exercise || phase !== 'active') return;
    if (exercise.kind === 'present') {
      if (id === exercise.entities[presentIndex]) nextPresented();
      return;
    }
    if (exercise.kind !== 'tap') return;
    const tapped = tapReply(exercise, id, all);
    if (tapped) submit([tapped]);
    else if (id !== null && exercise.candidates) setNotice(true);
  };

  const { closed, planned } = lessonProgress(lesson);
  const requestExit = () =>
    lesson.answers.length + pending.length > 0 ? setConfirmExit(true) : onExit();

  const presented = exercise?.kind === 'present' ? exercise.entities[presentIndex]! : null;
  const capitalOf = (id: string) => optionLabel(`cap:${id}`, locale);
  const prompt = ((): string => {
    if (!exercise) return '';
    switch (exercise.kind) {
      case 'present':
        return m.meet(presentIndex + 1, exercise.entities.length);
      case 'tap':
        if (exercise.format === 'fm') return m.flagToMap;
        if (exercise.format === 'km')
          return m.capitalToMap(capitalPromptLabel(exercise.entity, locale));
        return m.tap(countryName(exercise.entity));
      case 'choice':
        switch (exercise.format.slice(0, 2)) {
          case 'fc':
            return t.choice.flagToCountry;
          case 'cf':
            return t.choice.countryToFlag(countryName(exercise.entity));
          case 'kc':
            return t.choice.capitalToCountry(capitalPromptLabel(exercise.entity, locale));
          case 'ck':
            return t.choice.countryToCapital(countryName(exercise.entity));
          default:
            return m.whichCountry;
        }
      case 'match':
        return exercise.format === 'mf' ? m.matchFlags : m.matchCapitals;
      case 'place':
        return m.place;
    }
  })();

  // The feedback sheet of a single answer (tap or choice); a match or a place block has none.
  const sheet =
    phase === 'feedback' && exercise
      ? feedbackOf(exercise, reply, lesson.requeue, {
          country: countryName,
          option: (id) => optionLabel(id, locale),
        })
      : null;
  /** Waiting for «Continuar» (a wrong answer, or a match with mistakes). */
  const waiting = phase === 'feedback' && delay === null;
  const mapChoice = exercise?.kind === 'choice' && frame !== null;

  // I3: after an answer in an option panel, the revealed or right option stays above the sheet.
  const answered = phase === 'feedback' && exercise?.kind === 'choice';
  useEffect(() => {
    if (!answered) return;
    rootRef.current
      ?.querySelector('.choice__option--revealed, .choice__option--correct')
      ?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }, [answered, step]);

  return (
    <div className="lesson" ref={rootRef}>
      <header className="lesson__bar">
        <button type="button" className="lesson__exit" aria-label={m.exit} onClick={requestExit}>
          <Icon name="close" size={20} strokeWidth={2.6} />
        </button>
        <div
          className="lesson__progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={planned}
          aria-valuenow={closed}
          aria-label={m.progress(closed, planned)}
        >
          <div
            className="lesson__progress-fill"
            style={{ width: `${(closed / planned) * 100}%` }}
          />
        </div>
        <span className="lesson__count" aria-hidden="true">
          {closed}/{planned}
        </span>
        {confirmExit && (
          <div className="lesson__confirm" role="alertdialog" aria-label={m.exit}>
            <span>{m.confirmExit}</span>
            <button type="button" className="button button--primary" onClick={onExit}>
              {t.game.yes}
            </button>
            <button
              ref={noRef}
              type="button"
              className="button"
              onClick={() => setConfirmExit(false)}
            >
              {t.game.no}
            </button>
          </div>
        )}
      </header>

      {exercise?.kind !== 'place' && (
        <div className="lesson__prompt" aria-live="polite">
          <div className="lesson__prompt-in" key={step}>
            {current?.retry && <span className="lesson__again">{m.again}</span>}
            <span className={presented ? 'lesson__ask' : 'lesson__question'}>{prompt}</span>
            {presented && (
              <div className="lesson__card">
                <strong className="lesson__name">{countryName(presented)}</strong>
                {exercise?.kind === 'present' && exercise.show === 'flag' && (
                  <span className="lesson__card-flag">
                    <FlagImage key={presented} countryId={presented} alt={t.choice.flagAlt} />
                  </span>
                )}
                {exercise?.kind === 'present' && exercise.show === 'capital' && (
                  <span className="lesson__capital">{m.capitalOf(capitalOf(presented))}</span>
                )}
                <button type="button" className="button button--primary" onClick={nextPresented}>
                  {m.next}
                </button>
              </div>
            )}
            {exercise?.kind === 'tap' && exercise.format === 'fm' && (
              <span className="lesson__prompt-flag">
                <FlagImage key={step} countryId={exercise.entity} alt={t.choice.flagAlt} />
              </span>
            )}
          </div>
        </div>
      )}

      <div className={mapChoice ? 'lesson__stage lesson__stage--options' : 'lesson__stage'}>
        <div className={frame ? 'lesson__map game__map' : 'lesson__map lesson__map--hidden'}>
          <MapView
            dataset={dataset}
            activeIds={activeIds}
            highlights={shown.highlights}
            showLabel={shown.showLabel}
            markers={shown.markersAlways ? 'always' : regional}
            focusRequest={focusRequest}
            frameInsets={frameInsets}
            nameOf={countryName}
            selectable={shown.selectable}
            onSelect={onSelect}
          />
        </div>

        {exercise?.kind === 'choice' && (
          <div className={mapChoice ? 'lesson__options' : 'lesson__panel choice__area'}>
            <div className={mapChoice ? 'lesson__options-body' : 'choice__body'}>
              <ChoiceQuestionView
                key={step}
                question={choiceQuestion(exercise)}
                stateOf={(optionId) => choiceOptionState(exercise, reply, optionId)}
                answered={phase !== 'active'}
                onChoose={(optionId) => {
                  if (settling()) return;
                  const picked = choiceReply(exercise, optionId);
                  if (picked) submit([picked]);
                }}
              />
            </div>
          </div>
        )}
        {exercise?.kind === 'match' && (
          <div className="lesson__panel choice__area">
            <MatchBoard
              key={step}
              exercise={exercise}
              seed={seed + step}
              locked={phase !== 'active'}
              onDone={submit}
            />
          </div>
        )}
        {exercise?.kind === 'place' && (
          <div className="lesson__panel lesson__panel--game">
            <PlaceBlock
              key={step}
              dataset={dataset}
              base={base}
              entities={exercise.entities}
              seed={seed + step}
              onDone={submit}
              onProgress={(replies) => setPartial({ step, replies })}
            />
          </div>
        )}

        {exercise?.kind !== 'place' && (
          <div className="lesson__feedback" role="status" aria-live="polite">
            {sheet ? (
              <LessonFeedback
                key={step}
                view={sheet}
                tapped={exercise?.kind === 'tap'}
                onContinue={() => goOn(step)}
              />
            ) : waiting ? (
              <div className="feedback feedback--plain">
                <button type="button" className="feedback__continue" onClick={() => goOn(step)}>
                  {t.game.continue}
                </button>
              </div>
            ) : (
              notice && <p className="lesson__notice">{m.notCandidate}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
