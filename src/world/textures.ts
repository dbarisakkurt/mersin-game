import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  wrap = true,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seedInit: number): () => number {
  let s = seedInit % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Weathered realistic Mediterranean asphalt + paired bump/roughness map */
export function createAsphaltMaterial(
  repeatX = 1,
  repeatY = 14
): THREE.MeshStandardMaterial {
  const [c, ctx] = makeCanvas(512, 512);
  const [b, bctx] = makeCanvas(512, 512);

  // Rich charcoal weathered asphalt base
  ctx.fillStyle = '#33363b';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Polished tire track sheen & subtle oil darkening
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, 'rgba(18,20,24,0.34)');
  grad.addColorStop(0.22, 'rgba(62,65,70,0.18)');
  grad.addColorStop(0.45, 'rgba(20,22,26,0.18)');
  grad.addColorStop(0.55, 'rgba(20,22,26,0.18)');
  grad.addColorStop(0.78, 'rgba(62,65,70,0.18)');
  grad.addColorStop(1.0, 'rgba(18,20,24,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(1337);
  // Subtle aggregate speckles
  for (let i = 0; i < 24000; i++) {
    const x = Math.floor(rand() * 512);
    const y = Math.floor(rand() * 512);
    const v = 34 + Math.floor(rand() * 52);
    const warm = Math.floor(rand() * 5);
    ctx.fillStyle = `rgb(${v + warm},${v + 2},${v + 3})`;
    const sz = rand() > 0.85 ? 2 : 1;
    ctx.fillRect(x, y, sz, sz);

    const bv = 90 + Math.floor(rand() * 80);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, sz, sz);
  }

  // Subtle hairline tar cracks
  ctx.strokeStyle = 'rgba(16, 17, 19, 0.55)';
  bctx.strokeStyle = 'rgba(25, 25, 25, 0.85)';
  for (let k = 0; k < 5; k++) {
    let cx = rand() * 512;
    let cy = rand() * 512;
    ctx.lineWidth = 1.4;
    bctx.lineWidth = 2.0;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(cx, cy);
    bctx.moveTo(cx, cy);
    for (let s = 0; s < 14; s++) {
      cx += (rand() - 0.5) * 34;
      cy += rand() * 28;
      ctx.lineTo(cx, cy);
      bctx.lineTo(cx, cy);
    }
    ctx.stroke();
    bctx.stroke();
  }

  const map = finalizeTexture(c, repeatX, repeatY, true, true);
  const bumpMap = finalizeTexture(b, repeatX, repeatY, true, false);
  return new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.08,
    roughness: 0.72,
    metalness: 0.08,
  });
}

/** Realistic weathered interlocking Turkish sidewalk paving (kilit taşı) */
export function createSidewalkTexture(repeatX = 2, repeatY = 24): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#bfb4a2';
  ctx.fillRect(0, 0, 256, 256);

  const rand = seededRand(8821);
  const rows = 8;
  const cols = 4;
  const h = 256 / rows;
  const w = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : w / 2;
    for (let col = -1; col <= cols; col++) {
      const shade = Math.floor((rand() - 0.5) * 26);
      const redTint = rand() > 0.72 ? 12 : 0; // subtle classic red/grey Turkish interlocking blocks
      const rr = 188 + shade + redTint;
      const gg = 177 + shade;
      const bb = 160 + shade;
      ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      ctx.fillRect(col * w + off + 2, r * h + 2, w - 4, h - 4);
    }
  }

  // Dust & joint grime
  for (let i = 0; i < 4000; i++) {
    const x = Math.floor(rand() * 256);
    const y = Math.floor(rand() * 256);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(60,52,42,0.08)' : 'rgba(255,245,230,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  return finalizeTexture(c, repeatX, repeatY);
}

/** Weathered Turkish red-and-white painted curbstone (kaldırım) */
export function createCurbTexture(repeatX = 36, repeatY = 1): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#e0d9cc';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#9e3024'; // Rich muted weathered crimson
  ctx.fillRect(128, 0, 128, 64);

  const rand = seededRand(503);
  for (let i = 0; i < 1200; i++) {
    const x = Math.floor(rand() * 256);
    const y = Math.floor(rand() * 64);
    ctx.fillStyle = rand() > 0.45 ? 'rgba(40,34,28,0.16)' : 'rgba(255,245,230,0.1)';
    ctx.fillRect(x, y, 3, 2);
  }

  // Curb base grime
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255,248,235,0.1)');
  grad.addColorStop(0.7, 'rgba(0,0,0,0.06)');
  grad.addColorStop(1, 'rgba(18,16,14,0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(25,20,16,0.45)';
  ctx.fillRect(126, 0, 4, 64);
  ctx.fillRect(254, 0, 2, 64);

  return finalizeTexture(c, repeatX, repeatY);
}

/** Grounded weathered Mediterranean stucco + paired bump map */
export function createStuccoMaterial(baseHex: string, repeatX = 2, repeatY = 2): THREE.MeshStandardMaterial {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Rain streaks & sunlit vertical aging
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(40,30,22,0.16)');
  grad.addColorStop(0.18, 'rgba(255,246,230,0.06)');
  grad.addColorStop(0.85, 'rgba(40,32,24,0.08)');
  grad.addColorStop(1, 'rgba(30,24,18,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const rand = seededRand(baseHex.charCodeAt(1) * 997 + baseHex.charCodeAt(3) * 131);
  for (let i = 0; i < 6000; i++) {
    const x = Math.floor(rand() * 256);
    const y = Math.floor(rand() * 256);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.055)' : 'rgba(38,28,20,0.075)';
    ctx.fillRect(x, y, 2, 2);

    const bv = 108 + Math.floor(rand() * 44);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTexture(c, repeatX, repeatY, true, true),
    bumpMap: finalizeTexture(b, repeatX, repeatY, true, false),
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.02,
  });
}

/** Realistic dressed limestone / travertine ashlar blocks with paired bump map */
export function createLimestoneMaterial(
  baseHex = '#e6ddd0',
  repeatX = 4,
  repeatY = 3
): THREE.MeshStandardMaterial {
  const [c, ctx] = makeCanvas(512, 512);
  const [b, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#a0a0a0';
  bctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(3119);
  const rows = 10;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : 48;
    for (let x = -48; x < 560; x += 96) {
      const tint = Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = tint > 0 ? `rgba(255,250,240,${tint / 220})` : `rgba(60,48,36,${-tint / 200})`;
      ctx.fillRect(x + off + 2, r * rowH + 2, 92, rowH - 4);

      ctx.strokeStyle = 'rgba(72,60,46,0.32)';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(x + off + 1, r * rowH + 1, 94, rowH - 2);

      bctx.strokeStyle = '#383838';
      bctx.lineWidth = 3;
      bctx.strokeRect(x + off + 1, r * rowH + 1, 94, rowH - 2);
    }
  }

  for (let i = 0; i < 6000; i++) {
    const x = Math.floor(rand() * 512);
    const y = Math.floor(rand() * 512);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,244,0.05)' : 'rgba(55,44,32,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTexture(c, repeatX, repeatY, true, true),
    bumpMap: finalizeTexture(b, repeatX, repeatY, true, false),
    bumpScale: 0.06,
    roughness: 0.78,
    metalness: 0.04,
  });
}

/** Seamed metal dome; `tones` run from the crown to the rim. */
export function createLeadDomeMaterial(
  tones: readonly [string, string, string] = ['#6a7885', '#54616e', '#3c4650'],
  metalness = 0.56
): THREE.MeshStandardMaterial {
  const [c, ctx] = makeCanvas(512, 256);
  const [b, bctx] = makeCanvas(512, 256);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, tones[0]);
  grad.addColorStop(0.55, tones[1]);
  grad.addColorStop(1, tones[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, 512, 256);

  // Standing-seam vertical lead ribs
  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = 'rgba(22,28,34,0.34)';
    ctx.fillRect(x, 0, 2, 256);
    ctx.fillStyle = 'rgba(195,212,226,0.14)';
    ctx.fillRect(x + 2, 0, 1.5, 256);

    bctx.fillStyle = '#d4d4d4';
    bctx.fillRect(x, 0, 2, 256);
  }

  // Subtle horizontal sheet seams
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = 'rgba(25,30,36,0.18)';
    ctx.fillRect(0, y, 512, 1.5);
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTexture(c, 2, 1, true, true),
    bumpMap: finalizeTexture(b, 2, 1, true, false),
    bumpScale: 0.08,
    roughness: 0.36,
    metalness,
  });
}

/** Mediterranean terracotta barrel-tile roof material for Forum Mersin */
export function createTerracottaRoofMaterial(repeatX = 10, repeatY = 2): THREE.MeshStandardMaterial {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9c4c34';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  const rand = seededRand(9012);
  const cols = 12;
  const rows = 8;
  const w = 256 / cols;
  const h = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const shade = Math.floor((rand() - 0.5) * 32);
      const tGrad = ctx.createLinearGradient(col * w, 0, (col + 1) * w, 0);
      tGrad.addColorStop(0, `rgb(${115 + shade},${52 + Math.floor(shade * 0.4)},${34 + Math.floor(shade * 0.3)})`);
      tGrad.addColorStop(0.5, `rgb(${176 + shade},${88 + Math.floor(shade * 0.5)},${56 + Math.floor(shade * 0.3)})`);
      tGrad.addColorStop(1, `rgb(${98 + shade},${44 + Math.floor(shade * 0.4)},${28 + Math.floor(shade * 0.3)})`);
      ctx.fillStyle = tGrad;
      ctx.fillRect(col * w, r * h, w, h - 2);

      const bGrad = bctx.createLinearGradient(col * w, 0, (col + 1) * w, 0);
      bGrad.addColorStop(0, '#383838');
      bGrad.addColorStop(0.5, '#e8e8e8');
      bGrad.addColorStop(1, '#383838');
      bctx.fillStyle = bGrad;
      bctx.fillRect(col * w, r * h, w, h - 1);
    }
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTexture(c, repeatX, repeatY, true, true),
    bumpMap: finalizeTexture(b, repeatX, repeatY, true, false),
    bumpScale: 0.14,
    roughness: 0.78,
    metalness: 0.04,
  });
}

/** Realistic lit shopfront window interior (warm shelves, ceiling pendants, reflections) */
export function createShopInteriorTexture(warm = true): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);

  // Dark glass interior backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  if (warm) {
    bg.addColorStop(0, '#3d2c1c');
    bg.addColorStop(0.45, '#59422b');
    bg.addColorStop(1, '#261e16');
  } else {
    bg.addColorStop(0, '#1d2c36');
    bg.addColorStop(0.5, '#344c59');
    bg.addColorStop(1, '#1a242b');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Warm interior pendant lights glowing along ceiling
  for (const lx of [84, 256, 428]) {
    const glow = ctx.createRadialGradient(lx, 56, 6, lx, 80, 95);
    glow.addColorStop(0, warm ? 'rgba(255,224,150,0.92)' : 'rgba(215,240,255,0.82)');
    glow.addColorStop(0.4, warm ? 'rgba(255,186,92,0.38)' : 'rgba(140,198,230,0.28)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 110, 0, 220, 190);

    // Lamp shade silhouette
    ctx.fillStyle = '#1d1c1a';
    ctx.beginPath();
    ctx.arc(lx, 48, 12, Math.PI, 0);
    ctx.fill();
  }

  // Interior shelves & silhouettes
  ctx.fillStyle = 'rgba(25,20,16,0.45)';
  ctx.fillRect(28, 130, 180, 12);
  ctx.fillRect(28, 175, 180, 12);
  ctx.fillRect(300, 140, 180, 12);
  ctx.fillRect(300, 185, 180, 12);

  // Subtle vertical display items
  const rand = seededRand(warm ? 771 : 991);
  for (let i = 0; i < 24; i++) {
    const x = 36 + rand() * 165;
    const h = 18 + rand() * 20;
    ctx.fillStyle = warm ? 'rgba(210,162,102,0.42)' : 'rgba(170,210,225,0.38)';
    ctx.fillRect(x, 130 - h, 8 + rand() * 10, h);
  }

  // Diagonal crisp golden-hour sky reflection across glass
  ctx.fillStyle = 'rgba(255, 232, 192, 0.14)';
  ctx.beginPath();
  ctx.moveTo(60, 0);
  ctx.lineTo(150, 0);
  ctx.lineTo(40, 256);
  ctx.lineTo(0, 256);
  ctx.lineTo(0, 110);
  ctx.closePath();
  ctx.fill();

  // Aluminum storefront mullions
  ctx.fillStyle = '#22262a';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 244, 512, 12);
  ctx.fillRect(0, 0, 10, 256);
  ctx.fillRect(168, 0, 8, 256);
  ctx.fillRect(336, 0, 8, 256);
  ctx.fillRect(502, 0, 10, 256);

  return finalizeTexture(c, 1, 1, false);
}

/** Realistic Turkish apartment window with dark interior, blinds/shutter box & glass glint */
export function createWindowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 160);
  // Concrete outer recess shadow
  ctx.fillStyle = '#6f665a';
  ctx.fillRect(0, 0, 128, 160);

  // Rolled shutter box (panjur) at top — iconic in Mersin!
  ctx.fillStyle = '#c8c0b4';
  ctx.fillRect(6, 6, 116, 22);
  ctx.fillStyle = 'rgba(40,36,30,0.25)';
  ctx.fillRect(6, 26, 116, 4);

  // White PVC frame
  ctx.fillStyle = '#dfd9ce';
  ctx.fillRect(8, 30, 112, 122);

  // Reflective dusk-tinted glass
  const grad = ctx.createLinearGradient(0, 34, 128, 148);
  grad.addColorStop(0, '#446782');
  grad.addColorStop(0.5, '#25394a');
  grad.addColorStop(1, '#141e27');
  ctx.fillStyle = grad;
  ctx.fillRect(14, 36, 100, 110);

  // Subtle warm interior curtain hint
  ctx.fillStyle = 'rgba(225, 200, 168, 0.2)';
  ctx.fillRect(16, 38, 24, 106);
  ctx.fillRect(88, 38, 24, 106);

  // Golden sky glint
  ctx.fillStyle = 'rgba(255, 228, 178, 0.24)';
  ctx.beginPath();
  ctx.moveTo(28, 36);
  ctx.lineTo(62, 36);
  ctx.lineTo(22, 146);
  ctx.lineTo(14, 146);
  ctx.closePath();
  ctx.fill();

  // Mullion
  ctx.fillStyle = '#d4cec2';
  ctx.fillRect(61, 36, 6, 110);
  ctx.fillRect(14, 102, 100, 4);

  // Stone windowsill
  ctx.fillStyle = '#bdb4a6';
  ctx.fillRect(0, 150, 128, 10);

  return finalizeTexture(c, 1, 1, false);
}

/** Striped Mediterranean shop awning */
export function createAwningTexture(colorA: string, colorB: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  const stripes = 8;
  const w = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * w, 0, w + 1, 128);
  }
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0.12)');
  grad.addColorStop(0.5, 'rgba(255,245,230,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  return finalizeTexture(c, 1, 1, false);
}

/** Grounded Turkish storefront signboard texture */
export function createSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  textColor: string,
  accentColor: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle top/bottom sheen
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 50px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // The width limit condenses long names instead of cutting them off
  ctx.fillText(title, 256, subtitle ? 50 : 66, 476);

  if (subtitle) {
    ctx.fillStyle = accentColor;
    ctx.font = '600 20px "Inter", "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(subtitle, 256, 94, 476);
  }

  return finalizeTexture(c, 1, 1, false);
}

export type RetailBrand = 'soke' | 'emek' | 'baki' | 'ayca' | 'yurt';

/** Custom storefront treatments for the invented brands, each with its own color palette. */
export function createRetailBrandSignTexture(
  brand: RetailBrand,
  title: string,
  subtitle: string
): THREE.CanvasTexture {
  const palettes: Record<
    RetailBrand,
    { background: string; foreground: string; accent: string; secondary: string }
  > = {
    soke: { background: '#ffdc00', foreground: '#173b73', accent: '#e42620', secondary: '#fff8d5' },
    emek: { background: '#064d7b', foreground: '#ffffff', accent: '#39b9d1', secondary: '#d9f5fa' },
    baki: { background: '#f5f7f8', foreground: '#153c68', accent: '#1686b8', secondary: '#e2f1f7' },
    ayca: { background: '#fffdfb', foreground: '#a51f2b', accent: '#d52a36', secondary: '#f9e3e5' },
    yurt: { background: '#202327', foreground: '#ffffff', accent: '#e53238', secondary: '#f1f1f1' },
  };
  const palette = palettes[brand];
  const [canvas, ctx] = makeCanvas(1024, 128);

  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const sheen = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.1)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, canvas.width, 7);
  ctx.fillRect(0, canvas.height - 7, canvas.width, 7);

  ctx.save();
  ctx.translate(70, 64);
  if (brand === 'soke') {
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(0, 0, 43, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 50px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', 0, 1);
  } else if (brand === 'emek') {
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(0, 0, 43, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const x of [-18, 0, 18]) {
      ctx.beginPath();
      ctx.moveTo(x, 19);
      ctx.lineTo(x, -10);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-26, -11);
    ctx.quadraticCurveTo(0, -39, 26, -11);
    ctx.stroke();
  } else if (brand === 'baki') {
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(0, 0, 43, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('b', 0, 1);
  } else if (brand === 'ayca') {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-42, -39, 84, 78);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-24, -29, 48, 58);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-24, -4, 48, 5);
    ctx.fillRect(15, -20, 4, 10);
  } else {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-40, -30, 80, 60);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-20, 17);
    ctx.lineTo(0, -17);
    ctx.lineTo(20, 17);
    ctx.stroke();
    ctx.fillStyle = palette.secondary;
    ctx.fillRect(-18, 20, 36, 5);
  }
  ctx.restore();

  const textX = 570;
  const maxTitleWidth = 850;
  let titleSize = 53;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.foreground;
  do {
    ctx.font = `800 ${titleSize}px "Arial", sans-serif`;
    if (ctx.measureText(title).width <= maxTitleWidth || titleSize <= 28) break;
    titleSize -= 2;
  } while (titleSize > 0);
  ctx.fillText(title, textX, subtitle ? 48 : 65, maxTitleWidth);

  if (subtitle) {
    ctx.fillStyle = brand === 'soke' ? palette.foreground : palette.accent;
    ctx.font = '600 19px "Arial", sans-serif';
    ctx.fillText(subtitle, textX, 98, maxTitleWidth);
  }

  return finalizeTexture(canvas, 1, 1, false);
}

/** Authentic Turkish license plate texture */
export function createPlateTexture(plateText = '33 MRS 33'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#ecebe4';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#15428f';
  ctx.fillRect(0, 0, 38, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TR', 19, 41);

  ctx.strokeStyle = '#18181a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.fillStyle = '#141416';
  ctx.font = 'bold 38px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 146, 35);

  return finalizeTexture(c, 1, 1, false);
}

/** Turkish street signboard */
export function createStreetSignTexture(line1: string, line2: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = '#a82a22';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f2ede4';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = '#fff9f0';
  ctx.font = 'bold 40px "Inter", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 256, 62, 464);

  ctx.font = '600 25px "Inter", Arial, sans-serif';
  ctx.fillStyle = '#f7dec8';
  ctx.fillText(line2, 256, 112, 464);

  return finalizeTexture(c, 1, 1, false);
}

/** Mediterranean sea surface texture with dynamic wave patterns (GTA/Mafia style) */
export function createSeaTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  
  // Solid Mediterranean base (a gradient would band when tiled)
  ctx.fillStyle = '#136a96';
  ctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(2026);
  
  // Large wave crests (white foam highlights)
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.16)';
  ctx.lineWidth = 3.2;
  for (let y = 20; y < 512; y += 20) {
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 28) {
      const wave = Math.sin((x / 512) * Math.PI * 6 + y * 0.12) * (5 + rand() * 2.2);
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  // Medium ripple detail (cyan shimmer)
  ctx.strokeStyle = 'rgba(100, 220, 240, 0.12)';
  ctx.lineWidth = 1.8;
  for (let y = 10; y < 512; y += 12) {
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const ripple = Math.sin((x / 512) * Math.PI * 12 + y * 0.22) * (2 + rand() * 1.0);
      if (x === 0) ctx.moveTo(x, y + ripple);
      else ctx.lineTo(x, y + ripple);
    }
    ctx.stroke();
  }

  // Soft patches of lighter water
  for (let i = 0; i < 70; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const size = 14 + rand() * 30;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size);
    glow.addColorStop(0, 'rgba(120, 205, 225, 0.10)');
    glow.addColorStop(1, 'rgba(120, 205, 225, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
  }

  return finalizeTexture(c, 64, 18);
}

/** Grounded Mediterranean park grass texture */
export function createGrassTexture(repeatX = 6, repeatY = 3): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#475e34'; // Realistic sun-baked Mediterranean olive green
  ctx.fillRect(0, 0, 256, 256);

  const rand = seededRand(4242);
  for (let i = 0; i < 8500; i++) {
    const x = Math.floor(rand() * 256);
    const y = Math.floor(rand() * 256);
    const g = 74 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.72)},${g},${Math.floor(g * 0.45)})`;
    ctx.fillRect(x, y, 2, 2);
  }
  return finalizeTexture(c, repeatX, repeatY);
}

/** Monumental stone/landmark plaque texture */
export function createMonumentSignTexture(
  line1: string,
  line2: string,
  bgColor: string,
  textColor: string,
  accentColor: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(768, 192);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 768, 192);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 752, 176);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 54px "Chakra Petch", "Inter", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 384, line2 ? 78 : 98);

  if (line2) {
    ctx.fillStyle = accentColor;
    ctx.font = '600 28px "Inter", Arial, sans-serif';
    ctx.fillText(line2, 384, 136);
  }

  return finalizeTexture(c, 1, 1, false);
}

/** Classic Ottoman arched mosque window texture */
export function createMosqueWindowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 224);
  ctx.fillStyle = '#ddd3c0';
  ctx.fillRect(0, 0, 128, 224);

  ctx.fillStyle = '#18344a';
  ctx.beginPath();
  ctx.moveTo(14, 212);
  ctx.lineTo(14, 88);
  ctx.quadraticCurveTo(14, 22, 64, 12);
  ctx.quadraticCurveTo(114, 22, 114, 88);
  ctx.lineTo(114, 212);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(220, 188, 98, 0.52)';
  ctx.lineWidth = 3;
  for (let y = 52; y < 210; y += 28) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(112, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(64, 16);
  ctx.lineTo(64, 212);
  ctx.stroke();

  ctx.fillStyle = 'rgba(38, 132, 158, 0.52)';
  ctx.beginPath();
  ctx.arc(64, 72, 16, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(c, 1, 1, false);
}

/** Transparent texture for dark metal letters mounted directly on stone walls */
export function createWallLetteringTexture(
  text: string,
  color = '#2c2622',
  highlight = 'rgba(255,255,255,0.22)'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 160);
  let fontSize = 108;
  ctx.font = `700 ${fontSize}px "Chakra Petch", "Inter", Arial, sans-serif`;
  while (ctx.measureText(text).width > 968 && fontSize > 36) {
    fontSize -= 4;
    ctx.font = `700 ${fontSize}px "Chakra Petch", "Inter", Arial, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillText(text, 516, 86);
  ctx.fillStyle = color;
  ctx.fillText(text, 512, 82);
  ctx.strokeStyle = highlight;
  ctx.lineWidth = 1.6;
  ctx.strokeText(text, 512, 82);
  return finalizeTexture(c, 1, 1, false);
}

/** Forum Mersin stone plaza paving with warm golden mortar */
export function createPlazaPavingTexture(repeatX = 6, repeatY = 4): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#cfc1aa';
  ctx.fillRect(0, 0, 256, 256);

  const rand = seededRand(612);
  const n = 4;
  const s = 256 / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const sh = Math.floor((rand() - 0.5) * 16);
      ctx.fillStyle = `rgb(${214 + sh},${200 + sh},${176 + sh})`;
      ctx.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    }
  }
  ctx.strokeStyle = 'rgba(92,76,58,0.34)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s, 0);
    ctx.lineTo(i * s, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * s);
    ctx.lineTo(256, i * s);
    ctx.stroke();
  }
  return finalizeTexture(c, repeatX, repeatY);
}

/** Forum Mersin logo (three star-like shapes over the name), transparent background. */
export function createForumLogoTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 384);
  // Triangles with sides curving inwards: tip, tip, tip, colour
  const shapes: Array<[number, number, number, number, number, number, string]> = [
    [172, 22, 334, 112, 228, 262, '#2f4fa0'],
    [136, 72, 206, 112, 166, 172, '#4aa3df'],
    [336, 112, 414, 46, 420, 188, '#45a852'],
  ];
  for (const [ax, ay, bx, by, dx, dy, color] of shapes) {
    const mx = (ax + bx + dx) / 3;
    const my = (ay + by + dy) / 3;
    const edge = (fromX: number, fromY: number, toX: number, toY: number): void => {
      const pull = 0.45;
      ctx.quadraticCurveTo(
        ((fromX + toX) / 2) * (1 - pull) + mx * pull,
        ((fromY + toY) / 2) * (1 - pull) + my * pull,
        toX,
        toY
      );
    };
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    edge(ax, ay, bx, by);
    edge(bx, by, dx, dy);
    edge(dx, dy, ax, ay);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#e9eef2';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.fillStyle = '#2b3140';
  ctx.font = '600 62px "Inter", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FORUM  MERSİN', 256, 318, 490);
  return finalizeTexture(c, 1, 1, false);
}

/** Municipal bus stop route / timetable sign texture */
export function createBusStopTexture(stopName = 'GMK BLV. • POZCU'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  ctx.fillStyle = '#19355c';
  ctx.fillRect(0, 0, 256, 384);

  // Header yellow band
  ctx.fillStyle = '#ebb62d';
  ctx.fillRect(0, 0, 256, 68);
  ctx.fillStyle = '#14243b';
  ctx.font = 'bold 34px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DURAK', 128, 36);

  ctx.fillStyle = '#f5f2eb';
  ctx.font = 'bold 18px "Inter", Arial, sans-serif';
  ctx.fillText('MERSİN BÜYÜKŞEHİR', 128, 96);
  ctx.fillStyle = '#b9d4ee';
  ctx.font = '600 15px "Inter", Arial, sans-serif';
  ctx.fillText(stopName, 128, 124);

  // Route lines list
  const routes = [
    ['11M', 'FORUM — GAR'],
    ['26M', 'POZCU — ÜNİVERSİTE'],
    ['28M', 'SAHİL — MEZİTLİ'],
    ['77M', 'GMK — YENİŞEHİR'],
  ];
  routes.forEach(([num, name], i) => {
    const y = 166 + i * 48;
    ctx.fillStyle = '#ebb62d';
    ctx.fillRect(16, y, 52, 32);
    ctx.fillStyle = '#14243b';
    ctx.font = 'bold 16px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(num, 42, y + 17);

    ctx.fillStyle = '#edf3f8';
    ctx.font = '600 13px "Inter", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(name, 78, y + 17);
    ctx.textAlign = 'center';
  });

  return finalizeTexture(c, 1, 1, false);
}

/** Soft radial AO contact shadow texture for grounded cars & pedestrians */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  const grad = ctx.createRadialGradient(64, 128, 12, 64, 128, 60);
  grad.addColorStop(0, 'rgba(8, 8, 10, 0.72)');
  grad.addColorStop(0.55, 'rgba(8, 8, 10, 0.34)');
  grad.addColorStop(1, 'rgba(8, 8, 10, 0)');
  ctx.fillStyle = grad;
  ctx.save();
  ctx.scale(1, 2);
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return finalizeTexture(c, 1, 1, false);
}

/**
 * Painted Mersin apartment-block facade: stucco with floor bands, framed
 * windows with curtains/shutters, balconies (some glass-enclosed cam balkon,
 * some with laundry), wall-mounted AC units and drainpipes. Used on the
 * sides/back of detailed shop buildings and on whole procedural blocks
 * along the extended boulevards, where 3D detail on every unit would be
 * far too many meshes.
 */
export function createApartmentFacadeTexture(opts: {
  base: string;
  trim: string;
  floors: number;
  cols: number;
  seed: number;
  groundFloor?: 'shops' | 'entrance' | 'plain';
  shopName?: string;
  signBg?: string;
}): THREE.CanvasTexture {
  const W = 512;
  const H = 768;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seededRand(opts.seed * 7919 + 17);

  ctx.fillStyle = opts.base;
  ctx.fillRect(0, 0, W, H);
  // Stucco weathering: soft vertical streaks + speckle
  for (let i = 0; i < 46; i++) {
    const x = rand() * W;
    ctx.fillStyle = `rgba(90,70,50,${0.03 + rand() * 0.05})`;
    ctx.fillRect(x, 0, 3 + rand() * 14, H);
  }
  for (let i = 0; i < 2600; i++) {
    const v = 120 + Math.floor(rand() * 110);
    ctx.fillStyle = `rgba(${v},${v - 12},${v - 34},0.16)`;
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  // Slightly darker, dirtier ground storey
  ctx.fillStyle = 'rgba(70,55,40,0.14)';
  ctx.fillRect(0, H - H / opts.floors, W, H / opts.floors);

  const floorH = H / opts.floors;
  const colW = W / opts.cols;
  // Vertical bay shading so the facade reads as modelled, not flat
  for (let col = 0; col < opts.cols; col++) {
    const grad = ctx.createLinearGradient(col * colW, 0, (col + 1) * colW, 0);
    grad.addColorStop(0, 'rgba(70,55,40,0.13)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.05)');
    grad.addColorStop(0.85, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(70,55,40,0.16)');
    ctx.fillStyle = grad;
    ctx.fillRect(col * colW, 0, colW, H);
  }
  // Stone cladding joints on the ground storey
  ctx.strokeStyle = 'rgba(80,66,50,0.35)';
  ctx.lineWidth = 1.4;
  for (let y = H - floorH; y < H; y += floorH / 4) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for (let x = 0; x < W; x += colW / 2) {
    ctx.beginPath(); ctx.moveTo(x, H - floorH); ctx.lineTo(x, H); ctx.stroke();
  }
  // Parapet cap shadow at the very top
  ctx.fillStyle = 'rgba(60,45,30,0.35)';
  ctx.fillRect(0, 0, W, 5);
  const laundryColors = ['#d9534f', '#f2e6c9', '#5b8db8', '#e8a2c0', '#7fb069', '#f4f1e8'];

  for (let f = 0; f < opts.floors; f++) {
    const top = f * floorH;
    const isGround = f === opts.floors - 1;
    // Floor band / slab edge
    ctx.fillStyle = opts.trim;
    ctx.fillRect(0, top, W, Math.max(3, floorH * 0.055));
    ctx.fillStyle = 'rgba(60,45,30,0.25)';
    ctx.fillRect(0, top + Math.max(3, floorH * 0.055), W, 2);

    for (let col = 0; col < opts.cols; col++) {
      const cx = col * colW + colW / 2;
      const r = rand();
      if (isGround && opts.groundFloor === 'shops') {
        // Shopfront glazing with mullions and a warm interior hint
        const sw = colW * 0.82;
        const sh = floorH * 0.58;
        const sx = cx - sw / 2;
        const sy = top + floorH * 0.34;
        ctx.fillStyle = '#2c3e4a';
        ctx.fillRect(sx, sy, sw, sh);
        ctx.fillStyle = 'rgba(255,196,110,0.5)';
        ctx.fillRect(sx + 3, sy + 3, sw - 6, sh * 0.4);
        ctx.fillStyle = 'rgba(180,220,240,0.35)';
        ctx.beginPath();
        ctx.moveTo(sx + sw * 0.12, sy + sh);
        ctx.lineTo(sx + sw * 0.42, sy);
        ctx.lineTo(sx + sw * 0.6, sy);
        ctx.lineTo(sx + sw * 0.3, sy + sh);
        ctx.fill();
        ctx.fillStyle = '#1d262c';
        for (let m = 1; m < 4; m++) ctx.fillRect(sx + (sw / 4) * m - 1.5, sy, 3, sh);
        continue;
      }
      if (isGround && opts.groundFloor === 'entrance' && col === Math.floor(opts.cols / 2)) {
        // Apartment entrance (apartman girişi) with canopy
        const dw = colW * 0.42;
        ctx.fillStyle = '#3a332b';
        ctx.fillRect(cx - dw / 2, top + floorH * 0.3, dw, floorH * 0.7);
        ctx.fillStyle = 'rgba(170,210,230,0.55)';
        ctx.fillRect(cx - dw / 2 + 4, top + floorH * 0.36, dw - 8, floorH * 0.3);
        ctx.fillStyle = opts.trim;
        ctx.fillRect(cx - dw * 0.85, top + floorH * 0.22, dw * 1.7, floorH * 0.07);
        continue;
      }

      const hasBalcony = !isGround && r < 0.62;
      const winW = colW * (hasBalcony ? 0.54 : 0.4);
      const winH = floorH * (hasBalcony ? 0.62 : 0.52);
      const winX = cx - winW / 2;
      const winY = top + floorH * 0.2;

      if (hasBalcony) {
        const balW = colW * 0.86;
        const balX = cx - balW / 2;
        const balTop = top + floorH * 0.14;
        const balBot = top + floorH * 0.94;
        if (r < 0.3) {
          // Glass-enclosed balcony (cam balkon) — everywhere in Mersin
          ctx.fillStyle = 'rgba(150,195,220,0.55)';
          ctx.fillRect(balX, balTop, balW, balBot - balTop);
          ctx.strokeStyle = 'rgba(240,244,246,0.9)';
          ctx.lineWidth = 3;
          ctx.strokeRect(balX, balTop, balW, balBot - balTop);
          ctx.lineWidth = 2;
          for (let m = 1; m < 4; m++) {
            ctx.beginPath();
            ctx.moveTo(balX + (balW / 4) * m, balTop);
            ctx.lineTo(balX + (balW / 4) * m, balBot);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.moveTo(balX + balW * 0.1, balBot);
          ctx.lineTo(balX + balW * 0.45, balTop);
          ctx.lineTo(balX + balW * 0.62, balTop);
          ctx.lineTo(balX + balW * 0.27, balBot);
          ctx.fill();
        } else {
          // Open balcony: recessed shading, slab, railing, sometimes laundry
          const recess = ctx.createLinearGradient(balX, balTop, balX, balBot);
          recess.addColorStop(0, 'rgba(50,40,28,0.34)');
          recess.addColorStop(0.55, 'rgba(50,40,28,0.16)');
          recess.addColorStop(1, 'rgba(50,40,28,0.26)');
          ctx.fillStyle = recess;
          ctx.fillRect(balX, balTop, balW, balBot - balTop);
          ctx.fillStyle = 'rgba(50,40,28,0.28)';
          ctx.fillRect(balX, balTop, 5, balBot - balTop);
          ctx.fillRect(balX + balW - 5, balTop, 5, balBot - balTop);
          ctx.strokeStyle = 'rgba(52,56,60,0.95)';
          ctx.lineWidth = 2.4;
          const railY = top + floorH * 0.58;
          ctx.beginPath();
          ctx.moveTo(balX, railY);
          ctx.lineTo(balX + balW, railY);
          ctx.stroke();
          ctx.lineWidth = 1.6;
          for (let px = balX + 4; px < balX + balW - 2; px += 7) {
            ctx.beginPath();
            ctx.moveTo(px, railY);
            ctx.lineTo(px, balBot - 4);
            ctx.stroke();
          }
          if (rand() < 0.45) {
            for (let li = 0; li < 3; li++) {
              ctx.fillStyle = laundryColors[Math.floor(rand() * laundryColors.length)];
              const lw = balW * (0.16 + rand() * 0.1);
              const lx = balX + 6 + li * balW * 0.3;
              ctx.fillRect(lx, railY - floorH * 0.16, lw, floorH * 0.2);
            }
          }
          if (rand() < 0.4) {
            // Potted plants on the balcony
            ctx.fillStyle = '#3f6b35';
            ctx.beginPath();
            ctx.arc(balX + balW * 0.85, railY - 4, 8 + rand() * 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#a8542f';
            ctx.fillRect(balX + balW * 0.85 - 6, railY - 2, 12, 9);
          }
        }
        // Balcony slab
        ctx.fillStyle = opts.trim;
        ctx.fillRect(balX - 3, balBot - 4, balW + 6, 7);
      }

      // Window: white PVC frame, glass, curtain, occasional shutter
      ctx.fillStyle = '#f4f1ea';
      ctx.fillRect(winX - 3, winY - 3, winW + 6, winH + 6);
      const glassGrad = ctx.createLinearGradient(winX, winY, winX + winW, winY + winH);
      glassGrad.addColorStop(0, '#7fb2c9');
      glassGrad.addColorStop(0.5, '#33566b');
      glassGrad.addColorStop(1, '#5d8aa5');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(winX, winY, winW, winH);
      if (rand() < 0.22) {
        // Warm interior glow behind the glass
        ctx.fillStyle = 'rgba(255,190,105,0.4)';
        ctx.fillRect(winX, winY, winW, winH);
      }
      if (rand() < 0.55) {
        ctx.fillStyle = 'rgba(246,240,228,0.88)';
        const cw = winW * (0.3 + rand() * 0.35);
        const curtainX = rand() < 0.5 ? winX : winX + winW - cw;
        ctx.fillRect(curtainX, winY, cw, winH);
        ctx.fillStyle = 'rgba(150,140,120,0.35)';
        for (let fx = curtainX + 4; fx < curtainX + cw - 2; fx += 7) {
          ctx.fillRect(fx, winY, 2, winH);
        }
      }
      // Diagonal sky reflection
      ctx.fillStyle = 'rgba(220,240,250,0.22)';
      ctx.beginPath();
      ctx.moveTo(winX + winW * 0.08, winY + winH);
      ctx.lineTo(winX + winW * 0.45, winY);
      ctx.lineTo(winX + winW * 0.66, winY);
      ctx.lineTo(winX + winW * 0.3, winY + winH);
      ctx.fill();
      ctx.fillStyle = '#e9e5dc';
      ctx.fillRect(cx - 1.5, winY, 3, winH);
      ctx.fillRect(winX, winY + winH * 0.42, winW, 3);
      if (rand() < 0.3) {
        // Roller shutter (panjur), half down
        ctx.fillStyle = 'rgba(214,208,196,0.95)';
        const shH = winH * (0.25 + rand() * 0.4);
        ctx.fillRect(winX - 2, winY - 2, winW + 4, shH);
        ctx.fillStyle = 'rgba(120,112,98,0.6)';
        for (let sy = winY + 4; sy < winY + shH; sy += 6) ctx.fillRect(winX - 2, sy, winW + 4, 1.6);
      }
      // Sill shadow
      ctx.fillStyle = 'rgba(60,45,30,0.3)';
      ctx.fillRect(winX - 4, winY + winH + 3, winW + 8, 3);

      // Wall-mounted split AC outdoor unit beside the window
      if (!isGround && rand() < 0.55) {
        const acW = colW * 0.19;
        const acH = floorH * 0.13;
        const acX = cx + winW / 2 + 5;
        const acY = winY + winH * 0.45;
        ctx.fillStyle = '#ddd9d0';
        ctx.fillRect(acX, acY, acW, acH);
        ctx.strokeStyle = 'rgba(110,106,98,0.8)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(acX, acY, acW, acH);
        ctx.beginPath();
        ctx.arc(acX + acW / 2, acY + acH / 2, Math.min(acW, acH) * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(acX + acW / 2, acY + acH / 2, Math.min(acW, acH) * 0.2, 0, Math.PI * 2);
        ctx.stroke();
        // Condensate stain running down the wall
        ctx.fillStyle = 'rgba(90,75,55,0.18)';
        ctx.fillRect(acX + acW * 0.3, acY + acH, acW * 0.4, floorH * 0.3);
      }
    }
  }

  // Shop sign band across the ground floor
  if (opts.groundFloor === 'shops' && opts.shopName) {
    const bandH = floorH * 0.3;
    const bandY = H - floorH + floorH * 0.02;
    ctx.fillStyle = opts.signBg ?? '#274b63';
    ctx.fillRect(0, bandY, W, bandH);
    ctx.fillStyle = '#fff6e6';
    ctx.font = `bold ${Math.floor(bandH * 0.58)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.shopName, W / 2, bandY + bandH / 2 + 1);
  }

  // Satellite dishes + pergola hints on some balconies/roof edge
  for (let i = 0; i < opts.cols; i++) {
    if (rand() < 0.5) {
      const dx = (i + 0.82) * colW;
      const dy = floorH * (0.5 + Math.floor(rand() * (opts.floors - 1)));
      ctx.fillStyle = 'rgba(232,228,220,0.95)';
      ctx.beginPath();
      ctx.ellipse(dx, dy, colW * 0.11, floorH * 0.11, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,115,105,0.8)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + colW * 0.1, dy - floorH * 0.08);
      ctx.stroke();
    }
  }
  // Ground-floor garage doors (garaj) on plain/entrance buildings
  if (opts.groundFloor !== 'shops') {
    for (let i = 0; i < opts.cols; i++) {
      if (rand() < 0.45) continue;
      const gx = i * colW + colW * 0.16;
      const gy = H - floorH * 0.62;
      ctx.fillStyle = '#7d7a72';
      ctx.fillRect(gx, gy, colW * 0.68, floorH * 0.62);
      ctx.strokeStyle = 'rgba(60,58,52,0.7)';
      ctx.lineWidth = 1.6;
      for (let ly = gy + 8; ly < H - 4; ly += 9) {
        ctx.beginPath(); ctx.moveTo(gx, ly); ctx.lineTo(gx + colW * 0.68, ly); ctx.stroke();
      }
    }
  }
  // Drainpipes
  ctx.fillStyle = 'rgba(96,90,82,0.85)';
  ctx.fillRect(6, 0, 5, H);
  ctx.fillRect(W - 11, 0, 5, H);

  return finalizeTexture(c, 1, 1, false);
}

/**
 * Metropol Mersin facade: white concrete with rows of small upright windows, a
 * band of brown louvres at mid height and wide windows under a blank parapet.
 */
export function createMetropolFacadeTexture(cols: number, floors: number): THREE.CanvasTexture {
  const W = cols * 44;
  const H = 2048;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seededRand(33033 + cols);
  ctx.fillStyle = '#f1f1ec';
  ctx.fillRect(0, 0, W, H);
  // Rain streaks, strongest under the parapet
  for (let i = 0; i < 90; i++) {
    const length = H * (0.05 + rand() * 0.3);
    const streak = ctx.createLinearGradient(0, 0, 0, length);
    streak.addColorStop(0, `rgba(128,122,108,${0.08 + rand() * 0.12})`);
    streak.addColorStop(1, 'rgba(128,122,108,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(rand() * W, 0, 2 + rand() * 7, length);
  }
  const parapet = H * 0.035;
  const floorH = (H - parapet) / floors;
  const colW = W / cols;
  const louvreFloor = Math.round(floors * 0.4);
  for (let f = 0; f < floors; f++) {
    const y = parapet + f * floorH;
    ctx.fillStyle = 'rgba(150,152,146,0.35)';
    ctx.fillRect(0, y, W, 1.5);
    if (f === 0) {
      for (let col = 0; col < cols / 2; col++) {
        ctx.fillStyle = '#6f8b92';
        ctx.fillRect((col * 2 + 0.25) * colW, y + floorH * 0.3, colW * 1.5, floorH * 0.5);
      }
      continue;
    }
    if (f === louvreFloor + 1) continue; // covered by the tall louvres above it
    for (let col = 0; col < cols; col++) {
      const x = (col + 0.31) * colW;
      if (f === louvreFloor) {
        ctx.fillStyle = '#9b8c78';
        ctx.fillRect(x, y + floorH * 0.2, colW * 0.42, floorH * 1.6);
        ctx.fillStyle = 'rgba(70,58,46,0.55)';
        for (let slat = 0; slat < 9; slat++) ctx.fillRect(x, y + floorH * (0.26 + slat * 0.17), colW * 0.42, 2.5);
        continue;
      }
      ctx.fillStyle = 'rgba(120,122,118,0.6)';
      ctx.fillRect(x - 2, y + floorH * 0.24 - 2, colW * 0.38 + 4, floorH * 0.54 + 4);
      const light = 24 + rand() * 20;
      ctx.fillStyle = rand() < 0.05 ? '#c9a86a' : `hsl(200, 18%, ${light}%)`;
      ctx.fillRect(x, y + floorH * 0.24, colW * 0.38, floorH * 0.54);
    }
  }
  return finalizeTexture(c, 1, 1, false);
}

/** Turkish flag (for flagpoles at Kültür Merkezi / Atatürk Monument). */
export function createTurkishFlagTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(300, 200);
  ctx.fillStyle = '#d22730';
  ctx.fillRect(0, 0, 300, 200);
  // White crescent: outer circle minus offset inner circle
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(105, 100, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d22730';
  ctx.beginPath();
  ctx.arc(117.5, 100, 40, 0, Math.PI * 2);
  ctx.fill();
  // Five-pointed star
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  const cx = 187.5;
  const cy = 100;
  const R = 25;
  const r = 10;
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = Math.PI + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  return finalizeTexture(c, 1, 1, false);
}

/** Corrugated shipping-container side with ribs, rails, markings and rust. */
export function createContainerTexture(baseColor: string, label: string): THREE.CanvasTexture {
  const W = 1024;
  const H = 256;
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H; const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, W, H);
  // Vertical corrugation ribs with light/shadow
  const ribW = 32;
  for (let x = 0; x < W; x += ribW) {
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.34)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.16)');
    grad.addColorStop(0.62, 'rgba(255,255,255,0.02)');
    grad.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribW, H);
  }
  // Top/bottom rails + corner posts
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(0, 0, W, 18);
  ctx.fillRect(0, H - 22, W, 22);
  ctx.fillRect(0, 0, 26, H);
  ctx.fillRect(W - 26, 0, 26, H);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, 18, W, 4);
  // Markings
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, W / 2, 118);
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MSKU 482 913 5', 52, 58);
  ctx.font = '24px Arial, sans-serif';
  ctx.fillText('MAX GROSS 30480 KG', 52, H - 58);
  ctx.fillText('TARE 2180 KG', 52, H - 30);
  ctx.textAlign = 'right';
  ctx.fillText('42G1', W - 52, 58);
  ctx.fillText('MERSIN PORT', W - 52, H - 42);
  // Rust streaks + grime
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * W;
    const len = 30 + Math.random() * 130;
    const grad = ctx.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, 'rgba(110,62,30,0.34)');
    grad.addColorStop(1, 'rgba(110,62,30,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, Math.random() * 60, 3 + Math.random() * 7, len);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Container door end: twin doors, locking rods, hinges. */
export function createContainerDoorTexture(baseColor: string): THREE.CanvasTexture {
  const W = 320;
  const H = 320;
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H; const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 40) {
    const grad = ctx.createLinearGradient(x, 0, x + 40, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.32)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.14)');
    grad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 40, H);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(W / 2 - 3, 0, 6, H);
  ctx.fillRect(0, 0, W, 16);
  ctx.fillRect(0, H - 18, W, 18);
  // Locking rods + handles
  for (const rx of [46, 118, 202, 274]) {
    ctx.fillStyle = '#c8ccd0';
    ctx.fillRect(rx - 4, 14, 8, H - 28);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(rx + 2, 14, 3, H - 28);
    ctx.fillStyle = '#3a3f44';
    ctx.fillRect(rx - 14, H * 0.52, 28, 9);
    for (const hy of [36, H / 2, H - 44]) {
      ctx.fillStyle = '#565c62';
      ctx.fillRect(rx - 9, hy, 18, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Two lines in dark handwriting on marble, with a signature below. */
export function createHandwrittenTexture(first: string, second: string, signature: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1424;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#f4f0e7';
  c.fillRect(0, 0, 1424, 512);
  // Faint marble veins
  c.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const x = i * 113 - 60;
    c.strokeStyle = `rgba(120, 118, 112, ${0.07 + (i % 3) * 0.04})`;
    c.beginPath();
    c.moveTo(x, 0);
    c.bezierCurveTo(x + 90, 150 + (i % 4) * 30, x - 30, 330, x + 150, 512);
    c.stroke();
  }
  c.strokeStyle = '#a98d54';
  c.lineWidth = 6;
  c.strokeRect(16, 16, 1392, 480);
  c.fillStyle = '#1c2430';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const write = (text: string, size: number, x: number, y: number, width: number): void => {
    c.font = `italic ${size}px "Snell Roundhand", "Segoe Script", "Brush Script MT", "Dancing Script", cursive`;
    c.save();
    c.translate(x, y);
    c.rotate(-0.025);
    c.fillText(text, 0, 0, width);
    c.restore();
  };
  write(first, 150, 660, 128, 1180);
  write(second, 150, 780, 272, 1100);
  write(signature, 116, 1080, 412, 520);
  // The stroke he drew under his name
  c.strokeStyle = '#1c2430';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(850, 470);
  c.bezierCurveTo(980, 440, 1180, 468, 1330, 436);
  c.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
