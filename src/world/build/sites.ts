import * as THREE from 'three';
import { landmarks, sites } from '../../data/city';
import type { SiteData, SiteType } from '../../data/city/types';
import {
  buildArkeolojiMuzesi, buildAtaturkEvi, buildAtaturkMonument, buildCukurovaAirport, buildEskiBelediye, buildForumMersin, buildKulturMerkezi,
  buildMersinGar, buildMersinHarbor, buildMersinMarina, buildMetropolMersin, buildMugdatCamii, buildSoliPompeiopolis, buildStoneTower,
  buildUluCami, buildUniversityGate, buildYumuktepe, type LandmarkBuildContext,
} from '../landmarks';
import { buildLandmarkInfoMarker } from '../landmarks/civic';
import { buildKizkalesi, buildKorykosCastle, buildNamrunCastle } from '../landmarks/castles';
import { buildNavalMuseum } from '../landmarks/navalMuseum';
import { hillHeightAt } from '../hills';
import { LANDMARK_INFOS } from '../landmarkInfo';
import { LANDMARK_PLOTS, landmarkPosition, SITE_PLOTS } from '../layout';
import {
  buildBasketballCourt, buildBusTerminal, buildCemetery, buildElementarySchool, buildFireStation, buildGasStation, buildHighSchool, buildHiltonHotel, buildHospital, buildHotel,
  buildKiosk, buildPlayground, buildPoliceStation, buildRoadBarrier, buildSoccerField, buildStadium, buildStreetMarket, buildTaxiStand,
  buildTennisCourt, buildTree,
} from '../props';
import { twoSidedSign } from '../items/common';
import { buildCarDealer } from '../items/carDealer';
import { buildCourthouse } from '../items/courthouse';
import { buildFactory } from '../items/factory';
import { buildFairCentre } from '../items/fairCentre';
import { buildGymnasticsHall } from '../items/gymnasticsHall';
import { buildIcelLisesi } from '../items/icelLisesi';
import { buildIndustrialEstate } from '../items/industrialEstate';
import { buildKurtulusMonument } from '../items/kurtulusMonument';
import { buildNoaxHotel } from '../items/noaxHotel';
import { buildPublicLibrary } from '../items/publicLibrary';
import { buildSeaLighthouse } from '../items/seaLighthouse';
import { buildSchoolWall } from '../items/schoolWall';
import { buildSmallFactory } from '../items/smallFactory';
import { buildTurkTelekom } from '../items/turkTelekom';
import { buildTuvalHomes } from '../items/tuvalHomes';
import { buildUniversityCampus } from '../items/universityCampus';
import { buildVillageSquare } from '../items/villageSquare';
import { buildVillageTownHall } from '../items/villageTownHall';
import { buildWholesaleMarket } from '../items/wholesaleMarket';
import { buildBubbleTeaKiosk, buildFanShopKiosk } from '../items/forumKiosks';
import { buildSpecialtyKiosk } from '../items/specialtyKiosk';
import { buildYurtkur } from '../items/yurtkur';
import { createSignTexture } from '../textures';
import { buildChildrensPark } from './childrensPark';
import { buildElevatorIcons } from './elevatorIcons';
import { buildHousingEstate } from './housingEstate';
import { slab, type GroundPainter } from './ground';
import { buildApartmentHouse } from './apartmentHouse';
import { buildBarisMeydani } from './barisMeydani';
import { buildCourtPark } from './courtPark';
import type { CityMaterials } from './materials';
import { buildPedestrianStreet } from './pedestrianStreet';
import { placeTurned, type CityContext } from './place';
import { pickSpecies } from './planting';
import { buildRiverPark } from './riverPark';

const size = ({ plot: [minX, minZ, maxX, maxZ] }: SiteData): [width: number, depth: number] => [maxX - minX - 2, maxZ - minZ - 2];

function buildPark({ scene, colliders, parks }: CityContext, site: SiteData, materials: CityMaterials): void {
  const [width, depth] = size(site);
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth), materials.grass);
  lawn.name = 'city-park-lawn';
  lawn.position.y = 0.06;
  lawn.receiveShadow = true;
  scene.add(lawn);
  parks.push({ x: 0, z: 0, width, depth });
  for (const [w, d, x, z] of [[width - 4, 3.2, 0, 17], [3.2, depth - 4, 20, 0]]) {
    const path = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), materials.concrete);
    path.position.set(x, 0.08, z);
    path.receiveShadow = true;
    scene.add(path);
  }
  buildPlayground(scene, 0, -4, colliders, 'city', 0.12, site.title);
  [[-26, -15], [-26, 12], [27, -15], [27, 13], [-9, 20], [8, 20]].forEach(([x, z], i) => {
    scene.add(buildTree(pickSpecies('cityPark', i), x, 0.12, z, { colliders }));
  });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.85 });
  for (const x of [-14, 12]) {
    for (const [w, h, d, y, z] of [[2.4, 0.12, 0.65, 0.62, 14], [2.4, 0.5, 0.09, 0.96, 13.7], [2, 0.5, 0.4, 0.35, 14]]) {
      const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), y < 0.5 ? materials.darkMetal : wood);
      part.position.set(x, y, z);
      part.castShadow = true;
      scene.add(part);
    }
  }
  if (!site.title) return;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.45),
    twoSidedSign(createSignTexture(site.title, 'ÇOCUK PARKI • YEŞİL ALAN', '#1d5262', '#ffffff', '#f2c14e'), 0.5)
  );
  sign.name = 'city-park-sign';
  sign.position.set(-27, 1.9, 21);
  scene.add(sign);
  for (const x of [-29.4, -24.6]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), materials.darkMetal);
    post.position.set(x, 1.3, 21);
    scene.add(post);
  }
  colliders.push({ minX: -29.5, maxX: -24.5, minZ: 20.8, maxZ: 21.2, label: 'city-park-sign' });
}

function buildServiceLot({ scene }: CityContext, site: SiteData, materials: CityMaterials): void {
  const [width, depth] = size(site);
  const lot = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, depth), new THREE.MeshStandardMaterial({ color: 0x4a4e50, roughness: 0.94 }));
  lot.name = 'municipal-service-lot';
  lot.position.y = 0.02;
  lot.receiveShadow = true;
  scene.add(lot);
  for (let x = -70; x <= 70; x += 20) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 12), materials.white);
    line.position.set(x, 0.05, 0);
    scene.add(line);
  }
}

type SiteBuilder = (city: CityContext, site: SiteData, materials: CityMaterials) => void;
const SITE_BUILDERS: Record<SiteType, SiteBuilder> = {
  gasStation: ({ scene, colliders }) => buildGasStation(scene, 0, 0, colliders),
  stadium: ({ scene, colliders, buildings }) => {
    buildStadium(scene, 0, 0, colliders, buildings);
    for (let x = -39; x <= -30; x += 3) buildRoadBarrier(scene, x, 51, 0, colliders, 'steel');
  },
  elementarySchool: ({ scene, colliders, buildings }) => buildElementarySchool(scene, 0, 0, colliders, buildings),
  highSchool: ({ scene, colliders, buildings }, { title, plot, gate }) => {
    buildHighSchool(scene, 0, 0, colliders, buildings, title, gate !== undefined);
    if (gate) buildSchoolWall(scene, plot, gate, title ?? 'LİSE', colliders);
  },
  hotel: ({ scene, colliders, buildings }) => buildHotel(scene, 0, 0, colliders, buildings),
  hiltonHotel: ({ scene, colliders, buildings }) => buildHiltonHotel(scene, colliders, buildings),
  hospital: ({ scene, colliders, buildings }, { title, subtitle, color }) => buildHospital(scene, 0, 0, colliders, buildings, title, subtitle, color),
  taxiStand: ({ scene, colliders, buildings }) => buildTaxiStand(scene, 0, 0, colliders, buildings),
  streetMarket: ({ scene, colliders, buildings }, site) => buildStreetMarket(scene, 0, 0, ...size(site), colliders, buildings),
  policeStation: ({ scene, colliders, buildings }, site) => buildPoliceStation(scene, 0, 0, ...size(site), colliders, buildings),
  fireStation: ({ scene, colliders, buildings }, site) => buildFireStation(scene, 0, 0, ...size(site), colliders, buildings),
  busTerminal: ({ scene, colliders, buildings }, site) => buildBusTerminal(scene, 0, 0, ...size(site), colliders, buildings),
  soccerField: ({ scene, colliders }) => buildSoccerField(scene, 0, 0, colliders),
  tennisCourt: ({ scene, colliders }) => buildTennisCourt(scene, 0, 0, colliders),
  basketballCourt: ({ scene, colliders }) => buildBasketballCourt(scene, 0, 0, colliders),
  cemetery: ({ scene, colliders, buildings, parks }, site) =>
    buildCemetery(scene, ...size(site), site.title ?? 'ŞEHİR MEZARLIĞI', colliders, buildings, parks),
  factory: ({ scene, colliders, buildings }, site) => { buildFactory(scene, ...size(site), site.title ?? 'FABRİKA', colliders, buildings); },
  smallFactory: (city, site) => { buildSmallFactory(city, ...size(site), site); },
  courthouse: (city, site) => { buildCourthouse(city, ...size(site), site.title ?? 'ADALET SARAYI'); },
  publicLibrary: (city, site) => { buildPublicLibrary(city, ...size(site), site.title ?? 'HALK KÜTÜPHANESİ'); },
  yurtkur: (city, site) => { buildYurtkur(city, ...size(site), site.title ?? 'YURTKUR', site.subtitle ?? ''); },
  wholesaleMarket: (city, site) => { buildWholesaleMarket(city, ...size(site), site.title ?? 'TOPTANCI HALİ'); },
  industrialEstate: (city, site) => { buildIndustrialEstate(city, ...size(site), site.title ?? 'SANAYİ SİTESİ'); },
  icelLisesi: (city, site) => { buildIcelLisesi(city, ...size(site), site.title ?? 'ANADOLU LİSESİ'); },
  noaxHotel: ({ scene, colliders, buildings }) => buildNoaxHotel(scene, colliders, buildings),
  lighthouse: ({ scene, colliders, buildings }, { title }) => { buildSeaLighthouse(scene, title ?? 'DENİZ FENERİ', colliders, buildings); },
  turkTelekom: (city, site) => { buildTurkTelekom(city, ...size(site), site.floors); },
  fairCentre: (city, site) => { buildFairCentre(city, ...size(site), site.title ?? 'FUAR MERKEZİ'); },
  gymnasticsHall: (city, site) => { buildGymnasticsHall(city, ...size(site), site.title ?? 'CİMNASTİK SALONU'); },
  tuvalHomes: (city, site) => { buildTuvalHomes(city, ...size(site), site.title ?? 'TUVAL EVLERİ', site.murals ?? []); },
  kurtulusMonument: (city, site) => { buildKurtulusMonument(city, ...size(site)); },
  villageSquare: (city, site) => { buildVillageSquare(city, ...size(site), site.title ?? 'KÖY MEYDANI'); },
  villageTownHall: (city, site) => { buildVillageTownHall(city, ...size(site), site.title ?? 'BELEDİYE'); },
  carDealer: (city, site) => { buildCarDealer(city, ...size(site), site.title ?? 'OTO GALERİ'); },
  universityCampus: (city, site) => { buildUniversityCampus(city, ...size(site), site.title ?? 'ÜNİVERSİTE'); },
  housingEstate: (city, site) => { buildHousingEstate(city, ...size(site), site); },
  pedestrianStreet: (city, site) => { buildPedestrianStreet(city, site); },
  apartmentHouse: (city, site) => { buildApartmentHouse(city, ...size(site), site); },
  riverPark: buildRiverPark,
  park: buildPark,
  courtPark: (city, site, materials) => { buildCourtPark(city, ...size(site), site.title ?? 'PARK', materials); },
  childrensPark: (city, site, materials) => { buildChildrensPark(city, ...size(site), site.title ?? 'ÇOCUK PARKI', materials); },
  serviceLot: buildServiceLot,
  kiosk: ({ scene, colliders }, { title }) => buildKiosk(scene, 0, 0, 0, colliders, title),
  salgamKiosk: ({ scene, colliders }) => buildSpecialtyKiosk(scene, 'salgamKiosk', colliders),
  cardKiosk: ({ scene, colliders }) => buildSpecialtyKiosk(scene, 'cardKiosk', colliders),
  bubbleTeaKiosk: ({ scene, colliders }) => buildBubbleTeaKiosk(scene, colliders),
  fanShopKiosk: ({ scene, colliders }) => buildFanShopKiosk(scene, colliders),
  stoneTower: (city, site) => {
    const [width, depth] = size(site);
    buildStoneTower(city.scene, { width, depth, floors: site.floors ?? 22, color: site.color ?? '#d2c5ae', title: site.title ?? 'İŞ KULESİ' }, landmarkContext(city));
  },
};

function landmarkContext({ colliders, buildings, fountains }: CityContext): LandmarkBuildContext {
  return { colliders, buildings, registerFountain: (mesh) => fountains.push(mesh) };
}

type LandmarkId = Exclude<keyof typeof landmarks, 'muftu'>;
const LANDMARK_BUILDERS: Record<LandmarkId, (city: CityContext, materials: CityMaterials) => void> = {
  museum: (city) => buildArkeolojiMuzesi(city.scene, 0, 0, landmarkContext(city)),
  mugdat: (city) => buildMugdatCamii(city.scene, 0, 0, landmarkContext(city)),
  forum: (city, materials) => {
    buildForumMersin(city.scene, 0, 0, landmarkContext(city));
    buildForumParking(city, materials);
  },
  marina: (city) => buildMersinMarina(city.scene, 0, 0, landmarkContext(city)),
  harbor: (city) => buildMersinHarbor(city.scene, 0, 0, landmarkContext(city)),
  gar: (city) => buildMersinGar(city.scene, 0, 0, landmarkContext(city)),
  kultur: (city) => buildKulturMerkezi(city.scene, 0, 0, landmarkContext(city)),
  ataturk: (city) => buildAtaturkMonument({ ...city, x: 0, z: 0 }),
  metropol: (city) => {
    const { width, depth, height, floors } = landmarks.metropol;
    buildMetropolMersin(city.scene, 0, 0, width, depth, height, floors, landmarkContext(city));
  },
  barisMeydani: buildBarisMeydani,
  navalMuseum: buildNavalMuseum,
  uluCami: (city) => buildUluCami({ ...city, x: 0, z: 0 }),
  eskiBelediye: (city) => buildEskiBelediye({ ...city, x: 0, z: 0 }),
  ataturkEvi: (city) => buildAtaturkEvi({ ...city, x: 0, z: 0 }),
  soli: (city) => buildSoliPompeiopolis({ ...city, x: 0, z: 0 }),
  yumuktepe: (city) => buildYumuktepe({ ...city, x: 0, z: 0 }),
  universite: (city) => buildUniversityGate({ ...city, x: 0, z: 0 }),
  airport: (city) => buildCukurovaAirport(city),
  kizkalesi: buildKizkalesi,
  korykos: buildKorykosCastle,
  namrun: buildNamrunCastle,
};

/** Open car park on the west side of the shopping centre. */
function buildForumParking({ scene, parks }: CityContext, materials: CityMaterials): void {
  const lot = new THREE.Mesh(new THREE.BoxGeometry(38, 0.04, 54), new THREE.MeshStandardMaterial({ color: 0x4a4d50, roughness: 0.95 }));
  lot.position.set(-73, 0.02, 0);
  lot.receiveShadow = true;
  scene.add(lot);
  parks.push({ x: -73, z: 0, width: 38, depth: 54 });
  for (let z = -24; z <= 24; z += 6) {
    for (const x of [-85, -61]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(11, 0.02, 0.14), materials.white);
      line.position.set(x, 0.05, z);
      scene.add(line);
    }
  }
}

/** Landmarks that bring their own ground. */
const OWN_GROUND = new Set(['harbor', 'marina', 'soli', 'yumuktepe', 'airport', 'barisMeydani', 'kizkalesi', 'korykos', 'namrun']);
const LAWNS = new Set<SiteType>(['park', 'courtPark', 'childrensPark', 'riverPark', 'kurtulusMonument', 'lighthouse', 'icelLisesi', 'soccerField', 'tennisCourt', 'basketballCourt', 'hiltonHotel', 'universityCampus']);

/** Every landmark and public building, on its own piece of ground. */
export function buildSites(city: CityContext, ground: GroundPainter, materials: CityMaterials): void {
  for (const id of Object.keys(LANDMARK_BUILDERS) as LandmarkId[]) {
    const at = landmarkPosition(id);
    // Everything on the seafront was modelled for a park a little above the road
    const y = id === 'barisMeydani' ? -0.06 : hillHeightAt(at.x, at.z);
    placeTurned(city, at, (local) => LANDMARK_BUILDERS[id](local, materials), y).name = `landmark-${id}`;
  }
  for (const { id, x, z, width, depth, rotY } of LANDMARK_PLOTS) {
    if (!OWN_GROUND.has(id)) ground.add('verge', materials.sidewalk, tiled(slab(x, z, width + 3, depth + 3, rotY), width, depth));
  }
  for (const info of LANDMARK_INFOS) buildLandmarkInfoMarker(city.scene, info.x, info.z, info.groundY, info.color);
  buildElevatorIcons(city.scene);

  const plots = new Map(SITE_PLOTS.map((plot) => [plot.id, plot]));
  for (const site of sites) {
    placeTurned(city, { x: site.x, z: site.z, rotY: THREE.MathUtils.degToRad(site.rotDeg) }, (local) => SITE_BUILDERS[site.type](local, site, materials)).name = `site-${site.id}`;
    const plot = plots.get(site.id);
    if (!plot) continue;
    const surface = LAWNS.has(site.type) ? materials.grass : materials.sidewalk;
    ground.add('verge', surface, tiled(slab(plot.x, plot.z, plot.width + 2, plot.depth + 2, plot.rotY), plot.width, plot.depth));
  }
}

/** Repeat the texture every 5 m instead of stretching it over the whole plane. */
function tiled(geometry: THREE.BufferGeometry, width: number, depth: number): THREE.BufferGeometry {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * width) / 5, (uv.getY(i) * depth) / 5);
  return geometry;
}
