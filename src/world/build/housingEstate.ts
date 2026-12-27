/**
 * A "site": two or three apartment houses that look the same, behind a wall
 * with one gate. From photos of sites in Mersin: the name over the gate, a
 * guard in a hut beside a barrier, cars parked inside, and in front of the
 * houses a shared garden with a pool, clipped hedges, a pergola ("kamelya")
 * and a corner for the children.
 */
import * as THREE from 'three';
import { buildings as buildingData } from '../../data/city';
import type { SiteData } from '../../data/city/types';
import type { StreetCarBody } from '../items/carShapes';
import { balconiesOf, BLOCK_VARIANTS, isGlazed, seeded } from '../cityBlocks';
import { addBoxCollider, collapseVertexColored, createTextTexture, partBox, partCylinder, partPanel, partSphere, setViewDistance } from '../items/common';
import { buildParkedCar } from '../items/parkedCar';
import { buildParkingGate } from '../items/parkingGate';
import { LAMP_BULB, litWindows } from '../night';
import { createSignTexture } from '../textures';
import { buildTree } from '../trees';
import { buildHouse } from './blocks';
import { FLOOR, GROUND_FLOOR } from './facades';
import { placeTurned, type CityContext } from './place';

/** Bars, awnings and garden furniture are not drawn from further away. */
const DETAIL_DISTANCE = 160;
const PARTS_DISTANCE = 450;
const HOUSE_DEPTH = 14;
/** Width of a house where two or three share the ground. */
const HOUSE_WIDTH = { 2: 24, 3: 17 } as const;
/** From the edge of the ground to the middle of the wall. */
const WALL_INSET = 0.3;
const WALL = { height: 2, base: 0.95, thick: 0.26 } as const;
const PILLAR = { size: 0.7, height: 4.9 } as const;
const BARRIER = { width: 6, inside: 5.1 } as const;
/** The gate with its pillars. The ground kept free in front of it is wider, so that no car parks across the drive. */
export const GATE_WIDTH = 8;
const LETTERS = ['A', 'B', 'C'];

const paint = (color: THREE.ColorRepresentation, roughness = 0.85): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });
const LOOK = {
  coping: paint(0xd9d3c6), stone: paint(0xb9a27c), iron: paint(0x2c3338, 0.5), asphalt: paint(0x55595b, 0.95), line: paint(0xeeeade),
  kerb: paint(0xc9c4b8), paving: paint(0xc4b39a), grass: paint(0x6f8f45, 1), hedge: paint(0x3f6b2f, 1), bush: paint(0x567f38, 1),
  deck: paint(0xd8c7a6), tile: paint(0xeaf4f5, 0.4), water: paint(0x37a9c9, 0.12), wood: paint(0x8a5c38), roof: paint(0xa4523a),
  white: paint(0xf4f2ec, 0.6), rubber: paint(0xb85b3d), blue: paint(0x2f6fa8, 0.6), yellow: paint(0xf1c24e, 0.6), red: paint(0xc8392f, 0.6),
};
const AWNINGS = [paint(0xe2b93f), paint(0xe9dcc0), paint(0x4f7f5f)];
const bulb = new THREE.MeshStandardMaterial({ color: 0xfff1c8, roughness: 0.3, emissive: 0xffd98a, emissiveIntensity: 0.6 });
const hutGlass = litWindows(new THREE.MeshStandardMaterial({ color: 0x224556, roughness: 0.12, metalness: 0.5 }), 1);

const CARS: ReadonlyArray<readonly [StreetCarBody, string]> = [['sedan', '#e9e9e6'], ['sedan', '#7c1f24'], ['sedan', '#2d3b4a'], ['sedan', '#9ba1a5'], ['sedan', '#1f5a7a']];

const letterSigns = new Map<string, THREE.MeshStandardMaterial>();
function letterSign(text: string): THREE.MeshStandardMaterial {
  const sign = letterSigns.get(text) ?? new THREE.MeshStandardMaterial({
    map: text.length > 1 ? createTextTexture([{ text, size: 84 }], '#24404f', undefined, 384, 112) : createTextTexture([{ text, size: 190 }], '#24404f', undefined, 256, 256),
    roughness: 0.6,
  });
  letterSigns.set(text, sign);
  return sign;
}

interface Layers {
  /** What keeps the shape of the place, seen from far. */
  solid: THREE.Group;
  detail: THREE.Group;
  /** Pictures, glass and lamps, which keep their own material. */
  plain: THREE.Group;
}

/** Where garden furniture is added. */
export interface Garden {
  city: CityContext;
  layers: Pick<Layers, 'solid' | 'detail'>;
}

interface Estate extends Garden {
  layers: Layers;
  halfWidth: number;
  halfDepth: number;
  /** Middle of the gate. */
  gateX: number;
  /** From the gate towards the garden: 1 is +X. */
  side: 1 | -1;
}

/** 'LİMON SİTESİ' → 'Limon Sitesi'. */
const titleCase = (title: string): string =>
  title.toLocaleLowerCase('tr').replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase('tr'));

function addHouses({ city, layers: { solid, detail, plain }, halfWidth, halfDepth }: Estate, { house = 1, floors = 8, title = 'SİTE' }: SiteData, count: 2 | 3): void {
  const width = HOUSE_WIDTH[count];
  const z = -halfDepth + 1.8 + HOUSE_DEPTH / 2;
  const face = z + HOUSE_DEPTH / 2;
  const height = GROUND_FLOOR + (floors - 1) * FLOOR;
  const { palette } = BLOCK_VARIANTS[house];
  const gap = (halfWidth * 2 - count * width) / (count + 1);
  for (let i = 0; i < count; i++) {
    const x = -halfWidth + gap + width / 2 + i * (width + gap);
    const block = buildHouse(house, { width, depth: HOUSE_DEPTH, floors });
    block.position.set(x, 0, z);
    city.scene.add(block);
    addBoxCollider(city.colliders, x, z, width, HOUSE_DEPTH, title);
    city.buildings.push({ x, z, width, depth: HOUSE_DEPTH, color: buildingData.apartmentPalettes[palette].wall, ...(i === 1 ? { label: titleCase(title) } : {}) });

    // Steps and a canopy at the door, with the letter of the house on it and high up on both sides
    partBox(solid, 4.2, 0.18, 1.2, LOOK.kerb, x, 0.09, face + 0.6);
    partBox(solid, 4.6, 0.18, 1.9, LOOK.coping, x, 3.3, face + 0.95);
    partBox(detail, 1.9, 0.52, 0.08, LOOK.iron, x, 3.65, face + 1.8);
    partPanel(plain, 1.8, 0.46, letterSign(`${LETTERS[i]} BLOK`), x, 3.65, face + 1.86);
    for (const end of [-1, 1]) partPanel(plain, 1.5, 1.5, letterSign(LETTERS[i]), x + end * (width / 2 + 0.05), height - 2.4, z + 2.3, (end * Math.PI) / 2);

    // Some families have an awning over the balcony
    balconiesOf({ ...BLOCK_VARIANTS[house], width }).forEach((balcony, which) => {
      for (let floor = 1; floor < floors; floor++) {
        const chance = seeded(house * 41 + i * 101 + floor * 7 + which * 3);
        if (chance > 0.28 || isGlazed(house, floor, which)) continue;
        const awning = partBox(detail, balcony.width - 0.1, 0.05, 1.3, AWNINGS[Math.floor(chance * 1000) % AWNINGS.length], x + balcony.x, GROUND_FLOOR + (floor - 1) * FLOOR + 2.25, face + 1.75);
        awning.rotation.x = 0.55;
      }
    });
  }
}

/** Plastered wall all around, with railings along the street, and the gate with the name of the place. */
function addWall({ city, layers: { solid, detail, plain }, halfWidth, halfDepth, gateX, side }: Estate, title: string, wallColor: string): void {
  const plaster = paint(wallColor, 0.9);
  const [edgeX, edgeZ] = [halfWidth - WALL_INSET, halfDepth - WALL_INSET];
  const closed = (x: number, z: number, width: number, depth: number): void => {
    partBox(solid, width, WALL.height, depth, plaster, x, WALL.height / 2, z);
    partBox(solid, width + 0.12, 0.1, depth + 0.12, LOOK.coping, x, WALL.height + 0.05, z, false);
    addBoxCollider(city.colliders, x, z, width, depth, 'site duvarı');
  };
  closed(0, -edgeZ, edgeX * 2 + WALL.thick, WALL.thick);
  for (const end of [-1, 1]) closed(end * edgeX, 0, WALL.thick, edgeZ * 2 - WALL.thick);

  const [left, right] = [-1, 1].map((end) => gateX + (end * (GATE_WIDTH - PILLAR.size)) / 2);
  for (const [from, to] of [[-edgeX - WALL.thick / 2, left - PILLAR.size / 2], [right + PILLAR.size / 2, edgeX + WALL.thick / 2]]) {
    const [length, middle] = [to - from, (from + to) / 2];
    partBox(solid, length, WALL.base, WALL.thick, LOOK.stone, middle, WALL.base / 2, edgeZ);
    partBox(solid, length, 0.1, WALL.thick + 0.12, LOOK.coping, middle, WALL.base + 0.05, edgeZ, false);
    addBoxCollider(city.colliders, middle, edgeZ, length, WALL.thick, 'site duvarı');
    const bays = Math.max(1, Math.round(length / 4.5));
    for (let i = 0; i <= bays; i++) partBox(solid, 0.4, WALL.height + 0.1, 0.4, plaster, from + 0.2 + (i / bays) * (length - 0.4), WALL.height / 2 + 0.05, edgeZ);
    for (const y of [WALL.base + 0.25, WALL.height - 0.08]) partBox(detail, length, 0.05, 0.04, LOOK.iron, middle, y, edgeZ, false);
    for (let x = from + 0.55; x < to - 0.4; x += 0.24) partBox(detail, 0.03, WALL.height - WALL.base, 0.03, LOOK.iron, x, (WALL.height + WALL.base) / 2, edgeZ, false);
  }

  const span = right - left - PILLAR.size;
  for (const x of [left, right]) {
    partBox(solid, PILLAR.size, PILLAR.height, PILLAR.size, plaster, x, PILLAR.height / 2, edgeZ);
    partBox(solid, PILLAR.size + 0.1, 1.1, PILLAR.size + 0.1, LOOK.stone, x, 0.55, edgeZ);
    partBox(solid, PILLAR.size + 0.2, 0.14, PILLAR.size + 0.2, LOOK.coping, x, PILLAR.height + 0.07, edgeZ, false);
    addBoxCollider(city.colliders, x, edgeZ, PILLAR.size, PILLAR.size, 'site kapısı');
  }
  partBox(solid, span, 1.2, 0.3, LOOK.iron, gateX, PILLAR.height - 0.7, edgeZ);
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'ÖZEL GÜVENLİK • 7/24 KAMERA', '#24404f', '#ffffff', '#e6c36a'), roughness: 0.5 });
  for (const face of [1, -1]) partPanel(plain, span - 0.2, 1.08, sign, gateX, PILLAR.height - 0.7, edgeZ + face * 0.17, face > 0 ? 0 : Math.PI);

  // The gate slides on a rail and stands open behind the wall
  partBox(detail, span, 0.03, 0.08, LOOK.iron, gateX, 0.07, edgeZ - 0.42, false);
  const leafX = gateX - side * (span / 2 + PILLAR.size + 3);
  for (const y of [0.2, 1.1, 1.85]) partBox(detail, 6, 0.09, 0.07, LOOK.iron, leafX, y, edgeZ - 0.42, false);
  for (let x = -3; x <= 3; x += 0.2) partBox(detail, 0.04, 1.7, 0.04, LOOK.iron, leafX + x, 1.03, edgeZ - 0.42, false);
}

/** Drive from the gate, past the guard, to the cars of the families. */
function addCarPark({ city, layers: { solid, detail, plain }, halfDepth, gateX, side }: Estate, seed: number): void {
  const [back, front] = [-2.4, halfDepth - 0.6];
  const from = back + 4;
  partBox(solid, 21.8, 0.05, front - from, LOOK.asphalt, gateX, 0.025, (from + front) / 2, false);
  // Over the pavement to the kerb
  partBox(solid, 6.6, 0.04, 5.2, LOOK.asphalt, gateX, 0.02, front + 2.6, false);

  const bay = 2.8;
  for (const [row, count] of [[-1, 4], [1, 4]] as const) {
    const x = gateX + side * row * 8.3;
    for (let i = 0; i <= count; i++) partBox(detail, 5, 0.02, 0.1, LOOK.line, x, 0.065, from + 0.5 + i * bay, false);
    for (let i = 0; i < count; i++) {
      const chance = seeded(seed + i * 3 + row * 11);
      if (chance > 0.62) continue;
      const [body, color] = CARS[Math.floor(chance * 1000) % CARS.length];
      const plate = `33 ${LETTERS[i % 3]}${LETTERS[(i + 1) % 3]} ${100 + Math.floor(chance * 890)}`;
      buildParkedCar(city.scene, x, from + 0.5 + (i + 0.5) * bay, chance > 0.3 ? 0 : Math.PI, city.colliders, { body, paint: color, plate });
    }
  }

  // Hedges on both sides lead every car to the barrier
  const barrierZ = halfDepth - WALL_INSET - BARRIER.inside;
  for (const end of [-1, 1]) {
    const x = gateX + end * (BARRIER.width / 2 + 4.2);
    partBox(solid, 6.6, 0.16, 4, LOOK.kerb, x, 0.08, barrierZ + 2.1, false);
    partBox(solid, 6.3, 0.05, 3.7, LOOK.grass, x, 0.18, barrierZ + 2.1, false);
    partBox(solid, 6, 0.85, 0.7, LOOK.hedge, x, 0.5, barrierZ + 0.6);
    addBoxCollider(city.colliders, x, barrierZ + 0.6, 6, 0.7, 'çit');
  }
  // The barrier is built across a lane along X: turned, one drives in towards the houses
  placeTurned(city, { x: gateX, z: barrierZ, rotY: Math.PI / 2 }, ({ scene, colliders }) => { buildParkingGate(scene, 0, 0, BARRIER.width, colliders); });

  const [hutX, hutZ, size] = [gateX + side * 5.6, barrierZ + 2.6, 2];
  partBox(solid, size, 2.5, size, LOOK.white, hutX, 1.25, hutZ);
  partBox(solid, size + 0.5, 0.16, size + 0.5, LOOK.roof, hutX, 2.58, hutZ);
  for (const end of [-1, 1]) partBox(plain, 0.06, 1, 1.4, hutGlass, hutX + (end * size) / 2, 1.6, hutZ, false);
  partBox(plain, 1.4, 1, 0.06, hutGlass, hutX, 1.6, hutZ + size / 2, false);
  addBoxCollider(city.colliders, hutX, hutZ, size, size, 'güvenlik kulübesi');
}

export function addPool({ city, layers: { solid, detail } }: Garden, x: number, z: number): void {
  partBox(solid, 17, 0.2, 9.6, LOOK.deck, x, 0.1, z, false);
  partBox(solid, 12.6, 0.1, 5.8, LOOK.tile, x, 0.25, z - 0.8, false);
  partBox(solid, 12, 0.04, 5.2, LOOK.water, x, 0.3, z - 0.8, false);
  addBoxCollider(city.colliders, x, z - 0.8, 12.6, 5.8, 'havuz');
  for (const rail of [-0.3, 0.3]) partBox(detail, 0.05, 0.9, 0.05, LOOK.white, x - 6.2, 0.7, z - 0.8 + rail, false);
  for (const group of [-3.8, 3.8]) {
    for (const lounger of [-1.1, 1.1]) {
      partBox(detail, 0.7, 0.1, 1.3, LOOK.white, x + group + lounger, 0.5, z + 3.1);
      partBox(detail, 0.7, 0.1, 0.7, LOOK.white, x + group + lounger, 0.7, z + 4).rotation.x = -0.6;
      partBox(detail, 0.6, 0.25, 0.08, LOOK.white, x + group + lounger, 0.32, z + 2.7, false);
    }
    partCylinder(detail, 0.04, 0.04, 2.3, LOOK.white, x + group, 1.35, z + 3.5, 6);
    partCylinder(detail, 0.05, 1.45, 0.5, group < 0 ? LOOK.blue : LOOK.yellow, x + group, 2.5, z + 3.5, 8);
  }
}

/** "Kamelya": a roof on four posts, where the neighbours drink their tea. */
export function addPergola({ city, layers: { solid, detail } }: Garden, x: number, z: number): void {
  partBox(solid, 4.4, 0.24, 4.4, LOOK.paving, x, 0.12, z, false);
  for (const dx of [-1.8, 1.8]) {
    for (const dz of [-1.8, 1.8]) {
      partBox(solid, 0.16, 2.4, 0.16, LOOK.wood, x + dx, 1.4, z + dz);
      addBoxCollider(city.colliders, x + dx, z + dz, 0.2, 0.2, 'kamelya');
    }
    partBox(detail, 0.5, 0.1, 3, LOOK.wood, x + dx * 0.75, 0.7, z);
    partBox(detail, 0.4, 0.45, 2.6, LOOK.wood, x + dx * 0.75, 0.44, z, false);
  }
  partBox(detail, 1.1, 0.08, 1.8, LOOK.wood, x, 1, z);
  partBox(detail, 0.2, 0.75, 1, LOOK.wood, x, 0.6, z, false);
  addBoxCollider(city.colliders, x, z, 1.1, 1.8, 'kamelya');
  partCylinder(solid, 0.1, 3.4, 1.2, LOOK.roof, x, 3.2, z, 4).rotation.y = Math.PI / 4;
}

function addPlayCorner({ city, layers: { solid, detail } }: Estate, x: number, z: number): void {
  partBox(solid, 7, 0.2, 9, LOOK.rubber, x, 0.1, z, false);
  // Slide with its tower
  for (const dx of [-0.6, 0.6]) for (const dz of [-0.6, 0.6]) partBox(detail, 0.1, 2.5, 0.1, LOOK.blue, x + dx, 1.45, z - 2.8 + dz);
  partBox(detail, 1.3, 0.1, 1.3, LOOK.yellow, x, 1.55, z - 2.8);
  partCylinder(detail, 0.05, 1.15, 0.7, LOOK.red, x, 3.05, z - 2.8, 4).rotation.y = Math.PI / 4;
  partBox(detail, 0.7, 0.08, 2.7, LOOK.yellow, x, 0.88, z - 1.05).rotation.x = 0.52;
  for (const y of [0.5, 0.85, 1.2]) partBox(detail, 0.9, 0.06, 0.06, LOOK.red, x, y, z - 3.5, false);
  addBoxCollider(city.colliders, x, z - 1.9, 1.3, 3.3, 'kaydırak');
  // Two swings
  for (const dx of [-1.8, 1.8]) for (const dz of [-0.7, 0.7]) partBox(detail, 0.09, 2.5, 0.09, LOOK.red, x + dx, 1.4, z + 2.6 + dz * 0.6).rotation.x = -dz * 0.36;
  partBox(detail, 3.8, 0.1, 0.1, LOOK.blue, x, 2.6, z + 2.6);
  for (const seat of [-0.8, 0.8]) {
    partBox(detail, 0.5, 0.06, 0.25, LOOK.iron, x + seat, 0.75, z + 2.6);
    for (const rope of [-0.22, 0.22]) partBox(detail, 0.025, 1.85, 0.025, LOOK.iron, x + seat + rope, 1.68, z + 2.6, false);
  }
  addBoxCollider(city.colliders, x, z + 2.6, 3.8, 0.8, 'salıncak');
}

/** The garden the houses share. Its places are given for a gate at the left; the others are mirrored. */
function addGarden(estate: Estate): void {
  const { city, layers: { solid, plain }, halfWidth, halfDepth, gateX, side } = estate;
  const [from, to] = [1.6, halfDepth - 0.6];
  const near = gateX + side * 11;
  const far = side * (halfWidth - 0.6);
  partBox(solid, Math.abs(far - near), 0.14, to - from, LOOK.grass, (near + far) / 2, 0.07, (from + to) / 2, false);
  city.parks.push({ x: (near + far) / 2, z: (from + to) / 2, width: Math.abs(far - near), depth: to - from });
  partBox(solid, halfWidth * 2 - 1.2, 0.12, 0.2, LOOK.kerb, 0, 0.1, from - 0.1, false);

  addPool(estate, side * 13, 11.3);
  addPergola(estate, side * -2.8, 10.6);
  addPlayCorner(estate, side * 26, 9.6);
  // Paths from the doors, between the hedges
  partBox(solid, 1.8, 0.18, 4.9, LOOK.paving, side * 13, 0.09, from + 2.45, false);
  partBox(solid, 1.8, 0.18, 6.8, LOOK.paving, side * -2.8, 0.09, from + 3.4, false);
  for (const [a, b] of [[-7.8, -4.2], [-1.4, 11.6], [14.4, 21.8]]) {
    partBox(solid, b - a, 0.8, 0.7, LOOK.hedge, (side * (a + b)) / 2, 0.45, from + 0.7);
    addBoxCollider(city.colliders, (side * (a + b)) / 2, from + 0.7, b - a, 0.7, 'çit');
  }
  for (const [x, z, r] of [[1.8, 5, 0.75], [3, 8.4, 0.6], [-6.6, 7.4, 0.8], [21.9, 14.8, 0.65], [2.6, 13.8, 0.8], [-6.4, 13.4, 0.6], [9.4, 4.6, 0.6], [17, 4.6, 0.7]]) {
    partSphere(solid, r, x % 2 > 1 ? LOOK.hedge : LOOK.bush, side * x, r * 0.75, z, 9, 6);
  }
  const plants = [
    ['palm', 1.4, 17.2], ['palm', 23.4, 16.8], ['date-palm', -6.4, 16.8], ['lemon', 6.2, 4.4], ['orange', 20.4, 4.4], ['lemon', 28.8, 16.6],
    ['oleander', 5, 18.2], ['oleander', 9, 18.2], ['oleander', 13, 18.2], ['oleander', 17, 18.2], ['oleander', 26, 17.6], ['oleander', -2.6, 17.8],
  ] as const;
  for (const [species, x, z] of plants) city.scene.add(buildTree(species, side * x, 0.12, z, { colliders: city.colliders }));

  for (const [x, z] of [[-7.6, 4], [3.4, 3.6], [22, 3.6], [-0.2, 15]]) {
    partCylinder(solid, 0.05, 0.08, 3, LOOK.iron, side * x, 1.5, z, 7);
    partSphere(plain, 0.24, bulb, side * x, 3.2, z, 10, 8);
    addBoxCollider(city.colliders, side * x, z, 0.3, 0.3, 'bahçe lambası');
    const lamp = new THREE.Object3D();
    lamp.name = LAMP_BULB;
    lamp.position.set(side * x, 3.2, z);
    city.scene.add(lamp);
  }
}

/** Builds the estate on `width` × `depth` metres around (0, 0), its gate in the wall towards +Z. */
export function buildHousingEstate(city: CityContext, width: number, depth: number, site: SiteData): THREE.Group {
  const { title = 'SİTE', gate = [-25.5, 0, -13.5, 0], house = 1 } = site;
  const count = site.blocks ?? 2;
  const layer = (): THREE.Group => new THREE.Group();
  const gateX = (gate[0] + gate[2]) / 2;
  const estate: Estate = {
    city, layers: { solid: layer(), detail: layer(), plain: layer() }, halfWidth: width / 2, halfDepth: depth / 2, gateX, side: gateX < 0 ? 1 : -1,
  };
  addHouses(estate, site, count);
  addWall(estate, title, buildingData.apartmentPalettes[BLOCK_VARIANTS[house].palette].wall);
  addCarPark(estate, house);
  addGarden(estate);

  const { solid, detail, plain } = estate.layers;
  collapseVertexColored(solid, 0.86, 0.02);
  setViewDistance(solid, PARTS_DISTANCE);
  collapseVertexColored(detail, 0.7, 0.05);
  setViewDistance(detail, DETAIL_DISTANCE);
  const group = new THREE.Group();
  group.name = 'housing-estate';
  group.add(solid, detail, plain);
  city.scene.add(group);
  return group;
}
