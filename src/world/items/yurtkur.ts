/**
 * Yurtkur Mersin Müdürlüğü on GMK Bulvarı, after a photo: two white slabs of
 * eight floors, the right one further forward, with narrow windows in ochre
 * frames. Ochre panels climb up and down again in the middle of the right one,
 * and a strip of glass runs up its ends. The photo does not show the ground
 * floor; the entrance, the link between the slabs and the forecourt are made up.
 *
 * Seen from the street (+Z), left is -X.
 */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { wallFace } from '../landmarks/parts';
import { litWindows, shinesAtNight } from '../night';
import { buildTree } from '../trees';
import { addBoxCollider, addFlagpole, collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from './common';

const NAME = 'Yurtkur Mersin Müdürlüğü';
const FLOORS = 8;
const FLOOR = 3.2;
const HEIGHT = FLOORS * FLOOR + 0.8;
/** Middle of the windows above the floor. */
const WINDOW_Y = 1.85;

interface Slab { x: number; width: number; front: number; back: number }
const RIGHT: Slab = { x: 16, width: 26, front: 5, back: -8 };
const LEFT: Slab = { x: -15, width: 28, front: -0.5, back: -11 };
/** Low glass hall between the two. */
const LINK = { from: -1, to: 3, front: -2, back: -8, height: 4 } as const;

/** Windows of the right front from its middle: one wide one at the corner, then seven narrow ones. */
const CORNER_WINDOW = -10.7;
const COLUMNS = Array.from({ length: 7 }, (_, i) => -7.4 + i * 3.07);
/** Ochre panels: the column of windows they go around, and how many floors they reach up. */
const PANELS = [[1, 4], [2, 6], [3, 6], [4, 4]] as const;
const PANEL_WIDTH = 2.75;
/** The door is below the middle of the panels. */
const DOOR = RIGHT.x + (COLUMNS[2] + COLUMNS[3]) / 2;
const GATE = 3.5;

export function buildYurtkur({ scene, colliders, buildings }: CityContext, width: number, depth: number, title: string, subtitle: string): THREE.Group {
  const group = new THREE.Group();
  group.name = 'yurtkur';
  const paint = (color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const [wall, trim, base] = [paint(0xfdfcf8), paint(0xdedbd2), paint(0x9b978e)];
  const [ochre, frame, dark] = [paint(0xd99a1f), paint(0xa8703a, 0.7), paint(0x3a3f45, 0.6, 0.3)];
  const [steel, lawn] = [paint(0xc9ced2, 0.4, 0.6), paint(0x5c7f3c, 0.95)];
  const glass = litWindows(paint(0x2b3a45, 0.18, 0.3));

  const addWindow = (face: THREE.Object3D, x: number, y: number, w: number, out: number): void => {
    partBox(face, w + 0.26, 1.86, 0.12, frame, x, y, out + 0.04, false);
    partPanel(face, w, 1.6, glass, x, y, out + 0.115);
    if (w > 1.5) partBox(face, 0.08, 1.6, 0.05, frame, x, y, out + 0.12, false);
  };

  for (const { x, width: w, front, back } of [RIGHT, LEFT]) {
    const [deep, z] = [front - back, (front + back) / 2];
    partBox(group, w, HEIGHT, deep, wall, x, HEIGHT / 2, z);
    partBox(group, w + 0.12, 0.7, deep + 0.12, base, x, 0.35, z, false);
    // Parapet, and the housing of the lift
    partBox(group, w + 0.2, 0.25, deep + 0.2, trim, x, HEIGHT + 0.1, z, false);
    partBox(group, 5, 2.4, 4, trim, x + 4, HEIGHT + 1.4, z - 1);
    const rear = wallFace(group, x, back, Math.PI);
    for (let column = 0; column < 8; column++) for (let floor = 0; floor < FLOORS; floor++) addWindow(rear, (column - 3.5) * 3.2, floor * FLOOR + WINDOW_Y, 0.95, 0);
  }

  // --- Right slab: ochre panels, and a strip of glass at both ends
  const front = wallFace(group, RIGHT.x, RIGHT.front, 0);
  for (const [column, floors] of PANELS) partBox(front, PANEL_WIDTH, floors * FLOOR + 0.2, 0.3, ochre, COLUMNS[column], (floors * FLOOR + 0.2) / 2, 0, false);
  for (let floor = 0; floor < FLOORS; floor++) {
    const y = floor * FLOOR + WINDOW_Y;
    addWindow(front, CORNER_WINDOW, y, 2.4, 0);
    COLUMNS.forEach((x, column) => {
      const panel = PANELS.find(([at]) => at === column);
      // The entrance takes the place of the two windows in the middle
      if (floor === 0 && (column === 2 || column === 3)) return;
      addWindow(front, x, y, 0.95, panel && floor < panel[1] ? 0.15 : 0);
    });
  }
  for (const side of [-1, 1]) {
    const end = wallFace(group, RIGHT.x + (side * RIGHT.width) / 2, (RIGHT.front + RIGHT.back) / 2, (side * Math.PI) / 2);
    // Towards the street, where the left slab does not hide it
    const x = side * -3.8;
    const from = 1;
    partBox(end, 2.9, HEIGHT - 1.6, 0.1, dark, x, (HEIGHT - 1.6) / 2 + from, 0.03, false);
    partPanel(end, 2.6, HEIGHT - 1.9, glass, x, (HEIGHT - 1.6) / 2 + from, 0.09);
    partBox(end, 0.1, HEIGHT - 1.9, 0.08, dark, x, (HEIGHT - 1.6) / 2 + from, 0.1, false);
    for (let y = from + 1.6; y < HEIGHT - 1; y += FLOOR / 2) partBox(end, 2.6, 0.12, 0.08, dark, x, y, 0.1, false);
  }

  // --- Left slab: even rows of windows, a round corner and a dark rail along the roof
  const plain = wallFace(group, LEFT.x, LEFT.front, 0);
  for (let floor = 0; floor < FLOORS; floor++) for (let column = 0; column < 7; column++) addWindow(plain, (column - 3) * 3.7, floor * FLOOR + WINDOW_Y, 0.95, 0);
  const corner = LEFT.x - LEFT.width / 2 + 0.6;
  partCylinder(group, 1, 1, HEIGHT - 0.8, wall, corner, (HEIGHT - 0.8) / 2, LEFT.front - 0.4, 14);
  partCylinder(group, 1.12, 1.12, 0.4, dark, corner, HEIGHT - 0.7, LEFT.front - 0.4, 14);
  partBox(group, LEFT.width - 0.4, 0.5, 0.1, dark, LEFT.x, HEIGHT + 0.5, LEFT.front - 0.2, false);

  // --- Glass hall between the slabs
  const link = { x: (LINK.from + LINK.to) / 2, z: (LINK.front + LINK.back) / 2, width: LINK.to - LINK.from, depth: LINK.front - LINK.back };
  partBox(group, link.width, LINK.height, link.depth, wall, link.x, LINK.height / 2, link.z);
  partBox(group, link.width - 0.4, 2.8, 0.1, glass, link.x, 1.8, LINK.front + 0.03, false);
  for (const x of [-0.9, 0.9]) partBox(group, 0.1, 2.8, 0.14, dark, link.x + x, 1.8, LINK.front + 0.05, false);

  // --- Entrance below a canopy with the name
  const door = RIGHT.front + 0.15;
  partBox(group, 5.2, 2.8, 0.14, dark, DOOR, 1.5, door + 0.04, false);
  for (const x of [-1.8, -0.6, 0.6, 1.8]) partPanel(group, 1.08, 2.5, glass, DOOR + x, 1.45, door + 0.12);
  partBox(group, 10.6, 0.3, 2.6, trim, DOOR, 3.2, door + 1.3);
  for (const x of [-4.9, 4.9]) partCylinder(group, 0.12, 0.12, 3.05, steel, DOOR + x, 1.525, door + 2.3, 10);
  partBox(group, 6, 0.14, 2.4, base, DOOR, 0.07, door + 1.2, false);
  partBox(group, 10.6, 1.5, 0.16, wall, DOOR, 4.05, door + 2.4, false);
  const board = shinesAtNight(createTextTexture([{ text: title, size: 62, color: '#12355f' }, { text: subtitle, size: 36, color: '#a3312a' }], '#f6f5f1', undefined, 1024, 145));
  partPanel(group, 10.4, 1.44, new THREE.MeshStandardMaterial({ map: board, roughness: 0.6 }), DOOR, 4.05, door + 2.5).name = 'yurtkur-name';

  // --- Forecourt: lawns, benches, flag and a fence that is open in front of the door
  const fence = depth / 2 - 0.4;
  const lawns = [{ from: -28, to: -2, back: 1.6 }, { from: DOOR + 6, to: 28.5, back: 6.4 }];
  for (const { from, to, back } of lawns) partBox(group, to - from, 0.1, fence - 0.6 - back, lawn, (from + to) / 2, 0.08, (fence - 0.6 + back) / 2, false);
  for (const x of [-20, -10]) {
    partBox(group, 2, 0.1, 0.5, frame, x, 0.5, 1, false);
    for (const leg of [-0.8, 0.8]) partBox(group, 0.1, 0.45, 0.45, dark, x + leg, 0.23, 1, false);
  }
  addFlagpole(group, 6, 8.6, 10, steel);
  for (const [from, to] of [[-width / 2, DOOR - GATE], [DOOR + GATE, width / 2]]) {
    const [length, middle] = [to - from, (from + to) / 2];
    partBox(group, length, 0.5, 0.24, trim, middle, 0.25, fence, false);
    for (const y of [0.8, 1.5]) partBox(group, length, 0.05, 0.05, dark, middle, y, fence, false);
    const bars = Math.round(length / 0.5);
    for (let i = 0; i <= bars; i++) partBox(group, 0.04, 1.1, 0.04, dark, from + (i * length) / bars, 1.02, fence, false);
    addBoxCollider(colliders, middle, fence, length, 0.24, 'yurt fence');
  }

  collapseByMaterial(group);
  // Trees share their shapes with the rest of the city, so they stay out of the merged walls
  for (const [x, z, scale] of [[-25, 6, 1], [-21, 7, 0.8], [-6, 6, 0.9], [25.5, 8.2, 0.7]]) group.add(buildTree('cypress', x, 0.1, z, { scale, colliders }));
  group.add(buildTree('oleander', -13.5, 0.1, 6.5, { scale: 0.7, colliders }));
  scene.add(group);

  for (const { x, width: w, front: near, back } of [RIGHT, LEFT]) {
    addBoxCollider(colliders, x, (near + back) / 2, w, near - back, NAME);
    buildings.push({ x, z: (near + back) / 2, width: w, depth: near - back, color: '#e6e2d8', label: NAME });
  }
  addBoxCollider(colliders, link.x, link.z, link.width, link.depth, NAME);
  for (const x of [-4.9, 4.9]) addBoxCollider(colliders, DOOR + x, door + 2.3, 0.24, 0.24, 'canopy post');
  return group;
}
