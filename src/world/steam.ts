/** Steam over the food stands. */
import * as THREE from 'three';
import { nightLevel } from './night';

const PUFFS = 16;
const LIFE = 2.6;
const steamTime = { value: 0 };
let material: THREE.ShaderMaterial | undefined;

export function updateSteam(time: number): void {
  steamTime.value = time;
}

function steamMaterial(): THREE.ShaderMaterial {
  if (material) return material;
  material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime;
      attribute vec2 seed;
      varying float vAge;
      void main() {
        vAge = fract(uTime / ${LIFE.toFixed(1)} + seed.x);
        vec3 p = position;
        p.y += vAge * 1.5;
        p.x += sin(uTime * 0.9 + seed.y * 6.3 + vAge * 3.0) * 0.2 * vAge + vAge * 0.25;
        p.z += cos(uTime * 0.7 + seed.y * 9.1) * 0.12 * vAge;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min(120.0, (0.16 + vAge * 0.5) * 620.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: `
      uniform float uNight;
      varying float vAge;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float alpha = (1.0 - smoothstep(0.05, 0.5, d)) * smoothstep(0.0, 0.12, vAge) * (1.0 - vAge) * 0.3;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(vec3(1.0) * mix(1.0, 0.1, uNight), alpha);
      }`,
  });
  material.uniforms.uTime = steamTime;
  material.uniforms.uNight = nightLevel;
  return material;
}

/** Steam rising from an area `width` × `depth` around a point. */
export function addSteam(parent: THREE.Object3D, x: number, y: number, z: number, width = 0.5, depth = 0.4): void {
  const positions: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < PUFFS; i++) {
    const [a, b] = [(i * 0.618) % 1, (i * 0.383 + 0.2) % 1];
    positions.push((a - 0.5) * width, 0, (b - 0.5) * depth);
    seeds.push(i / PUFFS, a);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 2));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.6);
  const steam = new THREE.Points(geometry, steamMaterial());
  steam.name = 'steam';
  steam.position.set(x, y, z);
  parent.add(steam);
}
