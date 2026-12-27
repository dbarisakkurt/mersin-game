/**
 * Ordinary cars for the kerbs and car parks, seen by the hundred: one mesh for
 * the paint, one for glass, chrome and lamps, one for tyres and trim, so that
 * every copy can be drawn as an instance in its own colour.
 * The front is +Z and the wheels stand on y = 0.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carParts, colored } from './carParts';
import { CAR_SHAPES, type StreetCarBody } from './carShapes';
import { mirrorFinish } from './mirrorFinish';
import { TAIL_LIGHT } from './vehicleKit';

/** Look of the merged finishes. */
export const shinyFinish = mirrorFinish(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.4 }));
export const matteFinish = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 });
const paint = mirrorFinish(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.25 }));
const tailLight = new THREE.MeshStandardMaterial({ color: 0xa01512, emissive: 0x7a0d0d, emissiveIntensity: 0.4, roughness: 0.2, name: TAIL_LIGHT });

/** Plate with its blue strip and a hint of writing. */
function plainPlate([x, y, z]: readonly [number, number, number], end: 1 | -1): THREE.BufferGeometry[] {
  const plate = (w: number, h: number, d: number, dx: number, hex: number): THREE.BufferGeometry =>
    colored(new THREE.BoxGeometry(w, h, d).translate(x + dx * end, y, z), hex);
  return [plate(0.52, 0.115, 0.02, 0, 0xf0efe9), plate(0.05, 0.115, 0.024, -0.235, 0x1d4a9c), ...[-0.13, 0, 0.14].map((dx) => plate(0.085, 0.06, 0.024, dx, 0x202224))];
}

function taxiSign(roof: number): THREE.BufferGeometry[] {
  return [
    colored(new THREE.BoxGeometry(0.62, 0.17, 0.2).translate(0, roof + 0.1, -0.25), 0xf7d548),
    ...[-0.18, -0.06, 0.06, 0.18].map((x) => colored(new THREE.BoxGeometry(0.06, 0.08, 0.21).translate(x, roof + 0.1, -0.25), 0x1f2224)),
  ];
}

const cache = new Map<string, Record<'paint' | 'shiny' | 'matte', THREE.BufferGeometry>>();

/** Geometry of a whole parked car; `bare` leaves out what a builder of single cars adds itself. */
function parkedGeometry(body: StreetCarBody, bare: boolean): Record<'paint' | 'shiny' | 'matte', THREE.BufferGeometry> {
  const key = `${body}|${bare}`;
  const known = cache.get(key);
  if (known) return known;
  const parts = carParts(body);
  const extras = bare ? [] : [
    ...plainPlate(parts.plates.front, 1), ...plainPlate(parts.plates.back, -1), ...(CAR_SHAPES[body].taxiSign ? taxiSign(parts.roof) : []),
  ];
  const wheels = parts.wheels.map(({ x, z, geometry }) => geometry.clone().translate(x, parts.wheelRadius, z));
  const made = {
    paint: parts.paint,
    shiny: mergeGeometries([parts.shiny, colored(parts.head.clone(), 0xe4eaee), ...(bare ? [] : [colored(parts.tail.clone(), 0xa01512)])], false),
    matte: mergeGeometries([parts.matte, ...wheels, ...extras], false),
  };
  cache.set(key, made);
  return made;
}

/**
 * One car as three meshes; the one called `paint` takes the colour of each
 * instance. A `bare` car has no plates or taxi sign, and its tail lights are a mesh of their own.
 */
export function buildStreetCar(body: StreetCarBody, paintMaterial: THREE.Material = paint, bare = false): THREE.Group {
  const group = new THREE.Group();
  group.name = `street-car-${body}`;
  const geometry = parkedGeometry(body, bare);
  for (const [name, material] of [['paint', paintMaterial], ['shiny', shinyFinish], ['matte', matteFinish]] as const) {
    const mesh = new THREE.Mesh(geometry[name], material);
    mesh.name = name;
    // Glass and lamps lie on the painted shell, which casts the shadow
    mesh.castShadow = name !== 'shiny';
    mesh.userData.noShadow = !mesh.castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (bare) group.add(new THREE.Mesh(carParts(body).tail, tailLight));
  return group;
}
