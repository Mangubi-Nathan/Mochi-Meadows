/**
 * Mochi Meadows 2 — Articulated 3D Mermaid & Merman Tail and Underwater Outfit Builder
 * Builds multi-segment undulating scaled tails (6 styles x 5 fluke shapes) and
 * 8 sculpted underwater outfits tailored for Mermaid and Merman forms.
 */

import * as THREE from 'three';
import {
  MerfolkForm,
  getMerfolkOutfitDef,
  getMerfolkTailStyleDef,
} from './constants';

let _cachedScaleTex: THREE.CanvasTexture | null = null;
let _cachedScaleBump: THREE.CanvasTexture | null = null;

function ensureScaleTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (_cachedScaleTex && _cachedScaleBump) {
    return { map: _cachedScaleTex, bump: _cachedScaleBump };
  }
  const size = 256;

  // Diffuse scale sheen texture (neutral grayscale so material.color tints cleanly)
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4dce6';
    ctx.fillRect(0, 0, size, size);
    const cols = 8;
    const rows = 8;
    const sw = size / cols;
    const sh = size / rows;
    for (let r = -1; r <= rows + 1; r++) {
      const offX = (r % 2 === 0 ? 0 : sw * 0.5);
      for (let col = -1; col <= cols + 1; col++) {
        const cx = col * sw + offX;
        const cy = r * sh;
        const grad = ctx.createRadialGradient(cx, cy - sh * 0.15, sw * 0.08, cx, cy, sw * 0.62);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.55, '#dce5ef');
        grad.addColorStop(0.86, '#96a5b8');
        grad.addColorStop(1, '#718096');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, sw * 0.54, 0, Math.PI, false);
        ctx.lineTo(cx - sw * 0.54, cy - sh * 0.45);
        ctx.lineTo(cx + sw * 0.54, cy - sh * 0.45);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, sw * 0.5, 0.12 * Math.PI, 0.88 * Math.PI, false);
        ctx.stroke();
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.0, 2.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  // Bump map for raised scale overlap edges
  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d');
  if (bctx) {
    bctx.fillStyle = '#404040';
    bctx.fillRect(0, 0, size, size);
    const cols = 8;
    const rows = 8;
    const sw = size / cols;
    const sh = size / rows;
    for (let r = -1; r <= rows + 1; r++) {
      const offX = (r % 2 === 0 ? 0 : sw * 0.5);
      for (let col = -1; col <= cols + 1; col++) {
        const cx = col * sw + offX;
        const cy = r * sh;
        const grad = bctx.createRadialGradient(cx, cy - sh * 0.08, 2, cx, cy, sw * 0.58);
        grad.addColorStop(0, '#c8c8c8');
        grad.addColorStop(0.7, '#909090');
        grad.addColorStop(1, '#262626');
        bctx.fillStyle = grad;
        bctx.beginPath();
        bctx.arc(cx, cy, sw * 0.54, 0, Math.PI, false);
        bctx.lineTo(cx - sw * 0.54, cy - sh * 0.45);
        bctx.lineTo(cx + sw * 0.54, cy - sh * 0.45);
        bctx.closePath();
        bctx.fill();
      }
    }
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.0, 2.2);
  bump.needsUpdate = true;

  _cachedScaleTex = map;
  _cachedScaleBump = bump;
  return { map, bump };
}

export interface MerfolkRigParts {
  tailRoot: THREE.Group;
  hipPivot: THREE.Group;
  midPivot: THREE.Group;
  lowerPivot: THREE.Group;
  flukePivot: THREE.Group;
  hipTrimGroup: THREE.Group;
  upperSegGroup: THREE.Group;
  midSegGroup: THREE.Group;
  lowerSegGroup: THREE.Group;
  flukeMeshGroup: THREE.Group;
  outfitGroup: THREE.Group;
  bracerL: THREE.Group;
  bracerR: THREE.Group;
  scaleMat: THREE.MeshPhysicalMaterial;
  finMat: THREE.MeshPhysicalMaterial;
  glowMat: THREE.MeshStandardMaterial;
  outfitMat1: THREE.MeshPhysicalMaterial;
  outfitMat2: THREE.MeshStandardMaterial;
  pearlMat: THREE.MeshPhysicalMaterial;
  ownedGeos: THREE.BufferGeometry[];
  lastBuildKey: string;
}

function trackGeo<T extends THREE.BufferGeometry>(parts: MerfolkRigParts, geo: T): T {
  parts.ownedGeos.push(geo);
  return geo;
}

function disposeDynamicGeos(parts: MerfolkRigParts): void {
  for (const g of parts.ownedGeos) {
    g.dispose();
  }
  parts.ownedGeos = [];
}

function createFlukeLobeShape(shapeId: string): THREE.Shape {
  const s = new THREE.Shape();
  if (shapeId === 'veil') {
    s.moveTo(0, 0);
    s.bezierCurveTo(0.24, -0.06, 0.56, -0.22, 0.52, -0.58);
    s.bezierCurveTo(0.48, -0.88, 0.34, -1.04, 0.2, -1.16);
    s.bezierCurveTo(0.24, -0.84, 0.16, -0.52, 0.0, -0.34);
    s.closePath();
    return s;
  }
  if (shapeId === 'crescent') {
    s.moveTo(0, 0.02);
    s.bezierCurveTo(0.32, 0.06, 0.68, -0.14, 0.72, -0.46);
    s.bezierCurveTo(0.56, -0.34, 0.36, -0.28, 0.18, -0.28);
    s.bezierCurveTo(0.1, -0.28, 0.04, -0.24, 0, -0.18);
    s.closePath();
    return s;
  }
  if (shapeId === 'fan') {
    s.moveTo(0, 0.02);
    s.bezierCurveTo(0.28, 0.04, 0.64, -0.06, 0.74, -0.36);
    s.quadraticCurveTo(0.62, -0.52, 0.54, -0.48);
    s.quadraticCurveTo(0.46, -0.66, 0.34, -0.6);
    s.quadraticCurveTo(0.24, -0.76, 0.08, -0.64);
    s.lineTo(0, -0.42);
    s.closePath();
    return s;
  }
  if (shapeId === 'dragon_fin') {
    s.moveTo(0, 0.04);
    s.lineTo(0.34, 0.08);
    s.lineTo(0.76, -0.26);
    s.lineTo(0.46, -0.34);
    s.lineTo(0.58, -0.68);
    s.lineTo(0.24, -0.52);
    s.lineTo(0.08, -0.82);
    s.lineTo(0, -0.38);
    s.closePath();
    return s;
  }
  // classic
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.26, 0.02, 0.56, -0.12, 0.6, -0.44);
  s.bezierCurveTo(0.62, -0.6, 0.48, -0.74, 0.32, -0.7);
  s.bezierCurveTo(0.18, -0.64, 0.12, -0.48, 0, -0.34);
  s.closePath();
  return s;
}

function createSideFinShape(styleId: string): THREE.Shape {
  const s = new THREE.Shape();
  if (styleId === 'coral') {
    s.moveTo(0, 0);
    s.bezierCurveTo(0.16, 0.08, 0.28, -0.04, 0.24, -0.18);
    s.quadraticCurveTo(0.16, -0.28, 0.18, -0.38);
    s.quadraticCurveTo(0.06, -0.32, 0, -0.26);
    s.closePath();
    return s;
  }
  s.moveTo(0, 0.04);
  s.bezierCurveTo(0.18, 0.06, 0.32, -0.12, 0.26, -0.38);
  s.bezierCurveTo(0.18, -0.46, 0.06, -0.36, 0, -0.24);
  s.closePath();
  return s;
}

export function createMerfolkRigParts(): MerfolkRigParts {
  const { map, bump } = ensureScaleTextures();

  const scaleMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    map,
    bumpMap: bump,
    bumpScale: 0.022,
    roughness: 0.24,
    metalness: 0.28,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
    iridescence: 0.85,
    iridescenceIOR: 1.45,
    emissive: new THREE.Color(0x0c4a6e),
    emissiveIntensity: 0.14,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
    side: THREE.FrontSide,
  });

  const finMat = new THREE.MeshPhysicalMaterial({
    color: 0xc084fc,
    roughness: 0.22,
    metalness: 0.08,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
    iridescence: 0.75,
    iridescenceIOR: 1.38,
    emissive: new THREE.Color(0x67e8f9),
    emissiveIntensity: 0.18,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: new THREE.Color(0xbae6fd),
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.35,
  });

  const outfitMat1 = new THREE.MeshPhysicalMaterial({
    color: 0xf8e1f4,
    roughness: 0.32,
    metalness: 0.14,
    clearcoat: 0.5,
    clearcoatRoughness: 0.24,
  });

  const outfitMat2 = new THREE.MeshStandardMaterial({
    color: 0xe6c36e,
    roughness: 0.26,
    metalness: 0.74,
  });

  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8fa,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    iridescence: 0.85,
    iridescenceIOR: 1.5,
  });

  const tailRoot = new THREE.Group();
  tailRoot.visible = false;

  const hipPivot = new THREE.Group();
  tailRoot.add(hipPivot);

  const hipTrimGroup = new THREE.Group();
  hipPivot.add(hipTrimGroup);

  const upperSegGroup = new THREE.Group();
  hipPivot.add(upperSegGroup);

  const midPivot = new THREE.Group();
  midPivot.position.set(0, -0.34, 0);
  hipPivot.add(midPivot);

  const midSegGroup = new THREE.Group();
  midPivot.add(midSegGroup);

  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0, -0.32, 0);
  midPivot.add(lowerPivot);

  const lowerSegGroup = new THREE.Group();
  lowerPivot.add(lowerSegGroup);

  const flukePivot = new THREE.Group();
  flukePivot.position.set(0, -0.28, 0);
  lowerPivot.add(flukePivot);

  const flukeMeshGroup = new THREE.Group();
  flukePivot.add(flukeMeshGroup);

  const outfitGroup = new THREE.Group();
  outfitGroup.visible = false;

  const bracerL = new THREE.Group();
  bracerL.visible = false;
  const bracerR = new THREE.Group();
  bracerR.visible = false;

  return {
    tailRoot,
    hipPivot,
    midPivot,
    lowerPivot,
    flukePivot,
    hipTrimGroup,
    upperSegGroup,
    midSegGroup,
    lowerSegGroup,
    flukeMeshGroup,
    outfitGroup,
    bracerL,
    bracerR,
    scaleMat,
    finMat,
    glowMat,
    outfitMat1,
    outfitMat2,
    pearlMat,
    ownedGeos: [],
    lastBuildKey: '',
  };
}

interface TorsoFitSpec {
  sx: number;
  sy: number;
  sz: number;
  form: MerfolkForm;
  isHuman: boolean;
  isSlime: boolean;
}

const HUMAN_F_PROFILE: [number, number][] = [
  [-0.245, 0.0],
  [-0.236, 0.16],
  [-0.182, 0.232],
  [-0.108, 0.204],
  [-0.024, 0.172],
  [0.068, 0.22],
  [0.136, 0.234],
  [0.192, 0.206],
  [0.234, 0.152],
  [0.266, 0.098],
  [0.292, 0.08],
];

const HUMAN_M_PROFILE: [number, number][] = [
  [-0.245, 0.0],
  [-0.236, 0.145],
  [-0.188, 0.214],
  [-0.115, 0.204],
  [-0.032, 0.19],
  [0.068, 0.242],
  [0.148, 0.278],
  [0.204, 0.248],
  [0.242, 0.182],
  [0.268, 0.114],
  [0.292, 0.095],
];

const ANIMAL_PROFILE: [number, number][] = [
  [-0.245, 0.0],
  [-0.236, 0.145],
  [-0.195, 0.224],
  [-0.128, 0.228],
  [-0.045, 0.2],
  [0.055, 0.236],
  [0.14, 0.254],
  [0.2, 0.226],
  [0.238, 0.165],
  [0.264, 0.102],
  [0.295, 0.072],
];

function sampleTorsoRadius(yLocal: number, fit: TorsoFitSpec): number {
  if (fit.isSlime) {
    const t = THREE.MathUtils.clamp(yLocal / 0.24, -1, 1);
    return 0.215 * Math.sqrt(Math.max(0.08, 1 - t * t));
  }
  const prof = fit.isHuman
    ? fit.form === 'male'
      ? HUMAN_M_PROFILE
      : HUMAN_F_PROFILE
    : ANIMAL_PROFILE;
  if (yLocal <= prof[0][0]) return prof[0][1];
  const last = prof[prof.length - 1];
  if (yLocal >= last[0]) return last[1];
  for (let i = 0; i < prof.length - 1; i++) {
    const [y0, r0] = prof[i];
    const [y1, r1] = prof[i + 1];
    if (yLocal >= y0 && yLocal <= y1) {
      const u = (yLocal - y0) / Math.max(1e-5, y1 - y0);
      return r0 + (r1 - r0) * u;
    }
  }
  return 0.21;
}

/**
 * Builds a solid, closed fluted clam/scallop shell facing +Z so it looks lush
 * from front, side, top, and rear angles without any hollow hemisphere edge.
 */
function createFlutedScallopShellGeo(width: number, height: number, thickness: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 20, 16);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Classic wide rounded-fan scallop silhouette tapering down toward the bottom hinge
    const fanTaper = THREE.MathUtils.lerp(0.62, 1.08, THREE.MathUtils.clamp((y + 1) * 0.5, 0, 1));
    const angle = Math.atan2(x, Math.max(0.18, y + 1.08));
    const flute = z > 0 ? Math.cos(angle * 8.5) * 0.14 * (0.25 + 0.75 * z) : 0;
    const scallopEdge = y > -0.35 ? Math.max(0, Math.cos(angle * 8.5)) * 0.05 * Math.max(0, y) : 0;

    // Slightly flatter inner back (-Z) so it nests snugly against the chest
    const zShaped = z > 0 ? (z + flute) * thickness : z * thickness * 0.42;
    pos.setXYZ(i, x * width * fanTaper, (y + scallopEdge) * height, zShaped);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Builds a smooth elliptical torus wrapping tightly around a torso cross-section.
 */
function createEllipticalBandGeo(rx: number, rz: number, tube: number, segs = 32): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * rx, 0, Math.sin(a) * rz));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(curve, segs, tube, 8, true);
}

/**
 * Builds a contoured LatheGeometry bodice that hugs the exact torso profile
 * between yMin and yMax (in torso-local space) with an outward fabric offset.
 */
function createContouredBodiceGeo(
  yMin: number,
  yMax: number,
  offset: number,
  fit: TorsoFitSpec,
  steps = 12
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const yL = THREE.MathUtils.lerp(yMin, yMax, t);
    const r = sampleTorsoRadius(yL, fit) + offset;
    pts.push(new THREE.Vector2(r, yL));
  }
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.scale(fit.sx, fit.sy, fit.sz);
  geo.computeVertexNormals();
  return geo;
}

function rebuildMerfolkGeometry(
  parts: MerfolkRigParts,
  styleId: string,
  shapeId: string,
  outfitId: string,
  form: MerfolkForm,
  hipScale: number,
  fit: TorsoFitSpec
): void {
  disposeDynamicGeos(parts);
  parts.hipTrimGroup.clear();
  parts.upperSegGroup.clear();
  parts.midSegGroup.clear();
  parts.lowerSegGroup.clear();
  parts.flukeMeshGroup.clear();
  parts.outfitGroup.clear();
  parts.bracerL.clear();
  parts.bracerR.clear();

  const hw = THREE.MathUtils.clamp(hipScale, 0.85, 1.35);

  // Exact torso hip cross-section so tail, waist belt & hip fins fit seamlessly onto EVERY species/body type
  const hipYLocal = fit.isSlime ? -0.14 : fit.isHuman ? (form === 'male' ? -0.184 : -0.182) : -0.19;
  const hipR = sampleTorsoRadius(hipYLocal, fit);
  const hipRX = Math.max(0.15, hipR * fit.sx);
  const hipRZ = Math.max(0.135, hipR * fit.sz);
  // Subtle rounded flare ratio matching real hips -> tapered tail
  const txRatio = hipRX / 0.22;
  const tzRatio = hipRZ / 0.22;

  // ---- 1. Sculpted Seamless 3-Segment Tapered Tail (sized directly to hipRX / hipRZ) ----
  // Points MUST run bottom-to-top (increasing Y) so Three.js LatheGeometry winds normals outward!
  const upperGeo = trackGeo(
    parts,
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.36),
        new THREE.Vector2(0.172, -0.34),
        new THREE.Vector2(0.212, -0.16),
        new THREE.Vector2(0.228, -0.02),
        new THREE.Vector2(0.218, 0.045),
        new THREE.Vector2(0.0, 0.065),
      ],
      28
    )
  );
  upperGeo.scale(txRatio, 1.0, tzRatio);
  upperGeo.computeVertexNormals();
  const upperMesh = new THREE.Mesh(upperGeo, parts.scaleMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  parts.upperSegGroup.add(upperMesh);

  const midGeo = trackGeo(
    parts,
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.34),
        new THREE.Vector2(0.114, -0.32),
        new THREE.Vector2(0.152, -0.14),
        new THREE.Vector2(0.176, 0.02),
        new THREE.Vector2(0.0, 0.05),
      ],
      24
    )
  );
  midGeo.scale(txRatio, 1.0, tzRatio);
  midGeo.computeVertexNormals();
  const midMesh = new THREE.Mesh(midGeo, parts.scaleMat);
  midMesh.castShadow = true;
  midMesh.receiveShadow = true;
  parts.midSegGroup.add(midMesh);

  const lowerGeo = trackGeo(
    parts,
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.3),
        new THREE.Vector2(0.066, -0.28),
        new THREE.Vector2(0.094, -0.12),
        new THREE.Vector2(0.118, 0.02),
        new THREE.Vector2(0.0, 0.05),
      ],
      22
    )
  );
  lowerGeo.scale(txRatio, 1.0, tzRatio);
  lowerGeo.computeVertexNormals();
  const lowerMesh = new THREE.Mesh(lowerGeo, parts.scaleMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  parts.lowerSegGroup.add(lowerMesh);

  // ---- 2. Contoured Waist Collar, Pearls & Hip Fins (hugging exact hip ellipse) ----
  const beltRX = hipRX + 0.008;
  const beltRZ = hipRZ + 0.008;
  const beltGeo = trackGeo(parts, createEllipticalBandGeo(beltRX, beltRZ, 0.019, 32));
  const belt = new THREE.Mesh(beltGeo, styleId === 'golden' ? parts.outfitMat2 : parts.glowMat);
  belt.position.y = 0.016;
  parts.hipTrimGroup.add(belt);

  // Pearl/gem waist ring & front medallion nestled tightly on the belt
  const beadGeo = trackGeo(parts, new THREE.SphereGeometry(0.019, 10, 8));
  const beadMat = styleId === 'pearl' || styleId === 'coral' ? parts.pearlMat : parts.outfitMat2;
  const beadCount = 12;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    const bead = new THREE.Mesh(beadGeo, beadMat);
    bead.position.set(
      Math.cos(a) * (beltRX + 0.006),
      0.012 - Math.abs(Math.sin(a)) * 0.016,
      Math.sin(a) * (beltRZ + 0.006)
    );
    parts.hipTrimGroup.add(bead);
  }
  const centerGemGeo = trackGeo(parts, new THREE.OctahedronGeometry(0.036, 0));
  const centerGem = new THREE.Mesh(centerGemGeo, parts.glowMat);
  centerGem.position.set(0, 0.004, beltRZ + 0.014);
  centerGem.scale.set(0.95, 1.15, 0.5);
  parts.hipTrimGroup.add(centerGem);

  // Delicate flared hip fins seated directly into left & right hip edges
  const hipFinGeo = trackGeo(
    parts,
    new THREE.ExtrudeGeometry(createSideFinShape(styleId), {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  for (const k of [-1, 1]) {
    const hfin = new THREE.Mesh(hipFinGeo, parts.finMat);
    hfin.position.set(k * (beltRX - 0.004), 0.012, 0.0);
    hfin.scale.set(k * 0.92, 0.92, 1);
    hfin.rotation.set(0.08, -k * 0.24, -k * 0.14);
    parts.hipTrimGroup.add(hfin);
  }

  // Dorsal spine & glowing accent ridges along the exact back surface of mid segment
  if (styleId === 'shark' || styleId === 'coral' || styleId === 'abyssal' || styleId === 'golden') {
    const ridgeGeo = trackGeo(parts, new THREE.ConeGeometry(0.028, 0.12, 6));
    const midRadii = [0.162, 0.144, 0.124];
    for (let i = 0; i < 3; i++) {
      const rMesh = new THREE.Mesh(ridgeGeo, styleId === 'abyssal' ? parts.glowMat : parts.finMat);
      const backZ = midRadii[i] * tzRatio;
      rMesh.position.set(0, -0.06 - i * 0.095, -backZ + 0.008);
      rMesh.rotation.x = -Math.PI * 0.62;
      rMesh.scale.set(0.52, 0.88 - i * 0.14, 0.95);
      parts.midSegGroup.add(rMesh);
    }
  }
  if (styleId === 'abyssal' || styleId === 'pearl') {
    const spotGeo = trackGeo(parts, new THREE.SphereGeometry(0.013, 8, 6));
    for (let i = 0; i < 4; i++) {
      const rLocal = THREE.MathUtils.lerp(0.164, 0.118, i / 3);
      for (const k of [-1, 1]) {
        const spot = new THREE.Mesh(spotGeo, parts.glowMat);
        spot.position.set(
          k * rLocal * txRatio * 0.72,
          -0.05 - i * 0.075,
          rLocal * tzRatio * 0.72
        );
        parts.midSegGroup.add(spot);
      }
    }
  }

  // ---- 3. Twin Sculpted Bilateral Fluke Fins (collar sized to lower tail tip!) ----
  const flukeCollarRX = 0.068 * txRatio + 0.006;
  const flukeCollarRZ = 0.068 * tzRatio + 0.006;
  const flukeCollarGeo = trackGeo(parts, createEllipticalBandGeo(flukeCollarRX, flukeCollarRZ, 0.016, 22));
  const flukeCollar = new THREE.Mesh(flukeCollarGeo, parts.glowMat);
  flukeCollar.position.y = 0.008;
  parts.flukeMeshGroup.add(flukeCollar);

  const lobeShape = createFlukeLobeShape(shapeId);
  const lobeGeo = trackGeo(
    parts,
    new THREE.ExtrudeGeometry(lobeShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.007,
      bevelSegments: 2,
    })
  );
  lobeGeo.translate(0, 0, -0.011);

  const flukeScale = THREE.MathUtils.clamp(0.86 + hw * 0.14, 0.88, 1.12);
  const ribGeo = trackGeo(parts, new THREE.CylinderGeometry(0.008, 0.015, 0.44, 6));
  for (const k of [-1, 1]) {
    const lobeGrp = new THREE.Group();
    const lobe = new THREE.Mesh(lobeGeo, parts.finMat);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    lobeGrp.add(lobe);

    // Sculpted glowing fin rays fanning inside each fluke lobe
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(ribGeo, parts.glowMat);
      const ang = -0.35 - r * 0.36;
      rib.position.set(Math.sin(-ang) * 0.19 + 0.04, -Math.cos(ang) * 0.18, 0.015);
      rib.rotation.z = -ang;
      rib.scale.set(0.85, 0.8 + r * 0.1, 0.7);
      lobeGrp.add(rib);
    }
    lobeGrp.scale.set(k * flukeScale * (shapeId === 'fan' ? 1.12 : 1.0), flukeScale, 1.0);
    lobeGrp.rotation.y = k * 0.08;
    parts.flukeMeshGroup.add(lobeGrp);
  }

  // Trailing ribbon streamers for 'veil' shape
  if (shapeId === 'veil') {
    const veilGeo = trackGeo(parts, new THREE.PlaneGeometry(0.14, 0.56));
    for (const k of [-1, 1]) {
      const rib = new THREE.Mesh(veilGeo, parts.finMat);
      rib.position.set(k * 0.28 * flukeScale, -0.58 * flukeScale, -0.03);
      rib.rotation.set(0.22, 0, k * 0.24);
      parts.flukeMeshGroup.add(rib);
    }
  }

  // ---- 4. Sculpted Underwater Outfits (torso-local space matching rig.torsoMesh exactly!) ----
  const isFemale = form === 'female';
  const chestYLocal = fit.isSlime ? 0.055 : fit.isHuman ? (isFemale ? 0.118 : 0.126) : 0.11;
  const chestR = sampleTorsoRadius(chestYLocal, fit);
  const chestRX = chestR * fit.sx;
  const chestRZ = chestR * fit.sz;
  const chestY = chestYLocal * fit.sy;

  const neckYLocal = fit.isSlime ? 0.18 : 0.236;
  const neckR = sampleTorsoRadius(neckYLocal, fit);
  const neckRX = neckR * fit.sx;
  const neckRZ = neckR * fit.sz;
  const neckY = neckYLocal * fit.sy;

  if (outfitId === 'pearl_shell') {
    // Closed fluted scallop shell cups anchored right on the sculpted chest/bust
    const cupW = Math.max(0.062, chestRX * 0.43);
    const cupH = Math.max(0.066, 0.071 * fit.sy);
    const cupThick = Math.max(0.032, chestRZ * 0.23);
    const shellGeo = trackGeo(parts, createFlutedScallopShellGeo(cupW, cupH, cupThick));

    const cupOffsetX = chestRX * 0.41;
    const frac = THREE.MathUtils.clamp(cupOffsetX / Math.max(0.05, chestRX), 0, 0.85);
    const cupSurfaceZ = chestRZ * Math.sqrt(1 - frac * frac);
    const tangentYaw = Math.atan2(cupOffsetX / (chestRX * chestRX), cupSurfaceZ / (chestRZ * chestRZ));

    for (const k of [-1, 1]) {
      const cup = new THREE.Mesh(shellGeo, parts.outfitMat1);
      // Tuck center slightly inside surface so rounded edges hug seamlessly into the chest
      cup.position.set(k * cupOffsetX, chestY, cupSurfaceZ - cupThick * 0.16);
      cup.rotation.set(-0.1, k * tangentYaw * 0.88, -k * 0.08);
      cup.castShadow = true;
      parts.outfitGroup.add(cup);

      // Subtle gilded scallop rim arc framing the lower edge of each shell
      const rimPts = [
        new THREE.Vector3(-cupW * 0.72, cupH * 0.18, cupThick * 0.35),
        new THREE.Vector3(-cupW * 0.36, -cupH * 0.72, cupThick * 0.38),
        new THREE.Vector3(0, -cupH * 0.86, cupThick * 0.36),
        new THREE.Vector3(cupW * 0.36, -cupH * 0.72, cupThick * 0.38),
        new THREE.Vector3(cupW * 0.72, cupH * 0.18, cupThick * 0.35),
      ];
      const rimCurve = new THREE.CatmullRomCurve3(rimPts);
      const rimGeo = trackGeo(parts, new THREE.TubeGeometry(rimCurve, 14, 0.0085, 6, false));
      const rimMesh = new THREE.Mesh(rimGeo, parts.outfitMat2);
      rimMesh.position.copy(cup.position);
      rimMesh.rotation.copy(cup.rotation);
      parts.outfitGroup.add(rimMesh);

      // Graceful pearl halter strap rising from the peak of each shell over the collarbone & around neck
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(k * cupOffsetX * 0.94, chestY + cupH * 0.78, cupSurfaceZ + cupThick * 0.08),
        new THREE.Vector3(k * neckRX * 0.78, neckY - 0.015 * fit.sy, neckRZ * 0.78),
        new THREE.Vector3(k * neckRX * 0.74, neckY + 0.024 * fit.sy, -neckRZ * 0.12),
        new THREE.Vector3(0, neckY + 0.026 * fit.sy, -neckRZ * 0.98),
      ]);
      const halterGeo = trackGeo(parts, new THREE.TubeGeometry(strapCurve, 16, 0.0105, 8, false));
      parts.outfitGroup.add(new THREE.Mesh(halterGeo, parts.pearlMat));

      // Delicate draped pearl shoulder swag connecting upper shell edge over shoulder to back band
      const swagCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(k * (cupOffsetX + cupW * 0.56), chestY + cupH * 0.3, cupSurfaceZ * 0.85),
        new THREE.Vector3(k * (chestRX * 1.06), chestY + cupH * 0.06, chestRZ * 0.18),
        new THREE.Vector3(k * (chestRX * 0.94), chestY - cupH * 0.18, -chestRZ * 0.58),
        new THREE.Vector3(k * (chestRX * 0.42), chestY - cupH * 0.24, -chestRZ * 0.94),
      ]);
      const swagGeo = trackGeo(parts, new THREE.TubeGeometry(swagCurve, 14, 0.0055, 6, false));
      parts.outfitGroup.add(new THREE.Mesh(swagGeo, parts.outfitMat2));
      const swagPearlGeo = trackGeo(parts, new THREE.SphereGeometry(0.0105, 8, 6));
      for (const t of [0.22, 0.46, 0.7]) {
        const pt = swagCurve.getPoint(t);
        const sp = new THREE.Mesh(swagPearlGeo, parts.pearlMat);
        sp.position.copy(pt);
        parts.outfitGroup.add(sp);
      }
    }

    // Center starfish clasp nestled flush between the two shells
    const starGrp = new THREE.Group();
    starGrp.position.set(0, chestY - cupH * 0.08, chestRZ + cupThick * 0.18);
    const armGeo = trackGeo(parts, new THREE.ConeGeometry(0.012, 0.036, 4));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const arm = new THREE.Mesh(armGeo, parts.outfitMat2);
      arm.rotation.z = -a;
      arm.position.set(Math.sin(a) * 0.015, Math.cos(a) * 0.015, 0);
      arm.scale.set(0.85, 1.0, 0.45);
      starGrp.add(arm);
    }
    const centerPearl = new THREE.Mesh(trackGeo(parts, new THREE.SphereGeometry(0.014, 10, 8)), parts.pearlMat);
    centerPearl.position.z = 0.006;
    starGrp.add(centerPearl);
    // Hanging luminous teardrop pearl suspended cleanly beneath the starfish clasp
    const dropPin = new THREE.Mesh(trackGeo(parts, new THREE.CylinderGeometry(0.0028, 0.0028, 0.028, 6)), parts.outfitMat2);
    dropPin.position.set(0, -0.028, 0.004);
    starGrp.add(dropPin);
    const dropPearl = new THREE.Mesh(trackGeo(parts, new THREE.SphereGeometry(0.013, 10, 8)), parts.pearlMat);
    dropPearl.position.set(0, -0.044, 0.005);
    dropPearl.scale.set(0.85, 1.28, 0.85);
    starGrp.add(dropPearl);
    parts.outfitGroup.add(starGrp);

    // Contoured pearl back/underbust band hugging the exact ribcage ellipse
    const bandYLocal = chestYLocal - 0.022;
    const bandR = sampleTorsoRadius(bandYLocal, fit);
    const bandRX = bandR * fit.sx + 0.008;
    const bandRZ = bandR * fit.sz + 0.008;
    const backBandGeo = trackGeo(parts, createEllipticalBandGeo(bandRX, bandRZ, 0.012, 32));
    const backBand = new THREE.Mesh(backBandGeo, parts.pearlMat);
    backBand.position.y = bandYLocal * fit.sy;
    parts.outfitGroup.add(backBand);

    // Tiny luminous pearl beads spaced gently along the band sides & back
    const sBeadGeo = trackGeo(parts, new THREE.SphereGeometry(0.013, 8, 6));
    for (let i = 1; i <= 7; i++) {
      const a = Math.PI * 0.35 + (i / 8) * Math.PI * 1.3;
      const bMesh = new THREE.Mesh(sBeadGeo, parts.pearlMat);
      bMesh.position.set(Math.cos(a) * (bandRX + 0.005), bandYLocal * fit.sy, Math.sin(a) * (bandRZ + 0.005));
      parts.outfitGroup.add(bMesh);
    }
  } else if (outfitId === 'triton_harness') {
    // Form-fitting crossed ocean-guardian shoulder-to-hip straps hugging the exact torso contour
    const makeCrossStrap = (side: -1 | 1, mat: THREE.Material, rad: number) => {
      const pts: THREE.Vector3[] = [];
      const steps = 20;
      for (let i = 0; i <= steps; i++) {
        const phi = (i / steps) * Math.PI * 2;
        const yLoop = 0.075 + Math.sin(phi) * 0.145;
        const rLoop = sampleTorsoRadius(yLoop, fit) + 0.015;
        const xLoop = Math.cos(phi) * side * rLoop * fit.sx * 0.88;
        const zLoop = Math.sin(phi + Math.PI * 0.5) * rLoop * fit.sz;
        pts.push(new THREE.Vector3(xLoop, yLoop * fit.sy, zLoop));
      }
      const geo = trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 36, rad, 8, true));
      parts.outfitGroup.add(new THREE.Mesh(geo, mat));
    };
    makeCrossStrap(1, parts.outfitMat1, 0.018);
    makeCrossStrap(-1, parts.outfitMat2, 0.015);

    // Wide sculpted waist belt + armored gold buckle frame
    const waistY = -0.032;
    const wR = sampleTorsoRadius(waistY, fit);
    const wRX = wR * fit.sx + 0.013;
    const wRZ = wR * fit.sz + 0.013;
    const waistGeo = trackGeo(parts, createEllipticalBandGeo(wRX, wRZ, 0.02, 28));
    const waistBand = new THREE.Mesh(waistGeo, parts.outfitMat2);
    waistBand.position.y = waistY * fit.sy;
    parts.outfitGroup.add(waistBand);
    const wBuckle = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.068, 0.052, 0.022)), parts.outfitMat2);
    wBuckle.position.set(0, waistY * fit.sy, wRZ + 0.014);
    parts.outfitGroup.add(wBuckle);
    const wGem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.02, 0)), parts.glowMat);
    wGem.position.set(0, waistY * fit.sy, wRZ + 0.028);
    parts.outfitGroup.add(wGem);

    // Sculpted golden 3-pronged Trident sternum emblem & glowing pearl core flush on chest
    const tridentGrp = new THREE.Group();
    tridentGrp.position.set(0, chestY - 0.008 * fit.sy, chestRZ + 0.019);
    const shaft = new THREE.Mesh(trackGeo(parts, new THREE.CylinderGeometry(0.007, 0.009, 0.11, 6)), parts.outfitMat2);
    tridentGrp.add(shaft);
    const crossbar = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.088, 0.014, 0.014)), parts.outfitMat2);
    crossbar.position.y = 0.024;
    tridentGrp.add(crossbar);
    const prongGeo = trackGeo(parts, new THREE.ConeGeometry(0.011, 0.052, 5));
    for (const px of [-0.036, 0, 0.036]) {
      const p = new THREE.Mesh(prongGeo, parts.outfitMat2);
      p.position.set(px, px === 0 ? 0.06 : 0.05, 0);
      tridentGrp.add(p);
    }
    const coreGem = new THREE.Mesh(trackGeo(parts, new THREE.SphereGeometry(0.019, 10, 8)), parts.glowMat);
    coreGem.position.set(0, 0.018, 0.014);
    tridentGrp.add(coreGem);
    parts.outfitGroup.add(tridentGrp);

    // Layered 2-tier sea-guardian finned pauldron anchored to deltoid with dorsal fin crest
    const shR = sampleTorsoRadius(0.165, fit);
    for (let i = 0; i < 2; i++) {
      const pR = 0.088 - i * 0.008;
      const pauldronGeo = trackGeo(parts, new THREE.SphereGeometry(pR, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56));
      const pld = new THREE.Mesh(pauldronGeo, i === 0 ? parts.outfitMat2 : parts.outfitMat1);
      pld.position.set(-(shR * fit.sx + 0.016 + i * 0.014), (0.18 - i * 0.034) * fit.sy, 0);
      pld.rotation.set(0, 0, 0.65 + i * 0.22);
      pld.scale.set(1.08, 0.85, 1.05);
      pld.castShadow = true;
      parts.outfitGroup.add(pld);
      const pRim = new THREE.Mesh(trackGeo(parts, new THREE.TorusGeometry(pR * 0.96, 0.006, 6, 18)), parts.glowMat);
      pRim.rotation.x = Math.PI / 2;
      pRim.position.copy(pld.position);
      pRim.position.y -= 0.01;
      pRim.rotation.z = pld.rotation.z;
      parts.outfitGroup.add(pRim);
    }
    const finCrest = new THREE.Mesh(
      trackGeo(parts, new THREE.ExtrudeGeometry(createSideFinShape('shark'), { depth: 0.01, bevelEnabled: false })),
      parts.finMat
    );
    finCrest.position.set(-(shR * fit.sx + 0.042), 0.245 * fit.sy, -0.01);
    finCrest.scale.set(-0.55, 0.58, 1);
    finCrest.rotation.set(0.1, 0.2, 0.48);
    parts.outfitGroup.add(finCrest);
  } else if (outfitId === 'coral_wrap' || outfitId === 'kelp_tunic' || outfitId === 'bubble_silk') {
    // Form-fitting contoured bodice matching exact waist-to-bust curvature
    const yBot = isFemale ? -0.02 : -0.045;
    const yTop = chestYLocal + 0.048;
    const bodiceGeo = trackGeo(parts, createContouredBodiceGeo(yBot, yTop, 0.01, fit, 12));
    parts.outfitGroup.add(new THREE.Mesh(bodiceGeo, parts.outfitMat1));

    const rTop = sampleTorsoRadius(yTop, fit);
    const trimTop = new THREE.Mesh(
      trackGeo(parts, createEllipticalBandGeo(rTop * fit.sx + 0.012, rTop * fit.sz + 0.012, 0.012, 28)),
      parts.outfitMat2
    );
    trimTop.position.y = yTop * fit.sy;
    parts.outfitGroup.add(trimTop);

    const rBot = sampleTorsoRadius(yBot, fit);
    const trimBot = new THREE.Mesh(
      trackGeo(parts, createEllipticalBandGeo(rBot * fit.sx + 0.012, rBot * fit.sz + 0.012, 0.011, 28)),
      outfitId === 'bubble_silk' ? parts.pearlMat : parts.outfitMat2
    );
    trimBot.position.y = yBot * fit.sy;
    parts.outfitGroup.add(trimBot);

    // Delicate shoulder straps + coral/pearl accents curving smoothly over the collarbones
    const strapMat = outfitId === 'coral_wrap' ? parts.outfitMat2 : parts.pearlMat;
    const orbGeo = trackGeo(parts, new THREE.SphereGeometry(0.022, 10, 8));
    for (const k of [-1, 1]) {
      const sc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(k * rTop * fit.sx * 0.62, yTop * fit.sy, rTop * fit.sz * 0.8),
        new THREE.Vector3(k * neckRX * 0.88, (neckYLocal - 0.01) * fit.sy, neckRZ * 0.68),
        new THREE.Vector3(k * neckRX * 0.86, neckY + 0.008 * fit.sy, -neckRZ * 0.25),
        new THREE.Vector3(k * rTop * fit.sx * 0.56, yTop * fit.sy, -rTop * fit.sz * 0.8),
      ]);
      parts.outfitGroup.add(
        new THREE.Mesh(trackGeo(parts, new THREE.TubeGeometry(sc, 14, 0.0095, 6, false)), strapMat)
      );
      const sh = new THREE.Mesh(orbGeo, strapMat);
      sh.position.set(k * neckRX * 0.9, (neckYLocal - 0.012) * fit.sy, neckRZ * 0.64);
      parts.outfitGroup.add(sh);
    }

    const clasp = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.032, 0)), parts.glowMat);
    clasp.position.set(0, chestY + 0.015 * fit.sy, chestRZ + 0.018);
    clasp.scale.set(0.95, 1.1, 0.5);
    parts.outfitGroup.add(clasp);

    // Female mermaid couture: scalloped sweetheart neckline piping, pearl rosette & sheer shoulder swags
    if (isFemale) {
      const swMat = outfitId === 'bubble_silk' ? parts.pearlMat : parts.outfitMat2;
      const swPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const u = (i / 12) * 2 - 1;
        const ang = u * 0.78;
        const dip = Math.abs(u) < 0.01 ? 0.03 : 0.028 * (1 - Math.sin(Math.abs(u) * Math.PI));
        const yL = yTop - dip * Math.max(0, 1 - Math.abs(u) * 0.85);
        const rL = sampleTorsoRadius(yL, fit) + 0.016;
        swPts.push(new THREE.Vector3(Math.sin(ang) * rL * fit.sx, yL * fit.sy, Math.cos(ang) * rL * fit.sz));
      }
      parts.outfitGroup.add(
        new THREE.Mesh(trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(swPts), 18, 0.0072, 6, false)), swMat)
      );
      const rosGeo = trackGeo(parts, new THREE.SphereGeometry(0.0105, 8, 6));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rp = new THREE.Mesh(rosGeo, outfitId === 'coral_wrap' ? parts.pearlMat : parts.outfitMat2);
        rp.position.set(Math.sin(a) * 0.028, chestY + 0.015 * fit.sy + Math.cos(a) * 0.028, chestRZ + 0.015);
        parts.outfitGroup.add(rp);
      }
      const sheerDropGeo = trackGeo(parts, new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.036, -0.022 * fit.sy, -0.025),
          new THREE.Vector3(0.056, -0.058 * fit.sy, -0.068),
        ]),
        10,
        0.0055,
        6,
        false
      ));
      for (const k of [-1, 1]) {
        const sw = new THREE.Mesh(sheerDropGeo, parts.finMat);
        sw.position.set(k * rTop * fit.sx * 0.86, yTop * fit.sy - 0.006 * fit.sy, rTop * fit.sz * 0.42);
        sw.scale.x = k;
        parts.outfitGroup.add(sw);
      }
    }
  } else if (outfitId === 'golden_regalia' || outfitId === 'abyssal_armor') {
    // Ornate contoured cuirass plate hugging waist through upper chest
    const yBot = isFemale ? -0.065 : -0.085;
    const yTop = isFemale ? 0.205 : 0.228;
    const plateGeo = trackGeo(parts, createContouredBodiceGeo(yBot, yTop, 0.014, fit, 14));
    parts.outfitGroup.add(new THREE.Mesh(plateGeo, parts.outfitMat1));

    // Structured sculpted collar + rim
    const collar = new THREE.Mesh(
      trackGeo(parts, createEllipticalBandGeo(neckRX + 0.015, neckRZ + 0.015, isFemale ? 0.015 : 0.02, 28)),
      parts.outfitMat2
    );
    collar.position.y = (neckYLocal - 0.006) * fit.sy;
    parts.outfitGroup.add(collar);

    const hemR = sampleTorsoRadius(yBot, fit);
    const hem = new THREE.Mesh(
      trackGeo(parts, createEllipticalBandGeo(hemR * fit.sx + 0.017, hemR * fit.sz + 0.017, isFemale ? 0.013 : 0.018, 28)),
      parts.outfitMat2
    );
    hem.position.y = yBot * fit.sy;
    parts.outfitGroup.add(hem);

    // Masculine center sternum keel + bioluminescent/gilded rib chevrons on male cuirass
    if (!isFemale) {
      const kPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 7; i++) {
        const yL = THREE.MathUtils.lerp(yBot, yTop - 0.01, i / 7);
        const rr = sampleTorsoRadius(yL, fit) + 0.025;
        kPts.push(new THREE.Vector3(0, yL * fit.sy, rr * fit.sz));
      }
      parts.outfitGroup.add(
        new THREE.Mesh(
          trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kPts), 14, 0.009, 6, false)),
          outfitId === 'abyssal_armor' ? parts.glowMat : parts.outfitMat2
        )
      );
      for (const yL of [0.06, 0.0, -0.048]) {
        const rr = sampleTorsoRadius(yL, fit) + 0.021;
        const rPts: THREE.Vector3[] = [];
        for (let i = 0; i <= 8; i++) {
          const a = THREE.MathUtils.lerp(-0.68, 0.68, i / 8);
          const dip = (1 - Math.abs(a) / 0.68) * 0.022;
          rPts.push(new THREE.Vector3(Math.sin(a) * rr * fit.sx, (yL - dip) * fit.sy, Math.cos(a) * rr * fit.sz));
        }
        parts.outfitGroup.add(
          new THREE.Mesh(
            trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 12, 0.0068, 6, false)),
            outfitId === 'abyssal_armor' ? parts.glowMat : parts.outfitMat2
          )
        );
      }
    }

    if (isFemale) {
      // Sculpted sweetheart V-trim collar piping & pointed waist chevron accentuating the female cuirass
      const vMat = outfitId === 'abyssal_armor' ? parts.glowMat : parts.outfitMat2;
      for (const k of [-1, 1]) {
        const vPts: THREE.Vector3[] = [];
        for (let i = 0; i <= 6; i++) {
          const t = i / 6;
          const yL = THREE.MathUtils.lerp(yTop - 0.012, chestYLocal + 0.008, t);
          const rr = sampleTorsoRadius(yL, fit) + 0.02;
          const ang = k * THREE.MathUtils.lerp(0.68, 0.06, t);
          vPts.push(new THREE.Vector3(Math.sin(ang) * rr * fit.sx, yL * fit.sy, Math.cos(ang) * rr * fit.sz));
        }
        parts.outfitGroup.add(
          new THREE.Mesh(trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vPts), 12, 0.0072, 6, false)), vMat)
        );
      }
      const wPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const u = (i / 10) * 2 - 1;
        const yL = yBot + (1 - Math.abs(u)) * 0.036;
        const rr = sampleTorsoRadius(yL, fit) + 0.021;
        const ang = u * 0.72;
        wPts.push(new THREE.Vector3(Math.sin(ang) * rr * fit.sx, yL * fit.sy, Math.cos(ang) * rr * fit.sz));
      }
      parts.outfitGroup.add(
        new THREE.Mesh(trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wPts), 14, 0.0072, 6, false)), vMat)
      );
      const dropJewel = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.022, 0)), parts.pearlMat);
      dropJewel.position.set(0, (yBot + 0.028) * fit.sy, hemR * fit.sz + 0.026);
      dropJewel.scale.set(0.85, 1.35, 0.45);
      parts.outfitGroup.add(dropJewel);
    }

    const core = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(isFemale ? 0.04 : 0.048, 0)), parts.glowMat);
    core.position.set(0, chestY + 0.01 * fit.sy, chestRZ + 0.024);
    core.scale.set(0.92, 1.3, 0.45);
    parts.outfitGroup.add(core);

    // Layered sculpted dome shoulder pauldrons with glowing trim rims
    const shR = sampleTorsoRadius(0.18, fit);
    for (const k of [-1, 1]) {
      const capCount = isFemale ? 1 : 2;
      for (let i = 0; i < capCount; i++) {
        const pR = 0.086 - i * 0.008;
        const dome = new THREE.Mesh(
          trackGeo(parts, new THREE.SphereGeometry(pR, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
          i === 0 ? parts.outfitMat2 : parts.outfitMat1
        );
        dome.position.set(k * (shR * fit.sx + 0.028 + i * 0.014), (0.194 - i * 0.032) * fit.sy, 0);
        dome.rotation.z = -k * (0.58 + i * 0.22);
        dome.scale.set(1.06, 0.85, 1.08);
        dome.castShadow = true;
        parts.outfitGroup.add(dome);
        const rim = new THREE.Mesh(
          trackGeo(parts, new THREE.TorusGeometry(pR * 0.96, 0.006, 6, 18)),
          outfitId === 'abyssal_armor' ? parts.glowMat : parts.outfitMat2
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.copy(dome.position);
        rim.position.y -= 0.01;
        rim.rotation.z = dome.rotation.z;
        parts.outfitGroup.add(rim);
      }
    }
  } else {
    // 'minimal': clean pearl collar necklace + glowing sea-drop pendant resting flush on upper chest
    const cordGeo = trackGeo(parts, createEllipticalBandGeo(neckRX + 0.009, neckRZ + 0.009, 0.008, 28));
    const cord = new THREE.Mesh(cordGeo, parts.pearlMat);
    cord.position.y = neckY;
    cord.rotation.x = 0.2;
    parts.outfitGroup.add(cord);

    const pYLocal = 0.165;
    const pR = sampleTorsoRadius(pYLocal, fit);
    const pendant = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.026, 0)), parts.glowMat);
    pendant.position.set(0, pYLocal * fit.sy, pR * fit.sz + 0.015);
    pendant.scale.set(0.9, 1.2, 0.5);
    parts.outfitGroup.add(pendant);
  }

  // ---- 5. Contoured Forearm Bracers with Tiny Finlets (exact GEO.forearm profile, scaled by armBaseScale!) ----
  const cuffGeo = trackGeo(
    parts,
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.036, -0.172), // snug wrist rim (forearm r=0.031)
        new THREE.Vector2(0.041, -0.15),
        new THREE.Vector2(0.0465, -0.116), // sculpted forearm taper (forearm r=0.042)
        new THREE.Vector2(0.0455, -0.086),
        new THREE.Vector2(0.041, -0.084),
      ],
      18
    )
  );
  const trimWristGeo = trackGeo(parts, new THREE.TorusGeometry(0.0355, 0.0045, 8, 18));
  trimWristGeo.rotateX(Math.PI / 2);
  const trimUpperGeo = trackGeo(parts, new THREE.TorusGeometry(0.0455, 0.0045, 8, 18));
  trimUpperGeo.rotateX(Math.PI / 2);
  const finletGeo = trackGeo(parts, new THREE.ConeGeometry(0.017, 0.086, 5));

  const cuffMat = outfitId === 'abyssal_armor' ? parts.glowMat : parts.outfitMat2;
  const trimMat = outfitId === 'pearl_shell' || outfitId === 'bubble_silk' ? parts.pearlMat : parts.glowMat;

  for (const [grp, k] of [
    [parts.bracerL, -1],
    [parts.bracerR, 1],
  ] as const) {
    const cuff = new THREE.Mesh(cuffGeo, cuffMat);
    cuff.castShadow = true;
    grp.add(cuff);
    const tBot = new THREE.Mesh(trimWristGeo, trimMat);
    tBot.position.y = -0.17;
    grp.add(tBot);
    const tTop = new THREE.Mesh(trimUpperGeo, trimMat);
    tTop.position.y = -0.087;
    grp.add(tTop);
    const fl = new THREE.Mesh(finletGeo, parts.finMat);
    fl.position.set(k * 0.048, -0.115, -0.016);
    fl.rotation.set(0.32, 0, -k * 0.78);
    grp.add(fl);
  }
}

export type MerfolkPreviewPose = 'auto' | 'float' | 'swim' | 'glide' | 'twirl' | 'wave';

export interface UpdateMerfolkOpts {
  visible: boolean;
  styleId?: string;
  shapeId?: string;
  outfitId?: string;
  form: MerfolkForm;
  tailCol1?: string;
  tailCol2?: string;
  glowCol?: string;
  iridescent?: boolean;
  opaqueTail?: boolean;
  outfitCol1?: string;
  outfitCol2?: string;
  hipBaseY: number;
  hipWidthScale: number;
  torsoCenterY?: number;
  torsoScale?: [number, number, number];
  armScale?: [number, number, number];
  breathX?: number;
  breathZ?: number;
  isHuman?: boolean;
  isSlime?: boolean;
  time: number;
  isMoving: boolean;
  studioPreview?: boolean;
  studioPose?: MerfolkPreviewPose;
  revealScale?: number;
  partReveals?: {
    tail: number;
    outfit: number;
    bracers: number;
    hair?: number;
  };
  transformGlowBoost?: number;
}

/**
 * Updates merfolk tail geometry (cached by key), colors, iridescent shimmer,
 * and sinusoidal dolphin-kick swimming animation. Returns optional vertical lift
 * offset so upright studio previews keep the full fluke cleanly above the plinth.
 */
export function updateMerfolkRigParts(parts: MerfolkRigParts, opts: UpdateMerfolkOpts): number {
  const pr = opts.partReveals;
  parts.tailRoot.visible = opts.visible && (!pr || pr.tail > 0.01);
  parts.outfitGroup.visible = opts.visible && (!pr || pr.outfit > 0.01);
  parts.bracerL.visible = opts.visible && (!pr || pr.bracers > 0.01);
  parts.bracerR.visible = opts.visible && (!pr || pr.bracers > 0.01);
  if (!opts.visible) return 0;

  const styleDef = getMerfolkTailStyleDef(opts.styleId);
  const shapeId = opts.shapeId || 'classic';
  const outfitDef = getMerfolkOutfitDef(opts.outfitId, opts.form);
  const [tsx, tsy, tsz] = opts.torsoScale ?? [0.8, 1.02, 0.75];
  const [asx, asy, asz] = opts.armScale ?? [0.84, 1.04, 0.84];
  const isHuman = opts.isHuman ?? true;
  const isSlime = opts.isSlime ?? false;
  const torsoCenterY = opts.torsoCenterY ?? (isSlime ? 0.38 : 0.16);
  const buildKey = `${styleDef.id}|${shapeId}|${outfitDef.id}|${opts.form}|${opts.hipWidthScale.toFixed(2)}|${isHuman ? 1 : 0}|${isSlime ? 1 : 0}|${tsx.toFixed(2)}_${tsy.toFixed(2)}_${tsz.toFixed(2)}`;

  if (parts.lastBuildKey !== buildKey) {
    parts.lastBuildKey = buildKey;
    rebuildMerfolkGeometry(parts, styleDef.id, shapeId, outfitDef.id, opts.form, opts.hipWidthScale, {
      sx: tsx,
      sy: tsy,
      sz: tsz,
      form: opts.form,
      isHuman,
      isSlime,
    });
  }

  const bx = opts.breathX ?? 1.0;
  const bz = opts.breathZ ?? 1.0;
  const rTail = pr ? THREE.MathUtils.clamp(pr.tail, 0.01, 1.3) : opts.revealScale !== undefined ? THREE.MathUtils.clamp(opts.revealScale, 0.01, 1.25) : 1.0;
  const rOutfit = pr ? THREE.MathUtils.clamp(pr.outfit, 0.01, 1.3) : 1.0;
  const rBracers = pr ? THREE.MathUtils.clamp(pr.bracers, 0.01, 1.3) : 1.0;
  const glowBoost = Math.max(0, opts.transformGlowBoost ?? 0);

  // Anchor outfit directly to torsoMesh center & mirror live chonk + breathing expansion
  parts.outfitGroup.position.set(0, torsoCenterY, 0);
  parts.outfitGroup.scale.set(bx * rOutfit, rOutfit, bz * rOutfit);

  // Scale forearm bracers directly with rig.armBaseScale so they hug every species' arms & flippers
  parts.bracerL.scale.set(asx * rBracers, asy * rBracers, asz * rBracers);
  parts.bracerR.scale.set(asx * rBracers, asy * rBracers, asz * rBracers);

  const col1 = opts.tailCol1 || styleDef.defaultCol1;
  const col2 = opts.tailCol2 || styleDef.defaultCol2;
  const glow = opts.glowCol || styleDef.defaultGlow;
  const irid = opts.iridescent ?? styleDef.defaultIridescent;
  const oCol1 = opts.outfitCol1 || outfitDef.defaultCol1;
  const oCol2 = opts.outfitCol2 || outfitDef.defaultCol2;

  const opaque = Boolean(opts.opaqueTail);
  if (parts.finMat.transparent === opaque || parts.finMat.opacity !== (opaque ? 1.0 : 0.88)) {
    parts.finMat.transparent = !opaque;
    parts.finMat.opacity = opaque ? 1.0 : 0.88;
    parts.finMat.depthWrite = true;
    parts.finMat.needsUpdate = true;
  }
  if (parts.scaleMat.transparent) {
    parts.scaleMat.transparent = false;
    parts.scaleMat.opacity = 1.0;
    parts.scaleMat.depthWrite = true;
    parts.scaleMat.needsUpdate = true;
  }

  parts.scaleMat.color.set(col1);
  parts.scaleMat.emissive.set(col1);
  parts.scaleMat.emissiveIntensity = (irid ? 0.16 : 0.06) + glowBoost * 0.52;
  parts.scaleMat.iridescence = irid ? 0.9 : 0.1;

  parts.finMat.color.set(col2);
  parts.finMat.emissive.set(glow);
  parts.finMat.emissiveIntensity = (opaque ? (irid ? 0.12 : 0.04) : (irid ? 0.24 : 0.1)) + glowBoost * 0.65;
  parts.finMat.iridescence = irid ? 0.85 : 0.1;

  parts.glowMat.color.set(glow);
  parts.glowMat.emissive.set(glow);
  parts.glowMat.emissiveIntensity = 0.58 + Math.sin(opts.time * 3.6) * 0.16 + glowBoost * 1.0;

  parts.outfitMat1.color.set(oCol1);
  parts.outfitMat1.emissive.set(glow);
  parts.outfitMat1.emissiveIntensity = glowBoost * 0.4;
  parts.outfitMat2.color.set(oCol2);

  // Anchor tail seamlessly to exact hip cross-section inside spinePivot (zero gap on swim pitch/yaw!)
  const hipYLocal = isSlime ? -0.14 : isHuman ? (opts.form === 'male' ? -0.184 : -0.182) : -0.19;
  parts.tailRoot.position.set(0, torsoCenterY + hipYLocal * tsy, 0);

  // Real-time segment-by-segment tail materialization growing DOWN from hips to fanning fluke!
  const rawTail = pr ? THREE.MathUtils.clamp(pr.tail, 0, 1.3) : opts.revealScale !== undefined ? THREE.MathUtils.clamp(opts.revealScale, 0, 1.25) : 1.0;
  const tailNorm = THREE.MathUtils.clamp(rawTail, 0, 1);
  const isGrowingTail = pr !== undefined && tailNorm < 0.995;
  if (isGrowingTail) {
    const segK = (a: number, b: number) => {
      const u = THREE.MathUtils.clamp((tailNorm - a) / Math.max(0.01, b - a), 0, 1);
      return u * u * (3 - 2 * u);
    };
    const kTrim = Math.max(0.001, segK(0.0, 0.28));
    const kUp = Math.max(0.001, segK(0.06, 0.44));
    const kMid = Math.max(0.001, segK(0.26, 0.66));
    const kLow = Math.max(0.001, segK(0.46, 0.86));
    const kFlukeRaw = segK(0.66, 1.0);
    const kFluke = Math.max(0.001, kFlukeRaw * (1 + Math.sin(kFlukeRaw * Math.PI) * 0.14));

    parts.tailRoot.scale.set(bx, 1, bz);
    parts.hipTrimGroup.scale.set(kTrim, kTrim, kTrim);
    parts.upperSegGroup.scale.set(0.65 + 0.35 * kUp, kUp, 0.65 + 0.35 * kUp);
    parts.midSegGroup.scale.set(0.55 + 0.45 * kMid, kMid, 0.55 + 0.45 * kMid);
    parts.lowerSegGroup.scale.set(0.45 + 0.55 * kLow, kLow, 0.45 + 0.55 * kLow);
    parts.flukeMeshGroup.scale.set(kFluke, kFluke, Math.max(0.4, kFlukeRaw));
  } else {
    const rxScale = THREE.MathUtils.lerp(0.28, 1.0, Math.min(1, rTail)) * (rTail > 1 ? 1 + (rTail - 1) * 0.22 : 1);
    parts.tailRoot.scale.set(rxScale * bx, rTail, rxScale * bz);
    parts.hipTrimGroup.scale.set(1, 1, 1);
    parts.upperSegGroup.scale.set(1, 1, 1);
    parts.midSegGroup.scale.set(1, 1, 1);
    parts.lowerSegGroup.scale.set(1, 1, 1);
    parts.flukeMeshGroup.scale.set(1, 1, 1);
  }

  // Graceful traveling-wave dolphin kick tailored to active preview pose or live swimming
  if (opts.studioPreview) {
    const sp = opts.studioPose || 'auto';
    if (sp === 'swim') {
      const ph = opts.time * 5.8;
      parts.hipPivot.rotation.set(Math.sin(ph) * 0.18, 0, Math.sin(ph * 0.5) * 0.05);
      parts.midPivot.rotation.set(Math.sin(ph - 0.65) * 0.27, 0, 0);
      parts.lowerPivot.rotation.set(Math.sin(ph - 1.3) * 0.35, 0, 0);
      parts.flukePivot.rotation.set(Math.sin(ph - 1.95) * 0.42, 0, Math.cos(ph * 0.5) * 0.06);
      return 0.72;
    }
    if (sp === 'glide') {
      const ph = opts.time * 3.1;
      parts.hipPivot.rotation.set(0.06 + Math.sin(ph) * 0.09, 0, Math.sin(ph * 0.6) * 0.05);
      parts.midPivot.rotation.set(0.1 + Math.sin(ph - 0.7) * 0.14, 0, Math.sin(ph * 0.6 - 0.5) * 0.06);
      parts.lowerPivot.rotation.set(0.12 + Math.sin(ph - 1.4) * 0.2, 0, 0);
      parts.flukePivot.rotation.set(0.16 + Math.sin(ph - 2.0) * 0.26, 0, Math.cos(ph * 0.5) * 0.05);
      return 0.58;
    }
    if (sp === 'float') {
      const ph = opts.time * 1.85;
      parts.hipPivot.rotation.set(0.12 + Math.sin(ph) * 0.05, Math.sin(ph * 0.5) * 0.04, Math.sin(ph * 0.7) * 0.1);
      parts.midPivot.rotation.set(0.24 + Math.sin(ph - 0.6) * 0.09, 0, Math.sin(ph * 0.7 - 0.55) * 0.12);
      parts.lowerPivot.rotation.set(0.32 + Math.sin(ph - 1.2) * 0.13, 0, Math.sin(ph * 0.7 - 1.05) * 0.14);
      parts.flukePivot.rotation.set(0.26 + Math.sin(ph - 1.85) * 0.18, Math.sin(ph * 0.6) * 0.1, 0);
      return 0.46;
    }
    if (sp === 'twirl') {
      const ph = opts.time * 4.2;
      parts.hipPivot.rotation.set(0.24 + Math.sin(ph) * 0.08, 0, Math.sin(ph * 0.5) * 0.12);
      parts.midPivot.rotation.set(0.34 + Math.sin(ph - 0.6) * 0.11, 0, Math.sin(ph * 0.5 - 0.5) * 0.14);
      parts.lowerPivot.rotation.set(0.36 + Math.sin(ph - 1.2) * 0.14, 0, Math.sin(ph * 0.5 - 1.0) * 0.14);
      parts.flukePivot.rotation.set(0.28 + Math.sin(ph - 1.8) * 0.18, Math.sin(ph * 0.6) * 0.1, 0);
      return 0.4;
    }
    const ph = opts.time * 2.1;
    parts.hipPivot.rotation.set(0.18 + Math.sin(ph) * 0.04, 0, Math.sin(ph * 0.7) * 0.08);
    parts.midPivot.rotation.set(0.32 + Math.sin(ph - 0.65) * 0.08, 0, Math.sin(ph * 0.7 - 0.6) * 0.1);
    parts.lowerPivot.rotation.set(0.42 + Math.sin(ph - 1.3) * 0.12, 0, Math.sin(ph * 0.7 - 1.1) * 0.12);
    parts.flukePivot.rotation.set(0.34 + Math.sin(ph - 1.95) * 0.16, Math.sin(ph * 0.6) * 0.08, 0);
    return 0.34;
  }

  const speed = opts.isMoving ? 6.2 : 2.5;
  const amp = opts.isMoving ? 1.0 : 0.42;
  const ph = opts.time * speed;
  parts.hipPivot.rotation.set(Math.sin(ph) * 0.16 * amp, 0, Math.sin(ph * 0.5) * 0.04 * amp);
  parts.midPivot.rotation.set(Math.sin(ph - 0.65) * 0.24 * amp, 0, 0);
  parts.lowerPivot.rotation.set(Math.sin(ph - 1.3) * 0.32 * amp, 0, 0);
  parts.flukePivot.rotation.set(Math.sin(ph - 1.95) * 0.38 * amp, 0, Math.cos(ph * 0.5) * 0.06 * amp);
  return 0;
}

export function disposeMerfolkRigParts(parts: MerfolkRigParts | undefined): void {
  if (!parts) return;
  disposeDynamicGeos(parts);
  parts.scaleMat.dispose();
  parts.finMat.dispose();
  parts.glowMat.dispose();
  parts.outfitMat1.dispose();
  parts.outfitMat2.dispose();
  parts.pearlMat.dispose();
}
