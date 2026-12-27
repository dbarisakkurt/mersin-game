/** Where the car can be repaired, and for how much. No Three.js here. */
import { sites } from '../data/city';
import { SITE_PLOTS } from '../world/layout';
import { plotContains } from '../world/plots';

const REPAIR_TYPES: ReadonlySet<string> = new Set(['gasStation', 'industrialEstate']);
const repairIds = new Set(sites.filter(({ type }) => REPAIR_TYPES.has(type)).map(({ id }) => id));
export const REPAIR_PLOTS = SITE_PLOTS.filter(({ id }) => repairIds.has(id));

const CALL_OUT = 300;
const PER_DAMAGE = 2500;
/** From here on a wreck costs no more. */
const WRECK = 2;
const ROUND_TO = 50;

export const isRepairPlace = (x: number, z: number): boolean => REPAIR_PLOTS.some((plot) => plotContains(plot, x, z));

/** Price in lira for the damage of a car, which starts at 0 and smokes from 1 on. */
export const repairPrice = (damage: number): number =>
  damage <= 0 ? 0 : Math.round((CALL_OUT + PER_DAMAGE * Math.min(WRECK, damage)) / ROUND_TO) * ROUND_TO;
