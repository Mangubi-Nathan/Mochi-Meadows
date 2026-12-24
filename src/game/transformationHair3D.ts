import * as THREE from 'three';
import type { MerfolkForm } from './constants';
import { sampleHumanHeadSurfaceX, sampleHumanHeadSurfaceZ } from './mochiGeometries3D';
import { HairRig3D, resetHairRigBones } from './hairRig3D';

export type TransformHairKind = 'none' | 'wing' | 'merfolk';

export interface TransformHairDescriptor {
  kind: TransformHairKind;
  variant: string;
  form: MerfolkForm;
  /** Signature glow/accent color used to softly tint tips & ornaments */
  accentHex: string;
  /** Secondary harmony color for hair ornaments */
  bandHex: string;
}

export interface TransformHairGeoPack {
  hairCap: THREE.BufferGeometry;
  hairBackCap: THREE.BufferGeometry;
  humanHairCapMale: THREE.BufferGeometry;
  humanHairCapFemale: THREE.BufferGeometry;
  humanHairBackCapMale: THREE.BufferGeometry;
  humanHairBackCapFemale: THREE.BufferGeometry;
  humanCrownSweep: THREE.BufferGeometry;
  humanForeheadLock: THREE.BufferGeometry;
  humanCheekFrame: THREE.BufferGeometry;
  humanCheekFrameL: THREE.BufferGeometry;
  humanBackCascade: THREE.BufferGeometry;
  hairLock: THREE.BufferGeometry;
  hairWisp: THREE.BufferGeometry;
  hairSpike: THREE.BufferGeometry;
  hairCurl: THREE.BufferGeometry;
  hairCurlRinglet: THREE.BufferGeometry;
  hairPlaitBraid: THREE.BufferGeometry;
  hairTail: THREE.BufferGeometry;
  hairSpiral: THREE.BufferGeometry;
  hairAhoge: THREE.BufferGeometry;
  hairBraidBead: THREE.BufferGeometry;
  hairBand: THREE.BufferGeometry;
  hairCardCrown?: THREE.BufferGeometry;
  hairCardBang?: THREE.BufferGeometry;
  hairCardSide?: THREE.BufferGeometry;
  hairCardSideL?: THREE.BufferGeometry;
  hairCardBack?: THREE.BufferGeometry;
  hairCardBackNarrow?: THREE.BufferGeometry;
  hairCardWisp?: THREE.BufferGeometry;
  hairCardSpike?: THREE.BufferGeometry;
  pom: THREE.BufferGeometry;
  orb: THREE.BufferGeometry;
  wingPetal: THREE.BufferGeometry;
}

export interface TransformHairTarget {
  hairGroup: THREE.Group;
  hairRig?: HairRig3D;
  hairMat: THREE.MeshPhysicalMaterial;
  hairShadeMat: THREE.MeshPhysicalMaterial;
  hairTipMat: THREE.MeshPhysicalMaterial;
  hairCardMat?: THREE.MeshPhysicalMaterial;
  hairCardShadeMat?: THREE.MeshPhysicalMaterial;
  hairCardTipMat?: THREE.MeshPhysicalMaterial;
  hairAccMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  hairTailL?: THREE.Group;
  hairTailR?: THREE.Group;
  hairTailBack?: THREE.Group;
  hairSideL?: THREE.Group;
  hairSideR?: THREE.Group;
  hairBunL?: THREE.Group;
  hairBunR?: THREE.Group;
  hairCrest?: THREE.Group;
  hairBackAmp: number;
  hairTailAmp: number;
  hairHasDomeHat: boolean;
  hairHasCapHat: boolean;
}

/** Shared reusable small ornament geometries (allocated once, zero leak) */
let cachedOrnaments: {
  gem: THREE.BufferGeometry;
  starSpike: THREE.BufferGeometry;
  pearl: THREE.BufferGeometry;
  ring: THREE.BufferGeometry;
  crescent: THREE.BufferGeometry;
} | null = null;

function getOrnaments() {
  if (!cachedOrnaments) {
    cachedOrnaments = {
      gem: new THREE.OctahedronGeometry(0.044, 0),
      starSpike: new THREE.ConeGeometry(0.022, 0.095, 5),
      pearl: new THREE.SphereGeometry(0.036, 12, 10),
      ring: new THREE.TorusGeometry(0.088, 0.014, 8, 22),
      crescent: new THREE.TorusGeometry(0.056, 0.013, 8, 20, Math.PI * 1.45),
    };
  }
  return cachedOrnaments;
}

function clearHairGroup(group: THREE.Group): void {
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

/**
 * Builds one of 36 unique, skull-fitted 3D transformation hairstyles:
 * - 12 Wing variations × Male/Female (24 styles)
 * - 6 Merfolk variations × Male/Female (12 styles)
 *
 * Every strand anchors to the exact mathematical skull profile
 * (sampleHumanHeadSurfaceZ / sampleHumanHeadSurfaceX for human rigs,
 * and species-fitted proportions for Mochi animal/slime/frog rigs),
 * while wiring hairTailBack/hairTailL/hairTailR/hairSideL/hairSideR/
 * hairBunL/hairBunR/hairCrest for smooth spring-physics animation.
 */
export function buildTransformationHair(
  rig: TransformHairTarget,
  geo: TransformHairGeoPack,
  desc: TransformHairDescriptor,
  sp: string,
  isHuman: boolean,
  hairVolScale = 1.0
): void {
  const hr = rig.hairRig;
  if (hr) {
    resetHairRigBones(hr);
  } else {
    clearHairGroup(rig.hairGroup);
  }
  const crownParent = hr ? hr.crown : rig.hairGroup;
  rig.hairTailL = undefined;
  rig.hairTailR = undefined;
  rig.hairTailBack = undefined;
  rig.hairSideL = undefined;
  rig.hairSideR = undefined;
  rig.hairBunL = undefined;
  rig.hairBunR = undefined;
  rig.hairCrest = undefined;
  rig.hairBackAmp = 1.0;
  rig.hairTailAmp = 1.0;
  rig.hairHasDomeHat = false;
  rig.hairHasCapHat = false;

  const isSlime = sp === 'slime';
  const isFrog = sp === 'frog';
  const isFemale = desc.form === 'female';
  // Match exact head skull geometry of the player rig!
  const isFemaleSkull = sp === 'human_f';
  const hSX = isHuman ? (isFemaleSkull ? 0.895 : 0.925) : 1.0;
  const hFZ = isHuman ? 0.915 : 1.0;
  const hBZ = isHuman ? 0.99 : 1.0;
  const bangS = isHuman ? 0.95 : 1.0;
  const volScale = Math.max(0.84, Math.min(1.32, hairVolScale));
  const volDelta = volScale - 1.0;
  const volW = 1.0 + volDelta * 0.42;
  const volD = 1.0 + volDelta * 0.72;
  const volLift = volDelta * 0.018;

  const mat = rig.hairMat;
  const shade = rig.hairShadeMat;
  const tipMat = rig.hairTipMat;
  const cMat = rig.hairCardMat || mat;
  const cShade = rig.hairCardShadeMat || shade;
  const cTip = rig.hairCardTipMat || tipMat;
  // Render smooth volumetric sculpted 3D locks on the articulated hair rig (zero jagged paper cutouts!)
  const hasCards = false;
  const ornMat = rig.hairAccMat;
  const bandMat = rig.accentMat;
  const orn = getOrnaments();

  const addCard = (
    parent: THREE.Group,
    cardGeo: THREE.BufferGeometry,
    m: THREE.Material,
    px: number,
    py: number,
    pz: number,
    rx: number,
    ry: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number,
    castShadow = true
  ) => {
    const mesh = new THREE.Mesh(cardGeo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = castShadow;
    parent.add(mesh);
    return mesh;
  };

  // Exact head-hugging group placement matching rebuildHairParts
  rig.hairGroup.scale.set(
    isSlime ? 1.05 : isFrog ? 1.07 : 1.0,
    isSlime ? 0.86 : isFrog ? 0.9 : isHuman ? 1.0 : 1.01,
    isSlime ? 1.06 : isFrog ? 1.03 : 1.0
  );
  rig.hairGroup.position.set(
    0,
    isSlime ? -0.06 : isFrog ? -0.02 : isHuman ? 0.002 : 0.01,
    isHuman ? 0 : -0.01
  );

  // ==================== SHARED SKULL-FITTED PRIMITIVE HELPERS ====================
  const addCap = (volume = 1.0, backLen = 1.0) => {
    const capGeo = isHuman
      ? isFemaleSkull
        ? geo.humanHairCapFemale
        : geo.humanHairCapMale
      : geo.hairCap;
    const cap = new THREE.Mesh(capGeo, mat);
    cap.rotation.x = isHuman ? 0 : -0.05;
    cap.castShadow = true;
    crownParent.add(cap);

    const backGeo = isHuman
      ? isFemaleSkull
        ? geo.humanHairBackCapFemale
        : geo.humanHairBackCapMale
      : geo.hairBackCap;
    const back = new THREE.Mesh(backGeo, isHuman ? mat : shade);
    back.rotation.x = isHuman ? 0 : -0.04;
    back.scale.set(
      1.0,
      isHuman ? Math.max(0.96, Math.min(1.08, backLen)) : Math.max(0.94, Math.min(1.12, backLen)),
      1.0
    );
    back.castShadow = true;
    crownParent.add(back);

    const volBoost = Math.max(0, volume - 1.0) + Math.max(0, volDelta) * 0.65;
    const partX = isHuman ? (isFemale ? 0.016 : -0.032) : 0.022;
    const apexY = (isHuman ? 0.436 : 0.428) + (isFemale ? 0.008 : 0.0) + volBoost * 0.06 + volLift * 0.7;

    if (hasCards && geo.hairCardCrown) {
      for (const side of [-1, 1] as const) {
        addCard(crownParent, geo.hairCardCrown, cShade, partX + side * 0.022, apexY - 0.006, -0.010, -0.04, side * 0.88, side * 0.04, 1.12 * volW, 1.04 * volD, 1.16 * volW);
        addCard(crownParent, geo.hairCardCrown, cMat, partX + side * 0.024, apexY, -0.012, -0.02, side * 1.48, side * 0.04, 1.14 * volW, 1.02 * volD, 1.18 * volW);
        addCard(crownParent, geo.hairCardCrown, cShade, partX + side * 0.018, apexY - 0.004, -0.022, -0.08, side * 2.18, 0, 1.22 * volW, 1.05 * volD, 1.24 * volW);
        addCard(crownParent, geo.hairCardCrown, cMat, partX + side * 0.016, apexY - 0.002, -0.028, -0.10, side * 2.72, 0, 1.18 * volW, 1.04 * volD, 1.22 * volW);
        addCard(crownParent, geo.hairCardCrown, side === 1 ? cTip : cMat, partX + side * 0.032, apexY + 0.012 + volBoost * 0.018, 0.008, 0.02, side * 0.52, side * 0.06, 0.96 * volW, 0.98 * volD, 1.10 * volW, false);
      }
      return;
    }

    for (const side of [-1, 1] as const) {
      const sweeps: [number, number, number, number, number, THREE.Material][] = [
        [side * 0.62, 0.02, (isHuman ? 1.12 : 1.14) * volW, (0.86 + volBoost * 0.5) * volD, (isHuman ? (isFemale ? 1.10 : 1.14) : 1.18) * volW, mat],
        [side * 1.16, -0.02, (isHuman ? 1.08 : 1.10) * volW, (0.84 + volBoost * 0.4) * volD, (isHuman ? (isFemale ? 1.12 : 1.16) : 1.18) * volW, shade],
        [side * 2.50, -0.06, (isHuman ? 1.18 : 1.20) * volW, (0.88 + volBoost * 0.4) * volD, (isHuman ? (isFemale ? 1.24 : 1.26) : 1.24) * volW, side === 1 ? mat : shade],
      ];
      for (const [yaw, pitch, scW, scY, scZ, m] of sweeps) {
        const arc = new THREE.Mesh(geo.humanCrownSweep, m);
        arc.position.set(partX + side * 0.020, apexY, -0.008);
        arc.rotation.set(pitch, yaw, 0);
        arc.scale.set(scW, scY, scZ);
        arc.castShadow = true;
        crownParent.add(arc);
      }
    }
  };

  type BangMode = 'curtain' | 'straight' | 'swept_r' | 'swept_l' | 'spiky' | 'soft_part' | 'airy' | 'micro' | 'slick';

  const addBangs = (mode: BangMode, lenScale = 0.88, useTips = true) => {
    if (hasCards && hr && geo.hairCardBang && geo.hairCardWisp) {
      const xs =
        mode === 'curtain'
          ? [-0.215, -0.145, -0.075, 0.075, 0.145, 0.215]
          : mode === 'slick'
          ? [-0.19, -0.11, 0.11, 0.19]
          : [-0.20, -0.125, -0.048, 0.048, 0.125, 0.20];
      for (let i = 0; i < xs.length; i++) {
        const bx = xs[i] * (isHuman ? 1.0 : 1.04);
        const sideSign = bx < 0 ? -1 : 1;
        const absX = Math.abs(bx);
        const targetBone = bx < -0.11 ? hr.bangL : bx > 0.11 ? hr.bangR : hr.bangC;
        const by = (mode === 'slick' ? 0.324 : isHuman ? 0.312 : 0.304) - absX * 0.125;
        const surfZ = isHuman
          ? sampleHumanHeadSurfaceZ(absX, by, isFemaleSkull)
          : Math.sqrt(Math.max(0.06, 0.405 * 0.405 - absX * absX * 0.82 - (by - 0.02) * (by - 0.02) * 0.65));
        const stagger = (i % 2 === 0 ? 0.012 : 0.020) + absX * 0.036 + Math.max(0, volDelta) * 0.016;
        const normLen = Math.hypot(bx, Math.max(0.08, surfZ)) || 1;
        const nx = bx / normLen;
        const nz = Math.max(0.08, surfZ) / normLen;
        const rotY = Math.atan2(bx * 0.92, Math.max(0.14, surfZ));
        let rotZ = 0;
        let localLen = lenScale * (isHuman ? 0.82 : 0.86) * (0.90 + (absX > 0.12 ? 0.14 : 0));
        if (mode === 'curtain') {
          rotZ = sideSign * (0.19 + absX * 0.56);
          localLen *= 0.94 + absX * 0.44;
        } else if (mode === 'swept_r') {
          rotZ = 0.24 + bx * 0.34;
          localLen *= 0.88 + (bx + 0.18) * 0.24;
        } else if (mode === 'swept_l') {
          rotZ = -0.24 + bx * 0.34;
          localLen *= 0.88 + (0.18 - bx) * 0.24;
        } else if (mode === 'spiky') {
          rotZ = -bx * 0.56 + (i % 2 === 0 ? 0.09 : -0.09);
          localLen *= 0.74 + (i % 2) * 0.12;
        } else if (mode === 'soft_part') {
          rotZ = sideSign * (0.18 + absX * 0.42);
          localLen *= 0.88 + absX * 0.22;
        } else if (mode === 'airy') {
          rotZ = -bx * 0.40;
          localLen *= 0.76 + (i % 2) * 0.14;
        } else if (mode === 'micro') {
          rotZ = -bx * 0.28;
          localLen *= 0.60;
        } else if (mode === 'slick') {
          rotZ = sideSign * (0.48 + absX * 0.42);
          localLen *= 0.62;
        } else {
          rotZ = -bx * 0.28;
        }
        const cardW = (mode === 'airy' ? 0.86 : 1.06) * volW;
        const lockMat = useTips && i % 3 === 1 ? cTip : i % 2 === 1 ? cShade : cMat;
        addCard(targetBone, geo.hairCardBang, lockMat, bx + nx * stagger * 0.5, by, surfZ + nz * stagger, 0.03, rotY, rotZ, cardW, localLen, 0.95 * volD);
        if (i % 2 === 0 || mode === 'curtain' || mode === 'airy') {
          addCard(targetBone, geo.hairCardWisp, useTips ? cTip : cMat, bx + nx * (stagger + 0.011) * 0.55, by - 0.008, surfZ + nz * (stagger + 0.012), -0.02, rotY + sideSign * 0.06, rotZ * 1.12, 0.92 * cardW, localLen * 0.82, 0.95 * volD, false);
        }
      }
      return;
    }

    if (isHuman) {
      const xs =
        mode === 'curtain'
          ? [-0.215, -0.155, -0.10, -0.055, 0.055, 0.10, 0.155, 0.215]
          : mode === 'slick'
          ? [-0.19, -0.11, 0.11, 0.19]
          : [-0.20, -0.145, -0.09, -0.032, 0.032, 0.09, 0.145, 0.20];
      for (let i = 0; i < xs.length; i++) {
        const bx = xs[i];
        const sideSign = bx < 0 ? -1 : 1;
        const absX = Math.abs(bx);
        const by = (mode === 'slick' ? 0.324 : 0.312) - absX * 0.125;
        const surfZ = sampleHumanHeadSurfaceZ(absX, by, isFemaleSkull);
        const surfZIn = sampleHumanHeadSurfaceZ(Math.max(0, absX - 0.045), by, isFemaleSkull);
        const normLen = Math.hypot(bx, Math.max(0.08, surfZ)) || 1;
        const nx = bx / normLen;
        const nz = Math.max(0.08, surfZ) / normLen;
        const baseZ = Math.max(surfZ, surfZIn - 0.008);
        const stagger = (i % 2 === 0 ? 0.010 : 0.016) + absX * 0.038 + Math.max(0, volDelta) * 0.016;
        const lockMat = useTips && i % 3 === 1 ? tipMat : i % 2 === 1 ? shade : mat;
        const lock = new THREE.Mesh(geo.humanForeheadLock, lockMat);
        lock.position.set(bx + nx * stagger * 0.55, by, baseZ + nz * stagger);
        let rotZ = 0;
        let localLen = lenScale * 0.82 * (0.86 + (absX > 0.13 ? 0.14 : 0));
        if (mode === 'curtain') { rotZ = sideSign * (0.17 + absX * 0.64); localLen *= 0.90 + absX * 0.42; }
        else if (mode === 'swept_r') { rotZ = 0.24 + bx * 0.32; localLen *= 0.86 + (bx + 0.18) * 0.24; }
        else if (mode === 'swept_l') { rotZ = -0.24 + bx * 0.32; localLen *= 0.86 + (0.18 - bx) * 0.24; }
        else if (mode === 'spiky') { rotZ = -bx * 0.56 + (i % 2 === 0 ? 0.09 : -0.09); localLen *= 0.74 + (i % 2) * 0.12; }
        else if (mode === 'soft_part') { rotZ = bx < 0 ? -0.19 - absX * 0.46 : 0.19 + absX * 0.46; localLen *= 0.84 + absX * 0.24; }
        else if (mode === 'airy') { rotZ = -bx * 0.42; localLen *= 0.72 + (i % 2) * 0.14; }
        else if (mode === 'micro') { rotZ = -bx * 0.28; localLen *= 0.58; }
        else if (mode === 'slick') { rotZ = sideSign * (0.48 + absX * 0.42); localLen *= 0.62; }
        else { rotZ = -bx * 0.32; }
        const rotY = Math.atan2(bx * 0.92, Math.max(0.14, surfZ));
        lock.rotation.set(0.0, rotY, rotZ);
        lock.scale.set((mode === 'airy' ? 0.94 : mode === 'micro' ? 1.08 : 1.14) * (isFemale ? 0.99 : 1.04) * volW, localLen, 0.95 * volD);
        lock.castShadow = true;
        crownParent.add(lock);
      }
    } else {
      const spreadX = mode === 'curtain' ? 0.16 : mode === 'slick' ? 0.19 : 0.12;
      const effLen = mode === 'micro' ? lenScale * 0.65 : mode === 'slick' ? lenScale * 0.58 : lenScale * 0.92;
      for (const k of [-1, 1] as const) {
        const bias = mode === 'swept_r' ? 0.08 : mode === 'swept_l' ? -0.08 : 0;
        const bang = new THREE.Mesh(geo.hairLock, mat);
        bang.position.set(k * spreadX * hSX + bias * 0.4, 0.252, 0.352 * hFZ);
        bang.rotation.set(-0.33, k * 0.20, k * (mode === 'curtain' ? 0.54 : mode === 'spiky' ? 0.36 : 0.46) + bias * 1.4);
        bang.scale.set(1.02 * bangS * volW, effLen, 0.90 * bangS * volD);
        bang.castShadow = true;
        crownParent.add(bang);
        const outerBang = new THREE.Mesh(geo.hairLock, shade);
        outerBang.position.set(k * (spreadX + 0.085) * hSX + bias * 0.3, 0.234, 0.318 * hFZ);
        outerBang.rotation.set(-0.26, k * 0.30, k * 0.34 + bias * 0.9);
        outerBang.scale.set(0.84 * bangS * volW, effLen * 0.84, 0.82 * bangS * volD);
        outerBang.castShadow = true;
        crownParent.add(outerBang);
      }
    }
  };

  const addSideLocks = (lenScale = 0.92, hugIn = 0.12, tipAccent = false) => {
    for (const k of [-1, 1] as const) {
      if (hasCards && hr && geo.hairCardSide && geo.hairCardSideL && geo.hairCardWisp) {
        const upper = k < 0 ? hr.sideLUpper : hr.sideRUpper;
        const lower = k < 0 ? hr.sideLLower : hr.sideRLower;
        const yRoot = isHuman ? 0.22 : 0.18;
        const zFront = isHuman ? 0.072 : 0.056;
        const surfX = isHuman
          ? sampleHumanHeadSurfaceX(yRoot, zFront, isFemaleSkull) + 0.016 + Math.max(0, volDelta) * 0.016
          : (0.402 + Math.max(0, volDelta) * 0.014) * hSX;
        upper.position.set(k * surfX, yRoot, zFront);
        lower.position.set(k * 0.010, -0.15 * lenScale, 0.004);
        const sGeo = k < 0 ? geo.hairCardSideL : geo.hairCardSide;
        addCard(upper, sGeo, cShade, -k * 0.008, 0.01, -0.056, 0.04, k * 0.10, -k * (hugIn * 0.04), 1.02 * volW, lenScale * 0.78, 1.12 * volD);
        addCard(upper, sGeo, cMat, k * 0.006, 0.015, 0.006, 0.03, k * 0.18, -k * (hugIn * 0.08), 1.04 * volW, lenScale * 0.80, 1.08 * volD);
        addCard(lower, sGeo, tipAccent ? cTip : cMat, k * 0.004, 0.03, -0.018, 0.02, k * 0.16, -k * (hugIn * 0.10), 0.94 * volW, lenScale * 0.72, 0.98 * volD);
        addCard(lower, geo.hairCardWisp, tipAccent ? cTip : cMat, k * 0.018, 0.04, 0.028, 0.06, k * Math.PI * 0.42, -k * (hugIn * 0.12), 0.92 * volW, lenScale * 0.74, 0.94 * volD, false);
        continue;
      }

      const sideGrp = new THREE.Group();
      if (isHuman) {
        const yRoot = 0.22;
        const zFront = 0.072;
        const surfX = sampleHumanHeadSurfaceX(yRoot, zFront, isFemaleSkull) + 0.012 + Math.max(0, volDelta) * 0.016;
        sideGrp.position.set(k * surfX, yRoot, zFront);
        const cheekGeo = k < 0 ? geo.humanCheekFrameL : geo.humanCheekFrame;
        const mainLock = new THREE.Mesh(cheekGeo, mat);
        mainLock.rotation.set(0.02, k * 0.08, -k * (hugIn * 0.04));
        mainLock.scale.set(1.04 * volW, lenScale, 0.96 * volD);
        mainLock.castShadow = true;
        sideGrp.add(mainLock);
      } else {
        sideGrp.position.set(k * (0.402 + Math.max(0, volDelta) * 0.014) * hSX, 0.145, 0.052 * hFZ);
        const lock = new THREE.Mesh(geo.hairLock, mat);
        lock.position.set(0, -0.13 - (lenScale - 1) * 0.05, 0.01);
        lock.rotation.set(0.08, 0, -k * (0.14 + hugIn * 0.15));
        lock.scale.set(1.02 * bangS * volW, lenScale, 0.96 * bangS * volD);
        lock.castShadow = true;
        sideGrp.add(lock);
      }
      crownParent.add(sideGrp);
      if (k < 0) rig.hairSideL = sideGrp;
      else rig.hairSideR = sideGrp;
    }
  };

  const addShortNape = (len = 0.78) => {
    if (hasCards && geo.hairCardBackNarrow) {
      for (let i = -2; i <= 2; i++) {
        const u = i / 2;
        const angle = u * 0.68;
        const rx = isHuman ? (isFemaleSkull ? 0.365 : 0.378) : 0.388;
        const rz = (isHuman ? (isFemaleSkull ? 0.405 : 0.418) : 0.412) + Math.max(0, volDelta) * 0.014;
        addCard(crownParent, geo.hairCardBackNarrow, i === 0 ? cTip : i % 2 === 0 ? cMat : cShade, Math.sin(angle) * rx * 0.72, 0.04, -Math.cos(angle) * rz, -0.06, angle * 0.45, u * 0.10, 1.12 * volW, len * 0.76, 0.92 * volD);
      }
      return;
    }
    if (isHuman) {
      for (let i = -2; i <= 2; i++) {
        const u = i / 2;
        const angle = u * 0.64;
        const rx = isFemaleSkull ? 0.368 : 0.380;
        const rz = isFemaleSkull ? 0.408 : 0.420;
        const flick = new THREE.Mesh(geo.humanForeheadLock, i === 0 ? tipMat : mat);
        flick.position.set(Math.sin(angle) * rx * 0.72, 0.01, -Math.cos(angle) * rz);
        flick.rotation.set(0.0, Math.PI + angle, u * 0.09);
        flick.scale.set(1.36, len, 0.86);
        flick.castShadow = true;
        crownParent.add(flick);
      }
    } else {
      for (let i = -2; i <= 2; i++) {
        const flick = new THREE.Mesh(geo.hairWisp, i === 0 ? tipMat : shade);
        flick.position.set(i * 0.098 * hSX, -0.02, -0.372 * hBZ);
        flick.rotation.set(-0.22, Math.PI, i * 0.14);
        flick.scale.set(1.12, len * 0.92, 0.96);
        flick.castShadow = true;
        crownParent.add(flick);
      }
    }
  };

  const addNapeCascade = (lenScale = 1.15, spread = 1.05, count = 7, tipCenter = true) => {
    if (hasCards && hr && geo.hairCardBack && geo.hairCardBackNarrow) {
      hr.backUpper.position.set(0, isHuman ? 0.085 : 0.095, -0.378 * hBZ);
      hr.backMid.position.set(0, -0.14 * lenScale, -0.010);
      hr.backTip.position.set(0, -0.15 * lenScale, -0.006);
      const cardCount = Math.max(4, Math.min(6, count));
      for (let i = 0; i < cardCount; i++) {
        const u = cardCount === 1 ? 0 : (i / (cardCount - 1)) * 2 - 1;
        const angle = u * 0.90 * spread;
        const x = Math.sin(angle) * (isHuman ? (isFemaleSkull ? 0.285 : 0.296) : 0.304);
        const z = (1 - Math.cos(angle)) * 0.13 + 0.018 - Math.max(0, volDelta) * 0.012;
        const scW = (1.16 - Math.abs(u) * 0.12) * volW;
        const useTip = tipCenter ? Math.abs(u) < 0.35 || i % 3 === 1 : i % 2 === 1;
        addCard(hr.backUpper, geo.hairCardBack, i % 2 === 0 ? cShade : cMat, x, 0.04, z + 0.018, -0.06, angle * 0.46, u * 0.08, scW, lenScale * 0.68, 0.95 * volD);
        addCard(hr.backMid, geo.hairCardBack, useTip ? cTip : cMat, x * 0.98, 0.05, z - 0.004, -0.08, angle * 0.48, u * 0.09, scW * 0.98, lenScale * 0.72, 0.98 * volD);
        addCard(hr.backTip, geo.hairCardBackNarrow, useTip ? cTip : cMat, x * 0.94, 0.06, z - 0.014, -0.06, angle * 0.50, u * 0.11, scW * 1.18, lenScale * 0.62, 0.95 * volD, false);
      }
      return hr.backUpper;
    }

    const grp = new THREE.Group();
    grp.position.set(0, isHuman ? 0.07 : 0.085, -0.378 * hBZ);
    const strandGeo = isHuman ? geo.humanBackCascade : geo.hairTail;
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const angle = u * 0.96 * spread;
      const x = Math.sin(angle) * (isHuman ? (isFemaleSkull ? 0.296 : 0.308) : 0.312);
      const z = (1 - Math.cos(angle)) * 0.14 - Math.max(0, volDelta) * 0.018;
      const useTip = tipCenter ? Math.abs(u) < 0.35 || i % 3 === 1 : i % 2 === 1;
      const strand = new THREE.Mesh(strandGeo, useTip ? tipMat : mat);
      strand.position.set(x, 0.025 - Math.abs(u) * 0.03, z);
      strand.rotation.set(-0.11 - (1 - Math.abs(u)) * 0.05, angle * 0.44, u * 0.09);
      strand.scale.set((isHuman ? 1.14 : 1.06) * volW, lenScale * (1.02 - Math.abs(u) * 0.12), 0.96 * volD);
      strand.castShadow = true;
      grp.add(strand);
    }
    crownParent.add(grp);
    rig.hairTailBack = grp;
    return grp;
  };

  const addHighPonytail = (y = 0.28, z = -0.355, lenScale = 1.24, widthCount = 5, bandScale = 1.12) => {
    const tieZ = (isHuman ? z : z * 1.04) - 0.022;
    const band = new THREE.Mesh(geo.hairBand, bandMat);
    band.position.set(0, y, tieZ);
    band.rotation.x = 0.50;
    band.scale.setScalar(bandScale * volW);
    crownParent.add(band);

    if (hasCards && hr && geo.hairCardBack && geo.hairCardBackNarrow) {
      hr.backUpper.position.set(0, y, tieZ - 0.016);
      hr.backMid.position.set(0, -0.14 * lenScale, -0.075);
      hr.backTip.position.set(0, -0.15 * lenScale, -0.045);
      const wScale = 0.86 + widthCount * 0.06;
      for (const s of [-1, 0, 1] as const) {
        addCard(hr.backUpper, geo.hairCardBackNarrow, s === 0 ? cMat : cShade, s * 0.038 * wScale, 0.02, -0.018, -0.34, s * 0.24, s * 0.10, (1.06 - Math.abs(s) * 0.12) * wScale * volW, lenScale * 0.68, 1.0 * volD);
        addCard(hr.backMid, geo.hairCardBack, s === 0 ? cTip : cMat, s * 0.048 * wScale, 0.05, -0.016, -0.22, s * 0.22, s * 0.12, (0.86 - Math.abs(s) * 0.10) * wScale * volW, lenScale * 0.72, 1.0 * volD);
        addCard(hr.backTip, geo.hairCardBackNarrow, s === 0 ? cTip : cMat, s * 0.054 * wScale, 0.06, -0.010, -0.10, s * 0.20, s * 0.14, (0.94 - Math.abs(s) * 0.14) * wScale * volW, lenScale * 0.62, 0.94 * volD, false);
      }
      hr.tailAmp = 1.12;
      rig.hairTailAmp = 1.12;
      return hr.backUpper;
    }

    const tailGrp = new THREE.Group();
    tailGrp.position.set(0, y, tieZ - 0.016);
    const strandGeo = isHuman ? geo.humanBackCascade : geo.hairTail;
    const half = Math.floor(widthCount / 2);
    for (let s = -half; s <= half; s++) {
      const strand = new THREE.Mesh(strandGeo, s === 0 ? tipMat : Math.abs(s) === 1 ? mat : shade);
      strand.position.set(s * 0.042 * volW, 0.01, -0.02 - Math.abs(s) * 0.014);
      strand.rotation.set(-0.34 + Math.abs(s) * 0.05, s * 0.22, s * 0.09);
      strand.scale.set((1.04 - Math.abs(s) * 0.08) * volW, lenScale - Math.abs(s) * 0.08, 0.98 * volD);
      strand.castShadow = true;
      tailGrp.add(strand);
    }
    crownParent.add(tailGrp);
    rig.hairTailBack = tailGrp;
    rig.hairTailAmp = 1.12;
    return tailGrp;
  };

  const addTwinTails = (lenScale = 1.08, y = 0.19, z = -0.10, flare = 0.34, style: 'cascade' | 'drill' | 'braid' = 'cascade') => {
    for (const k of [-1, 1] as const) {
      const xTie = isHuman
        ? sampleHumanHeadSurfaceX(y, z, isFemaleSkull) + 0.028
        : 0.382 * hSX;
      const band = new THREE.Mesh(geo.hairBand, bandMat);
      band.position.set(k * xTie, y, z);
      band.rotation.y = (k * Math.PI) / 2;
      band.scale.setScalar(0.96);
      crownParent.add(band);

      const upper = hr ? (k < 0 ? hr.tailLUpper : hr.tailRUpper) : new THREE.Group();
      const lower = hr ? (k < 0 ? hr.tailLLower : hr.tailRLower) : new THREE.Group();
      upper.position.set(k * (xTie + 0.018), y, z);
      if (hr) lower.position.set(k * 0.056, -0.17 * lenScale, -0.018);

      if (style === 'drill') {
        const helix = new THREE.Mesh(geo.hairSpiral, mat);
        helix.position.set(k * 0.072, -0.04, -0.01);
        helix.rotation.z = k * 0.22;
        helix.scale.set(1.12 * volW, lenScale, 1.12 * volW);
        helix.castShadow = true;
        upper.add(helix);
        if (hasCards && geo.hairCardWisp) {
          addCard(lower, geo.hairCardWisp, cTip, k * 0.01, 0.0, 0.0, 0.08, k * 0.4, k * 0.22, 1.05 * volW, 0.68, 1.0, false);
        }
      } else if (style === 'braid') {
        const plaitA = new THREE.Mesh(geo.hairPlaitBraid, mat);
        plaitA.rotation.set(0.08, 0, k * 0.14);
        plaitA.scale.set(1.04 * volW, lenScale, 1.02 * volW);
        plaitA.castShadow = true;
        upper.add(plaitA);
        const plaitB = new THREE.Mesh(geo.hairPlaitBraid, shade);
        plaitB.rotation.set(0.08, Math.PI * 0.65, k * 0.14);
        plaitB.scale.set(0.96 * volW, lenScale * 0.98, 0.96 * volW);
        upper.add(plaitB);
        const tie = new THREE.Mesh(geo.hairBand, bandMat);
        tie.position.set(k * 0.02, hr ? -0.18 * lenScale : -0.37 * lenScale, 0.032);
        tie.rotation.x = Math.PI / 2;
        tie.scale.setScalar(0.55 * volW);
        (hr ? lower : upper).add(tie);
        if (hasCards && geo.hairCardWisp) {
          addCard(lower, geo.hairCardWisp, cTip, k * 0.022, -0.16 * lenScale, 0.036, 0.06, 0, k * 0.12, 0.98 * volW, 0.64, 0.96, false);
        }
      } else if (hasCards && geo.hairCardBackNarrow && geo.hairCardWisp) {
        for (let s = 0; s < 3; s++) {
          addCard(upper, geo.hairCardBackNarrow, s === 1 ? cShade : cMat, k * (0.02 + s * 0.018), 0.01, -s * 0.014, 0.08 + s * 0.08, k * (0.34 + s * 0.32), k * (flare - s * 0.08), (0.96 - s * 0.08) * volW, lenScale * 0.72, 0.96 * volD);
          addCard(lower, s === 2 ? geo.hairCardWisp : geo.hairCardBackNarrow, s === 0 ? cMat : cTip, k * (0.018 + s * 0.016), 0.04, -s * 0.012, 0.06 + s * 0.06, k * (0.28 + s * 0.34), k * (flare * 0.72 - s * 0.08), (0.92 - s * 0.12) * volW, lenScale * 0.68, 0.92 * volD, s === 0);
        }
      } else {
        const strandGeo = isHuman ? geo.humanBackCascade : geo.hairTail;
        for (let s = 0; s < 3; s++) {
          const strand = new THREE.Mesh(strandGeo, s === 2 ? tipMat : s === 1 ? shade : mat);
          strand.position.set(k * (0.04 + s * 0.028), -0.02 - s * 0.02, -s * 0.024);
          strand.rotation.set(0.08 + s * 0.08, k * (0.24 + s * 0.32), k * (flare - s * 0.08));
          strand.scale.set((0.96 - s * 0.14) * volW, lenScale + s * 0.06, 0.92 * volD);
          strand.castShadow = true;
          upper.add(strand);
        }
      }
      if (!hr) {
        crownParent.add(upper);
        if (k < 0) rig.hairTailL = upper;
        else rig.hairTailR = upper;
      }
    }
  };

  const addTwinBuns = (x = 0.285, y = 0.355, z = -0.10, scale = 1.08, withRibbons = false) => {
    const bunVol = scale * (1 + volDelta * 0.55);
    for (const k of [-1, 1] as const) {
      const bunGrp = hr ? (k < 0 ? hr.bunL : hr.bunR) : new THREE.Group();
      const bunY = y + 0.018 + volLift * 0.5;
      bunGrp.position.set(k * (x + 0.020) * hSX, bunY, z - 0.012);
      if (hr) {
        if (k < 0) hr.bunLBaseY = bunY;
        else hr.bunRBaseY = bunY;
      }
      const bun = new THREE.Mesh(geo.hairCurl, mat);
      bun.scale.set(bunVol * 1.04, bunVol, bunVol * 1.02);
      bun.castShadow = true;
      bunGrp.add(bun);
      const swirl = new THREE.Mesh(geo.hairSpiral, shade);
      swirl.position.set(0, 0.052, 0);
      swirl.rotation.x = Math.PI * 0.42;
      swirl.scale.set(0.68, 0.34, 0.68);
      bunGrp.add(swirl);
      if (hasCards && geo.hairCardWisp) {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          addCard(bunGrp, geo.hairCardWisp, i % 2 === 0 ? cMat : cTip, Math.sin(a) * 0.095 * bunVol, 0.045 * bunVol, Math.cos(a) * 0.095 * bunVol, Math.cos(a) * 0.55, a, -Math.sin(a) * 0.55, 0.84 * bunVol, 0.54 * bunVol, 0.82 * bunVol, false);
        }
      }
      const wrap = new THREE.Mesh(geo.hairBand, bandMat);
      wrap.position.set(-k * 0.02, -0.055, 0);
      wrap.rotation.set(Math.PI / 2, k * 0.35, 0);
      wrap.scale.setScalar(1.16);
      bunGrp.add(wrap);
      if (withRibbons) {
        const rib = new THREE.Mesh(geo.wingPetal, ornMat);
        rib.position.set(k * 0.08, 0.04, -0.02);
        rib.rotation.set(0.2, k * 0.5, k * 0.4);
        rib.scale.set(0.85, 0.58, 0.26);
        bunGrp.add(rib);
        if (hasCards && geo.hairCardWisp) {
          addCard(bunGrp, geo.hairCardWisp, cTip, k * 0.08, -0.06, -0.04, 0.14, k * 0.25, k * 0.36, 0.95, 0.82, 0.8, false);
        }
      }
      if (!hr) {
        crownParent.add(bunGrp);
        if (k < 0) rig.hairBunL = bunGrp;
        else rig.hairBunR = bunGrp;
      }
    }
  };

  const addCrownBraid = (y = 0.315, r = 0.335, beadCount = 0) => {
    const rOut = r + 0.024;
    const yOut = y + 0.020;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const seg = new THREE.Mesh(geo.hairPlaitBraid, i % 2 === 0 ? mat : shade);
      seg.position.set(Math.sin(a) * rOut * hSX, yOut, Math.cos(a) * rOut * hFZ - 0.015);
      seg.rotation.set(Math.PI / 2, -a + Math.PI / 2, 0);
      seg.scale.set(0.86, 0.65, 0.86);
      crownParent.add(seg);
      if (beadCount > 0 && i % Math.max(1, Math.floor(8 / beadCount)) === 0) {
        const bead = new THREE.Mesh(orn.pearl, ornMat);
        bead.position.set(Math.sin(a) * (rOut + 0.026) * hSX, yOut + 0.018, Math.cos(a) * (rOut + 0.026) * hFZ - 0.015);
        bead.scale.setScalar(0.84);
        crownParent.add(bead);
      }
    }
  };

  const addCrestSpikes = (style: 'dragon' | 'phoenix' | 'quiff' | 'tech' | 'shark' | 'pomp' | 'fluff') => {
    const crestGrp = hr ? hr.crest : new THREE.Group();
    crestGrp.position.set(0, 0.372, style === 'quiff' || style === 'pomp' ? 0.14 : 0.0);
    if (hr) hr.crestBaseY = 0.372;
    if (hasCards && geo.hairCardSpike && style !== 'fluff') {
      if (style === 'dragon' || style === 'shark') {
        const count = style === 'dragon' ? 5 : 4;
        for (let j = 0; j < count; j++) {
          addCard(crestGrp, geo.hairCardSpike, j % 2 === 0 ? cTip : cMat, 0, 0.05 - j * 0.012, 0.12 - j * 0.10, -0.26 - j * 0.22, 0, 0, 1.12, 1.18 - j * 0.08, 1.08);
        }
      } else if (style === 'phoenix') {
        for (let i = -2; i <= 2; i++) {
          addCard(crestGrp, geo.hairCardSpike, i === 0 ? cTip : i % 2 === 0 ? cMat : cShade, i * 0.068, 0.05 - Math.abs(i) * 0.015, 0.06 - Math.abs(i) * 0.04, 0.30 - Math.abs(i) * 0.08, -i * 0.14, -i * 0.22, 1.16, 1.24 - Math.abs(i) * 0.10, 1.0);
        }
      } else if (style === 'quiff' || style === 'pomp') {
        const span = style === 'pomp' ? 3 : 2;
        for (let i = -span; i <= span; i++) {
          addCard(crestGrp, geo.hairCardSpike, i === 0 ? cTip : i % 2 === 0 ? cMat : cShade, i * 0.046, 0.03 - Math.abs(i) * 0.01, 0.04, -0.40, -i * 0.08, i * 0.05, 1.12, 1.10 - Math.abs(i) * 0.05, 1.05);
        }
      } else {
        for (let i = -1; i <= 1; i++) {
          addCard(crestGrp, geo.hairCardSpike, i === 0 ? cTip : cMat, i * 0.085, 0.045, 0.08 - Math.abs(i) * 0.06, 0.45, 0, -i * 0.26, 0.96, 1.12 - Math.abs(i) * 0.14, 1.08);
        }
        const node = new THREE.Mesh(orn.gem, ornMat);
        node.position.set(0, 0.06, 0.20);
        node.scale.setScalar(0.8);
        crestGrp.add(node);
      }
      if (!hr) {
        crownParent.add(crestGrp);
        rig.hairCrest = crestGrp;
      }
      return;
    }

    if (style === 'fluff') {
      const count = 8;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const r = 0.12 + (i % 2) * 0.07;
        const puff = new THREE.Mesh(geo.hairCurl, i % 3 === 0 ? tipMat : i % 2 === 0 ? mat : shade);
        puff.position.set(Math.sin(a) * r, 0.055 + (i % 2) * 0.025, Math.cos(a) * r * 0.96);
        puff.scale.setScalar(0.98 + (i % 2) * 0.12);
        puff.castShadow = true;
        crestGrp.add(puff);
      }
    } else {
      for (let i = -2; i <= 2; i++) {
        const wave = new THREE.Mesh(geo.hairSpike, i === 0 ? tipMat : i % 2 === 0 ? mat : shade);
        wave.position.set(i * 0.065, 0.08 - Math.abs(i) * 0.015, 0.06 - Math.abs(i) * 0.04);
        wave.rotation.set(0.32 - Math.abs(i) * 0.08, -i * 0.12, -i * 0.20);
        wave.scale.set(1.06, 1.14 - Math.abs(i) * 0.08, 0.92);
        wave.castShadow = true;
        crestGrp.add(wave);
      }
    }
    if (!hr) {
      crownParent.add(crestGrp);
      rig.hairCrest = crestGrp;
    }
  };

  const addBow = (x: number, y: number, z: number, scale = 0.85, matUse: THREE.Material = ornMat) => {
    const grp = new THREE.Group();
    grp.position.set(x, y, z < -0.25 ? z - 0.028 : z);
    const center = new THREE.Mesh(geo.pom, matUse);
    center.scale.setScalar(0.55 * scale);
    grp.add(center);
    for (const k of [-1, 1] as const) {
      const loop = new THREE.Mesh(geo.wingPetal, matUse);
      loop.position.set(k * 0.085 * scale, 0.01, -0.015);
      loop.rotation.z = k * 0.24;
      loop.scale.set(0.72 * scale, 0.46 * scale, 0.30 * scale);
      grp.add(loop);
    }
    crownParent.add(grp);
    return grp;
  };

  const addSideOrnament = (type: 'pearl' | 'gem' | 'crescent' | 'ring' | 'star', xOffset = 0.24, y = 0.24, z = 0.18, mirror = true) => {
    const sides = mirror ? [-1, 1] : [1];
    for (const k of sides) {
      const mesh = new THREE.Mesh(
        type === 'pearl' ? orn.pearl : type === 'gem' ? orn.gem : type === 'crescent' ? orn.crescent : type === 'ring' ? orn.ring : orn.starSpike,
        ornMat
      );
      mesh.position.set(k * xOffset * 1.06 * hSX, y + 0.008, z * 1.04 * hFZ);
      if (type === 'crescent') mesh.rotation.set(0.2, k * 0.5, k * 0.85);
      if (type === 'ring') mesh.rotation.set(0, k * Math.PI * 0.38, 0);
      if (type === 'star') mesh.rotation.set(0.4, k * 0.5, -k * 0.6);
      mesh.scale.setScalar(type === 'ring' ? 0.66 : type === 'pearl' ? 1.02 : 0.94);
      crownParent.add(mesh);
    }
  };

  const addAhoge = (x = 0.02, rotY = 0.35, sc = 0.95) => {
    if (hasCards && hr && geo.hairCardSpike) {
      addCard(hr.crest, geo.hairCardSpike, cTip, x, 0.432 + (isHuman ? 0.012 : 0), 0.01 * hFZ, 0.24, rotY, -0.22, 0.66 * sc, 0.72 * sc, 0.75 * sc, false);
      return;
    }
    const wisp = new THREE.Mesh(geo.hairAhoge, tipMat);
    wisp.position.set(x, 0.452 + (isHuman ? 0.014 : 0), 0.01 * hFZ);
    wisp.rotation.set(0.08, rotY, -0.08);
    wisp.scale.setScalar(sc * (isHuman ? 0.92 : 1.0));
    crownParent.add(wisp);
  };

  // ==================== 24 FLYING (WING) TRANSFORMATION HAIRSTYLES ====================
  if (desc.kind === 'wing') {
    const v = desc.variant;

    if (v === 'fairy') {
      if (isFemale) {
        // Gossamer Twin Ribbon Ponytails
        addCap(1.04, 0.99);
        addBangs('curtain', 0.92, true);
        addSideLocks(0.92, 0.14, true);
        addAhoge(0.02, 0.38, 0.88);
        addTwinTails(1.16, 0.23, -0.11, 0.38, 'cascade');
        addSideOrnament('gem', 0.27, 0.27, 0.06, true);
      } else {
        // Fey Wind-Swept Prince
        addCap(1.08, 0.98);
        addBangs('swept_r', 0.90, true);
        addSideLocks(0.76, 0.10, true);
        addShortNape(0.86);
        addAhoge(-0.02, -0.35, 1.0);
        // Playful woven side-braid accent
        const br = new THREE.Mesh(geo.hairPlaitBraid, tipMat);
        br.position.set(0.340 * hSX, 0.12, -0.08);
        br.rotation.set(0.18, 0.2, 0.18);
        br.scale.set(0.70, 0.74, 0.70);
        crownParent.add(br);
        addSideOrnament('pearl', 0.33, 0.12, -0.02, false);
      }
    } else if (v === 'angel') {
      if (isFemale) {
        // Seraphim Halo Waves (clear room for floating halo at y=0.56!)
        addCap(1.03, 1.06);
        addBangs('soft_part', 0.90, true);
        addSideLocks(1.14, 0.08, true);
        addNapeCascade(1.26, 1.18, 7, true);
        addCrownBraid(0.315, 0.34, 4);
      } else {
        // Archangel Swept Crest
        addCap(1.06, 0.98);
        addBangs('curtain', 0.92, true);
        addSideLocks(0.82, 0.10, false);
        addShortNape(0.84);
        addCrestSpikes('quiff');
        addSideOrnament('pearl', 0.24, 0.29, 0.17, true);
      }
    } else if (v === 'dragon') {
      if (isFemale) {
        // Wyvern Warrior High Ponytail (framed cleanly between horns at x=±0.21, y=0.26!)
        addCap(1.02, 0.98);
        addBangs('spiky', 0.90, true);
        addSideLocks(0.94, 0.06, true);
        addHighPonytail(0.30, -0.35, 1.32, 5, 1.16);
        addSideOrnament('star', 0.14, 0.32, -0.32, false);
      } else {
        // Drake Sovereign Spikes (centerline dorsal crest clears lateral wyvern horns!)
        addCap(1.04, 0.97);
        addBangs('spiky', 0.88, true);
        addSideLocks(0.64, 0.04, false);
        addShortNape(0.82);
        addCrestSpikes('dragon');
      }
    } else if (v === 'butterfly') {
      if (isFemale) {
        // Swallowtail Butterfly Chignons
        addCap(1.02, 0.99);
        addBangs('curtain', 0.88, true);
        addSideLocks(0.88, 0.14, true);
        addTwinBuns(0.285, 0.31, -0.14, 1.06, true);
        rig.hairBackAmp = 0.65;
      } else {
        // Monarch Curtain Layers
        addCap(1.04, 1.0);
        addBangs('curtain', 1.02, true);
        addSideLocks(0.88, 0.14, true);
        addNapeCascade(0.68, 0.92, 5, true);
        addSideOrnament('gem', 0.23, 0.28, 0.18, true);
      }
    } else if (v === 'crystal') {
      if (isFemale) {
        // Prism Empress Hime Cut (fits beneath floating crystal ring at y=0.49!)
        addCap(1.02, 1.06);
        addBangs('straight', 0.88, true);
        addSideLocks(1.02, 0.03, true);
        addNapeCascade(1.30, 1.14, 7, true);
        addSideOrnament('gem', 0.28, 0.26, 0.14, true);
      } else {
        // Faceted Quartz Undercut
        addCap(1.04, 0.96);
        addBangs('swept_l', 0.92, true);
        addSideLocks(0.72, 0.05, true);
        addShortNape(0.74);
        addCrestSpikes('tech');
        addSideOrnament('gem', 0.28, 0.25, 0.15, false);
      }
    } else if (v === 'phoenix') {
      if (isFemale) {
        // Solar Flame Cascade High Ponytail
        addCap(1.05, 1.0);
        addBangs('swept_r', 0.94, true);
        addSideLocks(1.04, 0.09, true);
        addHighPonytail(0.32, -0.34, 1.38, 7, 1.22);
        addSideOrnament('star', 0.24, 0.29, 0.19, true);
      } else {
        // Sunfire Phoenix Quiff
        addCap(1.06, 0.98);
        addBangs('spiky', 0.88, true);
        addSideLocks(0.70, 0.05, true);
        addShortNape(0.88);
        addCrestSpikes('phoenix');
      }
    } else if (v === 'moth') {
      if (isFemale) {
        // Luna Moth Velvet Braids
        addCap(1.03, 0.99);
        addBangs('airy', 0.88, true);
        addSideLocks(0.78, 0.12, true);
        addTwinTails(1.16, 0.14, 0.02, 0.16, 'braid');
        addSideOrnament('crescent', 0.26, 0.26, 0.12, true);
      } else {
        // Nocturne Moth Fluff
        addCap(1.08, 1.0);
        addBangs('soft_part', 0.92, true);
        addSideLocks(0.82, 0.16, false);
        addShortNape(0.86);
        addCrestSpikes('fluff');
        addSideOrnament('crescent', 0.23, 0.30, 0.16, false);
      }
    } else if (v === 'petal') {
      if (isFemale) {
        // Blossom Princess Crown Braid & Petal Waves
        addCap(1.04, 1.06);
        addBangs('curtain', 0.92, true);
        addSideLocks(1.10, 0.10, true);
        addCrownBraid(0.315, 0.34, 6);
        addNapeCascade(1.22, 1.12, 7, true);
      } else {
        // Sakura Breeze Shag
        addCap(1.05, 1.0);
        addBangs('airy', 0.94, true);
        addSideLocks(0.86, 0.12, true);
        addNapeCascade(0.72, 0.88, 5, true);
        addAhoge(0.03, 0.32, 0.92);
        addSideOrnament('pearl', 0.25, 0.28, 0.16, false);
      }
    } else if (v === 'starlight') {
      if (isFemale) {
        // Astral Galaxy Twin Drills
        addCap(1.03, 0.99);
        addBangs('curtain', 0.88, true);
        addSideLocks(0.76, 0.12, true);
        addTwinTails(1.18, 0.18, -0.06, 0.22, 'drill');
        addSideOrnament('star', 0.25, 0.29, 0.16, true);
      } else {
        // Constellation Sovereign Part
        addCap(1.07, 1.0);
        addBangs('swept_r', 0.98, true);
        addSideLocks(0.82, 0.10, true);
        addShortNape(0.82);
        addCrestSpikes('pomp');
        addSideOrnament('star', 0.26, 0.28, 0.14, false);
      }
    } else if (v === 'tech') {
      if (isFemale) {
        // Cyber Prism High Space-Buns with glowing rings & cable wisps
        addCap(1.02, 0.98);
        addBangs('micro', 0.90, true);
        addSideLocks(0.88, 0.06, true);
        addTwinBuns(0.28, 0.35, -0.11, 1.04, false);
        addSideOrnament('ring', 0.36, 0.32, -0.10, true);
        addTwinTails(0.86, 0.16, -0.22, 0.18, 'cascade');
      } else {
        // Aero-Neon Spiked Fade
        addCap(1.03, 0.95);
        addBangs('spiky', 0.86, true);
        addSideLocks(0.58, 0.04, true);
        addShortNape(0.68);
        addCrestSpikes('tech');
        addSideOrnament('ring', 0.34, 0.20, 0.06, true);
      }
    } else if (v === 'bat') {
      if (isFemale) {
        // Nocturne Gothic Glam Waves + velvet bow
        addCap(1.04, 1.06);
        addBangs('swept_r', 0.98, true);
        addSideLocks(1.18, 0.08, true);
        addNapeCascade(1.26, 1.16, 7, true);
        addBow(0, 0.27, -0.35, 0.92, bandMat);
      } else {
        // Midnight Count Slick-Back
        addCap(1.04, 1.0);
        addBangs('slick', 0.90, true);
        addSideLocks(0.76, 0.05, false);
        addNapeCascade(0.76, 0.86, 5, false);
        addCrestSpikes('pomp');
      }
    } else {
      // cloud (default flying transformation)
      if (isFemale) {
        // Cirrus Angelic Half-Up with sky ribbon bow
        addCap(1.04, 1.04);
        addBangs('soft_part', 0.92, true);
        addSideLocks(1.08, 0.12, true);
        addNapeCascade(1.18, 1.12, 7, true);
        addBow(0, 0.20, -0.365, 0.96, ornMat);
        addSideOrnament('pearl', 0.23, 0.28, 0.18, true);
      } else {
        // Zephyr Cloud Tousle
        addCap(1.07, 0.98);
        addBangs('airy', 0.90, true);
        addSideLocks(0.74, 0.14, true);
        addShortNape(0.84);
        addCrestSpikes('fluff');
      }
    }
  } else if (desc.kind === 'merfolk') {
    // ==================== 12 SWIMMING (MERFOLK) TRANSFORMATION HAIRSTYLES ====================
    const v = desc.variant;

    if (v === 'pearl') {
      if (isFemale) {
        // Royal Pearl Siren Waves
        addCap(1.03, 1.06);
        addBangs('curtain', 0.96, true);
        addSideLocks(1.22, 0.09, true);
        addNapeCascade(1.34, 1.18, 7, true);
        addCrownBraid(0.32, 0.338, 6);
      } else {
        // Triton Pearl Swept-Back
        addCap(1.06, 1.0);
        addBangs('swept_l', 0.94, true);
        addSideLocks(0.86, 0.08, true);
        addNapeCascade(0.72, 0.90, 5, true);
        addCrestSpikes('quiff');
        addSideOrnament('pearl', 0.25, 0.28, 0.18, true);
      }
    } else if (v === 'coral') {
      if (isFemale) {
        // Reef Queen Coral Braids + Crown
        addCap(1.03, 1.0);
        addBangs('soft_part', 0.90, true);
        addSideLocks(0.80, 0.12, true);
        addCrownBraid(0.315, 0.335, 4);
        addTwinTails(1.20, 0.16, -0.02, 0.20, 'braid');
        addSideOrnament('pearl', 0.27, 0.24, 0.15, true);
      } else {
        // Reef Rider Tousled Shag
        addCap(1.06, 1.0);
        addBangs('spiky', 0.88, true);
        addSideLocks(0.84, 0.12, true);
        addNapeCascade(0.78, 0.96, 5, true);
        addAhoge(0.03, 0.42, 1.05);
        addSideOrnament('gem', 0.27, 0.26, 0.14, false);
      }
    } else if (v === 'abyssal') {
      if (isFemale) {
        // Abyssal Biolume Ultra-Long Veil
        addCap(1.02, 1.08);
        addBangs('straight', 0.92, true);
        addSideLocks(1.26, 0.06, true);
        addNapeCascade(1.42, 1.22, 9, true);
        addSideOrnament('pearl', 0.29, 0.22, 0.14, true);
        addSideOrnament('gem', 0.20, 0.31, 0.18, false);
      } else {
        // Deep Trench Spiked Tide
        addCap(1.04, 0.96);
        addBangs('swept_r', 0.94, true);
        addSideLocks(0.70, 0.04, true);
        addShortNape(0.74);
        addCrestSpikes('dragon');
        addSideOrnament('gem', 0.28, 0.25, 0.12, true);
      }
    } else if (v === 'kelp') {
      if (isFemale) {
        // Emerald Sea-Leaf High Ponytail
        addCap(1.03, 0.99);
        addBangs('curtain', 0.90, true);
        addSideLocks(1.06, 0.11, true);
        addHighPonytail(0.28, -0.35, 1.34, 5, 1.18);
        addBow(0, 0.29, -0.35, 0.88, ornMat);
      } else {
        // Tide Druid Flowing Curtains + side braid
        addCap(1.04, 1.02);
        addBangs('curtain', 1.04, true);
        addSideLocks(1.0, 0.10, true);
        addNapeCascade(0.88, 0.96, 5, true);
        const br = new THREE.Mesh(geo.hairPlaitBraid, tipMat);
        br.position.set(-0.334 * hSX, 0.10, 0.04);
        br.rotation.set(0.14, -0.2, -0.14);
        br.scale.set(0.74, 0.84, 0.74);
        crownParent.add(br);
      }
    } else if (v === 'shark') {
      if (isFemale) {
        // Tempest Fin-Tipped Asymmetric Bob
        addCap(1.03, 1.04);
        addBangs('swept_l', 0.94, true);
        addSideLocks(0.96, 0.20, true);
        addNapeCascade(0.68, 1.08, 7, true);
        addSideOrnament('star', 0.29, 0.22, 0.10, false);
        rig.hairBackAmp = 0.55;
      } else {
        // Mako Guardian Dorsal-Fin Crest
        addCap(1.02, 0.95);
        addBangs('slick', 0.86, true);
        addSideLocks(0.56, 0.04, false);
        addShortNape(0.68);
        addCrestSpikes('shark');
      }
    } else {
      // golden (Sunlit Royal)
      if (isFemale) {
        // Sunlit Siren Royal Braided Updo & Gilded Ribbon Curls
        addCap(1.04, 0.98);
        addBangs('soft_part', 0.92, true);
        addSideLocks(1.04, 0.10, true);
        addCrownBraid(0.32, 0.34, 8);
        const chignon = new THREE.Group();
        chignon.position.set(0, 0.275, -0.372);
        const bun = new THREE.Mesh(geo.hairCurl, mat);
        bun.scale.set(1.24, 1.06, 1.12);
        chignon.add(bun);
        const swirl = new THREE.Mesh(geo.hairSpiral, tipMat);
        swirl.position.set(0, 0.05, 0);
        swirl.rotation.x = Math.PI * 0.45;
        swirl.scale.set(0.78, 0.36, 0.78);
        chignon.add(swirl);
        const band = new THREE.Mesh(geo.hairBand, ornMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = -0.05;
        band.scale.setScalar(1.24);
        chignon.add(band);
        // Trailing royal curls beneath updo
        for (const k of [-1, 1] as const) {
          const curl = new THREE.Mesh(isHuman ? geo.humanBackCascade : geo.hairTail, tipMat);
          curl.position.set(k * 0.10, -0.08, -0.02);
          curl.rotation.set(-0.18, k * 0.25, k * 0.16);
          curl.scale.set(0.78, 1.04, 0.78);
          chignon.add(curl);
        }
        crownParent.add(chignon);
        rig.hairTailBack = chignon;
        rig.hairBackAmp = 0.65;
      } else {
        // Atlantean Sovereign Mane
        addCap(1.08, 1.05);
        addBangs('curtain', 0.96, true);
        addSideLocks(1.02, 0.08, true);
        addNapeCascade(1.10, 1.12, 7, true);
        addCrestSpikes('pomp');
        addCrownBraid(0.31, 0.345, 4);
      }
    }
  }
}
