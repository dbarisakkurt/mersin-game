/** Where the stalls of a Pazar Yeri stand under its roof. No Three.js here. */

/** Top of the paving. */
export const MARKET_FLOOR = 0.12;

export interface MarketStall {
  /** Back row (-1) or front row (1), and the place in it. */
  row: -1 | 1;
  i: number;
  /** Middle of the stall, from the middle of the market. Customers stand at +Z, the seller at -Z. */
  x: number;
  z: number;
  /** One of the sellers that `items/streetMarket.ts` builds stands here. */
  hasVendor: boolean;
}

export function marketStalls(width: number, depth: number): MarketStall[] {
  const perRow = Math.floor((width - 6) / 8);
  return ([-1, 1] as const).flatMap((row) =>
    Array.from({ length: perRow }, (_, i): MarketStall => ({
      row, i, x: (i - (perRow - 1) / 2) * 8, z: row * (depth / 4 - 0.4), hasVendor: i % 2 === 0,
    }))
  );
}
