import * as THREE from 'three';
import type { BoxCollider, WorldBounds } from '../types';
import { resolveCircleCollisions } from '../systems/collision';
import { createContactShadowTexture } from '../world/textures';
import { DEFAULT_CHARACTER, type Character } from '../systems/character';
import { buildPlayerModel, disposePlayerModel } from './playerModel';

const WALK_SPEED = 4.4;
const RUN_SPEED = 8.2;
/** From the hip to the ground, in metres. */
const LEG = 0.88;
/** How far down the knees let the body, as on the seat of a car. */
const DEEPEST = 0.62;
/**
 * How the body moves on top of where the player is: real pace in m/s, share of being in the air, leaning
 * into a bend, leaning forwards, and how far the knees give way after a jump.
 */
const STANDING = { pace: 0, air: 0, lean: 0, push: 0, dip: 0, dipSpeed: 0 };

export class PlayerController {
  public readonly group = new THREE.Group();
  public position = new THREE.Vector3(10.5, 0, 72.5);
  public yaw = Math.PI;
  public readonly radius = 0.42;

  private velocityY = 0;
  private grounded = true;
  private walkPhase = 0;
  private speed = 0;
  private readonly gait = { ...STANDING, yaw: Math.PI };
  /** Counts up whenever a foot comes down. */
  public steps = 0;

  private model = buildPlayerModel(DEFAULT_CHARACTER);

  public isMoving = false;
  public isSprinting = false;

  constructor() {
    this.buildMesh();
    this.group.position.copy(this.position);
  }

  private buildMesh(): void {
    // Grounded soft contact shadow
    const ao = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.88),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.03;
    this.group.add(ao);

    this.group.add(this.model.body);
  }

  /** Changes clothes, hair and all the rest. */
  public dress(character: Character): void {
    const before = this.model;
    this.model = buildPlayerModel(character);
    this.group.remove(before.body);
    this.group.add(this.model.body);
    disposePlayerModel(before);
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  /** Puts the player somewhere else at once, standing still. */
  public placeAt(x: number, y: number, z: number, yaw: number): void {
    this.position.set(x, y, z);
    this.yaw = yaw;
    this.standStill();
    this.group.position.copy(this.position);
    this.group.rotation.y = yaw;
  }

  public reset(): void {
    this.position.set(10.5, 0, 72.5);
    this.yaw = Math.PI;
    this.standStill();
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
  }

  public update(params: {
    dt: number;
    forwardInput: number;
    rightInput: number;
    sprint: boolean;
    jumpPressed: boolean;
    cameraYaw: number;
    colliders: BoxCollider[];
    bounds: WorldBounds;
    carCollider: BoxCollider;
    groundHeightAt: (x: number, z: number, y?: number) => number;
  }): void {
    const {
      dt,
      forwardInput,
      rightInput,
      sprint,
      jumpPressed,
      cameraYaw,
      colliders,
      bounds,
      carCollider,
      groundHeightAt,
    } = params;

    const camFwdX = -Math.sin(cameraYaw);
    const camFwdZ = -Math.cos(cameraYaw);
    const camRightX = Math.cos(cameraYaw);
    const camRightZ = -Math.sin(cameraYaw);

    let moveX = camFwdX * forwardInput + camRightX * rightInput;
    let moveZ = camFwdZ * forwardInput + camRightZ * rightInput;
    const len = Math.hypot(moveX, moveZ);

    const maxSpeed = sprint ? RUN_SPEED : WALK_SPEED;
    const targetSpeed = len > 0.01 ? maxSpeed : 0;

    if (len > 0.01) {
      moveX /= len;
      moveZ /= len;
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 13);
    }

    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 10);
    this.isMoving = len > 0.01 && this.grounded;
    this.isSprinting = this.isMoving && sprint;

    let nextX = this.position.x + moveX * this.speed * dt;
    let nextZ = this.position.z + moveZ * this.speed * dt;

    const { minY = -Infinity, maxY = Infinity } = carCollider;
    const combined = this.position.y >= minY && this.position.y <= maxY ? colliders.concat(carCollider) : colliders;
    const resolved = resolveCircleCollisions(nextX, nextZ, this.radius, combined, bounds);
    nextX = resolved.x;
    nextZ = resolved.z;

    const moved = Math.hypot(nextX - this.position.x, nextZ - this.position.z);
    this.position.x = nextX;
    this.position.z = nextZ;

    const groundY = groundHeightAt(this.position.x, this.position.z, this.position.y);

    if (jumpPressed && this.grounded) {
      this.velocityY = 6.2;
      this.grounded = false;
    }

    if (!this.grounded) {
      this.velocityY -= 17.5 * dt;
      this.position.y += this.velocityY * dt;
      if (this.position.y <= groundY) {
        this.position.y = groundY;
        this.gait.dipSpeed = Math.min(4.2, -this.velocityY * 0.58);
        this.velocityY = 0;
        this.grounded = true;
      }
    } else {
      this.position.y += (groundY - this.position.y) * Math.min(1, dt * 18);
    }

    this.animate(dt, moved);

    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
  }

  /** Somebody else leads the way, as when getting into a car. `crouch` is how far down the body goes, in metres. */
  public guide(dt: number, to: THREE.Vector3, yaw: number, crouch: number): void {
    const moved = Math.hypot(to.x - this.position.x, to.z - this.position.z);
    this.position.copy(to);
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * Math.min(1, dt * 16);
    this.isMoving = this.isSprinting = false;
    Object.assign(this.gait, { dip: crouch, dipSpeed: 0 });
    this.animate(dt, crouch > 0 ? 0 : moved);
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
  }

  /** Moves the body: `moved` is how far it really got, so that nobody runs on the spot in front of a wall. */
  private animate(dt: number, moved: number): void {
    const { model, gait } = this;
    const ease = (rate: number): number => 1 - Math.exp(-dt * rate);
    const pace = this.grounded ? moved / dt : 0;
    const before = gait.pace;
    gait.pace += (Math.min(pace, RUN_SPEED * 1.2) - gait.pace) * ease(14);
    gait.air += ((this.grounded ? 0 : 1) - gait.air) * ease(this.grounded ? 16 : 12);
    // From standing over walking to running without a jump in between
    const walk = Math.min(1, gait.pace / 2.2);
    const run = THREE.MathUtils.smoothstep(gait.pace, WALK_SPEED, RUN_SPEED);
    const blend = (standing: number, walking: number, running: number): number => standing + (walking + (running - walking) * run - standing) * walk;

    if (gait.pace > 0.2 && this.grounded) {
      // Two steps take the walker as far as the feet reach
      const phase = this.walkPhase + ((Math.PI * 2 * gait.pace) / (1.5 + gait.pace * 0.28)) * dt;
      // A foot comes down whenever the legs are furthest apart
      if (Math.floor(phase / Math.PI + 0.5) !== Math.floor(this.walkPhase / Math.PI + 0.5)) this.steps++;
      this.walkPhase = phase;
    }

    // Into the bend, forwards when speeding up and back when stopping
    let turned = this.yaw - gait.yaw;
    turned = Math.atan2(Math.sin(turned), Math.cos(turned));
    gait.yaw = this.yaw;
    const lean = THREE.MathUtils.clamp((-turned / dt) * gait.pace * 0.008, -0.2, 0.2);
    gait.lean += (lean - gait.lean) * ease(9);
    const push = THREE.MathUtils.clamp(((gait.pace - before) / dt) * 0.008, -0.13, 0.15);
    gait.push += (push - gait.push) * ease(10);

    // The knees take the landing like a spring
    gait.dipSpeed += (-gait.dip * 190 - gait.dipSpeed * 21) * Math.min(dt, 0.02);
    gait.dip = THREE.MathUtils.clamp(gait.dip + gait.dipSpeed * Math.min(dt, 0.02), 0, DEEPEST);
    const squat = Math.acos(1 - gait.dip / LEG);

    const swing = Math.sin(this.walkPhase);
    const lift = Math.cos(this.walkPhase);
    const stride = blend(0, 0.5, 0.82);
    const arms = blend(0, 0.4, 0.66);
    const flex = blend(0, 0.72, 1.4);
    const breath = Math.sin(performance.now() * 0.0022);
    const { air } = gait;
    const mix = (ground: number, flying: number): number => ground + (flying - ground) * air;

    model.leftLeg.rotation.x = mix(swing * stride - squat, 0.35);
    model.rightLeg.rotation.x = mix(-swing * stride - squat, -0.25);
    model.leftKnee.rotation.x = mix(Math.max(0, -lift) * flex + 0.06 * walk + squat * 2, 0.9);
    model.rightKnee.rotation.x = mix(Math.max(0, lift) * flex + 0.06 * walk + squat * 2, 0.35);
    model.leftArm.rotation.set(mix(-swing * arms, -0.45), 0, 0.07 - breath * 0.015 * (1 - walk) + air * 0.35);
    model.rightArm.rotation.set(mix(swing * arms, -0.45), 0, -0.07 + breath * 0.015 * (1 - walk) - air * 0.35);
    const elbows = mix(blend(-0.16, -0.34, -1.4), -0.7);
    model.leftElbow.rotation.x = elbows - Math.max(0, swing) * 0.2 * walk;
    model.rightElbow.rotation.x = elbows - Math.max(0, -swing) * 0.2 * walk;

    model.body.position.y = blend(breath * 0.01, Math.abs(lift) * 0.03 - 0.015, Math.abs(lift) * 0.065 - 0.03) * (1 - air) - gait.dip;
    // Hips and shoulders turn against each other a little
    model.body.rotation.set(mix(blend(0, 0.04, 0.15) + gait.push + gait.dip * 0.6, 0.06), swing * blend(0, 0.05, 0.08) * (1 - air), gait.lean);
    // Looks around while waiting, and into the bend while going
    const idle = 1 - walk;
    const looking = performance.now() * 0.0022;
    model.head.rotation.set(Math.sin(looking * 0.31) * 0.05 * idle - 0.1 * run * walk, Math.sin(looking * 0.23) * 0.35 * idle - gait.lean * 1.6 - swing * blend(0, 0.05, 0.08), -gait.lean * 0.5);
  }

  /** No movement left over from somewhere else. */
  private standStill(): void {
    this.velocityY = 0;
    this.grounded = true;
    this.speed = 0;
    Object.assign(this.gait, STANDING, { yaw: this.yaw });
  }
}
