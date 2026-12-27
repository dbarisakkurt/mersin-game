/**
 * Mersin Cimnastik Salonu at 13. Cadde and 32. Cadde. From an aerial photo:
 * two white halls with a strip of air conditioning between them, a lower front
 * block with a pale blue roof and a rounded, glazed entrance, glass triangles
 * with coloured reveals beside it, and tall coloured fins on the end wall.
 *
 * Seen from the front (+Z), the end wall with the fins is on the right (+X).
 */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { addBoxCollider, addFlagpole, collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from './common';
import { litWindows } from '../night';

const NAME = 'Mersin Cimnastik Salonu';
const HALL_HEIGHT = 13;
const FRONT_HEIGHT = 9;
/** Depth of the lower block in front of the halls, and of the forecourt before it. */
const FRONT_DEPTH = 9;
const FORECOURT = 11;
/** Drive between the fins and the garden wall. */
const SIDE_DRIVE = 5;
/** Strip with the air conditioning between the two halls. */
const PLANT_STRIP = 4;
/** The rounded entrance: from the left end of the front, how far it stands out, and its corners. */
const ENTRANCE = { from: 20, width: 21, reach: 4, corner: 3.8 } as const;

const PALETTE = { red: 0xc9202c, yellow: 0xe9dc3c, orange: 0xe5761f, blue: 0x1f74c4, green: 0x3f9a35, lime: 0xa9bf2b, navy: 0x27458f } as const;
type Paint = keyof typeof PALETTE;
/** From the front corner to the back. */
const FINS: readonly Paint[] = ['red', 'yellow', 'orange', 'blue', 'green', 'red', 'orange', 'yellow', 'blue', 'green'];
const TRIANGLES: readonly Paint[] = ['lime', 'orange', 'blue', 'green', 'red'];
const SLANTS: readonly Paint[] = ['yellow', 'orange', 'red', 'navy', 'blue', 'green'];

/** A flat shape on a wall that faces +Z. */
function wallShape(parent: THREE.Object3D, corners: ReadonlyArray<readonly [x: number, y: number]>, z: number, material: THREE.Material): void {
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y)))), material);
  mesh.position.z = z;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

/** A slab whose two front corners are round. */
function roundedSlab(
  parent: THREE.Object3D, [minX, maxX]: readonly [number, number], [back, front]: readonly [number, number],
  corner: number, bottom: number, height: number, material: THREE.Material
): void {
  const plan = new THREE.Shape();
  plan.moveTo(minX, back);
  plan.lineTo(maxX, back);
  plan.lineTo(maxX, front - corner);
  plan.absarc(maxX - corner, front - corner, corner, 0, Math.PI / 2, false);
  plan.lineTo(minX + corner, front);
  plan.absarc(minX + corner, front - corner, corner, Math.PI / 2, Math.PI, false);
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(plan, { depth: height, bevelEnabled: false, curveSegments: 8 }), material);
  // The plan is drawn in x and z; extruding then goes down from the top
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = bottom + height;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

export function buildGymnasticsHall(city: CityContext, width: number, depth: number, title: string): THREE.Group {
  const { scene, colliders, buildings } = city;
  const group = new THREE.Group();
  group.name = 'gymnastics-hall';
  const paint = (color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const [wall, sheet, blueRoof, glass] = [paint(0xeeebe2), paint(0xdfe3e6, 0.5, 0.15), paint(0x9fcbd8, 0.7), litWindows(paint(0x1f343d, 0.12, 0.45), 0.5)];
  const [paving, metal, dark, lamp] = [paint(0xa9777a, 0.95), paint(0xaab3b9, 0.45, 0.4), paint(0x55524c, 0.95), paint(0xffffff, 0.4)];
  const colors = Object.fromEntries(Object.entries(PALETTE).map(([name, color]) => [name, paint(color, 0.6)])) as Record<Paint, THREE.MeshStandardMaterial>;

  const left = -width / 2 + 1;
  const right = width / 2 - SIDE_DRIVE;
  const back = -depth / 2 + 1;
  const front = depth / 2 - FORECOURT;
  const hallFront = front - FRONT_DEPTH;
  const middle = (left + right) / 2;

  partBox(group, width, 0.1, depth, paving, 0, 0.05, 0, false);

  // Two halls, their roofs sunk behind a parapet
  const hallWidth = (right - left - PLANT_STRIP) / 2;
  const hallDepth = hallFront - back;
  const hallZ = (back + hallFront) / 2;
  for (const x of [left + hallWidth / 2, right - hallWidth / 2]) {
    partBox(group, hallWidth, HALL_HEIGHT - 0.8, hallDepth, wall, x, (HALL_HEIGHT - 0.8) / 2, hallZ);
    partBox(group, hallWidth - 0.8, 0.2, hallDepth - 0.8, sheet, x, HALL_HEIGHT - 0.7, hallZ, false);
    for (const side of [-1, 1]) {
      partBox(group, 0.4, 0.8, hallDepth, wall, x + side * (hallWidth / 2 - 0.2), HALL_HEIGHT - 0.4, hallZ);
      partBox(group, hallWidth, 0.8, 0.4, wall, x, HALL_HEIGHT - 0.4, hallZ + side * (hallDepth / 2 - 0.2));
    }
  }
  partBox(group, PLANT_STRIP, 10, hallDepth, wall, middle, 5, hallZ);
  const duct = partCylinder(group, 0.45, 0.45, hallDepth - 2, metal, middle - 0.9, 10.7, hallZ, 10);
  duct.rotation.x = Math.PI / 2;
  for (let z = back + 2; z < hallFront - 1; z += 3.4) partBox(group, 1.5, 1.1, 2, z % 2 < 1 ? metal : colors.navy, middle + 0.9, 10.55, z);

  // Lower block in front of the halls
  const frontZ = (hallFront + front) / 2;
  partBox(group, right - left, FRONT_HEIGHT, FRONT_DEPTH, wall, middle, FRONT_HEIGHT / 2, frontZ);
  partBox(group, right - left - 0.8, 0.1, FRONT_DEPTH - 0.5, blueRoof, middle, FRONT_HEIGHT + 0.05, frontZ, false);
  partBox(group, right - left, 0.45, 0.4, wall, middle, FRONT_HEIGHT + 0.2, front - 0.2);
  for (const x of [left + 0.2, right - 0.2]) partBox(group, 0.4, 0.45, FRONT_DEPTH, wall, x, FRONT_HEIGHT + 0.2, frontZ);
  for (const x of [left + 5, left + 9, middle + 1, middle + 5]) partBox(group, 2.8, 1.3, 2, x < middle ? colors.navy : metal, x, FRONT_HEIGHT + 0.75, frontZ - 1.5);

  // Entrance: a glazed floor between two white bands, on columns
  const entrance = [left + ENTRANCE.from, left + ENTRANCE.from + ENTRANCE.width] as const;
  const entranceX = (entrance[0] + entrance[1]) / 2;
  const edge = front + ENTRANCE.reach;
  roundedSlab(group, entrance, [front - 1, edge], ENTRANCE.corner, 4.2, 1.2, wall);
  roundedSlab(group, [entrance[0] + 0.4, entrance[1] - 0.4], [front - 1, edge - 0.4], ENTRANCE.corner - 0.4, 5.4, 2.2, glass);
  roundedSlab(group, entrance, [front - 1, edge], ENTRANCE.corner, 7.6, 1.85, wall);
  roundedSlab(group, [entrance[0] + 0.4, entrance[1] - 0.4], [front - 1, edge - 0.4], ENTRANCE.corner - 0.4, 9.45, 0.06, blueRoof);
  const signWidth = ENTRANCE.width - 2 * ENTRANCE.corner;
  const name = createTextTexture([{ text: title, size: 84, color: '#1d3f78' }], '#eeebe2', undefined, 1024, 112);
  partPanel(group, signWidth, (signWidth * 112) / 1024, new THREE.MeshStandardMaterial({ map: name, roughness: 0.7 }), entranceX, 8.5, edge + 0.03);
  partBox(group, ENTRANCE.width - 3, 3.4, 0.12, glass, entranceX, 1.9, front + 0.05, false);
  for (let x = entrance[0] + 1.5; x <= entrance[1] - 1.4; x += 3) partBox(group, 0.12, 3.4, 0.2, metal, x, 1.9, front + 0.08, false);
  for (let i = 0; i < 5; i++) {
    const x = entrance[0] + 2.5 + (i * (ENTRANCE.width - 5)) / 4;
    partBox(group, 0.6, 4.2, 0.8, wall, x, 2.1, edge - 1);
    addBoxCollider(colliders, x, edge - 1, 0.6, 0.8, 'gymnastics hall column');
  }

  // Right: glass triangles, each with one coloured reveal
  const face = front + 0.04;
  const pitch = (right - entrance[1] - 1) / TRIANGLES.length;
  TRIANGLES.forEach((color, i) => {
    const x = entrance[1] + 0.5 + i * pitch;
    const apex = [x + pitch * 0.4, FRONT_HEIGHT - 0.7] as const;
    wallShape(group, [[x + 0.1, 3.6], [x + pitch * 0.42, 1], [x + pitch - 0.1, 1], apex], face, glass);
    wallShape(group, [[x + 0.1, 3.6], [x + pitch * 0.42, 1.6], apex], face + 0.04, colors[color]);
  });

  // Left: leaning stripes over a row of windows
  const stripe = 1.5;
  wallShape(group, [[left + 1.2, 8.2], [left + 5.2, 3.6], [left + 6.2 + stripe * SLANTS.length, 3.6], [left + 2.2 + stripe * SLANTS.length, 8.2]], face, glass);
  SLANTS.forEach((color, i) => {
    const x = left + 1.6 + i * stripe;
    wallShape(group, [[x, 8.2], [x + 4, 3.6], [x + 5, 3.6], [x + 1, 8.2]], face + 0.04, colors[color]);
  });
  for (let x = left + 3; x < entrance[0] - 1.5; x += 3.2) partBox(group, 2.2, 1.6, 0.1, glass, x, 1.9, face, false);

  // End wall: fins set like the teeth of a saw, then the name with the rings
  const finPitch = (hallDepth * 0.62) / FINS.length;
  FINS.forEach((color, i) => {
    const fin = partBox(group, 0.35, HALL_HEIGHT - 0.6, finPitch, colors[color], right + 0.45, HALL_HEIGHT / 2 + 0.5, hallFront - finPitch * (i + 0.5));
    fin.rotation.y = 0.28;
  });
  const finEnd = hallFront - finPitch * FINS.length;
  const logoWidth = Math.min(8, finEnd - back - 0.6);
  if (logoWidth > 2) {
    const logo = new THREE.MeshStandardMaterial({ map: createRings(title), roughness: 0.7 });
    partPanel(group, logoWidth, logoWidth * 0.75, logo, right + 0.03, 8.6, (finEnd + back) / 2, Math.PI / 2);
  }

  // Sunken court in front of the triangles: a white rim around a dark floor
  const court = { x: right - 8, z: front + 5.6, width: 14, depth: 4.6 };
  partBox(group, court.width, 0.04, court.depth, dark, court.x, 0.12, court.z, false);
  for (const side of [-1, 1]) {
    partBox(group, court.width, 0.9, 0.35, wall, court.x, 0.45, court.z + (side * court.depth) / 2);
    partBox(group, 0.35, 0.9, court.depth, wall, court.x + (side * court.width) / 2, 0.45, court.z);
  }
  addBoxCollider(colliders, court.x, court.z, court.width + 0.35, court.depth + 0.35, 'gymnastics hall court');

  // Garden wall with round lamps; open at the front corner, where cars drive in from the street
  const gardenWall = (x: number, z: number, w: number, d: number): void => {
    partBox(group, w, 0.8, d, wall, x, 0.4, z);
    addBoxCollider(colliders, x, z, w, d, 'gymnastics hall wall');
    const length = Math.max(w, d);
    for (let along = -length / 2 + 0.5; along <= length / 2; along += 6) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), lamp);
      ball.position.set(x + (w > d ? along : 0), 1, z + (w > d ? 0 : along));
      group.add(ball);
    }
  };
  gardenWall(0, depth / 2 - 0.2, width, 0.3);
  gardenWall(width / 2 - 0.2, (back + front) / 2, 0.3, front - back);

  addFlagpole(group, entrance[1] + 1.2, front + 6, 9, metal);
  addBoxCollider(colliders, entrance[1] + 1.2, front + 6, 0.4, 0.4, 'flagpole');
  collapseByMaterial(group);
  scene.add(group);

  const footprint = { x: middle, z: (back + front) / 2, width: right - left, depth: front - back };
  addBoxCollider(colliders, footprint.x, footprint.z, footprint.width, footprint.depth, NAME);
  // The fins
  addBoxCollider(colliders, right + 0.4, (hallFront + finEnd) / 2, 0.8, hallFront - finEnd, NAME);
  buildings.push({ ...footprint, color: '#eeebe2', label: NAME });
  return group;
}

/** The name over three linked rings, on the colour of the wall. */
function createRings(title: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [512, 384];
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create canvas texture.');
  context.fillStyle = '#eeebe2';
  context.fillRect(0, 0, 512, 384);
  context.fillStyle = '#4a4a4a';
  context.textAlign = 'center';
  context.font = 'bold 38px Arial, sans-serif';
  context.fillText(title, 256, 70, 490);
  context.lineWidth = 16;
  for (const [x, color] of [[166, '#5a5a5a'], [256, '#c9202c'], [346, '#8c2430']] as const) {
    context.strokeStyle = color;
    context.beginPath();
    context.ellipse(x, 230, 62, 92, 0, 0, Math.PI * 2);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
