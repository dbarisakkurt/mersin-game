/** Every car left at a kerb or in a car park: where it stands, and what it looks like. */
import * as THREE from 'three';
import { models } from '../data/city';
import type { ParkedCarData } from '../data/city/types';
import type { BoxCollider } from '../types';
import { seeded } from './cityBlocks';
import { addInstancedModelPlacements, placementCollider, type ModelPlacement } from './instancing';
import type { StreetCarBody } from './items/carShapes';
import { buildStreetCar } from './items/streetCar';
import { resolvePlacement, type Position } from './layout';
import { blocksWalkway, kerbSpots, pavementParking } from './streetParking';

export const PARKED_CAR_LABEL = 'park etmiş araba';

const total = models.parkedCars.reduce((sum, { share }) => sum + share, 0);

/** Always the same car on the same spot. */
function pickCar(seed: number): ParkedCarData {
  let left = seeded(seed) * total;
  return models.parkedCars.find(({ share }) => (left -= share) < 0) ?? models.parkedCars[0];
}

/** Number plate of the car on this spot. */
function plateOf(spot: number): string {
  const letter = (seed: number): string => 'ABCDEFGHKLMNPRSTUVYZ'[Math.floor(seeded(seed) * 20)];
  return `33 ${letter(spot + 0.7)}${letter(spot + 5.3)} ${100 + Math.floor(seeded(spot * 2.3) * 900)}`;
}

/** `number` decides the look of the car. */
export function parkedCarSpots(): Array<Position & { number: number }> {
  const rows = models.parkedRows.flatMap((row) => {
    const { x, z, rotY } = resolvePlacement(row);
    return Array.from({ length: row.count }, (_, i): Position => ({
      x: x + i * row.gap * Math.cos(rotY), z: z - i * row.gap * Math.sin(rotY), rotY: rotY + ((i % 3) - 1) * 0.04 + (i % 4 === 2 ? Math.PI : 0),
    }));
  });
  return [...rows, ...kerbSpots(), ...pavementParking()].map((spot, number) => ({ ...spot, number })).filter((spot) => !blocksWalkway(spot));
}

/** Adds the cars and returns their instanced meshes. */
export function buildParkedCars(scene: THREE.Scene, colliders: BoxCollider[]): THREE.Object3D[] {
  const byBody = new Map<StreetCarBody, Array<ModelPlacement & { tint: string; plate: string }>>();
  parkedCarSpots().forEach(({ x, z, rotY, number }) => {
    const { body, paint } = pickCar(number * 1.7 + 0.31);
    byBody.set(body, [...(byBody.get(body) ?? []), { x, y: 0.02, z, scale: 1, rotY, tint: paint, plate: plateOf(number) }]);
  });
  const before = scene.children.length;
  for (const [body, placements] of byBody) {
    const car = buildStreetCar(body);
    const bounds = new THREE.Box3().setFromObject(car);
    for (const placement of placements) {
      const { tint, plate } = placement;
      colliders.push({ ...placementCollider(bounds, placement, PARKED_CAR_LABEL), parked: { data: { body, paint: tint, plate }, turn: 0 } });
    }
    addInstancedModelPlacements(scene, car, placements);
  }
  return scene.children.slice(before);
}
