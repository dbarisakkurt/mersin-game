/** Draws the wild plants of `world/highland.ts`, one instanced mesh per kind and piece of ground. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HIGHLAND_PLANTS, type HighlandKind, type HighlandPlant } from '../highland';
import { seeded } from '../cityBlocks';
import { leafMaterial, woodMaterial } from '../trees/foliage';
import { bladeMaterial, growHighlandPlant, type HighlandShape } from '../trees/highlandPlants';
import { layerOrder, slab } from './ground';
import type { CityContext } from './place';

/** What stands knee-high disappears long before the shrubs, and those before the young trees. */
const LOW = { cell: 45, view: 60 };
const SHRUB = { cell: 80, view: 150 };
const SAPLING = { cell: 120, view: 260 };
const MEADOW_VIEW = 700;
const RANGE: Record<HighlandKind, { cell: number; view: number }> = {
  grass: LOW, dryGrass: LOW, daisy: LOW, poppy: LOW, mullein: LOW, fern: LOW, thyme: LOW,
  juniper: SHRUB, kermesOak: SHRUB, broom: SHRUB, rock: SHRUB, youngPine: SAPLING, youngOak: SAPLING, wildPear: SAPLING,
};
/** Half width of what one cannot walk through. */
const SOLID: Partial<Record<HighlandKind, number>> = { rock: 0.6, youngPine: 0.12, youngOak: 0.12, wildPear: 0.13 };

/** Soft-edged blotch, denser in the middle and torn at the rim. */
function blotchTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to paint the meadow.');
  for (let i = 0; i < 1500; i++) {
    const a = seeded(i) * Math.PI * 2;
    const reach = seeded(i + 0.3) ** 0.8 * (0.78 + 0.22 * Math.sin(a * 3 + 1) * Math.sin(a * 5));
    const r = 4 + seeded(i + 0.6) * 9;
    const [x, y] = [size / 2 + Math.cos(a) * reach * (size / 2 - 14), size / 2 + Math.sin(a) * reach * (size / 2 - 14)];
    const light = 170 + Math.floor(seeded(i + 0.8) * 85);
    c.fillStyle = `rgba(${light}, ${light}, ${light}, ${0.1 + 0.16 * (1 - reach)})`;
    c.beginPath();
    c.ellipse(x, y, r, r * 0.6, a, 0, Math.PI * 2);
    c.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Straw, clover, moss and bare earth, so that the ground is not one even green from afar. */
const BLOTCHES = [0xb9a65c, 0x3f6a28, 0x8f9f4a, 0x8d7750, 0x567f33] as const;
const BLOTCH_CELL = 160;

/** Patches of other ground on the level land around the houses. */
function paintMeadow(scene: THREE.Object3D): void {
  const map = blotchTexture();
  const batches = new Map<string, { color: number; geometries: THREE.BufferGeometry[] }>();
  HIGHLAND_PLANTS.forEach(({ x, y, z, turn }, i) => {
    if (y > 0 || i % 34 !== 0) return;
    const color = BLOTCHES[Math.floor(seeded(i + 0.4) * BLOTCHES.length)];
    const size = 9 + seeded(i + 0.7) * 13;
    const key = `${color}|${Math.floor(x / BLOTCH_CELL)}|${Math.floor(z / BLOTCH_CELL)}`;
    const batch = batches.get(key) ?? { color, geometries: [] };
    batch.geometries.push(slab(x, z, size, size * (0.6 + seeded(i + 0.9) * 0.4), turn));
    batches.set(key, batch);
  });
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  for (const { color, geometries } of batches.values()) {
    // Blended, but drawn along with the opaque ground: right after the land and before everything paved
    const material = materials.get(color) ?? new THREE.MeshStandardMaterial({
      map, color, roughness: 0.98, transparent: false, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    materials.set(color, material);
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    mesh.name = 'ground-meadow';
    mesh.renderOrder = layerOrder('land') + 0.5;
    mesh.receiveShadow = true;
    mesh.userData.viewDistance = MEADOW_VIEW;
    mesh.geometry.computeBoundingSphere();
    scene.add(mesh);
  }
}

export function buildHighland({ scene, colliders }: CityContext): void {
  paintMeadow(scene);
  const shapes = new Map<HighlandKind, HighlandShape>();
  const batches = new Map<string, HighlandPlant[]>();
  for (const plant of HIGHLAND_PLANTS) {
    const { kind, x, z, scale } = plant;
    const { cell } = RANGE[kind];
    const key = `${kind}|${Math.floor(x / cell)}|${Math.floor(z / cell)}`;
    const batch = batches.get(key);
    if (batch) batch.push(plant);
    else batches.set(key, [plant]);
    const half = (SOLID[kind] ?? 0) * scale;
    if (half > 0) colliders.push({ minX: x - half, maxX: x + half, minZ: z - half, maxZ: z + half, label: kind === 'rock' ? 'rock' : 'tree' });
  }

  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const plants of batches.values()) {
    const { kind } = plants[0];
    const shape = shapes.get(kind) ?? growHighlandPlant(kind);
    shapes.set(kind, shape);
    for (const [geometry, material] of [[shape.blades, bladeMaterial()], [shape.wood, woodMaterial()], [shape.leaves, leafMaterial()]] as const) {
      if (!geometry) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, plants.length);
      mesh.name = `highland-${kind}`;
      // The shade of anything smaller is not worth drawing everything twice
      mesh.castShadow = RANGE[kind] === SAPLING;
      mesh.receiveShadow = true;
      mesh.userData.viewDistance = RANGE[kind].view;
      plants.forEach(({ x, y, z, scale, turn: angle }, i) => {
        mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, y, z), turn.setFromAxisAngle(up, angle), new THREE.Vector3(scale, scale, scale)));
      });
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
  }
}
