import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { addRotatedCollider, createTextTexture, partBox, partPanel } from '../items/common';

/** Metres covered by one repeat of the ashlar and roof-tile textures. */
const STONE_TILE = 4;
const ROOF_TILE = 3;

/** Box whose UVs are in metres, so stone courses keep one size on every wall. */
export function ashlarGeometry(w: number, h: number, d: number, tile = STONE_TILE): THREE.BoxGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const uv = geometry.getAttribute('uv');
  // Face order: ±X (depth × height), ±Y (width × depth), ±Z (width × height).
  const sizes = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = sizes[Math.floor(i / 4)];
    uv.setXY(i, (uv.getX(i) * u) / tile, (uv.getY(i) * v) / tile);
  }
  return geometry;
}

/** Stone block standing on `baseY`. */
export function addWall(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  baseY: number,
  z: number,
  tile = STONE_TILE
): THREE.Mesh {
  return addMesh(parent, ashlarGeometry(w, h, d, tile), mat, x, baseY + h / 2, z);
}

export function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Hipped roof with its eaves at y = 0; the ridge follows the longer side. */
export function hipRoofGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  if (depth > width) return hipRoofGeometry(depth, width, height).rotateY(Math.PI / 2);
  const hw = width / 2;
  const hd = depth / 2;
  const ridge = hw - hd;
  const slope = Math.hypot(hd, height) / ROOF_TILE;
  const positions: number[] = [];
  const uvs: number[] = [];
  const vertex = (x: number, y: number, z: number, along: number): void => {
    positions.push(x, y, z);
    uvs.push(along / ROOF_TILE, y > 0 ? slope : 0);
  };
  for (const s of [1, -1]) {
    // Long slope, then the hipped end; both mirrored through the centre.
    vertex(-hw * s, 0, hd * s, -hw);
    vertex(hw * s, 0, hd * s, hw);
    vertex(ridge * s, height, 0, ridge);
    vertex(-hw * s, 0, hd * s, -hw);
    vertex(ridge * s, height, 0, ridge);
    vertex(-ridge * s, height, 0, -ridge);
    vertex(hw * s, 0, hd * s, -hd);
    vertex(hw * s, 0, -hd * s, hd);
    vertex(ridge * s, height, 0, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** Outline of an opening with a semicircular (or flatter) arch, base at y = 0. */
function archPoints(w: number, h: number, rise: number, segments: number): THREE.Vector2[] {
  const points = [new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0)];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI;
    points.push(new THREE.Vector2((Math.cos(a) * w) / 2, h - rise + Math.sin(a) * rise));
  }
  return points;
}

/** Flat arched panel (glass, door, shadow) facing +Z, base at y = 0. */
export function archPanelGeometry(w: number, h: number, rise = w / 2, segments = 10): THREE.BufferGeometry {
  return new THREE.ShapeGeometry(new THREE.Shape(archPoints(w, h, rise, segments)));
}

/** Raised frame around an arched opening; `band` is its width on the wall. */
export function archFrameGeometry(
  w: number,
  h: number,
  band: number,
  depth: number,
  rise = w / 2,
  segments = 10
): THREE.BufferGeometry {
  const shape = new THREE.Shape(archPoints(w + band * 2, h + band, rise + band, segments));
  shape.holes.push(new THREE.Path(archPoints(w, h, rise, segments).reverse()));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

/** Group on a wall: local +Z points out of the wall, z = 0 is its surface. */
export function wallFace(parent: THREE.Object3D, x: number, z: number, rotY: number): THREE.Group {
  const face = new THREE.Group();
  face.position.set(x, 0, z);
  face.rotation.y = rotY;
  parent.add(face);
  return face;
}

/** Arched opening on a wall face: dark panel plus a raised stone frame. */
export function addArchedOpening(
  face: THREE.Object3D,
  x: number,
  baseY: number,
  w: number,
  h: number,
  panel: THREE.Material,
  frame: THREE.Material,
  band = 0.22,
  rise = w / 2
): void {
  addMesh(face, archPanelGeometry(w, h, rise), panel, x, baseY, 0.05, false);
  addMesh(face, archFrameGeometry(w, h, band, 0.2, rise), frame, x, baseY, 0, false);
}

/** Rectangular window with a frame, optional glazing bars and a sill. */
export function addPanedWindow(
  face: THREE.Object3D,
  x: number,
  y: number,
  w: number,
  h: number,
  glass: THREE.Material,
  frame: THREE.Material,
  cols = 2,
  rows = 2,
  sill?: THREE.Material
): void {
  partBox(face, w, h, 0.06, glass, x, y, 0.05, false);
  for (const side of [-1, 1]) {
    partBox(face, 0.14, h, 0.18, frame, x + side * (w / 2 - 0.07), y, 0.1, false);
    partBox(face, w, 0.14, 0.18, frame, x, y + side * (h / 2 - 0.07), 0.1, false);
  }
  for (let c = 1; c < cols; c++) partBox(face, 0.07, h, 0.1, frame, x - w / 2 + (c * w) / cols, y, 0.1, false);
  for (let r = 1; r < rows; r++) partBox(face, w, 0.07, 0.1, frame, x, y - h / 2 + (r * h) / rows, 0.1, false);
  if (sill) partBox(face, w + 0.4, 0.16, 0.34, sill, x, y - h / 2 - 0.08, 0.14, false);
}

/** Stone balustrade: rail, plinth and turned balusters, centred on `x`. */
export function addBalustrade(
  face: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  w: number,
  mat: THREE.Material
): void {
  partBox(face, w, 0.14, 0.26, mat, x, baseY + 0.07, z, false);
  partBox(face, w, 0.14, 0.3, mat, x, baseY + 0.93, z, false);
  const count = Math.max(2, Math.round(w / 0.34));
  for (let i = 0; i < count; i++) {
    const baluster = new THREE.CylinderGeometry(0.06, 0.09, 0.72, 5, 1, true);
    addMesh(face, baluster, mat, x - w / 2 + ((i + 0.5) * w) / count, baseY + 0.5, z, false);
  }
}

/** Width of a heritage board; wide enough for a name of about 20 letters. */
export const HERITAGE_BOARD_WIDTH = 4.4;

/** Brown heritage-site board on two posts, readable from +Z. */
export function addHeritageBoard(parent: THREE.Object3D, x: number, z: number, title: string, subtitle: string): void {
  const brownMat = new THREE.MeshStandardMaterial({ color: 0x5a3b26, roughness: 0.8 });
  for (const side of [-1, 1]) partBox(parent, 0.14, 2.4, 0.14, brownMat, x + side * (HERITAGE_BOARD_WIDTH / 2 - 0.15), 1.2, z);
  partBox(parent, HERITAGE_BOARD_WIDTH, 1.25, 0.1, brownMat, x, 1.85, z);
  const face = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: title, size: 54 }, { text: subtitle, size: 28, color: '#f1dfb8' }], '#6b4428', '#f1dfb8', 768, 192),
    roughness: 0.6,
  });
  partPanel(parent, HERITAGE_BOARD_WIDTH - 0.15, 1.07, face, x, 1.85, z + 0.06);
}

/** Where a reusable landmark stands and what it registers itself with. */
export interface LandmarkPlacement {
  scene: THREE.Object3D;
  x: number;
  z: number;
  /** Quarter turns keep the colliders exact; other angles use their bounds. */
  rotY?: number;
  colliders?: BoxCollider[];
  buildings?: BuildingFootprint[];
}

export interface PlacedLandmark {
  group: THREE.Group;
  /** Solid box in the landmark's own coordinates; `mapColor` draws it on the city map. */
  solid: (x: number, z: number, w: number, d: number, label: string, mapColor?: string) => void;
}

/** Named, positioned group for a landmark that no JSON file has to place. */
export function placeLandmark(name: string, placement: LandmarkPlacement): PlacedLandmark {
  const { scene, x, z, rotY = 0, colliders, buildings } = placement;
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  scene.add(group);
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return {
    group,
    solid: (lx, lz, w, d, label, mapColor) => {
      const cx = x + lx * cos + lz * sin;
      const cz = z - lx * sin + lz * cos;
      addRotatedCollider(colliders, cx, cz, w, d, rotY, label);
      if (!mapColor || !buildings) return;
      const width = Math.abs(w * cos) + Math.abs(d * sin);
      const depth = Math.abs(w * sin) + Math.abs(d * cos);
      buildings.push({ x: cx, z: cz, width, depth, color: mapColor, label });
    },
  };
}
