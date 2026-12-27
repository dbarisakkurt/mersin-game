/** Places that have to stand where people know them, the market in İstiklal Caddesi, and the roof of Metropol. */
import { describe, expect, it } from 'vitest';
import { buildings, population, props, sites } from '../../src/data/city';
import { resolveCircleCollisions } from '../../src/systems/collision';
import { CITY_SHOPS } from '../../src/world/cityBlocks';
import { project } from '../../src/world/geo';
import { landmarkPosition, resolvePlacement, SITE_PLOTS, WORLD_BOUNDS } from '../../src/world/layout';
import { plotCorners, plotToPath, toWorld } from '../../src/world/plots';
import { COAST, onRoad, roadById, ROADS } from '../../src/world/roadNetwork';
import { isRoofLevel, ROOF_ENTRANCE, ROOF_EXIT, ROOF_HEIGHT, roofBarriers, rooftopHeightAt, takeElevator } from '../../src/world/rooftop';
import { landmarks } from '../../src/data/city';

const plotOf = (id: string) => {
  const plot = SITE_PLOTS.find((site) => site.id === id);
  if (!plot) throw new Error(`no ${id}`);
  return plot;
};

describe('public buildings', () => {
  it('has the Hilton between Adnan Menderes Bulvarı and the sea, with the pier to its west', () => {
    const hotel = plotOf('hotel');
    const [x, z] = project(36.78286, 34.6132);
    expect(Math.hypot(hotel.x - x, hotel.z - z)).toBeLessThan(40);
    const menderes = roadById('menderes').path;
    for (const corner of plotCorners(hotel)) {
      expect(COAST.project(corner.x, corner.z).offset).toBeLessThan(-8);
      expect(menderes.project(corner.x, corner.z).offset).toBeGreaterThan(0);
    }
    const along = COAST.project(hotel.x, hotel.z).s;
    const piers = props.piers.map((pier) => COAST.project(pier.x, pier.z).s).filter((s) => Math.abs(s - along) < 120);
    expect(piers).toHaveLength(1);
    expect(piers[0]).toBeLessThan(along - hotel.width / 2 - 8);
  });

  it('has the otogar north of the cemetery, on Akbelen Bulvarı', () => {
    const terminal = plotOf('busTerminal');
    expect(terminal.z).toBeLessThan(plotOf('cemetery').z - 150);
    const boulevard = ROADS.find(({ label }) => label === 'Akbelen Bulvarı');
    if (!boulevard) return expect.fail('no Akbelen Bulvarı');
    expect(plotToPath(terminal, boulevard.path)).toBeLessThan(25);
  });

  it('has Tuval Evleri on Akbelen Bulvarı, just north of the cemetery', () => {
    const boulevard = ROADS.find(({ label }) => label === 'Akbelen Bulvarı');
    if (!boulevard) return expect.fail('no Akbelen Bulvarı');
    // Street View in front of the murals
    const [x, z] = project(36.8223879, 34.5963391);
    const homes = sites.filter(({ type }) => type === 'tuvalHomes');
    expect(homes.flatMap(({ murals }) => murals ?? []).sort()).toEqual(['almond', 'calla', 'frida', 'girl', 'pearl', 'sea']);
    for (const { id } of homes) {
      const plot = plotOf(id);
      expect(Math.hypot(plot.x - x, plot.z - z), id).toBeLessThan(60);
      expect(plot.z, id).toBeLessThan(plotOf('cemetery').z);
      expect(plotToPath(plot, boulevard.path), id).toBeLessThan(boulevard.width / 2 + boulevard.walk + 3);
      // The murals face the avenue
      const front = toWorld(plot, 0, plot.depth / 2);
      expect(boulevard.path.project(front.x, front.z).distance, id).toBeLessThan(boulevard.path.project(plot.x, plot.z).distance);
    }
  });

  it('has the fair centre at GMK Bulvarı and 34. Cadde, where OpenStreetMap has it', () => {
    const fair = plotOf('fairCentre');
    const [x, z] = project(36.7664, 34.5537);
    expect(Math.hypot(fair.x - x, fair.z - z)).toBeLessThan(45);
    const [gmk, cadde] = [roadById('gmk'), roadById('cadde-34')];
    expect(gmk.path.project(fair.x, fair.z).offset).toBeLessThan(0);
    expect(plotToPath(fair, gmk.path)).toBeLessThan(gmk.width / 2 + 16);
    expect(plotToPath(fair, cadde.path)).toBeLessThan(cadde.width / 2 + 22);
  });

  it('has the gymnastics hall south of 13. Cadde and east of 34. Cadde, where OpenStreetMap has it', () => {
    const hall = plotOf('gymnasticsHall');
    const [x, z] = project(36.78409, 34.55087);
    // A little further south, because 13. Cadde has its real width
    expect(Math.hypot(hall.x - x, hall.z - z)).toBeLessThan(27);
    const street = ROADS.find(({ label, path }) => label === '13. Cadde' && path.project(x, z).distance < 60);
    if (!street) return expect.fail('no 13. Cadde');
    expect(plotToPath(hall, street.path)).toBeLessThan(street.width / 2 + street.walk + 3);
    // Both streets are drawn so that the hall is on their right: 13. Cadde eastwards, 34. Cadde northwards
    expect(street.path.project(hall.x, hall.z).offset).toBeGreaterThan(0);
    expect(roadById('cadde-34').path.project(hall.x, hall.z).offset).toBeGreaterThan(0);
    // The end wall with the coloured fins faces 13. Cadde
    const fins = toWorld(hall, hall.width / 2, 0);
    expect(street.path.project(fins.x, fins.z).distance).toBeLessThan(street.width / 2 + street.walk + 5);
  });

  it('gives Türk Telekom and the house of Ciğerci Baha six or seven floors', () => {
    const floors = [sites.find(({ id }) => id === 'turkTelekom')?.floors, buildings.shops.find(({ shopName }) => shopName === 'CİĞERCİ BAHA')?.floors];
    for (const count of floors) expect([6, 7]).toContain(count);
  });
});

describe('İstiklal Caddesi', () => {
  const street = roadById('istiklal').path;
  const mosque = landmarkPosition('uluCami');

  it('has bakeries, sweet shops, clothes shops and dönerci north of Ulu Cami', () => {
    const shops = CITY_SHOPS.filter(({ spec }) => spec.near?.road === 'istiklal');
    for (const kind of ['bread', 'candy', 'clothes', 'doner']) expect(shops.filter(({ spec }) => spec.display === kind).length, kind).toBeGreaterThan(1);
    for (const shop of shops) {
      expect(shop.z, shop.spec.shopName).toBeLessThan(mosque.z);
      expect(Math.hypot(shop.x - mosque.x, shop.z - mosque.z), shop.spec.shopName).toBeLessThan(170);
    }
  });

  it('is full of stalls and customers, all off the asphalt', () => {
    const on = [...props.simitCarts, ...props.pamukSekeriCarts, ...props.foodStands, ...population.hangouts].filter((item) => item.on === 'istiklal');
    expect(on.length).toBeGreaterThan(20);
    for (const item of on) {
      const { x, z } = resolvePlacement(item);
      expect(onRoad(x, z, 0.5), `${x}, ${z}`).toBe(false);
      expect(street.project(x, z).distance).toBeLessThan(11);
    }
  });
});

describe('the roof of Metropol', () => {
  it('is reached from the street, and left again, without going straight back', () => {
    expect(onRoad(ROOF_ENTRANCE.x, ROOF_ENTRANCE.z, 1)).toBe(false);
    const top = takeElevator(ROOF_ENTRANCE);
    if (!top) return expect.fail('the entrance leads nowhere');
    expect(top.y).toBe(ROOF_HEIGHT);
    expect(rooftopHeightAt(top.x, top.z, top.y)).toBe(ROOF_HEIGHT);
    expect(takeElevator(top)).toBeNull();
    const street = takeElevator(ROOF_EXIT);
    if (!street) return expect.fail('the exit leads nowhere');
    expect(street.y).toBe(0);
    expect(onRoad(street.x, street.z, 0.5)).toBe(false);
    expect(takeElevator(street)).toBeNull();
    // Below the icon on the roof there is no way in
    expect(takeElevator({ ...ROOF_EXIT, y: 0 })).toBeNull();
  });

  it('only counts for those who are up there', () => {
    const { x, z } = landmarkPosition('metropol');
    expect(rooftopHeightAt(x, z, 0)).toBeNull();
    expect(isRoofLevel(5)).toBe(false);
  });

  it('is fenced all the way round, so that nobody falls off', () => {
    const { width, depth } = landmarks.metropol;
    const barriers = roofBarriers(width, depth);
    for (let turn = 0; turn < 72; turn++) {
      const angle = (turn / 72) * Math.PI * 2;
      let [x, z] = [0, 0];
      // Sprinting into the wall for five seconds
      for (let frame = 0; frame < 300; frame++) {
        ({ x, z } = resolveCircleCollisions(x + Math.cos(angle) * 0.14, z + Math.sin(angle) * 0.14, 0.42, barriers, WORLD_BOUNDS));
      }
      expect(Math.abs(x), `${turn}`).toBeLessThan(width / 2);
      expect(Math.abs(z), `${turn}`).toBeLessThan(depth / 2);
      const at = toWorld(landmarkPosition('metropol'), x, z);
      expect(rooftopHeightAt(at.x, at.z, ROOF_HEIGHT)).toBe(ROOF_HEIGHT);
    }
  });
});
