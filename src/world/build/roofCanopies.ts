/**
 * Red tin roofs on posts above the terraces of low houses, as on many roofs
 * in the northern quarters of Mersin. All of them are one instanced mesh.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOCK_VARIANTS, CITY_BLOCKS, seeded } from '../cityBlocks';
import { FLOOR, GROUND_FLOOR } from './facades';

/** From the terrace to the eaves, which is above the stair tower, and from there to the ridge. */
const EAVES = 2.75;
const RISE = 1.1;
/** How far the roof reaches beyond the walls, as a share of the house. */
const OVERHANG = 1.04;
const TINTS = [0xb8604f, 0xab5245, 0xc46d58, 0x9f5a50];

/** A gable roof of one by one metre, its ridge along X, on six posts. */
function canopyGeometry(): THREE.BufferGeometry {
  const half = OVERHANG / 2;
  const roof = new THREE.BufferGeometry();
  const [a, b, c, d, e, f] = [[-half, EAVES, half], [half, EAVES, half], [half, EAVES + RISE, 0], [-half, EAVES + RISE, 0], [half, EAVES, -half], [-half, EAVES, -half]];
  roof.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d, d, c, e, d, e, f, b, e, c, a, d, f].flat(), 3));
  roof.computeVertexNormals();
  const paint = (geometry: THREE.BufferGeometry, shade: number): THREE.BufferGeometry => {
    const { count } = geometry.getAttribute('position');
    return geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array<number>(count * 3).fill(shade), 3));
  };
  const posts = [-0.46, 0, 0.46].flatMap((x) => [-0.46, 0.46].map((z) => {
    const post = new THREE.BoxGeometry(0.008, EAVES, 0.01).translate(x, EAVES / 2, z).toNonIndexed();
    post.deleteAttribute('uv');
    return paint(post, 0.45);
  }));
  const merged = mergeGeometries([paint(roof, 1), ...posts], false);
  [roof, ...posts].forEach((part) => part.dispose());
  return merged;
}

export function buildRoofCanopies(scene: THREE.Object3D): void {
  const houses = CITY_BLOCKS.filter(({ canopy }) => canopy);
  if (houses.length === 0) return;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.15, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(canopyGeometry(), material, houses.length);
  mesh.name = 'roof-canopies';
  mesh.castShadow = true;
  const place = new THREE.Object3D();
  const color = new THREE.Color();
  houses.forEach(({ x, z, rotY, width, depth, variant, seed }, i) => {
    place.position.set(x, GROUND_FLOOR + (BLOCK_VARIANTS[variant].floors - 1) * FLOOR, z);
    place.rotation.y = rotY;
    place.scale.set(width, 1, depth);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    mesh.setColorAt(i, color.set(TINTS[Math.floor(seeded(seed + 0.77) * TINTS.length)]));
  });
  mesh.computeBoundingSphere();
  scene.add(mesh);
}
