/** What the paint shop, the stationer, the nut roaster, the pastry shop, the florist, the ice cream shop, the parcel office and the ticket office put in front of their window. Facing +Z. */
import * as THREE from 'three';
import { partBox, partCylinder, partSphere } from './common';

const materials = new Map<number, THREE.MeshStandardMaterial>();
const plain = (color: number): THREE.MeshStandardMaterial => {
  const material = materials.get(color) ?? new THREE.MeshStandardMaterial({ color });
  materials.set(color, material);
  return material;
};
type Goods = (parent: THREE.Object3D, y: number, z: number, length: number) => void;
/** Middles of equal places along the counter. */
const places = (length: number, size: number): number[] => {
  const count = Math.max(1, Math.floor(length / size));
  return Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * size);
};

const PAINTS = [0xd8322c, 0xf2b52c, 0x2f8f4e, 0x2465b0, 0xf4f1ea, 0xe0662a, 0x7a3f94, 0x2aa7b8];

/** Pyramids of paint buckets with their colour on the lid, rollers, and a ladder leaning on the wall. */
const addPaint: Goods = (parent, y, z, length) => {
  places(length, 0.95).forEach((x, i) => {
    [[-0.22, 0], [0.22, 0], [0, 1]].forEach(([dx, level], k) => {
      const base = y + level * 0.36;
      partCylinder(parent, 0.19, 0.17, 0.34, plain(0xf4f4f0), x + dx, base + 0.17, z, 12);
      partCylinder(parent, 0.193, 0.185, 0.17, plain(PAINTS[(i * 3 + k) % PAINTS.length]), x + dx, base + 0.17, z, 12);
      partCylinder(parent, 0.2, 0.2, 0.03, plain(PAINTS[(i * 3 + k) % PAINTS.length]), x + dx, base + 0.35, z, 12);
    });
  });
  for (const side of [-1, 1]) {
    const x = side * (length / 2 + 0.5);
    for (const dx of [-0.2, 0.2]) partBox(parent, 0.05, 2.1, 0.05, plain(0xc9a24a), x + dx, 1.03, z - 0.2).rotation.x = -0.14;
    for (let i = 0; i < 6; i++) partBox(parent, 0.4, 0.035, 0.05, plain(0xc9a24a), x, 0.3 + i * 0.32, z - 0.09 - i * 0.045, false);
  }
};

const COVERS = [0x2465b0, 0xd8322c, 0xf2b52c, 0x2f8f4e, 0xe05f98, 0x6b4bb0];

/** Notebooks in stacks, pencils in cups, a globe, and school bags at both ends. */
const addStationery: Goods = (parent, y, z, length) => {
  places(length, 0.62).forEach((x, i) => {
    if (i % 4 === 1) {
      partCylinder(parent, 0.1, 0.09, 0.2, plain(0x39434b), x, y + 0.1, z, 10);
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9;
        partCylinder(parent, 0.012, 0.012, 0.3, plain(COVERS[k % COVERS.length]), x + Math.cos(a) * 0.055, y + 0.26, z + Math.sin(a) * 0.055, 5);
      }
    } else if (i % 4 === 3) {
      partCylinder(parent, 0.09, 0.13, 0.05, plain(0x6d4527), x, y + 0.03, z, 12);
      partSphere(parent, 0.19, plain(0x3b8fd0), x, y + 0.27, z, 14, 10);
      partSphere(parent, 0.1, plain(0x4d9a4a), x + 0.07, y + 0.33, z + 0.1, 8, 6);
    } else for (let k = 0; k < 7; k++) partBox(parent, 0.4, 0.045, 0.54, plain(COVERS[(i + k) % COVERS.length]), x + (k % 2) * 0.03, y + 0.025 + k * 0.047, z, false);
  });
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const bag = plain(COVERS[(side + 1 + k) % COVERS.length]);
      partBox(parent, 0.42, 0.52, 0.24, bag, side * (length / 2 + 0.4), 0.27 + k * 0.56, z);
      partBox(parent, 0.32, 0.24, 0.08, plain(0x2b3440), side * (length / 2 + 0.4), 0.19 + k * 0.56, z + 0.15, false);
    }
  }
};

const NUTS = [0xd9b27a, 0xb5713a, 0x9bb35a, 0xe9d9b0, 0x7a4a26, 0xe0a83a, 0x5a2f1d];

/** Open sacks and trays heaped with pistachios, hazelnuts and roasted chickpeas, with a pair of scales. */
const addNuts: Goods = (parent, y, z, length) => {
  places(length, 0.58).forEach((x, i) => {
    partBox(parent, 0.52, 0.12, 0.66, plain(0x8c5f36), x, y + 0.06, z, false);
    for (const dz of [-0.16, 0.16]) partSphere(parent, 0.2, plain(NUTS[(i * 2 + (dz > 0 ? 1 : 0)) % NUTS.length]), x, y + 0.1, z + dz, 10, 6).scale.set(1.15, 0.62, 0.75);
  });
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const x = side * (length / 2 + 0.35 + k * 0.62);
      partCylinder(parent, 0.27, 0.24, 0.55, plain(0xd8c39a), x, 0.28, z, 12);
      partSphere(parent, 0.25, plain(NUTS[(k * 3 + side + 1) % NUTS.length]), x, 0.54, z, 10, 6).scale.y = 0.5;
    }
  }
};

/** Cakes on stands, one of them with three tiers, between trays of baklava and biscuits. */
const addCakes: Goods = (parent, y, z, length) => {
  const icing = [0xf7c6d5, 0xfaf3e6, 0x5a2f1d, 0xcfe6c9];
  places(length, 0.72).forEach((x, i) => {
    if (i % 3 === 2) {
      partBox(parent, 0.62, 0.05, 0.56, plain(0xb9c0c4), x, y + 0.025, z, false);
      for (let k = 0; k < 20; k++) partBox(parent, 0.1, 0.07, 0.1, plain(k % 2 ? 0xd39a3f : 0xb97a2c), x - 0.24 + (k % 5) * 0.12, y + 0.085, z - 0.2 + Math.floor(k / 5) * 0.13, false);
      return;
    }
    const cream = plain(icing[i % icing.length]);
    partCylinder(parent, 0.05, 0.12, 0.16, plain(0xf4f4f0), x, y + 0.08, z, 10);
    partCylinder(parent, 0.3, 0.3, 0.02, plain(0xf4f4f0), x, y + 0.17, z, 16);
    const tiers = i % 3 === 0 && i > 0 ? 3 : 1;
    for (let k = 0; k < tiers; k++) partCylinder(parent, 0.25 - k * 0.075, 0.25 - k * 0.075, 0.17, cream, x, y + 0.265 + k * 0.17, z, 16);
    const top = y + 0.18 + tiers * 0.17;
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const r = tiers > 1 ? 0.06 : 0.19;
      partSphere(parent, 0.032, plain(0xc81f36), x + Math.cos(a) * r, top + 0.02, z + Math.sin(a) * r, 6, 5);
    }
  });
};

const PETALS = [0xe0304a, 0xf6c0d3, 0xf8d23c, 0xffffff, 0xf08030, 0x9450b8];

/** Bunches of cut flowers in buckets on two steps, and potted plants on the ground. */
const addFlowers: Goods = (parent, y, z, length) => {
  const bunch = (x: number, base: number, dz: number, color: number, tall: number): void => {
    partCylinder(parent, 0.17, 0.13, 0.32, plain(0x7f9aa0), x, base + 0.16, z + dz, 10);
    partSphere(parent, 0.2, plain(0x3f7d3a), x, base + tall - 0.1, z + dz, 8, 6);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      const r = 0.05 + (k / 9) * 0.17;
      partSphere(parent, 0.065, plain(color), x + Math.cos(a) * r, base + tall + 0.08 - r * 0.4, z + dz + Math.sin(a) * r, 6, 5);
    }
  };
  places(length, 0.5).forEach((x, i) => {
    bunch(x, y, -0.05, PETALS[i % PETALS.length], 0.56);
    bunch(x + 0.12, 0, 0.62, PETALS[(i + 3) % PETALS.length], 0.5);
  });
  for (const side of [-1, 1]) {
    const x = side * (length / 2 + 0.55);
    partCylinder(parent, 0.26, 0.19, 0.42, plain(0xb5613a), x, 0.21, z, 12);
    partCylinder(parent, 0.04, 0.05, 0.8, plain(0x6d4527), x, 0.7, z, 6);
    for (const [dx, dy] of [[0, 1.35], [-0.2, 1.15], [0.2, 1.15]]) partSphere(parent, 0.27, plain(0x3f7d3a), x + dx, dy, z, 8, 6);
  }
};

const FLAVOURS = [0xfff4d8, 0x6b3a20, 0xf08fa8, 0xa9cf8a, 0xf7a637, 0xd0304a, 0xc9a5dc, 0xf4e08a];

/** Glass-fronted tubs of ice cream below a row of cones, and a cone as tall as a child at each end. */
const addIceCream: Goods = (parent, y, z, length) => {
  partBox(parent, length, 0.24, 0.7, plain(0xf47b20), 0, y + 0.02, z, false);
  places(length, 0.44).forEach((x, i) => {
    partBox(parent, 0.38, 0.05, 0.56, plain(0xd7dde0), x, y + 0.16, z, false);
    for (const dz of [-0.13, 0.13]) partSphere(parent, 0.18, plain(FLAVOURS[(i * 3 + (dz > 0 ? 1 : 0)) % FLAVOURS.length]), x, y + 0.19, z + dz, 10, 6).scale.set(1, 0.7, 0.8);
  });
  for (const side of [-1, 1]) {
    const x = side * (length / 2 + 0.5);
    partCylinder(parent, 0.27, 0.05, 0.95, plain(0xd9a050), x, 0.55, z, 12);
    [[0, 1.12, 0xfff4d8], [-0.13, 1.32, 0xf08fa8], [0.13, 1.34, 0x6b3a20], [0, 1.52, 0xa9cf8a]].forEach(([dx, dy, color]) => partSphere(parent, 0.24, plain(color), x + dx, dy, z, 12, 8));
  }
};

/** Parcels in all sizes on the counter and on a hand truck. */
const addParcels: Goods = (parent, y, z, length) => {
  const card = [0xc59a63, 0xb98a55, 0xd2ab78];
  const parcel = (x: number, base: number, w: number, h: number, i: number): void => {
    partBox(parent, w, h, 0.46, plain(card[i % card.length]), x, base + h / 2, z);
    partBox(parent, 0.07, h + 0.01, 0.47, plain(0xe8dcc0), x, base + h / 2, z, false);
    partBox(parent, 0.14, 0.1, 0.01, plain(0xffffff), x + w * 0.28, base + h * 0.6, z + 0.235, false);
  };
  places(length, 0.85).forEach((x, i) => {
    parcel(x, y, 0.7, 0.34, i);
    if (i % 2 === 0) parcel(x - 0.08, y + 0.34, 0.46, 0.26, i + 1);
  });
  for (const side of [-1, 1]) {
    const x = side * (length / 2 + 0.6);
    for (let k = 0; k < 3; k++) parcel(x, 0.12 + k * 0.42, 0.62 - k * 0.09, 0.4, k);
    partBox(parent, 0.7, 0.05, 0.5, plain(0xd23a2a), x, 0.09, z, false);
    for (const dx of [-0.24, 0.24]) partBox(parent, 0.04, 1.5, 0.04, plain(0xd23a2a), x + dx, 0.8, z - 0.27, false);
  }
};

/** Board with the departures, leaflets, and the suitcases of those who are about to leave. */
const addTickets: Goods = (parent, y, z, length) => {
  partBox(parent, length * 0.6, 0.9, 0.08, plain(0x16264f), 0, y + 0.62, z);
  for (let row = 0; row < 4; row++) {
    for (const [dx, w] of [[-0.3, 0.26], [0, 0.16], [0.28, 0.2]]) partBox(parent, length * 0.6 * w, 0.09, 0.02, plain(row === 0 ? 0xffffff : 0xf2c14e), dx * length * 0.6, y + 0.93 - row * 0.2, z + 0.05, false);
  }
  for (const side of [-1, 1]) {
    partBox(parent, 0.5, 0.02, 0.3, plain(0xd8272d), side * length * 0.4, y + 0.02, z, false);
    [[0.45, 0.72, 0xc4392f], [1.0, 0.58, 0x2b5fa8]].forEach(([dx, h, color]) => {
      const x = side * (length / 2 + dx - 0.05);
      partBox(parent, 0.46, h, 0.26, plain(color), x, 0.07 + h / 2, z);
      for (const g of [-0.12, 0.12]) partBox(parent, 0.03, h * 0.86, 0.02, plain(0x20262c), x + g, 0.07 + h / 2, z + 0.135, false);
      partBox(parent, 0.24, 0.03, 0.03, plain(0x9aa1a5), x, 0.35 + h, z - 0.08, false);
      for (const g of [-0.11, 0.11]) partBox(parent, 0.025, 0.28, 0.025, plain(0x9aa1a5), x + g, 0.21 + h, z - 0.08, false);
    });
  }
};

export const CRAFT_GOODS = {
  paint: addPaint, stationery: addStationery, nuts: addNuts, cakes: addCakes, flowers: addFlowers, iceCream: addIceCream, parcels: addParcels, tickets: addTickets,
} as const;
export type CraftDisplay = keyof typeof CRAFT_GOODS;
export const isCraft = (kind: string): kind is CraftDisplay => kind in CRAFT_GOODS;
