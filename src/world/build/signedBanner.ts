/** Lettering for a banner that quotes someone: the words large, the name small and slanted below them. */
import * as THREE from 'three';

export function createSignedBannerTexture(text: string, by: string, background: string, width: number, height: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Unable to create canvas texture.');
  c.fillStyle = background;
  c.fillRect(0, 0, width, height);
  c.fillStyle = '#ffffff';
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.font = `bold ${Math.round(height * 0.56)}px Arial, sans-serif`;
  const room = width * 0.94;
  const length = Math.min(c.measureText(text).width, room);
  c.fillText(text, width / 2, height * 0.36, room);
  // The name ends where the words end, as under a letter
  c.textAlign = 'right';
  c.font = `italic ${Math.round(height * 0.27)}px Arial, sans-serif`;
  c.fillText(by, (width + length) / 2, height * 0.81);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
