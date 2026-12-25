import * as THREE from 'three';
import { twoSidedSign } from './items/common';
import type { BoxCollider } from '../types';
import { createBusStopTexture } from './textures';

export function buildStreetLamp(x: number, y: number, z: number, side: -1 | 1, colliders?: BoxCollider[]): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  // Register the pole base as a solid collider
  if (colliders) {
    const r = 0.14; // slightly wider than the visible pole base radius
    colliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, label: 'lamp' });
  }

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x22262a,
    roughness: 0.48,
    metalness: 0.72,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cf,
    emissive: 0xffc86b,
    emissiveIntensity: 0.9,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 6.2, 6), metalMat);
  pole.position.y = 3.1;
  group.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.2), metalMat);
  arm.position.set(0, 6.05, side * 0.55);
  group.add(arm);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.42), bulbMat);
  bulb.position.set(0, 5.95, side * 1.0);
  group.add(bulb);
  return group;
}



export function buildCafeSet(
  scene: THREE.Scene,
  x: number,
  y: number,
  z: number,
  umbrellaColor: string
): void {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x2d3035, roughness: 0.6 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.5 });
  const stoolMat = new THREE.MeshStandardMaterial({ color: 0xb8382c, roughness: 0.55 });
  const umbMat = new THREE.MeshStandardMaterial({ color: umbrellaColor, roughness: 0.72 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.72, 6), legMat);
  base.position.y = 0.36;
  group.add(base);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 10), topMat);
  top.position.y = 0.72;
  group.add(top);
  for (const offset of [-0.62, 0.62]) {
    const stool = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), stoolMat);
    stool.position.set(0, 0.21, offset);
    group.add(stool);
  }
  const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6), legMat);
  uPole.position.y = 1.45;
  group.add(uPole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.42, 8), umbMat);
  canopy.position.y = 2.48;
  group.add(canopy);
  scene.add(group);
}



export function buildSimitCart(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY: number,
  colliders: BoxCollider[]
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  // Wooden cart body — traditional Turkish simit arabası
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5e2a, roughness: 0.88 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.5, metalness: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.55 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc42020, roughness: 0.6 });
  const simitMat = new THREE.MeshStandardMaterial({ color: 0xb8743a, roughness: 0.85 });
  const sesameSpot = new THREE.MeshStandardMaterial({ color: 0xd4a86a, roughness: 0.9 });

  // Cart base frame
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.68), woodMat);
  base.position.y = 0.9;
  base.castShadow = true;
  g.add(base);

  // Glass display case on top
  const glassCase = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.58, 0.64), glassMat);
  glassCase.position.y = 1.47;
  g.add(glassCase);

  // Glass case frame
  const frameMat = metalMat;
  for (const side of [-1, 1]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.6, 0.66), frameMat);
    frame.position.set(side * 0.52, 1.47, 0);
    g.add(frame);
  }
  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.68), frameMat);
  topFrame.position.y = 1.76;
  g.add(topFrame);

  // Simits inside the case (stacked rings)
  for (let si = 0; si < 4; si++) {
    const simit = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.038, 6, 14), simitMat);
    simit.rotation.x = Math.PI / 2;
    simit.position.set((si % 2 === 0 ? -0.22 : 0.22), 1.26 + Math.floor(si / 2) * 0.14, 0);
    g.add(simit);
    // Sesame texture suggestion: a slightly lighter torus inside
    const sesameTorus = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 4, 14), sesameSpot);
    sesameTorus.rotation.x = Math.PI / 2;
    sesameTorus.position.copy(simit.position);
    g.add(sesameTorus);
  }

  // Cart legs
  for (const lx of [-0.46, 0.46]) {
    for (const lz of [-0.28, 0.28]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.84, 6), metalMat);
      leg.position.set(lx, 0.42, lz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  // Two wheels
  for (const wx of [-0.56, 0.56]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 7, 16), metalMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(wx, 0.22, 0);
    wheel.castShadow = true;
    g.add(wheel);
    const spoke1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.03), metalMat);
    spoke1.position.set(wx, 0.22, 0);
    g.add(spoke1);
    const spoke2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.42), metalMat);
    spoke2.position.set(wx, 0.22, 0);
    g.add(spoke2);
  }

  // Red & yellow striped umbrella (classic Turkish street vendor!)
  const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.4, 6), metalMat);
  umbPole.position.set(0, 2.0, 0);
  g.add(umbPole);
  const umbCanopy = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.38, 10), redMat);
  umbCanopy.position.y = 3.1;
  g.add(umbCanopy);
  // Alternating yellow stripes
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf5c242, roughness: 0.65 });
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(new THREE.ConeGeometry(1.07, 0.38, 10, 1, false, (i / 5) * Math.PI * 2, Math.PI / 5), yellowMat);
    stripe.position.y = 3.1;
    g.add(stripe);
  }

  // "SİMİT" sign on cart front
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 256; signCanvas.height = 64;
  const sCtx = signCanvas.getContext('2d')!;
  sCtx.fillStyle = '#c42020';
  sCtx.fillRect(0, 0, 256, 64);
  sCtx.fillStyle = '#fff';
  sCtx.font = 'bold 42px Arial';
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  sCtx.fillText('SİMİT', 128, 32);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.22),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
  );
  sign.position.set(0, 1.12, 0.35);
  g.add(sign);

  // Red painted side panels with brass trim (classic simit arabası look)
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.35, metalness: 0.75 });
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.58), redMat);
    panel.position.set(side * 0.56, 0.9, 0);
    g.add(panel);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.6), brassMat);
    trim.position.set(side * 0.56, 1.18, 0);
    g.add(trim);
  }
  // Push handles + support leg
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), metalMat);
    handle.rotation.x = Math.PI / 2.6;
    handle.position.set(side * 0.42, 1.02, -0.62);
    g.add(handle);
  }
  const support = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), metalMat);
  support.position.set(0, 0.4, 0.42);
  support.rotation.x = 0.25;
  g.add(support);
  // More simit stacks in the glass case (three piles)
  for (let stack = 0; stack < 3; stack++) {
    for (let i = 0; i < 4; i++) {
      const simit = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.037, 6, 14), simitMat);
      simit.rotation.x = Math.PI / 2;
      simit.position.set(-0.32 + stack * 0.32, 1.24 + i * 0.075, 0.14);
      g.add(simit);
    }
  }
  // Wooden crate of simits + tea thermos + napkin holder beside the case
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.4), woodMat);
  crate.position.set(0.85, 0.15, 0.25);
  crate.castShadow = true;
  g.add(crate);
  for (let i = 0; i < 3; i++) {
    const simit = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 14), simitMat);
    simit.rotation.x = Math.PI / 2;
    simit.position.set(0.85, 0.34 + i * 0.07, 0.25);
    g.add(simit);
  }
  const thermos = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.07, 0.34, 10),
    new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.3, metalness: 0.8 })
  );
  thermos.position.set(-0.42, 1.45, -0.42);
  g.add(thermos);
  // Price board
  const priceCanvas = document.createElement('canvas');
  priceCanvas.width = 192;
  priceCanvas.height = 96;
  const prCtx = priceCanvas.getContext('2d')!;
  prCtx.fillStyle = '#fff8ea';
  prCtx.fillRect(0, 0, 192, 96);
  prCtx.strokeStyle = '#c42020';
  prCtx.lineWidth = 6;
  prCtx.strokeRect(3, 3, 186, 90);
  prCtx.fillStyle = '#8f1d1d';
  prCtx.font = 'bold 34px Arial';
  prCtx.textAlign = 'center';
  prCtx.fillText('TAZE', 96, 40);
  prCtx.fillText('SİMİT', 96, 78);
  const priceTex = new THREE.CanvasTexture(priceCanvas);
  priceTex.colorSpace = THREE.SRGBColorSpace;
  const priceBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.26),
    twoSidedSign(priceTex, 0.5)
  );
  priceBoard.position.set(0.62, 1.62, 0.3);
  priceBoard.rotation.y = 0.5;
  g.add(priceBoard);

  scene.add(g);
  buildVendor(scene, x + Math.cos(rotY) * 0.95, z - Math.sin(rotY) * 0.95, rotY + Math.PI, 0x8f3a2e);

  // Small collider for the cart
  const hw = 0.6;
  colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hw, maxZ: z + hw, label: 'simitCart' });
}



export function buildPamukSekeriCart(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY: number,
  colliders: BoxCollider[]
): void {
  const g = new THREE.Group();
  g.name = 'cotton-candy-cart';
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9b6a2c, roughness: 0.86 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.5, metalness: 0.6 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf4a0c0, roughness: 0.95 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.1, transparent: true, opacity: 0.5 });
  const brightPinkMat = new THREE.MeshStandardMaterial({ color: 0xe8549c, roughness: 0.6 });

  // Cart base
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.68, 0.72), woodMat);
  base.position.y = 0.86;
  base.castShadow = true;
  g.add(base);

  // Large circular glass drum (cotton candy machine bowl)
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.52, 18), glassMat);
  drum.position.y = 1.44;
  g.add(drum);
  const drumRim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.03, 8, 18), metalMat);
  drumRim.position.y = 1.44;
  g.add(drumRim);

  // Fluffy cotton candy blob on a stick (above drum)
  const fluffA = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), pinkMat);
  fluffA.position.set(-0.1, 2.2, 0.05);
  fluffA.scale.set(1, 0.78, 1);
  g.add(fluffA);
  const fluffB = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), pinkMat);
  fluffB.position.set(0.14, 2.3, -0.04);
  fluffB.scale.set(1, 0.72, 1);
  g.add(fluffB);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 5), woodMat);
  stick.position.set(0, 1.92, 0);
  g.add(stick);

  // Cart legs
  for (const lx of [-0.44, 0.44]) {
    for (const lz of [-0.3, 0.3]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 6), metalMat);
      leg.position.set(lx, 0.36, lz);
      g.add(leg);
    }
  }

  // Two wheels
  for (const wx of [-0.52, 0.52]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 7, 14), metalMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(wx, 0.2, 0);
    wheel.castShadow = true;
    g.add(wheel);
  }

  // Pink umbrella
  const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 2.3, 6), metalMat);
  umbPole.position.set(0, 1.95, 0);
  g.add(umbPole);
  const umbCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.35, 12), brightPinkMat);
  umbCanopy.position.y = 2.95;
  g.add(umbCanopy);
  // White accent
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.35, 12, 1, false, (i / 6) * Math.PI * 2, Math.PI / 6), whiteMat);
    stripe.position.y = 2.95;
    g.add(stripe);
  }

  // "PAMUK ŞEKERİ" sign
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 320; signCanvas.height = 64;
  const sCtx = signCanvas.getContext('2d')!;
  sCtx.fillStyle = '#e8549c';
  sCtx.fillRect(0, 0, 320, 64);
  sCtx.fillStyle = '#fff';
  sCtx.font = 'bold 36px Arial';
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  sCtx.fillText('PAMUK ŞEKERİ', 160, 32);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 });
  for (const side of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.2), signMat);
    sign.position.set(0, 1.08, side * 0.37);
    sign.rotation.y = side > 0 ? 0 : Math.PI;
    g.add(sign);
  }

  // Rack of ready cotton candies on sticks (pink / white / blue)
  const fluffColors = [0xf4a0c0, 0xffffff, 0x9fd0e8, 0xf7c8d8, 0xe8549c];
  const rackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.15, 6), metalMat);
  rackBar.rotation.z = Math.PI / 2;
  rackBar.position.set(0, 2.28, -0.48);
  g.add(rackBar);
  for (const side of [-1, 1]) {
    const rackPost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.25, 6), metalMat);
    rackPost.position.set(side * 0.56, 1.68, -0.48);
    g.add(rackPost);
  }
  const bagMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.18,
    roughness: 0.15,
  });
  fluffColors.forEach((color, i) => {
    const fx = -0.46 + i * 0.23;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.55, 5), woodMat);
    stick.position.set(fx, 2.05, -0.48);
    g.add(stick);
    const fluff = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color, roughness: 0.98 })
    );
    fluff.scale.set(1, 1.25, 1);
    fluff.position.set(fx, 2.48, -0.48);
    fluff.castShadow = true;
    g.add(fluff);
    // Clear bag sheen around each fluff
    const bag = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 10, 8),
      bagMat
    );
    bag.scale.set(1, 1.3, 1);
    bag.position.copy(fluff.position);
    g.add(bag);
  });
  // Sugar bowls + spinning head in the drum
  for (const [bx, color] of [[-0.34, 0xf4a0c0], [0.34, 0x9fd0e8]] as const) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.1, 12), metalMat);
    bowl.position.set(bx, 1.26, 0.42);
    g.add(bowl);
    const sugar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 0.035, 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.95 })
    );
    sugar.position.set(bx, 1.32, 0.42);
    g.add(sugar);
  }
  const spinner = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 12), metalMat);
  spinner.position.y = 1.5;
  g.add(spinner);
  // Pink side panels + push handles
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.64), brightPinkMat);
    panel.position.set(side * 0.51, 0.86, 0);
    g.add(panel);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 6), metalMat);
    handle.rotation.x = Math.PI / 2.6;
    handle.position.set(side * 0.38, 0.98, -0.6);
    g.add(handle);
  }

  scene.add(g);
  buildVendor(scene, x + Math.cos(rotY) * 0.95, z - Math.sin(rotY) * 0.95, rotY + Math.PI, 0xe8549c);

  const hw = 0.56;
  colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hw, maxZ: z + hw, label: 'pamukCart' });
}



export function buildGarbageBin(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY: number,
  colliders: BoxCollider[]
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  // Turkish municipal garbage bin — green/dark green metal, square pedestal style
  const binMat = new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.62, metalness: 0.45 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x1e3e1a, roughness: 0.5, metalness: 0.55 });
  const decalMat = new THREE.MeshStandardMaterial({ color: 0x3a7a32, roughness: 0.5, metalness: 0.3 });

  // Main bin body (tapered slightly)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.78, 10), binMat);
  body.position.y = 0.52;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Lid
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.22, 0.1, 10), lidMat);
  lid.position.y = 0.95;
  g.add(lid);

  // Lid handle
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 10, Math.PI), decalMat);
  handle.position.set(0, 1.02, 0.08);
  handle.rotation.x = -Math.PI / 2;
  g.add(handle);

  // Pedestal base
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.14, 10), lidMat);
  pedestal.position.y = 0.07;
  g.add(pedestal);

  // Vertical ribs pressed into the metal body (typical belediye çöp kovası)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.66, 0.035), lidMat);
    rib.position.set(Math.sin(a) * 0.215, 0.52, Math.cos(a) * 0.215);
    rib.rotation.y = a;
    g.add(rib);
  }
  // Domed ash-tray top with cigarette stub plate
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
  dome.scale.y = 0.45;
  dome.position.y = 1.0;
  g.add(dome);
  const ashPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.025, 12),
    new THREE.MeshStandardMaterial({ color: 0x8f959a, roughness: 0.4, metalness: 0.7 })
  );
  ashPlate.position.y = 1.09;
  g.add(ashPlate);
  // Foot pedal
  const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.14), decalMat);
  pedal.position.set(0, 0.1, 0.3);
  pedal.rotation.x = -0.25;
  g.add(pedal);
  // Municipal decal: MERSİN BÜYÜKŞEHİR BELEDİYESİ + ÇÖP
  const symbolCanvas = document.createElement('canvas');
  symbolCanvas.width = 192; symbolCanvas.height = 192;
  const sCtx = symbolCanvas.getContext('2d')!;
  sCtx.fillStyle = '#f2efe4';
  sCtx.beginPath();
  sCtx.arc(96, 96, 90, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.strokeStyle = '#2d5a27';
  sCtx.lineWidth = 7;
  sCtx.beginPath();
  sCtx.arc(96, 96, 84, 0, Math.PI * 2);
  sCtx.stroke();
  sCtx.fillStyle = '#2d5a27';
  sCtx.textAlign = 'center';
  sCtx.font = 'bold 30px Arial';
  sCtx.fillText('MERSİN', 96, 66);
  sCtx.font = 'bold 21px Arial';
  sCtx.fillText('BÜYÜKŞEHİR', 96, 94);
  sCtx.fillText('BELEDİYESİ', 96, 120);
  sCtx.font = 'bold 34px Arial';
  sCtx.fillText('ÇÖP', 96, 162);
  const symTex = new THREE.CanvasTexture(symbolCanvas);
  symTex.colorSpace = THREE.SRGBColorSpace;
  const symDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.3),
    new THREE.MeshStandardMaterial({ map: symTex, roughness: 0.5, transparent: true })
  );
  symDecal.position.set(0, 0.56, 0.235);
  g.add(symDecal);

  scene.add(g);

  colliders.push({ minX: x - 0.28, maxX: x + 0.28, minZ: z - 0.28, maxZ: z + 0.28, label: 'bin' });
}



/**
 * Turkish municipal bus stop (otobüs durağı): glass shelter with bench,
 * advertising/route panel and a blue-yellow DURAK pole sign.
 * `facing` is the direction the shelter opening faces (+1 south, -1 north).
 */
function buildLegacyBusStop(
  scene: THREE.Scene,
  x: number,
  z: number,
  facing: 1 | -1,
  stopName: string,
  colliders: BoxCollider[]
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = facing === 1 ? 0 : Math.PI;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2f6d8f, roughness: 0.42, metalness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa8cdd8,
    roughness: 0.12,
    metalness: 0.3,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
  });

  // Back + side glass panels (opening faces the road)
  const back = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.25, 0.07), glassMat);
  back.position.set(0, 1.35, -0.95);
  g.add(back);
  for (const side of [-1, 1]) {
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.25, 1.9), glassMat);
    sidePanel.position.set(side * 3.2, 1.35, 0);
    g.add(sidePanel);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8), steelMat);
    post.position.set(side * 3.2, 1.35, 0.92);
    post.castShadow = true;
    g.add(post);
    const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8), steelMat);
    backPost.position.set(side * 3.2, 1.35, -0.95);
    g.add(backPost);
  }
  // Slightly curved-look roof: two sloped slabs
  for (const side of [-1, 1]) {
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.09, 1.35), steelMat);
    roofSlab.position.set(0, 2.78, side * 0.58);
    roofSlab.rotation.x = side * -0.14;
    roofSlab.castShadow = true;
    g.add(roofSlab);
  }
  const roofSign = new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 0.42, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x19355c, roughness: 0.5 })
  );
  roofSign.position.set(0, 2.52, 1.06);
  g.add(roofSign);

  // Bench
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x8a5f36, roughness: 0.85 });
  const bench = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.09, 0.5), benchMat);
  bench.position.set(-0.4, 0.58, -0.55);
  bench.castShadow = true;
  g.add(bench);
  for (const lx of [-2.6, 0, 1.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.58, 0.44), steelMat);
    leg.position.set(lx, 0.29, -0.55);
    g.add(leg);
  }

  // Route / advertising panel at one end
  const panelTex = createBusStopTexture(stopName);
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.95, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x22282e, roughness: 0.5 })
  );
  panel.position.set(2.55, 1.28, -0.72);
  g.add(panel);
  const panelFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.85),
    new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.35 })
  );
  panelFace.position.set(2.55, 1.28, -0.66);
  g.add(panelFace);

  // DURAK pole sign beside the shelter
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 8), steelMat);
  pole.position.set(4.15, 1.55, 0.7);
  pole.castShadow = true;
  g.add(pole);
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 192;
  signCanvas.height = 192;
  const sCtx = signCanvas.getContext('2d')!;
  sCtx.fillStyle = '#1c4f91';
  sCtx.fillRect(0, 0, 192, 192);
  sCtx.fillStyle = '#f5c542';
  sCtx.fillRect(0, 0, 192, 58);
  sCtx.fillStyle = '#14243b';
  sCtx.font = 'bold 40px Arial, sans-serif';
  sCtx.textAlign = 'center';
  sCtx.fillText('DURAK', 96, 44);
  sCtx.fillStyle = '#ffffff';
  // Simple bus glyph
  sCtx.fillRect(36, 78, 120, 62);
  sCtx.fillStyle = '#1c4f91';
  sCtx.fillRect(46, 88, 26, 24);
  sCtx.fillRect(82, 88, 26, 24);
  sCtx.fillRect(118, 88, 26, 24);
  sCtx.beginPath();
  sCtx.arc(64, 148, 13, 0, Math.PI * 2);
  sCtx.arc(128, 148, 13, 0, Math.PI * 2);
  sCtx.fill();
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = twoSidedSign(signTex, 0.4);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), signMat);
  sign.position.set(4.15, 2.72, 0.7);
  g.add(sign);

  // Yellow tactile paving strip at the kerb edge of the shelter
  const tactile = new THREE.Mesh(
    new THREE.BoxGeometry(6.6, 0.05, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xe3b93c, roughness: 0.9 })
  );
  tactile.position.set(0, 0.03, 1.45);
  g.add(tactile);

  scene.add(g);

  colliders.push({
    minX: x - 3.3,
    maxX: x + 3.3,
    minZ: z - 1.1,
    maxZ: z + 1.1,
    label: 'busStop',
  });
}



/**
 * Large galvanised wheeled waste container (çöp konteyneri) as used on
 * Turkish streets: ribbed metal body, hinged lid, castor wheels, ÇÖP label.
 */
export function buildWheeledContainer(
  scene: THREE.Scene,
  x: number,
  z: number,
  rotY: number,
  colliders: BoxCollider[]
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const galvMat = new THREE.MeshStandardMaterial({
    color: 0x7e8a84,
    roughness: 0.48,
    metalness: 0.72,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3c4440, roughness: 0.55, metalness: 0.6 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.05, 0.95), galvMat);
  body.position.y = 0.78;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // Pressed vertical ribs
  for (let i = 0; i < 7; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.98, 0.05), darkMat);
    rib.position.set(-0.66 + i * 0.22, 0.78, 0.49);
    g.add(rib);
    const ribBack = rib.clone();
    ribBack.position.z = -0.49;
    g.add(ribBack);
  }
  // Hinged lid, slightly domed by two slabs
  for (const side of [-1, 1]) {
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.09, 0.55), galvMat);
    lid.position.set(0, 1.38, side * 0.24);
    lid.rotation.x = side * -0.1;
    lid.castShadow = true;
    g.add(lid);
  }
  const lidHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), darkMat);
  lidHandle.rotation.z = Math.PI / 2;
  lidHandle.position.set(0, 1.32, 0.52);
  g.add(lidHandle);
  // Castor wheels + side lifting trunnions
  for (const wx of [-0.62, 0.62]) {
    for (const wz of [-0.34, 0.34]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.14, wz);
      g.add(wheel);
    }
    const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), darkMat);
    trunnion.rotation.z = Math.PI / 2;
    trunnion.position.set(wx * 1.32, 1.05, 0);
    g.add(trunnion);
  }
  // ÇÖP / belediye label
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 128;
  const lCtx = labelCanvas.getContext('2d')!;
  lCtx.fillStyle = '#2d5a27';
  lCtx.fillRect(0, 0, 256, 128);
  lCtx.fillStyle = '#ffffff';
  lCtx.textAlign = 'center';
  lCtx.font = 'bold 52px Arial';
  lCtx.fillText('ÇÖP', 128, 58);
  lCtx.font = 'bold 24px Arial';
  lCtx.fillText('MERSİN BÜYÜKŞEHİR', 128, 98);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.48),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.55 })
  );
  label.position.set(0, 0.82, 0.53);
  g.add(label);

  scene.add(g);
  colliders.push({ minX: x - 0.85, maxX: x + 0.85, minZ: z - 0.6, maxZ: z + 0.6, label: 'container' });
}



/** Simple standing street vendor beside a cart. */
export function buildVendor(
  scene: THREE.Object3D,
  x: number,
  z: number,
  rotY: number,
  topColor: number
): void {
  const g = new THREE.Group();
  g.position.set(x, z > 90 ? 0.16 : 0, z);
  g.rotation.y = rotY;
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdcb08a, roughness: 0.65 });
  const topMat = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.85 });
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.86, 8), pantsMat);
    leg.position.set(side * 0.1, 0.43, 0);
    leg.castShadow = true;
    g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24), pantsMat);
    shoe.position.set(side * 0.1, 0.04, 0.04);
    g.add(shoe);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.62, 8), topMat);
    arm.position.set(side * 0.28, 1.18, 0.06);
    arm.rotation.z = side * 0.22;
    arm.rotation.x = -0.35;
    g.add(arm);
  }
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.175, 0.6, 12), topMat);
  torso.scale.set(1.1, 1, 0.68);
  torso.position.y = 1.18;
  torso.castShadow = true;
  g.add(torso);
  // Apron
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.55, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xf2eee2, roughness: 0.9 })
  );
  apron.position.set(0, 1.05, 0.15);
  g.add(apron);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 1.68;
  head.castShadow = true;
  g.add(head);
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x2b1e16, roughness: 0.9 })
  );
  hair.position.set(0, 1.71, -0.015);
  hair.rotation.x = -0.45;
  g.add(hair);
  scene.add(g);
}
