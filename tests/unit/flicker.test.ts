import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CityContext } from '../../src/world/build/place';

/** A triangle as seen along one axis: corners on the picture plane (u, v) and their distance `w` from the viewer. */
interface Face { u: number[]; v: number[]; w: number[]; normal: THREE.Vector3; look: string }

/** The five ways to look at a building, as the axes of the picture plane and of the view. */
const VIEWS = [
  { name: 'front', u: 'x', v: 'y', w: 'z', from: 1 }, { name: 'back', u: 'x', v: 'y', w: 'z', from: -1 },
  { name: 'right', u: 'z', v: 'y', w: 'x', from: 1 }, { name: 'left', u: 'z', v: 'y', w: 'x', from: -1 },
  { name: 'top', u: 'x', v: 'z', w: 'y', from: 1 },
] as const;
type View = (typeof VIEWS)[number];

/** All triangles that face the viewer, by the square metre they cover. */
function facesBySquare(scene: THREE.Scene, view: View): Map<string, Face[]> {
  const squares = new Map<string, Face[]>();
  const triangle = new THREE.Triangle();
  const normal = new THREE.Vector3();
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const { material, geometry, matrixWorld } = object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    const look = material.map?.uuid ?? material.color.getHexString();
    const { position } = geometry.attributes;
    const count = geometry.index?.count ?? position.count;
    const corner = (i: number): number => geometry.index?.getX(i) ?? i;
    for (let i = 0; i < count; i += 3) {
      const points = [triangle.a, triangle.b, triangle.c];
      points.forEach((point, k) => point.fromBufferAttribute(position, corner(i + k)).applyMatrix4(matrixWorld));
      const towards = triangle.getNormal(normal)[view.w] * view.from;
      if (material.side === THREE.DoubleSide ? Math.abs(towards) < 1e-3 : towards < 1e-3) continue;
      const face: Face = {
        u: points.map((p) => p[view.u]), v: points.map((p) => p[view.v]), w: points.map((p) => -p[view.w] * view.from), normal: normal.clone(), look,
      };
      for (let u = Math.floor(Math.min(...face.u)); u <= Math.max(...face.u); u++) {
        for (let v = Math.floor(Math.min(...face.v)); v <= Math.max(...face.v); v++) {
          const key = `${u},${v}`;
          const square = squares.get(key);
          if (square) square.push(face); else squares.set(key, [face]);
        }
      }
    }
  });
  return squares;
}

/** Distance of the face at a point of the picture, or undefined beside it. */
function hit({ u: [ua, ub, uc], v: [va, vb, vc], w }: Face, u: number, v: number): number | undefined {
  const area = (ub - ua) * (vc - va) - (uc - ua) * (vb - va);
  const b = ((u - ua) * (vc - va) - (uc - ua) * (v - va)) / area;
  const c = ((ub - ua) * (v - va) - (u - ua) * (vb - va)) / area;
  return b < 0 || c < 0 || b + c > 1 ? undefined : w[0] + b * (w[1] - w[0]) + c * (w[2] - w[0]);
}

/** Spots where the two nearest faces have different colours and lie on the same plane, seen from the four sides and from above. */
function flickering(scene: THREE.Scene): string[] {
  scene.updateMatrixWorld(true);
  const spots: string[] = [];
  for (const view of VIEWS) {
    for (const [key, faces] of facesBySquare(scene, view)) {
      const [u0, v0] = key.split(',').map(Number);
      for (const [du, dv] of [[0.13, 0.21], [0.37, 0.71], [0.61, 0.43], [0.87, 0.93]]) {
        const [u, v] = [u0 + du, v0 + dv];
        const hits = faces.flatMap((face) => {
          const distance = hit(face, u, v);
          return distance === undefined ? [] : [{ distance, face }];
        });
        if (hits.length < 2) continue;
        const first = hits.reduce((a, b) => (b.distance < a.distance ? b : a));
        // Faces that only cross at this point are fine
        const same = hits.filter(({ distance, face }) => distance - first.distance < 0.004 && Math.abs(face.normal.dot(first.face.normal)) > 0.999);
        const looks = new Set(same.map(({ face }) => face.look));
        if (looks.size > 1) spots.push(`${view.name} ${view.u}=${u.toFixed(1)} ${view.v}=${v.toFixed(1)} ${view.w}=${(-first.distance * view.from).toFixed(2)}: ${[...looks].join(' / ')}`);
      }
    }
  }
  return spots;
}

const CASES: Record<string, (city: CityContext) => Promise<unknown>> = {
  'the elementary school': async ({ scene }) => (await import('../../src/world/items/elementarySchool')).buildElementarySchool(scene, 0, 0),
  'the high school': async ({ scene }) => (await import('../../src/world/items/highSchool')).buildHighSchool(scene, 0, 0),
  'İçel Anadolu Lisesi': async (city) => (await import('../../src/world/items/icelLisesi')).buildIcelLisesi(city, 94, 90, 'OKUL'),
  'Mersin Adalet Sarayı': async (city) => (await import('../../src/world/items/courthouse')).buildCourthouse(city, 102, 72, 'ADLİYE'),
  'Mersin İl Halk Kütüphanesi': async (city) => (await import('../../src/world/items/publicLibrary')).buildPublicLibrary(city, 56, 20, 'KÜTÜPHANE'),
  'Mersin Meyve Hali': async (city) => (await import('../../src/world/items/wholesaleMarket')).buildWholesaleMarket(city, 168, 148, 'HAL'),
  'Tırmıl Sanayi Sitesi': async (city) => (await import('../../src/world/items/industrialEstate')).buildIndustrialEstate(city, 188, 118, 'SANAYİ'),
  'the şalgam kiosk': async ({ scene }) => (await import('../../src/world/items/specialtyKiosk')).buildSpecialtyKiosk(scene, 'salgamKiosk'),
  'the bubble tea kiosk': async ({ scene }) => (await import('../../src/world/items/forumKiosks')).buildBubbleTeaKiosk(scene),
  'the transport card kiosk': async ({ scene }) => (await import('../../src/world/items/specialtyKiosk')).buildSpecialtyKiosk(scene, 'cardKiosk'),
};

describe('buildings', () => {
  beforeAll(() => {
    // The builders draw signs on a canvas; any call or property is fine here.
    const context: unknown = new Proxy(() => undefined, {
      get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : context),
      apply: () => context,
      set: () => true,
    });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });
  });
  afterAll(() => vi.unstubAllGlobals());

  it.each(Object.entries(CASES))('never show two colours on the same plane: %s', async (_name, build) => {
    const city: CityContext = { scene: new THREE.Scene(), colliders: [], buildings: [], parks: [], fountains: [] };
    await build(city);
    expect(flickering(city.scene)).toEqual([]);
  });
});
