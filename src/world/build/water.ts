/** The moving surface of the sea. */
import type * as THREE from 'three';
import { nightLevel } from '../night';

/** Seconds since the start, shared by all water shaders. */
export const waterTime = { value: 0 };
/** Seconds between two breakers. */
export const WAVE_PERIOD = 6.5;

export function updateWater(time: number): void {
  waterTime.value = time;
}

/** Strength of the surf at this moment, 0 to 1, in step with the breakers on the screen. */
export const surfAt = (time: number): number => 0.5 + 0.5 * Math.sin((time / WAVE_PERIOD) * Math.PI * 2);

/**
 * The ground is one flat sheet just above the water. From this height down the
 * camera no longer sees all of it, so on the ramp of an underpass the water
 * below the city would show through. Above ground the camera is always higher.
 */
const LOWEST_VIEW = 0.5;

/** Give the sea small waves that catch the sun, and a paler shine towards the horizon. */
export function addRipples(material: THREE.MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = waterTime;
    shader.uniforms.uNight = nightLevel;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeaPosition;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vSeaPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
        if (cameraPosition.y < ${LOWEST_VIEW.toFixed(2)}) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSeaPosition;
        uniform float uWaterTime;
        uniform float uNight;
        // Slope of a few waves running in different directions
        vec2 seaSlope(vec2 p) {
          vec2 slope = vec2(0.0);
          float t = uWaterTime;
          slope += vec2(0.31, 0.95) * cos(dot(p, vec2(0.31, 0.95)) * 0.42 + t * 1.1) * 0.10;
          slope += vec2(-0.62, 0.78) * cos(dot(p, vec2(-0.62, 0.78)) * 0.93 + t * 1.6 + 1.7) * 0.09;
          slope += vec2(0.87, 0.49) * cos(dot(p, vec2(0.87, 0.49)) * 1.9 + t * 2.3 + 0.6) * 0.08;
          slope += vec2(-0.21, 0.98) * cos(dot(p, vec2(-0.21, 0.98)) * 3.7 + t * 3.1 + 2.9) * 0.07;
          return slope;
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float seaDistance = length(vSeaPosition - cameraPosition);
        // Far away the ripples are smaller than a pixel and would only flicker
        vec2 seaTilt = seaSlope(vSeaPosition.xz) * (1.0 - smoothstep(60.0, 420.0, seaDistance));
        normal = normalize((viewMatrix * vec4(-seaTilt.x, 1.0, -seaTilt.y, 0.0)).xyz);`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 seaView = normalize(cameraPosition - vSeaPosition);
        float seaGlance = pow(1.0 - clamp(dot(normalize(vec3(-seaTilt.x, 1.0, -seaTilt.y)), seaView), 0.0, 1.0), 4.0);
        outgoingLight = mix(outgoingLight * mix(1.0, 0.4, uNight), mix(vec3(0.27, 0.53, 0.68), vec3(0.012, 0.025, 0.055), uNight), seaGlance * 0.5);
        #include <opaque_fragment>`
      );
  };
}
