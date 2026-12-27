/** The glow around whatever is brighter than the screen can show: lamps, headlights, the sun on the sea. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Each level has half the size of the one before, and so twice as wide a glow. */
const LEVELS = 5;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const DOWN = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D picture;
  uniform vec2 texel;
  uniform float threshold;
  /** The first step only keeps what is bright, and tames single glittering pixels. */
  uniform bool isFirst;
  vec4 take(vec2 offset) {
    vec3 color = min(texture2D(picture, vUv + offset * texel).rgb, vec3(24.0));
    if (!isFirst) return vec4(color, 1.0);
    float peak = max(color.r, max(color.g, color.b));
    color *= smoothstep(threshold, threshold * 2.0, peak);
    float weight = 1.0 / (1.0 + max(color.r, max(color.g, color.b)));
    return vec4(color * weight, weight);
  }
  void main() {
    vec4 sum = take(vec2(0.0)) * 4.0;
    sum += take(vec2(-1.0, -1.0)) + take(vec2(1.0, -1.0)) + take(vec2(-1.0, 1.0)) + take(vec2(1.0, 1.0));
    gl_FragColor = vec4(sum.rgb / sum.a, 1.0);
  }
`;

const UP = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D picture;
  uniform vec2 texel;
  void main() {
    vec3 sum = texture2D(picture, vUv).rgb * 4.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      if (x == 0 && y == 0) continue;
      sum += texture2D(picture, vUv + vec2(float(x), float(y)) * texel).rgb * (x == 0 || y == 0 ? 2.0 : 1.0);
    }
    gl_FragColor = vec4(sum / 16.0, 1.0);
  }
`;

export class Bloom {
  /** Brightness from which something glows. */
  public threshold = 1;
  private readonly levels = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  private readonly down = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: DOWN, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    uniforms: { picture: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: 1 }, isFirst: { value: true } },
  });
  private readonly up = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: UP, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { picture: { value: null }, texel: { value: new THREE.Vector2() } },
  });
  private readonly quad = new FullScreenQuad(this.down);

  public get texture(): THREE.Texture {
    return this.levels[0].texture;
  }

  /** Of the whole picture, in pixels. */
  public setSize(width: number, height: number): void {
    this.levels.forEach((level, i) => level.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1))));
  }

  /** `renderer.autoClear` has to be off, as the levels are added to each other. */
  public render(renderer: THREE.WebGLRenderer, picture: THREE.Texture, width: number, height: number): void {
    const { down, up, quad, levels } = this;
    quad.material = down;
    down.uniforms.threshold.value = this.threshold;
    levels.forEach((level, i) => {
      const from = i > 0 ? levels[i - 1] : { texture: picture, width, height };
      down.uniforms.isFirst.value = i === 0;
      down.uniforms.picture.value = from.texture;
      (down.uniforms.texel.value as THREE.Vector2).set(1 / from.width, 1 / from.height);
      renderer.setRenderTarget(level);
      quad.render(renderer);
    });
    quad.material = up;
    for (let i = LEVELS - 1; i > 0; i--) {
      up.uniforms.picture.value = levels[i].texture;
      (up.uniforms.texel.value as THREE.Vector2).set(1 / levels[i].width, 1 / levels[i].height);
      renderer.setRenderTarget(levels[i - 1]);
      quad.render(renderer);
    }
  }
}
