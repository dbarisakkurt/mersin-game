/** The settings of the main menu, and the units they change. */
import { describe, expect, it } from 'vitest';
import { parseSettings, SettingsStore } from '../../src/systems/settings';
import { formatDistance, speedIn } from '../../src/systems/units';

describe('units', () => {
  it('show the speed in km/h or mph', () => {
    expect([0, 50, 100].map((kmh) => speedIn(kmh, 'metric'))).toEqual([0, 50, 100]);
    expect([0, 50, 100].map((kmh) => speedIn(kmh, 'imperial'))).toEqual([0, 31, 62]);
  });

  it('give distances in feet, then miles', () => {
    expect([4, 123, 290, 300, 2345].map((metres) => formatDistance(metres, 'imperial'))).toEqual(['0 ft', '400 ft', '950 ft', '0.2 mi', '1.5 mi']);
  });
});

describe('settings', () => {
  it('are kept for the next visit, and told to everybody who listens', () => {
    const kept = new Map<string, string>();
    const storage = () => ({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
    const store = new SettingsStore(storage);
    const heard: string[] = [];
    store.listen(({ units }) => heard.push(units));
    store.change({ units: 'imperial' });
    expect(heard).toEqual(['metric', 'imperial']);
    expect(new SettingsStore(storage).current).toEqual({ language: 'en', units: 'imperial', sound: true, graphics: 'high' });
  });

  it('fall back to the defaults when they are broken', () => {
    for (const broken of [null, '', '{', 'null', '[]', '{"units":"knots","sound":1,"language":"de"}']) expect(parseSettings(broken)).toEqual({ language: 'en', units: 'metric', sound: true, graphics: 'high' });
    expect(parseSettings('{"units":"imperial","language":"tr"}')).toEqual({ language: 'tr', units: 'imperial', sound: true, graphics: 'high' });
  });

  it('still change where the browser blocks the storage', () => {
    const store = new SettingsStore(() => { throw new Error('blocked'); });
    store.change({ sound: false });
    expect(store.current.sound).toBe(false);
  });
});
