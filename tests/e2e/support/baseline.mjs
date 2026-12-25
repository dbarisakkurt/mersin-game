import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const baselineDir = fileURLToPath(new URL('../baselines/', import.meta.url));
const resultDir = fileURLToPath(new URL('../../../test-results/', import.meta.url));
const update = process.env.UPDATE_BASELINES === '1';

/** Colour steps (0–255) a channel may differ before the pixel counts as changed. */
const CHANNEL_TOLERANCE = 24;
/** Share of changed pixels allowed, to absorb antialiasing noise. */
const MAX_CHANGED = 0.002;

/** Compare two PNGs in a blank tab; the diff image marks changed pixels red. */
async function comparePngs(context, expected, actual) {
  const tab = await context.newPage();
  try {
    return await tab.evaluate(
      async ([expectedPng, actualPng, tolerance]) => {
        const read = async (base64) => {
          const image = new Image();
          image.src = `data:image/png;base64,${base64}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const drawing = canvas.getContext('2d', { willReadFrequently: true });
          drawing.drawImage(image, 0, 0);
          const pixels = drawing.getImageData(0, 0, canvas.width, canvas.height);
          return { canvas, drawing, pixels, size: `${image.width}x${image.height}` };
        };
        const a = await read(expectedPng);
        const b = await read(actualPng);
        if (a.size !== b.size) return { sizes: [a.size, b.size], changed: 1, diff: actualPng };
        const before = a.pixels.data;
        const after = b.pixels.data;
        let changed = 0;
        for (let i = 0; i < before.length; i += 4) {
          const delta = Math.max(
            Math.abs(before[i] - after[i]),
            Math.abs(before[i + 1] - after[i + 1]),
            Math.abs(before[i + 2] - after[i + 2])
          );
          if (delta > tolerance) {
            changed++;
            after.set([255, 0, 0, 255], i);
          } else {
            for (let c = 0; c < 3; c++) after[i + c] = 160 + after[i + c] * 0.35;
          }
        }
        b.drawing.putImageData(b.pixels, 0, 0);
        return {
          sizes: [a.size, b.size],
          changed: changed / (before.length / 4),
          diff: b.canvas.toDataURL('image/png').split(',')[1],
        };
      },
      [expected.toString('base64'), actual.toString('base64'), CHANNEL_TOLERANCE]
    );
  } finally {
    await tab.close();
  }
}

/**
 * Compare a page or locator with its approved image in tests/e2e/baselines.
 * `npm run test:e2e:update` approves the current look.
 */
export async function expectToMatchBaseline(target, name) {
  const page = typeof target.page === 'function' ? target.page() : target;
  const actual = await target.screenshot({ animations: 'disabled', timeout: 30000 });
  const path = `${baselineDir}${name}.png`;
  if (update) {
    mkdirSync(baselineDir, { recursive: true });
    const unchanged =
      existsSync(path) &&
      (await comparePngs(page.context(), readFileSync(path), actual)).changed === 0;
    if (!unchanged) writeFileSync(path, actual);
    return;
  }
  if (!existsSync(path)) {
    throw new Error(`No baseline for "${name}". Run "npm run test:e2e:update" and review the image.`);
  }
  const { sizes, changed, diff } = await comparePngs(page.context(), readFileSync(path), actual);
  const actualPath = `${resultDir}${name}.actual.png`;
  const diffPath = `${resultDir}${name}.diff.png`;
  if (changed <= MAX_CHANGED) {
    rmSync(actualPath, { force: true });
    rmSync(diffPath, { force: true });
    return;
  }
  mkdirSync(resultDir, { recursive: true });
  writeFileSync(actualPath, actual);
  writeFileSync(diffPath, Buffer.from(diff, 'base64'));
  const reason =
    sizes[0] === sizes[1]
      ? `${(changed * 100).toFixed(2)}% of pixels changed (limit ${MAX_CHANGED * 100}%)`
      : `size changed from ${sizes[0]} to ${sizes[1]}`;
  throw new Error(
    `"${name}" does not match its baseline: ${reason}. See ${diffPath}. ` +
      'If the new look is intended, run "npm run test:e2e:update".'
  );
}
