/** What car paint, glass and metal mirror: the sky of the game above a simple street. */
import * as THREE from 'three';
import type { Backdrop } from '../world/backdrop';
import type { TimeOfDay } from '../world/night';

const HOUSES = 22;
const LOOKS: Record<TimeOfDay, { ground: number; walls: readonly number[]; strength: number }> = {
  day: { ground: 0x6f6a61, walls: [0xb9a88c, 0x8f8778, 0xc7b79c, 0x7b7a78], strength: 0.36 },
  night: { ground: 0x07080b, walls: [0x14161d, 0x3a2a17, 0x0d1018, 0x1b1a1c], strength: 0.9 },
};

/** Houses all around, seen from the middle of the road, so that something moves over the paint when a car turns. */
function buildStreet({ ground, walls }: (typeof LOOKS)[TimeOfDay]): THREE.Group {
  const street = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(900, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ground, fog: false }));
  floor.position.y = -1.2;
  street.add(floor);
  for (let i = 0; i < HOUSES; i++) {
    const angle = (i / HOUSES) * Math.PI * 2;
    const height = 9 + ((i * 7) % 5) * 4;
    const house = new THREE.Mesh(new THREE.BoxGeometry(11, height, 8), new THREE.MeshBasicMaterial({ color: walls[i % walls.length], fog: false }));
    house.position.set(Math.sin(angle) * 62, height / 2 - 1.2, Math.cos(angle) * 62);
    house.rotation.y = angle;
    street.add(house);
  }
  return street;
}

export class Reflections {
  private readonly made = new Map<TimeOfDay, THREE.WebGLRenderTarget>();

  constructor(private readonly scene: THREE.Scene, private readonly renderer: THREE.WebGLRenderer, private readonly backdrop: Backdrop) {
    // The pictures only exist on the graphics card
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      const time = [...this.made].find(([, { texture }]) => texture === scene.environment)?.[0];
      this.made.clear();
      if (time) this.show(time);
    });
  }

  /** The backdrop has to show this time of day already. */
  public show(time: TimeOfDay): void {
    let target = this.made.get(time);
    if (!target) {
      target = this.photograph(time);
      this.made.set(time, target);
    }
    this.scene.environment = target.texture;
    this.scene.environmentIntensity = LOOKS[time].strength;
  }

  private photograph(time: TimeOfDay): THREE.WebGLRenderTarget {
    const { group } = this.backdrop;
    const { parent } = group;
    const at = group.position.clone();
    const studio = new THREE.Scene();
    const street = buildStreet(LOOKS[time]);
    group.position.set(0, 0, 0);
    studio.add(group, street);
    const generator = new THREE.PMREMGenerator(this.renderer);
    const target = generator.fromScene(studio, 0, 0.5, 2000);
    generator.dispose();
    parent?.add(group);
    group.position.copy(at);
    street.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      const { geometry, material } = part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      geometry.dispose();
      material.dispose();
    });
    return target;
  }
}
