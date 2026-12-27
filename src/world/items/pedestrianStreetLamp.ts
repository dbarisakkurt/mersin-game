import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { LAMP_BULB } from '../night';
import { collapseByMaterial, partBox, partCylinder, partSphere } from './common';

export function buildPedestrianStreetLamp(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  baseY = 0
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'pedestrian-street-lamp';
  group.position.set(x, baseY, z);
  group.rotation.y = rotY;

  const iron = new THREE.MeshStandardMaterial({ color: 0x1d2a2f, roughness: 0.46, metalness: 0.7 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb89454, roughness: 0.35, metalness: 0.76 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xfff1c8,
    roughness: 0.14,
    metalness: 0.06,
    emissive: 0xffd98a,
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 0.82,
  });
  const green = new THREE.MeshStandardMaterial({ color: 0x356040, roughness: 0.85 });
  const flowerPink = new THREE.MeshStandardMaterial({ color: 0xd05a7b, roughness: 0.78 });
  const flowerYellow = new THREE.MeshStandardMaterial({ color: 0xe6b943, roughness: 0.78 });
  const bannerRed = new THREE.MeshStandardMaterial({ color: 0xb53535, roughness: 0.76, side: THREE.DoubleSide });
  const bannerWhite = new THREE.MeshStandardMaterial({ color: 0xf2ede1, roughness: 0.8, side: THREE.DoubleSide });

  partCylinder(group, 0.3, 0.38, 0.16, iron, 0, 0.08, 0, 12);
  partCylinder(group, 0.2, 0.28, 0.3, iron, 0, 0.31, 0, 12);
  partCylinder(group, 0.085, 0.13, 4.15, iron, 0, 2.48, 0, 10);
  partCylinder(group, 0.14, 0.15, 0.1, brass, 0, 0.52, 0, 12);
  partCylinder(group, 0.12, 0.13, 0.08, brass, 0, 1.2, 0, 12);
  partCylinder(group, 0.11, 0.12, 0.08, brass, 0, 4.35, 0, 12);

  // Curved double arms
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 4.42, 0),
      new THREE.Vector3(side * 0.35, 4.75, 0),
      new THREE.Vector3(side * 0.82, 4.86, 0),
      new THREE.Vector3(side * 1.18, 4.68, 0),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.035, 6, false), iron);
    arm.castShadow = true;
    group.add(arm);
    partCylinder(group, 0.03, 0.04, 0.36, iron, side * 1.18, 4.52, 0, 8);
    partCylinder(group, 0.24, 0.14, 0.14, brass, side * 1.18, 4.34, 0, 12);
    const globe = partSphere(group, 0.23, glass, side * 1.18, 4.13, 0, 12, 10);
    globe.scale.y = 1.25;
    partCylinder(group, 0.14, 0.1, 0.1, brass, side * 1.18, 3.83, 0, 10);
    partSphere(group, 0.04, brass, side * 1.18, 4.56, 0, 6, 5);
  }

  // Hanging flower baskets
  for (const side of [-1, 1]) {
    partCylinder(group, 0.02, 0.02, 0.55, iron, side * 0.62, 4.45 - 0.28, 0, 6);
    const basket = partCylinder(group, 0.3, 0.2, 0.3, green, side * 0.62, 3.9, 0, 12);
    basket.castShadow = true;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      partSphere(group, 0.13, i % 2 === 0 ? flowerPink : flowerYellow, side * 0.62 + Math.cos(a) * 0.18, 4.1 + (i % 2) * 0.05, Math.sin(a) * 0.18, 7, 6);
    }
  }

  // Vertical pedestrian-zone banner
  partCylinder(group, 0.025, 0.025, 0.95, brass, 0.42, 2.95, 0, 6);
  partBox(group, 0.065, 0.98, 0.62, bannerRed, 0.45, 2.85, 0.28);
  partBox(group, 0.068, 0.38, 0.5, bannerWhite, 0.45, 3.12, 0.28, false);
  partBox(group, 0.068, 0.58, 0.62, bannerRed, 0.45, 2.58, 0.28, false);
  partBox(group, 0.62, 0.045, 0.045, brass, 0.45, 3.37, 0, false);

  collapseByMaterial(group);
  const bulbs = new THREE.Object3D();
  bulbs.name = LAMP_BULB;
  bulbs.position.y = 4.1;
  group.add(bulbs);
  scene.add(group);
  if (colliders) {
    colliders.push({ minX: x - 0.38, maxX: x + 0.38, minZ: z - 0.38, maxZ: z + 0.38, label: 'pedestrian lamp' });
  }
  return group;
}
