/**
 * How a car moves on its tyres. Each axle pushes sideways the harder the more
 * it slips, up to a limit that it shares with the engine and the brakes. That
 * is where understeer, a tail that steps out and handbrake turns come from.
 * All forces are per kilogram, so they are accelerations. No Three.js here.
 */
import { engineAt } from './engineSound';

const GRAVITY = 9.81;
/** Shape of the tyres: how quickly they build up force, and how much is left when they slide. */
const STIFFNESS = 13;
const SHAPE = 1.35;
/** The front gives in a little earlier, so that ordinary driving stays safe. */
const FRONT_GRIP = 0.94;
const REAR_GRIP = 1.04;
/** Part of the sideways grip that locked rear wheels keep. */
const HANDBRAKE_GRIP = 0.38;
const HANDBRAKE = 5;
const BRAKES = 9.2;
/** Pull at low speed, before the power of the engine is the limit. */
const PULL = 6.4;
const REVERSE_SPEED = 10.5;
/** Rolling resistance and the engine without gas. */
const COASTING = 1.1;
/** Wheels locked by a crash, or a parked car that is pushed. */
export const SLIDING = 6.5;
const SPIN_DRAG = 2.6;
const FULL_LOCK = 0.6;
/** Height of the centre of gravity by the distance of the axles: how much weight moves when braking. */
const TIP = 0.2;
/** Seconds without drive while changing up. */
const SHIFT = 0.16;
/** How firmly the car is kept from swinging further round than its grip allows, per second. */
const STEADY = 4;
/** Slip in radians from which tyres are heard. */
const SQUEAL = 0.13;

export interface Handling {
  /** Watts per kilogram. */
  power: number;
  /** 1 for good road tyres on dry asphalt. */
  grip: number;
  topSpeed: number;
  /** Metres between the axles. */
  wheelbase: number;
}

export interface DriveState {
  /** Forwards, in m/s. */
  speed: number;
  /** To the left-hand side, in m/s. */
  lateral: number;
  /** Turning to the left, in radians per second. */
  yawRate: number;
  /** Angle of the front wheels; positive to the left. */
  steer: number;
  /** Counted from 0. */
  gear: number;
  /** Seconds left of a gear change. */
  shifting: number;
  /** Acceleration in the last step, forwards and to the left: what moves the weight and the body. */
  pull: number;
  push: number;
}

export interface Controls {
  /** 1 full gas, -1 brakes and then reverse. */
  throttle: number;
  /** 1 to the right, -1 to the left. */
  steer: number;
  handbrake: boolean;
}

export interface DriveStep {
  braking: boolean;
  /** How loud the tyres are, 0 to 1. */
  skid: number;
}

export const standing = (): DriveState => ({ speed: 0, lateral: 0, yawRate: 0, steer: 0, gear: 0, shifting: 0, pull: 0, push: 0 });

const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

/** Sideways force of a tyre as a part of its grip, against the slip. */
export const tyreForce = (slip: number): number => -Math.sin(SHAPE * Math.atan(STIFFNESS * slip));

/** What is left for cornering of tyres that already use `used` of their `limit`. */
const spare = (used: number, limit: number): number => Math.sqrt(Math.max(0.12, 1 - (used / Math.max(0.1, limit)) ** 2));

/** Largest useful angle of the front wheels: at speed just enough to use all the grip. */
export function steeringLock(speed: number, { grip, wheelbase }: Handling): number {
  return Math.min(FULL_LOCK, Math.atan((wheelbase * grip * GRAVITY) / Math.max(1, speed * speed)) + 0.085);
}

/** Lets a car with locked wheels slide on: after a crash, or when it is pushed while parked. */
export function slide(state: DriveState, dt: number): void {
  const pace = Math.hypot(state.speed, state.lateral);
  const left = pace > 0 ? Math.max(0, pace - SLIDING * dt) / pace : 0;
  // It turns below its own movement, which goes on in the same direction
  const turned = state.yawRate * dt;
  const [speed, lateral] = [state.speed * left, state.lateral * left];
  state.speed = speed * Math.cos(turned) + lateral * Math.sin(turned);
  state.lateral = lateral * Math.cos(turned) - speed * Math.sin(turned);
  state.yawRate = Math.sign(state.yawRate) * Math.max(0, Math.abs(state.yawRate) - SPIN_DRAG * dt);
  state.steer *= Math.exp(-dt * 5);
  state.pull = state.push = 0;
}

/** Engine, brakes and resistance along the car. */
function alongForces(state: DriveState, { throttle, handbrake }: Controls, { power, topSpeed }: Handling, dt: number): { drive: number; brake: number } {
  const { speed } = state;
  const pace = Math.abs(speed);
  if (handbrake) return { drive: 0, brake: HANDBRAKE };
  if (throttle * speed < 0 && pace > 0.4) return { drive: 0, brake: BRAKES * Math.abs(throttle) };
  if (throttle === 0) return { drive: 0, brake: COASTING };
  if (throttle < 0) return { drive: pace < REVERSE_SPEED ? PULL * 0.55 * throttle : 0, brake: 0 };
  const { gear } = engineAt(pace * 3.6, throttle, state.gear);
  if (gear > state.gear && pace > 3) state.shifting = SHIFT;
  state.gear = gear;
  state.shifting = Math.max(0, state.shifting - dt);
  const share = state.shifting > 0 ? 0.25 : 1;
  const drag = (power / topSpeed ** 3) * pace * pace;
  return { drive: Math.min(PULL, power / Math.max(1, pace)) * throttle * share - drag, brake: 0 };
}

/** Moves on by `dt` seconds, at most a hundredth or so at a time. */
export function drive(state: DriveState, controls: Controls, handling: Handling, dt: number): DriveStep {
  const { grip, wheelbase } = handling;
  const arm = wheelbase / 2;
  const { speed, lateral, yawRate } = state;
  const pace = Math.hypot(speed, lateral);

  // Hands need a moment for the wheel, and let it run back faster. In a slide they steer against it.
  const lock = steeringLock(speed, handling);
  const drift = speed > 5 ? Math.atan2(lateral, speed) : 0;
  const want = clamp(-controls.steer * lock + clamp(drift * 0.6, 0.4), FULL_LOCK);
  const hands = (Math.abs(want) < Math.abs(state.steer) ? 8 : 5) * Math.max(0.12, lock) * dt;
  state.steer += clamp(want - state.steer, hands);

  const { drive: engine, brake } = alongForces(state, controls, handling, dt);
  // Weight moves to the front when braking and to the back when accelerating
  const shift = clamp((state.pull / GRAVITY) * TIP, 0.18);
  const front = GRAVITY * grip * FRONT_GRIP * (0.5 - shift);
  const rear = GRAVITY * grip * REAR_GRIP * (0.5 + shift);

  const rolling = Math.max(3, Math.abs(speed));
  const frontSlip = Math.atan2(lateral + arm * yawRate, rolling) - state.steer * (speed < 0 ? -1 : 1);
  const rearSlip = Math.atan2(lateral - arm * yawRate, rolling);
  const frontForce = tyreForce(frontSlip) * front * spare(controls.handbrake ? 0 : brake * 0.6, front);
  const rearForce = tyreForce(rearSlip) * rear * (controls.handbrake ? HANDBRAKE_GRIP : spare(brake * 0.4 + Math.max(0, engine) * 0.6, rear));

  const slowed = Math.min(brake * dt, Math.abs(speed)) * Math.sign(speed);
  // Below walking pace the wheels simply roll where they point, and cost no speed
  const rolls = Math.max(0, Math.min(1, 1 - (pace - 1.5) / 3));
  const ahead = engine - frontForce * Math.sin(state.steer) * (1 - rolls);
  const aside = frontForce * Math.cos(state.steer) + rearForce;
  state.speed = speed + (ahead + lateral * yawRate * (1 - rolls)) * dt - slowed;
  state.lateral = lateral + (aside - speed * yawRate) * dt;
  state.yawRate = yawRate + ((arm * (frontForce * Math.cos(state.steer) - rearForce)) / (arm * arm)) * dt;
  if (controls.throttle === 0 && Math.abs(state.speed) < brake * dt) state.speed = 0;

  // Keys only know full lock, and going from side to side with them would throw the tail out.
  // The handbrake is there for those who want that.
  if (!controls.handbrake && speed > 5) {
    const most = (GRAVITY * grip) / pace;
    const wanted = clamp((speed * Math.tan(state.steer)) / wheelbase, most);
    state.yawRate += (wanted - state.yawRate) * Math.min(1, dt * STEADY);
  }

  const settle = rolls * Math.min(1, dt * 14);
  const rollRate = (state.speed * Math.tan(state.steer)) / wheelbase;
  state.yawRate += (rollRate - state.yawRate) * settle;
  state.lateral += (rollRate * arm - state.lateral) * settle;

  state.pull += (ahead - (dt > 0 ? slowed / dt : 0) - state.pull) * Math.min(1, dt * 12);
  state.push += (aside - state.push) * Math.min(1, dt * 12);

  const sliding = Math.max(Math.abs(frontSlip), Math.abs(rearSlip)) - SQUEAL;
  const locked = controls.handbrake ? 0.75 : brake > 6 && pace > 9 ? 0.3 : 0;
  const skid = pace < 3 ? 0 : Math.min(1, Math.max(sliding * 4, locked)) * Math.min(1, pace / 10);
  return { braking: brake > COASTING && pace > 0.4, skid: Math.max(0, skid) };
}
