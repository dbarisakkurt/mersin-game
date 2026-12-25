import * as THREE from 'three';
import type { BillboardData } from '../../data/city/types';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { addBoxCollider, addRotatedCollider, partBox, partCylinder, partPanel } from './common';

const metal = new THREE.MeshStandardMaterial({ color: 0x3f484d, roughness: 0.5, metalness: 0.55 });
const plaster = new THREE.MeshStandardMaterial({ color: 0xe6dfcd, roughness: 0.85 });
const cap = new THREE.MeshStandardMaterial({ color: 0x1f5a4a, roughness: 0.55, metalness: 0.25 });

/** Roadside board or round poster column. The board is readable from both sides. */
export function buildBillboard(
  scene: THREE.Object3D,
  x: number,
  z: number,
  { style, title, subtitle, color, rotDeg = 0 }: Pick<BillboardData, 'style' | 'title' | 'subtitle' | 'color' | 'rotDeg'>,
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  const rotY = THREE.MathUtils.degToRad(rotDeg);
  group.name = style === 'board' ? 'billboard' : 'poster-column';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const poster = new THREE.MeshStandardMaterial({
    map: createSignTexture(title, subtitle, color, '#ffffff', '#f2c14e'),
    roughness: 0.5,
  });

  if (style === 'board') {
    partBox(group, 6.4, 2.0, 0.22, metal, 0, 3.6, 0);
    for (const side of [-1, 1]) {
      partCylinder(group, 0.1, 0.13, 2.7, metal, side * 2.2, 1.35, 0, 8);
      partPanel(group, 6.1, 1.7, poster, 0, 3.6, side * 0.12, side > 0 ? 0 : Math.PI);
    }
    addRotatedCollider(colliders, x, z, 4.8, 0.4, rotY, 'billboard');
  } else {
    partCylinder(group, 0.72, 0.78, 0.35, metal, 0, 0.17, 0, 18);
    partCylinder(group, 0.62, 0.62, 2.7, plaster, 0, 1.6, 0, 18);
    partCylinder(group, 0.8, 0.8, 0.16, cap, 0, 3.0, 0, 18);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), cap);
    dome.position.y = 3.08;
    dome.scale.y = 0.6;
    group.add(dome);
    // Three rows of three curved posters around the column
    for (let i = 0; i < 9; i++) {
      const sheet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.635, 0.635, 0.46, 10, 1, true, ((i % 3) / 3) * Math.PI * 2, 1.9),
        poster
      );
      sheet.position.y = 1.05 + Math.floor(i / 3) * 0.6;
      group.add(sheet);
    }
    addBoxCollider(colliders, x, z, 1.5, 1.5, 'poster column');
  }
  scene.add(group);
  return group;
}
