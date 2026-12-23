import * as THREE from 'three';
import type { MerfolkForm } from './constants';
import { sampleHumanHeadSurfaceX, sampleHumanHeadSurfaceZ } from './mochiGeometries3D';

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
  pom: THREE.BufferGeometry;
  orb: THREE.BufferGeometry;
  wingPetal: THREE.BufferGeometry;
}

export interface TransformHairTarget {
  hairGroup: THREE.Group;
  hairMat: THREE.MeshPhysicalMaterial;
  hairShadeMat: THREE.MeshPhysicalMaterial;
  hairTipMat: THREE.MeshPhysicalMaterial;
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
  isHuman: boolean
): void {
  clearHairGroup(rig.hairGroup);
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

  const mat = rig.hairMat;
  const shade = rig.hairShadeMat;
  const tipMat = rig.hairTipMat;
  const ornMat = rig.hairAccMat;
  const bandMat = rig.accentMat;
  const orn = getOrnaments();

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
    rig.hairGroup.add(cap);

    const backGeo = isHuman
      ? isFemaleSkull
        ? geo.humanHairBackCapFemale
        : geo.humanHairBackCapMale
      : geo.hairBackCap;
    const back = new THREE.Mesh(backGeo, isHuman ? mat : shade);
    back.rotation.x = isHuman ? 0 : -0.04;
    back.scale.set(1.0, isHuman ? Math.max(0.96, Math.min(1.08, backLen)) : Math.max(0.94, Math.min(1.12, backLen)), 1.0);
    back.castShadow = true;
    rig.hairGroup.add(back);

    if (isHuman && volume > 1.04) {
      for (const side of [-1, 1] as const) {
        const arc = new THREE.Mesh(geo.humanCrownSweep, side === 1 ? mat : shade);
        arc.position.set(side * 0.012, 0.392, 0.015);
        arc.rotation.set(0.02, side * 0.30, side * 0.07);
        arc.scale.set(1.22, 0.88 + (volume - 1.0) * 0.34, 0.86);
        arc.castShadow = true;
        rig.hairGroup.add(arc);
      }
    }
  };

  type BangMode = 'curtain' | 'straight' | 'swept_r' | 'swept_l' | 'spiky' | 'soft_part' | 'airy' | 'micro' | 'slick';

  const addBangs = (mode: BangMode, lenScale = 0.88, useTips = true) => {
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
        const by = (mode === 'slick' ? 0.318 : 0.304) - absX * 0.13;
        const surfZ = sampleHumanHeadSurfaceZ(absX, by, isFemaleSkull);
        const surfZIn = sampleHumanHeadSurfaceZ(Math.max(0, absX - 0.045), by, isFemaleSkull);
        const normLen = Math.hypot(bx, Math.max(0.08, surfZ)) || 1;
        const nx = bx / normLen;
        const nz = Math.max(0.08, surfZ) / normLen;
        const baseZ = Math.max(surfZ, surfZIn - 0.008);
        const stagger = (i % 2 === 0 ? 0.011 : 0.016) + absX * 0.045;
        const lockMat = useTips && i % 3 === 1 ? tipMat : i % 2 === 1 ? shade : mat;
        const lock = new THREE.Mesh(geo.humanForeheadLock, lockMat);
        lock.position.set(bx + nx * stagger * 0.6, by, baseZ + nz * stagger);

        let rotZ = 0;
        let localLen = lenScale * 0.78 * (0.86 + (absX > 0.13 ? 0.14 : 0));
        if (mode === 'curtain') {
          rotZ = sideSign * (0.17 + absX * 0.64);
          localLen *= 0.90 + absX * 0.42;
        } else if (mode === 'swept_r') {
          rotZ = 0.24 + bx * 0.32;
          localLen *= 0.86 + (bx + 0.18) * 0.24;
        } else if (mode === 'swept_l') {
          rotZ = -0.24 + bx * 0.32;
          localLen *= 0.86 + (0.18 - bx) * 0.24;
        } else if (mode === 'spiky') {
          rotZ = -bx * 0.56 + (i % 2 === 0 ? 0.09 : -0.09);
          localLen *= 0.74 + (i % 2) * 0.12;
        } else if (mode === 'soft_part') {
          rotZ = bx < 0 ? -0.19 - absX * 0.46 : 0.19 + absX * 0.46;
          localLen *= 0.84 + absX * 0.24;
        } else if (mode === 'airy') {
          rotZ = -bx * 0.42;
          localLen *= 0.72 + (i % 2) * 0.14;
        } else if (mode === 'micro') {
          rotZ = -bx * 0.28;
          localLen *= 0.58;
        } else if (mode === 'slick') {
          rotZ = sideSign * (0.48 + absX * 0.42);
          localLen *= 0.62;
        } else {
          rotZ = -bx * 0.32;
        }
        const rotY = Math.atan2(bx * 0.92, Math.max(0.14, surfZ));
        lock.rotation.set(0.0, rotY, rotZ);
        lock.scale.set(
          (mode === 'airy' ? 0.92 : mode === 'micro' ? 1.06 : 1.12) * (isFemaleSkull ? 0.99 : 1.02),
          localLen,
          1.0
        );
        lock.castShadow = true;
        rig.hairGroup.add(lock);
      }
    } else {
      // Non-human Mochi skull-hugged parted bangs
      const spreadX = mode === 'curtain' ? 0.16 : mode === 'slick' ? 0.19 : 0.12;
      const effLen = mode === 'micro' ? lenScale * 0.65 : mode === 'slick' ? lenScale * 0.58 : lenScale * 0.9;
      for (const k of [-1, 1] as const) {
        const bias = mode === 'swept_r' ? 0.08 : mode === 'swept_l' ? -0.08 : 0;
        const bang = new THREE.Mesh(geo.hairLock, mat);
        bang.position.set(k * spreadX * hSX + bias * 0.4, 0.244, 0.335 * hFZ);
        bang.rotation.set(-0.34, k * 0.2, k * (mode === 'curtain' ? 0.56 : mode === 'spiky' ? 0.38 : 0.48) + bias * 1.4);
        bang.scale.set(0.95 * bangS, effLen, 0.72 * bangS);
        rig.hairGroup.add(bang);

        const wispTip = new THREE.Mesh(geo.hairWisp, useTips ? tipMat : shade);
        wispTip.position.set(k * (spreadX * 0.54) * hSX + bias * 0.5, 0.25, 0.352 * hFZ);
        wispTip.rotation.set(-0.36, k * 0.12, k * 0.32 + bias);
        wispTip.scale.set(0.90 * bangS, effLen * 0.86, 0.85 * bangS);
        rig.hairGroup.add(wispTip);
      }
    }
  };

  const addSideLocks = (lenScale = 0.92, hugIn = 0.12, tipAccent = false) => {
    for (const k of [-1, 1] as const) {
      const sideGrp = new THREE.Group();
      if (isHuman) {
        const yRoot = 0.21;
        const zFront = 0.072;
        const surfX = sampleHumanHeadSurfaceX(yRoot, zFront, isFemaleSkull);
        sideGrp.position.set(k * surfX, yRoot, zFront);
        const cheekGeo = k < 0 ? geo.humanCheekFrameL : geo.humanCheekFrame;
        const mainLock = new THREE.Mesh(cheekGeo, mat);
        mainLock.rotation.set(0.02, k * 0.08, -k * (hugIn * 0.04));
        mainLock.scale.set(0.96, lenScale, 0.90);
        mainLock.castShadow = true;
        sideGrp.add(mainLock);

        const backLock = new THREE.Mesh(cheekGeo, tipAccent ? tipMat : mat);
        backLock.position.set(k * 0.006, -0.01, -0.068);
        backLock.rotation.set(0.02, k * 0.05, -k * (hugIn * 0.02));
        backLock.scale.set(0.96, lenScale * 0.96, 1.0);
        sideGrp.add(backLock);
      } else {
        sideGrp.position.set(k * 0.388 * hSX, 0.14, 0.05 * hFZ);
        const lock = new THREE.Mesh(geo.hairLock, mat);
        lock.position.set(0, -0.13 - (lenScale - 1) * 0.05, 0.01);
        lock.rotation.set(0.08, 0, -k * (0.16 + hugIn * 0.15));
        lock.scale.set(0.92 * bangS, lenScale, 0.88 * bangS);
        lock.castShadow = true;
        sideGrp.add(lock);

        const innerWisp = new THREE.Mesh(geo.hairWisp, tipAccent ? tipMat : shade);
        innerWisp.position.set(-k * 0.03 * hSX, -0.12 - (lenScale - 1) * 0.045, 0.044);
        innerWisp.rotation.set(0.14, k * 0.18, -k * 0.1);
        innerWisp.scale.set(0.92 * bangS, lenScale * 0.90, 0.90 * bangS);
        sideGrp.add(innerWisp);
      }
      rig.hairGroup.add(sideGrp);
      if (k < 0) rig.hairSideL = sideGrp;
      else rig.hairSideR = sideGrp;
    }
  };

  const addShortNape = (len = 0.78) => {
    if (isHuman) {
      for (let i = -2; i <= 2; i++) {
        const u = i / 2;
        const angle = u * 0.64;
        const rx = isFemaleSkull ? 0.35 : 0.36;
        const rz = isFemaleSkull ? 0.39 : 0.40;
        const flick = new THREE.Mesh(geo.humanForeheadLock, i === 0 ? tipMat : mat);
        flick.position.set(Math.sin(angle) * rx * 0.72, 0.01, -Math.cos(angle) * rz);
        flick.rotation.set(0.0, Math.PI + angle, u * 0.09);
        flick.scale.set(1.34, len, 0.78);
        flick.castShadow = true;
        rig.hairGroup.add(flick);
      }
    } else {
      for (let i = -2; i <= 2; i++) {
        const flick = new THREE.Mesh(geo.hairWisp, i === 0 ? tipMat : shade);
        flick.position.set(i * 0.095 * hSX, -0.02, -0.345 * hBZ);
        flick.rotation.set(-0.22, Math.PI, i * 0.14);
        flick.scale.set(1.05, len * 0.88, 0.9);
        rig.hairGroup.add(flick);
      }
    }
  };

  const addNapeCascade = (lenScale = 1.15, spread = 1.05, count = 7, tipCenter = true) => {
    const grp = new THREE.Group();
    grp.position.set(0, isHuman ? 0.06 : 0.08, -0.355 * hBZ);
    const strandGeo = isHuman ? geo.humanBackCascade : geo.hairTail;
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const angle = u * 0.96 * spread;
      const x = Math.sin(angle) * (isHuman ? (isFemaleSkull ? 0.285 : 0.295) : 0.30);
      const z = (1 - Math.cos(angle)) * 0.135;
      const useTip = tipCenter ? Math.abs(u) < 0.35 || i % 3 === 1 : i % 2 === 1;
      const strand = new THREE.Mesh(strandGeo, useTip ? tipMat : i % 2 === 0 ? mat : shade);
      strand.position.set(x, 0.02 - Math.abs(u) * 0.03, z);
      strand.rotation.set(-0.10 - (1 - Math.abs(u)) * 0.05, angle * 0.44, u * 0.09);
      strand.scale.set(isHuman ? 1.16 : 1.05, lenScale * (1.0 - Math.abs(u) * 0.10), 0.90);
      strand.castShadow = true;
      grp.add(strand);
    }
    rig.hairGroup.add(grp);
    rig.hairTailBack = grp;
    return grp;
  };

  const addHighPonytail = (y = 0.28, z = -0.355, lenScale = 1.24, widthCount = 5, bandScale = 1.12) => {
    const tieZ = isHuman ? z : z * 1.04;
    const band = new THREE.Mesh(geo.hairBand, bandMat);
    band.position.set(0, y, tieZ);
    band.rotation.x = 0.50;
    band.scale.setScalar(bandScale);
    rig.hairGroup.add(band);

    const tailGrp = new THREE.Group();
    tailGrp.position.set(0, y, tieZ - 0.015);
    const strandGeo = isHuman ? geo.humanBackCascade : geo.hairTail;
    const half = Math.floor(widthCount / 2);
    for (let s = -half; s <= half; s++) {
      const strand = new THREE.Mesh(strandGeo, s === 0 ? tipMat : Math.abs(s) === 1 ? mat : shade);
      strand.position.set(s * 0.042, 0.01, -0.02 - Math.abs(s) * 0.014);
      strand.rotation.set(-0.34 + Math.abs(s) * 0.05, s * 0.22, s * 0.09);
      strand.scale.set(1.04 - Math.abs(s) * 0.08, lenScale - Math.abs(s) * 0.08, 0.98);
      strand.castShadow = true;
      tailGrp.add(strand);
    }
    rig.hairGroup.add(tailGrp);
    rig.hairTailBack = tailGrp;
    rig.hairTailAmp = 1.12;
    return tailGrp;
  };

  const addTwinTails = (lenScale = 1.08, y = 0.19, z = -0.10, flare = 0.34, style: 'cascade' | 'drill' | 'braid' = 'cascade') => {
    for (const k of [-1, 1] as const) {
      const xTie = isHuman
        ? sampleHumanHeadSurfaceX(y, z, isFemaleSkull) + 0.018
        : 0.365 * hSX;
      const band = new THREE.Mesh(geo.hairBand, bandMat);
      band.position.set(k * xTie, y, z);
      band.rotation.y = (k * Math.PI) / 2;
      band.scale.setScalar(0.96);
      rig.hairGroup.add(band);

      const grp = new THREE.Group();
      grp.position.set(k * (xTie + 0.018), y, z);
      if (style === 'drill') {
        const helix = new THREE.Mesh(geo.hairSpiral, mat);
        helix.position.set(k * 0.072, -0.04, -0.01);
        helix.rotation.z = k * 0.22;
        helix.scale.set(1.12, lenScale, 1.12);
        helix.castShadow = true;
        grp.add(helix);
        const core = new THREE.Mesh(geo.hairTail, tipMat);
        core.position.set(k * 0.072, -0.18, -0.01);
        core.rotation.z = k * 0.16;
        core.scale.set(0.68, lenScale * 0.92, 0.68);
        grp.add(core);
      } else if (style === 'braid') {
        const plaitA = new THREE.Mesh(geo.hairPlaitBraid, mat);
        plaitA.rotation.set(0.08, 0, k * 0.14);
        plaitA.scale.set(1.04, lenScale, 1.02);
        plaitA.castShadow = true;
        grp.add(plaitA);
        const plaitB = new THREE.Mesh(geo.hairPlaitBraid, shade);
        plaitB.rotation.set(0.08, Math.PI * 0.65, k * 0.14);
        plaitB.scale.set(0.96, lenScale * 0.98, 0.96);
        grp.add(plaitB);
        const tie = new THREE.Mesh(geo.hairBand, bandMat);
        tie.position.set(k * 0.056, -0.37 * lenScale, 0.04);
        tie.rotation.x = Math.PI / 2;
        tie.scale.setScalar(0.55);
        grp.add(tie);
        const tip = new THREE.Mesh(geo.hairWisp, tipMat);
        tip.position.set(k * 0.06, -0.43 * lenScale, 0.045);
        tip.scale.set(1.05, 0.72, 1.0);
        grp.add(tip);
      } else {
        const strandGeo = isHuman ? geo.humanBackCascade : geo.hairTail;
        for (let s = 0; s < 3; s++) {
          const strand = new THREE.Mesh(strandGeo, s === 2 ? tipMat : s === 1 ? shade : mat);
          strand.position.set(k * (0.04 + s * 0.028), -0.02 - s * 0.02, -s * 0.024);
          strand.rotation.set(0.08 + s * 0.08, k * (0.24 + s * 0.32), k * (flare - s * 0.08));
          strand.scale.set(0.96 - s * 0.14, lenScale + s * 0.06, 0.92);
          strand.castShadow = true;
          grp.add(strand);
        }
      }
      rig.hairGroup.add(grp);
      if (k < 0) rig.hairTailL = grp;
      else rig.hairTailR = grp;
    }
  };

  const addTwinBuns = (x = 0.285, y = 0.355, z = -0.10, scale = 1.08, withRibbons = false) => {
    for (const k of [-1, 1] as const) {
      const bunGrp = new THREE.Group();
      bunGrp.position.set(k * x * hSX, y, z);
      const bun = new THREE.Mesh(geo.hairCurl, mat);
      bun.scale.set(scale * 1.04, scale, scale * 1.02);
      bun.castShadow = true;
      bunGrp.add(bun);
      const swirl = new THREE.Mesh(geo.hairSpiral, shade);
      swirl.position.set(0, 0.052, 0);
      swirl.rotation.x = Math.PI * 0.42;
      swirl.scale.set(0.68, 0.34, 0.68);
      bunGrp.add(swirl);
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
        const rib2 = new THREE.Mesh(geo.hairWisp, tipMat);
        rib2.position.set(k * 0.08, -0.12, -0.04);
        rib2.rotation.set(0.18, k * 0.25, k * 0.36);
        rib2.scale.set(0.95, 1.05, 0.8);
        bunGrp.add(rib2);
      }
      rig.hairGroup.add(bunGrp);
      if (k < 0) rig.hairBunL = bunGrp;
      else rig.hairBunR = bunGrp;
    }
  };

  const addCrownBraid = (y = 0.315, r = 0.335, beadCount = 0) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const seg = new THREE.Mesh(geo.hairPlaitBraid, i % 2 === 0 ? mat : shade);
      seg.position.set(Math.sin(a) * r * hSX, y, Math.cos(a) * r * hFZ - 0.015);
      seg.rotation.set(Math.PI / 2, -a + Math.PI / 2, 0);
      seg.scale.set(0.84, 0.62, 0.84);
      rig.hairGroup.add(seg);
      if (beadCount > 0 && i % Math.max(1, Math.floor(8 / beadCount)) === 0) {
        const bead = new THREE.Mesh(orn.pearl, ornMat);
        bead.position.set(Math.sin(a) * (r + 0.028) * hSX, y + 0.018, Math.cos(a) * (r + 0.028) * hFZ - 0.015);
        bead.scale.setScalar(0.82);
        rig.hairGroup.add(bead);
      }
    }
  };

  const addCrestSpikes = (style: 'dragon' | 'phoenix' | 'quiff' | 'tech' | 'shark' | 'pomp' | 'fluff') => {
    const crestGrp = new THREE.Group();
    crestGrp.position.set(0, 0.34, style === 'quiff' || style === 'pomp' ? 0.14 : 0.0);
    if (style === 'dragon') {
      const spikes: [number, number, number, number, number, number, number][] = [
        [0, 0.13, 0.11, 0.62, 0, 0, 1.24],
        [0, 0.15, -0.04, -0.22, 0, 0, 1.20],
        [0, 0.08, -0.21, -0.78, 0, 0, 1.12],
        [-0.09, 0.09, 0.08, 0.44, -0.18, 0.24, 0.96],
        [0.09, 0.09, 0.08, 0.44, 0.18, -0.24, 0.96],
        [-0.10, 0.07, -0.13, -0.58, -0.22, 0.22, 0.94],
        [0.10, 0.07, -0.13, -0.58, 0.22, -0.22, 0.94],
      ];
      for (let i = 0; i < spikes.length; i++) {
        const [sx, sy, sz, rx, ry, rz, sc] = spikes[i];
        const spk = new THREE.Mesh(geo.hairSpike, i < 3 ? tipMat : mat);
        spk.position.set(sx, sy, sz);
        spk.rotation.set(rx, ry, rz);
        spk.scale.set(1.06 * sc, 1.12 * sc, 0.92 * sc);
        spk.castShadow = true;
        crestGrp.add(spk);
      }
    } else if (style === 'phoenix') {
      for (let i = -2; i <= 2; i++) {
        const wave = new THREE.Mesh(geo.hairSpike, Math.abs(i) === 0 ? tipMat : i % 2 === 0 ? mat : shade);
        wave.position.set(i * 0.068, 0.09 - Math.abs(i) * 0.015, 0.06 - Math.abs(i) * 0.04);
        wave.rotation.set(0.35 - Math.abs(i) * 0.1, -i * 0.14, -i * 0.22);
        wave.scale.set(1.12, 1.24 - Math.abs(i) * 0.1, 0.92);
        wave.castShadow = true;
        crestGrp.add(wave);
      }
      const backPlume = new THREE.Mesh(geo.hairSpike, tipMat);
      backPlume.position.set(0, 0.11, -0.15);
      backPlume.rotation.set(-0.55, 0, 0);
      backPlume.scale.set(1.22, 1.28, 0.95);
      crestGrp.add(backPlume);
    } else if (style === 'quiff') {
      for (let i = -2; i <= 2; i++) {
        const qWave = new THREE.Mesh(isHuman ? geo.humanCrownSweep : geo.hairSpike, i === 0 ? tipMat : i % 2 === 0 ? mat : shade);
        qWave.position.set(i * 0.056, 0.04 - Math.abs(i) * 0.012, 0.04);
        qWave.rotation.set(0.34 - Math.abs(i) * 0.04, 0.24 - i * 0.08, -0.12 + i * 0.05);
        qWave.scale.set(0.95, 1.12, 0.90);
        qWave.castShadow = true;
        crestGrp.add(qWave);
      }
    } else if (style === 'tech') {
      for (let i = -1; i <= 1; i++) {
        const fin = new THREE.Mesh(geo.hairSpike, i === 0 ? tipMat : mat);
        fin.position.set(i * 0.085, 0.075, 0.08 - Math.abs(i) * 0.06);
        fin.rotation.set(0.55, 0, -i * 0.28);
        fin.scale.set(0.76, 1.18 - Math.abs(i) * 0.14, 1.12);
        crestGrp.add(fin);
      }
      const node = new THREE.Mesh(orn.gem, ornMat);
      node.position.set(0, 0.06, 0.20);
      node.scale.setScalar(0.8);
      crestGrp.add(node);
    } else if (style === 'shark') {
      // Swept hydrodynamic dorsal-fin hair crest
      for (let j = 0; j < 4; j++) {
        const fin = new THREE.Mesh(geo.hairSpike, j % 2 === 0 ? tipMat : mat);
        fin.position.set(0, 0.085 - j * 0.015, 0.12 - j * 0.11);
        fin.rotation.set(-0.32 - j * 0.22, 0, 0);
        fin.scale.set(0.92, 1.24 - j * 0.12, 1.08);
        fin.castShadow = true;
        crestGrp.add(fin);
      }
    } else if (style === 'pomp') {
      for (let i = -3; i <= 3; i++) {
        const roll = new THREE.Mesh(isHuman ? geo.humanCrownSweep : geo.hairCurl, i === 0 ? tipMat : i % 2 === 0 ? mat : shade);
        roll.position.set(i * 0.042, 0.06 - Math.abs(i) * 0.01, -0.01);
        roll.rotation.set(0.46, -i * 0.08, i * 0.04);
        roll.scale.set(0.94, 1.10, 0.94);
        roll.castShadow = true;
        crestGrp.add(roll);
      }
    } else {
      // fluff (cloud / moth curls)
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
    }
    rig.hairGroup.add(crestGrp);
    rig.hairCrest = crestGrp;
  };

  const addBow = (x: number, y: number, z: number, scale = 0.85, matUse: THREE.Material = ornMat) => {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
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
    rig.hairGroup.add(grp);
    return grp;
  };

  const addSideOrnament = (type: 'pearl' | 'gem' | 'crescent' | 'ring' | 'star', xOffset = 0.24, y = 0.24, z = 0.18, mirror = true) => {
    const sides = mirror ? [-1, 1] : [1];
    for (const k of sides) {
      const mesh = new THREE.Mesh(
        type === 'pearl' ? orn.pearl : type === 'gem' ? orn.gem : type === 'crescent' ? orn.crescent : type === 'ring' ? orn.ring : orn.starSpike,
        ornMat
      );
      mesh.position.set(k * xOffset * hSX, y, z * hFZ);
      if (type === 'crescent') mesh.rotation.set(0.2, k * 0.5, k * 0.85);
      if (type === 'ring') mesh.rotation.set(0, k * Math.PI * 0.38, 0);
      if (type === 'star') mesh.rotation.set(0.4, k * 0.5, -k * 0.6);
      mesh.scale.setScalar(type === 'ring' ? 0.66 : type === 'pearl' ? 1.0 : 0.92);
      rig.hairGroup.add(mesh);
    }
  };

  const addAhoge = (x = 0.02, rotY = 0.35, sc = 0.95) => {
    const wisp = new THREE.Mesh(geo.hairAhoge, tipMat);
    wisp.position.set(x, 0.425 + (isHuman ? 0.02 : 0), 0.01 * hFZ);
    wisp.rotation.set(0.08, rotY, -0.08);
    wisp.scale.setScalar(sc * (isHuman ? 0.9 : 1.0));
    rig.hairGroup.add(wisp);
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
        br.position.set(0.32 * hSX, 0.12, -0.08);
        br.rotation.set(0.18, 0.2, 0.18);
        br.scale.set(0.68, 0.72, 0.68);
        rig.hairGroup.add(br);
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
        br.position.set(-0.31 * hSX, 0.10, 0.04);
        br.rotation.set(0.14, -0.2, -0.14);
        br.scale.set(0.72, 0.82, 0.72);
        rig.hairGroup.add(br);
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
        chignon.position.set(0, 0.26, -0.34);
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
        rig.hairGroup.add(chignon);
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
