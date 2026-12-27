/** Draws everybody in the city with one instanced mesh per body part. */
import * as THREE from 'three';
import { createContactShadowTexture } from '../../world/textures';
import { browsGeometry, faceGeometry, headGeometry, mergePieces, moustacheGeometry, type Piece } from './head';
import type { Look } from './look';
import { HIP_HEIGHT, type Pose } from './pose';

export type Prop = 'phone' | 'tea' | 'beer' | 'rod' | 'cane' | 'stroller' | 'rope';

export interface Figure {
  x: number;
  y: number;
  z: number;
  /** 0 faces south (+Z). */
  yaw: number;
  look: Look;
  pose: Pose;
  prop?: Prop;
}

const THIGH = 0.43;
const UPPER_ARM = 0.28;
const SHOULDER_Y = 1.46 - HIP_HEIGHT;
const HEAD_Y = 1.6 - HIP_HEIGHT;

const merge = mergePieces;
const cylinder = (top: number, bottom: number, h: number, x: number, y: number, z: number, sides = 8): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const ball = (r: number, w = 10, h = 8, theta = Math.PI): THREE.BufferGeometry => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, theta);

/** Body parts, each modelled around the joint it turns on. */
const PARTS = {
  torso: (): THREE.BufferGeometry => merge(
    // Waist, chest and sloping shoulders in one piece
    [new THREE.LatheGeometry(
      ([[0.172, 0.95], [0.178, 1.04], [0.2, 1.22], [0.212, 1.36], [0.208, 1.44], [0.176, 1.5], [0.11, 1.545], [0.05, 1.565]] as const).map(([r, y]) => new THREE.Vector2(r, y - HIP_HEIGHT)), 14
    ).scale(1.12, 1, 0.68)],
    // Collar, button strip, buttons and a chest pocket, in darker shades of the cloth
    [new THREE.TorusGeometry(0.078, 0.017, 5, 12).rotateX(Math.PI / 2 + 0.22).translate(0, 1.565 - HIP_HEIGHT, 0.004), 0xc9c9c9],
    ...[-1, 1].map((side): Piece => [box(0.055, 0.018, 0.062, 0, 0, 0).rotateZ(side * -0.5).rotateX(0.75).translate(side * 0.042, 1.535 - HIP_HEIGHT, 0.098), 0xb8b8b8]),
    [box(0.03, 0.4, 0.012, 0, 0, 0).rotateX(0.05).translate(0, 1.2 - HIP_HEIGHT, 0.133), 0xcfcfcf],
    ...[1.38, 1.28, 1.18, 1.08].map((y): Piece => [box(0.011, 0.011, 0.008, 0, y - HIP_HEIGHT, 0.145 - (1.38 - y) * 0.045), 0x6a6a6a]),
    [box(0.075, 0.075, 0.01, 0, 0, 0).rotateY(0.3).translate(0.095, 1.36 - HIP_HEIGHT, 0.131), 0xcfcfcf]
  ),
  pelvis: (): THREE.BufferGeometry => merge(
    [cylinder(0.185, 0.175, 0.18, 0, 0.02, 0, 10).scale(1.08, 1, 0.7)],
    [cylinder(0.189, 0.189, 0.034, 0, 0.092, 0, 12).scale(1.09, 1, 0.71), 0x4a4038],
    [box(0.04, 0.03, 0.012, 0, 0.092, 0.136), 0xffffff]
  ),
  thigh: (): THREE.BufferGeometry => merge([cylinder(0.09, 0.074, 0.45, 0, -0.215, 0)]),
  shin: (): THREE.BufferGeometry => merge([cylinder(0.072, 0.054, 0.4, 0, -0.18, 0)]),
  shoe: (): THREE.BufferGeometry => merge(
    [box(0.1, 0.062, 0.15, 0, -0.392, 0.002)],
    [ball(1, 8, 6).scale(0.052, 0.042, 0.085).translate(0, -0.4, 0.092)],
    // Sole and laces
    [box(0.108, 0.02, 0.25, 0, -0.434, 0.046), 0x8a8a8a],
    ...[0.05, 0.075].map((z): Piece => [box(0.05, 0.008, 0.01, 0, -0.358 - (z - 0.05) * 0.35, z), 0xcccccc])
  ),
  upperArm: (): THREE.BufferGeometry => merge([cylinder(0.062, 0.052, 0.28, 0, -0.15, 0, 8)], [ball(0.064, 8, 5, Math.PI / 2).translate(0, -0.012, 0)]),
  forearm: (): THREE.BufferGeometry => merge([cylinder(0.049, 0.04, 0.26, 0, -0.12, 0, 7)]),
  hand: (): THREE.BufferGeometry => merge(
    [ball(1, 7, 5).scale(0.028, 0.045, 0.042).translate(0, -0.275, 0.002)],
    // Fingers slightly bent, and the thumb in front
    ...[-0.026, -0.009, 0.008, 0.025].map((z): Piece => [box(0.018, 0.058, 0.0145, 0, 0, 0).rotateZ(0.12).translate(-0.002, -0.332 + Math.abs(z) * 0.3, z)]),
    [box(0.016, 0.05, 0.016, 0, 0, 0).rotateX(-0.55).translate(0, -0.288, 0.05)]
  ),
  head: headGeometry,
  /** Head with dots for eyes, for people too far away to see more. */
  farHead: (): THREE.BufferGeometry => merge(
    [ball(1, 9, 7).scale(0.112, 0.152, 0.13).translate(0, 0.128, 0.002)],
    [box(0.03, 0.045, 0.03, 0, 0.115, 0.132)],
    ...[-1, 1].map((side): Piece => [box(0.028, 0.016, 0.02, side * 0.043, 0.145, 0.118), 0x2a211c]),
    [cylinder(0.052, 0.06, 0.12, 0, -0.03, -0.01, 7)]
  ),
  face: faceGeometry,
  brows: browsGeometry,
  hair: (): THREE.BufferGeometry => merge([ball(0.143, 12, 8, Math.PI * 0.56).scale(0.96, 1.05, 1.02).rotateX(-0.6).translate(0, 0.139, -0.012)]),
  longHair: (): THREE.BufferGeometry => merge([box(0.23, 0.3, 0.07, 0, 0.02, -0.105)], [ball(0.115, 8, 6).scale(1, 1, 0.5).translate(0, -0.13, -0.105)]),
  bun: (): THREE.BufferGeometry => merge([ball(0.065, 8, 6).translate(0, 0.2, -0.14)]),
  moustache: moustacheGeometry,
  skirt: (): THREE.BufferGeometry => merge([cylinder(0.185, 0.29, 0.5, 0, -0.2, 0, 12).scale(1, 1, 0.85)]),
  backpack: (): THREE.BufferGeometry => merge([box(0.27, 0.36, 0.15, 0, 1.26 - HIP_HEIGHT, -0.21)], [box(0.2, 0.14, 0.05, 0, 1.17 - HIP_HEIGHT, -0.3)]),
  phone: (): THREE.BufferGeometry => merge([box(0.075, 0.15, 0.014, 0, -0.32, 0.03), 0x16191d]),
  tea: (): THREE.BufferGeometry => merge([cylinder(0.03, 0.022, 0.085, 0, -0.32, 0.05), 0xa5371a]),
  beer: (): THREE.BufferGeometry => merge([cylinder(0.04, 0.032, 0.14, 0, -0.32, 0.055), 0xe09a25], [cylinder(0.042, 0.041, 0.03, 0, -0.236, 0.055), 0xfff6e2]),
  rod: (): THREE.BufferGeometry => merge(
    [cylinder(0.006, 0.018, 3.6, 0, 1.4, 0, 5).rotateX(1.9).translate(0, -0.28, 0), 0x3a2a1c],
    [cylinder(0.035, 0.035, 0.05, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0.03, -0.3, 0.06), 0x9aa2a6]
  ),
  cane: (): THREE.BufferGeometry => merge([cylinder(0.014, 0.012, 0.78, 0, -0.66, 0.02, 6), 0x5a3a20]),
  rope: (): THREE.BufferGeometry => merge([new THREE.TorusGeometry(0.62, 0.012, 4, 22, Math.PI).scale(0.75, 1.45, 1), 0xd84f3c]),
  stroller: (): THREE.BufferGeometry => merge(
    [box(0.42, 0.24, 0.7, 0, 0.56, 0.95)],
    [ball(0.33, 10, 6, Math.PI / 2).scale(0.68, 1, 1).translate(0, 0.68, 0.82)],
    [box(0.44, 0.03, 0.03, 0, 0.98, 0.42), 0x22262a],
    ...[-1, 1].flatMap((side): Piece[] => [
      [box(0.025, 0.62, 0.025, 0, 0, 0).rotateX(-0.5).translate(side * 0.2, 0.72, 0.52), 0x8f979b],
      ...[0.68, 1.22].map((z): Piece => [new THREE.TorusGeometry(0.1, 0.028, 5, 10).rotateY(Math.PI / 2).translate(side * 0.23, 0.13, z), 0x1b1e20]),
      [box(0.025, 0.34, 0.025, side * 0.21, 0.3, 0.95), 0x8f979b],
    ])
  ),
} as const;
type Part = keyof typeof PARTS;
const PART_NAMES = Object.keys(PARTS) as Part[];

/** Two of these per person. */
const PAIRED = new Set<Part>(['thigh', 'shin', 'shoe', 'upperArm', 'forearm', 'hand']);
/** Too small for their shadow to be noticed. */
const SHADOWLESS = new Set<Part>(['shoe', 'hand', 'hair', 'face', 'brows', 'moustache', 'phone', 'tea', 'beer', 'bun']);

/** Metres from the camera within which faces are modelled. */
const FACE_DISTANCE = 22;

export class CrowdRenderer {
  private readonly viewer = { x: 0, z: 0 };
  private readonly meshes = new Map<Part, THREE.InstancedMesh>();
  private readonly shadows: THREE.InstancedMesh;
  private count = 0;

  private readonly root = new THREE.Matrix4();
  private readonly body = new THREE.Matrix4();
  private readonly chest = new THREE.Matrix4();
  private readonly joint = new THREE.Matrix4();
  private readonly end = new THREE.Matrix4();
  private readonly local = new THREE.Matrix4();
  private readonly euler = new THREE.Euler();
  private readonly color = new THREE.Color();
  private readonly size3 = new THREE.Vector3();

  constructor(scene: THREE.Scene, private readonly capacity = 180) {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    for (const part of PART_NAMES) {
      const mesh = new THREE.InstancedMesh(PARTS[part](), material, capacity * (PAIRED.has(part) ? 2 : 1));
      mesh.name = `people-${part}`;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = !SHADOWLESS.has(part);
      // They stand all around the camera, so one test for all of them is of no use
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.meshes.set(part, mesh);
    }
    this.shadows = this.buildShadows(scene);
  }

  private buildShadows(scene: THREE.Scene): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.68, 0.72).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, opacity: 0.55, depthWrite: false }),
      this.capacity
    );
    mesh.name = 'people-contact-shadow';
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }

  /** People drawn since `begin`. */
  public get size(): number {
    return this.count;
  }

  public begin(viewer: { x: number; z: number }): void {
    this.viewer.x = viewer.x;
    this.viewer.z = viewer.z;
    this.count = 0;
    for (const mesh of this.meshes.values()) mesh.count = 0;
    this.shadows.count = 0;
  }

  public finish(): void {
    for (const mesh of [...this.meshes.values(), this.shadows]) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private put(part: Part, matrix: THREE.Matrix4, color: number): void {
    const mesh = this.meshes.get(part);
    if (!mesh) return;
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count, this.color.setHex(color));
    mesh.count++;
  }

  /** `out` = `parent`, moved to a joint and turned there. */
  private at(out: THREE.Matrix4, parent: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry = 0, rz = 0): THREE.Matrix4 {
    this.local.makeRotationFromEuler(this.euler.set(rx, ry, rz)).setPosition(x, y, z);
    return out.multiplyMatrices(parent, this.local);
  }

  public draw({ x, y, z, yaw, look, pose, prop }: Figure): void {
    if (this.count >= this.capacity) return;
    this.count++;
    const { root, body, chest, joint, end } = this;
    root.makeRotationY(yaw).scale(this.size3.setScalar(look.scale)).setPosition(x, y, z);
    this.shadows.setMatrixAt(this.shadows.count++, this.at(joint, root, 0, 0.025, 0, 0));

    this.at(body, root, 0, HIP_HEIGHT + pose.lift, 0, 0);
    this.put('pelvis', body, look.skirt?.color ?? look.legs);
    const sitting = pose.thighL < -1;
    if (look.skirt) {
      const length = look.skirt.long ? 1.55 : 1;
      this.at(joint, body, 0, 0.02, sitting ? 0.05 : 0, sitting ? -1.45 : 0);
      this.local.makeScale(1, sitting ? 0.95 : length, sitting ? 0.6 : 1);
      this.put('skirt', joint.multiply(this.local), look.skirt.color);
    }
    for (const side of [-1, 1]) {
      const left = side > 0;
      this.at(joint, body, side * 0.1, 0, 0, left ? pose.thighL : pose.thighR);
      this.put('thigh', joint, look.legs);
      this.at(end, joint, 0, -THIGH, 0, left ? pose.kneeL : pose.kneeR);
      this.put('shin', end, look.shin);
      this.put('shoe', end, look.shoes);
    }

    this.at(chest, body, 0, 0, 0, pose.lean);
    this.put('torso', chest, look.top);
    if (look.backpack !== undefined) this.put('backpack', chest, look.backpack);
    for (const side of [-1, 1]) {
      const left = side > 0;
      this.at(joint, chest, side * 0.26, SHOULDER_Y, 0, left ? pose.armL : pose.armR, 0, side * (left ? pose.spreadL : pose.spreadR));
      this.put('upperArm', joint, look.top);
      this.at(end, joint, 0, -UPPER_ARM, 0, left ? pose.elbowL : pose.elbowR);
      this.put('forearm', end, look.forearm);
      this.put('hand', end, look.skin);
      if (!left && (prop === 'phone' || prop === 'tea' || prop === 'beer' || prop === 'cane' || prop === 'rod')) this.put(prop, end, 0xffffff);
    }
    if (prop === 'stroller') this.put('stroller', root, look.top);
    if (prop === 'rope') {
      // Passes under the feet whenever they are off the ground
      this.at(joint, root, 0, 1, 0.1, Math.asin(Math.min(1, pose.lift / 0.22)) * 2 + Math.PI / 2);
      this.put('rope', joint, 0xffffff);
    }

    this.at(joint, chest, 0, HEAD_Y, 0, pose.headNod, pose.headTurn);
    const near = Math.hypot(x - this.viewer.x, z - this.viewer.z) < FACE_DISTANCE;
    this.put(near ? 'head' : 'farHead', joint, look.skin);
    if (near) {
      this.put('face', joint, 0xffffff);
      this.put('brows', joint, look.hair);
    }
    if (near && look.moustache) this.put('moustache', joint, look.hair);
    this.put('hair', joint, look.hair);
    if (look.hairStyle === 'long') this.put('longHair', joint, look.hair);
    if (look.hairStyle === 'bun') this.put('bun', joint, look.hair);
  }
}
