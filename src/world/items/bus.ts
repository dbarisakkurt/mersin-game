import * as THREE from 'three';
import type { BoxCollider } from '../../types';
import { addBusCabin } from './busCabin';
import { collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from './common';
import { addAxles, addLicensePlate, addTailLights, addVehicleCollider, createWheelMaterials } from './vehicleKit';

const LENGTH = 11.6;
const WIDTH = 2.54;
const HALF = LENGTH / 2;
const SIDE = WIDTH / 2;
/** Heights of the colour bands: yellow skirt, white panel, black glass, roof. */
const SKIRT = 0.32;
const PANEL = 0.78;
const GLASS = 1.42;
const ROOF = 2.72;
const TOP = 3.02;
/** Door centres along the bus, clear of the wheel arches. */
const DOORS = [4.55, 0.35, -4.3];
/** Lower and upper edge of the panes. */
const PANE = { bottom: 1.55, top: 2.55 } as const;
const DOOR_PANE = 0.62;
/** From where to where along the bus one can look in: seven panes and the window of the driver on the left, four panes between the doors on the right. */
const LEFT_PANES: ReadonlyArray<readonly [number, number]> = [
  ...[0, 1, 2, 3, 4, 5].map((i) => [-5.4 + i * 1.42, -4.1 + i * 1.42] as const), [3.12, 4.14], [4.3, 5.22],
];
const RIGHT_PANES: ReadonlyArray<readonly [number, number]> = [[-3.48, -2.0], [-1.88, -0.46], [1.16, 2.42], [2.54, 3.74]];
/** Who is in the bus: nobody when it is parked, only the driver, or passengers as well. */
export type BusCrew = 'none' | 'driver' | 'full';

/** Prism with the given side profile (x, y), as wide as the bus. */
function profile(points: ReadonlyArray<readonly [number, number]>, width: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2);
}

function addPart(group: THREE.Group, geometry: THREE.BufferGeometry, mat: THREE.Material): void {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

/**
 * Mersin's municipal "Sarı Limon" bus. From photos of the Karsan CNG buses:
 * white panels over a yellow skirt, one dark band of windows from the raked
 * windscreen to the back, through which one sees the people inside, a yellow frame around the front, three double doors
 * and a long white housing for the gas tanks on the roof. The front faces +X
 * and the doors are on the right (+Z).
 */
export function buildBus(
  scene: THREE.Object3D,
  x: number,
  z: number,
  rotY = 0,
  colliders?: BoxCollider[],
  route = '10',
  destination = 'KÜLTÜR PARK',
  plate = '33 MRS 10',
  crew: BusCrew = 'none'
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'city-bus';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const white = new THREE.MeshStandardMaterial({ color: 0xf5f5f1, roughness: 0.32 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf6cb12, roughness: 0.34 });
  const black = new THREE.MeshStandardMaterial({ color: 0x12171b, roughness: 0.14, metalness: 0.25 });
  const pane = new THREE.MeshStandardMaterial({ color: 0x33464f, roughness: 0.08, metalness: 0.35 });
  const clear = new THREE.MeshStandardMaterial({ color: 0x8fa9b2, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.24, depthWrite: false });
  const trim = new THREE.MeshStandardMaterial({ color: 0x24292d, roughness: 0.65 });
  const grey = new THREE.MeshStandardMaterial({ color: 0xb4babd, roughness: 0.5, metalness: 0.2 });
  const head = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffedc4, emissiveIntensity: 0.9, roughness: 0.25 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xc62e2e, emissive: 0xa51f1f, emissiveIntensity: 0.75, roughness: 0.4 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf08a1c, emissive: 0xc96210, emissiveIntensity: 0.4, roughness: 0.4 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x1d6fc0, roughness: 0.5 });

  // Body: stacked bands that share the raked front; the windscreen leans back
  const lean = (y: number): number => HALF - Math.max(0, y - GLASS) * 0.16 - Math.max(0, PANEL - y) * 0.12;
  const band = (y0: number, y1: number): ReadonlyArray<readonly [number, number]> => [
    [-HALF, y0], [lean(y0), y0], [lean(y1), y1], [-HALF, y1],
  ];
  addPart(group, profile(band(SKIRT, PANEL), WIDTH), yellow);
  addPart(group, profile(band(PANEL, GLASS), WIDTH), white);
  // Roof with rounded shoulders, extruded along the bus
  const cap = new THREE.Shape();
  cap.moveTo(-SIDE, ROOF);
  cap.lineTo(SIDE, ROOF);
  cap.quadraticCurveTo(SIDE, TOP, SIDE - 0.42, TOP);
  cap.lineTo(-SIDE + 0.42, TOP);
  cap.quadraticCurveTo(-SIDE, TOP, -SIDE, ROOF);
  const roofLength = HALF + lean(ROOF);
  addPart(
    group,
    new THREE.ExtrudeGeometry(cap, { depth: roofLength, bevelEnabled: false, curveSegments: 4 }).rotateY(Math.PI / 2).translate(-HALF, 0, 0),
    white
  );
  partBox(group, LENGTH - 0.5, 0.2, WIDTH - 0.3, trim, 0, SKIRT - 0.02, 0, false);

  // Side glazing: a black frame around clear panes
  for (const side of [-1, 1]) {
    const z0 = side * (SIDE - 0.055);
    const openings = side < 0 ? LEFT_PANES : [...RIGHT_PANES, ...DOORS.map((door) => [door - DOOR_PANE, door + DOOR_PANE] as const)].sort(([one], [other]) => one - other);
    for (const [y0, y1] of [[GLASS, PANE.bottom], [PANE.top, ROOF]]) partBox(group, HALF + lean(y1), y1 - y0, 0.06, black, (lean(y1) - HALF) / 2, (y0 + y1) / 2, z0);
    let from = -HALF;
    for (const [x0, x1] of [...openings, [lean(PANE.top), 0]]) {
      partBox(group, x0 - from, PANE.top - PANE.bottom, 0.06, black, (from + x0) / 2, (PANE.bottom + PANE.top) / 2, z0);
      from = x1;
    }
    for (const [x0, x1] of side < 0 ? LEFT_PANES : RIGHT_PANES) {
      partPanel(group, x1 - x0, PANE.top - PANE.bottom, clear, (x0 + x1) / 2, (PANE.bottom + PANE.top) / 2, side * (SIDE - 0.035), side > 0 ? 0 : Math.PI);
      partBox(group, x1 - x0, 0.03, 0.05, black, (x0 + x1) / 2, 2.32, side * (SIDE - 0.045), false);
    }
    partBox(group, LENGTH - 0.3, 0.035, 0.03, grey, -0.1, PANEL + 0.01, side * (SIDE + 0.005), false);
    // Wheel arches
    for (const wx of [-2.9, 3.0]) {
      const arch = new THREE.CircleGeometry(0.66, 14, 0, Math.PI);
      const mesh = new THREE.Mesh(arch, trim);
      mesh.position.set(wx, 0.5, side * (SIDE + 0.012));
      mesh.rotation.y = side > 0 ? 0 : Math.PI;
      group.add(mesh);
      partBox(group, 1.32, 0.2, 0.03, trim, wx, 0.41, side * (SIDE + 0.002), false);
    }
    partBox(group, 0.1, 0.1, 0.04, orange, 1.4, 0.95, side * (SIDE + 0.01), false);
  }
  // Three double doors, glazed to the floor; below the sill there is nothing to be seen behind the glass
  for (const dx of DOORS) {
    partBox(group, 1.42, GLASS - 0.38, 0.05, black, dx, (GLASS + 0.38) / 2, SIDE + 0.005, false);
    partBox(group, 1.42, 0.12, 0.05, black, dx, 2.6, SIDE + 0.005, false);
    for (const post of [-0.665, 0, 0.665]) partBox(group, post === 0 ? 0.08 : 0.09, 2.54 - GLASS, 0.05, black, dx + post, (2.54 + GLASS) / 2, SIDE + 0.005, false);
    for (const s of [-1, 1]) {
      partBox(group, 0.58, GLASS - 0.5, 0.04, pane, dx + s * 0.335, (GLASS + 0.5) / 2, SIDE + 0.022, false);
      partPanel(group, 0.58, 2.54 - GLASS, clear, dx + s * 0.335, (2.54 + GLASS) / 2, SIDE + 0.02);
      partCylinder(group, 0.018, 0.018, 1.1, yellow, dx + s * 0.09, 1.35, SIDE + 0.06, 6);
    }
  }

  const sideText = new THREE.MeshStandardMaterial({
    map: createTextTexture(
      [{ text: 'MERSİN BÜYÜKŞEHİR BELEDİYESİ', size: 46, color: '#1f4a86' }, { text: 'DOĞAL GAZLI ÇEVRECİ OTOBÜS', size: 28, color: '#3f7d33' }],
      '#f5f5f1', undefined, 1024, 128
    ),
    roughness: 0.4,
  });
  partPanel(group, 1.8, 0.225, sideText, -1.3, 1.12, SIDE + 0.012);
  partPanel(group, 3.1, 0.39, sideText, 0, 1.12, -SIDE - 0.012, Math.PI);

  // Front: windscreen in a yellow frame, LED sign, lamp clusters and bumper
  const rake = Math.atan(0.16);
  const frontAt = (y: number, out: number): number => lean(y) + out;
  partBox(group, 0.06, 0.34, WIDTH - 0.24, black, frontAt(2.54, 0.02), 2.54, 0, false).rotation.z = rake;
  const glass = partPanel(group, WIDTH - 0.24, 0.96, clear, frontAt(1.9, 0.03), 1.9, 0, Math.PI / 2);
  glass.rotation.order = 'ZYX';
  glass.rotation.z = rake;
  for (const side of [-1, 1]) {
    partBox(group, 0.12, ROOF - GLASS + 0.06, 0.13, yellow, frontAt(2.07, -0.02), 2.07, side * (SIDE - 0.05), false).rotation.z = rake;
    // Angular lamp cluster set into the white bumper
    partBox(group, 0.06, 0.34, 0.42, yellow, frontAt(0.98, 0.02), 0.98, side * 0.98, false);
    for (const dy of [-0.07, 0.09]) partCylinder(group, 0.075, 0.075, 0.05, head, frontAt(0.98, 0.05), 0.98 + dy, side * 0.98, 10).rotation.z = Math.PI / 2;
    partBox(group, 0.05, 0.06, 0.28, orange, frontAt(0.78, 0.03), 0.8, side * 0.98, false);
    // Mirror arms reaching forward from the roof corners
    partBox(group, 0.55, 0.07, 0.07, trim, HALF + 0.05, 2.66, side * (SIDE + 0.06), false);
    partBox(group, 0.16, 0.5, 0.24, trim, HALF + 0.28, 2.36, side * (SIDE + 0.1));
    const wiper = partBox(group, 0.03, 0.03, 0.85, trim, frontAt(1.55, 0.09), 1.56, side * 0.5, false);
    wiper.rotation.x = side * 0.22;
  }
  partBox(group, 0.07, 0.13, WIDTH - 0.02, yellow, frontAt(1.42, 0.02), 1.4, 0, false);
  partBox(group, 0.12, 0.12, WIDTH - 0.1, yellow, lean(ROOF) - 0.02, ROOF + 0.05, 0, false);
  partBox(group, 0.05, 0.3, WIDTH - 0.3, trim, frontAt(0.45, 0.02), 0.46, 0, false);
  for (const [i, sticker] of [blue, blue, blue].entries()) {
    partCylinder(group, 0.07, 0.07, 0.02, sticker, frontAt(1.18, 0.02), 1.2, 0.72 - i * 0.18, 12).rotation.z = Math.PI / 2;
  }
  const led = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: `${route}  ${destination}`, size: 78, color: '#ffb52e' }], '#0c0f11', undefined, 1024, 128),
    emissive: 0x3a2600,
    emissiveIntensity: 0.5,
    roughness: 0.4,
  });
  partPanel(group, WIDTH - 0.5, 0.27, led, frontAt(2.53, 0.07), 2.53, 0, Math.PI / 2);
  partPanel(group, 1.15, 0.2, led, 2.55, 2.58, SIDE + 0.01);
  partPanel(group, 1.3, 0.22, led, -HALF - 0.05, 2.5, 0, -Math.PI / 2);

  // Rear: window in a black wall over a white engine cover
  partBox(group, 0.08, 0.33, WIDTH - 0.06, black, -HALF + 0.03, GLASS + 0.165, 0, false);
  partBox(group, 0.08, 0.37, WIDTH - 0.06, black, -HALF + 0.03, ROOF - 0.185, 0, false);
  for (const side of [-1, 1]) partBox(group, 0.08, 0.6, 0.24, black, -HALF + 0.03, 2.05, side * (SIDE - 0.15), false);
  partPanel(group, WIDTH - 0.54, 0.6, clear, -HALF, 2.05, 0, -Math.PI / 2);
  partBox(group, 0.05, 0.62, 1.7, white, -HALF - 0.015, 1.12, 0, false);
  for (let i = 0; i < 4; i++) partBox(group, 0.03, 0.035, 1.35, trim, -HALF - 0.05, 0.98 + i * 0.1, 0, false);
  for (const side of [-1, 1]) partBox(group, 0.05, 0.14, 0.24, orange, -HALF - 0.02, 1.62, side * 1.03, false);
  addTailLights(group, HALF + 0.02, 1.03, 1.3, tail, 0.24, 0.42);
  partBox(group, 0.08, 0.22, WIDTH - 0.06, trim, -HALF - 0.02, 0.42, 0, false);

  // Roof: long tank housing with sloped ends, air conditioning and hatch
  addPart(group, profile([[-0.9, TOP - 0.02], [4.6, TOP - 0.02], [4.1, TOP + 0.36], [-0.5, TOP + 0.36]], 1.95), white);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) partBox(group, 0.3, 0.14, 0.03, grey, -0.05 + i * 0.47, TOP + 0.17, side * 0.985, false);
  }
  addPart(group, profile([[-4.6, TOP - 0.02], [-2.2, TOP - 0.02], [-2.4, TOP + 0.22], [-4.4, TOP + 0.22]], 1.7), white);
  for (const fx of [-3.9, -2.9]) partCylinder(group, 0.32, 0.32, 0.04, trim, fx, TOP + 0.23, 0, 14);

  addAxles(group, 5.9, 1.12, 0.48, 0.3, createWheelMaterials());
  addLicensePlate(group, frontAt(0.6, 0.06), 0.62, 0, Math.PI / 2, plate);
  addLicensePlate(group, -HALF - 0.06, 0.68, 0, -Math.PI / 2, plate);

  collapseByMaterial(group);
  // Not merged with the body, so that the driver can leave
  const seed = [...`${plate}${route}${destination}`].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7);
  addBusCabin(group, { seed, driver: crew !== 'none', passengers: crew === 'full' });
  scene.add(group);
  addVehicleCollider(colliders, x, z, 12.0, 2.9, rotY, 'city bus', { plate, vehicle: 'bus', route, destination, isEmpty: true });
  return group;
}
