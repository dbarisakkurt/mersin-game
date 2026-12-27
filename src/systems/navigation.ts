/** Finds the way through the streets and says where to turn. No Three.js here. */
import type { Named } from './language';
import type { Point } from '../world/geo';
import { laneOffsets } from '../world/layout';
import { crossings, Path } from '../world/path';
import { nearestRoad, ROADS, ROUNDABOUTS, type Road } from '../world/roadNetwork';
import { arc, sweepBetween, type Roundabout } from '../world/roundabout';
import { streetName } from '../world/streetNames';
import { floorHeight, isGradeSeparated, underpassFrame, underpassOn, type Underpass } from '../world/underpass';

export interface Destination extends Named {
  x: number;
  z: number;
}

export type Turn = 'left' | 'right' | 'slight-left' | 'slight-right' | 'straight' | 'around' | 'roundabout' | 'arrive';

/** Something to do `at` metres from the start of the route. */
export interface RouteStep {
  at: number;
  turn: Turn;
  street: string;
  /** At a roundabout: which way out to take, 1 being the first. */
  exit?: number;
}

/** A stretch of the route along one road. */
interface Leg {
  road: Road;
  start: number;
  end: number;
}

/** The part of a route that goes round an island. */
interface Round {
  start: number;
  end: number;
  name: string;
  exit: number;
}

export interface Route {
  path: Path;
  steps: readonly RouteStep[];
  legs: readonly Leg[];
  rounds: readonly Round[];
}

/** What the HUD and the arrows on the road show. */
export interface Guidance {
  destination: Destination;
  route: Route;
  /** Metres along the route. */
  progress: number;
  remaining: number;
  turn: Turn;
  street: string;
  exit?: number;
  /** Metres to the turn. */
  turnIn: number;
  arrived: boolean;
}

/** Side streets count as this much longer, so that routes prefer the boulevards. */
const SIDE_STREET_COST = 1.3;
/** Shorter stretches are part of one junction, not a street to announce. */
const SHORT_LEG = 18;
/** Further than this from the route a new one is made. */
const OFF_ROUTE = 45;
const REROUTE_SECONDS = 1;
const REROUTE_DISTANCE = 15;
const ARRIVAL_DISTANCE = 20;
const ARRIVED_SECONDS = 6;

interface Stop {
  /** Metres along the road. */
  s: number;
  node: number;
  /** Beside the trench of an underpass: only those who drive this way along the road can turn off or come out here. */
  only?: 1 | -1;
}
interface Edge {
  to: number;
  cost: number;
  road: Road;
  from: number;
  until: number;
}

interface StreetGraph {
  /** Junctions on each road, in order. */
  stops: ReadonlyMap<Road, readonly Stop[]>;
  size: number;
}

/** The direction of travel on the side of an underpass where another street ends, if there is a trench at `s`. */
function sideOfTrench(road: Road, s: number, other: Road, sOther: number): 1 | -1 | undefined {
  if (!underpassOn(road, s)) return undefined;
  const end = other.path.at(sOther < other.path.length / 2 ? other.path.length : 0);
  return road.path.project(end.x, end.z).offset > 0 ? 1 : -1;
}

let streetGraph: StreetGraph | null = null;
/** Junctions of all streets; made when the first route is asked for. */
function graph(): StreetGraph {
  if (streetGraph) return streetGraph;
  const stops = new Map<Road, Stop[]>(ROADS.map((road) => [road, []]));
  let size = 0;
  ROADS.forEach((a, i) => {
    for (const b of ROADS.slice(i + 1)) {
      for (const { x, z, sA, sB } of crossings(a.path, b.path)) {
        const separated = isGradeSeparated(a, b, x, z);
        stops.get(a)!.push({ s: sA, node: size, only: separated ? undefined : sideOfTrench(a, sA, b, sB) });
        stops.get(b)!.push({ s: sB, node: size, only: separated ? undefined : sideOfTrench(b, sB, a, sA) });
        size++;
      }
    }
  });
  streetGraph = { stops, size };
  return streetGraph;
}

const angleBetween = (path: Path, before: number, after: number): number => {
  const a = path.at(Math.max(0, before));
  const b = path.at(Math.min(path.length - 0.01, after));
  // Positive to the right
  return (Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz) * 180) / Math.PI;
};

function turnOf(angle: number): Turn {
  const size = Math.abs(angle);
  if (size < 20) return 'straight';
  if (size > 155) return 'around';
  const side = angle > 0 ? 'right' : 'left';
  return size < 50 ? `slight-${side}` : side;
}

function describeSteps(path: Path, legs: readonly Leg[], rounds: readonly Round[]): RouteStep[] {
  const streets = legs.filter(({ start, end }, i) => end - start >= SHORT_LEG || i === 0 || i === legs.length - 1);
  const steps: RouteStep[] = [];
  for (let i = 1; i < streets.length; i++) {
    const [before, after] = [streets[i - 1], streets[i]];
    if (rounds.some(({ start, end }) => before.end > start - 5 && before.end < end + 5)) continue;
    const turn = turnOf(angleBetween(path, before.end - 8, after.start + 8));
    if (turn === 'straight' && before.road.label === after.road.label) continue;
    steps.push({ at: before.end, turn, street: streetName(after.road.label) });
  }
  for (const { start, end, exit } of rounds) {
    const after = legs.find((leg) => leg.end > end + 1) ?? legs[legs.length - 1];
    steps.push({ at: start, turn: 'roundabout', street: streetName(after.road.label), exit });
  }
  steps.sort((a, b) => a.at - b.at);
  return [...steps, { at: path.length, turn: 'arrive', street: '' }];
}

/** Where the way between two points passes the middle of the carriageway of a roundabout. */
function meet(a: { x: number; z: number }, b: { x: number; z: number }, ring: Roundabout): { x: number; z: number } {
  let [low, high] = [0, 1];
  const at = (t: number): { x: number; z: number } => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  const isIn = (t: number): boolean => Math.hypot(at(t).x - ring.x, at(t).z - ring.z) < ring.radius;
  const starts = isIn(0);
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (isIn(middle) === starts) low = middle;
    else high = middle;
  }
  return at(high);
}

/** The best way along the streets between the roads closest to two points. */
export function findRoute(from: { x: number; z: number }, to: { x: number; z: number }): Route | null {
  const start = nearestRoad(from.x, from.z, ROADS);
  const goal = nearestRoad(to.x, to.z, ROADS);
  if (!start || !goal) return null;
  const { stops, size } = graph();
  const [startNode, goalNode] = [size, size + 1];
  const edges: Edge[][] = Array.from({ length: size + 2 }, () => []);
  for (const [road, junctions] of stops) {
    const all = [...junctions];
    if (road === start.road) all.push({ s: start.s, node: startNode });
    if (road === goal.road) all.push({ s: goal.s, node: goalNode });
    all.sort((a, b) => a.s - b.s);
    const connect = (a: Stop, b: Stop): void => {
      const cost = Math.abs(b.s - a.s) * (road.main ? 1 : SIDE_STREET_COST);
      edges[a.node].push({ to: b.node, cost, road, from: a.s, until: b.s });
    };
    const through = all.filter(({ only }) => !only);
    for (let i = 1; i < through.length; i++) {
      connect(through[i - 1], through[i]);
      connect(through[i], through[i - 1]);
    }
    for (const stop of all) {
      if (!stop.only) continue;
      const before = through.filter(({ s }) => s <= stop.s).pop();
      const after = through.find(({ s }) => s > stop.s);
      const [from, to] = stop.only > 0 ? [before, after] : [after, before];
      if (from) connect(from, stop);
      if (to) connect(stop, to);
    }
  }

  // Dijkstra; with a few hundred junctions a plain search for the closest one is fast enough
  const costs = new Array<number>(size + 2).fill(Infinity);
  const cameBy = new Array<{ node: number; edge: Edge } | null>(size + 2).fill(null);
  const open = new Set([startNode]);
  costs[startNode] = 0;
  while (open.size > 0) {
    let node = -1;
    for (const candidate of open) if (node < 0 || costs[candidate] < costs[node]) node = candidate;
    if (node === goalNode) break;
    open.delete(node);
    const arrival = cameBy[node]?.edge;
    for (const edge of edges[node]) {
      // Nobody turns round in the middle of a street
      if (arrival?.road === edge.road && (arrival.until - arrival.from) * (edge.until - edge.from) < 0) continue;
      const cost = costs[node] + edge.cost;
      if (cost >= costs[edge.to]) continue;
      costs[edge.to] = cost;
      cameBy[edge.to] = { node, edge };
      open.add(edge.to);
    }
  }
  if (costs[goalNode] === Infinity) return null;

  const taken: Edge[] = [];
  for (let step = cameBy[goalNode]; step; step = cameBy[step.node]) taken.unshift(step.edge);

  const points: Point[] = [];
  const legs: Leg[] = [];
  const rounds: Round[] = [];
  let length = 0;
  const add = ({ x, z }: { x: number; z: number }): void => {
    const last = points[points.length - 1];
    const gap = last ? Math.hypot(x - last[0], z - last[1]) : Infinity;
    if (gap < 0.05) return;
    if (last) length += gap;
    points.push([x, z]);
  };
  /** The way in to the roundabout one is driving through; the middle of the island is left out. */
  let inside: { ring: Roundabout; angle: number; at: number } | null = null;
  let previous: { x: number; z: number } = start.road.path.at(start.s);
  const drive = (next: { x: number; z: number }): void => {
    for (const ring of ROUNDABOUTS) {
      const isIn = (p: { x: number; z: number }): boolean => Math.hypot(p.x - ring.x, p.z - ring.z) < ring.radius;
      if (isIn(previous) === isIn(next)) continue;
      const kerb = meet(previous, next, ring);
      const angle = Math.atan2(kerb.z - ring.z, kerb.x - ring.x);
      if (isIn(next)) {
        add(kerb);
        inside = { ring, angle, at: length };
      } else if (inside) {
        const { at: from, angle: entry } = inside as { at: number; angle: number };
        const sweep = sweepBetween(entry, angle);
        const apart = (a: number, b: number): boolean => Math.cos(a - b) < 0.95;
        for (const [x, z] of arc(ring, ring.radius, entry, sweep)) add({ x, z });
        const exit = ring.arms.filter((arm) => apart(arm.angle, entry) && apart(arm.angle, angle) && sweepBetween(entry, arm.angle) < sweep).length + 1;
        rounds.push({ start: from, end: length, name: ring.name, exit });
        inside = null;
      }
    }
    if (!inside) add(next);
    previous = next;
  };
  add(previous);
  for (const { road, from: a, until: b } of taken) {
    const begin = length;
    const marks = road.path.stations(Math.min(a, b), Math.max(a, b), road.path.length);
    for (const s of a > b ? marks.reverse() : marks) drive(road.path.at(s));
    const last = legs[legs.length - 1];
    if (last?.road === road) last.end = length;
    else legs.push({ road, start: begin, end: length });
  }
  // The destination is on the island
  if (inside) add(previous);
  // Already there: a route still needs a direction
  if (points.length < 2) {
    const { x, z, dx, dz } = start.road.path.at(start.s);
    points.push([x + dx * 0.1, z + dz * 0.1]);
  }
  const path = new Path(points);
  return { path, legs, rounds, steps: describeSteps(path, legs, rounds) };
}

const legAt = ({ legs }: Route, s: number): Leg | undefined => legs.find(({ end }) => s <= end) ?? legs[legs.length - 1];

/** The underpass a route goes through at `s`, and whether it stays up beside the trench to turn off at the bridge or into a street before it. */
function underpassAt(route: Route, s: number): { underpass: Underpass; stays: boolean } | null {
  const leg = legAt(route, s);
  if (!leg) return null;
  const { x, z } = route.path.at(s);
  const underpass = underpassOn(leg.road, leg.road.path.project(x, z).s);
  if (!underpass) return null;
  const stays = [leg.start, leg.end].some((at) => {
    const spot = route.path.at(at);
    if (Math.hypot(spot.x - underpass.x, spot.z - underpass.z) < 3) return true;
    const isTurn = at > 0.5 && at < route.path.length - 0.5;
    return isTurn && underpassOn(leg.road, leg.road.path.project(spot.x, spot.z).s) === underpass;
  });
  return { underpass, stays };
}

/** Where to drive at a point of the route: the inner lane on the right of the middle, or the one that leads up to a bridge. */
export function laneAt(route: Route, s: number): number {
  if (route.rounds.some(({ start, end }) => s > start && s < end)) return 0;
  const leg = legAt(route, s);
  const offsets = leg ? laneOffsets(leg.road) : [0];
  return underpassAt(route, s)?.stays ? offsets[offsets.length - 1] : offsets[0];
}

/** Height of the road the route follows. */
export function heightAt(route: Route, s: number): number {
  const passing = underpassAt(route, s);
  if (!passing || passing.stays) return 0;
  const { x, z } = route.path.at(s);
  return floorHeight(passing.underpass, underpassFrame(passing.underpass, x, z).along);
}

/** The spot on the closest street, named after it. */
export function streetDestination(x: number, z: number): Destination | null {
  const hit = nearestRoad(x, z, ROADS);
  if (!hit) return null;
  const spot = hit.road.path.at(hit.s);
  return { name: streetName(hit.road.label), x: spot.x, z: spot.z };
}

export class Navigator {
  private destination: Destination | null = null;
  private route: Route | null = null;
  private routedFrom = { x: Infinity, z: Infinity };
  private sinceRouted = 0;
  /** Seconds since the destination was reached; null on the way. */
  private arrivedFor: number | null = null;

  public setDestination(destination: Destination | null): void {
    this.destination = destination;
    this.route = null;
    this.arrivedFor = null;
  }

  /** Follow the player, who faces `yaw`; null when there is nowhere to go. */
  public update(dt: number, x: number, z: number, yaw: number): Guidance | null {
    const { destination } = this;
    if (!destination) return null;
    this.sinceRouted += dt;
    let route = this.route ?? this.plan(x, z);
    if (!route) {
      this.setDestination(null);
      return null;
    }
    let hit = route.path.project(x, z);
    const moved = Math.hypot(x - this.routedFrom.x, z - this.routedFrom.z);
    if (this.arrivedFor === null && hit.distance > OFF_ROUTE && moved > REROUTE_DISTANCE && this.sinceRouted > REROUTE_SECONDS) {
      route = this.plan(x, z) ?? route;
      hit = route.path.project(x, z);
    }

    const { path } = route;
    const remaining = path.length - hit.s;
    const close = Math.hypot(x - destination.x, z - destination.z) < ARRIVAL_DISTANCE;
    if (this.arrivedFor === null && (close || (remaining < ARRIVAL_DISTANCE && hit.distance < OFF_ROUTE))) this.arrivedFor = 0;
    if (this.arrivedFor !== null) {
      this.arrivedFor += dt;
      if (this.arrivedFor > ARRIVED_SECONDS) {
        this.setDestination(null);
        return null;
      }
      return { destination, route, progress: hit.s, remaining: 0, turn: 'arrive', street: '', turnIn: 0, arrived: true };
    }

    const step = route.steps.find(({ at }) => at > hit.s + 2) ?? route.steps[route.steps.length - 1];
    const turnIn = Math.max(0, step.at - hit.s);
    const ahead = path.at(hit.s);
    const wrongWay = turnIn > 30 && Math.sin(yaw) * ahead.dx + Math.cos(yaw) * ahead.dz < -0.6;
    return {
      destination, route, progress: hit.s, remaining, arrived: false,
      turn: wrongWay ? 'around' : step.turn,
      exit: step.exit,
      street: wrongWay ? '' : step.street,
      turnIn: wrongWay ? 0 : turnIn,
    };
  }

  private plan(x: number, z: number): Route | null {
    this.routedFrom = { x, z };
    this.sinceRouted = 0;
    this.route = this.destination && findRoute({ x, z }, this.destination);
    return this.route;
  }
}
