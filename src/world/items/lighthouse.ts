import * as THREE from 'three';
import { collapseByMaterial, markAnimated, partBox, partCylinder } from './common';

const lampMat = markAnimated(
  new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd76a, emissiveIntensity: 1, roughness: 0.3 })
);

/** One soft flash every four seconds. */
export function updateLighthouse(time: number): void {
  const pulse = Math.max(0, Math.sin((time / 4) * Math.PI * 2));
  lampMat.emissiveIntensity = 0.35 + pulse * pulse * 3.2;
}

/** Flashing lamp behind its panes, for any lighthouse. */
export function addLighthouseLamp(parent: THREE.Object3D, x: number, y: number, z: number, radius: number, height: number): void {
  partCylinder(parent, radius, radius, height, lampMat, x, y, z, 16).castShadow = false;
}

/** Red and white harbour lighthouse, about 15 units tall. */
export function buildLighthouse(scene: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'marina-lighthouse';
  group.position.set(x, y, z);

  const white = new THREE.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.65 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc1272d, roughness: 0.55 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xb9b1a1, roughness: 0.92 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2f383d, roughness: 0.5, metalness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xbfe0ea, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.35, depthWrite: false,
  });

  partCylinder(group, 2.7, 3.0, 1.0, stone, 0, 0.5, 0, 16);
  const bands = 5;
  const bandH = 2;
  const radiusAt = (h: number): number => 1.75 - (h / (bands * bandH)) * 0.6;
  for (let i = 0; i < bands; i++) {
    partCylinder(group, radiusAt((i + 1) * bandH), radiusAt(i * bandH), bandH, i % 2 === 0 ? white : red, 0, 1 + (i + 0.5) * bandH, 0, 18);
  }
  partBox(group, 0.95, 1.7, 0.3, dark, 0, 1.85, 1.62);
  for (const h of [4.6, 7.4]) partBox(group, 0.45, 0.8, 0.3, dark, 0, 1 + h, radiusAt(h) - 0.06, false);

  // Gallery, railing, lantern room and cap
  const top = 1 + bands * bandH;
  partCylinder(group, 1.75, 1.5, 0.3, dark, 0, top + 0.15, 0, 18);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    partBox(group, 0.05, 0.8, 0.05, dark, Math.cos(a) * 1.62, top + 0.7, Math.sin(a) * 1.62, false);
  }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.035, 5, 24), dark);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = top + 1.1;
  group.add(rail);
  partCylinder(group, 0.95, 0.95, 1.6, glass, 0, top + 1.1, 0, 12).castShadow = false;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 9), lampMat);
  lamp.position.y = top + 1.1;
  group.add(lamp);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.1, 14), red);
  roof.position.y = top + 2.45;
  roof.castShadow = true;
  group.add(roof);
  partCylinder(group, 0.03, 0.03, 0.9, dark, 0, top + 3.3, 0, 6);

  collapseByMaterial(group);
  scene.add(group);
  return group;
}
