/** The room behind a shop window: shelves with goods, a counter, lamps and the frame of the window. */
import * as THREE from 'three';
import type { ShopBuildingSpec, ShopInterior } from '../../data/city/types';
import { seeded } from '../cityBlocks';
import { collapseVertexColored, partBox, partCylinder, partPanel, partSphere, setViewDistance } from '../items/common';
import { addHomePiece, addHomeWall, isHome } from '../items/homeDisplays';
import { SHOP_COUNTER, SHOP_DEPTH, SHOP_FLOOR, shopWindowWidth, WINDOW } from '../shopInteriors';
import type { CityMaterials } from './materials';

/** The goods are too small to be seen from further away than this. */
const GOODS_VIEW_DISTANCE = 90;
const CEILING = 3;

interface Decor {
  wall: number;
  floor: number;
  shelf: number;
  counter: number;
  goods: readonly number[];
  /** Size of the goods: width, lowest and highest. */
  size: readonly [width: number, low: number, high: number];
}
const DECOR: Record<ShopInterior, Decor> = {
  grocery: { wall: 0xf1ecd8, floor: 0xcfc9bb, shelf: 0xd9dcdc, counter: 0xe0b92c, goods: [0xd8352b, 0xf0c02e, 0x2f7d46, 0x2b62a8, 0xf4f1e7, 0xe07b28], size: [0.2, 0.18, 0.34] },
  pharmacy: { wall: 0xf4f7f5, floor: 0xd9dedc, shelf: 0xffffff, counter: 0xe9efec, goods: [0xffffff, 0x8fc9b5, 0x4f9fc4, 0xe5665c, 0xf3e4b0], size: [0.15, 0.1, 0.22] },
  appliances: { wall: 0xdfe5ea, floor: 0xb9bec2, shelf: 0xf5f6f7, counter: 0x39424a, goods: [0xf7f8f8, 0xc9ced2, 0x2a2f34, 0xf7f8f8], size: [0.52, 0.3, 0.44] },
  restaurant: { wall: 0xe8c99a, floor: 0xa9805a, shelf: 0x7a5232, counter: 0x8a5a34, goods: [0x3f7d4f, 0x8c2f22, 0xe6d9b8, 0xd9983a, 0xf2efe6], size: [0.13, 0.16, 0.32] },
  pub: { wall: 0x6e4529, floor: 0x5f4029, shelf: 0x3b2416, counter: 0x4a2b17, goods: [0xc77f22, 0x2f6b3c, 0x7a2a1c, 0xe0c27a, 0x3c5a34, 0xd8d3c4], size: [0.09, 0.22, 0.36] },
  bakery: { wall: 0xf3dcb0, floor: 0xc39c6c, shelf: 0x9a6b3e, counter: 0xb07b45, goods: [0xc8883e, 0xb87530, 0xdca35a, 0xa8621f], size: [0.3, 0.11, 0.18] },
  sweets: { wall: 0xf7e3dc, floor: 0xc9a98a, shelf: 0xb98a55, counter: 0x7a4a2a, goods: [0xe8447a, 0xf2c43d, 0x4fae5b, 0xf28a2e, 0xf6e7ea, 0x8f3fa8], size: [0.17, 0.18, 0.3] },
  clothes: { wall: 0xf0ebe4, floor: 0xb89b78, shelf: 0xc9a579, counter: 0x5a4636, goods: [0xd9534f, 0x3f6fb0, 0xf2e6c9, 0x2f7a5b, 0xe8a23d, 0x6a4a8c], size: [0.36, 0.1, 0.24] },
  gym: { wall: 0xc9ced3, floor: 0x3a4046, shelf: 0x2a2f34, counter: 0xd9a514, goods: [0xd3221c, 0xf2c14e, 0x2e6da8, 0x15181b], size: [0.34, 0.16, 0.24] },
  office: { wall: 0xe7ebee, floor: 0x8f9aa2, shelf: 0xa87f55, counter: 0xa87f55, goods: [0x2b62a8, 0xc9382e, 0xf4f1e7, 0x3d8a57, 0x31383e], size: [0.1, 0.28, 0.32] },
  wedding: { wall: 0xf8ece6, floor: 0xb8453f, shelf: 0xd9b45a, counter: 0xf4ead8, goods: [0xffffff, 0xf3a9bf, 0xd9b45a], size: [0.2, 0.18, 0.3] },
  furniture: { wall: 0xefe6d6, floor: 0xb08a60, shelf: 0x8a5a34, counter: 0x8a5a34, goods: [0x3f6f73, 0xb5475f, 0xd2a24c, 0xcdbfa8], size: [0.36, 0.2, 0.34] },
  lighting: { wall: 0x4a4f57, floor: 0x9a948a, shelf: 0x2b3036, counter: 0x2b3036, goods: [0xfff1c4, 0xffe2a0, 0xfff8e6, 0xffd98a], size: [0.24, 0.22, 0.38] },
};

const surfaces = new Map<number, THREE.MeshStandardMaterial>();
/** A little light of its own, because no sunlight gets into the room. */
function lit(color: number, strength = 0.42): THREE.MeshStandardMaterial {
  const key = color * 100 + Math.round(strength * 100);
  const material = surfaces.get(key) ?? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: 0.9 });
  surfaces.set(key, material);
  return material;
}
const plains = new Map<number, THREE.MeshStandardMaterial>();
function plain(color: number): THREE.MeshStandardMaterial {
  const material = plains.get(color) ?? new THREE.MeshStandardMaterial({ color });
  plains.set(color, material);
  return material;
}

let goodsMaterial: THREE.MeshStandardMaterial | undefined;
/** Vertex colours that shine a little in their own colour. */
export function getGoodsMaterial(): THREE.MeshStandardMaterial {
  if (goodsMaterial) return goodsMaterial;
  goodsMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  goodsMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * 0.36;');
  };
  return goodsMaterial;
}

/** Box against the back wall, of which one only ever sees the top and the front. */
function addFront(parent: THREE.Object3D, w: number, h: number, d: number, color: number, x: number, y: number, z: number): void {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const { index } = geometry;
  // The faces of a box come in the order right, left, top, bottom, front, back
  if (index) geometry.setIndex([2, 4].flatMap((face) => Array.from({ length: 6 }, (_, k) => index.getX(face * 6 + k))));
  const mesh = new THREE.Mesh(geometry, plain(color));
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

/** Rack against the back wall, `width` metres wide, filled to four levels. */
function addRack(parent: THREE.Object3D, { shelf, goods, size: [width, low, high] }: Decor, x: number, z: number, rack: number, seed: number): void {
  const depth = 0.42;
  for (const side of [-1, 1]) addFront(parent, 0.05, 2.15, depth, shelf, x + side * (rack / 2 - 0.025), SHOP_FLOOR + 1.075, z);
  for (let level = 0; level < 4; level++) {
    const y = SHOP_FLOOR + 0.18 + level * 0.54;
    addFront(parent, rack - 0.1, 0.04, depth, shelf, x, y, z);
    const count = Math.floor((rack - 0.2) / (width + 0.035));
    // The same product stands side by side
    for (let i = 0; i < count; i++) {
      const pick = seeded(seed + level * 7 + Math.floor(i / 3));
      if (seeded(seed + level * 13 + i * 1.7) < 0.07) continue;
      const height = low + (high - low) * pick;
      addFront(parent, width, height, 0.26, goods[Math.floor(pick * 97) % goods.length], x + (i - (count - 1) / 2) * (width + 0.035), y + 0.02 + height / 2, z + 0.03);
    }
  }
}

/** Bottles behind the bar only; panelling, framed pictures, a television with the match and a dartboard on the rest of the wall. */
function addPubWall(parent: THREE.Object3D, decor: Decor, width: number, back: number, seed: number): void {
  const [left, right] = [SHOP_COUNTER.x - 2.2, SHOP_COUNTER.x + 2.2];
  for (const [i, x] of [SHOP_COUNTER.x - 1.1, SHOP_COUNTER.x + 1.1].entries()) addRack(parent, decor, x, back + 0.24, 2.1, seed + i * 31);
  for (const [from, to] of [[-width / 2, left], [right, width / 2]]) {
    addFront(parent, to - from, 1.05, 0.05, 0x43281a, (from + to) / 2, SHOP_FLOOR + 0.525, back + 0.03);
    addFront(parent, to - from, 0.06, 0.1, 0x2c1a10, (from + to) / 2, SHOP_FLOOR + 1.08, back + 0.05);
    for (let x = from + 0.9, i = 0; x < to - 0.5; x += 1.15, i++) {
      addFront(parent, 0.62, 0.5 + (i % 2) * 0.16, 0.04, 0xb98d3f, x, SHOP_FLOOR + 1.7, back + 0.03);
      addFront(parent, 0.5, 0.38 + (i % 2) * 0.16, 0.05, [0x2f4a5c, 0xe2d3ae, 0x7a2a1c, 0x3c5a34][(i + seed) % 4], x, SHOP_FLOOR + 1.7, back + 0.035);
    }
  }
  const screen = right + 1.6;
  addFront(parent, 1.6, 0.95, 0.09, 0x14171a, screen, SHOP_FLOOR + 1.85, back + 0.1);
  addFront(parent, 1.5, 0.84, 0.1, 0x3f9a45, screen, SHOP_FLOOR + 1.85, back + 0.105);
  addFront(parent, 0.02, 0.84, 0.11, 0xf2f5ee, screen, SHOP_FLOOR + 1.85, back + 0.11);
  const board = left - 1.3;
  for (const [radius, color, lift] of [[0.36, 0x17191b, 0], [0.28, 0xe8dcb8, 0.02], [0.17, 0xb0302a, 0.04], [0.06, 0x2f7d46, 0.06]]) {
    partCylinder(parent, radius, radius, 0.06, plain(color), board, SHOP_FLOOR + 1.75, back + 0.08 + lift, 16).rotation.x = Math.PI / 2;
  }
}

/** What stands on the floor in front of the racks, right of the counter. */
function addFloorGoods(parent: THREE.Object3D, kind: ShopInterior, decor: Decor, z: number, from: number, to: number): void {
  const steel = plain(0x9aa3a8);
  const [dark, white] = [plain(0x23282c), plain(0xf5f6f6)];
  for (let x = from, i = 0; x <= to; x += 1.7, i++) {
    if (kind === 'restaurant' || kind === 'pub') {
      partCylinder(parent, 0.04, 0.04, 0.72, dark, x, SHOP_FLOOR + 0.36, z, 6);
      partBox(parent, 0.8, 0.05, 0.8, plain(kind === 'pub' ? 0x7a4a28 : 0xf0e6d0), x, SHOP_FLOOR + 0.74, z);
      for (const side of [-1, 1]) {
        partBox(parent, 0.38, 0.05, 0.38, plain(decor.counter), x + side * 0.62, SHOP_FLOOR + 0.45, z);
        partBox(parent, 0.05, 0.9, 0.38, plain(decor.counter), x + side * 0.8, SHOP_FLOOR + 0.45, z);
      }
    } else if (kind === 'appliances') {
      // Washing machines and televisions in turn
      if (i % 2 === 0) {
        partBox(parent, 0.62, 0.86, 0.58, white, x, SHOP_FLOOR + 0.43, z);
        partCylinder(parent, 0.2, 0.2, 0.03, dark, x, SHOP_FLOOR + 0.42, z + 0.3, 16).rotation.x = Math.PI / 2;
        partBox(parent, 0.5, 0.07, 0.02, steel, x, SHOP_FLOOR + 0.77, z + 0.3);
      } else {
        partBox(parent, 1.1, 0.5, 0.4, plain(decor.counter), x, SHOP_FLOOR + 0.25, z);
        partBox(parent, 1.2, 0.7, 0.06, dark, x, SHOP_FLOOR + 0.92, z);
        partBox(parent, 1.1, 0.6, 0.02, plain(0x3f8fd0), x, SHOP_FLOOR + 0.92, z + 0.04);
      }
    } else if (kind === 'clothes') {
      partBox(parent, 1.2, 0.04, 0.04, steel, x, SHOP_FLOOR + 1.4, z);
      for (const side of [-1, 1]) partBox(parent, 0.04, 1.4, 0.04, steel, x + side * 0.6, SHOP_FLOOR + 0.7, z);
      for (let k = 0; k < 8; k++) partBox(parent, 0.06, 0.75, 0.42, plain(decor.goods[(i + k) % decor.goods.length]), x - 0.49 + k * 0.14, SHOP_FLOOR + 0.99, z);
    } else if (kind === 'gym') {
      // Treadmill, seen from behind
      partBox(parent, 0.75, 0.16, 1.5, dark, x, SHOP_FLOOR + 0.08, z);
      partBox(parent, 0.5, 0.02, 1.4, steel, x, SHOP_FLOOR + 0.17, z);
      for (const side of [-1, 1]) partBox(parent, 0.06, 1.15, 0.06, plain(decor.counter), x + side * 0.34, SHOP_FLOOR + 0.65, z - 0.6);
      partBox(parent, 0.74, 0.3, 0.08, dark, x, SHOP_FLOOR + 1.3, z - 0.6);
    } else if (isHome(kind)) addHomePiece(parent, kind, x, z, i);
    else if (kind === 'office') {
      partBox(parent, 1.2, 0.05, 0.65, plain(decor.counter), x, SHOP_FLOOR + 0.74, z);
      for (const side of [-1, 1]) partBox(parent, 0.05, 0.72, 0.6, plain(decor.counter), x + side * 0.55, SHOP_FLOOR + 0.36, z);
      partBox(parent, 0.5, 0.34, 0.04, dark, x, SHOP_FLOOR + 1.0, z);
    } else {
      // Low stand with baskets
      partBox(parent, 1.1, 0.6, 0.6, plain(decor.shelf), x, SHOP_FLOOR + 0.3, z);
      for (let k = 0; k < 6; k++) partBox(parent, 0.3, 0.16, 0.24, plain(decor.goods[(i + k) % decor.goods.length]), x - 0.35 + (k % 3) * 0.35, SHOP_FLOOR + 0.68, z - 0.14 + Math.floor(k / 3) * 0.28);
    }
  }
}

/** Fills the hole in the front, whose outside is `faceDist` metres towards +Z. */
export function addShopInterior(parent: THREE.Object3D, kind: ShopInterior, spec: ShopBuildingSpec, faceDist: number, materials: CityMaterials): void {
  const decor = DECOR[kind];
  const width = shopWindowWidth(spec);
  const back = faceDist - SHOP_DEPTH;
  const middle = faceDist - SHOP_DEPTH / 2;

  const room = new THREE.Group();
  room.name = `shop-interior-${kind}`;
  const height = CEILING - SHOP_FLOOR;
  partPanel(room, width, height, lit(decor.wall), 0, SHOP_FLOOR + height / 2, back);
  for (const side of [-1, 1]) partPanel(room, SHOP_DEPTH, height, lit(decor.wall, 0.34), (side * width) / 2, SHOP_FLOOR + height / 2, middle, (-side * Math.PI) / 2);
  partPanel(room, width, SHOP_DEPTH, lit(decor.floor, 0.3), 0, SHOP_FLOOR, middle).rotation.x = -Math.PI / 2;
  partPanel(room, width, SHOP_DEPTH, lit(0xf4f1ea, 0.34), 0, CEILING, middle).rotation.x = Math.PI / 2;
  for (let x = -width / 2 + 1.6; x < width / 2 - 1; x += 2.6) partBox(room, 1.5, 0.05, 0.22, materials.warmGlow, x, CEILING - 0.04, middle, false);

  // Glass between slim posts, with a double door right of the counter
  const pane = partPanel(room, width, WINDOW.top - WINDOW.bottom, materials.clearGlass, 0, (WINDOW.top + WINDOW.bottom) / 2, faceDist + 0.02);
  pane.renderOrder = 2;
  const posts = Math.round(width / 2.4);
  for (let i = 0; i <= posts; i++) partBox(room, 0.08, WINDOW.top - WINDOW.bottom, 0.1, materials.darkMetal, (i / posts - 0.5) * (width - 0.08), (WINDOW.top + WINDOW.bottom) / 2, faceDist + 0.03, false);
  for (const y of [WINDOW.bottom + 0.05, WINDOW.top - 0.05]) partBox(room, width, 0.1, 0.12, materials.darkMetal, 0, y, faceDist + 0.03, false);
  if (kind === 'lighting') {
    // Glass globes at different heights, all of them switched on
    for (let x = -width / 2 + 0.8, i = 0; x < width / 2 - 0.5; x += 0.9, i++) {
      const y = CEILING - 0.4 - (i % 3) * 0.22;
      partCylinder(room, 0.01, 0.01, CEILING - y, materials.darkMetal, x, (CEILING + y) / 2, faceDist - 0.8, 5);
      partSphere(room, 0.15, materials.warmGlow, x, y, faceDist - 0.8, 12, 8);
    }
  }
  parent.add(room);

  const goods = new THREE.Group();
  goods.name = 'shop-interior-goods';
  const racks = Math.floor((width - 0.4) / 2.2);
  const seed = spec.shopName.length * 7 + spec.width;
  if (kind === 'furniture' || kind === 'wedding') addHomeWall(goods, kind, width, back);
  else if (kind === 'pub') addPubWall(goods, decor, width, back, seed);
  else for (let i = 0; i < racks; i++) addRack(goods, decor, (i - (racks - 1) / 2) * 2.2, back + 0.24, 2.1, seed + i * 31);
  const { x, behind, length } = SHOP_COUNTER;
  partBox(goods, length, 0.95, 0.55, plain(decor.counter), x, SHOP_FLOOR + 0.475, faceDist - behind);
  partBox(goods, length + 0.1, 0.05, 0.65, plain(0xf1ece0), x, SHOP_FLOOR + 0.975, faceDist - behind);
  // Cash register
  partBox(goods, 0.36, 0.14, 0.32, plain(0x2a2f34), x - 0.9, SHOP_FLOOR + 1.07, faceDist - behind);
  partBox(goods, 0.32, 0.24, 0.04, plain(0x2a2f34), x - 0.9, SHOP_FLOOR + 1.26, faceDist - behind);
  addFloorGoods(goods, kind, decor, faceDist - 1.7, x + length / 2 + 2.2, width / 2 - 0.9);
  addFloorGoods(goods, kind, decor, faceDist - 1.7, -width / 2 + 0.9, x - length / 2 - 0.9);
  collapseVertexColored(goods);
  goods.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    part.material = getGoodsMaterial();
    part.castShadow = false;
    part.receiveShadow = false;
  });
  setViewDistance(goods, GOODS_VIEW_DISTANCE);
  parent.add(goods);
}
