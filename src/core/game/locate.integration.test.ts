import { describe, expect, it } from 'vitest';
import { europe } from '../../data/europe.ts';
import { europeExtended, GAME_SETS } from '../../data/gameSets.ts';
import {
  fitBounds,
  frameBounds,
  limitsFor,
  mapToScreen,
  type Camera,
  type Viewport,
} from '../camera/camera.ts';
import {
  DEFAULT_HIT_OPTIONS,
  hitTest,
  markersVisible,
  minKForMarkers,
  needsMarker,
  zoomToFocus,
  type MarkerPolicy,
} from '../geo/hitTest.ts';
import type { BBox, Point } from '../geo/types.ts';
import { classifyLocateAnswer, createLocateGame, LOCATE_RULES } from './locate.ts';
import {
  createSession,
  nextQuestion,
  submitAnswer,
  summarize,
  type SessionState,
} from './session.ts';

/**
 * End-to-end games on the real dataset, reproducing what MapView does with a tap: hit test with
 * the Locate marker policy, contextual zoom on ambiguity, then the Locate rules and the session.
 */
const policy: MarkerPolicy = { maxVisibleSpan: 1500 / europe.projection.kmPerUnit };
const coverage: BBox = [0, 0, europe.width, europe.height];
const phone: Viewport = { width: 390, height: 844 };
const desktop: Viewport = { width: 960, height: 800 };
const byId = new Map(europe.countries.map((c) => [c.id, c]));

/** A finger never lands on the exact point: taps are made this far (px) from the target. */
const FINGER_OFFSET_PX = 3;

/** What MapView reports for a tap: a country id, null (sea), after resolving ambiguity by zoom. */
function tapCountry(camera: Camera, vp: Viewport, mapPoint: Point): string | null {
  const limits = limitsFor(coverage, vp);
  let c = camera;
  for (let i = 0; i < 5; i++) {
    const opts = { ...DEFAULT_HIT_OPTIONS, showMarkers: markersVisible(policy, c.k, vp) };
    const [sx, sy] = mapToScreen(c, mapPoint);
    const screen: Point = [sx + FINGER_OFFSET_PX, sy];
    const hit = hitTest(europe.countries, c, screen, opts, coverage);
    if (hit.kind === 'country') return hit.id;
    if (hit.kind === 'none') return null;
    const zoomed = zoomToFocus(c, hit.focus, limits, vp);
    if (!zoomed) throw new Error(`unresolved ambiguity ${hit.ids.join()}`);
    c = zoomed;
  }
  throw new Error('too many contextual zooms');
}

/** The camera MapView's focusRequest would produce for a country. */
function frameCountry(id: string, vp: Viewport): Camera {
  const country = byId.get(id)!;
  const limits = limitsFor(coverage, vp);
  const fitK = fitBounds(country.bbox, vp, 48).k;
  const minK = needsMarker(country, Math.min(fitK, limits.maxK), DEFAULT_HIT_OPTIONS)
    ? minKForMarkers(policy, vp)
    : undefined;
  return frameBounds(country.bbox, vp, limits, { paddingPx: 48, minK });
}

function answer(s: SessionState, set = europeExtended, selected: string | null) {
  const a = classifyLocateAnswer(s, set, europe, selected);
  return a.kind === 'evaluate' ? submitAnswer(s, selected!, a.correct, LOCATE_RULES).state : s;
}

describe('Locate on the real map', () => {
  it('scores 1000 when every answer is tapped on its own country (phone and desktop, 3 sets)', () => {
    for (const vp of [phone, desktop]) {
      for (const set of GAME_SETS) {
        for (let seed = 1; seed <= 20; seed++) {
          let s = createLocateGame(set, europe, seed);
          while (s.phase.kind !== 'finished') {
            const id = s.questions[s.index]!;
            const tapped = tapCountry(frameCountry(id, vp), vp, byId.get(id)!.labelPoint);
            expect(tapped, `${set.id}/${seed}/${id}`).toBe(id);
            s = nextQuestion(answer(s, set, tapped), s.index);
          }
          expect(summarize(s, LOCATE_RULES).score, `${set.id}/${seed}`).toBe(1000);
        }
      }
    }
  });

  it('reveals with 0 points after three different wrong countries', () => {
    let s = createSession(['DEU'], 1);
    for (const wrong of ['FRA', 'POL', 'AUT']) {
      s = answer(
        s,
        europeExtended,
        tapCountry(frameCountry(wrong, phone), phone, byId.get(wrong)!.labelPoint),
      );
    }
    expect(s.phase).toMatchObject({ kind: 'answered', result: { outcome: 'revealed', points: 0 } });
  });

  it('does not charge an attempt for tapping Åland when asked for Finland', () => {
    const s = createSession(['FIN'], 1);
    const tapped = tapCountry(frameCountry('ALA', phone), phone, byId.get('ALA')!.labelPoint);
    expect(tapped).toBe('ALA');
    expect(answer(s, europeExtended, tapped)).toBe(s);
  });

  it('shows no markers at the initial view, on phone and desktop', () => {
    for (const vp of [phone, desktop]) {
      const camera = fitBounds(europe.initialView, vp, 16);
      expect(markersVisible(policy, camera.k, vp)).toBe(false);
    }
  });

  it('at the initial view, a tap next to the Vatican selects Italy (no hidden-marker hint)', () => {
    const camera = fitBounds(europe.initialView, phone, 16);
    // tapCountry taps 3 px east of the label point: a finger cannot hit the 0.01 px polygon.
    const tapped = tapCountry(camera, phone, byId.get('VAT')!.labelPoint);
    expect(tapped).toBe('ITA');
    const s = createSession(['VAT'], 1);
    expect(answer(s, europeExtended, tapped).wrongAnswers).toEqual(['ITA']);
  });
});
