/** The language of the menus, the HUD and the messages. The city itself, its signs and its people stay Turkish. No Three.js here. */
import { TEXTS, type TextKey } from './texts';

export type { TextKey };
export type Language = keyof typeof TEXTS;

/** Each language in its own words. */
export const LANGUAGES: ReadonlyArray<readonly [Language, string]> = [['en', 'English'], ['tr', 'Türkçe']];

/** Something with an English name, and a Turkish one if it is another. */
export interface Named {
  name: string;
  nameTr?: string;
}

let current: Language = 'en';

export const getLanguage = (): Language => current;
export const setLanguage = (language: Language): void => {
  current = language;
};

export function text(key: TextKey, values: Readonly<Record<string, string | number>> = {}): string {
  return TEXTS[current][key].replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

export const nameOf = ({ name, nameTr = name }: Named): string => (current === 'tr' ? nameTr : name);

/** For a sentence that begins with a word from the table. */
export const capitalize = (words: string): string => words.charAt(0).toLocaleUpperCase(current) + words.slice(1);

/** With the separators of the language: 12,500 or 12.500. */
export const formatNumber = (value: number, digits = 0): string =>
  value.toLocaleString(current === 'tr' ? 'tr-TR' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** An element whose text is always that of `key`. */
export const textTag = (key: TextKey, tag = 'span'): string => `<${tag} data-text="${key}">${text(key)}</${tag}>`;

/** Fills in the texts of all elements with `data-text`, `data-title` or `data-label` in the language chosen now; `data-key` is added to the title. */
export function translate(root: HTMLElement): void {
  root.lang = current;
  const each = (name: 'text' | 'title' | 'label', apply: (element: HTMLElement, value: string) => void): void => {
    for (const element of root.querySelectorAll<HTMLElement>(`[data-${name}]`)) apply(element, text(element.dataset[name] as TextKey));
  };
  each('text', (element, value) => { element.textContent = value; });
  each('title', (element, value) => {
    const { key } = element.dataset;
    element.title = key ? `${value} (${key})` : value;
  });
  each('label', (element, value) => element.setAttribute('aria-label', value));
}
