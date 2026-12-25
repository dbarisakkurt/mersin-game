/** What the people of the city look like. Nobody covers their hair. No Three.js here. */

export type PersonKind = 'man' | 'woman' | 'child' | 'student' | 'elder' | 'runner' | 'worker';

export interface Look {
  scale: number;
  skin: number;
  hair: number;
  hairStyle: 'short' | 'long' | 'bun';
  top: number;
  /** Colour below the elbow and below the knee: cloth or bare skin. */
  forearm: number;
  legs: number;
  shin: number;
  shoes: number;
  /** Knee-length or long skirt. */
  skirt?: { color: number; long: boolean };
  backpack?: number;
  moustache: boolean;
}

const SKINS = [0xdcb08a, 0xe3b896, 0xc99672, 0xdfb38d, 0xe8c09d, 0xd19f7b, 0xe0b591];
const HAIRS = [0x1c1715, 0x3b2618, 0x171412, 0x2b1e16, 0x4c321e, 0x1a1514, 0x7a5230];
const GREYS = [0xb9b6b0, 0xd8d5ce, 0x8d8a85];
const MEN_TOPS = [0x2a4558, 0x8f3a2e, 0xd8cfc0, 0x4b5c42, 0x464a52, 0xa67c3d, 0x2b3e3d, 0xe9e6de, 0x5f7f9c, 0x1f2933];
const WOMEN_TOPS = [0xb5475f, 0xe7dccb, 0x3f6f73, 0xd98a4b, 0x7b5a86, 0xf0ede6, 0x9c2f37, 0x5c86a8, 0xc9a94f, 0x30384a];
const CHILD_TOPS = [0xe2483d, 0xf2b632, 0x3f8fd0, 0x59a857, 0xee7fa6, 0xf0ede6];
const TROUSERS = [0x2c323a, 0x363b42, 0x26384d, 0x3b332b, 0x6f685f, 0x242c35, 0x4a423a, 0x47617c];
const SKIRTS = [0x2d3f58, 0x7a3b46, 0x40584a, 0xb99a6b, 0x23262c, 0xc46a52, 0x5b4a73];
const SHOES = [0x1d1d1d, 0xd8d3c9, 0x3b2b20, 0x23201e, 0xe5e0d8, 0x26201a];

/** Always the same person for the same `seed`. */
export function createLook(kind: PersonKind, seed: number): Look {
  let state = (Math.floor(seed) * 48271 + 11) % 2147483647;
  const random = (): number => {
    state = (state * 48271 + 7) % 2147483647;
    return state / 2147483647;
  };
  // The first numbers of neighbouring seeds are alike
  random();
  random();
  const pick = (colors: readonly number[]): number => colors[Math.floor(random() * colors.length)];
  const chance = (share: number): boolean => random() < share;

  const skin = pick(SKINS);
  const trousers = pick(TROUSERS);
  const look: Look = {
    scale: 0.96 + random() * 0.09, skin, hair: pick(HAIRS), hairStyle: 'short', top: pick(MEN_TOPS), forearm: skin,
    legs: trousers, shin: trousers, shoes: pick(SHOES), moustache: false,
  };
  const dressAsWoman = (): void => {
    look.scale -= 0.06;
    look.top = pick(WOMEN_TOPS);
    look.hairStyle = chance(0.7) ? 'long' : 'bun';
    if (chance(0.4)) {
      // A dress has one colour from top to bottom
      look.skirt = { color: chance(0.5) ? look.top : pick(SKIRTS), long: chance(0.3) };
      look.shin = skin;
    }
  };

  switch (kind) {
    case 'man':
      if (chance(0.45)) look.forearm = look.top;
      look.moustache = chance(0.35);
      if (chance(0.18)) look.backpack = 0x3b3026;
      break;
    case 'woman':
      dressAsWoman();
      break;
    case 'elder':
      look.hair = pick(GREYS);
      if (chance(0.5)) dressAsWoman();
      else {
        look.top = pick([0x6b6256, 0x4c5560, 0x7d6b52]);
        look.forearm = look.top;
        look.moustache = chance(0.7);
      }
      look.scale -= 0.03;
      break;
    case 'child':
      look.scale = 0.62 + random() * 0.14;
      look.top = pick(CHILD_TOPS);
      if (chance(0.5)) look.hairStyle = 'long';
      look.shin = skin;
      break;
    case 'student':
      // School uniform: white shirt, navy trousers or skirt, and a bag
      look.scale = 0.76 + random() * 0.14;
      look.top = 0xf1efe8;
      look.legs = look.shin = 0x22304a;
      look.backpack = pick(CHILD_TOPS);
      if (chance(0.5)) {
        look.hairStyle = 'long';
        look.skirt = { color: 0x22304a, long: false };
        look.shin = 0xf1efe8;
      }
      break;
    case 'runner':
      look.top = pick(CHILD_TOPS);
      look.legs = 0x20242b;
      look.shin = skin;
      look.shoes = 0xf2efe6;
      if (chance(0.5)) look.hairStyle = 'bun';
      break;
    case 'worker':
      look.top = look.forearm = 0xf08a1c;
      look.legs = look.shin = 0x31506b;
      break;
  }
  return look;
}
