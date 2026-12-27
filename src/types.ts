import type { VehicleData } from './entities/vehicleSpecs';
import type { MissionPin } from './systems/missions';
import type { Guidance } from './systems/navigation';
import type { Point } from './world/geo';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
  /** Turn of the box around its own centre, in radians (Three.js `rotation.y`). */
  rotY?: number;
  /** Only in the way of those whose feet or wheels are between these heights, where one road passes below another. */
  minY?: number;
  maxY?: number;
  /** Keeps vehicles out, but lets people through, like the posts in a gate. */
  vehiclesOnly?: boolean;
  /** For vehicles that are driving around and can be knocked away. */
  body?: MovingBody;
  /** A vehicle left here by its driver. */
  parked?: ParkedVehicle;
}

export interface ParkedVehicle {
  data: VehicleData;
  /** From the axes of the box to the direction the vehicle faces, in radians. */
  turn: number;
}

export interface MovingBody {
  /** In cars: 1 is as heavy as the player's. */
  mass: number;
  vx: number;
  vz: number;
  /** Changes its velocity in a crash; off centre, `at` a point of the world, it also begins to turn. */
  push: (vx: number, vz: number, at?: { x: number; z: number }) => void;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuildingFootprint {
  x: number;
  z: number;
  width: number;
  depth: number;
  color: string;
  label?: string;
  /** Turn around the centre, in radians. */
  rotY?: number;
}

export interface LandmarkMarker {
  id: string;
  /** Landmarks have an information point in the city; other important places only a pin. */
  kind: 'landmark' | 'place';
  /** In English and Turkish. */
  name: string;
  nameTr: string;
  x: number;
  z: number;
}

export interface ParkArea {
  x: number;
  z: number;
  width: number;
  depth: number;
  rotY?: number;
}

export interface LandmarkInfo {
  id: string;
  name: string;
  kicker: string;
  kickerTr: string;
  paragraphs: string[];
  paragraphsTr: string[];
  x: number;
  z: number;
  groundY: number;
  color: string;
}

export interface MapLayoutData {
  bounds: WorldBounds;
  /** Shoreline from west to east; the sea is south of it. */
  coast: readonly Point[];
  river: { width: number; points: readonly Point[] };
  parks: ParkArea[];
  buildings: BuildingFootprint[];
  landmarks: LandmarkMarker[];
  /** Roads and railway lines, as centre lines. */
  paths: MapPath[];
}

export interface MapPath {
  kind: 'main' | 'street' | 'rail' | 'runway' | 'walk';
  width: number;
  points: readonly Point[];
  /** As in OpenStreetMap, in Turkish. */
  label?: string;
  /** Has a planted median. */
  divided?: boolean;
}

export type Heading = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export type GameMode = 'title' | 'foot' | 'driving';

export interface HudSnapshot {
  /** Seconds since the page was opened. */
  time: number;
  mode: GameMode;
  speedKmh: number;
  gear: string;
  /** What E does to the vehicle next to the player. */
  carAction: 'enter' | 'steal' | null;
  muted: boolean;
  mapOpen: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  carX: number;
  carZ: number;
  carYaw: number;
  cameraYaw: number;
  heading: Heading;
  zoneLabel: string;
  /** Directions to the chosen destination. */
  guidance: Guidance | null;
  missionPins: readonly MissionPin[];
}
