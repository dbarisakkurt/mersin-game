import * as THREE from 'three';
import { addFlagpole, collapseByMaterial, partBox, partCylinder, partPanel } from '../items/common';
import { createLimestoneMaterial, createPlazaPavingTexture, createTerracottaRoofMaterial, createWallLetteringTexture } from '../textures';
import { addArchedOpening, addBalustrade, addMesh, addPanedWindow, addWall, archFrameGeometry, archPanelGeometry, ashlarGeometry, hipRoofGeometry, placeLandmark, wallFace, type LandmarkPlacement } from './parts';
import { litWindows } from '../night';

const WIDTH = 60;
const DEPTH = 17;
const BASE = 0.2;
const HEIGHT = 13.2;
/** Floors of the two upper storeys. */
const FIRST = BASE + 5;
const SECOND = BASE + 9.1;
/** The front wall stands this far in front of the rooms; the loggias lie in between. */
const LOGGIA = 2.3;
const SKIN = 0.5;

interface Opening {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Height of a rounded top; 0 for a square opening. */
  rise: number;
}

/** Left part: shop arches below, two storeys of wide loggias above. */
const SHOP_ARCHES: readonly Opening[] = [-26.3, -22, -17.7, -13.4].map((x) => ({ x, y: BASE, w: 3.2, h: 3.9, rise: 1.5 }));
const WIDE_LOGGIAS: readonly Opening[] = [FIRST, SECOND].flatMap((y) => [-23.6, -19.9, -16.2].map((x) => ({ x, y: y + 0.12, w: 3.1, h: 2.75, rise: 0 })));
/** Middle: an arcade of five arches, with square openings above. */
const ARCADE: readonly Opening[] = [0, 1, 2, 3, 4].map((i) => ({ x: -4.9 + i * 2.9, y: FIRST + 0.12, w: 2.1, h: 2.95, rise: 1.05 }));
const NARROW_LOGGIAS: readonly Opening[] = [-5.1, -2.4, 6.3, 9].map((x) => ({ x, y: SECOND + 0.12, w: 1.9, h: 2.6, rise: 0 }));
const GATE: Opening = { x: 1.9, y: BASE, w: 2.7, h: 3.7, rise: 1.35 };
const OPENINGS = [...SHOP_ARCHES, ...WIDE_LOGGIAS, ...ARCADE, ...NARROW_LOGGIAS, GATE];

function openingPath({ x, y, w, h, rise }: Opening): THREE.Path {
  const path = new THREE.Path();
  // The wall ends at its foot, so openings that reach the ground start a hair above it
  const foot = Math.max(y, BASE + 0.01);
  path.moveTo(x - w / 2, foot);
  if (rise === 0) path.lineTo(x - w / 2, y + h).lineTo(x + w / 2, y + h);
  else {
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI - (i / 10) * Math.PI;
      path.lineTo(x + (Math.cos(a) * w) / 2, y + h - rise + Math.sin(a) * rise);
    }
  }
  path.lineTo(x + w / 2, foot).closePath();
  return path;
}

/** Front wall with every loggia, arch and the gate cut out of it; its outer face is z = 0. */
function frontWall(): THREE.BufferGeometry {
  const wall = new THREE.Shape();
  wall.moveTo(-WIDTH / 2, BASE).lineTo(WIDTH / 2, BASE).lineTo(WIDTH / 2, BASE + HEIGHT).lineTo(-WIDTH / 2, BASE + HEIGHT).closePath();
  wall.holes = OPENINGS.map(openingPath);
  const geometry = new THREE.ExtrudeGeometry(wall, { depth: SKIN, bevelEnabled: false }).translate(0, 0, -SKIN);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  return geometry;
}

/**
 * Eski Mersin Belediye Binası, known as "Taş Bina". From photos of its
 * restoration: a long three-storey block of honey-coloured cut stone under a
 * hipped tile roof with deep wooden eaves and dark downpipes. The left part has
 * ground-floor arches below two rows of open loggias with stone balustrades;
 * the middle has a gate, an arcade of five arches and square openings above
 * it; the right is regular windows in light wooden frames. The front faces +Z.
 */
export function buildEskiBelediye(placement: LandmarkPlacement): THREE.Group {
  const { group, solid } = placeLandmark('eski-belediye', placement);
  const stoneMat = createLimestoneMaterial('#dcc9a4', 1, 1);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6234, roughness: 0.7 });
  const eavesMat = new THREE.MeshStandardMaterial({ color: 0x70432a, roughness: 0.8 });
  const glassMat = litWindows(new THREE.MeshStandardMaterial({ color: 0x4a5a63, roughness: 0.2, metalness: 0.1 }));
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x4b3a2c, roughness: 0.8 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x3f4549, roughness: 0.5, metalness: 0.3 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: 0.45, metalness: 0.3 });
  const plantMat = new THREE.MeshStandardMaterial({ color: 0x47703a, roughness: 0.95 });

  partBox(
    group, 68, BASE, 30,
    new THREE.MeshStandardMaterial({ map: createPlazaPavingTexture(12, 5), roughness: 0.85 }),
    0, BASE / 2, 4, false
  );

  // --- Rooms at the back, the pierced front wall, and the floors between them
  const core = DEPTH - LOGGIA;
  const coreFace = DEPTH / 2 - LOGGIA;
  addWall(group, WIDTH, HEIGHT, core, stoneMat, 0, BASE, -LOGGIA / 2);
  addMesh(group, frontWall(), stoneMat, 0, 0, DEPTH / 2);
  const gap = LOGGIA - SKIN;
  for (const x of [-WIDTH / 2 + 0.25, -25.9 + 0.2, -14, -7.2, 11.2, WIDTH / 2 - 0.25]) {
    addMesh(group, ashlarGeometry(0.5, HEIGHT, gap), stoneMat, x, BASE + HEIGHT / 2, coreFace + gap / 2);
  }
  for (const y of [FIRST, SECOND]) partBox(group, WIDTH - 0.2, 0.3, gap, trimMat, 0, y - 0.05, coreFace + gap / 2);
  partBox(group, WIDTH - 0.2, 0.3, gap, woodMat, 0, BASE + HEIGHT - 0.2, coreFace + gap / 2, false);

  // --- Plinth, string courses, quoins and cornice
  const course = (y: number, h: number, out: number): void => {
    for (const sz of [-1, 1]) partBox(group, WIDTH + out * 2, h, out, trimMat, 0, y, sz * (DEPTH / 2 + out / 2), false);
    for (const sx of [-1, 1]) partBox(group, out, h, DEPTH, trimMat, sx * (WIDTH / 2 + out / 2), y, 0, false);
  };
  course(FIRST - 0.22, 0.24, 0.16);
  course(SECOND - 0.22, 0.2, 0.14);
  course(BASE + HEIGHT - 0.28, 0.42, 0.22);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 16; i++) {
        const long = i % 2 ? 0.95 : 0.6;
        partBox(group, long, 0.74, 0.07, trimMat, sx * (WIDTH / 2 - long / 2), BASE + 0.5 + i * 0.8, sz * (DEPTH / 2 + 0.03), false);
        partBox(group, 0.07, 0.74, 1.55 - long, trimMat, sx * (WIDTH / 2 + 0.03), BASE + 0.5 + i * 0.8, sz * (DEPTH / 2 - (1.55 - long) / 2), false);
      }
    }
  }

  // --- Deep eaves on rafters, tiled roof, chimneys, gutters and downpipes
  const eaves = BASE + HEIGHT;
  partBox(group, WIDTH + 3, 0.18, DEPTH + 3, woodMat, 0, eaves + 0.25, 0);
  partBox(group, WIDTH + 3.2, 0.26, DEPTH + 3.2, eavesMat, 0, eaves + 0.42, 0);
  for (let x = -WIDTH / 2; x <= WIDTH / 2; x += 1.2) {
    for (const sz of [-1, 1]) partBox(group, 0.14, 0.2, 1.4, eavesMat, x, eaves + 0.08, sz * (DEPTH / 2 + 0.7), false);
  }
  for (let z = -DEPTH / 2; z <= DEPTH / 2; z += 1.21) {
    for (const sx of [-1, 1]) partBox(group, 1.4, 0.2, 0.14, eavesMat, sx * (WIDTH / 2 + 0.7), eaves + 0.08, z, false);
  }
  addMesh(group, hipRoofGeometry(WIDTH + 3.4, DEPTH + 3.4, 3.7), createTerracottaRoofMaterial(1, 1), 0, eaves + 0.55, 0);
  for (const [x, z] of [[-18, -3], [2, 3.4], [19, -3]] as const) {
    addWall(group, 1.1, 2.4, 0.8, stoneMat, x, eaves + 2, z);
    partBox(group, 1.4, 0.18, 1.1, trimMat, x, eaves + 4.45, z);
  }
  for (const sz of [-1, 1]) {
    partBox(group, WIDTH + 3.3, 0.14, 0.16, pipeMat, 0, eaves + 0.5, sz * (DEPTH / 2 + 1.66), false);
    for (const x of [-WIDTH / 2 + 1.3, -13.9, -7.1, 11, WIDTH / 2 - 1.3]) {
      partCylinder(group, 0.075, 0.075, HEIGHT - 0.2, pipeMat, x, BASE + HEIGHT / 2, sz * (DEPTH / 2 + 0.27), 6);
    }
  }
  solid(0, 0, WIDTH + 0.4, DEPTH + 0.4, 'Eski Mersin Belediye Binası', '#dcc9a4');

  // --- Front: frames and balustrades of the openings
  const front = wallFace(group, 0, DEPTH / 2, 0);
  const window = (face: THREE.Group, x: number, floorY: number): void => {
    addPanedWindow(face, x, floorY + 1.95, 1.35, 1.75, glassMat, woodMat, 2, 3, trimMat);
    partBox(face, 1.95, 0.28, 0.16, trimMat, x, floorY + 3.02, 0.07, false);
  };
  for (const { x, y, w, h, rise } of [...WIDE_LOGGIAS, ...NARROW_LOGGIAS]) {
    if (rise > 0) continue;
    for (const side of [-1, 1]) partBox(front, 0.2, h, 0.14, trimMat, x + side * (w / 2 + 0.1), y + h / 2, 0.06, false);
    partBox(front, w + 0.6, 0.24, 0.24, trimMat, x, y + h + 0.12, 0.1, false);
    addBalustrade(front, x, y, -0.16, w, trimMat);
  }
  for (const { x, y, w, h, rise } of [...SHOP_ARCHES, ...ARCADE, GATE]) {
    addMesh(front, archFrameGeometry(w, h, 0.28, 0.16, rise), trimMat, x, y, 0, false);
    partBox(front, 0.34, 0.5, 0.26, trimMat, x, y + h + 0.16, 0.12, false);
  }
  for (const { x, y, w } of ARCADE) addBalustrade(front, x, y, -0.16, w, trimMat);

  // --- What stands at the back of the loggias
  const rooms = wallFace(group, 0, coreFace, 0);
  for (const { x, y } of [...WIDE_LOGGIAS, ...NARROW_LOGGIAS]) {
    partBox(rooms, 1.3, 2.35, 0.08, glassMat, x, y + 1.18, 0.05, false);
    for (const side of [-0.7, 0, 0.7]) partBox(rooms, 0.12, 2.4, 0.14, woodMat, x + side, y + 1.2, 0.08, false);
    for (const top of [0.75, 1.75, 2.4]) partBox(rooms, 1.5, 0.1, 0.14, woodMat, x, y + top, 0.08, false);
  }
  ARCADE.forEach(({ x, y }) => {
    addMesh(rooms, archPanelGeometry(1.4, 2.5), glassMat, x, y, 0.05, false);
    addMesh(rooms, archFrameGeometry(1.4, 2.5, 0.12, 0.12), woodMat, x, y, 0, false);
    partBox(rooms, 0.08, 2.5, 0.1, woodMat, x, y + 1.25, 0.08, false);
  });
  for (const { x } of SHOP_ARCHES) {
    partBox(rooms, 2.9, 3.1, 0.08, glassMat, x, BASE + 1.55, 0.05, false);
    for (const dx of [-1.45, -0.5, 0.5, 1.45]) partBox(rooms, 0.12, 3.1, 0.14, woodMat, x + dx, BASE + 1.55, 0.08, false);
    for (const y of [0.7, 2.4, 3.1]) partBox(rooms, 3, 0.12, 0.14, woodMat, x, BASE + y, 0.08, false);
  }
  // Two panelled leaves inside the gate, under a lantern
  for (const side of [-1, 1]) {
    partBox(rooms, 1.3, 3.2, 0.12, doorMat, GATE.x + side * 0.67, BASE + 1.6, 0.08, false);
    for (const y of [0.75, 1.75, 2.7]) partBox(rooms, 0.9, 0.7, 0.06, woodMat, GATE.x + side * 0.67, BASE + y, 0.16, false);
    partBox(front, 0.3, 0.5, 0.3, pipeMat, GATE.x + side * 2.1, BASE + 2.9, 0.35, false);
  }
  for (let step = 0; step < 2; step++) partBox(front, 4.6 - step * 0.8, 0.14, 1.1 - step * 0.45, trimMat, GATE.x, BASE + 0.07 + step * 0.14, 0.55 - step * 0.22, false);

  // --- Windows of the front, the plain sides and the rear
  for (const floorY of [FIRST, SECOND]) {
    window(front, -27.7, floorY);
    for (const x of [-11.9, -9]) window(front, x, floorY);
    for (const x of [13.2, 16.9, 20.6, 24.3, 27.6]) window(front, x, floorY);
  }
  for (const x of [0.5, 3.4]) addPanedWindow(front, x, SECOND + 1.6, 2.2, 2.2, glassMat, woodMat, 4, 4, trimMat);
  for (const x of [-9.8, -3.8, 7.4]) addPanedWindow(front, x, BASE + 2, 1.8, 1.5, glassMat, woodMat, 3, 3, trimMat);
  for (const x of [13.2, 27.6]) addPanedWindow(front, x, BASE + 1.4, 1.35, 1.3, glassMat, woodMat, 2, 2, trimMat);
  const rear = wallFace(group, 0, -DEPTH / 2, Math.PI);
  for (let i = 0; i < 13; i++) {
    const x = -27 + i * 4.5;
    window(rear, x, FIRST);
    window(rear, x, SECOND);
    if (i % 2) addPanedWindow(rear, x, BASE + 2, 1.35, 1.75, glassMat, woodMat, 2, 3, trimMat);
  }
  for (const side of [-1, 1]) {
    const end = wallFace(group, (side * WIDTH) / 2, 0, (side * Math.PI) / 2);
    for (const x of [-5.4, -1.8, 1.8, 5.4]) {
      window(end, x, FIRST);
      window(end, x, SECOND);
    }
    addArchedOpening(end, 0, BASE, 2.4, 3.5, doorMat, trimMat, 0.3);
    for (const x of [-4.8, 4.8]) addPanedWindow(end, x, BASE + 2, 1.35, 1.75, glassMat, woodMat, 2, 3, trimMat);
  }

  // --- Name of the municipality
  partPanel(
    front, 16.4, 2.56,
    new THREE.MeshStandardMaterial({
      map: createWallLetteringTexture('MERSİN BÜYÜKŞEHİR BELEDİYESİ', '#4a3524'),
      transparent: true, depthWrite: false, roughness: 0.6,
    }),
    20.4, BASE + 3.4, 0.08
  );

  // --- Forecourt: benches, planters and flags
  for (const x of [-22, -9, 13, 25]) {
    partBox(group, 3.4, 0.6, 1.2, trimMat, x, BASE + 0.3, 13.2);
    for (const dx of [-1.05, 0, 1.05]) addMesh(group, new THREE.IcosahedronGeometry(0.58, 1), plantMat, x + dx, BASE + 0.85, 13.2);
    solid(x, 13.2, 3.4, 1.2, 'çiçeklik');
    partBox(group, 2.2, 0.1, 0.55, woodMat, x + 4.2, BASE + 0.48, 13.2);
    for (const dx of [-0.85, 0.85]) partBox(group, 0.12, 0.44, 0.5, pipeMat, x + 4.2 + dx, BASE + 0.22, 13.2, false);
    solid(x + 4.2, 13.2, 2.2, 0.6, 'bench');
  }
  for (const x of [-32, 32]) {
    addFlagpole(group, x, 14, 9, poleMat);
    solid(x, 14, 0.4, 0.4, 'flagpole');
  }
  collapseByMaterial(group);
  return group;
}
