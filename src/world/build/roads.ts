import * as THREE from 'three';
import { CROSSWALK_DEPTH, CROSSWALKS, isOnCrosswalk } from '../crosswalks';
import { laneOffsets } from '../layout';
import { hasBikeLane } from '../bikeLanes';
import { crossings } from '../path';
import { MAIN_ROADS, onRoad, RIVER, RIVER_WIDTH, ROADS, roundaboutAt, type Road } from '../roadNetwork';
import { underpassOn } from '../underpass';
import { GroundPainter, slab, sweep } from './ground';
import type { CityMaterials } from './materials';
import type { CityContext } from './place';

/** Stretches of a road where `test` holds for the point `offset` metres to its right. */
export function stretches(road: Road, offset: number, test: (x: number, z: number) => boolean, step = 3): Array<[number, number]> {
  const runs: Array<[number, number]> = [];
  let start: number | null = null;
  for (let s = 0; s <= road.path.length; s += step) {
    const { x, z } = road.path.beside(s, offset);
    const holds = test(x, z);
    if (holds && start === null) start = s;
    if ((!holds || s + step > road.path.length) && start !== null) {
      if (s - start > step) runs.push([start, holds ? road.path.length : s - step]);
      start = null;
    }
  }
  return runs;
}

const onOtherMainRoad = (x: number, z: number, road: Road, margin: number): boolean =>
  roundaboutAt(x, z, margin) !== null || MAIN_ROADS.some((other) => other !== road && other.path.project(x, z).distance < other.width / 2 + margin);

interface Median {
  road: Road;
  from: number;
  to: number;
}
/** Where the planted median of a divided road stands; it opens at every junction with a main road. */
export const MEDIANS: readonly Median[] = MAIN_ROADS.filter((road) => road.medianWidth > 0).flatMap(
  (road) =>
    stretches(road, 0, (x, z) => !onOtherMainRoad(x, z, road, 8) && !underpassOn(road, road.path.project(x, z).s, 3))
      .filter(([from, to]) => to - from > 16)
      .map(([from, to]) => ({ road, from: from + 2, to: to - 2 }))
);

/** The median in the pieces that the crossings leave of it. */
export const medianPieces = ({ road, from, to }: Median): Median[] => {
  const half = CROSSWALK_DEPTH / 2 + 0.5;
  const cuts = CROSSWALKS.filter((crosswalk) => crosswalk.road === road && crosswalk.s > from - half && crosswalk.s < to + half).map(({ s }) => s).sort((a, b) => a - b);
  return [from, ...cuts.map((s) => s + half)].map((start, i) => ({ road, from: start, to: i < cuts.length ? cuts[i] - half : to })).filter((piece) => piece.to - piece.from > 2);
};

/** Overlap at both ends, so that no gap shows where one road goes on as another. */
const JOINT = 2;

function paintRoad(ground: GroundPainter, materials: CityMaterials, road: Road): void {
  const { path, width, walk } = road;
  const half = width / 2;
  const end = path.length;
  ground.addRibbon(road.main ? 'avenue' : 'street', materials.asphalt, path, -JOINT, end + JOINT, 0, width, 14, true);
  const isOpen = (x: number, z: number): boolean => !onRoad(x, z, 0, road);
  for (const side of [-1, 1]) {
    ground.addRibbon('sidewalk', materials.sidewalk, path, -JOINT, end + JOINT, side * (half + walk / 2), walk, 5);
    for (const [from, to] of stretches(road, side * (half + 0.15), isOpen)) {
      ground.addRibbon('curb', materials.curb, path, from, to, side * (half + 0.15), 0.3, 4, true);
    }
    if (!road.main) continue;
    for (const [from, to] of stretches(road, side * (half - 0.55), (x, z) => isOpen(x, z) && !hasBikeLane(road, path.project(x, z).s, side))) {
      ground.addRibbon('marking', materials.roadWhite, path, from, to, side * (half - 0.55), 0.18);
    }
  }

  const offsets = laneOffsets(road);
  const dashed = (offset: number, material: THREE.Material): void => {
    for (const [from, to] of stretches(road, offset, (x, z) => (road.main ? !onOtherMainRoad(x, z, road, 5) : isOpen(x, z)))) {
      for (let s = from + 4; s < to - 4; s += 9) {
        // Half a dash on either side of the stripes
        if (isOnCrosswalk(road, s, 2)) continue;
        const { x, z, dx, dz } = path.beside(s, offset);
        ground.add('marking', material, slab(x, z, 3.6, 0.17, Math.atan2(-dz, dx)));
      }
    }
  };
  if (road.medianWidth > 0) {
    for (const side of [-1, 1]) {
      for (let lane = 1; lane < offsets.length; lane++) dashed((side * (offsets[lane - 1] + offsets[lane])) / 2, materials.roadWhite);
    }
  } else if (width >= 9) {
    dashed(0, materials.roadYellow);
  }
}

/** Zebra stripes across one road, `s` metres along it. */
export function paintCrosswalk(ground: GroundPainter, materials: CityMaterials, road: Road, s: number): void {
  for (let across = -road.width / 2 + 1; across <= road.width / 2 - 1; across += 1.15) {
    const { x, z, dx, dz } = road.path.beside(s, across);
    ground.add('crosswalk', materials.roadWhite, slab(x, z, CROSSWALK_DEPTH, 0.56, Math.atan2(-dz, dx)));
  }
}

export function buildRoads(city: CityContext, ground: GroundPainter, materials: CityMaterials): void {
  for (const road of ROADS) paintRoad(ground, materials, road);

  for (const { road, from, to } of MEDIANS.flatMap(medianPieces)) {
    const half = road.medianWidth / 2;
    const curb = new THREE.Mesh(sweep(road.path, from, to, [[-half, 0], [-half, 0.18], [half, 0.18], [half, 0]]), materials.curb);
    const grass = new THREE.Mesh(sweep(road.path, from + 0.2, to - 0.2, [[-half + 0.2, 0.1], [-half + 0.2, 0.22], [half - 0.2, 0.22], [half - 0.2, 0.1]], 6), materials.grass);
    for (const mesh of [curb, grass]) {
      mesh.name = 'road-median';
      mesh.receiveShadow = true;
      city.scene.add(mesh);
    }
  }

  for (const { road, s } of CROSSWALKS) paintCrosswalk(ground, materials, road, s);
}

export interface Bridge {
  road: Road;
  /** Middle of the bridge along the road and along the river. */
  s: number;
  river: number;
  /** Length of deck over the channel, along the road. */
  length: number;
}

/** Every place a road crosses Müftü Deresi. */
export const BRIDGES: readonly Bridge[] = ROADS.flatMap((road) =>
  crossings(road.path, RIVER, 0.1).map(({ sA, sB }) => {
    const one = road.path.at(sA);
    const other = RIVER.at(sB);
    const slant = Math.max(0.35, Math.abs(one.dx * other.dz - one.dz * other.dx));
    return { road, s: sA, river: sB, length: RIVER_WIDTH / slant + 8 };
  })
);
