/** Signs of life in the streets: cables, posters, graffiti, laundry, patched asphalt and litter. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { balconiesOf, BLOCK_VARIANTS, CITY_BLOCKS, isGlazed, seeded, type CityBlock } from '../cityBlocks';
import { plotContains, toWorld } from '../plots';
import { OPEN_GROUNDS } from '../layout';
import { onRoad, ROADS, roundaboutAt, type Road } from '../roadNetwork';
import { underpassOn } from '../underpass';
import { POLE_START, POLE_STEP } from '../streetParking';
import { createLaundryTexture, createWallPaperTexture, WALL_PAPER } from '../wallTextures';
import { GroundPainter, slab } from './ground';
import { kerbStations, onBridge } from './kerb';
import { createStamp, type CityContext } from './place';

const CELL = 160;
const breeze = { value: 0 };

export function updateStreetLife(time: number): void {
  breeze.value = time;
}

type Rect = readonly [u0: number, v0: number, u1: number, v1: number];
type Triple = readonly [number, number, number];
const FULL: Rect = [0, 0, 1, 1];

interface Quads {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
}

/** Collects loose rectangles into one mesh per map cell. */
class QuadBatch {
  private readonly cells = new Map<string, Quads>();
  private readonly tint = new THREE.Color();

  /** `right` and `up` are half the sides of the rectangle. */
  add([x, y, z]: Triple, right: Triple, up: Triple, color: number, [u0, v0, u1, v1]: Rect = FULL): void {
    const key = `${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`;
    let quads = this.cells.get(key);
    if (!quads) this.cells.set(key, (quads = { position: [], normal: [], uv: [], color: [] }));
    const normal = new THREE.Vector3(...right).cross(new THREE.Vector3(...up)).normalize();
    this.tint.setHex(color);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      quads.position.push(x + right[0] * a + up[0] * b, y + right[1] * a + up[1] * b, z + right[2] * a + up[2] * b);
      quads.normal.push(normal.x, normal.y, normal.z);
      quads.uv.push(a < 0 ? u0 : u1, b < 0 ? v0 : v1);
      quads.color.push(this.tint.r, this.tint.g, this.tint.b);
    }
  }

  build(scene: THREE.Object3D, name: string, material: THREE.Material, viewDistance: number): void {
    for (const { position, normal, uv, color } of this.cells.values()) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.receiveShadow = true;
      mesh.userData.viewDistance = viewDistance;
      scene.add(mesh);
    }
  }
}

const sideStreets = ROADS.filter((road) => !road.main);

/** Wooden poles with three sagging wires along the side streets. */
function buildCables(city: CityContext): void {
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b5847, roughness: 0.95 });
  const pole = createStamp((scene, colliders) => {
    const parts = [
      new THREE.CylinderGeometry(0.09, 0.14, 7.6, 7).translate(0, 3.8, 0),
      new THREE.BoxGeometry(1.5, 0.1, 0.1).translate(0, 7.15, 0),
      ...[-0.62, 0, 0.62].map((x) => new THREE.CylinderGeometry(0.035, 0.05, 0.16, 6).translate(x, 7.28, 0)),
    ];
    scene.add(new THREE.Mesh(mergeGeometries(parts, false), wood));
    colliders.push({ minX: -0.15, maxX: 0.15, minZ: -0.15, maxZ: 0.15, label: 'utility pole' });
  });
  const wires = new Map<string, number[]>();
  for (const road of sideStreets) {
    const stations = kerbStations(road, -1, POLE_START, 0.45, POLE_STEP).filter(({ s }) => Math.abs((s - 24) % 140) > 2.5)
      .filter(({ x, z }) => !OPEN_GROUNDS.some((plot) => plotContains(plot, x, z)));
    stations.forEach((at, i) => {
      // The crossarm stands across the street, like the wires' spacing
      pole(city, { ...at, rotY: at.rotY + Math.PI / 2 });
      const next = stations[i + 1];
      if (!next || next.s - at.s > POLE_STEP + 1) return;
      const key = `${Math.floor(at.x / CELL)}:${Math.floor(at.z / CELL)}`;
      const line = wires.get(key) ?? [];
      wires.set(key, line);
      for (const across of [-0.62, 0, 0.62]) {
        const [from, to] = [at, next].map((end) => ({ x: end.x + Math.sin(end.rotY) * across, z: end.z + Math.cos(end.rotY) * across }));
        const point = (t: number): number[] => [from.x + (to.x - from.x) * t, 7.36 - Math.sin(t * Math.PI) * (0.75 + seeded(at.s + across) * 0.35), from.z + (to.z - from.z) * t];
        for (let k = 0; k < 8; k++) line.push(...point(k / 8), ...point((k + 1) / 8));
      }
    });
  }
  const material = new THREE.LineBasicMaterial({ color: 0x1a1c1e });
  for (const points of wires.values()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeBoundingSphere();
    const lines = new THREE.LineSegments(geometry, material);
    lines.name = 'overhead-cables';
    lines.userData.viewDistance = 260;
    city.scene.add(lines);
  }
}

/** Rectangle on a wall of a house; `wall` is the turn of the wall from the front of the house. */
function onWall(batch: QuadBatch, block: CityBlock, wall: number, along: number, y: number, gap: number, width: number, height: number, rect: Rect, color = 0xffffff, tilt = 0): void {
  const { width: w, depth: d } = BLOCK_VARIANTS[block.variant];
  const out = (Math.abs(Math.sin(wall)) > 0.5 ? w / 2 : d / 2) + gap;
  // The wall's own axes in the frame of the house, then in the world
  const at = toWorld(block, Math.sin(wall) * out + Math.cos(wall) * along, Math.cos(wall) * out - Math.sin(wall) * along);
  const turn = block.rotY + wall;
  const [rx, rz] = [Math.cos(turn), -Math.sin(turn)];
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  batch.add([at.x, y, at.z], [(rx * c * width) / 2, (s * width) / 2, (rz * c * width) / 2], [(-rx * s * height) / 2, (c * height) / 2, (-rz * s * height) / 2], color, rect);
}

function buildWallPaper(city: CityContext): void {
  const batch = new QuadBatch();
  CITY_BLOCKS.forEach((block) => {
    const i = block.seed;
    const { width, depth, shop } = BLOCK_VARIANTS[block.variant];
    for (const side of [-1, 1]) {
      const seed = i * 2 + (side + 1) / 2;
      if (seeded(seed + 0.11) > 0.3) continue;
      // Near the street, where someone passing by can reach the wall
      const along = side * (-depth * 0.22 + (seeded(seed + 0.21) - 0.5) * 2);
      const picture = WALL_PAPER.graffiti[Math.floor(seeded(seed + 0.31) * WALL_PAPER.graffiti.length)];
      onWall(batch, block, (side * Math.PI) / 2, along, 1.55, 0.17, 3.4, 1.7, picture);
    }
    if (shop !== null || seeded(i + 0.51) > 0.35) return;
    const start = (seeded(i + 0.61) < 0.5 ? -1 : 1) * width * 0.34;
    const count = 2 + Math.floor(seeded(i + 0.71) * 3);
    for (let k = 0; k < count; k++) {
      const poster = WALL_PAPER.posters[Math.floor(seeded(i * 5 + k + 0.81) * WALL_PAPER.posters.length)];
      onWall(batch, block, 0, start + (k - (count - 1) / 2) * 0.82, 1.7 + (seeded(i + k * 7) - 0.5) * 0.12, 0.17, 0.74, 1.05, poster, 0xffffff, (seeded(i * 3 + k) - 0.5) * 0.09);
    }
  });
  batch.build(city.scene, 'wall-paper', new THREE.MeshStandardMaterial({ map: createWallPaperTexture(), vertexColors: true, alphaTest: 0.4, roughness: 0.92 }), 150);
}

const LAUNDRY_COLORS = [0xd9534f, 0xf2e6c9, 0x5b8db8, 0xe8a2c0, 0x7fb069, 0xf4f1e8, 0x44546a, 0xe8b84a];

/** Clothes over the balcony rails, moving in the breeze. */
function buildLaundry(city: CityContext): void {
  const batch = new QuadBatch();
  CITY_BLOCKS.forEach((block) => {
    const i = block.seed;
    const variant = BLOCK_VARIANTS[block.variant];
    const balconies = balconiesOf(variant);
    for (let floor = 1; floor < Math.min(variant.floors, 6); floor++) {
      const seed = i * 13 + floor;
      if (seeded(seed + 0.17) > 0.16) continue;
      const which = Math.floor(seeded(seed + 0.47) * balconies.length);
      if (isGlazed(block.variant, floor, which)) continue;
      const { x, width } = balconies[which];
      const pieces = Math.min(3 + Math.floor(seeded(seed + 0.27) * 4), Math.floor((width - 0.6) / 0.72));
      const start = x + (seeded(seed + 0.37) - 0.5) * (width - 0.4 - pieces * 0.72);
      for (let k = 0; k < pieces; k++) {
        const shape = Math.floor(seeded(seed * 3 + k) * 4);
        const color = LAUNDRY_COLORS[Math.floor(seeded(seed * 7 + k) * LAUNDRY_COLORS.length)];
        // Balconies as in blocks.ts: every 3.05 m, with the rail 1.3 m out
        onWall(batch, block, 0, start + (k + 0.5 - pieces / 2) * 0.72, 4 + (floor - 1) * 3.05 + 0.6, 1.38, 0.64, 0.86, [shape / 4, 0, (shape + 1) / 4, 1], color);
      }
    }
  });
  const material = new THREE.MeshStandardMaterial({ map: createLaundryTexture(), vertexColors: true, alphaTest: 0.5, roughness: 0.95, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBreeze = breeze;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBreeze;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      // Pinned at the top, free at the bottom
      float swing = (1.0 - uv.y) * (0.09 + 0.07 * sin(uBreeze * 0.6 + position.x * 0.05));
      transformed += normal * swing * (0.8 + sin(uBreeze * 2.4 + position.x * 1.9 + position.z * 1.3 + position.y));`
    );
  };
  batch.build(city.scene, 'laundry', material, 200);
}

const LITTER_COLORS = [0x8a6a35, 0xa88a3a, 0x6d5a2c, 0x7a8038, 0xb0672f, 0xe6e2d8, 0xc9c4b8, 0xb23a30];

/** Dry leaves in the gutters, and now and then a paper cup or a wrapper. */
function buildLitter(city: CityContext): void {
  const batch = new QuadBatch();
  ROADS.forEach((road, index) => {
    for (const side of [1, -1] as const) {
      for (let s = 6, i = 0; s < road.path.length - 6; s += 9, i++) {
        const seed = index * 4001 + i * 2 + (side + 1) / 2;
        // Swept together by the wind in some places, clean in others
        const pieces = Math.floor(seeded(seed + 0.13) ** 2 * 7);
        for (let k = 0; k < pieces; k++) {
          const at = seed * 11 + k;
          const spread = seeded(at + 0.23) ** 2 * 1.3;
          const { x, z } = road.path.beside(s + seeded(at + 0.33) * 7, side * (road.width / 2 - 0.12 + (seeded(at + 0.43) < 0.7 ? -spread : spread)));
          if (onRoad(x, z, 0.5, road)) continue;
          const turn = seeded(at + 0.53) * Math.PI;
          const kind = Math.floor(seeded(at + 0.63) * LITTER_COLORS.length);
          const size = kind > 4 ? 0.09 : 0.06 + seeded(at + 0.73) * 0.05;
          const lift = seeded(at + 0.83) * 0.03;
          batch.add([x, 0.035, z], [Math.cos(turn) * size, lift, Math.sin(turn) * size], [Math.sin(turn) * size * 0.7, 0, -Math.cos(turn) * size * 0.7], LITTER_COLORS[kind]);
        }
      }
    }
  });
  batch.build(city.scene, 'street-litter', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), 75);
}

/** Repairs in the asphalt, and manhole covers. */
export function paintRepairs(ground: GroundPainter): void {
  const fresh = new THREE.MeshStandardMaterial({ color: 0x2b2d2f, roughness: 0.97 });
  const faded = new THREE.MeshStandardMaterial({ color: 0x5f6061, roughness: 0.98 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.6, metalness: 0.5 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x77736b, roughness: 0.9 });
  const flat = (geometry: THREE.BufferGeometry, x: number, z: number): THREE.BufferGeometry => geometry.rotateX(-Math.PI / 2).translate(x, 0, z);
  ROADS.forEach((road: Road, index) => {
    const step = road.main ? 58 : 31;
    for (let s = 14, i = 0; s < road.path.length - 10; s += step, i++) {
      const seed = index * 977 + i;
      if (onBridge(road, s) || underpassOn(road, s, 8)) continue;
      const middle = road.path.at(s);
      if (roundaboutAt(middle.x, middle.z, 14)) continue;
      const across = (seeded(seed + 0.14) - 0.5) * (road.width - 3.2);
      // Not on the planted median
      if (road.medianWidth > 0 && Math.abs(across) < road.medianWidth / 2 + 1.4) continue;
      const { x, z, dx, dz } = road.path.beside(s + seeded(seed + 0.24) * 12, across);
      const turn = Math.atan2(-dz, dx);
      const kind = seeded(seed + 0.34);
      if (kind < 0.34) {
        const length = 1.4 + seeded(seed + 0.44) * 3.6;
        const material = kind < 0.2 ? fresh : faded;
        ground.add('patch', material, slab(x, z, length, 1 + seeded(seed + 0.54) * 1.3, turn));
        ground.add('patch', material, slab(x + dx * length * 0.3, z + dz * length * 0.3, length * 0.55, 2.3, turn));
      } else if (kind < 0.5) {
        // A trench across the lane, dug for a pipe
        ground.add('patch', faded, slab(x, z, 0.65, 2.6, turn));
      } else if (kind < 0.75) {
        ground.add('patch', rim, flat(new THREE.CircleGeometry(0.46, 18), x, z));
        ground.add('patch', iron, flat(new THREE.CircleGeometry(0.36, 18), x, z));
      }
    }
  });
}

export function buildStreetLife(city: CityContext): void {
  buildCables(city);
  buildWallPaper(city);
  buildLaundry(city);
  buildLitter(city);
}
