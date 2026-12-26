/**
 * Mochi Meadows 2 — Procedural 3D Character & Companion Texture Library
 * Generates cached, device-budgeted CanvasTextures for sculpted Mochi faces,
 * body coat patterns, species belly shading, hair strand angel-ring sheen,
 * plush/velvet/pearl/silk fur surfaces, and fabric weaves (knit/cotton/denim/brocade/fleece/leather).
 */

import * as THREE from 'three';
import { PlayerLook, shadeColor } from './engine';
import { isHumanSpecies, isFemaleHumanSpecies } from './constants';

export type CoatFinishKind = 'plush' | 'velvet' | 'pearl' | 'silk';
export type FabricKind = 'knit' | 'cotton' | 'denim' | 'brocade' | 'fleece' | 'leather';
export type CompanionTexKind =
  | 'gloom_button'
  | 'gloria_agate'
  | 'gary_slate'
  | 'moth_wing'
  | 'bee_wing'
  | 'whale_belly'
  | 'frog_skin';

let cachedCompactFlag: boolean | null = null;

export function isCompactMochiDevice(): boolean {
  if (cachedCompactFlag !== null) return cachedCompactFlag;
  if (typeof window === 'undefined') return false;
  const coarse =
    'ontouchstart' in window ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
  cachedCompactFlag =
    window.innerWidth < 640 ||
    window.innerHeight <= 520 ||
    (coarse && Math.min(window.innerWidth, window.innerHeight) <= 1024);
  return cachedCompactFlag;
}

const faceTextureCache = new Map<string, THREE.CanvasTexture>();
const irisTextureCache = new Map<string, THREE.CanvasTexture>();
const headTextureCache = new Map<string, THREE.CanvasTexture>();
const bodyTextureCache = new Map<string, THREE.CanvasTexture>();
const bellyTextureCache = new Map<string, THREE.CanvasTexture>();
const companionTexCache = new Map<CompanionTexKind, THREE.CanvasTexture>();
const furMapsCache = new Map<CoatFinishKind, { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }>();
const fabricMapsCache = new Map<FabricKind, { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }>();
const patternedFabricMapsCache = new Map<string, { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }>();
export type HairTextureKind = 'silky' | 'wavy' | 'curly' | 'coily' | 'feathered' | 'braided';
export interface HairTexturePack {
  map: THREE.CanvasTexture;
  cardMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}
const hairMapsCache = new Map<HairTextureKind, HairTexturePack>();
let softShadowTex: THREE.CanvasTexture | null = null;

const _coatTmpColor = new THREE.Color();
const _coatHollowColor = new THREE.Color('#9e9ea8');
const _coatHsl = { h: 0, s: 0, l: 0 };

export function resolvePlushCoatHex(
  hex: string | undefined,
  bloomQ: number,
  fallback = '#ffb3c7'
): string {
  try {
    _coatTmpColor.set(hex || fallback);
  } catch {
    _coatTmpColor.set(fallback);
  }
  const bloomT = THREE.MathUtils.clamp(bloomQ / 4, 0, 1);
  if (bloomT < 1) {
    _coatTmpColor.lerp(_coatHollowColor, 1 - bloomT);
  } else {
    const maxC = Math.max(_coatTmpColor.r, _coatTmpColor.g, _coatTmpColor.b);
    const minC = Math.min(_coatTmpColor.r, _coatTmpColor.g, _coatTmpColor.b);
    const chroma = maxC - minC;
    if (chroma >= 0.08) {
      _coatTmpColor.getHSL(_coatHsl);
      const nextS = Math.min(1.0, _coatHsl.s + 0.16 * (1 - _coatHsl.s * 0.3));
      const nextL = Math.max(
        0.08,
        Math.min(0.92, _coatHsl.l - 0.025 * Math.min(1, chroma * 2.2))
      );
      _coatTmpColor.setHSL(_coatHsl.h, nextS, nextL);
    }
  }
  return `#${_coatTmpColor.getHexString()}`;
}

function setLru<T extends THREE.Texture>(cache: Map<string, T>, key: string, tex: T, maxSize: number): T {
  if (cache.size >= maxSize) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) {
      cache.get(firstKey)?.dispose();
      cache.delete(firstKey);
    }
  }
  cache.set(key, tex);
  return tex;
}

function mixHex(aHex: string, bHex: string, t: number): string {
  const c1 = new THREE.Color(aHex);
  const c2 = new THREE.Color(bHex);
  c1.lerp(c2, THREE.MathUtils.clamp(t, 0, 1));
  return `#${c1.getHexString()}`;
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  repeat = false,
  aniso?: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  if (aniso) tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  pts = 5
): void {
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / pts - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function getOrCreateIrisTexture(
  eyeStyle: number,
  irisHex: string,
  sp: string,
  bloomQ: number
): THREE.CanvasTexture {
  const compact = isCompactMochiDevice();
  const key = `${compact ? 1 : 0}|${eyeStyle}|${irisHex}|${sp}|${bloomQ}`;
  const existing = irisTextureCache.get(key);
  if (existing) {
    irisTextureCache.delete(key);
    irisTextureCache.set(key, existing);
    return existing;
  }

  const size = compact ? 128 : 256;
  const S = size / 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    const R = size * 0.485;
    const bloomT = THREE.MathUtils.clamp(bloomQ / 4, 0, 1);
    const effIris = mixHex('#9a9ca8', irisHex || '#46325c', bloomT);

    ctx.clearRect(0, 0, size, size);

    // Outer limbal dark ring + clip inside circular iris disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    // Rich multi-stop Nintendo/Pokemon jewel iris gradient
    const baseGrad = ctx.createLinearGradient(cx, cy - R, cx, cy + R);
    baseGrad.addColorStop(0.0, mixHex(effIris, '#0c0518', 0.76));
    baseGrad.addColorStop(0.32, mixHex(effIris, '#1e0f36', 0.24));
    baseGrad.addColorStop(0.64, effIris);
    baseGrad.addColorStop(0.88, mixHex(effIris, '#fff8ff', 0.6));
    baseGrad.addColorStop(1.0, mixHex(effIris, '#180c28', 0.3));
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // High-density iris stroma fiber striations + prismatic gemstone shimmer rays
    const fiberCount = compact ? 64 : 120;
    const rnd = seededRand(eyeStyle * 97 + irisHex.length * 31 + sp.charCodeAt(0));
    for (let i = 0; i < fiberCount; i++) {
      const a = (i / fiberCount) * Math.PI * 2 + (rnd() - 0.5) * 0.036;
      const rIn = R * (0.22 + rnd() * 0.08);
      const rOut = R * (0.88 + rnd() * 0.1);
      ctx.strokeStyle =
        i % 5 === 0
          ? mixHex(effIris, '#fff8dc', 0.62)
          : i % 3 === 0
          ? mixHex(effIris, '#ffffff', 0.44)
          : mixHex(effIris, '#0e061c', 0.58);
      ctx.globalAlpha = 0.28 + rnd() * 0.34;
      ctx.lineWidth = (0.75 + rnd() * 1.15) * S;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Warm jewel pupillary collarette ring framing the pupil
    const collarette = ctx.createRadialGradient(cx, cy, R * 0.32, cx, cy, R * 0.66);
    collarette.addColorStop(0, 'rgba(255, 242, 204, 0)');
    collarette.addColorStop(0.55, 'rgba(255, 236, 188, 0.52)');
    collarette.addColorStop(1, 'rgba(255, 236, 188, 0)');
    ctx.fillStyle = collarette;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Luminous lower iris caustic bounce crescent (signature Nintendo/anime eye glow)
    const glowGrad = ctx.createRadialGradient(cx, cy + R * 0.45, R * 0.05, cx, cy + R * 0.32, R * 0.88);
    glowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.84)');
    glowGrad.addColorStop(0.42, 'rgba(255, 248, 255, 0.38)');
    glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.9, 0.16, Math.PI - 0.16);
    ctx.fill();

    // Crisp outer limbal dark ring for unmistakable iris silhouette pop
    const limbal = ctx.createRadialGradient(cx, cy, R * 0.62, cx, cy, R);
    limbal.addColorStop(0, 'rgba(14, 6, 26, 0)');
    limbal.addColorStop(0.76, 'rgba(14, 6, 26, 0.42)');
    limbal.addColorStop(1, 'rgba(8, 3, 18, 0.96)');
    ctx.fillStyle = limbal;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    // Pupil shapes by style
    if (eyeStyle === 10 || (sp === 'dragon' && eyeStyle === 0)) {
      // Sleek vertical feline / dragon slit
      ctx.fillStyle = '#150c20';
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 0.21, R * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (eyeStyle === 7) {
      // Crystal diamond pupil
      ctx.fillStyle = '#170f26';
      ctx.beginPath();
      ctx.moveTo(cx, cy - R * 0.48);
      ctx.lineTo(cx + R * 0.38, cy);
      ctx.lineTo(cx, cy + R * 0.48);
      ctx.lineTo(cx - R * 0.38, cy);
      ctx.closePath();
      ctx.fill();
    } else if (eyeStyle === 9) {
      // Moon-lit pupil with golden crescent
      ctx.fillStyle = '#160d24';
      ctx.beginPath();
      ctx.ellipse(cx, cy - R * 0.08, R * 0.54, R * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(cx, cy + R * 0.26, R * 0.42, 0.12, Math.PI - 0.12);
      ctx.quadraticCurveTo(cx, cy + R * 0.42, cx - R * 0.4, cy + R * 0.26);
      ctx.fill();
    } else if (eyeStyle === 4) {
      // Idol star pupil & golden burst
      ctx.fillStyle = '#20112e';
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5ad';
      drawStarPath(ctx, cx, cy, R * 0.42, R * 0.18, 5);
      ctx.fill();
    } else if (eyeStyle === 5) {
      // Heart-pupil reflection
      ctx.fillStyle = '#1f0e26';
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mixHex(effIris, '#ffc4de', 0.65);
      ctx.beginPath();
      const hy = cy + R * 0.04;
      ctx.moveTo(cx, hy + R * 0.26);
      ctx.bezierCurveTo(cx - R * 0.32, hy + R * 0.04, cx - R * 0.26, hy - R * 0.26, cx, hy - R * 0.1);
      ctx.bezierCurveTo(cx + R * 0.26, hy - R * 0.26, cx + R * 0.32, hy + R * 0.04, cx, hy + R * 0.26);
      ctx.fill();
    } else {
      // Plush deep round pupil with subtle soft halo
      const pGrad = ctx.createRadialGradient(cx, cy, R * 0.32, cx, cy, R * 0.54);
      pGrad.addColorStop(0, '#140b1f');
      pGrad.addColorStop(0.84, '#1c102b');
      pGrad.addColorStop(1, 'rgba(28, 16, 43, 0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.54, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp upper eyelid ambient occlusion shadow across top 34%
    const topShadow = ctx.createLinearGradient(0, cy - R, 0, cy - R * 0.04);
    topShadow.addColorStop(0, 'rgba(14, 6, 28, 0.72)');
    topShadow.addColorStop(0.55, 'rgba(18, 10, 32, 0.28)');
    topShadow.addColorStop(1, 'rgba(18, 10, 32, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(0, 0, size, size);

    // Subtle upper cornea sky-arc sheen
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 2.2 * S;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.78, Math.PI * 1.16, Math.PI * 1.58);
    ctx.stroke();

    // Multi-point crystal specular catchlights
    ctx.save();
    ctx.translate(cx + R * 0.31, cy - R * 0.3);
    ctx.rotate(-0.35);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.27, R * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(cx - R * 0.26, cy + R * 0.34, (eyeStyle === 1 ? 0.18 : 0.13) * R, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(cx + R * 0.08, cy - R * 0.54, R * 0.068, 0, Math.PI * 2);
    ctx.fill();

    if (eyeStyle === 1 || eyeStyle === 7) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      drawStarPath(ctx, cx - R * 0.36, cy - R * 0.22, R * 0.09, R * 0.036, 4);
      ctx.fill();
    }

    ctx.restore();
  }

  const tex = finalizeTex(canvas, THREE.SRGBColorSpace, false, compact ? 2 : 4);
  return setLru(irisTextureCache, key, tex, compact ? 24 : 48);
}

/**
 * High-detail multi-layered storybook/anime facial texture:
 * When makeupOnly === true, renders skin-hugging blush, freckles, gems, and eyeshadow halos
 * cleanly beneath true 3D eyes/brows/lips without duplicate painted 2D eyes/mouths.
 */
export function getOrCreateFaceTexture(
  look: PlayerLook,
  isBlinking: boolean,
  makeupOnly = false
): THREE.CanvasTexture {
  const compact = isCompactMochiDevice();
  const sp = look.sp || 'cat';
  const rawBloom = look.hollowColorBloom ?? look.hollowBloom;
  const bloom = rawBloom !== undefined ? Math.round(rawBloom * 4) / 4 : look.isHollow ? 0 : 1;
  const col = look.col || '#ffb3c7';
  const c2 = look.c2 || shadeColor(col, 0.55);
  const pat = look.pat || 0;
  const patCol = look.patCol || look.dye2 || '';
  const cheeks = look.cheeks ?? 0;
  const browCol = look.hairCol || shadeColor(col, -0.42);
  const eyeCol2 = look.eyeCol2 || '';
  const eyeshadow = look.eyeshadow || 'none';
  const eyeshadowCol = look.eyeshadowCol || '#c284ff';
  const eyeliner = look.eyeliner || 'classic';
  const browStyle = look.browStyle || 'soft';
  const lipStyle = look.lipStyle || 'none';
  const lipCol = look.lipCol || '#ff5e95';
  const faceDecal = look.faceDecal || 'none';

  const key = makeupOnly
    ? [
        'M',
        compact ? 1 : 0,
        sp,
        col,
        pat,
        patCol,
        cheeks,
        look.face || 0,
        look.noseCol || '',
        eyeshadow,
        eyeshadowCol,
        faceDecal,
        isBlinking ? 1 : 0,
        bloom,
      ].join('|')
    : [
        compact ? 1 : 0,
        sp,
        col,
        c2,
        pat,
        patCol,
        cheeks,
        look.eyes || 0,
        look.mouth || 0,
        look.face || 0,
        look.eyeCol || '',
        eyeCol2,
        look.noseCol || '',
        browCol,
        eyeshadow,
        eyeshadowCol,
        eyeliner,
        browStyle,
        lipStyle,
        lipCol,
        faceDecal,
        isBlinking ? 1 : 0,
        bloom,
      ].join('|');

  const existing = faceTextureCache.get(key);
  if (existing) {
    faceTextureCache.delete(key);
    faceTextureCache.set(key, existing);
    return existing;
  }

  const size = compact ? 256 : 512;
  const S = size / 128; // 2 on compact, 4 on desktop
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const ou = '#342240';
    const cx = size * 0.5;
    const cy = size * 0.5;

    const ellipse = (
      x: number,
      y: number,
      rx: number,
      ry: number,
      fill: string | CanvasGradient | CanvasPattern,
      rot = 0
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    const circle = (
      x: number,
      y: number,
      r: number,
      fill: string | CanvasGradient | CanvasPattern
    ) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const isHuman = isHumanSpecies(sp);
    const isFemale = isFemaleHumanSpecies(sp);
    const ey = sp === 'frog' ? cy + 3 * S : isHuman ? cy + 1.0 * S : cy + 1.0 * S;
    const eyeSpan = sp === 'axolotl' ? 23.0 * S : sp === 'owl' ? 19.5 * S : isHuman ? 19.6 * S : 21.5 * S;
    const cheekX = isHuman ? eyeSpan + 6.8 * S : eyeSpan + 8.5 * S;

    // Freckles, beauty decals & star cheek accents
    if (pat === 4 || look.face === 4 || faceDecal === 'freckles') {
      ctx.fillStyle = faceDecal === 'freckles' ? '#c97b5b' : look.face === 4 ? '#f0a650' : patCol || shadeColor(col, -0.32);
      for (const k of [-1, 1]) {
        const fx = cx + k * (eyeSpan + 7 * S);
        circle(fx, ey + 9 * S, 1.3 * S, ctx.fillStyle);
        circle(fx + k * 3.8 * S, ey + 11.4 * S, 1.4 * S, ctx.fillStyle);
        circle(fx - k * 2.4 * S, ey + 12.2 * S, 1.15 * S, ctx.fillStyle);
      }
      if (faceDecal === 'freckles') {
        circle(cx - 2.6 * S, ey + 7.2 * S, 1.0 * S, ctx.fillStyle);
        circle(cx + 2.8 * S, ey + 7.8 * S, 0.9 * S, ctx.fillStyle);
        circle(cx, ey + 6.4 * S, 0.85 * S, ctx.fillStyle);
      }
    } else if (pat === 7) {
      ctx.fillStyle = patCol || '#ffd23f';
      drawStarPath(ctx, cx - (eyeSpan + 9 * S), ey - 10 * S, 3.0 * S, 1.3 * S, 4);
      ctx.fill();
      drawStarPath(ctx, cx + (eyeSpan + 9 * S), ey - 10 * S, 2.5 * S, 1.1 * S, 4);
      ctx.fill();
    }

    if (faceDecal === 'rhinestones') {
      for (const k of [-1, 1]) {
        const rxD = cx + k * (eyeSpan + 9.5 * S);
        for (const [ox, oy, rGem, gCol] of [
          [0, 6.2, 1.9, '#ffffff'],
          [k * 3.2, 8.8, 1.4, '#d9f4ff'],
          [-k * 2.6, 10.6, 1.15, '#ffd4f0'],
        ] as const) {
          ctx.fillStyle = gCol;
          drawStarPath(ctx, rxD + ox * S, ey + oy * S, rGem * S, rGem * 0.55 * S, 4);
          ctx.fill();
        }
      }
    } else if (faceDecal === 'star_gems') {
      for (const k of [-1, 1]) {
        const sxD = cx + k * (eyeSpan + 8.5 * S);
        ctx.fillStyle = '#ffe066';
        drawStarPath(ctx, sxD, ey + 9.5 * S, 3.0 * S, 1.25 * S, 5);
        ctx.fill();
        ctx.fillStyle = '#ff85b3';
        drawStarPath(ctx, sxD + k * 4.2 * S, ey + 13.0 * S, 2.0 * S, 0.85 * S, 5);
        ctx.fill();
      }
    } else if (faceDecal === 'cheek_hearts') {
      for (const k of [-1, 1]) {
        const hx = cx + k * (eyeSpan + 8.5 * S);
        const hy = ey + 10.2 * S;
        ctx.fillStyle = '#ff4d88';
        ctx.beginPath();
        ctx.moveTo(hx, hy + 2.8 * S);
        ctx.bezierCurveTo(hx - 3.6 * S, hy + 0.2 * S, hx - 3.0 * S, hy - 3.2 * S, hx, hy - 1.2 * S);
        ctx.bezierCurveTo(hx + 3.0 * S, hy - 3.2 * S, hx + 3.6 * S, hy + 0.2 * S, hx, hy + 2.8 * S);
        ctx.fill();
      }
    } else if (faceDecal === 'gold_foil') {
      ctx.fillStyle = 'rgba(255, 214, 72, 0.88)';
      for (const k of [-1, 1]) {
        const gx = cx + k * (eyeSpan + 7.5 * S);
        ellipse(gx, ey + 8.6 * S, 2.2 * S, 1.0 * S, 'rgba(255, 214, 72, 0.88)', k * 0.4);
        ellipse(gx + k * 3.5 * S, ey + 11.4 * S, 1.6 * S, 0.8 * S, 'rgba(255, 240, 170, 0.92)', -k * 0.3);
      }
    } else if (faceDecal === 'mermaid_scales') {
      for (const k of [-1, 1]) {
        const mx = cx + k * (eyeSpan + 8.5 * S);
        const cols = ['rgba(150, 232, 255, 0.72)', 'rgba(218, 175, 255, 0.72)', 'rgba(255, 185, 224, 0.72)'];
        for (let si = 0; si < 3; si++) {
          ctx.fillStyle = cols[si];
          ctx.beginPath();
          ctx.arc(mx + k * (si % 2) * 2.8 * S, ey + (6.8 + si * 2.5) * S, 2.1 * S, 0, Math.PI);
          ctx.fill();
        }
      }
    }

    // Soft airbrushed radial blush gradients nestled beneath outer eye corners (refined subtle flush on humans)
    const effCheeks = look.face === 3 ? 2 : cheeks;
    if (effCheeks !== 4) {
      const rgb =
        effCheeks === 1
          ? '255, 110, 165'
          : effCheeks === 2
          ? '255, 76, 134'
          : effCheeks === 3
          ? '255, 125, 178'
          : isHuman
          ? '242, 136, 124'
          : '255, 142, 138';
      const humanBlushMult = isHuman ? (cheeks === 0 && look.face !== 3 ? (isFemale ? 0.38 : 0.14) : 0.68) : 1;
      const peakA = (effCheeks === 2 ? 0.65 : 0.48) * humanBlushMult;
      const blushRad = (isHuman ? 6.0 : 7.6) * S;
      for (const k of [-1, 1]) {
        const bx = cx + k * cheekX;
        const by = ey + (isHuman ? 9.4 : 10.8) * S;
        ctx.save();
        ctx.translate(bx, by);
        if (isHuman) ctx.rotate(-k * 0.14);
        ctx.scale(1.5, 0.86);
        const grad = ctx.createRadialGradient(0, 0, 0.5 * S, 0, 0, blushRad);
        grad.addColorStop(0, `rgba(${rgb}, ${peakA})`);
        grad.addColorStop(0.55, `rgba(${rgb}, ${peakA * 0.42})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, blushRad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (effCheeks === 2) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.lineWidth = 1.3 * S;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx - 3.4 * S, by + 1.4 * S);
          ctx.lineTo(bx - 1.1 * S, by - 1.6 * S);
          ctx.moveTo(bx + 1.1 * S, by + 1.4 * S);
          ctx.lineTo(bx + 3.4 * S, by - 1.6 * S);
          ctx.stroke();
        } else if (effCheeks === 3) {
          ctx.fillStyle = '#fff8c8';
          drawStarPath(ctx, bx + k * 2.0 * S, by - 0.6 * S, 2.3 * S, 0.9 * S, 4);
          ctx.fill();
        }
      }
    }

    // Expressive eyebrows & multi-layered storybook eyes
    const rawEyeCol = look.eyeCol || '';
    const eyeFill = rawEyeCol || ou;

    if (sp !== 'frog') {
      for (const k of [-1, 1]) {
        const ex = cx + k * eyeSpan;

        // Eyebrow sculpt (skipped in makeupOnly mode — handled in true 3D)
        if (!makeupOnly) {
          ctx.save();
          ctx.globalAlpha = browStyle === 'bold' ? 0.94 : 0.84;
          ctx.strokeStyle = mixHex(browCol, ou, browStyle === 'bold' ? 0.62 : 0.46);
          ctx.lineWidth = (browStyle === 'bold' ? 2.3 : browStyle === 'fluffy' ? 2.1 : 1.65) * S;
          ctx.lineCap = 'round';
          const browTilt =
            browStyle === 'arched' ? 0.24 : look.eyes === 3 ? -0.14 : look.eyes === 6 ? 0.16 : 0.08;
          ctx.beginPath();
          ctx.moveTo(ex - k * 5.8 * S, ey - (13.3 + browTilt * 5) * S);
          ctx.quadraticCurveTo(
            ex + (browStyle === 'arched' ? k * 1.1 * S : 0),
            ey - (15.6 + browTilt * 8.5) * S,
            ex + k * 6.0 * S,
            ey - (12.8 - browTilt * 2.5) * S
          );
          ctx.stroke();
          if (browStyle === 'fluffy') {
            ctx.lineWidth = 1.05 * S;
            for (let fi = -2; fi <= 2; fi++) {
              const bx = ex + fi * 1.9 * S;
              ctx.beginPath();
              ctx.moveTo(bx, ey - 13.8 * S);
              ctx.lineTo(bx + k * 0.9 * S, ey - 15.6 * S);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // Angela 2 Eyeshadow halo behind the upper eyelid (rendered on skin shell!)
        if (eyeshadow !== 'none' && !isBlinking) {
          ctx.save();
          const lidY = ey - (isHuman ? 2.8 : 3.6) * S;
          const esScale = isHuman ? 0.78 : 1;
          const esGrad = ctx.createRadialGradient(
            ex + k * 1.5 * S * esScale,
            lidY,
            2 * S * esScale,
            ex + k * 1.5 * S * esScale,
            lidY - 1.2 * S,
            14.2 * S * esScale
          );
          if (eyeshadow === 'smoky') {
            esGrad.addColorStop(0, mixHex(eyeshadowCol, '#1d1028', 0.55));
            esGrad.addColorStop(0.65, eyeshadowCol);
            esGrad.addColorStop(1, 'rgba(30, 16, 44, 0)');
          } else if (eyeshadow === 'sunset_cut') {
            esGrad.addColorStop(0, '#ffe89e');
            esGrad.addColorStop(0.55, eyeshadowCol);
            esGrad.addColorStop(1, 'rgba(255, 160, 120, 0)');
          } else {
            esGrad.addColorStop(0, mixHex(eyeshadowCol, '#ffffff', 0.25));
            esGrad.addColorStop(0.62, eyeshadowCol);
            esGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          }
          ctx.globalAlpha = eyeshadow === 'smoky' ? 0.78 : 0.66;
          ctx.fillStyle = esGrad;
          ctx.beginPath();
          if (eyeshadow === 'pastel_wing') {
            ctx.ellipse(ex + k * 2.6 * S * esScale, lidY - 1.0 * S, 13.5 * S * esScale, 8.6 * S * esScale, -k * 0.24, 0, Math.PI * 2);
          } else {
            ctx.ellipse(ex + k * 0.7 * S * esScale, lidY - 0.8 * S, 12.6 * S * esScale, 8.2 * S * esScale, 0, 0, Math.PI * 2);
          }
          ctx.fill();
          if (eyeshadow === 'starlit' || eyeshadow === 'shimmer') {
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = '#ffffff';
            drawStarPath(ctx, ex - k * 2.0 * S * esScale, ey - 9.8 * S * esScale, 1.8 * S, 0.7 * S, 4);
            ctx.fill();
            drawStarPath(ctx, ex + k * 4.8 * S * esScale, ey - 8.6 * S * esScale, 1.4 * S, 0.55 * S, 4);
            ctx.fill();
          }
          ctx.restore();
        }

        if (makeupOnly) continue;

        const sideRawEyeCol = k > 0 && eyeCol2 ? eyeCol2 : rawEyeCol;

        if (isBlinking) {
          ctx.strokeStyle = ou;
          ctx.lineWidth = 3.0 * S;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex - 9.2 * S, ey + 0.4 * S);
          ctx.quadraticCurveTo(ex, ey + 5.0 * S, ex + 9.2 * S, ey + 0.4 * S);
          ctx.stroke();
          ctx.lineWidth = 2.0 * S;
          ctx.beginPath();
          ctx.moveTo(ex + k * 8.6 * S, ey + 0.6 * S);
          ctx.lineTo(ex + k * 11.4 * S, ey - 1.5 * S);
          ctx.stroke();
        } else if (look.eyes === 2) {
          ctx.strokeStyle = sideRawEyeCol || eyeFill;
          ctx.lineWidth = 3.6 * S;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(ex, ey + 4.0 * S, 9.2 * S, Math.PI * 1.08, Math.PI * 1.92);
          ctx.stroke();
          ctx.lineWidth = 1.9 * S;
          ctx.beginPath();
          ctx.moveTo(ex + k * 8.6 * S, ey + 2.0 * S);
          ctx.lineTo(ex + k * 11.4 * S, ey + 0.1 * S);
          ctx.stroke();
        } else if (look.eyes === 3) {
          ctx.strokeStyle = sideRawEyeCol || eyeFill;
          ctx.lineWidth = 3.2 * S;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex - 8.6 * S, ey);
          ctx.quadraticCurveTo(ex, ey + 3.4 * S, ex + 8.6 * S, ey);
          ctx.stroke();
          ctx.lineWidth = 1.6 * S;
          for (const lx of [-3.2, 0, 3.2]) {
            ctx.beginPath();
            ctx.moveTo(ex + lx * S, ey + 2.1 * S);
            ctx.lineTo(ex + (lx + k * 1.1) * S, ey + 4.4 * S);
            ctx.stroke();
          }
        } else if (look.eyes === 4) {
          const stFill = sideRawEyeCol || '#ffbe2e';
          circle(ex, ey, 11.0 * S, '#2b1b38');
          const stGrad = ctx.createRadialGradient(ex, ey, 1 * S, ex, ey, 10.0 * S);
          stGrad.addColorStop(0, '#fff7bf');
          stGrad.addColorStop(0.65, stFill);
          stGrad.addColorStop(1, mixHex(stFill, '#d97706', 0.45));
          ctx.fillStyle = stGrad;
          drawStarPath(ctx, ex, ey, 10.2 * S, 4.6 * S, 5);
          ctx.fill();
          circle(ex + 3.0 * S, ey - 3.4 * S, 2.9 * S, '#ffffff');
          circle(ex - 2.4 * S, ey + 3.0 * S, 1.6 * S, 'rgba(255,255,255,0.9)');
        } else if (look.eyes === 5) {
          const hCol = sideRawEyeCol || '#ff5d98';
          const hGrad = ctx.createLinearGradient(ex, ey - 9.5 * S, ex, ey + 9.5 * S);
          hGrad.addColorStop(0, mixHex(hCol, '#3b1530', 0.25));
          hGrad.addColorStop(0.55, hCol);
          hGrad.addColorStop(1, mixHex(hCol, '#ffd4e5', 0.45));
          ctx.fillStyle = hGrad;
          ctx.beginPath();
          ctx.moveTo(ex, ey + 9.2 * S);
          ctx.bezierCurveTo(ex - 11.5 * S, ey + 1.8 * S, ex - 9.5 * S, ey - 9.0 * S, ex, ey - 3.4 * S);
          ctx.bezierCurveTo(ex + 9.5 * S, ey - 9.0 * S, ex + 11.5 * S, ey + 1.8 * S, ex, ey + 9.2 * S);
          ctx.fill();
          circle(ex - 3.4 * S, ey - 3.0 * S, 2.7 * S, 'rgba(255,255,255,0.92)');
          circle(ex + 3.0 * S, ey + 2.6 * S, 1.4 * S, 'rgba(255,255,255,0.78)');
        } else if (look.eyes === 8 && k > 0) {
          ctx.strokeStyle = sideRawEyeCol || eyeFill;
          ctx.lineWidth = 3.3 * S;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex - 8.2 * S, ey - 4.0 * S);
          ctx.quadraticCurveTo(ex + 5.8 * S, ey - 0.8 * S, ex + 8.2 * S, ey + 0.2 * S);
          ctx.quadraticCurveTo(ex + 5.8 * S, ey + 1.2 * S, ex - 8.2 * S, ey + 4.0 * S);
          ctx.stroke();
        } else {
          // Plush round storybook iris (NO glaring outer white ring above eyelid!)
          const rx = 10.6 * S;
          const ry = look.eyes === 10 ? 11.2 * S : 11.4 * S;
          const irisBase =
            look.eyes === 11
              ? k < 0
                ? rawEyeCol || '#58b8ff'
                : eyeCol2 || '#ff70a6'
              : look.eyes === 7
              ? sideRawEyeCol || '#5ecbff'
              : look.eyes === 10
              ? sideRawEyeCol || '#ffd23f'
              : look.eyes === 9
              ? sideRawEyeCol || '#4f46e5'
              : sp === 'owl' && !sideRawEyeCol
              ? '#ffb703'
              : sp === 'dragon' && !sideRawEyeCol
              ? '#f4b41a'
              : sideRawEyeCol || '#46325c';

          // Soft dark eye rim for clear definition on light & pastel fur
          ellipse(ex, ey + 0.3 * S, rx + 0.55 * S, ry + 0.55 * S, 'rgba(40, 24, 54, 0.82)');

          // Multi-stop vertical iris gradient + deep inner glow ring
          const iGrad = ctx.createLinearGradient(ex, ey - ry, ex, ey + ry);
          iGrad.addColorStop(0, mixHex(irisBase, '#160d24', 0.62));
          iGrad.addColorStop(0.42, irisBase);
          iGrad.addColorStop(0.8, mixHex(irisBase, '#ffffff', 0.46));
          iGrad.addColorStop(1, mixHex(irisBase, '#1f1230', 0.18));
          ellipse(ex, ey + 0.3 * S, rx, ry, iGrad);

          // Delicate lower-outer sclera corner highlight (tucked cleanly inside eye contour)
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(ex, ey + 0.3 * S, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
          ctx.clip();
          ellipse(
            ex + k * rx * 0.72,
            ey + ry * 0.44,
            rx * 0.44,
            ry * 0.42,
            'rgba(255, 255, 255, 0.88)'
          );
          ctx.restore();

          // Lower glowing bounce crescent inside iris
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(ex, ey + 0.3 * S, rx * 0.8, ry * 0.8, 0, 0.28, Math.PI - 0.28);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)';
          ctx.lineWidth = 2.1 * S;
          ctx.stroke();
          ctx.restore();

          // Pupil / species iris cutout
          if (look.eyes === 10 || (sp === 'dragon' && look.eyes === 0)) {
            ellipse(ex, ey + 0.3 * S, 2.2 * S, 7.2 * S, '#1b1026');
          } else if (look.eyes === 9) {
            ellipse(ex, ey - 1.1 * S, 5.8 * S, 6.0 * S, '#1b1026');
            ctx.fillStyle = '#ffe066';
            ctx.beginPath();
            ctx.arc(ex, ey + 2.6 * S, 5.0 * S, 0.1, Math.PI - 0.1);
            ctx.quadraticCurveTo(ex, ey + 4.2 * S, ex - 4.8 * S, ey + 2.6 * S);
            ctx.fill();
          } else if (look.eyes === 7) {
            ctx.fillStyle = '#1b122b';
            ctx.beginPath();
            ctx.moveTo(ex, ey - 4.9 * S);
            ctx.lineTo(ex + 4.1 * S, ey);
            ctx.lineTo(ex, ey + 4.9 * S);
            ctx.lineTo(ex - 4.1 * S, ey);
            ctx.closePath();
            ctx.fill();
          } else {
            ellipse(ex, ey + 0.1 * S, 5.3 * S, 6.0 * S, '#1b1026');
          }

          // Smooth curved upper eyelash hood + custom eyeliner wings & idol lashes
          if (eyeliner !== 'none') {
            ctx.strokeStyle = '#22142e';
            ctx.lineWidth =
              (eyeliner === 'dramatic' ? 4.3 : eyeliner === 'winged' ? 3.8 : 3.25) * S;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.ellipse(ex, ey + 0.35 * S, rx + 0.55 * S, ry + 0.22 * S, 0, Math.PI * 1.04, Math.PI * 1.96);
            ctx.stroke();

            if (eyeliner === 'winged' || eyeliner === 'dramatic') {
              ctx.lineWidth = (eyeliner === 'dramatic' ? 3.1 : 2.5) * S;
              ctx.beginPath();
              ctx.moveTo(ex + k * (rx - 0.8 * S), ey - 2.6 * S);
              ctx.quadraticCurveTo(
                ex + k * (rx + 4.4 * S),
                ey - 4.4 * S,
                ex + k * (rx + (eyeliner === 'dramatic' ? 7.2 : 5.8) * S),
                ey - (eyeliner === 'dramatic' ? 9.2 : 7.6) * S
              );
              ctx.stroke();
            }
            if (eyeliner === 'idol_lash' || eyeliner === 'dramatic') {
              ctx.lineWidth = 1.75 * S;
              for (const [angA, len] of [
                [-0.35, 4.6],
                [-0.1, 5.2],
                [0.16, 4.8],
                [0.42, 4.0],
              ] as const) {
                const bx0 = ex + k * Math.cos(angA) * (rx + 0.5 * S);
                const by0 = ey - Math.abs(Math.sin(angA + 0.65)) * ry * 0.72;
                ctx.beginPath();
                ctx.moveTo(bx0, by0);
                ctx.lineTo(bx0 + k * len * S, by0 - len * 0.65 * S);
                ctx.stroke();
              }
            } else {
              ctx.lineWidth = 2.0 * S;
              ctx.beginPath();
              ctx.moveTo(ex + k * (rx - 0.5 * S), ey - 3.3 * S);
              ctx.quadraticCurveTo(
                ex + k * (rx + 2.5 * S),
                ey - 4.7 * S,
                ex + k * (rx + 4.1 * S),
                ey - 6.5 * S
              );
              ctx.stroke();
              ctx.lineWidth = 1.45 * S;
              ctx.beginPath();
              ctx.moveTo(ex + k * (rx - 0.1 * S), ey - 0.6 * S);
              ctx.quadraticCurveTo(
                ex + k * (rx + 2.1 * S),
                ey - 1.3 * S,
                ex + k * (rx + 3.1 * S),
                ey - 2.3 * S
              );
              ctx.stroke();
            }
          }

          if (look.eyes === 6) {
            ctx.strokeStyle = ou;
            ctx.lineWidth = 2.0 * S;
            ctx.beginPath();
            ctx.arc(ex, ey - 9.2 * S, 7.6 * S, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
          }

          // Sparkling anime catchlights + pinpoint star glint
          ellipse(ex + 3.3 * S, ey - 3.3 * S, 3.7 * S, 3.25 * S, 'rgba(255,255,255,0.97)', -0.3);
          circle(
            ex - 2.8 * S,
            ey + 3.9 * S,
            look.eyes === 1 ? 2.75 * S : 1.9 * S,
            'rgba(255,255,255,0.92)'
          );
          circle(ex + 1.0 * S, ey - 6.0 * S, 0.95 * S, 'rgba(255,255,255,0.85)');
          if (look.eyes === 1) {
            circle(ex + 0.6 * S, ey + 6.0 * S, 1.3 * S, 'rgba(255,255,255,0.88)');
          }
        }
      }
    } else {
      const nos = look.noseCol || shadeColor(col, -0.35);
      circle(cx - 5 * S, cy - 1 * S, 2.2 * S, nos);
      circle(cx + 5 * S, cy - 1 * S, 2.2 * S, nos);
    }

    // Star freckles on face === 4
    if (look.face === 4) {
      for (const k of [-1, 1]) {
        const fx = cx + k * (eyeSpan + 4.5 * S);
        ctx.fillStyle = '#ffd23f';
        drawStarPath(ctx, fx, ey + 10.5 * S, 3.2 * S, 1.3 * S, 4);
        ctx.fill();
        ctx.fillStyle = '#ff7aa8';
        drawStarPath(ctx, fx + k * 4.8 * S, ey + 14.5 * S, 2.5 * S, 1.0 * S, 4);
        ctx.fill();
      }
    }

    // Lipstick & Lip Gloss cushion + Expressive Mouths (handled in true 3D when makeupOnly === true!)
    if (!makeupOnly) {
      const my = sp === 'frog' ? cy + 13 * S : cy + 17.5 * S;
      if (lipStyle !== 'none' && sp !== 'owl' && sp !== 'penguin') {
        ctx.save();
        const lBase = lipCol;
        if (lipStyle === 'heart_pop') {
          ctx.fillStyle = lBase;
          ctx.beginPath();
          ctx.moveTo(cx, my + 6.4 * S);
          ctx.bezierCurveTo(cx - 7.8 * S, my + 4.0 * S, cx - 6.8 * S, my - 2.4 * S, cx, my + 0.4 * S);
          ctx.bezierCurveTo(cx + 6.8 * S, my - 2.4 * S, cx + 7.8 * S, my + 4.0 * S, cx, my + 6.4 * S);
          ctx.fill();
          ellipse(cx - 2.0 * S, my + 3.0 * S, 1.8 * S, 0.85 * S, 'rgba(255,255,255,0.72)', -0.2);
        } else {
          const lGrad = ctx.createRadialGradient(cx, my + 1.8 * S, 1.2 * S, cx, my + 1.8 * S, 9.2 * S);
          if (lipStyle === 'ombre_rose') {
            lGrad.addColorStop(0, lBase);
            lGrad.addColorStop(0.55, mixHex(lBase, '#ffd6e6', 0.35));
            lGrad.addColorStop(1, 'rgba(255, 220, 232, 0)');
          } else {
            lGrad.addColorStop(0, lBase);
            lGrad.addColorStop(0.7, mixHex(lBase, '#ffffff', 0.2));
            lGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          }
          ctx.globalAlpha = lipStyle === 'tint' ? 0.72 : 0.88;
          ctx.fillStyle = lGrad;
          ctx.beginPath();
          ctx.ellipse(cx, my + 2.2 * S, 8.2 * S, 4.4 * S, 0, 0, Math.PI * 2);
          ctx.fill();
          if (lipStyle === 'gloss' || lipStyle === 'ombre_rose') {
            ctx.globalAlpha = 0.86;
            ellipse(cx - 2.2 * S, my + 3.6 * S, 2.4 * S, 0.9 * S, '#ffffff', -0.15);
            circle(cx + 2.6 * S, my + 3.8 * S, 0.85 * S, 'rgba(255,255,255,0.85)');
          }
        }
        ctx.restore();
      }

      // Expressive shaded Mouths positioned cleanly below nose/snout
      ctx.strokeStyle = ou;
      ctx.lineWidth = 2.2 * S;
      ctx.lineCap = 'round';
      if (sp !== 'owl' && sp !== 'penguin') {
        ctx.beginPath();
        if (sp === 'frog' && look.mouth === 0) {
          ctx.arc(cx, my - 4 * S, 16.5 * S, 0.2, Math.PI - 0.2);
          ctx.stroke();
        } else if (look.mouth === 1) {
          ctx.arc(cx, my - 0.5 * S, 9.8 * S, 0.1, Math.PI - 0.1);
          ctx.stroke();
        } else if (look.mouth === 2) {
          ellipse(cx, my + 1 * S, 4.2 * S, 4.8 * S, '#c73e5c');
          ctx.strokeStyle = ou;
          ctx.beginPath();
          ctx.ellipse(cx, my + 1 * S, 4.2 * S, 4.8 * S, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (look.mouth === 3) {
          ctx.moveTo(cx - 6.5 * S, my + 1 * S);
          ctx.quadraticCurveTo(cx + 3.5 * S, my + 4.2 * S, cx + 10 * S, my - 3.6 * S);
          ctx.stroke();
        } else if (look.mouth === 6) {
          const mGrad = ctx.createLinearGradient(cx, my - 1 * S, cx, my + 9.5 * S);
          mGrad.addColorStop(0, '#9e2a45');
          mGrad.addColorStop(1, '#e65373');
          ctx.fillStyle = mGrad;
          ctx.beginPath();
          ctx.arc(cx, my - 1 * S, 9.6 * S, 0, Math.PI);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ellipse(cx, my + 4.8 * S, 5.0 * S, 2.5 * S, '#ff98be');
        } else if (look.mouth === 7) {
          ctx.arc(cx - 4.9 * S, my - 1 * S, 4.9 * S, 0, Math.PI);
          ctx.arc(cx + 4.9 * S, my - 1 * S, 4.9 * S, 0, Math.PI);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(cx + 4.5 * S, my + 3.0 * S);
          ctx.lineTo(cx + 8.0 * S, my + 3.0 * S);
          ctx.lineTo(cx + 6.2 * S, my + 7.8 * S);
          ctx.closePath();
          ctx.fill();
        } else if (look.mouth === 8) {
          ctx.arc(cx - 4.7 * S, my - 1 * S, 4.7 * S, 0, Math.PI);
          ctx.arc(cx + 4.7 * S, my - 1 * S, 4.7 * S, 0, Math.PI);
          ctx.stroke();
          ellipse(cx + 1.8 * S, my + 5.8 * S, 4.1 * S, 5.0 * S, '#ff78a8');
          ctx.strokeStyle = '#d94878';
          ctx.lineWidth = 1.05 * S;
          ctx.beginPath();
          ctx.moveTo(cx + 1.8 * S, my + 3.2 * S);
          ctx.lineTo(cx + 1.8 * S, my + 8.0 * S);
          ctx.stroke();
        } else if (look.mouth === 4 || sp === 'cat' || sp === 'bunny' || sp === 'fox') {
          ctx.arc(cx - 4.9 * S, my - 1 * S, 4.9 * S, 0, Math.PI);
          ctx.arc(cx + 4.9 * S, my - 1 * S, 4.9 * S, 0, Math.PI);
          ctx.stroke();
        } else if (look.mouth === 5) {
          ctx.arc(cx - 4.8 * S, my + 1.8 * S, 4.8 * S, Math.PI * 0.1, Math.PI * 0.9);
          ctx.arc(cx + 4.8 * S, my + 1.8 * S, 4.8 * S, Math.PI * 0.1, Math.PI * 0.9);
          ctx.stroke();
        } else {
          ctx.arc(cx, my - 1.4 * S, 8.2 * S, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      } else if (look.mouth === 1) {
        ctx.beginPath();
        ctx.arc(cx, my + 2.5 * S, 5.5 * S, 0, Math.PI);
        ctx.stroke();
      }
    }
  }

  const tex = finalizeTex(canvas, THREE.SRGBColorSpace, false, compact ? 2 : 4);
  return setLru(faceTextureCache, key, tex, compact ? 48 : 80);
}

/**
 * Seamless full-head plush texture mapped onto SphereGeometry (front +Z at u=0.25, v=0.50).
 * Bakes true coat color + feather-blended species facial fur masks (owl, penguin, fox, bear, otter, deer, cat)
 * directly into the solid head mesh so there is ZERO plastic sticker border!
 */
export function getOrCreateHeadTexture(look: PlayerLook, bloomQ: number): THREE.CanvasTexture {
  const compact = isCompactMochiDevice();
  const sp = look.sp || 'cat';
  const pat = look.pat || 0;
  const col = look.col || '#ffb3c7';
  const c2 = look.c2 || shadeColor(col, 0.55);
  const patCol = look.patCol || look.dye2 || '';
  const key = `${compact ? 1 : 0}|${sp}|${pat}|${col}|${c2}|${patCol}|${bloomQ}`;

  const existing = headTextureCache.get(key);
  if (existing) return existing;

  const size = compact ? 256 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bloomT = THREE.MathUtils.clamp(bloomQ / 4, 0, 1);
    const coatHex = resolvePlushCoatHex(col, bloomQ, '#ffb3c7');
    const c2Eff = mixHex('#c2c2cc', c2, bloomT);
    const creamEff = mixHex('#c2c2cc', '#fff8ef', bloomT);
    const whiteEff = mixHex('#c2c2cc', '#ffffff', bloomT);

    // Base coat gradient matching bodyTexture top-to-bottom + soft plush crown glow & chin AO
    const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0.0, mixHex(coatHex, '#ffffff', 0.06));
    baseGrad.addColorStop(0.22, coatHex);
    baseGrad.addColorStop(0.7, coatHex);
    baseGrad.addColorStop(1.0, mixHex(coatHex, '#3b2a45', 0.1));
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle coat pattern continuity on crown / temples / cheeks (aligned to SphereGeometry UVs)
    const cx = size * 0.25; // Front center (+Z)
    const cy = size * 0.5; // Equator (y = 0)
    const sx = (size * 0.22) / 128; // Face-unit -> Head-U pixels
    const sy = (size * 0.44) / 128; // Face-unit -> Head-V pixels

    const furOval = (
      fxOffset: number,
      fyOffset: number,
      frx: number,
      fry: number,
      hex: string,
      alpha = 0.96,
      rot = 0,
      feather = 0.72
    ) => {
      const c = new THREE.Color(hex);
      const r = Math.round(c.r * 255);
      const g = Math.round(c.g * 255);
      const b = Math.round(c.b * 255);
      const x = cx + fxOffset * sx;
      const y = cy + fyOffset * sy;
      const rx = Math.max(1, frx * sx);
      const ry = Math.max(1, fry * sy);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * feather, 0, 0, rx);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
      grad.addColorStop(0.84, `rgba(${r}, ${g}, ${b}, ${alpha * 0.92})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    if (pat === 9) {
      const ombre = ctx.createLinearGradient(0, size * 0.36, 0, size * 0.85);
      ombre.addColorStop(0, 'rgba(255,255,255,0)');
      ombre.addColorStop(1, c2Eff);
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = ombre;
      ctx.fillRect(0, 0, size, size);
      ctx.globalAlpha = 1;
    }

    // Species facial fur masks rendered seamlessly onto plush head geometry
    if (isHumanSpecies(sp)) {
      const isFemale = isFemaleHumanSpecies(sp);
      const warmTint = mixHex(coatHex, '#f5918a', isFemale ? 0.30 : 0.16);
      const softGlow = mixHex(coatHex, '#fff8f4', 0.22);
      // Warm gentle subsurface cheek tint & clean forehead/chin glow (no muddy brown jaw contour!)
      furOval(-22, 10.5, 13, 7.5, warmTint, isFemale ? 0.26 : 0.12, 0.08, 0.28);
      furOval(22, 10.5, 13, 7.5, warmTint, isFemale ? 0.26 : 0.12, -0.08, 0.28);
      furOval(0, -14, 17, 8, softGlow, 0.20, 0, 0.35);
      furOval(0, 3, 5.2, 9.0, softGlow, 0.18, 0, 0.32);
      furOval(0, 26, 8.5, 5.0, softGlow, 0.14, 0, 0.35);
    } else if (sp === 'owl') {
      furOval(-19.5, -1, 25, 24, c2Eff, 0.98, 0, 0.78);
      furOval(19.5, -1, 25, 24, c2Eff, 0.98, 0, 0.78);
      ctx.save();
      ctx.strokeStyle = mixHex(coatHex, '#3a2a24', 0.28);
      ctx.lineWidth = 1.6 * sx;
      ctx.beginPath();
      ctx.ellipse(cx - 19.5 * sx, cy - 1 * sy, 23 * sx, 22 * sy, 0, Math.PI * 0.78, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx + 19.5 * sx, cy - 1 * sy, 23 * sx, 22 * sy, 0, Math.PI * 1.15, Math.PI * 0.22);
      ctx.stroke();
      ctx.restore();
    } else if (sp === 'penguin') {
      furOval(-18, 2, 22, 23, whiteEff, 1.0, 0, 0.82);
      furOval(18, 2, 22, 23, whiteEff, 1.0, 0, 0.82);
      furOval(0, 15, 29, 18, whiteEff, 1.0, 0, 0.82);
    } else if (sp === 'fox') {
      furOval(-29, 14, 28, 15, creamEff, 0.98, 0.16, 0.74);
      furOval(29, 14, 28, 15, creamEff, 0.98, -0.16, 0.74);
      furOval(0, 17, 22, 13, creamEff, 1.0, 0, 0.78);
    } else if (sp === 'bear') {
      furOval(0, 14.5, 23, 15.5, c2Eff, 0.96, 0, 0.75);
      for (const k of [-1, 1]) {
        furOval(k * 20, -14, 6, 3.2, c2Eff, 0.92, -k * 0.14, 0.65);
      }
    } else if (sp === 'otter') {
      furOval(-22, 13, 21, 13, creamEff, 0.94, 0.12, 0.72);
      furOval(22, 13, 21, 13, creamEff, 0.94, -0.12, 0.72);
      furOval(0, 14.5, 22, 15, c2Eff, 0.96, 0, 0.75);
    } else if (sp === 'deer') {
      for (const k of [-1, 1]) {
        furOval(k * 19, -13, 5.4, 2.9, creamEff, 0.94, -k * 0.12, 0.65);
        furOval(k * 28, -22, 3.4, 2.2, creamEff, 0.78, 0, 0.55);
      }
      furOval(0, 14.5, 21, 14, creamEff, 0.95, 0, 0.75);
    } else if (sp === 'bunny') {
      furOval(0, 14, 18, 12, creamEff, 0.72, 0, 0.68);
      furOval(0, -19, 8, 11, creamEff, 0.35, 0, 0.55);
    } else if (sp === 'axolotl') {
      for (const k of [-1, 1]) {
        furOval(k * 29, 10, 10, 7, mixHex(coatHex, '#ff8cb8', 0.45), 0.42, 0, 0.55);
      }
    } else if (sp === 'cat') {
      ctx.strokeStyle = mixHex(coatHex, '#342240', 0.24);
      ctx.lineWidth = 2.0 * sx;
      ctx.lineCap = 'round';
      for (const ox of [-7.5, 0, 7.5]) {
        ctx.beginPath();
        ctx.moveTo(cx + ox * sx, cy - 29 * sy);
        ctx.lineTo(cx + ox * 0.82 * sx, cy - 21 * sy);
        ctx.stroke();
      }
      for (const k of [-1, 1]) {
        for (const r of [0, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + k * 37 * sx, cy + (7 + r * 6) * sy);
          ctx.lineTo(cx + k * 48 * sx, cy + (5 + r * 6) * sy);
          ctx.stroke();
        }
      }
    }

    // Head coat pattern accents (eye-patch or tabby cheek stripes)
    const effPat = mixHex('#b5b5c0', patCol || shadeColor(col, -0.24), bloomT);
    if (pat === 1) {
      furOval(-24, -1, 16, 15, effPat, 0.82, -0.18, 0.65);
    } else if (pat === 2) {
      ctx.strokeStyle = effPat;
      ctx.lineWidth = 2.0 * sx;
      ctx.lineCap = 'round';
      for (const k of [-1, 1]) {
        for (let r = 0; r < 2; r++) {
          ctx.beginPath();
          ctx.moveTo(cx + k * 39 * sx, cy + (4 + r * 6) * sy);
          ctx.lineTo(cx + k * 52 * sx, cy + (2 + r * 6) * sy);
          ctx.stroke();
        }
      }
    }
  }

  const tex = finalizeTex(canvas, THREE.SRGBColorSpace, false, compact ? 1 : 2);
  return setLru(headTextureCache, key, tex, compact ? 28 : 56);
}

/**
 * Full-color plush body coat texture (256x256):
 * Bakes the exact coat base color + subtle plush gradient shading + true-color species coat details
 * and all 10 PATTERN_OPTIONS. Matches getOrCreateHeadTexture seamlessly.
 */
export function getOrCreateBodyTexture(look: PlayerLook, bloomQ: number): THREE.CanvasTexture {
  const compact = isCompactMochiDevice();
  const sp = look.sp || 'cat';
  const pat = look.pat || 0;
  const col = look.col || '#ffb3c7';
  const c2 = look.c2 || shadeColor(col, 0.55);
  const patCol = look.patCol || look.dye2 || '';
  const key = `${compact ? 1 : 0}|${sp}|${pat}|${col}|${c2}|${patCol}|${bloomQ}`;

  const existing = bodyTextureCache.get(key);
  if (existing) return existing;

  const size = compact ? 128 : 256;
  const S = size / 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bloomT = THREE.MathUtils.clamp(bloomQ / 4, 0, 1);
    const coatHex = resolvePlushCoatHex(col, bloomQ, '#ffb3c7');
    const c2Eff = mixHex('#c2c2cc', c2, bloomT);

    // Clean, luminous plush base with subtle shoulder/hip ambient shading matching headTexture
    const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0.0, mixHex(coatHex, '#3b2a45', 0.08));
    baseGrad.addColorStop(0.18, coatHex);
    baseGrad.addColorStop(0.7, coatHex);
    baseGrad.addColorStop(1.0, mixHex(coatHex, '#3b2a45', 0.11));
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    const drawWrapEllipse = (
      x: number,
      y: number,
      rx: number,
      ry: number,
      rot = 0
    ) => {
      for (const ox of [-size, 0, size]) {
        ctx.beginPath();
        ctx.ellipse(x + ox, y, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Species coat micro-patterns
    if (isHumanSpecies(sp)) {
      // Subtle collarbone glow & warm shoulder shading for anime human skin
      const collarGrad = ctx.createLinearGradient(0, size * 0.08, 0, size * 0.34);
      collarGrad.addColorStop(0, mixHex(coatHex, '#3b2420', 0.08));
      collarGrad.addColorStop(0.55, mixHex(coatHex, '#ffffff', 0.08));
      collarGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = collarGrad;
      ctx.fillRect(0, 0, size, size * 0.36);
    } else if (sp === 'owl') {
      ctx.strokeStyle = mixHex(coatHex, '#4a352a', 0.24);
      ctx.lineWidth = 2.0 * S;
      for (let row = 0; row < 5; row++) {
        for (let colI = 0; colI < 8; colI++) {
          const sx = (colI * 32 + (row % 2) * 16) * S;
          const sy = (48 + row * 32) * S;
          ctx.beginPath();
          ctx.arc(sx, sy, 12 * S, 0.25, Math.PI - 0.25);
          ctx.stroke();
        }
      }
    } else if (sp === 'deer') {
      ctx.fillStyle = mixHex('#c2c2cc', '#fff8ee', bloomT);
      ctx.globalAlpha = 0.85;
      for (const [dx, dy, dr] of [
        [52, 92, 8],
        [86, 118, 6.5],
        [170, 116, 6.5],
        [204, 92, 8],
        [68, 152, 7],
        [188, 152, 7],
      ]) {
        drawWrapEllipse(dx * S, dy * S, dr * S, dr * S);
      }
      ctx.globalAlpha = 1;
    } else if (sp === 'slime') {
      const cGrad = ctx.createRadialGradient(size * 0.4, size * 0.3, 4 * S, size * 0.5, size * 0.5, 110 * S);
      cGrad.addColorStop(0, 'rgba(255,255,255,0.48)');
      cGrad.addColorStop(0.6, 'rgba(225,250,255,0.16)');
      cGrad.addColorStop(1, 'rgba(160,210,235,0.0)');
      ctx.fillStyle = cGrad;
      ctx.fillRect(0, 0, size, size);
    }

    // Overlay any of the 10 Coat Patterns seamlessly across UV wrap
    const rawPatColor = patCol || (pat === 6 ? '#ffffff' : pat === 7 ? '#ffd23f' : shadeColor(col, -0.22));
    const effPat = mixHex('#b5b5c0', rawPatColor, bloomT);

    if (pat === 1) {
      ctx.fillStyle = effPat;
      ctx.globalAlpha = 0.78;
      for (const [x, y, rx, ry] of [
        [44, 78, 15, 12],
        [136, 74, 14, 11],
        [206, 92, 16, 13],
        [82, 164, 17, 13],
        [180, 174, 15, 12],
      ]) {
        drawWrapEllipse(x * S, y * S, rx * S, ry * S, 0.28);
      }
      ctx.globalAlpha = 1;
    } else if (pat === 2) {
      ctx.fillStyle = effPat;
      ctx.globalAlpha = 0.52;
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(0, (32 + i * 36) * S, size, 10 * S);
      }
      ctx.globalAlpha = 1;
    } else if (pat === 3) {
      ctx.fillStyle = mixHex('#c2c2cc', patCol || '#fff5a6', bloomT);
      for (const [x, y, r] of [
        [46, 76, 8],
        [114, 108, 6.5],
        [192, 82, 9],
        [72, 176, 7.5],
        [164, 156, 8],
        [218, 174, 6.5],
      ]) {
        drawStarPath(ctx, x * S, y * S, r * S, r * 0.42 * S, 4);
        ctx.fill();
      }
    } else if (pat === 4) {
      ctx.fillStyle = effPat;
      ctx.globalAlpha = 0.68;
      for (let i = 0; i < 36; i++) {
        const fx = (24 + ((i * 53) % 210)) * S;
        const fy = (40 + ((i * 89) % 180)) * S;
        ctx.beginPath();
        ctx.arc(fx, fy, (2.0 + (i % 3) * 0.7) * S, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (pat === 5) {
      ctx.fillStyle = effPat;
      ctx.globalAlpha = 0.82;
      for (const [x, y, rx, ry] of [
        [62, 136, 26, 22],
        [194, 136, 26, 22],
      ]) {
        drawWrapEllipse(x * S, y * S, rx * S, ry * S);
      }
      ctx.globalAlpha = 1;
    } else if (pat === 6) {
      ctx.fillStyle = mixHex('#c2c2cc', '#ffffff', bloomT);
      ctx.globalAlpha = 0.9;
      for (const [cx0, cy0, sc] of [
        [56, 92, 1.0],
        [182, 118, 1.08],
        [108, 184, 0.92],
      ]) {
        for (const [ox, oy, r] of [
          [-12, 2, 10],
          [0, -4, 13],
          [12, 2, 10],
        ]) {
          drawWrapEllipse((cx0 + ox * sc) * S, (cy0 + oy * sc) * S, r * sc * S, r * sc * S);
        }
      }
      ctx.globalAlpha = 1;
    } else if (pat === 7) {
      const cStar = mixHex('#b5b5c0', patCol || '#ffe066', bloomT);
      ctx.fillStyle = cStar;
      for (const [x, y, r] of [
        [48, 70, 11],
        [142, 90, 8.5],
        [208, 78, 10],
        [84, 162, 10],
        [178, 174, 11.5],
      ]) {
        drawStarPath(ctx, x * S, y * S, r * S, r * 0.45 * S, 5);
        ctx.fill();
      }
    } else if (pat === 8) {
      const neb = ctx.createRadialGradient(size * 0.45, size * 0.45, 8 * S, size * 0.5, size * 0.5, 115 * S);
      neb.addColorStop(0, mixHex('#9e9ea8', patCol || '#b48cff', bloomT));
      neb.addColorStop(0.55, 'rgba(110, 185, 255, 0.32)');
      neb.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(255, 250, 200, 0.9)';
      for (let i = 0; i < 20; i++) {
        ctx.beginPath();
        ctx.arc(((i * 67 + 20) % 236) * S, ((i * 97 + 30) % 210) * S, (1.4 + (i % 3) * 0.7) * S, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pat === 9) {
      const gradOverlay = ctx.createLinearGradient(0, size * 0.28, 0, size);
      gradOverlay.addColorStop(0, 'rgba(255,255,255,0)');
      gradOverlay.addColorStop(1, c2Eff);
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = gradOverlay;
      ctx.fillRect(0, 0, size, size);
      ctx.globalAlpha = 1;
    }
  }

  const tex = finalizeTex(canvas, THREE.SRGBColorSpace, true, compact ? 1 : 2);
  return setLru(bodyTextureCache, key, tex, compact ? 28 : 56);
}

/**
 * Soft species belly texture (scalloped owl chest feathers, ribbed penguin crest, plush sheen).
 */
export function getOrCreateBellyTexture(sp: string): THREE.CanvasTexture {
  const compact = isCompactMochiDevice();
  const key = `${compact ? 1 : 0}|${sp}`;
  const existing = bellyTextureCache.get(key);
  if (existing) return existing;

  const size = compact ? 64 : 128;
  const S = size / 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.42, 4 * S, size * 0.5, size * 0.5, 64 * S);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.75, '#f6f2f6');
    grad.addColorStop(1, '#ded7e2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    if (sp === 'owl') {
      ctx.strokeStyle = 'rgba(130, 95, 78, 0.35)';
      ctx.lineWidth = 2.4 * S;
      ctx.lineCap = 'round';
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 4; c++) {
          const x = (24 + c * 26 + (r % 2) * 13) * S;
          const y = (24 + r * 20) * S;
          ctx.beginPath();
          ctx.arc(x, y, 9.5 * S, 0.22, Math.PI - 0.22);
          ctx.stroke();
        }
      }
    } else if (sp === 'penguin' || sp === 'axolotl') {
      ctx.strokeStyle = 'rgba(140, 175, 200, 0.22)';
      ctx.lineWidth = 2 * S;
      for (let y = 24; y < 110; y += 18) {
        ctx.beginPath();
        ctx.arc(size * 0.5, y * S, 24 * S, 0.3, Math.PI - 0.3);
        ctx.stroke();
      }
    }
  }

  const tex = finalizeTex(canvas, THREE.SRGBColorSpace);
  return setLru(bellyTextureCache, key, tex, 24);
}

/**
 * Shared coat surface micro-bump + roughness maps for plush / velvet / pearl / silk.
 */
export function getFurSurfaceMaps(finish: CoatFinishKind): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const existing = furMapsCache.get(finish);
  if (existing) return existing;

  const size = 128;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  const rnd = seededRand(finish.charCodeAt(0) * 131 + 77);

  if (bCtx && rCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    const baseRough = finish === 'pearl' ? 75 : finish === 'silk' ? 88 : finish === 'velvet' ? 195 : 145;
    rCtx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
    rCtx.fillRect(0, 0, size, size);

    if (finish === 'silk') {
      bCtx.strokeStyle = 'rgba(210,210,210,0.32)';
      bCtx.lineWidth = 1.2;
      for (let i = -size; i < size * 2; i += 4) {
        bCtx.beginPath();
        bCtx.moveTo(i, 0);
        bCtx.lineTo(i + size, size);
        bCtx.stroke();
      }
    } else if (finish === 'pearl') {
      for (let i = 0; i < 140; i++) {
        const x = rnd() * size;
        const y = rnd() * size;
        const v = Math.floor(110 + rnd() * 50);
        bCtx.fillStyle = `rgb(${v},${v},${v})`;
        bCtx.fillRect(x, y, 2, 2);
        const rv = Math.floor(40 + rnd() * 55);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(x, y, 2, 2);
      }
    } else {
      const tuftCount = finish === 'velvet' ? 280 : 180;
      for (let i = 0; i < tuftCount; i++) {
        const x = rnd() * size;
        const y = rnd() * size;
        const shade = Math.floor(118 + rnd() * 26);
        bCtx.fillStyle = `rgba(${shade},${shade},${shade},0.35)`;
        bCtx.beginPath();
        bCtx.arc(x, y, 1.4, 0, Math.PI * 2);
        bCtx.fill();
        const rVal = Math.floor(baseRough - 10 + rnd() * 20);
        rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
        rCtx.fillRect(x, y, 2, 2);
      }
    }
  }

  const bumpMap = finalizeTex(bCanvas, THREE.NoColorSpace, true);
  const roughnessMap = finalizeTex(rCanvas, THREE.NoColorSpace, true);
  bumpMap.repeat.set(2, 2);
  roughnessMap.repeat.set(2, 2);
  const pair = { bumpMap, roughnessMap };
  furMapsCache.set(finish, pair);
  return pair;
}

/**
 * Multi-Texture Procedural Hair PBR + Alpha-Cutout Strand-Card Library.
 * Generates 6 genuinely distinct hair textures (silky, wavy, curly, coily, feathered, braided):
 * - `map`, `bumpMap`, `roughnessMap`: seamless under-mass & crown scalp maps (zero bald spots)
 * - `cardMap`: RGBA feathered strand-card texture (`alphaTest`) tapering from cohesive roots (v=0)
 *   into dozens of fine airy wispy individual hair tips (v=1) so zero blocky edges ever show!
 * All 4 maps set `flipY = false` so canvas y=0 -> v=0 (root) and y=size -> v=1 (tip) accurately.
 */
/** Converts a seamless-X grayscale height canvas into a crisp tangent-space normal map canvas. */
function buildHairNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 3.6): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const outCtx = out.getContext('2d');
  if (!srcCtx || !outCtx) return out;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;
  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const cy = y < 0 ? 0 : y >= h ? h - 1 : y;
    return src[(cy * w + wx) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const tc = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const ml = sample(x - 1, y);
      const mr = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const bc = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const i = (y * w + x) * 4;
      dst[i] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  outCtx.putImageData(dstImg, 0, 0);
  return out;
}

export function getHairSurfaceMaps(kind: HairTextureKind = 'silky'): HairTexturePack {
  const existing = hairMapsCache.get(kind);
  if (existing) return existing;

  const size = isCompactMochiDevice() ? 384 : 512;
  const S = size / 512;
  const seedBase =
    kind === 'silky'
      ? 90210
      : kind === 'wavy'
      ? 44123
      : kind === 'curly'
      ? 77319
      : kind === 'coily'
      ? 55107
      : kind === 'feathered'
      ? 61829
      : 31415;
  const rnd = seededRand(seedBase);

  const aCan = document.createElement('canvas');
  const cCan = document.createElement('canvas');
  const bCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  aCan.width = cCan.width = bCan.width = rCan.width = size;
  aCan.height = cCan.height = bCan.height = size;
  const aCtx = aCan.getContext('2d');
  const cCtx = cCan.getContext('2d');
  const bCtx = bCan.getContext('2d');
  const rCtx = rCan.getContext('2d');

  if (aCtx && cCtx && bCtx && rCtx) {
    // 1. Deep shadow-valley base (dramatic photographic dark-to-light contrast between locks!)
    const aGrad = aCtx.createLinearGradient(0, 0, 0, size);
    if (kind === 'coily') {
      // Rich cohesive velvety base so user hair dye stays vibrant & deep (ZERO salt-and-pepper speckle!)
      aGrad.addColorStop(0.0, '#bdb7c2');
      aGrad.addColorStop(0.35, '#cfc9d4');
      aGrad.addColorStop(0.70, '#cbc4d0');
      aGrad.addColorStop(1.0, '#b9b2bf');
    } else if (kind === 'braided') {
      aGrad.addColorStop(0.0, '#1c161e');
      aGrad.addColorStop(0.50, '#2a222d');
      aGrad.addColorStop(1.0, '#1a151c');
    } else {
      aGrad.addColorStop(0.0, '#262029');
      aGrad.addColorStop(0.24, '#3d3441');
      aGrad.addColorStop(0.62, '#443a48');
      aGrad.addColorStop(1.0, '#27202a');
    }
    aCtx.fillStyle = aGrad;
    aCtx.fillRect(0, 0, size, size);

    // Deep recessed height baseline & high-roughness valley floor
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, 0, size, size);

    const rBase = kind === 'coily' ? '#f2f2f2' : kind === 'curly' ? '#d4d4d4' : '#b8b8b8';
    rCtx.fillStyle = rBase;
    rCtx.fillRect(0, 0, size, size);

    const strokeWrapped = (
      ctx: CanvasRenderingContext2D,
      pts: number[],
      color: string,
      width: number,
      wrap = true
    ) => {
      if (pts.length < 4) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const offsets = wrap ? [-size, 0, size] : [0];
      for (const ox of offsets) {
        let minX = Infinity;
        let maxX = -Infinity;
        for (let i = 0; i < pts.length; i += 2) {
          const x = pts[i] + ox;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
        if (maxX < -width || minX > size + width) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0] + ox, pts[1]);
        for (let p = 2; p < pts.length; p += 2) {
          ctx.lineTo(pts[p] + ox, pts[p + 1]);
        }
        ctx.stroke();
      }
    };

    /**
     * Paints a sculpted twisting multi-fiber hair lock:
     * 1) Deep recessed contact shadow trough
     * 2) Solid rounded lock under-volume
     * 3) Dozens of razor-fine parallel/twisting individual hair strands (dark crevices -> bright specular crests!)
     * 4) Fine stray flyaway wisps peeling across neighboring locks
     */
    const paintLockRibbon = (
      spine: { x: number; y: number }[],
      halfW: number,
      fibers: number,
      opts: {
        tierBoost?: number;
        twistTurns?: number;
        flyaways?: number;
        glossMin?: number;
        glossMax?: number;
        taperEnd?: boolean;
        taperStart?: boolean;
        peakPos?: number;
      } = {}
    ) => {
      const n = spine.length;
      if (n < 3) return;
      const tierBoost = opts.tierBoost ?? 1.0;
      const twistTurns = opts.twistTurns ?? 0.65;
      const flyaways = opts.flyaways ?? 3;
      const glossMin = opts.glossMin ?? 52;
      const glossMax = opts.glossMax ?? 108;
      const peakPos = opts.peakPos ?? 0.45;
      const taperEnd = opts.taperEnd ?? false;
      const taperStart = opts.taperStart ?? false;

      // Compute perpendicular unit normals along the lock spine
      const nxArr: number[] = new Array(n);
      const nyArr: number[] = new Array(n);
      const wArr: number[] = new Array(n);
      for (let i = 0; i < n; i++) {
        const p0 = spine[Math.max(0, i - 1)];
        const p1 = spine[Math.min(n - 1, i + 1)];
        let dx = p1.x - p0.x;
        let dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        nxArr[i] = -dy;
        nyArr[i] = dx;
        const t = i / (n - 1);
        let wMul = 1.0;
        if (taperStart) wMul *= 0.35 + 0.65 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5);
        if (taperEnd) wMul *= 1.0 - Math.pow(t, 1.8) * 0.68;
        wArr[i] = halfW * wMul;
      }

      const spinePts: number[] = [];
      const shadowPts: number[] = [];
      for (let i = 0; i < n; i++) {
        spinePts.push(spine[i].x, spine[i].y);
        shadowPts.push(spine[i].x + 2.2 * S, spine[i].y + 2.4 * S);
      }

      // Layer 1: Deep contact shadow valley behind the lock
      strokeWrapped(aCtx, shadowPts, 'rgba(10, 6, 12, 0.72)', halfW * 2.18);
      strokeWrapped(bCtx, shadowPts, 'rgba(20, 20, 20, 0.78)', halfW * 2.14);
      strokeWrapped(rCtx, shadowPts, 'rgba(220, 220, 220, 0.45)', halfW * 2.1);

      // Layer 2: Solid shaded core lock ribbon (zero bald gaps between fibers)
      const bodyV = Math.round(Math.min(175, 114 * tierBoost));
      strokeWrapped(aCtx, spinePts, `rgb(${bodyV},${Math.round(bodyV * 0.96)},${Math.round(bodyV * 0.99)})`, halfW * 1.88);
      strokeWrapped(bCtx, spinePts, `rgb(${Math.round(108 * tierBoost)},${Math.round(108 * tierBoost)},${Math.round(108 * tierBoost)})`, halfW * 1.82);
      strokeWrapped(rCtx, spinePts, 'rgb(142,142,142)', halfW * 1.78);

      // Layer 3: Razor-fine individual twisting hair fibers inside the lock
      const twistPhase = rnd() * Math.PI * 2;
      for (let f = 0; f < fibers; f++) {
        const uBase = fibers <= 1 ? 0 : (f / (fibers - 1)) * 2 - 1;
        const uJitter = (rnd() - 0.5) * (1.8 / Math.max(4, fibers));
        const u = THREE.MathUtils.clamp(uBase + uJitter, -1.02, 1.02);
        const ridge = Math.cos(u * Math.PI * 0.48); // 1 at lock crest, ~0 at edge
        const isDarkFiber = rnd() < 0.24 || Math.abs(u) > 0.78;
        const isHeroGlint = !isDarkFiber && ridge > 0.58 && rnd() < 0.34;
        const pts: number[] = [];
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          const twistShift = Math.sin(t * Math.PI * 2 * twistTurns + twistPhase) * 0.16;
          const off = (u * (0.94 + Math.sin(t * Math.PI * twistTurns + u * 2.2) * 0.10) + twistShift * (1 - Math.abs(u) * 0.45)) * wArr[i];
          pts.push(spine[i].x + nxArr[i] * off, spine[i].y + nyArr[i] * off);
        }

        const lw = (isHeroGlint ? 0.85 + rnd() * 0.75 : isDarkFiber ? 0.95 + rnd() * 0.95 : 0.75 + rnd() * 1.05) * S;
        const midLit = 0.72 + 0.28 * Math.exp(-Math.pow((peakPos - 0.5) * 1.4, 2));
        if (isDarkFiber) {
          const dv = Math.round(24 + rnd() * 48);
          strokeWrapped(aCtx, pts, `rgba(${dv},${Math.round(dv * 0.88)},${Math.round(dv * 0.95)},${0.72 + rnd() * 0.22})`, lw);
          const bv = Math.round(38 + rnd() * 46);
          strokeWrapped(bCtx, pts, `rgba(${bv},${bv},${bv},0.62)`, lw);
          strokeWrapped(rCtx, pts, 'rgba(186,186,186,0.45)', lw);
        } else if (isHeroGlint) {
          const hv = Math.round(Math.min(255, (232 + rnd() * 24) * Math.min(1.06, tierBoost) * midLit));
          const ha = 0.78 + rnd() * 0.20;
          strokeWrapped(aCtx, pts, `rgba(${hv},${Math.round(hv * 0.97)},${Math.round(hv * 0.94)},${ha})`, lw);
          const bv = Math.round(224 + rnd() * 30);
          strokeWrapped(bCtx, pts, `rgba(${bv},${bv},${bv},0.80)`, lw);
          const rv = Math.round(glossMin + rnd() * 18);
          strokeWrapped(rCtx, pts, `rgba(${rv},${rv},${rv},0.72)`, lw);
        } else {
          const mv = Math.round(Math.min(238, (124 + ridge * 92 + (rnd() - 0.5) * 44) * tierBoost));
          strokeWrapped(aCtx, pts, `rgba(${mv},${Math.round(mv * 0.96)},${Math.round(mv * 0.95)},${0.68 + rnd() * 0.24})`, lw);
          const bv = Math.round(118 + ridge * 92 + (rnd() - 0.5) * 28);
          strokeWrapped(bCtx, pts, `rgba(${bv},${bv},${bv},0.64)`, lw);
          const rv = Math.round(THREE.MathUtils.lerp(glossMax, glossMin, ridge));
          strokeWrapped(rCtx, pts, `rgba(${rv},${rv},${rv},0.52)`, lw);
        }
      }

      // Layer 4: Delicate airy flyaway wisps peeling slightly out across neighboring locks
      for (let w = 0; w < flyaways; w++) {
        const side = rnd() < 0.5 ? -1 : 1;
        const startI = Math.floor(rnd() * Math.max(1, n * 0.5));
        const endI = Math.min(n - 1, startI + Math.floor(n * (0.32 + rnd() * 0.45)));
        const bow = (halfW * (1.05 + rnd() * 0.68)) * side;
        const pts: number[] = [];
        for (let i = startI; i <= endI; i++) {
          const lt = (i - startI) / Math.max(1, endI - startI);
          const off = side * wArr[i] * 0.78 + Math.sin(lt * Math.PI) * bow;
          pts.push(spine[i].x + nxArr[i] * off, spine[i].y + nyArr[i] * off);
        }
        const bright = rnd() < 0.58;
        const fv = bright ? Math.round(Math.min(255, 224 + rnd() * 31)) : Math.round(52 + rnd() * 44);
        strokeWrapped(aCtx, pts, `rgba(${fv},${Math.round(fv * 0.96)},${Math.round(fv * 0.93)},${bright ? 0.72 : 0.6})`, (0.7 + rnd() * 0.55) * S);
        if (bright) {
          strokeWrapped(bCtx, pts, 'rgba(232,232,232,0.58)', 0.9 * S);
          strokeWrapped(rCtx, pts, `rgba(${glossMin},${glossMin},${glossMin},0.65)`, 0.9 * S);
        }
      }
    };

    if (kind === 'braided') {
      // Sculpted tight 3-strand interlocking diagonal woven plait ribbons with crisp fine fibers
      const rows = 8;
      const cols = 4;
      const cellH = size / rows;
      const cellW = size / cols;
      for (let r = -1; r <= rows + 2; r++) {
        for (let c = -1; c <= cols + 1; c++) {
          const diag = r % 2 === 0 ? 1 : -1;
          const cx = (c + (r % 2 === 0 ? 0.5 : 0.0)) * cellW;
          const cy = r * cellH;
          const x0 = cx - diag * cellW * 0.58;
          const y0 = cy - cellH * 0.45;
          const x1 = cx + diag * cellW * 0.14;
          const y1 = cy + cellH * 0.08;
          const x2 = cx + diag * cellW * 0.62;
          const y2 = cy + cellH * 0.72;
          const spine: { x: number; y: number }[] = [];
          const steps = 14;
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const omt = 1 - t;
            spine.push({
              x: omt * omt * x0 + 2 * omt * t * x1 + t * t * x2,
              y: omt * omt * y0 + 2 * omt * t * y1 + t * t * y2,
            });
          }
          paintLockRibbon(spine, cellW * 0.30, 22, {
            tierBoost: r % 2 === 0 ? 1.06 : 0.94,
            twistTurns: 0.4,
            flyaways: 1,
            glossMin: 56,
            glossMax: 118,
          });
        }
      }
      cCtx.drawImage(aCan, 0, 0);
    } else if (kind === 'coily') {
      // Seamless tileable 4C/4B velvety cotton-coil texture:
      // Cohesive plush albedo (preserves deep black, espresso, auburn, blonde & pastel dyes cleanly!)
      // paired with deeply sculpted interlocking ringlet/S-coil normal & bump maps + true matte roughness.
      aCtx.fillStyle = '#c4bec8';
      aCtx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#242424';
      bCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#f0f0f0';
      rCtx.fillRect(0, 0, size, size);

      const drawWrappedCoil = (
        cx: number,
        cy: number,
        rx: number,
        ry: number,
        startA: number,
        spanA: number,
        rot: number,
        w: number,
        col: string,
        bVal: number,
        rVal: number
      ) => {
        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            const x = cx + ox;
            const y = cy + oy;
            if (x < -rx * 2 || x > size + rx * 2 || y < -ry * 2 || y > size + ry * 2) continue;
            aCtx.strokeStyle = col;
            aCtx.lineWidth = w;
            aCtx.lineCap = 'round';
            aCtx.beginPath();
            aCtx.ellipse(x, y, rx, ry, rot, startA, startA + spanA);
            aCtx.stroke();

            bCtx.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
            bCtx.lineWidth = w * 1.18;
            bCtx.lineCap = 'round';
            bCtx.beginPath();
            bCtx.ellipse(x, y, rx, ry, rot, startA, startA + spanA);
            bCtx.stroke();

            rCtx.strokeStyle = `rgb(${rVal},${rVal},${rVal})`;
            rCtx.lineWidth = w * 1.05;
            rCtx.lineCap = 'round';
            rCtx.beginPath();
            rCtx.ellipse(x, y, rx, ry, rot, startA, startA + spanA);
            rCtx.stroke();
          }
        }
      };

      const drawWrappedDot = (cx: number, cy: number, rad: number, col: string, bVal: number, rVal: number) => {
        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            const x = cx + ox;
            const y = cy + oy;
            if (x < -rad * 2 || x > size + rad * 2 || y < -rad * 2 || y > size + rad * 2) continue;
            aCtx.fillStyle = col;
            aCtx.beginPath();
            aCtx.arc(x, y, rad, 0, Math.PI * 2);
            aCtx.fill();
            bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
            bCtx.beginPath();
            bCtx.arc(x, y, rad, 0, Math.PI * 2);
            bCtx.fill();
            rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
            rCtx.beginPath();
            rCtx.arc(x, y, rad, 0, Math.PI * 2);
            rCtx.fill();
          }
        }
      };

      // Pass 1: Soft low-frequency cotton-clump hollows (subtle tonal depth — zero dark spots!)
      for (let i = 0; i < 180; i++) {
        const cx = rnd() * size;
        const cy = rnd() * size;
        const rad = (11 + rnd() * 15) * S;
        const v = Math.round(166 + rnd() * 26);
        drawWrappedDot(
          cx,
          cy,
          rad,
          `rgb(${v},${Math.round(v * 0.97)},${Math.round(v * 1.0)})`,
          42 + Math.round(rnd() * 34),
          246
        );
      }

      // Pass 2: Dense interlocking mid-tone C/S coil loops (sculpts lush 4C density in normal map)
      for (let i = 0; i < 720; i++) {
        const cx = rnd() * size;
        const cy = rnd() * size;
        const rx = (5.2 + rnd() * 8.2) * S;
        const ry = rx * (0.64 + rnd() * 0.56);
        const startA = rnd() * Math.PI * 2;
        const spanA = Math.PI * (1.05 + rnd() * 1.05);
        const rot = rnd() * Math.PI;
        const w = (3.4 + rnd() * 3.6) * S;
        const v = Math.round(182 + rnd() * 32);
        drawWrappedCoil(
          cx,
          cy,
          rx,
          ry,
          startA,
          spanA,
          rot,
          w,
          `rgb(${v},${Math.round(v * 0.97)},${Math.round(v * 0.98)})`,
          112 + Math.round(rnd() * 58),
          232 + Math.round(rnd() * 16)
        );
      }

      // Pass 3: Subtle recessed curl pockets for normal-map shadowing (soft albedo AO so color stays true!)
      for (let i = 0; i < 280; i++) {
        const cx = rnd() * size;
        const cy = rnd() * size;
        const rad = (2.6 + rnd() * 4.2) * S;
        drawWrappedDot(cx, cy, rad, 'rgba(116, 108, 122, 0.34)', 18, 250);
      }

      // Pass 4: Crisp velvety sunlit spring-coil ridges
      for (let i = 0; i < 620; i++) {
        const cx = rnd() * size;
        const cy = rnd() * size;
        const rx = (3.6 + rnd() * 6.4) * S;
        const ry = rx * (0.60 + rnd() * 0.62);
        const startA = rnd() * Math.PI * 2;
        const spanA = Math.PI * (0.9 + rnd() * 1.25);
        const rot = rnd() * Math.PI;
        const w = (2.0 + rnd() * 2.4) * S;
        const v = Math.round(208 + rnd() * 32);
        drawWrappedCoil(
          cx,
          cy,
          rx,
          ry,
          startA,
          spanA,
          rot,
          w,
          `rgb(${v},${Math.round(v * 0.98)},${Math.round(v * 0.97)})`,
          184 + Math.round(rnd() * 62),
          224 + Math.round(rnd() * 22)
        );
      }

      // Pass 5: Ultra-fine frizzy microfiber crown halos for close-up tactile realism
      for (let i = 0; i < 540; i++) {
        const cx = rnd() * size;
        const cy = rnd() * size;
        const rx = (2.1 + rnd() * 4.4) * S;
        const ry = rx * (0.55 + rnd() * 0.65);
        const startA = rnd() * Math.PI * 2;
        const spanA = Math.PI * (0.75 + rnd() * 1.0);
        const rot = rnd() * Math.PI;
        const w = (1.1 + rnd() * 1.3) * S;
        const v = Math.round(226 + rnd() * 24);
        drawWrappedCoil(
          cx,
          cy,
          rx,
          ry,
          startA,
          spanA,
          rot,
          w,
          `rgba(${v},${Math.round(v * 0.98)},${Math.round(v * 0.97)},0.58)`,
          236,
          216
        );
      }
      cCtx.drawImage(aCan, 0, 0);
    } else if (kind === 'curly') {
      // Overlapping spiral ringlet S-curl locks with dramatic dark under-curl shadow pockets
      for (let pass = 0; pass < 3; pass++) {
        const count = pass === 0 ? 12 : pass === 1 ? 14 : 11;
        const tierBoost = pass === 0 ? 0.68 : pass === 1 ? 0.98 : 1.14;
        for (let i = 0; i < count; i++) {
          const x0 = ((i + rnd() * 0.85) / count) * size;
          const freq = 3.2 + rnd() * 2.2;
          const amp = (22 + rnd() * 18) * S;
          const drift = (rnd() - 0.5) * 44 * S;
          const ph = rnd() * Math.PI * 2;
          const steps = 36;
          const spine: { x: number; y: number }[] = [];
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const y = THREE.MathUtils.lerp(-28 * S, size + 28 * S, t);
            const x =
              x0 +
              drift * t +
              Math.sin(t * Math.PI * freq + ph) * amp +
              Math.cos(t * Math.PI * freq * 2.0 + ph) * amp * 0.14;
            spine.push({ x, y });
          }
          paintLockRibbon(spine, (15 + rnd() * 11) * S, 24, {
            tierBoost,
            twistTurns: 1.15,
            flyaways: pass === 2 ? 4 : 2,
            glossMin: 48,
            glossMax: 112,
          });
        }
      }
      cCtx.drawImage(aCan, 0, 0);
    } else if (kind === 'wavy') {
      // Photographic interlocking twisting S-wave locks matching the user's reference photo!
      for (let pass = 0; pass < 3; pass++) {
        const count = pass === 0 ? 14 : pass === 1 ? 16 : 12;
        const tierBoost = pass === 0 ? 0.66 : pass === 1 ? 0.96 : 1.15;
        for (let i = 0; i < count; i++) {
          const x0 = ((i + rnd() * 0.85) / count) * size;
          const freq = 1.65 + rnd() * 1.45;
          const amp = (pass === 2 ? 26 + rnd() * 26 : 18 + rnd() * 18) * S;
          const sweep = (rnd() - 0.5) * (pass === 2 ? 96 : 54) * S;
          const ph = rnd() * Math.PI * 2;
          const steps = 32;
          const yStart = pass === 2 ? rnd() * size * 0.18 - 20 * S : -24 * S;
          const yEnd = size + 28 * S;
          const spine: { x: number; y: number }[] = [];
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const y = THREE.MathUtils.lerp(yStart, yEnd, t);
            const curlTail = Math.pow(Math.max(0, t - 0.58) / 0.42, 1.4) * (rnd() < 0.5 ? 1 : -1) * 14 * S;
            const x =
              x0 +
              sweep * Math.pow(t, 1.08) +
              Math.sin(t * Math.PI * freq + ph) * amp +
              curlTail * Math.sin(t * Math.PI * 2.4 + ph);
            spine.push({ x, y });
          }
          paintLockRibbon(spine, (pass === 2 ? 12 + rnd() * 12 : 16 + rnd() * 13) * S, pass === 2 ? 26 : 22, {
            tierBoost,
            twistTurns: pass === 2 ? 1.05 : 0.72,
            flyaways: pass === 2 ? 5 : 2,
            glossMin: 44,
            glossMax: 102,
            taperEnd: pass === 2,
          });
        }
      }
      // Hero sweeping foreground curl ribbons crossing softly over mid-layers
      for (let h = 0; h < 6; h++) {
        const x0 = rnd() * size;
        const y0 = rnd() * size * 0.55;
        const dir = h % 2 === 0 ? 1 : -1;
        const spine: { x: number; y: number }[] = [];
        for (let s = 0; s <= 24; s++) {
          const t = s / 24;
          spine.push({
            x: x0 + dir * Math.sin(t * Math.PI * 1.15) * (58 + rnd() * 34) * S + dir * t * 38 * S,
            y: y0 + t * (190 + rnd() * 120) * S,
          });
        }
        paintLockRibbon(spine, (9 + rnd() * 7) * S, 20, {
          tierBoost: 1.18,
          twistTurns: 0.9,
          flyaways: 4,
          glossMin: 40,
          glossMax: 88,
          taperStart: true,
          taperEnd: true,
        });
      }
      cCtx.drawImage(aCan, 0, 0);
    } else if (kind === 'feathered') {
      // Dynamic choppy layered tapered V-ribbons & windswept diagonal wisps
      for (let pass = 0; pass < 3; pass++) {
        const count = pass === 0 ? 15 : pass === 1 ? 18 : 14;
        const tierBoost = pass === 0 ? 0.68 : pass === 1 ? 0.98 : 1.14;
        for (let i = 0; i < count; i++) {
          const x0 = ((i + rnd() * 0.85) / count) * size;
          const flare = (rnd() - 0.5) * 86 * S;
          const amp = (10 + rnd() * 12) * S;
          const ph = rnd() * Math.PI * 2;
          const steps = 26;
          const spine: { x: number; y: number }[] = [];
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const y = THREE.MathUtils.lerp(-20 * S, size + 24 * S, t);
            const x = x0 + flare * Math.pow(t, 1.35) + Math.sin(t * Math.PI * 1.45 + ph) * amp;
            spine.push({ x, y });
          }
          paintLockRibbon(spine, (13 + rnd() * 9) * S, 22, {
            tierBoost,
            twistTurns: 0.5,
            flyaways: pass === 2 ? 5 : 2,
            glossMin: 46,
            glossMax: 98,
            taperEnd: pass >= 1,
          });
        }
      }
      cCtx.drawImage(aCan, 0, 0);
    } else {
      // 'silky': sleek multi-layered flowing parallel ribbon locks with mirror-sharp highlight fibers
      for (let pass = 0; pass < 3; pass++) {
        const count = pass === 0 ? 15 : pass === 1 ? 18 : 13;
        const tierBoost = pass === 0 ? 0.72 : pass === 1 ? 1.0 : 1.14;
        for (let i = 0; i < count; i++) {
          const x0 = ((i + rnd() * 0.72) / count) * size;
          const amp = (5 + rnd() * 6.5) * S;
          const ph = rnd() * Math.PI * 2;
          const steps = 24;
          const spine: { x: number; y: number }[] = [];
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const y = THREE.MathUtils.lerp(-20 * S, size + 20 * S, t);
            spine.push({ x: x0 + Math.sin(t * Math.PI * 1.05 + ph) * amp, y });
          }
          paintLockRibbon(spine, (14 + rnd() * 9) * S, 28, {
            tierBoost,
            twistTurns: 0.35,
            flyaways: pass === 2 ? 3 : 1,
            glossMin: 36,
            glossMax: 84,
          });
        }
      }
      cCtx.drawImage(aCan, 0, 0);
    }
  }

  const normalStrength =
    kind === 'coily'
      ? 4.4
      : kind === 'braided'
      ? 4.2
      : kind === 'curly'
      ? 4.0
      : kind === 'wavy'
      ? 3.8
      : kind === 'feathered'
      ? 3.4
      : 2.8;
  const nCan = buildHairNormalCanvas(bCan, normalStrength);

  const configureHairTex = (
    canvas: HTMLCanvasElement,
    colorSpace: THREE.ColorSpace,
    repeatX: boolean
  ): THREE.CanvasTexture => {
    const tex = finalizeTex(canvas, colorSpace, repeatX, isCompactMochiDevice() ? 2 : 4);
    tex.flipY = false;
    tex.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = kind === 'coily' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  };

  const pack: HairTexturePack = {
    map: configureHairTex(aCan, THREE.SRGBColorSpace, true),
    cardMap: configureHairTex(cCan, THREE.SRGBColorSpace, false),
    bumpMap: configureHairTex(bCan, THREE.NoColorSpace, true),
    normalMap: configureHairTex(nCan, THREE.NoColorSpace, true),
    roughnessMap: configureHairTex(rCan, THREE.NoColorSpace, true),
  };
  hairMapsCache.set(kind, pack);
  return pack;
}

/**
 * Shared fabric textures (knit, cotton, denim, brocade, fleece, leather) for clothing layers.
 */
export function getFabricMaps(kind: FabricKind): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const existing = fabricMapsCache.get(kind);
  if (existing) return existing;

  const size = 128;
  const aCan = document.createElement('canvas');
  const bCan = document.createElement('canvas');
  aCan.width = bCan.width = size;
  aCan.height = bCan.height = size;
  const aCtx = aCan.getContext('2d');
  const bCtx = bCan.getContext('2d');
  const rnd = seededRand(kind.charCodeAt(0) * 53 + kind.length * 19);

  if (aCtx && bCtx) {
    aCtx.fillStyle = '#f5f2f7';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    if (kind === 'knit') {
      // Cozy V-stitch knit ribs
      aCtx.lineWidth = 2;
      bCtx.lineWidth = 2.2;
      for (let y = 0; y < size; y += 10) {
        for (let x = 0; x < size; x += 12) {
          aCtx.strokeStyle = 'rgba(255,255,255,0.42)';
          aCtx.beginPath();
          aCtx.moveTo(x + 2, y + 1);
          aCtx.lineTo(x + 6, y + 7);
          aCtx.lineTo(x + 10, y + 1);
          aCtx.stroke();

          bCtx.strokeStyle = '#b4b4b4';
          bCtx.beginPath();
          bCtx.moveTo(x + 2, y + 1);
          bCtx.lineTo(x + 6, y + 7);
          bCtx.lineTo(x + 10, y + 1);
          bCtx.stroke();
        }
      }
    } else if (kind === 'denim') {
      // Diagonal denim twill weave + fine cotton grain
      aCtx.strokeStyle = 'rgba(255,255,255,0.22)';
      bCtx.strokeStyle = '#9c9c9c';
      aCtx.lineWidth = 1.4;
      bCtx.lineWidth = 1.4;
      for (let i = -size; i < size * 2; i += 4) {
        aCtx.beginPath();
        aCtx.moveTo(i, 0);
        aCtx.lineTo(i + size, size);
        aCtx.stroke();
        bCtx.beginPath();
        bCtx.moveTo(i, 0);
        bCtx.lineTo(i + size, size);
        bCtx.stroke();
      }
      for (let i = 0; i < 220; i++) {
        aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(70,80,105,0.1)';
        aCtx.fillRect(rnd() * size, rnd() * size, 2, 1);
      }
    } else if (kind === 'brocade') {
      // Ornate subtle floral-diamond silk jacquard motif
      aCtx.strokeStyle = 'rgba(255,255,255,0.4)';
      bCtx.strokeStyle = '#b2b2b2';
      aCtx.lineWidth = 1.6;
      bCtx.lineWidth = 1.6;
      for (let y = 0; y < size; y += 32) {
        for (let x = 0; x < size; x += 32) {
          const cx0 = x + 16;
          const cy0 = y + 16;
          aCtx.beginPath();
          aCtx.moveTo(cx0, cy0 - 11);
          aCtx.lineTo(cx0 + 11, cy0);
          aCtx.lineTo(cx0, cy0 + 11);
          aCtx.lineTo(cx0 - 11, cy0);
          aCtx.closePath();
          aCtx.stroke();
          bCtx.beginPath();
          bCtx.arc(cx0, cy0, 6, 0, Math.PI * 2);
          bCtx.stroke();
        }
      }
    } else if (kind === 'fleece') {
      for (let i = 0; i < 360; i++) {
        const x = rnd() * size;
        const y = rnd() * size;
        const r = 1.5 + rnd() * 2.5;
        aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.34)' : 'rgba(130,120,145,0.11)';
        aCtx.beginPath();
        aCtx.arc(x, y, r, 0, Math.PI * 2);
        aCtx.fill();
        const bv = Math.floor(105 + rnd() * 65);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.beginPath();
        bCtx.arc(x, y, r, 0, Math.PI * 2);
        bCtx.fill();
      }
    } else if (kind === 'leather') {
      for (let i = 0; i < 280; i++) {
        const x = rnd() * size;
        const y = rnd() * size;
        const r = 1.8 + rnd() * 2.2;
        aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(60,45,55,0.12)';
        aCtx.beginPath();
        aCtx.arc(x, y, r, 0, Math.PI * 2);
        aCtx.fill();
        const bv = Math.floor(96 + rnd() * 58);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.beginPath();
        bCtx.arc(x, y, r, 0, Math.PI * 2);
        bCtx.fill();
      }
    } else {
      // Crisp woven cotton broadcloth
      aCtx.strokeStyle = 'rgba(255,255,255,0.22)';
      bCtx.strokeStyle = '#929292';
      aCtx.lineWidth = 1;
      bCtx.lineWidth = 1;
      for (let i = 0; i < size; i += 4) {
        aCtx.beginPath();
        aCtx.moveTo(i, 0);
        aCtx.lineTo(i, size);
        aCtx.moveTo(0, i);
        aCtx.lineTo(size, i);
        aCtx.stroke();
        bCtx.beginPath();
        bCtx.moveTo(i, 0);
        bCtx.lineTo(i, size);
        bCtx.stroke();
      }
    }
  }

  const map = finalizeTex(aCan, THREE.SRGBColorSpace, true);
  const bumpMap = finalizeTex(bCan, THREE.NoColorSpace, true);
  const rep = kind === 'brocade' ? 2 : 3;
  map.repeat.set(rep, rep);
  bumpMap.repeat.set(rep, rep);
  const pair = { map, bumpMap };
  fabricMapsCache.set(kind, pair);
  return pair;
}

/**
 * Patterned couture fabric maps overlay (polka dots, tartan plaid, stars, hearts, stripes)
 * tinted neutrally so mat.color recolors any fabric pattern instantaneously with zero regeneration.
 */
export function getPatternedFabricMaps(
  kind: FabricKind,
  outPattern?: string
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const pat = outPattern || 'solid';
  if (pat === 'solid') return getFabricMaps(kind);

  const key = `${kind}|${pat}`;
  const existing = patternedFabricMapsCache.get(key);
  if (existing) {
    patternedFabricMapsCache.delete(key);
    patternedFabricMapsCache.set(key, existing);
    return existing;
  }

  const base = getFabricMaps(kind);
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ece8f0';
    ctx.fillRect(0, 0, size, size);
    const img = base.map.image as HTMLCanvasElement | undefined;
    if (img) ctx.drawImage(img, 0, 0, size, size);

    if (pat === 'polka') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let y = 16; y < size; y += 32) {
        for (let x = 16; x < size; x += 32) {
          const sx = (y / 32) % 2 === 0 ? x : (x + 16) % size;
          ctx.beginPath();
          ctx.arc(sx, y, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pat === 'plaid') {
      ctx.fillStyle = 'rgba(40, 28, 52, 0.26)';
      for (let i = 0; i < size; i += 32) {
        ctx.fillRect(i, 0, 10, size);
        ctx.fillRect(0, i, size, 10);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      for (let i = 16; i < size; i += 32) {
        ctx.fillRect(i, 0, 3, size);
        ctx.fillRect(0, i, size, 3);
      }
    } else if (pat === 'stars') {
      ctx.fillStyle = 'rgba(255, 250, 210, 0.92)';
      for (let y = 18; y < size; y += 32) {
        for (let x = 18; x < size; x += 32) {
          const sx = (y / 32) % 2 === 0 ? x : (x + 16) % size;
          drawStarPath(ctx, sx, y, 8.5, 3.6, 5);
          ctx.fill();
        }
      }
    } else if (pat === 'hearts') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      for (let y = 20; y < size; y += 32) {
        for (let x = 16; x < size; x += 32) {
          const hx = (y / 32) % 2 === 0 ? x : (x + 16) % size;
          ctx.beginPath();
          ctx.moveTo(hx, y + 6);
          ctx.bezierCurveTo(hx - 9, y, hx - 7, y - 8, hx, y - 3);
          ctx.bezierCurveTo(hx + 7, y - 8, hx + 9, y, hx, y + 6);
          ctx.fill();
        }
      }
    } else if (pat === 'stripes') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      for (let i = 0; i < size; i += 24) {
        ctx.fillRect(i, 0, 10, size);
      }
    } else if (pat === 'floral') {
      for (let y = 20; y < size; y += 44) {
        for (let x = 20; x < size; x += 44) {
          const fx = (y / 44) % 2 === 0 ? x : (x + 22) % size;
          ctx.fillStyle = 'rgba(255, 245, 250, 0.82)';
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.ellipse(fx + Math.cos(a) * 7, y + Math.sin(a) * 7, 5, 3.5, a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(255, 215, 110, 0.9)';
          ctx.beginPath();
          ctx.arc(fx, y, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pat === 'damask') {
      ctx.strokeStyle = 'rgba(255, 244, 210, 0.62)';
      ctx.lineWidth = 2.2;
      for (let y = 0; y <= size; y += 64) {
        for (let x = 0; x <= size; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x + 32, y + 8);
          ctx.quadraticCurveTo(x + 56, y + 32, x + 32, y + 56);
          ctx.quadraticCurveTo(x + 8, y + 32, x + 32, y + 8);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x + 32, y + 32, 8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else if (pat === 'galaxy') {
      const g = ctx.createRadialGradient(size * 0.45, size * 0.45, 8, size * 0.5, size * 0.5, size * 0.65);
      g.addColorStop(0, 'rgba(195, 160, 255, 0.48)');
      g.addColorStop(0.5, 'rgba(120, 215, 255, 0.30)');
      g.addColorStop(1, 'rgba(30, 18, 56, 0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      const grnd = seededRand(4411);
      for (let s = 0; s < 38; s++) {
        ctx.fillStyle = `rgba(255,252,228,${0.45 + grnd() * 0.5})`;
        ctx.beginPath();
        ctx.arc(grnd() * size, grnd() * size, 0.9 + grnd() * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pat === 'chevron') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = 6;
      for (let y = -16; y <= size + 16; y += 28) {
        ctx.beginPath();
        for (let x = 0; x <= size; x += 32) {
          const py = (x / 32) % 2 === 0 ? y : y + 14;
          if (x === 0) ctx.moveTo(x, py);
          else ctx.lineTo(x, py);
        }
        ctx.stroke();
      }
    } else if (pat === 'lace') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.6;
      for (let y = 0; y < size; y += 24) {
        for (let x = 0; x < size; x += 24) {
          ctx.beginPath();
          ctx.arc(x + 12, y + 12, 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x + 12, y + 12, 3, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else if (pat === 'checkered') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      for (let y = 0; y < size; y += 32) {
        for (let x = 0; x < size; x += 32) {
          if (((x + y) / 32) % 2 === 0) ctx.fillRect(x, y, 32, 32);
        }
      }
    }
  }

  const map = finalizeTex(canvas, THREE.SRGBColorSpace, true);
  map.repeat.set(2, 2);
  if (patternedFabricMapsCache.size >= 40) {
    const firstKey = patternedFabricMapsCache.keys().next().value;
    if (firstKey !== undefined) {
      patternedFabricMapsCache.get(firstKey)?.map.dispose();
      patternedFabricMapsCache.delete(firstKey);
    }
  }
  const pair = { map, bumpMap: base.bumpMap };
  patternedFabricMapsCache.set(key, pair);
  return pair;
}

export function getSoftShadowTexture(): THREE.CanvasTexture {
  if (softShadowTex) return softShadowTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(22, 12, 36, 0.92)');
    grad.addColorStop(0.42, 'rgba(22, 12, 36, 0.62)');
    grad.addColorStop(0.75, 'rgba(22, 12, 36, 0.18)');
    grad.addColorStop(1.0, 'rgba(22, 12, 36, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  softShadowTex = finalizeTex(canvas, THREE.NoColorSpace);
  return softShadowTex;
}

export function getCompanionTexture(kind: CompanionTexKind): THREE.CanvasTexture {
  const existing = companionTexCache.get(kind);
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    if (kind === 'gloom_button') {
      const grad = ctx.createRadialGradient(48, 44, 6, 64, 64, 64);
      grad.addColorStop(0, '#ffe885');
      grad.addColorStop(0.55, '#f2bd29');
      grad.addColorStop(1, '#b87f12');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#99650b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#3b2410';
      for (const [hx, hy] of [
        [48, 48],
        [80, 48],
        [48, 80],
        [80, 80],
      ]) {
        ctx.beginPath();
        ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#fff5d6';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(48, 48);
      ctx.lineTo(80, 80);
      ctx.moveTo(80, 48);
      ctx.lineTo(48, 80);
      ctx.stroke();
    } else if (kind === 'gloria_agate') {
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, '#b5c2d9');
      grad.addColorStop(0.35, '#8ca8c8');
      grad.addColorStop(0.65, '#68b6c7');
      grad.addColorStop(1, '#8b93ad');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      const bands = ['rgba(255,255,255,0.28)', 'rgba(82,209,220,0.28)', 'rgba(56,74,107,0.16)'];
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = bands[i % bands.length];
        ctx.lineWidth = 4 + (i % 2) * 2;
        ctx.beginPath();
        const yBase = 16 + i * 19;
        ctx.moveTo(0, yBase);
        ctx.bezierCurveTo(36, yBase - 10, 92, yBase + 11, size, yBase - 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(210, 252, 255, 0.72)';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 3.4; a += 0.2) {
        const r = 2 + a * 1.9;
        const px = 64 + Math.cos(a) * r;
        const py = 54 + Math.sin(a) * r;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (kind === 'gary_slate') {
      ctx.fillStyle = '#868599';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 160; i++) {
        const sx = ((i * 53) % 124) + 2;
        const sy = ((i * 97) % 124) + 2;
        const r = 1.2 + (i % 3) * 0.9;
        ctx.fillStyle =
          i % 3 === 0 ? 'rgba(225,228,242,0.34)' : i % 3 === 1 ? 'rgba(46,44,64,0.32)' : 'rgba(118,124,142,0.4)';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'moth_wing') {
      ctx.beginPath();
      ctx.moveTo(4, 52);
      ctx.bezierCurveTo(28, 12, 92, 8, 120, 32);
      ctx.bezierCurveTo(126, 54, 114, 78, 94, 92);
      ctx.bezierCurveTo(100, 112, 86, 124, 68, 116);
      ctx.bezierCurveTo(44, 108, 18, 92, 4, 74);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 20, 118, 108);
      grad.addColorStop(0, '#fff7d4');
      grad.addColorStop(0.55, '#ffe793');
      grad.addColorStop(0.88, '#f6c8ff');
      grad.addColorStop(1, '#c89cf5');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#9b74c7';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2.4;
      for (const [tx, ty] of [
        [102, 36],
        [104, 58],
        [86, 86],
      ]) {
        ctx.beginPath();
        ctx.moveTo(10, 62);
        ctx.quadraticCurveTo(54, ty * 0.88, tx, ty);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(72, 54, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a3b82';
      ctx.beginPath();
      ctx.arc(72, 54, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(70, 52, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a3b82';
      ctx.beginPath();
      ctx.arc(74, 49, 7.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'bee_wing') {
      ctx.beginPath();
      ctx.moveTo(4, 62);
      ctx.bezierCurveTo(26, 20, 96, 16, 120, 48);
      ctx.bezierCurveTo(124, 78, 86, 108, 22, 92);
      ctx.closePath();
      const grad = ctx.createRadialGradient(54, 58, 8, 66, 58, 68);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
      grad.addColorStop(0.65, 'rgba(216, 246, 255, 0.82)');
      grad.addColorStop(1, 'rgba(182, 226, 255, 0.72)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 176, 214, 0.9)';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(112, 148, 186, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, 64);
      ctx.quadraticCurveTo(56, 46, 108, 48);
      ctx.moveTo(14, 68);
      ctx.quadraticCurveTo(56, 72, 96, 74);
      ctx.stroke();
    } else if (kind === 'whale_belly') {
      ctx.fillStyle = '#fff8ee';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#d4e9f7';
      ctx.lineWidth = 4.2;
      for (let x = 14; x < size; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, 12);
        ctx.lineTo(x, size - 12);
        ctx.stroke();
      }
    } else if (kind === 'frog_skin') {
      const grad = ctx.createRadialGradient(64, 50, 12, 64, 64, 74);
      grad.addColorStop(0, '#6ed984');
      grad.addColorStop(1, '#43a359');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(34, 108, 54, 0.45)';
      for (const [dx, dy, dr] of [
        [38, 44, 11],
        [86, 48, 10],
        [52, 82, 13],
        [82, 84, 8],
        [64, 28, 7],
      ]) {
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = finalizeTex(canvas, THREE.SRGBColorSpace, false, isCompactMochiDevice() ? 2 : 4);
  companionTexCache.set(kind, tex);
  return tex;
}

export function disposeAllMochiTextures(): void {
  faceTextureCache.forEach((t) => t.dispose());
  faceTextureCache.clear();
  irisTextureCache.forEach((t) => t.dispose());
  irisTextureCache.clear();
  headTextureCache.forEach((t) => t.dispose());
  headTextureCache.clear();
  bodyTextureCache.forEach((t) => t.dispose());
  bodyTextureCache.clear();
  bellyTextureCache.forEach((t) => t.dispose());
  bellyTextureCache.clear();
  companionTexCache.forEach((t) => t.dispose());
  companionTexCache.clear();
  furMapsCache.forEach((p) => {
    p.bumpMap.dispose();
    p.roughnessMap.dispose();
  });
  furMapsCache.clear();
  fabricMapsCache.forEach((p) => {
    p.map.dispose();
    p.bumpMap.dispose();
  });
  fabricMapsCache.clear();
  patternedFabricMapsCache.forEach((p) => {
    p.map.dispose();
  });
  patternedFabricMapsCache.clear();
  hairMapsCache.forEach((p) => {
    p.map.dispose();
    p.cardMap.dispose();
    p.bumpMap.dispose();
    p.roughnessMap.dispose();
  });
  hairMapsCache.clear();
  if (softShadowTex) {
    softShadowTex.dispose();
    softShadowTex = null;
  }
}
