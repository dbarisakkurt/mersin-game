/** The missions: what counts, what is left and when the game is complete. No Three.js here. */
import type { MissionsData, RaceData } from '../data/city/types';
import { circlesTouch } from './collision';
import { nameOf, text, type Named } from './language';

export const BOX_RADIUS = 1.3;
/** Of the rings on the road where a race begins and ends. */
export const RING_RADIUS = 7;
/** A race begins once the car has all but stopped in the ring, so that nobody starts one in passing. */
const START_SPEED = 1.5;

export type RaceFailure = 'time' | 'reset';

export type MissionEvent =
  | { type: 'box'; index: number; found: number; of: number }
  | { type: 'landmark'; found: number; of: number }
  | { type: 'raceStarted'; race: RaceData }
  | { type: 'raceWon'; race: RaceData; seconds: number }
  | { type: 'raceFailed'; race: RaceData; reason: RaceFailure }
  | { type: 'missionDone'; mission: MissionId; done: number; of: number }
  | { type: 'gameDone'; seconds: number };

/** `boxes`, `landmarks` or the id of a race. */
export type MissionId = string;

export interface MissionStatus {
  id: MissionId;
  done: boolean;
  found: number;
  of: number;
  /** For the races and deliveries. */
  race?: RaceData;
}

/** Deliveries bring money, but the game is complete without them. */
export const isSideMission = ({ race }: Pick<MissionStatus, 'race'>): boolean => race?.cargo !== undefined;

export interface MissionPin extends Named {
  kind: 'start' | 'delivery' | 'finish';
  x: number;
  z: number;
}

/** What has been done so far, for the saved game. A race under way is not part of it. */
export interface MissionProgress {
  boxes: number[];
  landmarks: string[];
  races: string[];
  /** Playing time. */
  seconds: number;
}

export interface MissionInput {
  /** Seconds since the last call; 0 while the game is paused. */
  dt: number;
  x: number;
  z: number;
  radius: number;
  driving: boolean;
  /** Metres per second, negative in reverse. */
  speed: number;
}

export class Missions {
  /** Races and deliveries. */
  private readonly runs: readonly RaceData[];
  private readonly boxes = new Set<number>();
  private readonly visited = new Set<string>();
  private readonly won = new Set<string>();
  private readonly announced = new Set<MissionId>();
  private race: { data: RaceData; left: number } | null = null;
  private seconds = 0;
  private shownPins: readonly MissionPin[];

  constructor(private readonly data: MissionsData, private readonly landmarks: ReadonlyArray<{ id: string; name: string; x: number; z: number }>) {
    this.runs = [...data.races, ...data.deliveries];
    this.shownPins = this.findPins();
  }

  /** The race or delivery under way and its seconds left. */
  public get running(): { readonly data: RaceData; readonly left: number } | null {
    return this.race;
  }

  public get status(): MissionStatus[] {
    const count = (id: MissionId, found: number, of: number): MissionStatus => ({ id, found, of, done: found === of });
    return [
      count('boxes', this.boxes.size, this.data.boxes.length),
      count('landmarks', this.visited.size, this.landmarks.length),
      ...this.runs.map((race) => ({ ...count(race.id, this.won.has(race.id) ? 1 : 0, 1), race })),
    ];
  }

  public get progress(): MissionProgress {
    return { boxes: [...this.boxes], landmarks: [...this.visited], races: [...this.won], seconds: this.seconds };
  }

  /** Goes on from a saved game, without announcing again what was done. What the game no longer has is left out. */
  public restore({ boxes, landmarks, races, seconds }: MissionProgress): void {
    for (const set of [this.boxes, this.visited, this.won, this.announced]) set.clear();
    this.race = null;
    this.seconds = seconds;
    for (const index of boxes) if (index in this.data.boxes) this.boxes.add(index);
    for (const id of landmarks) if (this.landmarks.some((landmark) => landmark.id === id)) this.visited.add(id);
    for (const id of races) if (this.runs.some((race) => race.id === id)) this.won.add(id);
    for (const { id, done } of this.mainStatus) if (done) this.announced.add(id);
    this.shownPins = this.findPins();
  }

  public isBoxFound(index: number): boolean {
    return this.boxes.has(index);
  }

  /** What to show on the map: race starts still open, or only the finish during a race. The boxes are hidden; the player has to find them. */
  public get pins(): readonly MissionPin[] {
    return this.shownPins;
  }

  /** The race whose start ring one is in. */
  public startAt(x: number, z: number): RaceData | null {
    if (this.race) return null;
    return this.runs.find(({ id, from }) => !this.won.has(id) && Math.hypot(from.x - x, from.z - z) < RING_RADIUS) ?? null;
  }

  /** Closest place that brings a mission forward; null for the boxes, whose places stay secret. */
  public nextGoal(id: MissionId, x: number, z: number): (Named & { x: number; z: number }) | null {
    const race = this.runs.find((candidate) => candidate.id === id);
    if (race) {
      if (this.won.has(id)) return null;
      if (this.race?.data === race) return race.to;
      return { name: text(race.cargo ? 'pickup' : 'raceStart', { from: nameOf(race.from) }), x: race.from.x, z: race.from.z };
    }
    if (id === 'boxes') return null;
    const open = this.landmarks.filter((landmark) => !this.visited.has(landmark.id));
    const distance = (goal: { x: number; z: number }): number => Math.hypot(goal.x - x, goal.z - z);
    return open.length ? open.reduce((a, b) => (distance(b) < distance(a) ? b : a)) : null;
  }

  public update({ dt, x, z, radius, driving, speed }: MissionInput): MissionEvent[] {
    if (dt <= 0) return [];
    const events: MissionEvent[] = [];
    if (!this.complete) this.seconds += dt;

    this.data.boxes.forEach((box, index) => {
      if (this.boxes.has(index) || !circlesTouch(x, z, radius, box.x, box.z, BOX_RADIUS)) return;
      this.boxes.add(index);
      events.push({ type: 'box', index, found: this.boxes.size, of: this.data.boxes.length });
    });

    if (this.race) {
      const { data } = this.race;
      this.race.left -= dt;
      if (Math.hypot(data.to.x - x, data.to.z - z) < RING_RADIUS + radius) {
        events.push({ type: 'raceWon', race: data, seconds: data.seconds - this.race.left });
        this.won.add(data.id);
        this.race = null;
      } else if (this.race.left <= 0) {
        this.race = null;
        events.push({ type: 'raceFailed', race: data, reason: 'time' });
      }
    } else if (driving && Math.abs(speed) < START_SPEED) {
      const data = this.startAt(x, z);
      if (data) {
        this.race = { data, left: data.seconds };
        events.push({ type: 'raceStarted', race: data });
      }
    }
    return this.finish(events);
  }

  /** The information of a landmark was opened. */
  public visitLandmark(id: string): MissionEvent[] {
    if (this.visited.has(id) || !this.landmarks.some((landmark) => landmark.id === id)) return [];
    this.visited.add(id);
    return this.finish([{ type: 'landmark', found: this.visited.size, of: this.landmarks.length }]);
  }

  /** The player was put back to the start of the game. */
  public stopRace(): MissionEvent[] {
    if (!this.race) return [];
    const { data } = this.race;
    this.race = null;
    return this.finish([{ type: 'raceFailed', race: data, reason: 'reset' }]);
  }

  /** Without the deliveries. */
  private get mainStatus(): MissionStatus[] {
    return this.status.filter((status) => !isSideMission(status));
  }

  private get complete(): boolean {
    return this.announced.size === this.data.races.length + 2;
  }

  /** Adds what follows from the events: missions done, and with the last one the game. */
  private finish(events: MissionEvent[]): MissionEvent[] {
    if (!events.length) return events;
    this.shownPins = this.findPins();
    const status = this.mainStatus;
    for (const { id, done } of status) {
      if (!done || this.announced.has(id)) continue;
      this.announced.add(id);
      events.push({ type: 'missionDone', mission: id, done: this.announced.size, of: status.length });
      if (this.complete) events.push({ type: 'gameDone', seconds: this.seconds });
    }
    return events;
  }

  private findPins(): MissionPin[] {
    if (this.race) return [{ kind: 'finish', ...this.race.data.to }];
    return this.runs.flatMap(({ id, from, cargo }): MissionPin[] => (this.won.has(id) ? [] : [{ kind: cargo ? 'delivery' : 'start', ...from }]));
  }
}
