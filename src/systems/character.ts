/** What the player can look like: the choices of the character screen. No Three.js here. */

/** Colours by name; the names are in `texts.ts` as `color.…`. */
export const SKINS = { fair: 0xefcaa8, light: 0xddb18c, wheat: 0xcc9b74, tan: 0xb27f58, brown: 0x8d5f3f, dark: 0x5f3d29 } as const;
export const HAIR_COLORS = { black: 0x1f1815, brown: 0x4a2f1f, chestnut: 0x7a4a2b, blond: 0xc79a55, red: 0x9a4322, grey: 0xa5a29b } as const;
export const TOP_COLORS = { olive: 0x46513f, white: 0xece7dc, black: 0x24272b, red: 0xb5342c, blue: 0x3a6ea5, yellow: 0xe0a92e, pink: 0xd9809c, green: 0x3f8a5b } as const;
export const LEG_COLORS = { denim: 0x2a3442, blue: 0x4f6f94, black: 0x212327, beige: 0xb8a27d, olive: 0x565c42, grey: 0x6d7074, white: 0xe4dfd4, red: 0x8f3a34 } as const;
export const SHOE_COLORS = { brown: 0x4a3222, black: 0x1f1f21, white: 0xe9e6df, red: 0xb1362f, blue: 0x34588a } as const;

const keysOf = <T extends object>(colors: T): ReadonlyArray<keyof T & string> => Object.keys(colors) as Array<keyof T & string>;

/** Every choice there is; the first of each is what the player looks like if nothing else is chosen. */
export const CHARACTER_OPTIONS = {
  gender: ['man', 'woman'],
  skin: ['light', ...keysOf(SKINS).filter((skin) => skin !== 'light')],
  hair: ['short', 'curly', 'long', 'bun', 'bald'],
  hairColor: keysOf(HAIR_COLORS),
  beard: ['none', 'moustache', 'beard'],
  sunglasses: ['on', 'off'],
  top: ['shirt', 'tshirt'],
  topColor: keysOf(TOP_COLORS),
  legs: ['trousers', 'shorts', 'skirt'],
  legColor: keysOf(LEG_COLORS),
  shoes: keysOf(SHOE_COLORS),
} as const;

export type CharacterPart = keyof typeof CHARACTER_OPTIONS;
export type Character = { readonly [Part in CharacterPart]: (typeof CHARACTER_OPTIONS)[Part][number] };

export const CHARACTER_PARTS = Object.keys(CHARACTER_OPTIONS) as readonly CharacterPart[];

const optionsOf = (part: CharacterPart): readonly string[] => CHARACTER_OPTIONS[part];
const build = (choose: (part: CharacterPart) => string): Character =>
  Object.fromEntries(CHARACTER_PARTS.map((part) => [part, choose(part)])) as Character;

export const DEFAULT_CHARACTER: Character = build((part) => optionsOf(part)[0]);

/** Whether a choice is offered together with this gender. */
export const isOffered = (gender: Character['gender'], part: CharacterPart, value: string): boolean =>
  gender === 'woman' ? part !== 'beard' || value === 'none' : part !== 'legs' || value !== 'skirt';

/** The character with one thing changed. What does not go with a new gender falls back to the usual choice. */
export function changeCharacter(character: Character, part: CharacterPart, value: string): Character {
  if (!optionsOf(part).includes(value)) return character;
  const changed = { ...character, [part]: value } as Character;
  return build((each) => (isOffered(changed.gender, each, changed[each]) ? changed[each] : optionsOf(each)[0]));
}

/** Anything at all, chosen by chance. */
export function randomCharacter(random: () => number = Math.random): Character {
  const pick = (options: readonly string[]): string => options[Math.floor(random() * options.length)];
  const gender = pick(CHARACTER_OPTIONS.gender) as Character['gender'];
  return build((part) => (part === 'gender' ? gender : pick(optionsOf(part).filter((value) => isOffered(gender, part, value)))));
}

/** From a saved game; whatever is missing or unknown is as usual. */
export function parseCharacter(value: unknown): Character {
  const saved: Readonly<Record<string, unknown>> = typeof value === 'object' && value !== null ? { ...value } : {};
  return CHARACTER_PARTS.reduce<Character>((character, part) => {
    const choice = saved[part];
    return typeof choice === 'string' ? changeCharacter(character, part, choice) : character;
  }, DEFAULT_CHARACTER);
}
