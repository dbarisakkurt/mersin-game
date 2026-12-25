import { describe, expect, it } from 'vitest';
import { slugify } from '../../src/world/items/common';

describe('object name slugs', () => {
  it('converts Turkish letters to ASCII', () => {
    expect(slugify('GMK BLV. • MEZİTLİ')).toBe('gmk-blv-mezitli');
    expect(slugify('TARIM BANKASI')).toBe('tarim-bankasi');
    expect(slugify('Eğriçam ışık şöför ü')).toBe('egricam-isik-sofor-u');
  });
});
