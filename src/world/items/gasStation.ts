import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { mergedMesh, translated } from '../geometry';
import { createSignTexture } from '../textures';
import { buildTree } from '../trees';
import { addBoxCollider, addFlagpole, collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from './common';

const NAVY = '#12305c';
const CANOPY = { width: 30, depth: 17, z: 3, height: 5.3 };
const SHOP = { width: 21, depth: 8.5, x: -6, z: -14.5, height: 4.4 };

/** Tall price sign: name on top, one row per fuel. */
function createPriceTexture(): THREE.CanvasTexture {
  return createTextTexture(
    [
      { text: 'PETROL', size: 74 },
      { text: 'İSTASYONU', size: 54 },
      { text: 'BENZİN   52,74', size: 50, color: '#ffd24a' },
      { text: 'MOTORİN   53,18', size: 50, color: '#ffd24a' },
      { text: 'LPG   27,96', size: 50, color: '#ffd24a' },
    ],
    NAVY, '#f08a1c', 512, 720
  );
}

/** Two-sided fuel pump with screens and hanging nozzles; the hoses face ±X. */
function addPump(group: THREE.Group, mats: Record<'white' | 'dark' | 'orange' | 'screen' | 'steel', THREE.Material>, x: number, z: number): void {
  partBox(group, 0.62, 0.22, 1.1, mats.dark, x, 0.36, z);
  partBox(group, 0.56, 1.35, 1.0, mats.white, x, 1.1, z);
  partBox(group, 0.66, 0.42, 1.16, mats.orange, x, 1.98, z);
  partBox(group, 0.1, 0.55, 1.16, mats.white, x, 2.4, z);
  for (const side of [-1, 1]) {
    partBox(group, 0.03, 0.42, 0.62, mats.screen, x + side * 0.295, 1.48, z - 0.12, false);
    partBox(group, 0.02, 0.12, 0.5, mats.orange, x + side * 0.31, 1.68, z - 0.12, false);
    for (let i = 0; i < 3; i++) {
      const nz = z - 0.32 + i * 0.3;
      partBox(group, 0.09, 0.26, 0.09, mats.dark, x + side * 0.33, 1.02, nz, false);
      const hose = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 5, 10, Math.PI), mats.dark);
      hose.position.set(x + side * 0.36, 0.95, nz);
      hose.rotation.set(Math.PI, 0, 0);
      hose.scale.set(0.35, 1.5, 1);
      group.add(hose);
    }
  }
}

/**
 * Petrol station as found along Turkish boulevards: wide white canopy with a
 * lit fascia, four pump islands, a glazed market, a drive-through car wash,
 * tyre-air corner and a tall price sign at the kerb. The street is at +Z.
 */
export function buildGasStation(scene: THREE.Scene, cx: number, cz: number, colliders: BoxCollider[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'gas-station';
  group.position.set(cx, 0, cz);

  const asphalt = new THREE.MeshStandardMaterial({ color: 0x3f4346, roughness: 0.96 });
  const slab = new THREE.MeshStandardMaterial({ color: 0x9b9d9b, roughness: 0.9 });
  const joint = new THREE.MeshStandardMaterial({ color: 0x7e817f, roughness: 0.95 });
  const kerb = new THREE.MeshStandardMaterial({ color: 0xcfcdc5, roughness: 0.9 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f6f5, roughness: 0.45 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x12305c, roughness: 0.4 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf08a1c, roughness: 0.42 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa8b0b4, roughness: 0.32, metalness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x3b5866, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.55 });
  const screen = new THREE.MeshStandardMaterial({ color: 0x9fd3e6, emissive: 0x4d93ad, emissiveIntensity: 0.6, roughness: 0.3 });
  const light = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 1.1, roughness: 0.4 });
  const strip = new THREE.MeshStandardMaterial({ color: 0xffc27a, emissive: 0xff9a35, emissiveIntensity: 0.9, roughness: 0.4 });
  const paint = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.85 });
  const hedge = new THREE.MeshStandardMaterial({ color: 0x3d5f2f, roughness: 0.95 });
  const mats = { white, dark, orange, screen, steel };

  // Ground: asphalt apron, concrete fuelling slab with joints, kerbs, arrows
  partBox(group, 38, 0.1, 42, asphalt, 0, 0.05, 0, false);
  partBox(group, 28, 0.03, 15, slab, 0, 0.115, CANOPY.z, false);
  for (let x = -12; x <= 12; x += 4) partBox(group, 0.05, 0.012, 15, joint, x, 0.134, CANOPY.z, false);
  for (const z of [-2, 3, 8]) partBox(group, 28, 0.012, 0.05, joint, 0, 0.134, z, false);
  for (const side of [-1, 1]) partBox(group, 0.35, 0.22, 34, kerb, side * 18.9, 0.11, -4, false);
  const arrow = new THREE.Shape([[-0.12, -1], [0.12, -1], [0.12, 0.3], [0.42, 0.3], [0, 1.1], [-0.42, 0.3], [-0.12, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
  const arrows: THREE.BufferGeometry[] = [];
  for (const [x, z, a] of [[-15.6, 13, 0], [-15.6, 2, 0], [15.8, 6, Math.PI], [15.8, 14, Math.PI]] as const) {
    arrows.push(translated(new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2).rotateY(a), x, 0.112, z));
  }
  const arrowMesh = mergedMesh(arrows, paint);
  if (arrowMesh) group.add(arrowMesh);

  // Canopy: thin white slab, navy fascia with an orange light line
  const { width: cw, depth: cd, z: czc, height: ch } = CANOPY;
  partBox(group, cw, 0.9, cd, white, 0, ch + 0.5, czc);
  partBox(group, cw - 0.6, 0.14, cd - 0.6, steel, 0, ch + 1.0, czc, false);
  for (const side of [-1, 1]) {
    partBox(group, cw + 0.16, 0.66, 0.1, navy, 0, ch + 0.56, czc + side * (cd / 2 + 0.05), false);
    partBox(group, 0.1, 0.66, cd + 0.2, navy, side * (cw / 2 + 0.05), ch + 0.56, czc, false);
    partBox(group, cw + 0.22, 0.1, 0.14, strip, 0, ch + 0.16, czc + side * (cd / 2 + 0.05), false);
    partBox(group, 0.14, 0.1, cd + 0.24, strip, side * (cw / 2 + 0.05), ch + 0.16, czc, false);
  }
  const fascia = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: 'PETROL İSTASYONU', size: 96 }], NAVY, undefined, 1024, 128),
    roughness: 0.4,
  });
  partPanel(group, 5.1, 0.64, fascia, -8.5, ch + 0.56, czc + cd / 2 + 0.12);
  partPanel(group, 5.1, 0.64, fascia, 8.5, ch + 0.56, czc - cd / 2 - 0.12, Math.PI);
  partPanel(group, 5.1, 0.64, fascia, cw / 2 + 0.12, ch + 0.56, czc + 3, Math.PI / 2);
  partPanel(group, 5.1, 0.64, fascia, -cw / 2 - 0.12, ch + 0.56, czc + 3, -Math.PI / 2);
  partBox(group, 1.1, 0.9, 0.16, orange, -12.1, ch + 0.6, czc + cd / 2 + 0.1, false);
  for (const x of [-12, -8, -4, 0, 4, 8, 12]) {
    for (const z of [-3, 3, 9]) partBox(group, 1.3, 0.05, 1.3, light, x, ch + 0.03, z, false);
  }

  // Pump islands: kerbed base, clad column, two pumps, bin and safety hoops
  for (const x of [-10.5, -3.5, 3.5, 10.5]) {
    partBox(group, 1.3, 0.2, 8.4, kerb, x, 0.2, czc, false);
    for (const z of [czc - 2.2, czc + 2.2]) addPump(group, mats, x, z);
    partBox(group, 0.6, ch, 0.6, white, x, ch / 2, czc);
    partBox(group, 0.64, 1.1, 0.64, navy, x, 0.75, czc, false);
    partBox(group, 0.66, 0.08, 0.66, orange, x, 1.34, czc, false);
    const number = new THREE.MeshStandardMaterial({
      map: createTextTexture([{ text: String((x + 10.5) / 7 + 1), size: 150 }], NAVY, '#f08a1c', 256, 256),
      roughness: 0.5,
    });
    for (const side of [-1, 1]) partPanel(group, 0.56, 0.56, number, x, 3.2, czc + side * 0.31, side > 0 ? 0 : Math.PI);
    partCylinder(group, 0.2, 0.17, 0.62, dark, x, 0.6, czc + 1.0, 10);
    for (const side of [-1, 1]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 6, 12, Math.PI), orange);
      hoop.position.set(x, 0.42, czc + side * 4.05);
      group.add(hoop);
      for (const leg of [-0.5, 0.5]) partCylinder(group, 0.055, 0.055, 0.4, orange, x + leg, 0.25, czc + side * 4.05, 6);
    }
    addBoxCollider(colliders, cx + x, cz + czc, 1.3, 8.6, 'gas pump island');
  }

  // Market: glazed front with lit shelves behind it, flat roof and sign
  const { width: sw, depth: sd, x: sx, z: sz, height: sh } = SHOP;
  const front = sz + sd / 2;
  partBox(group, sw, sh, 0.3, white, sx, sh / 2, sz - sd / 2 + 0.15);
  for (const side of [-1, 1]) partBox(group, 0.3, sh, sd, white, sx + side * (sw / 2 - 0.15), sh / 2, sz);
  partBox(group, sw + 0.8, 0.35, sd + 1.6, white, sx, sh + 0.17, sz + 0.4);
  partBox(group, sw + 0.9, 1.0, 0.3, navy, sx, sh - 0.2, front + 0.95);
  partBox(group, sw + 0.94, 0.1, 0.34, strip, sx, sh - 0.75, front + 0.95, false);
  partBox(group, sw, 0.12, sd, slab, sx, 0.14, sz, false);
  partBox(group, sw + 1, 0.14, 2.2, kerb, sx, 0.13, front + 1.1, false);
  partBox(group, sw - 0.6, 0.1, sd - 1, light, sx, sh - 0.35, sz - 0.3, false);
  const goods = [0xc8392f, 0xf2c14e, 0x2f6fb0, 0x3b8a4c, 0xf08a1c, 0xe8e2d2].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
  );
  for (let row = 0; row < 2; row++) {
    for (let shelf = 0; shelf < 4; shelf++) {
      const y = 0.55 + shelf * 0.55;
      const z = sz - sd / 2 + 0.6 + row * 3.2;
      partBox(group, sw - 7, 0.05, 0.5, steel, sx - 2, y - 0.2, z, false);
      for (let i = 0; i < 16; i++) partBox(group, 0.62, 0.34, 0.34, goods[(i * 5 + shelf * 3 + row) % goods.length], sx - 2 - (sw - 8) / 2 + 0.4 + i * 0.83, y, z, false);
    }
  }
  partBox(group, 3.2, 1.05, 0.9, navy, sx + 7.2, 0.7, sz + 0.6); // till
  partBox(group, 0.5, 0.36, 0.1, screen, sx + 7.2, 1.42, sz + 0.6, false);
  const doorX = sx + 5;
  for (let x = sx - sw / 2 + 1.2; x < sx + sw / 2; x += 2.34) {
    partBox(group, 0.1, sh - 0.75, 0.14, dark, x, (sh - 0.75) / 2 + 0.1, front, false);
  }
  partBox(group, sw - 0.6, sh - 0.8, 0.06, glass, sx, (sh - 0.8) / 2 + 0.1, front, false);
  partBox(group, 2.2, 0.35, 0.16, orange, doorX, 2.75, front + 0.06, false);
  const market = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: 'MARKET   •   KAFE   •   WC', size: 84 }], NAVY, undefined, 1024, 128), roughness: 0.45,
  });
  partPanel(group, 7.2, 0.9, market, sx, sh - 0.2, front + 1.12);
  for (const x of [sx - 8, sx - 5.6]) {
    partBox(group, 1.9, 0.95, 0.75, white, x, 0.7, front + 1.4);
    partBox(group, 1.8, 0.5, 0.04, goods[x < sx - 7 ? 2 : 0], x, 0.72, front + 1.79, false);
  }
  for (let i = 0; i < 4; i++) partCylinder(group, 0.15, 0.15, 0.6, i % 2 ? orange : steel, sx + 8.2 + i * 0.4, 0.5, front + 1.2, 10);
  for (const x of [sx - 6, sx + 2]) {
    partBox(group, 1.6, 0.9, 1.2, steel, x, sh + 0.8, sz - 1);
    partCylinder(group, 0.4, 0.4, 0.06, dark, x, sh + 1.28, sz - 1, 14);
  }
  addBoxCollider(colliders, cx + sx, cz + sz + 0.8, sw, sd + 1.8, 'gas station market');

  // Drive-through car wash with roller brushes
  const washX = 13;
  const washZ = -13.5;
  for (const side of [-1, 1]) {
    partBox(group, 0.3, 4, 11, white, washX + side * 2.9, 2, washZ);
    partBox(group, 0.06, 1.5, 9.4, glass, washX + side * 3.08, 2.4, washZ, false);
    partBox(group, 6.4, 0.7, 0.24, navy, washX, 4.1, washZ + side * 5.5);
    for (const z of [washZ - 1.6, washZ + 2.4]) {
      const brush = partCylinder(group, 0.55, 0.55, 2.7, z > washZ ? goods[2] : orange, washX + side * 1.9, 1.5, z, 14);
      brush.castShadow = false;
    }
  }
  partBox(group, 6.6, 0.3, 11.4, white, washX, 4.3, washZ);
  partCylinder(group, 0.45, 0.45, 5, goods[2], washX, 2.9, washZ + 0.4, 14).rotation.z = Math.PI / 2;
  const wash = new THREE.MeshStandardMaterial({ map: createTextTexture([{ text: 'OTO YIKAMA', size: 92 }], NAVY, undefined, 768, 128), roughness: 0.45 });
  partPanel(group, 4, 0.62, wash, washX, 4.1, washZ + 5.64);
  addBoxCollider(colliders, cx + washX, cz + washZ, 6.4, 11, 'gas station car wash');

  // Air and water, and two rapid chargers by the exit
  partBox(group, 0.7, 1.5, 0.5, orange, 17.4, 0.85, -4.5);
  partBox(group, 0.5, 0.32, 0.04, screen, 17.4, 1.3, -4.23, false);
  partCylinder(group, 0.28, 0.28, 0.12, dark, 17.4, 0.9, -4.2, 14).rotation.x = Math.PI / 2;
  const air = new THREE.MeshStandardMaterial({ map: createSignTexture('HAVA • SU', 'ÜCRETSİZ', NAVY, '#ffffff', '#f08a1c'), roughness: 0.5 });
  partCylinder(group, 0.04, 0.04, 2.6, steel, 18, 1.3, -4.5, 6);
  partPanel(group, 1.2, 0.42, air, 18, 2.4, -4.44);
  addBoxCollider(colliders, cx + 17.7, cz - 4.5, 1.2, 0.8, 'gas station air pump');
  for (const z of [6, 9.5]) {
    partBox(group, 0.5, 1.9, 0.75, white, -18, 1.05, z);
    partBox(group, 0.03, 0.5, 0.4, screen, -17.73, 1.5, z, false);
    partBox(group, 0.54, 0.1, 0.79, goods[3], -18, 2.02, z, false);
    addBoxCollider(colliders, cx - 18, cz + z, 0.6, 0.9, 'EV charger');
  }

  // Price sign, flags and planting along the street
  const totemX = -15.6;
  const totemZ = 18;
  partBox(group, 3.6, 0.35, 1.2, kerb, totemX, 0.17, totemZ);
  partBox(group, 2.9, 7.4, 0.42, navy, totemX, 4, totemZ);
  partBox(group, 0.16, 7.5, 0.5, orange, totemX - 1.5, 4.05, totemZ, false);
  const price = new THREE.MeshStandardMaterial({ map: createPriceTexture(), roughness: 0.42, emissive: 0x0a1626, emissiveIntensity: 0.4 });
  for (const side of [-1, 1]) partPanel(group, 2.7, 3.8, price, totemX + 0.06, 5.6, totemZ + side * 0.24, side > 0 ? 0 : Math.PI);
  addBoxCollider(colliders, cx + totemX, cz + totemZ, 3.4, 1.0, 'gas station price sign');
  for (const x of [-3, 3]) addFlagpole(group, x, 19.4, 8.5, steel);
  partBox(group, 17, 0.28, 2, kerb, 1, 0.14, 19.4, false);
  partBox(group, 16.6, 0.55, 1.1, hedge, 1, 0.5, 19.7, false);
  for (const x of [-6, 8]) {
    group.add(buildTree('lemon', x, 0.3, 19.2, { scale: 0.9, colliders, colliderAt: { x: cx + x, z: cz + 19.2 } }));
  }
  for (const [x, z] of [[-17.2, 14.5], [17.2, 14.5], [17.2, -1]] as const) partCylinder(group, 0.1, 0.1, 0.9, orange, x, 0.5, z, 8);

  collapseByMaterial(group);
  scene.add(group);
  return group;
}
