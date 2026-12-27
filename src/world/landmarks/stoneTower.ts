/**
 * Stone-clad tax office tower across the street from Metropol. From photos: a
 * plain beige block cut open at the street corner, where a strip of glass runs
 * up between two sharp wall ends, with small square windows in loose fields and
 * a few openings several floors high that have a slanted glass wall inside.
 */
import * as THREE from 'three';
import { collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from '../items/common';
import { createGlazingTexture, createStoneCladdingTexture } from './stoneTowerTextures';
import { addBoxCollider, type LandmarkBuildContext } from './shared';
import { litWindows } from '../night';

export interface StoneTowerSpec {
  width: number;
  depth: number;
  floors: number;
  color: string;
  title: string;
}

type Range = readonly [from: number, to: number];
type Point = readonly [x: number, y: number, z: number];
/** Part of a face: `across` from the glass corner and `up` over the office floors, both 0 to 1. */
interface Area { across: Range; up: Range }
interface FacePattern { voids: Area[]; windows: Area[]; portal: Range }

const FLOOR = 3.3;
const LOBBY = 6.4;
const PARAPET = 2.4;
const WALL = 0.5;
/** How much of both walls is missing at the glass corner. */
const GAP = 2.8;
const PORTAL_HEIGHT = 5;

/** Face on the right of the glass corner, with the signs. */
const RIGHT: FacePattern = {
  voids: [{ across: [0.24, 0.6], up: [0.16, 0.44] }, { across: [0.24, 0.56], up: [0.76, 0.92] }],
  windows: [
    { across: [0.2, 0.96], up: [0.05, 0.09] },
    { across: [0.24, 0.96], up: [0.5, 0.73] },
    { across: [0.64, 0.96], up: [0.77, 0.96] },
    { across: [0.13, 0.2], up: [0.72, 0.77] },
  ],
  portal: [0.44, 0.88],
};
const LEFT: FacePattern = {
  voids: [{ across: [0.3, 0.6], up: [0.5, 0.73] }],
  windows: [
    { across: [0.2, 0.84], up: [0.05, 0.41] },
    { across: [0.16, 0.34], up: [0.45, 0.5] },
    { across: [0.68, 0.96], up: [0.45, 0.5] },
    { across: [0.2, 0.96], up: [0.77, 1] },
  ],
  portal: [0.4, 0.84],
};

/** Flat piece with four corners, counter-clockwise from its front, with the texture in metres. */
function quad(a: Point, b: Point, c: Point, d: Point): THREE.BufferGeometry {
  const length = (p: Point, q: Point): number => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const [w, h] = [length(a, b), length(a, d)];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w, 0, w, h, 0, 0, w, h, 0, h], 2));
  geometry.computeVertexNormals();
  return geometry;
}

function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, castShadow = false): void {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

export function buildStoneTower(scene: THREE.Scene, { width, depth, floors, color, title }: StoneTowerSpec, ctx: LandmarkBuildContext): void {
  const group = new THREE.Group();
  group.name = 'stone-tower';
  const height = LOBBY + floors * FLOOR;
  const paint = (tone: number, roughness: number, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: tone, roughness, metalness });
  const stone = new THREE.MeshStandardMaterial({ map: createStoneCladdingTexture(color), roughness: 0.85 });
  const glazing = litWindows(new THREE.MeshStandardMaterial({ map: createGlazingTexture(), roughness: 0.2, metalness: 0.15 }), 0.35);
  const [reveal, pane, frame] = [paint(0x8b8272, 0.9), litWindows(paint(0x26343c, 0.15, 0.4), 0.35), paint(0x3a3f42, 0.5, 0.3)];
  const [soffit, roof, plant] = [paint(0xb5ab99, 0.95), paint(0x8e8b84, 0.95), paint(0xa8a59c, 0.85)];

  /** Recess behind an opening of a face; the glass at the back is `near` deep at x0 and `far` deep at x1. */
  const recess = (face: THREE.Group, [x0, x1]: Range, [y0, y1]: Range, near: number, far: number, back: THREE.Material): void => {
    add(face, quad([x0, y0, -near], [x1, y0, -far], [x1, y1, -far], [x0, y1, -near]), back);
    add(face, quad([x0, y0, 0], [x0, y0, -near], [x0, y1, -near], [x0, y1, 0]), stone);
    add(face, quad([x1, y0, -far], [x1, y0, 0], [x1, y1, 0], [x1, y1, -far]), stone);
    add(face, quad([x0, y0, 0], [x1, y0, 0], [x1, y0, -far], [x0, y0, -near]), stone);
    add(face, quad([x0, y1, -near], [x1, y1, -far], [x1, y1, 0], [x0, y1, 0]), soffit);
  };

  /** `corner` is the side of the glass corner as seen from the street, or of the opposite corner on the two back faces. */
  const buildFace = (turn: number, length: number, out: number, corner: 'left' | 'right', pattern: FacePattern, front: boolean): THREE.Group => {
    const face = new THREE.Group();
    face.rotation.y = turn;
    face.position.set(Math.sin(turn) * out, 0, Math.cos(turn) * out);
    group.add(face);
    const span = ([from, to]: Range): Range => (corner === 'left' ? [(from - 0.5) * length, (to - 0.5) * length] : [(0.5 - to) * length, (0.5 - from) * length]);
    const level = (up: number): number => Math.round(up * floors);

    // The faces towards the sides end behind the other two
    const end = Math.abs(Math.sin(turn)) > 0.5 ? WALL : 0;
    const x0 = -length / 2 + (front && corner === 'left' ? GAP : end);
    const x1 = length / 2 - (front && corner === 'right' ? GAP : end);
    const wall = new THREE.Shape();
    const [door0, door1] = span(pattern.portal);
    wall.moveTo(x0, 0);
    if (front) wall.lineTo(door0, 0).lineTo(door0, PORTAL_HEIGHT).lineTo(door1, PORTAL_HEIGHT).lineTo(door1, 0);
    wall.lineTo(x1, 0).lineTo(x1, height + PARAPET).lineTo(x0, height + PARAPET).closePath();
    for (const { across, up } of pattern.voids) {
      const [left, right] = span(across);
      const [bottom, top] = [LOBBY + level(up[0]) * FLOOR, LOBBY + level(up[1]) * FLOOR];
      wall.holes.push(new THREE.Path().moveTo(left, bottom).lineTo(left, top).lineTo(right, top).lineTo(right, bottom).closePath());
      const [near, far] = corner === 'left' ? [5, 1.4] : [1.4, 5];
      recess(face, [left, right], [bottom, top], near, far, glazing);
    }
    add(face, new THREE.ExtrudeGeometry(wall, { depth: WALL, bevelEnabled: false }).translate(0, 0, -WALL), stone, true);

    for (const { across, up } of pattern.windows) {
      const [left, right] = span(across);
      const columns = Math.max(1, Math.floor((right - left) / 1.75));
      for (let floor = level(up[0]); floor < Math.max(level(up[1]), level(up[0]) + 1); floor++) {
        const y = LOBBY + (floor + 0.52) * FLOOR;
        for (let column = 0; column < columns; column++) {
          const x = left + ((column + 0.5) * (right - left)) / columns;
          // The shaded top and side of the reveal show around a pane that sits low in it
          add(face, new THREE.PlaneGeometry(0.95, 1.35).translate(x, y, 0.04), reveal);
          add(face, new THREE.PlaneGeometry(0.8, 1.18).translate(x + 0.05, y - 0.06, 0.08), pane);
        }
      }
    }
    if (front) {
      recess(face, [door0, door1], [0, PORTAL_HEIGHT], 4, 4, pane);
      for (let x = door0 + 0.05; x <= door1; x += (door1 - door0 - 0.1) / 6) partBox(face, 0.1, PORTAL_HEIGHT, 0.12, frame, x, PORTAL_HEIGHT / 2, -3.92, false);
      partBox(face, door1 - door0, 0.12, 0.12, frame, (door0 + door1) / 2, 2.7, -3.92, false);
    }
    return face;
  };

  // The glass corner is at -x, +z: towards the junction and Metropol
  const signFace = buildFace(0, width, depth / 2, 'left', RIGHT, true);
  buildFace(-Math.PI / 2, depth, width / 2, 'right', LEFT, true);
  buildFace(Math.PI, width, depth / 2, 'left', RIGHT, false);
  buildFace(Math.PI / 2, depth, width / 2, 'right', LEFT, false);

  // Glass strip between the wall ends, over a recessed entrance
  const [cx, cz] = [-width / 2, depth / 2];
  const edge = WALL - 0.05;
  add(group, quad([cx + edge, LOBBY, cz - GAP], [cx + GAP, LOBBY, cz - edge], [cx + GAP, height, cz - edge], [cx + edge, height, cz - GAP]), glazing);
  add(group, quad([cx + GAP, 0, cz - edge], [cx + GAP, 0, cz - GAP], [cx + GAP, LOBBY, cz - GAP], [cx + GAP, LOBBY, cz - edge]), stone);
  add(group, quad([cx + edge, 0, cz - GAP], [cx + GAP, 0, cz - GAP], [cx + GAP, LOBBY, cz - GAP], [cx + edge, LOBBY, cz - GAP]), pane);
  const flat = (points: Array<[number, number]>, y: number): THREE.BufferGeometry =>
    new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, y, 0);
  add(group, quad([cx + GAP, LOBBY, cz - edge], [cx + edge, LOBBY, cz - GAP], [cx + GAP, LOBBY, cz - GAP], [cx + GAP, LOBBY, cz - edge]), soffit);

  const [rx, rz] = [width / 2 - 0.1, depth / 2 - 0.1];
  add(group, flat([[-rx, -rz], [rx, -rz], [rx, rz], [cx + GAP, rz], [cx + GAP, cz - edge], [cx + edge, cz - GAP], [-rx, cz - GAP]], height), roof, true);
  partBox(group, 9, 2, 7, plant, 2, height + 1, -2);
  for (const x of [-5, 8.5]) partBox(group, 2, 1.4, 2.6, frame, x, height + 0.7, -5, false);
  partCylinder(group, 0.06, 0.12, 6, frame, 4, height + 5, -2, 6);

  // Two signs over the passage, and a row of name plates beside the entrance
  const sign = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: 'T.C.', size: 34 }, { text: title, size: 54 }], '#17408b', undefined, 1024, 192), roughness: 0.45,
  });
  const blue = paint(0x17408b, 0.5);
  for (const x of [width * 0.02, width * 0.3]) {
    partBox(signFace, 6, 1.2, 0.2, blue, x, 6.3, 0.12, false);
    partPanel(signFace, 5.9, 1.1, sign, x, 6.3, 0.24);
  }
  const plate = paint(0x8a7350, 0.4, 0.5);
  for (let i = 0; i < 8; i++) partBox(signFace, 0.55, 0.8, 0.06, plate, -width / 2 + GAP + 1 + i * 0.65, 2.5, 0.04, false);

  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(ctx, 0, 0, width, depth, title, color);
}
