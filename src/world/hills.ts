/** The slopes around the two villages, as a grid of heights that the picture and the walkers share. No Three.js here. */
import { villages } from '../data/city';
import type { HillsData } from '../data/city/villageTypes';
import { LANDMARK_PLOTS, SITE_PLOTS } from './layout';
import { plotDistance, toLocal } from './plots';
import { COAST, ROADS } from './roadNetwork';

/** Metres between two points of the grid. */
export const HILL_STEP = 10;
/** Level ground is kept a little below the street, so that the painted ground covers it. */
const BELOW = -0.6;

export interface Hills {
  data: HillsData;
  columns: number;
  rows: number;
  /** Row by row from north-west to south-east. */
  heights: Float32Array;
}

const smoothstep = (from: number, to: number, value: number): number => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const lattice = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Smooth noise from 0 to 1. */
function noise(x: number, z: number): number {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [smoothstep(0, 1, x - i), smoothstep(0, 1, z - j)];
  const [north, south] = [j, j + 1].map((row) => lattice(i, row) * (1 - u) + lattice(i + 1, row) * u);
  return north * (1 - v) + south * v;
}

/** Position in the ellipse of the table mountain: 1 on its edge. */
export function mesaReach({ mesa }: HillsData, x: number, z: number): number {
  if (!mesa) return Infinity;
  const local = toLocal({ x: mesa.x, z: mesa.z, rotY: (mesa.rotDeg * Math.PI) / 180 }, x, z);
  return Math.hypot(local.x / mesa.radiusX, local.z / mesa.radiusZ);
}

/** Rises from 0 to 1 over `width` metres, or 1 all along an edge without a slope. */
const edge = (distance: number, width: number): number => (width > 0 ? smoothstep(0, width, distance) : 1);

function createHills(data: HillsData): Hills {
  const { minX, maxX, minZ, maxZ, fade, height, flat, ramp, mesa } = data;
  const columns = Math.round((maxX - minX) / HILL_STEP) + 1;
  const rows = Math.round((maxZ - minZ) / HILL_STEP) + 1;
  const heights = new Float32Array(columns * rows);
  const roads = ROADS.filter(({ path }) => path.points.some(([x, z]) => x > minX - 200 && x < maxX + 200 && z > minZ - 200 && z < maxZ + 200));
  // Squares and castles need level ground too, but for the ruin on top of the table mountain
  const plots = [...LANDMARK_PLOTS, ...SITE_PLOTS].filter(({ x, z }) => x > minX && x < maxX && z > minZ && z < maxZ && mesaReach(data, x, z) > 1);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = minX + column * HILL_STEP;
      const z = minZ + row * HILL_STEP;
      let fromRoad = Infinity;
      for (const road of roads) fromRoad = Math.min(fromRoad, road.path.project(x, z).distance - road.width / 2 - road.walk);
      for (const plot of plots) fromRoad = Math.min(fromRoad, plotDistance(plot, x, z) + flat - 14);
      const rim = edge(x - minX, fade.west) * edge(maxX - x, fade.east) * edge(z - minZ, fade.north) * edge(maxZ - z, fade.south);
      const inland = smoothstep(70, 210, -COAST.project(x, z).offset);
      const rise = smoothstep(flat, flat + ramp, fromRoad) * rim * inland;
      let h = rise * height * (0.45 + 0.75 * noise(x / 150 + 3, z / 150 + 9)) + smoothstep(flat, flat + 60, fromRoad) * rim * inland * 5 * noise(x / 38, z / 38);
      if (mesa) {
        const reach = mesaReach(data, x, z) + (noise(x / 26, z / 26) - 0.5) * 0.16;
        // The slopes around it stay low, so that the rock stands out
        h *= 0.3 + 0.7 * smoothstep(1.2, 3, reach);
        // Scree at the foot, then the cliff, level on top
        h += (1 - smoothstep(1.05, 1.55, reach)) * 11;
        const wall = 1 - smoothstep(0.95, 1.04, reach);
        h = h * (1 - wall) + (mesa.height + 12 + noise(x / 50, z / 50) * 2) * wall;
      }
      heights[row * columns + column] = h < 0.05 ? BELOW : h;
    }
  }
  return { data, columns, rows, heights };
}

export const HILLS: readonly Hills[] = villages.hills.map(createHills);

/** Height of the ground at a point; 0 wherever there are no hills. */
export function hillHeightAt(x: number, z: number): number {
  for (const { data, columns, rows, heights } of HILLS) {
    const across = (x - data.minX) / HILL_STEP;
    const down = (z - data.minZ) / HILL_STEP;
    if (across < 0 || down < 0 || across >= columns - 1 || down >= rows - 1) continue;
    const [column, row] = [Math.floor(across), Math.floor(down)];
    const [u, v] = [across - column, down - row];
    const at = row * columns + column;
    const [a, b, c, d] = [heights[at], heights[at + 1], heights[at + columns], heights[at + columns + 1]];
    // The same two triangles as in the picture, see `build/hills.ts`
    const h = u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
    return Math.max(0, h);
  }
  return 0;
}
