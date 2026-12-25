import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addFlagpole, createTextTexture, partBox, partCylinder, partPanel } from '../items/common';
import { createLimestoneMaterial } from '../textures';
import { buildTree } from '../trees';
import { ball, block, loft } from '../loft';
import { addWall, placeLandmark, type LandmarkPlacement } from './parts';

/** Real height of the bronze, and of the figure as modelled below. */
const STATUE_HEIGHT = 3.3;
const FIGURE_HEIGHT = 1.84;
/** The detailed figure is only a few pixels high beyond this. */
const STATUE_VIEW_DISTANCE = 800;

/**
 * Atatürk in field uniform, in human metres, facing +Z: peaked cap, tunic with a
 * belt, breeches and tall boots. The left foot is a step ahead, the right arm
 * hangs down and the left hand holds binoculars at the chest.
 */
function figureGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [side, z] of [[-1, -0.03], [1, 0.07]] as const) {
    const x = side * 0.115;
    // Boots with a stiff shaft, heel and rounded toe
    parts.push(loft([[x, 0.05, z, 0.05, 0.06], [x, 0.14, z, 0.05, 0.055], [x, 0.3, z - 0.01, 0.066, 0.07], [x, 0.46, z, 0.07, 0.073], [x, 0.5, z, 0.076, 0.079]]));
    parts.push(loft([[x, 0.045, z - 0.07, 0.042, 0.04], [x * 1.05, 0.05, z + 0.05, 0.05, 0.045], [x * 1.12, 0.035, z + 0.15, 0.045, 0.033], [x * 1.14, 0.03, z + 0.2, 0.02, 0.02]]));
    parts.push(block(0.08, 0.03, 0.08, x, 0.015, z - 0.07));
    // Breeches, wide at the thigh and tight at the knee
    parts.push(loft([
      [x, 0.47, z, 0.068, 0.07], [x * 1.05, 0.55, z + 0.01, 0.08, 0.085], [x * 1.2, 0.68, z * 0.8, 0.1, 0.094],
      [x * 1.12, 0.8, z * 0.5, 0.108, 0.105], [x * 0.95, 0.94, 0, 0.105, 0.112],
    ]));
  }
  // Tunic: flared skirt, belted waist, chest and sloping shoulders
  parts.push(loft([
    [0, 0.83, 0.005, 0.232, 0.162], [0, 0.86, 0.005, 0.23, 0.16], [0, 0.98, 0, 0.205, 0.145], [0, 1.08, 0, 0.18, 0.128], [0, 1.18, 0.005, 0.195, 0.135],
    [0, 1.32, 0.012, 0.222, 0.148], [0, 1.42, 0.005, 0.222, 0.135], [0, 1.48, -0.005, 0.17, 0.105], [0, 1.525, -0.01, 0.075, 0.075],
  ], 28));
  parts.push(loft([[0, 1.055, 0, 0.19, 0.138], [0, 1.115, 0, 0.19, 0.138]], 28));
  parts.push(block(0.055, 0.06, 0.02, 0, 1.085, 0.137));
  // Front seam, buttons, collar, shoulder boards and four pockets with flaps
  parts.push(block(0.012, 0.42, 0.012, 0.012, 1.28, 0.152, -0.02));
  for (const y of [1.17, 1.25, 1.33, 1.41]) parts.push(ball(-0.012, y, 0.158, 0.011));
  for (const side of [-1, 1]) {
    parts.push(block(0.075, 0.05, 0.02, side * 0.045, 1.505, 0.075, -0.35, side * 0.4));
    parts.push(block(0.12, 0.018, 0.065, side * 0.155, 1.475, -0.005, 0, side * -0.32));
    parts.push(block(0.09, 0.1, 0.018, side * 0.105, 1.3, 0.146), block(0.1, 0.03, 0.026, side * 0.105, 1.355, 0.146));
    parts.push(block(0.11, 0.13, 0.018, side * 0.12, 0.945, 0.137, -0.06), block(0.12, 0.034, 0.026, side * 0.12, 1.012, 0.128, -0.06));
  }

  // Right arm hanging, slightly away from the body, with gloves in the fist
  for (const side of [-1, 1]) parts.push(ball(side * 0.212, 1.412, 0, 0.078, 0.074, 0.078));
  parts.push(loft([[-0.215, 1.43, 0, 0.066, 0.068], [-0.25, 1.36, 0, 0.07, 0.072], [-0.285, 1.22, -0.005, 0.064, 0.066], [-0.3, 1.08, 0.015, 0.056, 0.058], [-0.297, 0.9, 0.05, 0.05, 0.052], [-0.295, 0.86, 0.056, 0.052, 0.054]]));
  parts.push(loft([[-0.295, 0.87, 0.055, 0.032, 0.036], [-0.292, 0.8, 0.066, 0.04, 0.048], [-0.285, 0.745, 0.074, 0.032, 0.042], [-0.28, 0.72, 0.076, 0.015, 0.02]]));
  parts.push(block(0.05, 0.13, 0.03, -0.27, 0.73, 0.1, 0.25));
  // Left arm bent, forearm across the chest
  parts.push(loft([[0.215, 1.43, 0, 0.066, 0.068], [0.252, 1.36, 0, 0.07, 0.072], [0.292, 1.24, 0.005, 0.062, 0.064], [0.305, 1.175, 0.02, 0.06, 0.062], [0.29, 1.155, 0.065, 0.058, 0.06], [0.235, 1.195, 0.14, 0.054, 0.056], [0.155, 1.265, 0.198, 0.047, 0.049], [0.122, 1.293, 0.212, 0.05, 0.052]]));
  parts.push(ball(0.085, 1.325, 0.222, 0.044, 0.05, 0.034));
  for (let finger = 0; finger < 4; finger++) {
    parts.push(loft([[0.095, 1.36 - finger * 0.02, 0.225, 0.011, 0.011], [0.05, 1.37 - finger * 0.022, 0.25, 0.011, 0.011], [0.018, 1.362 - finger * 0.022, 0.24, 0.009, 0.009]], 8));
  }
  // Binoculars
  for (const x of [0.005, 0.07]) parts.push(loft([[x, 1.28, 0.215, 0.03, 0.03], [x, 1.35, 0.215, 0.028, 0.028], [x, 1.37, 0.215, 0.018, 0.018], [x, 1.41, 0.215, 0.02, 0.02]], 12));
  parts.push(block(0.05, 0.035, 0.02, 0.037, 1.345, 0.215));

  // Neck, head and face
  parts.push(loft([[0, 1.49, -0.005, 0.062, 0.065], [0, 1.545, 0, 0.056, 0.06], [0, 1.59, 0.004, 0.056, 0.062]]));
  parts.push(loft([
    [0, 1.545, 0.045, 0.026, 0.028], [0, 1.56, 0.035, 0.046, 0.055], [0, 1.6, 0.018, 0.064, 0.08], [0, 1.65, 0.008, 0.073, 0.092], [0, 1.7, 0.004, 0.076, 0.096], [0, 1.75, 0, 0.07, 0.088],
  ], 22));
  parts.push(loft([[0, 1.69, 0.092, 0.009, 0.01], [0, 1.65, 0.108, 0.013, 0.015], [0, 1.635, 0.1, 0.015, 0.012]], 10));
  parts.push(block(0.045, 0.008, 0.012, 0, 1.607, 0.094), block(0.036, 0.009, 0.012, 0, 1.595, 0.091), ball(0, 1.565, 0.085, 0.018, 0.013, 0.012));
  for (const side of [-1, 1]) {
    parts.push(block(0.036, 0.009, 0.016, side * 0.031, 1.692, 0.091, 0, side * 0.12), ball(side * 0.03, 1.675, 0.086, 0.013, 0.007, 0.008));
    parts.push(ball(side * 0.045, 1.635, 0.07, 0.022, 0.018, 0.018), ball(side * 0.077, 1.658, 0.004, 0.009, 0.026, 0.017));
  }
  // Peaked cap: band, wide crown, visor and badge
  parts.push(loft([[0, 1.715, 0.004, 0.083, 0.102], [0, 1.765, 0.004, 0.084, 0.103]], 24));
  parts.push(loft([[0, 1.76, 0.004, 0.086, 0.106], [0, 1.795, 0.012, 0.122, 0.142], [0, 1.815, 0.012, 0.12, 0.14], [0, 1.835, 0.008, 0.08, 0.098], [0, FIGURE_HEIGHT, 0.006, 0.02, 0.03]], 24));
  parts.push(new THREE.CylinderGeometry(0.088, 0.1, 0.01, 20, 1, false, -Math.PI * 0.42, Math.PI * 0.84).scale(1, 1, 1.35).rotateX(0.3).translate(0, 1.722, 0.03));
  parts.push(ball(0, 1.785, 0.14, 0.018, 0.022, 0.01));

  const merged = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)), false);
  parts.forEach((part) => part.dispose());
  return merged;
}

/**
 * Atatürk Anıtı on Cumhuriyet Meydanı (Kenan Yontunç, 1944), facing the sea:
 * gilded bronze on a black granite block, in front of travertine terraces with
 * shrubs, palms and a flagpole.
 */
export function buildAtaturkMonument(placement: LandmarkPlacement): THREE.Group {
  const { group, solid } = placeLandmark('ataturk-monument', placement);
  const bronze = new THREE.MeshStandardMaterial({ color: 0xa98d54, roughness: 0.42, metalness: 0.5, emissive: 0x2a1f0c, emissiveIntensity: 0.3 });
  const granite = new THREE.MeshStandardMaterial({ color: 0x1d1c1e, roughness: 0.28, metalness: 0.1 });
  const travertine = createLimestoneMaterial('#d8ccb2', 1, 1);
  const joint = new THREE.MeshStandardMaterial({ color: 0x6f6657, roughness: 0.95 });
  const coping = new THREE.MeshStandardMaterial({ color: 0x4b4540, roughness: 0.7 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 1 });
  const paving = createLimestoneMaterial('#cfc6b4', 4, 3);

  // Paved forecourt with two broad steps towards the sea
  partBox(group, 27, 0.16, 7, paving, 0, 0.08, 9.6, false);
  partBox(group, 26, 0.32, 4.4, paving, 0, 0.16, 6.8, false);

  // Travertine terraces: each course of slabs with open joints
  const terrace = (width: number, height: number, front: number, depth: number, slab: number): void => {
    addWall(group, width, height, depth, travertine, 0, 0, front - depth / 2);
    partBox(group, width + 0.3, 0.14, depth + 0.3, coping, 0, height + 0.07, front - depth / 2);
    for (let x = -width / 2 + slab; x < width / 2 - 0.1; x += slab) partBox(group, 0.03, height, 0.03, joint, x, height / 2, front, false);
    for (let y = slab; y < height - 0.1; y += slab) partBox(group, width, 0.03, 0.03, joint, 0, y, front, false);
  };
  terrace(26, 0.95, 5, 0.6, 1.1);
  terrace(25, 1.75, 2.1, 9.5, 0.9);
  partBox(group, 26, 0.6, 2.4, soil, 0, 0.3, 3.3, false);
  partBox(group, 24.2, 0.1, 8.6, soil, 0, 1.92, -2.6, false);

  // Pedestal: one polished black block with the years of his life
  const pedestalTop = 2.95;
  partBox(group, 2.1, 0.5, 2.1, granite, 0, 0.75, 3.3);
  partBox(group, 1.7, pedestalTop - 0.18, 1.6, granite, 0, (pedestalTop - 0.18) / 2, 3.3);
  partBox(group, 1.5, 0.18, 1.45, bronze, 0, pedestalTop - 0.09, 3.3);
  const plaque = new THREE.MeshStandardMaterial({ map: createTextTexture([{ text: '1881-1938', size: 92, color: '#e9dcb4' }], '#1d1c1e'), roughness: 0.35 });
  partPanel(group, 1.4, 0.7, plaque, 0, 2.25, 4.11);
  const inscription = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: 'ATATÜRK', size: 100, color: '#e2c476' }], '#1d1c1e'), roughness: 0.35,
  });
  partPanel(group, 1.4, 0.7, inscription, 0, 1.45, 4.11);

  const statue = new THREE.Mesh(figureGeometry(), bronze);
  statue.name = 'ataturk-statue';
  statue.scale.setScalar(STATUE_HEIGHT / FIGURE_HEIGHT);
  statue.position.set(0, pedestalTop, 3.25);
  statue.castShadow = true;
  statue.receiveShadow = true;
  statue.geometry.computeBoundingSphere();
  statue.userData.viewDistance = STATUE_VIEW_DISTANCE;
  group.add(statue);

  // Two flower arrangements on each side, clear of the pedestal
  const leaf = new THREE.MeshStandardMaterial({ color: 0x2f5a2c, roughness: 0.9 });
  const carnations = [0xc0202a, 0xf4efe6].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  const blooms: THREE.BufferGeometry[][] = [[], []];
  for (const x of [-4.3, -2.7, 2.7, 4.3]) {
    partCylinder(group, 0.36, 0.26, 0.42, coping, x, 0.53, 5.75, 14);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1).scale(1, 0.75, 1), leaf);
    leaves.position.set(x, 0.88, 5.75);
    leaves.castShadow = true;
    group.add(leaves);
    for (let i = 0; i < 26; i++) {
      // Evenly over the dome of leaves
      const up = 1 - (i + 0.5) / 28;
      const around = i * 2.4;
      const out = Math.sqrt(1 - up * up) * 0.44;
      blooms[i % 3 === 0 ? 1 : 0].push(new THREE.OctahedronGeometry(0.085).translate(x + Math.cos(around) * out, 0.88 + up * 0.36, 5.75 + Math.sin(around) * out));
    }
  }
  blooms.forEach((parts, i) => group.add(new THREE.Mesh(mergeGeometries(parts, false), carnations[i])));

  // Shrubs on both terraces, palms and the flag behind
  const plant = (species: 'palm' | 'oleander', x: number, y: number, z: number, scale?: number): void => {
    group.add(buildTree(species, x, y, z, { scale }));
  };
  for (let x = -11.2; x <= 11.2; x += 1.6) {
    if (Math.abs(x) > 1.6) plant('oleander', x, 0.6, 3.3, 0.62);
    plant('oleander', x, 1.95, 0.4 - (Math.abs(x) % 3.2) * 0.5, 0.95);
    if (Math.abs(x) > 2) plant('oleander', x + 0.7, 1.95, -2.4, 1.1);
  }
  for (const x of [-9.5, -4, 4, 9.5]) plant('palm', x, 1.95, -5);
  const pole = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.35, metalness: 0.8 });
  addFlagpole(group, 0, -4.2, 14, pole);

  solid(0, 0.9, 26, 9.2, 'Atatürk Anıtı', '#b8a888');
  return group;
}
