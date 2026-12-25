/** Rubber left on the asphalt by sliding tyres: one mesh whose oldest pieces are used again. */
import * as THREE from 'three';

const PIECES = 700;
const WIDTH = 0.2;
/** Metres; shorter steps wait for the next frame, longer ones are a jump and not a skid. */
const SHORTEST = 0.12;
const LONGEST = 3;

export class SkidMarks {
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly last = new Map<number, { x: number; y: number; z: number }>();
  private next = 0;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PIECES * 12), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(PIECES * 16), 4).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(Array.from({ length: PIECES }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)).flat());
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    }));
    this.mesh.name = 'skid-marks';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** For tests: pieces laid so far. */
  public laid = 0;

  /** Wheel number `wheel` slides at this point; `strength` 0 lifts it off. */
  draw(wheel: number, x: number, y: number, z: number, strength: number): void {
    const from = this.last.get(wheel);
    if (strength <= 0) {
      this.last.delete(wheel);
      return;
    }
    const length = from ? Math.hypot(x - from.x, z - from.z) : 0;
    if (from && length < SHORTEST) return;
    this.last.set(wheel, { x, y, z });
    if (!from || length > LONGEST) return;
    const [sideX, sideZ] = [((z - from.z) / length) * (WIDTH / 2), (-(x - from.x) / length) * (WIDTH / 2)];
    const { position, color } = this.mesh.geometry.attributes;
    const first = this.next * 4;
    [[from, 1], [from, -1], [{ x, y, z }, 1], [{ x, y, z }, -1]].forEach(([at, side], i) => {
      const spot = at as { x: number; y: number; z: number };
      position.setXYZ(first + i, spot.x + sideX * (side as number), spot.y + 0.02, spot.z + sideZ * (side as number));
      color.setXYZW(first + i, 0.03, 0.03, 0.035, 0.5 * strength);
    });
    position.needsUpdate = true;
    color.needsUpdate = true;
    this.next = (this.next + 1) % PIECES;
    this.laid++;
    this.mesh.visible = true;
  }

  clear(): void {
    this.last.clear();
    (this.mesh.geometry.attributes.position.array as Float32Array).fill(0);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.visible = false;
  }
}
