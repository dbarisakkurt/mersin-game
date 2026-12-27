/** Speech bubbles over the heads of the people around the player. */
import * as THREE from 'three';
import { phrases } from '../data/city';
import type { Phrase, PhraseTopic } from '../data/city/types';
import type { Speaker } from '../entities/pedestrians';
import { getLanguage } from './language';
import { inScreenColors } from './toneCurve';

const BUBBLES = 3;
const SECONDS = 3.2;
/** Extra time to read a long line, per letter beyond the usual ones. */
const SECONDS_PER_LETTER = 0.07;
/** How close the player has to be for someone to talk. */
export const EARSHOT = 13;
const WIDTH = 512;
/** Height of the box with one line in each language; the tail hangs below it. */
const BOX = 132;
const TAIL = 44;
/** Longer texts are split; three lines in each language fit. */
const LINE_LENGTH = 44;
const TURKISH_STEP = 40;
const ENGLISH_STEP = 34;
const HEIGHT = BOX + TAIL + 2 * (TURKISH_STEP + ENGLISH_STEP);

interface Bubble {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  context: CanvasRenderingContext2D;
  left: number;
  /** How long it is shown altogether. */
  seconds: number;
  at: { x: number; z: number };
}

function createBubble(): Bubble {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to draw speech bubbles.');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(inScreenColors(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, fog: false })));
  sprite.name = 'speech-bubble';
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 900;
  sprite.visible = false;
  return { sprite, texture, context, left: 0, seconds: SECONDS, at: { x: 0, z: 0 } };
}

/** Splits a long text into lines of about the same length. */
export function wrapLine(text: string): string[] {
  const count = text.length <= LINE_LENGTH ? 1 : Math.min(3, Math.ceil(text.length / 30));
  const lines: string[] = [];
  let rest = text.split(' ');
  for (let left = count; left > 1; left--) {
    const target = rest.join(' ').length / left;
    let take = 1;
    // Up to the word that brings the line closest to its share
    while (take < rest.length - 1 && Math.abs(rest.slice(0, take + 1).join(' ').length - target) <= Math.abs(rest.slice(0, take).join(' ').length - target)) take++;
    lines.push(rest.slice(0, take).join(' '));
    rest = rest.slice(take);
  }
  return [...lines, rest.join(' ')];
}

/** Sets the largest font up to `size` in which all `lines` fit the bubble; returns the width of the widest. */
function fitFont(c: CanvasRenderingContext2D, lines: readonly string[], style: string, size: number): number {
  const widest = (): number => Math.max(...lines.map((line) => c.measureText(line).width));
  do c.font = `${style} ${size}px "Segoe UI", Roboto, Arial, sans-serif`;
  while (widest() > WIDTH - 60 && --size > 18);
  return widest();
}

/** The Turkish line with its translation below, unless the player reads Turkish. The bubble grows upwards from its tail. */
function write({ context: c, texture }: Bubble, { tr, en }: Phrase): void {
  const [turkish, english] = [wrapLine(tr), getLanguage() === 'tr' ? [] : wrapLine(en)];
  c.clearRect(0, 0, WIDTH, HEIGHT);
  const widest = Math.max(fitFont(c, turkish, '600', 44), fitFont(c, english, 'italic 400', 32));
  const width = Math.min(WIDTH - 8, widest + 52);
  const left = (WIDTH - width) / 2;
  const bottom = HEIGHT - TAIL;
  const top = bottom - BOX - (turkish.length - 1) * TURKISH_STEP - (english.length - 1) * ENGLISH_STEP;
  c.fillStyle = 'rgba(255, 253, 246, 0.96)';
  c.strokeStyle = 'rgba(29, 82, 98, 0.9)';
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(left, top + 6, width, bottom - top - 6, 28);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(WIDTH / 2 - 14, bottom - 2);
  c.lineTo(WIDTH / 2, bottom + 30);
  c.lineTo(WIDTH / 2 + 14, bottom - 2);
  c.fill();
  c.stroke();
  // Covers the outline between the bubble and its tail
  c.fillRect(WIDTH / 2 - 13, bottom - 8, 26, 7);
  c.fillStyle = '#1b2a30';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  fitFont(c, turkish, '600', 44);
  turkish.forEach((line, i) => c.fillText(line, WIDTH / 2, top + 46 + i * TURKISH_STEP));
  c.fillStyle = '#3f6d7c';
  fitFont(c, english, 'italic 400', 32);
  english.forEach((line, i) => c.fillText(line, WIDTH / 2, bottom - 37 - (english.length - 1 - i) * ENGLISH_STEP));
  texture.needsUpdate = true;
}

export class SpeechBubbles {
  private readonly bubbles: Bubble[];
  private untilNext = 2;
  private readonly lastLine = new Map<PhraseTopic, number>();

  constructor(scene: THREE.Scene) {
    this.bubbles = Array.from({ length: BUBBLES }, createBubble);
    scene.add(...this.bubbles.map(({ sprite }) => sprite));
  }

  /** What can be read right now. */
  public get visible(): number {
    return this.bubbles.filter(({ left }) => left > 0).length;
  }

  /** Say something about `speaker.topic`. Returns false when too many people are talking already. */
  public say({ topic, x, y, z }: Speaker): boolean {
    // Two bubbles in one place would cover each other
    if (this.bubbles.some(({ left, at }) => left > 0 && Math.hypot(at.x - x, at.z - z) < 3)) return false;
    const bubble = this.bubbles.find(({ left }) => left <= 0);
    if (!bubble) return false;
    const lines = phrases[topic];
    // Not the same line twice in a row
    const last = this.lastLine.get(topic) ?? -1;
    const line = (last + 1 + Math.floor(Math.random() * Math.max(1, lines.length - 1))) % lines.length;
    this.lastLine.set(topic, line);
    write(bubble, lines[line]);
    bubble.seconds = SECONDS + Math.max(0, lines[line].en.length - LINE_LENGTH) * SECONDS_PER_LETTER;
    bubble.left = bubble.seconds;
    bubble.at = { x, z };
    bubble.sprite.position.set(x, y, z);
    return true;
  }

  /** `speakers` is only asked when someone may start to talk. */
  public update(dt: number, camera: THREE.Vector3, speakers: () => readonly Speaker[]): void {
    this.untilNext -= dt;
    if (this.untilNext <= 0) {
      const around = speakers();
      if (around.length > 0) this.say(around[Math.floor(Math.random() * around.length)]);
      this.untilNext = 2.2 + Math.random() * 3.5;
    }
    for (const bubble of this.bubbles) {
      bubble.left = Math.max(0, bubble.left - dt);
      const { sprite, left, seconds } = bubble;
      sprite.visible = left > 0;
      if (left <= 0) continue;
      sprite.material.opacity = Math.min(1, left / 0.4, (seconds - left) / 0.15);
      // Readable from a few steps away without covering the screen up close
      const height = THREE.MathUtils.clamp(sprite.position.distanceTo(camera) * 0.1, 0.62, 2);
      const scale = height / (BOX + TAIL);
      sprite.scale.set(scale * WIDTH, scale * HEIGHT, 1);
    }
  }

  public clear(): void {
    for (const bubble of this.bubbles) {
      bubble.left = 0;
      bubble.sprite.visible = false;
    }
  }
}
