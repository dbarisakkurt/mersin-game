import * as THREE from 'three';
import { mergedMesh, translated } from '../geometry';
import { createSignTexture } from '../textures';
import { createTextTexture, partBox, partCylinder, partPanel, twoSidedSign } from '../items/common';
import { addMesh } from './parts';
import type { LandmarkBuildContext } from './shared';
import { addBoxCollider } from './shared';
import { litWindows } from '../night';

/**
 * Track layout behind Mersin Garı, in metres from the station centre with -z
 * towards the tracks. Mersin is a terminus: every line ends at a buffer stop
 * beside the station, and the other end runs into the engine shed.
 */
export const RAILWAY = {
  /** Centre lines: two passenger tracks and the freight track. */
  tracks: [-24.1, -28.3, -38.4],
  xStart: -50,
  xEnd: 158,
  /** Widest vehicle on the tracks, half its width. */
  trainHalfWidth: 1.45,
  platforms: [
    { number: 1, z: -19.5, depth: 5.4 },
    { number: 2, z: -33, depth: 5.4 },
  ],
  platformX: { min: -50, max: 62 },
  platformHeight: 0.6,
  /** Paved end joining the platforms behind the buffer stops. */
  concourse: { minX: -60, maxX: -50, minZ: -41, maxZ: -16.8 },
  shed: { minX: 146, maxX: 180, minZ: -42, maxZ: -20.5 },
} as const;

/** Floor height of the platforms at a point relative to the station centre. */
export function platformHeightAt(x: number, z: number): number {
  const { platforms, platformX, platformHeight, concourse } = RAILWAY;
  if (x >= concourse.minX && x <= concourse.maxX && z >= concourse.minZ && z <= concourse.maxZ) return platformHeight;
  if (x < platformX.min || x > platformX.max) return 0;
  return platforms.some((platform) => Math.abs(z - platform.z) <= platform.depth / 2) ? platformHeight : 0;
}

const TRAIN_FLOOR = 1.05;

/** One car of the white, blue and red TCDD railcar, centred on x with its cab at -x when `cab`. */
function addRailcar(group: THREE.Group, mats: RailMaterials, x: number, z: number, cab: -1 | 0 | 1): void {
  const length = 16.6;
  const half = length / 2;
  const width = RAILWAY.trainHalfWidth * 2;
  // Rounded cross-section, extruded along the track
  const section = (inset: number, bottom: number, top: number): THREE.Shape => {
    const w = width / 2 - inset;
    const shape = new THREE.Shape();
    shape.moveTo(-w, bottom);
    shape.lineTo(w, bottom);
    shape.lineTo(w, top - 0.75);
    shape.quadraticCurveTo(w, top, w - 0.75, top);
    shape.lineTo(-w + 0.75, top);
    shape.quadraticCurveTo(-w, top, -w, top - 0.75);
    return shape;
  };
  const bodyLength = cab === 0 ? length : length - 1.5;
  const bodyX = x + (cab === 0 ? 0 : -cab * 0.75);
  const body = new THREE.ExtrudeGeometry(section(0, 0.95, 4.15), { depth: bodyLength, bevelEnabled: false, curveSegments: 4 });
  addMesh(group, body.rotateY(Math.PI / 2), mats.white, bodyX - bodyLength / 2, 0, z);
  for (const side of [-1, 1]) {
    const face = z + side * (width / 2 + 0.012);
    partBox(group, bodyLength, 0.95, 0.03, mats.glass, bodyX, 2.75, face, false);
    partBox(group, bodyLength, 0.3, 0.03, mats.blue, bodyX, 1.35, face, false);
    partBox(group, bodyLength, 0.12, 0.03, mats.red, bodyX, 1.62, face, false);
    for (let i = 0; i < 6; i++) partBox(group, 0.16, 0.95, 0.05, mats.white, bodyX - bodyLength / 2 + 1 + i * 2.55, 2.75, face, false);
    for (const dx of [-3.9, 3.9]) {
      partBox(group, 1.45, 2.3, 0.05, mats.blue, bodyX + dx, 2.2, face + side * 0.012, false);
      for (const leaf of [-0.34, 0.34]) partBox(group, 0.46, 1.1, 0.05, mats.glass, bodyX + dx + leaf, 2.65, face + side * 0.03, false);
    }
  }
  if (cab !== 0) {
    // Sloping nose: a shorter, lower copy of the section with the big windscreen
    const nose = new THREE.ExtrudeGeometry(section(0.02, 0.8, 4.05), {
      depth: 0.7, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.55, bevelOffset: -0.55, bevelSegments: 4, curveSegments: 4,
    });
    addMesh(group, nose.rotateY((cab * Math.PI) / 2), mats.white, x + cab * (half - 1.55), 0, z);
    const front = x + cab * (half + 0.02);
    partBox(group, 0.08, 1.15, 1.9, mats.glass, front - cab * 0.06, 2.75, z, false).rotation.z = cab * 0.12;
    partBox(group, 0.06, 0.34, 1.9, mats.blue, front - cab * 0.03, 1.72, z, false);
    partBox(group, 0.06, 0.13, 1.9, mats.red, front - cab * 0.02, 1.95, z, false);
    for (const side of [-1, 1]) {
      partCylinder(group, 0.12, 0.12, 0.08, mats.lamp, front, 1.42, z + side * 0.72, 10).rotation.z = Math.PI / 2;
      partCylinder(group, 0.1, 0.1, 0.08, mats.red, front, 1.42, z + side * 0.42, 10).rotation.z = Math.PI / 2;
    }
    partBox(group, 0.35, 0.3, 0.5, mats.dark, front - cab * 0.15, 0.95, z, false);
  }
  partBox(group, 9.5, 0.5, 2.3, mats.dark, x, 0.95, z, false);
  for (const bx of [-5.6, 5.6]) {
    partBox(group, 3, 0.35, 2.1, mats.dark, x + bx, 0.95, z, false);
    for (const wheel of [-0.95, 0.95]) {
      partCylinder(group, 0.4, 0.4, 1.7, mats.dark, x + bx + wheel, TRAIN_FLOOR - 0.08, z, 12).rotation.x = Math.PI / 2;
    }
  }
  for (const rx of [-4, 3.2]) partBox(group, 3.4, 0.28, 1.5, mats.grey, x + rx, 4.22, z, false);
}

interface RailMaterials {
  white: THREE.Material;
  blue: THREE.Material;
  red: THREE.Material;
  glass: THREE.Material;
  dark: THREE.Material;
  grey: THREE.Material;
  lamp: THREE.Material;
}

/** Tracks, platforms, passenger trains, overhead line and engine shed of the Gar. */
export function buildRailway(group: THREE.Group, cx: number, cz: number, ctx: LandmarkBuildContext): void {
  const mats: RailMaterials = {
    white: new THREE.MeshStandardMaterial({ color: 0xf0f2f2, roughness: 0.35, metalness: 0.1 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1f4a86, roughness: 0.4 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc22a30, roughness: 0.4 }),
    glass: litWindows(new THREE.MeshStandardMaterial({ color: 0x1b2730, roughness: 0.12, metalness: 0.4 }), 0.6),
    dark: new THREE.MeshStandardMaterial({ color: 0x2b2e31, roughness: 0.75, metalness: 0.2 }),
    grey: new THREE.MeshStandardMaterial({ color: 0xa9b0b4, roughness: 0.6, metalness: 0.2 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffedbb, emissiveIntensity: 0.9 }),
  };
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x77706a, roughness: 1 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.95 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x8f8a86, roughness: 0.35, metalness: 0.75 });
  const pavingMat = new THREE.MeshStandardMaterial({ color: 0xb9b5ab, roughness: 0.9 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.8 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe9bf37, roughness: 0.75 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x4a5a64, roughness: 0.45, metalness: 0.5 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  const { tracks, xStart, xEnd, platforms, platformX, platformHeight: deck, concourse, shed } = RAILWAY;

  // Ballast, concrete sleepers and rails
  const length = xEnd - xStart;
  const centreX = (xStart + xEnd) / 2;
  const sleepers: THREE.BufferGeometry[] = [];
  tracks.forEach((tz, i) => {
    partBox(group, length, 0.3, 3.7, ballastMat, centreX, 0.15, tz, false);
    for (const side of [-1, 1]) {
      const rail = partBox(group, length, 0.18, 0.11, railMat, centreX, 0.47, tz + side * 0.72, false);
      rail.name = `gar-track-rail-${i + 1}-${side}`;
    }
    for (let x = xStart + 0.6; x < xEnd; x += 1.25) sleepers.push(translated(new THREE.BoxGeometry(0.3, 0.14, 2.5), x, 0.33, tz));
    // Buffer stop: red beam on a braced frame
    const stopX = xStart + 1.1;
    partBox(group, 0.35, 0.42, 2.5, mats.red, stopX, 1.15, tz);
    for (const side of [-1, 1]) {
      partCylinder(group, 0.22, 0.22, 0.3, mats.dark, stopX + 0.3, 1.15, tz + side * 0.86, 10).rotation.z = Math.PI / 2;
      partBox(group, 0.24, 0.95, 0.24, steelMat, stopX - 0.05, 0.75, tz + side * 0.72);
      partBox(group, 0.95, 0.16, 0.16, steelMat, stopX - 0.4, 0.75, tz + side * 0.72).rotation.z = 0.9;
    }
  });
  const sleeperMesh = mergedMesh(sleepers, sleeperMat);
  if (sleeperMesh) group.add(sleeperMesh);

  // Platforms, joined behind the buffer stops
  const concourseDepth = concourse.maxZ - concourse.minZ;
  const concourseZ = (concourse.maxZ + concourse.minZ) / 2;
  partBox(group, concourse.maxX - concourse.minX, deck, concourseDepth, pavingMat, (concourse.minX + concourse.maxX) / 2, deck / 2, concourseZ, false);
  // Sloped stone block facing the ends of the tracks, as in the station photos
  for (const tz of tracks) {
    const block = new THREE.CylinderGeometry(1.5, 2.2, 1.3, 4, 1).rotateY(Math.PI / 4);
    addMesh(group, block, stoneMat, concourse.maxX - 2, deck + 0.65, tz);
  }
  const platformLength = platformX.max - platformX.min;
  const platformCentre = (platformX.max + platformX.min) / 2;
  for (const { number, z, depth } of platforms) {
    partBox(group, platformLength, deck, depth, pavingMat, platformCentre, deck / 2, z, false);
    // Platform 1 touches the station side; platform 2 has a track on both sides
    for (const side of number === 1 ? [-1] : [-1, 1]) {
      const edge = z + side * (depth / 2);
      partBox(group, platformLength, 0.1, 0.35, edgeMat, platformCentre, deck + 0.01, edge - side * 0.175, false);
      partBox(group, platformLength, 0.02, 0.32, yellowMat, platformCentre, deck + 0.02, edge - side * 0.95, false);
    }
    // Canopy on a single row of posts, narrower than the platform
    const roof = { from: -40, to: 52 };
    const roofX = (roof.from + roof.to) / 2;
    for (const side of [-1, 1]) {
      partBox(group, roof.to - roof.from, 0.14, 2.45, edgeMat, roofX, 4.95, z + side * 1.2).rotation.x = -side * 0.12;
      partBox(group, roof.to - roof.from, 0.3, 0.1, mats.blue, roofX, 5.06, z + side * 2.42, false);
    }
    for (let x = roof.from + 4; x < roof.to; x += 12) {
      partCylinder(group, 0.13, 0.17, 4.2, steelMat, x, deck + 2.1, z, 10);
      partBox(group, 0.16, 0.16, 4.2, steelMat, x, 4.72, z, false);
      partBox(group, 1.2, 0.06, 0.3, mats.lamp, x + 6, 4.72, z, false);
    }
    for (let x = roof.from + 10; x < roof.to; x += 24) {
      partBox(group, 2.4, 0.09, 0.5, woodMat, x, deck + 0.46, z);
      partBox(group, 2.4, 0.4, 0.07, woodMat, x, deck + 0.78, z - 0.24, false);
      for (const lx of [-0.95, 0.95]) partBox(group, 0.09, 0.44, 0.44, steelMat, x + lx, deck + 0.22, z, false);
    }
    // Hanging name board and the blue-and-white number sign at the end
    const nameMat = twoSidedSign(createSignTexture('MERSİN', `PERON ${number} • ADANA YÖNÜ`, '#1f4a86', '#ffffff', '#ffffff'), 0.45);
    const board = partPanel(group, 6.4, 1, nameMat, number === 1 ? -14 : 14, 4.05, z);
    board.name = `peron-${number}-sign`;
    const postX = concourse.maxX - 1.2;
    const postZ = z;
    partCylinder(group, 0.08, 0.08, 2.5, mats.blue, postX, deck + 1.25, postZ, 8);
    partBox(group, 1.15, 0.85, 1.15, edgeMat, postX, deck + 2.75, postZ);
    const numberMat = new THREE.MeshStandardMaterial({
      map: createTextTexture([{ text: 'PERON', size: 62, color: '#1f4a86' }, { text: String(number), size: 130, color: '#1f4a86' }], '#f4f6f8', '#1f4a86', 320, 240),
      roughness: 0.5,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      partPanel(group, 1.1, 0.8, numberMat, postX + Math.sin(a) * 0.585, deck + 2.75, postZ + Math.cos(a) * 0.585, a);
    }
  }

  // Passenger trains: three cars at platform 1, two at platform 2
  const trains = [
    { z: tracks[0], from: -46.5, cars: 3 },
    { z: tracks[1], from: 4, cars: 2 },
  ];
  for (const { z, from, cars } of trains) {
    for (let i = 0; i < cars; i++) {
      addRailcar(group, mats, from + 8.3 + i * 17, z, i === 0 ? -1 : i === cars - 1 ? 1 : 0);
      if (i > 0) partBox(group, 0.5, 2.5, 2, mats.dark, from + i * 17 - 0.2, 2.5, z, false);
    }
    const span = cars * 17;
    addBoxCollider(ctx, cx + from + span / 2, cz + z, span, RAILWAY.trainHalfWidth * 2, 'TCDD train');
  }

  // Overhead line on portals that stand clear of platforms and tracks
  const portalSouth = -16.4;
  const portalNorth = -41.8;
  for (let x = -34; x <= 134; x += 28) {
    for (const z of [portalSouth, portalNorth]) partBox(group, 0.3, 8, 0.3, steelMat, x, 4, z);
    for (const y of [7.2, 7.9]) partBox(group, 0.16, 0.16, portalSouth - portalNorth, steelMat, x, y, (portalSouth + portalNorth) / 2, false);
    for (const tz of tracks) partBox(group, 0.08, 1.1, 0.08, steelMat, x, 6.6, tz, false);
  }
  for (const tz of tracks) partBox(group, length - 20, 0.04, 0.04, mats.dark, centreX, 6.05, tz, false);

  // Engine shed (cer atölyesi) that closes the far end of the line
  const shedW = shed.maxX - shed.minX;
  const shedD = shed.maxZ - shed.minZ;
  const shedX = (shed.minX + shed.maxX) / 2;
  const shedZ = (shed.minZ + shed.maxZ) / 2;
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd9cba6, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8b4a36, roughness: 0.8 });
  const front = new THREE.Shape([
    new THREE.Vector2(-shedD / 2, 0), new THREE.Vector2(shedD / 2, 0), new THREE.Vector2(shedD / 2, 7),
    new THREE.Vector2(0, 10.4), new THREE.Vector2(-shedD / 2, 7),
  ]);
  for (const tz of tracks) {
    // The gable faces -x, so its own x axis runs along +z
    const u = tz - shedZ;
    front.holes.push(new THREE.Path([
      new THREE.Vector2(u - 1.85, 0.02), new THREE.Vector2(u - 1.85, 5.4), new THREE.Vector2(u + 1.85, 5.4), new THREE.Vector2(u + 1.85, 0.02),
    ]));
  }
  addMesh(group, new THREE.ExtrudeGeometry(front, { depth: 0.5, bevelEnabled: false }).rotateY(-Math.PI / 2), wallMat, shed.minX + 0.5, 0, shedZ);
  partBox(group, 0.4, 7, shedD, wallMat, shed.maxX - 0.2, 3.5, shedZ);
  addMesh(group, new THREE.ShapeGeometry(new THREE.Shape(front.getPoints())).rotateY(Math.PI / 2), wallMat, shed.maxX, 0, shedZ);
  for (const side of [-1, 1]) {
    const wallZ = shedZ + side * (shedD / 2 - 0.2);
    partBox(group, shedW, 7, 0.4, wallMat, shedX, 3.5, wallZ);
    for (let i = 0; i < 6; i++) partBox(group, 3, 2.6, 0.1, mats.glass, shed.minX + 4 + i * 5.2, 4.2, wallZ + side * 0.2, false);
    const slope = Math.hypot(shedD / 2 + 0.6, 3.6);
    partBox(group, shedW + 1.2, 0.25, slope, roofMat, shedX, 8.75, shedZ + (side * (shedD / 2 + 0.6)) / 2)
      .rotation.x = side * Math.atan2(3.6, shedD / 2 + 0.6);
  }
  partBox(group, 0.2, 6.6, shedD - 1, mats.dark, shed.minX + 12, 3.3, shedZ, false); // dark interior
  const shedSign = new THREE.MeshStandardMaterial({
    map: createSignTexture('TCDD MERSİN', 'LOKOMOTİF BAKIM ATÖLYESİ', '#1f4a86', '#ffffff', '#c22a30'),
    roughness: 0.5,
  });
  partPanel(group, 7.5, 1.3, shedSign, shed.minX - 0.05, 7.2, shedZ, -Math.PI / 2);
  addBoxCollider(ctx, cx + shedX, cz + shedZ, shedW, shedD, 'TCDD Bakım Atölyesi', '#d9cba6');
}
