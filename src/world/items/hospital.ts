import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { createSignTexture } from '../textures';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel, partSphere } from './common';
import { litWindows } from '../night';

/** Overall plot, for spacing it from other buildings. */
export const HOSPITAL_SIZE = { width: 66, depth: 46 } as const;

function createHelipadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create the helipad.');
  ctx.fillStyle = '#4c5458';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f4f1e8';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c8342c';
  ctx.fillRect(78, 66, 26, 124);
  ctx.fillRect(152, 66, 26, 124);
  ctx.fillRect(78, 115, 100, 26);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Red crescent on white, as on Turkish hospitals. */
function createCrescentTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create the red crescent.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#d22730';
  ctx.beginPath();
  ctx.arc(60, 64, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(73, 64, 35, 0, Math.PI * 2);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A state hospital, or with a `subtitle` and `bandColor` of its own a private one. The entrances face +Z (south). */
export function buildHospital(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[],
  title = 'MERSİN DEVLET HASTANESİ',
  subtitle = 'T.C. SAĞLIK BAKANLIĞI',
  bandColor = '#7fb3bd'
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hospital';
  group.position.set(cx, 0, cz);

  const wall = new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.8 });
  const wallBand = new THREE.MeshStandardMaterial({ color: bandColor, roughness: 0.7 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x3f5a66, roughness: 0.6, metalness: 0.2 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x24485a, roughness: 0.12, metalness: 0.5 }));
  const red = new THREE.MeshStandardMaterial({ color: 0xc8342c, roughness: 0.5 });
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x4c5357, roughness: 0.95 });
  const paving = new THREE.MeshStandardMaterial({ color: 0xc9c4b7, roughness: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b969b, roughness: 0.4, metalness: 0.65 });
  const line = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.8 });
  const green = new THREE.MeshStandardMaterial({ color: 0x3f7a45, roughness: 0.92 });
  const lit = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe9c4, emissiveIntensity: 0.7, roughness: 0.4 });

  partBox(group, HOSPITAL_SIZE.width, 0.14, HOSPITAL_SIZE.depth, asphalt, 0, 0.07, 0, false);
  partBox(group, 58, 0.06, 5, paving, 0, 0.17, 6.5, false);

  // Six-storey ward block and a lower two-storey emergency wing to the east
  const floorH = 3.4;
  const mainH = floorH * 6 + 0.8;
  const mainX = -8;
  const mainZ = -8;
  const mainW = 44;
  const mainD = 18;
  const frontZ = mainZ + mainD / 2;
  partBox(group, mainW, mainH, mainD, wall, mainX, mainH / 2, mainZ);
  partBox(group, mainW + 0.8, 0.7, mainD + 0.8, trim, mainX, mainH + 0.35, mainZ);
  const wingX = 22;
  const wingH = 8;
  partBox(group, 16, wingH, 22, wall, wingX, wingH / 2, -6);
  partBox(group, 16.6, 0.5, 22.6, red, wingX, wingH + 0.25, -6);

  for (let floor = 0; floor < 6; floor++) {
    const y = 2.1 + floor * floorH;
    for (const side of [-1, 1]) {
      const z = mainZ + side * (mainD / 2 + 0.03);
      if (floor > 0) partBox(group, mainW + 0.1, 0.35, 0.12, wallBand, mainX, y - 1.45, z, false);
      for (let i = 0; i < 11; i++) {
        const x = mainX - 19.5 + i * 3.9;
        if (floor === 0 && side > 0 && Math.abs(x - mainX) < 6) continue;
        partBox(group, 2.5, 1.75, 0.1, glass, x, y, z, false);
        partBox(group, 0.1, 1.75, 0.16, trim, x, y, z, false);
      }
    }
    for (let j = 0; j < 4; j++) {
      partBox(group, 0.1, 1.75, 2.4, glass, mainX - mainW / 2 - 0.03, y, mainZ - 6 + j * 4, false);
    }
  }

  // Main entrance
  partBox(group, 9, 3.4, 0.14, glass, mainX, 1.85, frontZ + 0.05, false);
  for (const dx of [-3, 0, 3]) partBox(group, 0.14, 3.4, 0.22, trim, mainX + dx, 1.85, frontZ + 0.08, false);
  partBox(group, 13, 0.4, 5.6, trim, mainX, 4.0, frontZ + 2.8);
  partBox(group, 10, 0.06, 0.5, lit, mainX, 3.77, frontZ + 2.8, false);
  for (const dx of [-5.8, 5.8]) partCylinder(group, 0.2, 0.22, 3.8, wall, mainX + dx, 1.9, frontZ + 5.1, 10);
  const nameTex = createSignTexture(title, subtitle, '#f4f1ea', '#c8342c', '#3f5a66');
  partPanel(group, 20, 2.1, new THREE.MeshStandardMaterial({ map: nameTex, roughness: 0.45 }), mainX, mainH - 0.75, frontZ + 0.2);
  const crescent = new THREE.MeshStandardMaterial({ map: createCrescentTexture(), roughness: 0.5 });
  partBox(group, 3.3, 3.3, 0.16, red, mainX - 14, mainH - 0.9, frontZ + 0.1, false);
  partPanel(group, 3, 3, crescent, mainX - 14, mainH - 0.9, frontZ + 0.2);

  // Emergency entrance with a covered ambulance bay
  partBox(group, 13, 0.4, 9, red, wingX, 4.4, 9.4);
  for (const dx of [-5.8, 5.8]) partCylinder(group, 0.2, 0.22, 4.2, wall, wingX + dx, 2.1, 13.2, 10);
  partBox(group, 6, 3, 0.14, glass, wingX, 1.65, 5.05, false);
  partBox(group, 0.12, 3, 0.2, trim, wingX, 1.65, 5.08, false);
  partBox(group, 10, 0.06, 0.6, lit, wingX, 4.17, 9.4, false);
  const erTex = createSignTexture('ACİL', '7 / 24 • AMBULANS GİRİŞİ', '#c8342c', '#ffffff', '#ffffff');
  partPanel(group, 9, 1.8, new THREE.MeshStandardMaterial({ map: erTex, roughness: 0.4 }), wingX, 5.55, 13.72);
  partBox(group, 9.3, 2.0, 0.16, wall, wingX, 5.55, 13.6);
  for (const dx of [-4, 4]) partBox(group, 0.16, 0.02, 11, line, wingX + dx, 0.16, 11.5, false);
  for (const dx of [-6, 0, 6]) partBox(group, 2.3, 1.6, 0.1, glass, wingX + dx, 6.4, 5.05, false);

  // Rooftop helipad, plant rooms and mast
  const padY = mainH + 0.9;
  partCylinder(group, 6.6, 6.6, 0.5, steel, mainX + 10, padY, mainZ, 28);
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(6.3, 28),
    new THREE.MeshStandardMaterial({ map: createHelipadTexture(), roughness: 0.9 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(mainX + 10, padY + 0.27, mainZ);
  group.add(pad);
  partBox(group, 7, 2.6, 6, wall, mainX - 13, mainH + 1.9, mainZ - 1);
  for (const dx of [-6, -3]) partBox(group, 2, 1.4, 2.4, steel, mainX + dx, mainH + 1.3, mainZ + 2);
  partCylinder(group, 0.07, 0.11, 6, steel, mainX - 13, mainH + 6, mainZ - 1, 8);

  // Parking bays, planters and flag in front
  for (let i = 0; i <= 8; i++) partBox(group, 0.12, 0.02, 5.2, line, -29 + i * 3.4, 0.15, 19, false);
  for (const x of [-24, -16, 4]) {
    partBox(group, 4.6, 0.55, 1.4, paving, x, 0.4, 10.4);
    for (const dx of [-1.4, 0, 1.4]) partSphere(group, 0.62, green, x + dx, 0.95, 10.4, 8, 6);
  }
  addFlagpole(group, 10.5, 12.5, 11, steel);

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, cx + mainX, cz + mainZ, mainW + 0.8, mainD + 0.8, title);
  addBoxCollider(colliders, cx + wingX, cz - 6, 16.6, 22.6, 'hospital emergency wing');
  for (const dx of [-5.8, 5.8]) {
    addBoxCollider(colliders, cx + mainX + dx, cz + frontZ + 5.1, 0.5, 0.5, 'hospital column');
    addBoxCollider(colliders, cx + wingX + dx, cz + 13.2, 0.5, 0.5, 'hospital column');
  }
  for (const x of [-24, -16, 4]) addBoxCollider(colliders, cx + x, cz + 10.4, 4.6, 1.4, 'hospital planter');
  buildings?.push({ x: cx, z: cz - 6, width: 62, depth: 24, color: '#f1efe8', label: title });
  return group;
}
