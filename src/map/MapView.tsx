import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  clampCamera,
  fitBounds,
  interpolateCamera,
  limitsFor,
  mapToScreen,
  panBy,
  resizeCamera,
  zoomAt,
  type Camera,
  type Viewport,
} from '../core/camera/camera.ts';
import { DEFAULT_HIT_OPTIONS, hitTest, needsMarker, zoomToFocus } from '../core/geo/hitTest.ts';
import { polygonsToSvgPath } from '../core/geo/svgPath.ts';
import type { BBox, MapDataset, Point } from '../core/geo/types.ts';
import { CoverageFade } from './CoverageFade.tsx';
import {
  IDLE_GESTURE,
  pointerCancel,
  pointerDown,
  pointerMove,
  pointerUp,
  reanchor,
} from './gestures.ts';
import './map.css';

export interface MapViewProps {
  readonly dataset: MapDataset;
  /** Countries of the active GameSet; the rest are drawn as context. */
  readonly activeIds: ReadonlySet<string>;
  readonly selectedId: string | null;
  readonly onSelect: (id: string | null) => void;
}

const FIT_PADDING_PX = 16;
const BUTTON_ZOOM = 1.6;
const KEY_PAN_PX = 80;
const ANIMATION_MS = 320;
const WHEEL_SENSITIVITY = 0.002;
/** Trackpad pinch arrives as wheel + ctrlKey with small deltas. */
const PINCH_WHEEL_SENSITIVITY = 0.01;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * SVG map of pre-projected countries with pan, zoom and selection.
 *
 * The camera's single source of truth is `cameraRef`. Gestures update it and a
 * requestAnimationFrame callback writes it to the DOM (one transform plus overlay positions);
 * React only re-renders when the set of markers, the selection or the candidate list changes.
 * Hit testing is done in core with map coordinates; no SVG element receives pointer events.
 */
export function MapView({ dataset, activeIds, selectedId, onSelect }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const sceneRef = useRef<SVGGElement>(null);
  const overlayRef = useRef<SVGGElement>(null);
  const candidatesRef = useRef<HTMLDivElement>(null);

  const cameraRef = useRef<Camera | null>(null);
  const viewportRef = useRef<Viewport>({ width: 0, height: 0 });
  const gestureRef = useRef(IDLE_GESTURE);
  const originRef = useRef<Point>([0, 0]);
  const frameRef = useRef<number | null>(null);
  const animationRef = useRef<number | null>(null);
  const markerKeyRef = useRef('');

  const [markerIds, setMarkerIds] = useState<readonly string[]>([]);
  const [candidates, setCandidates] = useState<readonly string[] | null>(null);

  const coverage = useMemo<BBox>(() => [0, 0, dataset.width, dataset.height], [dataset]);
  const byId = useMemo(() => new Map(dataset.countries.map((c) => [c.id, c])), [dataset]);
  const paths = useMemo(
    () => dataset.countries.map((c) => ({ id: c.id, d: polygonsToSvgPath(c.polygons) })),
    [dataset],
  );
  const selectedPath = paths.find((p) => p.id === selectedId)?.d;

  const limits = useCallback(() => limitsFor(coverage, viewportRef.current), [coverage]);

  /** Writes the camera to the DOM. Runs at most once per frame. */
  const draw = useCallback(() => {
    frameRef.current = null;
    const c = cameraRef.current;
    if (!c || !sceneRef.current || !overlayRef.current) return;
    sceneRef.current.setAttribute('transform', `matrix(${c.k} 0 0 ${c.k} ${c.x} ${c.y})`);
    for (const el of overlayRef.current.children) {
      if (!(el instanceof SVGGElement)) continue;
      const [sx, sy] = mapToScreen(c, [Number(el.dataset.x), Number(el.dataset.y)]);
      el.setAttribute('transform', `translate(${sx} ${sy})`);
    }
    const ids = dataset.countries
      .filter((country) => needsMarker(country, c.k, DEFAULT_HIT_OPTIONS))
      .map((country) => country.id);
    const key = ids.join();
    if (key !== markerKeyRef.current) {
      markerKeyRef.current = key;
      setMarkerIds(ids);
    }
  }, [dataset]);

  /**
   * The only way the camera changes. Changes from outside the pointer gesture (wheel, buttons,
   * animation, resize) re-anchor an ongoing gesture so its next move does not undo them.
   */
  const setCamera = useCallback(
    (c: Camera, source: 'gesture' | 'external' = 'external') => {
      cameraRef.current = c;
      if (source === 'external') gestureRef.current = reanchor(gestureRef.current, c);
      frameRef.current ??= requestAnimationFrame(draw);
    },
    [draw],
  );

  const stopAnimation = () => {
    if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
    animationRef.current = null;
  };

  const animateTo = useCallback(
    (target: Camera) => {
      stopAnimation();
      const from = cameraRef.current;
      if (!from || prefersReducedMotion()) {
        setCamera(target);
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / ANIMATION_MS);
        const vp = viewportRef.current;
        // Clamped so intermediate frames never show beyond the bounds; drawn in this same frame.
        setCamera(clampCamera(interpolateCamera(from, target, easeInOut(t), vp), limits(), vp));
        if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
        draw();
        animationRef.current = t < 1 ? requestAnimationFrame(step) : null;
      };
      animationRef.current = requestAnimationFrame(step);
    },
    [draw, limits, setCamera],
  );

  // The candidate picker takes focus so keyboard and screen-reader users notice it.
  useEffect(() => {
    if (candidates) candidatesRef.current?.querySelector('button')?.focus();
  }, [candidates]);

  const closeCandidates = () => {
    setCandidates(null);
    containerRef.current?.focus();
  };

  // Overlay elements re-rendered by React need their positions immediately.
  useLayoutEffect(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    draw();
  }, [draw, markerIds, selectedId]);

  // Viewport size: initial framing, then keep the centre on resize or rotation.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const next = { width: entry.contentRect.width, height: entry.contentRect.height };
      if (next.width === 0 || next.height === 0) return;
      const prev = viewportRef.current;
      viewportRef.current = next;
      // An animation target computed for the old viewport would no longer fit.
      stopAnimation();
      const lim = limitsFor(coverage, next);
      const c = cameraRef.current;
      setCamera(
        c && prev.width > 0
          ? resizeCamera(c, prev, next, lim)
          : clampCamera(fitBounds(dataset.initialView, next, FIT_PADDING_PX), lim, next),
      );
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [coverage, dataset, setCamera]);

  // Wheel needs a non-passive listener to prevent page scroll/zoom; Safari pinch emits gesture*.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = cameraRef.current;
      if (!c) return;
      stopAnimation();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewportRef.current.height : 1;
      const sensitivity = e.ctrlKey ? PINCH_WHEEL_SENSITIVITY : WHEEL_SENSITIVITY;
      const rect = svg.getBoundingClientRect();
      const point: Point = [e.clientX - rect.left, e.clientY - rect.top];
      setCamera(
        zoomAt(c, Math.exp(-e.deltaY * unit * sensitivity), point, limits(), viewportRef.current),
      );
    };
    const preventDefault = (e: Event) => e.preventDefault();
    svg.addEventListener('wheel', onWheel, { passive: false });
    svg.addEventListener('gesturestart', preventDefault);
    return () => {
      svg.removeEventListener('wheel', onWheel);
      svg.removeEventListener('gesturestart', preventDefault);
    };
  }, [limits, setCamera]);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      stopAnimation();
    },
    [],
  );

  const localPoint = (e: PointerEvent): Point => [
    e.clientX - originRef.current[0],
    e.clientY - originRef.current[1],
  ];

  const handleTap = (p: Point) => {
    const c = cameraRef.current;
    if (!c) return;
    const hit = hitTest(dataset.countries, c, p, DEFAULT_HIT_OPTIONS, coverage);
    if (hit.kind === 'country') {
      setCandidates(null);
      onSelect(hit.id);
    } else if (hit.kind === 'none') {
      setCandidates(null);
      onSelect(null);
    } else {
      // Several plausible countries: zoom in to separate them, or let the player choose.
      const zoomed = zoomToFocus(c, hit.focus, limits(), viewportRef.current);
      setCandidates(zoomed ? null : hit.ids);
      if (zoomed) animateTo(zoomed);
    }
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const c = cameraRef.current;
    if (!c) return;
    stopAnimation();
    setCandidates(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (gestureRef.current.pointers.size === 0) {
      const rect = e.currentTarget.getBoundingClientRect();
      originRef.current = [rect.left, rect.top];
    }
    gestureRef.current = pointerDown(gestureRef.current, e.pointerId, localPoint(e), c);
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = pointerMove(
      gestureRef.current,
      e.pointerId,
      localPoint(e),
      limits(),
      viewportRef.current,
    );
    gestureRef.current = r.state;
    if (r.camera) setCamera(r.camera, 'gesture');
  };

  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const c = cameraRef.current;
    if (!c) return;
    const r = pointerUp(gestureRef.current, e.pointerId, c);
    gestureRef.current = r.state;
    if (r.tap) handleTap(r.tap);
  };

  /**
   * System gestures, alerts, tab switches, lost capture: drop that pointer (never a tap) so no pan
   * stays "stuck"; other fingers carry on from the current camera.
   */
  const onPointerCancel = (e: PointerEvent<SVGSVGElement>) => {
    const c = cameraRef.current;
    if (c) gestureRef.current = pointerCancel(gestureRef.current, e.pointerId, c);
  };

  const zoomBy = (factor: number) => {
    const c = cameraRef.current;
    const vp = viewportRef.current;
    if (c) animateTo(zoomAt(c, factor, [vp.width / 2, vp.height / 2], limits(), vp));
  };
  const panKey = (dx: number, dy: number) => {
    const c = cameraRef.current;
    if (c) animateTo(panBy(c, dx, dy, limits(), viewportRef.current));
  };
  const fit = () =>
    animateTo(
      clampCamera(
        fitBounds(dataset.initialView, viewportRef.current, FIT_PADDING_PX),
        limits(),
        viewportRef.current,
      ),
    );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const actions: Record<string, () => void> = {
      '+': () => zoomBy(BUTTON_ZOOM),
      '=': () => zoomBy(BUTTON_ZOOM),
      '-': () => zoomBy(1 / BUTTON_ZOOM),
      '0': fit,
      ArrowLeft: () => panKey(KEY_PAN_PX, 0),
      ArrowRight: () => panKey(-KEY_PAN_PX, 0),
      ArrowUp: () => panKey(0, KEY_PAN_PX),
      ArrowDown: () => panKey(0, -KEY_PAN_PX),
      Escape: closeCandidates,
    };
    const action = actions[e.key];
    // Works with focus on the map or on its own buttons (zoom controls, candidates).
    if (action && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      action();
    }
  };

  const selected = selectedId ? byId.get(selectedId) : undefined;
  const r = DEFAULT_HIT_OPTIONS.markerVisibleRadiusPx;

  return (
    <div
      ref={containerRef}
      className="map"
      tabIndex={0}
      role="region"
      aria-label="Mapa de Europa. Teclas: + y − para ampliar o reducir, flechas para desplazar, 0 para encuadrar."
      onKeyDown={onKeyDown}
    >
      <svg
        ref={svgRef}
        className="map__svg"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        aria-hidden="true"
      >
        <g ref={sceneRef}>
          {paths.map(({ id, d }) => (
            <path
              key={id}
              d={d}
              className={
                byId.get(id)!.status === 'territory'
                  ? 'map__country map__country--territory'
                  : activeIds.has(id)
                    ? 'map__country'
                    : 'map__country map__country--context'
              }
            />
          ))}
          {selectedPath && <path d={selectedPath} className="map__selected" />}
          <CoverageFade width={dataset.width} height={dataset.height} />
        </g>
        <g ref={overlayRef}>
          {markerIds.map((id) => {
            const [x, y] = byId.get(id)!.labelPoint;
            return (
              <g key={id} data-x={x} data-y={y}>
                <circle
                  r={r}
                  className={
                    id === selectedId ? 'map__marker map__marker--selected' : 'map__marker'
                  }
                />
              </g>
            );
          })}
          {selected && (
            <g data-x={selected.labelPoint[0]} data-y={selected.labelPoint[1]}>
              <text
                className="map__label"
                y={markerIds.includes(selected.id) ? -r - 6 : 0}
                textAnchor="middle"
                dominantBaseline={markerIds.includes(selected.id) ? 'auto' : 'middle'}
              >
                {selected.name}
              </text>
            </g>
          )}
        </g>
      </svg>

      {candidates && (
        <div
          ref={candidatesRef}
          className="map__candidates"
          role="group"
          aria-label="Hay varios países cerca. ¿Cuál querías elegir?"
        >
          <span className="map__candidates-title">¿Cuál?</span>
          {candidates.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                closeCandidates();
                onSelect(id);
              }}
            >
              {byId.get(id)?.name ?? id}
            </button>
          ))}
        </div>
      )}

      <div className="map__controls">
        <button type="button" onClick={() => zoomBy(BUTTON_ZOOM)} aria-label="Acercar">
          +
        </button>
        <button type="button" onClick={() => zoomBy(1 / BUTTON_ZOOM)} aria-label="Alejar">
          −
        </button>
        <button type="button" onClick={fit} aria-label="Encuadrar Europa">
          ⤢
        </button>
      </div>
    </div>
  );
}
