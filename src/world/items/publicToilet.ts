import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { addRotatedCollider, collapseByMaterial, partBox, partCylinder } from './common';

export function buildPublicToilet(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  rotY = 0,
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'public-toilet';
  group.position.set(cx, 0.12, cz);
  group.rotation.y = rotY;

  const wall = new THREE.MeshStandardMaterial({ color: 0xe7e2d6, roughness: 0.84 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x2f7b8d, roughness: 0.55, metalness: 0.2 });
  const tile = new THREE.MeshStandardMaterial({ color: 0x7eb6c4, roughness: 0.52 });
  const floor = new THREE.MeshStandardMaterial({ color: 0x9a9d96, roughness: 0.9 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x2f6d7b, roughness: 0.52, metalness: 0.3 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa5aeb2, roughness: 0.35, metalness: 0.72 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9cc7d3, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.36, depthWrite: false });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x52646b, roughness: 0.7, metalness: 0.25 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2968a5, roughness: 0.55 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb53834, roughness: 0.58 });
  const solar = new THREE.MeshStandardMaterial({ color: 0x1a3650, roughness: 0.2, metalness: 0.45 });

  partBox(group, 7.0, 0.16, 4.2, floor, 0, 0.08, 0, false);
  const w = 5.8;
  const d = 2.8;
  const h = 2.75;
  partBox(group, w, h, d, wall, 0, h / 2 + 0.16, 0);
  partBox(group, w + 0.35, 0.28, d + 0.35, trim, 0, h + 0.1, 0);
  partBox(group, w + 0.55, 0.22, d + 0.55, roofMat, 0, h + 0.35, 0);
  partBox(group, w - 0.3, 0.06, d - 0.4, tile, 0, h + 0.48, 0, false);
  // Front tile band and two doors
  partBox(group, w + 0.02, 0.95, 0.035, tile, 0, 0.67, d / 2 + 0.025, false);
  for (const side of [-1, 1]) {
    const dx = side * 1.25;
    partBox(group, 1.08, 2.12, 0.08, trim, dx, 1.28, d / 2 + 0.045);
    partBox(group, 0.94, 2.0, 0.07, doorMat, dx, 1.26, d / 2 + 0.085);
    partBox(group, 0.26, 0.62, 0.05, glass, dx, 1.66, d / 2 + 0.13, false);
    partCylinder(group, 0.035, 0.035, 0.36, steel, dx + side * 0.33, 1.13, d / 2 + 0.15, 8);
    const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), new THREE.MeshStandardMaterial({
      map: createSignTexture(side < 0 ? 'WC' : 'WC', side < 0 ? 'KADIN' : 'ERKEK', side < 0 ? '#b53834' : '#2968a5', '#ffffff', '#ffffff'),
      roughness: 0.45,
    }));
    icon.position.set(dx, 2.34, d / 2 + 0.145);
    group.add(icon);
  }
  // Central accessible cabin sign + ramp
  partBox(group, 1.12, 2.16, 0.08, blue, 0, 1.3, d / 2 + 0.045);
  partBox(group, 0.96, 2.02, 0.07, doorMat, 0, 1.28, d / 2 + 0.085);
  const accessTex = createSignTexture('ERİŞİLEBİLİR', 'ENGELLİ TUVALETİ', '#2968a5', '#ffffff', '#ffffff');
  const accessSign = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.5), new THREE.MeshStandardMaterial({ map: accessTex, roughness: 0.45 }));
  accessSign.position.set(0, 2.02, d / 2 + 0.125);
  group.add(accessSign);
  const ramp = partBox(group, 2.2, 0.1, 1.3, floor, 0, 0.07, d / 2 + 0.9, false);
  ramp.rotation.x = -0.13;
  for (const side of [-1, 1]) {
    partCylinder(group, 0.035, 0.035, 1.35, steel, side * 1.08, 0.66, d / 2 + 0.9, 6).rotation.x = Math.PI / 2;
    partCylinder(group, 0.03, 0.03, 0.56, steel, side * 1.08, 0.39, d / 2 + 0.32, 6);
    partCylinder(group, 0.03, 0.03, 0.56, steel, side * 1.08, 0.39, d / 2 + 1.5, 6);
  }

  // Sign board and side windows/vents
  const signTex = createSignTexture('BÜYÜKŞEHİR WC', 'TUVALET • ÜCRETSİZ • 07:00-23:00', '#2f7b8d', '#ffffff', '#f2c14e');
  const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.7), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 }));
  signBoard.position.set(0, 3.12, d / 2 + 0.34);
  group.add(signBoard);
  for (const side of [-1, 1]) {
    partBox(group, 0.04, 0.75, 1.7, glass, side * (w / 2 + 0.025), 1.92, -0.1, false);
    for (let i = 0; i < 5; i++) partBox(group, 0.06, 0.028, 1.72, steel, side * (w / 2 + 0.04), 1.59 + i * 0.17, -0.1, false);
  }
  const ac = partBox(group, 1.1, 0.7, 0.42, wall, -1.75, 3.12, -0.45);
  ac.castShadow = true;
  const acFan = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 16), steel);
  acFan.position.set(-1.95, 3.12, -0.67);
  group.add(acFan);
  partBox(group, 2.2, 0.06, 1.2, solar, 1.1, 3.48, -0.35, false).rotation.x = -0.18;
  partCylinder(group, 0.14, 0.16, 1.4, steel, -2.3, 3.7, -0.4, 10);

  // Exterior washbasins with mirror and soap
  partBox(group, 3.1, 0.18, 0.78, tile, 3.65, 0.95, 0.25);
  for (const side of [-1, 1]) {
    const sink = partCylinder(group, 0.33, 0.25, 0.17, wall, 3.65 + side * 0.78, 1.11, 0.25, 14);
    sink.castShadow = true;
    partCylinder(group, 0.03, 0.03, 0.32, steel, 3.65 + side * 0.78, 1.35, -0.05, 6);
    partBox(group, 0.06, 0.09, 0.2, steel, 3.65 + side * 0.78, 1.46, 0.08, false);
    partBox(group, 0.68, 0.85, 0.04, glass, 3.65 + side * 0.78, 1.95, -0.18, false);
  }
  partBox(group, 0.3, 0.5, 0.2, red, 4.72, 1.2, 0.25);
  partBox(group, 0.22, 0.3, 0.06, steel, 4.72, 1.34, 0.37, false);

  // Litter bin and planted border
  partCylinder(group, 0.28, 0.24, 0.82, trim, -3.85, 0.56, 1.1, 10);
  partCylinder(group, 0.31, 0.31, 0.09, roofMat, -3.85, 1.01, 1.1, 10);
  for (const px of [-2.8, -2.1, 2.8]) {
    partBox(group, 0.75, 0.42, 0.55, new THREE.MeshStandardMaterial({ color: 0x416f47, roughness: 0.9 }), px, 0.34, -d / 2 - 0.45);
  }

  collapseByMaterial(group);
  scene.add(group);
  addRotatedCollider(colliders, cx, cz, 8.1, 4.5, rotY, 'public toilet');
  return group;
}
