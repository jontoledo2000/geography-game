import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from './progressStore.ts';
import { createSound, SETTINGS_KEY } from './sound.ts';

class FakeStorage implements KeyValueStorage {
  data = new Map<string, string>();
  fail = false;
  getItem(key: string) {
    if (this.fail) throw new Error('blocked');
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.fail) throw new Error('blocked');
    this.data.set(key, value);
  }
}

function fakeAudio() {
  const started: number[] = [];
  const context = {
    currentTime: 1,
    destination: {},
    state: 'running',
    createOscillator: () => ({
      type: 'sine',
      frequency: { value: 0 },
      connect: () => undefined,
      start: (when: number) => void started.push(when),
      stop: () => undefined,
    }),
    createGain: () => ({
      gain: { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined },
      connect: () => undefined,
    }),
  };
  let created = 0;
  return { started, created: () => created, make: () => (created++, context) };
}

describe('sound', () => {
  it('plays the notes of a tone and creates the audio context only on the first play', () => {
    const audio = fakeAudio();
    const sound = createSound(new FakeStorage(), audio.make);
    expect(audio.created()).toBe(0);
    sound.play('right');
    sound.play('done');
    expect(audio.created()).toBe(1);
    expect(audio.started).toHaveLength(2 + 3);
  });

  it('muted: nothing plays and no audio context is created', () => {
    const audio = fakeAudio();
    const sound = createSound(new FakeStorage(), audio.make);
    sound.setMuted(true);
    sound.play('right');
    expect(audio.created()).toBe(0);
    expect(sound.muted()).toBe(true);
  });

  it('the muted setting is stored and read back', () => {
    const st = new FakeStorage();
    createSound(st, () => null).setMuted(true);
    expect(JSON.parse(st.data.get(SETTINGS_KEY)!)).toEqual({ muted: true });
    expect(createSound(st, () => null).muted()).toBe(true);
    createSound(st, () => null).setMuted(false);
    expect(createSound(st, () => null).muted()).toBe(false);
  });

  it('reduced motion mutes by default, until the user chooses', () => {
    const st = new FakeStorage();
    const sound = createSound(st, () => null, true);
    expect(sound.muted()).toBe(true);
    sound.setMuted(false);
    expect(createSound(st, () => null, true).muted()).toBe(false);
  });

  it('never throws: no Web Audio, no storage, blocked storage, garbage settings', () => {
    const blocked = new FakeStorage();
    blocked.fail = true;
    const garbage = new FakeStorage();
    garbage.data.set(SETTINGS_KEY, '{nope');
    for (const st of [null, blocked, garbage]) {
      const sound = createSound(st, () => null);
      expect(sound.muted()).toBe(false);
      expect(() => sound.play('wrong')).not.toThrow();
      expect(() => sound.setMuted(true)).not.toThrow();
      expect(sound.muted()).toBe(true);
    }
    const broken = createSound(null, () => {
      throw new Error('no audio');
    });
    expect(() => broken.play('stamp')).not.toThrow();
    expect(() => broken.play('stamp')).not.toThrow();
  });

  it('final review 4: an interrupted context (iOS after a call or app switch) is resumed', () => {
    for (const state of ['suspended', 'interrupted']) {
      let resumed = 0;
      const context = { ...fakeAudio().make(), state, resume: () => void resumed++ };
      const sound = createSound(new FakeStorage(), () => context);
      sound.play('right');
      expect(resumed, state).toBe(1);
    }
  });
});

describe('Rumbo (S7): one family, no overlaps', () => {
  /** An audio context that records oscillator types and every gain ramp. */
  function recordingAudio() {
    const types: string[] = [];
    const gains: { ramps: [number, number][] }[] = [];
    const context = {
      currentTime: 2,
      destination: {},
      state: 'running',
      createOscillator: () => {
        const o = {
          type: 'sine',
          frequency: { value: 0 },
          connect: () => undefined,
          start: () => undefined,
          stop: () => undefined,
        };
        queueMicrotask(() => types.push(o.type));
        return o;
      },
      createGain: () => {
        const g = { ramps: [] as [number, number][] };
        gains.push(g);
        return {
          gain: {
            setValueAtTime: () => undefined,
            linearRampToValueAtTime: (v: number, t: number) => void g.ramps.push([v, t]),
          },
          connect: () => undefined,
        };
      },
    };
    return { types, gains, context };
  }

  it('right, wrong and the end of a lesson share one timbre', async () => {
    const audio = recordingAudio();
    const sound = createSound(new FakeStorage(), () => audio.context);
    sound.play('right');
    sound.play('wrong');
    sound.play('done');
    await Promise.resolve();
    expect(new Set(audio.types)).toEqual(new Set(['triangle']));
  });

  it('a new sound fades the previous one out at once', () => {
    const audio = recordingAudio();
    const sound = createSound(new FakeStorage(), () => audio.context);
    sound.play('done');
    const master = audio.gains[0]!;
    const before = master.ramps.length;
    sound.play('right');
    const fade = master.ramps.slice(before);
    expect(fade).toEqual([[0, 2 + 0.03]]);
  });
});

describe('Rumbo, level 4: the stamp and gold', () => {
  /** Records every oscillator: its type, its frequency (and any glide) and when it starts. */
  function voices() {
    const list: { type: string; f: number; to: number | null; at: number }[] = [];
    const context = {
      currentTime: 0,
      destination: {},
      state: 'running',
      createOscillator: () => {
        const v = { type: 'sine', f: 0, to: null as number | null, at: -1 };
        list.push(v);
        return {
          get type() {
            return v.type;
          },
          set type(value: string) {
            v.type = value;
          },
          frequency: {
            set value(f: number) {
              v.f = f;
            },
            setValueAtTime: (f: number) => void (v.f = f),
            exponentialRampToValueAtTime: (f: number) => void (v.to = f),
          },
          connect: () => undefined,
          start: (when: number) => void (v.at = when),
          stop: () => undefined,
        };
      },
      createGain: () => ({
        gain: { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined },
        connect: () => undefined,
      }),
    };
    return { list, make: () => context };
  }
  const notes = (list: ReturnType<typeof voices>['list']) =>
    list.filter((v) => v.type === 'triangle').map((v) => Math.round(v.f));

  it('a stamp is a thump falling in pitch on the impact, then the whole motif', () => {
    const audio = voices();
    createSound(new FakeStorage(), audio.make).play('stamp');
    const thump = audio.list.filter((v) => v.type === 'sine');
    expect(thump).toHaveLength(1);
    expect(thump[0]!.to).not.toBeNull();
    expect(thump[0]!.to!).toBeLessThan(thump[0]!.f);
    expect(notes(audio.list)).toEqual([392, 587, 784]);
    const firstNote = Math.min(...audio.list.filter((v) => v.type === 'triangle').map((v) => v.at));
    expect(firstNote).toBeGreaterThan(thump[0]!.at);
  });

  it('gold adds the octave to the same stamp', () => {
    const audio = voices();
    createSound(new FakeStorage(), audio.make).play('gold');
    expect(audio.list.filter((v) => v.type === 'sine')).toHaveLength(1);
    expect(notes(audio.list)).toEqual([392, 587, 784, 1568]);
  });

  it('immediate (reduced motion): the thump starts now, the motif keeps its spacing after it', () => {
    const later = voices();
    createSound(new FakeStorage(), later.make).play('gold');
    const now = voices();
    createSound(new FakeStorage(), now.make).play('gold', { immediate: true });
    const thump = (l: typeof now.list) => l.find((v) => v.type === 'sine')!.at;
    expect(thump(later.list)).toBeGreaterThan(0.3);
    expect(thump(now.list)).toBe(0);
    const gaps = (l: typeof now.list) => l.map((v) => +(v.at - thump(l)).toFixed(3));
    expect(gaps(now.list)).toEqual(gaps(later.list));
  });

  it('immediate changes nothing for the other sounds', () => {
    const a = voices();
    createSound(new FakeStorage(), a.make).play('right', { immediate: true });
    expect(a.list.map((v) => v.at)).toEqual([0, 0.09]);
  });

  it('a context without pitch glides still plays the stamp', () => {
    const audio = fakeAudio();
    createSound(new FakeStorage(), audio.make).play('stamp');
    expect(audio.started).toHaveLength(4);
  });
});
