/** The street without cars between Türk Telekom and the apartment house east of it, with Mersin Büfe at its GMK end. */
import { describe, expect, it } from 'vitest';
import { sites } from '../../src/data/city';
import { CITY_SHOPS } from '../../src/world/cityBlocks';
import { SITE_PLOTS } from '../../src/world/layout';
import { toLocal, toWorld, type Plot } from '../../src/world/plots';
import { roadById } from '../../src/world/roadNetwork';

const plotOf = (id: string): Plot => {
  const plot = SITE_PLOTS.find((candidate) => candidate.id === id);
  if (!plot) throw new Error(`no plot ${id}`);
  return plot;
};
const street = sites.find(({ id }) => id === 'telekomYayaYolu')!;
const at = { x: street.x, z: street.z, rotY: (street.rotDeg * Math.PI) / 180 };
const telekom = plotOf('turkTelekom');
const house = plotOf('telekomApartment');
const kiosk = plotOf('kiosk2');

describe('the pedestrian street beside Türk Telekom', () => {
  it('leads from the pavement of 1641. Sokak to that of GMK Bulvarı', () => {
    const end = -street.plot[1] + 0.95;
    for (const [id, z] of [['1641-sokak', -end], ['gmk', end]] as const) {
      const road = roadById(id);
      const { x, z: worldZ } = toWorld(at, 0, z);
      expect(Math.abs(road.path.project(x, worldZ).distance - road.width / 2 - road.walk), id).toBeLessThan(0.6);
    }
  });

  it('has Türk Telekom right to the west and the apartment house right to the east', () => {
    const [west, east] = [telekom, house].map((plot) => toLocal(at, plot.x, plot.z).x);
    expect(west + telekom.width / 2 - street.plot[0]).toBeCloseTo(0, 0);
    expect(east - house.width / 2 - street.plot[2]).toBeGreaterThan(0);
    expect(east - house.width / 2 - street.plot[2]).toBeLessThan(1);
    expect(telekom.x).toBeLessThan(house.x);
  });

  it('has Mersin Büfe at the GMK end, facing the boulevard, with room to walk past', () => {
    const local = toLocal(at, kiosk.x, kiosk.z);
    expect(local.z).toBeGreaterThan(6);
    const gmk = roadById('gmk').path;
    const closest = gmk.at(gmk.project(kiosk.x, kiosk.z).s);
    expect(toLocal(kiosk, closest.x, closest.z).z).toBeGreaterThan(0);
    expect(local.x - kiosk.width / 2 - street.plot[0]).toBeGreaterThan(4);
  });

  it('left Söke Market on GMK Bulvarı, just east of the apartment house', () => {
    const distances = CITY_SHOPS.filter(({ spec }) => spec.shopName === 'SÖKE MARKET').map(({ x, z }) => Math.hypot(x - house.x, z - house.z));
    expect(Math.min(...distances)).toBeLessThan(30);
  });
});
