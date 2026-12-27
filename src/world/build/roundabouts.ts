/** The ring, the island and the pavement around a roundabout. */
import * as THREE from 'three';
import { addBoxCollider, addTurkishFlag, partCylinder } from '../items/common';
import { ribbon, type GroundPainter } from './ground';
import type { CityMaterials } from './materials';
import { placeTurned, type CityContext } from './place';
import { paintCrosswalk } from './roads';
import { roadById, ROADS, ROUNDABOUTS } from '../roadNetwork';
import { Path } from '../path';
import { arc, ROUNDABOUT_WALK, type Roundabout } from '../roundabout';
import { buildTree } from '../trees';

export const ISLAND_HEIGHT = 0.22;
/** The planting was laid out for the island of this radius; smaller ones have less of everything. */
const FULL_ISLAND = 21.5;

/** Circle on the island, `y` metres up, with a texture repeat every 6 m. */
function disc(radius: number, y: number): THREE.BufferGeometry {
  const geometry = new THREE.CircleGeometry(radius, 64);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * radius) / 3, (uv.getY(i) * radius) / 3);
  return geometry.rotateX(-Math.PI / 2).translate(0, y, 0);
}

function paintRing(ground: GroundPainter, materials: CityMaterials, ring: Roundabout): void {
  const { ring: { length }, radius, inner, outer } = ring;
  const width = outer - inner;
  // A little more than once round, so that both ends meet without a gap
  const path = new Path(arc(ring, radius, 0, Math.PI * 2 + 0.5));
  const start = 5;
  ground.add('patch', materials.asphalt, ribbon(path, start, start + length, 0, width, 14, true));
  ground.add('sidewalk', materials.sidewalk, ribbon(path, start, start + length, width / 2 + ROUNDABOUT_WALK / 2, ROUNDABOUT_WALK, 5));
  ground.add('curb', materials.curb, ribbon(path, start, start + length, width / 2 + 0.15, 0.3, 4, true));

  const mark = (from: number, long: number, offset: number, thick: number): void =>
    ground.add('marking', materials.roadWhite, ribbon(path, from, from + long, offset, thick));
  const dashes = Math.round(length / 7);
  for (const offset of [-1.9, 1.9]) for (let i = 0; i < dashes; i++) mark(start + (length * i) / dashes, 3, offset, 0.17);
  const steps = Math.round(length / 1.1);
  for (let i = 0; i < steps; i++) {
    const s = start + (length * i) / steps;
    const { x, z } = path.beside(s, width / 2);
    const open = ROADS.some((road) => ring.roads.includes(road.id) && road.path.project(x, z).distance < road.width / 2);
    // Whoever comes in gives way at a broken line
    if (!open) mark(s, length / steps, width / 2 - 0.55, 0.18);
    else if (i % 2 === 0) mark(s, 0.75, width / 2 - 0.3, 0.42);
  }
  // Where there are lights, the crossings belong to them
  if (ring.lights) return;
  for (const { road: id, dir } of ring.arms) {
    const road = roadById(id);
    paintCrosswalk(ground, materials, road, road.path.project(ring.x, ring.z).s + dir * (radius + width / 2 + 7.5));
  }
}

/** Kerbed lawn with flower beds, palms and a tall flag in the middle. */
function buildIsland(city: CityContext, materials: CityMaterials, { inner }: Roundabout): void {
  const { scene, colliders } = city;
  const scale = inner / FULL_ISLAND;
  const mast = 32 * scale;
  const curb = new THREE.Mesh(new THREE.CylinderGeometry(inner, inner, ISLAND_HEIGHT, 64, 1), materials.curb);
  curb.position.y = ISLAND_HEIGHT / 2;
  const lawn = new THREE.Mesh(disc(inner - 0.35, ISLAND_HEIGHT + 0.03), materials.grass);
  const paved = new THREE.Mesh(disc(6 * scale, ISLAND_HEIGHT + 0.07), materials.sidewalk);
  for (const mesh of [curb, lawn, paved]) {
    mesh.name = 'roundabout-island';
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const paint = (color: number, roughness = 0.9, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const leaf = paint(0x3d6b34);
  const flowers = [0xc9252c, 0xf6f2ea, 0xf0b93a].map((color) => new THREE.Color(color));
  const places: THREE.Matrix4[] = [];
  const tints: THREE.Color[] = [];
  // Red and white like the flag, in rings around the paving
  [[7.6, 1.5, 0], [9.4, 1.5, 1], [16.6, 1.2, 2]].forEach(([full, width, color]) => {
    const radius = full * scale;
    const bed = new THREE.Mesh(new THREE.TorusGeometry(radius, width / 2, 6, 72).rotateX(Math.PI / 2).scale(1, 0.35, 1), leaf);
    bed.position.y = ISLAND_HEIGHT + 0.05;
    scene.add(bed);
    const count = Math.round(radius * 16);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const out = radius + Math.sin(i * 2.4) * width * 0.36;
      places.push(new THREE.Matrix4().makeTranslation(Math.cos(angle) * out, ISLAND_HEIGHT + 0.32, Math.sin(angle) * out));
      tints.push(flowers[color]);
    }
  });
  const blooms = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.17), paint(0xffffff), places.length);
  places.forEach((place, i) => {
    blooms.setMatrixAt(i, place);
    blooms.setColorAt(i, tints[i]);
  });
  blooms.name = 'roundabout-flowers';
  blooms.computeBoundingSphere();
  scene.add(blooms);

  const steel = paint(0xdfe3e6, 0.3, 0.7);
  const base = paint(0xe9e4d8, 0.7);
  const pole = new THREE.Group();
  pole.name = 'roundabout-flagpole';
  partCylinder(pole, 1.5, 1.8, 0.7, base, 0, ISLAND_HEIGHT + 0.35, 0, 24);
  partCylinder(pole, 0.16, 0.34, mast, steel, 0, mast / 2, 0, 12);
  partCylinder(pole, 0.32, 0.32, 0.3, paint(0xd6a93c, 0.3, 0.7), 0, mast, 0, 12);
  addTurkishFlag(pole, 0.18, mast - 3.6 * scale, 0, 6 * scale);
  scene.add(pole);
  addBoxCollider(colliders, 0, 0, 3.2, 3.2, 'flagpole');

  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;
    const [x, z] = [Math.cos(angle) * 13 * scale, Math.sin(angle) * 13 * scale];
    scene.add(buildTree(i % 2 ? 'oleander' : 'palm', x, ISLAND_HEIGHT, z, { colliders }));
  }
}

export function buildRoundabouts(city: CityContext, ground: GroundPainter, materials: CityMaterials): void {
  for (const ring of ROUNDABOUTS) {
    paintRing(ground, materials, ring);
    placeTurned(city, { x: ring.x, z: ring.z, rotY: 0 }, (local) => buildIsland(local, materials, ring)).name = `roundabout-${ring.id}`;
  }
}
