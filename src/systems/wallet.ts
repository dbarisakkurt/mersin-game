/** The player's money, in whole lira. No Three.js here. */
import type { MissionsData } from '../data/city/types';
import { formatNumber } from './language';
import type { MissionEvent } from './missions';

export const formatMoney = (lira: number): string => `₺${formatNumber(lira)}`;

/** What an event of the missions pays. */
export function rewardFor(event: MissionEvent, rewards: MissionsData['rewards']): number {
  switch (event.type) {
    case 'box': return rewards.box;
    case 'landmark': return rewards.landmark;
    case 'raceWon': return event.race.reward;
    default: return 0;
  }
}

export class Wallet {
  constructor(private lira: number) {}

  public get balance(): number {
    return this.lira;
  }

  public earn(amount: number): void {
    this.lira += amount;
  }

  /** Pays if there is enough money; otherwise nothing happens. */
  public spend(amount: number): boolean {
    if (amount > this.lira) return false;
    this.lira -= amount;
    return true;
  }

  /** Back to a known amount, from a saved game. */
  public restore(amount: number): void {
    this.lira = amount;
  }
}
