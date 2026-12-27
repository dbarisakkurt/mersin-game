/** Putting together the look of the player. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildPlayerModel } from '../../src/entities/playerModel';
import { changeCharacter, CHARACTER_OPTIONS, CHARACTER_PARTS, DEFAULT_CHARACTER, isOffered, parseCharacter, randomCharacter } from '../../src/systems/character';

describe('character', () => {
  it('has only choices that are offered, also when chosen by chance', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const character = randomCharacter();
      seen.add(JSON.stringify(character));
      for (const part of CHARACTER_PARTS) {
        expect(CHARACTER_OPTIONS[part]).toContain(character[part]);
        expect(isOffered(character.gender, part, character[part])).toBe(true);
      }
    }
    expect(seen.size).toBeGreaterThan(190);
  });

  it('loses what does not go with a new gender, and nothing else', () => {
    const bearded = changeCharacter(changeCharacter(DEFAULT_CHARACTER, 'beard', 'beard'), 'topColor', 'red');
    expect(changeCharacter(bearded, 'gender', 'woman')).toEqual({ ...bearded, gender: 'woman', beard: 'none' });
    expect(changeCharacter(DEFAULT_CHARACTER, 'legs', 'skirt').legs).toBe('trousers');
    expect(changeCharacter(DEFAULT_CHARACTER, 'hair', 'green')).toEqual(DEFAULT_CHARACTER);
  });

  it('is read from a save as far as it makes sense', () => {
    const character = randomCharacter();
    expect(parseCharacter(JSON.parse(JSON.stringify(character)))).toEqual(character);
    expect(parseCharacter(undefined)).toEqual(DEFAULT_CHARACTER);
    expect(parseCharacter({ hair: 'long', shoes: 7, topColor: 'plaid' })).toEqual({ ...DEFAULT_CHARACTER, hair: 'long' });
  });

  it.each(CHARACTER_PARTS)('shows every choice of %s, as tall as a person and with feet on the ground', (part) => {
    for (const value of CHARACTER_OPTIONS[part]) {
      const base = part === 'legs' ? changeCharacter(DEFAULT_CHARACTER, 'gender', 'woman') : DEFAULT_CHARACTER;
      const { body } = buildPlayerModel(changeCharacter(base, part, value));
      const bounds = new THREE.Box3().setFromObject(body);
      expect(bounds.min.y, value).toBeCloseTo(0, 1);
      expect(bounds.max.y, value).toBeGreaterThan(1.7);
      expect(bounds.max.y, value).toBeLessThan(2.05);
    }
  });
});
