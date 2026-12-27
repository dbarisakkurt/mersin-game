/** The last metres of Müftü Deresi: the lawn up to its banks, footbridges, rock jetties and the river spreading into the sea. */
import * as THREE from 'three';
import { bankAt, FOOTBRIDGES, RIVER_GAP } from '../riverMouth';
import { COAST, RIVER, RIVER_WIDTH } from '../roadNetwork';
import { buildTree } from '../props';
import { seeded } from '../cityBlocks';
import { layerOrder, sweep, type GroundPainter } from './ground';
import { guard } from './guard';
import type { CityMaterials } from './materials';
import type { CityContext } from './place';

/** Inland edges of the lawn of the corniche. */
const LAWN = [4, 38] as const;
/** How far the river water can be told from the sea. */
const PLUME = 55;
const JETTY = 15;

/** Lawn between the straight end of the corniche and the slanting bank. */
function bankLawn(side: 1 | -1): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const inland = LAWN[0] + ((LAWN[1] - LAWN[0]) * i) / steps;
    const edge = bankAt(side, inland, 0.1);
    const end = COAST.beside(RIVER_GAP[side > 0 ? 0 : 1], -inland);
    for (const { x, z, s } of [{ ...end, s: RIVER_GAP[side > 0 ? 0 : 1] }, { ...edge, s: edge.coast }]) {
      positions.push(x, 0, z);
      uvs.push(s / 6, -inland / 6);
    }
    if (i === 0) continue;
    const k = i * 2;
    // Facing up on either bank
    if (side > 0) index.push(k - 2, k - 1, k, k, k - 1, k + 1);
    else index.push(k - 2, k, k - 1, k, k + 1, k - 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

/** River water fanning out from the mouth and fading into the sea. Painted between the sea and the land. */
function buildPlume(scene: THREE.Object3D, water: THREE.MeshStandardMaterial, level: number): void {
  const start = Math.min(bankAt(1, 0).river, bankAt(-1, 0).river);
  const [rows, columns] = [12, 12];
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const half = (RIVER_WIDTH + 0.4) / 2 + t * t * 13 + t * 5;
    for (let k = 0; k <= columns; k++) {
      const u = (k / columns) * 2 - 1;
      const { x, z } = RIVER.beside(start + t * PLUME, u * half);
      const edge = 1 - Math.min(1, t * 6) * Math.abs(u) ** (4 - 2.5 * t);
      positions.push(x, 0, z);
      normals.push(0, 1, 0);
      uvs.push(k / columns, t);
      colors.push(1, 1, 1, Math.max(0, edge * (1 - t) ** 1.3));
      if (i === 0 || k === 0) continue;
      const [a, b, c, d] = [(i - 1) * (columns + 1) + k - 1, (i - 1) * (columns + 1) + k, i * (columns + 1) + k - 1, i * (columns + 1) + k];
      index.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  const material = water.clone();
  // eslint-disable-next-line @typescript-eslint/unbound-method -- the shader change of the water does not use `this`
  material.onBeforeCompile = water.onBeforeCompile;
  material.vertexColors = true;
  material.side = THREE.DoubleSide;
  // Blended, but drawn along with the opaque ground, which then covers what is on land
  material.blending = THREE.CustomBlending;
  material.depthTest = false;
  material.depthWrite = false;
  const plume = new THREE.Mesh(geometry, material);
  plume.name = 'river-plume';
  plume.position.y = level;
  plume.renderOrder = layerOrder('river') + 0.5;
  scene.add(plume);
}

/** Boulders piled up on both sides of the mouth, running out into the sea. */
function buildJetties(scene: THREE.Object3D, seaLevel: number): void {
  const spots: Array<{ x: number; y: number; z: number; size: number }> = [];
  for (const side of [1, -1] as const) {
    const shore = bankAt(side, 0).river;
    for (let s = shore - 1; s < shore + JETTY; s += 1.15) {
      for (let row = 0; row < 3; row++) {
        const seed = s * 3 + row * 17 + side;
        const { x, z } = RIVER.beside(s + seeded(seed), side * (RIVER_WIDTH / 2 + 0.5 + row * 1.15 + seeded(seed + 0.3) * 0.5));
        spots.push({ x, z, y: seaLevel + (row === 1 ? 0.65 : 0.1) - ((s - shore) / JETTY) * 0.35, size: 0.85 + seeded(seed + 0.6) * 0.6 });
      }
    }
  }
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.95, 0), new THREE.MeshStandardMaterial({ color: 0x9a9384, roughness: 0.98 }), spots.length);
  const turn = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  spots.forEach(({ x, y, z, size }, i) => {
    turn.setFromEuler(new THREE.Euler(i, i * 0.7, i * 0.4));
    rocks.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(size, size * 0.8, size)));
  });
  rocks.name = 'river-jetty';
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  rocks.computeBoundingSphere();
  scene.add(rocks);
}

/** Stone edges and white railings where the paths of the corniche cross the water. */
function buildFootbridges(city: CityContext, materials: CityMaterials, stone: THREE.Material): void {
  for (const edges of FOOTBRIDGES) {
    edges.forEach((edge, i) => {
      // The seaward railing goes on from the seawall
      const inland = i === 0 && edge === 0 ? 0.4 : edge;
      const [from, to] = [bankAt(1, inland).coast - 1, bankAt(-1, inland).coast + 1];
      const beam = (y: number, height: number, thick: number, material: THREE.Material): void => {
        const mesh = new THREE.Mesh(
          sweep(COAST, from, to, [[-inland + thick / 2, y], [-inland + thick / 2, y + height], [-inland - thick / 2, y + height], [-inland - thick / 2, y], [-inland + thick / 2, y]]), material
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = 'river-footbridge';
        city.scene.add(mesh);
      };
      beam(-0.75, 0.87, 0.45, stone);
      beam(1.04, 0.1, 0.12, materials.rail);
      beam(0.56, 0.06, 0.06, materials.rail);
      const posts = Math.round((to - from) / 1.8);
      for (let k = 0; k <= posts; k++) {
        const { x, z } = COAST.beside(from + ((to - from) * k) / posts, -inland);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 0.1), materials.rail);
        post.position.set(x, 0.55, z);
        post.castShadow = true;
        city.scene.add(post);
      }
      guard(city, COAST, from, to, -inland, 'footbridge railing');
    });
  }
}

export function buildEstuary(city: CityContext, ground: GroundPainter, materials: CityMaterials, water: THREE.MeshStandardMaterial, stone: THREE.Material, levels: { sea: number; river: number }): void {
  for (const side of [1, -1] as const) ground.add('verge', materials.grass, bankLawn(side));
  buildPlume(city.scene, water, levels.river);
  buildJetties(city.scene, levels.sea);
  buildFootbridges(city, materials, stone);
  // Oleanders, which line the streams of the region, between the bridges
  for (const side of [1, -1] as const) {
    for (const inland of [12, 16.5, 21, 25.5]) {
      const { x, z } = bankAt(side, inland, 2.6);
      city.scene.add(buildTree('oleander', x, 0, z));
    }
  }
}
