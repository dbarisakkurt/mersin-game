/** What shines at night. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { findLamps, hasNightLook, LAMP_BULB, litWindows, nightLookOf, shinesAtNight } from '../../src/world/night';

describe('Night looks', () => {
  it('leave walls and the ground dark', () => {
    expect(nightLookOf(new THREE.MeshStandardMaterial({ color: 0xffffff }))).toBeNull();
  });

  it('make lamps brighter', () => {
    const lamp = new THREE.MeshStandardMaterial({ emissive: 0xffedbb, emissiveIntensity: 0.9 });
    expect(nightLookOf(lamp)?.emissiveIntensity).toBeGreaterThan(0.9);
  });

  it('dim a faint glow that only lifts the shade by day', () => {
    const wall = new THREE.MeshStandardMaterial({ emissive: 0x202020, emissiveIntensity: 1 });
    expect(nightLookOf(wall)?.emissiveIntensity).toBeLessThan(0.5);
  });

  it('light signs with their own picture', () => {
    const map = shinesAtNight(new THREE.Texture());
    expect(nightLookOf(new THREE.MeshStandardMaterial({ map }))?.emissiveMap).toBe(map);
  });

  it('put light behind windows, without a glow by day', () => {
    const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x203040 }));
    expect(hasNightLook(glass)).toBe(true);
    expect(glass.emissive.getHex()).toBe(0);
    expect(nightLookOf(glass)?.emissive).toBeGreaterThan(0);
  });
});

it('finds the bulbs of the street lamps where they hang', () => {
  const [scene, lamp, bulb] = [new THREE.Scene(), new THREE.Group(), new THREE.Object3D()];
  lamp.position.set(10, 0, -5);
  bulb.position.set(1, 6, 0);
  bulb.name = LAMP_BULB;
  scene.add(lamp.add(bulb));
  expect(findLamps(scene).map(({ x, y, z }) => [x, y, z])).toEqual([[11, 6, -5]]);
});
