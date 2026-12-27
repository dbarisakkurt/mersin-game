/**
 * The ground around the houses on the plots of `avenues.json`. From aerial
 * photos of 13. Cadde: towers at the back of a garden with a pool or a pergola
 * and a car park, bare red earth waiting for a builder, and citrus groves.
 */
import * as THREE from 'three';
import { AVENUE_LOTS, housesOnLot, type AvenueLot } from '../avenueLots';
import { BLOCK_VARIANTS, seeded } from '../cityBlocks';
import { addBoxCollider, collapseVertexColored, createTextTexture, partBox, partPanel, partSphere, setViewDistance, twoSidedSign } from '../items/common';
import type { StreetCarBody } from '../items/carShapes';
import { buildParkedCar } from '../items/parkedCar';
import { toLocal, toWorld } from '../plots';
import { buildTree } from '../trees';
import { slab, type GroundPainter, type Layer } from './ground';
import { addPergola, addPool, type Garden } from './housingEstate';
import { placeTurned, type CityContext } from './place';

const SOLID_DISTANCE = 450;
const DETAIL_DISTANCE = 160;
/** The parts of all plots in a square of this size are drawn together. */
const CELL = 260;
/** Metres covered by one repeat of the earth and grass pictures. */
const TILE = 9;
/** Over the pavement to the kerb. */
const PAVEMENT = 7;
const WALL = { height: 0.6, thick: 0.3 } as const;
const PARKING = { width: 11.5, bay: 2.8, lane: 3.2 } as const;

const paint = (color: number, roughness = 0.9): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });

/** Speckled ground in a few tones around one colour. */
function speckled(base: string, tones: readonly string[]): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create canvas texture.');
  context.fillStyle = base;
  context.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    context.fillStyle = tones[i % tones.length];
    const size = 1 + seeded(i + 0.7) * 3;
    context.fillRect(seeded(i + 0.1) * 256, seeded(i + 0.4) * 256, size, size);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: 1 });
}

const createLook = () => ({
  earth: speckled('#a9714a', ['#b98058', '#9a6340', '#c08d66', '#8f6a4a', '#a37a50']),
  lawn: speckled('#5d7a3c', ['#668543', '#54703a', '#6f8c4a', '#5a7440']),
  asphalt: paint(0x5a5d5f, 0.96), path: paint(0xc4b39a), line: paint(0xe8e6dc),
  stone: paint(0xb9a27c), coping: paint(0xd9d3c6), hedge: paint(0x3f6b2f, 1), scrub: paint(0x7d8350, 1), post: paint(0x6b6f72, 0.6),
  sign: twoSidedSign(createTextTexture([{ text: 'SATILIK', size: 92, color: '#c62f26' }, { text: 'ARSA', size: 78, color: '#24404f' }], '#f6f3ea')),
});
type Look = ReturnType<typeof createLook>;

const CARS: ReadonlyArray<readonly [StreetCarBody, string]> = [['sedan', '#e9e9e6'], ['sedan', '#7c1f24']];

interface Site extends Garden {
  lot: AvenueLot;
  look: Look;
  plain: THREE.Group;
  /** Rectangle on the ground, given by its middle and size in the plot. */
  flat: (layer: Layer, material: THREE.Material, x: number, z: number, width: number, depth: number) => void;
}

/** Paving or a painted line, thin enough to walk over. */
function pave({ layers: { solid } }: Site, material: THREE.Material, x: number, z: number, width: number, depth: number, y = 0.03): void {
  partBox(solid, width, 0.03, depth, material, x, y, z, false);
}

function addWall({ city, layers: { solid }, look }: Site, x: number, z: number, width: number, depth: number, hedge = false): void {
  partBox(solid, width, WALL.height, depth, look.stone, x, WALL.height / 2, z);
  partBox(solid, width + 0.1, 0.08, depth + 0.1, look.coping, x, WALL.height + 0.04, z, false);
  if (hedge) partBox(solid, width - 0.4, 1.15, 0.7, look.hedge, x, 0.575, z - 0.6);
  addBoxCollider(city.colliders, x, z, width, depth, 'bahçe duvarı');
}

function addTowerGarden(site: Site): void {
  const { city, layers: { detail }, look, lot, flat } = site;
  const { width, depth, seed } = lot;
  const [halfW, front] = [width / 2, depth / 2];
  const houses = housesOnLot(lot, BLOCK_VARIANTS).map((house) => ({ ...toLocal(lot, house.x, house.z), depth: house.depth, door: toLocal(lot, ...door(house)) }));
  const from = Math.max(...houses.map(({ z, depth: d }) => z + d / 2)) + 3.5;
  /** The cars are at this end of the plot. */
  const side = seed % 2 ? 1 : -1;
  const parkX = side * (halfW - PARKING.width / 2);
  flat('verge', look.lawn, 0, (lot.edge + 1) / 2, width, depth + lot.edge + 1);
  city.parks.push({ x: -side * PARKING.width / 2, z: (from + front) / 2, width: width - PARKING.width, depth: front - from });

  flat('patch', look.asphalt, parkX, (from + front) / 2, PARKING.width, front - from);
  const drive = side * (halfW - PARKING.width + PARKING.lane);
  flat('patch', look.asphalt, drive, front + (lot.edge + PAVEMENT) / 2, 5, lot.edge + PAVEMENT);
  const bays = Math.floor((front - 3 - from) / PARKING.bay);
  const carX = side * (halfW - 3);
  for (let i = 0; i <= bays; i++) pave(site, look.line, carX, from + 0.5 + i * PARKING.bay, 5, 0.1);
  // At every second house, to keep the number of models down
  for (let i = 0; i < bays && lot.seed % 4 < 2; i++) {
    const chance = seeded(seed * 17 + i + 0.2);
    if (chance > 0.5) continue;
    const [body, color] = CARS[Math.floor(chance * 1000) % CARS.length];
    buildParkedCar(city.scene, carX, from + 0.5 + (i + 0.5) * PARKING.bay, chance > 0.25 ? 0 : Math.PI, city.colliders, { body, paint: color, plate: `33 A${'BCDEFGH'[i % 7]} ${100 + Math.floor(chance * 1600)}` });
  }

  // A path from the pavement to every door, and one along the houses to the cars
  const gates: Array<readonly [number, number]> = [[drive, 5.6]];
  for (const { door: at } of houses) {
    const inPark = Math.abs(at.x - parkX) < PARKING.width / 2 + 1;
    const end = inPark ? from : front + lot.edge;
    pave(site, look.path, at.x, (at.z + end) / 2, 2, end - at.z);
    if (!inPark) gates.push([at.x, 2.2]);
  }
  const doors = houses.map(({ door: at }) => at.x);
  const [walkFrom, walkTo] = [Math.min(...doors, parkX), Math.max(...doors, parkX)];
  pave(site, look.path, (walkFrom + walkTo) / 2, from - 0.7, walkTo - walkFrom, 1.6, 0.034);

  // Low wall along the street with the gates left open, and along the neighbours
  let x = -halfW;
  for (const [at, gap] of [...gates.sort(([a], [b]) => a - b), [halfW, 0] as const]) {
    const end = at - gap / 2;
    if (end - x > 1) addWall(site, (x + end) / 2, front - 0.3, end - x, WALL.thick, true);
    x = at + gap / 2;
  }
  for (const end of [-1, 1]) addWall(site, end * (halfW - 0.15), -0.3, WALL.thick, depth - 0.6);

  // The free part of the garden, between the houses' path and the street
  const lawn = -side * (halfW - 10.5);
  const roomy = front - from > 19 && Math.abs(lawn - houses[0].door.x) > 9.6;
  if (seed % 3 !== 0 && roomy) addPool(site, lawn, front - 9);
  else addPergola(site, lawn, front - 9);
  partBox(detail, 1.8, 0.1, 0.5, look.path, lawn, 0.45, from + 2);

  const tree = (species: Parameters<typeof buildTree>[0], tx: number, tz: number): void => { city.scene.add(buildTree(species, tx, 0, tz, { colliders: city.colliders })); };
  const outer = -side * (halfW - 1.6);
  tree('palm', outer, front - 2.2);
  tree('palm', -side * (halfW - 18.8), front - 2.2);
  tree('lemon', outer, from + 1);
  tree('lemon', -side * (halfW - 6), from + 2.6);
  tree('oak', outer, -front + 5);
  for (let i = 0; i < 3; i++) addBush(site, -side * (halfW - 5 - i * 4), front - 2.2, 0.8, i % 2 === 0);
}

function addBush({ layers: { solid }, look }: Site, x: number, z: number, r: number, green: boolean): void {
  partSphere(solid, r, green ? look.hedge : look.scrub, x, r * 0.35, z, 7, 5);
}

/** World position just in front of the middle of a house. */
function door(house: { x: number; z: number; rotY: number; depth: number }): [number, number] {
  const { x, z } = toWorld(house, 0, house.depth / 2 + 1);
  return [x, z];
}

function addEmptyLand(site: Site): void {
  const { city, layers: { solid }, plain, look, lot, flat } = site;
  const { width, depth, seed } = lot;
  flat('verge', look.earth, 0, (lot.edge + 1) / 2, width, depth + lot.edge + 1);
  for (let i = 0; i < 16; i++) {
    const at = seed * 31 + i;
    const r = 0.25 + seeded(at + 0.3) * 0.5;
    addBush(site, (seeded(at + 0.1) - 0.5) * (width - 3), (seeded(at + 0.6) - 0.5) * (depth - 3), r, i % 3 === 0);
  }
  city.scene.add(buildTree('oak', (seed % 2 ? 1 : -1) * (width / 2 - 5), 0, -depth / 2 + 7, { colliders: city.colliders }));
  if (seed % 2) return;
  for (const x of [-1.3, 1.3]) partBox(solid, 0.09, 2.7, 0.09, look.post, x, 1.35, depth / 2 - 3);
  partPanel(plain, 3, 1.2, look.sign, 0, 2.1, depth / 2 - 2.93);
  addBoxCollider(city.colliders, 0, depth / 2 - 3, 2.8, 0.15, 'arsa tabelası');
}

/** From tree to tree. */
const GROVE_GAP = 6.5;

function addGrove(site: Site): void {
  const { city, look, lot, flat } = site;
  const { width, depth } = lot;
  flat('verge', look.earth, 0, (lot.edge + 1) / 2, width, depth + lot.edge + 1);
  city.parks.push({ x: 0, z: 0, width, depth });
  addWall(site, 0, depth / 2 - 0.3, width, WALL.thick);
  const [columns, rows] = [Math.floor((width - 3) / GROVE_GAP), Math.floor((depth - 4) / GROVE_GAP)];
  for (let i = 0; i < columns; i++) {
    for (let k = 0; k < rows; k++) {
      const [x, z] = [(i - (columns - 1) / 2) * GROVE_GAP, (k - (rows - 1) / 2) * GROVE_GAP - 0.6];
      city.scene.add(buildTree('lemon', x, 0, z, { colliders: city.colliders }));
    }
  }
}

/** Shops have a yard behind them, small houses a garden all around. */
function addYard(site: Site): void {
  const { city, look, lot, flat } = site;
  const { kind, width, depth, seed } = lot;
  const houses = housesOnLot(lot, BLOCK_VARIANTS).map((house) => ({ ...toLocal(lot, house.x, house.z), width: house.width, depth: house.depth }));
  const shops = kind === 'shops';
  flat(shops ? 'patch' : 'verge', shops ? look.asphalt : look.lawn, 0, (shops ? lot.edge : lot.edge + 1) / 2, width, depth + lot.edge + (shops ? 0 : 1));
  if (!shops) {
    let x = -width / 2;
    for (const house of [...houses, null]) {
      const end = house ? house.x - 1.2 : width / 2;
      addWall(site, (x + end) / 2, depth / 2 - 0.3, end - x, WALL.thick);
      if (!house) break;
      const step = house.z + house.depth / 2;
      pave(site, look.path, house.x, (step + depth / 2 + lot.edge) / 2, 2, depth / 2 + lot.edge - step);
      x = house.x + 1.2;
    }
  }
  const back = Math.min(...houses.map((house) => house.z - house.depth / 2)) - 3.5;
  for (let x = -width / 2 + 4, i = 0; x < width / 2 - 2; x += shops ? 11 : 7, i++) {
    for (let z = back; z > -depth / 2 + 2; z -= shops ? 12 : 7) {
      const at = seed * 13 + i * 5 + Math.round(z);
      if (seeded(at + 0.2) > (shops ? 0.4 : 0.7)) continue;
      city.scene.add(buildTree(seeded(at + 0.5) < 0.6 ? 'lemon' : 'oak', x, 0, z, { colliders: city.colliders }));
    }
  }
}

const BUILDERS: Readonly<Record<AvenueLot['kind'], (site: Site) => void>> = {
  tower: addTowerGarden, shops: addYard, houses: addYard, empty: addEmptyLand, grove: addGrove,
};

/** The gardens, car parks and fields; the houses themselves are drawn with all others by `buildBlocks`. */
export function buildAvenueLots(city: CityContext, ground: GroundPainter): void {
  const look = createLook();
  const cells = new Map<string, Record<'solid' | 'detail', THREE.Group>>();
  for (const lot of AVENUE_LOTS) {
    const flat: Site['flat'] = (layer, material, x, z, width, depth) => {
      const at = toWorld(lot, x, z);
      const geometry = slab(at.x, at.z, width, depth, lot.rotY);
      const uv = geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * width) / TILE, (uv.getY(i) * depth) / TILE);
      ground.add(layer, material, geometry);
    };
    const key = `${Math.floor(lot.x / CELL)}:${Math.floor(lot.z / CELL)}`;
    const cell = cells.get(key) ?? { solid: new THREE.Group(), detail: new THREE.Group() };
    cells.set(key, cell);
    const layerOf = (parent: THREE.Group): THREE.Group => {
      const layer = new THREE.Group();
      layer.position.set(lot.x, 0, lot.z);
      layer.rotation.y = lot.rotY;
      parent.add(layer);
      return layer;
    };
    const layers = { solid: layerOf(cell.solid), detail: layerOf(cell.detail) };
    placeTurned(city, lot, (local) => {
      const plain = new THREE.Group();
      BUILDERS[lot.kind]({ city: local, layers, plain, look, lot, flat });
      if (plain.children.length > 0) local.scene.add(plain);
    });
  }
  for (const { solid, detail } of cells.values()) {
    for (const [layer, distance] of [[solid, SOLID_DISTANCE], [detail, DETAIL_DISTANCE]] as const) {
      layer.name = 'avenue-lots';
      collapseVertexColored(layer, 0.86, 0.02);
      setViewDistance(layer, distance);
      city.scene.add(layer);
    }
  }
}
