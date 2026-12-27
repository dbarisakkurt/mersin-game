import { landmarkEntries, sites } from '../data/city';
import type { MarkerData, Placement } from '../data/city/types';
import type { LandmarkInfo, LandmarkMarker } from '../types';
import { resolvePlacement } from './layout';
import { toWorld } from './plots';

const pin = (id: string, kind: LandmarkMarker['kind'], at: Placement, { name, nameTr, dx = 0, dz = 0 }: MarkerData): LandmarkMarker =>
  ({ id, kind, name, nameTr, ...toWorld(resolvePlacement(at), dx, dz) });

/** Map pins of the landmarks and important places, in the order of landmarks.json and sites.json. */
export const LANDMARK_MARKERS: LandmarkMarker[] = [
  ...landmarkEntries.flatMap(([id, data]) => (data.marker ? [pin(id, data.info ? 'landmark' : 'place', data, data.marker)] : [])),
  ...sites.flatMap((site) => (site.marker ? [pin(site.id, 'place', site, site.marker)] : [])),
];

/** Walk-up information points. */
export const LANDMARK_INFOS: LandmarkInfo[] = landmarkEntries.flatMap(([id, data]) => {
  if (!data.info) return [];
  const { dx, dz, ...info } = data.info;
  return [{ id, ...info, ...toWorld(resolvePlacement(data), dx, dz) }];
});
