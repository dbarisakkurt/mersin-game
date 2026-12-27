import { formatNumber } from './language';

/** Kilometres or miles, as the player chose in the settings. */
export type Units = 'metric' | 'imperial';

export const SPEED_UNITS: Readonly<Record<Units, string>> = { metric: 'KM/H', imperial: 'MPH' };

const MILES_PER_KM = 0.621371;
const FEET_PER_METRE = 3.28084;

/** What the speedometer shows. */
export function speedIn(kmh: number, units: Units): number {
  return Math.round(units === 'imperial' ? kmh * MILES_PER_KM : kmh);
}

export function formatDistance(metres: number, units: Units): string {
  if (units === 'imperial') {
    const feet = metres * FEET_PER_METRE;
    return feet < 975 ? `${Math.round(feet / 50) * 50} ft` : `${formatNumber((metres / 1000) * MILES_PER_KM, 1)} mi`;
  }
  return metres < 995 ? `${Math.round(metres / 10) * 10} m` : `${formatNumber(metres / 1000, 1)} km`;
}
