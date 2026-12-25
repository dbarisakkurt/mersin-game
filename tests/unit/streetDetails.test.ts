/** The footbridge on GMK Bulvarı, the bicycle lane at Ulu Cami, and the signs along the roads. */
import { describe, expect, it } from 'vitest';
import { props } from '../../src/data/city';
import { BIKE_LANES, hasBikeLane } from '../../src/world/bikeLanes';
import { CITY_BLOCKS } from '../../src/world/cityBlocks';
import { laneOffsets, landmarkPosition, resolvePlacement } from '../../src/world/layout';
import { DECK_HALF_WIDTH, DECK_HEIGHT, FLIGHT, OVERPASSES, overpassHeight } from '../../src/world/overpass';
import { toWorld } from '../../src/world/plots';
import { onRoad, roadById, ROADS } from '../../src/world/roadNetwork';
import { englishStreetName, signStreetName } from '../../src/world/streetNames';
import { UNDERPASSES } from '../../src/world/underpass';

describe('footbridge on GMK Bulvarı', () => {
  const [bridge] = OVERPASSES;
  const gmk = roadById('gmk').path;
  const heightAt = (x: number, z: number, y: number): number | null => {
    const at = toWorld(bridge, x, z);
    return overpassHeight(at.x, at.z, y);
  };

  it('stands between Muğdat Camii and Tulumba Kavşağı', () => {
    const mosque = landmarkPosition('mugdat');
    const { s } = gmk.project(bridge.x, bridge.z);
    expect(s).toBeGreaterThan(gmk.project(mosque.x, mosque.z).s);
    expect(s).toBeLessThan(UNDERPASSES[0].sOver);
    expect(bridge.text).toBe('Egemenlik ulusundur');
  });

  it('is level for the traffic below and can be climbed on both sides', () => {
    expect(heightAt(0, 5, 0)).toBeNull();
    expect(heightAt(0, 5, DECK_HEIGHT)).toBe(DECK_HEIGHT);
    for (const side of [1, -1]) {
      let y = 0;
      for (let down = FLIGHT; down >= -0.5; down -= 0.1) {
        const next = heightAt(side * (DECK_HALF_WIDTH + down), side * (bridge.inner + 1), y);
        if (next === null) return expect.fail(`no step ${down} m from the top`);
        expect(Math.abs(next - y)).toBeLessThan(0.2);
        y = next;
      }
      expect(y).toBe(DECK_HEIGHT);
    }
  });

  it('has its stairs on the pavement', () => {
    for (const side of [1, -1]) {
      for (const x of [0, side * (DECK_HALF_WIDTH + FLIGHT)]) {
        for (const z of [bridge.inner, bridge.outer]) {
          const at = toWorld(bridge, x, side * z);
          expect(onRoad(at.x, at.z)).toBe(false);
          expect(gmk.project(at.x, at.z).distance).toBeLessThan(roadById('gmk').width / 2 + roadById('gmk').walk);
        }
      }
    }
  });
});

describe('bicycle lane on Silifke Caddesi', () => {
  const [lane] = BIKE_LANES;

  it('covers only the part near Ulu Cami', () => {
    const { path } = lane.road;
    const mosque = landmarkPosition('uluCami');
    expect(lane.road.label).toBe('Silifke Caddesi');
    expect(lane.to - lane.from).toBeGreaterThan(80);
    expect(lane.to - lane.from).toBeLessThan(path.length / 4);
    const { s } = path.project(mosque.x, mosque.z);
    expect(hasBikeLane(lane.road, s, 1)).toBe(true);
    expect(hasBikeLane(lane.road, s, -1)).toBe(false);
  });

  it('is part of the road, beside the cars and clear of junctions', () => {
    const { road, side, offset, width, from, to } = lane;
    expect(Math.abs(offset) + width / 2).toBeLessThan(road.width / 2);
    expect(Math.abs(offset) - width / 2 - laneOffsets(road)[0]).toBeGreaterThan(1);
    for (let s = from; s <= to; s += 3) {
      const { x, z } = road.path.beside(s, offset + side);
      expect(onRoad(x, z, 0, road), `at ${s}`).toBe(false);
    }
  });
});

describe('distance signs', () => {
  const signFor = (road: string, name: string) => props.destinationSigns.find(({ on, destinations }) => on === road && destinations.some((it) => it.name === name));

  it.each([['havalimani', 'TARSUS', 1], ['havalimani', 'ADANA', 1], ['gmk', 'ADANA', 1], ['s-17', 'ÇAMLIYAYLA', -1]])(
    'on %s to %s stand on the right and face the drivers', (id, name, travel) => {
      const sign = signFor(id, name);
      if (!sign) return expect.fail('no sign');
      const { x, z, rotY } = resolvePlacement(sign);
      const { path } = roadById(id);
      const { s, offset } = path.project(x, z);
      const { dx, dz } = path.beside(s, 0);
      expect(offset * travel).toBeGreaterThan(0);
      expect((Math.sin(rotY) * dx + Math.cos(rotY) * dz) * travel).toBeLessThan(-0.95);
    }
  );

  it('show Tarsus and Adana to those driving east on the airport road', () => {
    expect(signFor('havalimani', 'TARSUS')?.destinations.map(({ name }) => name)).toEqual(['TARSUS', 'ADANA']);
    const { path } = roadById('havalimani');
    expect(path.at(path.length).x).toBeGreaterThan(path.at(0).x);
    expect(roadById('s-17').label).toBe('Akbelen Bulvarı');
  });
});

describe('city limit sign', () => {
  const [sign] = props.cityLimitSigns;
  const { path } = roadById('havalimani');
  const { x, z, rotY } = resolvePlacement(sign);
  const { s, offset } = path.project(x, z);

  it('greets those who come from the airport, on their right', () => {
    expect(sign).toMatchObject({ city: 'MERSİN', elevation: 5 });
    const { dx, dz } = path.beside(s, 0);
    expect(offset).toBeLessThan(0);
    // They drive against the direction of the road
    expect(Math.sin(rotY) * dx + Math.cos(rotY) * dz).toBeGreaterThan(0.95);
  });

  it('stands before the first houses of the city', () => {
    const houses = CITY_BLOCKS.map((block) => path.project(block.x, block.z)).filter(({ distance }) => distance < 60);
    expect(houses.length).toBeGreaterThan(5);
    for (const house of houses) expect(house.s).toBeLessThan(s);
  });
});

it('shortens Gazi Mustafa Kemal Bulvarı on the street signs only', () => {
  expect(signStreetName(roadById('gmk').label)).toBe('GMK Bulvarı');
  expect(signStreetName('Sahil Yolu')).toBe('Sahil Yolu');
  expect(englishStreetName(roadById('gmk').label)).toBe('Gazi Mustafa Kemal Boulevard');
});

it('calls the road along the sea Sahil Yolu, and Coastal Road on the map', () => {
  expect(roadById('menderes').label).toBe('Sahil Yolu');
  expect(englishStreetName('Sahil Yolu')).toBe('Coastal Road');
  expect(ROADS.filter(({ label }) => label.includes('Menderes'))).toEqual([]);
});
