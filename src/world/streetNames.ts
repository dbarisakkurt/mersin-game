/** English street names for the map and the navigation, and the short Turkish ones on the signs in the city. */
import streetNames from '../data/city/streetNames.json';
import { getLanguage } from '../systems/language';

const words: Readonly<Record<string, string>> = streetNames.words;
const signs: Readonly<Record<string, string>> = streetNames.signs;
const names: Readonly<Record<string, string>> = streetNames.names;

function ordinal(value: number): string {
  const tens = value % 100;
  const suffix = tens > 10 && tens < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][value % 10] ?? 'th');
  return `${value}${suffix}`;
}

/** "34. Cadde" becomes "34th Avenue", "Silifke Caddesi" becomes "Silifke Avenue". */
export function englishStreetName(label: string): string {
  if (names[label]) return names[label];
  const parts = label.split(' ');
  const kind = words[parts[parts.length - 1]];
  if (!kind) return label;
  const name = parts.slice(0, -1).join(' ');
  return `${/^\d+\.?$/.test(name) ? ordinal(parseInt(name, 10)) : name} ${kind}`;
}

/** For the map and the navigation, in the language of the menus. */
export const streetName = (label: string): string => (getLanguage() === 'tr' ? label : englishStreetName(label));

/** What a street sign says: names that are too long for it are shortened as people do, "GMK Bulvarı". */
export const signStreetName = (label: string): string => signs[label] ?? label;
