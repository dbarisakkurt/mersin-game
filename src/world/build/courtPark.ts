/** Small neighbourhood park with two fenced basketball courts at the back, and trees, flowers and benches along the street. */
import * as THREE from 'three';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel, partSphere, setViewDistance, twoSidedSign } from '../items/common';
import { buildBasketballHoop, buildCourtFence } from '../parkFeatures';
import { buildPedestrianStreetLamp, buildTree } from '../props';
import { createSignTexture } from '../textures';
import type { CityMaterials } from './materials';
import type { CityContext } from './place';
import { pickSpecies } from './planting';

const LAWN_TOP = 0.12;
const COURT_TOP = 0.17;
const VIEW_DISTANCE = 420;
const COURT = { width: 15.5, depth: 11, gap: 3, fence: 3 } as const;
const PETALS = [0xe8485a, 0xf2c14e, 0xf4f1ea, 0xc45ab3] as const;

const plain = (color: number, roughness = 0.85): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });

/** Gray floor and white lines around (x, z), with the baskets at ±X. */
function addCourt(group: THREE.Group, x: number, z: number): void {
  const { width, depth } = COURT;
  partBox(group, width, COURT_TOP, depth, plain(0x85898c, 0.92), x, COURT_TOP / 2, z, false);
  const paint = plain(0xf7f4ec, 0.7);
  const line = (w: number, d: number, dx: number, dz: number): void => {
    partBox(group, w, 0.012, d, paint, x + dx, COURT_TOP + 0.007, z + dz, false);
  };
  const [halfW, halfD] = [width / 2 - 1.2, depth / 2 - 0.8];
  for (const side of [-1, 1]) {
    line(halfW * 2, 0.1, 0, side * halfD);
    line(0.1, halfD * 2, side * halfW, 0);
    // The key in front of each basket
    for (const edge of [-1, 1]) line(3.6, 0.1, side * (halfW - 1.8), edge * 1.8);
    line(0.1, 3.7, side * (halfW - 3.6), 0);
  }
  line(0.1, halfD * 2, 0, 0);
  const segments = 20;
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const dash = partBox(group, 0.1, 0.012, 0.5, paint, x + Math.cos(angle) * 1.5, COURT_TOP + 0.007, z + Math.sin(angle) * 1.5, false);
    dash.rotation.y = -angle;
  }
}

/** Bed of flowers with a low stone edge. */
function addFlowerBed(group: THREE.Group, city: CityContext, x: number, z: number, length: number): void {
  partBox(group, length, 0.3, 1.3, plain(0xcfc6b4), x, 0.15, z, false);
  partBox(group, length - 0.24, 0.05, 1.06, plain(0x5a4030), x, 0.31, z, false);
  const petals = PETALS.map((color) => plain(color));
  const leaf = plain(0x3f7a3a);
  const count = Math.floor(length / 0.42);
  for (let i = 0; i < count; i++) {
    const [px, pz] = [x + (i - (count - 1) / 2) * 0.42, z + (i % 2 ? 0.26 : -0.26)];
    partSphere(group, 0.2, leaf, px, 0.4, pz);
    partSphere(group, 0.12, petals[i % petals.length], px, 0.58, pz);
  }
  addBoxCollider(city.colliders, x, z, length, 1.3, 'flower bed');
}

/** Bench on the lawn that looks at the courts, towards -Z. */
function addBench(group: THREE.Group, city: CityContext, x: number, z: number): void {
  const [wood, metal] = [plain(0x9b663a), plain(0x30373c, 0.5)];
  partBox(group, 2.2, 0.08, 0.5, wood, x, LAWN_TOP + 0.48, z);
  partBox(group, 2.2, 0.42, 0.07, wood, x, LAWN_TOP + 0.82, z + 0.26);
  for (const side of [-0.85, 0.85]) partBox(group, 0.09, 0.44, 0.46, metal, x + side, LAWN_TOP + 0.22, z, false);
  addBoxCollider(city.colliders, x, z, 2.2, 0.7, 'park bench');
}

/** The street is at +Z. */
export function buildCourtPark(city: CityContext, width: number, depth: number, title: string, materials: CityMaterials): THREE.Group {
  const { scene, colliders, parks } = city;
  const [halfW, halfD] = [width / 2, depth / 2];
  const group = new THREE.Group();
  group.name = 'court-park';

  const lawn = partBox(scene, width, LAWN_TOP, depth, materials.grass, 0, LAWN_TOP / 2, 0, false);
  lawn.name = 'court-park-lawn';
  parks.push({ x: 0, z: 0, width, depth });

  // A path from the pavement to the gates of both courts
  const courtZ = -halfD + 1.7 + COURT.depth / 2;
  const front = courtZ + COURT.depth / 2;
  partBox(scene, width - 6, 0.15, 2.4, materials.concrete, 0, 0.075, front + 1.5, false);
  partBox(scene, 3, 0.15, halfD - front - 2.7, materials.concrete, 0, 0.075, (halfD + front + 2.7) / 2, false);

  for (const side of [-1, 1] as const) {
    const x = side * (COURT.width + COURT.gap) / 2;
    addCourt(group, x, courtZ);
    for (const end of [-1, 1] as const) buildBasketballHoop(scene, x + end * (COURT.width / 2 - 0.6), courtZ, end, colliders);
    buildCourtFence(scene, x, courtZ, COURT.width, COURT.depth, COURT.fence, colliders, 'basketball court fence', 1);
    addBench(group, city, side * 5.5, front + 3.6);
    addBench(group, city, side * 12, front + 3.6);
    addFlowerBed(group, city, side * 5.4, halfD - 1.6, 5.6);
    buildPedestrianStreetLamp(scene, side * 2.4, halfD - 3.6, 0, colliders, LAWN_TOP);
  }

  // Clipped hedge behind the courts, and shrubs between them
  const hedge = plain(0x3c6b35, 0.95);
  partBox(group, width - 3, 1.1, 0.8, hedge, 0, LAWN_TOP + 0.55, -halfD + 0.8);
  addBoxCollider(colliders, 0, -halfD + 0.8, width - 3, 0.8, 'hedge');
  for (let i = 0; i < 5; i++) partSphere(group, 0.62, i % 2 ? hedge : plain(0x4f8a42, 0.95), 0, LAWN_TOP + 0.45, courtZ - 4 + i * 2);
  addBoxCollider(colliders, 0, courtZ, 1.1, 9.2, 'shrubs');

  for (const x of [-halfW + 3.2, -halfW + 7.8]) {
    partCylinder(group, 0.06, 0.06, 2.5, plain(0x30373c, 0.5), x, 1.25, halfD - 0.9, 8);
    addBoxCollider(colliders, x, halfD - 0.9, 0.2, 0.2, 'park sign');
  }
  collapseVertexColored(group, 0.85, 0.02);
  const sign = partPanel(group, 4.6, 1.3, twoSidedSign(createSignTexture(title, 'BASKETBOL • YEŞİL ALAN', '#1d5262', '#ffffff', '#f2c14e'), 0.5), -halfW + 5.5, 1.85, halfD - 0.9);
  sign.name = 'court-park-sign';
  setViewDistance(group, VIEW_DISTANCE);
  scene.add(group);

  [[-halfW + 2.4, front + 5], [halfW - 2.4, front + 5], [halfW - 5, halfD - 2.6], [-9, halfD - 4.6], [9.5, halfD - 4.6]].forEach(([x, z], i) => {
    scene.add(buildTree(pickSpecies('cityPark', i), x, LAWN_TOP, z, { colliders }));
  });
  return group;
}
