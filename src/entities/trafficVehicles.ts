/** The bodies of the moving vehicles; all of them drive towards +Z. */
import * as THREE from 'three';
import type { TrafficCarData } from '../data/city/types';
import { buildAmbulance } from '../world/items/ambulance';
import { buildBus } from '../world/items/bus';
import { buildFireCar } from '../world/items/fireCar';
import { collapseByMaterial, partBox } from '../world/items/common';
import { buildGarbageTruck } from '../world/items/garbageTruck';
import { buildMinivan } from '../world/items/minivan';
import { buildPoliceCar } from '../world/items/policeCar';
import { TAIL_LIGHT } from '../world/items/vehicleKit';
import { buildCarMesh } from './carMesh';
import type { ServiceVehicle, VehicleData } from './vehicleSpecs';

export interface VehicleBody {
  root: THREE.Object3D;
  /** Plain stand-in for when it is far away. */
  far: THREE.Group;
  /** Wheels that spin; empty for merged bodies. */
  wheels: THREE.Object3D[];
  brakeMat: THREE.MeshStandardMaterial;
  indicators: { left: THREE.Mesh; right: THREE.Mesh };
  halfLength: number;
  halfWidth: number;
}
type Shape = Omit<VehicleBody, 'far' | 'indicators'> & {
  /** Corner lamps on the left-hand side; by default at the corners of a box. */
  lamps?: ReadonlyArray<readonly [number, number, number]>;
};

const glassMat = new THREE.MeshStandardMaterial({ color: 0x1d2830, roughness: 0.25, metalness: 0.4 });
const indicatorMat = new THREE.MeshStandardMaterial({ color: 0xffa51e, emissive: 0xff8c00, emissiveIntensity: 2.6, roughness: 0.4 });

function buildFarBody({ halfLength, halfWidth }: Shape, paint: string): THREE.Group {
  const far = new THREE.Group();
  const tall = halfLength > 2.5;
  const material = new THREE.MeshStandardMaterial({ color: paint, roughness: 0.4, metalness: 0.3 });
  partBox(far, halfWidth * 1.8, tall ? 1.1 : 0.62, halfLength * 2, material, 0, tall ? 0.95 : 0.6, 0);
  partBox(far, halfWidth * 1.6, tall ? 1.1 : 0.55, halfLength * (tall ? 1.9 : 1.05), glassMat, 0, tall ? 2 : 1.12, -0.1);
  if (tall) partBox(far, halfWidth * 1.7, 0.2, halfLength * 1.95, material, 0, halfLength > 4 ? 2.9 : 2.4, 0);
  far.visible = false;
  return far;
}

/** Amber lamps at the front and back corners of one side; the right-hand side is -X. */
function buildIndicator({ root, halfLength, halfWidth, lamps: spots }: Shape, side: 1 | -1): THREE.Mesh {
  const group = new THREE.Group();
  if (spots) for (const [x, y, z] of spots) partBox(group, 0.12, 0.05, 0.1, indicatorMat, side * x, y, z, false);
  else for (const end of [-1, 1]) partBox(group, 0.2, 0.13, 0.16, indicatorMat, side * (halfWidth - 0.12), 1, end * (halfLength - 0.04), false);
  collapseByMaterial(group);
  const lamps = group.children[0] as THREE.Mesh;
  lamps.name = 'indicator';
  lamps.visible = false;
  root.add(lamps);
  return lamps;
}

function buildCar(data: TrafficCarData): Shape {
  const parts = buildCarMesh({
    body: data.body ?? 'sedan',
    paintColor: new THREE.Color(data.paint).getHex(),
    plateText: data.plate,
    // Taxis and work vans are plain, not metallic
    metallic: data.body === 'taxi' || data.body === 'van' ? 0.25 : undefined,
  });
  parts.headLightMat.emissiveIntensity = 1.6;
  return { root: parts.root, wheels: parts.wheelMeshes, brakeMat: parts.brakeMat, halfLength: 2.25, halfWidth: 1, lamps: parts.indicators };
}

const SERVICE: Record<ServiceVehicle, { name: string; halfLength: number; halfWidth: number; paint: string; build: (root: THREE.Scene, data: VehicleData) => THREE.Group }> = {
  bus: {
    name: 'traffic-bus', halfLength: 5.8, halfWidth: 1.35, paint: '#e9ecec',
    build: (root, { route, destination, plate, isEmpty }) => buildBus(root, 0, 0, -Math.PI / 2, undefined, route, destination, plate, isEmpty ? 'driver' : 'full'),
  },
  minivan: {
    name: 'traffic-minivan', halfLength: 2.6, halfWidth: 1, paint: '#e9ecec',
    build: (root, { plate }) => buildMinivan(root, 0, 0, -Math.PI / 2, undefined, plate),
  },
  ambulance: { name: 'traffic-ambulance', halfLength: 3.05, halfWidth: 1.1, paint: '#f2f0e9', build: (root) => buildAmbulance(root, 0, 0, -Math.PI / 2) },
  garbageTruck: { name: 'traffic-garbage-truck', halfLength: 4.85, halfWidth: 1.25, paint: '#1f6c3a', build: (root) => buildGarbageTruck(root, 0, 0, -Math.PI / 2) },
  policeCar: { name: 'police-car', halfLength: 2.28, halfWidth: 1.02, paint: '#f2f2ee', build: (root) => buildPoliceCar(root, 0, 0, -Math.PI / 2) },
  fireTruck: { name: 'fire-truck', halfLength: 4.55, halfWidth: 1.3, paint: '#c62f28', build: (root) => buildFireCar(root, 0, 0, -Math.PI / 2) },
};

/** From the static builders, turned so that the front is +Z like the cars. */
export function buildServiceBody(data: VehicleData, vehicle: ServiceVehicle): Shape {
  const { name, halfLength, halfWidth, build } = SERVICE[vehicle];
  // The builders add themselves to a scene; only what they made is kept
  const root = new THREE.Group();
  root.name = name;
  const made = build(new THREE.Scene(), data);
  root.add(made);
  let brakeMat: THREE.MeshStandardMaterial | undefined;
  made.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const { material } = object;
    if (material instanceof THREE.MeshStandardMaterial && material.name === TAIL_LIGHT) brakeMat = material;
  });
  if (!brakeMat) throw new Error(`Traffic vehicle ${data.plate} has no tail lights.`);
  return { root, wheels: [], brakeMat, halfLength, halfWidth };
}

export function buildVehicleBody(data: TrafficCarData): VehicleBody {
  const shape = data.vehicle ? buildServiceBody(data, data.vehicle) : buildCar(data);
  const paint = data.paint ?? (data.vehicle ? SERVICE[data.vehicle].paint : '#e9ecec');
  return { ...shape, far: buildFarBody(shape, paint), indicators: { left: buildIndicator(shape, 1), right: buildIndicator(shape, -1) } };
}
