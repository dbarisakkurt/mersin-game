import * as THREE from 'three';
import { buildAtaturkBust } from './ataturkBust';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel, twoSidedSign } from './common';
import { buildBasketballCourt } from '../parkFeatures';
import { createSignTexture } from '../textures';
import { buildTree } from '../trees';
import type { TreeSpecies } from '../trees';
import { buildSoccerField } from './soccerField';
import { buildCafeSet } from '../streetFurniture';
import { placeTurned, type CityContext } from '../build/place';

const FLOORS = 3;
const FLOOR_HEIGHT = 3.7;
const HEIGHT = 0.6 + FLOORS * FLOOR_HEIGHT;
/** The three staggered wings of the school: middle and size. */
const WINGS = [
  { x: -21, z: 2, width: 40, depth: 15 },
  { x: 18, z: 9, width: 42, depth: 15 },
  { x: -2, z: -3, width: 18, depth: 14 },
] as const;

/**
 * İçel Anadolu Lisesi, from an aerial photo. The front (+Z) with the yard, the
 * long shade roof and the garden is on the street; behind the school lie the
 * football pitch, the basketball court and the canteen, and then the sea.
 */
export function buildIcelLisesi(city: CityContext, width: number, depth: number, title: string): THREE.Group {
  const { scene, colliders, buildings } = city;
  const group = new THREE.Group();
  group.name = 'icel-lisesi';
  const white = new THREE.MeshStandardMaterial({ color: 0xeceef0, roughness: 0.82 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x1f5f92, roughness: 0.7 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xc9c1ae, roughness: 0.95 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2e4654, roughness: 0.15, metalness: 0.4 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xf8f8f4, roughness: 0.6 });
  const yard = new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.95 });
  const shade = new THREE.MeshStandardMaterial({ color: 0x6b655c, roughness: 0.9 });
  const lawn = new THREE.MeshStandardMaterial({ color: 0x5c8f45, roughness: 0.95 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x5b666d, roughness: 0.45, metalness: 0.6 });
  const wall = new THREE.MeshStandardMaterial({ color: 0xa8755a, roughness: 0.9 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c414, roughness: 0.6 });

  // --- Ground: paved yard in front, grass behind
  partBox(group, width, 0.08, depth, lawn, 0, 0.04, 0, false);
  partBox(group, width - 28, 0.06, 28, yard, -13, 0.1, 27, false);
  partBox(group, width - 4, 0.06, 4.4, yard, 0, 0.1, -9.6, false);
  // Up to the end of Limon Caddesi
  partBox(group, 9.4, 0.06, 10, yard, 12, 0.04, depth / 2 + 5, false);

  // --- School: white walls with full-height blue bands, flat roofs behind parapets
  for (const { x, z, width: w, depth: d } of WINGS) {
    partBox(group, w, HEIGHT, d, white, x, HEIGHT / 2, z);
    partBox(group, w - 0.6, 0.1, d - 0.6, roof, x, HEIGHT + 0.06, z, false);
    for (const side of [-1, 1]) {
      partBox(group, w + 0.3, 0.75, 0.3, white, x, HEIGHT + 0.3, z + side * (d / 2));
      partBox(group, 0.3, 0.75, d, white, x + side * (w / 2), HEIGHT + 0.3, z);
    }
    addBoxCollider(colliders, x, z, w, d, title);
    buildings.push({ x, z, width: w, depth: d, color: '#dfe3e6', label: title });
  }
  const bay = 3.5;
  for (const { x, z, width: w, depth: d } of WINGS.slice(0, 2)) {
    const bays = Math.floor((w - 1) / bay);
    for (const side of [-1, 1]) {
      const face = z + side * (d / 2);
      for (let i = 0; i < bays; i++) {
        const at = x + (i - (bays - 1) / 2) * bay;
        // Every fourth bay is a solid blue band from the ground to above the roof.
        // Thicker and higher than the parapet: on the same plane they would flicker.
        if (i % 4 === 0) {
          partBox(group, bay - 0.5, HEIGHT + 0.75, 0.42, blue, at, (HEIGHT + 0.75) / 2, face, false);
          continue;
        }
        for (let floor = 0; floor < FLOORS; floor++) {
          const y = 2.5 + floor * FLOOR_HEIGHT;
          partBox(group, bay - 0.5, 1.95, 0.12, frame, at, y, face, false);
          for (const half of [-1, 1]) partBox(group, bay / 2 - 0.42, 1.7, 0.18, glass, at + half * (bay / 4 - 0.1), y, face, false);
        }
      }
      // Gable ends: blue corner and one window per floor
      const end = x + side * (w / 2);
      partBox(group, 0.42, HEIGHT + 0.75, 3.9, blue, end, (HEIGHT + 0.75) / 2, z + d / 2 - 2, false);
      for (let floor = 0; floor < FLOORS; floor++) {
        partBox(group, 0.12, 1.95, 3, frame, end, 2.5 + floor * FLOOR_HEIGHT, z - 2, false);
        partBox(group, 0.18, 1.7, 2.7, glass, end, 2.5 + floor * FLOOR_HEIGHT, z - 2, false);
      }
    }
    // Stair head on the roof
    partBox(group, 6, 2.4, 5, white, x + w * 0.2, HEIGHT + 1.3, z - 1);
    partBox(group, 6.4, 0.2, 5.4, roof, x + w * 0.2, HEIGHT + 2.6, z - 1);
  }
  // Entrance with its portico, between the two wings, and the yellow name board above
  const door = { x: -8.5, z: 9.5 };
  partBox(group, 8.4, 0.45, 5.4, white, door.x, 4.3, door.z + 2.7);
  for (const dx of [-3.7, 3.7]) {
    partBox(group, 0.6, 4.1, 0.6, white, door.x + dx, 2.05, door.z + 4.9);
    addBoxCollider(colliders, door.x + dx, door.z + 4.9, 0.6, 0.6, title);
  }
  partBox(group, 5.4, 3, 0.3, glass, door.x, 1.7, door.z, false);
  partBox(group, 7, 0.24, 4.4, yard, door.x, 0.2, door.z + 2.2, false);
  const nameBoard = new THREE.MeshStandardMaterial({ map: createSignTexture(title, '', '#f2c414', '#1d2a3a', '#d9a90c'), roughness: 0.5 });
  partPanel(group, 11, 1.9, nameBoard, 18, HEIGHT - 0.75, 16.8);
  partPanel(group, 9, 1.7, nameBoard, door.x, 5.55, door.z + 0.2);

  // --- Yard: the long shade roof of the photo, flags and lines to queue on
  const canopy = { x: -22, z: 35, width: 44, depth: 7 };
  partBox(group, canopy.width, 0.2, canopy.depth, shade, canopy.x, 3.5, canopy.z).rotation.x = 0.06;
  for (let i = 0; i <= 5; i++) {
    const x = canopy.x - canopy.width / 2 + 0.6 + (i * (canopy.width - 1.2)) / 5;
    for (const dz of [-3, 3]) {
      partCylinder(group, 0.09, 0.09, 3.5, steel, x, 1.75, canopy.z + dz, 8);
      addBoxCollider(colliders, x, canopy.z + dz, 0.25, 0.25, 'gölgelik');
    }
    if (i < 5) partBox(group, 5, 0.1, 0.5, yellow, x + 4.3, 0.55, canopy.z - 1.6);
  }
  for (const x of [8, 11]) {
    addFlagpole(group, x, 24, 10, steel);
    addBoxCollider(colliders, x, 24, 0.3, 0.3, 'bayrak direği');
  }
  buildAtaturkBust(group, 2.6, 26, colliders);
  for (let i = 0; i < 6; i++) partBox(group, 0.12, 0.02, 8, frame, -30 + i * 3, 0.14, 24, false);

  // --- Garden with lawns in the corner by the street
  for (const [w, d, x, z] of [[1.8, 24, 36, 28], [22, 1.8, 36, 28]]) partBox(group, w, 0.05, d, yard, x, 0.1, z, false);

  // --- Canteen beside the courts, with tables towards the sea
  const canteen = { x: 32, z: -16.5, width: 24, depth: 8 };
  partBox(group, canteen.width, 3.6, canteen.depth, white, canteen.x, 1.8, canteen.z);
  partBox(group, canteen.width + 0.8, 0.3, canteen.depth + 0.8, blue, canteen.x, 3.7, canteen.z);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) partBox(group, 3.4, 1.7, 0.12, glass, canteen.x + (i - 2) * 4.4, 1.85, canteen.z + side * (canteen.depth / 2), false);
  }
  const canteenSign = new THREE.MeshStandardMaterial({ map: createSignTexture('KANTİN • KAFETERYA', 'TOST • ÇAY • AYRAN', '#1f5f92', '#ffffff', '#f2c414'), roughness: 0.5 });
  partPanel(group, 7, 1.3, canteenSign, canteen.x, 4.5, canteen.z + canteen.depth / 2 + 0.1);
  partPanel(group, 7, 1.3, canteenSign, canteen.x, 4.5, canteen.z - canteen.depth / 2 - 0.1, Math.PI);
  addBoxCollider(colliders, canteen.x, canteen.z, canteen.width, canteen.depth, 'Kantin');
  buildings.push({ x: canteen.x, z: canteen.z, width: canteen.width, depth: canteen.depth, color: '#c9dbe8', label: 'Kantin' });

  // --- Wall around the grounds, open at the gate on the street
  const gate = { from: 7, to: 17 };
  const fence = (w: number, d: number, x: number, z: number): void => {
    partBox(group, w, 0.9, d, wall, x, 0.45, z);
    const [rw, rd] = w > d ? [w, 0.06] : [0.06, d];
    for (const y of [1.25, 1.6]) partBox(group, rw, 0.06, rd, steel, x, y, z, false);
    addBoxCollider(colliders, x, z, w, d, 'okul duvarı');
  };
  const [halfW, halfD] = [width / 2, depth / 2];
  fence(width, 0.35, 0, -halfD);
  for (const side of [-1, 1]) fence(0.35, depth, side * halfW, 0);
  fence(halfW + gate.from, 0.35, (gate.from - halfW) / 2, halfD);
  fence(halfW - gate.to, 0.35, (halfW + gate.to) / 2, halfD);
  const gateSign = twoSidedSign(createSignTexture(title, 'T.C. MİLLÎ EĞİTİM BAKANLIĞI', '#1f5f92', '#ffffff', '#f2c414'), 0.5);
  partPanel(group, gate.to - gate.from, 1.7, gateSign, (gate.from + gate.to) / 2, 5, halfD);
  for (const x of [gate.from, gate.to]) partBox(group, 0.5, 5.9, 0.5, white, x, 2.95, halfD);

  collapseByMaterial(group);
  scene.add(group);

  // The gates of the pitch and the court open towards the school
  placeTurned(city, { x: -22, z: -26.5, rotY: Math.PI }, (local) => buildSoccerField(local.scene, 0, 0, local.colliders));
  placeTurned(city, { x: 22, z: -31.5, rotY: Math.PI }, (local) => buildBasketballCourt(local.scene, 0, 0, local.colliders));
  for (const x of [40, 44]) {
    for (const z of [-25, -30]) {
      buildCafeSet(scene, x, 0.1, z, '#1f5f92');
      addBoxCollider(colliders, x, z, 1, 1.6, 'kantin masası');
    }
  }
  const trees: ReadonlyArray<readonly [TreeSpecies, number, number]> = [
    ['pine', 27, 38], ['cypress', 24.5, 33], ['cypress', 24.5, 24], ['stone-pine', 43, 37], ['oak', 42, 22], ['pine', 30, 21], ['orange', 31, 33], ['lemon', 41, 32],
    ['pine', -45, 14], ['stone-pine', -45, 22], ['oak', -45, 29], ['pine', -40, 14], ['oak', -30, 15], ['oak', -18, 15], ['oak', 44, 5], ['pine', 44, -5], ['palm', 44, -38], ['palm', 40, -38],
  ];
  for (const [species, x, z] of trees) scene.add(buildTree(species, x, 0.08, z, { colliders }));
  return group;
}
