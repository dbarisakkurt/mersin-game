import * as THREE from 'three';
import { population } from '../data/city';
import type { TrafficCarData } from '../data/city/types';
import type { BoxCollider } from '../types';
import { BINS, type KerbStation } from '../world/build/kerb';
import { leadsOn, nextExit, routeOn, turnsAt, type Direction, type Exit, type Route, type Turn } from '../world/junctions';
import type { Path } from '../world/path';
import { sweepBetween, type Roundabout } from '../world/roundabout';
import { laneHeight, underpassOn } from '../world/underpass';
import { laneOffsets, signalColorForAxis, signalReach, TRAFFIC_SIGNALS, type SignalAxis } from '../world/layout';
import { MAIN_ROADS, onRoad, ROADS, roundaboutAt, type Road } from '../world/roadNetwork';
import { spinFrom } from '../systems/carPhysics';
import { dentDepth, dentVehicle, repairVehicle } from './damage';
import type { Figure } from './people/crowd';
import { createLook } from './people/look';
import { poseFor } from './people/pose';
import { buildVehicleBody, type VehicleBody } from './trafficVehicles';
import { massOf } from './vehicleSpecs';

interface Point {
  x: number;
  z: number;
  /** Height, where one road passes below another. */
  y?: number;
}

/** A turn being driven. */
interface ActiveTurn {
  plan: Turn;
  start: Point;
  length: number;
  done: number;
  line?: Path;
  /** How far from the line the car set off, or was pushed since. */
  shift: Point;
}

interface TrafficCar extends Route {
  index: number;
  data: TrafficCarData;
  body: VehicleBody;
  /** Metres along the road. */
  s: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Distance from the lane while changing over from another one; fades out. */
  shiftX: number;
  shiftZ: number;
  speed: number;
  maxSpeed: number;
  blockedTime: number;
  hornCooldown: number;
  /** The turn planned at the next junction, and the junction last decided about. */
  plan: Turn | null;
  decided: Exit | null;
  /** Seconds spent giving way at a junction. */
  waited: number;
  turn: ActiveTurn | null;
  laneCooldown: number;
  /** Seconds spent behind someone slow, and behind someone crossing. */
  slowTime: number;
  crossTime: number;
  /** Metres moved over to the right to let an ambulance through or to stop at the kerb. */
  pull: number;
  /** Seconds left of standing in the outer lane with the hazard lights on. */
  errand: number;
  /** How long the ambulance has been out of sight of the player. */
  away: number;
  /** Time until the ambulance's siren goes on or off. */
  sirenTime: number;
  siren: boolean;
  bin: KerbStation | null;
  stuck: number;
  /** Velocity after being hit, and the seconds until the driver has recovered. */
  knockX: number;
  knockZ: number;
  knockSpin: number;
  stunned: number;
  /** Dented in a crash. */
  dented: boolean;
  /** Taken away; it comes back somewhere else as soon as there is room. */
  gone: boolean;
  /** Seconds spent behind something that does not move, and metres to the left to get around it. */
  obstructed: number;
  dodge: number;
}

export interface TrafficOptions {
  /** People to stop for when they are on the road. */
  people?: ReadonlyArray<Point>;
  /** Cars left standing on the road. */
  obstacles?: ReadonlyArray<Point>;
  onHorn?: (x: number, z: number, intensity: number) => void;
}

interface StopLine {
  /** Where the junction is along the road, and how far before it cars stop. */
  s: number;
  reach: number;
  axis: SignalAxis;
  offset: number;
  other: Road;
  sOther: number;
}

/** Traffic lights by the road they stand on. */
const STOP_LINES: ReadonlyMap<Road, StopLine[]> = (() => {
  const lines = new Map<Road, StopLine[]>();
  for (const signal of TRAFFIC_SIGNALS) {
    const { a, b, sA, sB, offset } = signal;
    for (const [axis, road, other, s, sOther] of [['a', a, b, sA, sB], ['b', b, a, sB, sA]] as const) {
      lines.set(road, [...(lines.get(road) ?? []), { s, reach: signalReach(signal, road), axis, offset, other, sOther }]);
    }
  }
  return lines;
})();

/** The fleet stays around the player: cars further away than `KEEP` start again closer by. */
const KEEP = 430;
const SPAWN_MIN = 130;
const SPAWN_MAX = 380;
/** Further away than this a plain box with windows stands in for the vehicle. */
const DETAIL_DISTANCE = 110;
const TURN_SPEED = 5;
const RING_SPEED = 7;
const BRAKING = 6;
/** How far ahead drivers make up their mind about a junction. */
const PLAN_AHEAD = 85;
/** Braking of a vehicle that was knocked away, in m/s². */
const KNOCK_DRAG = 9;
/** How far drivers swing out around a car left on the road, and how long they wait before they do. */
const DODGE = -2.7;
const PATIENCE = 2.5;
const SIREN_ON = 32;
const SIREN_OFF = 150;
/** Seconds before another ambulance turns up near the player. */
const AMBULANCE_PAUSE = 180;
const SIREN_REACH = 65;
const BIN_SECONDS = 8;
/** Lanes around an underpass stay apart for this many metres beyond both ends of the trench. */
const UNDERPASS_MARGIN = 8;
/** Anything this much higher or lower is on another road. */
const OTHER_LEVEL = 2.5;
/** Drivers standing in the outer lane at the same time, at most. */
const MAX_ERRANDS = 2;

const STAY_ON_MAIN_ROADS = new Set<TrafficCarData['vehicle']>(['bus', 'minivan', 'ambulance', 'garbageTruck']);
const workerLook = createLook('worker', 33);

const turnTowards = (from: number, to: number, amount: number): number =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;

/** Speed from which a car can still stop within `distance`. */
const stopWithin = (distance: number): number => Math.sqrt(2 * BRAKING * Math.max(0, distance));

export class TrafficSystem {
  private readonly cars: TrafficCar[];
  private onAsphalt: Point[] = [];
  private untilLook = 0;

  constructor(scene: THREE.Scene, focus: Point) {
    this.cars = population.traffic.map((data, i) => {
      const body = buildVehicleBody(data);
      scene.add(body.root, body.far);
      return {
        index: i, data, body, ...routeOn(MAIN_ROADS[0], 1, i % 3), s: 0, x: Infinity, y: 0, z: Infinity, yaw: 0, shiftX: 0, shiftZ: 0,
        speed: data.speed, maxSpeed: data.speed, blockedTime: 0, hornCooldown: 0, plan: null, decided: null, waited: 0, turn: null,
        laneCooldown: 0, slowTime: 0, crossTime: 0, pull: 0, errand: 0, away: 0, sirenTime: 12, siren: false, bin: null, stuck: 0, knockX: 0, knockZ: 0, knockSpin: 0, stunned: 0,
        dented: false, gone: false, obstructed: 0, dodge: 0,
      };
    });
    for (const car of this.cars) this.respawn(car, focus, 25);
  }

  /** The moving vehicles, for tests, debugging and sound. */
  public get positions(): ReadonlyArray<Point & { y: number; yaw: number; road: string; speed: number; siren: boolean; turning: boolean; lane: number; hazard: boolean }> {
    return this.cars.map(({ x, y, z, yaw, road, speed, siren, turn, lane, errand, bin }) => ({
      x, y, z, yaw, road: road.id, speed, siren, turning: turn !== null, lane, hazard: errand > 0 || (bin !== null && speed < 0.5),
    }));
  }

  public getColliders(): BoxCollider[] {
    return this.cars.map((c) => {
      const { x, y, z, yaw, speed, knockX, knockZ, body: { halfLength, halfWidth } } = c;
      return {
        minX: x - halfWidth, maxX: x + halfWidth, minZ: z - halfLength, maxZ: z + halfLength, rotY: yaw, label: 'traffic', minY: y - 1, maxY: y + OTHER_LEVEL,
        body: {
          mass: massOf(halfLength),
          vx: Math.sin(yaw) * speed + knockX,
          vz: Math.cos(yaw) * speed + knockZ,
          push: (vx, vz, at) => this.knock(c, vx, vz, at),
        },
      };
    });
  }

  /** Someone drove into this vehicle: it slides away and its driver needs a moment. */
  private knock(c: TrafficCar, vx: number, vz: number, at?: { x: number; z: number }): void {
    const blow = Math.hypot(vx, vz);
    if (blow < 0.5) return;
    // From here on it is the crash that moves it, not the engine
    c.knockX += Math.sin(c.yaw) * c.speed + vx;
    c.knockZ += Math.cos(c.yaw) * c.speed + vz;
    c.speed = 0;
    c.stunned = Math.max(c.stunned, Math.min(3, 0.6 + blow * 0.25));
    if (!at) return;
    c.knockSpin = THREE.MathUtils.clamp(c.knockSpin + spinFrom(c, vx, vz, at, 1.9 * massOf(c.body.halfLength)), -3.5, 3.5);
    const [sin, cos] = [Math.sin(c.yaw), Math.cos(c.yaw)];
    const [dx, dz] = [at.x - c.x, at.z - c.z];
    dentVehicle(c.body.root, {
      x: dx * cos - dz * sin, y: 0.62, z: dx * sin + dz * cos, pushX: (vx * cos - vz * sin) / blow, pushZ: (vx * sin + vz * cos) / blow, depth: dentDepth(blow * 1.6),
    });
    c.dented = true;
  }

  /** Somebody takes this vehicle. Its place in the traffic goes to another one of the same kind elsewhere. */
  public take(index: number, focus: Point): { data: TrafficCarData; x: number; y: number; z: number; yaw: number } {
    const c = this.cars[index];
    const { data, x, y, z, yaw } = c;
    Object.assign(c, { gone: true, x: 1e6, z: 1e6, s: -1e9, speed: 0, turn: null, plan: null, decided: null, siren: false, errand: 0, bin: null });
    this.respawn(c, focus, SPAWN_MIN);
    return { data, x, y, z, yaw };
  }

  /** The garbage collector, carrying bags from the bin to the truck while it waits. */
  public workers(time: number): Figure[] {
    return this.cars.flatMap(({ data, bin, errand, x, z, yaw, body }): Figure[] => {
      if (data.vehicle !== 'garbageTruck' || !bin || errand <= 0) return [];
      const back = { x: x - Math.sin(yaw) * (body.halfLength + 0.7), z: z - Math.cos(yaw) * (body.halfLength + 0.7) };
      const at = (Math.sin(time * 1.1) + 1) / 2;
      const going = Math.cos(time * 1.1);
      const busy = Math.abs(going) < 0.35;
      const heading = Math.atan2(bin.x - back.x, bin.z - back.z);
      return [{
        x: back.x + (bin.x - back.x) * at * 0.8, y: 0, z: back.z + (bin.z - back.z) * at * 0.8,
        yaw: going > 0 || (busy && at > 0.5) ? heading : heading + Math.PI,
        look: workerLook, pose: poseFor(busy ? 'work' : 'walk', time * 7, time),
      }];
    });
  }

  public update(dt: number, time: number, player: Point, camera: Point, { people = [], obstacles = [], onHorn }: TrafficOptions = {}): void {
    this.untilLook -= dt;
    if (this.untilLook <= 0) {
      this.untilLook = 0.15;
      this.onAsphalt = people.filter(({ x, z }) => Math.hypot(x - player.x, z - player.z) < 200 && onRoad(x, z, -0.3));
    }
    for (const c of this.cars) {
      if (c.gone) {
        this.respawn(c, player, SPAWN_MIN);
        c.body.root.visible = c.body.far.visible = false;
        if (c.gone) continue;
      }
      if (Math.hypot(c.x - player.x, c.z - player.z) > KEEP && this.mayReturn(c, dt)) this.respawn(c, player, SPAWN_MIN);
      c.hornCooldown = Math.max(0, c.hornCooldown - dt);
      c.laneCooldown = Math.max(0, c.laneCooldown - dt);
      if (c.data.vehicle === 'ambulance') this.runSiren(c, dt);
      if (!c.turn) this.makePlans(c, dt);

      const calm = c.siren ? c.maxSpeed * 1.4 : c.maxSpeed;
      let target = calm;
      let blockedByPlayer = false;
      if (c.turn) target = Math.min(target, c.turn.plan.line ? RING_SPEED : TURN_SPEED);
      else {
        // Slow down for sharp bends
        const ahead = c.road.path.beside(c.s + c.dir * 10, 0);
        const here = c.road.path.beside(c.s, 0);
        if (Math.acos(Math.min(1, here.dx * ahead.dx + here.dz * ahead.dz)) > 0.35) target = Math.min(target, 5.5);
        target = Math.min(target, this.speedForLights(c, time), this.speedForJunction(c, dt), this.speedForStops(c, dt), this.speedForSiren(c, dt));
      }
      const playerAt = this.inFront(c, player);
      if (this.isLevel(c, player) && playerAt.forward > 0 && playerAt.forward < c.body.halfLength + 8.25 && playerAt.side < 2.2) {
        target = 0;
        blockedByPlayer = true;
      }
      for (const person of this.onAsphalt) {
        const { forward, side } = this.inFront(c, person);
        if (this.isLevel(c, person) && forward > 0 && side < 1.9 && forward < c.body.halfLength + 14) target = Math.min(target, stopWithin(forward - c.body.halfLength - 2));
      }
      target = Math.min(target, this.speedForObstacles(c, obstacles, dt), this.speedBehindOthers(c, dt));
      if (c.stunned > 0) target = 0;

      const braking = target < c.speed - 0.5 || target < 0.1;
      c.speed += (target - c.speed) * Math.min(1, dt * (braking ? 5.5 : 2.2));
      c.body.brakeMat.emissiveIntensity = braking || c.speed < 0.8 ? 2.8 : 0.4;
      if (c.stunned > 0) this.slide(c, dt);
      this.honk(c, dt, blockedByPlayer, onHorn);
      this.drive(c, dt, player);
      this.showLights(c, time);

      // Untangle whoever got stuck, but never in front of the player
      const waiting = c.speed < 0.3 && c.errand <= 0;
      c.stuck = waiting ? c.stuck + dt : 0;
      if (c.stuck > 40 && Math.hypot(c.x - camera.x, c.z - camera.z) > DETAIL_DISTANCE) this.respawn(c, player, SPAWN_MIN);

      const close = Math.hypot(c.x - camera.x, c.z - camera.z) < DETAIL_DISTANCE;
      c.body.root.visible = close;
      c.body.far.visible = !close;
    }
  }

  // --- Decisions ---------------------------------------------------------------

  /** Everybody else comes back at once; an ambulance should stay a rare sight. */
  private mayReturn(c: TrafficCar, dt: number): boolean {
    if (c.data.vehicle !== 'ambulance') return true;
    c.away += dt;
    if (c.away < AMBULANCE_PAUSE) return false;
    c.away = 0;
    return true;
  }

  /** Whether something is on the same road and not on a bridge above it, or below. */
  private isLevel(c: TrafficCar, { y = 0 }: Point): boolean {
    return Math.abs(c.y - y) < OTHER_LEVEL;
  }

  /** Position of a point as seen by the driver. */
  private inFront(c: TrafficCar, { x, z }: Point): { forward: number; side: number } {
    const dx = x - c.x;
    const dz = z - c.z;
    const fx = Math.sin(c.yaw);
    const fz = Math.cos(c.yaw);
    return { forward: dx * fx + dz * fz, side: Math.abs(dx * fz - dz * fx) };
  }

  private changeLane(c: TrafficCar, route: Route): void {
    const from = c.road.path.beside(c.s, c.offset);
    const to = c.road.path.beside(c.s, route.offset);
    Object.assign(c, route);
    c.shiftX += from.x - to.x;
    c.shiftZ += from.z - to.z;
  }

  private laneIsFree(c: TrafficCar, lane: number): boolean {
    return this.cars.every((other) => {
      if (other === c || other.road !== c.road || other.dir !== c.dir || (other.lane !== lane && !other.siren)) return true;
      const ahead = (other.s - c.s) * c.dir;
      const room = c.body.halfLength + other.body.halfLength;
      return ahead > room + 5 || -ahead > room + 4 + Math.max(0, other.speed - c.speed) * 2.5;
    });
  }

  private tryLane(c: TrafficCar, lane: number): boolean {
    if (underpassOn(c.road, c.s, UNDERPASS_MARGIN) || c.laneCooldown > 0 || c.speed < 2 || c.siren || lane < 0 || lane >= c.road.lanes || !this.laneIsFree(c, lane)) return false;
    this.changeLane(c, routeOn(c.road, c.dir, lane));
    c.laneCooldown = 4;
    return true;
  }

  /** Decide where to turn, and get into the lane for it. */
  private makePlans(c: TrafficCar, dt: number): void {
    const exit = nextExit(c.road, c.s, c.dir, 1);
    if (exit && exit !== c.decided && !c.plan && (exit.s - c.s) * c.dir < PLAN_AHEAD) {
      c.decided = exit;
      c.waited = 0;
      const beyond = c.dir > 0 ? c.road.path.length - exit.s : exit.s;
      const besideTrench = exit.separated && underpassOn(c.road, exit.s) !== null && c.lane === c.road.lanes - 1;
      const mustTurn = exit.roundabout !== null || besideTrench || beyond < 20 || (!c.road.main && !leadsOn(c.road, exit.s, c.dir));
      const wishes = STAY_ON_MAIN_ROADS.has(c.data.vehicle) ? 0 : !c.road.main ? 0.4 : exit.other.main ? 0.4 : 0.14;
      if (mustTurn || Math.random() < wishes) {
        // Turns start from the lane on that side of the road
        const allowed = ({ route }: Turn): boolean => route.road.main || !STAY_ON_MAIN_ROADS.has(c.data.vehicle);
        const from = (lane: number): Turn[] => turnsAt(routeOn(c.road, c.dir, lane), exit);
        const options = [
          ...from(0).filter(({ side }) => side === 'left'), ...from(c.lane).filter(({ side }) => side === 'straight'), ...from(c.road.lanes - 1).filter(({ side }) => side === 'right'),
        ].filter(allowed);
        c.plan = options[Math.floor(Math.random() * options.length)] ?? null;
      }
    }
    if (c.plan) {
      const lane = c.plan.side === 'straight' ? c.lane : c.plan.side === 'left' ? 0 : c.road.lanes - 1;
      const left = (c.plan.from - c.s) * c.dir;
      if (c.lane !== lane) this.tryLane(c, c.lane + Math.sign(lane - c.lane));
      // Missed it: too much traffic in the other lane, so go straight on
      if ((c.lane !== lane && left < 12) || left < -4) {
        const { exit: missed } = c.plan;
        // Nobody drives across the island of a roundabout
        c.plan = (missed.roundabout && turnsAt(routeOn(c.road, c.dir, c.lane), missed).find(({ side }) => side === 'straight')) || null;
      }
      return;
    }

    // Overtake someone slow, but do not jump the queue at the lights
    const nearLights = (STOP_LINES.get(c.road) ?? []).some(({ s, reach }) => (s - c.s) * c.dir > -5 && (s - c.s) * c.dir < Math.max(60, reach + 40));
    const leader = nearLights || c.road.lanes < 2 ? undefined : this.cars.find((other) => {
      const ahead = (other.s - c.s) * c.dir;
      return other !== c && other.road === c.road && other.dir === c.dir && other.lane === c.lane && ahead > 0 && ahead < 28 + other.body.halfLength && other.speed < c.maxSpeed * 0.7;
    });
    c.slowTime = leader ? c.slowTime + dt : 0;
    if (c.slowTime > 0.8 && c.data.vehicle !== 'garbageTruck' && c.errand <= 0) {
      if (this.tryLane(c, c.lane - 1) || this.tryLane(c, c.lane + 1)) c.slowTime = 0;
    }
  }

  /** An ambulance on call, coming towards a point `s` metres along `road`. */
  private sirenTowards(road: Road, s: number, reach: number): boolean {
    return this.cars.some((e) => e.siren && e.road === road && (s - e.s) * e.dir > -8 && (s - e.s) * e.dir < reach);
  }

  private speedForLights(c: TrafficCar, time: number): number {
    let target = Infinity;
    for (const line of STOP_LINES.get(c.road) ?? []) {
      const toStop = (line.s - c.s) * c.dir - line.reach - c.body.halfLength;
      if (toStop < -1.2 || toStop > 18) continue;
      const mayGo = signalColorForAxis(time, line.axis, line.offset) === 'green';
      if (c.siren) {
        // Carefully through the red light
        if (!mayGo) target = Math.min(target, 7);
      } else if (!mayGo || this.sirenTowards(line.other, line.sOther, 60)) {
        target = Math.min(target, toStop > 0 ? stopWithin(toStop - 0.8) : 0);
      }
    }
    return target;
  }

  /** Slow down for the planned turn, and give way where there are no lights. */
  private speedForJunction(c: TrafficCar, dt: number): number {
    let target = Infinity;
    if (c.plan) {
      const toTurn = (c.plan.from - c.s) * c.dir;
      target = Math.sqrt((c.plan.line ? RING_SPEED : TURN_SPEED) ** 2 + 2 * 3 * Math.max(0, toTurn));
      const { roundabout } = c.plan.exit;
      if (roundabout) {
        const toRing = toTurn + 2 - c.body.halfLength;
        if (toRing > 20 || !this.ringIsBusy(c, roundabout)) return target;
        if (toRing < 2) c.waited += dt;
        return c.waited < 14 ? Math.min(target, stopWithin(toRing)) : target;
      }
      // Turning left across the oncoming traffic
      if (c.plan.side === 'left' && toTurn < 14 && c.waited < 9 && this.isOncoming(c, c.plan.exit)) {
        if (toTurn < 1.5) c.waited += dt;
        target = Math.min(target, stopWithin(toTurn - 0.3));
      }
    }
    const exit = c.plan?.exit ?? c.decided;
    if (!exit || exit.signalled || exit.angle < 30 || (c.road.main && (!exit.other.main || c.siren))) return target;
    // Boulevards go before avenues, and those who go on along either road of an underpass meet nobody
    if (!c.plan && (exit.separated || c.road.width > exit.other.width + 5)) return target;
    const toEdge = (exit.s - c.s) * c.dir - exit.other.width / 2 - c.body.halfLength - 1.2;
    if (toEdge < -1.5 || toEdge > 22) return target;
    target = Math.min(target, Math.sqrt(3.5 ** 2 + 2 * 3 * Math.max(0, toEdge)));
    if (this.mustGiveWay(c, exit)) {
      if (toEdge < 2) c.waited += dt;
      if (c.waited < 14) target = Math.min(target, stopWithin(toEdge));
    }
    return target;
  }

  /** Whether someone who is already in the roundabout will pass right in front. */
  private ringIsBusy(c: TrafficCar, ring: Roundabout): boolean {
    const here = Math.atan2(c.z - ring.z, c.x - ring.x);
    return this.cars.some((other) => {
      if (other === c || other.turn?.plan.exit.roundabout !== ring) return false;
      const { plan, line, done } = other.turn;
      if (!line || (plan.exit === c.plan?.exit && plan.from === c.plan.from)) return false;
      const end = line.at(line.length);
      const there = Math.atan2(other.z - ring.z, other.x - ring.x);
      const toMe = sweepBetween(there, here);
      const toExit = sweepBetween(there, Math.atan2(end.z - ring.z, end.x - ring.x));
      // Those who came in from here just now are already past
      return toMe < 1.1 && toExit > toMe - 0.25 && toExit < Math.PI * 1.9 && line.length - done > 8;
    });
  }

  private isOncoming(c: TrafficCar, exit: Exit): boolean {
    return this.cars.some((other) => {
      // Coming straight across from the street on the other side
      if (other !== c && other.plan?.side === 'straight' && other.road !== c.road && Math.hypot(other.plan.corner.x - c.x, other.plan.corner.z - c.z) < 30) {
        const toGo = (other.plan.from - other.s) * other.dir;
        return exit.signalled && toGo > -5 && toGo < other.speed * 3 && other.speed > 0.6;
      }
      if (other === c || other.road !== c.road || other.dir === c.dir || other.turn || other.plan?.side === 'left') return false;
      const toGo = (exit.s - other.s) * other.dir;
      return toGo > -5 && toGo < other.speed * 3 + 10;
    });
  }

  private mustGiveWay(c: TrafficCar, exit: Exit): boolean {
    const { x, z } = exit.other.path.at(exit.sOther);
    return this.cars.some((other) => {
      if (other === c) return false;
      if (other.turn) return Math.hypot(other.x - x, other.z - z) < 11;
      if (other.road !== exit.other) return false;
      const toGo = (exit.sOther - other.s) * other.dir;
      // Joining a boulevard only the nearest lane matters
      if (c.plan?.side === 'right' && (other.dir !== c.plan.route.dir || other.lane < c.plan.route.lane)) return false;
      if (toGo < -7) return false;
      // Two cars that both wait: the first of them goes
      if (other.speed < 0.6 && !other.road.main) return toGo < 13 && other.index < c.index;
      return toGo < other.speed * 2.8 + 6;
    });
  }

  /** The garbage truck stops at the bins; others leave the car in the outer lane to run into a shop. */
  private speedForStops(c: TrafficCar, dt: number): number {
    if (c.errand > 0) {
      if (c.speed < 0.4) c.errand -= dt;
      if (c.errand <= 0 && c.bin) c.laneCooldown = 1;
      if (c.data.vehicle !== 'garbageTruck') this.pullOver(c, 0.7, dt);
      return 0;
    }
    if (c.data.vehicle === 'garbageTruck') {
      const outer = c.road.lanes - 1;
      if (c.lane !== outer) this.tryLane(c, c.lane + 1);
      let nearest: KerbStation | null = null;
      let distance = 30;
      for (const bin of BINS) {
        if (bin.road !== c.road || bin.side !== c.dir || bin === c.bin) continue;
        // The bags go in at the back
        const ahead = (bin.s - c.s) * c.dir + c.body.halfLength + 0.8;
        if (ahead > -0.5 && ahead < distance) [nearest, distance] = [bin, ahead];
      }
      if (!nearest || c.lane !== outer) return Infinity;
      if (distance < 0.6) {
        c.bin = nearest;
        c.errand = BIN_SECONDS;
      }
      return Math.max(0.6, stopWithin(distance - 0.2));
    }
    if (c.data.vehicle || c.road.lanes < 2 || c.lane !== c.road.lanes - 1 || c.plan || Math.random() > dt * 0.008) return Infinity;
    const exit = nextExit(c.road, c.s, c.dir, -12);
    const clear = (!exit || (exit.s - c.s) * c.dir > (exit.roundabout ? 80 : 45)) && !underpassOn(c.road, c.s, 60);
    if (clear && this.cars.filter(({ errand, data }) => errand > 0 && !data.vehicle).length < MAX_ERRANDS) c.errand = 12 + Math.random() * 14;
    return Infinity;
  }

  private pullOver(c: TrafficCar, target: number, dt: number): void {
    const step = dt * 0.9;
    c.pull += THREE.MathUtils.clamp(target - c.pull, -step, step);
  }

  private runSiren(c: TrafficCar, dt: number): void {
    c.sirenTime -= dt;
    if (c.sirenTime > 0 || c.turn || c.plan?.line || underpassOn(c.road, c.s, UNDERPASS_MARGIN)) return;
    c.siren = !c.siren;
    c.sirenTime = c.siren ? SIREN_ON : SIREN_OFF;
    this.changeLane(c, c.siren ? this.corridor(c) : routeOn(c.road, c.dir, c.lane));
  }

  /** The way through between the two inner lanes, or down the middle of a narrow road. */
  private corridor({ road, dir, lane }: Route): Route {
    const [inner, second] = laneOffsets(road);
    return { road, dir, lane, offset: dir * (second === undefined ? Math.max(0.3, inner - 1.6) : (inner + second) / 2) };
  }

  /** Make way for the ambulance: the inner lane to the left, everybody else to the right. */
  private speedForSiren(c: TrafficCar, dt: number): number {
    if (c.siren) {
      this.pullOver(c, 0, dt);
      return Infinity;
    }
    const near = this.cars.find((e) => {
      if (!e.siren || e.road !== c.road || (e.dir !== c.dir && c.road.medianWidth > 0)) return false;
      const ahead = (c.s - e.s) * e.dir;
      return ahead > -9 && ahead < SIREN_REACH;
    });
    if (!near) {
      if (c.errand <= 0) this.pullOver(c, c.dodge, dt);
      return Infinity;
    }
    const wide = c.body.halfWidth > 1.2;
    const outermost = c.lane === c.road.lanes - 1;
    this.pullOver(c, c.lane === 0 && c.road.lanes > 1 ? -0.75 : wide && outermost ? 0.65 : 0.85, dt);
    return Math.max(2.5, c.maxSpeed * (c.road.lanes > 1 ? 0.5 : 0.3));
  }

  /** A car left on the road: change lanes in time, or wait a little and drive around it. */
  private speedForObstacles(c: TrafficCar, obstacles: ReadonlyArray<Point>, dt: number): number {
    let target = Infinity;
    let beside = false;
    for (const obstacle of obstacles) {
      if (!this.isLevel(c, obstacle)) continue;
      const { forward, side } = this.inFront(c, obstacle);
      const gap = forward - c.body.halfLength - 2.4;
      if (gap > 26 || side > 5 || forward < -c.body.halfLength - 3) continue;
      if (gap < 9) beside = true;
      if (gap < -2 || side > c.body.halfWidth + 1.15) continue;
      if (gap > 6 && c.dodge === 0 && (this.tryLane(c, c.lane - 1) || this.tryLane(c, c.lane + 1))) continue;
      // Creeps while it swings out, as long as there is room ahead
      target = Math.min(target, Math.max(c.dodge < 0 && gap > 0.8 ? 1.8 : 0, stopWithin(gap - 3)));
    }
    c.obstructed = target < 2.5 ? c.obstructed + dt : 0;
    if (c.obstructed > PATIENCE) c.dodge = DODGE;
    else if (!beside) c.dodge = 0;
    return target;
  }

  private speedBehindOthers(c: TrafficCar, dt: number): number {
    let target = Infinity;
    let crossing = false;
    for (const other of this.cars) {
      if (other === c || !this.isLevel(c, other)) continue;
      const { forward, side } = this.inFront(c, other);
      const room = c.body.halfLength + other.body.halfLength;
      if (forward <= 0 || forward > room + 14 || side > 8) continue;
      const same = Math.cos(other.yaw - c.yaw);
      if (same >= 0.4) {
        // The ambulance squeezes through where others would not
        const width = c.siren || other.siren ? (c.body.halfWidth + other.body.halfWidth) * 0.97 : Math.max(2.3, c.body.halfWidth + other.body.halfWidth + 0.1);
        if (side > width) continue;
        // Where two lanes meet at an angle both can see the other ahead: the one further along goes first, or both would wait for ever
        const back = this.inFront(other, c);
        if (back.side <= width && (back.forward > forward || (back.forward === forward && other.index > c.index))) continue;
        const gap = forward - room;
        if (gap < 7.5) target = Math.min(target, gap < 1.6 ? 0 : other.speed * 0.8 + (gap > 3 ? 0.6 : 0));
        else target = Math.min(target, Math.sqrt(other.speed ** 2 + 2 * 4 * (gap - 5)));
      } else if (same > -0.8 && forward < room + 2 && side < c.body.halfWidth + other.body.halfLength * Math.abs(Math.sin(other.yaw - c.yaw)) + 0.4) {
        crossing = true;
      }
    }
    // Someone is crossing right ahead; after a while one of the two has to go first
    c.crossTime = crossing ? c.crossTime + dt : Math.max(0, c.crossTime - dt);
    return crossing && c.crossTime < 2 + (c.index % 5) ? 0 : target;
  }

  private honk(c: TrafficCar, dt: number, blocked: boolean, onHorn: TrafficOptions['onHorn']): void {
    if (!blocked || c.speed >= 1.2) {
      c.blockedTime = Math.max(0, c.blockedTime - dt * 2);
      return;
    }
    c.blockedTime += dt;
    if (c.blockedTime <= 1.3 || c.hornCooldown > 0) return;
    onHorn?.(c.x, c.z, 0.85);
    c.hornCooldown = 5.5;
    c.blockedTime = 0;
  }

  // --- Movement ----------------------------------------------------------------

  private drive(c: TrafficCar, dt: number, player: Point): void {
    const step = c.speed * dt;
    if (c.plan && !c.turn && (c.s + c.dir * step - c.plan.from) * c.dir >= 0) this.startTurn(c, c.plan);
    if (c.turn) this.followTurn(c, c.turn, step);
    else {
      c.s += c.dir * step;
      if (c.dir > 0 ? c.s > c.road.path.length - 3 : c.s < 3) this.turnOff(c, player);
      const fade = Math.exp(-step / 7);
      c.shiftX *= fade;
      c.shiftZ *= fade;
      this.place(c, step);
    }
    const spin = (c.speed / 0.36) * dt;
    for (const wheel of c.body.wheels) wheel.rotation.x += spin;
  }

  /** Slides on after a crash until the tyres have stopped it; later it steers back into its lane. */
  private slide(c: TrafficCar, dt: number): void {
    c.stunned = Math.max(0, c.stunned - dt);
    const speed = Math.hypot(c.knockX, c.knockZ);
    const left = speed > 0 && c.stunned > 0 ? Math.max(0, speed - KNOCK_DRAG * dt) / speed : 0;
    c.knockX *= left;
    c.knockZ *= left;
    c.knockSpin = c.stunned > 0 ? c.knockSpin * Math.exp(-dt * 2.2) : 0;
    c.yaw += c.knockSpin * dt;
    const [moveX, moveZ] = [c.knockX * dt, c.knockZ * dt];
    c.x += moveX;
    c.z += moveZ;
    if (c.turn) {
      c.turn.shift.x += moveX;
      c.turn.shift.z += moveZ;
      return;
    }
    const { path } = c.road;
    const from = path.beside(c.s, c.offset + c.dir * c.pull);
    c.s = THREE.MathUtils.clamp(c.s + from.dx * moveX + from.dz * moveZ, 3, path.length - 3);
    const to = path.beside(c.s, c.offset + c.dir * c.pull);
    c.shiftX += moveX - (to.x - from.x);
    c.shiftZ += moveZ - (to.z - from.z);
  }

  private startTurn(c: TrafficCar, plan: Turn): void {
    const start = { x: c.x, z: c.z };
    const end = plan.route.road.path.beside(plan.to, plan.route.offset);
    const { corner } = plan;
    const legs = Math.hypot(corner.x - start.x, corner.z - start.z) + Math.hypot(end.x - corner.x, end.z - corner.z);
    // A quadratic curve is about two thirds of the way from its chord to its two legs
    const length = (Math.hypot(end.x - start.x, end.z - start.z) * 2 + legs) / 3;
    const onLine = plan.line?.at(0) ?? start;
    c.turn = { plan, start, length: plan.line?.length ?? length, done: 0, line: plan.line, shift: { x: start.x - onLine.x, z: start.z - onLine.z } };
    c.plan = null;
    c.decided = null;
    c.waited = 0;
    c.pull = 0;
    Object.assign(c, plan.route, { s: plan.to, shiftX: 0, shiftZ: 0 });
  }

  private followTurn(c: TrafficCar, turn: ActiveTurn, step: number): void {
    turn.done += step;
    const t = Math.min(1, turn.done / turn.length);
    if (turn.line) {
      const { x, z, dx, dz } = turn.line.beside(Math.min(turn.done, turn.length), 0);
      const fade = Math.exp(-turn.done / 7);
      c.x = x + turn.shift.x * fade;
      c.z = z + turn.shift.z * fade;
      c.yaw = turnTowards(c.yaw, Math.atan2(dx, dz), Math.min(1, step));
      this.moveBody(c);
      if (t >= 1) {
        c.turn = null;
        c.laneCooldown = 2;
      }
      return;
    }
    const { start, plan: { corner, route, to } } = turn;
    const end = route.road.path.beside(to, route.offset);
    const along = (a: number, b: number, d: number): number => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * d;
    const heading = (a: number, b: number, d: number): number => (1 - t) * (b - a) + t * (d - b);
    const fade = Math.exp(-turn.done / 7);
    c.x = along(start.x, corner.x, end.x) + turn.shift.x * fade;
    c.z = along(start.z, corner.z, end.z) + turn.shift.z * fade;
    const direction = Math.atan2(heading(start.x, corner.x, end.x), heading(start.z, corner.z, end.z));
    c.yaw = turnTowards(c.yaw, direction, Math.min(1, step));
    this.moveBody(c);
    if (t >= 1) {
      c.turn = null;
      c.laneCooldown = 2;
    }
  }

  /** Put the vehicle on its lane after driving `step` metres; `Infinity` snaps it to the direction of the road. */
  private place(c: TrafficCar, step: number): void {
    const { x, z, dx, dz } = c.road.path.beside(c.s, c.offset + c.dir * c.pull);
    const before = { x: c.x, z: c.z };
    c.x = x + c.shiftX;
    c.z = z + c.shiftZ;
    const moved = Math.hypot(c.x - before.x, c.z - before.z);
    if (step !== Infinity && moved > step * 1.6 + 0.1) {
      // The lane jumps sideways at a sharp corner; swing round it instead
      const keep = 1 - (step * 1.6 + 0.1) / moved;
      const [backX, backZ] = [(before.x - c.x) * keep, (before.z - c.z) * keep];
      c.shiftX += backX;
      c.shiftZ += backZ;
      c.x += backX;
      c.z += backZ;
    }
    const along = Math.atan2(dx * c.dir, dz * c.dir);
    if (step === Infinity) c.yaw = along;
    else if (step > 0.005) {
      // The nose points where the car really goes, such as into the next lane
      const really = Math.atan2(c.x - before.x, c.z - before.z);
      const slip = Math.atan2(Math.sin(really - along), Math.cos(really - along));
      c.yaw = turnTowards(c.yaw, along + THREE.MathUtils.clamp(slip, -0.3, 0.3), Math.min(1, step / 3));
    }
    this.moveBody(c);
  }

  private moveBody(c: TrafficCar): void {
    const { x, z, yaw, body, road, dir, s, offset, turn } = c;
    const heightAt = (at: number): number => (turn ? 0 : laneHeight(road, at, offset));
    c.y = heightAt(s);
    const climb = heightAt(s + dir * body.halfLength) - heightAt(s - dir * body.halfLength);
    for (const object of [body.root, body.far]) {
      object.position.set(x, c.y, z);
      // First turned, then tilted along the slope
      object.rotation.set(-Math.atan2(climb, body.halfLength * 2), yaw, 0, 'YXZ');
    }
  }

  private showLights({ body: { indicators }, turn, plan, dir, s, errand, shiftX, shiftZ, yaw, stunned }: TrafficCar, time: number): void {
    const lit = (time * 1.4) % 1 < 0.55;
    const side = turn?.plan.side ?? (plan && (plan.from - s) * dir < 45 ? plan.side : null);
    // While changing lanes, the way still to go is against the shift
    const across = shiftX * Math.cos(yaw) - shiftZ * Math.sin(yaw);
    const hazard = errand > 0 || stunned > 0;
    indicators.left.visible = lit && (hazard || side === 'left' || (side === null && across < -0.6));
    indicators.right.visible = lit && (hazard || side === 'right' || (side === null && across > 0.6));
  }

  /** At the end of a road without a planned turn, go on along the main road it joins. */
  private turnOff(c: TrafficCar, focus: Point): void {
    for (const road of MAIN_ROADS) {
      if (road === c.road) continue;
      const hit = road.path.project(c.x, c.z);
      if (hit.distance > road.width / 2 + 16) continue;
      const { dx, dz } = road.path.at(hit.s);
      const straightOn = Math.sin(c.yaw) * dx + Math.cos(c.yaw) * dz;
      // Turn right unless the road simply goes on, or ends here
      let dir: Direction = Math.abs(straightOn) > 0.5 ? (straightOn > 0 ? 1 : -1) : hit.offset < 0 ? -1 : 1;
      if (hit.s < 25) dir = 1;
      else if (hit.s > road.path.length - 25) dir = -1;
      const lane = routeOn(road, dir, c.lane);
      const route = c.siren ? this.corridor(lane) : lane;
      const target = road.path.beside(hit.s, route.offset);
      Object.assign(c, route, { s: hit.s, shiftX: c.x - target.x, shiftZ: c.z - target.z, plan: null, decided: null, pull: 0 });
      return;
    }
    this.respawn(c, focus, SPAWN_MIN);
  }

  /** Start again on a road around `focus`, at least `nearest` metres away and clear of other cars. */
  private respawn(c: TrafficCar, focus: Point, nearest: number): void {
    const sideStreets = !STAY_ON_MAIN_ROADS.has(c.data.vehicle) && Math.random() < 0.3;
    const reachable = (sideStreets ? ROADS : MAIN_ROADS).flatMap((road) => {
      const { s, distance } = road.path.project(focus.x, focus.z);
      return distance < SPAWN_MAX && (road.main || road.path.length > 60) ? [{ road, s }] : [];
    });
    if (reachable.length === 0) return;
    for (let attempt = 0; attempt < 24; attempt++) {
      const { road, s } = reachable[Math.floor(Math.random() * reachable.length)];
      const at = s + (Math.random() * 2 - 1) * SPAWN_MAX;
      if (at < 6 || at > road.path.length - 6) continue;
      const middle = road.path.at(at);
      if (roundaboutAt(middle.x, middle.z, 14)) continue;
      const route = routeOn(road, Math.random() < 0.5 ? 1 : -1, Math.floor(Math.random() * road.lanes));
      if (!road.main && !leadsOn(road, at, route.dir)) continue;
      const { x, z } = road.path.beside(at, route.offset);
      const away = Math.hypot(x - focus.x, z - focus.z);
      if (away < nearest || away > KEEP - 20) continue;
      if (this.cars.some((other) => other !== c && Math.hypot(other.x - x, other.z - z) < 13)) continue;
      Object.assign(c, c.siren ? this.corridor(route) : route, {
        s: at, shiftX: 0, shiftZ: 0, speed: c.maxSpeed * 0.7, plan: null, decided: null, turn: null, waited: 0, errand: 0, pull: 0, stuck: 0, slowTime: 0, crossTime: 0, bin: null, knockX: 0, knockZ: 0, knockSpin: 0, stunned: 0, gone: false, obstructed: 0, dodge: 0,
      });
      if (c.dented) repairVehicle(c.body.root);
      c.dented = false;
      this.place(c, Infinity);
      return;
    }
  }
}
