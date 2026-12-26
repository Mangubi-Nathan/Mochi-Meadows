/**
 * Mochi Meadows 2 — Sculpted 3D Hair Groom Engine
 *
 * Generates skull-conforming, multi-strand, vertex-AO-baked procedural 3D hair grooms
 * inspired by high-craft studio 3D hair sculpts:
 * - Dense protruding 3D helical spring coils (afro / coily styles)
 * - Tumbling layered J/C-curl hooks (curly crops / pixie curls)
 * - Continuous parted root-to-tip S-wave ribbons & corkscrew spiral ringlets (long wavy / curly / ponytail)
 * - Architectural segmented blunt-cut bob strips with crisp vertical shadow grooves & blunt bangs
 * - Multi-tiered sharp anime/layered tapered wedge locks with curved crest ridges & bouncy ahoge loops
 *
 * All strands merge cleanly into per-bone BufferGeometries (~5-7 draw calls total per character!)
 * with baked per-vertex root AO, skull-underside crevice AO, side-groove separation, outer crest sheen,
 * per-strand tone variation, and exact fiber tangents (`aStrandDir`) for anisotropic Kajiya-Kay shading.
 */

import * as THREE from 'three';
import { HEAD_RADIUS, sculptChibiHeadVertex, sculptHumanHeadVertex } from './mochiGeometries3D';
import type { HairTextureKind } from './mochiTextures3D';

export type GroomSkullKind = 'humanF' | 'humanM' | 'chibi';
export type StrandProfile = 'lock' | 'blade' | 'bob' | 'ringlet' | 'coil' | 'braid';

export interface GroomBucketGeo {
  geo: THREE.BufferGeometry;
  pivot: THREE.Vector3;
}

export interface HairGroomResult {
  crown?: GroomBucketGeo;
  bangL?: GroomBucketGeo;
  bangC?: GroomBucketGeo;
  bangR?: GroomBucketGeo;
  sideL?: GroomBucketGeo;
  sideR?: GroomBucketGeo;
  back?: GroomBucketGeo;
  tailL?: GroomBucketGeo;
  tailR?: GroomBucketGeo;
  bunL?: GroomBucketGeo;
  bunR?: GroomBucketGeo;
  crest?: GroomBucketGeo;
  tiePositions?: { pos: THREE.Vector3; rot: THREE.Euler; scale: number; bone?: 'crown' | 'bunL' | 'bunR' | 'crest' }[];
  backAmp?: number;
  tailAmp?: number;
  bouncyAfro?: boolean;
}

// Fast deterministic hash returning [0, 1)
function h01(a: number, b = 17): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hRange(a: number, b: number, lo: number, hi: number): number {
  return lo + (hi - lo) * h01(a, b);
}

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

const _tmpV = new THREE.Vector3();
const _tmpD = new THREE.Vector3();
const _tmpU = new THREE.Vector3();
const _tmpW = new THREE.Vector3();
const _tmpP = new THREE.Vector3();
const _tmpP2 = new THREE.Vector3();
const _tmpQ = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

/** Projects a unit direction onto the exact sculpted skull surface with radial offset. */
function sampleSkull(
  dx: number,
  dy: number,
  dz: number,
  offset: number,
  skull: GroomSkullKind,
  out: THREE.Vector3
): THREE.Vector3 {
  const len = Math.hypot(dx, dy, dz) || 1;
  out.set((dx / len) * HEAD_RADIUS, (dy / len) * HEAD_RADIUS, (dz / len) * HEAD_RADIUS);
  if (skull === 'humanF') sculptHumanHeadVertex(out, true, offset, false);
  else if (skull === 'humanM') sculptHumanHeadVertex(out, false, offset, false);
  else sculptChibiHeadVertex(out, offset, false);
  return out;
}

/** Finite-difference outward unit surface normal on the exact sculpted skull. */
function sampleSkullNormal(
  dx: number,
  dy: number,
  dz: number,
  skull: GroomSkullKind,
  out: THREE.Vector3
): THREE.Vector3 {
  const len = Math.hypot(dx, dy, dz) || 1;
  const nx = dx / len;
  const ny = dy / len;
  const nz = dz / len;
  _tmpD.set(nx, ny, nz);
  if (Math.abs(ny) < 0.9) _tmpU.set(0, 1, 0);
  else _tmpU.set(1, 0, 0);
  _tmpW.crossVectors(_tmpD, _tmpU).normalize();
  _tmpU.crossVectors(_tmpW, _tmpD).normalize();
  const eps = 0.04;
  sampleSkull(nx + _tmpW.x * eps, ny + _tmpW.y * eps, nz + _tmpW.z * eps, 0, skull, _tmpP);
  sampleSkull(nx - _tmpW.x * eps, ny - _tmpW.y * eps, nz - _tmpW.z * eps, 0, skull, _tmpP2);
  _tmpW.subVectors(_tmpP, _tmpP2);
  sampleSkull(nx + _tmpU.x * eps, ny + _tmpU.y * eps, nz + _tmpU.z * eps, 0, skull, _tmpP);
  sampleSkull(nx - _tmpU.x * eps, ny - _tmpU.y * eps, nz - _tmpU.z * eps, 0, skull, _tmpP2);
  _tmpU.subVectors(_tmpP, _tmpP2);
  out.crossVectors(_tmpU, _tmpW).normalize();
  if (out.dot(_tmpD) < 0) out.negate();
  return out;
}

interface StrandOptions {
  baseW: number;
  tipW: number;
  thickness: number; // ratio of width
  profile: StrandProfile;
  tubularSegs?: number;
  radialSegs?: number;
  outwardHint?: THREE.Vector3;
  seed?: number;
  rootAO?: number;
  tipGlow?: number;
  grooveDark?: number;
  valueMul?: number;
  warmShift?: number;
  bluntTip?: boolean;
  /** Optional width bulge envelope factor along u in [0,1] */
  midSwell?: number;
  /** Repeat scale along strand length for texture micro-fibers */
  uvScaleV?: number;
  /** Repeat scale across strand width */
  uvScaleU?: number;
  /** Per-strand UV offset so adjacent strands never share identical stripes */
  uvOffsetU?: number;
}

class StrandBucket {
  pos: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  tan: number[] = [];
  idx: number[] = [];
  pivot: THREE.Vector3;

  constructor(px = 0, py = 0, pz = 0) {
    this.pivot = new THREE.Vector3(px, py, pz);
  }

  get empty(): boolean {
    return this.idx.length === 0;
  }

  appendRibbon(pts: THREE.Vector3[], opts: StrandOptions): void {
    if (pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.45);
    const tubularSegs = opts.tubularSegs ?? 16;
    const radialSegs = opts.radialSegs ?? 10;
    const seed = opts.seed ?? 0;
    const prof = opts.profile;
    const rootAO = opts.rootAO ?? 0.50;
    const tipGlow = opts.tipGlow ?? 1.09;
    const grooveDark = opts.grooveDark ?? 0.34;
    const valJit = (opts.valueMul ?? 1.0) * hRange(seed, 3, 0.86, 1.14);
    const warm = (opts.warmShift ?? 0) + hRange(seed, 7, -0.05, 0.06);
    const uvScaleU = opts.uvScaleU ?? 1.0;
    const uvScaleV = opts.uvScaleV ?? 1.0;
    const uvOffU = opts.uvOffsetU ?? h01(seed, 11);
    const midSwell = opts.midSwell ?? 1.0;

    // Sample curve tangents
    const tangents: THREE.Vector3[] = new Array(tubularSegs + 1);
    const points: THREE.Vector3[] = new Array(tubularSegs + 1);
    for (let i = 0; i <= tubularSegs; i++) {
      const u = i / tubularSegs;
      points[i] = curve.getPointAt(u);
      tangents[i] = curve.getTangentAt(u).normalize();
    }

    // Parallel-transport frame aligned cleanly to outwardHint at root
    const normals: THREE.Vector3[] = new Array(tubularSegs + 1);
    const binormals: THREE.Vector3[] = new Array(tubularSegs + 1);
    const t0 = tangents[0];
    let n0: THREE.Vector3;
    if (opts.outwardHint) {
      n0 = opts.outwardHint.clone().addScaledVector(t0, -opts.outwardHint.dot(t0));
      if (n0.lengthSq() < 1e-4) {
        n0 = points[0].clone().normalize().addScaledVector(t0, -points[0].clone().normalize().dot(t0));
      }
      if (n0.lengthSq() < 1e-4) n0.set(0, 0, 1).addScaledVector(t0, -t0.z);
      n0.normalize();
    } else {
      const ref = points[0].lengthSq() > 1e-4 ? points[0].clone().normalize() : new THREE.Vector3(0, 0, 1);
      n0 = ref.addScaledVector(t0, -ref.dot(t0));
      if (n0.lengthSq() < 1e-4) n0.set(1, 0, 0).addScaledVector(t0, -t0.x);
      n0.normalize();
    }
    const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
    normals[0] = n0;
    binormals[0] = b0;

    for (let i = 1; i <= tubularSegs; i++) {
      _tmpQ.setFromUnitVectors(tangents[i - 1], tangents[i]);
      const n = normals[i - 1].clone().applyQuaternion(_tmpQ);
      n.addScaledVector(tangents[i], -n.dot(tangents[i]));
      if (n.lengthSq() < 1e-5) n.copy(normals[i - 1]);
      n.normalize();
      normals[i] = n;
      binormals[i] = new THREE.Vector3().crossVectors(tangents[i], n).normalize();
    }

    const baseVert = this.pos.length / 3;
    const pvx = this.pivot.x;
    const pvy = this.pivot.y;
    const pvz = this.pivot.z;

    for (let i = 0; i <= tubularSegs; i++) {
      const u = i / tubularSegs;
      const p = points[i];
      const n = normals[i];
      const b = binormals[i];
      const tVec = tangents[i];

      // Smooth width envelope
      let w: number;
      const swell = 1 + (midSwell - 1) * Math.sin(u * Math.PI);
      if (opts.bluntTip) {
        if (i === 0) w = opts.baseW * 0.84;
        else if (i === tubularSegs) w = Math.max(0.004, opts.tipW * 0.56);
        else if (u > 0.90) w = THREE.MathUtils.lerp(opts.tipW, opts.tipW * 0.72, (u - 0.90) / 0.10);
        else w = THREE.MathUtils.lerp(opts.baseW, opts.tipW, Math.pow(u, 0.72));
      } else {
        if (i === 0) w = opts.baseW * 0.78;
        else if (i === tubularSegs) w = Math.max(0.0012, opts.tipW * 0.08);
        else if (u < 0.12) w = THREE.MathUtils.lerp(opts.baseW * 0.78, opts.baseW, u / 0.12);
        else w = THREE.MathUtils.lerp(opts.baseW, opts.tipW, Math.pow((u - 0.12) / 0.88, 0.92));
      }
      w *= swell;

      const thickBase = w * opts.thickness * (opts.bluntTip && u > 0.88 ? THREE.MathUtils.lerp(1.0, 0.42, (u - 0.88) / 0.12) : 1 - Math.pow(u, 1.9) * 0.34);

      // Root-to-tip baked AO & luminous warm sheen gradient
      const lenAO = THREE.MathUtils.lerp(rootAO, 1.0, smooth01(u / 0.24));
      const tipLift = THREE.MathUtils.lerp(1.0, tipGlow, smooth01((u - 0.48) / 0.44)) * (opts.bluntTip ? 1.0 : 1 - smooth01((u - 0.88) / 0.12) * 0.14);

      for (let j = 0; j <= radialSegs; j++) {
        const vAng = (j / radialSegs) * Math.PI * 2;
        const cosA = Math.cos(vAng);
        const sinA = Math.sin(vAng);
        const absSin = Math.abs(sinA);

        let localN: number;
        let localB: number;
        let faceAO: number;

        if (prof === 'bob') {
          // Crisp architectural curved flat strip with beveled vertical groove edges (Ref #7!)
          const flatOut = cosA > 0 ? Math.pow(cosA, 0.56) * 1.06 + Math.pow(cosA, 2.4) * 0.12 : cosA * 0.54;
          const groovePinch = 1 - Math.pow(absSin, 2.6) * 0.20;
          localN = flatOut * thickBase * groovePinch;
          localB = sinA * w;
          const edgeShadow = 1 - Math.pow(absSin, 1.9) * grooveDark;
          const outShade = cosA > 0 ? 0.78 + 0.34 * Math.pow(cosA, 0.85) : 0.46;
          faceAO = outShade * edgeShadow;
        } else if (prof === 'blade') {
          // Razor-sharp anime/layered wedge lock with crisp center keel ridge (Refs #4 & #6!)
          const keel = cosA > 0 ? Math.pow(cosA, 1.35) * 1.32 : cosA * 0.48;
          const edgeTaper = 1 - Math.pow(absSin, 2.0) * 0.32;
          localN = keel * thickBase * edgeTaper;
          localB = sinA * w * (1 + (cosA > 0 ? 0 : -0.10));
          const edgeShadow = 1 - Math.pow(absSin, 2.1) * (grooveDark * 0.92);
          const outShade = cosA > 0 ? 0.74 + 0.38 * Math.pow(cosA, 0.95) : 0.42;
          faceAO = outShade * edgeShadow;
        } else if (prof === 'ringlet' || prof === 'coil' || prof === 'braid') {
          // Plump sculpted 3D helical curl/coil ribbon with grooved side-flutes
          const flute = 1 + Math.cos(vAng * 4.0) * 0.055;
          const crest = cosA > 0 ? 1.08 : 0.84;
          localN = cosA * thickBase * flute * crest;
          localB = sinA * w * flute;
          // Darken inner curve of spiral + highlight outer sunlit side!
          const sideCrevice = 1 - Math.pow(absSin, 2.0) * (grooveDark * 0.70);
          faceAO = (0.58 + 0.50 * Math.max(0, cosA * 0.5 + 0.5)) * sideCrevice;
        } else {
          // Sleek sculpted crescent/almond hair lock with soft fluted crown ridge
          const outerCrest = cosA > 0 ? Math.pow(cosA, 2.0) * 0.24 : 0;
          const flute = cosA > 0 ? 1 + Math.cos(vAng * 3.0) * 0.045 + outerCrest : 0.66;
          const camber = (1 - sinA * sinA) * 0.16 * (cosA >= 0 ? 1.0 : -0.14);
          localN = (cosA * flute + camber) * thickBase * (1 - Math.pow(absSin, 2.2) * 0.24);
          localB = sinA * w;
          const edgeShadow = 1 - Math.pow(absSin, 2.0) * (grooveDark * 0.85);
          const outShade = cosA > 0 ? 0.74 + 0.36 * Math.pow(cosA, 0.9) : 0.44;
          faceAO = outShade * edgeShadow;
        }

        const vx = p.x + localN * n.x + localB * b.x - pvx;
        const vy = p.y + localN * n.y + localB * b.y - pvy;
        const vz = p.z + localN * n.z + localB * b.z - pvz;
        this.pos.push(vx, vy, vz);
        this.uv.push(uvOffU + (j / radialSegs) * uvScaleU, u * uvScaleV);

        const lum = Math.min(1.22, Math.max(0.20, lenAO * tipLift * faceAO * valJit));
        const rC = Math.min(1.24, Math.max(0.18, lum * (1.0 + warm)));
        const gC = Math.min(1.22, Math.max(0.18, lum * (1.0 + warm * 0.35)));
        const bC = Math.min(1.22, Math.max(0.18, lum * (1.0 - warm * 0.65)));
        this.col.push(rC, gC, bC);
        this.tan.push(tVec.x, tVec.y, tVec.z);
      }
    }

    const stride = radialSegs + 1;
    for (let i = 0; i < tubularSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = baseVert + i * stride + j;
        const bIdx = a + stride;
        const d = a + 1;
        const c = bIdx + 1;
        this.idx.push(a, d, bIdx);
        this.idx.push(bIdx, d, c);
      }
    }
  }

  /** Adds a snug deeply shadowed under-scalp cap so ZERO bare skin peeks between separated 3D locks! */
  appendShadowCore(skull: GroomSkullKind, archLift = 0.24, backDrop = 0.08, darken = 0.30, offset = 0.008): void {
    const segU = 36;
    const segV = 20;
    const baseVert = this.pos.length / 3;
    const pvx = this.pivot.x;
    const pvy = this.pivot.y;
    const pvz = this.pivot.z;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      // Cover from apex (phi = 0.04) down to nape / brow arch
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const az = u * Math.PI * 2; // 0 = front (+Z), PI = back (-Z)
        const sinAz = Math.sin(az);
        const cosAz = Math.cos(az);
        const frontMask = smooth01((cosAz + 0.05) / 0.72);
        const maxPhi = THREE.MathUtils.lerp(Math.PI * (0.64 + backDrop), Math.PI * (0.40 - archLift * 0.25), frontMask);
        const phi = 0.03 + v * (maxPhi - 0.03);
        const dx = Math.sin(phi) * sinAz;
        const dy = Math.cos(phi);
        const dz = Math.sin(phi) * cosAz;

        sampleSkull(dx, dy, dz, offset, skull, _tmpV);
        this.pos.push(_tmpV.x - pvx, _tmpV.y - pvy, _tmpV.z - pvz);
        this.uv.push(u * 2.0, v);
        // Deep shadow root cap so gaps between locks read as dense hair volume
        const c = darken * (0.82 + 0.28 * (1 - v));
        this.col.push(c, c * 0.96, c * 1.02);
        this.tan.push(Math.cos(phi) * sinAz, -Math.sin(phi), Math.cos(phi) * cosAz);
      }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVert + iv * stride + iu;
        const bIdx = a + stride;
        const d = a + 1;
        const c = bIdx + 1;
        // Winding so outward normal faces AWAY from head center
        this.idx.push(a, bIdx, d);
        this.idx.push(bIdx, c, d);
      }
    }
  }

  /**
   * Builds a lush, softly fluted, billowing inner hair-mass volume shell so EVERY hairstyle
   * reads as a thick, plush FULL HEAD of hair instead of thin noodles on a bare skull!
   */
  appendVolumeShell(
    skull: GroomSkullKind,
    opts: {
      baseOffset?: number;
      topLift?: number;
      sideSwell?: number;
      backSwell?: number;
      archLift?: number;
      backDrop?: number;
      fluteFreq?: number;
      fluteAmp?: number;
      partX?: number | null;
      aoFloor?: number;
      aoCrown?: number;
      uvScaleU?: number;
      uvScaleV?: number;
      seed?: number;
    } = {}
  ): void {
    const segU = 44;
    const segV = 22;
    const baseOffset = opts.baseOffset ?? 0.044;
    const topLift = opts.topLift ?? 0.048;
    const sideSwell = opts.sideSwell ?? 0.030;
    const backSwell = opts.backSwell ?? 0.038;
    const archLift = opts.archLift ?? 0.14;
    const backDrop = opts.backDrop ?? 0.12;
    const fluteFreq = opts.fluteFreq ?? 18;
    const fluteAmp = opts.fluteAmp ?? 0.011;
    const partX = opts.partX === undefined ? null : opts.partX;
    const aoFloor = opts.aoFloor ?? 0.56;
    const aoCrown = opts.aoCrown ?? 1.06;
    const uvScaleU = opts.uvScaleU ?? 3.2;
    const uvScaleV = opts.uvScaleV ?? 1.4;
    const seed = opts.seed ?? 13;
    const baseVert = this.pos.length / 3;
    const pvx = this.pivot.x;
    const pvy = this.pivot.y;
    const pvz = this.pivot.z;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const az = u * Math.PI * 2;
        const sinAz = Math.sin(az);
        const cosAz = Math.cos(az);
        const frontMask = smooth01((cosAz + 0.08) / 0.72);
        const maxPhi = THREE.MathUtils.lerp(Math.PI * (0.64 + backDrop), Math.PI * (0.42 - archLift * 0.22), frontMask);
        const phi = 0.025 + v * (maxPhi - 0.025);
        const dx = Math.sin(phi) * sinAz;
        const dy = Math.cos(phi);
        const dz = Math.sin(phi) * cosAz;

        // Smooth edge taper into skull at hairline / nape so edges stay plush & seamless
        const edgeFade = smooth01(Math.min(1, (1 - v) / 0.16));
        const crownEnv = smooth01(dy);
        const sideEnv = Math.abs(sinAz) * Math.sin(phi);
        const backEnv = Math.max(0, -cosAz) * Math.sin(phi);

        // Organic strand-cluster fluting so the volume shell itself looks sculpted & textured
        const flute =
          (Math.sin(az * fluteFreq + seed * 0.3) * 0.62 + Math.cos(az * fluteFreq * 0.5 - v * 4.5 + seed) * 0.38) *
          fluteAmp *
          edgeFade *
          smooth01(v / 0.22);

        // Optional soft natural parting valley at crown
        let partDip = 0;
        if (partX !== null && dz > -0.25 && dy > 0.25) {
          const dist = Math.abs(dx - partX);
          partDip = -0.022 * Math.exp(-dist * dist * 160) * smooth01((dy - 0.25) / 0.5);
        }

        const totalOffset =
          0.008 +
          (baseOffset + topLift * crownEnv + sideSwell * sideEnv + backSwell * backEnv + flute + partDip) *
            (0.28 + 0.72 * edgeFade);

        sampleSkull(dx, dy, dz, totalOffset, skull, _tmpV);
        this.pos.push(_tmpV.x - pvx, _tmpV.y - pvy, _tmpV.z - pvz);
        this.uv.push(u * uvScaleU, v * uvScaleV);

        // Rich velvety midtone-to-lit shading so hair feels thick & sunlit, never flat black
        const ridgeShade = 0.88 + 0.14 * Math.sin(az * fluteFreq + seed * 0.3);
        const partShade = partDip < -0.005 ? 0.68 : 1.0;
        const heightShade = THREE.MathUtils.lerp(aoFloor, aoCrown, Math.pow(crownEnv, 0.75) * 0.72 + (1 - v) * 0.28);
        const lum = Math.min(1.18, Math.max(0.32, heightShade * ridgeShade * partShade));
        this.col.push(lum * 1.01, lum * 0.99, lum * 0.98);
        this.tan.push(Math.cos(phi) * sinAz, -Math.sin(phi), Math.cos(phi) * cosAz);
      }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVert + iv * stride + iu;
        const bIdx = a + stride;
        const d = a + 1;
        const c = bIdx + 1;
        this.idx.push(a, bIdx, d);
        this.idx.push(bIdx, c, d);
      }
    }
  }

  /**
   * Builds a silky, plush, velvety-smooth stylized 3D afro/puff volume dome!
   * Uses smooth sinusoidal harmonic swells (ZERO crushed-foil Math.abs creases, ZERO torn face-cut cliff walls!).
   */
  appendAfroCloud(
    center: THREE.Vector3,
    opts: {
      rx: number;
      ry: number;
      rz: number;
      segU?: number;
      segV?: number;
      lobeAmp?: number;
      lobeFreq?: number;
      flatTop?: number; // 0 = classic soft round halo, 1 = crisp beveled Hi-Top crown
      heartLobe?: number; // 0..1 twin-lobed cute Heart Afro shaping
      aoFloor?: number;
      aoCrown?: number;
      seed?: number;
      uvScale?: number;
    }
  ): void {
    const segU = opts.segU ?? 48;
    const segV = opts.segV ?? 30;
    const rx = opts.rx;
    const ry = opts.ry;
    const rz = opts.rz;
    const lobeAmp = Math.min(0.056, opts.lobeAmp ?? 0.032);
    const lobeFreq = opts.lobeFreq ?? 4.6;
    const flatTop = opts.flatTop ?? 0;
    const heartLobe = opts.heartLobe ?? 0;
    const aoFloor = opts.aoFloor ?? 0.62;
    const aoCrown = opts.aoCrown ?? 1.08;
    const seed = opts.seed ?? 7;
    const uvScale = opts.uvScale ?? 3.6;
    const baseVert = this.pos.length / 3;
    const pvx = this.pivot.x;
    const pvy = this.pivot.y;
    const pvz = this.pivot.z;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const phi = 0.02 + v * (Math.PI - 0.04);
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const az = u * Math.PI * 2;
        const nx = sinP * Math.sin(az);
        const ny = cosP;
        const nz = sinP * Math.cos(az);

        // Plush 3-octave organic cotton-cloud swells (smooth sinusoids — zero sharp foil creases!)
        const s1 = Math.sin(nx * lobeFreq + seed) * Math.sin(ny * lobeFreq - seed * 0.5) * Math.cos(nz * lobeFreq + 0.8);
        const s2 = Math.cos((nx - nz) * lobeFreq * 1.48 + seed * 1.2) * Math.sin(ny * lobeFreq * 1.28 + 1.4);
        const s3 = Math.sin((nx + ny + nz) * lobeFreq * 2.95 + seed * 2.1) * Math.cos((nx - ny) * lobeFreq * 2.45 - seed);
        const swell = (s1 * 0.50 + s2 * 0.32 + s3 * 0.18) * lobeAmp;
        // Gentle fuller upper-back crown with softly tucked lower nape
        const crownFull = ny > 0 ? 1.0 + ny * 0.045 : 1.0 + ny * 0.04;
        const rMul = (1.0 + swell) * crownFull;

        let sx = nx * rx * rMul;
        let sy = ny * ry * rMul;
        let sz = nz * rz * rMul;

        // Smooth rounded-bevel Hi-Top flat crown
        if (flatTop > 0 && ny > 0.25) {
          const capY = ry * (0.76 - flatTop * 0.12);
          const over = Math.max(0, sy - capY);
          if (over > 0) {
            sy = THREE.MathUtils.lerp(sy, capY + Math.tanh(over / (ry * 0.20)) * (ry * 0.10), flatTop);
            const flare = 1.0 + flatTop * 0.14 * smooth01((ny - 0.25) / 0.55) * (1 - smooth01((ny - 0.80) / 0.20));
            sx *= flare;
            sz *= flare;
          }
        }

        // Adorable twin-lobed sculpted Heart Afro crown
        if (heartLobe > 0) {
          const topDip = Math.exp(-nx * nx * 14.0) * smooth01((ny - 0.26) / 0.45);
          const lobeLift = Math.exp(-Math.pow(Math.abs(nx) - 0.46, 2) * 8.5) * smooth01((ny - 0.14) / 0.55);
          sy += (lobeLift * 0.21 - topDip * 0.30) * ry * heartLobe;
          if (ny < 0) {
            const taper = 1.0 - Math.min(0.45, Math.abs(ny) * 0.40 * heartLobe);
            sx *= taper;
          }
        }

        const vx = center.x + sx - pvx;
        const vy = center.y + sy - pvy;
        const vz = center.z + sz - pvz;
        this.pos.push(vx, vy, vz);
        // Balanced spherical UV scale reduces top-pole stretching & pinching
        const poleSoft = 0.65 + 0.35 * sinP;
        this.uv.push(u * uvScale * poleSoft, v * uvScale * 0.88);

        // Velvety sunlit crown fading smoothly into cozy underside AO (no harsh dark blotches!)
        const heightLift = THREE.MathUtils.lerp(aoFloor, aoCrown, Math.pow(Math.max(0, ny * 0.5 + 0.5), 0.72));
        const softDimple = 0.94 + swell * 1.45;
        const lum = Math.min(1.12, Math.max(0.48, heightLift * softDimple));
        this.col.push(
          Math.min(1.14, lum * 1.01),
          Math.min(1.12, lum * 0.99),
          Math.min(1.12, lum * 0.98)
        );
        this.tan.push(-nz * 0.7 + ny * 0.3, Math.cos(az) * 0.35 + 0.25, nx * 0.7 + ny * 0.2);
      }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVert + iv * stride + iu;
        const bIdx = a + stride;
        const d = a + 1;
        const c = bIdx + 1;
        this.idx.push(a, bIdx, d);
        this.idx.push(bIdx, c, d);
      }
    }
  }

  /**
   * Appends a single plump, silky-smooth, softly scalloped stylized 3D curl-puff cushion!
   * Higher-res 10×6 geometry with pillowy dome profile and soft velvety AO reads like
   * feature-film natural curls with zero harsh facets or spotty dark holes.
   */
  appendCurlTuft(
    center: THREE.Vector3,
    outward: THREE.Vector3,
    radius: number,
    height: number,
    seed: number,
    aoBase = 0.94,
    twistLobes = 5
  ): void {
    const segU = 10;
    const segV = 6;
    const n = outward.clone().normalize();
    const ref = Math.abs(n.y) < 0.88 ? _up : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(ref, n).normalize();
    const t2 = new THREE.Vector3().crossVectors(t1, n).normalize();
    const phase = seed * 1.37;
    const baseVert = this.pos.length / 3;
    const pvx = this.pivot.x;
    const pvy = this.pivot.y;
    const pvz = this.pivot.z;
    const valJit = hRange(seed, 5, 0.90, 1.09);
    const warm = hRange(seed, 9, -0.025, 0.03);
    const uvOffX = h01(seed, 11);
    const uvOffY = h01(seed, 13);

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      // Plush full rounded dome tucking cleanly back into the afro core
      const phi = 0.03 + v * (Math.PI * 0.72);
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const az = u * Math.PI * 2;
        const scallop =
          1.0 +
          Math.sin(az * twistLobes + phase + v * 0.95) * 0.095 * sinP +
          Math.cos(az * (twistLobes + 2) - phase * 1.2) * 0.055 * sinP;
        const r = radius * Math.pow(Math.max(0, sinP), 0.90) * scallop;
        const h = height * (0.12 + 0.88 * cosP);
        const dirX = t1.x * Math.cos(az) + t2.x * Math.sin(az);
        const dirY = t1.y * Math.cos(az) + t2.y * Math.sin(az);
        const dirZ = t1.z * Math.cos(az) + t2.z * Math.sin(az);
        const vx = center.x + dirX * r + n.x * h - pvx;
        const vy = center.y + dirY * r + n.y * h - pvy;
        const vz = center.z + dirZ * r + n.z * h - pvz;
        this.pos.push(vx, vy, vz);
        this.uv.push(uvOffX + u * 0.56, uvOffY + v * 0.56);

        // Soft velvety curl-pocket AO (rich plush shadow without polka-dot dark spots!)
        const puffAO = THREE.MathUtils.lerp(1.09, 0.70, Math.pow(Math.max(0, v), 1.32));
        const lobeShade = 0.95 + Math.sin(az * twistLobes + phase) * 0.05 * sinP;
        const lum = Math.min(1.16, Math.max(0.46, aoBase * puffAO * lobeShade * valJit));
        this.col.push(
          Math.min(1.18, lum * (1.0 + warm)),
          Math.min(1.16, lum * (1.0 + warm * 0.3)),
          Math.min(1.16, lum * (1.0 - warm * 0.5))
        );
        this.tan.push(-t1.x * Math.sin(az) + t2.x * Math.cos(az), -t1.y * Math.sin(az) + t2.y * Math.cos(az), -t1.z * Math.sin(az) + t2.z * Math.cos(az));
      }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVert + iv * stride + iu;
        const bIdx = a + stride;
        const d = a + 1;
        const c = bIdx + 1;
        this.idx.push(a, d, bIdx);
        this.idx.push(bIdx, d, c);
      }
    }
  }

  /** Sculpted plump beehive Bantu Knot with smooth concentric spiral ridges. */
  appendCoilyKnot(root: THREE.Vector3, outward: THREE.Vector3, radius: number, height: number, seed: number): void {
    const segU = 18;
    const segV = 16;
    const n = outward.clone().normalize();
    const ref = Math.abs(n.y) < 0.88 ? _up : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(ref, n).normalize();
    const t2 = new THREE.Vector3().crossVectors(t1, n).normalize();
    const baseVert = this.pos.length / 3;
    const pvx = this.pivot.x;
    const pvy = this.pivot.y;
    const pvz = this.pivot.z;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = top, 1 = base
      const phi = 0.04 + v * (Math.PI * 0.56);
      const env = Math.sin(phi) * (1 - 0.14 * (1 - v));
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const az = u * Math.PI * 2;
        const spiral = Math.sin(v * Math.PI * 6.5 + az * 1.0 + seed * 0.4);
        const r = radius * (env * 1.05 + spiral * 0.055 * Math.sin(phi));
        const h = height * Math.pow(Math.max(0, Math.cos(phi * 0.86)), 0.92) + spiral * 0.008;
        const dx = t1.x * Math.cos(az) + t2.x * Math.sin(az);
        const dy = t1.y * Math.cos(az) + t2.y * Math.sin(az);
        const dz = t1.z * Math.cos(az) + t2.z * Math.sin(az);
        this.pos.push(root.x + dx * r + n.x * h - pvx, root.y + dy * r + n.y * h - pvy, root.z + dz * r + n.z * h - pvz);
        this.uv.push(u * 2.0, v * 2.0);
        const ao = THREE.MathUtils.lerp(1.16, 0.58, Math.pow(v, 1.1)) * (0.90 + spiral * 0.11);
        this.col.push(ao * 1.01, ao * 0.99, ao * 0.97);
        this.tan.push(-t1.x * Math.sin(az) + t2.x * Math.cos(az), -t1.y * Math.sin(az) + t2.y * Math.cos(az), -t1.z * Math.sin(az) + t2.z * Math.cos(az));
      }
    }

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVert + iv * stride + iu;
        const bIdx = a + stride;
        const d = a + 1;
        const c = bIdx + 1;
        this.idx.push(a, d, bIdx);
        this.idx.push(bIdx, d, c);
      }
    }
  }

  toBucketGeo(): GroomBucketGeo | undefined {
    if (this.empty) return undefined;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aStrandDir', new THREE.Float32BufferAttribute(this.tan, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return { geo: g, pivot: this.pivot.clone() };
  }
}

/**
 * Generates a continuous skull-hugging curve flowing smoothly from a crown point (part/whorl)
 * down along azimuth `az` to `endY`, optionally flaring slightly past the jaw or curling inward.
 */
function buildCrownFlowCurve(
  skull: GroomSkullKind,
  partX: number,
  partZ: number,
  az: number,
  endY: number,
  radialLift: number,
  curlInBottom = 0,
  waveAmp = 0,
  waveFreq = 3.2,
  wavePhase = 0,
  steps = 11,
  flareOut = 0,
  sideTwistAz = 0
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const startY = 0.96;
  const startVec = new THREE.Vector3(partX, startY, partZ).normalize();
  const maxPhi = Math.acos(THREE.MathUtils.clamp(endY / HEAD_RADIUS, -0.92, 0.92));
  const minPhi = Math.acos(THREE.MathUtils.clamp(startVec.y, -0.99, 0.99));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const curAz = az + sideTwistAz * smooth01(t);
    const sinAz = Math.sin(curAz);
    const cosAz = Math.cos(curAz);
    const radEnv = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85);
    const wave = waveAmp * Math.sin(t * Math.PI * waveFreq + wavePhase) * smooth01(t / 0.25);

    if (t < 0.56) {
      // Hugging seamlessly over upper cranium curve
      const uH = t / 0.56;
      const phi = THREE.MathUtils.lerp(minPhi, Math.min(maxPhi, Math.PI * 0.50), uH);
      const lift = (i === 0 ? -0.008 : radialLift * (0.35 + 0.65 * Math.sin(uH * Math.PI * 0.72))) + wave * 0.25;
      const p = new THREE.Vector3();
      sampleSkull(
        Math.sin(phi) * sinAz + (i === 0 ? partX * 0.6 : 0),
        Math.cos(phi),
        Math.sin(phi) * cosAz + (i === 0 ? partZ * 0.6 : 0),
        lift,
        skull,
        p
      );
      pts.push(p);
    } else {
      // Falling gracefully past temples / cheeks / occiput with gravity, wave & bob tuck or flare!
      const uD = (t - 0.56) / 0.44;
      const eqP = new THREE.Vector3();
      const eqPhi = Math.min(maxPhi, Math.PI * 0.50);
      sampleSkull(Math.sin(eqPhi) * sinAz, Math.cos(eqPhi), Math.sin(eqPhi) * cosAz, radialLift, skull, eqP);

      const outDir = new THREE.Vector3(sinAz, 0, cosAz);
      const latDir = new THREE.Vector3(cosAz, 0, -sinAz);
      const targetY = THREE.MathUtils.lerp(eqP.y, endY, Math.pow(uD, 0.96));
      const tuck = curlInBottom * Math.pow(uD, 1.85);
      const flare = flareOut * Math.pow(uD, 1.35);
      const rad = Math.hypot(eqP.x, eqP.z) + flare - tuck + wave * 0.65;
      const sideWave = wave * 0.85 * radEnv;

      const p = new THREE.Vector3(
        outDir.x * rad + latDir.x * sideWave,
        targetY,
        outDir.z * rad + latDir.z * sideWave
      );
      pts.push(p);
    }
  }
  return pts;
}

/** Generates a plush protruding 3D helical spring coil sprouting strictly perpendicular to skull normal. */
function buildCoilSproutCurve(
  root: THREE.Vector3,
  normal: THREE.Vector3,
  length: number,
  coilRadius: number,
  turns: number,
  phase: number,
  droop = 0.0
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const steps = 22;
  const n = normal.clone().normalize();
  const ref = Math.abs(n.y) < 0.88 ? _up : new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(ref, n).normalize();
  const t2 = new THREE.Vector3().crossVectors(n, t1).normalize();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = phase + t * Math.PI * 2 * turns;
    const env = Math.sin(Math.min(1, t * 1.08) * Math.PI * 0.88);
    const r = coilRadius * (0.45 + 0.55 * env);
    const h = (t - 0.05) * length;
    const grav = -droop * t * t;
    pts.push(
      new THREE.Vector3(
        root.x + n.x * h + (t1.x * Math.cos(ang) + t2.x * Math.sin(ang)) * r,
        root.y + n.y * h + (t1.y * Math.cos(ang) + t2.y * Math.sin(ang)) * r + grav,
        root.z + n.z * h + (t1.z * Math.cos(ang) + t2.z * Math.sin(ang)) * r
      )
    );
  }
  return pts;
}

/** Generates a tumbling playful 3D J/C-curl hook lock (Ref #2 curly crop!) */
function buildCurlHookCurve(
  root: THREE.Vector3,
  normal: THREE.Vector3,
  flowDir: THREE.Vector3,
  length: number,
  curlRad: number,
  turns: number,
  phase: number
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const steps = 16;
  const n = normal.clone().normalize();
  const f = flowDir.clone().addScaledVector(n, -flowDir.dot(n)).normalize();
  const s = new THREE.Vector3().crossVectors(n, f).normalize();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = phase + t * Math.PI * 2 * turns;
    const lift = Math.sin(t * Math.PI * 0.82) * curlRad * 1.35 + 0.008;
    const along = t * length * 0.72 + Math.sin(ang) * curlRad * 0.48;
    const side = Math.cos(ang) * curlRad * 0.58 * (0.4 + 0.6 * t);
    const drop = -t * t * length * 0.36;
    pts.push(
      new THREE.Vector3(
        root.x + n.x * lift + f.x * along + s.x * side,
        root.y + n.y * lift + f.y * along + s.y * side + drop,
        root.z + n.z * lift + f.z * along + s.z * side
      )
    );
  }
  return pts;
}

/** Generates a lush hanging 3D corkscrew helical ringlet cascading downward (Refs #3 & #5!) */
function buildHangingRingletCurve(
  root: THREE.Vector3,
  dropLen: number,
  radiusTop: number,
  radiusTip: number,
  turns: number,
  phase: number,
  outBiasX = 0,
  outBiasZ = 0,
  swayAmp = 0.020
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = phase + t * Math.PI * 2 * turns;
    const rEnv = 0.68 + 0.32 * Math.sin(t * Math.PI * 0.92);
    const r = THREE.MathUtils.lerp(radiusTop, radiusTip, Math.pow(t, 1.15)) * rEnv;
    const sway = Math.sin(t * Math.PI * 1.5 + phase) * swayAmp * t;
    pts.push(
      new THREE.Vector3(
        root.x + outBiasX * Math.pow(t, 0.85) + Math.cos(ang) * r + sway,
        root.y - t * dropLen,
        root.z + outBiasZ * Math.pow(t, 0.85) + Math.sin(ang) * r
      )
    );
  }
  return pts;
}

/** Generates a sleek gathered strand pulling smoothly across the skull into a ponytail/bun tie! */
function buildGatheredCrownCurve(
  skull: GroomSkullKind,
  az: number,
  startPhi: number,
  tiePos: THREE.Vector3,
  lift = 0.028
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const steps = 10;
  const sinAz = Math.sin(az);
  const cosAz = Math.cos(az);
  const startDir = new THREE.Vector3(Math.sin(startPhi) * sinAz, Math.cos(startPhi), Math.sin(startPhi) * cosAz);
  const tieDir = tiePos.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(startDir, tieDir);
  const id = new THREE.Quaternion();
  const workQ = new THREE.Quaternion();
  const dir = new THREE.Vector3();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    workQ.copy(id).slerp(q, Math.pow(t, 0.92));
    dir.copy(startDir).applyQuaternion(workQ).normalize();
    const p = new THREE.Vector3();
    const localLift = i === 0 ? -0.006 : i === steps ? 0.004 : lift * (0.55 + 0.45 * Math.sin(t * Math.PI));
    sampleSkull(dir.x, dir.y, dir.z, localLift, skull, p);
    if (t > 0.72) {
      p.lerp(tiePos, smooth01((t - 0.72) / 0.28));
    }
    pts.push(p);
  }
  return pts;
}

/** Builds a sculpted arched brow-line bang curtain from crown down over the forehead. */
function addForeheadBangs(
  bucket: StrandBucket,
  skull: GroomSkullKind,
  mode: 'blunt' | 'curtain' | 'swept_r' | 'swept_l' | 'spiky' | 'airy' | 'curly' | 'coily',
  count: number,
  browDropY: number,
  volMul: number,
  seedBase: number
): void {
  const arcHalf = mode === 'blunt' ? 0.62 : mode === 'curtain' ? 0.68 : 0.60;
  for (let i = 0; i < count; i++) {
    const u = count > 1 ? (i / (count - 1)) * 2 - 1 : 0; // -1..+1
    const absU = Math.abs(u);
    const seed = seedBase + i * 19;

    // Slight natural split for curtain bangs
    let az = u * arcHalf;
    if (mode === 'curtain') {
      const sign = u < 0 ? -1 : 1;
      az = sign * (0.08 + absU * 0.62);
    }

    if (mode === 'curly' || mode === 'coily') {
      const rootPhi = 0.70 + absU * 0.14;
      const dx = Math.sin(rootPhi) * Math.sin(az);
      const dy = Math.cos(rootPhi);
      const dz = Math.sin(rootPhi) * Math.cos(az);
      const root = sampleSkull(dx, dy, dz, 0.016, skull, new THREE.Vector3());
      const norm = sampleSkullNormal(dx, dy, dz, skull, new THREE.Vector3());
      const flow = new THREE.Vector3(u * 0.28, -0.95, 0.35).normalize();
      if (mode === 'coily') {
        const pts = buildCoilSproutCurve(root, norm, 0.135 * volMul, 0.030 * volMul, 2.5, seed * 0.7, 0.055);
        bucket.appendRibbon(pts, {
          baseW: 0.030 * volMul,
          tipW: 0.018 * volMul,
          thickness: 0.56,
          profile: 'coil',
          tubularSegs: 18,
          radialSegs: 8,
          seed,
          rootAO: 0.48,
          tipGlow: 1.12,
        });
      } else {
        const pts = buildCurlHookCurve(root, norm, flow, 0.145 * volMul, 0.038 * volMul, 1.45, seed * 0.6);
        bucket.appendRibbon(pts, {
          baseW: 0.036 * volMul,
          tipW: 0.010 * volMul,
          thickness: 0.50,
          profile: 'ringlet',
          tubularSegs: 16,
          radialSegs: 8,
          seed,
          rootAO: 0.48,
          tipGlow: 1.12,
        });
      }
      continue;
    }

    let twist = 0;
    let endY = browDropY;
    let profile: StrandProfile = 'lock';
    let blunt = false;
    let baseW = 0.036 * volMul;
    let tipW = 0.008 * volMul;
    let lift = 0.028 + hRange(seed, 5, -0.004, 0.012);

    if (mode === 'blunt') {
      profile = 'bob';
      blunt = true;
      baseW = 0.033 * volMul;
      tipW = 0.036 * volMul;
      twist = -u * 0.04;
      endY = browDropY - absU * 0.028 + hRange(seed, 2, -0.005, 0.005);
      lift = 0.030 + (i % 2) * 0.004;
    } else if (mode === 'curtain') {
      profile = 'blade';
      twist = Math.sign(u || 1) * (0.14 + absU * 0.24);
      endY = browDropY - absU * 0.12;
      baseW = 0.038 * volMul;
      tipW = 0.006 * volMul;
      lift = 0.032 + (i % 2) * 0.008;
    } else if (mode === 'swept_r') {
      profile = 'blade';
      twist = 0.20 + u * 0.10;
      endY = browDropY - 0.02 + u * 0.03;
      baseW = 0.036 * volMul;
      tipW = 0.006 * volMul;
    } else if (mode === 'swept_l') {
      profile = 'blade';
      twist = -0.20 + u * 0.10;
      endY = browDropY - 0.02 - u * 0.03;
      baseW = 0.036 * volMul;
      tipW = 0.006 * volMul;
    } else if (mode === 'spiky') {
      profile = 'blade';
      twist = -u * 0.16 + hRange(seed, 8, -0.10, 0.10);
      endY = browDropY + 0.02 - (i % 2) * 0.042 - absU * 0.05;
      baseW = 0.038 * volMul;
      tipW = 0.004 * volMul;
      lift = 0.038 + (i % 2) * 0.016;
    } else {
      profile = 'lock';
      twist = hRange(seed, 9, -0.12, 0.12);
      endY = browDropY + (i % 2) * 0.018 - absU * 0.03;
      baseW = 0.032 * volMul;
      tipW = 0.006 * volMul;
    }

    const pts = buildCrownFlowCurve(
      skull,
      mode === 'curtain' ? Math.sign(u || 1) * 0.02 : u * 0.02,
      0.04,
      az,
      endY,
      lift,
      mode === 'blunt' ? 0.008 : 0.0,
      mode === 'airy' ? 0.008 : 0,
      2.6,
      seed * 0.4,
      10,
      mode === 'spiky' ? 0.026 : 0.004,
      twist
    );
    const outHint = new THREE.Vector3(Math.sin(az), 0.35, Math.cos(az)).normalize();
    bucket.appendRibbon(pts, {
      baseW,
      tipW,
      thickness: mode === 'blunt' ? 0.42 : mode === 'spiky' ? 0.48 : 0.38,
      profile,
      bluntTip: blunt,
      tubularSegs: 16,
      radialSegs: 10,
      outwardHint: outHint,
      seed,
      rootAO: 0.48,
      tipGlow: mode === 'blunt' ? 1.06 : 1.12,
      grooveDark: mode === 'blunt' ? 0.40 : 0.34,
    });
  }
}

/** Builds a rich layered sculpted curly afro / curly crop dome using exact skull normals (Refs #1 & #2!). */
function addCurlyDome(
  bucket: StrandBucket,
  skull: GroomSkullKind,
  totalCount: number,
  useCoils: boolean,
  volMul: number,
  frontDropPhi: number,
  seedBase: number
): void {
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < totalCount; i++) {
    const t = i / Math.max(1, totalCount - 1);
    const yNorm = 1 - t * 1.44;
    if (yNorm < -0.44) continue;
    const rad = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
    const az = golden * i;
    const dx = Math.sin(az) * rad;
    const dy = yNorm;
    const dz = Math.cos(az) * rad;
    const phi = Math.acos(THREE.MathUtils.clamp(dy, -1, 1));
    // Leave clean sculpted open face around eyes, nose & cheeks
    if (dz > 0.34 && phi > frontDropPhi) continue;

    const root = sampleSkull(dx, dy, dz, 0.008, skull, new THREE.Vector3());
    const norm = sampleSkullNormal(dx, dy, dz, skull, new THREE.Vector3());
    const seed = seedBase + i * 13;
    const localScale = volMul * hRange(seed, 4, 0.88, 1.18);

    if (useCoils) {
      // Dense thick 3D corkscrew coil locks radiating organically outward (Ref #1 auburn afro!)
      const len = (0.145 + (dz < 0 ? 0.025 : 0) + (dy > 0.4 ? 0.02 : 0)) * localScale;
      const coilR = 0.036 * localScale;
      const turns = hRange(seed, 6, 2.3, 3.2);
      const pts = buildCoilSproutCurve(root, norm, len, coilR, turns, seed * 0.9, 0.028 * (1 - dy));
      bucket.appendRibbon(pts, {
        baseW: 0.034 * localScale,
        tipW: 0.014 * localScale,
        thickness: 0.58,
        profile: 'coil',
        tubularSegs: 20,
        radialSegs: 8,
        seed,
        rootAO: 0.40,
        tipGlow: 1.16,
        grooveDark: 0.30,
        midSwell: 1.12,
      });
    } else {
      // Playful tumbling 3D J/C-curl hooks spilling forward & outward (Ref #2 curly crop!)
      const flow = new THREE.Vector3(dx * 0.35 + hRange(seed, 8, -0.35, 0.35), -0.65 + dy * 0.3, dz * 0.45 + 0.35).normalize();
      const len = 0.145 * localScale;
      const curlR = 0.038 * localScale;
      const pts = buildCurlHookCurve(root, norm, flow, len, curlR, hRange(seed, 9, 1.2, 1.85), seed * 0.7);
      bucket.appendRibbon(pts, {
        baseW: 0.038 * localScale,
        tipW: 0.009 * localScale,
        thickness: 0.52,
        profile: 'ringlet',
        tubularSegs: 16,
        radialSegs: 8,
        seed,
        rootAO: 0.44,
        tipGlow: 1.14,
        grooveDark: 0.34,
      });
    }
  }
}

/** Builds a crisp layered anime spiky/swept crown fan + dynamic hero crest blades (Ref #6!). */
function addAnimeSpikeFan(
  crownBucket: StrandBucket,
  crestBucket: StrandBucket,
  skull: GroomSkullKind,
  volMul: number,
  spikeHeight: number,
  seedBase: number,
  withAhoge = true
): void {
  // Base sculpted radiating layer hugging the upper skull & tapering cleanly into nape
  const count = 24;
  for (let i = 0; i < count; i++) {
    const az = (i / count) * Math.PI * 2;
    if (Math.cos(az) > 0.72) continue; // Keep forehead open for sculpted anime bangs!
    const seed = seedBase + i * 17;
    const isBack = Math.cos(az) < 0.0;
    const endY = isBack ? -0.26 - hRange(seed, 2, 0.0, 0.10) : -0.10 - hRange(seed, 3, 0.0, 0.08);
    const pts = buildCrownFlowCurve(
      skull,
      -0.015,
      -0.02,
      az,
      endY,
      0.030 + (i % 2) * 0.016,
      0,
      0,
      2,
      seed,
      10,
      0.025 + (i % 2) * 0.032,
      hRange(seed, 6, -0.12, 0.12)
    );
    crownBucket.appendRibbon(pts, {
      baseW: 0.056 * volMul,
      tipW: 0.005 * volMul,
      thickness: 0.44,
      profile: 'blade',
      tubularSegs: 16,
      radialSegs: 10,
      outwardHint: new THREE.Vector3(Math.sin(az), 0.25, Math.cos(az)).normalize(),
      seed,
      rootAO: 0.48,
      tipGlow: 1.12,
      grooveDark: 0.34,
    });
  }

  // Hero sculpted curved spike blades sweeping outward around the crown silhouette
  const heroDefs: [number, number, number, number][] = [
    [0.0, 0.45, 0.20 * spikeHeight, 0.048],
    [0.52, 0.52, 0.19 * spikeHeight, 0.046],
    [-0.52, 0.52, 0.19 * spikeHeight, 0.046],
    [1.12, 0.62, 0.18 * spikeHeight, 0.046],
    [-1.12, 0.62, 0.18 * spikeHeight, 0.046],
    [1.76, 0.72, 0.19 * spikeHeight, 0.048],
    [-1.76, 0.72, 0.19 * spikeHeight, 0.048],
    [2.38, 0.78, 0.20 * spikeHeight, 0.048],
    [-2.38, 0.78, 0.20 * spikeHeight, 0.048],
    [Math.PI, 0.80, 0.22 * spikeHeight, 0.052],
    [0.25, 0.22, 0.18 * spikeHeight, 0.044],
    [-0.35, 0.24, 0.17 * spikeHeight, 0.042],
    [2.82, 0.50, 0.19 * spikeHeight, 0.046],
    [-2.82, 0.50, 0.19 * spikeHeight, 0.046],
  ];
  for (let i = 0; i < heroDefs.length; i++) {
    const [az, phi, len, w] = heroDefs[i];
    const seed = seedBase + 400 + i * 23;
    const dx = Math.sin(phi) * Math.sin(az);
    const dy = Math.cos(phi);
    const dz = Math.sin(phi) * Math.cos(az);
    const root = sampleSkull(dx, dy, dz, 0.012, skull, new THREE.Vector3());
    const n = sampleSkullNormal(dx, dy, dz, skull, new THREE.Vector3());
    const down = new THREE.Vector3(Math.sin(az) * 0.45, -0.58, Math.cos(az) * 0.45).normalize();
    const pts = [
      root.clone().addScaledVector(n, -0.012),
      root.clone().addScaledVector(n, len * 0.42).addScaledVector(down, len * 0.12),
      root.clone().addScaledVector(n, len * 0.82).addScaledVector(down, len * 0.34),
      root.clone().addScaledVector(n, len * 0.94).addScaledVector(down, len * 0.68),
    ];
    crestBucket.appendRibbon(pts, {
      baseW: w * volMul,
      tipW: 0.004 * volMul,
      thickness: 0.46,
      profile: 'blade',
      tubularSegs: 14,
      radialSegs: 10,
      outwardHint: new THREE.Vector3(0, 1, 0).lerp(n, 0.55).normalize(),
      seed,
      rootAO: 0.54,
      tipGlow: 1.15,
      grooveDark: 0.32,
    });
  }

  // Signature bouncy double-strand curved anime ahoge loop rising from crown whorl!
  if (withAhoge) {
    const top = sampleSkull(0.03, 0.99, 0.08, 0.018, skull, new THREE.Vector3());
    const ahogePts = [
      top.clone().add(new THREE.Vector3(0, -0.015, 0)),
      top.clone().add(new THREE.Vector3(0.025, 0.085, 0.035)),
      top.clone().add(new THREE.Vector3(0.095, 0.145, 0.055)),
      top.clone().add(new THREE.Vector3(0.165, 0.105, 0.040)),
      top.clone().add(new THREE.Vector3(0.162, 0.022, 0.018)),
    ];
    crestBucket.appendRibbon(ahogePts, {
      baseW: 0.032 * volMul,
      tipW: 0.003 * volMul,
      thickness: 0.48,
      profile: 'blade',
      tubularSegs: 18,
      radialSegs: 8,
      outwardHint: new THREE.Vector3(0, 1, 0),
      seed: seedBase + 901,
      rootAO: 0.62,
      tipGlow: 1.16,
    });
    const ahoge2 = [
      top.clone().add(new THREE.Vector3(-0.02, -0.012, -0.02)),
      top.clone().add(new THREE.Vector3(-0.045, 0.068, 0.01)),
      top.clone().add(new THREE.Vector3(-0.105, 0.098, 0.02)),
      top.clone().add(new THREE.Vector3(-0.135, 0.042, 0.005)),
    ];
    crestBucket.appendRibbon(ahoge2, {
      baseW: 0.024 * volMul,
      tipW: 0.003 * volMul,
      thickness: 0.46,
      profile: 'blade',
      tubularSegs: 14,
      radialSegs: 8,
      outwardHint: new THREE.Vector3(0, 1, 0),
      seed: seedBase + 907,
      rootAO: 0.60,
      tipGlow: 1.14,
    });
  }
}

/** Builds a gathered crown pulling all hairline & nape strands seamlessly into a tie point (Ref #5!). */
function addGatheredCrown(
  crownBucket: StrandBucket,
  skull: GroomSkullKind,
  tiePos: THREE.Vector3,
  strandCount: number,
  volMul: number,
  seedBase: number
): void {
  for (let i = 0; i < strandCount; i++) {
    const az = (i / strandCount) * Math.PI * 2;
    const frontFactor = smooth01((Math.cos(az) + 0.1) / 0.8);
    const startPhi = THREE.MathUtils.lerp(Math.PI * 0.64, Math.PI * 0.36, frontFactor);
    const pts = buildGatheredCrownCurve(skull, az, startPhi, tiePos, 0.026 + (i % 2) * 0.006);
    const seed = seedBase + i * 11;
    crownBucket.appendRibbon(pts, {
      baseW: 0.036 * volMul,
      tipW: 0.020 * volMul,
      thickness: 0.42,
      profile: 'lock',
      tubularSegs: 16,
      radialSegs: 8,
      seed,
      rootAO: 0.50,
      tipGlow: 1.04,
      grooveDark: 0.36,
    });
  }
}

/**
 * Packs plump, pillowy, overlapping stylized 3D curl-puff cushions tightly around ANY afro halo/puff/heart/hi-top!
 * Every tuft sinks deeply (~38%) into the smooth inner cloud so silhouettes look velvety, round, and joyful.
 */
function addScallopedCurlLayer(
  bucket: StrandBucket,
  center: THREE.Vector3,
  rx: number,
  ry: number,
  rz: number,
  count: number,
  tuftRad: number,
  tuftHeight: number,
  seedBase: number,
  opts: {
    skipFrontFace?: boolean;
    faceMinNy?: number;
    faceMinNz?: number;
    flatTop?: number;
    heartLobe?: number;
    minNy?: number;
    maxNy?: number;
    twistLobes?: number;
    aoFloor?: number;
    aoCrown?: number;
  } = {}
): void {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const skipFront = opts.skipFrontFace ?? false;
  const faceMinNy = opts.faceMinNy ?? 0.22;
  const faceMinNz = opts.faceMinNz ?? 0.28;
  const flatTop = opts.flatTop ?? 0;
  const heartLobe = opts.heartLobe ?? 0;
  const minNy = opts.minNy ?? -0.82;
  const maxNy = opts.maxNy ?? 0.99;
  const twistLobes = opts.twistLobes ?? 4;
  const aoFloor = opts.aoFloor ?? 0.72;
  const aoCrown = opts.aoCrown ?? 1.08;

  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const ny = THREE.MathUtils.lerp(maxNy, minNy, t);
    const rad = Math.sqrt(Math.max(0, 1 - ny * ny));
    const az = golden * i + hRange(seedBase + i, 5, -0.05, 0.05);
    const nx = Math.sin(az) * rad;
    const nz = Math.cos(az) * rad;

    // Clean curved face opening around eyes/cheeks with ZERO smashed vertex wall!
    if (skipFront && nz > faceMinNz && ny < faceMinNy) continue;

    // Organic multi-depth cotton-cloud sink so outer silhouette reads soft & fuzzy instead of giant spheres!
    const seed = seedBase + i * 19;
    const sink = hRange(seed, 7, 0.88, 0.99);
    let sx = nx * rx * sink;
    let sy = ny * ry * sink;
    let sz = nz * rz * sink;

    if (flatTop > 0 && ny > 0.25) {
      const capY = ry * (0.76 - flatTop * 0.12) * 0.93;
      const over = Math.max(0, sy - capY);
      if (over > 0) {
        sy = THREE.MathUtils.lerp(sy, capY + Math.tanh(over / (ry * 0.22)) * (ry * 0.10), flatTop);
        const flare = 1.0 + flatTop * 0.12 * smooth01((ny - 0.25) / 0.55) * (1 - smooth01((ny - 0.80) / 0.20));
        sx *= flare;
        sz *= flare;
      }
    }
    if (heartLobe > 0) {
      const topDip = Math.exp(-nx * nx * 14.0) * smooth01((ny - 0.28) / 0.45);
      const lobeLift = Math.exp(-Math.pow(Math.abs(nx) - 0.46, 2) * 9.0) * smooth01((ny - 0.15) / 0.55);
      sy += (lobeLift * 0.18 - topDip * 0.26) * ry * heartLobe * 0.92;
      if (ny < 0) {
        const taper = 1.0 - Math.min(0.42, Math.abs(ny) * 0.38 * heartLobe);
        sx *= taper;
      }
    }

    const pos = new THREE.Vector3(center.x + sx, center.y + sy, center.z + sz);
    const outDir = new THREE.Vector3(nx / rx, (flatTop > 0 && ny > 0.45 ? ny * 1.65 : ny) / ry, nz / rz).normalize();
    const jit = hRange(seed, 3, 0.72, 1.24);
    const depthLift = 0.84 + (sink - 0.88) * 1.8;
    const ao = THREE.MathUtils.lerp(aoFloor, aoCrown, Math.pow(Math.max(0, ny * 0.5 + 0.5), 0.78)) * depthLift;
    bucket.appendCurlTuft(pos, outDir, tuftRad * jit, tuftHeight * jit, seed, ao, twistLobes);
  }
}

/** Continuous curved rim of soft baby curls hugging forehead, temples & sideburns so afros never float! */
function addHairlineCurlRing(
  bucket: StrandBucket,
  skull: GroomSkullKind,
  volMul: number,
  seedBase: number,
  count = 19,
  tuftScale = 1.0
): void {
  for (let i = 0; i < count; i++) {
    const u = (i / Math.max(1, count - 1)) * 2 - 1;
    const az = u * 1.32;
    const templeDip = smooth01(Math.abs(u) * 1.25);
    const phi = 0.72 + templeDip * 0.30 + Math.sin(i * 1.7) * 0.025;
    const dx = Math.sin(phi) * Math.sin(az);
    const dy = Math.cos(phi);
    const dz = Math.sin(phi) * Math.cos(az);
    const root = sampleSkull(dx, dy, dz, 0.032, skull, new THREE.Vector3());
    const norm = sampleSkullNormal(dx, dy, dz, skull, new THREE.Vector3());
    const seed = seedBase + i * 23;
    const r = (0.048 + hRange(seed, 3, -0.008, 0.012)) * volMul * tuftScale;
    bucket.appendCurlTuft(root, norm, r, r * 0.76, seed, 0.90, 5);
  }
}

/** Chunky defined drooping 3D spiral twist-out coils framing the halo for an unmistakable Twist-Out silhouette! */
function addTwistOutLayer(
  bucket: StrandBucket,
  center: THREE.Vector3,
  rx: number,
  ry: number,
  rz: number,
  count: number,
  volMul: number,
  seedBase: number
): void {
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const ny = THREE.MathUtils.lerp(0.86, -0.58, t);
    const rad = Math.sqrt(Math.max(0, 1 - ny * ny));
    const az = golden * i * 1.07 + hRange(seedBase + i, 5, -0.09, 0.09);
    const nx = Math.sin(az) * rad;
    const nz = Math.cos(az) * rad;
    if (nz > 0.30 && ny < 0.24) continue;
    const seed = seedBase + i * 31;
    const base = new THREE.Vector3(
      center.x + nx * rx * 0.88,
      center.y + ny * ry * 0.88,
      center.z + nz * rz * 0.88
    );
    const out = new THREE.Vector3(nx, ny * 0.72 + 0.16, nz).normalize();
    const droop = 0.055 + (1 - Math.max(0, ny)) * 0.068;
    const len = (0.105 + hRange(seed, 7, -0.015, 0.032)) * volMul;
    const pts: THREE.Vector3[] = [];
    const segs = 7;
    const tangX = -Math.cos(az);
    const tangZ = Math.sin(az);
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const spiral = Math.sin(u * Math.PI * 3.4 + seed * 0.5) * 0.016 * volMul;
      const spiral2 = Math.cos(u * Math.PI * 3.4 + seed * 0.5) * 0.014 * volMul;
      pts.push(
        new THREE.Vector3(
          base.x + out.x * (len * u) + tangX * spiral,
          base.y + out.y * (len * u * 0.85) - droop * u * u + spiral2 * 0.6,
          base.z + out.z * (len * u) + tangZ * spiral
        )
      );
    }
    bucket.appendRibbon(pts, {
      baseW: 0.044 * volMul,
      tipW: 0.030 * volMul,
      thickness: 0.88,
      profile: 'coil',
      bluntTip: true,
      tubularSegs: 12,
      radialSegs: 7,
      seed,
      rootAO: 0.68,
      tipGlow: 1.08,
      grooveDark: 0.72,
    });
  }
}

/** Delicate sculpted baby-hair curved edges framing the forehead & temples for natural afro styles. */
function addEdgeLayingHair(bucket: StrandBucket, skull: GroomSkullKind, volMul: number, seedBase: number): void {
  const swipes: [number, number][] = [
    [-0.56, 1], [-0.36, 1], [-0.14, 1], [0.14, -1], [0.36, -1], [0.56, -1],
  ];
  for (let i = 0; i < swipes.length; i++) {
    const [az, dir] = swipes[i];
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 6; s++) {
      const u = s / 6;
      const curAz = az + dir * u * 0.16;
      const phi = 0.86 + Math.sin(u * Math.PI) * 0.10 + u * 0.05;
      pts.push(
        sampleSkull(
          Math.sin(phi) * Math.sin(curAz),
          Math.cos(phi),
          Math.sin(phi) * Math.cos(curAz),
          0.015 + Math.sin(u * Math.PI) * 0.006,
          skull,
          new THREE.Vector3()
        )
      );
    }
    bucket.appendRibbon(pts, {
      baseW: 0.022 * volMul,
      tipW: 0.004 * volMul,
      thickness: 0.34,
      profile: 'lock',
      tubularSegs: 10,
      radialSegs: 6,
      seed: seedBase + i * 19,
      rootAO: 0.56,
      tipGlow: 1.04,
    });
  }
}

// LRU-like cache of fully built 3D hair grooms so switching hairstyles is instantaneous!
const _groomCache = new Map<string, HairGroomResult>();
const MAX_GROOM_CACHE = 64;

export function getOrBuildHairGroom(
  hairId: string,
  hairTex: HairTextureKind,
  skull: GroomSkullKind,
  isDomeHat: boolean,
  isCapHat: boolean,
  volScale: number
): HairGroomResult {
  const volBucket = Math.round(Math.max(0.88, Math.min(1.38, volScale)) * 10);
  const key = `${hairId}|${hairTex}|${skull}|${isDomeHat ? 1 : 0}|${isCapHat ? 1 : 0}|${volBucket}`;
  const cached = _groomCache.get(key);
  if (cached) return cached;

  const volMul = volBucket / 10;
  const isCurly = hairTex === 'curly';
  const isCoily = hairTex === 'coily';
  const isWavy = hairTex === 'wavy';
  const isFeathered = hairTex === 'feathered';
  const isBraided = hairTex === 'braided';
  const isFemale = skull === 'humanF';
  const hSX = skull === 'humanF' ? 0.895 : skull === 'humanM' ? 0.925 : 1.0;
  const hBZ = skull === 'chibi' ? 1.0 : 0.99;

  // Pick bone pivots matching HairRig3D attachment anatomy
  const crown = new StrandBucket(0, 0, 0);
  const bangC = new StrandBucket(0, 0.24, 0.22);
  const sideL = new StrandBucket(-0.34 * hSX, 0.19, 0.04);
  const sideR = new StrandBucket(0.34 * hSX, 0.19, 0.04);
  const back = new StrandBucket(0, 0.10, -0.34 * hBZ);
  const tailL = new StrandBucket(-0.36 * hSX, 0.17, -0.06 * hBZ);
  const tailR = new StrandBucket(0.36 * hSX, 0.17, -0.06 * hBZ);
  const bunL = new StrandBucket(-0.32 * hSX, 0.36, -0.08 * hBZ);
  const bunR = new StrandBucket(0.32 * hSX, 0.36, -0.08 * hBZ);
  const crest = new StrandBucket(0, 0.34, 0.0);
  const tiePositions: { pos: THREE.Vector3; rot: THREE.Euler; scale: number; bone?: 'crown' | 'bunL' | 'bunR' | 'crest' }[] = [];
  let backAmp = 1.0;
  let tailAmp = 1.0;
  let bouncyAfro = false;

  const seedRoot = hairId.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7);

  // Subtle dark under-scalp anchor prevents tiny light leaks between nape/temples
  const capArch = hairId === 'bob' || hairId === 'hime' ? 0.06 : 0.20;
  crown.appendShadowCore(skull, capArch, hairId === 'bob' ? 0.18 : 0.10, 0.34, 0.008);

  if (isDomeHat) {
    // Under full dome hats: keep lush sculpted forehead/cheek fringe peeking naturally below brim
    const bangMode =
      isCoily ? 'coily' : isCurly ? 'curly' : hairId === 'bob' || hairId === 'hime' ? 'blunt' : 'curtain';
    addForeheadBangs(bangC, skull, bangMode, bangMode === 'blunt' ? 10 : 8, 0.11, volMul * 1.02, seedRoot);
  }

  // ==================== BUILD ALL FULL-HEAD SCULPTED 3D HAIRSTYLES ====================
  if (hairId === 'signature_afro') {
    // ICONIC NATURAL AFRO — Dreamy full rounded velvety crown halo!
    // Built with 2-tier curl sculpting: macro silhouette billows + dense fine 4C micro-coils + seamless hairline curl ring!
    bouncyAfro = true;
    const hatScale = isDomeHat ? 0.78 : 1.0;
    const s = Math.min(1.20, volMul) * hatScale;
    crown.appendVolumeShell(skull, {
      baseOffset: 0.036,
      topLift: 0.030,
      sideSwell: 0.026,
      backSwell: 0.030,
      archLift: 0.15,
      backDrop: 0.16,
      fluteFreq: 22,
      fluteAmp: 0.007,
      aoFloor: 0.58,
      aoCrown: 0.96,
      seed: seedRoot,
    });
    const haloCenter = new THREE.Vector3(0, 0.155 * hatScale, -0.09 * hatScale);
    const rx = (isFemale ? 0.535 : 0.52) * s;
    const ry = 0.495 * s;
    const rz = 0.505 * s;
    crest.pivot.copy(haloCenter);
    crest.appendAfroCloud(haloCenter, {
      rx: rx * 0.98,
      ry: ry * 0.98,
      rz: rz * 0.98,
      segU: 48,
      segV: 30,
      lobeAmp: 0.044,
      lobeFreq: 4.8,
      aoFloor: 0.58,
      aoCrown: 1.06,
      seed: seedRoot,
      uvScale: 3.4,
    });
    // Tier 1: Soft macro billows giving an irresistibly plush, organic cloud silhouette
    addScallopedCurlLayer(crest, haloCenter, rx * 0.95, ry * 0.95, rz * 0.95, isDomeHat ? 42 : 84, 0.118 * s, 0.088 * s, seedRoot + 47, {
      skipFrontFace: true,
      faceMinNy: 0.22,
      faceMinNz: 0.25,
      minNy: -0.78,
      twistLobes: 5,
      aoFloor: 0.68,
      aoCrown: 1.08,
    });
    // Tier 2: Dense fine velvety 4C micro-coils nestled across every curve
    addScallopedCurlLayer(crest, haloCenter, rx * 1.01, ry * 1.01, rz * 1.01, isDomeHat ? 92 : 210, 0.068 * s, 0.052 * s, seedRoot + 101, {
      skipFrontFace: true,
      faceMinNy: 0.24,
      faceMinNz: 0.26,
      minNy: -0.80,
      twistLobes: 6,
      aoFloor: 0.72,
      aoCrown: 1.10,
    });
    if (!isDomeHat) {
      addHairlineCurlRing(crest, skull, s, seedRoot + 600, 21, 1.12);
      addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    }
    backAmp = 0.24;
  } else if (hairId === 'fluffy_afro') {
    // CLOUD PUFF CURLS — Airy, pillowy sculpted curl-cloud framing brow & cheeks with plush bouncing volume!
    bouncyAfro = true;
    const hatScale = isDomeHat ? 0.80 : 1.0;
    const s = Math.min(1.20, volMul) * hatScale;
    crown.appendVolumeShell(skull, {
      baseOffset: 0.034,
      topLift: 0.028,
      sideSwell: 0.024,
      backSwell: 0.028,
      archLift: 0.16,
      fluteFreq: 20,
      fluteAmp: 0.007,
      aoFloor: 0.58,
      aoCrown: 0.96,
      seed: seedRoot,
    });
    const cCenter = new THREE.Vector3(0, 0.145 * hatScale, -0.075 * hatScale);
    const rx = 0.49 * s;
    const ry = 0.46 * s;
    const rz = 0.475 * s;
    crest.pivot.copy(cCenter);
    crest.appendAfroCloud(cCenter, {
      rx: rx * 0.97,
      ry: ry * 0.97,
      rz: rz * 0.97,
      segU: 46,
      segV: 28,
      lobeAmp: 0.048,
      lobeFreq: 4.5,
      aoFloor: 0.60,
      aoCrown: 1.08,
      seed: seedRoot + 17,
      uvScale: 3.2,
    });
    // Pillowy cloud macro puffs
    addScallopedCurlLayer(crest, cCenter, rx * 0.96, ry * 0.96, rz * 0.96, isDomeHat ? 48 : 96, 0.112 * s, 0.088 * s, seedRoot + 111, {
      skipFrontFace: true,
      faceMinNy: 0.18,
      faceMinNz: 0.28,
      minNy: -0.78,
      twistLobes: 5,
      aoFloor: 0.70,
      aoCrown: 1.10,
    });
    // Layered outer curl definition
    addScallopedCurlLayer(crest, cCenter, rx * 1.02, ry * 1.02, rz * 1.02, isDomeHat ? 72 : 165, 0.076 * s, 0.060 * s, seedRoot + 211, {
      skipFrontFace: true,
      faceMinNy: 0.18,
      faceMinNz: 0.28,
      minNy: -0.76,
      twistLobes: 5,
      aoFloor: 0.72,
      aoCrown: 1.12,
    });
    if (!isDomeHat) {
      for (let i = 0; i < 13; i++) {
        const u = (i / 12) * 2 - 1;
        const az = u * 0.62;
        const phi = 0.70 + Math.abs(u) * 0.10;
        const root = sampleSkull(Math.sin(phi) * Math.sin(az), Math.cos(phi), Math.sin(phi) * Math.cos(az), 0.052, skull, new THREE.Vector3());
        const norm = sampleSkullNormal(Math.sin(phi) * Math.sin(az), Math.cos(phi), Math.sin(phi) * Math.cos(az), skull, new THREE.Vector3());
        crest.appendCurlTuft(root, norm, 0.068 * s, 0.056 * s, seedRoot + 500 + i * 17, 1.02, 5);
      }
      addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    }
    backAmp = 0.28;
  } else if (hairId === 'heart_afro') {
    // HEART AFRO — Plush twin-lobed velvety heart cloud halo with 2-tier curl sculpting & joyful bounce!
    bouncyAfro = true;
    const hatScale = isDomeHat ? 0.80 : 1.0;
    const s = Math.min(1.20, volMul) * hatScale;
    crown.appendVolumeShell(skull, {
      baseOffset: 0.034,
      topLift: 0.030,
      sideSwell: 0.024,
      backSwell: 0.028,
      archLift: 0.18,
      fluteFreq: 20,
      fluteAmp: 0.007,
      partX: 0,
      aoFloor: 0.58,
      aoCrown: 0.98,
      seed: seedRoot,
    });
    const hCenter = new THREE.Vector3(0, 0.18 * hatScale, -0.09 * hatScale);
    const rx = 0.56 * s;
    const ry = 0.495 * s;
    const rz = 0.47 * s;
    crest.pivot.copy(hCenter);
    crest.appendAfroCloud(hCenter, {
      rx: rx * 0.98,
      ry: ry * 0.98,
      rz: rz * 0.98,
      segU: 48,
      segV: 30,
      lobeAmp: 0.036,
      lobeFreq: 4.6,
      heartLobe: 1.08,
      aoFloor: 0.60,
      aoCrown: 1.08,
      seed: seedRoot + 31,
      uvScale: 3.4,
    });
    addScallopedCurlLayer(crest, hCenter, rx * 0.95, ry * 0.95, rz * 0.95, isDomeHat ? 42 : 82, 0.112 * s, 0.084 * s, seedRoot + 193, {
      skipFrontFace: true,
      faceMinNy: 0.24,
      faceMinNz: 0.26,
      heartLobe: 1.08,
      minNy: -0.78,
      twistLobes: 5,
      aoFloor: 0.68,
      aoCrown: 1.10,
    });
    addScallopedCurlLayer(crest, hCenter, rx * 1.01, ry * 1.01, rz * 1.01, isDomeHat ? 88 : 195, 0.068 * s, 0.052 * s, seedRoot + 313, {
      skipFrontFace: true,
      faceMinNy: 0.24,
      faceMinNz: 0.26,
      heartLobe: 1.08,
      minNy: -0.78,
      twistLobes: 6,
      aoFloor: 0.72,
      aoCrown: 1.12,
    });
    if (!isDomeHat) {
      addHairlineCurlRing(crest, skull, s, seedRoot + 600, 19, 1.08);
      addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    }
    backAmp = 0.26;
  } else if (hairId === 'afro_puffs') {
    // DOUBLE AFRO PUFFS — Full sculpted crown + TWO bouncy cloud puffs with scrunchies glued to their pivots!
    bouncyAfro = true;
    const s = Math.min(1.18, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.030,
      topLift: 0.026,
      sideSwell: 0.018,
      backSwell: 0.022,
      archLift: 0.18,
      fluteFreq: 26,
      fluteAmp: 0.006,
      partX: 0,
      aoFloor: 0.62,
      aoCrown: 1.04,
      seed: seedRoot,
    });
    addGatheredCrown(crown, skull, new THREE.Vector3(-0.27 * hSX, 0.30, -0.08 * hBZ), 14, volMul * 1.02, seedRoot);
    addGatheredCrown(crown, skull, new THREE.Vector3(0.27 * hSX, 0.30, -0.08 * hBZ), 14, volMul * 1.02, seedRoot + 131);
    for (const k of [-1, 1] as const) {
      const bBucket = k < 0 ? bunL : bunR;
      const bName = k < 0 ? 'bunL' : 'bunR';
      // Anchor bone pivot RIGHT at the hairband so the puff & scrunchie bounce together seamlessly!
      const anchor = new THREE.Vector3(k * 0.275 * hSX, 0.305, -0.085 * hBZ);
      bBucket.pivot.copy(anchor);
      tiePositions.push({
        pos: new THREE.Vector3(0, 0, 0),
        rot: new THREE.Euler(Math.PI / 2, -k * 0.82, 0),
        scale: 1.15,
        bone: bName,
      });
      const pr = 0.245 * s;
      const puffCenter = anchor.clone().add(new THREE.Vector3(k * pr * 0.58, pr * 0.54, -0.02));
      bBucket.appendAfroCloud(puffCenter, {
        rx: pr,
        ry: pr * 0.96,
        rz: pr * 0.98,
        segU: 34,
        segV: 22,
        lobeAmp: 0.036,
        lobeFreq: 4.4,
        aoFloor: 0.64,
        aoCrown: 1.08,
        seed: seedRoot + (k > 0 ? 43 : 97),
        uvScale: 2.8,
      });
      addScallopedCurlLayer(bBucket, puffCenter, pr, pr * 0.96, pr * 0.98, 118, 0.048 * s, 0.036 * s, seedRoot + (k > 0 ? 401 : 601), {
        minNy: -0.96,
        twistLobes: 5,
        aoFloor: 0.70,
        aoCrown: 1.10,
      });
    }
    if (!isDomeHat) {
      addHairlineCurlRing(crest, skull, s, seedRoot + 620, 15, 0.72);
      addEdgeLayingHair(bangC, skull, volMul, seedRoot + 800);
    }
    backAmp = 0.20;
  } else if (hairId === 'afro_puff_high') {
    // HIGH AFRO PUFF — Sleek full crown + towering lush cloud puff bouncing from its glued satin band!
    bouncyAfro = true;
    const s = Math.min(1.18, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.030,
      topLift: 0.026,
      sideSwell: 0.018,
      backSwell: 0.022,
      archLift: 0.18,
      fluteFreq: 26,
      fluteAmp: 0.006,
      aoFloor: 0.62,
      aoCrown: 1.04,
      seed: seedRoot,
    });
    const anchor = new THREE.Vector3(0, 0.37, -0.06 * hBZ);
    crest.pivot.copy(anchor);
    tiePositions.push({ pos: new THREE.Vector3(0, 0, 0), rot: new THREE.Euler(Math.PI / 2 - 0.15, 0, 0), scale: 1.44, bone: 'crest' });
    addGatheredCrown(crown, skull, anchor, 30, volMul * 1.02, seedRoot);
    const pr = 0.315 * s;
    const puffCenter = anchor.clone().add(new THREE.Vector3(0, pr * 0.56, -0.03));
    crest.appendAfroCloud(puffCenter, {
      rx: pr * 1.12,
      ry: pr * 0.88,
      rz: pr * 1.06,
      segU: 38,
      segV: 24,
      lobeAmp: 0.034,
      lobeFreq: 4.6,
      aoFloor: 0.64,
      aoCrown: 1.08,
      seed: seedRoot + 53,
      uvScale: 3.0,
    });
    addScallopedCurlLayer(crest, puffCenter, pr * 1.12, pr * 0.88, pr * 1.06, 152, 0.054 * s, 0.040 * s, seedRoot + 500, {
      minNy: -0.78,
      twistLobes: 5,
      aoFloor: 0.70,
      aoCrown: 1.10,
    });
    if (!isDomeHat) {
      addHairlineCurlRing(crest, skull, s, seedRoot + 640, 15, 0.72);
      addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    }
    backAmp = 0.22;
  } else if (hairId === 'triple_puffs') {
    // PUFF TRIO — Adorable 3-puff natural crown mohawk bouncing playfully across the head!
    bouncyAfro = true;
    const s = Math.min(1.16, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.028,
      topLift: 0.022,
      sideSwell: 0.015,
      backSwell: 0.018,
      archLift: 0.20,
      fluteFreq: 24,
      fluteAmp: 0.006,
      aoFloor: 0.62,
      aoCrown: 1.02,
      seed: seedRoot,
    });
    const puffDefs: [number, number, number, number, number][] = [
      [0, 0.36, 0.14 * hBZ, 0.165, 0.42],   // front puff
      [0, 0.41, -0.09 * hBZ, 0.195, 0.0],   // center crown puff
      [0, 0.28, -0.32 * hBZ, 0.17, -0.68],  // back puff
    ];
    crest.pivot.set(0, 0.36, -0.08 * hBZ);
    for (let pi = 0; pi < puffDefs.length; pi++) {
      const [px, py, pz, baseR, tiltX] = puffDefs[pi];
      const anchor = new THREE.Vector3(px, py, pz);
      tiePositions.push({
        pos: anchor.clone().sub(crest.pivot),
        rot: new THREE.Euler(Math.PI / 2 + tiltX, 0, 0),
        scale: 0.94,
        bone: 'crest',
      });
      const pr = baseR * s;
      const pc = anchor.clone().add(new THREE.Vector3(0, Math.cos(tiltX) * pr * 0.56, Math.sin(tiltX) * pr * 0.42));
      crest.appendAfroCloud(pc, {
        rx: pr * 1.05,
        ry: pr * 0.96,
        rz: pr * 0.98,
        segU: 30,
        segV: 20,
        lobeAmp: 0.032,
        lobeFreq: 4.5,
        aoFloor: 0.64,
        aoCrown: 1.08,
        seed: seedRoot + pi * 37,
        uvScale: 2.6,
      });
      addScallopedCurlLayer(crest, pc, pr * 1.05, pr * 0.96, pr * 0.98, 88, 0.039 * s, 0.030 * s, seedRoot + 200 + pi * 97, {
        minNy: -0.92,
        twistLobes: 5,
        aoFloor: 0.70,
        aoCrown: 1.10,
      });
    }
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    backAmp = 0.20;
  } else if (hairId === 'tapered_fro') {
    // TAPERED FRO — Crisp close-cropped sides & nape blooming upward into a lush forward-swept puffy crown!
    bouncyAfro = true;
    const s = Math.min(1.18, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.016,
      topLift: 0.042,
      sideSwell: 0.006,
      backSwell: 0.012,
      archLift: 0.22,
      backDrop: 0.04,
      fluteFreq: 30,
      fluteAmp: 0.004,
      aoFloor: 0.60,
      aoCrown: 0.98,
      seed: seedRoot,
    });
    const tCenter = new THREE.Vector3(0, 0.30, 0.05);
    const rx = 0.35 * s;
    const ry = 0.28 * s;
    const rz = 0.39 * s;
    crest.pivot.copy(tCenter);
    crest.appendAfroCloud(tCenter, {
      rx,
      ry,
      rz,
      lobeAmp: 0.032,
      lobeFreq: 4.8,
      aoFloor: 0.64,
      aoCrown: 1.08,
      seed: seedRoot + 41,
      uvScale: 3.2,
    });
    addScallopedCurlLayer(crest, tCenter, rx, ry, rz, 156, 0.056 * s, 0.044 * s, seedRoot + 301, {
      minNy: -0.35,
      twistLobes: 5,
      aoFloor: 0.70,
      aoCrown: 1.10,
    });
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul * 0.88, seedRoot + 900);
    backAmp = 0.16;
  } else if (hairId === 'hi_top_fade') {
    // HI-TOP AFRO — Sleek crisp tapered fade + tall beveled rounded-edge flat-top cloud crown!
    bouncyAfro = true;
    const s = Math.min(1.18, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.015,
      topLift: 0.032,
      sideSwell: 0.005,
      backSwell: 0.008,
      archLift: 0.24,
      backDrop: 0.02,
      fluteFreq: 34,
      fluteAmp: 0.004,
      aoFloor: 0.58,
      aoCrown: 0.94,
      seed: seedRoot,
    });
    const topCenter = new THREE.Vector3(0, 0.33, -0.02 * hBZ);
    const rx = 0.365 * s;
    const ry = 0.32 * s;
    const rz = 0.385 * s;
    crest.pivot.copy(topCenter);
    crest.appendAfroCloud(topCenter, {
      rx,
      ry,
      rz,
      segU: 42,
      segV: 26,
      lobeAmp: 0.024,
      lobeFreq: 5.2,
      flatTop: 0.90,
      aoFloor: 0.64,
      aoCrown: 1.08,
      seed: seedRoot + 29,
      uvScale: 3.6,
    });
    addScallopedCurlLayer(crest, topCenter, rx, ry, rz, 172, 0.048 * s, 0.036 * s, seedRoot + 300, {
      flatTop: 0.90,
      minNy: -0.18,
      twistLobes: 5,
      aoFloor: 0.70,
      aoCrown: 1.10,
    });
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul * 0.86, seedRoot + 900);
    backAmp = 0.16;
  } else if (hairId === 'twist_out') {
    // TWIST-OUT FRO — Big rounded halo bursting with chunky, defined drooping 3D spiral twist-out coils!
    bouncyAfro = true;
    const hatScale = isDomeHat ? 0.80 : 1.0;
    const s = Math.min(1.20, volMul) * hatScale;
    crown.appendVolumeShell(skull, {
      baseOffset: 0.034,
      topLift: 0.028,
      sideSwell: 0.024,
      backSwell: 0.028,
      archLift: 0.16,
      fluteFreq: 18,
      fluteAmp: 0.008,
      aoFloor: 0.58,
      aoCrown: 0.98,
      seed: seedRoot,
    });
    const cCenter = new THREE.Vector3(0, 0.145 * hatScale, -0.08 * hatScale);
    const rx = 0.49 * s;
    const ry = 0.455 * s;
    const rz = 0.475 * s;
    crest.pivot.copy(cCenter);
    crest.appendAfroCloud(cCenter, {
      rx: rx * 0.94,
      ry: ry * 0.94,
      rz: rz * 0.94,
      segU: 44,
      segV: 26,
      lobeAmp: 0.042,
      lobeFreq: 4.4,
      aoFloor: 0.58,
      aoCrown: 1.08,
      seed: seedRoot + 61,
      uvScale: 3.2,
    });
    addScallopedCurlLayer(crest, cCenter, rx * 0.96, ry * 0.96, rz * 0.96, isDomeHat ? 64 : 138, 0.086 * s, 0.066 * s, seedRoot + 200, {
      skipFrontFace: true,
      faceMinNy: 0.22,
      faceMinNz: 0.26,
      minNy: -0.78,
      twistLobes: 4,
      aoFloor: 0.68,
      aoCrown: 1.10,
    });
    // Signature drooping 3D twist-out coils bursting outward around crown, sides & back!
    addTwistOutLayer(crest, cCenter, rx, ry, rz, isDomeHat ? 36 : 74, s, seedRoot + 333);
    if (!isDomeHat) {
      addHairlineCurlRing(crest, skull, s, seedRoot + 610, 17, 1.05);
      addEdgeLayingHair(bangC, skull, volMul, seedRoot + 700);
    }
    backAmp = 0.30;
  } else if (hairId === 'pineapple_fro') {
    // PINEAPPLE CURLS — High gathered natural crown erupting forward into a lush fountain of bouncy curl puffs!
    bouncyAfro = true;
    const s = Math.min(1.18, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.030,
      topLift: 0.028,
      sideSwell: 0.018,
      backSwell: 0.022,
      archLift: 0.18,
      fluteFreq: 26,
      fluteAmp: 0.006,
      aoFloor: 0.62,
      aoCrown: 1.04,
      seed: seedRoot,
    });
    const anchor = new THREE.Vector3(0, 0.36, 0.08);
    crest.pivot.copy(anchor);
    tiePositions.push({ pos: new THREE.Vector3(0, 0, 0), rot: new THREE.Euler(Math.PI / 2 + 0.34, 0, 0), scale: 1.38, bone: 'crest' });
    addGatheredCrown(crown, skull, anchor, 28, volMul * 1.02, seedRoot);
    const pr = 0.29 * s;
    const fCenter = anchor.clone().add(new THREE.Vector3(0, pr * 0.52, 0.11));
    crest.appendAfroCloud(fCenter, {
      rx: pr * 1.18,
      ry: pr * 0.86,
      rz: pr * 1.24,
      segU: 36,
      segV: 24,
      lobeAmp: 0.038,
      lobeFreq: 4.8,
      aoFloor: 0.64,
      aoCrown: 1.08,
      seed: seedRoot + 73,
      uvScale: 3.0,
    });
    addScallopedCurlLayer(crest, fCenter, pr * 1.18, pr * 0.86, pr * 1.24, 142, 0.060 * s, 0.046 * s, seedRoot + 411, {
      minNy: -0.65,
      twistLobes: 5,
      aoFloor: 0.70,
      aoCrown: 1.10,
    });
    if (!isDomeHat) {
      addHairlineCurlRing(crest, skull, s, seedRoot + 660, 15, 0.72);
      addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    }
    backAmp = 0.24;
  } else if (hairId === 'cornrow_fro') {
    // CORNROW CROWN FRO — 11 crisp raised parallel cornrows sweeping smoothly back into a plush round puff!
    bouncyAfro = true;
    const s = Math.min(1.18, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.022,
      topLift: 0.020,
      sideSwell: 0.014,
      backSwell: 0.020,
      archLift: 0.20,
      fluteFreq: 11,
      fluteAmp: 0.010,
      aoFloor: 0.48,
      aoCrown: 0.98,
      seed: seedRoot,
    });
    const rowCount = 11;
    for (let i = 0; i < rowCount; i++) {
      const u = (i / (rowCount - 1)) * 2 - 1;
      const pts: THREE.Vector3[] = [];
      for (let sIdx = 0; sIdx <= 18; sIdx++) {
        const t = sIdx / 18;
        const az = u * (0.98 - t * 0.36);
        const phi = 0.72 - t * 0.62 + Math.abs(u) * 0.16;
        pts.push(sampleSkull(Math.sin(phi) * Math.sin(az), Math.cos(phi), Math.sin(phi) * Math.cos(az), 0.036 + Math.sin(t * Math.PI * 10) * 0.007, skull, new THREE.Vector3()));
      }
      crown.appendRibbon(pts, {
        baseW: 0.030 * volMul,
        tipW: 0.022 * volMul,
        thickness: 0.72,
        profile: 'braid',
        tubularSegs: 28,
        radialSegs: 8,
        seed: seedRoot + i * 23,
        rootAO: 0.50,
        tipGlow: 1.12,
        grooveDark: 0.44,
      });
    }
    const froCenter = new THREE.Vector3(0, 0.20, -0.34 * hBZ);
    const pr = 0.34 * s;
    crest.pivot.set(0, 0.20, -0.26 * hBZ);
    crest.appendAfroCloud(froCenter, {
      rx: pr * 1.12,
      ry: pr * 1.00,
      rz: pr * 0.94,
      lobeAmp: 0.034,
      lobeFreq: 4.5,
      aoFloor: 0.64,
      aoCrown: 1.08,
      seed: seedRoot + 88,
      uvScale: 3.0,
    });
    addScallopedCurlLayer(crest, froCenter, pr * 1.12, pr * 1.00, pr * 0.94, 144, 0.056 * s, 0.042 * s, seedRoot + 550, {
      minNy: -0.92,
      twistLobes: 5,
      aoFloor: 0.70,
      aoCrown: 1.10,
    });
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    backAmp = 0.44;
  } else if (hairId === 'bantu_knots') {
    // BANTU KNOTS — Smooth parted crown + 9 bold plump beehive spiral knots + delicate baby edges!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.022,
      topLift: 0.020,
      sideSwell: 0.012,
      backSwell: 0.016,
      archLift: 0.22,
      fluteFreq: 16,
      fluteAmp: 0.006,
      aoFloor: 0.48,
      aoCrown: 0.96,
      seed: seedRoot,
    });
    const knotDirs: [number, number, number][] = [
      [0.0, 0.96, 0.22],
      [-0.56, 0.80, 0.20],
      [0.56, 0.80, 0.20],
      [-0.86, 0.46, -0.18],
      [0.86, 0.46, -0.18],
      [0.0, 0.78, -0.60],
      [-0.58, 0.44, -0.68],
      [0.58, 0.44, -0.68],
      [0.0, 0.20, -0.96],
    ];
    for (let ki = 0; ki < knotDirs.length; ki++) {
      const [kx, ky, kz] = knotDirs[ki];
      const root = sampleSkull(kx, ky, kz, 0.014, skull, new THREE.Vector3());
      const norm = sampleSkullNormal(kx, ky, kz, skull, new THREE.Vector3());
      crown.appendCoilyKnot(root, norm, 0.088 * volMul, 0.125 * volMul, seedRoot + ki * 31);
    }
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    backAmp = 0.18;
  } else if (hairId === 'locs_full' || hairId === 'box_braids') {
    // FULL LOCS & FULL BOX BRAIDS — Lush parted crown + 2 rich overlapping tiers (46 full-head strands!)
    const isBox = hairId === 'box_braids';
    crown.appendVolumeShell(skull, {
      baseOffset: 0.044,
      topLift: 0.048,
      sideSwell: 0.036,
      backSwell: 0.046,
      archLift: 0.12,
      backDrop: 0.16,
      fluteFreq: isBox ? 22 : 18,
      fluteAmp: 0.014,
      partX: 0,
      aoFloor: 0.54,
      aoCrown: 1.06,
      seed: seedRoot,
    });
    const tiers = [
      { count: 26, endY: -0.62, lift: 0.042, flare: 0.085, w: isBox ? 0.042 : 0.048, ao: 0.48 },
      { count: 20, endY: -0.44, lift: 0.068, flare: 0.115, w: isBox ? 0.038 : 0.044, ao: 0.56 },
    ];
    for (let ti = 0; ti < tiers.length; ti++) {
      const tr = tiers[ti];
      for (let i = 0; i < tr.count; i++) {
        const t = i / (tr.count - 1);
        const az = THREE.MathUtils.lerp(0.60, Math.PI * 2 - 0.60, t);
        const isSideL = az > 0.56 && az < 1.72;
        const isSideR = az > Math.PI * 2 - 1.72 && az < Math.PI * 2 - 0.56;
        const bucket = isSideL ? sideR : isSideR ? sideL : back;
        const seed = seedRoot + ti * 200 + i * 27;
        const localEndY = tr.endY + hRange(seed, 3, -0.09, 0.07);
        const pts = buildCrownFlowCurve(
          skull,
          0,
          -0.01,
          az,
          localEndY,
          tr.lift + (i % 2) * 0.012,
          0,
          isBox ? 0.014 : 0.022,
          isBox ? 4.2 : 5.5,
          seed * 0.7,
          18,
          tr.flare
        );
        bucket.appendRibbon(pts, {
          baseW: tr.w * volMul,
          tipW: (isBox ? 0.018 : 0.026) * volMul,
          thickness: isBox ? 0.74 : 0.80,
          profile: isBox ? 'braid' : 'coil',
          bluntTip: !isBox,
          tubularSegs: 26,
          radialSegs: 9,
          outwardHint: new THREE.Vector3(Math.sin(az), 0.2, Math.cos(az)).normalize(),
          seed,
          rootAO: tr.ao,
          tipGlow: 1.14,
          grooveDark: 0.40,
        });
      }
    }
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    backAmp = 0.92;
  } else if (hairId === 'frohawk') {
    // COILY FROHAWK — Crisp faded sides with a dramatic arching ridge of plush bouncing curls down the center!
    bouncyAfro = true;
    const s = Math.min(1.18, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.014,
      topLift: 0.022,
      sideSwell: 0.004,
      backSwell: 0.008,
      archLift: 0.25,
      backDrop: 0.02,
      fluteFreq: 34,
      fluteAmp: 0.003,
      aoFloor: 0.58,
      aoCrown: 0.94,
      seed: seedRoot,
    });
    crest.pivot.set(0, 0.30, -0.02 * hBZ);
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const u = i / (segs - 1);
      const phi = THREE.MathUtils.lerp(0.62, 2.08, u);
      const zSign = Math.cos(phi);
      const root = sampleSkull(0, Math.sin(phi), zSign, 0.026, skull, new THREE.Vector3());
      const norm = new THREE.Vector3(0, Math.sin(phi), zSign).normalize();
      const pr = (0.145 + Math.sin(u * Math.PI) * 0.055) * s;
      const pc = root.clone().addScaledVector(norm, pr * 0.56);
      crest.appendAfroCloud(pc, {
        rx: pr * 0.92,
        ry: pr * 1.04,
        rz: pr * 1.05,
        segU: 26,
        segV: 18,
        lobeAmp: 0.032,
        lobeFreq: 5.0,
        aoFloor: 0.64,
        aoCrown: 1.08,
        seed: seedRoot + i * 29,
        uvScale: 2.2,
      });
      addScallopedCurlLayer(crest, pc, pr * 0.92, pr * 1.04, pr * 1.05, 46, 0.042 * s, 0.034 * s, seedRoot + 300 + i * 53, {
        minNy: -0.75,
        twistLobes: 5,
        aoFloor: 0.70,
        aoCrown: 1.10,
      });
    }
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul * 0.88, seedRoot + 900);
    backAmp = 0.22;
  } else if (hairId === 'half_up_afro') {
    // HALF-UP AFRO PUFF — Lush natural curl cloud below + joyful bouncing top puff tied with a scrunchie!
    bouncyAfro = true;
    const hatScale = isDomeHat ? 0.80 : 1.0;
    const s = Math.min(1.18, volMul) * hatScale;
    crown.appendVolumeShell(skull, {
      baseOffset: 0.032,
      topLift: 0.028,
      sideSwell: 0.024,
      backSwell: 0.028,
      archLift: 0.16,
      backDrop: 0.14,
      fluteFreq: 20,
      fluteAmp: 0.008,
      aoFloor: 0.60,
      aoCrown: 0.98,
      seed: seedRoot,
    });
    const backHalo = new THREE.Vector3(0, 0.08 * hatScale, -0.14 * hatScale);
    back.pivot.copy(backHalo);
    back.appendAfroCloud(backHalo, {
      rx: 0.48 * s,
      ry: 0.36 * s,
      rz: 0.42 * s,
      lobeAmp: 0.036,
      lobeFreq: 5.0,
      aoFloor: 0.62,
      aoCrown: 1.06,
      seed: seedRoot + 11,
      uvScale: 2.8,
    });
    addScallopedCurlLayer(back, backHalo, 0.48 * s, 0.36 * s, 0.42 * s, isDomeHat ? 68 : 158, 0.064 * s, 0.048 * s, seedRoot + 109, {
      skipFrontFace: true,
      faceMinNy: 0.16,
      faceMinNz: 0.22,
      minNy: -0.82,
      twistLobes: 5,
      aoFloor: 0.68,
      aoCrown: 1.10,
    });
    const anchor = new THREE.Vector3(0, 0.38 * hatScale, 0.04 * hatScale);
    crest.pivot.copy(anchor);
    tiePositions.push({ pos: new THREE.Vector3(0, 0, 0), rot: new THREE.Euler(Math.PI / 2 + 0.16, 0, 0), scale: 1.24, bone: 'crest' });
    addGatheredCrown(crown, skull, anchor, 18, volMul * 0.98, seedRoot + 40);
    const pr = 0.245 * s;
    const puffC = anchor.clone().add(new THREE.Vector3(0, pr * 0.54, 0.03));
    crest.appendAfroCloud(puffC, {
      rx: pr * 1.12,
      ry: pr * 0.88,
      rz: pr * 1.06,
      segU: 34,
      segV: 22,
      lobeAmp: 0.034,
      lobeFreq: 4.8,
      aoFloor: 0.64,
      aoCrown: 1.08,
      seed: seedRoot + 71,
      uvScale: 2.6,
    });
    addScallopedCurlLayer(crest, puffC, pr * 1.12, pr * 0.88, pr * 1.06, 118, 0.046 * s, 0.036 * s, seedRoot + 511, {
      minNy: -0.82,
      twistLobes: 5,
      aoFloor: 0.70,
      aoCrown: 1.10,
    });
    if (!isDomeHat) {
      addHairlineCurlRing(crest, skull, s, seedRoot + 680, 17, 0.82);
      addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    }
    backAmp = 0.28;
  } else if (hairId === 'cornrow_puffs') {
    // CORNROW DOUBLE PUFFS — Sleek crisp braided crown cornrows leading into TWO bouncy scrunchie puffs!
    bouncyAfro = true;
    const s = Math.min(1.18, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.016,
      topLift: 0.014,
      sideSwell: 0.010,
      backSwell: 0.014,
      archLift: 0.22,
      fluteFreq: 14,
      fluteAmp: 0.005,
      partX: 0,
      aoFloor: 0.44,
      aoCrown: 0.90,
      seed: seedRoot,
    });
    for (const k of [-1, 1] as const) {
      const anchor = new THREE.Vector3(k * 0.275 * hSX, 0.31, -0.06 * hBZ);
      for (let ri = 0; ri < 5; ri++) {
        const u = ri / 4;
        const az = k * THREE.MathUtils.lerp(0.18, 1.38, u);
        const startPhi = 0.78 + u * 0.22;
        const pts = buildGatheredCrownCurve(skull, az, startPhi, anchor, 0.028);
        crown.appendRibbon(pts, {
          baseW: 0.024 * volMul,
          tipW: 0.018 * volMul,
          thickness: 0.80,
          profile: 'braid',
          tubularSegs: 20,
          radialSegs: 8,
          seed: seedRoot + (k > 0 ? 100 : 200) + ri * 17,
          rootAO: 0.48,
          tipGlow: 1.12,
          grooveDark: 0.46,
        });
      }
      const bBucket = k < 0 ? bunL : bunR;
      const bName = k < 0 ? 'bunL' : 'bunR';
      bBucket.pivot.copy(anchor);
      tiePositions.push({
        pos: new THREE.Vector3(0, 0, 0),
        rot: new THREE.Euler(Math.PI / 2, -k * 0.82, 0),
        scale: 1.16,
        bone: bName,
      });
      const pr = 0.25 * s;
      const puffCenter = anchor.clone().add(new THREE.Vector3(k * pr * 0.56, pr * 0.54, -0.02));
      bBucket.appendAfroCloud(puffCenter, {
        rx: pr,
        ry: pr * 0.96,
        rz: pr * 0.98,
        segU: 32,
        segV: 20,
        lobeAmp: 0.034,
        lobeFreq: 4.8,
        aoFloor: 0.64,
        aoCrown: 1.08,
        seed: seedRoot + (k > 0 ? 43 : 97),
        uvScale: 2.6,
      });
      addScallopedCurlLayer(bBucket, puffCenter, pr, pr * 0.96, pr * 0.98, 118, 0.048 * s, 0.036 * s, seedRoot + (k > 0 ? 401 : 601), {
        minNy: -0.94,
        twistLobes: 5,
        aoFloor: 0.70,
        aoCrown: 1.10,
      });
    }
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    backAmp = 0.20;
  } else if (hairId === 'fulani_braids') {
    // FULANI BRAIDS — Iconic central braided part, side-swept temple cornrows & beaded face-framing braids!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.018,
      topLift: 0.016,
      sideSwell: 0.012,
      backSwell: 0.016,
      archLift: 0.20,
      fluteFreq: 16,
      fluteAmp: 0.006,
      partX: 0,
      aoFloor: 0.44,
      aoCrown: 0.90,
      seed: seedRoot,
    });
    // Central scalp crown braid
    const centerPts: THREE.Vector3[] = [];
    for (let sIdx = 0; sIdx <= 18; sIdx++) {
      const t = sIdx / 18;
      const phi = THREE.MathUtils.lerp(0.68, 1.48, t);
      centerPts.push(sampleSkull(0, Math.cos(phi), Math.sin(phi) * (1 - 2 * t), 0.034, skull, new THREE.Vector3()));
    }
    crown.appendRibbon(centerPts, {
      baseW: 0.030 * volMul,
      tipW: 0.024 * volMul,
      thickness: 0.86,
      profile: 'braid',
      tubularSegs: 26,
      radialSegs: 9,
      seed: seedRoot + 7,
      rootAO: 0.52,
      tipGlow: 1.16,
      grooveDark: 0.48,
    });
    // Side-swept curved cornrows curving gracefully over the temples
    for (const k of [-1, 1] as const) {
      for (let ri = 0; ri < 4; ri++) {
        const u = ri / 3;
        const pts: THREE.Vector3[] = [];
        for (let sIdx = 0; sIdx <= 14; sIdx++) {
          const t = sIdx / 14;
          const az = k * THREE.MathUtils.lerp(0.28 + u * 0.22, 1.55 + u * 0.42, t);
          const phi = THREE.MathUtils.lerp(0.55 + u * 0.16, 1.24 + u * 0.12, t);
          pts.push(sampleSkull(Math.sin(phi) * Math.sin(az), Math.cos(phi), Math.sin(phi) * Math.cos(az), 0.030, skull, new THREE.Vector3()));
        }
        crown.appendRibbon(pts, {
          baseW: 0.026 * volMul,
          tipW: 0.020 * volMul,
          thickness: 0.82,
          profile: 'braid',
          tubularSegs: 22,
          radialSegs: 8,
          seed: seedRoot + (k > 0 ? 50 : 120) + ri * 13,
          rootAO: 0.48,
          tipGlow: 1.12,
        });
      }
      // Face-framing front Fulani braid dropping along each cheek
      const cheekRoot = sampleSkull(k * 0.84, 0.24, 0.48, 0.038, skull, new THREE.Vector3());
      const fPts = [
        cheekRoot.clone(),
        cheekRoot.clone().add(new THREE.Vector3(k * 0.04, -0.22, 0.04)),
        cheekRoot.clone().add(new THREE.Vector3(k * 0.05, -0.46, 0.06)),
        cheekRoot.clone().add(new THREE.Vector3(k * 0.02, -0.66, 0.05)),
      ];
      (k < 0 ? tailL : tailR).appendRibbon(fPts, {
        baseW: 0.028 * volMul,
        tipW: 0.015 * volMul,
        thickness: 0.84,
        profile: 'braid',
        tubularSegs: 22,
        radialSegs: 8,
        seed: seedRoot + 300 + k * 19,
        rootAO: 0.56,
        tipGlow: 1.18,
      });
    }
    // Lush flowing back braids
    for (let i = 0; i < 15; i++) {
      const u = (i / 14) * 2 - 1;
      const root = sampleSkull(u * 0.72, -0.10, -0.78, 0.032, skull, new THREE.Vector3());
      const len = 0.66 + hRange(seedRoot + i * 19, 2, -0.06, 0.10);
      const pts: THREE.Vector3[] = [];
      for (let sIdx = 0; sIdx <= 12; sIdx++) {
        const t = sIdx / 12;
        pts.push(new THREE.Vector3(root.x + u * t * 0.06, root.y - t * len, root.z - t * 0.07));
      }
      back.appendRibbon(pts, {
        baseW: 0.028 * volMul,
        tipW: 0.014 * volMul,
        thickness: 0.82,
        profile: 'braid',
        tubularSegs: 22,
        radialSegs: 8,
        seed: seedRoot + 500 + i * 23,
        rootAO: 0.54,
        tipGlow: 1.14,
      });
    }
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul * 0.92, seedRoot + 900);
    backAmp = 0.86;
    tailAmp = 0.82;
  } else if (hairId === 'butterfly_locs') {
    // BUTTERFLY LOCS — Chunky plush textured distressed boho locs with generous soft wave volume!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.048,
      topLift: 0.056,
      sideSwell: 0.046,
      backSwell: 0.054,
      archLift: 0.12,
      backDrop: 0.18,
      fluteFreq: 18,
      fluteAmp: 0.016,
      partX: 0,
      aoFloor: 0.52,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    const tiers = [
      { count: 24, endY: -0.66, lift: 0.048, flare: 0.105, w: 0.058, ao: 0.48 },
      { count: 18, endY: -0.46, lift: 0.078, flare: 0.135, w: 0.052, ao: 0.56 },
    ];
    for (let ti = 0; ti < tiers.length; ti++) {
      const tr = tiers[ti];
      for (let i = 0; i < tr.count; i++) {
        const t = i / (tr.count - 1);
        const az = THREE.MathUtils.lerp(0.56, Math.PI * 2 - 0.56, t);
        const isSideL = az > 0.54 && az < 1.72;
        const isSideR = az > Math.PI * 2 - 1.72 && az < Math.PI * 2 - 0.54;
        const bucket = isSideL ? sideR : isSideR ? sideL : back;
        const seed = seedRoot + ti * 250 + i * 31;
        const localEndY = tr.endY + hRange(seed, 3, -0.09, 0.08);
        const pts = buildCrownFlowCurve(
          skull,
          0,
          -0.01,
          az,
          localEndY,
          tr.lift + (i % 2) * 0.016,
          0,
          0.036,
          6.8,
          seed * 0.8,
          20,
          tr.flare
        );
        bucket.appendRibbon(pts, {
          baseW: tr.w * volMul,
          tipW: 0.032 * volMul,
          thickness: 0.86,
          profile: 'coil',
          bluntTip: true,
          midSwell: 1.18,
          tubularSegs: 28,
          radialSegs: 9,
          outwardHint: new THREE.Vector3(Math.sin(az), 0.22, Math.cos(az)).normalize(),
          seed,
          rootAO: tr.ao,
          tipGlow: 1.16,
          grooveDark: 0.36,
        });
      }
    }
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul, seedRoot + 900);
    backAmp = 0.90;
  } else if (hairId === 'cornrows_long') {
    // BRAIDED CORNROWS (matches Cornrows / Braided Rows busts in reference sheet!)
    // Deep crisp parted rows sweeping straight back over scalp into long cascading hanging braids!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.014,
      topLift: 0.012,
      sideSwell: 0.008,
      backSwell: 0.014,
      archLift: 0.22,
      fluteFreq: 13,
      fluteAmp: 0.005,
      aoFloor: 0.42,
      aoCrown: 0.88,
      seed: seedRoot,
    });
    const rowCount = 13;
    for (let i = 0; i < rowCount; i++) {
      const u = (i / (rowCount - 1)) * 2 - 1;
      const azStart = u * 1.12;
      const scalpPts: THREE.Vector3[] = [];
      for (let sIdx = 0; sIdx <= 18; sIdx++) {
        const t = sIdx / 18;
        const az = THREE.MathUtils.lerp(azStart, Math.PI + u * 0.78, Math.pow(t, 0.92));
        const phi = THREE.MathUtils.lerp(0.76 + Math.abs(u) * 0.14, 1.38, Math.pow(t, 1.05));
        scalpPts.push(
          sampleSkull(
            Math.sin(phi) * Math.sin(az),
            Math.cos(phi),
            Math.sin(phi) * Math.cos(az),
            0.032 + Math.sin(t * Math.PI * 11) * 0.006,
            skull,
            new THREE.Vector3()
          )
        );
      }
      crown.appendRibbon(scalpPts, {
        baseW: 0.028 * volMul,
        tipW: 0.024 * volMul,
        thickness: 0.84,
        profile: 'braid',
        tubularSegs: 28,
        radialSegs: 9,
        seed: seedRoot + i * 29,
        rootAO: 0.48,
        tipGlow: 1.12,
        grooveDark: 0.48,
      });
      const root = scalpPts[scalpPts.length - 1];
      const dropLen = 0.68 + hRange(seedRoot + i * 13, 2, -0.08, 0.10) - Math.abs(u) * 0.06;
      const hangPts: THREE.Vector3[] = [];
      for (let hIdx = 0; hIdx <= 14; hIdx++) {
        const t = hIdx / 14;
        hangPts.push(
          new THREE.Vector3(
            root.x + u * t * 0.055 + Math.sin(t * Math.PI * 3.5 + i) * 0.012,
            root.y - t * dropLen,
            root.z - Math.pow(t, 0.9) * 0.065 + Math.cos(t * Math.PI * 2.5 + i) * 0.012
          )
        );
      }
      back.appendRibbon(hangPts, {
        baseW: 0.026 * volMul,
        tipW: 0.013 * volMul,
        thickness: 0.82,
        profile: 'braid',
        tubularSegs: 24,
        radialSegs: 8,
        seed: seedRoot + 400 + i * 19,
        rootAO: 0.56,
        tipGlow: 1.14,
        grooveDark: 0.46,
      });
    }
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul * 0.95, seedRoot + 900);
    backAmp = 0.88;
  } else if (hairId === 'locs_swept') {
    // SWEPT DREADLOCKS (matches Dreadlocks bust in reference sheet!) — Bold ropey locs sweeping back!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.026,
      topLift: 0.032,
      sideSwell: 0.018,
      backSwell: 0.030,
      archLift: 0.22,
      fluteFreq: 16,
      fluteAmp: 0.010,
      aoFloor: 0.46,
      aoCrown: 0.94,
      seed: seedRoot,
    });
    const locCount = 26;
    for (let i = 0; i < locCount; i++) {
      const layer = i < 14 ? 0 : 1;
      const idx = layer === 0 ? i : i - 14;
      const cnt = layer === 0 ? 14 : 12;
      const u = (idx / (cnt - 1)) * 2 - 1;
      const startAz = u * 0.96;
      const startPhi = 0.72 + Math.abs(u) * 0.14 - layer * 0.10;
      const seed = seedRoot + i * 37;
      const start = sampleSkull(
        Math.sin(startPhi) * Math.sin(startAz),
        Math.cos(startPhi),
        Math.sin(startPhi) * Math.cos(startAz),
        0.032 + layer * 0.026,
        skull,
        new THREE.Vector3()
      );
      const pts: THREE.Vector3[] = [];
      let hangAnchor: THREE.Vector3 | null = null;
      const len = 0.72 + layer * 0.08 + hRange(seed, 3, -0.06, 0.08);
      for (let sIdx = 0; sIdx <= 18; sIdx++) {
        const t = sIdx / 18;
        if (t < 0.45) {
          const uT = t / 0.45;
          const az = THREE.MathUtils.lerp(startAz, Math.PI + u * 0.92, uT);
          const phi = THREE.MathUtils.lerp(startPhi, 1.05 + layer * 0.08, uT);
          const lift = 0.045 + layer * 0.032 + Math.sin(uT * Math.PI) * 0.042;
          pts.push(sampleSkull(Math.sin(phi) * Math.sin(az), Math.cos(phi), Math.sin(phi) * Math.cos(az), lift, skull, new THREE.Vector3()));
        } else {
          if (!hangAnchor) hangAnchor = (pts[pts.length - 1] || start).clone();
          const uD = (t - 0.45) / 0.55;
          pts.push(
            new THREE.Vector3(
              hangAnchor.x + u * uD * 0.09 + Math.sin(uD * Math.PI * 3.0 + seed) * 0.018,
              hangAnchor.y - uD * len * 0.68 - Math.pow(uD, 1.3) * 0.12,
              hangAnchor.z - uD * (0.20 + layer * 0.08) + Math.cos(uD * Math.PI * 2.5 + seed) * 0.015
            )
          );
        }
      }
      back.appendRibbon(pts, {
        baseW: 0.044 * volMul,
        tipW: 0.028 * volMul,
        thickness: 0.86,
        profile: 'coil',
        bluntTip: true,
        tubularSegs: 28,
        radialSegs: 9,
        seed,
        rootAO: 0.50,
        tipGlow: 1.15,
        grooveDark: 0.42,
      });
    }
    backAmp = 0.72;
  } else if (hairId === 'curly_voluminous') {
    // VOLUMINOUS CURLS (matches Curly Voluminous / Curly Medium busts in reference sheet!)
    crown.appendVolumeShell(skull, {
      baseOffset: 0.062,
      topLift: 0.072,
      sideSwell: 0.068,
      backSwell: 0.074,
      archLift: 0.14,
      backDrop: 0.20,
      fluteFreq: 18,
      fluteAmp: 0.018,
      partX: -0.02,
      aoFloor: 0.48,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    const count = 42;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const az = THREE.MathUtils.lerp(0.46, Math.PI * 2 - 0.46, t);
      const isSideL = az > 0.46 && az < 1.72;
      const isSideR = az > Math.PI * 2 - 1.72 && az < Math.PI * 2 - 0.46;
      const bucket = isSideL ? sideR : isSideR ? sideL : back;
      const seed = seedRoot + 100 + i * 29;
      const leadPts = buildCrownFlowCurve(skull, -0.02, -0.01, az, 0.10, 0.062, 0, 0, 2, seed, 8, 0.055);
      const rRoot = leadPts[leadPts.length - 1];
      bucket.appendRibbon(leadPts, {
        baseW: 0.060 * volMul,
        tipW: 0.048 * volMul,
        thickness: 0.62,
        profile: 'ringlet',
        tubularSegs: 12,
        radialSegs: 8,
        outwardHint: new THREE.Vector3(Math.sin(az), 0.28, Math.cos(az)).normalize(),
        seed,
        rootAO: 0.48,
        tipGlow: 1.08,
      });
      const ringPts = buildHangingRingletCurve(
        rRoot,
        hRange(seed, 3, 0.56, 0.78),
        0.056 * volMul,
        0.030 * volMul,
        hRange(seed, 5, 3.6, 5.2),
        seed * 0.85,
        Math.sin(az) * 0.088,
        Math.cos(az) * 0.088,
        0.024
      );
      bucket.appendRibbon(ringPts, {
        baseW: 0.048 * volMul,
        tipW: 0.014 * volMul,
        thickness: 0.68,
        profile: 'ringlet',
        tubularSegs: 34,
        radialSegs: 9,
        seed: seed + 7,
        rootAO: 0.62,
        tipGlow: 1.18,
        grooveDark: 0.30,
      });
    }
    addCurlyDome(crown, skull, isDomeHat ? 42 : 96, false, volMul * 1.12, 0.94, seedRoot + 700);
    if (!isDomeHat) addForeheadBangs(bangC, skull, 'curly', 10, 0.10, volMul * 1.08, seedRoot + 900);
    backAmp = 0.76;
  } else if (hairId === 'curly_short') {
    // CURLY CROP (matches Curly Short bust in reference sheet!) — Lush tapered short head of bouncy curls!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.042,
      topLift: 0.056,
      sideSwell: 0.028,
      backSwell: 0.032,
      archLift: 0.18,
      backDrop: 0.08,
      fluteFreq: 20,
      fluteAmp: 0.016,
      aoFloor: 0.48,
      aoCrown: 1.06,
      seed: seedRoot,
    });
    addCurlyDome(crown, skull, isDomeHat ? 50 : 124, false, volMul * 1.06, 0.84, seedRoot + 111);
    if (!isDomeHat) addForeheadBangs(bangC, skull, 'curly', 10, 0.13, volMul * 1.04, seedRoot + 400);
    backAmp = 0.24;
  } else if (hairId === 'fade_high') {
    // HIGH CURLY FADE (matches Fade (High) bust in reference sheet!) — Crisp tapered sides + bouncy curly top!
    bouncyAfro = true;
    const s = Math.min(1.18, volMul);
    crown.appendVolumeShell(skull, {
      baseOffset: 0.012,
      topLift: 0.024,
      sideSwell: 0.004,
      backSwell: 0.006,
      archLift: 0.25,
      backDrop: 0.02,
      fluteFreq: 36,
      fluteAmp: 0.003,
      aoFloor: 0.46,
      aoCrown: 0.90,
      seed: seedRoot,
    });
    const topCenter = new THREE.Vector3(0, 0.30, 0.04);
    crest.pivot.copy(topCenter);
    crest.appendAfroCloud(topCenter, {
      rx: 0.32 * s,
      ry: 0.19 * s,
      rz: 0.35 * s,
      lobeAmp: 0.030,
      lobeFreq: 5.5,
      aoFloor: 0.48,
      aoCrown: 1.08,
      seed: seedRoot + 19,
      uvScale: 2.6,
    });
    addScallopedCurlLayer(crest, topCenter, 0.32 * s, 0.19 * s, 0.35 * s, 128, 0.048 * s, 0.040 * s, seedRoot + 205, {
      minNy: -0.22,
      twistLobes: 5,
      aoFloor: 0.56,
      aoCrown: 1.14,
    });
    if (!isDomeHat) addEdgeLayingHair(bangC, skull, volMul * 0.85, seedRoot + 900);
    backAmp = 0.14;
  } else if (hairId === 'side_braid') {
    // SIDE BRAID (matches Braided (Side) bust in reference sheet!) — Lush swept crown + thick draped shoulder braid!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.048,
      topLift: 0.056,
      sideSwell: 0.044,
      backSwell: 0.046,
      archLift: 0.14,
      backDrop: 0.16,
      fluteFreq: 20,
      fluteAmp: 0.014,
      partX: -0.10,
      aoFloor: 0.52,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    const anchor = new THREE.Vector3(0.32 * hSX, -0.02, 0.08);
    addGatheredCrown(crown, skull, anchor, 24, volMul * 1.02, seedRoot);
    const braidPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      braidPts.push(
        new THREE.Vector3(
          anchor.x + Math.sin(t * Math.PI * 0.85) * 0.065 + t * 0.03,
          anchor.y - t * 0.72,
          anchor.z + t * 0.16 + Math.sin(t * Math.PI * 2.0) * 0.018
        )
      );
    }
    tailR.pivot.copy(anchor);
    tailR.appendRibbon(braidPts, {
      baseW: 0.095 * volMul,
      tipW: 0.032 * volMul,
      thickness: 0.82,
      profile: 'braid',
      tubularSegs: 36,
      radialSegs: 11,
      seed: seedRoot + 301,
      rootAO: 0.56,
      tipGlow: 1.16,
      grooveDark: 0.44,
    });
    tiePositions.push({ pos: anchor.clone().add(new THREE.Vector3(0.03, -0.64, 0.14)), rot: new THREE.Euler(Math.PI / 2, 0, 0), scale: 0.72, bone: 'crown' });
    if (!isDomeHat) addForeheadBangs(bangC, skull, 'swept_r', 10, 0.08, volMul * 1.08, seedRoot + 600);
    tailAmp = 0.78;
    backAmp = 0.25;
  } else if (hairId === 'low_ponytail') {
    // LOW PONYTAIL (matches Ponytail (Low) bust in reference sheet!) — Soft draped crown + low nape tail!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.044,
      topLift: 0.048,
      sideSwell: 0.038,
      backSwell: 0.042,
      archLift: 0.16,
      backDrop: 0.18,
      fluteFreq: 24,
      fluteAmp: 0.012,
      partX: 0.0,
      aoFloor: 0.54,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    const tie = new THREE.Vector3(0, -0.14, -0.39 * hBZ);
    addGatheredCrown(crown, skull, tie, 28, volMul * 1.0, seedRoot);
    tiePositions.push({ pos: tie.clone(), rot: new THREE.Euler(Math.PI / 2 - 0.35, 0, 0), scale: 1.08, bone: 'crown' });
    back.pivot.copy(tie);
    for (let i = 0; i < 14; i++) {
      const u = (i / 13) * 2 - 1;
      const pts: THREE.Vector3[] = [];
      for (let sIdx = 0; sIdx <= 14; sIdx++) {
        const t = sIdx / 14;
        pts.push(
          new THREE.Vector3(
            tie.x + u * (0.02 + t * 0.09),
            tie.y - t * 0.52,
            tie.z - t * 0.12 - Math.sin(t * Math.PI) * 0.055
          )
        );
      }
      back.appendRibbon(pts, {
        baseW: 0.052 * volMul,
        tipW: 0.008 * volMul,
        thickness: 0.50,
        profile: 'lock',
        tubularSegs: 20,
        radialSegs: 8,
        seed: seedRoot + 200 + i * 19,
        rootAO: 0.52,
        tipGlow: 1.14,
      });
    }
    if (!isDomeHat) addForeheadBangs(bangC, skull, 'curtain', 10, 0.07, volMul * 1.08, seedRoot + 600);
    backAmp = 0.85;
  } else if (hairId === 'man_bun') {
    // MAN BUN (matches Man Bun bust in reference sheet!) — Swept-back textured crown + high back knot bun!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.036,
      topLift: 0.044,
      sideSwell: 0.024,
      backSwell: 0.032,
      archLift: 0.22,
      fluteFreq: 24,
      fluteAmp: 0.011,
      aoFloor: 0.50,
      aoCrown: 1.04,
      seed: seedRoot,
    });
    const tie = new THREE.Vector3(0, 0.16, -0.40 * hBZ);
    addGatheredCrown(crown, skull, tie, 28, volMul * 0.98, seedRoot);
    tiePositions.push({ pos: tie.clone(), rot: new THREE.Euler(0.32, 0, 0), scale: 0.92, bone: 'crown' });
    crest.pivot.copy(tie);
    crest.appendCoilyKnot(tie.clone().add(new THREE.Vector3(0, 0.01, -0.02)), new THREE.Vector3(0, 0.32, -0.94).normalize(), 0.135 * volMul, 0.165 * volMul, seedRoot + 77);
    backAmp = 0.20;
  } else if (hairId === 'buzz_cut') {
    // BUZZ CUT (matches Buzz Cut bust in reference sheet!) — Crisp velvety close-cropped sculpted cut!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.016,
      topLift: 0.016,
      sideSwell: 0.008,
      backSwell: 0.010,
      archLift: 0.25,
      backDrop: 0.04,
      fluteFreq: 42,
      fluteAmp: 0.002,
      aoFloor: 0.46,
      aoCrown: 0.92,
      seed: seedRoot,
    });
    backAmp = 0.04;
  } else if (hairId === 'slick_undercut') {
    // SLICKED UNDERCUT (matches Undercut (Slicked Back) bust in reference sheet!)
    crown.appendVolumeShell(skull, {
      baseOffset: 0.014,
      topLift: 0.022,
      sideSwell: 0.004,
      backSwell: 0.006,
      archLift: 0.24,
      backDrop: 0.02,
      fluteFreq: 38,
      fluteAmp: 0.003,
      aoFloor: 0.44,
      aoCrown: 0.88,
      seed: seedRoot,
    });
    const sweepCount = 19;
    for (let i = 0; i < sweepCount; i++) {
      const u = (i / (sweepCount - 1)) * 2 - 1;
      const pts: THREE.Vector3[] = [];
      for (let sIdx = 0; sIdx <= 14; sIdx++) {
        const t = sIdx / 14;
        const az = THREE.MathUtils.lerp(u * 0.56, Math.PI + u * 0.48, Math.pow(t, 0.95));
        const phi = THREE.MathUtils.lerp(0.76 + Math.abs(u) * 0.08, 0.92, t);
        const lift = 0.045 + Math.sin(t * Math.PI) * (0.095 - Math.abs(u) * 0.030);
        pts.push(sampleSkull(Math.sin(phi) * Math.sin(az), Math.cos(phi), Math.sin(phi) * Math.cos(az), lift, skull, new THREE.Vector3()));
      }
      crest.appendRibbon(pts, {
        baseW: 0.052 * volMul,
        tipW: 0.022 * volMul,
        thickness: 0.56,
        profile: 'blade',
        tubularSegs: 20,
        radialSegs: 9,
        outwardHint: new THREE.Vector3(u * 0.3, 1.0, 0).normalize(),
        seed: seedRoot + i * 23,
        rootAO: 0.52,
        tipGlow: 1.18,
      });
    }
    backAmp = 0.14;
  } else if (hairId === 'pixie_curl') {
    // REF #2: Plump curly dome volume + 112 thick tumbling 3D J/C-curl hooks spilling over brow & temples!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.056,
      topLift: 0.068,
      sideSwell: 0.044,
      backSwell: 0.048,
      archLift: 0.14,
      backDrop: 0.10,
      fluteFreq: 16,
      fluteAmp: 0.018,
      aoFloor: 0.56,
      aoCrown: 1.10,
      seed: seedRoot,
    });
    addCurlyDome(crown, skull, isDomeHat ? 48 : 112, false, volMul * 1.16, 0.96, seedRoot);
    if (!isDomeHat) {
      addForeheadBangs(bangC, skull, 'curly', 12, 0.13, volMul * 1.12, seedRoot + 300);
    }
    backAmp = 0.38;
  } else if (hairId === 'bob') {
    // REF #7: Plush rounded architectural bob — sculpted bell volume shell + 2 overlapping tiers of beveled strips!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.052,
      topLift: 0.050,
      sideSwell: 0.056,
      backSwell: 0.054,
      archLift: 0.04,
      backDrop: 0.22,
      fluteFreq: 24,
      fluteAmp: 0.011,
      aoFloor: 0.56,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    const tiers = [
      { count: 22, endY: -0.35, lift: 0.036, flare: 0.038, tuck: 0.072, w: 0.062, ao: 0.48 },
      { count: 36, endY: -0.34, lift: 0.058, flare: 0.058, tuck: 0.082, w: 0.054, ao: 0.56 },
    ];
    for (let ti = 0; ti < tiers.length; ti++) {
      const tr = tiers[ti];
      for (let i = 0; i < tr.count; i++) {
        const t = i / (tr.count - 1);
        const az = THREE.MathUtils.lerp(0.64, Math.PI * 2 - 0.64, t);
        const isSideL = az > 0.62 && az < 1.85;
        const isSideR = az > Math.PI * 2 - 1.85 && az < Math.PI * 2 - 0.62;
        const bucket = isSideL ? sideR : isSideR ? sideL : back;
        const seed = seedRoot + ti * 300 + i * 29;
        const endY = tr.endY + hRange(seed, 2, -0.012, 0.012) + (Math.cos(az) > 0.2 ? -0.02 : 0);
        const pts = buildCrownFlowCurve(
          skull,
          Math.sin(az) * 0.025,
          -0.01,
          az,
          endY,
          tr.lift + (i % 2) * 0.009,
          tr.tuck,
          0,
          2,
          seed,
          14,
          tr.flare
        );
        bucket.appendRibbon(pts, {
          baseW: tr.w * volMul * hRange(seed, 4, 0.94, 1.08),
          tipW: tr.w * 1.08 * volMul * hRange(seed, 5, 0.94, 1.08),
          thickness: 0.52,
          profile: 'bob',
          bluntTip: true,
          tubularSegs: 20,
          radialSegs: 10,
          outwardHint: new THREE.Vector3(Math.sin(az), 0.15, Math.cos(az)).normalize(),
          seed,
          rootAO: tr.ao,
          tipGlow: 1.09,
          grooveDark: 0.44,
        });
      }
    }
    if (!isDomeHat) {
      addForeheadBangs(bangC, skull, 'blunt', 13, 0.135, volMul * 1.12, seedRoot + 500);
    }
    backAmp = 0.44;
  } else if (hairId === 'long_wavy' || hairId === 'glam_waves') {
    // REF #3: Full salon mane — plush parted volume crown + lush INNER curtain tier + bold OUTER S-waves / ringlets!
    const isGlam = hairId === 'glam_waves';
    const partX = isGlam ? -0.06 : 0.0;
    const useRinglets = isCurly || isCoily;
    crown.appendVolumeShell(skull, {
      baseOffset: 0.056,
      topLift: 0.064,
      sideSwell: 0.054,
      backSwell: 0.062,
      archLift: 0.12,
      backDrop: 0.24,
      fluteFreq: 20,
      fluteAmp: 0.015,
      partX,
      aoFloor: 0.56,
      aoCrown: 1.10,
      seed: seedRoot,
    });

    // Inner lush curtain volume behind outer hero waves so hair feels super full & bouncy!
    const innerCount = 20;
    for (let i = 0; i < innerCount; i++) {
      const t = i / (innerCount - 1);
      const az = THREE.MathUtils.lerp(0.72, Math.PI * 2 - 0.72, t);
      const bucket = az > 0.65 && az < 1.72 ? sideR : az > Math.PI * 2 - 1.72 && az < Math.PI * 2 - 0.65 ? sideL : back;
      const seed = seedRoot + 100 + i * 17;
      const pts = buildCrownFlowCurve(skull, partX, -0.01, az, -0.50 - (isGlam ? 0.10 : 0.04), 0.036, 0, 0.028, 3.4, seed, 14, 0.055);
      bucket.appendRibbon(pts, {
        baseW: 0.072 * volMul,
        tipW: 0.022 * volMul,
        thickness: 0.52,
        profile: 'lock',
        tubularSegs: 20,
        radialSegs: 8,
        outwardHint: new THREE.Vector3(Math.sin(az), 0.2, Math.cos(az)).normalize(),
        seed,
        rootAO: 0.48,
        tipGlow: 1.04,
      });
    }

    const count = useRinglets ? 26 : 36;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const az = THREE.MathUtils.lerp(0.58, Math.PI * 2 - 0.58, t);
      const isSideL = az > 0.56 && az < 1.74;
      const isSideR = az > Math.PI * 2 - 1.74 && az < Math.PI * 2 - 0.56;
      const bucket = isSideL ? sideR : isSideR ? sideL : back;
      const seed = seedRoot + 400 + i * 31;
      const dropLen = (isGlam ? 0.94 : 0.86) * hRange(seed, 3, 0.88, 1.14);

      if (useRinglets) {
        const leadPts = buildCrownFlowCurve(skull, partX, -0.01, az, 0.08, 0.050, 0, 0, 2, seed, 8, 0.04);
        const rRoot = leadPts[leadPts.length - 1];
        bucket.appendRibbon(leadPts, {
          baseW: 0.058 * volMul,
          tipW: 0.048 * volMul,
          thickness: 0.56,
          profile: 'ringlet',
          tubularSegs: 12,
          radialSegs: 8,
          outwardHint: new THREE.Vector3(Math.sin(az), 0.25, Math.cos(az)).normalize(),
          seed,
          rootAO: 0.52,
          tipGlow: 1.08,
        });
        const ringPts = buildHangingRingletCurve(
          rRoot,
          dropLen * 0.80,
          0.056 * volMul,
          0.032 * volMul,
          4.2,
          seed * 0.9,
          Math.sin(az) * 0.068,
          Math.cos(az) * 0.068,
          0.028
        );
        bucket.appendRibbon(ringPts, {
          baseW: 0.048 * volMul,
          tipW: 0.010 * volMul,
          thickness: 0.62,
          profile: 'ringlet',
          tubularSegs: 34,
          radialSegs: 9,
          seed: seed + 5,
          rootAO: 0.64,
          tipGlow: 1.18,
          grooveDark: 0.28,
        });
      } else {
        const endY = -0.54 - (isGlam ? 0.14 : 0.06) + hRange(seed, 4, -0.08, 0.08);
        const pts = buildCrownFlowCurve(
          skull,
          partX,
          -0.01,
          az,
          endY,
          0.056 + (i % 2) * 0.022,
          0,
          0.044 * (isWavy ? 1.25 : 1.0),
          3.8,
          seed * 0.7,
          16,
          0.095 + (i % 2) * 0.032
        );
        bucket.appendRibbon(pts, {
          baseW: 0.066 * volMul,
          tipW: 0.011 * volMul,
          thickness: 0.52,
          profile: 'lock',
          tubularSegs: 26,
          radialSegs: 10,
          outwardHint: new THREE.Vector3(Math.sin(az), 0.2, Math.cos(az)).normalize(),
          seed,
          rootAO: 0.54,
          tipGlow: 1.16,
          grooveDark: 0.34,
        });
      }
    }
    if (!isDomeHat) {
      addForeheadBangs(
        bangC,
        skull,
        isCoily ? 'coily' : isCurly ? 'curly' : isGlam ? 'swept_r' : 'curtain',
        11,
        0.09,
        volMul * 1.12,
        seedRoot + 600
      );
    }
  } else if (hairId === 'sleek_curtain' || hairId === 'hime') {
    // REF #4: Full sculpted crown + 3 lush overlapping layered blade tiers!
    const isHime = hairId === 'hime';
    crown.appendVolumeShell(skull, {
      baseOffset: 0.050,
      topLift: 0.052,
      sideSwell: 0.048,
      backSwell: 0.052,
      archLift: isHime ? 0.06 : 0.12,
      backDrop: 0.24,
      fluteFreq: 22,
      fluteAmp: 0.011,
      partX: isHime ? null : 0.01,
      aoFloor: 0.56,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    const tiers = [
      { count: 26, endY: isHime ? -0.58 : -0.48, lift: 0.038, flare: 0.068, w: 0.068, ao: 0.50 },
      { count: 22, endY: isHime ? -0.40 : -0.32, lift: 0.062, flare: 0.095, w: 0.056, ao: 0.58 },
      { count: 16, endY: isHime ? -0.22 : -0.17, lift: 0.080, flare: 0.11, w: 0.044, ao: 0.66 },
    ];
    for (let ti = 0; ti < tiers.length; ti++) {
      const tr = tiers[ti];
      for (let i = 0; i < tr.count; i++) {
        const t = i / (tr.count - 1);
        const az = THREE.MathUtils.lerp(0.60, Math.PI * 2 - 0.60, t);
        const isSideL = az > 0.56 && az < 1.72;
        const isSideR = az > Math.PI * 2 - 1.72 && az < Math.PI * 2 - 0.56;
        const bucket = isSideL ? sideR : isSideR ? sideL : back;
        const seed = seedRoot + ti * 200 + i * 23;
        const localEndY = tr.endY + hRange(seed, 2, -0.05, 0.04);
        const pts = buildCrownFlowCurve(
          skull,
          isHime ? 0 : 0.01,
          -0.01,
          az,
          localEndY,
          tr.lift + (i % 2) * 0.011,
          isHime && (isSideL || isSideR) ? 0.035 : 0.0,
          isWavy ? 0.025 : 0.006,
          3.2,
          seed * 0.5,
          14,
          tr.flare
        );
        bucket.appendRibbon(pts, {
          baseW: tr.w * volMul,
          tipW: (isHime && (isSideL || isSideR) && ti === 2 ? 0.034 : 0.008) * volMul,
          thickness: 0.48,
          profile: isHime && (isSideL || isSideR) && ti === 2 ? 'bob' : 'blade',
          bluntTip: isHime && (isSideL || isSideR) && ti === 2,
          tubularSegs: 20,
          radialSegs: 10,
          outwardHint: new THREE.Vector3(Math.sin(az), 0.18, Math.cos(az)).normalize(),
          seed,
          rootAO: tr.ao,
          tipGlow: 1.14,
          grooveDark: 0.36,
        });
      }
    }
    if (!isDomeHat) {
      addForeheadBangs(bangC, skull, isHime ? 'blunt' : 'curtain', 12, 0.12, volMul * 1.12, seedRoot + 700);
    }
  } else if (hairId === 'ponytail' || hairId === 'idol_ponytail' || hairId === 'ribbon_halfup') {
    // REF #5: Full puffed gathered crown + plush inner tail plume + cascading lush waves/ringlets!
    const isIdol = hairId === 'idol_ponytail';
    const isHalf = hairId === 'ribbon_halfup';
    crown.appendVolumeShell(skull, {
      baseOffset: 0.044,
      topLift: 0.056,
      sideSwell: 0.034,
      backSwell: 0.042,
      archLift: 0.14,
      backDrop: isHalf ? 0.22 : 0.12,
      fluteFreq: 24,
      fluteAmp: 0.011,
      aoFloor: 0.56,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    const tieY = isIdol ? 0.30 : isHalf ? 0.18 : 0.23;
    const tieZ = (isIdol ? -0.35 : -0.39) * hBZ;
    const tiePos = new THREE.Vector3(0, tieY, tieZ);
    tiePositions.push({ pos: tiePos.clone(), rot: new THREE.Euler(0.46, 0, 0), scale: isIdol ? 1.24 : 1.08 });

    addGatheredCrown(crown, skull, tiePos, isHalf ? 26 : 38, volMul * 1.14, seedRoot);

    if (isHalf) {
      for (let i = 0; i < 22; i++) {
        const t = i / 21;
        const az = THREE.MathUtils.lerp(0.76, Math.PI * 2 - 0.76, t);
        const seed = seedRoot + 200 + i * 19;
        const pts = buildCrownFlowCurve(skull, 0, -0.02, az, -0.46 + hRange(seed, 3, -0.05, 0.05), 0.046, 0, 0.028, 3.0, seed, 12, 0.07);
        back.appendRibbon(pts, {
          baseW: 0.064 * volMul,
          tipW: 0.011 * volMul,
          thickness: 0.50,
          profile: 'lock',
          tubularSegs: 18,
          radialSegs: 9,
          outwardHint: new THREE.Vector3(Math.sin(az), 0.15, Math.cos(az)).normalize(),
          seed,
          rootAO: 0.50,
          tipGlow: 1.12,
        });
      }
    }

    const useRinglets = isIdol || isCurly || isCoily;
    const tailCount = useRinglets ? 18 : 22;
    const baseLen = (isIdol ? 0.84 : isHalf ? 0.64 : 0.74) * (isFemale ? 1.06 : 0.92);
    for (let i = 0; i < tailCount; i++) {
      const a = (i / tailCount) * Math.PI * 2;
      const ring = i < 5 ? 0.022 : i < 12 ? 0.066 : 0.114;
      const root = new THREE.Vector3(
        tiePos.x + Math.sin(a) * ring,
        tiePos.y + Math.cos(a) * ring * 0.62,
        tiePos.z - 0.032 - (i % 2) * 0.022
      );
      const seed = seedRoot + 600 + i * 29;
      if (useRinglets) {
        const drop = baseLen * hRange(seed, 2, 0.82, 1.16);
        const pts = buildHangingRingletCurve(
          root,
          drop,
          0.054 * volMul,
          0.026 * volMul,
          hRange(seed, 4, 3.4, 4.4),
          seed * 0.7,
          Math.sin(a) * 0.14,
          -0.16 - Math.max(0, Math.cos(a)) * 0.10,
          0.026
        );
        back.appendRibbon(pts, {
          baseW: 0.050 * volMul,
          tipW: 0.010 * volMul,
          thickness: 0.62,
          profile: 'ringlet',
          tubularSegs: 34,
          radialSegs: 9,
          seed,
          rootAO: 0.54,
          tipGlow: 1.16,
          grooveDark: 0.28,
        });
      } else {
        const arcOut = 0.15 + ring * 1.5;
        const drop = baseLen * hRange(seed, 3, 0.80, 1.14);
        const pts = [
          root.clone(),
          root.clone().add(new THREE.Vector3(Math.sin(a) * arcOut * 0.70, 0.06, -0.12)),
          root.clone().add(new THREE.Vector3(Math.sin(a) * arcOut, -drop * 0.35, -0.22)),
          root.clone().add(new THREE.Vector3(Math.sin(a) * arcOut * 0.88, -drop * 0.72, -0.18)),
          root.clone().add(new THREE.Vector3(Math.sin(a) * arcOut * 0.68, -drop, -0.12)),
        ];
        back.appendRibbon(pts, {
          baseW: 0.064 * volMul,
          tipW: 0.009 * volMul,
          thickness: 0.50,
          profile: isWavy ? 'lock' : 'blade',
          tubularSegs: 20,
          radialSegs: 10,
          outwardHint: new THREE.Vector3(Math.sin(a) * 0.6, 0.3, -1).normalize(),
          seed,
          rootAO: 0.54,
          tipGlow: 1.15,
        });
      }
    }

    if (!isDomeHat) {
      addForeheadBangs(
        bangC,
        skull,
        isCoily ? 'coily' : isCurly ? 'curly' : isIdol ? 'curtain' : 'airy',
        10,
        0.10,
        volMul * 1.10,
        seedRoot + 800
      );
      for (const k of [-1, 1] as const) {
        const az = k < 0 ? Math.PI * 2 - 0.70 : 0.70;
        const b = k < 0 ? sideL : sideR;
        const pts = buildCrownFlowCurve(skull, k * 0.03, 0.05, az, isIdol ? -0.20 : -0.14, 0.040, 0.028, 0.015, 2.5, seedRoot + k * 7, 10, 0.024);
        b.appendRibbon(pts, {
          baseW: 0.040 * volMul,
          tipW: 0.006 * volMul,
          thickness: 0.48,
          profile: 'blade',
          tubularSegs: 14,
          radialSegs: 8,
          outwardHint: new THREE.Vector3(k, 0.15, 0.4).normalize(),
          seed: seedRoot + (k > 0 ? 91 : 97),
          rootAO: 0.56,
          tipGlow: 1.14,
        });
      }
    }
    backAmp = 1.22;
  } else if (hairId === 'spiky' || hairId === 'quiff' || hairId === 'tousled' || hairId === 'pomp' || hairId === 'prince_part' || hairId === 'undercut') {
    // REF #6: Full sculpted anime layered crown volume + bold overlapping crest wedge blades & lively ahoge!
    const isSpiky = hairId === 'spiky';
    const isTousled = hairId === 'tousled';
    const isPomp = hairId === 'pomp';
    const isPrince = hairId === 'prince_part';
    crown.appendVolumeShell(skull, {
      baseOffset: isPomp ? 0.068 : isSpiky ? 0.062 : 0.052,
      topLift: isPomp ? 0.11 : isSpiky ? 0.088 : 0.068,
      sideSwell: hairId === 'undercut' ? 0.022 : 0.044,
      backSwell: 0.052,
      archLift: 0.14,
      backDrop: 0.14,
      fluteFreq: 18,
      fluteAmp: 0.016,
      partX: isPrince ? -0.05 : null,
      aoFloor: 0.54,
      aoCrown: 1.10,
      seed: seedRoot,
    });

    if ((isTousled || isSpiky) && (isCurly || isCoily)) {
      addCurlyDome(crown, skull, 96, isCoily, volMul * 1.14, 0.92, seedRoot);
    } else {
      addAnimeSpikeFan(
        crown,
        crest,
        skull,
        volMul * 1.18,
        isSpiky ? 1.28 : isPomp ? 1.22 : isTousled ? 1.06 : 0.88,
        seedRoot,
        !isDomeHat && (isSpiky || isTousled || isPrince)
      );
    }

    if (!isDomeHat) {
      addForeheadBangs(
        bangC,
        skull,
        isCoily ? 'coily' : isCurly ? 'curly' : isSpiky ? 'spiky' : isPomp ? 'swept_r' : isPrince ? 'swept_r' : hairId === 'undercut' ? 'swept_l' : 'airy',
        isSpiky ? 10 : 9,
        isPrince ? 0.08 : 0.12,
        volMul * 1.12,
        seedRoot + 500
      );
      for (const k of [-1, 1] as const) {
        const az = k < 0 ? Math.PI * 2 - 0.76 : 0.76;
        const b = k < 0 ? sideL : sideR;
        const pts = buildCrownFlowCurve(
          skull,
          k * 0.03,
          0.02,
          az,
          isPrince ? -0.16 : -0.08,
          0.044,
          0.044,
          0,
          2,
          seedRoot + k * 21,
          10,
          0.048
        );
        b.appendRibbon(pts, {
          baseW: 0.058 * volMul,
          tipW: 0.006 * volMul,
          thickness: 0.50,
          profile: 'blade',
          tubularSegs: 16,
          radialSegs: 9,
          outwardHint: new THREE.Vector3(k, 0.18, 0.35).normalize(),
          seed: seedRoot + (k > 0 ? 111 : 121),
          rootAO: 0.56,
          tipGlow: 1.15,
        });
      }
    }
    backAmp = 0.48;
  } else if (hairId === 'twintails' || hairId === 'twin_drills') {
    const isDrills = hairId === 'twin_drills';
    crown.appendVolumeShell(skull, {
      baseOffset: 0.048,
      topLift: 0.052,
      sideSwell: 0.038,
      backSwell: 0.044,
      archLift: 0.14,
      backDrop: 0.12,
      fluteFreq: 22,
      fluteAmp: 0.012,
      partX: 0,
      aoFloor: 0.54,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    for (const k of [-1, 1] as const) {
      const tiePos = new THREE.Vector3(k * 0.35 * hSX, isDrills ? 0.16 : 0.21, -0.06 * hBZ);
      tiePositions.push({ pos: tiePos.clone(), rot: new THREE.Euler(0, (k * Math.PI) / 2, 0), scale: 1.08 });
      const b = k < 0 ? tailL : tailR;
      const tailCount = isDrills ? 6 : 12;
      for (let i = 0; i < tailCount; i++) {
        const a = (i / tailCount) * Math.PI * 2;
        const seed = seedRoot + (k > 0 ? 400 : 100) + i * 29;
        const root = new THREE.Vector3(
          tiePos.x + k * 0.024 + Math.cos(a) * 0.038,
          tiePos.y + Math.sin(a) * 0.038,
          tiePos.z - 0.018 + Math.sin(a) * 0.036
        );
        if (isDrills || isCurly || isCoily) {
          const pts = buildHangingRingletCurve(
            root,
            (isDrills ? 0.64 : 0.70) * hRange(seed, 2, 0.88, 1.10),
            (isDrills ? 0.072 : 0.054) * volMul,
            0.020 * volMul,
            isDrills ? 4.6 : 3.8,
            seed * 0.7,
            k * (isDrills ? 0.08 : 0.16),
            -0.02,
            0.020
          );
          b.appendRibbon(pts, {
            baseW: (isDrills ? 0.064 : 0.048) * volMul,
            tipW: 0.009 * volMul,
            thickness: 0.62,
            profile: 'ringlet',
            tubularSegs: 36,
            radialSegs: 9,
            seed,
            rootAO: 0.56,
            tipGlow: 1.16,
          });
        } else {
          const drop = 0.68 * hRange(seed, 3, 0.84, 1.14);
          const pts = [
            root.clone(),
            root.clone().add(new THREE.Vector3(k * 0.12, 0.04, Math.sin(a) * 0.05)),
            root.clone().add(new THREE.Vector3(k * 0.22, -drop * 0.42, Math.sin(a) * 0.08)),
            root.clone().add(new THREE.Vector3(k * 0.26, -drop, Math.sin(a) * 0.06)),
          ];
          b.appendRibbon(pts, {
            baseW: 0.060 * volMul,
            tipW: 0.008 * volMul,
            thickness: 0.50,
            profile: 'blade',
            tubularSegs: 18,
            radialSegs: 9,
            outwardHint: new THREE.Vector3(k, 0.25, 0.1).normalize(),
            seed,
            rootAO: 0.54,
            tipGlow: 1.16,
          });
        }
      }
    }
    for (let i = 0; i < 30; i++) {
      const az = (i / 30) * Math.PI * 2;
      const sideSign = Math.sin(az) >= 0 ? 1 : -1;
      const tPos = new THREE.Vector3(sideSign * 0.35 * hSX, isDrills ? 0.16 : 0.21, -0.06 * hBZ);
      const pts = buildGatheredCrownCurve(skull, az, Math.PI * 0.48, tPos, 0.044);
      crown.appendRibbon(pts, {
        baseW: 0.052 * volMul,
        tipW: 0.030 * volMul,
        thickness: 0.48,
        profile: 'lock',
        tubularSegs: 14,
        radialSegs: 8,
        seed: seedRoot + 800 + i * 7,
      });
    }
    if (!isDomeHat) addForeheadBangs(bangC, skull, 'curtain', 10, 0.11, volMul * 1.12, seedRoot + 900);
    tailAmp = 1.24;
  } else if (hairId === 'space_buns' || hairId === 'messy_bun') {
    const isSpace = hairId === 'space_buns';
    crown.appendVolumeShell(skull, {
      baseOffset: 0.046,
      topLift: 0.050,
      sideSwell: 0.034,
      backSwell: 0.042,
      archLift: 0.14,
      backDrop: 0.12,
      fluteFreq: 22,
      fluteAmp: 0.012,
      aoFloor: 0.54,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    const buns: { pos: THREE.Vector3; bucket: StrandBucket }[] = isSpace
      ? [
          { pos: new THREE.Vector3(-0.33 * hSX, 0.42, -0.10 * hBZ), bucket: bunL },
          { pos: new THREE.Vector3(0.33 * hSX, 0.42, -0.10 * hBZ), bucket: bunR },
        ]
      : [{ pos: new THREE.Vector3(0, 0.44, -0.16 * hBZ), bucket: crest }];
    for (let bi = 0; bi < buns.length; bi++) {
      const { pos: bp, bucket: bb } = buns[bi];
      tiePositions.push({ pos: bp.clone().add(new THREE.Vector3(0, -0.075, 0)), rot: new THREE.Euler(Math.PI / 2, 0, 0), scale: isSpace ? 1.22 : 1.38 });
      const bRad = isSpace ? 0.16 * volMul : 0.21 * volMul;
      // Solid sculpted cloud core inside bun so zero gaps show!
      bb.appendAfroCloud(bp, {
        rx: bRad,
        ry: bRad * 0.90,
        rz: bRad * 0.96,
        segU: 26,
        segV: 18,
        lobeAmp: 0.075,
        lobeFreq: 5.2,
        aoFloor: 0.52,
        aoCrown: 1.14,
        seed: seedRoot + bi * 31,
        uvScale: 2.4,
      });
      const bCount = isSpace ? 22 : 30;
      for (let i = 0; i < bCount; i++) {
        const a = (i / bCount) * Math.PI * 2;
        const pts: THREE.Vector3[] = [];
        const steps = 14;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const phi = a + u * Math.PI * 2.2;
          const r = bRad * (0.58 + 0.52 * Math.sin(u * Math.PI));
          pts.push(new THREE.Vector3(bp.x + Math.cos(phi) * r, bp.y + (u - 0.5) * bRad * 1.15, bp.z + Math.sin(phi) * r));
        }
        bb.appendRibbon(pts, {
          baseW: 0.044 * volMul,
          tipW: 0.016 * volMul,
          thickness: 0.62,
          profile: 'coil',
          tubularSegs: 16,
          radialSegs: 8,
          seed: seedRoot + bi * 200 + i * 17,
          rootAO: 0.50,
          tipGlow: 1.16,
        });
      }
    }
    addGatheredCrown(crown, skull, buns[0].pos, 30, volMul * 1.12, seedRoot);
    if (!isDomeHat) addForeheadBangs(bangC, skull, 'airy', 10, 0.11, volMul * 1.10, seedRoot + 400);
    backAmp = 0.28;
  } else if (hairId === 'braids' || hairId === 'braid_crown') {
    crown.appendVolumeShell(skull, {
      baseOffset: 0.048,
      topLift: 0.052,
      sideSwell: 0.038,
      backSwell: 0.046,
      archLift: 0.14,
      backDrop: 0.16,
      fluteFreq: 20,
      fluteAmp: 0.013,
      partX: 0,
      aoFloor: 0.56,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    if (hairId === 'braid_crown') {
      const haloSegs = 28;
      for (let strand = 0; strand < 3; strand++) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= haloSegs; i++) {
          const a = (i / haloSegs) * Math.PI * 2;
          const twist = a * 7 + (strand * Math.PI * 2) / 3;
          const p = sampleSkull(Math.sin(a) * 0.90, 0.42 + Math.sin(twist) * 0.035, Math.cos(a) * 0.90, 0.068 + Math.cos(twist) * 0.016, skull, new THREE.Vector3());
          pts.push(p);
        }
        crown.appendRibbon(pts, {
          baseW: 0.044 * volMul,
          tipW: 0.044 * volMul,
          thickness: 0.68,
          profile: 'braid',
          bluntTip: true,
          tubularSegs: 48,
          radialSegs: 9,
          seed: seedRoot + strand * 19,
          rootAO: 0.62,
          tipGlow: 1.12,
        });
      }
    }
    if (hairId === 'braids') {
      for (const k of [-1, 1] as const) {
        const b = k < 0 ? tailL : tailR;
        const root = new THREE.Vector3(k * 0.35 * hSX, 0.12, 0.04);
        tiePositions.push({ pos: root.clone().add(new THREE.Vector3(k * 0.065, -0.44, 0.04)), rot: new THREE.Euler(Math.PI / 2, 0, 0), scale: 0.66 });
        for (let s = 0; s < 3; s++) {
          const pts: THREE.Vector3[] = [];
          const phase = (s * Math.PI * 2) / 3;
          for (let i = 0; i <= 26; i++) {
            const t = i / 26;
            const ang = phase + t * Math.PI * 6.5;
            const amp = THREE.MathUtils.lerp(0.042, 0.016, t) * volMul;
            pts.push(new THREE.Vector3(root.x + k * t * 0.07 + Math.cos(ang) * amp, root.y - t * 0.56, root.z + t * 0.04 + Math.sin(ang) * amp * 0.72));
          }
          b.appendRibbon(pts, {
            baseW: 0.046 * volMul,
            tipW: 0.016 * volMul,
            thickness: 0.68,
            profile: 'braid',
            tubularSegs: 30,
            radialSegs: 8,
            seed: seedRoot + k * 77 + s * 13,
            rootAO: 0.54,
            tipGlow: 1.14,
          });
        }
      }
    }
    for (let i = 0; i < 28; i++) {
      const az = (i / 28) * Math.PI * 2;
      if (Math.cos(az) > 0.65) continue;
      const pts = buildCrownFlowCurve(skull, 0, -0.01, az, -0.14, 0.046, 0.024, 0, 2, seedRoot + i, 10, 0.026);
      crown.appendRibbon(pts, {
        baseW: 0.058 * volMul,
        tipW: 0.020 * volMul,
        thickness: 0.48,
        profile: 'lock',
        tubularSegs: 14,
        radialSegs: 8,
        seed: seedRoot + 300 + i,
      });
    }
    if (!isDomeHat) addForeheadBangs(bangC, skull, 'curtain', 10, 0.11, volMul * 1.10, seedRoot + 500);
    tailAmp = 0.90;
  } else {
    // curtains — Full lush parted flowing curtain mane!
    crown.appendVolumeShell(skull, {
      baseOffset: 0.052,
      topLift: 0.056,
      sideSwell: 0.048,
      backSwell: 0.052,
      archLift: 0.12,
      backDrop: 0.18,
      fluteFreq: 22,
      fluteAmp: 0.014,
      partX: 0,
      aoFloor: 0.56,
      aoCrown: 1.08,
      seed: seedRoot,
    });
    const count = 32;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const az = THREE.MathUtils.lerp(0.64, Math.PI * 2 - 0.64, t);
      const isSideL = az > 0.62 && az < 1.85;
      const isSideR = az > Math.PI * 2 - 1.85 && az < Math.PI * 2 - 0.62;
      const bucket = isSideL ? sideR : isSideR ? sideL : back;
      const seed = seedRoot + i * 21;
      const pts = buildCrownFlowCurve(skull, 0.0, -0.01, az, -0.26 + hRange(seed, 2, -0.05, 0.04), 0.050 + (i % 2) * 0.012, 0.050, isWavy ? 0.024 : 0.0, 2.8, seed, 12, 0.054);
      bucket.appendRibbon(pts, {
        baseW: 0.064 * volMul,
        tipW: 0.009 * volMul,
        thickness: 0.50,
        profile: isFeathered ? 'blade' : 'lock',
        tubularSegs: 18,
        radialSegs: 9,
        outwardHint: new THREE.Vector3(Math.sin(az), 0.2, Math.cos(az)).normalize(),
        seed,
        rootAO: 0.54,
        tipGlow: 1.14,
      });
    }
    if (!isDomeHat) addForeheadBangs(bangC, skull, 'curtain', 11, 0.08, volMul * 1.12, seedRoot + 600);
  }

  // Optional braided crown accents when player explicitly selects braided texture on non-afro styles
  const isAfroStyle =
    hairId === 'signature_afro' ||
    hairId === 'fluffy_afro' ||
    hairId === 'afro_puffs' ||
    hairId === 'afro_puff_high' ||
    hairId === 'triple_puffs' ||
    hairId === 'heart_afro' ||
    hairId === 'tapered_fro' ||
    hairId === 'hi_top_fade' ||
    hairId === 'twist_out' ||
    hairId === 'pineapple_fro' ||
    hairId === 'cornrow_fro' ||
    hairId === 'cornrows_long' ||
    hairId === 'bantu_knots' ||
    hairId === 'locs_full' ||
    hairId === 'locs_swept' ||
    hairId === 'box_braids' ||
    hairId === 'frohawk' ||
    hairId === 'half_up_afro' ||
    hairId === 'cornrow_puffs' ||
    hairId === 'fulani_braids' ||
    hairId === 'butterfly_locs' ||
    hairId === 'fade_high' ||
    hairId === 'side_braid' ||
    hairId === 'buzz_cut' ||
    hairId === 'slick_undercut';
  if (isBraided && hairId !== 'braids' && hairId !== 'braid_crown' && !isAfroStyle && !isDomeHat) {
    for (const k of [-1, 1] as const) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const a = Math.PI * 0.15 + t * Math.PI * 0.72;
        pts.push(sampleSkull(k * Math.sin(a) * 0.88, 0.44 - t * 0.22, Math.cos(a) * 0.88, 0.072, skull, new THREE.Vector3()));
      }
      crown.appendRibbon(pts, {
        baseW: 0.036 * volMul,
        tipW: 0.022 * volMul,
        thickness: 0.66,
        profile: 'braid',
        tubularSegs: 24,
        radialSegs: 8,
        seed: seedRoot + 999 + k * 7,
      });
    }
  }

  const result: HairGroomResult = {
    crown: crown.toBucketGeo(),
    bangC: bangC.toBucketGeo(),
    sideL: sideL.toBucketGeo(),
    sideR: sideR.toBucketGeo(),
    back: back.toBucketGeo(),
    tailL: tailL.toBucketGeo(),
    tailR: tailR.toBucketGeo(),
    bunL: bunL.toBucketGeo(),
    bunR: bunR.toBucketGeo(),
    crest: crest.toBucketGeo(),
    tiePositions,
    backAmp,
    tailAmp,
    bouncyAfro,
  };

  if (_groomCache.size >= MAX_GROOM_CACHE) {
    const oldestKey = _groomCache.keys().next().value;
    if (oldestKey) {
      const old = _groomCache.get(oldestKey);
      if (old) {
        old.crown?.geo.dispose();
        old.bangL?.geo.dispose();
        old.bangC?.geo.dispose();
        old.bangR?.geo.dispose();
        old.sideL?.geo.dispose();
        old.sideR?.geo.dispose();
        old.back?.geo.dispose();
        old.tailL?.geo.dispose();
        old.tailR?.geo.dispose();
        old.bunL?.geo.dispose();
        old.bunR?.geo.dispose();
        old.crest?.geo.dispose();
      }
      _groomCache.delete(oldestKey);
    }
  }
  _groomCache.set(key, result);
  return result;
}
