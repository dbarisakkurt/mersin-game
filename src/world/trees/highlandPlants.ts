/** Shapes of the wild plants of the highland: far simpler than the big trees, as there are tens of thousands of them. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { HighlandKind } from '../highland';
import { addBall, addLeafCard, addLimb, PlantMesh, windTime, type LeafKind } from './foliage';

export interface HighlandShape {
  /** Single blades, petals and stalks. */
  blades?: THREE.BufferGeometry;
  /** Bark, rock and the dark inside of a bush. */
  wood?: THREE.BufferGeometry;
  /** Cut-out leaf pictures. */
  leaves?: THREE.BufferGeometry;
}

interface Sketch {
  blades: PlantMesh;
  wood: PlantMesh;
  leaves: PlantMesh;
  rand: () => number;
}

const vec = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mix = (a: number, b: number, t: number): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), t);
/** Everything low takes its light from above, like the ground it stands on. */
const UP = vec(0, 1, 0);

function triangle(mesh: PlantMesh, corners: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3], colors: readonly [THREE.Color, THREE.Color, THREE.Color]): void {
  corners.forEach((corner, i) => mesh.vertex(corner, UP, 0, 0, colors[i]));
}

/** Blades that lean outwards from one root at (x, z). */
function addTuft({ blades, rand }: Sketch, count: number, height: number, spread: number, foot: number, tip: number, x = 0, z = 0): void {
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + rand();
    const h = height * (0.55 + rand() * 0.45);
    const out = spread * (0.35 + rand() * 0.65);
    const root = vec(x + Math.cos(a) * spread * 0.25 * rand(), 0, z + Math.sin(a) * spread * 0.25 * rand());
    const side = vec(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.026 + rand() * 0.02);
    const top = root.clone().add(vec(Math.cos(a) * out, h, Math.sin(a) * out));
    triangle(blades, [root.clone().sub(side), root.clone().add(side), top], [new THREE.Color(foot), new THREE.Color(foot), mix(foot, tip, 0.6 + rand() * 0.4)]);
  }
}

/** Stalks with a small flat flower on each. */
function addFlowers(sketch: Sketch, count: number, height: number, spread: number, petal: number, heart: number, size: number): void {
  const { blades, rand } = sketch;
  const stalk = new THREE.Color(0x5c7a3a);
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + rand();
    const reach = spread * Math.sqrt(rand());
    const top = vec(Math.cos(a) * reach, height * (0.65 + rand() * 0.35), Math.sin(a) * reach);
    const foot = vec(top.x * 0.7, 0, top.z * 0.7);
    triangle(blades, [foot.clone().setX(foot.x - 0.008), foot.clone().setX(foot.x + 0.008), top], [stalk, stalk, stalk]);
    const color = mix(petal, 0xffffff, rand() * 0.12);
    const tilt = (rand() - 0.5) * 0.6;
    const corner = (k: number, r: number, lift: number): THREE.Vector3 =>
      top.clone().add(vec(Math.cos(k) * r, lift + Math.cos(k) * r * tilt, Math.sin(k) * r));
    for (let k = 0; k < 3; k++) triangle(blades, [corner(k * 2.094, size, 0), corner(k * 2.094 + 1.047, size, 0), corner(k * 2.094 + 3.6, size, 0)], [color, color, color]);
    const middle = new THREE.Color(heart);
    triangle(blades, [0, 2.094, 4.189].map((k) => corner(k, size * 0.42, 0.006)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3], [middle, middle, middle]);
  }
}

interface Bush {
  kind: LeafKind;
  count: number;
  size: number;
  dark: number;
  light: number;
  core: number;
}
/** Leaf pictures over a dark ball. */
function addBush({ wood, leaves, rand }: Sketch, center: THREE.Vector3, radius: THREE.Vector3, { kind, count, size, dark, light, core }: Bush): void {
  addBall(wood, center, radius.clone().multiplyScalar(0.72), new THREE.Color(core));
  const heart = center.clone().setY(center.y - radius.y * 0.5);
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 1.7;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.39996 + rand() * 0.6;
    const out = vec(Math.cos(a) * ring, y, Math.sin(a) * ring);
    const facing = out.clone().add(vec(rand() - 0.5, rand() - 0.5, rand() - 0.5)).normalize();
    const right = vec(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(facing).normalize();
    const half = size * (0.8 + rand() * 0.4);
    addLeafCard(leaves, kind, out.multiply(radius).multiplyScalar(0.85).add(center), right.clone().multiplyScalar(half), facing.clone().cross(right).multiplyScalar(half), heart, mix(dark, light, THREE.MathUtils.clamp(0.45 + y * 0.4 + (rand() - 0.5) * 0.4, 0, 1)));
  }
}

function addTrunk({ wood }: Sketch, height: number, radius: number, bark: number): void {
  addLimb(wood, [vec(0, -0.15, 0), vec(0.03, height * 0.5, 0.02), vec(0, height, 0)], [radius, radius * 0.75, radius * 0.45], () => new THREE.Color(bark), 5);
}

const JUNIPER: Bush = { kind: 'needle', count: 13, size: 0.42, dark: 0x2b4a35, light: 0x6f9070, core: 0x24382a };
const OAK: Bush = { kind: 'broad', count: 13, size: 0.42, dark: 0x2f4d20, light: 0x7f9c45, core: 0x2a3f1b };

const GROWERS: Record<HighlandKind, (sketch: Sketch) => void> = {
  // Several roots close together, so that the meadow looks grown over and not dotted
  grass: (sketch) => {
    for (const [x, z, height] of [[0, 0, 0.52], [0.55, 0.25, 0.36], [-0.4, 0.45, 0.42], [-0.15, -0.6, 0.32]]) addTuft(sketch, 7, height, 0.4, 0x3a5c22, 0xa3bf5c, x, z);
  },
  dryGrass: (sketch) => {
    for (const [x, z, height] of [[0, 0, 0.78], [0.5, -0.3, 0.55], [-0.45, 0.3, 0.6]]) addTuft(sketch, 7, height, 0.34, 0x6b6b34, 0xe2cf8a, x, z);
  },
  daisy: (sketch) => {
    addTuft(sketch, 7, 0.24, 0.3, 0x3d6124, 0x7fa045);
    addFlowers(sketch, 7, 0.36, 0.42, 0xf6f4ea, 0xf0b91f, 0.05);
  },
  poppy: (sketch) => {
    addTuft(sketch, 7, 0.28, 0.28, 0x3d6124, 0x7fa045);
    addFlowers(sketch, 6, 0.46, 0.42, 0xd8301c, 0x1f1712, 0.062);
  },
  mullein: (sketch) => {
    // Rosette of pale leaves with one tall yellow candle
    addTuft(sketch, 10, 0.26, 0.4, 0x6d8458, 0xa9b98a);
    addLimb(sketch.wood, [vec(0, 0, 0), vec(0.02, 0.6, 0), vec(0.04, 0.75, 0), vec(0.05, 1.35, 0)], [0.018, 0.016, 0.045, 0.012], (i) => new THREE.Color(i < 2 ? 0x7d8f5a : 0xe2c23a), 5);
  },
  fern: ({ leaves, rand }) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rand() * 0.4;
      const out = vec(Math.cos(a), 0, Math.sin(a));
      const up = out.clone().multiplyScalar(0.3).setY(0.17 + rand() * 0.08);
      addLeafCard(leaves, 'feather', up.clone(), vec(-out.z, 0, out.x).multiplyScalar(0.19), up, vec(0, -0.6, 0), mix(0x3b6a28, 0x86ab4a, rand()));
    }
  },
  thyme: (sketch) => {
    addBush(sketch, vec(0, 0.08, 0), vec(0.42, 0.2, 0.42), { kind: 'broad', count: 7, size: 0.22, dark: 0x4c6238, light: 0x8c9a63, core: 0x3f5230 });
    addFlowers(sketch, 7, 0.3, 0.4, 0xa77bc4, 0xc9a3dd, 0.045);
  },
  juniper: (sketch) => {
    addBush(sketch, vec(0, 0.45, 0), vec(0.8, 0.55, 0.75), JUNIPER);
    addBush(sketch, vec(0.35, 0.75, 0.15), vec(0.45, 0.55, 0.45), { ...JUNIPER, count: 9 });
  },
  kermesOak: (sketch) => {
    addBush(sketch, vec(-0.25, 0.45, 0), vec(0.75, 0.6, 0.7), OAK);
    addBush(sketch, vec(0.5, 0.35, 0.25), vec(0.6, 0.45, 0.6), { ...OAK, count: 10 });
  },
  broom: (sketch) => {
    addTuft(sketch, 26, 1.15, 0.6, 0x3f6a2c, 0x7da044);
    addFlowers(sketch, 20, 1.1, 0.62, 0xf3cf2a, 0xe2a913, 0.06);
  },
  rock: ({ wood, rand }) => {
    for (const [x, z, size] of [[0, 0, 0.62], [0.62, 0.3, 0.34], [-0.45, 0.5, 0.22]] as const) {
      addBall(wood, vec(x, size * 0.25, z), vec(size * (0.9 + rand() * 0.4), size * 0.7, size), mix(0x9c9688, 0xc4bdab, rand()));
    }
  },
  youngPine: (sketch) => {
    addTrunk(sketch, 2.1, 0.07, 0x6b4f3b);
    const needles: Bush = { kind: 'needle', count: 9, size: 0.46, dark: 0x27461f, light: 0x7d9d4a, core: 0x25391b };
    [[0.65, 0.85], [1.25, 0.64], [1.8, 0.42], [2.25, 0.22]].forEach(([y, reach]) => addBush(sketch, vec(0, y, 0), vec(reach, 0.38, reach), { ...needles, size: 0.26 + reach * 0.27 }));
  },
  youngOak: (sketch) => {
    addTrunk(sketch, 1.5, 0.08, 0x5f4d3c);
    addBush(sketch, vec(0, 1.95, 0), vec(0.85, 0.75, 0.85), { ...OAK, count: 16, size: 0.5 });
    addBush(sketch, vec(0.5, 1.55, 0.2), vec(0.55, 0.45, 0.55), OAK);
  },
  wildPear: (sketch) => {
    addTrunk(sketch, 1.6, 0.09, 0x6d5a48);
    const crown: Bush = { kind: 'broad', count: 14, size: 0.42, dark: 0x4a6a2c, light: 0xa3b85e, core: 0x3a5222 };
    addBush(sketch, vec(-0.2, 2.1, 0), vec(0.7, 0.8, 0.7), crown);
    addBush(sketch, vec(0.45, 1.75, 0.1), vec(0.5, 0.5, 0.5), { ...crown, count: 9 });
    for (let i = 0; i < 4; i++) addBall(sketch.wood, vec(Math.cos(i * 2.4) * 0.72, 1.6 + (i % 3) * 0.25, Math.sin(i * 2.4) * 0.68), vec(0.05, 0.065, 0.05), new THREE.Color(0xd9b43c));
  },
};

/** All plants of one kind share this shape; turning and scaling hides it. */
export function growHighlandPlant(kind: HighlandKind): HighlandShape {
  let seed = 6151 + [...kind].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 100_000;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const sketch: Sketch = { blades: new PlantMesh(), wood: new PlantMesh(), leaves: new PlantMesh(), rand };
  GROWERS[kind](sketch);
  const filled = (mesh: PlantMesh): THREE.BufferGeometry | undefined => {
    const geometry = mesh.build();
    return geometry.getAttribute('position').count > 0 ? geometry : undefined;
  };
  const [blades, wood, leaves] = [filled(sketch.blades), filled(sketch.wood), filled(sketch.leaves)];
  // Stalks and stems can be drawn along with the blades
  return blades && wood ? { blades: mergeGeometries([blades, wood]), leaves } : { blades, wood, leaves };
}

let bladeMat: THREE.MeshStandardMaterial | undefined;
/** Blades seen from both sides, that bend in the wind. */
export function bladeMaterial(): THREE.MeshStandardMaterial {
  if (bladeMat) return bladeMat;
  bladeMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 });
  bladeMat.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float windTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float bladeWind = sin(windTime * 1.9 + instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.22);
          transformed.x += bladeWind * 0.09 * position.y * position.y;
          transformed.z += bladeWind * 0.05 * position.y * position.y;
        #endif`);
    // Both sides are lit from above; otherwise the back of every blade would be black
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
  };
  return bladeMat;
}
