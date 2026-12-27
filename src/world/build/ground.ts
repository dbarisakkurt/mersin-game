import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Path } from '../path';

/** Painted from bottom to top. Everything here is flat, at walking level. */
export const LAYERS = ['sea', 'river', 'land', 'verge', 'sidewalk', 'curb', 'street', 'avenue', 'patch', 'marking', 'crosswalk'] as const;
export type Layer = (typeof LAYERS)[number];
/** Drawn before everything else in the scene. */
export const layerOrder = (layer: Layer): number => LAYERS.indexOf(layer) - 100;

/** Version of a material that is painted over what lies below it, whatever the depth buffer says. */
export function flatMaterial<T extends THREE.Material>(material: T): T {
  const flat = material.clone();
  // Changes to the shader are not part of a copy
  flat.onBeforeCompile = (...args) => material.onBeforeCompile(...args);
  flat.customProgramCacheKey = () => material.customProgramCacheKey();
  flat.depthTest = false;
  flat.depthWrite = false;
  return flat;
}

const CELL = 260;

/** Strip along a path, `offset` metres to its right. `tile` is the metres covered by one texture repeat. */
export function ribbon(path: Path, from: number, to: number, offset: number, width: number, tile = 6, stretch = false): THREE.BufferGeometry {
  const stations = path.stations(from, to, 8);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  stations.forEach((s, i) => {
    for (const side of [-1, 1]) {
      const across = offset + (side * width) / 2;
      const { x, z } = path.beside(s, across);
      positions.push(x, 0, z);
      normals.push(0, 1, 0);
      uvs.push(s / tile, stretch ? (side + 1) / 2 : across / tile);
    }
    if (i > 0) {
      const k = i * 2;
      indices.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  // The strip winds the wrong way round when seen from above
  geometry.index!.array.reverse();
  return geometry;
}

/** Flat rectangle turned like a Three.js object, `length` along its local X. */
export function slab(x: number, z: number, length: number, width: number, rotY: number): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(length, width).rotateX(-Math.PI / 2).rotateY(rotY).translate(x, 0, z);
}

/**
 * Collects the flat surfaces of the city. They all lie in one plane, so they
 * are painted in layer order without writing depth instead of being stacked a
 * few millimetres apart, which would flicker in the distance.
 */
export class GroundPainter {
  private readonly batches = new Map<string, { layer: Layer; material: THREE.Material; geometries: THREE.BufferGeometry[] }>();

  add(layer: Layer, material: THREE.Material, geometry: THREE.BufferGeometry): void {
    // Only geometries that all have an index can be merged
    if (!geometry.index) geometry.setIndex([...Array(geometry.attributes.position.count).keys()]);
    geometry.computeBoundingSphere();
    const { x, z } = geometry.boundingSphere!.center;
    const key = [layer, material.uuid, Math.floor(x / CELL), Math.floor(z / CELL)].join('|');
    const batch = this.batches.get(key);
    if (batch) batch.geometries.push(geometry);
    else this.batches.set(key, { layer, material, geometries: [geometry] });
  }

  /** A ribbon cut into pieces, so that what is out of view can be skipped. */
  addRibbon(layer: Layer, material: THREE.Material, path: Path, from: number, to: number, offset: number, width: number, tile?: number, stretch?: boolean): void {
    if (to - from < 0.5) return;
    const pieces = Math.max(1, Math.round((to - from) / 130));
    for (let i = 0; i < pieces; i++) {
      this.add(layer, material, ribbon(path, from + ((to - from) * i) / pieces, from + ((to - from) * (i + 1)) / pieces, offset, width, tile, stretch));
    }
  }

  build(scene: THREE.Object3D): THREE.Mesh[] {
    const flats = new Map<THREE.Material, THREE.Material>();
    return [...this.batches.values()].flatMap(({ layer, material, geometries }) => {
      const merged = mergeGeometries(geometries, false);
      if (!merged) return [];
      const flat = flats.get(material) ?? flatMaterial(material);
      flats.set(material, flat);
      const mesh = new THREE.Mesh(merged, flat);
      mesh.name = `ground-${layer}`;
      mesh.renderOrder = layerOrder(layer);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return [mesh];
    });
  }
}

/** Extrude an outline (offset across, height) along a path, for kerbed medians and walls. */
export function sweep(path: Path, from: number, to: number, outline: ReadonlyArray<readonly [across: number, y: number]>, tile = 4): THREE.BufferGeometry {
  const stations = path.stations(from, to, 10);
  const positions: number[] = [];
  const uvs: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], u0: number, u1: number, v: number): void => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    uvs.push(u0, 0, u0, v, u1, v, u0, 0, u1, v, u1, 0);
  };
  const point = (s: number, [across, y]: readonly [number, number]): number[] => {
    const { x, z } = path.beside(s, across);
    return [x, y, z];
  };
  for (let i = 1; i < stations.length; i++) {
    for (let k = 1; k < outline.length; k++) {
      const [s0, s1] = [stations[i - 1], stations[i]];
      const size = Math.hypot(outline[k][0] - outline[k - 1][0], outline[k][1] - outline[k - 1][1]);
      quad(point(s0, outline[k - 1]), point(s0, outline[k]), point(s1, outline[k]), point(s1, outline[k - 1]), s0 / tile, s1 / tile, size / tile);
    }
  }
  // Close both ends
  for (const [s, order] of [[from, 1], [to, -1]] as const) {
    for (let k = 2; k < outline.length; k++) {
      const triangle = [point(s, outline[0]), point(s, outline[k - 1]), point(s, outline[k])];
      if (order > 0) triangle.reverse();
      positions.push(...triangle.flat());
      uvs.push(0, 0, 0, 0, 0, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}
