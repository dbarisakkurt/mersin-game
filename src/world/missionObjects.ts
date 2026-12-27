/** Boxes to run into, and the rings on the road where the races and deliveries begin and end. */
import * as THREE from 'three';
import type { MissionsData } from '../data/city/types';
import { RING_RADIUS, type Missions } from '../systems/missions';
import { inScreenColors } from '../systems/toneCurve';

const BOX_SIZE = 1.5;
const COLORS = { start: 0xff7a1a, delivery: 0xe05ad0, finish: 0x3ddc6b } as const;
/** The light above a ring, as high as a house of two floors. */
const COLUMN_HEIGHT = 6;
/** Boxes further than this are not drawn. */
const NEAR = 260;

function createBoxTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [128, 128];
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create canvas texture.');
  context.fillStyle = '#c98a3c';
  context.fillRect(0, 0, 128, 128);
  context.fillStyle = 'rgba(80, 45, 10, 0.35)';
  for (const y of [31, 63, 95]) context.fillRect(0, y, 128, 3);
  context.strokeStyle = '#7d4f1c';
  context.lineWidth = 14;
  context.strokeRect(7, 7, 114, 114);
  context.fillStyle = '#fff4cf';
  context.font = 'bold 74px Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('?', 64, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class MissionObjects {
  private readonly boxes: THREE.Mesh[];
  private readonly root = new THREE.Group();
  private readonly starts = new Map<string, THREE.Object3D>();
  private readonly finish: THREE.Object3D;

  constructor(scene: THREE.Scene, data: MissionsData) {
    const glow = (color: number, opacity: number): THREE.MeshBasicMaterial =>
      inScreenColors(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false }));

    const crate = new THREE.BoxGeometry(BOX_SIZE, BOX_SIZE, BOX_SIZE);
    const wood = new THREE.MeshStandardMaterial({ map: createBoxTexture(), roughness: 0.8, emissive: 0x3a2506 });
    this.boxes = data.boxes.map(({ x, z }) => {
      const box = new THREE.Mesh(crate, wood);
      box.name = 'mission-box';
      box.position.set(x, 0, z);
      box.castShadow = true;
      return box;
    });

    const band = new THREE.CylinderGeometry(RING_RADIUS, RING_RADIUS, 1.4, 40, 1, true).translate(0, 0.75, 0);
    const disc = new THREE.RingGeometry(RING_RADIUS - 0.7, RING_RADIUS, 40).rotateX(-Math.PI / 2).translate(0, 0.12, 0);
    const column = new THREE.CylinderGeometry(1.4, 1.4, COLUMN_HEIGHT, 16, 1, true).translate(0, COLUMN_HEIGHT / 2, 0);
    const ring = (kind: keyof typeof COLORS, { x, z }: { x: number; z: number }): THREE.Group => {
      const group = new THREE.Group();
      group.name = `race-${kind}`;
      group.position.set(x, 0, z);
      group.add(new THREE.Mesh(band, glow(COLORS[kind], 0.35)), new THREE.Mesh(disc, glow(COLORS[kind], 0.9)), new THREE.Mesh(column, glow(COLORS[kind], 0.25)));
      return group;
    };
    this.root.name = 'missions';
    for (const { id, from, cargo } of [...data.races, ...data.deliveries]) {
      const start = ring(cargo ? 'delivery' : 'start', from);
      this.starts.set(id, start);
      this.root.add(start);
    }
    this.finish = ring('finish', { x: 0, z: 0 });
    this.finish.visible = false;
    this.root.add(this.finish, ...this.boxes);
    scene.add(this.root);
  }

  public update(elapsed: number, missions: Missions, viewer: THREE.Vector3): void {
    this.boxes.forEach((box, i) => {
      box.visible = !missions.isBoxFound(i) && Math.hypot(box.position.x - viewer.x, box.position.z - viewer.z) < NEAR;
      if (!box.visible) return;
      box.position.y = BOX_SIZE / 2 + 0.35 + Math.sin(elapsed * 2.2 + i) * 0.15;
      box.rotation.y = elapsed * 0.9 + i;
    });
    const { running } = missions;
    for (const { id, done } of missions.status) {
      const start = this.starts.get(id);
      if (start) start.visible = !done && !running;
    }
    this.finish.visible = running !== null;
    if (running) this.finish.position.set(running.data.to.x, 0, running.data.to.z);
  }

  /** For screenshots of the city. */
  public hide(): void {
    this.root.visible = false;
  }
}
