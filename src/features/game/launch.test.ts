import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_SET } from '../../data/gameSets.ts';
import { readLaunchParams } from './launch.ts';

describe('readLaunchParams', () => {
  it('defaults to no mode, the default set and no seed', () => {
    expect(readLaunchParams('')).toEqual({
      mode: null,
      setId: DEFAULT_GAME_SET.id,
      seed: null,
      direction: 'mix',
      notices: [],
    });
  });

  it('reads a locate link with set and seed', () => {
    expect(readLaunchParams('?mode=locate&set=europe-m49&seed=1x9k2q')).toEqual({
      mode: 'locate',
      setId: 'europe-m49',
      seed: parseInt('1x9k2q', 36),
      direction: 'mix',
      notices: [],
    });
  });

  it('flags an invalid seed and falls back to a random one (null)', () => {
    for (const seed of ['ZZZZZZZZ', '-1', 'abc!', '1z141z4']) {
      expect(readLaunchParams(`?mode=locate&seed=${seed}`)).toMatchObject({
        seed: null,
        notices: ['invalid-seed'],
      });
    }
  });

  it('flags an unknown set and uses the default one', () => {
    expect(readLaunchParams('?mode=locate&set=nope')).toMatchObject({
      setId: DEFAULT_GAME_SET.id,
      notices: ['unknown-set'],
    });
  });

  it('treats an empty seed as no seed, without a notice', () => {
    expect(readLaunchParams('?mode=locate&seed=')).toMatchObject({ seed: null, notices: [] });
  });

  it('ignores unknown modes', () => {
    expect(readLaunchParams('?mode=shapes').mode).toBeNull();
  });
});

describe('readLaunchParams: Place', () => {
  it('reads a place link with set and seed', () => {
    expect(readLaunchParams('?mode=place&set=europe-m49&seed=1x9k2q')).toEqual({
      mode: 'place',
      setId: 'europe-m49',
      seed: parseInt('1x9k2q', 36),
      direction: 'mix',
      notices: [],
    });
  });
});

describe('readLaunchParams: Flags and Capitals', () => {
  it('reads the mode and the direction', () => {
    expect(readLaunchParams('?mode=flags&set=europe-m49&seed=1x9k2q&q=from-country')).toEqual({
      mode: 'flags',
      setId: 'europe-m49',
      seed: parseInt('1x9k2q', 36),
      direction: 'from-country',
      notices: [],
    });
    expect(readLaunchParams('?mode=capitals&q=to-country')).toMatchObject({
      mode: 'capitals',
      direction: 'to-country',
    });
  });

  it('defaults to the mixed direction, with a notice for an unknown one', () => {
    expect(readLaunchParams('?mode=capitals')).toMatchObject({ direction: 'mix', notices: [] });
    expect(readLaunchParams('?mode=flags&q=zzz')).toMatchObject({
      direction: 'mix',
      notices: ['unknown-direction'],
    });
  });
});
