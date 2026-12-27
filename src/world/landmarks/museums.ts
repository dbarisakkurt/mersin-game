import * as THREE from 'three';
import { buildTree } from '../trees';
import { createGrassTexture, createHandwrittenTexture, createLeadDomeMaterial, createLimestoneMaterial, createMonumentSignTexture, createMosqueWindowTexture, createPlazaPavingTexture, createWallLetteringTexture } from '../textures';
import { partBox, partCylinder, partPanel } from '../items/common';
import { addArchedOpening, addMesh, addWall, archFrameGeometry, wallFace } from './parts';
import type { LandmarkBuildContext } from './shared';
import { addBoxCollider } from './shared';
import { litWindows } from '../night';

/**
 * 1. Mersin Arkeoloji Müzesi
 * From photos: a long travertine box whose glazed middle is divided by pairs of
 * black portal frames that rise above the parapet and run back over the roof,
 * with two tiers of louvred sunshades per bay. The solid east block carries the
 * dark lettering and a rough stone slab with a marble figure. Broken columns
 * and carved blocks stand on the lawn in front.
 */
export function buildArkeolojiMuzesi(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  ctx: LandmarkBuildContext
): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);

  // Large sawn slabs, so the stone texture is stretched to twice its usual size.
  const SLAB = 8;
  const travertineMat = createLimestoneMaterial('#e2cfb3', 1, 1);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb9ad9a, roughness: 0.95 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x454b51, roughness: 0.55, metalness: 0.1 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x5b7482,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1,
  });
  const relicMat = new THREE.MeshStandardMaterial({ color: 0xcfc6b6, roughness: 0.9 });
  const grassMat = new THREE.MeshStandardMaterial({ map: createGrassTexture(5, 2), roughness: 0.94 });
  const baseY = 0.24;

  const plaza = partBox(
    group, 58, baseY, 40,
    new THREE.MeshStandardMaterial({ map: createPlazaPavingTexture(10, 7), roughness: 0.82 }),
    0, baseY / 2, 0, false
  );
  plaza.receiveShadow = true;

  // Three masses: solid west end, recessed glazed gallery, solid east block
  addWall(group, 7, 10.2, 21, travertineMat, -23, baseY, -6.5, SLAB);
  addWall(group, 31, 9.8, 18.6, travertineMat, -4, baseY, -7.7, SLAB);
  addWall(group, 15, 11.6, 22.5, travertineMat, 19, baseY, -6.25, SLAB);
  // Set-back plant rooms behind the parapet
  addWall(group, 20, 1.9, 8, roofMat, -5, 10, -10);
  addWall(group, 7, 1.5, 9, roofMat, 17, 11.8, -9);

  // Glazed gallery: glass wall, stone band above it, black frames and sunshades
  const glassZ = 1.7;
  partBox(group, 30.6, 8, 0.1, glassMat, -4, baseY + 4, glassZ, false);
  addWall(group, 31, 1.9, 1.9, travertineMat, -4, 8.2, 2.4, SLAB);
  const bays = [-16.5, -10.25, -4, 2.25, 8.5];
  const frameXs = [-19.3, 11.3, ...bays.slice(0, -1).flatMap((x) => [x + 2.35, x + 3.9])];
  for (const x of frameXs) {
    partBox(group, 0.62, 11.4, 1.5, blackMat, x, baseY + 5.7, 4.1);
    partBox(group, 0.62, 1.0, 9, blackMat, x, baseY + 10.9, -1.1);
  }
  for (const x of bays) {
    for (const y of [2.6, 5.2]) partBox(group, 4.7, 0.09, 0.14, blackMat, x, baseY + y, glassZ + 0.1, false);
    for (const dx of [-1.55, 0, 1.55]) partBox(group, 0.08, 8, 0.14, blackMat, x + dx, baseY + 4, glassZ + 0.1, false);
    for (const y of [4.9, 7.8]) {
      for (let slat = 0; slat < 6; slat++) {
        const blade = partBox(group, 4.9, 0.05, 0.27, blackMat, x, baseY + y - slat * 0.05, 3.7 + slat * 0.36);
        blade.rotation.x = 0.35;
      }
      for (const dx of [-1.6, 1.6]) {
        const arm = partBox(group, 0.07, 0.1, 2.3, blackMat, x + dx, baseY + y - 0.2, 4.55, false);
        arm.rotation.x = 0.13;
      }
    }
  }
  // Glazed bridges between each pair of frames
  for (const x of bays.slice(0, -1)) {
    partBox(group, 0.95, 9.6, 0.1, glassMat, x + 3.125, baseY + 4.8, 3.9, false);
  }

  // East block: lettering, corner window, relief slab and plaques
  const eastFace = 5;
  partPanel(
    group, 12.4, 1.94,
    new THREE.MeshStandardMaterial({
      map: createWallLetteringTexture('MERSİN ARKEOLOJİ MÜZESİ', '#26282b'),
      transparent: true,
      roughness: 0.4,
      metalness: 0.4,
      depthWrite: false,
    }),
    19, 10.1, eastFace + 0.06
  );
  partBox(group, 0.12, 7.2, 1.5, glassMat, 26.5, 6.6, 3.2, false);
  partBox(group, 0.16, 7.4, 0.12, blackMat, 26.52, 6.6, 2.4, false);
  buildReliefSlab(group, 18.2, baseY + 0.7, eastFace);
  partBox(group, 1.1, 0.45, 0.08, blackMat, 22.6, 3.4, eastFace + 0.05, false);
  partBox(group, 1.05, 3.3, 0.32, blackMat, 13.4, baseY + 1.65, eastFace + 0.6);

  // West end: tall window strip and the low glass entrance vestibule
  partBox(group, 1.3, 7.6, 0.12, glassMat, -21.2, 5, 4.05, false);
  const lobbyGlass = new THREE.MeshPhysicalMaterial({
    color: 0x9fb9b8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.45, clearcoat: 1,
  });
  partBox(group, 6, 2.8, 4.4, lobbyGlass, -23.6, baseY + 1.4, 6.2, false);
  partBox(group, 6.5, 0.22, 4.9, blackMat, -23.6, baseY + 2.9, 6.2);
  for (const dx of [-3, -1, 1, 3]) partBox(group, 0.09, 2.8, 0.09, blackMat, -23.6 + dx, baseY + 1.4, 8.4);

  // North side (towards Muğdat Camii): plain stone with a few tall windows
  for (const x of [-15, -9, -3, 3]) partBox(group, 2.2, 5.6, 0.12, glassMat, x, 5, -17.05, false);

  // Lapidarium: broken column shafts on the lawn, carved blocks by the wall
  partBox(group, 30, 0.16, 4.6, grassMat, -8.5, baseY + 0.08, 9.6, false);
  partBox(group, 13.5, 0.16, 2.6, grassMat, 18.6, baseY + 0.08, 8.6, false);
  const addShaft = (x: number, z: number, h: number, lean = 0): void => {
    const shaft = addMesh(group, new THREE.CylinderGeometry(0.38, 0.45, h, 14), relicMat, x, baseY + h / 2 + 0.1, z);
    shaft.rotation.z = lean;
    addBoxCollider(ctx, cx + x, cz + z, 0.95, 0.95, 'Roman Column');
  };
  for (const [x, z, h, lean] of [
    [-21, 11, 1.9, 0.03], [-17.5, 8.6, 1.3, 0], [-14, 10.9, 2.0, 0], [-12.4, 11.2, 2.4, -0.02],
    [-8.6, 8.8, 1.2, 0.05], [-5, 9.4, 3.3, 0], [-3.2, 11.1, 2.1, 0], [-0.8, 8.4, 3.2, 0.02],
    [2.2, 10.8, 2.5, 0], [4.9, 8.8, 1.5, 0], [12.9, 9.2, 1.5, 0], [24.6, 8.7, 2.6, 0],
  ] as const) addShaft(x, z, h, lean);
  // Round basin, weathered lion and a garlanded sarcophagus
  addMesh(group, new THREE.CylinderGeometry(0.95, 0.82, 1.1, 16), relicMat, 15.4, 0.95, 8.6);
  const lion = new THREE.DodecahedronGeometry(0.75, 0).scale(1.35, 0.85, 0.8);
  addMesh(group, lion, relicMat, 18, 0.95, 8.7);
  addMesh(group, new THREE.DodecahedronGeometry(0.42, 0), relicMat, 18.8, 1.5, 8.8);
  addWall(group, 3.4, 0.95, 1.15, relicMat, 21.5, 0.4, 8.6);
  addWall(group, 3.7, 0.16, 1.4, relicMat, 21.5, 1.35, 8.6);
  for (const dx of [-1.1, 0, 1.1]) {
    const garland = new THREE.TorusGeometry(0.42, 0.09, 5, 10, Math.PI).rotateZ(Math.PI);
    addMesh(group, garland, relicMat, 21.5 + dx, 1.2, 9.2, false);
  }
  addBoxCollider(ctx, cx + 18.6, cz + 8.6, 9.4, 1.9, 'Sarcophagus');

  // Rose bushes, bollard lights and slatted benches along the path
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x47663a, roughness: 0.92 });
  const roseMat = new THREE.MeshStandardMaterial({ color: 0xf4efe9, roughness: 0.8 });
  for (const [x, z] of [[-22.4, 9], [-16, 10.8], [-10.4, 9], [0.8, 11], [5.6, 10.8], [14, 9.1]] as const) {
    addMesh(group, new THREE.IcosahedronGeometry(0.6, 1).scale(1.2, 0.75, 1), leafMat, x, 0.75, z);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + x;
      addMesh(group, new THREE.IcosahedronGeometry(0.1, 0), roseMat, x + Math.cos(a) * 0.5, 1.05, z + Math.sin(a) * 0.42, false);
    }
  }
  for (const x of [-20, -11, -2, 7, 16, 25]) partBox(group, 0.26, 1.0, 0.26, blackMat, x, baseY + 0.5, 12.6);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x8b5e34, roughness: 0.85 });
  for (const x of [-19.5, -13.2, -6.8]) {
    for (let slat = 0; slat < 3; slat++) partBox(group, 1.9, 0.06, 0.14, benchMat, x, 0.72, 6.4 + slat * 0.18);
    partBox(group, 1.9, 0.4, 0.06, benchMat, x, 1.05, 6.24);
    for (const dx of [-0.8, 0.8]) partBox(group, 0.08, 0.5, 0.5, blackMat, x + dx, 0.48, 6.5, false);
  }

  scene.add(group);
  addBoxCollider(ctx, cx, cz - 6.4, 53.4, 22.8, 'Mersin Arkeoloji Müzesi', '#d8cfbe');
  addBoxCollider(ctx, cx - 23.6, cz + 6.2, 6.2, 4.6, 'Mersin Arkeoloji Müzesi');
}

/** Rough dark stone slab with a draped marble figure, hung on the museum wall. */
function buildReliefSlab(parent: THREE.Group, x: number, baseY: number, wallZ: number): void {
  const height = 7.6;
  const slab = new THREE.BoxGeometry(3.1, height, 0.7, 7, 16, 1);
  const position = slab.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
    const bump = Math.sin(px * 4.1 + py * 2.7) * 0.09 + Math.sin(py * 5.3 - px * 3.1) * 0.08;
    if (pz > 0) position.setZ(i, pz + bump);
    if (Math.abs(px) > 1.5) position.setX(i, px + Math.sin(py * 7.3) * 0.045);
  }
  slab.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5b5046, roughness: 0.95 });
  addMesh(parent, slab, rockMat, x, baseY + height / 2, wallZ + 0.3);

  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xded6c4, roughness: 0.6 });
  const figure = new THREE.Group();
  figure.position.set(x, baseY + 3, wallZ + 0.78);
  parent.add(figure);
  const profile = [[0.02, 0], [0.42, 0.02], [0.36, 0.7], [0.4, 1.25], [0.27, 1.75], [0.36, 2.2], [0.13, 2.42], [0.11, 2.55]];
  const robe = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12).scale(1, 1, 0.6);
  addMesh(figure, robe, marbleMat, 0, 0, 0);
  addMesh(figure, new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1.2, 1), marbleMat, 0, 2.75, 0.02);
  for (const dx of [-0.2, 0, 0.2]) {
    const fold = partBox(figure, 0.05, 1.5, 0.08, marbleMat, dx, 0.85, 0.22, false);
    fold.rotation.z = dx * 0.3;
  }
  // One hand raised to the veil, the other across the waist
  const raised = partCylinder(figure, 0.07, 0.09, 0.8, marbleMat, -0.38, 2.4, 0.08, 7);
  raised.rotation.z = 0.35;
  const bent = partCylinder(figure, 0.07, 0.09, 0.7, marbleMat, 0.12, 1.75, 0.26, 7);
  bent.rotation.z = 1.2;
}

/**
 * 2. Muğdat Camii (Hz. Mikdat Camii)
 * From photos: a long two-storey stone block with rows of dark round-arched
 * windows, small pale domes along the roof edge and one brown, seamed central
 * dome. Six equal white fluted minarets (81 m, three balconies each) in two
 * rows of three dwarf the building; everything is built at about 0.7 scale.
 */
export function buildMugdatCamii(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  ctx: LandmarkBuildContext
): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);

  const stoneMat = createLimestoneMaterial('#ddd6c8', 1, 1);
  const stoneTrimMat = createLimestoneMaterial('#f3eee4', 1, 1);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1eee7, roughness: 0.7, flatShading: true });
  const domeMat = createLeadDomeMaterial(['#a58a76', '#8d7362', '#6f5a4d'], 0.12);
  const smallDomeMat = new THREE.MeshStandardMaterial({ color: 0xb9ad9b, roughness: 0.7 });
  const leadMat = new THREE.MeshStandardMaterial({ color: 0x7d858c, roughness: 0.5, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b84a, roughness: 0.22, metalness: 0.9 });
  const marbleMat = new THREE.MeshStandardMaterial({
    map: createPlazaPavingTexture(10, 10),
    roughness: 0.65,
    metalness: 0.08,
  });
  const winMat = new THREE.MeshStandardMaterial({ map: createMosqueWindowTexture(), roughness: 0.28 });
  const darkGlassMat = litWindows(new THREE.MeshStandardMaterial({ color: 0x46586a, roughness: 0.2, metalness: 0.1 }), 0.5);
  const redStoneMat = new THREE.MeshStandardMaterial({ color: 0xa8503f, roughness: 0.8 });
  const woodPortalMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.72 });

  const baseY = 0.26;
  partBox(group, 58, baseY, 66, marbleMat, 0, baseY / 2, 0, false);

  const addAlem = (x: number, y: number, z: number, scale = 1): void => {
    partCylinder(group, 0.05 * scale, 0.1 * scale, 2.8 * scale, goldMat, x, y + 1.4 * scale, z, 6);
    for (const [oy, r] of [[0.45, 0.34], [1.2, 0.26], [1.9, 0.18]]) {
      addMesh(group, new THREE.SphereGeometry(r * scale, 8, 6), goldMat, x, y + oy * scale, z, false);
    }
    const crescent = new THREE.TorusGeometry(0.42 * scale, 0.08 * scale, 6, 12, Math.PI * 1.45).rotateZ(Math.PI * 0.78);
    addMesh(group, crescent, goldMat, x, y + 3.1 * scale, z, false);
  };
  const addDome = (r: number, squash: number, mat: THREE.Material, x: number, y: number, z: number, segments = 14): void => {
    const dome = new THREE.SphereGeometry(r, segments, Math.ceil(segments / 2), 0, Math.PI * 2, 0, Math.PI / 2);
    addMesh(group, dome.scale(1, squash, 1), mat, x, y, z);
  };

  // --- Prayer hall: two storeys, 34 × 36, south of the courtyard ---
  const hallZ = 8;
  const hallW = 34;
  const hallD = 36;
  const hallH = 10.6;
  const roofY = baseY + hallH;
  addWall(group, hallW, hallH, hallD, stoneMat, 0, baseY, hallZ);
  for (const [y, h, out] of [[0, 0.7, 0.5], [5.1, 0.35, 0.5], [hallH - 0.1, 0.55, 1.1]]) {
    addWall(group, hallW + out, h, hallD + out, stoneTrimMat, 0, baseY + y, hallZ);
  }
  const addWindowRows = (face: THREE.Group, xs: number[], rows: Array<[number, number]>): void => {
    for (const x of xs) {
      for (const [y, h] of rows) addArchedOpening(face, x, baseY + y, 1.35, h, darkGlassMat, stoneTrimMat, 0.2);
    }
  };
  const HALL_ROWS: Array<[number, number]> = [[1.3, 3], [6.2, 3]];
  const spaced = (count: number, step: number): number[] =>
    Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * step);
  addWindowRows(wallFace(group, 0, hallZ + hallD / 2, 0), spaced(9, 3.2), HALL_ROWS);
  for (const side of [-1, 1]) {
    const face = wallFace(group, (side * hallW) / 2, hallZ, (side * Math.PI) / 2);
    addWindowRows(face, spaced(10, 3.2).filter((x) => Math.abs(x) > 2), HALL_ROWS);
    addWindowRows(face, spaced(2, 3.2), [HALL_ROWS[1]]);
    addSidePorch(face);
  }

  // Side entrances: columned porch with a striped red-and-white arch
  function addSidePorch(face: THREE.Group): void {
    partBox(face, 6.4, 0.5, 3.6, stoneTrimMat, 0, baseY + 0.25, 1.8);
    partBox(face, 7.2, 0.25, 4.2, stoneTrimMat, 0, baseY + 0.12, 2.1);
    partBox(face, 2.2, 3.3, 0.16, woodPortalMat, 0, baseY + 2.1, 0.1, false);
    for (const x of [-2.6, 2.6]) partCylinder(face, 0.2, 0.24, 2.9, stoneTrimMat, x, baseY + 1.95, 3.2);
    const wedges = 11;
    for (let i = 0; i < wedges; i++) {
      const a = ((i + 0.5) / wedges) * Math.PI;
      const wedge = new THREE.BoxGeometry(0.7, 0.66, 0.5).rotateZ(a);
      addMesh(face, wedge, i % 2 ? redStoneMat : stoneTrimMat, Math.cos(a) * 2.35, baseY + 3.3 + Math.sin(a) * 1.25, 3.2);
    }
    partBox(face, 6.2, 0.4, 3.7, stoneTrimMat, 0, baseY + 5.05, 1.85);
    addMesh(
      face,
      new THREE.SphereGeometry(1.7, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1),
      smallDomeMat, 0, baseY + 5.25, 1.85
    );
  }

  // Small pale domes around the roof edge
  const addRoofDome = (x: number, z: number): void => {
    partCylinder(group, 2.35, 2.45, 0.7, stoneTrimMat, x, roofY + 0.7, z, 14);
    addDome(2.25, 0.72, smallDomeMat, x, roofY + 1.05, z);
  };
  for (const offset of spaced(6, 5.3)) {
    for (const side of [-1, 1]) addRoofDome(side * 14, hallZ + offset);
  }
  for (const x of spaced(4, 5.3)) {
    for (const side of [-1, 1]) addRoofDome(x, hallZ + side * 15);
  }

  // Raised centre, semi-domes, windowed drum and the brown main dome
  const centreY = roofY + 2.7;
  addWall(group, 21, 2.7, 21, stoneMat, 0, roofY, hallZ);
  addWall(group, 21.6, 0.35, 21.6, stoneTrimMat, 0, centreY - 0.2, hallZ);
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    addDome(4.6, 0.66, smallDomeMat, dx * 9.3, centreY, hallZ + dz * 9.3, 18);
  }
  const drumR = 9;
  const drumH = 2.9;
  partCylinder(group, drumR, drumR + 0.2, drumH, stoneMat, 0, centreY + drumH / 2, hallZ, 32);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const face = wallFace(group, Math.sin(a) * (drumR + 0.1), hallZ + Math.cos(a) * (drumR + 0.1), a);
    partPanel(face, 1.15, 2.0, winMat, 0, centreY + 1.55, 0.06);
    const b = a + Math.PI / 20;
    const rib = wallFace(group, Math.sin(b) * drumR, hallZ + Math.cos(b) * drumR, b);
    partBox(rib, 0.55, drumH + 0.1, 0.7, stoneTrimMat, 0, centreY + drumH / 2, 0.1);
  }
  partCylinder(group, drumR + 0.55, drumR + 0.55, 0.35, stoneTrimMat, 0, centreY + drumH + 0.1, hallZ, 32);
  addDome(drumR + 0.15, 0.82, domeMat, 0, centreY + drumH + 0.25, hallZ, 40);
  addAlem(0, centreY + drumH + 7.5, hallZ, 0.9);
  // Weight turrets with pointed lead caps on the corners of the centre block
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [x, z] = [sx * 9.4, hallZ + sz * 9.4];
      partCylinder(group, 0.95, 1.05, 3.4, stoneTrimMat, x, centreY + 1.7, z, 8);
      addMesh(group, new THREE.ConeGeometry(1.15, 1.7, 8), smallDomeMat, x, centreY + 4.2, z);
      addAlem(x, centreY + 4.9, z, 0.28);
    }
  }

  // --- Six equal minarets: hall corners and the two courtyard corners ---
  const minaretH = 57;
  const addMinaret = (x: number, z: number): void => {
    addWall(group, 3.7, 9.2, 3.7, stoneMat, x, baseY, z);
    addWall(group, 4.0, 0.5, 4.0, stoneTrimMat, x, baseY + 9.1, z);
    // Square pedestal tapering into the shaft
    const taper = new THREE.CylinderGeometry(1.12, 2.5, 3.6, 4, 1).rotateY(Math.PI / 4);
    addMesh(group, taper, whiteMat, x, baseY + 11.4, z);
    const shaftTop = minaretH * 0.84;
    const levels = [13, minaretH * 0.5, minaretH * 0.625, minaretH * 0.75, shaftTop];
    // Each stage is slightly thinner; few flat-shaded sides read as fluting.
    for (let i = 0; i < levels.length - 1; i++) {
      const h = levels[i + 1] - levels[i];
      partCylinder(group, 1.02 - i * 0.07, 1.06 - i * 0.07, h, whiteMat, x, baseY + levels[i] + h / 2, z, 14);
    }
    for (const y of levels.slice(1, 4)) {
      for (const [dy, r] of [[-1.25, 1.12], [-0.85, 1.32], [-0.45, 1.52]]) {
        partCylinder(group, r + 0.16, r - 0.12, 0.42, whiteMat, x, baseY + y + dy, z, 14);
      }
      partCylinder(group, 1.72, 1.72, 0.18, whiteMat, x, baseY + y - 0.15, z, 14);
      const parapet = new THREE.CylinderGeometry(1.66, 1.66, 0.95, 14, 1, true);
      addMesh(group, parapet, parapetMat, x, baseY + y + 0.4, z);
      partBox(group, 0.6, 1.5, 2.0, darkGlassMat, x, baseY + y + 0.75, z, false);
    }
    const coneH = minaretH - shaftTop;
    partCylinder(group, 0.98, 0.98, 0.3, whiteMat, x, baseY + shaftTop + 0.1, z, 14);
    addMesh(group, new THREE.ConeGeometry(0.95, coneH, 14), leadMat, x, baseY + shaftTop + coneH / 2 + 0.2, z);
    addAlem(x, baseY + minaretH, z, 0.5);
    addBoxCollider(ctx, cx + x, cz + z, 4, 4, 'Muğdat Camii Minare');
  };
  const parapetMat = whiteMat.clone();
  parapetMat.side = THREE.DoubleSide;
  for (const x of [-18.6, 18.6]) {
    for (const z of [hallZ + 18.4, hallZ - 18.4, -28]) addMinaret(x, z);
  }

  // --- Courtyard: windowed outer walls with domed arcades inside ---
  const wallH = 6.4;
  const courtFrontZ = -28;
  const courtDepth = hallZ - hallD / 2 - courtFrontZ;
  const courtMidZ = courtFrontZ + courtDepth / 2;
  for (const side of [-1, 1]) {
    addWall(group, 0.8, wallH, courtDepth, stoneMat, side * 17, baseY, courtMidZ);
    addWall(group, 1.3, 0.4, courtDepth, stoneTrimMat, side * 17, baseY + wallH, courtMidZ);
    addWindowRows(wallFace(group, side * 17.4, courtMidZ, (side * Math.PI) / 2), spaced(4, 3.2), [[1.7, 3.2]]);
    addWall(group, 14, wallH, 0.8, stoneMat, side * 10, baseY, courtFrontZ);
    addWall(group, 14, 0.4, 1.3, stoneTrimMat, side * 10, baseY + wallH, courtFrontZ);
    const front = wallFace(group, side * 9.6, courtFrontZ - 0.4, Math.PI);
    if (side > 0) addWindowRows(front, spaced(3, 3.4), [[1.7, 3.2]]);
    else {
      // Atatürk's words in white marble, to be read from GMK Bulvarı
      partBox(front, 11.8, 4.5, 0.1, stoneTrimMat, 0, baseY + 3.3, 0.05);
      partPanel(front, 11.4, 4.1, new THREE.MeshStandardMaterial({ map: createHandwrittenTexture('Hayatta en hakiki', 'mürşit ilimdir', 'K. Atatürk'), roughness: 0.4 }), 0, baseY + 3.3, 0.12);
    }
    addBoxCollider(ctx, cx + side * 17, cz + courtMidZ, 0.9, courtDepth, 'Muğdat Camii Avlu');
    addBoxCollider(ctx, cx + side * 10, cz + courtFrontZ, 14, 0.9, 'Muğdat Camii Avlu');
  }
  const addArcadeBay = (x: number, z: number, openX: number, openZ: number): void => {
    // Column on the courtyard side, slab and small dome over the bay
    partBox(group, 4.2, 0.4, 4.2, stoneTrimMat, x, baseY + 5.2, z);
    addDome(1.75, 0.7, smallDomeMat, x, baseY + 5.4, z, 12);
    const along = openZ !== 0;
    const face = wallFace(group, x + openX * 2, z + openZ * 2, along ? 0 : Math.PI / 2);
    for (const end of [-2.05, 2.05]) partCylinder(face, 0.18, 0.21, 3.3, stoneTrimMat, end, baseY + 1.65, 0, 8);
    addMesh(face, archFrameGeometry(3.5, 4.75, 0.3, 0.34, 1.5, 8), stoneTrimMat, 0, baseY, -0.17);
  };
  for (const z of [-24.8, -20.6]) {
    addArcadeBay(-14.4, z, 1, 0);
    addArcadeBay(14.4, z, -1, 0);
  }
  for (const x of spaced(7, 4.2)) addArcadeBay(x, -12.4, 0, -1);

  // Taç Kapı: tall stone portal, open at the gate
  for (const side of [-1, 1]) addWall(group, 1.7, 8.2, 2.6, stoneTrimMat, side * 2.5, baseY, courtFrontZ);
  addWall(group, 6.7, 3.2, 2.6, stoneTrimMat, 0, baseY + 5, courtFrontZ);
  addWall(group, 7.3, 0.5, 3.1, stoneTrimMat, 0, baseY + 8.1, courtFrontZ);
  const portalFace = wallFace(group, 0, courtFrontZ - 1.3, Math.PI);
  addMesh(portalFace, archFrameGeometry(3.3, 4.95, 0.3, 0.25), stoneTrimMat, 0, baseY, 0);
  partPanel(
    portalFace, 4.6, 0.86,
    new THREE.MeshStandardMaterial({
      map: createMonumentSignTexture('MUĞDAT CAMİİ', '', '#1b3634', '#f4efe4', '#e6b84a'),
      roughness: 0.4,
    }),
    0, baseY + 6.6, 0.05
  );
  // Open door leaves folded back inside the gate
  for (const side of [-1, 1]) partBox(group, 0.12, 4.6, 1.5, woodPortalMat, side * 1.6, baseY + 2.3, courtFrontZ + 1.9);
  // Main door of the prayer hall
  const hallFace = wallFace(group, 0, hallZ - hallD / 2, Math.PI);
  addArchedOpening(hallFace, 0, baseY, 2.8, 4.4, woodPortalMat, stoneTrimMat, 0.35);

  // Şadırvan: octagonal ablution fountain under a dome
  const sadZ = -20;
  partCylinder(group, 2.1, 2.3, 0.95, marbleMat, 0, baseY + 0.47, sadZ, 8);
  partCylinder(
    group, 1.75, 1.75, 0.1,
    new THREE.MeshStandardMaterial({ color: 0x167d8e, roughness: 0.12, metalness: 0.4 }),
    0, baseY + 0.98, sadZ, 16
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    partCylinder(group, 0.12, 0.14, 3.1, stoneTrimMat, Math.cos(a) * 2.6, baseY + 1.55, sadZ + Math.sin(a) * 2.6, 8);
  }
  partCylinder(group, 3.1, 3.1, 0.35, stoneTrimMat, 0, baseY + 3.2, sadZ, 8);
  addDome(2.6, 0.75, smallDomeMat, 0, baseY + 3.35, sadZ, 16);
  addAlem(0, baseY + 5.2, sadZ, 0.3);
  addBoxCollider(ctx, cx, cz + sadZ, 5.2, 5.2, 'Şadırvan');

  // Brass-and-glass courtyard lanterns around the revak
  const lampMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2c2b28,
    roughness: 0.5,
    metalness: 0.55,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffc46b,
    emissiveIntensity: 0.9,
    roughness: 0.35,
  });
  for (const [lx, lz] of [
    [-20, -27],
    [20, -27],
    [-20, 27],
    [20, 27],
  ] as const) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.4, 8), lampMetalMat);
    pole.position.set(lx, 1.96, lz);
    group.add(pole);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.52), lampGlowMat);
    lantern.position.set(lx, 3.96, lz);
    group.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.34, 4), lampMetalMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(lx, 4.47, lz);
    group.add(cap);
  }

  // Name sign facing the museum; on the GMK side the portal carries the name
  partBox(group, 11.6, 2.0, 0.4, stoneTrimMat, 0, 1.5, 30.5);
  partPanel(
    group, 11.2, 1.8,
    new THREE.MeshStandardMaterial({
      map: createMonumentSignTexture('Muğdat Camii', '', '#1b3634', '#f4efe4', '#e6b84a'),
      roughness: 0.4,
    }),
    0, 1.5, 30.72
  );

  for (const sx of [-24, 24]) {
    for (const sz of [-23, -8, 8, 23]) {
      const at = { x: cx + sx, z: cz + sz };
      group.add(buildTree('cypress', sx, 0.2, sz, { scale: 1.25, colliders: ctx.colliders, colliderAt: at }));
    }
  }

  scene.add(group);

  addBoxCollider(ctx, cx, cz + hallZ, hallW + 1, hallD + 1, 'Muğdat Camii', '#d7ceb8');
}
