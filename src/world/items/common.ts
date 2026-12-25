import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BoxCollider } from '../../types';
import { createTurkishFlagTexture } from '../textures';

/**
 * ASCII object-name slug for Turkish labels: 'MEZİTLİ' → 'mezitli'. Plain
 * toLowerCase() turns 'İ' into 'i' plus a combining dot, which splits words.
 */
export function slugify(label: string): string {
  return label
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function partBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function partCylinder(
  parent: THREE.Object3D,
  rTop: number,
  rBottom: number,
  h: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  segments = 10
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function partSphere(
  parent: THREE.Object3D,
  r: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  widthSegments = 10,
  heightSegments = 8
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, widthSegments, heightSegments), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function addBoxCollider(
  colliders: BoxCollider[] | undefined,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  label: string
): void {
  if (!colliders) return;
  colliders.push({
    minX: cx - width / 2,
    maxX: cx + width / 2,
    minZ: cz - depth / 2,
    maxZ: cz + depth / 2,
    label,
  });
}

export function addRotatedCollider(
  colliders: BoxCollider[] | undefined,
  cx: number,
  cz: number,
  length: number,
  width: number,
  rotY: number,
  label: string
): void {
  if (!colliders) return;
  const c = Math.abs(Math.cos(rotY));
  const s = Math.abs(Math.sin(rotY));
  const halfX = (length * c + width * s) / 2;
  const halfZ = (length * s + width * c) / 2;
  colliders.push({
    minX: cx - halfX,
    maxX: cx + halfX,
    minZ: cz - halfZ,
    maxZ: cz + halfZ,
    label,
  });
}

export function collapseByMaterial(group: THREE.Group, allowShadows = true): void {
  group.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map<
    string,
    { mat: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[] }
  >();
  const originals: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || Array.isArray(obj.material) || obj.userData.instanced) return;
    if (!(obj.material instanceof THREE.MeshStandardMaterial)) return;
    const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) {
      const count = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse, obj.matrixWorld);
    geo.applyMatrix4(matrix);
    const cast = allowShadows && obj.castShadow;
    const key = [obj.material.uuid, cast ? 1 : 0, obj.receiveShadow ? 1 : 0].join('|');
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { mat: obj.material, cast, receive: obj.receiveShadow, geos: [] };
      buckets.set(key, bucket);
    }
    bucket.geos.push(geo);
    originals.push(obj);
  });
  for (const obj of originals) obj.parent?.remove(obj);
  for (const bucket of buckets.values()) {
    const merged = mergeGeometries(bucket.geos, false);
    bucket.geos.forEach((geo) => geo.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, bucket.mat);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    group.add(mesh);
  }
}

/** Collapsed groups with the same finish share one material. */
const vertexColorMaterials = new Map<string, THREE.MeshStandardMaterial>();
function vertexColorMaterial(roughness: number, metalness: number): THREE.MeshStandardMaterial {
  const key = `${roughness}|${metalness}`;
  let material = vertexColorMaterials.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
    vertexColorMaterials.set(key, material);
  }
  return material;
}

/** Stops drawing the parts of a finished group from further away than this. */
export function setViewDistance(group: THREE.Group, distance: number): void {
  group.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const geometry: THREE.BufferGeometry = part.geometry;
    geometry.computeBoundingSphere();
    part.userData.viewDistance = distance;
  });
}

export function collapseVertexColored(group: THREE.Group, roughness = 0.75, metalness = 0.08): void {
  group.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const geos: THREE.BufferGeometry[] = [];
  const originals: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || Array.isArray(obj.material) || obj.userData.instanced) return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || mat.map) return;
    const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) {
      const count = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = mat.color.r;
      colors[i * 3 + 1] = mat.color.g;
      colors[i * 3 + 2] = mat.color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse, obj.matrixWorld);
    geo.applyMatrix4(matrix);
    geos.push(geo);
    originals.push(obj);
  });
  for (const obj of originals) obj.parent?.remove(obj);
  if (geos.length === 0) return;
  const merged = mergeGeometries(geos, false);
  geos.forEach((geo) => geo.dispose());
  if (!merged) return;
  const mesh = new THREE.Mesh(merged, vertexColorMaterial(roughness, metalness));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

export function createTextTexture(
  lines: Array<{ text: string; size?: number; color?: string }>,
  background: string,
  accent?: string,
  width = 512,
  height = 192
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create canvas texture.');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  if (accent) {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, width, 12);
    ctx.fillRect(0, height - 12, width, 12);
  }
  const total = lines.length;
  lines.forEach((line, i) => {
    const size = line.size ?? (i === 0 ? 64 : 32);
    ctx.fillStyle = line.color ?? '#ffffff';
    ctx.font = `bold ${size}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const y = total === 1 ? height / 2 : (height * (i + 1)) / (total + 1);
    ctx.fillText(line.text, width / 2, y, width - 28);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Mark a material whose values change every frame. The static-world merge
 * compares materials by value, so without this two lamps that look the same at
 * start would end up sharing one material.
 */
export function markAnimated<T extends THREE.Material>(material: T): T {
  material.userData.animated = true;
  return material;
}

export function isAnimated(material: THREE.Material): boolean {
  return material.userData.animated === true;
}

/** A sign or picture on a flat plane, facing +Z before rotation. */
export function partPanel(
  parent: THREE.Object3D,
  w: number,
  h: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  parent.add(mesh);
  return mesh;
}

/**
 * Material for lettering on a single plane that people see from both sides. A
 * plain double-sided material would show the text mirrored from behind.
 */
export function twoSidedSign(map: THREE.Texture, roughness = 0.4): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map, roughness, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      THREE.ShaderChunk.map_fragment.replace('vMapUv', '( gl_FrontFacing ? vMapUv : vec2( 1.0 - vMapUv.x, vMapUv.y ) )')
    );
  };
  return material;
}

let flagMat: THREE.MeshStandardMaterial | undefined;
/** Turkish flag whose hoist edge is at `x`. */
export function addTurkishFlag(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  height = 1.6
): void {
  flagMat ??= new THREE.MeshStandardMaterial({
    map: createTurkishFlagTexture(),
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  partPanel(parent, height * 1.5, height, flagMat, x + height * 0.75, y, z);
}

/** Pole with a gold finial and a Turkish flag, standing at (x, z). */
export function addFlagpole(
  parent: THREE.Object3D,
  x: number,
  z: number,
  height: number,
  poleMat: THREE.Material
): void {
  partCylinder(parent, 0.07, 0.11, height, poleMat, x, height / 2, z, 8);
  addTurkishFlag(parent, x + 0.07, height - 1.1, z);
}
