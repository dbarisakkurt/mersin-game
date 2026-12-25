/** Turn-by-turn directions at the top of the screen. */
import type { Guidance, Turn } from '../systems/navigation';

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

const ACTIONS: Readonly<Record<Exclude<Turn, 'around' | 'roundabout' | 'arrive'>, string>> = {
  left: 'Turn left onto',
  right: 'Turn right onto',
  'slight-left': 'Keep left onto',
  'slight-right': 'Keep right onto',
  straight: 'Continue onto',
};

export function formatDistance(metres: number): string {
  return metres < 995 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`;
}

const ORDINALS = ['1st', '2nd', '3rd'];

export function instructionText({ arrived, turn, street, exit = 1 }: Pick<Guidance, 'arrived' | 'turn' | 'street' | 'exit'>): string {
  if (arrived) return 'You have arrived';
  if (turn === 'around') return street ? `Make a U-turn onto ${street}` : 'Turn around';
  if (turn === 'roundabout') return `At the roundabout, take the ${ORDINALS[exit - 1] ?? `${exit}th`} exit onto ${street}`;
  if (turn === 'arrive') return 'Continue to your destination';
  return `${ACTIONS[turn]} ${street}`;
}

export class NavPanel {
  private readonly root: HTMLElement;
  private readonly arrow: SVGPathElement;
  private readonly instruction: HTMLElement;
  private readonly detail: HTMLElement;
  private shown = '';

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
      <button data-role="nav-stop" title="Stop navigation (N)" aria-label="Stop navigation">✕</button>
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
    const text = instructionText(guidance);
    const distance = arrived || turn === 'around' || turn === 'arrive' ? '' : `In ${formatDistance(turnIn)} · `;
    const detail = arrived ? destination.name : `${distance}${destination.name}, ${formatDistance(remaining)}`;
    const key = `${turn}|${text}|${detail}`;
    if (key === this.shown) return;
    this.shown = key;
    this.arrow.setAttribute('d', ARROWS[turn]);
    this.instruction.textContent = text;
    this.detail.textContent = detail;
  }
}
