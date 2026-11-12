import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { CAPITALS_RULES } from './core/game/capitals.ts';
import type { Direction } from './core/game/choice.ts';
import { FLAGS_RULES } from './core/game/flags.ts';
import { LOCATE_RULES } from './core/game/locate.ts';
import { PLACE_RULES, placeableIds } from './core/game/place.ts';
import type { SessionState } from './core/game/session.ts';
import type { MapDataset } from './core/geo/types.ts';
import {
  answersFromChoice,
  answersFromLocate,
  answersFromPlace,
  levelChanges,
} from './core/learning/answers.ts';
import { localDay } from './core/learning/day.ts';
import { groupGameSet } from './core/learning/groups.ts';
import { deriveItems, MASTERY_RULES } from './core/learning/mastery.ts';
import { practicePicks } from './core/learning/practice.ts';
import type {
  LessonAnswer,
  LessonMeta,
  ProgressDoc,
  SessionContext,
  SessionMeta,
  SessionOrigin,
} from './core/learning/progress.ts';
import { SKILLS, skillOfMode, skillPool, type Skill } from './core/learning/skills.ts';
import { answeredEntities, plannedAnswers, type Exercise } from './core/lesson/exercise.ts';
import { pathNodes, pathProgress, type PathNode } from './core/lesson/path.ts';
import { buildFix, buildNode, buildPractice, type BuildContext } from './core/lesson/templates.ts';
import { formatSeed, randomSeed } from './core/seed.ts';
import { capitalsData, flagsData } from './data/choiceData.ts';
import { EUROPE_GROUPS } from './data/didacticGroups.ts';
import { DEFAULT_GAME_SET, GAME_SETS } from './data/gameSets.ts';
import { EUROPE_PATH } from './data/paths.ts';
import { ChoiceGame, type ChoiceMode, type ChoiceResult } from './features/choice/ChoiceGame.tsx';
import { ChoiceResults } from './features/choice/ChoiceResults.tsx';
import { GameSetup } from './features/game/GameSetup.tsx';
import { readLaunchParams, type GameMode, type LaunchNotice } from './features/game/launch.ts';
import { Home } from './features/home/Home.tsx';
import { initialScreenKind } from './features/learning/copy.ts';
import { DataScreen } from './features/learning/DataScreen.tsx';
import { LearningLine } from './features/learning/LearningLine.tsx';
import { atlasSummary, type AtlasSummary } from './features/learning/levels.ts';
import { recordAnswers, sessionMeta } from './features/learning/recording.ts';
import { SaveNotice } from './features/learning/SaveNotice.tsx';
import { useProgress } from './features/learning/useProgress.ts';
import { Welcome } from './features/learning/Welcome.tsx';
import { LessonPlayer } from './features/lesson/LessonPlayer.tsx';
import { LocateGame } from './features/locate/LocateGame.tsx';
import { LocateResults } from './features/locate/LocateResults.tsx';
import { MapExplorer } from './features/map-explorer/MapExplorer.tsx';
import {
  contextOfNode,
  lessonMeta,
  lessonOutcome,
  practiceNodeId,
  type LessonContext,
  type LessonOutcome,
} from './features/path/flow.ts';
import { AchievementBanner } from './features/path/AchievementBanner.tsx';
import { PendingAchievements } from './features/path/PendingAchievements.tsx';
import {
  acknowledge,
  newAchievements,
  seenOf,
  type Achievement,
} from './features/path/achievements.ts';
import { celebrationOf, type Celebration } from './features/path/celebration.ts';
import { LessonEnd, type EndAction } from './features/path/LessonEnd.tsx';
import { PathScreen } from './features/path/PathScreen.tsx';
import { SkillChips } from './features/path/SkillChips.tsx';
import { UnitCelebration } from './features/path/UnitCelebration.tsx';
import {
  allLevelChanges,
  endLevels,
  skillCounts,
  stamps,
  topConfusion,
} from './features/path/pathView.ts';
import { PlaceGame, type PlaceResult } from './features/place/PlaceGame.tsx';
import { PlaceResults } from './features/place/PlaceResults.tsx';
import { PracticeScreen } from './features/practice/PracticeScreen.tsx';
import { Profile } from './features/profile/Profile.tsx';
import { ScreenBoundary } from './features/shell/ScreenBoundary.tsx';
import { ScreenView } from './features/shell/ScreenView.tsx';
import { TabBar, type Tab } from './features/shell/TabBar.tsx';
import { I18nProvider, useI18n } from './i18n/I18nProvider.tsx';
import { browserSeenStore } from './platform/passportSeen.ts';
import { browserSound, type SoundKind } from './platform/sound.ts';

export type Screen =
  | { readonly name: 'welcome' }
  | { readonly name: 'learn' }
  | { readonly name: 'arcade' }
  | { readonly name: 'profile' }
  | { readonly name: 'explorer' }
  | { readonly name: 'data' }
  | { readonly name: 'practice'; readonly skill: Skill }
  | {
      readonly name: 'lesson';
      /** The path node (null for a skill practice). */
      readonly node: PathNode | null;
      readonly skill: Skill | null;
      readonly exercises: readonly Exercise[];
      readonly meta: LessonMeta;
      readonly seed: number;
    }
  | {
      readonly name: 'lesson-end';
      readonly node: PathNode | null;
      readonly skill: Skill | null;
      readonly meta: LessonMeta;
      readonly answers: readonly LessonAnswer[];
      readonly entities: readonly string[];
      readonly outcome: LessonOutcome;
      /** What the session achieved, fixed when it ended (a later day change never redoes it). */
      readonly celebration: Celebration | null;
      /** Achievements for the short banner, when there is no celebration (practice, failure). */
      readonly achievements: readonly Achievement[];
    }
  | {
      /** End of a shape practice (a classic Place game without score). */
      readonly name: 'practice-end';
      readonly meta: SessionMeta;
      readonly entities: readonly string[];
      readonly achievements: readonly Achievement[];
    }
  | {
      readonly name: 'setup';
      readonly mode: GameMode;
      readonly setId: string;
      readonly seed: number | null;
      /** Flags and Capitals only. */
      readonly direction: Direction;
      readonly notices: readonly LaunchNotice[];
      readonly origin: SessionOrigin;
    }
  | {
      readonly name: 'game';
      readonly mode: GameMode;
      readonly setId: string;
      readonly seed: number;
      readonly direction: Direction;
      readonly gameKey: number;
      /** Progress-log metadata of this game, created when it starts. */
      readonly meta: SessionMeta;
      /** Explicit, ordered questions (skill practices). */
      readonly questions?: readonly string[];
    }
  | {
      readonly name: 'locate-results';
      readonly setId: string;
      readonly session: SessionState;
      readonly meta: SessionMeta;
      readonly achievements: readonly Achievement[];
    }
  | {
      readonly name: 'place-results';
      readonly setId: string;
      readonly result: PlaceResult;
      readonly meta: SessionMeta;
      readonly achievements: readonly Achievement[];
    }
  | {
      readonly name: 'choice-results';
      readonly mode: ChoiceMode;
      readonly setId: string;
      readonly direction: Direction;
      readonly result: ChoiceResult;
      readonly meta: SessionMeta;
      readonly achievements: readonly Achievement[];
    };

export function App() {
  return (
    <I18nProvider locale="es">
      <ScreenBoundary resetKey={null} onHome={null} onData={null} saving={null}>
        <Screens />
      </ScreenBoundary>
    </I18nProvider>
  );
}

const randomUint32 = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const newSeed = () => randomSeed(randomUint32);
const RULES_VERSION: Record<GameMode, number> = {
  locate: LOCATE_RULES.version,
  place: PLACE_RULES.version,
  flags: FLAGS_RULES.version,
  capitals: CAPITALS_RULES.version,
};
const SKILL_DATA = { flags: flagsData, capitals: capitalsData };
const NODES = pathNodes(EUROPE_PATH);
const MODE_OF_SKILL: Readonly<Record<Skill, GameMode>> = {
  location: 'locate',
  flag: 'flags',
  capital: 'capitals',
  shape: 'place',
};

interface StartOptions {
  readonly origin: SessionOrigin;
  readonly context?: SessionContext;
  readonly questions?: readonly string[];
}

/** GameSets by id, didactic groups (`group:<id>`) included (old shared links). */
function gameSetById(id: string) {
  if (id.startsWith('group:')) {
    const group = EUROPE_GROUPS.groups.find((g) => g.id === id.slice('group:'.length));
    if (group) return groupGameSet(group, DEFAULT_GAME_SET);
  }
  return GAME_SETS.find((s) => s.id === id) ?? DEFAULT_GAME_SET;
}

const DIRECTIONS: readonly Direction[] = ['mix', 'to-country', 'from-country'];

const today = () => {
  const now = new Date();
  return localDay(now.getTime(), now.getTimezoneOffset());
};

/** The progress without one session: the "before" of that session's end screen. */
const without = (doc: ProgressDoc, sessionId: string): ProgressDoc => ({
  ...doc,
  sessions: doc.sessions.filter((s) => s.i !== sessionId),
});

/** Screen at start-up: a shared game link opens its setup; no progress → welcome; else Aprender. */
function initialScreen(sessions: number): Screen {
  const launch = readLaunchParams(location.search);
  const kind = initialScreenKind(launch.mode !== null, sessions);
  if (kind === 'link' && launch.mode) {
    return {
      name: 'setup',
      mode: launch.mode,
      setId: launch.setId,
      seed: launch.seed,
      direction: launch.direction,
      notices: launch.notices,
      origin: 'link',
    };
  }
  return kind === 'welcome' ? { name: 'welcome' } : { name: 'learn' };
}

const TAB_OF: Partial<Record<Screen['name'], Tab>> = {
  // A new user can reach Arcade and the profile without starting a lesson.
  welcome: 'learn',
  learn: 'learn',
  practice: 'learn',
  arcade: 'arcade',
  profile: 'profile',
  data: 'profile',
};

/** The dataset is a separate JS chunk (≈ 516 KB gzip) so the shell renders before it arrives. */
function Screens() {
  const { t } = useI18n();
  const [dataset, setDataset] = useState<MapDataset | null>(null);
  const [failed, setFailed] = useState(false);
  const learning = useProgress();
  const { record, progress } = learning;
  const [screen, setScreen] = useState<Screen>(() => initialScreen(progress.sessions.length));
  const [sound] = useState(browserSound);
  const [muted, setMuted] = useState(() => sound.muted());

  useEffect(() => {
    let cancelled = false;
    import('./data/europe.ts')
      .then((m) => !cancelled && setDataset(m.europe))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // Today's local day: refreshed when the tab becomes visible or focused again and every minute,
  // so a tab left open overnight (or a resumed app) counts answers for the right day.
  const [day, setDay] = useState(today);
  useEffect(() => {
    const refresh = () => setDay(today());
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    const timer = setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      clearInterval(timer);
    };
  }, []);

  const items = useMemo(() => deriveItems(progress, MASTERY_RULES, day), [progress, day]);
  /** Items as they were before one session (the "before" of its end screen). */
  const itemsWithout = (sessionId: string) =>
    deriveItems(without(progress, sessionId), MASTERY_RULES, day);
  const pools = useMemo(() => {
    if (!dataset) return null;
    const out = {} as Record<Skill, readonly string[]>;
    for (const skill of SKILLS)
      out[skill] = skillPool(skill, DEFAULT_GAME_SET, dataset, SKILL_DATA);
    return out;
  }, [dataset]);
  const summaries = useMemo(() => {
    if (!pools) return null;
    const out = {} as Record<Skill, AtlasSummary>;
    for (const skill of SKILLS) out[skill] = atlasSummary(items, pools[skill], skill, day);
    return out;
  }, [items, pools, day]);
  const path = useMemo(
    () => (pools ? pathProgress(EUROPE_PATH, EUROPE_GROUPS, progress, items, pools) : null),
    [progress, items, pools],
  );

  // What this browser already celebrated of the passport. A browser without a record starts from
  // what its passport shows now, so nothing earned before is celebrated late.
  const seenStore = useMemo(() => browserSeenStore(), []);
  const seen = useSyncExternalStore(seenStore.subscribe, seenStore.get);
  useEffect(() => {
    if (seen === null && path) seenStore.set(seenOf(stamps(EUROPE_PATH, path)));
  }, [seen, path, seenStore]);
  /** Achievements still to celebrate (e.g. the app was closed before its end screen). */
  const pending = useMemo(
    () => (seen && path ? newAchievements(seen, stamps(EUROPE_PATH, path)) : []),
    [seen, path],
  );
  const acknowledgeAll = useCallback(
    (list: readonly Achievement[]) => {
      const current = seenStore.get();
      if (current && list.length > 0) seenStore.set(acknowledge(current, list));
    },
    [seenStore],
  );
  const clearBanner = useCallback(
    () => setScreen((s) => ('achievements' in s ? ({ ...s, achievements: [] } as Screen) : s)),
    [],
  );

  const gameCounter = useRef(0);
  const goLearn = useCallback(
    () => setScreen(progress.sessions.length === 0 ? { name: 'welcome' } : { name: 'learn' }),
    [progress.sessions.length],
  );
  const goArcade = useCallback(() => setScreen({ name: 'arcade' }), []);
  const play = useCallback(
    (kind: SoundKind, options?: { readonly immediate?: boolean }) => {
      if (!muted) sound.play(kind, options);
    },
    [muted, sound],
  );

  // Called from event handlers only: each call is a new game session with a new random id.
  const startGame = useCallback(
    (mode: GameMode, setId: string, seed: number, direction: Direction, options: StartOptions) => {
      gameCounter.current += 1;
      const meta = sessionMeta(
        {
          t: Date.now(),
          z: new Date().getTimezoneOffset(),
          m: mode,
          g: setId,
          s: formatSeed(seed),
          v: RULES_VERSION[mode],
          x: options.context ?? 'free',
          o: options.origin,
        },
        randomUint32,
      );
      setScreen({
        name: 'game',
        mode,
        setId,
        seed,
        direction,
        gameKey: gameCounter.current,
        meta,
        questions: options.questions,
      });
    },
    [],
  );
  const setup = (mode: GameMode) =>
    setScreen({
      name: 'setup',
      mode,
      setId: readLaunchParams('').setId,
      seed: null,
      direction: 'mix',
      notices: [],
      origin: 'play',
    });

  const notice = <SaveNotice flags={learning} />;
  /** Progress is being stored (no failure, no refused answer): only then may a screen speak of tomorrow. */
  const saving =
    !learning.clockWrong &&
    !learning.refused &&
    ['ok', 'fresh', 'saved', 'invalid'].includes(learning.status);
  /** Learning line + save notices under the results of a free game. */
  const resultsExtra = (meta: SessionMeta, entities: readonly string[]): ReactNode => (
    <>
      <LearningLine
        changes={levelChanges(itemsWithout(meta.i), items, entities, skillOfMode(meta.m))}
      />
      {notice}
    </>
  );

  const crashActions = { onHome: goLearn, onData: () => setScreen({ name: 'data' }), saving };
  const shell = (content: ReactNode) => {
    const tab = TAB_OF[screen.name];
    if (!tab) return content;
    return (
      <div className="shell">
        <div className="shell__content">
          {/* Inside the tabs: after an error the tab bar stays, so the rest of the app is reachable. */}
          <ScreenBoundary resetKey={screen} {...crashActions}>
            {content}
          </ScreenBoundary>
        </div>
        <TabBar
          current={tab}
          onChange={(next) =>
            next === 'learn'
              ? goLearn()
              : setScreen(next === 'arcade' ? { name: 'arcade' } : { name: 'profile' })
          }
        />
      </div>
    );
  };

  /** The current screen. Its render errors (and its effects') are caught by ScreenBoundary. */
  const view = (): ReactNode => {
    if (screen.name === 'arcade') {
      return shell(
        <Home
          notice={notice}
          onExplore={() => setScreen({ name: 'explorer' })}
          onLocate={() => setup('locate')}
          onPlace={() => setup('place')}
          onFlags={() => setup('flags')}
          onCapitals={() => setup('capitals')}
        />,
      );
    }
    if (!dataset || !pools || !summaries || !path) {
      return (
        <main className="app-status" aria-busy={!failed}>
          {failed ? t.app.loadFailed : t.app.loading}
        </main>
      );
    }

    const buildContext = (seed: number): BuildContext => ({
      path: EUROPE_PATH,
      groups: EUROPE_GROUPS,
      base: gameSetById(EUROPE_PATH.setId),
      data: { dataset, flags: flagsData, capitals: capitalsData },
      pools,
      items,
      day,
      seed,
    });
    /**
     * What a finished session achieved, computed once on the progress including its answers, and
     * recognised at once: the end screen keeps it, so it is shown once and never recomputed.
     */
    const achievedBy = (doc: ProgressDoc) => {
      const itemsAfter = deriveItems(doc, MASTERY_RULES, day);
      const pathAfter = pathProgress(EUROPE_PATH, EUROPE_GROUPS, doc, itemsAfter, pools);
      const current = seenStore.get();
      const achievements = current ? newAchievements(current, stamps(EUROPE_PATH, pathAfter)) : [];
      acknowledgeAll(achievements);
      return { achievements, itemsAfter };
    };
    /** A screen with the short banner of `achievements` over it, when there are any. */
    const withBanner = (
      achievements: readonly Achievement[],
      content: ReactNode,
      onClose: () => void = clearBanner,
    ) => (
      <>
        {content}
        {achievements.length > 0 && (
          <AchievementBanner
            achievements={achievements}
            onPassport={() => {
              onClose();
              setScreen({ name: 'profile' });
            }}
            onClose={onClose}
            onSound={play}
          />
        )}
      </>
    );
    /** Starts a path node, a practice of a challenge's failures, or a skill practice. */
    const startLesson = (
      node: PathNode | null,
      origin: 'path' | 'welcome' | 'skill',
      options: {
        readonly context?: LessonContext;
        readonly skill?: Skill;
        readonly failed?: readonly { readonly entity: string; readonly skill: Skill }[];
      } = {},
    ) => {
      const seed = newSeed();
      const ctx = buildContext(seed);
      const context = options.context ?? (node ? contextOfNode(node) : 'practice');
      let exercises: readonly Exercise[] = [];
      let nodeId = node?.id ?? '';
      if (context === 'fix' && node) exercises = buildFix(options.failed ?? [], node, ctx);
      else if (context === 'practice' && options.skill && options.skill !== 'shape') {
        const learningCtx = { doc: progress, items, day, pools, groups: EUROPE_GROUPS };
        exercises = buildPractice(options.skill, practicePicks(learningCtx, options.skill), ctx);
        nodeId = practiceNodeId(options.skill);
      } else if (node) exercises = buildNode(node, ctx);
      const planned = plannedAnswers(exercises);
      // Nothing to ask (e.g. every country of a fix was a shape): stay where we are.
      if (planned === 0) return;
      const now = new Date();
      const meta = lessonMeta(
        {
          nodeId,
          context,
          origin,
          seed,
          planned,
          now: now.getTime(),
          offset: now.getTimezoneOffset(),
        },
        randomUint32,
      );
      setScreen({ name: 'lesson', node, skill: options.skill ?? null, exercises, meta, seed });
    };
    const startPractice = (skill: Skill) => {
      if (skill !== 'shape') return startLesson(null, 'skill', { context: 'practice', skill });
      const picks = practicePicks(
        { doc: progress, items, day, pools, groups: EUROPE_GROUPS },
        skill,
      );
      const questions = [...picks.review, ...picks.fresh];
      if (questions.length === 0) return;
      startGame('place', EUROPE_PATH.setId, newSeed(), 'mix', {
        origin: 'skill',
        context: 'practice',
        questions,
      });
    };
    const counts = {} as Record<Skill, ReturnType<typeof skillCounts>>;
    for (const skill of SKILLS) counts[skill] = skillCounts(summaries[skill]);
    const openSkill = (skill: Skill) => setScreen({ name: 'practice', skill });

    if (screen.name === 'welcome') {
      const first = NODES[0]!;
      const exam = NODES.find((n) => n.kind === 'exam')!;
      return shell(
        <Welcome
          onStart={() => startLesson(first, 'welcome')}
          onExpert={() => startLesson(exam, 'welcome')}
          onRestore={() => setScreen({ name: 'data' })}
          notice={notice}
          skills={<SkillChips counts={counts} onOpen={openSkill} />}
        />,
      );
    }
    if (screen.name === 'learn') {
      // Achievements never shown (the app was closed or the game left before its end screen).
      return (
        <>
          {shell(
            <PathScreen
              path={EUROPE_PATH}
              groups={EUROPE_GROUPS}
              progress={path}
              counts={counts}
              notice={notice}
              onStart={(node) => startLesson(node, 'path')}
              onSkill={openSkill}
            />,
          )}
          <PendingAchievements
            pending={pending}
            onShown={acknowledgeAll}
            onPassport={() => setScreen({ name: 'profile' })}
            onSound={play}
          />
        </>
      );
    }
    if (screen.name === 'practice') {
      const { skill } = screen;
      return shell(
        <PracticeScreen
          dataset={dataset}
          skill={skill}
          summary={summaries[skill]}
          onPractice={() => startPractice(skill)}
          onArcade={() => setup(MODE_OF_SKILL[skill])}
          onBack={goLearn}
        />,
      );
    }
    if (screen.name === 'profile') {
      return shell(
        <Profile
          dataset={dataset}
          stamps={stamps(EUROPE_PATH, path)}
          sections={EUROPE_PATH.sections}
          summaries={summaries}
          muted={muted}
          notice={notice}
          onMuted={(m) => {
            sound.setMuted(m);
            setMuted(m);
          }}
          onData={() => setScreen({ name: 'data' })}
          onExplore={() => setScreen({ name: 'explorer' })}
        />,
      );
    }
    if (screen.name === 'data') {
      return shell(
        <DataScreen
          progress={progress}
          notice={notice}
          onImport={(doc) => {
            const result = learning.importDoc(doc);
            // What the import brings was recognised where it was earned: a new starting point.
            seenStore.rebase();
            return result;
          }}
          day={day}
          onBack={() =>
            progress.sessions.length === 0 ? goLearn() : setScreen({ name: 'profile' })
          }
        />,
      );
    }
    if (screen.name === 'explorer') {
      return (
        <MapExplorer
          dataset={dataset}
          atlas={summaries.location}
          onBack={() => setScreen({ name: 'profile' })}
        />
      );
    }
    if (screen.name === 'lesson') {
      const { node, skill, exercises, meta, seed } = screen;
      const back = () => (skill ? setScreen({ name: 'practice', skill }) : goLearn());
      return (
        <LessonPlayer
          key={meta.i}
          dataset={dataset}
          base={gameSetById(EUROPE_PATH.setId)}
          exercises={exercises}
          requeue={meta.x !== 'challenge'}
          seed={seed}
          onAnswer={(answers) => record(meta, answers)}
          onFinish={(answers) => {
            record(meta, answers);
            const outcome = lessonOutcome(node, meta.x as LessonContext, answers, meta.q);
            const doc = recordAnswers(progress, meta, answers).doc;
            const { achievements, itemsAfter } = achievedBy(doc);
            // A session of the path gets the full celebration; a practice, the short banner.
            const celebration =
              meta.x === 'practice'
                ? null
                : celebrationOf({
                    outcome,
                    achievements,
                    path: EUROPE_PATH,
                    groups: EUROPE_GROUPS,
                    doc,
                    items: itemsAfter,
                    pools,
                  });
            const short = celebration ? [] : achievements;
            // A celebration or a banner plays its own sound when it appears.
            if (!celebration && short.length === 0)
              play(outcome.kind === 'failed' ? 'wrong' : 'done');
            const entities = [...new Set(exercises.flatMap(answeredEntities))];
            setScreen({
              name: 'lesson-end',
              node,
              skill,
              meta,
              answers,
              entities,
              outcome,
              celebration,
              achievements: short,
            });
          }}
          onExit={back}
          onSound={(kind) => play(kind)}
        />
      );
    }
    if (screen.name === 'lesson-end') {
      const { node, skill, meta, answers, entities, outcome, celebration } = screen;
      const e = t.routes.end;
      const toPath: EndAction = { label: e.toPath, onClick: goLearn };
      const next = path.next;
      const onwards: EndAction = next
        ? { label: e.next, primary: true, onClick: () => startLesson(next, 'path') }
        : { ...toPath, primary: true };
      const asked = [...new Set(answers.map((a) => a[0]))];
      const levels = endLevels(summaries, entities, skill);

      const unitName = (id: string) => t.learning.groups[id] ?? id;
      const sectionName = (id: string) => t.routes.path.sections[id] ?? id;
      const perfect = answers.length > 0 && answers.every((a) => a[1] === 0);
      const before = itemsWithout(meta.i);
      const changes = allLevelChanges(before, items, asked);
      if (celebration) {
        const m = t.routes.celebration;
        const section = EUROPE_PATH.sections[celebration.section - 1];
        const page = stamps(EUROPE_PATH, path).filter(
          (s) => s.id === section?.id || !!section?.unitIds.includes(s.id),
        );
        // After a pass the way on is the next stage; a gold reached elsewhere keeps its way on.
        const primary =
          outcome.kind === 'passed' && next
            ? {
                label: next.unitId ? m.next : m.exam,
                detail: next.unitId ? unitName(next.unitId) : undefined,
                onClick: () => startLesson(next, 'path'),
              }
            : outcome.kind === 'passed' || !next
              ? { label: e.toPath, onClick: goLearn, toPath: true }
              : skill
                ? { label: t.routes.practice.practise, onClick: () => startPractice(skill) }
                : { label: e.next, onClick: () => startLesson(next, 'path') };
        return (
          <UnitCelebration
            celebration={celebration}
            page={page}
            primary={primary}
            onPath={'toPath' in primary ? null : goLearn}
            onPassport={() => setScreen({ name: 'profile' })}
            notice={notice}
            onSound={play}
          />
        );
      }
      if (outcome.kind === 'passed') {
        const title = outcome.unitId
          ? e.unitTitle(unitName(outcome.unitId))
          : e.sectionTitle(sectionName(outcome.sectionId));
        return withBanner(
          screen.achievements,
          <LessonEnd
            dataset={dataset}
            title={title}
            stamp={e.stamp(
              outcome.unitId ? unitName(outcome.unitId) : sectionName(outcome.sectionId),
            )}
            levels={levels}
            changes={changes}
            confusion={topConfusion(answers)}
            saving={saving}
            notice={notice}
            actions={next ? [onwards, toPath] : [onwards]}
          />,
        );
      }
      if (outcome.kind === 'failed' && node) {
        const { result } = outcome;
        const actions: EndAction[] = [];
        // A unit challenge offers to practise what failed; the exam goes back to the path (DT §6.5).
        if (node.kind === 'challenge' && result.failed.some((f) => f.skill !== 'shape')) {
          actions.push({
            label: e.fix,
            primary: true,
            onClick: () => startLesson(node, 'path', { context: 'fix', failed: result.failed }),
          });
        }
        actions.push({ label: e.retry, onClick: () => startLesson(node, 'path') }, toPath);
        return withBanner(
          screen.achievements,
          <LessonEnd
            dataset={dataset}
            title={e.failedTitle}
            levels={levels}
            changes={changes}
            score={e.score(result.firstTry, result.total, result.needed)}
            failed={result.failed}
            saving={saving}
            notice={notice}
            actions={actions}
          />,
        );
      }
      const title = meta.x === 'fix' ? e.fixTitle : perfect ? e.perfect : e.lessonTitle;
      const actions: EndAction[] = skill
        ? [
            {
              label: t.routes.practice.practise,
              primary: true,
              onClick: () => startPractice(skill),
            },
            toPath,
          ]
        : meta.x === 'fix' && node
          ? [{ label: e.retry, primary: true, onClick: () => startLesson(node, 'path') }, toPath]
          : next
            ? [onwards, toPath]
            : [onwards];
      return withBanner(
        screen.achievements,
        <LessonEnd
          dataset={dataset}
          title={title}
          levels={levels}
          changes={changes}
          saving={saving}
          notice={notice}
          actions={actions}
        />,
      );
    }
    if (screen.name === 'practice-end') {
      const { meta, entities } = screen;
      return withBanner(
        screen.achievements,
        <LessonEnd
          dataset={dataset}
          title={t.routes.end.lessonTitle}
          levels={endLevels(summaries, entities, 'shape')}
          changes={levelChanges(itemsWithout(meta.i), items, entities, 'shape')}
          saving={saving}
          notice={notice}
          actions={[
            {
              label: t.routes.practice.practise,
              primary: true,
              onClick: () => startPractice('shape'),
            },
            { label: t.routes.end.toPath, onClick: goLearn },
          ]}
        />,
      );
    }
    if (screen.name === 'setup') {
      const { mode, direction } = screen;
      const isChoice = mode === 'flags' || mode === 'capitals';
      const texts = {
        locate: { title: t.locate.title, rules: [t.locate.rules, t.locate.smallCountries] },
        place: { title: t.place.title, rules: [t.place.rules, t.place.howTo] },
        flags: { title: t.flags.title, rules: [t.flags.rules] },
        capitals: { title: t.capitals.title, rules: [t.capitals.rules] },
      }[mode];
      return (
        <GameSetup
          title={texts.title}
          ruleTexts={texts.rules}
          setId={screen.setId}
          seed={screen.seed}
          notices={screen.notices}
          countOf={
            mode === 'place' ? (id) => placeableIds(gameSetById(id), dataset).length : undefined
          }
          onStart={(setId, seed) =>
            startGame(mode, setId, seed ?? newSeed(), direction, { origin: screen.origin })
          }
          onBack={screen.origin === 'link' ? goLearn : goArcade}
        >
          {isChoice && (
            <label className="game-setup__field">
              <span>{t.choice.directionLabel}</span>
              <select
                value={direction}
                onChange={(e) =>
                  setScreen({
                    ...screen,
                    direction: DIRECTIONS.find((d) => d === e.target.value) ?? 'mix',
                  })
                }
              >
                {DIRECTIONS.map((d) => (
                  <option key={d} value={d}>
                    {(mode === 'flags' ? t.flags : t.capitals).directions[d]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </GameSetup>
      );
    }
    if (screen.name === 'game') {
      const { mode, setId, seed, direction, gameKey, meta, questions } = screen;
      const practice = meta.x === 'practice';
      const common = {
        key: gameKey,
        dataset,
        set: gameSetById(setId),
        seed,
        gameKey,
        questions,
        // Learning sessions show no score; every other game (free, shared links) does.
        scored: meta.x !== 'guided' && meta.x !== 'review' && !practice,
        onRestart: () =>
          startGame(mode, setId, questions ? seed : newSeed(), direction, {
            origin: meta.o,
            context: meta.x,
            questions,
          }),
        onAbandon: practice ? () => setScreen({ name: 'practice', skill: 'shape' }) : goArcade,
      };
      if (mode === 'flags' || mode === 'capitals') {
        return (
          <ChoiceGame
            {...common}
            mode={mode}
            direction={direction}
            onFinish={(result) => {
              const doc = recordAnswers(
                progress,
                meta,
                answersFromChoice(result.questions, result.session),
              ).doc;
              const { achievements } = achievedBy(doc);
              setScreen({
                name: 'choice-results',
                mode,
                setId,
                direction,
                result,
                meta,
                achievements,
              });
            }}
            onAnswer={(r) => record(meta, answersFromChoice(r.questions, r.session))}
          />
        );
      }
      return mode === 'locate' ? (
        <LocateGame
          {...common}
          onFinish={(session) => {
            const doc = recordAnswers(progress, meta, answersFromLocate(session)).doc;
            const { achievements } = achievedBy(doc);
            setScreen({ name: 'locate-results', setId, session, meta, achievements });
          }}
          onAnswer={(session) => record(meta, answersFromLocate(session))}
        />
      ) : (
        <PlaceGame
          {...common}
          onFinish={(result) => {
            const doc = recordAnswers(progress, meta, answersFromPlace(result.session)).doc;
            const { achievements } = achievedBy(doc);
            if (!practice)
              return setScreen({ name: 'place-results', setId, result, meta, achievements });
            if (achievements.length === 0) play('done');
            setScreen({
              name: 'practice-end',
              meta,
              entities: result.session.questions,
              achievements,
            });
          }}
          onAnswer={(r) => record(meta, answersFromPlace(r.session))}
        />
      );
    }
    if (screen.name === 'choice-results') {
      const { mode, setId, direction, result, meta } = screen;
      return withBanner(
        screen.achievements,
        <ChoiceResults
          mode={mode}
          dataset={dataset}
          set={gameSetById(setId)}
          direction={direction}
          result={result}
          extra={resultsExtra(meta, result.session.questions)}
          onPlayAgain={() => startGame(mode, setId, newSeed(), direction, { origin: 'play' })}
          onReplay={() =>
            startGame(mode, setId, result.session.seed, direction, { origin: 'play' })
          }
          onHome={goArcade}
        />,
      );
    }
    if (screen.name === 'place-results') {
      return withBanner(
        screen.achievements,
        <PlaceResults
          dataset={dataset}
          set={gameSetById(screen.setId)}
          result={screen.result}
          extra={resultsExtra(screen.meta, screen.result.session.questions)}
          onPlayAgain={() => startGame('place', screen.setId, newSeed(), 'mix', { origin: 'play' })}
          onReplay={() =>
            startGame('place', screen.setId, screen.result.session.seed, 'mix', { origin: 'play' })
          }
          onHome={goArcade}
        />,
      );
    }
    return withBanner(
      screen.achievements,
      <LocateResults
        dataset={dataset}
        set={gameSetById(screen.setId)}
        session={screen.session}
        extra={resultsExtra(screen.meta, screen.session.questions)}
        onPlayAgain={() => startGame('locate', screen.setId, newSeed(), 'mix', { origin: 'play' })}
        onReplay={() =>
          startGame('locate', screen.setId, screen.session.seed, 'mix', { origin: 'play' })
        }
        onHome={goArcade}
      />,
    );
  };

  // view() runs inside the boundary (ScreenView), so errors in computing a screen are caught too.
  return (
    <ScreenBoundary resetKey={screen} {...crashActions}>
      <ScreenView render={view} />
    </ScreenBoundary>
  );
}
