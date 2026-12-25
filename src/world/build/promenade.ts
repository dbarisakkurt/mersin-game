/** Where the benches of the seafront stand, for whoever builds them or sits on them. */
import { CORNICHE_STRIPS, type Position } from '../layout';
import { COAST } from '../roadNetwork';
import { cornicheIsClear } from './coast';

export interface PromenadeStation {
  index: number;
  s: number;
}

/** Every 16 m along the free parts of the promenade; lamps, benches and bins take turns on them. */
export const PROMENADE_STATIONS: readonly PromenadeStation[] = Array.from({ length: Math.ceil((COAST.length - 10) / 16) }, (_, index) => ({
  index, s: 10 + index * 16,
})).filter(({ s }) => cornicheIsClear(s, 4));

/** Spot on the promenade facing the sea. */
export function promenadeSpot(s: number, inland: number): Position {
  const { x, z, dx, dz } = COAST.beside(s, -inland);
  return { x, z, rotY: Math.atan2(-dz, dx) };
}

export const PROMENADE_BENCHES: readonly Position[] = PROMENADE_STATIONS.filter(({ index }) => index % 3 === 1).map(({ s }) =>
  promenadeSpot(s, CORNICHE_STRIPS.promenade.offset + 2.4)
);
