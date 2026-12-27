/** Paints the bicycle lanes: blue surface, white lines and a bicycle with an arrow every few metres. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BIKE_LANES, type BikeLane } from '../bikeLanes';
import { CROSSWALK_DEPTH, CROSSWALKS } from '../crosswalks';
import { onRoad } from '../roadNetwork';
import type { GroundPainter } from './ground';
import type { CityMaterials } from './materials';
import { stretches } from './roads';

const ICON_STEP = 22;
const STROKE = 0.075;
/** Drawn longer than wide, as on real roads, because drivers and riders see it at a flat angle. */
const STRETCH = 1.7;

type Spot = readonly [across: number, ahead: number];

function stroke([ax, ay]: Spot, [bx, by]: Spot): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(Math.hypot(bx - ax, by - ay) + STROKE * 0.6, STROKE)
    .rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, 0);
}

/** Bicycle and arrow lying on the ground, ahead being -Z. */
function createIcon(): THREE.BufferGeometry {
  const wheel = 0.24;
  const [back, front, pedals, saddle, head]: Spot[] = [[-0.34, 0], [0.34, 0], [-0.04, 0], [-0.14, 0.36], [0.22, 0.38]];
  const bicycle = [
    ...[back, front].map(([x, y]) => new THREE.RingGeometry(wheel - STROKE, wheel, 24).translate(x, y, 0)),
    stroke(back, pedals), stroke(back, saddle), stroke(pedals, saddle), stroke(pedals, head), stroke(saddle, head), stroke(head, front),
    stroke([-0.24, 0.4], [-0.06, 0.4]), stroke(head, [0.18, 0.52]), stroke([0.18, 0.52], [0.32, 0.52]),
  ];
  const tip = new THREE.Shape([new THREE.Vector2(-0.24, 1.35), new THREE.Vector2(0.24, 1.35), new THREE.Vector2(0, 1.7)]);
  const icon = mergeGeometries([...bicycle, new THREE.PlaneGeometry(0.12, 0.5).translate(0, 1.1, 0), new THREE.ShapeGeometry(tip)]);
  return icon.scale(1, STRETCH, 1).rotateX(-Math.PI / 2);
}

/** Stretches of a lane between the junctions and the zebra crossings. */
function openStretches({ road, from, to, offset, crossings }: BikeLane): Array<[number, number]> {
  if (!crossings) return [[from, to]];
  const half = CROSSWALK_DEPTH / 2 + 0.4;
  const cuts = CROSSWALKS.filter((crosswalk) => crosswalk.road === road).map(({ s }) => s).sort((a, b) => a - b);
  return stretches(road, offset, (x, z) => !onRoad(x, z, 0.5, road), 1).flatMap(([start, end]) => {
    const inside = cuts.filter((s) => s > start - half && s < end + half);
    return [start, ...inside.map((s) => s + half)]
      .map((begin, i): [number, number] => [Math.max(from, begin), Math.min(to, i < inside.length ? inside[i] - half : end)])
      .filter(([begin, stop]) => stop - begin > 3);
  });
}

export function paintBikeLanes(ground: GroundPainter, materials: CityMaterials): void {
  const icon = createIcon();
  for (const lane of BIKE_LANES) {
    const { road: { path }, side, width, offset } = lane;
    for (const [from, to] of openStretches(lane)) {
      // One layer above the markings and repairs of the road itself
      ground.addRibbon('marking', materials.bikePath, path, from, to, offset, width);
      ground.addRibbon('crosswalk', materials.white, path, from, to, offset - side * (width / 2), 0.2);
      ground.addRibbon('crosswalk', materials.white, path, from, to, offset + side * (width / 2 - 0.08), 0.1);
      for (let s = from + 5; s < to - 5; s += ICON_STEP) {
        const { x, z, dx, dz } = path.beside(s, offset);
        ground.add('crosswalk', materials.white, icon.clone().rotateY(Math.atan2(-side * dx, -side * dz)).translate(x, 0, z));
      }
    }
  }
}
