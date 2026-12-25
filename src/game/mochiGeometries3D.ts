/**
 * Mochi Meadows 2 — Shared Sculpted 3D Character, Hair & Garment Geometries
 * Built once at module initialization and shared across all Mochi rigs (zero per-rig geometry allocation).
 */

import * as THREE from 'three';

export const HEAD_RADIUS = 0.405;

export function sculptChibiHeadVertex(v: THREE.Vector3, radialOffset = 0, includeFaceContours = true): void {
  const r0 = v.length() || 1;
  const nx = v.x / r0;
  const ny = v.y / r0;
  const nz = v.z / r0;
  const absX = Math.abs(nx);

  // Switch-era Zelda / Pokemon hero cranium: refined temples, soft cheek fullness & tapered anime chin
  const cheekZone = Math.exp(-Math.pow((ny + 0.16) / 0.34, 2));
  const crownSoft = ny > 0.28 ? 1 - (ny - 0.28) * 0.068 : 1;
  const templeTaper = ny > 0.05 && absX > 0.38 ? 1 - (absX - 0.38) * Math.min(1, (ny - 0.05) * 1.45) * 0.095 : 1;
  const jawTaper = ny < -0.18 ? 1 - THREE.MathUtils.clamp((-ny - 0.18) / 0.82, 0, 1) * 0.31 : 1;
  const sideCheek = 1 + cheekZone * 0.036 * absX;
  const frontSoft = nz > 0.45 ? 1 - (nz - 0.45) * 0.04 : 1;

  v.x *= sideCheek * crownSoft * templeTaper * jawTaper * 0.965;
  v.y *= ny < -0.32 ? 0.96 : 1.032;
  v.z *= frontSoft * (1 + cheekZone * 0.014 * Math.max(0, nz)) * 0.975;

  if (includeFaceContours && nz > 0.26) {
    // Sculpted orbital eye socket recesses so 3D almond eyes & lids nestle naturally
    const eyeSocket =
      Math.exp(-Math.pow((absX - 0.255) / 0.145, 2)) *
      Math.exp(-Math.pow((ny - 0.015) / 0.17, 2)) *
      Math.max(0, (nz - 0.5) / 0.5);
    // Clean upper brow ridge & temple arch
    const browRidge =
      Math.exp(-Math.pow((absX - 0.245) / 0.175, 2)) *
      Math.exp(-Math.pow((ny - 0.275) / 0.1, 2)) *
      Math.max(0, (nz - 0.52) / 0.48);
    // Defined cheekbones beneath outer eye corners
    const appleCheek =
      Math.exp(-Math.pow((absX - 0.36) / 0.18, 2)) *
      Math.exp(-Math.pow((ny + 0.15) / 0.155, 2)) *
      Math.max(0, (nz - 0.38) / 0.62);
    // Delicate sculpted nose bridge & gentle lip/V-chin plane
    const noseBridge =
      Math.exp(-Math.pow(absX / 0.085, 2)) *
      Math.exp(-Math.pow((ny + 0.01) / 0.14, 2)) *
      Math.max(0, (nz - 0.68) / 0.32);
    const lipCushion =
      Math.exp(-Math.pow(absX / 0.14, 2)) *
      Math.exp(-Math.pow((ny + 0.28) / 0.11, 2)) *
      Math.max(0, (nz - 0.62) / 0.38);
    const chinTip =
      Math.exp(-Math.pow(absX / 0.16, 2)) *
      Math.exp(-Math.pow((ny + 0.56) / 0.18, 2)) *
      Math.max(0, (nz - 0.42) / 0.58);

    const contourDelta =
      -eyeSocket * 0.022 +
      browRidge * 0.014 +
      appleCheek * 0.015 +
      noseBridge * 0.015 +
      lipCushion * 0.009 +
      chinTip * 0.016;
    v.x += nx * contourDelta * 0.34;
    v.y += ny * contourDelta * 0.22;
    v.z += nz * contourDelta;
  }

  if (radialOffset !== 0) {
    v.x += nx * radialOffset;
    v.y += ny * radialOffset;
    v.z += nz * radialOffset;
  }
}

function createSculptedChibiHeadGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(HEAD_RADIUS, 48, 36);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    sculptChibiHeadVertex(v, 0, true);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedFaceShellGeometry(): THREE.BufferGeometry {
  // Centered front patch (~79 deg wide x 79 deg tall) hugging cheek/brow contours for airbrushed makeup & decals
  const g = new THREE.SphereGeometry(
    HEAD_RADIUS,
    36,
    26,
    Math.PI * 0.28,
    Math.PI * 0.44,
    Math.PI * 0.28,
    Math.PI * 0.44
  );
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    sculptChibiHeadVertex(v, 0.0032, true);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedHairCapGeometry(): THREE.BufferGeometry {
  // Smooth, voluminous salon-sculpted 3D crown hair dome with natural part & gentle sweeping waves
  const g = new THREE.SphereGeometry(HEAD_RADIUS, 64, 36, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r0 = v.length() || 1;
    const nx = v.x / r0;
    const ny = v.y / r0;
    const nz = v.z / r0;

    // Arch front hairline smoothly above the brows while wrapping generously around temples & back
    const frontMask = smoothstep01((nz - 0.08) / 0.52);
    const rimFade = 1 - smoothstep01((ny - 0.28) / 0.46);
    const centerLift = Math.exp(-Math.pow(nx / 0.72, 2)) * 0.42;
    const sideLift = smoothstep01((Math.abs(nx) - 0.35) / 0.55) * 0.12;
    const liftAngle = frontMask * rimFade * (centerLift + sideLift);
    if (liftAngle > 0.0001) {
      const baseTheta = Math.asin(THREE.MathUtils.clamp(ny, -1, 1));
      const newTheta = THREE.MathUtils.clamp(baseTheta + liftAngle, -Math.PI * 0.49, Math.PI * 0.49);
      const adjustedY = Math.sin(newTheta) * r0;
      const horizScale =
        Math.sqrt(Math.max(0.001, r0 * r0 - adjustedY * adjustedY)) /
        Math.max(0.001, Math.hypot(v.x, v.z));
      v.set(v.x * horizScale, adjustedY, v.z * horizScale);
    }

    // Refined sculpted part line + lush asymmetric crown fullness (zero radial pumpkin grooves!)
    const partX = 0.04;
    const partDip = Math.exp(-Math.pow((nx - partX) / 0.11, 2)) * smoothstep01((ny - 0.30) / 0.45) * 0.017;
    const sideSwell =
      smoothstep01((ny - 0.10) / 0.62) *
      (0.022 + Math.exp(-Math.pow((Math.abs(nx) - 0.38) / 0.34, 2)) * 0.019);
    const az = Math.atan2(nx, nz);
    const softWave =
      (Math.cos(az * 5) * 0.0045 + Math.sin(az * 3 + 0.6) * 0.003) *
      smoothstep01((0.90 - ny) / 0.55);

    const frontTaper = 1 - frontMask * rimFade * 0.58;
    const extraVol = Math.max(0.012, (0.036 + sideSwell - partDip + softWave) * frontTaper);
    sculptChibiHeadVertex(v, extraVol, false);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedBackHairGeometry(): THREE.BufferGeometry {
  // Lush smooth 3D back hair shell curving gently into the nape with subtle broad wave flow
  const g = new THREE.SphereGeometry(
    HEAD_RADIUS,
    60,
    34,
    Math.PI * 0.88,
    Math.PI * 1.24,
    Math.PI * 0.12,
    Math.PI * 0.74
  );
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r0 = v.length() || 1;
    const nx = v.x / r0;
    const ny = v.y / r0;
    const nz = v.z / r0;
    const az = Math.atan2(nx, -nz);
    const softWave =
      (Math.cos(az * 5) * 0.0055 + Math.cos(az * 9) * 0.0025) *
      smoothstep01((0.72 - ny) / 0.62);
    const occiputFull = Math.exp(-Math.pow((ny - 0.18) / 0.46, 2)) * 0.025;
    const napeFlare = ny < -0.16 ? smoothstep01((-ny - 0.16) / 0.55) * 0.015 : 0;
    sculptChibiHeadVertex(v, Math.max(0.028, 0.038 + occiputFull + softWave + napeFlare), false);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * C¹/C²-continuous stylized human cranium & face sculpting (Switch / Zelda / Animal Crossing hero aesthetic).
 * ZERO hard ternaries or derivative seams across nz=0 or chin bands.
 */
export function sculptHumanHeadVertex(
  v: THREE.Vector3,
  isFemale: boolean,
  radialOffset = 0,
  includeFaceContours = true
): void {
  const r0 = v.length() || 1;
  const nx = v.x / r0;
  const ny = v.y / r0;
  const nz = v.z / r0;
  const absX = Math.abs(nx);

  // Clean appealing oval silhouette: fuller cheeks & forehead, softly tapered jaw & rounded chin
  const baseWidth = isFemale ? 0.885 : 0.915;
  const crownT = smoothstep01((ny - 0.30) / 0.70);
  const crownSoft = 1 - crownT * 0.038;
  const templeMask = smoothstep01((ny - 0.08) / 0.55) * smoothstep01((absX - 0.36) / 0.55);
  const templeTaper = 1 - templeMask * (isFemale ? 0.042 : 0.036);

  // Soft natural cheek fullness peaking around eye-to-cheekbone line
  const cheekFlare = Math.exp(-Math.pow((ny + 0.14) / 0.28, 2)) * (isFemale ? 0.028 : 0.022) * absX;

  // Smooth C¹ jaw taper from mid-cheek down to chin
  const jawT = smoothstep01((-ny - 0.06) / 0.94);
  const jawWidthTaper = 1 - Math.pow(jawT, isFemale ? 1.15 : 1.38) * (isFemale ? 0.31 : 0.25);

  // Seamless front-to-back depth blend (NO seam at nz = 0!)
  const frontBlend = smoothstep01((nz + 0.32) / 0.64);
  const backDepth = isFemale ? 0.985 : 1.00;
  const frontDepth = isFemale ? 0.915 : 0.925;
  const depthScale = THREE.MathUtils.lerp(backDepth, frontDepth, frontBlend);

  // Smooth chin extension on the lower-front face + soft occipital nape tuck on the lower-back
  const lowerT = smoothstep01((-ny - 0.22) / 0.78);
  const frontFaceMask = smoothstep01((nz + 0.08) / 0.52);
  const backNapeMask = 1 - frontFaceMask;
  const yScale =
    1.0 +
    lowerT * frontFaceMask * (isFemale ? 0.028 : 0.042) -
    lowerT * backNapeMask * 0.055;

  // Gentle vertical forehead dome
  const foreheadSmooth = 1 + smoothstep01((ny - 0.05) / 0.85) * 0.015;

  v.x *= baseWidth * crownSoft * templeTaper * jawWidthTaper * (1 + cheekFlare);
  v.y *= yScale * foreheadSmooth;
  v.z *= depthScale;

  if (includeFaceContours && nz > 0.15) {
    const fFade = smoothstep01((nz - 0.18) / 0.52);
    // Ultra-gentle convex anime cheek/brow/chin volumes (NO harsh concave eye dents that cause dark cel blotches!)
    const browGentle =
      Math.exp(-Math.pow((absX - 0.22) / 0.22, 2)) *
      Math.exp(-Math.pow((ny - 0.22) / 0.13, 2)) *
      fFade;
    const cheekGentle =
      Math.exp(-Math.pow((absX - 0.33) / 0.21, 2)) *
      Math.exp(-Math.pow((ny + 0.14) / 0.18, 2)) *
      fFade;
    const chinGentle =
      Math.exp(-Math.pow(absX / 0.19, 2)) *
      Math.exp(-Math.pow((ny + 0.58) / 0.20, 2)) *
      fFade;
    const bridgeGentle =
      Math.exp(-Math.pow(absX / 0.10, 2)) *
      Math.exp(-Math.pow((ny - 0.01) / 0.16, 2)) *
      smoothstep01((nz - 0.55) / 0.45);

    const contourDelta =
      browGentle * 0.0045 +
      cheekGentle * 0.0085 +
      chinGentle * 0.0095 +
      bridgeGentle * 0.0045;
    v.x += nx * contourDelta * 0.28;
    v.y += ny * contourDelta * 0.14;
    v.z += nz * contourDelta;
  }

  if (radialOffset !== 0) {
    v.x += nx * radialOffset;
    v.y += ny * radialOffset;
    v.z += nz * radialOffset;
  }
}

const _sampleVec = new THREE.Vector3();

/**
 * Evaluates the exact front surface Z of the sculpted human head at local (x, y)
 * so eyes, brows, nose, mouth, lips, and eyewear seat flush with zero clipping.
 */
export function sampleHumanHeadSurfaceZ(x: number, y: number, isFemale: boolean): number {
  let nx = x / HEAD_RADIUS;
  let ny = y / HEAD_RADIUS;
  let nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
  for (let i = 0; i < 6; i++) {
    _sampleVec.set(nx * HEAD_RADIUS, ny * HEAD_RADIUS, nz * HEAD_RADIUS);
    sculptHumanHeadVertex(_sampleVec, isFemale, 0, true);
    const sx = _sampleVec.x / (nx * HEAD_RADIUS || 1);
    const sy = _sampleVec.y / (ny * HEAD_RADIUS || 1);
    nx = THREE.MathUtils.clamp(x / (HEAD_RADIUS * (Math.abs(sx) > 0.2 ? sx : 0.88)), -0.92, 0.92);
    ny = THREE.MathUtils.clamp(y / (HEAD_RADIUS * (Math.abs(sy) > 0.2 ? sy : 1.0)), -0.92, 0.92);
    nz = Math.sqrt(Math.max(0.04, 1 - nx * nx - ny * ny));
  }
  _sampleVec.set(nx * HEAD_RADIUS, ny * HEAD_RADIUS, nz * HEAD_RADIUS);
  sculptHumanHeadVertex(_sampleVec, isFemale, 0, true);
  return _sampleVec.z;
}

/**
 * Evaluates the exact side X radius of the sculpted human head at local (y, z)
 * so ears seat flush against the temple/jawline.
 */
export function sampleHumanHeadSurfaceX(y: number, z: number, isFemale: boolean): number {
  let ny = y / HEAD_RADIUS;
  let nz = z / HEAD_RADIUS;
  let nx = Math.sqrt(Math.max(0.05, 1 - ny * ny - nz * nz));
  for (let i = 0; i < 5; i++) {
    _sampleVec.set(nx * HEAD_RADIUS, ny * HEAD_RADIUS, nz * HEAD_RADIUS);
    sculptHumanHeadVertex(_sampleVec, isFemale, 0, true);
    const sy = _sampleVec.y / (ny * HEAD_RADIUS || 1);
    const sz = _sampleVec.z / (nz * HEAD_RADIUS || 1);
    ny = THREE.MathUtils.clamp(y / (HEAD_RADIUS * (Math.abs(sy) > 0.2 ? sy : 1.0)), -0.92, 0.92);
    nz = THREE.MathUtils.clamp(z / (HEAD_RADIUS * (Math.abs(sz) > 0.2 ? sz : 0.96)), -0.92, 0.92);
    nx = Math.sqrt(Math.max(0.05, 1 - ny * ny - nz * nz));
  }
  _sampleVec.set(nx * HEAD_RADIUS, ny * HEAD_RADIUS, nz * HEAD_RADIUS);
  sculptHumanHeadVertex(_sampleVec, isFemale, 0, true);
  return _sampleVec.x;
}

function createSculptedHumanHeadGeometry(isFemale: boolean): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(HEAD_RADIUS, 48, 36);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    sculptHumanHeadVertex(v, isFemale, 0, true);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedHumanFaceShellGeometry(isFemale: boolean): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(
    HEAD_RADIUS,
    36,
    26,
    Math.PI * 0.29,
    Math.PI * 0.42,
    Math.PI * 0.28,
    Math.PI * 0.44
  );
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    sculptHumanHeadVertex(v, isFemale, 0.0032, true);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createHumanHairCapGeometry(isFemale: boolean): THREE.BufferGeometry {
  // Silky salon-sculpted 3D hair dome: clean part crease, asymmetric crown swell & smooth sweeping form
  const g = new THREE.SphereGeometry(HEAD_RADIUS, 72, 42, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r0 = v.length() || 1;
    const nx = v.x / r0;
    const ny = v.y / r0;
    const nz = v.z / r0;

    // Natural arched hairline framing forehead cleanly (higher sculpted arch for male, softer fuller veil for female)
    const frontMask = smoothstep01((nz - 0.06) / 0.52);
    const rimFade = 1 - smoothstep01((ny - 0.28) / 0.50);
    const centerLift = Math.exp(-Math.pow(nx / (isFemale ? 0.76 : 0.66), 2)) * (isFemale ? 0.42 : 0.47);
    const templeSweep = smoothstep01((Math.abs(nx) - (isFemale ? 0.44 : 0.38)) / 0.50) * (isFemale ? 0.12 : 0.18);
    const liftAngle = frontMask * rimFade * (centerLift + templeSweep);
    const baseTheta = Math.asin(THREE.MathUtils.clamp(ny, -1, 1));
    const adjustedY = Math.sin(THREE.MathUtils.clamp(baseTheta + liftAngle, -Math.PI * 0.49, Math.PI * 0.49)) * r0;
    const horizScale = Math.sqrt(Math.max(0.001, r0 * r0 - adjustedY * adjustedY)) / Math.max(0.001, Math.hypot(v.x, v.z));
    v.set(v.x * horizScale, adjustedY, v.z * horizScale);

    // Distinct sculpted male vs female crown fullness + natural part crease + smooth broad contour flow (zero pumpkin ribs!)
    const partX = isFemale ? 0.02 : -0.10;
    const partCrease =
      Math.exp(-Math.pow((nx - partX) / (isFemale ? 0.105 : 0.12), 2)) *
      smoothstep01((ny - 0.28) / 0.42) *
      (isFemale ? 0.018 : 0.016);
    const crownBase = isFemale ? 0.024 : 0.018;
    const parietalPeak = isFemale ? 0.024 : 0.016;
    const frontLift = !isFemale
      ? smoothstep01((nz - 0.18) / 0.48) * smoothstep01((ny - 0.32) / 0.42) * 0.012
      : 0;
    const crownVolume =
      smoothstep01((ny - 0.08) / 0.60) *
      (crownBase + Math.exp(-Math.pow((Math.abs(nx) - 0.35) / 0.35, 2)) * parietalPeak) +
      frontLift;
    const az = Math.atan2(nx, nz);
    const broadWave =
      (Math.cos(az * 5) * 0.0045 + Math.sin(az * 3 + 0.5) * 0.003) *
      smoothstep01((0.90 - ny) / 0.55);
    const frontTaper = 1 - frontMask * rimFade * (isFemale ? 0.56 : 0.62);
    const extraVol = Math.max(0.012, ((isFemale ? 0.036 : 0.033) + crownVolume - partCrease + broadWave) * frontTaper);
    sculptHumanHeadVertex(v, isFemale, extraVol, false);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createHumanBackHairGeometry(isFemale: boolean): THREE.BufferGeometry {
  // Smooth volumetric back/side hair shell with full occiput curve & distinct male/female nape drape
  const g = new THREE.SphereGeometry(
    HEAD_RADIUS,
    68,
    38,
    Math.PI * 0.88,
    Math.PI * 1.24,
    Math.PI * 0.12,
    Math.PI * 0.72
  );
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r0 = v.length() || 1;
    const nx = v.x / r0;
    const ny = v.y / r0;
    const nz = v.z / r0;
    const az = Math.atan2(nx, -nz);
    const broadDrape =
      (Math.cos(az * 5) * 0.006 + Math.cos(az * 10) * 0.0028) *
      smoothstep01((0.76 - ny) / 0.60);
    const napeFlare = smoothstep01((-ny - 0.14) / 0.56) * (isFemale ? 0.025 : 0.009);
    const occiputFull =
      Math.exp(-Math.pow((ny - 0.20) / 0.44, 2)) *
      smoothstep01((-nz - 0.04) / 0.60) *
      (isFemale ? 0.028 : 0.022);
    const crownBlend = smoothstep01((ny - 0.10) / 0.64) * (isFemale ? 0.020 : 0.016);
    const bottomFade = 1 - smoothstep01((-ny - 0.54) / 0.36) * (isFemale ? 0.18 : 0.30);
    const extraVol = Math.max(0.026, ((isFemale ? 0.036 : 0.032) + crownBlend + occiputFull + napeFlare + broadDrape) * bottomFade);
    sculptHumanHeadVertex(v, isFemale, extraVol, false);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export const TORSO_PROFILE_MOCHI: ReadonlyArray<readonly [number, number]> = [
  [0.0, -0.245],
  [0.145, -0.236],
  [0.224, -0.195], // trim athletic hip
  [0.228, -0.128],
  [0.2, -0.045],   // distinct contoured waist
  [0.236, 0.055],  // ribcage flare
  [0.254, 0.14],   // heroic shoulders/chest
  [0.226, 0.2],
  [0.165, 0.238],  // clavicle taper
  [0.102, 0.264],
  [0.072, 0.295],
  [0.070, 0.322],
  [0.068, 0.348],
  [0.0, 0.352],
];

export const TORSO_PROFILE_MALE: ReadonlyArray<readonly [number, number]> = [
  [0.0, -0.245],
  [0.145, -0.236],
  [0.214, -0.188],
  [0.204, -0.115],
  [0.190, -0.032],
  [0.242, 0.068],
  [0.278, 0.148],
  [0.248, 0.204],
  [0.182, 0.242],
  [0.114, 0.268],
  [0.095, 0.292],
  [0.092, 0.318],
  [0.090, 0.338],
  [0.0, 0.344],
];

export const TORSO_PROFILE_FEMALE: ReadonlyArray<readonly [number, number]> = [
  [0.0, -0.245],
  [0.160, -0.236],
  [0.232, -0.182],
  [0.204, -0.108],
  [0.172, -0.024],
  [0.220, 0.068],
  [0.234, 0.136],
  [0.206, 0.192],
  [0.152, 0.234],
  [0.098, 0.266],
  [0.080, 0.292],
  [0.077, 0.318],
  [0.075, 0.338],
  [0.0, 0.344],
];

export function sampleTorsoProfileRadius(
  profile: ReadonlyArray<readonly [number, number]>,
  y: number
): number {
  if (y <= profile[0][1]) return profile[0][0];
  for (let i = 1; i < profile.length; i++) {
    const [r1, y1] = profile[i];
    if (y <= y1) {
      const [r0, y0] = profile[i - 1];
      const t = y1 === y0 ? 0 : (y - y0) / (y1 - y0);
      return THREE.MathUtils.lerp(r0, r1, THREE.MathUtils.clamp(t, 0, 1));
    }
  }
  return profile[profile.length - 1][0];
}

function profileToLatheVecs(profile: ReadonlyArray<readonly [number, number]>): THREE.Vector2[] {
  return profile.map(([r, y]) => new THREE.Vector2(r, y));
}

/**
 * Generates a crisp, tailored 3D garment shell directly offset from a real body torso profile
 * so tops, jackets, corsets, crop tops, and hip briefs hug the body cleanly across every body type.
 */
function createTailoredTorsoShellGeometry(
  profile: ReadonlyArray<readonly [number, number]>,
  yMin: number,
  yMax: number,
  ease: number,
  bottomFlare = 0,
  capBottom = false
): THREE.BufferGeometry {
  const segsY = 18;
  const pts: THREE.Vector2[] = [];
  const rBotBase = sampleTorsoProfileRadius(profile, yMin);
  if (capBottom) {
    pts.push(new THREE.Vector2(0.0, yMin - 0.004));
    pts.push(new THREE.Vector2(Math.max(0.02, rBotBase * 0.85), yMin - 0.002));
  } else {
    // Crisp rolled garment hem lip tucked just inside body surface (prevents floating hollow edge)
    pts.push(new THREE.Vector2(Math.max(0.04, rBotBase - 0.006), yMin));
  }
  for (let i = 0; i <= segsY; i++) {
    const u = i / segsY;
    const y = THREE.MathUtils.lerp(yMin, yMax, u);
    const bodyR = sampleTorsoProfileRadius(profile, y);
    // Subtle extra drape below the waist only for jackets/tunics/coats; smooth taper at neckline
    const hipFlare =
      bottomFlare > 0 ? Math.pow(Math.max(0, 1 - (y - yMin) / Math.max(0.08, 0.02 - yMin)), 1.35) * bottomFlare : 0;
    const neckEaseFade = u > 0.85 ? THREE.MathUtils.lerp(1.0, 0.62, (u - 0.85) / 0.15) : 1.0;
    const edgeRound = i === 0 || i === segsY ? 0.86 : 1.0;
    pts.push(new THREE.Vector2(Math.max(0.04, bodyR + ease * neckEaseFade * edgeRound + hipFlare), y));
  }
  const rTopBase = sampleTorsoProfileRadius(profile, yMax);
  pts.push(new THREE.Vector2(Math.max(0.04, rTopBase - 0.004), yMax + 0.002));
  if (capBottom) {
    pts.push(new THREE.Vector2(0.0, yMax + 0.002));
  }
  const g = new THREE.LatheGeometry(pts, 36);
  g.computeVertexNormals();
  return g;
}

function createSculptedTorsoGeometry(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profileToLatheVecs(TORSO_PROFILE_MOCHI), 36);
  g.computeVertexNormals();
  return g;
}

function createHumanMaleTorsoGeometry(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profileToLatheVecs(TORSO_PROFILE_MALE), 36);
  g.computeVertexNormals();
  return g;
}

function createHumanFemaleTorsoGeometry(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profileToLatheVecs(TORSO_PROFILE_FEMALE), 36);
  g.computeVertexNormals();
  return g;
}

function createSculptedHumanEarGeometry(side: -1 | 1 = 1): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.048, 18, 16);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const yn = y / 0.048;
    const zn = z / 0.048;
    const lobeTaper = yn < -0.15 ? 1 + (yn + 0.15) * 0.24 : 1;
    // Outer helix rim flare vs gentle recessed inner concha cup (always built for +X side first)
    const radialPin = Math.min(1, Math.hypot(yn, zn));
    const conchaCup = Math.exp(-Math.pow(radialPin / 0.56, 2)) * (x > 0 ? -0.008 : -0.003);
    const helixRim = Math.exp(-Math.pow((radialPin - 0.86) / 0.18, 2)) * 0.0042;
    const nx = x * 0.42 + conchaCup + (x >= 0 ? helixRim : -helixRim * 0.4);
    const ny = y * 1.42;
    const nz = z * 0.82 * lobeTaper + (yn > 0.2 ? -0.004 : 0);
    pos.setXYZ(i, nx * side, ny, nz);
  }
  // Flip triangle winding when mirrored to -X so left ear normals point cleanly OUTWARD (no inside-out culling!)
  if (side < 0 && g.index) {
    const idx = g.index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < idx.length; i += 3) {
      const tmp = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = tmp;
    }
    g.index.needsUpdate = true;
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedHumanNoseGeometry(): THREE.BufferGeometry {
  // Refined stylized anime nose: gentle smooth bridge merging softly into a delicate rounded tip
  const g = new THREE.SphereGeometry(0.025, 16, 14);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const yn = y / 0.025; // -1 bottom .. +1 bridge top
    const bridgeTaper = yn > 0 ? 1 - yn * 0.45 : 1 + Math.max(-0.5, yn) * 0.12;
    const tipProj = THREE.MathUtils.clamp((0.68 - yn) / 1.35, 0.36, 1.25);
    const backTuck = z < 0 ? z * 0.55 : z * 0.92 * tipProj;
    const nextY = y * 1.32;
    pos.setXYZ(i, x * 0.62 * Math.max(0.42, bridgeTaper), nextY, backTuck);
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedBellyGeometry(): THREE.BufferGeometry {
  // Contoured chest/belly cushion curving smoothly over the athletic torso
  const g = new THREE.SphereGeometry(0.185, 26, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const lowerPlump = y < 0 ? 1 + (-y / 0.185) * 0.05 : 1 - (y / 0.185) * 0.1;
    const backTuck = z < 0 ? z * 0.45 : z * 0.96;
    pos.setXYZ(i, x * lowerPlump, y * 1.12, backTuck);
  }
  g.computeVertexNormals();
  return g;
}

function createStubbyLegGeometry(): THREE.BufferGeometry {
  // Upper Thigh pivoted at Hip (y = 0); seamlessly meets kneePivot at y = -0.30
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.325),
    new THREE.Vector2(0.052, -0.318),
    new THREE.Vector2(0.061, -0.29),  // rounded knee cap end
    new THREE.Vector2(0.068, -0.2),   // lower quad taper
    new THREE.Vector2(0.078, -0.1),   // mid thigh
    new THREE.Vector2(0.084, -0.015), // upper thigh
    new THREE.Vector2(0.074, 0.032),  // hip ball cap
    new THREE.Vector2(0.0, 0.044),
  ];
  const g = new THREE.LatheGeometry(pts, 22);
  g.computeVertexNormals();
  return g;
}

function createCalfGeometry(): THREE.BufferGeometry {
  // Articulated Lower Leg (Knee -> Sculpted Calf -> Trim Ankle) pivoted at Knee (y = 0) down to Ankle (y = -0.345)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.355),
    new THREE.Vector2(0.036, -0.345), // ankle insert into foot/boot
    new THREE.Vector2(0.043, -0.305), // trim ankle
    new THREE.Vector2(0.056, -0.22),  // Achilles taper
    new THREE.Vector2(0.068, -0.135), // sculpted gastrocnemius calf curve
    new THREE.Vector2(0.062, -0.055),
    new THREE.Vector2(0.059, 0.0),    // knee hinge cap
    new THREE.Vector2(0.048, 0.025),
    new THREE.Vector2(0.0, 0.034),
  ];
  const g = new THREE.LatheGeometry(pts, 22);
  g.computeVertexNormals();
  return g;
}

function createShoulderArmGeometry(): THREE.BufferGeometry {
  // Upper Arm pivoted at Shoulder (y = 0); sculpted deltoid & bicep down to Elbow (y = -0.225)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.246),
    new THREE.Vector2(0.034, -0.24),
    new THREE.Vector2(0.041, -0.215), // rounded elbow socket
    new THREE.Vector2(0.044, -0.14),  // mid arm
    new THREE.Vector2(0.051, -0.055), // toned bicep
    new THREE.Vector2(0.055, 0.004),  // deltoid cap
    new THREE.Vector2(0.04, 0.032),
    new THREE.Vector2(0.0, 0.04),
  ];
  const g = new THREE.LatheGeometry(pts, 20);
  g.computeVertexNormals();
  return g;
}

function createForearmGeometry(): THREE.BufferGeometry {
  // Articulated Forearm & Hand pivoted at Elbow (y = 0) down to Finger Tips (y = -0.245)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.246),
    new THREE.Vector2(0.024, -0.241), // fingertip/palm end
    new THREE.Vector2(0.041, -0.218), // slender hero hand/palm
    new THREE.Vector2(0.038, -0.198),
    new THREE.Vector2(0.031, -0.178), // slim wrist
    new THREE.Vector2(0.042, -0.115), // contoured forearm muscle
    new THREE.Vector2(0.041, -0.032), // upper forearm
    new THREE.Vector2(0.039, 0.008),  // elbow hinge ball
    new THREE.Vector2(0.028, 0.024),
    new THREE.Vector2(0.0, 0.03),
  ];
  const g = new THREE.LatheGeometry(pts, 20);
  g.computeVertexNormals();
  return g;
}

function createPuffSleeveGeometry(): THREE.BufferGeometry {
  // Tailored rounded puff sleeve hugging shoulder smoothly (zero blocky balloon arms!)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.102),
    new THREE.Vector2(0.052, -0.10),
    new THREE.Vector2(0.076, -0.072),
    new THREE.Vector2(0.082, -0.018),
    new THREE.Vector2(0.066, 0.026),
    new THREE.Vector2(0.0, 0.038),
  ];
  const g = new THREE.LatheGeometry(pts, 20);
  g.computeVertexNormals();
  return g;
}

function createUpperSleeveGeometry(): THREE.BufferGeometry {
  // Sleek tailored upper-arm sleeve shell (+0.0085 fabric ease over actual arm contour)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.234),
    new THREE.Vector2(0.044, -0.23),
    new THREE.Vector2(0.050, -0.208),
    new THREE.Vector2(0.053, -0.14),
    new THREE.Vector2(0.060, -0.055),
    new THREE.Vector2(0.064, 0.004),
    new THREE.Vector2(0.046, 0.034),
    new THREE.Vector2(0.0, 0.042),
  ];
  const g = new THREE.LatheGeometry(pts, 20);
  g.computeVertexNormals();
  return g;
}

function createForearmSleeveGeometry(): THREE.BufferGeometry {
  // Sleek tailored forearm sleeve ending crisply right at the slim wrist (+0.008 ease)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.175),
    new THREE.Vector2(0.039, -0.171),
    new THREE.Vector2(0.043, -0.145),
    new THREE.Vector2(0.050, -0.108),
    new THREE.Vector2(0.049, -0.032),
    new THREE.Vector2(0.047, 0.008),
    new THREE.Vector2(0.034, 0.024),
    new THREE.Vector2(0.0, 0.028),
  ];
  const g = new THREE.LatheGeometry(pts, 20);
  g.computeVertexNormals();
  return g;
}

function createPantThighGeometry(): THREE.BufferGeometry {
  // Contoured thigh pant shell hugging hip-to-knee curve (+0.010 ease)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.165),
    new THREE.Vector2(0.064, -0.162),
    new THREE.Vector2(0.072, -0.13),
    new THREE.Vector2(0.079, -0.04),
    new THREE.Vector2(0.089, 0.06),
    new THREE.Vector2(0.095, 0.142),
    new THREE.Vector2(0.082, 0.168),
    new THREE.Vector2(0.0, 0.172),
  ];
  const g = new THREE.LatheGeometry(pts, 22);
  g.computeVertexNormals();
  return g;
}

function createPantCalfGeometry(): THREE.BufferGeometry {
  // Contoured calf pant shell tapering cleanly to slim ankle (+0.009 ease)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.17),
    new THREE.Vector2(0.048, -0.166),
    new THREE.Vector2(0.053, -0.132),
    new THREE.Vector2(0.065, -0.055),
    new THREE.Vector2(0.076, 0.03),
    new THREE.Vector2(0.071, 0.11),
    new THREE.Vector2(0.067, 0.162),
    new THREE.Vector2(0.0, 0.168),
  ];
  const g = new THREE.LatheGeometry(pts, 22);
  g.computeVertexNormals();
  return g;
}

function createChibiFootGeometry(): THREE.BufferGeometry {
  // Sleek sculpted adventurer boot/foot silhouette with clean arch & tapered heel
  const g = new THREE.SphereGeometry(0.086, 28, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const toeTaper = z > 0.03 ? 1.0 - (z - 0.03) * 1.65 : z > 0 ? 1 + z * 0.72 : 1 + z * 0.45;
    const archLift = z > 0.008 && y > 0 ? Math.sin(((z - 0.008) / 0.085) * Math.PI) * 0.013 : 0;
    const heelTuck = z < -0.026 ? 1 - (-z - 0.026) * 0.48 : 1;
    const nextY = (y < -0.02 ? -0.02 + (y + 0.02) * 0.28 : y * 0.84) + archLift;
    pos.setXYZ(i, x * toeTaper * heelTuck, nextY, z * 1.15);
  }
  g.computeVertexNormals();
  return g;
}

function createPlushEarConeGeometry(): THREE.BufferGeometry {
  // Soft rounded plush cat/fox ear (bottom-to-top for outward normals, gentle rounded apex)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.145),
    new THREE.Vector2(0.13, -0.14),
    new THREE.Vector2(0.136, -0.082),
    new THREE.Vector2(0.114, 0.0),
    new THREE.Vector2(0.08, 0.078),
    new THREE.Vector2(0.04, 0.136),
    new THREE.Vector2(0.014, 0.157),
    new THREE.Vector2(0.0, 0.162),
  ];
  const g = new THREE.LatheGeometry(pts, 18);
  g.computeVertexNormals();
  return g;
}

function createRoundedInnerEarGeometry(): THREE.BufferGeometry {
  // Smooth rounded plush inner ear cushion (replaces raw ConeGeometry)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.095),
    new THREE.Vector2(0.074, -0.09),
    new THREE.Vector2(0.078, -0.045),
    new THREE.Vector2(0.062, 0.012),
    new THREE.Vector2(0.036, 0.062),
    new THREE.Vector2(0.014, 0.092),
    new THREE.Vector2(0.0, 0.098),
  ];
  const g = new THREE.LatheGeometry(pts, 16);
  g.computeVertexNormals();
  return g;
}

function createRoundedRidgeGeometry(): THREE.BufferGeometry {
  // Soft curved dragon crest fin (replaces sharp raw ConeGeometry)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.062),
    new THREE.Vector2(0.048, -0.058),
    new THREE.Vector2(0.052, -0.025),
    new THREE.Vector2(0.038, 0.018),
    new THREE.Vector2(0.018, 0.054),
    new THREE.Vector2(0.0, 0.068),
  ];
  const g = new THREE.LatheGeometry(pts, 14);
  g.computeVertexNormals();
  return g;
}

function createRoundedBeakGeometry(width = 0.072, len = 0.13): THREE.BufferGeometry {
  // Smooth rounded teardrop beak pointing along +Y (bottom-to-top)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -len * 0.42),
    new THREE.Vector2(width * 0.92, -len * 0.36),
    new THREE.Vector2(width, -len * 0.14),
    new THREE.Vector2(width * 0.78, len * 0.14),
    new THREE.Vector2(width * 0.42, len * 0.36),
    new THREE.Vector2(width * 0.14, len * 0.48),
    new THREE.Vector2(0.0, len * 0.52),
  ];
  const g = new THREE.LatheGeometry(pts, 14);
  g.computeVertexNormals();
  return g;
}

function createFluffyCurlGeometry(): THREE.BufferGeometry {
  // Deeply sculpted coiled curl rosette (replaces flat rippled sphere so curls catch real shadows!)
  const g = new THREE.SphereGeometry(0.118, 24, 18);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length() || 1;
    const theta = Math.atan2(v.z, v.x);
    const phi = Math.acos(THREE.MathUtils.clamp(v.y / len, -1, 1));
    const spiral = Math.sin(theta * 4 + phi * 5.2);
    const ridge = Math.pow(0.5 + 0.5 * spiral, 1.45) - 0.42;
    const ripple =
      1 +
      0.24 * ridge * Math.sin(phi) +
      0.10 * Math.cos(theta * 3 - phi * 3.8) * Math.sin(phi);
    v.multiplyScalar(ripple);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Generates a smooth, parallel-transport (twist-free!) tapered tube along a CatmullRomCurve3
 * with strictly OUTWARD-facing normals and rounded closed tips.
 */
function createTaperedCurveGeometry(
  curvePoints: THREE.Vector3[],
  baseRadius: number,
  tipRadius: number,
  tubularSegs = 12,
  radialSegs = 10,
  flattenZ = 1.0
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= tubularSegs; i++) {
    tangents.push(curve.getTangentAt(i / tubularSegs).normalize());
  }

  // Parallel transport frames (never twists 180 deg at inflection points!)
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const t0 = tangents[0];
  const ref = Math.abs(t0.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const n0 = new THREE.Vector3().crossVectors(ref, t0).normalize();
  const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
  normals.push(n0);
  binormals.push(b0);

  const q = new THREE.Quaternion();
  for (let i = 1; i <= tubularSegs; i++) {
    const prevT = tangents[i - 1];
    const curT = tangents[i];
    q.setFromUnitVectors(prevT, curT);
    const n = normals[i - 1].clone().applyQuaternion(q).normalize();
    n.addScaledVector(curT, -n.dot(curT)).normalize();
    const b = new THREE.Vector3().crossVectors(curT, n).normalize();
    normals.push(n);
    binormals.push(b);
  }

  const p = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, p);
    const n = normals[i];
    const b = binormals[i];

    let rad: number;
    if (i === 0) {
      rad = baseRadius * 0.42;
    } else if (i === tubularSegs) {
      rad = Math.max(0.002, tipRadius * 0.35);
    } else if (u < 0.18) {
      rad = THREE.MathUtils.lerp(baseRadius * 0.65, baseRadius, u / 0.18);
    } else {
      rad = THREE.MathUtils.lerp(baseRadius, tipRadius, Math.pow((u - 0.18) / 0.82, 1.25));
    }

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v) * flattenZ;
      positions.push(
        p.x + rad * (cosV * n.x + sinV * b.x),
        p.y + rad * (cosV * n.y + sinV * b.y),
        p.z + rad * (cosV * n.z + sinV * b.z)
      );
      uvs.push(j / radialSegs, u);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const bIdx = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, d, bIdx);
      indices.push(bIdx, d, c);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function createSpiralDrillGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 2.5;
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns;
    const rad = THREE.MathUtils.lerp(0.082, 0.016, t);
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, -t * 0.44, Math.sin(ang) * rad));
  }
  return createTaperedCurveGeometry(pts, 0.056, 0.010, 30, 12, 0.85);
}

function createRoundedExtrudeBox(
  w: number,
  h: number,
  depth: number,
  radius: number,
  bevel = 0.014
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const r = Math.min(radius, hw * 0.48, hh * 0.48);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - bevel * 2),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  g.center();
  return g;
}

function createDragonWingGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.18, 0.16, 0.34, 0.24);
  shape.quadraticCurveTo(0.32, 0.08, 0.24, -0.02);
  shape.quadraticCurveTo(0.18, -0.1, 0.12, -0.16);
  shape.quadraticCurveTo(0.06, -0.08, 0, -0.04);
  shape.closePath();

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.006,
    bevelThickness: 0.006,
  });
  g.translate(0, 0, -0.009);
  g.computeVertexNormals();
  return g;
}

function createSculptedWingPetalGeometry(): THREE.BufferGeometry {
  // Graceful tapered feather/fairy-wing petal centered near origin (~0.16 radius)
  const g = new THREE.SphereGeometry(0.16, 16, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = x / 0.16; // -1..1
    const pinch = 1 - Math.abs(u) * 0.22;
    const camber = Math.cos(u * Math.PI * 0.5) * 0.024;
    pos.setXYZ(i, x * 1.04, y * pinch, z + camber);
  }
  g.computeVertexNormals();
  return g;
}

function createFlowerPetalGeometry(): THREE.BufferGeometry {
  // Heart-rounded blossom petal anchored cleanly near origin along +Y
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.044, 0.016, 0.05, 0.072, 0, 0.095);
  shape.bezierCurveTo(-0.05, 0.072, -0.044, 0.016, 0, 0);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.005,
    bevelThickness: 0.005,
  });
  g.translate(0, 0, -0.007);
  g.computeVertexNormals();
  return g;
}

function createNecktieBladeGeometry(): THREE.BufferGeometry {
  // Tailored flat diamond necktie (narrow at -0.085, widest at +0.03, pointed tip at +0.085; Z-flipped by rotation)
  const shape = new THREE.Shape();
  shape.moveTo(-0.018, -0.085);
  shape.lineTo(0.018, -0.085);
  shape.lineTo(0.046, 0.032);
  shape.lineTo(0, 0.088);
  shape.lineTo(-0.046, 0.032);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  g.translate(0, 0, -0.008);
  g.computeVertexNormals();
  return g;
}

function createCurvedWizardHatGeometry(): THREE.BufferGeometry {
  // Whimsical softly drooping witch/wizard hat spire starting at y = 0
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, -0.02, 0),
      new THREE.Vector3(0.015, 0.14, -0.01),
      new THREE.Vector3(0.068, 0.3, -0.035),
      new THREE.Vector3(0.145, 0.4, -0.085),
    ],
    0.225,
    0.012,
    18,
    18
  );
}

function createCrescentMoonGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.075, -Math.PI * 0.45, Math.PI * 0.45, false);
  shape.bezierCurveTo(0.02, 0.045, 0.02, -0.045, Math.cos(-Math.PI * 0.45) * 0.075, Math.sin(-Math.PI * 0.45) * 0.075);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  g.center();
  g.computeVertexNormals();
  return g;
}

function createSculptedTunicGeometry(): THREE.BufferGeometry {
  // Fitted fallback tunic directly hugging body waist-to-chest curve (no more giant 0.336 barrel!)
  return createTailoredTorsoShellGeometry(TORSO_PROFILE_MOCHI, -0.18, 0.238, 0.016, 0.008, false);
}

function createPleatedSkirtGeometry(): THREE.BufferGeometry {
  // Cinched cleanly at real waist radius (~0.202) flaring naturally over hips
  const g = new THREE.CylinderGeometry(0.202, 0.355, 0.22, 48, 4, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const ang = Math.atan2(z, x);
      const tLow = THREE.MathUtils.clamp((0.11 - y) / 0.22, 0, 1);
      const pleat = 1 + Math.cos(ang * 12) * 0.088 * tLow + Math.cos(ang * 24) * 0.016 * tLow;
      const hemWave = Math.cos(ang * 12) * 0.0085 * Math.pow(tLow, 1.35);
      pos.setXYZ(i, x * pleat, y + hemWave, z * pleat);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createFlaredGownGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.135),
    new THREE.Vector2(0.415, -0.13),
    new THREE.Vector2(0.375, -0.07),
    new THREE.Vector2(0.305, 0.025),
    new THREE.Vector2(0.242, 0.1),
    new THREE.Vector2(0.204, 0.135),
    new THREE.Vector2(0.0, 0.135),
  ];
  const g = new THREE.LatheGeometry(pts, 28);
  g.computeVertexNormals();
  return g;
}

/**
 * Floor-length couture skirts & coats anchored at real fitted waist (y = +0.29, r ≈ 0.202)
 * down to floor hem (y = -0.495) so hems kiss cleanly above ground/shoes.
 */
function createFloorBallgownGeometry(): THREE.BufferGeometry {
  const segsY = 18;
  const segsR = 56;
  const g = new THREE.CylinderGeometry(0.202, 0.64, 0.785, segsR, segsY, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((0.3925 - y) / 0.785, 0, 1); // 0 = waist, 1 = floor
    const r0 = Math.hypot(x, z);
    if (r0 > 0.02) {
      const ang = Math.atan2(z, x);
      // Graceful waist cinch -> bell dome -> sweeping cathedral hem
      const targetR = 0.20 + Math.pow(t, 0.76) * 0.44 + Math.sin(t * Math.PI) * 0.038;
      const drapeFold = 1 + Math.cos(ang * 10) * 0.045 * Math.pow(t, 1.15);
      const hemWave = Math.cos(ang * 10) * 0.012 * Math.pow(t, 1.6);
      const scaleR = (targetR * drapeFold) / r0;
      pos.setXYZ(i, x * scaleR, y - 0.1025 + hemWave, z * scaleR);
    } else {
      pos.setY(i, y - 0.1025);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createMermaidGownGeometry(): THREE.BufferGeometry {
  const segsY = 22;
  const segsR = 48;
  const g = new THREE.CylinderGeometry(0.198, 0.52, 0.785, segsR, segsY, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((0.3925 - y) / 0.785, 0, 1);
    const r0 = Math.hypot(x, z);
    if (r0 > 0.02) {
      const ang = Math.atan2(z, x);
      // Tailored cinched waist -> contoured hip curve -> tapered knee -> dramatic mermaid flare
      let targetR: number;
      if (t < 0.24) {
        targetR = THREE.MathUtils.lerp(0.196, 0.268, Math.sin((t / 0.24) * (Math.PI * 0.5)));
      } else if (t < 0.58) {
        targetR = THREE.MathUtils.lerp(0.268, 0.225, (t - 0.24) / 0.34);
      } else {
        const f = (t - 0.58) / 0.42;
        targetR = 0.225 + Math.pow(f, 1.45) * 0.32;
      }
      const backSweep = z < 0 ? Math.max(0, -z / r0) * Math.pow(Math.max(0, t - 0.55) / 0.45, 1.5) * 0.14 : 0;
      const flute = 1 + Math.cos(ang * 8) * 0.038 * Math.pow(Math.max(0, t - 0.52) / 0.48, 1.3);
      const scaleR = ((targetR + backSweep) * flute) / r0;
      pos.setXYZ(i, x * scaleR, y - 0.1025, z * scaleR);
    } else {
      pos.setY(i, y - 0.1025);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createColumnMaxiGeometry(): THREE.BufferGeometry {
  const segsY = 18;
  const segsR = 48;
  const g = new THREE.CylinderGeometry(0.198, 0.345, 0.785, segsR, segsY, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((0.3925 - y) / 0.785, 0, 1);
    const r0 = Math.hypot(x, z);
    if (r0 > 0.02) {
      const ang = Math.atan2(z, x);
      const targetR = 0.198 + Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5) * 0.068 + t * 0.072;
      const drape = 1 + Math.cos(ang * 14) * 0.02 * Math.pow(t, 0.9);
      const scaleR = (targetR * drape) / r0;
      pos.setXYZ(i, x * scaleR, y - 0.1025, z * scaleR);
    } else {
      pos.setY(i, y - 0.1025);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createPleatedMaxiGeometry(): THREE.BufferGeometry {
  const segsY = 18;
  const segsR = 56;
  const g = new THREE.CylinderGeometry(0.20, 0.47, 0.785, segsR, segsY, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((0.3925 - y) / 0.785, 0, 1);
    const r0 = Math.hypot(x, z);
    if (r0 > 0.02) {
      const ang = Math.atan2(z, x);
      const targetR = 0.20 + Math.pow(t, 0.92) * 0.275;
      const pleat = 1 + Math.cos(ang * 16) * 0.052 * Math.pow(t, 0.85);
      const hemWave = Math.cos(ang * 16) * 0.008 * Math.pow(t, 1.4);
      const scaleR = (targetR * pleat) / r0;
      pos.setXYZ(i, x * scaleR, y - 0.1025 + hemWave, z * scaleR);
    } else {
      pos.setY(i, y - 0.1025);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createHanfuRobeSkirtGeometry(): THREE.BufferGeometry {
  const segsY = 18;
  const segsR = 52;
  const g = new THREE.CylinderGeometry(0.208, 0.50, 0.785, segsR, segsY, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((0.3925 - y) / 0.785, 0, 1);
    const r0 = Math.hypot(x, z);
    if (r0 > 0.02) {
      const ang = Math.atan2(z, x);
      const targetR = 0.208 + Math.pow(t, 0.86) * 0.295;
      const ripple = 1 + Math.cos(ang * 12) * 0.036 * t;
      const scaleR = (targetR * ripple) / r0;
      pos.setXYZ(i, x * scaleR, y - 0.1025, z * scaleR);
    } else {
      pos.setY(i, y - 0.1025);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createTrenchCoatSkirtGeometry(): THREE.BufferGeometry {
  const segsY = 14;
  const segsR = 40;
  const g = new THREE.CylinderGeometry(0.215, 0.36, 0.68, segsR, segsY, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((0.34 - y) / 0.68, 0, 1);
    const r0 = Math.hypot(x, z);
    if (r0 > 0.02) {
      const ang = Math.atan2(z, x);
      const targetR = 0.215 + t * 0.145;
      const softPleat = 1 + Math.cos(ang * 6) * 0.018 * t;
      const scaleR = (targetR * softPleat) / r0;
      pos.setXYZ(i, x * scaleR, y - 0.05, z * scaleR);
    } else {
      pos.setY(i, y - 0.05);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createRoyalTrainCapeGeometry(): THREE.BufferGeometry {
  // Dramatic sweeping floor-length velvet train cape with closed thickness & outward normals
  const cols = 20;
  const rows = 14;
  const halfArc = Math.PI * 0.46;
  const thick = 0.020;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const getPt = (u: number, v: number, off: number) => {
    const a = (u - 0.5) * 2 * halfArc;
    const y = THREE.MathUtils.lerp(0.56, -0.45, v);
    const flare = 0.26 + Math.pow(v, 0.92) * 0.42;
    const fold = Math.cos(u * Math.PI * 6) * 0.022 * Math.pow(v, 1.15);
    const r = flare + fold + off;
    const zBack = -Math.cos(a) * r - v * 0.16;
    const xSide = Math.sin(a) * r * (1 + v * 0.22);
    return [xSide, y, zBack] as const;
  };
  for (let side = 0; side < 2; side++) {
    const off = side === 0 ? thick * 0.5 : -thick * 0.5;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const [x, y, z] = getPt(u, v, off);
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }
  }
  const stride = cols + 1;
  const backStart = (rows + 1) * stride;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = a + stride;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
      const a2 = backStart + a;
      const b2 = backStart + b;
      const d2 = backStart + d;
      const e2 = backStart + e;
      indices.push(a2, b2, d2, b2, e2, d2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function createDrapedCapeGeometry(): THREE.BufferGeometry {
  // Closed thick draped cloak wrapping behind shoulders (-Z) with strictly outward-facing normals
  const cols = 16;
  const rows = 8;
  const halfArc = Math.PI * 0.42;
  const thick = 0.022;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalShell = (u: number, v: number, offset: number): [number, number, number] => {
    const a = (u - 0.5) * 2 * halfArc;
    const y = THREE.MathUtils.lerp(0.19, -0.23, v);
    const baseR = THREE.MathUtils.lerp(0.25, 0.44, Math.pow(v, 0.85));
    const wave = Math.cos(a * 5.2) * 0.024 * v;
    const r = baseR + wave + offset;
    const x = Math.sin(a) * r;
    const z = -Math.cos(a) * r;
    return [x, y, z];
  };

  for (let layer = 0; layer < 2; layer++) {
    const off = layer === 0 ? thick * 0.5 : -thick * 0.5;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const [x, y, z] = evalShell(u, v, off);
        positions.push(x, y, z);
        uvs.push(u, 1 - v);
      }
    }
  }

  const stride = cols + 1;
  const layerVerts = (rows + 1) * stride;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a0 = r * stride + c;
      const b0 = (r + 1) * stride + c;
      const c0 = (r + 1) * stride + (c + 1);
      const d0 = r * stride + (c + 1);
      indices.push(a0, d0, b0);
      indices.push(b0, d0, c0);

      const a1 = layerVerts + a0;
      const b1 = layerVerts + b0;
      const c1 = layerVerts + c0;
      const d1 = layerVerts + d0;
      indices.push(a1, b1, d1);
      indices.push(b1, c1, d1);
    }
  }

  for (let c = 0; c < cols; c++) {
    const oA = rows * stride + c;
    const oB = rows * stride + (c + 1);
    const iA = layerVerts + oA;
    const iB = layerVerts + oB;
    indices.push(oA, oB, iA);
    indices.push(oB, iB, iA);
  }
  for (let r = 0; r < rows; r++) {
    const oL0 = r * stride;
    const oL1 = (r + 1) * stride;
    const iL0 = layerVerts + oL0;
    const iL1 = layerVerts + oL1;
    indices.push(oL0, oL1, iL0);
    indices.push(oL1, iL1, iL0);

    const oR0 = r * stride + cols;
    const oR1 = (r + 1) * stride + cols;
    const iR0 = layerVerts + oR0;
    const iR1 = layerVerts + oR1;
    indices.push(oR0, iR0, oR1);
    indices.push(oR1, iR0, iR1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function createGlassesRimGeometry(): THREE.BufferGeometry {
  return new THREE.TorusGeometry(0.11, 0.012, 8, 22);
}

function createShadesLensGeometry(): THREE.BufferGeometry {
  return createRoundedExtrudeBox(0.2, 0.135, 0.022, 0.048, 0.008);
}

function createHeartLensGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.095);
  s.bezierCurveTo(-0.125, -0.025, -0.115, 0.095, 0, 0.036);
  s.bezierCurveTo(0.115, 0.095, 0.125, -0.025, 0, -0.095);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.008,
    bevelThickness: 0.008,
  });
  g.center();
  return g;
}

function createStarLensGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.115 : 0.052;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.006,
    bevelThickness: 0.006,
  });
  g.center();
  return g;
}

function createCatEyeRimGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.095, 0.028);
  s.quadraticCurveTo(-0.115, 0.078, -0.02, 0.064);
  s.quadraticCurveTo(0.08, 0.052, 0.095, 0.01);
  s.quadraticCurveTo(0.09, -0.065, -0.005, -0.062);
  s.quadraticCurveTo(-0.09, -0.058, -0.095, 0.028);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.006,
    bevelThickness: 0.006,
  });
  g.center();
  return g;
}

/**
 * 2026 Stylized Nintendo Almond-Gemstone Eyes, Eyelids, Lashes & Sculpted Brows
 */
function createEyeScleraGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.076, 26, 20);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Expressive Nintendo/Pokemon almond-arch ocular contour
    const ny = y / 0.076;
    const archPinch = ny > 0.25 ? 1 - (ny - 0.25) * 0.12 : ny < -0.2 ? 1 - (-ny - 0.2) * 0.14 : 1.02;
    pos.setXYZ(i, x * 1.03 * archPinch, y * 1.02, z < 0 ? z * 0.42 : z * 0.58);
  }
  g.computeVertexNormals();
  return g;
}

function createEyeIrisDiscGeometry(): THREE.BufferGeometry {
  // Slightly domed almond-oval gemstone iris lens facing +Z with clean planar UVs
  const g = new THREE.CircleGeometry(0.057, 32);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y) / 0.057;
    const ny = y / 0.057;
    const almondX = 0.98 * (ny > 0 ? 1 - ny * 0.05 : 1 - (-ny) * 0.07);
    const domeZ = Math.max(0, 1 - r * r) * 0.012;
    pos.setXYZ(i, x * almondX, y * 1.04, domeZ);
  }
  g.computeVertexNormals();
  return g;
}

function createEyeCorneaDomeGeometry(): THREE.BufferGeometry {
  // Glossy curved cornea dome sitting smoothly over sclera + iris for crisp studio specular catchlights
  const g = new THREE.SphereGeometry(0.078, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.44);
  g.rotateX(Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) * 1.03, pos.getY(i) * 1.03, pos.getZ(i) * 0.62);
  }
  g.computeVertexNormals();
  return g;
}

function createEyeLidDomeGeometry(isLower = false): THREE.BufferGeometry {
  // Smooth hemispherical eyelid hood wrapping snugly around the almond eyeball
  const g = new THREE.SphereGeometry(
    0.081,
    24,
    14,
    0,
    Math.PI,
    0,
    isLower ? Math.PI * 0.22 : Math.PI * 0.56
  );
  if (isLower) {
    g.rotateZ(Math.PI);
  }
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) * 1.04, pos.getY(i) * 1.04, pos.getZ(i) * 0.64);
  }
  g.computeVertexNormals();
  return g;
}

function createEyeLashArcGeometry(): THREE.BufferGeometry {
  // Sleek Nintendo-style arched upper lash line with crisp outer corner sweep
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(-0.073, 0.004, 0.02),
      new THREE.Vector3(-0.048, 0.055, 0.038),
      new THREE.Vector3(0.0, 0.074, 0.044),
      new THREE.Vector3(0.05, 0.055, 0.038),
      new THREE.Vector3(0.079, 0.014, 0.02),
    ],
    0.0084,
    0.0056,
    16,
    8,
    0.72
  );
}

function createBrowArcGeometry(): THREE.BufferGeometry {
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(-0.044, -0.007, -0.004),
      new THREE.Vector3(-0.016, 0.011, 0.006),
      new THREE.Vector3(0.018, 0.012, 0.006),
      new THREE.Vector3(0.048, -0.003, -0.004),
    ],
    0.0092,
    0.004,
    14,
    8,
    0.66
  );
}

function createEyeLashWingGeometry(): THREE.BufferGeometry {
  // Anchored at lash corner (0,0,0), sweeping up & slightly back along +Y for symmetric ±Z rotation on left/right eyes
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0.003),
      new THREE.Vector3(0, 0.018, 0.001),
      new THREE.Vector3(0, 0.038, -0.004),
      new THREE.Vector3(0, 0.054, -0.012),
    ],
    0.0078,
    0.0012,
    10,
    7,
    0.7
  );
}

function createPlushNoseGeometry(): THREE.BufferGeometry {
  // Softly beveled rounded-triangle plush nose with gentle forward cushion dome
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.02);
  shape.bezierCurveTo(0.012, -0.018, 0.032, 0.004, 0.028, 0.016);
  shape.bezierCurveTo(0.022, 0.025, -0.022, 0.025, -0.028, 0.016);
  shape.bezierCurveTo(-0.032, 0.004, -0.012, -0.018, 0, -0.02);

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.01,
    bevelThickness: 0.01,
  });
  g.center();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dome = z > 0 ? Math.max(0, 1 - (x * x + y * y) * 320) * 0.007 : 0;
    pos.setZ(i, z + dome);
  }
  g.computeVertexNormals();
  return g;
}

function createContouredMuzzleGeometry(): THREE.BufferGeometry {
  // Dual-cushioned plush muzzle pad with subtle philtrum contour
  const g = new THREE.SphereGeometry(0.12, 20, 16);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / 0.12;
    const ny = y / 0.12;
    const lowerCheek = y < 0 ? 1 + (-ny) * 0.08 : 1 - ny * 0.05;
    const backTuck = z < 0 ? z * 0.72 : z * 1.04;
    pos.setXYZ(i, x * lowerCheek, y * (1 - Math.abs(nx) * 0.06), backTuck);
  }
  g.computeVertexNormals();
  return g;
}

function createDishedEarDiscGeometry(): THREE.BufferGeometry {
  // Rounded bear/otter ear cushion with gentle front hollow dish and tapered back
  const g = new THREE.SphereGeometry(0.132, 20, 16);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rNorm = Math.min(1, Math.hypot(x, y) / 0.132);
    const frontDish = z > 0 ? Math.max(0, 1 - rNorm * rNorm) * 0.022 : 0;
    const baseTuck = y < -0.06 ? 0.92 : 1.0;
    pos.setXYZ(i, x * baseTuck, y, (z < 0 ? z * 0.85 : z) - frontDish);
  }
  g.computeVertexNormals();
  return g;
}

function createTeardropEarGeometry(): THREE.BufferGeometry {
  // Sculpted plush bunny/deer/axolotl ear blade (bottom-to-top [-0.185..0.185] along Y)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.185),
    new THREE.Vector2(0.048, -0.172),
    new THREE.Vector2(0.072, -0.115),
    new THREE.Vector2(0.084, -0.03),
    new THREE.Vector2(0.088, 0.045),
    new THREE.Vector2(0.076, 0.115),
    new THREE.Vector2(0.05, 0.16),
    new THREE.Vector2(0.022, 0.18),
    new THREE.Vector2(0.0, 0.185),
  ];
  const g = new THREE.LatheGeometry(pts, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dish = z > 0 ? Math.max(0, 1 - Math.abs(x) / 0.075) * 0.012 : 0;
    const tipCurve = Math.pow(Math.max(0, (y + 0.185) / 0.37), 2) * 0.012;
    pos.setXYZ(i, x * 1.06, y, z * 0.78 - dish + tipCurve);
  }
  g.computeVertexNormals();
  return g;
}

function createCamberedFeatherBladeGeometry(): THREE.BufferGeometry {
  // Layered sculpted airfoil feather blade ([-0.17..0.17] along Y)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.17),
    new THREE.Vector2(0.028, -0.145),
    new THREE.Vector2(0.056, -0.065),
    new THREE.Vector2(0.064, 0.025),
    new THREE.Vector2(0.052, 0.1),
    new THREE.Vector2(0.028, 0.148),
    new THREE.Vector2(0.0, 0.17),
  ];
  const g = new THREE.LatheGeometry(pts, 16);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const camber = Math.max(0, 1 - (x * x) / 0.004) * 0.014;
    const tipSweep = Math.pow(Math.max(0, (y + 0.17) / 0.34), 2) * 0.016;
    pos.setXYZ(i, x * 1.15, y, z * 0.56 + camber - tipSweep);
  }
  g.computeVertexNormals();
  return g;
}

function createCurvedAntlerStemGeometry(): THREE.BufferGeometry {
  // Organic gently S-curved antler main beam ([-0.115..0.115] along Y)
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, -0.115, 0.006),
      new THREE.Vector3(0.006, -0.035, 0.0),
      new THREE.Vector3(0.014, 0.045, -0.01),
      new THREE.Vector3(0.008, 0.115, -0.016),
    ],
    0.028,
    0.015,
    12,
    10
  );
}

function createCurvedAntlerTineGeometry(): THREE.BufferGeometry {
  // Curved secondary tine / botanical stem ([-0.07..0.07] along Y)
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, -0.07, 0.004),
      new THREE.Vector3(0.004, -0.015, 0.0),
      new THREE.Vector3(0.009, 0.035, -0.006),
      new THREE.Vector3(0.005, 0.07, -0.01),
    ],
    0.02,
    0.009,
    10,
    9
  );
}

function createCurvedWhiskerGeometry(): THREE.BufferGeometry {
  // Delicate arched whisker / antenna filament centered at (0,0,0) along Y
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, -0.07, -0.004),
      new THREE.Vector3(0, -0.02, 0.005),
      new THREE.Vector3(0, 0.02, 0.005),
      new THREE.Vector3(0, 0.07, -0.004),
    ],
    0.0038,
    0.0024,
    8,
    6
  );
}

function createCurvedFingerGeometry(len = 0.032, rad = 0.0165): THREE.BufferGeometry {
  const half = len * 0.5;
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, -half, 0.002),
      new THREE.Vector3(0, 0, -0.001),
      new THREE.Vector3(0, half, -0.004),
    ],
    rad,
    rad * 0.72,
    8,
    8
  );
}

function createScallopedTutuGeometry(): THREE.BufferGeometry {
  // Layered scalloped ballet tutu cinched cleanly at real waist radius (~0.205)
  const g = new THREE.CylinderGeometry(0.205, 0.375, 0.125, 36, 3, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.04) {
      const ang = Math.atan2(z, x);
      const tLow = THREE.MathUtils.clamp((0.0625 - y) / 0.125, 0, 1);
      const wave = 1 + Math.cos(ang * 14) * 0.075 * tLow;
      const lift = Math.sin(ang * 14) * 0.012 * tLow;
      pos.setXYZ(i, x * wave, y + lift, z * wave);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createRuffledBallgownGeometry(): THREE.BufferGeometry {
  // Princess ballgown skirt cinched cleanly at real waist (~0.202) with graceful draped volume
  const g = new THREE.CylinderGeometry(0.202, 0.485, 0.33, 40, 4, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.04) {
      const ang = Math.atan2(z, x);
      const tLow = THREE.MathUtils.clamp((0.165 - y) / 0.33, 0, 1);
      const bellCurve = 0.94 + Math.sin(tLow * Math.PI * 0.6) * 0.09;
      const fold = 1 + Math.cos(ang * 8) * 0.055 * tLow + Math.cos(ang * 16) * 0.018 * tLow;
      const hemScallop = Math.cos(ang * 8) * 0.014 * Math.pow(tLow, 1.5);
      pos.setXYZ(i, x * bellCurve * fold, y + hemScallop, z * bellCurve * fold);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createTailoredShoeSoleGeometry(): THREE.BufferGeometry {
  // Anatomical shoe outsole following the chibi foot flare with beveled tread edge
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.022),
    new THREE.Vector2(0.118, -0.02),
    new THREE.Vector2(0.126, -0.008),
    new THREE.Vector2(0.124, 0.012),
    new THREE.Vector2(0.112, 0.021),
    new THREE.Vector2(0.0, 0.022),
  ];
  const g = new THREE.LatheGeometry(pts, 22);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const toeWide = z > 0 ? 1 + (z / 0.126) * 0.12 : 1 - (-z / 0.126) * 0.08;
    const rocker = z > 0.06 ? ((z - 0.06) / 0.07) * 0.006 : 0;
    pos.setXYZ(i, x * toeWide, y + rocker, z * 1.04);
  }
  g.computeVertexNormals();
  return g;
}

function createFlaredShoeCuffGeometry(): THREE.BufferGeometry {
  // Softly flared boot shaft / Mary-Jane strap cuff (bottom-to-top)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.055),
    new THREE.Vector2(0.102, -0.052),
    new THREE.Vector2(0.095, -0.015),
    new THREE.Vector2(0.094, 0.025),
    new THREE.Vector2(0.104, 0.05),
    new THREE.Vector2(0.092, 0.055),
    new THREE.Vector2(0.0, 0.055),
  ];
  const g = new THREE.LatheGeometry(pts, 18);
  g.computeVertexNormals();
  return g;
}

function createSculptedTailPuffGeometry(): THREE.BufferGeometry {
  // Fluffy multi-lobe cloud/rabbit tail pom instead of sterile sphere
  const g = new THREE.SphereGeometry(0.138, 18, 14);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length() || 1;
    const th = Math.atan2(v.z, v.x);
    const ph = Math.acos(THREE.MathUtils.clamp(v.y / len, -1, 1));
    const puff = 1 + 0.065 * Math.sin(th * 4 + ph * 2) * Math.sin(ph) + 0.035 * Math.cos(ph * 5);
    v.multiplyScalar(puff);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createSoftPartyHatGeometry(): THREE.BufferGeometry {
  // Softly beveled cone with plush brim lip (bottom-to-top around Y=0)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.2),
    new THREE.Vector2(0.205, -0.195),
    new THREE.Vector2(0.214, -0.175),
    new THREE.Vector2(0.188, -0.11),
    new THREE.Vector2(0.132, 0.0),
    new THREE.Vector2(0.068, 0.115),
    new THREE.Vector2(0.022, 0.188),
    new THREE.Vector2(0.0, 0.2),
  ];
  const g = new THREE.LatheGeometry(pts, 22);
  g.computeVertexNormals();
  return g;
}

function createStratifiedRockGeometry(): THREE.BufferGeometry {
  // Sculpted natural slate crag boulder with stratified ridges for Gary
  const g = new THREE.IcosahedronGeometry(0.275, 1);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const strata = 1 + 0.08 * Math.sin(v.y * 16 + v.x * 5) + 0.06 * Math.cos(v.z * 9 - v.x * 7);
    v.x *= strata * 1.06;
    v.y *= v.y < -0.1 ? 0.84 : strata * 0.94;
    v.z *= strata;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createCamberedWingPlaneGeometry(): THREE.BufferGeometry {
  // Subdivided cambered wing membrane (same UV & 0.42x0.34 footprint as PlaneGeometry)
  const g = new THREE.PlaneGeometry(0.42, 0.34, 8, 5);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = x / 0.21; // -1..1
    const v = y / 0.17; // -1..1
    const arch = Math.cos(u * Math.PI * 0.45) * 0.022 + Math.cos(v * Math.PI * 0.45) * 0.012;
    const ripple = Math.sin(u * 6.0) * 0.004 * Math.max(0, 1 - Math.abs(v));
    pos.setZ(i, arch + ripple);
  }
  g.computeVertexNormals();
  return g;
}

function createSweptFinBladeGeometry(): THREE.BufferGeometry {
  // Swept hydrofoil whale flipper / tail fluke blade centered along Y ([-0.12..0.12])
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, -0.12, 0.012),
      new THREE.Vector3(0, -0.02, 0.004),
      new THREE.Vector3(0, 0.06, -0.02),
      new THREE.Vector3(0, 0.12, -0.056),
    ],
    0.072,
    0.012,
    12,
    10,
    0.42
  );
}

function createMouthSmileArcGeometry(): THREE.BufferGeometry {
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(-0.046, 0.014, -0.008),
      new THREE.Vector3(-0.02, 0.0, 0.004),
      new THREE.Vector3(0.0, -0.004, 0.008),
      new THREE.Vector3(0.02, 0.0, 0.004),
      new THREE.Vector3(0.046, 0.014, -0.008),
    ],
    0.0065,
    0.0032,
    12,
    7,
    0.8
  );
}

function createMouthCatWGeometry(): THREE.BufferGeometry {
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(-0.048, 0.012, -0.008),
      new THREE.Vector3(-0.024, -0.009, 0.004),
      new THREE.Vector3(0.0, 0.012, 0.009),
      new THREE.Vector3(0.024, -0.009, 0.004),
      new THREE.Vector3(0.048, 0.012, -0.008),
    ],
    0.0062,
    0.0035,
    16,
    7,
    0.8
  );
}

function createLipCushionGeometry(): THREE.BufferGeometry {
  // Plush sculpted heart-cupid lip pillow for Angela-2 glossy/ombre lipsticks
  const g = new THREE.SphereGeometry(0.044, 18, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const cupidDip = y > 0.01 ? 1 - Math.exp(-Math.pow(x / 0.014, 2)) * 0.25 : 1;
    pos.setXYZ(i, x * 1.18, y * 0.54 * cupidDip, z * 0.45);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * 2026 Sculpted Crescent-Section Hair Ribbons, Interwoven Braids & Coiled Ringlets
 */
function createSculptedHairRibbonGeometry(
  curvePoints: THREE.Vector3[],
  baseWidth: number,
  tipWidth: number,
  thickness = 0.28,
  tubularSegs = 16,
  radialSegs = 12,
  outwardHint?: THREE.Vector3
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= tubularSegs; i++) {
    tangents.push(curve.getTangentAt(i / tubularSegs).normalize());
  }

  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const t0 = tangents[0];
  let n0: THREE.Vector3;
  let b0: THREE.Vector3;
  if (outwardHint) {
    // Orient thin face normal `n0` outward along `outwardHint`, wide flat ribbon `b0` tangent to skull!
    n0 = outwardHint.clone().addScaledVector(t0, -outwardHint.dot(t0));
    if (n0.lengthSq() < 1e-4) n0.set(0, 0, 1).addScaledVector(t0, -t0.z);
    n0.normalize();
    b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
  } else {
    const ref = Math.abs(t0.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    n0 = new THREE.Vector3().crossVectors(ref, t0).normalize();
    b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
  }
  normals.push(n0);
  binormals.push(b0);

  const q = new THREE.Quaternion();
  for (let i = 1; i <= tubularSegs; i++) {
    const prevT = tangents[i - 1];
    const curT = tangents[i];
    q.setFromUnitVectors(prevT, curT);
    const n = normals[i - 1].clone().applyQuaternion(q).normalize();
    n.addScaledVector(curT, -n.dot(curT)).normalize();
    const b = new THREE.Vector3().crossVectors(curT, n).normalize();
    normals.push(n);
    binormals.push(b);
  }

  const p = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, p);
    const n = normals[i];
    const b = binormals[i];

    let wScale: number;
    if (i === 0) {
      // Rooted smoothly into crown shell
      wScale = baseWidth * 0.84;
    } else if (i === tubularSegs) {
      // Crisp fine-pointed anime/Zelda hair tip (never blunt hot-dog ends!)
      wScale = Math.max(0.001, tipWidth * 0.08);
    } else if (u < 0.14) {
      wScale = THREE.MathUtils.lerp(baseWidth * 0.84, baseWidth, u / 0.14);
    } else {
      const t = (u - 0.14) / 0.86;
      wScale = THREE.MathUtils.lerp(baseWidth, tipWidth, Math.pow(t, 0.92));
    }

    // Taper thickness softly toward the tip so ends feather delicately
    const thickFade = 1 - Math.pow(u, 1.8) * 0.35;

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      // Sleek almond/crescent hair-lock cross-section: crisp sculpted outer crest, thin feathered edges,
      // gently concave skull-hugging back (never bulky puffy sausages!)
      const edgePinch = 1 - Math.pow(Math.abs(sinA), 2.2) * 0.28;
      const outerCrest = cosA > 0 ? Math.pow(cosA, 2.2) * 0.16 : 0;
      const microFlute = cosA > 0 ? 1 + Math.cos(ang * 3.0) * 0.035 + outerCrest : 0.72;
      const camber = (1 - sinA * sinA) * 0.14 * thickness * (cosA >= 0 ? 1.0 : -0.18);
      const localN = wScale * (cosA * thickness * thickFade * microFlute + camber) * edgePinch;
      const localB = wScale * sinA;
      positions.push(
        p.x + localN * n.x + localB * b.x,
        p.y + localN * n.y + localB * b.y,
        p.z + localN * n.z + localB * b.z
      );
      // Clean root-to-tip V mapping (0 = root, 1 = tip)
      uvs.push(j / radialSegs, u);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const bIdx = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, d, bIdx);
      indices.push(bIdx, d, c);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/**
 * Curved open Hair-Card Sheet with exact root-to-tip UVs (`v=0` root, `v=1` feathered alpha tip)
 * and gentle convex transverse camber so layered cards wrap naturally around the skull with ZERO
 * blocky plastic cylinder/wedge silhouettes!
 */
function createGroomedHairCardGeometry(
  curvePoints: THREE.Vector3[],
  baseWidth: number,
  tipWidth: number,
  camber = 0.028,
  lengthSegs = 14,
  widthSegs = 8,
  outwardHint = new THREE.Vector3(0, 0, 1)
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= lengthSegs; i++) {
    tangents.push(curve.getTangentAt(i / lengthSegs).normalize());
  }

  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const t0 = tangents[0];
  let n0 = outwardHint.clone().addScaledVector(t0, -outwardHint.dot(t0));
  if (n0.lengthSq() < 1e-4) n0 = new THREE.Vector3(0, 0, 1).addScaledVector(t0, -t0.z);
  n0.normalize();
  const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
  normals.push(n0);
  binormals.push(b0);

  const q = new THREE.Quaternion();
  for (let i = 1; i <= lengthSegs; i++) {
    q.setFromUnitVectors(tangents[i - 1], tangents[i]);
    const n = normals[i - 1].clone().applyQuaternion(q).normalize();
    n.addScaledVector(tangents[i], -n.dot(tangents[i])).normalize();
    const b = new THREE.Vector3().crossVectors(tangents[i], n).normalize();
    normals.push(n);
    binormals.push(b);
  }

  const p = new THREE.Vector3();
  for (let i = 0; i <= lengthSegs; i++) {
    const v = i / lengthSegs; // 0 = root, 1 = feathered tip
    curve.getPointAt(v, p);
    const n = normals[i];
    const b = binormals[i];
    const halfW = THREE.MathUtils.lerp(baseWidth, tipWidth, Math.pow(v, 0.88)) * 0.5;
    const localCamber = camber * (1 - v * 0.35);

    for (let j = 0; j <= widthSegs; j++) {
      const u = j / widthSegs; // 0..1 left-to-right across strand card
      const s = u * 2 - 1;     // -1..+1
      // Gentle convex arch across width (center slightly raised, edges tuck snugly toward head!)
      const archOffset = (1 - s * s) * localCamber;
      const latOffset = s * halfW;
      positions.push(
        p.x + n.x * archOffset + b.x * latOffset,
        p.y + n.y * archOffset + b.y * latOffset,
        p.z + n.z * archOffset + b.z * latOffset
      );
      uvs.push(u, v);
    }
  }

  const stride = widthSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * stride + j;
      const bIdx = a + stride;
      const c = bIdx + 1;
      const d = a + 1;
      indices.push(a, d, bIdx);
      indices.push(bIdx, d, c);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function createBraidedPlaitGeometry(): THREE.BufferGeometry {
  // Crisp sculpted interwoven double-helix braid plait tapering cleanly to a fine tip
  const pts: THREE.Vector3[] = [];
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const waveX = Math.sin(t * Math.PI * 6) * THREE.MathUtils.lerp(0.024, 0.008, t);
    const waveZ = Math.cos(t * Math.PI * 6) * THREE.MathUtils.lerp(0.017, 0.006, t);
    pts.push(new THREE.Vector3(waveX, -t * 0.40, waveZ));
  }
  return createTaperedCurveGeometry(pts, 0.048, 0.012, 28, 12, 0.86);
}

function createCurlRingletGeometry(): THREE.BufferGeometry {
  // Tight bouncy sculpted 3D helical corkscrew ringlet (Refs #3 & #5!)
  const pts: THREE.Vector3[] = [];
  const steps = 30;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * 2.4;
    const rad = THREE.MathUtils.lerp(0.052, 0.018, Math.pow(t, 1.15));
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, -t * 0.30, Math.sin(ang) * rad));
  }
  return createSculptedHairRibbonGeometry(pts, 0.042, 0.008, 0.56, 30, 10);
}

function createLongRingletGeometry(): THREE.BufferGeometry {
  // Dramatic hanging 3D corkscrew spiral ringlet cascading root-to-tip with airy spiral gaps (Refs #3 & #5)
  const pts: THREE.Vector3[] = [];
  const steps = 42;
  const turns = 4.1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns;
    const rad = THREE.MathUtils.lerp(0.052, 0.032, Math.pow(t, 1.08)) * (0.76 + 0.24 * Math.sin(t * Math.PI));
    const sway = Math.sin(t * Math.PI * 1.4) * 0.018;
    pts.push(new THREE.Vector3(Math.cos(ang) * rad + sway, -t * 0.62, Math.sin(ang) * rad));
  }
  return createSculptedHairRibbonGeometry(pts, 0.042, 0.008, 0.52, 42, 10);
}

function createCoilSpringGeometry(): THREE.BufferGeometry {
  // Tight sculpted 3D spring coil sprouting outward from scalp (Ref #1 auburn afro curls!)
  const pts: THREE.Vector3[] = [];
  const steps = 26;
  const turns = 2.8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns;
    const env = Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.85);
    const rad = 0.022 + env * 0.026;
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, t * 0.145, Math.sin(ang) * rad));
  }
  return createSculptedHairRibbonGeometry(pts, 0.034, 0.010, 0.58, 26, 9);
}

function createShortCurlHookGeometry(): THREE.BufferGeometry {
  // Playful tumbling short 3D J-spiral curl hook for curly crops & textured crowns (Ref #2!)
  const pts: THREE.Vector3[] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2.15;
    const r = THREE.MathUtils.lerp(0.016, 0.048, t);
    const y = Math.sin(t * Math.PI * 0.85) * 0.042 - t * 0.095;
    pts.push(new THREE.Vector3(Math.sin(ang * 0.65) * r * 0.65, y, Math.cos(ang) * r + t * 0.038));
  }
  return createSculptedHairRibbonGeometry(pts, 0.040, 0.009, 0.50, 20, 10);
}

function createWaveRibbonGeometry(): THREE.BufferGeometry {
  // Deeply undulating 3D S-wave sculpted hair ribbon with crisp beveled crest & fine tip (Refs #3 & #4!)
  const pts: THREE.Vector3[] = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const env = Math.sin(Math.min(1, t * 1.08) * Math.PI * 0.92);
    const waveX = Math.sin(t * Math.PI * 3.8) * 0.032 * (0.35 + 0.65 * env);
    const waveZ = -0.024 * Math.sin(t * Math.PI * 1.0) + Math.cos(t * Math.PI * 3.8) * 0.034 * env;
    pts.push(new THREE.Vector3(waveX, -t * 0.62, waveZ));
  }
  return createSculptedHairRibbonGeometry(pts, 0.072, 0.008, 0.30, 32, 12, new THREE.Vector3(0, 0, -1));
}

function createBobSegmentGeometry(): THREE.BufferGeometry {
  // Cleanly segmented blunt-cut curved bob lock curving smoothly inward at the chin (Ref #7!)
  const pts = [
    new THREE.Vector3(0, 0.04, -0.008),
    new THREE.Vector3(0, -0.08, 0.024),
    new THREE.Vector3(0, -0.22, 0.036),
    new THREE.Vector3(0, -0.34, 0.020),
    new THREE.Vector3(0, -0.42, -0.018),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubularSegs = 18;
  const radialSegs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= tubularSegs; i++) {
    tangents.push(curve.getTangentAt(i / tubularSegs).normalize());
  }
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const n0 = new THREE.Vector3(0, 0, 1);
  n0.addScaledVector(tangents[0], -n0.dot(tangents[0])).normalize();
  const b0 = new THREE.Vector3().crossVectors(tangents[0], n0).normalize();
  normals.push(n0);
  binormals.push(b0);
  const q = new THREE.Quaternion();
  for (let i = 1; i <= tubularSegs; i++) {
    q.setFromUnitVectors(tangents[i - 1], tangents[i]);
    const n = normals[i - 1].clone().applyQuaternion(q).normalize();
    n.addScaledVector(tangents[i], -n.dot(tangents[i])).normalize();
    normals.push(n);
    binormals.push(new THREE.Vector3().crossVectors(tangents[i], n).normalize());
  }
  const p = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, p);
    const n = normals[i];
    const b = binormals[i];
    // Stay full-width nearly all the way to the blunt chin edge, then bevel crisply inward!
    const w = u > 0.92 ? THREE.MathUtils.lerp(0.056, 0.044, (u - 0.92) / 0.08) : THREE.MathUtils.lerp(0.046, 0.058, Math.pow(u, 0.5));
    const thick = u > 0.90 ? THREE.MathUtils.lerp(0.021, 0.008, (u - 0.90) / 0.10) : 0.021;
    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const flatOuter = cosA > 0 ? Math.pow(cosA, 0.72) : cosA * 0.52;
      const edgeGroove = 1 - Math.pow(Math.abs(sinA), 2.4) * 0.24;
      const localN = flatOuter * thick * edgeGroove;
      const localB = sinA * w;
      positions.push(p.x + localN * n.x + localB * b.x, p.y + localN * n.y + localB * b.y, p.z + localN * n.z + localB * b.z);
      uvs.push(j / radialSegs, u);
    }
  }
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const bIdx = a + (radialSegs + 1);
      indices.push(a, a + 1, bIdx);
      indices.push(bIdx, a + 1, bIdx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function createBobBangGeometry(): THREE.BufferGeometry {
  // Crisp sculpted blunt-cut bang strip curving softly down across the brow (Ref #7!)
  const pts = [
    new THREE.Vector3(0, 0.02, 0.0),
    new THREE.Vector3(0, -0.055, 0.052),
    new THREE.Vector3(0, -0.132, 0.072),
    new THREE.Vector3(0, -0.186, 0.068),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubularSegs = 14;
  const radialSegs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= tubularSegs; i++) tangents.push(curve.getTangentAt(i / tubularSegs).normalize());
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const n0 = new THREE.Vector3(0, 0, 1);
  n0.addScaledVector(tangents[0], -n0.dot(tangents[0])).normalize();
  normals.push(n0);
  binormals.push(new THREE.Vector3().crossVectors(tangents[0], n0).normalize());
  const q = new THREE.Quaternion();
  for (let i = 1; i <= tubularSegs; i++) {
    q.setFromUnitVectors(tangents[i - 1], tangents[i]);
    const n = normals[i - 1].clone().applyQuaternion(q).normalize();
    n.addScaledVector(tangents[i], -n.dot(tangents[i])).normalize();
    normals.push(n);
    binormals.push(new THREE.Vector3().crossVectors(tangents[i], n).normalize());
  }
  const p = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, p);
    const n = normals[i];
    const b = binormals[i];
    const w = u > 0.88 ? THREE.MathUtils.lerp(0.036, 0.028, (u - 0.88) / 0.12) : THREE.MathUtils.lerp(0.031, 0.037, u);
    const thick = u > 0.86 ? THREE.MathUtils.lerp(0.015, 0.005, (u - 0.86) / 0.14) : 0.015;
    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const localN = (cosA > 0 ? Math.pow(cosA, 0.72) : cosA * 0.45) * thick;
      const localB = sinA * w;
      positions.push(p.x + localN * n.x + localB * b.x, p.y + localN * n.y + localB * b.y, p.z + localN * n.z + localB * b.z);
      uvs.push(j / radialSegs, u);
    }
  }
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const bIdx = a + (radialSegs + 1);
      indices.push(a, a + 1, bIdx);
      indices.push(bIdx, a + 1, bIdx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function createLayeredBladeGeometry(): THREE.BufferGeometry {
  // Sharp curved anime/layered hair wedge with crisp center ridge and fine dagger tip (Refs #4 & #6!)
  const pts = [
    new THREE.Vector3(0, 0.03, -0.004),
    new THREE.Vector3(0.012, -0.08, 0.030),
    new THREE.Vector3(0.024, -0.22, 0.044),
    new THREE.Vector3(0.010, -0.37, 0.016),
    new THREE.Vector3(-0.006, -0.49, -0.008),
  ];
  return createSculptedHairRibbonGeometry(pts, 0.068, 0.005, 0.36, 22, 10, new THREE.Vector3(0, 0, 1));
}

function createAhogeLoopGeometry(): THREE.BufferGeometry {
  // Classic bouncy curved anime ahoge crest loop rising cleanly from crown part (Ref #6!)
  const pts = [
    new THREE.Vector3(0, -0.02, 0.0),
    new THREE.Vector3(0.018, 0.075, 0.032),
    new THREE.Vector3(0.078, 0.132, 0.056),
    new THREE.Vector3(0.142, 0.105, 0.048),
    new THREE.Vector3(0.155, 0.032, 0.028),
  ];
  return createSculptedHairRibbonGeometry(pts, 0.036, 0.004, 0.42, 20, 8, new THREE.Vector3(0, 1, 0));
}

export const MOCHI_GEO = {
  shadow: new THREE.PlaneGeometry(1.12, 1.12),
  ring: new THREE.RingGeometry(0.5, 0.62, 28),
  torso: createSculptedTorsoGeometry(),
  belly: createSculptedBellyGeometry(),
  head: createSculptedChibiHeadGeometry(),
  facePlane: createSculptedFaceShellGeometry(),
  leg: createStubbyLegGeometry(),
  calf: createCalfGeometry(),
  foot: createChibiFootGeometry(),
  arm: createShoulderArmGeometry(),
  forearm: createForearmGeometry(),
  upperSleeve: createUpperSleeveGeometry(),
  forearmSleeve: createForearmSleeveGeometry(),
  earCone: createPlushEarConeGeometry(),
  earInnerCone: createRoundedInnerEarGeometry(),
  earCapsule: createTeardropEarGeometry(),
  earDisc: createDishedEarDiscGeometry(),
  muzzle: createContouredMuzzleGeometry(),
  plushNose: createPlushNoseGeometry(),
  snoutCone: createRoundedBeakGeometry(0.088, 0.155),
  beakCone: createRoundedBeakGeometry(0.068, 0.125),
  beakLower: createRoundedBeakGeometry(0.052, 0.092),
  dragonHorn: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.07, -0.02),
      new THREE.Vector3(0, 0.145, -0.055),
      new THREE.Vector3(0, 0.21, -0.105),
    ],
    0.044,
    0.009,
    14,
    12
  ),
  frogEyeDome: new THREE.SphereGeometry(0.142, 20, 16),
  frogEyeball: new THREE.SphereGeometry(0.106, 20, 16),
  frogPupil: new THREE.SphereGeometry(0.064, 14, 12),
  frogEyelid: new THREE.SphereGeometry(0.112, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
  whisker: createCurvedWhiskerGeometry(),
  antlerStem: createCurvedAntlerStemGeometry(),
  antlerTine: createCurvedAntlerTineGeometry(),
  wingMembrane: createDragonWingGeometry(),
  featherBlade: createCamberedFeatherBladeGeometry(),
  dorsalRidge: createRoundedRidgeGeometry(),
  tailCurve: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.07, -0.14),
      new THREE.Vector3(0, 0.23, -0.21),
      new THREE.Vector3(0, 0.34, -0.16),
    ],
    0.065,
    0.042,
    14,
    10
  ),
  foxTailCurve: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0.03),
      new THREE.Vector3(0, 0.12, -0.16),
      new THREE.Vector3(0, 0.26, -0.32),
      new THREE.Vector3(0, 0.35, -0.44),
    ],
    0.105,
    0.056,
    16,
    12
  ),
  dragonTailCurve: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0.02),
      new THREE.Vector3(0, 0.02, -0.14),
      new THREE.Vector3(0, 0.08, -0.29),
      new THREE.Vector3(0, 0.17, -0.4),
    ],
    0.088,
    0.026,
    14,
    10
  ),
  otterTailCurve: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0.02),
      new THREE.Vector3(0, -0.02, -0.15),
      new THREE.Vector3(0, 0.01, -0.31),
      new THREE.Vector3(0, 0.05, -0.42),
    ],
    0.102,
    0.024,
    14,
    10,
    0.46
  ),
  tailPuff: createSculptedTailPuffGeometry(),
  spotDisc: new THREE.SphereGeometry(0.062, 12, 10),
  scarfTorus: new THREE.TorusGeometry(0.155, 0.036, 12, 24),
  glassesRim: createGlassesRimGeometry(),
  shadesLens: createShadesLensGeometry(),
  heartLens: createHeartLensGeometry(),
  starLens: createStarLensGeometry(),
  catEyeRim: createCatEyeRimGeometry(),
  sleepMask: createRoundedExtrudeBox(0.42, 0.155, 0.04, 0.055, 0.012),
  glassesBridge: new THREE.CylinderGeometry(0.0085, 0.0085, 0.068, 8),
  // Sculpted Hair Accessories & Jewelry
  tiaraArch: new THREE.TorusGeometry(0.18, 0.014, 8, 20, Math.PI * 0.85),
  headbandArch: new THREE.TorusGeometry(0.32, 0.026, 10, 24, Math.PI * 1.1),
  pearlBead: new THREE.SphereGeometry(0.028, 10, 8),
  chokerBand: new THREE.TorusGeometry(0.135, 0.018, 10, 24),
  // Sculpted Contour-Conforming Clothing (matched directly to TORSO_PROFILE_*!)
  outfitCape: createDrapedCapeGeometry(),
  outfitTunic: createSculptedTunicGeometry(),
  fittedTopMochi: createTailoredTorsoShellGeometry(TORSO_PROFILE_MOCHI, -0.145, 0.244, 0.012, 0, false),
  fittedTopMale: createTailoredTorsoShellGeometry(TORSO_PROFILE_MALE, -0.14, 0.246, 0.012, 0, false),
  fittedTopFemale: createTailoredTorsoShellGeometry(TORSO_PROFILE_FEMALE, -0.14, 0.242, 0.012, 0, false),
  cropTopMochi: createTailoredTorsoShellGeometry(TORSO_PROFILE_MOCHI, -0.02, 0.244, 0.012, 0, false),
  cropTopMale: createTailoredTorsoShellGeometry(TORSO_PROFILE_MALE, -0.01, 0.246, 0.012, 0, false),
  cropTopFemale: createTailoredTorsoShellGeometry(TORSO_PROFILE_FEMALE, -0.01, 0.242, 0.012, 0, false),
  tailoredJacketMochi: createTailoredTorsoShellGeometry(TORSO_PROFILE_MOCHI, -0.20, 0.246, 0.020, 0.008, false),
  tailoredJacketMale: createTailoredTorsoShellGeometry(TORSO_PROFILE_MALE, -0.195, 0.248, 0.020, 0.006, false),
  tailoredJacketFemale: createTailoredTorsoShellGeometry(TORSO_PROFILE_FEMALE, -0.19, 0.244, 0.020, 0.010, false),
  hipBriefMochi: createTailoredTorsoShellGeometry(TORSO_PROFILE_MOCHI, -0.244, -0.025, 0.013, 0, true),
  hipBriefMale: createTailoredTorsoShellGeometry(TORSO_PROFILE_MALE, -0.244, -0.02, 0.013, 0, true),
  hipBriefFemale: createTailoredTorsoShellGeometry(TORSO_PROFILE_FEMALE, -0.244, -0.015, 0.013, 0, true),
  outfitBelt: new THREE.TorusGeometry(0.215, 0.021, 10, 28),
  outfitCollar: new THREE.TorusGeometry(0.145, 0.022, 10, 24),
  outfitStrap: createRoundedExtrudeBox(0.044, 0.20, 0.022, 0.014, 0.008),
  outfitBib: createRoundedExtrudeBox(0.195, 0.175, 0.032, 0.028, 0.01),
  outfitFlap: createRoundedExtrudeBox(0.27, 0.145, 0.032, 0.026, 0.01),
  outfitRoll: new THREE.CylinderGeometry(0.056, 0.056, 0.26, 14),
  outfitCuff: new THREE.TorusGeometry(0.043, 0.012, 10, 18),
  outfitPuffSleeve: createPuffSleeveGeometry(),
  packBox: createRoundedExtrudeBox(0.25, 0.27, 0.145, 0.05, 0.018),
  skirtCone: createPleatedSkirtGeometry(),
  skirtPleat: createRoundedExtrudeBox(0.052, 0.19, 0.028, 0.014, 0.007),
  skirtFlare: createFlaredGownGeometry(),
  skirtTutu: createScallopedTutuGeometry(),
  ballgownSkirt: createRuffledBallgownGeometry(),
  floorBallgownSkirt: createFloorBallgownGeometry(),
  mermaidGownSkirt: createMermaidGownGeometry(),
  columnMaxiSkirt: createColumnMaxiGeometry(),
  pleatedMaxiSkirt: createPleatedMaxiGeometry(),
  hanfuRobeSkirt: createHanfuRobeSkirtGeometry(),
  trenchCoatSkirt: createTrenchCoatSkirtGeometry(),
  royalTrainCape: createRoyalTrainCapeGeometry(),
  pantLeg: createPantThighGeometry(),
  pantThigh: createPantThighGeometry(),
  pantCalf: createPantCalfGeometry(),
  shortSleeve: new THREE.SphereGeometry(0.088, 14, 12),
  tieBlade: createNecktieBladeGeometry(),
  wingPetal: createSculptedWingPetalGeometry(),
  flowerPetal: createFlowerPetalGeometry(),
  gemFacet: new THREE.OctahedronGeometry(0.072, 0),
  crescentMoon: createCrescentMoonGeometry(),
  shoeUpper: createChibiFootGeometry(),
  shoeSole: createTailoredShoeSoleGeometry(),
  shoeCuff: createFlaredShoeCuffGeometry(),
  heelPump: new THREE.ConeGeometry(0.032, 0.085, 10),
  // Sculpted 3D Facial Features (eyes, corneas, eyelids, lashes, brows, lips, mouths)
  eyeSclera: createEyeScleraGeometry(),
  eyeIris: createEyeIrisDiscGeometry(),
  eyeCornea: createEyeCorneaDomeGeometry(),
  eyeUpperLid: createEyeLidDomeGeometry(false),
  eyeLowerLid: createEyeLidDomeGeometry(true),
  eyeLashArc: createEyeLashArcGeometry(),
  eyeLashWing: createEyeLashWingGeometry(),
  browArc: createBrowArcGeometry(),
  mouthSmileArc: createMouthSmileArcGeometry(),
  mouthCatW: createMouthCatWGeometry(),
  lipCushion: createLipCushionGeometry(),
  mouthOpenCup: new THREE.SphereGeometry(0.046, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
  handFinger: createCurvedFingerGeometry(0.034, 0.0165),
  handThumb: createCurvedFingerGeometry(0.03, 0.0175),
  handPawPad: new THREE.SphereGeometry(0.03, 12, 10),
  // Sculpted Hair Strands, Ribbons, Braids & Spirals
  hairCap: createSculptedHairCapGeometry(),
  hairBackCap: createSculptedBackHairGeometry(),
  hairLock: createSculptedHairRibbonGeometry(
    [
      new THREE.Vector3(0, 0.11, -0.004),
      new THREE.Vector3(0.008, -0.015, 0.024),
      new THREE.Vector3(0.004, -0.145, 0.010),
    ],
    0.072,
    0.006,
    0.26,
    22,
    12
  ),
  hairWisp: createSculptedHairRibbonGeometry(
    [
      new THREE.Vector3(0, 0.095, 0.0),
      new THREE.Vector3(0.012, -0.01, 0.020),
      new THREE.Vector3(0.005, -0.138, 0.006),
    ],
    0.038,
    0.004,
    0.26,
    20,
    10
  ),
  hairSpike: createSculptedHairRibbonGeometry(
    [
      new THREE.Vector3(0, -0.085, 0),
      new THREE.Vector3(0.010, 0.032, 0.018),
      new THREE.Vector3(0, 0.195, -0.014),
    ],
    0.074,
    0.005,
    0.30,
    20,
    12
  ),
  humanCrownSweep: createSculptedHairRibbonGeometry(
    [
      new THREE.Vector3(0, 0.0, 0.0),
      new THREE.Vector3(0, 0.026, 0.118),
      new THREE.Vector3(0, -0.014, 0.232),
      new THREE.Vector3(0, -0.105, 0.305),
    ],
    0.106,
    0.018,
    0.22,
    24,
    12,
    new THREE.Vector3(0, 1, 0)
  ),
  humanForeheadLock: createSculptedHairRibbonGeometry(
    [
      new THREE.Vector3(0, 0.016, 0.006),
      new THREE.Vector3(0, -0.056, 0.068),
      new THREE.Vector3(0, -0.132, 0.104),
      new THREE.Vector3(0, -0.204, 0.118),
    ],
    0.064,
    0.008,
    0.24,
    26,
    12,
    new THREE.Vector3(0, 0, 1)
  ),
  humanCheekFrame: createSculptedHairRibbonGeometry(
    [
      new THREE.Vector3(0.014, 0.01, 0.0),
      new THREE.Vector3(0.072, -0.10, 0.014),
      new THREE.Vector3(0.092, -0.22, 0.024),
      new THREE.Vector3(0.068, -0.37, 0.014),
    ],
    0.068,
    0.008,
    0.26,
    28,
    12,
    new THREE.Vector3(1, 0, 0)
  ),
  humanCheekFrameL: createSculptedHairRibbonGeometry(
    [
      new THREE.Vector3(-0.014, 0.01, 0.0),
      new THREE.Vector3(-0.072, -0.10, 0.014),
      new THREE.Vector3(-0.092, -0.22, 0.024),
      new THREE.Vector3(-0.068, -0.37, 0.014),
    ],
    0.068,
    0.008,
    0.26,
    28,
    12,
    new THREE.Vector3(-1, 0, 0)
  ),
  humanBackCascade: createSculptedHairRibbonGeometry(
    [
      new THREE.Vector3(0, 0.07, 0.01),
      new THREE.Vector3(0.006, -0.09, -0.028),
      new THREE.Vector3(-0.008, -0.28, -0.020),
      new THREE.Vector3(0.006, -0.47, 0.006),
      new THREE.Vector3(0.0, -0.64, 0.026),
    ],
    0.108,
    0.014,
    0.25,
    30,
    14,
    new THREE.Vector3(0, 0, -1)
  ),
  hairCurl: createFluffyCurlGeometry(),
  hairCurlRinglet: createCurlRingletGeometry(),
  hairRingletLong: createLongRingletGeometry(),
  hairCoilSpring: createCoilSpringGeometry(),
  hairShortCurlHook: createShortCurlHookGeometry(),
  hairWaveRibbon: createWaveRibbonGeometry(),
  hairBobSegment: createBobSegmentGeometry(),
  hairBobBang: createBobBangGeometry(),
  hairLayeredBlade: createLayeredBladeGeometry(),
  hairAhogeLoop: createAhogeLoopGeometry(),
  hairPlaitBraid: createBraidedPlaitGeometry(),
  hairTail: createSculptedHairRibbonGeometry(
    [
      new THREE.Vector3(0, 0.13, 0.01),
      new THREE.Vector3(0, -0.04, -0.032),
      new THREE.Vector3(0.012, -0.22, -0.012),
      new THREE.Vector3(-0.008, -0.40, 0.024),
      new THREE.Vector3(0.006, -0.54, 0.044),
    ],
    0.098,
    0.010,
    0.28,
    26,
    14
  ),
  hairSpiral: createSpiralDrillGeometry(),
  hairAhoge: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.035, 0.085, 0.01),
      new THREE.Vector3(0.095, 0.11, 0.02),
      new THREE.Vector3(0.125, 0.065, 0.02),
    ],
    0.03,
    0.005,
    12,
    8
  ),
  hairBraidBead: new THREE.SphereGeometry(0.072, 12, 10),
  hairBand: new THREE.TorusGeometry(0.1, 0.024, 10, 18),
  // Groomed Open Feathered Hair-Card Sheets (root v=0 -> wispy alpha tip v=1)
  hairCardCrown: createGroomedHairCardGeometry(
    [
      new THREE.Vector3(0, 0.01, 0.0),
      new THREE.Vector3(0, 0.036, 0.12),
      new THREE.Vector3(0, -0.010, 0.25),
      new THREE.Vector3(0, -0.140, 0.33),
    ],
    0.26,
    0.22,
    0.046,
    14,
    8,
    new THREE.Vector3(0, 1, 0)
  ),
  hairCardBang: createGroomedHairCardGeometry(
    [
      new THREE.Vector3(0, 0.015, -0.008),
      new THREE.Vector3(0, -0.068, 0.036),
      new THREE.Vector3(0, -0.155, 0.056),
      new THREE.Vector3(0, -0.238, 0.062),
    ],
    0.19,
    0.16,
    0.032,
    14,
    8,
    new THREE.Vector3(0, 0, 1)
  ),
  hairCardSide: createGroomedHairCardGeometry(
    [
      new THREE.Vector3(0, 0.02, 0.0),
      new THREE.Vector3(0.028, -0.11, 0.016),
      new THREE.Vector3(0.038, -0.25, 0.026),
      new THREE.Vector3(0.012, -0.40, 0.018),
    ],
    0.20,
    0.17,
    0.034,
    16,
    8,
    new THREE.Vector3(1, 0, 0)
  ),
  hairCardSideL: createGroomedHairCardGeometry(
    [
      new THREE.Vector3(0, 0.02, 0.0),
      new THREE.Vector3(-0.028, -0.11, 0.016),
      new THREE.Vector3(-0.038, -0.25, 0.026),
      new THREE.Vector3(-0.012, -0.40, 0.018),
    ],
    0.20,
    0.17,
    0.034,
    16,
    8,
    new THREE.Vector3(-1, 0, 0)
  ),
  hairCardBack: createGroomedHairCardGeometry(
    [
      new THREE.Vector3(0, 0.02, 0.0),
      new THREE.Vector3(0, -0.10, -0.032),
      new THREE.Vector3(0, -0.25, -0.028),
      new THREE.Vector3(0, -0.42, -0.008),
    ],
    0.34,
    0.30,
    0.064,
    16,
    10,
    new THREE.Vector3(0, 0, -1)
  ),
  hairCardBackNarrow: createGroomedHairCardGeometry(
    [
      new THREE.Vector3(0, 0.02, 0.0),
      new THREE.Vector3(0, -0.11, -0.024),
      new THREE.Vector3(0, -0.26, -0.014),
      new THREE.Vector3(0, -0.42, 0.012),
    ],
    0.22,
    0.17,
    0.038,
    16,
    8,
    new THREE.Vector3(0, 0, -1)
  ),
  hairCardWisp: createGroomedHairCardGeometry(
    [
      new THREE.Vector3(0, 0.01, 0.0),
      new THREE.Vector3(0.012, -0.09, 0.022),
      new THREE.Vector3(-0.008, -0.20, 0.032),
      new THREE.Vector3(0.008, -0.32, 0.028),
    ],
    0.15,
    0.11,
    0.022,
    12,
    6,
    new THREE.Vector3(0, 0, 1)
  ),
  hairCardSpike: createGroomedHairCardGeometry(
    [
      new THREE.Vector3(0, -0.03, 0.0),
      new THREE.Vector3(0, 0.06, 0.030),
      new THREE.Vector3(0, 0.16, 0.026),
      new THREE.Vector3(0, 0.25, -0.008),
    ],
    0.18,
    0.12,
    0.028,
    12,
    6,
    new THREE.Vector3(0, 0, 1)
  ),
  // Hats & Companions & Rod
  humanHeadMale: createSculptedHumanHeadGeometry(false),
  humanHeadFemale: createSculptedHumanHeadGeometry(true),
  humanFacePlaneMale: createSculptedHumanFaceShellGeometry(false),
  humanFacePlaneFemale: createSculptedHumanFaceShellGeometry(true),
  humanHairCap: createHumanHairCapGeometry(false),
  humanHairCapMale: createHumanHairCapGeometry(false),
  humanHairCapFemale: createHumanHairCapGeometry(true),
  humanHairBackCap: createHumanBackHairGeometry(false),
  humanHairBackCapMale: createHumanBackHairGeometry(false),
  humanHairBackCapFemale: createHumanBackHairGeometry(true),
  torsoHumanMale: createHumanMaleTorsoGeometry(),
  torsoHumanFemale: createHumanFemaleTorsoGeometry(),
  humanEar: createSculptedHumanEarGeometry(1),
  humanEarR: createSculptedHumanEarGeometry(1),
  humanEarL: createSculptedHumanEarGeometry(-1),
  humanNose: createSculptedHumanNoseGeometry(),
  hatCone: createSoftPartyHatGeometry(),
  hatWizardCone: createCurvedWizardHatGeometry(),
  hatBrim: new THREE.CylinderGeometry(0.42, 0.44, 0.046, 28),
  hatDome: new THREE.SphereGeometry(0.27, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
  hatCrown: new THREE.CylinderGeometry(0.21, 0.17, 0.17, 12),
  hatTorus: new THREE.TorusGeometry(0.23, 0.03, 10, 26),
  hatCuff: new THREE.TorusGeometry(0.285, 0.044, 12, 26),
  hatGills: new THREE.CylinderGeometry(0.32, 0.25, 0.06, 22),
  pom: new THREE.SphereGeometry(0.075, 14, 12),
  orb: new THREE.SphereGeometry(0.09, 12, 10),
  compRockFacet: createStratifiedRockGeometry(),
  compWingPlane: createCamberedWingPlaneGeometry(),
  compRippleTorus: new THREE.TorusGeometry(0.36, 0.018, 10, 28),
  compButtonDisc: new THREE.CylinderGeometry(0.11, 0.11, 0.032, 20),
  compNeckRing: new THREE.TorusGeometry(0.24, 0.055, 10, 22),
  compFinBlade: createSweptFinBladeGeometry(),
  rodGrip: new THREE.CylinderGeometry(0.032, 0.036, 0.28, 10),
  rodShaftBase: new THREE.CylinderGeometry(0.018, 0.025, 0.64, 8),
  rodShaftMid: new THREE.CylinderGeometry(0.013, 0.018, 0.58, 8),
  rodShaftTip: new THREE.CylinderGeometry(0.007, 0.013, 0.54, 8),
  rodReelBody: new THREE.CylinderGeometry(0.055, 0.055, 0.055, 12),
  rodReelCrank: new THREE.BoxGeometry(0.016, 0.085, 0.016),
  rodReelKnob: new THREE.SphereGeometry(0.02, 8, 6),
  rodGuide: new THREE.TorusGeometry(0.022, 0.005, 6, 12),
  // Handheld house interaction props (pooled per rig, shared geometries)
  propBookCover: new THREE.BoxGeometry(0.17, 0.22, 0.022),
  propBookPage: new THREE.BoxGeometry(0.145, 0.195, 0.024),
  propBrushHandle: new THREE.CylinderGeometry(0.012, 0.018, 0.28, 8),
  propBrushTip: new THREE.ConeGeometry(0.022, 0.07, 8),
  propPaletteDisc: new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14),
  propPaletteDab: new THREE.SphereGeometry(0.026, 6, 5),
  propCanBody: new THREE.CylinderGeometry(0.095, 0.11, 0.18, 12),
  propCanSpout: new THREE.CylinderGeometry(0.014, 0.028, 0.19, 8),
  propCanHandle: new THREE.TorusGeometry(0.08, 0.015, 6, 12, Math.PI),
  propCupBody: new THREE.CylinderGeometry(0.072, 0.054, 0.095, 12),
  propPokerShaft: new THREE.CylinderGeometry(0.014, 0.016, 0.48, 8),
  propTreatBerry: new THREE.SphereGeometry(0.042, 8, 6),
  // ==================== CUSTOMIZABLE 3D WING SETS (Right +X canonical; mirror X for Left) ====================
  wingFairyUpper: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.18, 0.24, 0.52, 0.56, 0.92, 0.58);
    s.bezierCurveTo(1.12, 0.59, 1.18, 0.42, 1.02, 0.24);
    s.bezierCurveTo(0.86, 0.06, 0.92, -0.02, 0.72, -0.08);
    s.bezierCurveTo(0.50, -0.15, 0.24, -0.12, 0, -0.03);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 20 });
    g.translate(0, 0, -0.007);
    g.computeVertexNormals();
    return g;
  })(),
  wingFairyLower: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.04);
    s.bezierCurveTo(0.22, -0.04, 0.56, -0.10, 0.72, -0.34);
    s.bezierCurveTo(0.80, -0.47, 0.66, -0.60, 0.48, -0.52);
    s.bezierCurveTo(0.28, -0.43, 0.14, -0.26, 0, -0.12);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 18 });
    g.translate(0, 0, -0.006);
    g.computeVertexNormals();
    return g;
  })(),
  wingFairyRib: (() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 0.0, 0.012),
      new THREE.Vector3(0.32, 0.22, 0.018),
      new THREE.Vector3(0.68, 0.42, 0.016),
      new THREE.Vector3(1.02, 0.48, 0.010),
    ]);
    return new THREE.TubeGeometry(c, 20, 0.014, 7, false);
  })(),
  wingDragonMembrane: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.04);
    s.bezierCurveTo(0.22, 0.28, 0.48, 0.54, 0.84, 0.56); // upper arch to wrist claw
    s.bezierCurveTo(1.02, 0.46, 1.18, 0.34, 1.24, 0.22); // sweeping primary tip
    s.bezierCurveTo(1.02, 0.14, 0.88, 0.02, 0.82, -0.18); // deep scallop 1
    s.bezierCurveTo(0.68, -0.06, 0.54, -0.10, 0.48, -0.32); // scallop 2
    s.bezierCurveTo(0.34, -0.14, 0.18, -0.14, 0.08, -0.26); // scallop 3
    s.lineTo(0, -0.08);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 16 });
    g.translate(0, 0, -0.008);
    g.computeVertexNormals();
    return g;
  })(),
  wingDragonArm: (() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, 0.0),
      new THREE.Vector3(0.32, 0.34, 0.01),
      new THREE.Vector3(0.76, 0.56, 0.01),
      new THREE.Vector3(1.24, 0.22, 0.0),
    ]);
    return new THREE.TubeGeometry(c, 22, 0.026, 8, false);
  })(),
  wingDragonSpoke: (() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.74, 0.54, 0.0),
      new THREE.Vector3(0.78, 0.18, 0.012),
      new THREE.Vector3(0.82, -0.18, 0.0),
    ]);
    return new THREE.TubeGeometry(c, 12, 0.015, 6, false);
  })(),
  wingButterflyUpper: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.02);
    s.bezierCurveTo(0.24, 0.32, 0.66, 0.64, 0.96, 0.56);
    s.bezierCurveTo(1.14, 0.50, 1.06, 0.22, 0.88, 0.06);
    s.bezierCurveTo(0.68, -0.10, 0.32, -0.10, 0, -0.02);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2, curveSegments: 22 });
    g.translate(0, 0, -0.006);
    g.computeVertexNormals();
    return g;
  })(),
  wingButterflyLower: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.03);
    s.bezierCurveTo(0.28, -0.04, 0.66, -0.12, 0.72, -0.34);
    s.bezierCurveTo(0.76, -0.48, 0.68, -0.68, 0.58, -0.76); // graceful swallowtail tip!
    s.bezierCurveTo(0.50, -0.58, 0.36, -0.54, 0.22, -0.46);
    s.bezierCurveTo(0.08, -0.36, 0.04, -0.20, 0, -0.08);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 20 });
    g.translate(0, 0, -0.0055);
    g.computeVertexNormals();
    return g;
  })(),
  wingCrystalShard: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.28, 0.14);
    s.lineTo(0.88, 0.04);
    s.lineTo(0.96, 0.0);
    s.lineTo(0.88, -0.04);
    s.lineTo(0.28, -0.11);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.012, bevelSegments: 1 });
    g.translate(0, 0, -0.011);
    g.computeVertexNormals();
    return g;
  })(),
  wingMothUpper: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.02);
    s.bezierCurveTo(0.22, 0.22, 0.58, 0.42, 0.94, 0.36);
    s.bezierCurveTo(1.12, 0.33, 1.04, 0.06, 0.80, -0.08);
    s.bezierCurveTo(0.56, -0.22, 0.26, -0.18, 0, -0.04);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 2, curveSegments: 20 });
    g.translate(0, 0, -0.009);
    g.computeVertexNormals();
    return g;
  })(),
  wingMothTail: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.06);
    s.bezierCurveTo(0.24, -0.08, 0.48, -0.18, 0.52, -0.44);
    s.bezierCurveTo(0.55, -0.66, 0.68, -0.84, 0.54, -0.94);
    s.bezierCurveTo(0.42, -0.82, 0.38, -0.62, 0.28, -0.46);
    s.bezierCurveTo(0.16, -0.30, 0.08, -0.22, 0, -0.12);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 20 });
    g.translate(0, 0, -0.007);
    g.computeVertexNormals();
    return g;
  })(),
  wingPetalBlade: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.22, 0.19, 0.60, 0.24, 0.82, 0.04);
    s.bezierCurveTo(0.86, 0.0, 0.86, -0.02, 0.80, -0.06);
    s.bezierCurveTo(0.56, -0.22, 0.20, -0.16, 0, -0.02);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2, curveSegments: 18 });
    g.translate(0, 0, -0.006);
    g.computeVertexNormals();
    return g;
  })(),
  wingTechPane: (() => {
    const s = new THREE.Shape();
    s.moveTo(0.06, 0.04);
    s.lineTo(0.44, 0.36);
    s.lineTo(1.06, 0.42);
    s.lineTo(0.86, 0.12);
    s.lineTo(0.96, 0.02);
    s.lineTo(0.52, -0.16);
    s.lineTo(0.10, -0.08);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.010, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1 });
    g.translate(0, 0, -0.005);
    g.computeVertexNormals();
    return g;
  })(),
  wingBatMembrane: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.02);
    s.bezierCurveTo(0.28, 0.26, 0.60, 0.46, 0.94, 0.42);
    s.bezierCurveTo(0.84, 0.22, 0.92, 0.06, 0.72, -0.14);
    s.bezierCurveTo(0.58, -0.02, 0.42, -0.08, 0.34, -0.26);
    s.bezierCurveTo(0.22, -0.10, 0.10, -0.10, 0, -0.16);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 16 });
    g.translate(0, 0, -0.006);
    g.computeVertexNormals();
    return g;
  })(),
};

MOCHI_GEO.shadow.rotateX(-Math.PI / 2);
MOCHI_GEO.ring.rotateX(-Math.PI / 2);
MOCHI_GEO.glassesBridge.rotateZ(Math.PI / 2);
MOCHI_GEO.compRippleTorus.rotateX(Math.PI / 2);
MOCHI_GEO.compButtonDisc.rotateX(Math.PI / 2);
MOCHI_GEO.rodGrip.rotateX(Math.PI / 2);
MOCHI_GEO.rodShaftBase.rotateX(Math.PI / 2);
MOCHI_GEO.rodShaftMid.rotateX(Math.PI / 2);
MOCHI_GEO.rodShaftTip.rotateX(Math.PI / 2);
MOCHI_GEO.rodReelBody.rotateZ(Math.PI / 2);
MOCHI_GEO.propBrushHandle.rotateX(Math.PI / 2);
MOCHI_GEO.propBrushTip.rotateX(Math.PI / 2);
MOCHI_GEO.propPokerShaft.rotateX(Math.PI / 2);
