import * as THREE from 'three';
import { createMetropolFacadeTexture, createSignTexture, createStuccoMaterial } from '../textures';
import { mergedMesh, translated } from '../geometry';
import { partBox, partCylinder, partPanel } from '../items/common';
import { addMesh } from './parts';
import { ROOF_LEVEL, roofBarriers, towerOutline } from '../rooftop';
import type { LandmarkBuildContext } from './shared';
import { addBoxCollider } from './shared';
import { litPaintedWindows, litWindows } from '../night';

/** Shops on the street front of the Mertim podium. */
const PODIUM_SHOPS = [
  ['MERTİM ÇARŞI', '#1f4a86'], ['KUYUMCU', '#8a6417'], ['TEKNİK SERVİS', '#a5281f'], ['ECZANE', '#1b6d3b'],
  ['GİYİM', '#5b3a7e'], ['KIRTASİYE', '#0d6e82'], ['BÜFE', '#c96a1b'], ['TURİZM', '#274b63'],
] as const;

/** Vertical face between two ground points, with the texture stretched over it. */
function facePanel(ax: number, az: number, bx: number, bz: number, y0: number, y1: number): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const quad = [[ax, y0, az, 0, 0], [bx, y0, bz, 1, 0], [bx, y1, bz, 1, 1], [ax, y0, az, 0, 0], [bx, y1, bz, 1, 1], [ax, y1, az, 0, 1]];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(quad.flatMap(([x, y, z]) => [x, y, z]), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(quad.flatMap(([, , , u, v]) => [u, v]), 2));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * 4. Metropol Mersin (Mertim / Mersin Gökdelen). From photos: a slim white
 * concrete slab with cut corners, rows of small upright windows, a band of
 * brown louvres at mid height, wide windows under a blank parapet and masts on
 * the roof. It rises from a five-storey shopping centre of cream panels in
 * brown frames with open galleries in the middle. 52 floors / 176.8 m in real
 * life, modelled slightly compressed.
 */
export function buildMetropolMersin(
  scene: THREE.Scene, cx: number, cz: number, width: number, depth: number, height: number, floors: number,
  ctx: LandmarkBuildContext
): void {
  const group = new THREE.Group();
  group.name = 'metropol-mersin';
  group.position.set(cx, 0, cz);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f1ec, roughness: 0.7 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb9bcb8, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x555c60, roughness: 0.5, metalness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x23292d, roughness: 0.5 });
  const glassMat = litWindows(new THREE.MeshStandardMaterial({ color: 0x2e4650, roughness: 0.12, metalness: 0.35 }));
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2418, emissiveIntensity: 1.4 });

  // Shaft: four window faces joined by plain cut corners
  const wide = litPaintedWindows(new THREE.MeshStandardMaterial({ map: createMetropolFacadeTexture(22, floors), roughness: 0.68 }));
  const narrow = litPaintedWindows(new THREE.MeshStandardMaterial({ map: createMetropolFacadeTexture(14, floors), roughness: 0.68 }));
  const outline = towerOutline(width, depth);
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    const mat = i % 2 === 1 ? whiteMat : i % 4 === 0 ? wide : narrow;
    addMesh(group, facePanel(ax, az, bx, bz, 0, height), mat, 0, 0, 0);
    // Parapet standing slightly proud of the shaft
    const length = Math.hypot(bx - ax, bz - az);
    const parapet = partBox(group, length + 0.3, 1.7, 0.7, whiteMat, (ax + bx) / 2, height + 0.75, (az + bz) / 2);
    parapet.rotation.y = -Math.atan2(bz - az, bx - ax);
    // Railing on top of it, for the visitors of the roof
    for (const y of [1.95, 2.3]) {
      partBox(group, length + 0.1, 0.07, 0.07, steelMat, (ax + bx) / 2, height + y, (az + bz) / 2, false).rotation.y = parapet.rotation.y;
    }
    const posts = Math.max(1, Math.round(length / 2.4));
    for (let k = 0; k < posts; k++) partBox(group, 0.08, 0.75, 0.08, steelMat, ax + ((bx - ax) * k) / posts, height + 1.95, az + ((bz - az) * k) / posts, false);
  });
  addMesh(group, new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), roofMat, 0, height, 0);
  partBox(group, width * 0.4, 3.4, depth * 0.42, whiteMat, -3, height + 1.7, 0);
  partBox(group, 5, 1.6, 4, steelMat, 9, height + 0.9, 2);
  for (const [x, z, h] of [[-9, 1, 13], [6, -3, 10]] as const) {
    partCylinder(group, 0.12, 0.3, h, steelMat, x, height + h / 2, z, 6);
    for (let y = 3; y < h; y += 2.4) partBox(group, 1.1, 0.12, 0.12, steelMat, x, height + y, z, false);
    partBox(group, 0.4, 0.4, 0.4, beaconMat, x, height + h + 0.2, z, false);
  }

  // Shopping centre: cream panels between brown posts and bands
  const podium = { w: 62, d: 40, z: -3, floor: 3.4, levels: 5 };
  const podiumH = podium.floor * podium.levels;
  const brownMat = createStuccoMaterial('#7d5442', 6, 2);
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xe7dcc2, roughness: 0.85 });
  const awningMats = [0xc8392f, 0x2f6fb0, 0x3b8a4c].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
  const front = podium.z + podium.d / 2;
  const court = 9; // width of the open galleries in the middle of the front
  const wing = (podium.w - court) / 2;
  partBox(group, podium.w, podiumH, podium.d - 5, brownMat, 0, podiumH / 2, podium.z - 2.5);
  for (const side of [-1, 1]) partBox(group, wing, podiumH, 5, brownMat, side * (court + wing) * 0.5, podiumH / 2, front - 2.5);
  partBox(group, podium.w + 0.8, 1, podium.d + 0.8, brownMat, 0, podiumH + 0.5, podium.z);
  partBox(group, podium.w - 1, 0.1, podium.d - 1, roofMat, 0, podiumH + 1.02, podium.z, false);
  const panels: THREE.BufferGeometry[] = [];
  const panes: THREE.BufferGeometry[] = [];
  const skipCourt = (x: number): boolean => Math.abs(x) < court / 2 + 1;
  for (let level = 1; level < podium.levels; level++) {
    const y = (level + 0.5) * podium.floor;
    for (let x = -podium.w / 2 + 1.7; x < podium.w / 2 - 1; x += 2.66) {
      for (const side of [-1, 1]) {
        if (side > 0 && skipCourt(x)) continue;
        const z = podium.z + (side * podium.d) / 2;
        panels.push(translated(new THREE.BoxGeometry(1.75, podium.floor - 0.55, 0.36), x - 0.25, y, z));
        panes.push(translated(new THREE.BoxGeometry(0.46, podium.floor - 0.55, 0.12), x + 0.98, y, z));
      }
    }
    for (let z = podium.z - podium.d / 2 + 1.7; z < front - 1; z += 2.66) {
      for (const side of [-1, 1]) {
        const x = (side * podium.w) / 2;
        panels.push(translated(new THREE.BoxGeometry(0.36, podium.floor - 0.55, 1.75), x, y, z - 0.25));
        panes.push(translated(new THREE.BoxGeometry(0.12, podium.floor - 0.55, 0.46), x, y, z + 0.98));
      }
    }
    // Gallery with a blue rail in the open court
    partBox(group, court, 0.35, 3.4, creamMat, 0, level * podium.floor, front - 1.9);
    partBox(group, court, 0.9, 0.12, creamMat, 0, level * podium.floor + 0.6, front - 0.3, false);
    partBox(group, court, 0.09, 0.14, awningMats[1], 0, level * podium.floor + 1.12, front - 0.3, false);
    partBox(group, court - 1, 2.4, 0.1, darkMat, 0, level * podium.floor + 1.6, front - 4.95, false);
  }
  const panelMesh = mergedMesh(panels, creamMat);
  const paneMesh = mergedMesh(panes, glassMat);
  if (panelMesh) group.add(panelMesh);
  if (paneMesh) group.add(paneMesh);
  // Glass dome over the atrium, in front of the tower
  addMesh(group, new THREE.SphereGeometry(4.4, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), glassMat, 0, podiumH + 1, front - 5.2);

  // Street front: shop windows, signs and awnings
  PODIUM_SHOPS.forEach(([name, color], i) => {
    const side = i < 4 ? -1 : 1;
    const x = side * (court / 2 + 3.4 + (i % 4) * 6.55);
    partBox(group, 5.9, 2.4, 0.12, glassMat, x, 1.35, front + 0.02, false);
    for (const dx of [-2.95, 0, 2.95]) partBox(group, 0.12, 2.4, 0.18, steelMat, x + dx, 1.35, front + 0.06, false);
    const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(name, '', color, '#ffffff', '#f2c14e'), roughness: 0.5 });
    partBox(group, 6, 0.85, 0.2, darkMat, x, 3.05, front + 0.08, false);
    partPanel(group, 5.8, 0.75, sign, x, 3.05, front + 0.2);
    partBox(group, 5.9, 0.08, 1.7, awningMats[i % 3], x, 2.65, front + 0.9).rotation.x = 0.28;
  });
  partBox(group, court, 0.3, 4, creamMat, 0, 0.15, front - 1.8, false);
  const name = new THREE.MeshStandardMaterial({ map: createSignTexture('MERTİM', 'MERSİN TİCARET MERKEZİ', '#e7dcc2', '#7d2f25', '#7d5442'), roughness: 0.6 });
  partPanel(group, court - 0.6, 1.5, name, 0, podiumH + 0.1, front + 0.46);

  scene.add(group);
  // Solid up to the roof, where the barrier and the plant rooms take over
  addBoxCollider(ctx, cx, cz + podium.z, podium.w, podium.d, 'Metropol Mersin', '#eef0ee');
  ctx.colliders[ctx.colliders.length - 1].maxY = ROOF_LEVEL;
  const onRoof = (x: number, z: number, w: number, d: number): void => {
    ctx.colliders.push({ minX: cx + x - w / 2, maxX: cx + x + w / 2, minZ: cz + z - d / 2, maxZ: cz + z + d / 2, minY: ROOF_LEVEL, label: 'roof plant room' });
  };
  onRoof(-3, 0, width * 0.4, depth * 0.42);
  onRoof(9, 2, 5, 4);
  onRoof(6, -3, 0.8, 0.8);
  for (const box of roofBarriers(width, depth)) ctx.colliders.push({ ...box, minX: box.minX + cx, maxX: box.maxX + cx, minZ: box.minZ + cz, maxZ: box.maxZ + cz });
}
