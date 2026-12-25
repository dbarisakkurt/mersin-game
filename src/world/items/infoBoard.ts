import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { addRotatedCollider, collapseByMaterial, partBox, partCylinder } from './common';

function createMapTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create info board map.');
  ctx.fillStyle = '#f2efe4';
  ctx.fillRect(0, 0, 768, 512);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 768, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 30, 34);
  ctx.font = '20px Arial, sans-serif';
  ctx.fillStyle = '#dbeef5';
  ctx.fillText(subtitle, 32, 66);

  ctx.fillStyle = '#bfe0e8';
  ctx.fillRect(0, 390, 768, 122);
  ctx.fillStyle = '#8ec7d6';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(60 + i * 120, 452 + Math.sin(i) * 10, 70, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#b8d8a4';
  const parks: Array<[number, number, number, number]> = [[58, 286, 174, 64], [430, 242, 142, 82], [270, 140, 110, 56], [628, 300, 96, 52]];
  for (const [px, py, pw, ph] of parks) {
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 12);
    ctx.fill();
  }
  ctx.strokeStyle = '#f7f3ea';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(20, 352);
  ctx.lineTo(748, 352);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, 184);
  ctx.lineTo(748, 184);
  ctx.stroke();
  ctx.strokeStyle = '#8d9599';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(20, 352);
  ctx.lineTo(748, 352);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, 184);
  ctx.lineTo(748, 184);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#d7d2c5';
  for (const x of [120, 238, 356, 474, 592, 690]) {
    ctx.fillRect(x - 9, 96, 18, 294);
  }
  ctx.fillStyle = '#3c4a52';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('SAHİL YOLU', 280, 338);
  ctx.fillText('GMK BULVARI', 280, 168);
  ctx.fillStyle = '#2b6856';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('KÜLTÜR PARK', 72, 322);
  ctx.fillText('CITY PARK', 444, 288);
  ctx.fillText('MERSİN LİMANI', 420, 404);

  const px = 470;
  const py = 352;
  ctx.fillStyle = '#d53d2f';
  ctx.beginPath();
  ctx.arc(px, py, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#a52b20';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('BURADASINIZ', px + 24, py + 2);

  ctx.fillStyle = '#1d3d50';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('MERSİN BÜYÜKŞEHİR BELEDİYESİ', 30, 488);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 500, 768, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildInfoBoard(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY: number,
  title: string,
  subtitle: string,
  colliders?: BoxCollider[],
  accent = '#1d5262'
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'city-info-board';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const steel = new THREE.MeshStandardMaterial({ color: 0x2b5f75, roughness: 0.4, metalness: 0.62 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x263137, roughness: 0.5, metalness: 0.45 });
  const panelMat = new THREE.MeshStandardMaterial({ color: 0xe9e6da, roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9dbfca, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.24, depthWrite: false });

  partBox(group, 4.1, 0.22, 1.35, dark, 0, 0.11, 0);
  for (const side of [-1, 1]) {
    partBox(group, 0.16, 2.7, 0.16, steel, side * 1.78, 1.4, 0);
    partBox(group, 0.75, 0.1, 0.95, steel, side * 1.78, 0.17, 0, false);
  }
  partBox(group, 3.85, 2.08, 0.2, dark, 0, 2.05, 0);
  partBox(group, 3.7, 1.94, 0.1, panelMat, 0, 2.05, 0.1, false);
  partBox(group, 4.2, 0.16, 1.0, steel, 0, 3.32, 0);
  partBox(group, 4.05, 0.055, 1.25, glass, 0, 3.4, 0.02, false).rotation.x = 0.1;

  const mapTex = createMapTexture(title, subtitle, accent);
  const faceMat = new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.38, emissive: 0x101820, emissiveIntensity: 0.2 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.72), faceMat);
  face.position.set(0, 2.05, 0.165);
  group.add(face);
  const faceBack = face.clone();
  faceBack.position.z = -0.165;
  faceBack.rotation.y = Math.PI;
  group.add(faceBack);

  const headerTex = createTextTextureSafe(title, accent);
  const header = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 0.44), new THREE.MeshStandardMaterial({ map: headerTex, roughness: 0.4 }));
  header.position.set(0, 3.55, 0.48);
  header.rotation.x = -0.1;
  group.add(header);
  for (const side of [-1, 1]) {
    partCylinder(group, 0.045, 0.045, 0.5, dark, side * 1.9, 3.74, 0.45, 8);
    partBox(group, 0.08, 0.25, 0.34, dark, side * 1.9, 3.74, 0.45, false);
  }
  partBox(group, 1.2, 0.03, 0.3, new THREE.MeshStandardMaterial({ color: 0xfff2bf, emissive: 0xffe3a0, emissiveIntensity: 0.7, roughness: 0.4 }), 0, 3.67, 0.45, false);

  collapseByMaterial(group);
  scene.add(group);
  addRotatedCollider(colliders, x, z, 4.2, 1.35, rotY, 'information board');
  return group;
}

let headerCache: Map<string, THREE.CanvasTexture> | undefined;
function createTextTextureSafe(text: string, accent: string): THREE.CanvasTexture {
  if (!headerCache) headerCache = new Map();
  const key = `${text}|${accent}`;
  const existing = headerCache.get(key);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create info board header.');
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 80);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 41, 480);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  headerCache.set(key, tex);
  return tex;
}
