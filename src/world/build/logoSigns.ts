/** Signs of the two shops with a drawn logo: Dondurmacı Halil İbrahim and Köksal Seyahat. */
import * as THREE from 'three';
import type { ShopLogo } from '../../data/city/types';

const [WIDTH, HEIGHT] = [1280, 224];
const FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

/** Orange globe in a wreath of green leaves, small green letters above large orange ones. */
function drawHalilIbrahim(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const [cx, cy, r] = [150, 112, 56];
  ctx.fillStyle = '#f47b20';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fffaf0';
  ctx.lineWidth = 4;
  for (const squeeze of [0.35, 0.75]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * squeeze, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const dy of [-24, 0, 24]) {
    ctx.beginPath();
    ctx.moveTo(cx - Math.sqrt(r * r - dy * dy), cy + dy);
    ctx.lineTo(cx + Math.sqrt(r * r - dy * dy), cy + dy);
    ctx.stroke();
  }
  ctx.fillStyle = '#1f7a3d';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 - side * (0.25 + i * 0.29);
      for (const out of [-0.5, 0.5]) {
        ctx.save();
        ctx.translate(cx + Math.cos(a) * 82, cy + Math.sin(a) * 82);
        ctx.rotate(a - side * (Math.PI / 2) + out);
        ctx.beginPath();
        ctx.ellipse(13, 0, 17, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 48px ${FONT}`;
  ctx.fillText('DONDURMACI', 290, 62, 560);
  ctx.fillStyle = '#f47b20';
  ctx.font = `900 136px ${FONT}`;
  ctx.fillText('HALİL İBRAHİM', 284, 192, 960);
}

/** Slanted letters in blue and red, and the name in dark blue. */
function drawKoksal(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.save();
  ctx.transform(1, 0, -0.28, 1, 60, 0);
  ctx.font = `900 178px ${FONT}`;
  ctx.fillStyle = '#1d3f94';
  ctx.fillText('K', 40, 176, 140);
  ctx.fillStyle = '#d8272d';
  ctx.fillText('S', 176, 176, 120);
  ctx.fillRect(30, 188, 270, 12);
  ctx.restore();
  ctx.fillStyle = '#17306f';
  ctx.font = `900 112px ${FONT}`;
  ctx.fillText('KÖKSAL SEYAHAT', 372, 128, 870);
  ctx.fillStyle = '#d8272d';
  ctx.font = '700 50px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('OTOBÜS BİLETİ SATIŞ • 7/24', 376, 192, 860);
}

const DRAWINGS: Record<ShopLogo, (ctx: CanvasRenderingContext2D) => void> = { halilIbrahim: drawHalilIbrahim, koksal: drawKoksal };

export function createLogoTexture(logo: ShopLogo): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create the logo sign.');
  DRAWINGS[logo](ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The logo on a wide board, above an arched awning for the ice cream shop and a flat canopy for the bus company. */
export function addLogoFront(parent: THREE.Object3D, logo: ShopLogo, front: number, windowWidth: number, color: string): void {
  // Between the awning and the balconies
  const height = Math.min(1.38, (windowWidth * HEIGHT) / WIDTH);
  const width = (height * WIDTH) / HEIGHT;
  const y = 2.54 + height / 2;
  const board = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, height + 0.1, 0.2), new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
  board.position.set(0, y, front + 0.2);
  board.castShadow = true;
  const texture = createLogoTexture(logo);
  // Lit from behind, like the signs of both shops
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.4, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.28 }));
  face.position.set(0, y, front + 0.31);
  parent.add(board, face);

  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide });
  if (logo === 'koksal') {
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(windowWidth, 0.16, 1.5), cloth);
    canopy.position.set(0, 2.5, front + 0.78);
    canopy.castShadow = true;
    parent.add(canopy);
    return;
  }
  // A quarter of a barrel over each bay of the window
  const bays = Math.max(2, Math.round(windowWidth / 4));
  const bay = windowWidth / bays;
  for (let i = 0; i < bays; i++) {
    const awning = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, bay - 0.12, 10, 1, true, 0, Math.PI / 2).rotateZ(Math.PI / 2), cloth);
    awning.position.set(-windowWidth / 2 + bay * (i + 0.5), 1.42, front + 0.08);
    awning.castShadow = true;
    parent.add(awning);
  }
}
