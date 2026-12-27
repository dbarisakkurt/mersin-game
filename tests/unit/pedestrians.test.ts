/** The people out walking: pavements, traffic lights, and jumping out of the way. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { villages } from '../../src/data/city';
import type { PedestrianSystem, Speaker } from '../../src/entities/pedestrians';
import { landmarkPosition, signalColorForAxis, TRAFFIC_SIGNALS } from '../../src/world/layout';
import { onRoad, roadById } from '../../src/world/roadNetwork';
import { findRoute } from '../../src/systems/navigation';
import { seedRandom, stubCanvas } from './support';

interface Spot { x: number; z: number }

const DT = 1 / 20;
/** Someone too far away to be in anybody's way. */
const NOBODY = { x: 1e6, z: 1e6, inCar: false, speed: 0 };
const forum = landmarkPosition('forum');
const distance = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Joggers wait outside the world while the player is away from the sea. */
const present = (people: PedestrianSystem): Spot[] => people.positions.filter(({ x }) => Number.isFinite(x));

let System: typeof PedestrianSystem;
let people: PedestrianSystem;

beforeAll(async () => {
  stubCanvas();
  ({ PedestrianSystem: System } = await import('../../src/entities/pedestrians'));
});
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => {
  seedRandom(7);
  people = new System(new THREE.Scene(), forum);
});
afterEach(() => vi.restoreAllMocks());

describe('pedestrians', () => {
  it('start on the pavements around the player', () => {
    expect(people.count).toBe(people.positions.length);
    expect(present(people).length).toBeGreaterThan(people.count / 2);
    for (const person of present(people)) expect(distance(person, forum)).toBeLessThan(170);
  });

  it('come along when the player goes somewhere else, out of sight', () => {
    const marina = landmarkPosition('marina');
    expect(distance(marina, forum)).toBeGreaterThan(400);
    people.update(DT, 0, NOBODY, marina);
    expect(present(people).length).toBeGreaterThan(people.count / 2);
    for (const person of present(people)) {
      expect(distance(person, marina)).toBeLessThan(175);
      expect(distance(person, marina)).toBeGreaterThan(50);
    }
  });

  it('walk at the pace of people', () => {
    const before = present(people).map(({ x, z }) => ({ x, z }));
    const walkers = present(people);
    for (let i = 0; i < 20; i++) people.update(DT, i * DT, NOBODY, forum);
    const steps = walkers.map((person, i) => distance(person, before[i])).filter((step) => step < 20);
    expect(steps.length).toBeGreaterThan(walkers.length * 0.9);
    expect(steps.filter((step) => step > 0.5).length).toBeGreaterThan(walkers.length / 2);
    expect(Math.max(...steps)).toBeLessThan(5);
  });
});

it.each(['kizkalesi', 'camliyayla'])('do not crowd together where %s begins', (id) => {
  const roads = villages.villages.find((village) => village.id === id)?.roads.map(roadById) ?? [];
  const middle = roads[0].path.at(roads[0].path.length / 2);
  const route = findRoute(forum, middle)?.path;
  if (!route) return expect.fail('no way there');
  let most = 0;
  let inside = 0;
  // The last kilometre, at the speed of a car
  for (let s = Math.max(0, route.length - 1000), i = 0; s < route.length; s += 1, i++) {
    people.update(DT, i * DT, NOBODY, route.at(s));
    const here = present(people);
    for (const person of here) most = Math.max(most, here.filter((other) => distance(person, other) < 20).length);
    inside = here.length;
  }
  expect(most).toBeLessThan(16);
  expect(inside).toBeGreaterThan(15);
});

// At right angles, at a slant, and with a side street that ends at the lights
it.each(['inonu-menderes', 'inonu-sakarya', 'gmk-cadde-34', 'gmk-cadde-16', 'gmk-kuvayi-milliye'])('cross at the lights only while the traffic there has red: %s', (id) => {
  const signal = TRAFFIC_SIGNALS.find((candidate) => candidate.id === id);
  if (!signal) throw new Error(`No lights "${id}".`);
  const roads = [[signal.a, 'a'], [signal.b, 'b']] as const;
  const system = new System(new THREE.Scene(), signal);
  const walkers = system.positions;
  const last = new Map<string, boolean>();
  /** Those who set off on red may still be a step or two from the asphalt, or behind their friends, when it changes. */
  const wasRed = (time: number, axis: 'a' | 'b'): boolean => [0, 0.5, 1, 1.5, 2].some((ago) => signalColorForAxis(time - ago, axis, signal.offset) === 'red');
  let crossed = 0;
  for (let time = 0; time < 240; time += DT) {
    system.update(DT, time, NOBODY, signal);
    walkers.forEach((person, i) => {
      if (!Number.isFinite(person.x)) return;
      for (const [road, axis] of roads) {
        const on = distance(person, signal) < 45 && road.path.project(person.x, person.z).distance < road.width / 2;
        if (on && last.get(`${i}${axis}`) === false) {
          crossed++;
          expect(wasRed(time, axis), `person ${i} on ${road.id} after ${time.toFixed(1)} s`).toBe(true);
        }
        last.set(`${i}${axis}`, on);
      }
    });
  }
  expect(crossed).toBeGreaterThan(2);
});

it.each(['inonu-gmk', 'inonu-cadde-34'])('stay off the asphalt where a road runs into another: %s', (id) => {
  const signal = TRAFFIC_SIGNALS.find((candidate) => candidate.id === id);
  if (!signal) throw new Error(`No lights "${id}".`);
  const system = new System(new THREE.Scene(), signal);
  let near = 0;
  for (let time = 0; time < 120; time += DT) {
    system.update(DT, time, NOBODY, signal);
    for (const person of system.positions) {
      if (distance(person, signal) > 45) continue;
      near++;
      for (const { path, width } of [signal.a, signal.b]) expect(path.project(person.x, person.z).distance).toBeGreaterThan(width / 2);
    }
  }
  expect(near).toBeGreaterThan(100);
});

describe('someone in the way', () => {
  /** Takes someone on a pavement and lets a player or a car stand three metres beside them, on the asphalt. */
  function meet(inCar: boolean, speed: number, gap = 3): { moved: number; startled: Speaker[] } {
    const startled: Speaker[] = [];
    const candidates = present(people).flatMap((person) =>
      Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8)
        .map((angle) => ({ person, x: person.x + Math.sin(angle) * gap, z: person.z + Math.cos(angle) * gap }))
        .filter(({ x, z }) => onRoad(x, z) && !onRoad(person.x, person.z))
    );
    const [{ person, x, z }] = candidates;
    const obstacle = { x, z, inCar, speed };
    const before = distance(person, obstacle);
    for (let i = 0; i < 12; i++) people.update(DT, i * DT, obstacle, forum, forum, [], (speaker) => startled.push(speaker));
    return { moved: distance(person, obstacle) - before, startled };
  }

  it('makes people jump away from a fast car, and complain once', () => {
    const { moved, startled } = meet(true, 12);
    expect(moved).toBeGreaterThan(0.6);
    expect(startled.length).toBeGreaterThan(0);
    expect(new Set(startled.map(({ topic }) => topic))).toEqual(new Set(['nearMiss']));
    const near = startled.filter((speaker, i) => startled.some((other, k) => k < i && distance(speaker, other) < 1.5));
    expect(near).toEqual([]);
  });

  it('makes them step aside for a slow car or someone on foot, without a word', () => {
    expect(meet(true, 1).startled).toEqual([]);
    expect(meet(false, 0, 1.8).startled).toEqual([]);
  });
});

it('lets only those within earshot speak', () => {
  const [person] = present(people);
  const heard = people.speakers(person, 8);
  expect(heard.length).toBeGreaterThan(0);
  for (const speaker of heard.filter(({ topic }) => topic === 'greeting' || topic === 'chat')) expect(distance(speaker, person)).toBeLessThan(12);
  expect(people.speakers(NOBODY, 8)).toEqual([]);
});
