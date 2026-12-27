/** The way back through the tone curve, the names of the neighbourhoods and the doors that open. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cutOut } from '../../src/entities/carDoor';
import { toSceneColor } from '../../src/systems/toneCurve';
import { zones } from '../../src/data/city';
import { districtAt } from '../../src/world/zones';

/** `ACESFilmicToneMapping` as in the shader of Three.js. */
function onScreen({ r, g, b }: THREE.Color, exposure: number): number[] {
  const v = new THREE.Vector3(r, g, b).multiplyScalar(exposure / 0.6)
    .applyMatrix3(new THREE.Matrix3(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777));
  const fit = (x: number): number => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081);
  return v.set(fit(v.x), fit(v.y), fit(v.z))
    .applyMatrix3(new THREE.Matrix3(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602)).toArray();
}

it.each([[0x9acde2, 1.08], [0xeadbc5, 1.08], [0x272a3c, 1.16], [0x0a1020, 1.16]])('shows the colour %i on the screen as it was painted', (hex, exposure) => {
  const painted = new THREE.Color(hex);
  const seen = onScreen(toSceneColor(new THREE.Color(hex), exposure), exposure);
  painted.toArray().forEach((value, i) => expect(seen[i]).toBeCloseTo(value, 2));
});

it('knows the neighbourhood and its district', () => {
  const pozcu = zones.districts.find(({ label }) => label.startsWith('Pozcu'))!;
  expect(districtAt(pozcu.x, pozcu.z)).toEqual({ name: 'Pozcu', part: 'Yenişehir' });
  const camliyayla = zones.districts.find(({ label }) => label === 'Çamlıyayla')!;
  expect(districtAt(camliyayla.x, camliyayla.z)).toEqual({ name: 'Çamlıyayla', part: '' });
});

describe('a door cut out of the bodywork', () => {
  const body = new THREE.BoxGeometry(2, 1, 4).translate(0, 1, 0);

  it('has exactly the size between the planes, and hangs on its hinge', () => {
    const door = cutOut(body, [[2, 0.9, -1], [2, 0, 1], [1, 0.7, 1], [1, 1.3, -1], [0, 0.6, 1]], new THREE.Vector3(1, 0, 0.9))!;
    door.computeBoundingBox();
    const { min, max } = door.boundingBox!;
    expect(min.z).toBeCloseTo(-0.9);
    expect(max.z).toBeCloseTo(0);
    expect([min.y, max.y]).toEqual([expect.closeTo(0.7), expect.closeTo(1.3)]);
    expect(max.x).toBeCloseTo(0);
    expect(door.getAttribute('normal').count).toBe(door.getAttribute('position').count);
  });

  it('is nothing where there is no bodywork', () => {
    expect(cutOut(body, [[2, 9, 1]], new THREE.Vector3())).toBeNull();
  });
});
