/** What tells a branch of a big Turkish bank from the shops beside it: blue pillars, cash machines, a blade sign and the flag. */
import * as THREE from 'three';
import type { ShopBuildingSpec } from '../../data/city/types';
import { buildAtm } from '../props';
import { addTurkishFlag, partBox, partCylinder, partPanel } from '../items/common';
import type { CityContext } from './place';
import { litWindows } from '../night';

/** White ring with the letters of the bank in it, `radius` pixels wide, on the canvas at (x, y). */
export function drawBankLogo(c: CanvasRenderingContext2D, x: number, y: number, radius: number, blue: string): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = blue;
  c.beginPath();
  c.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
  c.fill();
  // An upright with three bars: a rounded "E"
  c.strokeStyle = '#ffffff';
  c.lineWidth = radius * 0.2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(radius * 0.42, -radius * 0.46);
  c.lineTo(-radius * 0.34, -radius * 0.46);
  c.lineTo(-radius * 0.34, radius * 0.46);
  c.lineTo(radius * 0.42, radius * 0.46);
  c.moveTo(-radius * 0.34, 0);
  c.lineTo(radius * 0.26, 0);
  c.stroke();
  c.restore();
}

function bladeTexture({ signBg }: ShopBuildingSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [160, 480];
  const c = canvas.getContext('2d')!;
  c.fillStyle = signBg;
  c.fillRect(0, 0, 160, 480);
  drawBankLogo(c, 80, 84, 60, signBg);
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.translate(80, 315);
  c.rotate(-Math.PI / 2);
  c.font = '800 54px Arial, sans-serif';
  c.fillText('BANKASI', 0, 2, 290);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function addBankFront({ scene, colliders }: CityContext, spec: ShopBuildingSpec, faceDist: number): void {
  const group = new THREE.Group();
  group.name = 'bank-front';
  const blue = new THREE.MeshStandardMaterial({ color: spec.signBg, roughness: 0.45 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3c9cd, roughness: 0.35, metalness: 0.6 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x6fa3c4, roughness: 0.1, metalness: 0.4 }));
  const half = spec.width / 2;

  // Pillars between tall panes, and a glass porch around the sliding door
  for (let i = 0; i <= 6; i++) partBox(group, 0.5, 3, 0.34, blue, (i / 6 - 0.5) * (spec.width - 0.7), 1.5, faceDist + 0.22);
  partBox(group, 3, 0.16, 1.5, steel, 0.3, 2.86, faceDist + 0.85);
  for (const side of [-1, 1]) partBox(group, 0.08, 2.75, 1.3, glass, 0.3 + side * 1.4, 1.4, faceDist + 0.75);
  for (const side of [-1, 1]) partBox(group, 1.2, 2.5, 0.06, glass, 0.3 + side * 0.64, 1.3, faceDist + 0.45, false);
  for (const side of [-1, 1]) {
    colliders.push({ minX: 0.3 + side * 1.4 - 0.1, maxX: 0.3 + side * 1.4 + 0.1, minZ: faceDist, maxZ: faceDist + 1.4, label: 'bank door' });
  }

  // Blade sign that can be read along the street
  const x = half + 0.14;
  const face = new THREE.MeshStandardMaterial({ map: bladeTexture(spec), roughness: 0.4 });
  partBox(group, 0.22, 4.8, 1.6, blue, x, 8.6, faceDist + 0.95);
  for (const side of [-1, 1]) partPanel(group, 1.5, 4.5, face, x + side * 0.12, 8.6, faceDist + 0.95, (side * Math.PI) / 2);

  partCylinder(group, 0.04, 0.04, 2.6, steel, -half + 0.6, 6.5, faceDist + 1.7, 8);
  addTurkishFlag(group, -half + 0.64, 7.1, faceDist + 1.7, 1.2);
  scene.add(group);
  for (const at of [half - 3.2, half - 5.8]) {
    buildAtm(scene, at, faceDist + 1, 0, { name: spec.shopName, color: spec.signBg, accent: '#ffffff' }, colliders);
  }
}
