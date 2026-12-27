/** The name of a neighbourhood in large letters, when the player comes into it. */
export interface District {
  name: string;
  /** The larger district it belongs to, or nothing. */
  part: string;
}

const SHOW_SECONDS = 4.5;
/** Whoever only cuts a corner of a district does not get to read its name. */
const STAY_SECONDS = 2;
/** Going to and fro over a boundary does not show the same name again and again. */
const FORGET_SECONDS = 90;

export class DistrictTitle {
  private readonly root = document.createElement('div');
  private readonly name = document.createElement('strong');
  private readonly part = document.createElement('span');
  private here = '';
  private stayed = 0;
  private left = 0;
  private readonly lastShown = new Map<string, number>();

  constructor(parent: HTMLElement) {
    this.root.className = 'district-title hidden';
    this.root.dataset.role = 'district';
    // The names of the city are Turkish in every language
    this.root.lang = 'tr';
    this.root.append(this.name, this.part);
    parent.appendChild(this.root);
  }

  /** `dt` is 0 while the game waits. */
  public update(dt: number, time: number, district: District): void {
    if (district.name !== this.here) {
      this.here = district.name;
      this.stayed = 0;
    }
    const before = this.stayed;
    this.stayed += dt;
    if (before < STAY_SECONDS && this.stayed >= STAY_SECONDS && time - (this.lastShown.get(this.here) ?? -Infinity) > FORGET_SECONDS) {
      this.name.textContent = district.name;
      this.part.textContent = district.part;
      this.left = SHOW_SECONDS;
    }
    // Also while the player stays, so that the name only comes back after some time elsewhere
    if (this.stayed >= STAY_SECONDS) this.lastShown.set(this.here, time);
    this.left = Math.max(0, this.left - dt);
    this.root.classList.toggle('hidden', this.left === 0);
  }
}
