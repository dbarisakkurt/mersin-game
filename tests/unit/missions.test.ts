/** The missions: their data, and what counts as done. */
import { describe, expect, it } from 'vitest';
import { missions as data } from '../../src/data/city';
import { findRoute } from '../../src/systems/navigation';
import { isSideMission, Missions, RING_RADIUS, type MissionEvent } from '../../src/systems/missions';
import { LANDMARK_INFOS, LANDMARK_MARKERS } from '../../src/world/landmarkInfo';
import { SITE_PLOTS } from '../../src/world/layout';
import { CITY_BLOCKS, CITY_SHOPS } from '../../src/world/cityBlocks';
import { plotContains } from '../../src/world/plots';
import { isSea, nearestRoad, onRoad, RIVER } from '../../src/world/roadNetwork';

const [forum, gar] = data.races;
const [delivery] = data.deliveries;
const FAR = { x: 0, z: 900 };
const types = (events: MissionEvent[]): string[] => events.map(({ type }) => type);
const create = (): Missions => new Missions(data, LANDMARK_INFOS);
const at = (spot: { x: number; z: number }, more = {}) => ({ dt: 1, radius: 1, driving: true, speed: 20, x: spot.x, z: spot.z, ...more });

describe('mission data', () => {
  it('has five boxes far apart, beside a street and not in a building, the river or the sea', () => {
    expect(data.boxes).toHaveLength(5);
    data.boxes.forEach((box, i) => {
      const { x, z } = box;
      expect(onRoad(x, z, 1), `box ${i}`).toBe(false);
      expect(isSea(x, z), `box ${i}`).toBe(false);
      expect(RIVER.project(x, z).distance, `box ${i}`).toBeGreaterThan(20);
      const road = nearestRoad(x, z);
      const inside = SITE_PLOTS.find((plot) => plotContains(plot, x, z));
      // Only the estate is a site one can drive into
      if (inside) expect(inside.id).toBe('industrialEstate');
      else expect(road ? road.distance - road.road.width / 2 : Infinity, `box ${i}`).toBeLessThan(10);
      expect(CITY_BLOCKS.some((block) => plotContains(block, x, z, 2)), `box ${i}`).toBe(false);
      for (const other of data.boxes.slice(i + 1)) expect(Math.hypot(other.x - x, other.z - z)).toBeGreaterThan(1000);
    });
  });

  it('races from Forum Mersin to İçel Anatolian High School, from the railway station to the marina, and from the bus terminal to the town hall', () => {
    const place = (name: string): { x: number; z: number } => LANDMARK_MARKERS.find((marker) => marker.name === name)!;
    expect(data.races.map(({ from, to }) => [from.name, to.name])).toEqual([
      ['Forum Mersin', 'İçel Anatolian High School'], ['Mersin Railway Station', 'Mersin Marina'], ['Mersin Bus Terminal', 'Mersin Town Hall'],
    ]);
    for (const { from, to, seconds } of data.races) {
      for (const point of [from, to]) {
        expect(onRoad(point.x, point.z), point.name).toBe(true);
        const { x, z } = place(point.name);
        expect(Math.hypot(point.x - x, point.z - z), point.name).toBeLessThan(130);
      }
      const route = findRoute(from, to);
      if (!route) return expect.fail('no route');
      // Quick, but well below what the car can do
      const speed = route.path.length / seconds;
      expect(speed, from.name).toBeGreaterThan(11);
      expect(speed, from.name).toBeLessThan(18);
    }
  });
});

describe('deliveries', () => {
  it('bring tantuni from three shops that sell it to a street in front of the customer, in good time', () => {
    expect(data.deliveries).toHaveLength(3);
    const ids = [...data.races, ...data.deliveries].map(({ id }) => id);
    expect(new Set(ids).size).toBe(6);
    for (const { from, to, seconds, cargo } of data.deliveries) {
      expect(cargo).toBe('tantuni');
      const shop = CITY_SHOPS.find(({ spec }) => spec.shopName.toLocaleLowerCase('tr') === from.nameTr.toLocaleLowerCase('tr'));
      if (!shop) return expect.fail(`no shop ${from.name}`);
      expect(shop.spec.sells).toContain('tantuni');
      expect(Math.hypot(shop.x - from.x, shop.z - from.z), from.name).toBeLessThan(30);
      for (const point of [from, to]) expect(onRoad(point.x, point.z), point.name).toBe(true);
      const place = LANDMARK_MARKERS.find(({ name }) => name.endsWith(to.name));
      if (place) expect(Math.hypot(place.x - to.x, place.z - to.z), to.name).toBeLessThan(60);
      else expect(nearestRoad(to.x, to.z)?.road.label).toBe(to.nameTr);
      const route = findRoute(from, to);
      if (!route) return expect.fail('no route');
      const speed = route.path.length / seconds;
      expect(speed, from.name).toBeGreaterThan(11);
      expect(speed, from.name).toBeLessThan(18);
    }
    // No ring lies in another
    const rings = [...data.races, ...data.deliveries].map(({ from }) => from);
    rings.forEach((a, i) => rings.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(RING_RADIUS * 2)));
  });

  it('can be won, lost and kept, but are no part of the five missions', () => {
    const missions = create();
    expect(types(missions.update(at(delivery.from, { speed: 0 })))).toEqual(['raceStarted']);
    expect(missions.update(at(FAR, { dt: delivery.seconds + 1 }))).toEqual([{ type: 'raceFailed', race: delivery, reason: 'time' }]);
    missions.update(at(delivery.from, { speed: 0 }));
    expect(types(missions.update(at(delivery.to)))).toEqual(['raceWon']);
    const later = create();
    later.restore(missions.progress);
    expect(later.status.find(({ id }) => id === delivery.id)?.done).toBe(true);
  });
});

describe('missions', () => {
  it('counts each box once, on foot and by car', () => {
    const missions = create();
    const [first, second] = data.boxes;
    expect(missions.update(at(first, { driving: false, speed: 0, radius: 0.4 }))).toEqual([{ type: 'box', index: 0, found: 1, of: 5 }]);
    expect(missions.update(at(first))).toEqual([]);
    expect(types(missions.update(at(second)))).toEqual(['box']);
  });

  it('starts a race only for a car that stops in the ring', () => {
    const missions = create();
    expect(missions.update(at(forum.from))).toEqual([]);
    expect(missions.update(at(forum.from, { driving: false, speed: 0 }))).toEqual([]);
    expect(missions.update(at({ x: forum.from.x + RING_RADIUS + 1, z: forum.from.z }, { speed: 0 }))).toEqual([]);
    expect(types(missions.update(at(forum.from, { speed: 0 })))).toEqual(['raceStarted']);
    expect(missions.pins).toEqual([{ kind: 'finish', ...forum.to }]);
  });

  it('is won in time, and lost when the time is up or the player starts again', () => {
    const missions = create();
    missions.update(at(forum.from, { speed: 0 }));
    expect(missions.update(at(FAR, { dt: forum.seconds - 1 }))).toEqual([]);
    expect(missions.update(at(FAR, { dt: 1.1 }))).toEqual([{ type: 'raceFailed', race: forum, reason: 'time' }]);
    missions.update(at(forum.from, { speed: 0 }));
    expect(missions.stopRace()).toEqual([{ type: 'raceFailed', race: forum, reason: 'reset' }]);
    expect(missions.stopRace()).toEqual([]);
    missions.update(at(forum.from, { speed: 0 }));
    missions.update(at(FAR, { dt: 100 }));
    expect(missions.update(at(forum.to))).toEqual([
      { type: 'raceWon', race: forum, seconds: 101 }, { type: 'missionDone', mission: forum.id, done: 1, of: 5 },
    ]);
    // A race that is won does not start again
    expect(missions.update(at(forum.from, { speed: 0 }))).toEqual([]);
  });

  it('stands still while the game is paused', () => {
    const missions = create();
    missions.update(at(gar.from, { speed: 0 }));
    expect(missions.update(at(data.boxes[0], { dt: 0 }))).toEqual([]);
    expect(missions.running?.left).toBe(gar.seconds);
  });

  it('leads to the closest open goal of a mission', () => {
    const missions = create();
    const { id, x, z } = LANDMARK_INFOS[2];
    expect(missions.nextGoal('landmarks', x, z)).toMatchObject({ x, z });
    missions.visitLandmark(id);
    expect(missions.nextGoal('landmarks', x, z)).not.toMatchObject({ x, z });
    expect(missions.nextGoal(gar.id, 0, 0)).toMatchObject({ x: gar.from.x, z: gar.from.z });
    missions.update(at(gar.from, { speed: 0 }));
    expect(missions.nextGoal(gar.id, 0, 0)).toMatchObject(gar.to);
  });

  it('never gives away where the boxes are', () => {
    const missions = create();
    expect(missions.nextGoal('boxes', 0, 0)).toBeNull();
    expect(missions.pins).toEqual([...data.races.map(({ from }) => ({ kind: 'start', ...from })), ...data.deliveries.map(({ from }) => ({ kind: 'delivery', ...from }))]);
  });

  it('completes the game with the last of the five, whatever becomes of the deliveries', () => {
    const missions = create();
    const events: MissionEvent[] = [];
    for (const { id } of LANDMARK_INFOS) events.push(...missions.visitLandmark(id));
    expect(missions.visitLandmark(LANDMARK_INFOS[0].id)).toEqual([]);
    for (const race of data.races) events.push(...missions.update(at(race.from, { speed: 0 })), ...missions.update(at(race.to)));
    for (const box of data.boxes) events.push(...missions.update(at(box)));
    expect(types(events).filter((type) => type === 'missionDone')).toHaveLength(5);
    expect(events.at(-1)).toEqual({ type: 'gameDone', seconds: 3 * 2 + 5 });
    expect(missions.status.filter((status) => !isSideMission(status)).every(({ done }) => done)).toBe(true);
    expect(missions.pins).toHaveLength(data.deliveries.length);
    expect(missions.update(at(delivery.from, { speed: 0 })).map(({ type }) => type)).toEqual(['raceStarted']);
    expect(missions.nextGoal('boxes', 0, 0)).toBeNull();
    expect(missions.nextGoal('landmarks', 0, 0)).toBeNull();
  });
});
