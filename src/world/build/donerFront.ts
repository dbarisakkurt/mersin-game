/**
 * Front of a dönerci, open to the street: black sign with a chef's badge, lit
 * menu boards, and a wooden counter with the turning döner behind glass.
 */
import * as THREE from 'three';
import type { ShopBuildingSpec } from '../../data/city/types';
import { collapseVertexColored, partBox, partCylinder, partPanel, setViewDistance } from '../items/common';
import { addDonerMachine } from '../items/donerSpit';
import { SHOP_DEPTH, SHOP_FLOOR, shopWindowWidth, WINDOW } from '../shopInteriors';
import type { CityMaterials } from './materials';
import { getGoodsMaterial } from './shopInterior';

const SIGN = { bottom: 2.86, height: 0.98, depth: 0.95 } as const;
const COUNTER = { top: 1.08, depth: 0.95, z: 0.5 } as const;
const CEILING = 3;
/** The walls of the kitchen are part of it, so it has to stay as long as one can make out the opening. */
const VIEW_DISTANCE = 560;

const plains = new Map<number, THREE.MeshStandardMaterial>();
function plain(color: number): THREE.MeshStandardMaterial {
  const material = plains.get(color) ?? new THREE.MeshStandardMaterial({ color });
  plains.set(color, material);
  return material;
}
const [WOOD, DARK_WOOD, STEEL, DARK] = [0x6b4024, 0x4a2a17, 0xc3c9cd, 0x23272b];

function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to paint the front of the döner shop.');
  draw(c);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A sign that is lit from within. */
const glowing = (map: THREE.Texture, strength: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ map, roughness: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: strength });

function disc(c: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry = rx): void {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

/** Round badge with a moustached chef; `r` is its radius. */
export function drawChefBadge(c: CanvasRenderingContext2D, x: number, y: number, r: number, accent: string): void {
  c.save();
  c.translate(x, y);
  c.scale(r / 100, r / 100);
  disc(c, '#f7f1e4', 0, 0, 100);
  disc(c, accent, 0, 0, 91);
  disc(c, '#f7f1e4', 0, 0, 83);
  // White coat, face, hat
  c.fillStyle = '#d9d2c2';
  c.beginPath();
  c.moveTo(-58, 58);
  c.quadraticCurveTo(0, 6, 58, 58);
  c.quadraticCurveTo(0, 106, -58, 58);
  c.fill();
  disc(c, '#e8b48c', 0, 10, 36, 38);
  for (const [dx, dy, radius] of [[-24, -48, 21], [0, -57, 25], [24, -48, 21]]) disc(c, '#d9d2c2', dx, dy, radius);
  c.fillRect(-31, -42, 62, 24);
  c.fillStyle = '#ffffff';
  c.fillRect(-31, -30, 62, 13);
  // Moustache, eyes and brows
  disc(c, '#2a1a12', -14, 25, 18, 8);
  disc(c, '#2a1a12', 14, 25, 18, 8);
  disc(c, '#2a1a12', -13, 2, 4);
  disc(c, '#2a1a12', 13, 2, 4);
  c.fillStyle = '#2a1a12';
  c.fillRect(-22, -8, 16, 4);
  c.fillRect(6, -8, 16, 4);
  disc(c, '#d08a62', 0, 14, 7);
  c.restore();
}

const signTexture = ({ shopName, signBg, signText, signAccent }: ShopBuildingSpec, width: number): THREE.CanvasTexture =>
  paint(2048, Math.round((2048 * SIGN.height) / width), (c) => {
    const { width: w, height: h } = c.canvas;
    c.fillStyle = signBg;
    c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = signText;
    c.font = `900 ${Math.round(h * 0.74)}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
    const room = w - h * 2.6;
    const text = Math.min(c.measureText(shopName).width, room);
    c.fillText(shopName, w / 2 + h * 0.55, h * 0.53, room);
    drawChefBadge(c, w / 2 - text / 2 - h * 0.1, h / 2, h * 0.45, signAccent);
  });

/** Picture of a dish, about 100 pixels wide, around (0, 0). */
function drawDish(c: CanvasRenderingContext2D, dish: number): void {
  if (dish % 3 === 2) {
    // Ayran beside a bottle of şalgam
    c.fillStyle = '#f4f6f8';
    c.fillRect(-34, -26, 32, 54);
    c.fillStyle = '#2b62a8';
    c.fillRect(-34, -10, 32, 16);
    c.fillStyle = '#7c1444';
    c.fillRect(10, -34, 24, 62);
    return;
  }
  disc(c, '#efe9dc', 0, 6, 54, 30);
  if (dish % 3 === 0) {
    // Dürüm, cut in two
    for (const x of [-20, 18]) {
      c.save();
      c.translate(x, 2);
      c.rotate(-0.5);
      c.fillStyle = '#e3b97a';
      c.fillRect(-13, -30, 26, 54);
      disc(c, '#7a3a1a', 0, -30, 13, 6);
      disc(c, '#5fa83a', 4, -31, 5, 3);
      c.restore();
    }
  } else {
    // Slices with tomato and pepper
    for (let i = 0; i < 9; i++) disc(c, i % 2 ? '#8f4a25' : '#6b3016', -28 + (i % 5) * 14, -4 + Math.floor(i / 5) * 10, 12, 6);
    disc(c, '#d1301f', 34, -2, 9);
    c.fillStyle = '#4f8f32';
    c.fillRect(-6, 18, 34, 6);
  }
}

/** Pixels of the five screens, and with the badge for the counter to the right of them. */
const [SCREENS, PICTURE] = [2048, 2256];
let menu: THREE.MeshStandardMaterial | undefined;
/** The screens and the badge, the same in every shop. */
function menuMaterial(): THREE.MeshStandardMaterial {
  if (menu) return menu;
  const screens: Array<[title: string, items: Array<[string, number]>]> = [
    ['DÜRÜM', [['TAVUK DÜRÜM', 140], ['ET DÜRÜM', 220]]],
    ['PORSİYON', [['YAPRAK DÖNER', 320], ['PİLAV ÜSTÜ', 290]]],
    ['İÇECEKLER', [['AYRAN', 35], ['ŞALGAM', 40]]],
    ['MENÜLER', [['DÜRÜM + AYRAN', 170], ['EKMEK ARASI', 160]]],
    ['İSKENDER', [['İSKENDER', 380], ['1,5 PORSİYON', 470]]],
  ];
  menu = glowing(paint(PICTURE, 200, (c) => {
    const step = SCREENS / screens.length;
    c.fillStyle = '#15171a';
    c.fillRect(0, 0, SCREENS, 200);
    c.fillStyle = '#5a3118';
    c.fillRect(SCREENS, 0, PICTURE - SCREENS, 200);
    drawChefBadge(c, PICTURE - 100, 100, 96, '#f2c14e');
    screens.forEach(([title, items], i) => {
      const left = i * step + 5;
      const width = step - 10;
      c.fillStyle = i % 2 ? '#fbf6ea' : '#fffdf8';
      c.fillRect(left, 5, width, 190);
      c.fillStyle = '#b3201b';
      c.fillRect(left, 5, width, 42);
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = '#ffffff';
      c.font = 'bold 30px Arial, sans-serif';
      c.fillText(title, left + 14, 27);
      items.forEach(([name, price], row) => {
        const y = 85 + row * 70;
        c.save();
        c.translate(left + 66, y);
        c.scale(0.95, 0.95);
        drawDish(c, i === 2 ? 2 : (i + row) % 2);
        c.restore();
        c.textAlign = 'left';
        c.fillStyle = '#2a1a12';
        c.font = 'bold 23px Arial, sans-serif';
        c.fillText(name, left + 132, y - 15, width - 145);
        c.fillStyle = '#b3201b';
        c.font = 'bold 33px Arial, sans-serif';
        c.fillText(`${price} ₺`, left + 132, y + 16);
      });
    });
  }), 0.6);
  return menu;
}

/** Panel that shows the pixels from `left` to `right` of the picture with the screens and the badge. */
function addPicture(parent: THREE.Object3D, w: number, h: number, left: number, right: number, x: number, y: number, z: number): void {
  const uv = partPanel(parent, w, h, menuMaterial(), x, y, z).geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, (left + uv.getX(i) * (right - left)) / PICTURE);
}

/** Kitchen behind the counter: tiled wall, ovens, steel worktop, fridge with drinks. */
function addKitchen(parent: THREE.Object3D, goods: THREE.Object3D, width: number, faceDist: number, materials: CityMaterials): void {
  const back = faceDist - SHOP_DEPTH;
  const middle = faceDist - SHOP_DEPTH / 2;
  const height = CEILING - SHOP_FLOOR;
  partPanel(goods, width, height, plain(0xb98a5c), 0, SHOP_FLOOR + height / 2, back);
  for (const side of [-1, 1]) partPanel(goods, SHOP_DEPTH, height, plain(0x9a6b42), (side * width) / 2, SHOP_FLOOR + height / 2, middle, (-side * Math.PI) / 2);
  partPanel(goods, width, SHOP_DEPTH, plain(0x8f8a82), 0, SHOP_FLOOR, middle).rotation.x = -Math.PI / 2;
  partPanel(goods, width, SHOP_DEPTH, plain(0x3a2a1e), 0, CEILING, middle).rotation.x = Math.PI / 2;
  for (let x = -width / 2 + 1.2; x < width / 2 - 0.8; x += 2) partBox(parent, 0.9, 0.04, 0.2, materials.warmGlow, x, CEILING - 0.04, middle + 0.4, false);

  const z = back + 0.4;
  const floor = SHOP_FLOOR;
  partBox(goods, width - 1.9, 0.88, 0.6, plain(STEEL), -0.7, floor + 0.44, z);
  partBox(goods, width - 1.86, 0.05, 0.66, plain(0xe3e7e9), -0.7, floor + 0.9, z);
  // Bread ovens, stacked, with glowing windows
  for (let i = 0; i < 3; i++) {
    partBox(goods, 1.15, 0.36, 0.5, plain(STEEL), 1.5, floor + 1.12 + i * 0.38, z);
    partBox(goods, 0.9, 0.22, 0.02, plain(i === 1 ? 0xf0a040 : 0x4a3626), 1.5, floor + 1.12 + i * 0.38, z + 0.26, false);
  }
  // Extractor hood, sauce bottles, stacks of lavaş and loaves
  partBox(goods, 2.4, 0.34, 0.7, plain(STEEL), -width / 2 + 2.2, floor + 1.95, z);
  for (let i = 0; i < 6; i++) partCylinder(goods, 0.045, 0.05, 0.24, plain([0xc9281c, 0xf2f2ee, 0xe9b433][i % 3]), -0.3 + i * 0.13, floor + 1.05, z + 0.1, 8);
  for (let i = 0; i < 9; i++) partCylinder(goods, 0.2, 0.2, 0.016, plain(0xeed9ae), 2.65, floor + 0.94 + i * 0.018, z, 14);
  for (let i = 0; i < 8; i++) partBox(goods, 0.34, 0.12, 0.14, plain(i % 2 ? 0xd59a50 : 0xc98a40), -2.9 + (i % 4) * 0.38, floor + 1 + Math.floor(i / 4) * 0.12, z);
  // Fridge
  const fridge = width / 2 - 0.85;
  partBox(goods, 1.1, 1.95, 0.55, plain(DARK), fridge, floor + 0.98, z);
  partBox(goods, 0.96, 1.62, 0.02, plain(0xdfe9ee), fridge, floor + 0.95, z + 0.28, false);
  partBox(goods, 0.96, 0.16, 0.03, plain(0xc9281c), fridge, floor + 1.85, z + 0.28, false);
  for (let shelf = 0; shelf < 4; shelf++) {
    partBox(goods, 0.94, 0.02, 0.1, plain(0x8b959b), fridge, floor + 0.24 + shelf * 0.4, z + 0.33, false);
    for (let i = 0; i < 8; i++) partBox(goods, 0.085, 0.28, 0.07, plain([0xc9281c, 0xf4f6f8, 0x7c1444, 0xf08a24][(shelf + (i >> 1)) % 4]), fridge - 0.4 + i * 0.115, floor + 0.39 + shelf * 0.4, z + 0.34, false);
  }
}

/** `main` is the front with the room behind it; the second front of a corner shop has a counter alone. */
export function addDonerFront(parent: THREE.Object3D, spec: ShopBuildingSpec, faceDist: number, main: boolean, materials: CityMaterials): void {
  const front = new THREE.Group();
  front.name = 'shop-display-doner';
  const opening = shopWindowWidth(spec);
  const length = Math.min(opening - 2.4, 9);
  const z = faceDist + COUNTER.z;
  const face = z + COUNTER.depth / 2;

  const goods = new THREE.Group();
  if (main) addKitchen(front, goods, opening, faceDist, materials);
  else partPanel(front, opening, WINDOW.top - WINDOW.bottom, materials.shopGlass, 0, (WINDOW.top + WINDOW.bottom) / 2, faceDist + 0.07);

  // Panelled counter with a stone top
  partBox(goods, length, COUNTER.top - 0.06, COUNTER.depth, plain(WOOD), 0, (COUNTER.top - 0.06) / 2, z);
  partBox(goods, length + 0.04, 0.12, COUNTER.depth + 0.04, plain(DARK), 0, 0.06, z);
  partBox(goods, length + 0.1, 0.06, COUNTER.depth + 0.1, plain(0xece6da), 0, COUNTER.top - 0.03, z);
  for (let x = -length / 2 + 0.3; x < length / 2; x += 0.6) partBox(goods, 0.03, COUNTER.top - 0.24, 0.012, plain(DARK_WOOD), x, COUNTER.top / 2 + 0.03, face + 0.004, false);
  if (main) {
    // Wood beside the opening on the left, glass door on the right
    const rest = (opening - length) / 2 - 0.05;
    const beside = (opening - rest) / 2;
    const h = SIGN.bottom - WINDOW.bottom;
    partBox(goods, rest, h, 0.12, plain(WOOD), -beside, WINDOW.bottom + h / 2, faceDist);
    for (const x of [-rest / 2 + 0.05, rest / 2 - 0.05]) partBox(goods, 0.1, h, 0.12, plain(DARK), beside + x, WINDOW.bottom + h / 2, faceDist);
    partBox(goods, rest, 0.22, 0.12, plain(DARK), beside, WINDOW.bottom + 0.11, faceDist);
    partBox(goods, 0.05, 0.6, 0.06, plain(STEEL), beside - rest / 2 + 0.2, 1.5, faceDist + 0.1);
    partBox(goods, rest, WINDOW.bottom / 2, 0.5, plain(0xbdb5a6), beside, WINDOW.bottom / 4, faceDist + 0.3);
  }

  // The machines stand at the left end, where everybody passes them
  const spits = main ? [-length / 2 + 0.75, -length / 2 + 2.15] : [-length / 2 + 0.75];
  for (const x of spits) addDonerMachine(front, goods, x, COUNTER.top, z);
  // Trays of salad behind the glass, plates and a till
  const from = spits[spits.length - 1] + 1.3;
  const colors = [0xd1301f, 0x5fa83a, 0xf2ead8, 0x8f4a25, 0x7a9a3a, 0xb23a5a, 0xe9b433];
  const trays = Math.max(2, Math.floor((length / 2 - 1.1 - from) / 0.42));
  for (let i = 0; i < trays; i++) {
    const x = from + i * 0.42;
    partBox(goods, 0.38, 0.1, 0.5, plain(STEEL), x, COUNTER.top + 0.05, z, false);
    for (let k = 0; k < 6; k++) partBox(goods, 0.1, 0.05, 0.12, plain(colors[i % colors.length]), x - 0.11 + (k % 3) * 0.11, COUNTER.top + 0.115 + (k % 2) * 0.012, z - 0.1 + Math.floor(k / 3) * 0.19, false).rotation.y = k * 0.7;
  }
  const till = length / 2 - 0.55;
  partBox(goods, 0.4, 0.12, 0.34, plain(DARK), till, COUNTER.top + 0.06, z);
  partBox(goods, 0.38, 0.28, 0.04, plain(DARK), till, COUNTER.top + 0.3, z - 0.06);
  // Boxed sign with a wooden soffit
  const signW = spec.width - 0.5;
  if (!spec.bigSign) partBox(goods, signW, SIGN.height, SIGN.depth, new THREE.MeshStandardMaterial({ color: spec.signBg }), 0, SIGN.bottom + SIGN.height / 2, faceDist + SIGN.depth / 2 + 0.02);
  partBox(goods, signW - 0.1, 0.05, SIGN.depth - 0.06, plain(WOOD), 0, SIGN.bottom - 0.025, faceDist + SIGN.depth / 2 + 0.02, false);
  collapseVertexColored(goods);
  goods.traverse((part) => {
    if (part instanceof THREE.Mesh) part.material = getGoodsMaterial();
  });
  setViewDistance(goods, VIEW_DISTANCE);
  front.add(goods);

  for (let x = -signW / 2 + 0.8; x < signW / 2; x += 1.5) partCylinder(front, 0.09, 0.09, 0.03, materials.warmGlow, x, SIGN.bottom - 0.06, faceDist + 0.62, 10);
  if (!spec.bigSign) partPanel(front, signW - 0.06, SIGN.height - 0.04, glowing(signTexture(spec, signW), 0.45), 0, SIGN.bottom + SIGN.height / 2, faceDist + SIGN.depth + 0.035);
  // Menu boards hang from the ceiling behind the staff
  const boards = main ? Math.min(opening - 0.8, 9.2) : length;
  const boardZ = main ? faceDist - 2.7 : faceDist + 0.14;
  partBox(front, boards + 0.08, 0.7, 0.06, materials.darkMetal, 0, 2.46, boardZ - 0.04, false);
  addPicture(front, boards, 0.64, 0, SCREENS, 0, 2.46, boardZ);
  // Sneeze guard
  const guard = length / 2 - 1.05 - (from - 0.25);
  partPanel(front, guard, 0.42, materials.clearGlass, from - 0.25 + guard / 2, COUNTER.top + 0.24, face - 0.06).renderOrder = 2;
  partBox(front, guard, 0.025, 0.34, materials.darkMetal, from - 0.25 + guard / 2, COUNTER.top + 0.46, face - 0.2, false);
  // The badge in the middle of the counter
  addPicture(front, 0.78, 0.78, PICTURE - 200, PICTURE, 0, 0.57, face + 0.018);
  parent.add(front);
}
