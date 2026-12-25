import * as THREE from 'three';
import { addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel } from '../items/common';
import { createLeadDomeMaterial, createPlazaPavingTexture, createSignTexture } from '../textures';
import { addArchedOpening, addMesh, placeLandmark, wallFace, type LandmarkPlacement } from './parts';

const FOOTPRINT = { width: 56, depth: 46 };

/**
 * Mersin Ulu Camii, on the square in the old centre. From photos: a plain
 * white modern block divided by thin vertical grooves, low dark arches between
 * brown stone pilasters, one broad dark lead dome and two slim minarets whose
 * two faceted balconies flare out of the shaft. Black lantern columns stand on
 * the square. The front faces +Z.
 */
export function buildUluCami(placement: LandmarkPlacement): THREE.Group {
  const { group, solid } = placeLandmark('ulu-cami', placement);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xeeece6, roughness: 0.85 });
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x9d9b95, roughness: 0.9 });
  const brownMat = new THREE.MeshStandardMaterial({ color: 0xa58a76, roughness: 0.85 });
  const stepMat = new THREE.MeshStandardMaterial({ color: 0xbfb6a8, roughness: 0.85 });
  const archMat = new THREE.MeshStandardMaterial({ color: 0x3c3a38, roughness: 0.4 });
  const leadMat = new THREE.MeshStandardMaterial({ color: 0x596068, roughness: 0.5, metalness: 0.15 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.5 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xf3efe2, emissive: 0xffe9b8, emissiveIntensity: 0.6 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe6e3db, roughness: 0.85, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 0.7 });

  partBox(
    group, FOOTPRINT.width, 0.2, FOOTPRINT.depth,
    new THREE.MeshStandardMaterial({ map: createPlazaPavingTexture(9, 7), color: 0xc9c9c9, roughness: 0.6 }),
    0, 0.1, 0, false
  );

  // Prayer hall and the lower wing to its right
  const floorY = 1.1;
  const hall = { x: -7, z: -7, w: 30, d: 28, h: 13 };
  const wing = { x: 16.5, z: -9, w: 17, d: 22, h: 11.4 };
  for (const part of [hall, wing]) {
    partBox(group, part.w, part.h, part.d, whiteMat, part.x, floorY + part.h / 2, part.z);
    partBox(group, part.w + 0.4, floorY, part.d + 0.4, brownMat, part.x, floorY / 2, part.z);
    solid(part.x, part.z, part.w + 0.4, part.d + 0.4, 'Ulu Cami', '#eeece6');
  }
  // Steps along the whole front
  for (let i = 0; i < 5; i++) {
    const h = floorY - i * 0.2;
    partBox(group, 47.4 + i * 0.6, h, 3 + i * 0.45, stepMat, 1.3, h / 2 + 0.05, 7 + 1.5 + i * 0.225, false);
  }

  /** Bays between grooves, each with a low arch between brown pilasters. */
  const addBays = (face: THREE.Group, width: number, height: number, count: number, arches: boolean): void => {
    const step = width / count;
    for (let i = 0; i <= count; i++) {
      const x = -width / 2 + i * step;
      const edge = i === 0 ? 0.5 : i === count ? -0.5 : 0;
      for (const dx of [-0.32, 0.32]) {
        partBox(face, 0.14, height - 4.6, 0.12, grooveMat, x + edge + dx, floorY + 4.6 + (height - 4.6) / 2, 0.03, false);
      }
      partBox(face, 0.95, 4.4, 0.24, brownMat, x + edge, floorY + 2.2, 0.08, false);
      // The parapet steps up slightly at each groove
      partBox(face, 1.1, 0.5, 0.7, whiteMat, x + edge, floorY + height + 0.2, -0.3, false);
      if (i === count) continue;
      if (arches) addArchedOpening(face, x + step / 2, floorY, step - 2.1, 3.9, archMat, whiteMat, 0.18, 1.9);
      else partBox(face, step - 3, 1.5, 0.06, archMat, x + step / 2, floorY + 2.6, 0.04, false);
    }
  };
  addBays(wallFace(group, hall.x, hall.z + hall.d / 2, 0), hall.w, hall.h, 5, true);
  addBays(wallFace(group, wing.x, wing.z + wing.d / 2, 0), wing.w, wing.h, 3, true);
  addBays(wallFace(group, hall.x - hall.w / 2, hall.z, -Math.PI / 2), hall.d, hall.h, 5, false);
  addBays(wallFace(group, wing.x + wing.w / 2, wing.z, Math.PI / 2), wing.d, wing.h, 4, false);
  addBays(wallFace(group, hall.x, hall.z - hall.d / 2, Math.PI), hall.w, hall.h, 5, false);

  // Broad dome sitting low behind the parapet
  const domeY = floorY + hall.h;
  partCylinder(group, 11.6, 11.6, 1, whiteMat, hall.x, domeY + 0.4, hall.z, 36);
  const dome = new THREE.SphereGeometry(11.3, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.78, 1);
  addMesh(group, dome, createLeadDomeMaterial(['#6a7079', '#5b616a', '#4c525a'], 0.15), hall.x, domeY + 0.8, hall.z);
  const addFinial = (x: number, y: number, z: number, scale: number): void => {
    partCylinder(group, 0.05 * scale, 0.09 * scale, 2.6 * scale, blackMat, x, y + 1.3 * scale, z, 6);
    for (const [dy, r] of [[0.4, 0.34], [1.05, 0.26], [1.6, 0.18]]) {
      addMesh(group, new THREE.SphereGeometry(r * scale, 8, 6), blackMat, x, y + dy * scale, z, false);
    }
    addMesh(group, new THREE.TorusGeometry(0.3 * scale, 0.06 * scale, 5, 12, Math.PI * 1.4).rotateZ(Math.PI * 0.8), goldMat, x, y + 2.8 * scale, z, false);
  };
  addFinial(hall.x, domeY + 9.5, hall.z, 1);

  // Two minarets: square foot in the facade, octagonal shaft, two flared balconies
  for (const [x, z] of [[8, 5.2], [-15, -19]]) {
    partBox(group, 3.6, 14.2, 3.4, whiteMat, x, floorY + 7.1, z);
    for (const dx of [-1, 0, 1]) partBox(group, 0.16, 8.4, 0.1, grooveMat, x + dx, floorY + 9, z + 1.72, false);
    partCylinder(group, 0.92, 1.15, 13, concreteMat, x, floorY + 20.4, z, 8);
    partCylinder(group, 0.86, 0.9, 7, concreteMat, x, floorY + 30.2, z, 8);
    partCylinder(group, 0.76, 0.82, 5, concreteMat, x, floorY + 36, z, 8);
    for (const y of [26.4, 33.4]) {
      partCylinder(group, 1.8, 0.9, 2.5, concreteMat, x, floorY + y - 1.2, z, 8);
      partCylinder(group, 1.85, 1.85, 0.9, concreteMat, x, floorY + y + 0.45, z, 8);
      partCylinder(group, 1.89, 1.89, 0.12, grooveMat, x, floorY + y + 0.95, z, 8);
      partBox(group, 0.5, 1.5, 1.9, archMat, x, floorY + y + 1.5, z, false);
    }
    addMesh(group, new THREE.ConeGeometry(1.02, 7, 8), leadMat, x, floorY + 42, z);
    addFinial(x, floorY + 45.3, z, 0.7);
    solid(x, z, 3.6, 3.4, 'Ulu Cami Minare');
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: createSignTexture('ULU CAMİİ', 'MERSİN', '#2b4a3f', '#ffffff', '#c9a24a'),
    roughness: 0.5,
  });
  partPanel(group, 4.6, 1.5, signMat, 16.5, floorY + 7, wing.z + wing.d / 2 + 0.08);

  // Lantern columns on the square: dark post, white glowing grid on top
  for (const x of [-22, -8, 6, 20]) {
    partBox(group, 1.15, 1.2, 1.15, blackMat, x, 0.8, 18.5);
    partBox(group, 0.72, 4.2, 0.72, blackMat, x, 3.4, 18.5);
    partBox(group, 0.8, 2.6, 0.8, lightMat, x, 6.8, 18.5);
    for (let row = 0; row < 5; row++) partBox(group, 0.86, 0.1, 0.86, blackMat, x, 5.6 + row * 0.6, 18.5, false);
    partBox(group, 0.07, 2.6, 0.86, blackMat, x, 6.8, 18.5, false);
    partBox(group, 0.86, 2.6, 0.07, blackMat, x, 6.8, 18.5, false);
    for (const dx of [-0.39, 0.39]) {
      for (const dz of [-0.39, 0.39]) partBox(group, 0.1, 2.6, 0.1, blackMat, x + dx, 6.8, 18.5 + dz, false);
    }
    partBox(group, 1.25, 0.2, 1.25, blackMat, x, 8.2, 18.5);
    solid(x, 18.5, 1.2, 1.2, 'lantern');
  }
  addFlagpole(group, 25.5, 14, 9, grooveMat);
  collapseByMaterial(group);
  return group;
}
