import type { RetailBrand } from '../../world/textures';
import type { AtmBrand } from '../../world/items/atm';
import type { FoodStandType } from '../../world/items/foodStands';
import type { StreetCarBody } from '../../world/items/carShapes';
import type { TreeSpecies } from '../../world/trees';

/**
 * A position in the city JSON, in world coordinates. With `on` the point is
 * moved to the closest spot on that road (an id from network.json) or on the
 * `coast`, then `offset` metres to the right of it: positive is out to sea,
 * negative inland.
 */
export interface Placement {
  x: number;
  z: number;
  rotDeg?: number;
  on?: string;
  offset?: number;
}

/** Names shown in the corner of the screen. */
export interface ZonesData {
  /** Landmarks: shown within `radius` metres; the first match wins. */
  places: Array<{ label: string; x: number; z: number; radius: number }>;
  /** Neighbourhoods: the closest one is shown. */
  districts: Array<{ label: string; x: number; z: number }>;
}

export type SiteType =
  | 'gasStation' | 'stadium' | 'elementarySchool' | 'highSchool' | 'hotel' | 'hospital' | 'taxiStand' | 'streetMarket'
  | 'policeStation' | 'fireStation' | 'busTerminal' | 'soccerField' | 'park' | 'tennisCourt' | 'basketballCourt'
  | 'serviceLot' | 'kiosk' | 'stoneTower' | 'hiltonHotel' | 'cemetery' | 'factory' | 'icelLisesi' | 'noaxHotel' | 'lighthouse' | 'riverPark'
  | 'turkTelekom' | 'kurtulusMonument' | 'fairCentre' | 'tuvalHomes' | 'gymnasticsHall'
  | 'courthouse' | 'wholesaleMarket' | 'industrialEstate' | 'childrensPark' | 'salgamKiosk' | 'cardKiosk'
  | 'bubbleTeaKiosk' | 'fanShopKiosk' | 'smallFactory' | 'villageSquare' | 'villageTownHall' | 'carDealer' | 'universityCampus' | 'courtPark' | 'housingEstate' | 'pedestrianStreet' | 'apartmentHouse' | 'publicLibrary' | 'yurtkur';

/** Paintings on the end walls of Tuval Evleri; `src/world/murals.ts` paints them. */
export type MuralId = 'pearl' | 'frida' | 'almond' | 'calla' | 'girl' | 'sea';

export interface RoundaboutData {
  id: string;
  name: string;
  /** The two roads that meet there, close to (x, z). */
  roads: string[];
  x: number;
  z: number;
  /** Middle of the carriageway, and its width. */
  radius: number;
  width: number;
  /** Whether traffic lights stand where the roads come in. */
  lights?: boolean;
}

export interface BikeLaneData {
  road: string;
  side: 'left' | 'right' | 'both';
  /** Points [x, z] close to both ends. */
  from: number[];
  to: number[];
  width: number;
  /** A lane along a whole street, which makes way for zebra crossings; without it nobody crosses there. */
  crossings?: boolean;
}

export interface JunctionsData {
  roundabouts: RoundaboutData[];
  /** Where the inner lanes of one boulevard pass below another; `name` is written on the bridge, `flat` and `ramp` are metres on each side. */
  underpasses: Array<{ id: string; name: string; under: string; over: string; x: number; z: number; depth: number; flat: number; ramp: number }>;
  /** Footbridges over a boulevard, at the spot of `road` closest to (x, z); `text` is written on both faces, with `by` as a signature below it. */
  overpasses: Array<{ id: string; text: string; by?: string; road: string; x: number; z: number }>;
  /** Marked lanes for bicycles at the kerb of a road; `side` is seen in the direction of its points. */
  bikeLanes: BikeLaneData[];
  /** Junctions of main roads that have no traffic lights although they are large enough. */
  withoutLights: Array<{ roads: string[]; x: number; z: number }>;
  /** Side streets that continue a main road across a junction with lights: [boulevard, side street]. */
  extraArms: Array<{ roads: string[]; joins: string }>;
}

/** Something built from a standard builder: its front faces `rotDeg`, 0 being south. */
export interface SiteData {
  id: string;
  type: SiteType;
  x: number;
  z: number;
  rotDeg: number;
  /** Ground taken up before turning: [minX, minZ, maxX, maxZ] from (x, z). */
  plot: number[];
  /** Ground in front of a gate, given like `plot`: no trees, poles or parked cars there. A `smallFactory` paves it, and a `highSchool` with one has a wall around it. */
  gate?: number[];
  /** It takes the place of the houses that would have stood there, so that no other house in the street moves. */
  replaceHouses?: boolean;
  /** Name board of a kiosk, park, hospital, high school, cemetery or factory. */
  title?: string;
  /** For `hospital` and `yurtkur`: second line of the name board; state hospitals name the ministry there. */
  subtitle?: string;
  /** For `smallFactory`: what stands beside the hall. */
  equipment?: 'silos' | 'tanks' | 'chimney';
  /** For `stoneTower`, `turkTelekom`, `apartmentHouse` and the houses of a `housingEstate`. */
  floors?: number;
  /** For `stoneTower` and `smallFactory`, and the bands on the front of a `hospital`. */
  color?: string;
  /** For `tuvalHomes`: one house for each, from left to right as seen from the street. */
  murals?: MuralId[];
  /** For `housingEstate`: how many houses there are. */
  blocks?: 2 | 3;
  /** For `housingEstate` and `apartmentHouse`: what the houses look like, a number from `BLOCK_VARIANTS` in `world/cityBlocks.ts` without a shop (the odd ones). */
  house?: number;
  /** Map pin with its English name, for the important places. */
  marker?: MarkerData;
}

/** `dx` / `dz` shift the pin from the centre. */
export interface MarkerData {
  /** In English and Turkish. */
  name: string;
  nameTr: string;
  dx?: number;
  dz?: number;
}

export interface LandmarkData {
  x: number;
  z: number;
  rotDeg: number;
  /** Ground taken up before turning: [minX, minZ, maxX, maxZ] from (x, z). */
  plot?: number[];
  /** Ground kept free of houses, street trees and parked cars although a street runs through it, like `plot`. */
  grounds?: number[];
  /** Quays: local z of the waterline and half the length that must be straight. */
  shore?: number[];
  /** Map pin with its English name, for the landmarks and important places. */
  marker?: MarkerData;
  /** Visits to the roof: local [x, z] of the icons at the street and on the roof, and of where each of them leads. */
  rooftop?: { entrance: number[]; outside: number[]; exit: number[]; arrival: number[]; faceDeg: number };
  /** Walk-up information point, positioned relative to the landmark. Only true landmarks have one, not other important places. */
  info?: {
    name: string;
    kicker: string;
    kickerTr: string;
    color: string;
    dx: number;
    dz: number;
    groundY: number;
    paragraphs: string[];
    paragraphsTr: string[];
  };
}

export type FoodId = 'doner' | 'tantuni' | 'salgam';

/** What the player can buy; shops of their own and beach bars list it in `sells`. */
export interface FoodData {
  /** With their price in lira. */
  items: Array<{ id: FoodId; price: number }>;
  /** By type of food stand, by type of kiosk and by name in `apartmentShops`. */
  stands: Partial<Record<FoodStandType, FoodId[]>>;
  kiosks: Partial<Record<SiteType, FoodId[]>>;
  apartmentShops: Partial<Record<string, FoodId[]>>;
}

/** What one sees through the window of a shop. */
export type ShopInterior = 'grocery' | 'pharmacy' | 'appliances' | 'restaurant' | 'bakery' | 'sweets' | 'clothes' | 'gym' | 'office' | 'wedding' | 'furniture' | 'lighting' | 'pub';

/** Shops whose sign is a logo of their own. */
export type ShopLogo = 'halilIbrahim' | 'koksal';

/** A branded shop; the shops line GMK Bulvarı in Pozcu in the order of the list. */
/** What a part of a front has on every floor: a balcony, a window, or the small windows of the stairs in a strip of another colour. */
export type HouseColumn = 'balcony' | 'room' | 'stairs';
/** A front modelled window by window, see `world/build/streetHouse.ts`. */
export interface HouseFrontData {
  /** From left to right, seen from the street. */
  columns: HouseColumn[];
  rail: 'solid' | 'iron' | 'glass';
  /** Colour of the stairs, and of the balconies if they are `solid`. */
  accent: string;
  /** Colour of the awnings on some of the balconies. */
  awning: string;
}

export interface ShopBuildingSpec {
  /** Along the street. */
  width: number;
  depth: number;
  floors: number;
  color: string;
  trimColor: string;
  shopName: string;
  shopSub: string;
  /** What the player can buy in front of it. */
  sells?: FoodId[];
  signBg: string;
  signText: string;
  signAccent: string;
  awningA: string;
  awningB: string;
  brand?: RetailBrand;
  isPharmacy?: boolean;
  hasCafeTables?: boolean;
  /** Tables with chairs all along the front, on the pavement. */
  terrace?: boolean;
  /** The name on a board as wide as the house, above the awning. */
  bigSign?: boolean;
  /** What is laid out in front of the shop window. */
  display?: 'cezerye' | 'tantuni' | 'doner' | 'hamburger' | 'bread' | 'candy' | 'clothes' | 'gym' | 'realEstate'
    | 'paint' | 'stationery' | 'nuts' | 'cakes' | 'flowers' | 'iceCream' | 'parcels' | 'tickets' | 'wedding' | 'furniture' | 'lighting';
  /** A drawn logo instead of the usual sign and awning, see `world/build/logoSigns.ts`. */
  logo?: ShopLogo;
  /** Only where it does not follow from the other fields, see `world/shopInteriors.ts`. */
  interior?: ShopInterior;
  /** Branch of a bank: blue pillars, cash machines and a blade sign instead of an awning. */
  bank?: boolean;
  /** Branch of a coffee house: dark front with big windows, round logo and wooden tables instead of an awning. */
  coffeeHouse?: boolean;
  /** A pub: painted timber front, gilded letters and barrels with stools on the pavement instead of the usual sign and awning. */
  pub?: boolean;
  /** Burger Queen: signs with the bun logo, a red canopy and a tall pole instead of the usual sign and awning. */
  burgerQueen?: boolean;
  /**
   * Name of the shop before it, with which it shares the ground floor of one house: it takes the part at the right
   * (seen from the street), with a window and a sign of its own. The house has the depth, floors and colours of that shop.
   */
  sharesHouseWith?: string;
  /** Flats above that look like no others. Without it they are in the style of the apartment houses. */
  house?: HouseFrontData;
  /** For a shop at a corner: the other street (an id from network.json), to which its window, sign and tables continue. */
  corner?: string;
  /**
   * Street and spot it has to be near; the others line GMK Bulvarı. With
   * `replaceHouse` it moves into the apartment house that stands there, and
   * takes over its width and depth, so that no other house moves.
   */
  near?: { road: string; x: number; z: number; replaceHouse?: boolean };
}

export interface TrafficCarData {
  plate: string;
  /** Body colour; buses and minivans have fixed liveries. */
  paint?: string;
  /** Model of an ordinary car; a sedan if left out. */
  body?: StreetCarBody;
  /** Not an ordinary car. The ambulance is called out now and then, the garbage truck empties the bins. */
  vehicle?: 'bus' | 'minivan' | 'ambulance' | 'garbageTruck';
  /** Shown on the front of a bus. */
  route?: string;
  destination?: string;
  speed: number;
}

/** People walking together along the pavements near the player. */
export interface PartyData {
  group: 'solo' | 'phone' | 'elder' | 'couple' | 'friends' | 'family' | 'stroller' | 'students' | 'jogger';
  speed: number;
}

/** People who stay in one place, facing `rotDeg`. */
export interface HangoutData extends Placement {
  activity: 'fishing' | 'photo' | 'jump' | 'chat' | 'browse';
  people?: number;
  /** Height of the ground, for piers. */
  y?: number;
}

/** What a line in phrases.json is about; decides who says it. */
export type PhraseTopic =
  | 'greeting' | 'nearMiss' | 'chat' | 'sea' | 'tea' | 'tavla' | 'bus' | 'fishing' | 'photo' | 'play'
  | 'simit' | 'pamukSekeri' | 'tantuni' | 'doner' | 'hamburger' | 'transitCard' | 'bubbleTea' | 'fanShop' | 'juice' | 'salgam' | 'cezerye' | 'corn' | 'sikma' | 'melon' | 'grill' | 'bread' | 'candy' | 'clothes' | 'gym' | 'realEstate' | 'driver' | 'football'
  | 'paint' | 'stationery' | 'nuts' | 'cakes' | 'flowers' | 'iceCream' | 'parcels' | 'tickets' | 'wedding' | 'furniture' | 'lighting'
  | 'marketSeller' | 'marketCustomer' | 'sold';

/** One line of a speech bubble, in Turkish and in English. */
export interface Phrase {
  tr: string;
  en: string;
}

export interface CyclistData {
  speed: number;
  bike: string;
  top: string;
}

export interface DestinationData {
  name: string;
  km: number;
}

export interface SignDestinationData {
  name: string;
  /** Sights are written on brown. */
  tourist?: boolean;
}

/** Mast at the kerb with a board over the lanes for every way one can go at the crossroads ahead. */
export interface OverheadSignData extends Placement {
  left?: SignDestinationData[];
  ahead?: SignDestinationData[];
  right?: SignDestinationData[];
}

export interface BillboardData extends Placement {
  style: 'board' | 'column';
  title: string;
  subtitle: string;
  color: string;
}

/** Rows of planted trees; each lists the species that take turns along it. */
export type TreeRowId = 'sahilMedian' | 'gmkMedian' | 'avenue' | 'promenade' | 'cornichePalms' | 'cornicheLawn' | 'cityPark';

/** Yol ver, yaya geçidi, okul geçidi and otopark. */
export type TrafficSignType = 'giveWay' | 'crossing' | 'school' | 'parking';

/** Blue sign where a city begins; `population` as it is written on it. */
export interface CityLimitData extends Placement {
  city: string;
  population: string;
  /** Metres above the sea. */
  elevation: number;
}

export interface PropsData {
  picnicTables: Placement[];
  fountains: Array<Placement & { radius: number }>;
  publicToilets: Placement[];
  piers: Array<Placement & { length: number; width: number }>;
  infoBoards: Array<Placement & { title: string; subtitle: string }>;
  simitCarts: Placement[];
  pamukSekeriCarts: Placement[];
  teaGardens: Placement[];
  foodStands: Array<Placement & { type: FoodStandType }>;
  outdoorGyms: Placement[];
  tennisCourts: Placement[];
  basketballCourts: Placement[];
  playgrounds: Placement[];
  bikeRacks: Placement[];
  billboards: BillboardData[];
  atms: Array<Placement & { brand: AtmBrand }>;
  busStops: Array<Placement & { name: string }>;
  destinationSigns: Array<Placement & { destinations: DestinationData[] }>;
  /** Placed `on` a road with its traffic coming towards them. */
  overheadSigns: OverheadSignData[];
  cityLimitSigns: CityLimitData[];
  /** Those that do not follow from a crossing or a school; `world/trafficSigns.ts` adds the others. */
  trafficSigns: Array<Placement & { type: TrafficSignType }>;
  serviceVehicles: ServiceVehicleData[];
  treeRows: Record<TreeRowId, TreeSpecies[]>;
}

export type ServiceVehicleType =
  | 'bus'
  | 'garbageTruck'
  | 'minivan'
  | 'motorcycle'
  | 'policeCar'
  | 'ambulance'
  | 'fireCar'
  | 'car'
  | 'taxi';

export interface ServiceVehicleData extends Placement {
  type: ServiceVehicleType;
  route?: string;
  destination?: string;
  /** For `car` and `taxi`. */
  plate?: string;
  /** For `car`. */
  paint?: string;
  body?: StreetCarBody;
}

export interface ModelPlacementData extends Placement {
  file: string;
  y: number;
  scale: number;
  /** False for models people can walk under, such as gantry cranes. */
  solid?: boolean;
  /** Repeat the model `count` times, `step` metres apart, sideways from its front. */
  count?: number;
  step?: number;
}

/** A model and colour among the parked cars; `share` is how common it is. */
export interface ParkedCarData {
  body: StreetCarBody;
  paint: string;
  share: number;
}

export interface ParkedRowData extends Placement {
  count: number;
  gap: number;
}

export type CropType =
  | 'orange' | 'lemon' | 'corn' | 'sunflower' | 'cotton' | 'wheat' | 'vegetables' | 'ploughed' | 'stubble' | 'greenhouse';
export type FarmSide = 'north' | 'south';

/** A field beside the farm road: `from` / `to` are metres along the road, `near` and `depth` metres away from its middle. */
export interface FieldData {
  crop: CropType;
  side: FarmSide;
  from: number;
  to: number;
  near: number;
  depth: number;
}

export interface FarmlandData {
  /** Road from network.json that runs through the fields. */
  road: string;
  fields: FieldData[];
  /** Dirt tracks between the fields. */
  lanes: Array<{ side: FarmSide; from: number; to: number; offset: number; width: number }>;
  tractors: Array<{ side: FarmSide; at: number; offset: number; paint: string }>;
}

interface SpawnPoint {
  x: number;
  z: number;
  rotDeg: number;
}

/** Where a game can begin. */
export interface StartPoint {
  /** Shown on the title screen, in English and Turkish. */
  name: string;
  nameTr: string;
  player: SpawnPoint;
  car: SpawnPoint;
  /** Where the camera stands, seen from the player: 0 is south of them. */
  cameraDeg: number;
}

export interface ShotView {
  cam: number[];
  look: number[];
}

/** A slow camera move behind the main menu, from `cam` to `cam` + `move`. */
export interface TitleShot extends ShotView {
  name: string;
  move: number[];
}

/** A named point on a street where a race begins or ends. */
export interface RacePoint {
  name: string;
  nameTr: string;
  x: number;
  z: number;
}

export interface RaceData {
  id: string;
  /** Time to get from one point to the other. */
  seconds: number;
  /** Lira for winning. */
  reward: number;
  /** Carried from one point to the other: a side mission, which does not count for the end of the game. */
  cargo?: FoodId;
  from: RacePoint;
  to: RacePoint;
}

export interface MissionsData {
  /** Boxes to run into, by car or on foot. */
  boxes: Array<{ x: number; z: number }>;
  races: RaceData[];
  /** Side missions: from the ring in front of a tantuni shop to a customer. */
  deliveries: RaceData[];
  /** Lira the player begins with. */
  startMoney: number;
  /** Lira for each box and each landmark. */
  rewards: { box: number; landmark: number };
}

/**
 * What stands on a plot along an avenue: a high apartment house behind its garden and car park, low houses with shops
 * at the pavement, small apartment houses among trees, bare earth, or a citrus grove.
 */
export type AvenueLotKind = 'tower' | 'shops' | 'houses' | 'empty' | 'grove';
export interface AvenueLotData {
  kind: AvenueLotKind;
  /** Metres from the start of the road. */
  from: number;
  to: number;
}
export interface AvenueData {
  road: string;
  /** Seen along the direction in which the road is drawn. */
  left: AvenueLotData[];
  right: AvenueLotData[];
}

/** A stretch of a dense street, from the end of the one before it. Numbers in pairs are the least and the most. */
export interface RowSectionData {
  /** Metres from the start of the road. */
  to: number;
  floors: [number, number];
  /** Metres between two houses. */
  gap: [number, number];
  /** Share of the houses with a shop on the ground floor. */
  shops: number;
  /** Share of the low houses with a red tin roof on posts above the terrace. */
  canopies: number;
}
export interface StreetRowData {
  road: string;
  sections: RowSectionData[];
}
