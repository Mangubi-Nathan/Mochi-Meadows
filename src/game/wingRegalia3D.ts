/**
 * Mochi Meadows 2 — Articulated 3D Wing Transformation Outfits & Lore Accessories Builder
 * Builds 12 bespoke lore-authentic outfits + matching head, shoulder, arm, waist, leg & ankle
 * accessories tailored to each wing type, using exact torso/limb/head profiles so every
 * piece fits snugly across all species, body types, and chonk/breathing scales.
 *
 * Male forms feature full tailored silhouettes with articulated upper sleeves & layered
 * pauldrons, sculpted pectoral cuirasses / V-front lapels, curved double-sided coat-tails
 * & armored hip tassets, true front-to-back diagonal baldrics, double-buckle belts, fitted
 * trousers/cuisses, sculpted knee poleyns, and cuffed tall boots/shin greaves.
 */

import * as THREE from 'three';
import { MerfolkForm, getWingOutfitDef } from './constants';

export interface WingRegaliaParts {
  torsoGroup: THREE.Group;
  sleeveL: THREE.Group;
  sleeveR: THREE.Group;
  bracerL: THREE.Group;
  bracerR: THREE.Group;
  thighL: THREE.Group;
  thighR: THREE.Group;
  greaveL: THREE.Group;
  greaveR: THREE.Group;
  headAccGroup: THREE.Group;
  floatingParts: {
    halo?: THREE.Object3D;
    orbitRing?: THREE.Object3D;
    crystalRing?: THREE.Object3D;
    shoulderShards?: THREE.Object3D[];
    nimbusCrown?: THREE.Object3D;
  };
  outfitMat1: THREE.MeshPhysicalMaterial;
  outfitMat2: THREE.MeshStandardMaterial;
  underMat: THREE.MeshStandardMaterial;
  plateMat: THREE.MeshPhysicalMaterial;
  liningMat: THREE.MeshStandardMaterial;
  sheerMat: THREE.MeshPhysicalMaterial;
  glowMat: THREE.MeshStandardMaterial;
  fluffMat: THREE.MeshStandardMaterial;
  ownedGeos: THREE.BufferGeometry[];
  lastBuildKey: string;
}

function trackGeo<T extends THREE.BufferGeometry>(parts: WingRegaliaParts, geo: T): T {
  parts.ownedGeos.push(geo);
  return geo;
}

function disposeDynamicGeos(parts: WingRegaliaParts): void {
  for (const g of parts.ownedGeos) {
    g.dispose();
  }
  parts.ownedGeos = [];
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

function createEllipticalBandGeo(rx: number, rz: number, tube: number, segs = 32): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * rx, 0, Math.sin(a) * rz));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(curve, segs, tube, 8, true);
}

function createContouredBodiceGeo(
  yMin: number,
  yMax: number,
  offset: number,
  fit: TorsoFitSpec,
  steps = 14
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

/**
 * Generates a curved 3D shell panel wrapping around an elliptical waist arc from
 * [thetaStart, thetaEnd] (theta = 0 is +Z front, PI/2 is +X right, PI is -Z back)
 * and draping downward with outward flare and optional hem point/swallowtail notch.
 */
function createCurvedPanelGeo(
  rxTop: number,
  rzTop: number,
  yTop: number,
  length: number,
  thetaStart: number,
  thetaEnd: number,
  opts: {
    flare?: number;
    taperBottom?: number;
    pointDrop?: number;
    notchDepth?: number;
    uSegs?: number;
    vSegs?: number;
    thickness?: number;
  } = {}
): THREE.BufferGeometry {
  const flare = opts.flare ?? 0.28;
  const taperBottom = opts.taperBottom ?? 1.08;
  const pointDrop = opts.pointDrop ?? 0.0;
  const notchDepth = opts.notchDepth ?? 0.0;
  const uSegs = opts.uSegs ?? 10;
  const vSegs = opts.vSegs ?? 8;
  const halfT = (opts.thickness ?? 0.012) * 0.5;

  const evalPt = (u: number, v: number, radialOff: number): THREE.Vector3 => {
    const mid = (thetaStart + thetaEnd) * 0.5;
    const halfSpan = (thetaEnd - thetaStart) * 0.5 * THREE.MathUtils.lerp(1.0, taperBottom, v);
    const th = mid + (u - 0.5) * 2 * halfSpan;
    const c = Math.abs(u - 0.5) * 2; // 0 center, 1 edge
    const edgeDrop = pointDrop * (1 - c * c) * v;
    const swallowCut = notchDepth > 0 ? notchDepth * Math.max(0, 1 - c * 1.65) * Math.pow(v, 1.8) : 0;
    const f = 1 + flare * (0.45 * v + 0.55 * v * v);
    const y = yTop - length * v - edgeDrop + swallowCut;
    const x = Math.sin(th) * (rxTop * f + radialOff);
    const z = Math.cos(th) * (rzTop * f + radialOff);
    return new THREE.Vector3(x, y, z);
  };

  const positions: number[] = [];
  const indices: number[] = [];
  const row = uSegs + 1;
  const shellVerts = (uSegs + 1) * (vSegs + 1);

  // Outer shell (0 .. shellVerts-1) and inner shell (shellVerts .. 2*shellVerts-1)
  for (let s = 0; s < 2; s++) {
    const off = s === 0 ? halfT : -halfT;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      for (let iu = 0; iu <= uSegs; iu++) {
        const u = iu / uSegs;
        const p = evalPt(u, v, off);
        positions.push(p.x, p.y, p.z);
      }
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      // Outer
      indices.push(a, c, b, b, c, d);
      // Inner
      const ai = a + shellVerts;
      const bi = b + shellVerts;
      const ci = c + shellVerts;
      const di = d + shellVerts;
      indices.push(ai, bi, ci, bi, di, ci);
    }
  }
  // Stitch bottom, left, and right edges for crisp beveled-looking solid sides
  for (let iu = 0; iu < uSegs; iu++) {
    const bo = vSegs * row + iu;
    const bi = bo + shellVerts;
    indices.push(bo, bi, bo + 1, bo + 1, bi, bi + 1);
  }
  for (let iv = 0; iv < vSegs; iv++) {
    const lo = iv * row;
    const li = lo + shellVerts;
    indices.push(lo, li, lo + row, lo + row, li, li + row);
    const ro = iv * row + uSegs;
    const ri = ro + shellVerts;
    indices.push(ro, ro + row, ri, ro + row, ri + row, ri);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a curved trim border tube following the bottom & side edges of a curved panel.
 */
function createCurvedPanelTrimGeo(
  rxTop: number,
  rzTop: number,
  yTop: number,
  length: number,
  thetaStart: number,
  thetaEnd: number,
  tube: number,
  opts: {
    flare?: number;
    taperBottom?: number;
    pointDrop?: number;
    notchDepth?: number;
    radialOut?: number;
  } = {}
): THREE.BufferGeometry {
  const flare = opts.flare ?? 0.28;
  const taperBottom = opts.taperBottom ?? 1.08;
  const pointDrop = opts.pointDrop ?? 0.0;
  const notchDepth = opts.notchDepth ?? 0.0;
  const radialOut = opts.radialOut ?? 0.008;

  const evalPt = (u: number, v: number): THREE.Vector3 => {
    const mid = (thetaStart + thetaEnd) * 0.5;
    const halfSpan = (thetaEnd - thetaStart) * 0.5 * THREE.MathUtils.lerp(1.0, taperBottom, v);
    const th = mid + (u - 0.5) * 2 * halfSpan;
    const c = Math.abs(u - 0.5) * 2;
    const edgeDrop = pointDrop * (1 - c * c) * v;
    const swallowCut = notchDepth > 0 ? notchDepth * Math.max(0, 1 - c * 1.65) * Math.pow(v, 1.8) : 0;
    const f = 1 + flare * (0.45 * v + 0.55 * v * v);
    const y = yTop - length * v - edgeDrop + swallowCut;
    return new THREE.Vector3(Math.sin(th) * (rxTop * f + radialOut), y, Math.cos(th) * (rzTop * f + radialOut));
  };

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 5; i++) pts.push(evalPt(0, i / 5));
  for (let i = 1; i <= 8; i++) pts.push(evalPt(i / 8, 1));
  for (let i = 4; i >= 0; i--) pts.push(evalPt(1, i / 5));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false), 28, tube, 6, false);
}

/**
 * Generates a solid double-walled collar ring with subtle top bevel and front V-opening.
 */
function addDoubleWalledCollar(
  parts: WingRegaliaParts,
  neckRX: number,
  neckRZ: number,
  neckY: number,
  mat: THREE.Material,
  trimMat: THREE.Material,
  height = 0.056,
  gapAngle = 0.28,
  flare = 1.12
): void {
  const segs = 28;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.99, 0.0),
    new THREE.Vector2(1.0 + (flare - 1) * 0.45, height * 0.55),
    new THREE.Vector2(flare, height),
    new THREE.Vector2(flare - 0.08, height + 0.008),
    new THREE.Vector2(0.92, height * 0.52),
    new THREE.Vector2(0.92, 0.0),
    new THREE.Vector2(0.99, 0.0),
  ];
  const geo = trackGeo(
    parts,
    new THREE.LatheGeometry(pts, segs, gapAngle, Math.PI * 2 - gapAngle * 2)
  );
  // Orient gap cleanly toward +Z front (Lathe theta=0 starts on +X -> rotate so gap centers on +Z)
  geo.rotateY(-Math.PI * 0.5);
  geo.scale(neckRX + 0.016, 1, neckRZ + 0.016);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = neckY - 0.012;
  mesh.castShadow = true;
  parts.torsoGroup.add(mesh);

  // Crisp metallic top rim pipe following the curved collar arch
  const rimPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = THREE.MathUtils.lerp(gapAngle, Math.PI * 2 - gapAngle, i / 20);
    rimPts.push(
      new THREE.Vector3(
        Math.sin(a) * (neckRX + 0.016) * (flare - 0.02),
        neckY - 0.012 + height + 0.004,
        Math.cos(a) * (neckRZ + 0.016) * (flare - 0.02)
      )
    );
  }
  const rim = new THREE.Mesh(
    trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, false), 24, 0.0075, 6, false)),
    trimMat
  );
  parts.torsoGroup.add(rim);
}

/**
 * Adds sculpted beveled pectoral cuirass plates & center sternum keel matching HUMAN_M_PROFILE.
 */
function addSculptedChestCuirass(
  parts: WingRegaliaParts,
  fit: TorsoFitSpec,
  plateMat: THREE.Material,
  trimMat: THREE.Material,
  opts: { withAbLines?: boolean; withButtons?: boolean; withKeel?: boolean } = {}
): void {
  const chestY = 0.132;
  const chestR = sampleTorsoRadius(chestY, fit);
  const rx = chestR * fit.sx;
  const rz = chestR * fit.sz;

  // Twin curved pectoral plates tucked cleanly onto the male chest
  const pecGeo = trackGeo(
    parts,
    createCurvedPanelGeo(rx + 0.018, rz + 0.02, (chestY + 0.088) * fit.sy, 0.132 * fit.sy, 0.06, 0.88, {
      flare: -0.05,
      taperBottom: 0.84,
      pointDrop: 0.016,
      uSegs: 6,
      vSegs: 5,
      thickness: 0.014,
    })
  );
  for (const k of [-1, 1]) {
    const pec = new THREE.Mesh(pecGeo, plateMat);
    pec.scale.x = k;
    pec.castShadow = true;
    parts.torsoGroup.add(pec);
  }

  // Center sternum ridge keel
  if (opts.withKeel !== false) {
    const keelPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const yL = THREE.MathUtils.lerp(-0.085, 0.215, i / 8);
      const r = sampleTorsoRadius(yL, fit) + 0.028;
      keelPts.push(new THREE.Vector3(0, yL * fit.sy, r * fit.sz));
    }
    const keel = new THREE.Mesh(
      trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(keelPts), 14, 0.009, 6, false)),
      trimMat
    );
    parts.torsoGroup.add(keel);
  }

  // Optional abdominal armor lames
  if (opts.withAbLines) {
    for (const yL of [0.022, -0.028]) {
      const r = sampleTorsoRadius(yL, fit) + 0.02;
      const lamePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const a = THREE.MathUtils.lerp(-0.62, 0.62, i / 10);
        const dip = (1 - Math.abs(a) / 0.62) * 0.012;
        lamePts.push(new THREE.Vector3(Math.sin(a) * r * fit.sx, (yL - dip) * fit.sy, Math.cos(a) * r * fit.sz));
      }
      const lame = new THREE.Mesh(
        trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lamePts), 12, 0.007, 6, false)),
        trimMat
      );
      parts.torsoGroup.add(lame);
    }
  }

  // Optional double-breasted coat/tunic brass buttons
  if (opts.withButtons) {
    const btnGeo = trackGeo(parts, new THREE.SphereGeometry(0.011, 8, 6));
    for (const yL of [0.09, 0.025, -0.04]) {
      const r = sampleTorsoRadius(yL, fit) + 0.024;
      for (const k of [-1, 1]) {
        const a = k * 0.24;
        const btn = new THREE.Mesh(btnGeo, trimMat);
        btn.position.set(Math.sin(a) * r * fit.sx, yL * fit.sy, Math.cos(a) * r * fit.sz);
        btn.scale.set(1, 1, 0.6);
        parts.torsoGroup.add(btn);
      }
    }
  }
}

/**
 * Adds crisp tailored V-front waistcoat/tailcoat lapels with inner contrast shirt & pin.
 */
function addWaistcoatLapels(
  parts: WingRegaliaParts,
  fit: TorsoFitSpec,
  lapelMat: THREE.Material,
  shirtMat: THREE.Material,
  pinMat: THREE.Material,
  withButtons = true
): void {
  // Subtle fitted inner shirt V-insert at the upper sternum
  const vGeo = trackGeo(
    parts,
    createCurvedPanelGeo(
      sampleTorsoRadius(0.21, fit) * fit.sx + 0.016,
      sampleTorsoRadius(0.21, fit) * fit.sz + 0.017,
      0.22 * fit.sy,
      0.165 * fit.sy,
      -0.32,
      0.32,
      { flare: 0.08, taperBottom: 0.14, uSegs: 6, vSegs: 4, thickness: 0.006 }
    )
  );
  parts.torsoGroup.add(new THREE.Mesh(vGeo, shirtMat));

  // Twin sweeping sculpted lapels curving from collar to waist
  for (const k of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const yL = THREE.MathUtils.lerp(0.225, -0.078, t);
      const a = k * THREE.MathUtils.lerp(0.42, 0.06, Math.pow(t, 0.78));
      const r = sampleTorsoRadius(yL, fit) + 0.022;
      pts.push(new THREE.Vector3(Math.sin(a) * r * fit.sx, yL * fit.sy, Math.cos(a) * r * fit.sz));
    }
    const lapel = new THREE.Mesh(
      trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.016, 7, false)),
      lapelMat
    );
    lapel.castShadow = true;
    parts.torsoGroup.add(lapel);
  }

  // Cravat / brooch gem at collarbase
  const pinY = 0.168;
  const pinR = sampleTorsoRadius(pinY, fit) + 0.026;
  const pin = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.026, 0)), pinMat);
  pin.position.set(0, pinY * fit.sy, pinR * fit.sz);
  pin.scale.set(0.88, 1.24, 0.5);
  parts.torsoGroup.add(pin);

  if (withButtons) {
    const btnGeo = trackGeo(parts, new THREE.SphereGeometry(0.01, 8, 6));
    for (const yL of [0.065, 0.005, -0.05]) {
      const r = sampleTorsoRadius(yL, fit) + 0.024;
      for (const k of [-1, 1]) {
        const a = k * 0.25;
        const b = new THREE.Mesh(btnGeo, parts.outfitMat2);
        b.position.set(Math.sin(a) * r * fit.sx, yL * fit.sy, Math.cos(a) * r * fit.sz);
        b.scale.set(1, 1, 0.58);
        parts.torsoGroup.add(b);
      }
    }
  }
}

/**
 * Adds a true front-to-back diagonal baldric strap wrapping cleanly over one shoulder
 * across the chest to the opposite hip, complete with a brass medallion clasp.
 */
function addCleanBaldric(
  parts: WingRegaliaParts,
  fit: TorsoFitSpec,
  sideSign: number,
  mat: THREE.Material,
  buckleMat: THREE.Material,
  tube = 0.015,
  withMedallion = true
): void {
  const pts: THREE.Vector3[] = [];
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const phi = u * Math.PI * 2; // 0 = front chest midpoint, PI/2 = shoulder peak, PI = back midpoint, 3PI/2 = hip side
    const yLocal = 0.062 + Math.sin(phi) * 0.168;
    const az = sideSign * (Math.PI * 0.5 - Math.cos(phi) * Math.PI * 0.5);
    const r = sampleTorsoRadius(yLocal, fit) + 0.022;
    pts.push(new THREE.Vector3(Math.sin(az) * r * fit.sx, yLocal * fit.sy, Math.cos(az) * r * fit.sz));
  }
  const strap = new THREE.Mesh(
    trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 40, tube, 8, true)),
    mat
  );
  strap.castShadow = true;
  parts.torsoGroup.add(strap);

  if (withMedallion) {
    const my = 0.12;
    const mr = sampleTorsoRadius(my, fit) + 0.032;
    const med = new THREE.Mesh(trackGeo(parts, new THREE.CylinderGeometry(0.026, 0.026, 0.012, 8)), buckleMat);
    med.rotation.x = Math.PI / 2;
    med.position.set(sideSign * 0.065 * fit.sx, my * fit.sy, mr * fit.sz);
    parts.torsoGroup.add(med);
  }
}

/**
 * Adds a double-layered wide male belt with beveled metallic buckle frame + hip pouch.
 */
function addDoubleBuckleBelt(
  parts: WingRegaliaParts,
  yLocal: number,
  fit: TorsoFitSpec,
  beltMat: THREE.Material,
  buckleMat: THREE.Material,
  gemMat?: THREE.Material,
  withHipPouch = false
): { rx: number; rz: number; y: number } {
  const r = sampleTorsoRadius(yLocal, fit);
  const rx = r * fit.sx + 0.019;
  const rz = r * fit.sz + 0.019;
  const y = yLocal * fit.sy;

  const mainBelt = new THREE.Mesh(trackGeo(parts, createEllipticalBandGeo(rx, rz, 0.022, 32)), beltMat);
  mainBelt.position.y = y;
  mainBelt.castShadow = true;
  parts.torsoGroup.add(mainBelt);

  // Upper & lower thin metallic piping trims framing the leather belt
  const upperTrim = new THREE.Mesh(trackGeo(parts, createEllipticalBandGeo(rx + 0.005, rz + 0.005, 0.0055, 32)), buckleMat);
  upperTrim.position.y = y + 0.019;
  parts.torsoGroup.add(upperTrim);

  // Sculpted beveled rectangular buckle frame
  const bFrame = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.072, 0.056, 0.024)), buckleMat);
  bFrame.position.set(0, y, rz + 0.017);
  parts.torsoGroup.add(bFrame);
  if (gemMat) {
    const gem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.022, 0)), gemMat);
    gem.position.set(0, y, rz + 0.032);
    gem.scale.set(0.95, 1.15, 0.5);
    parts.torsoGroup.add(gem);
  }

  // Optional tilted ranger hip pouch
  if (withHipPouch) {
    const pouch = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.048, 0.068, 0.062)), beltMat);
    pouch.position.set(rx + 0.014, y - 0.028, 0.045);
    pouch.rotation.z = 0.22;
    pouch.castShadow = true;
    parts.torsoGroup.add(pouch);
    const flap = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.054, 0.024, 0.068)), buckleMat);
    flap.position.set(rx + 0.016, y - 0.002, 0.045);
    flap.rotation.z = 0.22;
    parts.torsoGroup.add(flap);
  }
  return { rx, rz, y };
}

/**
 * Adds curved beveled split royal coat-tails wrapping naturally around the hips/back
 * (with optional contrast lining border trim & swallowtail notches).
 */
function addStructuredCoatTails(
  parts: WingRegaliaParts,
  fit: TorsoFitSpec,
  yLocal: number,
  length: number,
  mat: THREE.Material,
  trimMat: THREE.Material,
  opts: {
    backGap?: number;
    sideReach?: number;
    flare?: number;
    pointDrop?: number;
    notchDepth?: number;
    withFrontPanels?: boolean;
  } = {}
): void {
  const r = sampleTorsoRadius(yLocal, fit);
  const rx = r * fit.sx + 0.018;
  const rz = r * fit.sz + 0.018;
  const yTop = yLocal * fit.sy + 0.006;
  const backGap = opts.backGap ?? 0.1;
  const sideReach = opts.sideReach ?? 1.48;
  const panelOpts = {
    flare: opts.flare ?? 0.3,
    taperBottom: 1.12,
    pointDrop: opts.pointDrop ?? 0.045,
    notchDepth: opts.notchDepth ?? 0.0,
    uSegs: 9,
    vSegs: 8,
    thickness: 0.014,
  };

  for (const k of [-1, 1]) {
    const thA = k > 0 ? sideReach : Math.PI + backGap;
    const thB = k > 0 ? Math.PI - backGap : Math.PI * 2 - sideReach;
    const pGeo = trackGeo(parts, createCurvedPanelGeo(rx, rz, yTop, length, thA, thB, panelOpts));
    const mesh = new THREE.Mesh(pGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parts.torsoGroup.add(mesh);

    const tGeo = trackGeo(
      parts,
      createCurvedPanelTrimGeo(rx, rz, yTop, length, thA, thB, 0.007, {
        flare: panelOpts.flare,
        taperBottom: panelOpts.taperBottom,
        pointDrop: panelOpts.pointDrop,
        notchDepth: panelOpts.notchDepth,
        radialOut: 0.008,
      })
    );
    parts.torsoGroup.add(new THREE.Mesh(tGeo, trimMat));
  }

  if (opts.withFrontPanels) {
    for (const k of [-1, 1]) {
      const fA = k > 0 ? 0.24 : -1.16;
      const fB = k > 0 ? 1.16 : -0.24;
      const fGeo = trackGeo(
        parts,
        createCurvedPanelGeo(rx, rz, yTop, length * 0.66, fA, fB, {
          flare: 0.24,
          taperBottom: 1.02,
          pointDrop: 0.032,
          uSegs: 6,
          vSegs: 5,
          thickness: 0.012,
        })
      );
      const fm = new THREE.Mesh(fGeo, mat);
      fm.castShadow = true;
      parts.torsoGroup.add(fm);
      const ft = new THREE.Mesh(
        trackGeo(
          parts,
          createCurvedPanelTrimGeo(rx, rz, yTop, length * 0.66, fA, fB, 0.006, {
            flare: 0.24,
            taperBottom: 1.02,
            pointDrop: 0.032,
            radialOut: 0.007,
          })
        ),
        trimMat
      );
      parts.torsoGroup.add(ft);
    }
  }
}

/**
 * Adds multi-tier overlapping curved armored hip tassets + front & rear knightly tabards.
 */
function addArmoredHipTassets(
  parts: WingRegaliaParts,
  fit: TorsoFitSpec,
  yLocal: number,
  plateMat: THREE.Material,
  tabardMat: THREE.Material,
  trimMat: THREE.Material,
  tiers = 2,
  withFrontTabard = true
): void {
  const r = sampleTorsoRadius(yLocal, fit);
  const rx = r * fit.sx + 0.02;
  const rz = r * fit.sz + 0.02;
  const yTop = yLocal * fit.sy;

  for (let tier = 0; tier < tiers; tier++) {
    const offY = -tier * 0.068;
    const radBoost = tier * 0.01;
    for (const k of [-1, 1]) {
      const thA = k > 0 ? 0.92 : Math.PI + 0.92;
      const thB = k > 0 ? Math.PI - 0.92 : Math.PI * 2 - 0.92;
      const lameGeo = trackGeo(
        parts,
        createCurvedPanelGeo(rx + radBoost, rz + radBoost, yTop + offY, 0.095, thA, thB, {
          flare: 0.16,
          taperBottom: 1.06,
          pointDrop: 0.022,
          uSegs: 6,
          vSegs: 3,
          thickness: 0.016,
        })
      );
      const lame = new THREE.Mesh(lameGeo, tier % 2 === 0 ? plateMat : parts.underMat);
      lame.castShadow = true;
      parts.torsoGroup.add(lame);
      const rim = new THREE.Mesh(
        trackGeo(
          parts,
          createCurvedPanelTrimGeo(rx + radBoost, rz + radBoost, yTop + offY, 0.095, thA, thB, 0.0058, {
            flare: 0.16,
            taperBottom: 1.06,
            pointDrop: 0.022,
            radialOut: 0.009,
          })
        ),
        trimMat
      );
      parts.torsoGroup.add(rim);
    }
  }

  // Flowing rear war-tabard + optional front knightly tabard
  const backTab = new THREE.Mesh(
    trackGeo(
      parts,
      createCurvedPanelGeo(rx + 0.004, rz + 0.004, yTop, 0.29, Math.PI - 0.48, Math.PI + 0.48, {
        flare: 0.28,
        taperBottom: 1.04,
        pointDrop: 0.048,
        uSegs: 6,
        vSegs: 6,
        thickness: 0.012,
      })
    ),
    tabardMat
  );
  backTab.castShadow = true;
  parts.torsoGroup.add(backTab);
  parts.torsoGroup.add(
    new THREE.Mesh(
      trackGeo(
        parts,
        createCurvedPanelTrimGeo(rx + 0.004, rz + 0.004, yTop, 0.29, Math.PI - 0.48, Math.PI + 0.48, 0.0068, {
          flare: 0.28,
          taperBottom: 1.04,
          pointDrop: 0.048,
          radialOut: 0.007,
        })
      ),
      trimMat
    )
  );

  if (withFrontTabard) {
    const fTab = new THREE.Mesh(
      trackGeo(
        parts,
        createCurvedPanelGeo(rx + 0.006, rz + 0.006, yTop - 0.004, 0.255, -0.36, 0.36, {
          flare: 0.2,
          taperBottom: 0.96,
          pointDrop: 0.056,
          uSegs: 6,
          vSegs: 6,
          thickness: 0.012,
        })
      ),
      tabardMat
    );
    fTab.castShadow = true;
    parts.torsoGroup.add(fTab);
    parts.torsoGroup.add(
      new THREE.Mesh(
        trackGeo(
          parts,
          createCurvedPanelTrimGeo(rx + 0.006, rz + 0.006, yTop - 0.004, 0.255, -0.36, 0.36, 0.0068, {
            flare: 0.2,
            taperBottom: 0.96,
            pointDrop: 0.056,
            radialOut: 0.007,
          })
        ),
        trimMat
      )
    );
  }
}

/**
 * Adds a sculpted 3-tier articulated curved shoulder pauldron directly onto `sleeveL`/`sleeveR`
 * so armor moves seamlessly when the character lifts their arms, waves, or flies!
 */
function addLayeredPauldron(
  parts: WingRegaliaParts,
  sleeveGrp: THREE.Group,
  k: -1 | 1,
  plateMat: THREE.Material,
  trimMat: THREE.Material,
  accentMat?: THREE.Material,
  style: 'knight' | 'dragon' | 'sode' | 'cyber' | 'feather' | 'noble' = 'knight'
): void {
  if (style === 'sode') {
    // Layered rectangular lacquered samurai sode shoulder plates
    for (let i = 0; i < 3; i++) {
      const w = 0.088 + i * 0.006;
      const plate = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.016, 0.044, w)), i % 2 === 0 ? plateMat : parts.underMat);
      plate.position.set(k * (0.068 + i * 0.007), 0.006 - i * 0.036, 0);
      plate.rotation.z = k * 0.18;
      plate.castShadow = true;
      sleeveGrp.add(plate);
      const cord = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.02, 0.008, w + 0.008)), trimMat);
      cord.position.set(k * (0.07 + i * 0.007), -0.014 - i * 0.036, 0);
      cord.rotation.z = k * 0.18;
      sleeveGrp.add(cord);
    }
    return;
  }

  if (style === 'cyber') {
    const housing = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.095, 0.068, 0.104)), plateMat);
    housing.position.set(k * 0.034, 0.02, 0);
    housing.rotation.z = k * 0.24;
    housing.castShadow = true;
    sleeveGrp.add(housing);
    const fin = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.064, 0.016, 0.128)), accentMat || trimMat);
    fin.position.set(k * 0.068, 0.046, 0);
    fin.rotation.z = k * 0.34;
    sleeveGrp.add(fin);
    const vent = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.022, 0.014, 0.072)), parts.glowMat);
    vent.position.set(k * 0.078, 0.016, 0);
    vent.rotation.z = k * 0.24;
    sleeveGrp.add(vent);
    return;
  }

  // Curved rounded dome lames (knight / dragon / feather / noble)
  const capCount = style === 'noble' ? 1 : 2;
  for (let i = 0; i < capCount; i++) {
    const r = 0.088 + (capCount - 1 - i) * 0.008;
    const domeGeo = trackGeo(parts, new THREE.SphereGeometry(r, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const dome = new THREE.Mesh(domeGeo, i === 0 ? plateMat : parts.underMat);
    dome.position.set(k * (0.026 + i * 0.012), 0.024 - i * 0.034, 0);
    dome.scale.set(1.06, 0.86, 1.12);
    dome.rotation.z = -k * (0.58 + i * 0.22);
    dome.castShadow = true;
    sleeveGrp.add(dome);

    const rim = new THREE.Mesh(trackGeo(parts, new THREE.TorusGeometry(r * 0.98, 0.007, 6, 18)), trimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.copy(dome.position);
    rim.position.y -= 0.012;
    rim.rotation.z = dome.rotation.z;
    sleeveGrp.add(rim);
  }

  if (style === 'dragon') {
    const ridge = new THREE.Mesh(trackGeo(parts, new THREE.ConeGeometry(0.026, 0.11, 5)), trimMat);
    ridge.position.set(k * 0.056, 0.074, -0.01);
    ridge.rotation.z = -k * 0.65;
    sleeveGrp.add(ridge);
    const claw = new THREE.Mesh(trackGeo(parts, new THREE.ConeGeometry(0.016, 0.075, 4)), accentMat || parts.glowMat);
    claw.position.set(k * 0.094, 0.032, 0.02);
    claw.rotation.z = -k * 0.95;
    sleeveGrp.add(claw);
  } else if (style === 'feather') {
    const wGeo = trackGeo(parts, new THREE.ExtrudeGeometry(createTinyWingShape(1.5), { depth: 0.009, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0018, bevelSegments: 1 }));
    const wf = new THREE.Mesh(wGeo, accentMat || trimMat);
    wf.position.set(k * 0.048, 0.056, -0.012);
    wf.scale.set(k, 1, 1);
    wf.rotation.set(0.14, -k * 0.2, k * 0.34);
    sleeveGrp.add(wf);
  }
}

function createPetalShape(width: number, length: number, sharp = false): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (sharp) {
    s.bezierCurveTo(width * 0.72, -length * 0.24, width * 0.56, -length * 0.72, 0, -length);
    s.bezierCurveTo(-width * 0.56, -length * 0.72, -width * 0.72, -length * 0.24, 0, 0);
  } else {
    s.bezierCurveTo(width * 0.85, -length * 0.22, width * 0.76, -length * 0.88, 0, -length);
    s.bezierCurveTo(-width * 0.76, -length * 0.88, -width * 0.85, -length * 0.22, 0, 0);
  }
  s.closePath();
  return s;
}

function createSwallowtailShape(width: number, length: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(width * 0.8, -length * 0.12, width * 1.15, -length * 0.58, width * 0.72, -length * 0.94);
  s.quadraticCurveTo(width * 0.34, -length * 0.72, width * 0.22, -length * 1.18);
  s.quadraticCurveTo(0.02, -length * 0.76, 0, -length * 0.48);
  s.closePath();
  return s;
}

function createTinyWingShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.06 * scale, 0.04 * scale, 0.11 * scale, 0.02 * scale, 0.13 * scale, -0.02 * scale);
  s.quadraticCurveTo(0.08 * scale, -0.03 * scale, 0.09 * scale, -0.055 * scale);
  s.quadraticCurveTo(0.04 * scale, -0.05 * scale, 0, -0.03 * scale);
  s.closePath();
  return s;
}

function addBeltAndEmblem(
  parts: WingRegaliaParts,
  yLocal: number,
  fit: TorsoFitSpec,
  tube: number,
  mat: THREE.Material,
  withGem = true
): { rx: number; rz: number; y: number } {
  const r = sampleTorsoRadius(yLocal, fit);
  const rx = r * fit.sx + 0.014;
  const rz = r * fit.sz + 0.014;
  const y = yLocal * fit.sy;
  const band = new THREE.Mesh(trackGeo(parts, createEllipticalBandGeo(rx, rz, tube, 32)), mat);
  band.position.y = y;
  band.castShadow = true;
  parts.torsoGroup.add(band);

  if (withGem) {
    const gem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.031, 0)), parts.glowMat);
    gem.position.set(0, y, rz + 0.014);
    gem.scale.set(0.95, 1.18, 0.48);
    parts.torsoGroup.add(gem);
  }
  return { rx, rz, y };
}

function addPetalPeplum(
  parts: WingRegaliaParts,
  fit: TorsoFitSpec,
  yLocal: number,
  count: number,
  petalW: number,
  petalL: number,
  mat: THREE.Material,
  flareOut: number,
  sharp = false
): void {
  const r = sampleTorsoRadius(yLocal, fit);
  const rx = r * fit.sx + 0.012;
  const rz = r * fit.sz + 0.012;
  const shape = createPetalShape(petalW, petalL, sharp);
  const geo = trackGeo(
    parts,
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.0025,
      bevelSegments: 2,
    })
  );
  geo.translate(0, 0, -0.004);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const px = Math.cos(a) * rx;
    const pz = Math.sin(a) * rz;
    const p = new THREE.Mesh(geo, mat);
    p.position.set(px, yLocal * fit.sy + 0.01, pz);
    p.rotation.order = 'YXZ';
    p.rotation.y = Math.atan2(px, pz);
    p.rotation.x = flareOut;
    p.castShadow = true;
    parts.torsoGroup.add(p);
  }
}

/**
 * Generates a continuous sculpted 3D bell / pleated / scalloped skirt with real wall
 * thickness, optional sinusoidal pleat flutes, scalloped hem waves, and high-low train drop.
 */
function createFlutedSkirtGeo(
  rxTop: number,
  rzTop: number,
  yTop: number,
  length: number,
  opts: {
    flare?: number;
    pleats?: number;
    pleatAmp?: number;
    scallopAmp?: number;
    highLowDrop?: number;
    uSegs?: number;
    vSegs?: number;
    thickness?: number;
  } = {}
): THREE.BufferGeometry {
  const flare = opts.flare ?? 0.72;
  const pleats = opts.pleats ?? 10;
  const pleatAmp = opts.pleatAmp ?? 0.08;
  const scallopAmp = opts.scallopAmp ?? 0.022;
  const highLowDrop = opts.highLowDrop ?? 0.0;
  const uSegs = opts.uSegs ?? 40;
  const vSegs = opts.vSegs ?? 10;
  const halfT = (opts.thickness ?? 0.01) * 0.5;

  const evalPt = (u: number, v: number, radialOff: number): THREE.Vector3 => {
    const th = u * Math.PI * 2;
    const wave = Math.sin(th * pleats);
    const backFactor = 0.5 - 0.5 * Math.cos(th); // 0 front, 1 back
    const yDrop = (length + highLowDrop * backFactor) * v;
    const scallop = scallopAmp > 0 ? Math.abs(Math.sin(th * (pleats * 0.5))) * scallopAmp * Math.pow(v, 1.6) : 0;
    const f = 1 + flare * (0.42 * v + 0.58 * v * v);
    const pOff = wave * pleatAmp * (0.18 + 0.82 * v);
    const rx = rxTop * f * (1 + pOff) + radialOff;
    const rz = rzTop * f * (1 + pOff) + radialOff;
    return new THREE.Vector3(Math.sin(th) * rx, yTop - yDrop - scallop, Math.cos(th) * rz);
  };

  const positions: number[] = [];
  const indices: number[] = [];
  const row = uSegs + 1;
  const shellVerts = row * (vSegs + 1);

  for (let s = 0; s < 2; s++) {
    const off = s === 0 ? halfT : -halfT;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      for (let iu = 0; iu <= uSegs; iu++) {
        const u = iu / uSegs;
        const p = evalPt(u, v, off);
        positions.push(p.x, p.y, p.z);
      }
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
      const ai = a + shellVerts;
      const bi = b + shellVerts;
      const ci = c + shellVerts;
      const di = d + shellVerts;
      indices.push(ai, bi, ci, bi, di, ci);
    }
  }
  for (let iu = 0; iu < uSegs; iu++) {
    const bo = vSegs * row + iu;
    const bi = bo + shellVerts;
    indices.push(bo, bi, bo + 1, bo + 1, bi, bi + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds a delicate curved gold/contrast hem piping tube along the bottom rim of a fluted skirt.
 */
function createFlutedSkirtHemTrimGeo(
  rxTop: number,
  rzTop: number,
  yTop: number,
  length: number,
  tube: number,
  opts: {
    flare?: number;
    pleats?: number;
    pleatAmp?: number;
    scallopAmp?: number;
    highLowDrop?: number;
    segs?: number;
  } = {}
): THREE.BufferGeometry {
  const flare = opts.flare ?? 0.72;
  const pleats = opts.pleats ?? 10;
  const pleatAmp = opts.pleatAmp ?? 0.08;
  const scallopAmp = opts.scallopAmp ?? 0.022;
  const highLowDrop = opts.highLowDrop ?? 0.0;
  const segs = opts.segs ?? 48;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segs; i++) {
    const th = (i / segs) * Math.PI * 2;
    const wave = Math.sin(th * pleats);
    const backFactor = 0.5 - 0.5 * Math.cos(th);
    const yDrop = length + highLowDrop * backFactor;
    const scallop = scallopAmp > 0 ? Math.abs(Math.sin(th * (pleats * 0.5))) * scallopAmp : 0;
    const f = 1 + flare;
    const pOff = wave * pleatAmp;
    pts.push(
      new THREE.Vector3(
        Math.sin(th) * (rxTop * f * (1 + pOff) + 0.005),
        yTop - yDrop - scallop,
        Math.cos(th) * (rzTop * f * (1 + pOff) + 0.005)
      )
    );
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), segs, tube, 6, true);
}

/**
 * Adds a graceful sweetheart corset neckline piping, optional V-lacing ribs, and chest gem brooch.
 */
function addSweetheartCorsetDetail(
  parts: WingRegaliaParts,
  fit: TorsoFitSpec,
  trimMat: THREE.Material,
  accentMat: THREE.Material,
  gemMat: THREE.Material,
  opts: { withLacing?: boolean; withPendant?: boolean; gemScale?: number; neckOffset?: number } = {}
): void {
  const neckOff = opts.neckOffset ?? 0;
  const pts: THREE.Vector3[] = [];
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * Math.PI * 2;
    const front = Math.max(0, Math.cos(a));
    // Sculpted sweetheart M-arch at front bust, smooth curved scoop across the back
    const arch =
      Math.exp(-Math.pow((Math.abs(Math.sin(a)) - 0.48) / 0.25, 2)) * front * 0.022 -
      Math.exp(-Math.pow(Math.sin(a) / 0.22, 2)) * front * 0.028;
    const yL = 0.186 + neckOff + arch - (1 - front) * 0.012;
    const r = sampleTorsoRadius(yL, fit) + 0.018;
    pts.push(new THREE.Vector3(Math.sin(a) * r * fit.sx, yL * fit.sy, Math.cos(a) * r * fit.sz));
  }
  const rim = new THREE.Mesh(
    trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 36, 0.0075, 6, true)),
    trimMat
  );
  parts.torsoGroup.add(rim);

  // Subtle vertical corset princess seams curving down from bust to waist
  for (const k of [-1, 1]) {
    const sPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      const yL = THREE.MathUtils.lerp(0.18 + neckOff, -0.072, t);
      const a = k * THREE.MathUtils.lerp(0.42, 0.24, t);
      const r = sampleTorsoRadius(yL, fit) + 0.017;
      sPts.push(new THREE.Vector3(Math.sin(a) * r * fit.sx, yL * fit.sy, Math.cos(a) * r * fit.sz));
    }
    parts.torsoGroup.add(
      new THREE.Mesh(trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sPts), 14, 0.0052, 5, false)), accentMat)
    );
  }

  // Optional delicate criss-cross front corset lacing
  if (opts.withLacing) {
    for (const [y0, y1] of [
      [0.125, 0.092],
      [0.088, 0.052],
      [0.048, 0.01],
      [0.006, -0.032],
    ]) {
      const r0 = sampleTorsoRadius(y0, fit) + 0.02;
      const r1 = sampleTorsoRadius(y1, fit) + 0.02;
      for (const k of [-1, 1]) {
        const lCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(k * 0.032 * fit.sx, y0 * fit.sy, r0 * fit.sz),
          new THREE.Vector3(-k * 0.032 * fit.sx, y1 * fit.sy, r1 * fit.sz),
        ]);
        parts.torsoGroup.add(
          new THREE.Mesh(trackGeo(parts, new THREE.TubeGeometry(lCurve, 4, 0.004, 5, false)), trimMat)
        );
      }
    }
  }

  // Center sweetheart gem brooch / pendant
  const sc = opts.gemScale ?? 1.0;
  const gemY = 0.146 + neckOff * 0.6;
  const gemR = sampleTorsoRadius(gemY, fit) + 0.024;
  const gem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.028 * sc, 0)), gemMat);
  gem.position.set(0, gemY * fit.sy, gemR * fit.sz);
  gem.scale.set(0.92, 1.28, 0.5);
  parts.torsoGroup.add(gem);
  if (opts.withPendant) {
    const drop = new THREE.Mesh(trackGeo(parts, new THREE.SphereGeometry(0.013, 8, 6)), parts.fluffMat);
    drop.position.set(0, (gemY - 0.032) * fit.sy, gemR * fit.sz + 0.004);
    drop.scale.set(0.88, 1.22, 0.72);
    parts.torsoGroup.add(drop);
  }
}

/**
 * Adds a sculpted fitted waist ribbon sash with front gem clasp & charming flowing back ribbon bow.
 */
function addWaistRibbonBow(
  parts: WingRegaliaParts,
  yLocal: number,
  fit: TorsoFitSpec,
  sashMat: THREE.Material,
  trimMat: THREE.Material,
  gemMat: THREE.Material,
  opts: { withBackBow?: boolean; bowScale?: number; tailLen?: number } = {}
): { rx: number; rz: number; y: number } {
  const r = sampleTorsoRadius(yLocal, fit);
  const rx = r * fit.sx + 0.016;
  const rz = r * fit.sz + 0.016;
  const y = yLocal * fit.sy;

  const sash = new THREE.Mesh(trackGeo(parts, createEllipticalBandGeo(rx, rz, 0.016, 32)), sashMat);
  sash.position.y = y;
  sash.castShadow = true;
  parts.torsoGroup.add(sash);
  const topTrim = new THREE.Mesh(trackGeo(parts, createEllipticalBandGeo(rx + 0.003, rz + 0.003, 0.0042, 32)), trimMat);
  topTrim.position.y = y + 0.014;
  parts.torsoGroup.add(topTrim);

  // Front dainty clasp jewel
  const gem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.024, 0)), gemMat);
  gem.position.set(0, y, rz + 0.019);
  gem.scale.set(0.95, 1.15, 0.48);
  parts.torsoGroup.add(gem);

  if (opts.withBackBow !== false) {
    const bs = opts.bowScale ?? 1.0;
    const bowGrp = new THREE.Group();
    bowGrp.position.set(0, y, -(rz + 0.022));
    const knot = new THREE.Mesh(trackGeo(parts, new THREE.SphereGeometry(0.026 * bs, 10, 8)), sashMat);
    knot.scale.set(1.1, 0.86, 0.72);
    bowGrp.add(knot);
    const loopGeo = trackGeo(parts, new THREE.TorusGeometry(0.044 * bs, 0.014 * bs, 8, 16));
    const tailLen = opts.tailLen ?? 0.24;
    for (const k of [-1, 1]) {
      const lp = new THREE.Mesh(loopGeo, sashMat);
      lp.position.set(k * 0.056 * bs, 0.012 * bs, -0.012);
      lp.rotation.set(0.24, k * 0.28, k * 0.32);
      lp.scale.set(1.15, 0.68, 0.7);
      lp.castShadow = true;
      bowGrp.add(lp);

      const tCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(k * 0.014 * bs, -0.012, -0.008),
        new THREE.Vector3(k * 0.068 * bs, -tailLen * 0.5, -0.065),
        new THREE.Vector3(k * 0.095 * bs, -tailLen, -0.105),
      ]);
      const tail = new THREE.Mesh(
        trackGeo(parts, new THREE.TubeGeometry(tCurve, 12, 0.012 * bs, 6, false)),
        sashMat
      );
      tail.scale.set(1.3, 1.0, 0.35);
      tail.castShadow = true;
      bowGrp.add(tail);
    }
    parts.torsoGroup.add(bowGrp);
  }
  return { rx, rz, y };
}

/**
 * Adds a sleek open-front curved sheer/accent overskirt bustle flanking the hips and back.
 */
function addLayeredOverskirt(
  parts: WingRegaliaParts,
  fit: TorsoFitSpec,
  yLocal: number,
  length: number,
  mat: THREE.Material,
  trimMat: THREE.Material,
  opts: {
    frontGap?: number;
    backGap?: number;
    flare?: number;
    pointDrop?: number;
    notchDepth?: number;
    thickness?: number;
  } = {}
): void {
  const r = sampleTorsoRadius(yLocal, fit);
  const rx = r * fit.sx + 0.02;
  const rz = r * fit.sz + 0.02;
  const yTop = yLocal * fit.sy + 0.004;
  const frontGap = opts.frontGap ?? 0.42;
  const backGap = opts.backGap ?? 0.04;
  const pOpts = {
    flare: opts.flare ?? 0.85,
    taperBottom: 1.24,
    pointDrop: opts.pointDrop ?? 0.045,
    notchDepth: opts.notchDepth ?? 0.0,
    uSegs: 10,
    vSegs: 8,
    thickness: opts.thickness ?? 0.008,
  };
  for (const k of [-1, 1]) {
    const thA = k > 0 ? frontGap : Math.PI + backGap;
    const thB = k > 0 ? Math.PI - backGap : Math.PI * 2 - frontGap;
    const panel = new THREE.Mesh(trackGeo(parts, createCurvedPanelGeo(rx, rz, yTop, length, thA, thB, pOpts)), mat);
    panel.castShadow = true;
    panel.receiveShadow = true;
    parts.torsoGroup.add(panel);

    parts.torsoGroup.add(
      new THREE.Mesh(
        trackGeo(
          parts,
          createCurvedPanelTrimGeo(rx, rz, yTop, length, thA, thB, 0.0055, {
            flare: pOpts.flare,
            taperBottom: pOpts.taperBottom,
            pointDrop: pOpts.pointDrop,
            notchDepth: pOpts.notchDepth,
            radialOut: 0.006,
          })
        ),
        trimMat
      )
    );
  }
}

export function createWingRegaliaParts(): WingRegaliaParts {
  const outfitMat1 = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.38,
    metalness: 0.14,
    clearcoat: 0.4,
    clearcoatRoughness: 0.28,
  });

  const outfitMat2 = new THREE.MeshStandardMaterial({
    color: 0xf4d57b,
    roughness: 0.22,
    metalness: 0.82,
  });

  const underMat = new THREE.MeshStandardMaterial({
    color: 0x263042,
    roughness: 0.78,
    metalness: 0.06,
  });

  const plateMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe4ee,
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.35,
    clearcoatRoughness: 0.2,
  });

  const liningMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c4e,
    roughness: 0.62,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  const sheerMat = new THREE.MeshPhysicalMaterial({
    color: 0xf472b6,
    roughness: 0.2,
    metalness: 0.08,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    iridescence: 0.75,
    iridescenceIOR: 1.4,
    clearcoat: 0.5,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xf4d57b,
    emissive: new THREE.Color(0xf4d57b),
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.32,
  });

  const fluffMat = new THREE.MeshStandardMaterial({
    color: 0xf8fbff,
    roughness: 0.9,
    metalness: 0.0,
  });

  const torsoGroup = new THREE.Group();
  torsoGroup.visible = false;
  const sleeveL = new THREE.Group();
  sleeveL.visible = false;
  const sleeveR = new THREE.Group();
  sleeveR.visible = false;
  const bracerL = new THREE.Group();
  bracerL.visible = false;
  const bracerR = new THREE.Group();
  bracerR.visible = false;
  const thighL = new THREE.Group();
  thighL.visible = false;
  const thighR = new THREE.Group();
  thighR.visible = false;
  const greaveL = new THREE.Group();
  greaveL.visible = false;
  const greaveR = new THREE.Group();
  greaveR.visible = false;
  const headAccGroup = new THREE.Group();
  headAccGroup.visible = false;

  return {
    torsoGroup,
    sleeveL,
    sleeveR,
    bracerL,
    bracerR,
    thighL,
    thighR,
    greaveL,
    greaveR,
    headAccGroup,
    floatingParts: {},
    outfitMat1,
    outfitMat2,
    underMat,
    plateMat,
    liningMat,
    sheerMat,
    glowMat,
    fluffMat,
    ownedGeos: [],
    lastBuildKey: '',
  };
}

function rebuildWingRegalia(
  parts: WingRegaliaParts,
  outfitId: string,
  fit: TorsoFitSpec,
  footScale: [number, number, number]
): void {
  disposeDynamicGeos(parts);
  parts.torsoGroup.clear();
  parts.sleeveL.clear();
  parts.sleeveR.clear();
  parts.bracerL.clear();
  parts.bracerR.clear();
  parts.thighL.clear();
  parts.thighR.clear();
  parts.greaveL.clear();
  parts.greaveR.clear();
  parts.headAccGroup.clear();
  parts.floatingParts = {};

  const isMale = fit.form === 'male';
  const isArmoredMale =
    outfitId === 'seraphim_robe' ||
    outfitId === 'wyvern_armor' ||
    outfitId === 'prism_regalia' ||
    outfitId === 'solar_plume' ||
    outfitId === 'cyber_frame';

  const neckYLocal = fit.isSlime ? 0.165 : fit.isHuman ? (isMale ? 0.236 : 0.214) : 0.22;
  const neckR = sampleTorsoRadius(neckYLocal, fit);
  const neckRX = neckR * fit.sx;
  const neckRZ = neckR * fit.sz;
  const neckY = neckYLocal * fit.sy;

  const chestYLocal = fit.isSlime ? 0.04 : isMale ? 0.14 : 0.128;
  const chestR = sampleTorsoRadius(chestYLocal, fit);
  const chestRZ = chestR * fit.sz;
  const chestY = chestYLocal * fit.sy;

  const shYLocal = fit.isSlime ? 0.11 : isMale ? 0.205 : 0.188;
  const shR = sampleTorsoRadius(shYLocal, fit);
  const shX = shR * fit.sx + (isMale ? 0.028 : 0.014);
  const shY = shYLocal * fit.sy;

  const waistYLocal = fit.isSlime ? -0.09 : isMale ? -0.105 : -0.072;
  const yBot = fit.isSlime ? -0.15 : isMale ? -0.208 : -0.156;
  const yTop = fit.isSlime ? 0.155 : isMale ? 0.238 : 0.194;

  const bodiceOffset =
    (outfitId === 'wyvern_armor' || outfitId === 'cyber_frame' ? 0.016 : 0.013) + (isMale ? 0.005 : 0);
  const bodiceGeo = trackGeo(parts, createContouredBodiceGeo(yBot, yTop, bodiceOffset, fit, 14));
  const bodiceMesh = new THREE.Mesh(bodiceGeo, parts.outfitMat1);
  bodiceMesh.castShadow = true;
  bodiceMesh.receiveShadow = true;
  parts.torsoGroup.add(bodiceMesh);

  // Female delicate collarbone rim vs Male double-walled high structured collar
  const collarMat =
    outfitId === 'luna_velvet' || outfitId === 'cirrus_tunic'
      ? parts.fluffMat
      : outfitId === 'cyber_frame'
      ? parts.glowMat
      : parts.outfitMat2;
  if (isMale && !fit.isSlime) {
    addDoubleWalledCollar(
      parts,
      neckRX,
      neckRZ,
      neckY,
      outfitId === 'cyber_frame' ? parts.underMat : outfitId === 'seraphim_robe' ? parts.plateMat : parts.outfitMat1,
      collarMat,
      outfitId === 'nocturne_coat' ? 0.076 : 0.058,
      outfitId === 'swallowtail_gown' || outfitId === 'nocturne_coat' ? 0.42 : 0.24,
      outfitId === 'nocturne_coat' ? 1.24 : 1.12
    );
  } else {
    const collar = new THREE.Mesh(
      trackGeo(parts, createEllipticalBandGeo(neckRX + 0.011, neckRZ + 0.011, 0.01, 28)),
      collarMat
    );
    collar.position.y = neckY - 0.002;
    collar.rotation.x = 0.14;
    parts.torsoGroup.add(collar);
  }

  // ==================== 1. MALE TAILORED UPPER SLEEVES & TROUSERS (ZERO bare gaps!) ====================
  if (isMale && !fit.isSlime) {
    const sleeveMat = isArmoredMale ? parts.underMat : parts.outfitMat1;
    const sleeveGeo = trackGeo(
      parts,
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.228),
          new THREE.Vector2(0.049, -0.222),
          new THREE.Vector2(0.052, -0.14),
          new THREE.Vector2(0.059, -0.055),
          new THREE.Vector2(0.063, 0.006),
          new THREE.Vector2(0.048, 0.036),
          new THREE.Vector2(0.0, 0.044),
        ],
        20
      )
    );
    const elbowTrimGeo = trackGeo(parts, new THREE.TorusGeometry(0.05, 0.006, 8, 18));
    elbowTrimGeo.rotateX(Math.PI / 2);
    const bicepBandGeo = trackGeo(parts, new THREE.TorusGeometry(0.058, 0.0055, 8, 18));
    bicepBandGeo.rotateX(Math.PI / 2);

    const pStyle: 'knight' | 'dragon' | 'sode' | 'cyber' | 'feather' | 'noble' =
      outfitId === 'wyvern_armor'
        ? 'dragon'
        : outfitId === 'blossom_garb'
        ? 'sode'
        : outfitId === 'cyber_frame'
        ? 'cyber'
        : outfitId === 'seraphim_robe' || outfitId === 'solar_plume' || outfitId === 'cirrus_tunic'
        ? 'feather'
        : outfitId === 'swallowtail_gown' || outfitId === 'nocturne_coat' || outfitId === 'astral_vestment'
        ? 'noble'
        : 'knight';

    const pMat =
      outfitId === 'wyvern_armor'
        ? parts.plateMat
        : outfitId === 'seraphim_robe' || outfitId === 'solar_plume'
        ? parts.outfitMat2
        : outfitId === 'blossom_garb' || outfitId === 'prism_regalia'
        ? parts.outfitMat1
        : outfitId === 'cyber_frame'
        ? parts.underMat
        : parts.outfitMat1;

    for (const [sGrp, k] of [
      [parts.sleeveL, -1],
      [parts.sleeveR, 1],
    ] as const) {
      const sMesh = new THREE.Mesh(sleeveGeo, sleeveMat);
      sMesh.castShadow = true;
      sMesh.receiveShadow = true;
      sGrp.add(sMesh);

      const eTrim = new THREE.Mesh(elbowTrimGeo, parts.outfitMat2);
      eTrim.position.y = -0.205;
      sGrp.add(eTrim);

      if (isArmoredMale || outfitId === 'fairy_gossamer' || outfitId === 'cirrus_tunic') {
        const bBand = new THREE.Mesh(bicepBandGeo, outfitId === 'cyber_frame' ? parts.glowMat : parts.outfitMat2);
        bBand.position.y = -0.092;
        sGrp.add(bBand);
      }

      if (outfitId === 'luna_velvet' || outfitId === 'cirrus_tunic') {
        const pfGeo = trackGeo(parts, new THREE.SphereGeometry(0.056, 10, 8));
        for (const [oy, oz, sc] of [
          [0.028, 0.0, 1.0],
          [0.012, 0.036, 0.72],
          [0.012, -0.036, 0.72],
        ]) {
          const pf = new THREE.Mesh(pfGeo, parts.fluffMat);
          pf.position.set(k * 0.032, oy, oz);
          pf.scale.set(sc * 1.1, sc * 0.78, sc);
          sGrp.add(pf);
        }
      } else {
        addLayeredPauldron(
          parts,
          sGrp,
          k,
          pMat,
          outfitId === 'cyber_frame' ? parts.glowMat : parts.outfitMat2,
          outfitId === 'prism_regalia' || outfitId === 'seraphim_robe' ? parts.glowMat : parts.liningMat,
          pStyle
        );
      }
    }

    // Fitted male trousers / armored cuisses matching GEO.leg profile
    const thighMat =
      outfitId === 'swallowtail_gown' || outfitId === 'nocturne_coat' || outfitId === 'luna_velvet' || outfitId === 'cyber_frame'
        ? parts.underMat
        : outfitId === 'astral_vestment' || outfitId === 'blossom_garb'
        ? parts.outfitMat1
        : parts.underMat;
    const thighGeo = trackGeo(
      parts,
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.328),
          new THREE.Vector2(0.06, -0.314),
          new THREE.Vector2(0.069, -0.285),
          new THREE.Vector2(0.076, -0.2),
          new THREE.Vector2(0.086, -0.1),
          new THREE.Vector2(0.092, -0.015),
          new THREE.Vector2(0.08, 0.032),
          new THREE.Vector2(0.0, 0.044),
        ],
        20
      )
    );
    const cuisseGeo = trackGeo(
      parts,
      createCurvedPanelGeo(0.092, 0.092, -0.045, 0.22, -0.95, 0.95, {
        flare: -0.18,
        taperBottom: 0.86,
        pointDrop: 0.02,
        uSegs: 6,
        vSegs: 4,
        thickness: 0.012,
      })
    );
    const strapGeo = trackGeo(parts, new THREE.TorusGeometry(0.082, 0.006, 6, 18));
    strapGeo.rotateX(Math.PI / 2);

    for (const [tGrp, k] of [
      [parts.thighL, -1],
      [parts.thighR, 1],
    ] as const) {
      const tMesh = new THREE.Mesh(thighGeo, thighMat);
      tMesh.castShadow = true;
      tMesh.receiveShadow = true;
      tGrp.add(tMesh);

      if (isArmoredMale) {
        const cuisse = new THREE.Mesh(cuisseGeo, outfitId === 'cyber_frame' ? parts.outfitMat1 : parts.plateMat);
        cuisse.rotation.y = k * 0.2;
        cuisse.castShadow = true;
        tGrp.add(cuisse);
        const sTop = new THREE.Mesh(strapGeo, outfitId === 'cyber_frame' ? parts.glowMat : parts.outfitMat2);
        sTop.position.y = -0.135;
        tGrp.add(sTop);
      } else {
        // Crisp side trouser seam piping on tailored cloth outfits
        const stripe = new THREE.Mesh(
          trackGeo(parts, new THREE.BoxGeometry(0.008, 0.265, 0.018)),
          parts.outfitMat2
        );
        stripe.position.set(k * 0.079, -0.16, 0);
        stripe.rotation.z = k * -0.06;
        tGrp.add(stripe);
      }
    }
  } else if (!isMale && !fit.isSlime) {
    // ==================== 1B. FEMALE ARTICULATED SLEEVES, PAULDRONS & THIGH-HIGHS ====================
    const isPuffStyle = outfitId === 'fairy_gossamer' || outfitId === 'cirrus_tunic' || outfitId === 'blossom_garb';
    const isArmoredFemale =
      outfitId === 'wyvern_armor' ||
      outfitId === 'prism_regalia' ||
      outfitId === 'solar_plume' ||
      outfitId === 'cyber_frame';
    const hasStockings =
      outfitId === 'nocturne_coat' ||
      outfitId === 'cyber_frame' ||
      outfitId === 'wyvern_armor' ||
      outfitId === 'prism_regalia' ||
      outfitId === 'astral_vestment' ||
      outfitId === 'luna_velvet' ||
      outfitId === 'swallowtail_gown' ||
      outfitId === 'solar_plume';

    const armMat =
      outfitId === 'luna_velvet' || outfitId === 'nocturne_coat' || outfitId === 'cyber_frame'
        ? parts.underMat
        : outfitId === 'fairy_gossamer' || outfitId === 'swallowtail_gown' || outfitId === 'prism_regalia'
        ? parts.sheerMat
        : parts.outfitMat1;
    const armTrimMat = outfitId === 'cyber_frame' || outfitId === 'prism_regalia' ? parts.glowMat : parts.outfitMat2;

    if (isPuffStyle) {
      // Billowing princess puff sleeves anchored cleanly at the shoulder hinge
      const puffGeo = trackGeo(parts, new THREE.SphereGeometry(0.088, 16, 12));
      const puffCuffGeo = trackGeo(parts, new THREE.TorusGeometry(0.056, 0.008, 8, 18));
      puffCuffGeo.rotateX(Math.PI / 2);
      const puffInnerGeo = trackGeo(parts, new THREE.CylinderGeometry(0.052, 0.048, 0.06, 14));
      for (const [sGrp, k] of [
        [parts.sleeveL, -1],
        [parts.sleeveR, 1],
      ] as const) {
        const pf = new THREE.Mesh(puffGeo, outfitId === 'cirrus_tunic' ? parts.fluffMat : parts.outfitMat1);
        pf.position.set(k * 0.012, -0.022, 0);
        pf.scale.set(1.02, 0.96, 1.02);
        pf.castShadow = true;
        sGrp.add(pf);
        const cf = new THREE.Mesh(puffCuffGeo, outfitId === 'cirrus_tunic' ? parts.glowMat : armTrimMat);
        cf.position.set(0, -0.095, 0);
        sGrp.add(cf);
        const inner = new THREE.Mesh(puffInnerGeo, parts.sheerMat);
        inner.position.set(0, -0.105, 0);
        sGrp.add(inner);
      }
    } else if (isArmoredFemale) {
      // Slender Valkyrie / Cyber armlet sleeve + swept curved shoulder guard moving with arms
      const fSleeveGeo = trackGeo(
        parts,
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.0, -0.19),
            new THREE.Vector2(0.047, -0.184),
            new THREE.Vector2(0.051, -0.115),
            new THREE.Vector2(0.057, -0.045),
            new THREE.Vector2(0.052, -0.012),
            new THREE.Vector2(0.0, -0.004),
          ],
          18
        )
      );
      const bandGeo = trackGeo(parts, new THREE.TorusGeometry(0.053, 0.0055, 8, 18));
      bandGeo.rotateX(Math.PI / 2);
      for (const [sGrp, k] of [
        [parts.sleeveL, -1],
        [parts.sleeveR, 1],
      ] as const) {
        const sm = new THREE.Mesh(fSleeveGeo, outfitId === 'cyber_frame' ? parts.underMat : parts.outfitMat1);
        sm.castShadow = true;
        sGrp.add(sm);
        const armlet = new THREE.Mesh(bandGeo, armTrimMat);
        armlet.position.y = -0.068;
        sGrp.add(armlet);
        // Wrap pauldron in its own group so all tiers and trim scale uniformly for a graceful Valkyrie silhouette
        const pGrp = new THREE.Group();
        pGrp.scale.setScalar(0.86);
        sGrp.add(pGrp);
        addLayeredPauldron(
          parts,
          pGrp,
          k,
          outfitId === 'wyvern_armor' ? parts.plateMat : outfitId === 'solar_plume' ? parts.outfitMat2 : parts.outfitMat1,
          armTrimMat,
          parts.glowMat,
          outfitId === 'wyvern_armor'
            ? 'dragon'
            : outfitId === 'cyber_frame'
            ? 'cyber'
            : outfitId === 'solar_plume'
            ? 'feather'
            : 'noble'
        );
      }
    } else {
      // Graceful off-shoulder detached silk/velvet arm-sleeves with gilded upper armlet
      const dSleeveGeo = trackGeo(
        parts,
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.0, -0.222),
            new THREE.Vector2(0.048, -0.214),
            new THREE.Vector2(0.052, -0.14),
            new THREE.Vector2(0.056, -0.072),
            new THREE.Vector2(0.052, -0.058),
            new THREE.Vector2(0.0, -0.054),
          ],
          18
        )
      );
      const bandGeo = trackGeo(parts, new THREE.TorusGeometry(0.056, 0.0055, 8, 18));
      bandGeo.rotateX(Math.PI / 2);
      for (const [sGrp, k] of [
        [parts.sleeveL, -1],
        [parts.sleeveR, 1],
      ] as const) {
        const sm = new THREE.Mesh(dSleeveGeo, armMat);
        sm.castShadow = true;
        sGrp.add(sm);
        const topBand = new THREE.Mesh(bandGeo, outfitId === 'luna_velvet' ? parts.fluffMat : armTrimMat);
        topBand.position.y = -0.062;
        sGrp.add(topBand);
        if (outfitId === 'seraphim_robe') {
          const wg = new THREE.Mesh(
            trackGeo(parts, new THREE.ExtrudeGeometry(createTinyWingShape(1.15), { depth: 0.006, bevelEnabled: false })),
            parts.glowMat
          );
          wg.position.set(k * 0.054, -0.045, -0.01);
          wg.scale.set(k, 1, 1);
          wg.rotation.y = k * 0.3;
          sGrp.add(wg);
        }
      }
    }

    // Sleek fitted thigh-high stockings + gilded garter band & diamond clasp
    if (hasStockings) {
      const stockMat =
        outfitId === 'swallowtail_gown' || outfitId === 'prism_regalia'
          ? parts.sheerMat
          : parts.underMat;
      const stockGeo = trackGeo(
        parts,
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.0, -0.326),
            new THREE.Vector2(0.058, -0.312),
            new THREE.Vector2(0.068, -0.28),
            new THREE.Vector2(0.075, -0.195),
            new THREE.Vector2(0.081, -0.138),
            new THREE.Vector2(0.073, -0.132),
          ],
          18
        )
      );
      const garterGeo = trackGeo(parts, new THREE.TorusGeometry(0.081, 0.0065, 8, 20));
      garterGeo.rotateX(Math.PI / 2);
      const claspGeo = trackGeo(parts, new THREE.OctahedronGeometry(0.016, 0));
      for (const [tGrp] of [
        [parts.thighL],
        [parts.thighR],
      ] as const) {
        const sm = new THREE.Mesh(stockGeo, stockMat);
        sm.castShadow = true;
        tGrp.add(sm);
        const garter = new THREE.Mesh(garterGeo, outfitId === 'luna_velvet' ? parts.fluffMat : armTrimMat);
        garter.position.y = -0.138;
        tGrp.add(garter);
        const cl = new THREE.Mesh(claspGeo, parts.glowMat);
        cl.position.set(0, -0.138, 0.086);
        cl.scale.set(0.85, 1.15, 0.45);
        tGrp.add(cl);
      }
    }
  }

  // ==================== 2. DISTINCT FEMALE vs MALE TORSO & LOWER SILHOUETTE ====================
  if (outfitId === 'fairy_gossamer') {
    if (isMale) {
      // Fae Ranger Doublet: laced V-front, diagonal leaf-gold baldric, utility pouch belt & pointed coat-tails
      addWaistcoatLapels(parts, fit, parts.outfitMat2, parts.fluffMat, parts.glowMat, true);
      addCleanBaldric(parts, fit, 1, parts.underMat, parts.outfitMat2, 0.015, true);
      addDoubleBuckleBelt(parts, waistYLocal, fit, parts.underMat, parts.outfitMat2, parts.glowMat, true);
      addStructuredCoatTails(parts, fit, waistYLocal, 0.29, parts.outfitMat1, parts.outfitMat2, {
        backGap: 0.14,
        sideReach: 1.05,
        flare: 0.34,
        pointDrop: 0.06,
        withFrontPanels: true,
      });
    } else {
      // Gossamer Petal Dress: sweetheart corset with pearl pendant, scalloped sheer bell-skirt & fairy back bow
      addSweetheartCorsetDetail(parts, fit, parts.outfitMat2, parts.sheerMat, parts.glowMat, { withLacing: true, withPendant: true });
      addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { bowScale: 1.08, tailLen: 0.28 });
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.015;
      const sRz = hr * fit.sz + 0.015;
      const sY = waistYLocal * fit.sy + 0.004;
      const underGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.22, { flare: 0.72, pleats: 10, pleatAmp: 0.09, scallopAmp: 0.026 }));
      parts.torsoGroup.add(new THREE.Mesh(underGeo, parts.outfitMat1));
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.22, 0.0055, { flare: 0.72, pleats: 10, pleatAmp: 0.09, scallopAmp: 0.026 })), parts.outfitMat2));
      const overGeo = trackGeo(parts, createFlutedSkirtGeo(sRx + 0.008, sRz + 0.008, sY + 0.006, 0.28, { flare: 0.92, pleats: 8, pleatAmp: 0.13, scallopAmp: 0.042, highLowDrop: 0.08 }));
      parts.torsoGroup.add(new THREE.Mesh(overGeo, parts.sheerMat));
    }
  } else if (outfitId === 'seraphim_robe') {
    if (isMale) {
      // Archangel Plate: sculpted white-gold chestplate, crossed gilded baldric, sunburst emblem & knight tabards
      addSculptedChestCuirass(parts, fit, parts.plateMat, parts.outfitMat2, { withAbLines: true, withKeel: true });
      addCleanBaldric(parts, fit, 1, parts.outfitMat2, parts.glowMat, 0.014, false);
      addCleanBaldric(parts, fit, -1, parts.outfitMat2, parts.glowMat, 0.014, false);
      const cross = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.036, 0)), parts.glowMat);
      cross.position.set(0, chestY + 0.006, chestRZ + 0.03);
      cross.scale.set(0.86, 1.45, 0.45);
      parts.torsoGroup.add(cross);
      addDoubleBuckleBelt(parts, waistYLocal, fit, parts.outfitMat2, parts.plateMat, parts.glowMat, false);
      addArmoredHipTassets(parts, fit, waistYLocal - 0.01, parts.plateMat, parts.outfitMat1, parts.outfitMat2, 2, true);
    } else {
      // Seraphim Choir Gown: pleated ivory cathedral bell-skirt, gilded split overskirt & halo chest cross
      addSweetheartCorsetDetail(parts, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { withPendant: false, gemScale: 1.15 });
      addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { bowScale: 1.15, tailLen: 0.3 });
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.014;
      const sRz = hr * fit.sz + 0.014;
      const sY = waistYLocal * fit.sy + 0.006;
      const gownGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.32, { flare: 0.68, pleats: 14, pleatAmp: 0.06, scallopAmp: 0.012, highLowDrop: 0.06 }));
      const gown = new THREE.Mesh(gownGeo, parts.outfitMat1);
      gown.castShadow = true;
      parts.torsoGroup.add(gown);
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.32, 0.0065, { flare: 0.68, pleats: 14, pleatAmp: 0.06, scallopAmp: 0.012, highLowDrop: 0.06 })), parts.outfitMat2));
      addLayeredOverskirt(parts, fit, waistYLocal + 0.004, 0.28, parts.outfitMat2, parts.glowMat, { frontGap: 0.56, backGap: 0.06, flare: 0.8, pointDrop: 0.05 });
    }
  } else if (outfitId === 'wyvern_armor') {
    if (isMale) {
      // Wyvern Knight Armor: forged scale cuirass, glowing drake heart core, layered steel hip tassets & dorsal ridge
      addSculptedChestCuirass(parts, fit, parts.plateMat, parts.outfitMat2, { withAbLines: true, withKeel: true });
      const core = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.048, 0)), parts.glowMat);
      core.position.set(0, chestY + 0.004, chestRZ + 0.034);
      core.scale.set(0.88, 1.38, 0.48);
      parts.torsoGroup.add(core);
      // Curved dorsal dragon-spine ridge behind collar
      const spGeo = trackGeo(parts, new THREE.ConeGeometry(0.02, 0.095, 5));
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(spGeo, i === 0 ? parts.glowMat : parts.outfitMat2);
        const sy = (0.19 - i * 0.08) * fit.sy;
        const sr = sampleTorsoRadius(0.19 - i * 0.08, fit) * fit.sz + 0.024;
        sp.position.set(0, sy, -sr);
        sp.rotation.x = -1.15;
        parts.torsoGroup.add(sp);
      }
      addDoubleBuckleBelt(parts, waistYLocal, fit, parts.underMat, parts.outfitMat2, parts.glowMat, false);
      addArmoredHipTassets(parts, fit, waistYLocal - 0.008, parts.plateMat, parts.outfitMat1, parts.outfitMat2, 3, true);
    } else {
      // Wyvern Valkyrie Mail: fitted scale corset cuirass, ember core & curved high-low drake battle-skirt
      addSweetheartCorsetDetail(parts, fit, parts.outfitMat2, parts.plateMat, parts.glowMat, { withLacing: true, gemScale: 1.24 });
      addWaistRibbonBow(parts, waistYLocal, fit, parts.underMat, parts.outfitMat2, parts.glowMat, { withBackBow: false });
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.015;
      const sRz = hr * fit.sz + 0.015;
      const sY = waistYLocal * fit.sy + 0.004;
      const skGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.21, { flare: 0.66, pleats: 10, pleatAmp: 0.07, scallopAmp: 0.032, highLowDrop: 0.09 }));
      const sk = new THREE.Mesh(skGeo, parts.outfitMat1);
      sk.castShadow = true;
      parts.torsoGroup.add(sk);
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.21, 0.006, { flare: 0.66, pleats: 10, pleatAmp: 0.07, scallopAmp: 0.032, highLowDrop: 0.09 })), parts.outfitMat2));
      addLayeredOverskirt(parts, fit, waistYLocal + 0.002, 0.26, parts.plateMat, parts.outfitMat2, { frontGap: 0.62, backGap: 0.08, flare: 0.88, pointDrop: 0.068, thickness: 0.011 });
    }
  } else if (outfitId === 'swallowtail_gown') {
    if (isMale) {
      // Noble Swallowtail Tailcoat: tailored V-lapels, brass double-breasted vest, pocket-watch chain & split swallowtails
      addWaistcoatLapels(parts, fit, parts.outfitMat2, parts.fluffMat, parts.glowMat, true);
      const belt = addDoubleBuckleBelt(parts, waistYLocal, fit, parts.underMat, parts.outfitMat2, parts.glowMat, false);
      // Pocket-watch gold chain curving across right waistcoat hip
      const chPts = [
        new THREE.Vector3(0.02, belt.y + 0.04, belt.rz + 0.018),
        new THREE.Vector3(0.095, belt.y + 0.018, belt.rz * 0.92 + 0.014),
        new THREE.Vector3(0.155, belt.y + 0.052, belt.rz * 0.7 + 0.018),
      ];
      parts.torsoGroup.add(
        new THREE.Mesh(trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chPts), 14, 0.0045, 5, false)), parts.outfitMat2)
      );
      addStructuredCoatTails(parts, fit, waistYLocal, 0.39, parts.outfitMat1, parts.outfitMat2, {
        backGap: 0.08,
        sideReach: 1.18,
        flare: 0.38,
        pointDrop: 0.05,
        notchDepth: 0.12,
        withFrontPanels: true,
      });
    } else {
      // Swallowtail Silk Dress: shimmering fluted silk gown + curved notched twin swallowtail bustle train
      addSweetheartCorsetDetail(parts, fit, parts.outfitMat2, parts.sheerMat, parts.glowMat, { withPendant: true, gemScale: 1.1 });
      addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { bowScale: 1.15, tailLen: 0.32 });
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.015;
      const sRz = hr * fit.sz + 0.015;
      const sY = waistYLocal * fit.sy + 0.004;
      const skGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.25, { flare: 0.8, pleats: 12, pleatAmp: 0.08, scallopAmp: 0.025 }));
      const sk = new THREE.Mesh(skGeo, parts.sheerMat);
      sk.castShadow = true;
      parts.torsoGroup.add(sk);
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.25, 0.0055, { flare: 0.8, pleats: 12, pleatAmp: 0.08, scallopAmp: 0.025 })), parts.outfitMat2));
      addLayeredOverskirt(parts, fit, waistYLocal + 0.004, 0.38, parts.outfitMat1, parts.glowMat, { frontGap: 0.92, backGap: 0.06, flare: 0.72, pointDrop: 0.05, notchDepth: 0.13 });
    }
  } else if (outfitId === 'prism_regalia') {
    if (isMale) {
      // Prism Bastion Armor: geometric crystal cuirass, floating twin monoliths & angular bastion tassets
      addSculptedChestCuirass(parts, fit, parts.plateMat, parts.glowMat, { withAbLines: true, withKeel: true });
      const gem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.044, 0)), parts.glowMat);
      gem.position.set(0, chestY + 0.005, chestRZ + 0.032);
      gem.scale.set(0.84, 1.38, 0.48);
      parts.torsoGroup.add(gem);
      const shardGeo = trackGeo(parts, new THREE.OctahedronGeometry(0.068, 0));
      const shards: THREE.Object3D[] = [];
      for (const k of [-1, 1]) {
        const s = new THREE.Mesh(shardGeo, parts.glowMat);
        s.position.set(k * (shX + 0.115), shY + 0.095, -0.02);
        s.scale.set(0.56, 1.65, 0.56);
        s.rotation.z = -k * 0.28;
        parts.torsoGroup.add(s);
        shards.push(s);
      }
      parts.floatingParts.shoulderShards = shards;
      addDoubleBuckleBelt(parts, waistYLocal, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, false);
      addArmoredHipTassets(parts, fit, waistYLocal - 0.008, parts.outfitMat1, parts.sheerMat, parts.glowMat, 2, true);
    } else {
      // Prism Shard Gown: faceted crystal corset, shimmering shard bell-skirt & orbiting diamond monoliths
      addSweetheartCorsetDetail(parts, fit, parts.glowMat, parts.plateMat, parts.glowMat, { withLacing: false, gemScale: 1.2 });
      addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { withBackBow: false });
      const shardGeo = trackGeo(parts, new THREE.OctahedronGeometry(0.052, 0));
      const shards: THREE.Object3D[] = [];
      for (const k of [-1, 1]) {
        const s = new THREE.Mesh(shardGeo, parts.glowMat);
        s.position.set(k * (shX + 0.088), shY + 0.062, -0.01);
        s.scale.set(0.52, 1.38, 0.52);
        s.rotation.z = -k * 0.34;
        parts.torsoGroup.add(s);
        shards.push(s);
      }
      parts.floatingParts.shoulderShards = shards;
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.014;
      const sRz = hr * fit.sz + 0.014;
      const sY = waistYLocal * fit.sy + 0.004;
      const skGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.25, { flare: 0.78, pleats: 8, pleatAmp: 0.14, scallopAmp: 0.048 }));
      parts.torsoGroup.add(new THREE.Mesh(skGeo, parts.sheerMat));
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.25, 0.006, { flare: 0.78, pleats: 8, pleatAmp: 0.14, scallopAmp: 0.048 })), parts.glowMat));
      addLayeredOverskirt(parts, fit, waistYLocal + 0.004, 0.22, parts.plateMat, parts.glowMat, { frontGap: 0.68, backGap: 0.1, flare: 0.92, pointDrop: 0.065 });
    }
  } else if (outfitId === 'solar_plume') {
    if (isMale) {
      // Phoenix Sovereign Mail: gilded sun breastplate, blazing sunburst core & layered flame war-tabards
      addSculptedChestCuirass(parts, fit, parts.outfitMat2, parts.glowMat, { withAbLines: true, withKeel: true });
      const sunGem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.046, 0)), parts.glowMat);
      sunGem.position.set(0, chestY + 0.006, chestRZ + 0.032);
      sunGem.scale.set(1.0, 1.28, 0.46);
      parts.torsoGroup.add(sunGem);
      // Radiating sun rays fanning out behind collar
      const rayGeo = trackGeo(parts, new THREE.ConeGeometry(0.016, 0.11, 4));
      for (let i = -2; i <= 2; i++) {
        const ray = new THREE.Mesh(rayGeo, parts.glowMat);
        ray.position.set(i * 0.052, neckY + 0.035, -(neckRZ + 0.042));
        ray.rotation.set(-0.25, 0, -i * 0.34);
        parts.torsoGroup.add(ray);
      }
      addDoubleBuckleBelt(parts, waistYLocal, fit, parts.outfitMat1, parts.outfitMat2, parts.glowMat, false);
      addArmoredHipTassets(parts, fit, waistYLocal - 0.008, parts.outfitMat2, parts.outfitMat1, parts.glowMat, 2, true);
    } else {
      // Solar Flame Gown: radiant ember sweetheart corset, collar sun-rays & high-low flame plume skirt
      addSweetheartCorsetDetail(parts, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { gemScale: 1.25 });
      const rayGeo = trackGeo(parts, new THREE.ConeGeometry(0.013, 0.088, 4));
      for (let i = -2; i <= 2; i++) {
        const ray = new THREE.Mesh(rayGeo, parts.glowMat);
        ray.position.set(i * 0.044, neckY + 0.025, -(neckRZ + 0.034));
        ray.rotation.set(-0.28, 0, -i * 0.32);
        parts.torsoGroup.add(ray);
      }
      addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { bowScale: 1.1, tailLen: 0.3 });
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.015;
      const sRz = hr * fit.sz + 0.015;
      const sY = waistYLocal * fit.sy + 0.004;
      const skGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.25, { flare: 0.78, pleats: 10, pleatAmp: 0.1, scallopAmp: 0.04, highLowDrop: 0.11 }));
      parts.torsoGroup.add(new THREE.Mesh(skGeo, parts.outfitMat1));
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.25, 0.006, { flare: 0.78, pleats: 10, pleatAmp: 0.1, scallopAmp: 0.04, highLowDrop: 0.11 })), parts.glowMat));
      addLayeredOverskirt(parts, fit, waistYLocal + 0.006, 0.22, parts.outfitMat2, parts.glowMat, { frontGap: 0.58, backGap: 0.06, flare: 0.94, pointDrop: 0.06 });
    }
  } else if (outfitId === 'luna_velvet') {
    const puffGeo = trackGeo(parts, new THREE.SphereGeometry(isMale ? 0.056 : 0.046, 12, 10));
    const ruffCount = isMale ? 14 : 12;
    for (let i = 0; i < ruffCount; i++) {
      const a = (i / ruffCount) * Math.PI * 2;
      const puff = new THREE.Mesh(puffGeo, parts.fluffMat);
      puff.position.set(
        Math.cos(a) * (neckRX + (isMale ? 0.058 : 0.04)),
        neckY - (isMale ? 0.016 : 0.014),
        Math.sin(a) * (neckRZ + (isMale ? 0.046 : 0.036))
      );
      puff.scale.set(isMale ? 1.26 : 1.12, isMale ? 0.82 : 0.74, isMale ? 1.18 : 1.06);
      parts.torsoGroup.add(puff);
    }
    if (isMale) {
      addWaistcoatLapels(parts, fit, parts.outfitMat2, parts.underMat, parts.glowMat, true);
      addCleanBaldric(parts, fit, -1, parts.outfitMat2, parts.glowMat, 0.013, true);
      addDoubleBuckleBelt(parts, waistYLocal, fit, parts.underMat, parts.outfitMat2, parts.glowMat, true);
      addStructuredCoatTails(parts, fit, waistYLocal, 0.34, parts.outfitMat1, parts.outfitMat2, {
        backGap: 0.12,
        sideReach: 0.96,
        flare: 0.3,
        pointDrop: 0.038,
        withFrontPanels: true,
      });
    } else {
      // Luna Velvet Dress: plush crescent shoulder stole, moonlet sweetheart bodice & flowing sheer moon-silk gown
      addSweetheartCorsetDetail(parts, fit, parts.outfitMat2, parts.fluffMat, parts.glowMat, { withLacing: true, withPendant: true });
      addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.fluffMat, parts.glowMat, { bowScale: 1.12, tailLen: 0.28 });
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.015;
      const sRz = hr * fit.sz + 0.015;
      const sY = waistYLocal * fit.sy + 0.004;
      const skGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.29, { flare: 0.76, pleats: 12, pleatAmp: 0.07, scallopAmp: 0.018 }));
      parts.torsoGroup.add(new THREE.Mesh(skGeo, parts.outfitMat1));
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.29, 0.0085, { flare: 0.76, pleats: 12, pleatAmp: 0.07, scallopAmp: 0.018 })), parts.fluffMat));
      addLayeredOverskirt(parts, fit, waistYLocal + 0.006, 0.26, parts.sheerMat, parts.glowMat, { frontGap: 0.54, backGap: 0.06, flare: 0.88, pointDrop: 0.04 });
    }
  } else if (outfitId === 'blossom_garb') {
    if (isMale) {
      // Spring Warden Haori: wrap-around kimono lapels, braided obi sash with knotted cord & split hakama tails
      addWaistcoatLapels(parts, fit, parts.outfitMat2, parts.fluffMat, parts.outfitMat1, false);
      const belt = addDoubleBuckleBelt(parts, waistYLocal, fit, parts.outfitMat2, parts.fluffMat, parts.outfitMat1, false);
      // Hanging braided obi cords
      for (const k of [-1, 1]) {
        const cord = new THREE.Mesh(trackGeo(parts, new THREE.CylinderGeometry(0.009, 0.012, 0.14, 8)), parts.fluffMat);
        cord.position.set(k * 0.028, belt.y - 0.08, belt.rz + 0.02);
        cord.rotation.z = k * 0.14;
        parts.torsoGroup.add(cord);
      }
      addStructuredCoatTails(parts, fit, waistYLocal, 0.31, parts.outfitMat1, parts.outfitMat2, {
        backGap: 0.14,
        sideReach: 0.85,
        flare: 0.36,
        pointDrop: 0.02,
        withFrontPanels: true,
      });
    } else {
      // Blossom Petal Dress: kimono-sweetheart bodice, lush obi rosette sash & scalloped double sakura bell-skirt
      addSweetheartCorsetDetail(parts, fit, parts.outfitMat2, parts.fluffMat, parts.glowMat, { withPendant: true });
      const belt = addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.fluffMat, parts.glowMat, { bowScale: 1.25, tailLen: 0.3 });
      const rGeo = trackGeo(parts, new THREE.SphereGeometry(0.022, 8, 6));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const p = new THREE.Mesh(rGeo, parts.glowMat);
        p.position.set(Math.cos(a) * 0.024, belt.y + Math.sin(a) * 0.024, belt.rz + 0.024);
        p.scale.set(1, 1, 0.52);
        parts.torsoGroup.add(p);
      }
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.015;
      const sRz = hr * fit.sz + 0.015;
      const sY = waistYLocal * fit.sy + 0.004;
      const underGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.27, { flare: 0.78, pleats: 10, pleatAmp: 0.08, scallopAmp: 0.028 }));
      parts.torsoGroup.add(new THREE.Mesh(underGeo, parts.outfitMat1));
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.27, 0.006, { flare: 0.78, pleats: 10, pleatAmp: 0.08, scallopAmp: 0.028 })), parts.outfitMat2));
      addLayeredOverskirt(parts, fit, waistYLocal + 0.006, 0.21, parts.outfitMat2, parts.glowMat, { frontGap: 0.52, backGap: 0.08, flare: 0.94, pointDrop: 0.04 });
    }
  } else if (outfitId === 'astral_vestment') {
    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = waistYLocal * fit.sy;
    orbitGroup.rotation.set(isMale ? 0.18 : 0.24, 0, isMale ? -0.14 : -0.18);
    const hipR = sampleTorsoRadius(waistYLocal, fit);
    const rMajor = Math.max(hipR * fit.sx, hipR * fit.sz) + (isMale ? 0.19 : 0.165);
    const ring = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(rMajor, isMale ? 0.012 : 0.009, 8, 42)),
      parts.outfitMat2
    );
    ring.rotation.x = Math.PI / 2;
    orbitGroup.add(ring);
    if (isMale) {
      const innerRing = new THREE.Mesh(trackGeo(parts, new THREE.TorusGeometry(rMajor - 0.036, 0.006, 6, 36)), parts.glowMat);
      innerRing.rotation.set(Math.PI / 2 + 0.42, 0, 0.24);
      orbitGroup.add(innerRing);
    }
    const moonGeo = trackGeo(parts, new THREE.OctahedronGeometry(isMale ? 0.032 : 0.026, 0));
    const moonCount = isMale ? 4 : 3;
    for (let i = 0; i < moonCount; i++) {
      const a = (i / moonCount) * Math.PI * 2;
      const m = new THREE.Mesh(moonGeo, parts.glowMat);
      m.position.set(Math.cos(a) * rMajor, 0, Math.sin(a) * rMajor);
      orbitGroup.add(m);
    }
    parts.torsoGroup.add(orbitGroup);
    parts.floatingParts.orbitRing = orbitGroup;

    if (isMale) {
      addWaistcoatLapels(parts, fit, parts.outfitMat2, parts.underMat, parts.glowMat, true);
      addDoubleBuckleBelt(parts, waistYLocal, fit, parts.underMat, parts.outfitMat2, parts.glowMat, false);
      addStructuredCoatTails(parts, fit, waistYLocal, 0.37, parts.outfitMat1, parts.outfitMat2, {
        backGap: 0.12,
        sideReach: 1.0,
        flare: 0.34,
        pointDrop: 0.055,
        withFrontPanels: true,
      });
    } else {
      // Astral Starlit Gown: constellation sweetheart bodice, full starlit bell-skirt & sheer star overskirt
      addSweetheartCorsetDetail(parts, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { withPendant: true, gemScale: 1.15 });
      addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { bowScale: 1.08, tailLen: 0.3 });
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.015;
      const sRz = hr * fit.sz + 0.015;
      const sY = waistYLocal * fit.sy + 0.004;
      const skGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.32, { flare: 0.72, pleats: 12, pleatAmp: 0.07, scallopAmp: 0.02, highLowDrop: 0.08 }));
      parts.torsoGroup.add(new THREE.Mesh(skGeo, parts.outfitMat1));
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.32, 0.006, { flare: 0.72, pleats: 12, pleatAmp: 0.07, scallopAmp: 0.02, highLowDrop: 0.08 })), parts.outfitMat2));
      addLayeredOverskirt(parts, fit, waistYLocal + 0.004, 0.25, parts.sheerMat, parts.glowMat, { frontGap: 0.58, backGap: 0.08, flare: 0.86, pointDrop: 0.05 });
    }
  } else if (outfitId === 'cyber_frame') {
    for (const ry of [0.02, 0.08, 0.14]) {
      const rr = sampleTorsoRadius(ry, fit);
      const rib = new THREE.Mesh(
        trackGeo(parts, createEllipticalBandGeo(rr * fit.sx + 0.02, rr * fit.sz + 0.02, isMale ? 0.0085 : 0.006, 28)),
        parts.glowMat
      );
      rib.position.y = ry * fit.sy;
      parts.torsoGroup.add(rib);
    }
    if (isMale) {
      addSculptedChestCuirass(parts, fit, parts.outfitMat1, parts.glowMat, { withAbLines: false, withKeel: true });
      const coreRing = new THREE.Mesh(trackGeo(parts, new THREE.TorusGeometry(0.048, 0.01, 8, 18)), parts.outfitMat2);
      coreRing.position.set(0, chestY + 0.01, chestRZ + 0.032);
      parts.torsoGroup.add(coreRing);
      const core = new THREE.Mesh(trackGeo(parts, new THREE.CylinderGeometry(0.038, 0.038, 0.018, 6)), parts.glowMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, chestY + 0.01, chestRZ + 0.03);
      parts.torsoGroup.add(core);
      const belt = addDoubleBuckleBelt(parts, waistYLocal, fit, parts.underMat, parts.outfitMat2, parts.glowMat, false);
      // Articulated twin hip thruster pods with glowing nozzle rings
      const podGeo = trackGeo(parts, new THREE.CylinderGeometry(0.03, 0.044, 0.165, 8));
      const nozGeo = trackGeo(parts, new THREE.TorusGeometry(0.038, 0.007, 6, 16));
      nozGeo.rotateX(Math.PI / 2);
      for (const k of [-1, 1]) {
        const pod = new THREE.Mesh(podGeo, parts.plateMat);
        pod.position.set(k * (belt.rx + 0.038), belt.y - 0.044, -0.02);
        pod.rotation.set(0.28, 0, k * 0.22);
        pod.castShadow = true;
        parts.torsoGroup.add(pod);
        const noz = new THREE.Mesh(nozGeo, parts.glowMat);
        noz.position.set(k * (belt.rx + 0.056), belt.y - 0.122, -0.04);
        noz.rotation.set(0.28, 0, k * 0.22);
        parts.torsoGroup.add(noz);
      }
    } else {
      // Prism Flight Suit: sculpted glowing sweetheart harness, hex reactor core & curved holo-peplum wing panels
      addSweetheartCorsetDetail(parts, fit, parts.glowMat, parts.outfitMat2, parts.glowMat, { gemScale: 1.05 });
      const coreRing = new THREE.Mesh(trackGeo(parts, new THREE.TorusGeometry(0.036, 0.0075, 8, 16)), parts.outfitMat2);
      coreRing.position.set(0, chestY + 0.012, chestRZ + 0.026);
      parts.torsoGroup.add(coreRing);
      const core = new THREE.Mesh(trackGeo(parts, new THREE.CylinderGeometry(0.028, 0.028, 0.018, 6)), parts.glowMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, chestY + 0.012, chestRZ + 0.024);
      parts.torsoGroup.add(core);
      addWaistRibbonBow(parts, waistYLocal, fit, parts.underMat, parts.glowMat, parts.glowMat, { withBackBow: false });
      addLayeredOverskirt(parts, fit, waistYLocal + 0.004, 0.18, parts.sheerMat, parts.glowMat, { frontGap: 0.72, backGap: 0.16, flare: 1.08, pointDrop: 0.055 });
    }
  } else if (outfitId === 'nocturne_coat') {
    if (isMale) {
      // Vampire Lord Coat: sweeping curved high bat-wing collar, crimson/violet lapels, cravat & pointed tails
      const colPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        const a = THREE.MathUtils.lerp(Math.PI * 0.45, Math.PI * 1.55, u);
        const rise = Math.sin(u * Math.PI) * 0.135 + 0.045;
        colPts.push(new THREE.Vector3(Math.sin(a) * (neckRX + 0.075), neckY + rise, Math.cos(a) * (neckRZ + 0.062)));
      }
      const colRim = new THREE.Mesh(
        trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(colPts), 24, 0.014, 6, false)),
        parts.outfitMat2
      );
      parts.torsoGroup.add(colRim);
      const colShape = new THREE.Shape();
      colShape.moveTo(-0.23, 0);
      colShape.quadraticCurveTo(-0.22, 0.18, -0.07, 0.13);
      colShape.quadraticCurveTo(0, 0.2, 0.07, 0.13);
      colShape.quadraticCurveTo(0.22, 0.18, 0.23, 0);
      colShape.closePath();
      const highCol = new THREE.Mesh(
        trackGeo(parts, new THREE.ExtrudeGeometry(colShape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 2 })),
        parts.outfitMat1
      );
      highCol.position.set(0, neckY - 0.014, -(neckRZ + 0.022));
      highCol.rotation.x = -0.24;
      highCol.castShadow = true;
      parts.torsoGroup.add(highCol);

      addWaistcoatLapels(parts, fit, parts.outfitMat2, parts.underMat, parts.glowMat, true);
      addDoubleBuckleBelt(parts, waistYLocal, fit, parts.underMat, parts.outfitMat2, parts.glowMat, false);
      addStructuredCoatTails(parts, fit, waistYLocal, 0.39, parts.outfitMat1, parts.outfitMat2, {
        backGap: 0.09,
        sideReach: 0.98,
        flare: 0.38,
        pointDrop: 0.075,
        withFrontPanels: true,
      });
    } else {
      // Nocturne Gothic Dress: laced velvet corset, cameo brooch, sweeping bat collar & pointed gothic bustle gown
      const colPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const a = THREE.MathUtils.lerp(Math.PI * 0.48, Math.PI * 1.52, u);
        const rise = Math.sin(u * Math.PI) * 0.098 + 0.032;
        colPts.push(new THREE.Vector3(Math.sin(a) * (neckRX + 0.062), neckY + rise, Math.cos(a) * (neckRZ + 0.052)));
      }
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(colPts), 22, 0.011, 6, false)), parts.outfitMat2));
      const colShape = new THREE.Shape();
      colShape.moveTo(-0.19, 0);
      colShape.quadraticCurveTo(-0.17, 0.125, -0.06, 0.095);
      colShape.quadraticCurveTo(0, 0.145, 0.06, 0.095);
      colShape.quadraticCurveTo(0.17, 0.125, 0.19, 0);
      colShape.closePath();
      const highCol = new THREE.Mesh(
        trackGeo(parts, new THREE.ExtrudeGeometry(colShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 2 })),
        parts.outfitMat1
      );
      highCol.position.set(0, neckY - 0.015, -(neckRZ + 0.016));
      highCol.rotation.x = -0.3;
      parts.torsoGroup.add(highCol);

      addSweetheartCorsetDetail(parts, fit, parts.outfitMat2, parts.underMat, parts.glowMat, { withLacing: true, withPendant: true });
      addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { bowScale: 1.2, tailLen: 0.34 });
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.015;
      const sRz = hr * fit.sz + 0.015;
      const sY = waistYLocal * fit.sy + 0.004;
      const skGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.27, { flare: 0.78, pleats: 10, pleatAmp: 0.09, scallopAmp: 0.044, highLowDrop: 0.11 }));
      parts.torsoGroup.add(new THREE.Mesh(skGeo, parts.outfitMat1));
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.27, 0.006, { flare: 0.78, pleats: 10, pleatAmp: 0.09, scallopAmp: 0.044, highLowDrop: 0.11 })), parts.outfitMat2));
      addLayeredOverskirt(parts, fit, waistYLocal + 0.006, 0.23, parts.underMat, parts.outfitMat2, { frontGap: 0.62, backGap: 0.08, flare: 0.9, pointDrop: 0.068 });
    }
  } else {
    // 'cirrus_tunic': Female puffy cloud dress vs Male sky-knight mantle tunic
    if (isMale) {
      addWaistcoatLapels(parts, fit, parts.outfitMat2, parts.fluffMat, parts.glowMat, true);
      addCleanBaldric(parts, fit, 1, parts.glowMat, parts.outfitMat2, 0.015, true);
      addDoubleBuckleBelt(parts, waistYLocal, fit, parts.underMat, parts.glowMat, parts.glowMat, true);
      addStructuredCoatTails(parts, fit, waistYLocal, 0.3, parts.outfitMat1, parts.glowMat, {
        backGap: 0.14,
        sideReach: 1.02,
        flare: 0.34,
        pointDrop: 0.04,
        withFrontPanels: true,
      });
    } else {
      // Cirrus Puff Dress: sky sweetheart bodice, cloud-puff hem skirt & star ribbon back bow
      addSweetheartCorsetDetail(parts, fit, parts.glowMat, parts.fluffMat, parts.glowMat, { withLacing: true, withPendant: true });
      addWaistRibbonBow(parts, waistYLocal, fit, parts.outfitMat2, parts.glowMat, parts.glowMat, { bowScale: 1.18, tailLen: 0.28 });
      const hr = sampleTorsoRadius(waistYLocal, fit);
      const sRx = hr * fit.sx + 0.015;
      const sRz = hr * fit.sz + 0.015;
      const sY = waistYLocal * fit.sy + 0.004;
      const skGeo = trackGeo(parts, createFlutedSkirtGeo(sRx, sRz, sY, 0.23, { flare: 0.82, pleats: 10, pleatAmp: 0.08, scallopAmp: 0.022 }));
      parts.torsoGroup.add(new THREE.Mesh(skGeo, parts.outfitMat1));
      parts.torsoGroup.add(new THREE.Mesh(trackGeo(parts, createFlutedSkirtHemTrimGeo(sRx, sRz, sY, 0.23, 0.015, { flare: 0.82, pleats: 10, pleatAmp: 0.08, scallopAmp: 0.022 })), parts.fluffMat));
    }
  }

  // ==================== 3. FOREARM BRACERS (Female dainty wristlets vs Male full gauntlets) ====================
  const cuffTopY = isMale ? -0.036 : -0.106;
  const cuffGeo = trackGeo(
    parts,
    new THREE.LatheGeometry(
      isMale
        ? [
            new THREE.Vector2(0.037, -0.18),
            new THREE.Vector2(0.045, -0.15),
            new THREE.Vector2(0.052, -0.112),
            new THREE.Vector2(0.052, -0.055),
            new THREE.Vector2(0.055, cuffTopY),
            new THREE.Vector2(0.046, cuffTopY + 0.003),
          ]
        : [
            new THREE.Vector2(0.0345, -0.172),
            new THREE.Vector2(0.039, -0.148),
            new THREE.Vector2(0.0435, -0.116),
            new THREE.Vector2(0.0425, cuffTopY),
            new THREE.Vector2(0.039, cuffTopY + 0.002),
          ],
      18
    )
  );
  const wristRimGeo = trackGeo(parts, new THREE.TorusGeometry(isMale ? 0.038 : 0.0345, isMale ? 0.0065 : 0.004, 8, 18));
  wristRimGeo.rotateX(Math.PI / 2);
  const upperRimGeo = trackGeo(parts, new THREE.TorusGeometry(isMale ? 0.054 : 0.042, isMale ? 0.0065 : 0.004, 8, 18));
  upperRimGeo.rotateX(Math.PI / 2);
  const cuffMainMat =
    outfitId === 'luna_velvet' || outfitId === 'cirrus_tunic'
      ? parts.fluffMat
      : isMale && isArmoredMale
      ? parts.plateMat
      : outfitId === 'cyber_frame'
      ? parts.outfitMat1
      : parts.outfitMat2;
  const cuffTrimMat = outfitId === 'cyber_frame' || outfitId === 'prism_regalia' ? parts.glowMat : parts.outfitMat2;
  const miniWingGeo = trackGeo(
    parts,
    new THREE.ExtrudeGeometry(createTinyWingShape(isMale ? 0.96 : 0.78), { depth: 0.006, bevelEnabled: false })
  );

  for (const [grp, k] of [
    [parts.bracerL, -1],
    [parts.bracerR, 1],
  ] as const) {
    const cMesh = new THREE.Mesh(cuffGeo, cuffMainMat);
    cMesh.castShadow = true;
    grp.add(cMesh);
    const rBot = new THREE.Mesh(wristRimGeo, cuffTrimMat);
    rBot.position.y = isMale ? -0.175 : -0.17;
    grp.add(rBot);
    const rTop = new THREE.Mesh(upperRimGeo, cuffTrimMat);
    rTop.position.y = cuffTopY;
    grp.add(rTop);
    if (isMale) {
      // Sculpted knuckle/hand-back guard plate
      const handGuard = new THREE.Mesh(
        trackGeo(parts, new THREE.BoxGeometry(0.052, 0.032, 0.022)),
        cuffMainMat
      );
      handGuard.position.set(0, -0.198, -0.024);
      grp.add(handGuard);
    }
    if (outfitId === 'wyvern_armor' || outfitId === 'nocturne_coat') {
      const spike = new THREE.Mesh(
        trackGeo(parts, new THREE.ConeGeometry(isMale ? 0.019 : 0.013, isMale ? 0.095 : 0.056, 5)),
        parts.glowMat
      );
      spike.position.set(k * (isMale ? 0.06 : 0.046), -0.095, -0.015);
      spike.rotation.z = -k * 0.85;
      grp.add(spike);
    } else if (outfitId === 'seraphim_robe' || outfitId === 'cirrus_tunic' || outfitId === 'fairy_gossamer') {
      const w = new THREE.Mesh(miniWingGeo, parts.glowMat);
      w.position.set(k * (isMale ? 0.054 : 0.042), isMale ? -0.085 : -0.125, -0.01);
      w.scale.set(k, 1, 1);
      w.rotation.y = k * 0.45;
      grp.add(w);
    } else if (outfitId === 'cyber_frame') {
      const ring = new THREE.Mesh(
        trackGeo(parts, new THREE.TorusGeometry(isMale ? 0.064 : 0.05, 0.006, 8, 18)),
        parts.glowMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.115;
      grp.add(ring);
    }
  }

  // ==================== 4. FOOTWEAR (Female graceful slippers vs Male knee-poleyn greaves & cuffed boots) ====================
  const greaveTopY = isMale ? -0.036 : -0.235;
  const greaveGeo = trackGeo(
    parts,
    new THREE.LatheGeometry(
      isMale
        ? [
            new THREE.Vector2(0.044, -0.342),
            new THREE.Vector2(0.053, -0.305),
            new THREE.Vector2(0.068, -0.22),
            new THREE.Vector2(0.08, -0.132),
            new THREE.Vector2(0.078, greaveTopY - 0.018),
            new THREE.Vector2(0.084, greaveTopY),
            new THREE.Vector2(0.068, greaveTopY + 0.004),
          ]
        : [
            new THREE.Vector2(0.039, -0.34),
            new THREE.Vector2(0.046, -0.305),
            new THREE.Vector2(0.055, greaveTopY),
            new THREE.Vector2(0.049, greaveTopY + 0.003),
          ],
      20
    )
  );
  const greaveTopGeo = trackGeo(
    parts,
    new THREE.TorusGeometry(isMale ? 0.08 : 0.054, isMale ? 0.011 : 0.006, 8, 22)
  );
  greaveTopGeo.rotateX(Math.PI / 2);
  const ankleRingGeo = trackGeo(
    parts,
    new THREE.TorusGeometry(isMale ? 0.056 : 0.047, isMale ? 0.0085 : 0.006, 8, 20)
  );
  ankleRingGeo.rotateX(Math.PI / 2);
  const bootMat =
    outfitId === 'wyvern_armor' || outfitId === 'nocturne_coat' || outfitId === 'cyber_frame'
      ? parts.underMat
      : outfitId === 'solar_plume' || outfitId === 'seraphim_robe'
      ? parts.plateMat
      : parts.underMat;
  const [fsx, fsy, fsz] = footScale;
  const bootCapGeo = trackGeo(parts, new THREE.SphereGeometry(0.115, 16, 12));
  bootCapGeo.scale(fsx * (isMale ? 1.18 : 1.04), fsy * (isMale ? 1.16 : 0.96), fsz * (isMale ? 1.18 : 1.06));
  const soleGeo = trackGeo(parts, new THREE.CylinderGeometry(0.108 * fsx, 0.116 * fsx, isMale ? 0.036 : 0.018, 16));
  soleGeo.scale(1.0, 1.0, fsz * 1.2);

  for (const [grp, k] of [
    [parts.greaveL, -1],
    [parts.greaveR, 1],
  ] as const) {
    const gMesh = new THREE.Mesh(greaveGeo, bootMat);
    gMesh.castShadow = true;
    grp.add(gMesh);

    const topRim = new THREE.Mesh(
      greaveTopGeo,
      outfitId === 'luna_velvet' || outfitId === 'cirrus_tunic'
        ? parts.fluffMat
        : isMale && isArmoredMale
        ? parts.outfitMat2
        : parts.outfitMat2
    );
    topRim.position.y = greaveTopY;
    grp.add(topRim);

    const aRim = new THREE.Mesh(ankleRingGeo, outfitId === 'cyber_frame' ? parts.glowMat : parts.outfitMat2);
    aRim.position.y = -0.295;
    grp.add(aRim);

    // Male sculpted knee poleyn dome + shin ridge; Female sleek satin lace-up front or ankle gem bow
    if (isMale) {
      const knee = new THREE.Mesh(trackGeo(parts, new THREE.SphereGeometry(0.062, 12, 10)), isArmoredMale ? parts.plateMat : parts.outfitMat2);
      knee.position.set(0, -0.014, 0.056);
      knee.scale.set(0.95, 1.08, 0.72);
      grp.add(knee);
      const kneeGem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.02, 0)), isArmoredMale ? parts.glowMat : parts.outfitMat2);
      kneeGem.position.set(0, -0.014, 0.098);
      kneeGem.scale.set(0.85, 1.15, 0.48);
      grp.add(kneeGem);
      const shinBar = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.016, 0.21, 0.018)), outfitId === 'cyber_frame' ? parts.glowMat : parts.outfitMat2);
      shinBar.position.set(0, -0.17, 0.072);
      shinBar.rotation.x = 0.08;
      grp.add(shinBar);
    } else {
      // Dainty ankle bow/clasp jewel + subtle vertical boot lace trim
      const lace = new THREE.Mesh(trackGeo(parts, new THREE.BoxGeometry(0.01, 0.085, 0.012)), parts.outfitMat2);
      lace.position.set(0, -0.285, 0.048);
      grp.add(lace);
      const fGem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.015, 0)), parts.glowMat);
      fGem.position.set(0, -0.242, 0.062);
      fGem.scale.set(0.88, 1.15, 0.46);
      grp.add(fGem);
    }

    const bCap = new THREE.Mesh(bootCapGeo, bootMat);
    bCap.position.set(0, -0.342, 0.032);
    bCap.castShadow = true;
    grp.add(bCap);
    const sole = new THREE.Mesh(soleGeo, parts.outfitMat2);
    sole.position.set(0, isMale ? -0.404 : -0.394, 0.03);
    grp.add(sole);

    if (
      outfitId === 'seraphim_robe' ||
      outfitId === 'cirrus_tunic' ||
      outfitId === 'fairy_gossamer' ||
      outfitId === 'swallowtail_gown'
    ) {
      const aw = new THREE.Mesh(miniWingGeo, parts.glowMat);
      aw.position.set(k * (isMale ? 0.062 : 0.048), isMale ? -0.12 : -0.278, -0.024);
      aw.scale.set(k * 1.18, 1.18, 1);
      aw.rotation.y = k * 0.42;
      grp.add(aw);
    } else if (outfitId === 'cyber_frame') {
      const thruster = new THREE.Mesh(
        trackGeo(parts, new THREE.TorusGeometry(isMale ? 0.078 : 0.06, isMale ? 0.01 : 0.007, 8, 22)),
        parts.glowMat
      );
      thruster.rotation.x = Math.PI / 2;
      thruster.position.y = -0.298;
      grp.add(thruster);
    }
  }

  // ==================== 5. DISTINCT FEMALE vs MALE HEAD LORE ACCESSORIES ====================
  if (outfitId === 'seraphim_robe') {
    const haloGrp = new THREE.Group();
    haloGrp.position.set(0, 0.56, -0.02);
    const ring = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(isMale ? 0.31 : 0.27, isMale ? 0.022 : 0.014, 12, 40)),
      parts.glowMat
    );
    ring.rotation.x = Math.PI / 2 + 0.14;
    haloGrp.add(ring);
    if (isMale) {
      const outer = new THREE.Mesh(trackGeo(parts, new THREE.TorusGeometry(0.36, 0.01, 8, 36)), parts.outfitMat2);
      outer.rotation.x = Math.PI / 2 + 0.14;
      haloGrp.add(outer);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(trackGeo(parts, new THREE.ConeGeometry(0.018, 0.095, 4)), parts.glowMat);
        ray.position.set(Math.cos(a) * 0.38, Math.sin(a) * -0.05, Math.sin(a) * 0.38);
        ray.rotation.set(Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4);
        haloGrp.add(ray);
      }
    }
    parts.headAccGroup.add(haloGrp);
    parts.floatingParts.halo = haloGrp;
  } else if (outfitId === 'wyvern_armor') {
    const hRad = isMale ? 0.054 : 0.032;
    const hLen = isMale ? 1.15 : 0.85;
    for (const k of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(k * 0.21, 0.26, 0.06),
        new THREE.Vector3(k * (0.34 + (isMale ? 0.04 : 0)), 0.42 * hLen + 0.06, -0.02),
        new THREE.Vector3(k * (0.38 + (isMale ? 0.06 : 0)), 0.58 * hLen + 0.04, -0.18),
        new THREE.Vector3(k * 0.28, 0.66 * hLen + 0.04, isMale ? -0.36 : -0.28),
      ]);
      const horn = new THREE.Mesh(trackGeo(parts, new THREE.TubeGeometry(curve, 18, hRad, 10, false)), parts.outfitMat2);
      horn.castShadow = true;
      parts.headAccGroup.add(horn);
      const tip = new THREE.Mesh(trackGeo(parts, new THREE.ConeGeometry(hRad * 0.86, isMale ? 0.16 : 0.11, 8)), parts.glowMat);
      tip.position.set(k * 0.27, 0.67 * hLen + 0.04, isMale ? -0.38 : -0.3);
      tip.rotation.set(-0.95, 0, k * 0.48);
      parts.headAccGroup.add(tip);
    }
  } else if (outfitId === 'swallowtail_gown' || outfitId === 'luna_velvet') {
    if (isMale) {
      const circlet = new THREE.Mesh(
        trackGeo(parts, new THREE.TorusGeometry(0.375, 0.016, 8, 32, Math.PI * 1.25)),
        parts.outfitMat2
      );
      circlet.rotation.x = Math.PI / 2 - 0.12;
      circlet.rotation.z = Math.PI * 0.875;
      circlet.position.set(0, 0.25, 0.04);
      parts.headAccGroup.add(circlet);
      for (const k of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(k * 0.18, 0.28, 0.22),
          new THREE.Vector3(k * 0.34, 0.42, 0.1),
          new THREE.Vector3(k * 0.42, 0.56, -0.06),
        ]);
        const crest = new THREE.Mesh(
          trackGeo(parts, new THREE.TubeGeometry(curve, 14, outfitId === 'luna_velvet' ? 0.022 : 0.015, 8, false)),
          outfitId === 'luna_velvet' ? parts.fluffMat : parts.outfitMat2
        );
        parts.headAccGroup.add(crest);
        const gem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.04, 0)), parts.glowMat);
        gem.position.set(k * 0.42, 0.56, -0.06);
        parts.headAccGroup.add(gem);
      }
    } else {
      for (const k of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(k * 0.09, 0.36, 0.12),
          new THREE.Vector3(k * 0.16, 0.54, 0.18),
          new THREE.Vector3(k * 0.26, 0.66, 0.14),
          new THREE.Vector3(k * 0.31, 0.62, 0.08),
        ]);
        const ant = new THREE.Mesh(
          trackGeo(parts, new THREE.TubeGeometry(curve, 16, outfitId === 'luna_velvet' ? 0.016 : 0.011, 8, false)),
          outfitId === 'luna_velvet' ? parts.fluffMat : parts.outfitMat2
        );
        parts.headAccGroup.add(ant);
        const orb = new THREE.Mesh(trackGeo(parts, new THREE.SphereGeometry(0.036, 10, 8)), parts.glowMat);
        orb.position.set(k * 0.31, 0.62, 0.08);
        parts.headAccGroup.add(orb);
      }
      if (outfitId === 'luna_velvet') {
        const moon = new THREE.Mesh(trackGeo(parts, new THREE.TorusGeometry(0.068, 0.016, 8, 22, Math.PI * 1.45)), parts.glowMat);
        moon.position.set(0, 0.25, 0.39);
        moon.rotation.z = Math.PI * 0.78;
        parts.headAccGroup.add(moon);
      }
    }
  } else if (outfitId === 'prism_regalia') {
    const cGrp = new THREE.Group();
    cGrp.position.set(0, isMale ? 0.44 : 0.49, 0);
    const sGeo = trackGeo(parts, new THREE.OctahedronGeometry(isMale ? 0.074 : 0.056, 0));
    const count = isMale ? 8 : 6;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const sh = new THREE.Mesh(sGeo, i % 2 === 0 ? parts.glowMat : parts.sheerMat);
      sh.position.set(Math.cos(a) * (isMale ? 0.38 : 0.33), Math.sin(a * 2) * 0.03, Math.sin(a) * (isMale ? 0.38 : 0.33));
      sh.scale.set(isMale ? 0.6 : 0.5, isMale ? 1.65 : 1.38, isMale ? 0.6 : 0.5);
      cGrp.add(sh);
    }
    parts.headAccGroup.add(cGrp);
    parts.floatingParts.crystalRing = cGrp;
  } else if (outfitId === 'solar_plume') {
    const band = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(0.375, isMale ? 0.022 : 0.014, 10, 32, Math.PI * 1.25)),
      parts.outfitMat2
    );
    band.rotation.x = Math.PI / 2 - 0.14;
    band.rotation.z = Math.PI * 0.875;
    band.position.set(0, 0.27, 0.06);
    parts.headAccGroup.add(band);
    const spikes = isMale ? 3 : 2;
    for (let i = -spikes; i <= spikes; i++) {
      const h = (isMale ? 0.28 : 0.22) - Math.abs(i) * 0.044;
      const ray = new THREE.Mesh(
        trackGeo(parts, new THREE.ConeGeometry(isMale ? 0.04 : 0.03, Math.max(0.08, h), 5)),
        i === 0 ? parts.glowMat : parts.outfitMat2
      );
      ray.position.set(i * 0.1, 0.38 + Math.max(0.08, h) * 0.22, 0.34 - Math.abs(i) * 0.05);
      ray.rotation.set(-0.22, 0, -i * 0.2);
      parts.headAccGroup.add(ray);
    }
  } else if (outfitId === 'blossom_garb') {
    if (isMale) {
      const circlet = new THREE.Mesh(
        trackGeo(parts, new THREE.TorusGeometry(0.378, 0.018, 8, 32, Math.PI * 1.25)),
        parts.outfitMat2
      );
      circlet.rotation.x = Math.PI / 2 - 0.1;
      circlet.rotation.z = Math.PI * 0.875;
      circlet.position.set(0, 0.24, 0.04);
      parts.headAccGroup.add(circlet);
      const flGeo = trackGeo(parts, new THREE.SphereGeometry(0.05, 10, 8));
      for (const k of [-1, 1]) {
        const fl = new THREE.Mesh(flGeo, parts.outfitMat1);
        fl.position.set(k * 0.34, 0.27, 0.18);
        fl.scale.set(1.15, 0.72, 1.15);
        parts.headAccGroup.add(fl);
      }
      const center = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.056, 0)), parts.glowMat);
      center.position.set(0, 0.27, 0.38);
      parts.headAccGroup.add(center);
    } else {
      const wreath = new THREE.Mesh(trackGeo(parts, new THREE.TorusGeometry(0.365, 0.016, 8, 32)), parts.outfitMat2);
      wreath.rotation.x = Math.PI / 2 + 0.12;
      wreath.position.set(0, 0.26, 0.02);
      parts.headAccGroup.add(wreath);
      const flGeo = trackGeo(parts, new THREE.SphereGeometry(0.046, 10, 8));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const fl = new THREE.Mesh(flGeo, i % 2 === 0 ? parts.outfitMat1 : parts.glowMat);
        fl.position.set(Math.cos(a) * 0.37, 0.28 - Math.sin(a) * 0.04, Math.sin(a) * 0.37);
        fl.scale.set(1.15, 0.72, 1.15);
        parts.headAccGroup.add(fl);
      }
    }
  } else if (outfitId === 'astral_vestment') {
    const haloGrp = new THREE.Group();
    haloGrp.position.set(0, 0.36, -0.22);
    const moon = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(isMale ? 0.39 : 0.32, isMale ? 0.024 : 0.016, 10, 36, Math.PI * 1.55)),
      parts.outfitMat2
    );
    moon.rotation.z = Math.PI * 0.72;
    haloGrp.add(moon);
    if (isMale) {
      const outer = new THREE.Mesh(trackGeo(parts, new THREE.TorusGeometry(0.46, 0.01, 8, 40)), parts.glowMat);
      haloGrp.add(outer);
    }
    const star = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(isMale ? 0.095 : 0.075, 0)), parts.glowMat);
    star.position.set(0, isMale ? 0.42 : 0.34, 0);
    star.scale.set(0.85, 1.25, 0.48);
    haloGrp.add(star);
    parts.headAccGroup.add(haloGrp);
    parts.floatingParts.halo = haloGrp;
  } else if (outfitId === 'cyber_frame') {
    const visorArc = isMale ? Math.PI * 0.78 : Math.PI * 0.54;
    const visor = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(0.418, isMale ? 0.032 : 0.018, 8, 28, visorArc)),
      parts.sheerMat
    );
    visor.position.set(0, 0.02, 0.02);
    visor.rotation.x = Math.PI / 2;
    visor.rotation.z = (Math.PI - visorArc) * 0.5;
    parts.headAccGroup.add(visor);
    for (const k of [-1, 1]) {
      const pod = new THREE.Mesh(
        trackGeo(parts, new THREE.CylinderGeometry(isMale ? 0.088 : 0.066, isMale ? 0.088 : 0.066, 0.038, 12)),
        parts.outfitMat1
      );
      pod.rotation.z = Math.PI / 2;
      pod.position.set(k * 0.425, 0.02, 0.02);
      parts.headAccGroup.add(pod);
      const glowRing = new THREE.Mesh(
        trackGeo(parts, new THREE.TorusGeometry(isMale ? 0.09 : 0.068, 0.01, 8, 16)),
        parts.glowMat
      );
      glowRing.rotation.y = Math.PI / 2;
      glowRing.position.set(k * 0.442, 0.02, 0.02);
      parts.headAccGroup.add(glowRing);
      const fin = new THREE.Mesh(
        trackGeo(parts, new THREE.BoxGeometry(0.022, isMale ? 0.34 : 0.2, 0.062)),
        parts.glowMat
      );
      fin.position.set(k * 0.44, isMale ? 0.22 : 0.15, -0.05);
      fin.rotation.set(-0.35, 0, -k * 0.22);
      parts.headAccGroup.add(fin);
    }
  } else if (outfitId === 'nocturne_coat') {
    if (isMale) {
      const circlet = new THREE.Mesh(
        trackGeo(parts, new THREE.TorusGeometry(0.378, 0.018, 8, 32, Math.PI * 1.25)),
        parts.outfitMat2
      );
      circlet.rotation.x = Math.PI / 2 - 0.1;
      circlet.rotation.z = Math.PI * 0.875;
      circlet.position.set(0, 0.25, 0.04);
      parts.headAccGroup.add(circlet);
      const wGeo = trackGeo(parts, new THREE.ExtrudeGeometry(createTinyWingShape(2.5), { depth: 0.014, bevelEnabled: false }));
      for (const k of [-1, 1]) {
        const bw = new THREE.Mesh(wGeo, parts.outfitMat2);
        bw.position.set(k * 0.22, 0.3, 0.12);
        bw.scale.set(k, 1, 1);
        bw.rotation.set(-0.18, k * 0.28, k * 0.56);
        parts.headAccGroup.add(bw);
      }
    } else {
      const wGeo = trackGeo(parts, new THREE.ExtrudeGeometry(createTinyWingShape(2.0), { depth: 0.01, bevelEnabled: false }));
      for (const k of [-1, 1]) {
        const bw = new THREE.Mesh(wGeo, parts.outfitMat2);
        bw.position.set(k * 0.15, 0.34, 0.1);
        bw.scale.set(k, 1, 1);
        bw.rotation.set(-0.2, k * 0.22, k * 0.72);
        parts.headAccGroup.add(bw);
      }
    }
    const gem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.062, 0)), parts.glowMat);
    gem.position.set(0, 0.27, 0.36);
    gem.scale.set(0.85, 1.25, 0.48);
    parts.headAccGroup.add(gem);
  } else if (outfitId === 'cirrus_tunic') {
    if (isMale) {
      const circlet = new THREE.Mesh(
        trackGeo(parts, new THREE.TorusGeometry(0.376, 0.018, 8, 32, Math.PI * 1.25)),
        parts.glowMat
      );
      circlet.rotation.x = Math.PI / 2 - 0.1;
      circlet.rotation.z = Math.PI * 0.875;
      circlet.position.set(0, 0.25, 0.04);
      parts.headAccGroup.add(circlet);
      const wingGeo = trackGeo(parts, new THREE.ExtrudeGeometry(createTinyWingShape(1.9), { depth: 0.01, bevelEnabled: false }));
      for (const k of [-1, 1]) {
        const w = new THREE.Mesh(wingGeo, parts.fluffMat);
        w.position.set(k * 0.3, 0.28, 0.14);
        w.scale.set(k, 1, 1);
        w.rotation.y = k * 0.36;
        parts.headAccGroup.add(w);
      }
    } else {
      const nGrp = new THREE.Group();
      nGrp.position.set(0, 0.56, 0.02);
      const pGeo = trackGeo(parts, new THREE.SphereGeometry(0.088, 12, 10));
      for (const [px, py, pz, sc] of [
        [0, 0.02, 0, 1.0],
        [-0.1, 0, 0, 0.8],
        [0.1, 0, 0, 0.8],
        [-0.04, 0.04, 0.05, 0.65],
      ]) {
        const pf = new THREE.Mesh(pGeo, parts.fluffMat);
        pf.position.set(px, py, pz);
        pf.scale.setScalar(sc);
        nGrp.add(pf);
      }
      const star = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.068, 0)), parts.glowMat);
      star.position.set(0.08, 0.11, 0.08);
      nGrp.add(star);
      parts.headAccGroup.add(nGrp);
      parts.floatingParts.nimbusCrown = nGrp;
    }
  } else {
    const band = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(0.372, isMale ? 0.017 : 0.011, 8, 32, Math.PI * (isMale ? 1.25 : 1.15))),
      parts.outfitMat2
    );
    band.rotation.x = Math.PI / 2 - (isMale ? 0.1 : 0.18);
    band.rotation.z = Math.PI * (isMale ? 0.875 : 0.925);
    band.position.set(0, isMale ? 0.25 : 0.28, 0.05);
    parts.headAccGroup.add(band);
    if (isMale) {
      const leafGeo = trackGeo(parts, new THREE.ExtrudeGeometry(createPetalShape(0.048, 0.14, true), { depth: 0.008, bevelEnabled: false }));
      for (const k of [-1, 1]) {
        const lf = new THREE.Mesh(leafGeo, parts.outfitMat2);
        lf.position.set(k * 0.24, 0.3, 0.24);
        lf.rotation.set(-0.2, k * 0.45, k * 2.2);
        parts.headAccGroup.add(lf);
      }
      const gem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.048, 0)), parts.glowMat);
      gem.position.set(0, 0.27, 0.38);
      parts.headAccGroup.add(gem);
    } else {
      for (const [ax, ay, az, sc] of [
        [0, 0.37, 0.36, 1.2],
        [-0.13, 0.33, 0.33, 0.82],
        [0.13, 0.33, 0.33, 0.82],
      ]) {
        const dew = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.048, 0)), parts.glowMat);
        dew.position.set(ax, ay, az);
        dew.scale.set(0.8 * sc, 1.22 * sc, 0.5 * sc);
        parts.headAccGroup.add(dew);
      }
    }
  }
}

export interface UpdateWingRegaliaOpts {
  visibleOutfit: boolean;
  visibleAcc: boolean;
  outfitId?: string;
  wingStyle?: string;
  outfitCol1?: string;
  outfitCol2?: string;
  glowCol?: string;
  form: MerfolkForm;
  torsoCenterY?: number;
  torsoScale?: [number, number, number];
  armScale?: [number, number, number];
  legScale?: [number, number, number];
  calfScale?: [number, number, number];
  footScale?: [number, number, number];
  breathX?: number;
  breathZ?: number;
  isHuman?: boolean;
  isSlime?: boolean;
  time: number;
  revealScale?: number;
  partReveals?: {
    boots: number;
    legs: number;
    torso: number;
    arms: number;
    head: number;
  };
  transformGlowBoost?: number;
}

const _cTmp1 = new THREE.Color();
const _cTmp2 = new THREE.Color();
const _DARK_BASE = new THREE.Color(0x1f2530);
const _STEEL_BASE = new THREE.Color(0xdde6f0);

export function updateWingRegaliaParts(parts: WingRegaliaParts, opts: UpdateWingRegaliaOpts): boolean {
  const showAny = opts.visibleOutfit || opts.visibleAcc;
  const isMale = opts.form === 'male';
  const isSlime = opts.isSlime ?? false;
  const pr = opts.partReveals;

  parts.torsoGroup.visible = opts.visibleOutfit && (!pr || pr.torso > 0.01);
  parts.sleeveL.visible = opts.visibleOutfit && !isSlime && (!pr || pr.arms > 0.01);
  parts.sleeveR.visible = opts.visibleOutfit && !isSlime && (!pr || pr.arms > 0.01);
  parts.thighL.visible = opts.visibleOutfit && !isSlime && (!pr || pr.legs > 0.01);
  parts.thighR.visible = opts.visibleOutfit && !isSlime && (!pr || pr.legs > 0.01);
  parts.bracerL.visible = opts.visibleAcc && (!pr || pr.arms > 0.01);
  parts.bracerR.visible = opts.visibleAcc && (!pr || pr.arms > 0.01);
  parts.greaveL.visible = opts.visibleAcc && !isSlime && (!pr || pr.boots > 0.01);
  parts.greaveR.visible = opts.visibleAcc && !isSlime && (!pr || pr.boots > 0.01);
  parts.headAccGroup.visible = opts.visibleAcc && (!pr || pr.head > 0.01);

  if (!showAny) return false;

  const outfitDef = getWingOutfitDef(opts.outfitId, opts.wingStyle);
  const [tsx, tsy, tsz] = opts.torsoScale ?? [0.8, 1.02, 0.75];
  const [asx, asy, asz] = opts.armScale ?? [0.84, 1.04, 0.84];
  const [lsx, lsy, lsz] = opts.legScale ?? [0.92, 1.0, 0.92];
  const [csx, csy, csz] = opts.calfScale ?? [0.88, 1.0, 0.88];
  const [fsx, fsy, fsz] = opts.footScale ?? [0.82, 0.68, 1.08];
  const isHuman = opts.isHuman ?? true;
  const torsoCenterY = opts.torsoCenterY ?? (isSlime ? 0.38 : 0.16);

  const buildKey = `${outfitDef.id}|${opts.form}|${isHuman ? 1 : 0}|${isSlime ? 1 : 0}|${tsx.toFixed(2)}_${tsy.toFixed(2)}_${tsz.toFixed(2)}|${fsx.toFixed(2)}_${fsy.toFixed(2)}_${fsz.toFixed(2)}`;
  if (parts.lastBuildKey !== buildKey) {
    parts.lastBuildKey = buildKey;
    rebuildWingRegalia(
      parts,
      outfitDef.id,
      { sx: tsx, sy: tsy, sz: tsz, form: opts.form, isHuman, isSlime },
      [fsx, fsy, fsz]
    );
  }

  const col1 = opts.outfitCol1 || outfitDef.defaultCol1;
  const col2 = opts.outfitCol2 || outfitDef.defaultCol2;
  const glow = opts.glowCol || outfitDef.defaultGlow;

  const isMetalMain =
    outfitDef.id === 'wyvern_armor' ||
    outfitDef.id === 'prism_regalia' ||
    outfitDef.id === 'solar_plume' ||
    outfitDef.id === 'cyber_frame';

  parts.outfitMat1.color.set(col1);
  parts.outfitMat1.metalness = isMetalMain ? (isMale ? 0.48 : 0.38) : 0.12;
  parts.outfitMat1.roughness = isMetalMain ? 0.34 : 0.54;
  parts.outfitMat2.color.set(col2);

  // Derive rich darker matte leather/trouser & brushed forged plate tones from chosen colors
  _cTmp1.set(col1);
  _cTmp2.set(col2);
  parts.underMat.color.copy(_cTmp1).multiplyScalar(0.28).lerp(_DARK_BASE, 0.58);
  parts.plateMat.color.copy(_cTmp1).lerp(_cTmp2, 0.25).lerp(_STEEL_BASE, 0.42);
  parts.liningMat.color.copy(_cTmp1).multiplyScalar(0.45).lerp(_cTmp2, 0.3);

  const glowBoost = Math.max(0, opts.transformGlowBoost ?? 0);
  parts.sheerMat.color.set(col1);
  parts.sheerMat.emissive.set(glow);
  parts.sheerMat.emissiveIntensity = 0.22 + glowBoost * 0.65;
  parts.glowMat.color.set(glow);
  parts.glowMat.emissive.set(glow);
  parts.glowMat.emissiveIntensity = 0.68 + Math.sin(opts.time * 4.2) * 0.18 + glowBoost * 1.15;
  parts.outfitMat1.emissive.set(glow);
  parts.outfitMat1.emissiveIntensity = glowBoost * 0.42;

  const bx = opts.breathX ?? 1.0;
  const bz = opts.breathZ ?? 1.0;
  const reveal = opts.revealScale !== undefined ? THREE.MathUtils.clamp(opts.revealScale, 0.01, 1.25) : 1.0;
  const rBoots = pr ? THREE.MathUtils.clamp(pr.boots, 0.01, 1.3) : reveal;
  const rLegs = pr ? THREE.MathUtils.clamp(pr.legs, 0.01, 1.3) : reveal;
  const rTorso = pr ? THREE.MathUtils.clamp(pr.torso, 0.01, 1.3) : reveal;
  const rArms = pr ? THREE.MathUtils.clamp(pr.arms, 0.01, 1.3) : reveal;
  const rHead = pr ? THREE.MathUtils.clamp(pr.head, 0.01, 1.3) : reveal;

  // Sync live breathing, chonk, and progressive piece-by-piece transformation reveal
  parts.torsoGroup.position.set(0, torsoCenterY, 0);
  parts.torsoGroup.scale.set(bx * rTorso, rTorso, bz * rTorso);
  parts.sleeveL.scale.set(asx * rArms, asy * rArms, asz * rArms);
  parts.sleeveR.scale.set(asx * rArms, asy * rArms, asz * rArms);
  parts.bracerL.scale.set(asx * rArms, asy * rArms, asz * rArms);
  parts.bracerR.scale.set(asx * rArms, asy * rArms, asz * rArms);
  parts.thighL.scale.set(lsx * rLegs, lsy * rLegs, lsz * rLegs);
  parts.thighR.scale.set(lsx * rLegs, lsy * rLegs, lsz * rLegs);
  parts.greaveL.scale.set(csx * rBoots, csy * rBoots, csz * rBoots);
  parts.greaveR.scale.set(csx * rBoots, csy * rBoots, csz * rBoots);
  parts.headAccGroup.scale.setScalar(rHead);

  // Subtle living animations on floating lore ornaments
  const t = opts.time;
  if (parts.floatingParts.halo) {
    parts.floatingParts.halo.position.y = (outfitDef.id === 'astral_vestment' ? 0.36 : 0.56) + Math.sin(t * 2.6) * 0.028;
    parts.floatingParts.halo.rotation.y = Math.sin(t * 1.1) * 0.16;
  }
  if (parts.floatingParts.orbitRing) {
    parts.floatingParts.orbitRing.rotation.y = t * 1.1;
  }
  if (parts.floatingParts.crystalRing) {
    parts.floatingParts.crystalRing.rotation.y = t * 1.25;
    parts.floatingParts.crystalRing.position.y = 0.48 + Math.sin(t * 3.1) * 0.026;
  }
  if (parts.floatingParts.nimbusCrown) {
    parts.floatingParts.nimbusCrown.position.y = 0.56 + Math.sin(t * 2.4) * 0.024;
  }
  if (parts.floatingParts.shoulderShards) {
    for (let i = 0; i < parts.floatingParts.shoulderShards.length; i++) {
      const sh = parts.floatingParts.shoulderShards[i];
      sh.rotation.y = t * (i === 0 ? 1.8 : -1.8);
    }
  }

  return outfitDef.hidesBelly;
}

export function disposeWingRegaliaParts(parts: WingRegaliaParts | undefined): void {
  if (!parts) return;
  disposeDynamicGeos(parts);
  parts.outfitMat1.dispose();
  parts.outfitMat2.dispose();
  parts.underMat.dispose();
  parts.plateMat.dispose();
  parts.liningMat.dispose();
  parts.sheerMat.dispose();
  parts.glowMat.dispose();
  parts.fluffMat.dispose();
}
