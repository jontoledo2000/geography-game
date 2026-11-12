import type { KeyValueStorage } from './progressStore.ts';

/**
 * Short feedback tones generated with Web Audio: no audio files, no dependencies. The audio
 * context is created on the first `play`, which always follows a user gesture (Safari on iOS only
 * starts audio then). Without Web Audio, with the user's "muted" setting, or when the system asks
 * for reduced motion and the user never chose, nothing sounds.
 */
export type SoundKind = 'right' | 'wrong' | 'done' | 'stamp' | 'gold';

export const SETTINGS_KEY = 'geo-app:settings';

export interface Sound {
  /**
   * `immediate`: start at once, without waiting for an animation (the stamp's thump waits for the
   * stamp to land unless the stamp is not animated, e.g. with reduced motion).
   */
  play(kind: SoundKind, options?: { readonly immediate?: boolean }): void;
  muted(): boolean;
  setMuted(muted: boolean): void;
}

/**
 * Voices of each sound. Rumbo (S7 Expedición): one rising motif, G4–D5–G5, in one timbre
 * (triangle). A right answer plays its first two notes; the end of a lesson, all three; a wrong
 * answer, two soft low notes (never an alarm). Level 4, a milestone: the stamp's thump (a low sine
 * falling in pitch, timed with the stamp's impact on screen) and then the whole motif; gold adds
 * the octave.
 */
interface Voice {
  readonly f: number;
  /** Start and duration (s). */
  readonly at: number;
  readonly dur: number;
  readonly type?: 'triangle' | 'sine';
  /** Frequency the voice falls to (a glide), when there is one. */
  readonly to?: number;
  /** Peak level; VOLUME by default. */
  readonly level?: number;
}
const G4 = 392;
const D5 = 587.33;
const G5 = 783.99;
const G6 = 1567.98;
/** When the stamp lands on screen (s): its CSS animation is timed to match (Celebration.css). */
export const STAMP_IMPACT_S = 0.5;
const VOLUME = 0.12;
const thump: Voice = { f: 150, to: 50, at: STAMP_IMPACT_S, dur: 0.16, type: 'sine', level: 0.3 };
const motif = (at: number): Voice[] => [
  { f: G4, at, dur: 0.16 },
  { f: D5, at: at + 0.11, dur: 0.16 },
  { f: G5, at: at + 0.22, dur: 0.42 },
];
const TONES: Readonly<Record<SoundKind, readonly Voice[]>> = {
  right: [
    { f: G4, at: 0, dur: 0.12 },
    { f: D5, at: 0.09, dur: 0.2 },
  ],
  wrong: [
    { f: 220, at: 0, dur: 0.18 },
    { f: 196, at: 0.13, dur: 0.26 },
  ],
  done: [
    { f: G4, at: 0, dur: 0.14 },
    { f: D5, at: 0.11, dur: 0.14 },
    { f: G5, at: 0.22, dur: 0.34 },
  ],
  stamp: [thump, ...motif(STAMP_IMPACT_S + 0.1)],
  gold: [
    thump,
    ...motif(STAMP_IMPACT_S + 0.1),
    { f: G6, at: STAMP_IMPACT_S + 0.44, dur: 0.6, level: 0.08 },
  ],
};
/** A new sound fades the one still playing out in this time (s): tones never overlap. */
const FADE = 0.03;

interface AudioLike {
  readonly currentTime: number;
  readonly destination: unknown;
  readonly state?: string;
  resume?(): unknown;
  createOscillator(): {
    type: string;
    frequency: {
      value: number;
      setValueAtTime?(value: number, when: number): unknown;
      exponentialRampToValueAtTime?(value: number, when: number): unknown;
    };
    connect(node: unknown): unknown;
    start(when: number): void;
    stop(when: number): void;
  };
  createGain(): {
    gain: {
      setValueAtTime(value: number, when: number): unknown;
      linearRampToValueAtTime(value: number, when: number): unknown;
    };
    connect(node: unknown): unknown;
  };
}

function readMuted(storage: KeyValueStorage | null): boolean | null {
  try {
    const raw = storage?.getItem(SETTINGS_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    const muted =
      typeof value === 'object' && value !== null ? (value as { muted?: unknown }).muted : null;
    return typeof muted === 'boolean' ? muted : null;
  } catch {
    return null;
  }
}

/**
 * `createContext`: makes the audio context (null when the browser has none).
 * `quietByDefault`: the system preference to use while the user has not chosen (reduced motion).
 */
export function createSound(
  storage: KeyValueStorage | null,
  createContext: () => AudioLike | null,
  quietByDefault: boolean = false,
): Sound {
  let chosen = readMuted(storage);
  let context: AudioLike | null | undefined;
  /** Master gain of the sound playing last (faded out when the next one starts). */
  let last: ReturnType<AudioLike['createGain']> | null = null;
  const muted = () => chosen ?? quietByDefault;

  return {
    muted,
    setMuted(value) {
      chosen = value;
      try {
        storage?.setItem(SETTINGS_KEY, JSON.stringify({ muted: value }));
      } catch {
        // The setting still holds for this visit.
      }
    },
    play(kind, options) {
      if (muted()) return;
      try {
        if (context === undefined) context = createContext();
        if (!context) return;
        // Not only 'suspended': WebKit leaves it 'interrupted' after a call or an app switch.
        const state = context.state;
        if (state !== undefined && state !== 'running' && state !== 'closed')
          void context.resume?.();
        const now = context.currentTime;
        if (last) {
          last.gain.setValueAtTime(1, now);
          last.gain.linearRampToValueAtTime(0, now + FADE);
        }
        const master = context.createGain();
        master.gain.setValueAtTime(1, now);
        master.connect(context.destination);
        last = master;
        const voices = TONES[kind];
        const shift = options?.immediate ? Math.min(...voices.map((v) => v.at)) : 0;
        for (const voice of voices) {
          const start = now + voice.at - shift;
          const end = start + voice.dur;
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.type = voice.type ?? 'triangle';
          oscillator.frequency.value = voice.f;
          if (voice.to !== undefined && oscillator.frequency.exponentialRampToValueAtTime) {
            oscillator.frequency.setValueAtTime?.(voice.f, start);
            oscillator.frequency.exponentialRampToValueAtTime(voice.to, end);
          }
          gain.gain.setValueAtTime(0, start);
          gain.gain.linearRampToValueAtTime(voice.level ?? VOLUME, start + 0.01);
          gain.gain.linearRampToValueAtTime(0, end);
          oscillator.connect(gain);
          gain.connect(master);
          oscillator.start(start);
          oscillator.stop(end + 0.02);
        }
      } catch {
        // Sound is decoration: a failure here must never reach the lesson.
        context = null;
      }
    },
  };
}

/** The app's sound in this browser: settings in localStorage, Web Audio when there is one. */
export function browserSound(): Sound {
  let storage: KeyValueStorage | null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  const quiet =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return createSound(
    storage,
    () => {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      try {
        return Ctor ? (new Ctor() as unknown as AudioLike) : null;
      } catch {
        return null;
      }
    },
    quiet,
  );
}
