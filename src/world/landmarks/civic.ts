import * as THREE from 'three';

export function buildLandmarkInfoMarker(
  scene: THREE.Scene,
  x: number,
  z: number,
  groundY = 0,
  color = '#078fca',
  /** Draws on the badge of 128 pixels; the letter i if left out. */
  drawIcon?: (context: CanvasRenderingContext2D) => void
): void {
  const padColor = new THREE.Color(color);
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 0.12, 32),
    new THREE.MeshBasicMaterial({ color: padColor, transparent: true, opacity: 0.74 })
  );
  pad.position.set(x, groundY + 0.08, z);
  scene.add(pad);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.08, 0.08, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xd9f7ff, transparent: true, opacity: 0.9 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, groundY + 0.16, z);
  scene.add(ring);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create the landmark info marker texture.');

  context.beginPath();
  context.arc(64, 64, 58, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
  context.lineWidth = 7;
  context.strokeStyle = '#e8fbff';
  context.stroke();
  if (drawIcon) drawIcon(context);
  else {
    context.fillStyle = '#ffffff';
    context.font = 'bold 86px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('i', 64, 66);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const icon = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
  );
  icon.position.set(x, groundY + 2.7, z);
  icon.scale.set(2.2, 2.2, 1);
  icon.renderOrder = 5;
  scene.add(icon);
}
