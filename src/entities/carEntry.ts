/** Getting into a car: to the door, open it, sit down, close it. Getting out only shows the door closing behind the player. */
import * as THREE from 'three';
import type { CarEntity } from './car';
import { CarDoor, doorOf } from './carDoor';
import type { PlayerController } from './player';

const WALK_SPEED = 4;
/** However far away the door is, nobody waits longer than this for the walk. */
const LONGEST_WALK = 0.75;
const OPEN_SECONDS = 0.22;
const SIT_SECONDS = 0.36;
const CLOSE_SECONDS = 0.2;
const LEAVE_SECONDS = 0.55;
/** How far down and back the seat is from where one stands at the door, in metres. */
const SEAT = 0.6;
const SEAT_BACK = 0.22;

export interface EntrySounds {
  door: () => void;
  engine: () => void;
}

interface Entry {
  time: number;
  walk: number;
  /** In the axes of the car, so that it may still roll a little: from where, round which corner, to the door, onto the seat. */
  way: THREE.Vector3[];
  side: 1 | -1;
  door: CarDoor | null;
  heard: { open: boolean; close: boolean };
  onSeated: () => void;
}

const smooth = (t: number): number => THREE.MathUtils.smoothstep(t, 0, 1);

export class CarEntry {
  private entry: Entry | null = null;
  private leaving: { time: number; door: CarDoor } | null = null;

  constructor(private readonly car: CarEntity, private readonly player: PlayerController, private readonly sounds: EntrySounds) {}

  public get isActive(): boolean {
    return this.entry !== null;
  }

  /** `onSeated` is called when the player sits at the wheel. */
  public begin(onSeated: () => void): void {
    this.cancel();
    const { car, player } = this;
    const start = this.toCar(player.position);
    const side = start.x >= 0 ? 1 : -1;
    const place = doorOf(car.model);
    const { halfWidth, halfLength } = car;
    const outside = side * (halfWidth + 0.42);
    const along = place ? (place.front + place.back) / 2 - 0.15 : halfLength * 0.55;
    const way = [start];
    // Round the corner of the car instead of through it
    if (Math.abs(start.x) < halfWidth + 0.2) way.push(new THREE.Vector3(outside, 0, Math.sign(start.z) * (halfLength + 0.2)));
    way.push(new THREE.Vector3(outside, 0, along));
    const length = way.slice(1).reduce((sum, point, i) => sum + point.distanceTo(way[i]), 0);
    this.entry = {
      time: 0, walk: Math.min(LONGEST_WALK, length / WALK_SPEED), way, side, door: CarDoor.cut(car.model, side), heard: { open: false, close: false }, onSeated,
    };
  }

  /** The player has just got out and stands at `player.position`. */
  public leave(): void {
    this.cancel();
    const door = CarDoor.cut(this.car.model, this.toCar(this.player.position).x >= 0 ? 1 : -1);
    if (!door) return;
    door.open(1);
    this.leaving = { time: 0, door };
  }

  public cancel(): void {
    this.entry?.door?.remove();
    this.leaving?.door.remove();
    this.entry = this.leaving = null;
  }

  public update(dt: number): void {
    if (this.leaving) {
      this.leaving.time += dt;
      const left = 1 - this.leaving.time / LEAVE_SECONDS;
      this.leaving.door.open(smooth(Math.min(1, left * 1.6)));
      if (left <= 0) this.cancel();
    }
    const { entry } = this;
    if (!entry || dt === 0) return;
    entry.time += dt;
    const { time, walk, side, door, heard } = entry;
    // The hand is on the door before the last step is done
    const opened = (time - walk + 0.08) / OPEN_SECONDS;
    const seated = (time - walk - OPEN_SECONDS * 0.75) / SIT_SECONDS;
    const closed = (time - walk - OPEN_SECONDS * 0.75 - SIT_SECONDS) / CLOSE_SECONDS;
    if (opened > 0 && !heard.open) {
      heard.open = true;
      this.sounds.door();
    }
    door?.open(smooth(opened) * (1 - smooth(closed)));

    const { player, car } = this;
    const at = this.along(Math.min(1, walk > 0 ? time / walk : 1));
    const sitting = smooth(seated);
    at.x += (side * car.halfWidth * 0.42 - at.x) * sitting;
    if (door) at.z -= SEAT_BACK * sitting;
    const goal = this.toWorld(at);
    // Faces where the way goes, then the door, and forwards on the seat
    let yaw = seated > 0 ? car.yaw - side * (Math.PI / 2) * (1 - sitting) : time < walk ? Math.atan2(goal.x - player.position.x, goal.z - player.position.z) : car.yaw - (side * Math.PI) / 2;
    if (time < walk && goal.distanceTo(player.position) < 0.004) yaw = player.yaw;
    player.guide(dt, goal, yaw, sitting * SEAT);

    if (closed < 1) return;
    this.sounds.door();
    this.sounds.engine();
    door?.remove();
    this.entry = null;
    entry.onSeated();
  }

  private along(share: number): THREE.Vector3 {
    const { way } = this.entry!;
    const legs = way.slice(1).map((point, i) => point.distanceTo(way[i]));
    let left = share * legs.reduce((sum, leg) => sum + leg, 0);
    for (const [i, leg] of legs.entries()) {
      if (left <= leg || i === legs.length - 1) return way[i].clone().lerp(way[i + 1], leg > 0 ? Math.min(1, left / leg) : 1);
      left -= leg;
    }
    return way[0].clone();
  }

  private toCar({ x, z }: { x: number; z: number }): THREE.Vector3 {
    const { position, yaw } = this.car;
    const [dx, dz, sin, cos] = [x - position.x, z - position.z, Math.sin(yaw), Math.cos(yaw)];
    return new THREE.Vector3(dx * cos - dz * sin, 0, dx * sin + dz * cos);
  }

  private toWorld({ x, z }: THREE.Vector3): THREE.Vector3 {
    const { position, yaw } = this.car;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    return new THREE.Vector3(position.x + x * cos + z * sin, position.y, position.z - x * sin + z * cos);
  }
}
