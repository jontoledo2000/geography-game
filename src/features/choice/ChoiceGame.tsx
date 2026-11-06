import { useEffect, useMemo, useReducer, useRef } from 'react';
import { answeredResults } from '../../core/learning/answers.ts';
import {
  CAPITALS_RULES,
  createCapitalsGame,
  createCapitalsGameFor,
} from '../../core/game/capitals.ts';
import type { ChoiceQuestion, ChoiceRules, Direction } from '../../core/game/choice.ts';
import { createFlagsGame, createFlagsGameFor, FLAGS_RULES } from '../../core/game/flags.ts';
import type { GameSet } from '../../core/game/gameSet.ts';
import type { SessionState } from '../../core/game/session.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { GameFeedback } from '../game/GameFeedback.tsx';
import { GameHud } from '../game/GameHud.tsx';
import { hasProgress } from '../game/progress.ts';
import {
  choiceAutoAdvanceDelay,
  choiceGameReducer,
  currentQuestion,
  initChoiceGame,
  optionState,
  showsNote,
} from './choiceGame.ts';
import { ChoiceOption } from './ChoiceOption.tsx';
import { capitalNote, capitalPromptLabel, feedbackText, flagSrc, optionLabel } from './display.ts';
import { FlagImage } from './FlagImage.tsx';
import './Choice.css';

export type ChoiceMode = 'flags' | 'capitals';

export const CHOICE_RULES: Readonly<Record<ChoiceMode, ChoiceRules>> = {
  flags: FLAGS_RULES,
  capitals: CAPITALS_RULES,
};

export interface ChoiceResult {
  readonly questions: readonly ChoiceQuestion[];
  readonly session: SessionState;
}

export interface ChoiceGameProps {
  readonly mode: ChoiceMode;
  readonly dataset: MapDataset;
  readonly set: GameSet;
  readonly seed: number;
  readonly direction: Direction;
  /** New key = new game: the parent remounts this screen, cancelling any pending timer. */
  readonly gameKey: number;
  /** Explicit, ordered questions (reviews); default: drawn from the set by seed. */
  readonly questions?: readonly string[];
  readonly onFinish: (result: ChoiceResult) => void;
  /** Called once per newly answered question (before Continue). */
  readonly onAnswer?: (result: ChoiceResult) => void;
  readonly onRestart: () => void;
  readonly onAbandon: () => void;
  /** false in guided sessions and reviews: the score and points are not shown. */
  readonly scored?: boolean;
}

/** Flags shown by a question (prompt or options), to preload the next question's. */
function flagsOf(q: ChoiceQuestion): readonly string[] {
  if (q.kind === 'flag-to-country') return [q.countryId];
  if (q.kind === 'country-to-flag') return q.options;
  return [];
}

export function ChoiceGame({
  mode,
  dataset,
  set,
  seed,
  direction,
  gameKey,
  questions,
  onFinish,
  onAnswer,
  onRestart,
  onAbandon,
  scored = true,
}: ChoiceGameProps) {
  const { t, locale } = useI18n();
  const rules = CHOICE_RULES[mode];
  const reducer = useMemo(() => choiceGameReducer(rules), [rules]);
  const [state, dispatch] = useReducer(reducer, null, () =>
    initChoiceGame(
      questions
        ? mode === 'flags'
          ? createFlagsGameFor(questions, set, dataset, flagsData, seed, direction)
          : createCapitalsGameFor(questions, set, dataset, capitalsData, seed, direction)
        : mode === 'flags'
          ? createFlagsGame(set, dataset, flagsData, seed, direction)
          : createCapitalsGame(set, dataset, capitalsData, seed, direction),
      gameKey,
    ),
  );
  const dialogOpen = useRef(false);
  const setDialogOpen = useMemo(
    () => (open: boolean) => {
      dialogOpen.current = open;
    },
    [],
  );

  const { session, feedback } = state;
  const { index, phase } = session;
  const total = session.questions.length;
  const question = currentQuestion(state);
  const answered = phase.kind === 'answered';

  // Auto-advance after a correct answer; `next` carries the index (never skips a question).
  const delay = choiceAutoAdvanceDelay(state, rules);
  useEffect(() => {
    if (delay === null) return;
    const timer = setTimeout(() => dispatch({ type: 'next', expectedIndex: index }), delay);
    return () => clearTimeout(timer);
  }, [delay, index]);

  // Keys 1–4 choose, Enter continues. Dialogs have priority; a focused button or field handles
  // its own Enter.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, select, textarea')) return;
      if (e.key === 'Enter' && target?.closest('button, a')) return;
      dispatch({ type: 'key', key: e.key, dialogOpen: dialogOpen.current });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Load only this question's flags; prefetch the next question's while this one is played.
  const nextQuestion = state.questions[index + 1];
  useEffect(() => {
    if (!nextQuestion) return;
    for (const id of flagsOf(nextQuestion)) {
      const img = new Image();
      img.src = flagSrc(id);
    }
  }, [nextQuestion]);

  useEffect(() => {
    if (phase.kind === 'finished') onFinish({ questions: state.questions, session });
  }, [phase.kind, session, state.questions, onFinish]);

  const reported = useRef(0);
  useEffect(() => {
    const answered = answeredResults(session).length;
    if (answered > reported.current) {
      reported.current = answered;
      onAnswer?.({ questions: state.questions, session });
    }
  }, [session, state.questions, onAnswer]);

  const name = (optionId: string) => optionLabel(optionId, locale);
  const prompt = (() => {
    switch (question.kind) {
      case 'flag-to-country':
        return t.choice.flagToCountry;
      case 'country-to-flag':
        return t.choice.countryToFlag(name(question.countryId));
      case 'capital-to-country':
        return t.choice.capitalToCountry(capitalPromptLabel(question.countryId, locale));
      case 'country-to-capital':
        return t.choice.countryToCapital(name(question.countryId));
    }
  })();

  const stripText = feedback ? feedbackText(feedback, question, locale, scored) : '';
  const note = showsNote(state) ? capitalNote(question.countryId, locale) : undefined;

  return (
    <div className="game choice">
      <GameHud
        progress={Math.min(index + 1, total)}
        total={total}
        attemptsLeft={rules.maxAttempts - session.wrongAnswers.length}
        maxAttempts={rules.maxAttempts}
        score={scored ? session.score : undefined}
        progressMade={hasProgress(session)}
        onRestart={onRestart}
        onAbandon={onAbandon}
        onDialogChange={setDialogOpen}
      >
        <span className="game__ask">{mode === 'flags' ? t.flags.title : t.capitals.title}</span>
        <strong className="choice__prompt">{prompt}</strong>
      </GameHud>

      <div className="game__map choice__area">
        <main className="choice__body">
          {question.kind === 'flag-to-country' && (
            <div className="choice__prompt-flag">
              {/* A new <img> per question: the previous flag never lingers while this one loads. */}
              <FlagImage
                key={question.countryId}
                countryId={question.countryId}
                alt={t.choice.flagAlt}
              />
            </div>
          )}
          <div
            className={
              question.kind === 'country-to-flag'
                ? 'choice__grid choice__grid--flags'
                : 'choice__grid'
            }
          >
            {question.options.map((optionId, i) => {
              const stateOf = optionState(state, optionId);
              return (
                <ChoiceOption
                  key={optionId}
                  position={i + 1}
                  state={stateOf}
                  disabled={answered || stateOf !== 'idle'}
                  content={
                    question.kind === 'country-to-flag'
                      ? { flag: optionId, label: t.choice.option(i + 1) }
                      : { text: name(optionId) }
                  }
                  onChoose={() => dispatch({ type: 'choose', optionId })}
                />
              );
            })}
          </div>
          <p className="choice__hint">{t.choice.keysHint}</p>
          {note && <p className="choice__note">{note}</p>}
        </main>
        <GameFeedback kind={feedback?.kind ?? null} text={stripText}>
          {feedback?.kind === 'revealed' && answered && (
            <button
              type="button"
              className="button button--primary"
              onClick={() => dispatch({ type: 'next', expectedIndex: index })}
            >
              {t.game.continue}
            </button>
          )}
        </GameFeedback>
      </div>
    </div>
  );
}
