import * as THREE from 'three';
import { mergedMesh, translated } from '../geometry';
import { createTextTexture, partBox, partCylinder, partPanel } from '../items/common';
import { buildLighthouse } from '../items/lighthouse';
import { createGrassTexture, createLimestoneMaterial, createPlazaPavingTexture } from '../textures';
import { buildTree } from '../trees';
import { addMesh, addWall, wallFace } from './parts';
import type { LandmarkBuildContext } from './shared';
import { addBoxCollider } from './shared';
import { litWindows } from '../night';

type Point = readonly [x: number, z: number];

/** The water's edge; the land lies north of it. */
const QUAY = -54.6;
const FRONT = -63.5;
/** Shopping houses along the promenade: middle and length. */
const HOUSES = [{ x: -92, length: 58 }, { x: -20, length: 62 }, { x: 54, length: 58 }] as const;
/** The wide steps and the white wall with the emblem, at the west end of the middle house. */
const STEPS = { x: -39, width: 13, depth: 11 };
const FLOOR = 4.6;
const PIERS = [-118, -74, -30, 14, 58, 102];

const plain = (color: number, roughness = 0.8, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const wobble = (n: number): number => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/** Bar between two points, tapering towards the second. */
function bar(from: THREE.Vector3, to: THREE.Vector3, r: number, taper = 0.8, sides = 8): THREE.BufferGeometry {
  const direction = to.clone().sub(from);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  return new THREE.CylinderGeometry(r * taper, r, direction.length(), sides).applyQuaternion(turn).translate(...from.clone().addScaledVector(direction, 0.5).toArray());
}

/** Breakwater with sloping sides along a line; the top is 5 m wide. */
function breakwater(points: readonly Point[]): THREE.BufferGeometry {
  const profile = [[-7.5, -1.4], [-2.5, 1.55], [2.5, 1.55], [7.5, -1.4]];
  const positions: number[] = [];
  const index: number[] = [];
  points.forEach(([x, z], i) => {
    const [ax, az] = points[Math.max(0, i - 1)];
    const [bx, bz] = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(bx - ax, bz - az);
    for (const [out, y] of profile) positions.push(x + ((az - bz) / length) * out, y, z + ((bx - ax) / length) * out);
    if (i === 0) return;
    for (let k = 0; k < 3; k++) {
      const [a, b] = [(i - 1) * 4 + k, i * 4 + k];
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  });
  const end = (points.length - 1) * 4;
  index.push(0, 2, 1, 0, 3, 2, end, end + 1, end + 2, end, end + 2, end + 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const flat = geometry.toNonIndexed();
  flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((flat.getAttribute('position').count) * 2), 2));
  flat.computeVertexNormals();
  return flat;
}

/** Rocks, the walkway and the pale wall that keeps the waves out. */
function addBreakwaters(group: THREE.Group): void {
  const rock = new THREE.MeshStandardMaterial({ color: 0xc9beaa, roughness: 0.98, flatShading: true, side: THREE.DoubleSide });
  const block = plain(0xe2dccd, 0.9);
  const joint = plain(0xa79f8f, 0.95);
  const lamp = plain(0x5f666b, 0.5, 0.4);
  const west: Point[] = Array.from({ length: 9 }, (_, i): Point => {
    const a = (i / 8) * (Math.PI / 2);
    return [-150 - Math.sin(a) * 24, -52 + (1 - Math.cos(a)) * 60 + i * 6.7];
  });
  const lines: Point[][] = [[[-182, 62], [190, 62]], west, [[150, -14], [150, 60]]];
  for (const line of lines) {
    const mesh = addMesh(group, breakwater(line), rock, 0, 0, 0);
    mesh.receiveShadow = true;
  }
  const boulders: THREE.BufferGeometry[] = [];
  const pile = (x: number, z: number, dx: number, dz: number, seed: number): void => {
    for (const side of [-1, 1]) {
      const out = 3.8 + wobble(seed + side) * 3.4;
      const size = 0.8 + wobble(seed * 1.7 + side) * 1.1;
      boulders.push(translated(new THREE.DodecahedronGeometry(size, 0), x - dz * out * side, 1.5 - (out - 2.5) * 0.52, z + dx * out * side, seed, seed * 1.7, 0));
    }
  };
  lines.forEach((line, which) => {
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
      const length = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < length; s += 2.7) pile(ax + ((bx - ax) * s) / length, az + ((bz - az) * s) / length, (bx - ax) / length, (bz - az) / length, which * 977 + i * 131 + s);
    }
  });
  const pileMesh = mergedMesh(boulders, rock);
  if (pileMesh) group.add(pileMesh);
  // Wall of large blocks on the side of the open sea, lamps along the walkway
  partBox(group, 356, 1.9, 1.1, block, 8, 2.4, 64);
  partBox(group, 356, 0.16, 1.4, block, 8, 3.42, 64);
  for (let x = -166; x < 184; x += 5) partBox(group, 0.05, 1.9, 0.03, joint, x, 2.4, 63.44, false);
  for (let x = -160; x < 180; x += 28) {
    partCylinder(group, 0.06, 0.1, 4.6, lamp, x, 3.8, 60.6, 6);
    partCylinder(group, 0.5, 0.4, 0.12, lamp, x, 6.1, 60.6, 10);
  }
  buildLighthouse(group, 186, 1.5, 62);
}

/** Moored yacht with its bow towards +Z: sailing boat or motor cruiser. */
function yachtBuilder(): (sailing: boolean, size: number, seed: number) => THREE.Group {
  const [ivory, cream] = [plain(0xf4f2ec, 0.3), plain(0xe6dfcf, 0.35)];
  const hulls = [ivory, ivory, ivory, ivory, ivory, cream, cream, plain(0x1d3148, 0.3), plain(0x5d7f93, 0.35), plain(0x7c2128, 0.35)];
  const white = plain(0xf7f6f2, 0.35);
  const glass = litWindows(plain(0x22333f, 0.15, 0.4));
  const teak = plain(0xb08a5c);
  const steel = plain(0xb9c0c6, 0.4, 0.7);
  const covers = [plain(0x27508c, 0.85), plain(0x8b2f33, 0.85), plain(0xd9cfb8, 0.85)];
  const stripe = plain(0x2d6d8f, 0.5);
  return (sailing, size, seed) => {
    const yacht = new THREE.Group();
    const beam = sailing ? 1.3 : 1.6;
    const outline = new THREE.Shape();
    outline.moveTo(-beam * 0.82, -4);
    outline.lineTo(beam * 0.82, -4);
    outline.quadraticCurveTo(beam * 1.15, 0.6, 0, 4.9);
    outline.quadraticCurveTo(-beam * 1.15, 0.6, -beam * 0.82, -4);
    // Extruded upwards; the bottom is pulled in and the bow raised
    const hull = new THREE.ExtrudeGeometry(outline, { depth: 1.35, bevelEnabled: false, curveSegments: 5 });
    hull.rotateX(Math.PI / 2).translate(0, 1.1, 0);
    const points = hull.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
      if (y < 0.4) points.setXYZ(i, x * 0.72, y, z * 0.88);
      else points.setY(i, y + Math.max(0, z) ** 2 * 0.018);
    }
    hull.computeVertexNormals();
    const paint = hulls[Math.floor(wobble(seed + 0.3) * hulls.length)];
    addMesh(yacht, hull, paint, 0, 0, 0);
    partBox(yacht, beam * 1.35, 0.06, 2.2, teak, 0, 1.13, -2.7, false);
    partBox(yacht, beam * 1.45, 0.1, 0.7, teak, 0, 0.35, -4.3, false);
    for (const side of [-1, 1]) {
      for (const z of [-2.6, 0, 2]) partCylinder(yacht, 0.13, 0.13, 0.6, white, side * beam * (z > 1 ? 0.78 : 1), 0.6, z, 6);
    }
    const cover = covers[Math.floor(wobble(seed + 0.7) * covers.length)];
    if (sailing) {
      partBox(yacht, 1.3, 0.5, 3.2, white, 0, 1.4, 0.4);
      partBox(yacht, 1.34, 0.18, 2.4, glass, 0, 1.45, 0.4, false);
      partBox(yacht, 1.7, 0.08, 1.5, cover, 0, 2.6, -2.4);
      partCylinder(yacht, 0.06, 0.09, 11.5, steel, 0, 6.8, 1.1, 6);
      for (const y of [6.2, 9.2]) partBox(yacht, 1.5, 0.05, 0.08, steel, 0, y, 1.1, false);
      const boom = partCylinder(yacht, 0.2, 0.2, 3.6, cover, 0, 2.5, -0.8, 6);
      boom.rotation.x = Math.PI / 2;
      // Furled foresail and the stays
      const top = new THREE.Vector3(0, 12.3, 1.1);
      addMesh(yacht, bar(new THREE.Vector3(0, 1.6, 4.6), top, 0.1, 0.4, 5), white, 0, 0, 0);
      for (const [x, z] of [[0, -4], [-1.2, 0.8], [1.2, 0.8]]) addMesh(yacht, bar(new THREE.Vector3(x, 1.2, z), top, 0.018, 1, 3), steel, 0, 0, 0, false);
    } else {
      partBox(yacht, 2.3, 0.85, 4.3, white, 0, 1.6, 0.1);
      partBox(yacht, 2.34, 0.42, 3.6, glass, 0, 1.75, 0.3, false);
      const screen = partBox(yacht, 2, 0.85, 0.08, glass, 0, 1.75, 2.35, false);
      screen.rotation.x = -0.7;
      // Flying bridge under a hard top
      partBox(yacht, 2.1, 0.45, 2.6, white, 0, 2.2, -0.5);
      partBox(yacht, 1.95, 0.1, 2.5, white, 0, 3.4, -0.8);
      for (const x of [-0.85, 0.85]) partBox(yacht, 0.08, 1.05, 0.3, white, x, 2.9, -1.6, false);
      partBox(yacht, beam * 2.02, 0.1, 5, stripe, 0, 0.78, -1.4, false);
      partCylinder(yacht, 0.03, 0.04, 1.6, steel, 0, 4.2, -1.2, 4);
    }
    yacht.scale.setScalar(size);
    return yacht;
  };
}

function addPiers(group: THREE.Group): void {
  const deck = plain(0xb9b3a6, 0.85);
  const edge = plain(0x7d8488, 0.7);
  const pedestal = plain(0xf0f0ec, 0.5);
  const blue = plain(0x2f7fb0, 0.5);
  const steel = plain(0x8e979d, 0.45, 0.5);
  const red = plain(0xc4262b, 0.55);
  const buildYacht = yachtBuilder();
  PIERS.forEach((px, pier) => {
    partBox(group, 2.8, 0.35, 74, deck, px, 0.62, -17);
    partBox(group, 3, 0.4, 74.2, edge, px, 0.26, -17, false);
    // Broad head of the pier, where the largest yachts lie
    partBox(group, 16, 0.35, 3, deck, px, 0.62, 19);
    // Gate towards the promenade
    for (const x of [-1.3, 1.3]) partBox(group, 0.12, 2.3, 0.12, steel, px + x, 1.7, -52.6);
    partBox(group, 2.7, 0.35, 0.1, blue, px, 2.8, -52.6);
    partBox(group, 0.5, 0.75, 0.3, red, px + 1.05, 1.2, -48);
    for (let b = 0; b < 12; b++) {
      const z = -46 + b * 5.4;
      if (b % 3 === 1) {
        partBox(group, 0.28, 0.95, 0.28, pedestal, px, 1.25, z + 2.7);
        partBox(group, 0.3, 0.14, 0.3, blue, px, 1.75, z + 2.7, false);
      }
      for (const side of [-1, 1]) {
        if (b % 2 === 0) partBox(group, 7.5, 0.22, 0.8, deck, px + side * 5.1, 0.55, z + 2.7);
        const seed = pier * 31 + b * 7 + (side > 0 ? 3 : 0);
        if (wobble(seed) < 0.2) continue; // empty berth
        const sailing = wobble(seed + 2) < 0.55;
        const size = 0.82 + wobble(seed + 5) * 0.36;
        const yacht = buildYacht(sailing, size, seed);
        yacht.position.set(px + side * (2.1 + 4.3 * size), 0, z);
        yacht.rotation.y = (side * Math.PI) / 2;
        group.add(yacht);
      }
    }
    const large = buildYacht(pier % 3 === 1, 1.75, pier * 17 + 5);
    large.position.set(px, 0, 24.4);
    large.rotation.y = pier % 2 ? Math.PI / 2 : -Math.PI / 2;
    group.add(large);
  });
}

/** Heights of the front edge of a roof at its four folds, from west to east. */
const roofRise = (house: number): number[] => (house % 2 ? [13.2, 10.9, 9.7, 11.6] : [11.4, 9.7, 10.6, 13]);
const FOLDS = [0, 0.36, 0.72, 1];

/** Underside of the roof above the glass front; `share` runs from west to east. */
function ceilingAt(house: number, share: number): number {
  const rise = roofRise(house);
  const i = Math.max(1, FOLDS.findIndex((fold) => fold >= share));
  const edge = THREE.MathUtils.lerp(rise[i - 1], rise[i], (share - FOLDS[i - 1]) / (FOLDS[i] - FOLDS[i - 1]));
  // The glass stands a little more than half way from the front edge to the ridge
  return 9.7 + (edge - 9.7) * 0.57 - 0.42;
}

/** Folded white roof: the front edge runs up, down and up again, far out over the terrace. */
function roofGeometry(length: number, seed: number): THREE.BufferGeometry {
  const rise = roofRise(seed);
  const reach = seed % 2 ? [6.4, 4.2, 5.6, 7.2] : [6.8, 5.4, 3.9, 6.2];
  const rows = FOLDS.map((share, i) => {
    const x = (share - 0.5) * (length + 5);
    return [
      new THREE.Vector3(x, rise[i], FRONT + reach[i]), new THREE.Vector3(x, 9.7 + (rise[i] - 9.7) * 0.35, FRONT - 9), new THREE.Vector3(x, 9.3, FRONT - 21.5),
    ];
  });
  const positions: number[] = [];
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void => {
    for (const p of [a, b, c, a, c, d]) positions.push(p.x, p.y, p.z);
  };
  const under = (p: THREE.Vector3): THREE.Vector3 => p.clone().setY(p.y - 0.45);
  for (let i = 1; i < rows.length; i++) {
    const [left, right] = [rows[i - 1], rows[i]];
    for (let k = 1; k < 3; k++) {
      quad(left[k - 1], right[k - 1], right[k], left[k]);
      quad(under(left[k]), under(right[k]), under(right[k - 1]), under(left[k - 1]));
    }
    quad(under(left[0]), under(right[0]), right[0], left[0]);
    quad(left[2], right[2], under(right[2]), under(left[2]));
  }
  for (const [row, flip] of [[rows[0], false], [rows[3], true]] as const) {
    for (let k = 1; k < 3; k++) {
      if (flip) quad(under(row[k - 1]), under(row[k]), row[k], row[k - 1]);
      else quad(row[k - 1], row[k], under(row[k]), under(row[k - 1]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** Sun, wave and sail above the name, as on the portal wall. */
function createEmblemTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#f7f6f2';
  c.fillRect(0, 0, 512, 384);
  c.strokeStyle = '#ef9a2d';
  c.lineWidth = 20;
  c.beginPath();
  c.arc(256, 142, 92, Math.PI * 0.95, Math.PI * 1.85);
  c.stroke();
  c.fillStyle = '#2b9cc4';
  c.beginPath();
  c.moveTo(140, 176);
  c.quadraticCurveTo(250, 96, 392, 112);
  c.quadraticCurveTo(330, 190, 176, 198);
  c.fill();
  c.fillStyle = '#17627f';
  c.beginPath();
  c.moveTo(150, 208);
  c.quadraticCurveTo(270, 178, 350, 206);
  c.quadraticCurveTo(260, 200, 176, 224);
  c.fill();
  c.fillStyle = '#1b3a4d';
  c.textAlign = 'center';
  c.font = 'bold 74px "Chakra Petch", Arial, sans-serif';
  c.fillText('MERSİN', 256, 298);
  c.font = '48px "Chakra Petch", Arial, sans-serif';
  c.fillText('m a r i n a', 256, 350);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const SHOP_NAMES = ['KAHVE', 'BALIK EVİ', 'BUTİK', 'DONDURMA', 'YELKEN KULÜBÜ', 'KİTABEVİ', 'PASTANE', 'DENİZCİ', 'RESTORAN', 'GALERİ', 'MEZE', 'ÇİÇEKÇİ', 'FIRIN', 'BİSTRO'];

function addHouses(group: THREE.Group, cx: number, cz: number, ctx: LandmarkBuildContext): void {
  const stone = createLimestoneMaterial('#cdbf9f', 1, 1);
  const white = plain(0xf7f5ef, 0.6);
  const roof = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x4a4a4c });
  const dark = plain(0x30363b, 0.55, 0.2);
  const glass = litWindows(plain(0x4f7487, 0.1, 0.45));
  const lit = new THREE.MeshStandardMaterial({ color: 0x8d7a58, roughness: 0.3, emissive: 0xffc277, emissiveIntensity: 0.32 });
  const timber = plain(0x8a5c3c);
  const rail = plain(0xa9bfc6, 0.2, 0.3);
  const panels = [plain(0x4f8aa3), plain(0xd9c9a4), plain(0x37505e), plain(0xb9c3c6)];
  let shop = 0;
  HOUSES.forEach(({ x, length }, house) => {
    const middle = house === 1;
    // Stone ground floor; the middle house starts behind the steps
    const from = middle ? STEPS.x + STEPS.width / 2 : x - length / 2;
    const to = x + length / 2;
    addWall(group, to - from, FLOOR, 19, stone, (from + to) / 2, 0, FRONT - 9.5);
    if (middle) addWall(group, from - (x - length / 2), FLOOR, 19 - STEPS.depth, stone, (from + x - length / 2) / 2, 0, FRONT - 9.5 - STEPS.depth / 2);
    const face = wallFace(group, 0, FRONT, 0);
    const units = Math.floor((to - from - 1) / 6.6);
    for (let i = 0; i < units; i++) {
      const at = from + ((i + 0.5) / units) * (to - from);
      partBox(face, 4.9, 3.1, 0.16, dark, at, 1.65, 0.03, false);
      partBox(face, 4.6, 2.9, 0.1, lit, at, 1.6, 0.1, false);
      for (const dx of [-0.8, 0.8]) partBox(face, 0.09, 3, 0.1, dark, at + dx, 1.6, 0.17, false);
      partBox(face, 4.6, 0.08, 0.1, dark, at, 2.45, 0.17, false);
      const colors = ['#1d3b4c', '#7b2d26', '#2d5a49', '#3a3f45', '#a9672a'];
      const sign = new THREE.MeshStandardMaterial({ map: createTextTexture([{ text: SHOP_NAMES[shop++ % SHOP_NAMES.length], size: 58, color: '#fff7e8' }], colors[shop % colors.length], undefined, 512, 80), roughness: 0.5 });
      partPanel(face, 4.4, 0.68, sign, at, 3.72, 0.12);
      // Canvas awning on every other shop
      if (i % 2 === 0) partBox(face, 4.9, 0.07, 1.7, plain(0xf1ead8), at, 3.3, 0.85).rotation.x = 0.16;
    }
    // Terrace, glazed upper floor set back behind it, coloured panels in between
    partBox(group, length + 0.6, 0.3, 19.6, white, x, FLOOR + 0.15, FRONT - 9.5);
    partBox(group, length - 3, 4, 15, glass, x, FLOOR + 2.2, FRONT - 11.2);
    const upper = wallFace(group, x, FRONT - 3.7, 0);
    // The glass front follows the folds of the roof
    const glazing = new THREE.Shape([
      new THREE.Vector2((length - 3) / 2, FLOOR), new THREE.Vector2(-(length - 3) / 2, FLOOR),
      ...[0.03, 0.36, 0.72, 0.97].map((share) => new THREE.Vector2(((share - 0.5) / 0.47) * 0.5 * (length - 3), ceilingAt(house, share))),
    ]);
    addMesh(upper, new THREE.ExtrudeGeometry(glazing, { depth: 0.06, bevelEnabled: false }), glass, 0, 0, 0);
    const mullions = Math.round((length - 3) / 2.3);
    for (let i = 0; i <= mullions; i++) {
      const at = (i / mullions - 0.5) * (length - 3);
      const high = ceilingAt(house, 0.03 + (i / mullions) * 0.94) - FLOOR;
      partBox(upper, 0.12, high, 0.2, dark, at, FLOOR + high / 2, 0.05, false);
      if (i < mullions && wobble(house * 53 + i) < 0.3) partBox(upper, 2.1, 1.1, 0.08, panels[(i + house) % 4], at + 1.15, FLOOR + 1.1 + (i % 3) * 1.2, 0.05, false);
    }
    for (const y of [1.7, 2.9, 4.1]) partBox(upper, length - 3, 0.07, 0.14, dark, 0, FLOOR + y, 0.05, false);
    partBox(group, middle ? length - STEPS.width - 7 : length, 0.9, 0.06, rail, middle ? x + (STEPS.width + 7) / 2 : x, FLOOR + 0.75, FRONT + 0.1, false);
    partBox(group, middle ? length - STEPS.width - 7 : length, 0.07, 0.12, dark, middle ? x + (STEPS.width + 7) / 2 : x, FLOOR + 1.22, FRONT + 0.1, false);
    const cover = addMesh(group, roofGeometry(length, house), roof, x, 0, 0);
    cover.receiveShadow = true;
    // Slanted white columns up to the tip of the roof
    for (const share of [-0.33, 0.02, 0.36]) {
      const foot = new THREE.Vector3(x + share * length, 0, FRONT + 1.7);
      if (middle && share < 0) continue;
      addMesh(group, bar(foot, new THREE.Vector3(foot.x, 9.9, FRONT + 3.4), 0.2, 1.3, 10), white, 0, 0, 0);
    }
    for (let box = 0; box < 3; box++) partBox(group, 2.6, 1, 1.8, dark, x - 12 + box * 11, 10.2, FRONT - 17);
    for (let slat = 0; slat < 8; slat++) partBox(group, 0.5, FLOOR - 0.4, 0.12, timber, to - 0.6 - slat * 0.25, FLOOR / 2, FRONT + 0.25 - slat * 0.001, false);
    addBoxCollider(ctx, cx + x, cz + FRONT - 9.5, length, 19.6, 'Mersin Marina buildings', '#d5c09b');
  });

  // Wide steps up to the terrace
  const stepStone = plain(0x8c8a86, 0.9);
  const count = 15;
  for (let i = 0; i < count; i++) {
    const depth = STEPS.depth * (1 - i / count);
    partBox(group, STEPS.width, FLOOR / count, depth, stepStone, STEPS.x, (FLOOR / count) * (i + 0.5), FRONT - STEPS.depth + depth / 2, i === 0);
  }
  addWall(group, 0.6, FLOOR + 0.9, STEPS.depth, stone, STEPS.x + STEPS.width / 2, 0, FRONT - STEPS.depth / 2);
  // White wall leaning over beside them, up to the roof
  const portal = new THREE.Shape([[-5.4, 0], [3.4, 0], [5.6, 13], [-1.6, 13.9]].map(([x, y]) => new THREE.Vector2(x, y)));
  const wallX = STEPS.x - STEPS.width / 2 - 3.4;
  addMesh(group, new THREE.ExtrudeGeometry(portal, { depth: 0.7, bevelEnabled: false }), white, wallX, 0, FRONT + 0.2);
  partPanel(group, 5.4, 4.05, new THREE.MeshStandardMaterial({ map: createEmblemTexture(), roughness: 0.6 }), wallX + 0.6, 8.2, FRONT + 0.93);
  addBoxCollider(ctx, cx + wallX, cz + FRONT + 0.5, 9.4, 1, 'Mersin Marina portal');
}

/** Promenade between the houses and the water. */
function addPromenade(group: THREE.Group, cx: number, cz: number, ctx: LandmarkBuildContext): void {
  const paving = new THREE.MeshStandardMaterial({ map: createPlazaPavingTexture(56, 1.5), color: 0xf0dcb8, roughness: 0.85 });
  partBox(group, 300, 0.2, 8.9, paving, 0, 0.1, -59.05, false).receiveShadow = true;
  const band = plain(0x9d9a94, 0.9);
  for (let x = -144; x < 148; x += 12) partBox(group, 1.1, 0.02, 8.6, band, x, 0.21, -59, false);
  const coping = plain(0xe7e0d0, 0.85);
  partBox(group, 300, 0.32, 0.9, coping, 0, 0.16, QUAY);

  // Dark posts with a thin mesh, open at every pier
  const steel = plain(0x353b40, 0.5, 0.3);
  const fence: THREE.BufferGeometry[] = [];
  for (let x = -148; x <= 146; x += 3) {
    if (PIERS.some((pier) => Math.abs(pier - x) < 2)) continue;
    fence.push(translated(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6).toNonIndexed(), x, 0.85, QUAY - 0.5));
    if (PIERS.some((pier) => Math.abs(pier - x - 3) < 2)) continue;
    for (const y of [0.62, 0.92, 1.22]) fence.push(translated(new THREE.BoxGeometry(3, 0.025, 0.025).toNonIndexed(), x + 1.5, y, QUAY - 0.5));
  }
  // The fence is solid; at the piers a post in the middle keeps cars out
  const openings = PIERS.map((pier) => [pier - 2, pier + 2]);
  [-150, ...openings.flat(), 148].forEach((from, i, edges) => {
    if (i % 2 === 0) addBoxCollider(ctx, cx + (from + edges[i + 1]) / 2, cz + QUAY - 0.5, edges[i + 1] - from, 0.5, 'marina fence');
  });
  for (const pier of PIERS) {
    for (const dx of [-0.7, 0.7]) {
      partCylinder(group, 0.12, 0.14, 0.95, steel, pier + dx, 0.6, QUAY - 0.5, 10);
      addBoxCollider(ctx, cx + pier + dx, cz + QUAY - 0.5, 0.28, 0.28, 'marina bollard');
    }
  }
  const fenceMesh = mergedMesh(fence, steel);
  if (fenceMesh) group.add(fenceMesh);

  // Lamps with a round disc on top
  const lamp = plain(0x5d6469, 0.5, 0.4);
  const glow = new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffe2a8, emissiveIntensity: 0.6 });
  for (let x = -135; x <= 141; x += 23) {
    partCylinder(group, 0.07, 0.12, 5.6, lamp, x, 3, QUAY - 1.4, 8);
    partCylinder(group, 0.75, 0.6, 0.12, lamp, x, 6, QUAY - 1.4, 16);
    partCylinder(group, 0.16, 0.12, 0.4, glow, x, 5.62, QUAY - 1.4, 8);
    for (const dx of [-0.32, 0.32]) partBox(group, 0.05, 0.75, 0.05, lamp, x + dx, 5.65, QUAY - 1.4, false).rotation.z = dx * -1.1;
  }
  // Round white planters with a bench around a young palm or an olive tree
  const concrete = plain(0xf0ede4, 0.8);
  const bench = plain(0x96673f);
  const soil = plain(0x5b4632, 1);
  for (const x of [-126, -106, -84, -62, 22, 40, 66, 86]) {
    partCylinder(group, 1.25, 1.05, 0.62, concrete, x, 0.5, -59.4, 20);
    partCylinder(group, 1.1, 1.1, 0.05, soil, x, 0.82, -59.4, 16);
    partCylinder(group, 1.75, 1.75, 0.09, bench, x, 0.62, -59.4, 20);
    group.add(buildTree(x % 4 === 0 ? 'palm' : 'oleander', x, 0.75, -59.4, { scale: x % 4 === 0 ? 0.55 : 0.9 }));
    addBoxCollider(ctx, cx + x, cz - 59.4, 3, 3, 'planter');
  }
  // Red box with the life ring, and tables under parasols in front of the cafés
  const red = plain(0xc4262b, 0.5);
  const ring = plain(0xf26a2a, 0.6);
  for (const x of [-96, -8, 80]) {
    partBox(group, 0.9, 1.25, 0.45, red, x, 0.85, QUAY - 1.1);
    addMesh(group, new THREE.TorusGeometry(0.3, 0.08, 6, 14), ring, x, 0.95, QUAY - 1.36);
  }
  const canvas = plain(0xf5efdf, 0.9);
  const wood = plain(0x7b5638);
  for (const x of [-112, -100, -78, -70, -18, -8, 4, 36, 50, 60, 74]) {
    const z = FRONT + 2.6;
    partCylinder(group, 0.04, 0.05, 2.6, steel, x, 1.5, z, 6);
    addMesh(group, new THREE.ConeGeometry(1.75, 0.55, 8, 1, true), canvas, x, 2.75, z);
    partCylinder(group, 0.5, 0.5, 0.06, wood, x, 0.95, z, 12);
    for (const [dx, dz] of [[-0.85, 0], [0.85, 0], [0, 0.85]]) {
      partBox(group, 0.42, 0.07, 0.42, wood, x + dx, 0.65, z + dz, false);
      partBox(group, dx ? 0.05 : 0.42, 0.45, dx ? 0.42 : 0.05, wood, x + dx * 1.24, 0.9, z + dz * 1.24, false);
      partCylinder(group, 0.03, 0.03, 0.45, steel, x + dx, 0.42, z + dz, 4);
    }
  }
}

/** Curved steel plates in bright red on the lawn, after the abstract sculpture in the architects' drawings. */
function addSculpture(group: THREE.Group, x: number, z: number): void {
  const red = new THREE.MeshStandardMaterial({ color: 0xc8202c, roughness: 0.45, side: THREE.DoubleSide });
  const plate = (points: number[][], turn: number): void => {
    const [start, ...bends] = points;
    const shape = new THREE.Shape();
    shape.moveTo(start[0], start[1]);
    for (const [ax, ay, bx, by] of bends) shape.quadraticCurveTo(ax, ay, bx, by);
    addMesh(group, new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.07).rotateY(turn), red, x, 0.1, z);
  };
  plate([[0, 2.2], [1.6, 4.4, 4.6, 0], [2.4, 3, 0, 3.6]], 0.1);
  plate([[0, 2.2], [2, 4.2, 4.2, 0], [2.4, 3.2, 0, 3.6]], 2.4);
  plate([[0, 2.2], [1.5, 3.8, 3.8, 0], [2.6, 3.4, 0, 3.6]], -2);
  plate([[-0.8, 2], [0.2, 4.4, 0.6, 8], [1.1, 4.4, 0.9, 2]], 0.6);
  plate([[0, 3], [-2, 4.6, -4.4, 3.4], [-2, 3.8, 0, 2.4]], 0.4);
}

/** Open-air stage: two broad steps under white sails hung from tall masts. */
function addSailStage(parent: THREE.Group, x: number, z: number): void {
  const stage = new THREE.Group();
  stage.position.set(x, 0, z);
  parent.add(stage);
  const stone = plain(0xe3ddd0, 0.85);
  const slate = plain(0x4b4f52, 0.9);
  const mast = plain(0x565d63, 0.45, 0.4);
  const cable = plain(0x2c3236, 0.5, 0.4);
  const sail = new THREE.MeshStandardMaterial({ color: 0xf8f0dc, roughness: 0.75, side: THREE.DoubleSide, emissive: 0x4a453a });
  partBox(stage, 34, 0.35, 12, stone, 0, 0.17, 0);
  partBox(stage, 32, 0.35, 10.4, stone, 0, 0.52, 0);
  partBox(stage, 29, 0.03, 8, slate, 0, 0.71, 0, false);
  for (const sx of [-10.8, 0, 10.8]) {
    // One corner high on its mast, the opposite one half as high, the others low
    const corners = [[-5, 10.6, -4.2], [5.2, 4, -4.4], [5.4, 6.4, 4.2], [-4.8, 3.6, 4.6]].map(([dx, y, dz]) => new THREE.Vector3(sx + dx, y, dz));
    const cloth = new THREE.PlaneGeometry(1, 1, 12, 12);
    const points = cloth.getAttribute('position');
    const top = new THREE.Vector3();
    const bottom = new THREE.Vector3();
    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i) + 0.5;
      const v = points.getY(i) + 0.5;
      // The edges are cut in curves
      const a = u + (0.5 - u) * 1.7 * v * (1 - v);
      const b = v + (0.5 - v) * 1.7 * u * (1 - u);
      top.lerpVectors(corners[0], corners[1], a);
      bottom.lerpVectors(corners[3], corners[2], a);
      top.lerp(bottom, b);
      points.setXYZ(i, top.x, top.y, top.z);
    }
    cloth.computeVertexNormals();
    addMesh(stage, cloth, sail, 0, 0, 0);
    for (const corner of corners) {
      const outward = new THREE.Vector3(corner.x - sx, 0, corner.z).normalize();
      const head = corner.clone().addScaledVector(outward, 0.35).setY(corner.y + 0.5);
      const foot = new THREE.Vector3(corner.x, 0.6, corner.z).addScaledVector(outward, 0.1);
      addMesh(stage, bar(foot, head, 0.2), mast, 0, 0, 0);
      addMesh(stage, bar(corner, head, 0.03, 1, 4), cable, 0, 0, 0, false);
      for (const lean of [-0.8, 0.8]) {
        const anchor = foot.clone().add(new THREE.Vector3(outward.x * 1.1 + lean, 0, outward.z * 0.9)).setY(0.4);
        addMesh(stage, bar(anchor, head, 0.022, 1, 3), cable, 0, 0, 0, false);
      }
    }
  }
}

/**
 * 7. Mersin Marina (Eğriçam, west end of Sahil Yolu). From photos: a basin
 * behind a long pale breakwater, piers with moored yachts, cream paving with
 * grey bands, round planters, thin fence and an open stage under white sails.
 * From the architects' drawings: folded white roofs over a glazed upper floor
 * on a stone base, a slanted white wall with the emblem beside wide steps, and
 * a red sculpture on the lawn.
 */
export function buildMersinMarina(scene: THREE.Scene, cx: number, cz: number, ctx: LandmarkBuildContext): void {
  const group = new THREE.Group();
  group.name = 'mersin-marina';
  group.position.set(cx, 0, cz);
  addBreakwaters(group);
  addPiers(group);
  addPromenade(group, cx, cz, ctx);
  addHouses(group, cx, cz, ctx);

  addSailStage(group, 122, -68);
  addBoxCollider(ctx, cx + 122, cz - 68, 34, 12, 'Mersin Marina stage');
  const concrete = plain(0xd8cdb8, 0.9);
  partBox(group, 50, 0.16, 28, concrete, 116, 0.08, -78, false).receiveShadow = true;
  const lawn = new THREE.MeshStandardMaterial({ map: createGrassTexture(3, 3), roughness: 0.95 });
  // Lawns between the houses
  for (const x of [-57, 18]) {
    partBox(group, 11, 0.18, 15, lawn, x, 0.12, -72, false);
    group.add(buildTree('palm', x - 3, 0.2, -76), buildTree('palm', x + 3, 0.2, -70));
  }
  partBox(group, 13, 0.2, 13, lawn, 94, 0.14, -72, false);
  addSculpture(group, 94, -72);
  addBoxCollider(ctx, cx + 94, cz - 72, 7, 7, 'Mersin Marina sculpture');

  // Helipad in the west
  const pad = addMesh(group, new THREE.CylinderGeometry(11, 11, 0.22, 24), concrete, -140, 0.12, -78);
  pad.receiveShadow = true;
  const paint = plain(0xffffff, 0.8);
  addMesh(group, new THREE.RingGeometry(7.6, 8.4, 28).rotateX(-Math.PI / 2), paint, -140, 0.25, -78, false);
  for (const dx of [-1.8, 1.8]) partBox(group, 0.8, 0.02, 6, paint, -140 + dx, 0.24, -78, false);
  partBox(group, 3, 0.02, 0.8, paint, -140, 0.24, -78, false);
  scene.add(group);
}
