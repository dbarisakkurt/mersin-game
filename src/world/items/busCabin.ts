/** What one sees through the windows of a bus: seats, yellow handrails, passengers and the driver. The front is +X, the doors are at +Z. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createLook, type Look } from '../../entities/people/look';
import { seeded } from '../cityBlocks';

/** Only what is above the sill of the windows is ever seen. */
const SILL = 1.42;
const RAIL_Y = 2.5;
const DRIVER = { x: 4.62, z: -0.62 } as const;
/** Name of the mesh of the driver, who is not there when the bus is left. */
export const BUS_DRIVER = 'bus-driver';

const COLORS = { floor: 0x5b6368, seat: 0x2f66b3, seatEdge: 0xf0c12a, rail: 0xf6cb12, dash: 0x2b3136, wheel: 0x15181b, shirt: 0x9fc3e6 } as const;

// All colours are in one small picture, so that the cabin is a single mesh and is merged with the city like any other
const SLOTS = 128;
const pixels = new Uint8Array(SLOTS * 4);
const slots = new Map<number, number>();
let cabinMaterial: THREE.MeshStandardMaterial | undefined;
function getCabinMaterial(): THREE.MeshStandardMaterial {
  if (cabinMaterial) return cabinMaterial;
  const palette = new THREE.DataTexture(pixels, SLOTS, 1);
  palette.colorSpace = THREE.SRGBColorSpace;
  palette.needsUpdate = true;
  // A little light of its own, because the roof keeps the sun out
  cabinMaterial = new THREE.MeshStandardMaterial({ map: palette, emissive: 0xffffff, emissiveMap: palette, emissiveIntensity: 0.4, roughness: 0.85 });
  return cabinMaterial;
}
function slotOf(color: number): number {
  const known = slots.get(color);
  if (known !== undefined) return known;
  const slot = slots.size;
  if (slot >= SLOTS) throw new Error('Too many colours in the buses.');
  slots.set(color, slot);
  pixels.set([(color >> 16) & 255, (color >> 8) & 255, color & 255, 255], slot * 4);
  const { map } = getCabinMaterial();
  if (map) map.needsUpdate = true;
  return slot;
}

class Cabin {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number): void {
    const { uv } = geometry.attributes;
    const u = (slotOf(color) + 0.5) / SLOTS;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u, 0.5);
    this.parts.push(geometry.translate(x, y, z));
  }

  box(color: number, w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0): void {
    this.add(new THREE.BoxGeometry(w, h, d).rotateZ(tilt), color, x, y, z);
  }

  /** Head, shoulders and arms of someone who looks towards the front; `y` is the middle of the head. */
  person({ skin, hair, hairStyle, top, forearm }: Look, x: number, y: number, z: number, reach: 'lap' | 'rail' | 'wheel'): void {
    const shoulders = y - 0.23;
    const height = shoulders - SILL + 0.02;
    this.add(new THREE.CylinderGeometry(0.17, 0.19, height, 9).scale(0.72, 1, 1.15), top, x, SILL + height / 2, z);
    this.add(new THREE.SphereGeometry(0.19, 9, 5).scale(0.68, 0.45, 1.15), top, x, shoulders, z);
    this.add(new THREE.CylinderGeometry(0.05, 0.055, 0.14, 7), skin, x, y - 0.15, z);
    this.add(new THREE.SphereGeometry(0.115, 10, 8).scale(0.98, 1.2, 0.86), skin, x, y, z);
    this.box(skin, 0.035, 0.035, 0.028, x + 0.118, y - 0.012, z);
    this.add(new THREE.SphereGeometry(0.123, 10, 7).scale(1, 1.08, 0.94), hair, x - 0.028, y + 0.045, z);
    if (hairStyle === 'long') this.box(hair, 0.075, 0.25, 0.2, x - 0.085, y - 0.11, z);
    if (hairStyle === 'bun') this.add(new THREE.SphereGeometry(0.055, 7, 5), hair, x - 0.15, y + 0.06, z);
    for (const side of [-1, 1]) {
      const at = z + side * 0.225;
      if (reach === 'rail' && side > 0) {
        this.box(top, 0.085, 0.27, 0.085, x + 0.03, shoulders + 0.1, at);
        this.box(forearm, 0.065, RAIL_Y - shoulders - 0.22, 0.065, x + 0.03, (RAIL_Y + shoulders + 0.22) / 2, at);
      } else if (reach === 'wheel') {
        this.box(top, 0.3, 0.085, 0.085, x + 0.13, shoulders - 0.09, at, -0.35);
        this.box(forearm, 0.24, 0.065, 0.065, x + 0.37, shoulders - 0.12, at * 0.35 + z * 0.65, 0.2);
      } else this.box(top, 0.09, height * 0.95, 0.085, x + 0.03, SILL + height * 0.46, at);
    }
  }

  finish(name: string): THREE.Mesh {
    const merged = mergeGeometries(this.parts, false);
    this.parts.forEach((part) => part.dispose());
    const mesh = new THREE.Mesh(merged, getCabinMaterial());
    mesh.name = name;
    return mesh;
  }
}

/** Seats clear of the three doors: pairs on the left, single ones on the right, and a bench across the back. */
const SEATS: ReadonlyArray<readonly [x: number, z: number]> = [
  ...[-3.9, -3.05, -2.2, -1.35, -0.5, 0.35, 1.2, 2.05, 2.9].flatMap((x) => [[x, -0.93], [x, -0.46]] as const),
  ...[-3.1, -2.3, -1.5, 1.55, 2.35, 3.15].map((x) => [x, 0.9] as const),
  ...[-0.93, -0.46, 0.02, 0.48].map((z) => [-5.2, z] as const),
];
/** Those who stand in the aisle hold on to the rail. */
const STANDING: ReadonlyArray<readonly [x: number, z: number]> = [[0.7, 0.18], [-0.35, 0.22], [3.55, 0.12]];

/**
 * Adds the cabin to a bus. An empty one has only its seats; with `passengers`
 * about half of them are taken, by the same people for the same `seed`.
 */
export function addBusCabin(bus: THREE.Group, { seed, driver, passengers }: { seed: number; driver: boolean; passengers: boolean }): void {
  const cabin = new Cabin();
  cabin.box(COLORS.floor, 11.2, 0.02, 2.36, -0.1, SILL + 0.012, 0);
  for (const [x, z] of SEATS) {
    cabin.box(COLORS.seat, 0.08, 0.42, 0.42, x - 0.2, SILL + 0.21, z);
    cabin.box(COLORS.seatEdge, 0.05, 0.035, 0.3, x - 0.2, SILL + 0.44, z);
  }
  for (const z of [-0.2, 0.42]) cabin.box(COLORS.rail, 9.2, 0.035, 0.035, -0.6, RAIL_Y, z);
  for (const [x, z] of [[-3.4, 0.42], [-0.62, 0.42], [1.2, 0.42], [3.7, 0.42], [-1.8, -0.2], [2.5, -0.2]]) cabin.box(COLORS.rail, 0.035, 2.7 - SILL, 0.035, x, (2.7 + SILL) / 2, z);
  // Place of the driver: dashboard, steering wheel, seat and the panel behind it
  cabin.box(COLORS.dash, 0.42, 0.1, 2.2, 5.42, SILL + 0.05, 0);
  cabin.add(new THREE.TorusGeometry(0.22, 0.022, 6, 18).rotateY(Math.PI / 2).rotateZ(-0.75), COLORS.wheel, DRIVER.x + 0.52, SILL + 0.14, DRIVER.z);
  cabin.box(COLORS.dash, 0.1, 0.5, 0.46, DRIVER.x - 0.22, SILL + 0.25, DRIVER.z);
  cabin.box(COLORS.dash, 0.04, 0.62, 0.95, DRIVER.x - 0.52, SILL + 0.31, DRIVER.z - 0.05);

  if (passengers) {
    const kindOf = (n: number): 'man' | 'woman' | 'elder' | 'student' => (['woman', 'man', 'student', 'woman', 'elder', 'man'] as const)[Math.floor(seeded(n) * 6)];
    SEATS.forEach(([x, z], i) => {
      if (seeded(seed + i * 1.7) < 0.5) cabin.person(createLook(kindOf(seed + i * 2.3), seed * 31 + i * 17), x, 1.92 + seeded(seed + i * 3.1) * 0.07, z, 'lap');
    });
    STANDING.forEach(([x, z], i) => {
      if (seeded(seed + i * 5.3 + 0.6) < 0.7) cabin.person(createLook(kindOf(seed + i * 4.1), seed * 37 + i * 19), x, 2.19 + seeded(seed + i) * 0.06, z, 'rail');
    });
  }
  bus.add(cabin.finish('bus-cabin'));

  if (!driver) return;
  const seat = new Cabin();
  seat.person({ ...createLook('man', seed + 5), top: COLORS.shirt }, DRIVER.x, 1.97, DRIVER.z, 'wheel');
  bus.add(seat.finish(BUS_DRIVER));
}
