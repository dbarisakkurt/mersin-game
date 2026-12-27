/**
 * The way back through the tone curve of the finished picture. The city is lit in open-ended brightness and
 * squeezed into what a screen can show at the very end; whatever is painted in screen colours, like the sky,
 * goes through this first and so comes out as it was painted.
 */
import * as THREE from 'three';

/** Brightness of the whole picture, shared with every shader that needs it. */
export const exposure = { value: 1 };

/** The curve of `ACESFilmicToneMapping` in Three.js: both matrices, the scale and the numbers of the fit. */
const INTO_CURVE = new THREE.Matrix3(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777);
const OUT_OF_CURVE = new THREE.Matrix3(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);
const SCALE = 0.6;
/** Pure white would need endless light, and everything up there would glow. */
const BRIGHTEST = 0.87;

const beforeCurve = INTO_CURVE.clone().invert();
const afterCurve = OUT_OF_CURVE.clone().invert();

const undoFit = (y: number): number => {
  const [a, b, c] = [1 - 0.983729 * y, 0.0245786 - 0.432951 * y, -(0.000090537 + 0.238081 * y)];
  return (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
};

/** Changes a colour so that it looks on the screen, at brightness `at`, as it does now. */
export function toSceneColor(color: THREE.Color, at: number): THREE.Color {
  const v = new THREE.Vector3(color.r, color.g, color.b).clampScalar(0, BRIGHTEST).applyMatrix3(afterCurve);
  v.set(undoFit(v.x), undoFit(v.y), undoFit(v.z)).applyMatrix3(beforeCurve).multiplyScalar(SCALE / at);
  return color.setRGB(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z));
}

const glslMatrix = (matrix: THREE.Matrix3): string => `mat3(${matrix.elements.map((n) => n.toFixed(6)).join(', ')})`;

/** `screenToScene(color)` for shaders, from linear screen colours. Needs the uniform `sceneExposure`. */
export const SCREEN_TO_SCENE = /* glsl */ `
  uniform float sceneExposure;
  vec3 screenToScene(vec3 color) {
    vec3 y = ${glslMatrix(afterCurve)} * clamp(color, 0.0, ${BRIGHTEST});
    vec3 a = 1.0 - 0.983729 * y;
    vec3 b = 0.0245786 - 0.432951 * y;
    vec3 c = -(0.000090537 + 0.238081 * y);
    vec3 v = (-b + sqrt(max(b * b - 4.0 * a * c, 0.0))) / (2.0 * a);
    return max(${glslMatrix(beforeCurve)} * v * ${SCALE} / sceneExposure, 0.0);
  }
`;

const keepColors: THREE.Material['onBeforeCompile'] = (shader) => {
  shader.uniforms.sceneExposure = exposure;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${SCREEN_TO_SCENE}`)
    .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = screenToScene(gl_FragColor.rgb);');
};

/** For signs that belong to the game and not to the city, like speech bubbles: they keep their colours in any light. */
export function inScreenColors<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = keepColors;
  return material;
}
