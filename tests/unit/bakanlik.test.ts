/** Bakanlık Caddesi in Mezitli, west of Limon Caddesi and parallel to it. */
import { describe, expect, it } from 'vitest';
import { findRoute } from '../../src/systems/navigation';
import { CITY_BLOCKS } from '../../src/world/cityBlocks';
import { project } from '../../src/world/geo';
import { EXITS } from '../../src/world/junctions';
import { plotToPath } from '../../src/world/plots';
import { roadById } from '../../src/world/roadNetwork';
import { englishStreetName } from '../../src/world/streetNames';

const bakanlik = roadById('bakanlik');
const [gmk, limon, barbaros] = ['gmk', 's-58', 's-60'].map(roadById);
const { length } = bakanlik.path;
const OSM_NODES = [
  [36.7451699, 34.5258436],
  [36.7425612, 34.527441],
  [36.7394342, 34.5296256],
  [36.7394495, 34.5298539],
  [36.7426534, 34.5275278],
  [36.7451859, 34.5259798],
] as const;

describe('Bakanlık Caddesi', () => {
  it('runs from GMK Bulvarı to Barbaros Hayrettin Paşa Caddesi', () => {
    expect([limon.label, barbaros.label]).toEqual(['Limon Cd.', 'Barbaros Hayrettin Paşa Cd.']);
    const [start, end] = [bakanlik.path.at(0), bakanlik.path.at(length)];
    expect(gmk.path.project(start.x, start.z).distance).toBeLessThan(1);
    expect(barbaros.path.project(end.x, end.z).distance).toBeLessThan(1);
    expect(englishStreetName(bakanlik.label)).toBe('Bakanlık Avenue');
  });

  it('lies where OpenStreetMap has it, on the west side of Limon Caddesi and parallel to it', () => {
    // Nodes of ways 211568113 and 211568115, the two carriageways
    for (const [lat, lon] of OSM_NODES) {
      const [x, z] = project(lat, lon);
      expect(bakanlik.path.project(x, z).distance).toBeLessThan(5);
    }
    for (let s = 20; s < length - 20; s += 10) {
      const here = bakanlik.path.at(s);
      const beside = limon.path.at(limon.path.project(here.x, here.z).s);
      expect(here.x).toBeLessThan(beside.x);
      const gap = Math.hypot(here.x - beside.x, here.z - beside.z);
      expect(gap).toBeGreaterThan(50);
      expect(gap).toBeLessThan(85);
      expect(Math.abs(here.dx * beside.dx + here.dz * beside.dz)).toBeGreaterThan(Math.cos((15 * Math.PI) / 180));
    }
  });

  it('can be driven into from both ends', () => {
    expect(EXITS.get(bakanlik)?.map(({ other }) => other)).toEqual([gmk, barbaros]);
    const middle = bakanlik.path.at(length / 2);
    for (const road of [gmk, limon, barbaros]) {
      const from = road.path.at(road.path.length * 0.6);
      expect(findRoute(from, middle), road.label).not.toBeNull();
      expect(findRoute(middle, from), road.label).not.toBeNull();
    }
  });

  it('has houses on both sides and none in its way', () => {
    const kerb = bakanlik.width / 2 + bakanlik.walk;
    const gaps = CITY_BLOCKS.map((house) => ({ house, gap: plotToPath(house, bakanlik.path) - kerb }));
    for (const { house, gap } of gaps) if (gap < 0) expect.fail(`house at ${house.x}, ${house.z} stands on the avenue`);
    const front = gaps.filter(({ gap }) => gap < 2).map(({ house }) => bakanlik.path.project(house.x, house.z).offset);
    for (const side of [1, -1]) expect(front.filter((offset) => offset * side > 0).length).toBeGreaterThanOrEqual(5);
  });
});
