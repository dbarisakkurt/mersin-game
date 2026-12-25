/** Front of Burger Queen: the name between two halves of a bun, on the fascia, on a disc above the pavement and on a tall pole. */
import * as THREE from 'three';
import type { ShopBuildingSpec } from '../../data/city/types';
import type { BoxCollider } from '../../types';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel } from '../items/common';

const RED = '#d62300';
const ORANGE = '#ff8732';
const CREAM = '#f5ebdc';
const BROWN = '#502314';
const LETTERS = '"Arial Rounded MT Bold", "Arial Black", "Helvetica Neue", Arial, sans-serif';

function paint(width: number, height: number, background: string, draw: (c: CanvasRenderingContext2D) => void): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to paint the Burger Queen sign.');
  c.fillStyle = background;
  c.fillRect(0, 0, width, height);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  draw(c);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.4 });
}

/** The bun logo around (x, y), `size` pixels wide, with a queen's little crown on top. */
function drawLogo(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  c.save();
  c.translate(x, y);
  c.scale(size / 200, size / 200);
  c.fillStyle = ORANGE;
  // Upper and lower half of the bun
  c.beginPath();
  c.moveTo(-88, -42);
  c.bezierCurveTo(-84, -106, 84, -106, 88, -42);
  c.quadraticCurveTo(88, -34, 78, -34);
  c.lineTo(-78, -34);
  c.quadraticCurveTo(-88, -34, -88, -42);
  c.fill();
  c.beginPath();
  c.moveTo(-88, 50);
  c.quadraticCurveTo(-88, 42, -78, 42);
  c.lineTo(78, 42);
  c.quadraticCurveTo(88, 42, 88, 50);
  c.bezierCurveTo(84, 92, -84, 92, -88, 50);
  c.fill();
  c.fillStyle = '#ffc244';
  c.beginPath();
  for (const [px, py] of [[-24, -88], [-29, -112], [-13, -100], [0, -118], [13, -100], [29, -112], [24, -88]]) c.lineTo(px, py);
  c.fill();
  c.fillStyle = RED;
  c.font = `900 43px ${LETTERS}`;
  c.fillText('BURGER', 0, -13, 178);
  c.fillText('QUEEN', 0, 25, 160);
  c.restore();
}

/** Tall sign beside the house, to be seen from the crossroads. */
function addPole(parent: THREE.Object3D, x: number, z: number, logo: THREE.Material, colliders: BoxCollider[]): void {
  const brown = new THREE.MeshStandardMaterial({ color: BROWN, roughness: 0.6 });
  partCylinder(parent, 0.16, 0.2, 6.2, brown, x, 3.1, z, 12);
  partBox(parent, 1, 0.3, 1, brown, x, 0.15, z);
  partBox(parent, 2.9, 2.9, 0.42, new THREE.MeshStandardMaterial({ color: RED, roughness: 0.5 }), x, 7.6, z);
  for (const side of [1, -1]) partPanel(parent, 2.66, 2.66, logo, x, 7.6, z + side * 0.22, side > 0 ? 0 : Math.PI);
  addBoxCollider(colliders, x, z, 1, 1, 'Burger Queen tabelası');
}

export function addBurgerQueenFront(parent: THREE.Object3D, spec: ShopBuildingSpec, faceDist: number, colliders: BoxCollider[]): void {
  const front = new THREE.Group();
  front.name = 'burger-queen-front';
  const width = spec.width - 0.5;
  const red = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.5 });

  // Fascia: the logo, and the name in one line
  const [y, height] = [3.32, 1.02];
  partBox(front, width, height, 0.36, new THREE.MeshStandardMaterial({ color: BROWN, roughness: 0.6 }), 0, y, faceDist + 0.23);
  const fascia = paint(2048, Math.round((2048 * height) / width), CREAM, (c) => {
    const { width: w, height: h } = c.canvas;
    c.fillStyle = RED;
    c.fillRect(0, h - 12, w, 12);
    drawLogo(c, w * 0.17, h / 2 + 3, h * 0.94);
    drawLogo(c, w * 0.83, h / 2 + 3, h * 0.94);
    c.fillStyle = RED;
    c.font = `900 ${Math.round(h * 0.66)}px ${LETTERS}`;
    c.fillText(spec.shopName, w / 2, h * 0.49, w * 0.54);
  });
  partPanel(front, width - 0.08, height - 0.08, fascia, 0, y, faceDist + 0.415);

  // Flat red canopy with an orange edge
  partBox(front, width - 1.6, 0.1, 1.5, red, 0, 2.74, faceDist + 0.8);
  partBox(front, width - 1.56, 0.16, 0.05, new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.5 }), 0, 2.74, faceDist + 1.57);

  const logo = paint(512, 512, CREAM, (c) => drawLogo(c, 256, 270, 440));
  // Round sign that stands out from the wall, readable along the street
  const x = width / 2 - 0.35;
  const z = faceDist + 1.3;
  const disc = partCylinder(front, 0.72, 0.72, 0.18, red, x, y + 0.02, z, 32);
  disc.rotation.z = Math.PI / 2;
  for (const side of [1, -1]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.66, 32), logo);
    face.position.set(x + side * 0.1, y + 0.02, z);
    face.rotation.y = (side * Math.PI) / 2;
    front.add(face);
  }
  addPole(front, spec.width / 2 + 2.1, faceDist - 1.2, logo, colliders);
  collapseVertexColored(front, 0.5, 0.05);
  parent.add(front);
}
