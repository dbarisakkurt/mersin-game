/** Upright döner machine: meat that turns on its spit in front of glowing burners. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addSteam } from '../steam';
import { partBox, partCylinder } from './common';

const MEAT = { height: 0.98, top: 0.31, bottom: 0.17 } as const;
/** Height of the lower end of the meat above the counter. */
const LIFT = 0.17;

const spinTime = { value: 0 };
export function updateDonerSpits(time: number): void {
  spinTime.value = time;
}

let material: THREE.MeshStandardMaterial | undefined;
/** Turns whatever it is on around its own upright axis, so the mesh itself can stay frozen. */
function spinningMaterial(): THREE.MeshStandardMaterial {
  if (material) return material;
  material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, flatShading: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSpin = spinTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSpin;\nvec3 spun(vec3 p) { float a = uSpin * 0.9; return vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a)); }')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = spun(objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = spun(transformed);');
    // Light of the burners, so that the meat does not turn black in the shade
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vec3(0.5, 0.36, 0.28);');
  };
  return material;
}

const noise = (n: number): number => {
  const v = Math.sin(n * 91.7 + 13.1) * 24634.6345;
  return v - Math.floor(v);
};

function tinted(geometry: THREE.BufferGeometry, tint: (i: number, y: number) => THREE.Color): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) tint(i, position.getY(i)).toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

let meatGeometry: THREE.BufferGeometry | undefined;
/** Sliced layers with crisp brown edges and paler cuts, a tomato and a pepper on top. */
function getMeat(): THREE.BufferGeometry {
  if (meatGeometry) return meatGeometry;
  const [around, layers] = [16, 22];
  const stack = new THREE.CylinderGeometry(MEAT.top, MEAT.bottom, MEAT.height, around, layers);
  const position = stack.getAttribute('position');
  const at = (i: number): { slice: number; side: number } => ({
    slice: Math.round((position.getY(i) / MEAT.height + 0.5) * layers),
    // The seam of the cylinder has to meet
    side: Math.round(((Math.atan2(position.getZ(i), position.getX(i)) / (Math.PI * 2) + 1) % 1) * around) % around,
  });
  const spots = Array.from({ length: position.count }, (_, i) => at(i));
  spots.forEach(({ slice, side }, i) => {
    const bulge = 1 + (slice % 2 ? 0.045 : -0.045) + (noise(slice * 31 + side) - 0.5) * 0.1 + Math.sin(side * 0.63 + slice * 0.2) * 0.05;
    position.setX(i, position.getX(i) * bulge);
    position.setZ(i, position.getZ(i) * bulge);
  });
  const [crisp, brown, pale] = [new THREE.Color(0x5a2810), new THREE.Color(0x96501f), new THREE.Color(0xc98a55)];
  const color = new THREE.Color();
  tinted(stack, (i) => {
    const { slice, side } = spots[i];
    // One side has just been cut
    const cut = side < around * 0.3 ? 0.55 : 0.08;
    return color.copy(crisp).lerp(brown, noise(slice * 17 + side * 3)).lerp(pale, noise(slice * 7 + side * 5) * cut + (slice % 2 ? 0.12 : 0));
  });
  const top = MEAT.height / 2;
  const plain = (hex: number) => (): THREE.Color => color.set(hex);
  const parts = [
    stack,
    tinted(new THREE.CylinderGeometry(0.016, 0.016, MEAT.height + 0.42, 6), plain(0xdfe4e7)),
    tinted(new THREE.SphereGeometry(0.085, 10, 7).translate(0, top + 0.06, 0), plain(0xd1301f)),
    tinted(new THREE.ConeGeometry(0.035, 0.2, 7).rotateZ(1.35).translate(0.1, top + 0.03, 0.05), plain(0x4f8f32)),
  ].map((part) => part.toNonIndexed());
  meatGeometry = mergeGeometries(parts, false);
  meatGeometry.computeBoundingSphere();
  return meatGeometry;
}

const steel = new THREE.MeshStandardMaterial({ color: 0xc3c9cd });
const dark = new THREE.MeshStandardMaterial({ color: 0x2b3034 });
const ember = new THREE.MeshStandardMaterial({ color: 0xff5a1e });
const slices = new THREE.MeshStandardMaterial({ color: 0x8f4a25 });

/** The fixed parts go into `goods`, to be merged; the meat turns by itself and goes into `parent`. */
export function addDonerMachine(parent: THREE.Object3D, goods: THREE.Object3D, x: number, y: number, z: number): void {
  partCylinder(goods, 0.4, 0.4, 0.05, steel, x, y + 0.03, z, 20);
  partCylinder(goods, 0.32, 0.36, 0.05, dark, x, y + 0.075, z, 20);
  // Housing with a hood, and three rows of burners behind the meat
  partBox(goods, 0.78, 1.36, 0.1, steel, x, y + 0.68, z - 0.46);
  partBox(goods, 0.78, 0.08, 0.62, steel, x, y + 1.4, z - 0.2);
  for (const side of [-1, 1]) partBox(goods, 0.05, 1.36, 0.26, steel, x + side * 0.4, y + 0.68, z - 0.36);
  partBox(goods, 0.66, 1.06, 0.02, dark, x, y + 0.72, z - 0.4, false);
  for (const column of [-0.2, 0, 0.2]) for (let row = 0; row < 4; row++) partBox(goods, 0.16, 0.2, 0.02, ember, x + column, y + 0.34 + row * 0.25, z - 0.385, false);
  // Slices that have fallen on the tray, and the long knife
  for (let i = 0; i < 12; i++) partBox(goods, 0.1, 0.014, 0.045, slices, x - 0.2 + (i % 5) * 0.1, y + 0.062 + (i % 3) * 0.008, z + 0.3 + (i % 2) * 0.05, false).rotation.y = i;
  partBox(goods, 0.44, 0.012, 0.045, steel, x + 0.72, y + 0.02, z + 0.12, false).rotation.y = 0.35;
  partBox(goods, 0.13, 0.03, 0.04, dark, x + 0.99, y + 0.025, z + 0.02, false).rotation.y = 0.35;

  const meat = new THREE.Mesh(getMeat(), spinningMaterial());
  meat.name = 'doner-spit';
  meat.position.set(x, y + LIFT + MEAT.height / 2, z);
  // All spits of a neighbourhood are drawn together
  Object.assign(meat.userData, { instanced: true, noShadow: true });
  parent.add(meat);
  addSteam(parent, x, y + 1.35, z, 0.4, 0.4);
}
