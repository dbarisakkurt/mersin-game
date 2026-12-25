/** The icons that take visitors up to the roof of Metropol and down again. */
import type * as THREE from 'three';
import { buildLandmarkInfoMarker } from '../landmarks/civic';
import { ROOF_ENTRANCE, ROOF_EXIT, type Portal } from '../rooftop';

const COLOR = '#1f8a4c';

/** A door with an arrow beside it, on a round badge of 128 pixels. */
function drawDoor(context: CanvasRenderingContext2D, up: boolean): void {
  context.fillStyle = '#ffffff';
  context.fillRect(30, 30, 38, 68);
  context.fillStyle = COLOR;
  context.fillRect(36, 36, 26, 62);
  context.fillStyle = '#ffffff';
  context.beginPath();
  context.moveTo(36, 36);
  context.lineTo(54, 44);
  context.lineTo(54, 104);
  context.lineTo(36, 98);
  context.fill();
  const [tip, tail] = up ? [38, 90] : [90, 38];
  const back = up ? 18 : -18;
  context.beginPath();
  context.moveTo(88, tip);
  context.lineTo(104, tip + back);
  context.lineTo(72, tip + back);
  context.fill();
  context.fillRect(83, Math.min(tip + back, tail), 10, Math.abs(tail - tip - back));
}

export function buildElevatorIcons(scene: THREE.Scene): void {
  const icon = ({ x, y, z }: Portal, up: boolean): void => buildLandmarkInfoMarker(scene, x, z, y, COLOR, (context) => drawDoor(context, up));
  icon(ROOF_ENTRANCE, true);
  icon(ROOF_EXIT, false);
}
