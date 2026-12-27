/** 1314. Sokak, the roundabout by the harbour and the underpass of İnönü below GMK. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TrafficSystem } from '../../src/entities/traffic';
import { findRoute, heightAt, laneAt } from '../../src/systems/navigation';
import { keepCameraClear } from '../../src/systems/underpassCamera';
import { instructionText } from '../../src/ui/navPanel';
import { CITY_SHOPS } from '../../src/world/cityBlocks';
import { EXITS, routeOn, turnsAt } from '../../src/world/junctions';
import { LANDMARK_PLOTS, laneOffsets, signalReach, SITE_PLOTS, TRAFFIC_SIGNALS } from '../../src/world/layout';
import { OVERPASSES } from '../../src/world/overpass';
import { plotsOverlap, plotToPath, type Plot } from '../../src/world/plots';
import { MAIN_JUNCTIONS, onRoad, roadById, ROADS, ROUNDABOUTS } from '../../src/world/roadNetwork';
import { floorHeight, isBelowDeck, laneHeight, trenchHeight, UNDERPASSES } from '../../src/world/underpass';
import { seedRandom } from './support';

const sokak = roadById('1314-sokak');
const gmk = roadById('gmk');
const [ring] = ROUNDABOUTS;
const [underpass] = UNDERPASSES;
const DT = 1 / 30;

beforeAll(() => {
  // The vehicles draw their plates on a canvas; any call or property is fine here
  const context: unknown = new Proxy(() => undefined, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : context),
    apply: () => context,
    set: () => true,
  });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const plotOf = (id: string): Plot => {
  const plot = [...LANDMARK_PLOTS, ...SITE_PLOTS].find((candidate) => candidate.id === id);
  if (!plot) throw new Error(`no plot ${id}`);
  return plot;
};

/** Traffic around a point; `check` sees every car after every step. */
function watch(focus: { x: number; z: number }, seconds: number, check: (cars: TrafficSystem['positions'], boxes: Plot[], time: number) => void): void {
  // With this traffic, two cars at Abide once waited for each other for two minutes
  seedRandom(1085);
  const traffic = new TrafficSystem(new THREE.Scene(), focus);
  const player = { x: focus.x + 35, z: focus.z + 45, y: 0 };
  for (let time = 0; time < seconds; time += DT) {
    traffic.update(DT, time, player, player);
    const boxes = traffic.getColliders().map(({ minX, maxX, minZ, maxZ, rotY = 0 }): Plot => ({
      x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, width: maxX - minX, depth: maxZ - minZ, rotY,
    }));
    check(traffic.positions, boxes, time);
  }
}

describe('1314. Sokak', () => {
  it('continues 16. Cadde south to Sahil Yolu, east of the mosque and the museum', () => {
    const [start, end] = [sokak.path.at(0), sokak.path.at(sokak.path.length)];
    expect(roadById('cadde-16').path.project(start.x, start.z).distance).toBeLessThan(1);
    expect(roadById('menderes').path.project(end.x, end.z).distance).toBeLessThan(1);
    for (const id of ['mugdat', 'museum']) {
      const plot = plotOf(id);
      const beside = sokak.path.at(sokak.path.project(plot.x, plot.z).s);
      expect(beside.x, id).toBeGreaterThan(plot.x);
      expect(plotToPath(plot, sokak.path), id).toBeGreaterThan(sokak.width / 2 + sokak.walk);
    }
  });

  it('has traffic lights together with 16. Cadde', () => {
    const [cadde, side] = ['gmk-cadde-16', 'gmk-1314-sokak'].map((id) => TRAFFIC_SIGNALS.find((signal) => signal.id === id));
    if (!cadde || !side) return expect.fail('no lights');
    expect(side.offset).toBe(cadde.offset);
    expect(side.b).toBe(sokak);
    expect(Math.hypot(side.x - cadde.x, side.z - cadde.z)).toBeLessThan(2);
  });

  it('can be reached straight on from 16. Cadde', () => {
    const cadde = roadById('cadde-16');
    const atGmk = EXITS.get(cadde)?.find(({ s, other }) => other === gmk && Math.min(s, cadde.path.length - s) < 1);
    if (!atGmk) return expect.fail('no junction');
    const turns = turnsAt(routeOn(cadde, atGmk.s < 1 ? -1 : 1, 0), atGmk);
    expect(turns.map(({ side, route }) => `${side} ${route.road.id}`)).toContain('straight 1314-sokak');
  });

  it('has Ciğerci Baha and Türk Telekom on GMK Bulvarı, and Oktay Eczanesi further up 16. Cadde', () => {
    const corner = sokak.path.at(0);
    const shop = (name: string): Plot => {
      const found = CITY_SHOPS.find(({ spec }) => spec.shopName === name);
      if (!found) throw new Error(`no ${name}`);
      return found;
    };
    const ciger = shop('CİĞERCİ BAHA');
    expect(Math.hypot(ciger.x - corner.x, ciger.z - corner.z)).toBeLessThan(55);
    expect(gmk.path.project(ciger.x, ciger.z).offset).toBeGreaterThan(0);
    const telekom = plotOf('turkTelekom');
    expect(plotToPath(telekom, gmk.path)).toBeLessThan(gmk.width / 2 + gmk.walk + 3);
    expect(plotToPath(telekom, roadById('cadde-16').path)).toBeLessThan(14);
    expect(shop('OKTAY ECZANESİ').z).toBeLessThan(telekom.z - 15);
  });
});

describe('Abide Kavşağı', () => {
  it('joins İnönü Bulvarı and İstiklal Caddesi without traffic lights', () => {
    expect(ring.arms.map(({ road }) => road).sort()).toEqual(['inonu', 'inonu', 'istiklal']);
    expect(TRAFFIC_SIGNALS.some(({ x, z }) => Math.hypot(x - ring.x, z - ring.z) < ring.outer)).toBe(false);
    expect(onRoad(ring.x + ring.radius, ring.z)).toBe(true);
  });

  it('leads every way round anticlockwise on the carriageway', () => {
    for (const arm of ring.arms) {
      const road = roadById(arm.road);
      const exit = EXITS.get(road)?.find(({ roundabout }) => roundabout === ring);
      if (!exit) return expect.fail('no junction');
      const found = new Set<string>();
      for (let lane = 0; lane < road.lanes; lane++) {
        for (const { line, route } of turnsAt(routeOn(road, arm.dir === 1 ? -1 : 1, lane), exit)) {
          found.add(`${route.road.id} ${route.dir}`);
          if (!line) return expect.fail('no line');
          for (let s = 0; s <= line.length; s += 2) {
            const { x, z, dx, dz } = line.at(s);
            const away = Math.hypot(x - ring.x, z - ring.z);
            expect(away).toBeGreaterThan(ring.inner + 1);
            if (away < ring.outer - 3) expect((x - ring.x) * dz - (z - ring.z) * dx).toBeLessThan(0);
          }
        }
      }
      expect(found.size, arm.road).toBe(2);
    }
  });

  it('is driven round by the traffic, never through the island and hardly ever touching', () => {
    let round = 0;
    let touching = 0;
    let checks = 0;
    let longest = 0;
    const still = new Map<number, number>();
    watch(ring, 150, (cars, boxes) => cars.forEach((car, i) => {
      const away = Math.hypot(car.x - ring.x, car.z - ring.z);
      expect(away).toBeGreaterThan(ring.inner);
      still.set(i, car.speed < 0.3 && away < 90 && !car.hazard ? (still.get(i) ?? 0) + DT : 0);
      longest = Math.max(longest, still.get(i)!);
      if (away > ring.outer + 12) return;
      if (away < ring.outer) round++;
      checks++;
      if (boxes.some((box, k) => k !== i && plotsOverlap(boxes[i], box))) touching++;
    }));
    expect(round).toBeGreaterThan(500);
    expect(touching / checks).toBeLessThan(0.02);
    // Nobody waits for ever
    expect(longest).toBeLessThan(35);
  }, 20000);

  it('is announced with the exit to take', () => {
    const route = findRoute({ x: 985, z: -648 }, { x: 1120, z: -712 });
    const step = route?.steps.find(({ turn }) => turn === 'roundabout');
    if (!route || !step) return expect.fail('no roundabout on the way');
    expect(instructionText({ ...step, arrived: false })).toBe('At the roundabout, take the 2nd exit onto İsmet İnönü Boulevard');
    for (let s = 0; s < route.path.length; s += 2) {
      const { x, z } = route.path.at(s);
      expect(Math.hypot(x - ring.x, z - ring.z)).toBeGreaterThan(ring.inner);
    }
    expect(route.steps.filter(({ at }) => at > step.at - 5 && at < step.at + 200 && at < route.path.length - 1)).toHaveLength(1);
  });
});

describe('roundabouts with lights on GMK Bulvarı', () => {
  const lit = ROUNDABOUTS.filter(({ lights }) => lights);

  it('stand at Akbelen Bulvarı and Kuvayi Milliye Caddesi, with the stop lines outside the ring', () => {
    expect(lit.map(({ roads, arms }) => [...roads, arms.length])).toEqual([['gmk', 's-17', 3], ['gmk', 'kuvayi-milliye', 4]]);
    for (const { x, z, outer, roads } of lit) {
      const signal = TRAFFIC_SIGNALS.find((candidate) => Math.hypot(candidate.x - x, candidate.z - z) < 1);
      if (!signal) return expect.fail(`no lights at ${roads.join()}`);
      for (const road of [signal.a, signal.b]) expect(signalReach(signal, road)).toBeGreaterThan(outer + 5);
    }
  });

  it.each(lit.map((each) => [each.id, each] as const))('%s is driven round without crossing the island or getting stuck', (_, each) => {
    let round = 0;
    let touching = 0;
    let checks = 0;
    let longest = 0;
    const still = new Map<number, number>();
    watch(each, 200, (cars, boxes) => cars.forEach((car, i) => {
      const away = Math.hypot(car.x - each.x, car.z - each.z);
      expect(away).toBeGreaterThan(each.inner);
      still.set(i, car.speed < 0.3 && away < 90 && !car.hazard ? (still.get(i) ?? 0) + DT : 0);
      longest = Math.max(longest, still.get(i)!);
      if (away > each.outer + 12) return;
      if (away < each.outer) round++;
      checks++;
      if (boxes.some((box, k) => k !== i && plotsOverlap(boxes[i], box))) touching++;
    }));
    expect(round).toBeGreaterThan(500);
    expect(touching / checks).toBeLessThan(0.02);
    expect(longest).toBeLessThan(50);
  }, 30000);

  it('have a footbridge on GMK Bulvarı east of Çiftçiler Caddesi with the words of Atatürk', () => {
    const bridge = OVERPASSES.find(({ id }) => id === 'yurttaBaris');
    if (!bridge) return expect.fail('no footbridge');
    expect(bridge.text).toBe('Yurtta Barış, Dünyada Barış');
    expect(bridge.by).toBe('K. Atatürk');
    const corners = ROADS.filter(({ label }) => label === 'Çiftçiler Cd.')
      .flatMap(({ path }) => path.points.map(([x, z]) => gmk.path.project(x, z)))
      .filter(({ distance }) => distance < 2)
      .map(({ s }) => s);
    expect(corners.length).toBeGreaterThan(0);
    const east = gmk.path.project(bridge.x, bridge.z).s - Math.max(...corners);
    expect(east).toBeGreaterThan(20);
    expect(east).toBeLessThan(80);
  });
});

describe('Tulumba Kavşağı', () => {
  const along = (s: number, across = 0): [number, number] => [underpass.x + underpass.dx * s - underpass.dz * across, underpass.z + underpass.dz * s + underpass.dx * across];

  it('takes İnönü below GMK with room for a bus, and has no lights', () => {
    expect(floorHeight(underpass, 0)).toBeLessThan(-5);
    expect(floorHeight(underpass, underpass.reach)).toBeCloseTo(0);
    expect(TRAFFIC_SIGNALS.some(({ x, z }) => Math.hypot(x - underpass.x, z - underpass.z) < 60)).toBe(false);
    // No steeper than a real ramp in town
    for (let s = -underpass.reach; s < underpass.reach; s += 1) {
      expect(Math.abs(floorHeight(underpass, s + 1) - floorHeight(underpass, s))).toBeLessThan(0.12);
    }
    // İnönü runs straight there, and only 1641. Sokak comes out beside a ramp, for turns to the right (sokak1641.test.ts)
    for (let s = -underpass.reach; s <= underpass.reach; s += 5) expect(underpass.under.path.project(...along(s)).distance).toBeLessThan(0.3);
    for (const { s, other, separated } of EXITS.get(underpass.under) ?? []) if (!separated && other.id !== '1641-sokak') expect(Math.abs(s - underpass.sUnder)).toBeGreaterThan(underpass.reach);
  });

  it('keeps those on the bridge up and those below it down', () => {
    expect(isBelowDeck(underpass, ...along(0))).toBe(true);
    expect(trenchHeight(...along(0), 0)).toBe(0);
    expect(trenchHeight(...along(0), -5)).toBeCloseTo(-underpass.depth);
    expect(trenchHeight(...along(60), 0)).toBeLessThan(-1);
    expect(trenchHeight(...along(0, 11), 0)).toBe(0);
    const [inner, , outer] = laneOffsets(underpass.under);
    expect(laneHeight(underpass.under, underpass.sUnder, -inner)).toBeCloseTo(-underpass.depth);
    expect(laneHeight(underpass.under, underpass.sUnder, outer)).toBe(0);
  });

  it('keeps the camera inside the trench and below the bridge', () => {
    const [x, z] = along(0, 3);
    const [cx, cz] = along(-8, 14);
    const camera = { x: cx, y: 2, z: cz };
    keepCameraClear(camera, { x, y: -5.3, z }, 1.2);
    expect(camera.y).toBeLessThan(-1);
    expect(camera.y).toBeGreaterThan(-5);
    const across = (camera.z - underpass.z) * underpass.dx - (camera.x - underpass.x) * underpass.dz;
    expect(Math.abs(across)).toBeLessThan(underpass.halfWidth);
    const above = { x, y: 0.2, z };
    keepCameraClear(above, { x, y: 0, z }, 1.2);
    expect(above.y).toBe(1.2);
  });

  it('lowers the camera bit by bit on the way to the bridge', () => {
    for (const underpass of UNDERPASSES) {
      let last: number | undefined;
      for (let along = -underpass.reach + 1; along < 0; along += 0.1) {
        const camera = { x: underpass.x + underpass.dx * along, y: 3, z: underpass.z + underpass.dz * along };
        const ahead = { x: camera.x + underpass.dx * 6, y: -4, z: camera.z + underpass.dz * 6 };
        keepCameraClear(camera, ahead, 0.5);
        if (last !== undefined) expect(Math.abs(camera.y - last), `${along.toFixed(1)} m from the crossing`).toBeLessThan(0.04);
        last = camera.y;
      }
      expect(last).toBeLessThan(-1.3);
    }
  });

  it('lets traffic pass on both levels at the same time', () => {
    let below = 0;
    let above = 0;
    let touching = 0;
    let checks = 0;
    watch(underpass, 150, (cars, boxes) => cars.forEach((car, i) => {
      const dx = car.x - underpass.x;
      const dz = car.z - underpass.z;
      if (Math.hypot(dx, dz) > 110) return;
      if (car.y < -4) below++;
      if (car.road === 'gmk' && Math.hypot(dx, dz) < 20) {
        above++;
        expect(car.y).toBe(0);
      }
      if (car.road === 'inonu' && Math.abs(dx * underpass.dx + dz * underpass.dz) < 12 && !car.turning) expect(car.y).toBeLessThan(-4);
      checks++;
      if (boxes.some((box, k) => k !== i && Math.abs(cars[k].y - car.y) < 2.5 && plotsOverlap(boxes[i], box))) touching++;
    }));
    expect(below).toBeGreaterThan(100);
    expect(above).toBeGreaterThan(100);
    expect(touching / checks).toBeLessThan(0.02);
  }, 20000);

  it('sends routes straight on below the bridge, and up beside the trench to turn off', () => {
    const [from, to] = [along(-130), along(130)];
    const through = findRoute({ x: from[0], z: from[1] }, { x: to[0], z: to[1] });
    if (!through) return expect.fail('no route');
    const middle = through.path.project(underpass.x, underpass.z).s;
    expect(heightAt(through, middle)).toBeLessThan(-5);
    expect(laneAt(through, middle)).toBeCloseTo(laneOffsets(underpass.under)[0]);
    const off = findRoute({ x: from[0], z: from[1] }, { x: 60, z: -28 });
    if (!off) return expect.fail('no route');
    const before = off.path.project(...along(-40)).s;
    expect(heightAt(off, before)).toBe(0);
    expect(laneAt(off, before)).toBeCloseTo(laneOffsets(underpass.under)[2]);
  });

  it('keeps the other junctions of the main roads lit', () => {
    // The roads out of town only carry on from the end of another one
    const unlit = MAIN_JUNCTIONS.filter(({ a, b, x, z }) => !b.setting && a.width + b.width > 36 && !TRAFFIC_SIGNALS.some((signal) => Math.hypot(signal.x - x, signal.z - z) < 1));
    expect(unlit.length).toBeLessThan(6);
  });
});
