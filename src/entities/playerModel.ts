/** The body of the player, in the clothes and with the hair of a `Character`. */
import * as THREE from 'three';
import { HAIR_COLORS, LEG_COLORS, SHOE_COLORS, SKINS, TOP_COLORS, type Character } from '../systems/character';
import { browsGeometry, faceGeometry, headGeometry, mergePieces, moustacheGeometry, type Piece } from './people/head';

/** The joints that move. The figure looks along +Z, so its left is at +X. */
export interface PlayerModel {
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const tube = (top: number, bottom: number, h: number, y: number, sides = 14): THREE.BufferGeometry => new THREE.CylinderGeometry(top, bottom, h, sides).translate(0, y, 0);
const oval = (rx: number, ry: number, rz: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.SphereGeometry(1, 12, 9).scale(rx, ry, rz).translate(x, y, z);
/** A body is wider than it is deep. */
const flat = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => geometry.scale(1.12, 1, 0.72);
const SIDES = [-1, 1] as const;

const shade = (color: number, by: number): number => new THREE.Color(color).multiplyScalar(by).getHex();

/** Parts that move together are one mesh. */
function attach(parent: THREE.Object3D, material: THREE.Material, ...pieces: Piece[]): void {
  const mesh = new THREE.Mesh(mergePieces(...pieces), material);
  mesh.castShadow = true;
  parent.add(mesh);
}

interface Outfit {
  isWoman: boolean;
  skin: number;
  /** T-shirt, or the shirt worn open over a white one. */
  top: number;
  seam: number;
  open: boolean;
  legs: Character['legs'];
  cloth: number;
  shoes: number;
  soft: THREE.Material;
  smooth: THREE.Material;
}

function buildLeg(x: number, { legs, cloth, skin, shoes, soft, smooth, isWoman }: Outfit): { leg: THREE.Group; knee: THREE.Group } {
  const leg = new THREE.Group();
  leg.position.set(x, 0.88, 0);
  const slim = isWoman ? 0.92 : 1;
  const thigh = legs === 'skirt' ? skin : cloth;
  attach(leg, soft, [tube(0.096 * slim, 0.077 * slim, 0.45, -0.215), thigh]);
  if (legs === 'trousers') attach(leg, soft, [box(0.008, 0.4, 0.014, Math.sign(x) * 0.084 * slim, -0.2, 0), shade(cloth, 1.7)]);
  // Shorts are wider than the leg and end above the knee
  if (legs === 'shorts') attach(leg, soft, [tube(0.102 * slim, 0.1 * slim, 0.36, -0.17), cloth], [tube(0.101 * slim, 0.101 * slim, 0.025, -0.345), shade(cloth, 0.8)]);
  const shin = legs === 'trousers' ? cloth : skin;
  const knee = new THREE.Group();
  knee.position.y = -0.43;
  attach(knee, soft, [oval(0.077 * slim, 0.07, 0.077 * slim, 0, 0, 0), shin]);
  if (legs === 'trousers') attach(knee, soft, [tube(0.075 * slim, 0.061, 0.36, -0.18), shin], [tube(0.068, 0.068, 0.045, -0.35), shade(cloth, 1.35)]);
  else attach(knee, smooth, [tube(0.071 * slim, 0.045, 0.4, -0.19), skin], [oval(0.052 * slim, 0.1, 0.05, 0, -0.13, -0.026), skin], [tube(0.05, 0.05, 0.05, -0.35), 0xe8e4da]);
  // Boots with a shaft, toe cap, laces and a rubber sole
  attach(knee, smooth,
    [tube(0.058, 0.06, 0.1, -0.37), shoes],
    [box(0.104, 0.06, 0.15, 0, -0.4, 0.005), shoes], [oval(0.055, 0.044, 0.085, 0, -0.402, 0.095), shade(shoes, 1.12)],
    [box(0.114, 0.022, 0.265, 0, -0.438, 0.05), 0x17130f],
    ...[0.045, 0.068, 0.091].map((z): Piece => [box(0.056, 0.009, 0.01, 0, -0.366 - (z - 0.045) * 0.25, z), 0xc9b48c])
  );
  leg.add(knee);
  return { leg, knee };
}

function buildArm(side: 1 | -1, { isWoman, skin, top, seam, open, soft, smooth }: Outfit): { arm: THREE.Group; elbow: THREE.Group } {
  const arm = new THREE.Group();
  const slim = isWoman ? 0.88 : 1;
  arm.position.set(side * (isWoman ? 0.246 : 0.285), 1.46, 0);
  if (open) attach(arm, soft, [oval(0.074 * slim, 0.074, 0.074, 0, -0.005, 0), top], [tube(0.07 * slim, 0.06 * slim, 0.28, -0.14), top]);
  else {
    // Short sleeves with a hem, and the bare arm below
    attach(arm, soft, [oval(0.074 * slim, 0.074, 0.074, 0, -0.005, 0), top], [tube(0.073 * slim, 0.074 * slim, 0.17, -0.085), top], [tube(0.0755 * slim, 0.0755 * slim, 0.018, -0.165), seam]);
    attach(arm, smooth, [tube(0.06 * slim, 0.05 * slim, 0.18, -0.2), skin]);
  }
  const elbow = new THREE.Group();
  elbow.position.y = -0.28;
  if (open) attach(elbow, soft, [oval(0.06 * slim, 0.056, 0.06 * slim, 0, 0, 0), top], [tube(0.062 * slim, 0.059 * slim, 0.07, -0.035), top], [tube(0.065 * slim, 0.064 * slim, 0.035, -0.078), seam]);
  else attach(elbow, smooth, [oval(0.051 * slim, 0.05, 0.051 * slim, 0, 0, 0), skin], [tube(0.05 * slim, 0.05 * slim, 0.1, -0.04), skin]);
  attach(elbow, smooth,
    [tube(0.05 * slim, 0.036 * slim, 0.19, -0.17), skin],
    [oval(0.026, 0.045, 0.04, 0, -0.295, 0.002), skin],
    ...[-0.026, -0.009, 0.008, 0.025].map((z): Piece => [box(0.018, 0.062, 0.0145, 0, 0, 0).rotateZ(side * 0.14).translate(side * -0.002, -0.352 + Math.abs(z) * 0.3, z), skin]),
    [box(0.017, 0.052, 0.017, 0, 0, 0).rotateX(-0.55).translate(0, -0.306, 0.049), skin],
    // Wristwatch on the left
    ...(side > 0 ? ([[tube(0.041, 0.04, 0.022, -0.238), 0x2a1c12], [box(0.012, 0.032, 0.032, 0.042, -0.238, 0), 0xc9ccd0]] as Piece[]) : [])
  );
  arm.add(elbow);
  return { arm, elbow };
}

/** An overshirt worn open over a white tee: it goes round the back and leaves a gap of about 60° in front. */
function addOpenShirt(body: THREE.Object3D, { top, seam, soft, isWoman }: Outfit): void {
  const slim = isWoman ? 0.87 : 1;
  const [gap, round] = [0.42, Math.PI * 2 - 0.84];
  attach(body, soft,
    ...([
      [flat(new THREE.CylinderGeometry(0.226, 0.206, 0.6, 22, 1, true, gap, round).translate(0, 1.2, 0)), top],
      [flat(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 22, 1, true, gap, round).translate(0, 0.915, 0)), seam],
      [oval(0.262, 0.092, 0.152, 0, 1.482, -0.012), top],
      ...SIDES.flatMap((side): Piece[] => [
        // Edge with buttons, collar wing, chest pocket with a flap
        [box(0.026, 0.6, 0.014, 0, 0, 0).rotateX(-0.03).translate(side * 0.1, 1.2, 0.147), seam],
        [box(0.085, 0.022, 0.1, 0, 0, 0).rotateX(0.75).rotateZ(side * -0.5).translate(side * 0.07, 1.532, 0.088), seam],
        [box(0.085, 0.095, 0.012, 0, 0, 0).rotateY(side * 0.45).translate(side * 0.152, 1.33, 0.134), top], [box(0.09, 0.03, 0.018, 0, 0, 0).rotateY(side * 0.45).translate(side * 0.152, 1.376, 0.134), seam],
      ]),
      ...[1.4, 1.28, 1.16, 1.04].map((y): Piece => [box(0.014, 0.014, 0.01, 0.1, y, 0.154 - (1.4 - y) * 0.03), 0xc9b48c]),
      [new THREE.TorusGeometry(0.088, 0.026, 6, 14, Math.PI * 1.3).rotateZ(Math.PI * 0.85).rotateX(-Math.PI / 2).translate(0, 1.548, -0.004), seam],
    ] as Piece[]).map(([geometry, color]): Piece => [geometry.scale(slim, 1, 1), color])
  );
}

function addTorso(body: THREE.Object3D, outfit: Outfit): void {
  const { isWoman, top, seam, open, legs, cloth, soft } = outfit;
  const slim = isWoman ? 0.87 : 1;
  const tee = open ? 0xece7dc : top;
  attach(body, soft,
    [flat(tube(isWoman ? 0.168 : 0.19, isWoman ? 0.19 : 0.18, 0.17, 0.9)), cloth],
    // Back pockets
    ...(legs === 'skirt' ? [] : SIDES.map((side): Piece => [box(0.1, 0.1, 0.012, side * 0.085, 0.89, -0.128), shade(cloth, 0.75)])),
    [flat(tube(0.193 * slim, 0.193 * slim, 0.036, 0.972)), 0x3a2618],
    // A T-shirt hangs over the buckle
    ...(open ? [[box(0.046, 0.034, 0.014, 0, 0.972, 0.141 * slim), 0xc8b27a] as Piece] : []),
    [new THREE.TorusGeometry(0.082, 0.012, 6, 16).rotateX(Math.PI / 2 + 0.28).translate(0, 1.535, 0.012), shade(tee, 0.88)]
  );
  // The T-shirt, narrower where a shirt covers it
  if (open) attach(body, soft, [flat(tube(0.207 * slim, 0.182 * slim, 0.5, 1.23, 16)), tee]);
  else {
    attach(body, soft,
      [flat(tube(0.222 * slim, isWoman ? 0.165 : 0.2, 0.36, 1.31, 18)), tee], [flat(tube(isWoman ? 0.165 : 0.2, isWoman ? 0.186 : 0.202, 0.2, 1.035, 18)), tee],
      [flat(tube(isWoman ? 0.188 : 0.204, isWoman ? 0.189 : 0.205, 0.018, 0.94, 18)), seam],
      [oval(0.258 * slim, 0.088, 0.148, 0, 1.482, -0.008), tee]
    );
  }
  if (isWoman) attach(body, soft, [oval(0.145, 0.085, 0.05, 0, 1.335, 0.103), tee]);
  if (open) addOpenShirt(body, outfit);
  // Wide enough for the legs to swing in it
  if (legs === 'skirt') attach(body, soft, [new THREE.CylinderGeometry(0.17, 0.262, 0.46, 20).scale(1.1, 1, 0.92).translate(0, 0.74, 0), cloth], [new THREE.CylinderGeometry(0.263, 0.265, 0.02, 20).scale(1.1, 1, 0.92).translate(0, 0.515, 0), shade(cloth, 0.8)]);
}

const cap = (r: number, theta: number, tilt: number, y: number, z: number): THREE.BufferGeometry =>
  new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, theta).scale(0.95, 1.06, 1.02).rotateX(tilt).translate(0, y, z);

function hairPieces(style: Character['hair']): Piece[] {
  const base: Piece[] = [
    [cap(0.142, Math.PI * 0.56, -0.66, 0.14, -0.012)],
    // More volume on top, combed back from the forehead
    [oval(0.104, 0.05, 0.1, 0.006, 0.248, 0.018)],
  ];
  const sideburns = SIDES.map((side): Piece => [oval(0.012, 0.034, 0.02, side * 0.116, 0.132, 0.02)]);
  switch (style) {
    case 'bald': return [];
    case 'short': return [...base, ...sideburns];
    case 'curly': {
      // Locks all over the head, except in the face
      const locks = Array.from({ length: 46 }, (_, i): Piece[] => {
        const height = 1 - (i + 0.5) / 34;
        const around = i * 2.39996;
        const r = Math.sqrt(Math.max(0, 1 - height * height));
        const [x, z] = [Math.sin(around) * r, Math.cos(around) * r];
        if (height < -0.3 || (z > 0.25 && height < 0.55)) return [];
        return [[new THREE.IcosahedronGeometry(0.044 + (i % 3) * 0.005, 1).translate(x * 0.13, 0.142 + height * 0.142, z * 0.13 - 0.01)]];
      });
      return [...base, ...locks.flat()];
    }
    case 'long':
      return [
        ...base,
        [oval(0.128, 0.2, 0.062, 0, 0.045, -0.092)], [oval(0.112, 0.12, 0.05, 0, -0.1, -0.112)],
        ...SIDES.map((side): Piece => [oval(0.024, 0.15, 0.055, side * 0.124, 0.055, -0.02)]),
      ];
    case 'bun': return [...base, ...sideburns, [oval(0.062, 0.058, 0.055, 0, 0.262, -0.118)], [oval(0.034, 0.03, 0.03, 0, 0.225, -0.108)]];
  }
}

function buildHead({ skin, hair, hairColor, beard, sunglasses }: Character): THREE.Group {
  const head = new THREE.Group();
  head.position.y = 1.6;
  const color = HAIR_COLORS[hairColor];
  const tinted = (geometry: THREE.BufferGeometry, tint: number, roughness: number): void => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: tint, vertexColors: true, roughness }));
    mesh.castShadow = true;
    head.add(mesh);
  };
  tinted(headGeometry(), SKINS[skin], 0.6);
  tinted(faceGeometry(), 0xffffff, 0.35);
  tinted(browsGeometry(), color, 0.9);
  const locks = hairPieces(hair);
  if (locks.length > 0) tinted(mergePieces(...locks), color, 0.92);
  if (beard !== 'none') tinted(moustacheGeometry(), color, 0.95);
  if (beard === 'beard') {
    // Around the chin and up the jaw to the ears, below the lips
    tinted(mergePieces(
      [oval(0.045, 0.03, 0.03, 0, 0.008, 0.092)],
      ...SIDES.flatMap((side): Piece[] => [0, 1, 2, 3].map((i): Piece => [oval(0.021, 0.036, 0.028, side * (0.047 + i * 0.021), 0.018 + i * i * 0.0085, 0.087 - i * 0.021)]))
    ), color, 0.95);
  }
  if (sunglasses === 'on') {
    // Pushed up into the hair
    attach(head, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.7 }),
      ...SIDES.map((side): Piece => [new THREE.CylinderGeometry(0.031, 0.031, 0.01, 14).scale(1.2, 1, 0.85).rotateX(0.62).translate(side * 0.044, 0.283, 0.088), 0x15181c]),
      [box(0.03, 0.007, 0.01, 0, 0.29, 0.088), 0x15181c]
    );
  }
  return head;
}

export function buildPlayerModel(character: Character): PlayerModel {
  const top = TOP_COLORS[character.topColor];
  const outfit: Outfit = {
    isWoman: character.gender === 'woman', skin: SKINS[character.skin], top, seam: shade(top, 0.74), open: character.top === 'shirt',
    legs: character.legs, cloth: LEG_COLORS[character.legColor], shoes: SHOE_COLORS[character.shoes],
    soft: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    smooth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
  };
  const body = new THREE.Group();
  addTorso(body, outfit);
  const head = buildHead(character);
  const [left, right] = [1, -1].map((side) => buildLeg(side * (outfit.isWoman ? 0.098 : 0.105), outfit));
  const [leftArm, rightArm] = ([1, -1] as const).map((side) => buildArm(side, outfit));
  body.add(left.leg, right.leg, head, leftArm.arm, rightArm.arm);
  if (outfit.isWoman) body.scale.setScalar(0.955);
  return {
    body, head, leftArm: leftArm.arm, rightArm: rightArm.arm, leftElbow: leftArm.elbow, rightElbow: rightArm.elbow,
    leftLeg: left.leg, rightLeg: right.leg, leftKnee: left.knee, rightKnee: right.knee,
  };
}

/** Frees the memory of a body that is no longer shown. */
export function disposePlayerModel({ body }: PlayerModel): void {
  body.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const { geometry, material } = part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    geometry.dispose();
    material.dispose();
  });
}
