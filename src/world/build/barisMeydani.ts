import * as THREE from 'three';
import { twoSidedSign } from '../items/common';
import { landmarks } from '../../data/city';
import { createMonumentSignTexture, createSidewalkTexture } from '../textures';
import type { CityMaterials } from './materials';
import type { CityContext } from './place';

/** Barış Meydanı: a paved square with a dove on a plinth, facing the sea. */
export function buildBarisMeydani({ scene, colliders }: CityContext, materials: CityMaterials): void {
  const { width, depth } = landmarks.barisMeydani;
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.22, depth),
    new THREE.MeshStandardMaterial({ map: createSidewalkTexture(10, 5), roughness: 0.85 })
  );
  plaza.position.set(0, 0.17, 0);
  plaza.receiveShadow = true;
  scene.add(plaza);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(7.4, 8.4, 40),
    new THREE.MeshStandardMaterial({ color: 0xb84226, roughness: 0.8, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.3, 0);
  scene.add(ring);
  // Name sign totem, readable from the promenade and the sahil road
  const signTex = createMonumentSignTexture(
    'BARIŞ MEYDANI',
    'KÜLTÜR PARK',
    '#274b63',
    '#ffffff',
    '#e8a2c0'
  );
  const signMat = twoSidedSign(signTex, 0.4);
  const totem = new THREE.Mesh(new THREE.BoxGeometry(13, 2.6, 0.5), materials.concrete);
  totem.position.set(0, 2.2, 7.5);
  totem.castShadow = true;
  scene.add(totem);
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 2.3), signMat);
    face.position.set(0, 2.2, 7.5 + side * 0.28);
    face.rotation.y = side > 0 ? 0 : Math.PI;
    scene.add(face);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 0.45), materials.darkMetal);
    post.position.set(side * 5, 0.7, 7.5);
    scene.add(post);
  }
  // Peace sculpture: white dove-like form on a stone plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 1.5, 14), materials.concrete);
  plinth.position.set(0, 0.95, -4.5);
  plinth.castShadow = true;
  scene.add(plinth);
  const doveMat = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.45 });
  const doveBody = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10), doveMat);
  doveBody.scale.set(1.5, 0.85, 0.8);
  doveBody.position.set(0, 2.9, -4.5);
  doveBody.castShadow = true;
  scene.add(doveBody);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.1, 6), doveMat);
    wing.scale.set(1, 1, 0.22);
    wing.position.set(side * 1.5, 3.9, -4.5);
    wing.rotation.z = side * -0.85;
    wing.castShadow = true;
    scene.add(wing);
  }
  const doveHead = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), doveMat);
  doveHead.position.set(1.75, 3.45, -4.5);
  scene.add(doveHead);
  colliders.push({
    minX: -2.6, maxX: 2.6, minZ: -7.1, maxZ: -1.9,
    label: 'Barış Meydanı',
  });
}
