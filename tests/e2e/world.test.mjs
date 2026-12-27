/** The finished scene: things only visible once the whole city is built. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import models from '../../src/data/city/models.json';
import { RAILWAY } from '../../src/world/landmarks/railway.ts';
import { laneOffsets, landmarkPosition } from '../../src/world/layout.ts';
import { toLocal, toWorld } from '../../src/world/plots.ts';
import { COAST, MAIN_ROADS, onRoad, RIVER, RIVER_WIDTH, ROADS, roundaboutAt } from '../../src/world/roadNetwork.ts';
import { laneHeight } from '../../src/world/underpass.ts';
import { PARKED_CAR_LABEL } from '../../src/world/parkedCars.ts';
import { pavementParking, streetParking } from '../../src/world/streetParking.ts';
import { ColliderGrid, touchesCollider } from '../../src/systems/collision.ts';
import { openGame } from './support/game.mjs';

const REQUIRED_OBJECTS = [
  'playground-corniche', 'playground-city', 'tree-palm', 'tree-date-palm', 'tree-oak', 'tree-pine',
  'tree-stone-pine', 'tree-cypress', 'tree-lemon', 'tree-orange', 'tree-oleander', 'gas-station',
  'bus-stop-gmk-blv-mezitli', 'road-barrier-steel', 'city-info-board', 'ornamental-fountain',
  'picnic-table', 'corniche-pier', 'public-toilet', 'atm-tarim-bankasi', 'street-kiosk', 'garbage-truck',
  'city-bus', 'mersin-minivan', 'motorcycle', 'police-car', 'ambulance', 'fire-truck', 'mersin-stadium',
  'elementary-school', 'high-school', 'city-cemetery', 'mersin-hotel', 'mersin-hilton', 'hospital', 'soccer-field', 'taxi-stand', 'bike-parking',
  'traffic-light', 'distance-sign', 'cotton-candy-cart', 'pazar-yeri', 'police-station', 'fire-station',
  'bus-terminal', 'tea-garden', 'billboard', 'poster-column', 'outdoor-gym', 'marina-lighthouse',
  'parked-taxi', 'traffic-bus', 'traffic-minivan', 'overhead-cables', 'wall-paper', 'laundry', 'cyclist',
  'kultur-merkezi', 'ataturk-monument', 'ataturk-statue', 'metropol-mersin', 'ulu-cami', 'eski-belediye', 'naval-museum', 'university-gate',
  'ataturk-evi', 'soli-pompeiopolis', 'yumuktepe', 'airport-terminal', 'airport-tower', 'airliner',
  'mersin-lighthouse', 'ismet-inonu-park', 'noax-hotel', 'icel-lisesi', 'cafe-terrace',
  'courthouse', 'public-library', 'wholesale-market', 'industrial-estate', 'factory', 'small-factory', 'greenhouse', 'tractor', 'field-wheat', 'field-corn', 'field-sunflower', 'field-cotton',
  'turk-telekom', 'kurtulus-monument', 'ataturk-bust', 'roundabout-abide', 'underpass-tulumba',
  'underpass-name', 'pedestrian-overpass', 'bus-stop-sahil-yolu-marina', 'fair-centre', 'food-stand-corn', 'shop-display-bread', 'shop-display-candy', 'shop-display-clothes',
  'overhead-sign', 'solar-water-heaters', 'doner-spit', 'burger-queen-front', 'kiosk-bubbleTeaKiosk', 'kiosk-fanShopKiosk',
];
/** The city and the two villages cover about 7 × 6 km, split into cells so that only what is near gets drawn. */
const MAX_MESHES = 25_700;

let game;
let scene;
beforeAll(async () => {
  game = await openGame({ viewport: { width: 640, height: 360 } });
  scene = await game.page.evaluate(() => {
    const { scene: root, world } = window.__mersin;
    root.updateMatrixWorld(true);
    const objects = [];
    const instances = [];
    const trees = {};
    let meshes = 0;
    root.traverse((object) => {
      if (object.isMesh) meshes++;
      if (object.isInstancedMesh) {
        const points = [];
        const matrix = object.instanceMatrix.array;
        for (let i = 0; i < object.count; i++) points.push([matrix[i * 16 + 12], matrix[i * 16 + 14]]);
        instances.push(points);
        if (object.name.startsWith('tree-')) (trees[object.name] ??= []).push(...points);
      }
      if (!object.name || object.name === 'merged-static') return;
      const { width, height } = object.geometry?.parameters ?? {};
      const [x, y, z] = object.matrixWorld.elements.slice(12, 15);
      objects.push({ name: object.name, parent: object.parent?.name, type: object.geometry?.type, x, y, z, width, height, tilt: object.rotation.z });
    });
    return {
      objects,
      instances,
      trees,
      meshes,
      colliders: world.colliders,
      buildings: world.mapData.buildings,
    };
  });
});
afterAll(() => game?.close());

/** Emissive strength of every material whose lamps glow in `color`, keyed by material. */
const lampLevels = (color) =>
  game.page.evaluate((hex) => {
    const levels = {};
    window.__mersin.scene.traverse(({ material }) => {
      if (material?.userData?.animated && material.emissive.getHex() === hex) {
        levels[material.uuid] = material.emissiveIntensity;
      }
    });
    return Object.values(levels);
  }, color);

const named = (name) => scene.objects.filter((object) => object.name === name);
const labelled = (label) => scene.colliders.filter((collider) => collider.label === label);
const centre = ({ minX, maxX, minZ, maxZ }) => ({ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 });

describe('assets', () => {
  it('loads every model without errors', async () => {
    const errors = await game.page.evaluate(() => window.__modelLoadErrors);
    expect(errors).toEqual([]);
    expect(game.problems).toEqual([]);
  });

  it('builds every expected object', () => {
    expect(REQUIRED_OBJECTS.filter((name) => named(name).length === 0)).toEqual([]);
  });

  it('keeps the mesh count bounded and instances repeated models', () => {
    expect(scene.meshes).toBeLessThanOrEqual(MAX_MESHES);
    const placed = scene.instances.reduce((sum, points) => sum + points.length, 0);
    expect(placed).toBeGreaterThan(scene.instances.length);
  });
});

it('lets the sun follow the player, so that the shadows fall in the right direction', async () => {
  const off = await game.page.evaluate(() => {
    const { scene: root } = window.__mersin;
    window.__step(2, 1000 / 60);
    return root.children.filter((light) => light.isDirectionalLight).map(({ target }) => {
      const [x, , z] = target.matrixWorld.elements.slice(12, 15);
      return Math.hypot(x - target.position.x, z - target.position.z);
    });
  });
  expect(off.length).toBeGreaterThan(0);
  for (const distance of off) expect(distance).toBeLessThan(0.01);
});

describe('Müftü Deresi', () => {
  it('has no plants or buildings in the channel', () => {
    const inChannel = ({ x, z }) => RIVER.project(x, z).distance < RIVER_WIDTH / 2;
    expect(scene.buildings.filter(inChannel)).toEqual([]);
    const plants = Object.values(scene.trees).flat().filter(([x, z]) => inChannel({ x, z }));
    expect(plants).toEqual([]);
  });

  it('is fenced off by its banks, except at the bridges', () => {
    const banks = new ColliderGrid(labelled('Müftü Deresi bank'));
    const open = [];
    for (let s = 5; s < RIVER.length - 45; s += 4) {
      for (const side of [-1, 1]) {
        const { x, z } = RIVER.beside(s, side * (RIVER_WIDTH / 2 + 0.5));
        const fenced = banks.near(x, z, 2).some((bank) => touchesCollider(bank, x, z, 1.2));
        const inland = -COAST.project(x, z).offset;
        // The promenade, the running track and the bike path cross on the footbridges
        const onFootbridge = inland < 11 || (inland > 27 && inland < 39);
        if (!fenced && !onRoad(x, z, 9) && !onFootbridge) open.push(`${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    }
    expect(open).toEqual([]);
    expect(named('river-bridge').length).toBeGreaterThan(2);
    expect(labelled('footbridge railing').length).toBeGreaterThan(3);
  });
});

describe('animated lights', () => {
  it('shows green to only one direction at a junction', async () => {
    await game.step(1);
    const green = await lampLevels(0x2ee66b);
    // One pair of lights for each of the two timings in the city
    expect(green).toHaveLength(4);
    expect(green.filter((level) => level > 1)).toHaveLength(2);
  });

  it('alternates the red and blue emergency lights', async () => {
    const seen = new Set();
    for (let i = 0; i < 8; i++) {
      await game.step(0.1);
      const [red] = await lampLevels(0xf22424);
      const [blue] = await lampLevels(0x1b5cff);
      expect(red > 1).not.toBe(blue > 1);
      seen.add(red > blue ? 'red' : 'blue');
    }
    expect([...seen].sort()).toEqual(['blue', 'red']);
  });
});

describe('landmarks and streets', () => {
  it('leaves every lane of every road free to drive on', () => {
    const solid = new ColliderGrid(scene.colliders);
    const blocked = new Set();
    for (const road of ROADS) {
      // Cars park along the side streets, so there only the middle must be free
      const lanes = road.main ? laneOffsets(road) : [0.6];
      for (let s = 2; s < road.path.length - 2; s += 3) {
        for (const lane of lanes) {
          for (const offset of [lane, -lane]) {
            const { x, z } = road.path.beside(s, offset);
            // Side streets end in the middle of a boulevard, whose own lanes are checked instead
            if (!road.main && MAIN_ROADS.some((main) => main.path.project(x, z).distance < main.width / 2)) continue;
            // Roads end at a roundabout; its island is not driven on
            if (roundaboutAt(x, z)) continue;
            const y = laneHeight(road, s, offset);
            for (const box of solid.near(x, z, 2)) {
              if (y < (box.minY ?? -Infinity) || y > (box.maxY ?? Infinity)) continue;
              if (touchesCollider(box, x, z, 0.9)) blocked.add(`${box.label} on ${road.id} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
            }
          }
        }
      }
    }
    expect([...blocked]).toEqual([]);
  });

  it('keeps the trains clear of the platforms and of each other', () => {
    const gar = landmarkPosition('gar');
    const trains = scene.colliders
      .filter(({ label }) => label === 'TCDD train' || label?.startsWith('train-'))
      .map((box) => {
        const turned = Math.abs(Math.sin((box.rotY ?? 0) - gar.rotY)) > 0.7;
        const [width, depth] = [box.maxX - box.minX, box.maxZ - box.minZ];
        const at = toLocal(gar, centre(box).x, centre(box).z);
        return { label: box.label, ...at, halfX: (turned ? depth : width) / 2, halfZ: (turned ? width : depth) / 2 };
      });
    const wagons = models.placements.filter(({ file }) => file.startsWith('train-'));
    expect(trains).toHaveLength(2 + wagons.reduce((sum, { count }) => sum + (count ?? 1), 0));
    for (const train of trains) {
      for (const { number, z, depth } of RAILWAY.platforms) {
        expect(Math.abs(train.z - z) - train.halfZ - depth / 2, `${train.label} at platform ${number}`).toBeGreaterThan(0);
      }
      const touching = trains.filter(
        (other) =>
          other !== train &&
          Math.abs(train.x - other.x) < train.halfX + other.halfX - 0.3 && Math.abs(train.z - other.z) < train.halfZ + other.halfZ
      );
      expect(touching, train.label).toEqual([]);
    }
  });

  it('lays the station tracks clear of the roads', () => {
    const gar = landmarkPosition('gar');
    for (const z of RAILWAY.tracks) {
      for (let x = RAILWAY.xStart; x <= RAILWAY.xEnd; x += 4) {
        const at = toWorld(gar, x, z);
        expect(onRoad(at.x, at.z), `track ${z} at ${x}`).toBe(false);
      }
    }
  });

  it('makes every parked car solid', () => {
    const cars = scene.colliders.filter(({ label }) => label === PARKED_CAR_LABEL);
    expect(cars).toHaveLength(
      models.parkedRows.reduce((sum, row) => sum + row.count, 0) + streetParking().length + pavementParking().length
    );
  });

  it('plants eight solid cypresses at Muğdat Camii', () => {
    const mosque = landmarkPosition('mugdat');
    const near = scene.trees['tree-cypress'].filter(([x, z]) => Math.hypot(x - mosque.x, z - mosque.z) < 45);
    const trunks = [...new Set(near.map(String))].map((point) => point.split(',').map(Number));
    expect(trunks).toHaveLength(8);
    for (const [x, z] of trunks) expect(labelled('tree').some((box) => touchesCollider(box, x, z, 0.1))).toBe(true);
  });

  it('equips the corniche bicycle parking', () => {
    const racks = named('bike-parking');
    expect(racks.length).toBeGreaterThan(2);
    expect(scene.objects.filter(({ name }) => name.startsWith('parked-bicycle-')).length).toBeGreaterThan(racks.length);
  });

  it('shows the landmarks, public buildings and branded shops on the map', () => {
    const labels = scene.buildings.map((building) => building.label);
    for (const name of [
      'Mersin Arkeoloji Müzesi', 'Muğdat Camii', 'Mersin Garı', 'Mersin Limanı', 'Ulu Cami', 'Eski Mersin Belediye Binası', 'Mersin Deniz Müzesi',
      'Metropol Mersin', 'Yumuktepe', 'Çukurova Havalimanı', 'Pazar Yeri', 'Polis Merkezi', 'Mersin İtfaiyesi', 'Mersin Otogarı', 'Yenişehir Fuar Merkezi', 'Tuval Evleri', 'Mersin Cimnastik Salonu',
      'SÖKE MARKET', 'EMEK BANKASI', 'BAKİ EV ALETLERİ', 'AYÇA EV ALETLERİ', 'YURT BİLGİSAYAR',
    ]) {
      expect(labels).toContain(name);
    }
  });
});
