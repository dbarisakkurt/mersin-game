import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { createBusStopTexture, createSignTexture } from '../textures';
import { partBox, partCylinder, collapseByMaterial, slugify, twoSidedSign } from './common';

export function buildBusStop(
  scene: THREE.Scene,
  x: number,
  z: number,
  facing: 1 | -1,
  stopName: string,
  colliders: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = `bus-stop-${slugify(stopName)}`;
  group.position.set(x, 0, z);
  group.rotation.y = facing === 1 ? 0 : Math.PI;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x28688d, roughness: 0.38, metalness: 0.62 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x263039, roughness: 0.45, metalness: 0.6 });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x16324c, roughness: 0.22, metalness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa9d2dd,
    roughness: 0.08,
    metalness: 0.22,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe8eef0, roughness: 0.55, metalness: 0.25 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1b4f91, roughness: 0.48 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c43d, roughness: 0.58 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8e6038, roughness: 0.86 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xffc53d, emissive: 0xffb020, emissiveIntensity: 1.1, roughness: 0.5 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x2e6b43, roughness: 0.62, metalness: 0.35 });

  partBox(group, 7.4, 0.14, 3.4, new THREE.MeshStandardMaterial({ color: 0xa9a69c, roughness: 0.9 }), 0, 0.07, 0.1, false);
  for (const side of [-1, 1]) {
    partBox(group, 0.07, 2.34, 2.0, glassMat, side * 3.5, 1.48, -0.22, false);
    partCylinder(group, 0.065, 0.075, 2.95, steelMat, side * 3.5, 1.52, 0.92, 8);
    partCylinder(group, 0.065, 0.075, 2.95, steelMat, side * 3.5, 1.52, -1.0, 8);
    partCylinder(group, 0.05, 0.05, 2.4, steelMat, side * 1.85, 1.34, -1.0, 8);
  }
  partBox(group, 7.0, 2.3, 0.07, glassMat, 0, 1.46, -1.0, false);
  partBox(group, 0.055, 2.3, 1.9, glassMat, 0, 1.46, -0.02, false);

  for (const side of [-1, 1]) {
    const roof = partBox(group, 7.8, 0.11, 1.7, roofMat, 0, 3.02, side * 0.58);
    roof.rotation.x = side * -0.1;
    partBox(group, 7.9, 0.18, 0.14, blueMat, 0, 2.94, side * 1.4, false);
  }
  partBox(group, 7.85, 0.6, 0.16, blueMat, 0, 2.58, 1.28);
  const roofSignTex = createSignTexture('MERSİN ULAŞIM', stopName, '#1b4f91', '#ffffff', '#f2c43d');
  const roofSign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.5), new THREE.MeshStandardMaterial({ map: roofSignTex, roughness: 0.42 }));
  roofSign.position.set(0, 2.58, 1.37);
  group.add(roofSign);
  for (const sx of [-2.75, 0, 2.75]) {
    partBox(group, 2.2, 0.055, 1.2, solarMat, sx, 3.1, 0, false).rotation.x = 0.08;
    partBox(group, 2.0, 0.025, 0.06, roofMat, sx, 3.14, 0.3, false);
    partBox(group, 2.0, 0.025, 0.06, roofMat, sx, 3.14, -0.3, false);
  }
  partBox(group, 5.4, 0.045, 0.12, ledMat, -0.5, 2.42, 1.4, false);

  // Real-time style arrival display under the roof
  const ledTex = createSignTexture('OTOBÜS GELİYOR', stopName, '#101b22', '#ffc53d', '#1b4f91');
  const ledPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 0.46),
    new THREE.MeshStandardMaterial({ map: ledTex, roughness: 0.35, emissive: 0x221100, emissiveIntensity: 0.3 })
  );
  ledPanel.position.set(-1.65, 2.26, 1.42);
  group.add(ledPanel);

  // Bench with armrests and a leaning rail
  partBox(group, 5.2, 0.11, 0.55, woodMat, -0.35, 0.62, -0.58);
  partBox(group, 5.2, 0.62, 0.1, woodMat, -0.35, 0.98, -0.86);
  for (const lx of [-2.75, -1.55, -0.35, 0.85, 2.05]) {
    partBox(group, 0.09, 0.58, 0.48, darkSteel, lx, 0.31, -0.58, false);
    if (lx < -2.5 || lx > 2) partBox(group, 0.075, 0.3, 0.55, steelMat, lx, 0.86, -0.58, false);
  }
  const rail = partCylinder(group, 0.045, 0.045, 5.0, steelMat, -0.35, 1.08, 0.76, 8);
  rail.rotation.z = Math.PI / 2;
  for (const rx of [-2.7, 2.0]) partCylinder(group, 0.045, 0.055, 1.05, steelMat, rx, 0.56, 0.76, 8);

  // Route map / timetable / illuminated ad panel
  partBox(group, 1.32, 2.08, 0.16, darkSteel, 2.72, 1.37, -0.72);
  const panelTex = createBusStopTexture(stopName);
  const panelFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 1.9),
    new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.34, emissive: 0x0a1015, emissiveIntensity: 0.25 })
  );
  panelFace.position.set(2.72, 1.37, -0.62);
  group.add(panelFace);
  const panelBack = panelFace.clone();
  panelBack.position.z = -0.82;
  panelBack.rotation.y = Math.PI;
  group.add(panelBack);

  // Blue DURAK totem with route numbers and bus pictogram
  partCylinder(group, 0.045, 0.055, 3.5, steelMat, 4.45, 1.75, 0.5, 8);
  partCylinder(group, 0.28, 0.32, 0.1, darkSteel, 4.45, 0.05, 0.5, 10);
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 256;
  signCanvas.height = 384;
  const ctx = signCanvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create bus stop sign.');
  ctx.fillStyle = '#1b4f91';
  ctx.fillRect(0, 0, 256, 384);
  ctx.fillStyle = '#f2c43d';
  ctx.fillRect(0, 0, 256, 94);
  ctx.fillStyle = '#13243b';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DURAK', 128, 50);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(44, 122, 168, 92);
  ctx.fillStyle = '#1b4f91';
  ctx.fillRect(58, 136, 42, 34);
  ctx.fillRect(107, 136, 42, 34);
  ctx.fillRect(156, 136, 42, 34);
  ctx.beginPath();
  ctx.arc(86, 216, 18, 0, Math.PI * 2);
  ctx.arc(170, 216, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c43d';
  ctx.font = 'bold 42px Arial, sans-serif';
  ctx.fillText('10 • 17 • 28', 128, 274);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText(stopName.slice(0, 18), 128, 330);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.23), twoSidedSign(signTex, 0.4));
  sign.position.set(4.45, 3.25, 0.5);
  group.add(sign);

  // Tactile paving + kerb + glass-back litter bin + bicycle hoop
  partBox(group, 6.5, 0.05, 0.46, yellowMat, 0, 0.035, 1.55, false);
  for (let i = 0; i < 9; i++) partBox(group, 0.08, 0.02, 0.1, darkSteel, -2.9 + i * 0.72, 0.07, 1.55, false);
  partBox(group, 6.4, 0.09, 0.18, roofMat, 0, 0.04, 1.92, false);
  partCylinder(group, 0.28, 0.24, 0.86, greenMat, -3.32, 0.55, -1.1, 10);
  partCylinder(group, 0.31, 0.31, 0.1, darkSteel, -3.32, 1.02, -1.1, 10);
  partCylinder(group, 0.24, 0.28, 0.08, darkSteel, -3.32, 0.08, -1.1, 10);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 8, 18, Math.PI), steelMat);
  hoop.position.set(-4.65, 0.48, 0.55);
  hoop.castShadow = true;
  group.add(hoop);
  for (const hx of [-5.11, -4.19]) partCylinder(group, 0.04, 0.045, 0.52, steelMat, hx, 0.26, 0.55, 8);

  collapseByMaterial(group);
  scene.add(group);
  colliders.push({
    minX: x - 3.7,
    maxX: x + 3.7,
    minZ: z - 1.3,
    maxZ: z + 1.3,
    label: `busStop ${stopName}`,
  });
  return group;
}
