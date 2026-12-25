/** The two kiosks at the 20. Cadde entrance of Forum Mersin: bubble tea, and the fan shop of Mersin İdman Yurdu. Both face +Z. */
import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { buildVendor } from '../streetFurniture';
import { createAwningTexture, createSignTexture } from '../textures';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel, partSphere, setViewDistance } from './common';

const VIEW_DISTANCE = 420;
const COUNTER_TOP = 1.02;

const plain = (color: number, roughness = 0.6): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness });

function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to paint the kiosk.');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  draw(c);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Hut that is open above the counter at the front. */
function addHut(group: THREE.Group, width: number, depth: number, body: number, inside: number, board: number): void {
  const front = depth / 2;
  const [wall, dark] = [plain(body), plain(0x30373c)];
  partBox(group, width + 0.3, 0.1, depth + 0.3, dark, 0, 0.05, 0, false);
  partBox(group, width, 2.6, 0.12, plain(inside), 0, 1.4, -front + 0.06);
  for (const side of [-1, 1]) partBox(group, 0.12, 2.6, depth - 0.12, wall, side * (width / 2 - 0.06), 1.4, 0.06);
  partBox(group, width - 0.24, 0.86, 0.12, wall, 0, 0.53, front - 0.1);
  partBox(group, width - 0.24, 0.06, 0.9, plain(0xf3efe8, 0.35), 0, COUNTER_TOP - 0.03, front - 0.1);
  partBox(group, width + 0.5, 0.16, depth + 0.5, dark, 0, 2.78, 0);
  partBox(group, width + 0.1, 0.92, 0.08, plain(board), 0, 3.32, front + 0.12);
}

function addSigns(group: THREE.Group, width: number, depth: number, title: string, subtitle: string, color: string, accent: string, awningColors: readonly [string, string]): void {
  const front = depth / 2;
  const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(title, subtitle, color, '#ffffff', accent), roughness: 0.45 });
  partPanel(group, width - 0.05, 0.84, sign, 0, 3.32, front + 0.17);
  const awning = partBox(group, width + 0.2, 0.06, 1.1, new THREE.MeshStandardMaterial({ map: createAwningTexture(...awningColors), roughness: 0.75 }), 0, 2.5, front + 0.55);
  awning.rotation.x = 0.2;
}

const TEAS = [0xc99a6b, 0xf2a0b8, 0x9ccf8a, 0xb694d6, 0xf5b35a, 0x8fd0e0] as const;

/** Clear cup with black pearls at the bottom, a dome lid and a thick straw; `size` is its height. */
function addCup(group: THREE.Group, x: number, y: number, z: number, size: number, tea: number, segments = 10): void {
  const r = size * 0.28;
  partCylinder(group, r * 0.86, r * 0.76, size * 0.26, plain(0x2a1a16, 0.3), x, y + size * 0.13, z, segments);
  partCylinder(group, r, r * 0.86, size * 0.5, plain(tea, 0.25), x, y + size * 0.51, z, segments);
  partCylinder(group, r * 1.03, r, size * 0.1, plain(0xf6f1ee, 0.2), x, y + size * 0.81, z, segments);
  partSphere(group, r * 0.98, plain(0xeef3f5, 0.15), x, y + size * 0.85, z, segments, 6).scale.y = 0.55;
  partCylinder(group, r * 0.15, r * 0.15, size * 0.75, plain(0xe8447a), x + r * 0.2, y + size * 1.02, z, 7).rotation.z = -0.16;
}

export function buildBubbleTeaKiosk(scene: THREE.Object3D, colliders?: BoxCollider[]): THREE.Group {
  const [width, depth] = [4.2, 2.6];
  const front = depth / 2;
  const group = new THREE.Group();
  group.name = 'kiosk-bubbleTeaKiosk';
  addHut(group, width, depth, 0xb79ae0, 0xfbeff4, 0x6f45b0);

  // Jars of syrup and tea on the shelves
  for (const y of [1.45, 1.95]) {
    partBox(group, width - 0.6, 0.05, 0.26, plain(0xe5d3f2), 0, y, -front + 0.25, false);
    for (let i = 0; i < 11; i++) {
      partCylinder(group, 0.09, 0.09, 0.25, plain(TEAS[(i + (y > 1.5 ? 2 : 0)) % TEAS.length], 0.25), -1.5 + i * 0.3, y + 0.15, -front + 0.25, 8);
      partCylinder(group, 0.095, 0.095, 0.04, plain(0xf6f1ee), -1.5 + i * 0.3, y + 0.295, -front + 0.25, 8);
    }
  }
  // Steel urns, the bowl of pearls and finished cups on the counter
  const z = front - 0.1;
  for (const [i, x] of [-1.65, -1.25].entries()) {
    partCylinder(group, 0.16, 0.16, 0.46, plain(0xc3c9cd, 0.3), x, COUNTER_TOP + 0.23, z - 0.12, 14);
    partBox(group, 0.05, 0.05, 0.1, plain(0x2a2f34), x, COUNTER_TOP + 0.1, z + 0.08, false);
    partCylinder(group, 0.17, 0.17, 0.05, plain(TEAS[i]), x, COUNTER_TOP + 0.48, z - 0.12, 14);
  }
  partCylinder(group, 0.2, 0.13, 0.14, plain(0xf6f1ee), -0.75, COUNTER_TOP + 0.07, z, 14);
  for (let i = 0; i < 14; i++) partSphere(group, 0.04, plain(0x2a1a16, 0.25), -0.75 + Math.cos(i * 2.4) * (0.03 + (i % 4) * 0.035), COUNTER_TOP + 0.15, z + Math.sin(i * 2.4) * (0.03 + (i % 4) * 0.035), 6, 5);
  for (let i = 0; i < 6; i++) addCup(group, 0.25 + i * 0.27, COUNTER_TOP, z + (i % 2) * 0.13, 0.28, TEAS[i]);

  // Giant cup on the roof, on a plinth so that the sign does not hide it
  partBox(group, 1.2, 0.86, 1, plain(0x8f6fc4), 0, 3.29, -0.35);
  addCup(group, 0, 3.72, -0.35, 1.75, 0xd9a878, 20);
  for (let i = 0; i < 18; i++) {
    const [angle, row] = [i * 0.7, i % 3];
    partSphere(group, 0.075, plain(0x2a1a16, 0.25), Math.sin(angle) * (0.41 + row * 0.012), 3.86 + row * 0.13, -0.35 + Math.cos(angle) * (0.41 + row * 0.012), 7, 5);
  }
  collapseVertexColored(group, 0.4, 0.05);

  addSigns(group, width, depth, 'BUBBLE TEA', 'İNCİLİ ÇAY • SÜTLÜ • MEYVELİ • BUZ GİBİ', '#6f45b0', '#ffd1e3', ['#b79ae0', '#fff6fa']);
  const menu = paint(1024, 192, (c) => {
    c.fillStyle = '#fff6fa';
    c.fillRect(0, 0, 1024, 192);
    [['KLASİK SÜTLÜ', 120], ['ÇİLEK', 130], ['MATCHA', 140], ['TARO', 140], ['MANGO', 130]].forEach(([name, price], i) => {
      const x = 102 + i * 205;
      c.fillStyle = `#${TEAS[i].toString(16)}`;
      c.fillRect(x - 24, 18, 48, 66);
      c.fillStyle = '#2a1a16';
      c.fillRect(x - 24, 66, 48, 18);
      c.font = 'bold 25px Arial, sans-serif';
      c.fillStyle = '#4a2a80';
      c.fillText(String(name), x, 116, 190);
      c.font = 'bold 34px Arial, sans-serif';
      c.fillStyle = '#e8447a';
      c.fillText(`${price} ₺`, x, 157);
    });
  });
  partPanel(group, width - 0.5, 0.66, new THREE.MeshStandardMaterial({ map: menu, roughness: 0.5 }), 0, 0.53, front - 0.03);
  setViewDistance(group, VIEW_DISTANCE);
  scene.add(group);
  buildVendor(scene, 0.1, 0.1, 0, 0x6f45b0);
  addBoxCollider(colliders, 0, 0, width + 0.2, depth + 0.2, 'kiosk BUBBLE TEA');
  return group;
}

// --- Mersin İdman Yurdu ---------------------------------------------------------

const RED = '#c8102e';
const NAVY = '#14234f';
const WHITE = '#f7f5f0';

function stripes(c: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, count: number): void {
  for (let i = 0; i < count; i++) {
    c.fillStyle = i % 2 ? NAVY : RED;
    c.fillRect(x + (i * width) / count, y, width / count + 1, height);
  }
}

/** Shield in the colours of the club, around (x, y). */
function drawShield(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  const outline = (grow: number): void => {
    c.beginPath();
    c.moveTo(-40 - grow, -46 - grow);
    c.lineTo(40 + grow, -46 - grow);
    c.lineTo(40 + grow, 8);
    c.quadraticCurveTo(36 + grow, 42 + grow, 0, 56 + grow);
    c.quadraticCurveTo(-36 - grow, 42 + grow, -40 - grow, 8);
    c.closePath();
  };
  outline(6);
  c.fillStyle = '#ffffff';
  c.fill();
  outline(0);
  c.save();
  c.clip();
  stripes(c, -40, -46, 80, 104, 5);
  c.restore();
  c.fillStyle = '#ffffff';
  c.fillRect(-40, -26, 80, 32);
  c.fillStyle = NAVY;
  c.font = 'bold 30px Arial, sans-serif';
  c.fillText('MİY', 0, -9);
  c.fillStyle = '#ffffff';
  c.font = 'bold 19px Arial, sans-serif';
  c.fillText('1925', 0, 24);
  c.restore();
}

type Kit = 'home' | 'away' | 'third';
/** Shirt and shorts, 256 × 384; the shorts take up the lowest third. */
function drawUniform(c: CanvasRenderingContext2D, kit: Kit, number: number): void {
  const [base, trim] = { home: [RED, WHITE], away: [WHITE, RED], third: [NAVY, '#f2c14e'] }[kit];
  const shirt = new Path2D('M88 18 L48 34 L6 92 L44 122 L64 100 L64 252 L192 252 L192 100 L212 122 L250 92 L208 34 L168 18 Q128 52 88 18 Z');
  c.fillStyle = base;
  c.fill(shirt);
  c.save();
  c.clip(shirt);
  if (kit === 'home') stripes(c, 0, 0, 256, 260, 9);
  if (kit === 'away') stripes(c, 98, 0, 60, 260, 2);
  c.restore();
  c.strokeStyle = trim;
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(88, 18);
  c.quadraticCurveTo(128, 52, 168, 18);
  c.moveTo(6, 92);
  c.lineTo(44, 122);
  c.moveTo(250, 92);
  c.lineTo(212, 122);
  c.stroke();
  drawShield(c, 162, 84, 32);
  c.font = 'bold 78px Arial, sans-serif';
  c.lineWidth = 10;
  c.strokeStyle = NAVY;
  c.strokeText(String(number), 128, 172);
  c.fillStyle = '#ffffff';
  c.fillText(String(number), 128, 172);
  c.fillStyle = kit === 'home' ? NAVY : base;
  c.fill(new Path2D('M66 262 L190 262 L204 372 L138 372 L128 316 L118 372 L52 372 Z'));
  c.fillStyle = trim;
  c.fillRect(66, 262, 124, 8);
}

/** 256 × 256. */
function drawTshirt(c: CanvasRenderingContext2D, color: string, text: string): void {
  c.fillStyle = color;
  c.fill(new Path2D('M88 14 L46 30 L6 88 L44 118 L62 98 L62 248 L194 248 L194 98 L212 118 L250 88 L210 30 L168 14 Q128 44 88 14 Z'));
  drawShield(c, 128, 112, 66);
  c.fillStyle = color === WHITE ? NAVY : '#ffffff';
  c.font = 'bold 25px Arial, sans-serif';
  c.fillText(text, 128, 196, 122);
}

interface Piece {
  x: number;
  y: number;
  w: number;
  h: number;
  draw: (c: CanvasRenderingContext2D) => void;
}
const CLOTH_SIZE = 1024;
const uniform = (column: number, kit: Kit, number: number): Piece => ({ x: column * 256, y: 0, w: 256, h: 384, draw: (c) => drawUniform(c, kit, number) });
const tshirt = (column: number, color: string, text: string): Piece => ({ x: column * 256, y: 384, w: 256, h: 256, draw: (c) => drawTshirt(c, color, text) });
const UNIFORMS = [uniform(0, 'home', 10), uniform(1, 'away', 9), uniform(2, 'third', 33)] as const;
const TSHIRTS = [tshirt(0, NAVY, 'ŞEYTANLAR'), tshirt(1, RED, 'MERSİN'), tshirt(2, WHITE, 'MERSİN 33')] as const;
const FLAG: Piece = { x: 0, y: 640, w: 384, h: 256, draw: (c) => {
  stripes(c, 0, 0, 384, 256, 6);
  drawShield(c, 192, 118, 150);
} };
const SCARF: Piece = { x: 400, y: 660, w: 512, h: 96, draw: (c) => {
  stripes(c, 0, 0, 512, 96, 16);
  c.fillStyle = NAVY;
  c.fillRect(84, 0, 344, 96);
  c.fillStyle = '#ffffff';
  c.font = 'bold 40px Arial, sans-serif';
  c.fillText('MERSİN İDMAN YURDU', 256, 50, 326);
} };

/** Everything made of cloth, cut out of one picture with a transparent ground. */
const clothMaterial = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({
  map: paint(CLOTH_SIZE, CLOTH_SIZE, (c) => {
    for (const { x, y, draw } of [...UNIFORMS, ...TSHIRTS, FLAG, SCARF]) {
      c.save();
      c.translate(x, y);
      draw(c);
      c.restore();
    }
  }),
  alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide,
});

/** Makes a panel show one piece of that picture. */
function cut(mesh: THREE.Mesh, { x, y, w, h }: Piece): void {
  const uv = (mesh.geometry as THREE.BufferGeometry).getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / CLOTH_SIZE, 1 - (y + (1 - uv.getY(i)) * h) / CLOTH_SIZE);
}

export function buildFanShopKiosk(scene: THREE.Object3D, colliders?: BoxCollider[]): THREE.Group {
  const [width, depth] = [6, 2.8];
  const front = depth / 2;
  const group = new THREE.Group();
  group.name = 'kiosk-fanShopKiosk';
  addHut(group, width, depth, 0xd5d9df, 0xf1ede4, 0xc8102e);

  // Folded shirts, caps, mugs and balls on the counter
  const z = front - 0.1;
  const [red, navy, white] = [0xc8102e, 0x14234f, 0xf7f5f0].map((color) => plain(color, 0.8));
  for (let stack = 0; stack < 3; stack++) for (let i = 0; i < 5; i++) partBox(group, 0.36, 0.045, 0.3, [red, navy, white][(i + stack) % 3], -2.4 + stack * 0.44, COUNTER_TOP + 0.024 + i * 0.047, z, false);
  for (let i = 0; i < 3; i++) {
    const x = 0.75 + i * 0.36;
    partSphere(group, 0.13, [red, navy, white][i], x, COUNTER_TOP, z, 12, 8);
    partBox(group, 0.18, 0.018, 0.15, [navy, red, navy][i], x, COUNTER_TOP + 0.02, z + 0.16, false);
  }
  for (let i = 0; i < 5; i++) partCylinder(group, 0.05, 0.05, 0.12, i % 2 ? red : navy, 1.85 + i * 0.16, COUNTER_TOP + 0.06, z + (i % 2) * 0.12, 10);
  // Basket of footballs in front, at the right end
  partCylinder(group, 0.42, 0.34, 0.5, plain(0x8b9298), 2.35, 0.25, front + 0.6, 12);
  for (let i = 0; i < 5; i++) {
    const [x, y, bz] = [2.35 + (i < 4 ? Math.cos(i * 1.57) * 0.2 : 0), i < 4 ? 0.55 : 0.75, front + 0.6 + (i < 4 ? Math.sin(i * 1.57) * 0.2 : 0)];
    partSphere(group, 0.15, white, x, y, bz, 10, 8);
    partBox(group, 0.12, 0.29, 0.12, i % 2 ? navy : red, x, y, bz, false).rotation.set(0.5, i, 0.6);
  }
  // Rails for the clothes, inside and on both side walls
  const steel = plain(0xaeb6bb, 0.35);
  partCylinder(group, 0.02, 0.02, width - 0.5, steel, 0, 2.42, -front + 0.24, 6).rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) partCylinder(group, 0.02, 0.02, depth - 0.5, steel, side * (width / 2 + 0.1), 2.42, 0, 6).rotation.x = Math.PI / 2;
  // Flagpoles on the roof
  for (const x of [-width / 2 + 0.1, width / 2 - 0.1]) partCylinder(group, 0.03, 0.04, 2.9, plain(0xe6e8e9, 0.4), x, 4.3, -front + 0.2, 8);
  collapseVertexColored(group, 0.6, 0.06);

  addSigns(group, width, depth, 'MERSİN İDMAN YURDU', 'TARAFTAR MAĞAZASI • FORMA • BAYRAK • ATKI', RED, '#ffffff', [RED, NAVY]);
  const cloth = clothMaterial();
  // Uniforms on the back wall, uniforms and T-shirts outside on the side walls
  for (let i = 0; i < 7; i++) cut(partPanel(group, 0.72, 1.08, cloth, -2.4 + i * 0.8, 1.87, -front + 0.16 + (i % 2) * 0.02), UNIFORMS[i % 3]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const at = -0.85 + i * 0.85;
      cut(partPanel(group, 0.8, 1.2, cloth, side * (width / 2 + 0.06), 1.8, at, (side * Math.PI) / 2), UNIFORMS[(i + (side > 0 ? 1 : 0)) % 3]);
      cut(partPanel(group, 0.68, 0.68, cloth, side * (width / 2 + 0.06), 0.72, at, (side * Math.PI) / 2), TSHIRTS[i]);
    }
  }
  for (const x of [-1.9, 0, 1.9]) for (const y of [0.34, 0.72]) cut(partPanel(group, 1.75, 0.33, cloth, x, y, front - 0.03), SCARF);
  for (const x of [-width / 2 + 0.1, width / 2 - 0.1]) {
    // A light breeze from the sea
    const geometry = new THREE.PlaneGeometry(1.8, 1.2, 10, 1).translate(0.92, 0, 0);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) position.setZ(i, Math.sin(position.getX(i) * 4) * 0.09 * position.getX(i));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, cloth);
    cut(mesh, FLAG);
    mesh.position.set(x, 5.05, -front + 0.2);
    group.add(mesh);
  }
  setViewDistance(group, VIEW_DISTANCE);
  scene.add(group);
  buildVendor(scene, 0.1, 0.1, 0, 0xc8102e);
  addBoxCollider(colliders, 0, 0, width + 0.3, depth + 0.2, 'kiosk MERSİN İDMAN YURDU');
  addBoxCollider(colliders, 2.35, front + 0.6, 0.8, 0.8, 'top sepeti');
  return group;
}
