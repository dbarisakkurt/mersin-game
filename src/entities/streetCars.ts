/**
 * Every vehicle the player can take: those in the traffic, those parked in the
 * city, and those left somewhere by the player. Parked cars are part of the
 * city until somebody takes them or drives into them; from then on they are
 * objects of their own that can be pushed around.
 */
import * as THREE from 'three';
import type { BoxCollider, MovingBody, WorldBounds } from '../types';
import { spinFrom } from '../systems/carPhysics';
import { resolveCircleCollisions } from '../systems/collision';
import { slide, standing, type DriveState } from '../systems/driving';
import { toLocal } from '../world/plots';
import { removeParked } from '../world/removeParked';
import { onRoad } from '../world/roadNetwork';
import type { CarEntity } from './car';
import { dentDepth, dentVehicle } from './damage';
import { buildDrivenVehicle, type DrivenVehicle } from './drivenVehicle';
import type { Figure } from './people/crowd';
import { createLook, type Look } from './people/look';
import { poseFor } from './people/pose';
import type { TrafficSystem } from './traffic';
import { massOf } from './vehicleSpecs';

interface Point {
  x: number;
  y: number;
  z: number;
}

interface LeftCar {
  vehicle: DrivenVehicle;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  damage: number;
  state: DriveState;
  /** Whether the player has driven it before. */
  own: boolean;
  collider: BoxCollider;
}

/** Someone who was pulled out of a car and runs away. */
interface Runner {
  x: number;
  y: number;
  z: number;
  yaw: number;
  look: Look;
  time: number;
}

export interface CarChoice {
  action: 'enter' | 'steal';
  /** Metres to its bodywork. */
  distance: number;
  /** Takes it and hands it to `car`; what the player drove before stays where it is. */
  take: () => { driver: Point | null; alarm: boolean };
}

/** How close one has to be to a door, in metres from the bodywork. */
const REACH = 1.7;
/** Drivers who are faster than this get away. */
const CATCH_SPEED = 4.5;
/** Softer pushes, in m/s, do not move a car with the handbrake on. */
const HANDBRAKE_HOLDS = 0.9;
/** More cars than this are not left standing around; the furthest one is towed away. */
const MOST = 14;
const TOW_DISTANCE = 220;
const RUN_SPEED = 4.6;
const RUN_SECONDS = 12;

/** From a point to the edge of a turned box, in metres. */
export function distanceToBox(box: BoxCollider, x: number, z: number): number {
  const local = toLocal({ x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2, rotY: box.rotY ?? 0 }, x, z);
  return Math.hypot(Math.max(0, Math.abs(local.x) - (box.maxX - box.minX) / 2), Math.max(0, Math.abs(local.z) - (box.maxZ - box.minZ) / 2));
}

export class StreetCars {
  private readonly left: LeftCar[] = [];
  private readonly runners: Runner[] = [];
  /** Brings the parked cars back that were taken. */
  private readonly restore: Array<() => void> = [];
  private taken = 0;

  constructor(
    private readonly scene: THREE.Scene, private readonly car: CarEntity, private readonly traffic: TrafficSystem,
    private readonly wallsNear: (x: number, z: number) => BoxCollider[], private readonly bounds: WorldBounds
  ) {}

  /** Cars standing around that are not part of the city, for tests and for the traffic. */
  public get standing(): ReadonlyArray<Point & { plate: string; own: boolean }> {
    return this.left.map(({ x, y, z, own, vehicle }) => ({ x, y, z, own, plate: vehicle.data.plate }));
  }

  /** What a car could bump into: with bodies, so that parked cars can be shoved. */
  public getColliders(near: readonly BoxCollider[]): BoxCollider[] {
    for (const box of near) if (box.parked && !box.body) box.body = this.parkedBody(box);
    return [...near, ...this.left.map(({ collider }) => collider)];
  }

  /** The vehicle that E opens for someone standing here. */
  public choose(player: Point): CarChoice | null {
    const { car } = this;
    const choices: CarChoice[] = [];
    const offer = (action: CarChoice['action'], box: BoxCollider, take: CarChoice['take'], reach = REACH): void => {
      const { minY = -Infinity, maxY = Infinity } = box;
      const distance = distanceToBox(box, player.x, player.z);
      if (distance < reach && player.y >= minY && player.y <= maxY) choices.push({ action, distance, take });
    };
    offer('enter', car.getCollider(), () => ({ driver: null, alarm: false }), REACH + 0.8);
    for (const other of this.left) offer(other.own ? 'enter' : 'steal', other.collider, () => this.takeLeft(other));
    for (const box of this.wallsNear(player.x, player.z)) if (box.parked) offer('steal', box, () => this.takeParked(box));
    this.traffic.getColliders().forEach((box, index) => {
      if (this.traffic.positions[index].speed < CATCH_SPEED) offer('steal', box, () => this.takeFromTraffic(index, player));
    });
    return choices.reduce<CarChoice | null>((best, choice) => (!best || choice.distance < best.distance ? choice : best), null);
  }

  /** The car that was driven until now stays behind as it is. */
  private drive(vehicle: DrivenVehicle, x: number, y: number, z: number, yaw: number, damage = 0): void {
    const { position, yaw: heading, damage: dents } = this.car;
    const before = { ...position.clone(), yaw: heading, damage: dents };
    const old = this.car.swap(vehicle, x, y, z, yaw, damage);
    if (old.headLightMat) old.headLightMat.emissiveIntensity = 0.4;
    this.leave(old, { x: before.x, y: before.y, z: before.z }, before.yaw, true, before.damage);
  }

  private leave(vehicle: DrivenVehicle, { x, y, z }: Point, yaw: number, own: boolean, damage = 0): LeftCar {
    const group = new THREE.Group();
    group.name = 'left-car';
    group.add(vehicle.root);
    group.position.set(x, y, z);
    group.rotation.y = yaw;
    this.scene.add(group);
    const left: LeftCar = { vehicle, group, x, y, z, yaw, damage, own, state: standing(), collider: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 } };
    left.collider.body = { mass: vehicle.mass, vx: 0, vz: 0, push: (vx, vz, at) => this.shove(left, vx, vz, at) };
    this.place(left);
    this.left.push(left);
    if (this.left.length > MOST) {
      const from = this.car.position;
      this.tow(this.left.reduce((a, b) => (Math.hypot(b.x - from.x, b.z - from.z) > Math.hypot(a.x - from.x, a.z - from.z) ? b : a)));
    }
    return left;
  }

  private place({ x, y, z, yaw, vehicle: { halfWidth, halfLength }, collider, group, state }: LeftCar): void {
    Object.assign(collider, {
      minX: x - halfWidth, maxX: x + halfWidth, minZ: z - halfLength, maxZ: z + halfLength, rotY: yaw, minY: y - 1, maxY: y + 2.5, label: 'left car',
    });
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    if (collider.body) {
      collider.body.vx = sin * state.speed + cos * state.lateral;
      collider.body.vz = cos * state.speed - sin * state.lateral;
    }
    group.position.set(x, y, z);
    group.rotation.y = yaw;
  }

  private tow(left: LeftCar): void {
    this.left.splice(this.left.indexOf(left), 1);
    left.group.removeFromParent();
  }

  private takeLeft(left: LeftCar): ReturnType<CarChoice['take']> {
    this.tow(left);
    this.drive(left.vehicle, left.x, left.y, left.z, left.yaw, left.damage);
    return { driver: null, alarm: !left.own };
  }

  /** Takes a parked car out of the city. */
  private release(box: BoxCollider): { vehicle: DrivenVehicle; at: Point; yaw: number } | null {
    const { parked, minY, maxY, body } = box;
    if (!parked) return null;
    const show = removeParked(this.scene, box);
    // Nobody is this low, so nobody touches it
    Object.assign(box, { parked: undefined, body: undefined, minY: Infinity, maxY: -Infinity });
    this.restore.push(() => {
      Object.assign(box, { parked, body, minY, maxY });
      show();
    });
    return {
      vehicle: buildDrivenVehicle(parked.data), at: { x: (box.minX + box.maxX) / 2, y: 0, z: (box.minZ + box.maxZ) / 2 }, yaw: (box.rotY ?? 0) + parked.turn,
    };
  }

  /** Takes away the parked cars where a car of a saved game is about to stand, which may be one of them. */
  public clearSpot(x: number, z: number, radius: number): void {
    for (const box of this.wallsNear(x, z)) if (box.parked && distanceToBox(box, x, z) < radius) this.release(box);
  }

  private takeParked(box: BoxCollider): ReturnType<CarChoice['take']> {
    const released = this.release(box);
    if (released) this.drive(released.vehicle, released.at.x, released.at.y, released.at.z, released.yaw);
    return { driver: null, alarm: true };
  }

  private takeFromTraffic(index: number, player: Point): ReturnType<CarChoice['take']> {
    const { data, x, y, z, yaw } = this.traffic.take(index, player);
    const vehicle = buildDrivenVehicle(data);
    this.drive(vehicle, x, y, z, yaw);
    // The driver gets out on the left and runs
    const side = vehicle.halfWidth + 0.7;
    const at = { x: x + Math.cos(yaw) * side, y, z: z - Math.sin(yaw) * side };
    this.taken++;
    this.runners.push({ ...at, yaw: yaw + Math.PI * 0.72, look: createLook(this.taken % 3 === 0 ? 'woman' : 'man', index * 13 + this.taken), time: 0 });
    return { driver: at, alarm: false };
  }

  /** A parked car gives way to a hard enough push. */
  private parkedBody(box: BoxCollider): MovingBody {
    const mass = massOf(Math.max(box.maxX - box.minX, box.maxZ - box.minZ) / 2);
    const body: MovingBody = {
      mass, vx: 0, vz: 0,
      push: (vx, vz, at) => {
        if (Math.hypot(vx, vz) < HANDBRAKE_HOLDS) {
          // It stays where it is; undoes what the crash is about to add
          body.vx -= vx;
          body.vz -= vz;
          return;
        }
        const released = this.release(box);
        if (released) this.shove(this.leave(released.vehicle, released.at, released.yaw, false), vx, vz, at);
      },
    };
    return body;
  }

  private shove(left: LeftCar, vx: number, vz: number, at?: { x: number; z: number }): void {
    const blow = Math.hypot(vx, vz);
    const { state, yaw, vehicle: { halfLength, bodyPivot } } = left;
    if (blow < HANDBRAKE_HOLDS && Math.hypot(state.speed, state.lateral) < 0.1) return;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    state.speed += vx * sin + vz * cos;
    state.lateral += vx * cos - vz * sin;
    left.damage += blow / 20;
    if (!at) return;
    state.yawRate = Math.max(-4, Math.min(4, state.yawRate + spinFrom(left, vx, vz, at, 1.9 * (halfLength / 2.28) ** 2)));
    const local = toLocal({ x: left.x, z: left.z, rotY: yaw }, at.x, at.z);
    dentVehicle(bodyPivot, { x: local.x, y: 0.62, z: local.z, pushX: (vx * cos - vz * sin) / blow, pushZ: (vx * sin + vz * cos) / blow, depth: dentDepth(blow * 1.6) });
  }

  public update(dt: number, groundHeightAt: (x: number, z: number, y?: number) => number): void {
    for (const left of [...this.left]) {
      const { state, vehicle: { halfWidth, halfLength } } = left;
      if (state.speed !== 0 || state.lateral !== 0 || state.yawRate !== 0) {
        const [sin, cos] = [Math.sin(left.yaw), Math.cos(left.yaw)];
        let x = left.x + (sin * state.speed + cos * state.lateral) * dt;
        let z = left.z + (cos * state.speed - sin * state.lateral) * dt;
        const walls = this.wallsNear(x, z).filter(({ minY = -Infinity, maxY = Infinity }) => left.y >= minY && left.y <= maxY);
        const arm = halfLength - halfWidth;
        let stopped = false;
        for (const end of [arm, -arm]) {
          const hit = resolveCircleCollisions(x + sin * end, z + cos * end, halfWidth, walls, this.bounds);
          x = hit.x - sin * end;
          z = hit.z - cos * end;
          stopped ||= hit.hit;
        }
        left.yaw += state.yawRate * dt;
        slide(state, dt);
        if (stopped) for (const key of ['speed', 'lateral', 'yawRate'] as const) state[key] *= 0.4;
        Object.assign(left, { x, z, y: groundHeightAt(x, z, left.y) });
        this.place(left);
      }
      const { x, z } = this.car.position;
      if (Math.hypot(left.x - x, left.z - z) > TOW_DISTANCE && onRoad(left.x, left.z)) this.tow(left);
    }
    for (const runner of [...this.runners]) {
      runner.time += dt;
      if (runner.time > RUN_SECONDS) {
        this.runners.splice(this.runners.indexOf(runner), 1);
        continue;
      }
      const walls = this.wallsNear(runner.x, runner.z);
      const next = resolveCircleCollisions(runner.x + Math.sin(runner.yaw) * RUN_SPEED * dt, runner.z + Math.cos(runner.yaw) * RUN_SPEED * dt, 0.4, walls, this.bounds);
      // Along a wall instead of against it
      if (next.hit) runner.yaw += dt * 5;
      Object.assign(runner, { x: next.x, z: next.z, y: groundHeightAt(next.x, next.z, runner.y) });
    }
  }

  /** Drivers without a car, running away. */
  public people(time: number): Figure[] {
    return this.runners.map(({ x, y, z, yaw, look, time: running }) => ({ x, y, z, yaw, look, pose: poseFor('jog', running * 11, time) }));
  }

  /** Everything back where it was at the start. */
  public reset(): void {
    for (const left of [...this.left]) this.tow(left);
    this.runners.length = 0;
    for (const show of this.restore.splice(0).reverse()) show();
  }
}
