import * as THREE from 'three';
import { collapseByMaterial, partBox, partCylinder, partSphere } from './common';

export function buildAirConditioner(
  scene: THREE.Scene,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  seed = 0
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'apartment-air-conditioner';
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe9e8e2, roughness: 0.62, metalness: 0.15 });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xd2d2cb, roughness: 0.68, metalness: 0.12 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c3337, roughness: 0.5, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x7e888d, roughness: 0.4, metalness: 0.68 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb36c3e, roughness: 0.38, metalness: 0.55 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x22272a, roughness: 0.8 });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0x2b6f8e, roughness: 0.5 });

  partBox(group, 0.98, 0.64, 0.38, bodyMat, 0, 0, 0);
  partBox(group, 1.02, 0.06, 0.42, sideMat, 0, 0.34, 0, false);
  partBox(group, 1.02, 0.06, 0.42, sideMat, 0, -0.34, 0, false);
  partBox(group, 0.84, 0.46, 0.025, darkMat, 0, 0.02, 0.2, false);

  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 24), steelMat);
  fanRing.position.set(-0.16, 0.02, 0.225);
  group.add(fanRing);
  partCylinder(group, 0.075, 0.075, 0.04, darkMat, -0.16, 0.02, 0.21, 10).rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + seed * 0.7;
    const blade = partBox(group, 0.2, 0.055, 0.025, steelMat, -0.16 + Math.cos(a) * 0.16, 0.02 + Math.sin(a) * 0.16, 0.235, false);
    blade.rotation.z = a + 0.3;
  }
  for (let i = 0; i < 4; i++) {
    partBox(group, 0.015, 0.48, 0.025, steelMat, -0.42 + i * 0.16, 0.02, 0.225, false);
  }
  for (let i = 0; i < 5; i++) {
    partBox(group, 0.24, 0.025, 0.03, sideMat, 0.33, -0.22 + i * 0.105, 0.215, false).rotation.x = 0.35;
  }
  partBox(group, 0.36, 0.11, 0.015, labelMat, 0.33, 0.22, 0.218, false);
  partSphere(group, 0.018, new THREE.MeshStandardMaterial({ color: 0x57d16c, emissive: 0x2c8f3d, emissiveIntensity: 1.1, roughness: 0.4 }), -0.37, 0.26, 0.22);

  // Wall brackets & rubber pads
  for (const side of [-1, 1]) {
    partBox(group, 0.055, 0.055, 0.62, steelMat, side * 0.34, -0.35, -0.1);
    partBox(group, 0.055, 0.42, 0.055, steelMat, side * 0.34, -0.19, -0.38);
    partBox(group, 0.09, 0.2, 0.025, rubberMat, side * 0.34, -0.14, -0.405, false);
  }
  // Insulated copper lines and drain hose
  for (const dx of [-0.08, 0, 0.08]) {
    const pipe = partCylinder(group, 0.022, 0.022, 0.72, dx === 0 ? rubberMat : copperMat, 0.58 + dx, -0.16, -0.28, 6);
    pipe.rotation.x = Math.PI / 2;
    partCylinder(group, 0.022, 0.022, 0.55, dx === 0 ? rubberMat : copperMat, 0.58 + dx, -0.42, -0.64, 6);
  }
  partBox(group, 0.28, 0.34, 0.12, sideMat, 0.56, -0.12, -0.33, false);
  const drain = partCylinder(group, 0.018, 0.018, 1.1, rubberMat, -0.5, -0.78, -0.22, 6);
  drain.rotation.z = 0.12;

  collapseByMaterial(group);
  scene.add(group);
  return group;
}
