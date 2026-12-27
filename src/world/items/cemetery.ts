import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BoxCollider, BuildingFootprint, ParkArea } from '../../types';
import { createSignTexture } from '../textures';
import { buildTree } from '../trees';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

/** Half the opening of the main gate, wide enough for a hearse. */
const GATE = 4;
const WALL_HEIGHT = 1.1;
/** Half widths of the avenue from the gate, the side paths and the path along the wall. */
const PATHS = { avenue: 4, side: 1.6, edge: 2 };
/** Room for one grave with its kerb, and for the row it stands in. */
const GRAVE = { width: 1.1, length: 2.3, step: 1.75, row: 3.7 };

/** Stable pseudo-random number from 0 to 1 for the i-th grave. */
const vary = (i: number): number => {
  const v = Math.sin(i * 78.233 + 1.7) * 43758.5453;
  return v - Math.floor(v);
};

/** One grave: marble kerb, planted earth, and a headstone at the far end. */
function graveGeometry(): THREE.BufferGeometry {
  const { width, length } = GRAVE;
  const part = (w: number, h: number, d: number, y: number, z: number, color: number): THREE.BufferGeometry => {
    const geometry = new THREE.BoxGeometry(w, h, d).translate(0, y, z);
    const { r, g, b } = new THREE.Color(color);
    const count = geometry.getAttribute('position').count;
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, () => [r, g, b]).flat()), 3));
    return geometry;
  };
  return mergeGeometries([
    part(width, 0.42, length, 0.21, 0, 0xf0eee8),
    part(width - 0.3, 0.12, length - 0.4, 0.45, 0.02, 0x5f7a45),
    part(width - 0.24, 1.05, 0.12, 0.9, -length / 2 + 0.1, 0xf6f4ee),
  ]);
}

interface Area {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * A walled Turkish city cemetery around (0, 0) with its gate on the +Z side:
 * rows of white marble graves between paths, tall cypresses, and by the gate
 * the gasilhane, where the dead are washed, with the musalla stones outside.
 */
export function buildCemetery(
  scene: THREE.Scene,
  width: number,
  depth: number,
  title: string,
  colliders: BoxCollider[],
  buildings: BuildingFootprint[],
  parks: ParkArea[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'city-cemetery';
  const halfX = width / 2 - 1;
  const halfZ = depth / 2 - 1;

  const stone = new THREE.MeshStandardMaterial({ color: 0xd8ccb2, roughness: 0.88 });
  const coping = new THREE.MeshStandardMaterial({ color: 0xeee8da, roughness: 0.8 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x24312b, roughness: 0.5, metalness: 0.4 });
  const paving = new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.92 });
  const grass = new THREE.MeshStandardMaterial({ color: 0x5f8148, roughness: 0.96 });
  const marble = new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.5 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x2b444c, roughness: 0.2, metalness: 0.3 }));
  const roof = new THREE.MeshStandardMaterial({ color: 0xa9563a, roughness: 0.85 });

  partBox(group, halfX * 2, 0.1, halfZ * 2, grass, 0, 0.05, 0, false);
  parks.push({ x: 0, z: 0, width, depth });

  // Wall with an iron fence on top, open at the gate
  const wall = (x: number, z: number, length: number, alongX: boolean): void => {
    const size = (l: number, d: number): [number, number] => (alongX ? [l, d] : [d, l]);
    const box = (l: number, h: number, d: number, material: THREE.Material, y: number, shadow = false): void => {
      const [w, deep] = size(l, d);
      partBox(group, w, h, deep, material, x, y, z, shadow);
    };
    box(length, WALL_HEIGHT, 0.4, stone, WALL_HEIGHT / 2, true);
    box(length + 0.1, 0.1, 0.52, coping, WALL_HEIGHT + 0.05);
    for (const y of [1.3, 2.05]) box(length, 0.05, 0.05, iron, y);
    const posts = Math.round(length / 3);
    for (let i = 0; i <= posts; i++) {
      const at = -length / 2 + (i * length) / posts;
      partBox(group, 0.09, 1.1, 0.09, iron, x + (alongX ? at : 0), 1.65, z + (alongX ? 0 : at), false);
    }
    addBoxCollider(colliders, x, z, ...size(length, 0.5), 'mezarlık duvarı');
  };
  const front = halfX - GATE - 1.6;
  wall(0, -halfZ, halfX * 2, true);
  for (const side of [-1, 1]) {
    wall(side * halfX, 0, halfZ * 2, false);
    wall(side * (halfX - front / 2), halfZ, front, true);
  }

  // Gate: two piers under a lintel with the name on both sides
  for (const side of [-1, 1]) {
    const x = side * (GATE + 0.8);
    partBox(group, 1.6, 5, 1.6, stone, x, 2.5, halfZ);
    partBox(group, 1.9, 0.25, 1.9, coping, x, 5.1, halfZ);
    partBox(group, 0.08, 2.3, 3.2, iron, side * (GATE - 0.1), 1.2, halfZ - 2.1, false);
    addBoxCollider(colliders, x, halfZ, 1.6, 1.6, 'mezarlık kapısı');
  }
  partBox(group, GATE * 2 + 3.2, 1.9, 1, stone, 0, 6.1, halfZ);
  partBox(group, GATE * 2 + 3.7, 0.25, 1.4, coping, 0, 7.15, halfZ);
  const name = new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'MERSİN BÜYÜKŞEHİR BELEDİYESİ', '#1f4a3a', '#ffffff', '#e2c476'), roughness: 0.5 });
  partPanel(group, 7, 1.6, name, 0, 6.1, halfZ + 0.52);
  partPanel(group, 7, 1.6, name, 0, 6.1, halfZ - 0.52, Math.PI);

  // Paths: the avenue from the gate, one along the wall and three across
  const inner = { x: halfX - 1 - PATHS.edge * 2, z: halfZ - 1 - PATHS.edge * 2 };
  const forecourt = 17;
  const rows = [-inner.z, -inner.z / 3 - 3, inner.z / 3 - 6, inner.z - forecourt];
  const path = (x: number, z: number, w: number, d: number, y = 0.12): void => void partBox(group, w, 0.06, d, paving, x, y, z, false);
  path(0, 0.5, PATHS.avenue * 2, halfZ * 2 + 1, 0.125);
  for (const side of [-1, 1]) {
    path(side * (inner.x + PATHS.edge), 0, PATHS.edge * 2, halfZ * 2 - 2);
    path(0, side * (inner.z + PATHS.edge), inner.x * 2, PATHS.edge * 2, 0.115);
    path((side * (inner.x + PATHS.avenue)) / 2, 0, PATHS.side * 2, inner.z * 2, 0.118);
  }
  for (const z of rows.slice(1)) path(0, z, inner.x * 2, PATHS.side * 2, 0.115);

  // Graves fill what the paths leave over
  const middle = (inner.x + PATHS.avenue) / 2;
  const columns = [[PATHS.avenue + 1.4, middle - PATHS.side - 0.6], [middle + PATHS.side + 0.6, inner.x - 0.6]];
  const sections: Area[] = rows.slice(0, 3).flatMap((from, i) =>
    columns.flatMap(([near, far]) => {
      const [minZ, maxZ] = [from + (i ? PATHS.side : 0) + 0.8, rows[i + 1] - PATHS.side - 0.8];
      return [{ minX: near, maxX: far, minZ, maxZ }, { minX: -far, maxX: -near, minZ, maxZ }];
    })
  );
  const graves: Array<{ x: number; z: number }> = [];
  for (const { minX, maxX, minZ, maxZ } of sections) {
    for (let z = minZ + GRAVE.length / 2; z + GRAVE.length / 2 <= maxZ; z += GRAVE.row) {
      addBoxCollider(colliders, (minX + maxX) / 2, z, maxX - minX, GRAVE.length, 'mezarlar');
      for (let x = minX + GRAVE.width / 2; x + GRAVE.width / 2 <= maxX; x += GRAVE.step) graves.push({ x, z });
    }
  }

  // Gasilhane on the right of the gate, with the canopy for the funeral prayer
  const washX = inner.x - 16;
  const washZ = inner.z - 6;
  partBox(group, 18, 4.2, 8, marble, washX, 2.2, washZ);
  partBox(group, 19, 0.4, 9, coping, washX, 4.5, washZ);
  const hip = new THREE.Mesh(new THREE.ConeGeometry(1, 1.8, 4, 1).rotateY(Math.PI / 4).scale(9.5 * Math.SQRT2, 1, 4.5 * Math.SQRT2), roof);
  hip.position.set(washX, 5.6, washZ);
  hip.castShadow = true;
  group.add(hip);
  const doorX = washX - 9.02;
  partPanel(group, 2.6, 2.7, glass, doorX, 1.5, washZ, -Math.PI / 2);
  for (let x = -6.5; x <= 6.5; x += 3.25) partPanel(group, 1.5, 1.2, glass, washX + x, 2.6, washZ + 4.02);
  const wash = new THREE.MeshStandardMaterial({ map: createSignTexture('GASİLHANE', 'MEZARLIKLAR DAİRESİ', '#1f4a3a', '#ffffff', '#e2c476'), roughness: 0.5 });
  partPanel(group, 4.4, 1.1, wash, doorX - 0.02, 3.55, washZ, -Math.PI / 2);
  partPanel(group, 5, 1.25, wash, washX, 3.6, washZ + 4.05);
  addBoxCollider(colliders, washX, washZ, 18, 8, 'Akbelen Mezarlığı Gasilhanesi');
  buildings.push({ x: washX, z: washZ, width: 18, depth: 8, color: '#f3f1ea', label: 'Gasilhane' });

  const canopyX = washX - 20;
  path(canopyX, washZ, 14, 9, 0.13);
  for (const x of [-6, 6]) {
    for (const z of [-3.6, 3.6]) {
      partCylinder(group, 0.13, 0.13, 3.6, iron, canopyX + x, 1.9, washZ + z, 8);
      addBoxCollider(colliders, canopyX + x, washZ + z, 0.3, 0.3, 'sundurma direği');
    }
  }
  partBox(group, 13.4, 0.25, 8.6, roof, canopyX, 3.8, washZ);
  for (const x of [-3, 0, 3]) {
    partBox(group, 0.9, 0.95, 2.2, marble, canopyX + x, 0.6, washZ);
    addBoxCollider(colliders, canopyX + x, washZ, 0.9, 2.2, 'musalla taşı');
  }
  addFlagpole(group, GATE + 5, halfZ - 3, 9, iron);

  collapseByMaterial(group);

  const instances = new THREE.InstancedMesh(graveGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), graves.length);
  instances.name = 'cemetery-graves';
  instances.receiveShadow = true;
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  graves.forEach(({ x, z }, i) => {
    // Some are lower and older than others
    const age = vary(i);
    matrix.makeScale(1, 0.72 + vary(i + 0.5) * 0.42, 1).setPosition(x, 0.08, z);
    instances.setMatrixAt(i, matrix);
    instances.setColorAt(i, tint.setRGB(1 - age * 0.24, 1 - age * 0.25, 1 - age * 0.3));
  });
  // Lets the city hide them from afar
  instances.computeBoundingSphere();
  group.add(instances);

  // Cypresses along the paths, as in every old cemetery here
  const cypress = (x: number, z: number, scale: number): void => {
    group.add(buildTree('cypress', x, 0.08, z, { scale, colliders }));
  };
  for (let z = -inner.z + 2; z < inner.z - forecourt; z += 9) {
    if (rows.some((row) => Math.abs(row - z) < 2.4)) continue;
    for (const side of [-1, 1]) cypress(side * (PATHS.avenue + 0.6), z, 1);
  }
  for (let x = PATHS.avenue + 10; x < inner.x; x += 13) for (const side of [-1, 1]) cypress(side * x, -halfZ + 1.1, 1.1);
  for (let z = -inner.z; z < inner.z; z += 13) for (const side of [-1, 1]) cypress(side * (halfX - 1), z, 1.05);
  for (let x = -inner.x + 4; x < -PATHS.avenue - 6; x += 9) {
    cypress(x, inner.z - 3, 0.9);
    group.add(buildTree('oleander', x + 4.5, 0.08, inner.z - 9, {}));
  }
  scene.add(group);
  return group;
}
