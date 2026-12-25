/** Phones and tablets get a notice instead of the game. */
import { devices } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { launchBrowser } from './support/browser.mjs';
import { expectToMatchBaseline } from './support/baseline.mjs';

describe('mobile notice', () => {
  let browser;
  beforeAll(async () => {
    browser = await launchBrowser();
  });
  afterAll(() => browser?.close());

  it.each([
    ['iPhone 13', 'ui-mobile-notice'],
    ['Galaxy Tab S4', undefined],
  ])('replaces the game on %s', async (device, baseline) => {
    const context = await browser.newContext(devices[device]);
    const page = await context.newPage();
    await page.goto(inject('baseUrl'), { waitUntil: 'load' });
    const notice = page.locator('[data-role="mobile-notice"]');
    await notice.waitFor();
    expect(await notice.textContent()).toContain('playable only on laptops and desktops');
    expect(await notice.textContent()).toContain('All rights reserved');
    expect(await page.locator('canvas').count()).toBe(0);
    expect(await page.locator('[data-role="play"]').count()).toBe(0);
    if (baseline) await expectToMatchBaseline(page, baseline);
    await context.close();
  });
});
