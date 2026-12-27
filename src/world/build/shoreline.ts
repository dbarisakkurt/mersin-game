/** Everything that moves where the sea meets the land: breakers, foam and spray. */
import * as THREE from 'three';
import { CORNICHE } from '../layout';
import { COAST } from '../roadNetwork';
import { SEA_LEVEL } from './coast';
import { layerOrder, ribbon } from './ground';
import { PROMENADE_STATIONS } from './promenade';
import { nightLevel } from '../night';
import { WAVE_PERIOD, waterTime } from './water';

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }`;

const SURF_WIDTH = 30;

/** Turquoise shallows with lines of foam rolling in. Painted between the sea and the land. */
function buildSurf(scene: THREE.Object3D): void {
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uPeriod: { value: WAVE_PERIOD } }]),
    fog: true,
    // Blended, but drawn along with the opaque ground, which then covers what is on land
    transparent: false, blending: THREE.CustomBlending, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 vShore;
      #include <fog_pars_vertex>
      void main() {
        vShore = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uNight;
      uniform float uPeriod;
      varying vec2 vShore;
      #include <common>
      #include <fog_pars_fragment>
      ${NOISE}
      void main() {
        float along = vShore.x;
        float out_ = vShore.y;
        // The crests are not straight, and do not all arrive at once
        float bend = (noise(vec2(along * 0.045, 3.0)) - 0.5) * 9.0 + (noise(vec2(along * 0.21, uTime * 0.08)) - 0.5) * 2.4;
        float rolling = (out_ + bend) / 11.0 + uTime / uPeriod;
        float crest = fract(rolling);
        float lace = noise(vec2(along * 1.3, out_ * 1.7 + uTime * 0.35)) * 0.6 + noise(vec2(along * 3.7, out_ * 4.1 - uTime * 0.5)) * 0.4;
        float nearShore = 1.0 - smoothstep(5.0, 22.0, out_);
        // A bright edge with torn foam trailing behind it
        float foam = smoothstep(0.80, 0.97, crest) * (1.0 - smoothstep(0.97, 1.0, crest)) * smoothstep(0.30, 0.62, lace);
        foam += smoothstep(0.45, 0.85, crest) * smoothstep(0.60, 0.78, lace) * 0.45;
        foam *= nearShore;
        float wash = (1.0 - smoothstep(0.4, 3.2 + sin(uTime * 6.2832 / uPeriod + along * 0.05) * 1.3, out_)) * smoothstep(0.22, 0.6, lace);
        foam = clamp(foam + wash * 0.85, 0.0, 1.0);
        float shallow = (1.0 - smoothstep(0.0, ${SURF_WIDTH}.0, out_)) * 0.42;
        gl_FragColor = vec4(mix(vec3(0.10, 0.55, 0.60), vec3(0.93, 0.97, 0.97), foam), max(shallow, foam * 0.9));
        gl_FragColor.rgb *= mix(1.0, 0.09, uNight);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  material.uniforms.uTime = waterTime;
  material.uniforms.uNight = nightLevel;
  for (const [from, to] of [[0, CORNICHE.marina[0]], [CORNICHE.marina[1], CORNICHE.end + 60]]) {
    for (let s = from; s < to; s += 160) {
      const stop = Math.min(to, s + 160);
      const geometry = ribbon(COAST, s, stop, SURF_WIDTH / 2 - 0.5, SURF_WIDTH);
      // Metres along the shore and out to sea instead of texture repeats
      const uv = geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 6);
      const surf = new THREE.Mesh(geometry, material);
      surf.name = 'sea-surf';
      surf.position.y = SEA_LEVEL;
      // Between the sea and the river
      surf.renderOrder = layerOrder('sea') + 0.5;
      scene.add(surf);
    }
  }
}

const DROPS = 26;

/** Spray thrown up where a breaker hits the rocks, one burst per spot and wave. */
function buildSpray(scene: THREE.Object3D): void {
  const material = new THREE.ShaderMaterial({
    uniforms: { uPeriod: { value: WAVE_PERIOD }, uScale: { value: 420 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime;
      uniform float uPeriod;
      uniform float uScale;
      attribute vec3 velocity;
      attribute float delay;
      varying float vAlpha;
      void main() {
        float age = mod(uTime + delay, uPeriod);
        vec3 p = position + velocity * age + vec3(0.0, -4.6 * age * age, 0.0);
        vAlpha = step(age, 1.5) * smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.5, 1.4, age)) * step(${SEA_LEVEL.toFixed(2)}, p.y);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min(40.0, (0.10 + age * 0.22) * uScale / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: `
      uniform float uNight;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float alpha = vAlpha * (1.0 - smoothstep(0.15, 0.5, d)) * 0.75;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vec3(1.05, 1.1, 1.12) * mix(1.0, 0.08, uNight), alpha);
      }`,
  });
  material.uniforms.uTime = waterTime;
  material.uniforms.uNight = nightLevel;
  const random = (n: number): number => {
    const v = Math.sin(n * 91.7 + 13.1) * 43758.5453;
    return v - Math.floor(v);
  };
  const spots = PROMENADE_STATIONS;
  for (let first = 0; first < spots.length; first += 12) {
    const positions: number[] = [];
    const velocities: number[] = [];
    const delays: number[] = [];
    for (const { s, index } of spots.slice(first, first + 12)) {
      const delay = random(index) * WAVE_PERIOD;
      const strength = 0.6 + random(index + 0.5) * 0.6;
      for (let i = 0; i < DROPS; i++) {
        const seed = index * DROPS + i;
        const at = COAST.beside(s + (random(seed) - 0.5) * 3.4 + 4, 1.4 + random(seed + 0.3));
        positions.push(at.x, SEA_LEVEL + 0.1, at.z);
        // Up, along the rocks, and back out to sea
        const [up, along, out] = [(2.6 + random(seed + 0.6) * 2.9) * strength, (random(seed + 0.7) - 0.5) * 1.8, random(seed + 0.8) * 0.9 - 0.3];
        velocities.push(at.dx * along - at.dz * out, up, at.dz * along + at.dx * out);
        delays.push(delay + random(seed + 0.9) * 0.22);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('velocity', new THREE.Float32BufferAttribute(velocities, 3));
    geometry.setAttribute('delay', new THREE.Float32BufferAttribute(delays, 1));
    geometry.computeBoundingSphere();
    const spray = new THREE.Points(geometry, material);
    spray.name = 'sea-spray';
    scene.add(spray);
  }
}

export function buildShoreline(scene: THREE.Object3D): void {
  buildSurf(scene);
  buildSpray(scene);
}
