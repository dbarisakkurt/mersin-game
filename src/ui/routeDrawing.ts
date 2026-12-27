/** The route and its destination, drawn over the minimap and the full map. */
import type { MissionPin } from '../systems/missions';
import type { Guidance } from '../systems/navigation';

type ToScreen = (wx: number, wz: number) => [number, number];

export function drawRoute(ctx: CanvasRenderingContext2D, toScreen: ToScreen, { route, progress }: Guidance, lineWidth: number): void {
  const { path } = route;
  const start = path.at(progress);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...toScreen(start.x, start.z));
  // Only what is still ahead
  for (const s of path.stations(progress, path.length, path.length).slice(1)) {
    const { x, z } = path.at(s);
    ctx.lineTo(...toScreen(x, z));
  }
  ctx.strokeStyle = 'rgba(6, 32, 52, 0.85)';
  ctx.lineWidth = lineWidth + 3;
  ctx.stroke();
  ctx.strokeStyle = '#35c8ff';
  ctx.lineWidth = lineWidth;
  ctx.stroke();
  ctx.restore();
}

export function drawDestination(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  // A drop whose tip marks the spot
  ctx.arc(0, -size * 1.6, size, Math.PI * 0.85, Math.PI * 0.15);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = '#ff4b45';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -size * 1.6, size * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
}

export const MISSION_COLORS: Readonly<Record<MissionPin['kind'], string>> = { start: '#ff6a3d', delivery: '#e05ad0', finish: '#3ddc6b' };

/** Stars where a race begins or ends; `size` is the radius of a star. */
export function drawMissionPins(ctx: CanvasRenderingContext2D, toScreen: ToScreen, pins: readonly MissionPin[], size: number): void {
  const { width, height } = ctx.canvas;
  for (const { kind, x, z } of pins) {
    const [px, py] = toScreen(x, z);
    if (px < -20 || py < -20 || px > width + 20 || py > height + 20) continue;
    ctx.save();
    ctx.translate(px, py);
    ctx.beginPath();
    for (let tip = 0; tip < 10; tip++) {
      const radius = tip % 2 ? size * 0.45 : size;
      ctx.lineTo(Math.sin((tip * Math.PI) / 5) * radius, -Math.cos((tip * Math.PI) / 5) * radius);
    }
    ctx.closePath();
    ctx.fillStyle = MISSION_COLORS[kind];
    ctx.strokeStyle = '#10161b';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}
