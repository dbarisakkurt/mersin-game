/** The slow camera moves over the city behind the main menu. */
import * as THREE from 'three';
import type { TitleShot } from '../data/city/types';

const SHOT_SECONDS = 14;
const FADE_SECONDS = 1.1;
const FOV = 50;

export class TitleCamera {
  /** What the camera looks at; the shadows are drawn around it. */
  public readonly focus = new THREE.Vector3();

  /** `still` keeps the first picture, for players who do not want motion. */
  constructor(private readonly shots: readonly TitleShot[], private readonly still: boolean) {}

  /** Places the camera; `fade` is how black the picture is, 0 to 1. */
  public update(seconds: number, camera: THREE.PerspectiveCamera): { name: string; fade: number } {
    const time = this.still ? 0 : seconds;
    const index = Math.floor(time / SHOT_SECONDS);
    const since = time - index * SHOT_SECONDS;
    const { name, cam, look, move } = this.shots[index % this.shots.length];
    const along = since / SHOT_SECONDS;
    camera.position.set(cam[0] + move[0] * along, cam[1] + move[1] * along, cam[2] + move[2] * along);
    camera.fov = FOV;
    camera.updateProjectionMatrix();
    camera.lookAt(this.focus.fromArray(look));
    // The very first picture is there at once
    const sinceCut = index === 0 ? Infinity : since;
    const fade = Math.max(0, 1 - Math.min(sinceCut, SHOT_SECONDS - since) / FADE_SECONDS);
    return { name, fade: this.still ? 0 : fade };
  }
}
