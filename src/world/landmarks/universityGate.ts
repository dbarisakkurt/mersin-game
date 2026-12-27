import * as THREE from 'three';
import { buildTree } from '../trees';
import { addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel } from '../items/common';
import { createLimestoneMaterial, createPlazaPavingTexture, createWallLetteringTexture } from '../textures';
import { addMesh, addWall, archFrameGeometry, placeLandmark, wallFace, type LandmarkPlacement } from './parts';
import { litWindows } from '../night';

/** Half the opening over the street: room for the carriageway and both pavements. */
const OPENING = 8.4;
const DEPTH = 5.4;
const CENTRE = { half: 13.8, height: 14.6 };
const WING = { width: 10.4, height: 9.4 };
/** Passage in each wing, from the middle of the gate. */
const PASSAGE = { x: 19.4, half: 2.4, height: 6.4 };
const HALF_LENGTH = CENTRE.half + WING.width;

/** Stone wall in metres with arched passages, `depth` thick around z = 0. */
function archedWall(from: number, to: number, height: number, arch: { x: number; half: number; spring: number; rise: number }, depth: number): THREE.BufferGeometry {
  const { x, half, spring, rise } = arch;
  const outline = new THREE.Shape();
  outline.moveTo(from, 0).lineTo(x - half, 0).lineTo(x - half, spring);
  for (let i = 1; i < 24; i++) {
    const a = Math.PI - (i / 24) * Math.PI;
    outline.lineTo(x + Math.cos(a) * half, spring + Math.sin(a) * rise);
  }
  outline.lineTo(x + half, spring).lineTo(x + half, 0).lineTo(to, 0).lineTo(to, height).lineTo(from, height).closePath();
  const geometry = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  // Stone courses of one size, as on the other walls
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  return geometry;
}

/**
 * Entrance of Mersin Üniversitesi, from a photo: a tall block of pale stone
 * with one wide flat arch over the street, a round window on either side of
 * the name, and two lower wings with an arched passage for pedestrians between
 * slim columns. The street runs along z; the front faces +Z.
 */
export function buildUniversityGate(placement: LandmarkPlacement): THREE.Group {
  const { group, solid } = placeLandmark('university-gate', placement);
  const stone = createLimestoneMaterial('#dccfb4', 1, 1);
  const trim = new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.85 });
  const column = new THREE.MeshStandardMaterial({ color: 0xb79f7a, roughness: 0.8 });
  const blueGlass = new THREE.MeshStandardMaterial({ color: 0x86a9bd, roughness: 0.2, metalness: 0.2 });
  const darkGlass = litWindows(new THREE.MeshStandardMaterial({ color: 0x26333a, roughness: 0.2, metalness: 0.2 }), 0.6);
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.4 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xf4ecd6, roughness: 0.5 });
  const pole = new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: 0.45, metalness: 0.3 });
  const paving = new THREE.MeshStandardMaterial({ map: createPlazaPavingTexture(5, 5), roughness: 0.85 });

  addMesh(group, archedWall(-CENTRE.half, CENTRE.half, CENTRE.height, { x: 0, half: OPENING, spring: 7.4, rise: 3.7 }, DEPTH), stone, 0, 0, 0);
  partBox(group, CENTRE.half * 2 + 0.9, 0.5, DEPTH + 0.9, trim, 0, CENTRE.height + 0.25, 0);
  partBox(group, CENTRE.half * 2 + 0.4, 0.3, DEPTH + 0.4, trim, 0, CENTRE.height - 0.55, 0, false);
  partBox(group, 0.7, 0.5, 0.5, metal, 0, CENTRE.height + 0.75, 1.2);

  for (const side of [-1, 1]) {
    const [inner, outer] = [side * CENTRE.half, side * HALF_LENGTH];
    const passage = { x: side * PASSAGE.x, half: PASSAGE.half, spring: PASSAGE.height - PASSAGE.half, rise: PASSAGE.half };
    const wing = archedWall(Math.min(inner, outer), Math.max(inner, outer), WING.height, passage, DEPTH - 0.8);
    addMesh(group, wing, stone, 0, 0, 0);
    partBox(group, WING.width + 0.4, 0.42, DEPTH + 0.1, trim, (inner + outer) / 2 + side * 0.2, WING.height + 0.2, 0);
    // Piers, with the passages open for walkers
    const pier = PASSAGE.x - PASSAGE.half - OPENING;
    solid(side * (OPENING + pier / 2), 0, pier, DEPTH, 'Mersin Üniversitesi Giriş Kapısı', '#dccfb4');
    const post = HALF_LENGTH - PASSAGE.x - PASSAGE.half;
    solid(side * (HALF_LENGTH - post / 2), 0, post, DEPTH - 0.8, 'Mersin Üniversitesi Giriş Kapısı', '#dccfb4');
    partBox(group, WING.width + 5.6, 0.12, 14, paving, side * (CENTRE.half + WING.width / 2 - 1.2), 0.06, 0, false);

    // Low wall with railings on to the hedge
    const fence = 14;
    const fenceX = side * (HALF_LENGTH + fence / 2);
    addWall(group, fence, 0.8, 0.4, stone, fenceX, 0, 0);
    for (let i = 0; i <= 7; i++) partBox(group, 0.24, 2.1, 0.24, trim, side * (HALF_LENGTH + (i * fence) / 7), 1.05, 0);
    for (const y of [1.05, 1.95]) partBox(group, fence, 0.06, 0.06, metal, fenceX, y, 0, false);
    for (let x = 0.35; x < fence; x += 0.35) partBox(group, 0.035, 0.95, 0.035, metal, side * (HALF_LENGTH + x), 1.5, 0, false);
    solid(fenceX, 0, fence, 0.5, 'kampüs çiti');
  }

  for (const facing of [1, -1]) {
    const turn = facing > 0 ? 0 : Math.PI;
    const front = wallFace(group, 0, (facing * DEPTH) / 2, turn);
    addMesh(front, archFrameGeometry(OPENING * 2, 11.1, 0.55, 0.16, 3.7, 24), trim, 0, 0, 0, false);
    for (const side of [-1, 1]) {
      // Round window in a stone ring
      addMesh(front, new THREE.CircleGeometry(0.95, 24), blueGlass, side * 11, 11.6, 0.03, false);
      addMesh(front, new THREE.TorusGeometry(1, 0.13, 6, 24), trim, side * 11, 11.6, 0.03, false);
      partCylinder(front, 0.3, 0.34, 7.2, column, side * (OPENING + 1), 3.6, 0.32, 12);
      partBox(front, 0.95, 0.35, 0.8, trim, side * (OPENING + 1), 7.35, 0.3, false);
      partBox(front, 0.95, 0.3, 0.8, trim, side * (OPENING + 1), 0.15, 0.3, false);
    }
    partPanel(front, 15, 2.34, new THREE.MeshStandardMaterial({
      map: createWallLetteringTexture('MERSİN ÜNİVERSİTESİ', '#4d3a28'), transparent: true, depthWrite: false, roughness: 0.6,
    }), 0, 12.75, 0.06);

    const wings = wallFace(group, 0, (facing * (DEPTH - 0.8)) / 2, turn);
    for (const side of [-1, 1]) {
      addMesh(wings, archFrameGeometry(PASSAGE.half * 2, PASSAGE.height, 0.3, 0.14), trim, side * PASSAGE.x, 0, 0, false);
      partBox(wings, 1.1, 3, 0.08, darkGlass, side * 15, 3.4, 0.03, false);
      for (const edge of [-0.62, 0.62]) partBox(wings, 0.14, 3.2, 0.16, trim, side * 15 + edge, 3.4, 0.06, false);
      for (const x of [PASSAGE.x - PASSAGE.half - 0.6, PASSAGE.x + PASSAGE.half + 0.6]) {
        partCylinder(wings, 0.2, 0.23, 4.6, column, side * x, 2.3, 0.24, 10);
        partBox(wings, 0.62, 0.28, 0.56, trim, side * x, 4.7, 0.22, false);
      }
      // Lamp posts with two globes on the forecourt
      const [lx, lz] = [side * 11.4, 5.4];
      partCylinder(wings, 0.07, 0.11, 5, metal, lx, 2.5, lz, 8);
      partBox(wings, 1.3, 0.07, 0.07, metal, lx, 4.9, lz, false);
      for (const dx of [-0.6, 0.6]) addMesh(wings, new THREE.SphereGeometry(0.22, 10, 8), lamp, lx + dx, 4.7, lz);
      solid(facing * lx, facing * ((DEPTH - 0.8) / 2 + lz), 0.3, 0.3, 'lamp post');
    }
  }
  for (const x of [-22, 22]) {
    addFlagpole(group, x, 6.4, 9, pole);
    solid(x, 6.4, 0.4, 0.4, 'flagpole');
  }
  collapseByMaterial(group);

  // Dark conifers behind the wings, and pines along the campus lawn
  const { colliders, rotY = 0 } = placement;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const trees: ReadonlyArray<readonly ['cypress' | 'pine' | 'stone-pine', number, number, number]> = [
    ['pine', -30, -6, 1.1], ['cypress', -35, -5, 1.2], ['pine', 30, -6, 1.15], ['cypress', 34.5, -5, 1.15], ['pine', 26, -11, 1.2],
    ['stone-pine', 15, -20, 1], ['pine', 28, -24, 1.1], ['stone-pine', 2, -30, 1], ['pine', 14, -34, 1.05],
  ];
  for (const [species, x, z, scale] of trees) {
    const at = { x: placement.x + x * cos + z * sin, z: placement.z - x * sin + z * cos };
    group.add(buildTree(species, x, 0, z, { colliders, colliderAt: at, scale }));
  }
  return group;
}
