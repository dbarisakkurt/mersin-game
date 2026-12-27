import * as THREE from 'three';
import { addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel } from '../items/common';
import { createLimestoneMaterial, createPlazaPavingTexture, createSignTexture, createTerracottaRoofMaterial } from '../textures';
import { addArchedOpening, addMesh, addWall, hipRoofGeometry, placeLandmark, wallFace, type LandmarkPlacement } from './parts';
import { litWindows } from '../night';

/**
 * Mersin Atatürk Evi Müzesi, the Krizman mansion of 1897. From photos: a
 * two-storey neoclassical house of cream cut stone with a string course and a
 * deep cornice. The street front (+Z) has six ground-floor arches and six
 * brown-shuttered windows under small pediments, the middle pair opening on an
 * iron balcony. The museum door is in the side court (-X), below a balcony on
 * two marble columns.
 */
export function buildAtaturkEvi(placement: LandmarkPlacement): THREE.Group {
  const { group, solid } = placeLandmark('ataturk-evi', placement);
  const stoneMat = createLimestoneMaterial('#e6d6b2', 1, 1);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xefe3c9, roughness: 0.85 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x63382c, roughness: 0.75 });
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x4c2a21, roughness: 0.8 });
  const glassMat = litWindows(new THREE.MeshStandardMaterial({ color: 0x44525a, roughness: 0.2, metalness: 0.1 }));
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f2a28, roughness: 0.5, metalness: 0.4 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.4 });
  const roofMat = createTerracottaRoofMaterial(1, 1);

  const baseY = 0.2;
  const height = 10.4;
  const upperY = baseY + 5.3;
  partBox(
    group, 34, baseY, 34,
    new THREE.MeshStandardMaterial({ map: createPlazaPavingTexture(6, 6), roughness: 0.85 }),
    0, baseY / 2, 0, false
  );

  // Street block across the front, narrower link, and the rear wing
  const blocks = [
    { x: 3, z: 7, w: 21, d: 12 },
    { x: 5, z: -2, w: 17, d: 8 },
    { x: 1, z: -10, w: 25, d: 9 },
  ];
  for (const { x, z, w, d } of blocks) {
    addWall(group, w, height, d, stoneMat, x, baseY, z);
    partBox(group, w + 0.3, 0.7, d + 0.3, trimMat, x, baseY + 0.35, z, false);
    partBox(group, w + 0.35, 0.3, d + 0.35, trimMat, x, upperY - 0.35, z, false);
    for (const [y, h, out] of [[-0.95, 0.25, 0.3], [-0.35, 0.3, 0.7], [0, 0.35, 1.2]]) {
      partBox(group, w + out, h, d + out, trimMat, x, baseY + height + y, z);
    }
    addMesh(group, hipRoofGeometry(w + 0.4, d + 0.4, 1.3), roofMat, x, baseY + height + 0.18, z);
    solid(x, z, w + 0.3, d + 0.3, 'Atatürk Evi Müzesi', '#e6d6b2');
  }

  const pediment = (face: THREE.Group, x: number, y: number, w: number): void => {
    partBox(face, w, 0.16, 0.36, trimMat, x, y, 0.16, false);
    const gable = new THREE.Shape([
      new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, w * 0.2),
    ]);
    addMesh(face, new THREE.ExtrudeGeometry(gable, { depth: 0.24, bevelEnabled: false }), trimMat, x, y + 0.08, 0.02, false);
    addMesh(face, new THREE.ShapeGeometry(gable).scale(0.62, 0.55, 1), stoneMat, x, y + 0.13, 0.27, false);
  };
  /** Louvred two-leaf shutters in a stone frame. */
  const shutters = (face: THREE.Group, x: number, sillY: number, h: number, crowned = false): void => {
    const w = 1.4;
    partBox(face, w + 0.5, h + 0.3, 0.14, trimMat, x, sillY + h / 2 + 0.05, 0.04, false);
    partBox(face, w, h, 0.12, shutterMat, x, sillY + h / 2, 0.12, false);
    for (let i = 0; i < 9; i++) {
      for (const side of [-1, 1]) partBox(face, 0.52, 0.09, 0.05, slatMat, x + side * 0.34, sillY + ((i + 0.7) * h) / 9.4, 0.19, false);
    }
    partBox(face, 0.05, h, 0.06, slatMat, x, sillY + h / 2, 0.19, false);
    partBox(face, w + 0.7, 0.16, 0.36, trimMat, x, sillY - 0.08, 0.14, false);
    if (crowned) pediment(face, x, sillY + h + 0.42, 2.3);
  };
  /** Iron balcony on scrolled stone consoles, floor level at `y`. */
  const balcony = (face: THREE.Group, x: number, y: number, w: number, d: number): void => {
    partBox(face, w, 0.24, d, trimMat, x, y - 0.12, d / 2);
    const bars = Math.round(w / 0.2);
    for (let i = 0; i <= bars; i++) partBox(face, 0.035, 0.95, 0.035, ironMat, x - w / 2 + 0.05 + (i * (w - 0.1)) / bars, y + 0.47, d - 0.06, false);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) partBox(face, 0.035, 0.95, 0.035, ironMat, x + side * (w / 2 - 0.05), y + 0.47, (i * d) / 5, false);
      partBox(face, 0.06, 0.06, d, ironMat, x + side * (w / 2 - 0.05), y + 0.97, d / 2, false);
    }
    partBox(face, w, 0.06, 0.06, ironMat, x, y + 0.97, d - 0.06, false);
    partBox(face, w, 0.05, 0.05, ironMat, x, y + 0.12, d - 0.06, false);
  };

  // Street front
  const front = wallFace(group, 3, 13, 0);
  [-8.6, -5.3, -1.75, 1.75, 5.3, 8.6].forEach((x, i) => {
    addArchedOpening(front, x, baseY, 2.0, 3.9, glassMat, trimMat, 0.28);
    partBox(front, 0.09, 3.9, 0.1, ironMat, x, baseY + 1.95, 0.08, false);
    partBox(front, 2, 0.12, 0.1, ironMat, x, baseY + 2.9, 0.08, false);
    partBox(front, 0.34, 0.5, 0.36, trimMat, x, baseY + 4.05, 0.12, false); // keystone
    const onBalcony = i === 2 || i === 3;
    shutters(front, x, onBalcony ? upperY + 0.05 : upperY + 0.75, onBalcony ? 3 : 2.3, true);
  });
  balcony(front, 0, upperY, 6.4, 1.25);
  for (const x of [-2.6, -0.9, 0.9, 2.6]) partBox(front, 0.26, 0.5, 0.9, trimMat, x, upperY - 0.45, 0.45, false);

  // Side walls of the street block and the wing
  for (const [x, z, rotY, xs] of [
    [-7.5, 7, -Math.PI / 2, [-3.6, 0, 3.6]],
    [13.5, 7, Math.PI / 2, [-3.6, 0, 3.6]],
    [13.5, -10, Math.PI / 2, [-2, 2]],
    [-11.5, -10, -Math.PI / 2, [-2, 2]],
    [1, -14.5, Math.PI, [-9.5, -5.7, -1.9, 1.9, 5.7, 9.5]],
    [13.5, -2, Math.PI / 2, [0]],
  ] as const) {
    const face = wallFace(group, x, z, rotY);
    for (const wx of xs) {
      shutters(face, wx, upperY + 0.75, 2.3);
      shutters(face, wx, baseY + 1.2, 2.3);
    }
  }

  // Side court: door under a pediment, porch balcony on two marble columns
  const court = wallFace(group, -3.5, -2, -Math.PI / 2);
  partBox(court, 1.7, 3.1, 0.1, glassMat, 0, baseY + 1.95, 0.05, false);
  for (const side of [-1, 1]) partBox(court, 0.35, 3.3, 0.26, trimMat, side * 1.02, baseY + 1.95, 0.1, false);
  const openLeaf = partBox(court, 0.85, 3, 0.08, shutterMat, -0.95, baseY + 1.9, 0.5);
  openLeaf.rotation.y = 1.2;
  pediment(court, 0, baseY + 3.75, 2.7);
  for (let i = 0; i < 2; i++) partBox(court, 6.4 + i * 0.6, 0.4 - i * 0.2, 3 + i * 0.4, trimMat, 0, baseY + (0.4 - i * 0.2) / 2, 1.5 + i * 0.2, false);
  for (const x of [-2.7, 2.7]) {
    partBox(court, 0.75, 0.3, 0.75, marbleMat, x, baseY + 0.55, 2.5);
    partCylinder(court, 0.23, 0.29, 3.6, marbleMat, x, baseY + 2.5, 2.5, 14);
    partCylinder(court, 0.36, 0.25, 0.2, marbleMat, x, baseY + 4.35, 2.5, 14);
    partBox(court, 0.75, 0.14, 0.75, marbleMat, x, baseY + 4.5, 2.5);
  }
  partBox(court, 6.3, 0.55, 3, trimMat, 0, baseY + 4.85, 1.5);
  balcony(court, 0, upperY, 6.3, 3);
  for (const x of [-1.6, 1.6]) shutters(court, x, upperY + 0.05, 3);
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: createSignTexture('ATATÜRK EVİ', 'MÜZESİ • MERSİN', '#b8964a', '#2a2118', '#8a6c2e'),
    roughness: 0.35,
    metalness: 0.4,
  });
  partPanel(court, 1.5, 0.75, plaqueMat, 2.0, baseY + 2.2, 0.06);

  // Garden wall with iron railings and a gate, closing the court
  for (const [z, d] of [[3.2, 3.6], [-3.4, 3.4]] as const) {
    partBox(group, 0.4, 0.9, d, stoneMat, -11.4, baseY + 0.45, z);
    for (let i = 0; i < d / 0.25; i++) partBox(group, 0.04, 1.1, 0.04, ironMat, -11.4, baseY + 1.4, z - d / 2 + i * 0.25 + 0.12, false);
    partBox(group, 0.07, 0.07, d, ironMat, -11.4, baseY + 1.9, z, false);
    solid(-11.4, z, 0.5, d, 'Atatürk Evi bahçe duvarı');
  }
  for (const z of [-1.5, 1.2, 5.2]) {
    partBox(group, 0.6, 2.3, 0.6, trimMat, -11.4, baseY + 1.15, z);
    partBox(group, 0.8, 0.18, 0.8, trimMat, -11.4, baseY + 2.35, z);
  }
  partBox(group, 3.6, 0.9, 0.4, stoneMat, -9.4, baseY + 0.45, 5.2);
  solid(-9.4, 5.2, 4, 0.5, 'Atatürk Evi bahçe duvarı');
  addFlagpole(group, -9.6, 3.8, 9, ironMat);
  collapseByMaterial(group);
  return group;
}
