import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { buildTree } from '../trees';
import { addBoxCollider, collapseByMaterial, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

const LABEL = 'Mersin HiltonSA';
const CREAM = '#efe4cc';

// The slab tower: long sides face the boulevard (+Z) and the sea (-Z)
const WIDTH = 44;
const DEPTH = 14;
const FLOORS = 14;
const FLOOR_HEIGHT = 3.2;
const LOBBY_HEIGHT = 5.4;
const CROWN_HEIGHT = 4.4;
const ROOF_Y = LOBBY_HEIGHT + FLOORS * FLOOR_HEIGHT;
const TOP_Y = ROOF_Y + CROWN_HEIGHT;
/** How deep the balconies are cut into the tower. */
const RECESS = 1.8;
/** Half the width of the blank wall between the two blocks of balconies. */
const BLANK_HALF = 4.2;
const CORNER_WIDTH = 2;
/** Half the width of the balconies on the short sides. */
const END_HALF = 4.6;

/** The lettering at the top of the tower: ring emblem, name and the blue "SA" disc. */
function createLogoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create canvas texture.');
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 1024, 224);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.strokeStyle = '#3f4c78';
  ctx.fillStyle = '#3f4c78';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.ellipse(130, 112, 104, 90, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(130, 112, 82, 69, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 104px Georgia, "Times New Roman", serif';
  ctx.fillText('H', 130, 116);

  ctx.font = '170px Georgia, "Times New Roman", serif';
  ctx.fillText('Hilton', 508, 116, 460);

  ctx.fillStyle = '#1674b8';
  ctx.beginPath();
  ctx.ellipse(886, 112, 124, 96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 128px Arial, sans-serif';
  ctx.fillText('SA', 886, 118);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The cream seafront tower with dark, recessed balconies, in a garden of palms. */
export function buildHiltonHotel(scene: THREE.Scene, colliders: BoxCollider[], buildings: BuildingFootprint[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'mersin-hilton';

  const wall = new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.82 });
  const shade = new THREE.MeshStandardMaterial({ color: 0xb09c7c, roughness: 0.9 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x3f4a50, roughness: 0.2, metalness: 0.1 }));
  const railing = new THREE.MeshStandardMaterial({ color: 0x54443a, roughness: 0.65 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.9 });
  const paving = new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.92 });
  const lawn = new THREE.MeshStandardMaterial({ color: 0x5c8a45, roughness: 0.95 });
  const hedge = new THREE.MeshStandardMaterial({ color: 0x47793d, roughness: 0.95 });
  const water = new THREE.MeshStandardMaterial({ color: 0x4fb4d2, roughness: 0.08, metalness: 0.15 });
  const logo = new THREE.MeshStandardMaterial({ map: createLogoTexture(), roughness: 0.7 });

  // --- Tower: a set-back core, wrapped in corners, blank walls and balcony slabs
  const balconyY = LOBBY_HEIGHT + (FLOORS * FLOOR_HEIGHT) / 2;
  const balconyHeight = FLOORS * FLOOR_HEIGHT;
  partBox(group, WIDTH - RECESS * 2, ROOF_Y, DEPTH - RECESS * 2, shade, 0, ROOF_Y / 2, 0);
  partBox(group, WIDTH, CROWN_HEIGHT, DEPTH, wall, 0, ROOF_Y + CROWN_HEIGHT / 2, 0);
  partBox(group, WIDTH - 1, 0.1, DEPTH - 1, roof, 0, TOP_Y + 0.05, 0, false);
  partBox(group, 13, 2.6, 7, wall, -4, TOP_Y + 1.3, 0);
  partBox(group, 5, 1.6, 5, roof, 12, TOP_Y + 0.8, 0);

  const cornerDepth = DEPTH / 2 - END_HALF;
  const bayStart = BLANK_HALF;
  const bayEnd = WIDTH / 2 - CORNER_WIDTH;
  const bays = 4;
  const bayWidth = (bayEnd - bayStart) / bays;
  const longFace = DEPTH / 2 - RECESS;
  const shortFace = WIDTH / 2 - RECESS;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      partBox(group, CORNER_WIDTH, ROOF_Y, cornerDepth, wall, sx * (WIDTH / 2 - CORNER_WIDTH / 2), ROOF_Y / 2, sz * (DEPTH / 2 - cornerDepth / 2));
      // Walls between neighbouring balconies
      for (let bay = 1; bay < bays; bay++) {
        partBox(group, 0.3, balconyHeight, RECESS - 0.15, wall, sx * (bayStart + bay * bayWidth), balconyY, sz * (longFace + RECESS / 2 - 0.075), false);
      }
    }
    partBox(group, RECESS - 0.15, balconyHeight, 0.3, wall, sx * (shortFace + RECESS / 2 - 0.075), balconyY, 0, false);
  }
  for (const sz of [-1, 1]) partBox(group, BLANK_HALF * 2, ROOF_Y, RECESS, wall, 0, ROOF_Y / 2, sz * (DEPTH / 2 - RECESS / 2));

  const blockWidth = bayEnd - bayStart;
  const blockX = (bayStart + bayEnd) / 2;
  for (let floor = 0; floor < FLOORS; floor++) {
    const y = LOBBY_HEIGHT + floor * FLOOR_HEIGHT;
    for (const side of [-1, 1]) {
      for (const sz of [-1, 1]) {
        partBox(group, blockWidth, 0.42, RECESS, wall, side * blockX, y, sz * (DEPTH / 2 - RECESS / 2));
        partBox(group, blockWidth, 0.95, 0.07, railing, side * blockX, y + 0.7, sz * (DEPTH / 2 - 0.1), false);
        for (let bay = 0; bay < bays; bay++) {
          partBox(group, bayWidth - 0.9, 2.35, 0.08, glass, side * (bayStart + (bay + 0.5) * bayWidth), y + 1.42, sz * (longFace + 0.04), false);
        }
      }
      partBox(group, RECESS, 0.42, END_HALF * 2, wall, side * (WIDTH / 2 - RECESS / 2), y, 0);
      partBox(group, 0.07, 0.95, END_HALF * 2, railing, side * (WIDTH / 2 - 0.1), y + 0.7, 0, false);
      for (const z of [-END_HALF / 2, END_HALF / 2]) {
        partBox(group, 0.08, 2.35, END_HALF - 0.9, glass, side * (shortFace + 0.04), y + 1.42, z, false);
      }
    }
  }
  for (const sz of [-1, 1]) {
    partPanel(group, 17, 3.72, logo, 0, ROOF_Y + CROWN_HEIGHT / 2, sz * (DEPTH / 2 + 0.03), sz > 0 ? 0 : Math.PI);
    // Lobby windows under the balconies
    for (const side of [-1, 1]) partBox(group, blockWidth - 0.8, 3.7, 0.1, glass, side * blockX, 2.4, sz * (longFace + 0.05), false);
  }

  // --- Entrance towards the boulevard; behind the canopy the running track passes
  partBox(group, 7, 3.4, 0.12, glass, 0, 1.9, DEPTH / 2 + 0.06, false);
  partBox(group, 14, 0.5, 2.7, wall, 0, 4.4, DEPTH / 2 + 1.35);
  for (const x of [-6.2, 6.2]) partCylinder(group, 0.26, 0.26, 4.2, wall, x, 2.1, DEPTH / 2 + 2.2, 12);
  partBox(group, 20, 0.1, 2.8, paving, 0, 0.07, DEPTH / 2 + 1.4, false);

  // --- Garden: the pool on one side, a lawn on the other, and a hedge towards the promenade
  partBox(group, 7.4, 0.1, 18, paving, -26, 0.07, 0, false);
  partBox(group, 4.4, 0.12, 11, water, -26, 0.1, 0, false);
  partBox(group, 7.4, 0.1, 18, lawn, 26, 0.07, 0, false);
  partBox(group, 58, 0.9, 0.6, hedge, 0, 0.45, -9.4);
  addBoxCollider(colliders, 0, -9.4, 58, 0.6, 'hedge');

  collapseByMaterial(group);
  scene.add(group);

  const plantPalm = (x: number, z: number, i: number): void => {
    scene.add(buildTree(i % 4 === 3 ? 'date-palm' : 'palm', x, 0.1, z, { colliders, scale: 1.15 }));
  };
  for (let i = 0; i < 9; i++) plantPalm(-26 + i * 6.5, -8.3, i);
  for (const [i, x] of [-28.5, -23.8, 23.8, 28.5].entries()) plantPalm(x, 8, i);
  for (const [i, z] of [-2.5, 3].entries()) plantPalm(26, z, i + 2);

  addBoxCollider(colliders, 0, 0, WIDTH, DEPTH, LABEL);
  for (const x of [-6.2, 6.2]) addBoxCollider(colliders, x, DEPTH / 2 + 2.2, 0.55, 0.55, LABEL);
  addBoxCollider(colliders, -26, 0, 4.4, 11, 'pool');
  buildings.push({ x: 0, z: 0, width: WIDTH, depth: DEPTH, color: CREAM, label: LABEL });
  return group;
}
