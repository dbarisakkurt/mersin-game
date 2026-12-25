import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import {
  addBall, addFrond, addLeafCard, addLimb, leafMaterial, PlantMesh, windTime, woodMaterial, type LeafKind,
} from './foliage';

export const TREE_SPECIES = [
  'palm', 'date-palm', 'oak', 'pine', 'stone-pine', 'cypress', 'lemon', 'orange', 'oleander',
] as const;
/**
 * `palm` is the tall fan palm (Washingtonia) of Mersin's seafront, `pine` the
 * Turkish red pine and `stone-pine` the umbrella pine; `oleander` is a shrub.
 */
export type TreeSpecies = (typeof TREE_SPECIES)[number];

/** Different shapes grown per species; turning and scaling hides the repeats. */
const VARIANTS = 2;
const UP = new THREE.Vector3(0, 1, 0);

interface Plant {
  wood: PlantMesh;
  leaves: PlantMesh;
  rand: () => number;
}

const vec = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const rgb = (hex: number): THREE.Color => new THREE.Color(hex);

/** Colour between two tones, picked at random. */
const mix = (a: number, b: number, t: number): THREE.Color => rgb(a).lerp(rgb(b), t);

interface Clump {
  center: THREE.Vector3;
  radius: THREE.Vector3;
}

interface LeafStyle {
  kind: LeafKind;
  /** Cards per clump and their half size in metres. */
  count: number;
  size: number;
  dark: number;
  light: number;
  core: number;
  /** 0 = cards face outwards, 1 = any direction. */
  tumble: number;
}

/** Leaf cards over an ellipsoid, darker underneath, around a shaded core. */
function addClump(plant: Plant, clump: Clump, heart: THREE.Vector3, style: LeafStyle): void {
  const { wood, leaves, rand } = plant;
  const { center, radius } = clump;
  addBall(wood, center, radius.clone().multiplyScalar(0.7), rgb(style.core));
  for (let i = 0; i < style.count; i++) {
    // Golden-angle spiral: an even spread without visible rows
    const y = 1 - ((i + 0.5) / style.count) * 1.85;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.39996 + rand() * 0.6;
    const out = vec(Math.cos(a) * ring, y, Math.sin(a) * ring);
    const p = out.clone().multiply(radius).multiplyScalar(0.8 + rand() * 0.18).add(center);
    const facing = out.clone()
      .add(vec(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(style.tumble * 2))
      .normalize();
    const right = vec(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(facing).normalize();
    const size = style.size * (0.8 + rand() * 0.45);
    const lightness = THREE.MathUtils.clamp(0.45 + y * 0.45 + (rand() - 0.5) * 0.35, 0, 1);
    addLeafCard(
      leaves, style.kind, p,
      right.clone().multiplyScalar(size), facing.clone().cross(right).multiplyScalar(size),
      heart, mix(style.dark, style.light, lightness)
    );
  }
}

/** Bent limb from `from` to `to`. */
function addBranch(plant: Plant, from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, bark: number): void {
  const middle = from.clone().lerp(to, 0.5);
  middle.y += from.distanceTo(to) * 0.08;
  addLimb(plant.wood, [from, middle, to], [r0, (r0 + r1) / 2, r1], () => rgb(bark), 5);
}

function growPalm(plant: Plant): void {
  const { wood, leaves, rand } = plant;
  const height = 9.6 + rand() * 1.6;
  const lean = (rand() - 0.5) * 0.9;
  const rings = 18;
  const points: THREE.Vector3[] = [];
  const radii: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    points.push(vec(lean * t * t, height * t, lean * 0.4 * t * t));
    // Swollen foot, slim shaft and slightly stepped leaf scars
    radii.push(0.21 + 0.2 * Math.exp(-t * 12) + (i % 2) * 0.012);
  }
  // Lime-washed foot, as on Mersin's street palms
  addLimb(wood, points, radii, (i) => (i < 3 ? rgb(0xe3ddcf) : mix(0x8a7762, 0x7d6a57, i % 2)), 9);
  const crown = points[rings].clone();
  // Skirt of dry leaves under the green crown
  for (let i = 0; i < 20; i++) {
    const at = crown.clone().setY(crown.y - 0.15 - rand() * 0.9);
    addFrond(leaves, 'fan', at, {
      yaw: i * 2.4 + rand(), lift: -0.75 - rand() * 0.4, droop: 0.35, length: 1.7, width: 1.25, fold: 0.1, segments: 2,
    }, mix(0x9b8054, 0x6d5636, rand()));
  }
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    addFrond(leaves, 'fan', crown.clone().setY(crown.y + t * 0.45), {
      yaw: i * 2.39996, lift: -0.35 + t * 1.65, droop: 0.95 - t * 0.55, length: 3.1 - t * 0.4, width: 2.3,
      fold: 0.13, segments: 3,
    }, mix(0x4b6f2c, 0x86a548, THREE.MathUtils.clamp(t * 0.8 + rand() * 0.3, 0, 1)));
  }
}

function growDatePalm(plant: Plant): void {
  const { wood, leaves, rand } = plant;
  const height = 5.2 + rand() * 0.9;
  const rings = 14;
  const points = Array.from({ length: rings + 1 }, (_, i) => vec(0, (height * i) / rings, 0));
  // Thick trunk with a diamond pattern of old leaf bases
  const radii = points.map((_, i) => 0.44 + (i % 2) * 0.05 + (i === 0 ? 0.12 : 0) + (i > rings - 2 ? 0.14 : 0));
  addLimb(wood, points, radii, (i) => mix(0x7a634d, 0x685340, i % 2), 9);
  const crown = points[rings];
  for (let i = 0; i < 40; i++) {
    const t = i / 39;
    addFrond(leaves, 'feather', crown.clone().setY(crown.y + t * 0.5), {
      yaw: i * 2.39996, lift: -0.1 + t * 1.4, droop: 1.35 - t * 0.35, length: 4 - t * 0.7, width: 1.35, fold: 0.2,
      segments: 4,
    }, mix(0x3f6430, 0x7f9d4d, THREE.MathUtils.clamp(t * 0.75 + rand() * 0.3, 0, 1)));
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    addBall(wood, vec(Math.cos(a) * 0.75, crown.y - 0.35, Math.sin(a) * 0.75), vec(0.13, 0.34, 0.13), rgb(0xb0762f));
  }
}

function growOak(plant: Plant): void {
  const { wood, rand } = plant;
  const bark = 0x5f4d3c;
  const fork = 2.2 + rand() * 0.3;
  addLimb(
    wood,
    [vec(0, 0, 0), vec(0.02, 0.35, 0), vec(0.08, 1.2, 0.05), vec(0, fork, 0), vec(-0.1, fork + 1.6, 0.1)],
    [0.55, 0.38, 0.3, 0.29, 0.14], (i) => mix(bark, 0x77634e, i * 0.2), 8
  );
  const heart = vec(0, fork + 1.7, 0);
  const style: LeafStyle = { kind: 'broad', count: 26, size: 0.78, dark: 0x2c4a22, light: 0x86a350, core: 0x2a3f1e, tumble: 0.55 };
  const clumps: Clump[] = [{ center: vec(0, fork + 3, 0), radius: vec(1.9, 1.45, 1.9) }];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.5;
    const reach = 1.75 + rand() * 0.45;
    clumps.push({
      center: vec(Math.cos(a) * reach, fork + 1.45 + rand() * 1.0, Math.sin(a) * reach),
      radius: vec(1.35 + rand() * 0.3, 1.0 + rand() * 0.25, 1.35 + rand() * 0.3),
    });
  }
  clumps.forEach((clump, i) => {
    if (i > 0) addBranch(plant, vec(0, fork - 0.2 + (i % 3) * 0.25, 0), clump.center, 0.15, 0.05, bark);
    addClump(plant, clump, heart, style);
  });
}

function growPine(plant: Plant): void {
  const { wood, rand } = plant;
  const bark = 0x7d5a43;
  const height = 9 + rand();
  const bend = (rand() - 0.5) * 0.8;
  const spine = (t: number): THREE.Vector3 => vec(Math.sin(t * 2.4) * bend, height * t, Math.sin(t * 1.7) * bend * 0.5);
  addLimb(
    wood, [0, 0.05, 0.25, 0.5, 0.75, 1].map(spine), [0.36, 0.26, 0.22, 0.17, 0.11, 0.04],
    (i) => mix(0x5c4536, bark, i / 5), 7
  );
  const style: LeafStyle = { kind: 'needle', count: 15, size: 0.72, dark: 0x27421f, light: 0x7d9a4c, core: 0x263a1c, tumble: 0.7 };
  // Whorls of flat, slightly drooping branches, shorter towards the top
  for (let whorl = 0; whorl < 6; whorl++) {
    const t = 0.3 + whorl * 0.12;
    const reach = 2.25 * (1 - whorl * 0.14);
    const arms = whorl < 4 ? 4 : 3;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2 + whorl * 0.9 + rand() * 0.5;
      const length = reach * (0.75 + rand() * 0.4);
      const from = spine(t);
      const center = from.clone().add(vec(Math.cos(a) * length, 0.15 + rand() * 0.35, Math.sin(a) * length));
      addBranch(plant, from, center, 0.075, 0.03, bark);
      addClump(plant, { center, radius: vec(1.05, 0.55, 1.05).multiplyScalar(1.1 - whorl * 0.07) }, from, style);
    }
  }
  addClump(plant, { center: spine(0.98), radius: vec(0.75, 1.0, 0.75) }, spine(0.8), style);
}

function growStonePine(plant: Plant): void {
  const { wood, rand } = plant;
  const bark = 0x86604a;
  const fork = 5.6 + rand() * 0.6;
  addLimb(
    wood, [vec(0, 0, 0), vec(0.05, 0.5, 0), vec(0.25, fork * 0.55, 0.1), vec(0.1, fork, 0)], [0.42, 0.3, 0.26, 0.24],
    (i) => mix(0x604836, bark, i / 3), 8
  );
  const heart = vec(0, fork - 1, 0);
  const style: LeafStyle = { kind: 'needle', count: 22, size: 0.82, dark: 0x2c4a22, light: 0x86a652, core: 0x293f1e, tumble: 0.55 };
  for (let i = 0; i < 10; i++) {
    const outer = i < 7;
    const a = (outer ? i / 7 : i / 3) * Math.PI * 2 + rand() * 0.4;
    const reach = outer ? 2.5 + rand() * 0.4 : 1.0;
    const center = vec(Math.cos(a) * reach, fork + (outer ? 1.35 : 2.0) + rand() * 0.25, Math.sin(a) * reach);
    addBranch(plant, vec(0.1, fork - 0.1, 0), center, 0.13, 0.05, bark);
    addClump(plant, { center, radius: vec(1.45, 0.72, 1.45) }, heart, style);
  }
}

function growCypress(plant: Plant): void {
  const { wood, rand } = plant;
  addLimb(wood, [vec(0, 0, 0), vec(0, 0.8, 0), vec(0, 5, 0)], [0.22, 0.16, 0.06], () => rgb(0x66503d), 6);
  const style: LeafStyle = { kind: 'needle', count: 20, size: 0.42, dark: 0x1f3a22, light: 0x55753f, core: 0x1e3320, tumble: 0.4 };
  const tiers = 9;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const girth = 0.82 * Math.pow(Math.sin(Math.PI * (0.2 + t * 0.72)), 0.8);
    const center = vec((rand() - 0.5) * 0.14, 0.95 + t * 5.6, (rand() - 0.5) * 0.14);
    addClump(plant, { center, radius: vec(girth, 0.75, girth) }, center.clone().setY(center.y - 0.3), style);
  }
}

function growCitrus(plant: Plant, fruit: number, stretch: number): void {
  const { wood, rand } = plant;
  const bark = 0x7a6048;
  addLimb(
    wood, [vec(0, 0, 0), vec(0, 0.12, 0), vec(0.02, 0.85, 0), vec(0, 1.35, 0.03)], [0.2, 0.13, 0.11, 0.1],
    (i) => (i < 2 ? rgb(0xe8e3d6) : rgb(bark)), 7
  );
  const heart = vec(0, 1.9, 0);
  const style: LeafStyle = { kind: 'broad', count: 30, size: 0.44, dark: 0x234a22, light: 0x6f9a3e, core: 0x213c1c, tumble: 0.5 };
  const clumps: Clump[] = [{ center: vec(0, 2.55, 0), radius: vec(1.0, 0.85, 1.0) }];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand() * 0.4;
    clumps.push({ center: vec(Math.cos(a) * 0.72, 1.95 + rand() * 0.3, Math.sin(a) * 0.72), radius: vec(0.78, 0.72, 0.78) });
  }
  clumps.forEach((clump, i) => {
    addBranch(plant, vec(0, 1.25, 0), clump.center, 0.07, 0.03, bark);
    addClump(plant, clump, heart, style);
    // Fruit hangs just outside the leaves
    for (let f = 0; f < (i === 0 ? 5 : 6); f++) {
      const a = f * 2.4 + i * 1.3;
      const y = 0.45 - f * 0.22;
      const ring = Math.sqrt(1 - y * y);
      const at = vec(Math.cos(a) * ring, y, Math.sin(a) * ring).multiply(clump.radius).multiplyScalar(1.04).add(clump.center);
      addBall(wood, at, vec(0.085, 0.085 * stretch, 0.085), rgb(fruit));
    }
  });
}

function growOleander(plant: Plant): void {
  const { leaves, rand } = plant;
  const style: LeafStyle = { kind: 'broad', count: 20, size: 0.36, dark: 0x2f5128, light: 0x7f9c50, core: 0x27401f, tumble: 0.6 };
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    const center = vec(Math.cos(a) * 0.5, 0.62 + (i % 2) * 0.22, Math.sin(a) * 0.5);
    addClump(plant, { center, radius: vec(0.62, 0.6, 0.62) }, vec(0, 0.2, 0), style);
    // Pink flower heads
    for (let f = 0; f < 6; f++) {
      const b = f * 1.05 + i;
      const p = center.clone().add(vec(Math.cos(b) * 0.5, 0.36 + rand() * 0.2, Math.sin(b) * 0.5));
      const right = vec(Math.cos(b * 2), 0.2, Math.sin(b * 2)).normalize();
      addLeafCard(
        leaves, 'broad', p, right.clone().multiplyScalar(0.15), right.clone().cross(UP).add(UP).normalize().multiplyScalar(0.15),
        center, mix(0xe05c93, 0xffb3cf, rand())
      );
    }
  }
}

const GROWERS: Record<TreeSpecies, (plant: Plant) => void> = {
  palm: growPalm,
  'date-palm': growDatePalm,
  oak: growOak,
  pine: growPine,
  'stone-pine': growStonePine,
  cypress: growCypress,
  lemon: (plant) => growCitrus(plant, 0xf6d92e, 1.35),
  orange: (plant) => growCitrus(plant, 0xf28518, 1),
  oleander: growOleander,
};

interface TreeShape {
  wood: THREE.BufferGeometry;
  leaves: THREE.BufferGeometry;
}
const shapes = new Map<string, TreeShape>();

function treeShape(species: TreeSpecies, variant: number): TreeShape {
  const key = `${species}-${variant}`;
  let shape = shapes.get(key);
  if (!shape) {
    let seed = 7919 * (TREE_SPECIES.indexOf(species) + 1) + 104729 * (variant + 1);
    const rand = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const plant: Plant = { wood: new PlantMesh(), leaves: new PlantMesh(), rand };
    GROWERS[species](plant);
    shape = { wood: plant.wood.build(), leaves: plant.leaves.build() };
    shapes.set(key, shape);
  }
  return shape;
}

export interface TreeOptions {
  /** Multiplies the natural height, which already varies a little by position. */
  scale?: number;
  colliders?: BoxCollider[];
  /** World position of the collider when the tree stands inside a moved group. */
  colliderAt?: { x: number; z: number };
}

/** Half width of the solid trunk; shrubs can be walked through. */
const TRUNK: Partial<Record<TreeSpecies, number>> = { palm: 0.4, 'date-palm': 0.5, oak: 0.42, 'stone-pine': 0.4 };

/**
 * A tree standing at (x, y, z). All trees of a species share their geometry;
 * `instanceTrees` turns the whole city's trees into a few draw calls.
 */
export function buildTree(species: TreeSpecies, x: number, y: number, z: number, options: TreeOptions = {}): THREE.Group {
  const { scale = 1, colliders, colliderAt = { x, z } } = options;
  const seed = Math.abs(Math.sin(colliderAt.x * 12.9898 + colliderAt.z * 78.233) * 43758.5453) % 1;
  const shape = treeShape(species, Math.floor(seed * VARIANTS));
  const group = new THREE.Group();
  group.name = `tree-${species}`;
  group.position.set(x, y, z);
  group.rotation.y = seed * 97;
  group.scale.setScalar(scale * (0.9 + ((seed * 7) % 1) * 0.22));
  for (const [geometry, material] of [[shape.wood, woodMaterial()], [shape.leaves, leafMaterial()]] as const) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = group.name;
    mesh.userData.instanced = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (colliders && species !== 'oleander') {
    const half = TRUNK[species] ?? 0.32;
    colliders.push({
      minX: colliderAt.x - half, maxX: colliderAt.x + half, minZ: colliderAt.z - half, maxZ: colliderAt.z + half,
      label: species.endsWith('palm') ? 'palm' : 'tree',
    });
  }
  return group;
}

/** Replace every tree under `scene` by instanced meshes, one set per map cell. */
export function instanceTrees(scene: THREE.Object3D, cellSize = 165): void {
  scene.updateMatrixWorld(true);
  const batches = new Map<string, THREE.Mesh[]>();
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.userData.instanced) return;
    const [x, , z] = object.matrixWorld.elements.slice(12, 15);
    const key = [object.geometry.uuid, (object.material as THREE.Material).uuid, Math.floor(x / cellSize), Math.floor(z / cellSize)].join('|');
    const batch = batches.get(key);
    if (batch) batch.push(object);
    else batches.set(key, [object]);
  });
  for (const meshes of batches.values()) {
    const [{ geometry, material, name, userData }] = meshes;
    const instances = new THREE.InstancedMesh(geometry, material, meshes.length);
    instances.name = name;
    instances.castShadow = !userData.noShadow;
    instances.receiveShadow = true;
    meshes.forEach((mesh, i) => {
      instances.setMatrixAt(i, mesh.matrixWorld);
      const group = mesh.parent;
      mesh.removeFromParent();
      if (group?.children.length === 0) group.removeFromParent();
    });
    instances.computeBoundingSphere();
    scene.add(instances);
  }
}

/** Sway every crown; `time` is in seconds. */
export function updateTrees(time: number): void {
  windTime.value = time;
}
