/**
 * Sky, clouds and the Taurus Mountains. Clouds and mountains are computed once
 * on the graphics card and kept as pictures, so a frame only looks them up.
 * All colours in here are screen colours; tone mapping does not touch them.
 */
import * as THREE from 'three';
import { exposure, SCREEN_TO_SCENE } from '../systems/toneCurve';
import { terrain } from '../data/city';
import { nightLevel } from './night';

const CLOUD_MAP = { width: 4096, height: 1024 };
/** The mountains are painted for this part of the horizon: degrees to either side of north, and up. */
const RANGE = { side: 104, low: -2, high: 16 };
const RANGE_MAP = { width: 4096, height: 400 };
/** Where the sun stands in the sky, over the Mediterranean. */
const SUN = new THREE.Vector3(300, 128, 620);
/** Share of a full turn that the clouds drift per second. */
const DRIFT = 0.00009;

const NOISE = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
`;

const FULL_SCREEN = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Fair-weather cumulus on a flat layer seen from below, lit from the side of the sun. */
const CLOUDS = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 sun;
  uniform float cover;
  uniform float size;
  uniform float seed;
  ${NOISE}
  float density(vec2 p) {
    vec2 q = p + seed;
    // Where clouds gather at all, then the billows of each one
    float field = noise(q * 0.55) * 0.6 + noise(TURN * q * 1.3 + 4.7) * 0.4;
    vec2 bent = q + 0.12 * vec2(noise(q * 3.1), noise(q * 3.1 + 9.2));
    float billows = 0.0;
    float strength = 0.5;
    vec2 r = bent * 2.6;
    for (int i = 0; i < 7; i++) {
      billows += strength * abs(2.0 * noise(r) - 1.0);
      r = TURN * r * 2.07 + 11.3;
      strength *= 0.5;
    }
    return field * 0.85 + (0.5 - billows) * 0.55 - (1.0 - cover);
  }
  void main() {
    float azimuth = (vUv.x - 0.5) * 6.2831853;
    float elevation = vUv.y * 1.5707963;
    vec3 d = vec3(sin(azimuth) * cos(elevation), sin(elevation), -cos(azimuth) * cos(elevation));
    vec2 p = d.xz / (d.y + 0.11) * size;
    float thickness = density(p);
    float here = smoothstep(0.0, 0.16, thickness);
    // Every billow has a bright side and a shaded one; thick middles are grey-blue below
    float relief = 0.0;
    for (int i = 1; i <= 4; i++) relief += thickness - density(p + sun * float(i) * 0.05);
    float light = clamp(0.62 + relief * 1.5 - thickness * 0.7, 0.0, 1.0);
    vec3 color = mix(vec3(0.60, 0.67, 0.76), vec3(1.0, 0.985, 0.95), clamp(light + (1.0 - here) * 0.4, 0.0, 1.0));
    float alpha = here * smoothstep(0.02, 0.16, d.y);
    color = mix(vec3(0.90, 0.88, 0.85), color, smoothstep(0.03, 0.3, d.y));
    // High, thin streaks of ice cloud between them
    vec2 streak = TURN * p * vec2(0.35, 1.6);
    float cirrus = smoothstep(0.52, 0.95, noise(streak + 3.0) * 0.6 + noise(streak * 3.1) * 0.25 + noise(streak * 7.3) * 0.15) * 0.16 * smoothstep(0.12, 0.4, d.y);
    color = mix(vec3(0.97, 0.98, 1.0), color, alpha / max(alpha + cirrus * (1.0 - alpha), 0.001));
    gl_FragColor = vec4(color, alpha + cirrus * (1.0 - alpha));
  }
`;

/** A walk along each line of sight over the peaks of terrain.json: maquis below, limestone above, snow on the tops. */
const MOUNTAINS = /* glsl */ `
  varying vec2 vUv;
  uniform vec4 peaks[PEAKS];
  uniform vec3 range;
  uniform vec3 light;
  ${NOISE}
  float ground(vec2 p, int octaves) {
    float base = 0.0;
    for (int i = 0; i < PEAKS; i++) {
      float d = length((p - peaks[i].xy) * vec2(0.8, 1.0)) / peaks[i].z;
      float bump = peaks[i].w * exp(-d * d * 2.6);
      base = max(base, bump) + min(base, bump) * 0.22;
    }
    // Sharp crests running down into valleys
    float crests = 0.0;
    float strength = 0.5;
    float carry = 1.0;
    vec2 q = p * 0.0052 + 7.0;
    for (int i = 0; i < octaves; i++) {
      float ridge = 1.0 - abs(2.0 * noise(q) - 1.0);
      ridge *= ridge;
      crests += ridge * strength * carry;
      carry = clamp(0.25 + ridge, 0.0, 1.0);
      strength *= 0.46;
      q = TURN * q * 2.13 + 3.1;
    }
    return base * (0.5 + 0.62 * crests);
  }
  void main() {
    float azimuth = (vUv.x * 2.0 - 1.0) * range.x;
    float elevation = mix(range.y, range.z, vUv.y);
    vec3 d = vec3(sin(azimuth) * cos(elevation), sin(elevation), -cos(azimuth) * cos(elevation));
    float t = 330.0;
    float before = t;
    bool hit = false;
    for (int i = 0; i < 170; i++) {
      vec3 p = d * t;
      if (p.y < ground(p.xz, 5) - 8.0) { hit = true; break; }
      before = t;
      t += 4.0 + t * 0.0065;
      if (p.y > 260.0) break;
    }
    if (!hit) { gl_FragColor = vec4(0.62, 0.72, 0.80, 0.0); return; }
    for (int i = 0; i < 6; i++) {
      float middle = (before + t) * 0.5;
      vec3 p = d * middle;
      if (p.y < ground(p.xz, 5) - 8.0) t = middle; else before = middle;
    }
    vec3 p = d * t;
    float e = 0.9 + t * 0.0012;
    float h = ground(p.xz, 8);
    vec3 n = normalize(vec3(h - ground(p.xz + vec2(e, 0.0), 8), e, h - ground(p.xz + vec2(0.0, e), 8)));
    float grain = noise(p.xz * 0.09) * 0.6 + noise(p.xz * 0.31) * 0.4;
    float steep = 1.0 - n.y;
    vec3 maquis = mix(vec3(0.27, 0.34, 0.21), vec3(0.40, 0.42, 0.27), grain);
    vec3 rock = mix(vec3(0.60, 0.56, 0.50), vec3(0.78, 0.74, 0.67), grain);
    vec3 color = mix(maquis, rock, clamp(smoothstep(46.0, 96.0, h + grain * 26.0) + smoothstep(0.34, 0.66, steep) * 0.5, 0.0, 1.0));
    color = mix(color, vec3(0.95, 0.97, 1.0), smoothstep(112.0, 128.0, h + grain * 18.0 - steep * 34.0));
    float sunlit = max(dot(n, light), 0.0);
    color *= vec3(0.36, 0.42, 0.52) + vec3(0.92, 0.86, 0.74) * sunlit;
    // Kilometres of summer air in between, thickest in the valleys
    float air = 1.0 - exp(-max(t - 250.0, 0.0) * 0.0017);
    air = mix(air, 1.0, 0.62 * exp(-max(h - 8.0, 0.0) / 24.0));
    color = mix(color, mix(vec3(0.80, 0.84, 0.84), vec3(0.58, 0.70, 0.81), smoothstep(5.0, 70.0, h)), clamp(air, 0.0, 1.0));
    gl_FragColor = vec4(color, smoothstep(9.0, 34.0, h));
  }
`;

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SKY = /* glsl */ `
  uniform sampler2D clouds;
  uniform sampler2D mountains;
  uniform vec3 range;
  uniform vec3 sun;
  uniform float drift;
  uniform float night;
  varying vec3 vDirection;
  ${NOISE}
  ${SCREEN_TO_SCENE}
  /** One star in some of the cells of a grid around the sky, each with a brightness and twinkle of its own. */
  float stars(vec3 d) {
    vec3 a = abs(d);
    vec2 face = a.y > a.x && a.y > a.z ? d.xz / a.y : a.x > a.z ? d.zy / a.x + 5.0 : d.xy / a.z + 11.0;
    vec2 p = face * 95.0;
    vec2 cell = floor(p);
    float pick = hash(cell + 3.7);
    vec2 at = 0.25 + 0.5 * vec2(hash(cell + 17.1), hash(cell + 41.3));
    float glow = 1.0 - smoothstep(0.0, 0.05 + 0.13 * fract(pick * 97.0), length(fract(p) - at));
    return step(0.86, pick) * glow * (0.35 + 0.65 * fract(pick * 31.0));
  }
  void main() {
    vec3 d = normalize(vDirection);
    float h = max(d.y, 0.0);
    vec3 color = mix(vec3(0.905, 0.855, 0.775), vec3(0.655, 0.80, 0.87), smoothstep(0.0, 0.13, h));
    color = mix(color, vec3(0.27, 0.57, 0.79), smoothstep(0.08, 0.42, h));
    color = mix(color, vec3(0.12, 0.37, 0.64), smoothstep(0.35, 1.0, h));
    float toSun = max(dot(d, sun), 0.0);
    color += vec3(1.0, 0.72, 0.38) * (pow(toSun, 9.0) * 0.16 + pow(toSun, 180.0) * 0.35);
    if (night > 0.5) {
      color = mix(vec3(0.125, 0.137, 0.2), vec3(0.040, 0.062, 0.125), smoothstep(0.0, 0.2, h));
      color = mix(color, vec3(0.012, 0.022, 0.058), smoothstep(0.12, 0.75, h));
      // The lamps of the city light up the haze above the horizon
      color += vec3(0.035, 0.026, 0.016) * exp(-h * 11.0);
      color += vec3(0.85, 0.9, 1.0) * stars(d) * smoothstep(0.03, 0.22, h);
      color += vec3(0.42, 0.5, 0.66) * (pow(toSun, 900.0) * 0.5 + pow(toSun, 60.0) * 0.16);
    }
    float azimuth = atan(d.x, -d.z);
    float elevation = asin(d.y);
    vec4 cloud = texture2D(clouds, vec2(azimuth / 6.2831853 + 0.5 + drift, clamp(elevation / 1.5707963, 0.001, 0.999)));
    color = mix(color, cloud.rgb * mix(vec3(1.0), vec3(0.085, 0.105, 0.165) + 0.1 * pow(toSun, 12.0), night), cloud.a * mix(1.0, 0.75, night));
    vec2 at = vec2(azimuth / range.x * 0.5 + 0.5, (elevation - range.y) / (range.z - range.y));
    if (at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0) {
      vec4 mountain = texture2D(mountains, at);
      color = mix(color, mountain.rgb * mix(vec3(1.0), vec3(0.085, 0.11, 0.18), night), mountain.a * smoothstep(0.0, 0.06, at.x) * smoothstep(1.0, 0.94, at.x));
    }
    // Painted in the colours of the screen
    color = clamp(color, 0.0, 1.0);
    color = mix(pow((color + 0.055) / 1.055, vec3(2.4)), color / 12.92, vec3(lessThanEqual(color, vec3(0.04045))));
    gl_FragColor = vec4(screenToScene(color), 1.0);
  }
`;

/** Draws one picture with a fragment shader and keeps it. */
function paint(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}): void {
  const material = new THREE.ShaderMaterial({ vertexShader: FULL_SCREEN, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(quad, new THREE.Camera());
  renderer.setRenderTarget(previous);
  quad.geometry.dispose();
  material.dispose();
}

export interface Backdrop {
  /** Keep this around the camera. */
  group: THREE.Group;
  update: (time: number) => void;
  /** Moon instead of the sun. */
  setNight: (night: boolean) => void;
}

/** Everything on the horizon. `light` points towards the sun that lights the city. */
export function createBackdrop(renderer: THREE.WebGLRenderer, light: THREE.Vector3): Backdrop {
  const options = { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter };
  const clouds = new THREE.WebGLRenderTarget(CLOUD_MAP.width, CLOUD_MAP.height, { ...options, wrapS: THREE.RepeatWrapping });
  const mountains = new THREE.WebGLRenderTarget(RANGE_MAP.width, RANGE_MAP.height, options);
  const range = new THREE.Vector3(RANGE.side, RANGE.low, RANGE.high).multiplyScalar(THREE.MathUtils.DEG2RAD);
  const sun = SUN.clone().normalize();

  const paintAll = (): void => {
    const { cover, size, seed } = terrain.clouds;
    paint(renderer, clouds, CLOUDS, {
      sun: { value: new THREE.Vector2(sun.x, sun.z).normalize() }, cover: { value: cover }, size: { value: size }, seed: { value: seed },
    });
    paint(renderer, mountains, MOUNTAINS, {
      peaks: { value: terrain.mountains.map(({ x, z, radius, height }) => new THREE.Vector4(x, z, radius, height)) },
      range: { value: range }, light: { value: light.clone().normalize() },
    }, { PEAKS: terrain.mountains.length });
  };
  paintAll();
  // The pictures only exist on the graphics card
  renderer.domElement.addEventListener('webglcontextrestored', paintAll);

  const drift = { value: 0 };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1150, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: SKY_VERTEX, fragmentShader: SKY,
      uniforms: { clouds: { value: clouds.texture }, mountains: { value: mountains.texture }, range: { value: range }, sun: { value: sun }, drift, night: nightLevel, sceneExposure: exposure },
    })
  );
  sky.name = 'sky';
  sky.renderOrder = -400;
  const disc = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 20), new THREE.MeshBasicMaterial({ color: 0xffe6a8, fog: false }));
  disc.position.copy(SUN);
  const group = new THREE.Group();
  group.name = 'backdrop';
  group.add(sky, disc);
  return {
    group,
    update: (time) => {
      drift.value = (time * DRIFT) % 1;
    },
    setNight: (night) => {
      disc.material.color.setHex(night ? 0xe9eefb : 0xffe6a8);
      disc.scale.setScalar(night ? 1.15 : 1);
    },
  };
}
