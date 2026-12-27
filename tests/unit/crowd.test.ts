/** Drawing the people: which body parts, how many and where. */
import * as THREE from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CrowdRenderer, Figure } from '../../src/entities/people/crowd';
import type { Look } from '../../src/entities/people/look';
import { REST } from '../../src/entities/people/pose';
import { stubCanvas } from './support';

const LOOK: Look = {
  scale: 1, skin: 0xdcb08a, hair: 0x1c1715, hairStyle: 'short', top: 0x2a4558, forearm: 0xdcb08a, legs: 0x2c323a, shin: 0x2c323a, shoes: 0x1d1d1d, moustache: false,
};
const person = (changes: Partial<Figure> = {}): Figure => ({ x: 0, y: 0, z: 0, yaw: 0, look: LOOK, pose: REST, ...changes });
const CAPACITY = 5;

let Renderer: typeof CrowdRenderer;
let scene: THREE.Scene;
let crowd: CrowdRenderer;

beforeAll(async () => {
  stubCanvas();
  ({ CrowdRenderer: Renderer } = await import('../../src/entities/people/crowd'));
});
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => {
  scene = new THREE.Scene();
  crowd = new Renderer(scene, CAPACITY);
});

function draw(...figures: Figure[]): void {
  crowd.begin({ x: 0, z: 0 });
  for (const figure of figures) crowd.draw(figure);
  crowd.finish();
}
function part(name: string): THREE.InstancedMesh {
  const mesh = scene.getObjectByName(`people-${name}`);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`No body part "${name}".`);
  return mesh;
}
/** Where the middle of a drawn body part is. */
function middle(name: string, index = 0): THREE.Vector3 {
  const mesh = part(name);
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  mesh.geometry.computeBoundingBox();
  return (mesh.geometry.boundingBox ?? new THREE.Box3()).getCenter(new THREE.Vector3()).applyMatrix4(matrix);
}

describe('body parts', () => {
  it('are drawn once for each person, and limbs twice', () => {
    draw(person(), person({ x: 2 }));
    expect(crowd.size).toBe(2);
    for (const name of ['pelvis', 'torso', 'head', 'hair', 'contact-shadow']) expect(part(name).count, name).toBe(2);
    for (const name of ['thigh', 'shin', 'shoe', 'upperArm', 'forearm', 'hand']) expect(part(name).count, name).toBe(4);
  });

  it('are where they belong on a body', () => {
    draw(person({ x: 3, z: -4 }));
    const heights = ['shoe', 'shin', 'thigh', 'torso', 'head'].map((name) => middle(name).y);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(heights[0]).toBeGreaterThan(0);
    expect(heights[0]).toBeLessThan(0.12);
    expect(heights[4]).toBeGreaterThan(1.6);
    expect(middle('torso').x).toBeCloseTo(3, 1);
    expect(middle('torso').z).toBeCloseTo(-4, 1);
  });

  it('turn with the person: the face looks south at 0 and east after a quarter turn', () => {
    draw(person(), person({ yaw: Math.PI / 2 }));
    expect(middle('face', 0).z).toBeGreaterThan(0.05);
    expect(middle('face', 1).x).toBeGreaterThan(0.05);
  });

  it('make children smaller', () => {
    draw(person(), person({ look: { ...LOOK, scale: 0.6 } }));
    expect(middle('head', 1).y).toBeCloseTo(middle('head', 0).y * 0.6);
  });

  it('follow hair, clothes and what someone carries', () => {
    const extras = ['longHair', 'bun', 'moustache', 'skirt', 'backpack', 'phone', 'tea', 'cane', 'rod', 'rope', 'stroller'];
    draw(person());
    expect(extras.filter((name) => part(name).count > 0)).toEqual([]);
    draw(
      person({ prop: 'phone', look: { ...LOOK, hairStyle: 'long', skirt: { color: 0x2d3f58, long: false } } }),
      person({ prop: 'stroller', look: { ...LOOK, hairStyle: 'bun', backpack: 0x3f8fd0 } }),
      person({ prop: 'cane', look: { ...LOOK, moustache: true } })
    );
    expect(extras.filter((name) => part(name).count === 1)).toEqual(['longHair', 'bun', 'moustache', 'skirt', 'backpack', 'phone', 'cane', 'stroller']);
  });
});

describe('drawing', () => {
  it('models faces only for those near the camera', () => {
    draw(person({ z: 5 }), person({ z: 60 }), person({ z: 90 }));
    expect([part('head').count, part('face').count, part('farHead').count]).toEqual([1, 1, 2]);
  });

  it('leaves out those for whom there is no room', () => {
    draw(...Array.from({ length: CAPACITY + 3 }, (_, i) => person({ x: i })));
    expect(crowd.size).toBe(CAPACITY);
    expect(part('torso').count).toBe(CAPACITY);
    expect(part('hand').count).toBe(CAPACITY * 2);
  });

  it('starts afresh in every frame and hides what is not needed', () => {
    draw(person(), person({ x: 1 }));
    expect(part('torso').visible).toBe(true);
    draw(person());
    expect(part('torso').count).toBe(1);
    draw();
    expect(crowd.size).toBe(0);
    expect(scene.children.filter(({ visible }) => visible)).toEqual([]);
  });
});
