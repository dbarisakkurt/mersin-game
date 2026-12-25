import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import type { SignalColor } from '../layout';
import { addBoxCollider, markAnimated, partBox, partCylinder } from './common';

export interface TrafficLightLamps {
  red: THREE.MeshStandardMaterial;
  yellow: THREE.MeshStandardMaterial;
  green: THREE.MeshStandardMaterial;
}

const lampMaterial = (emissive: number): THREE.MeshStandardMaterial =>
  markAnimated(
    new THREE.MeshStandardMaterial({ color: 0x222222, emissive, emissiveIntensity: 0.06, roughness: 0.3 })
  );

/** Lamp materials; share one set between lights that always show the same colour. */
export function createTrafficLightLamps(): TrafficLightLamps {
  return { red: lampMaterial(0xff2a1e), yellow: lampMaterial(0xffa51e), green: lampMaterial(0x2ee66b) };
}

export function setTrafficLight(lamps: TrafficLightLamps, color: SignalColor): void {
  for (const name of ['red', 'yellow', 'green'] as const) {
    lamps[name].emissiveIntensity = name === color ? 2.6 : 0.06;
  }
}

const poleMat = new THREE.MeshStandardMaterial({ color: 0x2e3438, roughness: 0.5, metalness: 0.6 });
const housingMat = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.6 });
const borderMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.6 });
const buttonBoxMat = new THREE.MeshStandardMaterial({ color: 0xf0c23c, roughness: 0.55 });

/** Traffic light on a pole. The lamps face +Z before rotation. */
export function buildTrafficLight(
  scene: THREE.Object3D,
  x: number,
  z: number,
  rotY: number,
  lamps: TrafficLightLamps,
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'traffic-light';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  partCylinder(group, 0.14, 0.18, 5.6, poleMat, 0, 2.8, 0, 8);
  partCylinder(group, 0.28, 0.32, 0.18, poleMat, 0, 0.09, 0, 10);
  // White-edged back plate keeps the head readable against dark buildings
  partBox(group, 1.0, 2.1, 0.04, borderMat, 0, 5.15, 0.14, false);
  partBox(group, 0.88, 1.98, 0.05, housingMat, 0, 5.15, 0.15, false);
  partBox(group, 0.62, 1.7, 0.5, housingMat, 0, 5.15, 0);
  // Pedestrian push button
  partBox(group, 0.2, 0.32, 0.14, buttonBoxMat, 0, 1.15, 0.2, false);
  partBox(group, 0.09, 0.09, 0.03, housingMat, 0, 1.15, 0.28, false);

  for (const [mat, y] of [[lamps.red, 0.52], [lamps.yellow, 0], [lamps.green, -0.52]] as const) {
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.21, 16), mat);
    lamp.name = 'traffic-light-lamp';
    lamp.position.set(0, 5.15 + y, 0.26);
    group.add(lamp);
    partBox(group, 0.56, 0.08, 0.42, housingMat, 0, 5.41 + y, 0.36, false).rotation.x = 0.35;
  }

  scene.add(group);
  addBoxCollider(colliders, x, z, 0.7, 0.7, 'traffic light');
  return group;
}
