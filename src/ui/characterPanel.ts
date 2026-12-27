/** The screen of the main menu on which the player puts together a character, or leaves it to chance. */
import {
  changeCharacter, CHARACTER_OPTIONS, CHARACTER_PARTS, HAIR_COLORS, isOffered, LEG_COLORS, randomCharacter, SHOE_COLORS, SKINS, TOP_COLORS, type Character, type CharacterPart,
} from '../systems/character';
import { textTag } from '../systems/language';
import type { TextKey } from '../systems/texts';
import './characterPanel.css';
import { CharacterPreview } from './characterPreview';

const COLORS: Partial<Record<CharacterPart, Readonly<Record<string, number>>>> = {
  skin: SKINS, hairColor: HAIR_COLORS, topColor: TOP_COLORS, legColor: LEG_COLORS, shoes: SHOE_COLORS,
};
/** What is chosen together stands in one row, under the name of the first. */
const ROWS: ReadonlyArray<readonly CharacterPart[]> = [
  ['gender'], ['skin'], ['hair', 'hairColor'], ['beard'], ['sunglasses'], ['top', 'topColor'], ['legs', 'legColor'], ['shoes'],
];

function choices(part: CharacterPart): string {
  const colors = COLORS[part];
  return CHARACTER_OPTIONS[part].map((value) => {
    const input = `<input type="radio" name="character-${part}" value="${value}"`;
    if (colors) {
      return `<label>${input} data-label="color.${value}" /><i style="background:#${colors[value].toString(16).padStart(6, '0')}"></i></label>`;
    }
    return `<label>${input} />${textTag((part === 'sunglasses' ? value : `${part}.${value}`) as TextKey)}</label>`;
  }).join('');
}

const group = (part: CharacterPart): string => `
  <div class="${COLORS[part] ? 'character-colors' : 'menu-switch'}" role="radiogroup" data-role="character-${part}" data-label="${part}">${choices(part)}</div>`;

export const characterRows = (): string => `
  <div class="character-rows">
    ${ROWS.map((parts) => `<div class="character-row">${textTag(parts[0])}${parts.map(group).join('')}</div>`).join('')}
  </div>
  <canvas class="character-preview" data-role="character-preview" aria-hidden="true"></canvas>`;

export class CharacterPanel {
  private preview: CharacterPreview | null = null;

  /** `panel` contains `characterRows()` and a button with the role `character-random`. */
  constructor(private readonly panel: HTMLElement, private character: Character, private readonly choose: (character: Character) => void) {
    panel.addEventListener('change', ({ target }) => {
      if (!(target instanceof HTMLInputElement)) return;
      const part = CHARACTER_PARTS.find((each) => target.name === `character-${each}`);
      if (part) this.become(changeCharacter(this.character, part, target.value));
    });
    panel.querySelector('[data-role="character-random"]')?.addEventListener('click', () => this.become(randomCharacter()));
    this.sync();
  }

  private become(character: Character): void {
    this.character = character;
    this.sync();
    this.preview?.show(character);
    this.choose(character);
  }

  private sync(): void {
    for (const part of CHARACTER_PARTS) {
      for (const input of this.panel.querySelectorAll<HTMLInputElement>(`input[name="character-${part}"]`)) {
        input.checked = input.value === this.character[part];
        const isFree = isOffered(this.character.gender, part, input.value);
        input.disabled = !isFree;
        input.parentElement?.classList.toggle('character-unavailable', !isFree);
      }
    }
  }

  /** Every frame of the main menu. The second picture is only made when somebody opens the screen. */
  public draw(time: number): void {
    if (this.panel.hidden) return;
    if (!this.preview) {
      const canvas = this.panel.querySelector('canvas');
      if (!canvas) return;
      this.preview = new CharacterPreview(canvas);
      this.preview.show(this.character);
    }
    this.preview.draw(time);
  }

  public close(): void {
    this.preview?.dispose();
    this.preview = null;
  }
}
