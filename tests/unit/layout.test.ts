/** The street map, and how the landmarks, public buildings and houses stand on it. */
import { describe, expect, it } from 'vitest';
import { buildings, farmland } from '../../src/data/city';
import { CITY_BLOCKS, CITY_SHOPS } from '../../src/world/cityBlocks';
import { fieldPlots } from '../../src/world/farmland';
import { MAP_SCALE, project } from '../../src/world/geo';
import {
  CORNICHE, CORNICHE_STRIPS, LANDMARK_PLOTS, LANE_WIDTH, landmarkPosition, laneOffsets, onCorniche, OPEN_GROUNDS, SITE_PLOTS,
  signalColorForAxis, signalStateAt, TRAFFIC_SIGNALS, WORLD_BOUNDS,
} from '../../src/world/layout';
import { plotCorners, plotsOverlap, plotToPath, toWorld, type Plot } from '../../src/world/plots';
import {
  COAST, isSea, MAIN_JUNCTIONS, MAIN_ROADS, OSM_PLACES, onRoad, plotIsFree, RIVER, RIVER_WIDTH, roadById, ROADS, roadsNear,
} from '../../src/world/roadNetwork';
import { streetParking } from '../../src/world/streetParking';

const gmk = roadById('gmk').path;
const inonu = roadById('inonu').path;
const ends = ({ points }: { points: readonly (readonly [number, number])[] }) => [points[0], points[points.length - 1]] as const;

describe('main roads', () => {
  it('has every boulevard and avenue', () => {
    const labels = MAIN_ROADS.map((road) => road.label);
    for (const label of [
      'Gazi Mustafa Kemal Bulvarı', 'İsmet İnönü Bulvarı', 'Sahil Yolu', '16. Cadde', '20. Cadde', '34. Cadde',
      'İstiklal Caddesi', 'Silifke Caddesi', 'Kuvayi Milliye Caddesi', 'Sakarya Caddesi', 'Akbelen Bulvarı',
    ]) {
      expect(labels).toContain(label);
    }
    expect(ROADS.length).toBeGreaterThan(MAIN_ROADS.length + 100);
    expect(new Set(ROADS.map((road) => road.id)).size).toBe(ROADS.length);
  });

  it('bends GMK Bulvarı north, then east, and back south into İsmet İnönü Bulvarı', () => {
    const [start, end] = ends(gmk);
    expect(start[0]).toBeLessThan(end[0]);
    const atBend = gmk.at(gmk.project(450, -590).s);
    expect(-atBend.dz).toBeGreaterThan(Math.abs(atBend.dx));
    const inTheEast = gmk.at(gmk.project(900, -980).s);
    expect(inTheEast.dx).toBeGreaterThan(0.9);
    const northernmost = Math.min(...gmk.points.map(([, z]) => z));
    expect(end[1]).toBeGreaterThan(northernmost);
    expect(inonu.project(end[0], end[1]).distance).toBeLessThan(3);
    expect(end[0]).toBeGreaterThan(landmarkPosition('harbor').x);
  });

  it('links every main road, so one can drive from Soli to the airport', () => {
    const reached = new Set([roadById('gmk')]);
    for (let size = 0; size < reached.size; ) {
      size = reached.size;
      for (const { a, b } of MAIN_JUNCTIONS) if (reached.has(a) || reached.has(b)) reached.add(a).add(b);
    }
    expect(MAIN_ROADS.filter((road) => !reached.has(road)).map((road) => road.id)).toEqual([]);
    const airport = LANDMARK_PLOTS.find(({ id }) => id === 'airport');
    expect(airport && plotToPath(airport, roadById('havalimani').path)).toBeLessThan(40);
  });

  it('fits its lanes between the median and the kerb', () => {
    for (const road of ROADS) {
      const offsets = laneOffsets(road);
      expect(offsets, road.id).toHaveLength(road.lanes);
      const lane = road.medianWidth > 0 ? LANE_WIDTH : road.width / 2 / road.lanes;
      expect(offsets[offsets.length - 1] + lane / 2, road.id).toBeLessThanOrEqual(road.width / 2 + 0.01);
    }
  });

  it('finds the same roads near a point as a full search', () => {
    for (let i = 0; i < 300; i++) {
      const x = -1800 + ((i * 613) % 3600);
      const z = -1200 + ((i * 359) % 2400);
      const full = ROADS.filter((road) => road.path.project(x, z).distance < road.width / 2 + 8);
      const near = [...roadsNear(x, z)];
      for (const road of full) expect(near).toContain(road);
    }
  });
});

describe('geography', () => {
  it('uses true north at a third of the real distances', () => {
    const muftu = project(36.785, 34.6014);
    const north = project(36.785 + 0.009, 34.6014);
    expect(north[0]).toBeCloseTo(muftu[0], 1);
    expect((muftu[1] - north[1]) * MAP_SCALE).toBeGreaterThan(980);
    expect((muftu[1] - north[1]) * MAP_SCALE).toBeLessThan(1020);
  });

  it('has the sea in the south and Müftü Deresi running into it', () => {
    expect(isSea(0, 1200)).toBe(true);
    expect(isSea(0, -400)).toBe(false);
    const [source, mouth] = ends(RIVER);
    expect(source[1]).toBeLessThan(mouth[1]);
    expect(COAST.project(mouth[0], mouth[1]).offset).toBeGreaterThan(-20);
  });

  it('orders the shore as on the map: Marina, Müftü Deresi, harbour', () => {
    const [, mouth] = ends(RIVER);
    expect(landmarkPosition('soli').x).toBeLessThan(landmarkPosition('marina').x);
    expect(landmarkPosition('marina').x).toBeLessThan(landmarkPosition('barisMeydani').x);
    expect(landmarkPosition('barisMeydani').x).toBeLessThan(mouth[0]);
    expect(mouth[0]).toBeLessThan(landmarkPosition('harbor').x);
    expect(landmarkPosition('harbor').x).toBeLessThan(landmarkPosition('airport').x);
  });

  /** Metres a landmark may stand from its OpenStreetMap position, where 60 is not enough to clear its neighbours. */
  const MOVED: Partial<Record<string, number>> = { marina: 100, harbor: 185 };
  it.each(['mugdat', 'museum', 'navalMuseum', 'forum', 'marina', 'barisMeydani', 'ataturk', 'kultur', 'ataturkEvi', 'eskiBelediye', 'uluCami', 'gar', 'metropol', 'yumuktepe', 'soli', 'harbor'] as const)(
    'puts %s where OpenStreetMap has it',
    (id) => {
      const { x, z } = landmarkPosition(id);
      const [realX, realZ] = OSM_PLACES[id];
      expect(Math.hypot(x - realX, z - realZ)).toBeLessThan(MOVED[id] ?? 60);
    }
  );

  it('puts the naval museum just west of the archaeology museum, both inland of the coast road', () => {
    const naval = landmarkPosition('navalMuseum');
    const archaeology = landmarkPosition('museum');
    expect(naval.x).toBeLessThan(archaeology.x);
    expect(Math.hypot(naval.x - archaeology.x, naval.z - archaeology.z)).toBeLessThan(60);
    const coastRoad = roadById('menderes').path;
    for (const { x, z } of [naval, archaeology]) expect(z).toBeLessThan(coastRoad.at(coastRoad.project(x, z).s).z);
  });

  it('stands the Atatürk monument in front of Kültür Merkezi, both facing the same way', () => {
    const hall = landmarkPosition('kultur');
    const monument = landmarkPosition('ataturk');
    const front = (monument.x - hall.x) * Math.sin(hall.rotY) + (monument.z - hall.z) * Math.cos(hall.rotY);
    expect(front).toBeGreaterThan(30);
    expect(Math.hypot(monument.x - hall.x, monument.z - hall.z) - front).toBeLessThan(2);
    expect(monument.rotY).toBeCloseTo(hall.rotY);
  });
});

describe('free ground', () => {
  const insideWorld = (plot: Plot): boolean =>
    plotCorners(plot).every(({ x, z }) => x >= WORLD_BOUNDS.minX && x <= WORLD_BOUNDS.maxX && z >= WORLD_BOUNDS.minZ && z <= WORLD_BOUNDS.maxZ);
  const reserved = [...LANDMARK_PLOTS, ...SITE_PLOTS];

  it('keeps landmarks and public buildings inside the world and apart', () => {
    reserved.forEach((plot, i) => {
      expect(insideWorld(plot), plot.id).toBe(true);
      for (const other of reserved.slice(i + 1)) {
        // The monument stands on the square of Kültür Merkezi
        if (plot.id === 'kultur' && other.id === 'ataturk') continue;
        expect(plotsOverlap(plot, other), `${plot.id} / ${other.id}`).toBe(false);
      }
    });
  });

  it('keeps landmarks off the asphalt and public buildings off the pavements too', () => {
    for (const plot of LANDMARK_PLOTS) {
      const blocked = ROADS.filter((road) => plotToPath(plot, road.path) < road.width / 2);
      expect(blocked.map((road) => road.id), plot.id).toEqual([]);
    }
    for (const plot of SITE_PLOTS) expect(plotIsFree(plot, { gap: -1 }), plot.id).toBe(true);
  });

  it('builds houses and shops clear of roads, river, sea and everything else', () => {
    const houses = [...CITY_BLOCKS, ...CITY_SHOPS];
    expect(CITY_BLOCKS.length).toBeGreaterThan(2500);
    const cells = new Map<string, Plot[]>();
    for (const plot of houses) {
      const label = `house at ${plot.x.toFixed(0)}, ${plot.z.toFixed(0)}`;
      if (!plotIsFree(plot, { gap: -0.5 })) expect.fail(`${label} is not on free ground`);
      if (plotToPath(plot, RIVER) < RIVER_WIDTH / 2) expect.fail(`${label} is in the river`);
      for (const other of reserved) if (plotsOverlap(plot, other)) expect.fail(`${label} overlaps ${other.id}`);
      const [cx, cz] = [Math.floor(plot.x / 60), Math.floor(plot.z / 60)];
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          for (const other of cells.get(`${cx + i}:${cz + j}`) ?? []) {
            if (plotsOverlap(plot, other, -0.05)) expect.fail(`${label} overlaps the one at ${other.x.toFixed(0)}, ${other.z.toFixed(0)}`);
          }
        }
      }
      const key = `${cx}:${cz}`;
      cells.set(key, [...(cells.get(key) ?? []), plot]);
    }
  });

  it('puts shops with a street of their own next to their spot', () => {
    const local = buildings.shops.filter(({ near }) => near);
    expect(local.map(({ shopName }) => shopName)).toEqual([
      'OKTAY ECZANESİ', 'SUPHİ DÖNER',
      'MARİNA BALIK EVİ', 'YELKEN CAFE', 'KORDON RESTORAN', 'İSKELE KAHVE', 'MARİNA TANTUNİ', 'DENİZ KIZI KÜNEFE', 'CİĞERCİ BAHA',
      'ÇARŞI FIRINI', 'MERSİN ŞEKERCİSİ', 'İSTİKLAL DÖNER', 'AKDENİZ GİYİM', 'MAHMUDİYE DÖNERCİSİ', 'ÇARŞI MODA', 'USTA DÖNERCİ', 'TAŞ FIRIN', 'ULU ŞEKERLEME', 'TUHAFİYE KUMAŞ',
      'POZCU DÖNERCİSİ', 'YENİŞEHİR DÖNER', 'MEZİTLİ DÖNERCİSİ', 'SAHİL BURGER', 'BURGER QUEEN', 'GÜVENEVLER HAMBURGERCİSİ', 'GAR HAMBURGER',
      'TUTKU KAFE', 'RÜSTEM SPOR SALONU', 'SERHAT EMLAK', 'EMEK BANKASI', 'STARMUCKS', 'LAHMACUN USTASI',
      'RENK BOYA', 'ÇALIŞKAN KIRTASİYE', 'AKDENİZ KURUYEMİŞ', 'NARLI PASTANESİ', 'MİMOZA ÇİÇEKÇİLİK', 'VARAN KARGO', 'DONDURMACI HALİL İBRAHİM', 'KÖKSAL SEYAHAT',
      'WAKİKİ', 'CİĞERCİ BAHA', 'BURGER QUEEN', 'STARMUCKS', '1641 MARKET', 'ELİF BUTİK',
      'GÜLÜM DÜĞÜN SALONU', 'İNCİ DÜĞÜN SALONU', 'YILDIZ DÜĞÜN SALONU', 'BEYAZ GÜVERCİN DÜĞÜN SALONU',
      'POZCU MOBİLYA', 'YUVAM MOBİLYA', 'MEZİTLİ MOBİLYA', 'CEVİZ MOBİLYA', 'TOROS MOBİLYA', 'KARDEŞLER MOBİLYA',
      'IŞIK AVİZE', 'EĞRİÇAM AYDINLATMA', 'PARILTI AVİZE', 'TOROSLAR AYDINLATMA', 'AKDENİZ AVİZE',
      'ESKİ İSKELE PUB', 'FIÇI 33', 'PUSULA PUB', 'KORSAN PUB',
    ]);
    for (const { shopName, near } of local) {
      const shop = CITY_SHOPS.find(({ spec }) => near && spec.near === near);
      expect(shop, shopName).toBeDefined();
      if (!shop || !near) continue;
      expect(Math.hypot(shop.x - near.x, shop.z - near.z), shopName).toBeLessThan(45);
      const road = roadById(near.road);
      expect(plotToPath(shop, road.path) - road.width / 2 - road.walk, shopName).toBeLessThan(6);
    }
  });

  it('puts the university gate over the campus road where OpenStreetMap has the entrance', () => {
    const gate = landmarkPosition('universite');
    // First point of way 744597181, where it leaves Mimar Sinan Caddesi
    const [x, z] = project(36.7852787, 34.5398287);
    expect(Math.hypot(gate.x - x, gate.z - z)).toBeLessThan(40);
    expect(roadById('s-41').path.project(gate.x, gate.z).distance).toBeLessThan(0.5);
    for (const plot of OPEN_GROUNDS) {
      for (const house of [...CITY_BLOCKS, ...CITY_SHOPS]) if (plotsOverlap(plot, house)) expect.fail(`house at ${house.x}, ${house.z} stands on ${plot.id}`);
    }
  });

  it('puts İçel Anadolu Lisesi at the end of Limon Caddesi, where OpenStreetMap has it', () => {
    const school = SITE_PLOTS.find(({ id }) => id === 'highSchool3');
    const street = ROADS.find(({ label }) => label === 'Limon Cd.');
    if (!school || !street) return expect.fail('no school or no Limon Caddesi');
    const [x, z] = OSM_PLACES.icelLisesi;
    expect(Math.hypot(school.x - x, school.z - z)).toBeLessThan(25);
    expect(plotToPath(school, street.path)).toBeLessThan(12);
    // Its sports grounds lie between the building and the sea
    expect(Math.abs(COAST.project(school.x, school.z).offset)).toBeLessThan(70);
  });

  it('runs Akbelen Bulvarı past the city cemetery, and Çiftçiler Caddesi far to the north', () => {
    const boulevard = ROADS.find(({ label }) => label === 'Akbelen Bulvarı');
    const cemetery = SITE_PLOTS.find(({ id }) => id === 'cemetery');
    if (!boulevard || !cemetery) return expect.fail('no Akbelen Bulvarı or no cemetery');
    const [x, z] = OSM_PLACES.akbelenMezarligi;
    expect(Math.hypot(cemetery.x - x, cemetery.z - z)).toBeLessThan(25);
    expect(plotToPath(cemetery, boulevard.path)).toBeLessThan(20);
    for (const label of ['Akbelen Bulvarı', 'Çiftçiler Cd.']) {
      const northernmost = Math.min(...ROADS.filter((road) => road.label === label).flatMap(({ path }) => path.points.map((point) => point[1])));
      expect(northernmost, label).toBeLessThan(-1850);
    }
  });

  it('parks cars at the kerb of side streets, off every other road', () => {
    const spots = streetParking();
    expect(spots.length).toBeGreaterThan(100);
    for (const { x, z } of spots) {
      const street = ROADS.find((road) => !road.main && road.path.project(x, z).distance < road.width / 2);
      expect(street, `${x}, ${z}`).toBeDefined();
      expect(onRoad(x, z, 2, street), `${x}, ${z}`).toBe(false);
    }
  });
});

describe('corniche', () => {
  it('lays its strips side by side from the water to the road', () => {
    const strips = Object.values(CORNICHE_STRIPS);
    strips.slice(1).forEach((strip, i) => {
      const before = strips[i];
      expect(strip.offset - strip.width / 2).toBeGreaterThanOrEqual(before.offset + before.width / 2 - 0.5);
    });
  });

  it('leaves room for the marina', () => {
    const [from, to] = CORNICHE.marina;
    expect(onCorniche((from + to) / 2)).toBe(false);
    expect(onCorniche(from - 5)).toBe(true);
    expect(onCorniche(to + 5)).toBe(true);
  });
});

describe('traffic lights', () => {
  it('stand at several junctions of GMK Bulvarı, each once', () => {
    expect(TRAFFIC_SIGNALS.length).toBeGreaterThan(10);
    expect(TRAFFIC_SIGNALS.filter(({ a, b }) => a.id === 'gmk' || b.id === 'gmk').length).toBeGreaterThan(3);
    const signals = TRAFFIC_SIGNALS.filter(({ extraArm }) => !extraArm);
    signals.forEach((signal, i) => {
      for (const other of signals.slice(i + 1)) {
        expect(Math.hypot(signal.x - other.x, signal.z - other.z), `${signal.id} / ${other.id}`).toBeGreaterThan(20);
      }
    });
  });

  it('never lets both roads go', () => {
    for (let time = 0; time < 24; time += 0.5) {
      const colours = [signalColorForAxis(time, 'a'), signalColorForAxis(time, 'b')];
      expect(colours.filter((colour) => colour === 'red')).toHaveLength(1);
    }
    expect(['a-green', 'a-yellow', 'b-green', 'b-yellow']).toEqual([0, 10, 12, 22].map((time) => signalStateAt(time)));
  });

  it('wraps negative time and applies offsets', () => {
    expect(signalStateAt(-1)).toBe('b-yellow');
    expect(signalStateAt(0, 12)).toBe('b-green');
    expect(signalStateAt(24)).toBe(signalStateAt(0));
  });
});

describe('farmland on the airport road', () => {
  const pieces = farmland.fields.flatMap((field) => fieldPlots(field).map((plot) => ({ ...plot, name: `${field.crop} ${field.side} ${field.from}` })));

  it('has fields on both sides', () => {
    for (const side of ['north', 'south']) expect(farmland.fields.filter((field) => field.side === side).length).toBeGreaterThan(2);
  });

  it('keeps the fields off the roads, the shore, the houses and each other', () => {
    for (const plot of pieces) {
      expect(plotIsFree(plot, { shore: 40 }), plot.name).toBe(true);
      for (const house of [...CITY_BLOCKS, ...CITY_SHOPS]) if (plotsOverlap(plot, house)) expect.fail(`${plot.name} has a house at ${house.x}, ${house.z}`);
      for (const site of SITE_PLOTS) expect(plotsOverlap(plot, site), `${plot.name} / ${site.id}`).toBe(false);
      for (const other of pieces) if (other.name !== plot.name) expect(plotsOverlap(plot, other), `${plot.name} / ${other.name}`).toBe(false);
    }
  });
});

describe('Soli-Pompeiopolis', () => {
  it('is reached by a road that passes its gate and joins the streets at both ends', () => {
    const road = roadById('soli-yolu');
    const gate = toWorld(landmarkPosition('soli'), 0, 56);
    expect(road.path.project(gate.x, gate.z).distance).toBeLessThan(20);
    for (const [x, z] of ends(road.path)) {
      expect(Math.min(...ROADS.filter((other) => other !== road).map((other) => other.path.project(x, z).distance))).toBeLessThan(1);
    }
  });
});
