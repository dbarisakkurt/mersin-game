/** İsmet İnönü Park, the city garden between İsmet İnönü Bulvarı and Müftü Deresi. */
import * as THREE from 'three';
import type { SiteData } from '../../data/city/types';
import { buildFountain, buildPedestrianStreetLamp, buildPicnicTable, buildPlayground, buildTree } from '../props';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel, twoSidedSign } from '../items/common';
import { createSignTexture } from '../textures';
import type { TreeSpecies } from '../trees';
import type { CityMaterials } from './materials';
import type { CityContext } from './place';

/** Ring of the main path around the pond. */
const RING = { inner: 9.5, outer: 13 } as const;

/** Front to the boulevard: a gate with the name, a path to the pond, and shaded corners to play and to sit. */
export function buildRiverPark({ scene, colliders, parks }: CityContext, { plot, title = 'PARK' }: SiteData, materials: CityMaterials): void {
  const [width, depth] = [plot[2] - plot[0] - 2, plot[3] - plot[1] - 2];
  const front = depth / 2;
  const group = new THREE.Group();
  group.name = 'ismet-inonu-park';
  const stone = new THREE.MeshStandardMaterial({ color: 0xe7dfcd, roughness: 0.85 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  const hedge = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.95 });
  const flowers = [0xd8433c, 0xf2b632, 0xe8e4f0].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));

  partBox(group, width, 0.1, depth, materials.grass, 0, 0.05, 0, false);
  parks.push({ x: 0, z: 0, width, depth });

  // --- Paths: from the gate, around the pond, and out to all sides
  const path = (w: number, d: number, x: number, z: number, turn = 0): void => {
    partBox(group, w, 0.04, d, materials.concrete, x, 0.115, z, false).rotation.y = turn;
  };
  const ring = new THREE.Mesh(new THREE.RingGeometry(RING.inner, RING.outer, 40).rotateX(-Math.PI / 2), materials.concrete);
  ring.position.y = 0.137;
  ring.receiveShadow = true;
  group.add(ring);
  path(6, front - RING.inner - 1, 0, (front + RING.inner + 1) / 2);
  path(3.4, front - RING.inner - 1, 0, -(front + RING.inner + 1) / 2);
  for (const side of [-1, 1]) path(width / 2 - RING.inner - 2, 3.4, side * (width / 4 + RING.inner / 2), 0);
  buildFountain(scene, 0, 0, 5.2, colliders);

  // Flower beds between the pond and the ring
  for (let i = 0; i < 12; i++) {
    const angle = ((i + 0.5) / 12) * Math.PI * 2;
    partCylinder(group, 0.85, 0.95, 0.35, flowers[i % 3], Math.sin(angle) * 8, 0.22, Math.cos(angle) * 8, 10);
  }

  // --- Gate: two stone pillars with the name between them, readable from both sides
  for (const side of [-1, 1]) {
    partBox(group, 1.1, 5, 1.1, stone, side * 5.2, 2.5, front - 1.2);
    partBox(group, 1.4, 0.25, 1.4, stone, side * 5.2, 5.1, front - 1.2);
    addBoxCollider(colliders, side * 5.2, front - 1.2, 1.1, 1.1, 'park kapısı');
    // Hedge along the pavement
    const length = width / 2 - 6.4;
    partBox(group, length, 0.95, 0.8, hedge, side * (5.9 + length / 2), 0.5, front - 1.2);
    addBoxCollider(colliders, side * (5.9 + length / 2), front - 1.2, length, 0.8, 'park çiti');
  }
  partBox(group, 11.6, 0.3, 0.5, stone, 0, 5.35, front - 1.2);
  const sign = twoSidedSign(createSignTexture(title, 'YENİŞEHİR • MERSİN', '#1f6b3a', '#ffffff', '#f2c14e'), 0.5);
  partPanel(group, 8.6, 2.05, sign, 0, 4.1, front - 1.2).name = 'city-park-sign';
  // Keeps lorries and cars out; people walk through
  for (const x of [-3, -1, 1, 3]) {
    partCylinder(group, 0.12, 0.14, 0.85, materials.darkMetal, x, 0.45, front - 1.2, 8);
    addBoxCollider(colliders, x, front - 1.2, 0.28, 0.28, 'baba');
  }
  for (const x of [-8.2, 8.2]) {
    addFlagpole(group, x, front - 3, 9, materials.rail);
    addBoxCollider(colliders, x, front - 3, 0.3, 0.3, 'bayrak direği');
  }

  // --- Pergola with benches on the river side
  const pergola = { x: 27, z: 15 };
  for (const dx of [-5, 0, 5]) {
    for (const dz of [-2, 2]) {
      partBox(group, 0.22, 2.8, 0.22, wood, pergola.x + dx, 1.5, pergola.z + dz);
      addBoxCollider(colliders, pergola.x + dx, pergola.z + dz, 0.3, 0.3, 'kameriye');
    }
  }
  for (const dz of [-2, 2]) partBox(group, 11.4, 0.2, 0.16, wood, pergola.x, 2.95, pergola.z + dz);
  for (let dx = -5.4; dx <= 5.5; dx += 0.9) partBox(group, 0.12, 0.14, 5.2, wood, pergola.x + dx, 3.1, pergola.z);
  path(12, 5.4, pergola.x, pergola.z);
  const bench = (x: number, z: number, turn: number): void => {
    const seat = new THREE.Group();
    seat.position.set(x, 0.1, z);
    seat.rotation.y = turn;
    partBox(seat, 2.2, 0.09, 0.6, wood, 0, 0.48, 0);
    partBox(seat, 2.2, 0.5, 0.08, wood, 0, 0.82, -0.3);
    for (const dx of [-0.85, 0.85]) partBox(seat, 0.1, 0.46, 0.5, materials.darkMetal, dx, 0.23, 0, false);
    group.add(seat);
    addBoxCollider(colliders, x, z, 1.2, 1.2, 'bank');
  };
  for (const dx of [-2.5, 2.5]) bench(pergola.x + dx, pergola.z - 1.2, 0);
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;
    bench(Math.sin(angle) * 13.8, Math.cos(angle) * 13.8, angle + Math.PI);
  }
  collapseByMaterial(group);
  scene.add(group);

  buildPlayground(scene, -27, -14, colliders, 'city', 0.1);
  for (const [x, z] of [[-30, 12], [-22, 18], [-34, 20]]) buildPicnicTable(scene, x, z, 0, colliders, true, 0.1);
  for (const [x, z] of [[-4.2, 20], [4.2, 20], [-18, 2.6], [18, 2.6], [32, -2.6], [-34, 2.6], [0, 15.6], [2.6, -20]]) {
    if (x !== 0) buildPedestrianStreetLamp(scene, x, z, 0, colliders, 0);
  }

  const trees: ReadonlyArray<readonly [TreeSpecies, number, number]> = [
    ['palm', -6.6, 24], ['palm', 6.6, 24], ['palm', -6.6, 17.5], ['palm', 6.6, 17.5],
    ['stone-pine', 16, -17], ['pine', 24, -22], ['stone-pine', 31, -14], ['oak', 36, -23], ['oak', 20, -9], ['pine', 9, -23],
    ['orange', 16, 9], ['lemon', 17, 20], ['orange', 37, 8], ['oak', 36, 23], ['date-palm', 12, 24.5],
    ['oak', -16, 24], ['stone-pine', -37, 8], ['orange', -17, 11], ['pine', -37, 25], ['oak', -10, -22], ['cypress', -14, -26], ['cypress', -38, -26],
    ['oleander', -26, 4], ['oleander', 26, -5], ['oleander', 28, 24], ['oleander', 3.4, -14],
  ];
  for (const [species, x, z] of trees) scene.add(buildTree(species, x, 0.1, z, { colliders }));
}
