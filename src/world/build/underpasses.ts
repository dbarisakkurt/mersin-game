/** The trench, its walls and the bridge where one boulevard passes below another. */
import * as THREE from 'three';
import { floorHeight, UNDERPASSES, WALL, type Underpass } from '../underpass';
import type { GroundPainter } from './ground';
import type { CityMaterials } from './materials';
import { createTextTexture } from '../items/common';
import type { CityContext } from './place';

const PARAPET = 0.85;
/** Thickness of the bridge. */
const DECK = 0.95;
const BARRIER = 0.8;
const PIECE = 8;

/**
 * Clears the depth of the ground and of the sea below it, so that a trench is seen through its opening.
 * The depth lies some hundred metres away, behind everything in the trench, but well clear of the far
 * plane: any closer to it, and rounding cuts the opening away in some frames while the camera passes
 * low over it, and the street above flashes up like a lid on the trench.
 */
const OPENING = new THREE.ShaderMaterial({
  vertexShader: `void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position.z = gl_Position.w * 0.999;
  }`,
  fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
  colorWrite: false,
  depthFunc: THREE.AlwaysDepth,
});

type Corner = readonly [along: number, across: number, y: number];

class Builder {
  constructor(private readonly it: Underpass) {}

  private point([along, across, y]: Corner): [number, number, number] {
    const { x, z, dx, dz } = this.it;
    return [x + dx * along - dz * across, y, z + dz * along + dx * across];
  }

  /** Where the line `offset` metres to the right of the upper road passes, `across` metres beside the lower one. */
  overAlong(offset: number, across: number): number {
    const { dx, dz, overDx, overDz } = this.it;
    return (offset - across * (dx * overDx + dz * overDz)) / (dz * overDx - dx * overDz);
  }

  /** Four-cornered patches, given anticlockwise as seen from their front. */
  patches(quads: ReadonlyArray<readonly [Corner, Corner, Corner, Corner]>, uvOf: (corner: Corner) => [number, number]): THREE.BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    for (const [a, b, c, d] of quads) {
      for (const corner of [a, c, b, a, d, c]) {
        positions.push(...this.point(corner));
        uvs.push(...uvOf(corner));
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    return geometry;
  }

  /** An outline of (across, y) pairs swept along the trench; `outline` may change on the way. */
  sweep(from: number, to: number, outline: (along: number) => ReadonlyArray<readonly [number, number]>, uvOf: (corner: Corner) => [number, number], step = 3): THREE.BufferGeometry {
    const parts = Math.max(1, Math.ceil((to - from) / step));
    const quads: Array<readonly [Corner, Corner, Corner, Corner]> = [];
    for (let i = 0; i < parts; i++) {
      const [s0, s1] = [from + ((to - from) * i) / parts, from + ((to - from) * (i + 1)) / parts];
      const [one, two] = [outline(s0), outline(s1)];
      for (let k = 1; k < one.length; k++) {
        quads.push([[s0, ...one[k - 1]], [s0, ...one[k]], [s1, ...two[k]], [s1, ...two[k - 1]]]);
      }
    }
    return this.patches(quads, uvOf);
  }
}

function buildUnderpass(city: CityContext, ground: GroundPainter, materials: CityMaterials, it: Underpass): void {
  const { under, over, x, z, dx, dz, overDx, overDz, reach, halfWidth, halfDeck, flat } = it;
  const build = new Builder(it);
  const group = new THREE.Group();
  group.name = `underpass-${it.id}`;
  const floor = (along: number): number => floorHeight(it, along);
  const wallUv = ([along, , y]: Corner): [number, number] => [along / 5, y / 5];
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, castShadow = false): void => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    group.add(mesh);
  };

  // Road below, with the wear of the road above ground
  const across = ([along, offset]: Corner): [number, number] => [along / 14, (offset + under.width / 2) / under.width];
  add(build.sweep(-reach, reach, (s) => [[halfWidth, floor(s)], [-halfWidth, floor(s)]], across), materials.asphalt);
  const line = (from: number, to: number, offset: number, width: number): void =>
    add(build.sweep(from, to, (s) => [[offset + width / 2, floor(s) + 0.025], [offset - width / 2, floor(s) + 0.025]], wallUv), materials.white);
  const lane = (halfWidth - 0.15 - under.medianWidth / 2) / 2;
  for (const side of [-1, 1]) {
    for (let s = -reach + 3; s < reach - 3; s += 9) line(s, s + 3.6, side * (under.medianWidth / 2 + lane), 0.17);
  }

  // Kerbed strip with a concrete barrier between the directions
  const half = under.medianWidth / 2;
  const ends = reach + 2.5;
  add(build.sweep(-ends, ends, (s) => [[half, floor(s)], [half, floor(s) + 0.18], [-half, floor(s) + 0.18], [-half, floor(s)]], wallUv), materials.curb);
  add(build.sweep(-ends, ends, (s) => [[0.34, floor(s) + 0.15], [0.14, floor(s) + BARRIER], [-0.14, floor(s) + BARRIER], [-0.34, floor(s) + 0.15]], wallUv), materials.concrete, true);

  // Walls, with a parapet above the street; below the bridge they carry it
  const tiles = new THREE.MeshStandardMaterial({ color: 0x2f7f93, roughness: 0.5 });
  for (const side of [-1, 1] as const) {
    const [inner, outer] = [side * halfWidth, side * (halfWidth + WALL)];
    const [a, b] = [build.overAlong(-halfDeck, inner), build.overAlong(halfDeck, inner)].sort((p, q) => p - q);
    // Seen from the trench, so the order of the corners depends on the side
    const facing = (outline: Array<readonly [number, number]>): Array<readonly [number, number]> => (side > 0 ? outline : outline.reverse());
    for (const [from, to] of [[-reach, a], [b, reach]]) {
      add(build.sweep(from, to, (s) => facing([[outer, 0], [outer, PARAPET], [inner, PARAPET], [inner, floor(s)]]), wallUv), materials.concrete, true);
    }
    add(build.sweep(a, b, (s) => facing([[inner, 0], [inner, floor(s)]]), wallUv), materials.concrete);
    // A band of coloured tiles where the wall is high enough
    const band = side * (halfWidth - 0.02);
    add(build.sweep(-flat - 26, flat + 26, () => facing([[band, -0.55], [band, -0.95]]), wallUv), tiles);

    const pieces = Math.ceil((reach * 2) / PIECE);
    const length = (reach * 2) / pieces;
    for (let i = 0; i < pieces; i++) {
      const s = -reach + length * (i + 0.5);
      const offset = side * (halfWidth + WALL / 2);
      const covered = s > a - length / 2 && s < b + length / 2;
      // Beside the bridge the wall also stops those above ground, up to where the railing begins
      const box = (from: number, to: number, maxY?: number): void => {
        if (to - from < 0.1) return;
        const middle = (from + to) / 2;
        const [px, pz] = [x + dx * middle - dz * offset, z + dz * middle + dx * offset];
        city.colliders.push({
          minX: px - (to - from) / 2, maxX: px + (to - from) / 2, minZ: pz - WALL / 2, maxZ: pz + WALL / 2, rotY: Math.atan2(-dz, dx), label: 'underpass wall', maxY,
        });
      };
      const [from, to] = [s - length / 2, s + length / 2];
      if (!covered) box(from, to);
      else {
        box(from, Math.min(to, a));
        box(Math.max(from, a), Math.min(to, b), -2.4);
        box(Math.max(from, b), to);
      }
    }
  }
  const barrierPieces = Math.ceil((ends * 2) / PIECE);
  for (let i = 0; i < barrierPieces; i++) {
    const length = (ends * 2) / barrierPieces;
    const s = -ends + length * (i + 0.5);
    const [px, pz] = [x + dx * s, z + dz * s];
    const maxY = Math.abs(s) < flat + length ? -2.4 : undefined;
    city.colliders.push({ minX: px - length / 2, maxX: px + length / 2, minZ: pz - 0.34, maxZ: pz + 0.34, rotY: Math.atan2(-dz, dx), label: 'underpass barrier', maxY });
  }

  // The bridge: underside, both faces with a railing, and the pillars between the directions
  const corner = (offset: number, beside: number, y: number): Corner => [build.overAlong(offset, beside), beside, y];
  const flip = dz * overDx - dx * overDz > 0;
  const soffit = [corner(-halfDeck, -halfWidth, -DECK), corner(-halfDeck, halfWidth, -DECK), corner(halfDeck, halfWidth, -DECK), corner(halfDeck, -halfWidth, -DECK)] as const;
  const underside = materials.concrete.clone();
  underside.side = THREE.DoubleSide;
  add(build.patches([flip ? soffit : [soffit[3], soffit[2], soffit[1], soffit[0]]], ([along, beside]) => [along / 5, beside / 5]), underside, true);
  // The trench is open on both sides of the bridge; drawn right after the depth of the ground
  for (const end of [-1, 1]) {
    const [left, right] = [-halfWidth, halfWidth].map((beside): Corner => corner(end * halfDeck * Math.sign(build.overAlong(1, 0)), beside, 0));
    const far = end * reach;
    const quad = [[far, -halfWidth, 0], [far, halfWidth, 0], right, left] as const;
    const opening = new THREE.Mesh(build.patches([end > 0 ? quad : [quad[3], quad[2], quad[1], quad[0]]], ([along, beside]) => [along, beside]), OPENING);
    opening.name = 'underpass-opening';
    opening.renderOrder = -0.5;
    group.add(opening);
  }
  const rotY = Math.atan2(-overDz, overDx);
  const span = (halfWidth * 2) / Math.abs(dz * overDx - dx * overDz) + 1.2;
  // Name of the junction over the lanes, for those about to drive below
  const board = { width: Math.min(span - 1, 15), height: 1.7, y: 0.45 };
  const lettering = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: it.name, size: 150 }], '#12509b', undefined, Math.round((232 * board.width) / board.height), 232), roughness: 0.45,
  });
  const backing = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 });
  for (const side of [-1, 1]) {
    const middle = build.overAlong(side * halfDeck, 0);
    const [px, pz] = [x + dx * middle, z + dz * middle];
    const beam = (length: number, height: number, thick: number, y: number, material: THREE.Material): void => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, height, thick), material);
      mesh.position.set(px, y, pz);
      mesh.rotation.y = rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    const facing = Math.atan2(-side * overDz, side * overDx);
    const sign = new THREE.Group();
    sign.name = 'underpass-name';
    sign.position.set(px, board.y, pz);
    sign.rotation.y = facing;
    group.add(sign);
    for (const [out, geometry, material] of [
      [0.27, new THREE.BoxGeometry(board.width + 0.2, board.height + 0.2, 0.1), backing],
      [0.33, new THREE.PlaneGeometry(board.width, board.height), lettering],
    ] as const) {
      const part = new THREE.Mesh(geometry, material);
      part.position.z = out;
      sign.add(part);
    }
    beam(span, DECK + 0.35, 0.4, (0.35 - DECK) / 2, materials.concrete);
    beam(span, 0.1, 0.12, 1.12, materials.rail);
    beam(span, 0.07, 0.07, 0.74, materials.rail);
    for (let i = 0; i <= 8; i++) {
      const along = (i / 8 - 0.5) * (span - 0.3);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), materials.rail);
      post.position.set(px + overDx * along, 0.72, pz + overDz * along);
      group.add(post);
    }
    city.colliders.push({ minX: px - span / 2, maxX: px + span / 2, minZ: pz - 0.25, maxZ: pz + 0.25, rotY, label: 'bridge railing', minY: -1 });
  }
  const lamp = materials.warmGlow;
  for (let s = -20; s <= 20; s += 8) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, -floor(s) - DECK, 14), materials.concrete);
    pillar.position.set(x + dx * s, (floor(s) - DECK) / 2, z + dz * s);
    pillar.castShadow = true;
    group.add(pillar);
    for (const side of [-1, 1]) {
      add(build.patches([[[s + 1, side * 5 + 0.15, -DECK - 0.02], [s + 1, side * 5 - 0.15, -DECK - 0.02], [s - 1, side * 5 - 0.15, -DECK - 0.02], [s - 1, side * 5 + 0.15, -DECK - 0.02]]], wallUv), lamp);
    }
  }
  city.scene.add(group);

  // The pavements of the upper road go on over the bridge
  const flatUv = ([along, beside]: Corner): [number, number] => [along / 5, beside / 5];
  const paint = (material: THREE.Material, layer: 'patch' | 'marking', from: number, to: number): void => {
    const quad = [corner(from, -halfWidth, 0), corner(from, halfWidth, 0), corner(to, halfWidth, 0), corner(to, -halfWidth, 0)] as const;
    const upwards = (to > from) === flip;
    ground.add(layer, material, build.patches([upwards ? [quad[3], quad[2], quad[1], quad[0]] : quad], flatUv));
  };
  const kerb = over.width / 2;
  for (const side of [-1, 1]) {
    paint(materials.sidewalk, 'patch', side * kerb, side * halfDeck);
    paint(materials.concrete, 'marking', side * kerb, side * (kerb + 0.3));
    paint(materials.white, 'marking', side * (kerb - 0.64), side * (kerb - 0.46));
  }
}

export function buildUnderpasses(city: CityContext, ground: GroundPainter, materials: CityMaterials): void {
  for (const underpass of UNDERPASSES) buildUnderpass(city, ground, materials, underpass);
}
