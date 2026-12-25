/** Keeps the camera inside the trench of an underpass and below its bridge. No Three.js here. */
import { deckDistance, floorHeight, isLowerLevel, trenchAt, underpassFrame } from '../world/underpass';

/** Underside of the bridge, with some room for the near plane of the camera. */
const CEILING = -1.35;
/** The camera ducks before it reaches the bridge, by this much per metre, instead of all at once. */
const DUCK = 0.12;
const WALL_ROOM = 0.6;

/** Moves `camera`, which follows `target`, off the ground by at least `height`. */
export function keepCameraClear(camera: { x: number; y: number; z: number }, target: { x: number; y: number; z: number }, height: number): void {
  const trench = target.y < -0.3 ? trenchAt(target.x, target.z) : null;
  if (!trench) {
    camera.y = Math.max(height, camera.y);
    return;
  }
  const { underpass } = trench;
  const { along, across } = underpassFrame(underpass, camera.x, camera.z);
  const outside = Math.max(0, deckDistance(underpass, camera.x, camera.z));
  if (outside === 0 || isLowerLevel(target.y)) camera.y = Math.min(CEILING + outside * DUCK, camera.y);
  // Between the walls, as long as it looks out from below the street
  const room = underpass.halfWidth - WALL_ROOM;
  if (camera.y < 1.2 && Math.abs(across) > room) {
    const back = Math.sign(across) * room - across;
    camera.x -= underpass.dz * back;
    camera.z += underpass.dx * back;
  }
  camera.y = Math.max(floorHeight(underpass, along) + height, camera.y);
}
