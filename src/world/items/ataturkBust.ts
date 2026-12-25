/** The bust of Atatürk that stands in every school yard, between two flagpoles. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BoxCollider } from '../../types';
import { ball, block, loft } from '../loft';
import { addBoxCollider, addTurkishFlag, partBox, partCylinder, partPanel, partSphere } from './common';

const PEDESTAL = 1.62;
const POLE = 7.5;
const POLE_GAP = 1.75;

let bustShape: THREE.BufferGeometry | undefined;
/** Head and shoulders in a suit and tie, in metres, facing +Z; about half as large again as life. */
function bustGeometry(): THREE.BufferGeometry {
  if (bustShape) return bustShape;
  const parts: THREE.BufferGeometry[] = [
    // Chest, cut off to a narrow foot, and sloping shoulders
    loft([
      [0, 0, 0, 0.115, 0.085], [0, 0.03, 0, 0.12, 0.09], [0, 0.1, 0, 0.165, 0.1], [0, 0.2, 0.004, 0.225, 0.118], [0, 0.28, 0.004, 0.25, 0.122],
      [0, 0.335, -0.004, 0.232, 0.108], [0, 0.375, -0.012, 0.165, 0.088], [0, 0.405, -0.014, 0.085, 0.072],
    ], 28),
    // Neck, jaw, cheeks and a high forehead
    loft([[0, 0.37, -0.012, 0.07, 0.068], [0, 0.43, -0.004, 0.062, 0.066], [0, 0.48, 0.004, 0.062, 0.07]]),
    loft([
      [0, 0.432, 0.052, 0.026, 0.026], [0, 0.45, 0.04, 0.05, 0.058], [0, 0.49, 0.022, 0.07, 0.086], [0, 0.545, 0.01, 0.081, 0.1],
      [0, 0.6, 0.004, 0.084, 0.105], [0, 0.65, -0.002, 0.08, 0.1], [0, 0.69, -0.008, 0.062, 0.08], [0, 0.712, -0.012, 0.028, 0.04],
    ], 24),
    // Hair, combed back
    loft([[0, 0.53, -0.05, 0.072, 0.062], [0, 0.59, -0.036, 0.09, 0.082], [0, 0.65, -0.026, 0.087, 0.088], [0, 0.7, -0.022, 0.068, 0.076], [0, 0.726, -0.022, 0.03, 0.036]], 20),
    // Nose, mouth and chin
    loft([[0, 0.594, 0.1, 0.01, 0.012], [0, 0.55, 0.118, 0.014, 0.017], [0, 0.532, 0.11, 0.018, 0.013]], 10),
    block(0.05, 0.008, 0.012, 0, 0.503, 0.103), block(0.04, 0.01, 0.012, 0, 0.49, 0.1), ball(0, 0.458, 0.092, 0.02, 0.015, 0.013),
    // Shirt, tie and its knot
    loft([[0, 0.24, 0.112, 0.03, 0.018], [0, 0.34, 0.09, 0.05, 0.02], [0, 0.395, 0.062, 0.06, 0.018]], 12),
    block(0.036, 0.19, 0.014, 0, 0.25, 0.128, -0.16), block(0.042, 0.036, 0.024, 0, 0.36, 0.1, -0.3),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      block(0.042, 0.01, 0.018, side * 0.034, 0.598, 0.1, 0, side * 0.16), ball(side * 0.033, 0.578, 0.094, 0.014, 0.008, 0.009),
      ball(side * 0.05, 0.535, 0.076, 0.026, 0.02, 0.02), ball(side * 0.085, 0.565, 0, 0.01, 0.028, 0.018),
      // Collar and lapels
      block(0.05, 0.034, 0.012, side * 0.034, 0.385, 0.08, -0.4, side * 0.5),
      block(0.055, 0.2, 0.016, side * 0.07, 0.26, 0.118, -0.12, side * -0.34),
      block(0.07, 0.03, 0.016, side * 0.105, 0.335, 0.1, -0.3, side * 0.5)
    );
  }
  bustShape = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)), false).scale(1.25, 1.25, 1.25);
  return bustShape;
}

let inscription: THREE.CanvasTexture | undefined;
function inscriptionTexture(): THREE.CanvasTexture {
  if (inscription) return inscription;
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 640;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#121214';
  c.fillRect(0, 0, 384, 640);
  c.fillStyle = '#f0d890';
  c.textBaseline = 'middle';
  c.font = 'italic bold 84px Arial, sans-serif';
  ['NE', 'MUTLU', 'TÜRKÜM', 'DİYENE'].forEach((word, i) => c.fillText(word, 22, 78 + i * 98, 340));
  c.font = 'italic 74px "Snell Roundhand", "Segoe Script", "Brush Script MT", cursive';
  c.save();
  c.translate(70, 520);
  c.rotate(-0.12);
  c.fillText('K. Atatürk', 0, 0, 290);
  c.restore();
  // The stroke he drew under his name
  c.strokeStyle = '#f0d890';
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(80, 572);
  c.bezierCurveTo(160, 540, 260, 560, 352, 518);
  c.stroke();
  inscription = new THREE.CanvasTexture(canvas);
  inscription.colorSpace = THREE.SRGBColorSpace;
  inscription.anisotropy = 8;
  return inscription;
}

/** Four-sided block, wider at the foot, with flat faces. */
function taperedBox(bottom: number, top: number, height: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(top / Math.SQRT2, bottom / Math.SQRT2, height, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
}

/** Gilded bust on a black pedestal, looking towards +Z. */
export function buildAtaturkBust(parent: THREE.Object3D, x: number, z: number, colliders?: BoxCollider[], at: { x: number; z: number } = { x, z }): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ataturk-bust';
  group.position.set(x, 0.16, z);
  const gold = new THREE.MeshStandardMaterial({ color: 0xe6bb50, roughness: 0.36, metalness: 0.35, emissive: 0x4a3408, emissiveIntensity: 0.5 });
  const black = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.25, metalness: 0.15 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8ebed, roughness: 0.2, metalness: 0.35 });
  const paving = new THREE.MeshStandardMaterial({ color: 0xc9c2b4, roughness: 0.9 });

  partBox(group, 5.2, 0.1, 2.6, paving, 0, 0.05, 0, false);
  const [bottom, top] = [1.02, 0.66];
  const body = new THREE.Mesh(taperedBox(bottom, top, PEDESTAL), black);
  body.geometry.computeVertexNormals();
  body.position.y = 0.1 + PEDESTAL / 2;
  body.castShadow = true;
  group.add(body);
  partBox(group, top + 0.12, 0.07, top + 0.12, black, 0, 0.1 + PEDESTAL + 0.035, 0);

  const text = new THREE.MeshStandardMaterial({ map: inscriptionTexture(), roughness: 0.3, metalness: 0.2 });
  const panel = partPanel(group, 0.66, 1.1, text, 0, 0.98, 0);
  const lean = Math.atan2((bottom - top) / 2, PEDESTAL);
  panel.rotation.x = -lean;
  panel.position.z = bottom / 2 - ((0.98 - 0.1) / PEDESTAL) * ((bottom - top) / 2) + 0.012;

  const bust = new THREE.Mesh(bustGeometry(), gold);
  bust.name = 'ataturk-bust-figure';
  bust.position.y = 0.1 + PEDESTAL + 0.07;
  bust.castShadow = true;
  group.add(bust);

  for (const side of [-1, 1]) {
    const px = side * POLE_GAP;
    partBox(group, 0.36, 0.05, 0.36, chrome, px, 0.125, 0);
    partBox(group, 0.24, 0.09, 0.24, chrome, px, 0.19, 0);
    partCylinder(group, 0.045, 0.055, POLE, chrome, px, 0.1 + POLE / 2, 0, 10);
    partSphere(group, 0.09, gold, px, 0.1 + POLE + 0.05, 0);
    // Both flags fly to the outside, clear of the bust
    addTurkishFlag(group, side > 0 ? px + 0.05 : px - 0.05 - 1.5, POLE - 0.75, 0, 1);
    addBoxCollider(colliders, at.x + px, at.z, 0.36, 0.36, 'bayrak direği');
  }
  addBoxCollider(colliders, at.x, at.z, 1.05, 1.05, 'Atatürk büstü');
  parent.add(group);
  return group;
}
