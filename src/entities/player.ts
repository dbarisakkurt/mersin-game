import * as THREE from 'three';
import type { BoxCollider, WorldBounds } from '../types';
import { resolveCircleCollisions } from '../systems/collision';
import { createContactShadowTexture } from '../world/textures';
import { browsGeometry, faceGeometry, headGeometry, mergePieces, type Piece } from './people/head';

export class PlayerController {
  public readonly group = new THREE.Group();
  public position = new THREE.Vector3(10.5, 0, 72.5);
  public yaw = Math.PI;
  public readonly radius = 0.42;

  private velocityY = 0;
  private grounded = true;
  private walkPhase = 0;
  private speed = 0;

  private bodyPivot = new THREE.Group();
  private leftArmPivot = new THREE.Group();
  private rightArmPivot = new THREE.Group();
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();
  private leftKnee = new THREE.Group();
  private rightKnee = new THREE.Group();
  private leftElbow = new THREE.Group();
  private rightElbow = new THREE.Group();
  private readonly head = new THREE.Group();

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

    // Coastal outfit: olive overshirt worn open over a white tee, dark denim, leather boots
    const jacket = 0x46513f;
    const seam = 0x343c2f;
    const skin = 0xddb18c;
    const jeans = 0x2a3442;
    const hair = 0x1f1815;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const tube = (top: number, bottom: number, h: number, y: number, sides = 14): THREE.BufferGeometry => new THREE.CylinderGeometry(top, bottom, h, sides).translate(0, y, 0);
    const oval = (rx: number, ry: number, rz: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.SphereGeometry(1, 12, 9).scale(rx, ry, rz).translate(x, y, z);
    const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const smooth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    /** Parts that move together are one mesh. */
    const attach = (parent: THREE.Object3D, material: THREE.Material, ...pieces: Piece[]): void => {
      const mesh = new THREE.Mesh(mergePieces(...pieces), material);
      mesh.castShadow = true;
      parent.add(mesh);
    };

    this.group.add(this.bodyPivot);

    const buildLeg = (x: number, knee: THREE.Group): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.88, 0);
      attach(pivot, cloth, [tube(0.096, 0.077, 0.45, -0.215), jeans], [box(0.008, 0.4, 0.014, Math.sign(x) * 0.084, -0.2, 0), 0x55647a]);
      knee.position.y = -0.43;
      attach(knee, cloth, [oval(0.077, 0.07, 0.077, 0, 0, 0), jeans], [tube(0.075, 0.061, 0.36, -0.18), jeans], [tube(0.068, 0.068, 0.045, -0.35), 0x3a475a]);
      // Boots with a shaft, toe cap, laces and a rubber sole
      attach(knee, smooth,
        [tube(0.058, 0.06, 0.1, -0.37), 0x4a3222],
        [box(0.104, 0.06, 0.15, 0, -0.4, 0.005), 0x4a3222], [oval(0.055, 0.044, 0.085, 0, -0.402, 0.095), 0x54392a],
        [box(0.114, 0.022, 0.265, 0, -0.438, 0.05), 0x17130f],
        ...[0.045, 0.068, 0.091].map((z): Piece => [box(0.056, 0.009, 0.01, 0, -0.366 - (z - 0.045) * 0.25, z), 0xc9b48c])
      );
      pivot.add(knee);
      return pivot;
    };
    // He looks along +Z, so his left is at +X
    this.leftLegPivot = buildLeg(0.105, this.leftKnee);
    this.rightLegPivot = buildLeg(-0.105, this.rightKnee);
    this.bodyPivot.add(this.leftLegPivot, this.rightLegPivot);

    const flat = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => geometry.scale(1.12, 1, 0.72);
    attach(this.bodyPivot, cloth,
      [flat(tube(0.19, 0.18, 0.17, 0.9)), jeans],
      // Back pockets
      ...[-1, 1].map((side): Piece => [box(0.1, 0.1, 0.012, side * 0.085, 0.89, -0.128), 0x212a36]),
      [flat(tube(0.193, 0.193, 0.036, 0.972)), 0x3a2618], [box(0.046, 0.034, 0.014, 0, 0.972, 0.141), 0xc8b27a],
      // White tee, seen between the open halves of the shirt
      [flat(tube(0.207, 0.182, 0.5, 1.23, 16)), 0xece7dc],
      [new THREE.TorusGeometry(0.082, 0.012, 6, 16).rotateX(Math.PI / 2 + 0.28).translate(0, 1.535, 0.012), 0xd9d3c6]
    );
    attach(this.bodyPivot, cloth,
      // The shirt goes round the back and leaves a gap of about 60° in front
      [flat(new THREE.CylinderGeometry(0.226, 0.206, 0.6, 22, 1, true, 0.42, Math.PI * 2 - 0.84).translate(0, 1.2, 0)), jacket],
      [flat(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 22, 1, true, 0.42, Math.PI * 2 - 0.84).translate(0, 0.915, 0)), seam],
      [oval(0.262, 0.092, 0.152, 0, 1.482, -0.012), jacket],
      ...[-1, 1].flatMap((side): Piece[] => [
        // Edge with buttons, collar wing, chest pocket with a flap
        [box(0.026, 0.6, 0.014, 0, 0, 0).rotateX(-0.03).translate(side * 0.1, 1.2, 0.147), seam],
        [box(0.085, 0.022, 0.1, 0, 0, 0).rotateX(0.75).rotateZ(side * -0.5).translate(side * 0.07, 1.532, 0.088), seam],
        [box(0.085, 0.095, 0.012, 0, 0, 0).rotateY(side * 0.45).translate(side * 0.152, 1.33, 0.134), jacket], [box(0.09, 0.03, 0.018, 0, 0, 0).rotateY(side * 0.45).translate(side * 0.152, 1.376, 0.134), seam],
      ]),
      ...[1.4, 1.28, 1.16, 1.04].map((y): Piece => [box(0.014, 0.014, 0.01, 0.1, y, 0.154 - (1.4 - y) * 0.03), 0xc9b48c]),
      [new THREE.TorusGeometry(0.088, 0.026, 6, 14, Math.PI * 1.3).rotateZ(Math.PI * 0.85).rotateX(-Math.PI / 2).translate(0, 1.548, -0.004), seam]
    );

    // Head with the same face as everybody else, short hair, sideburns and a day's stubble
    this.head.position.y = 1.6;
    this.bodyPivot.add(this.head);
    const tinted = (geometry: THREE.BufferGeometry, color: number, roughness: number): void => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness }));
      mesh.castShadow = true;
      this.head.add(mesh);
    };
    tinted(headGeometry(), skin, 0.6);
    tinted(faceGeometry(), 0xffffff, 0.35);
    tinted(browsGeometry(), hair, 0.9);
    const cap = (r: number, theta: number, tilt: number, y: number, z: number): THREE.BufferGeometry =>
      new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, theta).scale(0.95, 1.06, 1.02).rotateX(tilt).translate(0, y, z);
    tinted(mergePieces(
      [cap(0.142, Math.PI * 0.56, -0.66, 0.14, -0.012)],
      // More volume on top, combed back from the forehead
      [oval(0.104, 0.05, 0.1, 0.006, 0.248, 0.018)],
      ...[-1, 1].map((side): Piece => [oval(0.012, 0.034, 0.02, side * 0.116, 0.132, 0.02)])
    ), hair, 0.92);
    // Sunglasses pushed up into the hair
    const lens = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.7 });
    attach(this.head, lens,
      ...[-1, 1].map((side): Piece => [new THREE.CylinderGeometry(0.031, 0.031, 0.01, 14).scale(1.2, 1, 0.85).rotateX(0.62).translate(side * 0.044, 0.283, 0.088), 0x15181c]),
      [box(0.03, 0.007, 0.01, 0, 0.29, 0.088), 0x15181c]
    );

    const buildArm = (x: number, elbow: THREE.Group): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.46, 0);
      attach(pivot, cloth, [oval(0.074, 0.074, 0.074, 0, -0.005, 0), jacket], [tube(0.07, 0.06, 0.28, -0.14), jacket]);
      elbow.position.y = -0.28;
      const outside = Math.sign(x);
      attach(elbow, cloth, [oval(0.06, 0.056, 0.06, 0, 0, 0), jacket], [tube(0.062, 0.059, 0.07, -0.035), jacket], [tube(0.065, 0.064, 0.035, -0.078), seam]);
      attach(elbow, smooth,
        [tube(0.05, 0.036, 0.19, -0.17), skin],
        [oval(0.026, 0.045, 0.04, 0, -0.295, 0.002), skin],
        ...[-0.026, -0.009, 0.008, 0.025].map((z): Piece => [box(0.018, 0.062, 0.0145, 0, 0, 0).rotateZ(outside * 0.14).translate(outside * -0.002, -0.352 + Math.abs(z) * 0.3, z), skin]),
        [box(0.017, 0.052, 0.017, 0, 0, 0).rotateX(-0.55).translate(0, -0.306, 0.049), skin],
        // Wristwatch on the left
        ...(outside > 0 ? ([[tube(0.041, 0.04, 0.022, -0.238), 0x2a1c12], [box(0.012, 0.032, 0.032, 0.042, -0.238, 0), 0xc9ccd0]] as Piece[]) : [])
      );
      pivot.add(elbow);
      return pivot;
    };
    this.leftArmPivot = buildArm(0.285, this.leftElbow);
    this.rightArmPivot = buildArm(-0.285, this.rightElbow);
    this.bodyPivot.add(this.leftArmPivot, this.rightArmPivot);
  }

  /** Bends knees and elbows; each knee gives way while its leg swings forwards. */
  private bend(left: number, right: number, elbows: number, ease = 1): void {
    this.leftKnee.rotation.x += (left - this.leftKnee.rotation.x) * ease;
    this.rightKnee.rotation.x += (right - this.rightKnee.rotation.x) * ease;
    for (const elbow of [this.leftElbow, this.rightElbow]) elbow.rotation.x += (elbows - elbow.rotation.x) * ease;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  /** Puts the player somewhere else at once, standing still. */
  public placeAt(x: number, y: number, z: number, yaw: number): void {
    this.position.set(x, y, z);
    this.yaw = yaw;
    this.velocityY = 0;
    this.grounded = true;
    this.speed = 0;
    this.group.position.copy(this.position);
    this.group.rotation.y = yaw;
  }

  public reset(): void {
    this.position.set(10.5, 0, 72.5);
    this.yaw = Math.PI;
    this.velocityY = 0;
    this.grounded = true;
    this.speed = 0;
    this.walkPhase = 0;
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

    const maxSpeed = sprint ? 8.2 : 4.4;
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
        this.velocityY = 0;
        this.grounded = true;
      }
    } else {
      this.position.y += (groundY - this.position.y) * Math.min(1, dt * 18);
    }

    if (this.speed > 0.25 && this.grounded) {
      this.walkPhase += dt * (sprint ? 14.5 : 9.5);
      const amp = sprint ? 0.78 : 0.48;
      this.leftLegPivot.rotation.x = Math.sin(this.walkPhase) * amp;
      this.rightLegPivot.rotation.x = -Math.sin(this.walkPhase) * amp;
      this.leftArmPivot.rotation.x = -Math.sin(this.walkPhase) * amp * 0.8;
      this.rightArmPivot.rotation.x = Math.sin(this.walkPhase) * amp * 0.8;
      const flex = sprint ? 1.35 : 0.72;
      this.bend(Math.max(0, -Math.cos(this.walkPhase)) * flex + 0.06, Math.max(0, Math.cos(this.walkPhase)) * flex + 0.06, sprint ? -1.35 : -0.32, 0.6);
      this.head.rotation.set(sprint ? -0.1 : 0, 0, 0);
      this.bodyPivot.position.y = Math.abs(Math.cos(this.walkPhase)) * (sprint ? 0.065 : 0.03) - (sprint ? 0.03 : 0.015);
      this.bodyPivot.rotation.x = sprint ? 0.14 : 0.04;
    } else if (!this.grounded) {
      this.leftLegPivot.rotation.x = 0.35;
      this.rightLegPivot.rotation.x = -0.25;
      this.leftArmPivot.rotation.x = -0.45;
      this.rightArmPivot.rotation.x = -0.45;
      this.bend(0.9, 0.35, -0.7, 0.3);
      this.bodyPivot.position.y = 0;
      this.bodyPivot.rotation.x = 0.06;
    } else {
      const t = performance.now() * 0.0022;
      this.leftLegPivot.rotation.x *= 0.8;
      this.rightLegPivot.rotation.x *= 0.8;
      this.leftArmPivot.rotation.x *= 0.8;
      this.rightArmPivot.rotation.x *= 0.8;
      this.bend(0, 0, -0.16, 0.2);
      // Looks around while waiting
      this.head.rotation.set(Math.sin(t * 0.31) * 0.05, Math.sin(t * 0.23) * 0.35, 0);
      this.leftArmPivot.rotation.z = 0.07 - Math.sin(t) * 0.015;
      this.rightArmPivot.rotation.z = -0.07 + Math.sin(t) * 0.015;
      this.bodyPivot.position.y = Math.sin(t) * 0.01;
      this.bodyPivot.rotation.x *= 0.85;
    }

    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
  }
}
