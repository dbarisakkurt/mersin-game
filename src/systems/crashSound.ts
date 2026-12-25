/**
 * Crashes as heard from the street. Like the engine they are recorded once at
 * start-up instead of being played by a few oscillators: a blow is a dull
 * thump of the whole body, dozens of small impacts that ring through the
 * panels while they fold, a burst of tearing metal, and after a hard one glass
 * and parts that rain on the asphalt.
 */

export type CrashKind = 'bump' | 'crash' | 'wreck';

/** Resonances of a car body in Hz, how quickly they fade (per second) and how loud they are. */
const PANELS: ReadonlyArray<readonly [frequency: number, fade: number, level: number]> = [
  [88, 26, 1.5], [141, 30, 1.3], [217, 34, 1.1], [331, 38, 0.95], [478, 44, 0.8], [702, 52, 0.62], [1033, 60, 0.5], [1487, 74, 0.36], [2210, 95, 0.26], [3170, 120, 0.17],
];

interface Recipe {
  seconds: number;
  /** Folds in the metal, and how long the crumpling takes. */
  folds: number;
  crumple: number;
  tearing: number;
  /** Splinters of glass and pieces that fall on the road. */
  shards: number;
  pieces: number;
}

const RECIPES: Record<CrashKind, Recipe> = {
  bump: { seconds: 0.55, folds: 5, crumple: 0.05, tearing: 0.12, shards: 0, pieces: 0 },
  crash: { seconds: 1.3, folds: 34, crumple: 0.2, tearing: 0.5, shards: 14, pieces: 3 },
  wreck: { seconds: 2.4, folds: 80, crumple: 0.42, tearing: 0.85, shards: 90, pieces: 9 },
};

function randomFrom(seed: number): () => number {
  let state = (seed * 48271 + 11) % 2147483647;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Rings `input` through a damped resonance and adds the result to `out`. */
function ring(input: Float32Array, out: Float32Array, rate: number, frequency: number, fade: number, level: number): void {
  const r = Math.exp(-fade / rate);
  const a = 2 * r * Math.cos((2 * Math.PI * frequency) / rate);
  const gain = level * Math.sin((2 * Math.PI * frequency) / rate);
  let [one, two] = [0, 0];
  for (let n = 0; n < input.length; n++) {
    const value = input[n] * gain + a * one - r * r * two;
    two = one;
    one = value;
    out[n] += value;
  }
}

/** Brings the loudest sample to `peak`, with gently rounded tops. */
function level(samples: Float32Array<ArrayBuffer>, peak: number, drive = 1.6): Float32Array<ArrayBuffer> {
  const loudest = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 1e-6);
  const top = Math.tanh(drive);
  return samples.map((value) => (Math.tanh((value / loudest) * drive) / top) * peak);
}

/** One crash; every `seed` is a different one. */
export function renderCrash(kind: CrashKind, seed: number, rate: number): Float32Array<ArrayBuffer> {
  const { seconds, folds, crumple, tearing, shards, pieces } = RECIPES[kind];
  const random = randomFrom(seed + folds);
  const length = Math.round(seconds * rate);
  const out = new Float32Array(length);
  const blows = new Float32Array(length);

  // Folding metal: the first blow is the hardest, the rest follow closer or further behind
  for (let i = 0; i < folds; i++) {
    const at = i === 0 ? 0 : -Math.log(1 - random() * 0.98) * crumple * 0.45;
    const start = Math.floor(at * rate);
    const strength = (i === 0 ? 1 : 0.55 * random() + 0.1) * Math.exp(-at / (crumple * 1.2));
    const width = Math.round(rate * (0.0006 + random() * 0.0022));
    for (let n = 0; n < width * 3 && start + n < length; n++) blows[start + n] += strength * (random() * 2 - 1) * Math.exp(-n / width);
  }
  for (const [frequency, fade, loud] of PANELS) ring(blows, out, rate, frequency * (0.92 + random() * 0.16), fade, loud);

  // The weight of the car, and metal that tears
  let dull = 0;
  let last = 0;
  for (let n = 0; n < length; n++) {
    const time = n / rate;
    const noise = random() * 2 - 1;
    dull += (noise - dull) * 0.05;
    const thump = Math.sin(2 * Math.PI * (38 * time + 2.4 * (1 - Math.exp(-time * 24)))) * Math.exp(-time * 15) * 1.1 + dull * Math.exp(-time * 20) * 2.2;
    const rough = 0.55 + 0.45 * Math.sin(2 * Math.PI * 47 * time + 3 * Math.sin(2 * Math.PI * 13 * time));
    const tear = (noise - last * 0.6) * rough * tearing * Math.min(1, time / 0.004) * Math.exp(-time / (crumple * 0.55));
    last = noise;
    out[n] += thump + tear * 0.55;
  }

  const ping = (at: number, frequency: number, fade: number, loud: number): void => {
    const start = Math.floor(at * rate);
    const step = (2 * Math.PI * frequency) / rate;
    for (let n = 0; start + n < length && n < (rate * 6) / fade; n++) out[start + n] += Math.sin(step * n) * Math.exp((-n * fade) / rate) * loud;
  };
  // Glass bursts at once and keeps trickling; heavier pieces bounce
  for (let i = 0; i < shards; i++) {
    const at = 0.03 + random() ** 2.6 * (seconds - 0.4);
    ping(at, 2600 + random() * 5200, 55 + random() * 110, (0.05 + random() * 0.13) * Math.exp(-at * 1.1));
  }
  for (let i = 0; i < pieces; i++) {
    let at = 0.22 + random() * (seconds - 0.8);
    const tone = 420 + random() * 1300;
    for (let bounce = 0, loud = 0.16; bounce < 4; bounce++, loud *= 0.55, at += 0.13 * 0.6 ** bounce) {
      ping(at, tone, 32, loud);
      ping(at, tone * 2.76, 50, loud * 0.5);
    }
  }

  const fade = Math.round(rate * 0.08);
  for (let n = 0; n < fade; n++) out[length - 1 - n] *= n / fade;
  return level(out, 0.95);
}

/** Loop of rubber sliding over asphalt: it sticks and slips several hundred times a second, never quite evenly. */
export function renderSkid(rate: number): Float32Array<ArrayBuffer> {
  const random = randomFrom(77);
  const seconds = 1.5;
  const length = Math.round(seconds * rate);
  const out = new Float32Array(length);
  // Whole numbers of waves in the loop, so that it has no seam
  for (const [base, loud] of [[742, 1], [988, 0.55], [1484, 0.42], [2226, 0.2]] as const) {
    const waves = Math.round(base * seconds);
    const [one, two] = [random() * 6.3, random() * 6.3];
    for (let n = 0; n < length; n++) {
      const turn = (n / length) * 2 * Math.PI;
      const wobble = 5 * Math.sin(turn * 7 + one) + 2.4 * Math.sin(turn * 17 + two) + 1.1 * Math.sin(turn * 41);
      out[n] += Math.sin(turn * waves + wobble) * loud * (0.75 + 0.25 * Math.sin(turn * 11 + two));
    }
  }
  const noise = new Float32Array(length).map(() => random() * 2 - 1);
  const hiss = noise.map((value, n) => value - noise[(n + length - 2) % length]);
  return level(out.map((value, n) => value + hiss[n] * 0.35), 0.8, 1.2);
}

/** Loop of bodywork dragged along a wall. */
export function renderScrape(rate: number): Float32Array<ArrayBuffer> {
  const random = randomFrom(191);
  const length = Math.round(rate * 1.2);
  const grit = new Float32Array(length);
  for (let n = 0; n < length; n++) if (random() < 900 / rate) grit[n] = (random() * 2 - 1) * (random() < 0.06 ? 3 : 1);
  // Twice through the resonances: the second time starts where the first one ended
  const twice = new Float32Array(length * 2);
  twice.set(grit);
  twice.set(grit, length);
  const rung = new Float32Array(length * 2);
  for (const [frequency, fade, loud] of PANELS.slice(3)) ring(twice, rung, rate, frequency * 1.3, fade * 3, loud);
  return level(rung.slice(length), 0.8);
}

/** What a blow of this strength, 0 to 1, sounds like. */
export const crashKind = (strength: number): CrashKind => (strength < 0.24 ? 'bump' : strength < 0.62 ? 'crash' : 'wreck');

const TAKES = 3;

export class CrashSound {
  private readonly takes: Record<CrashKind, AudioBuffer[]>;
  private readonly skid: GainNode;
  private readonly skidSource: AudioBufferSourceNode;
  private readonly scrape: GainNode;
  private next = 0;

  constructor(private readonly ctx: AudioContext, private readonly out: AudioNode) {
    const record = (samples: Float32Array<ArrayBuffer>): AudioBuffer => {
      const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      buffer.copyToChannel(samples, 0);
      return buffer;
    };
    const takes = (kind: CrashKind): AudioBuffer[] => Array.from({ length: TAKES }, (_, i) => record(renderCrash(kind, i * 37 + 5, ctx.sampleRate)));
    this.takes = { bump: takes('bump'), crash: takes('crash'), wreck: takes('wreck') };
    const loop = (samples: Float32Array<ArrayBuffer>): [AudioBufferSourceNode, GainNode] => {
      const source = ctx.createBufferSource();
      source.buffer = record(samples);
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(out);
      source.start();
      return [source, gain];
    };
    [this.skidSource, this.skid] = loop(renderSkid(ctx.sampleRate));
    [, this.scrape] = loop(renderScrape(ctx.sampleRate));
  }

  /** `strength` from 0 to 1, `pan` from -1 on the left to 1 on the right. */
  play(strength: number, pan = 0): void {
    const kind = crashKind(strength);
    // Never the same recording twice in a row
    const take = this.takes[kind][this.next++ % TAKES];
    const source = this.ctx.createBufferSource();
    source.buffer = take;
    source.playbackRate.value = 0.92 + ((this.next * 7) % 5) * 0.04;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.3 + Math.min(1, strength) * 0.95;
    source.connect(gain);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.7, Math.min(0.7, pan));
      gain.connect(panner).connect(this.out);
    } else gain.connect(this.out);
    source.start();
  }

  /** `skid` and `scrape` from 0 to 1. */
  update(skid: number, scrape: number, speedKmh: number): void {
    const now = this.ctx.currentTime;
    this.skid.gain.setTargetAtTime(skid * 0.2, now, skid > 0 ? 0.05 : 0.09);
    this.skidSource.playbackRate.setTargetAtTime(0.82 + Math.min(1, Math.abs(speedKmh) / 120) * 0.3, now, 0.1);
    this.scrape.gain.setTargetAtTime(scrape * 0.4, now, 0.04);
  }
}
