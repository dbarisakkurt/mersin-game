import * as THREE from 'three';
import type { VehicleData } from '../../entities/vehicleSpecs';
import type { BoxCollider } from '../../types';
import { addRotatedCollider, partBox, partCylinder } from './common';

export interface WheelMaterials {
  tire: THREE.Material;
  rim: THREE.Material;
  hub: THREE.Material;
}

export function createWheelMaterials(): WheelMaterials {
  return {
    tire: new THREE.MeshStandardMaterial({ color: 0x1b1e20, roughness: 0.9 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xa6adb1, roughness: 0.32, metalness: 0.78 }),
    hub: new THREE.MeshStandardMaterial({ color: 0x3d4448, roughness: 0.42, metalness: 0.62 }),
  };
}

export function addWheel(
  group: THREE.Object3D,
  x: number,
  z: number,
  radius: number,
  width: number,
  mats: WheelMaterials,
  y?: number
): void {
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), mats.tire);
  tire.rotation.x = Math.PI / 2;
  tire.position.set(x, y ?? radius, z);
  tire.castShadow = true;
  tire.receiveShadow = true;
  group.add(tire);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.025, 12), mats.rim);
  rim.rotation.x = Math.PI / 2;
  rim.position.copy(tire.position);
  group.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.045, 8), mats.hub);
  hub.rotation.x = Math.PI / 2;
  hub.position.copy(tire.position);
  group.add(hub);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.3, radius * 0.08, width + 0.05), mats.hub);
    bolt.position.set(tire.position.x + Math.cos(a) * radius * 0.34, tire.position.y + Math.sin(a) * radius * 0.34, tire.position.z);
    bolt.rotation.z = a;
    group.add(bolt);
  }
}

export function addAxles(
  group: THREE.Object3D,
  wheelbase: number,
  track: number,
  radius: number,
  width: number,
  mats: WheelMaterials
): void {
  for (const x of [-wheelbase / 2, wheelbase / 2]) {
    for (const side of [-1, 1]) {
      addWheel(group, x, side * track, radius, width, mats);
    }
  }
}

/** Name of every vehicle's tail light material, so traffic can brighten it. */
export const TAIL_LIGHT = 'tail-light';

/** Tail lights at the rear: `halfLength` is positive and measured backwards from the centre. */
export function addTailLights(
  group: THREE.Object3D,
  halfLength: number,
  halfWidth: number,
  y: number,
  tailMat: THREE.Material,
  width = 0.26,
  height = 0.16
): void {
  tailMat.name = TAIL_LIGHT;
  for (const side of [-1, 1]) {
    partBox(group, 0.06, height, width, tailMat, -halfLength - 0.01, y, side * halfWidth, false);
  }
}

export function addHeadLights(
  group: THREE.Object3D,
  halfLength: number,
  halfWidth: number,
  y: number,
  headMat: THREE.Material,
  width = 0.3,
  height = 0.16
): void {
  for (const side of [-1, 1]) {
    const lamp = partBox(group, 0.06, height, width, headMat, halfLength + 0.01, y, side * halfWidth, false);
    lamp.castShadow = false;
  }
}

export function addBumper(
  group: THREE.Object3D,
  x: number,
  z: number,
  width: number,
  mat: THREE.Material
): void {
  partBox(group, 0.18, 0.22, width, mat, x, 0.55, z);
}

export function addLicensePlate(
  group: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY: number,
  text: string,
  background = '#f2efe4',
  color = '#1a1d20'
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create license plate.');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 256, 72);
  ctx.strokeStyle = '#1d3b7a';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 250, 66);
  ctx.fillStyle = '#1d3b7a';
  ctx.fillRect(0, 0, 34, 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TR', 17, 37);
  ctx.fillStyle = color;
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(text, 146, 39, 200);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.14), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  plate.position.set(x, y, z);
  plate.rotation.y = rotY;
  group.add(plate);
}

export function addVehicleCollider(
  colliders: BoxCollider[] | undefined,
  x: number,
  z: number,
  length: number,
  width: number,
  rotY: number,
  label: string,
  /** What somebody who takes it will drive; the bonnet points along +X. */
  data?: VehicleData
): void {
  addRotatedCollider(colliders, x, z, length, width, rotY, label);
  if (colliders && data) colliders[colliders.length - 1].parked = { data, turn: rotY + Math.PI / 2 };
}

export function createGlassMaterial(color = 0x203b4a): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.1,
    metalness: 0.55,
    transparent: true,
    opacity: 0.82,
  });
}

export function createTyreMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x1c1f21, roughness: 0.92 });
}

export function partCylinderX(
  parent: THREE.Object3D,
  radius: number,
  length: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  segments = 10
): THREE.Mesh {
  const mesh = partCylinder(parent, radius, radius, length, mat, x, y, z, segments);
  mesh.rotation.z = Math.PI / 2;
  return mesh;
}
