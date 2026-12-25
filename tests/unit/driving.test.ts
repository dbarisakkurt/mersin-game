/** How cars accelerate, brake, corner and slide. */
import { describe, expect, it } from 'vitest';
import { handlingOf, OWN_CAR, type VehicleData } from '../../src/entities/vehicleSpecs';
import { drive, slide, standing, steeringLock, tyreForce, type Controls, type DriveState } from '../../src/systems/driving';

const DT = 1 / 120;
const gas = (throttle: number, steer = 0, handbrake = false): Controls => ({ throttle, steer, handbrake });

interface Run {
  state: DriveState;
  yaw: number;
  x: number;
  z: number;
  loudest: number;
}

function run(seconds: number, controls: (time: number) => Controls, speed = 0, data: VehicleData = OWN_CAR, dt = DT): Run {
  const it: Run = { state: { ...standing(), speed }, yaw: 0, x: 0, z: 0, loudest: 0 };
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    it.yaw += it.state.yawRate * dt;
    it.loudest = Math.max(it.loudest, drive(it.state, controls(i * dt), handlingOf(data), dt).skid);
    it.x += (Math.sin(it.yaw) * it.state.speed + Math.cos(it.yaw) * it.state.lateral) * dt;
    it.z += (Math.cos(it.yaw) * it.state.speed - Math.sin(it.yaw) * it.state.lateral) * dt;
  }
  return it;
}

function secondsTo(kmh: number, data: VehicleData = OWN_CAR): number {
  const state = standing();
  for (let t = 0; t < 60; t += DT) {
    drive(state, gas(1), handlingOf(data), DT);
    if (state.speed * 3.6 >= kmh) return t;
  }
  return Infinity;
}

describe('engine and brakes', () => {
  it('takes a family car to 100 km/h in a believable time, and pulls less the faster it goes', () => {
    expect(secondsTo(100)).toBeGreaterThan(4.5);
    expect(secondsTo(100)).toBeLessThan(9);
    expect(secondsTo(100) - secondsTo(50)).toBeGreaterThan(secondsTo(50));
  });

  it('gives every kind of vehicle a character of its own', () => {
    const [police, own, old, bus] = [{ vehicle: 'policeCar' }, {}, { body: 'classic' }, { vehicle: 'bus' }].map((kind) => ({ plate: '', ...kind }) as VehicleData);
    expect(secondsTo(80, police)).toBeLessThan(secondsTo(80, own));
    expect(secondsTo(80, own)).toBeLessThan(secondsTo(80, old));
    expect(secondsTo(80, old)).toBeLessThan(secondsTo(80, bus));
    expect(run(60, () => gas(1), 0, bus).state.speed * 3.6).toBeLessThan(100);
    expect(run(60, () => gas(1), 0, police).state.speed * 3.6).toBeGreaterThan(170);
  });

  it('stops from 90 km/h within the length of a football pitch, sooner than with the handbrake or by coasting', () => {
    const wayToStop = (controls: Controls): number => {
      const it: DriveState = { ...standing(), speed: 25 };
      let way = 0;
      for (let t = 0; t < 40 && it.speed > 0.4; t += DT) {
        drive(it, controls, handlingOf(OWN_CAR), DT);
        way += it.speed * DT;
      }
      return way;
    };
    expect(wayToStop(gas(-1))).toBeGreaterThan(25);
    expect(wayToStop(gas(-1))).toBeLessThan(50);
    expect(wayToStop(gas(0, 0, true))).toBeGreaterThan(wayToStop(gas(-1)));
    expect(wayToStop(gas(0))).toBeGreaterThan(wayToStop(gas(0, 0, true)) * 2);
  });

  it('comes to a full stop without gas, and reverses at a modest speed', () => {
    expect(run(20, () => gas(0), 8).state).toMatchObject({ speed: 0 });
    const back = run(12, () => gas(-1)).state.speed;
    expect(back).toBeLessThan(-7);
    expect(back).toBeGreaterThan(-12);
  });

  it('pulls away with the wheels turned as well', () => {
    for (const throttle of [1, -1]) expect(Math.abs(run(2, () => gas(throttle, 1)).state.speed)).toBeGreaterThan(4);
  });

  it('shifts weight: back when accelerating, forwards when braking', () => {
    expect(run(0.6, () => gas(1), 5).state.pull).toBeGreaterThan(2);
    expect(run(0.6, () => gas(-1), 25).state.pull).toBeLessThan(-6);
  });
});

describe('cornering', () => {
  it('turns right for D and left for A, the other way round in reverse', () => {
    expect(run(1, () => gas(0.3, 1), 10).yaw).toBeLessThan(-0.3);
    expect(run(1, () => gas(0.3, -1), 10).yaw).toBeGreaterThan(0.3);
    expect(run(2, () => gas(-1, 1), -4).yaw).toBeGreaterThan(0.2);
  });

  it('takes a wider bend the faster it goes, within the grip of the tyres', () => {
    const radius = (speed: number): number => {
      const { state } = run(2.5, () => gas(0.35, 1), speed);
      return Math.abs(state.speed / state.yawRate);
    };
    expect(radius(7)).toBeLessThan(radius(14));
    expect(radius(14)).toBeLessThan(radius(25));
    for (const speed of [7, 14, 25]) {
      const { state } = run(2.5, () => gas(0.35, 1), speed);
      expect(Math.abs(state.speed * state.yawRate), `${speed} m/s`).toBeLessThan(12);
    }
  });

  it('gives the hands time to turn the wheel, and allows only small angles at speed', () => {
    expect(Math.abs(run(0.05, () => gas(0, 1), 15).state.steer)).toBeLessThan(steeringLock(15, handlingOf(OWN_CAR)) * 0.5);
    expect(steeringLock(3, handlingOf(OWN_CAR))).toBeGreaterThan(0.5);
    expect(steeringLock(30, handlingOf(OWN_CAR))).toBeLessThan(0.15);
  });

  it('stays controllable in a quick lane change at 100 km/h', () => {
    const { yaw, state } = run(5, (t) => gas(0.4, t < 0.5 ? 1 : t < 1 ? -1 : 0), 28);
    expect(Math.abs(yaw)).toBeLessThan(0.4);
    expect(Math.abs(state.yawRate)).toBeLessThan(0.05);
    expect(Math.abs(state.lateral)).toBeLessThan(0.2);
  });

  it('throws the tail out with the handbrake, and only then', () => {
    const plain = run(1, () => gas(0, 1), 16);
    const pulled = run(1, () => gas(0, 1, true), 16);
    expect(Math.abs(pulled.yaw)).toBeGreaterThan(Math.abs(plain.yaw) * 1.5);
    expect(pulled.loudest).toBeGreaterThan(0.6);
    expect(plain.loudest).toBeLessThan(0.4);
  });

  it('has tyres that push back the most at a moderate slip', () => {
    const force = [0.02, 0.05, 0.1, 0.18, 0.5, 1.2].map((slip) => -tyreForce(slip));
    expect(force[0]).toBeLessThan(force[1]);
    expect(force[1]).toBeLessThan(force[2]);
    expect(force[3]).toBeGreaterThan(force[5]);
    expect(tyreForce(-0.1)).toBeCloseTo(force[2]);
  });

  it('drives alike at 60 and at 144 pictures a second', () => {
    const plan = (t: number): Controls => gas(1, t > 1 && t < 2.2 ? 1 : 0);
    const [slow, quick] = [run(4, plan, 5, OWN_CAR, 1 / 120), run(4, plan, 5, OWN_CAR, 1 / 144)];
    expect(Math.hypot(slow.x - quick.x, slow.z - quick.z)).toBeLessThan(1.5);
  });

  it('never blows up, whatever the player does', () => {
    let seed = 5;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const state = standing();
    let controls = gas(0);
    for (let i = 0; i < 40000; i++) {
      if (i % 25 === 0) controls = gas(Math.round(random() * 2 - 1), Math.round(random() * 2 - 1), random() < 0.2);
      drive(state, controls, handlingOf(OWN_CAR), DT);
      expect(Math.hypot(state.speed, state.lateral)).toBeLessThan(60);
      expect(Math.abs(state.yawRate)).toBeLessThan(8);
    }
  });
});

describe('steering with keys', () => {
  it.each([15, 24, 35])('does not throw the tail out from side to side at %i m/s', (speed) => {
    const data = OWN_CAR;
    let furthest = 0;
    const state: DriveState = { ...standing(), speed };
    // Half a second left, half a second right, for a while
    for (let t = 0; t < 8; t += DT) {
      drive(state, gas(state.speed < speed ? 1 : 0, Math.floor(t * 2) % 2 ? 1 : -1), handlingOf(data), DT);
      furthest = Math.max(furthest, Math.abs(Math.atan2(state.lateral, state.speed)));
    }
    expect(furthest).toBeLessThan(0.2);
    expect(run(1.2, () => gas(0, 1, true), speed, data).state).toSatisfy((it: DriveState) => Math.abs(Math.atan2(it.lateral, Math.abs(it.speed))) > 0.3);
  });
});

describe('sliding with locked wheels', () => {
  it('keeps its direction while the car turns below it, and ends', () => {
    const state: DriveState = { ...standing(), speed: 12, yawRate: 3 };
    let yaw = 0;
    let [x, z] = [0, 0];
    for (let i = 0; i < 360; i++) {
      yaw += state.yawRate * DT;
      slide(state, DT);
      x += (Math.sin(yaw) * state.speed + Math.cos(yaw) * state.lateral) * DT;
      z += (Math.cos(yaw) * state.speed - Math.sin(yaw) * state.lateral) * DT;
    }
    expect(yaw).toBeGreaterThan(1);
    expect(z).toBeGreaterThan(8);
    expect(Math.abs(x)).toBeLessThan(0.5);
    expect(state).toMatchObject({ speed: 0, yawRate: 0 });
  });
});
