import * as THREE from 'three';
import { population, props } from '../data/city';
import type { PartyData, PhraseTopic } from '../data/city/types';
import { CORNICHE, CORNICHE_STRIPS, resolvePlacement, signalColorForAxis } from '../world/layout';
import type { Path } from '../world/path';
import { COAST, ROADS, ROUNDABOUTS, type Road } from '../world/roadNetwork';
import { UNDERPASSES } from '../world/underpass';
import { pavementsBeside, type PedCrossing } from '../world/walkCrossings';
import { Bystanders } from './people/bystanders';
import { PITCH_SPEAKER, pitchPlayers } from './people/pitchPlayers';
import { CrowdRenderer, type Figure, type Prop } from './people/crowd';
import { createLook, type Look, type PersonKind } from './people/look';
import { JOINTS, poseFor, REST, type Activity, type Pose } from './people/pose';

/** A pavement or the seaside promenade: a line beside a path. */
interface Walk {
  path: Path;
  offset: number;
  from: number;
  to: number;
  crossings: PedCrossing[];
  /** Stalls that stand in the way: where, and how far to step aside. */
  stalls?: ReadonlyArray<{ s: number; aside: number }>;
  /** Only for joggers. */
  track?: boolean;
}

interface Member {
  look: Look;
  activity: Activity;
  prop?: Prop;
  /** Place in the party: metres to the right of the way and behind the first person. */
  side: number;
  behind: number;
  /** Steps per metre, more for short legs. */
  stride: number;
  phase: number;
  pose: Pose;
  x: number;
  z: number;
  yaw: number;
}

/** People walking together, or someone alone. */
interface Party {
  data: PartyData;
  members: Member[];
  walk: Walk;
  /** Metres along the path. */
  s: number;
  dir: 1 | -1;
  x: number;
  z: number;
  sideOffset: number;
  sideTarget: number;
  panicTimer: number;
  /** Seconds left of standing together and talking, and until the next time. */
  chatting: number;
  untilChat: number;
}

/** Something that can be said, and where. */
export interface Speaker {
  topic: PhraseTopic;
  x: number;
  y: number;
  z: number;
}

const promenade = ([[CORNICHE.start + 6, CORNICHE.marina[0] - 6], [CORNICHE.marina[1] + 6, CORNICHE.end - 6]] as const);
/** Stretches of a road along which people walk; nobody walks through a roundabout or across a road without lights above an underpass. */
function walkable(road: Road): Array<[from: number, to: number]> {
  const gaps = [
    ...ROUNDABOUTS.filter(({ roads }) => roads.includes(road.id)).map(({ x, z, outer }) => [road.path.project(x, z).s, outer + 9] as const),
    ...UNDERPASSES.filter(({ under }) => under === road).map(({ sUnder, flat }) => [sUnder, flat + 6] as const),
  ].sort(([a], [b]) => a - b);
  const ends = [4, ...gaps.flatMap(([s, half]) => [s - half, s + half]), road.path.length - 4];
  return ends.flatMap((from, i): Array<[number, number]> => (i % 2 === 0 && ends[i + 1] - from > 10 ? [[from, ends[i + 1]]] : []));
}

const STALLS = [...props.simitCarts, ...props.pamukSekeriCarts, ...props.foodStands].filter(({ on }) => on !== undefined && on !== 'coast');
/** Metres between the middle of a stall and those who walk past it, and how early they step aside. */
const STALL_GAP = 2;
const STALL_REACH = 3.4;

/** The stalls on a pavement. People pass on the side of the kerb if there is room, or else behind the seller. */
function stallsOn(road: Road, offset: number): Walk['stalls'] {
  const side = Math.sign(offset);
  return STALLS.filter(({ on }) => on === road.id).flatMap((stall) => {
    const { x, z } = resolvePlacement(stall);
    const hit = road.path.project(x, z);
    if (Math.sign(hit.offset) !== side || Math.abs(hit.offset - offset) > STALL_GAP) return [];
    const beside = Math.abs(hit.offset);
    const target = beside - STALL_GAP > road.width / 2 + 1 ? beside - STALL_GAP : beside + STALL_GAP;
    return [{ s: hit.s, aside: side * target - offset }];
  });
}

const WALKS: readonly Walk[] = [
  ...ROADS.filter(({ setting }) => setting !== 'open').flatMap((road) =>
    [1, -1].flatMap((side) => {
      const offset = side * (road.width / 2 + road.walk * (road.main ? 0.6 : 0.7));
      const stalls = stallsOn(road, offset);
      return walkable(road)
        .flatMap(([from, to]) => pavementsBeside(road, offset, from, to))
        .map((pavement): Walk => ({ path: road.path, offset, stalls, ...pavement }));
    })
  ),
  ...promenade.flatMap(([from, to]) => [
    // Photographers stand on the seaward side and people sit on the landward side
    ...[4.6, 5.6].map((inland): Walk => ({ path: COAST, offset: -inland, from, to, crossings: [] })),
    { path: COAST, offset: -CORNICHE_STRIPS.runningTrack.offset, from, to, crossings: [], track: true },
  ]),
];

/** People further away than this start again closer to the player. */
const KEEP = 170;
/** Metres of pavement for each party. Where a town begins there is little of it, and not everybody can be there. */
const ROOM = 15;
/** And no party starts where this many others are within so many metres. */
const CROWD = { parties: 2, within: 18 } as const;
/** The pavements in reach are looked up again when the player has moved this many metres. */
const LOOK_AGAIN = 4;
/** And are not drawn beyond this distance from the camera. */
const VIEW = 190;

type Slot = [kind: PersonKind, side: number, behind: number, activity?: Activity, prop?: Prop];
const PARTIES: Record<PartyData['group'], (seed: number) => Slot[]> = {
  solo: (seed) => [[seed % 2 ? 'man' : 'woman', 0, 0]],
  phone: (seed) => [[seed % 2 ? 'woman' : 'man', 0, 0, 'phone', 'phone']],
  elder: () => [['elder', 0, 0, 'cane', 'cane']],
  couple: () => [['man', -0.32, 0], ['woman', 0.32, 0]],
  friends: (seed) => (seed % 2 ? [['man', -0.36, 0], ['man', 0.36, 0.1], ['man', 0, 0.95]] : [['woman', -0.34, 0], ['woman', 0.34, 0.1]]),
  family: () => [['man', -0.55, 0], ['child', 0, 0.12], ['woman', 0.5, 0.05]],
  stroller: () => [['woman', -0.32, 0, 'push', 'stroller'], ['man', 0.4, 0.1]],
  students: () => [['student', -0.36, 0], ['student', 0.36, 0.2], ['student', -0.05, 1]],
  jogger: () => [['runner', 0, 0, 'jog']],
};

function createMembers(data: PartyData, index: number): Member[] {
  return PARTIES[data.group](index).map(([kind, side, behind, activity = 'walk', prop], i) => {
    const look = createLook(kind, index * 17 + i * 5 + 3);
    return {
      look, activity, prop, side, behind, stride: 4.4 / look.scale, phase: index * 1.3 + i * 2, pose: { ...REST }, x: 0, z: 0, yaw: 0,
    };
  });
}

/** The pavements within reach of a point, and how many parties have room there; joggers have a track of their own. */
interface Nearby {
  x: number;
  z: number;
  walks: Array<{ walk: Walk; s: number }>;
  room: Record<'walk' | 'track', number>;
}

function lookAround(x: number, z: number): Nearby {
  const reach = KEEP - 20;
  const metres = { walk: 0, track: 0 };
  const walks = WALKS.flatMap((walk) => {
    if (!walk.path.mayReach(x, z, reach)) return [];
    const { s, distance } = walk.path.project(x, z);
    if (distance >= reach) return [];
    const half = Math.sqrt(reach ** 2 - distance ** 2);
    metres[walk.track ? 'track' : 'walk'] += Math.max(0, Math.min(walk.to, s + half) - Math.max(walk.from, s - half));
    return [{ walk, s }];
  });
  return { x, z, walks, room: { walk: Math.ceil(metres.walk / ROOM), track: Math.ceil(metres.track / ROOM) } };
}

export class PedestrianSystem {
  private readonly parties: Party[];
  private readonly crowd: CrowdRenderer;
  private readonly bystanders = new Bystanders();
  private nearby: Nearby = { x: NaN, z: NaN, walks: [], room: { walk: 0, track: 0 } };
  private readonly spots: Array<{ x: number; z: number }>;

  /** `focus` is where the player is, or what the title camera shows. */
  constructor(scene: THREE.Scene, focus: { x: number; z: number }) {
    this.crowd = new CrowdRenderer(scene);
    this.parties = population.pedestrians.map((data, i): Party => ({
      data, members: createMembers(data, i), walk: WALKS[0], s: 0, dir: 1, x: Infinity, z: Infinity,
      sideOffset: 0, sideTarget: 0, panicTimer: 0, chatting: 0, untilChat: 6 + ((i * 7) % 30),
    }));
    this.spots = this.parties.flatMap(({ members }) => members);
    for (const party of this.parties) this.respawn(party, focus, 6);
  }

  /** Everybody out walking. */
  public get count(): number {
    return this.spots.length;
  }

  /** Where the walkers are, so that drivers can stop for them. */
  public get positions(): ReadonlyArray<{ x: number; z: number }> {
    return this.spots;
  }

  /** `workers` are drawn along with the rest; `onStartled` is told who had to jump aside. */
  public update(
    dt: number,
    time: number,
    obstacle: { x: number; z: number; inCar: boolean; speed: number },
    focus: { x: number; z: number } = obstacle,
    camera: { x: number; z: number } = focus,
    workers: readonly Figure[] = [],
    onStartled?: (speaker: Speaker) => void
  ): void {
    this.crowd.begin(camera);
    for (const party of this.parties) {
      if (Math.hypot(party.x - focus.x, party.z - focus.z) > KEEP) this.respawn(party, focus, 55);
      if (party.x === Infinity) continue;
      const moving = this.advance(party, dt, time, obstacle, onStartled);
      this.pose(party, dt, time, moving, obstacle);
      if (Math.hypot(party.x - camera.x, party.z - camera.z) > VIEW) continue;
      for (const { x, z, yaw, look, pose, prop } of party.members) this.crowd.draw({ x, y: 0, z, yaw, look, pose, prop });
    }
    for (const figure of this.bystanders.near(camera, time)) this.crowd.draw(figure);
    for (const player of pitchPlayers(camera, time)) this.crowd.draw(player);
    for (const worker of workers) this.crowd.draw(worker);
    this.crowd.finish();
  }

  /** People near the player who may say something. */
  public speakers(near: { x: number; z: number }, reach: number): Speaker[] {
    const close = ({ x, z }: { x: number; z: number }): boolean => Math.hypot(x - near.x, z - near.z) < reach;
    return [
      ...this.parties.filter(close).map(({ members, chatting }): Speaker => {
        const [{ x, z, look }] = members;
        return { x, z, y: 2.05 * look.scale, topic: chatting > 0 ? 'chat' : 'greeting' };
      }),
      ...this.bystanders.speakers().filter(close),
      // He calls across the pitch
      ...(PITCH_SPEAKER && Math.hypot(PITCH_SPEAKER.x - near.x, PITCH_SPEAKER.z - near.z) < reach + 5 ? [PITCH_SPEAKER] : []),
    ];
  }

  /** Walk on, wait at the lights, step aside or stop for a chat. Returns whether the party is walking. */
  private advance(
    p: Party, dt: number, time: number, obstacle: { x: number; z: number; inCar: boolean; speed: number }, onStartled?: (speaker: Speaker) => void
  ): boolean {
    p.panicTimer = Math.max(0, p.panicTimer - dt);
    const atKerb = p.walk.crossings.some((crossing) => {
      const toKerb = (p.dir > 0 ? crossing.from - p.s : p.s - crossing.to) - 0.9;
      return toKerb > -0.1 && toKerb < 2.4 && signalColorForAxis(time, crossing.waitFor, crossing.offset) !== 'red';
    });

    const line = p.walk.path.beside(p.s, p.walk.offset);
    const distance = Math.hypot(obstacle.x - p.x, obstacle.z - p.z);
    const carThreat = obstacle.inCar && obstacle.speed > 2.5 && distance < 5 + Math.min(2.2, obstacle.speed * 0.13);
    if (carThreat || distance < (obstacle.inCar ? 3.3 : 1.85)) {
      if (carThreat && p.panicTimer <= 0) onStartled?.({ x: p.x, y: 2, z: p.z, topic: 'nearMiss' });
      p.panicTimer = Math.max(p.panicTimer, carThreat ? 0.95 : 0.55);
      // Step aside, away from the side the player comes from
      const side = (obstacle.z - line.z) * line.dx - (obstacle.x - line.x) * line.dz;
      p.sideTarget = (side > 0 ? -1 : 1) * (carThreat ? 1.25 : 0.8);
    } else if (p.panicTimer <= 0) {
      p.sideTarget = p.walk.stalls?.find(({ s }) => Math.abs(s - p.s) < STALL_REACH)?.aside ?? 0;
    }
    p.sideOffset += (p.sideTarget - p.sideOffset) * Math.min(1, dt * (p.panicTimer > 0 ? 6 : 3));

    p.chatting = Math.max(0, p.chatting - dt);
    p.untilChat -= dt;
    if (p.untilChat <= 0) {
      // Not in the middle of a crossing
      const onCrossing = p.walk.crossings.some((crossing) => p.s > crossing.from - 4 && p.s < crossing.to + 4);
      if (p.members.length > 1 && !onCrossing) p.chatting = 6 + Math.random() * 9;
      p.untilChat = p.chatting + 20 + Math.random() * 40;
    }

    const moving = !atKerb && p.panicTimer <= 0 && p.chatting <= 0;
    if (moving) {
      p.s += p.dir * p.data.speed * dt;
      if (p.s > p.walk.to) p.dir = -1;
      else if (p.s < p.walk.from) p.dir = 1;
      for (const member of p.members) member.phase += dt * p.data.speed * member.stride;
    }
    const { x, z } = p.walk.path.beside(p.s, p.walk.offset + p.sideOffset);
    p.x = x;
    p.z = z;
    return moving;
  }

  private pose(p: Party, dt: number, time: number, moving: boolean, obstacle: { x: number; z: number }): void {
    const blend = Math.min(1, dt * 11);
    p.members.forEach((member, i) => {
      this.place(p, member);
      const startled = p.panicTimer > 0;
      const talking = p.chatting > 0;
      if (startled) member.yaw = Math.atan2(obstacle.x - member.x, obstacle.z - member.z);
      else if (talking) member.yaw = Math.atan2(p.x - member.x, p.z - member.z);
      const still: Activity = startled ? 'startled' : talking ? 'chat' : member.prop === 'stroller' ? 'push' : 'stand';
      // Someone pushing a stroller or on the phone keeps doing so, but with still legs
      const target = poseFor(moving ? member.activity : still, moving ? member.phase : 0, time + i * 2.3 + p.members[0].phase * 0.01);
      for (const joint of JOINTS) member.pose[joint] += (target[joint] - member.pose[joint]) * blend;
    });
  }

  private place(p: Party, member: Member): void {
    // Friends turn towards each other, so they stand a little further apart
    const apart = p.chatting > 0 ? 1.35 : 1;
    const { x, z, dx, dz } = p.walk.path.beside(p.s - p.dir * member.behind * apart, p.walk.offset + p.sideOffset + p.dir * member.side * apart);
    member.x = x;
    member.z = z;
    member.yaw = Math.atan2(dx * p.dir, dz * p.dir);
  }

  /** Start again on a pavement around `focus`, at least `nearest` metres away. */
  private respawn(p: Party, focus: { x: number; z: number }, nearest: number): void {
    // Written so that it is also true the first time, when there is no number yet
    if (!(Math.hypot(this.nearby.x - focus.x, this.nearby.z - focus.z) < LOOK_AGAIN)) this.nearby = lookAround(focus.x, focus.z);
    const jogs = p.data.group === 'jogger';
    const others = this.parties.filter((other) => other !== p && other.x !== Infinity && (other.data.group === 'jogger') === jogs).length;
    const hasRoom = others < this.nearby.room[jogs ? 'track' : 'walk'];
    const walks = hasRoom ? this.nearby.walks.filter(({ walk }) => Boolean(walk.track) === jogs) : [];
    for (let attempt = 0; attempt < 12 && walks.length > 0; attempt++) {
      const { walk, s: middle } = walks[Math.floor(Math.random() * walks.length)];
      const s = middle + (Math.random() * 2 - 1) * KEEP;
      if (s < walk.from || s > walk.to) continue;
      const { x, z } = walk.path.beside(s, walk.offset);
      const away = Math.hypot(x - focus.x, z - focus.z);
      if (away < nearest || away > KEEP - 10) continue;
      const close = this.parties.filter((other) => other !== p && Math.hypot(other.x - x, other.z - z) < CROWD.within).length;
      if (close >= CROWD.parties) continue;
      Object.assign(p, { walk, s, x, z, dir: Math.random() < 0.5 ? 1 : -1, sideOffset: 0, sideTarget: 0, panicTimer: 0, chatting: 0 });
      for (const member of p.members) this.place(p, member);
      return;
    }
    // Nowhere to go for now, such as joggers away from the sea
    p.x = p.z = Infinity;
    for (const member of p.members) member.x = member.z = Infinity;
  }
}
