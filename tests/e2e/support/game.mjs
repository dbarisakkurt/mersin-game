import { inject } from 'vitest';
import { launchBrowser } from './browser.mjs';

export const VIEWPORT = { width: 1280, height: 720 };

/**
 * Runs in the page before the game: replaces the clock and Math.random so
 * every run produces the same frames, and nothing moves until `step` is called.
 */
function installFrozenClock() {
  let now = 0;
  let queue = [];
  let seed = 12345;
  performance.now = () => now;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  window.requestAnimationFrame = (callback) => queue.push(callback);
  window.__step = (frames, frameMs) => {
    const renderer = window.__mersin.renderer;
    const render = renderer.render;
    for (let i = 0; i < frames; i++) {
      // Only the last frame is drawn; the others just advance the game.
      if (i < frames - 1) renderer.render = () => undefined;
      else renderer.render = render;
      now += frameMs;
      const callbacks = queue;
      queue = [];
      for (const callback of callbacks) callback(now);
    }
  };
}

/** Open the game in its own browser and wait until every 3D model is placed. */
export async function openGame({ viewport = VIEWPORT, query = '' } = {}) {
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const baseUrl = inject('baseUrl');
  const problems = [];
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    // The page keeps working without its WebGL context, but the city is blank.
    if (message.text().includes('Context Lost')) problems.push('WebGL context lost');
    if (message.type() === 'error' && !message.location().url.endsWith('/favicon.ico')) {
      problems.push(`console error: ${message.text()}`);
    }
  });
  page.on('response', (response) => {
    const { pathname } = new URL(response.url());
    if (response.status() >= 400 && pathname !== '/favicon.ico') {
      problems.push(`${response.status()} ${pathname}`);
    }
  });
  await page.addInitScript(installFrozenClock);
  await page.goto(`${baseUrl}${query}`, { waitUntil: 'load' });
  // Interval polling: the page's requestAnimationFrame is frozen.
  await page.waitForFunction(() => window.__modelAssetsSettled === true, null, {
    polling: 50,
    timeout: 30000,
  });
  // Fades run on real time, so skip straight to their end state.
  await page.addStyleTag({ content: '* { transition: none !important; }' });

  return {
    page,
    /** Uncaught errors, console errors and failed requests seen so far. */
    problems,
    /** Advance the game clock and draw one frame at the end. */
    step: (seconds) =>
      page.evaluate(([frames, ms]) => window.__step(frames, ms), [
        Math.max(1, Math.round(seconds * 60)),
        1000 / 60,
      ]),
    /** Switch to a screenshot view from views.json, moving time by only 1 ms. */
    showView: async (name) => {
      const known = await page.evaluate((shot) => window.__mersin.setShot(shot), name);
      if (!known) throw new Error(`Unknown screenshot view: ${name}`);
      await page.evaluate(() => window.__step(1, 1));
    },
    /** Press a key for one frame. */
    tap: async (key) => {
      await page.keyboard.down(key);
      await page.evaluate(() => window.__step(1, 1000 / 60));
      await page.keyboard.up(key);
    },
    /** Hold keys while the game runs for some seconds. */
    hold: async (keys, seconds) => {
      for (const key of keys) await page.keyboard.down(key);
      await page.evaluate((frames) => window.__step(frames, 1000 / 60), Math.round(seconds * 60));
      for (const key of keys) await page.keyboard.up(key);
    },
    /** Player and car positions, headings and speed. */
    state: () =>
      page.evaluate(() => {
        const { player, car } = window.__mersin;
        const read = ({ position, yaw }) => ({ x: position.x, y: position.y, z: position.z, yaw });
        return { player: read(player), car: { ...read(car), speed: car.speed } };
      }),
    role: (name) => page.locator(`[data-role="${name}"]`),
    /** Whether the player can see an element; the HUD hides things with opacity. */
    isShown: (name) =>
      page
        .locator(`[data-role="${name}"]`)
        .evaluate((element) =>
          element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        ),
    /** Resize the window and wait until the game has handled it. */
    resize: async (size) => {
      await page.setViewportSize(size);
      await page.waitForFunction(
        ({ width, height }) => {
          const canvas = document.querySelector('#app > canvas');
          return canvas.clientWidth === width && canvas.clientHeight === height;
        },
        size,
        { polling: 50, timeout: 5000 }
      );
      await page.evaluate(() => window.__step(1, 1000 / 60));
    },
    close: () => browser.close(),
  };
}
