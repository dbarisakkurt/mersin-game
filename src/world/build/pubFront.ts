/** Front of a pub: painted timber around the windows, gilded letters below brass lamps, a hanging sign, and barrels with stools under strings of bulbs. */
import * as THREE from 'three';
import type { ShopBuildingSpec } from '../../data/city/types';
import type { BoxCollider } from '../../types';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel, partSphere, setViewDistance } from '../items/common';
import { LAMP_BULB } from '../night';
import { PUB_BARRELS, PUB_DOOR, PUB_STOOL, pubBarrels } from '../pubs';
import { SHOP_COUNTER, SHOP_FLOOR, shopWindowWidth, WINDOW } from '../shopInteriors';
import type { CityMaterials } from './materials';

const DETAIL_DISTANCE = 180;
/** Lower edge of the board with the name, and top of the ground floor. */
const BOARD = 2.95;
const TOP = 3.86;
/** Posts of the bulb strings stand this far from the wall. */
const STRING_REACH = 4.3;
const SERIF = 'Georgia, "Times New Roman", serif';

function canvasMaterial(width: number, height: number, glow: number, paint: (c: CanvasRenderingContext2D) => void): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to paint the front of a pub.');
  paint(c);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow });
}

/** Gilded letters with a dark edge between two thin lines. */
const boardMaterial = ({ shopName, shopSub, signBg, signText, signAccent }: ShopBuildingSpec): THREE.MeshStandardMaterial =>
  canvasMaterial(2048, 128, 0.28, (c) => {
    c.fillStyle = signBg;
    c.fillRect(0, 0, 2048, 128);
    c.strokeStyle = signAccent;
    c.lineWidth = 3;
    c.strokeRect(10, 9, 2028, 110);
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = `bold 84px ${SERIF}`;
    c.lineJoin = 'round';
    c.lineWidth = 9;
    c.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    c.strokeText(shopName, 1024, 68, 900);
    c.fillStyle = signText;
    c.fillText(shopName, 1024, 68, 900);
    c.font = `italic 34px ${SERIF}`;
    c.fillStyle = signAccent;
    const [left, right] = [shopSub.split(' • ').slice(0, 2).join(' • '), shopSub.split(' • ').slice(2).join(' • ')];
    c.fillText(left, 300, 68, 480);
    c.fillText(right, 1748, 68, 480);
  });

/** A full mug in a ring, for the sign across the pavement. */
const mugMaterial = ({ signBg, signAccent }: ShopBuildingSpec): THREE.MeshStandardMaterial =>
  canvasMaterial(256, 256, 0.3, (c) => {
    c.fillStyle = signBg;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = signAccent;
    c.lineWidth = 9;
    c.beginPath();
    c.arc(128, 128, 112, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 15;
    c.beginPath();
    c.arc(168, 144, 30, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    c.fillStyle = '#d98f1f';
    c.fillRect(80, 92, 88, 104);
    c.fillStyle = 'rgba(255, 226, 150, 0.55)';
    for (const x of [94, 118, 142]) c.fillRect(x, 108, 9, 78);
    c.fillStyle = '#fff8e8';
    for (const [x, y, r] of [[88, 88, 19], [112, 78, 23], [138, 78, 22], [160, 89, 18]]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.fillRect(80, 86, 88, 17);
  });

const chalkMaterial = (): THREE.MeshStandardMaterial =>
  canvasMaterial(256, 384, 0.12, (c) => {
    c.fillStyle = '#20262a';
    c.fillRect(0, 0, 256, 384);
    c.textAlign = 'center';
    const line = (text: string, y: number, size: number, color: string): void => {
      c.font = `bold ${size}px "Comic Sans MS", "Chalkboard SE", sans-serif`;
      c.fillStyle = color;
      c.fillText(text, 128, y, 228);
    };
    line('BU AKŞAM', 58, 38, '#f4efe0');
    line('CANLI MÜZİK', 112, 34, '#f2c14e');
    line('21.00', 158, 38, '#f2c14e');
    line('FIÇI BİRA', 226, 32, '#f4efe0');
    line('PATATES • SOSİS', 272, 26, '#d9e4e8');
    line('MAÇ YAYINI', 326, 32, '#9fd3a8');
  });

let shared: { brass: THREE.MeshStandardMaterial; bulb: THREE.MeshStandardMaterial; amber: THREE.MeshStandardMaterial; chalk: THREE.MeshStandardMaterial } | undefined;
const fittings = (): NonNullable<typeof shared> => (shared ??= {
  brass: new THREE.MeshStandardMaterial({ color: 0xc49a4a, roughness: 0.35, metalness: 0.55 }),
  bulb: new THREE.MeshStandardMaterial({ color: 0xffe7b0, emissive: 0xffb84d, emissiveIntensity: 0.9, roughness: 0.4 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xc9852e, emissive: 0xe08a24, emissiveIntensity: 0.4, roughness: 0.25 }),
  chalk: chalkMaterial(),
});

const plain = (color: THREE.ColorRepresentation, roughness = 0.7): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });

/** Pilasters, panels, door and coloured fanlights around the window of the bar room. */
function addJoinery(front: THREE.Group, spec: ShopBuildingSpec, faceDist: number, materials: CityMaterials): void {
  const paint = plain(spec.signBg, 0.45);
  const trim = plain(spec.awningA, 0.5);
  const { brass, amber } = fittings();
  const width = shopWindowWidth(spec);
  const half = width / 2;
  const z = faceDist + 0.14;
  const doorLeft = PUB_DOOR.x - PUB_DOOR.width / 2;
  const doorRight = PUB_DOOR.x + PUB_DOOR.width / 2;

  const pilaster = (x: number, w = 0.34): void => {
    partBox(front, w, BOARD, 0.26, paint, x, BOARD / 2, z);
    partBox(front, w + 0.1, 0.34, 0.34, trim, x, 0.17, z, false);
    partBox(front, w + 0.12, 0.14, 0.36, trim, x, BOARD - 0.1, z, false);
    partBox(front, w - 0.14, BOARD - 0.95, 0.03, trim, x, BOARD / 2 + 0.05, z + 0.14, false);
  };
  for (const x of [-half - 0.1, doorLeft - 0.17, doorRight + 0.17, half + 0.1]) pilaster(x);

  for (const [from, to] of [[-half + 0.07, doorLeft - 0.34], [doorRight + 0.34, half - 0.07]]) {
    const bays = Math.max(1, Math.round((to - from) / 2.6));
    const bay = (to - from) / bays;
    // Panelled boards below the glass, a sill, and a row of amber panes on top
    partBox(front, to - from, 0.78, 0.16, paint, (from + to) / 2, 0.39, z, false);
    partBox(front, to - from, 0.07, 0.36, trim, (from + to) / 2, 0.8, z + 0.05, false);
    partBox(front, to - from, 0.09, 0.18, paint, (from + to) / 2, 2.3, z, false);
    partPanel(front, to - from, WINDOW.top - 2.34, amber, (from + to) / 2, (WINDOW.top + 2.34) / 2, z - 0.02);
    for (let i = 0; i < bays; i++) {
      const x = from + (i + 0.5) * bay;
      partBox(front, bay - 0.5, 0.48, 0.03, trim, x, 0.42, z + 0.09, false);
      partBox(front, bay - 0.7, 0.32, 0.04, paint, x, 0.42, z + 0.1, false);
      for (let k = 1; k < 5; k++) partBox(front, 0.035, WINDOW.top - 2.34, 0.05, paint, from + (i + k / 5) * bay, (WINDOW.top + 2.34) / 2, z, false);
      if (i > 0) partBox(front, 0.16, 2.1, 0.2, paint, from + i * bay, 1.85, z, false);
    }
    partBox(front, to - from, 0.03, 0.05, paint, (from + to) / 2, (WINDOW.top + 2.34) / 2, z, false);
  }

  // Two door leaves with glass in the upper half
  partBox(front, PUB_DOOR.width, 0.12, 0.5, materials.concrete, PUB_DOOR.x, 0.06, z + 0.18, false);
  for (const side of [-1, 1]) {
    const leaf = PUB_DOOR.width / 2 - 0.03;
    const x = PUB_DOOR.x + (side * PUB_DOOR.width) / 4;
    partBox(front, leaf, 0.95, 0.08, trim, x, 0.6, z, false);
    partBox(front, leaf - 0.3, 0.6, 0.04, paint, x, 0.6, z + 0.05, false);
    for (const y of [1.1, 2.26]) partBox(front, leaf, 0.12, 0.08, trim, x, y, z, false);
    for (const end of [-1, 1]) partBox(front, 0.12, 1.2, 0.08, trim, x + end * (leaf / 2 - 0.06), 1.68, z, false);
    partBox(front, 0.035, 0.5, 0.06, brass, PUB_DOOR.x + side * 0.12, 1.15, z + 0.08, false);
  }
  partPanel(front, PUB_DOOR.width, WINDOW.top - 2.34, amber, PUB_DOOR.x, (WINDOW.top + 2.34) / 2, z - 0.02);
}

/** The board with the name, its lamps, and the sign that hangs across the pavement. */
function addSigns(front: THREE.Group, spec: ShopBuildingSpec, faceDist: number): void {
  const paint = plain(spec.signBg, 0.45);
  const trim = plain(spec.awningA, 0.5);
  const { brass, bulb } = fittings();
  const width = spec.width - 0.1;
  partBox(front, width, TOP - BOARD, 0.3, paint, 0, (TOP + BOARD) / 2, faceDist + 0.2);
  partBox(front, width + 0.1, 0.12, 0.56, trim, 0, TOP + 0.02, faceDist + 0.3);
  partBox(front, width + 0.04, 0.07, 0.42, trim, 0, BOARD, faceDist + 0.24, false);
  // The letters keep their proportions, whatever the width of the house
  const board = Math.min(width - 0.6, 12.4);
  partPanel(front, board, board / 16, boardMaterial(spec), 0, (TOP + BOARD) / 2, faceDist + 0.36);
  const lamps = Math.round(width / 3.4);
  for (let i = 0; i < lamps; i++) {
    const x = ((i + 0.5) / lamps - 0.5) * width;
    partBox(front, 0.03, 0.34, 0.03, brass, x, TOP + 0.24, faceDist + 0.5, false);
    partBox(front, 0.03, 0.03, 0.42, brass, x, TOP + 0.41, faceDist + 0.7, false);
    partCylinder(front, 0.05, 0.15, 0.16, brass, x, TOP + 0.31, faceDist + 0.92, 10);
    partSphere(front, 0.075, bulb, x, TOP + 0.22, faceDist + 0.92, 8, 6);
  }
  for (const side of [-1, 1]) {
    const x = PUB_DOOR.x + side * (PUB_DOOR.width / 2 + 0.17);
    partBox(front, 0.15, 0.26, 0.15, bulb, x, 2.1, faceDist + 0.4, false);
    for (const y of [1.95, 2.26]) partBox(front, 0.2, 0.04, 0.2, brass, x, y, faceDist + 0.4, false);
  }

  const blade = spec.width / 2 - 0.4;
  const mug = mugMaterial(spec);
  partBox(front, 0.05, 0.05, 1.3, brass, blade, TOP + 1.05, faceDist + 0.65, false);
  partBox(front, 0.08, 0.96, 0.96, trim, blade, TOP + 0.5, faceDist + 0.75);
  for (const side of [-1, 1]) partPanel(front, 0.86, 0.86, mug, blade + side * 0.045, TOP + 0.5, faceDist + 0.75, (side * Math.PI) / 2);
}

function addBarrel(parent: THREE.Object3D, x: number, y: number, z: number, oak: THREE.Material, iron: THREE.Material): void {
  partCylinder(parent, 0.33, 0.27, 0.48, oak, x, y + 0.24, z, 12);
  partCylinder(parent, 0.27, 0.33, 0.48, oak, x, y + 0.72, z, 12);
  for (const [at, radius] of [[0.1, 0.295], [0.38, 0.33], [0.58, 0.33], [0.86, 0.295]]) partCylinder(parent, radius, radius, 0.045, iron, x, y + at, z, 12);
}

/** Barrels, stools, glasses, kegs and the chalkboard on the pavement. */
function addPavement(front: THREE.Group, spec: ShopBuildingSpec, faceDist: number, colliders: BoxCollider[]): void {
  const details = new THREE.Group();
  details.name = 'pub-terrace';
  const [oak, iron, top, leather, beer, foam, steel, leaves, dish] = [0x8a5a30, 0x34383b, 0x5b3a20, 0x5a2418, 0xe09a25, 0xfff6e2, 0xb4bcc0, 0x3f7238, 0xd9b574].map((color) => plain(color));
  const z = faceDist + PUB_BARRELS.from;
  const barrels = pubBarrels(spec.width);
  barrels.forEach((x, i) => {
    addBarrel(details, x, 0, z, oak, iron);
    partCylinder(details, 0.46, 0.46, 0.05, top, x, 0.99, z, 16);
    for (const side of [-1, 1]) {
      const stool = x + side * PUB_STOOL.beside;
      partCylinder(details, 0.19, 0.19, 0.07, leather, stool, PUB_STOOL.height, z, 12);
      partCylinder(details, 0.03, 0.03, PUB_STOOL.height, iron, stool, PUB_STOOL.height / 2, z, 6);
      partCylinder(details, 0.2, 0.22, 0.03, iron, stool, 0.02, z, 12);
      partCylinder(details, 0.15, 0.15, 0.02, iron, stool, 0.3, z, 10);
      partCylinder(details, 0.042, 0.034, 0.15, beer, x + side * 0.2, 1.09, z + 0.16, 10);
      partCylinder(details, 0.044, 0.043, 0.035, foam, x + side * 0.2, 1.18, z + 0.16, 10);
    }
    // Nuts on one, chips on the next
    partCylinder(details, 0.1, 0.07, 0.05, i % 2 ? foam : dish, x, 1.04, z - 0.18, 10);
    addBoxCollider(colliders, x, z, 2, 0.8, 'fıçı masa');
  });

  // Steel kegs beside the door to the flats
  const kegs = -spec.width / 2 + 1.75;
  for (const [dx, y] of [[0, 0], [0.46, 0], [0.23, 0.56]]) {
    partCylinder(details, 0.2, 0.2, 0.54, steel, kegs + dx, y + 0.27, faceDist + 0.62, 12);
    for (const at of [0.17, 0.37]) partCylinder(details, 0.212, 0.212, 0.03, steel, kegs + dx, y + at, faceDist + 0.62, 12);
  }
  addBoxCollider(colliders, kegs + 0.23, faceDist + 0.62, 0.95, 0.5, 'fıçı');

  // Two posts in planters carry the strings of bulbs
  const { bulb, chalk } = fittings();
  const posts = [-spec.width / 2 + 1.7, spec.width / 2 - 0.7];
  for (const x of posts) {
    partBox(details, 0.6, 0.5, 0.6, top, x, 0.25, faceDist + STRING_REACH);
    for (const [dx, dz] of [[-0.15, 0.1], [0.14, 0.12], [0, -0.14]]) partSphere(details, 0.24, leaves, x + dx, 0.62, faceDist + STRING_REACH + dz, 7, 5);
    partCylinder(details, 0.035, 0.045, 3.1, iron, x, 1.55, faceDist + STRING_REACH, 6);
    addBoxCollider(colliders, x, faceDist + STRING_REACH, 0.6, 0.6, 'saksı');
  }

  // A-board with the programme of the evening
  const boardX = PUB_DOOR.x - PUB_DOOR.width / 2 - 0.5;
  for (const lean of [-1, 1]) partBox(details, 0.62, 1, 0.04, top, boardX, 0.5, faceDist + 1.25 + lean * 0.15).rotation.x = lean * -0.15;
  collapseVertexColored(details, 0.65, 0.05);
  setViewDistance(details, DETAIL_DISTANCE);
  front.add(details);
  partPanel(front, 0.54, 0.86, chalk, boardX, 0.53, faceDist + 1.425).rotation.x = -0.15;

  const lights = new THREE.Group();
  // At night all these bulbs together give as much light as two street lamps
  for (const x of [-spec.width / 4, spec.width / 4]) {
    const lamp = new THREE.Object3D();
    lamp.name = LAMP_BULB;
    lamp.position.set(x, 3, faceDist + STRING_REACH * 0.55);
    lights.add(lamp);
  }
  const string = (from: THREE.Vector3, to: THREE.Vector3): void => {
    const count = Math.round(from.distanceTo(to) / 0.62);
    const sag = from.distanceTo(to) * 0.045;
    const at = (t: number): THREE.Vector3 => from.clone().lerp(to, t).setY(from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * sag);
    lights.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at)), 12, 0.012, 3), iron));
    for (let i = 1; i < count; i++) {
      const spot = at(i / count);
      partSphere(lights, 0.05, bulb, spot.x, spot.y - 0.06, spot.z, 6, 4).castShadow = false;
    }
  };
  const [left, right] = posts.map((x) => new THREE.Vector3(x, 3.05, faceDist + STRING_REACH));
  const hook = (t: number): THREE.Vector3 => new THREE.Vector3(left.x + (right.x - left.x) * t, 3.6, faceDist + 0.45);
  string(left, right);
  string(left, hook(0));
  string(left, hook(0.5));
  string(right, hook(0.5));
  string(right, hook(1));
  front.add(lights);
}

/** Beer taps on the counter and a lamp above it; the rest of the room is in shopInterior.ts. */
function addTaps(front: THREE.Group, faceDist: number): void {
  const { brass, bulb } = fittings();
  const { x, behind } = SHOP_COUNTER;
  const z = faceDist - behind;
  const y = SHOP_FLOOR + 1;
  partBox(front, 0.9, 0.07, 0.12, brass, x + 0.35, y + 0.38, z, false);
  for (const dx of [-0.38, 0.38]) partCylinder(front, 0.035, 0.04, 0.38, brass, x + 0.35 + dx, y + 0.19, z, 8);
  for (let i = 0; i < 4; i++) partCylinder(front, 0.022, 0.016, 0.2, brass, x + 0.05 + i * 0.2, y + 0.5, z, 6);
  for (const dx of [-0.9, 0, 0.9]) {
    partCylinder(front, 0.05, 0.16, 0.14, brass, x + dx, 2.3, z, 10);
    partSphere(front, 0.07, bulb, x + dx, 2.23, z, 8, 6);
  }
}

/** In front of the ground floor, whose wall is `faceDist` metres towards +Z. */
export function addPubFront(parent: THREE.Object3D, spec: ShopBuildingSpec, faceDist: number, colliders: BoxCollider[], materials: CityMaterials): void {
  const front = new THREE.Group();
  front.name = 'pub-front';
  addJoinery(front, spec, faceDist, materials);
  addSigns(front, spec, faceDist);
  addPavement(front, spec, faceDist, colliders);
  addTaps(front, faceDist);
  parent.add(front);
}
