/** What the city needs to know about night: which materials then shine, and where the lamps are. The light itself is in `systems/daylight.ts`. */
import * as THREE from 'three';

export type TimeOfDay = 'day' | 'night';

/** 0 by day and 1 at night, shared by all shaders with colours of their own. */
export const nightLevel = { value: 0 };

/** Name of whatever hangs where the light of a street lamp comes from. */
export const LAMP_BULB = 'lamp-bulb';

/** World position of every street lamp below `scene`. Has to run before the city is merged into a few meshes. */
export function findLamps(scene: THREE.Object3D): THREE.Vector3[] {
  scene.updateMatrixWorld(true);
  const lamps: THREE.Vector3[] = [];
  scene.traverse((object) => {
    if (object.name === LAMP_BULB) lamps.push(new THREE.Vector3().setFromMatrixPosition(object.matrixWorld));
  });
  return lamps;
}

interface Look {
  emissive: number;
  emissiveIntensity: number;
  emissiveMap: THREE.Texture | null;
}

const looks = new WeakMap<THREE.Material, () => Look>();
/** Gives a material a glow that it only has at night. `look` is asked once, when night first falls. */
export function setNightLook(material: THREE.MeshStandardMaterial, look: () => Look): void {
  looks.set(material, look);
}

/** Materials of equal colour may only be merged if they also look the same at night. */
export const hasNightLook = (material: THREE.Material): boolean => looks.has(material);

/** For the picture of a sign that is lit after dark, whatever material it is used in. */
export function shinesAtNight<T extends THREE.Texture>(picture: T): T {
  picture.userData.shines = true;
  return picture;
}
const SIGN_GLOW = 0.55;

/** Size of a room along the walls and of a storey, for `litWindows`. */
const ROOM = { width: 6, height: 3.1 };
/** Window glass with a light behind some of the windows at night: `share` of all rooms, 0 to 1. */
export function litWindows<T extends THREE.MeshStandardMaterial>(glass: T, share = 0.5): T {
  setNightLook(glass, () => ({ emissive: 0xffa550, emissiveIntensity: 0.85, emissiveMap: glass.emissiveMap }));
  glass.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoom;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoom;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 room = floor(vRoom / vec3(${ROOM.width.toFixed(1)}, ${ROOM.height.toFixed(1)}, ${ROOM.width.toFixed(1)}));
        float lightOn = fract(sin(dot(room, vec3(12.99, 78.23, 37.72))) * 43758.5);
        totalEmissiveRadiance *= step(lightOn, ${share.toFixed(2)}) * (0.55 + lightOn);`);
  };
  glass.customProgramCacheKey = () => `lit-windows-${share}`;
  return glass;
}

/** Window in a painted facade: x, y, width and height in pixels. */
export type PaintedWindow = readonly [x: number, y: number, width: number, height: number];
/** Lights some of the windows that were painted into the picture of `facade`, listed in its `userData.windows`. */
export function litPaintedWindows(facade: THREE.MeshStandardMaterial, share = 0.3): THREE.MeshStandardMaterial {
  setNightLook(facade, () => {
    const canvas = document.createElement('canvas');
    const picture = facade.map?.image as HTMLCanvasElement;
    [canvas.width, canvas.height] = [picture.width / 2, picture.height / 2];
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to paint the lit windows.');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(0.5, 0.5);
    const windows = facade.map?.userData.windows as readonly PaintedWindow[];
    windows.forEach(([x, y, width, height], i) => {
      const chance = Math.abs(Math.sin((i + 1) * 12.9898) * 43758.5453) % 1;
      if (chance > share) return;
      ctx.fillStyle = ['#ffb866', '#ffd9a0', '#e8a050'][i % 3];
      ctx.fillRect(x, y, width, height);
    });
    const emissiveMap = new THREE.CanvasTexture(canvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = 4;
    return { emissive: 0xffffff, emissiveIntensity: 1, emissiveMap };
  });
  return facade;
}

/** Lamps shine brighter than the little light they are given by day, up to this. */
const LAMP_GAIN = 1.9;
const BRIGHTEST = 2.6;
/** An emissive colour below this is no lamp, but only keeps something from looking too dark in the shade. */
const LAMP_LUMINANCE = 0.12;

/** What a material looks like at night, given its look by day. Null if nothing changes. */
export function nightLookOf(material: THREE.MeshStandardMaterial): Look | null {
  const own = looks.get(material);
  if (own) return own();
  if (material.map?.userData.shines) return { emissive: 0xffffff, emissiveIntensity: SIGN_GLOW, emissiveMap: material.map };
  const { emissive, emissiveIntensity, emissiveMap } = material;
  const luminance = emissive.r * 0.21 + emissive.g * 0.72 + emissive.b * 0.07;
  if (luminance === 0 || emissiveIntensity === 0) return null;
  // Red tail lights and blue beacons are dark colours, but strong ones
  const strongest = Math.max(emissive.r, emissive.g, emissive.b);
  const isLamp = luminance > LAMP_LUMINANCE || strongest > 0.35;
  const gain = isLamp ? LAMP_GAIN : 0.15;
  return { emissive: emissive.getHex(), emissiveIntensity: Math.max(isLamp ? emissiveIntensity : 0, Math.min(BRIGHTEST, emissiveIntensity * gain)), emissiveMap };
}
