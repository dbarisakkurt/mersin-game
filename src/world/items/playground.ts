import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { partBox, partCylinder, partSphere, collapseVertexColored, setViewDistance, twoSidedSign } from './common';

export type PlaygroundVariant = 'corniche' | 'city';

const VIEW_DISTANCE = 420;

export function buildPlayground(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders: BoxCollider[],
  variant: PlaygroundVariant,
  baseY = 0.12,
  title = variant === 'city' ? 'GÜVENEVLER PARKI' : 'KÜLTÜR PARK'
): THREE.Group {
  const group = new THREE.Group();
  group.name = `playground-${variant}`;
  group.position.set(cx, baseY, cz);

  const padMat = new THREE.MeshStandardMaterial({
    color: variant === 'corniche' ? 0xb85b3d : 0x3f7d6b,
    roughness: 0.93,
  });
  const padAltMat = new THREE.MeshStandardMaterial({
    color: variant === 'corniche' ? 0xd27b57 : 0x4f927e,
    roughness: 0.93,
  });
  const rubberBlue = new THREE.MeshStandardMaterial({ color: 0x2f6fa8, roughness: 0.88 });
  const rubberYellow = new THREE.MeshStandardMaterial({ color: 0xf1c24e, roughness: 0.88 });
  const borderMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd9, roughness: 0.8 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x30373c, roughness: 0.42, metalness: 0.62 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xaeb7bc, roughness: 0.35, metalness: 0.72 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd9532b, roughness: 0.58 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2e6da8, roughness: 0.58 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.6 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x3e7d4e, roughness: 0.65 });
  const purpleMat = new THREE.MeshStandardMaterial({ color: 0x7c4d9e, roughness: 0.6 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe4cf9a, roughness: 0.96 });
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x899096, roughness: 0.38, metalness: 0.74 });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xf0d9a8,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });

  partBox(group, 22, 0.08, 12.4, padMat, 0, 0.04, 0, false);
  for (let ix = -5; ix <= 5; ix += 2) {
    partBox(group, 1.7, 0.012, 5.3, padAltMat, ix, 0.086, -3.1, false);
  }
  for (const side of [-1, 1]) {
    partBox(group, 21.5, 0.035, 0.24, borderMat, 0, 0.09, side * 5.85, false);
    partBox(group, 0.24, 0.035, 11.5, borderMat, side * 10.75, 0.09, 0, false);
  }
  partCylinder(group, 1.85, 2.1, 0.14, rubberBlue, 0.4, 0.1, 2.8, 20);

  // Swings with A-frame and safety surfacing
  const swingCenterX = -4.6;
  partBox(group, 7.7, 0.04, 3.0, rubberYellow, swingCenterX, 0.1, 0, false);
  for (const ex of [-8.3, -0.9]) {
    for (const side of [-1, 1]) {
      const leg = partCylinder(group, 0.075, 0.09, 2.85, frameMat, ex, 1.38, side * 0.36, 8);
      leg.rotation.x = side > 0 ? -0.24 : 0.24;
    }
  }
  const topBar = partCylinder(group, 0.08, 0.08, 8.1, frameMat, swingCenterX, 2.75, 0, 10);
  topBar.rotation.z = Math.PI / 2;
  const seatMats = [redMat, blueMat, yellowMat];
  for (let i = 0; i < 3; i++) {
    const sx = swingCenterX + (i - 1) * 2.15;
    for (const side of [-1, 1]) {
      partBox(group, 0.035, 1.82, 0.035, chainMat, sx + side * 0.31, 1.78, 0, false);
    }
    partBox(group, 0.84, 0.08, 0.35, seatMats[i], sx, 0.83, 0.04);
    partBox(group, 0.84, 0.3, 0.05, seatMats[i], sx, 1.02, -0.16, false);
  }
  colliders.push(
    { minX: cx - 8.65, maxX: cx - 0.55, minZ: cz - 0.55, maxZ: cz + 0.55, label: 'playground swing frame' }
  );

  // Slide tower, climbing wall, bubble panel and double chute
  const towerX = 7.2;
  const towerZ = -2.7;
  for (const [px, pz] of [[6.25, -3.65], [8.15, -3.65], [6.25, -1.75], [8.15, -1.75]] as const) {
    partCylinder(group, 0.075, 0.09, 2.35, frameMat, px, 1.18, pz, 8);
  }
  partBox(group, 2.35, 0.16, 2.35, yellowMat, towerX, 1.78, towerZ);
  partBox(group, 1.9, 0.1, 1.9, woodMat, towerX, 1.05, towerZ, false);
  partCylinder(group, 0.11, 0.13, 0.95, purpleMat, 6.4, 1.75, towerZ + 0.9, 8);
  partCylinder(group, 0.11, 0.13, 0.95, blueMat, 7.3, 1.75, towerZ + 0.9, 8);
  for (const roofSide of [-1, 1]) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.9, 4), roofSide > 0 ? redMat : blueMat);
    roof.position.set(towerX + roofSide * 0.55, 2.78, towerZ);
    roof.rotation.y = Math.PI / 4;
    roof.scale.x = 0.74;
    roof.castShadow = true;
    group.add(roof);
  }
  for (let rung = 0; rung < 4; rung++) {
    partBox(group, 0.95, 0.075, 0.11, frameMat, towerX, 0.36 + rung * 0.38, -3.95, false);
  }
  for (const side of [-1, 1]) {
    partBox(group, 1.3, 0.05, 4.7, side > 0 ? blueMat : redMat, towerX + side * 0.75, 0.96, 0.9, false).rotation.x = 0.28;
    partBox(group, 0.08, 0.28, 4.7, yellowMat, towerX + side * 1.43, 1.14, 0.9, false).rotation.x = 0.28;
  }
  partBox(group, 2.5, 0.08, 1.2, purpleMat, 8.4, 0.62, 3.5).rotation.y = 0.45;
  colliders.push({
    minX: cx + 5.95,
    maxX: cx + 8.45,
    minZ: cz - 4.05,
    maxZ: cz - 1.35,
    label: 'playground slide tower',
  });

  // Spinning carousel, seesaw and spring riders
  partCylinder(group, 0.18, 0.24, 0.5, steelMat, -8.8, 0.32, 3.6, 12);
  partCylinder(group, 1.55, 1.55, 0.14, blueMat, -8.8, 0.68, 3.6, 20);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    partCylinder(group, 0.04, 0.04, 1.1, chainMat, -8.8 + Math.cos(a) * 1.2, 1.1, 3.6 + Math.sin(a) * 1.2, 6);
    partBox(group, 0.14, 0.72, 0.75, i % 2 === 0 ? redMat : yellowMat, -8.8 + Math.cos(a) * 1.2, 0.92, 3.6 + Math.sin(a) * 1.2, false).rotation.y = -a;
  }
  colliders.push({ minX: cx - 10.5, maxX: cx - 7.1, minZ: cz + 1.9, maxZ: cz + 5.3, label: 'playground carousel' });

  partCylinder(group, 0.11, 0.28, 0.65, redMat, 2.2, 0.34, 4.25, 10);
  const plank = partBox(group, 4.2, 0.14, 0.48, greenMat, 2.2, 0.72, 4.25);
  plank.rotation.z = 0.11;
  for (const side of [-1, 1]) {
    partCylinder(group, 0.035, 0.035, 0.55, frameMat, 2.2 + side * 1.55, 1.0, 4.25, 6);
    partBox(group, 0.05, 0.05, 0.75, frameMat, 2.2 + side * 1.55, 1.28, 4.25, false);
  }
  colliders.push({ minX: cx + 1.85, maxX: cx + 2.55, minZ: cz + 3.92, maxZ: cz + 4.6, label: 'playground seesaw' });

  for (const [rx, rz, mat] of [[9.5, 3.0, yellowMat], [-0.5, 4.6, redMat], [-9.6, -3.9, blueMat]] as const) {
    partCylinder(group, 0.18, 0.22, 0.12, frameMat, rx, 0.23, rz, 10);
    partCylinder(group, 0.07, 0.07, 0.46, chainMat, rx, 0.5, rz, 8);
    const seat = partSphere(group, 0.34, mat, rx, 0.94, rz);
    seat.scale.set(1.12, 0.85, 1.48);
    partCylinder(group, 0.04, 0.04, 0.5, mat, rx, 1.22, rz - 0.28, 6).rotation.x = Math.PI / 2;
    colliders.push({ minX: cx + rx - 0.36, maxX: cx + rx + 0.36, minZ: cz + rz - 0.46, maxZ: cz + rz + 0.46, label: 'playground spring rider' });
  }

  // Sandbox with lid benches and toy digger
  const sbX = -7.4;
  const sbZ = -4.0;
  partBox(group, 3.8, 0.22, 2.7, woodMat, sbX, 0.2, sbZ);
  partBox(group, 3.3, 0.08, 2.2, sandMat, sbX, 0.32, sbZ, false);
  for (const side of [-1, 1]) {
    partBox(group, 3.8, 0.1, 0.42, woodMat, sbX, 0.48, sbZ + side * 1.55);
    partBox(group, 0.14, 0.36, 0.42, frameMat, sbX - 1.6, 0.32, sbZ + side * 1.55, false);
    partBox(group, 0.14, 0.36, 0.42, frameMat, sbX + 1.6, 0.32, sbZ + side * 1.55, false);
  }
  partCylinder(group, 0.06, 0.08, 0.85, yellowMat, sbX - 0.55, 0.76, sbZ + 0.25, 8).rotation.z = -0.28;
  partBox(group, 0.48, 0.35, 0.08, blueMat, sbX - 0.92, 0.48, sbZ + 0.25, false);
  const bucket = partBox(group, 0.42, 0.3, 0.34, redMat, sbX - 1.05, 0.42, sbZ + 0.25, false);
  bucket.rotation.z = 0.35;

  // Climbing dome and balance beam
  const domeX = -1.8;
  const domeZ = -3.9;
  const domeLines = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.035, 6, 18, Math.PI), chainMat);
    arc.rotation.set(0, a, 0);
    arc.position.set(domeX, 0.1, domeZ);
    arc.castShadow = true;
    domeLines.add(arc);
  }
  group.add(domeLines);
  colliders.push({ minX: cx - 2.95, maxX: cx - 0.65, minZ: cz - 5.05, maxZ: cz - 2.75, label: 'playground climbing dome' });
  partBox(group, 4.6, 0.11, 0.26, purpleMat, 4.9, 0.48, 4.35).rotation.y = 0.08;
  for (const bx of [2.8, 6.9]) {
    partCylinder(group, 0.06, 0.08, 0.4, frameMat, bx, 0.22, 4.35, 8);
  }

  // Shade sail, parent benches, picnic table and litter bin
  for (const [px, pz] of [[-5.5, -5.6], [0.6, -5.6], [0.6, -0.6], [-5.5, -0.6]] as const) {
    partCylinder(group, 0.06, 0.075, 3.3, steelMat, px, 1.65, pz, 8);
  }
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -5.5, 3.25, -5.6, 0.6, 3.1, -5.6, 0.6, 3.25, -0.6, -5.5, 3.25, -5.6,
    0.6, 3.25, -0.6, -5.5, 3.1, -0.6,
  ], 3));
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, canopyMat);
  sail.castShadow = true;
  group.add(sail);

  for (const bx of [-7.4, 4.4]) {
    partBox(group, 2.3, 0.12, 0.6, woodMat, bx, 0.63, 5.15);
    partBox(group, 2.3, 0.48, 0.1, woodMat, bx, 0.96, 4.86);
    for (const lx of [-1, 1]) partBox(group, 0.1, 0.48, 0.5, frameMat, bx + lx, 0.35, 5.15, false);
  }
  partBox(group, 2.2, 0.11, 0.82, woodMat, 9.3, 0.83, -4.7);
  for (const lx of [8.6, 10.0]) {
    partBox(group, 0.1, 0.78, 0.78, frameMat, lx, 0.4, -4.7, false);
  }
  partCylinder(group, 0.25, 0.21, 0.78, greenMat, 10.2, 0.52, 4.9, 10);
  partCylinder(group, 0.28, 0.28, 0.09, frameMat, 10.2, 0.95, 4.9, 10);

  collapseVertexColored(group, 0.78, 0.05);

  const signTex = createSignTexture(
    title,
    'ÇOCUK OYUN ALANI • 3-12 YAŞ',
    variant === 'city' ? '#2f7d6b' : '#1d5262',
    '#ffffff',
    '#f2c14e'
  );
  const signMat = twoSidedSign(signTex, 0.5);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.45, 8), frameMat);
    post.position.set(side * 1.7, 1.22, -5.85);
    post.castShadow = true;
    group.add(post);
  }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.05), signMat);
  board.position.set(0, 2.4, -5.79);
  group.add(board);
  const boardBack = board.clone();
  boardBack.position.z = -5.85;
  boardBack.rotation.y = Math.PI;
  group.add(boardBack);

  setViewDistance(group, VIEW_DISTANCE);
  scene.add(group);
  return group;
}
