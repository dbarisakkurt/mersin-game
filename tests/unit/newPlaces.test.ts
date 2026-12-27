/** The overpass at the harbour, the wall of the high school, Forum Yaşam Hastanesi, the shops for weddings, furniture and lamps, and the people in the buses. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { landmarks, sites, zones } from '../../src/data/city';
import type { SiteData } from '../../src/data/city/types';
import type { BoxCollider } from '../../src/types';
import { CITY_SHOPS, type CityShop } from '../../src/world/cityBlocks';
import { project } from '../../src/world/geo';
import { resolvePlot } from '../../src/world/layout';
import { OVERPASSES } from '../../src/world/overpass';
import { toWorld } from '../../src/world/plots';
import { roadById, ROUNDABOUTS } from '../../src/world/roadNetwork';
import { stubCanvas } from './support';

beforeAll(stubCanvas);
afterAll(() => vi.unstubAllGlobals());

const site = (id: string): SiteData => {
  const found = sites.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};
const districtOf = ({ x, z }: { x: number; z: number }): string =>
  zones.districts.reduce((best, each) => (Math.hypot(each.x - x, each.z - z) < Math.hypot(best.x - x, best.z - z) ? each : best)).label;

it('has a footbridge between the roundabout at the station and the sign of the harbour', () => {
  const bridge = OVERPASSES.find(({ id }) => id === 'ogunCalisGuven');
  if (!bridge) return expect.fail('no footbridge');
  expect(bridge.text).toBe('Türk; öğün, çalış, güven!');
  const { path } = roadById('inonu');
  const ring = ROUNDABOUTS.find(({ id }) => id === 'abide');
  if (!ring) return expect.fail('no roundabout');
  const { harbor } = landmarks;
  const sign = toWorld({ x: harbor.x, z: harbor.z, rotY: (harbor.rotDeg * Math.PI) / 180 }, -104, -66);
  const s = path.project(bridge.x, bridge.z).s;
  expect(s).toBeGreaterThan(path.project(ring.x, ring.z).s + ring.outer + 20);
  expect(s).toBeLessThan(path.project(sign.x, sign.z).s);
});

it('has a wall around Tevfik Sırrı Gür Lisesi that one can only pass at the gate', async () => {
  const { plot, gate, title } = site('highSchool');
  if (!gate) return expect.fail('no gate');
  const { buildSchoolWall } = await import('../../src/world/items/schoolWall');
  const { buildHighSchool } = await import('../../src/world/items/highSchool');
  const colliders: BoxCollider[] = [];
  buildSchoolWall(new THREE.Scene(), plot, gate, title ?? '', colliders);
  const blocked = (x: number, z: number, among = colliders): boolean => among.some((box) => x > box.minX - 0.3 && x < box.maxX + 0.3 && z > box.minZ - 0.3 && z < box.maxZ + 0.3);
  const [minX, minZ, maxX, maxZ] = plot;
  const middle = (gate[0] + gate[2]) / 2;
  for (let x = minX + 0.7; x <= maxX - 0.7; x += 0.25) {
    expect(blocked(x, minZ + 0.7)).toBe(true);
    if (x < gate[0] || x > gate[2]) expect(blocked(x, maxZ - 0.7), `front at ${x}`).toBe(true);
  }
  for (let z = minZ + 0.7; z <= maxZ - 0.7; z += 0.25) for (const x of [minX + 0.7, maxX - 0.7]) expect(blocked(x, z)).toBe(true);
  // From the pavement to the yard, also past what stands there
  buildHighSchool(new THREE.Scene(), 0, 0, colliders, [], title, true);
  for (let z = maxZ + 1; z > 5; z -= 0.25) expect(blocked(middle, z), `gate at ${z}`).toBe(false);
});

it('has Forum Yaşam Hastanesi on the right of 20. Cadde going north, close to its real place', () => {
  const hospital = site('yasamHospital');
  const { path } = roadById('cadde-20');
  const { offset, distance, s } = path.project(hospital.x, hospital.z);
  // The road starts at Forum Mersin and runs north
  expect(path.at(s + 20).z).toBeLessThan(path.at(s).z);
  expect(offset).toBeGreaterThan(0);
  expect(distance).toBeLessThan(50);
  const [x, z] = project(36.7896613, 34.5876649);
  expect(Math.hypot(hospital.x - x, hospital.z - z)).toBeLessThan(40);
  // The entrances face the street
  const front = resolvePlot({ ...hospital, plot: [-1, 24, 1, 26] });
  expect(path.project(front.x, front.z).distance).toBeLessThan(distance);
});

describe('shops', () => {
  const of = (display: string): CityShop[] => CITY_SHOPS.filter(({ spec }) => spec.display === display);

  it('include wedding halls north of GMK Bulvarı and east of Akbelen Bulvarı', () => {
    expect(of('wedding').length).toBeGreaterThanOrEqual(3);
    const [gmk, akbelen] = [roadById('gmk').path, roadById('s-17').path];
    for (const { x, z, spec } of of('wedding')) {
      expect(gmk.project(x, z).offset, spec.shopName).toBeLessThan(0);
      // Akbelen Bulvarı runs from the north-west to the south-east, so east of it is its left-hand side
      expect(akbelen.project(x, z).offset, spec.shopName).toBeLessThan(0);
    }
  });

  it('include furniture dealers in Pozcu, Mezitli and Toroslar', () => {
    const districts = of('furniture').map(districtOf);
    expect(districts).toHaveLength(6);
    for (const name of ['Pozcu', 'Mezitli', 'Toroslar']) expect(districts.filter((district) => district.includes(name)).length, name).toBe(2);
  });

  it('include lamp shops in all four districts of the city', () => {
    const districts = of('lighting').map(districtOf);
    expect(districts).toHaveLength(5);
    for (const name of ['Mezitli', 'Yenişehir', 'Toroslar', 'Akdeniz']) expect(districts.some((district) => district.includes(name)), name).toBe(true);
  });
});

describe('buses', () => {
  it('have a driver and passengers in traffic, and only seats when parked', async () => {
    const { buildBus } = await import('../../src/world/items/bus');
    const { BUS_DRIVER } = await import('../../src/world/items/busCabin');
    const corners = (bus: THREE.Group): number => {
      const cabin = bus.getObjectByName('bus-cabin');
      return cabin instanceof THREE.Mesh ? (cabin.geometry as THREE.BufferGeometry).attributes.position.count : 0;
    };
    const [parked, moving] = [buildBus(new THREE.Scene(), 0, 0), buildBus(new THREE.Scene(), 0, 0, 0, undefined, '10', 'KÜLTÜR PARK', '33 MRS 10', 'full')];
    expect(parked.getObjectByName(BUS_DRIVER)).toBeUndefined();
    expect(moving.getObjectByName(BUS_DRIVER)).toBeDefined();
    expect(corners(parked)).toBeGreaterThan(0);
    expect(corners(moving)).toBeGreaterThan(corners(parked) * 1.5);
  });

  it('that were parked have nobody at the wheel until the player drives them', async () => {
    const { buildDrivenVehicle } = await import('../../src/entities/drivenVehicle');
    const { CarEntity } = await import('../../src/entities/car');
    const { BUS_DRIVER } = await import('../../src/world/items/busCabin');
    const bus = buildDrivenVehicle({ plate: '33 A 1', vehicle: 'bus', isEmpty: true });
    const driver = bus.root.getObjectByName(BUS_DRIVER);
    expect(driver?.visible).toBe(false);
    const car = new CarEntity(new THREE.Scene());
    car.swap(bus, 0, 0, 0, 0);
    car.setDriverVisible(true);
    expect(driver?.visible).toBe(true);
    car.setDriverVisible(false);
    expect(driver?.visible).toBe(false);
  });
});
