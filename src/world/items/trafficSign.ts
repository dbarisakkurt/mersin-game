/** Turkish traffic signs on a steel post. All of them share one picture, and each kind is a single mesh. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { TrafficSignType } from '../../data/city/types';
import { createStamp, type CityContext } from '../build/place';
import { TRAFFIC_SIGNS } from '../trafficSigns';

/** Pixels of one picture; there are 3 × 2 of them, the last one plain steel. */
const CELL = 256;
const PICTURES = ['giveWay', 'crossing', 'school', 'parking', 'limit30', 'steel'] as const;
type Picture = (typeof PICTURES)[number];
const RED = '#d0202a';
const BLUE = '#0a50a8';
const BLACK = '#151515';

type Context = CanvasRenderingContext2D;

function polygon(c: Context, points: ReadonlyArray<readonly [number, number]>, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fill();
}

/** Someone walking to the left, `size` pixels tall, with the feet at (x, y). */
function walker(c: Context, x: number, y: number, size: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.fillStyle = c.strokeStyle = color;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  c.arc(-2, -89, 10, 0, Math.PI * 2);
  c.fill();
  const limb = (width: number, ...points: ReadonlyArray<readonly [number, number]>): void => {
    c.lineWidth = width;
    c.beginPath();
    for (const [px, py] of points) c.lineTo(px, py);
    c.stroke();
  };
  limb(17, [0, -67], [2, -44]);
  limb(10, [0, -42], [-10, -23], [-20, -4]);
  limb(10, [3, -42], [12, -24], [24, -6]);
  limb(7, [-2, -68], [-16, -54], [-24, -42]);
  limb(7, [3, -68], [15, -55], [20, -40]);
  c.restore();
}

/** Corners of the triangles as shares of the picture, from its bottom left. */
const UP = [[0.02, 0.08], [0.98, 0.08], [0.5, 0.92]] as const;
const DOWN = [[0.5, 0.08], [0.98, 0.92], [0.02, 0.92]] as const;
/** In pixels, and drawn in towards the middle by `inset`. */
function inPixels(corners: typeof UP | typeof DOWN, inset = 0): Array<readonly [number, number]> {
  const middleY = corners.reduce((sum, [, y]) => sum + y, 0) / 3;
  return corners.map(([x, y]) => [(0.5 + (x - 0.5) * (1 - inset)) * CELL, (1 - middleY - (y - middleY) * (1 - inset)) * CELL] as const);
}

const PAINT: Record<Picture, (c: Context) => void> = {
  giveWay: (c) => {
    c.fillStyle = RED;
    c.fillRect(0, 0, CELL, CELL);
    polygon(c, inPixels(DOWN, 0.4), '#ffffff');
  },
  crossing: (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, CELL, CELL);
    c.fillStyle = BLUE;
    c.fillRect(8, 8, CELL - 16, CELL - 16);
    polygon(c, [[128, 26], [234, 218], [22, 218]], '#ffffff');
    walker(c, 128, 192, 108, BLACK);
    for (let stripe = 0; stripe < 5; stripe++) c.fillRect(62 + stripe * 28, 198, 18, 12);
  },
  school: (c) => {
    c.fillStyle = RED;
    c.fillRect(0, 0, CELL, CELL);
    polygon(c, inPixels(UP, 0.3), '#ffffff');
    // A tall and a small child, hand in hand
    walker(c, 110, 212, 96, BLACK);
    walker(c, 154, 212, 74, BLACK);
  },
  parking: (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, CELL, CELL);
    c.fillStyle = BLUE;
    c.fillRect(8, 8, CELL - 16, CELL - 16);
    c.fillStyle = '#ffffff';
    c.font = 'bold 216px Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('P', 132, 140);
  },
  limit30: (c) => {
    c.fillStyle = RED;
    c.fillRect(0, 0, CELL, CELL);
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(128, 128, 96, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = BLACK;
    c.font = 'bold 124px Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('30', 128, 136);
  },
  steel: (c) => {
    c.fillStyle = '#8b9296';
    c.fillRect(0, 0, CELL, CELL);
  },
};

function createMaterial(): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [CELL * 3, CELL * 2];
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to create the traffic signs.');
  PICTURES.forEach((picture, i) => {
    c.save();
    c.translate((i % 3) * CELL, Math.floor(i / 3) * CELL);
    c.beginPath();
    c.rect(0, 0, CELL, CELL);
    c.clip();
    PAINT[picture](c);
    c.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  // Reflective foil: easy to read in the shade too
  return new THREE.MeshStandardMaterial({ map, roughness: 0.45, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.18 });
}

/** Gives a geometry its part of the picture; plain steel is a single point of it. */
function dress(geometry: THREE.BufferGeometry, picture: Picture): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const uv = flat.getAttribute('uv');
  const index = PICTURES.indexOf(picture);
  const plain = picture === 'steel';
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = plain ? [0.5, 0.5] : [uv.getX(i), uv.getY(i)];
    uv.setXY(i, ((index % 3) + u) / 3, 1 - (Math.floor(index / 3) + 1 - v) / 2);
  }
  return flat;
}

/** Front in colour and back in steel, both in the plane of the sign around (0, y). */
function plate(outline: THREE.Shape, size: number, picture: Picture, y: number): THREE.BufferGeometry[] {
  // The outline is given in shares of the picture, which are its texture coordinates as well
  const face = (): THREE.BufferGeometry => new THREE.ShapeGeometry(outline, 24);
  const place = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => geometry.translate(-0.5, -0.5, 0).scale(size, size, 1);
  return [
    dress(place(face()).translate(0, y, 0.07), picture),
    dress(place(face()).rotateY(Math.PI).translate(0, y, 0.05), 'steel'),
  ];
}

const shapeOf = (corners: ReadonlyArray<readonly [number, number]>): THREE.Shape => new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y)));
const SQUARE = shapeOf([[0, 0], [1, 0], [1, 1], [0, 1]]);
const circle = (): THREE.Shape => new THREE.Shape().absarc(0.5, 0.5, 0.47, 0, Math.PI * 2);

/** The plates of each sign, facing +Z. */
const PLATES: Record<TrafficSignType, () => THREE.BufferGeometry[]> = {
  giveWay: () => plate(shapeOf(DOWN), 1.05, 'giveWay', 2.6),
  crossing: () => plate(SQUARE, 0.85, 'crossing', 2.6),
  school: () => [...plate(shapeOf(UP), 1.1, 'school', 2.95), ...plate(circle(), 0.8, 'limit30', 2.08)],
  parking: () => plate(SQUARE, 0.85, 'parking', 2.6),
};
const POST_HEIGHT: Record<TrafficSignType, number> = { giveWay: 3, crossing: 3, school: 3.3, parking: 3 };

export function buildTrafficSigns(city: CityContext): void {
  const material = createMaterial();
  const stamps = new Map<TrafficSignType, ReturnType<typeof createStamp>>();
  for (const { type, ...at } of TRAFFIC_SIGNS) {
    const stamp = stamps.get(type) ?? createStamp((scene, colliders) => {
      const height = POST_HEIGHT[type];
      const post = dress(new THREE.CylinderGeometry(0.035, 0.035, height, 6, 1, true).translate(0, height / 2, 0), 'steel');
      const sign = new THREE.Mesh(mergeGeometries([post, ...PLATES[type]()]), material);
      sign.name = `traffic-sign-${type}`;
      // There are hundreds, and their thin shadows would hardly be seen
      sign.userData.noShadow = true;
      scene.add(sign);
      colliders.push({ minX: -0.1, maxX: 0.1, minZ: -0.1, maxZ: 0.1, label: 'traffic sign' });
    });
    stamps.set(type, stamp);
    stamp(city, at);
  }
}
