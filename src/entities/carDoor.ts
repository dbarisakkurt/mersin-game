/** A front door that opens: cut out of the bodywork as it is at that moment, dents and all. */
import * as THREE from 'three';
import { CAR_SHAPES } from '../world/items/carShapes';
import type { DrivenVehicle } from './drivenVehicle';

/** Radians when wide open. */
const WIDE = 1.1;
const inside = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

/** Where the front door is, in the axes of the car; null for buses, lorries and the like, which have no door to open. */
export function doorOf({ data }: DrivenVehicle): { front: number; back: number; halfWidth: number; low: number; high: number } | null {
  if (data.vehicle) return null;
  const { doors: [front, back], halfWidth, sill, cabin } = CAR_SHAPES[data.body ?? 'sedan'];
  return { front, back, halfWidth, low: sill + 0.06, high: Math.max(...cabin.map(([, y]) => y)) - 0.08 };
}

/** One corner of a triangle: position, normal and, where there are any, colours. */
type Corner = number[];
/** Keeps the part of a polygon where `axis` is on the right side of `limit`. */
function clip(polygon: readonly Corner[], axis: number, limit: number, sign: 1 | -1): Corner[] {
  const kept: Corner[] = [];
  polygon.forEach((corner, i) => {
    const next = polygon[(i + 1) % polygon.length];
    const [a, b] = [(corner[axis] - limit) * sign, (next[axis] - limit) * sign];
    if (a >= 0) kept.push(corner);
    if (a >= 0 !== b >= 0) kept.push(corner.map((value, k) => value + ((next[k] - value) * a) / (a - b)));
  });
  return kept;
}

/** The part of a surface between the planes, moved by `-hinge`. */
export function cutOut(source: THREE.BufferGeometry, planes: ReadonlyArray<readonly [axis: number, limit: number, sign: 1 | -1]>, hinge: THREE.Vector3): THREE.BufferGeometry | null {
  const flat = source.index ? source.toNonIndexed() : source;
  const attributes = (['position', 'normal', 'color'] as const).flatMap((name) => {
    const attribute = flat.getAttribute(name) as THREE.BufferAttribute | undefined;
    return attribute ? [{ name, attribute }] : [];
  });
  const values = attributes.map((): number[] => []);
  const { count } = flat.getAttribute('position');
  for (let i = 0; i + 2 < count; i += 3) {
    let polygon: Corner[] = [i, i + 1, i + 2].map((at) => attributes.flatMap(({ attribute }) => [attribute.getX(at), attribute.getY(at), attribute.getZ(at)]));
    for (const [axis, limit, sign] of planes) {
      polygon = clip(polygon, axis, limit, sign);
      if (polygon.length < 3) break;
    }
    for (let k = 2; k < polygon.length; k++) {
      for (const corner of [polygon[0], polygon[k - 1], polygon[k]]) attributes.forEach((_, a) => values[a].push(...corner.slice(a * 3, a * 3 + 3)));
    }
  }
  if (flat !== source) flat.dispose();
  if (values[0].length === 0) return null;
  const made = new THREE.BufferGeometry();
  attributes.forEach(({ name }, a) => made.setAttribute(name, new THREE.Float32BufferAttribute(values[a], 3)));
  return made.translate(-hinge.x, -hinge.y, -hinge.z);
}

export class CarDoor {
  private readonly door = new THREE.Group();
  private readonly opening = new THREE.Group();

  /** `side` 1 is the left-hand side. */
  private constructor(parent: THREE.Object3D, private readonly side: 1 | -1, hinge: THREE.Vector3, pieces: ReadonlyArray<readonly [THREE.BufferGeometry, THREE.Material]>) {
    this.door.position.copy(hinge);
    // In front of the closed door, which is still part of the bodywork
    this.opening.position.copy(hinge).setX(hinge.x + side * 0.008);
    for (const [geometry, material] of pieces) {
      const panel = new THREE.Mesh(geometry, material);
      panel.castShadow = true;
      this.door.add(panel);
      this.opening.add(new THREE.Mesh(geometry, inside));
    }
    parent.add(this.door, this.opening);
    this.open(0);
  }

  public static cut(vehicle: DrivenVehicle, side: 1 | -1): CarDoor | null {
    const place = doorOf(vehicle);
    if (!place) return null;
    const { front, back, halfWidth, low, high } = place;
    const hinge = new THREE.Vector3(side * halfWidth * 0.97, 0, front);
    const planes = [[2, front, -1], [2, back, 1], [1, low, 1], [1, high, -1], [0, side * halfWidth * 0.6, side]] as const;
    const pieces = vehicle.bodyPivot.children.flatMap((part) => {
      if (!(part instanceof THREE.Mesh)) return [];
      // Number plates and the like are turned, and nowhere near a door
      const { geometry, material, matrix } = part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      part.updateMatrix();
      if (!matrix.equals(new THREE.Matrix4())) return [];
      const cut = cutOut(geometry, planes, hinge);
      return cut ? [[cut, material] as const] : [];
    });
    return pieces.length > 0 ? new CarDoor(vehicle.bodyPivot, side, hinge, pieces) : null;
  }

  /** From 0, closed, to 1. */
  public open(share: number): void {
    this.door.rotation.y = -this.side * WIDE * share;
    this.door.visible = this.opening.visible = share > 0.01;
  }

  public remove(): void {
    for (const part of this.door.children) if (part instanceof THREE.Mesh) (part.geometry as THREE.BufferGeometry).dispose();
    this.door.removeFromParent();
    this.opening.removeFromParent();
  }
}
