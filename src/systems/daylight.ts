/** Day and night: sky, sun or moon, glowing windows and signs, and the light of street lamps and headlights. */
import * as THREE from 'three';
import type { Backdrop } from '../world/backdrop';
import { isAnimated } from '../world/items/common';
import { nightLevel, nightLookOf, type TimeOfDay } from '../world/night';
import { exposure, toSceneColor } from './toneCurve';

interface Mood {
  sky: number;
  fog: number;
  haze: number;
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  /** Sun or moon. */
  key: number;
  keyIntensity: number;
  exposure: number;
}
const MOODS: Record<TimeOfDay, Mood> = {
  // Warm golden-hour Mediterranean sun
  day: { sky: 0x9acde2, fog: 0xeadbc5, haze: 0.00115, hemiSky: 0xbbe4ff, hemiGround: 0xc49f73, hemi: 0.5, key: 0xfff1d6, keyIntensity: 2.2, exposure: 1.08 },
  night: { sky: 0x0a1020, fog: 0x272a3c, haze: 0.0014, hemiSky: 0x5f7fc0, hemiGround: 0x4a4038, hemi: 0.5, key: 0xa9c1f2, keyIntensity: 0.6, exposure: 1.16 },
};

/** Real lights that follow the player from lamp to lamp; more of them cost too much, as every surface is lit by each. */
const LAMP_LIGHTS = 5;
const LAMP_REACH = 26;
const LAMP_POWER = 34;
/** A street lamp hangs this high; lower ones are weaker, or the pavement below them would be white. */
const LAMP_HEIGHT = 6;
const lampStrength = (y: number): number => Math.min(1, (y / LAMP_HEIGHT) ** 2);
/** Look for the closest lamps again after this many metres. */
const LOOK_AGAIN = 1.5;
/** Pools of light on the asphalt, in metres from the lamp. */
const POOL_RADIUS = 11;
const HALO_SIZE = 2.6;
/** Squares of the map in which lamps are drawn or skipped together. */
const CELL = 300;
const POOL_VIEW = 520;
/** Cars whose headlights light the road. */
const MOST_CARS = 48;
const BEAM = { length: 17, width: 7.5 };

export interface Headlight {
  x: number;
  y: number;
  z: number;
  /** 0 points towards +Z. */
  yaw: number;
}

/** Added to what is already on the screen, so that kerbs and markings stay visible in the light. */
function lightMaterial(map: THREE.Texture, color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map, color, transparent: true, depthWrite: false, toneMapped: false, fog: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

function paintedTexture(size: number, brightness: (u: number, v: number) => number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to paint the light of a lamp.');
  const image = c.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const value = Math.round(255 * Math.max(0, Math.min(1, brightness(((i % size) + 0.5) / size, (Math.floor(i / size) + 0.5) / size))));
    image.data.set([value, value, value, 255], i * 4);
  }
  c.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(canvas);
}

const roundGlow = (u: number, v: number): number => Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2);
/** Two cones side by side, brightest a few metres ahead; v = 1 is at the bumper. */
const beamGlow = (u: number, v: number): number => {
  const ahead = 1 - v;
  const cone = (middle: number): number => Math.max(0, 1 - Math.abs(u - 0.5 - middle * (0.6 + ahead)) / (0.1 + ahead * 0.3)) ** 1.5;
  return (cone(-0.1) + cone(0.1)) * 0.7 * Math.min(1, ahead * 9) * (1 - ahead) ** 1.2;
};

/**
 * Haze is mixed in as the eye sees brightness. In the open-ended light of the city its bright colour would
 * otherwise cover everything at half the distance.
 */
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
  'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
  'vec3 hazy = mix( sqrt( max( gl_FragColor.rgb, 0.0 ) ), sqrt( fogColor ), fogFactor );\n\tgl_FragColor.rgb = hazy * hazy;'
);

export class Daylight {
  public time: TimeOfDay = 'day';
  /** From the middle of what the player sees towards the sun or moon. */
  public readonly offset = new THREE.Vector3(62, 84, 52);
  public readonly key: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly background = new THREE.Color();
  private readonly fog = new THREE.FogExp2(0, 0);
  /** Everything that only exists at night; built when it is first needed. */
  private night: { group: THREE.Group; lights: THREE.PointLight[]; beams: THREE.InstancedMesh; headlight: THREE.SpotLight } | null = null;
  /** Looks of all glowing materials by day, to go back to. */
  private readonly byDay = new Map<THREE.MeshStandardMaterial, { emissive: number; emissiveIntensity: number; emissiveMap: THREE.Texture | null }>();
  private readonly lastLook = new THREE.Vector3(Infinity, 0, 0);
  private lamps: readonly THREE.Vector3[] = [];

  constructor(private readonly scene: THREE.Scene, private readonly renderer: THREE.WebGLRenderer) {
    this.hemi = new THREE.HemisphereLight();
    this.hemi.position.set(0, 120, 0);
    this.key = new THREE.DirectionalLight();
    this.key.position.copy(this.offset);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const { camera } = this.key.shadow;
    camera.near = 10;
    camera.far = 300;
    camera.left = camera.bottom = -105;
    camera.right = camera.top = 105;
    this.key.shadow.bias = -0.0005;
    scene.background = this.background;
    scene.fog = this.fog;
    scene.add(this.hemi, this.key, this.key.target);
    this.applyMood();
  }

  private applyMood(): void {
    const mood = MOODS[this.time];
    this.background.setHex(mood.sky);
    exposure.value = mood.exposure;
    // Fades into the sky, which is painted in the colours of the screen too
    toSceneColor(this.fog.color.setHex(mood.fog), mood.exposure);
    this.fog.density = mood.haze;
    this.hemi.color.setHex(mood.hemiSky);
    this.hemi.groundColor.setHex(mood.hemiGround);
    this.hemi.intensity = mood.hemi;
    this.key.color.setHex(mood.key);
    this.key.intensity = mood.keyIntensity;
    this.renderer.toneMappingExposure = mood.exposure;
  }

  /** Changes to day or night at once. `lamps` are the street lamps of the city. */
  public set(time: TimeOfDay, lamps: readonly THREE.Vector3[], backdrop: Backdrop): void {
    if (time === this.time) return;
    this.time = time;
    this.lamps = lamps;
    nightLevel.value = time === 'night' ? 1 : 0;
    this.applyMood();
    backdrop.setNight(time === 'night');
    if (time === 'night') {
      this.lightMaterials();
      this.night ??= this.buildNight();
      this.lastLook.setX(Infinity);
    } else {
      for (const [material, { emissive, emissiveIntensity, emissiveMap }] of this.byDay) {
        // Those whose map stays the same need no new shader
        if (material.emissiveMap !== emissiveMap) material.needsUpdate = true;
        material.emissive.setHex(emissive);
        Object.assign(material, { emissiveIntensity, emissiveMap });
      }
      this.byDay.clear();
    }
    if (this.night) this.night.group.visible = time === 'night';
    this.renderer.shadowMap.needsUpdate = true;
  }

  private lightMaterials(): void {
    const seen = new Set<THREE.Material>();
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (seen.has(material)) continue;
        seen.add(material);
        // Traffic lights, beacons and the like set their own brightness all the time
        if (!(material instanceof THREE.MeshStandardMaterial) || isAnimated(material)) continue;
        const look = nightLookOf(material);
        if (!look) continue;
        this.byDay.set(material, { emissive: material.emissive.getHex(), emissiveIntensity: material.emissiveIntensity, emissiveMap: material.emissiveMap });
        if (material.emissiveMap !== look.emissiveMap) material.needsUpdate = true;
        material.emissive.setHex(look.emissive);
        material.emissiveIntensity = look.emissiveIntensity;
        material.emissiveMap = look.emissiveMap;
      }
    });
  }

  private buildNight(): NonNullable<typeof this.night> {
    const group = new THREE.Group();
    group.name = 'night-lights';
    const glow = paintedTexture(128, (u, v) => roundGlow(u, v) ** 1.6);

    const cells = new Map<string, THREE.Vector3[]>();
    for (const lamp of this.lamps) {
      const key = `${Math.floor(lamp.x / CELL)}|${Math.floor(lamp.z / CELL)}`;
      cells.set(key, [...(cells.get(key) ?? []), lamp]);
    }
    const poolShape = new THREE.PlaneGeometry(POOL_RADIUS * 2, POOL_RADIUS * 2).rotateX(-Math.PI / 2);
    const poolMaterial = lightMaterial(glow, 0x5e4526);
    const haloMaterial = new THREE.PointsMaterial({
      map: paintedTexture(64, (u, v) => roundGlow(u, v) ** 3), color: 0xffc67a, size: HALO_SIZE, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    });
    const matrix = new THREE.Matrix4();
    const shade = new THREE.Color();
    for (const lamps of cells.values()) {
      const pools = new THREE.InstancedMesh(poolShape, poolMaterial, lamps.length);
      // The bulbs hang four or six metres above the pavement
      lamps.forEach(({ x, y, z }, i) => pools.setMatrixAt(i, matrix.makeScale(y > 5 ? 1 : 0.7, 1, y > 5 ? 1 : 0.7).setPosition(x, 0.05, z)));
      lamps.forEach(({ y }, i) => pools.setColorAt(i, shade.setScalar(lampStrength(y))));
      pools.computeBoundingSphere();
      const halos = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lamps), haloMaterial);
      halos.geometry.computeBoundingSphere();
      group.add(pools, halos);
    }

    const beams = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(BEAM.width, BEAM.length).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, BEAM.length / 2),
      lightMaterial(paintedTexture(128, beamGlow), 0x6b6250), MOST_CARS
    );
    beams.name = 'headlight-beams';
    beams.frustumCulled = false;
    beams.count = 0;
    group.add(beams);

    const lights = Array.from({ length: LAMP_LIGHTS }, () => new THREE.PointLight(0xffc98a, 0, LAMP_REACH, 1.4));
    const headlight = new THREE.SpotLight(0xfff0d2, 0, 55, 0.5, 0.65, 1.2);
    group.add(...lights, headlight, headlight.target);
    this.scene.add(group);
    return { group, lights, beams, headlight };
  }

  /** `driven` is the car of the player while someone sits in it, `cars` those of the others. */
  public update(viewer: THREE.Vector3, driven: Headlight | null, cars: readonly Headlight[]): void {
    if (this.time !== 'night' || !this.night) return;
    const { group, lights, beams, headlight } = this.night;
    if (this.lastLook.distanceToSquared(viewer) > LOOK_AGAIN ** 2) {
      this.lastLook.copy(viewer);
      for (const child of group.children) {
        const sphere = child instanceof THREE.InstancedMesh && child !== beams ? child.boundingSphere : child instanceof THREE.Points ? (child.geometry as THREE.BufferGeometry).boundingSphere : null;
        if (sphere) child.visible = sphere.center.distanceTo(viewer) - sphere.radius < (child instanceof THREE.Points ? POOL_VIEW * 1.6 : POOL_VIEW);
      }
      const reach = LAMP_REACH * 2.2;
      const near = this.lamps
        .map((lamp) => ({ lamp, distance: Math.hypot(lamp.x - viewer.x, lamp.z - viewer.z) }))
        .filter(({ distance }) => distance < reach)
        .sort((a, b) => a.distance - b.distance);
      // Fades towards the first lamp without a light, so that nothing jumps when they change places
      const limit = near[LAMP_LIGHTS]?.distance ?? reach;
      lights.forEach((light, i) => {
        const found = i < near.length ? near[i] : null;
        light.intensity = found ? LAMP_POWER * lampStrength(found.lamp.y) * Math.min(1, Math.max(0, (limit - found.distance) / 8)) : 0;
        if (found) light.position.copy(found.lamp).setY(found.lamp.y - 0.25);
      });
    }

    headlight.intensity = driven ? 90 : 0;
    if (driven) {
      const [sin, cos] = [Math.sin(driven.yaw), Math.cos(driven.yaw)];
      headlight.position.set(driven.x + sin * 2, driven.y + 0.9, driven.z + cos * 2);
      headlight.target.position.set(driven.x + sin * 22, driven.y - 0.4, driven.z + cos * 22);
    }

    const matrix = new THREE.Matrix4();
    beams.count = 0;
    for (const { x, y, z, yaw } of cars) {
      if (beams.count >= MOST_CARS) break;
      if (Math.hypot(x - viewer.x, z - viewer.z) > 260) continue;
      beams.setMatrixAt(beams.count++, matrix.makeRotationY(yaw).setPosition(x + Math.sin(yaw) * 2.2, y + 0.06, z + Math.cos(yaw) * 2.2));
    }
    beams.instanceMatrix.needsUpdate = true;
  }
}
