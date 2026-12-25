import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';

export interface LandmarkBuildContext {
  colliders: BoxCollider[];
  buildings: BuildingFootprint[];
  registerFountain?: (waterMesh: THREE.Mesh) => void;
}

export function addBoxCollider(
  ctx: LandmarkBuildContext,
  cx: number,
  cz: number,
  w: number,
  d: number,
  label: string,
  mapColor?: string
): void {
  ctx.colliders.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    label,
  });
  if (mapColor) {
    ctx.buildings.push({ x: cx, z: cz, width: w, depth: d, color: mapColor, label });
  }
}
