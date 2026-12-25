/** Barrier of a car park: closed until someone comes near, then the arm goes up and lets them through. */
import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { addBoxCollider, collapseVertexColored, partBox } from './common';

/** The arm goes up for anyone within this many metres. */
const REACH = 19;
const OPEN_ANGLE = 1.4;
/** Radians per second. */
const SPEED = 2.4;
/** From this angle on one can pass below. */
const PASSABLE = 0.9;

interface ParkingGate {
  arm: THREE.Object3D;
  collider: BoxCollider;
  angle: number;
  /** World position, known once the city is complete. */
  centre: THREE.Vector3 | null;
  width: number;
}
const gates: ParkingGate[] = [];

/** A gate across a lane `width` metres wide that runs along X, with the middle of the lane at (x, z). */
export function buildParkingGate(scene: THREE.Object3D, x: number, z: number, width: number, colliders: BoxCollider[]): THREE.Group {
  const paint = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color });
  const [yellow, dark, red, white, screen] = [paint(0xf2c230), paint(0x2c3338), paint(0xd2332c), paint(0xf4f1e7), paint(0x9fd3e6)];
  const hinge = -width / 2 - 0.35;

  const gate = new THREE.Group();
  gate.name = 'parking-gate';
  gate.position.set(x, 0, z);
  // Housing of the motor, the rest for the arm, and the ticket machine before the arm on the driver's side
  partBox(gate, 0.5, 1.15, 0.5, yellow, 0, 0.575, hinge);
  partBox(gate, 0.56, 0.08, 0.56, dark, 0, 1.19, hinge);
  partBox(gate, 0.14, 0.98, 0.14, dark, 0, 0.49, -hinge);
  partBox(gate, 0.45, 1.35, 0.4, yellow, -3.4, 0.675, hinge);
  partBox(gate, 0.3, 0.3, 0.04, screen, -3.4, 1.1, hinge + 0.21, false);
  partBox(gate, 0.2, 0.05, 0.05, dark, -3.4, 0.8, hinge + 0.21, false);
  collapseVertexColored(gate, 0.5, 0.1);

  const arm = new THREE.Group();
  arm.name = 'parking-gate-arm';
  arm.position.set(0, 1.05, hinge);
  const pieces = 8;
  const piece = (width + 0.75) / pieces;
  for (let i = 0; i < pieces; i++) partBox(arm, 0.09, 0.13, piece, i % 2 ? white : red, 0.3, 0, (i + 0.5) * piece);
  collapseVertexColored(arm, 0.5, 0.1);
  gate.add(arm);
  scene.add(gate);

  addBoxCollider(colliders, x, z + hinge, 0.6, 0.6, 'parking gate');
  addBoxCollider(colliders, x, z - hinge, 0.3, 0.3, 'parking gate');
  addBoxCollider(colliders, x - 3.4, z + hinge, 0.5, 0.5, 'ticket machine');
  // Turned and moved with the group by `placeTurned`, which copies colliders; found again by its label
  addBoxCollider(colliders, x + 0.3, z, 0.2, width, armLabel(gates.length));
  gates.push({ arm, collider: colliders[colliders.length - 1], angle: 0, centre: null, width });
  return gate;
}

const armLabel = (index: number): string => `parking gate arm ${index + 1}`;

/** Looks up the final colliders of the arms, after everything has been placed. */
export function connectParkingGates(colliders: readonly BoxCollider[]): void {
  gates.forEach((gate, i) => {
    gate.collider = colliders.find(({ label }) => label === armLabel(i)) ?? gate.collider;
  });
}

export function updateParkingGates(dt: number, visitor: { x: number; z: number }): void {
  for (const gate of gates) {
    gate.centre ??= gate.arm.localToWorld(new THREE.Vector3(0, 0, gate.width / 2));
    const near = Math.hypot(gate.centre.x - visitor.x, gate.centre.z - visitor.z) < REACH;
    const target = near ? OPEN_ANGLE : 0;
    if (gate.angle === target) continue;
    const step = SPEED * dt;
    gate.angle += Math.max(-step, Math.min(step, target - gate.angle));
    gate.arm.rotation.x = -gate.angle;
    // Colliders count only between these heights
    gate.collider.minY = gate.angle > PASSABLE ? Infinity : undefined;
  }
}
