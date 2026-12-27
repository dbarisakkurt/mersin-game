/** List of the missions, the clock of a race, short messages and the end of the game. */
import { nameOf, text } from '../systems/language';
import { isSideMission, type MissionEvent, type MissionId, type Missions, type MissionStatus } from '../systems/missions';

const TOAST_SECONDS = 4.5;

export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function missionTitle({ id, race }: MissionStatus): string {
  if (race) return text(race.cargo ? 'deliveryTitle' : 'raceTitle', { from: nameOf(race.from), to: nameOf(race.to) });
  return text(id === 'boxes' ? 'boxesTitle' : 'landmarksTitle');
}

/** What to tell the player; the most important event of a moment wins. */
export function messageFor(event: MissionEvent): { text: string; tone: 'good' | 'bad' } | null {
  switch (event.type) {
    case 'box': return { text: text('boxFound', { found: event.found, of: event.of }), tone: 'good' };
    case 'landmark': return { text: text('landmarkVisited', { found: event.found, of: event.of }), tone: 'good' };
    case 'raceStarted': {
      const { cargo, to, seconds } = event.race;
      return { text: text(cargo ? 'deliveryStarted' : 'raceStarted', { to: nameOf(to), time: formatTime(seconds) }), tone: 'good' };
    }
    case 'raceWon': return { text: text(event.race.cargo ? 'deliveryWon' : 'raceWon', { time: formatTime(event.seconds) }), tone: 'good' };
    case 'raceFailed': {
      const { cargo, from } = event.race;
      const reason = event.reason === 'time' ? (cargo ? 'deliveryLate' : 'timeUp') : cargo ? 'deliveryCancelled' : 'raceCancelled';
      return { text: text(reason, { from: nameOf(from) }), tone: 'bad' };
    }
    case 'missionDone': return { text: text('missionComplete', { done: event.done, of: event.of }), tone: 'good' };
    case 'gameDone': return null;
  }
}

export class MissionPanel {
  private readonly panel: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly finale: HTMLElement;
  private readonly finaleTime: HTMLElement;
  private readonly rows = new Map<MissionId, { root: HTMLElement; title: HTMLElement; progress: HTMLElement; guide: HTMLButtonElement }>();
  /** The mission shown while the list is closed. */
  private followed: MissionId | null = null;
  private toastLeft = 0;
  private shown = '';

  /** `parent` is the layer of the HUD, which is hidden on the title screen. */
  constructor(parent: HTMLElement, private readonly missions: Missions, onGuide: (id: MissionId) => void, onCloseFinale: () => void) {
    const layer = document.createElement('div');
    layer.className = 'mission-layer';
    layer.innerHTML = `
      <section class="mission-panel compact" data-role="missions" data-label="missions">
        <h2><button data-role="missions-toggle" aria-expanded="false"><span data-text="missions"></span> <span data-role="missions-done"></span> <kbd>J</kbd></button></h2>
        <ul></ul>
        <h2><span data-text="sideMissions"></span> <span data-role="side-missions-done"></span></h2>
        <ul class="side-missions"></ul>
      </section>
      <div class="race-clock hidden" data-role="race-clock"></div>
      <div class="mission-toast hidden" data-role="mission-toast" role="status"></div>
      <div class="finale hidden" data-role="finale" inert>
        <section class="finale-card" role="dialog" aria-modal="true" aria-labelledby="finale-title">
          <div class="finale-kicker" data-text="allComplete"></div>
          <h2 id="finale-title" data-text="finished"></h2>
          <p><span data-text="finishedBefore"></span> <strong data-role="finale-time"></strong>. <span data-text="finishedAfter"></span></p>
          <button class="play-btn" data-role="finale-close"><span data-text="keepExploring"></span></button>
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

    find('missions-toggle').addEventListener('click', () => {
      find('missions-toggle').blur();
      this.toggleList();
    });

    const [main, side] = this.panel.querySelectorAll('ul');
    for (const status of missions.status) {
      const root = document.createElement('li');
      root.dataset.role = `mission-${status.id}`;
      const title = document.createElement('span');
      title.className = 'mission-title';
      const progress = document.createElement('span');
      progress.className = 'mission-progress';
      const guide = document.createElement('button');
      guide.textContent = '➤';
      guide.addEventListener('click', () => {
        // Otherwise Space and Enter would press it again while driving
        guide.blur();
        this.followed = status.id;
        this.toggleList(false);
        onGuide(status.id);
      });
      root.append(title, progress, guide);
      (isSideMission(status) ? side : main).appendChild(root);
      this.rows.set(status.id, { root, title, progress, guide });
    }
  }

  /** The names of the missions in the language chosen now; the HUD around the panel translates the rest. */
  public translate(): void {
    for (const status of this.missions.status) {
      const { title, guide } = this.rows.get(status.id)!;
      title.textContent = missionTitle(status);
      guide.title = text('showWay');
      guide.setAttribute('aria-label', `${guide.title}: ${title.textContent}`);
    }
  }

  /** `hint` is shown as long as nothing else is to be told. */
  public update(dt: number, hint: string | null): void {
    const { running, status } = this.missions;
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

    const key = [...status.map(({ found }) => found), running?.data.id, this.followed].join();
    if (key === this.shown) return;
    this.shown = key;
    for (const [role, list] of [['missions-done', status.filter((mission) => !isSideMission(mission))], ['side-missions-done', status.filter(isSideMission)]] as const) {
      this.panel.querySelector(`[data-role="${role}"]`)!.textContent = `${list.filter(({ done }) => done).length}/${list.length}`;
    }
    if (status.some(({ id, done }) => done && id === this.followed)) this.followed = null;
    const current = running?.data.id ?? this.followed;
    for (const { id, done, found, of, race } of status) {
      const { root, progress, guide } = this.rows.get(id)!;
      root.classList.toggle('current', id === current);
      root.classList.toggle('done', done);
      root.classList.toggle('running', running?.data.id === id);
      progress.textContent = done ? '✓' : race ? formatTime(race.seconds) : `${found}/${of}`;
      // Where the boxes are is for the player to find out
      guide.hidden = done || id === 'boxes';
    }
  }

  /** All missions, or only the one the player is busy with. */
  public toggleList(open = this.panel.classList.contains('compact')): void {
    this.panel.classList.toggle('compact', !open);
    this.panel.querySelector('[data-role="missions-toggle"]')!.setAttribute('aria-expanded', String(open));
  }

  public tell(events: readonly MissionEvent[]): void {
    for (const event of events) {
      const message = messageFor(event);
      if (!message) continue;
      this.say(message.text, message.tone);
    }
  }

  /** A short message in place of the last one. */
  public say(message: string, tone: 'good' | 'bad'): void {
    this.toast.textContent = message;
    this.toast.classList.toggle('bad', tone === 'bad');
    this.toastLeft = TOAST_SECONDS;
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
