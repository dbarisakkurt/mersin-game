/** Lanes for bicycles marked on the asphalt of a street. No Three.js here. */
import { junctions } from '../data/city';
import { roadById, type Road } from './roadNetwork';

/** Asphalt left between the lane and the kerb. */
const KERB_GAP = 0.05;

export interface BikeLane {
  road: Road;
  /** 1 on the right of the road, -1 on the left; bicycles ride with the traffic. */
  side: 1 | -1;
  /** Metres along the road. */
  from: number;
  to: number;
  width: number;
  /** Middle of the lane, to the right of the road. */
  offset: number;
  /** Whether zebra crossings interrupt it. */
  crossings: boolean;
}

export const BIKE_LANES: readonly BikeLane[] = junctions.bikeLanes.flatMap(({ road: id, side: name, from, to, width, crossings = false }) => {
  const road = roadById(id);
  const sides = name === 'both' ? ([1, -1] as const) : [name === 'right' ? (1 as const) : (-1 as const)];
  const [a, b] = [from, to].map(([x, z]) => road.path.project(x, z).s);
  return sides.map((side) => ({
    road, side, from: Math.min(a, b), to: Math.max(a, b), width, offset: side * (road.width / 2 - KERB_GAP - width / 2), crossings,
  }));
});

const lanesAt = (road: Road, s: number, side?: number): BikeLane[] =>
  BIKE_LANES.filter((lane) => lane.road === road && (side === undefined || lane.side === side) && s > lane.from && s < lane.to);

export const hasBikeLane = (road: Road, s: number, side: number): boolean => lanesAt(road, s, side).length > 0;

/** Whether a bicycle lane at `s` leaves no room for a zebra crossing. */
export const bikeLaneBars = (road: Road, s: number): boolean => lanesAt(road, s).some(({ crossings }) => !crossings);
