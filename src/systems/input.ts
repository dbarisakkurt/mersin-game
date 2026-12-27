export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();

  public dragDeltaX = 0;
  public dragDeltaY = 0;
  public wheelDelta = 0;
  public isDragging = false;

  private lastPointerX = 0;
  private lastPointerY = 0;
  private target: HTMLElement;

  constructor(target: HTMLElement) {
    this.target = target;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    this.target.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.target.addEventListener('wheel', this.onWheel, { passive: false });
    this.target.addEventListener('contextmenu', this.onContextMenu);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space' ||
      code === 'Tab'
    ) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.justPressed.clear();
    this.isDragging = false;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.button === 0 || e.button === 2) {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    this.dragDeltaX += e.clientX - this.lastPointerX;
    this.dragDeltaY += e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerUp = () => {
    this.isDragging = false;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.wheelDelta += e.deltaY;
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  public isDown(code: string): boolean {
    return this.keys.has(code);
  }

  public consumePressed(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  public get forward(): number {
    const up = this.isDown('KeyW') || this.isDown('ArrowUp') ? 1 : 0;
    const down = this.isDown('KeyS') || this.isDown('ArrowDown') ? 1 : 0;
    return up - down;
  }

  public get right(): number {
    const r = this.isDown('KeyD') || this.isDown('ArrowRight') ? 1 : 0;
    const l = this.isDown('KeyA') || this.isDown('ArrowLeft') ? 1 : 0;
    return r - l;
  }

  public get sprint(): boolean {
    return this.isDown('ShiftLeft') || this.isDown('ShiftRight');
  }

  public get space(): boolean {
    return this.isDown('Space');
  }

  public get spacePressed(): boolean {
    return this.consumePressed('Space');
  }

  public get interactPressed(): boolean {
    return this.consumePressed('KeyE') || this.consumePressed('KeyF');
  }

  public get repairPressed(): boolean {
    return this.consumePressed('KeyG');
  }

  /** The number key pressed now, from 1 to `count`, or null. */
  public numberPressed(count: number): number | null {
    for (let n = 1; n <= count; n++) if (this.consumePressed(`Digit${n}`) || this.consumePressed(`Numpad${n}`)) return n;
    return null;
  }

  public get resetPressed(): boolean {
    return this.consumePressed('KeyR');
  }

  public get mutePressed(): boolean {
    return this.consumePressed('KeyM');
  }

  public get escapePressed(): boolean {
    return this.consumePressed('Escape');
  }

  public get mapPressed(): boolean {
    return this.consumePressed('Tab');
  }

  public get missionsPressed(): boolean {
    return this.consumePressed('KeyJ');
  }

  public get stopNavigationPressed(): boolean {
    return this.consumePressed('KeyN');
  }

  public get hornDown(): boolean {
    return this.isDown('KeyH');
  }

  public consumePointerDeltas(): { dx: number; dy: number; wheel: number } {
    const res = {
      dx: this.dragDeltaX,
      dy: this.dragDeltaY,
      wheel: this.wheelDelta,
    };
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    this.wheelDelta = 0;
    return res;
  }

  public endFrame(): void {
    this.justPressed.clear();
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.target.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.target.removeEventListener('wheel', this.onWheel);
    this.target.removeEventListener('contextmenu', this.onContextMenu);
  }
}
