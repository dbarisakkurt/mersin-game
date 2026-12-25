import * as THREE from 'three';
import { landmarks, props } from '../../data/city';
import { CORNICHE, CORNICHE_STRIPS, landmarkPosition, onCorniche, resolvePlacement, WORLD_BOUNDS } from '../layout';
import { isBridged } from '../openWater';
import { toWorld } from '../plots';
import { bankAt, FOOTBRIDGES, nearRiverMouth, RIVER_GAP } from '../riverMouth';
import { COAST, isSea, RIVER, RIVER_WIDTH, type Road } from '../roadNetwork';
import { createSeaTexture } from '../textures';
import { BRIDGES } from './roads';
import { buildEstuary } from './estuary';
import { flatMaterial, type GroundPainter, layerOrder, ribbon, sweep } from './ground';
import { guard } from './guard';
import type { CityMaterials } from './materials';
import type { CityContext } from './place';
import { addRipples } from './water';

export const SEA_LEVEL = -0.45;
const RIVER_LEVEL = -0.4;
const HALF_RIVER = RIVER_WIDTH / 2;
/** How far the land and the sea go on past the edge of the map. */
const BEYOND = 1600;

/** The river banks from north to south, up to the shore. `side` 1 is the west bank. */
function bank(side: 1 | -1): THREE.Vector2[] {
  const points = RIVER.stations(-BEYOND, RIVER.length + 120, 6)
    .map((s) => RIVER.beside(s, side * HALF_RIVER))
    .filter(({ x, z }) => !isSea(x, z));
  return [...points, bankAt(side, 0)].map(({ x, z }) => new THREE.Vector2(x, z));
}

function landGeometry(outline: THREE.Vector2[]): THREE.BufferGeometry {
  const positions = outline.flatMap(({ x, y }) => [x, 0, y]);
  const index = THREE.ShapeUtils.triangulateShape(outline, []).flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(outline.flatMap(() => [0, 1, 0]), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(outline.flatMap(({ x, y }) => [x / 9, y / 9]), 2));
  // Make every triangle face up
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [outline[index[i]], outline[index[i + 1]], outline[index[i + 2]]];
    if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  }
  geometry.setIndex(index);
  return geometry;
}

/** The land on both sides of the river, down to the shore. */
function landGeometries(): THREE.BufferGeometry[] {
  const north = WORLD_BOUNDS.minZ - BEYOND;
  const west = WORLD_BOUNDS.minX - BEYOND;
  const east = WORLD_BOUNDS.maxX + BEYOND;
  const shore = COAST.points.map(([x, z]) => ({ s: COAST.project(x, z).s, v: new THREE.Vector2(x, z) }));
  const [westBank, eastBank] = [bank(1), bank(-1)];
  const [first, last] = [shore[0].v, shore[shore.length - 1].v];
  return [
    landGeometry([
      new THREE.Vector2(westBank[0].x, north), new THREE.Vector2(west, north), new THREE.Vector2(west, first.y + 300),
      ...shore.filter(({ s }) => s < bankAt(1, 0).coast).map(({ v }) => v), ...westBank.reverse(),
    ]),
    landGeometry([
      new THREE.Vector2(east, north), new THREE.Vector2(eastBank[0].x, north), ...eastBank,
      ...shore.filter(({ s }) => s > bankAt(-1, 0).coast).map(({ v }) => v), new THREE.Vector2(east, last.y),
    ]),
  ];
}

/** Runs of the corniche between the marina and the river mouth. */
export function cornicheRuns(margin = 0, acrossRiver = false): Array<[number, number]> {
  const { start, end, marina } = CORNICHE;
  const runs: Array<[number, number]> = [[start + margin, marina[0] - margin]];
  if (acrossRiver) runs.push([marina[1] + margin, end - margin]);
  else runs.push([marina[1] + margin, RIVER_GAP[0] - margin], [RIVER_GAP[1] + margin, end - margin]);
  return runs;
}

/** Whether something can stand on the corniche `s` metres along the shore. */
export const cornicheIsClear = (s: number, margin: number): boolean => onCorniche(s, margin) && !nearRiverMouth(s, margin + 2);

/** Runs of the shore where nobody can fall in: everywhere but the piers, the marina and the harbour. */
function shoreRuns(): Array<[number, number]> {
  const gaps: Array<[number, number]> = props.piers.map((pier) => {
    const { x, z } = resolvePlacement(pier);
    const { s } = COAST.project(x, z);
    return [s - pier.width / 2, s + pier.width / 2];
  });
  const marina = COAST.project(landmarkPosition('marina').x, landmarkPosition('marina').z).s;
  gaps.push([marina - 128, marina + 142]);
  gaps.sort((a, b) => a[0] - b[0]);
  const runs: Array<[number, number]> = [];
  let start = 0;
  for (const [from, to] of gaps) {
    runs.push([start, from]);
    start = to;
  }
  return [...runs, [start, COAST.length]];
}

/** Stretch of a road whose edge has the river beside it. On a slanting bridge that is not the same on both sides. */
function overWater(road: Road, middle: number, length: number, edge: number): [from: number, to: number] {
  const reach = length + road.width + road.walk * 2;
  const wet = road.path.stations(Math.max(0, middle - reach), Math.min(road.path.length, middle + reach), 0.5).filter((s) => {
    const { x, z } = road.path.beside(s, edge);
    return RIVER.project(x, z).distance < HALF_RIVER + 1.5;
  });
  return wet.length > 0 ? [wet[0], wet[wet.length - 1]] : [middle - length / 2, middle + length / 2];
}

function buildRiver(city: CityContext, materials: CityMaterials, stone: THREE.Material): void {
  for (const side of [1, -1] as const) {
    const wall = new THREE.Mesh(sweep(RIVER, 0, bankAt(side, 0).river + 3, [[side * HALF_RIVER, -1.4], [side * HALF_RIVER, 0]]), stone);
    wall.name = 'river-wall';
    wall.receiveShadow = true;
    city.scene.add(wall);

    let start: number | null = null;
    for (let s = 0; s <= RIVER.length; s += 1.5) {
      const { x, z } = RIVER.beside(s, side * (HALF_RIVER + 0.5));
      const open = !isBridged(x, z) && !isSea(x, z) && s < RIVER.length - 2;
      if (open && start === null) start = s;
      if (open || start === null) continue;
      if (s - start > 3) {
        const inner = side * HALF_RIVER;
        const outer = side * (HALF_RIVER + 0.7);
        const parapet = new THREE.Mesh(sweep(RIVER, start, s, [[inner, 0], [inner, 0.75], [outer, 0.75], [outer, 0]]), stone);
        parapet.castShadow = true;
        parapet.receiveShadow = true;
        city.scene.add(parapet);
        guard(city, RIVER, start, s, side * (HALF_RIVER + 0.4), 'Müftü Deresi bank');
      }
      start = null;
    }
  }

  for (const { road, s: middle, length } of BRIDGES) {
    const group = new THREE.Group();
    group.name = 'river-bridge';
    for (const side of [-1, 1]) {
      const edge = side * (road.width / 2 + road.walk - 0.2);
      const [from, to] = overWater(road, middle, length, edge);
      const beam = (y: number, height: number, thick: number, material: THREE.Material): void => {
        const [inner, outer] = [edge + thick / 2, edge - thick / 2];
        const mesh = new THREE.Mesh(sweep(road.path, from, to, [[inner, y], [inner, y + height], [outer, y + height], [outer, y], [inner, y]]), material);
        mesh.castShadow = true;
        group.add(mesh);
      };
      beam(-0.68, 0.7, 0.4, stone);
      beam(1, 0.1, 0.12, materials.rail);
      beam(0.56, 0.07, 0.07, materials.rail);
      const posts = Math.max(1, Math.round((to - from) / 2.4));
      for (let i = 0; i <= posts; i++) {
        const { x, z } = road.path.beside(from + ((to - from) * i) / posts, edge);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 0.1), materials.rail);
        post.position.set(x, 0.52, z);
        post.castShadow = true;
        group.add(post);
      }
      guard(city, road.path, from, to, edge, 'bridge railing');
    }
    city.scene.add(group);
  }
}

function buildCorniche(city: CityContext, ground: GroundPainter, materials: CityMaterials): void {
  const { promenade, lawn, runningTrack, bikePath } = CORNICHE_STRIPS;
  for (const [from, to] of cornicheRuns()) {
    ground.addRibbon('verge', materials.grass, COAST, from, to, -21, 34, 6);
    city.parks.push(...parkPieces(from, to));
    for (let s = from + 60; s < to - 20; s += 120) {
      const { x, z, dx, dz } = COAST.beside(s, -lawn.offset - 1);
      ground.add('sidewalk', materials.concrete, new THREE.PlaneGeometry(3.4, 30).rotateX(-Math.PI / 2).rotateY(Math.atan2(-dz, dx)).translate(x, 0, z));
    }
  }
  for (const [from, to] of cornicheRuns(0, true)) {
    ground.addRibbon('street', materials.sidewalk, COAST, from, to, -promenade.offset + 0.9, promenade.width + 1.8, 5);
    ground.addRibbon('street', materials.runningTrack, COAST, from, to, -runningTrack.offset, runningTrack.width);
    ground.addRibbon('street', materials.bikePath, COAST, from, to, -bikePath.offset, bikePath.width);
    for (const side of [-1, 1]) {
      ground.addRibbon('marking', materials.white, COAST, from, to, -bikePath.offset + side * (bikePath.width / 2 - 0.18), 0.14);
    }
    for (let s = from + 4; s < to - 4; s += 7) {
      const { x, z, dx, dz } = COAST.beside(s, -bikePath.offset);
      ground.add('marking', materials.white, new THREE.PlaneGeometry(2.6, 0.14).rotateX(-Math.PI / 2).rotateY(Math.atan2(-dz, dx)).translate(x, 0, z));
    }
  }

  // Low wall with a rail on top, open at the piers
  for (const [from, to] of shoreRuns()) {
    guard(city, COAST, from, to, -0.5, 'seawall');
    for (const [parkFrom, parkTo] of cornicheRuns()) {
      const a = Math.max(from, parkFrom);
      const b = Math.min(to, parkTo);
      for (let s = a; s < b - 1; s += 120) {
        const stop = Math.min(b, s + 120);
        const wall = new THREE.Mesh(sweep(COAST, s, stop, [[0, -1], [0, 0.85], [-0.8, 0.85], [-0.8, 0]]), materials.concrete);
        wall.name = 'seawall';
        wall.castShadow = true;
        wall.receiveShadow = true;
        const rail = new THREE.Mesh(sweep(COAST, s, stop, [[-0.3, 1.2], [-0.3, 1.32], [-0.48, 1.32], [-0.48, 1.2]]), materials.rail);
        city.scene.add(wall, rail);
      }
    }
  }
}

/** The lawn as short straight pieces, for the city map. */
function parkPieces(from: number, to: number): CityContext['parks'] {
  const pieces = Math.max(1, Math.round((to - from) / 40));
  const width = (to - from) / pieces;
  return Array.from({ length: pieces }, (_, i) => {
    const { x, z, dx, dz } = COAST.beside(from + width * (i + 0.5), -21);
    return { x, z, width: width + 2, depth: 36, rotY: Math.atan2(-dz, dx) };
  });
}

/** Rocks at the waterline, below the wall. */
function buildRocks(scene: THREE.Object3D): void {
  const spots = cornicheRuns(4).flatMap(([from, to]) => Array.from({ length: Math.floor((to - from) / 5) }, (_, i) => from + i * 5));
  const geometry = new THREE.DodecahedronGeometry(0.85, 0);
  const material = new THREE.MeshStandardMaterial({ color: 0x7d7a72, roughness: 0.98 });
  const matrix = new THREE.Matrix4();
  // In groups, so that only the ones nearby are drawn
  for (let first = 0; first < spots.length; first += 40) {
    const group = spots.slice(first, first + 40);
    const rocks = new THREE.InstancedMesh(geometry, material, group.length);
    group.forEach((s, k) => {
      const i = first + k;
      const { x, z } = COAST.beside(s, 1.3 + ((i * 53) % 10) / 9);
      const size = 0.75 + ((i * 37) % 10) / 14;
      matrix.compose(new THREE.Vector3(x, SEA_LEVEL, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 0.7, i * 0.4)), new THREE.Vector3(size, size * 0.8, size));
      rocks.setMatrixAt(k, matrix);
    });
    rocks.name = 'shore-rocks';
    rocks.computeBoundingSphere();
    scene.add(rocks);
  }
}

/** Boxes at the outer edge of the marina basin, where the piers end. */
function guardMarina(city: CityContext): void {
  const marina = landmarkPosition('marina');
  const [minX, , maxX, maxZ] = landmarks.marina.plot;
  for (const [x, z, w, d] of [[(minX + maxX) / 2, maxZ, maxX - minX, 1], [minX, maxZ / 2 - 27, 1, maxZ + 55], [maxX, maxZ / 2 - 27, 1, maxZ + 55]]) {
    const at = toWorld(marina, x, z);
    city.colliders.push({ minX: at.x - w / 2, maxX: at.x + w / 2, minZ: at.z - d / 2, maxZ: at.z + d / 2, rotY: marina.rotY, label: 'marina basin' });
  }
}

/** Sea, land, river and seafront. Returns what moves with the waves. */
export function buildCoast(city: CityContext, ground: GroundPainter, materials: CityMaterials): THREE.Texture {
  const seaTexture = createSeaTexture();
  const spanX = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + BEYOND * 2;
  const spanZ = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + BEYOND * 2;
  seaTexture.repeat.set(spanX / 90, spanZ / 90);
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(spanX, spanZ).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: seaTexture, roughness: 0.28, metalness: 0.12, envMapIntensity: 1.5, depthFunc: THREE.AlwaysDepth })
  );
  addRipples(sea.material);
  sea.name = 'sea';
  sea.position.set((WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) / 2, SEA_LEVEL, (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) / 2);
  sea.renderOrder = layerOrder('sea');

  const water = new THREE.Mesh(
    ribbon(RIVER, -BEYOND, Math.min(bankAt(1, 0).river, bankAt(-1, 0).river), 0, RIVER_WIDTH + 0.4),
    new THREE.MeshStandardMaterial({ color: 0x1b8aa8, emissive: 0x034766, emissiveIntensity: 0.3, roughness: 0.2, metalness: 0.06, depthFunc: THREE.AlwaysDepth })
  );
  addRipples(water.material);
  water.name = 'muftu-river-water';
  water.position.y = RIVER_LEVEL;
  water.renderOrder = layerOrder('river');

  const land = landGeometries();
  // Once all flat layers are painted, the depth of the ground is written in one go
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false, depthFunc: THREE.AlwaysDepth });
  const decks = BRIDGES.map(({ road, s, length }) => ribbon(road.path, s - length / 2, s + length / 2, 0, road.width + road.walk * 2));
  const mouth = FOOTBRIDGES.map(([from, to]) => ribbon(COAST, RIVER_GAP[0] - 2, RIVER_GAP[1] + 2, -(from + to) / 2, to - from));
  const landMaterial = flatMaterial(materials.land);
  for (const geometry of land) {
    const mesh = new THREE.Mesh(geometry, landMaterial);
    mesh.name = 'city-ground';
    mesh.renderOrder = layerOrder('land');
    mesh.receiveShadow = true;
    city.scene.add(mesh);
  }
  for (const geometry of [...land, ...decks, ...mouth]) {
    const mesh = new THREE.Mesh(geometry, depth);
    mesh.name = 'ground-depth';
    mesh.renderOrder = -1;
    city.scene.add(mesh);
  }
  city.scene.add(sea, water);

  const stone = new THREE.MeshStandardMaterial({ color: 0xc9b594, roughness: 0.92, side: THREE.DoubleSide });
  buildRiver(city, materials, stone);
  buildEstuary(city, ground, materials, water.material, stone, { sea: SEA_LEVEL, river: RIVER_LEVEL });
  buildCorniche(city, ground, materials);
  buildRocks(city.scene);
  guardMarina(city);
  return seaTexture;
}
