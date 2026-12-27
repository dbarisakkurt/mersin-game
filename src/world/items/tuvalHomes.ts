/**
 * Tuval Evleri, the Akbelen housing estate of 1987 on Akbelen Bulvarı: rows of
 * plain houses with two floors above the ground floor whose end walls, facing
 * the avenue, carry murals. From press photos and Street View: painted
 * shutters, window grilles, balconies full of washing, water heaters on the
 * flat roofs, and a low stone wall with a green fence along the pavement.
 */
import * as THREE from 'three';
import type { MuralId } from '../../data/city/types';
import type { StreetCarBody } from './carShapes';
import type { CityContext } from '../build/place';
import { seeded } from '../cityBlocks';
import { buildMuralWall, MURAL_WALL, muralWall } from '../murals';
import { createSignTexture, createStuccoMaterial } from '../textures';
import { buildTree } from '../trees';
import { addBoxCollider, collapseByMaterial, collapseVertexColored, partBox, partCylinder, partPanel, setViewDistance } from './common';
import { buildParkedCar } from './parkedCar';
import { litWindows } from '../night';

export const TUVAL_FLOORS = 3;
const FLOOR = MURAL_WALL.height / TUVAL_FLOORS;
const HEIGHT = MURAL_WALL.height;
const WIDTH = MURAL_WALL.width;
/** Garden between the pavement and the murals. */
const GARDEN = 4;
/** Grilles, slats and other thin parts are not drawn from further away. */
const DETAIL_DISTANCE = 150;
/** Windows, balconies and roof gear; beyond this only the painted walls are left. */
const PARTS_DISTANCE = 500;
const BALCONY = 1.15;

const paint = (color: THREE.ColorRepresentation, roughness = 0.8): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });

const LOOK = {
  frame: paint(0xf2f1ec), curtain: paint(0xe4dfd2), sill: paint(0xcfc8ba), slab: paint(0xe6e2d8), iron: paint(0x3a3431), whiteIron: paint(0xe9e7e0),
  tin: paint(0x9aa3a6), door: paint(0x6b4a35), tank: paint(0xeef0f0), panel: paint(0x1d2c44), roof: paint(0xb3aa9b), chimney: paint(0x9c5a40),
  unit: paint(0xe5e3db), fan: paint(0x54585a), pipe: paint(0x5a4038), stone: paint(0xb7a183), stoneDark: paint(0x96806a), fence: paint(0x1f5a41),
  asphalt: paint(0x55575a), kerb: paint(0xc9c4b8), paving: paint(0xb98f7e), soil: paint(0x6f8450),
};
const GLASS = litWindows(new THREE.MeshStandardMaterial({ color: 0x2b3d47, roughness: 0.15, metalness: 0.4 }), 0.45);
const LAUNDRY = [0xf4f1ea, 0xc4473c, 0x3f76a8, 0xe0b64a, 0x7aa77a, 0xd9a7b0].map((color) => paint(color));
const CARS: ReadonlyArray<readonly [StreetCarBody, string, string]> = [
  ['sedan', '#7d1f24', '33 AKB 87'], ['hatchback', '#d9d9d4', '33 TVL 201'], ['sedan', '#4e6a7c', '33 AEK 415'], ['hatchback', '#2d3238', '33 BNR 602'],
];

/** Colour of the shutters; houses without shutters have none. */
const SHUTTERS: Partial<Record<MuralId, THREE.MeshStandardMaterial>> = {
  girl: paint(0x2456a6), almond: paint(0x4c94d0), calla: paint(0x35b35c), sea: paint(0xc0413a),
};

const stucco = new Map<string, THREE.MeshStandardMaterial>();
function plaster(color: string): THREE.MeshStandardMaterial {
  const material = stucco.get(color) ?? createStuccoMaterial(color, 3, 1);
  stucco.set(color, material);
  return material;
}

/** Where the parts of a house go: solid ones, panes, and thin ones that are only drawn up close. */
interface Layers {
  solid: THREE.Group;
  glass: THREE.Group;
  detail: THREE.Group;
}

/** The same place in every layer: a wall seen from outside, its foot in the middle at (0, 0, 0). */
function face(layers: Layers, x: number, z: number, rotY: number): Layers {
  const spot = (parent: THREE.Group): THREE.Group => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    parent.add(group);
    return group;
  };
  return { solid: spot(layers.solid), glass: spot(layers.glass), detail: spot(layers.detail) };
}

interface WindowLook {
  width?: number;
  height?: number;
  grille?: THREE.Material;
  shutters?: THREE.Material;
}

/** White two-part window with its middle at (x, y). */
function addWindow({ solid, glass, detail }: Layers, x: number, y: number, seed: number, { width = 1.5, height = 1.3, grille, shutters }: WindowLook = {}): void {
  partBox(glass, width - 0.1, height - 0.1, 0.05, GLASS, x, y, 0.045, false);
  for (const side of [-1, 1]) {
    partBox(solid, 0.09, height, 0.12, LOOK.frame, x + side * (width / 2 - 0.045), y, 0.06, false);
    partBox(solid, width, 0.09, 0.12, LOOK.frame, x, y + side * (height / 2 - 0.045), 0.06, false);
    if (width > 1 && seeded(seed + side) < 0.68) partBox(solid, width / 2 - 0.16, height - 0.2, 0.02, LOOK.curtain, x + (side * width) / 4, y, 0.075, false);
    if (!shutters) continue;
    const at = x + side * (width / 2 + 0.38);
    partBox(solid, 0.68, height + 0.1, 0.07, shutters, at, y, 0.045, false);
    for (let k = -4; k <= 4; k++) partBox(detail, 0.54, 0.05, 0.05, shutters, at, y + (k * height) / 9.4, 0.095, false).rotation.x = 0.5;
  }
  if (width > 1) partBox(solid, 0.08, height, 0.12, LOOK.frame, x, y, 0.06, false);
  partBox(solid, width + 0.2, 0.07, 0.24, LOOK.sill, x, y - height / 2 - 0.04, 0.1, false);
  if (!grille) return;
  const bars = Math.round(width / 0.18);
  for (let k = 0; k <= bars; k++) partBox(detail, 0.025, height + 0.1, 0.025, grille, x - width / 2 + (k * width) / bars, y, 0.24, false);
  for (const dy of [-0.5, 0, 0.5]) partBox(detail, width, 0.03, 0.025, grille, x, y + dy * height, 0.24, false);
}

function addAirConditioner({ solid, detail }: Layers, x: number, y: number): void {
  partBox(solid, 0.85, 0.6, 0.34, LOOK.unit, x, y, 0.27);
  partCylinder(detail, 0.22, 0.22, 0.03, LOOK.fan, x - 0.12, y, 0.45, 14).rotation.x = Math.PI / 2;
  partBox(detail, 0.05, 1.3, 0.05, LOOK.unit, x + 0.5, y - 0.6, 0.05, false);
}

/** Balcony with a door behind it: with railings, washing, or closed with tin by the family. */
function addBalcony({ solid, glass, detail }: Layers, x: number, floor: number, seed: number, wall: THREE.Material): void {
  const width = 3;
  const y = floor * FLOOR;
  const ground = floor === 0;
  const front = BALCONY;
  partBox(glass, 1.5, 2.1, 0.05, GLASS, x, y + 1.2, 0.05, false);
  for (const dx of [-0.75, 0, 0.75]) partBox(solid, 0.09, 2.2, 0.12, LOOK.frame, x + dx, y + 1.2, 0.06, false);
  partBox(solid, 1.6, 0.09, 0.12, LOOK.frame, x, y + 2.3, 0.06, false);
  partBox(solid, 0.62, 1.9, 0.02, LOOK.curtain, x - 0.37, y + 1.2, 0.08, false);
  if (ground) partBox(solid, width, 0.3, front, LOOK.slab, x, 0.15, front / 2);
  else partBox(solid, width, 0.16, front, LOOK.slab, x, y, front / 2);
  const kind = seeded(seed + 0.17);
  if (ground || kind < 0.3) {
    // Masonry parapet; downstairs with a grille up to the balcony above
    partBox(solid, width, 0.85, 0.1, wall, x, y + 0.5, front - 0.05);
    for (const side of [-1, 1]) partBox(solid, 0.1, 0.85, front, wall, x + side * (width / 2 - 0.05), y + 0.5, front / 2);
    if (ground) for (let k = 0; k <= 14; k++) partBox(detail, 0.03, 1.9, 0.03, LOOK.iron, x - width / 2 + 0.05 + (k * (width - 0.1)) / 14, 1.85, front - 0.05, false);
    if (ground) partBox(solid, width, 0.05, 0.05, LOOK.iron, x, 2.1, front - 0.05, false);
  } else if (kind < 0.48) {
    partBox(solid, width, 1.1, 0.06, LOOK.tin, x, y + 0.62, front - 0.03);
    for (const side of [-1, 1]) partBox(solid, 0.06, 1.1, front, LOOK.tin, x + side * (width / 2 - 0.03), y + 0.62, front / 2);
    for (let k = 0; k < 16; k++) partBox(detail, 0.04, 1.1, 0.03, LOOK.unit, x - width / 2 + 0.1 + k * 0.187, y + 0.62, front + 0.01, false);
    partBox(solid, width + 0.1, 0.05, front + 0.35, LOOK.tin, x, y + 2.55, (front + 0.35) / 2).rotation.x = 0.1;
  } else {
    partBox(solid, width, 0.06, 0.06, LOOK.iron, x, y + 1.02, front - 0.05, false);
    for (const side of [-1, 1]) partBox(solid, 0.06, 0.06, front, LOOK.iron, x + side * (width / 2 - 0.03), y + 1.02, front / 2, false);
    for (let k = 0; k <= 18; k++) partBox(detail, 0.025, 0.95, 0.025, LOOK.iron, x - width / 2 + 0.03 + (k * (width - 0.06)) / 18, y + 0.55, front - 0.05, false);
    for (let k = 1; k < 6; k++) for (const side of [-1, 1]) partBox(detail, 0.025, 0.95, 0.025, LOOK.iron, x + side * (width / 2 - 0.03), y + 0.55, (k * front) / 6, false);
    for (let k = 0; k < 4; k++) {
      if (seeded(seed + k * 0.7) < 0.35) continue;
      const drop = 0.5 + seeded(seed + k) * 0.4;
      partBox(solid, 0.5, drop, 0.03, LAUNDRY[Math.floor(seeded(seed + k * 1.9) * LAUNDRY.length)], x - 1.05 + k * 0.7, y + 1.05 - drop / 2, front + 0.02);
    }
  }
}

function addEntrance({ solid, glass, detail }: Layers, x: number): void {
  partBox(solid, 1.5, 2.3, 0.1, LOOK.door, x, 1.25, 0.05, false);
  for (const dx of [-0.35, 0.35]) partBox(glass, 0.42, 1, 0.04, GLASS, x + dx, 1.65, 0.11, false);
  for (const dx of [-0.35, 0.35]) for (const k of [-1, 0, 1]) partBox(detail, 0.025, 1, 0.03, LOOK.iron, x + dx + k * 0.14, 1.65, 0.14, false);
  partBox(solid, 2.2, 0.12, 1.1, LOOK.slab, x, 2.6, 0.55);
  partBox(solid, 2, 0.14, 1.2, LOOK.slab, x, 0.07, 0.6);
}

/** Flat roof with water heaters, chimneys and dishes. */
function addRoof({ solid, detail }: Layers, x: number, z: number, length: number, seed: number): void {
  partBox(solid, WIDTH + 0.36, 0.2, length + 0.36, LOOK.roof, x, HEIGHT + 0.1, z);
  const heaters = Math.floor(length / 4.6);
  for (let i = 0; i < heaters; i++) {
    const at = z - length / 2 + ((i + 0.5) * length) / heaters;
    const side = i % 2 ? 1 : -1;
    const hx = x + side * 3.3;
    partCylinder(solid, 0.32, 0.32, 1.5, LOOK.tank, hx, HEIGHT + 1.65, at, 12).rotation.z = Math.PI / 2;
    const panel = partBox(solid, 1.7, 0.07, 1.6, LOOK.panel, hx, HEIGHT + 0.85, at + 0.95);
    panel.rotation.x = 0.7;
    for (const dx of [-0.6, 0.6]) partBox(detail, 0.05, 1.3, 0.05, LOOK.tin, hx + dx, HEIGHT + 0.85, at, false);
    if (seeded(seed + i) < 0.5) partCylinder(solid, 0.48, 0.48, 0.9, LOOK.tank, hx - side * 2.2, HEIGHT + 0.65, at - 0.6, 12);
    else {
      const dish = partCylinder(solid, 0.42, 0.12, 0.14, LOOK.unit, hx - side * 2.4, HEIGHT + 1, at, 12);
      dish.rotation.x = 1.1;
      partBox(detail, 0.05, 0.8, 0.05, LOOK.tin, hx - side * 2.4, HEIGHT + 0.6, at - 0.1, false);
    }
  }
  for (const dz of [-0.24, 0.3]) {
    partBox(solid, 0.7, 1.1, 0.6, LOOK.chimney, x + 0.6, HEIGHT + 0.7, z + dz * length);
    partBox(solid, 0.9, 0.1, 0.8, LOOK.sill, x + 0.6, HEIGHT + 1.32, z + dz * length);
  }
}

/** One house around (x, z), its mural towards +Z. */
function addHouse(layers: Layers, mural: MuralId, x: number, z: number, length: number, seed: number): void {
  const wall = plaster(muralWall(mural));
  const shutters = SHUTTERS[mural];
  partBox(layers.solid, WIDTH, HEIGHT, length, wall, x, HEIGHT / 2, z);
  addRoof(layers, x, z, length, seed);

  // The mural goes on around the windows of the flats
  const end = face(layers, x, z + length / 2, 0);
  const picture = buildMuralWall(mural);
  picture.position.z = 0.03;
  end.solid.add(picture);
  for (let floor = 0; floor < TUVAL_FLOORS; floor++) {
    const y = floor * FLOOR + 1.6;
    if (mural === 'sea') {
      addWindow(end, 1.2, y + 0.4, seed + floor, { width: 0.7, height: 0.7 });
      continue;
    }
    if (mural === 'almond' && floor === 0) {
      addWindow(end, 0.2, y, seed, { width: 0.7, height: 0.7, grille: LOOK.whiteIron });
      continue;
    }
    for (const side of [-1, 1]) {
      const grille = floor === 0 || seeded(seed + floor * 3 + side) < 0.35 ? LOOK.whiteIron : undefined;
      addWindow(end, side * 4.05, y, seed + floor * 5 + side, { grille, shutters: mural === 'girl' && floor > 0 ? shutters : undefined, width: mural === 'girl' ? 1.3 : 1.5 });
    }
  }
  if (mural === 'pearl') addAirConditioner(end, 2.7, 3.7);
  if (mural === 'almond') partCylinder(end.solid, 0.06, 0.06, HEIGHT, LOOK.pipe, 0.95, HEIGHT / 2, 0.1, 8);

  const back = face(layers, x, z - length / 2, Math.PI);
  for (let floor = 0; floor < TUVAL_FLOORS; floor++) {
    for (const dx of [-3.4, 3.4]) addWindow(back, dx, floor * FLOOR + 1.6, seed + floor * 11 + dx, { grille: floor === 0 ? LOOK.iron : undefined, shutters });
  }

  // Long sides: the stairs in the middle, on each side of them a balcony and a window
  for (const side of [-1, 1]) {
    const long = face(layers, x + (side * WIDTH) / 2, z, (side * Math.PI) / 2);
    addEntrance(long, 0);
    for (let floor = 0; floor < TUVAL_FLOORS; floor++) {
      const y = floor * FLOOR + 1.6;
      const at = seed + side * 17 + floor * 7;
      if (floor > 0) addWindow(long, 0, y - 0.4, at, { width: 0.8, height: 0.9 });
      for (const half of [-1, 1]) {
        addBalcony(long, half * length * 0.22, floor, at + half * 3, wall);
        addWindow(long, half * (length / 2 - 1.8), y, at + half, { grille: floor === 0 || seeded(at + half * 5) < 0.3 ? LOOK.iron : undefined, shutters });
        if (seeded(at + half * 9) < 0.4 && floor > 0) addAirConditioner(long, half * (length / 2 - 1.8), y - 1.15);
      }
    }
  }
}

/** Low wall of field stones with a wire fence, from x0 to x1. */
function addGardenWall({ solid, detail }: Layers, x0: number, x1: number, z: number): void {
  const length = x1 - x0;
  const middle = (x0 + x1) / 2;
  partBox(solid, length, 0.7, 0.4, LOOK.stone, middle, 0.35, z);
  partBox(solid, length + 0.06, 0.08, 0.48, LOOK.sill, middle, 0.74, z, false);
  for (let k = 0; k < length * 3; k++) {
    const [w, h] = [0.2 + seeded(k + x0) * 0.26, 0.12 + seeded(k * 1.3 + x0) * 0.12];
    const at = Math.min(x1 - w / 2, Math.max(x0 + w / 2, x0 + (k / 3)));
    partBox(detail, w, h, 0.05, k % 2 ? LOOK.stoneDark : LOOK.kerb, at, 0.14 + (k % 3) * 0.2, z + 0.2, false);
  }
  const posts = Math.max(1, Math.round(length / 2.4));
  for (let k = 0; k <= posts; k++) partBox(solid, 0.06, 1.1, 0.06, LOOK.fence, x0 + 0.05 + (k * (length - 0.1)) / posts, 1.3, z, false);
  for (let y = 1; y < 1.9; y += 0.2) partBox(detail, length, 0.02, 0.02, LOOK.fence, middle, y, z, false);
  for (let k = 1; k < length / 0.25; k++) partBox(detail, 0.015, 1, 0.015, LOOK.fence, x0 + k * 0.25, 1.3, z, false);
}

export function buildTuvalHomes(city: CityContext, width: number, depth: number, title: string, murals: readonly MuralId[]): THREE.Group {
  const { scene, colliders, buildings } = city;
  const group = new THREE.Group();
  group.name = 'tuval-homes';
  const layer = (): THREE.Group => new THREE.Group();
  const layers: Layers = { solid: layer(), glass: layer(), detail: layer() };

  const front = depth / 2;
  const length = depth - GARDEN - 1.2;
  const houseZ = front - GARDEN - length / 2;
  const step = width / murals.length;
  murals.forEach((mural, i) => {
    const x = -width / 2 + (i + 0.5) * step;
    const seed = MURAL_WALL.width * i + mural.length * 13;
    addHouse(layers, mural, x, houseZ, length, seed);
    addBoxCollider(colliders, x, houseZ, WIDTH, length, title);
    for (const side of [-1, 1]) {
      for (const half of [-1, 1]) addBoxCollider(colliders, x + side * (WIDTH / 2 + BALCONY / 2), houseZ + half * length * 0.22, BALCONY, 3, 'tuval balcony');
    }
    buildings.push({ x, z: houseZ, width: WIDTH, depth: length, color: muralWall(mural), ...(i === Math.floor(murals.length / 2) ? { label: 'Tuval Evleri' } : {}) });

    // Front garden with a shrub on each side, so that the picture stays in view
    partBox(layers.solid, WIDTH, 0.08, GARDEN - 0.4, LOOK.soil, x, 0.06, front - GARDEN / 2 - 0.2, false);
    addGardenWall(layers, x - WIDTH / 2, x + WIDTH / 2, front - 0.3);
    addBoxCollider(colliders, x, front - 0.3, WIDTH, 0.5, 'tuval garden wall');
    for (const side of [-1, 1]) scene.add(buildTree('oleander', x + side * 4.6, 0.08, front - 1.9, { colliders }));

    // Pavement along the houses
    for (const side of [-1, 1]) partBox(layers.solid, 1.5, 0.12, depth - 0.6, LOOK.paving, x + side * (WIDTH / 2 + 0.75), 0.06, 0, false);
  });

  // Lanes between the houses, open to the avenue, with a car or two
  const lane = step - WIDTH - 3;
  for (let i = 1; i < murals.length; i++) {
    const x = -width / 2 + i * step;
    partBox(layers.solid, lane, 0.05, depth, LOOK.asphalt, x, 0.045, 0, false);
    const [body, color, plate] = CARS[(i + murals[0].length) % CARS.length];
    buildParkedCar(scene, x + lane / 2 - 1.15, houseZ - 3 + i * 2, Math.PI / 2, colliders, { body, paint: color, plate });
  }

  const board = new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'AKBELEN TOPLU KONUTLARI • 1987', '#1d5262', '#ffffff', '#f2c14e'), roughness: 0.5 });
  const boardX = -width / 2 + (step - WIDTH) / 2 + 1.5;
  partPanel(layers.solid, 2.7, 0.76, board, boardX, 1.4, front - 0.24);

  collapseByMaterial(layers.glass, false);
  collapseVertexColored(layers.solid, 0.82, 0.02);
  collapseByMaterial(layers.solid);
  collapseVertexColored(layers.detail, 0.7, 0.05);
  setViewDistance(layers.detail, DETAIL_DISTANCE);
  // The textured walls and murals are merged with the city afterwards and stay
  setViewDistance(layers.solid, PARTS_DISTANCE);
  setViewDistance(layers.glass, PARTS_DISTANCE);
  group.add(layers.solid, layers.glass, layers.detail);
  scene.add(group);
  return group;
}
