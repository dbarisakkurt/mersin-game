/** Kurtuluş Anıtı: three stone figures above a rock, on the lawn beside the roundabout to the harbour. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CityContext } from '../build/place';
import { ball, block, loft } from '../loft';
import { buildTree } from '../trees';
import { addBoxCollider, partBox, partPanel, createTextTexture } from './common';

/** One figure in human metres, facing +Z: trousers or a skirt, a coat with a sash, folded arms and some headgear. */
function figure(kind: 'kalpak' | 'bare' | 'scarf'): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  if (kind === 'scarf') parts.push(loft([[0, 0, 0, 0.24, 0.2], [0, 0.4, 0, 0.21, 0.18], [0, 0.9, 0, 0.17, 0.14]]));
  else {
    for (const side of [-1, 1]) {
      parts.push(loft([[side * 0.12, 0, 0.02, 0.07, 0.1], [side * 0.12, 0.45, 0, 0.075, 0.085], [side * 0.11, 0.75, 0, 0.1, 0.1], [side * 0.08, 0.95, 0, 0.11, 0.12]], 10));
    }
  }
  parts.push(
    loft([[0, 0.82, 0, 0.19, 0.14], [0, 0.98, 0, 0.18, 0.135], [0, 1.2, 0.01, 0.21, 0.145], [0, 1.4, 0, 0.22, 0.13], [0, 1.5, 0, 0.1, 0.09], [0, 1.58, 0.01, 0.055, 0.06]], 16),
    loft([[0, 0.96, 0, 0.2, 0.155], [0, 1.06, 0, 0.2, 0.155]], 16),
    loft([[0, 1.55, 0.04, 0.05, 0.05], [0, 1.62, 0.02, 0.075, 0.09], [0, 1.72, 0, 0.08, 0.1], [0, 1.8, -0.01, 0.05, 0.065]], 14),
    ball(0, 1.66, 0.11, 0.014, 0.025, 0.018),
    loft([[-0.22, 1.38, 0, 0.07, 0.07], [-0.29, 1.15, 0.03, 0.06, 0.06], [-0.12, 1.16, 0.18, 0.05, 0.05], [0.08, 1.22, 0.19, 0.045, 0.045]], 10),
    loft([[0.22, 1.38, 0, 0.07, 0.07], [0.29, 1.13, 0.03, 0.06, 0.06], [0.12, 1.1, 0.18, 0.05, 0.05], [-0.08, 1.12, 0.19, 0.045, 0.045]], 10)
  );
  if (kind === 'kalpak') parts.push(loft([[0, 1.72, 0, 0.1, 0.115], [0, 1.95, -0.01, 0.115, 0.12], [0, 1.97, -0.01, 0.05, 0.05]], 14));
  if (kind === 'scarf') parts.push(loft([[0, 1.42, -0.04, 0.15, 0.13], [0, 1.6, -0.035, 0.1, 0.1], [0, 1.75, -0.02, 0.095, 0.115], [0, 1.83, -0.02, 0.05, 0.06]], 14));
  return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)), false);
}

/** A boulder with an uneven surface; the same one for the same seed. */
function rock(seed: number, width: number, height: number, depth: number): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const bump = 1 + Math.sin(x * 4.3 + seed) * 0.12 + Math.sin(y * 5.1 + z * 3.7 + seed * 2) * 0.12;
    position.setXYZ(i, x * bump * width, y * bump * height, z * bump * depth);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildKurtulusMonument({ scene, colliders, parks }: CityContext, width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'kurtulus-monument';
  const stone = new THREE.MeshStandardMaterial({ color: 0xa8a698, roughness: 0.92 });
  const pale = new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.88 });
  const ray = new THREE.MeshStandardMaterial({ color: 0x8b897d, roughness: 0.95 });

  // White paths that spread out from the monument like rays, over the lawn
  for (const angle of [-0.62, -0.3, 0, 0.3, 0.62]) {
    const length = depth / 2 + 1;
    const path = new THREE.Mesh(new THREE.BoxGeometry(2, 0.06, length).translate(0, 0.05, length / 2 + 2.4), pale);
    path.rotation.y = angle;
    path.position.z = -4;
    path.receiveShadow = true;
    group.add(path);
  }
  partBox(group, width - 2, 0.09, 2.2, pale, 0, 0.05, depth / 2 - 1.4, false);

  // Wide plinth with a sunburst cut into its front, and a round plaque
  const base = { y: 0, z: -4, width: 7.2, height: 2.1, depth: 4.4 };
  partBox(group, base.width + 0.7, 0.4, base.depth + 0.7, pale, 0, 0.2, base.z);
  partBox(group, base.width, base.height, base.depth, stone, 0, 0.4 + base.height / 2, base.z);
  partBox(group, base.width + 0.3, 0.2, base.depth + 0.3, stone, 0, 0.4 + base.height, base.z);
  const face = base.z + base.depth / 2;
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    const groove = partBox(group, 2.1, 0.07, 0.05, ray, Math.sign(i) * 2.25, 0.4 + base.height / 2 + (Math.abs(i) - 2.5) * 0.36, face + 0.01, false);
    groove.rotation.z = Math.sign(i) * (Math.abs(i) - 2.5) * 0.2;
  }
  const plaque = createTextTexture([{ text: 'KURTULUŞ', size: 78, color: '#3a3832' }, { text: '3 OCAK 1922', size: 52, color: '#3a3832' }], '#d8d2c2', undefined, 512, 384);
  partPanel(group, 1.9, 1.4, new THREE.MeshStandardMaterial({ map: plaque, roughness: 0.8 }), 0, 0.4 + base.height / 2, face + 0.05);

  const top = 0.4 + base.height + 0.1;
  const shapes = [
    rock(1, 2.2, 0.95, 1.4).translate(0, 0.45, 0), rock(4, 1.1, 0.7, 0.9).translate(1.7, 0.35, 0.5), rock(7, 1, 0.75, 0.9).translate(-1.7, 0.35, 0.4), rock(9, 1.2, 1, 0.8).translate(0.2, 1.1, -0.2),
  ];
  // Twice life size, back to back
  for (const [kind, x, z, turn, scale] of [['bare', 0, 0.42, 0, 2.15], ['kalpak', -0.72, -0.1, -0.75, 2.05], ['scarf', 0.74, -0.15, 0.8, 1.98]] as const) {
    shapes.push(figure(kind).scale(scale, scale, scale).rotateY(turn).translate(x, 1.35, z));
  }
  const figures = new THREE.Mesh(mergeGeometries(shapes.map((shape) => (shape.index ? shape.toNonIndexed() : shape)), false), stone);
  figures.name = 'kurtulus-figures';
  figures.position.set(0, top, base.z);
  figures.castShadow = true;
  figures.receiveShadow = true;
  group.add(figures);
  addBoxCollider(colliders, 0, base.z, base.width + 0.7, base.depth + 0.7, 'Kurtuluş Anıtı');

  const [halfW, halfD] = [width / 2 - 1.6, depth / 2 - 1.8];
  for (const [species, x, z] of [
    ['cypress', -halfW, -halfD], ['pine', -halfW * 0.4, -halfD], ['pine', halfW * 0.4, -halfD], ['cypress', halfW, -halfD],
    ['palm', -halfW, 0], ['palm', halfW, 0], ['orange', halfW, halfD - 1], ['orange', -halfW, halfD - 1],
  ] as const) {
    group.add(buildTree(species, x, 0, z, { colliders }));
  }
  scene.add(group);
  parks.push({ x: 0, z: 0, width, depth });
  return group;
}
