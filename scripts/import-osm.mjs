/**
 * Rebuild src/data/city/network.json from OpenStreetMap: the main roads, a
 * thinned set of real side streets, the coastline, Müftü Deresi and the
 * positions of the landmarks. The game only reads the JSON.
 *
 * Usage: npm run import:osm [-- --input saved.json] [--save saved.json]
 *        npm run import:osm -- --added   only redo the ADDED_STREETS, COAST_WEST, the PLACES and the labels of the main roads, nothing is downloaded
 * Data © OpenStreetMap contributors, ODbL 1.0.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fromMetres, MAP_SCALE, project } from '../src/world/geo.ts';
import { toLocal, toWorld } from '../src/world/plots.ts';
import { MAIN_ROADS, EXTRA_ROADS, KEEP_STREETS, LONGER_STREETS, ADDED_STREETS, COAST_GUIDE, COAST_ROADS, COAST_WEST, COAST_WEST_LENGTH, RIVER_GUIDE, RIVER_NORTH, PLACES } from './osm-guides.mjs';

const ENDPOINT = 'https://overpass-api.de/api/interpreter';
const NORTH = 36.835;
const LONGER_NAMES = LONGER_STREETS.map(({ name }) => name).join('|');
const QUERY = `[out:json][timeout:55][bbox:36.735,34.53,${NORTH},34.665];
(way["highway"~"^(trunk|primary|secondary|tertiary|residential|unclassified|pedestrian)$"];
way["natural"="coastline"];way["waterway"]["name"~"Efrenk|Müftü"];
way["highway"]["name"~"^(${LONGER_NAMES})$"](${NORTH},34.53,36.86,34.665););out tags geom;`;
const OUTPUT = new URL('../src/data/city/network.json', import.meta.url);

const option = (name) => {
  const index = process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index + 1];
};

async function download() {
  for (const wait of [0, 15, 30, 60]) {
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'User-Agent': 'osm-import/1.0' },
      body: new URLSearchParams({ data: QUERY }),
    });
    if (response.ok) return response.text();
    console.warn(`Overpass answered ${response.status}, trying again later`);
  }
  throw new Error('Overpass is not available; try again in a few minutes.');
}

// --- Polyline helpers -------------------------------------------------------

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const lengthOf = (line) => line.slice(1).reduce((sum, p, i) => sum + dist(line[i], p), 0);

function resample(line, step) {
  const count = Math.max(1, Math.round(lengthOf(line) / step));
  const spacing = lengthOf(line) / count;
  const points = [line[0]];
  let walked = 0;
  for (let i = 1; i < line.length; i++) {
    const segment = dist(line[i - 1], line[i]);
    while (points.length < count && points.length * spacing <= walked + segment) {
      points.push(lerp(line[i - 1], line[i], (points.length * spacing - walked) / segment));
    }
    walked += segment;
  }
  points.push(line.at(-1));
  return points;
}

function closest(line, point) {
  let best = { distance: Infinity };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const at = lerp(a, b, t);
    const distance = dist(at, point);
    if (distance < best.distance) best = { distance, point: at, heading: Math.atan2(dz, dx) };
  }
  return best;
}

function simplify(line, tolerance) {
  if (line.length < 3) return line;
  const chord = [line[0], line.at(-1)];
  let worst = 0;
  let index = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const { distance } = closest(chord, line[i]);
    if (distance > worst) [worst, index] = [distance, i];
  }
  if (worst <= tolerance) return chord;
  return [...simplify(line.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(line.slice(index), tolerance)];
}

/** Moving average with fixed ends. */
function smooth(line, passes) {
  let result = line;
  for (let i = 0; i < passes; i++) {
    result = result.map((p, k) =>
      k === 0 || k === result.length - 1
        ? p
        : [0, 1].map((axis) => (result[k - 1][axis] + 2 * p[axis] + result[k + 1][axis]) / 4)
    );
  }
  return result;
}

const headingGap = (a, b) => {
  const gap = Math.abs(a - b) % Math.PI;
  return Math.min(gap, Math.PI - gap);
};
const round = (line) => line.map((p) => p.map((v) => Math.round(v * 10) / 10));

const labelOf = (name) => name.replace(/ Sokak$/, ' Sk.').replace(/ (Caddesi|Cad\.)$/, ' Cd.');

/** Join the streets of the guides that are not taken from OSM to the others. */
function addStreets(roads) {
  for (const { startOn, endOn, replaces, points, ...road } of ADDED_STREETS) {
    /** The spot on the street of that name, which may come in several pieces, closest to a point. */
    const joint = (name, point) => {
      const [hit] = roads.filter(({ label }) => label === labelOf(name)).map((street) => closest(street.points, point)).sort((a, b) => a.distance - b.distance);
      if (!hit || hit.distance > 30) throw new Error(`"${road.label}" does not reach "${name}".`);
      return hit.point;
    };
    const line = [joint(startOn, points[0]), ...points.slice(1, -1), endOn ? joint(endOn, points.at(-1)) : points.at(-1)];
    const street = { ...road, points: round(simplify(smooth(resample(line, 8), 4), 0.3)) };
    // The order of the roads decides which houses stand along each of them, so a street that grows keeps its place
    const place = replaces ? roads.findIndex(({ id, label, points: [first] }) => id === road.id || (label === replaces && closest(line, first).distance < 10)) : -1;
    if (place < 0) roads.push(street);
    else roads[place] = street;
  }
}

/** The shore with the hand-drawn stretch in the west in front of it. */
function withWest(coast) {
  const line = simplify(smooth(resample([...COAST_WEST, coast[0]], 14), 4), 0.4);
  // Lengthen or shorten the far end, which nobody gets to see up close
  const [first, second] = line;
  const share = (dist(first, second) + COAST_WEST_LENGTH - lengthOf(line)) / dist(first, second);
  if (share < 0.2) throw new Error('COAST_WEST is too long.');
  return [...round([lerp(second, first, share), ...line.slice(1, -1)]), ...coast];
}

const placesOnMap = () => Object.fromEntries(Object.entries(PLACES).map(([id, [x, z]]) => [id, round([fromMetres(x, z)])[0]]));

async function save(network) {
  const line = (value) => JSON.stringify(value);
  const { roads } = network;
  await writeFile(
    OUTPUT,
    `{\n  "source": ${line(network.source)},\n  "roads": [\n${roads.map((road) => `    ${line(road)}`).join(',\n')}\n  ],\n` +
      `  "coast": ${line(network.coast)},\n  "river": ${line(network.river)},\n  "places": ${JSON.stringify(network.places, null, 2).replace(/\n\s+(-?\d[\d.]*,?)/g, ' $1').replace(/\n\s+\]/g, ' ]').replace(/\n/g, '\n  ')}\n}\n`
  );
  console.log(`${roads.length} roads, ${Math.round(roads.reduce((sum, road) => sum + lengthOf(road.points), 0) / 1000)} km`);
}

// --- Import -----------------------------------------------------------------

// Every imported line stays as it is, whatever has changed in OSM since
if (process.argv.includes('--added')) {
  const network = JSON.parse(await readFile(OUTPUT, 'utf8'));
  const added = new Set(ADDED_STREETS.filter(({ replaces }) => !replaces).map(({ id }) => id));
  network.roads = network.roads.filter(({ id }) => !added.has(id));
  for (const { id, name, label = name } of MAIN_ROADS) network.roads.find((road) => road.id === id).label = label;
  addStreets(network.roads);
  const west = COAST_GUIDE[0][0] / MAP_SCALE - 0.1;
  network.coast = withWest(network.coast.filter(([x]) => x > west));
  network.places = placesOnMap();
  await save(network);
  process.exit();
}

const input = option('--input');
const text = input ? await readFile(input, 'utf8') : await download();
if (option('--save')) await writeFile(option('--save'), text);
const ways = JSON.parse(text).elements.map(({ tags, geometry }) => ({
  tags: tags ?? {},
  line: geometry.map(({ lat, lon }) => project(lat, lon)),
  inTown: geometry.some(({ lat }) => lat <= NORTH),
}));
const highways = ways.filter(({ tags }) => tags.highway);

/** Centre line between the carriageways: the mean of every crossing of a perpendicular. */
function centreLine(guide, name) {
  const lines = highways.filter(({ tags }) => tags.name === name).map(({ line }) => line);
  if (!lines.length) throw new Error(`OpenStreetMap has no road called "${name}".`);
  const samples = resample(guide.map(([x, z]) => fromMetres(x, z)), 12);
  const reach = 16;
  let found = 0;
  const centred = samples.map((p, i) => {
    const before = samples[Math.max(0, i - 1)];
    const after = samples[Math.min(samples.length - 1, i + 1)];
    const heading = Math.atan2(after[1] - before[1], after[0] - before[0]);
    const normal = [-Math.sin(heading), Math.cos(heading)];
    const hits = [];
    for (const line of lines) {
      for (let k = 1; k < line.length; k++) {
        const [a, b] = [line[k - 1], line[k]];
        if (headingGap(Math.atan2(b[1] - a[1], b[0] - a[0]), heading) > 0.7) continue;
        const along = (q) => (q[0] - p[0]) * Math.cos(heading) + (q[1] - p[1]) * Math.sin(heading);
        const [u, v] = [along(a), along(b)];
        if (u * v > 0 || u === v) continue;
        const hit = lerp(a, b, u / (u - v));
        const offset = (hit[0] - p[0]) * normal[0] + (hit[1] - p[1]) * normal[1];
        if (Math.abs(offset) < reach) hits.push(offset);
      }
    }
    if (!hits.length) return p;
    found++;
    const middle = (Math.min(...hits) + Math.max(...hits)) / 2;
    return [p[0] + normal[0] * middle, p[1] + normal[1] * middle];
  });
  console.log(`${name}: ${Math.round((found / samples.length) * 100)}% of the guide found in OSM`);
  return centred;
}

const roads = [];
const roadById = (id) => roads.find((road) => road.id === id);
/** Join an end of a line to the closest point of another road. */
const joinEnd = (line, target, atStart) => {
  const end = atStart ? line[0] : line.at(-1);
  const { point } = closest(target, end);
  return atStart ? [point, ...line] : [...line, point];
};
for (const { name, id, label, guide, startOn, endOn, ...shape } of MAIN_ROADS) {
  let line = smooth(centreLine(guide, name), 6);
  if (startOn) line = joinEnd(line.slice(1), roadById(startOn).points, true);
  if (endOn) line = joinEnd(line.slice(0, -1), roadById(endOn).points, false);
  roads.push({ id, label: label ?? name, main: true, ...shape, points: round(simplify(line, 0.4)) });
}

for (const { startsAt, points, ...road } of EXTRA_ROADS) {
  roads.push({ ...road, points: [roadById(startsAt).points.at(-1), ...points] });
}

/** Ground taken by landmarks and public buildings; side streets go around it. */
const city = (name) => new URL(`../src/data/city/${name}.json`, import.meta.url);
const landmarks = JSON.parse(await readFile(city('landmarks'), 'utf8'));
const { places: publicPlaces = [] } = JSON.parse(await readFile(city('sites'), 'utf8'));
const reserved = [...Object.values(landmarks), ...publicPlaces].filter(({ plot }) => plot)
  .map(({ x, z, rotDeg = 0, plot }) => ({ x, z, rotY: (rotDeg * Math.PI) / 180, plot }));
const isReserved = (x, z, margin) =>
  reserved.some((place) => {
    const local = toLocal(place, x, z);
    const [minX, minZ, maxX, maxZ] = place.plot;
    return local.x > minX - margin && local.x < maxX + margin && local.z > minZ - margin && local.z < maxZ + margin;
  });
const seawardOfCoastRoad = ([x, z]) =>
  COAST_ROADS.some((id) => {
    const { distance, point, heading } = closest(roadById(id).points, [x, z]);
    return distance < 400 && (z - point[1]) * Math.cos(heading) - (x - point[0]) * Math.sin(heading) > 2 && x > -1560 && z > -1150;
  });

// --- Side streets -----------------------------------------------------------

/** Join ways of one street that meet end to end. */
function chains(lines) {
  const open = lines.map((line) => [...line]);
  for (let merged = true; merged; ) {
    merged = false;
    for (let i = 0; i < open.length && !merged; i++) {
      for (let j = i + 1; j < open.length && !merged; j++) {
        for (const [a, b] of [[open[i], open[j]], [open[i].toReversed(), open[j]], [open[i], open[j].toReversed()], [open[j], open[i]]]) {
          if (dist(a.at(-1), b[0]) > 0.5) continue;
          open[i] = [...a, ...b.slice(1)];
          open.splice(j, 1);
          merged = true;
          break;
        }
      }
    }
  }
  return open;
}

const BLOCK = 58; // least distance between parallel streets
const mainNames = new Set(MAIN_ROADS.map(({ name }) => name));
const byName = new Map();
for (const { tags, line, inTown } of highways) {
  if (!inTown || !tags.name || mainNames.has(tags.name) || tags.highway === 'pedestrian') continue;
  const street = byName.get(tags.name) ?? { rank: 0, lines: [] };
  street.rank = Math.max(street.rank, { primary: 3, secondary: 3, tertiary: 2, unclassified: 1 }[tags.highway] ?? 0);
  street.lines.push(line);
  byName.set(tags.name, street);
}
const candidates = [...byName].flatMap(([name, { rank, lines }]) =>
  chains(lines).map((line) => ({ name, rank, line, length: lengthOf(line) }))
);
for (const street of candidates) if (KEEP_STREETS.includes(street.name)) street.rank = 4;
candidates.sort((a, b) => b.rank - a.rank || b.length - a.length);

const nearestRoad = (point, except) => {
  let best = { distance: Infinity };
  for (const road of roads) {
    if (road === except) continue;
    const hit = closest(road.points, point);
    if (hit.distance < best.distance) best = { ...hit, road };
  }
  return best;
};
for (const { name, rank, line, length } of candidates) {
  if (length < 70) continue;
  let samples = resample(smooth(resample(line, 12), 3), 12);
  // Keep the longest stretch that is neither beside a road already taken nor out of town.
  const clear = samples.map((p, i) => {
    const heading = Math.atan2(
      samples[Math.min(samples.length - 1, i + 1)][1] - samples[Math.max(0, i - 1)][1],
      samples[Math.min(samples.length - 1, i + 1)][0] - samples[Math.max(0, i - 1)][0]
    );
    if (isReserved(p[0], p[1], 9) || seawardOfCoastRoad(p)) return false;
    let outskirts = rank === 4 ? 0 : Infinity;
    for (const road of roads) {
      const hit = closest(road.points, p);
      if (road.main) outskirts = Math.min(outskirts, hit.distance);
      if (hit.distance < (rank === 4 ? 25 : BLOCK) && headingGap(hit.heading, heading) < 0.75) return false;
    }
    return outskirts < 330;
  });
  let best = [0, 0];
  for (let i = 0, start = 0; i <= clear.length; i++) {
    if (clear[i]) continue;
    if (i - start > best[1] - best[0]) best = [start, i];
    start = i + 1;
  }
  samples = samples.slice(...best);
  if (samples.length < 6) continue;
  for (const atStart of [true, false]) {
    const end = atStart ? samples[0] : samples.at(-1);
    const { distance, point } = nearestRoad(end);
    const middle = lerp(end, point ?? end, 0.5);
    if (isReserved(...middle, 6)) continue;
    if (distance > 1 && distance < 62) samples = atStart ? [point, ...samples] : [...samples, point];
  }
  const points = round(simplify(samples, 0.6));
  const joined = [points[0], points.at(-1)].some((end) => nearestRoad(end).distance < 1);
  if (!joined) continue;
  roads.push({
    id: `s-${roads.length}`, label: labelOf(name), main: false,
    width: rank >= 2 && rank < 4 ? 11 : 8.5, medianWidth: 0, lanes: 1, points,
  });
}

for (const { name, guide, ...shape } of LONGER_STREETS) {
  const longer = smooth(centreLine(guide, name), 3);
  const gapTo = (point) => dist(point, longer[0]);
  const nearest = (road) => Math.min(gapTo(road.points[0]), gapTo(road.points.at(-1)));
  const [street] = roads.filter(({ label }) => label === labelOf(name)).sort((a, b) => nearest(a) - nearest(b));
  if (!street || nearest(street) > 60) throw new Error(`The guide of "${name}" does not start where the street ends.`);
  const atStart = gapTo(street.points[0]) < gapTo(street.points.at(-1));
  const points = atStart ? street.points.toReversed() : street.points;
  const all = [...points, ...round(simplify(longer.filter((p) => dist(p, points.at(-1)) > 45), 0.6))];
  Object.assign(street, shape, { points: atStart ? all.toReversed() : all });
}

addStreets(roads);

// --- Coast, river and places --------------------------------------------------

const coastlines = ways.filter(({ tags }) => tags.natural === 'coastline').map(({ line }) => line);
const snapTo = (lines, p, reach) => {
  const hits = lines.map((line) => closest(line, p)).sort((a, b) => a.distance - b.distance);
  return hits[0].distance < reach ? hits[0].point : p;
};
/** Real-width promenade and park need this much room between coast road and sea. */
const SHORE = 60;
let coast = resample(COAST_GUIDE.map(([x, z]) => snapTo(coastlines, fromMetres(x, z), 12)), 14);
for (let pass = 0; pass < 4; pass++) {
  coast = coast.map((p) => {
    for (const id of COAST_ROADS) {
      const { distance, point, heading } = closest(roadById(id).points, p);
      // The coast roads run west to east with the sea on their right.
      const right = [-Math.sin(heading), Math.cos(heading)];
      const offset = (p[0] - point[0]) * right[0] + (p[1] - point[1]) * right[1];
      if (distance < 150 && offset < SHORE) {
        p = [p[0] + right[0] * (SHORE - offset), p[1] + right[1] * (SHORE - offset)];
      }
    }
    return p;
  });
  coast = resample(smooth(coast, 6), 14);
}

// Quays need a straight shore: `shore` is the local z of the waterline and half its length.
for (const { x, z, rotDeg, shore } of Object.values(landmarks)) {
  if (!shore) continue;
  const place = { x, z, rotY: (rotDeg * Math.PI) / 180 };
  const [line, half] = shore;
  coast = coast.map((p) => {
    const local = toLocal(place, ...p);
    const share = Math.min(1, Math.max(0, (half + 70 - Math.abs(local.x)) / 70));
    if (share === 0 || Math.abs(local.z - line) > 250) return p;
    const moved = toWorld(place, local.x, local.z + (line - local.z) * share * share * (3 - 2 * share));
    return [moved.x, moved.z];
  });
}

const waterways = ways.filter(({ tags }) => tags.waterway).map(({ line }) => line);
const riverAlong = (guide) => smooth(resample(guide.map(([x, z]) => fromMetres(x, z)), 12).map((p) => snapTo(waterways, p, 14)), 5);
const river = [...simplify(riverAlong(RIVER_NORTH), 0.4), ...simplify(riverAlong(RIVER_GUIDE), 0.4)];

const network = {
  source: '© OpenStreetMap contributors, ODbL 1.0 (scripts/import-osm.mjs)',
  roads,
  coast: withWest(round(simplify(coast, 0.4))),
  river: round(river),
  places: placesOnMap(),
};
await save(network);
