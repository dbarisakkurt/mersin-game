/** The wild plants of Çamlıyayla: grass, meadow flowers, shrubs, rocks and young trees between the houses. Always the same. No Three.js here. */
import { props, villages } from '../data/city';
import { seeded } from './cityBlocks';
import { hillHeightAt, HILLS, mesaReach } from './hills';
import { resolvePlacement } from './layout';
import { roadById, roadsNear, roundaboutAt } from './roadNetwork';
import { HILL_TREES, isOpenGround } from './villages';

export const HIGHLAND_KINDS = [
  'grass', 'dryGrass', 'daisy', 'poppy', 'mullein', 'fern', 'thyme', 'juniper', 'kermesOak', 'broom', 'rock', 'youngPine', 'youngOak', 'wildPear',
] as const;
export type HighlandKind = (typeof HIGHLAND_KINDS)[number];

export interface HighlandPlant {
  kind: HighlandKind;
  x: number;
  y: number;
  z: number;
  scale: number;
  turn: number;
}

/** Metres between two plants on average. */
const SPACING = 1.6;
/** How far from the streets of the village they grow; towards the edge they become fewer. */
export const HIGHLAND_REACH = 100;
const THINS_OUT = 30;

interface Habit {
  /** Share of all plants on ordinary ground. */
  share: number;
  /** Free room around it in metres. */
  room: number;
  scale: readonly [low: number, high: number];
}
export const HABITS: Record<HighlandKind, Habit> = {
  grass: { share: 0.42, room: 0.5, scale: [0.75, 1.5] },
  dryGrass: { share: 0.17, room: 0.5, scale: [0.75, 1.4] },
  daisy: { share: 0.09, room: 0.5, scale: [0.9, 1.5] },
  poppy: { share: 0.06, room: 0.5, scale: [0.9, 1.5] },
  mullein: { share: 0.02, room: 0.5, scale: [0.7, 1.25] },
  fern: { share: 0.05, room: 0.7, scale: [0.7, 1.3] },
  thyme: { share: 0.05, room: 0.6, scale: [0.7, 1.4] },
  juniper: { share: 0.015, room: 1.4, scale: [0.6, 1.5] },
  kermesOak: { share: 0.014, room: 1.5, scale: [0.6, 1.4] },
  broom: { share: 0.011, room: 1.2, scale: [0.7, 1.2] },
  rock: { share: 0.009, room: 1, scale: [0.4, 1.5] },
  youngPine: { share: 0.008, room: 2.2, scale: [0.6, 1.5] },
  youngOak: { share: 0.005, room: 2.4, scale: [0.7, 1.3] },
  wildPear: { share: 0.004, room: 2.4, scale: [0.8, 1.25] },
};
/** From this much free room on, a plant also keeps away from the big trees, the sellers and the signs. */
const WOODY_ROOM = 1;

const stands = [
  ...props.foodStands.map(resolvePlacement),
  ...villages.villages.flatMap(({ quoteSigns = [] }) => quoteSigns),
];

const treeCells = new Map<string, Array<{ x: number; z: number }>>();
const TREE_CELL = 10;
const cellOf = (value: number): number => Math.floor(value / TREE_CELL);
for (const { x, z } of HILL_TREES) {
  const key = `${cellOf(x)}:${cellOf(z)}`;
  treeCells.set(key, [...(treeCells.get(key) ?? []), { x, z }]);
}
function nearTree(x: number, z: number, distance: number): boolean {
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      if (treeCells.get(`${cellOf(x) + i}:${cellOf(z) + j}`)?.some((tree) => Math.hypot(tree.x - x, tree.z - z) < distance)) return true;
    }
  }
  return false;
}

/** Meadows and thickets: 0 to 1, changing over some twenty metres. */
const patch = (x: number, z: number): number =>
  0.5 + 0.25 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) + 0.25 * Math.cos(z * 0.13 + Math.sin(x * 0.05) * 2.4);

function pickKind(pick: number, patchiness: number): HighlandKind {
  // Flowers stand together in the open, shrubs and young trees in the thickets
  const weights = HIGHLAND_KINDS.map((kind): number => {
    const { share, room } = HABITS[kind];
    if (kind === 'daisy' || kind === 'poppy') return share * 2.2 * (1 - patchiness);
    return room >= WOODY_ROOM ? share * (0.35 + 1.6 * patchiness) : share;
  });
  let left = pick * weights.reduce((sum, weight) => sum + weight, 0);
  return HIGHLAND_KINDS.find((_, i) => (left -= weights[i]) < 0) ?? 'grass';
}

function plantHighland(): HighlandPlant[] {
  const plants: HighlandPlant[] = [];
  for (const village of villages.villages) {
    if (village.style !== 'mountain') continue;
    const paths = village.roads.map((id) => roadById(id).path);
    const points = paths.flatMap((path) => path.points);
    const [xs, zs] = [points.map(([x]) => x), points.map(([, z]) => z)];
    const [minX, maxX] = [Math.min(...xs) - HIGHLAND_REACH, Math.max(...xs) + HIGHLAND_REACH];
    const [minZ, maxZ] = [Math.min(...zs) - HIGHLAND_REACH, Math.max(...zs) + HIGHLAND_REACH];
    const columns = Math.ceil((maxX - minX) / SPACING);
    const rows = Math.ceil((maxZ - minZ) / SPACING);
    for (let i = 0; i < columns * rows; i++) {
      const seed = 700_000 + i * 7;
      const x = minX + ((i % columns) + seeded(seed + 0.1)) * SPACING;
      const z = minZ + (Math.floor(i / columns) + seeded(seed + 0.2)) * SPACING;
      const away = Math.min(...paths.map((path) => path.project(x, z).distance));
      if (away > HIGHLAND_REACH - THINS_OUT * seeded(seed + 0.3)) continue;
      const kind = pickKind(seeded(seed + 0.4), patch(x, z));
      const { room, scale: [low, high] } = HABITS[kind];
      const woody = room >= WOODY_ROOM;
      if (roundaboutAt(x, z, 4)) continue;
      if ([...roadsNear(x, z)].some((road) => road.path.project(x, z).distance < road.width / 2 + road.walk + room)) continue;
      if (!isOpenGround(x, z, room)) continue;
      if (stands.some((stand) => Math.hypot(stand.x - x, stand.z - z) < 4 + room)) continue;
      if (woody && nearTree(x, z, room + 1.2)) continue;
      // Nothing grows out of the cliff below the castle
      if (HILLS.some(({ data }) => Math.abs(mesaReach(data, x, z) - 1) < 0.13)) continue;
      plants.push({ kind, x, y: hillHeightAt(x, z), z, scale: low + (high - low) * seeded(seed + 0.5), turn: seeded(seed + 0.6) * Math.PI * 2 });
    }
  }
  return plants;
}

export const HIGHLAND_PLANTS: readonly HighlandPlant[] = plantHighland();
