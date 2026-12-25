/**
 * Save the fixed-camera views and the city map to screenshots/. Needs a running
 * dev server. The checks live in tests/e2e; this only takes pictures.
 * Usage: npm run screenshots [-- view ...]
 */
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launchBrowser } from '../tests/e2e/support/browser.mjs';

const baseUrl = process.env.MERSIN_URL ?? 'http://127.0.0.1:5173';
const screenshotDir = resolve(process.env.MERSIN_SCREENSHOT_DIR ?? 'screenshots');
const requestedShots = process.argv.slice(2);
const shots = requestedShots.length
  ? requestedShots
  : ['sahil', 'courts', 'gmk', 'gmk-bend', 'merge', 'forum', 'metropol', 'mugdat', 'carts', 'kultur', 'monument', 'barisMeydani', 'harbor', 'gar', 'river', 'airport'];

const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const startUrl = new URL(baseUrl);
  startUrl.searchParams.set('shot', shots[0]);
  await page.goto(startUrl.toString(), { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__modelAssetsSettled === true, null, { timeout: 30000 });
  await mkdir(screenshotDir, { recursive: true });

  for (const shot of shots) {
    const selected = await page.evaluate((name) => window.__mersin.setShot(name), shot);
    if (!selected) throw new Error(`Unknown screenshot view: ${shot}`);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: resolve(screenshotDir, `${shot}.png`), timeout: 120000 });
    console.log(`saved ${shot}.png`);
  }

  await page.evaluate(() => document.body.classList.remove('screenshot-mode'));
  await page.keyboard.press('Tab');
  await page.waitForSelector('[data-role="map-modal"]:not(.hidden)', { timeout: 5000 });
  await page.waitForTimeout(400);
  await page.locator('.map-card').screenshot({ path: resolve(screenshotDir, 'map.png'), timeout: 120000 });
  console.log('saved map.png');
} finally {
  await browser.close();
}
