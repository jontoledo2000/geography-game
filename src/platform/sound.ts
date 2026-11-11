import type { KeyValueStorage } from './progressStore.ts';

/**
 * Short feedback tones generated with Web Audio: no audio files, no dependencies. The audio
 * context is created on the first `play`, which always follows a user gesture (Safari on iOS only
 * starts audio then). Without Web Audio, with the user's "muted" setting, or when the system asks
 * for reduced motion and the user never chose, nothing sounds.
 */
export type SoundKind = 'right' | 'wrong' | 'done' | 'stamp';

export const SETTINGS_KEY = 'geo-app:settings';

export interface Sound {
  play(kind: SoundKind): void;
  muted(): boolean;
  setMuted(muted: boolean): void;
}

/**
 * Notes of each tone: [frequency in Hz, start in s, duration in s]. Rumbo (S7 Expedición): one
 * rising motif, G4–D5–G5. A right answer plays its first two notes; the end of a lesson, all three;
 * a wrong answer, two soft low notes (never an alarm). The stamp keeps its S6 tone until its own
 * phase.
 */
const G4 = 392;
const D5 = 587.33;
const G5 = 783.99;
const TONES: Readonly<Record<SoundKind, readonly (readonly [number, number, number])[]>> = {
  right: [
    [G4, 0, 0.12],
    [D5, 0.09, 0.2],
  ],
  wrong: [
    [220, 0, 0.18],
    [196, 0.13, 0.26],
  ],
  done: [
    [G4, 0, 0.14],
    [D5, 0.11, 0.14],
    [G5, 0.22, 0.34],
  ],
  stamp: [
    [392, 0, 0.08],
    [523, 0.09, 0.08],
    [659, 0.18, 0.08],
    [1047, 0.27, 0.3],
  ],
};
const VOLUME = 0.12;
/** Rumbo's timbre: the same for every tone of the family. */
const TIMBRE: Readonly<Record<SoundKind, string>> = {
  right: 'triangle',
  wrong: 'triangle',
  done: 'triangle',
  stamp: 'sine',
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
    frequency: { value: number };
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
    play(kind) {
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
        for (const [frequency, start, duration] of TONES[kind]) {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.type = TIMBRE[kind];
          oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0, now + start);
          gain.gain.linearRampToValueAtTime(VOLUME, now + start + 0.01);
          gain.gain.linearRampToValueAtTime(0, now + start + duration);
          oscillator.connect(gain);
          gain.connect(master);
          oscillator.start(now + start);
          oscillator.stop(now + start + duration + 0.02);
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
