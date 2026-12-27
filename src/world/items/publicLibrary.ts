/**
 * Mersin İl Halk Kütüphanesi across from the Gar, after a photo: a long house
 * of pale limestone with two rows of arched windows under a hipped tile roof.
 * The middle stands forward, with three open arches below the name and three
 * wide windows above it; both ends stand forward a little too.
 *
 * Seen from the street (+Z), left is -X.
 */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { addMesh, addWall, archFrameGeometry, archPanelGeometry, hipRoofGeometry, wallFace } from '../landmarks/parts';
import { litWindows } from '../night';
import { createLimestoneMaterial, createTerracottaRoofMaterial, createWallLetteringTexture } from '../textures';
import { buildTree } from '../trees';
import { addBoxCollider, addTurkishFlag, collapseByMaterial, partBox, partCylinder, partPanel } from './common';

const NAME = 'Mersin İl Halk Kütüphanesi';
/** Where the walls stand, from the back to the front of the middle. */
const Z = { back: -9.5, wing: 4, end: 4.5, middle: 5.6 } as const;
/** Half the width of the middle, and the width of the ends. */
const MIDDLE = 9;
const END = 7.4;
const EAVES = 10.5;
const MIDDLE_EAVES = 10.9;
/** Porch behind the three arches: half its width, its back wall and its ceiling. */
const PORCH = { half: 5.7, back: 2.4, height: 4.9 } as const;
const ARCH = { width: 2.5, height: 4.2, spacing: 3.5 } as const;
const WALL = 0.7;
/** Sills of both floors. */
const LOWER = 1.2;
const UPPER = 6.3;
const STONE_TILE = 4;

interface WindowMaterials {
  glass: THREE.Material;
  wood: THREE.Material;
  trim: THREE.Material;
}

/** Arched window with a wooden frame and glazing bars, inside a stone surround. */
function archedWindow(face: THREE.Object3D, x: number, sill: number, w: number, h: number, { glass, wood, trim }: WindowMaterials): void {
  const spring = h - w / 2;
  addMesh(face, archPanelGeometry(w, h, w / 2, 8), glass, x, sill, 0.04, false);
  addMesh(face, archFrameGeometry(w, h, 0.24, 0.14, w / 2, 8), trim, x, sill, 0, false);
  addMesh(face, archFrameGeometry(w - 0.2, h - 0.1, 0.1, 0.1, w / 2 - 0.1, 8), wood, x, sill, 0, false);
  const leaves = w > 1.7 ? 3 : 2;
  for (let i = 1; i < leaves; i++) partBox(face, 0.09, spring, 0.05, wood, x - w / 2 + (i * w) / leaves, sill + spring / 2, 0.065, false);
  partBox(face, w - 0.1, 0.13, 0.07, wood, x, sill + spring, 0.07, false);
  for (const part of [1 / 3, 2 / 3]) partBox(face, w - 0.1, 0.06, 0.04, wood, x, sill + spring * part, 0.055, false);
  // Rays of the fanlight
  for (const angle of [-0.75, 0, 0.75]) {
    const ray = partBox(face, 0.06, w / 2 - 0.1, 0.04, wood, x - (Math.sin(angle) * w) / 4, sill + spring + (Math.cos(angle) * w) / 4, 0.055, false);
    ray.rotation.z = angle;
  }
  partBox(face, w + 0.6, 0.16, 0.26, trim, x, sill - 0.08, 0.1, false);
}

/** Front wall of the middle, open in three arches. */
function arcadeGeometry(): THREE.BufferGeometry {
  const wall = new THREE.Shape([[-MIDDLE, 0], [MIDDLE, 0], [MIDDLE, MIDDLE_EAVES], [-MIDDLE, MIDDLE_EAVES]].map(([x, y]) => new THREE.Vector2(x, y)));
  const [half, spring] = [ARCH.width / 2, ARCH.height - ARCH.width / 2];
  for (const x of [-ARCH.spacing, 0, ARCH.spacing]) {
    const hole = new THREE.Path();
    hole.moveTo(x - half, 0.01);
    hole.lineTo(x - half, spring);
    hole.absarc(x, spring, half, Math.PI, 0, true);
    hole.lineTo(x + half, 0.01);
    hole.closePath();
    wall.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(wall, { depth: WALL, bevelEnabled: false, curveSegments: 10 });
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / STONE_TILE, uv.getY(i) / STONE_TILE);
  return geometry;
}

export function buildPublicLibrary({ scene, colliders, buildings }: CityContext, width: number, depth: number, title: string): THREE.Group {
  const group = new THREE.Group();
  group.name = 'public-library';
  const paint = (color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const stone = createLimestoneMaterial('#fbf1dc', 1, 1);
  const roof = createTerracottaRoofMaterial(1, 1);
  const [trim, wood, eaves, iron, steel] = [paint(0xf6eedb), paint(0x5c3a2a, 0.7), paint(0x3b2d27), paint(0x2b2e31, 0.5, 0.4), paint(0xc9ced2, 0.4, 0.6)];
  const [floor, plaster, soil] = [paint(0xb9b2a4, 0.8), paint(0xe2d8c0), paint(0x4c6b34, 0.95)];
  const glass = litWindows(paint(0x27323a, 0.18, 0.25));
  const materials: WindowMaterials = { glass, wood, trim };
  const half = width / 2;

  // --- Walls
  const deep = Z.wing - Z.back;
  addWall(group, width, EAVES, deep, stone, 0, 0, (Z.wing + Z.back) / 2);
  for (const side of [-1, 1]) {
    addWall(group, END, EAVES - 0.02, Z.end - Z.wing + 1, stone, side * (half - END / 2), 0, Z.end - (Z.end - Z.wing + 1) / 2);
    // Rooms on both sides of the porch
    addWall(group, MIDDLE - PORCH.half, PORCH.height, Z.middle - WALL - Z.wing, stone, side * ((MIDDLE + PORCH.half) / 2), 0, (Z.middle - WALL + Z.wing) / 2);
  }
  addMesh(group, arcadeGeometry(), stone, 0, 0, Z.middle - WALL);
  addWall(group, MIDDLE * 2, MIDDLE_EAVES - PORCH.height, Z.middle - WALL - Z.back - 0.2, stone, 0, PORCH.height, (Z.middle - WALL + Z.back + 0.2) / 2);
  // Plinth, and the band below the upper windows of the middle
  for (const side of [-1, 1]) {
    partBox(group, half - END - MIDDLE, 0.6, 0.16, trim, side * ((half - END + MIDDLE) / 2), 0.3, Z.wing, false);
    partBox(group, END + 0.1, 0.6, 0.16, trim, side * (half - END / 2), 0.3, Z.end, false);
  }
  partBox(group, MIDDLE * 2 + 0.16, 0.2, 0.2, trim, 0, UPPER - 0.3, Z.middle, false);

  // --- Porch with three doors
  partBox(group, PORCH.half * 2, 0.06, Z.middle - Z.wing + 0.6, floor, 0, 0.05, (Z.middle + Z.wing + 0.6) / 2, false);
  const porch = wallFace(group, 0, Z.wing, 0);
  partBox(porch, PORCH.half * 2, PORCH.height, 0.05, plaster, 0, PORCH.height / 2, 0.02, false);
  for (const x of [-ARCH.spacing, 0, ARCH.spacing]) {
    addMesh(porch, archFrameGeometry(1.9, 3.5, 0.16, 0.14, 0.95, 8), wood, x, 0.08, 0.04, false);
    addMesh(porch, archPanelGeometry(1.9, 3.5, 0.95, 8), glass, x, 0.08, 0.08, false);
    partBox(porch, 0.12, 2.5, 0.08, wood, x, 1.33, 0.11, false);
    partBox(porch, 1.9, 0.12, 0.08, wood, x, 2.63, 0.12, false);
    for (const leaf of [-1, 1]) partBox(porch, 0.8, 0.8, 0.05, wood, x + leaf * 0.47, 0.5, 0.1, false);
  }

  // --- Windows
  const front = wallFace(group, 0, Z.wing, 0);
  const ends = wallFace(group, 0, Z.end, 0);
  const middle = wallFace(group, 0, Z.middle, 0);
  const wing = half - END - MIDDLE;
  for (const side of [-1, 1]) {
    for (const part of [1 / 6, 1 / 2, 5 / 6]) {
      const x = side * (MIDDLE + wing * part);
      archedWindow(front, x, LOWER, 1.3, 2.9, materials);
      archedWindow(front, x, UPPER, 1.3, 2.7, materials);
    }
    archedWindow(ends, side * (half - END / 2), LOWER, 2.3, 3.1, materials);
    archedWindow(ends, side * (half - END / 2), UPPER, 2.3, 3.1, materials);
    archedWindow(middle, side * 7.3, LOWER, 1.3, 2.9, materials);
    archedWindow(middle, side * 7.3, UPPER, 1.3, 2.9, materials);
    const flank = wallFace(group, side * half, (Z.back + Z.wing) / 2, (side * Math.PI) / 2);
    for (const x of [-4.4, 0, 4.4]) for (const sill of [LOWER, UPPER]) archedWindow(flank, x, sill, 1.3, 2.8, materials);
  }
  for (const x of [-2.6, 0, 2.6]) archedWindow(middle, x, UPPER, 1.95, 3.1, materials);
  for (const x of [-ARCH.spacing, 0, ARCH.spacing]) addMesh(middle, archFrameGeometry(ARCH.width, ARCH.height, 0.24, 0.08, ARCH.width / 2, 10), trim, x, 0, 0, false);
  const rear = wallFace(group, 0, Z.back, Math.PI);
  for (let x = -half + 4; x <= half - 4; x += (width - 8) / 10) for (const sill of [LOWER, UPPER]) archedWindow(rear, x, sill, 1.3, 2.8, materials);

  // --- Roofs with dark eaves and rain pipes
  const addRoof = (w: number, base: number, from: number, to: number, rise: number): void => {
    partBox(group, w, 0.24, to - from, eaves, 0, base + 0.12, (from + to) / 2);
    addMesh(group, hipRoofGeometry(w + 0.2, to - from + 0.2, rise), roof, 0, base + 0.25, (from + to) / 2);
  };
  addRoof(width + 2, EAVES, Z.back - 1, Z.wing + 1.3, 3.4);
  addRoof(MIDDLE * 2 + 2, MIDDLE_EAVES, Z.back + 0.6, Z.middle + 1, 3.8);
  for (const side of [-1, 1]) {
    partCylinder(group, 0.07, 0.07, EAVES, eaves, side * (MIDDLE + 0.25), EAVES / 2, Z.wing + 0.14, 6);
    partCylinder(group, 0.07, 0.07, EAVES, eaves, side * (half - END - 0.2), EAVES / 2, Z.wing + 0.14, 6);
  }
  partCylinder(group, 0.03, 0.05, 6, iron, -5, 16.5, -2, 5);

  // --- Name above the arches, with the ministry in green
  const lettering = (text: string, color: string, w: number, y: number, out: number): void => {
    const map = createWallLetteringTexture(text, color, 'rgba(0,0,0,0)');
    partPanel(middle, w, (w * 160) / 1024, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, depthWrite: false }), 0, y, out).name = 'library-lettering';
  };
  lettering(title, '#17191b', 10.6, 4.95, 0.05);
  lettering('T.C. KÜLTÜR VE TURİZM BAKANLIĞI', '#1f6b55', 5.6, 5.62, 0.07);

  // Flag on a slanting pole at the left corner of the middle
  const pole = partCylinder(group, 0.04, 0.05, 3.2, steel, -MIDDLE + 0.4, 5.1, Z.middle + 1, 6);
  pole.rotation.x = 0.75;
  addTurkishFlag(group, -MIDDLE + 0.4, 5.4, Z.middle + 1.9, 1.3);

  // --- Low iron fence at the pavement, open in front of the arches
  const fence = depth / 2 - 0.4;
  const [gate, length] = [6, half - 6];
  for (const side of [-1, 1]) {
    for (const y of [0.25, 0.95]) partBox(group, length, 0.06, 0.06, iron, side * (gate + length / 2), y, fence, false);
    const bars = Math.round(length / 0.4);
    for (let i = 0; i <= bars; i++) {
      const post = i % 6 === 0;
      partBox(group, post ? 0.12 : 0.04, post ? 1.15 : 0.7, post ? 0.12 : 0.04, iron, side * (gate + (i * length) / bars), post ? 0.575 : 0.6, fence, false);
    }
    addBoxCollider(colliders, side * (gate + length / 2), fence, length, 0.2, 'library fence');
    // Bed with shrubs along the wing
    partBox(group, wing - 1, 0.3, 1.5, trim, side * (MIDDLE + wing / 2), 0.15, Z.wing + 2.6, false);
    partBox(group, wing - 1.3, 0.1, 1.2, soil, side * (MIDDLE + wing / 2), 0.3, Z.wing + 2.6, false);
  }

  collapseByMaterial(group);
  // Trees share their shapes with the rest of the city, so they stay out of the merged walls
  const z = Z.wing + 2.6;
  group.add(buildTree('cypress', MIDDLE + wing - 2, 0.3, z, { scale: 0.75, colliders }));
  for (const [x, scale] of [[MIDDLE + 2, 0.6], [-MIDDLE - 2, 0.6], [-MIDDLE - wing + 2, 0.6]]) group.add(buildTree('oleander', x, 0.3, z, { scale, colliders }));
  scene.add(group);

  // --- Solid parts; one can walk in below the arches
  addBoxCollider(colliders, 0, (Z.wing + Z.back) / 2, width, deep, NAME);
  for (const side of [-1, 1]) {
    addBoxCollider(colliders, side * (half - END / 2), (Z.end + Z.wing) / 2, END, Z.end - Z.wing, NAME);
    // From the outer arch to the corner of the middle, then the pier between two arches
    const jamb = ARCH.spacing + ARCH.width / 2;
    addBoxCollider(colliders, side * ((jamb + MIDDLE) / 2), (Z.middle + Z.wing) / 2, MIDDLE - jamb, Z.middle - Z.wing, NAME);
    addBoxCollider(colliders, side * (ARCH.spacing / 2), Z.middle - WALL / 2, ARCH.spacing - ARCH.width, WALL, NAME);
  }
  buildings.push({ x: 0, z: (Z.middle + Z.back) / 2, width, depth: Z.middle - Z.back, color: '#ddd3be', label: NAME });
  return group;
}
