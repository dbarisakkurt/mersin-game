/** Car dealer on the road out of town, facing +Z: a glazed showroom with an office floor, and the used cars in rows in front. */
import * as THREE from 'three';
import type { CityContext } from '../build/place';
import { createSignTexture } from '../textures';
import { STREET_CAR_BODIES } from './carShapes';
import { addBoxCollider, createTextTexture, partBox, partCylinder, partPanel } from './common';
import { buildParkedCar } from './parkedCar';

const BODIES = STREET_CAR_BODIES.filter((body) => body !== 'taxi');
const CARS: ReadonlyArray<readonly [paint: string, price: string]> = [
  ['#c62f2b', '745.000 TL'], ['#f1f1ee', '690.000 TL'], ['#23456e', '815.000 TL'], ['#8d9498', '720.000 TL'],
  ['#1d2126', '930.000 TL'], ['#d8a21e', '655.000 TL'], ['#2f6d4a', '780.000 TL'], ['#e9e4d8', '705.000 TL'],
];

export function buildCarDealer(city: CityContext, width: number, depth: number, title: string): void {
  const { scene, colliders, buildings } = city;
  const paint = (color: number, roughness = 0.7, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const white = paint(0xf3f4f2);
  const blue = paint(0x0f4c81, 0.5);
  const dark = paint(0x2a3238, 0.4, 0.3);
  const steel = paint(0xb8bfc4, 0.4, 0.5);
  const floor = paint(0xd9dcdc, 0.3);
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfdbe4, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.22, depthWrite: false });
  const group = new THREE.Group();
  group.name = 'car-dealer';
  scene.add(group);

  // Showroom: open to the front and the sides behind glass
  const [w, d, h] = [32, 12, 5];
  const z = -depth / 2 + d / 2 + 1;
  partBox(group, w, 0.2, d, floor, 0, 0.1, z);
  partBox(group, w, h + 3.2, 0.3, white, 0, (h + 3.2) / 2, z - d / 2 + 0.15);
  partBox(group, w + 1.6, 0.5, d + 2, white, 0, h + 0.25, z + 0.5);
  partBox(group, w + 1.7, 1.5, 0.3, blue, 0, h + 0.6, z + d / 2 + 1.5);
  partBox(group, w * 0.5, 2.7, d * 0.55, white, -w * 0.22, h + 1.85, z - d * 0.2);
  for (let i = 0; i < 5; i++) partBox(group, 2.2, 1.3, 0.08, dark, -w * 0.42 + i * 3.1, h + 1.9, z - d * 0.2 + d * 0.275 + 0.03, false);
  partBox(group, w * 0.5 + 0.4, 0.2, d * 0.55 + 0.4, blue, -w * 0.22, h + 3.25, z - d * 0.2);
  for (let i = 0; i <= 8; i++) partBox(group, 0.14, h, 0.14, dark, -w / 2 + (w * i) / 8, h / 2, z + d / 2);
  for (const side of [-1, 1]) for (const dz of [-d / 2, 0]) partBox(group, 0.14, h, 0.14, dark, (side * w) / 2, h / 2, z + dz);
  partPanel(group, w, h, glass, 0, h / 2, z + d / 2);
  for (const side of [-1, 1]) partPanel(group, d, h, glass, (side * w) / 2, h / 2, z).rotation.y = (side * Math.PI) / 2;
  // Reception
  partBox(group, 4, 1.1, 0.8, blue, 9.5, 0.75, z - 3);
  partBox(group, 4.2, 0.08, 1, white, 9.5, 1.34, z - 3);
  partPanel(group, 6, 1.5, new THREE.MeshStandardMaterial({ map: createSignTexture('YENİ MODELLER', 'KREDİ • TAKAS • SİGORTA', '#0f4c81', '#ffffff', '#f2c14e') }), 9.5, 3.2, z - d / 2 + 0.33);
  partPanel(group, 14, 1.4, new THREE.MeshStandardMaterial({ map: createSignTexture(title, 'SIFIR & İKİNCİ EL OTOMOBİL', '#0f4c81', '#ffffff', '#f2c14e'), roughness: 0.4 }), 0, h + 0.6, z + d / 2 + 1.67);
  [[-11.5, 0.5], [-5, -0.4], [1.5, 0.5]].forEach(([x, turn], i) => {
    partCylinder(group, 2.6, 2.6, 0.12, white, x, 0.26, z, 28);
    const [color] = CARS[i * 2];
    const car = new THREE.Group();
    car.position.y = 0.32;
    group.add(car);
    buildParkedCar(car, x, z, -Math.PI / 2 + turn, undefined, { body: BODIES[(i * 3 + 1) % BODIES.length], paint: color, plate: 'YENİ' });
  });
  addBoxCollider(colliders, 0, z, w, d, title);
  buildings.push({ x: 0, z, width: w, depth: d, color: '#d9e3ea', label: title });

  // Used cars with their price on the windscreen
  const front = depth / 2 - 6;
  const price = createPriceMaterials();
  CARS.forEach(([color], i) => {
    const x = -width / 2 + 7 + i * ((width - 22) / (CARS.length - 1));
    buildParkedCar(scene, x, front, -Math.PI / 2, colliders, { body: BODIES[i % BODIES.length], paint: color, plate: `33 OTO ${String(10 + i * 7)}` });
    partBox(group, 0.07, 1.1, 0.07, steel, x + 1.35, 0.55, front + 2.4);
    partPanel(group, 0.95, 0.42, price[i], x + 1.35, 1.25, front + 2.45);
  });
  // Pennants on poles along the street, and the tall sign
  const poles = 5;
  const pennants = [0xd8322c, 0xf2b52c, 0x0f4c81, 0xf4f1ea].map((color) => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }));
  const flag = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.2, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0, -0.45)]));
  for (let i = 0; i < poles; i++) {
    const x = -width / 2 + 2 + (i * (width - 12)) / (poles - 1);
    partCylinder(group, 0.05, 0.07, 5, steel, x, 2.5, depth / 2 - 1.2, 8);
    addBoxCollider(colliders, x, depth / 2 - 1.2, 0.2, 0.2, 'pennant pole');
    if (i === poles - 1) continue;
    const span = (width - 12) / (poles - 1);
    for (let k = 1; k < 14; k++) {
      const t = k / 14;
      const mesh = new THREE.Mesh(flag, pennants[(i + k) % pennants.length]);
      mesh.position.set(x + span * t, 4.9 - Math.sin(t * Math.PI) * 0.7, depth / 2 - 1.2);
      group.add(mesh);
    }
  }
  const sx = width / 2 - 3.5;
  for (const dx of [-1.1, 1.1]) partBox(group, 0.25, 8, 0.25, dark, sx + dx, 4, depth / 2 - 3);
  partBox(group, 4.6, 2.6, 0.4, blue, sx, 7.4, depth / 2 - 3);
  const tall = new THREE.MeshStandardMaterial({ map: createSignTexture('OTO GALERİ', title.split(' ')[0], '#0f4c81', '#ffffff', '#f2c14e') });
  partPanel(group, 4.4, 1.3, tall, sx, 7.4, depth / 2 - 2.78);
  partPanel(group, 4.4, 1.3, tall, sx, 7.4, depth / 2 - 3.22).rotation.y = Math.PI;
  addBoxCollider(colliders, sx, depth / 2 - 3, 2.6, 0.4, 'dealer sign');
}

const createPriceMaterials = (): THREE.Material[] =>
  CARS.map(([, price]) => new THREE.MeshStandardMaterial({ map: createTextTexture([{ text: price, size: 74 }], '#f2c14e', '#1b1f23', 512, 200) }));
