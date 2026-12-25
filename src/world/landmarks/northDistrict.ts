import * as THREE from 'three';
import { createAwningTexture, createForumLogoTexture, createLimestoneMaterial, createMonumentSignTexture, createPlazaPavingTexture, createRetailBrandSignTexture, createShopInteriorTexture, createSignTexture, createStuccoMaterial, createTerracottaRoofMaterial } from '../textures';
import type { RetailBrand } from '../textures';
import { partBox, partCylinder, partPanel, partSphere, twoSidedSign } from '../items/common';
import { buildTree } from '../trees';
import { addMesh, archFrameGeometry, archPanelGeometry, hipRoofGeometry, wallFace } from './parts';
import type { LandmarkBuildContext } from './shared';
import { addBoxCollider } from './shared';

/**
 * 3. Forum Mersin AVM
 * Open-air shopping street. From photos: beige-and-brown banded stone fronts with
 * wide arches, hipped tile roofs, outdoor stairs beside an escalator, a steel
 * footbridge, tensile sails, a cinema wrapped in blue and green facets, a round
 * fountain with stepped seating, stone ball bollards, and the square ochre tower
 * with an arched base and the Forum Mersin logo.
 */
export function buildForumMersin(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  ctx: LandmarkBuildContext
): void {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);

  const pavingTex = createPlazaPavingTexture(14, 9);
  const roofMat = createTerracottaRoofMaterial(1, 1);
  const stoneCream = createLimestoneMaterial('#eadcc3', 4, 2);
  const stoneOchre = createStuccoMaterial('#cf9c6c', 3, 2);
  const stoneTerra = createStuccoMaterial('#b46b4c', 3, 2);
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x262b30,
    roughness: 0.42,
    metalness: 0.72,
  });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xa98a70, roughness: 0.9 });
  const warmShopTex = createShopInteriorTexture(true);
  const coolShopTex = createShopInteriorTexture(false);
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xefe8da,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3b5d2f, roughness: 0.85 });

  // Stone-paved open-air square
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(104, 0.2, 60),
    new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.8 })
  );
  plaza.position.y = 0.1;
  plaza.receiveShadow = true;
  group.add(plaza);

  // Build segmented Mediterranean street facades (distinct heights & warm colors per building block!)
  const blockColors = [stoneCream, stoneOchre, stoneTerra, stoneCream];
  const buildWing = (
    wz: number,
    facingDir: -1 | 1,
    shops: Array<[string, string, string, string, RetailBrand?]>
  ): void => {
    const innerZ = wz + facingDir * 8.1;
    const rotY = facingDir === 1 ? 0 : Math.PI;

    shops.forEach(([title, sub, bg, accent, brand], idx) => {
      const sx = -33 + idx * 22;
      const bh = 9.4 + (idx % 2) * 2.1; // Varied skyline!
      const bMat = blockColors[(idx + (facingDir === 1 ? 0 : 1)) % blockColors.length];

      // Individual facade volume
      const b = new THREE.Mesh(new THREE.BoxGeometry(21.4, bh, 16), bMat);
      b.position.set(sx, bh / 2 + 0.2, wz);
      b.castShadow = true;
      b.receiveShadow = true;
      group.add(b);

      // Hipped tile roof on a thin eaves slab
      const roof = addMesh(group, hipRoofGeometry(22, 17.4, 2.7), roofMat, sx, bh + 0.45, wz);
      roof.receiveShadow = true;
      partBox(group, 22, 0.25, 17.4, stoneCream, sx, bh + 0.32, wz);

      // Brown courses across the pale stone, as on the street fronts
      if (bMat === stoneCream) {
        for (let y = 5.1; y < bh; y += 1.1) {
          partBox(group, 21.5, 0.42, 0.12, bandMat, sx, y, innerZ - facingDir * 0.06, false);
        }
      }
      // Wide flat arches between the piers
      const arcade = wallFace(group, sx, innerZ + facingDir * 0.3, rotY);
      for (const ax of [-6.15, 0, 6.15]) {
        addMesh(arcade, archFrameGeometry(5.1, 4.3, 0.32, 0.5, 1.1, 8), stoneCream, ax, 0.2, 0, false);
      }

      // Ground-floor arched stone colonnade piers
      for (const px of [-9.2, -3.1, 3.1, 9.2]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.4, 1.3), stoneCream);
        pier.position.set(sx + px, 2.4, innerZ + facingDir * 0.55);
        pier.castShadow = true;
        group.add(pier);
      }
      const colonnadeBeam = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.7, 1.6), stoneCream);
      colonnadeBeam.position.set(sx, 4.65, innerZ + facingDir * 0.65);
      group.add(colonnadeBeam);

      // Warm lit shop interior glass behind colonnade
      const shopGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(18.0, 3.9),
        new THREE.MeshStandardMaterial({
          map: idx % 2 === 0 ? warmShopTex : coolShopTex,
          roughness: 0.16,
          metalness: 0.28,
        })
      );
      shopGlass.position.set(sx, 2.25, innerZ + facingDir * 0.04);
      shopGlass.rotation.y = rotY;
      group.add(shopGlass);

      // Upper window bays with crisp white framing
      for (const wx of [-6.0, 0, 6.0]) {
        const wf = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 0.25), stoneCream);
        wf.position.set(sx + wx, bh - 2.3, innerZ + facingDir * 0.06);
        group.add(wf);
        const wg = new THREE.Mesh(
          new THREE.PlaneGeometry(3.1, 2.0),
          new THREE.MeshStandardMaterial({ color: 0x1e3240, roughness: 0.1, metalness: 0.6 })
        );
        wg.position.set(sx + wx, bh - 2.3, innerZ + facingDir * 0.2);
        wg.rotation.y = rotY;
        group.add(wg);
      }

      // Striped Mediterranean awning
      const awTex = createAwningTexture(idx % 2 === 0 ? '#a8472a' : '#1b4f61', '#efe7d8');
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(19.0, 0.1, 2.4),
        new THREE.MeshStandardMaterial({ map: awTex, roughness: 0.78 })
      );
      awning.position.set(sx, 4.15, innerZ + facingDir * 1.45);
      awning.rotation.x = facingDir * 0.22;
      group.add(awning);

      // Signboard
      const sTex = brand
        ? createRetailBrandSignTexture(brand, title, sub)
        : createSignTexture(title, sub, bg, '#fff8ee', accent);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(11.6, 1.85),
        new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.35 })
      );
      sign.position.set(sx, 5.55, innerZ + facingDir * 0.22);
      sign.rotation.y = rotY;
      group.add(sign);

      // Cascading ivy / potted greenery along cornice & ground
      const planter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1.0), stoneTerra);
      planter.position.set(sx + 8.6, 0.52, innerZ + facingDir * 1.6);
      group.add(planter);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), foliageMat);
      bush.position.set(sx + 8.6, 1.25, innerZ + facingDir * 1.6);
      bush.scale.set(1.2, 0.75, 0.8);
      group.add(bush);
      addBoxCollider(ctx, cx + sx + 8.6, cz + innerZ + facingDir * 1.6, 2.6, 1.6, 'Forum çiçeklik');
    });
  };

  buildWing(-17.8, 1, [
    ['MODA', 'GİYİM & AKSESUAR', '#1b263b', '#e6b84a'],
    ['SİNEMA', 'CİNEMAXIMUM • 11 SALON', '#751c33', '#f4c65c'],
    ['KAFE', 'TERAS & KAHVE', '#1a4f46', '#e8c460'],
    ['SPOR', 'OUTDOOR & GİYİM', '#153e63', '#60c2db'],
  ]);

  buildWing(17.8, -1, [
    ['YURT BİLGİSAYAR', 'BİLGİSAYAR & ELEKTRONİK', '#202327', '#e53238', 'yurt'],
    ['YEMEK', 'YEME & İÇME MEYDANI', '#962e20', '#f4c85d'],
    ['KOZMETİK', 'PARFÜM & BAKIM', '#4d2444', '#e8a8c9'],
    ['AYÇA EV ALETLERİ', 'EVİNİZ İÇİN YENİLİK', '#fffdfb', '#d52a36', 'ayca'],
  ]);

  // Modern Glass & Structural Steel Pedestrian Skybridge
  const bridgeGlass = new THREE.Mesh(
    new THREE.BoxGeometry(7.8, 3.1, 20.6),
    new THREE.MeshPhysicalMaterial({
      color: 0x3b6e8a,
      roughness: 0.1,
      metalness: 0.45,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
    })
  );
  bridgeGlass.position.set(0, 7.9, 0);
  bridgeGlass.castShadow = true;
  group.add(bridgeGlass);

  // Curved steel truss ribs arching over skybridge
  for (const bx of [-3.9, 0, 3.9]) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(10.2, 0.22, 8, 22, Math.PI * 0.5),
      darkSteelMat
    );
    arch.rotation.y = Math.PI / 2;
    arch.rotation.z = Math.PI * 0.25;
    arch.position.set(bx, 1.0, 0);
    group.add(arch);
  }
  const bridgeFloor = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.45, 21.2), darkSteelMat);
  bridgeFloor.position.set(0, 6.25, 0);
  group.add(bridgeFloor);

  // Tensile Canvas Sun Sails stretched across the sunlit open-air promenade!
  for (const sx of [-28, -14, 14]) {
    const sailGeo = new THREE.PlaneGeometry(10.5, 16.5);
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.rotation.x = Math.PI / 2 + (sx > 0 ? 0.08 : -0.08);
    sail.rotation.z = sx % 28 === 0 ? 0.12 : -0.12;
    sail.position.set(sx, 9.6, 0);
    sail.castShadow = true;
    group.add(sail);
  }

  // Square ochre tower: arched base, logo on each side, hipped tile roof with
  // a small lantern on top
  const towerX = 47.5;
  const towerZ = -12.0;
  const ochreMat = createStuccoMaterial('#dda548', 1, 2);
  const logoMat = new THREE.MeshStandardMaterial({
    map: createForumLogoTexture(), transparent: true, depthWrite: false, roughness: 0.5,
  });
  const recessMat = new THREE.MeshStandardMaterial({ color: 0x57432c, roughness: 0.9 });
  const tower = new THREE.Group();
  tower.position.set(towerX, 0.2, towerZ);
  group.add(tower);
  partBox(tower, 6.6, 19, 6.6, ochreMat, 0, 9.5, 0);
  partBox(tower, 7.1, 0.45, 7.1, stoneCream, 0, 14, 0);
  partBox(tower, 7.4, 0.4, 7.4, darkSteelMat, 0, 19.1, 0);
  addMesh(tower, hipRoofGeometry(8.6, 8.6, 2.2), roofMat, 0, 19.3, 0);
  partBox(tower, 1.9, 1.3, 1.9, ochreMat, 0, 21.4, 0);
  addMesh(tower, hipRoofGeometry(2.6, 2.6, 0.7), roofMat, 0, 22.05, 0);
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const face = wallFace(tower, Math.sin(a) * 3.3, Math.cos(a) * 3.3, a);
    addMesh(face, archPanelGeometry(3.6, 6.4), recessMat, 0, 0, 0.04, false);
    addMesh(face, archFrameGeometry(3.6, 6.4, 0.3, 0.18), ochreMat, 0, 0, 0, false);
    partPanel(face, 5.6, 4.2, logoMat, 0, 10.4, 0.06);
    partBox(face, 1.3, 1.9, 0.08, darkSteelMat, 0, 16.4, 0.04, false);
  }

  // Outdoor stairs with an escalator beside them, up to the first-floor terrace
  const stairFoot = 28.2;
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const h = ((i + 1) * 4.7) / steps;
    partBox(group, 0.46, h, 2, stoneCream, stairFoot + i * 0.46, 0.2 + h / 2, -6.1);
  }
  const run = steps * 0.46;
  const slope = Math.atan2(4.7, run);
  const length = Math.hypot(4.7, run);
  for (const [z, w, mat] of [[-4.95, 0.22, stoneCream], [-7.95, 1.3, darkSteelMat]] as const) {
    const ramp = partBox(group, length, 0.9, w, mat, stairFoot + run / 2, 2.6, z);
    ramp.rotation.z = slope;
  }
  partBox(group, 3.4, 0.3, 4.4, stoneCream, stairFoot + run + 1.6, 4.75, -6.6);
  for (const z of [-4.7, -8.4]) partCylinder(group, 0.2, 0.2, 4.4, darkSteelMat, stairFoot + run + 2.8, 2.4, z, 8);
  addBoxCollider(ctx, cx + stairFoot + run / 2 + 1.6, cz - 6.6, run + 3.4, 4.4, 'Forum Mersin merdiven');

  // Cinema block wrapped in blue, green and one yellow facet
  const facetMats = [0x3f5fa8, 0x4c9a78, 0x56789c, 0x35806c, 0xe0b23c, 0x4169b5].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide })
  );
  const cinema = wallFace(group, -11, -9.7, 0);
  const facetPoints: Array<[number, number, number]> = [
    [-10.8, 6.8, 0.2], [10.8, 6.8, 0.2], [10.8, 15.5, 0.6], [2, 17, 1.4],
    [-10.8, 13, 0.4], [-3.5, 9.4, 1.8], [5, 10.4, 1.7],
  ];
  const facets: Array<[number, number, number]> = [
    [0, 1, 5], [1, 6, 5], [1, 2, 6], [2, 3, 6], [3, 5, 6], [3, 4, 5], [4, 0, 5],
  ];
  facets.forEach((corners, i) => {
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap((c) => facetPoints[c]), 3));
    triangle.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
    triangle.computeVertexNormals();
    addMesh(cinema, triangle, facetMats[i % facetMats.length], 0, 0, 0);
  });
  // Solid backing, so the raised facets do not show the roof behind them
  partBox(group, 21, 5.4, 0.3, darkSteelMat, -11, 12.6, -9.9);

  // Stone balls along the promenade
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.85 });
  for (let x = -46; x <= 46; x += 4) {
    if (Math.abs(x) <= 8) continue;
    partSphere(group, 0.34, ballMat, x, 0.42, 28.9, 10, 7);
    addBoxCollider(ctx, cx + x, cz + 28.9, 0.68, 0.68, 'taş küre');
  }

  // Tiered Mediterranean Water Fountain Pools with sparkling plumes
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x187e91,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
  });
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0xe6f8ff,
    transparent: true,
    opacity: 0.65,
  });

  for (const fx of [-22, 22]) {
    const r = fx < 0 ? 4.4 : 3.8;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.35, 0.72, 24), stoneCream);
    rim.position.set(fx, 0.48, 0);
    rim.castShadow = true;
    group.add(rim);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.55, r - 0.55, 0.14, 24), waterMat);
    w.position.set(fx, 0.76, 0);
    group.add(w);
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.65, 1.4, 16), stoneCream);
    tier.position.set(fx, 1.4, 0);
    group.add(tier);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.65, 12), plumeMat);
    plume.rotation.x = Math.PI;
    plume.position.set(fx, 2.7, 0);
    group.add(plume);
    if (ctx.registerFountain && fx < 0) ctx.registerFountain(w);
    // Curved stone seating steps on one side of the larger pool
    for (let ring = 0; fx < 0 && ring < 3; ring++) {
      const inner = r + 0.9 + ring * 0.75;
      const seat = new THREE.RingGeometry(inner, inner + 0.6, 20, 1, Math.PI * 0.65, Math.PI * 0.7);
      for (const h of [0.2, 0.32 + ring * 0.12]) {
        addMesh(group, seat.clone().rotateX(-Math.PI / 2), stoneCream, fx, h, 0, false);
      }
      const riser = new THREE.CylinderGeometry(inner, inner, 0.32 + ring * 0.12, 20, 1, true, Math.PI * 1.15, Math.PI * 0.7);
      addMesh(group, riser, stoneCream, fx, (0.32 + ring * 0.12) / 2, 0, false);
    }
  }

  // The seating curves around the west side of the larger pool
  for (let i = -2; i <= 2; i++) {
    const turn = (i / 5) * Math.PI * 0.7;
    const [x, z] = [cx - 22 - Math.cos(turn) * 6.3, cz - Math.sin(turn) * 6.3];
    ctx.colliders.push({ minX: x - 1.15, maxX: x + 1.15, minZ: z - 1.5, maxZ: z + 1.5, rotY: -turn, label: 'Forum oturma basamakları' });
  }

  // Monumental illuminated FORUM MERSİN signs facing GMK, South & Muğdat Camii
  const forumSignMat = new THREE.MeshStandardMaterial({
    map: createMonumentSignTexture('FORUM MERSİN', 'ALIŞVERİŞ & YAŞAM MERKEZİ', '#dda548', '#2f3f73', '#3f9f5b'),
    roughness: 0.4,
  });

  for (const [sx, sz, ry] of [
    [0, -28.0, Math.PI],
    [0, 28.0, 0],
    [47.5, 4.0, Math.PI / 2],
  ] as const) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(14.8, 3.3, 0.6), stoneTerra);
    pylon.position.set(sx, 7.6, sz);
    pylon.rotation.y = ry;
    pylon.castShadow = true;
    group.add(pylon);
    for (const localX of [-6.25, 6.25]) {
      const postX = sx + Math.cos(ry) * localX;
      const postZ = sz - Math.sin(ry) * localX;
      const support = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.0, 0.65), stoneTerra);
      support.name = 'forum-sign-support';
      support.position.set(postX, 3.0, postZ);
      support.rotation.y = ry;
      support.castShadow = true;
      group.add(support);
      const footing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.35, 1.05), stoneTerra);
      footing.position.set(postX, 0.175, postZ);
      footing.rotation.y = ry;
      group.add(footing);
      addBoxCollider(ctx, cx + postX, cz + postZ, 1.05, 1.05, 'Forum tabela ayağı');
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 2.85), forumSignMat);
    face.position.set(sx + Math.sin(ry) * 0.34, 7.6, sz + Math.cos(ry) * 0.34);
    face.rotation.y = ry;
    group.add(face);
  }

  // --- Extra detail: cafe terraces, banners, canopy, roof plant ---
  const umbrellaMats = [0xb84226, 0x1b4f61, 0xe8dcc4].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide })
  );
  for (const [tx, tz] of [[-36, -6], [-14, 6], [14, -6], [36, 6], [-36, 7], [22, -7]] as const) {
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 14), stoneCream);
    table.position.set(tx, 0.95, tz);
    group.add(table);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), darkSteelMat);
    pole.position.set(tx, 1.5, tz);
    group.add(pole);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.9, 0.55, 10),
      umbrellaMats[Math.abs(tx + tz) % umbrellaMats.length]
    );
    canopy.position.set(tx, 2.75, tz);
    canopy.castShadow = true;
    group.add(canopy);
    for (let ci = 0; ci < 4; ci++) {
      const a = (ci / 4) * Math.PI * 2 + tx;
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.5), stoneTerra);
      chair.position.set(tx + Math.cos(a) * 1.35, 0.55, tz + Math.sin(a) * 1.35);
      group.add(chair);
    }
    addBoxCollider(ctx, cx + tx, cz + tz, 3.1, 3.1, 'Forum kafe masası');
  }
  // Vertical promo banners on both wings
  const bannerTex = createSignTexture('FORUM', 'MERSİN', '#2f4fa0', '#fff8ee', '#3f9f5b');
  const bannerMat = twoSidedSign(bannerTex, 0.7);
  for (const bx of [-44, -22, 22, 44]) {
    for (const bz of [-9.4, 9.4]) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 6.4), bannerMat);
      banner.position.set(bx, 6.4, bz);
      banner.rotation.y = bz > 0 ? Math.PI : 0;
      group.add(banner);
    }
  }
  // Glass entrance canopy on the GMK (south) side
  const canopyGlass = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.18, 5),
    new THREE.MeshPhysicalMaterial({
      color: 0x4a7d96, roughness: 0.12, metalness: 0.3,
      transparent: true, opacity: 0.65, clearcoat: 1,
    })
  );
  canopyGlass.position.set(0, 5.1, 28.6);
  canopyGlass.rotation.x = 0.1;
  group.add(canopyGlass);
  for (const px of [-8, -2.7, 2.7, 8]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 8), darkSteelMat);
    post.position.set(px, 2.5, 30.6);
    group.add(post);
    addBoxCollider(ctx, cx + px, cz + 30.6, 0.3, 0.3, 'Forum giriş saçağı');
  }
  // Palm planters flanking the promenade
  for (const px of [-44, -37, 37, 44]) {
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.8, 12), stoneTerra);
    planter.position.set(px, 0.6, 0);
    group.add(planter);
    addBoxCollider(ctx, cx + px, cz, 3.1, 3.1, 'Forum palmiye saksısı');
    group.add(buildTree('date-palm', px, 0.8, 0, { colliderAt: { x: cx + px, z: cz } }));
  }

  scene.add(group);

  addBoxCollider(ctx, cx, cz - 17.4, 88, 17.8, 'Forum Mersin North Wing', '#cf7b56');
  addBoxCollider(ctx, cx, cz + 17.4, 88, 17.8, 'Forum Mersin South Wing', '#cf7b56');
  addBoxCollider(ctx, cx - 22, cz, 8.8, 8.8, 'Forum Fountain West');
  addBoxCollider(ctx, cx + 22, cz, 7.6, 7.6, 'Forum Fountain East');
  addBoxCollider(ctx, cx + towerX, cz + towerZ, 6.8, 6.8, 'Forum Mersin Kulesi');
}
