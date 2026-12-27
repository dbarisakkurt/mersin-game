/** The beach of Kızkalesi: sand, umbrellas with loungers, snack bars, a lifeguard, rowing boats and the jetty of the castle boat. */
import * as THREE from 'three';
import { villages } from '../../data/city';
import { barPlace, onBeach } from '../beach';
import { BOAT_FROM_BEACH, BOAT_FROM_ISLET, BOAT_STATION } from '../castleBoat';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, partPanel } from '../items/common';
import { buildLandmarkInfoMarker } from '../landmarks/civic';
import type { Position } from '../layout';
import { buildKiosk, buildTree } from '../props';
import { COAST } from '../roadNetwork';
import { createSignTexture } from '../textures';
import { sweep, type GroundPainter } from './ground';
import type { CityMaterials } from './materials';
import { createStamp, placeTurned, type CityContext } from './place';

const { beach } = villages;
const FROM = COAST.project(beach.from.x, beach.from.z).s;
const TO = COAST.project(beach.to.x, beach.to.z).s;
const ICON = '#0b7fb0';

function umbrella(color: string): ReturnType<typeof createStamp> {
  return createStamp((scene, colliders) => {
    const group = new THREE.Group();
    const cloth = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide });
    const white = new THREE.MeshStandardMaterial({ color: 0xf6f3ea });
    partCylinder(group, 0.035, 0.035, 2.3, white, 0, 1.15, 0, 6);
    partCylinder(group, 0.04, 1.35, 0.55, cloth, 0, 2.2, 0, 8);
    for (const x of [-0.95, 0.95]) {
      partBox(group, 0.66, 0.1, 1.25, white, x, 0.32, 0.45);
      partBox(group, 0.6, 0.06, 1.2, cloth, x, 0.39, 0.45, false);
      partBox(group, 0.66, 0.1, 0.8, white, x, 0.52, -0.45).rotation.x = 0.55;
      for (const z of [-0.1, 0.95]) partBox(group, 0.6, 0.3, 0.06, white, x, 0.15, z, false);
    }
    collapseVertexColored(group);
    scene.add(group);
    addBoxCollider(colliders, 0, 0, 2.6, 1.8, 'sunlounger');
  });
}

/** Wooden rowing boat pulled up on the sand, bow towards the water. */
function rowingBoat(city: CityContext, at: Position, name: string, color: string): void {
  placeTurned(city, at, ({ scene, colliders }) => {
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide });
    const white = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.6 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x8c5f36, roughness: 0.8 });
    const outline = (y: number, half: number, stern: number, bow: number): number[][] => [[-half * 0.75, y, stern], [-half, y, 0], [-half * 0.6, y, bow * 0.62], [0, y + 0.18, bow], [half * 0.6, y, bow * 0.62], [half, y, 0], [half * 0.75, y, stern]];
    const [low, high] = [outline(0.08, 0.55, -1.9, 1.9), outline(0.78, 0.9, -2.1, 2.6)];
    const positions: number[] = [];
    low.forEach((_, i) => {
      const k = (i + 1) % low.length;
      positions.push(...low[i], ...high[i], ...high[k], ...low[i], ...high[k], ...low[k]);
      if (i > 0 && k > 0) positions.push(...low[0], ...low[i], ...low[k]);
    });
    const hull = new THREE.BufferGeometry();
    hull.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    hull.computeVertexNormals();
    const mesh = new THREE.Mesh(hull, paint);
    mesh.castShadow = true;
    scene.add(mesh);
    high.slice(0, -1).forEach(([x, y, z], i) => {
      const [nx, ny, nz] = high[i + 1];
      const rail = partBox(scene, 0.09, 0.09, Math.hypot(nx - x, nz - z), white, (x + nx) / 2, (y + ny) / 2, (z + nz) / 2, false);
      rail.rotation.y = Math.atan2(nx - x, nz - z);
    });
    for (const z of [-1.2, 0.1]) partBox(scene, 1.5, 0.07, 0.34, wood, 0, 0.56, z, false);
    for (const side of [-1, 1]) partCylinder(scene, 0.03, 0.03, 2.8, wood, side * 0.35, 0.72, -0.4, 6).rotation.x = Math.PI / 2;
    const sign = new THREE.MeshStandardMaterial({ map: createSignTexture(name, '', color, '#ffffff', '#ffffff') });
    partPanel(scene, 1.1, 0.3, sign, 0, 0.55, -2.13).rotation.y = Math.PI;
    addBoxCollider(colliders, 0, 0.2, 1.8, 4.6, 'rowing boat');
  });
}

function lifeguardTower(city: CityContext, at: Position): void {
  placeTurned(city, at, ({ scene, colliders }) => {
    const wood = new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.85 });
    const red = new THREE.MeshStandardMaterial({ color: 0xc8302a, roughness: 0.7 });
    for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) partBox(scene, 0.14, 4.3, 0.14, wood, x, 2.15, z);
    partBox(scene, 2.2, 0.14, 2.2, wood, 0, 2, 0);
    for (const z of [-1.05, 1.05]) partBox(scene, 2.2, 0.55, 0.08, red, 0, 2.6, z);
    partBox(scene, 2.7, 0.12, 2.7, red, 0, 4.35, 0);
    for (let i = 0; i < 6; i++) partBox(scene, 0.8, 0.07, 0.1, wood, 0, 0.3 + i * 0.3, -1.5 + i * 0.07, false);
    partPanel(scene, 2, 0.5, new THREE.MeshStandardMaterial({ map: createSignTexture('CANKURTARAN', '', '#c8302a', '#ffffff', '#ffffff') }), 0, 2.6, 1.1);
    addBoxCollider(colliders, 0, 0, 2.2, 2.2, 'lifeguard tower');
  });
}

/** One mesh for everything but the glass and the lamps, because the bars stand too far apart to be drawn together. */
function mergeSnackBar(kiosk: THREE.Group): void {
  const special = kiosk.children.filter((part) => part instanceof THREE.Mesh && part.material instanceof THREE.MeshStandardMaterial
    && (part.material.transparent || part.material.emissive.getHex() !== 0));
  kiosk.remove(...special);
  collapseVertexColored(kiosk);
  kiosk.add(...special);
}

/** A boat below a mast, on a round badge of 128 pixels. */
function drawBoat(context: CanvasRenderingContext2D): void {
  context.fillStyle = '#ffffff';
  context.beginPath();
  context.moveTo(24, 78);
  context.lineTo(104, 78);
  context.lineTo(88, 98);
  context.lineTo(38, 98);
  context.fill();
  for (const [mast, tip] of [[60, 32], [66, 96]]) {
    context.beginPath();
    context.moveTo(mast, 26);
    context.lineTo(mast, 72);
    context.lineTo(tip, 72);
    context.fill();
  }
}

/** Wooden jetty from the sand into the water, with the boat that goes to the castle. */
function buildJetty(city: CityContext): void {
  placeTurned(city, onBeach(BOAT_STATION, 0), ({ scene }) => {
    const wood = new THREE.MeshStandardMaterial({ color: 0x9a744a, roughness: 0.9 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.6 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x1f6f9f, roughness: 0.6 });
    for (let z = -2; z < 15; z += 0.5) partBox(scene, 2.6, 0.1, 0.44, wood, 0, 0.1, z);
    for (let z = 1; z < 15; z += 3.4) for (const x of [-1.2, 1.2]) partCylinder(scene, 0.12, 0.12, 2.4, wood, x, -0.2, z, 8);
    // Boat with a sun roof beside the jetty
    partBox(scene, 2.8, 0.9, 8, white, 3.2, 0.05, 9);
    partBox(scene, 2.84, 0.2, 8.04, blue, 3.2, 0.42, 9);
    const bow = partCylinder(scene, 0, 1.98, 2.2, white, 3.2, 0.05, 14.05, 4);
    bow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
    bow.scale.set(1, 1, 0.45);
    for (const x of [2, 4.4]) for (const z of [5.8, 9, 12]) partCylinder(scene, 0.05, 0.05, 1.9, white, x, 1.4, z, 6);
    partBox(scene, 2.9, 0.1, 6.8, blue, 3.2, 2.4, 9);
    for (const x of [2.2, 4.2]) partBox(scene, 0.4, 0.4, 5.6, wood, x, 0.7, 9);
    // Sign at the start of the jetty
    const sign = new THREE.MeshStandardMaterial({ map: createSignTexture('KIZ KALESİ TEKNESİ', 'KALEYE TEKNE • HER 10 DAKİKADA', '#0f5f86', '#ffffff', '#f7e2b0') });
    for (const x of [-4.4, -1.8]) partBox(scene, 0.12, 2.6, 0.12, wood, x, 1.3, -6);
    partBox(scene, 3.1, 1, 0.1, wood, -3.1, 2.2, -6);
    partPanel(scene, 3, 0.9, sign, -3.1, 2.2, -6.07).rotation.y = Math.PI;
  });
  for (const { x, y, z } of [BOAT_FROM_BEACH, BOAT_FROM_ISLET]) buildLandmarkInfoMarker(city.scene, x, z, y, ICON, drawBoat);
}

export function buildKizkalesiBeach(city: CityContext, ground: GroundPainter, materials: CityMaterials): void {
  const wet = new THREE.MeshStandardMaterial({ color: 0xc2a877, roughness: 0.7 });
  const slope = new THREE.MeshStandardMaterial({ color: 0xc2a877, roughness: 0.7, side: THREE.DoubleSide });
  ground.addRibbon('verge', materials.sand, COAST, FROM, TO, -beach.depth / 2, beach.depth);
  ground.addRibbon('sidewalk', wet, COAST, FROM, TO, -1.6, 3.2);
  for (let s = FROM; s < TO; s += 120) {
    // The sand goes on under the water
    const edge = new THREE.Mesh(sweep(COAST, s, Math.min(TO, s + 120), [[0, 0], [2.2, -0.3], [6, -0.9]]), slope);
    edge.receiveShadow = true;
    city.scene.add(edge);
  }

  const taken = [
    { s: BOAT_STATION, reach: 9 },
    ...[...beach.bars, ...beach.towers].map(({ x, z }) => ({ s: COAST.project(x, z).s, reach: 6 })),
    ...beach.rowBoats.map(({ x, z }) => ({ s: COAST.project(x, z).s, reach: 3.5 })),
  ];
  const umbrellas = beach.umbrellaColors.map(umbrella);
  for (let i = 0, s = FROM + 8; s < TO - 6; i++, s += 5.4) {
    if (taken.some((spot) => Math.abs(spot.s - s) < spot.reach)) continue;
    // One colour for each stretch of the beach
    const stamp = umbrellas[Math.floor(i / 9) % umbrellas.length];
    for (const inland of [9, 15.5, 22]) if ((i * 7 + inland * 2) % 5 !== 0) stamp(city, onBeach(s, inland));
  }
  for (let i = 0, s = FROM + 5; s < TO; i++, s += 15) {
    const { x, z } = onBeach(s, beach.depth - 5);
    if (!taken.some((spot) => Math.abs(spot.s - s) < 4)) city.scene.add(buildTree(i % 3 ? 'palm' : 'date-palm', x, 0, z, { colliders: city.colliders, scale: 0.9 }));
  }
  for (const bar of beach.bars) {
    const { name, sub } = bar;
    placeTurned(city, barPlace(bar), ({ scene, colliders }) => mergeSnackBar(buildKiosk(scene, 0, 0, 0, colliders, name, sub ?? 'SOĞUK İÇECEK • TOST • DONDURMA')));
  }
  for (const { x, z } of beach.towers) lifeguardTower(city, onBeach(COAST.project(x, z).s, 7));
  for (const { x, z, name, color } of beach.rowBoats) rowingBoat(city, onBeach(COAST.project(x, z).s, 5.5), name, color);
  buildJetty(city);
}
