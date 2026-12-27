/** Which houses stand where in Kızkalesi and Çamlıyayla, and the trees on the hills around. Always the same. No Three.js here. */
import { props, villages } from '../data/city';
import type { NamedHouseData, VillageData } from '../data/city/villageTypes';
import { PlotIndex, seeded, streetPlot } from './cityBlocks';
import { GRILL_HOUSE, GRILL_PLOT } from './grillGarden';
import { HILLS, hillHeightAt, mesaReach } from './hills';
import { LANDMARK_PLOTS, OPEN_GROUNDS, resolvePlacement, SITE_PLOTS } from './layout';
import { plotCorners, type Plot } from './plots';
import { COAST, plotIsFree, roadById, roadsNear, type Road } from './roadNetwork';
import type { TreeSpecies } from './trees';

/** The kinds of house that repeat. Measures are those of the walls; roofs and balconies stand out. */
export interface HouseStyle {
  width: number;
  depth: number;
  floors: number;
  wall: string;
  accent: string;
  /** Mountain houses: rubble stone below, boards above, tiles or metal sheets on top. */
  lower?: 'stone' | 'plaster';
  upper?: 'plaster' | 'boards';
  roof?: 'tiles' | 'metal' | 'redMetal';
  gable?: boolean;
}

const MOUNTAIN: readonly HouseStyle[] = [
  { width: 10.5, depth: 8.5, floors: 2, wall: '#f4efe2', accent: '#7a4a26', lower: 'stone', upper: 'plaster', roof: 'tiles' },
  { width: 9, depth: 7.5, floors: 2, wall: '#8c7a66', accent: '#5c432c', lower: 'stone', upper: 'boards', roof: 'metal', gable: true },
  { width: 11.5, depth: 9, floors: 2, wall: '#efc95f', accent: '#8b3b26', lower: 'plaster', upper: 'plaster', roof: 'metal' },
  { width: 9.5, depth: 7.5, floors: 1, wall: '#e9dcc2', accent: '#3f6b57', lower: 'stone', upper: 'plaster', roof: 'tiles', gable: true },
  { width: 12, depth: 9, floors: 2, wall: '#f7f5ee', accent: '#9c3a2c', lower: 'plaster', upper: 'plaster', roof: 'redMetal' },
  { width: 10, depth: 8, floors: 2, wall: '#d98a4e', accent: '#5b3a22', lower: 'stone', upper: 'plaster', roof: 'metal', gable: true },
  { width: 8.5, depth: 7, floors: 1, wall: '#7d6b58', accent: '#4f3a27', lower: 'stone', upper: 'boards', roof: 'metal', gable: true },
  { width: 11, depth: 8.5, floors: 2, wall: '#cfe0cf', accent: '#7a4a26', lower: 'plaster', upper: 'plaster', roof: 'tiles' },
];
const SEASIDE: readonly HouseStyle[] = [
  { width: 14, depth: 11, floors: 3, wall: '#f6f2e8', accent: '#2a76a8' },
  { width: 12, depth: 10, floors: 2, wall: '#f3ddb8', accent: '#a9543a' },
  { width: 17, depth: 12, floors: 4, wall: '#ffffff', accent: '#3a8c8c' },
  { width: 13, depth: 10.5, floors: 3, wall: '#f0cfa8', accent: '#7a4a26' },
  { width: 15, depth: 11, floors: 3, wall: '#e4ecf0', accent: '#25547d' },
  { width: 12.5, depth: 11, floors: 2, wall: '#f7ecd6', accent: '#c4532f' },
];

export interface VillageHouse extends Plot {
  village: VillageData['id'];
  mountain: boolean;
  look: HouseStyle;
  named?: NamedHouseData;
  /** Height of its ground floor on a slope. */
  y: number;
  /** Free ground that belongs to it, in front and beside. */
  seed: number;
}

const HOTEL = { width: 25, depth: 14 };
const SHOP = { seaside: { width: 13, depth: 10.5 }, mountain: { width: 11.5, depth: 9.5 } };
/** Balconies and eaves reach this far beyond the walls. */
const EAVES = 1.6;

const index = new PlotIndex();
for (const plot of [...LANDMARK_PLOTS, ...SITE_PLOTS]) index.add({ ...plot, width: plot.width + 4, depth: plot.depth + 4 });
for (const plot of OPEN_GROUNDS) index.add(plot);
/** A cart with its seller, and the heaps of melons beside it. */
for (const stand of props.foodStands) index.add({ ...resolvePlacement(stand), width: 6.4, depth: 2.8 });

/** The beach begins this far from the water. */
const SHORE = villages.beach.depth + 2;
const fits = (plot: Plot, gap: number): boolean => plotIsFree(plot, { gap: 0.4, shore: SHORE }) && index.isFree(plot, gap);

/** Ground around the villages on which nothing is built, at least `gap` metres from everything that is. */
export const isOpenGround = (x: number, z: number, gap: number): boolean => index.isFree({ x, z, width: 0.2, depth: 0.2, rotY: 0 }, gap);

/** The floor lies level with the highest corner; the plinth reaches down to the lowest. */
const floorHeight = (plot: Plot): number => Math.max(0, ...plotCorners(plot).map(({ x, z }) => hillHeightAt(x, z)));
const steepness = (plot: Plot): number => {
  const heights = plotCorners(plot).map(({ x, z }) => hillHeightAt(x, z));
  return Math.max(...heights) - Math.min(...heights);
};

function nameHouse(village: VillageData, named: NamedHouseData, seed: number): VillageHouse {
  const mountain = village.style === 'mountain';
  const { width, depth } = named.kind === 'hotel' ? HOTEL : named.kind === 'restaurant' ? GRILL_PLOT : SHOP[village.style];
  const road = roadById(named.road);
  let best: { plot: Plot; distance: number } | null = null;
  for (let s = width / 2; s < road.path.length - width / 2; s += 1) {
    for (const side of [1, -1] as const) {
      const plot = streetPlot(road, s, side, width, depth, 1.2);
      const distance = Math.hypot(plot.x - named.x, plot.z - named.z);
      if ((!best || distance < best.distance) && fits(plot, 2)) best = { plot, distance };
    }
  }
  if (!best || best.distance > 40) throw new Error(`No room for "${named.name}" on ${named.road}.`);
  index.add(best.plot);
  // The garden of the restaurant is part of its plot, but not of its house
  const walls = named.kind === 'restaurant' ? GRILL_HOUSE : { width, depth };
  const look: HouseStyle = {
    ...(mountain ? MOUNTAIN[seed % 2 === 0 ? 0 : 7] : SEASIDE[0]), width: walls.width, depth: walls.depth, wall: named.wall, accent: named.accent, floors: named.floors ?? 2,
  };
  return { ...best.plot, village: village.id, mountain, look, named, y: floorHeight(best.plot), seed };
}

function lineRoad(village: VillageData, road: Road, row: number, seedBase: number): VillageHouse[] {
  const mountain = village.style === 'mountain';
  const styles = mountain ? MOUNTAIN : SEASIDE;
  const houses: VillageHouse[] = [];
  for (const side of [1, -1] as const) {
    for (let s = 8, i = 0; s < road.path.length - 8; i++) {
      const seed = seedBase + i * 2 + (side + 1) / 2;
      const look = styles[Math.floor(seeded(seed) * styles.length)];
      const setback = row * 25 + (mountain ? 2.5 + seeded(seed + 0.2) * 6 : 1.4 + seeded(seed + 0.2) * 1.5);
      const plot = streetPlot(road, s + look.width / 2, side, look.width, look.depth, setback);
      const room = { ...plot, width: plot.width + EAVES, depth: plot.depth + EAVES * 2 };
      if (!fits(room, mountain ? 3 : 1.5) || steepness(plot) > 4.5) {
        s += 5;
        continue;
      }
      index.add(room);
      houses.push({ ...plot, village: village.id, mountain, look, y: floorHeight(plot), seed });
      s += look.width + (mountain ? 9 + seeded(seed + 0.6) * 20 : 3 + seeded(seed + 0.6) * 5);
    }
  }
  return houses;
}

export const VILLAGE_HOUSES: readonly VillageHouse[] = villages.villages.flatMap((village, v) => {
  const houses = village.named.map((named, i) => nameHouse(village, named, i));
  for (let row = 0; row < village.rows; row++) {
    village.roads.forEach((id, r) => houses.push(...lineRoad(village, roadById(id), row, v * 9001 + row * 3001 + r * 401)));
  }
  return houses;
});

export interface HillTree {
  species: TreeSpecies;
  x: number;
  y: number;
  z: number;
  scale: number;
}

/** Stands of trees that take turns over the hills. */
const COVER: Record<'forest' | 'maquis', ReadonlyArray<readonly TreeSpecies[]>> = {
  // Red pine, umbrella pine and juniper; a red pine has two to three times the triangles of the others
  forest: [['pine', 'cypress'], ['stone-pine', 'cypress'], ['pine', 'stone-pine']],
  maquis: [['oleander', 'pine', 'oleander', 'oak', 'oleander']],
};
/** Size of a stand: that of the cells in which `instanceTrees` draws trees together, so that few species share a cell. */
const STAND = 165;

const FOREST: readonly HillTree[] = HILLS.flatMap(({ data }, h) => {
  const stands = COVER[data.cover];
  const trees: HillTree[] = [];
  for (let i = 0; i < data.trees * 3 && trees.length < data.trees; i++) {
    const seed = h * 50_000 + i * 3;
    const x = data.minX + 20 + seeded(seed + 0.1) * (data.maxX - data.minX - 40);
    const z = data.minZ + 20 + seeded(seed + 0.2) * (data.maxZ - data.minZ - 40);
    if (COAST.project(x, z).offset > -45) continue;
    if ([...roadsNear(x, z)].some((road) => road.path.project(x, z).distance < road.width / 2 + road.walk + 4)) continue;
    if (Math.abs(mesaReach(data, x, z) - 1) < 0.13) continue;
    if (!index.isFree({ x, z, width: 1, depth: 1, rotY: 0 }, 2.5)) continue;
    const size = seeded(seed + 0.3);
    const species = stands[Math.floor(seeded(Math.floor(x / STAND) * 17 + Math.floor(z / STAND) * 5 + 0.7) * stands.length)];
    trees.push({ species: species[Math.floor(seeded(seed + 0.4) * species.length)], x, y: hillHeightAt(x, z), z, scale: 0.75 + size * 0.5 });
  }
  return trees;
});

const GARDEN: readonly TreeSpecies[] = ['oak', 'cypress', 'stone-pine', 'oak', 'cypress'];
/** Garden trees keep this far from each other and from the forest. */
const APART = 5;

/** Trees behind and between the houses, up to 75 metres from the streets of the village. */
function plantGardens(village: VillageData, v: number): HillTree[] {
  const wanted = village.gardenTrees ?? 0;
  const roads = village.roads.map(roadById);
  const total = roads.reduce((sum, { path }) => sum + path.length, 0);
  const trees: HillTree[] = [];
  for (let i = 0; i < wanted * 6 && trees.length < wanted; i++) {
    const seed = 200_000 + v * 50_000 + i * 3;
    let s = seeded(seed + 0.1) * total;
    const road = roads.find(({ path }) => (s -= path.length) < 0) ?? roads[0];
    const side = seeded(seed + 0.2) < 0.5 ? -1 : 1;
    const { x, z } = road.path.beside(s + road.path.length, side * (road.width / 2 + road.walk + 3 + seeded(seed + 0.3) * 65));
    if ([...roadsNear(x, z)].some((near) => near.path.project(x, z).distance < near.width / 2 + near.walk + 2.5)) continue;
    if (!index.isFree({ x, z, width: 1, depth: 1, rotY: 0 }, 2.5)) continue;
    if ([FOREST, trees].some((others) => others.some((tree) => Math.hypot(tree.x - x, tree.z - z) < APART))) continue;
    trees.push({ species: GARDEN[Math.floor(seeded(seed + 0.4) * GARDEN.length)], x, y: hillHeightAt(x, z), z, scale: 0.7 + seeded(seed + 0.5) * 0.45 });
  }
  return trees;
}

export const HILL_TREES: readonly HillTree[] = [...FOREST, ...villages.villages.flatMap(plantGardens)];
