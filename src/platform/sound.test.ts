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
