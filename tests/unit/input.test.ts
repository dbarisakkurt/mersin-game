/** Keyboard and mouse. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from '../../src/systems/input';

let page: EventTarget;
let canvas: EventTarget;
let input: InputManager;

beforeEach(() => {
  page = new EventTarget();
  canvas = new EventTarget();
  vi.stubGlobal('window', page);
  input = new InputManager(canvas as HTMLElement);
});
afterEach(() => vi.unstubAllGlobals());

function send(target: EventTarget, type: string, details: Record<string, unknown> = {}): Event {
  const event = Object.assign(new Event(type, { cancelable: true }), details);
  target.dispatchEvent(event);
  return event;
}
const press = (code: string): Event => send(page, 'keydown', { code });
const release = (code: string): Event => send(page, 'keyup', { code });

describe('keyboard', () => {
  it.each([
    ['KeyW', 'forward', 1], ['ArrowUp', 'forward', 1], ['KeyS', 'forward', -1], ['ArrowDown', 'forward', -1],
    ['KeyD', 'right', 1], ['ArrowRight', 'right', 1], ['KeyA', 'right', -1], ['ArrowLeft', 'right', -1],
  ] as const)('steers with %s for as long as it is held', (code, axis, value) => {
    press(code);
    expect(input[axis]).toBe(value);
    release(code);
    expect(input[axis]).toBe(0);
  });

  it('counts a number key once, and only one that is offered', () => {
    for (const code of ['Digit3', 'Digit2']) press(code);
    expect(input.numberPressed(2)).toBe(2);
    expect(input.numberPressed(2)).toBeNull();
    press('Numpad1');
    expect(input.numberPressed(1)).toBe(1);
  });

  it('stands still when opposite keys are held', () => {
    for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) press(code);
    expect([input.forward, input.right]).toEqual([0, 0]);
  });

  it.each([['KeyH', 'hornDown'], ['ShiftLeft', 'sprint'], ['ShiftRight', 'sprint'], ['Space', 'space']] as const)('holds %s down', (code, key) => {
    expect(input[key]).toBe(false);
    press(code);
    input.endFrame();
    expect(input[key]).toBe(true);
    release(code);
    expect(input[key]).toBe(false);
  });

  it.each([
    ['KeyE', 'interactPressed'], ['KeyF', 'interactPressed'], ['KeyG', 'repairPressed'], ['KeyR', 'resetPressed'], ['KeyM', 'mutePressed'], ['Tab', 'mapPressed'],
    ['KeyN', 'stopNavigationPressed'], ['Escape', 'escapePressed'], ['Space', 'spacePressed'],
  ] as const)('acts once for each press of %s, even while the key repeats', (code, key) => {
    press(code);
    expect(input[key]).toBe(true);
    expect(input[key]).toBe(false);
    press(code);
    expect(input[key]).toBe(false);
    release(code);
    press(code);
    expect(input[key]).toBe(true);
  });

  it('forgets a press that nobody asked about in its frame', () => {
    press('KeyE');
    input.endFrame();
    expect(input.interactPressed).toBe(false);
  });

  it('keeps the browser from scrolling or leaving the page, but leaves other keys alone', () => {
    for (const code of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']) expect(press(code).defaultPrevented, code).toBe(true);
    for (const code of ['KeyW', 'F5']) expect(press(code).defaultPrevented, code).toBe(false);
  });
});

describe('mouse', () => {
  it('looks around only while a button is held, and starts from zero after each reading', () => {
    send(page, 'pointermove', { clientX: 50, clientY: 50 });
    send(canvas, 'pointerdown', { button: 0, clientX: 100, clientY: 100 });
    send(page, 'pointermove', { clientX: 110, clientY: 95 });
    send(page, 'pointermove', { clientX: 130, clientY: 90 });
    expect(input.consumePointerDeltas()).toEqual({ dx: 30, dy: -10, wheel: 0 });
    expect(input.consumePointerDeltas()).toEqual({ dx: 0, dy: 0, wheel: 0 });
    send(page, 'pointerup');
    send(page, 'pointermove', { clientX: 300, clientY: 300 });
    expect(input.consumePointerDeltas()).toEqual({ dx: 0, dy: 0, wheel: 0 });
  });

  it('adds up the wheel without scrolling the page', () => {
    expect(send(canvas, 'wheel', { deltaY: 40 }).defaultPrevented).toBe(true);
    send(canvas, 'wheel', { deltaY: -15 });
    expect(input.consumePointerDeltas().wheel).toBe(25);
  });
});

it('lets go of everything when the window loses the focus, as no keyup will follow', () => {
  for (const code of ['KeyW', 'KeyH', 'ShiftLeft', 'KeyE']) press(code);
  send(canvas, 'pointerdown', { button: 0, clientX: 0, clientY: 0 });
  send(page, 'blur');
  expect(input).toMatchObject({ forward: 0, hornDown: false, sprint: false, interactPressed: false, isDragging: false });
});

it('stops listening once disposed', () => {
  input.dispose();
  press('KeyW');
  send(canvas, 'wheel', { deltaY: 40 });
  expect(input.forward).toBe(0);
  expect(input.consumePointerDeltas().wheel).toBe(0);
});
