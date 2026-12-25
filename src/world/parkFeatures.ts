import * as THREE from 'three';
import { twoSidedSign } from './items/common';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BoxCollider } from '../types';
import { createSignTexture } from './textures';

/** Fenced ground of the courts. */
export const TENNIS_COURT_SIZE = { width: 38, depth: 19 } as const;
export const BASKETBALL_COURT_SIZE = { width: 30, depth: 17 } as const;

export function buildSailboat(hullColor: number): THREE.Group {
  const boat = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.52, metalness: 0.15 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 11.2), hullMat);
  hull.position.y = 0.75;
  hull.castShadow = true;
  boat.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.4, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1, 1, 0.45);
  bow.position.set(0, 0.75, 7.1);
  boat.add(bow);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.84, 0.14, 11.24),
    new THREE.MeshStandardMaterial({ color: 0xf5f1e8, roughness: 0.45 })
  );
  stripe.position.y = 1.42;
  boat.add(stripe);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.2, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xebe3d4, roughness: 0.6 })
  );
  cabin.position.set(0, 1.6, -1.5);
  cabin.castShadow = true;
  boat.add(cabin);
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.35, metalness: 0.65 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 13.5, 10), mastMat);
  mast.position.set(0, 7.5, 0.8);
  mast.castShadow = true;
  boat.add(mast);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7.2, 8), mastMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 2.4, -2.4);
  boat.add(boom);
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xf8f4eb,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const mainSail = new THREE.Mesh(new THREE.ConeGeometry(3.5, 10.2, 2), sailMat);
  mainSail.position.set(0.2, 7.0, -1.6);
  mainSail.rotation.x = 0.12;
  mainSail.scale.set(0.14, 1, 1);
  boat.add(mainSail);
  const jibSail = new THREE.Mesh(new THREE.ConeGeometry(2.4, 8.8, 2), sailMat);
  jibSail.position.set(-0.3, 6.8, 3.4);
  jibSail.rotation.x = -0.18;
  jibSail.scale.set(0.12, 1, 1);
  boat.add(jibSail);
  return boat;
}



/** Chain-link style fence around a sports court, with a gate gap on one side. */
export function buildCourtFence(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  height: number,
  colliders: BoxCollider[],
  label: string
): void {
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3c4247, roughness: 0.5, metalness: 0.6 });
  const meshMat = new THREE.MeshStandardMaterial({
    color: 0x9fb4ba,
    roughness: 0.4,
    metalness: 0.5,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
  });
  const gateHalf = 2;
  const sides: Array<{ x: number; z: number; len: number; rotY: number }> = [
    // North side in two halves, leaving the gate open
    { x: cx - width / 4 - gateHalf / 2, z: cz - depth / 2, len: width / 2 - gateHalf, rotY: 0 },
    { x: cx + width / 4 + gateHalf / 2, z: cz - depth / 2, len: width / 2 - gateHalf, rotY: 0 },
    { x: cx, z: cz + depth / 2, len: width, rotY: 0 },
    { x: cx - width / 2, z: cz, len: depth, rotY: Math.PI / 2 },
    { x: cx + width / 2, z: cz, len: depth, rotY: Math.PI / 2 },
  ];
  for (const side of sides) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(side.len, height), meshMat);
    panel.position.set(side.x, height / 2 + 0.12, side.z);
    panel.rotation.y = side.rotY;
    scene.add(panel);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(side.len, 0.07, 0.07), postMat);
    rail.position.set(side.x, height + 0.12, side.z);
    rail.rotation.y = side.rotY;
    scene.add(rail);
    const postCount = Math.max(2, Math.round(side.len / 6));
    for (let i = 0; i <= postCount; i++) {
      const t = -side.len / 2 + (side.len / postCount) * i;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, height + 0.15, 6), postMat);
      post.position.set(
        side.x + (side.rotY === 0 ? t : 0),
        (height + 0.15) / 2 + 0.1,
        side.z + (side.rotY === 0 ? 0 : t)
      );
      scene.add(post);
    }
  }
  // Perimeter colliders (gate left open in the middle of the north side)
  const t = 0.25;
  colliders.push(
    { minX: cx - width / 2, maxX: cx - gateHalf, minZ: cz - depth / 2 - t, maxZ: cz - depth / 2 + t, label },
    { minX: cx + gateHalf, maxX: cx + width / 2, minZ: cz - depth / 2 - t, maxZ: cz - depth / 2 + t, label },
    { minX: cx - width / 2, maxX: cx + width / 2, minZ: cz + depth / 2 - t, maxZ: cz + depth / 2 + t, label },
    { minX: cx - width / 2 - t, maxX: cx - width / 2 + t, minZ: cz - depth / 2, maxZ: cz + depth / 2, label },
    { minX: cx + width / 2 - t, maxX: cx + width / 2 + t, minZ: cz - depth / 2, maxZ: cz + depth / 2, label }
  );
}



export function flatLine(
  scene: THREE.Object3D,
  x: number,
  z: number,
  w: number,
  d: number,
  mat: THREE.Material,
  y = 0.2
): void {
  const line = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  line.rotation.x = -Math.PI / 2;
  line.position.set(x, y, z);
  scene.add(line);
}



/** Hard tennis court (tenis kortu) on the Kültür Park corniche. */
export function buildTennisCourt(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders: BoxCollider[]
): void {
  const courtW = TENNIS_COURT_SIZE.width;
  const courtD = TENNIS_COURT_SIZE.depth;
  // Green surround + blue playing area, as on Turkish municipal courts
  const surround = new THREE.Mesh(
    new THREE.BoxGeometry(courtW, 0.14, courtD),
    new THREE.MeshStandardMaterial({ color: 0x3e7d4e, roughness: 0.9 })
  );
  surround.position.set(cx, 0.1, cz);
  surround.receiveShadow = true;
  scene.add(surround);
  const play = new THREE.Mesh(
    new THREE.BoxGeometry(27, 0.16, 12.5),
    new THREE.MeshStandardMaterial({ color: 0x2e6da8, roughness: 0.85 })
  );
  play.position.set(cx, 0.11, cz);
  play.receiveShadow = true;
  scene.add(play);

  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xf7f4ec,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const baseX = 11.9; // half of 23.77 m baseline-to-baseline
  const doublesZ = 5.5;
  const singlesZ = 4.1;
  const serviceX = 6.4;
  // Baselines + doubles/singles sidelines
  flatLine(scene, cx - baseX, cz, 0.16, doublesZ * 2, lineMat);
  flatLine(scene, cx + baseX, cz, 0.16, doublesZ * 2, lineMat);
  for (const side of [-1, 1]) {
    flatLine(scene, cx, cz + side * doublesZ, baseX * 2, 0.13, lineMat);
    flatLine(scene, cx, cz + side * singlesZ, baseX * 2, 0.11, lineMat);
    // Service lines
    flatLine(scene, cx + side * serviceX, cz, 0.12, singlesZ * 2, lineMat);
  }
  // Centre service line + centre marks
  flatLine(scene, cx, cz, serviceX * 2, 0.11, lineMat);
  flatLine(scene, cx - baseX + 0.3, cz, 0.6, 0.13, lineMat);
  flatLine(scene, cx + baseX - 0.3, cz, 0.6, 0.13, lineMat);

  // Net with white top tape and posts
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2e3438, roughness: 0.5, metalness: 0.6 });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.25, 8), postMat);
    post.position.set(cx, 0.75, cz + side * (doublesZ + 0.9));
    post.castShadow = true;
    scene.add(post);
  }
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry((doublesZ + 0.9) * 2, 0.95),
    new THREE.MeshStandardMaterial({
      color: 0x1c2428,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      roughness: 0.8,
    })
  );
  net.rotation.y = Math.PI / 2;
  net.position.set(cx, 0.68, cz);
  scene.add(net);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, (doublesZ + 0.9) * 2), lineMat);
  tape.position.set(cx, 1.18, cz);
  scene.add(tape);

  // Umpire chair + bench
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x274b63, roughness: 0.6 });
  const chair = new THREE.Group();
  chair.position.set(cx, 0.14, cz - doublesZ - 2.6);
  for (const lx of [-0.4, 0.4]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 0.08), chairMat);
    leg.position.set(lx, 1.05, 0);
    chair.add(leg);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.7), chairMat);
  seat.position.y = 2.12;
  chair.add(seat);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.7, 0.08), chairMat);
  chairBack.position.set(0, 2.5, -0.32);
  chair.add(chairBack);
  scene.add(chair);

  // Benches, ball basket, scoreboard, floodlights
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  for (const bx of [-9, 9]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.65), benchMat);
    bench.position.set(cx + bx, 0.62, cz - courtD / 2 + 1.6);
    bench.castShadow = true;
    scene.add(bench);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 0.1), benchMat);
    back.position.set(cx + bx, 1.0, cz - courtD / 2 + 1.28);
    scene.add(back);
  }
  const basket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.42, 0.8, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3a4a56, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide })
  );
  basket.position.set(cx + 2.2, 0.55, cz - doublesZ - 2.4);
  scene.add(basket);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xc6d92e, roughness: 0.85 });
  for (let i = 0; i < 7; i++) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 9, 7), ballMat);
    ball.position.set(cx + 2.2 + Math.sin(i * 2.4) * 0.3, 0.98 + (i % 2) * 0.16, cz - doublesZ - 2.4 + Math.cos(i * 2.4) * 0.3);
    scene.add(ball);
  }
  for (const [fx, fz] of [[-courtW / 2 + 1, -courtD / 2 + 1], [courtW / 2 - 1, -courtD / 2 + 1], [-courtW / 2 + 1, courtD / 2 - 1], [courtW / 2 - 1, courtD / 2 - 1]] as const) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 7.5, 7), chairMat);
    pole.position.set(cx + fx, 3.75, cz + fz);
    pole.castShadow = true;
    scene.add(pole);
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.55, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffdf9e, emissiveIntensity: 0.55 })
    );
    head.position.set(cx + fx, 7.6, cz + fz);
    head.lookAt(cx, 0, cz);
    scene.add(head);
  }
  const scoreTex = createSignTexture('TENİS', 'KÜLTÜR PARK KORTU', '#1e5c3a', '#ffffff', '#c6d92e');
  const score = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.5), twoSidedSign(scoreTex, 0.5));
  score.position.set(cx, 2.6, cz + courtD / 2 - 0.4);
  scene.add(score);

  buildCourtFence(scene, cx, cz, courtW, courtD, 3.2, colliders, 'tennisCourt');
}



/** Outdoor basketball court (basketbol sahası) on the corniche. */
export function buildBasketballCourt(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders: BoxCollider[]
): void {
  const courtW = BASKETBALL_COURT_SIZE.width;
  const courtD = BASKETBALL_COURT_SIZE.depth;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(courtW, 0.14, courtD),
    new THREE.MeshStandardMaterial({ color: 0x38618c, roughness: 0.88 })
  );
  slab.position.set(cx, 0.1, cz);
  slab.receiveShadow = true;
  scene.add(slab);
  // Terracotta key areas
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xb45a38, roughness: 0.88 });
  for (const side of [-1, 1]) {
    const key = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.155, 4.9), keyMat);
    key.position.set(cx + side * (courtW / 2 - 2.9 - 1.2), 0.105, cz);
    scene.add(key);
  }

  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xf7f4ec,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const playW = courtW - 2.4;
  const playD = courtD - 2.4;
  // Boundary + halfway line
  flatLine(scene, cx, cz - playD / 2, playW, 0.14, lineMat);
  flatLine(scene, cx, cz + playD / 2, playW, 0.14, lineMat);
  flatLine(scene, cx - playW / 2, cz, 0.14, playD, lineMat);
  flatLine(scene, cx + playW / 2, cz, 0.14, playD, lineMat);
  flatLine(scene, cx, cz, 0.14, playD, lineMat);
  // Centre circle + free-throw circles
  const circle = (x: number, r: number): void => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.08, r, 40), lineMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.2, cz);
    scene.add(ring);
  };
  circle(cx, 1.8);
  circle(cx - playW / 2 + 5.8, 1.8);
  circle(cx + playW / 2 - 5.8, 1.8);
  // Three-point arcs (approximated with flat torus segments)
  for (const side of [-1, 1]) {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(6.25, 0.07, 4, 36, Math.PI),
      lineMat
    );
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    arc.scale.z = 0.25;
    arc.position.set(cx + side * (playW / 2 - 1.6), 0.195, cz);
    scene.add(arc);
  }

  // Hoops: pole, arm, backboard, rim and net
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x333a40, roughness: 0.45, metalness: 0.65 });
  for (const side of [-1, 1]) {
    const hoop = new THREE.Group();
    const baseX = cx + side * (playW / 2 + 0.7);
    hoop.position.set(baseX, 0.14, cz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.9, 8), steelMat);
    pole.position.y = 1.95;
    pole.castShadow = true;
    hoop.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), steelMat);
    arm.position.set(-side * 0.7, 3.78, 0);
    hoop.add(arm);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 1.05, 1.8),
      new THREE.MeshStandardMaterial({
        color: 0xeef2f2,
        roughness: 0.25,
        transparent: true,
        opacity: 0.92,
      })
    );
    board.position.set(-side * 1.42, 3.45, 0);
    board.castShadow = true;
    hoop.add(board);
    const boardSquare = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.5, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xd9532b, roughness: 0.6 })
    );
    boardSquare.position.set(-side * 1.48, 3.28, 0);
    hoop.add(boardSquare);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.025, 6, 18),
      new THREE.MeshStandardMaterial({ color: 0xd9532b, roughness: 0.45, metalness: 0.5 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(-side * 1.78, 3.05, 0);
    hoop.add(rim);
    const net = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.15, 0.42, 10, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xf2f0e8,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        roughness: 0.9,
      })
    );
    net.position.set(-side * 1.78, 2.83, 0);
    hoop.add(net);
    scene.add(hoop);
    colliders.push({
      minX: baseX - 0.25,
      maxX: baseX + 0.25,
      minZ: cz - 0.25,
      maxZ: cz + 0.25,
      label: 'basketballHoop',
    });
  }

  // Benches, spare balls, scoreboard, floodlights
  const benchMatB = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  for (const bx of [-8, 0, 8]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 0.65), benchMatB);
    bench.position.set(cx + bx, 0.62, cz + courtD / 2 - 1.5);
    bench.castShadow = true;
    scene.add(bench);
  }
  const bballMat = new THREE.MeshStandardMaterial({ color: 0xd96c2c, roughness: 0.8 });
  for (const [bx, bz] of [[-3, 3], [4.5, -4], [11, 2.5]] as const) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 9), bballMat);
    ball.position.set(cx + bx, 0.5, cz + bz);
    ball.castShadow = true;
    scene.add(ball);
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 6, 20), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.8 }));
    seam.position.copy(ball.position);
    seam.rotation.x = Math.PI / 2.4;
    scene.add(seam);
  }
  const floodMat = new THREE.MeshStandardMaterial({ color: 0x274b63, roughness: 0.6 });
  for (const [fx, fz] of [[-courtW / 2 + 1, -courtD / 2 + 1], [courtW / 2 - 1, -courtD / 2 + 1], [-courtW / 2 + 1, courtD / 2 - 1], [courtW / 2 - 1, courtD / 2 - 1]] as const) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 8.5, 7), floodMat);
    pole.position.set(cx + fx, 4.25, cz + fz);
    pole.castShadow = true;
    scene.add(pole);
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.6, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffdf9e, emissiveIntensity: 0.55 })
    );
    head.position.set(cx + fx, 8.6, cz + fz);
    head.lookAt(cx, 0, cz);
    scene.add(head);
  }
  const scoreTexB = createSignTexture('BASKETBOL', 'KÜLTÜR PARK SAHASI', '#8c3a12', '#ffffff', '#f4c65c');
  const scoreB = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.6), twoSidedSign(scoreTexB, 0.5));
  scoreB.position.set(cx, 2.8, cz - courtD / 2 + 0.4);
  scene.add(scoreB);

  buildCourtFence(scene, cx, cz, courtW, courtD, 3.0, colliders, 'basketballCourt');
}




function collapseByMaterial(group: THREE.Group, allowShadows = true): void {
  group.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map<
    string,
    { mat: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[] }
  >();
  const originals: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || Array.isArray(obj.material)) return;
    if (!(obj.material instanceof THREE.MeshStandardMaterial)) return;
    const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) {
      const count = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse, obj.matrixWorld);
    geo.applyMatrix4(matrix);
    const cast = allowShadows && obj.castShadow;
    const key = [obj.material.uuid, cast ? 1 : 0, obj.receiveShadow ? 1 : 0].join('|');
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { mat: obj.material, cast, receive: obj.receiveShadow, geos: [] };
      buckets.set(key, bucket);
    }
    bucket.geos.push(geo);
    originals.push(obj);
  });
  for (const obj of originals) obj.parent?.remove(obj);
  for (const bucket of buckets.values()) {
    const merged = mergeGeometries(bucket.geos, false);
    bucket.geos.forEach((geo) => geo.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, bucket.mat);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    group.add(mesh);
  }
}


function collapseVertexColored(group: THREE.Group): void {
  group.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const geos: THREE.BufferGeometry[] = [];
  const originals: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || Array.isArray(obj.material)) return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || mat.map) return;
    const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) {
      const count = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = mat.color.r;
      colors[i * 3 + 1] = mat.color.g;
      colors[i * 3 + 2] = mat.color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse, obj.matrixWorld);
    geo.applyMatrix4(matrix);
    geos.push(geo);
    originals.push(obj);
  });
  for (const obj of originals) obj.parent?.remove(obj);
  const merged = mergeGeometries(geos, false);
  geos.forEach((geo) => geo.dispose());
  if (!merged) return;
  const mesh = new THREE.Mesh(
    merged,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.08 })
  );
  mesh.receiveShadow = true;
  group.add(mesh);
}

function partBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function partCylinder(
  parent: THREE.Object3D,
  rTop: number,
  rBottom: number,
  h: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  segments = 10
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export type PlaygroundVariant = 'corniche' | 'city';

function buildLegacyPlayground(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders: BoxCollider[],
  variant: PlaygroundVariant,
  baseY = 0.12
): THREE.Group {
  const group = new THREE.Group();
  group.name = `playground-${variant}`;
  group.position.set(cx, baseY, cz);

  const padMat = new THREE.MeshStandardMaterial({
    color: variant === 'corniche' ? 0xb7563b : 0x3f7d6b,
    roughness: 0.92,
  });
  const borderMat = new THREE.MeshStandardMaterial({ color: 0xf2e9d8, roughness: 0.8 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3c4247, roughness: 0.45, metalness: 0.6 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd9532b, roughness: 0.6 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2e6da8, roughness: 0.6 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.62 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x3e7d4e, roughness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe4cf9a, roughness: 0.95 });
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.4, metalness: 0.7 });

  partBox(group, 22, 0.08, 12, padMat, 0, 0.04, 0, false);
  for (const side of [-1, 1]) {
    partBox(group, 21.4, 0.025, 0.22, borderMat, 0, 0.086, side * 5.65, false);
    partBox(group, 0.22, 0.025, 11.3, borderMat, side * 10.7, 0.086, 0, false);
  }

  // Swings
  const swingCenterX = -4;
  for (const ex of [-8, 0]) {
    for (const side of [-1, 1]) {
      const leg = partCylinder(group, 0.075, 0.085, 2.72, frameMat, ex, 1.32, side * 0.28, 8);
      leg.rotation.x = side > 0 ? -0.22 : 0.22;
    }
  }
  const topBar = partCylinder(group, 0.075, 0.075, 8.5, frameMat, swingCenterX, 2.62, 0, 10);
  topBar.rotation.z = Math.PI / 2;
  const seatMats = [redMat, blueMat, yellowMat];
  for (let i = 0; i < 3; i++) {
    const sx = swingCenterX + (i - 1) * 2.2;
    for (const side of [-1, 1]) {
      partBox(group, 0.035, 1.8, 0.035, chainMat, sx + side * 0.3, 1.68, 0, false);
    }
    partBox(group, 0.82, 0.08, 0.34, seatMats[i], sx, 0.76, 0.05);
  }
  colliders.push(
    { minX: cx - 8.25, maxX: cx - 7.75, minZ: cz - 0.55, maxZ: cz + 0.55, label: 'playground swing frame' },
    { minX: cx - 0.25, maxX: cx + 0.25, minZ: cz - 0.55, maxZ: cz + 0.55, label: 'playground swing frame' }
  );

  // Slide tower with pyramid roof and chute
  for (const [px, pz] of [[6.25, -3.25], [7.75, -3.25], [6.25, -1.75], [7.75, -1.75]] as const) {
    partCylinder(group, 0.07, 0.08, 1.7, frameMat, px, 0.85, pz, 8);
  }
  partBox(group, 1.8, 0.14, 1.8, yellowMat, 7, 1.64, -2.5);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.95, 4), redMat);
  roof.position.set(7, 2.56, -2.5);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);
  for (let rung = 0; rung < 4; rung++) {
    partBox(group, 0.95, 0.07, 0.1, frameMat, 7, 0.35 + rung * 0.38, -1.72, false);
  }
  const slide = new THREE.Group();
  slide.position.set(7, 0.94, 0.55);
  slide.rotation.x = 0.27;
  partBox(slide, 1.15, 0.08, 4.9, blueMat, 0, 0, 0);
  for (const side of [-1, 1]) {
    partBox(slide, 0.07, 0.24, 4.9, yellowMat, side * 0.6, 0.15, 0);
  }
  partBox(slide, 1.15, 0.05, 0.4, yellowMat, 0, 0.035, 2.32, false);
  group.add(slide);
  colliders.push({ minX: cx + 6.05, maxX: cx + 7.95, minZ: cz - 3.45, maxZ: cz - 1.55, label: 'playground slide tower' });

  // Seesaw
  partCylinder(group, 0.1, 0.28, 0.62, redMat, 0, 0.31, 3.25, 10);
  const plank = partBox(group, 4.2, 0.14, 0.48, greenMat, 0, 0.7, 3.25);
  plank.rotation.z = 0.1;
  for (const side of [-1, 1]) {
    partCylinder(group, 0.035, 0.035, 0.55, frameMat, side * 1.55, 0.98, 3.25, 6);
    partBox(group, 0.05, 0.05, 0.75, frameMat, side * 1.55, 1.25, 3.25, false);
  }
  colliders.push({ minX: cx - 0.35, maxX: cx + 0.35, minZ: cz + 2.9, maxZ: cz + 3.6, label: 'playground seesaw' });

  // Sandbox
  const sbX = -6.6;
  const sbZ = 3.1;
  partBox(group, 3.4, 0.18, 2.4, woodMat, sbX, 0.18, sbZ);
  partBox(group, 3.0, 0.08, 2.0, sandMat, sbX, 0.29, sbZ, false);
  partBox(group, 0.5, 0.12, 0.32, blueMat, sbX + 0.5, 0.39, sbZ - 0.2, false);
  partCylinder(group, 0.04, 0.04, 0.7, yellowMat, sbX - 0.7, 0.58, sbZ + 0.3, 6);

  // Spring riders
  for (const [rx, mat] of [[8.7, yellowMat], [-9.2, redMat]] as const) {
    const rz = 2.7;
    partCylinder(group, 0.16, 0.2, 0.12, frameMat, rx, 0.22, rz, 10);
    partCylinder(group, 0.07, 0.07, 0.48, chainMat, rx, 0.5, rz, 8);
    const seat = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), mat);
    seat.position.set(rx, 0.92, rz);
    seat.scale.set(1.1, 0.85, 1.45);
    seat.castShadow = true;
    group.add(seat);
    partCylinder(group, 0.04, 0.04, 0.5, mat, rx, 1.2, rz - 0.28, 6).rotation.x = Math.PI / 2;
    colliders.push({ minX: cx + rx - 0.35, maxX: cx + rx + 0.35, minZ: cz + rz - 0.45, maxZ: cz + rz + 0.45, label: 'playground spring rider' });
  }

  // Parent bench + entrance sign
  partBox(group, 2.4, 0.12, 0.62, woodMat, -9.1, 0.62, -4.9);
  partBox(group, 2.4, 0.5, 0.09, woodMat, -9.1, 0.96, -4.62);
  for (const lx of [-1, 1]) {
    partBox(group, 0.1, 0.46, 0.52, frameMat, -9.1 + lx, 0.35, -4.9, false);
  }
  const signMat = new THREE.MeshStandardMaterial({
    map: createSignTexture(
      variant === 'city' ? 'GÜVENEVLER PARKI' : 'KÜLTÜR PARK',
      'ÇOCUK PARKI • OYUN ALANI',
      '#1d5262',
      '#ffffff',
      '#f2c14e'
    ),
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    partCylinder(group, 0.06, 0.07, 2.35, frameMat, side * 1.65, 1.18, -5.45, 8);
  }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.0), signMat);
  board.position.set(0, 2.35, -5.45);
  group.add(board);

  collapseVertexColored(group);
  scene.add(group);
  return group;
}

export interface SeagullFlock {
  group: THREE.Group;
  update(time: number): void;
}

export function buildSeagullFlock(): SeagullFlock {
  const group = new THREE.Group();
  group.name = 'seagull-flock';
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.75 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x9ca6ac, roughness: 0.8, side: THREE.DoubleSide });

  const paths: Array<[number, number, number, number, number]> = [
    [-420, 80, 38, 15, 0.12],
    [-260, 120, 30, 13, 0.15],
    [-90, 70, 44, 18, 0.11],
    [90, 130, 36, 16, 0.14],
    [260, 90, 40, 20, 0.1],
    [430, 150, 34, 14, 0.16],
    [600, 120, 30, 17, 0.13],
    [720, 175, 38, 22, 0.09],
    [800, 120, 28, 15, 0.18],
    [520, 60, 25, 24, 0.12],
  ];
  const gulls: Array<{
    bird: THREE.Group;
    wings: THREE.Group;
    cx: number;
    cz: number;
    radius: number;
    baseY: number;
    speed: number;
    phase: number;
  }> = [];

  for (let i = 0; i < paths.length; i++) {
    const [cx, cz, radius, baseY, speed] = paths[i];
    const bird = new THREE.Group();
    bird.rotation.order = 'YXZ';
    const bodyGeo = mergeGeometries(
      [
        new THREE.SphereGeometry(0.24, 8, 6).scale(0.9, 0.75, 2.2),
        new THREE.SphereGeometry(0.15, 8, 6).translate(0, 0.08, 0.44),
        new THREE.ConeGeometry(0.055, 0.2, 6).rotateX(Math.PI / 2).translate(0, 0.06, 0.63),
        new THREE.ConeGeometry(0.16, 0.42, 4).rotateX(-Math.PI / 2).scale(1, 1, 0.5).translate(0, 0.02, -0.58),
      ],
      false
    );
    if (bodyGeo) bird.add(new THREE.Mesh(bodyGeo, bodyMat));
    const wings = new THREE.Group();
    wings.position.set(0, 0.08, 0.02);
    const wingParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      wingParts.push(
        new THREE.BoxGeometry(0.86, 0.035, 0.36).translate(side * 0.59, 0, 0),
        new THREE.BoxGeometry(0.48, 0.032, 0.25).translate(side * 1.18, 0, -0.05)
      );
    }
    const wingGeo = mergeGeometries(wingParts, false);
    wingParts.forEach((g) => g.dispose());
    if (wingGeo) wings.add(new THREE.Mesh(wingGeo, wingMat));
    bird.add(wings);
    bird.scale.setScalar(1.35 + (i % 3) * 0.16);
    group.add(bird);
    gulls.push({
      bird,
      wings,
      cx,
      cz,
      radius,
      baseY,
      speed,
      phase: i * 1.37,
    });
  }

  const update = (time: number): void => {
    for (const g of gulls) {
      const angle = time * g.speed + g.phase;
      const x = g.cx + Math.cos(angle) * g.radius;
      const z = g.cz + Math.sin(angle) * g.radius * 0.72;
      const y = g.baseY + Math.sin(time * 0.75 + g.phase) * 1.6;
      g.bird.position.set(x, y, z);
      const dx = -Math.sin(angle);
      const dz = Math.cos(angle) * 0.72;
      g.bird.rotation.y = Math.atan2(dx, dz);
      g.bird.rotation.z = Math.cos(angle) * 0.22;
      const flap = Math.sin(time * 6.4 + g.phase);
      g.wings.scale.x = 0.58 + 0.42 * flap;
    }
  };
  update(0);
  return { group, update };
}

function buildLegacyGasStation(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders: BoxCollider[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'gas-station';
  group.position.set(cx, 0, cz);

  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x4b4f53, roughness: 0.94 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x55595d, roughness: 0.94 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.7 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x1f6b3a, roughness: 0.55 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc8392b, roughness: 0.55 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa2a7, roughness: 0.4, metalness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.55, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x223845, roughness: 0.16, metalness: 0.55 });
  const yellowPaint = new THREE.MeshStandardMaterial({ color: 0xe8c23d, roughness: 0.7 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.75 });

  partBox(group, 36, 0.08, 40, asphaltMat, 0, 0.04, 0, false).receiveShadow = true;
  partBox(group, 12, 0.02, 14.5, apronMat, 0, 0.155, 27.5, false);
  for (const side of [-1, 1]) {
    const edge = partBox(group, 0.22, 0.012, 14, lineMat, side * 4.8, 0.17, 27.5, false);
    edge.receiveShadow = false;
  }
  partBox(group, 0.24, 0.012, 12, yellowPaint, 0, 0.17, 27.5, false);

  const canopy = new THREE.Group();
  canopy.position.set(0, 0, 2);
  partBox(canopy, 27, 0.42, 15.5, whiteMat, 0, 5.35, 0);
  partBox(canopy, 27.4, 0.78, 15.9, greenMat, 0, 5.0, 0);
  partBox(canopy, 27.5, 0.12, 16, redMat, 0, 5.45, 0, false);
  const fasciaTex = createSignTexture('MERSİN PETROL', 'AKARYAKIT • MARKET', '#1f6b3a', '#ffffff', '#f2c14e');
  const fasciaMat = twoSidedSign(fasciaTex, 0.45);
  const fascia = new THREE.Mesh(new THREE.PlaneGeometry(13, 0.62), fasciaMat);
  fascia.position.set(0, 5.0, 8.0);
  canopy.add(fascia);
  const fasciaBack = fascia.clone();
  fasciaBack.position.z = -8.0;
  fasciaBack.rotation.y = Math.PI;
  canopy.add(fasciaBack);
  for (const px of [-10.5, 10.5]) {
    for (const pz of [-5.6, 5.6]) {
      partCylinder(canopy, 0.24, 0.28, 4.8, steelMat, px, 2.4, pz, 12);
      partCylinder(canopy, 0.36, 0.42, 0.3, darkMat, px, 0.15, pz, 10);
    }
  }
  group.add(canopy);
  for (const px of [-10.5, 10.5]) {
    for (const pz of [-3.6, 7.6]) {
      colliders.push({
        minX: cx + px - 0.4,
        maxX: cx + px + 0.4,
        minZ: cz + pz - 0.4,
        maxZ: cz + pz + 0.4,
        label: 'gas station column',
      });
    }
  }

  for (const [ix, ixLabel] of [[-8, 'A'], [0, 'B'], [8, 'C']] as const) {
    partBox(group, 2.5, 0.16, 6.2, whiteMat, ix, 0.16, 2);
    partBox(group, 2.5, 0.02, 0.22, yellowPaint, ix, 0.25, 5.05, false);
    partBox(group, 2.5, 0.02, 0.22, yellowPaint, ix, 0.25, -1.05, false);
    for (const side of [-1, 1]) {
      const pz = 2 + side * 1.1;
      partBox(group, 0.95, 1.65, 0.68, whiteMat, ix + side * 0.55, 1.1, pz);
      partBox(group, 0.78, 0.44, 0.04, darkMat, ix + side * 0.55, 1.48, pz + side * 0.36, false);
      partBox(group, 0.56, 0.56, 0.03, greenMat, ix + side * 0.55, 0.94, pz + side * 0.36, false);
      partBox(group, 0.14, 0.42, 0.14, redMat, ix + side * 1.12, 1.25, pz, false);
      const hose = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 14, Math.PI * 1.25), darkMat);
      hose.position.set(ix + side * 1.1, 0.95, pz + 0.08);
      hose.rotation.z = side > 0 ? -0.6 : Math.PI + 0.6;
      group.add(hose);
    }
    colliders.push({
      minX: cx + ix - 1.25,
      maxX: cx + ix + 1.25,
      minZ: cz - 1.1,
      maxZ: cz + 5.1,
      label: `gas pump island ${ixLabel}`,
    });
  }

  const shopW = 23;
  const shopD = 8;
  const shopZ = -14.2;
  partBox(group, shopW, 3.9, shopD, whiteMat, 0, 1.95, shopZ);
  partBox(group, shopW + 0.3, 0.25, shopD + 0.3, greenMat, 0, 3.98, shopZ);
  partBox(group, shopW + 0.45, 0.42, shopD + 0.45, greenMat, 0, 3.78, shopZ);
  for (const wx of [-7.6, -3.2, 3.2, 7.6]) {
    partBox(group, 3.4, 1.75, 0.06, glassMat, wx, 1.95, shopZ + shopD / 2 + 0.035, false);
  }
  partBox(group, 2.2, 2.15, 0.07, glassMat, 0, 1.18, shopZ + shopD / 2 + 0.04, false);
  const shopSign = createSignTexture('PETROL MARKET', '24 SAAT AÇIK • KAHVE • ATIŞTIRMALIK', '#1f6b3a', '#ffffff', '#f2c14e');
  const shopBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 0.82),
    new THREE.MeshStandardMaterial({ map: shopSign, roughness: 0.5 })
  );
  shopBoard.position.set(0, 3.4, shopZ + shopD / 2 + 0.08);
  group.add(shopBoard);
  colliders.push({
    minX: cx - shopW / 2,
    maxX: cx + shopW / 2,
    minZ: cz + shopZ - shopD / 2,
    maxZ: cz + shopZ + shopD / 2,
    label: 'gas station market',
  });

  const totem = new THREE.Group();
  totem.position.set(-14.6, 0, 18.5);
  partBox(totem, 1.4, 0.4, 1.4, darkMat, 0, 0.2, 0);
  partBox(totem, 0.34, 4.8, 0.34, steelMat, 0, 2.6, 0);
  partBox(totem, 2.5, 2.9, 0.34, greenMat, 0, 5.1, 0);
  const totemTex = createSignTexture('MERSİN PETROL', '95  •  97  •  MOTORİN', '#1f6b3a', '#ffffff', '#f2c14e');
  const totemFaceMat = new THREE.MeshStandardMaterial({ map: totemTex, roughness: 0.45 });
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.65), totemFaceMat);
    face.position.set(0, 5.1, side * 0.18);
    face.rotation.y = side > 0 ? 0 : Math.PI;
    totem.add(face);
  }
  group.add(totem);
  colliders.push({
    minX: cx - 15.6,
    maxX: cx - 13.6,
    minZ: cz + 17.5,
    maxZ: cz + 19.5,
    label: 'gas station price totem',
  });

  partBox(group, 1.1, 1.65, 0.8, whiteMat, 15, 0.98, 13.5);
  partBox(group, 0.72, 0.62, 0.05, blueMatOrGreen(), 15, 1.45, 13.92, false);
  partBox(group, 0.8, 0.82, 0.8, greenMat, 15, 0.42, 15.2);
  colliders.push({
    minX: cx + 14.1,
    maxX: cx + 15.9,
    minZ: cz + 12.9,
    maxZ: cz + 15.8,
    label: 'gas station service unit',
  });

  collapseByMaterial(group, false);
  scene.add(group);
  return group;
}

function blueMatOrGreen(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x2e6da8, roughness: 0.55 });
}
