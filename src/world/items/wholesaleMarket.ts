/**
 * Mersin Meyve Hali, the wholesale market for fruit and vegetables on Turgut
 * Özal Bulvarı. After press photos of the gate and the stalls: a white portal
 * with a tower in the middle that has a dark blue band and a turquoise foot,
 * and behind it rows of white halls with canopies, blue shutters and crates.
 *
 * The gate is on the street (+Z); one can drive in and round the halls.
 */
import * as THREE from 'three';
import { createStamp, placeTurned, type CityContext } from '../build/place';
import { createTurkishFlagTexture } from '../textures';
import { buildTree } from '../trees';
import { addBoxCollider, collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from './common';
import { parkLorry } from './factory';
import { buildParkingGate } from './parkingGate';
import { buildUnitRow, drawLabel, drawShutter, paintFront, type Unit } from './unitRow';

const NAME = 'Mersin Meyve Hali';
const HALL = { unit: 6, count: 12, depth: 20, height: 6.4 } as const;
/** Middle of the halls beside the avenue, and of each row behind the other. */
const HALL_X = 45;
const ROWS = [40, 5, -30, -60] as const;
const CANOPY = 4;
/** Each half of the gate: where the way through begins and ends. */
const GATE = { inner: 4, outer: 21, height: 6.4 } as const;

const TRADERS = ['ÇUKUROVA', 'AKDENİZ', 'TOROS', 'BEREKET', 'YENİDÜNYA', 'NARENCİYE', 'GÜNEY', 'KARDEŞLER'] as const;
const FRUIT = { orange: 0xf08c1a, lemon: 0xf2d43a, tomato: 0xc9301f, pepper: 0x4f8f2f, aubergine: 0x4b2a52 } as const;

/** Three plastic crates on each other, the top one filled. */
const crateStamps = (Object.values(FRUIT)).map((color, i) =>
  createStamp((scene) => {
    const group = new THREE.Group();
    const crate = new THREE.MeshStandardMaterial({ color: [0x1f5fa8, 0x2f7d46, 0xb9382c][i % 3], roughness: 0.7 });
    const fruit = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
    for (const [x, layers] of [[-0.68, 4], [0, 3], [0.68, 2 + (i % 3)]]) {
      for (let layer = 0; layer < layers; layer++) partBox(group, 0.6, 0.26, 0.42, crate, x, 0.15 + layer * 0.29, 0);
      partBox(group, 0.52, 0.1, 0.34, fruit, x, 0.33 + (layers - 1) * 0.29, 0, false);
    }
    collapseByMaterial(group);
    scene.add(group);
  })
);

export function buildWholesaleMarket(city: CityContext, width: number, depth: number, title: string): THREE.Group {
  const { scene, colliders } = city;
  const group = new THREE.Group();
  group.name = 'wholesale-market';
  const paint = (color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const [asphalt, wall, sheet] = [paint(0x595b5c, 0.96), paint(0xeeeeea), paint(0xb9c1c5, 0.5, 0.3)];
  const [navy, turquoise, metal, line] = [paint(0x1f2f55, 0.5), paint(0x1fa3a0, 0.5), paint(0x8d979d, 0.45, 0.5), paint(0xf0c248)];
  const [dark, glass, white] = [paint(0x24292c, 0.75), paint(0x35525f, 0.15, 0.5), paint(0xf3f1ea, 0.6)];
  const [halfW, halfD] = [width / 2, depth / 2];

  partBox(group, width, 0.04, depth, asphalt, 0, 0.02, 0, false);
  for (const side of [-1, 1]) {
    // Ways in and out, across the pavement
    partBox(group, GATE.outer - GATE.inner, 0.05, 11, asphalt, (side * (GATE.outer + GATE.inner)) / 2, 0.03, halfD + 5, false);
  }
  for (let z = -halfD + 6; z < 44; z += 7) partBox(group, 0.18, 0.02, 3.2, line, 0, 0.06, z, false);

  // --- Halls: a stall every six metres, with a canopy over the loading bays on both sides
  const shutters = ['#2374b8', '#2f8f9c', '#2374b8', '#6b7780'];
  const fronts = TRADERS.map((trader, i) => paintFront((context, size) => {
    context.fillStyle = '#ecebe6';
    context.fillRect(0, 0, size, size);
    context.fillStyle = i % 3 === 1 ? '#1c7a4a' : '#17487f';
    context.fillRect(8, 26, size - 16, 44);
    drawLabel(context, `${trader} KOMİSYON`, size / 2, 49, 30, '#ffffff', size - 34);
    drawShutter(context, 26, 84, size - 52, size - 84, shutters[i % shutters.length], [0.95, 0.7, 0, 1, 0.85, 0, 0.6, 1][i]);
  }));
  const units: Unit[] = fronts.map((front) => ({ front, wall, height: HALL.height }));
  ROWS.forEach((z, row) => {
    for (const side of [-1, 1] as const) {
      const x = side * HALL_X;
      buildUnitRow(city, group, { x, z, ...HALL, label: NAME, color: '#dfe2e0' }, sheet, (i, facing) => units[(i * 3 + row * 5 + facing + side + 8) % units.length]);
      const length = HALL.unit * HALL.count;
      for (const facing of [-1, 1]) {
        const edge = z + facing * (HALL.depth / 2 + CANOPY);
        partBox(group, length, 0.16, CANOPY + 0.2, sheet, x, 4.75, edge - (facing * CANOPY) / 2).rotation.x = facing * 0.06;
        for (let i = 0; i <= HALL.count; i += 2) {
          const at = x + (i - HALL.count / 2) * HALL.unit * 0.985;
          partBox(group, 0.18, 4.6, 0.18, metal, at, 2.3, edge - facing * 0.3);
          addBoxCollider(colliders, at, edge - facing * 0.3, 0.2, 0.2, 'hal sundurması');
        }
      }
    }
  });

  // --- Gate
  const z = halfD - 5;
  const board = new THREE.MeshStandardMaterial({
    map: createTextTexture(
      [{ text: 'MERSİN BÜYÜKŞEHİR BELEDİYESİ', size: 60, color: '#1d3f78' }, { text: title, size: 60, color: '#1d3f78' }], '#e9eceb', undefined, 1024, 150
    ), roughness: 0.5,
  });
  const tower = { width: 7, depth: 3.4, height: 13 };
  partBox(group, tower.width, tower.height, tower.depth, wall, 0, tower.height / 2, z);
  partBox(group, tower.width + 0.12, 2.3, tower.depth + 0.12, turquoise, 0, 1.15, z);
  partBox(group, tower.width + 0.12, 2.4, tower.depth + 0.12, navy, 0, 7.9, z);
  for (let y = 3.6; y < tower.height; y += 1.3) if (Math.abs(y - 7.9) > 1.4) partBox(group, tower.width + 0.06, 0.05, tower.depth + 0.06, metal, 0, y, z, false);
  addBoxCollider(colliders, 0, z, tower.width, tower.depth, NAME);
  const flag = new THREE.MeshStandardMaterial({ map: createTurkishFlagTexture(), roughness: 0.7 });
  for (const facing of [-1, 1]) partPanel(group, 3, 2, flag, 0, 10.9, z + facing * (tower.depth / 2 + 0.08), facing > 0 ? 0 : Math.PI);
  for (const side of [-1, 1]) {
    const [from, to] = [tower.width / 2, GATE.outer + 2.4];
    const middle = (side * (from + to)) / 2;
    partBox(group, to - from, 2.1, 2.4, wall, middle, GATE.height + 1.05, z);
    for (const facing of [-1, 1]) partPanel(group, 13.4, 1.96, board, middle, GATE.height + 1.05, z + facing * 1.24, facing > 0 ? 0 : Math.PI);
    partBox(group, 1.8, GATE.height, 2.2, wall, side * (GATE.outer + 1.3), GATE.height / 2, z);
    addBoxCollider(colliders, side * (GATE.outer + 1.3), z, 1.8, 2.2, NAME);
    // Booth for the weighing slips between the two lanes
    const booth = (side * (GATE.outer + GATE.inner)) / 2;
    partBox(group, 1.7, 2.7, 3, navy, booth, 1.35, z);
    partBox(group, 1.76, 1, 2.4, glass, booth, 1.8, z, false);
    partBox(group, 2.1, 0.16, 3.6, wall, booth, 2.8, z);
    addBoxCollider(colliders, booth, z, 1.8, 3.1, 'hal gişesi');
    // A barrier across each lane, just inside the gate, hinged on the driver's side: in on the right, out on the left
    for (const lane of [7.65, 17.4]) {
      placeTurned(city, { x: side * lane, z: z - 3.4, rotY: (side * Math.PI) / 2 }, (local) => buildParkingGate(local.scene, 0, 0, 6.6, local.colliders));
    }
  }

  // --- Wall around the grounds
  const fence = (w: number, d: number, x: number, at: number): void => {
    partBox(group, w, 2.2, d, wall, x, 1.1, at);
    addBoxCollider(colliders, x, at, w, d, 'hal duvarı');
  };
  fence(width, 0.35, 0, -halfD + 0.3);
  for (const side of [-1, 1]) {
    fence(0.35, depth, side * (halfW - 0.3), 0);
    const [from, to] = [GATE.outer + 2.2, halfW];
    fence(to - from, 0.35, (side * (from + to)) / 2, z);
  }

  // --- Lorries waiting in the yard, clear of both lanes of the gate
  for (const [x, color] of [[-68, 0x2a5a9a], [-46, 0xe6e2d8], [52, 0xb8322a]] as const) parkLorry(group, colliders, x, 57, color, white, dark, glass);
  // Pallets
  const wood = paint(0xb08a55, 0.95);
  for (const [x, at] of [[-79.5, 22], [79.5, 22], [79.5, -13], [-79.5, -46]]) {
    for (let layer = 0; layer < 7; layer++) partBox(group, 1.3, 0.12, 1.1, wood, x, 0.12 + layer * 0.19, at + (layer % 2) * 0.05);
    addBoxCollider(colliders, x, at, 1.3, 1.1, 'palet');
  }
  collapseByMaterial(group);
  scene.add(group);

  // Crates in front of most stalls, under the canopy
  ROWS.forEach((row, r) => {
    for (const side of [-1, 1]) {
      for (const facing of [-1, 1]) {
        for (let i = 0; i < HALL.count; i++) {
          const pick = i * 7 + r * 3 + side + facing * 2 + 4;
          if (pick % 4 === 0) continue;
          const x = side * HALL_X + (i + 0.5 - HALL.count / 2) * HALL.unit + ((pick % 3) - 1) * 1.5;
          crateStamps[pick % crateStamps.length](city, { x, z: row + facing * (HALL.depth / 2 + 1.3), rotY: 0 });
        }
        // One box for all of them: nobody walks between the crates
        addBoxCollider(colliders, side * HALL_X, row + facing * (HALL.depth / 2 + 0.8), HALL.unit * HALL.count, 1.6, 'meyve kasaları');
      }
    }
  });
  for (const side of [-1, 1]) {
    for (const x of [30, 44, 58, 72]) scene.add(buildTree(x % 4 === 2 ? 'palm' : 'orange', side * x, 0.04, halfD - 2, { colliders }));
  }
  return group;
}
