/** The grounds of İçel Anadolu Lisesi: paths, pitch, sports hall and the students on the pitch. */
import { describe, expect, it } from 'vitest';
import { sites } from '../../src/data/city';
import { pitchPlayers } from '../../src/entities/people/pitchPlayers';
import { CANTEEN, FRONT, HALL, PATHS, PITCH, WINGS, type GroundRect } from '../../src/world/items/icelLisesiGrounds';
import { SOCCER_FIELD_SIZE } from '../../src/world/items/soccerField';
import { toLocal } from '../../src/world/plots';

const rect = ({ x, z, width, depth }: { x: number; z: number; width: number; depth: number }): GroundRect =>
  ({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 });
const overlap = (a: GroundRect, b: GroundRect): boolean => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
const touch = (a: GroundRect, b: GroundRect): boolean => a.minX <= b.maxX && b.minX <= a.maxX && a.minZ <= b.maxZ && b.minZ <= a.maxZ;
/** The pitch is turned a quarter, so its length lies along Z. */
const pitch = rect({ ...PITCH, width: SOCCER_FIELD_SIZE.depth, depth: PITCH.length });
const obstacles = [...WINGS.map(rect), rect(HALL), rect(CANTEEN), pitch];
const school = sites.find(({ type }) => type === 'icelLisesi');
if (!school) throw new Error('no school');
const at = { x: school.x, z: school.z, rotY: (school.rotDeg * Math.PI) / 180 };

describe('İçel Anadolu Lisesi', () => {
  it('has paths that never run into a building or the pitch, and all hang together', () => {
    for (const path of PATHS) expect(obstacles.filter((obstacle) => overlap(path, obstacle)), JSON.stringify(path)).toEqual([]);
    const reached = new Set([PATHS[0]]);
    for (const from of reached) for (const path of PATHS) if (touch(from, path)) reached.add(path);
    expect(reached.size).toBe(PATHS.length);
  });

  it('keeps the pitch and the smaller sports hall apart and inside the walls', () => {
    const [minX, minZ, maxX, maxZ] = school.plot;
    expect(FRONT).toBe(maxZ - 1);
    for (const [i, a] of obstacles.entries()) {
      expect(a.minX > minX + 1 && a.maxX < maxX - 1 && a.minZ > minZ + 1 && a.maxZ < maxZ - 1).toBe(true);
      // The wings of the school are one building
      for (const b of obstacles.slice(Math.max(i + 1, WINGS.length))) expect(overlap(a, b)).toBe(false);
    }
    expect(HALL.width * HALL.depth).toBeLessThan(SOCCER_FIELD_SIZE.depth * PITCH.length);
  });

  it('has a few students on the pitch, who stay between the lines and out of each other’s way', () => {
    for (let time = 0; time < 60; time += 0.25) {
      const players = pitchPlayers(at, time).map(({ x, z }) => toLocal(at, x, z));
      expect(players.length).toBeGreaterThanOrEqual(5);
      players.forEach((a, i) => {
        expect(a.x > pitch.minX + 3 && a.x < pitch.maxX - 3 && a.z > pitch.minZ + 3 && a.z < pitch.maxZ - 3).toBe(true);
        for (const b of players.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1);
      });
    }
    expect(pitchPlayers({ x: at.x + 500, z: at.z }, 0)).toEqual([]);
  });
});
