import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { addRotatedCollider, collapseByMaterial, createTextTexture, partBox, partPanel } from './common';

const WHEEL_RADIUS = 0.36;
const RACK_SPACING = 3.3;
const BIKE_COLORS = [0x287a9a, 0xc6533f, 0xe0b744, 0x3d7d55];

const rackMat = new THREE.MeshStandardMaterial({ color: 0x343b3e, roughness: 0.42, metalness: 0.78 });
const tyreMat = new THREE.MeshStandardMaterial({ color: 0x25292b, roughness: 0.72 });

export interface Bicycle {
  /** Points along +X, wheels on the ground at y = 0. */
  group: THREE.Group;
  /** Rear and front wheel; turn them around Z. */
  wheels: THREE.Group[];
}

function addBeam(
  parent: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
  material: THREE.Material,
  radius = 0.035
): void {
  const delta = to.clone().sub(from);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), material);
  beam.position.copy(from).add(to).multiplyScalar(0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  beam.castShadow = true;
  parent.add(beam);
}

export function buildBicycle(color: number): Bicycle {
  const group = new THREE.Group();
  const frame = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.28 });
  const rear = new THREE.Vector3(-0.54, 0.38, 0);
  const front = new THREE.Vector3(0.54, 0.38, 0);
  const crank = new THREE.Vector3(0, 0.4, 0);
  const seat = new THREE.Vector3(-0.23, 0.83, 0);
  const steering = new THREE.Vector3(0.29, 0.79, 0);
  const stem = new THREE.Vector3(0.27, 1.0, 0);
  for (const [from, to] of [
    [rear, crank],
    [crank, seat],
    [seat, rear],
    [seat, steering],
    [steering, crank],
    [steering, front],
    [steering, stem],
  ] as const) {
    addBeam(frame, from, to, frameMat);
  }
  addBeam(frame, seat, new THREE.Vector3(-0.28, 0.98, 0), tyreMat, 0.025);
  addBeam(frame, new THREE.Vector3(0.29, 1.0, -0.26), new THREE.Vector3(0.29, 1.0, 0.26), tyreMat, 0.022);
  partBox(frame, 0.28, 0.06, 0.14, tyreMat, -0.28, 1.0, 0);
  collapseByMaterial(frame);
  group.add(frame);

  const wheels = [rear, front].map((hub) => {
    const wheel = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS, 0.03, 6, 20), tyreMat);
    tyre.castShadow = true;
    wheel.add(tyre);
    for (let i = 0; i < 3; i++) {
      partBox(wheel, WHEEL_RADIUS * 2, 0.012, 0.012, rackMat, 0, 0, 0, false).rotation.z = (i / 3) * Math.PI;
    }
    collapseByMaterial(wheel);
    wheel.position.copy(hub);
    group.add(wheel);
    return wheel;
  });
  return { group, wheels };
}

export interface BikeRackOptions {
  y?: number;
  racks?: number;
  bikes?: number;
  /** Prefix for object names, e.g. `corniche-`. */
  namePrefix?: string;
  padMaterial?: THREE.Material;
  width?: number;
  depth?: number;
}

/** Bicycle parking bay: pad, hoops, a few parked bikes and a "BİSİKLET PARKI" sign. */
export function buildBikeRack(
  scene: THREE.Object3D,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  options: BikeRackOptions = {}
): THREE.Group {
  const { y = 0.14, racks = 4, bikes = 3, namePrefix = '' } = options;
  const width = options.width ?? racks * RACK_SPACING + 2.8;
  const depth = options.depth ?? 8;
  const group = new THREE.Group();
  group.name = `${namePrefix}bike-parking`;
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const padMat = options.padMaterial ?? new THREE.MeshStandardMaterial({ color: 0xb9b4a8, roughness: 0.9 });
  const pad = partBox(group, width, 0.12, depth, padMat, 0, -0.06, 0, false);
  pad.name = `${namePrefix}bike-parking-pad`;

  const firstX = (-(racks - 1) * RACK_SPACING) / 2;
  for (let i = 0; i < racks; i++) {
    const rackX = firstX + i * RACK_SPACING;
    const curve = new THREE.CatmullRomCurve3(
      ([[0.02, -0.52], [0.8, -0.52], [1.02, -0.32], [1.02, 0.32], [0.8, 0.52], [0.02, 0.52]] as const).map(
        ([py, pz]) => new THREE.Vector3(rackX, py, pz)
      )
    );
    const rack = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.035, 6, false), rackMat);
    rack.name = `${namePrefix}bike-rack-${i + 1}`;
    rack.castShadow = true;
    rack.receiveShadow = true;
    group.add(rack);
    if (i < bikes) {
      const { group: bike } = buildBicycle(BIKE_COLORS[i % BIKE_COLORS.length]);
      bike.name = `${namePrefix}parked-bicycle-${i + 1}`;
      bike.position.set(rackX + 0.32, 0, i % 2 === 0 ? -0.1 : 0.1);
      bike.rotation.y = i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(bike);
    }
  }

  const postMat = new THREE.MeshStandardMaterial({ color: 0x44484a, roughness: 0.65, metalness: 0.6 });
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x1d5262, roughness: 0.72 });
  const signX = -width / 2 + 2.45;
  const signZ = -depth / 2 + 1.3;
  for (const side of [-1, 1]) partBox(group, 0.08, 1.5, 0.08, postMat, signX + side * 0.85, 0.75, signZ);
  partBox(group, 2.1, 0.72, 0.1, boardMat, signX, 1.42, signZ).name = `${namePrefix}bike-parking-sign`;
  const signTexture = createTextTexture([{ text: 'BİSİKLET PARKI', size: 52 }], '#1d5262');
  partPanel(group, 2.0, 0.68, new THREE.MeshStandardMaterial({ map: signTexture, roughness: 0.72 }), signX, 1.42, signZ + 0.06);

  scene.add(group);
  addRotatedCollider(colliders, x, z, (racks - 1) * RACK_SPACING + 1, 1.9, rotY, 'bike rack');
  return group;
}
