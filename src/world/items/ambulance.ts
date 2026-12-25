import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { collapseByMaterial, partBox, partCylinder, partSphere } from './common';
import { emergencyBlue, emergencyRed } from './emergencyLights';
import {
  addAxles,
  addHeadLights,
  addLicensePlate,
  addTailLights,
  addVehicleCollider,
  createGlassMaterial,
  createWheelMaterials,
} from './vehicleKit';

export function buildAmbulance(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ambulance';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const white = new THREE.MeshStandardMaterial({ color: 0xf2f0e9, roughness: 0.36, metalness: 0.2 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc8342c, roughness: 0.45, metalness: 0.16 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x262c31, roughness: 0.5, metalness: 0.4 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa0a8ac, roughness: 0.32, metalness: 0.76 });
  const glass = createGlassMaterial(0x1a3441);
  const tire = createWheelMaterials();
  const head = new THREE.MeshStandardMaterial({ color: 0xfff5da, emissive: 0xffe4a8, emissiveIntensity: 0.9, roughness: 0.3 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xc72e2e, emissive: 0xa51f1f, emissiveIntensity: 0.75, roughness: 0.4 });
  const redLight = emergencyRed;
  const blueLight = emergencyBlue;
  const amber = new THREE.MeshStandardMaterial({ color: 0xf0a32f, emissive: 0xdd8918, emissiveIntensity: 0.8, roughness: 0.4 });
  const green = new THREE.MeshStandardMaterial({ color: 0x2f8a58, roughness: 0.5 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c43d, roughness: 0.55 });

  const length = 5.65;
  const width = 2.06;
  const halfL = length / 2;
  partBox(group, length, 0.3, width, dark, 0, 0.72, 0);
  partBox(group, 2.0, 2.12, width, white, 1.74, 1.85, 0);
  partBox(group, 2.02, 0.42, width + 0.02, white, 1.74, 0.98, 0);
  // Cab front / windscreen
  const hood = partBox(group, 0.8, 0.55, width - 0.14, white, 2.46, 1.2, 0);
  hood.rotation.z = -0.1;
  partBox(group, 0.08, 0.92, width - 0.26, glass, 2.74, 2.0, 0, false);
  for (const side of [-1, 1]) {
    partBox(group, 1.05, 0.72, 0.06, glass, 1.82, 2.02, side * (width / 2 + 0.01), false);
    partBox(group, 0.32, 0.12, 0.14, white, 1.86, 2.42, side * (width / 2 + 0.02), false);
    partBox(group, 0.2, 0.32, 0.12, dark, 2.58, 2.0, side * 1.16);
    partBox(group, 0.08, 0.52, 0.08, dark, 2.48, 1.9, side * 1.02, false);
  }
  partBox(group, 1.95, 0.16, width - 0.18, white, 1.74, 2.95, 0);
  partBox(group, 1.1, 0.22, 1.25, white, 1.2, 3.06, 0, false);
  // Box body
  partBox(group, 3.62, 2.48, width, white, -1.0, 1.93, 0);
  partBox(group, 3.65, 0.32, width + 0.02, red, -1.0, 1.24, 0, false);
  partBox(group, 3.65, 0.22, width + 0.02, red, -1.0, 2.92, 0, false);
  partBox(group, 3.65, 0.1, width + 0.02, steel, -1.0, 0.74, 0, false);
  // Roof vents and light bar
  partBox(group, 1.45, 0.26, 1.15, white, -1.2, 3.28, 0);
  partBox(group, 0.9, 0.1, 0.8, dark, -1.2, 3.44, 0, false);
  partBox(group, 0.95, 0.2, 0.92, new THREE.MeshStandardMaterial({ color: 0x5b81a1, roughness: 0.16, metalness: 0.28 }), -1.2, 3.39, 0, false);
  partBox(group, 0.18, 0.1, 1.5, dark, 1.74, 3.04, 0);
  for (const side of [-1, 1]) {
    partBox(group, 0.24, 0.14, 0.62, side < 0 ? redLight : blueLight, 1.74, 3.13, side * 0.42, false);
    partCylinder(group, 0.07, 0.085, 0.65, steel, -2.82, 0.55, side * 0.68, 8).rotation.x = Math.PI / 2;
  }
  // Side graphics
  const signTex = createSignTexture('112 ACİL', 'MERSİN SAĞLIK', '#f2f0e9', '#c8342c', '#c8342c');
  for (const side of [-1, 1]) {
    partBox(group, 3.05, 0.68, 0.035, white, -1.0, 2.22, side * (width / 2 + 0.03), false);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.64), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }));
    sign.position.set(-1.0, 2.22, side * (width / 2 + 0.055));
    sign.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(sign);
    const crossH = partBox(group, 0.58, 0.17, 0.04, red, -1.75, 1.62, side * (width / 2 + 0.035), false);
    const crossV = partBox(group, 0.17, 0.58, 0.04, red, -1.75, 1.62, side * (width / 2 + 0.035), false);
    crossH.castShadow = false;
    crossV.castShadow = false;
    partBox(group, 0.88, 1.88, 0.055, dark, -2.42, 1.9, side * (width / 2 + 0.02), false);
    partBox(group, 0.78, 1.78, 0.06, white, -2.42, 1.9, side * (width / 2 + 0.035), false);
    partCylinder(group, 0.045, 0.045, 0.5, dark, -2.72, 2.02, side * (width / 2 + 0.08), 8);
    partBox(group, 0.49, 0.64, 0.06, glass, -2.42, 2.06, side * (width / 2 + 0.07), false);
    partBox(group, 0.65, 0.07, 0.12, yellow, -2.42, 0.6, side * 1.07, false);
    partBox(group, 0.52, 0.16, 0.07, amber, -2.7, 1.72, side * 1.06, false);
    // Mirror
    partBox(group, 0.12, 0.38, 0.22, dark, 2.58, 2.14, side * 1.18);
    partBox(group, 0.07, 0.14, 0.07, dark, 2.45, 2.04, side * 1.08, false);
  }
  // Rear doors, windows, stripe, step, tail lights, bumper
  partBox(group, 0.1, 2.22, width - 0.3, white, -2.83, 1.9, 0);
  for (const side of [-1, 1]) {
    partBox(group, 0.05, 0.72, 0.62, glass, -2.9, 2.24, side * 0.48, false);
    partBox(group, 0.05, 0.24, 0.62, red, -2.9, 1.56, side * 0.48, false);
    partBox(group, 0.04, 0.56, 0.09, dark, -2.88, 1.85, side * 0.04, false);
    partBox(group, 0.08, 0.4, 0.22, tail, -2.87, 1.2, side * 0.9, false);
    partBox(group, 0.08, 0.18, 0.22, amber, -2.87, 1.64, side * 0.9, false);
  }
  partBox(group, 0.34, 0.2, width - 0.08, dark, -2.97, 0.6, 0);
  partBox(group, 0.42, 0.07, 1.05, steel, -3.05, 0.5, 0, false);
  // Front bumper, grille, lights
  partBox(group, 0.22, 0.28, width + 0.05, dark, halfL + 0.02, 0.58, 0);
  partBox(group, 0.06, 0.28, 1.0, dark, halfL + 0.13, 0.88, 0, false);
  for (let i = 0; i < 4; i++) partBox(group, 0.04, 0.045, 0.85, steel, halfL + 0.165, 0.78 + i * 0.07, 0, false);
  for (const side of [-1, 1]) {
    partBox(group, 0.13, 0.19, 0.36, head, halfL - 0.045, 0.98, side * 0.68, false);
    partBox(group, 0.06, 0.18, 0.26, amber, halfL - 0.045, 0.72, side * 0.72, false);
  }
  partSphere(group, 0.08, green, 2.31, 1.46, 0, 8, 6);

  addAxles(group, 3.15, 0.92, 0.4, 0.26, tire);
  addHeadLights(group, halfL + 0.02, 0.68, 0.98, head, 0.32, 0.18);
  addTailLights(group, 2.89, 0.9, 1.2, tail, 0.22, 0.4);
  addLicensePlate(group, halfL + 0.15, 0.6, 0, Math.PI / 2, '33 ACİL 112');
  addLicensePlate(group, -3.14, 0.61, 0, -Math.PI / 2, '33 ACİL 112');

  collapseByMaterial(group);
  scene.add(group);
  addVehicleCollider(colliders, x, z, 6.1, 2.25, rotY, 'ambulance', { plate: '33 ACİL 112', vehicle: 'ambulance' });
  return group;
}
