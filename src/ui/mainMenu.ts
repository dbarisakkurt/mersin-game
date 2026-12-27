/** The main menu: continue, new game, settings and controls, over moving pictures of the city. */
import type { Character } from '../systems/character';
import { LANGUAGES, nameOf, text, textTag, translate, type Named, type TextKey } from '../systems/language';
import type { SettingsStore } from '../systems/settings';
import type { TimeOfDay } from '../world/night';
import { CharacterPanel, characterRows } from './characterPanel';
import { COPYRIGHT, CREDITS_URL } from './copyright';

export interface MenuActions {
  newGame: () => void;
  /** Goes on with the saved game; null if there is none. */
  continueGame: (() => void) | null;
  /** What the player looks like before anything is changed. */
  character: Character;
  chooseCharacter: (character: Character) => void;
  chooseStart: (index: number) => void;
  chooseTime: (time: TimeOfDay) => void;
}

/** Drawn as shapes, so that it looks the same whatever fonts are installed; the sun is the dot of the İ. */
const LOGO = `
  <svg class="menu-logo" viewBox="0 -38 498 138" aria-hidden="true">
    <path fill-rule="evenodd" d="
      M0 100V0H24L52 44 80 0H104V100H82V36L52 82 22 36V100Z
      M118 0H184V20H140V40H178V59H140V80H184V100H118Z
      M198 0H258L276 16V48L262 62 278 100H254L241 66H220V100H198Z M220 20V47H248L254 41V26L248 20Z
      M306 0H364V20H316L312 24V36L316 40H350L364 54V84L348 100H290V80H338L342 76V64L338 60H304L290 46V16Z
      M378 0H400V100H378Z
      M414 100V0H436L476 62V0H498V100H476L436 38V100Z" />
    <circle cx="389" cy="-22" r="14" />
  </svg>`;

const CONTROLS: ReadonlyArray<readonly [keys: readonly string[], action: TextKey]> = [
  [['W', 'A', 'S', 'D'], 'keyMove'],
  [['Shift'], 'keySprint'],
  [['Space'], 'keyJump'],
  [['E'], 'keyCar'],
  [['H'], 'keyHorn'],
  [['G'], 'keyRepair'],
  [['1', '2', '3'], 'keyBuy'],
  [['mouseDrag'], 'keyLook'],
  [['wheel'], 'keyZoom'],
  [['J'], 'keyMissions'],
  [['Tab'], 'keyMap'],
  [['N'], 'keyStopNavigation'],
  [['M'], 'keySound'],
  [['R'], 'keyReset'],
];

/** What the mouse does has a name in each language; keys are called the same in both. */
const keyTag = (key: string): string => (key === 'mouseDrag' || key === 'wheel' ? textTag(key, 'kbd') : `<kbd>${key}</kbd>`);

/** `label` is an element. */
type Option = readonly [value: string, label: string];

const radios = (name: string, options: readonly Option[], chosen: string): string => options
  .map(([value, label]) => `<label><input type="radio" name="${name}" value="${value}"${value === chosen ? ' checked' : ''} />${label}</label>`)
  .join('');

const settingRow = (role: string, title: TextKey, hint: TextKey, options: readonly Option[]): string => `
  <fieldset class="menu-setting" data-role="${role}">
    ${textTag(title, 'legend')}
    ${textTag(hint, 'small')}
    <div class="menu-switch">${radios(role, options, '')}</div>
  </fieldset>`;

const back = (to = 'main'): string => `<button class="menu-back" data-open="${to}"><kbd>Esc</kbd>${textTag('back')}</button>`;

export class MainMenu {
  private readonly root = document.createElement('div');
  private readonly overlay: HTMLElement;
  private readonly fade: HTMLElement;
  private readonly place: HTMLElement;
  private readonly playButton: HTMLButtonElement;
  private readonly characterPanel: CharacterPanel;
  /** The button of the first screen that led to the panel shown now. */
  private opener: HTMLElement | null = null;
  private isOpen = true;

  constructor(container: HTMLElement, settings: SettingsStore, private readonly startPoints: readonly Named[], private readonly actions: MenuActions) {
    this.root.className = 'game-ui';
    this.root.innerHTML = `
      <main class="title-overlay" data-role="title">
        <div class="menu-fade" data-role="menu-fade"></div>
        <div class="menu-scrim"></div>
        <h1 class="menu-title" aria-label="Mersin">${LOGO}</h1>

        <nav class="menu-panel menu-list" data-panel="main" data-label="mainMenu">
          ${actions.continueGame ? '<button data-role="continue" data-text="continue"></button>' : ''}
          <button data-role="menu-new-game" data-open="character" data-text="newGame"></button>
          <button data-role="menu-settings" data-open="settings" data-text="settings"></button>
          <button data-role="menu-controls" data-open="controls" data-text="controls"></button>
        </nav>

        <section class="menu-panel" data-panel="character" data-label="character" hidden>
          <h2 data-text="character"></h2>
          ${characterRows()}
          <div class="menu-actions">
            <button class="menu-start" data-role="character-next" data-open="new-game" data-text="next"></button>
            <button class="menu-random" data-role="character-random" data-text="randomCharacter"></button>
            ${back()}
          </div>
        </section>

        <section class="menu-panel" data-panel="new-game" data-label="newGame" hidden>
          <h2 data-text="newGame"></h2>
          <fieldset class="menu-locations" data-role="start-point">
            <legend data-text="startingPoint"></legend>
            ${radios('start-point', startPoints.map((_, i) => [String(i), '<span data-start-name></span>'] as const), '0')}
          </fieldset>
          <div class="menu-actions"><button class="menu-start" data-role="play" data-text="startGame"></button>${back('character')}</div>
        </section>

        <section class="menu-panel" data-panel="settings" data-label="settings" hidden>
          <h2 data-text="settings"></h2>
          ${settingRow('units', 'units', 'unitsHint', [['metric', textTag('metric')], ['imperial', textTag('imperial')]])}
          ${settingRow('sound', 'sound', 'soundHint', [['on', textTag('on')], ['off', textTag('off')]])}
          ${settingRow('graphics', 'graphics', 'graphicsHint', [['high', textTag('high')], ['low', textTag('low')]])}
          ${settingRow('language', 'language', 'languageHint', LANGUAGES.map(([id, name]) => [id, `<span lang="${id}">${name}</span>`] as const))}
          <div class="menu-actions">${back()}</div>
        </section>

        <section class="menu-panel" data-panel="controls" data-label="controls" hidden>
          <h2 data-text="controls"></h2>
          <dl class="menu-keys">
            ${CONTROLS.map(([keys, action]) => `<div>${textTag(action, 'dt')}<dd>${keys.map(keyTag).join('')}</dd></div>`).join('')}
          </dl>
          <div class="menu-actions">${back()}</div>
        </section>

        <fieldset class="menu-switch menu-time" data-role="time-of-day">
          <legend data-text="timeOfDay"></legend>
          ${radios('time-of-day', [['day', textTag('day')], ['night', textTag('night')]], 'day')}
        </fieldset>

        <div class="menu-place" data-role="menu-place"></div>

        <footer class="menu-legal">
          <p data-role="disclaimer" data-text="disclaimer"></p>
          <p data-role="map-credit"><span data-text="mapData"></span> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" data-text="contributors"></a></p>
          <p data-role="copyright">${COPYRIGHT} ${textTag('rightsReserved')} <a href="${CREDITS_URL}" target="_blank" rel="noopener noreferrer" data-text="credits"></a></p>
        </footer>
      </main>`;
    container.appendChild(this.root);
    this.overlay = this.role('title');
    this.fade = this.role('menu-fade');
    this.place = this.role('menu-place');
    this.playButton = this.role<HTMLButtonElement>('play');

    for (const button of this.root.querySelectorAll<HTMLButtonElement>('button')) {
      // One highlight for mouse and keyboard
      button.addEventListener('pointerenter', () => button.focus({ preventScroll: true }));
      const { open } = button.dataset;
      if (open) button.addEventListener('click', () => this.show(open, button));
    }
    this.root.querySelector('[data-role="continue"]')?.addEventListener('click', () => this.begin(actions.continueGame));
    this.listenToStart();
    this.characterPanel = new CharacterPanel(this.panel('character'), actions.character, actions.chooseCharacter);

    this.onChoice('start-point', (value) => actions.chooseStart(Number(value)));
    this.onChoice('time-of-day', (value) => actions.chooseTime(value === 'night' ? 'night' : 'day'));
    this.onChoice('units', (value) => settings.change({ units: value === 'imperial' ? 'imperial' : 'metric' }));
    this.onChoice('sound', (value) => settings.change({ sound: value === 'on' }));
    this.onChoice('graphics', (value) => settings.change({ graphics: value === 'low' ? 'low' : 'high' }));
    this.onChoice('language', (value) => settings.change({ language: value === 'tr' ? 'tr' : 'en' }));
    settings.listen(({ units, sound, language, graphics }) => {
      this.translate();
      this.radio('language', language).checked = true;
      this.radio('graphics', graphics).checked = true;
      this.radio('units', units).checked = true;
      this.radio('sound', sound ? 'on' : 'off').checked = true;
    });

    document.addEventListener('keydown', this.onKeyDown);
    this.stops()[0]?.focus();
  }

  private translate(): void {
    translate(this.overlay);
    this.root.querySelectorAll('[data-start-name]').forEach((element, i) => {
      element.textContent = nameOf(this.startPoints[i]);
    });
  }

  /** The name of the place in the picture, how black the picture is, 0 to 1, and the time in seconds. */
  public showBackdrop(name: string, fade: number, time: number): void {
    this.characterPanel.draw(time);
    if (this.place.textContent !== name) this.place.textContent = name;
    this.fade.style.opacity = String(fade);
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.characterPanel.close();
    document.removeEventListener('keydown', this.onKeyDown);
    // It only fades out; without this the keys would go on working in it
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.overlay.inert = true;
    this.overlay.classList.add('hidden');
  }

  private begin(play: (() => void) | null): void {
    this.close();
    play?.();
  }

  /** Starts at once, or after a second click if that erases a saved game. */
  private listenToStart(): void {
    const button = this.playButton;
    let isSure = !this.actions.continueGame;
    const label = (key: TextKey): void => {
      button.dataset.text = key;
      button.textContent = text(key);
    };
    button.addEventListener('click', () => {
      if (isSure) return this.begin(this.actions.newGame);
      isSure = true;
      label('eraseSave');
    });
    button.addEventListener('blur', () => {
      if (!this.actions.continueGame) return;
      isSure = false;
      label('startGame');
    });
  }

  private show(name: string, from: HTMLElement | null): void {
    const isFromMain = !this.panel('main').hidden;
    for (const panel of this.root.querySelectorAll<HTMLElement>('[data-panel]')) panel.hidden = panel.dataset.panel !== name;
    if (name === 'main') this.opener?.focus();
    else {
      if (isFromMain) this.opener = from;
      this.stops()[0]?.focus();
    }
  }

  /** One screen back. */
  private goBack(): void {
    const { open } = this.root.querySelector<HTMLElement>('[data-panel]:not([hidden]) .menu-back')?.dataset ?? {};
    if (open) this.show(open, null);
  }

  /** What the up and down keys go through: the buttons and choices of the panel shown now. */
  private stops(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>('[data-panel]:not([hidden]) :is(button, input:checked)')];
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const { code, target } = event;
    // The game would take these keys away from the browser
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) event.stopPropagation();
    const isStartPoint = target instanceof HTMLInputElement && target.name === 'start-point';
    if (code === 'Escape') {
      this.goBack();
    } else if (code === 'Enter' || code === 'NumpadEnter') {
      // A key held down must not run through several panels
      if (event.repeat) event.preventDefault();
      else if (target instanceof HTMLInputElement) {
        // From any choice straight on to the next screen or into the game
        const onwards = target.closest('[data-panel]')?.querySelector<HTMLElement>('.menu-start');
        if (!onwards) return;
        event.preventDefault();
        onwards.focus();
        onwards.click();
      }
    } else if ((code === 'ArrowUp' || code === 'ArrowDown') && !isStartPoint) {
      event.preventDefault();
      const stops = this.stops();
      const at = stops.findIndex((stop) => stop === document.activeElement);
      const next = at < 0 ? 0 : (at + (code === 'ArrowDown' ? 1 : -1) + stops.length) % stops.length;
      stops[next]?.focus();
    }
  };

  private onChoice(role: string, choose: (value: string) => void): void {
    this.role(role).addEventListener('change', (event) => choose((event.target as HTMLInputElement).value));
  }

  private radio(role: string, value: string): HTMLInputElement {
    return this.role(role).querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
  }

  private panel(name: string): HTMLElement {
    return this.root.querySelector<HTMLElement>(`[data-panel="${name}"]`)!;
  }

  private role<T extends HTMLElement = HTMLElement>(name: string): T {
    return this.root.querySelector<T>(`[data-role="${name}"]`)!;
  }
}
