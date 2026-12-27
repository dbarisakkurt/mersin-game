import { CityAudio, type CitySoundParams } from './cityAudio';
import { CrashSound } from './crashSound';
import { EngineSound } from './engineSound';

/**
 * Lightweight procedural Web Audio synthesizer for Mersin street ambience,
 * horn, car door, and footsteps. The engine, crashes and tyres have files of their own.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engine: EngineSound | null = null;

  private crashes: CrashSound | null = null;
  private breezeGain: GainNode | null = null;

  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  private city: CityAudio | null = null;

  private steps = 0;
  public muted = false;
  private unlocked = false;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.45;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Shared white noise buffer
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      this.engine = new EngineSound(ctx, master, noiseBuffer);

      this.crashes = new CrashSound(ctx, master);

      // Gentle coastal sea breeze
      const breezeSrc = ctx.createBufferSource();
      breezeSrc.buffer = noiseBuffer;
      breezeSrc.loop = true;

      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.value = 340;

      const breezeGain = ctx.createGain();
      breezeGain.gain.value = 0.04;

      breezeSrc.connect(breezeFilter);
      breezeFilter.connect(breezeGain);
      breezeGain.connect(master);
      breezeSrc.start();
      this.breezeGain = breezeGain;

      // Horn dual-tone
      const hornGain = ctx.createGain();
      hornGain.gain.value = 0;
      const hornFilter = ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.value = 1600;

      const hornA = ctx.createOscillator();
      hornA.type = 'sawtooth';
      hornA.frequency.value = 415;
      const hornB = ctx.createOscillator();
      hornB.type = 'sawtooth';
      hornB.frequency.value = 515;

      hornA.connect(hornFilter);
      hornB.connect(hornFilter);
      hornFilter.connect(hornGain);
      hornGain.connect(master);
      hornA.start();
      hornB.start();

      this.hornOscA = hornA;
      this.hornOscB = hornB;
      this.hornGain = hornGain;

      this.city = new CityAudio(ctx, master);
      this.unlocked = true;
    } catch {
      // Ignore Web Audio failures gracefully
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  public update(params: {
    dt: number;
    inCar: boolean;
    speedKmh: number;
    throttle: number;
    /** How much the tyres slide and the bodywork scrapes, 0 to 1. */
    skid: number;
    scraping: number;
    /** Of the engine; below 1 for lorries and buses. */
    pitch: number;
    horn: boolean;
    /** Goes up by one whenever a foot of the player comes down. */
    steps: number;
    sprinting: boolean;
    seaProximity: number;
  }): void {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;

    this.engine?.update(params.dt, params.inCar, params.speedKmh, params.throttle, params.pitch);

    this.crashes?.update(params.inCar ? params.skid : 0, params.inCar ? params.scraping : 0, params.speedKmh);

    // Sea breeze swells gently near the waterfront
    if (this.breezeGain) {
      const breezeVol = 0.03 + params.seaProximity * 0.08;
      this.breezeGain.gain.setTargetAtTime(breezeVol, now, 0.25);
    }

    // Horn
    if (this.hornGain && this.hornOscA && this.hornOscB) {
      this.hornGain.gain.setTargetAtTime(params.inCar && params.horn ? 0.13 : 0, now, 0.02);
    }

    // Footsteps
    if (params.steps !== this.steps && !params.inCar) this.playFootstep(params.sprinting);
    this.steps = params.steps;
  }

  /** What the city around the player sounds like. */
  public updateCity(params: CitySoundParams): void {
    this.city?.update(params);
  }

  public playDoor(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** The starter turns the engine over a few times before it catches. */
  public playStarter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    gain.gain.setValueAtTime(0.001, now);
    for (let i = 0; i < 5; i++) {
      const at = now + i * 0.085;
      osc.frequency.setValueAtTime(92, at);
      osc.frequency.linearRampToValueAtTime(128, at + 0.075);
      gain.gain.setValueAtTime(0.15, at);
      gain.gain.exponentialRampToValueAtTime(0.03, at + 0.08);
    }
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  /** `strength` from 0 to 1, `pan` from -1 on the left to 1 on the right. */
  public playCrash(strength: number, pan = 0): void {
    if (!this.muted) this.crashes?.play(strength, pan);
  }

  /** Something heavy falls into the water. */
  public playSplash(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.12);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** The alarm of a car that is broken into: a few seconds of two tones. */
  public playAlarm(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    gain.gain.value = 0;
    for (let i = 0; i < 12; i++) {
      osc.frequency.setValueAtTime(i % 2 ? 760 : 980, now + i * 0.24);
      gain.gain.setTargetAtTime(0.05, now + i * 0.24, 0.008);
      gain.gain.setTargetAtTime(0, now + i * 0.24 + 0.17, 0.012);
    }
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 3);
  }

  /** A few notes for the missions: rising when something is won, falling when it is lost. */
  public playJingle(kind: 'found' | 'won' | 'lost'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = { found: [659, 988], won: [523, 659, 784, 1047], lost: [392, 294] }[kind];
    notes.forEach((note, i) => {
      const at = this.ctx!.currentTime + i * 0.12;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = note;
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(at);
      osc.stop(at + 0.32);
    });
  }

  public playTrafficHorn(intensity = 1, pan = 0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const clamped = Math.min(1, Math.max(0.08, intensity));
    const now = this.ctx.currentTime;
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0.001, now);
    out.gain.exponentialRampToValueAtTime(0.085 * clamped, now + 0.025);
    out.gain.setValueAtTime(0.085 * clamped, now + 0.2);
    out.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      out.connect(panner);
      panner.connect(this.masterGain);
    } else {
      out.connect(this.masterGain);
    }
    for (const freq of [392, 494]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(out);
      osc.start(now);
      osc.stop(now + 0.33);
    }
  }

  private playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const pitch = (sprinting ? 118 : 96) + (Math.random() - 0.5) * 20;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    gain.gain.setValueAtTime(sprinting ? 0.12 : 0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }
}
