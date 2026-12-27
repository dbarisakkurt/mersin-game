/** The vehicle the player drives, whichever it is at the moment. */
import * as THREE from 'three';
import type { BoxCollider, WorldBounds } from '../types';
import { collide, stunSeconds, type CarMotion } from '../systems/carPhysics';
import { resolveCircleCollisions } from '../systems/collision';
import { BUS_DRIVER } from '../world/items/busCabin';
import { drive, slide, standing, type DriveState } from '../systems/driving';
import { CrashEffects } from './crashEffects';
import { dentDepth, dentVehicle, repairVehicle } from './damage';
import { buildDrivenVehicle, type DrivenVehicle } from './drivenVehicle';
import { SkidMarks } from './skidMarks';
import { OWN_CAR } from './vehicleSpecs';

/** Things this much higher or lower than the car are on another level of the street. */
const LEVEL_GAP = 2.5;
/** Softer contacts, in m/s, make no noise. */
const BUMP_SPEED = 1.2;
/** Impact in m/s that counts as the hardest crash. */
const WRECK_SPEED = 20;
/** Longest step of the simulation. */
const STEP = 1 / 120;
/** The body on its springs: how fast it swings, and how quickly that dies down. */
const SPRING = 95;
const DAMPING = 8.5;
const START = { x: 16.5, z: 75.5, yaw: -Math.PI / 2 } as const;

/** What a crash looked like, for sound, camera and sparks. */
export interface Impact {
  /** 0 to 1. */
  strength: number;
  /** Where on the car, from -1 on the right-hand side to 1 on the left-hand side. */
  side: number;
}

export class CarEntity {
  public readonly group = new THREE.Group();
  public readonly effects: CrashEffects;
  public readonly skidMarks: SkidMarks;
  public position = new THREE.Vector3(START.x, 0, START.z);
  public yaw: number = START.yaw;
  public driverVisible = false;
  /** How loud the tyres are and how hard the car scrapes along something, 0 to 1. */
  public skid = 0;
  public scraping = 0;
  /** Sum of all blows; from 1 on the engine smokes. */
  public damage = 0;

  private vehicle: DrivenVehicle;
  private readonly state: DriveState = standing();
  /** Seconds left without control after a crash. */
  private stun = 0;
  /** The body on its springs: angle and speed of nodding and leaning. */
  private readonly nod = { angle: 0, speed: 0 };
  private readonly lean = { angle: 0, speed: 0 };
  /** Tilt of the road below the car. */
  private slope = 0;

  constructor(scene: THREE.Scene) {
    this.effects = new CrashEffects(scene);
    this.skidMarks = new SkidMarks(scene);
    this.vehicle = buildDrivenVehicle(OWN_CAR);
    this.group.add(this.vehicle.root);
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
  }

  public get model(): DrivenVehicle {
    return this.vehicle;
  }

  public get halfWidth(): number {
    return this.vehicle.halfWidth;
  }

  public get halfLength(): number {
    return this.vehicle.halfLength;
  }

  /** Forwards, in m/s. */
  public get speed(): number {
    return this.state.speed;
  }

  public set speed(value: number) {
    this.state.speed = value;
  }

  /** Towards its left-hand side, in m/s. */
  public get lateralSpeed(): number {
    return this.state.lateral;
  }

  public set lateralSpeed(value: number) {
    this.state.lateral = value;
  }

  public get yawRate(): number {
    return this.state.yawRate;
  }

  public get steerAngle(): number {
    return this.state.steer;
  }

  /** Direction the car really moves in, which in a slide is not where it points. */
  public get course(): number {
    const { speed, lateral } = this.state;
    return speed > 3 ? this.yaw + Math.atan2(lateral, speed) : this.yaw;
  }

  /** From now on this is what the player drives; whatever it was before is taken off and returned. */
  public swap(vehicle: DrivenVehicle, x: number, y: number, z: number, yaw: number, damage = 0): DrivenVehicle {
    const before = this.vehicle;
    this.group.remove(before.root);
    before.bodyPivot.rotation.x = before.bodyPivot.rotation.z = 0;
    this.vehicle = vehicle;
    this.group.add(vehicle.root);
    this.stop();
    this.position.set(x, y, z);
    this.yaw = yaw;
    this.damage = damage;
    this.settle();
    return before;
  }

  public setDriverVisible(visible: boolean): void {
    this.driverVisible = visible;
    const busDriver = this.vehicle.root.getObjectByName(BUS_DRIVER);
    if (busDriver) busDriver.visible = visible;
    if (this.vehicle.headLightMat) this.vehicle.headLightMat.emissiveIntensity = visible ? 2.4 : 0.9;
  }

  private beside(side: number, along = 0.1): THREE.Vector3 {
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return new THREE.Vector3(this.position.x + cos * side + sin * along, this.position.y, this.position.z - sin * side + cos * along);
  }

  /** Where someone can get out, the driver's door first. */
  public exits(): THREE.Vector3[] {
    const { halfWidth, halfLength } = this.vehicle;
    const [side, end] = [halfWidth + 0.72, halfLength + 1.12];
    const front = halfLength > 3 ? halfLength * 0.55 : 0.1;
    return [this.beside(side, front), this.beside(-side, front), this.beside(side, -front), this.beside(-side, -front), this.beside(0, -end), this.beside(0, end)];
  }

  public getCollider(): BoxCollider {
    const { x, y, z } = this.position;
    const { halfWidth, halfLength } = this.vehicle;
    return {
      minX: x - halfWidth, maxX: x + halfWidth, minZ: z - halfLength, maxZ: z + halfLength, rotY: this.yaw, label: 'car',
      // People on a bridge above or a road below it are not in its way
      minY: y - LEVEL_GAP, maxY: y + LEVEL_GAP,
    };
  }

  private stop(): void {
    Object.assign(this.state, standing());
    Object.assign(this.nod, { angle: 0, speed: 0 });
    Object.assign(this.lean, { angle: 0, speed: 0 });
    this.skid = this.scraping = this.slope = this.stun = 0;
  }

  private settle(): void {
    this.group.position.copy(this.position);
    this.group.rotation.set(0, this.yaw, 0, 'YXZ');
  }

  public repair(): void {
    repairVehicle(this.vehicle.bodyPivot);
    this.damage = 0;
  }

  /** A new car of one's own, back where it stood. */
  public reset(): void {
    if (this.vehicle.data !== OWN_CAR || this.damage > 0) this.swap(buildDrivenVehicle(OWN_CAR), START.x, 0, START.z, START.yaw);
    this.stop();
    this.position.set(START.x, 0, START.z);
    this.yaw = START.yaw;
    this.effects.clear();
    this.skidMarks.clear();
    this.settle();
  }

  public getSpeedKmh(): number {
    return Math.round(Math.hypot(this.state.speed, this.state.lateral) * 3.6);
  }

  public getGear(): string {
    if (this.state.speed < -0.5) return 'R';
    if (Math.abs(this.state.speed) < 0.55) return 'N';
    return String(this.state.gear + 1);
  }

  public update(params: {
    dt: number;
    throttle: number;
    steer: number;
    handbrake: boolean;
    driven: boolean;
    colliders: BoxCollider[];
    bounds: WorldBounds;
    groundHeightAt?: (x: number, z: number, y?: number) => number;
    onImpact?: (impact: Impact) => void;
  }): void {
    const { dt, throttle, steer, handbrake, driven, colliders, bounds, groundHeightAt, onImpact } = params;
    const { state, vehicle } = this;
    const from = { x: this.position.x, z: this.position.z };
    const steps = Math.max(1, Math.ceil(dt / STEP - 0.01));
    let braking = false;
    let skid = 0;
    this.scraping = 0;
    const hardest = { impact: 0, side: 0 };

    for (let i = 0; i < steps; i++) {
      const step = dt / steps;
      this.stun = Math.max(0, this.stun - step);
      this.yaw += state.yawRate * step;
      if (!driven || this.stun > 0) {
        slide(state, step);
        skid = Math.max(skid, driven ? Math.min(1, Math.hypot(state.speed, state.lateral) / 9) * 0.8 : 0);
      } else {
        const result = drive(state, { throttle, steer, handbrake }, vehicle.handling, step);
        braking ||= result.braking || handbrake;
        skid = Math.max(skid, result.skid);
      }
      this.move(step, colliders, bounds, hardest);
    }
    this.skid = skid;
    vehicle.brakeMat.emissiveIntensity = braking ? 3.2 : driven ? 0.55 : 0.22;

    const { impact, side } = hardest;
    if (impact > BUMP_SPEED) {
      this.stun = Math.max(this.stun, stunSeconds(impact));
      this.damage += Math.max(0, impact - 4) / WRECK_SPEED;
      onImpact?.({ strength: Math.min(1, impact / WRECK_SPEED), side });
    }
    this.follow(dt, from, groundHeightAt);
    this.swing(dt);
    this.leaveTraces(dt, driven);
    this.group.position.copy(this.position);
    this.group.rotation.set(this.slope, this.yaw, 0, 'YXZ');
  }

  /** Moves the car on and lets it run into whatever is in the way. */
  private move(dt: number, colliders: BoxCollider[], bounds: WorldBounds, hardest: { impact: number; side: number }): void {
    const { state, vehicle: { halfWidth, halfLength, mass } } = this;
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const motion: CarMotion = {
      vx: sin * state.speed + cos * state.lateral, vz: cos * state.speed - sin * state.lateral, spin: state.yawRate,
      mass, inertia: 1.9 * (halfLength / 2.28) ** 2,
    };
    let x = this.position.x + motion.vx * dt;
    let z = this.position.z + motion.vz * dt;

    // Circles along the car, close enough that nothing slips in between
    const radius = halfWidth + 0.04;
    const reach = halfLength - radius + 0.03;
    const gaps = Math.max(1, Math.round((reach * 2) / (radius * 2.2)));
    let touching = false;
    for (let k = 0; k <= gaps; k++) {
      const along = reach - (reach * 2 * k) / gaps;
      const [armX, armZ] = [sin * along, cos * along];
      const res = resolveCircleCollisions(x + armX, z + armZ, radius, colliders, bounds, (normalX, normalZ, collider) => {
        touching = true;
        const at = { x: x + armX - normalX * radius, z: z + armZ - normalZ * radius };
        const slip = Math.abs((motion.vx - (collider?.body?.vx ?? 0)) * normalZ - (motion.vz - (collider?.body?.vz ?? 0)) * normalX);
        const impact = collide(motion, { normalX, normalZ, armX, armZ, body: collider?.body, at });
        if (slip > 2.5) {
          this.scraping = Math.max(this.scraping, Math.min(1, slip / 14));
          this.effects.scrape(at.x, this.position.y + 0.45, at.z, motion.vx, motion.vz);
        }
        if (impact > BUMP_SPEED) this.takeBlow(impact, normalX, normalZ, at, hardest);
      });
      x = res.x - armX;
      z = res.z - armZ;
    }
    if (touching) {
      state.speed = motion.vx * sin + motion.vz * cos;
      state.lateral = motion.vx * cos - motion.vz * sin;
      state.yawRate = motion.spin;
    }
    this.position.x = x;
    this.position.z = z;
  }

  private takeBlow(impact: number, normalX: number, normalZ: number, at: { x: number; z: number }, hardest: { impact: number; side: number }): void {
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const [dx, dz] = [at.x - this.position.x, at.z - this.position.z];
    const { halfWidth, bodyPivot } = this.vehicle;
    const local = { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
    const push = { x: normalX * cos - normalZ * sin, z: normalX * sin + normalZ * cos };
    if (impact > hardest.impact) Object.assign(hardest, { impact, side: Math.max(-1, Math.min(1, local.x / halfWidth)) });
    // The body goes on moving on its springs: it dives, or leans over
    this.nod.speed -= push.z * impact * 0.055;
    this.lean.speed += push.x * impact * 0.06;
    dentVehicle(bodyPivot, { x: local.x, y: 0.62, z: local.z, pushX: push.x, pushZ: push.z, depth: dentDepth(impact) });
    this.effects.crash(at.x, this.position.y + 0.6, at.z, normalX, normalZ, Math.min(1, impact / WRECK_SPEED));
  }

  /** Keeps the wheels on the road, on ramps too. */
  private follow(dt: number, from: { x: number; z: number }, groundHeightAt?: (x: number, z: number, y?: number) => number): void {
    const { x, z } = this.position;
    const heightAt = (px: number, pz: number): number => groundHeightAt?.(px, pz, this.position.y) ?? 0;
    const ground = heightAt(x, z);
    // Up and down a slope at once; a kerb or step is taken with the springs
    const climbed = ground - heightAt(from.x, from.z);
    if (Math.abs(climbed) < Math.hypot(x - from.x, z - from.z) * 0.2 + 0.002) this.position.y += climbed;
    const gap = ground - this.position.y;
    if (Math.abs(gap) > 0.06 && Math.abs(gap) < 0.5) this.nod.speed -= Math.sign(gap) * dt * 1.6;
    this.position.y += gap * Math.min(1, dt * 16);
    const axle = this.vehicle.handling.wheelbase / 2;
    const [aheadX, aheadZ] = [Math.sin(this.yaw) * axle, Math.cos(this.yaw) * axle];
    const climb = heightAt(x + aheadX, z + aheadZ) - heightAt(x - aheadX, z - aheadZ);
    const target = Math.abs(climb) < axle * 0.48 ? -Math.atan2(climb, axle * 2) : 0;
    this.slope += (target - this.slope) * Math.min(1, dt * 10);
  }

  /** The body sinks back when accelerating, dives when braking and leans out of the bend. */
  private swing(dt: number): void {
    const { state, vehicle: { bodyPivot, wheels, frontWheels, wheelRadius } } = this;
    for (const [axis, target, limit] of [[this.nod, -state.pull * 0.0062, 0.13], [this.lean, state.push * 0.0075, 0.16]] as const) {
      const steps = Math.max(1, Math.ceil(dt / STEP));
      for (let i = 0; i < steps; i++) {
        axis.speed += ((target - axis.angle) * SPRING - axis.speed * DAMPING) * (dt / steps);
        axis.angle = THREE.MathUtils.clamp(axis.angle + axis.speed * (dt / steps), -limit, limit);
      }
    }
    bodyPivot.rotation.x = this.nod.angle;
    bodyPivot.rotation.z = this.lean.angle;
    for (const wheel of wheels) wheel.rotation.x += (state.speed / wheelRadius) * dt;
    for (const wheel of frontWheels) wheel.rotation.y = state.steer;
  }

  /** Rubber on the road, smoke from the tyres and, after hard crashes, from the engine. */
  private leaveTraces(dt: number, driven: boolean): void {
    const { halfWidth, halfLength, handling: { wheelbase } } = this.vehicle;
    const strength = this.skid > 0.22 ? this.skid : 0;
    [1, -1].forEach((side, wheel) => {
      const { x, y, z } = this.beside(side * (halfWidth - 0.24), -wheelbase / 2);
      this.skidMarks.draw(wheel, x, y, z, strength);
      if (strength > 0.4 && Math.random() < dt * 24) this.effects.tyreSmoke(x, y, z, strength);
    });
    if (this.damage > 1 && driven) {
      const nose = this.beside(0, halfLength * 0.72);
      this.effects.engineSmoke(dt, nose.x, nose.y + 1, nose.z, Math.min(1, (this.damage - 0.7) / 2));
    }
    this.effects.update(dt, this.position.y);
  }
}
