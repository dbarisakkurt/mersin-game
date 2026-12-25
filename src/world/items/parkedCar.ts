import * as THREE from 'three';
import { addPlates, addTaxiSign } from '../../entities/carMesh';
import type { BoxCollider } from '../../types';
import { carParts } from './carParts';
import type { StreetCarBody } from './carShapes';
import { buildStreetCar } from './streetCar';
import { addVehicleCollider } from './vehicleKit';

export interface ParkedCarOptions {
  body?: StreetCarBody;
  paint?: THREE.ColorRepresentation;
  plate?: string;
}

const paints = new Map<string, THREE.MeshStandardMaterial>();
function paintMaterial(color: THREE.ColorRepresentation): THREE.MeshStandardMaterial {
  const key = new THREE.Color(color).getHexString();
  const material = paints.get(key) ?? new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.35 });
  paints.set(key, material);
  return material;
}

/** Car of a street model with its own number plate, standing still. The bonnet points along +X. */
export function buildParkedCar(
  scene: THREE.Object3D,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  { body = 'sedan', paint = '#567a8e', plate = '33 MRS 33' }: ParkedCarOptions = {}
): THREE.Group {
  const taxi = body === 'taxi';
  const group = new THREE.Group();
  group.name = taxi ? 'parked-taxi' : 'parked-car';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const car = buildStreetCar(body, paintMaterial(paint), true);
  // Cars of one model share their geometry, so they are drawn together
  for (const part of car.children) part.userData.instanced = true;
  addPlates(car, body, plate);
  if (taxi) addTaxiSign(car, carParts(body).roof);
  car.rotation.y = Math.PI / 2;
  group.add(car);
  scene.add(group);
  addVehicleCollider(colliders, x, z, 4.6, 2.05, rotY, taxi ? 'parked taxi' : 'parked car', { body, paint: `#${new THREE.Color(paint).getHexString()}`, plate });
  return group;
}

export function buildTaxi(
  scene: THREE.Object3D,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  plate = '33 T 0733'
): THREE.Group {
  return buildParkedCar(scene, x, z, rotY, colliders, { body: 'taxi', paint: '#e6b81e', plate });
}
