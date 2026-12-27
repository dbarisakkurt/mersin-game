/** The keys at the bottom of the screen: shown the first few times someone walks or drives, and then out of the way. */
import { text, type TextKey } from '../systems/language';

type Activity = 'walking' | 'driving';

const KEYS: Readonly<Record<Activity, ReadonlyArray<readonly [key: string, action: TextKey]>>> = {
  walking: [['WASD', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['E', 'car'], ['J', 'missionList'], ['Tab', 'map'], ['R', 'reset']],
  driving: [['WASD', 'drive'], ['Space', 'drift'], ['H', 'horn'], ['E', 'exit'], ['J', 'missionList'], ['Tab', 'map'], ['R', 'reset']],
};
const SECONDS = 9;
/** Whoever has seen them this often knows them. */
const TIMES = 3;
const STORAGE_KEY = 'mersin-game.hints';

function readSeen(): Record<Activity, number> {
  let stored: unknown = null;
  try {
    stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    // Then they are shown once more
  }
  const { walking, driving } = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<string, unknown>;
  return { walking: Number(walking) || 0, driving: Number(driving) || 0 };
}

export class KeyHints {
  private readonly seen = readSeen();
  private activity: Activity | null = null;
  private hideAt = 0;

  constructor(private readonly root: HTMLElement) {}

  /** `time` in seconds. */
  public update(activity: Activity, time: number): void {
    if (activity !== this.activity) {
      this.activity = activity;
      this.translate();
      this.hideAt = this.seen[activity] < TIMES ? time + SECONDS : 0;
      if (this.hideAt > 0) this.remember(activity);
    }
    this.root.classList.toggle('hidden', time >= this.hideAt);
  }

  public translate(): void {
    if (!this.activity) return;
    this.root.innerHTML = KEYS[this.activity].map(([key, action]) => `<span><kbd>${key}</kbd> ${text(action)}</span>`).join('');
  }

  private remember(activity: Activity): void {
    this.seen[activity]++;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.seen));
    } catch {
      // As above
    }
  }
}
