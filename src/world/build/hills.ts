/** The hills around the villages as one mesh per map cell, with their trees. */
import * as THREE from 'three';
import { varied } from './groundVariety';
import { HILL_STEP, HILLS, mesaReach, type Hills } from '../hills';
import { HILL_TREES } from '../villages';
import { buildTree } from '../props';
import type { CityMaterials } from './materials';
import type { CityContext } from './place';

/** Squares of the grid per mesh. */
const CELL = 24;
/** The hills carry the skyline, so they are seen from much further than what stands on them. */
const VIEW_DISTANCE = 1300;

type Tint = readonly [r: number, g: number, b: number];
// Multiplied with the dry grass of the plain, which has to go on without a seam
const PLAIN: Tint = [1, 1, 1];
const COVER: Record<'forest' | 'maquis', Tint> = { forest: [0.52, 0.72, 0.5], maquis: [0.86, 0.9, 0.78] };
const DRY: Tint = [1.25, 1.02, 0.8];
const ROCK: Tint = [2.7, 1.45, 4.2];

const mix = (a: Tint, b: Tint, t: number): Tint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (value: number): number => Math.max(0, Math.min(1, value));

function hillGeometry(hills: Hills, fromColumn: number, fromRow: number): THREE.BufferGeometry | null {
  const { data, columns, rows, heights } = hills;
  const toColumn = Math.min(columns - 1, fromColumn + CELL);
  const toRow = Math.min(rows - 1, fromRow + CELL);
  const heightAt = (column: number, row: number): number => heights[Math.max(0, Math.min(rows - 1, row)) * columns + Math.max(0, Math.min(columns - 1, column))];
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const across = toColumn - fromColumn + 1;
  for (let row = fromRow; row <= toRow; row++) {
    for (let column = fromColumn; column <= toColumn; column++) {
      const x = data.minX + column * HILL_STEP;
      const z = data.minZ + row * HILL_STEP;
      const h = heightAt(column, row);
      positions.push(x, h, z);
      const slope = new THREE.Vector3(heightAt(column - 1, row) - heightAt(column + 1, row), HILL_STEP * 2, heightAt(column, row - 1) - heightAt(column, row + 1)).normalize();
      normals.push(slope.x, slope.y, slope.z);
      uvs.push(x / 9, z / 9);
      const cliff = data.mesa ? clamp((1.13 - mesaReach(data, x, z)) / 0.08) * clamp((0.93 - slope.y) / 0.2) : 0;
      const bare = clamp((0.9 - slope.y) / 0.16) * 0.7;
      // Lush hollows and dry shoulders take turns on the slopes
      const dry = clamp(h / 7) * (0.5 + 0.5 * Math.sin(x / 37 + Math.sin(z / 53) * 2.1) * Math.cos(z / 41 + Math.sin(x / 67) * 1.7));
      colors.push(...mix(mix(mix(PLAIN, COVER[data.cover], clamp(h / 7)), DRY, dry * 0.55), ROCK, Math.max(cliff, bare)));
    }
  }
  for (let row = 0; row < toRow - fromRow; row++) {
    for (let column = 0; column < toColumn - fromColumn; column++) {
      const a = row * across + column;
      const corners = [a, a + 1, a + across, a + across + 1];
      if (corners.every((corner) => positions[corner * 3 + 1] <= 0)) continue;
      // The diagonal runs from north-east to south-west, as in `hillHeightAt`
      indices.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
    }
  }
  if (indices.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Nobody climbs the cliff of a table mountain. */
function guardMesa(city: CityContext, { data }: Hills): void {
  const { mesa } = data;
  if (!mesa) return;
  const pieces = 40;
  const turn = (mesa.rotDeg * Math.PI) / 180;
  const at = (i: number): { x: number; z: number } => {
    const a = (i / pieces) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * mesa.radiusX * 1.12, Math.sin(a) * mesa.radiusZ * 1.12];
    return { x: mesa.x + x * Math.cos(turn) + z * Math.sin(turn), z: mesa.z - x * Math.sin(turn) + z * Math.cos(turn) };
  };
  for (let i = 0; i < pieces; i++) {
    const [from, to] = [at(i), at(i + 1)];
    const [x, z] = [(from.x + to.x) / 2, (from.z + to.z) / 2];
    const half = Math.hypot(to.x - from.x, to.z - from.z) / 2 + 0.4;
    city.colliders.push({ minX: x - half, maxX: x + half, minZ: z - 2, maxZ: z + 2, rotY: -Math.atan2(to.z - from.z, to.x - from.x), label: 'cliff' });
  }
}

export function buildHills(city: CityContext, materials: CityMaterials): void {
  const material = varied(materials.land.clone(), 'grass');
  material.vertexColors = true;
  for (const hills of HILLS) {
    for (let row = 0; row < hills.rows - 1; row += CELL) {
      for (let column = 0; column < hills.columns - 1; column += CELL) {
        const geometry = hillGeometry(hills, column, row);
        if (!geometry) continue;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'hills';
        mesh.receiveShadow = true;
        mesh.userData.viewDistance = VIEW_DISTANCE;
        city.scene.add(mesh);
      }
    }
    guardMesa(city, hills);
  }
  for (const { species, x, y, z, scale } of HILL_TREES) city.scene.add(buildTree(species, x, y, z, { colliders: city.colliders, scale }));
}
