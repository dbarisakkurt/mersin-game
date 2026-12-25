/**
 * The player's car as heard from just outside it: a small four-cylinder engine
 * with an automatic gearbox, tyres on asphalt and the wind. The engine is a
 * recording made at start-up: every ignition is a dull thump with a little
 * noise, rung through the exhaust. A few of them at different revs are
 * blended, so none has to be sped up so far that it sounds like a toy.
 */
const IDLE = 820;
const REDLINE = 5200;
/** Revs per km/h in each gear. */
const GEARS = [118, 66, 44, 33, 26];
/** Revs of the recordings. */
const RECORDED = [820, 1500, 2500, 3900];

export interface EngineState {
  gear: number;
  rpm: number;
}

/** Gear and revs that an automatic settles on at this speed, coming from `gear`. */
export function engineAt(speedKmh: number, throttle: number, gear: number): EngineState {
  const speed = Math.abs(speedKmh);
  const load = Math.max(0, Math.min(1, Math.abs(throttle)));
  let next = Math.max(0, Math.min(GEARS.length - 1, gear));
  // Far enough apart that it never hunts between two gears
  while (next < GEARS.length - 1 && speed * GEARS[next] > 2300 + load * 1300) next++;
  while (next > 0 && speed * GEARS[next] < 1150 + load * 350) next--;
  // The converter slips when pulling away
  const slip = next === 0 ? load * 900 * Math.max(0, 1 - speed / 22) : 0;
  return { gear: next, rpm: Math.min(REDLINE, Math.max(IDLE, speed * GEARS[next]) + slip) };
}

/** How loud each recording is at these revs; neighbours fade into each other at equal power. */
export function blend(rpm: number): number[] {
  const last = RECORDED.length - 1;
  const above = RECORDED.findIndex((recorded) => recorded >= rpm);
  if (above === 0 || above === -1) return RECORDED.map((_, i) => (i === (above === 0 ? 0 : last) ? 1 : 0));
  const share = (rpm - RECORDED[above - 1]) / (RECORDED[above] - RECORDED[above - 1]);
  return RECORDED.map((_, i) => (i === above ? Math.sin((share * Math.PI) / 2) : i === above - 1 ? Math.cos((share * Math.PI) / 2) : 0));
}

/** One loop of the engine at fixed revs, without a click where it starts again. */
export function renderEngine(rpm: number, rate: number): Float32Array<ArrayBuffer> {
  let seed = rpm;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  // Four strokes: every cylinder fires once in two turns
  const cycles = Math.round((rpm / 120) * 1.8);
  const length = Math.round((cycles * 120 * rate) / rpm);
  const raw = new Float32Array(length);
  const firing = length / (cycles * 4);
  const cylinders = [1, 0.9, 1.05, 0.94];
  for (let i = 0; i < cycles * 4; i++) {
    // No two ignitions are alike, least of all when idling
    const loose = rpm < 1000 ? 0.05 : 0.018;
    const start = Math.round((i + (random() - 0.5) * loose) * firing);
    const strength = cylinders[i % 4] * (1 + (random() - 0.5) * loose * 5);
    const ring = Math.round(rate * 0.03);
    for (let n = 0; n < ring; n++) {
      const time = n / rate;
      const push = Math.min(1, time / 0.0012) * Math.exp(-time / 0.0028);
      raw[(start + n + length) % length] += strength * (push + (random() - 0.5) * 0.35 * Math.exp(-time / 0.007));
    }
  }
  // One hears how quickly the flow of gas changes, not the flow itself
  const flow = raw.map((value, n) => value - raw[(n + length - 1) % length]);
  // Exhaust and body: a few damped resonances. The second pass starts where the first ended.
  const out = new Float32Array(length);
  for (const [frequency, damping, level] of [[90, 60, 2.2], [165, 100, 1.5], [310, 190, 0.75], [560, 380, 0.34], [1150, 900, 0.1]]) {
    const r = Math.exp((-Math.PI * damping) / rate);
    const a = 2 * r * Math.cos((2 * Math.PI * frequency) / rate);
    let [one, two] = [0, 0];
    for (let pass = 0; pass < 2; pass++) {
      for (let n = 0; n < length; n++) {
        const value = flow[n] - flow[(n + length - 2) % length] + a * one - r * r * two;
        two = one;
        one = value;
        if (pass === 1) out[n] += value * (1 - r) * level;
      }
    }
  }
  const mean = out.reduce((sum, value) => sum + value, 0) / length;
  const power = Math.sqrt(out.reduce((sum, value) => sum + (value - mean) ** 2, 0) / length);
  return out.map((value) => Math.tanh(((value - mean) / power) * 0.24));
}

export class EngineSound {
  private readonly loops: Array<{ source: AudioBufferSourceNode; gain: GainNode; rpm: number }>;
  private readonly tone: BiquadFilterNode;
  private readonly engine: GainNode;
  private readonly tyres: GainNode;
  private readonly wind: GainNode;
  private state: EngineState = { gear: 0, rpm: IDLE };
  private rpm = IDLE;
  private load = 0;
  /** Seconds left of a gear change, with the foot off the pedal. */
  private shifting = 0;

  constructor(private readonly ctx: AudioContext, out: AudioNode, noise: AudioBuffer) {
    this.engine = ctx.createGain();
    this.engine.gain.value = 0;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 400;
    this.tone.Q.value = 0.4;
    this.tone.connect(this.engine).connect(out);
    this.loops = RECORDED.map((rpm) => {
      const samples = renderEngine(rpm, ctx.sampleRate);
      const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      buffer.copyToChannel(samples, 0);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.tone);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      source.start();
      return { source, gain, rpm };
    });
    const hiss = (type: BiquadFilterType, frequency: number): GainNode => {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = 0.3;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(out);
      source.start();
      return gain;
    };
    this.tyres = hiss('lowpass', 420);
    this.wind = hiss('bandpass', 900);
  }

  /** `pitch` below 1 is a bigger engine. */
  update(dt: number, running: boolean, speedKmh: number, throttle: number, pitch = 1): void {
    const next = engineAt(speedKmh, throttle, this.state.gear);
    if (next.gear !== this.state.gear) this.shifting = 0.22;
    this.state = next;
    this.shifting = Math.max(0, this.shifting - dt);
    const load = this.shifting > 0 ? 0.1 : Math.abs(throttle);
    // Heavy flywheel: revs and load follow the pedal with a delay
    this.rpm += (next.rpm - this.rpm) * (1 - Math.exp(-dt * 7));
    this.load += (load - this.load) * (1 - Math.exp(-dt * 9));

    const now = this.ctx.currentTime;
    const revs = (this.rpm - IDLE) / (REDLINE - IDLE);
    const levels = blend(this.rpm);
    this.loops.forEach(({ source, gain, rpm }, i) => {
      source.playbackRate.setTargetAtTime((this.rpm / rpm) * pitch, now, 0.03);
      gain.gain.setTargetAtTime(levels[i], now, 0.03);
    });
    this.tone.frequency.setTargetAtTime(260 + this.load * 620 + revs * 900, now, 0.05);
    this.engine.gain.setTargetAtTime(running ? 0.16 + this.load * 0.15 + revs * 0.08 : 0, now, running ? 0.08 : 0.2);
    const pace = running ? Math.min(1, Math.abs(speedKmh) / 110) : 0;
    this.tyres.gain.setTargetAtTime(pace ** 1.3 * 0.16, now, 0.12);
    this.wind.gain.setTargetAtTime(pace ** 2.4 * 0.05, now, 0.2);
  }
}
