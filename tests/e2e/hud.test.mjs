/** The title screen, HUD, city map and landmark cards. */
import { describe, expect, it } from 'vitest';
import landmarks from '../../src/data/city/landmarks.json';
import views from '../../src/data/city/views.json';
import { LANDMARK_INFOS, LANDMARK_MARKERS } from '../../src/world/landmarkInfo.ts';
import { zoneLabelAt } from '../../src/world/zones.ts';
import { expectToMatchBaseline } from './support/baseline.mjs';
import { distance, usePlayer } from './support/player.mjs';

const { spawn } = views;
const session = usePlayer();

describe('title screen', () => {
  it('shows the title over the city and hides the HUD', async () => {
    const { game } = session;
    expect(await game.isShown('title')).toBe(true);
    expect(await game.role('disclaimer').textContent()).toBe('Unofficial amateur game project, not affiliated with the places or businesses shown.');
    expect(await game.role('map-credit').textContent()).toBe('Map data © OpenStreetMap contributors');
    expect(await game.role('map-credit').locator('a').getAttribute('href')).toBe('https://www.openstreetmap.org/copyright');
    expect(await game.role('copyright').textContent()).toBe('© 2026 Barış Akkurt. All rights reserved. Credits');
    const credits = await game.role('copyright').locator('a').evaluate(async (a) => (await fetch(a.href)).text());
    expect(credits).toContain('THIRD-PARTY NOTICES');
    expect(await game.isShown('hud')).toBe(false);
    await expectToMatchBaseline(game.page, 'ui-title');
  });

  it('starts the game on foot at the spawn point', async () => {
    const { game } = session;
    await session.play();
    expect(await game.isShown('title')).toBe(false);
    expect(await game.isShown('hud')).toBe(true);
    expect(await game.isShown('speed-panel')).toBe(false);
    const { player } = await game.state();
    expect(distance(player, spawn.player)).toBeLessThan(0.1);
    expect(await game.role('zone').textContent()).toBe(zoneLabelAt(player.x, player.z));
    expect(await game.role('heading').textContent()).toBe('N');
    await expectToMatchBaseline(game.page, 'ui-on-foot');
  });
});

describe('city map', () => {
  it('opens with Tab, pauses walking, and closes with its button', async () => {
    const { game } = session;
    await session.play();
    await game.tap('Tab');
    expect(await game.isShown('map-modal')).toBe(true);
    const before = (await game.state()).player;
    await game.hold(['KeyA'], 0.5);
    expect(distance((await game.state()).player, before)).toBe(0);
    await expectToMatchBaseline(game.page.locator('.map-card'), 'ui-map');
    await game.role('map-close').click();
    await game.step(0.05);
    expect(await game.isShown('map-modal')).toBe(false);
  });

  it('stops the traffic while it is open', async () => {
    const { game } = session;
    await session.play();
    const cars = () => game.page.evaluate(() => window.__mersin.traffic.positions.map(({ x, z }) => [x, z]));
    const running = await cars();
    await game.step(1);
    expect(await cars()).not.toEqual(running);
    await game.tap('Tab');
    const stopped = await cars();
    await game.step(2);
    expect(await cars()).toEqual(stopped);
    await game.tap('Tab');
    await game.step(1);
    expect(await cars()).not.toEqual(stopped);
  });

  it('closes with Escape, and Escape does not open it', async () => {
    const { game } = session;
    await session.play();
    await game.tap('Tab');
    expect(await game.isShown('map-modal')).toBe(true);
    await game.tap('Escape');
    expect(await game.isShown('map-modal')).toBe(false);
    await game.tap('Escape');
    expect(await game.isShown('map-modal')).toBe(false);
  });

  it('zooms with the wheel, moves when dragged and shows the whole city again', async () => {
    const { game } = session;
    await session.play();
    await game.tap('Tab');
    const picture = async () => {
      await game.step(0.05);
      return game.page.evaluate(() => document.querySelector('[data-role="fullmap"]').toDataURL());
    };
    const wholeCity = await picture();
    const { x, y, width, height } = await game.role('fullmap').boundingBox();
    await game.page.mouse.move(x + width * 0.45, y + height * 0.46);
    for (let i = 0; i < 6; i++) await game.page.mouse.wheel(0, -120);
    const zoomed = await picture();
    expect(zoomed).not.toBe(wholeCity);
    await expectToMatchBaseline(game.page.locator('.map-card'), 'ui-map-zoomed');
    await game.page.mouse.down();
    await game.page.mouse.move(x + width * 0.55, y + height * 0.55, { steps: 4 });
    await game.page.mouse.up();
    const moved = await picture();
    expect(moved).not.toBe(zoomed);
    await game.role('map-zoom-in').click();
    expect(await picture()).not.toBe(moved);
    await game.role('map-reset').click();
    expect(await picture()).toBe(wholeCity);
  });

  it('offers every landmark, and only those, as a destination', async () => {
    const { game } = session;
    await session.play();
    await game.role('minimap-wrap').click();
    await game.step(0.05);
    const options = await game.role('destination').locator('option:not([hidden])').allTextContents();
    expect(options.slice(1).sort()).toEqual(LANDMARK_MARKERS.map(({ name }) => name).sort());
  });
});

describe('navigation', () => {
  const routeObjects = (game) =>
    game.page.evaluate(() => {
      const arrows = window.__mersin.scene.getObjectByName('route-arrows');
      return arrows.visible ? arrows.count : 0;
    });

  it('leads to a landmark chosen from the list until it is stopped', async () => {
    const { game } = session;
    await session.play();
    expect(await game.isShown('nav-panel')).toBe(false);
    expect(await routeObjects(game)).toBe(0);
    await game.tap('Tab');
    await game.role('destination').selectOption({ label: 'Mersin Railway Station' });
    await game.step(0.05);
    expect(await game.role('route-info').textContent()).toMatch(/^Route: .* to Mersin Railway Station$/);
    await expectToMatchBaseline(game.page.locator('.map-card'), 'ui-map-route');
    await game.tap('Tab');
    expect(await game.isShown('nav-panel')).toBe(true);
    expect(await game.role('nav-detail').textContent()).toContain('Mersin Railway Station');
    expect(await routeObjects(game)).toBeGreaterThan(5);
    await session.walkToCar();
    await session.useCar();
    await game.step(1);
    await expectToMatchBaseline(game.page, 'ui-navigation');
    await game.tap('KeyN');
    expect(await game.isShown('nav-panel')).toBe(false);
    expect(await routeObjects(game)).toBe(0);
  });

  it('goes to a clicked street, and says when it is reached', async () => {
    const { game } = session;
    await session.play();
    await game.tap('Tab');
    const { x, y, width, height } = await game.role('fullmap').boundingBox();
    await game.page.mouse.click(x + width * 0.3, y + height * 0.4);
    await game.step(0.05);
    expect(await game.role('destination').inputValue()).toBe('street');
    await game.role('destination').selectOption({ label: 'Forum Mersin' });
    await game.tap('Tab');
    const forum = LANDMARK_MARKERS.find(({ id }) => id === 'forum');
    await game.page.evaluate(({ x: px, z }) => window.__mersin.player.position.set(px, 0, z), forum);
    await game.step(0.1);
    expect(await game.role('nav-instruction').textContent()).toBe('You have arrived');
    await game.step(7);
    expect(await game.isShown('nav-panel')).toBe(false);
  });
});

describe('landmark information', () => {
  it('opens when the player walks up to a point and closes with Escape', async () => {
    const { game } = session;
    await session.play();
    await game.hold(['KeyW'], 1.4);
    expect(await game.isShown('landmark-info-modal')).toBe(true);
    expect(await game.role('landmark-info-title').textContent()).toBe(landmarks.museum.info.name);
    await expectToMatchBaseline(game.page.locator('.landmark-info-card'), 'ui-landmark-info');
    await game.tap('Escape');
    expect(await game.isShown('landmark-info-modal')).toBe(false);
  });

  it('shows the right text at every landmark', async () => {
    const { game } = session;
    await session.play();
    for (const info of LANDMARK_INFOS) {
      await game.page.evaluate(({ x, z }) => window.__mersin.player.position.set(x, 0, z), info);
      await game.step(0.05);
      expect(await game.isShown('landmark-info-modal'), info.id).toBe(true);
      expect(await game.role('landmark-info-title').textContent()).toBe(info.name);
      expect(await game.role('landmark-info-kicker').textContent()).toBe(info.kicker);
      expect(await game.role('landmark-info-body').locator('p').count()).toBe(info.paragraphs.length);
      await game.role('landmark-info-close').click();
      await game.step(0.05);
      expect(await game.isShown('landmark-info-modal'), info.id).toBe(false);
    }
  });
});

describe('HUD', () => {
  it('toggles sound with the button and with M', async () => {
    const { game } = session;
    await session.play();
    expect(await game.role('mute').getAttribute('aria-pressed')).toBe('false');
    await game.role('mute').click();
    await game.step(0.05);
    expect(await game.role('mute').getAttribute('aria-pressed')).toBe('true');
    await game.tap('KeyM');
    expect(await game.role('mute').getAttribute('aria-pressed')).toBe('false');
  });

  it('shows keys, address and the name of the district at first, and then only the city', async () => {
    const { game } = session;
    await session.play();
    expect(await game.isShown('controls')).toBe(true);
    expect(await game.isShown('wallet')).toBe(false);
    await game.step(2.5);
    expect(await game.isShown('district')).toBe(true);
    expect(await game.role('district').textContent()).toBe('PalmiyeYenişehir');
    await game.step(8);
    for (const role of ['controls', 'address', 'district', 'wallet']) expect(await game.isShown(role), role).toBe(false);
  });

  it('opens and closes the list of missions with J', async () => {
    const { game } = session;
    await session.play();
    const isListed = () => game.role('mission-boxes').isVisible();
    expect(await isListed()).toBe(false);
    await game.tap('KeyJ');
    expect(await isListed()).toBe(true);
    await expectToMatchBaseline(game.page, 'ui-missions');
    await game.tap('KeyJ');
    expect(await isListed()).toBe(false);
  });

  it('keeps its panels on screen and apart at common window sizes', async () => {
    const { game } = session;
    await session.play();
    await game.tap('KeyJ');
    for (const viewport of [
      { width: 1920, height: 1080 },
      { width: 1280, height: 720 },
      { width: 960, height: 540 },
    ]) {
      await game.resize(viewport);
      const panels = {
        location: game.page.locator('.location-badge'),
        mute: game.role('mute'),
        minimap: game.role('minimap-wrap'),
        controls: game.role('controls'),
        missions: game.role('missions'),
      };
      const boxes = [];
      for (const [name, locator] of Object.entries(panels)) {
        boxes.push({ name, ...(await locator.boundingBox()) });
      }
      const size = `${viewport.width}x${viewport.height}`;
      for (const [i, a] of boxes.entries()) {
        const onScreen =
          a.x >= 0 && a.y >= 0 && a.x + a.width <= viewport.width && a.y + a.height <= viewport.height;
        expect(onScreen, `${a.name} on screen at ${size}`).toBe(true);
        for (const b of boxes.slice(i + 1)) {
          const apart =
            a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, `${a.name} and ${b.name} apart at ${size}`).toBe(true);
        }
      }
    }
  });
});
