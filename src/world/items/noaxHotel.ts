import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { seeded } from '../cityBlocks';
import { buildTree } from '../trees';
import { addBoxCollider, addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

const LABEL = 'Noax Hotel';
/** The glass body stands on a recessed black ground floor. */
const BASE = 5;
const BACK = -9.5;
const FRONT = 6.5;
/** Metres covered by one repeat of the glass, 12 panes wide and 8 floors high. */
const TILE = { width: 24, height: 27 } as const;

type Vertex = readonly [x: number, y: number, z: number];

/** Dark panes that mirror the sky, the houses and the hills in broken pieces. */
function createGlassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create canvas texture.');
  const [columns, floors] = [12, 8];
  const [w, h] = [512 / columns, 512 / floors];
  const mirrored = ['#a9c0cc', '#c4b79f', '#86a0ae', '#d6cbb4', '#6b808b'];
  for (let floor = 0; floor < floors; floor++) {
    for (let column = 0; column < columns; column++) {
      const seed = floor * columns + column;
      const [x, y] = [column * w, floor * h];
      ctx.fillStyle = ['#3a4a55', '#465965', '#526874', '#334049'][Math.floor(seeded(seed) * 4)];
      ctx.fillRect(x, y, w, h);
      // Reflections run on a little from pane to pane, but never quite meet
      for (let i = 0; i < 3; i++) {
        if (seeded(seed * 7 + i) > 0.62) continue;
        ctx.fillStyle = mirrored[Math.floor(seeded(seed * 3 + i) * mirrored.length)];
        ctx.globalAlpha = 0.3 + seeded(seed * 5 + i) * 0.4;
        const top = y + h * (0.24 + seeded(seed + i * 11) * 0.6);
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.quadraticCurveTo(x + w / 2, top - h * 0.16, x + w, top + (seeded(seed + i) - 0.5) * h * 0.3);
        ctx.lineTo(x + w, top + h * 0.13);
        ctx.quadraticCurveTo(x + w / 2, top + h * 0.05, x, top + h * 0.12);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // Matt panel in front of the floor slab
      ctx.fillStyle = '#5b666d';
      ctx.fillRect(x, y, w, h * 0.17);
      ctx.strokeStyle = '#1a2126';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function createNameTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create canvas texture.');
  ctx.fillStyle = '#3d454a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '300 104px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('N O A X', 256, 66, 480);
  ctx.font = '26px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('H   O   T   E   L', 256, 136);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Flat facets of any outline, given counter-clockwise from outside; the panes stay level across every fold. */
function facets(faces: ReadonlyArray<readonly Vertex[]>): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const face of faces) {
    // Sides that run towards the back are measured along Z
    const [a, b, c] = face.map((corner) => new THREE.Vector3(...corner));
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    const sideways = Math.abs(normal.x) > Math.abs(normal.z);
    for (let i = 2; i < face.length; i++) {
      for (const [x, y, z] of [face[0], face[i - 1], face[i]]) {
        positions.push(x, y, z);
        uvs.push((sideways ? z : x) / TILE.width, (y - BASE) / TILE.height);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** Noax Hotel: a folded body of dark mirror glass, higher on the left, whose middle facet leans out over the entrance. */
export function buildNoaxHotel(scene: THREE.Scene, colliders: BoxCollider[], buildings: BuildingFootprint[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'noax-hotel';
  const panes = createGlassTexture();
  // Glows a little, because a mirror shows the bright sky on its shaded side too
  const glass = new THREE.MeshStandardMaterial({ map: panes, roughness: 0.16, metalness: 0.1, emissive: 0xffffff, emissiveMap: panes, emissiveIntensity: 0.3 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1d20, roughness: 0.5, metalness: 0.3 });
  const window = litWindows(new THREE.MeshStandardMaterial({ color: 0x2f3c44, roughness: 0.12, metalness: 0.5 }), 0.5);
  const roof = new THREE.MeshStandardMaterial({ color: 0x5b6063, roughness: 0.9, side: THREE.DoubleSide });
  const paving = new THREE.MeshStandardMaterial({ color: 0x9d9a94, roughness: 0.92 });
  const lawn = new THREE.MeshStandardMaterial({ color: 0x4f8a42, roughness: 0.95 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9cdd0, roughness: 0.4, metalness: 0.6 });
  const name = new THREE.MeshStandardMaterial({ map: createNameTexture(), roughness: 0.4, emissive: 0x222222 });

  // Corners of the front, from the photo: the roof falls to the right and the foot of the fold comes forward
  const topLeft: Vertex = [-16.4, 39.5, FRONT];
  const ridge: Vertex = [-1.5, 38, FRONT];
  const apex: Vertex = [-1.5, 34, FRONT];
  const topRight: Vertex = [14, 30.5, FRONT];
  const footLeft: Vertex = [-15.6, BASE, FRONT];
  const footRight: Vertex = [18, BASE, FRONT];
  const foldLeft: Vertex = [-6.5, BASE, FRONT + 4.2];
  const foldRight: Vertex = [10, BASE, FRONT + 4.2];
  const back = ([x, y]: Vertex): Vertex => [x, y, BACK];
  const body = new THREE.Mesh(
    facets([
      [footLeft, foldLeft, apex], [footLeft, apex, topLeft], [topLeft, apex, ridge],
      [foldLeft, foldRight, apex],
      [foldRight, footRight, topRight], [foldRight, topRight, apex], [apex, topRight, ridge],
      [footRight, back(footRight), back(topRight), topRight],
      [back(footLeft), footLeft, topLeft, back(topLeft)],
      [back(footRight), back(footLeft), back(topLeft), back(ridge), back(topRight)],
    ]),
    glass
  );
  const lid = new THREE.Mesh(
    facets([
      [topLeft, ridge, back(ridge), back(topLeft)], [ridge, topRight, back(topRight), back(ridge)],
      [footLeft, back(footLeft), back(footRight), footRight], [footLeft, footRight, foldRight, foldLeft],
    ]),
    roof
  );
  for (const mesh of [body, lid]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // Black seams along the folds
  const seam = (from: Vertex, to: Vertex): void => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const direction = b.clone().sub(a);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, direction.length(), 0.32), black);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    bar.position.copy(a.add(b).multiplyScalar(0.5));
    group.add(bar);
  };
  for (const [from, to] of [
    [foldLeft, apex], [foldRight, apex], [apex, ridge], [footLeft, topLeft], [footRight, topRight], [topLeft, ridge], [ridge, topRight],
    [footLeft, foldLeft], [foldLeft, foldRight], [foldRight, footRight],
  ] as const) seam(from, to);
  partPanel(group, 11, 3.4, name, -9, 35.6, FRONT + 0.12);

  // --- Ground floor and forecourt
  partBox(group, 28, BASE, 13.5, black, 0.5, BASE / 2, -1.8);
  for (const x of [-9.5, -3.5, 2.5, 8.5]) partBox(group, 5.2, 3.3, 0.12, window, x, 2, 5, false);
  for (const x of [-5.6, 9]) {
    partBox(group, 0.7, BASE, 0.7, black, x, BASE / 2, FRONT + 3);
    addBoxCollider(colliders, x, FRONT + 3, 0.7, 0.7, LABEL);
  }
  partPanel(group, 5.2, 1.6, name, 1.7, 4.2, FRONT + 4.3);
  partBox(group, 38, 0.08, 28, paving, 0, 0.04, 0, false);
  for (const [x, width] of [[-13.5, 10], [13.5, 10]]) partBox(group, width, 0.3, 2.4, lawn, x, 0.15, 12.4, false);
  addFlagpole(group, 17.6, 9.6, 12, steel);
  addBoxCollider(colliders, 17.6, 9.6, 0.3, 0.3, 'bayrak direği');
  for (let x = -7; x <= 7; x += 3.5) {
    partCylinder(group, 0.09, 0.09, 0.8, steel, x, 0.44, 13.6, 8);
    addBoxCollider(colliders, x, 13.6, 0.3, 0.3, 'baba');
  }
  collapseByMaterial(group);
  scene.add(group);
  for (const x of [-16.5, -11, 11, 16.5]) scene.add(buildTree(Math.abs(x) > 12 ? 'palm' : 'cypress', x, 0.2, 12.4, { colliders, scale: Math.abs(x) > 12 ? 0.8 : 0.5 }));

  addBoxCollider(colliders, 0.5, -1.8, 31, 15.4, LABEL);
  buildings.push({ x: 1, z: -1.5, width: 33, depth: 16, color: '#39434a', label: LABEL });
  return group;
}
