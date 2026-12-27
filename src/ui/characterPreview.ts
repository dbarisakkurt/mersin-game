/** The player turning slowly on the character screen, in a small picture of its own. */
import * as THREE from 'three';
import { buildPlayerModel, disposePlayerModel, type PlayerModel } from '../entities/playerModel';
import type { Character } from '../systems/character';

export class CharacterPreview {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  private readonly turntable = new THREE.Group();
  private model: PlayerModel | null = null;
  /** How far the mouse has turned the figure. */
  private turned = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
    sun.position.set(2, 3, 3.5);
    const back = new THREE.DirectionalLight(0xffb865, 2.2);
    back.position.set(-2.5, 2.5, -3);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.05, 40), new THREE.MeshStandardMaterial({ color: 0x33424d, roughness: 0.7 }));
    stand.position.y = -0.03;
    this.scene.add(new THREE.HemisphereLight(0xdcebff, 0x6b5a48, 2), sun, back, stand, this.turntable);
    this.camera.position.set(0, 1.15, 5);
    this.camera.lookAt(0, 0.92, 0);
    canvas.addEventListener('pointerdown', ({ pointerId }) => canvas.setPointerCapture(pointerId));
    canvas.addEventListener('pointermove', ({ buttons, movementX }) => {
      if (buttons > 0) this.turned += movementX * 0.012;
    });
  }

  public show(character: Character): void {
    if (this.model) {
      this.turntable.remove(this.model.body);
      disposePlayerModel(this.model);
    }
    this.model = buildPlayerModel(character);
    this.model.leftArm.rotation.z = 0.07;
    this.model.rightArm.rotation.z = -0.07;
    for (const elbow of [this.model.leftElbow, this.model.rightElbow]) elbow.rotation.x = -0.16;
    this.turntable.add(this.model.body);
  }

  public draw(time: number): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.turntable.rotation.y = Math.sin(time * 0.6) * 0.55 + this.turned;
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.model) disposePlayerModel(this.model);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
