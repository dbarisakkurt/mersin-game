/** Checks what the type system cannot: the values in the city JSON files. */
import { describe, expect, it } from 'vitest';
import { buildings, landmarkEntries, models, population, props, sites, terrain, views, zones } from '../../src/data/city';
import type { Placement } from '../../src/data/city/types';
import { STREET_CAR_BODIES } from '../../src/world/items/carShapes';
import { TREE_SPECIES } from '../../src/world/trees';
import { LANDMARK_INFOS, LANDMARK_MARKERS } from '../../src/world/landmarkInfo';
import { landmarkPosition, resolvePlacement, WORLD_BOUNDS } from '../../src/world/layout';
import { COAST, isSea, onRoad, RIVER, roadById, ROADS } from '../../src/world/roadNetwork';
import { zoneLabelAt } from '../../src/world/zones';

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const expectUnique = (ids: string[]): void => {
  expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
};

const expectInsideWorld = (label: string, { x, z }: { x: number; z: number }): void => {
  const inside = x >= WORLD_BOUNDS.minX && x <= WORLD_BOUNDS.maxX && z >= WORLD_BOUNDS.minZ && z <= WORLD_BOUNDS.maxZ;
  expect(inside, `${label} at ${x}, ${z} is outside the world`).toBe(true);
};

/** Every list of things in props.json. */
const propPlacements: Array<[string, Placement]> = Object.entries(props).flatMap(([kind, items]) =>
  Array.isArray(items) ? (items as Placement[]).map((item): [string, Placement] => [kind, item]) : []
);

describe('city data references', () => {
  it('uses unique ids', () => {
    expectUnique([...landmarkEntries.map(([id]) => id), ...sites.map((site) => site.id)]);
    expectUnique(population.traffic.map((car) => car.plate));
  });

  it('only attaches things to roads that exist', () => {
    const attached = [...propPlacements.map(([, item]) => item), ...models.placements, ...models.parkedRows];
    const known = new Set(['coast', ...ROADS.map((road) => road.id)]);
    expect(attached.filter(({ on }) => on !== undefined && !known.has(on))).toEqual([]);
  });

  it('only names 3D model files that exist', () => {
    const files = models.placements.map((model) => model.file);
    const available = Object.keys(import.meta.glob('../../public/models/*.glb')).map((path) => path.slice(path.lastIndexOf('/') + 1));
    expect(files.filter((file) => !available.includes(file))).toEqual([]);
  });
});

describe('city data values', () => {
  it('uses only the allowed option values', () => {
    for (const shop of buildings.shops) {
      expect([undefined, 'soke', 'emek', 'baki', 'ayca', 'yurt']).toContain(shop.brand);
    }
    for (const peak of terrain.mountains) expect(['far', 'mid']).toContain(peak.range);
    for (const site of sites) {
      expect([
        'gasStation', 'stadium', 'elementarySchool', 'highSchool', 'hotel', 'hospital', 'taxiStand', 'streetMarket',
        'policeStation', 'fireStation', 'busTerminal', 'soccerField', 'park', 'tennisCourt', 'basketballCourt',
        'serviceLot', 'kiosk', 'stoneTower', 'hiltonHotel', 'cemetery', 'factory',
        'icelLisesi', 'noaxHotel', 'lighthouse', 'riverPark', 'turkTelekom', 'kurtulusMonument', 'fairCentre', 'tuvalHomes', 'gymnasticsHall',
        'courthouse', 'wholesaleMarket', 'industrialEstate', 'childrensPark', 'salgamKiosk', 'cardKiosk', 'bubbleTeaKiosk', 'fanShopKiosk', 'smallFactory', 'villageSquare', 'villageTownHall', 'carDealer', 'universityCampus', 'courtPark', 'housingEstate', 'pedestrianStreet', 'apartmentHouse', 'publicLibrary', 'yurtkur',
      ]).toContain(site.type);
      expect(site.plot, site.id).toHaveLength(4);
      expect(site.plot[0], site.id).toBeLessThan(site.plot[2]);
      expect(site.plot[1], site.id).toBeLessThan(site.plot[3]);
    }
    for (const { body, paint, share } of models.parkedCars) {
      expect(STREET_CAR_BODIES).toContain(body);
      expect(paint).toMatch(HEX);
      expect(share).toBeGreaterThan(0);
    }
    for (const vehicle of props.serviceVehicles) {
      expect(['bus', 'garbageTruck', 'minivan', 'motorcycle', 'policeCar', 'ambulance', 'fireCar', 'car', 'taxi']).toContain(vehicle.type);
    }
    for (const car of population.traffic) {
      expect([undefined, 'bus', 'minivan', 'ambulance', 'garbageTruck']).toContain(car.vehicle);
      if (!car.vehicle) expect(car.paint, car.plate).toBeDefined();
    }
    for (const [row, species] of Object.entries(props.treeRows)) {
      expect(species.length, row).toBeGreaterThan(0);
      for (const name of species) expect(TREE_SPECIES).toContain(name);
    }
    for (const board of props.billboards) expect(['board', 'column']).toContain(board.style);
    for (const { speed } of [...population.traffic, ...population.pedestrians, ...population.cyclists]) expect(speed).toBeGreaterThan(0);
    for (const { destinations } of props.destinationSigns) {
      expect(destinations.length).toBeGreaterThan(0);
      for (const { name, km } of destinations) {
        expect(name).not.toBe('');
        expect(km).toBeGreaterThan(0);
      }
    }
  });

  it('uses valid colours', () => {
    const colours = [
      ...buildings.shops.flatMap((shop) => [shop.color, shop.trimColor, shop.signBg, shop.signText, shop.signAccent, shop.awningA, shop.awningB]),
      ...buildings.apartmentPalettes.flatMap((palette) => [palette.wall, palette.trim]),
      ...buildings.apartmentAccents,
      ...buildings.apartmentShops.map((shop) => shop.signBg),
      ...population.traffic.flatMap((car) => car.paint ?? []),
      ...population.cyclists.flatMap((cyclist) => [cyclist.bike, cyclist.top]),
      ...props.billboards.map((board) => board.color),
      ...terrain.sailboats.map((boat) => boat.hullColor),
      ...LANDMARK_INFOS.map((info) => info.color),
      ...sites.flatMap(({ color }) => color ?? []),
    ];
    for (const colour of colours) expect(colour).toMatch(HEX);
  });

  it('gives every screenshot view a camera and a target', () => {
    for (const [name, view] of Object.entries(views.shots)) {
      expect(view.cam, name).toHaveLength(3);
      expect(view.look, name).toHaveLength(3);
    }
  });
});

describe('city data placement', () => {
  it('has a map pin for the landmarks and important places of CLAUDE.md and nothing else', () => {
    const names = (kind: string): string[] => LANDMARK_MARKERS.filter((marker) => marker.kind === kind).map(({ name }) => name).sort();
    expect(names('landmark')).toEqual([
      'Atatürk House Museum', 'Forum Mersin', 'Great Mosque (Ulu Cami)', 'Mersin Archaeology Museum', 'Mersin Cultural Center', 'Mersin Marina',
      'Mersin Naval Museum', 'Mersin Town Hall', 'Metropol', 'Muğdat Mosque', 'Soli-Pompeiopolis', 'Yumuktepe Mound',
    ]);
    expect(names('place')).toEqual([
      'Kızkalesi', 'Mersin Bus Terminal', 'Mersin City Cemetery', 'Mersin Fruit Market', 'Mersin Gymnastics Hall', 'Mersin Harbour', 'Mersin Justice Palace', 'Mersin Railway Station', 'Mersin University', 'Müftü River',
      'Tevfik Sırrı Gür High School', 'Tevfik Sırrı Gür Stadium', 'Tuval Homes', 'Tırmıl Industrial Estate', 'Yenişehir Fair Centre', 'Çamlıyayla', 'Çukurova Airport', 'İçel Anatolian High School',
    ]);
  });

  it('has an information point near every landmark and nowhere else', () => {
    const pins = LANDMARK_MARKERS.filter(({ kind }) => kind === 'landmark');
    expect(LANDMARK_INFOS.map(({ id }) => id).sort()).toEqual(pins.map(({ id }) => id).sort());
    for (const { id, x, z } of LANDMARK_INFOS) {
      const pin = pins.find((candidate) => candidate.id === id)!;
      expect(Math.hypot(pin.x - x, pin.z - z), id).toBeLessThan(62);
    }
  });

  it('keeps props, info points and spawns inside the world and on the ground they need', () => {
    for (const [kind, item] of propPlacements) {
      const { x, z } = resolvePlacement(item);
      expectInsideWorld(kind, { x, z });
      if (kind === 'piers' || kind === 'serviceVehicles') continue;
      expect(onRoad(x, z), `${kind} at ${x}, ${z} is on a road`).toBe(false);
      expect(isSea(x, z), `${kind} at ${x}, ${z} is in the sea`).toBe(false);
      expect(RIVER.project(x, z).distance, `${kind} at ${x}, ${z} is in the river`).toBeGreaterThan(8);
    }
    for (const info of LANDMARK_INFOS) {
      expectInsideWorld(info.id, info);
      expect(onRoad(info.x, info.z), `${info.id} info point is on a road`).toBe(false);
    }
  });

  it('lets the game begin at seven places, on foot beside the car', () => {
    expect(views.startPoints.map(({ name }) => name)).toEqual(['Archaeology Museum', 'Cultural Center', 'Airport', 'Forum Mersin', 'Yenişehir Fair Center', 'Kızkalesi', 'Çamlıyayla']);
    const places = [landmarkPosition('museum'), landmarkPosition('kultur'), landmarkPosition('airport'), landmarkPosition('forum'), sites.find(({ id }) => id === 'fairCentre')!, { x: -3372, z: 2162 }, sites.find(({ id }) => id === 'camliyaylaSquare')!];
    views.startPoints.forEach(({ name, player, car, cameraDeg }, i) => {
      for (const spot of [player, car]) {
        expectInsideWorld(name, spot);
        // The car at the museum has always waited at the kerb
        if (i > 0) expect(onRoad(spot.x, spot.z), name).toBe(false);
        expect(Math.hypot(spot.x - places[i].x, spot.z - places[i].z), name).toBeLessThan(65);
      }
      expect(Math.hypot(player.x - car.x, player.z - car.z), name).toBeLessThan(13);
      // The camera stands behind the player
      expect(Math.cos(((player.rotDeg - cameraDeg) * Math.PI) / 180), name).toBeLessThan(-0.9);
    });
  });

  it('floats the sailboats in the sea', () => {
    for (const { x, z } of terrain.sailboats) expect(isSea(x, z), `${x}, ${z}`).toBe(true);
  });

  it('names every place by landmark, road, river, shore or district', () => {
    const nameAt = (id: Parameters<typeof landmarkPosition>[0]): string => {
      const { x, z } = landmarkPosition(id);
      return zoneLabelAt(x, z);
    };
    expect(nameAt('museum')).toBe('Mersin Arkeoloji Müzesi');
    expect(nameAt('gar')).toBe('Mersin Garı');
    expect(nameAt('airport')).toBe('Çukurova Uluslararası Havalimanı');
    const { x, z } = roadById('gmk').path.at(800);
    expect(zoneLabelAt(x, z)).toBe('Gazi Mustafa Kemal Bulvarı');
    const river = RIVER.at(RIVER.length / 2 + 20);
    expect(zoneLabelAt(river.x, river.z)).toMatch(/Müftü Deresi|Cadde|Bulvarı/);
    const lawn = COAST.beside(COAST.project(100, 150).s, -20);
    expect(zoneLabelAt(lawn.x, lawn.z)).toBe('Kültür Park • Akdeniz Sahili');
    for (const { label, x: dx, z: dz } of zones.districts) {
      expect(label).not.toBe('');
      expect(zoneLabelAt(dx, dz)).not.toBe('');
    }
  });
});
