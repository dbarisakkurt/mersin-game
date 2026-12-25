/** Direction boards on a mast that reaches over the lanes in front of a crossroads. */
import * as THREE from 'three';
import type { OverheadSignData, SignDestinationData } from '../../data/city/types';
import type { BoxCollider } from '../../types';
import { addBoxCollider, partBox, partCylinder, partPanel } from './common';

type Turn = 'left' | 'ahead' | 'right';
const TURNS: readonly Turn[] = ['left', 'ahead', 'right'];

const BLUE = '#0b4ea2';
const BROWN = '#7a4420';
/** Units one board is drawn in. */
const [BOARD_W, BOARD_H] = [512, 320];
/** Metres of all boards together, of one board, and of the gap between two. */
const [SPAN, HEIGHT, GAP] = [10.6, 2.15, 0.14];
/** Lower edge of the boards: buses pass below. */
const CLEARANCE = 5.3;
/** From the mast to the closest edge of the boards, which end above the kerb lane. */
const INSET = 1.6;

function drawArrow(c: CanvasRenderingContext2D, turn: Turn, x: number, y: number): void {
  c.save();
  c.translate(x, y);
  if (turn === 'left') c.scale(-1, 1);
  c.strokeStyle = c.fillStyle = '#ffffff';
  c.lineWidth = 17;
  c.lineJoin = 'round';
  c.beginPath();
  if (turn === 'ahead') {
    c.moveTo(0, 46);
    c.lineTo(0, -14);
  } else {
    c.moveTo(-26, 46);
    c.lineTo(-26, -8);
    c.lineTo(14, -8);
  }
  c.stroke();
  c.beginPath();
  if (turn === 'ahead') for (const [px, py] of [[-30, -10], [0, -50], [30, -10]]) c.lineTo(px, py);
  else for (const [px, py] of [[10, -38], [50, -8], [10, 22]]) c.lineTo(px, py);
  c.fill();
  c.restore();
}

function drawBoard(c: CanvasRenderingContext2D, turn: Turn, destinations: readonly SignDestinationData[]): void {
  c.fillStyle = BLUE;
  c.fillRect(0, 0, BOARD_W, BOARD_H);
  c.strokeStyle = '#ffffff';
  c.lineWidth = 7;
  c.strokeRect(10, 10, BOARD_W - 20, BOARD_H - 20);
  // The arrow stands on the side it points to
  const arrowX = turn === 'left' ? 72 : BOARD_W - 72;
  drawArrow(c, turn, arrowX, BOARD_H / 2);
  const [from, to] = turn === 'left' ? [140, BOARD_W - 26] : [26, BOARD_W - 140];
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 58px "Helvetica Neue", Arial, sans-serif';
  destinations.forEach(({ name, tourist }, row) => {
    const y = BOARD_H / 2 + (row - (destinations.length - 1) / 2) * 112;
    if (tourist) {
      c.fillStyle = BROWN;
      c.fillRect(from, y - 46, to - from, 92);
      c.lineWidth = 3;
      c.strokeRect(from, y - 46, to - from, 92);
    }
    c.fillStyle = '#ffffff';
    c.fillText(name, (from + to) / 2, y + 3, to - from - 20);
  });
}

const COLUMNS = 8;
/** Greys of the mast and of the backs of the boards, painted in a strip below the boards. */
const SWATCH = 32;
const STEEL = 0;
const BACK = 1;
const GREYS = ['#9aa1a5', '#7d8488'];

const boardsOf = (sign: OverheadSignData): Array<readonly [Turn, readonly SignDestinationData[]]> => TURNS.flatMap((turn) => {
  const destinations = sign[turn];
  return destinations?.length ? [[turn, destinations] as const] : [];
});

/**
 * Builder for these signs. All of them share one picture and one material, so
 * that the city needs no more than one mesh for the signs in a neighbourhood.
 */
export function createOverheadSignBuilder(signs: readonly OverheadSignData[]): (scene: THREE.Object3D, sign: OverheadSignData, colliders?: BoxCollider[]) => THREE.Group {
  const all = signs.flatMap((sign) => boardsOf(sign).map(([turn, destinations]) => ({ sign, turn, destinations })));
  const canvas = document.createElement('canvas');
  const [width, height] = [COLUMNS * BOARD_W, Math.ceil(all.length / COLUMNS) * BOARD_H + SWATCH];
  // Three quarters of the size it is drawn at is sharp enough from a car
  [canvas.width, canvas.height] = [width * 0.75, height * 0.75];
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to create the direction signs.');
  c.scale(0.75, 0.75);
  all.forEach(({ turn, destinations }, i) => {
    c.save();
    c.translate((i % COLUMNS) * BOARD_W, Math.floor(i / COLUMNS) * BOARD_H);
    drawBoard(c, turn, destinations);
    c.restore();
  });
  GREYS.forEach((grey, i) => {
    c.fillStyle = grey;
    c.fillRect(i * SWATCH, height - SWATCH, SWATCH, SWATCH);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.48, metalness: 0.1 });

  /** Makes a mesh show the part of the picture that starts at (x, y). */
  const show = (mesh: THREE.Mesh, x: number, y: number, w: number, h: number): THREE.Mesh => {
    const uv = (mesh.geometry as THREE.BufferGeometry).getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / width, 1 - (y + (1 - uv.getY(i)) * h) / height);
    return mesh;
  };
  const grey = (mesh: THREE.Mesh, index: number): THREE.Mesh => show(mesh, index * SWATCH + SWATCH / 2, height - SWATCH / 2, 0, 0);

  /** The mast stands at (0, 0) and its arm reaches along -X; the boards face +Z, towards the traffic. */
  return (scene, sign, colliders) => {
    const boards = boardsOf(sign);
    const first = all.findIndex((board) => board.sign === sign);
    const group = new THREE.Group();
    group.name = 'overhead-sign';
    const middle = CLEARANCE + HEIGHT / 2;
    const reach = INSET + SPAN;
    grey(partBox(group, 0.8, 0.24, 0.8, material, 0, 0.12, 0), BACK);
    grey(partCylinder(group, 0.15, 0.21, CLEARANCE + HEIGHT + 0.1, material, 0, (CLEARANCE + HEIGHT + 0.1) / 2, 0, 12), STEEL);
    for (const y of [middle - 0.6, middle + 0.6]) grey(partCylinder(group, 0.08, 0.1, reach, material, -reach / 2, y, 0, 8), STEEL).rotation.z = Math.PI / 2;
    for (let x = 0.8; x < reach; x += 1.9) grey(partBox(group, 0.07, 1.2, 0.07, material, -x, middle, 0), STEEL);

    const board = (SPAN - GAP * (TURNS.length - 1)) / TURNS.length;
    boards.forEach((_, i) => {
      // Two boards hang above the lanes, clear of the mast
      const x = -reach + ((TURNS.length - boards.length) * (board + GAP)) / 2 + board / 2 + i * (board + GAP);
      grey(partBox(group, board, HEIGHT, 0.08, material, x, middle, 0.16), BACK);
      const at = first + i;
      const face = show(partPanel(group, board - 0.04, HEIGHT - 0.04, material, x, middle, 0.215), (at % COLUMNS) * BOARD_W, Math.floor(at / COLUMNS) * BOARD_H, BOARD_W, BOARD_H);
      // The same flags as the other parts, so that all of them are merged into one mesh
      face.castShadow = face.receiveShadow = true;
    });
    addBoxCollider(colliders, 0, 0, 0.8, 0.8, 'overhead sign mast');
    scene.add(group);
    return group;
  };
}
