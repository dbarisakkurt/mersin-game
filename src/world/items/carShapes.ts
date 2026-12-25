/**
 * Measurements of the cars that fill Turkish streets, taken from photos. The
 * names are generic and no badges are drawn, but the shapes follow:
 * `sedan` and `taxi` the Fiat Egea, `hatchback` the Renault Clio, `suv` the
 * Dacia Duster, `van` the Fiat Doblò, `crossover` the Togg T10X and `classic`
 * the Tofaş Şahin. No Three.js here.
 *
 * All in metres: x to the left-hand side, y up, z forwards, wheels on y = 0.
 */
export const STREET_CAR_BODIES = ['hatchback', 'sedan', 'suv', 'van', 'taxi', 'classic', 'crossover'] as const;
export type StreetCarBody = (typeof STREET_CAR_BODIES)[number];

export type Profile = ReadonlyArray<readonly [z: number, y: number]>;
export type CarFinish = 'paint' | 'head' | 'tail' | 'amber' | 'glass' | 'chrome' | 'black' | 'grey' | 'line';

/**
 * Four corners on the nose or tail as [x, y], or on a side as [z, y], in order
 * around the outline. They are laid over the bodywork.
 */
export interface Patch {
  look: CarFinish;
  corners: ReadonlyArray<readonly [number, number]>;
  /** Millimetres above the bodywork, for patches on top of each other. */
  lift?: number;
  /** Only once, across the middle, instead of on the left and on the right. */
  single?: boolean;
}

/** Round lamp on the nose. */
export interface RoundLamp {
  x: number;
  y: number;
  radius: number;
}

export interface CarShape {
  halfWidth: number;
  wheel: number;
  /** Middle of the wheels, front and back. */
  axles: readonly [front: number, back: number];
  sill: number;
  /** Outline of the lower body, from the front bumper over the bonnet to the rear bumper. */
  lower: Profile;
  /** Glasshouse: foot of the windscreen, the roof, foot of the rear window. */
  cabin: Profile;
  /** How far the glasshouse leans in at the roof, on each side. */
  lean: number;
  /** How much narrower the car is at its ends, and how far the corners are pulled back. */
  taper: number;
  bow: number;
  /** Side windows as [from, to] along z; anything left out is a pillar or a closed panel. */
  panes: ReadonlyArray<readonly [number, number]>;
  /** Gaps of the doors. */
  doors: readonly number[];
  nose: readonly Patch[];
  tail: readonly Patch[];
  sides: readonly Patch[];
  roundLamps?: readonly RoundLamp[];
  /** Middle of the number plates above the ground. */
  plates: readonly [front: number, back: number];
  rims: 'alloy' | 'steel';
  /** Unpainted plastic around the wheels. */
  cladding?: boolean;
  /** Straight bumpers that stand out from the body, at this height. */
  bumpers?: number;
  roofRails?: boolean;
  /** Fin aerial at the back of the roof, or a rod at the front. */
  aerial: 'fin' | 'rod';
  taxiSign?: boolean;
}

const quad = (x0: number, y0: number, x1: number, y1: number): Patch['corners'] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

const SEDAN: CarShape = {
  halfWidth: 0.89, wheel: 0.325, axles: [1.36, -1.28], sill: 0.23, taper: 0.13, bow: 0.17,
  lower: [[2.19, 0.33], [2.24, 0.48], [2.23, 0.62], [2.15, 0.73], [1.92, 0.82], [1.5, 0.9], [1.0, 0.95], [-1.5, 1.0], [-1.98, 1.02], [-2.13, 1.0], [-2.2, 0.88], [-2.23, 0.56], [-2.17, 0.32]],
  cabin: [[1.1, 0.93], [0.42, 1.34], [0.12, 1.43], [-0.3, 1.46], [-0.75, 1.43], [-1.12, 1.34], [-1.82, 1.0]],
  lean: 0.2, panes: [[0.94, 0.05], [-0.03, -0.92], [-0.98, -1.42]], doors: [0.86, 0.01, -0.98],
  nose: [
    { look: 'black', corners: quad(-0.42, 0.6, 0.42, 0.71), single: true },
    { look: 'chrome', corners: quad(-0.42, 0.712, 0.42, 0.727), single: true, lift: 4 },
    { look: 'chrome', corners: quad(-0.4, 0.65, 0.4, 0.658), single: true, lift: 4 },
    { look: 'black', corners: [[0.44, 0.655], [0.88, 0.69], [0.88, 0.8], [0.45, 0.745]] },
    { look: 'head', corners: [[0.47, 0.672], [0.86, 0.705], [0.86, 0.775], [0.48, 0.728]], lift: 5 },
    { look: 'black', corners: quad(-0.56, 0.3, 0.56, 0.41), single: true },
    { look: 'black', corners: [[0.62, 0.35], [0.84, 0.38], [0.84, 0.49], [0.64, 0.46]] },
    { look: 'head', corners: quad(0.69, 0.395, 0.77, 0.45), lift: 5 },
  ],
  tail: [
    { look: 'tail', corners: [[0.42, 0.83], [0.88, 0.8], [0.88, 0.95], [0.44, 0.94]] },
    { look: 'chrome', corners: quad(-0.4, 0.895, 0.4, 0.912), single: true },
    { look: 'black', corners: quad(-0.62, 0.32, 0.62, 0.43), single: true },
    { look: 'tail', corners: quad(0.62, 0.47, 0.8, 0.5) },
  ],
  sides: [
    { look: 'head', corners: [[2.16, 0.72], [1.86, 0.765], [1.83, 0.795], [2.05, 0.775]] },
    { look: 'tail', corners: [[-1.84, 0.93], [-2.21, 0.8], [-2.17, 0.95], [-1.95, 0.955]] },
  ],
  plates: [0.52, 0.72], rims: 'alloy', aerial: 'fin',
};

export const CAR_SHAPES: Record<StreetCarBody, CarShape> = {
  sedan: SEDAN,
  taxi: { ...SEDAN, taxiSign: true },
  hatchback: {
    halfWidth: 0.88, wheel: 0.33, axles: [1.24, -1.28], sill: 0.23, taper: 0.14, bow: 0.18,
    lower: [[1.96, 0.33], [2.01, 0.48], [2.0, 0.64], [1.92, 0.76], [1.7, 0.86], [1.35, 0.93], [0.98, 0.97], [-1.4, 1.03], [-1.82, 1.04], [-1.94, 0.98], [-2.0, 0.78], [-2.02, 0.52], [-1.95, 0.32]],
    cabin: [[1.1, 0.95], [0.44, 1.37], [0.14, 1.45], [-0.3, 1.47], [-0.95, 1.43], [-1.45, 1.35], [-1.86, 1.02]],
    lean: 0.2, panes: [[0.94, 0.04], [-0.04, -0.84], [-0.9, -1.24]], doors: [0.86, 0.0, -0.9],
    nose: [
      { look: 'black', corners: [[-0.36, 0.6], [0.36, 0.6], [0.44, 0.75], [-0.44, 0.75]], single: true },
      { look: 'chrome', corners: quad(-0.07, 0.63, 0.07, 0.76), single: true, lift: 5 },
      { look: 'black', corners: [[0.45, 0.68], [0.87, 0.74], [0.87, 0.85], [0.47, 0.775]] },
      { look: 'head', corners: [[0.48, 0.695], [0.85, 0.755], [0.85, 0.82], [0.49, 0.755]], lift: 5 },
      { look: 'head', corners: [[0.7, 0.58], [0.76, 0.59], [0.76, 0.735], [0.7, 0.72]], lift: 5 },
      { look: 'black', corners: quad(-0.6, 0.3, 0.6, 0.42), single: true },
      { look: 'black', corners: [[0.7, 0.36], [0.86, 0.4], [0.86, 0.54], [0.78, 0.52]] },
    ],
    tail: [
      { look: 'tail', corners: [[0.4, 0.84], [0.88, 0.82], [0.88, 0.98], [0.5, 0.95]] },
      { look: 'black', corners: quad(-0.68, 0.32, 0.68, 0.46), single: true },
      { look: 'tail', corners: quad(0.6, 0.5, 0.78, 0.53) },
    ],
    sides: [
      { look: 'head', corners: [[1.92, 0.76], [1.62, 0.81], [1.58, 0.845], [1.8, 0.82]] },
      { look: 'tail', corners: [[-1.68, 0.96], [-1.99, 0.82], [-1.95, 0.98], [-1.8, 0.985]] },
      { look: 'black', corners: quad(-0.86, 0.29, 0.84, 0.34) },
    ],
    plates: [0.5, 0.68], rims: 'alloy', aerial: 'fin',
  },
  suv: {
    halfWidth: 0.91, wheel: 0.37, axles: [1.34, -1.33], sill: 0.32, taper: 0.1, bow: 0.13,
    lower: [[2.1, 0.42], [2.16, 0.58], [2.16, 0.78], [2.1, 0.95], [1.92, 1.04], [1.4, 1.1], [1.0, 1.13], [-1.7, 1.18], [-2.04, 1.17], [-2.12, 1.08], [-2.16, 0.78], [-2.17, 0.58], [-2.08, 0.42]],
    cabin: [[1.12, 1.11], [0.52, 1.55], [0.24, 1.64], [-0.4, 1.67], [-1.2, 1.65], [-1.7, 1.58], [-2.04, 1.16]],
    lean: 0.17, panes: [[0.96, 0.05], [-0.03, -0.92], [-1.0, -1.62]], doors: [0.88, 0.01, -0.98],
    nose: [
      { look: 'black', corners: quad(-0.48, 0.78, 0.48, 0.93), single: true },
      { look: 'chrome', corners: quad(-0.46, 0.89, 0.46, 0.905), single: true, lift: 5 },
      { look: 'grey', corners: quad(-0.46, 0.83, 0.46, 0.845), single: true, lift: 5 },
      { look: 'black', corners: [[0.49, 0.78], [0.9, 0.79], [0.9, 0.95], [0.49, 0.94]] },
      { look: 'head', corners: [[0.52, 0.8], [0.88, 0.81], [0.88, 0.92], [0.52, 0.915]], lift: 5 },
      { look: 'black', corners: quad(-0.9, 0.42, 0.9, 0.62), single: true },
      { look: 'grey', corners: quad(-0.42, 0.43, 0.42, 0.51), single: true, lift: 5 },
      { look: 'head', corners: quad(0.68, 0.52, 0.77, 0.58), lift: 5 },
    ],
    tail: [
      { look: 'tail', corners: quad(0.66, 0.86, 0.9, 1.08) },
      { look: 'black', corners: quad(-0.9, 0.42, 0.9, 0.64), single: true },
      { look: 'grey', corners: quad(-0.4, 0.43, 0.4, 0.5), single: true, lift: 5 },
      { look: 'black', corners: quad(-0.34, 0.92, 0.34, 0.95), single: true },
    ],
    sides: [
      { look: 'head', corners: quad(2.1, 0.81, 1.88, 0.92) },
      { look: 'tail', corners: quad(-1.98, 0.86, -2.14, 1.08) },
      { look: 'black', corners: quad(-0.92, 0.33, 0.93, 0.47) },
    ],
    plates: [0.68, 0.78], rims: 'alloy', cladding: true, roofRails: true, aerial: 'rod',
  },
  crossover: {
    halfWidth: 0.94, wheel: 0.38, axles: [1.42, -1.44], sill: 0.3, taper: 0.12, bow: 0.16,
    lower: [[2.24, 0.4], [2.3, 0.56], [2.3, 0.76], [2.23, 0.92], [2.04, 1.0], [1.5, 1.07], [1.0, 1.11], [-1.7, 1.15], [-2.08, 1.16], [-2.2, 1.06], [-2.27, 0.8], [-2.28, 0.58], [-2.18, 0.4]],
    cabin: [[1.16, 1.09], [0.4, 1.53], [0.06, 1.62], [-0.5, 1.65], [-1.2, 1.61], [-1.75, 1.52], [-2.12, 1.14]],
    lean: 0.2, panes: [[0.98, 0.02], [-0.06, -1.0], [-1.08, -1.64]], doors: [0.92, -0.02, -1.06],
    nose: [
      { look: 'black', corners: [[-0.6, 0.62], [0.6, 0.62], [0.66, 0.85], [-0.66, 0.85]], single: true },
      ...Array.from({ length: 6 }, (_, i): Patch => ({ look: 'chrome', corners: quad(0.045 + i * 0.1, 0.63, 0.065 + i * 0.1, 0.84), lift: 5 })),
      { look: 'black', corners: [[0.67, 0.74], [0.93, 0.76], [0.93, 0.88], [0.67, 0.86]] },
      { look: 'head', corners: [[0.69, 0.755], [0.92, 0.775], [0.92, 0.845], [0.69, 0.83]], lift: 5 },
      { look: 'head', corners: quad(-0.66, 0.872, 0.66, 0.888), single: true, lift: 5 },
      { look: 'black', corners: quad(-0.66, 0.38, 0.66, 0.5), single: true },
      { look: 'black', corners: quad(0.76, 0.46, 0.88, 0.64) },
    ],
    tail: [
      { look: 'tail', corners: quad(-0.9, 0.97, 0.9, 1.02), single: true },
      { look: 'tail', corners: [[0.5, 0.92], [0.93, 0.88], [0.93, 1.03], [0.5, 1.02]] },
      { look: 'black', corners: quad(-0.9, 0.4, 0.9, 0.6), single: true },
      { look: 'grey', corners: quad(-0.45, 0.41, 0.45, 0.48), single: true, lift: 5 },
    ],
    sides: [
      { look: 'head', corners: [[2.2, 0.8], [1.98, 0.86], [1.98, 0.89], [2.16, 0.87]] },
      { look: 'tail', corners: [[-1.94, 0.99], [-2.25, 0.88], [-2.21, 1.03], [-1.98, 1.035]] },
      { look: 'black', corners: quad(-1.0, 0.31, 1.0, 0.41) },
      { look: 'chrome', corners: quad(-1.0, 0.41, 1.0, 0.425) },
    ],
    plates: [0.56, 0.7], rims: 'alloy', cladding: true, aerial: 'fin',
  },
  van: {
    halfWidth: 0.92, wheel: 0.33, axles: [1.42, -1.38], sill: 0.27, taper: 0.09, bow: 0.13,
    lower: [[2.14, 0.36], [2.2, 0.5], [2.19, 0.74], [2.1, 0.88], [1.88, 0.99], [1.5, 1.08], [-2.0, 1.12], [-2.14, 1.1], [-2.19, 1.0], [-2.21, 0.6], [-2.14, 0.36]],
    cabin: [[1.56, 1.05], [0.96, 1.56], [0.7, 1.73], [0.4, 1.81], [-0.6, 1.84], [-1.9, 1.82], [-2.06, 1.76], [-2.17, 1.1]],
    lean: 0.11, panes: [[1.34, 0.44], [0.34, -0.68], [-0.8, -1.86]], doors: [1.2, 0.39, -0.74],
    nose: [
      { look: 'black', corners: [[-0.42, 0.64], [0.42, 0.64], [0.36, 0.76], [-0.36, 0.76]], single: true },
      { look: 'chrome', corners: quad(-0.38, 0.768, 0.38, 0.784), single: true, lift: 4 },
      { look: 'black', corners: [[0.44, 0.725], [0.91, 0.775], [0.91, 0.985], [0.55, 0.885]] },
      { look: 'head', corners: [[0.47, 0.745], [0.89, 0.795], [0.89, 0.965], [0.57, 0.868]], lift: 10 },
      { look: 'black', corners: quad(-0.62, 0.34, 0.62, 0.46), single: true },
      { look: 'head', corners: quad(0.7, 0.44, 0.78, 0.5), lift: 5 },
    ],
    tail: [
      { look: 'tail', corners: quad(0.74, 0.74, 0.9, 1.07) },
      { look: 'black', corners: quad(-0.9, 0.36, 0.9, 0.5), single: true },
      { look: 'line', corners: quad(-0.008, 0.52, 0.008, 1.08), single: true },
    ],
    sides: [
      { look: 'head', corners: [[2.12, 0.8], [1.74, 0.91], [1.68, 0.985], [1.92, 0.945]] },
      { look: 'tail', corners: quad(-2.06, 0.74, -2.19, 1.07) },
      { look: 'black', corners: quad(-1.0, 0.56, 1.02, 0.64) },
      { look: 'line', corners: quad(-0.74, 1.0, -1.98, 1.02) },
    ],
    plates: [0.55, 0.72], rims: 'steel', aerial: 'rod', roofRails: true,
  },
  classic: {
    halfWidth: 0.82, wheel: 0.3, axles: [1.27, -1.22], sill: 0.27, taper: 0.035, bow: 0.03,
    lower: [[2.04, 0.36], [2.07, 0.46], [2.09, 0.8], [2.03, 0.845], [1.5, 0.9], [0.96, 0.93], [-1.3, 0.95], [-2.0, 0.94], [-2.09, 0.9], [-2.1, 0.5], [-2.05, 0.36]],
    cabin: [[1.0, 0.91], [0.5, 1.29], [0.3, 1.36], [-0.3, 1.39], [-0.8, 1.365], [-1.0, 1.31], [-1.42, 0.93]],
    lean: 0.14, panes: [[0.88, 0.05], [-0.02, -0.82], [-0.88, -1.16]], doors: [0.8, 0.01, -0.86],
    nose: [
      { look: 'black', corners: quad(-0.76, 0.58, 0.76, 0.775), single: true },
      { look: 'chrome', corners: quad(-0.76, 0.778, 0.76, 0.795), single: true, lift: 4 },
      ...[0.62, 0.66, 0.7, 0.74].map((y): Patch => ({ look: 'grey', corners: quad(-0.34, y, 0.34, y + 0.012), single: true, lift: 5 })),
      { look: 'amber', corners: quad(0.5, 0.4, 0.74, 0.445), lift: 4 },
    ],
    roundLamps: [{ x: 0.63, y: 0.68, radius: 0.078 }, { x: 0.45, y: 0.68, radius: 0.066 }],
    tail: [
      { look: 'tail', corners: quad(0.42, 0.66, 0.77, 0.8) },
      { look: 'amber', corners: quad(0.66, 0.665, 0.765, 0.795), lift: 5 },
      { look: 'black', corners: quad(-0.4, 0.64, 0.4, 0.82), single: true },
      { look: 'chrome', corners: quad(-0.77, 0.83, 0.77, 0.842), single: true },
    ],
    sides: [
      { look: 'black', corners: quad(-2.02, 0.62, 2.02, 0.655) },
      { look: 'chrome', corners: quad(-1.36, 0.9, 0.94, 0.915) },
      { look: 'amber', corners: quad(1.72, 0.7, 1.82, 0.73), lift: 4 },
    ],
    plates: [0.37, 0.73], rims: 'steel', bumpers: 0.51, aerial: 'rod',
  },
};
