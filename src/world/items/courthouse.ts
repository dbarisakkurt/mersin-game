/**
 * Mersin Adalet Sarayı on Zeytinli Bahçe Caddesi, after the photos on the
 * website of the courthouse and its outline in OpenStreetMap: a front of green
 * glass and grey stone that curves out to the street between two round
 * pylons, a recessed entrance with a portal above a wide flight of steps, a
 * set-back glass floor under the roof, and square wings behind.
 *
 * Seen from the street (+Z), left is -X.
 */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { createTurkishFlagTexture } from '../textures';
import { buildTree } from '../trees';
import { addBoxCollider, addFlagpole, collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

const NAME = 'Mersin Adalet Sarayı';
/** The curved front: half its width, where it stands in the middle and at the ends, and the back of that block. */
const FRONT = { half: 43, middle: 23, ends: 12, back: -8 } as const;
const RADIUS = (FRONT.half ** 2 + (FRONT.middle - FRONT.ends) ** 2) / (2 * (FRONT.middle - FRONT.ends));
/** Heights: top of the stone base, of the glass front, and of the set-back floor. */
const [BASE, TOP, ATTIC] = [4.4, 30.6, 35.4];
const PYLON = { x: 45, z: 9.5, radius: 3, height: 39 } as const;
/** The recess with the entrance. */
const ENTRANCE = { from: -14, to: 3 } as const;
const STEPS = { count: 8, tread: 1.05 } as const;

/** Point on the curve of the front, `out` metres before it. */
function onCurve(x: number, out: number): [x: number, z: number] {
  const angle = Math.asin(x / RADIUS);
  return [Math.sin(angle) * (RADIUS + out), FRONT.middle - RADIUS + Math.cos(angle) * (RADIUS + out)];
}

/** A box bent along the front, from `x0` to `x1`; its face stands `outer` metres before the curve. The back is left out unless `closed`. */
function curvedBox(x0: number, x1: number, y0: number, y1: number, inner: number, outer: number, tile: number, closed: boolean): THREE.BufferGeometry {
  const pieces = Math.max(1, Math.ceil((x1 - x0) / 5));
  const positions: number[] = [];
  const uvs: number[] = [];
  type Corner = [x: number, y: number, z: number, u: number, v: number];
  const quad = (a: Corner, b: Corner, c: Corner, d: Corner): void => {
    for (const [x, y, z, u, v] of [a, b, c, a, c, d]) {
      positions.push(x, y, z);
      uvs.push(u / tile, v / tile);
    }
  };
  const at = (x: number, y: number, out: number, v = y): Corner => {
    const [px, pz] = onCurve(x, out);
    return [px, y, pz, x, v];
  };
  for (let i = 0; i < pieces; i++) {
    const [a, b] = [x0 + ((x1 - x0) * i) / pieces, x0 + ((x1 - x0) * (i + 1)) / pieces];
    quad(at(a, y0, outer), at(b, y0, outer), at(b, y1, outer), at(a, y1, outer));
    if (closed) quad(at(b, y0, inner), at(a, y0, inner), at(a, y1, inner), at(b, y1, inner));
    quad(at(a, y1, outer, outer), at(b, y1, outer, outer), at(b, y1, inner, inner), at(a, y1, inner, inner));
    quad(at(a, y0, inner, inner), at(b, y0, inner, inner), at(b, y0, outer, outer), at(a, y0, outer, outer));
  }
  quad(at(x0, y0, inner), at(x0, y0, outer), at(x0, y1, outer), at(x0, y1, inner));
  quad(at(x1, y0, outer), at(x1, y0, inner), at(x1, y1, inner), at(x1, y1, outer));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** One pane of the glass front with its frame, repeated all over it. */
function createPaneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [64, 64];
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create canvas texture.');
  context.fillStyle = '#4b7f78';
  context.fillRect(0, 0, 64, 64);
  context.fillStyle = '#5d938b';
  context.fillRect(0, 0, 64, 26);
  context.strokeStyle = '#28443f';
  context.lineWidth = 5;
  context.strokeRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function buildCourthouse(city: CityContext, width: number, depth: number, title: string): THREE.Group {
  const { scene, colliders, buildings } = city;
  const group = new THREE.Group();
  group.name = 'courthouse';
  const paint = (color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const [stone, pale, joint] = [paint(0xa9a8ac), paint(0xbdbcbf), paint(0x77777c)];
  const [dark, metal, roofing, redRoof] = [paint(0x2b4340, 0.15, 0.4), paint(0x8f979c, 0.4, 0.5), paint(0xc3c6c8, 0.7), paint(0xa8553f, 0.9)];
  const [brick, lawn, step] = [paint(0xa5604c, 0.95), paint(0x5c8f45, 0.95), paint(0xc6c4bf, 0.9)];
  const glass = litWindows(new THREE.MeshStandardMaterial({ map: createPaneTexture(), roughness: 0.14, metalness: 0.35 }), 0.3);

  const curved = (x0: number, x1: number, y0: number, y1: number, inner: number, outer: number, material: THREE.Material, castShadow = false, closed = false): void => {
    const mesh = new THREE.Mesh(curvedBox(x0, x1, y0, y1, inner, outer, 2.1, closed), material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // --- Grounds: lawns, with a path of red brick along the front
  partBox(group, width, 0.06, depth, step, 0, 0.03, 0, false);
  for (const side of [-1, 1]) partBox(group, 30, 0.08, 11, lawn, side * 34, 0.08, depth / 2 - 7, false);
  partBox(group, width - 4, 0.05, 2.6, brick, 0, 0.12, depth / 2 - 7, false);

  // --- Front block: a core behind the curve, then glass, then the stone in front of it
  const { half } = FRONT;
  const slices = 12;
  for (let i = 0; i < slices; i++) {
    const [x0, x1] = [-half + (half * 2 * i) / slices, -half + (half * 2 * (i + 1)) / slices];
    // Stays behind the glass at both ends of the slice
    const face = Math.min(onCurve(x0, -1)[1], onCurve(x1, -1)[1]);
    partBox(group, x1 - x0, TOP - 0.1, face - FRONT.back, stone, (x0 + x1) / 2, (TOP - 0.1) / 2, (face + FRONT.back) / 2);
    addBoxCollider(colliders, (x0 + x1) / 2, (face + 1.4 + FRONT.back) / 2, x1 - x0, face + 1.4 - FRONT.back, NAME);
  }
  curved(-half, half, BASE, TOP - 0.2, -1.6, -0.6, glass);
  curved(-half, half, 0, BASE, -1.6, 0.35, stone, true);
  curved(-half, half, BASE - 0.35, BASE, 0.3, 0.5, joint);
  for (let x = -half + 3; x < half - 2; x += 4.2) {
    if (x > ENTRANCE.from - 5 && x < ENTRANCE.to + 5) continue;
    curved(x - 0.65, x + 0.65, 1.7, 3, 0.2, 0.4, pale);
    curved(x - 0.45, x + 0.45, 1.9, 2.8, 0.3, 0.45, dark);
  }
  // Tall piers on both sides of the recessed entrance
  for (const x of [ENTRANCE.from - 2.6, ENTRANCE.to + 2.6]) curved(x - 2.6, x + 2.6, BASE, TOP - 6, -0.7, 0.3, stone, true);
  // Bands with slots of glass: all along the top, and lower down towards both ends
  const band = (x0: number, x1: number, y0: number, heights: readonly (readonly [from: number, to: number])[]): void => {
    for (const [from, to] of heights) curved(x0, x1, y0 + from, y0 + to, -0.7, 0.55, stone, true);
    for (const x of [x0 + 0.5, x1 - 0.5]) curved(x - 0.5, x + 0.5, y0, y0 + heights[heights.length - 1][1] - 0.02, -0.7, 0.5, stone);
  };
  const upper = [[0, 1.5], [2.7, 3.9], [5.1, 6.4]] as const;
  band(-half, ENTRANCE.from + 0.5, TOP - 6.4, upper);
  band(ENTRANCE.to - 0.5, half, TOP - 6.4, upper);
  const lower = [[0, 1.5], [2.8, 4], [5.3, 6.6]] as const;
  band(-half, -31, 11.2, lower);
  band(17, half, 11.2, lower);
  // Short piers below them
  for (const x of [-42, -37.5, -33, 17.6, 23.5, 29.5, 35.5, 41.5]) curved(x - 0.9, x + 0.9, BASE, 11.4, -0.7, 0.35, stone);

  // The floor under the roof stands back, and the roof reaches out over it
  curved(-half + 4, half - 4, TOP - 0.2, ATTIC, -14, -3.4, glass, false, true);
  curved(-half - 0.6, half + 0.6, TOP - 0.2, TOP + 0.5, -3, 0.65, pale);
  curved(-half + 1, half - 1, ATTIC, ATTIC + 0.9, -16, -0.8, roofing, true, true);
  for (let x = -35; x <= 35; x += 7) curved(x - 0.3, x + 0.3, TOP, ATTIC, -3.5, -3.1, stone);

  // --- Entrance: a stone portal with the name, in front of glass doors
  const doorX = (ENTRANCE.from + ENTRANCE.to) / 2;
  const doorZ = onCurve(doorX, 0)[1];
  for (const side of [-1, 1]) partBox(group, 1.6, 10, 2.6, pale, doorX + side * 4.6, BASE + 5, doorZ + 0.3);
  partBox(group, 10.8, 2.6, 2.8, pale, doorX, BASE + 11.2, doorZ + 0.3);
  partBox(group, 7.6, 9.9, 0.3, dark, doorX, BASE + 4.95, doorZ - 0.1, false);
  for (const x of [-1.9, 0, 1.9]) partBox(group, 0.14, 9.8, 0.2, metal, doorX + x, BASE + 4.9, doorZ + 0.1, false);
  partBox(group, 7.6, 0.2, 0.2, metal, doorX, BASE + 3, doorZ + 0.1, false);
  const lettering = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: title, size: 82, color: '#3a2f1d' }], '#c9c7c4', undefined, 1024, 150), roughness: 0.6,
  });
  partPanel(group, 10, 1.46, lettering, doorX, BASE + 11.2, doorZ + 1.74);
  const flag = new THREE.MeshStandardMaterial({ map: createTurkishFlagTexture(), roughness: 0.75, side: THREE.DoubleSide });
  // Hung from its short side
  partPanel(group, 8.4, 5.6, flag, doorX, TOP - 3.6, doorZ + 0.9).rotation.z = -Math.PI / 2;

  // The steps go down to the street between two walls
  const landing = doorZ + 3.4;
  partBox(group, 19, BASE, 4.4, step, doorX, BASE / 2, landing - 2.2);
  for (let i = 0; i < STEPS.count; i++) {
    const height = (BASE * (STEPS.count - i)) / (STEPS.count + 1);
    partBox(group, 19, height, STEPS.tread, step, doorX, height / 2, landing + STEPS.tread * (i + 0.5));
  }
  const run = STEPS.count * STEPS.tread;
  for (const x of [-9.9, -3.2, 3.2, 9.9]) {
    for (const [part, height] of [[0.25, BASE * 0.92], [0.75, BASE * 0.46]] as const) partBox(group, 0.9, height, run / 2 + 0.12, pale, doorX + x, height / 2, landing + run * part);
  }
  addBoxCollider(colliders, doorX, landing - 2 + run / 2, 20.7, run + 4, NAME);

  // --- Round pylons at both ends of the front, taller than the roof
  for (const side of [-1, 1]) {
    partCylinder(group, PYLON.radius, PYLON.radius, PYLON.height, pale, side * PYLON.x, PYLON.height / 2, PYLON.z, 24);
    partBox(group, 3.2, PYLON.height - 2.6, 13, stone, side * (PYLON.x - 0.6), (PYLON.height - 2.6) / 2, PYLON.z - 8.4);
    addBoxCollider(colliders, side * PYLON.x, PYLON.z - 5.5, 6, 18, NAME);
  }

  // --- Wings behind: stone with long rows of windows, and the great hall between them under a red roof
  const back = -depth / 2 + 1.5;
  const wings = [
    { x: -30, width: 25.8, height: 27.6, from: back + 3 },
    { x: 30, width: 25.8, height: 27.6, from: back + 3 },
    { x: 0, width: 35, height: 32.4, from: back },
  ] as const;
  for (const { x, width: w, height, from } of wings) {
    const [to, d] = [FRONT.back + 0.5, FRONT.back + 0.5 - from];
    const z = (from + to) / 2;
    partBox(group, w, height, d, stone, x, height / 2, z);
    partBox(group, w - 1.2, 0.16, d - 1.2, x === 0 ? redRoof : roofing, x, height + 0.08, z, false);
    for (const side of [-1, 1]) partBox(group, 0.4, 0.8, d, pale, x + side * (w / 2 - 0.2), height + 0.4, z);
    partBox(group, w - 0.8, 0.8, 0.4, pale, x, height + 0.4, from + 0.2);
    for (let y = 5.4; y < height - 2; y += 3.7) {
      partBox(group, w - 4, 1.7, 0.16, dark, x, y, from, false);
      partBox(group, w - 3, 0.35, 0.5, pale, x, y - 1.2, from - 0.1, false);
      if (x === 0) continue;
      const outside = x + Math.sign(x) * (w / 2);
      partBox(group, 0.16, 1.7, d - 5, dark, outside, y, z, false);
      partBox(group, 0.5, 0.35, d - 4, pale, outside, y - 1.2, z, false);
    }
    addBoxCollider(colliders, x, z, w + 0.6, d, NAME);
    buildings.push({ x, z, width: w, depth: d, color: '#b4b3b7', label: NAME });
  }
  buildings.push({ x: 0, z: (FRONT.back + FRONT.ends + 6) / 2, width: half * 2 + 6, depth: FRONT.ends + 6 - FRONT.back, color: '#b4b3b7', label: NAME });
  // Rooflight and machinery
  partBox(group, 13, 1.6, 9, glass, 0, 33.2, back + 18);
  for (const [x, z] of [[-32, back + 14], [-24, back + 10], [28, back + 14], [36, back + 9]]) partBox(group, 4, 1.8, 3, metal, x, 28.6, z);

  for (const x of [15, 18.4]) {
    addFlagpole(group, x, depth / 2 - 3.5, 12, metal);
    addBoxCollider(colliders, x, depth / 2 - 3.5, 0.3, 0.3, 'bayrak direği');
  }
  collapseByMaterial(group);
  scene.add(group);
  for (const [species, x] of [['palm', -46], ['orange', -38], ['oleander', -30], ['orange', 27], ['oleander', 36], ['palm', 46]] as const) {
    scene.add(buildTree(species, x, 0.1, depth / 2 - 4, { colliders }));
  }
  return group;
}
