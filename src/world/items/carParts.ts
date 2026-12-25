/** Turns the measurements in carShapes.ts into geometry, shared by parked and moving cars. */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAR_SHAPES, type CarFinish, type CarShape, type Patch, type Profile, type StreetCarBody } from './carShapes';

type Point = readonly [x: number, y: number, z: number];

export interface CarParts {
  /** Bodywork, to be painted in any colour. */
  paint: THREE.BufferGeometry;
  /** Glass, chrome, plastic and trim, with their colours in the vertices. */
  shiny: THREE.BufferGeometry;
  matte: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  wheelRadius: number;
  /** Where the wheels go; each geometry lies around the origin and turns about X. */
  wheels: ReadonlyArray<{ x: number; z: number; front: boolean; geometry: THREE.BufferGeometry }>;
  /** Middle of the number plates. */
  plates: { front: Point; back: Point };
  /** Corner lamps on the left-hand side. */
  indicators: readonly [front: Point, back: Point];
  roof: number;
}

const COLORS: Record<Exclude<CarFinish, 'paint' | 'head' | 'tail'>, number> = {
  glass: 0x1a252c, chrome: 0xc9ced2, black: 0x17191b, grey: 0x7d8489, line: 0x24272a, amber: 0xdc7f1c,
};
const SHINY: ReadonlySet<CarFinish> = new Set(['glass', 'chrome', 'amber']);

export function colored(geometry: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const flat = plain(geometry);
  const color = new THREE.Color(hex);
  const values = new Float32Array(flat.getAttribute('position').count * 3);
  for (let i = 0; i < values.length; i += 3) color.toArray(values, i);
  flat.setAttribute('color', new THREE.BufferAttribute(values, 3));
  return flat;
}

/** Without index and texture coordinates, so that everything can be merged. */
function plain(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!flat.getAttribute('normal')) flat.computeVertexNormals();
  flat.deleteAttribute('uv');
  return flat;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, slices = 1): THREE.BufferGeometry =>
  new THREE.BoxGeometry(w, h, d, slices).translate(x, y, z);

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

/** Height of a profile at `z`; the profile runs from front to back. */
function heightAt(profile: Profile, z: number): number {
  if (z >= profile[0][0]) return profile[0][1];
  for (let i = 1; i < profile.length; i++) {
    const [z0, y0] = profile[i - 1];
    const [z1, y1] = profile[i];
    if (z <= z0 && z >= z1) return z0 === z1 ? y1 : mix(y0, y1, (z0 - z) / (z0 - z1));
  }
  return profile[profile.length - 1][1];
}

/** Questions about the surface of the lower body and the glasshouse of one car. */
class Bodywork {
  readonly foot: number;
  readonly roof: number;
  readonly front: number;
  readonly back: number;
  readonly arch: number;
  private readonly top: Profile;
  private readonly chin: Profile;
  private readonly rump: Profile;
  /** Height of the crease where the sides are widest. */
  private readonly waist: number;

  constructor(readonly shape: CarShape) {
    const { lower, cabin, sill, wheel } = shape;
    this.foot = cabin[0][1];
    this.roof = Math.max(...cabin.map(([, y]) => y));
    const reach = lower.map(([z]) => z);
    this.front = Math.max(...reach);
    this.back = Math.min(...reach);
    const [first, last] = [reach.indexOf(this.front), reach.indexOf(this.back)];
    this.top = lower.slice(first, last + 1);
    this.chin = [...lower.slice(0, first + 1).reverse(), [lower[0][0] - 0.03, lower[0][1] - 0.03]];
    this.rump = [[lower[lower.length - 1][0] + 0.03, lower[lower.length - 1][1] - 0.03], ...lower.slice(last).reverse()];
    this.arch = wheel + 0.06;
    this.waist = mix(sill, this.foot, 0.6);
  }

  topAt(z: number): number {
    return heightAt(this.top, z);
  }

  bottomAt(z: number): number {
    const { sill, axles, wheel } = this.shape;
    let bottom = sill;
    // The bumpers do not hang as low as the sills
    if (z > axles[0]) bottom = heightAt(this.chin, z);
    else if (z < axles[1]) bottom = heightAt(this.rump, z);
    for (const axle of axles) {
      const along = Math.abs(z - axle);
      if (along < this.arch) bottom = Math.max(bottom, wheel + Math.sqrt(this.arch ** 2 - along ** 2));
    }
    return bottom;
  }

  /** Half the width of the lower body at a height. */
  sideX(y: number, z: number): number {
    const { halfWidth, sill } = this.shape;
    const top = this.topAt(z);
    const shoulder = top - 0.09;
    if (y <= this.waist) return halfWidth * mix(0.96, 1, clamp01((y - sill) / (this.waist - sill)));
    if (y <= shoulder) return halfWidth * mix(1, 0.978, (y - this.waist) / Math.max(0.01, shoulder - this.waist));
    return halfWidth * mix(0.978, 0.94, clamp01((y - shoulder) / 0.07));
  }

  /** Half the width of the glasshouse at a height. */
  cabinX(y: number): number {
    const { halfWidth, lean } = this.shape;
    return halfWidth - 0.045 - (lean * (y - this.foot)) / (this.roof - this.foot);
  }

  /** How far forward the nose, or how far back the tail, reaches at a height. */
  endZ(y: number, end: 1 | -1): number {
    const outline = end > 0 ? this.shape.lower : [...this.shape.lower].reverse();
    if (y <= outline[0][1]) return outline[0][0];
    for (let i = 1; i < outline.length; i++) {
      const [z0, y0] = outline[i - 1];
      const [z1, y1] = outline[i];
      if (y >= y0 && y <= y1 && y1 > y0) return mix(z0, z1, (y - y0) / (y1 - y0));
    }
    return outline[outline.length - 1][0];
  }

  /** Narrows both ends and pulls their corners back; everything on the car goes through this. */
  warp([x, y, z]: Point): Point {
    const { axles, taper, bow, halfWidth } = this.shape;
    const end = z > 0 ? 1 : -1;
    const start = z > 0 ? axles[0] : -axles[1];
    const t = clamp01((Math.abs(z) - start) / ((z > 0 ? this.front : -this.back) - start));
    const across = x / halfWidth;
    return [x * (1 - taper * t ** 2.2), y, z - end * bow * across * across * t ** 1.5];
  }

  warped(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) position.setXYZ(i, ...this.warp([position.getX(i), position.getY(i), position.getZ(i)]));
    return geometry;
  }
}

/** Triangles from quads given as four corners each, turned so that they face `outward`. */
function surface(quads: ReadonlyArray<readonly Point[]>, outward?: Point): THREE.BufferGeometry {
  const positions = quads.flatMap((corners) => [0, 1, 2, 0, 2, 3].flatMap((i) => [...corners[i]]));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  if (!outward) return geometry;
  const normal = geometry.getAttribute('normal');
  let facing = 0;
  for (let i = 0; i < normal.count; i++) facing += normal.getX(i) * outward[0] + normal.getY(i) * outward[1] + normal.getZ(i) * outward[2];
  return facing >= 0 ? geometry : surface(quads.map((corners) => [...corners].reverse()));
}

/** Skin over cross-sections from front to back; each gives the left half from the bottom to the middle of the top. */
function loft(body: Bodywork, sections: ReadonlyArray<readonly Point[]>): THREE.BufferGeometry {
  const quads: Point[][] = [];
  for (let i = 1; i < sections.length; i++) {
    const [ahead, behind] = [sections[i - 1], sections[i]];
    for (let j = 1; j < ahead.length; j++) {
      const corners = [ahead[j - 1], behind[j - 1], behind[j], ahead[j]].map((point) => body.warp(point));
      quads.push(corners, [...corners].reverse().map(([x, y, z]): Point => [-x, y, z]));
    }
  }
  return toCreasedNormals(surface(quads), 0.55);
}

/** Stations from front to back through all `stops`, with none further apart than `gap`. */
function stationsThrough(stops: readonly number[], gap: number): number[] {
  const sorted = [...stops].sort((a, b) => b - a).filter((z, i, all) => i === 0 || all[i - 1] - z > 0.004);
  return sorted.flatMap((z, i) => {
    if (i === 0) return [z];
    const pieces = Math.ceil((sorted[i - 1] - z) / gap);
    return Array.from({ length: pieces }, (_, k) => mix(sorted[i - 1], z, (k + 1) / pieces));
  });
}

function lowerBody(body: Bodywork): THREE.BufferGeometry {
  const { lower, axles, sill } = body.shape;
  // The arch ends straight above the sill, hence the pairs at its edges
  const stops = [
    ...lower.map(([z]) => z), lower[0][0] - 0.03, lower[lower.length - 1][0] + 0.03,
    ...axles.flatMap((axle) => [-1.012, -0.99, -0.76, -0.3, 0.3, 0.76, 0.99, 1.012].map((share) => axle + body.arch * share)),
  ];
  return loft(body, stationsThrough(stops, 0.8).map((z) => {
    const [bottom, top] = [body.bottomAt(z), Math.max(body.bottomAt(z), body.topAt(z))];
    const height = top - bottom;
    const shoulder = top - Math.min(0.09, height * 0.4);
    const waist = Math.min(shoulder, Math.max(bottom + height * 0.1, mix(sill, body.foot, 0.6)));
    const side = (y: number): Point => [body.sideX(y, z), y, z];
    const w = body.shape.halfWidth;
    return [side(bottom), side(waist), side(shoulder), [w * 0.94, top - Math.min(0.02, height * 0.1), z], [w * 0.8, top, z], [w * 0.42, top + 0.006, z], [0, top + 0.008, z]];
  }));
}

function glasshouse(body: Bodywork): THREE.BufferGeometry {
  const { cabin } = body.shape;
  return loft(body, stationsThrough(cabin.map(([z]) => z), 0.5).map((z) => {
    const bottom = body.foot - 0.06;
    const top = Math.max(heightAt(cabin, z), bottom + 0.02);
    const rim = top - Math.min(0.06, (top - bottom) * 0.35);
    const x = body.cabinX(top);
    return [[body.cabinX(bottom), bottom, z], [body.cabinX(rim), rim, z], [x - 0.05, top - 0.01, z], [x * 0.5, top + 0.006, z], [0, top + 0.01, z]];
  }));
}

const SIDES = [1, -1] as const;

/** Lays a flat outline over the nose, the tail or a side of the car. */
function drape(body: Bodywork, { corners, lift = 0 }: Patch, on: 'nose' | 'tail' | 'side', mirror: 1 | -1): THREE.BufferGeometry {
  const height = Math.max(...corners.map(([, y]) => y)) - Math.min(...corners.map(([, y]) => y));
  const along = Math.max(...corners.map(([a]) => a)) - Math.min(...corners.map(([a]) => a));
  const columns = Math.min(5, Math.max(1, Math.ceil(along / (on === 'side' ? 1.2 : 0.22))));
  const rows = Math.min(5, Math.max(1, Math.ceil(height / 0.045)));
  const out = (on === 'side' ? 0.007 : 0.013) + lift / 1000;
  const at = (u: number, v: number): Point => {
    const [a, y] = [0, 1].map((k) => mix(mix(corners[0][k], corners[1][k], u), mix(corners[3][k], corners[2][k], u), v));
    if (on === 'side') return body.warp([mirror * (body.sideX(y, a) + out), y, a]);
    const end = on === 'nose' ? 1 : -1;
    const [x, py, z] = body.warp([mirror * a, y, body.endZ(y, end)]);
    return [x, py + out * 0.5, z + end * out];
  };
  const quads: Point[][] = [];
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const [u0, u1, v0, v1] = [i / columns, (i + 1) / columns, j / rows, (j + 1) / rows];
      quads.push([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]);
    }
  }
  return surface(quads, on === 'side' ? [mirror, 0, 0] : [0, 0, on === 'nose' ? 1 : -1]);
}

/** Strip on the side of the glasshouse between two heights, clipped by the roof. */
function sideGlass(body: Bodywork, from: number, to: number, side: 1 | -1, low: number, below: number, out: number): THREE.BufferGeometry | null {
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 0.3));
  const quads: Point[][] = [];
  const point = (y: number, z: number): Point => body.warp([side * (body.cabinX(y) + out), y, z]);
  for (let i = 0; i < steps; i++) {
    const [z0, z1] = [mix(from, to, i / steps), mix(from, to, (i + 1) / steps)];
    const [top0, top1] = [z0, z1].map((z) => Math.max(low, heightAt(body.shape.cabin, z) - below));
    if (top0 - low < 0.01 && top1 - low < 0.01) continue;
    quads.push([point(low, z0), point(low, z1), point(top1, z1), point(top0, z0)]);
  }
  return quads.length ? surface(quads, [side, 0, 0]) : null;
}

/** Windscreen or rear window, just above the painted slope. */
function endGlass(body: Bodywork, end: 1 | -1): THREE.BufferGeometry {
  const { cabin } = body.shape;
  const [low, high] = end > 0 ? [cabin[0], cabin[1]] : [cabin[cabin.length - 1], cabin[cabin.length - 2]];
  const at = (x: number, t: number): Point => {
    const y = mix(low[1], high[1], t) + 0.016;
    return body.warp([x * (body.cabinX(y) - 0.055), y, mix(low[0], high[0], t) + end * 0.012]);
  };
  // In strips, because the body is rounded across
  const quads: Point[][] = [];
  for (let i = 0; i < 6; i++) {
    const [x0, x1] = [i / 3 - 1, (i + 1) / 3 - 1];
    for (const [low1, high1] of [[0.07, 0.5], [0.5, 0.97]]) quads.push([at(x0, low1), at(x1, low1), at(x1, high1), at(x0, high1)]);
  }
  return surface(quads, [0, 0.3, end]);
}

/** Wheel with its outer face towards +X; only what can be seen from outside. */
function wheelGeometry({ wheel, rims }: CarShape): THREE.BufferGeometry {
  const face = (radius: number, x: number, hex: number, segments = 12): THREE.BufferGeometry =>
    colored(new THREE.CircleGeometry(radius, segments).rotateY(Math.PI / 2).translate(x, 0, 0), hex);
  const patch = (length: number, width: number, from: number, x: number, turn: number, hex: number): THREE.BufferGeometry =>
    colored(new THREE.PlaneGeometry(width, length).rotateY(Math.PI / 2).translate(x, from + length / 2, 0).rotateX(turn), hex);
  // The tyre has no inner face; the wheel well hides it
  const parts = [colored(new THREE.CylinderGeometry(wheel, wheel, 0.21, 16, 1, true).rotateZ(Math.PI / 2), 0x18191b), face(wheel, 0.105, 0x18191b, 16)];
  if (rims === 'alloy') {
    parts.push(face(wheel * 0.7, 0.108, 0xaab0b5), face(wheel * 0.63, 0.11, 0x2c3033), face(wheel * 0.15, 0.118, 0xb9bfc4, 8));
    for (let spoke = 0; spoke < 5; spoke++) {
      for (const lean of SIDES) parts.push(patch(wheel * 0.62, wheel * 0.09, wheel * 0.05, 0.114, lean * 0.13 + (spoke / 5) * Math.PI * 2, 0xc0c5c9));
    }
  } else {
    // Pressed steel with holes around a hub cap
    parts.push(face(wheel * 0.68, 0.108, 0xb4b9bd), face(wheel * 0.3, 0.114, 0xd0d4d7, 10));
    for (let hole = 0; hole < 8; hole++) parts.push(patch(wheel * 0.11, wheel * 0.17, wheel * 0.43, 0.111, (hole / 8) * Math.PI * 2, 0x25282a));
  }
  return merged(parts);
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = mergeGeometries(parts, false);
  parts.forEach((part) => part.dispose());
  return geometry;
}

function build(shape: CarShape): CarParts {
  const body = new Bodywork(shape);
  const { halfWidth, wheel, axles, sill, cabin, doors, panes, lean } = shape;
  const { front, back, foot, roof, arch } = body;
  const paint = [lowerBody(body), glasshouse(body)];
  const shiny: THREE.BufferGeometry[] = [];
  const matte: THREE.BufferGeometry[] = [];
  const head: THREE.BufferGeometry[] = [];
  const tail: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry | null, look: CarFinish): void => {
    if (!geometry) return;
    if (look === 'paint') paint.push(plain(geometry));
    else if (look === 'head') head.push(plain(geometry));
    else if (look === 'tail') tail.push(plain(geometry));
    else (SHINY.has(look) ? shiny : matte).push(colored(geometry, COLORS[look]));
  };
  const addWarped = (geometry: THREE.BufferGeometry, look: CarFinish): void => add(body.warped(geometry), look);

  add(endGlass(body, 1), 'glass');
  add(endGlass(body, -1), 'glass');
  for (const patch of shape.nose) for (const side of patch.single ? [1] as const : SIDES) add(drape(body, patch, 'nose', side), patch.look);
  for (const patch of shape.tail) for (const side of patch.single ? [1] as const : SIDES) add(drape(body, patch, 'tail', side), patch.look);

  for (const side of SIDES) {
    for (const [from, to] of panes) add(sideGlass(body, from, to, side, foot + 0.07, 0.085, 0.01), 'glass');
    // Black pillars between the windows, and the strip below them
    for (let i = 1; i < panes.length; i++) add(sideGlass(body, panes[i - 1][1], panes[i][0], side, foot + 0.07, 0.085, 0.008), 'black');
    const [from, to] = [panes[0][0], panes[panes.length - 1][1]];
    add(surface([[[side * (body.cabinX(foot) + 0.016), foot + 0.05, from], [side * (body.cabinX(foot) + 0.016), foot + 0.05, to],
      [side * (body.cabinX(foot) + 0.012), foot + 0.07, to], [side * (body.cabinX(foot) + 0.012), foot + 0.07, from]].map((point) => body.warp(point as unknown as Point))], [side, 0, 0]),
    shape.cladding || shape.rims === 'steel' && !shape.bumpers ? 'black' : 'chrome');

    for (const patch of shape.sides) add(drape(body, patch, 'side', side), patch.look);
    for (const z of doors) {
      add(drape(body, { look: 'line', corners: [[z - 0.006, sill + 0.1], [z + 0.006, sill + 0.1], [z + 0.006, body.topAt(z) - 0.03], [z - 0.006, body.topAt(z) - 0.03]] }, 'side', side), 'line');
    }
    for (const z of doors.slice(1)) add(box(0.028, 0.028, 0.17, side * (body.sideX(foot - 0.12, z) + 0.012), foot - 0.12, z + 0.17), shape.cladding ? 'black' : 'chrome');

    // Mirrors: a painted shell on a black foot
    const mirrorZ = cabin[0][0] - 0.24;
    add(box(0.12, 0.03, 0.06, side * (halfWidth - 0.03), foot + 0.08, mirrorZ), 'black');
    add(new THREE.SphereGeometry(1, 8, 5).scale(0.085, 0.06, 0.06).translate(side * (halfWidth + 0.065), foot + 0.11, mirrorZ), shape.bumpers ? 'black' : 'paint');
    add(box(0.12, 0.075, 0.012, side * (halfWidth + 0.065), foot + 0.11, mirrorZ - 0.05), 'glass');

    for (const axle of axles) {
      // Dark lining of the wheel arch
      const lining = new THREE.CylinderGeometry(arch, arch, 0.25, 10, 1, true, -Math.PI / 2 - 0.25, Math.PI + 0.5);
      lining.index?.array.reverse();
      add(lining.rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(side * (halfWidth - 0.15), wheel, axle), 'black');
      if (!shape.cladding) continue;
      const rim = (angle: number, radius: number): Point => {
        const [y, z] = [Math.max(sill, wheel + Math.sin(angle) * radius), axle + Math.cos(angle) * radius];
        return body.warp([side * (body.sideX(y, z) + 0.012), y, z]);
      };
      const quads = Array.from({ length: 12 }, (_, i) => {
        const [a, b] = [i, i + 1].map((k) => mix(-0.12, Math.PI + 0.12, k / 12));
        return [rim(a, arch - 0.005), rim(b, arch - 0.005), rim(b, arch + 0.06), rim(a, arch + 0.06)];
      });
      add(surface(quads, [side, 0, 0]), 'black');
    }
    if (shape.roofRails) add(box(0.035, 0.035, 1.5, side * (halfWidth - lean - 0.12), roof + 0.035, -0.55), 'grey');
  }

  // Underside, and the walls of the wheel wells
  add(box(halfWidth * 2 - 0.42, 0.26, front - back - 0.5, 0, sill + 0.16, (front + back) / 2), 'black');
  for (const axle of axles) add(box(halfWidth * 2 - 0.52, arch + wheel - sill - 0.02, arch * 1.9, 0, (arch + wheel + sill) / 2 - 0.02, axle), 'black');

  for (const { x, y, radius } of shape.roundLamps ?? []) {
    for (const side of SIDES) {
      const disc = (r: number, out: number): THREE.BufferGeometry =>
        new THREE.CylinderGeometry(r, r, 0.03, 14).rotateX(Math.PI / 2).translate(side * x, y, body.endZ(y, 1) + out);
      addWarped(disc(radius + 0.012, 0.004), 'chrome');
      addWarped(disc(radius, 0.012), 'head');
    }
  }
  if (shape.bumpers !== undefined) {
    const y = shape.bumpers;
    for (const end of SIDES) {
      const z = body.endZ(y, end) + end * 0.05;
      addWarped(box(halfWidth * 2 + 0.03, 0.1, 0.12, 0, y, z, 6), 'black');
      addWarped(box(halfWidth * 2 - 0.02, 0.035, 0.126, 0, y + 0.022, z, 6), 'chrome');
      // Rubber corners that reach around the sides
      for (const side of SIDES) addWarped(box(0.05, 0.1, 0.32, side * (halfWidth + 0.005), y, z - end * 0.16), 'black');
    }
  }
  // Wipers at the foot of the windscreen
  const slope = Math.atan2(cabin[1][1] - cabin[0][1], cabin[0][0] - cabin[1][0]);
  for (const x of [-0.12, 0.42]) {
    const wiper = new THREE.BoxGeometry(0.5, 0.014, 0.018).rotateZ(0.12).rotateX(slope - Math.PI / 2 + 0.3);
    add(wiper.translate(x, mix(cabin[0][1], cabin[1][1], 0.14) + 0.03, mix(cabin[0][0], cabin[1][0], 0.14) + 0.02), 'black');
  }
  if (shape.aerial === 'fin') {
    const z = cabin[cabin.length - 3][0];
    add(new THREE.ConeGeometry(0.045, 0.09, 4).scale(0.45, 1, 1.8).translate(0, heightAt(cabin, z) + 0.05, z), 'paint');
  } else {
    add(new THREE.CylinderGeometry(0.006, 0.008, 0.42, 4).rotateX(-0.5).translate(0.3, heightAt(cabin, cabin[2][0]) + 0.16, cabin[2][0] - 0.12), 'black');
  }

  const track = halfWidth - 0.135;
  const left = wheelGeometry(shape);
  const right = left.clone().rotateY(Math.PI);
  const plate = (y: number, end: 1 | -1): Point => [0, y, body.endZ(y, end) + end * (shape.bumpers && end > 0 ? 0.11 : 0.022)];
  const corner = (patches: readonly Patch[], look: CarFinish, end: 1 | -1): Point => {
    const y = patches.find((patch) => patch.look === look)?.corners[2][1] ?? 0.75;
    return body.warp([halfWidth - 0.13, y - 0.05, body.endZ(y - 0.05, end)]);
  };
  return {
    paint: merged(paint), shiny: merged(shiny), matte: merged(matte), head: merged(head), tail: merged(tail),
    wheelRadius: wheel,
    wheels: axles.flatMap((z, i) => SIDES.map((side) => ({ x: side * track, z, front: i === 0, geometry: side > 0 ? left : right }))),
    plates: { front: plate(shape.plates[0], 1), back: plate(shape.plates[1], -1) },
    indicators: [corner(shape.nose, 'head', 1), corner(shape.tail, 'tail', -1)],
    roof,
  };
}

const cache = new Map<StreetCarBody, CarParts>();

/** The parts of a car; the same geometry every time, so do not change or dispose it. */
export function carParts(body: StreetCarBody): CarParts {
  const known = cache.get(body);
  if (known) return known;
  const parts = build(CAR_SHAPES[body]);
  cache.set(body, parts);
  return parts;
}
