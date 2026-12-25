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
}

export const BIKE_LANES: readonly BikeLane[] = junctions.bikeLanes.map(({ road: id, side: name, from, to, width }) => {
  const road = roadById(id);
  const side = name === 'right' ? 1 : -1;
  const [a, b] = [from, to].map(([x, z]) => road.path.project(x, z).s);
  return { road, side, from: Math.min(a, b), to: Math.max(a, b), width, offset: side * (road.width / 2 - KERB_GAP - width / 2) };
});

export const hasBikeLane = (road: Road, s: number, side: number): boolean =>
  BIKE_LANES.some((lane) => lane.road === road && lane.side === side && s > lane.from && s < lane.to);
