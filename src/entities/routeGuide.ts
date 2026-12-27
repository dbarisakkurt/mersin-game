/** Arrows on the road along the route, and a beam of light over its end. */
import * as THREE from 'three';
import { heightAt, laneAt, type Guidance, type Route } from '../systems/navigation';
import { inScreenColors } from '../systems/toneCurve';

const SPACING = 7;
const ARROWS = 20;
const HEIGHT = 0.14;
const COLOR = 0x35c8ff;

function arrowGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.3);
  shape.lineTo(1.2, -0.1);
  shape.lineTo(1.2, -1);
  shape.lineTo(0, 0.4);
  shape.lineTo(-1.2, -1);
  shape.lineTo(-1.2, -0.1);
  // Flat on the ground, pointing to +Z; long, because it is seen at a low angle
  return new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2).scale(1, 1, 1.7);
}

export class RouteGuide {
  private readonly arrows: THREE.InstancedMesh;
  private readonly beam: THREE.Mesh;
  private readonly placer = new THREE.Object3D();
  private route: Route | null = null;
  private first = -1;

  constructor(scene: THREE.Scene) {
    const paint = { color: COLOR, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false };
    this.arrows = new THREE.InstancedMesh(arrowGeometry(), inScreenColors(new THREE.MeshBasicMaterial({ ...paint, opacity: 0.9 })), ARROWS);
    this.arrows.name = 'route-arrows';
    this.arrows.frustumCulled = false;
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 70, 20, 1, true).translate(0, 35, 0),
      inScreenColors(new THREE.MeshBasicMaterial({ ...paint, opacity: 0.28 }))
    );
    this.beam.name = 'route-beam';
    this.arrows.visible = false;
    this.beam.visible = false;
    scene.add(this.arrows, this.beam);
  }

  public update(guidance: Guidance | null): void {
    const visible = guidance !== null && !guidance.arrived;
    this.arrows.visible = visible;
    this.beam.visible = visible;
    if (!visible) return;
    const { route, progress } = guidance;
    const first = Math.ceil((progress + 5) / SPACING);
    if (route === this.route && first === this.first) return;
    this.route = route;
    this.first = first;

    const { path } = route;
    let count = 0;
    for (let s = first * SPACING; count < ARROWS && s < path.length; s += SPACING) {
      const { x, z, dx, dz } = path.beside(s, laneAt(route, s));
      const climb = heightAt(route, s + 1) - heightAt(route, s - 1);
      this.placer.position.set(x, heightAt(route, s) + HEIGHT, z);
      this.placer.rotation.set(-Math.atan2(climb, 2), Math.atan2(dx, dz), 0, 'YXZ');
      this.placer.updateMatrix();
      this.arrows.setMatrixAt(count++, this.placer.matrix);
    }
    this.arrows.count = count;
    this.arrows.instanceMatrix.needsUpdate = true;
    const end = path.at(path.length);
    this.beam.position.set(end.x, 0, end.z);
  }
}
