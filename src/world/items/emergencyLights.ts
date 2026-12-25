import * as THREE from 'three';
import { markAnimated } from './common';

const LIT = 2.6;
const DIM = 0.15;

/** One red and one blue lamp material, shared by every emergency vehicle. */
export const emergencyRed = markAnimated(
  new THREE.MeshStandardMaterial({ color: 0xff3434, emissive: 0xf22424, emissiveIntensity: LIT, roughness: 0.32 })
);
export const emergencyBlue = markAnimated(
  new THREE.MeshStandardMaterial({ color: 0x2770ff, emissive: 0x1b5cff, emissiveIntensity: DIM, roughness: 0.32 })
);

/** Alternate red and blue, just under two full cycles per second. */
export function updateEmergencyLights(time: number): void {
  const redOn = (time * 1.8) % 1 < 0.5;
  emergencyRed.emissiveIntensity = redOn ? LIT : DIM;
  emergencyBlue.emissiveIntensity = redOn ? DIM : LIT;
}
