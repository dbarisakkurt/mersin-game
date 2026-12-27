/**
 * Fronts and sides of the apartment houses, painted into one picture. Every
 * cell holds two upper floors and the ground floor; `blocks.ts` stacks them
 * into houses of any height.
 */
import * as THREE from 'three';
import { buildings } from '../../data/city';
import { balconiesOf, BLOCK_VARIANTS, seeded, type BlockVariant } from '../cityBlocks';

export const GROUND_FLOOR = 4;
export const FLOOR = 3.05;
export const ATLAS = 4096;
const FRONT_W = 1024;
const STRIP = 128;
export const CELL_H = STRIP * 3;
const COLUMNS = ATLAS / FRONT_W;
/** Swatches and small pictures below the cells. */
const TRAY = CELL_H * 10;
const SWATCH = 64;

const { apartmentPalettes: palettes, apartmentShops: shops, apartmentAccents: accents } = buildings;
const EXTRA = { roof: '#b8ab94', plinth: '#8d7f6c', rail: '#3c444a', slab: '#e4ddd0', dish: '#d9d6cf' };
const SWATCHES = [...palettes.flatMap(({ wall, trim }) => [wall, trim]), ...accents, ...Object.values(EXTRA)];

/** Part of the picture in pixels from its top left corner. */
export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}
const swatch = (index: number): Region => ({ x: index * SWATCH + 20, y: TRAY + 20, w: 24, h: 24 });
export const wallColor = (palette: number): Region => swatch(palette * 2);
export const trimColor = (palette: number): Region => swatch(palette * 2 + 1);
export const accentColor = (accent: number): Region => swatch(palettes.length * 2 + accent);
export const extraColor = (name: keyof typeof EXTRA): Region => swatch(palettes.length * 2 + accents.length + Object.keys(EXTRA).indexOf(name));
export const GLAZING: Region = { x: 0, y: TRAY + 80, w: 512, h: 170 };
export const GLASS_RAIL: Region = { x: 530, y: TRAY + 80, w: 512, h: 60 };

/** Where the two floors and the ground floor of a front, or of the sides of a palette, are painted. */
export const frontCell = (variant: number): Region => ({
  x: (variant % COLUMNS) * FRONT_W, y: Math.floor(variant / COLUMNS) * CELL_H, w: FRONT_W, h: CELL_H,
});
export const sideCell = (palette: number): Region => {
  const at = BLOCK_VARIANTS.length * 2 + palette;
  return { x: (at % (COLUMNS * 2)) * (FRONT_W / 2), y: Math.floor(at / (COLUMNS * 2)) * CELL_H, w: FRONT_W / 2, h: CELL_H };
};
export const SIDE_WIDTH = 14;

type Context = CanvasRenderingContext2D;

/** A window pane in pixels of the picture, for the lights at night. Shops have theirs on all night. */
interface Pane extends Region {
  seed: number;
  shop: boolean;
}
const panes: Pane[] = [];
/** Notes where something that can be lit was painted; measures as given to `fillRect`. */
function remember(ctx: Context, x: number, y: number, w: number, h: number, seed: number, shop = false): void {
  const { a, d, e, f } = ctx.getTransform();
  panes.push({ x: x * a + e, y: y * d + f, w: w * a, h: h * d, seed, shop });
}

function shade(ctx: Context, x: number, y: number, w: number, h: number, stops: ReadonlyArray<readonly [number, string]>, across = false): void {
  const gradient = across ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, w, h);
}

/** White plastic window or balcony door in metres; `y` is its top. */
function paintWindow(ctx: Context, x: number, y: number, w: number, h: number, seed: number, panes: number): void {
  // Reveal: the wall is thicker than the window
  ctx.fillStyle = 'rgba(48, 38, 28, 0.42)';
  ctx.fillRect(x - w / 2 - 0.1, y - 0.1, w + 0.2, h + 0.13);
  ctx.fillStyle = '#f3f1ec';
  ctx.fillRect(x - w / 2, y, w, h);
  const pane = w / panes;
  for (let i = 0; i < panes; i++) {
    const left = x - w / 2 + i * pane + 0.07;
    const pw = pane - 0.12;
    remember(ctx, left, y + 0.08, pw, h - 0.16, seed);
    shade(ctx, left, y + 0.08, pw, h - 0.16, [[0, '#6d8b9b'], [0.35, '#2f4552'], [1, '#1f2e38']]);
    // Net curtains, drawn to one side or all the way
    const curtain = seeded(seed + 0.11);
    if (curtain < 0.62) {
      ctx.fillStyle = curtain < 0.3 ? 'rgba(238, 233, 222, 0.82)' : 'rgba(224, 215, 198, 0.7)';
      const cw = curtain < 0.3 ? pw : pw * 0.5;
      const cx = i % 2 ? left + pw - cw : left;
      ctx.fillRect(cx, y + 0.08, cw, h - 0.16);
      ctx.fillStyle = 'rgba(90, 82, 68, 0.22)';
      for (let fold = cx + 0.06; fold < cx + cw - 0.03; fold += 0.13) ctx.fillRect(fold, y + 0.08, 0.04, h - 0.16);
    }
    ctx.fillStyle = 'rgba(205, 228, 240, 0.2)';
    ctx.beginPath();
    ctx.moveTo(left, y + h * 0.7);
    ctx.lineTo(left + pw, y + 0.08);
    ctx.lineTo(left, y + 0.08);
    ctx.fill();
  }
  if (seeded(seed + 0.31) < 0.3) {
    const drop = h * (0.2 + seeded(seed + 0.41) * 0.65);
    ctx.fillStyle = '#d5cfc2';
    ctx.fillRect(x - w / 2, y, w, drop);
    ctx.fillStyle = 'rgba(84, 76, 62, 0.4)';
    for (let slat = 0.09; slat < drop; slat += 0.09) ctx.fillRect(x - w / 2, y + slat, w, 0.025);
  }
}

function paintAirConditioner(ctx: Context, x: number, y: number): void {
  ctx.fillStyle = 'rgba(60, 46, 32, 0.24)';
  ctx.fillRect(x - 0.36, y + 0.56, 0.72, 0.1);
  ctx.fillRect(x + 0.2, y + 0.56, 0.05, 1.1);
  ctx.fillStyle = '#e7e4dc';
  ctx.fillRect(x - 0.4, y, 0.8, 0.56);
  ctx.fillStyle = '#77787a';
  ctx.beginPath();
  ctx.arc(x - 0.1, y + 0.28, 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9c8c4';
  ctx.beginPath();
  ctx.arc(x - 0.1, y + 0.28, 0.07, 0, Math.PI * 2);
  ctx.fill();
}

/** Plaster with stains below every edge. */
function paintWall(ctx: Context, width: number, y: number, height: number, color: string, seed: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(-width / 2, y, width, height);
  for (let i = 0; i < width * 1.4; i++) {
    const at = (seeded(seed + i * 1.7) - 0.5) * width;
    shade(ctx, at, y, 0.08 + seeded(seed + i * 2.3) * 0.4, height * (0.4 + seeded(seed + i) * 0.6), [[0, `rgba(88, 68, 46, ${0.04 + seeded(seed + i * 3.1) * 0.1})`], [1, 'rgba(88, 68, 46, 0)']]);
  }
  for (let i = 0; i < width * 26; i++) {
    ctx.fillStyle = seeded(seed + i * 0.37) < 0.5 ? 'rgba(255, 250, 238, 0.13)' : 'rgba(70, 54, 38, 0.09)';
    ctx.fillRect((seeded(seed + i * 0.71) - 0.5) * width, y + seeded(seed + i * 0.93) * height, 0.09, 0.05);
  }
}

/** One upper floor of a front, with openings where `blocks.ts` puts the balconies. */
function paintFrontFloor(ctx: Context, variant: BlockVariant, y: number, seed: number): void {
  const { width, style, palette, accent } = variant;
  const { wall, trim } = palettes[palette];
  paintWall(ctx, width, y, FLOOR, wall, seed);
  const balconies = balconiesOf(variant);
  if (style === 'bay') {
    // The bay in the middle has a colour of its own
    ctx.save();
    ctx.beginPath();
    ctx.rect(-width * 0.15, y, width * 0.3, FLOOR);
    ctx.clip();
    paintWall(ctx, width * 0.3, y, FLOOR, accents[accent], seed + 5);
    ctx.restore();
    paintWindow(ctx, -width * 0.072, y + 0.72, width * 0.105, 1.45, seed + 1, 2);
    paintWindow(ctx, width * 0.072, y + 0.72, width * 0.105, 1.45, seed + 2, 2);
  } else if (style === 'corners') {
    for (const side of [-1, 1]) paintWindow(ctx, side * width * 0.185, y + 0.72, 1.5, 1.45, seed + side, 2);
  } else {
    for (const side of [-1, 1]) {
      ctx.fillStyle = accents[accent];
      ctx.fillRect(side * width * 0.36 - 1.25, y, 2.5, FLOOR);
      paintWindow(ctx, side * width * 0.36, y + 0.62, 1.9, 1.6, seed + side, 2);
      if (seeded(seed + side + 7) < 0.5) paintAirConditioner(ctx, side * width * 0.455, y + 1.5);
    }
  }
  balconies.forEach(({ x, width: w }, i) => {
    // Shadow of the balcony above on the wall behind this one
    shade(ctx, x - w / 2, y, w, FLOOR, [[0, 'rgba(38, 29, 20, 0.55)'], [0.45, 'rgba(38, 29, 20, 0.2)'], [1, 'rgba(38, 29, 20, 0.12)']]);
    const doors = Math.max(1, Math.floor(w / 3.6));
    for (let door = 0; door < doors; door++) {
      const at = x + ((door + 0.5) / doors - 0.5) * w;
      paintWindow(ctx, at - 0.4, y + 0.62, 1.9, FLOOR - 0.72, seed + i * 5 + door, 2);
      if (seeded(seed + i * 11 + door + 0.5) < 0.55) paintAirConditioner(ctx, at + 1.15, y + 0.75);
    }
  });
  // Edge of the concrete floor
  ctx.fillStyle = trim;
  ctx.fillRect(-width / 2, y + FLOOR - 0.24, width, 0.24);
  ctx.fillStyle = 'rgba(50, 38, 26, 0.3)';
  ctx.fillRect(-width / 2, y + FLOOR - 0.03, width, 0.03);
  ctx.fillRect(-width / 2, y, width, 0.1);
}

function paintShops(ctx: Context, { width, shop }: BlockVariant, y: number, seed: number): void {
  if (shop === null) return;
  const { name, signBg } = shops[shop];
  const units = Math.round(width / 6);
  const unit = width / units;
  for (let i = 0; i < units; i++) {
    const x = -width / 2 + (i + 0.5) * unit;
    const w = unit - 0.5;
    const own = i === Math.floor(units / 2);
    const closed = !own && seeded(seed + i * 3) < 0.28;
    ctx.fillStyle = '#262d32';
    ctx.fillRect(x - w / 2, y + 1.25, w, GROUND_FLOOR - 1.45);
    if (closed) {
      ctx.fillStyle = '#9b9d9c';
      ctx.fillRect(x - w / 2 + 0.05, y + 1.3, w - 0.1, GROUND_FLOOR - 1.55);
      ctx.fillStyle = 'rgba(40, 42, 44, 0.45)';
      for (let slat = 1.36; slat < GROUND_FLOOR - 0.25; slat += 0.13) ctx.fillRect(x - w / 2 + 0.05, y + slat, w - 0.1, 0.035);
    } else {
      // Lit shelves behind glass, with a door on the right
      remember(ctx, x - w / 2 + 0.08, y + 1.33, w - 0.16, GROUND_FLOOR - 1.6, seed + i * 3, true);
      shade(ctx, x - w / 2 + 0.08, y + 1.33, w - 0.16, GROUND_FLOOR - 1.6, [[0, '#f0d9a8'], [0.4, '#927a5a'], [1, '#33383c']]);
      for (let shelf = 0; shelf < 3; shelf++) {
        for (let item = 0; item < w * 3; item++) {
          ctx.fillStyle = ['#b5402f', '#d9a441', '#3f7d5b', '#e9e2d2', '#3a6d95'][Math.floor(seeded(seed + i * 19 + shelf * 7 + item) * 5)];
          ctx.globalAlpha = 0.45;
          ctx.fillRect(x - w / 2 + 0.2 + item * 0.32, y + 1.95 + shelf * 0.56, 0.22, 0.3);
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#1f262b';
      for (const mullion of [0, 0.36, 0.7, 1]) ctx.fillRect(x - w / 2 + mullion * (w - 0.08), y + 1.25, 0.08, GROUND_FLOOR - 1.45);
      ctx.fillStyle = 'rgba(214, 233, 242, 0.2)';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.4, y + GROUND_FLOOR - 0.25);
      ctx.lineTo(x - w * 0.05, y + 1.33);
      ctx.lineTo(x + w * 0.15, y + 1.33);
      ctx.lineTo(x - w * 0.2, y + GROUND_FLOOR - 0.25);
      ctx.fill();
    }
    const plain = ['#e9e4d8', '#39525f', '#6b4a35', '#c9b48c'][Math.floor(seeded(seed + i * 5 + 0.6) * 4)];
    ctx.fillStyle = own ? signBg : plain;
    ctx.fillRect(x - w / 2, y + 0.4, w, 0.82);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(x - w / 2, y + 1.17, w, 0.06);
    if (own) {
      remember(ctx, x - w / 2, y + 0.4, w, 0.76, seed + i * 3, true);
      const light = parseInt(signBg.slice(1, 3), 16) > 200;
      ctx.fillStyle = light ? '#c2201f' : '#fff6e6';
      ctx.font = 'bold 0.62px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, x, y + 0.83, w - 0.4);
    }
  }
}

/** Ground floor of a house without shops: glazed entrance, windows with bars, stone cladding. */
function paintEntrance(ctx: Context, { width, accent }: BlockVariant, y: number, seed: number): void {
  ctx.fillStyle = 'rgba(120, 104, 84, 0.32)';
  ctx.fillRect(-width / 2, y + 0.4, width, GROUND_FLOOR - 0.4);
  ctx.strokeStyle = 'rgba(74, 60, 44, 0.4)';
  ctx.lineWidth = 0.035;
  for (let row = 0; row < 6; row++) {
    ctx.strokeRect(-width / 2 - 1, y + 0.4 + row * 0.6, width + 2, 0.6);
    for (let x = -width / 2 + (row % 2) * 0.6; x < width / 2; x += 1.2) ctx.strokeRect(x, y + 0.4 + row * 0.6, 0.001, 0.6);
  }
  ctx.fillStyle = accents[accent];
  ctx.fillRect(-2, y + 0.75, 4, GROUND_FLOOR - 0.75);
  paintWindow(ctx, 0, y + 1.15, 2.8, GROUND_FLOOR - 1.15, 0.7, 3);
  for (const side of [-1, 1]) {
    for (const at of [0.23, 0.38]) {
      paintWindow(ctx, side * width * at, y + 1.35, 1.6, 1.4, seed + at * 10 + side, 2);
      ctx.fillStyle = '#4a5055';
      for (let bar = -0.75; bar <= 0.76; bar += 0.25) ctx.fillRect(side * width * at + bar - 0.02, y + 1.35, 0.04, 1.4);
      ctx.fillRect(side * width * at - 0.8, y + 2, 1.6, 0.05);
    }
  }
}

function paintSide(ctx: Context, palette: number, floor: number, y: number): void {
  const { wall, trim } = palettes[palette];
  const ground = floor === 2;
  const height = ground ? GROUND_FLOOR : FLOOR;
  const seed = palette * 97 + floor * 13 + 400;
  paintWall(ctx, SIDE_WIDTH, y, height, wall, seed);
  if (ground) {
    ctx.fillStyle = 'rgba(96, 80, 60, 0.18)';
    ctx.fillRect(-SIDE_WIDTH / 2, y + 0.5, SIDE_WIDTH, height);
  }
  for (const x of [-4.6, 0, 4.6]) {
    // The narrow one in the middle lights a bathroom
    if (x === 0) paintWindow(ctx, x, y + 0.85, 0.8, 0.8, seed + 1, 1);
    else paintWindow(ctx, x, y + (ground ? 1.35 : 0.72), 1.5, 1.4, seed + x, 2);
    if (x !== 0 && !ground && seeded(seed + x + 3) < 0.6) paintAirConditioner(ctx, x + 1.35, y + 1.2);
  }
  ctx.fillStyle = '#c8c2b5';
  ctx.fillRect(1.9, y, 0.13, height);
  ctx.fillStyle = trim;
  ctx.fillRect(-SIDE_WIDTH / 2, y + height - 0.24, SIDE_WIDTH, 0.24);
  ctx.fillStyle = 'rgba(50, 38, 26, 0.25)';
  ctx.fillRect(-SIDE_WIDTH / 2, y, SIDE_WIDTH, 0.08);
}

const GLOW_SCALE = 0.5;
/**
 * Where light comes out at night, the same size and place as in `paintFacades`, which has to run first. Red, green and blue
 * are three different evenings: in each of them other windows are lit, so that the repeated houses do not look the same.
 */
export function paintNightWindows(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS * GLOW_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to paint the lit windows.');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(GLOW_SCALE, GLOW_SCALE);
  for (const { x, y, w, h, seed, shop } of panes) {
    const level = (evening: number): number => {
      if (shop) return 190;
      return seeded(seed * 1.31 + evening * 17.7) < 0.42 ? 110 + Math.round(seeded(seed * 2.17 + evening) * 145) : 0;
    };
    ctx.fillStyle = `rgb(${level(0)}, ${level(1)}, ${level(2)})`;
    ctx.fillRect(x, y, w, h);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

export function paintFacades(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS;
  canvas.height = ATLAS;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to paint the apartment facades.');
  /** Paints in metres, with x = 0 in the middle, into one of the three strips of a cell. */
  const strip = (cell: Region, row: number, width: number, height: number, paint: () => void): void => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cell.x, cell.y + row * STRIP, cell.w, STRIP);
    ctx.clip();
    ctx.translate(cell.x + cell.w / 2, cell.y + row * STRIP);
    ctx.scale(cell.w / width, STRIP / height);
    paint();
    ctx.restore();
  };
  BLOCK_VARIANTS.forEach((variant, i) => {
    const cell = frontCell(i);
    for (const row of [0, 1]) strip(cell, row, variant.width, FLOOR, () => paintFrontFloor(ctx, variant, 0, i * 53 + row * 17));
    strip(cell, 2, variant.width, GROUND_FLOOR, () => {
      paintWall(ctx, variant.width, 0, GROUND_FLOOR, palettes[variant.palette].wall, i * 53 + 40);
      if (variant.shop === null) paintEntrance(ctx, variant, 0, i * 53 + 41);
      else paintShops(ctx, variant, 0, i * 53 + 42);
      ctx.fillStyle = 'rgba(50, 38, 26, 0.4)';
      ctx.fillRect(-variant.width / 2, 0, variant.width, 0.18);
    });
  });
  palettes.forEach((_, palette) => {
    for (const row of [0, 1, 2]) strip(sideCell(palette), row, SIDE_WIDTH, row === 2 ? GROUND_FLOOR : FLOOR, () => paintSide(ctx, palette, row, 0));
  });

  SWATCHES.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(i * SWATCH, TRAY, SWATCH, SWATCH);
  });
  // Glazed balcony: aluminium frames and sky in the panes
  const { x, y, w, h } = GLAZING;
  shade(ctx, x, y, w, h, [[0, '#a9c3d0'], [0.5, '#6d8c9c'], [1, '#4d6876']]);
  for (let pane = 0; pane < 5; pane++) {
    ctx.fillStyle = pane % 2 ? 'rgba(240, 236, 224, 0.42)' : 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(x + (pane * w) / 5, y, w / 5, h);
  }
  ctx.fillStyle = '#eceff0';
  for (let pane = 0; pane <= 5; pane++) ctx.fillRect(x + (pane * (w - 8)) / 5, y, 8, h);
  ctx.fillRect(x, y, w, 9);
  ctx.fillRect(x, y + h - 9, w, 9);
  const rail = GLASS_RAIL;
  shade(ctx, rail.x, rail.y, rail.w, rail.h, [[0, '#a8bfc8'], [1, '#6f8b97']]);
  ctx.fillStyle = '#5b666c';
  for (let post = 0; post <= 6; post++) ctx.fillRect(rail.x + (post * (rail.w - 5)) / 6, rail.y, 5, rail.h);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
