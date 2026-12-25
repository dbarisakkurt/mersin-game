import * as THREE from 'three';

/** Leaf pictures in the shared atlas; each fills one quarter of it. */
export type LeafKind = 'broad' | 'needle' | 'fan' | 'feather';

const CELL = 512;
/** Lower-left corner of each picture in UV space. */
const CELLS: Record<LeafKind, readonly [number, number]> = {
  broad: [0, 0.5],
  needle: [0.5, 0.5],
  fan: [0, 0],
  feather: [0.5, 0],
};

/** Atlas UV of a point (0–1) inside a leaf picture. */
export function leafUv(kind: LeafKind, u: number, v: number): [number, number] {
  const [u0, v0] = CELLS[kind];
  // Stay clear of the neighbouring pictures when the texture is minified
  return [u0 + (0.01 + u * 0.98) * 0.5, v0 + (0.01 + v * 0.98) * 0.5];
}

function drawBroad(ctx: CanvasRenderingContext2D, rand: () => number): void {
  for (let i = 0; i < 210; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * CELL * 0.41;
    const length = 26 + rand() * 20;
    ctx.save();
    ctx.translate(CELL / 2 + Math.cos(a) * r, CELL / 2 + Math.sin(a) * r);
    ctx.rotate(a + (rand() - 0.5) * 1.8);
    const light = 52 + rand() * 40;
    ctx.fillStyle = `hsl(${78 + rand() * 26}, ${18 + rand() * 16}%, ${light}%)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, length, length * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `hsla(80, 20%, ${light - 18}%, 0.8)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.lineTo(length, 0);
    ctx.stroke();
    ctx.restore();
  }
}

function drawNeedles(ctx: CanvasRenderingContext2D, rand: () => number): void {
  ctx.lineCap = 'round';
  for (let tuft = 0; tuft < 30; tuft++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * CELL * 0.31;
    const x = CELL / 2 + Math.cos(a) * r;
    const y = CELL / 2 + Math.sin(a) * r;
    for (let i = 0; i < 44; i++) {
      const angle = rand() * Math.PI * 2;
      const length = 44 + rand() * 36;
      ctx.strokeStyle = `hsl(${84 + rand() * 24}, ${16 + rand() * 14}%, ${48 + rand() * 42}%)`;
      ctx.lineWidth = 3 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
      ctx.stroke();
    }
  }
}

/** Stalk at the bottom centre, then a round, deeply split fan. */
function drawFan(ctx: CanvasRenderingContext2D, rand: () => number): void {
  const hubY = CELL * 0.56;
  ctx.strokeStyle = 'hsl(70, 24%, 62%)';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(CELL / 2, CELL);
  ctx.lineTo(CELL / 2, hubY);
  ctx.stroke();
  const rays = 34;
  for (let i = 0; i < rays; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / rays - 0.5) * Math.PI * 1.46;
    const length = CELL * (0.42 + rand() * 0.09);
    ctx.save();
    ctx.translate(CELL / 2, hubY);
    ctx.rotate(a);
    ctx.fillStyle = `hsl(${76 + rand() * 18}, 22%, ${56 + (i % 2) * 14 + rand() * 14}%)`;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(length * 0.62, -17);
    ctx.lineTo(length, 0);
    ctx.lineTo(length * 0.62, 17);
    ctx.lineTo(0, 3);
    ctx.fill();
    ctx.restore();
  }
}

/** Date palm frond: midrib from bottom to top with long leaflets either side. */
function drawFeather(ctx: CanvasRenderingContext2D, rand: () => number): void {
  for (let i = 0; i < 62; i++) {
    const t = i / 61;
    const y = CELL * (0.95 - t * 0.86);
    const length = CELL * 0.47 * Math.sin(Math.PI * (0.16 + t * 0.78));
    for (const side of [-1, 1]) {
      ctx.strokeStyle = `hsl(${78 + rand() * 18}, 20%, ${52 + rand() * 32}%)`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(CELL / 2, y);
      ctx.lineTo(CELL / 2 + side * length, y - length * (0.42 + rand() * 0.16));
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'hsl(64, 28%, 66%)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(CELL / 2, CELL);
  ctx.lineTo(CELL / 2, CELL * 0.06);
  ctx.stroke();
}

function createLeafAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * 2;
  canvas.height = CELL * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create the leaf texture.');
  let seed = 4711;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pictures = { broad: drawBroad, needle: drawNeedles, fan: drawFan, feather: drawFeather };
  for (const kind of ['broad', 'needle', 'fan', 'feather'] as const) {
    const [u, v] = CELLS[kind];
    ctx.save();
    ctx.translate(u * CELL * 2, (0.5 - v) * CELL * 2);
    ctx.beginPath();
    ctx.rect(4, 4, CELL - 8, CELL - 8);
    ctx.clip();
    pictures[kind](ctx, rand);
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Seconds since the start, shared by every leaf so the crowns sway together. */
export const windTime = { value: 0 };

let leafMat: THREE.MeshStandardMaterial | undefined;
/** Cut-out leaves for every species; colour comes from the vertices. */
export function leafMaterial(): THREE.MeshStandardMaterial {
  if (leafMat) return leafMat;
  leafMat = new THREE.MeshStandardMaterial({
    map: createLeafAtlas(),
    vertexColors: true,
    alphaTest: 0.38,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });
  leafMat.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float windTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float windPhase = windTime * 1.15 + instanceMatrix[3].x * 0.17 + instanceMatrix[3].z * 0.11;
          float windReach = max(0.0, position.y - 1.5);
          transformed.x += sin(windPhase + position.y * 0.35) * 0.009 * windReach;
          transformed.z += cos(windPhase * 0.8 + position.x * 0.5) * 0.006 * windReach;
        #endif`
      );
    // Both sides of a leaf use the crown's outward normal, so a card seen from
    // behind is lit like its neighbours instead of turning dark.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')
    );
  };
  return leafMat;
}

let woodMat: THREE.MeshStandardMaterial | undefined;
/** Bark, fruit and the dark inside of a crown. */
export function woodMaterial(): THREE.MeshStandardMaterial {
  woodMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 });
  return woodMat;
}

/** Collects coloured triangles into one geometry. */
export class PlantMesh {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];

  vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, color: THREE.Color): void {
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.uvs.push(u, v);
    this.colors.push(color.r, color.g, color.b);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Round limb through `points`, one radius per point. */
export function addLimb(
  wood: PlantMesh,
  points: readonly THREE.Vector3[],
  radii: readonly number[],
  color: (index: number) => THREE.Color,
  sides = 7
): void {
  const rings = points.map((point, i) => {
    const direction = (points[i + 1] ?? point).clone().sub(points[i - 1] ?? point).normalize();
    const across = new THREE.Vector3(0, 0, 1).cross(direction).normalize();
    if (across.lengthSq() < 0.5) across.set(1, 0, 0);
    const other = direction.clone().cross(across);
    return Array.from({ length: sides }, (_, s) => {
      const a = (s / sides) * Math.PI * 2;
      const normal = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
      return { position: point.clone().addScaledVector(normal, radii[i]), normal };
    });
  });
  for (let i = 0; i < rings.length - 1; i++) {
    const tint = color(i);
    for (let s = 0; s < sides; s++) {
      const next = (s + 1) % sides;
      const quad = [rings[i][s], rings[i + 1][next], rings[i + 1][s], rings[i][s], rings[i][next], rings[i + 1][next]];
      for (const { position, normal } of quad) wood.vertex(position, normal, 0, 0, tint);
    }
  }
}

/** Low-poly ball: fruit, or the shaded core that keeps a crown from looking hollow. */
export function addBall(
  wood: PlantMesh,
  center: THREE.Vector3,
  radius: THREE.Vector3,
  color: THREE.Color,
  detail = 0
): void {
  const ball = new THREE.IcosahedronGeometry(1, detail);
  const position = ball.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const normal = point.clone();
    wood.vertex(point.multiply(radius).add(center), normal, 0, 0, color);
  }
  ball.dispose();
}

/** Flat leaf picture; its light comes from the direction away from `heart`. */
export function addLeafCard(
  leaves: PlantMesh,
  kind: LeafKind,
  center: THREE.Vector3,
  right: THREE.Vector3,
  up: THREE.Vector3,
  heart: THREE.Vector3,
  color: THREE.Color
): void {
  const corners = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const;
  for (const [u, v] of corners) {
    const p = center.clone().addScaledVector(right, u * 2 - 1).addScaledVector(up, v * 2 - 1);
    leaves.vertex(p, p.clone().sub(heart).normalize(), ...leafUv(kind, u, v), color);
  }
}

/** Palm frond bending along its length and folded along its midrib. */
export function addFrond(
  leaves: PlantMesh,
  kind: 'fan' | 'feather',
  base: THREE.Vector3,
  frond: { yaw: number; lift: number; droop: number; length: number; width: number; fold: number; segments: number },
  color: THREE.Color
): void {
  const { yaw, lift, droop, length, width, fold, segments } = frond;
  const out = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
  const side = new THREE.Vector3(-out.z, 0, out.x);
  const spine: Array<{ p: THREE.Vector3; up: THREE.Vector3 }> = [];
  const p = base.clone();
  for (let i = 0; i <= segments; i++) {
    const angle = lift - (droop * i) / segments;
    const forward = out.clone().multiplyScalar(Math.cos(angle));
    forward.y = Math.sin(angle);
    const up = side.clone().cross(forward).negate().normalize();
    if (up.y < 0) up.negate();
    spine.push({ p: p.clone(), up });
    p.addScaledVector(forward, length / segments);
  }
  for (let i = 0; i < segments; i++) {
    for (const half of [-1, 1]) {
      const at = (j: number, edge: number): void => {
        const { p: centre, up } = spine[j];
        const point = centre.clone().addScaledVector(side, (half * edge * width) / 2).addScaledVector(up, -edge * width * fold);
        const normal = up.clone().addScaledVector(side, half * 0.35).add(new THREE.Vector3(0, 0.4, 0)).normalize();
        leaves.vertex(point, normal, ...leafUv(kind, 0.5 + half * edge * 0.5, j / segments), color);
      };
      at(i, 0); at(i, 1); at(i + 1, 1);
      at(i, 0); at(i + 1, 1); at(i + 1, 0);
    }
  }
}
