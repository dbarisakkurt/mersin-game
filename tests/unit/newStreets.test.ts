/** 13. Cadde, 17. Cadde and 1647. Sokak, between İsmet İnönü Bulvarı and the streets west of it. */
import { describe, expect, it } from 'vitest';
import { junctions } from '../../src/data/city';
import { bikeLaneBars } from '../../src/world/bikeLanes';
import { findRoute } from '../../src/systems/navigation';
import { roadById } from '../../src/world/roadNetwork';

/** Metres from an end of the street to the middle of another road. */
const endGaps = (id: string, other: string): number[] => {
  const { path } = roadById(id);
  return [0, path.length].map((s) => {
    const { x, z } = path.at(s);
    return roadById(other).path.project(x, z).distance;
  });
};

describe('1647. Sokak', () => {
  const sokak = roadById('1647-sokak');

  it('runs north of 1641. Sokak and parallel to it', () => {
    expect(sokak.label).toBe('1647. Sk.');
    const { path } = roadById('1641-sokak');
    const gaps = [0.2, 0.35, 0.5, 0.65, 0.8].map((part) => {
      const { x, z } = sokak.path.at(part * sokak.path.length);
      const hit = path.project(x, z);
      expect(z).toBeLessThan(path.at(hit.s).z);
      return hit.distance;
    });
    expect(Math.min(...gaps)).toBeGreaterThan(30);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(8);
  });

  it('connects 16. Cadde with İsmet İnönü Bulvarı', () => {
    expect(Math.min(...endGaps('1647-sokak', 'cadde-16'))).toBeLessThan(roadById('cadde-16').width / 2 + 1);
    expect(Math.min(...endGaps('1647-sokak', 'inonu'))).toBeLessThan(roadById('inonu').width / 2 + 1);
  });
});

describe.each(['cadde-13', 'cadde-17'])('%s', (id) => {
  const road = roadById(id);

  it('runs from İsmet İnönü Bulvarı to 34. Cadde', () => {
    expect(road.label).toBe(`${id.slice(-2)}. Cadde`);
    for (const other of ['inonu', 'cadde-34']) expect(Math.min(...endGaps(id, other)), other).toBeLessThan(roadById(other).width / 2 + 1);
    const [from, to] = [0.05, 0.95].map((part) => road.path.at(part * road.path.length));
    const route = findRoute(from, to);
    expect(route?.path.length ?? Infinity).toBeLessThan(road.path.length * 1.1);
  });

  it('has a bicycle path on both sides that zebra crossings interrupt', () => {
    expect(junctions.bikeLanes.filter((lane) => lane.road === id)).toMatchObject([{ side: 'both', crossings: true }]);
    for (let s = 0; s < road.path.length; s += 20) expect(bikeLaneBars(road, s)).toBe(false);
  });
});
