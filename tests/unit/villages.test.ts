import { describe, expect, it } from 'vitest';
import { landmarks, props, villages } from '../../src/data/city';
import { BOAT_FROM_BEACH, BOAT_FROM_ISLET, isletHeightAt, isletReach, ISLET, takeBoat } from '../../src/world/castleBoat';
import { HILLS, hillHeightAt } from '../../src/world/hills';
import { landmarkPosition, resolvePlacement, SITE_PLOTS } from '../../src/world/layout';
import { plotCorners, plotDistance } from '../../src/world/plots';
import { COAST, isSea, onRoad, roadById, ROADS } from '../../src/world/roadNetwork';
import { englishStreetName } from '../../src/world/streetNames';
import { HILL_TREES, VILLAGE_HOUSES } from '../../src/world/villages';
import { zoneLabelAt } from '../../src/world/zones';

const housesOf = (id: string) => VILLAGE_HOUSES.filter((house) => house.village === id);

describe('Kızkalesi and Çamlıyayla', () => {
  it('lie west along the coast and north in the mountains, at the end of a short drive', () => {
    const [coastRoad, mountainRoad] = [roadById('silifke-yolu').path, roadById('camliyayla-yolu').path];
    expect(coastRoad.at(coastRoad.length).x).toBeLessThan(coastRoad.at(0).x - 700);
    expect(mountainRoad.at(mountainRoad.length).z).toBeLessThan(mountainRoad.at(0).z - 700);
    for (const { length } of [coastRoad, mountainRoad]) {
      expect(length).toBeGreaterThan(800);
      expect(length).toBeLessThan(1100);
    }
  });

  it('have houses and shops that stand free of the roads, the water and each other', () => {
    expect(housesOf('kizkalesi').length).toBeGreaterThan(60);
    expect(housesOf('camliyayla').length).toBeGreaterThan(60);
    for (const { named } of villages.villages) for (const { name } of named) expect(VILLAGE_HOUSES.some((house) => house.named?.name === name), name).toBe(true);
    VILLAGE_HOUSES.forEach((house, i) => {
      for (const { x, z } of plotCorners(house)) {
        expect(onRoad(x, z), `${x}, ${z}`).toBe(false);
        expect(isSea(x, z), `${x}, ${z}`).toBe(false);
        // Neither below the hillside nor above it on stilts
        expect(house.y).toBeGreaterThanOrEqual(hillHeightAt(x, z) - 0.001);
        expect(house.y - hillHeightAt(x, z)).toBeLessThan(5);
      }
      for (const other of VILLAGE_HOUSES.slice(i + 1)) {
        if (Math.hypot(other.x - house.x, other.z - house.z) > 45) continue;
        for (const { x, z } of plotCorners(other)) expect(plotDistance(house, x, z)).toBeGreaterThan(0.5);
      }
    });
  });

  it('have hotels and snack bars at the beach, and a town hall with a saying of Atatürk by the mosque', () => {
    expect(housesOf('kizkalesi').filter(({ named }) => named?.kind === 'hotel').length).toBeGreaterThanOrEqual(8);
    const spots = villages.beach.bars.map(({ x, z }) => COAST.project(x, z).s).sort((a, b) => a - b);
    expect(spots.length).toBeGreaterThanOrEqual(5);
    spots.slice(1).forEach((s, i) => expect(s - spots[i]).toBeGreaterThan(15));
    const plotOf = (id: string) => SITE_PLOTS.find((plot) => plot.id === id)!;
    const [hall, square] = [plotOf('camliyaylaTownHall'), plotOf('camliyaylaSquare')];
    expect(Math.hypot(hall.x - square.x, hall.z - square.z)).toBeLessThan(60);
    for (const { x, z } of [...plotCorners(hall), hall]) expect(hillHeightAt(x, z)).toBeLessThan(0.2);
    const [sign] = villages.villages.find(({ id }) => id === 'camliyayla')?.quoteSigns ?? [];
    expect(sign.lines.join(' ')).toBe('Köylü milletin efendisidir.');
    expect(plotDistance(square, sign.x, sign.z)).toBe(0);
  });

  it('have markets with sea beds in Kızkalesi', () => {
    const markets = housesOf('kizkalesi').filter(({ named }) => named?.goods === 'beachMarket');
    expect(markets.length).toBe(3);
    for (const { named } of markets) expect(named?.sub).toContain('DENİZ YATAĞI');
  });

  it('have street sellers, a restaurant to grill at and garden trees in Çamlıyayla', () => {
    const stands = props.foodStands.filter(({ on }) => on === 'tarsus-caddesi');
    for (const type of ['sikma', 'melon']) expect(stands.filter((stand) => stand.type === type).length, type).toBeGreaterThanOrEqual(2);
    for (const stand of stands) {
      const { x, z } = resolvePlacement(stand);
      expect(hillHeightAt(x, z)).toBe(0);
      for (const house of VILLAGE_HOUSES) expect(plotDistance(house, x, z)).toBeGreaterThan(3);
      for (const tree of HILL_TREES) expect(Math.hypot(tree.x - x, tree.z - z)).toBeGreaterThan(3);
    }
    const [restaurant] = housesOf('camliyayla').filter(({ named }) => named?.kind === 'restaurant');
    expect(restaurant.named?.name).toBe('KENDİN PİŞİR KENDİN YE');
    expect(restaurant.y).toBeLessThan(0.2);
    const near = HILL_TREES.filter(({ x, z }) => housesOf('camliyayla').some((house) => Math.hypot(house.x - x, house.z - z) < 30));
    expect(near.length).toBeGreaterThan(250);
  });

  it('are named on the screen and on the map', () => {
    expect(zoneLabelAt(-3400, 2180)).toContain('Kızkalesi');
    expect(zoneLabelAt(-300, -2950)).toContain('Çamlıyayla');
    expect(englishStreetName('Plaj Yolu')).toBe('Beach Road');
  });
});

describe('hills', () => {
  it('leave every road and the rest of the city level', () => {
    for (const { path } of ROADS) for (const s of path.stations(0, path.length, 12)) expect(hillHeightAt(path.at(s).x, path.at(s).z)).toBe(0);
    expect(hillHeightAt(0, 0)).toBe(0);
  });

  it('rise around the village, with the castle rock above everything near it', () => {
    const top = hillHeightAt(landmarks.namrun.x, landmarks.namrun.z);
    expect(top).toBeGreaterThan(45);
    for (const { x, z } of housesOf('camliyayla')) expect(top - hillHeightAt(x, z)).toBeGreaterThan(30);
  });

  it('have no steps between two squares of the grid', () => {
    for (const { data } of HILLS) {
      for (let x = data.minX + 25; x < data.maxX - 25; x += 70) {
        const z = (data.minZ + data.maxZ) / 2;
        const line = data.minX + Math.round((x - data.minX) / 10) * 10;
        expect(Math.abs(hillHeightAt(line - 0.001, z) - hillHeightAt(line + 0.001, z))).toBeLessThan(0.05);
      }
    }
  });

  it('carry trees that stand on the ground and off the roads', () => {
    expect(HILL_TREES.length).toBeGreaterThan(800);
    for (const { x, y, z } of HILL_TREES) {
      expect(y).toBe(hillHeightAt(x, z));
      expect(onRoad(x, z, 2)).toBe(false);
    }
  });
});

describe('boat to the castle in the sea', () => {
  it('leaves from the beach and lands inside the shore of the islet', () => {
    const castle = landmarkPosition('kizkalesi');
    expect(isSea(castle.x, castle.z)).toBe(true);
    expect(COAST.project(castle.x, castle.z).distance).toBeGreaterThan(120);
    expect(isSea(BOAT_FROM_BEACH.x, BOAT_FROM_BEACH.z)).toBe(false);
    expect(isletReach(BOAT_FROM_ISLET.x, BOAT_FROM_ISLET.z)).toBeLessThan(ISLET.shore);
    expect(isletHeightAt(castle.x, castle.z)).toBe(ISLET.height);
    expect(isletHeightAt(BOAT_FROM_BEACH.x, BOAT_FROM_BEACH.z)).toBeNull();
  });

  it('goes both ways and does not take anyone straight back', () => {
    const there = takeBoat(BOAT_FROM_BEACH)!;
    expect(isletReach(there.x, there.z)).toBeLessThan(1);
    expect(takeBoat(there)).toBeNull();
    const back = takeBoat(BOAT_FROM_ISLET)!;
    expect(isSea(back.x, back.z)).toBe(false);
    expect(takeBoat(back)).toBeNull();
    expect(takeBoat({ x: 0, y: 0, z: 0 })).toBeNull();
  });
});
