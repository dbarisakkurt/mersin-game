/** 1641. Sokak behind Türk Telekom, with its shops and Müfide İlhan Parkı on the north side. */
import { describe, expect, it } from 'vitest';
import { heightAt, findRoute, laneAt } from '../../src/systems/navigation';
import { CITY_SHOPS, houseOf, type CityShop } from '../../src/world/cityBlocks';
import { EXITS, routeOn, turnsAt } from '../../src/world/junctions';
import { laneOffsets, SITE_PLOTS } from '../../src/world/layout';
import { plotToPath } from '../../src/world/plots';
import { roadById } from '../../src/world/roadNetwork';

const sokak = roadById('1641-sokak');
const [cadde, inonu, gmk] = ['cadde-16', 'inonu', 'gmk'].map(roadById);
const { length } = sokak.path;
const plotOf = (id: string): (typeof SITE_PLOTS)[number] => {
  const plot = SITE_PLOTS.find((candidate) => candidate.id === id);
  if (!plot) throw new Error(`no plot ${id}`);
  return plot;
};

const shopOf = (name: string): CityShop => {
  const shop = CITY_SHOPS.find(({ spec }) => spec.shopName === name);
  if (!shop) throw new Error(`no ${name}`);
  return shop;
};

describe('1641. Sokak', () => {
  it('runs parallel to GMK Bulvarı from 16. Cadde to İnönü Bulvarı', () => {
    const [start, end] = [sokak.path.at(0), sokak.path.at(length)];
    expect(cadde.path.project(start.x, start.z).distance).toBeLessThan(1);
    expect(inonu.path.project(end.x, end.z).distance).toBeLessThan(1);
    for (let s = 5; s < length; s += 10) {
      const here = sokak.path.at(s);
      const beside = gmk.path.at(gmk.path.project(here.x, here.z).s);
      expect(Math.abs(here.dx * beside.dx + here.dz * beside.dz)).toBeGreaterThan(Math.cos((8 * Math.PI) / 180));
    }
  });

  it('passes right behind Türk Telekom', () => {
    const telekom = plotOf('turkTelekom');
    const gap = plotToPath(telekom, sokak.path) - sokak.width / 2 - sokak.walk;
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(4);
    expect(sokak.path.project(telekom.x, telekom.z).offset).toBeGreaterThan(0);
  });

  it('has Suphi Döner at the corner, then the shops, Müfide İlhan Parkı and one more house on its north side', () => {
    const shops = ['SUPHİ DÖNER', 'TUTKU KAFE', 'RÜSTEM SPOR SALONU', 'SERHAT EMLAK', '1641 MARKET'].map(shopOf);
    const row = [...shops, plotOf('mufideIlhanPark'), shopOf('ELİF BUTİK')];
    const spots = row.map((plot) => sokak.path.project(plot.x, plot.z));
    row.forEach((plot, i) => {
      expect(spots[i].offset).toBeLessThan(0);
      expect(plotToPath(plot, sokak.path) - sokak.width / 2 - sokak.walk).toBeLessThan(3);
      if (i > 0) expect(spots[i].s).toBeGreaterThan(spots[i - 1].s);
    });
  });

  it('has Tutku Kafe and Rüstem Spor Salonu side by side in one house of five floors', () => {
    const [cafe, gym] = [shopOf('TUTKU KAFE'), shopOf('RÜSTEM SPOR SALONU')];
    expect(gym.width).toBe(cafe.width);
    expect(Math.hypot(gym.x - cafe.x, gym.z - cafe.z)).toBeCloseTo(cafe.width);
    expect(houseOf(cafe)?.width).toBe(cafe.width * 2);
    expect(houseOf(gym)).toBeNull();
    expect([cafe, gym, shopOf('SERHAT EMLAK')].map(({ spec }) => spec.floors)).toEqual([5, 5, 5]);
  });

  it('has Oktay Eczanesi on 16. Cadde, one house north of Suphi Döner', () => {
    const [doner, pharmacy] = [shopOf('SUPHİ DÖNER'), shopOf('OKTAY ECZANESİ')].map(({ x, z }) => cadde.path.project(x, z));
    expect(Math.sign(pharmacy.offset)).toBe(Math.sign(doner.offset));
    expect(pharmacy.s - doner.s).toBeGreaterThan(14);
    expect(pharmacy.s - doner.s).toBeLessThan(22);
  });

  it('meets İnönü Bulvarı beside the ramp of the underpass, where one can only turn right', () => {
    const out = EXITS.get(sokak)?.find(({ other }) => other === inonu);
    const into = EXITS.get(inonu)?.find(({ other }) => other === sokak);
    if (!out || !into) return expect.fail('no junction');
    const outer = inonu.lanes - 1;
    expect(turnsAt(routeOn(sokak, 1, 0), out).map(({ side, route }) => [side, route.dir, route.lane])).toEqual([['right', 1, outer]]);
    expect(turnsAt(routeOn(inonu, 1, outer), into).map(({ side }) => side)).toEqual(['right']);
    for (const lane of [0, outer]) expect(turnsAt(routeOn(inonu, -1, lane), into)).toEqual([]);
  });

  it('is not part of routes that would have to cross the ramp', () => {
    const joint = inonu.path.project(sokak.path.at(length).x, sokak.path.at(length).z).s;
    const [middle, west, east] = [sokak.path.at(length / 2), inonu.path.at(joint - 100), inonu.path.at(joint + 50)];
    const west1641 = findRoute(middle, west);
    const in1641 = findRoute(west, middle);
    const fromEast = findRoute(east, middle);
    if (!west1641 || !in1641 || !fromEast) return expect.fail('no route');
    // Towards the north-west and coming from the bridge one drives round the block: at the joint İnönü is only used eastwards
    for (const route of [west1641, fromEast]) {
      expect(route.path.length).toBeGreaterThan(250);
      route.legs.forEach(({ road, start, end }, i) => {
        const neighbours = [route.legs[i - 1]?.road, route.legs[i + 1]?.road];
        if (road !== inonu || !neighbours.includes(sokak)) return;
        const [from, to] = [start + 1, end - 1].map((at) => route.path.at(at)).map(({ x, z }) => inonu.path.project(x, z).s);
        expect(to).toBeGreaterThan(from);
      });
    }
    // Coming from the north-west one stays up beside the ramp and turns right
    expect(in1641.legs.map(({ road }) => road)).toEqual([inonu, sokak]);
    const before = in1641.legs[0].end - 5;
    expect(heightAt(in1641, before)).toBe(0);
    expect(laneAt(in1641, before)).toBeCloseTo(laneOffsets(inonu)[inonu.lanes - 1]);
  });
});
