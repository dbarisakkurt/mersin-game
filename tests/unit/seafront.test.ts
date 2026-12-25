/** The mouth of Müftü Deresi, what stands around it, and where a car would fall into the water. */
import { describe, expect, it } from 'vitest';
import phrases from '../../src/data/city/phrases.json';
import { sites } from '../../src/data/city';
import { CITY_SHOPS } from '../../src/world/cityBlocks';
import { landmarkPosition, SITE_PLOTS } from '../../src/world/layout';
import { isOpenWater } from '../../src/world/openWater';
import { plotCorners, plotToPath } from '../../src/world/plots';
import { bankAt, RIVER_GAP } from '../../src/world/riverMouth';
import { COAST, RIVER, RIVER_WIDTH, roadById, ROADS } from '../../src/world/roadNetwork';

/** Where OpenStreetMap has them, in metres of the game. */
const OSM = { lighthouse: { x: 512.7, z: 15.7 }, noax: { x: 339.4, z: -233.6 } } as const;

const plotOf = (id: string) => {
  const plot = SITE_PLOTS.find((site) => site.id === id);
  if (!plot) throw new Error(`no ${id}`);
  return plot;
};
/** Metres east of the river, negative to its west. */
const eastOfRiver = ({ x, z }: { x: number; z: number }): number => -RIVER.project(x, z).offset;

describe('the river mouth', () => {
  it('reaches the shore, on both banks', () => {
    for (const side of [1, -1] as const) {
      const { x, z } = bankAt(side, 0);
      expect(Math.abs(COAST.project(x, z).offset)).toBeLessThan(0.1);
      expect(RIVER.project(x, z).distance).toBeCloseTo(RIVER_WIDTH / 2, 0);
    }
    expect(RIVER_GAP[1] - RIVER_GAP[0]).toBeGreaterThan(RIVER_WIDTH);
    expect(RIVER_GAP[1] - RIVER_GAP[0]).toBeLessThan(RIVER_WIDTH * 3);
  });

  it('is water, and so is the sea, but no road is', () => {
    const middle = bankAt(1, 20).river;
    const river = RIVER.at(middle);
    expect(isOpenWater(river.x, river.z)).toBe(true);
    for (let s = 100; s < COAST.length; s += 250) {
      const [sea, land] = [COAST.beside(s, 90), COAST.beside(s, -2)];
      if (COAST.project(sea.x, sea.z).offset > 80) expect(isOpenWater(sea.x, sea.z), `sea at ${s}`).toBe(true);
      if (RIVER.project(land.x, land.z).distance > RIVER_WIDTH) expect(isOpenWater(land.x, land.z), `shore at ${s}`).toBe(false);
    }
    for (const { id, path } of ROADS) {
      for (let s = 0; s < path.length; s += 10) {
        const { x, z } = path.at(s);
        if (isOpenWater(x, z)) expect.fail(`${id} is under water at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    }
  });
});

describe('places by the river', () => {
  it('has the lighthouse on the corniche, west of the river', () => {
    const plot = plotOf('lighthouse');
    expect(Math.hypot(plot.x - OSM.lighthouse.x, plot.z - OSM.lighthouse.z)).toBeLessThan(25);
    expect(eastOfRiver(plot)).toBeLessThan(-RIVER_WIDTH / 2);
    expect(eastOfRiver(plot)).toBeGreaterThan(-80);
    const inland = -COAST.project(plot.x, plot.z).offset;
    expect(inland).toBeGreaterThan(5);
    expect(inland).toBeLessThan(38);
  });

  it('has İsmet İnönü Park just north of the boulevard and west of the river', () => {
    const plot = plotOf('ismetInonuPark');
    const boulevard = roadById('inonu');
    for (const corner of plotCorners(plot)) {
      expect(eastOfRiver(corner)).toBeLessThan(-RIVER_WIDTH / 2);
    }
    expect(plot.z).toBeLessThan(boulevard.path.at(boulevard.path.project(plot.x, plot.z).s).z);
    expect(plotToPath(plot, boulevard.path)).toBeLessThan(35);
  });

  it('has Noax Hotel at the crossing of GMK Bulvarı and the river, on the south-east corner', () => {
    const plot = plotOf('noaxHotel');
    // Roads keep their real width at a third of the distances, which pushes it off its exact spot
    expect(Math.hypot(plot.x - OSM.noax.x, plot.z - OSM.noax.z)).toBeLessThan(40);
    const gmk = roadById('gmk');
    expect(eastOfRiver(plot)).toBeGreaterThan(RIVER_WIDTH / 2);
    expect(plotToPath(plot, gmk.path)).toBeLessThan(gmk.width / 2 + gmk.walk + 6);
    expect(plotToPath(plot, RIVER)).toBeLessThan(40);
    expect(plot.z).toBeGreaterThan(gmk.path.at(gmk.path.project(plot.x, plot.z).s).z);
  });

  it('has a park named after Ahmet Necdet Sezer', () => {
    expect(JSON.stringify(sites)).toContain('AHMET NECDET SEZER PARK');
  });
});

describe('the cafés by the marina', () => {
  it('are west of it, with their tables outside', () => {
    const cafes = CITY_SHOPS.filter(({ spec }) => spec.terrace && spec.near?.road === 'menderes');
    expect(cafes.length).toBeGreaterThanOrEqual(4);
    for (const { x, spec } of cafes) expect(x, spec.shopName).toBeLessThan(landmarkPosition('marina').x);
  });
});

describe('what people say', () => {
  it('greets with merhaba', () => {
    const text = JSON.stringify(phrases).toLocaleLowerCase('tr');
    expect(text).toContain('merhaba');
    expect(text).not.toMatch(/sel[aâ]m[uü]n|aleyk/);
  });
});
