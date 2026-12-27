import * as THREE from 'three';
import {
  createLimestoneMaterial, createPlazaPavingTexture, createGrassTexture, createTerracottaRoofMaterial,
  createTurkishFlagTexture, createWallLetteringTexture,
} from '../textures';
import { mergedMesh, translated } from '../geometry';
import { partBox, partCylinder, partPanel } from '../items/common';
import { buildTree } from '../trees';
import { addBalustrade, addMesh, addPanedWindow, addWall, hipRoofGeometry, wallFace } from './parts';
import type { LandmarkBuildContext } from './shared';
import { addBoxCollider } from './shared';
import { litWindows } from '../night';

/** Outline of a slightly pointed arch, base at y = 0. */
function pointedArch(x: number, base: number, w: number, h: number): THREE.Vector2[] {
  const spring = h - w * 0.62;
  const points = [new THREE.Vector2(x - w / 2, base), new THREE.Vector2(x + w / 2, base)];
  const curve = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(x + w / 2, base + spring), new THREE.Vector2(x + w * 0.46, base + h - w * 0.12), new THREE.Vector2(x, base + h)
  ).getPoints(7);
  points.push(...curve);
  for (const p of curve.slice(0, -1).reverse()) points.push(new THREE.Vector2(2 * x - p.x, p.y));
  return points;
}

interface Arcade {
  /** Centre and size of this stretch of the front, and how far south it stands. */
  x: number;
  width: number;
  height: number;
  front: number;
  arches: number;
  archWidth: number;
  archHeight: number;
}

const PLINTH = 0.7;
const FLOOR = 5.2;
const LOGGIA = 3.4;

/**
 * 5. Mersin Kültür Merkezi (eski Halkevi, opened 29 Oct 1946) — Cumhuriyet
 * Meydanı, east of Müftü Deresi. From photos: pale limestone under hipped
 * terracotta roofs, three tall pointed arches below "NE MUTLU TÜRKÜM DİYENE",
 * two-storey arcades with white balustrades either side, projecting end
 * pavilions, small chimneys, the taller hall roof and stage tower behind, and
 * tall fan palms on the lawn above the wide steps. The front faces +Z.
 */
export function buildKulturMerkezi(scene: THREE.Scene, cx: number, cz: number, ctx: LandmarkBuildContext): void {
  const group = new THREE.Group();
  group.name = 'kultur-merkezi';
  group.position.set(cx, 0, cz);
  const W = 118;
  const D = 34;
  const stoneMat = createLimestoneMaterial('#e6dcc3', 1, 1);
  const innerMat = createLimestoneMaterial('#cfc3a6', 1, 1);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xefe7d3, roughness: 0.8 });
  const roofMat = createTerracottaRoofMaterial(1, 1);
  const eavesMat = new THREE.MeshStandardMaterial({ color: 0xcdbf9f, roughness: 0.85 });
  const glassMat = litWindows(new THREE.MeshStandardMaterial({ color: 0x33434f, roughness: 0.18, metalness: 0.2 }));
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6a4530, roughness: 0.7 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.6 });
  const paveMat = new THREE.MeshStandardMaterial({ map: createPlazaPavingTexture(16, 5), roughness: 0.85 });

  /** Stone wall pierced by tall arches, with a two-storey loggia behind it. */
  const addArcade = ({ x, width, height, front, arches, archWidth, archHeight }: Arcade): void => {
    const wall = new THREE.Shape([
      new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0),
      new THREE.Vector2(width / 2, height), new THREE.Vector2(-width / 2, height),
    ]);
    const bay = (width - 1.6) / arches;
    const centres = Array.from({ length: arches }, (_, i) => (i - (arches - 1) / 2) * bay);
    for (const ax of centres) wall.holes.push(new THREE.Path(pointedArch(ax, PLINTH, archWidth, archHeight).reverse()));
    const geometry = new THREE.ExtrudeGeometry(wall, { depth: 0.8, bevelEnabled: false });
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
    addMesh(group, geometry, stoneMat, x, 0, front - 0.8);
    // Rear wall, floors and end walls of the loggia
    const back = front - LOGGIA;
    addWall(group, width, height, back + D / 2, innerMat, x, 0, (back - D / 2) / 2);
    partBox(group, width - 0.2, PLINTH, LOGGIA, trimMat, x, PLINTH / 2, front - LOGGIA / 2 - 0.02, false);
    partBox(group, width - 0.4, 0.4, LOGGIA - 0.5, trimMat, x, FLOOR, front - LOGGIA / 2 - 0.25);
    partBox(group, width - 0.4, 0.3, LOGGIA - 0.5, innerMat, x, height - 0.5, front - LOGGIA / 2 - 0.25, false);
    for (const side of [-1, 1]) addWall(group, 0.8, height, LOGGIA - 0.8, stoneMat, x + side * (width / 2 - 0.4), 0, front - LOGGIA / 2 - 0.4);
    const face = wallFace(group, x, back, 0);
    for (const ax of centres) {
      addBalustrade(face, ax, FLOOR + 0.2, LOGGIA - 0.45, archWidth, whiteMat);
      // Wide glazed doors below, arched-top height window above
      partBox(face, archWidth * 0.56, 3.3, 0.14, woodMat, ax, PLINTH + 1.65, 0.08, false);
      for (const leaf of [-1, 1]) partBox(face, archWidth * 0.24, 2.7, 0.06, glassMat, ax + leaf * archWidth * 0.135, PLINTH + 1.75, 0.18, false);
      addPanedWindow(face, ax, FLOOR + 2.0, archWidth * 0.5, Math.min(3, height - FLOOR - 2), glassMat, whiteMat, 2, 3);
    }
    // Thin moulded frames around the arches
    for (const ax of centres) {
      const frame = new THREE.Shape(pointedArch(0, 0, archWidth + 0.5, archHeight + 0.28));
      frame.holes.push(new THREE.Path(pointedArch(0, 0, archWidth, archHeight).reverse()));
      addMesh(group, new THREE.ExtrudeGeometry(frame, { depth: 0.14, bevelEnabled: false }), trimMat, x + ax, PLINTH, front - 0.02, false);
    }
  };

  const addRoof = (x: number, z: number, w: number, d: number, eaves: number, rise: number): void => {
    partBox(group, w + 1.8, 0.32, d + 1.8, eavesMat, x, eaves + 0.16, z);
    addMesh(group, hipRoofGeometry(w + 2.2, d + 2.2, rise), roofMat, x, eaves + 0.34, z);
  };

  const front = D / 2;
  const centre: Arcade = { x: 0, width: 30, height: 14, front, arches: 3, archWidth: 6.6, archHeight: 9.6 };
  addArcade(centre);
  for (const side of [-1, 1]) {
    addArcade({ x: side * 28.5, width: 27, height: 10.6, front: front - 2.6, arches: 5, archWidth: 3.7, archHeight: 8.2 });
    addArcade({ x: side * 50.5, width: 17, height: 11, front, arches: 2, archWidth: 4.6, archHeight: 8.6 });
    addRoof(side * 28.5, -1.3, 29, D - 2.6, 10.6, 3.6);
    addRoof(side * 50.5, 0, 17, D, 11, 3.4);
    // Side elevation of the pavilion: two rows of tall windows
    const flank = wallFace(group, side * (W / 2), 0, (side * Math.PI) / 2);
    for (const x of [-13, -7.8, -2.6, 2.6, 7.8]) {
      addPanedWindow(flank, x, 3, 1.7, 2.9, glassMat, whiteMat, 2, 3, trimMat);
      addPanedWindow(flank, x, 7.9, 1.7, 2.7, glassMat, whiteMat, 2, 3, trimMat);
    }
    for (const [chx, chz] of [[21, 6], [28, 6], [35, 6], [47, 4]] as const) {
      addWall(group, 1.1, 2.5, 1.1, stoneMat, side * chx, 12.4, chz);
      partBox(group, 1.4, 0.18, 1.4, trimMat, side * chx, 14.95, chz, false);
    }
  }
  addRoof(0, 0.5, 30, D - 1, 14, 4.6);

  // Auditorium roof and the stage tower with its small windows, at the back
  addWall(group, 46, 15.4, 17, stoneMat, 0, 0, -9);
  addRoof(0, -9, 46, 17, 15.4, 4);
  addWall(group, 20, 20.6, 15, stoneMat, -34, 0, -9.4);
  addRoof(-34, -9.4, 20, 15, 20.6, 3.2);
  for (const face of [wallFace(group, -34, -1.9, 0), wallFace(group, -44, -9.4, -Math.PI / 2)]) {
    for (const x of [-1.8, 0, 1.8]) partBox(face, 0.6, 1.3, 0.1, glassMat, x, 17.8, 0.04, false);
  }
  // Rear elevation: plain service windows
  const rear = wallFace(group, 0, -D / 2, Math.PI);
  for (let x = -54; x <= 54; x += 6) {
    for (const y of [3, 7.8]) addPanedWindow(rear, x, y, 1.8, 2.4, glassMat, whiteMat, 2, 2, trimMat);
  }

  const letteringMat = new THREE.MeshStandardMaterial({
    map: createWallLetteringTexture('NE MUTLU TÜRKÜM DİYENE', '#4a4136'),
    transparent: true,
    roughness: 0.6,
    depthWrite: false,
  });
  partPanel(group, 22, 2.75, letteringMat, 0, 12.4, front + 0.04);

  // Steps, forecourt and lawns between the building and the square
  for (let i = 0; i < 4; i++) partBox(group, 31 + i * 0.9, PLINTH - i * 0.16, 0.5, trimMat, 0, (PLINTH - i * 0.16) / 2, front + 0.2 + i * 0.45, false);
  const plaza = partBox(group, W + 16, 0.18, 30, paveMat, 0, 0.09, front + 19, false);
  plaza.name = 'kultur-plaza';
  const lawnMat = new THREE.MeshStandardMaterial({ map: createGrassTexture(8, 3), roughness: 0.95 });
  const palms: Array<[number, number]> = [];
  for (const side of [-1, 1]) {
    partBox(group, 44, 0.3, 16, lawnMat, side * 38, 0.15, front + 26, false);
    for (const [w, d, x, z] of [[44.6, 0.3, 38, 18], [44.6, 0.3, 38, 34], [0.3, 16, 16, 26], [0.3, 16, 60, 26]] as const) {
      partBox(group, w, 0.42, d, trimMat, side * x, 0.21, front + z, false);
    }
    for (const x of [21, 32, 43, 54]) palms.push([side * x, front + 21]);
    for (const x of [26.5, 49]) group.add(buildTree('oleander', side * x, 0.3, front + 30, { colliderAt: { x: cx + side * x, z: cz + front + 30 } }));
    // Tall floodlight masts of the square
    const mastX = side * 63;
    partCylinder(group, 0.12, 0.22, 17, whiteMat, mastX, 8.5, front + 30, 8);
    partBox(group, 1.8, 0.5, 0.4, woodMat, mastX, 17, front + 30, false);
    // Benches along the forecourt
    for (const x of [24, 38, 52]) {
      partBox(group, 2.4, 0.1, 0.6, woodMat, side * x, 0.66, front + 15.5);
      for (const lx of [-0.95, 0.95]) partBox(group, 0.12, 0.45, 0.5, trimMat, side * x + lx, 0.4, front + 15.5, false);
    }
  }
  for (const [x, z] of palms) {
    group.add(buildTree('palm', x, 0.3, z, { scale: 1.25, colliders: ctx.colliders, colliderAt: { x: cx + x, z: cz + z } }));
  }

  // Flagpole on the axis of the entrance
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.35, metalness: 0.6 });
  partCylinder(group, 0.12, 0.2, 19, poleMat, 0, 9.5, front + 12, 8);
  const flagMat = new THREE.MeshStandardMaterial({ map: createTurkishFlagTexture(), roughness: 0.8, side: THREE.DoubleSide });
  partPanel(group, 4.8, 3.2, flagMat, 2.5, 17.2, front + 12);

  // Low planters along the entrance steps
  const planters: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) planters.push(translated(new THREE.BoxGeometry(4, 0.8, 1.6), side * 19.5, 0.4, front + 2));
  const planterMesh = mergedMesh(planters, trimMat);
  if (planterMesh) group.add(planterMesh);
  for (const side of [-1, 1]) {
    group.add(buildTree('oleander', side * 19.5, 0.7, front + 2, { scale: 0.8, colliderAt: { x: cx + side * 19.5, z: cz + front + 2 } }));
  }

  scene.add(group);
  addBoxCollider(ctx, cx, cz, W, D, 'Mersin Kültür Merkezi', '#e9e1cf');
}
