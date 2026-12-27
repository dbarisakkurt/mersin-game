import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildings } from '../../data/city';
import { balconiesOf, BLOCK_VARIANTS, CITY_BLOCKS, isGlazed, seeded, type BlockVariant } from '../cityBlocks';
import {
  accentColor, ATLAS, CELL_H, extraColor, FLOOR, frontCell, GLASS_RAIL, GLAZING, GROUND_FLOOR, paintFacades, paintNightWindows, sideCell, trimColor, wallColor, type Region,
} from './facades';
import { setNightLook } from '../night';
import type { CityContext } from './place';

/** Balconies and roof details are only drawn up close; far away a painted box looks the same. */
const DETAIL_DISTANCE = 155;
const VIEW_DISTANCE = 1250;
/** How far the balconies and the closed bay stand out. */
const BALCONY = 1.3;
const BAY = 0.75;

const blockHeight = ({ floors }: BlockVariant): number => GROUND_FLOOR + (floors - 1) * FLOOR;

/** Gives a geometry its part of the picture. */
function dress(geometry: THREE.BufferGeometry, { x, y, w, h }: Region): THREE.BufferGeometry {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (x + 1 + uv.getX(i) * (w - 2)) / ATLAS, 1 - (y + 1 + (1 - uv.getY(i)) * (h - 2)) / ATLAS);
  }
  return geometry;
}

/** Box standing on `y`, in one colour or picture. */
function box(w: number, h: number, d: number, x: number, y: number, z: number, look: Region, tilt = 0): THREE.BufferGeometry {
  return dress(new THREE.BoxGeometry(w, h, d), look).rotateX(tilt).translate(x, y + h / 2, z);
}

/** Order of the faces of a box: right, left, top, bottom, front, back. */
const [ALONG, ACROSS, SLAB, ROOFTOP, WALLS] = [[2, 4, 5], [0, 1, 2], [0, 1, 2, 3, 4], [0, 1, 2, 4, 5], [0, 1, 4, 5]];

/** Box with only those faces that can be seen. */
function shell(faces: readonly number[], ...args: Parameters<typeof box>): THREE.BufferGeometry {
  const geometry = box(...args);
  const index = geometry.getIndex();
  if (index) geometry.setIndex(faces.flatMap((face) => Array.from({ length: 6 }, (_, k) => index.getX(face * 6 + k))));
  return geometry;
}

/** Upright rectangle facing `turn`, from `y` up. */
function panel(w: number, h: number, x: number, y: number, z: number, look: Region, turn = 0): THREE.BufferGeometry {
  return dress(new THREE.PlaneGeometry(w, h), look).rotateY(turn).translate(x, y + h / 2, z);
}

/** Wall of a whole house: the ground floor, then the two painted floors over and over. `from` and `to` cut out a part of its width. */
function wall(cell: Region, floors: number, width: number, place: (piece: THREE.BufferGeometry) => THREE.BufferGeometry, from = 0, to = 1, ground = true): THREE.BufferGeometry[] {
  const strip = CELL_H / 3;
  const piece = (y: number, h: number, row: number, rows: number): THREE.BufferGeometry => place(
    panel(width * (to - from), h, width * ((from + to) / 2 - 0.5), y, 0, { x: cell.x + cell.w * from, y: cell.y + row * strip, w: cell.w * (to - from), h: strip * rows })
  );
  const parts = ground ? [piece(0, GROUND_FLOOR, 2, 1)] : [];
  for (let floor = 1; floor < floors; floor += 2) {
    const both = floor + 1 < floors;
    parts.push(piece(GROUND_FLOOR + (floor - 1) * FLOOR, both ? FLOOR * 2 : FLOOR, 0, both ? 2 : 1));
  }
  return parts;
}

function balconyParts(variant: BlockVariant, i: number): THREE.BufferGeometry[] {
  const { depth, floors, palette, accent, style } = variant;
  const face = depth / 2;
  const slab = extraColor('slab');
  const rail = extraColor('rail');
  const solid = style === 'bay' ? trimColor(palette) : accentColor(accent);
  const parts: THREE.BufferGeometry[] = [];
  for (let floor = 1; floor < floors; floor++) {
    const level = GROUND_FLOOR + (floor - 1) * FLOOR;
    balconiesOf(variant).forEach(({ x, width }, which) => {
      const front = face + BALCONY - 0.05;
      parts.push(shell(SLAB, width, 0.18, BALCONY, x, level - 0.1, face + BALCONY / 2, slab));
      if (style === 'glass') {
        parts.push(shell(ALONG, width, 0.86, 0.05, x, level + 0.12, front, GLASS_RAIL), box(width + 0.04, 0.07, 0.09, x, level + 0.98, front, rail));
        for (const side of [-1, 1]) parts.push(shell(ACROSS, 0.05, 0.86, BALCONY - 0.02, x + side * (width / 2 - 0.03), level + 0.12, face + BALCONY / 2, GLASS_RAIL));
      } else {
        // Plastered parapet, higher where there is no rail on top
        const height = style === 'bay' ? 0.92 : 0.55;
        parts.push(shell(ALONG, width, height, 0.12, x, level + 0.06, front, solid));
        for (const side of [-1, 1]) parts.push(shell(ACROSS, 0.12, height, BALCONY, x + side * (width / 2 - 0.05), level + 0.06, face + BALCONY / 2 + 0.01, solid));
        if (style === 'corners') {
          for (const y of [0.76, 0.98]) parts.push(shell(ALONG, width, 0.045, 0.05, x, level + y, front, rail));
          for (const post of [-0.5, 0, 0.5]) parts.push(shell([0, 1, 4], 0.05, 0.42, 0.05, x + post * (width - 0.1), level + 0.6, front, rail));
        }
      }
      if (isGlazed(i, floor, which)) {
        const top = FLOOR - 1.13;
        parts.push(panel(width, top, x, level + 1, front + 0.01, GLAZING));
        for (const side of [-1, 1]) parts.push(panel(BALCONY - 0.06, top, x + side * width / 2, level + 1, face + BALCONY / 2, GLAZING, (side * Math.PI) / 2));
        if (floor === floors - 1) parts.push(box(width + 0.1, 0.1, BALCONY + 0.1, x, level + 1 + top, face + BALCONY / 2, slab));
      }
    });
  }
  return parts;
}

/** Stair tower, aerials and dishes. The solar water heaters are in solarHeaters.ts. */
function roofParts({ width, depth, palette }: BlockVariant, height: number, i: number): THREE.BufferGeometry[] {
  const parts = [shell(WALLS, 4.2, 2.5, 3.6, -width * 0.18, height, -depth * 0.12, wallColor(palette)), shell(ROOFTOP, 4.6, 0.16, 4, -width * 0.18, height + 2.5, -depth * 0.12, extraColor('slab'))];
  parts.push(shell(WALLS, 0.05, 3, 0.05, -width * 0.3, height + 2.5, -depth * 0.12, extraColor('rail')));
  for (const y of [4.6, 5, 5.3]) parts.push(shell([2, 4], 1.1 - (y - 4.6) * 0.6, 0.03, 0.03, -width * 0.3, height + y, -depth * 0.12, extraColor('rail')));
  for (let dish = 0; dish < 3; dish++) {
    const x = width * (seeded(i * 3 + dish) - 0.5) * 0.85;
    parts.push(dress(new THREE.CircleGeometry(0.42, 9), extraColor('dish')).rotateX(-0.6).translate(x, height + 1.1, depth * 0.44));
  }
  return parts;
}

let facadeMaterial: THREE.MeshStandardMaterial | undefined;
/** The painted fronts, shared by the apartment houses and the flats above the shops. */
const getFacadeMaterial = (): THREE.MeshStandardMaterial =>
  (facadeMaterial ??= createFacadeMaterial());

function createFacadeMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map: paintFacades(), roughness: 0.86 });
  // The picture of the lit windows is only painted when somebody plays at night
  setNightLook(material, () => ({ emissiveMap: paintNightWindows(), emissive: 0xffffff, emissiveIntensity: 1 }));
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHouse;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_BATCHING
          vHouse = vec3(batchingMatrix[3].x, transformed.y, batchingMatrix[3].z);
        #else
          vHouse = vec3(0.0, transformed.y, 0.0);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHouse;')
      .replace('#include <emissivemap_fragment>', `
        #ifdef USE_EMISSIVEMAP
          vec3 evenings = texture2D(emissiveMap, vEmissiveMapUv).rgb;
          // Every floor of every house has one of the three evenings, and its own lamps
          float storey = floor((vHouse.y - ${GROUND_FLOOR.toFixed(1)}) / ${FLOOR.toFixed(2)});
          float home = fract(sin(dot(vec3(floor(vHouse.xz), storey), vec3(12.99, 78.23, 37.72))) * 43758.5);
          float lamp = home < 0.333 ? evenings.r : home < 0.667 ? evenings.g : evenings.b;
          vec3 tone = mix(vec3(1.0, 0.5, 0.17), vec3(1.0, 0.72, 0.4), fract(home * 7.0 + lamp * 3.0));
          // Shelves and curtains stay visible in the light
          totalEmissiveRadiance *= tone * lamp * (storey < 0.0 ? diffuseColor.rgb * 1.5 : mix(vec3(1.0), diffuseColor.rgb, 0.5));
        #endif`);
  };
  return material;
}

/**
 * House of any size in the style of variant `i`, for a builder that adds its
 * own ground floor to the front. With `open` there is no wall behind that, so
 * that one can look inside.
 */
export function buildHouse(i: number, size: Pick<BlockVariant, 'width' | 'depth' | 'floors'>, open = false): THREE.Mesh {
  const house = new THREE.Mesh(blockGeometry({ ...BLOCK_VARIANTS[i], ...size }, i, true, false, open), getFacadeMaterial());
  house.castShadow = true;
  house.receiveShadow = true;
  return house;
}

/** An apartment house facing +Z, with or without its small parts. */
function blockGeometry(variant: BlockVariant, i: number, detailed: boolean, entrance = true, open = false): THREE.BufferGeometry {
  const { width, depth, floors, palette, accent, style, shop } = variant;
  const height = blockHeight(variant);
  const face = depth / 2;
  const front = frontCell(i);
  const side = sideCell(palette);
  const roof = extraColor('roof');
  const bay = style === 'bay' && detailed;
  const parts = [
    ...(bay
      ? [
        ...wall(front, floors, width, (piece) => piece.translate(0, 0, face), 0, 0.35, !open),
        ...wall(front, floors, width, (piece) => piece.translate(0, 0, face + BAY), 0.35, 0.65, false),
        ...wall(front, floors, width, (piece) => piece.translate(0, 0, face), 0.65, 1, !open),
        ...(open ? [] : wall(front, 1, width, (piece) => piece.translate(0, 0, face), 0.35, 0.65)),
        ...[-1, 1].map((sign) => panel(BAY, height - GROUND_FLOOR, sign * width * 0.15, GROUND_FLOOR, face + BAY / 2, accentColor(accent), (sign * Math.PI) / 2)),
        box(width * 0.3, 0.14, BAY, 0, GROUND_FLOOR - 0.13, face + BAY / 2, extraColor('slab')),
      ]
      : wall(front, floors, width, (piece) => piece.translate(0, 0, face), 0, 1, !open)),
    ...wall(side, floors, depth, (piece) => piece.rotateY(Math.PI / 2).translate(width / 2, 0, 0)),
    ...wall(side, floors, depth, (piece) => piece.rotateY(-Math.PI / 2).translate(-width / 2, 0, 0)),
    ...wall(side, floors, width, (piece) => piece.rotateY(Math.PI).translate(0, 0, -face)),
    dress(new THREE.PlaneGeometry(width, depth), roof).rotateX(-Math.PI / 2).translate(0, height, 0),
  ];
  if (detailed) {
    // Parapet around the flat roof
    const trim = trimColor(palette);
    const rim = 0.22;
    for (const sign of [-1, 1]) {
      parts.push(box(width + 0.3, 0.95, rim, 0, height - 0.15, sign * (face + 0.04), trim), shell(ACROSS, rim, 0.95, depth, sign * (width / 2 + 0.04), height - 0.15, 0, trim));
    }
    if (bay) parts.push(box(width * 0.3 + 0.2, 0.95, BAY + 0.1, 0, height - 0.15, face + BAY / 2 + 0.1, trim));
    parts.push(...balconyParts(variant, i), ...roofParts(variant, height, i));
    parts.push(shell(ROOFTOP, width + 0.2, 0.4, depth + 0.2, 0, 0, 0, extraColor('plinth')));
    if (!entrance) { /* the caller builds the ground floor */ }
    else if (shop === null) parts.push(box(4.6, 0.18, 1.9, 0, 3.25, face + 0.95, extraColor('slab')), box(4.2, 0.16, 1.1, 0, 0, face + 0.55, extraColor('plinth')));
    else parts.push(box(width * 0.92, 0.07, 1.3, 0, 2.95, face + 0.66, accentColor(accent), 0.22));
  } else {
    parts.push(shell(ROOFTOP, width + 0.3, 0.95, depth + 0.3, 0, height - 0.15, 0, trimColor(palette)));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((part) => part.dispose());
  return merged;
}

/** Every ordinary apartment house, drawn together. Returns the function that swaps far and near versions. */
export function buildBlocks(city: CityContext): (camera: THREE.Vector3) => void {
  const near = BLOCK_VARIANTS.map((variant, i) => blockGeometry(variant, i, true));
  const far = BLOCK_VARIANTS.map((variant, i) => blockGeometry(variant, i, false));
  const total = (read: (geometry: THREE.BufferGeometry) => number): number => [...near, ...far].reduce((sum, geometry) => sum + read(geometry), 0);
  const batch = new THREE.BatchedMesh(
    CITY_BLOCKS.length, total((g) => g.getAttribute('position').count), total((g) => g.index?.count ?? 0),
    getFacadeMaterial()
  );
  batch.name = 'apartment-blocks';
  batch.castShadow = true;
  batch.receiveShadow = true;
  batch.sortObjects = false;
  const nearIds = near.map((geometry) => batch.addGeometry(geometry));
  const farIds = far.map((geometry) => batch.addGeometry(geometry));

  const matrix = new THREE.Matrix4();
  const detailed: boolean[] = [];
  CITY_BLOCKS.forEach(({ x, z, rotY, width, depth, variant }, i) => {
    batch.addInstance(farIds[variant]);
    batch.setMatrixAt(i, matrix.makeRotationY(rotY).setPosition(x, 0, z));
    detailed.push(false);
    const { shop, palette } = BLOCK_VARIANTS[variant];
    const label = shop === null ? 'apartman' : buildings.apartmentShops[shop].name;
    city.colliders.push({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2, rotY, label });
    city.buildings.push({ x, z, width, depth, rotY, color: buildings.apartmentPalettes[palette].wall });
  });
  city.scene.add(batch);

  const last = new THREE.Vector3(Infinity, 0, 0);
  return (camera) => {
    if (last.distanceToSquared(camera) < 225) return;
    last.copy(camera);
    CITY_BLOCKS.forEach(({ x, z, variant }, i) => {
      const distance = Math.hypot(x - camera.x, z - camera.z, camera.y * 0.5);
      batch.setVisibleAt(i, distance < VIEW_DISTANCE);
      const wanted = distance < DETAIL_DISTANCE;
      if (wanted === detailed[i]) return;
      detailed[i] = wanted;
      batch.setGeometryIdAt(i, (wanted ? nearIds : farIds)[variant]);
    });
  };
}
