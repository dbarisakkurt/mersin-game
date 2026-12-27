/** Where the sounds of the city come from, and how loud they arrive. No Web Audio here. */
import { props, sites } from '../data/city';
import type { SiteType } from '../data/city/types';
import { CITY_SHOPS } from '../world/cityBlocks';
import { CORNICHE, CORNICHE_STRIPS, landmarkPosition, onCorniche, resolvePlacement } from '../world/layout';
import { COAST } from '../world/roadNetwork';

export interface Place {
  x: number;
  z: number;
}

export type AmbientSound = 'waves' | 'gulls' | 'cicadas' | 'chatter' | 'children' | 'sizzle' | 'shipHorn';

const sitesOf = (...types: SiteType[]): Place[] => sites.filter(({ type }) => types.includes(type)).map(({ x, z }) => ({ x, z }));
const lawn = Array.from({ length: Math.floor((CORNICHE.end - CORNICHE.start) / 45) }, (_, i) => CORNICHE.start + 20 + i * 45)
  .filter((s) => onCorniche(s))
  .map((s) => COAST.beside(s, -CORNICHE_STRIPS.lawn.offset));

/** The places each sound comes from, and the distance at which it dies away. */
const SOURCES: Record<AmbientSound, { reach: number; places: readonly Place[] }> = {
  // The nearest point of the shore is worked out instead
  waves: { reach: 120, places: [] },
  gulls: { reach: 220, places: [] },
  cicadas: { reach: 70, places: [...lawn, ...sitesOf('park', 'courtPark', 'childrensPark')] },
  chatter: {
    reach: 42,
    places: [...props.teaGardens.map(resolvePlacement), ...CITY_SHOPS.filter(({ spec }) => spec.hasCafeTables), ...sitesOf('streetMarket', 'busTerminal')],
  },
  children: { reach: 75, places: [...props.playgrounds.map(resolvePlacement), ...sitesOf('park', 'courtPark', 'childrensPark', 'elementarySchool')] },
  sizzle: { reach: 18, places: [...props.foodStands.filter(({ type }) => type === 'tantuni' || type === 'sikma').map(resolvePlacement), ...CITY_SHOPS.filter(({ spec }) => spec.display === 'tantuni' || spec.display === 'doner' || spec.display === 'hamburger')] },
  shipHorn: { reach: 1500, places: [landmarkPosition('harbor')] },
};

/** 1 at the source, falling to 0 at `reach`. */
export function loudness(distance: number, reach: number): number {
  return Math.max(0, 1 - distance / reach) ** 2;
}

/** -1 for a sound on the left to 1 on the right; `yaw` is the camera's, 0 looking north. */
export function panOf(listener: Place, source: Place, yaw: number): number {
  const dx = source.x - listener.x;
  const dz = source.z - listener.z;
  const distance = Math.hypot(dx, dz);
  // Right next to it there is no left and right
  return distance < 0.01 ? 0 : ((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / distance) * Math.min(1, distance / 6) * 0.85;
}

/** The loudest source of a sound for someone standing at `listener`. */
export function hear(sound: AmbientSound, listener: Place): { place: Place; level: number } {
  const { reach, places } = SOURCES[sound];
  if (sound === 'waves' || sound === 'gulls') {
    const place = COAST.at(COAST.project(listener.x, listener.z).s);
    return { place, level: loudness(Math.hypot(place.x - listener.x, place.z - listener.z), reach) };
  }
  let place: Place = listener;
  let nearest = Infinity;
  for (const candidate of places) {
    const distance = Math.hypot(candidate.x - listener.x, candidate.z - listener.z);
    if (distance < nearest) [place, nearest] = [candidate, distance];
  }
  return { place, level: loudness(nearest, reach) };
}
