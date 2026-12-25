/** Zooming and moving the full city map. */
import { describe, expect, it } from 'vitest';
import { MapView } from '../../src/ui/mapView';

const city = { minX: -2000, maxX: 3000, minZ: -1800, maxZ: 900 };
const view = (): MapView => new MapView(city, 1140, 720);

describe('city map', () => {
  it('starts with the whole city and never zooms out further', () => {
    const map = view();
    for (const [x, z] of [[city.minX, city.minZ], [city.maxX, city.maxZ]]) {
      const [sx, sy] = map.toScreen(x, z);
      expect(sx).toBeGreaterThanOrEqual(0);
      expect(sx).toBeLessThanOrEqual(1140);
      expect(sy).toBeGreaterThanOrEqual(0);
      expect(sy).toBeLessThanOrEqual(720);
    }
    const before = map.key;
    map.zoomAt(0.5, 100, 100);
    expect(map.key).toBe(before);
  });

  it('keeps the place under the pointer while zooming', () => {
    const map = view();
    map.zoomAt(3);
    const [x, z] = map.toWorld(500, 300);
    map.zoomAt(1.5, 500, 300);
    const [sx, sy] = map.toScreen(x, z);
    expect(sx).toBeCloseTo(500, 5);
    expect(sy).toBeCloseTo(300, 5);
  });

  it('stays over the city when it is dragged far away', () => {
    const map = view();
    map.zoomAt(5);
    map.pan(1e6, -1e6);
    const [left] = map.toWorld(0, 0);
    const [, bottom] = map.toWorld(0, 720);
    expect(left).toBeGreaterThan(city.minX - 50);
    expect(bottom).toBeLessThan(city.maxZ + 50);
    map.reset();
    expect(map.key).toBe(view().key);
  });
});
