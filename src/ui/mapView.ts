/** Which part of the city the full map shows. No canvas here. */
interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const PADDING = 14;
const MAX_ZOOM = 14;

export class MapView {
  /** 1 shows the whole city. */
  zoom = 1;
  /** World position in the middle of the map. */
  private x = 0;
  private z = 0;

  constructor(private readonly bounds: Bounds, readonly width: number, readonly height: number) {
    this.reset();
  }

  /** Pixels per metre. */
  get scale(): number {
    const { minX, maxX, minZ, maxZ } = this.bounds;
    return Math.min((this.width - PADDING * 2) / (maxX - minX), (this.height - PADDING * 2) / (maxZ - minZ)) * this.zoom;
  }

  /** Changes whenever the map has to be drawn again. */
  get key(): string {
    return `${this.zoom}:${this.x}:${this.z}`;
  }

  readonly toScreen = (wx: number, wz: number): [number, number] => [
    this.width / 2 + (wx - this.x) * this.scale,
    this.height / 2 + (wz - this.z) * this.scale,
  ];

  toWorld(sx: number, sy: number): [number, number] {
    return [this.x + (sx - this.width / 2) / this.scale, this.z + (sy - this.height / 2) / this.scale];
  }

  /** The place under the pointer stays under the pointer. */
  zoomAt(factor: number, sx = this.width / 2, sy = this.height / 2): void {
    const [wx, wz] = this.toWorld(sx, sy);
    this.zoom = Math.min(MAX_ZOOM, Math.max(1, this.zoom * factor));
    this.moveTo(wx - (sx - this.width / 2) / this.scale, wz - (sy - this.height / 2) / this.scale);
  }

  pan(dx: number, dy: number): void {
    this.moveTo(this.x - dx / this.scale, this.z - dy / this.scale);
  }

  /** Close enough to read street names around a spot. */
  focus(x: number, z: number): void {
    this.zoom = Math.max(this.zoom, 6);
    this.moveTo(x, z);
  }

  reset(): void {
    this.zoom = 1;
    this.moveTo(0, 0);
  }

  /** Never shows more than a narrow rim beyond the city. */
  private moveTo(x: number, z: number): void {
    const { minX, maxX, minZ, maxZ } = this.bounds;
    const within = (value: number, min: number, max: number, half: number): number =>
      max - min <= half * 2 ? (min + max) / 2 : Math.min(max - half, Math.max(min + half, value));
    const rim = PADDING / this.scale;
    this.x = within(x, minX - rim, maxX + rim, this.width / 2 / this.scale);
    this.z = within(z, minZ - rim, maxZ + rim, this.height / 2 / this.scale);
  }
}
