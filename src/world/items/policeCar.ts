import * as THREE from 'three';
import { addPlates } from '../../entities/carMesh';
import type { BoxCollider } from '../../types';
import { createSignTexture } from '../textures';
import { carParts } from './carParts';
import { CAR_SHAPES } from './carShapes';
import { partBox } from './common';
import { emergencyBlue, emergencyRed } from './emergencyLights';
import { buildStreetCar } from './streetCar';
import { addVehicleCollider } from './vehicleKit';

const white = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.28, metalness: 0.2 });
const navy = new THREE.MeshStandardMaterial({ color: 0x1b3f8f, roughness: 0.36, metalness: 0.2 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1d2226, roughness: 0.5, metalness: 0.3 });
let doorSign: THREE.MeshStandardMaterial | undefined;

/** White saloon with a blue band, POLİS on the doors and a light bar. The bonnet points along +X. */
export function buildPoliceCar(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'police-car';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const car = buildStreetCar('sedan', white, true);
  for (const part of car.children) part.userData.instanced = true;
  car.rotation.y = Math.PI / 2;
  group.add(car);
  addPlates(car, 'sedan', '33 A 0155');

  const { halfWidth } = CAR_SHAPES.sedan;
  const { roof } = carParts('sedan');
  doorSign ??= new THREE.MeshStandardMaterial({ map: createSignTexture('POLİS', '155', '#1b3f8f', '#ffffff', '#ffffff'), roughness: 0.4 });
  for (const side of [-1, 1]) {
    partBox(car, 0.012, 0.16, 1.9, navy, side * (halfWidth + 0.004), 0.62, 0.02, false);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.32), doorSign);
    sign.position.set(side * (halfWidth + 0.014), 0.64, 0);
    sign.rotation.y = (side * Math.PI) / 2;
    car.add(sign);
    partBox(car, 0.5, 0.11, 0.22, side > 0 ? emergencyBlue : emergencyRed, side * 0.3, roof + 0.1, -0.3, false);
  }
  partBox(car, 1.14, 0.05, 0.26, dark, 0, roof + 0.035, -0.3, false);
  scene.add(group);
  addVehicleCollider(colliders, x, z, 4.6, 2.05, rotY, 'police car', { plate: '33 A 0155', vehicle: 'policeCar' });
  return group;
}
