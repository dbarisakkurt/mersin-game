import * as THREE from 'three';
import { props } from '../../data/city';
import type { Placement, ServiceVehicleData } from '../../data/city/types';
import {
  CORNICHE_STRIPS, junctionAngle, resolvePlacement, signalColorForAxis, stopDistance, TRAFFIC_SIGNALS, type SignalAxis,
} from '../layout';
import { buildFoodStand } from '../items/foodStands';
import {
  buildAmbulance, buildAtm, buildBasketballCourt, buildBikeRack, buildBillboard, buildBus, buildBusStop, buildDistanceSign, buildFireCar,
  buildFountain, buildGarbageBin, buildGarbageTruck, buildInfoBoard, buildMinivan, buildMotorcycle, buildOutdoorGym, buildPamukSekeriCart,
  buildParkedCar, buildPedestrianStreetLamp, buildPicnicTable, buildPier, buildPlayground, buildPoliceCar, buildPublicToilet, buildSimitCart,
  buildStreetLamp, buildTaxi, buildTeaGarden, buildTennisCourt, buildTrafficLight, buildWheeledContainer, createTrafficLightLamps,
  setTrafficLight, type TrafficLightLamps,
} from '../props';
import { onRoad, ROADS } from '../roadNetwork';
import { buildCityLimitSign } from '../items/cityLimitSign';
import { createOverheadSignBuilder } from '../items/overheadSign';
import { buildTrafficSigns } from '../items/trafficSign';
import { signStreetName } from '../streetNames';
import { createStreetSignTexture } from '../textures';
import { BINS, kerbStations } from './kerb';
import type { CityMaterials } from './materials';
import { createStamp, placeTurned, type CityContext } from './place';
import { PROMENADE_BENCHES, PROMENADE_STATIONS, promenadeSpot } from './promenade';

/** Items of the seafront park were modelled for a lawn this high above the road. */
const LAWN = 0.12;

const placeEach = <T extends Placement>(city: CityContext, items: readonly T[], y: number, build: (local: CityContext, item: T) => void): void => {
  for (const item of items) placeTurned(city, resolvePlacement(item), (local) => build(local, item), y);
};

function buildServiceVehicle({ scene, colliders }: CityContext, vehicle: ServiceVehicleData): void {
  switch (vehicle.type) {
    case 'bus': buildBus(scene, 0, 0, 0, colliders, vehicle.route, vehicle.destination); break;
    case 'garbageTruck': buildGarbageTruck(scene, 0, 0, 0, colliders); break;
    case 'minivan': buildMinivan(scene, 0, 0, 0, colliders); break;
    case 'motorcycle': buildMotorcycle(scene, 0, 0, 0, colliders); break;
    case 'policeCar': buildPoliceCar(scene, 0, 0, 0, colliders); break;
    case 'ambulance': buildAmbulance(scene, 0, 0, 0, colliders); break;
    case 'fireCar': buildFireCar(scene, 0, 0, 0, colliders); break;
    case 'car': buildParkedCar(scene, 0, 0, 0, colliders, { body: vehicle.body, paint: vehicle.paint, plate: vehicle.plate }); break;
    case 'taxi': buildTaxi(scene, 0, 0, 0, colliders, vehicle.plate); break;
  }
}

/** The things placed one by one in props.json. */
function buildProps(city: CityContext): void {
  const lawn = <T extends Placement>(items: readonly T[], build: (local: CityContext, item: T) => void): void => placeEach(city, items, -LAWN, build);
  const street = <T extends Placement>(items: readonly T[], build: (local: CityContext, item: T) => void): void => placeEach(city, items, 0, build);
  lawn(props.picnicTables, ({ scene, colliders }) => buildPicnicTable(scene, 0, 0, 0, colliders, true));
  lawn(props.publicToilets, ({ scene, colliders }) => buildPublicToilet(scene, 0, 0, 0, colliders));
  lawn(props.teaGardens, ({ scene, colliders }) => buildTeaGarden(scene, 0, 0, colliders));
  lawn(props.outdoorGyms, ({ scene, colliders }) => buildOutdoorGym(scene, 0, 0, colliders));
  lawn(props.playgrounds, ({ scene, colliders }) => buildPlayground(scene, 0, 0, colliders, 'corniche'));
  street(props.fountains, ({ scene, colliders }, { radius }) => buildFountain(scene, 0, 0, radius, colliders));
  street(props.tennisCourts, ({ scene, colliders }) => buildTennisCourt(scene, 0, 0, colliders));
  street(props.basketballCourts, ({ scene, colliders }) => buildBasketballCourt(scene, 0, 0, colliders));
  street(props.piers, ({ scene, colliders }, { length, width }) => buildPier(scene, 0, 0, length, width, colliders));
  street(props.infoBoards, ({ scene, colliders }, { title, subtitle }) => buildInfoBoard(scene, 0, 0, 0, title, subtitle, colliders));
  street(props.simitCarts, ({ scene, colliders }) => buildSimitCart(scene, 0, 0, 0, colliders));
  street(props.foodStands, ({ scene, colliders }, { type }) => buildFoodStand(scene, type, colliders));
  street(props.pamukSekeriCarts, ({ scene, colliders }) => buildPamukSekeriCart(scene, 0, 0, 0, colliders));
  street(props.bikeRacks, ({ scene, colliders }) => buildBikeRack(scene, 0, 0, 0, colliders));
  street(props.billboards, ({ scene, colliders }, board) => buildBillboard(scene, 0, 0, { ...board, rotDeg: 0 }, colliders));
  street(props.atms, ({ scene, colliders }, { brand }) => buildAtm(scene, 0, 0, 0, brand, colliders));
  street(props.busStops, ({ scene, colliders }, { name, on }) => buildBusStop(scene, 0, 0, 1, `${on === 'gmk' ? 'GMK BLV.' : on === 'inonu' ? 'İNÖNÜ BLV.' : 'SAHİL YOLU'} • ${name}`, colliders));
  street(props.destinationSigns, ({ scene, colliders }, { destinations }) => buildDistanceSign(scene, 0, 0, 0, destinations, colliders));
  const buildOverheadSign = createOverheadSignBuilder(props.overheadSigns);
  street(props.overheadSigns, ({ scene, colliders }, sign) => buildOverheadSign(scene, sign, colliders));
  street(props.cityLimitSigns, ({ scene, colliders }, sign) => buildCityLimitSign(scene, sign, colliders));
  street(props.serviceVehicles, buildServiceVehicle);
}

/** Lamps, bins and containers that repeat along every road and the seafront. */
function buildRepeated(city: CityContext, materials: CityMaterials): void {
  const lamp = createStamp((scene, colliders) => scene.add(buildStreetLamp(0, 0, 0, 1, colliders)));
  const parkLamp = createStamp((scene, colliders) => buildPedestrianStreetLamp(scene, 0, 0, 0, colliders, 0));
  const bin = createStamp((scene, colliders) => buildGarbageBin(scene, 0, 0, 0, colliders));
  const container = createStamp((scene, colliders) => buildWheeledContainer(scene, 0, 0, 0, colliders));
  const bench = createStamp((scene) => buildBench(scene, materials));
  for (const road of ROADS) {
    const step = road.main ? 44 : 60;
    for (const side of [1, -1] as const) {
      if (road.main || side === 1) for (const at of kerbStations(road, side, side > 0 ? 12 : 12 + step / 2, 0.6, step)) lamp(city, at);
    }
    if (!road.main) for (const at of kerbStations(road, -1, 24, 1.1, 140)) container(city, at);
  }
  for (const at of BINS) bin(city, at);
  const { promenade } = CORNICHE_STRIPS;
  for (const { s, index } of PROMENADE_STATIONS) {
    if (index % 2 === 0) parkLamp(city, promenadeSpot(s, promenade.offset + 3.6));
    if (index % 7 === 2) bin(city, promenadeSpot(s, promenade.offset + 2.9));
  }
  for (const at of PROMENADE_BENCHES) bench(city, at);
}

/** Slatted bench facing +Z. */
function buildBench(scene: THREE.Scene, materials: CityMaterials): void {
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  const part = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, tilt = 0): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.rotation.x = tilt;
    mesh.castShadow = true;
    scene.add(mesh);
  };
  for (let slat = 0; slat < 3; slat++) part(2.2, 0.07, 0.16, wood, 0, 0.46, -0.18 + slat * 0.18);
  part(2.2, 0.5, 0.08, wood, 0, 0.78, -0.3, -0.16);
  for (const x of [-0.84, 0.84]) part(0.1, 0.46, 0.54, materials.darkMetal, x, 0.23, 0);
}

/** Lights and street names at the signalised junctions. */
function buildSignals(city: CityContext, materials: CityMaterials): (time: number) => void {
  const phases = new Map<string, { axis: SignalAxis; offset: number; lamps: TrafficLightLamps }>();
  for (const signal of TRAFFIC_SIGNALS) {
    const { a, b, sA, sB, offset, extraArm } = signal;
    const angle = junctionAngle(signal);
    for (const [axis, road, other, middle] of [['a', a, b, sA], ['b', b, a, sB]] as const) {
      if (extraArm && road === a) continue;
      const key = `${axis}:${offset}`;
      const phase = phases.get(key) ?? { axis, offset, lamps: createTrafficLightLamps() };
      phases.set(key, phase);
      const reach = stopDistance(road, other, angle) - 3.4;
      for (const travel of [1, -1] as const) {
        // Where the roads meet at a sharp angle, step back until the pole is off the other road
        const s = [0, 3, 6, 9, 12, 15].map((back) => middle - travel * (reach + back)).find((candidate) => {
          const spot = road.path.beside(candidate, travel * (road.width / 2 + 0.9));
          return !onRoad(spot.x, spot.z, 0.5);
        });
        if (s === undefined || s < 4 || s > road.path.length - 4) continue;
        const { x, z, dx, dz } = road.path.beside(s, travel * (road.width / 2 + 0.9));
        buildTrafficLight(city.scene, x, z, Math.atan2(-travel * dx, -travel * dz), phase.lamps, city.colliders);
      }
    }
    const [on, at, crossed] = extraArm ? [b, sB, a] : [a, sA, b];
    const { x, z, dx, dz } = on.path.beside(at + (at > 20 ? -1 : 1) * (stopDistance(on, crossed, angle) + 1), on.width / 2 + (extraArm ? 1.4 : 2.6));
    placeTurned(city, { x, z, rotY: Math.atan2(-dx, -dz) }, (local) => buildStreetSign(local, materials, signStreetName(a.label), signStreetName(b.label)));
  }
  return (time) => {
    for (const { axis, offset, lamps } of phases.values()) setTrafficLight(lamps, signalColorForAxis(time, axis, offset));
  };
}

const upper = (text: string): string => text.toLocaleUpperCase('tr');

function buildStreetSign({ scene, colliders }: CityContext, materials: CityMaterials, first: string, second: string): void {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4, 8), materials.darkMetal);
  pole.position.y = 2;
  pole.castShadow = true;
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 0.09), new THREE.MeshStandardMaterial({ color: 0xd33329, roughness: 0.45 }));
  board.position.set(1.25, 3.65, 0);
  scene.add(pole, board);
  const face = new THREE.MeshStandardMaterial({ map: createStreetSignTexture(upper(first), upper(second)), roughness: 0.35 });
  for (const side of [1, -1]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.86), face);
    panel.position.set(1.25, 3.65, side * 0.05);
    panel.rotation.y = side > 0 ? 0 : Math.PI;
    scene.add(panel);
  }
  colliders.push({ minX: -0.2, maxX: 0.2, minZ: -0.2, maxZ: 0.2, label: 'street sign' });
}

/** Everything small on the pavements. Returns the update of the traffic lights. */
export function buildFurniture(city: CityContext, materials: CityMaterials): (time: number) => void {
  buildProps(city);
  buildRepeated(city, materials);
  buildTrafficSigns(city);
  return buildSignals(city, materials);
}

