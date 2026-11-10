import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { answeredResults } from '../../core/learning/answers.ts';
import { screenToMap, type Camera } from '../../core/camera/camera.ts';
import type { GameSet } from '../../core/game/gameSet.ts';
import { PLACE_RULES } from '../../core/game/place.ts';
import type { SessionState } from '../../core/game/session.ts';
import type { MarkerPolicy } from '../../core/geo/hitTest.ts';
import { bboxCentre, clampPieceOffset, piecePolygons } from '../../core/geo/piece.ts';
import { polygonsToSvgPath } from '../../core/geo/svgPath.ts';
import type { BBox, MapDataset, Point } from '../../core/geo/types.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type MapGrab, type MapHandle } from '../../map/MapView.tsx';
import { GameFeedback } from '../game/GameFeedback.tsx';
import { GameHud } from '../game/GameHud.tsx';
import { hasProgress } from '../game/progress.ts';
import { PieceLayer, type PieceLayerHandle } from './PieceLayer.tsx';
import { PieceThumbnail } from './PieceThumbnail.tsx';
import {
  canCheck,
  initPlaceGame,
  placeAutoAdvanceDelay,
  placeGameReducer,
  PIECE_HALO_PX,
  pieceHits,
  placeHighlights,
  spawnFrame,
  type PlaceQuestionLog,
} from './placeGame.ts';
import './Place.css';

/** Place never shows small-country markers: they would hint where the answer is. */
const NO_MARKERS: MarkerPolicy = { maxVisibleSpan: 0 };
/** In touch drags, a piece smaller than the halo is lifted above the finger. */
const LIFT_PX = 48;
/** A new piece larger than this share of the view's shorter side makes the camera zoom out. */
const MAX_SPAWN_SHARE = 0.6;
const SNAP_MS = 200;
const REVEAL_MS = 320;
/** Height of the bottom strip (Check button): auto-pan zones start above it. */
const STRIP_INSET_PX = 72;

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface PlaceResult {
  readonly session: SessionState;
  readonly log: readonly PlaceQuestionLog[];
}

export interface PlaceGameProps {
  readonly dataset: MapDataset;
  readonly set: GameSet;
  readonly seed: number;
  /** New key = new game: the parent remounts this screen, cancelling any pending timer. */
  readonly gameKey: number;
  /** Explicit, ordered questions (guided sessions, reviews); default: drawn from the set by seed. */
  readonly questions?: readonly string[];
  readonly onFinish: (result: PlaceResult) => void;
  /** Called once per newly answered question (before Continue). */
  readonly onAnswer?: (result: PlaceResult) => void;
  readonly onRestart: () => void;
  readonly onAbandon: () => void;
  /** false in guided sessions and reviews: the score and points are not shown. */
  readonly scored?: boolean;
  /** Inside a lesson: no restart/abandon menu and no score. */
  readonly embedded?: boolean;
}

export function PlaceGame({
  dataset,
  set,
  seed,
  gameKey,
  questions,
  onFinish,
  onAnswer,
  onRestart,
  onAbandon,
  scored: scoredProp = true,
  embedded = false,
}: PlaceGameProps) {
  const scored = scoredProp && !embedded;
  const { t, countryName } = useI18n();
  const reducer = useMemo(() => placeGameReducer(dataset, PLACE_RULES), [dataset]);
  const [state, dispatch] = useReducer(reducer, null, () =>
    initPlaceGame(set, dataset, seed, gameKey, PLACE_RULES, questions),
  );
  const stateRef = useRef(state);
  const mapRef = useRef<MapHandle>(null);
  const pieceRef = useRef<PieceLayerHandle>(null);
  const [reducedMotion] = useState(prefersReducedMotion);
  const [frame, setFrame] = useState<{ id: string; nonce: number; bounds: BBox } | null>(null);
  const frameCounter = useRef(0);

  const { session, piece, feedback } = state;
  const { index, phase } = session;
  const total = session.questions.length;
  const questionId = session.questions[Math.min(index, total - 1)]!;
  const coverage = useMemo<BBox>(() => [0, 0, dataset.width, dataset.height], [dataset]);
  const country = useMemo(
    () => dataset.countries.find((c) => c.id === piece.countryId)!,
    [dataset, piece],
  );
  const polygons = useMemo(() => piecePolygons(country, piece), [country, piece]);
  const d = useMemo(() => polygonsToSvgPath(polygons), [polygons]);
  const centre = useMemo(() => bboxCentre(piece.bbox), [piece]);
  const size = Math.max(piece.bbox[2] - piece.bbox[0], piece.bbox[3] - piece.bbox[1]);
  const activeIds = useMemo(() => new Set(set.countryIds), [set]);
  const highlights = useMemo(() => placeHighlights(state), [state]);

  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  // The piece's drawn position follows the state, except while MapView drives it (dragging).
  const lastFeedback = useRef(feedback);
  useLayoutEffect(() => {
    if (state.dragging) return;
    const k = mapRef.current?.getView()?.camera.k;
    if (k) pieceRef.current?.setScale(k);
    const snapped = feedback !== lastFeedback.current && state.offset?.[0] === 0;
    const ms = !snapped ? 0 : feedback?.kind === 'revealed' ? REVEAL_MS : SNAP_MS;
    pieceRef.current?.setOffset(state.offset, ms);
    if (feedback !== lastFeedback.current && feedback?.kind === 'wrong') pieceRef.current?.shake();
    lastFeedback.current = feedback;
  }, [state.offset, state.dragging, feedback]);

  // A revealed answer is framed by the piece's box (not the country with remote islands).
  useEffect(() => {
    if (!state.focus) return;
    frameCounter.current += 1;
    setFrame({ ...state.focus, nonce: frameCounter.current });
  }, [state.focus]);

  /** Puts the piece at the centre of the view (new question, or "bring the piece"). */
  const spawn = () => {
    const view = mapRef.current?.getView();
    if (!view) return false;
    const { camera, viewport } = view;
    const viewCentre = screenToMap(camera, [viewport.width / 2, viewport.height / 2]);
    dispatch({ type: 'spawn', viewCentre });
    const [cx, cy] = bboxCentre(piece.bbox);
    const offset = clampPieceOffset([viewCentre[0] - cx, viewCentre[1] - cy], piece, coverage);
    const [x0, y0, x1, y1] = piece.bbox;
    const placed: BBox = [x0 + offset[0], y0 + offset[1], x1 + offset[0], y1 + offset[1]];
    const bounds = spawnFrame(placed, viewport, camera.k, MAX_SPAWN_SHARE);
    if (bounds) {
      frameCounter.current += 1;
      setFrame({ id: piece.countryId, nonce: frameCounter.current, bounds });
    }
    return true;
  };

  // A new question puts its piece on the map as soon as the map has a camera.
  useEffect(() => {
    if (state.offset !== null || phase.kind !== 'asking') return;
    let raf = 0;
    const attempt = () => {
      if (!spawn()) raf = requestAnimationFrame(attempt);
    };
    attempt();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per question
  }, [piece, state.offset === null, phase.kind]);

  const grab = useMemo<MapGrab>(
    () => ({
      hits(mapPoint: Point, camera: Camera) {
        const s = stateRef.current;
        if (s.session.phase.kind !== 'asking' || !s.offset) return false;
        const local: Point = [mapPoint[0] - s.offset[0], mapPoint[1] - s.offset[1]];
        return pieceHits(local, polygons, centre, size, camera.k);
      },
      offset: () => stateRef.current.offset ?? [0, 0],
      liftPx: (pointerType: string, camera: Camera) =>
        pointerType !== 'mouse' && size * camera.k < PIECE_HALO_PX ? LIFT_PX : 0,
      clamp: (o: Point) => clampPieceOffset(o, piece, coverage),
      onDragStart: () => dispatch({ type: 'drag-start' }),
      onDrag: (o: Point) => pieceRef.current?.setOffset(o),
      onDragEnd: (o: Point) => dispatch({ type: 'drag-end', offset: o }),
      insets: { top: 0, right: 0, bottom: STRIP_INSET_PX, left: 0 },
    }),
    [polygons, centre, size, piece, coverage],
  );

  const check = () => dispatch({ type: 'check' });
  const next = () => dispatch({ type: 'next', expectedIndex: index });
  const nudge = (dx: number, dy: number) => {
    const s = stateRef.current;
    const delta = mapRef.current?.screenToMapDelta(dx, dy);
    if (!s.offset || !delta) return;
    dispatch({ type: 'nudge', offset: [s.offset[0] + delta[0], s.offset[1] + delta[1]] });
  };

  // Auto-advance after a correct answer; `next` carries the index (never skips a question).
  const delay = placeAutoAdvanceDelay(state, PLACE_RULES);
  useEffect(() => {
    if (delay === null) return;
    const timer = setTimeout(() => dispatch({ type: 'next', expectedIndex: index }), delay);
    return () => clearTimeout(timer);
  }, [delay, index]);

  // Any press or drag on the piece ends when an answer counts (check, reveal), the question
  // changes or the game ends: a finger left on the piece can never move an accepted piece or
  // the next one. (Restart and abandon remount the map, which drops it too.)
  const attemptsMade = session.wrongAnswers.length;
  useLayoutEffect(() => {
    mapRef.current?.cancelGrab();
  }, [phase.kind, index, attemptsMade]);

  // Enter: check while asking, continue after a reveal. Buttons and fields handle their own;
  // an open confirmation dialog has priority.
  const dialogOpen = useRef(false);
  const setDialogOpen = useMemo(
    () => (open: boolean) => {
      dialogOpen.current = open;
    },
    [],
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || dialogOpen.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, input, select, textarea, a')) return;
      if (stateRef.current.session.phase.kind === 'asking') dispatch({ type: 'check' });
      else dispatch({ type: 'next', expectedIndex: stateRef.current.session.index });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (phase.kind === 'finished') onFinish({ session, log: state.log });
  }, [phase.kind, session, state.log, onFinish]);

  const reported = useRef(0);
  useEffect(() => {
    const answered = answeredResults(session).length;
    if (answered > reported.current) {
      reported.current = answered;
      onAnswer?.({ session, log: state.log });
    }
  }, [session, state.log, onAnswer]);

  const pieceState = state.dragging
    ? 'dragging'
    : feedback?.kind === 'correct'
      ? 'correct'
      : feedback?.kind === 'revealed'
        ? 'revealed'
        : feedback?.kind === 'wrong' && !state.movedSinceCheck
          ? 'wrong'
          : 'idle';

  const feedbackText =
    feedback?.kind === 'correct'
      ? scored
        ? t.place.feedback.correct(feedback.points)
        : t.game.correctPlain
      : feedback?.kind === 'wrong'
        ? t.place.feedback.wrong(feedback.attemptsLeft)
        : feedback?.kind === 'revealed'
          ? t.place.feedback.revealed(countryName(feedback.id))
          : '';

  return (
    <div className="game place">
      <GameHud
        progress={Math.min(index + 1, total)}
        total={total}
        attemptsLeft={PLACE_RULES.maxAttempts - session.wrongAnswers.length}
        maxAttempts={PLACE_RULES.maxAttempts}
        score={scored ? session.score : undefined}
        progressMade={hasProgress(session)}
        onRestart={onRestart}
        onAbandon={onAbandon}
        onDialogChange={setDialogOpen}
        embedded={embedded}
      >
        <div className="place__question">
          <PieceThumbnail
            d={d}
            bbox={piece.bbox}
            label={t.place.bringPiece}
            description={t.place.pieceKeys}
            disabled={phase.kind !== 'asking'}
            onBring={() => spawn()}
            onMove={nudge}
            onCheck={check}
          />
          <div className="place__name">
            <span className="game__ask">{t.place.question}</span>
            <strong className="game__country">{countryName(questionId)}</strong>
          </div>
        </div>
      </GameHud>

      <div className="game__map">
        <MapView
          ref={mapRef}
          dataset={dataset}
          activeIds={activeIds}
          highlights={highlights}
          showLabel={false}
          markers={NO_MARKERS}
          focusRequest={frame}
          nameOf={countryName}
          onSelect={() => {}}
          land="coastline"
          selectable={false}
          grab={grab}
          onCameraChange={(c) => pieceRef.current?.setScale(c.k)}
          layer={
            <PieceLayer
              ref={pieceRef}
              d={d}
              centre={centre}
              size={size}
              state={pieceState}
              traces={state.attempts.map((a) => a.offset)}
              reducedMotion={reducedMotion}
            />
          }
        />
        <GameFeedback kind={feedback?.kind ?? null} text={feedbackText}>
          {phase.kind === 'asking' && (
            <button
              type="button"
              className="button button--primary place__check"
              disabled={!canCheck(state)}
              onClick={check}
            >
              {t.place.check}
            </button>
          )}
          {phase.kind === 'answered' && feedback?.kind === 'revealed' && (
            <button type="button" className="button button--primary" onClick={next}>
              {t.game.continue}
            </button>
          )}
        </GameFeedback>
      </div>
    </div>
  );
}
