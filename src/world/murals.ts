/**
 * The murals of Tuval Evleri: free copies of famous paintings that Nazife
 * Bilgin Hazar painted on the end walls of the Akbelen housing estate. They
 * are drawn here from scratch, in metres on the wall: x runs from the middle of
 * the wall to the right and y down from the roof.
 */
import * as THREE from 'three';
import type { MuralId } from '../data/city/types';
import { seeded } from './cityBlocks';

/** The end wall of a house. */
export const MURAL_WALL = { width: 11.6, height: 9 } as const;
const [HALF, HEIGHT] = [MURAL_WALL.width / 2, MURAL_WALL.height];

type Context = CanvasRenderingContext2D;
type Dot = readonly [x: number, y: number];

/** Smooth outline through the middles between the points. */
function trace(c: Context, points: readonly Dot[], closed: boolean): void {
  const middle = (a: Dot, b: Dot): Dot => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const last = points.length - 1;
  c.beginPath();
  c.moveTo(...(closed ? middle(points[last], points[0]) : points[0]));
  for (let i = closed ? 0 : 1; i <= (closed ? last : last - 1); i++) {
    c.quadraticCurveTo(...points[i], ...middle(points[i], points[(i + 1) % points.length]));
  }
  if (!closed) c.lineTo(...points[last]);
}

function line(c: Context, points: readonly Dot[], color: string, width: number): void {
  trace(c, points, false);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function oval(c: Context, x: number, y: number, rx: number, ry: number, color: string, turn = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

interface Brush {
  /** Tones of the strokes laid over the first coat. */
  tones?: readonly string[];
  /** Direction of the strokes in radians. */
  angle?: number;
  outline?: string;
}

/** Loose strokes over an area, inside whatever is clipped. */
function strokes(c: Context, [x0, y0, x1, y1]: readonly number[], tones: readonly string[], angle: number, seed: number): void {
  const count = Math.min(420, 30 + (x1 - x0) * (y1 - y0) * 14);
  c.globalAlpha = 0.3;
  for (let i = 0; i < count; i++) {
    const at = (k: number): number => seeded(seed + i * 1.37 + k * 0.193);
    const [x, y] = [x0 + at(1) * (x1 - x0), y0 + at(2) * (y1 - y0)];
    const turn = angle + (at(3) - 0.5) * 0.7;
    const reach = 0.12 + at(4) * 0.35;
    const [dx, dy] = [Math.cos(turn) * reach, Math.sin(turn) * reach];
    line(c, [[x - dx, y - dy], [x + dy * 0.2, y - dx * 0.2], [x + dx, y + dy]], tones[Math.floor(at(5) * tones.length)], 0.04 + at(6) * 0.09);
  }
  c.globalAlpha = 1;
}

/** One painted area: first coat, brush strokes and outline. */
function form(c: Context, points: readonly Dot[], color: string, { tones, angle = 0.9, outline }: Brush = {}): void {
  trace(c, points, true);
  c.fillStyle = color;
  c.fill();
  if (tones) {
    c.save();
    c.clip();
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    strokes(c, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], tones, angle, xs[0] * 7 + ys[0] * 3);
    c.restore();
  }
  if (!outline) return;
  trace(c, points, true);
  c.strokeStyle = outline;
  c.lineWidth = 0.045;
  c.stroke();
}

function field(c: Context, x0: number, y0: number, x1: number, y1: number, color: string, tones: readonly string[], angle = 0.4): void {
  c.save();
  c.beginPath();
  c.rect(x0, y0, x1 - x0, y1 - y0);
  c.fillStyle = color;
  c.fill();
  c.clip();
  for (let i = 0; i < 3; i++) strokes(c, [x0, y0, x1, y1], tones, angle, x0 + i * 97);
  c.restore();
}

function signature(c: Context, text: string, x: number, y: number, color: string): void {
  c.fillStyle = color;
  c.font = 'italic 700 0.34px "Comic Sans MS", "Segoe Print", cursive';
  c.textAlign = 'center';
  c.fillText(text, x, y, 4.4);
}

const mirror = (points: readonly Dot[], axis = 0): Dot[] => points.map(([x, y]): Dot => [2 * axis - x, y]);

function eye(c: Context, x: number, y: number, size: number, iris: string, look = 0): void {
  form(c, [[x - size, y], [x - size * 0.3, y - size * 0.6], [x + size * 0.6, y - size * 0.45], [x + size, y + size * 0.05], [x + size * 0.3, y + size * 0.5], [x - size * 0.5, y + size * 0.4]], '#f3ece0');
  oval(c, x + look * size, y, size * 0.42, size * 0.45, iris);
  oval(c, x + look * size, y, size * 0.2, size * 0.22, '#100d0d');
  oval(c, x + look * size + size * 0.14, y - size * 0.15, size * 0.09, size * 0.09, '#ffffff');
  line(c, [[x - size * 1.05, y + size * 0.02], [x - size * 0.3, y - size * 0.62], [x + size * 0.6, y - size * 0.5], [x + size * 1.05, y + size * 0.05]], '#1e1512', size * 0.17);
}

/** Soft shadow or blush; `color` is "r, g, b". */
function glow(c: Context, x: number, y: number, radius: number, color: string, strength: number): void {
  const gradient = c.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${color}, ${strength})`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  c.fillStyle = gradient;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** Paints a figure that ends at the lower edge of its background. */
function above(c: Context, y: number, paint: () => void): void {
  c.save();
  c.beginPath();
  c.rect(-HALF, 0, HALF * 2, y);
  c.clip();
  paint();
  c.restore();
}

/** Five petals around a yellow heart. */
function blossom(c: Context, x: number, y: number, size: number, petal: string, turn: number): void {
  for (let i = 0; i < 5; i++) {
    const a = turn + (i * Math.PI * 2) / 5;
    oval(c, x + Math.cos(a) * size * 0.55, y + Math.sin(a) * size * 0.55, size * 0.52, size * 0.4, i % 2 ? petal : '#fffaf4', a);
  }
  oval(c, x, y, size * 0.2, size * 0.2, '#d9a63a');
}

/** Girl with a Pearl Earring, on black between red bands. */
function paintPearl(c: Context): void {
  field(c, -4.95, 0, 4.95, 6.25, '#17191f', ['#22304a', '#0c0d11', '#2b2a30', '#1b2738']);
  above(c, 6.25, () => {
    form(c, [[-2.2, 6.7], [-1.95, 5.6], [-1.2, 4.9], [-0.2, 4.45], [1, 4.35], [2.1, 4.95], [2.6, 5.9], [2.7, 6.7]], '#8a7430', { tones: ['#d8b545', '#4c4224', '#b89636', '#2b281f'], angle: 1.2 });
    form(c, [[0.6, 4.5], [1.7, 4.7], [2.5, 5.7], [2.7, 6.7], [1.2, 6.7], [0.9, 5.5]], '#25241f', { tones: ['#4c4224', '#111214', '#6d5c2b'], angle: 1.3 });
    form(c, [[-0.95, 4], [0.45, 3.2], [0.85, 4.2], [0.2, 4.8], [-0.9, 5.1]], '#c08a5c', { tones: ['#8a5a3a', '#d9a878'] });
    form(c, [[-1.35, 5.3], [-0.7, 4.75], [0.2, 4.2], [0.95, 3.85], [1.15, 4.25], [0.1, 4.8], [-0.85, 5.4]], '#eceae2', { tones: ['#ffffff', '#b9bcc0'], angle: -0.6 });
    // Head, three quarters to the left
    form(c, [[-1.5, 1.7], [-1.7, 2.3], [-1.68, 2.9], [-1.66, 3.4], [-1.55, 3.9], [-1.2, 4.35], [-0.7, 4.35], [0.1, 3.85], [0.65, 3], [0.7, 1.9], [-0.4, 1.4]], '#e8b98c', { tones: ['#f6d7ae', '#d99a68', '#efc79b', '#c9895c'], angle: 1.2 });
    c.save();
    trace(c, [[-1.7, 2.3], [-1.55, 3.9], [-1.2, 4.35], [-0.7, 4.35], [0.1, 3.85], [0.65, 3], [0.7, 1.9]], true);
    c.clip();
    glow(c, 0.5, 3.4, 1.35, '110, 62, 38', 0.75);
    glow(c, -0.4, 4.5, 0.8, '110, 62, 38', 0.6);
    glow(c, -0.95, 3.15, 0.5, '255, 236, 205', 0.5);
    c.restore();
    form(c, [[0.22, 2.7], [0.55, 2.6], [0.6, 3.1], [0.35, 3.35], [0.2, 3.05]], '#cf9266', { outline: '#8a5233' });
    eye(c, -1.36, 2.62, 0.2, '#566873', -0.25);
    eye(c, -0.52, 2.58, 0.27, '#566873', -0.25);
    line(c, [[-1.66, 2.3], [-1.4, 2.22], [-1.18, 2.32]], '#8a5b3c', 0.05);
    line(c, [[-0.85, 2.27], [-0.5, 2.12], [-0.12, 2.28]], '#8a5b3c', 0.06);
    line(c, [[-1.12, 2.5], [-1.2, 2.95], [-1.42, 3.2], [-1.2, 3.3], [-1, 3.22]], '#a86842', 0.06);
    form(c, [[-1.5, 3.68], [-1.25, 3.56], [-0.8, 3.66], [-0.95, 3.88], [-1.3, 3.94]], '#c23a35', { outline: '#7c211f' });
    line(c, [[-1.46, 3.72], [-1.2, 3.75], [-0.84, 3.68]], '#6d1918', 0.035);
    oval(c, -1.2, 3.84, 0.1, 0.03, '#f0a79b');
    // Turban with the long yellow tail
    form(c, [[0.35, 0.6], [1.2, 0.75], [1.7, 2.1], [2.15, 3.7], [2.45, 5.1], [1.9, 5.45], [1.45, 4.3], [1.1, 2.6]], '#dcb65a', { tones: ['#f6e2a0', '#b98a35', '#efd07c', '#8f6a2b'], angle: 1.35 });
    form(c, [[1.95, 4.3], [2.4, 4.4], [2.6, 5.5], [2.05, 5.6]], '#2f79b8', { tones: ['#6fb0de', '#1d4f86'], angle: 1.4 });
    form(c, [[-1.72, 2.3], [-1.78, 1.6], [-1.2, 0.85], [-0.2, 0.55], [0.85, 0.8], [1.2, 1.6], [0.95, 2.45], [0.4, 2.1], [-0.6, 1.85], [-1.2, 1.95]], '#2f7fc0', { tones: ['#7cc0e8', '#1c5491', '#4a9bd6', '#184272'], angle: -0.5 });
    form(c, [[-0.5, 0.7], [-0.25, 0.3], [0.5, 0.15], [1.15, 0.4], [1.25, 0.95], [0.5, 0.85]], '#e3bf66', { tones: ['#fbe9b0', '#b98a35'], angle: 0.4 });
    oval(c, 0.48, 3.62, 0.16, 0.2, '#c9ced2');
    oval(c, 0.43, 3.55, 0.06, 0.08, '#ffffff');
  });
  signature(c, 'Johannes Vermeer', 0, 6.7, '#4f8fe0');
}

/** Frida Kahlo with roses in her hair, on green with white blossoms. */
function paintFrida(c: Context): void {
  field(c, -HALF, 0, HALF, 6, '#2c7a35', ['#1d5a28', '#3f9a45', '#54ad4e', '#17471f']);
  for (let i = 0; i < 46; i++) {
    const [x, y] = [(seeded(i + 0.2) - 0.5) * 11.2, 0.3 + seeded(i + 40.7) * 5.4];
    if (Math.abs(x) < 2.1) continue;
    for (const turn of [0.5, 2.4]) oval(c, x + Math.cos(turn + i) * 0.3, y + Math.sin(turn + i) * 0.3, 0.2, 0.09, i % 2 ? '#8fce6d' : '#63b256', turn + i);
    blossom(c, x, y, 0.2 + seeded(i + 9.1) * 0.13, i % 3 ? '#fbeef0' : '#f3b7bd', i);
  }
  above(c, 6, () => {
    // Shawl, blouse and necklace
    form(c, [[-2.7, 6.4], [-2.55, 4.9], [-1.7, 4.1], [-0.6, 3.75], [0.6, 3.75], [1.7, 4.1], [2.55, 4.9], [2.7, 6.4]], '#191a26', { tones: ['#2a2d42', '#0e0f16', '#363850'], angle: 1.3 });
    form(c, [[-0.55, 3.3], [0.55, 3.3], [0.75, 4.1], [0.55, 4.7], [-0.55, 4.7], [-0.75, 4.1]], '#c98356', { tones: ['#dd9f70', '#a9663f'], angle: 1.4 });
    form(c, [[-0.8, 4.55], [0, 4.7], [0.8, 4.55], [0.85, 5], [0, 5.1], [-0.85, 5]], '#b72b27', { tones: ['#e25a40', '#7c1919'] });
    for (const side of [-1, 1]) {
      form(c, [[side * 0.75, 4.9], [side * 0.95, 5.3], [side * 1.25, 6.4], [side * 0.55, 6.4]], '#e8bd3b', { tones: ['#f7dc74', '#c0632c'], angle: 1.4 });
    }
    for (let i = 0; i <= 16; i++) {
      const t = i / 8 - 1;
      oval(c, t * 0.72, 4.45 - t * t * 0.55, 0.075, 0.075, i % 2 ? '#efe3bf' : '#c9b27c');
      oval(c, t * 0.62, 5.15 - t * t * 1.1, 0.075, 0.075, i % 2 ? '#efe3bf' : '#c9b27c');
    }
    oval(c, 0, 5.3, 0.26, 0.26, '#efe3bf');
    oval(c, 0, 5.3, 0.13, 0.13, '#b9573f');
    // Hair behind the face
    form(c, [[-1.05, 2.9], [-1.3, 2], [-1.15, 1.05], [-0.5, 0.65], [0.5, 0.65], [1.15, 1.05], [1.3, 2], [1.05, 2.9], [0, 2.4]], '#17131a', { tones: ['#332b38', '#0a080c'], angle: 1.2 });
    form(c, [[-0.98, 2.1], [-0.9, 1.35], [-0.4, 1.02], [0.4, 1.02], [0.9, 1.35], [0.98, 2.1], [0.88, 2.95], [0.5, 3.6], [0, 3.82], [-0.5, 3.6], [-0.88, 2.95]], '#d9976a', { tones: ['#eab48a', '#c67f52', '#e0a377'], angle: 1.5 });
    glow(c, 0.75, 2.8, 0.7, '140, 70, 42', 0.4);
    for (const side of [-1, 1]) {
      oval(c, side * 0.98, 2.4, 0.11, 0.24, '#c67f52');
      glow(c, side * 0.55, 2.75, 0.4, '214, 74, 60', 0.45);
      eye(c, side * 0.42, 2.12, 0.2, '#3a2115');
      form(c, [[0, 1.84], [side * 0.3, 1.66], [side * 0.62, 1.68], [side * 0.8, 1.86], [side * 0.5, 1.8], [side * 0.2, 1.88]], '#1a1113');
      line(c, [[side * 1, 2.7], [side * 1.02, 3], [side * 1, 3.25]], '#e8d8a8', 0.07);
      oval(c, side * 1, 3.32, 0.09, 0.13, '#e59aa0');
    }
    line(c, [[-0.09, 2.05], [-0.12, 2.5], [-0.2, 2.66], [0, 2.74], [0.2, 2.66], [0.12, 2.5]], '#9c5b38', 0.045);
    form(c, [[-0.36, 3.08], [-0.12, 2.97], [0, 3.02], [0.12, 2.97], [0.36, 3.08], [0.12, 3.27], [-0.12, 3.27]], '#b9262b', { outline: '#6f1518' });
    line(c, [[-0.32, 3.09], [0, 3.12], [0.32, 3.09]], '#6f1518', 0.03);
    // Roses in the hair
    ([[-0.85, 0.85, 0.36], [0.85, 0.85, 0.36], [-0.32, 0.55, 0.4], [0.34, 0.58, 0.38], [0, 0.98, 0.24]] as const).forEach(([x, y, r], i) => {
      for (let k = 0; k < 6; k++) oval(c, x + Math.cos(k + i) * r * 0.5, y + Math.sin(k + i) * r * 0.45, r * 0.55, r * 0.44, k % 2 ? '#f6c9c4' : '#ee9f9f', k + i);
      oval(c, x, y, r * 0.42, r * 0.36, '#e0747a');
      line(c, [[x - r * 0.25, y], [x, y - r * 0.24], [x + r * 0.24, y], [x, y + r * 0.16]], '#a93f4d', 0.045);
    });
  });
  signature(c, 'Frida Kahlo', 0, 6.42, '#6c8fe6');
}

/** Almond Blossom: branches from the lower right over a turquoise sky. */
function paintAlmond(c: Context): void {
  field(c, -HALF, 0, HALF, 6, '#5cc0dc', ['#7fd6e8', '#3da4c8', '#9be2ec', '#4bb2d2'], 0.2);
  c.save();
  c.beginPath();
  c.rect(-HALF, 0, HALF * 2, 6);
  c.clip();
  const flowers: Dot[] = [];
  const grow = (x: number, y: number, angle: number, length: number, width: number, seed: number): void => {
    const bend = (seeded(seed) - 0.5) * 0.9;
    const middle: Dot = [x + Math.cos(angle) * length * 0.5, y + Math.sin(angle) * length * 0.5];
    const end: Dot = [middle[0] + Math.cos(angle + bend) * length * 0.5, middle[1] + Math.sin(angle + bend) * length * 0.5];
    line(c, [[x, y], middle, end], '#3f5a45', width + 0.05);
    line(c, [[x, y], middle, end], '#8fa873', width);
    line(c, [[x, y - width * 0.25], [middle[0], middle[1] - width * 0.25], end], '#c9cf9a', width * 0.25);
    if (width < 0.16) flowers.push(middle, end);
    if (length < 0.55) return;
    grow(...end, angle + bend * 0.6 + 0.25 + seeded(seed + 0.3) * 0.35, length * 0.76, width * 0.66, seed * 1.31 + 1.1);
    grow(...end, angle + bend * 0.6 - 0.3 - seeded(seed + 0.6) * 0.4, length * 0.8, width * 0.66, seed * 1.17 + 2.3);
  };
  grow(4.6, 6.1, -2.75, 2.3, 0.42, 3.1);
  grow(2.4, 5.2, -1.75, 1.9, 0.26, 7.7);
  grow(0.72, 5.45, -2.2, 1.9, 0.24, 11.9);
  grow(3.6, 5.6, -1.2, 1.7, 0.2, 17.3);
  flowers.forEach(([x, y], i) => {
    if (i % 3 !== 0) return;
    blossom(c, x + (seeded(i) - 0.5) * 0.3, y + (seeded(i + 0.5) - 0.5) * 0.3, 0.17 + seeded(i + 0.8) * 0.12, i % 2 ? '#f7e9e6' : '#eef3ea', i);
  });
  c.restore();
  signature(c, 'Van Gogh', 4.2, 6.42, '#7fb6e6');
}

/** One calla lily: a white funnel around an orange spadix, opening towards `turn`. */
function calla(c: Context, x: number, y: number, size: number, turn: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  form(c, [[0, 1.05], [-0.34, 0.5], [-0.5, -0.1], [-0.32, -0.55], [0.1, -0.75], [0.46, -0.45], [0.5, 0.1], [0.28, 0.6]], '#f4f3ea', { outline: '#4f6b4a' });
  form(c, [[0.02, 0.45], [-0.26, 0.05], [-0.22, -0.35], [0.1, -0.52], [0.32, -0.25], [0.26, 0.12]], '#d5ddc4');
  line(c, [[0.02, 0.22], [0.04, -0.05], [0.06, -0.3]], '#e8963a', 0.13);
  c.restore();
}

/** Diego Rivera's flower seller, kneeling with her arms around the calla lilies. */
function paintCalla(c: Context): void {
  const green: Brush = { tones: ['#2f8f4c', '#7fd08a', '#1d6135'], outline: '#1b4a2b' };
  form(c, [[-3.2, 2.6], [0, 1.6], [3.2, 2.6], [2.6, 4.6], [0, 5], [-2.6, 4.6]], '#24693a', green);
  // Stems swinging out to both sides
  for (const side of [-1, 1]) {
    for (let i = 7; i >= 0; i--) {
      const drop = i * 0.24;
      line(c, [[side * 1.1, 3.6 + drop * 0.4], [side * 1.75, 5 + drop * 0.5], [side * (3.5 - i * 0.2), 6.1 + drop]], '#1f6a39', 0.36);
      line(c, [[side * 1.1, 3.6 + drop * 0.4], [side * 1.75, 5 + drop * 0.5], [side * (3.5 - i * 0.2), 6.1 + drop]], i % 2 ? '#58b96c' : '#79cd86', 0.22);
      oval(c, side * (3.55 - i * 0.2), 6.12 + drop, 0.15, 0.12, '#efe9ae');
    }
  }
  for (let row = 0; row < 4; row++) {
    const count = 8 - row;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      calla(c, t * (3.2 - row * 0.1), 0.75 + row * 0.72 + t * t * 0.75, 0.78 + seeded(row * 9 + i) * 0.2, t * 0.75);
    }
  }
  // Her back: skirt, blouse with a red sash, arms, braids
  form(c, [[-1.6, 6.3], [-1.05, 5.4], [1.05, 5.4], [1.6, 6.3], [1.75, 7.6], [0.9, 8.1], [-0.9, 8.1], [-1.75, 7.6]], '#34343c', { tones: ['#4b4b57', '#1f1f26'], angle: 1.4, outline: '#15151a' });
  for (const side of [-1, 1]) {
    form(c, [[side * 0.9, 3.9], [side * 1.55, 4.3], [side * 2.3, 4.15], [side * 2.65, 3.6], [side * 2.9, 3.75], [side * 2.55, 4.6], [side * 1.6, 4.95], [side * 1, 4.7]], '#99552f', { tones: ['#b87245', '#74391f'], outline: '#4a2415' });
    form(c, [[side * 0.08, 7.85], [side * 0.5, 7.65], [side * 1.1, 7.85], [side * 1.05, 8.2], [side * 0.3, 8.25]], '#b0633d', { tones: ['#cf8559', '#8a4728'], outline: '#4a2415' });
  }
  form(c, [[-0.6, 3.2], [0.6, 3.2], [1.35, 3.6], [1.75, 4.4], [1.1, 4.6], [1, 5.6], [1.25, 6.2], [0, 6.35], [-1.25, 6.2], [-1, 5.6], [-1.1, 4.6], [-1.75, 4.4], [-1.35, 3.6]], '#f4efe4', { tones: ['#ffffff', '#d9cfc0'], angle: 1.4, outline: '#54433a' });
  form(c, [[-1.1, 5.3], [0, 5.42], [1.1, 5.3], [1.1, 5.75], [0, 5.85], [-1.1, 5.75]], '#b3302b', { tones: ['#d9584a', '#7f1c1c'], outline: '#5b1515' });
  for (let i = -3; i <= 3; i++) oval(c, i * 0.27, 5.56, 0.06, 0.12, '#f0dfb6');
  line(c, [[-0.62, 3.25], [-0.55, 3.75], [0, 3.85], [0.55, 3.75], [0.62, 3.25]], '#4c9a58', 0.13);
  form(c, [[-0.35, 3.5], [-0.3, 2.9], [0.3, 2.9], [0.35, 3.5]], '#99552f');
  form(c, [[-0.62, 2.9], [-0.62, 2], [-0.2, 1.6], [0.2, 1.6], [0.62, 2], [0.62, 2.9], [0.2, 3.2], [-0.2, 3.2]], '#2a1b22', { tones: ['#4c3440', '#140c10'], angle: 1.5 });
  line(c, [[0, 1.65], [0, 2.4], [0, 3.1]], '#7d4a3a', 0.035);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) oval(c, side * (0.45 - i * 0.045), 3.05 + i * 0.19, 0.13, 0.13, i % 2 ? '#2a1b22' : '#4c3440', side * 0.7);
  }
  form(c, [[-0.2, 4.5], [0.2, 4.5], [0.26, 5], [0, 5.15], [-0.26, 5]], '#5b2540', { tones: ['#7f3b5c'] });
  signature(c, 'Diego Rivera', 4.2, 5.55, '#c9a08c');
}

/** A barefoot girl in a blue dress holding her doll, on a pale panel. */
function paintGirl(c: Context): void {
  field(c, -2.35, 0.1, 2.35, 8.7, '#a9cdb9', ['#c8e0c6', '#7fb3ac', '#dbe6c9', '#8cc0a0'], 1.2);
  const skin: Brush = { tones: ['#e8b48c', '#b87850'], angle: 1.3, outline: '#6b3d28' };
  for (const side of [-1, 1]) {
    form(c, [[side * 0.2, 6.9], [side * 0.62, 6.9], [side * 0.58, 7.9], [side * 0.85, 8.3], [side * 0.5, 8.42], [side * 0.2, 8.2]], '#d29a72', skin);
  }
  form(c, [[-0.7, 2.75], [0.7, 2.75], [1, 3.7], [0.95, 4.6], [1.5, 6.2], [1.6, 7.2], [0.5, 7.45], [-0.5, 7.45], [-1.6, 7.2], [-1.5, 6.2], [-0.95, 4.6], [-1, 3.7]], '#3f86ab', { tones: ['#75b4cf', '#24597c', '#5aa0c2', '#1c4766'], angle: 1.4, outline: '#173a52' });
  for (const x of [-0.9, -0.35, 0.3, 0.85]) line(c, [[x * 0.6, 4.7], [x * 0.9, 5.8], [x * 1.3, 7.1]], '#1f5273', 0.07);
  // Head with tousled dark hair
  form(c, [[-0.95, 2], [-0.95, 1], [-0.45, 0.45], [0.35, 0.4], [0.95, 0.95], [1, 2], [0.7, 2.5], [-0.7, 2.5]], '#3a241c', { tones: ['#5d3c2c', '#1f120e'], angle: 1.1 });
  form(c, [[-0.3, 2.4], [0.3, 2.4], [0.35, 3], [0, 3.15], [-0.35, 3]], '#c58a62', skin);
  form(c, [[-0.66, 1.7], [-0.55, 1.1], [0, 0.92], [0.55, 1.1], [0.66, 1.7], [0.45, 2.4], [0, 2.68], [-0.45, 2.4]], '#dba57c', skin);
  for (const side of [-1, 1]) {
    eye(c, side * 0.29, 1.7, 0.18, '#3a2a20');
    line(c, [[side * 0.13, 1.45], [side * 0.3, 1.4], [side * 0.46, 1.48]], '#3a241c', 0.05);
    glow(c, side * 0.36, 2.02, 0.26, '214, 82, 66', 0.5);
  }
  line(c, [[0, 1.75], [-0.06, 1.98], [0.06, 2.02]], '#9c6242', 0.04);
  line(c, [[-0.15, 2.27], [0, 2.31], [0.15, 2.27]], '#a83a35', 0.07);
  // Doll in the crook of her arms
  form(c, [[-0.85, 3.7], [0.2, 3.5], [0.9, 4], [0.6, 4.9], [-0.4, 5], [-1, 4.5]], '#ead9b8', { tones: ['#fff1d4', '#c9a878'], angle: 0.4, outline: '#7c5a3a' });
  oval(c, 0.62, 3.6, 0.36, 0.34, '#e6b48e');
  form(c, [[0.25, 3.5], [0.4, 3.2], [0.8, 3.15], [1.02, 3.5], [0.7, 3.38]], '#b5602f');
  for (const x of [0.52, 0.76]) oval(c, x, 3.62, 0.04, 0.05, '#2b1b14');
  form(c, [[-1, 3.3], [-1.35, 4.1], [-1.1, 4.95], [0.1, 5], [0.5, 4.75], [0.3, 4.5], [-0.7, 4.45], [-0.75, 3.7]], '#d29a72', skin);
  form(c, [[1, 3.3], [1.35, 4], [1.15, 4.6], [0.1, 4.35], [0.05, 4.1], [0.85, 4.05]], '#d29a72', skin);
}

/** Pale flowers rising like wings from a turquoise sea; the paint fades out over the white wall. */
function paintSea(c: Context): void {
  field(c, -HALF, 0, HALF, HEIGHT, '#eceff0', ['#ffffff', '#dfe6ea', '#f5f3ee']);
  for (let i = 0; i < 150; i++) {
    const [x, y] = [-HALF + seeded(i + 0.1) ** 1.6 * 9, seeded(i + 60.3) * 5.4];
    c.globalAlpha = 0.35;
    line(c, [[x, y], [x + 0.5, y - 0.22], [x + 1.1, y - 0.1]], ['#8cc5e2', '#b9dcec', '#5fa8d0'][i % 3], 0.12 + seeded(i + 0.7) * 0.2);
  }
  c.globalAlpha = 1;
  field(c, -HALF, 5.2, HALF, 7.1, '#2f9fb4', ['#5fc6cc', '#1c7a98', '#8fdcd6', '#2888a8'], 0.05);
  field(c, -HALF, 7, HALF, HEIGHT, '#175a70', ['#1f7f86', '#0f3f55', '#2f8f7a', '#123448'], 1.3);
  for (let i = 0; i < 26; i++) {
    const x = -HALF + i * 0.46;
    line(c, [[x, HEIGHT], [x + 0.15, 8.2], [x - 0.2 + seeded(i) * 0.5, 7.3 + seeded(i + 0.4) * 0.8]], i % 2 ? '#3d9a63' : '#1d6b52', 0.09);
  }
  const petals: Brush = { tones: ['#fff6ee', '#e9b7a4', '#f4d6c4', '#c9d8c4'], angle: 1, outline: '#7a5a52' };
  const flowers = [[-0.6, 1.5, 1.25, -0.3], [0.9, 2.5, 1.1, 0.7], [-1.7, 3.2, 1.2, -1.1], [0.2, 3.9, 1.15, 0.2], [1.9, 4.2, 0.9, 1.2], [-0.9, 4.9, 0.9, -0.5]] as const;
  for (const [x, y] of flowers) line(c, [[0.4, 7.9], [0.2, 6.2], [x * 0.7, y + 1.1], [x, y]], '#4d8a5c', 0.11);
  for (const [x, y, size, turn] of flowers) {
    for (let k = -2; k <= 2; k++) {
      const a = turn + k * 0.52 - Math.PI / 2;
      const at = (along: number, across: number): Dot => [x + (Math.cos(a) * along - Math.sin(a) * across) * size, y + (Math.sin(a) * along + Math.cos(a) * across) * size];
      form(c, [at(0, 0), at(0.35, -0.24), at(0.85, -0.22), at(1.05, 0), at(0.85, 0.22), at(0.35, 0.24)], '#f1ddd0', petals);
    }
    oval(c, x, y, 0.17 * size, 0.14 * size, '#c96f52');
  }
}

const PAINTERS: Record<MuralId, { wall: string; paint: (c: Context) => void }> = {
  pearl: { wall: '#8c2a27', paint: paintPearl },
  frida: { wall: '#7d2a2d', paint: paintFrida },
  almond: { wall: '#9a3029', paint: paintAlmond },
  calla: { wall: '#74292b', paint: paintCalla },
  girl: { wall: '#e3c766', paint: paintGirl },
  sea: { wall: '#eceff0', paint: paintSea },
};
export const MURAL_IDS = Object.keys(PAINTERS) as MuralId[];
/** Colour of the wall around a mural, and of the rest of the house. */
export const muralWall = (id: MuralId): string => PAINTERS[id].wall;

/** All murals are in one picture, so the houses are drawn together. */
const COLUMNS = 3;
const ROWS = Math.ceil(MURAL_IDS.length / COLUMNS);
const CELL = { width: 1024, height: Math.round((1024 * HEIGHT) / MURAL_WALL.width) };

let material: THREE.MeshStandardMaterial | undefined;
function muralMaterial(): THREE.MeshStandardMaterial {
  if (material) return material;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [CELL.width * COLUMNS, CELL.height * ROWS];
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to paint the murals.');
  const scale = CELL.width / MURAL_WALL.width;
  MURAL_IDS.forEach((id, i) => {
    c.save();
    c.translate((i % COLUMNS) * CELL.width, Math.floor(i / COLUMNS) * CELL.height);
    c.beginPath();
    c.rect(0, 0, CELL.width, CELL.height);
    c.clip();
    c.scale(scale, scale);
    c.translate(HALF, 0);
    [c.lineCap, c.lineJoin] = ['round', 'round'];
    const { wall, paint } = PAINTERS[id];
    c.fillStyle = wall;
    c.fillRect(-HALF, 0, HALF * 2, HEIGHT);
    paint(c);
    // Rain has run down from the roof since
    for (let k = 0; k < 40; k++) {
      c.fillStyle = `rgba(50, 40, 34, ${0.03 + seeded(i * 50 + k) * 0.05})`;
      c.fillRect((seeded(i * 50 + k + 0.3) - 0.5) * HALF * 2, 0, 0.05 + seeded(k + 0.6) * 0.15, 0.4 + seeded(i * 50 + k + 0.9) * 2.4);
    }
    c.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  // The walls face away from the sun; a little light of their own keeps the colours as bright as in the photos
  material = new THREE.MeshStandardMaterial({ map, roughness: 0.9, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 });
  return material;
}

/** The painted end wall of a house, facing +Z with its foot on y = 0. */
export function buildMuralWall(id: MuralId): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(MURAL_WALL.width, HEIGHT).translate(0, HEIGHT / 2, 0);
  const index = MURAL_IDS.indexOf(id);
  const [column, row] = [index % COLUMNS, Math.floor(index / COLUMNS)];
  const uv = geometry.getAttribute('uv');
  // Half a pixel in, so that the neighbours do not shine through at the edge
  const inset = (value: number, size: number): number => (0.5 + value * (size - 1)) / size;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (column + inset(uv.getX(i), CELL.width)) / COLUMNS, 1 - (row + inset(1 - uv.getY(i), CELL.height)) / ROWS);
  }
  const mesh = new THREE.Mesh(geometry, muralMaterial());
  mesh.name = `mural-${id}`;
  mesh.receiveShadow = true;
  return mesh;
}
