import * as THREE from 'three';
import { createAsphaltMaterial, createCurbTexture, createGrassTexture, createSidewalkTexture, createWindowTexture } from '../textures';
import { litWindows } from '../night';
import { varied } from './groundVariety';

/** Materials shared by the streets, parks and buildings; textures repeat once per UV unit. */
export function createCityMaterials() {
  const paint = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  return {
    asphalt: varied(createAsphaltMaterial(1, 1), 'asphalt'),
    sidewalk: new THREE.MeshStandardMaterial({ map: createSidewalkTexture(1, 1), roughness: 0.86 }),
    curb: new THREE.MeshStandardMaterial({ map: createCurbTexture(1, 1), roughness: 0.78 }),
    grass: varied(new THREE.MeshStandardMaterial({ map: createGrassTexture(1, 1), roughness: 0.94 }), 'grass'),
    land: varied(new THREE.MeshStandardMaterial({ map: createGrassTexture(1, 1), color: new THREE.Color(1.75, 1.4, 1.05), roughness: 0.98 }), 'grass'),
    white: paint(0xf4f1e8),
    yellow: paint(0xf0c248),
    /** The same on a road, worn off by tyres. */
    roadWhite: varied(paint(0xf4f1e8), 'paint'),
    roadYellow: varied(paint(0xf0c248), 'paint'),
    bikePath: new THREE.MeshStandardMaterial({ color: 0x1f6fb4, roughness: 0.82 }),
    runningTrack: new THREE.MeshStandardMaterial({ color: 0xa63d32, roughness: 0.92 }),
    sand: new THREE.MeshStandardMaterial({ color: 0xe2cfa0, roughness: 1 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.88 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x262a2f, roughness: 0.48, metalness: 0.65 }),
    rail: new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.42 }),
    window: new THREE.MeshStandardMaterial({ map: createWindowTexture(), roughness: 0.22, metalness: 0.35 }),
    shopGlass: litWindows(new THREE.MeshStandardMaterial({ color: 0x233847, roughness: 0.14, metalness: 0.5 }), 0.7),
    clearGlass: new THREE.MeshStandardMaterial({ color: 0xcfe4ea, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.14, depthWrite: false }),
    warmGlow: new THREE.MeshStandardMaterial({ color: 0xffe6b3, emissive: 0xffc66d, emissiveIntensity: 0.62, roughness: 0.4 }),
    solarTank: new THREE.MeshStandardMaterial({ color: 0xdce1e6, roughness: 0.25, metalness: 0.72 }),
    solarPanel: new THREE.MeshStandardMaterial({ color: 0x1e334a, roughness: 0.2, metalness: 0.55 }),
  };
}
export type CityMaterials = ReturnType<typeof createCityMaterials>;
