/** What a crash does to the speed of a car: how much it loses, how hard it bounces back and how far it is turned round. */
import type { MovingBody } from '../types';

export interface Velocity {
  vx: number;
  vz: number;
}

export interface CarMotion extends Velocity {
  /** Turning speed, in radians per second. */
  spin: number;
  /** Compared with an ordinary car, which is what it is if left out. */
  mass?: number;
  /** How hard it is to turn: the square of a length in metres. */
  inertia?: number;
}

/** Contact as found by the collision search: `normalX/Z` points away from the obstacle, `armX/Z` from the middle of the car to the contact. */
export interface Contact {
  normalX: number;
  normalZ: number;
  armX: number;
  armZ: number;
  /** Left out for walls, trees and everything else that does not budge. */
  body?: MovingBody;
  /** Where in the world the two touch. */
  at?: { x: number; z: number };
}

/** Mass of an ordinary car; all vehicles are measured against it. */
export const CAR_MASS = 1;
/** Slower hits (m/s, straight into the obstacle) only stop the car; from here on it is pushed back. */
export const BOUNCE_SPEED = 4;
/** Bodywork crumples and swallows most of the blow. */
const MAX_BOUNCE = 0.2;
/** Share of the blow that also slows down the movement along the obstacle. */
const SCRAPE = 0.35;
const CAR_INERTIA = 1.9;
const MAX_SPIN = 4.5;

/** Part of the speed into the obstacle that comes back as speed away from it. */
export function bounceOf(impact: number): number {
  return impact <= BOUNCE_SPEED ? 0 : Math.min(MAX_BOUNCE, 0.1 + (impact - BOUNCE_SPEED) * 0.00625);
}

/** Seconds during which the driver has no control after a blow. */
export function stunSeconds(impact: number): number {
  return Math.max(0, Math.min(0.75, (impact - BOUNCE_SPEED) * 0.055));
}

/**
 * Changes `motion` as the contact demands, passes the rest of the blow on to
 * the other vehicle, and returns the speed of the impact in m/s (0 if the two
 * are already moving apart).
 */
export function collide(motion: CarMotion, { normalX, normalZ, armX, armZ, body, at }: Contact): number {
  const relX = motion.vx - (body?.vx ?? 0);
  const relZ = motion.vz - (body?.vz ?? 0);
  const impact = -(relX * normalX + relZ * normalZ);
  if (impact <= 0) return 0;

  const blow = impact * (1 + bounceOf(impact));
  const alongX = relX + impact * normalX;
  const alongZ = relZ + impact * normalZ;
  const along = Math.hypot(alongX, alongZ);
  const scrape = along > 0.01 ? Math.min(1, (SCRAPE * blow) / along) : 0;
  const changeX = normalX * blow - alongX * scrape;
  const changeZ = normalZ * blow - alongZ * scrape;

  // The lighter of the two takes most of it; whatever is fixed takes nothing
  const mass = motion.mass ?? CAR_MASS;
  const share = body ? body.mass / (body.mass + mass) : 1;
  motion.vx += changeX * share;
  motion.vz += changeZ * share;
  const turn = ((armZ * changeX - armX * changeZ) * share) / (motion.inertia ?? CAR_INERTIA);
  motion.spin = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, motion.spin + turn));
  if (body) {
    const [pushX, pushZ] = [-changeX * (1 - share), -changeZ * (1 - share)];
    body.push(pushX, pushZ, at);
    // It already moves when the next wheel touches it
    body.vx += pushX;
    body.vz += pushZ;
  }
  return impact;
}

/** Turn that a push at `at` gives to something around (x, z), in radians per second. */
export function spinFrom({ x, z }: { x: number; z: number }, vx: number, vz: number, at: { x: number; z: number }, inertia = CAR_INERTIA): number {
  return Math.max(-MAX_SPIN, Math.min(MAX_SPIN, ((at.z - z) * vx - (at.x - x) * vz) / inertia));
}
