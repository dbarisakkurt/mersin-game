import * as THREE from 'three';
import type { ShopBuildingSpec } from '../../data/city/types';
import { buildings as buildingData } from '../../data/city';
import { BLOCK_VARIANTS, cafeTableDistance, CITY_SHOPS, cornerFront, cornerSide, houseOf } from '../cityBlocks';
import { addBoxCollider, collapseVertexColored, partBox, partCylinder, setViewDistance } from '../items/common';
import { addBurgerGoods } from '../items/burgerDisplay';
import { addCezeryeTrays, addTantuniPan } from '../items/foodStands';
import { addBakeryGoods, addClothesRails, addSweets } from '../items/shopDisplays';
import { CRAFT_GOODS, isCraft } from '../items/craftDisplays';
import { HOME_DISPLAYS, isHome } from '../items/homeDisplays';
import { buildCafeSet } from '../props';
import { addGymGear, addListings } from '../items/serviceDisplays';
import { createAwningTexture, createRetailBrandSignTexture, createSignTexture } from '../textures';
import { addBankFront } from './bankFront';
import { addBigSign } from './bigSign';
import { addBurgerQueenFront } from './burgerQueenFront';
import { addShopInterior } from './shopInterior';
import { interiorOf, shopWindowWidth, WINDOW } from '../shopInteriors';
import { buildHouse } from './blocks';
import { addCoffeeFront } from './coffeeFront';
import { addDonerFront } from './donerFront';
import { addPubFront } from './pubFront';
import { addLogoFront } from './logoSigns';
import { slab, type GroundPainter } from './ground';
import type { CityMaterials } from './materials';
import { buildStreetHouse } from './streetHouse';
import { buildTerrace } from './terrace';
import { placeTurned, type CityContext } from './place';
import { toWorld } from '../plots';

/** The goods on display are too small to be seen from further away than this. */
const DISPLAY_VIEW_DISTANCE = 180;

/** One mesh, not drawn from afar. It stands in the shade of the awning, so a shadow of its own would only cost time. */
function finishDisplay(display: THREE.Group): THREE.Group {
  collapseVertexColored(display, 0.6, 0.1);
  setViewDistance(display, DISPLAY_VIEW_DISTANCE);
  display.traverse((part) => {
    part.castShadow = false;
  });
  return display;
}

/** Counter with the speciality of the house in front of the window; the second front of a corner shop has a single pan. */
function buildDisplay(kind: NonNullable<ShopBuildingSpec['display']>, width: number, faceDist: number, main: boolean): THREE.Group {
  const display = new THREE.Group();
  display.name = `shop-display-${kind}`;
  const length = Math.min(width - 3, 8);
  const z = faceDist + 0.55;
  if (kind === 'clothes' || kind === 'gym' || kind === 'realEstate') {
    ({ clothes: addClothesRails, gym: addGymGear, realEstate: addListings })[kind](display, z, length);
    return finishDisplay(display);
  }
  if (isHome(kind)) {
    HOME_DISPLAYS[kind](display, z, length);
    return finishDisplay(display);
  }
  const counter = new THREE.MeshStandardMaterial({ color: ['cezerye', 'bread', 'candy', 'nuts', 'cakes', 'flowers', 'stationery'].includes(kind) ? 0x6d4527 : 0xb9c0c4 });
  partBox(display, length, 0.84, 0.72, counter, 0, 0.42, z);
  partBox(display, length + 0.1, 0.05, 0.8, new THREE.MeshStandardMaterial({ color: 0xf1e8d2 }), 0, 0.865, z);
  if (isCraft(kind)) CRAFT_GOODS[kind](display, 0.89, z, length);
  else if (kind === 'cezerye') {
    addCezeryeTrays(display, 0, 0.89, z, Math.floor(length / 0.56));
    // Boxes with ribbons, stacked at both ends
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) partBox(display, 0.34 - i * 0.05, 0.12, 0.3, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf2c14e : 0xa5281f }), side * (length / 2 + 0.35), 0.1 + i * 0.12, z);
    }
  } else if (kind === 'bread') addBakeryGoods(display, 0.89, z, length);
  else if (kind === 'candy') addSweets(display, 0.89, z, length);
  else if (kind === 'hamburger') addBurgerGoods(display, 0.89, z, length);
  else {
    for (const x of main ? [-length / 4, length / 4] : [-length / 4]) addTantuniPan(display, x, 0.89, z);
    for (let i = 0; i < 5; i++) partCylinder(display, 0.17, 0.17, 0.014, new THREE.MeshStandardMaterial({ color: 0xeed9ae }), 0, 0.9 + i * 0.016, z, 14);
  }
  return finishDisplay(display);
}

/** Style of the flats above a shop: one in the wall colour of the shop, or any. */
function pickHouse({ shopName, color }: ShopBuildingSpec): number {
  const index = CITY_SHOPS.findIndex(({ spec }) => spec.shopName === shopName && spec.color === color);
  const all = BLOCK_VARIANTS.map((_, i) => i);
  const same = all.filter((i) => buildingData.apartmentPalettes[BLOCK_VARIANTS[i].palette].wall === color);
  const options = same.length ? same : all;
  return options[(index * 5) % options.length];
}

/** Which end of the front the shop goes on around, and whether this is the front with the door. */
interface Corner {
  side: 1 | -1 | null;
  main: boolean;
}

/** The usual sign, unless it is a big one, above a striped awning. */
function addSignAndAwning(faceGroup: THREE.Group, spec: ShopBuildingSpec, faceDist: number): void {
  const shopW = shopWindowWidth(spec);
  const signW = Math.min(shopW, 10.5);
  const signTex = spec.brand
    ? createRetailBrandSignTexture(spec.brand, spec.shopName, spec.shopSub)
    : createSignTexture(
        spec.shopName,
        spec.shopSub,
        spec.signBg,
        spec.signText,
        spec.signAccent
      );
  const signBack = new THREE.Mesh(
    new THREE.BoxGeometry(signW, 1.25, 0.18),
    new THREE.MeshStandardMaterial({ color: spec.signBg, roughness: 0.55 })
  );
  signBack.position.set(0, 3.15, faceDist + 0.16);
  if (!spec.bigSign) faceGroup.add(signBack);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(signW - 0.1, 1.18),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 })
  );
  signFace.position.set(0, 3.15, faceDist + 0.27);
  if (!spec.bigSign) faceGroup.add(signFace);

  // Striped Mediterranean Awning
  const awTex = createAwningTexture(spec.awningA, spec.awningB);
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(shopW + 0.4, 0.1, 2.0),
    new THREE.MeshStandardMaterial({ map: awTex, roughness: 0.72 })
  );
  awning.position.set(0, 2.4, faceDist + 0.95);
  awning.rotation.x = 0.22;
  awning.castShadow = true;
  if (!spec.bank) faceGroup.add(awning);
}

/** Window, sign, awning, goods and tables along one wall, around (0, 0) and facing south. */
function buildStorefront({ scene, colliders }: Pick<CityContext, 'scene' | 'colliders'>, spec: ShopBuildingSpec, materials: CityMaterials, corner: Corner): THREE.Group {
  const groundFloorH = 4.0;
  const trimMat = new THREE.MeshStandardMaterial({ color: spec.trimColor, roughness: 0.8 });
  const faceGroup = new THREE.Group();
  const faceW = spec.width;
  const faceDist = spec.depth / 2;
  scene.add(faceGroup);

  // Clad ground floor with a cornice, in front of the painted wall
  const interior = corner.main ? interiorOf(spec) : null;
  const shopW = shopWindowWidth(spec);
  if (interior) {
    // The same around a hole for the window, up to the wall of the first floor
    for (const side of [-1, 1]) partBox(faceGroup, (faceW - shopW) / 2, groundFloorH, 0.1, trimMat, (side * (faceW + shopW)) / 4, groundFloorH / 2, faceDist, false);
    partBox(faceGroup, shopW, groundFloorH - WINDOW.top, 0.1, trimMat, 0, (groundFloorH + WINDOW.top) / 2, faceDist, false);
    partBox(faceGroup, shopW, WINDOW.bottom, 0.1, trimMat, 0, WINDOW.bottom / 2, faceDist, false);
  } else partBox(faceGroup, faceW, groundFloorH - 0.16, 0.1, trimMat, 0, (groundFloorH - 0.16) / 2, faceDist, false);
  partBox(faceGroup, faceW + 0.1, 0.16, 0.34, trimMat, 0, groundFloorH - 0.2, faceDist + 0.1, false);

  if (spec.coffeeHouse) {
    addCoffeeFront(faceGroup, spec, faceDist);
    buildTerrace(scene, colliders, spec, faceDist);
    return faceGroup;
  }

  const isDoner = spec.display === 'doner';
  // Shop glass & interior warm glow
  if (isDoner) addDonerFront(faceGroup, spec, faceDist, corner.main, materials);
  else if (interior) addShopInterior(faceGroup, interior, spec, faceDist, materials);
  else {
    const shopFront = new THREE.Mesh(new THREE.PlaneGeometry(shopW, 2.7), materials.shopGlass);
    shopFront.position.set(0, 1.45, faceDist + 0.07);
    const shopGlow = new THREE.Mesh(new THREE.PlaneGeometry(shopW - 1.2, 0.6), materials.warmGlow);
    shopGlow.position.set(0, 2.3, faceDist + 0.09);
    faceGroup.add(shopFront, shopGlow);
  }

  if (spec.pub) addPubFront(faceGroup, spec, faceDist, colliders, materials);
  else if (spec.burgerQueen) addBurgerQueenFront(faceGroup, spec, faceDist, colliders);
  else if (spec.logo) addLogoFront(faceGroup, spec.logo, faceDist, shopW, spec.awningA);
  else if (!isDoner) addSignAndAwning(faceGroup, spec, faceDist);

  if (spec.display) {
    if (!isDoner) faceGroup.add(buildDisplay(spec.display, shopW, faceDist, corner.main));
    addBoxCollider(colliders, 0, faceDist + 0.5, Math.min(shopW - 3, 8) + 1, 1, 'shop counter');
  }

  if (spec.bigSign) addBigSign(faceGroup, spec, faceDist, corner.side, corner.main);

  // The pavement of the side street is narrower
  if (spec.terrace) buildTerrace(scene, colliders, spec, faceDist, corner.main ? 2.7 : 2.1);

  // Outdoor café seating
  if (spec.hasCafeTables) {
    const z = faceDist + cafeTableDistance(spec);
    for (const off of [-3.6, 3.6]) {
      buildCafeSet(scene, off, 0, z, spec.awningA);
      addBoxCollider(colliders, off, z, 1, 1.6, 'kafe masası');
    }
  }
  return faceGroup;
}

/** Detailed shop with flats above, around (0, 0) and facing south. */
function buildShop(city: CityContext, spec: ShopBuildingSpec, materials: CityMaterials, side: 1 | -1 | null, houseWidth: number | null): void {
  const { scene, colliders, buildings } = city;
  const faceW = spec.width;
  const faceDist = spec.depth / 2;
  const shopW = shopWindowWidth(spec);
  if (houseWidth !== null) {
    const house = spec.house
      ? buildStreetHouse({ ...spec, width: houseWidth }, spec.house)
      : buildHouse(pickHouse(spec), { ...spec, width: houseWidth }, interiorOf(spec) !== null);
    // A second shop under the same roof is on the right
    house.position.x = (houseWidth - faceW) / 2;
    scene.add(house);
  }
  const faceGroup = buildStorefront(city, spec, materials, { side, main: true });

  // Iconic red Turkish Pharmacy "E" sign
  if (spec.isPharmacy) {
    const eCanvas = document.createElement('canvas');
    eCanvas.width = 128;
    eCanvas.height = 128;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#e02424';
    eCtx.fillRect(0, 0, 128, 128);
    eCtx.strokeStyle = '#ffffff';
    eCtx.lineWidth = 10;
    eCtx.strokeRect(6, 6, 116, 116);
    eCtx.fillStyle = '#ffffff';
    eCtx.font = 'bold 90px Arial, sans-serif';
    eCtx.textAlign = 'center';
    eCtx.textBaseline = 'middle';
    eCtx.fillText('E', 64, 69);
    const eTex = new THREE.CanvasTexture(eCanvas);
    eTex.colorSpace = THREE.SRGBColorSpace;
    const eBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.24),
      new THREE.MeshStandardMaterial({
        map: eTex,
        emissive: 0xcc1818,
        emissiveMap: eTex,
        emissiveIntensity: 0.5,
      })
    );
    eBox.position.set(shopW * 0.4, 3.2, faceDist + 0.85);
    faceGroup.add(eBox);
  }

  // Door to the flats beside the shop window
  if (houseWidth !== null) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.5, 0.12), materials.darkMetal);
    door.position.set(-faceW / 2 + 0.7, 1.25, faceDist + 0.06);
    faceGroup.add(door);
  }

  if (spec.bank) addBankFront(city, spec, faceDist);

  colliders.push({
    minX: -spec.width / 2,
    maxX: spec.width / 2,
    minZ: -spec.depth / 2,
    maxZ: spec.depth / 2,
    label: spec.shopName,
  });
  buildings.push({
    x: 0,
    z: 0,
    width: spec.width,
    depth: spec.depth,
    color: spec.color,
    label: spec.shopName,
  });
}

/** The branded shops of buildings.json, along GMK Bulvarı and in streets of their own. */
export function buildShops(city: CityContext, ground: GroundPainter, materials: CityMaterials): void {
  for (const shop of CITY_SHOPS) {
    const { spec, width, depth, ...at } = shop;
    const side = cornerSide(shop);
    placeTurned(city, at, (local) => buildShop(local, { ...spec, width, depth }, materials, side, houseOf(shop)?.width ?? null));
    if (spec.pub) {
      // The barrels stand right up to the wall, so there is no strip of grass
      const strip = toWorld(at, 0, depth / 2 + 0.5);
      ground.add('verge', materials.sidewalk, slab(strip.x, strip.z, width, 1.2, at.rotY));
    }
    const other = cornerFront(shop);
    if (!other || !side) continue;
    placeTurned(city, other, (local) => {
      buildStorefront(local, { ...spec, width: other.width, depth: other.depth }, materials, { side: side === 1 ? -1 : 1, main: false });
    });
    // Paving from the wall to the pavement of the other street
    const strip = toWorld(other, 0, other.depth / 2 + 1.75);
    ground.add('verge', materials.sidewalk, slab(strip.x, strip.z, other.width, 3.5, other.rotY));
  }
}
