/** The sound of the city around the player, synthesised and placed left and right. */
import { surfAt } from '../world/build/water';
import { hear, loudness, panOf, type AmbientSound, type Place } from './soundMap';

export interface CitySoundParams {
  dt: number;
  time: number;
  listener: Place;
  cameraYaw: number;
  /** Inside a car everything outside is muffled. */
  inCar: boolean;
  cars: ReadonlyArray<Place & { speed: number; siren: boolean }>;
}

interface Voice {
  gain: GainNode;
  pan: StereoPannerNode;
}

/** Sounds that go on all the time; the others are single calls. */
type Loop = Extract<AmbientSound, 'waves' | 'cicadas' | 'chatter' | 'sizzle'>;
const VOLUME: Record<Loop, number> = { waves: 0.34, cicadas: 0.07, chatter: 0.3, sizzle: 0.2 };
const TRAFFIC_REACH = 75;
const SIREN_REACH = 260;
/** Looking for the nearest sources this often is enough. */
const REFRESH = 0.15;

export class CityAudio {
  private readonly out: GainNode;
  private readonly loops: Record<Loop, Voice>;
  private readonly traffic: Voice;
  private readonly siren: Voice & { tones: OscillatorNode[] };
  private untilRefresh = 0;
  private untilGull = 3;
  private untilChild = 2;
  private untilHorn = 25;

  constructor(private readonly ctx: AudioContext, destination: AudioNode) {
    this.out = ctx.createGain();
    this.out.connect(destination);
    this.loops = {
      waves: this.loop(this.render(5, (_, random) => random() * 2 - 1), 'lowpass', 620),
      cicadas: this.loop(this.renderCicadas(), 'highpass', 2500),
      chatter: this.loop(this.renderChatter(), 'lowpass', 2600),
      sizzle: this.loop(this.renderSizzle(), 'highpass', 2200),
    };
    this.traffic = this.loop(this.renderRumble(), 'lowpass', 260);
    this.siren = this.buildSiren();
  }

  public update({ dt, time, listener, cameraYaw, inCar, cars }: CitySoundParams): void {
    this.untilGull -= dt;
    this.untilChild -= dt;
    this.untilHorn -= dt;
    this.untilRefresh -= dt;
    if (this.untilRefresh > 0) return;
    this.untilRefresh = REFRESH;
    this.out.gain.setTargetAtTime(inCar ? 0.5 : 1, this.ctx.currentTime, 0.3);

    for (const sound of Object.keys(this.loops) as Loop[]) {
      const { place, level } = hear(sound, listener);
      // The surf swells with the breakers one sees
      const swell = sound === 'waves' ? 0.45 + 0.55 * surfAt(time) : 1;
      this.set(this.loops[sound], level * VOLUME[sound] * swell, panOf(listener, place, cameraYaw));
    }
    this.updateTraffic(listener, cameraYaw, cars);
    this.updateSiren(listener, cameraYaw, cars, time);

    if (this.untilGull <= 0) {
      const { place, level } = hear('gulls', listener);
      if (level > 0.02) this.gull(level, panOf(listener, { x: place.x + (Math.random() - 0.5) * 120, z: place.z }, cameraYaw));
      this.untilGull = 3 + Math.random() * 8;
    }
    if (this.untilChild <= 0) {
      const { place, level } = hear('children', listener);
      if (level > 0.02) this.child(level, panOf(listener, place, cameraYaw));
      this.untilChild = 0.5 + Math.random() * 2.2;
    }
    if (this.untilHorn <= 0) {
      const { place, level } = hear('shipHorn', listener);
      if (level > 0.01) this.shipHorn(level, panOf(listener, place, cameraYaw));
      this.untilHorn = 50 + Math.random() * 70;
    }
  }

  private updateTraffic(listener: Place, yaw: number, cars: CitySoundParams['cars']): void {
    let total = 0;
    let pan = 0;
    for (const car of cars) {
      const level = loudness(Math.hypot(car.x - listener.x, car.z - listener.z), TRAFFIC_REACH) * (0.25 + Math.min(1, car.speed / 12));
      total += level;
      pan += level * panOf(listener, car, yaw);
    }
    this.set(this.traffic, Math.min(0.5, total * 0.24), total > 0 ? pan / total : 0);
  }

  private updateSiren(listener: Place, yaw: number, cars: CitySoundParams['cars'], time: number): void {
    let level = 0;
    let pan = 0;
    for (const car of cars) {
      if (!car.siren) continue;
      const one = loudness(Math.hypot(car.x - listener.x, car.z - listener.z), SIREN_REACH);
      if (one > level) [level, pan] = [one, panOf(listener, car, yaw)];
    }
    this.set(this.siren, level * 0.12, pan);
    // Slow wail, and a faster one every other time
    const rate = Math.floor(time / 8) % 2 === 0 ? 0.32 : 1.6;
    const pitch = 720 + 420 * (0.5 + 0.5 * Math.sin(time * rate * Math.PI * 2));
    for (const [i, tone] of this.siren.tones.entries()) tone.frequency.setTargetAtTime(pitch * (1 + i * 0.006), this.ctx.currentTime, 0.06);
  }

  // --- Voices --------------------------------------------------------------------

  private voice(): Voice {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    const pan = this.ctx.createStereoPanner();
    gain.connect(pan);
    pan.connect(this.out);
    return { gain, pan };
  }

  private set({ gain, pan }: Voice, level: number, side: number): void {
    const now = this.ctx.currentTime;
    gain.gain.setTargetAtTime(level, now, 0.2);
    pan.pan.setTargetAtTime(side, now, 0.12);
  }

  private loop(buffer: AudioBuffer, type: BiquadFilterType, frequency: number): Voice {
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const voice = this.voice();
    source.connect(filter);
    filter.connect(voice.gain);
    source.start();
    return voice;
  }

  private buildSiren(): Voice & { tones: OscillatorNode[] } {
    const voice = this.voice();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    filter.connect(voice.gain);
    const tones = [0, 1].map(() => {
      const tone = this.ctx.createOscillator();
      tone.type = 'square';
      tone.connect(filter);
      tone.start();
      return tone;
    });
    return { ...voice, tones };
  }

  /** A short call: a tone gliding through `pitches` while its volume rises and falls. */
  private call(type: OscillatorType, pitches: readonly number[], delay: number, length: number, level: number, side: number): void {
    const { ctx } = this;
    const start = ctx.currentTime + delay;
    const tone = ctx.createOscillator();
    tone.type = type;
    pitches.forEach((pitch, i) => {
      if (i === 0) tone.frequency.setValueAtTime(pitch, start);
      else tone.frequency.linearRampToValueAtTime(pitch, start + (length * i) / (pitches.length - 1));
    });
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(...pitches) * 2.5;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + length * 0.2);
    gain.gain.linearRampToValueAtTime(0.0001, start + length);
    const pan = ctx.createStereoPanner();
    pan.pan.value = side;
    tone.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.out);
    tone.start(start);
    tone.stop(start + length + 0.05);
    tone.onended = () => pan.disconnect();
  }

  private gull(level: number, side: number): void {
    const cries = 2 + Math.floor(Math.random() * 4);
    const pitch = 1150 + Math.random() * 350;
    for (let i = 0; i < cries; i++) this.call('sawtooth', [pitch, pitch * 1.35, pitch * 0.85, pitch * 0.7], i * 0.34, 0.3, level * 0.045, side);
  }

  private child(level: number, side: number): void {
    const pitch = 520 + Math.random() * 420;
    const syllables = 1 + Math.floor(Math.random() * 4);
    for (let i = 0; i < syllables; i++) {
      const at = pitch * (0.9 + Math.random() * 0.35);
      this.call('triangle', [at, at * 1.3, at * 0.95], i * 0.2, 0.17 + Math.random() * 0.15, level * 0.1, side);
    }
  }

  private shipHorn(level: number, side: number): void {
    for (const [delay, length] of [[0, 2.6], [3.4, 1.6]]) {
      for (const pitch of [87, 110, 131]) this.call('sawtooth', [pitch * 0.97, pitch, pitch, pitch * 0.98], delay, length, level * 0.09, side);
    }
  }

  // --- Loops, worked out once ------------------------------------------------------

  private render(seconds: number, sample: (time: number, random: () => number, index: number) => number): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = sample(i / rate, Math.random, i);
    // Fade the seam, so that the loop does not click
    const seam = Math.floor(rate * 0.02);
    for (let i = 0; i < seam; i++) {
      data[i] *= i / seam;
      data[data.length - 1 - i] *= i / seam;
    }
    return buffer;
  }

  private renderRumble(): AudioBuffer {
    let brown = 0;
    return this.render(4, (_, random) => {
      brown = (brown + (random() * 2 - 1) * 0.06) / 1.012;
      return brown * 1.8;
    });
  }

  private renderCicadas(): AudioBuffer {
    // Two insects slightly out of step, each a train of quick clicks
    return this.render(4, (time, random) => {
      const one = Math.sin(time * 2 * Math.PI * 4700) * Math.max(0, Math.sin(time * 2 * Math.PI * 41)) ** 3;
      const two = Math.sin(time * 2 * Math.PI * 5300) * Math.max(0, Math.sin(time * 2 * Math.PI * 47.5)) ** 3;
      return (one * (0.7 + 0.3 * Math.sin(time * Math.PI)) + two * (0.6 + 0.4 * Math.cos(time * Math.PI * 1.5))) * (0.75 + random() * 0.25) * 0.6;
    });
  }

  private renderSizzle(): AudioBuffer {
    let spit = 0;
    return this.render(3, (_, random) => {
      if (random() < 0.0009) spit = 0.5 + random() * 0.5;
      spit *= 0.993;
      return (random() * 2 - 1) * (0.16 + spit);
    });
  }

  /** Several people talking at once: buzzing voices shaped by moving vowels. */
  private renderChatter(): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const speakers = Array.from({ length: 6 }, (_, i) => ({
      pitch: i % 2 ? 105 + i * 7 : 185 + i * 9, phase: 0, left: 0, length: 1, level: 0, vowel: 600, second: 1300, a: 0, b: 0, c: 0, d: 0, bend: 1,
    }));
    return this.render(7, (_, random) => {
      let sum = 0;
      for (const s of speakers) {
        if (s.left <= 0) {
          // The next syllable, or a pause for breath
          s.length = s.left = rate * (0.09 + random() * 0.16);
          s.level = random() < 0.24 ? 0 : 0.4 + random() * 0.6;
          s.vowel = 320 + random() * 480;
          s.second = 950 + random() * 1100;
          s.bend = 0.88 + random() * 0.26;
        }
        s.left--;
        s.phase = (s.phase + (s.pitch * s.bend) / rate) % 1;
        const voice = (s.phase * 2 - 1) * s.level * Math.sin((s.left / s.length) * Math.PI);
        // Two simple resonances, one for each formant
        const f1 = 2 * Math.sin((Math.PI * s.vowel) / rate);
        s.a += f1 * s.b;
        s.b += f1 * (voice - s.a - 0.22 * s.b);
        const f2 = 2 * Math.sin((Math.PI * s.second) / rate);
        s.c += f2 * s.d;
        s.d += f2 * (voice - s.c - 0.2 * s.d);
        sum += s.b * 0.6 + s.d * 0.4;
      }
      return sum * 0.13;
    });
  }
}
