import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { createSignTexture } from '../textures';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

/** İtfaiye with three engine bays and a hose tower. The doors face +Z. */
export function buildFireStation(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'fire-station';
  group.position.set(cx, 0, cz);

  const wall = new THREE.MeshStandardMaterial({ color: 0xefe9db, roughness: 0.84 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc62f28, roughness: 0.5 });
  const darkRed = new THREE.MeshStandardMaterial({ color: 0x94211d, roughness: 0.55 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x20404f, roughness: 0.12, metalness: 0.5 }));
  const frame = new THREE.MeshStandardMaterial({ color: 0x4b565c, roughness: 0.45, metalness: 0.45 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x8c8a83, roughness: 0.94 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c43d, roughness: 0.7 });

  const bodyW = width - 8;
  const bodyD = depth - 13;
  const bodyX = 2;
  const bodyZ = -depth / 2 + bodyD / 2 + 1;
  const frontZ = bodyZ + bodyD / 2;
  const height = 8.4;
  partBox(group, width, 0.12, depth, concrete, 0, 0.06, 0, false);
  partBox(group, bodyW, height, bodyD, wall, bodyX, height / 2, bodyZ);
  partBox(group, bodyW + 0.7, 0.6, bodyD + 0.7, red, bodyX, height + 0.3, bodyZ);

  // Three sectional doors, each with a glazed strip and a yellow apron line
  const bay = bodyW / 3;
  for (let i = 0; i < 3; i++) {
    const x = bodyX + (i - 1) * bay;
    partBox(group, bay - 1.4, 4.7, 0.14, frame, x, 2.4, frontZ + 0.02, false);
    partBox(group, bay - 1.8, 4.4, 0.2, red, x, 2.3, frontZ + 0.03, false);
    for (let s = 1; s < 5; s++) partBox(group, bay - 1.8, 0.06, 0.24, darkRed, x, s * 0.9, frontZ + 0.03, false);
    partBox(group, bay - 2.6, 0.55, 0.26, glass, x, 3.15, frontZ + 0.03, false);
    partBox(group, bay - 2.6, 1.3, 0.12, glass, x, 6.6, frontZ + 0.02, false);
    for (const side of [-1, 1]) partBox(group, 0.16, 0.02, 9, yellow, x + side * (bay / 2 - 0.7), 0.13, frontZ + 5, false);
  }
  const signTex = createSignTexture('MERSİN İTFAİYESİ', '112 • YANGIN VE KURTARMA', '#c62f28', '#ffffff', '#f2c43d');
  partBox(group, 13.4, 1.9, 0.2, darkRed, bodyX, height + 1.4, frontZ);
  partPanel(group, 13, 1.6, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }), bodyX, height + 1.4, frontZ + 0.12);

  // Hose tower on the west side
  const towerX = bodyX - bodyW / 2 - 2.2;
  const towerZ = bodyZ + 1;
  const towerH = 15;
  partBox(group, 4.4, towerH, 4.4, wall, towerX, towerH / 2, towerZ);
  partBox(group, 5, 0.5, 5, red, towerX, towerH + 0.25, towerZ);
  for (let i = 0; i < 4; i++) partBox(group, 1.2, 1.6, 0.12, glass, towerX, 3 + i * 3.2, towerZ + 2.22, false);
  partBox(group, 4.6, 1.2, 4.6, red, towerX, towerH - 1.2, towerZ, false);
  partCylinder(group, 0.05, 0.08, 4, frame, towerX, towerH + 2.4, towerZ, 6);
  addFlagpole(group, towerX, frontZ + 6, 10, frame);

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, cx + bodyX, cz + bodyZ, bodyW + 0.7, bodyD + 0.7, 'Mersin İtfaiyesi');
  addBoxCollider(colliders, cx + towerX, cz + towerZ, 4.6, 4.6, 'fire station tower');
  buildings?.push({ x: cx, z: cz + bodyZ, width: width - 2, depth: bodyD, color: '#c62f28', label: 'Mersin İtfaiyesi' });
  return group;
}
