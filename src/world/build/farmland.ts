/** Crops, orchards and greenhouses along the airport road. */
import * as THREE from 'three';
import { farmland } from '../../data/city';
import type { CropType, FieldData } from '../../data/city/types';
import { seeded } from '../cityBlocks';
import { FARM_ROAD, farmSide, farmSpot, fieldPlots } from '../farmland';
import { buildTractor } from '../items/tractor';
import { buildTree } from '../props';
import type { GroundPainter } from './ground';
import { placeTurned, type CityContext } from './place';

/** Soil and stripes of a field as seen from above, `rows` to a 6 m tile. */
const GROUND: Record<CropType, { soil: string; stripe: string; specks: string; rows: number }> = {
  orange: { soil: '#8a6a47', stripe: '#6f7f45', specks: '#a07d56', rows: 1 },
  lemon: { soil: '#8a6a47', stripe: '#6f7f45', specks: '#a07d56', rows: 1 },
  corn: { soil: '#6d5236', stripe: '#4f6a2e', specks: '#846547', rows: 4 },
  sunflower: { soil: '#6d5236', stripe: '#56702f', specks: '#846547', rows: 4 },
  cotton: { soil: '#7d5b3c', stripe: '#5b6f3a', specks: '#94714f', rows: 4 },
  wheat: { soil: '#b4934f', stripe: '#cfae61', specks: '#dcc079', rows: 6 },
  vegetables: { soil: '#74543a', stripe: '#5d8a3b', specks: '#8b6a4b', rows: 5 },
  ploughed: { soil: '#6e4c33', stripe: '#543824', specks: '#8a6547', rows: 7 },
  stubble: { soil: '#c0a263', stripe: '#a98b50', specks: '#dcc487', rows: 8 },
  greenhouse: { soil: '#9c8767', stripe: '#947f60', specks: '#b09b7a', rows: 1 },
};

/** Row crops, drawn as upright cut-outs: metres between rows, and height of the picture. */
const ROWS: Partial<Record<CropType, { gap: number; height: number; draw: (context: CanvasRenderingContext2D) => void }>> = {
  corn: { gap: 1.5, height: 2.5, draw: drawCorn },
  sunflower: { gap: 1.6, height: 1.9, draw: drawSunflowers },
  cotton: { gap: 1.3, height: 1, draw: drawCotton },
  wheat: { gap: 1, height: 0.95, draw: drawWheat },
  vegetables: { gap: 1.2, height: 0.42, draw: drawVegetables },
};
/** Name of the row meshes, which stay out of the static merge to be left out when far away. */
export const isCropRow = (object: THREE.Object3D): boolean => object.name.startsWith('field-');
/** One picture covers this many metres of a row. */
const PICTURE = 4;
const [WIDE, TALL] = [1024, 512];
const VIEW_DISTANCE = 430;
/** Length of the pieces that are drawn or skipped together. */
const PIECE = 60;

function groundMaterial(crop: CropType): THREE.MeshStandardMaterial {
  const { soil, stripe, specks, rows } = GROUND[crop];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to paint a field.');
  context.fillStyle = soil;
  context.fillRect(0, 0, 256, 256);
  const step = 256 / rows;
  context.fillStyle = stripe;
  for (let row = 0; row < rows; row++) context.fillRect(0, (row + 0.28) * step, 256, step * 0.44);
  for (let i = 0; i < 2600; i++) {
    context.globalAlpha = 0.25 + seeded(i + 0.7) * 0.4;
    context.fillStyle = i % 3 ? specks : soil;
    context.fillRect(seeded(i) * 256, seeded(i + 0.35) * 256, 3, 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 1 });
}

/** World position `across` metres into a field, counted from its edge at the road. */
const inField = ({ side, near }: FieldData, s: number, across: number): { x: number; z: number } =>
  FARM_ROAD.path.beside(s, farmSide(side) * (near + across));

/** Strokes and leaves; everything is drawn twice at the seam so that the picture repeats. */
function leaf(context: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, width: number, color: string): void {
  context.fillStyle = color;
  for (const shift of [0, x < 200 ? WIDE : -WIDE]) {
    const [fromX, tipX] = [x + shift, x + shift + dx];
    context.beginPath();
    context.moveTo(fromX, y - width / 2);
    context.quadraticCurveTo(fromX + dx * 0.5, y + dy * 0.9 - width, tipX, y + dy);
    context.quadraticCurveTo(fromX + dx * 0.45, y + dy * 0.7 + width, fromX, y + width / 2);
    context.fill();
  }
}
const pick = (colors: readonly string[], n: number): string => colors[Math.floor(seeded(n) * colors.length)];

/** Thick leaves near the ground, so that one does not see through the rows. */
function undergrowth(context: CanvasRenderingContext2D, top: number, colors: readonly string[], count: number, size: number): void {
  for (let i = 0; i < count; i++) {
    const y = TALL - seeded(i + 0.2) * top;
    leaf(context, seeded(i) * WIDE, y, (seeded(i + 0.4) - 0.5) * size * 2, -size * (0.2 + seeded(i + 0.6)), size * 0.3, pick(colors, i + 0.8));
  }
}

function drawCorn(context: CanvasRenderingContext2D): void {
  const greens = ['#3f6424', '#4e7a2b', '#628f35', '#355620'];
  undergrowth(context, 190, greens, 260, 70);
  for (let i = 0; i < 17; i++) {
    const x = (i + 0.5 + (seeded(i) - 0.5) * 0.4) * (WIDE / 17);
    const top = 50 + seeded(i + 0.3) * 50;
    context.fillStyle = '#6f8c3c';
    context.fillRect(x - 4, top, 8, TALL - top);
    for (let k = 0; k < 9; k++) {
      const side = k % 2 ? 1 : -1;
      leaf(context, x, top + 40 + k * 42, side * (70 + seeded(i * 9 + k) * 45), 10 + seeded(i + k * 3) * 45, 15, pick(greens, i * 11 + k));
    }
    for (let k = -2; k <= 2; k++) leaf(context, x, top + 8, k * 9, -48, 6, '#c8a95c');
    leaf(context, x + 5, top + 215, 16, -58, 20, '#b8ae4a');
  }
}

function drawSunflowers(context: CanvasRenderingContext2D): void {
  const greens = ['#476d2a', '#578033', '#3a5a23'];
  undergrowth(context, 250, greens, 260, 66);
  for (let i = 0; i < 9; i++) {
    const x = (i + 0.5 + (seeded(i + 2) - 0.5) * 0.4) * (WIDE / 9);
    const y = 78 + seeded(i + 0.7) * 56;
    context.fillStyle = '#5f8136';
    context.fillRect(x - 4, y, 8, TALL - y);
    for (let k = 0; k < 5; k++) leaf(context, x, y + 90 + k * 50, (k % 2 ? 1 : -1) * 78, -14 + seeded(i + k) * 30, 34, pick(greens, i * 5 + k));
    for (let petal = 0; petal < 18; petal++) {
      const a = (petal / 18) * Math.PI * 2;
      leaf(context, x + Math.cos(a) * 20, y + Math.sin(a) * 20, Math.cos(a) * 40, Math.sin(a) * 40, 15, petal % 2 ? '#f4bc1c' : '#e8a512');
    }
    context.fillStyle = '#4b2d15';
    context.beginPath();
    context.arc(x, y, 27, 0, Math.PI * 2);
    context.fill();
  }
}

function drawCotton(context: CanvasRenderingContext2D): void {
  undergrowth(context, 400, ['#4a6530', '#5a7738', '#3d5528', '#6b5a35'], 520, 58);
  for (let i = 0; i < 95; i++) {
    const [x, y] = [30 + seeded(i + 0.15) * (WIDE - 60), 90 + seeded(i + 0.55) * 330];
    context.fillStyle = i % 4 ? '#fbf9f2' : '#e6e1d3';
    for (const [dx, dy] of [[-9, 2], [9, 2], [0, -8]]) {
      context.beginPath();
      context.arc(x + dx, y + dy, 12, 0, Math.PI * 2);
      context.fill();
    }
  }
}

function drawWheat(context: CanvasRenderingContext2D): void {
  const straws = ['#d6b25a', '#c29c46', '#e2c472', '#b08a3a'];
  for (let i = 0; i < 420; i++) {
    const x = seeded(i) * WIDE;
    const top = 40 + seeded(i + 0.5) * 130;
    const lean = (seeded(i + 0.9) - 0.5) * 60;
    leaf(context, x, TALL, lean, top - TALL, 7, pick(straws, i + 0.2));
    leaf(context, x + lean * 0.82, top + 46, lean * 0.3, -66, 17, pick(straws, i + 0.6));
  }
}

function drawVegetables(context: CanvasRenderingContext2D): void {
  for (let i = 0; i < 7; i++) {
    const x = (i + 0.5) * (WIDE / 7);
    for (let k = 0; k < 34; k++) {
      const a = Math.PI + (k / 33) * Math.PI;
      leaf(context, x, TALL - 20, Math.cos(a) * 78, Math.sin(a) * 330 * (0.6 + seeded(i * 7 + k) * 0.5), 56, pick(['#7fb346', '#6a9c3a', '#94c65a', '#558632'], i * 31 + k));
    }
  }
}

function rowMaterial(draw: (context: CanvasRenderingContext2D) => void): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = TALL;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to paint a crop.');
  draw(context);
  // The gaps take the mean colour of the plants; otherwise far rows get black edges
  const { data } = context.getImageData(0, 0, WIDE, TALL);
  const sum = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    for (let k = 0; k < 3; k++) sum[k] += data[i + k];
    sum[3]++;
  }
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 0) for (let k = 0; k < 3; k++) data[i + k] = sum[k] / sum[3];
  const map = new THREE.DataTexture(new Uint8Array(data.buffer), WIDE, TALL);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 });
  // Both faces are lit from above; normally the back of a plane is lit from below
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );');
  };
  return material;
}

/** The rows of one piece of a field: upright strips that lean a little to either side and follow the road. */
function rowGeometry(field: FieldData, from: number, to: number, gap: number, height: number, seed: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const steps = Math.max(1, Math.round((to - from) / 10));
  for (let across = 0.8, row = 0; across < field.depth - 0.6; across += gap, row++) {
    const tall = height * (0.88 + seeded(seed + row) * 0.24);
    const lean = (row % 2 ? 1 : -1) * height * 0.16;
    const shift = seeded(seed + row * 3 + 0.5);
    for (let i = 0; i <= steps; i++) {
      const s = from + ((to - from) * i) / steps;
      for (const [offset, y, v] of [[0, 0, 1], [lean, tall, 0]]) {
        const { x, z } = inField(field, s, across + offset);
        positions.push(x, y, z);
        // Lit from above on both faces, like leaves
        normals.push(0, 1, 0);
        uvs.push(s / PICTURE + shift, v);
      }
      const k = positions.length / 3 - 4;
      if (i > 0) indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Citrus trees in a square grid. */
function plantOrchard({ scene, colliders }: CityContext, field: FieldData, species: 'orange' | 'lemon'): void {
  const [along, apart] = field.near > 60 ? [13, 11] : [9.5, 9];
  for (let across = 5; across < field.depth - 3; across += apart) {
    for (let s = field.from + 5; s < field.to - 3; s += along) {
      const { x, z } = inField(field, s, across);
      scene.add(buildTree(species, x, 0, z, { colliders }));
    }
  }
}

/** Tunnels of plastic film, end to the road, as they cover the coast around Mersin. */
function buildGreenhouses(city: CityContext, field: FieldData): void {
  const film = new THREE.MeshStandardMaterial({ color: 0xdde7e4, roughness: 0.28, metalness: 0.05 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x8d979a, roughness: 0.5, metalness: 0.5 });
  const door = new THREE.MeshStandardMaterial({ color: 0x4a5a52, roughness: 0.8 });
  const RADIUS = 3.9;
  const HEIGHT = 3.6;
  const length = field.depth - 4;
  const arch = (radius: number, depth: number): THREE.BufferGeometry =>
    new THREE.CylinderGeometry(radius, radius, depth, 12, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, HEIGHT / RADIUS, 1);
  for (let s = field.from + RADIUS + 1; s < field.to - RADIUS; s += RADIUS * 2 + 1.1) {
    placeTurned(city, farmSpot(field.side, s, field.near + field.depth / 2), ({ scene, colliders, buildings }) => {
      const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): void => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
      };
      add(arch(RADIUS, length), film);
      for (let rib = 0; rib <= 8; rib++) add(arch(RADIUS + 0.03, 0.12), frame, 0, 0, -length / 2 + (rib * length) / 8);
      for (const end of [-1, 1]) {
        const wall = new THREE.CircleGeometry(RADIUS, 12, 0, Math.PI).scale(1, HEIGHT / RADIUS, 1);
        add(end > 0 ? wall : wall.rotateY(Math.PI), film, 0, 0, end * (length / 2 - 0.05));
        add(new THREE.BoxGeometry(1.8, 2.2, 0.08), door, 0, 1.1, end * (length / 2 - 0.02));
      }
      colliders.push({ minX: -RADIUS, maxX: RADIUS, minZ: -length / 2, maxZ: length / 2, label: 'sera' });
      buildings.push({ x: 0, z: 0, width: RADIUS * 2, depth: length, color: '#dfe8e6' });
    }).name = 'greenhouse';
  }
}

/** Round straw bales left on a harvested field. */
function scatterBales({ scene, colliders }: CityContext, field: FieldData, seed: number): void {
  const straw = new THREE.MeshStandardMaterial({ color: 0xd0ae5e, roughness: 1 });
  const ends = new THREE.MeshStandardMaterial({ color: 0xb8954a, roughness: 1 });
  for (let across = 14, row = 0; across < field.depth - 6; across += 19, row++) {
    for (let s = field.from + 10 + (row % 2) * 8, i = 0; s < field.to - 6; s += 19, i++) {
      const { x, z } = inField(field, s + seeded(seed + i + row * 9) * 5, across + seeded(seed + i * 3 + row) * 5);
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.25, 14).rotateZ(Math.PI / 2), [straw, ends, ends]);
      bale.name = 'straw-bale';
      bale.position.set(x, 0.72, z);
      bale.rotation.y = seeded(seed + i * 7 + row * 5) * Math.PI;
      bale.castShadow = true;
      bale.receiveShadow = true;
      scene.add(bale);
      colliders.push({ minX: x - 0.65, maxX: x + 0.65, minZ: z - 0.75, maxZ: z + 0.75, rotY: bale.rotation.y, label: 'saman balyası' });
    }
  }
}

export function buildFarmland(city: CityContext, ground: GroundPainter): void {
  const grounds = new Map<CropType, THREE.Material>();
  const rowMaterials = new Map<CropType, THREE.Material>();

  farmland.fields.forEach((field, index) => {
    const { crop, side, from, to, near, depth } = field;
    const soil = grounds.get(crop) ?? groundMaterial(crop);
    grounds.set(crop, soil);
    ground.addRibbon('verge', soil, FARM_ROAD.path, from, to, farmSide(side) * (near + depth / 2), depth, 6);
    city.parks.push(...fieldPlots(field));

    if (crop === 'orange' || crop === 'lemon') plantOrchard(city, field, crop);
    if (crop === 'greenhouse') buildGreenhouses(city, field);
    if (crop === 'stubble') scatterBales(city, field, index * 41);

    const rows = ROWS[crop];
    if (!rows) return;
    const material = rowMaterials.get(crop) ?? rowMaterial(rows.draw);
    rowMaterials.set(crop, material);
    const pieces = Math.max(1, Math.round((to - from) / PIECE));
    for (let i = 0; i < pieces; i++) {
      const [start, end] = [i, i + 1].map((k) => from + 1 + ((to - from - 2) * k) / pieces);
      const mesh = new THREE.Mesh(rowGeometry(field, start, end, rows.gap, rows.height, index * 1009), material);
      mesh.name = `field-${crop}`;
      mesh.receiveShadow = true;
      mesh.userData.viewDistance = VIEW_DISTANCE;
      city.scene.add(mesh);
    }
  });

  const earth = new THREE.MeshStandardMaterial({ color: 0xa48a63, roughness: 1 });
  for (const { side, from, to, offset, width } of farmland.lanes) {
    ground.addRibbon('sidewalk', earth, FARM_ROAD.path, from, to, farmSide(side) * offset, width, 6);
  }
  for (const { side, at, offset, paint } of farmland.tractors) {
    const spot = farmSpot(side, at, offset);
    placeTurned(city, spot, ({ scene, colliders }) => buildTractor(scene, paint, colliders));
  }
}
