import * as THREE from 'three';
import type { BoxCollider, BuildingFootprint } from '../../types';
import { slab, type GroundPainter, type Layer } from '../build/ground';
import type { CityMaterials } from '../build/materials';
import { addFlagpole, collapseByMaterial, createTextTexture, partBox, partCylinder, partPanel } from '../items/common';
import { buildParkingGate } from '../items/parkingGate';
import { toWorld } from '../plots';
import { buildParkedCar, buildTaxi, buildTree, buildStreetLamp, buildBus } from '../props';
import { addBoxCollider } from './shared';
import { litWindows } from '../night';

/**
 * Çukurova Uluslararası Havalimanı, laid out from the road (+Z) to the runway
 * (-Z), which runs east to west as the real one does.
 */
const TERMINAL = { width: 150, depth: 44, height: 17, z: -4 };
const FRONT = TERMINAL.z + TERMINAL.depth / 2;
const BACK = TERMINAL.z - TERMINAL.depth / 2;
const APRON = { width: 300, near: BACK, far: BACK - 74 };
const TAXIWAY = { z: -142, width: 18 };
export const RUNWAY = { z: -212, width: 40, length: 940 };
const CAR_PARK = { x: 0, z: 78, width: 128, depth: 42 };
const DRIVE = { z: FRONT + 14, width: 14, gates: [-96, 96], gateWidth: 13 };
/** One way through the car park, from the western gate to the eastern one; a barrier stands at each end. */
const CAR_PARK_LANE = { width: 7, barriers: [-CAR_PARK.width / 2 - 1.5, CAR_PARK.width / 2 + 1.5] };
/** Bollards along the kerb, too close together for a car. */
const BOLLARDS = { from: -96, to: 96, step: 1.6, z: DRIVE.z - DRIVE.width / 2 - 0.6 };
const STANDS = [-105, -38, 38, 105];
const ENTRANCES = [[-45, 'GELİŞ • ARRIVALS'], [45, 'GİDİŞ • DEPARTURES']] as const;
const SIGN = { x: -72, z: 107 };

export interface AirportSite {
  scene: THREE.Object3D;
  colliders: BoxCollider[];
  buildings: BuildingFootprint[];
}

/** Runway, taxiways, apron and roads, painted on the ground. */
export function paintAirport(ground: GroundPainter, at: { x: number; z: number; rotY: number }, materials: CityMaterials, roadZ: number): void {
  const concrete = new THREE.MeshStandardMaterial({ color: 0xa9a79f, roughness: 0.95 });
  const area = (layer: Layer, material: THREE.Material, x: number, z: number, width: number, depth: number): void => {
    // Long strips are cut up so that the texture and the view culling stay regular
    const pieces = Math.max(1, Math.round(width / 120));
    for (let i = 0; i < pieces; i++) {
      const centre = toWorld(at, x - width / 2 + (width / pieces) * (i + 0.5), z);
      const geometry = slab(centre.x, centre.z, width / pieces, depth, at.rotY);
      const uv = geometry.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * width) / pieces / 12, (uv.getY(k) * depth) / 12);
      ground.add(layer, material, geometry);
    }
  };
  const line = (x: number, z: number, width: number, depth: number, material = materials.white): void => area('marking', material, x, z, width, depth);

  // Mown grass around the runway
  area('verge', materials.grass, 0, -175, 960, 160);
  area('street', materials.asphalt, 0, RUNWAY.z, RUNWAY.length, RUNWAY.width);
  area('street', materials.asphalt, 0, TAXIWAY.z, RUNWAY.length * 0.92, TAXIWAY.width);
  for (const x of [-424, -150, 150, 424]) area('street', materials.asphalt, x, (RUNWAY.z + TAXIWAY.z) / 2, 18, TAXIWAY.z - RUNWAY.z);
  for (const x of [-90, 90]) area('street', materials.asphalt, x, (APRON.far + TAXIWAY.z) / 2, 20, APRON.far - TAXIWAY.z);
  area('street', concrete, 0, (APRON.near + APRON.far) / 2, APRON.width, APRON.near - APRON.far);

  for (const side of [-1, 1]) {
    line(0, RUNWAY.z + side * (RUNWAY.width / 2 - 1), RUNWAY.length - 8, 0.8);
    line(0, TAXIWAY.z + side * (TAXIWAY.width / 2 - 0.8), RUNWAY.length * 0.92, 0.25, materials.yellow);
    // Threshold bars, touchdown and aiming point marks
    for (let bar = 0; bar < 12; bar++) line(side * (RUNWAY.length / 2 - 24), RUNWAY.z - 16.5 + bar * 3, 28, 1.6);
    for (const mark of [-1, 1]) {
      line(side * (RUNWAY.length / 2 - 150), RUNWAY.z + mark * 8, 42, 5);
      for (let stripe = 0; stripe < 3; stripe++) line(side * (RUNWAY.length / 2 - 96), RUNWAY.z + mark * (6 + stripe * 2.6), 20, 1.5);
    }
  }
  for (let x = -RUNWAY.length / 2 + 80; x <= RUNWAY.length / 2 - 80; x += 45) line(x, RUNWAY.z, 26, 0.8);
  line(0, TAXIWAY.z, RUNWAY.length * 0.92, 0.3, materials.yellow);
  // Zebra crossings in front of both entrances, red safety lines around the stands
  for (const [x] of ENTRANCES) {
    for (let stripe = -3; stripe <= 3; stripe++) line(x + stripe * 1.1, DRIVE.z, 0.55, DRIVE.width - 1.5);
  }
  const red = new THREE.MeshStandardMaterial({ color: 0xc23a32, roughness: 0.9 });
  for (const x of STANDS) {
    for (const side of [-1, 1]) line(x + side * 25, APRON.near - 32, 0.3, 50, red);
    line(x, APRON.near - 57, 50, 0.3, red);
  }
  line(0, APRON.near - 63, APRON.width - 8, 0.3, materials.yellow);
  for (const x of STANDS) {
    line(x, APRON.near - 36, 0.3, 62, materials.yellow);
    line(x, APRON.near - 14, 9, 0.35, materials.yellow);
  }

  // Forecourt, drop-off road and the way to the highway
  area('sidewalk', materials.sidewalk, 0, FRONT + 2.5, 210, 9);
  area('street', materials.asphalt, 0, DRIVE.z, 210, DRIVE.width);
  for (const x of DRIVE.gates) area('street', materials.asphalt, x, (DRIVE.z + roadZ) / 2, DRIVE.gateWidth, roadZ - DRIVE.z);
  area('street', materials.asphalt, 0, CAR_PARK.z, CAR_PARK.width, CAR_PARK.depth);
  const reach = DRIVE.gates[1] - DRIVE.gateWidth / 2 - CAR_PARK.width / 2 + 0.4;
  for (const side of [-1, 1]) {
    const x = side * (CAR_PARK.width / 2 + reach / 2);
    area('street', materials.asphalt, x, CAR_PARK.z, reach, CAR_PARK_LANE.width);
    for (const edge of [-1, 1]) line(x, CAR_PARK.z + edge * (CAR_PARK_LANE.width / 2 - 0.3), reach - 1, 0.15);
  }
  for (const x of CAR_PARK_LANE.barriers) line(x - 2.6, CAR_PARK.z, 0.45, CAR_PARK_LANE.width - 1.2);
  area('verge', materials.grass, 0, 70, 300, 80);
  for (let x = -100; x <= 96; x += 9) line(x, DRIVE.z, 3.6, 0.17);
  for (const z of [CAR_PARK.z - 12, CAR_PARK.z + 12]) {
    for (let x = -CAR_PARK.width / 2 + 4; x <= CAR_PARK.width / 2 - 4; x += 3) line(x, z, 0.12, 5.4);
  }
}

function buildAirliner(tailColor: number): THREE.Group {
  const plane = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f4f5, roughness: 0.32, metalness: 0.2 });
  const livery = new THREE.MeshStandardMaterial({ color: tailColor, roughness: 0.4 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x9aa2a9, roughness: 0.4, metalness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2229, roughness: 0.25, metalness: 0.4 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    plane.add(mesh);
    return mesh;
  };
  // Fuselage along Z with the nose at +Z
  const outline = [[0, 18.9], [0.55, 18.6], [1.15, 17.8], [1.65, 16.4], [1.95, 14.4], [2, 12], [2, -8], [1.75, -12.5], [1.1, -16.5], [0.35, -19], [0, -19.2]];
  add(new THREE.LatheGeometry(outline.map(([r, z]) => new THREE.Vector2(r, z)), 22).rotateX(Math.PI / 2).translate(0, 3.6, 0), white);
  // Swept shapes: [x, z] outline, extruded to `thickness`
  const fin = (points: number[][], thickness: number): THREE.BufferGeometry => {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
    return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).rotateX(Math.PI / 2);
  };
  for (const side of [-1, 1]) {
    const wing = add(fin([[0, 4.5], [17, -4.4], [17, -6.2], [6, -2.6], [0, -2.8]].map(([x, z]) => [x * side, z]), 0.42), white);
    wing.position.set(side * 1.2, 3, 0);
    wing.rotation.z = side * 0.08;
    const winglet = add(new THREE.BoxGeometry(0.16, 1.9, 1.5), livery);
    winglet.position.set(side * 18.2, 5.2, -5.4);
    winglet.rotation.set(-0.35, 0, side * -0.2);
    const stabiliser = add(fin([[0, -14.6], [6.4, -18], [6.4, -19.2], [0, -17.9]].map(([x, z]) => [x * side, z]), 0.22), white);
    stabiliser.position.y = 4.4;
    const engine = add(new THREE.CylinderGeometry(1.05, 0.85, 4.2, 18).rotateX(Math.PI / 2), white);
    engine.position.set(side * 6.2, 1.85, 3);
    const intake = add(new THREE.CylinderGeometry(0.88, 0.88, 0.1, 18).rotateX(Math.PI / 2), dark);
    intake.position.set(side * 6.2, 1.85, 5.1);
    for (const [x, z] of [[2.3, -1.6]]) {
      partCylinder(plane, 0.12, 0.12, 1.6, grey, side * x, 1.4, z);
      const wheels = add(new THREE.CylinderGeometry(0.55, 0.55, 0.8, 14).rotateZ(Math.PI / 2), dark);
      wheels.position.set(side * x, 0.55, z);
    }
    // Pylon and the coloured line below the windows
    partBox(plane, 0.3, 0.9, 2.6, grey, side * 6.2, 2.75, 2, false);
    partBox(plane, 0.05, 0.22, 27, livery, side * 1.99, 3.45, 0.5, false);
    // Window line and doors
    for (let z = -11; z <= 12.4; z += 0.9) partBox(plane, 0.05, 0.42, 0.3, dark, side * 1.95, 4.15, z, false);
    for (const z of [13.6, -12.2]) partBox(plane, 0.08, 1.8, 0.9, grey, side * (z > 0 ? 1.95 : 1.76), 3.9, z, false);
  }
  add(new THREE.LatheGeometry([[2.02, 11], [2.02, -7.5]].map(([r, along]) => new THREE.Vector2(r, along)), 10, Math.PI * 0.68, Math.PI * 0.64).rotateX(Math.PI / 2).translate(0, 3.6, 0), grey);
  const tail = add(new THREE.ExtrudeGeometry(new THREE.Shape([[-12.8, 0], [-17.4, 6.6], [-19.6, 6.6], [-18.4, 0]].map(([z, y]) => new THREE.Vector2(-z, y))), { depth: 0.3, bevelEnabled: false }).rotateY(Math.PI / 2), livery);
  tail.position.set(-0.15, 5.1, 0);
  partCylinder(plane, 0.1, 0.1, 1.6, grey, 0, 1.3, 13);
  const nose = add(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 12).rotateZ(Math.PI / 2), dark);
  nose.position.set(0, 0.42, 13);
  const cockpit = partBox(plane, 2.2, 0.55, 0.5, dark, 0, 4.55, 16.55, false);
  cockpit.rotation.x = -0.75;
  collapseByMaterial(plane);
  return plane;
}

/** Porches, louvres, a lit departure hall behind the glass and plant on the roof. */
function addFacadeDetails(terminal: THREE.Group, frame: THREE.Material, glass: THREE.Material, stone: THREE.Material): void {
  const { width, depth, height } = TERMINAL;
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b343b, roughness: 0.5, metalness: 0.3 });
  const warm = new THREE.MeshStandardMaterial({ color: 0xe9cf9f, roughness: 0.5, emissive: 0xffc97e, emissiveIntensity: 0.4 });
  const louvre = new THREE.MeshStandardMaterial({ color: 0xb9c2c8, roughness: 0.45, metalness: 0.5 });
  const front = depth / 2;
  for (const face of [-1, 1]) {
    for (const y of [2.9, 8.6, 10.7]) partBox(terminal, width - 8, 0.14, 0.3, frame, 0, y, face * (front + 0.12), false);
    // Sunshades above the upper glass
    for (let slat = 0; slat < 4; slat++) partBox(terminal, width - 8, 0.08, 0.9, louvre, 0, 11.6 + slat * 0.42, face * (front + 0.5), false);
  }
  // Rows of lamps shining through the ground floor
  for (let x = -62; x <= 62; x += 8.8) partBox(terminal, 6.4, 0.5, 0.06, warm, x, 5.6, front + 0.06, false);
  for (const [x] of ENTRANCES) {
    // Porch with sliding doors, a glass roof and a mat
    for (const side of [-1, 1]) partBox(terminal, 0.5, 4.2, 4.4, frame, x + side * 6.2, 2.1, front + 2.2);
    partBox(terminal, 14, 0.5, 5.4, frame, x, 4.35, front + 2.6);
    partBox(terminal, 12, 3.7, 0.12, glass, x, 1.9, front + 4.2, false);
    for (const dx of [-4, -1.4, 1.4, 4]) partBox(terminal, 0.14, 3.7, 0.2, dark, x + dx, 1.9, front + 4.25, false);
    partBox(terminal, 2.6, 0.06, 0.3, dark, x, 2.9, front + 4.28, false);
    partBox(terminal, 7, 0.03, 2, dark, x, 0.22, front + 5.6, false);
    // Trolleys pushed into each other
    for (let cart = 0; cart < 9; cart++) {
      const at = x + 9 + cart * 0.42;
      partBox(terminal, 0.05, 0.75, 0.6, louvre, at, 0.72, front + 3, false);
      partBox(terminal, 0.7, 0.06, 0.6, dark, at, 0.42, front + 3, false);
    }
    partBox(terminal, 0.08, 0.12, 0.66, warm, x + 8.8, 1.1, front + 3, false);
  }
  // Cladding joints and escape doors on the closed ends
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + 4.02);
    for (let z = -20; z <= 20; z += 4) partBox(terminal, 0.05, height - 3, 0.06, dark, x, (height - 3) / 2, z, false);
    for (const y of [3.5, 7, 10.5]) partBox(terminal, 0.05, 0.06, depth + 1.6, dark, x, y, 0, false);
    partBox(terminal, 0.1, 2.4, 1.4, dark, x, 1.4, 6, false);
    partBox(terminal, 0.1, 1.2, 26, glass, x, 8.7, -2, false);
  }
  // Bollards, benches and bins along the pavement
  for (let x = BOLLARDS.from; x <= BOLLARDS.to; x += BOLLARDS.step) partCylinder(terminal, 0.13, 0.13, 0.95, louvre, x, 0.47, BOLLARDS.z - TERMINAL.z, 8);
  for (let x = -72; x <= 72; x += 18) {
    if (ENTRANCES.some(([entrance]) => Math.abs(entrance - x) < 9)) continue;
    partBox(terminal, 3, 0.1, 0.55, stone, x, 0.62, front + 2, false);
    for (const dx of [-1.1, 1.1]) partBox(terminal, 0.12, 0.45, 0.5, dark, x + dx, 0.36, front + 2, false);
    partCylinder(terminal, 0.28, 0.24, 0.9, dark, x + 2.6, 0.62, front + 2, 10);
  }
}

/** Telescopic passenger bridge: rotunda, two tubes, the cab at the door and its drive. */
function addBoardingBridge(terminal: THREE.Group, x: number, stand: number, frame: THREE.Material, glass: THREE.Material): void {
  const rubber = new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d979e, roughness: 0.45, metalness: 0.5 });
  const wall = -TERMINAL.depth / 2;
  const bx = x + 7;
  partCylinder(terminal, 2.2, 2.2, 3.4, frame, bx, 5.7, wall - 2.4, 16);
  partCylinder(terminal, 0.5, 0.7, 4, steel, bx, 2, wall - 2.4, 12);
  partBox(terminal, 3.1, 3, 8, frame, bx, 5.6, wall - 7);
  partBox(terminal, 2.7, 2.6, 7, frame, bx, 5.6, wall - 13.6);
  for (const side of [-1, 1]) {
    partBox(terminal, 0.06, 1.1, 7.4, glass, bx + side * 1.56, 6, wall - 7, false);
    partBox(terminal, 0.06, 1, 6.4, glass, bx + side * 1.36, 6, wall - 13.6, false);
    for (let rib = 0; rib < 7; rib++) partBox(terminal, 0.08, 2.9, 0.12, steel, bx + side * 1.57, 5.6, wall - 3.6 - rib * 1.15, false);
  }
  partBox(terminal, 5.6, 3, 3.2, frame, x + 5.5, 5.6, wall - 17.6);
  partBox(terminal, 0.7, 3.2, 3.4, rubber, x + 2.5, 5.6, wall - 17.6);
  // Portal with the wheels, and the stairs for the crew
  for (const side of [-1, 1]) {
    partBox(terminal, 0.3, 4.2, 0.3, steel, bx + side * 1.9, 2.4, wall - 14.5);
    partCylinder(terminal, 0.55, 0.55, 0.4, rubber, bx + side * 1.4, 0.55, wall - 14.5, 14).rotation.z = Math.PI / 2;
  }
  partBox(terminal, 4.4, 0.35, 0.4, steel, bx, 0.9, wall - 14.5);
  for (let step = 0; step < 12; step++) partBox(terminal, 0.9, 0.05, 0.32, steel, bx + 2.4, 0.35 + step * 0.34, wall - 9 - step * 0.36, false);
  const number = new THREE.MeshStandardMaterial({ map: createTextTexture([{ text: String(stand + 1), size: 96, color: '#1b1b1b' }], '#f2c230', undefined, 128, 128), roughness: 0.5 });
  const plate = partPanel(terminal, 1.7, 1.7, number, bx, 8.6, wall - 0.5);
  plate.rotation.y = Math.PI;
}

/** What surrounds an aircraft at the gate: fuel truck, belt loader, power unit, cones and a tug. */
function addGroundService(apron: THREE.Group, x: number, z: number, stand: number): void {
  const colored = (color: number, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness });
  const white = colored(0xeef0f0);
  const yellow = colored(0xf0b429);
  const dark = colored(0x20262b);
  const steel = colored(0x9fa9af, 0.5);
  const orange = colored(0xf26a1f);
  const red = colored(0xb8252b);
  const wheels = (cx: number, cz: number, length: number, width: number, r = 0.45): void => {
    for (const dx of [-1, 1]) {
      for (const dz of [-0.34, 0.34]) partCylinder(apron, r, r, 0.3, dark, cx + (dx * width) / 2, r, cz + dz * length, 12).rotation.z = Math.PI / 2;
    }
  };
  // Fuel truck under the right wing
  const fx = x + 13;
  partBox(apron, 2.4, 2.1, 2, stand % 2 ? white : red, fx, 1.7, z + 5.4);
  partBox(apron, 2.2, 0.8, 0.1, dark, fx, 2.2, z + 6.42, false);
  partCylinder(apron, 1.2, 1.2, 6.4, white, fx, 2, z + 0.9, 16).rotation.x = Math.PI / 2;
  partBox(apron, 2.3, 0.4, 9, dark, fx, 0.75, z + 1.6);
  wheels(fx, z + 1.6, 8, 2.2, 0.5);
  // Belt loader at the hold, left of the fuselage
  const lx = x - 4.6;
  partBox(apron, 3.4, 0.8, 1.7, yellow, lx - 1, 0.95, z - 7);
  partBox(apron, 6, 0.2, 1, dark, lx - 0.6, 2.1, z - 7).rotation.z = 0.32;
  for (let bag = 0; bag < 3; bag++) partBox(apron, 0.7, 0.45, 0.5, [red, dark, steel][bag], lx - 2.2 + bag * 1.4, 1.95 + bag * 0.46, z - 7, false).rotation.z = 0.32;
  wheels(lx - 1, z - 7, 2, 2.6, 0.38);
  // Baggage tractor with its trolleys
  for (let cart = 0; cart < 4; cart++) {
    const cz = z - 7 - cart * 3.1;
    partBox(apron, 1.6, cart ? 0.25 : 1.1, 2.3, cart ? steel : yellow, x - 10, 0.75, cz);
    if (cart) for (let bag = 0; bag < 4; bag++) partBox(apron, 0.65, 0.45, 0.7, [red, dark, steel, orange][(bag + cart) % 4], x - 10.4 + (bag % 2) * 0.8, 1.1, cz - 0.5 + Math.floor(bag / 2) * 0.95, false);
    wheels(x - 10, cz, 1.8, 1.4, 0.3);
  }
  // Ground power unit, pushback tug and chocks at the nose
  partBox(apron, 1.5, 1.3, 2.4, white, x - 4.4, 0.95, z + 14);
  partBox(apron, 1.52, 0.3, 2.42, orange, x - 4.4, 0.7, z + 14, false);
  partBox(apron, 2.5, 0.9, 4.6, yellow, x, 0.85, z + 21.5);
  partBox(apron, 1.6, 0.8, 1.4, dark, x, 1.6, z + 22.6);
  wheels(x, z + 21.5, 4, 2.4, 0.5);
  partBox(apron, 0.16, 0.16, 4.6, red, x, 0.5, z + 16.8, false);
  for (const [dx, dz] of [[-19, -4], [19, -4], [-2.6, 19], [2.6, 19], [-6.5, 7], [6.5, 7], [0, -21]]) {
    partCylinder(apron, 0.05, 0.22, 0.7, orange, x + dx, 0.36, z + dz, 10);
    partCylinder(apron, 0.12, 0.15, 0.14, white, x + dx, 0.42, z + dz, 10);
  }
}

/** Tall masts with floodlights over the apron. */
function addFloodlights(apron: THREE.Group, colliders: BoxCollider[]): void {
  const steel = new THREE.MeshStandardMaterial({ color: 0xa6b0b6, roughness: 0.45, metalness: 0.5 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xf7f3e4, roughness: 0.3, emissive: 0xfff0c8, emissiveIntensity: 0.4 });
  for (const x of [-140, -71, 0, 71, 140]) {
    partCylinder(apron, 0.16, 0.36, 21, steel, x, 10.5, APRON.near - 4, 10);
    partBox(apron, 4.6, 0.25, 0.8, steel, x, 21, APRON.near - 4.2);
    for (let k = -2; k <= 2; k++) partBox(apron, 0.7, 0.55, 0.3, lamp, x + k * 0.9, 20.6, APRON.near - 4.8, false).rotation.x = 0.6;
    addBoxCollider({ colliders, buildings: [] }, x, APRON.near - 4, 0.8, 0.8, 'floodlight');
  }
}

/** Name of the airport beside the highway: a stone wall on a stepped base, with flowers and lamps. */
function buildRoadsideSign({ scene, colliders }: AirportSite): void {
  const { x, z } = SIGN;
  const sign = new THREE.Group();
  sign.name = 'airport-sign';
  sign.position.set(x, 0, z);
  const stone = new THREE.MeshStandardMaterial({ color: 0xc8bda6, roughness: 0.88 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a4248, roughness: 0.55, metalness: 0.3 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xe5eaed, roughness: 0.4, metalness: 0.3 });
  const green = new THREE.MeshStandardMaterial({ color: 0x3e6b35, roughness: 0.95 });
  partBox(sign, 25, 0.3, 4.6, stone, 0, 0.15, 0);
  partBox(sign, 23.4, 0.3, 3.2, stone, 0, 0.45, 0);
  // The board stands on a solid wall between two pillars
  partBox(sign, 20, 1.3, 1.3, stone, 0, 1.2, 0);
  for (const side of [-1, 1]) {
    partBox(sign, 1.5, 7.4, 1.7, stone, side * 10.6, 4, 0);
    partBox(sign, 1.8, 0.25, 2, dark, side * 10.6, 7.8, 0);
  }
  partBox(sign, 19.8, 5.2, 0.8, frame, 0, 4.4, 0);
  const board = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: 'ÇUKUROVA', size: 92, color: '#ffffff' }, { text: 'ULUSLARARASI HAVALİMANI ✈', size: 52, color: '#cfe6ff' }], '#14395c', '#8fc7ff', 1024, 256),
    roughness: 0.4,
  });
  partPanel(sign, 19.2, 4.8, board, 0, 4.4, 0.43);
  partPanel(sign, 19.2, 4.8, board, 0, 4.4, -0.43).rotation.y = Math.PI;
  const blooms = [0xd9344a, 0xf2c230, 0xf4efe6].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  for (const side of [-1, 1]) {
    partBox(sign, 19, 0.35, 0.7, green, 0, 0.75, side * 1.15, false);
    for (let i = 0; i < 30; i++) partBox(sign, 0.24, 0.16, 0.24, blooms[i % 3], -9.2 + i * 0.63, 0.98, side * (1.05 + (i % 2) * 0.22), false).rotation.y = i;
    for (const lx of [-6, 0, 6]) partBox(sign, 0.5, 0.25, 0.3, dark, lx, 0.42, side * 1.95, false);
  }
  collapseByMaterial(sign);
  scene.add(sign);
  addBoxCollider({ colliders, buildings: [] }, x, z, 25, 4.6, 'airport sign');
}

/** Glass hall under one long curved roof that reaches out over the drop-off. */
function buildTerminal({ scene, colliders, buildings }: AirportSite): void {
  const { width, depth, height, z } = TERMINAL;
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x55819b, roughness: 0.1, metalness: 0.55 }));
  const frame = new THREE.MeshStandardMaterial({ color: 0xe9edf0, roughness: 0.5 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xdfe5e9, roughness: 0.38, metalness: 0.35, side: THREE.DoubleSide });
  const stone = new THREE.MeshStandardMaterial({ color: 0xc9c0ae, roughness: 0.85 });
  const timber = new THREE.MeshStandardMaterial({ color: 0xe9dcc4, roughness: 0.7, emissive: 0x6b5c45, emissiveIntensity: 0.7 });
  const terminal = new THREE.Group();
  terminal.name = 'airport-terminal';
  terminal.position.z = z;

  partBox(terminal, width, height - 4, depth, glass, 0, (height - 4) / 2, 0);
  partBox(terminal, width + 1, 1.1, depth + 1, stone, 0, 0.55, 0);
  partBox(terminal, width + 0.6, 0.7, depth + 0.6, frame, 0, 6.6, 0);
  for (const side of [-1, 1]) partBox(terminal, 8, height - 3, depth + 1.6, stone, side * (width / 2), (height - 3) / 2, 0);
  for (let x = -width / 2 + 9; x <= width / 2 - 9; x += 4.4) {
    for (const face of [-1, 1]) partBox(terminal, 0.22, height - 4, 0.3, frame, x, (height - 4) / 2, face * (depth / 2 + 0.1), false);
  }

  // Roof in waves, thin at the edges, with a timber-coloured soffit
  const span = depth + 26;
  const wave = (x: number): number => 1.5 * Math.cos((x / width) * Math.PI * 6);
  const roofGeometry = new THREE.PlaneGeometry(width + 16, span, 96, 12).rotateX(-Math.PI / 2);
  const position = roofGeometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const across = position.getZ(i) / (span / 2);
    position.setY(i, height + wave(position.getX(i)) + 2.6 * (1 - across * across));
  }
  roofGeometry.computeVertexNormals();
  for (const [material, drop] of [[roof, 0], [timber, -0.35]] as const) {
    const shell = new THREE.Mesh(material === roof ? roofGeometry : roofGeometry.clone(), material === roof ? roof : timber);
    shell.position.set(0, drop, 9);
    shell.castShadow = material === roof;
    shell.receiveShadow = true;
    terminal.add(shell);
  }
  timber.side = THREE.DoubleSide;
  // Wall between the glass and the roof
  partBox(terminal, width - 2, 5, depth - 6, frame, 0, height - 2.6, 0, false);
  for (let x = -width / 2 + 6; x <= width / 2 - 5; x += 23) {
    for (const lean of [-1, 1]) {
      const column = partCylinder(terminal, 0.24, 0.32, height + 1.4, frame, x + lean * 1.7, height / 2, depth / 2 + 12.5, 10);
      column.rotation.z = lean * -0.2;
    }
    addBoxCollider({ colliders, buildings }, x, z + depth / 2 + 12.5, 1.2, 1, 'airport column');
  }

  const sign = new THREE.MeshStandardMaterial({
    map: createTextTexture([{ text: 'ÇUKUROVA ULUSLARARASI HAVALİMANI', size: 76, color: '#ffffff' }], '#1d3f63', undefined, 1536, 128), roughness: 0.4,
  });
  partPanel(terminal, 62, 5.1, sign, 0, 10, depth / 2 + 0.6);
  for (const [x, text] of ENTRANCES) {
    const material = new THREE.MeshStandardMaterial({ map: createTextTexture([{ text, size: 60, color: '#1b1b1b' }], '#f2c230', undefined, 640, 96), roughness: 0.4 });
    partPanel(terminal, 14, 2.1, material, x, 5.4, depth / 2 + 0.75);
    partBox(terminal, 9, 3.4, 0.4, new THREE.MeshStandardMaterial({ color: 0x16222c, roughness: 0.15, metalness: 0.4 }), x, 1.8, depth / 2 + 0.55, false);
  }

  addFacadeDetails(terminal, frame, glass, stone);
  for (let x = BOLLARDS.from; x <= BOLLARDS.to; x += BOLLARDS.step) addBoxCollider({ colliders, buildings: [] }, x, BOLLARDS.z, 0.3, 0.3, 'bollard');
  STANDS.forEach((x, i) => addBoardingBridge(terminal, x, i, frame, glass));
  collapseByMaterial(terminal);
  scene.add(terminal);
  addBoxCollider({ colliders, buildings }, 0, z, width + 8, depth + 1, 'Çukurova Havalimanı', '#8fc7ff');
}

function buildControlTower({ scene, colliders, buildings }: AirportSite, x: number, z: number): void {
  const tower = new THREE.Group();
  tower.name = 'airport-tower';
  tower.position.set(x, 0, z);
  const white = new THREE.MeshStandardMaterial({ color: 0xeceff0, roughness: 0.6 });
  const glass = litWindows(new THREE.MeshStandardMaterial({ color: 0x23475c, roughness: 0.1, metalness: 0.5 }));
  const red = new THREE.MeshStandardMaterial({ color: 0xc1272d, roughness: 0.5 });
  partBox(tower, 18, 6, 14, white, 0, 3, 0);
  partBox(tower, 18.2, 1.6, 14.2, glass, 0, 3.6, 0, false);
  partCylinder(tower, 2.7, 3.5, 34, white, 0, 17, 0, 20);
  partCylinder(tower, 5.6, 3, 4, white, 0, 35.6, 0, 20);
  partCylinder(tower, 6.4, 5.2, 4, glass, 0, 39.6, 0, 12);
  partCylinder(tower, 6.1, 6.7, 0.9, white, 0, 42, 0, 12);
  partCylinder(tower, 0.1, 0.16, 7, red, 0, 45.8, 0, 6);
  collapseByMaterial(tower);
  scene.add(tower);
  addBoxCollider({ colliders, buildings }, x, z, 18, 14, 'Hava trafik kontrol kulesi', '#e8eef2');
}

/** Everything that stands up at the airport; `paintAirport` draws the ground. */
export function buildCukurovaAirport(site: AirportSite): void {
  const { scene, colliders, buildings } = site;
  buildTerminal(site);
  buildControlTower(site, 128, -22);

  // Hangar and cargo hall at the far end of the apron
  const metal = new THREE.MeshStandardMaterial({ color: 0xc3cbd0, roughness: 0.5, metalness: 0.45 });
  const door = new THREE.MeshStandardMaterial({ color: 0x5d7f95, roughness: 0.55, metalness: 0.3 });
  const hangar = new THREE.Group();
  hangar.name = 'airport-hangar';
  hangar.position.set(-205, 0, -50);
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 44, 28, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.72, 1), metal);
  arch.castShadow = true;
  hangar.add(arch);
  partBox(hangar, 34, 12, 0.6, door, 0, 6, -22.1);
  scene.add(hangar);
  addBoxCollider({ colliders, buildings }, -205, -50, 48, 44, 'Hangar', '#c3cbd0');

  // Aircraft at the gates, noses to the terminal
  [0xc8102e, 0x0f6fb5, 0xf08a1c, 0x1c8a6a].forEach((color, i) => {
    const plane = buildAirliner(color);
    plane.name = 'airliner';
    plane.position.set(STANDS[i], 0, APRON.near - 31);
    scene.add(plane);
    addBoxCollider({ colliders, buildings: [] }, STANDS[i], APRON.near - 31, 4.4, 38, 'airliner');
  });
  // One taxiing towards the runway
  const taxiing = buildAirliner(0xc8102e);
  taxiing.position.set(-230, 0, TAXIWAY.z);
  taxiing.rotation.y = -Math.PI / 2;
  scene.add(taxiing);
  addBoxCollider({ colliders, buildings: [] }, -230, TAXIWAY.z, 38, 4.4, 'airliner');

  const apron = new THREE.Group();
  apron.name = 'airport-apron';
  STANDS.forEach((x, i) => addGroundService(apron, x, APRON.near - 31, i));
  addFloodlights(apron, colliders);
  // Fuel tanks beside the hangar and the turning radar beside the runway
  for (const x of [-262, -248]) {
    partCylinder(apron, 6, 6, 8, metal, x, 4, -44, 24);
    partCylinder(apron, 0.5, 6.1, 1, metal, x, 8.5, -44, 24);
    addBoxCollider({ colliders, buildings: [] }, x, -44, 12, 12, 'fuel tank');
  }
  partBox(apron, 5, 4, 5, door, 250, 2, -170);
  for (const dx of [-1.6, 1.6]) partCylinder(apron, 0.12, 0.16, 7, metal, 250 + dx, 7, -170, 6);
  partBox(apron, 7, 2.6, 0.4, new THREE.MeshStandardMaterial({ color: 0xd9692a, roughness: 0.6 }), 250, 11.4, -170);
  // Approach slope lights: two white, two red
  for (const end of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const color = k < 2 ? 0xffffff : 0xff3b30;
      partBox(apron, 1, 0.5, 1, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 }), end * (RUNWAY.length / 2 - 130), 0.5, RUNWAY.z + 27 + k * 3, false);
    }
  }
  collapseByMaterial(apron);
  scene.add(apron);

  // The windsock
  partCylinder(scene, 0.09, 0.14, 7, metal, 210, 3.5, -165);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.6, 12, 1, true).rotateZ(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf06a1c, side: THREE.DoubleSide }));
  sock.position.set(211.9, 6.8, -165);
  scene.add(sock);

  // Runway and taxiway lights
  const lights: Array<[number, number, number]> = [];
  for (let x = -RUNWAY.length / 2; x <= RUNWAY.length / 2; x += 20) {
    for (const side of [-1, 1]) lights.push([x, RUNWAY.z + side * (RUNWAY.width / 2 + 1), 0xfff2c4], [x, TAXIWAY.z + side * (TAXIWAY.width / 2 + 1), 0x4a8cff]);
  }
  for (const color of [0xfff2c4, 0x4a8cff]) {
    const spots = lights.filter((light) => light[2] === color);
    const lamps = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.4, 6).translate(0, 0.2, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6 }), spots.length
    );
    lamps.name = 'airfield-lights';
    spots.forEach(([x, z], i) => lamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z)));
    lamps.computeBoundingSphere();
    scene.add(lamps);
  }

  // Airside fence, broken only by the terminal
  const fence = new THREE.MeshStandardMaterial({ color: 0x8f9a9f, roughness: 0.5, metalness: 0.6, transparent: true, opacity: 0.4 });
  for (const side of [-1, 1]) {
    const length = 392;
    const x = side * (TERMINAL.width / 2 + 5 + length / 2);
    partBox(scene, length, 2.4, 0.06, fence, x, 1.2, 8, false);
    partBox(scene, length, 0.08, 0.1, metal, x, 2.42, 8, false);
    addBoxCollider({ colliders, buildings: [] }, x, 8, length, 0.5, 'airside fence');
  }

  // Car park, taxi rank, bus and planting in front
  const paints = ['#ecebe7', '#3b444f', '#8c2f26', '#ecebe7', '#aab0b8', '#20354f'];
  const bodies = ['sedan', 'hatchback', 'suv', 'van', 'crossover', 'sedan', 'hatchback'] as const;
  for (const [z, turn] of [[CAR_PARK.z - 12, 0], [CAR_PARK.z + 12, Math.PI]]) {
    for (let bay = 0; bay < 39; bay += 1 + ((bay * 7) % 3)) {
      buildParkedCar(scene, -CAR_PARK.width / 2 + 5.5 + bay * 3, z, turn + Math.PI / 2, colliders, { body: bodies[bay % bodies.length], paint: paints[bay % paints.length], plate: `33 HVL ${10 + bay}` });
    }
  }
  for (let i = 0; i < 5; i++) buildTaxi(scene, 55 + i * 6.4, DRIVE.z - 4.7, 0, colliders, `33 T 3${10 + i}`);
  buildBus(scene, -64, DRIVE.z - 4.5, 0, colliders, 'H1', 'MERSİN GAR');
  for (let x = -70; x <= 70; x += 14) {
    scene.add(buildTree('palm', x, 0, CAR_PARK.z - CAR_PARK.depth / 2 - 3.5, { colliders }));
  }
  // Lamps on the grass along both long sides, between the palms, with their arms over the cars
  for (let x = -49; x <= 49; x += 14) {
    for (const side of [-1, 1] as const) scene.add(buildStreetLamp(x, 0, CAR_PARK.z - side * (CAR_PARK.depth / 2 + 0.7), side, colliders));
  }
  for (const [x, z] of [[-120, 60], [-132, 74], [-122, 90], [120, 60], [132, 74], [122, 90], [-145, 58], [145, 58]]) {
    scene.add(buildTree('stone-pine', x, 0, z, { colliders }));
  }
  for (const x of CAR_PARK_LANE.barriers) buildParkingGate(scene, x, CAR_PARK.z, CAR_PARK_LANE.width, colliders);
  // Rank signs at the kerb
  const forecourt = new THREE.Group();
  forecourt.name = 'airport-forecourt';
  for (const [x, text, back] of [[52, 'TAKSİ', '#f2c230'], [-56, 'OTOBÜS', '#1c6fb5'], [-20, 'YOLCU İNDİRME', '#2c3e4a']] as const) {
    const face = new THREE.MeshStandardMaterial({ map: createTextTexture([{ text, size: 60, color: back === '#f2c230' ? '#1b1b1b' : '#ffffff' }], back, undefined, 384, 96), roughness: 0.5 });
    partCylinder(forecourt, 0.06, 0.06, 3.4, metal, x, 1.7, FRONT + 5.6, 8);
    partBox(forecourt, 2.7, 0.75, 0.12, metal, x, 3.2, FRONT + 5.6);
    partPanel(forecourt, 2.6, 0.65, face, x, 3.2, FRONT + 5.68);
    partPanel(forecourt, 2.6, 0.65, face, x, 3.2, FRONT + 5.52).rotation.y = Math.PI;
    addBoxCollider({ colliders, buildings: [] }, x, FRONT + 5.6, 0.2, 0.2, 'rank sign');
  }
  collapseByMaterial(forecourt);
  scene.add(forecourt);
  const pole = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.35, metalness: 0.8 });
  for (const x of [-4, 0, 4]) {
    addFlagpole(scene, x, 48, 14, pole);
    addBoxCollider({ colliders, buildings: [] }, x, 48, 0.4, 0.4, 'flagpole');
  }

  buildRoadsideSign(site);
}
