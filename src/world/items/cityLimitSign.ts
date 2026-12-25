import * as THREE from 'three';
import type { CityLimitData } from '../../data/city/types';
import type { BoxCollider } from '../../types';
import { addBoxCollider, partBox, partPanel } from './common';

const BLUE = '#0b4ea2';
const WIDTH = 4.6;
const HEIGHT = 2.7;
const PIXELS = 200;

function createCityLimitTexture({ city, population, elevation }: CityLimitData): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH * PIXELS, HEIGHT * PIXELS];
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create the city limit sign.');
  const { width, height } = canvas;
  ctx.fillStyle = BLUE;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.strokeRect(20, 20, width - 40, height - 40);
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = 'bold 168px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(city, width / 2, 146, width - 100);
  ctx.font = 'bold 92px "Helvetica Neue", Arial, sans-serif';
  [`Nüfus: ${population}`, `Rakım: ${elevation}`].forEach((line, row) => ctx.fillText(line, width / 2, 312 + row * 124, width - 100));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The blue sign at the entrance of every Turkish city, with its population and its height above the sea. The text faces +Z. */
export function buildCityLimitSign(scene: THREE.Object3D, sign: CityLimitData, colliders?: BoxCollider[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'city-limit-sign';
  const post = new THREE.MeshStandardMaterial({ color: 0x8b9296, roughness: 0.5, metalness: 0.55 });
  const back = new THREE.MeshStandardMaterial({ color: 0x9aa1a5, roughness: 0.55, metalness: 0.4 });
  const face = new THREE.MeshStandardMaterial({ map: createCityLimitTexture(sign), roughness: 0.45 });
  const bottom = 1.7;
  const top = bottom + HEIGHT;
  for (const x of [-1.6, 1.6]) {
    partBox(group, 0.14, top - 0.1, 0.14, post, x, (top - 0.1) / 2, -0.12);
    addBoxCollider(colliders, x, -0.12, 0.4, 0.4, 'city limit sign post');
  }
  partBox(group, WIDTH, HEIGHT, 0.08, back, 0, bottom + HEIGHT / 2, 0);
  partPanel(group, WIDTH - 0.04, HEIGHT - 0.04, face, 0, bottom + HEIGHT / 2, 0.05);
  scene.add(group);
  return group;
}
