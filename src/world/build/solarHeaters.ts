/**
 * Solar water heaters ("güneş enerjisi") on the roofs of some of the apartment
 * houses: two collectors facing south, and behind them the insulated hot water
 * tank on a stand above the cold water tank.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOCK_VARIANTS, CITY_BLOCKS, CITY_SHOPS, HOUSE_SEEDS, houseOf, seeded } from '../cityBlocks';
import { toWorld, type Plot } from '../plots';
import { FLOOR, GROUND_FLOOR } from './facades';

const NEAR = 85;
const FAR = 450;
/** Share of the houses that have any. */
const SHARE = 0.62;

type Part = readonly [geometry: THREE.BufferGeometry, color: number];

/** How far a collector leans back. */
const TILT = 0.72;
/** Size of a collector, and where its middle is. */
const COLLECTOR = { width: 1.02, length: 2, y: 0.86, z: 0.62 } as const;

function merged(parts: readonly Part[]): THREE.BufferGeometry {
  const color = new THREE.Color();
  const pieces = parts.map(([geometry, hex]) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const { count } = flat.getAttribute('position');
    color.set(hex);
    flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [color.r, color.g, color.b]).flat(), 3));
    return flat;
  });
  const geometry = mergeGeometries(pieces, false);
  pieces.forEach((piece) => piece.dispose());
  return geometry;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const tank = (r: number, length: number, y: number, z: number, segments: number): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, length, segments).rotateZ(Math.PI / 2).translate(0, y, z);
/** Something lying on a collector; `up` is measured along the slope. */
const onSlope = (w: number, h: number, d: number, x: number, lift: number, up: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(w, h, d).translate(0, lift, -up).rotateX(TILT).translate(x, COLLECTOR.y, COLLECTOR.z);

const GLASS = 0x1f2933;
const FRAME = 0x23282d;
const METAL = 0xd5dbdf;
const PIPE = 0x2b3034;

function detailed(): THREE.BufferGeometry {
  const parts: Part[] = [];
  const { width, length } = COLLECTOR;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + 0.06);
    parts.push([onSlope(width, 0.09, length, x, 0, 0), FRAME], [onSlope(width - 0.1, 0.02, length - 0.1, x, 0.05, 0), GLASS]);
    // Fins of the absorber behind the glass, and the bright strip along the top
    for (const fin of [-0.17, 0.17]) parts.push([onSlope(0.018, 0.012, length - 0.2, x + fin, 0.063, 0), 0x3a4654]);
    parts.push([onSlope(width - 0.12, 0.012, 0.05, x, 0.064, length / 2 - 0.09), METAL]);
    // Legs of the stand
    for (const z of [-0.42, -0.98]) parts.push([box(0.06, 2, 0.06, side * 0.55, 1, z), FRAME]);
    parts.push([box(0.05, 0.05, 0.62, side * 0.55, 1.62, -0.7), FRAME], [box(0.05, 1.35, 0.05, side * 0.95, 0.66, -0.1), FRAME]);
  }
  parts.push([box(1.15, 0.05, 0.05, 0, 1.6, -0.42), FRAME]);
  // Hot water tank above, cold water tank below, both with raised rims
  parts.push([tank(0.41, 1.6, 2.03, -0.7, 14), METAL], [tank(0.3, 1.5, 1.27, -0.7, 12), 0xbfc7cc]);
  for (const x of [-0.66, 0.66]) parts.push([tank(0.424, 0.05, 2.03, -0.7, 14).translate(x, 0, 0), 0xaeb7bd]);
  // Pipes: up from the collectors and down the side
  parts.push([onSlope(0.05, 0.05, length + 0.1, 0, 0.02, 0), PIPE], [box(0.05, 0.4, 0.05, 0, 1.45, -0.36), PIPE]);
  parts.push([box(0.045, 1.5, 0.045, 1.0, 1.35, -0.7), PIPE], [box(0.24, 0.045, 0.045, 0.9, 2.1, -0.7), PIPE], [box(0.045, 0.045, 0.9, 1.0, 0.6, -0.3), PIPE]);
  parts.push([box(0.07, 0.07, 0.07, 1.0, 1.5, -0.65), 0xc22a22]);
  return merged(parts);
}

function simple(): THREE.BufferGeometry {
  const { width, length } = COLLECTOR;
  return merged([
    [new THREE.PlaneGeometry(width * 2 + 0.1, length).rotateX(-Math.PI / 2).rotateX(TILT).translate(0, COLLECTOR.y + 0.05, COLLECTOR.z), GLASS],
    // From this far a slab with a sloping front passes for a cylinder
    [new THREE.BoxGeometry(1.6, 0.62, 0.62).rotateX(Math.PI / 4).translate(0, 2.03, -0.7), METAL],
    [new THREE.PlaneGeometry(1.5, 0.6).translate(0, 1.27, -0.42), 0xaab2b7],
  ]);
}

export interface SolarHeater {
  x: number;
  y: number;
  z: number;
}

/** The stair tower of a house, see `roofParts` in blocks.ts, with room to walk around it. */
const TOWER = { x: -0.18, z: -0.12, halfWidth: 2.3 + 1.7, halfDepth: 2 + 1.7 } as const;
/** From the middle of a heater, turned any way, to the parapet. */
const EDGE = 1.95;
/** The dishes stand along the front, at this share of the depth. */
const DISHES = 0.44;

/** Free places for the heaters on a roof, in rows. */
function roofSpots({ width, depth }: Plot): Array<{ x: number; z: number }> {
  const reachX = width / 2 - EDGE;
  const spots: Array<{ x: number; z: number }> = [];
  for (let x = reachX; x > -reachX; x -= 3.4) {
    for (const z of [depth * DISHES - EDGE - 0.2, EDGE - depth / 2]) {
      if (Math.abs(x - TOWER.x * width) > TOWER.halfWidth || Math.abs(z - TOWER.z * depth) > TOWER.halfDepth) spots.push({ x, z });
    }
  }
  return spots;
}

export const SOLAR_HEATERS: readonly SolarHeater[] = [
  ...CITY_BLOCKS.filter(({ canopy }) => !canopy).map((block) => ({ plot: block, floors: BLOCK_VARIANTS[block.variant].floors, seed: block.seed })),
  ...CITY_SHOPS.map((shop, k) => ({ plot: houseOf(shop), floors: shop.spec.floors, seed: HOUSE_SEEDS + k })),
].flatMap(({ plot, floors, seed: i }) => {
  if (!plot || seeded(i * 1.37 + 0.21) > SHARE) return [];
  const spots = roofSpots(plot);
  const count = Math.min(spots.length, 2 + Math.floor(seeded(i * 2.11 + 0.63) * 3));
  const y = GROUND_FLOOR + (floors - 1) * FLOOR;
  return spots.slice(0, count).map(({ x, z }) => ({ ...toWorld(plot, x, z), y }));
});

/** All heaters, drawn together. Returns the function that swaps far and near versions. */
export function buildSolarHeaters(scene: THREE.Object3D): (camera: THREE.Vector3) => void {
  const near = detailed();
  const far = simple();
  const batch = new THREE.BatchedMesh(
    SOLAR_HEATERS.length, near.getAttribute('position').count + far.getAttribute('position').count, 0,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.2 })
  );
  batch.name = 'solar-water-heaters';
  batch.receiveShadow = true;
  batch.sortObjects = false;
  const [nearId, farId] = [batch.addGeometry(near), batch.addGeometry(far)];
  const matrix = new THREE.Matrix4();
  const isNear = SOLAR_HEATERS.map(({ x, y, z }, i) => {
    batch.addInstance(farId);
    // They face south, however the house is turned
    batch.setMatrixAt(i, matrix.makeTranslation(x, y, z));
    return false;
  });
  scene.add(batch);

  const last = new THREE.Vector3(Infinity, 0, 0);
  return (camera) => {
    if (last.distanceToSquared(camera) < 225) return;
    last.copy(camera);
    SOLAR_HEATERS.forEach(({ x, y, z }, i) => {
      const distance = Math.hypot(x - camera.x, y - camera.y, z - camera.z);
      batch.setVisibleAt(i, distance < FAR);
      const wanted = distance < NEAR;
      if (wanted === isNear[i]) return;
      isNear[i] = wanted;
      batch.setGeometryIdAt(i, wanted ? nearId : farId);
    });
  };
}
