import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { partBox, partCylinder, addBoxCollider, collapseByMaterial } from './common';

export function buildFountain(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  radius = 3.4,
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ornamental-fountain';
  group.position.set(cx, 0, cz);

  const stone = new THREE.MeshStandardMaterial({ color: 0xd9cdb4, roughness: 0.82 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xefe6d1, roughness: 0.72 });
  const tileBlue = new THREE.MeshStandardMaterial({ color: 0x2f7ca5, roughness: 0.38, metalness: 0.15 });
  const tileLight = new THREE.MeshStandardMaterial({ color: 0x6fb4ce, roughness: 0.34, metalness: 0.12 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8b6b42, roughness: 0.38, metalness: 0.68 });
  const water = new THREE.MeshStandardMaterial({
    color: 0x69c5e3,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const waterLight = new THREE.MeshStandardMaterial({
    color: 0xc4eef8,
    roughness: 0.05,
    metalness: 0.08,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffeaa8, emissive: 0xffcf6e, emissiveIntensity: 1.1, roughness: 0.4 });

  partCylinder(group, radius + 0.16, radius + 0.34, 0.32, stone, 0, 0.16, 0, 28);
  partCylinder(group, radius + 0.08, radius + 0.12, 0.5, trim, 0, 0.52, 0, 28);
  partCylinder(group, radius - 0.18, radius - 0.12, 0.3, tileBlue, 0, 0.4, 0, 28);
  partCylinder(group, radius - 0.06, radius - 0.06, 0.14, trim, 0, 0.79, 0, 28);
  // Tiled inner wall ring segments
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tile = partBox(group, 0.92, 0.32, 0.06, i % 2 === 0 ? tileLight : tileBlue, Math.cos(a) * (radius - 0.2), 0.57, Math.sin(a) * (radius - 0.2), false);
    tile.rotation.y = -a + Math.PI / 2;
  }
  partCylinder(group, radius - 0.42, radius - 0.42, 0.13, water, 0, 0.7, 0, 28);

  // Central tiered pedestal
  partCylinder(group, 0.62, 0.9, 0.85, stone, 0, 1.26, 0, 16);
  partCylinder(group, 1.55, 1.75, 0.22, trim, 0, 1.78, 0, 24);
  partCylinder(group, 1.36, 1.4, 0.12, tileBlue, 0, 1.9, 0, 24);
  partCylinder(group, 1.27, 1.27, 0.08, water, 0, 1.88, 0, 24);
  partCylinder(group, 0.32, 0.55, 1.25, stone, 0, 2.44, 0, 14);
  partCylinder(group, 0.9, 1.08, 0.18, trim, 0, 3.13, 0, 20);
  partCylinder(group, 0.76, 0.8, 0.09, tileLight, 0, 3.22, 0, 20);
  partCylinder(group, 0.68, 0.68, 0.06, water, 0, 3.2, 0, 20);
  partCylinder(group, 0.12, 0.22, 0.95, bronze, 0, 3.7, 0, 10);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), bronze);
  finial.position.y = 4.32;
  finial.castShadow = true;
  group.add(finial);
  partCylinder(group, 0.14, 0.18, 0.34, bronze, 0, 4.66, 0, 10);
  partCylinder(group, 0.2, 0.24, 0.12, bronze, 0, 4.88, 0, 10);

  // Water jets: central plume + eight arcs from upper bowl + perimeter jets
  partCylinder(group, 0.045, 0.075, 1.8, waterLight, 0, 5.38, 0, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const points = [
      new THREE.Vector3(Math.cos(a) * 0.7, 3.18, Math.sin(a) * 0.7),
      new THREE.Vector3(Math.cos(a) * 1.28, 3.36, Math.sin(a) * 1.28),
      new THREE.Vector3(Math.cos(a) * 1.75, 2.75, Math.sin(a) * 1.75),
      new THREE.Vector3(Math.cos(a) * 1.98, 1.62, Math.sin(a) * 1.98),
      new THREE.Vector3(Math.cos(a) * 1.88, 1.0, Math.sin(a) * 1.88),
    ];
    const arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, 0.035, 6, false), waterLight);
    group.add(arc);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const jet = partCylinder(group, 0.018, 0.035, 0.55 + (i % 2) * 0.25, waterLight, Math.cos(a) * (radius - 1.0), 1.02, Math.sin(a) * (radius - 1.0), 6);
    jet.rotation.z = Math.cos(a) * 0.25;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    partSphereLike(group, 0.11, lamp, Math.cos(a) * (radius - 0.1), 0.84, Math.sin(a) * (radius - 0.1));
  }

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, cx, cz, radius * 2 + 0.5, radius * 2 + 0.5, 'fountain');
  return group;
}

function partSphereLike(parent: THREE.Object3D, r: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
