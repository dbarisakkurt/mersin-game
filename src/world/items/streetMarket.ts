import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { buildVendor } from '../streetFurniture';
import { createSignTexture } from '../textures';
import { addBoxCollider, collapseByMaterial, collapseVertexColored, partBox, partCylinder, partPanel, setViewDistance } from './common';

const AWNINGS = [0xc9382f, 0x2f7fa8, 0xe3a62f, 0x3c8a4a, 0xd9682e];
/** Oranges, lemons, tomatoes, aubergines, peppers, green apples. */
const PRODUCE = [0xf08a1d, 0xf3d433, 0xcf2f24, 0x4b2a57, 0x3f8f3a, 0x9cc24a];

/** Stalls full of fruit are not drawn from further away than this. */
const STALL_VIEW_DISTANCE = 420;

/** Pazar yeri: an open market hall with two rows of stalls. The front faces +Z. */
export function buildStreetMarket(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'pazar-yeri';
  group.position.set(cx, 0, cz);

  const paving = new THREE.MeshStandardMaterial({ color: 0xb9b2a3, roughness: 0.92 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x5a666c, roughness: 0.45, metalness: 0.6 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xe6e1d4, roughness: 0.7, side: THREE.DoubleSide });
  partBox(group, width, 0.12, depth, paving, 0, 0.06, 0, false);

  // Tall pitched roof on steel posts, open on every side
  const eaveY = 6.2;
  const halfRoof = depth / 2 - 1;
  const slope = 0.16;
  for (const side of [-1, 1]) {
    const slab = partBox(group, width - 1, 0.16, halfRoof / Math.cos(slope), roof, 0, eaveY + 0.35 + (Math.tan(slope) * halfRoof) / 2, (side * halfRoof) / 2);
    slab.rotation.x = side * slope;
    for (let i = 0; i <= 4; i++) {
      const x = -width / 2 + 1.5 + (i * (width - 3)) / 4;
      const z = side * (depth / 2 - 1.5);
      partCylinder(group, 0.14, 0.17, eaveY + 0.3, steel, x, (eaveY + 0.3) / 2, z, 8);
      addBoxCollider(colliders, cx + x, cz + z, 0.5, 0.5, 'pazar post');
    }
    partBox(group, width - 2, 0.25, 0.2, steel, 0, eaveY + 0.2, side * (depth / 2 - 1.5));
  }
  const signTex = createSignTexture('PAZAR YERİ', 'TAZE MEYVE • SEBZE • BALIK', '#2d6e3a', '#ffffff', '#f2c14e');
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 });
  partBox(group, 14.4, 2.1, 0.2, steel, 0, eaveY + 0.9, depth / 2 - 0.6);
  partPanel(group, 14, 1.8, signMat, 0, eaveY + 0.9, depth / 2 - 0.48);
  collapseByMaterial(group);

  // Stalls: table, awning and crates; colours are baked into one mesh
  const stalls = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xa57444, roughness: 0.88 });
  const post = new THREE.MeshStandardMaterial({ color: 0x737d82, roughness: 0.5 });
  const awnings = AWNINGS.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  const awningWhite = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.8 });
  const produce = PRODUCE.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.65 }));
  const fruitGeo = new THREE.IcosahedronGeometry(0.15, 0);
  const perRow = Math.floor((width - 6) / 8);
  for (const row of [-1, 1]) {
    const z = row * (depth / 4 - 0.4);
    for (let i = 0; i < perRow; i++) {
      const x = (i - (perRow - 1) / 2) * 8;
      const awning = awnings[(i + (row > 0 ? 2 : 0)) % awnings.length];
      partBox(stalls, 5.2, 0.12, 2.2, wood, x, 0.95, z);
      partBox(stalls, 5.1, 0.75, 0.06, awning, x, 0.55, z + 1.05, false);
      for (const dx of [-2.5, 2.5]) {
        for (const dz of [-1.2, 1.2]) partBox(stalls, 0.08, 2.9, 0.08, post, x + dx, 1.5, z + dz, false);
      }
      for (let s = 0; s < 6; s++) {
        const strip = partBox(stalls, 0.95, 0.05, 3.5, s % 2 === 0 ? awning : awningWhite, x - 2.375 + s * 0.95, 3.0, z);
        strip.rotation.x = 0.14;
      }
      for (let c = 0; c < 4; c++) {
        const crateX = x - 1.9 + c * 1.27;
        partBox(stalls, 1.12, 0.22, 1.6, wood, crateX, 1.12, z, false);
        const fruit = produce[(i * 2 + c + (row > 0 ? 3 : 0)) % produce.length];
        for (let f = 0; f < 15; f++) {
          const mesh = new THREE.Mesh(fruitGeo, fruit);
          mesh.position.set(crateX - 0.36 + (f % 3) * 0.36, 1.28 + ((f * 7) % 3) * 0.03, z - 0.6 + Math.floor(f / 3) * 0.3);
          mesh.rotation.set(f, f * 1.7, 0);
          stalls.add(mesh);
        }
      }
      addBoxCollider(colliders, cx + x, cz + z, 5.3, 2.5, 'pazar stall');
      if (i % 2 === 0) buildVendor(scene, cx + x + 0.6, cz + z - 1.9, 0, AWNINGS[(i + 1) % AWNINGS.length]);
    }
  }
  collapseVertexColored(stalls, 0.78, 0.02);
  setViewDistance(stalls, STALL_VIEW_DISTANCE);
  group.add(stalls);

  scene.add(group);
  buildings?.push({ x: cx, z: cz, width, depth, color: '#2d6e3a', label: 'Pazar Yeri' });
  return group;
}
