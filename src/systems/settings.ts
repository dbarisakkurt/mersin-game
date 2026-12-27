/** What the player chose in the settings, kept in the browser apart from the saved game. */
import type { Language } from './language';
import type { Units } from './units';

/** Without corner shadows and glow, and with a coarser picture, on slow computers. */
export type GraphicsQuality = 'high' | 'low';

const KEY = 'mersin-game.settings';

export interface Settings {
  language: Language;
  units: Units;
  sound: boolean;
  graphics: GraphicsQuality;
}

const DEFAULTS: Readonly<Settings> = { language: 'en', units: 'metric', sound: true, graphics: 'high' };

/** Anything missing or broken falls back to its default. */
export function parseSettings(text: string | null): Settings {
  let stored: unknown = null;
  try {
    stored = JSON.parse(text ?? 'null');
  } catch {
    // The defaults will do
  }
  const { language, units, sound, graphics } = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<string, unknown>;
  return {
    language: language === 'en' || language === 'tr' ? language : DEFAULTS.language,
    units: units === 'metric' || units === 'imperial' ? units : DEFAULTS.units,
    sound: typeof sound === 'boolean' ? sound : DEFAULTS.sound,
    graphics: graphics === 'high' || graphics === 'low' ? graphics : DEFAULTS.graphics,
  };
}

export class SettingsStore {
  private settings: Settings;
  private readonly listeners: Array<(settings: Readonly<Settings>) => void> = [];

  /** `storage` returns the storage of the browser, which throws where it is blocked. */
  constructor(private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => window.localStorage) {
    let text: string | null = null;
    try {
      text = this.storage().getItem(KEY);
    } catch {
      // Nothing can be kept here; the settings last until the page is closed
    }
    this.settings = parseSettings(text);
  }

  public get current(): Readonly<Settings> {
    return this.settings;
  }

  /** Calls back at once, and again after every change. */
  public listen(listener: (settings: Readonly<Settings>) => void): void {
    this.listeners.push(listener);
    listener(this.settings);
  }

  public change(changes: Partial<Settings>): void {
    this.settings = { ...this.settings, ...changes };
    try {
      this.storage().setItem(KEY, JSON.stringify(this.settings));
    } catch {
      // As above
    }
    for (const listener of this.listeners) listener(this.settings);
  }
}
