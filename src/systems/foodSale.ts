/** Buying something to eat or drink on foot. No Three.js here. */
import { food } from '../data/city';
import type { FoodId } from '../data/city/types';
import type { FoodPlace } from '../world/foodPlaces';
import { capitalize, text } from './language';
import { formatMoney, type Wallet } from './wallet';

export const foodPrice = (id: FoodId): number => food.items.find((item) => item.id === id)!.price;

/** What can be bought here, and with which number key. */
export const foodOffer = ({ sells }: FoodPlace): string =>
  text('foodOffer', {
    offers: sells.map((id, i) => text('foodItem', { key: i + 1, item: text(`food.${id}`), price: formatMoney(foodPrice(id)) })).join(', '),
  });

/** Pays for number `choice` of what is sold here, counted from 0, if there is money enough. */
export function buyFood({ sells }: FoodPlace, choice: number, wallet: Wallet): { bought: boolean; message: string } {
  const id = sells[choice];
  const price = foodPrice(id);
  const item = text(`food.${id}`);
  if (!wallet.spend(price)) {
    return { bought: false, message: text('foodTooExpensive', { item: capitalize(item), price: formatMoney(price), money: formatMoney(wallet.balance) }) };
  }
  return { bought: true, message: text('foodBought', { item, price: formatMoney(price) }) };
}
