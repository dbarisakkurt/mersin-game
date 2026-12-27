import * as THREE from 'three';
import type { SiteData } from '../../data/city/types';
import type { CityContext } from '../build/place';
import { buildTree } from '../trees';
import { addBoxCollider, collapseVertexColored, createTextTexture, partBox, partCylinder, partPanel } from './common';
import { parkLorry } from './factory';

const HALL = { width: 27, depth: 15, height: 6.5, x: -8, z: -6 } as const;
const OFFICE = { width: 9, depth: 8, height: 6.2, x: 16.5, z: 3 } as const;
const GATE = { x: 4, width: 9 } as const;
/** Middle of the silos, tanks or chimney beside the hall. */
const EQUIPMENT = { x: 15, z: -8 } as const;

/** Three-sided roof piece from the eaves over `width`, with its ridge at `peak` (0 to 1) of the width. */
function roofPiece(width: number, rise: number, peak: number, depth: number): THREE.BufferGeometry {
  const outline = new THREE.Shape([[0, 0], [width, 0], [width * peak, rise]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false });
}

/**
 * Small factory at the harbour: a hall with loading docks, an office, a walled
 * yard with a lorry, and silos, tanks or a chimney. The gate is at +Z.
 * `color` of the site paints the bands, doors and the name board.
 */
export function buildSmallFactory({ scene, colliders, buildings }: CityContext, width: number, depth: number, { title = 'FABRİKA', color = '#2f6f8f', equipment = 'silos', gate }: SiteData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'small-factory';
  const paint = (value: number | string): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: value });
  const [asphalt, wall, seam, roof, steel] = [paint(0x55585a), paint(0xe0ddd2), paint(0xbfbcb1), paint(0x929b9f), paint(0xc4cacd)];
  const [dark, glass, shutter, white, red, wood] = [paint(0x24292c), paint(0x35525f), paint(0x7b878c), paint(0xf3f1ea), paint(0xb8322a), paint(0xa47a4b)];
  const accent = paint(color);
  const front = depth / 2;

  partBox(group, width, 0.04, depth, asphalt, 0, 0.02, 0, false);
  if (gate) {
    const [minX, minZ, maxX, maxZ] = gate;
    partBox(group, maxX - minX, 0.05, maxZ - minZ + 1.5, asphalt, (minX + maxX) / 2, 0.03, (minZ + maxZ - 1.5) / 2, false);
  }

  // --- Hall with a painted band and three docks
  const hallFront = HALL.z + HALL.depth / 2;
  partBox(group, HALL.width, HALL.height, HALL.depth, wall, HALL.x, HALL.height / 2, HALL.z);
  partBox(group, HALL.width + 0.16, 0.8, HALL.depth + 0.16, seam, HALL.x, 0.4, HALL.z);
  partBox(group, HALL.width + 0.2, 0.6, HALL.depth + 0.2, accent, HALL.x, HALL.height - 0.3, HALL.z);
  const teeth = equipment === 'chimney' ? 4 : 1;
  const step = HALL.width / teeth;
  for (let i = 0; i < teeth; i++) {
    // Saw-tooth roof with steep windows, or one low gable
    const piece = new THREE.Mesh(roofPiece(step, teeth > 1 ? 2.2 : 2.6, teeth > 1 ? 1 : 0.5, HALL.depth), roof);
    piece.position.set(HALL.x - HALL.width / 2 + i * step, HALL.height, HALL.z - HALL.depth / 2);
    group.add(piece);
    if (teeth > 1) partBox(group, 0.08, 1.5, HALL.depth - 1.5, glass, piece.position.x + step + 0.03, HALL.height + 1.05, HALL.z, false);
  }
  for (const dx of [-8.5, 0, 8.5]) {
    partBox(group, 3.6, 3.6, 0.14, shutter, HALL.x + dx, 1.8, hallFront + 0.12, false);
    partBox(group, 4.2, 0.18, 1.4, accent, HALL.x + dx, 3.85, hallFront + 0.7);
  }
  for (let x = -HALL.width / 2 + 1.5; x < HALL.width / 2; x += 3) partBox(group, 1.8, 0.8, 0.1, glass, HALL.x + x, 4.9, HALL.z - HALL.depth / 2 - 0.03, false);
  addBoxCollider(colliders, HALL.x, HALL.z, HALL.width, HALL.depth, title);
  buildings.push({ x: HALL.x, z: HALL.z, width: HALL.width, depth: HALL.depth, color: '#c9c7bd', label: title });

  // --- Office
  partBox(group, OFFICE.width, OFFICE.height, OFFICE.depth, white, OFFICE.x, OFFICE.height / 2, OFFICE.z);
  for (const y of [1.9, 4.7]) partBox(group, OFFICE.width + 0.1, 1.2, OFFICE.depth + 0.1, glass, OFFICE.x, y, OFFICE.z, false);
  partBox(group, OFFICE.width + 0.6, 0.35, OFFICE.depth + 0.6, accent, OFFICE.x, OFFICE.height + 0.15, OFFICE.z);
  partBox(group, 1.6, 2.4, 0.2, dark, OFFICE.x - 2, 1.2, OFFICE.z + OFFICE.depth / 2 + 0.08, false);
  addBoxCollider(colliders, OFFICE.x, OFFICE.z, OFFICE.width, OFFICE.depth, title);
  buildings.push({ x: OFFICE.x, z: OFFICE.z, width: OFFICE.width, depth: OFFICE.depth, color: '#f3f1ea' });

  // --- Silos, tanks or a boiler house with a chimney
  const { x: ex, z: ez } = EQUIPMENT;
  if (equipment === 'chimney') {
    partBox(group, 6, 4, 6, seam, ex - 1, 2, ez);
    partBox(group, 6.4, 0.3, 6.4, roof, ex - 1, 4.1, ez);
    for (let band = 0; band < 6; band++) partCylinder(group, 0.72 - band * 0.05, 0.77 - band * 0.05, 3, band === 3 || band === 5 ? red : white, ex + 4, 1.5 + band * 3, ez, 14);
    addBoxCollider(colliders, ex - 1, ez, 6, 6, 'kazan dairesi');
    addBoxCollider(colliders, ex + 4, ez, 1.6, 1.6, 'baca');
  } else {
    const tall = equipment === 'silos';
    const [radius, height] = tall ? [1.9, 11] : [2.6, 5];
    for (const x of tall ? [-4, 0, 4] : [-3, 3]) {
      partCylinder(group, radius, radius, height, steel, ex + x, height / 2 + 0.4, ez, 18);
      partCylinder(group, 0.35, radius, tall ? 1.6 : 0.8, roof, ex + x, height + (tall ? 1.2 : 0.8), ez, 18);
      partCylinder(group, radius + 0.04, radius + 0.04, 0.35, accent, ex + x, height * 0.8, ez, 18);
      addBoxCollider(colliders, ex + x, ez, radius * 1.8, radius * 1.8, tall ? 'silo' : 'tank');
    }
    // Conveyor or pipe to the hall
    const y = tall ? 13 : 5.9;
    partBox(group, tall ? 9 : 14, 0.5, 0.6, accent, tall ? ex : ex - 4, y, ez);
    if (tall) partBox(group, 1.4, 13.2, 1.4, seam, ex - 6.6, 6.6, ez);
  }

  // --- Pallets in the yard, and a lorry in front of the docks
  for (const [i, x] of [-20, -18.3, 11.5].entries()) {
    for (let level = 0; level <= i % 2; level++) partBox(group, 1.3, 1, 1.3, level ? white : wood, x, 0.55 + level * 1.02, 11.6);
    addBoxCollider(colliders, x, 11.6, 1.3, 1.3, 'palet');
  }
  parkLorry(group, colliders, -13, 6.5, new THREE.Color(color).getHex(), white, dark, glass);

  // --- Wall around the yard, with an open gate
  const fence = (w: number, d: number, x: number, z: number): void => {
    partBox(group, w, 1.5, d, seam, x, 0.75, z);
    partBox(group, w + 0.06, 0.14, d + 0.06, accent, x, 1.55, z, false);
    addBoxCollider(colliders, x, z, w, d, 'fabrika duvarı');
  };
  const half = width / 2 - 0.3;
  fence(half * 2, 0.3, 0, -front + 0.3);
  for (const side of [-1, 1]) {
    fence(0.3, depth - 0.6, side * half, 0);
    const inner = GATE.x + (side * GATE.width) / 2;
    fence(Math.abs(side * half - inner), 0.3, (side * half + inner) / 2, front - 0.3);
    partBox(group, 0.6, 2.6, 0.6, accent, inner, 1.3, front - 0.3);
  }
  collapseVertexColored(group, 0.72, 0.1);

  const board = new THREE.MeshStandardMaterial({ map: createTextTexture([{ text: title, size: 84, color: '#ffffff' }], color, '#f3f1ea', 1024, 128), roughness: 0.5 });
  partPanel(group, 15, 1.7, board, HALL.x, 5.05, hallFront + 0.08);
  group.add(buildTree('cypress', 20.5, 0, front - 2.2, { colliders }));
  scene.add(group);
  return group;
}
