/** The square of Çamlıyayla, facing +Z: a small mosque, an old plane tree with benches, a spring and tea tables. */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { addMesh, archPanelGeometry, ashlarGeometry, hipRoofGeometry } from '../landmarks/parts';
import { createLimestoneMaterial, createSignTexture, createTerracottaRoofMaterial } from '../textures';
import { buildTree } from '../props';
import { addBoxCollider, addFlagpole, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

export function buildVillageSquare(city: CityContext, width: number, depth: number, title: string): void {
  const { scene, colliders, buildings } = city;
  const group = new THREE.Group();
  group.name = 'village-square';
  scene.add(group);
  const stone = createLimestoneMaterial('#cbb48c', 1, 1);
  const paint = (color: number, roughness = 0.85): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });
  const white = paint(0xf3efe4);
  const wood = paint(0x6f4a2b);
  const glass = litWindows(paint(0x2f4854, 0.2));
  const lead = paint(0x66737b, 0.5);
  const red = paint(0xb23327);

  // Mosque of cut stone with a tiled roof and one white minaret
  const [mx, mz] = [-width / 2 + 9.5, -depth / 2 + 8.5];
  addMesh(group, ashlarGeometry(14, 6.4, 13), stone, mx, 3.2, mz);
  partBox(group, 14.6, 0.3, 13.6, white, mx, 6.45, mz);
  const tiles = createTerracottaRoofMaterial(1, 1);
  tiles.side = THREE.DoubleSide;
  addMesh(group, hipRoofGeometry(15.4, 14.4, 2.6), tiles, mx, 6.6, mz);
  partCylinder(group, 0.05, 0.09, 1.3, paint(0xc9a24a, 0.3), mx, 9.7, mz, 8);
  for (const x of [-4.4, 4.4]) for (const y of [1.2, 4]) addMesh(group, archPanelGeometry(1.2, y < 2 ? 2 : 1.4), glass, mx + x, y, mz + 6.53);
  for (const z of [-4, 0, 4]) addMesh(group, archPanelGeometry(1.2, 3), glass, mx + 7.03, 1.6, mz + z).rotation.y = Math.PI / 2;
  addMesh(group, archPanelGeometry(1.8, 2.8), wood, mx, 0.1, mz + 6.54);
  // Porch on wooden posts
  for (const x of [-6, -2, 2, 6]) partBox(group, 0.24, 3.2, 0.24, wood, mx + x, 1.6, mz + 9.2);
  partBox(group, 14.4, 0.2, 3.4, wood, mx, 3.35, mz + 8.1).rotation.x = 0.1;
  addBoxCollider(colliders, mx, mz, 14, 13, 'Yayla Camii');
  buildings.push({ x: mx, z: mz, width: 14, depth: 13, color: '#cbb48c', label: 'Yayla Camii' });
  const [tx, tz] = [mx + 9.2, mz - 3.6];
  addMesh(group, ashlarGeometry(2.6, 5, 2.6), stone, tx, 2.5, tz);
  partCylinder(group, 0.85, 1, 13, white, tx, 11.5, tz, 14);
  partCylinder(group, 1.55, 0.95, 0.9, white, tx, 14.6, tz, 14);
  partCylinder(group, 1.55, 1.55, 0.7, white, tx, 15.4, tz, 14);
  partCylinder(group, 0.02, 1.05, 4, lead, tx, 20, tz, 14);
  addBoxCollider(colliders, tx, tz, 2.6, 2.6, 'minaret');

  // Plane tree in a round bench
  const [px, pz] = [4.5, 6];
  scene.add(buildTree('oak', px, 0.1, pz, { colliders, scale: 1.7 }));
  partCylinder(group, 2.2, 2.2, 0.5, wood, px, 0.27, pz, 16);
  partCylinder(group, 1.8, 1.8, 0.06, paint(0x5a4632), px, 0.55, pz, 16);
  addBoxCollider(colliders, px, pz, 3.6, 3.6, 'plane tree');

  // Spring with two spouts
  const [sx, sz] = [width / 2 - 3.4, -5];
  addMesh(group, ashlarGeometry(4.4, 2.9, 0.8), stone, sx, 1.45, sz - 1);
  partBox(group, 4.8, 0.25, 1.1, white, sx, 3, sz - 1);
  addMesh(group, archPanelGeometry(2.6, 2.1), white, sx, 0.4, sz - 0.58);
  addMesh(group, ashlarGeometry(4, 0.6, 1.5), stone, sx, 0.3, sz + 0.1);
  partBox(group, 3.5, 0.04, 1, paint(0x3d8ea3, 0.15), sx, 0.61, sz + 0.1, false);
  for (const x of [-0.6, 0.6]) partCylinder(group, 0.06, 0.06, 0.4, lead, sx + x, 1.15, sz - 0.45, 8).rotation.x = Math.PI / 2;
  addBoxCollider(colliders, sx, sz - 0.3, 4.4, 2.4, 'village spring');

  // Tea tables below the tree
  for (const [x, z] of [[-3, 9], [0.4, 12.5], [9.5, 11.5], [10.5, 4.5]]) {
    partCylinder(group, 0.5, 0.5, 0.06, wood, x, 0.74, z, 12);
    partCylinder(group, 0.06, 0.25, 0.7, lead, x, 0.36, z, 8);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      partBox(group, 0.36, 0.45, 0.36, red, x + Math.cos(a) * 0.95, 0.26, z + Math.sin(a) * 0.95).rotation.y = -a;
    }
    addBoxCollider(colliders, x, z, 1.1, 1.1, 'tea table');
  }

  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'NAMRUN YAYLASI • RAKIM 1.150', '#2f5d3a', '#ffffff', '#f2d98a'), roughness: 0.5 });
  const [bx, bz] = [-12, depth / 2 - 2.5];
  for (const x of [-2.7, 2.7]) partBox(group, 0.2, 2.7, 0.2, wood, bx + x, 1.35, bz);
  partBox(group, 5.8, 1.6, 0.12, wood, bx, 2, bz);
  partPanel(group, 5.5, 1.4, sign, bx, 2, bz + 0.08);
  addBoxCollider(colliders, bx, bz, 5.8, 0.3, 'village sign');
  addFlagpole(group, width / 2 - 2, depth / 2 - 2.5, 8, lead);
}
