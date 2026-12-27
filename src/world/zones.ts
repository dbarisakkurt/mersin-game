import { zones } from '../data/city';
import { onCorniche } from './layout';
import { COAST, MAIN_ROADS, nearestRoad, RIVER } from './roadNetwork';

const districtLabelAt = (x: number, z: number): string =>
  zones.districts.reduce(
    (best, { label, ...at }) => {
      const distance = Math.hypot(x - at.x, z - at.z);
      return distance < best.distance ? { label, distance } : best;
    },
    { label: '', distance: Infinity }
  ).label;

/** Name of a place: a landmark, the river, the seaside park, a boulevard or the neighbourhood. */
export function zoneLabelAt(x: number, z: number): string {
  const road = nearestRoad(x, z, MAIN_ROADS);
  if (road && road.clearance < 0) return road.road.label;
  const place = zones.places.find((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius);
  if (place) return place.label;
  if (RIVER.project(x, z).distance < 16) return 'Müftü Deresi';
  const shore = COAST.project(x, z);
  if (shore.distance < 37 && onCorniche(shore.s)) return 'Kültür Park • Akdeniz Sahili';
  return districtLabelAt(x, z);
}

/** The neighbourhood, and the larger district it belongs to if that has another name. */
export function districtAt(x: number, z: number): { name: string; part: string } {
  const [name, part = ''] = districtLabelAt(x, z).split(' • ');
  return { name, part };
}
