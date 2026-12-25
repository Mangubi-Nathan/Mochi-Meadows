/**
 * Dedicated Articulated Multi-Bone 3D Hair Rig & Texture-Coupled Spring-Chain Solver.
 *
 * Replaces rigid flat single-pivot hair meshes with a real hierarchical bone rig
 * attached to the character's head:
 *   root
 *    ├── crown (skull-fitted inner cap + sweeping hair-card canopy)
 *    ├── bangs (3 independent articulated fringe bones: left / center / right)
 *    ├── sideL / sideR (2-segment cheek/temple chains: upper → lower)
 *    ├── back (3-segment waterfall / ponytail chain: upper → mid → tip wave lag!)
 *    ├── tailL / tailR (2-segment twintail / braid / drill chains)
 *    ├── bunL / bunR (soft elastic bun bounce pivots)
 *    └── crest (top crest / ahoge bounce pivot)
 *
 * Zero per-frame GC allocations: all spring simulation runs on pure scalar state.
 */

import * as THREE from 'three';
import { getHairSurfaceMaps, type HairTextureKind } from './mochiTextures3D';

export interface HairSpringChainState {
  // Primary upper wave (root → upper)
  pitch: number;
  pitchVel: number;
  // Secondary mid wave (lags behind upper for natural whip & flow)
  midPitch: number;
  midPitchVel: number;
  // Tip wave (lags behind mid for authentic silky follow-through)
  tipPitch: number;
  tipPitchVel: number;
  // Sideways roll sway + lagged mid roll
  roll: number;
  rollVel: number;
  midRoll: number;
  midRollVel: number;
  // Vertical bounce & bang flutter
  bounce: number;
  bounceVel: number;
  bangPitch: number;
  bangPitchVel: number;
  // Bookkeeping
  initialized: boolean;
  prevTime: number;
  prevYaw: number;
  prevJumpZ: number;
  prevJumpVy: number;
  prevHop: number;
  prevMoveSpeed: number;
  lastHairKey: string;
}

export interface HairRig3D {
  /** Root transform attached directly to rig.headGroup */
  root: THREE.Group;
  /** Crown dome, part line, parietal canopy & wispy halo cards */
  crown: THREE.Group;
  /** 3 articulated forehead fringe bones */
  bangsRoot: THREE.Group;
  bangL: THREE.Group;
  bangC: THREE.Group;
  bangR: THREE.Group;
  /** 2-segment left/right cheek & temple chains */
  sideLUpper: THREE.Group;
  sideLLower: THREE.Group;
  sideRUpper: THREE.Group;
  sideRLower: THREE.Group;
  /** 3-segment flowing back drape / ponytail chain */
  backUpper: THREE.Group;
  backMid: THREE.Group;
  backTip: THREE.Group;
  /** 2-segment twin-tail / braid / drill chains */
  tailLUpper: THREE.Group;
  tailLLower: THREE.Group;
  tailRUpper: THREE.Group;
  tailRLower: THREE.Group;
  /** Soft elastic bun & crest/ahoge pivots */
  bunL: THREE.Group;
  bunR: THREE.Group;
  crest: THREE.Group;
  /** Rest Y offsets so spring bounce oscillates around each hairstyle's mounted height */
  bunLBaseY: number;
  bunRBaseY: number;
  crestBaseY: number;
  /** Dynamic amplitude scaling tuned per hairstyle silhouette */
  backAmp: number;
  tailAmp: number;
  sideAmp: number;
  bangAmp: number;
  hasDomeHat: boolean;
  hasCapHat: boolean;
  /** Enables plush elastic squash-and-stretch jiggle for volumetric afros & puffs */
  bouncyAfro: boolean;
  /** Active hair texture driving both material maps and spring physics stiffness */
  activeTexture: HairTextureKind;
  /** Pure-scalar cascaded spring chain state */
  spring: HairSpringChainState;
}

function clearGroupChildren(g: THREE.Group): void {
  while (g.children.length > 0) {
    g.remove(g.children[0]);
  }
}

export function createHairRig3D(): HairRig3D {
  const root = new THREE.Group();
  root.name = 'HairRig_Root';

  const crown = new THREE.Group();
  crown.name = 'HairRig_Crown';
  root.add(crown);

  const bangsRoot = new THREE.Group();
  bangsRoot.name = 'HairRig_Bangs';
  const bangL = new THREE.Group();
  bangL.name = 'HairRig_BangL';
  const bangC = new THREE.Group();
  bangC.name = 'HairRig_BangC';
  const bangR = new THREE.Group();
  bangR.name = 'HairRig_BangR';
  bangsRoot.add(bangL, bangC, bangR);
  root.add(bangsRoot);

  const sideLUpper = new THREE.Group();
  sideLUpper.name = 'HairRig_SideL_Upper';
  const sideLLower = new THREE.Group();
  sideLLower.name = 'HairRig_SideL_Lower';
  sideLUpper.add(sideLLower);
  root.add(sideLUpper);

  const sideRUpper = new THREE.Group();
  sideRUpper.name = 'HairRig_SideR_Upper';
  const sideRLower = new THREE.Group();
  sideRLower.name = 'HairRig_SideR_Lower';
  sideRUpper.add(sideRLower);
  root.add(sideRUpper);

  const backUpper = new THREE.Group();
  backUpper.name = 'HairRig_Back_Upper';
  const backMid = new THREE.Group();
  backMid.name = 'HairRig_Back_Mid';
  const backTip = new THREE.Group();
  backTip.name = 'HairRig_Back_Tip';
  backMid.add(backTip);
  backUpper.add(backMid);
  root.add(backUpper);

  const tailLUpper = new THREE.Group();
  tailLUpper.name = 'HairRig_TailL_Upper';
  const tailLLower = new THREE.Group();
  tailLLower.name = 'HairRig_TailL_Lower';
  tailLUpper.add(tailLLower);
  root.add(tailLUpper);

  const tailRUpper = new THREE.Group();
  tailRUpper.name = 'HairRig_TailR_Upper';
  const tailRLower = new THREE.Group();
  tailRLower.name = 'HairRig_TailR_Lower';
  tailRUpper.add(tailRLower);
  root.add(tailRUpper);

  const bunL = new THREE.Group();
  bunL.name = 'HairRig_BunL';
  const bunR = new THREE.Group();
  bunR.name = 'HairRig_BunR';
  const crest = new THREE.Group();
  crest.name = 'HairRig_Crest';
  root.add(bunL, bunR, crest);

  return {
    root,
    crown,
    bangsRoot,
    bangL,
    bangC,
    bangR,
    sideLUpper,
    sideLLower,
    sideRUpper,
    sideRLower,
    backUpper,
    backMid,
    backTip,
    tailLUpper,
    tailLLower,
    tailRUpper,
    tailRLower,
    bunL,
    bunR,
    crest,
    bunLBaseY: 0,
    bunRBaseY: 0,
    crestBaseY: 0,
    backAmp: 1.0,
    tailAmp: 1.0,
    sideAmp: 1.0,
    bangAmp: 1.0,
    hasDomeHat: false,
    hasCapHat: false,
    bouncyAfro: false,
    activeTexture: 'silky',
    spring: {
      pitch: 0,
      pitchVel: 0,
      midPitch: 0,
      midPitchVel: 0,
      tipPitch: 0,
      tipPitchVel: 0,
      roll: 0,
      rollVel: 0,
      midRoll: 0,
      midRollVel: 0,
      bounce: 0,
      bounceVel: 0,
      bangPitch: 0,
      bangPitchVel: 0,
      initialized: false,
      prevTime: 0,
      prevYaw: 0,
      prevJumpZ: 0,
      prevJumpVy: 0,
      prevHop: 0,
      prevMoveSpeed: 0,
      lastHairKey: '',
    },
  };
}

/** Clears meshes inside every bone while preserving the bone hierarchy itself. */
export function resetHairRigBones(hr: HairRig3D): void {
  clearGroupChildren(hr.crown);
  clearGroupChildren(hr.bangL);
  clearGroupChildren(hr.bangC);
  clearGroupChildren(hr.bangR);
  clearGroupChildren(hr.sideLUpper);
  clearGroupChildren(hr.sideLLower);
  hr.sideLUpper.add(hr.sideLLower);
  clearGroupChildren(hr.sideRUpper);
  clearGroupChildren(hr.sideRLower);
  hr.sideRUpper.add(hr.sideRLower);
  clearGroupChildren(hr.backUpper);
  clearGroupChildren(hr.backMid);
  clearGroupChildren(hr.backTip);
  hr.backMid.add(hr.backTip);
  hr.backUpper.add(hr.backMid);
  clearGroupChildren(hr.tailLUpper);
  clearGroupChildren(hr.tailLLower);
  hr.tailLUpper.add(hr.tailLLower);
  clearGroupChildren(hr.tailRUpper);
  clearGroupChildren(hr.tailRLower);
  hr.tailRUpper.add(hr.tailRLower);
  clearGroupChildren(hr.bunL);
  clearGroupChildren(hr.bunR);
  clearGroupChildren(hr.crest);

  // Reset rest transforms
  hr.bangsRoot.position.set(0, 0, 0);
  hr.bangL.position.set(0, 0, 0);
  hr.bangL.rotation.set(0, 0, 0);
  hr.bangC.position.set(0, 0, 0);
  hr.bangC.rotation.set(0, 0, 0);
  hr.bangR.position.set(0, 0, 0);
  hr.bangR.rotation.set(0, 0, 0);
  hr.sideLUpper.position.set(0, 0, 0);
  hr.sideLUpper.rotation.set(0, 0, 0);
  hr.sideLLower.position.set(0, 0, 0);
  hr.sideLLower.rotation.set(0, 0, 0);
  hr.sideRUpper.position.set(0, 0, 0);
  hr.sideRUpper.rotation.set(0, 0, 0);
  hr.sideRLower.position.set(0, 0, 0);
  hr.sideRLower.rotation.set(0, 0, 0);
  hr.backUpper.position.set(0, 0, 0);
  hr.backUpper.rotation.set(0, 0, 0);
  hr.backMid.position.set(0, 0, 0);
  hr.backMid.rotation.set(0, 0, 0);
  hr.backTip.position.set(0, 0, 0);
  hr.backTip.rotation.set(0, 0, 0);
  hr.tailLUpper.position.set(0, 0, 0);
  hr.tailLUpper.rotation.set(0, 0, 0);
  hr.tailLLower.position.set(0, 0, 0);
  hr.tailLLower.rotation.set(0, 0, 0);
  hr.tailRUpper.position.set(0, 0, 0);
  hr.tailRUpper.rotation.set(0, 0, 0);
  hr.tailRLower.position.set(0, 0, 0);
  hr.tailRLower.rotation.set(0, 0, 0);
  hr.bunL.position.set(0, 0, 0);
  hr.bunL.rotation.set(0, 0, 0);
  hr.bunL.scale.set(1, 1, 1);
  hr.bunR.position.set(0, 0, 0);
  hr.bunR.rotation.set(0, 0, 0);
  hr.bunR.scale.set(1, 1, 1);
  hr.crest.position.set(0, 0, 0);
  hr.crest.rotation.set(0, 0, 0);
  hr.crest.scale.set(1, 1, 1);
  hr.bunLBaseY = 0;
  hr.bunRBaseY = 0;
  hr.crestBaseY = 0;

  hr.backAmp = 1.0;
  hr.tailAmp = 1.0;
  hr.sideAmp = 1.0;
  hr.bangAmp = 1.0;
  hr.hasDomeHat = false;
  hr.hasCapHat = false;
  hr.bouncyAfro = false;
}

export interface HairTextureMaterialProfile {
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  sheenRoughness: number;
  bumpScale: number;
  normalScale: number;
  alphaTest: number;
  // Physics stiffness/damping tuning per texture
  pitchK: number;
  pitchC: number;
  chainLagK: number;
  chainLagC: number;
  flutterAmp: number;
}

export const HAIR_TEXTURE_PROFILES: Record<HairTextureKind, HairTextureMaterialProfile> = {
  silky: {
    roughness: 0.36,
    clearcoat: 0.14,
    clearcoatRoughness: 0.24,
    sheen: 0.06,
    sheenRoughness: 0.56,
    bumpScale: 0.0068,
    normalScale: 0.78,
    alphaTest: 0.30,
    pitchK: 118,
    pitchC: 11.4,
    chainLagK: 88,
    chainLagC: 9.2,
    flutterAmp: 1.0,
  },
  wavy: {
    roughness: 0.40,
    clearcoat: 0.12,
    clearcoatRoughness: 0.26,
    sheen: 0.06,
    sheenRoughness: 0.58,
    bumpScale: 0.0086,
    normalScale: 1.12,
    alphaTest: 0.28,
    pitchK: 132,
    pitchC: 12.6,
    chainLagK: 96,
    chainLagC: 10.4,
    flutterAmp: 1.15,
  },
  curly: {
    roughness: 0.46,
    clearcoat: 0.08,
    clearcoatRoughness: 0.32,
    sheen: 0.07,
    sheenRoughness: 0.62,
    bumpScale: 0.0102,
    normalScale: 1.24,
    alphaTest: 0.30,
    pitchK: 168,
    pitchC: 14.8,
    chainLagK: 122,
    chainLagC: 12.2,
    flutterAmp: 0.85,
  },
  coily: {
    roughness: 0.68,
    clearcoat: 0.02,
    clearcoatRoughness: 0.62,
    sheen: 0.12,
    sheenRoughness: 0.72,
    bumpScale: 0.0132,
    normalScale: 1.32,
    alphaTest: 0.32,
    pitchK: 210,
    pitchC: 18.0,
    chainLagK: 160,
    chainLagC: 15.2,
    flutterAmp: 0.55,
  },
  feathered: {
    roughness: 0.40,
    clearcoat: 0.11,
    clearcoatRoughness: 0.26,
    sheen: 0.07,
    sheenRoughness: 0.56,
    bumpScale: 0.0074,
    normalScale: 0.96,
    alphaTest: 0.26,
    pitchK: 104,
    pitchC: 10.2,
    chainLagK: 76,
    chainLagC: 8.6,
    flutterAmp: 1.38,
  },
  braided: {
    roughness: 0.44,
    clearcoat: 0.09,
    clearcoatRoughness: 0.30,
    sheen: 0.06,
    sheenRoughness: 0.60,
    bumpScale: 0.0124,
    normalScale: 1.28,
    alphaTest: 0.34,
    pitchK: 152,
    pitchC: 13.8,
    chainLagK: 112,
    chainLagC: 11.4,
    flutterAmp: 0.72,
  },
};

export interface HairMaterialTriad {
  hairMat: THREE.MeshPhysicalMaterial;
  hairShadeMat: THREE.MeshPhysicalMaterial;
  hairTipMat: THREE.MeshPhysicalMaterial;
  hairCardMat: THREE.MeshPhysicalMaterial;
  hairCardShadeMat: THREE.MeshPhysicalMaterial;
  hairCardTipMat: THREE.MeshPhysicalMaterial;
  hairGroomMat?: THREE.MeshPhysicalMaterial;
}

/** Switches all hair materials (including vertex-AO sculpted groom material) to the chosen texture maps & PBR finish. */
export function applyHairTexturePreset(mats: HairMaterialTriad, kind: HairTextureKind): void {
  const pack = getHairSurfaceMaps(kind);
  const p = HAIR_TEXTURE_PROFILES[kind];

  const applyOpaque = (m: THREE.MeshPhysicalMaterial, roughBias: number, coatMul: number) => {
    m.map = pack.map;
    m.bumpMap = pack.bumpMap;
    m.normalMap = pack.normalMap;
    m.normalScale.set(p.normalScale, p.normalScale);
    m.roughnessMap = pack.roughnessMap;
    m.roughness = Math.min(0.95, p.roughness + roughBias);
    m.clearcoat = p.clearcoat * coatMul;
    m.clearcoatRoughness = p.clearcoatRoughness;
    m.sheen = p.sheen;
    m.sheenRoughness = p.sheenRoughness;
    m.bumpScale = p.bumpScale;
    m.needsUpdate = true;
  };
  applyOpaque(mats.hairMat, 0.0, 1.0);
  applyOpaque(mats.hairShadeMat, 0.05, 0.72);
  applyOpaque(mats.hairTipMat, -0.04, 1.15);
  if (mats.hairGroomMat) {
    applyOpaque(mats.hairGroomMat, -0.02, 1.08);
  }

  const applyCard = (m: THREE.MeshPhysicalMaterial, roughBias: number, coatMul: number, alphaBias: number) => {
    m.map = pack.cardMap;
    m.bumpMap = pack.bumpMap;
    m.normalMap = pack.normalMap;
    const cardNS = p.normalScale * 0.96;
    m.normalScale.set(cardNS, cardNS);
    m.roughnessMap = pack.roughnessMap;
    m.alphaTest = Math.max(0.18, p.alphaTest + alphaBias);
    m.roughness = Math.min(0.95, p.roughness + roughBias);
    m.clearcoat = p.clearcoat * coatMul;
    m.clearcoatRoughness = p.clearcoatRoughness;
    m.sheen = p.sheen * 1.08;
    m.sheenRoughness = p.sheenRoughness;
    m.bumpScale = p.bumpScale * 0.92;
    m.needsUpdate = true;
  };
  applyCard(mats.hairCardMat, 0.0, 1.0, 0.0);
  applyCard(mats.hairCardShadeMat, 0.04, 0.75, -0.02);
  applyCard(mats.hairCardTipMat, -0.04, 1.18, -0.03);
}

export interface HairPhysicsStepParams {
  time: number;
  dt: number;
  rawDt: number;
  effMoveSpd: number;
  totalYaw: number;
  jumpZ: number;
  jumpVy: number;
  hop: number;
  bobOffset: number;
  isMoving: boolean;
  isSprinting: boolean;
  isAirborne: boolean;
  isSwimming: boolean;
  lowDetail?: boolean;
  hairKey: string;
}

/**
 * Updates the articulated multi-bone Hair Rig with cascaded wave-lag spring dynamics.
 * Zero object allocations per frame.
 */
export function updateHairRigPhysics(hr: HairRig3D, p: HairPhysicsStepParams): void {
  const hs = hr.spring;
  const prof = HAIR_TEXTURE_PROFILES[hr.activeTexture];
  const stepDt = Math.max(0.001, Math.min(0.05, p.dt));
  const speedNorm = THREE.MathUtils.clamp(p.effMoveSpd, 0, 2.4);

  if (!hs.initialized || p.rawDt < -0.02 || p.rawDt > 0.5 || Math.abs(p.jumpZ - hs.prevJumpZ) > 0.85) {
    const restPitch = THREE.MathUtils.clamp(speedNorm * 0.22, 0, 0.42);
    hs.pitch = restPitch;
    hs.pitchVel = 0;
    hs.midPitch = restPitch * 0.55;
    hs.midPitchVel = 0;
    hs.tipPitch = restPitch * 0.42;
    hs.tipPitchVel = 0;
    hs.roll = 0;
    hs.rollVel = 0;
    hs.midRoll = 0;
    hs.midRollVel = 0;
    hs.bounce = 0;
    hs.bounceVel = 0;
    hs.bangPitch = 0;
    hs.bangPitchVel = 0;
    hs.initialized = true;
    hs.prevTime = p.time;
    hs.prevYaw = p.totalYaw;
    hs.prevJumpZ = p.jumpZ;
    hs.prevJumpVy = p.jumpVy;
    hs.prevHop = p.hop;
    hs.prevMoveSpeed = speedNorm;
    hs.lastHairKey = p.hairKey;
  } else {
    if (hs.lastHairKey !== p.hairKey) {
      hs.lastHairKey = p.hairKey;
      hs.pitchVel *= 0.25;
      hs.midPitchVel *= 0.25;
      hs.tipPitchVel *= 0.25;
      hs.rollVel *= 0.25;
      hs.midRollVel *= 0.25;
      hs.bounceVel *= 0.25;
      hs.bangPitchVel *= 0.25;
    }

    const hopVy = THREE.MathUtils.clamp((p.hop - hs.prevHop) / stepDt, -4.5, 4.5);
    const effVy = p.isAirborne ? THREE.MathUtils.clamp(p.jumpVy, -10, 8) : hopVy;
    const dVy = THREE.MathUtils.clamp(effVy - hs.prevJumpVy, -8, 12);
    const dSpeed = THREE.MathUtils.clamp(speedNorm - hs.prevMoveSpeed, -1.6, 1.6);
    let dYaw = ((p.totalYaw - hs.prevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(dYaw) > 1.2) dYaw = 0;

    if (Math.abs(dVy) > 0.08) {
      hs.bounceVel -= dVy * 0.34;
      hs.pitchVel -= dVy * 0.24;
      hs.bangPitchVel += dVy * 0.14;
    }
    if (Math.abs(dSpeed) > 0.01) {
      hs.pitchVel += dSpeed * 1.1;
      hs.bangPitchVel -= dSpeed * 0.45;
    }
    if (Math.abs(dYaw) > 0.001) {
      hs.rollVel += dYaw * 1.38;
    }

    const fallFloat = p.isAirborne && p.jumpVy < 0 ? Math.min(0.85, -p.jumpVy * 0.13) : 0;
    const riseDrag = p.isAirborne && p.jumpVy > 0 ? Math.min(0.28, p.jumpVy * 0.045) : 0;
    const swimDrag = p.isSwimming ? (p.isMoving ? 0.42 : 0.20) : 0;
    const strideFlutter = p.isMoving
      ? Math.sin(p.time * (p.isSprinting ? 14 : 10) + p.bobOffset) * 0.042 * prof.flutterAmp
      : 0;
    const idleBreeze =
      !p.isMoving && !p.isAirborne
        ? (Math.sin(p.time * 1.9 + p.bobOffset) * 0.024 + Math.sin(p.time * 3.7 + p.bobOffset * 1.7) * 0.009) *
          prof.flutterAmp
        : 0;

    const targetPitch = THREE.MathUtils.clamp(
      speedNorm * 0.25 + fallFloat - riseDrag + swimDrag + strideFlutter + idleBreeze,
      -0.16,
      0.86
    );
    const strideSway = p.isMoving
      ? Math.sin(p.time * (p.isSprinting ? 7.5 : 5.5) + p.bobOffset) * 0.072 * prof.flutterAmp
      : Math.sin(p.time * 1.55 + p.bobOffset) * 0.022 * prof.flutterAmp;
    const yawRate = THREE.MathUtils.clamp(dYaw / stepDt, -8, 8);
    const targetRoll = THREE.MathUtils.clamp(strideSway + yawRate * 0.040, -0.36, 0.36);
    const targetBounce = THREE.MathUtils.clamp(
      (p.isAirborne ? THREE.MathUtils.clamp(-p.jumpVy * 0.046, -0.22, 0.36) : -p.hop * 0.30) +
        (p.isSwimming ? Math.sin(p.time * 3.4 + p.bobOffset) * 0.04 : 0),
      -0.25,
      0.38
    );
    const targetBang = THREE.MathUtils.clamp(
      -speedNorm * 0.07 - idleBreeze * 0.9 + (p.isAirborne ? -p.jumpVy * 0.024 : p.hop * 0.14),
      -0.20,
      0.16
    );

    const subSteps = p.lowDetail ? 1 : stepDt > 0.018 ? 3 : 2;
    const h = stepDt / subSteps;
    const swimScale = p.isSwimming ? 0.52 : 1.0;
    const pK = prof.pitchK * swimScale;
    const pC = prof.pitchC * (p.isSwimming ? 0.85 : 1.0);
    const cK = prof.chainLagK * swimScale;
    const cC = prof.chainLagC * (p.isSwimming ? 0.85 : 1.0);

    for (let s = 0; s < subSteps; s++) {
      // Upper bone follows environment forces
      hs.pitchVel += ((targetPitch - hs.pitch) * pK - hs.pitchVel * pC) * h;
      hs.pitch += hs.pitchVel * h;
      hs.rollVel += ((targetRoll - hs.roll) * (pK * 0.82) - hs.rollVel * (pC * 0.9)) * h;
      hs.roll += hs.rollVel * h;
      hs.bounceVel += ((targetBounce - hs.bounce) * (pK * 1.32) - hs.bounceVel * (pC * 1.08)) * h;
      hs.bounce += hs.bounceVel * h;
      hs.bangPitchVel += ((targetBang - hs.bangPitch) * (pK * 1.18) - hs.bangPitchVel * (pC * 0.96)) * h;
      hs.bangPitch += hs.bangPitchVel * h;

      // Cascaded mid & tip wave lag (creates authentic whip & silk follow-through!)
      const midTargetPitch = hs.pitch * 0.62 + hs.pitchVel * 0.032;
      hs.midPitchVel += ((midTargetPitch - hs.midPitch) * cK - hs.midPitchVel * cC) * h;
      hs.midPitch += hs.midPitchVel * h;

      const tipTargetPitch = hs.midPitch * 0.76 + hs.midPitchVel * 0.042;
      hs.tipPitchVel += ((tipTargetPitch - hs.tipPitch) * (cK * 0.82) - hs.tipPitchVel * (cC * 0.86)) * h;
      hs.tipPitch += hs.tipPitchVel * h;

      const midTargetRoll = hs.roll * 0.74 + hs.rollVel * 0.026;
      hs.midRollVel += ((midTargetRoll - hs.midRoll) * (cK * 0.9) - hs.midRollVel * (cC * 0.9)) * h;
      hs.midRoll += hs.midRollVel * h;
    }

    hs.pitch = THREE.MathUtils.clamp(hs.pitch, -0.26, 0.98);
    hs.midPitch = THREE.MathUtils.clamp(hs.midPitch, -0.32, 0.72);
    hs.tipPitch = THREE.MathUtils.clamp(hs.tipPitch, -0.36, 0.68);
    hs.roll = THREE.MathUtils.clamp(hs.roll, -0.46, 0.46);
    hs.midRoll = THREE.MathUtils.clamp(hs.midRoll, -0.48, 0.48);
    hs.bounce = THREE.MathUtils.clamp(hs.bounce, -0.34, 0.44);
    hs.bangPitch = THREE.MathUtils.clamp(hs.bangPitch, -0.24, 0.20);

    hs.prevTime = p.time;
    hs.prevYaw = p.totalYaw;
    hs.prevJumpZ = p.jumpZ;
    hs.prevJumpVy = effVy;
    hs.prevHop = p.hop;
    hs.prevMoveSpeed = speedNorm;
  }

  // Apply articulated bone rotations across the entire hierarchy!
  const bAmp = hr.backAmp;
  const tAmp = hr.tailAmp;
  const sAmp = hr.sideAmp;
  const bnAmp = hr.bangAmp;

  // 3-segment Back Waterfall / Ponytail Chain (root -> mid -> tip wave!)
  if (hr.backUpper.children.length > 1 || hr.backMid.children.length > 1 || hr.backTip.children.length > 0) {
    hr.backUpper.rotation.x = THREE.MathUtils.clamp((hs.pitch * 0.72 + hs.bounce * 0.42) * bAmp, -0.14, 0.68);
    hr.backUpper.rotation.z = THREE.MathUtils.clamp(hs.roll * 0.62 * bAmp, -0.32, 0.32);
    hr.backMid.rotation.x = THREE.MathUtils.clamp((hs.midPitch * 0.78 + hs.bounce * 0.32) * bAmp, -0.22, 0.56);
    hr.backMid.rotation.z = THREE.MathUtils.clamp(hs.midRoll * 0.58 * bAmp, -0.28, 0.28);
    hr.backTip.rotation.x = THREE.MathUtils.clamp(hs.tipPitch * 0.85 * bAmp, -0.28, 0.52);
    hr.backTip.rotation.z = THREE.MathUtils.clamp((hs.midRoll - hs.roll * 0.35) * 0.52 * bAmp, -0.26, 0.26);
  }

  // 2-segment Left/Right Twin-tail / Braid / Drill Chains
  if (hr.tailLUpper.children.length > 1 || hr.tailRUpper.children.length > 1 || hr.tailLLower.children.length > 0) {
    const flare = THREE.MathUtils.clamp((hs.pitch * 0.42 + hs.bounce * 0.54) * tAmp, -0.08, 0.52);
    const tailLagX = THREE.MathUtils.clamp((hs.pitch * 0.72 + hs.bounce * 0.26) * tAmp, -0.12, 0.60);
    const lowLagX = THREE.MathUtils.clamp(hs.midPitch * 0.70 * tAmp, -0.18, 0.48);
    const rollBias = hs.roll * 0.65 * tAmp;
    const midRollBias = hs.midRoll * 0.50 * tAmp;

    hr.tailLUpper.rotation.x = tailLagX;
    hr.tailRUpper.rotation.x = tailLagX;
    hr.tailLUpper.rotation.z = THREE.MathUtils.clamp(-flare + rollBias, -0.62, 0.32);
    hr.tailRUpper.rotation.z = THREE.MathUtils.clamp(flare + rollBias, -0.32, 0.62);

    hr.tailLLower.rotation.x = lowLagX;
    hr.tailRLower.rotation.x = lowLagX;
    hr.tailLLower.rotation.z = THREE.MathUtils.clamp(-flare * 0.45 + midRollBias, -0.45, 0.28);
    hr.tailRLower.rotation.z = THREE.MathUtils.clamp(flare * 0.45 + midRollBias, -0.28, 0.45);
  }

  // 2-segment Cheek/Temple Side Chains
  if (hr.sideLUpper.children.length > 1 || hr.sideRUpper.children.length > 1 || hr.sideLLower.children.length > 0) {
    const sBack = THREE.MathUtils.clamp((hs.pitch * 0.34 + hs.bounce * 0.18) * sAmp, -0.05, 0.32);
    const sFlare = THREE.MathUtils.clamp((hs.pitch * 0.16 + hs.bounce * 0.20) * sAmp, -0.04, 0.22);
    const sLow = THREE.MathUtils.clamp(hs.midPitch * 0.40 * sAmp, -0.10, 0.26);

    hr.sideLUpper.rotation.x = sBack;
    hr.sideLUpper.rotation.z = -sFlare + hs.roll * 0.22 * sAmp;
    hr.sideLLower.rotation.x = sLow;
    hr.sideLLower.rotation.z = hs.midRoll * 0.22 * sAmp;

    hr.sideRUpper.rotation.x = sBack;
    hr.sideRUpper.rotation.z = sFlare + hs.roll * 0.22 * sAmp;
    hr.sideRLower.rotation.x = sLow;
    hr.sideRLower.rotation.z = hs.midRoll * 0.22 * sAmp;
  }

  // 3 Independent Articulated Bang Bones (subtle independent flutter!)
  if (hr.bangL.children.length > 0 || hr.bangC.children.length > 0 || hr.bangR.children.length > 0) {
    const breezePhase = Math.sin(p.time * 2.8 + p.bobOffset) * 0.012 * prof.flutterAmp;
    hr.bangL.rotation.x = (hs.bangPitch + breezePhase) * bnAmp;
    hr.bangC.rotation.x = (hs.bangPitch - breezePhase * 0.7) * bnAmp;
    hr.bangR.rotation.x = (hs.bangPitch + breezePhase * 1.1) * bnAmp;
    hr.bangL.rotation.z = hs.roll * 0.12 * bnAmp;
    hr.bangC.rotation.z = hs.roll * 0.08 * bnAmp;
    hr.bangR.rotation.z = hs.roll * 0.12 * bnAmp;
  }

  // Soft elastic bun & crest bounce (+ plush squash-and-stretch jiggle for volumetric afros & puffs!)
  const isAfro = hr.bouncyAfro;
  const idleBreath = Math.sin(p.time * 2.6 + p.bobOffset) * (isAfro ? 0.014 : 0.0);
  if (hr.bunL.children.length > 0 || hr.bunR.children.length > 0) {
    const bunScaleBoost = isAfro ? 1.55 : 1.0;
    const altBob = isAfro ? Math.sin(p.time * 5.2 + p.bobOffset) * Math.min(0.016, Math.abs(hs.bounce) * 0.45 + (p.isMoving ? 0.010 : 0.002)) : 0;
    const bunLift = THREE.MathUtils.clamp((hs.bounce * 0.14 + idleBreath) * bunScaleBoost, -0.026, 0.042);
    const bunTiltX = THREE.MathUtils.clamp(hs.pitch * (isAfro ? 0.28 : 0.20), -0.10, 0.22);
    const bunTiltZ = THREE.MathUtils.clamp(hs.bounce * (isAfro ? 0.28 : 0.18), -0.14, 0.18);
    hr.bunL.position.y = hr.bunLBaseY + bunLift + altBob;
    hr.bunR.position.y = hr.bunRBaseY + bunLift - altBob;
    hr.bunL.rotation.set(bunTiltX, 0, -bunTiltZ + hs.roll * (isAfro ? 0.24 : 0.14));
    hr.bunR.rotation.set(bunTiltX, 0, bunTiltZ + hs.roll * (isAfro ? 0.24 : 0.14));
    if (isAfro) {
      const sqL = THREE.MathUtils.clamp((hs.bounce * 0.85 + altBob * 3.0) + idleBreath * 0.9, -0.085, 0.10);
      const sqR = THREE.MathUtils.clamp((hs.bounce * 0.85 - altBob * 3.0) + idleBreath * 0.9, -0.085, 0.10);
      hr.bunL.scale.set(1 - sqL * 0.55, 1 + sqL * 0.78, 1 - sqL * 0.55);
      hr.bunR.scale.set(1 - sqR * 0.55, 1 + sqR * 0.78, 1 - sqR * 0.55);
    } else {
      hr.bunL.scale.set(1, 1, 1);
      hr.bunR.scale.set(1, 1, 1);
    }
  }
  if (hr.crest.children.length > 0 && !hr.hasDomeHat) {
    const maxLift = hr.hasCapHat ? 0.012 : isAfro ? 0.036 : 0.028;
    hr.crest.rotation.set(
      THREE.MathUtils.clamp(-hs.pitch * (isAfro ? 0.18 : 0.12) - hs.bounce * (isAfro ? 0.12 : 0.08), -0.14, 0.10),
      0,
      THREE.MathUtils.clamp(hs.roll * (isAfro ? 0.22 : 0.14), -0.12, 0.12)
    );
    hr.crest.position.y = hr.crestBaseY + THREE.MathUtils.clamp(hs.bounce * (isAfro ? 0.14 : 0.09) + idleBreath * 0.6, -0.024, maxLift);
    if (isAfro) {
      const sqC = THREE.MathUtils.clamp(hs.bounce * 0.92 + idleBreath * 1.1, -0.065, 0.085);
      hr.crest.scale.set(1 - sqC * 0.50, 1 + sqC * 0.68, 1 - sqC * 0.50);
    } else {
      hr.crest.scale.set(1, 1, 1);
    }
  }
}
