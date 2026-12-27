/** Puts the city together: ground, streets, landmarks, houses, trees and furniture. */
import * as THREE from 'three';
import { plantTufts } from './build/grassTufts';
import { sites, terrain } from '../data/city';
import type { LandmarkInfo, MapLayoutData, MapPath, WorldBounds } from '../types';
import { ColliderGrid } from '../systems/collision';
import { buildAvenueLots } from './build/avenueLots';
import { paintBikeLanes } from './build/bikeLanes';
import { buildBlocks } from './build/blocks';
import { buildFarmland, isCropRow } from './build/farmland';
import { buildCoast, SEA_LEVEL } from './build/coast';
import { buildFurniture } from './build/furniture';
import { GroundPainter } from './build/ground';
import { createCityMaterials } from './build/materials';
import { mergeStaticWorld } from './build/mergeStatic';
import { buildOverpasses } from './build/overpasses';
import type { CityContext } from './build/place';
import { plantTrees } from './build/planting';
import { buildRoads } from './build/roads';
import { buildRoundabouts, ISLAND_HEIGHT } from './build/roundabouts';
import { buildShops } from './build/shops';
import { buildShoreline } from './build/shoreline';
import { buildSites } from './build/sites';
import { buildRoofCanopies } from './build/roofCanopies';
import { buildSolarHeaters } from './build/solarHeaters';
import { buildStreetLife, paintRepairs, updateStreetLife } from './build/streetLife';
import { buildUnderpasses } from './build/underpasses';
import { buildVillages } from './build/villages';
import { updateWater } from './build/water';
import { paintAirport } from './landmarks';
import { RUNWAY } from './landmarks/airport';
import { platformHeightAt, RAILWAY } from './landmarks/railway';
import { isletHeightAt } from './castleBoat';
import { hillHeightAt } from './hills';
import { findLamps } from './night';
import { LANDMARK_INFOS, LANDMARK_MARKERS } from './landmarkInfo';
import { LANDMARK_PLOTS, landmarkPosition, WORLD_BOUNDS } from './layout';
import { overpassHeight } from './overpass';
import { plotContains, toLocal, toWorld } from './plots';
import { updateDonerSpits } from './items/donerSpit';
import { connectParkingGates, updateParkingGates } from './items/parkingGate';
import { buildSailboat, buildSeagullFlock, instanceTrees, updateEmergencyLights, updateLighthouse, updateTrees } from './props';
import { updateSteam } from './steam';
import type { Point } from './geo';
import { COAST, RIVER, RIVER_WIDTH, roadById, ROADS, roundaboutAt, ROUNDABOUTS, type Road } from './roadNetwork';
import { rooftopHeightAt } from './rooftop';
import { trenchHeight } from './underpass';
import { zoneLabelAt } from './zones';

export interface MersinWorld {
  /** All solid boxes; models that load later are added here too. */
  colliders: CityContext['colliders'];
  colliderGrid: ColliderGrid;
  bounds: WorldBounds;
  landmarkInfos: LandmarkInfo[];
  mapData: MapLayoutData;
  /** Height of the ground for someone at height `y`, who may be on a bridge or below it. */
  groundHeightAt: (x: number, z: number, y?: number) => number;
  /** Every street lamp, for the light it gives at night. */
  lamps: readonly THREE.Vector3[];
  getZoneLabel: (x: number, z: number) => string;
  /** Stop drawing these repeated models when the camera is far away. */
  hideWhenFar: (objects: readonly THREE.Object3D[]) => void;
  /** `player` is where the player walks or drives. */
  update: (time: number, dt: number, camera: THREE.Vector3, player: { x: number; z: number }) => void;
}

/** Trees and street furniture further away than this are not drawn. */
const SMALL_OBJECT_DISTANCE = 420;
/** The same for merged parts of buildings and squares that stay below this height. */
const LOW_PART_DISTANCE = 560;
const LOW_PART_HEIGHT = 9;
/** What is near and what is far is worked out again when the camera has moved this many metres. */
const LOOK_AGAIN = 3;

const localLine = (id: 'gar' | 'airport', z: number, x0: number, x1: number): MapPath['points'] => {
  const at = landmarkPosition(id);
  return [x0, x1].map((x) => {
    const point = toWorld(at, x, z);
    return [point.x, point.z] as const;
  });
};

/** A road in pieces that end on the ring of every roundabout, so that the map shows the island. */
function outsideRoundabouts({ id, path }: Road): Array<MapPath['points']> {
  const rings = ROUNDABOUTS.filter(({ roads }) => roads.includes(id));
  if (rings.length === 0) return [path.points];
  const pieces: Point[][] = [[]];
  for (const s of path.stations(0, path.length, 6)) {
    const { x, z } = path.at(s);
    if (!rings.some((ring) => Math.hypot(x - ring.x, z - ring.z) < ring.radius)) pieces[pieces.length - 1].push([x, z]);
    else if (pieces[pieces.length - 1].length > 0) pieces.push([]);
  }
  return pieces.filter((points) => points.length > 1);
}

/** Streets without cars, from pavement to pavement. */
const pedestrianStreets = (): MapPath[] => sites.filter(({ type }) => type === 'pedestrianStreet').map(({ x, z, rotDeg, plot: [minX, minZ, maxX] }) => {
  const at = { x, z, rotY: THREE.MathUtils.degToRad(rotDeg) };
  const points = [minZ, -minZ].map((end) => {
    const point = toWorld(at, 0, end);
    return [point.x, point.z] as const;
  });
  return { kind: 'walk', width: maxX - minX, points };
});

function mapPaths(): MapPath[] {
  return [
    ...ROADS.flatMap((road) => outsideRoundabouts(road).map((points): MapPath => ({
      kind: road.main ? 'main' : 'street', width: road.width, points, label: road.label, divided: road.medianWidth > 0,
    }))),
    ...ROUNDABOUTS.map(({ ring, inner, outer }): MapPath => ({ kind: 'main', width: outer - inner, points: ring.points })),
    ...RAILWAY.tracks.map((track): MapPath => ({ kind: 'rail', width: 1.5, points: localLine('gar', track, RAILWAY.xStart, RAILWAY.xEnd) })),
    ...pedestrianStreets(),
    { kind: 'runway', width: RUNWAY.width, points: localLine('airport', RUNWAY.z, -RUNWAY.length / 2, RUNWAY.length / 2) },
  ];
}

/** Paved squares that stand a step above the street. */
const PLAZAS = ([['museum', 0.22], ['mugdat', 0.22], ['forum', 0.2]] as const).flatMap(([id, height]) => {
  const plot = LANDMARK_PLOTS.find((candidate) => candidate.id === id);
  return plot ? [{ plot, height }] : [];
});

function groundHeightAt(x: number, z: number, y = 0): number {
  const roof = rooftopHeightAt(x, z, y);
  if (roof !== null) return roof;
  const footbridge = overpassHeight(x, z, y);
  if (footbridge !== null) return footbridge;
  const trench = trenchHeight(x, z, y);
  if (trench < 0) return trench;
  const ring = roundaboutAt(x, z);
  if (ring && Math.hypot(x - ring.x, z - ring.z) < ring.inner) return ISLAND_HEIGHT;
  const gar = landmarkPosition('gar');
  if (Math.hypot(x - gar.x, z - gar.z) < 200) {
    const local = toLocal(gar, x, z);
    const platform = platformHeightAt(local.x, local.z);
    if (platform > 0) return platform;
  }
  return PLAZAS.find(({ plot }) => plotContains(plot, x, z, -1))?.height ?? isletHeightAt(x, z) ?? hillHeightAt(x, z);
}

/** Whether there is anything to see in an object, or anything in it that gives light. */
const hasContent = (object: THREE.Object3D): boolean =>
  !(object instanceof THREE.Group || object.type === 'Object3D') || object.children.some(hasContent);

export function buildMersinStreet(scene: THREE.Scene): MersinWorld {
  const city: CityContext = { scene, colliders: [], buildings: [], parks: [], fountains: [] };
  const materials = createCityMaterials();
  const ground = new GroundPainter();

  const seaTexture = buildCoast(city, ground, materials);
  buildRoads(city, ground, materials);
  buildRoundabouts(city, ground, materials);
  buildUnderpasses(city, ground, materials);
  paintBikeLanes(ground, materials);
  buildOverpasses(city, materials);
  paintRepairs(ground);
  const airport = landmarkPosition('airport');
  const { x, z } = roadById('havalimani').path.at(roadById('havalimani').path.project(airport.x, airport.z).s);
  paintAirport(ground, airport, materials, toLocal(airport, x, z).z);
  buildSites(city, ground, materials);
  buildShops(city, ground, materials);
  buildAvenueLots(city, ground);
  const updateBlocks = buildBlocks(city);
  const updateHeaters = buildSolarHeaters(scene);
  buildRoofCanopies(scene);
  plantTrees(city);
  const updateTufts = plantTufts(city);
  buildFarmland(city, ground);
  buildVillages(city, ground, materials);
  const updateSignals = buildFurniture(city, materials);
  buildStreetLife(city);
  buildShoreline(scene);
  const flats = ground.build(scene);
  connectParkingGates(city.colliders);

  const boats = terrain.sailboats.map((spec) => {
    const boat = buildSailboat(new THREE.Color(spec.hullColor).getHex());
    boat.position.set(spec.x, SEA_LEVEL, spec.z);
    boat.rotation.y = THREE.MathUtils.degToRad(spec.rotDeg);
    scene.add(boat);
    return boat;
  });
  const seagulls = buildSeagullFlock();
  // The flock was drawn for a shore that runs due east; the real one climbs to the north-east
  seagulls.group.rotation.y = 0.39;
  seagulls.group.position.z = 130;
  scene.add(seagulls.group);

  const excluded = new Set<THREE.Object3D>([...flats, ...boats, ...city.fountains, seagulls.group]);
  scene.traverse((object) => {
    if (['sea', 'city-ground', 'ground-depth', 'muftu-river-water', 'ataturk-statue', 'ground-meadow'].includes(object.name) || isCropRow(object)) excluded.add(object);
  });
  const lamps = findLamps(scene);
  mergeStaticWorld(scene, excluded);
  instanceTrees(scene);
  // Things too small to be seen from afar, with the distance at which they disappear
  const small: Array<{ mesh: THREE.Object3D; sphere: THREE.Sphere; distance: number }> = [];
  /** Where the camera was when `small` was last gone through; there are more than ten thousand of them. */
  const lastLook = new THREE.Vector3(Infinity, 0, 0);
  const stay = (): void => undefined;
  /**
   * Skip the per-frame matrix work for something that never moves. Three.js would still visit it and
   * everything in it, which with 25 000 objects takes a third of a frame.
   */
  const freeze = (object: THREE.Object3D): void => {
    object.updateMatrixWorld(true);
    object.matrixAutoUpdate = false;
    object.matrixWorldAutoUpdate = false;
    object.updateMatrixWorld = stay;
  };
  const hideWhenFar = (objects: readonly THREE.Object3D[], distance = SMALL_OBJECT_DISTANCE): void => {
    lastLook.setX(Infinity);
    for (const mesh of objects) {
      if (!(mesh instanceof THREE.InstancedMesh)) continue;
      freeze(mesh);
      if (mesh.boundingSphere) small.push({ mesh, sphere: mesh.boundingSphere.clone().applyMatrix4(mesh.matrixWorld), distance });
    }
  };
  scene.traverse((object) => {
    const { viewDistance } = object.userData as { viewDistance?: number };
    if (object instanceof THREE.InstancedMesh) {
      hideWhenFar([object], viewDistance);
      return;
    }
    if (viewDistance !== undefined && (object instanceof THREE.Mesh || object instanceof THREE.LineSegments)) {
      freeze(object);
      const { boundingSphere } = object.geometry as THREE.BufferGeometry;
      if (boundingSphere) small.push({ mesh: object, sphere: boundingSphere.clone().applyMatrix4(object.matrixWorld), distance: viewDistance });
      return;
    }
    if (!(object instanceof THREE.Mesh) || object.name === 'airfield-lights') return;
    if (object.name === 'merged-static') {
      freeze(object);
      const geometry: THREE.BufferGeometry = object.geometry;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      if (geometry.boundingBox && geometry.boundingSphere && geometry.boundingBox.max.y < LOW_PART_HEIGHT) {
        small.push({ mesh: object, sphere: geometry.boundingSphere, distance: LOW_PART_DISTANCE });
      }
    }
  });

  for (const flat of flats) freeze(flat);
  // Merging took the meshes out of thousands of groups, which keep only their names. Nothing but groups:
  // what the sun shines at is a bare object that has to go on moving
  for (const object of scene.children) {
    if (!(object instanceof THREE.Group) || hasContent(object)) continue;
    freeze(object);
    object.visible = false;
  }

  const update: MersinWorld['update'] = (time, dt, camera, player) => {
    updateTrees(time);
    updateWater(time);
    updateSteam(time);
    updateDonerSpits(time);
    updateStreetLife(time);
    seaTexture.offset.x += dt * 0.022;
    seaTexture.offset.y += dt * 0.01;
    boats.forEach((boat, i) => {
      boat.position.y = SEA_LEVEL + 0.1 + Math.sin(time * 1.1 + i * 1.8) * 0.2;
      boat.rotation.z = Math.sin(time * 0.8 + i) * 0.045;
    });
    for (const water of city.fountains) water.rotation.y += dt * 0.5;
    updateSignals(time);
    updateBlocks(camera);
    updateHeaters(camera);
    updateTufts(camera);
    if (lastLook.distanceToSquared(camera) > LOOK_AGAIN ** 2) {
      lastLook.copy(camera);
      for (const { mesh, sphere, distance } of small) mesh.visible = sphere.center.distanceTo(camera) - sphere.radius < distance;
    }
    updateEmergencyLights(time);
    updateParkingGates(dt, player);
    updateLighthouse(time);
    seagulls.update(time);
  };

  const bounds: WorldBounds = { ...WORLD_BOUNDS };
  return {
    colliders: city.colliders,
    colliderGrid: new ColliderGrid(city.colliders),
    bounds,
    landmarkInfos: LANDMARK_INFOS,
    mapData: {
      bounds, coast: COAST.points, river: { width: RIVER_WIDTH, points: RIVER.points }, parks: city.parks, buildings: city.buildings,
      landmarks: LANDMARK_MARKERS, paths: mapPaths(),
    },
    groundHeightAt,
    lamps,
    getZoneLabel: zoneLabelAt,
    hideWhenFar,
    update,
  };
}
