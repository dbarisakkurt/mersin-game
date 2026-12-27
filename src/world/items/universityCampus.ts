/** The campus of Mersin Üniversitesi beyond its gate, facing +Z: library, faculty of engineering, an open-air theatre and the square between them. */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { slab } from '../build/ground';
import { buildTree } from '../props';
import { createPlazaPavingTexture, createSignTexture } from '../textures';
import { buildBikeRack } from './bikeRack';
import { buildBus } from './bus';
import { addBoxCollider, addFlagpole, createTextTexture, partBox, partCylinder, partPanel } from './common';
import { buildFountain } from './fountain';
import { buildSchoolBench } from './schoolBench';
import { litWindows } from '../night';

const paint = (color: number, roughness = 0.8, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });

interface Palette {
  stone: THREE.Material;
  white: THREE.Material;
  brick: THREE.Material;
  glass: THREE.Material;
  dark: THREE.Material;
  steel: THREE.Material;
  wood: THREE.Material;
}

/** Name of a building in raised letters on a dark board. */
function nameBoard(parent: THREE.Object3D, text: string, sub: string, width: number, x: number, y: number, z: number): void {
  partBox(parent, width + 0.3, width * 0.13 + 0.3, 0.2, paint(0x1c2f4a), x, y, z);
  partPanel(parent, width, width * 0.13, new THREE.MeshStandardMaterial({ map: createTextTexture([{ text, size: 76 }, { text: sub, size: 34, color: '#e9cf8f' }], '#1c2f4a', undefined, 1024, 133), roughness: 0.5 }), x, y, z + 0.12);
}

/** Library: a glass hall between stone fins below a roof that stands far out, with book spines as sun screens. */
function buildLibrary({ scene, colliders, buildings }: CityContext, mats: Palette): void {
  const at = { x: -29, z: -12, w: 30, d: 22 };
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  scene.add(group);
  const height = 12.6;
  partBox(group, at.w, height, at.d, mats.stone, 0, height / 2, 0);
  partBox(group, at.w + 4, 0.8, at.d + 5, mats.white, 0, height + 0.4, 1);
  partBox(group, at.w - 8, 2.6, at.d - 9, mats.glass, 0, height + 2.1, -1);
  partBox(group, at.w - 7, 0.3, at.d - 8, mats.white, 0, height + 3.5, -1);
  partBox(group, at.w - 5, height - 2.4, 0.2, mats.glass, 0, height / 2 + 0.2, at.d / 2 + 0.06, false);
  for (const y of [4.4, 8.4]) partBox(group, at.w - 5, 0.35, 0.3, mats.white, 0, y, at.d / 2 + 0.12, false);
  // Coloured fins like the backs of books on a shelf
  const spines = [0xa63d2f, 0xd9a441, 0x2f6d74, 0x243f63, 0xe9dcc2, 0x7a2f3d].map((color) => paint(color));
  for (let i = 0, x = -at.w / 2 + 3; x < at.w / 2 - 2.4; i++, x += 0.95) {
    if (Math.abs(x) < 3) continue;
    const tall = 6.4 + ((i * 7) % 5) * 0.45;
    partBox(group, 0.34, tall, 0.8, spines[(i * 5) % spines.length], x, height - 1 - tall / 2, at.d / 2 + 0.6);
  }
  for (const side of [-1, 1]) {
    for (let z = -at.d / 2 + 3; z < at.d / 2 - 1; z += 3.6) for (const y of [2.6, 6.5, 10.4]) partBox(group, 0.12, 2.4, 2.1, mats.glass, side * (at.w / 2 + 0.02), y, z, false);
    partCylinder(group, 0.32, 0.36, height, mats.white, side * (at.w / 2 + 0.7), height / 2, at.d / 2 + 2.8, 14);
    addBoxCollider(colliders, at.x + side * (at.w / 2 + 0.7), at.z + at.d / 2 + 2.8, 0.7, 0.7, 'library column');
  }
  for (let i = 0; i < 3; i++) partBox(group, 8 - i * 0.6, 0.15, 2.4 - i * 0.6, mats.white, 0, 0.075 + i * 0.15, at.d / 2 + 1.2 - i * 0.3, false);
  partBox(group, 5.4, 3.2, 0.3, mats.dark, 0, 2, at.d / 2 + 0.14, false);
  for (const x of [-1.3, 1.3]) partBox(group, 2.3, 2.9, 0.1, mats.glass, x, 1.85, at.d / 2 + 0.34, false);
  nameBoard(group, 'MERKEZ KÜTÜPHANE', 'MERSİN ÜNİVERSİTESİ', 13, 0, 5, at.d / 2 + 1.2);
  addBoxCollider(colliders, at.x, at.z, at.w, at.d, 'Merkez Kütüphane');
  buildings.push({ x: at.x, z: at.z, width: at.w, depth: at.d, color: '#d9ccb0', label: 'Merkez Kütüphane' });
}

/** Faculty: a brick wing and a white one around a glazed stairwell, with ribbon windows. */
function buildFaculty({ scene, colliders, buildings }: CityContext, mats: Palette): void {
  const at = { x: 27, z: -13, w: 38, d: 16 };
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  scene.add(group);
  const wing = (x: number, w: number, d: number, floors: number, wall: THREE.Material): void => {
    const height = floors * 3.7 + 0.8;
    partBox(group, w, height, d, wall, x, height / 2, 0);
    partBox(group, w + 0.4, 0.5, d + 0.4, mats.white, x, height + 0.1, 0);
    for (let floor = 0; floor < floors; floor++) {
      const y = floor * 3.7 + 2.5;
      for (const side of [1, -1]) {
        partBox(group, w - 1.6, 1.7, 0.12, mats.glass, x, y, side * (d / 2 + 0.02), false);
        partBox(group, w - 1.2, 0.16, 0.6, mats.white, x, y + 1, side * (d / 2 + 0.28), false);
        for (let k = -w / 2 + 2.2; k < w / 2 - 1; k += 1.9) partBox(group, 0.12, 1.7, 0.2, mats.white, x + k, y, side * (d / 2 + 0.06), false);
      }
    }
    for (const [dx, dz] of [[-w * 0.25, -2], [w * 0.2, 2]]) partBox(group, 2.2, 1.3, 1.6, mats.steel, x + dx, height + 0.95, dz);
  };
  wing(-11, 16, at.d, 4, mats.brick);
  wing(11, 16, at.d - 2, 3, mats.white);
  partBox(group, 6, 17.4, at.d - 3, mats.glass, 0, 8.7, 0);
  for (let y = 3.7; y < 17; y += 3.7) partBox(group, 6.1, 0.24, at.d - 2.9, mats.white, 0, y, 0, false);
  partBox(group, 6.8, 0.5, at.d - 2, mats.white, 0, 17.5, 0);
  partBox(group, 7, 0.3, 4.4, mats.white, 0, 3.5, at.d / 2 + 0.8);
  for (const x of [-3, 3]) {
    partCylinder(group, 0.16, 0.16, 3.4, mats.steel, x, 1.7, at.d / 2 + 2.6, 10);
    addBoxCollider(colliders, at.x + x, at.z + at.d / 2 + 2.6, 0.4, 0.4, 'canopy post');
  }
  nameBoard(group, 'MÜHENDİSLİK FAKÜLTESİ', 'AMFİ • LABORATUVAR • DERSLİK', 12, -11, 14.6, at.d / 2 + 0.12);
  addBoxCollider(colliders, at.x, at.z, at.w, at.d, 'Mühendislik Fakültesi');
  buildings.push({ x: at.x, z: at.z, width: at.w, depth: at.d, color: '#b0654a', label: 'Mühendislik Fakültesi' });
}

/** Rows of stone seats in half a circle around a stage, behind the buildings. */
function buildTheatre({ scene, colliders }: CityContext, mats: Palette, x: number, z: number): void {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  partCylinder(group, 5, 5, 0.3, mats.wood, 0, 0.15, 0, 32);
  for (let row = 0; row < 5; row++) {
    const inner = 7 + row * 1.5;
    const height = 0.45 + row * 0.45;
    const ring = new THREE.Shape();
    ring.absarc(0, 0, inner + 1.5, 0, Math.PI, false);
    ring.absarc(0, 0, inner, Math.PI, 0, true);
    const step = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: height, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2), row % 2 ? mats.white : mats.stone);
    step.castShadow = step.receiveShadow = true;
    group.add(step);
  }
  // The seats are solid in short pieces, open to the front
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI;
    const [cx, cz] = [Math.cos(a) * 10.7, -Math.sin(a) * 10.7];
    colliders.push({ minX: x + cx - 1.6, maxX: x + cx + 1.6, minZ: z + cz - 3.8, maxZ: z + cz + 3.8, rotY: a - Math.PI / 2, label: 'amphitheatre' });
  }
}

/** Slender clock tower with a dial on every side. */
function buildClockTower({ scene, colliders }: CityContext, mats: Palette, x: number, z: number): void {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  partBox(group, 2.6, 0.5, 2.6, mats.stone, 0, 0.25, 0);
  for (const dx of [-0.75, 0.75]) for (const dz of [-0.75, 0.75]) partBox(group, 0.35, 11, 0.35, mats.white, dx, 5.7, dz);
  for (const y of [3.2, 6, 8.8]) partBox(group, 1.7, 0.2, 1.7, mats.white, 0, y, 0);
  partBox(group, 2.3, 2.3, 2.3, mats.brick, 0, 12, 0);
  partBox(group, 2.8, 0.25, 2.8, mats.white, 0, 13.3, 0);
  for (let i = 0; i < 4; i++) {
    const face = new THREE.Group();
    face.rotation.y = (i * Math.PI) / 2;
    group.add(face);
    partCylinder(face, 0.88, 0.88, 0.08, mats.white, 0, 12, 1.17, 24).rotation.x = Math.PI / 2;
    // Ten past ten, as on every clock in a shop window
    for (const [length, turn, thick] of [[0.42, 0.95, 0.11], [0.64, -1.05, 0.07]]) {
      partBox(face, thick, length, 0.03, mats.dark, (Math.sin(turn) * length) / 2, 12 + (Math.cos(turn) * length) / 2, 1.23, false).rotation.z = -turn;
    }
  }
  addBoxCollider(colliders, x, z, 2.6, 2.6, 'clock tower');
}

export function buildUniversityCampus(city: CityContext, width: number, depth: number, title: string): void {
  const { scene, colliders, parks } = city;
  const mats: Palette = {
    stone: paint(0xd9ccb0), white: paint(0xf1eee6), brick: paint(0xa95f45), glass: litWindows(paint(0x34566a, 0.15, 0.4), 0.4), dark: paint(0x2a3138, 0.5), steel: paint(0xa9b1b6, 0.45, 0.5), wood: paint(0x9a7046),
  };
  parks.push({ x: 0, z: 0, width, depth });
  const paving = new THREE.MeshStandardMaterial({ map: createPlazaPavingTexture(1, 1), roughness: 0.85 });
  const pave = (x: number, z: number, w: number, d: number): void => {
    const geometry = slab(x, z, w, d, 0).translate(0, 0.05, 0);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 5, (uv.getY(i) * d) / 5);
    const mesh = new THREE.Mesh(geometry, paving);
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  // Square in front of both buildings, and the way between them to the theatre
  pave(0, 13, width - 8, 24);
  pave(-4, -11, 10, 24);
  // Up to the end of the campus road
  pave(-29, 35, 14, 20);

  buildLibrary(city, mats);
  buildFaculty(city, mats);
  buildTheatre(city, mats, -4, depth / 2 - 61 + 17);
  buildClockTower(city, mats, 12, 9);
  buildFountain(scene, -4, 11, 3.4, colliders);
  buildBikeRack(scene, 36, 6, 0, colliders, { y: 0.06, racks: 5, bikes: 4, namePrefix: 'campus-' });
  buildBus(scene, -8, depth / 2 - 4.5, 0, colliders, 'KMP', 'KAMPÜS RİNG', '33 MEÜ 33');
  for (const [x, z, turn] of [[-14, 8, Math.PI / 2], [-14, 14, Math.PI / 2], [5, 8, -Math.PI / 2], [5, 14, -Math.PI / 2], [-4, 19, Math.PI], [22, 13, Math.PI]]) {
    buildSchoolBench(scene, { x, z, rotY: turn }, 0.05, 2.4, mats.wood, mats.steel, colliders);
  }
  // Notice board of the student clubs
  for (const x of [17.2, 21.8]) partBox(scene, 0.14, 2.5, 0.14, mats.steel, x, 1.25, 4);
  partBox(scene, 4.8, 1.7, 0.16, mats.wood, 19.5, 1.65, 4);
  const posters = [['BAHAR ŞENLİĞİ', '#c0392b'], ['SATRANÇ TURNUVASI', '#1f4e79'], ['TİYATRO KULÜBÜ', '#5b3a7e'], ['ÇEVRE GÜNÜ', '#2d6e3a']];
  posters.forEach(([text, color], i) => partPanel(scene, 1, 1.3, new THREE.MeshStandardMaterial({ map: createTextTexture([{ text, size: 40 }, { text: 'KAMPÜS', size: 30 }], color, '#f7f2e7', 256, 333) }), 17.85 + i * 1.1, 1.65, 4.1));
  addBoxCollider(colliders, 19.5, 4, 4.8, 0.3, 'notice board');
  // Name of the campus on the lawn along the road
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'ÇİFTLİKKÖY KAMPÜSÜ', '#1c2f4a', '#ffffff', '#e9cf8f'), roughness: 0.5 });
  partBox(scene, 8.4, 2.3, 0.5, mats.stone, 22, 1.15, depth / 2 - 5);
  partPanel(scene, 7.8, 1.9, sign, 22, 1.2, depth / 2 - 4.72);
  addBoxCollider(colliders, 22, depth / 2 - 5, 8.4, 0.6, 'campus sign');
  for (const x of [30, 33, 36]) {
    addFlagpole(scene, x, depth / 2 - 5, 9, mats.steel);
    addBoxCollider(colliders, x, depth / 2 - 5, 0.4, 0.4, 'flagpole');
  }
  const trees = [
    ['pine', -46, 26], ['oak', -46, 8], ['stone-pine', -47, -26], ['cypress', -10.6, -4], ['cypress', -10.6, -12], ['cypress', 3.4, -5], ['pine', 48, 22], ['oak', 46, 2],
    ['stone-pine', 30, -30], ['pine', 40, -28], ['oak', 20, -29], ['pine', -34, -31], ['orange', -20, 20], ['orange', 13, 20], ['orange', 28, 14], ['orange', -22, 4],
  ] as const;
  for (const [species, x, z] of trees) scene.add(buildTree(species, x, 0.04, z, { colliders }));
}
