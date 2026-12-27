/** Any vehicle of the city in a form the player can drive. The front is +Z. */
import * as THREE from 'three';
import type { Handling } from '../systems/driving';
import { BUS_DRIVER } from '../world/items/busCabin';
import { buildCarMesh } from './carMesh';
import { buildServiceBody } from './trafficVehicles';
import { handlingOf, massOf, type VehicleData } from './vehicleSpecs';

export interface DrivenVehicle {
  data: VehicleData;
  root: THREE.Object3D;
  /** Everything that leans when the car brakes or turns, and that gets dented. */
  bodyPivot: THREE.Object3D;
  wheels: THREE.Object3D[];
  frontWheels: THREE.Object3D[];
  wheelRadius: number;
  brakeMat: THREE.MeshStandardMaterial;
  /** Service vehicles share theirs with the others of their kind. */
  headLightMat?: THREE.MeshStandardMaterial;
  halfLength: number;
  halfWidth: number;
  mass: number;
  handling: Handling;
}

export function buildDrivenVehicle(data: VehicleData): DrivenVehicle {
  const handling = handlingOf(data);
  if (data.vehicle) {
    const { root: made, brakeMat: shared, halfLength, halfWidth } = buildServiceBody(data, data.vehicle);
    const root = new THREE.Group();
    root.add(made);
    // Nobody is at the wheel of a parked bus until the player gets in
    const driver = made.getObjectByName(BUS_DRIVER);
    if (driver && data.isEmpty) driver.visible = false;
    // Its own tail lights, or those of every parked one would light up too
    const brakeMat = shared.clone();
    made.traverse((part) => {
      if (part instanceof THREE.Mesh && part.material === shared) part.material = brakeMat;
    });
    return { data, root, bodyPivot: made, wheels: [], frontWheels: [], wheelRadius: 0.45, brakeMat, halfLength, halfWidth, mass: massOf(halfLength), handling };
  }
  const plain = data.body === 'taxi' || data.body === 'van';
  const { root, bodyPivot, wheelMeshes, frontWheelPivots, wheelRadius, brakeMat, headLightMat } = buildCarMesh({
    body: data.body ?? 'sedan',
    paintColor: new THREE.Color(data.paint ?? '#ecebe7').getHex(),
    plateText: data.plate,
    metallic: plain ? 0.25 : 0.72,
    roughness: 0.18,
  });
  const [halfLength, halfWidth] = [2.28, 1.02];
  return { data, root, bodyPivot, wheels: wheelMeshes, frontWheels: frontWheelPivots, wheelRadius, brakeMat, headLightMat, halfLength, halfWidth, mass: massOf(halfLength), handling };
}
