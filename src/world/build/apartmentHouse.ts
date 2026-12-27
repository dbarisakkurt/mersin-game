/** One apartment house on a plot of its own; those that line the streets are in `blocks.ts`. */
import * as THREE from 'three';
import { buildings as buildingData } from '../../data/city';
import type { SiteData } from '../../data/city/types';
import { BLOCK_VARIANTS } from '../cityBlocks';
import { addBoxCollider, collapseVertexColored, partBox } from '../items/common';
import { buildHouse } from './blocks';
import type { CityContext } from './place';

/** Faces +Z, with steps and a canopy at the door. */
export function buildApartmentHouse({ scene, colliders, buildings }: CityContext, width: number, depth: number, { house = 1, floors = 6 }: SiteData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'apartment-house';
  const plaster = new THREE.MeshStandardMaterial({ color: 0xd9d3c6, roughness: 0.85 });
  partBox(group, 4.2, 0.18, 1.2, plaster, 0, 0.09, depth / 2 + 0.6);
  partBox(group, 4.6, 0.18, 1.9, plaster, 0, 3.3, depth / 2 + 0.95);
  collapseVertexColored(group, 0.86, 0.02);
  group.add(buildHouse(house, { width, depth, floors }));
  scene.add(group);
  addBoxCollider(colliders, 0, 0, width, depth, 'apartman');
  buildings.push({ x: 0, z: 0, width, depth, color: buildingData.apartmentPalettes[BLOCK_VARIANTS[house].palette].wall });
  return group;
}
