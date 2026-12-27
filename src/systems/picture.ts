/** From the lit city to the finished picture: soft shadows in corners, glow, tone curve, colours and dark edges. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import type { TimeOfDay } from '../world/night';
import { Bloom } from './bloom';
import type { GraphicsQuality } from './settings';
import { exposure } from './toneCurve';

/** How far a wall darkens what is next to it, in metres. */
const CORNER_REACH = 1.7;
/** Beyond this many metres corners are smaller than a pixel and would only flicker. */
const CORNER_VIEW = { near: 55, far: 150 };
/** `corners` and `edges` are how dark these get, 0 to 1; `glow` is how much of the bloom is added. */
const LOOKS: Record<TimeOfDay, { glow: number; threshold: number; corners: number; edges: number }> = {
  day: { glow: 0.07, threshold: 1.5, corners: 0.85, edges: 0.2 },
  night: { glow: 0.16, threshold: 0.55, corners: 0.7, edges: 0.3 },
};
/** Sharper pictures than this cost more than they show. */
const PIXEL_RATIO: Record<GraphicsQuality, number> = { high: 1.75, low: 1 };

const FINISH = /* glsl */ `
  #include <tonemapping_pars_fragment>
  varying vec2 vUv;
  uniform sampler2D city;
  uniform sampler2D corners;
  uniform sampler2D bloom;
  uniform sampler2D depth;
  uniform vec2 planes;
  uniform float cornerStrength;
  uniform float glow;
  uniform float edges;
  uniform float aspect;
  void main() {
    vec3 color = texture2D(city, vUv).rgb;
    if (cornerStrength > 0.0) {
      float z = texture2D(depth, vUv).x;
      float metres = planes.x * planes.y / (planes.y - z * (planes.y - planes.x));
      float shade = mix(1.0, texture2D(corners, vUv).r, cornerStrength * (1.0 - smoothstep(${CORNER_VIEW.near}.0, ${CORNER_VIEW.far}.0, metres)));
      // Corners only miss the light of the sky, so what shines or lies in the sun keeps most of its own
      float lit = max(color.r, max(color.g, color.b));
      color *= mix(shade, 1.0, smoothstep(0.5, 2.0, lit) * 0.6);
    }
    if (glow > 0.0) color += texture2D(bloom, vUv).rgb * glow;
    color = ACESFilmicToneMapping(color);

    // Shadows a little cooler and lights a little warmer, with slightly fuller colours
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = max(mix(vec3(luma), color, 1.07), 0.0);
    color *= mix(vec3(0.965, 0.995, 1.045), vec3(1.02, 1.0, 0.965), smoothstep(0.0, 0.55, luma));
    vec2 off = (vUv - 0.5) * vec2(mix(1.0, aspect, 0.4), 1.0);
    color *= 1.0 - edges * smoothstep(0.32, 0.95, length(off));

    gl_FragColor = sRGBTransferOETF(vec4(clamp(color, 0.0, 1.0), 1.0));
    // Less than one step of colour, against stripes in the night sky
    gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  }
`;

export class PictureFinisher {
  /** Objects and triangles of the city itself in the last picture. */
  public readonly stats = { calls: 0, triangles: 0 };
  private readonly city = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
  private readonly corners: GTAOPass;
  private readonly bloom = new Bloom();
  private readonly finish: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private quality: GraphicsQuality = 'high';

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene, private readonly camera: THREE.PerspectiveCamera) {
    this.corners = new GTAOPass(scene, camera, 1, 1);
    // The depth of the city is there already; drawing everything again for it would double the work
    this.corners.setGBuffer(this.city.depthTexture!);
    this.corners.output = GTAOPass.OUTPUT.Off;
    this.corners.updateGtaoMaterial({ radius: CORNER_REACH, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12 });
    this.corners.updatePdMaterial({ radius: 6, samples: 12, rings: 2 });
    this.finish = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FINISH, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
      uniforms: {
        toneMappingExposure: exposure,
        city: { value: this.city.texture }, corners: { value: this.corners.gtaoMap }, bloom: { value: this.bloom.texture }, depth: { value: this.city.depthTexture },
        planes: { value: new THREE.Vector2() }, cornerStrength: { value: 0 }, glow: { value: 0 }, edges: { value: 0 }, aspect: { value: 1 },
      },
    });
    this.quad = new FullScreenQuad(this.finish);
    this.resize();
  }

  public setQuality(quality: GraphicsQuality): void {
    if (quality === this.quality) return;
    this.quality = quality;
    this.resize();
  }

  /** To the size of the window. */
  public resize(): void {
    const { renderer } = this;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO[this.quality]));
    renderer.setSize(window.innerWidth, window.innerHeight);
    const { x, y } = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.city.setSize(x, y);
    this.bloom.setSize(x, y);
    // Soft shadows need no sharp picture
    this.corners.setSize(Math.max(1, x >> 1), Math.max(1, y >> 1));
  }

  public render(time: TimeOfDay): void {
    const { renderer, city, finish: { uniforms }, camera, quality } = this;
    const look = LOOKS[time];
    renderer.setRenderTarget(city);
    renderer.render(this.scene, camera);
    this.stats.calls = renderer.info.render.calls;
    this.stats.triangles = renderer.info.render.triangles;

    const clears = renderer.autoClear;
    renderer.autoClear = false;
    const isHigh = quality === 'high';
    if (isHigh) {
      this.corners.render(renderer, city, city, 0, false);
      this.bloom.threshold = look.threshold;
      this.bloom.render(renderer, city.texture, city.width, city.height);
    }
    uniforms.cornerStrength.value = isHigh ? look.corners : 0;
    uniforms.glow.value = isHigh ? look.glow : 0;
    uniforms.edges.value = look.edges;
    uniforms.aspect.value = camera.aspect;
    (uniforms.planes.value as THREE.Vector2).set(camera.near, camera.far);
    renderer.setRenderTarget(null);
    this.quad.render(renderer);
    renderer.autoClear = clears;
  }
}
