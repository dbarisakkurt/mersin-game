/**
 * Flats above a shop, modelled window by window: balconies with a door behind
 * them, some closed with glass, roller shutters, awnings, air conditioners,
 * downpipes and dishes. For single houses one stands in front of; those that
 * repeat through the city are painted boxes from `blocks.ts`.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { HouseColumn, HouseFrontData, ShopBuildingSpec } from '../../data/city/types';
import { seeded } from '../cityBlocks';
import { collapseVertexColored, partBox, partCylinder, setViewDistance } from '../items/common';
import { litWindows } from '../night';
import { FLOOR, GROUND_FLOOR } from './facades';

/** Frames, railings and all that is on the balconies are not drawn from further away. */
const DETAIL_DISTANCE = 130;
const BALCONY = 1.35;
const SHARE: Readonly<Record<HouseColumn, number>> = { balcony: 1.7, room: 1, stairs: 0.75 };
const WINDOW = { sill: 0.95, height: 1.4 } as const;

const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x5d7482, roughness: 0.2, metalness: 0.15 }), 0.5);
const paints = new Map<string, THREE.MeshStandardMaterial>();
function paint(color: string): THREE.MeshStandardMaterial {
  const known = paints.get(color) ?? new THREE.MeshStandardMaterial({ color });
  paints.set(color, known);
  return known;
}
const WHITE = paint('#f1f1ec');
const SHUTTER = paint('#ddd9cc');
const METAL = paint('#4a4f53');
const CONCRETE = paint('#c9c2b4');
const PIPE = paint('#d8d3c7');
const GAS = paint('#d9a81e');
const CLAY = paint('#b1613f');
const LEAVES = paint('#4f7a3a');
const CLOTHES = ['#e8e6df', '#6f93b8', '#c96f5e', '#e3c76b', '#5c6b7c'].map(paint);

/** Front of something so thin that its other sides would not be noticed; `turn` as around the house. */
function strip(parent: THREE.Object3D, w: number, h: number, material: THREE.Material, x: number, y: number, z: number, turn = 0): void {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(turn), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

/** The parts of one house, while it is being built. */
interface Parts {
  /** What is seen from afar, everything smaller, and the window panes. */
  shell: THREE.Group;
  detail: THREE.Group;
  panes: THREE.BufferGeometry[];
}

/** A window in a wall facing +Z at `z`; `closed` is how much of it the roller shutter covers, 0 to 1. */
function addWindow({ detail, panes }: Parts, w: number, h: number, x: number, bottom: number, z: number, closed: number): void {
  const y = bottom + h / 2;
  partBox(detail, w + 0.16, h + 0.16, 0.08, WHITE, x, y, z + 0.03, false);
  panes.push(new THREE.PlaneGeometry(w, h).translate(x, y, z + 0.08));
  // Sashes, the box of the shutter and the marble sill
  for (const at of w > 1.1 ? [-0.5, 0, 0.5] : [-0.5, 0.5]) strip(detail, 0.07, h, WHITE, x + at * (w - 0.07), y, z + 0.12);
  strip(detail, w, 0.17, WHITE, x, bottom + h - 0.08, z + 0.15);
  partBox(detail, w + 0.3, 0.06, 0.24, CONCRETE, x, bottom - 0.08, z + 0.1, false);
  if (closed <= 0) return;
  const length = (h - 0.15) * closed;
  strip(detail, w - 0.08, length, SHUTTER, x, bottom + h - 0.15 - length / 2, z + 0.13);
  for (let slat = 0.2; slat < length; slat += 0.2) strip(detail, w - 0.08, 0.015, CONCRETE, x, bottom + h - 0.15 - slat, z + 0.14);
}

function addAirConditioner({ detail }: Parts, x: number, y: number, z: number): void {
  partBox(detail, 0.86, 0.58, 0.32, WHITE, x, y, z + 0.24, false);
  partCylinder(detail, 0.22, 0.22, 0.02, METAL, x - 0.12, y, z + 0.41, 12).rotation.x = Math.PI / 2;
  for (const side of [-0.3, 0.3]) partBox(detail, 0.04, 0.05, 0.42, METAL, x + side, y - 0.32, z + 0.2, false);
  partBox(detail, 0.05, 0.9, 0.05, PIPE, x + 0.5, y - 0.3, z + 0.03, false);
}

function addRailing({ shell, detail, panes }: Parts, front: HouseFrontData, wall: THREE.Material, w: number, x: number, y: number, z: number): void {
  const outer = z + BALCONY;
  const height = { solid: 0.95, iron: 0.35, glass: 0.18 }[front.rail];
  const parapet = front.rail === 'solid' ? paint(front.accent) : wall;
  partBox(shell, w, height, 0.12, parapet, x, y + height / 2, outer - 0.06);
  for (const side of [-1, 1]) partBox(shell, 0.12, height, BALCONY - 0.12, parapet, x + side * (w / 2 - 0.06), y + height / 2, z + (BALCONY - 0.12) / 2);
  if (front.rail === 'solid') {
    partBox(detail, w + 0.06, 0.05, 0.2, CONCRETE, x, y + height + 0.02, outer - 0.06, false);
    return;
  }
  const top = 1.02;
  partBox(detail, w, 0.05, 0.06, METAL, x, y + top, outer - 0.06, false);
  for (const side of [-1, 1]) partBox(detail, 0.05, 0.05, BALCONY - 0.1, METAL, x + side * (w / 2 - 0.05), y + top, z + BALCONY / 2, false);
  if (front.rail === 'glass') {
    panes.push(new THREE.PlaneGeometry(w - 0.1, top - height - 0.06).translate(x, y + (top + height) / 2, outer - 0.05));
    return;
  }
  const bars = Math.round(w / 0.16);
  for (let i = 0; i <= bars; i++) strip(detail, 0.025, top - height, METAL, x + (i / bars - 0.5) * (w - 0.08), y + (top + height) / 2, outer - 0.05);
  for (const side of [-1, 1]) {
    for (let d = 0.2; d < BALCONY - 0.1; d += 0.18) strip(detail, 0.025, top - height, METAL, x + side * (w / 2 - 0.05), y + (top + height) / 2, z + d, (side * Math.PI) / 2);
  }
}

/** A balcony with its door and window; `seed` decides what the family has done with it. */
function addBalcony(parts: Parts, front: HouseFrontData, wall: THREE.Material, w: number, x: number, y: number, z: number, seed: number): void {
  const { shell, detail, panes } = parts;
  const outer = z + BALCONY;
  partBox(shell, w, 0.16, BALCONY, CONCRETE, x, y - 0.02, z + BALCONY / 2);
  addRailing(parts, front, wall, w, x, y + 0.06, z);
  const use = seeded(seed + 0.13);
  addWindow(parts, 0.95, 2.1, x - w * 0.2, y + 0.12, z, 0);
  addWindow(parts, Math.min(1.5, w * 0.36), WINDOW.height, x + w * 0.2, y + WINDOW.sill, z, seeded(seed + 0.41) < 0.35 ? 0.55 : 0);
  if (use < 0.34) {
    // Closed with sliding panes, a "cam balkon"
    const [bottom, top] = [y + 1.08, y + FLOOR - 0.12];
    panes.push(new THREE.PlaneGeometry(w - 0.1, top - bottom).translate(x, (bottom + top) / 2, outer - 0.04));
    for (const side of [-1, 1]) panes.push(new THREE.PlaneGeometry(BALCONY - 0.1, top - bottom).rotateY((side * Math.PI) / 2).translate(x + side * (w / 2 - 0.02), (bottom + top) / 2, z + BALCONY / 2));
    const sashes = Math.max(3, Math.round(w / 0.85));
    for (let i = 0; i <= sashes; i++) strip(detail, 0.05, top - bottom, WHITE, x + (i / sashes - 0.5) * (w - 0.05), (bottom + top) / 2, outer - 0.01);
    for (const at of [bottom, top]) partBox(detail, w, 0.07, 0.08, WHITE, x, at, outer - 0.02, false);
    return;
  }
  if (use < 0.62) {
    // An awning against the sun, rolled out over the railing
    const awning = partBox(detail, w - 0.1, 0.03, 1.25, paint(front.awning), x, y + FLOOR - 0.62, outer + 0.34);
    awning.rotation.x = 0.7;
    partBox(detail, w - 0.1, 0.16, 0.02, WHITE, x, y + FLOOR - 1.1, outer + 0.82, false);
  } else if (use < 0.82) {
    // Laundry on a line
    partBox(detail, w - 0.3, 0.015, 0.015, METAL, x, y + 1.95, outer - 0.25, false);
    for (let i = 0; i < 4; i++) {
      const length = 0.55 + seeded(seed + i * 0.37) * 0.3;
      partBox(detail, 0.42, length, 0.02, CLOTHES[Math.floor(seeded(seed + i * 0.71) * CLOTHES.length)], x - w * 0.3 + i * 0.52, y + 1.94 - length / 2, outer - 0.25, false);
    }
  }
  // Flower pots on the floor behind the railing or along its top
  for (let i = 0; i < 3; i++) {
    if (seeded(seed + 2.1 + i) < 0.45) continue;
    const at = x + (i - 1) * w * 0.3;
    partBox(detail, 0.42, 0.18, 0.18, CLAY, at, y + 1.02, outer + 0.1, false);
    partBox(detail, 0.46, 0.2, 0.24, LEAVES, at, y + 1.2, outer + 0.1, false);
  }
}

/** Windows of the walls that do not face the street: `width` wide and turned by `turn`. */
function addPlainWall(parts: Parts, width: number, out: number, turn: number, floors: number, seed: number): void {
  const side: Parts = { shell: new THREE.Group(), detail: new THREE.Group(), panes: [] };
  const count = Math.max(2, Math.floor(width / 5));
  for (let floor = 1; floor < floors; floor++) {
    const y = GROUND_FLOOR + (floor - 1) * FLOOR;
    for (let i = 0; i < count; i++) {
      const small = (i + 1) % 3 === 0;
      const x = ((i + 0.5) / count - 0.5) * width;
      const at = seed + floor * 7 + i;
      addWindow(side, small ? 0.6 : 1.35, small ? 0.7 : WINDOW.height, x, y + (small ? 1.6 : WINDOW.sill), out, seeded(at) < 0.4 ? 0.3 + seeded(at + 0.5) * 0.6 : 0);
      if (!small && seeded(at + 0.8) < 0.4) addAirConditioner(side, x + 1.45, y + 0.6, out);
    }
  }
  side.detail.rotation.y = turn;
  parts.detail.add(side.detail);
  parts.panes.push(...side.panes.map((pane) => pane.rotateY(turn)));
}

/** Around (0, 0) and facing +Z; the shop fills the front of the ground floor. */
export function buildStreetHouse({ width, depth, floors, color, trimColor }: ShopBuildingSpec, front: HouseFrontData): THREE.Group {
  const parts: Parts = { shell: new THREE.Group(), detail: new THREE.Group(), panes: [] };
  const { shell, detail } = parts;
  const wall = paint(color);
  const trim = paint(trimColor);
  const accent = paint(front.accent);
  const face = depth / 2;
  const height = GROUND_FLOOR + (floors - 1) * FLOOR;
  const upper = height - GROUND_FLOOR;
  const seed = width * 31 + front.columns.length * 7;

  partBox(shell, width, upper, depth, wall, 0, GROUND_FLOOR + upper / 2, 0);
  // The ground floor is hollow behind the shop window
  for (const side of [-1, 1]) partBox(shell, 0.2, GROUND_FLOOR, depth, wall, side * (width / 2 - 0.1), GROUND_FLOOR / 2, 0);
  partBox(shell, width, GROUND_FLOOR, 0.2, wall, 0, GROUND_FLOOR / 2, 0.1 - face);
  partBox(shell, width + 0.2, 0.4, depth + 0.2, CONCRETE, 0, 0.2, 0);

  // The edges of the floors show in the wall
  for (let floor = 0; floor < floors; floor++) partBox(shell, width + 0.08, 0.24, depth + 0.08, trim, 0, GROUND_FLOOR + floor * FLOOR - 0.1, 0, false);
  const total = front.columns.reduce((sum, column) => sum + SHARE[column], 0);
  let left = -width / 2;
  front.columns.forEach((column, i) => {
    const w = (SHARE[column] / total) * width;
    const x = left + w / 2;
    left += w;
    if (column === 'stairs') partBox(shell, w * 0.72, upper + 1.3, 0.3, accent, x, GROUND_FLOOR + (upper + 1.3) / 2, face + 0.12);
    for (let floor = 1; floor < floors; floor++) {
      const y = GROUND_FLOOR + (floor - 1) * FLOOR;
      const at = seed + i * 17 + floor * 5;
      if (column === 'balcony') addBalcony(parts, front, wall, w * 0.92, x, y, face, at);
      else if (column === 'stairs') addWindow(parts, w * 0.36, 1.5, x, y + 0.9, face + 0.27, 0);
      else {
        addWindow(parts, Math.min(1.75, w * 0.6), WINDOW.height, x, y + WINDOW.sill, face, seeded(at + 0.3) < 0.5 ? 0.25 + seeded(at + 0.6) * 0.75 : 0);
        if (seeded(at + 0.9) < 0.45) addAirConditioner(parts, x, y + 0.42, face);
      }
    }
  });
  addPlainWall(parts, depth, width / 2, Math.PI / 2, floors, seed + 100);
  addPlainWall(parts, depth, width / 2, -Math.PI / 2, floors, seed + 200);
  addPlainWall(parts, width, face, Math.PI, floors, seed + 300);

  // Downpipes at both corners and the yellow gas pipe that climbs beside one of them
  for (const side of [-1, 1]) partBox(detail, 0.11, height - 0.3, 0.11, PIPE, side * (width / 2 - 0.12), (height + 0.3) / 2, face + 0.1, false);
  partBox(detail, 0.045, upper - 1, 0.045, GAS, 0.3 - width / 2, GROUND_FLOOR + (upper - 1) / 2, face + 0.07, false);

  // Parapet, stair tower and dishes; the water heaters are in solarHeaters.ts and keep clear of the tower
  for (const side of [-1, 1]) {
    partBox(shell, width + 0.3, 0.95, 0.22, trim, 0, height + 0.33, side * (face + 0.04));
    partBox(shell, 0.22, 0.95, depth, trim, side * (width / 2 + 0.04), height + 0.33, 0);
  }
  partBox(shell, 4.2, 2.5, 3.6, wall, -width * 0.18, height + 1.25, -depth * 0.12);
  partBox(shell, 4.6, 0.16, 4, CONCRETE, -width * 0.18, height + 2.58, -depth * 0.12);
  partBox(detail, 0.05, 3, 0.05, METAL, -width * 0.3, height + 1.5, -depth * 0.12, false);
  for (let i = 0; i < 4; i++) {
    const dish = partCylinder(detail, 0.42, 0.3, 0.07, PIPE, (seeded(seed + i) - 0.5) * width * 0.85, height + 1.15, face * 0.88, 10);
    dish.rotation.x = 0.95;
  }

  collapseVertexColored(shell, 0.88, 0.02);
  collapseVertexColored(detail, 0.7, 0.05);
  setViewDistance(detail, DETAIL_DISTANCE);
  const windows = new THREE.Mesh(mergeGeometries(parts.panes, false), glass);
  parts.panes.forEach((pane) => pane.dispose());
  const house = new THREE.Group();
  house.name = 'street-house';
  house.add(shell, detail, windows);
  return house;
}
