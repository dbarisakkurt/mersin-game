/** Pictures for the walls and washing lines of the city. */
import * as THREE from 'three';

type Rect = readonly [u0: number, v0: number, u1: number, v1: number];

const SIZE = 1024;
const UNIT = SIZE / 4;

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const context = element.getContext('2d');
  if (!context) throw new Error('Unable to paint the walls.');
  return [element, context];
}

function finish(element: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Part of the picture, counted from the top left in quarters. */
const cell = (column: number, row: number, columns: number): Rect => [column / 4, 1 - (row + 1) / 4, (column + columns) / 4, 1 - row / 4];

/** Where to find each picture in `createWallPaperTexture`. */
export const WALL_PAPER = {
  graffiti: [cell(0, 0, 2), cell(2, 0, 2), cell(0, 1, 2), cell(2, 1, 2)],
  posters: Array.from({ length: 8 }, (_, i) => cell(i % 4, 2 + Math.floor(i / 4), 1)),
} as const;

const GRAFFITI: ReadonlyArray<readonly [text: string, fill: string, edge: string, font: string]> = [
  ['MERSİN 33', '#d8342b', '#1f2f6b', '900 92px Impact, "Arial Black", sans-serif'],
  ['SENİ SEVİYORUM', '#202225', '', 'italic 700 58px "Comic Sans MS", "Segoe Print", cursive'],
  ['AKDENİZ', '#27a7c4', '#f4f1e8', '900 104px Impact, "Arial Black", sans-serif'],
  ['ÇARŞI ♥ SAHİL', '#c23a78', '#2a2430', '800 66px "Trebuchet MS", sans-serif'],
];
const POSTERS: ReadonlyArray<readonly [title: string, line: string, note: string, paper: string, ink: string]> = [
  ['KONSER', 'HALK MÜZİĞİ GECESİ', 'CUMARTESİ 20.30', '#e8b53a', '#3a1d10'],
  ['KİRALIK', 'DENİZ MANZARALI 3+1', 'SAHİBİNDEN', '#f4f1e6', '#b3261e'],
  ['KAYIP', 'TEKİR KEDİ • MİNNOŞ', 'GÖREN ARASIN', '#ffffff', '#1d2126'],
  ['TANTUNİ', 'FESTİVALİ', 'KÜLTÜR PARK', '#a5281f', '#ffe9c2'],
  ['TİYATRO', 'HER CUMA 20.00', 'KÜLTÜR MERKEZİ', '#33285a', '#f2d9a0'],
  ['SATILIK', 'SIFIR DAİRE', 'YENİŞEHİR', '#f7e24a', '#1d3b7a'],
  ['ÖZEL DERS', 'MATEMATİK • FİZİK', 'İLK DERS ÜCRETSİZ', '#dfeef5', '#1b4f91'],
  ['NARENCİYE', 'FESTİVALİ', 'MERSİN', '#e8791c', '#fff6df'],
];

/** Graffiti on a clear ground above, torn posters below. */
export function createWallPaperTexture(): THREE.CanvasTexture {
  const [element, c] = canvas(SIZE, SIZE);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  GRAFFITI.forEach(([text, fill, edge, font], i) => {
    c.save();
    c.translate((i % 2) * UNIT * 2 + UNIT, Math.floor(i / 2) * UNIT + UNIT / 2);
    c.rotate((i % 2 ? 1 : -1) * 0.05);
    c.font = font;
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 16;
      c.lineJoin = 'round';
      c.strokeText(text, 0, 0, UNIT * 2 - 50);
    }
    c.fillStyle = fill;
    c.fillText(text, 0, 0, UNIT * 2 - 50);
    // Paint that ran down the wall
    for (let k = 0; k < 6; k++) c.fillRect(-190 + k * 71 + ((k * 37) % 23), 20, 4, 34 + ((k * 53) % 44));
    c.restore();
  });
  POSTERS.forEach(([title, line, note, paper, ink], i) => {
    const x = (i % 4) * UNIT;
    const y = (2 + Math.floor(i / 4)) * UNIT;
    c.fillStyle = paper;
    c.fillRect(x + 4, y + 4, UNIT - 8, UNIT - 8);
    c.fillStyle = ink;
    c.font = '900 50px "Arial Black", Arial, sans-serif';
    c.fillText(title, x + UNIT / 2, y + 60, UNIT - 34);
    c.fillRect(x + 24, y + 96, UNIT - 48, 6);
    c.font = '700 26px Arial, sans-serif';
    c.fillText(line, x + UNIT / 2, y + 138, UNIT - 34);
    c.fillText(note, x + UNIT / 2, y + 186, UNIT - 34);
    // A corner torn off, and the creases of a wet winter
    c.clearRect(x + (i % 2 ? UNIT - 34 : 0), y + UNIT - 30, 34, 30);
    c.strokeStyle = 'rgba(60, 50, 40, 0.18)';
    c.lineWidth = 2;
    for (let k = 1; k < 4; k++) c.strokeRect(x + 4, y + (k * UNIT) / 4, UNIT - 8, 1);
  });
  return finish(element);
}

/** Shirt, trousers, towel and sheet in white, side by side. */
export function createLaundryTexture(): THREE.CanvasTexture {
  const [element, c] = canvas(512, 128);
  c.fillStyle = '#ffffff';
  const shape = (left: number, points: ReadonlyArray<readonly [number, number]>): void => {
    c.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? c.moveTo(left + x, y) : c.lineTo(left + x, y)));
    c.fill();
  };
  shape(0, [[30, 4], [98, 4], [124, 38], [104, 54], [96, 42], [96, 122], [32, 122], [32, 42], [24, 54], [4, 38]]);
  shape(128, [[32, 4], [96, 4], [104, 124], [72, 124], [64, 44], [56, 124], [24, 124]]);
  shape(256, [[22, 4], [106, 4], [106, 100], [22, 100]]);
  shape(384, [[4, 4], [124, 4], [124, 124], [4, 124]]);
  // Stripes on the towel, folds in the sheet
  c.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (const y of [20, 32, 80]) c.fillRect(278, y, 84, 6);
  for (const x of [412, 444, 478]) c.fillRect(x, 4, 5, 120);
  return finish(element);
}
