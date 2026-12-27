/** Turn-by-turn directions at the top of the screen. */
import { getLanguage, nameOf, text } from '../systems/language';
import type { Guidance, Turn } from '../systems/navigation';
import { formatDistance, type Units } from '../systems/units';

const ARROWS: Readonly<Record<Turn, string>> = {
  left: 'M17 21V11H6M10 6l-5 5 5 5',
  right: 'M7 21V11h11M14 6l5 5-5 5',
  'slight-left': 'M15 21v-7L7 6M7 12V6h6',
  'slight-right': 'M9 21v-7l8-8M11 6h6v6',
  straight: 'M12 21V4M6 10l6-6 6 6',
  around: 'M17 21V9a5 5 0 0 0-10 0v9M3 14l4 4 4-4',
  roundabout: 'M12 22v-4.5M12 17.5a5 5 0 1 1 4.6-7M13.6 9.2l3.2 1.5 1.4-3.3',
  arrive: 'M7 21V4h11l-3 4 3 4H7',
};

const ORDINALS = ['1st', '2nd', '3rd'];
const ordinal = (n: number): string => (getLanguage() === 'tr' ? `${n}.` : ORDINALS[n - 1] ?? `${n}th`);

export function instructionText({ arrived, turn, street, exit = 1 }: Pick<Guidance, 'arrived' | 'turn' | 'street' | 'exit'>): string {
  if (arrived) return text('arrived');
  if (turn === 'around') return street ? text('uTurnOnto', { street }) : text('turnAround');
  if (turn === 'roundabout') return text('roundabout', { exit: ordinal(exit), street });
  if (turn === 'arrive') return text('continueToDestination');
  return text(`turn.${turn}`, { street });
}

export class NavPanel {
  private readonly root: HTMLElement;
  private readonly arrow: SVGPathElement;
  private readonly instruction: HTMLElement;
  private readonly detail: HTMLElement;
  private shown = '';
  public units: Units = 'metric';

  constructor(container: HTMLElement, onStop: () => void) {
    this.root = document.createElement('div');
    this.root.className = 'nav-panel hidden';
    this.root.dataset.role = 'nav-panel';
    this.root.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path /></svg>
      <div class="nav-text">
        <div class="nav-instruction" data-role="nav-instruction" role="status"></div>
        <div class="nav-detail" data-role="nav-detail"></div>
      </div>
      <button data-role="nav-stop" data-title="stopNavigation" data-key="N" data-label="stopNavigation">✕</button>
    `;
    container.appendChild(this.root);
    this.arrow = this.root.querySelector('path')!;
    this.instruction = this.root.querySelector('[data-role="nav-instruction"]')!;
    this.detail = this.root.querySelector('[data-role="nav-detail"]')!;
    const stop = this.root.querySelector<HTMLButtonElement>('[data-role="nav-stop"]')!;
    stop.addEventListener('click', () => {
      stop.blur();
      onStop();
    });
  }

  public update(guidance: Guidance | null): void {
    this.root.classList.toggle('hidden', !guidance);
    if (!guidance) return;
    const { destination, arrived, turn, turnIn, remaining } = guidance;
    const instruction = instructionText(guidance);
    const place = nameOf(destination);
    const distance = arrived || turn === 'around' || turn === 'arrive' ? '' : `${text('inDistance', { distance: formatDistance(turnIn, this.units) })} · `;
    const detail = arrived ? place : `${distance}${place}, ${formatDistance(remaining, this.units)}`;
    const key = `${turn}|${instruction}|${detail}`;
    if (key === this.shown) return;
    this.shown = key;
    this.arrow.setAttribute('d', ARROWS[turn]);
    this.instruction.textContent = instruction;
    this.detail.textContent = detail;
  }
}
