import * as THREE from 'three';
import { population } from '../data/city';
import type { CyclistData } from '../data/city/types';
import { buildBicycle } from '../world/items/bikeRack';
import { collapseByMaterial, partBox, partCylinder, partSphere } from '../world/items/common';
import { CORNICHE, CORNICHE_STRIPS } from '../world/layout';
import { COAST } from '../world/roadNetwork';

/** Keep right: eastbound riders use the seaward half of the path. */
const LANE_OFFSET = 0.75;
/** Riders further away than this start again closer to the player. */
const KEEP = 260;
const STRETCHES = [[CORNICHE.start + 8, CORNICHE.marina[0] - 8], [CORNICHE.marina[1] + 8, CORNICHE.end - 8]] as const;
const WHEEL_RADIUS = 0.36;
const CRANK_Y = 0.4;
const PEDAL_RADIUS = 0.15;
const HIP = new THREE.Vector2(-0.22, 1.06);
const THIGH = 0.46;
const SHIN = 0.46;

const skinMat = new THREE.MeshStandardMaterial({ color: 0xdcb08a, roughness: 0.65 });
const trouserMat = new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.84 });
const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe5e0d8, roughness: 0.6 });
const hairMat = new THREE.MeshStandardMaterial({ color: 0x2b1e16, roughness: 0.9 });

interface Leg {
  thigh: THREE.Group;
  shin: THREE.Group;
  phase: number;
}

interface Cyclist {
  group: THREE.Group;
  wheels: THREE.Group[];
  legs: Leg[];
  data: CyclistData;
  /** Metres along the shore, and to the right of the middle of the path. */
  s: number;
  lane: number;
  stretch: readonly [from: number, to: number];
  x: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  distance: number;
}

/** A limb hanging from its own origin along -Y. */
function buildLimb(length: number, radius: number): THREE.Group {
  const limb = new THREE.Group();
  partCylinder(limb, radius, radius * 0.8, length, trouserMat, 0, -length / 2, 0, 8);
  return limb;
}

function buildRider(top: string): { group: THREE.Group; legs: Leg[] } {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({ color: top, roughness: 0.78 });
  partBox(body, 0.24, 0.16, 0.28, trouserMat, -0.24, 1.09, 0);
  const torso = partCylinder(body, 0.17, 0.14, 0.58, topMat, -0.09, 1.36, 0, 10);
  torso.rotation.z = -0.5;
  partSphere(body, 0.13, skinMat, 0.13, 1.78, 0, 10, 8);
  const hair = partSphere(body, 0.14, hairMat, 0.1, 1.815, 0, 10, 6);
  hair.scale.set(1, 0.85, 0.98);
  for (const side of [-1, 1]) {
    // Shoulder (0.06, 1.55) down to the handlebar grip (0.29, 1.02)
    const arm = partCylinder(body, 0.045, 0.035, 0.58, topMat, 0.175, 1.285, side * 0.22, 7);
    arm.rotation.z = Math.atan2(0.23, 0.53);
    partSphere(body, 0.045, skinMat, 0.29, 1.02, side * 0.22, 6, 5);
  }
  collapseByMaterial(body);
  group.add(body);

  const legs = [-1, 1].map((side): Leg => {
    const thigh = buildLimb(THIGH, 0.075);
    const shin = buildLimb(SHIN, 0.055);
    partBox(shin, 0.24, 0.07, 0.09, shoeMat, 0.05, -SHIN, 0, false);
    thigh.position.set(HIP.x, HIP.y, side * 0.11);
    shin.position.z = side * 0.11;
    group.add(thigh, shin);
    return { thigh, shin, phase: side > 0 ? 0 : Math.PI };
  });
  return { group, legs };
}

/** Place both leg segments so the foot follows its pedal. */
function poseLeg({ thigh, shin, phase }: Leg, crank: number): void {
  const footX = Math.cos(crank + phase) * PEDAL_RADIUS;
  const footY = CRANK_Y + Math.sin(crank + phase) * PEDAL_RADIUS;
  const dx = footX - HIP.x;
  const dy = footY - HIP.y;
  const reach = Math.min(Math.hypot(dx, dy), THIGH + SHIN - 0.001);
  // Angle from straight down; the knee bends forwards
  const direction = Math.atan2(dx, -dy);
  const bend = Math.acos((THIGH * THIGH + reach * reach - SHIN * SHIN) / (2 * THIGH * reach));
  const thighAngle = direction + bend;
  thigh.rotation.z = thighAngle;
  const kneeX = HIP.x + Math.sin(thighAngle) * THIGH;
  const kneeY = HIP.y - Math.cos(thighAngle) * THIGH;
  shin.position.x = kneeX;
  shin.position.y = kneeY;
  shin.rotation.z = Math.atan2(footX - kneeX, kneeY - footY);
}

/** People riding up and down the blue corniche bike path. */
export class CyclistSystem {
  private readonly cyclists: Cyclist[];

  constructor(scene: THREE.Scene, focus: { x: number; z: number }) {
    this.cyclists = population.cyclists.map((data, i) => {
      const { group, wheels } = buildBicycle(new THREE.Color(data.bike).getHex());
      const rider = buildRider(data.top);
      group.add(rider.group);
      group.name = 'cyclist';
      scene.add(group);
      const dir = i % 2 === 0 ? 1 : -1;
      return {
        group, wheels, legs: rider.legs, data, s: 0, lane: dir * LANE_OFFSET, stretch: STRETCHES[1], x: Infinity, z: Infinity, dir,
        speed: data.speed, distance: i * 7,
      };
    });
    for (const cyclist of this.cyclists) this.respawn(cyclist, focus, 10);
  }

  /** `obstacle` is the player or their car; null when there is none. */
  public update(dt: number, obstacle: { x: number; z: number } | null): void {
    for (const c of this.cyclists) {
      let target = c.data.speed;
      if (obstacle) {
        if (Math.hypot(obstacle.x - c.x, obstacle.z - c.z) > KEEP) this.respawn(c, obstacle, 90);
        const near = COAST.project(obstacle.x, obstacle.z);
        const ahead = (near.s - c.s) * c.dir;
        if (ahead > -0.5 && ahead < 7 && Math.abs(near.offset + CORNICHE_STRIPS.bikePath.offset - c.lane) < 1.3) {
          target = ahead < 2.6 ? 0 : Math.min(target, (ahead - 2.4) * 1.2);
        }
      }
      for (const other of this.cyclists) {
        if (other === c || other.dir !== c.dir) continue;
        const ahead = (other.s - c.s) * c.dir;
        if (ahead > 0 && ahead < 4) target = Math.min(target, other.speed * 0.9);
      }
      c.speed += (target - c.speed) * Math.min(1, dt * (target < c.speed ? 6 : 1.5));
      c.s += c.dir * c.speed * dt;
      c.distance += c.speed * dt;
      // Turn round at the ends and drift over to the other lane
      if (c.s > c.stretch[1]) c.dir = -1;
      else if (c.s < c.stretch[0]) c.dir = 1;
      c.lane += (c.dir * LANE_OFFSET - c.lane) * Math.min(1, dt * 2);
      this.place(c);
    }
  }

  private place(c: Cyclist): void {
    const { x, z, dx, dz } = COAST.beside(c.s, c.lane - CORNICHE_STRIPS.bikePath.offset);
    c.x = x;
    c.z = z;
    c.group.position.set(x, 0, z);
    c.group.rotation.y = Math.atan2(-dz * c.dir, dx * c.dir);
    for (const wheel of c.wheels) wheel.rotation.z = -c.distance / WHEEL_RADIUS;
    for (const leg of c.legs) poseLeg(leg, -c.distance / (WHEEL_RADIUS * 2.2));
  }

  /** Start again on the path near `focus`; away from the sea the riders stay where they are. */
  private respawn(c: Cyclist, focus: { x: number; z: number }, nearest: number): void {
    const middle = COAST.project(focus.x, focus.z);
    for (let attempt = 0; attempt < 10 && middle.distance < KEEP; attempt++) {
      const s = middle.s + (Math.random() * 2 - 1) * KEEP;
      const stretch = STRETCHES.find(([from, to]) => s > from && s < to);
      if (!stretch) continue;
      const { x, z } = COAST.at(s);
      const away = Math.hypot(x - focus.x, z - focus.z);
      if (away < nearest || away > KEEP - 40) continue;
      c.s = s;
      c.stretch = stretch;
      this.place(c);
      return;
    }
  }
}
