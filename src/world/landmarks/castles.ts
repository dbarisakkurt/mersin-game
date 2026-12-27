/** The castles of the villages: Kız Kalesi in the sea, Korykos on the shore across from it, and Namrun Kalesi above Çamlıyayla. */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { ISLET } from '../castleBoat';
import { addBoxCollider, addFlagpole, partBox } from '../items/common';
import { seeded } from '../cityBlocks';
import { createLimestoneMaterial } from '../textures';
import { addHeritageBoard, addMesh, archPanelGeometry, ashlarGeometry } from './parts';

/** Everything of a castle is seen from the shore and from the road far away. */
const VIEW_DISTANCE = 1100;

interface Masonry {
  stone: THREE.Material;
  dark: THREE.Material;
}
const masonry = (color: string): Masonry => ({
  stone: createLimestoneMaterial(color, 1, 1), dark: new THREE.MeshStandardMaterial({ color: 0x2b2620, roughness: 1 }),
});

type Spot = readonly [x: number, z: number];

/** Curtain wall between two points, with merlons and loopholes. `broken` lets pieces of the top fall. */
function curtainWall(city: CityContext, group: THREE.Group, { stone, dark }: Masonry, [ax, az]: Spot, [bx, bz]: Spot, height: number, thick: number, broken = 0): void {
  const length = Math.hypot(bx - ax, bz - az);
  const wall = new THREE.Group();
  wall.position.set((ax + bx) / 2, 0, (az + bz) / 2);
  wall.rotation.y = -Math.atan2(bz - az, bx - ax);
  group.add(wall);
  const pieces = broken > 0 ? Math.max(1, Math.round(length / 3.2)) : 1;
  const w = length / pieces;
  for (let i = 0; i < pieces; i++) {
    const h = height * (1 - broken * seeded(ax * 3.1 + bz + i * 1.7));
    const x = -length / 2 + w * (i + 0.5);
    addMesh(wall, ashlarGeometry(w + 0.02, h + 0.6, thick), stone, x, h / 2 - 0.3, 0);
    if (h < height * 0.8) continue;
    for (let m = -w / 2 + 0.7; m < w / 2 - 0.3; m += 1.9) addMesh(wall, ashlarGeometry(1.05, 1, thick * 0.45), stone, x + m, h + 0.5, thick * 0.27);
  }
  for (let x = -length / 2 + 4; x < length / 2 - 3; x += 6.5) for (const side of [-1, 1]) partBox(wall, 0.24, 1.3, 0.05, dark, x, height * 0.55, side * (thick / 2 + 0.01), false);
  city.colliders.push({ minX: wall.position.x - length / 2, maxX: wall.position.x + length / 2, minZ: wall.position.z - thick / 2, maxZ: wall.position.z + thick / 2, rotY: wall.rotation.y, label: 'castle wall' });
}

/** Round tower that narrows a little, with a ring of merlons. */
function roundTower(city: CityContext, group: THREE.Group, { stone, dark }: Masonry, [x, z]: Spot, radius: number, height: number, crown = true): void {
  const geometry = new THREE.CylinderGeometry(radius * 0.94, radius * 1.06, height + 0.6, 20);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * radius * 6.28) / 5, (uv.getY(i) * height) / 5);
  addMesh(group, geometry, stone, x, height / 2 - 0.3, z);
  if (crown) {
    const count = Math.round(radius * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      addMesh(group, ashlarGeometry(0.95, 1, 0.6), stone, x + Math.sin(a) * radius * 0.86, height + 0.5, z + Math.cos(a) * radius * 0.86).rotation.y = a;
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    partBox(group, 0.26, 1.4, 0.12, dark, x + Math.sin(a) * radius * 1.0, height * 0.6, z + Math.cos(a) * radius * 1.0, false).rotation.y = a;
  }
  addBoxCollider(city.colliders, x, z, radius * 1.8, radius * 1.8, 'castle tower');
}

/** Square tower with arched windows on every side. */
function squareTower(city: CityContext, group: THREE.Group, { stone, dark }: Masonry, [x, z]: Spot, size: number, height: number): void {
  addMesh(group, ashlarGeometry(size, height + 0.6, size), stone, x, height / 2 - 0.3, z);
  for (let side = 0; side < 4; side++) {
    const face = new THREE.Group();
    face.position.set(x, 0, z);
    face.rotation.y = (side * Math.PI) / 2;
    group.add(face);
    for (let m = -size / 2 + 0.55; m <= size / 2 - 0.5; m += 1.72) addMesh(face, ashlarGeometry(1, 1.1, 0.6), stone, m, height + 0.55, size / 2 - 0.3);
    for (const [y, w] of [[height * 0.42, 0.9], [height * 0.72, 1.2]]) addMesh(face, archPanelGeometry(w, 2), dark, 0, y, size / 2 + 0.02);
  }
  addBoxCollider(city.colliders, x, z, size, size, 'castle tower');
}

function finish(group: THREE.Group, city: CityContext): void {
  group.traverse((part) => {
    if (part instanceof THREE.Mesh) part.castShadow = part.receiveShadow = true;
  });
  group.userData.viewDistance = VIEW_DISTANCE;
  city.scene.add(group);
}

/** Rocky islet: level in the middle, down into the water along the edge. */
function buildIslet(city: CityContext): void {
  const segments = 48;
  const rings: ReadonlyArray<readonly [reach: number, y: number]> = [[0, ISLET.height], [0.8, ISLET.height], [ISLET.shore, ISLET.height - 0.08], [1.01, 0.1], [1.09, -1.4]];
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const sand = new THREE.Color(0xc9b78e);
  const rock = new THREE.Color(0x857c6c);
  rings.forEach(([reach, y], r) => {
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const rough = r > 2 ? 1 + (seeded((i % segments) * 7 + r) - 0.5) * 0.07 : 1;
      positions.push(Math.cos(a) * ISLET.radiusX * reach * rough, y, Math.sin(a) * ISLET.radiusZ * reach * rough);
      const { r: red, g, b } = sand.clone().lerp(rock, r < 2 ? 0.15 : r === 2 ? 0.55 : 1);
      colors.push(red, g, b);
      if (r === 0 || i === segments) continue;
      const k = r * (segments + 1) + i;
      const inner = k - segments - 1;
      indices.push(inner, inner + 1, k, k, inner + 1, k + 1);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  const ground = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.name = 'kizkalesi-islet';
  ground.receiveShadow = true;
  city.scene.add(ground);

  const boulder = new THREE.DodecahedronGeometry(1, 0);
  const material = new THREE.MeshStandardMaterial({ color: 0x8d8473, roughness: 1 });
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const size = 0.6 + seeded(i + 5) * 1.1;
    // The landing stays clear
    if (Math.abs(Math.cos(a) * ISLET.radiusX - 8) < 5 && Math.sin(a) > 0) continue;
    const mesh = addMesh(city.scene, boulder, material, Math.cos(a) * ISLET.radiusX * 1.02, 0.1, Math.sin(a) * ISLET.radiusZ * 1.02);
    mesh.scale.set(size * 1.3, size * 0.8, size);
    mesh.rotation.y = i;
  }
  // Nobody walks into the sea
  const pieces = 32;
  const at = (i: number): Spot => [Math.cos((i / pieces) * Math.PI * 2) * ISLET.radiusX * ISLET.shore, Math.sin((i / pieces) * Math.PI * 2) * ISLET.radiusZ * ISLET.shore];
  for (let i = 0; i < pieces; i++) {
    const [[ax, az], [bx, bz]] = [at(i), at(i + 1)];
    const [x, z] = [(ax + bx) / 2, (az + bz) / 2];
    const half = Math.hypot(bx - ax, bz - az) / 2 + 0.3;
    city.colliders.push({ minX: x - half, maxX: x + half, minZ: z - 0.4, maxZ: z + 0.4, rotY: -Math.atan2(bz - az, bx - ax), label: 'islet shore' });
  }
}

/**
 * Kız Kalesi. From photos: long pale curtain walls straight above the water,
 * a tall square tower at one end, round and square towers along the sides and
 * open ground inside with the remains of a chapel. +Z faces the beach.
 */
export function buildKizkalesi(city: CityContext): void {
  buildIslet(city);
  const group = new THREE.Group();
  group.position.y = ISLET.height;
  const mason = masonry('#f2e3c2');
  const { stone, dark } = mason;
  const height = 8.2;
  const thick = 1.7;
  const [west, east, north, south]: number[] = [-31, 31, -16.5, 15];
  curtainWall(city, group, mason, [west, south], [4.6, south], height, thick);
  curtainWall(city, group, mason, [11.4, south], [east, south - 3], height, thick);
  curtainWall(city, group, mason, [east, south - 3], [east, north + 2], height - 0.8, thick);
  curtainWall(city, group, mason, [east, north + 2], [west, north], height, thick);
  curtainWall(city, group, mason, [west, north], [west, south], height, thick);
  // The gate towards the beach
  addMesh(group, ashlarGeometry(7, height - 4.6, thick), stone, 8, 4.6 + (height - 4.6) / 2, south);
  for (const x of [5.1, 10.9]) {
    addMesh(group, ashlarGeometry(1.4, 4.7, thick + 0.4), stone, x, 2.35, south);
    addBoxCollider(city.colliders, x, south, 1.4, thick + 0.4, 'castle gate');
  }
  for (const side of [-1, 1]) {
    // Spandrels turn the opening into an arch
    const corner = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, -2.2), new THREE.Vector2(side * 0.35, -1.1), new THREE.Vector2(side * 1.1, -0.35), new THREE.Vector2(side * 2.2, 0)]);
    const spandrel = new THREE.ExtrudeGeometry(corner, { depth: thick, bevelEnabled: false });
    addMesh(group, spandrel, stone, 8 - side * 2.2, 4.62, south - thick / 2);
  }
  addMesh(group, ashlarGeometry(1.6, 1, 0.1), dark, 8, 5.9, south + thick / 2 + 0.02);
  squareTower(city, group, mason, [west + 1, south - 2.4], 9, 16.5);
  squareTower(city, group, mason, [east - 1.5, north + 3.5], 8, 12.5);
  roundTower(city, group, mason, [east, south - 3], 3.8, 11.5);
  roundTower(city, group, mason, [west, north], 3.6, 11);
  roundTower(city, group, mason, [-9, south + 0.6], 3, 10.4);
  roundTower(city, group, mason, [2, north], 3.2, 10.6);
  // Remains of the chapel in the courtyard, with its cistern
  curtainWall(city, group, mason, [-14, -6], [-4, -6], 3.6, 0.8, 0.55);
  curtainWall(city, group, mason, [-14, 1], [-4, 1], 3, 0.8, 0.6);
  curtainWall(city, group, mason, [-14, -6], [-14, 1], 4.4, 0.8, 0.3);
  addMesh(group, ashlarGeometry(5, 0.7, 4), stone, 14, 0.35, -5);
  partBox(group, 4, 0.06, 3, dark, 14, 0.72, -5, false);
  addBoxCollider(city.colliders, 14, -5, 5, 4, 'cistern');
  for (let i = 0; i < 9; i++) {
    const [x, z] = [-20 + seeded(i) * 44, -11 + seeded(i + 40) * 20];
    addMesh(group, ashlarGeometry(0.9, 0.5, 0.6), stone, x, 0.2, z).rotation.y = i;
  }
  addFlagpole(group, west + 1, south - 2.4, 23, new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.4 }));
  addHeritageBoard(group, 15.5, south + 3.4, 'KIZ KALESİ', '12. YÜZYIL • KORYKOS DENİZ KALESİ');
  finish(group, city);
  city.parks.push({ x: 0, z: 0, width: 76, depth: 48 });
  city.buildings.push({ x: 0, z: -1, width: 63, depth: 32, color: '#cdb98f', label: 'Kız Kalesi' });
}

/** Korykos: broken walls and towers above the rocks at the end of the beach. The sea lies towards +Z. */
export function buildKorykosCastle(city: CityContext): void {
  const group = new THREE.Group();
  const mason = masonry('#e6d3aa');
  curtainWall(city, group, mason, [-24, 17], [-3, 17], 7, 1.6, 0.5);
  curtainWall(city, group, mason, [5, 17], [24, 16], 6.4, 1.6, 0.65);
  curtainWall(city, group, mason, [24, 16], [24, -16], 7.4, 1.6, 0.45);
  curtainWall(city, group, mason, [24, -16], [4, -17], 5.8, 1.6, 0.7);
  curtainWall(city, group, mason, [-4, -17], [-24, -16], 7, 1.6, 0.5);
  curtainWall(city, group, mason, [-24, -16], [-24, 17], 7.6, 1.6, 0.4);
  curtainWall(city, group, mason, [-13, -8], [9, -8], 5, 1.1, 0.7);
  curtainWall(city, group, mason, [9, -8], [9, 7], 4.6, 1.1, 0.7);
  squareTower(city, group, mason, [-22.5, 14.5], 6.5, 10.5);
  roundTower(city, group, mason, [24, 15], 3, 8.4, false);
  roundTower(city, group, mason, [-24, -16], 3, 9, false);
  // The arch of the old gate stands alone
  for (const x of [-3.2, 3.2]) addMesh(group, ashlarGeometry(1.3, 5, 1.8), mason.stone, x, 2.5, -17);
  addMesh(group, ashlarGeometry(7.7, 1.3, 1.8), mason.stone, 0, 5.6, -17);
  for (let i = 0; i < 16; i++) addMesh(group, ashlarGeometry(1.1, 0.6, 0.7), mason.stone, -19 + seeded(i + 70) * 38, 0.22, -13 + seeded(i + 90) * 26).rotation.y = i * 1.3;
  addHeritageBoard(group, -9, -19.4, 'KORYKOS KALESİ', 'KARA KALESİ • 11. YÜZYIL');
  finish(group, city);
  city.buildings.push({ x: 0, z: 0, width: 50, depth: 34, color: '#c4ae84', label: 'Korykos Kalesi' });
}

/** Namrun (Lampron) Kalesi: what is left of it along the edge of its rock, seen from the village below. */
export function buildNamrunCastle(city: CityContext): void {
  const group = new THREE.Group();
  // The rock is not quite level
  group.position.y = -1;
  const mason = masonry('#ddcdab');
  curtainWall(city, group, mason, [-38, 14], [-14, 17], 6.5, 1.6, 0.6);
  curtainWall(city, group, mason, [-14, 17], [16, 16], 8.5, 1.6, 0.4);
  curtainWall(city, group, mason, [16, 16], [38, 11], 6, 1.6, 0.7);
  curtainWall(city, group, mason, [-36, -14], [6, -17], 6.5, 1.6, 0.6);
  squareTower(city, group, mason, [-14, 13], 8, 12.5);
  squareTower(city, group, mason, [20, 8], 7, 9.5);
  roundTower(city, group, mason, [-36, 6], 3.4, 9, false);
  addFlagpole(group, -14, 13, 19, new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.4 }));
  finish(group, city);
  city.buildings.push({ x: 0, z: 0, width: 76, depth: 32, color: '#b9a988', label: 'Namrun Kalesi' });
}
