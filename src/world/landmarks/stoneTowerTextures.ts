import * as THREE from 'three';

/** Metres covered by one repeat of the textures below. */
const STONE_TILE_REPEAT = 4.8;
const GLAZING_REPEAT = { width: 6.64, height: 6.6 };

function paintTexture(size: number, paint: (ctx: CanvasRenderingContext2D) => void, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create canvas texture.');
  paint(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / repeatX, 1 / repeatY);
  texture.anisotropy = 8;
  return texture;
}

/** Stone slabs of 1.2 × 0.6 m, each a little lighter or darker than the next. */
export function createStoneCladdingTexture(color: string): THREE.CanvasTexture {
  return paintTexture(512, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 4; column++) {
        const shade = ((row * 37 + column * 61 + row * column * 13) % 17) / 17 - 0.5;
        ctx.fillStyle = shade > 0 ? `rgba(255,248,232,${shade * 0.22})` : `rgba(70,55,35,${-shade * 0.13})`;
        ctx.fillRect(column * 128, row * 64, 128, 64);
        ctx.fillStyle = 'rgba(80,68,50,0.42)';
        ctx.fillRect(column * 128, row * 64, 2, 64);
        ctx.fillRect(column * 128, row * 64, 128, 2);
      }
    }
  }, STONE_TILE_REPEAT, STONE_TILE_REPEAT);
}

/** Pale green curtain wall, four panes wide and two floors high, with a few dark windows. The strip at the
 * corner of the tower shows the two panes on the left. */
export function createGlazingTexture(): THREE.CanvasTexture {
  return paintTexture(256, (ctx) => {
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 4; column++) {
        ctx.fillStyle = ['#b3d3cf', '#c0dcd7', '#a6c9c6'][(row * 2 + column) % 3];
        ctx.fillRect(column * 64, row * 64, 64, 64);
        if ((row === 1 && column === 1) || (row === 3 && column !== 1 && column !== 2)) {
          ctx.fillStyle = '#3d5157';
          ctx.fillRect(column * 64 + 10, row * 64 + 8, 46, 50);
        }
        ctx.fillStyle = '#7d9695';
        ctx.fillRect(column * 64, row * 64, 3, 64);
        ctx.fillRect(column * 64, row * 64, 64, 3);
      }
    }
  }, GLAZING_REPEAT.width, GLAZING_REPEAT.height);
}
