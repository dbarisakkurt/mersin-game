/** Builds the footbridges over the boulevards, with stairs on both pavements and lettering for the drivers. */
import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createTextTexture, partBox, partCylinder, partPanel } from '../items/common';
import { DECK_HALF_WIDTH, DECK_HEIGHT, FLIGHT, OVERPASSES, STAIR_WIDTH, STEP_RUN, STEPS, UPPER_LEVEL, type Overpass } from '../overpass';
import type { CityMaterials } from './materials';
import { createSignedBannerTexture } from './signedBanner';
import { placeTurned, type CityContext } from './place';

const SLAB = 0.45;
const RAIL = 1.1;
const RAIL_THICK = 0.08;
const BANNER = { height: 1.9, y: DECK_HEIGHT + 0.2 } as const;
/** A banner with a signature is taller, and grows upwards to keep the clearance below it. */
const SIGNED_BANNER = { height: 2.7, y: BANNER.y + 0.4 } as const;
const RED = '#c8102e';

function buildOverpass({ scene, colliders }: CityContext, materials: CityMaterials, { text, by, inner, outer }: Overpass): void {
  const group = new THREE.Group();
  group.name = 'pedestrian-overpass';
  scene.add(group);
  const { concrete, rail, darkMetal } = materials;
  const solid = (fromX: number, toX: number, fromZ: number, toZ: number, limits: Pick<BoxCollider, 'minY' | 'maxY'> = {}): void => {
    colliders.push({
      minX: Math.min(fromX, toX), maxX: Math.max(fromX, toX), minZ: Math.min(fromZ, toZ), maxZ: Math.max(fromZ, toZ), label: 'pedestrian overpass', ...limits,
    });
  };
  const above = { minY: UPPER_LEVEL };
  const half = RAIL_THICK / 2;

  partBox(group, DECK_HALF_WIDTH * 2 + 0.2, SLAB, outer * 2, concrete, 0, DECK_HEIGHT - SLAB / 2, 0);
  // Pillar in the median
  partCylinder(group, 0.42, 0.42, DECK_HEIGHT - SLAB, concrete, 0, (DECK_HEIGHT - SLAB) / 2, 0, 16);
  solid(-0.42, 0.42, -0.42, 0.42, { maxY: UPPER_LEVEL });

  /** Railing across the road from one z to the other. */
  const railing = (x: number, from: number, to: number): void => {
    const [length, middle] = [to - from, (from + to) / 2];
    for (const y of [RAIL, RAIL * 0.55]) partBox(group, RAIL_THICK, RAIL_THICK, length, rail, x, DECK_HEIGHT + y, middle);
    const posts = Math.ceil(length / 2);
    for (let i = 0; i <= posts; i++) partBox(group, RAIL_THICK, RAIL, RAIL_THICK, rail, x, DECK_HEIGHT + RAIL / 2, from + (length * i) / posts);
    solid(x - half, x + half, from, to, above);
  };
  // Each railing leaves the top of one flight of stairs open
  railing(DECK_HALF_WIDTH, -outer, inner);
  railing(-DECK_HALF_WIDTH, -inner, outer);

  for (const side of [1, -1]) {
    const middle = side * (inner + STAIR_WIDTH / 2);
    // Wall that carries the landing
    partBox(group, DECK_HALF_WIDTH * 2 - 0.6, DECK_HEIGHT - SLAB, STAIR_WIDTH - 0.6, concrete, 0, (DECK_HEIGHT - SLAB) / 2, middle);
    solid(-DECK_HALF_WIDTH, DECK_HALF_WIDTH, side * inner, side * outer, { maxY: UPPER_LEVEL });
    partBox(group, DECK_HALF_WIDTH * 2, RAIL, RAIL_THICK, rail, 0, DECK_HEIGHT + RAIL / 2, side * outer);
    solid(-DECK_HALF_WIDTH, DECK_HALF_WIDTH, side * outer - half, side * outer + half, above);

    const rise = DECK_HEIGHT / STEPS;
    for (let i = 0; i < STEPS; i++) {
      const top = DECK_HEIGHT - rise * i;
      const thick = Math.min(top, 0.5);
      partBox(group, STEP_RUN, thick, STAIR_WIDTH, concrete, side * (DECK_HALF_WIDTH + STEP_RUN * (i + 0.5)), top - thick / 2, middle);
    }
    const slope = Math.hypot(FLIGHT, DECK_HEIGHT);
    const tilt = -side * Math.atan2(DECK_HEIGHT, FLIGHT);
    for (const z of [side * inner, side * outer]) {
      for (const y of [RAIL, RAIL * 0.55]) {
        partBox(group, slope, RAIL_THICK, RAIL_THICK, rail, side * (DECK_HALF_WIDTH + FLIGHT / 2), DECK_HEIGHT / 2 + y, z).rotation.z = tilt;
      }
      for (let i = 0; i <= 6; i++) {
        partBox(group, RAIL_THICK, RAIL, RAIL_THICK, darkMetal, side * (DECK_HALF_WIDTH + (FLIGHT * i) / 6), DECK_HEIGHT * (1 - i / 6) + RAIL / 2, z);
      }
      solid(side * DECK_HALF_WIDTH, side * (DECK_HALF_WIDTH + FLIGHT), z - half, z + half);
    }
  }

  // Seen by the drivers of both directions
  const width = inner * 2 - 2;
  const pixels = 72;
  const banner = by ? SIGNED_BANNER : BANNER;
  const [pixelWidth, pixelHeight] = [Math.round(width * pixels), Math.round(banner.height * pixels)];
  const lettering = new THREE.MeshStandardMaterial({
    map: by ? createSignedBannerTexture(text, by, RED, pixelWidth, pixelHeight) : createTextTexture([{ text, size: 128 }], RED, undefined, pixelWidth, pixelHeight),
    roughness: 0.5,
  });
  const backing = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.5 });
  for (const side of [1, -1]) {
    const x = side * (DECK_HALF_WIDTH + 0.17);
    partBox(group, 0.08, banner.height + 0.1, width + 0.1, backing, x, banner.y, 0);
    partPanel(group, width, banner.height, lettering, x + side * 0.06, banner.y, 0, (side * Math.PI) / 2).name = 'overpass-text';
  }
}

export function buildOverpasses(city: CityContext, materials: CityMaterials): void {
  for (const overpass of OVERPASSES) placeTurned(city, overpass, (local) => buildOverpass(local, materials, overpass));
}
