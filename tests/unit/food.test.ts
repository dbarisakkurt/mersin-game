/** Buying döner, tantuni and şalgam. */
import { describe, expect, it } from 'vitest';
import { buildings, food, phrases, props, villages } from '../../src/data/city';
import { buyFood, foodOffer } from '../../src/systems/foodSale';
import { Wallet } from '../../src/systems/wallet';
import { CITY_SHOPS } from '../../src/world/cityBlocks';
import { FOOD_PLACES, foodPlaceAt } from '../../src/world/foodPlaces';
import { resolvePlacement } from '../../src/world/layout';
import { toWorld } from '../../src/world/plots';

const IDS = ['doner', 'tantuni', 'salgam'];

describe('food', () => {
  it('has a price for each item, and only sells what has one', () => {
    expect(food.items.map(({ id }) => id)).toEqual(IDS);
    for (const { price } of food.items) expect(Number.isInteger(price) && price > 0).toBe(true);
    for (const { sells } of FOOD_PLACES) {
      expect(sells.length).toBeGreaterThan(0);
      expect(new Set(sells).size).toBe(sells.length);
      for (const id of sells) expect(IDS).toContain(id);
    }
    expect(phrases.sold.length).toBeGreaterThan(1);
  });

  it('is sold by shops whose sign says so, stands, kiosks and beach bars', () => {
    const names = buildings.apartmentShops.map(({ name }) => name);
    for (const name of Object.keys(food.apartmentShops)) expect(names).toContain(name);
    for (const { shopName, shopSub, sells } of buildings.shops) {
      const sign = `${shopName} ${shopSub}`;
      if (/TANTUNİ/.test(sign)) expect(sells, shopName).toContain('tantuni');
      if (/DÖNER/.test(sign)) expect(sells, shopName).toContain('doner');
      if (/ŞALGAM/.test(sign)) expect(sells, shopName).toContain('salgam');
    }
    for (const { name, sub, sells } of villages.beach.bars) expect(sells?.length ?? 0, name).toBe(/TANTUNİ|ŞALGAM/.test(sub ?? '') ? 1 : 0);
    for (const id of IDS) expect(FOOD_PLACES.filter(({ sells }) => sells.some((sold) => sold === id)).length, id).toBeGreaterThan(5);
  });

  it('can be bought in front of a shop or stand, but not behind the house or far away', () => {
    const shop = CITY_SHOPS.find(({ spec }) => spec.shopName === 'SUPHİ DÖNER')!;
    const door = toWorld(shop, 0, shop.depth / 2 + 2);
    expect(foodPlaceAt(door.x, door.z)?.sells).toEqual(['doner']);
    const yard = toWorld(shop, 0, -shop.depth / 2 - 2);
    expect(foodPlaceAt(yard.x, yard.z)).toBeNull();
    const stand = resolvePlacement(props.foodStands.find(({ type }) => type === 'tantuni')!);
    const counter = toWorld(stand, 0, 1.5);
    expect(foodPlaceAt(counter.x, counter.z)?.sells).toContain('tantuni');
    expect(foodPlaceAt(0, 900)).toBeNull();
  });

  it('is paid for, if there is money enough', () => {
    const place = FOOD_PLACES.find(({ sells }) => sells.join() === 'tantuni,salgam')!;
    expect(foodOffer(place)).toBe('Press 1 for tantuni (₺150), 2 for şalgam (₺40)');
    const wallet = new Wallet(160);
    expect(buyFood(place, 0, wallet)).toEqual({ bought: true, message: 'You bought tantuni for ₺150. Enjoy!' });
    expect(wallet.balance).toBe(10);
    expect(buyFood(place, 1, wallet)).toEqual({ bought: false, message: 'Şalgam costs ₺40, and you have ₺10' });
    expect(wallet.balance).toBe(10);
  });
});
