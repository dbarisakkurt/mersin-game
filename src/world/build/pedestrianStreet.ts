/** A short street without cars: paved from wall to wall, with bollards at both ends, benches and orange trees in tubs. */
import * as THREE from 'three';
import type { SiteData } from '../../data/city/types';
import { addBoxCollider, collapseVertexColored, createTextTexture, partBox, partCylinder, partPanel, setViewDistance, twoSidedSign } from '../items/common';
import { BOLLARD_STEP, STREET_BENCH, STREET_LAMPS, STREET_TREES } from '../pedestrianStreet';
import { buildPedestrianStreetLamp, buildTree } from '../props';
import type { CityContext } from './place';

const VIEW_DISTANCE = 420;
/** The paving goes on to the walls on both sides and to the pavements at both ends. */
const SIDE_MARGIN = 1.2;
const END_MARGIN = 0.95;
const PAVING_TOP = 0.05;

const plain = (color: number, roughness = 0.88): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });

/**
 * The street runs along Z and reaches equally far both ways from (0, 0). Its
 * plot may end earlier at +Z, where a kiosk then stands at the right: there
 * the bollards only close the way that is left beside it.
 */
export function buildPedestrianStreet(city: CityContext, { plot: [minX, minZ, maxX, maxZ], title = 'YAYA YOLU' }: SiteData): THREE.Group {
  const { scene, colliders } = city;
  const width = maxX - minX + SIDE_MARGIN * 2;
  const end = -minZ + END_MARGIN;
  const group = new THREE.Group();
  group.name = 'pedestrian-street';
  const [paving, band, border] = [plain(0xcdbfa8), plain(0xa9715a), plain(0x8d8a83)];
  const [wood, iron, stone, soil, white] = [plain(0x9b663a), plain(0x30373c, 0.5), plain(0xd9d3c6), plain(0x5a4030), plain(0xf4f1e8, 0.6)];

  partBox(group, width, PAVING_TOP, end * 2, paving, 0, PAVING_TOP / 2, 0, false);
  const stripe = (w: number, d: number, x: number, z: number, material: THREE.Material): void => {
    partBox(group, w, 0.02, d, material, x, PAVING_TOP + 0.01, z, false);
  };
  for (const side of [-1, 1]) stripe(0.5, end * 2, side * (width / 2 - 0.9), 0, border);
  const bays = Math.round((end * 2) / 3.3);
  for (let i = 0; i <= bays; i++) stripe(width - 2.3, 0.4, 0, (i / bays - 0.5) * (end * 2 - 0.4), band);

  const bollards = (from: number, to: number, z: number): void => {
    const count = Math.ceil((to - from) / BOLLARD_STEP);
    for (let i = 0; i <= count; i++) {
      const x = from + ((to - from) * i) / count;
      partCylinder(group, 0.09, 0.11, 0.95, iron, x, 0.5, z, 10);
      partCylinder(group, 0.1, 0.1, 0.12, white, x, 0.82, z, 10);
      addBoxCollider(colliders, x, z, 0.22, 0.22, 'bollard');
    }
  };
  const edge = width / 2 - 0.6;
  const besideKiosk = maxZ < -minZ - 1;
  bollards(-edge, edge, -end + 0.5);
  bollards(-edge, besideKiosk ? -0.9 : edge, end - 0.7);

  for (const z of STREET_BENCH.places) {
    const { x, height } = STREET_BENCH;
    for (const slat of [-0.18, 0, 0.18]) partBox(group, 0.16, 0.07, 2.2, wood, x + slat, height - 0.035, z);
    partBox(group, 0.07, 0.42, 2.2, wood, x + 0.31, 0.84, z);
    for (const side of [-0.85, 0.85]) {
      partBox(group, 0.5, 0.43, 0.09, iron, x, 0.215, z + side, false);
      partBox(group, 0.07, 0.65, 0.09, iron, x + 0.26, 0.7, z + side, false);
    }
    addBoxCollider(colliders, x, z, 0.7, 2.2, 'street bench');
  }
  for (const z of STREET_TREES.places) {
    const { x } = STREET_TREES;
    partBox(group, 1.7, 0.6, 1.7, stone, x, 0.3, z);
    partBox(group, 1.45, 0.04, 1.45, soil, x, 0.62, z, false);
    addBoxCollider(colliders, x, z, 1.7, 1.7, 'tree tub');
    scene.add(buildTree('orange', x, 0.6, z));
  }
  for (const z of [-end + 1.1, end - 1.3]) {
    partCylinder(group, 0.05, 0.05, 2.9, iron, -edge, 1.45, z, 8);
    addBoxCollider(colliders, -edge, z, 0.16, 0.16, 'street sign');
  }
  collapseVertexColored(group, 0.85, 0.02);

  const sign = twoSidedSign(createTextTexture([{ text: title, size: 84 }], '#1a5fa8', '#ffffff', 512, 160), 0.5);
  for (const [z, out] of [[-end + 1.1, -0.07], [end - 1.3, 0.07]]) partPanel(group, 1.5, 0.47, sign, -edge + 0.4, 2.65, z + out);
  setViewDistance(group, VIEW_DISTANCE);
  scene.add(group);
  for (const z of STREET_LAMPS.places) buildPedestrianStreetLamp(scene, STREET_LAMPS.x, z, 0, colliders, PAVING_TOP);
  return group;
}
