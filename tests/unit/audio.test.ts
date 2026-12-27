/** What is played when, with a stand-in for Web Audio. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameAudio } from '../../src/systems/audio';
import type { CityAudio, CitySoundParams } from '../../src/systems/cityAudio';
import { hear } from '../../src/systems/soundMap';
import { landmarkPosition } from '../../src/world/layout';
import { COAST } from '../../src/world/roadNetwork';
import { FakeAudioContext, type FakeNode } from './fakeAudio';
import { seedRandom, stubCanvas } from './support';

type Frame = Parameters<GameAudio['update']>[0];
const QUIET: Frame = {
  dt: 0.05, inCar: false, speedKmh: 0, throttle: 0, skid: 0, scraping: 0, pitch: 1, horn: false, steps: 0, sprinting: false, seaProximity: 0,
};

let Audio: typeof GameAudio;
let City: typeof CityAudio;

beforeAll(async () => {
  stubCanvas();
  ({ GameAudio: Audio } = await import('../../src/systems/audio'));
  ({ CityAudio: City } = await import('../../src/systems/cityAudio'));
});
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => seedRandom(3));
afterEach(() => vi.restoreAllMocks());

/** The sound of the game, and what was made of it. */
function start(): { audio: GameAudio; ctx: FakeAudioContext; master: FakeNode; played: (act: () => void) => FakeNode[] } {
  const contexts: FakeAudioContext[] = [];
  vi.stubGlobal('window', { AudioContext: class extends FakeAudioContext { constructor() { super(); contexts.push(this); } } });
  const audio = new Audio();
  audio.unlock();
  audio.unlock();
  expect(contexts).toHaveLength(1);
  const [ctx] = contexts;
  return {
    audio, ctx, master: ctx.nodes[0],
    /** The tones and recordings that something starts. */
    played: (act) => {
      const before = ctx.nodes.length;
      act();
      return ctx.nodes.slice(before).filter(({ kind, started }) => started && (kind === 'oscillator' || kind === 'source'));
    },
  };
}

describe('the sound of the game', () => {
  it('is silent, but does no harm, before it is unlocked or without Web Audio', () => {
    vi.stubGlobal('window', {});
    const audio = new Audio();
    const tryAll = (): void => {
      audio.update({ ...QUIET, inCar: true, horn: true });
      audio.playDoor();
      audio.playCrash(1);
      audio.playJingle('won');
      audio.playTrafficHorn();
    };
    expect(tryAll).not.toThrow();
    audio.unlock();
    expect(tryAll).not.toThrow();
  });

  it('wakes up again when the browser has put it to sleep', () => {
    const { audio, ctx } = start();
    expect(ctx.resumed).toBe(0);
    ctx.state = 'suspended';
    audio.unlock();
    expect(ctx.resumed).toBe(1);
  });

  it('sounds the horn only in the car and only while it is pressed', () => {
    const { audio, ctx } = start();
    const horn = ctx.nodes.find(({ kind, frequency }) => kind === 'oscillator' && frequency.value === 415)?.next('gain');
    const level = (frame: Partial<Frame>): number | undefined => {
      audio.update({ ...QUIET, ...frame });
      return horn?.gain.value;
    };
    expect(level({ inCar: true })).toBe(0);
    expect(level({ inCar: true, horn: true })).toBeGreaterThan(0.05);
    expect(level({ inCar: true })).toBe(0);
    expect(level({ horn: true })).toBe(0);
  });

  it('has a footstep whenever a foot comes down, but not in the car', () => {
    const { audio, played } = start();
    let taken = 0;
    const heard = (each: number, frame: Partial<Frame> = {}): number => played(() => {
      for (let i = 1; i <= 100; i++) audio.update({ ...QUIET, ...frame, steps: i % each === 0 ? ++taken : taken });
    }).length;
    expect(heard(1000)).toBe(0);
    expect(heard(10)).toBe(10);
    expect(heard(5, { sprinting: true })).toBe(20);
    expect(heard(10, { inCar: true })).toBe(0);
  });

  it.each<[string, (audio: GameAudio) => void, number]>([
    ['door', (audio) => audio.playDoor(), 1],
    ['crash', (audio) => audio.playCrash(0.8, -1), 1],
    ['splash', (audio) => audio.playSplash(), 1],
    ['alarm', (audio) => audio.playAlarm(), 1],
    ['jingle', (audio) => audio.playJingle('won'), 4],
    ['horn of somebody else', (audio) => audio.playTrafficHorn(1, 1), 2],
  ])('plays the %s, unless it is muted', (_name, play, voices) => {
    const { audio, master, played } = start();
    const sounds = played(() => play(audio));
    expect(sounds).toHaveLength(voices);
    expect(sounds.every((sound) => sound.reaches(master))).toBe(true);
    audio.toggleMute();
    expect(played(() => play(audio))).toHaveLength(0);
  });

  it('turns everything off and on again, also if muted before it started', () => {
    const { audio, ctx, master } = start();
    expect(master.to).toEqual([ctx.destination]);
    const loud = master.gain.value;
    expect(loud).toBeGreaterThan(0);
    expect(audio.toggleMute()).toBe(true);
    expect(master.gain.value).toBe(0);
    expect(audio.toggleMute()).toBe(false);
    expect(master.gain.value).toBe(loud);

    const contexts: FakeAudioContext[] = [];
    vi.stubGlobal('window', { AudioContext: class extends FakeAudioContext { constructor() { super(); contexts.push(this); } } });
    const muted = new Audio();
    muted.toggleMute();
    muted.unlock();
    expect(contexts[0].nodes[0].gain.value).toBe(0);
  });
});

describe('the sound of the city', () => {
  const forum = landmarkPosition('forum');
  const FRAME: CitySoundParams = { dt: 1, time: 0, listener: forum, cameraYaw: 0, inCar: false, cars: [] };

  function city(): { hearing: (frame: Partial<CitySoundParams>) => Record<'out' | 'waves' | 'traffic' | 'siren' | 'sirenPan', number>; ctx: FakeAudioContext } {
    const ctx = new FakeAudioContext();
    const audio = new City(ctx as unknown as AudioContext, ctx.destination as unknown as AudioNode);
    const loop = (frequency: number): FakeNode => {
      const filter = ctx.nodes.find((node) => node.kind === 'filter' && node.frequency.value === frequency);
      if (!filter) throw new Error(`No loop with a filter at ${frequency} Hz.`);
      return filter.next('gain');
    };
    const [out, waves, traffic, siren] = [ctx.nodes[0], loop(620), loop(260), loop(2400)];
    return {
      ctx,
      hearing: (frame) => {
        audio.update({ ...FRAME, ...frame });
        return { out: out.gain.value, waves: waves.gain.value, traffic: traffic.gain.value, siren: siren.gain.value, sirenPan: siren.next('panner').pan.value };
      },
    };
  }
  const carAt = (dx: number, speed = 12, siren = false): CitySoundParams['cars'][number] => ({ x: forum.x + dx, z: forum.z, speed, siren });

  it('has the sea at the shore and not in the streets behind', () => {
    const { hearing } = city();
    expect(hearing({ listener: COAST.at(COAST.length / 2) }).waves).toBeGreaterThan(0.1);
    expect(hear('waves', forum).level).toBe(0);
    expect(hearing({}).waves).toBe(0);
  });

  it('is muffled inside a car', () => {
    const { hearing } = city();
    expect(hearing({ inCar: true }).out).toBeLessThan(hearing({}).out);
  });

  it('has traffic that is louder nearby, at speed and in numbers, up to a limit', () => {
    const { hearing } = city();
    const loud = (...cars: CitySoundParams['cars'][number][]): number => hearing({ cars }).traffic;
    expect(loud()).toBe(0);
    expect(loud(carAt(200))).toBe(0);
    expect(loud(carAt(10))).toBeGreaterThan(loud(carAt(50)));
    expect(loud(carAt(10))).toBeGreaterThan(loud(carAt(10, 0)));
    expect(loud(carAt(30), carAt(-30))).toBeGreaterThan(loud(carAt(30)));
    expect(loud(...Array.from({ length: 40 }, () => carAt(5)))).toBe(0.5);
  });

  it('has a siren on the side the ambulance is on', () => {
    const { hearing } = city();
    expect(hearing({ cars: [carAt(20)] }).siren).toBe(0);
    const east = hearing({ cars: [carAt(20, 12, true)] });
    expect(east.siren).toBeGreaterThan(0);
    expect(east.sirenPan).toBeGreaterThan(0.5);
    // Looking south, east is on the left
    expect(hearing({ cars: [carAt(20, 12, true)], cameraYaw: Math.PI }).sirenPan).toBeLessThan(-0.5);
  });

  it('calls now and then: gulls at the sea, the ship horn from the harbour', () => {
    const calls = (listener: CitySoundParams['listener']): FakeNode[] => {
      const { ctx, hearing } = city();
      const before = ctx.nodes.length;
      for (let i = 0; i < 60; i++) hearing({ listener, time: i });
      return ctx.nodes.slice(before).filter(({ kind }) => kind === 'oscillator');
    };
    const harbour = calls(landmarkPosition('harbor'));
    expect(harbour.some(({ frequency }) => frequency.targets.includes(87))).toBe(true);
    const shore = calls(COAST.at(COAST.length / 2));
    expect(shore.some(({ type }) => type === 'sawtooth')).toBe(true);
    expect(calls({ x: 1e5, z: -1e5 })).toEqual([]);
  });
});
