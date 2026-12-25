/** The recordings of crashes, skidding and scraping. */
import { describe, expect, it } from 'vitest';
import { crashKind, renderCrash, renderScrape, renderSkid, type CrashKind } from '../../src/systems/crashSound';

const RATE = 24000;
const KINDS: CrashKind[] = ['bump', 'crash', 'wreck'];
const loudness = (samples: Float32Array, from = 0, to = samples.length / RATE): number => {
  const part = samples.slice(Math.round(from * RATE), Math.round(to * RATE));
  return Math.sqrt(part.reduce((sum, value) => sum + value * value, 0) / part.length);
};
/** Share of the sound that changes from one sample to the next: glass and torn metal rather than a thud. */
const brightness = (samples: Float32Array, from: number, to: number): number => {
  const part = samples.slice(Math.round(from * RATE), Math.round(to * RATE));
  let change = 0;
  for (let i = 1; i < part.length; i++) change += (part[i] - part[i - 1]) ** 2;
  return Math.sqrt(change / part.length) / loudness(part);
};

describe('crash sound', () => {
  it.each(KINDS)('hits at once and dies away without a click: %s', (kind) => {
    const samples = renderCrash(kind, 5, RATE);
    const seconds = samples.length / RATE;
    expect(samples.every((value) => Math.abs(value) <= 1)).toBe(true);
    expect(samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0)).toBeGreaterThan(0.9);
    expect(loudness(samples, 0, 0.1)).toBeGreaterThan(loudness(samples, seconds / 2, seconds) * 4);
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
  });

  it('lasts longer and rattles more the harder the crash', () => {
    const [bump, crash, wreck] = KINDS.map((kind) => renderCrash(kind, 5, RATE));
    expect(bump.length).toBeLessThan(crash.length);
    expect(crash.length).toBeLessThan(wreck.length);
    expect(loudness(crash, 0.2, 0.5)).toBeGreaterThan(loudness(bump, 0.2, 0.5));
    expect(loudness(wreck, 0.4, 1)).toBeGreaterThan(loudness(crash, 0.4, 1));
    // Glass trickles down after a wreck; a bump is a thud
    expect(brightness(wreck, 0.8, 1.6)).toBeGreaterThan(brightness(bump, 0, 0.3));
  });

  it('is a different crash every time', () => {
    const [one, two] = [renderCrash('crash', 5, RATE), renderCrash('crash', 42, RATE)];
    expect(one.some((value, i) => Math.abs(value - two[i]) > 0.2)).toBe(true);
    expect(renderCrash('crash', 5, RATE)).toEqual(one);
  });

  it('chooses the recording by the strength of the blow', () => {
    expect([0.05, 0.4, 1].map(crashKind)).toEqual(KINDS);
  });

  it.each([['skid', renderSkid], ['scrape', renderScrape]] as const)('has a %s loop without a seam', (_name, render) => {
    const loop = render(RATE);
    let steepest = 0;
    for (let i = 1; i < loop.length; i++) steepest = Math.max(steepest, Math.abs(loop[i] - loop[i - 1]));
    expect(Math.abs(loop[0] - loop[loop.length - 1])).toBeLessThanOrEqual(steepest);
    expect(loop.every((value) => Math.abs(value) <= 1)).toBe(true);
    // Even all the way round
    const quarters = [0, 1, 2, 3].map((k) => loudness(loop, ((k * loop.length) / 4) / RATE, (((k + 1) * loop.length) / 4) / RATE));
    expect(Math.min(...quarters)).toBeGreaterThan(Math.max(...quarters) * 0.6);
  });
});
