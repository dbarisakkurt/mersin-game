/** Long low buildings divided into units that open to the front and to the back: market stalls and workshops. */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { addBoxCollider, partBox } from './common';

export interface Unit {
  /** Painted front, `width` by `height`. */
  front: THREE.Material;
  wall: THREE.Material;
  height: number;
}

export interface UnitRow {
  /** Middle of the building. */
  x: number;
  z: number;
  /** Width of one unit along X, and how many there are side by side. */
  unit: number;
  count: number;
  depth: number;
  label: string;
  /** Colour on the map. */
  color: string;
}

/** Fronts stand this far before the wall, so that they never share a plane with it. */
const PROUD = 0.05;

/**
 * Builds the row; `pick` chooses the unit at place `i` that faces the street
 * in front (`side` 1, +Z) or behind (-1).
 */
export function buildUnitRow({ colliders, buildings }: CityContext, parent: THREE.Object3D, row: UnitRow, roof: THREE.Material, pick: (i: number, side: 1 | -1) => Unit): void {
  const { x, z, unit, count, depth, label, color } = row;
  const width = unit * count;
  for (let i = 0; i < count; i++) {
    const at = x + (i + 0.5) * unit - width / 2;
    for (const side of [1, -1] as const) {
      const { front, wall, height } = pick(i, side);
      partBox(parent, unit, height, depth / 2, wall, at, height / 2, z + (side * depth) / 4);
      partBox(parent, unit - 0.5, 0.12, depth / 2 - 0.5, roof, at, height + 0.06, z + (side * depth) / 4, false);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(unit, height), front);
      panel.position.set(at, height / 2, z + side * (depth / 2 + PROUD));
      panel.rotation.y = side > 0 ? 0 : Math.PI;
      panel.receiveShadow = true;
      parent.add(panel);
    }
  }
  addBoxCollider(colliders, x, z, width, depth, label);
  buildings.push({ x, z, width, depth, color, label });
}

/** Paints the front of a unit on a canvas of 256 pixels per side. */
export function paintFront(draw: (context: CanvasRenderingContext2D, size: number) => void): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [256, 256];
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create canvas texture.');
  draw(context, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.75 });
}

/** A roller shutter; the part below `open` (0 to 1) is up and shows the dark inside. */
export function drawShutter(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, color: string, open: number): void {
  context.fillStyle = '#23272a';
  context.fillRect(x, y, width, height);
  const shut = height * (1 - open);
  context.fillStyle = color;
  context.fillRect(x, y, width, shut);
  context.fillStyle = 'rgba(0, 0, 0, 0.2)';
  for (let line = y + 5; line < y + shut; line += 7) context.fillRect(x, line, width, 2);
}

/** One line of capitals, made narrower where it does not fit. */
export function drawLabel(context: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, width: number): void {
  context.fillStyle = color;
  context.font = `bold ${size}px Arial, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, x, y, width);
}
