/** A saying of Atatürk on a board between two wooden posts, facing +Z. */
import * as THREE from 'three';
import type { QuoteSignData } from '../../data/city/villageTypes';
import type { BoxCollider } from '../../types';
import { addBoxCollider, collapseVertexColored, createTextTexture, partBox, partPanel } from './common';

const WIDTH = 3.6;
const HEIGHT = 1.7;
const MIDDLE = 2.05;

export function buildQuoteSign(parent: THREE.Object3D, { lines, by }: Pick<QuoteSignData, 'lines' | 'by'>, colliders?: BoxCollider[]): void {
  const frame = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6f4a2b, roughness: 0.85 });
  for (const side of [-1, 1]) partBox(frame, 0.18, MIDDLE + HEIGHT / 2 + 0.2, 0.18, wood, side * (WIDTH / 2 + 0.1), (MIDDLE + HEIGHT / 2 + 0.2) / 2, 0);
  partBox(frame, WIDTH + 0.1, HEIGHT + 0.1, 0.1, wood, 0, MIDDLE, 0);
  // Little roof against the snow
  partBox(frame, WIDTH + 0.7, 0.08, 0.6, wood, 0, MIDDLE + HEIGHT / 2 + 0.24, 0);
  collapseVertexColored(frame);
  parent.add(frame);
  const text = createTextTexture([...lines.map((line) => ({ text: line, size: 104 })), { text: by, size: 72, color: '#f2d98a' }], '#8f1d22', '#f2d98a', 1024, Math.round((1024 * HEIGHT) / WIDTH));
  partPanel(parent, WIDTH, HEIGHT, new THREE.MeshStandardMaterial({ map: text, roughness: 0.5 }), 0, MIDDLE, 0.06);
  addBoxCollider(colliders, 0, 0, WIDTH + 0.4, 0.4, 'quote sign');
}
