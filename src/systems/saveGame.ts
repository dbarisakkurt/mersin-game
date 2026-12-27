/** The saved game: what is in it, and keeping it in the browser. No Three.js here. */
import { isKnownVehicle, type VehicleData } from '../entities/vehicleSpecs';
import type { TimeOfDay } from '../world/night';
import { parseCharacter, type Character } from './character';
import type { MissionProgress } from './missions';

const KEY = 'mersin-game.save';
/** Goes up when older saves can no longer be read. */
const VERSION = 1;

export interface SavedSpot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface SaveData {
  money: number;
  time: TimeOfDay;
  /** What the player looks like. Saves from before there was a choice do not have it. */
  character: Character;
  missions: MissionProgress;
  player: SavedSpot;
  car: SavedSpot & { damage: number; data: VehicleData };
}

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isSpot = (value: unknown): value is Fields & SavedSpot => isFields(value) && ['x', 'y', 'z', 'yaw'].every((key) => Number.isFinite(value[key]));
const isListOf = (value: unknown, type: 'string' | 'number'): boolean => Array.isArray(value) && value.every((item) => typeof item === type);

const isProgress = (value: unknown): value is MissionProgress =>
  isFields(value) && isListOf(value.boxes, 'number') && isListOf(value.landmarks, 'string') && isListOf(value.races, 'string') && isAmount(value.seconds);

/** Null for anything that is not a complete save of this version. */
export function parseSave(text: string): SaveData | null {
  let save: unknown;
  try {
    save = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isFields(save) || save.version !== VERSION) return null;
  const { money, time, missions, player, car } = save;
  if (!Number.isInteger(money) || !isAmount(money) || (time !== 'day' && time !== 'night') || !isProgress(missions) || !isSpot(player)) return null;
  if (!isSpot(car) || !isAmount(car.damage) || !isKnownVehicle(car.data)) return null;
  return { money, time, character: parseCharacter(save.character), missions, player, car: { x: car.x, y: car.y, z: car.z, yaw: car.yaw, damage: car.damage, data: car.data } };
}

export class SaveStore {
  /** `storage` returns the storage of the browser, which throws where it is blocked. */
  constructor(private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => window.localStorage) {}

  public load(): SaveData | null {
    try {
      const text = this.storage().getItem(KEY);
      return text === null ? null : parseSave(text);
    } catch {
      return null;
    }
  }

  /** False if the browser does not allow it or has no room; the game goes on without. */
  public write(save: SaveData): boolean {
    try {
      this.storage().setItem(KEY, JSON.stringify({ version: VERSION, ...save }));
      return true;
    } catch {
      return false;
    }
  }
}
