/** Houses of the mountain village and the seaside town, facing +Z with the middle of their walls at (0, 0). */
import * as THREE from 'three';
import type { NamedHouseData, VillageGoods } from '../../data/city/villageTypes';
import { addMesh, ashlarGeometry, hipRoofGeometry } from '../landmarks/parts';
import { createAwningTexture, createLimestoneMaterial, createSignTexture, createTerracottaRoofMaterial } from '../textures';
import type { VillageHouse } from '../villages';
import { addBeachMarketGoods } from './beachMarketGoods';
import { partBox, partCylinder, partPanel, partSphere } from './common';
import { litWindows } from '../night';

const FLOOR = 2.9;
const EAVES = 0.65;
/** On a slope the plinth has to reach the lowest corner. */
const PLINTH = 5;

const plain = new Map<string, THREE.MeshStandardMaterial>();
/** One material per colour, so that the houses of a village end up in few meshes. */
function paint(color: string, roughness = 0.86, metalness = 0): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}`;
  let material = plain.get(key);
  if (!material) plain.set(key, (material = new THREE.MeshStandardMaterial({ color, roughness, metalness })));
  return material;
}

interface Surfaces {
  stone: THREE.Material;
  tiles: THREE.Material;
  metal: THREE.Material;
  redMetal: THREE.Material;
  glass: THREE.Material;
}
let shared: Surfaces | undefined;
function surfaces(): Surfaces {
  if (shared) return shared;
  const tiles = createTerracottaRoofMaterial(1, 1);
  tiles.side = THREE.DoubleSide;
  const sheet = (color: number): THREE.Material => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.35, side: THREE.DoubleSide });
  return (shared = { stone: createLimestoneMaterial('#bfa983', 1, 1), tiles, metal: sheet(0x99a3a8), redMetal: sheet(0xa8382c), glass: litWindows(new THREE.MeshStandardMaterial({ color: '#3a4f5c', roughness: 0.18, metalness: 0.4 }), 0.6) });
}

/** Two slopes with the ridge along X and the eaves at y = 0. */
function gableRoof(width: number, depth: number, height: number): THREE.BufferGeometry {
  const [hw, hd] = [width / 2, depth / 2];
  const slope = Math.hypot(hd, height) / 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const s of [1, -1]) {
    const corners = [[-hw * s, 0, hd * s, 0], [hw * s, 0, hd * s, 0], [hw * s, height, 0, slope], [-hw * s, height, 0, slope]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z, v] = corners[i];
      positions.push(x, y, z);
      uvs.push(x / 3, v);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** Triangle of wall below a gable, on both ends of the house. */
function gableEnds(parent: THREE.Object3D, width: number, depth: number, height: number, y: number, material: THREE.Material): void {
  const shape = new THREE.Shape([new THREE.Vector2(-depth / 2, 0), new THREE.Vector2(depth / 2, 0), new THREE.Vector2(0, height)]);
  for (const side of [1, -1]) {
    const end = addMesh(parent, new THREE.ShapeGeometry(shape), material, (side * width) / 2, y, 0);
    end.rotation.y = (side * Math.PI) / 2;
  }
}

/** Window with a painted frame on one wall; `wall` 0 is the front, 1 the right, 2 the back and 3 the left. */
function addWindow(parent: THREE.Object3D, wall: number, half: number, along: number, y: number, w: number, h: number, frame: THREE.Material, shutters?: THREE.Material): void {
  const face = new THREE.Group();
  face.rotation.y = (wall * Math.PI) / 2;
  parent.add(face);
  partBox(face, w + 0.18, h + 0.18, 0.06, frame, along, y, half + 0.02, false);
  partBox(face, w, h, 0.06, surfaces().glass, along, y, half + 0.045, false);
  partBox(face, 0.06, h, 0.05, frame, along, y, half + 0.07, false);
  if (!shutters) return;
  for (const side of [-1, 1]) partBox(face, w * 0.45, h + 0.1, 0.05, shutters, along + side * (w * 0.73 + 0.09), y, half + 0.05, false);
}

const GOODS: Record<Exclude<VillageGoods, 'beachMarket'>, readonly string[]> = {
  bakery: ['#c98a45', '#dba35c', '#b87434'], honey: ['#d99a1f', '#5a2a18', '#8a5a2c'], butcher: ['#f4f4f0', '#b23a36'], cafe: ['#6d4527'], grocery: ['#d23c2a', '#e98a1f', '#4f8b35', '#e9c93a'],
  hardware: ['#4a525a', '#a8b0b3', '#c0392b'], textile: ['#a5281f', '#e8c05a', '#2f5f8a', '#6a2f6f'], beach: ['#ff7043', '#29a0c8', '#ffd23f', '#e84393'], fish: ['#c4d3da', '#8fa7b3'], gifts: ['#e8d6b8', '#59b3c4', '#d9705a'],
};

/** Shop window, sign and awning across the ground floor, with the goods on a bench in front. */
function addShopFront(parent: THREE.Object3D, width: number, half: number, { kind, name, sub, accent, goods = 'grocery' }: NamedHouseData): void {
  const wood = paint('#7a5534');
  partBox(parent, width - 2.4, 2.1, 0.08, surfaces().glass, -0.6, 1.4, half + 0.05, false);
  for (const x of [-width / 2 + 0.6, -0.6, width / 2 - 1.8]) partBox(parent, 0.12, 2.2, 0.12, paint(accent), x, 1.4, half + 0.08, false);
  partBox(parent, 1, 2.2, 0.1, wood, width / 2 - 1.1, 1.12, half + 0.06, false);
  partBox(parent, width - 1, 1.02, 0.16, paint(accent), 0, 3.02, half + 0.12, false);
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(name, sub, accent, '#ffffff', '#f7e2b0'), roughness: 0.45 });
  const signWidth = Math.min(width - 1.2, 9);
  if (goods === 'beachMarket' || kind === 'restaurant') {
    // On the railing of the balcony, which would hide it on the wall
    partBox(parent, signWidth + 0.12, 1.1, 0.06, paint(accent), 0, 3.65, half + 1.4);
    partPanel(parent, signWidth, 0.98, sign, 0, 3.65, half + 1.45);
  } else partPanel(parent, signWidth, 0.98, sign, 0, 3.02, half + 0.22);
  const awning = partBox(parent, width - 1.2, 0.07, 1.7, new THREE.MeshStandardMaterial({ map: createAwningTexture(accent, '#f7f2e7'), roughness: 0.8 }), 0, 2.36, half + 0.92);
  awning.rotation.x = 0.2;
  if (goods === 'cafe') {
    for (const x of [-3.2, 0.4]) {
      partCylinder(parent, 0.42, 0.42, 0.05, wood, x, 0.72, half + 1.3, 12);
      partCylinder(parent, 0.05, 0.07, 0.7, wood, x, 0.35, half + 1.3, 6);
      for (const side of [-0.75, 0.75]) partBox(parent, 0.36, 0.44, 0.36, paint('#a5281f'), x + side, 0.24, half + 1.3);
    }
    return;
  }
  if (goods === 'beachMarket') return addBeachMarketGoods(parent, width, half);
  // Crates and baskets in two steps
  const length = width - 4;
  partBox(parent, length, 0.5, 0.55, wood, -0.9, 0.25, half + 0.62);
  partBox(parent, length, 0.28, 0.5, wood, -0.9, 0.14, half + 1.12);
  const colors = GOODS[goods];
  const count = Math.floor(length / 0.72);
  for (let i = 0; i < count; i++) {
    const x = -0.9 - length / 2 + 0.4 + i * 0.72;
    for (const [y, z] of [[0.56, half + 0.62], [0.34, half + 1.12]]) {
      const color = paint(colors[(i + (y > 0.5 ? 0 : 1)) % colors.length]);
      if (goods === 'honey') partCylinder(parent, 0.13, 0.13, 0.3, color, x, y + 0.1, z, 10);
      else if (goods === 'grocery') for (const dx of [-0.16, 0.16]) partSphere(parent, 0.16, color, x + dx, y + 0.04, z, 7, 5);
      else partBox(parent, 0.56, 0.14, 0.38, color, x, y, z, false);
    }
  }
}

/** Two floors of rubble, plaster or boards below a low roof, with a wooden balcony. */
export function buildMountainHouse(group: THREE.Object3D, { look, named, seed }: Pick<VillageHouse, 'look' | 'named' | 'seed'>): void {
  const { width, depth, floors, lower, upper, roof = 'tiles', gable } = look;
  const { stone } = surfaces();
  const wood = paint(look.accent);
  const wall = paint(look.wall);
  const [hw, hd] = [width / 2, depth / 2];
  addMesh(group, ashlarGeometry(width + 0.24, PLINTH + 0.3, depth + 0.24), stone, 0, 0.3 - (PLINTH + 0.3) / 2, 0);
  const height = floors * FLOOR + 0.3;
  for (let floor = 0; floor < floors; floor++) {
    const y = 0.3 + floor * FLOOR;
    const isStone = floor === 0 && lower === 'stone' && floors + (upper === 'boards' ? 1 : 0) > 1;
    if (isStone) addMesh(group, ashlarGeometry(width, FLOOR, depth), stone, 0, y + FLOOR / 2, 0);
    else partBox(group, width, FLOOR, depth, wall, 0, y + FLOOR / 2, 0);
    if (upper === 'boards' && !isStone) {
      // Weathered upright boards
      for (let x = -hw + 0.3; x < hw; x += 0.62) for (const side of [-1, 1]) partBox(group, 0.07, FLOOR, 0.05, wood, x, y + FLOOR / 2, side * (hd + 0.01), false);
    }
    const shutters = upper === 'boards' ? undefined : wood;
    const frame = paint(upper === 'boards' ? '#6a5640' : '#f7f4ec');
    if (floor > 0 || !named) {
      for (const x of floor === 0 ? [-width * 0.3, width * 0.32] : [-width * 0.33, width * 0.33]) addWindow(group, 0, hd, x, y + 1.6, 1, 1.25, frame, shutters);
    }
    for (const side of [1, 3]) addWindow(group, side, hw, seed % 2 ? 1.4 : -1.2, y + 1.6, 0.95, 1.15, frame);
    addWindow(group, 2, hd, width * 0.2, y + 1.6, 0.95, 1.1, frame);
  }
  if (!named) partBox(group, 1.05, 2.15, 0.1, wood, 0, 1.38, hd + 0.04, false);
  if (floors > 1) {
    // Balcony on posts, with a door
    const y = 0.3 + FLOOR;
    const w = named ? width - 0.6 : width * 0.62;
    partBox(group, w, 0.14, 1.35, wood, 0, y, hd + 0.68);
    partBox(group, 0.95, 2.05, 0.08, wood, 0, y + 1.1, hd + 0.04, false);
    partBox(group, w, 0.09, 0.09, wood, 0, y + 0.95, hd + 1.3, false);
    for (let x = -w / 2 + 0.05; x <= w / 2; x += 0.42) partBox(group, 0.05, 0.9, 0.05, wood, x, y + 0.5, hd + 1.3, false);
    for (const side of [-1, 1]) {
      partBox(group, 0.07, 0.07, 1.3, wood, (side * w) / 2, y + 0.95, hd + 0.66, false);
      partBox(group, 0.14, height - 0.1, 0.14, wood, side * (w / 2 - 0.07), height / 2, hd + 1.28);
    }
  }
  const cover = surfaces()[roof];
  const rise = depth * (roof === 'tiles' ? 0.24 : 0.2);
  // The roof comes forward over the balcony
  const reach = floors > 1 ? 0.75 : 0.2;
  const [roofWidth, roofDepth] = [width + EAVES * 2, depth + EAVES * 2 + reach];
  partBox(group, roofWidth, 0.12, roofDepth, wood, 0, height + 0.04, reach / 2);
  if (gable) {
    addMesh(group, gableRoof(roofWidth, roofDepth, rise), cover, 0, height + 0.1, reach / 2);
    gableEnds(group, width, roofDepth, rise, height + 0.09, upper === 'boards' ? wood : wall);
  } else addMesh(group, hipRoofGeometry(roofWidth, roofDepth, rise), cover, 0, height + 0.1, reach / 2);
  partBox(group, 0.62, 1.5, 0.62, stone, width * 0.24, height + rise * 0.6 + 0.3, -depth * 0.12);
  partBox(group, 0.8, 0.1, 0.8, paint('#8a8478'), width * 0.24, height + rise * 0.6 + 1.1, -depth * 0.12);
  if (named) return addShopFront(group, width, hd, named);
  if (seed % 3 !== 0) {
    // Firewood for the winter along the side wall
    const log = paint('#8b6239');
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 6; i++) partCylinder(group, 0.13, 0.13, 0.8, log, hw + 0.55, 0.42 + row * 0.25, -hd + 1 + i * 0.27 + (row % 2) * 0.13, 6).rotation.z = Math.PI / 2;
    }
  }
}

/** White house with a flat roof, a balcony at every room and water heaters on top. Hotels are larger and have their name on the roof. */
export function buildSeasideHouse(group: THREE.Object3D, { look, named }: Pick<VillageHouse, 'look' | 'named'>): void {
  const { width, depth, floors } = look;
  const wall = paint(look.wall);
  const accent = paint(look.accent);
  const white = paint('#f5f3ec');
  const [hw, hd] = [width / 2, depth / 2];
  const height = 0.3 + floors * FLOOR;
  partBox(group, width + 0.3, 1.3, depth + 0.3, paint('#b9b0a0'), 0, -0.35, 0);
  partBox(group, width, height, depth, wall, 0, height / 2, 0);
  partBox(group, width + 0.3, 0.7, depth + 0.3, white, 0, height + 0.25, 0);
  const isShop = named?.kind === 'shop';
  const rooms = Math.max(2, Math.floor(width / 4.2));
  const bay = width / rooms;
  for (let floor = 0; floor < floors; floor++) {
    const y = 0.3 + floor * FLOOR;
    for (let room = 0; room < rooms; room++) {
      const x = -hw + bay * (room + 0.5);
      if (floor > 0) {
        partBox(group, 1.9, 2.15, 0.08, surfaces().glass, x, y + 1.12, hd + 0.03, false);
        partBox(group, 0.08, 2.15, 0.1, white, x, y + 1.12, hd + 0.05, false);
        partBox(group, bay - 0.7, 0.16, 1.3, white, x, y - 0.02, hd + 0.65);
        partBox(group, bay - 0.7, 0.07, 0.07, accent, x, y + 0.98, hd + 1.24, false);
        for (let k = 0; k <= 6; k++) partBox(group, 0.045, 0.95, 0.045, accent, x - (bay - 0.8) / 2 + ((bay - 0.8) * k) / 6, y + 0.5, hd + 1.24, false);
        for (const side of [-1, 1]) partBox(group, 0.1, 1, 1.24, wall, x + side * (bay / 2 - 0.4), y + 0.5, hd + 0.64);
      } else if (!isShop && room !== Math.floor(rooms / 2)) addWindow(group, 0, hd, x, y + 1.5, 1.6, 1.4, white);
      addWindow(group, 2, hd, x, y + 1.55, 1.1, 1.15, white);
    }
    for (const side of [1, 3]) for (const along of [-depth * 0.24, depth * 0.24]) addWindow(group, side, hw, along, y + 1.55, 1, 1.15, white);
  }
  // Water heaters
  for (let i = 0; i < Math.max(1, Math.floor(width / 8)); i++) {
    const x = -hw + 2.6 + i * 5.5;
    partBox(group, 1.9, 0.07, 1.5, paint('#1e334a', 0.2, 0.5), x, height + 1.2, -hd * 0.3).rotation.x = 0.6;
    partCylinder(group, 0.3, 0.3, 1.9, paint('#dce1e6', 0.3, 0.6), x, height + 1.85, -hd * 0.3 - 0.75, 10).rotation.z = Math.PI / 2;
    for (const side of [-0.8, 0.8]) partBox(group, 0.06, 1.3, 0.06, paint('#8a9196'), x + side, height + 1.1, -hd * 0.3 - 0.75, false);
  }
  if (!named) {
    partBox(group, 1.3, 2.3, 0.1, accent, -hw + bay * (Math.floor(rooms / 2) + 0.5), 1.45, hd + 0.05, false);
    return;
  }
  if (isShop) return addShopFront(group, width, hd, named);
  // Hotel: glazed lobby below a canopy, name over the door and on the roof
  const x = -hw + bay * (Math.floor(rooms / 2) + 0.5);
  partBox(group, 4, 2.4, 0.1, surfaces().glass, x, 1.5, hd + 0.05, false);
  partBox(group, 5.4, 0.22, 2.6, accent, x, 2.95, hd + 1.35);
  for (const side of [-1, 1]) partCylinder(group, 0.09, 0.09, 2.9, white, x + side * 2.45, 1.45, hd + 2.4, 8);
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(named.name, named.sub, look.accent, '#ffffff', '#f7e2b0'), roughness: 0.45 });
  partBox(group, 11.2, 2.5, 0.3, accent, 0, height + 2, hd - 0.3);
  partPanel(group, 11, 2.4, sign, 0, height + 2, hd - 0.13);
  for (const side of [-1, 1]) partBox(group, 0.12, 1, 0.12, white, side * 4.5, height + 0.6, hd - 0.4, false);
}
