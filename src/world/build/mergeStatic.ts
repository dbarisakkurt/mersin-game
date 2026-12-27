import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isAnimated } from '../items/common';
import { hasNightLook } from '../night';

/**
 * Optimisation pass: merge static world meshes into chunked batches.
 *
 * The city is built from ~10k small meshes (balconies, lamps, bins, dashes…)
 * which is CPU/draw-call bound, not GPU bound (~190k triangles). This walks
 * the finished static scene, groups meshes by material + shadow flags +
 * 220 m spatial cell (so frustum culling still works per chunk), bakes world
 * transforms into cloned geometry and replaces each group with one mesh.
 * Repeated objects marked `instanced`, animated objects (boats, fountains, sea) and transparent /
 * multi-material / non-standard materials are left untouched.
 */
export function mergeStaticWorld(scene: THREE.Scene, excluded: Set<THREE.Object3D>): void {
  scene.updateMatrixWorld(true);
  const CELL = 220;
  const groups = new Map<
    string,
    { geometries: THREE.BufferGeometry[]; material: THREE.Material; cast: boolean; receive: boolean }
  >();
  const originals: THREE.Mesh[] = [];

  const materialKey = (mat: THREE.MeshStandardMaterial): string =>
    [
      isAnimated(mat) ? mat.uuid : '',
      hasNightLook(mat) ? 'night' : '',
      mat.type,
      mat.map?.uuid ?? '',
      mat.bumpMap?.uuid ?? '',
      mat.color.getHexString(),
      mat.emissive.getHexString(),
      mat.emissiveIntensity,
      mat.roughness,
      mat.metalness,
      mat.transparent ? 1 : 0,
      mat.opacity,
      mat.depthWrite ? 1 : 0,
      mat.side,
      mat.flatShading ? 1 : 0,
      mat.polygonOffset ? mat.polygonOffsetFactor : 0,
      mat.envMapIntensity,
      mat instanceof THREE.MeshPhysicalMaterial ? mat.clearcoat : 0,
    ].join('|');

  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (excluded.has(obj) || obj.userData.instanced || obj instanceof THREE.InstancedMesh || obj instanceof THREE.BatchedMesh) return;
    let node: THREE.Object3D | null = obj;
    while (node) {
      if (excluded.has(node)) return;
      node = node.parent;
    }
    const attrs = Object.keys(obj.geometry.attributes).sort().join(',');
    if (attrs !== 'normal,position,uv') return;

    const pos = new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld);
    const cellX = Math.floor(pos.x / CELL);
    const cellZ = Math.floor(pos.z / CELL);

    const addToGroup = (mat: THREE.Material, geometry: THREE.BufferGeometry): void => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      const key = [cellX, cellZ, materialKey(mat), obj.castShadow ? 1 : 0, obj.receiveShadow ? 1 : 0].join('|');
      let group = groups.get(key);
      if (!group) {
        group = { geometries: [], material: mat, cast: obj.castShadow, receive: obj.receiveShadow };
        groups.set(key, group);
      }
      geometry.applyMatrix4(obj.matrixWorld);
      group.geometries.push(geometry);
    };

    if (Array.isArray(obj.material)) {
      // Multi-material box (apartment blocks, Metropol): split by group so
      // each face material joins its batch.
      const flat = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      let added = false;
      for (const grp of flat.groups) {
        const mat = obj.material[grp.materialIndex ?? 0];
        if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
        const part = new THREE.BufferGeometry();
        for (const name of ['position', 'normal', 'uv'] as const) {
          const attr = flat.attributes[name];
          const itemSize = attr.itemSize;
          const slice = (attr.array as Float32Array).slice(
            grp.start * itemSize,
            (grp.start + grp.count) * itemSize
          );
          part.setAttribute(name, new THREE.BufferAttribute(slice, itemSize));
        }
        addToGroup(mat, part);
        added = true;
      }
      flat.dispose();
      if (added) originals.push(obj);
      return;
    }

    if (!(obj.material instanceof THREE.MeshStandardMaterial)) return;
    const geo = obj.geometry.clone();
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    addToGroup(obj.material, flat);
    originals.push(obj);
  });

  for (const obj of originals) {
    obj.parent?.remove(obj);
    obj.geometry.dispose();
  }
  for (const group of groups.values()) {
    if (group.geometries.length === 1) {
      const single = new THREE.Mesh(group.geometries[0], group.material);
      single.castShadow = group.cast;
      single.receiveShadow = group.receive;
      single.name = 'merged-static';
      scene.add(single);
      continue;
    }
    const merged = mergeGeometries(group.geometries, false);
    group.geometries.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, group.material);
    mesh.castShadow = group.cast;
    mesh.receiveShadow = group.receive;
    mesh.name = 'merged-static';
    scene.add(mesh);
  }
}
