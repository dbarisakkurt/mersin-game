/** Money, repairs and the saved game. */
import { describe, expect, it } from 'vitest';
import { missions as data } from '../../src/data/city';
import { OWN_CAR } from '../../src/entities/vehicleSpecs';
import { isRepairPlace, REPAIR_PLOTS, repairPrice } from '../../src/systems/garage';
import { Missions } from '../../src/systems/missions';
import { changeCharacter, DEFAULT_CHARACTER } from '../../src/systems/character';
import { parseSave, SaveStore, type SaveData } from '../../src/systems/saveGame';
import { formatMoney, rewardFor, Wallet } from '../../src/systems/wallet';
import { LANDMARK_INFOS } from '../../src/world/landmarkInfo';
import { nearestRoad } from '../../src/world/roadNetwork';

const save: SaveData = {
  money: 1250, time: 'night', character: changeCharacter(DEFAULT_CHARACTER, 'gender', 'woman'),
  missions: { boxes: [0, 3], landmarks: [LANDMARK_INFOS[1].id], races: [data.races[0].id], seconds: 321.5 },
  player: { x: 1, y: 0, z: -2, yaw: 0.5 },
  car: { x: 5, y: 0, z: -2, yaw: 1, damage: 0.4, data: { ...OWN_CAR } },
};
const text = (changes: object = {}): string => JSON.stringify({ version: 1, ...save, ...changes });

describe('money', () => {
  it('is earned, and spent only if there is enough', () => {
    const wallet = new Wallet(500);
    wallet.earn(250);
    expect(wallet.spend(751)).toBe(false);
    expect(wallet.balance).toBe(750);
    expect(wallet.spend(750)).toBe(true);
    expect(wallet.balance).toBe(0);
    expect(formatMoney(12500)).toBe('₺12,500');
  });

  it('is paid for boxes, landmarks and races won', () => {
    const [race] = data.races;
    expect(rewardFor({ type: 'box', index: 0, found: 1, of: 5 }, data.rewards)).toBe(data.rewards.box);
    expect(rewardFor({ type: 'landmark', found: 1, of: 12 }, data.rewards)).toBe(data.rewards.landmark);
    expect(rewardFor({ type: 'raceWon', race, seconds: 90 }, data.rewards)).toBe(race.reward);
    expect(rewardFor({ type: 'raceFailed', race, reason: 'time' }, data.rewards)).toBe(0);
    const amounts = [data.startMoney, data.rewards.box, data.rewards.landmark, ...data.races.map(({ reward }) => reward)];
    expect(amounts.every((amount) => Number.isInteger(amount) && amount > 0)).toBe(true);
  });
});

describe('repairs', () => {
  it('are offered at the petrol stations and in the industrial estate, all of them beside a road', () => {
    expect(REPAIR_PLOTS).toHaveLength(6);
    for (const { id, x, z, width, depth } of REPAIR_PLOTS) {
      expect(isRepairPlace(x, z), id).toBe(true);
      expect(nearestRoad(x, z)?.distance ?? Infinity, id).toBeLessThan(Math.max(width, depth));
    }
    expect(isRepairPlace(0, 0)).toBe(false);
  });

  it('cost more for more damage, up to a limit', () => {
    expect(repairPrice(0)).toBe(0);
    expect(repairPrice(0.01)).toBeGreaterThan(0);
    expect(repairPrice(1)).toBeGreaterThan(repairPrice(0.3));
    expect(repairPrice(9)).toBe(repairPrice(2));
    expect(repairPrice(0.37) % 50).toBe(0);
  });
});

describe('the saved game', () => {
  it('comes back as it was written', () => {
    const kept = new Map<string, string>();
    const store = new SaveStore(() => ({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) }));
    expect(store.load()).toBeNull();
    expect(store.write(save)).toBe(true);
    expect(store.load()).toEqual(save);
  });

  it('is ignored when it is broken or from another version', () => {
    expect(parseSave(text())).toEqual(save);
    for (const broken of [
      '', '{', 'null', '[]', text({ version: 2 }), text({ money: -5 }), text({ money: 1.5 }), text({ time: 'noon' }), text({ player: { x: 1 } }),
      text({ missions: { ...save.missions, boxes: ['a'] } }), text({ car: { ...save.car, x: null } }),
      text({ car: { ...save.car, data: { plate: '33', body: 'tank' } } }), text({ car: { ...save.car, data: { plate: '33', body: 'toString' } } }),
    ]) expect(parseSave(broken), broken).toBeNull();
  });

  it('does not stop the game where the browser blocks it', () => {
    const store = new SaveStore(() => { throw new Error('blocked'); });
    expect(store.load()).toBeNull();
    expect(store.write(save)).toBe(false);
  });

  it('goes on with the missions without paying or announcing them again', () => {
    const before = new Missions(data, LANDMARK_INFOS);
    const still = { dt: 1, radius: 1, driving: false, speed: 0 };
    for (const box of data.boxes) before.update({ ...still, ...box });
    before.visitLandmark(LANDMARK_INFOS[0].id);
    const after = new Missions(data, LANDMARK_INFOS);
    after.restore(before.progress);
    expect(after.progress).toEqual(before.progress);
    expect(after.status).toEqual(before.status);
    expect(after.update({ ...still, ...data.boxes[0] })).toEqual([]);
    expect(after.visitLandmark(LANDMARK_INFOS[0].id)).toEqual([]);
    expect(after.visitLandmark(LANDMARK_INFOS[1].id).map(({ type }) => type)).toEqual(['landmark']);
  });

  it('leaves out what the game no longer has', () => {
    const missions = new Missions(data, LANDMARK_INFOS);
    missions.restore({ boxes: [1, 99, -1], landmarks: ['gone'], races: ['gone', data.races[0].id], seconds: 5 });
    expect(missions.progress).toEqual({ boxes: [1], landmarks: [], races: [data.races[0].id], seconds: 5 });
    expect(missions.pins).toHaveLength(data.races.length - 1 + data.deliveries.length);
  });
});
