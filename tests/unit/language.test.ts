/** The two languages of the menus, the HUD and the messages. */
import { afterEach, describe, expect, it } from 'vitest';
import { missions, views } from '../../src/data/city';
import { formatNumber, nameOf, setLanguage, text } from '../../src/systems/language';
import { streetDestination } from '../../src/systems/navigation';
import { TEXTS, type TextKey } from '../../src/systems/texts';
import { formatDistance } from '../../src/systems/units';
import { formatMoney } from '../../src/systems/wallet';
import { instructionText } from '../../src/ui/navPanel';
import { LANDMARK_INFOS, LANDMARK_MARKERS } from '../../src/world/landmarkInfo';

afterEach(() => setLanguage('en'));

describe('texts', () => {
  it('have the same values to fill in in both languages', () => {
    const values = (words: string): string[] => (words.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(TEXTS.en) as TextKey[]) {
      expect(TEXTS.tr[key], key).not.toBe('');
      expect(values(TEXTS.tr[key]), key).toEqual(values(TEXTS.en[key]));
    }
  });

  it('are filled in', () => {
    expect(text('boxFound', { found: 0, of: 5 })).toBe('Box found! 0 of 5');
    setLanguage('tr');
    expect(text('boxFound', { found: 1, of: 5 })).toBe('Kutu bulundu! 1/5');
  });
});

describe('Turkish', () => {
  it('has a name for every place, and a description of every landmark', () => {
    const places = [...LANDMARK_MARKERS, ...views.startPoints, ...[...missions.races, ...missions.deliveries].flatMap(({ from, to }) => [from, to])];
    for (const { name, nameTr } of places) {
      expect(nameTr, name).toBeTruthy();
      expect(nameTr, name).not.toMatch(/Mosque|Museum|Station|School|University|Airport|House|River|Centre|Center|Harbour/);
    }
    for (const { id, kickerTr, paragraphs, paragraphsTr } of LANDMARK_INFOS) {
      expect(kickerTr, id).not.toContain('LANDMARK');
      expect(paragraphsTr, id).toHaveLength(paragraphs.length);
      paragraphsTr.forEach((words, i) => expect(words, id).not.toBe(paragraphs[i]));
    }
  });

  it('is used for streets, directions, distances and money', () => {
    const { x, z } = missions.races[0].from;
    expect(streetDestination(x, z)?.name).toBe('Gazi Mustafa Kemal Boulevard');
    setLanguage('tr');
    expect(streetDestination(x, z)?.name).toBe('Gazi Mustafa Kemal Bulvarı');
    expect(nameOf(missions.races[1].from)).toBe('Mersin Garı');
    expect(instructionText({ arrived: false, turn: 'left', street: '13. Cadde' })).toBe('Sola dönün: 13. Cadde');
    expect(instructionText({ arrived: false, turn: 'roundabout', street: '13. Cadde', exit: 2 })).toBe('Dönel kavşakta 2. çıkış: 13. Cadde');
    expect(formatDistance(2345, 'metric')).toBe('2,3 km');
    expect(formatMoney(12500)).toBe('₺12.500');
    expect(formatNumber(1.5, 1)).toBe('1,5');
  });
});
