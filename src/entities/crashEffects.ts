/** Sparks, splinters and smoke. Each kind is one draw call, and none while there is nothing to see. */
import * as THREE from 'three';

interface CloudOptions {
  count: number;
  size: number;
  /** Downwards, in m/s²; smoke rises. */
  gravity: number;
  /** Part of the speed lost per second. */
  drag: number;
  glows?: boolean;
  /** Soft round puffs instead of hard little squares. */
  soft?: boolean;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Seconds to live. */
  life: number;
  color: THREE.Color;
  alpha: number;
}

function createPuffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [64, 64];
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create canvas texture.');
  const shade = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  shade.addColorStop(0, 'rgba(255,255,255,1)');
  shade.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  shade.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = shade;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export class ParticleCloud {
  private readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly speeds: Float32Array;
  private readonly lives: Float32Array;
  private readonly spans: Float32Array;
  private readonly alphas: Float32Array;
  private next = 0;
  private alive = 0;

  constructor(scene: THREE.Scene, name: string, private readonly options: CloudOptions) {
    const { count, size, glows, soft } = options;
    this.speeds = new Float32Array(count * 3);
    this.lives = new Float32Array(count);
    this.spans = new Float32Array(count).fill(1);
    this.alphas = new Float32Array(count);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(geometry, new THREE.PointsMaterial({
      size, vertexColors: true, transparent: true, depthWrite: false, map: soft ? createPuffTexture() : null, toneMapped: !glows,
      blending: glows ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.points.name = name;
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
  }

  /** How many are in the air. */
  get count(): number {
    return this.alive;
  }

  add({ x, y, z, vx, vy, vz, life, color, alpha }: Particle): void {
    const i = this.next;
    this.next = (i + 1) % this.options.count;
    this.points.geometry.attributes.position.setXYZ(i, x, y, z);
    this.points.geometry.attributes.color.setXYZW(i, color.r, color.g, color.b, alpha);
    this.speeds.set([vx, vy, vz], i * 3);
    this.lives[i] = this.spans[i] = life;
    this.alphas[i] = alpha;
    this.alive = Math.max(this.alive, 1);
  }

  update(dt: number, ground: number): void {
    if (this.alive === 0) return;
    const { position, color } = this.points.geometry.attributes;
    const { gravity, drag } = this.options;
    const kept = Math.exp(-drag * dt);
    this.alive = 0;
    for (let i = 0; i < this.options.count; i++) {
      if (this.lives[i] <= 0) continue;
      this.lives[i] = Math.max(0, this.lives[i] - dt);
      const k = i * 3;
      this.speeds[k] *= kept;
      this.speeds[k + 1] = this.speeds[k + 1] * kept - gravity * dt;
      this.speeds[k + 2] *= kept;
      let y = position.getY(i) + this.speeds[k + 1] * dt;
      if (gravity > 0 && y < ground + 0.03) {
        y = ground + 0.03;
        this.speeds[k] *= 0.6;
        this.speeds[k + 1] *= -0.35;
        this.speeds[k + 2] *= 0.6;
      }
      position.setXYZ(i, position.getX(i) + this.speeds[k] * dt, y, position.getZ(i) + this.speeds[k + 2] * dt);
      const left = this.lives[i] / this.spans[i];
      color.setW(i, this.alphas[i] * left * Math.min(1, (1 - left) * 12 + (gravity > 0 ? 1 : 0.1)));
      if (this.lives[i] > 0) this.alive++;
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
    this.points.visible = this.alive > 0;
  }

  clear(): void {
    this.lives.fill(0);
    this.alive = 0;
    this.points.visible = false;
    const { color } = this.points.geometry.attributes;
    for (let i = 0; i < this.options.count; i++) color.setW(i, 0);
    color.needsUpdate = true;
  }
}

const SPARK = new THREE.Color(0xffb347);
const GLASS = new THREE.Color(0xcfe6ea);
const PLASTIC = new THREE.Color(0x22262a);
const TYRE_SMOKE = new THREE.Color(0xd8d5cf);
const ENGINE_SMOKE = new THREE.Color(0x4a4a4c);

export class CrashEffects {
  private readonly sparks: ParticleCloud;
  private readonly splinters: ParticleCloud;
  private readonly smoke: ParticleCloud;
  private untilPuff = 0;

  constructor(scene: THREE.Scene) {
    this.sparks = new ParticleCloud(scene, 'crash-sparks', { count: 140, size: 0.09, gravity: 9, drag: 0.8, glows: true });
    this.splinters = new ParticleCloud(scene, 'crash-splinters', { count: 160, size: 0.075, gravity: 9.8, drag: 0.4 });
    this.smoke = new ParticleCloud(scene, 'car-smoke', { count: 110, size: 1.5, gravity: -0.5, drag: 1.2, soft: true });
  }

  /** For tests. */
  get counts(): { sparks: number; splinters: number; smoke: number } {
    return { sparks: this.sparks.count, splinters: this.splinters.count, smoke: this.smoke.count };
  }

  /** `strength` 0 to 1; the normal points from the obstacle to the car. */
  crash(x: number, y: number, z: number, normalX: number, normalZ: number, strength: number): void {
    const spread = (width: number): number => (Math.random() - 0.5) * width;
    const throwUp = (cloud: ParticleCloud, count: number, speed: number, life: number, pick: () => THREE.Color): void => {
      for (let i = 0; i < count; i++) {
        const out = speed * (0.3 + Math.random());
        cloud.add({
          x: x + spread(0.5), y: y + spread(0.4), z: z + spread(0.5),
          vx: normalX * out * 0.5 + spread(speed * 1.6), vy: Math.random() * speed * 0.75, vz: normalZ * out * 0.5 + spread(speed * 1.6),
          life: life * (0.5 + Math.random()), color: pick(), alpha: 1,
        });
      }
    };
    if (strength > 0.12) throwUp(this.sparks, Math.round(strength * 60), 3 + strength * 5, 0.45, () => SPARK);
    if (strength > 0.3) throwUp(this.splinters, Math.round(strength * 85), 2.5 + strength * 4, 1.7, () => (Math.random() < 0.65 ? GLASS : PLASTIC));
    if (strength > 0.4) for (let i = 0; i < 6; i++) this.puff(x + spread(1), y, z + spread(1), TYRE_SMOKE, 0.3, 1.1);
  }

  /** Metal along a wall. */
  scrape(x: number, y: number, z: number, vx: number, vz: number): void {
    for (let i = 0; i < 2; i++) {
      this.sparks.add({
        x, y: y + Math.random() * 0.4, z, vx: vx * 0.4 + Math.random() - 0.5, vy: Math.random() * 2.5, vz: vz * 0.4 + Math.random() - 0.5, life: 0.3, color: SPARK, alpha: 1,
      });
    }
  }

  tyreSmoke(x: number, y: number, z: number, skid: number): void {
    this.puff(x, y + 0.15, z, TYRE_SMOKE, 0.24 * skid, 0.9);
  }

  /** Steam and smoke from a battered engine, the thicker the worse. */
  engineSmoke(dt: number, x: number, y: number, z: number, amount: number): void {
    this.untilPuff -= dt * amount;
    if (this.untilPuff > 0) return;
    this.untilPuff = 0.09;
    this.puff(x + Math.random() * 0.5 - 0.25, y, z + Math.random() * 0.5 - 0.25, ENGINE_SMOKE, 0.34, 1.9);
  }

  private puff(x: number, y: number, z: number, color: THREE.Color, alpha: number, life: number): void {
    this.smoke.add({ x, y, z, vx: Math.random() - 0.5, vy: 0.5 + Math.random() * 0.7, vz: Math.random() - 0.5, life: life * (0.7 + Math.random() * 0.6), color, alpha });
  }

  update(dt: number, ground: number): void {
    this.sparks.update(dt, ground);
    this.splinters.update(dt, ground);
    this.smoke.update(dt, ground);
  }

  clear(): void {
    for (const cloud of [this.sparks, this.splinters, this.smoke]) cloud.clear();
  }
}
