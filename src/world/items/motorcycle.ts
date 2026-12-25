import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { collapseByMaterial, partBox, partCylinder, partSphere } from './common';
import { addVehicleCollider, createWheelMaterials } from './vehicleKit';

export function buildMotorcycle(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  color = 0x287b93
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'motorcycle';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22282c, roughness: 0.55, metalness: 0.45 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa0a8ac, roughness: 0.3, metalness: 0.8 });
  const tire = createWheelMaterials();
  const seat = new THREE.MeshStandardMaterial({ color: 0x202426, roughness: 0.86 });
  const head = new THREE.MeshStandardMaterial({ color: 0xfff2ce, emissive: 0xffe2a0, emissiveIntensity: 0.9, roughness: 0.3 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xc82d2d, emissive: 0xa31f1f, emissiveIntensity: 0.8, roughness: 0.4 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xe8b735, roughness: 0.56 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf08b2e, roughness: 0.58 });
  const mirror = new THREE.MeshStandardMaterial({ color: 0x9fb9c2, roughness: 0.08, metalness: 0.78 });

  const wheelR = 0.32;
  for (const wx of [-0.7, 0.7]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.12, 20), tire.tire);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, wheelR, 0);
    wheel.castShadow = true;
    group.add(wheel);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.135, 12), tire.rim);
    rim.rotation.x = Math.PI / 2;
    rim.position.copy(wheel.position);
    group.add(rim);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.145, 10), steel);
    disc.rotation.x = Math.PI / 2;
    disc.position.copy(wheel.position);
    group.add(disc);
    // Spokes
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spoke = partBox(group, 0.06, 0.27, 0.04, tire.hub, wx + Math.cos(a) * 0.11, wheelR + Math.sin(a) * 0.11, 0, false);
      spoke.rotation.z = a + Math.PI / 2;
    }
  }
  // Front fork and fender
  for (const side of [-1, 1]) {
    const fork = partCylinder(group, 0.025, 0.03, 0.78, steel, 0.62, 0.63, side * 0.1, 8);
    fork.rotation.z = -0.32;
    const lower = partCylinder(group, 0.035, 0.04, 0.38, dark, 0.7, 0.45, side * 0.1, 8);
    lower.rotation.z = -0.32;
  }
  const fender = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.045, 6, 16, Math.PI * 0.86), paint);
  fender.rotation.x = Math.PI / 2;
  fender.rotation.z = Math.PI * 0.08;
  fender.position.set(0.7, wheelR, 0);
  fender.castShadow = true;
  group.add(fender);
  // Frame, engine, exhaust, swingarm
  partBox(group, 1.1, 0.09, 0.16, dark, -0.05, 0.66, 0);
  partBox(group, 0.62, 0.42, 0.38, steel, -0.12, 0.48, 0);
  for (let i = 0; i < 4; i++) partBox(group, 0.44, 0.04, 0.42, dark, -0.12, 0.35 + i * 0.09, 0, false);
  const tank = partBox(group, 0.62, 0.34, 0.42, paint, 0.22, 0.86, 0);
  tank.rotation.z = -0.08;
  partBox(group, 0.2, 0.17, 0.26, paint, 0.5, 0.78, 0, false).rotation.z = -0.36;
  const seatBlock = partBox(group, 0.66, 0.12, 0.33, seat, -0.36, 0.88, 0);
  seatBlock.rotation.z = 0.04;
  partBox(group, 0.44, 0.11, 0.3, seat, -0.9, 0.96, 0);
  for (const side of [-1, 1]) {
    const swing = partBox(group, 0.72, 0.065, 0.055, dark, -0.5, 0.45, side * 0.16);
    swing.rotation.z = 0.1;
    const shock = partCylinder(group, 0.035, 0.04, 0.55, orange, -0.36, 0.63, side * 0.17, 8);
    shock.rotation.z = 0.32;
    const exhaust = partCylinder(group, 0.06, 0.075, 0.95, steel, -0.38, 0.34, side * 0.27, 10);
    exhaust.rotation.z = 0.08;
    partCylinder(group, 0.08, 0.075, 0.2, dark, -0.88, 0.37, side * 0.27, 10).rotation.z = 0.08;
  }
  // Rear rack, top case with delivery branding, tail light, plate
  partBox(group, 0.52, 0.05, 0.3, dark, -1.02, 1.02, 0);
  partBox(group, 0.55, 0.5, 0.56, boxMat, -1.06, 1.28, 0);
  partBox(group, 0.57, 0.1, 0.58, dark, -1.06, 1.46, 0, false);
  partBox(group, 0.06, 0.24, 0.38, orange, -1.335, 1.26, 0, false);
  partBox(group, 0.06, 0.16, 0.28, tail, -0.97, 0.72, 0, false);
  partBox(group, 0.04, 0.13, 0.5, dark, -1.27, 1.04, 0, false);
  const plateTex = createSignTexture('33 MTR 07', 'MERSİN', '#f2efe4', '#1a1d20', '#1d3b7a');
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.15), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5 }));
  plate.position.set(-1.32, 0.93, 0);
  plate.rotation.y = -Math.PI / 2;
  group.add(plate);
  const boxSign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshStandardMaterial({
    map: createSignTexture('MERSİN KURYE', 'HIZLI TESLİMAT', '#e8b735', '#1e2b35', '#f08b2e'),
    roughness: 0.46,
  }));
  for (const side of [-1, 1]) {
    const face = boxSign.clone();
    face.position.set(-1.06, 1.27, side * 0.285);
    face.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(face);
  }
  // Handlebar, grips, levers, mirrors, headlamp, indicators
  partCylinder(group, 0.025, 0.025, 0.66, steel, 0.48, 1.06, 0, 8).rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    partCylinder(group, 0.035, 0.035, 0.16, seat, 0.48, 1.06, side * 0.29, 8).rotation.x = Math.PI / 2;
    const stem = partCylinder(group, 0.012, 0.015, 0.32, steel, 0.48, 1.22, side * 0.3, 6);
    stem.rotation.z = -0.2;
    const stem2 = partCylinder(group, 0.012, 0.012, 0.2, steel, 0.45, 1.35, side * 0.36, 6);
    stem2.rotation.x = side * 1.1;
    partSphere(group, 0.095, mirror, 0.47, 1.43, side * 0.44, 10, 8).scale.set(0.25, 0.8, 1.05);
    partBox(group, 0.06, 0.09, 0.12, orange, 0.56, 0.94, side * 0.25, false);
  }
  partBox(group, 0.22, 0.11, 0.25, dark, 0.57, 1.04, 0);
  partSphere(group, 0.13, head, 0.7, 0.98, 0, 10, 8).scale.set(0.55, 1, 1);
  partBox(group, 0.08, 0.42, 0.42, paint, 0.82, 0.8, 0, false);
  // Kickstand and foot pegs
  const stand = partCylinder(group, 0.025, 0.03, 0.5, dark, -0.1, 0.25, -0.3, 6);
  stand.rotation.x = 0.4;
  stand.rotation.z = 0.25;
  for (const side of [-1, 1]) partBox(group, 0.03, 0.04, 0.24, steel, -0.08, 0.36, side * 0.35, false);

  collapseByMaterial(group);
  scene.add(group);
  addVehicleCollider(colliders, x, z, 2.5, 1.15, rotY, 'motorcycle');
  return group;
}
