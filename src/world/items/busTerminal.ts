import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { createSignTexture } from '../textures';
import { buildBus } from './bus';
import { addBoxCollider, collapseByMaterial, partBox, partCylinder, partPanel, twoSidedSign } from './common';
import { litWindows } from '../night';

const PLATFORMS = ['ADANA', 'ANTALYA', 'ANKARA', 'KONYA', 'İSTANBUL'];

/** Otogar: ticket hall with covered platforms in front. The platforms face +Z. */
export function buildBusTerminal(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  colliders?: BoxCollider[],
  buildings?: BuildingFootprint[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'bus-terminal';
  group.position.set(cx, 0, cz);

  const wall = new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.82 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x1b7b8d, roughness: 0.5, metalness: 0.12 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x24485a, roughness: 0.12, metalness: 0.5 }));
  const frame = new THREE.MeshStandardMaterial({ color: 0x4b565c, roughness: 0.45, metalness: 0.45 });
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x4a5054, roughness: 0.95 });
  const paving = new THREE.MeshStandardMaterial({ color: 0xc5c0b2, roughness: 0.9 });
  const line = new THREE.MeshStandardMaterial({ color: 0xf0c248, roughness: 0.75 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });

  const hallW = width - 6;
  const hallD = 11;
  const hallZ = -depth / 2 + hallD / 2 + 1;
  const frontZ = hallZ + hallD / 2;
  const height = 7;
  partBox(group, width, 0.12, depth, asphalt, 0, 0.06, 0, false);
  partBox(group, hallW, 0.14, 6.4, paving, 0, 0.14, frontZ + 3.2, false);
  partBox(group, hallW, height, hallD, wall, 0, height / 2, hallZ);
  partBox(group, hallW + 0.8, 0.6, hallD + 0.8, teal, 0, height + 0.3, hallZ);

  const panes = Math.floor((hallW - 2) / 4);
  for (let i = 0; i < panes; i++) {
    const x = (i - (panes - 1) / 2) * 4;
    partBox(group, 3.6, 3, 0.12, glass, x, 1.75, frontZ + 0.03, false);
    partBox(group, 0.12, 3, 0.2, frame, x, 1.75, frontZ + 0.03, false);
    partBox(group, 3, 1.2, 0.1, glass, x, 5.5, hallZ - hallD / 2 - 0.03, false);
  }
  const signTex = createSignTexture('MERSİN OTOGARI', 'ŞEHİRLERARASI OTOBÜS TERMİNALİ', '#1b7b8d', '#ffffff', '#f2c43d');
  partBox(group, 16.4, 2.3, 0.2, teal, 0, height + 1.7, frontZ);
  partPanel(group, 16, 2, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }), 0, height + 1.7, frontZ + 0.12);

  // Platform canopy with a destination board over each bay
  partBox(group, hallW, 0.25, 6.6, teal, 0, 4.5, frontZ + 3.3);
  const bay = hallW / PLATFORMS.length;
  PLATFORMS.forEach((destination, i) => {
    const x = (i - (PLATFORMS.length - 1) / 2) * bay;
    const tex = createSignTexture(destination, `PERON ${i + 1}`, '#12191e', '#ffc53d', '#ffffff');
    partPanel(group, 3.6, 0.9, twoSidedSign(tex, 0.4), x, 5.15, frontZ + 6.55);
    partBox(group, 2.6, 0.1, 0.55, wood, x + 1.5, 0.62, frontZ + 1.5);
    for (const dx of [-1.1, 1.1]) partBox(group, 0.1, 0.4, 0.5, frame, x + 1.5 + dx, 0.4, frontZ + 1.5, false);
  });
  for (let i = 0; i <= PLATFORMS.length; i++) {
    const x = (i - PLATFORMS.length / 2) * bay * 0.98;
    partCylinder(group, 0.15, 0.18, 4.3, frame, x, 2.3, frontZ + 5.9, 8);
    addBoxCollider(colliders, cx + x, cz + frontZ + 5.9, 0.5, 0.5, 'otogar column');
    partBox(group, 0.16, 0.02, 12, line, x, 0.13, frontZ + 12.8, false);
  }

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, cx, cz + hallZ, hallW + 0.8, hallD + 0.8, 'Mersin Otogarı');
  // Two coaches waiting nose-in at the platforms
  for (const [i, destination] of [[1, 'ANTALYA'], [3, 'KONYA']] as const) {
    buildBus(scene, cx + (i - 2) * bay, cz + frontZ + 13, Math.PI / 2, colliders, '33', destination);
  }
  buildings?.push({ x: cx, z: cz + hallZ, width: hallW, depth: hallD, color: '#1b7b8d', label: 'Mersin Otogarı' });
  return group;
}
