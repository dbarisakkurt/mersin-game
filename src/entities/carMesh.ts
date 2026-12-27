/** Cars that are driven: the same models as the parked ones, with turning wheels, lamps that light up and real plates. */
import * as THREE from 'three';
import { carParts } from '../world/items/carParts';
import type { StreetCarBody } from '../world/items/carShapes';
import { mirrorFinish } from '../world/items/mirrorFinish';
import { matteFinish, shinyFinish } from '../world/items/streetCar';
import { createContactShadowTexture, createPlateTexture, createSignTexture } from '../world/textures';

export interface CarMesh {
  root: THREE.Group;
  /** Everything that leans when the car brakes or turns. */
  bodyPivot: THREE.Group;
  /** Turn about X. */
  wheelMeshes: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  wheelRadius: number;
  headLightMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  /** Corner lamps on the left-hand side. */
  indicators: ReadonlyArray<readonly [number, number, number]>;
}

export interface CarMeshOptions {
  body: StreetCarBody;
  paintColor: number;
  plateText: string;
  metallic?: number;
  roughness?: number;
}

const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 });
const plateGeometry = new THREE.PlaneGeometry(0.54, 0.13);
let shadowMat: THREE.MeshBasicMaterial | undefined;
let taxiMats: { box: THREE.MeshStandardMaterial; text: THREE.MeshStandardMaterial } | undefined;

/** Yellow box with TAKSİ on the front and back, on the roof of a taxi. */
export function addTaxiSign(parent: THREE.Object3D, roof: number): void {
  taxiMats ??= {
    box: new THREE.MeshStandardMaterial({ color: 0xffd13b, emissive: 0xffbb22, emissiveIntensity: 0.85, roughness: 0.25 }),
    text: new THREE.MeshStandardMaterial({ map: createSignTexture('TAKSİ', '', '#ffd13b', '#1b2329', '#1b2329'), roughness: 0.4 }),
  };
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.22), taxiMats.box);
  box.position.set(0, roof + 0.1, -0.25);
  parent.add(box);
  for (const side of [-1, 1]) {
    const text = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.16), taxiMats.text);
    text.position.set(0, roof + 0.1, -0.25 + side * 0.114);
    text.rotation.y = side > 0 ? 0 : Math.PI;
    parent.add(text);
  }
}

/** Turkish plates on the nose and the tail. */
export function addPlates(parent: THREE.Object3D, body: StreetCarBody, text: string): void {
  const material = new THREE.MeshStandardMaterial({ map: createPlateTexture(text), roughness: 0.38 });
  const { front, back } = carParts(body).plates;
  for (const [[x, y, z], end] of [[front, 1], [back, -1]] as const) {
    const plate = new THREE.Mesh(plateGeometry, material);
    plate.position.set(x, y, z);
    plate.rotation.y = end > 0 ? 0 : Math.PI;
    parent.add(plate);
  }
}

export function buildCarMesh({ body, paintColor, plateText, metallic = 0.55, roughness = 0.24 }: CarMeshOptions): CarMesh {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const parts = carParts(body);

  shadowMat ??= new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, opacity: 0.82, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 5), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.028;
  root.add(shadow);

  const paintMat = mirrorFinish(new THREE.MeshPhysicalMaterial({ color: paintColor, metalness: metallic, roughness, clearcoat: 1, clearcoatRoughness: 0.08 }));
  const headLightMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, emissive: 0xfff0cf, emissiveIntensity: 1.2, roughness: 0.08 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x8a1414, emissive: 0xff1a1a, emissiveIntensity: 0.35, roughness: 0.15 });
  for (const [geometry, material] of [
    [parts.paint, paintMat], [parts.shiny, shinyFinish], [parts.matte, matteFinish], [parts.head, headLightMat], [parts.tail, brakeMat],
  ] as const) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = material === paintMat;
    mesh.receiveShadow = material === paintMat;
    bodyPivot.add(mesh);
  }
  addPlates(bodyPivot, body, plateText);
  if (body === 'taxi') addTaxiSign(bodyPivot, parts.roof);

  const wheelMeshes: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  for (const { x, z, front, geometry } of parts.wheels) {
    const pivot = new THREE.Group();
    pivot.position.set(x, parts.wheelRadius, z);
    const wheel = new THREE.Mesh(geometry, wheelMat);
    wheel.castShadow = true;
    pivot.add(wheel);
    root.add(pivot);
    wheelMeshes.push(wheel);
    if (front) frontWheelPivots.push(pivot);
  }
  return { root, bodyPivot, wheelMeshes, frontWheelPivots, wheelRadius: parts.wheelRadius, headLightMat, brakeMat, indicators: parts.indicators };
}
