/** Light box across the whole front of a shop, in front of the first balconies. */
import * as THREE from 'three';
import type { ShopBuildingSpec } from '../../data/city/types';
import { partBox, partPanel } from '../items/common';
import { drawBankLogo } from './bankFront';

const HEIGHT = 2.5;
const DEPTH = 1.6;
/** Room beside the ends of the wall. */
const MARGIN = 0.3;
const PIXELS = 80;

function lettering({ shopName, shopSub, signBg, signText, signAccent, bank }: ShopBuildingSpec, width: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.round(width * PIXELS), HEIGHT * PIXELS];
  const c = canvas.getContext('2d')!;
  c.fillStyle = signBg;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.strokeStyle = signAccent;
  c.lineWidth = 7;
  c.strokeRect(9, 9, canvas.width - 18, canvas.height - 18);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = signText;
  c.font = '900 112px "Arial Black", "Helvetica Neue", Arial, sans-serif';
  c.fillText(shopName, canvas.width / 2, 92, canvas.width - (bank ? 420 : 70));
  if (bank) {
    const name = Math.min(c.measureText(shopName).width, canvas.width - 420);
    drawBankLogo(c, (canvas.width - name) / 2 - 110, canvas.height / 2, 78, signBg);
  }
  c.fillStyle = signAccent;
  c.font = 'bold 36px "Helvetica Neue", Arial, sans-serif';
  c.fillText(shopSub, canvas.width / 2, 167, canvas.width - 90);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * `corner` is the end (1 is +X) at which the sign goes on around the house. The
 * box on the `main` front reaches over the corner, and the one on the other
 * wall ends against it, with lettering across both.
 */
export function addBigSign(parent: THREE.Object3D, spec: ShopBuildingSpec, faceDist: number, corner: 1 | -1 | null = null, main = true): void {
  const y = 4.3;
  const width = spec.width - MARGIN * 2 + (corner ? MARGIN + DEPTH : 0);
  const x = corner ? (corner * (MARGIN + DEPTH)) / 2 : 0;
  const solid = main || !corner ? width : width - DEPTH;
  const box = partBox(parent, solid, HEIGHT, DEPTH, new THREE.MeshStandardMaterial({ color: spec.signBg, roughness: 0.5 }), x - ((corner ?? 0) * (width - solid)) / 2, y, faceDist + DEPTH / 2);
  box.name = 'big-shop-sign';
  const map = lettering(spec, width);
  partPanel(parent, width - 0.1, HEIGHT - 0.1, new THREE.MeshStandardMaterial({ map, roughness: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 }), x, y, faceDist + DEPTH + 0.02);
}
