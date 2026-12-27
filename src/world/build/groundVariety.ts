/**
 * Keeps grass, asphalt and road paint from looking like one repeated tile. All of it is worked out in the shader
 * from the place in the city, so it costs no memory and nothing extra to draw.
 */
import type * as THREE from 'three';

const NOISE = /* glsl */ `
  varying vec3 vGround;
  float groundHash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float groundNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(groundHash(i), groundHash(i + vec2(1.0, 0.0)), f.x), mix(groundHash(i + vec2(0.0, 1.0)), groundHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

/** Changes `diffuseColor` at `at`, a place in metres; `far` goes from 0 near the camera to 1 where details are too small to see. */
const SURFACES = {
  // Lush and dry spots, clover, and bare earth where people walk
  grass: /* glsl */ `
    float wide = groundNoise(at * 0.045) * 0.6 + groundNoise(at * 0.13 + 7.0) * 0.4;
    float close = groundNoise(at * 0.9 + 3.0) * 0.6 + groundNoise(at * 3.1) * 0.4;
    float dry = smoothstep(0.52, 0.8, wide * 0.8 + close * 0.2);
    diffuseColor.rgb *= mix(vec3(0.78, 0.86, 0.78), vec3(1.5, 1.22, 0.92), dry);
    diffuseColor.rgb *= mix(0.82 + close * 0.36, 1.0, far);
    float bare = smoothstep(0.7, 0.8, groundNoise(at * 0.31 + 19.0) * 0.7 + close * 0.3);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.125, 0.075) * (0.8 + close * 0.4), bare * 0.55 * (1.0 - far));`,
  // Sun-bleached and newer stretches, oil where cars stood, and seams of tar
  asphalt: /* glsl */ `
    float wide = groundNoise(at * 0.06) * 0.6 + groundNoise(at * 0.21 + 5.0) * 0.4;
    diffuseColor.rgb *= 0.78 + wide * 0.5;
    if (far < 1.0) {
      float close = groundNoise(at * 2.3) * 0.6 + groundNoise(at * 6.1) * 0.4;
      vec2 cell = floor(at / 7.0);
      float pick = groundHash(cell + 0.7);
      vec2 middle = (cell + 0.25 + 0.5 * vec2(groundHash(cell + 11.3), groundHash(cell + 29.9))) * 7.0;
      float size = 0.25 + 0.65 * fract(pick * 53.0);
      float oil = step(0.62, pick) * (1.0 - smoothstep(size * 0.35, size, length(at - middle) + (close - 0.5) * 0.7));
      float seam = 1.0 - smoothstep(0.0, 0.03, abs(groundNoise(at * 0.33 + 41.0) - 0.5) - 0.002);
      seam *= smoothstep(0.55, 0.7, groundNoise(at * 0.09 + 13.0));
      diffuseColor.rgb *= 1.0 - max(oil * 0.62, seam * 0.4) * (1.0 - far);
    }`,
  // Tyres wear the paint off
  paint: /* glsl */ `
    float worn = groundNoise(at * 5.3) * 0.5 + groundNoise(at * 14.0) * 0.5;
    float where = groundNoise(at * 0.16 + 2.0);
    if (far < 0.5 && worn < 0.08 + where * 0.22) discard;
    diffuseColor.rgb *= 0.74 + 0.26 * smoothstep(0.2, 0.7, worn);`,
} as const;

export function varied<T extends THREE.MeshStandardMaterial>(material: T, surface: keyof typeof SURFACES): T {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec2 at = vGround.xz;
          float far = smoothstep(25.0, 80.0, distance(vGround, cameraPosition));
          ${SURFACES[surface]}
        }`);
  };
  material.customProgramCacheKey = () => `varied-${surface}`;
  return material;
}
