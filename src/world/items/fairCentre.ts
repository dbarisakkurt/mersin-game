/**
 * Yenişehir Fuar Merkezi (CNR Expo) at GMK Bulvarı and 34. Cadde. From a photo:
 * plain cream halls with blue struts, a raised white block with the red name in
 * the middle, and below it a curved grey canopy with the name of the
 * municipality over a glazed entrance between round columns.
 */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { createSignTexture } from '../textures';
import { buildTree } from '../trees';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

const HALL_HEIGHT = 11;
const BLOCK_HEIGHT = 13.4;
const BLOCK_WIDTH = 25;
/** Depth of the paved forecourt between the halls and the street. */
const FORECOURT = 15;
const CANOPY = { chord: 40, bulge: 5, y: 5.6, height: 1.3 } as const;

function createLettering(width: number, height: number, background: string, draw: (context: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create canvas texture.');
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  context.textBaseline = 'middle';
  draw(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const FONT = '"Helvetica Neue", Arial, sans-serif';

/** The first half of the name is heavy, the second light. */
const createName = (): THREE.CanvasTexture => createLettering(1024, 192, '#f3f1ec', (context) => {
  context.fillStyle = '#b3202f';
  context.textAlign = 'right';
  context.font = `900 170px ${FONT}`;
  context.fillText('CNR', 478, 102);
  context.textAlign = 'left';
  context.font = `300 170px ${FONT}`;
  context.fillText('EXPO', 482, 102);
});

export function buildFairCentre(city: CityContext, width: number, depth: number, title: string): THREE.Group {
  const { scene, colliders, buildings } = city;
  const group = new THREE.Group();
  group.name = 'fair-centre';
  const paint = (color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const [cream, white, blue] = [paint(0xddd8cc), paint(0xf3f1ec), paint(0x2464a8, 0.5)];
  const [glass, frame, grey] = [litWindows(paint(0x24404a, 0.12, 0.45), 0.5), paint(0xe8e8e4, 0.6), paint(0xa9b0b8, 0.45, 0.35)];
  const [roof, paving, step, pale] = [paint(0x9aa1a5, 0.7, 0.2), paint(0xc9a994, 0.92), paint(0x55565a), paint(0x9cc3dc, 0.5)];

  const hallDepth = depth - FORECOURT;
  const hallZ = -depth / 2 + hallDepth / 2;
  const front = hallZ + hallDepth / 2;

  partBox(group, width, 0.1, FORECOURT, paving, 0, 0.05, front + FORECOURT / 2, false);
  partBox(group, width, HALL_HEIGHT, hallDepth, cream, 0, HALL_HEIGHT / 2, hallZ);
  partBox(group, width + 0.4, 0.35, hallDepth + 0.4, white, 0, HALL_HEIGHT + 0.1, hallZ);
  // Three halls side by side, each under its own low vault
  const hall = width / 3;
  for (let i = -1; i <= 1; i++) {
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(hall / 2, hall / 2, hallDepth - 5, 20, 1, false, Math.PI / 2, Math.PI), roof);
    vault.rotation.x = Math.PI / 2;
    vault.scale.z = 0.24;
    vault.position.set(i * hall, HALL_HEIGHT + 0.2, hallZ - 2);
    vault.castShadow = true;
    group.add(vault);
  }

  // Raised block with the name
  partBox(group, BLOCK_WIDTH, BLOCK_HEIGHT, 5, white, 0, BLOCK_HEIGHT / 2, front - 2.1);
  partPanel(group, 20, 3.75, new THREE.MeshStandardMaterial({ map: createName(), roughness: 0.6 }), 0, 10.9, front + 0.42);
  for (const x of [-BLOCK_WIDTH / 2, BLOCK_WIDTH / 2]) partBox(group, 0.5, BLOCK_HEIGHT - 1.4, 0.4, blue, x, (BLOCK_HEIGHT - 1.4) / 2, front + 0.5, false);
  for (const x of [-5.4, 5.4]) {
    partBox(group, 7.4, 1.7, 0.1, frame, x, 7.75, front + 0.42, false);
    for (const dx of [-1.75, 1.75]) partBox(group, 3.3, 1.45, 0.1, glass, x + dx, 7.75, front + 0.46, false);
  }
  // Blue posts with the struts that hold the canopy
  for (const x of [-29, -18, 0, 18, 29]) {
    const y = front + (Math.abs(x) < BLOCK_WIDTH / 2 ? 0.5 : 0.15);
    partBox(group, 0.32, 4.4, 0.3, blue, x, 7.8, y, false);
    if (Math.abs(x) > CANOPY.chord / 2) continue;
    const strut = partCylinder(group, 0.12, 0.12, 4, pale, x, 7.6, y + 1.35, 8);
    strut.rotation.x = -0.75;
  }

  // Glazed entrance between round columns
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 9.2;
    partBox(group, 8.2, 4, 0.12, glass, x, 2.55, front + 0.5, false);
    for (let k = 0; k <= 6; k++) partBox(group, 0.09, 4, 0.18, frame, x - 4.1 + (k * 8.2) / 6, 2.55, front + 0.52, false);
    for (let k = 0; k <= 4; k++) partBox(group, 8.2, 0.09, 0.18, frame, x, 0.55 + k, front + 0.52, false);
  }
  for (let i = 0; i <= 4; i++) partCylinder(group, 0.5, 0.5, 5, white, (i - 2) * 9.2, 2.5, front + 0.75, 14);
  for (let i = 0; i < 3; i++) partBox(group, 26 - i * 1.4, 0.13, 3.2 - i * 0.55, step, 0, 0.13 + i * 0.13, front + 2.2 - i * 0.28, false);
  // Windows along the halls
  for (const side of [-1, 1]) {
    for (const x of [23.5, 30.5]) {
      partBox(group, 5.4, 2.2, 0.1, glass, side * x, 2.6, front + 0.05, false);
      partBox(group, 0.09, 2.2, 0.16, frame, side * x, 2.6, front + 0.06, false);
    }
    for (let z = -depth / 2 + 5; z < front - 3; z += 7) {
      partBox(group, 0.3, HALL_HEIGHT - 0.6, 0.5, blue, (side * width) / 2, HALL_HEIGHT / 2, z, false);
      partBox(group, 0.1, 1.2, 4, glass, side * (width / 2 + 0.02), 8.4, z + 3.4, false);
    }
  }

  // Canopy: louvres behind a curved band with the lettering
  const radius = ((CANOPY.chord / 2) ** 2 + CANOPY.bulge ** 2) / (2 * CANOPY.bulge);
  const reach = Math.asin(CANOPY.chord / 2 / radius);
  const centre = front + 0.6 + CANOPY.bulge - radius;
  const band = createLettering(2048, 72, '#a9b0b8', (context) => {
    context.fillStyle = '#2f5fa3';
    context.textAlign = 'center';
    context.font = `900 58px ${FONT}`;
    context.fillText('YENİŞEHİR BELEDİYESİ', 1024, 39);
  });
  const face = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, CANOPY.height, 32, 1, true, -reach, reach * 2),
    new THREE.MeshStandardMaterial({ map: band, roughness: 0.5, side: THREE.DoubleSide })
  );
  face.position.set(0, CANOPY.y, centre);
  face.castShadow = true;
  group.add(face);
  for (let row = 0; row < 11; row++) {
    const z = front + 0.8 + row * 0.42;
    const half = Math.sqrt(Math.max(0, radius ** 2 - (z - centre) ** 2)) - 0.3;
    if (half > 1) partBox(group, half * 2, 0.06, 0.26, white, 0, CANOPY.y + 0.1, z);
  }
  for (let x = -16; x <= 16; x += 4) {
    const length = Math.sqrt(radius ** 2 - x ** 2) + centre - front;
    partBox(group, 0.14, 0.26, length, blue, x, CANOPY.y - 0.1, front + length / 2, false);
  }

  // Name board at the street, and flags
  const board = new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'FUAR • KONGRE • SERGİ', '#1c4f91', '#ffffff', '#f2c14e'), roughness: 0.5 });
  const [boardX, boardZ] = [-width / 2 + 9, depth / 2 - 2.6];
  partBox(group, 11, 2.6, 0.3, blue, boardX, 2.6, boardZ);
  for (const turn of [0, Math.PI]) partPanel(group, 10.7, 2.35, board, boardX, 2.6, boardZ + (turn ? -0.17 : 0.17), turn);
  for (const dx of [-4, 4]) partBox(group, 0.3, 1.4, 0.3, grey, boardX + dx, 0.7, boardZ, false);
  addBoxCollider(colliders, boardX, boardZ, 11, 0.5, 'fuar board');
  for (const x of [22, 26, 30]) {
    addFlagpole(group, x, depth / 2 - 3, 9, grey);
    addBoxCollider(colliders, x, depth / 2 - 3, 0.4, 0.4, 'flagpole');
  }
  collapseByMaterial(group);
  scene.add(group);
  for (const x of [-33, -25, 25, 33]) scene.add(buildTree('palm', x, 0.1, front + 5.5, { colliders }));

  addBoxCollider(colliders, 0, hallZ, width, hallDepth, 'Yenişehir Fuar Merkezi');
  buildings.push({ x: 0, z: hallZ, width, depth: hallDepth, color: '#ddd8cc', label: 'Yenişehir Fuar Merkezi' });
  return group;
}
