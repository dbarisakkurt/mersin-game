/** Front of a coffee house of an American chain: dark timber, tall windows with the bar behind them, white letters and a round green logo. */
import * as THREE from 'three';
import type { ShopBuildingSpec } from '../../data/city/types';
import { collapseVertexColored, partBox, partCylinder, partPanel, setViewDistance } from '../items/common';

/** Cups, lamps and shelves are too small to be seen from further away. */
const DETAIL_DISTANCE = 180;
const HEIGHT = 3.84;

function canvasTexture(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to create canvas texture.');
  paint(c);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function star(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  c.beginPath();
  for (let tip = 0; tip < 10; tip++) {
    const radius = tip % 2 ? size * 0.42 : size;
    c.lineTo(x + Math.sin((tip * Math.PI) / 5) * radius, y - Math.cos((tip * Math.PI) / 5) * radius);
  }
  c.fill();
}

/** Letters along a circle, their feet towards the middle, or away from it at the bottom. */
function ringText(c: CanvasRenderingContext2D, text: string, radius: number, middle: number, spread: number, bottom: boolean): void {
  [...text].forEach((letter, i) => {
    const angle = middle + (i - (text.length - 1) / 2) * spread * (bottom ? -1 : 1);
    c.save();
    c.rotate(angle);
    c.translate(0, -radius);
    if (bottom) c.rotate(Math.PI);
    c.fillText(letter, 0, 0);
    c.restore();
  });
}

/** A steaming mug with a star on it, in a ring with the name. */
function logoTexture({ shopName, shopSub, signBg }: ShopBuildingSpec): THREE.CanvasTexture {
  return canvasTexture(512, 512, (c) => {
    c.translate(256, 256);
    const disc = (radius: number, color: string): void => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.fill();
    };
    disc(256, '#ffffff');
    disc(244, signBg);
    disc(158, '#ffffff');
    disc(148, signBg);
    c.fillStyle = '#ffffff';
    c.font = '900 62px "Helvetica Neue", Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ringText(c, shopName, 200, 0, 0.27, false);
    ringText(c, shopSub, 200, Math.PI, 0.27, true);
    for (const side of [-1, 1]) star(c, side * 200, 30, 20);
    // Mug with a handle, steam and a star on it
    c.beginPath();
    c.moveTo(-68, -30);
    c.lineTo(52, -30);
    c.lineTo(40, 88);
    c.quadraticCurveTo(38, 100, 26, 100);
    c.lineTo(-42, 100);
    c.quadraticCurveTo(-54, 100, -56, 88);
    c.closePath();
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineCap = 'round';
    c.lineWidth = 15;
    c.beginPath();
    c.arc(56, 28, 32, -Math.PI * 0.42, Math.PI * 0.5);
    c.stroke();
    c.lineWidth = 11;
    for (const x of [-46, -8, 30]) {
      c.beginPath();
      c.moveTo(x, -50);
      c.bezierCurveTo(x - 20, -70, x + 20, -88, x, -112);
      c.stroke();
    }
    c.fillStyle = signBg;
    star(c, -8, 38, 40);
  });
}

function letteringTexture({ shopName, shopSub, trimColor }: ShopBuildingSpec): THREE.CanvasTexture {
  return canvasTexture(1536, 144, (c) => {
    c.fillStyle = trimColor;
    c.fillRect(0, 0, 1536, 144);
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 104px "Helvetica Neue", Arial, sans-serif';
    // Hair spaces set the letters apart
    c.fillText([...`${shopName}  ${shopSub}`].join('\u200a\u200a'), 768, 76, 1480);
  });
}

/** What one sees through the windows: a tiled wall, menu boards, shelves and the bar with its lamps. */
function interiorTexture({ signBg, signAccent }: ShopBuildingSpec): THREE.CanvasTexture {
  return canvasTexture(1024, 256, (c) => {
    c.fillStyle = '#5b4331';
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = '#7a5a3f';
    for (let x = 0; x < 1024; x += 32) c.fillRect(x, 0, 29, 150);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#1d2421';
      c.fillRect(300 + i * 112, 26, 100, 62);
      c.fillStyle = '#e9e2d2';
      c.fillRect(312 + i * 112, 34, 52, 6);
      c.fillStyle = '#b9b09c';
      for (let row = 0; row < 5; row++) {
        c.fillRect(312 + i * 112, 48 + row * 7, 46 - ((row * 13 + i * 7) % 18), 3);
        c.fillRect(380 + i * 112, 48 + row * 7, 10, 3);
      }
    }
    // Shelves with bags and mugs on both sides
    for (const start of [40, 800]) {
      for (let shelf = 0; shelf < 3; shelf++) {
        c.fillStyle = '#2b1f16';
        c.fillRect(start, 58 + shelf * 40, 190, 5);
        for (let i = 0; i < 9; i++) {
          c.fillStyle = [signBg, '#f3ede0', signAccent, '#3a2a20', '#b5452c'][(i * 3 + shelf) % 5];
          c.fillRect(start + 6 + i * 20, 36 + shelf * 40, 14, 22);
        }
      }
    }
    // The bar, with the pastry case and the espresso machine
    c.fillStyle = '#3a2a20';
    c.fillRect(270, 160, 490, 96);
    c.fillStyle = '#d9c7a4';
    c.fillRect(262, 152, 506, 10);
    c.fillStyle = '#ffe2a6';
    c.fillRect(300, 172, 190, 54);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = ['#a8662c', '#6b3a1c', '#d9a05b'][i % 3];
      c.fillRect(308 + (i % 6) * 30, 184 + Math.floor(i / 6) * 24, 20, 10);
    }
    c.fillStyle = '#c4cacd';
    c.fillRect(600, 116, 96, 36);
    for (const x of [340, 430, 520, 610, 700]) {
      const glow = c.createRadialGradient(x, 112, 2, x, 112, 46);
      glow.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
      glow.addColorStop(1, 'rgba(255, 200, 110, 0)');
      c.fillStyle = glow;
      c.fillRect(x - 46, 66, 92, 92);
    }
  });
}

/** In front of the ground floor, whose wall is `faceDist` metres towards +Z. */
export function addCoffeeFront(parent: THREE.Object3D, spec: ShopBuildingSpec, faceDist: number): void {
  const timber = new THREE.MeshStandardMaterial({ color: spec.trimColor, roughness: 0.75 });
  const oak = new THREE.MeshStandardMaterial({ color: spec.awningB, roughness: 0.8 });
  const green = new THREE.MeshStandardMaterial({ color: spec.signBg, roughness: 0.45 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3c9cd, roughness: 0.4, metalness: 0.5 });
  const pale = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.6 });
  const front = new THREE.Group();
  front.name = 'coffee-front';

  // The door to the flats is at the left end, so the shop starts beside it
  const left = -spec.width / 2 + 1.6;
  const right = spec.width / 2 - 0.35;
  const width = right - left;
  const middle = (left + right) / 2;
  const interior = interiorTexture(spec);
  partPanel(front, width, 2.75, new THREE.MeshStandardMaterial({ map: interior, emissive: 0xffffff, emissiveMap: interior, emissiveIntensity: 0.45, roughness: 0.25 }), middle, 1.6, faceDist + 0.08);

  // Posts, a sill and a transom make tall panes; the door is a wider one in the middle
  const panes = 7;
  for (let i = 0; i <= panes; i++) partBox(front, 0.16, 2.9, 0.22, timber, left + (width * i) / panes, 1.55, faceDist + 0.14);
  for (const y of [2.35, 2.95]) partBox(front, width, y > 2.5 ? 0.14 : 0.07, 0.2, timber, middle, y, faceDist + 0.14, false);
  const pane = width / panes;
  for (const side of [-1, 1]) {
    const length = pane * 3 - 0.1;
    const x = middle + side * (pane / 2 + length / 2 + 0.05);
    partBox(front, length, 0.42, 0.3, oak, x, 0.21, faceDist + 0.17);
    for (let board = 1; board < 3; board++) partBox(front, length, 0.02, 0.31, timber, x, board * 0.14, faceDist + 0.17, false);
  }
  for (const side of [-1, 1]) partBox(front, 0.05, 1, 0.06, steel, middle + side * 0.14, 1.2, faceDist + 0.24, false);
  partBox(front, 0.07, 2.2, 0.12, timber, middle, 1.1, faceDist + 0.14, false);
  partBox(front, pane, 0.03, 1.1, timber, middle, 0.02, faceDist + 0.8, false);

  // Band above the windows with the name, below a thin canopy of oak slats
  partBox(front, spec.width - 0.1, HEIGHT - 2.96, 0.36, timber, 0, (HEIGHT + 2.96) / 2, faceDist + 0.2);
  const letters = letteringTexture(spec);
  partPanel(front, 8.1, 0.76, new THREE.MeshStandardMaterial({ map: letters, emissive: 0xffffff, emissiveMap: letters, emissiveIntensity: 0.5, roughness: 0.4 }), middle, 3.4, faceDist + 0.39);
  partBox(front, spec.width, 0.1, 1.5, timber, 0, HEIGHT + 0.05, faceDist + 0.75);
  for (let x = -spec.width / 2 + 0.3; x < spec.width / 2; x += 0.4) partBox(front, 0.12, 0.06, 1.44, oak, x, HEIGHT - 0.03, faceDist + 0.75, false);

  // Round logo above the door, and a second one across the pavement that can be read along the street
  const emblem = logoTexture(spec);
  const logo = new THREE.MeshStandardMaterial({ map: emblem, emissive: 0xffffff, emissiveMap: emblem, emissiveIntensity: 0.35, roughness: 0.4 });
  const disc = (radius: number, x: number, y: number, z: number, turn: number): void => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 40), logo);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    front.add(mesh);
  };
  partCylinder(front, 1.12, 1.12, 0.16, green, middle, HEIGHT + 1.24, faceDist + 1.38, 40).rotation.x = Math.PI / 2;
  disc(1.1, middle, HEIGHT + 1.24, faceDist + 1.47, 0);
  const blade = spec.width / 2 - 0.5;
  partBox(front, 0.06, 0.06, 1.3, timber, blade, HEIGHT + 1.72, faceDist + 1.9, false);
  partCylinder(front, 0.62, 0.62, 0.14, green, blade, HEIGHT + 1.05, faceDist + 2.1, 32).rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) disc(0.6, blade + side * 0.08, HEIGHT + 1.05, faceDist + 2.1, (side * Math.PI) / 2);
  parent.add(front);

  // Board with the drink of the day beside the door, and cups on the sills
  const details = new THREE.Group();
  details.name = 'coffee-details';
  const boardX = middle + pane * 0.5 + 0.7;
  for (const lean of [-1, 1]) partBox(details, 0.62, 1.05, 0.04, timber, boardX, 0.52, faceDist + 1.2 + lean * 0.16).rotation.x = lean * -0.16;
  partBox(details, 0.34, 0.34, 0.02, green, boardX, 0.62, faceDist + 1.38, false).rotation.x = -0.16;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = middle + side * (pane * 0.75 + i * 1.05);
      partCylinder(details, 0.055, 0.04, 0.16, pale, x, 0.5, faceDist + 0.24, 10);
      partCylinder(details, 0.052, 0.052, 0.06, green, x, 0.5, faceDist + 0.24, 10);
      partCylinder(details, 0.058, 0.058, 0.02, pale, x, 0.59, faceDist + 0.24, 10);
    }
  }
  collapseVertexColored(details, 0.6, 0.05);
  setViewDistance(details, DETAIL_DISTANCE);
  parent.add(details);
}
