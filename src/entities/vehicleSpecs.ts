/** How every kind of vehicle drives. No Three.js here. */
import type { TrafficCarData } from '../data/city/types';
import type { Handling } from '../systems/driving';

export type ServiceVehicle = NonNullable<TrafficCarData['vehicle']> | 'policeCar' | 'fireTruck';

/** What a vehicle looks like: enough to build it again somewhere else. */
export interface VehicleData extends Pick<TrafficCarData, 'plate' | 'paint' | 'body' | 'route' | 'destination'> {
  vehicle?: ServiceVehicle;
  /** A bus that was parked, and so has no passengers. */
  isEmpty?: boolean;
}

/** The car the player begins with: the most common family saloon of the country. */
export const OWN_CAR: Readonly<VehicleData> = { plate: '33 MRS 33', body: 'sedan', paint: '#7c1d1f' };

type Kind = NonNullable<VehicleData['body']> | ServiceVehicle;

/** Power in watts per kilogram, grip of the tyres, top speed in m/s, distance of the axles. */
const KINDS: Record<Kind, readonly [power: number, grip: number, topSpeed: number, wheelbase: number]> = {
  hatchback: [100, 0.98, 46, 2.5],
  sedan: [112, 1, 48, 2.64],
  taxi: [100, 0.97, 46, 2.64],
  suv: [102, 0.92, 45, 2.67],
  van: [82, 0.88, 41, 2.75],
  classic: [78, 0.84, 40, 2.42],
  crossover: [150, 1.02, 50, 2.89],
  policeCar: [150, 1.06, 54, 2.64],
  minivan: [68, 0.84, 38, 3.2],
  ambulance: [84, 0.86, 42, 3.6],
  bus: [40, 0.72, 27, 5.9],
  garbageTruck: [36, 0.7, 24, 4.6],
  fireTruck: [46, 0.74, 29, 4.8],
};

export const kindOf = ({ vehicle, body }: VehicleData): Kind => vehicle ?? body ?? 'sedan';

/** Whether something read from a saved game is a vehicle that can be built. */
export function isKnownVehicle(data: unknown): data is VehicleData {
  if (typeof data !== 'object' || data === null) return false;
  const { plate, paint, body, vehicle, route, destination } = data as Record<string, unknown>;
  const isText = (value: unknown): boolean => value === undefined || typeof value === 'string';
  const isKind = (value: unknown): boolean => value === undefined || (typeof value === 'string' && Object.hasOwn(KINDS, value));
  return typeof plate === 'string' && [paint, route, destination].every(isText) && [body, vehicle].every(isKind);
}

/** Vehicles are the heavier the longer they are; 1 is an ordinary car. */
export const massOf = (halfLength: number): number => (halfLength / 2.25) ** 2;

export function handlingOf(data: VehicleData): Handling {
  const [power, grip, topSpeed, wheelbase] = KINDS[kindOf(data)];
  return { power, grip, topSpeed, wheelbase };
}
