/**
 * Tırmıl Sanayi Sitesi, the estate of car mechanics and small workshops on
 * 138. Cadde. After press photos: a wide street with a planted median and lamp
 * posts, and on both sides workshops of different heights and colours, each
 * with a large sign over its shutters. The names on the signs are only trades.
 *
 * The way in is on the street (+Z); all lanes between the rows can be driven.
 */
import * as THREE from 'three';
import { createStamp, type CityContext } from '../build/place';
import { buildTree } from '../trees';
import { addBoxCollider, collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel, twoSidedSign } from './common';
import { parkLorry } from './factory';
import { buildUnitRow, drawLabel, drawShutter, paintFront, type Unit } from './unitRow';

const NAME = 'Tırmıl Sanayi Sitesi';
const WORKSHOP = { unit: 10, count: 7, depth: 22 } as const;
/** Middle of the rows beside the main street, and of each row behind the other. */
const ROW_X = 50;
const ROWS = [36, -4, -44] as const;
const MEDIAN = 2.4;

interface Trade {
  name: string;
  detail: string;
  sign: string;
  text: string;
  wall: string;
  height: number;
  /** Bands across the wall, like on the car showrooms. */
  striped?: boolean;
}
const TRADES: readonly Trade[] = [
  { name: 'OTO ELEKTRİK', detail: 'AKÜ • MARŞ • ŞARJ', sign: '#1d4fa0', text: '#ffffff', wall: '#e9e8e2', height: 7.2, striped: true },
  { name: 'HIRDAVAT', detail: 'CİVATA • SOMUN • EL ALETLERİ', sign: '#f2c21c', text: '#1b1b1b', wall: '#dcdad2', height: 8.4 },
  { name: 'KAPORTA BOYA', detail: 'FIRIN BOYA • GÖÇÜK DÜZELTME', sign: '#b8261e', text: '#ffffff', wall: '#d8d2c4', height: 6.6 },
  { name: 'LASTİK JANT', detail: 'ROT • BALANS', sign: '#22262a', text: '#f2c21c', wall: '#efeee9', height: 7.2 },
  { name: 'YEDEK PARÇA', detail: 'FİLTRE • MADENİ YAĞ', sign: '#ffffff', text: '#b8261e', wall: '#c8cdd0', height: 8.8 },
  { name: 'TORNA FREZE', detail: 'KAYNAK • METAL İŞLERİ', sign: '#2b6e46', text: '#ffffff', wall: '#e4dfd0', height: 6.6 },
  { name: 'MOTOR YENİLEME', detail: 'REKTİFİYE • DİZEL POMPA', sign: '#e07a1f', text: '#ffffff', wall: '#e2e4e5', height: 8, striped: true },
  { name: 'EGZOZ', detail: 'KATALİZÖR • RADYATÖR', sign: '#3c4a57', text: '#ffffff', wall: '#d6cdbb', height: 7.2 },
  { name: 'OTO CAM', detail: 'CAM FİLMİ • DÖŞEME', sign: '#1787a8', text: '#ffffff', wall: '#f0efe9', height: 6.6 },
  { name: 'KAMYON SERVİSİ', detail: 'FREN • MAKAS • HİDROLİK', sign: '#7a1f14', text: '#ffe9b8', wall: '#cfd3d4', height: 9.2 },
];

/** A stack of old tyres and an oil drum, as in front of every second workshop. */
const tyreStamp = createStamp((scene, colliders) => {
  const group = new THREE.Group();
  const rubber = new THREE.MeshStandardMaterial({ color: 0x222426, roughness: 0.95 });
  const drum = new THREE.MeshStandardMaterial({ color: 0x24568f, roughness: 0.6, metalness: 0.3 });
  for (let i = 0; i < 5; i++) partCylinder(group, 0.36, 0.36, 0.2, rubber, (i % 2) * 0.05, 0.11 + i * 0.22, 0, 12);
  for (let i = 0; i < 3; i++) partCylinder(group, 0.36, 0.36, 0.2, rubber, 0.8, 0.11 + i * 0.22, 0.1, 12);
  partCylinder(group, 0.3, 0.3, 0.9, drum, -0.85, 0.45, 0, 12);
  collapseByMaterial(group);
  scene.add(group);
  addBoxCollider(colliders, 0, 0, 2.4, 0.8, 'lastikler');
});

function paintTrade({ name, detail, sign, text, wall, striped }: Trade, i: number): THREE.MeshStandardMaterial {
  return paintFront((context, size) => {
    context.fillStyle = wall;
    context.fillRect(0, 0, size, size);
    if (striped) {
      context.fillStyle = sign;
      for (const y of [4, 82, 98]) context.fillRect(0, y, size, 8);
    }
    context.fillStyle = sign;
    context.fillRect(6, 18, size - 12, 56);
    drawLabel(context, name, size / 2, 41, 34, text, size - 30);
    drawLabel(context, detail, size / 2, 64, 13, text, size - 30);
    const [top, height] = [112, size - 112];
    if (i % 3 === 1) {
      // Shop window beside a single shutter
      context.fillStyle = '#2d4652';
      context.fillRect(12, top + 18, 108, height - 40);
      context.strokeStyle = '#d9dcdc';
      context.lineWidth = 4;
      for (const x of [12, 48, 84]) context.strokeRect(x, top + 18, 36, height - 40);
      drawShutter(context, 134, top, 110, height, '#8b969c', 0.8);
    } else {
      drawShutter(context, 12, top, 110, height, '#7f8a90', [1, 0.5, 0, 0.85][i % 4]);
      drawShutter(context, 134, top, 110, height, '#7f8a90', [0.9, 0, 1, 0.4][i % 4]);
    }
    context.fillStyle = 'rgba(60, 50, 40, 0.16)';
    context.fillRect(0, size - 12, size, 12);
  });
}

export function buildIndustrialEstate(city: CityContext, width: number, depth: number, title: string): THREE.Group {
  const { scene, colliders } = city;
  const group = new THREE.Group();
  group.name = 'industrial-estate';
  const paint = (color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const [asphalt, sheet, kerb, soil] = [paint(0x55585a, 0.96), paint(0xa9b1b5, 0.55, 0.3), paint(0xcfcabd), paint(0x6f7f45, 0.95)];
  const [yellow, metal, steel] = [paint(0xf0c248), paint(0x8d979d, 0.45, 0.5), paint(0x2c4f86, 0.5, 0.3)];
  const [dark, glass, white, lamp] = [paint(0x24292c, 0.75), paint(0x35525f, 0.15, 0.5), paint(0xf3f1ea, 0.6), paint(0xfff1cf, 0.4)];
  const [halfW, halfD] = [width / 2, depth / 2];

  partBox(group, width, 0.04, depth, asphalt, 0, 0.02, 0, false);
  partBox(group, 24, 0.05, 11, asphalt, 0, 0.03, halfD + 5, false);

  // --- Workshops
  const units = TRADES.map((trade, i): Unit => ({ front: paintTrade(trade, i), wall: paint(new THREE.Color(trade.wall).getHex(), 0.9), height: trade.height }));
  ROWS.forEach((z, row) => {
    for (const side of [-1, 1] as const) {
      buildUnitRow(city, group, { x: side * ROW_X, z, ...WORKSHOP, label: NAME, color: '#cdd0cf' }, sheet, (i, facing) =>
        units[(i * 3 + row * 4 + (side + 1) * 2 + (facing > 0 ? 0 : 5)) % units.length]);
    }
  });

  // --- Main street: a planted median with lamps, and yellow lines beside it
  const [from, to] = [-halfD + 14, halfD - 12];
  const [middle, length] = [(from + to) / 2, to - from];
  /** The lanes between the rows cross the median here. */
  const openings = ROWS.slice(1).map((z, i) => (z + ROWS[i]) / 2);
  let start = from;
  for (const end of [...openings.reverse(), to + 6]) {
    const piece = end - 6 - start;
    if (piece > 1) {
      const at = start + piece / 2;
      partBox(group, MEDIAN, 0.2, piece, kerb, 0, 0.1, at);
      partBox(group, MEDIAN - 0.5, 0.06, piece - 0.5, soil, 0, 0.22, at, false);
      addBoxCollider(colliders, 0, at, MEDIAN, piece, 'refüj');
    }
    start = end + 6;
  }
  for (const side of [-1, 1]) partBox(group, 0.16, 0.02, length, yellow, side * (MEDIAN / 2 + 0.7), 0.06, middle, false);
  const lampAt = (z: number): void => {
    partCylinder(group, 0.07, 0.11, 8, metal, 0, 4, z, 8);
    partBox(group, 3.4, 0.1, 0.12, metal, 0, 8, z);
    for (const side of [-1, 1]) partBox(group, 0.9, 0.12, 0.3, lamp, side * 1.6, 7.92, z, false);
  };
  for (const z of ROWS) lampAt(z);

  // --- Sign over the way in
  const signZ = halfD - 4;
  for (const side of [-1, 1]) {
    partBox(group, 0.7, 7.6, 0.7, steel, side * 11.6, 3.8, signZ);
    addBoxCollider(colliders, side * 11.6, signZ, 0.8, 0.8, NAME);
  }
  partBox(group, 23.2, 0.3, 0.5, steel, 0, 5.5, signZ);
  partBox(group, 23.2, 0.3, 0.5, steel, 0, 7.9, signZ);
  const board = createTextTexture([{ text: title, size: 120, color: '#ffffff' }], '#1d4fa0', undefined, 1536, 150);
  partPanel(group, 22.5, 2.1, twoSidedSign(board, 0.5), 0, 6.7, signZ);

  // --- Lorries waiting for the mechanic
  for (const [x, z, color] of [[-40, 10.5, 0xe0a021], [50, 10.5, 0x2a5a9a], [-55, -29.5, 0xb8322a]] as const) parkLorry(group, colliders, x, z, color, white, dark, glass);

  // --- Wall on the three closed sides
  const fence = (w: number, d: number, x: number, z: number): void => {
    partBox(group, w, 1.6, d, kerb, x, 0.8, z);
    addBoxCollider(colliders, x, z, w, d, 'sanayi duvarı');
  };
  fence(width, 0.35, 0, -halfD + 0.3);
  for (const side of [-1, 1]) {
    fence(0.35, depth, side * (halfW - 0.3), 0);
    fence(halfW - 14, 0.35, (side * (halfW + 14)) / 2, halfD - 0.8);
  }
  collapseByMaterial(group);
  scene.add(group);

  ROWS.forEach((z, row) => {
    for (const side of [-1, 1]) {
      for (const facing of [-1, 1]) {
        for (let i = row % 2; i < WORKSHOP.count; i += 2) {
          const x = side * ROW_X + (i - WORKSHOP.count / 2) * WORKSHOP.unit + 1.4;
          tyreStamp(city, { x, z: z + facing * (WORKSHOP.depth / 2 + 0.7), rotY: 0 });
        }
      }
    }
    scene.add(buildTree(row % 2 ? 'oleander' : 'palm', 0, 0.2, z + 5, { colliders }), buildTree('oleander', 0, 0.2, z - 5, { colliders }));
  });
  return group;
}
