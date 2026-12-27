/** Tufts of grass on the lawn along the sea and in the medians, seen from close by only. */
import * as THREE from 'three';
import { seeded } from '../cityBlocks';
import { CORNICHE_STRIPS } from '../layout';
import { COAST } from '../roadNetwork';
import { windTime } from '../trees/foliage';
import { cornicheRuns } from './coast';
import type { CityContext } from './place';
import { isClearLawn } from './planting';
import { medianPieces, MEDIANS } from './roads';

/** The tufts are looked up by squares of the map of this size. */
const CELL = 18;
const VIEW = 54;
/** The tufts around the camera are picked again after it has moved this far; they have no size yet at the edge. */
const MOVE_AFTER = 3;
/** More than there are around any place. */
const MOST = 3000;
const BLADES = 5;
/** Square metres of lawn for each tuft. */
const ROOM = 1.5;
/** A path crosses the lawn every so many metres, first after half of it. */
const PATH = { first: 60, every: 120, half: 2.4 };

interface Tuft {
  x: number;
  y: number;
  z: number;
  seed: number;
}

const cellKey = (i: number, j: number): string => `${i}|${j}`;

function tuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const [foot, tip] = [new THREE.Color(0x3c5228), new THREE.Color(0x93a856)];
  for (let i = 0; i < BLADES; i++) {
    const a = i * 2.39996;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const root = 0.05 + seeded(i + 0.2) * 0.13;
    const reach = root + 0.05 + seeded(i + 0.4) * 0.1;
    const half = 0.011 + seeded(i + 0.6) * 0.007;
    positions.push(dx * root - dz * half, 0, dz * root + dx * half, dx * root + dz * half, 0, dz * root - dx * half, dx * reach, 0.1 + seeded(i + 0.8) * 0.1, dz * reach);
    colors.push(...foot.toArray(), ...foot.toArray(), ...tip.toArray());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  // Lit from above like the lawn below them
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function tuftMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float windTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 tuftAt = instanceMatrix[3].xyz;
        // Grows out of the lawn as one comes closer, instead of appearing at once
        transformed *= 1.0 - smoothstep(${(VIEW * 0.5).toFixed(1)}, ${(VIEW * 0.92).toFixed(1)}, distance(tuftAt, cameraPosition));
        transformed.x += sin(windTime * 2.1 + tuftAt.x * 0.4 + tuftAt.z * 0.25) * position.y * 0.2;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
  };
  return material;
}

function findPlaces(): Tuft[] {
  const tufts: Tuft[] = [];
  let seed = 0;
  /** `at` gives a place for two numbers from 0 to 1, along and across the lawn. */
  const fill = (area: number, y: number, at: (along: number, across: number) => { x: number; z: number } | null): void => {
    for (let i = 0; i < area / ROOM; i++) {
      seed++;
      const place = at(seeded(seed + 0.1), seeded(seed + 0.3));
      if (place) tufts.push({ x: place.x, y, z: place.z, seed });
    }
  };
  const { lawn } = CORNICHE_STRIPS;
  for (const [from, to] of cornicheRuns()) {
    fill((to - from) * lawn.width, 0, (along, across) => {
      const s = from + (to - from) * along;
      const toPath = (((s - from - PATH.first + PATH.every / 2) % PATH.every) + PATH.every) % PATH.every - PATH.every / 2;
      if (Math.abs(toPath) < PATH.half || !isClearLawn(s)) return null;
      return COAST.beside(s, -(lawn.offset + (across - 0.5) * (lawn.width - 1.2)));
    });
  }
  for (const { road, from, to } of MEDIANS.flatMap(medianPieces)) {
    const width = road.medianWidth - 0.9;
    if (width < 0.4) continue;
    fill((to - from) * width, 0.21, (along, across) => road.path.beside(from + 0.4 + (to - from - 0.8) * along, (across - 0.5) * width));
  }
  return tufts;
}

/** Returns what lets the tufts come along with the camera: only those around it exist, in a single mesh. */
export function plantTufts({ scene }: CityContext): (camera: THREE.Vector3) => void {
  const cells = new Map<string, number[]>();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const [position, scale] = [new THREE.Vector3(), new THREE.Vector3()];
  for (const { x, y, z, seed } of findPlaces()) {
    const key = cellKey(Math.floor(x / CELL), Math.floor(z / CELL));
    const cell = cells.get(key) ?? [];
    cells.set(key, cell);
    const size = 0.7 + seeded(seed + 0.5) * 0.8;
    matrix.compose(position.set(x, y, z), turn.setFromAxisAngle(up, seeded(seed + 0.7) * Math.PI * 2), scale.setScalar(size)).toArray(cell, cell.length);
  }

  const mesh = new THREE.InstancedMesh(tuftGeometry(), tuftMaterial(), MOST);
  mesh.name = 'grass-tufts';
  mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);

  const last = new THREE.Vector3(Infinity, 0, 0);
  const reach = Math.ceil(VIEW / CELL);
  return (camera) => {
    if (last.distanceToSquared(camera) < MOVE_AFTER ** 2) return;
    last.copy(camera);
    const { array } = mesh.instanceMatrix;
    const [cx, cz] = [Math.floor(camera.x / CELL), Math.floor(camera.z / CELL)];
    let count = 0;
    for (let i = cx - reach; i <= cx + reach; i++) {
      for (let j = cz - reach; j <= cz + reach; j++) {
        const cell = cells.get(cellKey(i, j));
        if (!cell) continue;
        for (let at = 0; at < cell.length && count < MOST; at += 16) {
          if (Math.hypot(cell[at + 12] - camera.x, cell[at + 13] - camera.y, cell[at + 14] - camera.z) > VIEW) continue;
          for (let k = 0; k < 16; k++) array[count * 16 + k] = cell[at + k];
          count++;
        }
      }
    }
    mesh.count = count;
    mesh.visible = count > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (count > 0) mesh.computeBoundingSphere();
  };
}
