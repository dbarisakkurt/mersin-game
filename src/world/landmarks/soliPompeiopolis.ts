import * as THREE from 'three';
import { mergedMesh, translated } from '../geometry';
import { addFlagpole, collapseByMaterial, partBox } from '../items/common';
import { createGrassTexture } from '../textures';
import { addHeritageBoard, HERITAGE_BOARD_WIDTH, addMesh, placeLandmark, type LandmarkPlacement } from './parts';

const LENGTH = 112;
const WIDTH = 34;
/** Half of the real street's 14.5 m width between the colonnades. */
const ROW_X = 7.25;
const SPACING = 3.4;

type ColumnState = 'whole' | 'bare' | 'stump' | 'gone';

/** Repeatable value in [0, 1) for a position in the ruin. */
const noise = (n: number): number => {
  const x = Math.sin(n * 91.7 + 13.1) * 24634.633;
  return x - Math.floor(x);
};

/**
 * Soli-Pompeiopolis, the Roman colonnaded street near Viranşehir. From photos:
 * unfluted limestone drums on moulded bases, patched with white restored
 * drums, worn Corinthian capitals, some shafts with a bracket for a bust, and
 * fallen drums in the grass behind a green fence. 33 of about 200 columns
 * stand today; all 33 are here, on a street shortened from 350 m to 112 m.
 * The street runs along Z, with its open entrance at +Z.
 */
export function buildSoliPompeiopolis(placement: LandmarkPlacement): THREE.Group {
  const { group, solid } = placeLandmark('soli-pompeiopolis', placement);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcdbb9c, roughness: 0.95 });
  const paleMat = new THREE.MeshStandardMaterial({ color: 0xddd3c1, roughness: 0.9 });
  const greyMat = new THREE.MeshStandardMaterial({ color: 0xa9a39a, roughness: 0.97, flatShading: true });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x2f6b4a, roughness: 0.6 });
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x9c8463, roughness: 1 });

  partBox(
    group, WIDTH, 0.2, LENGTH,
    new THREE.MeshStandardMaterial({ map: createGrassTexture(6, 20), roughness: 0.96 }),
    0, 0.1, 0, false
  );
  // Worn paving still showing down the middle of the street
  partBox(group, 5, 0.06, LENGTH - 8, earthMat, 0, 0.21, 0, false);

  const stone: THREE.BufferGeometry[] = [];
  const pale: THREE.BufferGeometry[] = [];
  const capitalLeaf = new THREE.ConeGeometry(0.17, 0.62, 4).toNonIndexed();

  const addColumn = (x: number, z: number, state: ColumnState, seed: number): void => {
    if (state === 'gone') return;
    const facing = x < 0 ? 1 : -1;
    const y = 0.85;
    stone.push(translated(new THREE.BoxGeometry(1.35, 0.3, 1.35), x, y + 0.15, z));
    stone.push(translated(new THREE.CylinderGeometry(0.58, 0.66, 0.24, 14), x, y + 0.42, z));
    stone.push(translated(new THREE.CylinderGeometry(0.5, 0.56, 0.16, 14), x, y + 0.62, z));
    solid(x, z, 1.35, 1.35, 'Soli sütunu');
    const drums = state === 'stump' ? 1 : 5;
    const drumH = 1.32;
    for (let i = 0; i < drums; i++) {
      const [bottom, top] = [0.5 - i * 0.018, 0.482 - i * 0.018];
      const drum = new THREE.CylinderGeometry(top, bottom, drumH - 0.03, 14);
      (state !== 'stump' && noise(seed * 7 + i) < 0.28 ? pale : stone).push(
        translated(drum, x, y + 0.7 + (i + 0.5) * drumH, z, 0, noise(seed + i) * 3)
      );
    }
    if (state === 'stump') return;
    const topY = y + 0.7 + drums * drumH;
    if (noise(seed * 3.3) < 0.35) {
      // Bracket that once carried the bust of an emperor or official
      const bracketY = y + 0.7 + drumH * 3;
      stone.push(translated(new THREE.BoxGeometry(0.5, 0.42, 0.62), x + facing * 0.62, bracketY, z));
      stone.push(translated(new THREE.BoxGeometry(0.66, 0.14, 0.76), x + facing * 0.68, bracketY + 0.27, z));
      if (noise(seed * 5.1) < 0.5) {
        pale.push(translated(new THREE.CylinderGeometry(0.2, 0.13, 0.5, 8), x + facing * 0.7, bracketY + 0.58, z));
        pale.push(translated(new THREE.SphereGeometry(0.16, 8, 6), x + facing * 0.7, bracketY + 0.98, z));
      }
    }
    if (state === 'bare') return;
    // Corinthian capital: bell, two rings of leaves, corner volutes, abacus
    stone.push(translated(new THREE.CylinderGeometry(0.56, 0.4, 0.95, 12), x, topY + 0.47, z));
    for (let i = 0; i < 16; i++) {
      const upper = i >= 8;
      const a = ((i % 8) / 8) * Math.PI * 2 + (upper ? Math.PI / 8 : 0);
      const r = upper ? 0.55 : 0.47;
      const leaf = translated(capitalLeaf.clone(), 0, 0, 0, 0.32, 0, 0).rotateY(a);
      stone.push(translated(leaf, x + Math.sin(a) * r, topY + (upper ? 0.62 : 0.3), z + Math.cos(a) * r));
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        stone.push(translated(new THREE.BoxGeometry(0.3, 0.26, 0.3), x + sx * 0.5, topY + 0.9, z + sz * 0.5, 0, Math.PI / 4));
      }
    }
    stone.push(translated(new THREE.BoxGeometry(1.3, 0.17, 1.3), x, topY + 1.1, z));
  };

  // West row stands in long runs; the east row keeps only a few groups
  const rows = Math.floor((LENGTH - 10) / SPACING);
  const west = new Set([0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 13, 14, 15, 16, 18, 19, 21, 22, 23, 24, 26, 27, 28]);
  const east = new Set([2, 3, 4, 5, 12, 13, 17, 23, 24, 25]);
  const bare = new Set([4, 9, 15, 22]);
  for (const side of [-1, 1]) {
    const standing = side < 0 ? west : east;
    // Stylobate: two courses of pale blocks, broken here and there
    for (let i = 0; i < rows; i++) {
      const z = -LENGTH / 2 + 6 + i * SPACING;
      const seed = i + (side > 0 ? 50 : 0);
      if (standing.has(i) || noise(seed * 2.7) < 0.8) {
        pale.push(translated(new THREE.BoxGeometry(2, 0.36, SPACING - 0.06), side * (ROW_X + 0.1), 0.36, z));
        pale.push(translated(new THREE.BoxGeometry(1.6, 0.32, SPACING - 0.08), side * ROW_X, 0.7, z));
      }
      const state: ColumnState = standing.has(i)
        ? side < 0 && bare.has(i) ? 'bare' : 'whole'
        : noise(seed * 4.9) < 0.45 ? 'stump' : 'gone';
      addColumn(side * ROW_X, z, state, seed);
    }
  }
  capitalLeaf.dispose();
  for (const [geometries, mat] of [[stone, stoneMat], [pale, paleMat]] as const) {
    const mesh = mergedMesh(geometries.map((g) => (g.index ? g.toNonIndexed() : g)), mat);
    if (!mesh) continue;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Fallen drums and loose blocks in the grass
  for (let i = 0; i < 46; i++) {
    const side = noise(i * 3.1) < 0.5 ? -1 : 1;
    const inside = noise(i * 9.7) < 0.35;
    const x = side * (inside ? 3.4 + noise(i) * 2.2 : 9.8 + noise(i * 1.3) * 5);
    const z = (noise(i * 5.7) - 0.5) * (LENGTH - 10);
    if (i % 3) {
      const drum = new THREE.CylinderGeometry(0.46, 0.5, 1.2 + noise(i * 2) * 0.8, 10).rotateX(Math.PI / 2);
      addMesh(group, drum.rotateY(noise(i * 8) * 3), greyMat, x, 0.62, z);
    } else {
      const block = new THREE.DodecahedronGeometry(0.45 + noise(i * 6) * 0.35, 0);
      addMesh(group, block, greyMat, x, 0.45, z);
    }
  }

  // Green mesh fence on three sides, open at the entrance
  const fence: THREE.BufferGeometry[] = [];
  const addFence = (x: number, z: number, length: number, alongX: boolean): void => {
    const posts = Math.round(length / 2.8);
    for (let i = 0; i <= posts; i++) {
      const t = -length / 2 + (i * length) / posts;
      fence.push(translated(new THREE.BoxGeometry(0.08, 1.9, 0.08), x + (alongX ? t : 0), 1.05, z + (alongX ? 0 : t)));
    }
    for (const y of [0.4, 0.8, 1.2, 1.6, 1.95]) {
      fence.push(translated(new THREE.BoxGeometry(alongX ? length : 0.03, 0.03, alongX ? 0.03 : length), x, y, z));
    }
    solid(x, z, alongX ? length : 0.3, alongX ? 0.3 : length, 'Soli çiti');
  };
  const edgeX = WIDTH / 2 - 0.4;
  const edgeZ = LENGTH / 2 - 0.4;
  addFence(-edgeX, 0, LENGTH - 0.8, false);
  addFence(edgeX, 0, LENGTH - 0.8, false);
  addFence(0, -edgeZ, WIDTH - 0.8, true);
  addFence(-10.8, edgeZ, 11.6, true);
  addFence(10.8, edgeZ, 11.6, true);
  const fenceMesh = mergedMesh(fence, fenceMat);
  if (fenceMesh) group.add(fenceMesh);

  addFlagpole(group, 6.6, edgeZ - 1.6, 7, fenceMat);
  addHeritageBoard(group, -7.4, edgeZ - 2.4, 'SOLİ POMPEİOPOLİS', 'SÜTUNLU CADDE • MS 2.–3. YY');
  solid(-7.4, edgeZ - 2.4, HERITAGE_BOARD_WIDTH, 0.8, 'Soli bilgi panosu');
  collapseByMaterial(group);
  return group;
}
