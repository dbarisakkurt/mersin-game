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

/** Chain-link style fence around a sports court, with a gate gap in the side at -Z or, with `gateSide` 1, at +Z. */
export function buildCourtFence(
  scene: THREE.Object3D,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  height: number,
  colliders: BoxCollider[],
  label: string,
  gateSide: 1 | -1 = -1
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
  const [gateZ, backZ] = [cz + (gateSide * depth) / 2, cz - (gateSide * depth) / 2];
  const sides: Array<{ x: number; z: number; len: number; rotY: number }> = [
    // This side in two halves, leaving the gate open
    { x: cx - width / 4 - gateHalf / 2, z: gateZ, len: width / 2 - gateHalf, rotY: 0 },
    { x: cx + width / 4 + gateHalf / 2, z: gateZ, len: width / 2 - gateHalf, rotY: 0 },
    { x: cx, z: backZ, len: width, rotY: 0 },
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
  // Perimeter colliders (gate left open)
  const t = 0.25;
  colliders.push(
    { minX: cx - width / 2, maxX: cx - gateHalf, minZ: gateZ - t, maxZ: gateZ + t, label },
    { minX: cx + gateHalf, maxX: cx + width / 2, minZ: gateZ - t, maxZ: gateZ + t, label },
    { minX: cx - width / 2, maxX: cx + width / 2, minZ: backZ - t, maxZ: backZ + t, label },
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

/** Floor, lines and hoops of a basketball court, with the hoops at ±X. */
export function buildBasketballFloor(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders: BoxCollider[],
  color = 0x38618c
): void {
  const courtW = BASKETBALL_COURT_SIZE.width;
  const courtD = BASKETBALL_COURT_SIZE.depth;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(courtW, 0.14, courtD),
    new THREE.MeshStandardMaterial({ color, roughness: 0.88 })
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

  for (const side of [-1, 1] as const) buildBasketballHoop(scene, cx + side * (playW / 2 + 0.7), cz, side, colliders);
}

/** Pole, arm, backboard, rim and net at the `side` end of a court; the basket hangs towards the middle. */
export function buildBasketballHoop(scene: THREE.Object3D, baseX: number, cz: number, side: 1 | -1, colliders: BoxCollider[]): void {
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x333a40, roughness: 0.45, metalness: 0.65 });
  const hoop = new THREE.Group();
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

/** Outdoor basketball court (basketbol sahası) on the corniche. */
export function buildBasketballCourt(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  colliders: BoxCollider[]
): void {
  const { width: courtW, depth: courtD } = BASKETBALL_COURT_SIZE;
  buildBasketballFloor(scene, cx, cz, colliders);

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

export type PlaygroundVariant = 'corniche' | 'city';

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
