/** Routes through the streets and the English names used for them. */
import { describe, expect, it } from 'vitest';
import { views } from '../../src/data/city';
import { findRoute, Navigator, streetDestination } from '../../src/systems/navigation';
import { formatDistance } from '../../src/systems/units';
import { instructionText } from '../../src/ui/navPanel';
import { LANDMARK_MARKERS } from '../../src/world/landmarkInfo';
import { nearestRoad, onRoad, ROADS } from '../../src/world/roadNetwork';
import { englishStreetName } from '../../src/world/streetNames';

const spawn = views.startPoints[0].car;

describe('street names', () => {
  it('are English', () => {
    expect(englishStreetName('34. Cadde')).toBe('34th Avenue');
    expect(englishStreetName('3213 Sk.')).toBe('3213th Street');
    expect(englishStreetName('2132. Sk.')).toBe('2132nd Street');
    expect(englishStreetName('Silifke Caddesi')).toBe('Silifke Avenue');
    for (const { label } of ROADS) {
      expect(englishStreetName(label)).toMatch(/(Avenue|Boulevard|Street|Road|Campus|Wholesalers)$/);
      expect(englishStreetName(label)).not.toMatch(/Cadde|Cd\.|Bulvar|Sk\.|Sokağı|Şehit/);
    }
  });
});

describe('routes', () => {
  it.each(LANDMARK_MARKERS)('lead along the streets to $name', (landmark) => {
    const route = findRoute(spawn, landmark)!;
    const { path, steps } = route;
    for (const s of path.stations(0, path.length, 10)) {
      const { x, z } = path.at(s);
      expect(onRoad(x, z), `${x}, ${z}`).toBe(true);
    }
    const goal = nearestRoad(landmark.x, landmark.z, ROADS)!;
    const end = path.at(path.length);
    expect(Math.hypot(end.x - landmark.x, end.z - landmark.z)).toBeCloseTo(goal.distance, 0);
    expect(steps.at(-1)!.turn).toBe('arrive');
    steps.slice(1).forEach(({ at }, i) => expect(at).toBeGreaterThanOrEqual(steps[i].at));
  });

  it('tell left from right', () => {
    let checked = 0;
    for (const landmark of LANDMARK_MARKERS) {
      const { path, steps } = findRoute(spawn, landmark)!;
      for (const { at, turn } of steps) {
        if (turn !== 'left' && turn !== 'right') continue;
        const before = path.at(at - 8);
        const after = path.at(at + 8);
        const right = -before.dz * (after.x - before.x) + before.dx * (after.z - before.z);
        expect(Math.sign(right)).toBe(turn === 'right' ? 1 : -1);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(5);
  });
});

describe('Navigator', () => {
  it('counts down along the route, arrives, and then stops', () => {
    const navigator = new Navigator();
    expect(navigator.update(0.1, spawn.x, spawn.z, 0)).toBeNull();
    const harbor = LANDMARK_MARKERS.find(({ id }) => id === 'harbor')!;
    navigator.setDestination(harbor);
    const { route, remaining } = navigator.update(0.1, spawn.x, spawn.z, 0)!;
    const half = route.path.at(route.path.length / 2);
    const later = navigator.update(0.1, half.x, half.z, Math.atan2(half.dx, half.dz))!;
    expect(later.route).toBe(route);
    expect(later.remaining).toBeLessThan(remaining * 0.6);
    const back = navigator.update(0.1, half.x, half.z, Math.atan2(-half.dx, -half.dz))!;
    if (later.turnIn > 30) expect(instructionText(back)).toBe('Turn around');
    const end = route.path.at(route.path.length);
    expect(navigator.update(0.1, end.x, end.z, 0)!.arrived).toBe(true);
    expect(navigator.update(10, end.x, end.z, 0)).toBeNull();
  });

  it('makes a new route when the player leaves the old one', () => {
    const navigator = new Navigator();
    navigator.setDestination(LANDMARK_MARKERS.find(({ id }) => id === 'harbor')!);
    const { route } = navigator.update(0.1, spawn.x, spawn.z, 0)!;
    const soli = LANDMARK_MARKERS.find(({ id }) => id === 'soli')!;
    const next = navigator.update(2, soli.x, soli.z, 0)!;
    expect(next.route).not.toBe(route);
    expect(next.remaining).toBeGreaterThan(route.path.length);
  });

  it('puts clicked spots on a street', () => {
    const spot = streetDestination(-600, -300)!;
    expect(nearestRoad(spot.x, spot.z, ROADS)!.clearance).toBeLessThan(0);
  });
});

it('formats distances', () => {
  expect([formatDistance(4, 'metric'), formatDistance(123, 'metric'), formatDistance(996, 'metric'), formatDistance(2345, 'metric')]).toEqual(['0 m', '120 m', '1.0 km', '2.3 km']);
});
