/** The people, sounds and traffic manners that make the city look inhabited. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { phrases, population, props } from '../../src/data/city';
import { BYSTANDER_SPOTS, Bystanders } from '../../src/entities/people/bystanders';
import { PITCH_SPEAKER } from '../../src/entities/people/pitchPlayers';
import { wrapLine } from '../../src/systems/speech';
import { hear, loudness, panOf } from '../../src/systems/soundMap';
import { marketStalls } from '../../src/world/marketStalls';
import { plotContains, plotsOverlap, toLocal, type Plot } from '../../src/world/plots';
import { resolvePlacement, SITE_PLOTS } from '../../src/world/layout';
import { COAST, onRoad, roadById, ROADS } from '../../src/world/roadNetwork';
import { pavementParking } from '../../src/world/streetParking';
import { VENDORS } from '../../src/world/vendors';

describe('people with something to do', () => {
  it('stand or sit at a real spot, off the asphalt', () => {
    expect(BYSTANDER_SPOTS.length).toBeGreaterThan(100);
    for (const { x, y, z, yaw } of BYSTANDER_SPOTS) expect([x, y, z, yaw].every(Number.isFinite)).toBe(true);
    expect(BYSTANDER_SPOTS.filter(({ x, z }) => onRoad(x, z))).toEqual([]);
  });

  it('cover every activity along the seafront and in the tea gardens', () => {
    const activities = new Set(BYSTANDER_SPOTS.map(({ activity }) => activity));
    expect([...activities]).toEqual(expect.arrayContaining(['sit', 'tea', 'tavla', 'fishing', 'photo', 'pose', 'chat', 'jump']));
  });

  it('come in different ages and clothes', () => {
    const looks = new Set(BYSTANDER_SPOTS.map(({ look }) => JSON.stringify(look)));
    expect(looks.size).toBeGreaterThan(BYSTANDER_SPOTS.length / 2);
  });

  it('buy and sell at every Pazar Yeri, beside the stalls and not inside them', () => {
    const markets = SITE_PLOTS.filter(({ id }) => id.startsWith('streetMarket'));
    expect(markets).toHaveLength(3);
    for (const market of markets) {
      const people = BYSTANDER_SPOTS.filter(({ x, z }) => plotContains(market, x, z));
      expect(people.length, market.id).toBeGreaterThan(8);
      expect(new Set(people.map(({ topic }) => topic)), market.id).toEqual(new Set(['marketSeller', 'marketCustomer', 'chat', undefined]));
      for (const person of people) {
        const { x, z } = toLocal(market, person.x, person.z);
        for (const stall of marketStalls(market.width - 2, market.depth - 2)) {
          expect(Math.abs(x - stall.x) < 2.6 && Math.abs(z - stall.z) < 1.4, `${market.id} at ${x}, ${z}`).toBe(false);
        }
      }
    }
  });

  it('are only drawn near the camera', () => {
    const [spot] = BYSTANDER_SPOTS;
    const bystanders = new Bystanders();
    const near = bystanders.near(spot, 0);
    expect(near.some(({ x, z }) => x === spot.x && z === spot.z)).toBe(true);
    expect(near.length).toBeLessThan(BYSTANDER_SPOTS.length);
    for (const { x, z } of near) expect(Math.hypot(x - spot.x, z - spot.z)).toBeLessThan(140);
  });
});

describe('speech', () => {
  it('has something to say for everyone who speaks', () => {
    const topics = [...VENDORS, ...BYSTANDER_SPOTS].flatMap(({ topic }) => (topic ? [topic] : []));
    for (const topic of new Set(topics)) expect(phrases[topic].length, topic).toBeGreaterThan(1);
    // A bubble holds up to three short lines in each language
    for (const { tr, en } of Object.values(phrases).flat()) {
      for (const line of [tr, en].flatMap(wrapLine)) {
        expect(line.trim().length, tr).toBeGreaterThan(0);
        expect(line.length, line).toBeLessThan(45);
      }
      for (const text of [tr, en]) {
        expect(wrapLine(text).length, text).toBeLessThanOrEqual(3);
        expect(wrapLine(text).join(' ')).toBe(text);
      }
    }
  });

  it('lets a student on the pitch dream of a game set in Mersin', () => {
    expect(PITCH_SPEAKER?.topic).toBe('football');
    expect(phrases.football[0].tr).toContain('Mersin');
    expect(wrapLine(phrases.football[0].en)).toHaveLength(3);
  });
});

describe('food stands', () => {
  it('sell every local dish, on the pavement', () => {
    expect(new Set(props.foodStands.map(({ type }) => type)).size).toBeGreaterThan(2);
    for (const stand of props.foodStands) {
      const { x, z } = resolvePlacement(stand);
      expect(onRoad(x, z, 0.5), `${stand.type} at ${x}, ${z}`).toBe(false);
    }
  });
});

describe('cars on the pavement', () => {
  it('leave the street passable and keep apart', () => {
    const spots = pavementParking();
    expect(spots.length).toBeGreaterThan(10);
    const plots = spots.map(({ x, z, rotY }): Plot => ({ x, z, rotY, width: 2.2, depth: 4.8 }));
    plots.forEach((a, i) => {
      for (const b of plots.slice(i + 1)) if (Math.hypot(a.x - b.x, a.z - b.z) < 8) expect(plotsOverlap(a, b)).toBe(false);
    });
    for (const { x, z } of spots) {
      const road = ROADS.reduce((best, candidate) => (candidate.path.project(x, z).distance < best.path.project(x, z).distance ? candidate : best));
      expect(road.main).toBe(false);
      // At least half of the car stands beside the asphalt
      expect(road.path.project(x, z).distance).toBeGreaterThan(road.width / 2);
    }
  });
});

describe('sound map', () => {
  it('fades with the distance', () => {
    expect(loudness(0, 100)).toBe(1);
    expect(loudness(30, 100)).toBeGreaterThan(loudness(60, 100));
    expect(loudness(100, 100)).toBe(0);
    expect(loudness(500, 100)).toBe(0);
  });

  it('puts the waves at the shore and the chatter in the tea gardens', () => {
    const shore = COAST.at(COAST.length / 2);
    expect(hear('waves', shore).level).toBeGreaterThan(0.9);
    expect(hear('waves', { x: shore.x, z: shore.z - 400 }).level).toBe(0);
    expect(hear('chatter', resolvePlacement(props.teaGardens[0])).level).toBeGreaterThan(0.9);
  });

  it('hears what is east on the right when looking north, and on the left when looking south', () => {
    const [here, east] = [{ x: 0, z: 0 }, { x: 50, z: 0 }];
    expect(panOf(here, east, 0)).toBeGreaterThan(0.5);
    expect(panOf(here, east, Math.PI)).toBeLessThan(-0.5);
    expect(panOf(here, here, 0)).toBe(0);
  });
});

describe('drivers', () => {
  const FOCUS = { x: -330, z: 100 };
  const DT = 1 / 30;
  let TrafficSystem: typeof import('../../src/entities/traffic').TrafficSystem;
  beforeAll(async () => {
    // Number plates are drawn on a canvas; any call or property is fine here.
    const context: unknown = new Proxy(() => undefined, {
      get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : context),
      apply: () => context,
      set: () => true,
    });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });
    ({ TrafficSystem } = await import('../../src/entities/traffic'));
  });
  afterAll(() => vi.unstubAllGlobals());
  afterEach(() => vi.restoreAllMocks());

  const seedRandom = (): void => {
    let seed = 11;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    });
  };

  it('turn at junctions, change lanes, use side streets, and serve the city', () => {
    seedRandom();
    const traffic = new TrafficSystem(new THREE.Scene(), FOCUS);
    let [turns, lanes, onSideStreets, offRoad, samples, emptying, sirens] = [0, 0, 0, 0, 0, 0, 0];
    let before = traffic.positions;
    for (let t = 0; t < 90; t += DT) {
      traffic.update(DT, t, FOCUS, FOCUS);
      const now = traffic.positions;
      now.forEach((car, i) => {
        samples++;
        if (car.turning && !before[i].turning) turns++;
        if (car.road === before[i].road && car.lane !== before[i].lane) lanes++;
        if (!roadById(car.road).main) onSideStreets++;
        if (!onRoad(car.x, car.z, -0.6)) offRoad++;
        if (car.siren) sirens++;
      });
      if (traffic.workers(t).length > 0) emptying++;
      before = now;
    }
    expect(turns).toBeGreaterThan(20);
    expect(lanes).toBeGreaterThan(10);
    expect(onSideStreets / samples).toBeGreaterThan(0.05);
    expect(offRoad / samples).toBeLessThan(0.001);
    expect(emptying).toBeGreaterThan(0);
    expect(sirens).toBeGreaterThan(0);
    expect(population.traffic.filter(({ vehicle }) => vehicle === 'garbageTruck' || vehicle === 'ambulance')).not.toHaveLength(0);
  }, 20_000);

  it('brake for someone standing in the road', () => {
    seedRandom();
    const traffic = new TrafficSystem(new THREE.Scene(), FOCUS);
    let t = 0;
    const run = (seconds: number, people: Array<{ x: number; z: number }>): void => {
      for (const end = t + seconds; t < end; t += DT) traffic.update(DT, t, FOCUS, FOCUS, { people });
    };
    run(5, []);
    // Only people around the player are looked at
    const near = (car: { x: number; z: number }): boolean => Math.hypot(car.x - FOCUS.x, car.z - FOCUS.z) < 150;
    const index = traffic.positions.findIndex((car) => near(car) && car.speed > 7 && !car.siren && !car.turning && roadById(car.road).main);
    expect(index).toBeGreaterThanOrEqual(0);
    const car = traffic.positions[index];
    const person = { x: car.x + Math.sin(car.yaw) * 20, z: car.z + Math.cos(car.yaw) * 20 };
    let closest = Infinity;
    for (let i = 0; i < 8; i++) {
      run(0.5, [person]);
      const { x, z } = traffic.positions[index];
      closest = Math.min(closest, Math.hypot(x - person.x, z - person.z));
    }
    expect(closest).toBeGreaterThan(2);
  });
});
