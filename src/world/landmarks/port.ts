import * as THREE from 'three';
import { createTurkishFlagTexture, createContainerTexture, createContainerDoorTexture, createLimestoneMaterial, createMonumentSignTexture, createPlazaPavingTexture, createSignTexture, createTerracottaRoofMaterial, createWallLetteringTexture } from '../textures';
import { mergedMesh, translated } from '../geometry';
import { partBox, partCylinder, partPanel } from '../items/common';
import { addMesh, addPanedWindow, addWall, hipRoofGeometry, wallFace } from './parts';
import { buildTree } from '../trees';
import { buildRailway } from './railway';
import type { LandmarkBuildContext } from './shared';
import { addBoxCollider } from './shared';

/**
 * 8. Mersin Limanı (Port of Mersin) — east of Müftü Deresi / Cumhuriyet
 * Meydanı, gar just north of it. From photos: orange-red ship-to-shore
 * cranes, some with their booms raised, dense multicoloured container stacks
 * served by red yard cranes, a long row of pale grain silos with a white
 * elevator tower, breakwaters and a cargo ship.
 */
export function buildMersinHarbor(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  ctx: LandmarkBuildContext
): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xbdb5a4, roughness: 0.92 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3a4a56, roughness: 0.45, metalness: 0.65 });
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.4, metalness: 0.5 });
  const craneAccent = new THREE.MeshStandardMaterial({ color: 0xc1272d, roughness: 0.45, metalness: 0.4 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xd2552f, roughness: 0.55, metalness: 0.15 });

  // Quay apron
  const quay = new THREE.Mesh(new THREE.BoxGeometry(235, 1.1, 128), concreteMat);
  quay.position.set(0, 0.55, -8);
  quay.receiveShadow = true;
  group.add(quay);
  // Container stacks
  const containerColors = [0xb84226, 0x1b4f61, 0x2e7d4f, 0xd9822b, 0x3b5bdb, 0x8c2f26, 0x5b8db8, 0xe8e3d8];
  const containerLabels = ['MERSIN', 'AKDENIZ', 'TOROS', 'CUKUROVA', 'ANADOLU', 'LEVANT', 'YENISEHIR', 'POZCU'];
  const containerMats = containerColors.map((c, i) => {
    const hex = '#' + c.toString(16).padStart(6, '0');
    const side = new THREE.MeshStandardMaterial({
      map: createContainerTexture(hex, containerLabels[i]), roughness: 0.58, metalness: 0.28,
    });
    const door = new THREE.MeshStandardMaterial({
      map: createContainerDoorTexture(hex), roughness: 0.58, metalness: 0.28,
    });
    const top = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0.2 });
    return [door, door, top, top, side, side];
  });
  const rand = (n: number): number => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 9; col++) {
      if (rand(row * 17 + col * 3) < 0.06) continue;
      const stackH = 2 + Math.floor(rand(row * 31 + col) * 4);
      for (let lvl = 0; lvl < stackH; lvl++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(12.2, 2.6, 2.45),
          containerMats[Math.floor(rand(row * 7 + col * 13 + lvl * 5) * containerMats.length)]
        );
        box.position.set(-96 + col * 16.5, 2.4 + lvl * 2.65, -52 + row * 11);
        box.castShadow = true;
        group.add(box);
      }
    }
  }
  // Warehouses + grain silos
  for (const wx of [-78, -18]) {
    const wh = new THREE.Mesh(new THREE.BoxGeometry(52, 11, 24), createLimestoneMaterial('#ddd5c2', 6, 1));
    wh.position.set(wx, 6.6, 22);
    wh.castShadow = true;
    group.add(wh);
    for (const side of [-1, 1]) {
      const whRoof = new THREE.Mesh(new THREE.BoxGeometry(53, 0.35, 13.5), steelMat);
      whRoof.position.set(wx, 13.4, 22 + side * 5.6);
      whRoof.rotation.x = side * -0.24;
      whRoof.castShadow = true;
      group.add(whRoof);
    }
  }
  // Long double row of grain silos with the white elevator tower
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.85 });
  for (let i = 0; i < 9; i++) {
    for (const z of [19.5, 27.5]) partCylinder(group, 3.9, 3.9, 19, siloMat, 26 + i * 7.9, 10.6, z, 16);
  }
  partBox(group, 72, 3.2, 9, siloMat, 57.5, 21.7, 23.5);
  for (let i = 0; i < 14; i++) partBox(group, 2.2, 1.1, 0.12, steelMat, 25 + i * 5, 21.9, 28.05, false);
  partBox(group, 10, 33, 13, siloMat, 100, 17.6, 23.5);
  for (let floor = 0; floor < 8; floor++) {
    for (const side of [-1, 1]) partBox(group, 8, 1.3, 0.12, steelMat, 100, 6 + floor * 3.7, 23.5 + side * 6.55, false);
  }
  // Ship-to-shore cranes on the quay edge; idle ones raise their booms
  for (const [x, raised] of [[-92, true], [-46, false], [0, false], [46, true], [68, true]] as const) {
    addQuayCrane(group, x, 46, raised, orangeMat, steelMat, siloMat);
  }
  // Red yard cranes straddling the container rows
  for (const [x, z] of [[-55, -30], [28, -30], [94, -8]] as const) {
    for (const sx of [-4, 4]) {
      for (const sz of [-15, 15]) {
        partBox(group, 0.9, 17, 0.9, orangeMat, x + sx, 9.6, z + sz);
        partCylinder(group, 0.7, 0.7, 0.6, steelMat, x + sx, 1.8, z + sz, 10).rotation.z = Math.PI / 2;
      }
      partBox(group, 0.8, 1.4, 33, orangeMat, x + sx, 18.6, z);
    }
    for (const sz of [-15, 15]) partBox(group, 9, 0.7, 0.7, orangeMat, x, 3.2, z + sz);
    partBox(group, 9.2, 1.2, 3, steelMat, x, 19.6, z + 5);
    partBox(group, 1.8, 2, 2, siloMat, x + 2.4, 17, z + 7.5);
  }
  // Cargo ship alongside the quay
  const ship = new THREE.Group();
  ship.position.set(6, 0, 78);
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(168, 9, 24),
    new THREE.MeshStandardMaterial({ color: 0x27313a, roughness: 0.55, metalness: 0.35 })
  );
  hull.position.y = 2.4;
  hull.castShadow = true;
  ship.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(12, 26, 4), hull.material as THREE.Material);
  bow.rotation.set(0, Math.PI / 4, -Math.PI / 2);
  bow.scale.set(1, 1, 0.38);
  bow.position.set(96, 2.4, 0);
  ship.add(bow);
  const superstructure = new THREE.Mesh(new THREE.BoxGeometry(16, 17, 20), craneMat);
  superstructure.position.set(-70, 14, 0);
  superstructure.castShadow = true;
  ship.add(superstructure);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3, 7, 10), craneAccent);
  funnel.position.set(-76, 25, 0);
  ship.add(funnel);
  // Bridge windows, radar mast, lifeboats, hull stripe + name
  const bridgeGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 2.6, 17),
    new THREE.MeshStandardMaterial({ color: 0x16242f, roughness: 0.12, metalness: 0.5 })
  );
  bridgeGlass.position.set(-61.6, 19.5, 0);
  ship.add(bridgeGlass);
  for (let lvl = 0; lvl < 4; lvl++) {
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(13, 1.1, 0.3), bridgeGlass.material as THREE.Material);
    winStrip.position.set(-70, 9.5 + lvl * 3.4, 10.1);
    ship.add(winStrip);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 11, 7), steelMat);
  mast.position.set(-66, 27, 0);
  ship.add(mast);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.35, 0.8), craneMat);
  radar.position.set(-66, 31.5, 0);
  ship.add(radar);
  for (const side of [-1, 1]) {
    const lifeboat = new THREE.Mesh(
      new THREE.CapsuleGeometry(1.15, 4.6, 4, 10),
      new THREE.MeshStandardMaterial({ color: 0xe86a17, roughness: 0.5 })
    );
    lifeboat.rotation.z = Math.PI / 2;
    lifeboat.position.set(-68, 16.5, side * 11.4);
    ship.add(lifeboat);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(166, 1.1, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xc1272d, roughness: 0.55 })
    );
    stripe.position.set(0, 5.9, side * 12.05);
    ship.add(stripe);
  }
  const shipName = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 3),
    new THREE.MeshStandardMaterial({
      map: createSignTexture('MV MERSIN', 'AKDENIZ LINES', '#27313a', '#ffffff', '#c1272d'),
      roughness: 0.5,
    })
  );
  shipName.position.set(52, 4.2, -12.1);
  shipName.rotation.y = Math.PI;
  ship.add(shipName);
  for (let col = 0; col < 9; col++) {
    for (let lvl = 0; lvl < 3; lvl++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(12.2, 2.6, 2.45),
        containerMats[(col * 3 + lvl * 5) % containerMats.length]
      );
      box.position.set(-48 + col * 14.5, 8.4 + lvl * 2.65, -6 + (col % 3) * 6);
      ship.add(box);
    }
  }
  group.add(ship);
  // Breakwaters + gate sign
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d8578, roughness: 0.98, flatShading: true });
  const southBreak = new THREE.Mesh(new THREE.BoxGeometry(300, 2.4, 10), rockMat);
  southBreak.position.set(10, 0.4, 118);
  group.add(southBreak);
  const eastBreak = new THREE.Mesh(new THREE.BoxGeometry(10, 2.4, 120), rockMat);
  eastBreak.position.set(152, 0.4, 58);
  group.add(eastBreak);
  const gateSignGeometry = new THREE.PlaneGeometry(34, 4.6);
  const gateSignMaterial = new THREE.MeshStandardMaterial({
    map: createMonumentSignTexture('MERSİN LİMANI', 'MIP • KONTEYNER TERMİNALİ', '#123a52', '#ffffff', '#57b8d6'),
    roughness: 0.4,
  });
  for (const side of [-1, 1] as const) {
    const gateSign = new THREE.Mesh(gateSignGeometry, gateSignMaterial);
    gateSign.position.set(-104, 8.5, -66 + side * 0.025);
    gateSign.rotation.y = side < 0 ? Math.PI : 0;
    group.add(gateSign);
  }
  for (const px of [-118, -90]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8.5, 0.8), steelMat);
    post.position.set(px, 4.25, -66);
    group.add(post);
  }

  scene.add(group);
  addBoxCollider(ctx, cx, cz - 8, 235, 128, 'Mersin Limanı', '#bdb5a4');
}

/** Ship-to-shore gantry crane; its boom reaches over the water along +Z. */
function addQuayCrane(
  parent: THREE.Group,
  x: number,
  z: number,
  raised: boolean,
  frameMat: THREE.Material,
  darkMat: THREE.Material,
  cabinMat: THREE.Material
): void {
  const crane = new THREE.Group();
  crane.position.set(x, 1.1, z);
  parent.add(crane);
  const beam = (from: [number, number, number], to: [number, number, number], size: number, mat = frameMat): void => {
    const a = new THREE.Vector3(...from);
    const direction = new THREE.Vector3(...to).sub(a);
    const mesh = addMesh(crane, new THREE.BoxGeometry(size, direction.length(), size), mat, 0, 0, 0);
    mesh.position.copy(a).addScaledVector(direction, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  };
  const [legX, legZ, deckY, apexY] = [8, 7, 27, 43];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      beam([sx * legX, 1.2, sz * legZ], [sx * legX, deckY, sz * legZ], 1.2);
      partBox(crane, 4.2, 1.1, 1.3, darkMat, sx * legX, 0.55, sz * legZ);
    }
    // Side frames: sill, portal beam and one long diagonal
    beam([sx * legX, 10, -legZ], [sx * legX, 10, legZ], 1.1);
    beam([sx * legX, 10, -legZ], [sx * legX, deckY, legZ], 0.6);
    // A-frame carrying the boom stays
    beam([sx * legX, deckY, legZ], [sx * 1.4, apexY, legZ - 2], 0.8);
    beam([sx * 1.4, apexY, legZ - 2], [sx * 3, deckY, -legZ], 0.5);
    // Twin girders over the quay
    beam([sx * 2.2, deckY + 0.8, -18], [sx * 2.2, deckY + 0.8, legZ + 2], 1.1);
  }
  for (const sz of [-1, 1]) {
    beam([-legX, deckY, sz * legZ], [legX, deckY, sz * legZ], 1.2);
    beam([-legX, 3.4, sz * legZ], [legX, 3.4, sz * legZ], 0.9);
  }
  beam([-1.4, apexY, legZ - 2], [1.4, apexY, legZ - 2], 0.9);
  partBox(crane, 7.5, 3.6, 8, cabinMat, 0, deckY + 3, -12);

  // Boom hinged at the waterside legs: level when working, steep when idle
  const boom = new THREE.Group();
  boom.position.set(0, deckY + 0.8, legZ + 2);
  boom.rotation.x = raised ? -1.38 : 0;
  crane.add(boom);
  const reach = 34;
  for (const sx of [-1, 1]) {
    partBox(boom, 0.9, 1.2, reach, frameMat, sx * 2.2, 0, reach / 2);
    partBox(boom, 0.3, 0.3, reach - 2, frameMat, sx * 2.2, 1.7, reach / 2);
    for (let i = 0; i < 8; i++) {
      const lattice = partBox(boom, 0.22, 0.22, 4.4, frameMat, sx * 2.2, 0.95, 3 + i * 4, false);
      lattice.rotation.x = i % 2 ? 0.42 : -0.42;
    }
  }
  for (let i = 0; i <= 8; i++) partBox(boom, 4.4, 0.4, 0.4, frameMat, 0, 0, 1 + i * 4, false);
  if (raised) {
    beam([0, apexY, legZ - 2], [0, deckY + 24, legZ + 6], 0.25);
    return;
  }
  for (const end of [16, 31]) beam([0, apexY, legZ - 2], [0, deckY + 1.6, legZ + 2 + end], 0.28);
  partBox(crane, 5.4, 1.6, 3.4, darkMat, 0, deckY + 0.2, 26);
  partBox(crane, 2.2, 2.4, 2.4, cabinMat, 0, deckY - 2.4, 22.8);
  for (const sx of [-1, 1]) partCylinder(crane, 0.05, 0.05, 12, darkMat, sx * 1.2, deckY - 6.4, 26.4, 4);
  partBox(crane, 6.2, 0.6, 2.5, frameMat, 0, deckY - 12.6, 26.4);
}

/**
 * 9. Mersin Garı (1955 station building, terminus of the Adana–Mersin line),
 * just north of the harbour. From photos: a two-storey hall of grey and yellow
 * ashlar with a low hipped tile roof, deep yellow eaves on dentils, three brown
 * doors under a thin cantilevered yellow canopy, three windows and the name
 * above it, and the TCDD winged crescent on the roof. The wings are one storey.
 */
export function buildMersinGar(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  ctx: LandmarkBuildContext
): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3a4a56, roughness: 0.45, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2c4256, roughness: 0.18, metalness: 0.4 });
  buildStationBuilding(group);

  // Forecourt
  const forecourt = new THREE.Mesh(
    new THREE.BoxGeometry(84, 0.18, 26),
    new THREE.MeshStandardMaterial({ map: createPlazaPavingTexture(14, 5), roughness: 0.85 })
  );
  forecourt.position.set(0, 0.09, 24);
  forecourt.receiveShadow = true;
  group.add(forecourt);
  // Palm rows in the forecourt, as in the station photo
  for (const [px, pz] of [
    [-36, 27],
    [-27, 31],
    [27, 31],
    [36, 27],
  ] as const) {
    group.add(buildTree('palm', px, 0.18, pz, { colliders: ctx.colliders, colliderAt: { x: cx + px, z: cz + pz } }));
  }

  buildRailway(group, cx, cz, ctx);

  // --- Station detail: benches, lamps, flag, signs ---
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  for (const bx of [-22, -14, 14, 22]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.8), benchWoodMat);
    bench.position.set(bx, 0.72, 20);
    bench.castShadow = true;
    group.add(bench);
    const benchBack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.62, 0.1), benchWoodMat);
    benchBack.position.set(bx, 1.09, 19.62);
    group.add(benchBack);
    // Grounded metal supports: the old benches floated above the forecourt.
    for (const lx of [-1.7, 1.7]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.62), steelMat);
      leg.position.set(bx + lx, 0.42, 20);
      leg.castShadow = true;
      group.add(leg);
    }
    for (const lx of [-1.85, 1.85]) {
      const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), steelMat);
      backPost.position.set(bx + lx, 0.6, 19.66);
      group.add(backPost);
    }
  }
  for (const lx of [-30, -18, 18, 30]) {
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5.6, 7), steelMat);
    lampPost.position.set(lx, 2.8, 24);
    group.add(lampPost);
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffc86b, emissiveIntensity: 0.8 })
    );
    globe.position.set(lx, 5.9, 24);
    group.add(globe);
  }
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 13, 8), steelPostMat());
  flagPole.position.set(0, 6.5, 30);
  group.add(flagPole);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 3.6),
    new THREE.MeshStandardMaterial({ map: createTurkishFlagTexture(), roughness: 0.7, side: THREE.DoubleSide })
  );
  flag.position.set(2.8, 11.2, 30);
  group.add(flag);
  scene.add(group);
  addBoxCollider(ctx, cx, cz, 64, 21, 'Mersin Garı', '#d9cda9');
}

/** The station building itself: street front on +Z, platform front on -Z. */
function buildStationBuilding(group: THREE.Group): void {
  const stoneMat = createLimestoneMaterial('#cdc5ae', 1, 1);
  const quoinMat = createLimestoneMaterial('#d9cda9', 1, 1);
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xe4dcca, roughness: 0.5 });
  const roofMat = createTerracottaRoofMaterial(1, 1);
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe3b75a, roughness: 0.7 });
  const paleYellowMat = new THREE.MeshStandardMaterial({ color: 0xeccb7c, roughness: 0.7 });
  const brownMat = new THREE.MeshStandardMaterial({ color: 0x6d4638, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x51626e, roughness: 0.2, metalness: 0.1 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.6 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.5, metalness: 0.4 });

  const plinth = 0.9;
  const hall = { w: 22, d: 21, h: 13 };
  const wing = { w: 21, d: 15, h: 7 };
  addWall(group, hall.w, hall.h, hall.d, stoneMat, 0, 0, 0);
  addWall(group, hall.w + 0.4, plinth, hall.d + 0.4, quoinMat, 0, 0, 0);
  addMesh(group, hipRoofGeometry(hall.w + 3, hall.d + 3, 3.1), roofMat, 0, hall.h + 0.4, 0);
  partBox(group, hall.w + 3, 0.4, hall.d + 3, yellowMat, 0, hall.h + 0.2, 0);
  for (const side of [-1, 1]) {
    const x = side * (hall.w + wing.w) * 0.5;
    addWall(group, wing.w, wing.h, wing.d, stoneMat, x, 0, 0);
    addWall(group, wing.w + 0.2, plinth, wing.d + 0.4, quoinMat, x, 0, 0);
    addMesh(group, hipRoofGeometry(wing.w + 1.6, wing.d + 1.9, 2.4), roofMat, x + side * 0.2, wing.h + 0.35, 0);
    partBox(group, wing.w + 0.8, 0.35, wing.d + 1.9, yellowMat, x + side * 0.6, wing.h + 0.17, 0);
  }

  // Dentils under the hall eaves
  const dentils: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 30; i++) {
    const offset = (i - 14.5) * 0.75;
    for (const side of [-1, 1]) {
      if (Math.abs(offset) < hall.w / 2) dentils.push(translated(new THREE.BoxGeometry(0.32, 0.34, 0.6), offset, hall.h - 0.17, side * (hall.d / 2 + 0.3)));
      if (Math.abs(offset) < hall.d / 2) dentils.push(translated(new THREE.BoxGeometry(0.6, 0.34, 0.32), side * (hall.w / 2 + 0.3), hall.h - 0.17, offset));
    }
  }
  const dentilMesh = mergedMesh(dentils, yellowMat);
  if (dentilMesh) group.add(dentilMesh);

  const letteringMat = new THREE.MeshStandardMaterial({
    map: createWallLetteringTexture('MERSİN GARI', '#23262a'),
    transparent: true,
    roughness: 0.45,
    metalness: 0.3,
    depthWrite: false,
  });
  for (const front of [true, false]) {
    const rotY = front ? 0 : Math.PI;
    const side = front ? 1 : -1;
    const face = wallFace(group, 0, (side * hall.d) / 2, rotY);
    // Stone band framing the doors and the windows above them
    for (const x of [-5.4, -1.8, 1.8, 5.4]) addWall(face, 0.85, 10.6, 0.5, quoinMat, x, 0.6, 0.1);
    addWall(face, 11.6, 0.8, 0.5, quoinMat, 0, 10.5, 0.1);
    for (const x of [-3.6, 0, 3.6]) {
      addPanedWindow(face, x, 8.9, 2.7, 3.1, glassMat, brownMat, 3, 3);
      partBox(face, 2.7, 4.5, 0.12, glassMat, x, plinth + 2.25, 0.08, false);
      for (const dx of [-1.28, 0, 1.28]) partBox(face, 0.2, 4.5, 0.22, brownMat, x + dx, plinth + 2.25, 0.16, false);
      for (const y of [0.4, 1.7, 3.0, 4.4]) partBox(face, 2.7, y < 1 ? 0.8 : 0.16, 0.2, brownMat, x, plinth + y, 0.16, false);
    }
    partPanel(face, 12.4, 1.94, letteringMat, 0, 11.9, 0.09);
    // Thin two-step canopy, held by the wall alone
    partBox(face, 16.4, 0.34, 4.8, paleYellowMat, 0, 6.5, 2.4);
    partBox(face, 17, 0.3, 5.2, yellowMat, 0, 6.8, 2.6);
    for (const x of [-5.4, -1.8, 1.8, 5.4]) partBox(face, 0.24, 0.4, 0.2, pipeMat, x, 5.9, 0.45, false);
    for (const x of [-7.6, 7.6]) partCylinder(face, 0.08, 0.08, 6.4, pipeMat, x, 3.3, 0.2, 6);
    // Broad marble landing and steps
    partBox(face, 17, plinth, 3.4, marbleMat, 0, plinth / 2, 1.7, false);
    for (let i = 0; i < 4; i++) {
      const y = plinth - (i + 1) * 0.18;
      partBox(face, 17.8 + i * 0.8, y, 0.42, marbleMat, 0, y / 2, 3.6 + i * 0.42, false);
    }
    for (const x of [8.2, 10]) {
      const rail = partBox(face, 0.07, 0.07, 3.6, railMat, x, 1.35, 3.5, false);
      rail.rotation.x = 0.2;
      for (const z of [1.9, 3.5, 5.1]) partCylinder(face, 0.04, 0.04, 1.4, railMat, x, 0.7, z, 5);
    }

    // Wings: narrow windows with a separate top light, one brown door each
    for (const wingSide of [-1, 1]) {
      const wingFace = wallFace(group, (wingSide * (hall.w + wing.w)) / 2, (side * wing.d) / 2, rotY);
      [-8, -4, 0, 4, 8].forEach((x, i) => {
        const door = i === 2;
        addPanedWindow(wingFace, x, 5.35, 1.5, 0.95, glassMat, brownMat, 2, 1);
        if (door) {
          partBox(wingFace, 1.9, 3.6, 0.16, brownMat, x, plinth + 1.8, 0.1, false);
          partBox(wingFace, 1.3, 1.5, 0.06, glassMat, x, plinth + 2.5, 0.2, false);
          partBox(wingFace, 2.8, plinth, 1.4, marbleMat, x, plinth / 2, 0.7, false);
        } else {
          addPanedWindow(wingFace, x, 3.35, 1.5, 2.5, glassMat, brownMat, 2, 2, quoinMat);
        }
        for (const dx of [-1.05, 1.05]) addWall(wingFace, 0.3, 5.1, 0.2, quoinMat, x + dx, plinth, 0.05);
      });
    }
  }

  // Front roof crest: red crescent and star between blue wings, on a steel frame
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc9252f, roughness: 0.45, side: THREE.DoubleSide });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2f4fa0, roughness: 0.45 });
  const crest = new THREE.Group();
  crest.position.set(0, hall.h + 2.5, hall.d / 2);
  group.add(crest);
  addMesh(crest, new THREE.TorusGeometry(1.15, 0.2, 6, 20, Math.PI * 1.35).rotateZ(-Math.PI * 1.175), redMat, 0, 0.6, 0);
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.17 : 0.42;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  addMesh(crest, new THREE.ShapeGeometry(star), redMat, 0, 2.15, 0);
  for (const side of [-1, 1]) {
    for (let feather = 0; feather < 4; feather++) {
      const length = 2.5 - feather * 0.45;
      const blade = partBox(crest, length, 0.2, 0.12, blueMat, side * (0.45 + length / 2), 1.25 - feather * 0.3, 0.05);
      blade.rotation.z = side * 0.1;
    }
    partCylinder(crest, 0.05, 0.05, 2.6, steelPostMat(), side * 0.6, -1.1, 0, 5);
    const strut = partCylinder(crest, 0.04, 0.04, 3.2, steelPostMat(), side * 0.6, -0.6, -1.1, 5);
    strut.rotation.x = 0.75;
  }
  partBox(crest, 0.2, 1.5, 0.12, blueMat, 0, 0.6, 0.05);
}

let sharedSteelPost: THREE.MeshStandardMaterial | undefined;
function steelPostMat(): THREE.MeshStandardMaterial {
  sharedSteelPost ??= new THREE.MeshStandardMaterial({ color: 0xc4c8cb, roughness: 0.45, metalness: 0.3 });
  return sharedSteelPost;
}
