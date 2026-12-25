/** Heads of the people of Mersin, shared by the crowd and the main character. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Piece = [geometry: THREE.BufferGeometry, color?: number];
/** One geometry out of several, each with its own colour (white takes the colour of the person). */
export function mergePieces(...pieces: Piece[]): THREE.BufferGeometry {
  const parts = pieces.map(([geometry, color = 0xffffff]) => {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    const { r, g, b } = new THREE.Color(color);
    const count = part.getAttribute('position').count;
    part.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
    return part;
  });
  return mergeGeometries(parts, false);
}

const oval = (rx: number, ry: number, rz: number, x: number, y: number, z: number, w = 8, h = 6): THREE.BufferGeometry =>
  new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z);
/** Small bar on the curve of the face, turned to follow it. */
const bar = (w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0): THREE.BufferGeometry =>
  new THREE.BoxGeometry(w, h, d).rotateZ(tilt).rotateY(x * 5).translate(x, y, z);
const sides = [-1, 1] as const;

/** Skull and jaw in one piece: round above, narrower and further forward below. */
function skull(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 18, 14);
  const at = geometry.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const down = Math.max(0, -y);
    at.setXYZ(i, x * 0.123 * (1 - 0.22 * down ** 1.5), 0.125 + y * (y > 0 ? 0.15 : 0.135), z * (z > 0 ? 0.13 : 0.134 * (1 - 0.3 * down)) + down * 0.012);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Skin: skull, jaw, cheeks, nose and ears around the joint of the neck, looking along +Z. */
export const headGeometry = (): THREE.BufferGeometry => mergePieces(
  [new THREE.CylinderGeometry(0.056, 0.066, 0.14, 10).translate(0, -0.03, -0.008)],
  [skull()],
  [oval(0.036, 0.024, 0.024, 0, 0.012, 0.083)],
  // Bridge, tip and wings of the nose
  [oval(0.0115, 0.036, 0.016, 0, 0.114, 0.129)],
  [oval(0.0165, 0.0145, 0.019, 0, 0.088, 0.143)],
  ...sides.flatMap((side): Piece[] => [
    [oval(0.011, 0.01, 0.012, side * 0.015, 0.085, 0.132, 6, 5)],
    [oval(0.016, 0.034, 0.022, side * 0.124, 0.112, -0.004, 6, 6)],
    [oval(0.007, 0.02, 0.013, side * 0.137, 0.112, 0.002, 6, 5), 0xd9b3a4],
    // Shadow of the eye socket
    [oval(0.031, 0.019, 0.012, side * 0.047, 0.137, 0.111), 0xeed8cc],
  ])
);

/** Everything on the face that keeps its own colour, whatever the skin. */
export const faceGeometry = (): THREE.BufferGeometry => mergePieces(
  ...sides.flatMap((side): Piece[] => [
    [oval(0.0235, 0.0135, 0.01, side * 0.047, 0.136, 0.1165), 0xf4f1ea],
    [oval(0.0108, 0.0118, 0.005, side * 0.0455, 0.1355, 0.1245), 0x4a2e1a],
    [oval(0.0055, 0.006, 0.003, side * 0.0455, 0.1355, 0.1285, 6, 5), 0x0c0a09],
    [oval(0.0022, 0.0022, 0.0015, side * 0.0455 + 0.004, 0.14, 0.131, 5, 4), 0xffffff],
    // Upper lid with the lashes
    [bar(0.049, 0.005, 0.01, side * 0.047, 0.1485, 0.1205, side * 0.02), 0x2a1a14],
  ]),
  // Lips with the line between them
  [oval(0.029, 0.0068, 0.009, 0, 0.0535, 0.1135), 0xa85a50],
  [oval(0.0255, 0.0082, 0.0095, 0, 0.0415, 0.1125), 0xb8665b],
  [bar(0.044, 0.0028, 0.006, 0, 0.0474, 0.1205), 0x5a2a26],
  // Corners of the mouth, slightly raised
  ...sides.map((side): Piece => [bar(0.012, 0.0028, 0.006, side * 0.026, 0.0492, 0.1155, side * 0.35), 0x5a2a26])
);

/** Takes the colour of the hair. */
export const browsGeometry = (): THREE.BufferGeometry => mergePieces(
  ...sides.map((side): Piece => [bar(0.052, 0.0095, 0.012, side * 0.048, 0.168, 0.1175, side * -0.03)])
);
export const moustacheGeometry = (): THREE.BufferGeometry => mergePieces(
  ...sides.map((side): Piece => [oval(0.026, 0.0085, 0.01, side * 0.02, 0.066, 0.118).rotateZ(side * -0.05)])
);
