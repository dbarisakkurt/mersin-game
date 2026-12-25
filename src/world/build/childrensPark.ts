import * as THREE from 'three';
import type { SiteData } from '../../data/city/types';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel, setViewDistance, twoSidedSign } from '../items/common';
import { buildPedestrianStreetLamp, buildPicnicTable, buildPlayground, buildTree } from '../props';
import { createSignTexture } from '../textures';
import type { CityMaterials } from './materials';
import type { CityContext } from './place';
import { pickSpecies } from './planting';

const LAWN_TOP = 0.12;
const PATH_TOP = 0.15;
const GATE = 5;
const VIEW_DISTANCE = 420;
const BRIGHT = [0xd9532b, 0xf2c14e, 0x2e6da8, 0x3e9d5a] as const;

const plain = (color: number, roughness = 0.7): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });

/** Low fence of coloured pickets along the edge, open at the gate in the middle of the front. */
function addFence(group: THREE.Group, city: CityContext, halfW: number, halfD: number): void {
  const pickets = BRIGHT.map((color) => plain(color));
  const rail = plain(0xf4ecd9);
  const side = (from: readonly [number, number], to: readonly [number, number]): void => {
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(dx, dz);
    const [x, z] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const alongX = Math.abs(dx) > Math.abs(dz);
    for (const y of [0.4, 0.85]) partBox(group, alongX ? length : 0.05, 0.07, alongX ? 0.05 : length, rail, x, y, z, false);
    const count = Math.round(length / 0.5);
    for (let i = 0; i <= count; i++) {
      partBox(group, 0.11, 0.98, 0.11, pickets[i % pickets.length], from[0] + (dx * i) / count, LAWN_TOP + 0.49, from[1] + (dz * i) / count, false);
    }
    addBoxCollider(city.colliders, x, z, alongX ? length : 0.2, alongX ? 0.2 : length, 'park fence');
  };
  side([-halfW, -halfD], [halfW, -halfD]);
  side([-halfW, -halfD], [-halfW, halfD]);
  side([halfW, -halfD], [halfW, halfD]);
  side([-halfW, halfD], [-GATE / 2, halfD]);
  side([GATE / 2, halfD], [halfW, halfD]);
}

/** Rope pyramid to climb on, on a round rubber mat. */
function addRopePyramid(group: THREE.Group, city: CityContext, x: number, z: number): void {
  const rope = plain(0xc9382c);
  const height = 3.6;
  const reach = 2.3;
  partCylinder(group, 3.3, 3.3, 0.06, plain(0x2f6fa8, 0.9), x, LAWN_TOP + 0.03, z, 24);
  partCylinder(group, 0.07, 0.09, height, plain(0xaeb7bc, 0.4), x, LAWN_TOP + height / 2, z, 8);
  const strand = (from: THREE.Vector3, to: THREE.Vector3): void => {
    const mesh = partCylinder(group, 0.025, 0.025, from.distanceTo(to), rope, 0, 0, 0, 5);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  };
  /** Point on the edge of the pyramid; `t` is 0 on the ground and 1 at the top. */
  const edge = (corner: number, t: number): THREE.Vector3 => {
    const angle = (corner / 6) * Math.PI * 2;
    return new THREE.Vector3(x + Math.cos(angle) * reach * (1 - t), LAWN_TOP + 0.06 + t * (height - 0.1), z + Math.sin(angle) * reach * (1 - t));
  };
  for (let corner = 0; corner < 6; corner++) {
    strand(edge(corner, 0), edge(corner, 1));
    for (const t of [0.15, 0.32, 0.49, 0.66, 0.82]) strand(edge(corner, t), edge(corner + 1, t));
  }
  addBoxCollider(city.colliders, x, z, 3.4, 3.4, 'rope pyramid');
}

/** Hopscotch squares painted on the path, from the gate inwards. */
function addHopscotch(group: THREE.Group, z: number): void {
  const paint = BRIGHT.map((color) => plain(color, 0.9));
  [1, 1, 2, 1, 2, 1].forEach((squares, row) => {
    for (let i = 0; i < squares; i++) {
      partBox(group, 0.62, 0.012, 0.62, paint[(row + i) % paint.length], (i - (squares - 1) / 2) * 0.72, PATH_TOP + 0.008, z - row * 0.72, false);
    }
  });
}

/** Bench on the lawn, looking towards +Z before `rotY` turns it. */
function addBench(group: THREE.Group, city: CityContext, x: number, z: number, rotY: number): void {
  const bench = new THREE.Group();
  bench.position.set(x, LAWN_TOP, z);
  bench.rotation.y = rotY;
  const wood = plain(0x9b663a, 0.85);
  const metal = plain(0x30373c, 0.5);
  partBox(bench, 2.2, 0.08, 0.5, wood, 0, 0.48, 0);
  partBox(bench, 2.2, 0.42, 0.07, wood, 0, 0.82, -0.26);
  for (const side of [-0.85, 0.85]) partBox(bench, 0.09, 0.44, 0.46, metal, side, 0.22, 0, false);
  group.add(bench);
  const turned = Math.abs(Math.sin(rotY)) > 0.5;
  addBoxCollider(city.colliders, x, z, turned ? 0.7 : 2.2, turned ? 2.2 : 0.7, 'park bench');
}

/** Fenced park for children: a playground, a rope pyramid, hopscotch, and places for the parents to sit. The gate faces +Z. */
export function buildChildrensPark(city: CityContext, width: number, depth: number, title: string, materials: CityMaterials): THREE.Group {
  const { scene, colliders, parks } = city;
  const [halfW, halfD] = [width / 2, depth / 2];
  const group = new THREE.Group();
  group.name = 'childrens-park';

  const lawn = partBox(scene, width, LAWN_TOP, depth, materials.grass, 0, LAWN_TOP / 2, 0, false);
  lawn.name = 'childrens-park-lawn';
  parks.push({ x: 0, z: 0, width, depth });

  // The playground fills the back; a path leads to it from the gate
  const playgroundZ = -halfD + 8.2;
  const pathEnd = playgroundZ + 6.2;
  partBox(scene, 3.4, PATH_TOP, halfD - pathEnd, materials.concrete, 0, PATH_TOP / 2, (halfD + pathEnd) / 2, false);
  buildPlayground(scene, 0, playgroundZ, colliders, 'city', LAWN_TOP, title);

  addFence(group, city, halfW - 0.3, halfD - 0.3);
  addRopePyramid(group, city, -8.6, 5);
  addHopscotch(group, halfD - 5);
  for (const z of [3, 9]) {
    addBench(group, city, 3.2, z, -Math.PI / 2);
  }
  addBench(group, city, -3.2, 12, Math.PI / 2);

  // Arch with the name over the gate
  const post = plain(BRIGHT[2]);
  for (const side of [-1, 1]) {
    partCylinder(group, 0.11, 0.13, 3.7, post, side * (GATE / 2 + 0.1), 1.85, halfD - 0.3, 10);
    addBoxCollider(colliders, side * (GATE / 2 + 0.1), halfD - 0.3, 0.3, 0.3, 'park gate');
  }
  partBox(group, GATE + 0.4, 0.1, 0.12, post, 0, 3.72, halfD - 0.3);
  collapseVertexColored(group, 0.75, 0.04);
  partPanel(group, GATE - 0.1, 1.1, twoSidedSign(createSignTexture(title, 'OYUN ALANI • YEŞİL ALAN', '#1d7a5f', '#ffffff', '#f2c14e'), 0.5), 0, 3.1, halfD - 0.3).name = 'childrens-park-sign';
  setViewDistance(group, VIEW_DISTANCE);
  scene.add(group);

  buildPicnicTable(scene, 9.6, 6, 0, colliders, true, LAWN_TOP);
  for (const x of [-4.2, 4.2]) buildPedestrianStreetLamp(scene, x, halfD - 3, 0, colliders, LAWN_TOP);
  [[-halfW + 3, halfD - 3.2], [halfW - 3, halfD - 3.2], [halfW - 2.6, 0.5], [-halfW + 2.4, -halfD + 2.4], [halfW - 2.4, -halfD + 2.4]].forEach(([x, z], i) => {
    scene.add(buildTree(pickSpecies('cityPark', i), x, LAWN_TOP, z, { colliders }));
  });
  return group;
}
