import * as THREE from 'three';
import { mergedMesh, translated } from '../geometry';
import { collapseByMaterial, partBox } from '../items/common';
import { createLimestoneMaterial } from '../textures';
import { addHeritageBoard, HERITAGE_BOARD_WIDTH, addMesh, addWall, placeLandmark, type LandmarkPlacement } from './parts';

const RADIUS_X = 46;
const RADIUS_Z = 40;
const HEIGHT = 15;
/** Radius of the flat top, as a share of the mound's radius. */
const PLATEAU = 0.42;
const STAIR_HALF_WIDTH = 2.6;
const TREE_COUNT = 380;

const noise = (n: number): number => {
  const x = Math.sin(n * 57.3 + 4.7) * 15731.743;
  return x - Math.floor(x);
};

/** Surface height of the mound at a point in its own coordinates. */
function moundHeight(x: number, z: number): number {
  const r = Math.hypot(x / RADIUS_X, z / RADIUS_Z);
  // Dips under the ground outside the oval, which gives a clean outline
  if (r >= 1) return (1 - r) * 30;
  const slope = Math.min(1, (1 - r) / (1 - PLATEAU));
  const rounded = slope * slope * (3 - 2 * slope);
  // Terraced trench cut into the north side by the excavations
  const trench = Math.abs(x) < 11 && z < -7;
  if (trench) {
    const step = Math.floor(THREE.MathUtils.clamp((-z - 7) / 6, 0, 4));
    return Math.min(rounded * HEIGHT, HEIGHT - 2.2 - step * 2.7);
  }
  return rounded * HEIGHT + Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.35 * slope;
}

/**
 * Yumuktepe Höyüğü, the settlement mound inhabited since the Neolithic. From
 * photos: a round, steep hill covered in dark pines, with a bare excavated top,
 * stepped trenches on one side showing stone and mud-brick walls, and broad
 * stone stairs between low retaining walls. The stairs climb from +Z. The hill
 * is a solid obstacle: players can walk around it but not climb it.
 */
export function buildYumuktepe(placement: LandmarkPlacement): THREE.Group {
  const { group, solid } = placeLandmark('yumuktepe', placement);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x66753f, roughness: 1 });
  const earthMat = new THREE.MeshStandardMaterial({ color: 0xa88963, roughness: 1, flatShading: true });
  const stairMat = new THREE.MeshStandardMaterial({ color: 0xb7a88d, roughness: 0.95 });
  const wallMat = createLimestoneMaterial('#c6b494', 1, 1);
  const rubbleMat = new THREE.MeshStandardMaterial({ color: 0x9a917f, roughness: 1, flatShading: true });
  const mudbrickMat = new THREE.MeshStandardMaterial({ color: 0x8f6a48, roughness: 1 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f38, roughness: 0.95 });
  const needleMats = [0x2f4d2c, 0x3a5a33, 0x27432a].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true })
  );

  // Ground surface on a grid, split into planted slopes and bare earth
  const bare = (x: number, z: number): boolean =>
    (Math.abs(x) < 12.5 && z < -4) || Math.hypot(x / RADIUS_X, z / RADIUS_Z) < 0.3;
  const CELL = 2;
  const slopes: number[] = [];
  const dug: number[] = [];
  for (let x = -RADIUS_X; x < RADIUS_X; x += CELL) {
    for (let z = -RADIUS_Z; z < RADIUS_Z; z += CELL) {
      const corners = [[x, z], [x, z + CELL], [x + CELL, z + CELL], [x + CELL, z]].map(([px, pz]) => [
        px, moundHeight(px, pz), pz,
      ]);
      if (corners.every(([, y]) => y <= 0)) continue;
      const target = bare(x + CELL / 2, z + CELL / 2) ? dug : slopes;
      for (const i of [0, 1, 2, 0, 2, 3]) target.push(...corners[i]);
    }
  }
  for (const [positions, mat] of [[slopes, grassMat], [dug, earthMat]] as const) {
    const surface = new THREE.BufferGeometry();
    surface.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    surface.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
    surface.computeVertexNormals();
    addMesh(group, surface, mat, 0, 0.02, 0);
  }

  // Stone stairs with retaining walls, following the south slope
  const startZ = RADIUS_Z + 1.5;
  const endZ = RADIUS_Z * PLATEAU - 1;
  const stepCount = 44;
  const run = (startZ - endZ) / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const z = startZ - (i + 0.5) * run;
    const top = Math.max(((i + 1) / stepCount) * HEIGHT, moundHeight(0, z) + 0.15);
    const h = 1.6;
    partBox(group, STAIR_HALF_WIDTH * 2, h, run + 0.05, stairMat, 0, top - h / 2, z);
    if (i % 6) continue;
    for (const side of [-1, 1]) addWall(group, 0.7, 2.9, run * 6 + 0.1, wallMat, side * (STAIR_HALF_WIDTH + 0.35), top - 1.7, z - run * 2.5);
  }
  for (const side of [-1, 1]) addWall(group, 9, 1.7, 0.8, wallMat, side * 7.5, 0, startZ - 1.4);

  // Excavated rooms: rubble footings on every terrace, mud brick at the top
  for (let terrace = 0; terrace < 5; terrace++) {
    const z = -10 - terrace * 6;
    const y = moundHeight(0, z) - 0.1;
    if (y < 1) continue;
    const mat = terrace < 2 ? mudbrickMat : rubbleMat;
    for (const x of [-7.5, -2.5, 2.8, 7.6]) partBox(group, 0.6, 0.9, 3.6, mat, x + noise(terrace + x) * 1.4 - 0.7, y + 0.45, z);
    partBox(group, 17, 0.8, 0.6, mat, noise(terrace) * 2 - 1, y + 0.4, z + 2);
    for (let i = 0; i < 9; i++) {
      addMesh(
        group, new THREE.DodecahedronGeometry(0.22 + noise(i + terrace * 9) * 0.3, 0), rubbleMat,
        (noise(i * 3 + terrace) - 0.5) * 19, y + 0.2, z + (noise(i * 7 + terrace) - 0.5) * 4.5
      );
    }
  }

  // Dense pines on the slopes, leaving the top, the trench and the stairs clear
  const trunks: THREE.BufferGeometry[] = [];
  const needles: THREE.BufferGeometry[][] = needleMats.map(() => []);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < TREE_COUNT; i++) {
    const r = 0.44 + 0.52 * Math.sqrt((i + 0.5) / TREE_COUNT);
    const x = Math.cos(i * golden) * r * RADIUS_X;
    const z = Math.sin(i * golden) * r * RADIUS_Z;
    if (bare(x, z) || Math.abs(x) < 13.5 && z < 0) continue;
    if (Math.abs(x) < STAIR_HALF_WIDTH + 3 && z > 0) continue;
    const y = moundHeight(x, z) - 0.3;
    const h = 5.6 + noise(i) * 3.4;
    trunks.push(translated(new THREE.CylinderGeometry(0.13, 0.22, h * 0.6, 5), x, y + h * 0.3, z));
    for (let tier = 0; tier < 3; tier++) {
      const radius = (2.15 - tier * 0.5) * (0.85 + noise(i * 2.3) * 0.3);
      const cone = new THREE.ConeGeometry(radius, h * 0.36, 7);
      needles[i % needles.length].push(translated(cone, x, y + h * (0.44 + tier * 0.2), z, 0, i + tier));
    }
  }
  const trees: Array<[THREE.BufferGeometry[], THREE.Material]> = [
    [trunks, trunkMat],
    ...needles.map((geometries, i): [THREE.BufferGeometry[], THREE.Material] => [geometries, needleMats[i]]),
  ];
  for (const [geometries, mat] of trees) {
    const mesh = mergedMesh(geometries, mat);
    if (!mesh) continue;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  addHeritageBoard(group, 7.2, RADIUS_Z + 3.4, 'YUMUKTEPE HÖYÜĞÜ', 'NEOLİTİK ÇAĞDAN ORTA ÇAĞA');
  solid(7.2, RADIUS_Z + 3.4, HERITAGE_BOARD_WIDTH, 0.8, 'Yumuktepe bilgi panosu');

  // The oval as a stack of boxes, on the map as well
  const slices = 9;
  const sliceDepth = (RADIUS_Z * 2) / slices;
  for (let i = 0; i < slices; i++) {
    const z = -RADIUS_Z + (i + 0.5) * sliceDepth;
    const nearest = Math.max(0, Math.abs(z) - sliceDepth / 2);
    const half = RADIUS_X * Math.sqrt(1 - (nearest / RADIUS_Z) ** 2) * 0.97;
    solid(0, z, half * 2, sliceDepth, 'Yumuktepe', '#66753f');
  }
  collapseByMaterial(group);
  return group;
}
