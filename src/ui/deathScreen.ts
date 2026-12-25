/** Full-screen notice when the player dies, before the game starts again. */
export class DeathScreen {
  private readonly root: HTMLElement;

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'death-screen hidden';
    this.root.dataset.role = 'death';
    this.root.setAttribute('role', 'alert');
    container.appendChild(this.root);
  }

  public show(reason: string): void {
    const title = document.createElement('strong');
    title.textContent = 'YOU ARE DEAD';
    const detail = document.createElement('span');
    detail.textContent = reason;
    const next = document.createElement('small');
    next.textContent = 'Restarting…';
    this.root.replaceChildren(title, detail, next);
    this.root.classList.remove('hidden');
  }

  public hide(): void {
    this.root.classList.add('hidden');
  }
}
