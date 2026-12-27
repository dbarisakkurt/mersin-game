import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { buildCourtFence } from '../parkFeatures';
import { createSignTexture } from '../textures';
import { addBoxCollider, collapseByMaterial, partBox, partCylinder, partPanel, twoSidedSign } from './common';

/** Fenced plot, for spacing it from other objects. */
export const SOCCER_FIELD_SIZE = { width: 46, depth: 28 } as const;

/** Halı saha: a small fenced artificial-turf pitch. Goals at ±X, gate on the north side. `width` is its fenced length. */
export function buildSoccerField(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  colliders: BoxCollider[],
  width: number = SOCCER_FIELD_SIZE.width
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'soccer-field';
  group.position.set(cx, 0, cz);
  const { depth } = SOCCER_FIELD_SIZE;
  const halfL = width / 2 - 3;
  const halfW = 11;

  const turf = new THREE.MeshStandardMaterial({ color: 0x3b8a3f, roughness: 0.96 });
  const turfAlt = new THREE.MeshStandardMaterial({ color: 0x4a9d4b, roughness: 0.96 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f3ea, roughness: 0.75 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x4b565c, roughness: 0.45, metalness: 0.6 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffdf9e, emissiveIntensity: 0.55 });
  const net = new THREE.MeshStandardMaterial({
    color: 0xe6ecec, roughness: 0.9, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false,
  });

  partBox(group, width, 0.14, depth, turf, 0, 0.07, 0, false);
  for (let i = 0; i < 8; i += 2) {
    partBox(group, (halfL * 2) / 8, 0.02, halfW * 2, turfAlt, -halfL + (i + 0.5) * ((halfL * 2) / 8), 0.145, 0, false);
  }

  // Markings
  const lineY = 0.165;
  const mark = (w: number, d: number, x: number, z: number): void => {
    partBox(group, w, 0.012, d, white, x, lineY, z, false);
  };
  const ring = (inner: number, x: number, z: number, start = 0, arc = Math.PI * 2): void => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, inner + 0.12, 28, 1, start, arc), white);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, lineY + 0.008, z);
    group.add(mesh);
  };
  for (const side of [-1, 1]) {
    mark(halfL * 2 + 0.12, 0.12, 0, side * halfW);
    mark(0.12, halfW * 2, side * halfL, 0);
    mark(0.12, 12, side * (halfL - 5.5), 0);
    for (const z of [-6, 6]) mark(5.5, 0.12, side * (halfL - 2.75), z);
    mark(0.24, 0.24, side * (halfL - 4), 0);
    for (const corner of [-1, 1]) {
      // Quarter circle opening into the pitch
      const start = side > 0 ? (corner > 0 ? Math.PI / 2 : Math.PI) : corner > 0 ? 0 : Math.PI * 1.5;
      ring(0.7, side * halfL, corner * halfW, start, Math.PI / 2);
    }
  }
  mark(0.12, halfW * 2, 0, 0);
  ring(2.8, 0, 0);

  // Goals with nets
  const goalW = 5;
  const goalH = 2.1;
  for (const side of [-1, 1]) {
    const x = side * halfL;
    const back = x + side * 1.3;
    for (const z of [-goalW / 2, goalW / 2]) {
      partCylinder(group, 0.06, 0.06, goalH, white, x, 0.14 + goalH / 2, z, 8);
      partCylinder(group, 0.035, 0.035, goalH, steel, back, 0.14 + goalH / 2, z, 6);
      partBox(group, 1.3, 0.05, 0.05, steel, x + side * 0.65, 0.14 + goalH, z, false);
      partPanel(group, 1.3, goalH, net, x + side * 0.65, 0.14 + goalH / 2, z);
      addBoxCollider(colliders, cx + x, cz + z, 0.25, 0.25, 'soccer goal post');
    }
    partCylinder(group, 0.06, 0.06, goalW, white, x, 0.14 + goalH, 0, 8).rotation.x = Math.PI / 2;
    partPanel(group, goalW, goalH, net, back, 0.14 + goalH / 2, 0, Math.PI / 2);
    const top = partPanel(group, 1.3, goalW, net, x + side * 0.65, 0.14 + goalH, 0);
    top.rotation.x = -Math.PI / 2;
    addBoxCollider(colliders, cx + back, cz, 0.2, goalW, 'soccer goal net');
  }

  // Ball, team benches, floodlights and sign
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), white);
  ball.position.set(1.4, 0.36, 0.8);
  ball.castShadow = true;
  group.add(ball);
  for (const x of [-7, 7]) {
    partBox(group, 4, 0.1, 0.5, wood, x, 0.6, halfW + 1.6);
    for (const dx of [-1.7, 1.7]) partBox(group, 0.1, 0.45, 0.45, steel, x + dx, 0.36, halfW + 1.6, false);
    addBoxCollider(colliders, cx + x, cz + halfW + 1.6, 4, 0.6, 'soccer bench');
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (width / 2 - 0.8);
      const pz = sz * (depth / 2 - 0.8);
      partCylinder(group, 0.11, 0.15, 9, steel, px, 4.5, pz, 8);
      const head = partBox(group, 1.8, 0.7, 0.25, lamp, px, 9.1, pz, false);
      head.rotation.set(0.45, Math.atan2(-px, -pz), 0, 'YXZ');
      addBoxCollider(colliders, cx + px, cz + pz, 0.4, 0.4, 'soccer floodlight');
    }
  }
  const signTex = createSignTexture('HALI SAHA', 'MERSİN • 09:00 - 24:00', '#1e5c3a', '#ffffff', '#f2c14e');
  const signMat = twoSidedSign(signTex, 0.5);
  partPanel(group, 6, 1.5, signMat, 0, 4.9, -depth / 2, Math.PI);

  collapseByMaterial(group);
  scene.add(group);
  buildCourtFence(scene, cx, cz, width, depth, 4, colliders, 'soccerField');
  return group;
}
