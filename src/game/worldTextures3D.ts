/**
 * Mochi Meadows 2 — Shared Procedural World, Nature, Architecture & Interior Texture Library
 * Generates cached, device-tiered, seamless PBR maps (albedo map in sRGB + linear bumpMap/roughnessMap)
 * and a single-tap GLSL terrain/architecture micro-relief texture for crisp visual fidelity across
 * PC, Tablet, and Phone with minimal VRAM and zero external asset fetches.
 */

import * as THREE from 'three';

export type WorldTexKind =
  | 'bark'
  | 'foliage'
  | 'foliageFrond'
  | 'pine'
  | 'pineFrond'
  | 'rock'
  | 'toadstool'
  | 'flower'
  | 'lilyPad'
  | 'ice'
  | 'fishScale'
  | 'woodPlank'
  | 'wovenSail'
  | 'cushionFabric'
  | 'plaster'
  | 'shingle'
  | 'masonry'
  | 'marble'
  | 'copperBrushed'
  | 'cork'
  | 'parchment'
  | 'rope'
  | 'hardwoodOak'
  | 'hardwoodWalnut'
  | 'ceramicTile'
  | 'spaTile'
  | 'flagstone'
  | 'brick'
  | 'wallpaper'
  | 'wainscot'
  | 'braidedRug'
  | 'studyRug'
  | 'quilt'
  | 'terracotta'
  | 'pottingSoil'
  | 'paintedWood'
  | 'wovenCarpet'
  | 'shojiLattice'
  | 'mirrorGlass';

export interface WorldPBRTextureSet {
  map?: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

let cachedCompactWorldFlag: boolean | null = null;
let configuredAnisotropy = 2;

const baseSetCache = new Map<WorldTexKind, WorldPBRTextureSet>();
const tiledCloneCache = new Map<string, THREE.CanvasTexture>();
let cachedCausticTex: THREE.CanvasTexture | null = null;
let cachedDetailTex: THREE.DataTexture | null = null;

export function isCompactWorldTextureDevice(): boolean {
  if (cachedCompactWorldFlag !== null) return cachedCompactWorldFlag;
  if (typeof window === 'undefined') return false;
  const coarse =
    'ontouchstart' in window ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
  cachedCompactWorldFlag =
    window.innerWidth < 640 ||
    window.innerHeight <= 520 ||
    (coarse && Math.min(window.innerWidth, window.innerHeight) <= 1024);
  return cachedCompactWorldFlag;
}

export function getWorldAnisotropy(): number {
  return configuredAnisotropy;
}

export function configureWorldTextureAnisotropy(
  gpuMaxAnisotropy: number,
  isMobile: boolean,
  isTablet: boolean
): void {
  const safeMax = Math.max(1, gpuMaxAnisotropy || 1);
  const cap = isMobile ? (isTablet ? 4 : 2) : 8;
  configuredAnisotropy = Math.min(safeMax, cap);

  const applyAniso = (t?: THREE.Texture | null) => {
    if (!t) return;
    t.anisotropy = configuredAnisotropy;
    t.needsUpdate = true;
  };
  applyAniso(cachedCausticTex);
  baseSetCache.forEach((set) => {
    applyAniso(set.map);
    applyAniso(set.bumpMap);
    applyAniso(set.roughnessMap);
  });
  tiledCloneCache.forEach((t) => applyAniso(t));
}

function texSize(desktopSize = 256, compactSize = 128): number {
  return isCompactWorldTextureDevice() ? compactSize : desktopSize;
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

function finalizeCanvasTex(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  repeat = true,
  rx = 1,
  ry = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.repeat.set(rx, ry);
  tex.anisotropy = configuredAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Wraps a base texture with a custom repeat scale using cached lightweight clones
 * that share the exact same underlying canvas without extra CPU generation.
 */
function getRepeatedClone(
  keyPrefix: string,
  base: THREE.CanvasTexture | undefined,
  rx: number,
  ry: number
): THREE.CanvasTexture | undefined {
  if (!base) return undefined;
  if (Math.abs(rx - 1) < 0.001 && Math.abs(ry - 1) < 0.001) return base;
  const cacheKey = `${keyPrefix}_${rx.toFixed(2)}_${ry.toFixed(2)}`;
  const existing = tiledCloneCache.get(cacheKey);
  if (existing) return existing;
  const clone = base.clone();
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.repeat.set(rx, ry);
  clone.anisotropy = configuredAnisotropy;
  clone.needsUpdate = true;
  tiledCloneCache.set(cacheKey, clone);
  return clone;
}

/** Helper to draw a shape wrapped across all 3x3 periodic offsets so Canvas2D stamps tile seamlessly. */
function drawWrapped(
  size: number,
  cx: number,
  cy: number,
  margin: number,
  drawFn: (x: number, y: number) => void
): void {
  for (const ox of [-size, 0, size]) {
    for (const oy of [-size, 0, size]) {
      const x = cx + ox;
      const y = cy + oy;
      if (x < -margin || x > size + margin || y < -margin || y > size + margin) continue;
      drawFn(x, y);
    }
  }
}

/**
 * Single-tap seamless tileable RGBA terrain/architecture micro-detail texture (linear NoColorSpace).
 * - R: tangent X micro-slope (0..255 centered at 128)
 * - G: tangent Z micro-slope (0..255 centered at 128)
 * - B: organic granular albedo modulation (0..255 centered at 128)
 * - A: micro-roughness variation (0..255 centered at 128)
 * Enables crisp surface grain & normal relief on PC, Tablet AND Phone at 1 texture2D cost!
 */
export function getTerrainDetailTexture(): THREE.DataTexture {
  if (cachedDetailTex) return cachedDetailTex;
  const size = isCompactWorldTextureDevice() ? 128 : 256;
  const data = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  const tau = Math.PI * 2;

  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      // Seamless multi-octave periodic harmonics + fine mineral hash grain
      const h1 = Math.sin(u * 2 + Math.cos(v * 3)) * 0.34 + Math.cos(v * 2 - Math.sin(u * 3)) * 0.34;
      const h2 = Math.sin(u * 6 + v * 5) * 0.18 + Math.cos(u * 7 - v * 6) * 0.14;
      const h3 = Math.sin(u * 13 - v * 11) * 0.08 + Math.cos(u * 15 + v * 14) * 0.07;
      // Deterministic wrap-safe high-frequency pebble/blade grain
      const cell = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const grain = (cell - Math.floor(cell) - 0.5) * 0.24;
      heights[y * size + x] = h1 + h2 + h3 + grain;
    }
  }

  for (let y = 0; y < size; y++) {
    const yPrev = (y - 1 + size) % size;
    const yNext = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xPrev = (x - 1 + size) % size;
      const xNext = (x + 1) % size;
      const idx = y * size + x;
      const hC = heights[idx];
      const dx = (heights[y * size + xNext] - heights[y * size + xPrev]) * 0.5;
      const dz = (heights[yNext * size + x] - heights[yPrev * size + x]) * 0.5;
      const i4 = idx * 4;
      data[i4] = Math.max(0, Math.min(255, Math.round(128 + dx * 190)));
      data[i4 + 1] = Math.max(0, Math.min(255, Math.round(128 + dz * 190)));
      data[i4 + 2] = Math.max(0, Math.min(255, Math.round(128 + hC * 54)));
      data[i4 + 3] = Math.max(0, Math.min(255, Math.round(128 - hC * 46)));
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  cachedDetailTex = tex;
  return tex;
}

/**
 * Multi-octave periodic Voronoi water caustic & turquoise ripple web texture.
 */
export function getWorldCausticTexture(): THREE.CanvasTexture {
  if (cachedCausticTex) return cachedCausticTex;
  const size = texSize(256, 128);
  const [canvas, ctx] = createCanvas(size);
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const rand = seededRand(4109);
    const numCellsA = 18;
    const numCellsB = 14;
    const ptsA: [number, number][] = [];
    const ptsB: [number, number][] = [];
    for (let i = 0; i < numCellsA; i++) ptsA.push([rand(), rand()]);
    for (let i = 0; i < numCellsB; i++) ptsB.push([rand(), rand()]);

    const toroMin2 = (u: number, v: number, pts: [number, number][]): number => {
      let d1 = 9;
      let d2 = 9;
      for (let k = 0; k < pts.length; k++) {
        let dx = Math.abs(u - pts[k][0]);
        let dy = Math.abs(v - pts[k][1]);
        if (dx > 0.5) dx = 1 - dx;
        if (dy > 0.5) dy = 1 - dy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
      return d2 - d1;
    };

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // Subtle organic warp so caustic ridges undulate naturally
        const wu = (u + Math.sin(v * Math.PI * 4) * 0.024 + 1) % 1;
        const wv = (v + Math.cos(u * Math.PI * 4) * 0.024 + 1) % 1;
        const edgeA = toroMin2(wu, wv, ptsA);
        const edgeB = toroMin2((wu + 0.37) % 1, (wv + 0.61) % 1, ptsB);
        const ridgeA = Math.pow(Math.max(0, 1 - edgeA * 14.5), 2.4);
        const ridgeB = Math.pow(Math.max(0, 1 - edgeB * 12.0), 2.8);
        const caustic = Math.min(1, ridgeA * 0.85 + ridgeB * 0.62 + ridgeA * ridgeB * 0.45);
        const idx = (y * size + x) * 4;
        d[idx] = Math.min(255, Math.round(14 + caustic * 212));
        d[idx + 1] = Math.min(255, Math.round(58 + caustic * 195));
        d[idx + 2] = Math.min(255, Math.round(92 + caustic * 163));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  cachedCausticTex = finalizeCanvasTex(canvas, THREE.SRGBColorSpace, true, 16, 16);
  return cachedCausticTex;
}

function buildWorldTextureSet(kind: WorldTexKind): WorldPBRTextureSet {
  const isHeroInterior =
    kind === 'hardwoodOak' ||
    kind === 'hardwoodWalnut' ||
    kind === 'paintedWood' ||
    kind === 'ceramicTile' ||
    kind === 'spaTile' ||
    kind === 'flagstone' ||
    kind === 'brick' ||
    kind === 'wallpaper' ||
    kind === 'wainscot' ||
    kind === 'braidedRug' ||
    kind === 'studyRug' ||
    kind === 'quilt' ||
    kind === 'marble' ||
    kind === 'wovenCarpet' ||
    kind === 'shojiLattice';
  const size = isHeroInterior ? texSize(512, 256) : texSize(256, 128);
  const rand = seededRand(
    kind.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 9137)
  );
  const [cMap, ctxMap] = createCanvas(size);
  const [cBump, ctxBump] = createCanvas(size);
  const needsRough =
    kind === 'ice' ||
    kind === 'fishScale' ||
    kind === 'copperBrushed' ||
    kind === 'hardwoodOak' ||
    kind === 'hardwoodWalnut' ||
    kind === 'woodPlank' ||
    kind === 'paintedWood' ||
    kind === 'ceramicTile' ||
    kind === 'spaTile' ||
    kind === 'wallpaper' ||
    kind === 'marble' ||
    kind === 'wainscot' ||
    kind === 'flagstone' ||
    kind === 'shojiLattice' ||
    kind === 'mirrorGlass';
  const [cRough, ctxRough] = needsRough ? createCanvas(size) : [null, null];

  const fillBump = (v = 128) => {
    if (!ctxBump) return;
    ctxBump.fillStyle = `rgb(${v},${v},${v})`;
    ctxBump.fillRect(0, 0, size, size);
  };

  if (kind === 'bark') {
    if (ctxMap) {
      ctxMap.fillStyle = '#ebe4dc';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(128);
    // Vertical furrowed bark fissures & warm organic ridges (high-key neutral for instanceColor tinting)
    const furrows = Math.round(size * 0.16);
    for (let i = 0; i < furrows; i++) {
      const x = rand() * size;
      const w = size * (0.018 + rand() * 0.032);
      const dark = rand() > 0.35;
      drawWrapped(size, x, size * 0.5, w * 2, (wx) => {
        if (ctxMap) {
          ctxMap.strokeStyle = dark ? 'rgba(130,115,105,0.42)' : 'rgba(255,252,246,0.52)';
          ctxMap.lineWidth = w;
          ctxMap.beginPath();
          ctxMap.moveTo(wx, -4);
          ctxMap.bezierCurveTo(wx + w * 0.8, size * 0.33, wx - w * 0.8, size * 0.66, wx, size + 4);
          ctxMap.stroke();
        }
        if (ctxBump) {
          ctxBump.strokeStyle = dark ? 'rgba(42,42,42,0.55)' : 'rgba(232,232,232,0.48)';
          ctxBump.lineWidth = w;
          ctxBump.beginPath();
          ctxBump.moveTo(wx, -4);
          ctxBump.bezierCurveTo(wx + w * 0.8, size * 0.33, wx - w * 0.8, size * 0.66, wx, size + 4);
          ctxBump.stroke();
        }
      });
    }
    // Subtle moss flecks & knot eyes
    for (let i = 0; i < 8; i++) {
      const kx = rand() * size;
      const ky = rand() * size;
      const kr = size * (0.03 + rand() * 0.03);
      drawWrapped(size, kx, ky, kr + 4, (wx, wy) => {
        if (ctxMap) {
          ctxMap.strokeStyle = 'rgba(116,102,92,0.38)';
          ctxMap.lineWidth = 2;
          ctxMap.beginPath();
          ctxMap.ellipse(wx, wy, kr * 0.7, kr * 1.3, 0, 0, Math.PI * 2);
          ctxMap.stroke();
        }
        if (ctxBump) {
          ctxBump.fillStyle = 'rgba(70,70,70,0.45)';
          ctxBump.beginPath();
          ctxBump.ellipse(wx, wy, kr * 0.65, kr * 1.2, 0, 0, Math.PI * 2);
          ctxBump.fill();
        }
      });
    }
  } else if (kind === 'foliage') {
    if (ctxMap) {
      ctxMap.fillStyle = '#e5ece4';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(110);
    const leaves = Math.round(size * 0.36);
    for (let i = 0; i < leaves; i++) {
      const lx = rand() * size;
      const ly = rand() * size;
      const r = size * (0.065 + rand() * 0.055);
      const ang = rand() * Math.PI * 2;
      const bright = Math.round(215 + rand() * 40);
      const bVal = Math.round(135 + rand() * 105);
      drawWrapped(size, lx, ly, r * 1.6, (wx, wy) => {
        if (ctxMap) {
          ctxMap.save();
          ctxMap.translate(wx, wy);
          ctxMap.rotate(ang);
          ctxMap.fillStyle = `rgb(${bright},${Math.min(255, bright + 6)},${bright})`;
          ctxMap.beginPath();
          ctxMap.ellipse(0, 0, r, r * 0.58, 0, 0, Math.PI * 2);
          ctxMap.fill();
          ctxMap.strokeStyle = 'rgba(130,152,126,0.34)';
          ctxMap.lineWidth = 1.4;
          ctxMap.stroke();
          ctxMap.strokeStyle = 'rgba(255,255,255,0.45)';
          ctxMap.beginPath();
          ctxMap.moveTo(-r * 0.7, 0);
          ctxMap.lineTo(r * 0.7, 0);
          ctxMap.stroke();
          ctxMap.restore();
        }
        if (ctxBump) {
          ctxBump.save();
          ctxBump.translate(wx, wy);
          ctxBump.rotate(ang);
          ctxBump.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          ctxBump.beginPath();
          ctxBump.ellipse(0, 0, r, r * 0.58, 0, 0, Math.PI * 2);
          ctxBump.fill();
          ctxBump.restore();
        }
      });
    }
  } else if (kind === 'pine') {
    if (ctxMap) {
      ctxMap.fillStyle = '#dde6e0';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(105);
    const sprays = Math.round(size * 0.28);
    for (let i = 0; i < sprays; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const len = size * (0.09 + rand() * 0.06);
      const ang = rand() * Math.PI * 2;
      const tone = Math.round(210 + rand() * 45);
      drawWrapped(size, sx, sy, len + 4, (wx, wy) => {
        for (let n = -3; n <= 3; n++) {
          const na = ang + n * 0.24;
          const ex = wx + Math.cos(na) * len;
          const ey = wy + Math.sin(na) * len;
          if (ctxMap) {
            ctxMap.strokeStyle = `rgb(${tone - 8},${tone},${tone - 4})`;
            ctxMap.lineWidth = 2.0;
            ctxMap.beginPath();
            ctxMap.moveTo(wx, wy);
            ctxMap.lineTo(ex, ey);
            ctxMap.stroke();
          }
          if (ctxBump) {
            ctxBump.strokeStyle = 'rgba(235,235,235,0.58)';
            ctxBump.lineWidth = 2.0;
            ctxBump.beginPath();
            ctxBump.moveTo(wx, wy);
            ctxBump.lineTo(ex, ey);
            ctxBump.stroke();
          }
        }
      });
    }
  } else if (kind === 'foliageFrond') {
    if (ctxMap) {
      ctxMap.clearRect(0, 0, size, size);
    }
    fillBump(120);
    // Painterly BotW/Switch-grade layered broadleaf cluster on transparent ground
    const clusters = [
      [0.5, 0.5, 0.34, 0, 232],
      [0.34, 0.46, 0.25, -0.35, 224],
      [0.66, 0.48, 0.25, 0.35, 228],
      [0.48, 0.32, 0.26, 0.12, 244],
      [0.5, 0.68, 0.24, -0.1, 206],
      [0.24, 0.56, 0.2, -0.6, 212],
      [0.76, 0.56, 0.2, 0.6, 214],
    ];
    for (const [cxF, cyF, rF, baseAng, toneBase] of clusters) {
      const cx = cxF * size;
      const cy = cyF * size;
      const leafCount = 12;
      for (let i = 0; i < leafCount; i++) {
        const a = baseAng + (i / leafCount) * Math.PI * 2 + (rand() - 0.5) * 0.28;
        const dist = size * rF * (0.38 + rand() * 0.55);
        const lx = cx + Math.cos(a) * dist;
        const ly = cy + Math.sin(a) * dist;
        const lw = size * (0.095 + rand() * 0.055);
        const lh = lw * (0.62 + rand() * 0.22);
        const shade = Math.min(255, Math.max(175, Math.round(toneBase + (rand() - 0.4) * 32)));
        if (ctxMap) {
          ctxMap.save();
          ctxMap.translate(lx, ly);
          ctxMap.rotate(a);
          ctxMap.fillStyle = `rgb(${shade - 6},${Math.min(255, shade + 4)},${shade - 8})`;
          ctxMap.beginPath();
          ctxMap.moveTo(-lw * 0.85, 0);
          ctxMap.quadraticCurveTo(0, -lh, lw * 0.95, 0);
          ctxMap.quadraticCurveTo(0, lh, -lw * 0.85, 0);
          ctxMap.closePath();
          ctxMap.fill();
          ctxMap.strokeStyle = 'rgba(255,255,255,0.34)';
          ctxMap.lineWidth = 1.2;
          ctxMap.beginPath();
          ctxMap.moveTo(-lw * 0.55, 0);
          ctxMap.lineTo(lw * 0.62, 0);
          ctxMap.stroke();
          ctxMap.restore();
        }
        if (ctxBump) {
          const bVal = Math.round(145 + rand() * 90);
          ctxBump.save();
          ctxBump.translate(lx, ly);
          ctxBump.rotate(a);
          ctxBump.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          ctxBump.beginPath();
          ctxBump.ellipse(0, 0, lw * 0.8, lh * 0.8, 0, 0, Math.PI * 2);
          ctxBump.fill();
          ctxBump.restore();
        }
      }
    }
  } else if (kind === 'pineFrond') {
    if (ctxMap) {
      ctxMap.clearRect(0, 0, size, size);
    }
    fillBump(118);
    // Radiating evergreen spruce bough fan (v=0 base at bottom-center fanning upward/outward)
    if (ctxMap) {
      const twigs = 7;
      for (let t = 0; t < twigs; t++) {
        const frac = (t / (twigs - 1)) * 2 - 1; // -1..1
        const twigAng = -Math.PI * 0.5 + frac * 0.82;
        const startX = size * 0.5;
        const startY = size * 0.9;
        const len = size * (0.76 - Math.abs(frac) * 0.18);
        const needles = 22;
        for (let n = 2; n <= needles; n++) {
          const nt = n / needles;
          const bx = startX + Math.cos(twigAng) * len * nt;
          const by = startY + Math.sin(twigAng) * len * nt;
          const nLen = size * (0.145 * (1 - nt * 0.46) + rand() * 0.025);
          const shade = Math.min(255, Math.round(196 + nt * 48 + (rand() - 0.5) * 20));
          for (const side of [-1, 1]) {
            const na = twigAng + side * (0.52 + rand() * 0.16);
            ctxMap.strokeStyle = `rgb(${shade - 10},${shade},${shade - 6})`;
            ctxMap.lineWidth = Math.max(1.8, size * 0.016);
            ctxMap.lineCap = 'round';
            ctxMap.beginPath();
            ctxMap.moveTo(bx, by);
            ctxMap.lineTo(bx + Math.cos(na) * nLen, by + Math.sin(na) * nLen);
            ctxMap.stroke();
          }
        }
      }
    }
  } else if (kind === 'rock') {
    if (ctxMap) {
      ctxMap.fillStyle = '#e2e5ea';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(128);
    // Mineral speckles & angular stone strata patches
    for (let i = 0; i < Math.round(size * 0.45); i++) {
      const rx = rand() * size;
      const ry = rand() * size;
      const rr = size * (0.02 + rand() * 0.055);
      const dark = rand() > 0.48;
      drawWrapped(size, rx, ry, rr + 4, (wx, wy) => {
        if (ctxMap) {
          ctxMap.fillStyle = dark ? 'rgba(138,144,156,0.28)' : 'rgba(255,255,255,0.34)';
          ctxMap.beginPath();
          ctxMap.arc(wx, wy, rr, 0, Math.PI * 2);
          ctxMap.fill();
        }
        if (ctxBump) {
          ctxBump.fillStyle = dark ? 'rgba(72,72,72,0.36)' : 'rgba(218,218,218,0.36)';
          ctxBump.beginPath();
          ctxBump.arc(wx, wy, rr, 0, Math.PI * 2);
          ctxBump.fill();
        }
      });
    }
    // Fine fracture veins
    for (let i = 0; i < 12; i++) {
      const x1 = rand() * size;
      const y1 = rand() * size;
      const ang = rand() * Math.PI * 2;
      const len = size * (0.14 + rand() * 0.16);
      drawWrapped(size, x1, y1, len, (wx, wy) => {
        if (ctxMap) {
          ctxMap.strokeStyle = 'rgba(110,116,128,0.32)';
          ctxMap.lineWidth = 1.6;
          ctxMap.beginPath();
          ctxMap.moveTo(wx, wy);
          ctxMap.lineTo(wx + Math.cos(ang) * len, wy + Math.sin(ang) * len);
          ctxMap.stroke();
        }
        if (ctxBump) {
          ctxBump.strokeStyle = 'rgba(40,40,40,0.48)';
          ctxBump.lineWidth = 1.8;
          ctxBump.beginPath();
          ctxBump.moveTo(wx, wy);
          ctxBump.lineTo(wx + Math.cos(ang) * len, wy + Math.sin(ang) * len);
          ctxBump.stroke();
        }
      });
    }
  } else if (kind === 'toadstool') {
    if (ctxMap) {
      // Top half = spotted cap, lower band = soft cream under-gills
      const g = ctxMap.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.68, '#f0ece8');
      g.addColorStop(0.72, '#dfd4c6');
      g.addColorStop(1, '#cfc2b2');
      ctxMap.fillStyle = g;
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(120);
    // Iconic creamy storybook polka-dot spots across the upper cap band
    const spots = [
      [0.14, 0.22, 0.068],
      [0.36, 0.16, 0.055],
      [0.58, 0.26, 0.072],
      [0.82, 0.19, 0.062],
      [0.24, 0.44, 0.074],
      [0.48, 0.48, 0.058],
      [0.72, 0.42, 0.068],
      [0.94, 0.46, 0.055],
      [0.08, 0.56, 0.05],
      [0.62, 0.6, 0.048],
    ];
    for (const [sx, sy, sr] of spots) {
      const cx = sx * size;
      const cy = sy * size;
      const r = sr * size;
      drawWrapped(size, cx, cy, r + 4, (wx, wy) => {
        if (ctxMap) {
          ctxMap.fillStyle = 'rgba(255,253,246,0.92)';
          ctxMap.beginPath();
          ctxMap.arc(wx, wy, r, 0, Math.PI * 2);
          ctxMap.fill();
          ctxMap.strokeStyle = 'rgba(210,198,185,0.45)';
          ctxMap.lineWidth = 1.2;
          ctxMap.stroke();
        }
        if (ctxBump) {
          ctxBump.fillStyle = 'rgba(240,240,240,0.85)';
          ctxBump.beginPath();
          ctxBump.arc(wx, wy, r, 0, Math.PI * 2);
          ctxBump.fill();
        }
      });
    }
    // Lower gill ridges
    const gills = 24;
    for (let i = 0; i < gills; i++) {
      const gx = (i / gills) * size;
      if (ctxMap) {
        ctxMap.strokeStyle = 'rgba(145,130,118,0.42)';
        ctxMap.lineWidth = 1.6;
        ctxMap.beginPath();
        ctxMap.moveTo(gx, size * 0.72);
        ctxMap.lineTo(gx, size);
        ctxMap.stroke();
      }
      if (ctxBump) {
        ctxBump.strokeStyle = 'rgba(65,65,65,0.5)';
        ctxBump.lineWidth = 1.8;
        ctxBump.beginPath();
        ctxBump.moveTo(gx, size * 0.72);
        ctxBump.lineTo(gx, size);
        ctxBump.stroke();
      }
    }
  } else if (kind === 'flower') {
    if (ctxMap) {
      const grad = ctxMap.createRadialGradient(size * 0.5, size * 0.5, size * 0.04, size * 0.5, size * 0.5, size * 0.5);
      grad.addColorStop(0, '#fff7cc');
      grad.addColorStop(0.28, '#ffffff');
      grad.addColorStop(0.82, '#f5eff4');
      grad.addColorStop(1, '#dfd6e0');
      ctxMap.fillStyle = grad;
      ctxMap.fillRect(0, 0, size, size);
      // Delicate radial petal veins
      ctxMap.strokeStyle = 'rgba(210,195,210,0.42)';
      ctxMap.lineWidth = 1.2;
      for (let i = 0; i < 15; i++) {
        const a = (i / 15) * Math.PI * 2;
        ctxMap.beginPath();
        ctxMap.moveTo(size * 0.5, size * 0.5);
        ctxMap.lineTo(size * 0.5 + Math.cos(a) * size * 0.48, size * 0.5 + Math.sin(a) * size * 0.48);
        ctxMap.stroke();
      }
    }
    fillBump(128);
  } else if (kind === 'lilyPad') {
    if (ctxMap) {
      const grad = ctxMap.createRadialGradient(size * 0.5, size * 0.5, size * 0.04, size * 0.5, size * 0.5, size * 0.52);
      grad.addColorStop(0, '#f4fff0');
      grad.addColorStop(0.7, '#dcefd4');
      grad.addColorStop(1, '#bad4b2');
      ctxMap.fillStyle = grad;
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(132);
    // Radial dichotomous lily veins + dewdrops
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const ex = size * 0.5 + Math.cos(a) * size * 0.46;
      const ey = size * 0.5 + Math.sin(a) * size * 0.46;
      if (ctxMap) {
        ctxMap.strokeStyle = 'rgba(148,192,136,0.58)';
        ctxMap.lineWidth = 1.8;
        ctxMap.beginPath();
        ctxMap.moveTo(size * 0.5, size * 0.5);
        ctxMap.lineTo(ex, ey);
        ctxMap.stroke();
      }
      if (ctxBump) {
        ctxBump.strokeStyle = 'rgba(198,198,198,0.6)';
        ctxBump.lineWidth = 2.0;
        ctxBump.beginPath();
        ctxBump.moveTo(size * 0.5, size * 0.5);
        ctxBump.lineTo(ex, ey);
        ctxBump.stroke();
      }
    }
    for (let d = 0; d < 6; d++) {
      const dx = size * (0.28 + rand() * 0.44);
      const dy = size * (0.28 + rand() * 0.44);
      const dr = size * (0.015 + rand() * 0.012);
      if (ctxMap) {
        ctxMap.fillStyle = 'rgba(255,255,255,0.85)';
        ctxMap.beginPath();
        ctxMap.arc(dx, dy, dr, 0, Math.PI * 2);
        ctxMap.fill();
      }
      if (ctxBump) {
        ctxBump.fillStyle = 'rgb(245,245,245)';
        ctxBump.beginPath();
        ctxBump.arc(dx, dy, dr, 0, Math.PI * 2);
        ctxBump.fill();
      }
    }
  } else if (kind === 'ice') {
    if (ctxMap) {
      ctxMap.fillStyle = '#eefaff';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(140);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(34,34,34)';
      ctxRough.fillRect(0, 0, size, size);
    }
    // Crystalline ice facets & frost fractures
    for (let i = 0; i < 20; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = size * (0.14 + rand() * 0.24);
      const ang = rand() * Math.PI * 2;
      drawWrapped(size, x, y, len + 4, (wx, wy) => {
        if (ctxMap) {
          ctxMap.strokeStyle = 'rgba(255,255,255,0.75)';
          ctxMap.lineWidth = 1.6;
          ctxMap.beginPath();
          ctxMap.moveTo(wx, wy);
          ctxMap.lineTo(wx + Math.cos(ang) * len, wy + Math.sin(ang) * len);
          ctxMap.stroke();
        }
        if (ctxBump) {
          ctxBump.strokeStyle = 'rgba(72,72,72,0.52)';
          ctxBump.lineWidth = 2.0;
          ctxBump.beginPath();
          ctxBump.moveTo(wx, wy);
          ctxBump.lineTo(wx + Math.cos(ang) * len, wy + Math.sin(ang) * len);
          ctxBump.stroke();
        }
        if (ctxRough) {
          ctxRough.strokeStyle = 'rgba(138,138,138,0.6)';
          ctxRough.lineWidth = 2.4;
          ctxRough.beginPath();
          ctxRough.moveTo(wx, wy);
          ctxRough.lineTo(wx + Math.cos(ang) * len, wy + Math.sin(ang) * len);
          ctxRough.stroke();
        }
      });
    }
  } else if (kind === 'fishScale') {
    if (ctxMap) {
      ctxMap.fillStyle = '#f2f7fa';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(110);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(52,52,52)';
      ctxRough.fillRect(0, 0, size, size);
    }
    const cols = 10;
    const rows = 10;
    const cw = size / cols;
    const rh = size / rows;
    for (let r = -1; r <= rows + 1; r++) {
      for (let c = -1; c <= cols + 1; c++) {
        const cx = (c + (r % 2) * 0.5) * cw;
        const cy = r * rh;
        if (ctxMap) {
          const g = ctxMap.createRadialGradient(cx, cy, cw * 0.08, cx, cy, cw * 0.62);
          g.addColorStop(0, 'rgba(255,255,255,0.85)');
          g.addColorStop(0.75, 'rgba(226,238,246,0.55)');
          g.addColorStop(1, 'rgba(176,198,214,0.68)');
          ctxMap.fillStyle = g;
          ctxMap.beginPath();
          ctxMap.arc(cx, cy, cw * 0.56, 0, Math.PI * 2);
          ctxMap.fill();
        }
        if (ctxBump) {
          ctxBump.fillStyle = 'rgb(208,208,208)';
          ctxBump.beginPath();
          ctxBump.arc(cx, cy, cw * 0.48, 0, Math.PI * 2);
          ctxBump.fill();
          ctxBump.strokeStyle = 'rgb(58,58,58)';
          ctxBump.lineWidth = 1.4;
          ctxBump.stroke();
        }
        if (ctxRough) {
          ctxRough.strokeStyle = 'rgb(112,112,112)';
          ctxRough.lineWidth = 1.6;
          ctxRough.beginPath();
          ctxRough.arc(cx, cy, cw * 0.52, 0, Math.PI * 2);
          ctxRough.stroke();
        }
      }
    }
  } else if (kind === 'woodPlank' || kind === 'hardwoodOak' || kind === 'hardwoodWalnut' || kind === 'paintedWood') {
    const isPainted = kind === 'paintedWood';
    const isWalnut = kind === 'hardwoodWalnut';
    const isOak = kind === 'hardwoodOak';
    const baseHex = isPainted
      ? '#faf6f0'
      : isWalnut
      ? '#dfd0c4'
      : isOak
      ? '#f7ece0'
      : '#f2e8dc';
    if (ctxMap) {
      ctxMap.fillStyle = baseHex;
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(145);
    if (ctxRough) {
      ctxRough.fillStyle = isPainted ? 'rgb(118,118,118)' : isWalnut ? 'rgb(120,120,120)' : 'rgb(132,132,132)';
      ctxRough.fillRect(0, 0, size, size);
    }
    const planks = isPainted ? 4 : 8;
    const cols = isPainted ? 2 : 3;
    const ph = size / planks;
    const cw = size / cols;
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph;
      const offsetX = ((p * 0.37) % 1) * size;
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + offsetX;
        const delta = Math.round((rand() - 0.5) * (isPainted ? 10 : 28));
        const r = Math.min(255, Math.max(180, (isWalnut ? 218 : 240) + delta));
        const gCol = Math.min(255, Math.max(170, (isWalnut ? 204 : 231) + delta));
        const bCol = Math.min(255, Math.max(160, (isWalnut ? 192 : 220) + delta));
        if (ctxMap) {
          ctxMap.fillStyle = `rgba(${r},${gCol},${bCol},0.55)`;
          ctxMap.fillRect(bx, y0, cw, ph);
          // Subtle top bevel catch-light along each board
          ctxMap.fillStyle = 'rgba(255,252,246,0.22)';
          ctxMap.fillRect(bx + 1, y0 + 1.5, cw - 2, Math.max(1.5, ph * 0.08));
        }
        if (ctxRough) {
          const rv = Math.round((isPainted ? 110 : 114) + (rand() - 0.5) * 24);
          ctxRough.fillStyle = `rgb(${rv},${rv},${rv})`;
          ctxRough.fillRect(bx, y0, cw, ph);
        }
      }
      // Fine multi-strand wood grain fibers & occasional natural knots
      const grainCount = isPainted ? 7 : 11;
      for (let g = 0; g < grainCount; g++) {
        const gy = y0 + (0.08 + rand() * 0.84) * ph;
        const wave = (rand() - 0.5) * ph * 0.24;
        if (ctxMap) {
          ctxMap.strokeStyle = isPainted
            ? 'rgba(182,162,142,0.13)'
            : isWalnut
            ? 'rgba(92,58,36,0.26)'
            : 'rgba(134,94,58,0.22)';
          ctxMap.lineWidth = isPainted ? 1.0 : 1.1 + rand() * 0.9;
          ctxMap.beginPath();
          ctxMap.moveTo(0, gy);
          ctxMap.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
          ctxMap.stroke();
        }
        if (ctxBump) {
          ctxBump.strokeStyle = 'rgba(96,96,96,0.26)';
          ctxBump.lineWidth = 1.1;
          ctxBump.beginPath();
          ctxBump.moveTo(0, gy);
          ctxBump.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
          ctxBump.stroke();
        }
      }
      if (!isPainted && rand() > 0.38) {
        const kx = rand() * size;
        const ky = y0 + (0.28 + rand() * 0.44) * ph;
        const kr = ph * (0.12 + rand() * 0.09);
        drawWrapped(size, kx, ky, kr * 2.5, (wx, wy) => {
          if (ctxMap) {
            ctxMap.strokeStyle = isWalnut ? 'rgba(72,44,28,0.34)' : 'rgba(122,82,48,0.28)';
            ctxMap.lineWidth = 1.3;
            ctxMap.beginPath();
            ctxMap.ellipse(wx, wy, kr * 1.9, kr * 0.85, 0, 0, Math.PI * 2);
            ctxMap.stroke();
          }
          if (ctxBump) {
            ctxBump.strokeStyle = 'rgba(65,65,65,0.45)';
            ctxBump.lineWidth = 1.4;
            ctxBump.beginPath();
            ctxBump.ellipse(wx, wy, kr * 1.9, kr * 0.85, 0, 0, Math.PI * 2);
            ctxBump.stroke();
          }
        });
      }
      // Horizontal plank seam + staggered vertical end joints
      if (ctxMap) {
        ctxMap.strokeStyle = isPainted ? 'rgba(165,146,128,0.25)' : 'rgba(78,48,28,0.52)';
        ctxMap.lineWidth = isPainted ? 1.4 : Math.max(1.8, size * 0.005);
        ctxMap.beginPath();
        ctxMap.moveTo(0, y0);
        ctxMap.lineTo(size, y0);
        for (let c = -1; c <= cols; c++) {
          const jx = (c * cw + offsetX) % size;
          ctxMap.moveTo(jx < 0 ? jx + size : jx, y0);
          ctxMap.lineTo(jx < 0 ? jx + size : jx, y0 + ph);
        }
        ctxMap.stroke();
      }
      if (ctxBump) {
        ctxBump.strokeStyle = isPainted ? 'rgb(88,88,88)' : 'rgb(34,34,34)';
        ctxBump.lineWidth = isPainted ? 1.8 : Math.max(2.2, size * 0.006);
        ctxBump.beginPath();
        ctxBump.moveTo(0, y0);
        ctxBump.lineTo(size, y0);
        for (let c = -1; c <= cols; c++) {
          const jx = (c * cw + offsetX) % size;
          ctxBump.moveTo(jx < 0 ? jx + size : jx, y0);
          ctxBump.lineTo(jx < 0 ? jx + size : jx, y0 + ph);
        }
        ctxBump.stroke();
      }
      if (ctxRough) {
        ctxRough.strokeStyle = 'rgb(228,228,228)';
        ctxRough.lineWidth = Math.max(2.4, size * 0.006);
        ctxRough.beginPath();
        ctxRough.moveTo(0, y0);
        ctxRough.lineTo(size, y0);
        ctxRough.stroke();
      }
    }
  } else if (kind === 'wovenSail' || kind === 'cushionFabric' || kind === 'wallpaper') {
    if (ctxMap) {
      ctxMap.fillStyle = kind === 'wallpaper' ? '#fbf7f2' : '#f7f4ee';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(132);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(220,220,220)';
      ctxRough.fillRect(0, 0, size, size);
    }
    const step = kind === 'wovenSail' ? 8 : kind === 'wallpaper' ? 8 : 5;
    for (let i = 0; i < size; i += step) {
      if (ctxMap) {
        ctxMap.strokeStyle = kind === 'wallpaper' ? 'rgba(196,184,174,0.11)' : 'rgba(176,164,154,0.22)';
        ctxMap.lineWidth = 1;
        ctxMap.beginPath();
        ctxMap.moveTo(i, 0);
        ctxMap.lineTo(i, size);
        ctxMap.moveTo(0, i);
        ctxMap.lineTo(size, i);
        ctxMap.stroke();
      }
      if (ctxBump) {
        ctxBump.strokeStyle = 'rgba(88,88,88,0.34)';
        ctxBump.lineWidth = 1.1;
        ctxBump.beginPath();
        ctxBump.moveTo(i, 0);
        ctxBump.lineTo(i, size);
        ctxBump.moveTo(0, i);
        ctxBump.lineTo(size, i);
        ctxBump.stroke();
      }
    }
    if (kind === 'wovenSail') {
      // Stitched horizontal reefing seams
      for (let sy = size * 0.25; sy < size; sy += size * 0.25) {
        if (ctxMap) {
          ctxMap.strokeStyle = 'rgba(155,140,122,0.42)';
          ctxMap.setLineDash([5, 4]);
          ctxMap.lineWidth = 1.5;
          ctxMap.beginPath();
          ctxMap.moveTo(0, sy);
          ctxMap.lineTo(size, sy);
          ctxMap.stroke();
          ctxMap.setLineDash([]);
        }
        if (ctxBump) {
          ctxBump.strokeStyle = 'rgb(70,70,70)';
          ctxBump.lineWidth = 2;
          ctxBump.beginPath();
          ctxBump.moveTo(0, sy);
          ctxBump.lineTo(size, sy);
          ctxBump.stroke();
        }
      }
    } else if (kind === 'cushionFabric') {
      // Cozy bouclé slub yarn flecks
      const flecks = Math.round(size * 0.55);
      for (let f = 0; f < flecks; f++) {
        const fx = rand() * size;
        const fy = rand() * size;
        const fl = 2.5 + rand() * 4.5;
        const light = rand() > 0.45;
        drawWrapped(size, fx, fy, fl + 2, (wx, wy) => {
          if (ctxMap) {
            ctxMap.strokeStyle = light ? 'rgba(255,255,255,0.42)' : 'rgba(150,136,126,0.18)';
            ctxMap.lineWidth = 1.4;
            ctxMap.beginPath();
            ctxMap.moveTo(wx, wy);
            ctxMap.lineTo(wx + fl, wy + (rand() - 0.5) * 2);
            ctxMap.stroke();
          }
          if (ctxBump) {
            ctxBump.strokeStyle = light ? 'rgba(218,218,218,0.48)' : 'rgba(78,78,78,0.42)';
            ctxBump.lineWidth = 1.6;
            ctxBump.beginPath();
            ctxBump.moveTo(wx, wy);
            ctxBump.lineTo(wx + fl, wy);
            ctxBump.stroke();
          }
        });
      }
    } else if (kind === 'wallpaper') {
      // Subtle vertical silk damask pinstripes + botanical quatrefoil medallions
      const stripeStep = size / 8;
      for (let sx = 0; sx < size; sx += stripeStep) {
        if (ctxMap) {
          ctxMap.fillStyle = 'rgba(255,255,255,0.28)';
          ctxMap.fillRect(sx, 0, stripeStep * 0.42, size);
        }
        if (ctxRough) {
          ctxRough.fillStyle = 'rgb(162,162,162)';
          ctxRough.fillRect(sx, 0, stripeStep * 0.42, size);
        }
      }
      const cell = size / 4;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const cx = (c + (r % 2) * 0.5) * cell;
          const cy = (r + 0.5) * cell;
          drawWrapped(size, cx, cy, cell, (wx, wy) => {
            for (let p = 0; p < 4; p++) {
              const a = (p / 4) * Math.PI * 2;
              const px = wx + Math.cos(a) * cell * 0.11;
              const py = wy + Math.sin(a) * cell * 0.11;
              if (ctxMap) {
                ctxMap.fillStyle = 'rgba(255,255,255,0.52)';
                ctxMap.beginPath();
                ctxMap.ellipse(px, py, cell * 0.085, cell * 0.052, a, 0, Math.PI * 2);
                ctxMap.fill();
              }
              if (ctxBump) {
                ctxBump.fillStyle = 'rgba(188,188,188,0.48)';
                ctxBump.beginPath();
                ctxBump.ellipse(px, py, cell * 0.085, cell * 0.052, a, 0, Math.PI * 2);
                ctxBump.fill();
              }
              if (ctxRough) {
                ctxRough.fillStyle = 'rgb(142,142,142)';
                ctxRough.beginPath();
                ctxRough.ellipse(px, py, cell * 0.085, cell * 0.052, a, 0, Math.PI * 2);
                ctxRough.fill();
              }
            }
            if (ctxMap) {
              ctxMap.fillStyle = 'rgba(222,208,194,0.34)';
              ctxMap.beginPath();
              ctxMap.arc(wx, wy, cell * 0.036, 0, Math.PI * 2);
              ctxMap.fill();
            }
          });
        }
      }
    }
  } else if (kind === 'plaster') {
    if (ctxMap) {
      ctxMap.fillStyle = '#f8f4ee';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(128);
    for (let i = 0; i < Math.round(size * 0.35); i++) {
      const px = rand() * size;
      const py = rand() * size;
      const pr = size * (0.04 + rand() * 0.08);
      const v = rand() > 0.5;
      drawWrapped(size, px, py, pr + 2, (wx, wy) => {
        if (ctxMap) {
          ctxMap.fillStyle = v ? 'rgba(255,255,255,0.22)' : 'rgba(218,205,190,0.18)';
          ctxMap.beginPath();
          ctxMap.arc(wx, wy, pr, 0, Math.PI * 2);
          ctxMap.fill();
        }
        if (ctxBump) {
          ctxBump.fillStyle = v ? 'rgba(176,176,176,0.28)' : 'rgba(84,84,84,0.26)';
          ctxBump.beginPath();
          ctxBump.arc(wx, wy, pr, 0, Math.PI * 2);
          ctxBump.fill();
        }
      });
    }
  } else if (kind === 'shingle') {
    if (ctxMap) {
      ctxMap.fillStyle = '#ede8e4';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(135);
    const rows = 8;
    const cols = 6;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r <= rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const cx = (c + (r % 2) * 0.5) * cw;
        const cy = r * rh;
        if (ctxMap) {
          ctxMap.fillStyle = `rgba(${226 + (rand() * 28) | 0},${222 + (rand() * 26) | 0},${220 + (rand() * 24) | 0},0.45)`;
          ctxMap.fillRect(cx, cy, cw, rh);
          ctxMap.strokeStyle = 'rgba(105,94,88,0.42)';
          ctxMap.lineWidth = 1.6;
          ctxMap.beginPath();
          ctxMap.arc(cx + cw * 0.5, cy + rh * 0.45, cw * 0.5, 0, Math.PI);
          ctxMap.stroke();
        }
        if (ctxBump) {
          ctxBump.strokeStyle = 'rgb(44,44,44)';
          ctxBump.lineWidth = 2.0;
          ctxBump.beginPath();
          ctxBump.arc(cx + cw * 0.5, cy + rh * 0.45, cw * 0.5, 0, Math.PI);
          ctxBump.stroke();
        }
      }
    }
  } else if (kind === 'masonry' || kind === 'brick') {
    if (ctxMap) {
      ctxMap.fillStyle = kind === 'brick' ? '#ede4dc' : '#e6e4e8';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(52);
    const rows = kind === 'brick' ? 10 : 5;
    const cols = kind === 'brick' ? 5 : 4;
    const rh = size / rows;
    const cw = size / cols;
    const pad = Math.max(2, size * 0.013);
    for (let r = 0; r < rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const bx = (c + (r % 2) * 0.5) * cw + pad;
        const by = r * rh + pad;
        const bw = cw - pad * 2;
        const bh = rh - pad * 2;
        const tone = Math.round(210 + rand() * 42);
        const warmShift = Math.round((rand() - 0.5) * 18);
        if (ctxMap) {
          ctxMap.fillStyle =
            kind === 'brick'
              ? `rgb(${Math.min(255, tone + warmShift)},${Math.max(150, tone - 24)},${Math.max(140, tone - 34)})`
              : `rgb(${tone},${tone - 2},${tone})`;
          ctxMap.fillRect(bx, by, bw, bh);
          ctxMap.fillStyle = 'rgba(255,250,244,0.22)';
          ctxMap.fillRect(bx, by, bw, Math.max(1.5, bh * 0.16));
          ctxMap.fillStyle = 'rgba(72,48,40,0.16)';
          ctxMap.fillRect(bx, by + bh * 0.84, bw, bh * 0.16);
        }
        if (ctxBump) {
          const bVal = Math.round(176 + rand() * 58);
          ctxBump.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          ctxBump.fillRect(bx, by, bw, bh);
        }
      }
    }
  } else if (kind === 'marble') {
    if (ctxMap) {
      ctxMap.fillStyle = '#fcfafe';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(128);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(68,68,68)';
      ctxRough.fillRect(0, 0, size, size);
    }
    for (let i = 0; i < 16; i++) {
      const y0 = rand() * size;
      const w = 0.8 + rand() * 2.8;
      if (ctxMap) {
        ctxMap.strokeStyle = i % 3 === 0 ? 'rgba(218,198,158,0.24)' : 'rgba(166,158,186,0.28)';
        ctxMap.lineWidth = w;
        ctxMap.beginPath();
        ctxMap.moveTo(0, y0);
        ctxMap.bezierCurveTo(
          size * 0.33,
          y0 + (rand() - 0.5) * size * 0.22,
          size * 0.66,
          y0 + (rand() - 0.5) * size * 0.22,
          size,
          y0
        );
        ctxMap.stroke();
      }
      if (ctxBump) {
        ctxBump.strokeStyle = 'rgba(104,104,104,0.24)';
        ctxBump.lineWidth = w;
        ctxBump.beginPath();
        ctxBump.moveTo(0, y0);
        ctxBump.lineTo(size, y0);
        ctxBump.stroke();
      }
      if (ctxRough) {
        ctxRough.strokeStyle = 'rgb(118,118,118)';
        ctxRough.lineWidth = w * 1.4;
        ctxRough.beginPath();
        ctxRough.moveTo(0, y0);
        ctxRough.lineTo(size, y0);
        ctxRough.stroke();
      }
    }
  } else if (kind === 'copperBrushed') {
    fillBump(128);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(88,88,88)';
      ctxRough.fillRect(0, 0, size, size);
    }
    for (let y = 0; y < size; y += 3) {
      const shade = Math.round(115 + rand() * 34);
      if (ctxBump) {
        ctxBump.strokeStyle = `rgb(${shade},${shade},${shade})`;
        ctxBump.lineWidth = 1.2;
        ctxBump.beginPath();
        ctxBump.moveTo(0, y);
        ctxBump.lineTo(size, y);
        ctxBump.stroke();
      }
      if (ctxRough) {
        const rv = Math.round(72 + rand() * 48);
        ctxRough.strokeStyle = `rgb(${rv},${rv},${rv})`;
        ctxRough.beginPath();
        ctxRough.moveTo(0, y);
        ctxRough.lineTo(size, y);
        ctxRough.stroke();
      }
    }
  } else if (kind === 'cork' || kind === 'terracotta' || kind === 'pottingSoil') {
    const base =
      kind === 'pottingSoil' ? '#ded8d0' : kind === 'terracotta' ? '#f5e8e0' : '#f2e6d8';
    if (ctxMap) {
      ctxMap.fillStyle = base;
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(124);
    const specks = Math.round(size * (kind === 'pottingSoil' ? 1.1 : 0.7));
    for (let i = 0; i < specks; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const sr = size * (0.012 + rand() * 0.026);
      const light = rand() > 0.5;
      drawWrapped(size, sx, sy, sr + 2, (wx, wy) => {
        if (ctxMap) {
          ctxMap.fillStyle = light ? 'rgba(255,250,242,0.36)' : 'rgba(115,82,58,0.34)';
          ctxMap.beginPath();
          ctxMap.arc(wx, wy, sr, 0, Math.PI * 2);
          ctxMap.fill();
        }
        if (ctxBump) {
          ctxBump.fillStyle = light ? 'rgba(218,218,218,0.48)' : 'rgba(54,54,54,0.48)';
          ctxBump.beginPath();
          ctxBump.arc(wx, wy, sr, 0, Math.PI * 2);
          ctxBump.fill();
        }
      });
    }
  } else if (kind === 'parchment') {
    if (ctxMap) {
      ctxMap.fillStyle = '#fcf6e6';
      ctxMap.fillRect(0, 0, size, size);
      // Warm ruled manuscript lines & wax seal flourish
      ctxMap.strokeStyle = 'rgba(148,118,86,0.36)';
      ctxMap.lineWidth = 1.6;
      for (let y = size * 0.18; y < size * 0.84; y += size * 0.11) {
        ctxMap.beginPath();
        ctxMap.moveTo(size * 0.14, y);
        ctxMap.lineTo(size * (0.64 + rand() * 0.2), y);
        ctxMap.stroke();
      }
      ctxMap.fillStyle = 'rgba(216,78,94,0.65)';
      ctxMap.beginPath();
      ctxMap.arc(size * 0.78, size * 0.78, size * 0.075, 0, Math.PI * 2);
      ctxMap.fill();
    }
    fillBump(132);
  } else if (kind === 'rope') {
    if (ctxMap) {
      ctxMap.fillStyle = '#f2e8d4';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(110);
    const bands = 10;
    const step = size / bands;
    for (let i = -bands; i <= bands * 2; i++) {
      if (ctxMap) {
        ctxMap.strokeStyle = 'rgba(136,104,68,0.45)';
        ctxMap.lineWidth = step * 0.38;
        ctxMap.beginPath();
        ctxMap.moveTo(i * step, 0);
        ctxMap.lineTo((i + 2) * step, size);
        ctxMap.stroke();
      }
      if (ctxBump) {
        ctxBump.strokeStyle = 'rgb(218,218,218)';
        ctxBump.lineWidth = step * 0.48;
        ctxBump.beginPath();
        ctxBump.moveTo(i * step, 0);
        ctxBump.lineTo((i + 2) * step, size);
        ctxBump.stroke();
      }
    }
  } else if (kind === 'ceramicTile' || kind === 'spaTile') {
    if (ctxMap) {
      ctxMap.fillStyle = kind === 'spaTile' ? '#e8dfd6' : '#e9e2d8';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(60);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(232,232,232)'; // matte grout
      ctxRough.fillRect(0, 0, size, size);
    }
    const grid = kind === 'spaTile' ? 6 : 4;
    const cell = size / grid;
    const pad = Math.max(2, cell * 0.055);
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const tx = c * cell + pad;
        const ty = r * cell + pad;
        const tw = cell - pad * 2;
        const tone = Math.round(236 + rand() * 18);
        if (ctxMap) {
          const gr = ctxMap.createLinearGradient(tx, ty, tx + tw, ty + tw);
          gr.addColorStop(0, `rgb(${Math.min(255, tone + 6)},${Math.min(255, tone + 6)},${Math.min(255, tone + 5)})`);
          gr.addColorStop(1, `rgb(${tone - 10},${tone - 12},${tone - 14})`);
          ctxMap.fillStyle = gr;
          ctxMap.fillRect(tx, ty, tw, tw);
          ctxMap.strokeStyle = 'rgba(255,255,255,0.65)';
          ctxMap.lineWidth = 1.6;
          ctxMap.strokeRect(tx + 1.5, ty + 1.5, tw - 3, tw - 3);
        }
        if (ctxBump) {
          ctxBump.fillStyle = 'rgb(218,218,218)';
          ctxBump.fillRect(tx, ty, tw, tw);
        }
        if (ctxRough) {
          const rv = kind === 'spaTile' ? 84 : 64;
          ctxRough.fillStyle = `rgb(${rv},${rv},${rv})`; // glossy ceramic glaze center
          ctxRough.fillRect(tx + 2, ty + 2, tw - 4, tw - 4);
        }
      }
    }
  } else if (kind === 'flagstone') {
    if (ctxMap) {
      ctxMap.fillStyle = '#bfb9ac';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(54);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(240,240,240)';
      ctxRough.fillRect(0, 0, size, size);
    }
    const slabs = [
      [0.03, 0.03, 0.44, 0.38],
      [0.51, 0.03, 0.45, 0.28],
      [0.51, 0.35, 0.45, 0.34],
      [0.03, 0.45, 0.44, 0.51],
      [0.51, 0.73, 0.45, 0.23],
    ];
    for (const [sx, sy, sw, sh] of slabs) {
      const x = sx * size;
      const y = sy * size;
      const w = sw * size;
      const h = sh * size;
      const shade = Math.round(216 + rand() * 34);
      if (ctxMap) {
        ctxMap.fillStyle = `rgb(${shade},${shade - 2},${shade - 7})`;
        ctxMap.fillRect(x, y, w, h);
        ctxMap.strokeStyle = 'rgba(255,252,245,0.34)';
        ctxMap.lineWidth = 2;
        ctxMap.strokeRect(x + 2, y + 2, w - 4, h - 4);
      }
      if (ctxBump) {
        const bVal = Math.round(182 + rand() * 52);
        ctxBump.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
        ctxBump.fillRect(x, y, w, h);
      }
      if (ctxRough) {
        const rv = Math.round(156 + rand() * 32);
        ctxRough.fillStyle = `rgb(${rv},${rv},${rv})`;
        ctxRough.fillRect(x, y, w, h);
      }
    }
    // Mineral stone flecks across flagstones
    for (let i = 0; i < Math.round(size * 0.45); i++) {
      const px = rand() * size;
      const py = rand() * size;
      const pr = size * (0.006 + rand() * 0.012);
      if (ctxMap) {
        ctxMap.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(98,108,88,0.18)';
        ctxMap.beginPath();
        ctxMap.arc(px, py, pr, 0, Math.PI * 2);
        ctxMap.fill();
      }
    }
  } else if (kind === 'wainscot') {
    if (ctxMap) {
      ctxMap.fillStyle = '#f8f0e6';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(172);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(142,142,142)';
      ctxRough.fillRect(0, 0, size, size);
    }
    const panels = 4;
    const pw = size / panels;
    const padX = pw * 0.14;
    const padTop = size * 0.11;
    const padBot = size * 0.14;
    for (let i = 0; i < panels; i++) {
      const px = i * pw;
      const rx = px + padX;
      const rw = pw - padX * 2;
      const rh = size - padTop - padBot;
      if (ctxMap) {
        // Recessed Shaker panel interior + bevel trim
        ctxMap.fillStyle = 'rgba(218,194,172,0.44)';
        ctxMap.fillRect(rx, padTop, rw, rh);
        ctxMap.strokeStyle = 'rgba(126,90,60,0.46)';
        ctxMap.lineWidth = Math.max(2, size * 0.008);
        ctxMap.strokeRect(rx, padTop, rw, rh);
        ctxMap.strokeStyle = 'rgba(255,252,248,0.68)';
        ctxMap.lineWidth = Math.max(1.5, size * 0.005);
        ctxMap.strokeRect(rx + 3, padTop + 3, rw - 6, rh - 6);
        // Vertical stile bead line
        ctxMap.strokeStyle = 'rgba(136,102,72,0.28)';
        ctxMap.lineWidth = 1.6;
        ctxMap.beginPath();
        ctxMap.moveTo(px, 0);
        ctxMap.lineTo(px, size);
        ctxMap.stroke();
      }
      if (ctxBump) {
        ctxBump.fillStyle = 'rgb(112,112,112)';
        ctxBump.fillRect(rx + 2, padTop + 2, rw - 4, rh - 4);
        ctxBump.strokeStyle = 'rgb(52,52,52)';
        ctxBump.lineWidth = Math.max(2.5, size * 0.01);
        ctxBump.strokeRect(rx, padTop, rw, rh);
      }
      if (ctxRough) {
        ctxRough.fillStyle = 'rgb(168,168,168)';
        ctxRough.fillRect(rx, padTop, rw, rh);
      }
    }
  } else if (kind === 'braidedRug') {
    const cx = size * 0.5;
    const cy = size * 0.5;
    if (ctxMap) {
      ctxMap.fillStyle = '#ffe5ee';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(124);
    const cols = ['#ffeaf1', '#f9bdd1', '#fff5dc', '#f59eb9', '#ffd4e3', '#e7d6ff'];
    const stepR = size * 0.048;
    for (let r = size * 0.48; r > 6; r -= stepR) {
      const ci = Math.floor(r / stepR) % cols.length;
      if (ctxMap) {
        ctxMap.strokeStyle = cols[ci];
        ctxMap.lineWidth = stepR * 0.92;
        ctxMap.beginPath();
        ctxMap.arc(cx, cy, r, 0, Math.PI * 2);
        ctxMap.stroke();
        // Diagonal braided yarn stitch ticks around each concentric ring
        ctxMap.strokeStyle = 'rgba(195,140,160,0.34)';
        ctxMap.lineWidth = 1.5;
        ctxMap.setLineDash([4, 5]);
        ctxMap.beginPath();
        ctxMap.arc(cx, cy, r, 0, Math.PI * 2);
        ctxMap.stroke();
        ctxMap.setLineDash([]);
      }
      if (ctxBump) {
        ctxBump.strokeStyle = ci % 2 === 0 ? 'rgb(218,218,218)' : 'rgb(118,118,118)';
        ctxBump.lineWidth = stepR * 0.72;
        ctxBump.beginPath();
        ctxBump.arc(cx, cy, r, 0, Math.PI * 2);
        ctxBump.stroke();
      }
    }
  } else if (kind === 'studyRug') {
    if (ctxMap) {
      ctxMap.fillStyle = '#3f8368';
      ctxMap.fillRect(0, 0, size, size);
      // Warm cream fringe along left/right ends
      ctxMap.fillStyle = '#f8eedc';
      for (let fy = 4; fy < size; fy += size * 0.03) {
        ctxMap.fillRect(0, fy, size * 0.03, size * 0.014);
        ctxMap.fillRect(size * 0.97, fy, size * 0.03, size * 0.014);
      }
      ctxMap.strokeStyle = '#ffd670';
      ctxMap.lineWidth = size * 0.04;
      ctxMap.strokeRect(size * 0.08, size * 0.08, size * 0.84, size * 0.84);
      ctxMap.strokeStyle = '#255442';
      ctxMap.lineWidth = size * 0.022;
      ctxMap.strokeRect(size * 0.145, size * 0.145, size * 0.71, size * 0.71);
      ctxMap.strokeStyle = 'rgba(255,232,175,0.55)';
      ctxMap.lineWidth = size * 0.01;
      ctxMap.strokeRect(size * 0.18, size * 0.18, size * 0.64, size * 0.64);
      // Central botanical lotus medallion & corner rosettes
      for (const [rx, ry, rr] of [
        [0.5, 0.5, 0.16],
        [0.24, 0.24, 0.055],
        [0.76, 0.24, 0.055],
        [0.24, 0.76, 0.055],
        [0.76, 0.76, 0.055],
      ]) {
        ctxMap.fillStyle = 'rgba(255,214,112,0.42)';
        ctxMap.beginPath();
        ctxMap.arc(size * rx, size * ry, size * rr, 0, Math.PI * 2);
        ctxMap.fill();
        ctxMap.strokeStyle = '#ffe59c';
        ctxMap.lineWidth = 2;
        ctxMap.stroke();
      }
    }
    fillBump(128);
    if (ctxBump) {
      for (let y = 0; y < size; y += 4) {
        ctxBump.strokeStyle = 'rgba(165,165,165,0.3)';
        ctxBump.lineWidth = 1.5;
        ctxBump.beginPath();
        ctxBump.moveTo(0, y);
        ctxBump.lineTo(size, y);
        ctxBump.stroke();
      }
      ctxBump.strokeStyle = 'rgb(218,218,218)';
      ctxBump.lineWidth = size * 0.036;
      ctxBump.strokeRect(size * 0.08, size * 0.08, size * 0.84, size * 0.84);
    }
  } else if (kind === 'quilt') {
    if (ctxMap) {
      ctxMap.fillStyle = '#ffeef4';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(166);
    const cells = 4;
    const cs = size / cells;
    const patches = ['#ffd0e0', '#fff4d8', '#d9f2ec', '#e9dcff'];
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const px = c * cs;
        const py = r * cs;
        if (ctxMap) {
          ctxMap.fillStyle = patches[(r + c) % patches.length];
          ctxMap.fillRect(px, py, cs, cs);
          ctxMap.strokeStyle = 'rgba(255,255,255,0.78)';
          ctxMap.setLineDash([5, 4]);
          ctxMap.lineWidth = 1.8;
          ctxMap.strokeRect(px + 3, py + 3, cs - 6, cs - 6);
          ctxMap.setLineDash([]);
          // Cozy cross-stitch diamond center inside every patch
          ctxMap.strokeStyle = 'rgba(220,165,185,0.45)';
          ctxMap.lineWidth = 1.5;
          ctxMap.beginPath();
          ctxMap.moveTo(px + cs * 0.5, py + cs * 0.25);
          ctxMap.lineTo(px + cs * 0.75, py + cs * 0.5);
          ctxMap.lineTo(px + cs * 0.5, py + cs * 0.75);
          ctxMap.lineTo(px + cs * 0.25, py + cs * 0.5);
          ctxMap.closePath();
          ctxMap.stroke();
        }
        if (ctxBump) {
          ctxBump.strokeStyle = 'rgb(62,62,62)';
          ctxBump.lineWidth = 2.8;
          ctxBump.strokeRect(px, py, cs, cs);
        }
      }
    }
  } else if (kind === 'wovenCarpet') {
    if (ctxMap) {
      ctxMap.fillStyle = '#f5eff4';
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(128);
    // Tailored wool herringbone pile + golden side selvedge piping
    const rib = Math.max(4, Math.round(size / 40));
    for (let y = 0; y < size; y += rib) {
      for (let x = 0; x < size; x += rib) {
        const up = ((x / rib + y / rib) | 0) % 2 === 0;
        if (ctxMap) {
          ctxMap.fillStyle = up ? 'rgba(255,255,255,0.22)' : 'rgba(132,96,116,0.12)';
          ctxMap.fillRect(x, y, rib - 0.5, rib - 0.5);
        }
        if (ctxBump) {
          ctxBump.fillStyle = up ? 'rgb(168,168,168)' : 'rgb(104,104,104)';
          ctxBump.fillRect(x, y, rib - 0.5, rib - 0.5);
        }
      }
    }
    if (ctxMap) {
      ctxMap.fillStyle = '#f6d178';
      ctxMap.fillRect(size * 0.045, 0, size * 0.025, size);
      ctxMap.fillRect(size * 0.93, 0, size * 0.025, size);
    }
  } else if (kind === 'shojiLattice') {
    if (ctxMap) {
      ctxMap.fillStyle = '#fff9ee';
      ctxMap.fillRect(0, 0, size, size);
      const grad = ctxMap.createRadialGradient(size * 0.5, size * 0.45, size * 0.08, size * 0.5, size * 0.5, size * 0.65);
      grad.addColorStop(0, 'rgba(255,252,240,0.95)');
      grad.addColorStop(1, 'rgba(232,216,192,0.55)');
      ctxMap.fillStyle = grad;
      ctxMap.fillRect(0, 0, size, size);
    }
    fillBump(110);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(218,218,218)';
      ctxRough.fillRect(0, 0, size, size);
    }
    const cols = 4;
    const rows = 6;
    const cw = size / cols;
    const rh = size / rows;
    const barW = Math.max(3, size * 0.02);
    for (let c = 0; c <= cols; c++) {
      const bx = c * cw - barW * 0.5;
      if (ctxMap) {
        ctxMap.fillStyle = '#6e4933';
        ctxMap.fillRect(bx, 0, barW, size);
      }
      if (ctxBump) {
        ctxBump.fillStyle = 'rgb(228,228,228)';
        ctxBump.fillRect(bx, 0, barW, size);
      }
      if (ctxRough) {
        ctxRough.fillStyle = 'rgb(112,112,112)';
        ctxRough.fillRect(bx, 0, barW, size);
      }
    }
    for (let r = 0; r <= rows; r++) {
      const by = r * rh - barW * 0.5;
      if (ctxMap) {
        ctxMap.fillStyle = '#6e4933';
        ctxMap.fillRect(0, by, size, barW);
      }
      if (ctxBump) {
        ctxBump.fillStyle = 'rgb(228,228,228)';
        ctxBump.fillRect(0, by, size, barW);
      }
      if (ctxRough) {
        ctxRough.fillStyle = 'rgb(112,112,112)';
        ctxRough.fillRect(0, by, size, barW);
      }
    }
  } else if (kind === 'mirrorGlass') {
    if (ctxMap) {
      const grad = ctxMap.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#f8feff');
      grad.addColorStop(0.28, '#dff3ff');
      grad.addColorStop(0.55, '#c2e4f8');
      grad.addColorStop(0.75, '#f0faff');
      grad.addColorStop(1, '#d2ecfa');
      ctxMap.fillStyle = grad;
      ctxMap.fillRect(0, 0, size, size);
      // Crisp oblique specular light ribbons across mirror face
      ctxMap.fillStyle = 'rgba(255,255,255,0.45)';
      ctxMap.beginPath();
      ctxMap.moveTo(size * 0.16, 0);
      ctxMap.lineTo(size * 0.34, 0);
      ctxMap.lineTo(size * 0.08, size);
      ctxMap.lineTo(-size * 0.1, size);
      ctxMap.closePath();
      ctxMap.fill();
      ctxMap.fillStyle = 'rgba(255,255,255,0.28)';
      ctxMap.beginPath();
      ctxMap.moveTo(size * 0.44, 0);
      ctxMap.lineTo(size * 0.51, 0);
      ctxMap.lineTo(size * 0.25, size);
      ctxMap.lineTo(size * 0.18, size);
      ctxMap.closePath();
      ctxMap.fill();
    }
    fillBump(128);
    if (ctxRough) {
      ctxRough.fillStyle = 'rgb(16,16,16)';
      ctxRough.fillRect(0, 0, size, size);
    }
  }

  const isCutoutFrond = kind === 'foliageFrond' || kind === 'pineFrond';
  const set: WorldPBRTextureSet = {
    map: kind !== 'copperBrushed' ? finalizeCanvasTex(cMap, THREE.SRGBColorSpace, !isCutoutFrond) : undefined,
    bumpMap: ctxBump ? finalizeCanvasTex(cBump, THREE.NoColorSpace, !isCutoutFrond) : undefined,
    roughnessMap: cRough ? finalizeCanvasTex(cRough, THREE.NoColorSpace, !isCutoutFrond) : undefined,
  };
  return set;
}

/**
 * Returns a cached PBR texture set for a world, nature, architecture, or interior material.
 * Optionally wraps repeatX/repeatY cleanly via shared Canvas source clones.
 */
export function getWorldTextureSet(
  kind: WorldTexKind,
  repeatX = 1,
  repeatY = 1
): WorldPBRTextureSet {
  let base = baseSetCache.get(kind);
  if (!base) {
    base = buildWorldTextureSet(kind);
    baseSetCache.set(kind, base);
  }
  if (Math.abs(repeatX - 1) < 0.001 && Math.abs(repeatY - 1) < 0.001) {
    return base;
  }
  return {
    map: getRepeatedClone(`${kind}_map`, base.map, repeatX, repeatY),
    bumpMap: getRepeatedClone(`${kind}_bump`, base.bumpMap, repeatX, repeatY),
    roughnessMap: getRepeatedClone(`${kind}_rough`, base.roughnessMap, repeatX, repeatY),
  };
}

/**
 * Cleanly disposes all world texture caches when tearing down the 3D engine.
 */
export function disposeAllWorldTextures(): void {
  baseSetCache.forEach((set) => {
    set.map?.dispose();
    set.bumpMap?.dispose();
    set.roughnessMap?.dispose();
  });
  baseSetCache.clear();
  tiledCloneCache.forEach((t) => t.dispose());
  tiledCloneCache.clear();
  if (cachedCausticTex) {
    cachedCausticTex.dispose();
    cachedCausticTex = null;
  }
  if (cachedDetailTex) {
    cachedDetailTex.dispose();
    cachedDetailTex = null;
  }
}
