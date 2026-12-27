/** The main menu: its screens, the settings, and going through it with the keyboard. */
import { expect, it } from 'vitest';
import { expectToMatchBaseline } from './support/baseline.mjs';
import { usePlayer } from './support/player.mjs';

const session = usePlayer();
const text = (role) => session.game.role(role).textContent();
const choose = (role, value) => session.game.role(role).locator(`input[value="${value}"]`).check({ force: true });
const reload = async () => {
  const { page, step } = session.game;
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__modelAssetsSettled === true, null, { polling: 50, timeout: 30000 });
  await page.addStyleTag({ content: '* { transition: none !important; }' });
  await step(0.1);
};

it('shows speed and distances in miles once chosen, also after a reload', async () => {
  const { game } = session;
  await game.role('menu-settings').click();
  await choose('units', 'imperial');
  await expectToMatchBaseline(game.page, 'ui-menu-settings');
  await reload();
  await session.play();
  expect(await text('speed-unit')).toBe('MPH');
  await game.tap('Tab');
  await game.role('destination').selectOption({ label: 'Mersin Railway Station' });
  await game.step(0.05);
  expect(await text('route-info')).toMatch(/^Route: [\d.]+ mi to /);
  await game.tap('Tab');
  await session.walkToCar();
  await session.useCar();
  await game.hold(['KeyW'], 2);
  const { car } = await game.state();
  const shown = Number(await text('speed'));
  expect(shown).toBeGreaterThan(5);
  expect(Math.abs(shown - car.speed * 2.23694)).toBeLessThan(1.5);
});

it('speaks Turkish once chosen, also after a reload', async () => {
  const { game } = session;
  await game.role('menu-settings').click();
  await choose('language', 'tr');
  expect(await text('menu-new-game')).toBe('Yeni oyun');
  await expectToMatchBaseline(game.page, 'ui-menu-turkish');
  await reload();
  await session.play();
  expect(await text('mission-garToMarina')).toContain('Yarış: Mersin Garı → Mersin Marina');
  expect(await text('controls')).toContain('Yürü');
  await game.tap('Tab');
  await game.role('destination').selectOption({ label: 'Mersin Garı' });
  await game.step(0.05);
  expect(await text('route-info')).toMatch(/^Yol: Mersin Garı, [\d,]+ km$/);
  await expectToMatchBaseline(game.page.locator('.map-card'), 'ui-map-turkish');
  await game.tap('Tab');
  await game.step(0.05);
  await expectToMatchBaseline(game.page, 'ui-hud-turkish');
});

it('does not open the map after a double click on the start button', async () => {
  const { game } = session;
  await game.role('menu-new-game').click();
  await game.role('character-next').click();
  await game.role('play').dblclick();
  await game.step(0.1);
  expect(await game.isShown('title')).toBe(false);
  expect(await game.isShown('map-modal')).toBe(false);
});

it('keeps the sound setting in step with M', async () => {
  const { game } = session;
  await game.role('menu-settings').click();
  await choose('sound', 'off');
  await game.tap('KeyM');
  expect(await game.role('sound').locator('input:checked').inputValue()).toBe('on');
  await game.tap('KeyM');
  await game.tap('Escape');
  await session.play();
  expect(await game.role('mute').getAttribute('aria-pressed')).toBe('true');
});

it('lets the player put together a character, which the saved game keeps', async () => {
  const { game } = session;
  await game.role('menu-new-game').click();
  await game.step(0.1);
  await expectToMatchBaseline(game.page, 'ui-menu-character');
  const part = (name) => game.role(`character-${name}`).locator('input:checked').inputValue();
  await choose('character-beard', 'beard');
  await choose('character-gender', 'woman');
  expect(await part('beard')).toBe('none');
  expect(await game.role('character-beard').locator('input[value="moustache"]').isDisabled()).toBe(true);
  await choose('character-hair', 'long');
  await choose('character-hairColor', 'red');
  await choose('character-top', 'tshirt');
  await choose('character-topColor', 'yellow');
  await choose('character-legs', 'skirt');
  await game.step(0.1);
  await expectToMatchBaseline(game.page, 'ui-menu-character-woman');
  await game.role('character-next').click();
  await game.role('play').click();
  await game.step(11);
  const saved = await game.page.evaluate(() => JSON.parse(localStorage.getItem('mersin-game.save')).character);
  expect(saved).toMatchObject({ gender: 'woman', hair: 'long', hairColor: 'red', top: 'tshirt', topColor: 'yellow', legs: 'skirt' });
  await reload();
  await session.game.role('menu-new-game').click();
  expect(await part('hairColor')).toBe('red');
});

it('puts together a character by chance with one click', async () => {
  const { game } = session;
  await game.role('menu-new-game').click();
  const look = () => game.page.evaluate(() => [...document.querySelectorAll('[data-panel="character"] input:checked')].map(({ value }) => value).join());
  const seen = new Set([await look()]);
  for (let i = 0; i < 4; i++) {
    await game.role('character-random').click();
    seen.add(await look());
  }
  expect(seen.size).toBe(5);
});

it('can be used with the keyboard alone', async () => {
  const { game } = session;
  const { keyboard } = game.page;
  const focused = () => game.page.evaluate(() => document.activeElement.dataset.role ?? document.activeElement.value);
  expect(await focused()).toBe('menu-new-game');
  await keyboard.press('ArrowDown');
  await keyboard.press('Enter');
  expect(await focused()).toBe('metric');
  await keyboard.press('ArrowRight');
  expect(await focused()).toBe('imperial');
  await keyboard.press('Escape');
  expect(await focused()).toBe('menu-settings');
  await keyboard.press('ArrowUp');
  await keyboard.press('Enter');
  expect(await focused()).toBe('man');
  await keyboard.press('ArrowRight');
  expect(await focused()).toBe('woman');
  await keyboard.press('ArrowDown');
  expect(await focused()).toBe('light');
  await keyboard.press('Enter');
  expect(await focused()).toBe('0');
  await keyboard.press('Escape');
  expect(await focused()).toBe('woman');
  await keyboard.press('Enter');
  await keyboard.press('ArrowDown');
  await keyboard.press('Enter');
  await game.step(0.1);
  expect(await game.isShown('title')).toBe(false);
  const { player } = await game.state();
  expect(player.x).toBeCloseTo(733, 0);
});

it.each([[960, 540, 'en'], [960, 540, 'tr'], [1280, 720, 'en'], [1920, 1080, 'en']])('fits every screen into a window of %i × %i (%s)', async (width, height, language) => {
  const { game } = session;
  await game.role('menu-settings').click();
  await choose('language', language);
  await game.tap('Escape');
  await game.resize({ width, height });
  const ways = { main: [], character: ['menu-new-game'], 'new-game': ['menu-new-game', 'character-next'], settings: ['menu-settings'], controls: ['menu-controls'] };
  for (const [panel, way] of Object.entries(ways)) {
    for (const button of way) await game.role(button).click();
    const box = await game.page.locator(`[data-panel="${panel}"]`).boundingBox();
    const legal = await game.page.locator('.menu-legal').boundingBox();
    expect(box.y + box.height, panel).toBeLessThanOrEqual(legal.y);
    expect(legal.y + legal.height, panel).toBeLessThanOrEqual(height);
    for (let i = 0; i < way.length; i++) await game.tap('Escape');
  }
});
