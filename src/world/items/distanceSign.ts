import * as THREE from 'three';
import type { DestinationData } from '../../data/city/types';
import type { BoxCollider } from '../../types';
import { addBoxCollider, partBox, partPanel } from './common';

const GREEN = '#17633d';
const ROW = 106;

function createDistanceTexture(destinations: readonly DestinationData[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 68 + ROW * destinations.length;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create the distance sign.');
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#f5f2e8';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
  ctx.font = 'bold 70px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  destinations.forEach(({ name, km }, row) => {
    const y = 88 + ROW * row;
    ctx.textAlign = 'left';
    ctx.fillText(name, 150, y, 560);
    ctx.textAlign = 'right';
    ctx.fillText(`${km} km`, 970, y);
    ctx.beginPath();
    ctx.moveTo(72, y + 22);
    ctx.lineTo(72, y - 20);
    ctx.lineTo(54, y - 2);
    ctx.moveTo(72, y - 20);
    ctx.lineTo(90, y - 2);
    ctx.stroke();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Green road sign listing distances. The text faces +Z before rotation. */
export function buildDistanceSign(
  scene: THREE.Object3D,
  x: number,
  z: number,
  rotY: number,
  destinations: readonly DestinationData[],
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'distance-sign';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const postMat = new THREE.MeshStandardMaterial({ color: 0x555b5d, roughness: 0.62, metalness: 0.52 });
  const backMat = new THREE.MeshStandardMaterial({ color: GREEN, roughness: 0.48 });
  const faceMat = new THREE.MeshStandardMaterial({ map: createDistanceTexture(destinations), roughness: 0.48 });
  const height = 0.4 + destinations.length * 0.625;
  const centreY = 2.625 + height / 2;
  for (const side of [-1, 1]) {
    partBox(group, 0.14, centreY + height / 2, 0.14, postMat, side * 2.35, (centreY + height / 2) / 2, 0);
    addBoxCollider(
      colliders,
      x + Math.cos(rotY) * side * 2.35,
      z - Math.sin(rotY) * side * 2.35,
      0.4,
      0.4,
      'distance sign post'
    );
  }
  partBox(group, 5.3, height, 0.14, backMat, 0, centreY, 0.02);
  partPanel(group, 5.18, height - 0.12, faceMat, 0, centreY, 0.1);
  scene.add(group);
  return group;
}
