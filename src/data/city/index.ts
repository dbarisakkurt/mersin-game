/**
 * Typed access to the city data. JSON widens literals such as 's' or -1 to
 * string / number, so the few fields using unions are asserted here;
 * tests/unit/cityData.test.ts checks the actual values.
 */
import avenuesJson from './avenues.json';
import buildingsJson from './buildings.json';
import farmlandJson from './farmland.json';
import foodJson from './food.json';
import junctionsJson from './junctions.json';
import landmarksJson from './landmarks.json';
import missionsJson from './missions.json';
import modelsJson from './models.json';
import phrasesJson from './phrases.json';
import populationJson from './population.json';
import propsJson from './props.json';
import sitesJson from './sites.json';
import streetRowsJson from './streetRows.json';
import terrain from './terrain.json';
import viewsJson from './views.json';
import villagesJson from './villages.json';
import zonesJson from './zones.json';
import type {
  AvenueData,
  CyclistData,
  FarmlandData,
  FoodData,
  HangoutData,
  JunctionsData,
  LandmarkData,
  MissionsData,
  ModelPlacementData,
  ParkedCarData,
  ParkedRowData,
  PartyData,
  Phrase,
  PhraseTopic,
  PropsData,
  ShopBuildingSpec,
  ShotView,
  SiteData,
  StartPoint,
  StreetRowData,
  TitleShot,
  TrafficCarData,
  ZonesData,
} from './types';
import type { VillagesData } from './villageTypes';

export { terrain };

/** Public buildings, parks and car parks. */
export const sites: readonly SiteData[] = sitesJson.places as SiteData[];

/** Landmarks with their own fields (footprints, floors…), keyed by id. */
export const landmarks = landmarksJson;
/** The same landmarks through their common shape, for iteration. */
export const landmarkEntries: ReadonlyArray<[string, LandmarkData]> =
  Object.entries<LandmarkData>(landmarksJson);

export const zones: ZonesData = zonesJson;

/** Roundabouts, underpasses, footbridges, bicycle lanes and what differs from the usual at other junctions. */
export const junctions: JunctionsData = junctionsJson as JunctionsData;

/** Fields, orchards and greenhouses along the airport road. */
export const farmland = farmlandJson as FarmlandData;

/** Kızkalesi and Çamlıyayla: hills, houses and the beach. */
export const villages = villagesJson as VillagesData;

/** Avenues whose plots are listed one by one, instead of a closed row of houses. */
export const avenues = avenuesJson as readonly AvenueData[];

/** Dense streets with houses of a certain height, on both sides and in a second row behind. */
export const streetRows = streetRowsJson as unknown as readonly StreetRowData[];

export const buildings = {
  ...buildingsJson,
  shops: buildingsJson.shops as ShopBuildingSpec[],
};

export const population = {
  traffic: populationJson.traffic as TrafficCarData[],
  pedestrians: populationJson.pedestrians as PartyData[],
  hangouts: populationJson.hangouts as HangoutData[],
  cyclists: populationJson.cyclists as CyclistData[],
};

/** What people say, in Turkish and English, by topic. */
export const phrases: Readonly<Record<PhraseTopic, readonly Phrase[]>> = phrasesJson;

export const props = propsJson as unknown as PropsData;

export const models = {
  ...modelsJson,
  placements: modelsJson.placements as ModelPlacementData[],
  parkedCars: modelsJson.parkedCars as ParkedCarData[],
  parkedRows: modelsJson.parkedRows as ParkedRowData[],
};

/** What there is to do in the game. */
export const missions = missionsJson as MissionsData;

/** What the player can buy to eat and drink, and where. */
export const food = foodJson as FoodData;

export const views = {
  /** Where the player can choose to begin; the first is the usual one. */
  startPoints: [viewsJson.spawn, ...viewsJson.otherStarts] as readonly StartPoint[],
  shots: viewsJson.shots as Record<string, ShotView>,
  /** The pictures behind the main menu, one after the other. */
  title: viewsJson.title as readonly TitleShot[],
};
