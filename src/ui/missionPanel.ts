/** List of the four missions, the clock of a race, short messages and the end of the game. */
import type { MissionEvent, MissionId, Missions, MissionStatus } from '../systems/missions';

const TOAST_SECONDS = 4.5;

export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function missionTitle({ id, race }: MissionStatus): string {
  if (race) return `Race: ${race.from.name} → ${race.to.name}`;
  return id === 'boxes' ? 'Find and hit the boxes' : 'Visit the landmarks and hit their “i”';
}

/** What to tell the player; the most important event of a moment wins. */
export function messageFor(event: MissionEvent): { text: string; tone: 'good' | 'bad' } | null {
  switch (event.type) {
    case 'box': return { text: `Box found! ${event.found} of ${event.of}`, tone: 'good' };
    case 'landmark': return { text: `Landmark visited! ${event.found} of ${event.of}`, tone: 'good' };
    case 'raceStarted': return { text: `Go! Reach ${event.race.to.name} in ${formatTime(event.race.seconds)}`, tone: 'good' };
    case 'raceWon': return { text: `You made it in ${formatTime(event.seconds)}!`, tone: 'good' };
    case 'raceFailed':
      return { text: `${event.reason === 'time' ? 'Time is up!' : 'Race cancelled.'} Go back to ${event.race.from.name} to try again.`, tone: 'bad' };
    case 'missionDone': return { text: `Mission complete! ${event.done} of ${event.of}`, tone: 'good' };
    case 'gameDone': return null;
  }
}

export class MissionPanel {
  private readonly panel: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly finale: HTMLElement;
  private readonly finaleTime: HTMLElement;
  private readonly rows = new Map<MissionId, { root: HTMLElement; progress: HTMLElement; guide: HTMLButtonElement }>();
  private toastLeft = 0;
  private shown = '';

  /** `parent` is the layer of the HUD, which is hidden on the title screen. */
  constructor(parent: HTMLElement, missions: Missions, onGuide: (id: MissionId) => void, onCloseFinale: () => void) {
    const layer = document.createElement('div');
    layer.className = 'mission-layer';
    layer.innerHTML = `
      <section class="mission-panel" data-role="missions" aria-label="Missions">
        <h2>MISSIONS <span data-role="missions-done"></span></h2>
        <ul></ul>
      </section>
      <div class="race-clock hidden" data-role="race-clock"></div>
      <div class="mission-toast hidden" data-role="mission-toast" role="status"></div>
      <div class="finale hidden" data-role="finale" inert>
        <section class="finale-card" role="dialog" aria-modal="true" aria-labelledby="finale-title">
          <div class="finale-kicker">ALL MISSIONS COMPLETE</div>
          <h2 id="finale-title">You finished the game!</h2>
          <p>You found every box, visited every landmark and won both races in <strong data-role="finale-time"></strong>. Mersin is yours.</p>
          <button class="play-btn" data-role="finale-close"><span>KEEP EXPLORING</span></button>
        </section>
      </div>`;
    parent.appendChild(layer);
    const find = (role: string): HTMLElement => layer.querySelector<HTMLElement>(`[data-role="${role}"]`)!;
    this.panel = find('missions');
    this.clock = find('race-clock');
    this.toast = find('mission-toast');
    this.finale = find('finale');
    this.finaleTime = find('finale-time');
    find('finale-close').addEventListener('click', () => {
      this.closeFinale();
      onCloseFinale();
    });

    const list = this.panel.querySelector('ul')!;
    for (const status of missions.status) {
      const root = document.createElement('li');
      root.dataset.role = `mission-${status.id}`;
      const title = document.createElement('span');
      title.className = 'mission-title';
      title.textContent = missionTitle(status);
      const progress = document.createElement('span');
      progress.className = 'mission-progress';
      const guide = document.createElement('button');
      guide.textContent = '➤';
      guide.title = 'Show the way';
      guide.setAttribute('aria-label', `Show the way: ${title.textContent}`);
      guide.addEventListener('click', () => {
        // Otherwise Space and Enter would press it again while driving
        guide.blur();
        onGuide(status.id);
      });
      root.append(title, progress, guide);
      list.appendChild(root);
      this.rows.set(status.id, { root, progress, guide });
    }
  }

  /** `hint` is shown as long as nothing else is to be told. */
  public update(dt: number, missions: Missions, hint: string | null): void {
    const { running } = missions;
    this.clock.classList.toggle('hidden', !running);
    if (running) {
      this.clock.textContent = formatTime(running.left);
      this.clock.classList.toggle('urgent', running.left < 20);
    }

    this.toastLeft -= dt;
    if (this.toastLeft <= 0 && hint) {
      this.toast.textContent = hint;
      this.toast.classList.remove('bad');
    }
    this.toast.classList.toggle('hidden', this.toastLeft <= 0 && !hint);

    const status = missions.status;
    const key = status.map(({ found }) => found).join() + (running?.data.id ?? '');
    if (key === this.shown) return;
    this.shown = key;
    this.panel.querySelector('[data-role="missions-done"]')!.textContent = `${status.filter(({ done }) => done).length}/${status.length}`;
    for (const { id, done, found, of, race } of status) {
      const { root, progress, guide } = this.rows.get(id)!;
      root.classList.toggle('done', done);
      root.classList.toggle('running', running?.data.id === id);
      progress.textContent = done ? '✓' : race ? formatTime(race.seconds) : `${found}/${of}`;
      // Where the boxes are is for the player to find out
      guide.hidden = done || id === 'boxes';
    }
  }

  public tell(events: readonly MissionEvent[]): void {
    for (const event of events) {
      const message = messageFor(event);
      if (!message) continue;
      this.toast.textContent = message.text;
      this.toast.classList.toggle('bad', message.tone === 'bad');
      this.toastLeft = TOAST_SECONDS;
    }
  }

  public openFinale(seconds: number): void {
    this.finaleTime.textContent = formatTime(seconds);
    this.finale.classList.remove('hidden');
    this.finale.inert = false;
  }

  public closeFinale(): void {
    this.finale.classList.add('hidden');
    this.finale.inert = true;
  }
}
