export const LANE_WIDTH = 3.6;

/** Lane-centre offsets from a road's centre line for one direction, inner lane first. */
export function laneOffsets(road: { width: number; medianWidth: number; lanes: number }): number[] {
  const lane = road.medianWidth > 0 ? LANE_WIDTH : road.width / 2 / road.lanes;
  return Array.from({ length: road.lanes }, (_, i) => road.medianWidth / 2 + lane * (i + 0.5));
}
