/** Wall around the grounds of a school, with an open gate, its name above it and a hut for the guard. */
import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { addBoxCollider, collapseByMaterial, partBox, partPanel } from './common';
import { litWindows } from '../night';

const BASE = 1.05;
const TOP = 2.15;
const THICK = 0.3;
const PILLAR = { size: 0.6, height: 4.6 } as const;
/** Between two posts of the railing, at most. */
const BAY = 4;

/**
 * `plot` is the ground of the school, `gate` the ground in front of its gate, both [minX, minZ, maxX, maxZ].
 * The front is +Z; the leaves of the gate stand open towards the yard.
 */
export function buildSchoolWall(scene: THREE.Object3D, plot: readonly number[], gate: readonly number[], title: string, colliders?: BoxCollider[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'school-wall';
  const plaster = new THREE.MeshStandardMaterial({ color: 0xe9e3d3, roughness: 0.9 });
  const coping = new THREE.MeshStandardMaterial({ color: 0x9aa3a8, roughness: 0.86 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2f6b8a, roughness: 0.55, metalness: 0.2 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x224556, roughness: 0.12, metalness: 0.5 }));
  const [minX, minZ, maxX, maxZ] = [plot[0] + 0.7, plot[1] + 0.7, plot[2] - 0.7, plot[3] - 0.7];

  /** From (x0, z0) to (x1, z1), along one of the axes: plastered wall with a railing on top. */
  const wall = (x0: number, z0: number, x1: number, z1: number): void => {
    const alongX = z0 === z1;
    const length = Math.abs(alongX ? x1 - x0 : z1 - z0);
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const bar = (across: number, height: number, mat: THREE.Material, y: number, shadow = true): void => {
      partBox(group, alongX ? length : across, height, alongX ? across : length, mat, x, y, z, shadow);
    };
    bar(THICK, BASE, plaster, BASE / 2);
    bar(THICK + 0.12, 0.09, coping, BASE + 0.045, false);
    for (const y of [BASE + 0.25, TOP - 0.08]) bar(0.05, 0.05, blue, y, false);
    const step = (mat: THREE.Material, size: number, from: number, to: number, count: number): void => {
      for (let i = 0; i <= count; i++) {
        const at = -length / 2 + (i / count) * length;
        partBox(group, size, to - from, size, mat, x + (alongX ? at : 0), (from + to) / 2, z + (alongX ? 0 : at), false);
      }
    };
    step(blue, 0.025, BASE + 0.09, TOP, Math.round(length / 0.32));
    step(plaster, THICK + 0.08, 0, TOP + 0.08, Math.ceil(length / BAY));
    addBoxCollider(colliders, x, z, alongX ? length : THICK, alongX ? THICK : length, 'okul duvarı');
  };
  const [left, right] = [gate[0] + PILLAR.size / 2, gate[2] - PILLAR.size / 2];
  wall(minX, minZ, maxX, minZ);
  for (const x of [minX, maxX]) wall(x, minZ, x, maxZ);
  wall(minX, maxZ, left, maxZ);
  wall(right, maxZ, maxX, maxZ);

  // Gate: two pillars, the name of the school across them, and a leaf turned inwards at each
  for (const [x, inwards] of [[left, 1], [right, -1]]) {
    partBox(group, PILLAR.size, PILLAR.height, PILLAR.size, plaster, x, PILLAR.height / 2, maxZ);
    partBox(group, PILLAR.size + 0.16, 0.14, PILLAR.size + 0.16, coping, x, PILLAR.height + 0.07, maxZ, false);
    addBoxCollider(colliders, x, maxZ, PILLAR.size, PILLAR.size, 'okul kapısı');
    const leaf = (right - left - PILLAR.size) / 2;
    const [leafX, leafZ] = [x + inwards * (PILLAR.size / 2 - 0.05), maxZ - PILLAR.size / 2 - leaf / 2];
    for (const y of [0.2, 1.05, 2.25]) partBox(group, 0.07, 0.09, leaf, blue, leafX, y, leafZ, false);
    partBox(group, 0.03, 0.8, leaf, blue, leafX, 0.62, leafZ);
    const bars = Math.round(leaf / 0.22);
    for (let i = 0; i <= bars; i++) partBox(group, 0.04, 2.15, 0.04, blue, leafX, 1.2, leafZ + (i / bars - 0.5) * leaf, false);
    addBoxCollider(colliders, leafX, leafZ, 0.12, leaf, 'okul kapısı');
  }
  const [middle, span] = [(left + right) / 2, right - left];
  partBox(group, span - PILLAR.size, 1.3, 0.28, blue, middle, 3.8, maxZ);
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'T.C. MİLLÎ EĞİTİM BAKANLIĞI', '#2f6b8a', '#ffffff', '#f0c13a'), roughness: 0.45 });
  for (const side of [-1, 1]) partPanel(group, span - PILLAR.size - 0.2, 1.16, sign, middle, 3.8, maxZ + side * 0.16, side > 0 ? 0 : Math.PI);

  // Hut of the guard inside the wall, with a window to the gate
  const hut = { x: right + 1.7, z: maxZ - 1.8, size: 1.9 };
  partBox(group, hut.size, 2.4, hut.size, plaster, hut.x, 1.2, hut.z);
  partBox(group, hut.size + 0.4, 0.14, hut.size + 0.4, blue, hut.x, 2.47, hut.z);
  partBox(group, 0.06, 0.95, 1.3, glass, hut.x - hut.size / 2, 1.55, hut.z, false);
  partBox(group, 1.3, 0.95, 0.06, glass, hut.x, 1.55, hut.z + hut.size / 2, false);
  addBoxCollider(colliders, hut.x, hut.z, hut.size, hut.size, 'güvenlik kulübesi');

  collapseByMaterial(group);
  scene.add(group);
  return group;
}
