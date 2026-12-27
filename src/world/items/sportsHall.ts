import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { buildBasketballFloor } from '../parkFeatures';
import { createSignTexture } from '../textures';
import { addBoxCollider, collapseByMaterial, partBox, partPanel } from './common';
import { buildSchoolBench } from './schoolBench';

const NAME = 'Kapalı Spor Salonu';
const WALL = 0.3;
const EAVES = 7.6;
const RISE = 1.9;
/** Top of the floor around the court. */
const FLOOR = 0.13;
/** Windows between these heights, all around. */
const WINDOWS = { from: 2.6, to: 6 } as const;
/** Open doorway in the front, beside the hoop. */
const DOOR = { x: 6, width: 3.6, height: 3.2 } as const;

/** Indoor basketball court with a hoop at the front (+Z) and one at the back. One can walk in and look in. */
export function buildSportsHall({ scene, colliders, buildings }: CityContext, width: number, depth: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'sports-hall';
  const paint = (color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const [white, blue, sheet, steel, wood] = [paint(0xeceef0), paint(0x1f5f92, 0.7), paint(0x8fa3ae, 0.5, 0.2), paint(0x5b666d, 0.45, 0.6), paint(0x9b663a)];
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d0, emissiveIntensity: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xa9cbd8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false });
  const [halfW, halfD] = [width / 2, depth / 2];

  partBox(group, width - 0.02, FLOOR, depth - 0.02, paint(0xb98a56, 0.6), 0, FLOOR / 2, 0, false);

  // Long sides: blue base, windows between steel posts, white above
  const glazing = WINDOWS.to - WINDOWS.from;
  for (const side of [-1, 1]) {
    const x = side * (halfW - WALL / 2);
    partBox(group, WALL, WINDOWS.from, depth, blue, x, WINDOWS.from / 2, 0);
    partBox(group, WALL, EAVES - WINDOWS.to, depth, white, x, (EAVES + WINDOWS.to) / 2, 0);
    partBox(group, 0.06, glazing, depth - WALL * 2, glass, x, WINDOWS.from + glazing / 2, 0, false);
    for (let i = 0; i <= 8; i++) partBox(group, 0.22, glazing, 0.22, white, x, WINDOWS.from + glazing / 2, (i / 8 - 0.5) * (depth - WALL));
    addBoxCollider(colliders, x, 0, WALL, depth, NAME);
  }

  // The ends, between the long sides
  const inner = width - WALL * 2;
  const gable = new THREE.Shape([new THREE.Vector2(-halfW, 0), new THREE.Vector2(halfW, 0), new THREE.Vector2(0, RISE)]);
  for (const side of [-1, 1]) {
    const z = side * (halfD - WALL / 2);
    const front = side > 0;
    const [doorFrom, doorTo] = [DOOR.x - DOOR.width / 2, DOOR.x + DOOR.width / 2];
    const pieces: Array<readonly [from: number, to: number]> = front ? [[-inner / 2, doorFrom], [doorTo, inner / 2]] : [[-inner / 2, inner / 2]];
    for (const [from, to] of pieces) {
      partBox(group, to - from, WINDOWS.from, WALL, blue, (from + to) / 2, WINDOWS.from / 2, z);
      addBoxCollider(colliders, (from + to) / 2, z, to - from, WALL, NAME);
      partBox(group, to - from, glazing, 0.06, glass, (from + to) / 2, WINDOWS.from + glazing / 2, z, false);
    }
    if (front) {
      // Door frame with a small roof; glass above it
      for (const x of [doorFrom, doorTo]) partBox(group, 0.2, DOOR.height, WALL + 0.1, white, x, DOOR.height / 2, z);
      partBox(group, DOOR.width + 0.2, 0.2, WALL + 0.1, white, DOOR.x, DOOR.height + 0.1, z);
      partBox(group, DOOR.width + 1, 0.14, 1.6, blue, DOOR.x, DOOR.height + 0.42, halfD + 0.7);
      partBox(group, DOOR.width, WINDOWS.to - DOOR.height - 0.2, 0.06, glass, DOOR.x, (WINDOWS.to + DOOR.height + 0.2) / 2, z, false);
    }
    partBox(group, inner, EAVES - WINDOWS.to, WALL, white, 0, (EAVES + WINDOWS.to) / 2, z);
    const top = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: WALL, bevelEnabled: false }), white);
    top.position.set(0, EAVES, z - WALL / 2);
    top.castShadow = true;
    group.add(top);
  }

  // Low pitched roof on steel beams, with rows of lamps
  const slope = Math.atan2(RISE, halfW);
  const reach = Math.hypot(RISE, halfW) + 0.5;
  for (const side of [-1, 1]) {
    const half = new THREE.Group();
    half.position.set(0, EAVES + RISE, 0);
    half.rotation.z = -side * slope;
    partBox(half, reach, 0.22, depth + 0.9, sheet, (side * reach) / 2, 0.13, 0);
    group.add(half);
  }
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 6.2;
    partBox(group, inner, 0.3, 0.2, steel, 0, EAVES - 0.2, z, false);
    for (const x of [-5, 0, 5]) partBox(group, 1.5, 0.12, 0.5, lamp, x, EAVES - 0.42, z, false);
  }
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture('KAPALI SPOR SALONU', 'BASKETBOL', '#1f5f92', '#ffffff', '#f2c414'), roughness: 0.5 });
  partPanel(group, 6, 1.5, sign, 0, 6.85, halfD + 0.08);

  for (const side of [-1, 1]) {
    for (const z of [-6, 6]) buildSchoolBench(group, { x: side * (halfW - 0.8), z, rotY: (-side * Math.PI) / 2 }, FLOOR, 3.6, wood, steel, colliders);
  }
  collapseByMaterial(group);
  scene.add(group);
  buildings.push({ x: 0, z: 0, width, depth, color: '#c9dbe8', label: NAME });
  return group;
}

/** The court for the hall, along the X axis; turn it a quarter to put it inside. */
export function buildIndoorCourt({ scene, colliders }: CityContext): void {
  buildBasketballFloor(scene, 0, 0, colliders, 0xc98f52);
}
