/**
 * Mochi Meadows 2 — Procedural 3D Chibi Character & Companion Rig
 * Builds expressive multi-part 3D models for all 12 playable animal species
 * (Cat, Bunny, Bear, Fox, Dragon, Slime, Owl, Frog, Axolotl, Otter, Penguin, Deer),
 * 22 hats, 10 outfits, 8 eye styles, 6 mouth styles, 10 patterns, 5 face gear items,
 * 3D beaks/muzzles/frog-eyes/gills/wings/tails, Hollow states, and 7 detailed 3D companions.
 */

import * as THREE from 'three';
import { HousePoseMode, PlayerLook } from './engine';
import { resolveOutfitParts, resolveHairColor, resolveEyewearId } from './constants';
import {
  CoatFinishKind,
  CompanionTexKind,
  FabricKind,
  disposeAllMochiTextures,
  getCompanionTexture,
  getFabricMaps,
  getPatternedFabricMaps,
  getFurSurfaceMaps,
  getHairSurfaceMaps,
  getOrCreateBellyTexture,
  getOrCreateBodyTexture,
  getOrCreateFaceTexture,
  getOrCreateHeadTexture,
  getOrCreateIrisTexture,
  getSoftShadowTexture,
} from './mochiTextures3D';
import { MOCHI_GEO as GEO } from './mochiGeometries3D';

export type MochiEmoteAnim =
  | 'idle'
  | 'walk'
  | 'wave'
  | 'twirl'
  | 'dance'
  | 'cheer'
  | 'sleep'
  | 'bow'
  | 'ponder'
  | 'wink'
  | 'float'
  | 'whistle'
  | 'yawn'
  | 'hug'
  | 'fish_idle'
  | 'fish_reel'
  | 'fish_celebrate';

export interface MochiActorOptions {
  look: PlayerLook;
  time: number;
  isMoving: boolean;
  isBlinking: boolean;
  facingYaw: number; // radians around +Y (0 = facing camera +Z)
  headYaw?: number;
  headPitch?: number;
  scale?: number;
  opacity?: number;
  highlighted?: boolean;
  isGreeting?: boolean;
  bobOffset?: number;
  isSwimming?: boolean;
  isSprinting?: boolean;
  jumpZ?: number; // 3D height above ground/water in world units (z / T)
  jumpVy?: number; // Vertical velocity indicator for squash/stretch
  dt?: number; // Frame delta in seconds (derived from time if omitted)
  moveSpeed?: number; // Normalized horizontal speed (~0 idle, ~1 walk, ~1.5 sprint)
  weatherBehavior?: 'dancing' | 'sheltering' | 'stargazing' | 'shivering' | 'idle';
  emoteAnim?: MochiEmoteAnim;
  fishingProgress?: number;
  housePose?: HousePoseMode;
  houseSpotId?: string;
  cloudWings?: boolean;
  thermalWings?: boolean;
  isGliding?: boolean;
  isDiving?: boolean;
  isWingFlapping?: boolean;
  turnRate?: number; // rad/s yaw rate for smooth corner banking
}

export interface HairSpringState {
  pitch: number;
  pitchVel: number;
  roll: number;
  rollVel: number;
  bounce: number;
  bounceVel: number;
  initialized: boolean;
  prevTime: number;
  prevYaw: number;
  prevJumpZ: number;
  prevJumpVy: number;
  prevHop: number;
  prevMoveSpeed: number;
  lastHairKey: string;
}

export interface MochiMotionState {
  walkBlend: number;
  sprintBlend: number;
  swimBlend: number;
  airBlend: number;
  glideBlend: number;
  diveBlend: number;
  turnBank: number;
  landSquash: number;
  landVel: number;
  earBounce: number;
  earBounceVel: number;
  stridePhase: number;
  prevTime: number;
  prevAirborne: boolean;
  prevJumpVy: number;
  initialized: boolean;
}

const hexColorCache = new Map<string, THREE.Color>();

// Scratch colors (zero-GC in updateMochiRig)
const _baseCol = new THREE.Color();
const _c2Col = new THREE.Color();
const _acCol = new THREE.Color();
const _hatCol = new THREE.Color();
const _patCol = new THREE.Color();
const _noseCol = new THREE.Color();
const _outCol1 = new THREE.Color();
const _outCol2 = new THREE.Color();
const _outCol3 = new THREE.Color();
const _hairCol = new THREE.Color();
const _hairTipCol = new THREE.Color();
const _hairAccCol = new THREE.Color();
const _eyewearCol = new THREE.Color();
const _jewelryCol = new THREE.Color();
const _sheenCol = new THREE.Color();
const _lipCol = new THREE.Color();
const _browCol = new THREE.Color();
const _hollowColA = new THREE.Color('#9e9ea8');
const _hollowColB = new THREE.Color('#c2c2cc');
const _hollowColC = new THREE.Color('#7a7a85');
const _plushHsl = { h: 0, s: 0, l: 0 };

function boostPlushColor(c: THREE.Color, satBoost = 0.16, lightShift = -0.025): void {
  const maxC = Math.max(c.r, c.g, c.b);
  const minC = Math.min(c.r, c.g, c.b);
  const chroma = maxC - minC;
  if (chroma < 0.08) return;
  c.getHSL(_plushHsl);
  const nextS = Math.min(1.0, _plushHsl.s + satBoost * (1 - _plushHsl.s * 0.3));
  const nextL = Math.max(0.08, Math.min(0.92, _plushHsl.l + lightShift * Math.min(1, chroma * 2.2)));
  c.setHSL(_plushHsl.h, nextS, nextL);
}

/**
 * Warm Subsurface Scattering & Soft Wrap Rim Shader for plush/skin PBR materials.
 * Uses only guaranteed Three.js r187 meshphysical.glsl.js built-ins.
 */
function applyPlushSSSShader(mat: THREE.Material, scatterStrength = 0.24): void {
  const tag = `mochi_sss_v2_${scatterStrength.toFixed(2)}`;
  mat.customProgramCacheKey = () => tag;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        vec3 sN = normalize( geometryNormal );
        vec3 sV = normalize( geometryViewDir );
        float mochiNoV = saturate( dot( sN, sV ) );
        float mochiRim = pow( 1.0 - mochiNoV, 2.15 );
        float mochiBackScatter = pow( saturate( 1.0 - mochiNoV ), 1.45 ) * saturate( 0.55 - sN.y * 0.35 );
        vec3 mochiWarmScatter = mix( diffuseColor.rgb, vec3( 1.0, 0.74, 0.8 ), 0.46 );
        vec3 mochiPeachBounce = mix( diffuseColor.rgb, vec3( 1.0, 0.84, 0.72 ), 0.38 );
        reflectedLight.indirectDiffuse += mochiWarmScatter * ( mochiRim * ${scatterStrength.toFixed(3)} + 0.045 );
        reflectedLight.indirectDiffuse += mochiPeachBounce * mochiBackScatter * ${(scatterStrength * 0.34).toFixed(3)};
        float mochiShadowLift = saturate( 1.0 - dot( reflectedLight.directDiffuse, vec3( 0.333 ) ) );
        reflectedLight.directDiffuse += mochiWarmScatter * mochiShadowLift * ${(scatterStrength * 0.5).toFixed(3)};
      }`
    );
  };
}

/**
 * Dual-lobe Kajiya-Kay-inspired silky "angel-ring" hair sheen shader.
 */
function applyHairStrandShader(mat: THREE.Material): void {
  mat.customProgramCacheKey = () => 'mochi_hair_aniso_v2';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMochiHairLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMochiHairLocal = transformed;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMochiHairLocal;')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 hN = normalize( geometryNormal );
          vec3 hV = normalize( geometryViewDir );
          float hNoV = saturate( dot( hN, hV ) );
          float hPrimaryBand = smoothstep( 0.5, 0.82, 1.0 - abs( hN.y * 1.24 - 0.22 ) );
          float hSecondaryBand = smoothstep( 0.48, 0.84, 1.0 - abs( hN.y * 1.16 + 0.08 ) );
          float hRim = pow( 1.0 - hNoV, 2.35 );
          float hFlow = 0.84 + 0.16 * sin( vMochiHairLocal.x * 52.0 + vMochiHairLocal.z * 36.0 );
          vec3 hSheenPrimary = mix( diffuseColor.rgb * 1.28 + vec3( 0.25 ), vec3( 1.0, 0.98, 1.0 ), 0.62 );
          vec3 hSheenWarm = mix( diffuseColor.rgb * 1.22, vec3( 1.0, 0.86, 0.94 ), 0.42 );
          reflectedLight.directSpecular += hSheenPrimary * hPrimaryBand * hFlow * 0.24;
          reflectedLight.directSpecular += hSheenWarm * hSecondaryBand * hFlow * 0.11;
          reflectedLight.indirectSpecular += hSheenPrimary * hRim * 0.14;
        }`
      );
  };
}

const AURA_COLOR_MAP: Record<number, number> = {
  1: 0xffd23f,
  2: 0xff6fa0,
  3: 0xffb3c7,
  4: 0xff7b4a,
  5: 0x7de0ff,
  6: 0xe0f7ff,
  7: 0xff7aa8,
  8: 0xe67e22,
  9: 0x7bd88f,
  10: 0xffb703,
  11: 0xb48cff,
};

// Shared static plush & detail materials
const STATIC_MAT = {
  pink: new THREE.MeshStandardMaterial({ color: 0xffb6c9, roughness: 0.58 }),
  pinkGloss: new THREE.MeshStandardMaterial({ color: 0xff7aa8, roughness: 0.28 }),
  white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52 }),
  cream: new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.58 }),
  antler: new THREE.MeshStandardMaterial({ color: 0x7a5748, roughness: 0.72 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.3, metalness: 0.28 }),
  beakOrange: new THREE.MeshStandardMaterial({ color: 0xff9f29, roughness: 0.36 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x7bd88f, roughness: 0.48 }),
  brown: new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.68 }),
  red: new THREE.MeshStandardMaterial({ color: 0xff6b6b, roughness: 0.5 }),
  navy: new THREE.MeshStandardMaterial({ color: 0x2b2438, roughness: 0.6 }),
  wiz: new THREE.MeshStandardMaterial({ color: 0x5a4fcf, roughness: 0.5 }),
  straw: new THREE.MeshStandardMaterial({ color: 0xf3d078, roughness: 0.7 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x7de0ff, roughness: 0.16, metalness: 0.3 }),
  lensGlass: new THREE.MeshPhysicalMaterial({
    color: 0xdff6ff,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.34,
  }),
  lensDark: new THREE.MeshPhysicalMaterial({
    color: 0x1b1628,
    roughness: 0.1,
    metalness: 0.18,
    clearcoat: 0.9,
  }),
  frameDark: new THREE.MeshStandardMaterial({ color: 0x3b2a45, roughness: 0.32, metalness: 0.45 }),
  frameGold: new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.24, metalness: 0.65 }),
  flowerPink: new THREE.MeshStandardMaterial({ color: 0xff9ebb, roughness: 0.45 }),
  cloud: new THREE.MeshStandardMaterial({ color: 0xc8ccd9, roughness: 0.75 }),
  noseDark: new THREE.MeshStandardMaterial({ color: 0x2a1d32, roughness: 0.22, metalness: 0.08 }),
  whisker: new THREE.MeshStandardMaterial({ color: 0x3b2a45, roughness: 0.5 }),
  rodCork: new THREE.MeshStandardMaterial({ color: 0xd9a773, roughness: 0.72 }),
  rodWood: new THREE.MeshStandardMaterial({ color: 0x7b4b2a, roughness: 0.52 }),
  rodTip: new THREE.MeshStandardMaterial({ color: 0xf7e7c4, roughness: 0.36 }),
  rodBrass: new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.28, metalness: 0.55 }),
  eyeWhite: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 }),
  eyeGloss: new THREE.MeshStandardMaterial({ color: 0x22162b, roughness: 0.12 }),
  eyeDark: new THREE.MeshBasicMaterial({ color: 0x3b2a45 }),
  slimeBubble: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xd8f8ff,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    transparent: true,
    opacity: 0.55,
  }),
  mothBody: new THREE.MeshStandardMaterial({
    color: 0xffeaa7,
    emissive: 0xffd23f,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  }),
  mothWing: new THREE.MeshStandardMaterial({
    color: 0xfff5c0,
    emissive: 0xffdf80,
    emissiveIntensity: 0.3,
    roughness: 0.35,
  }),
  whale: new THREE.MeshStandardMaterial({ color: 0xa8e6ff, roughness: 0.45 }),
  gloria: new THREE.MeshStandardMaterial({ color: 0xb0aec2, roughness: 0.78 }),
  gary: new THREE.MeshStandardMaterial({ color: 0x9694a4, roughness: 0.78 }),
  honeyCream: new THREE.MeshStandardMaterial({ color: 0xfff4cc, roughness: 0.62 }),
  beeYellow: new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.42 }),
  beeWing: new THREE.MeshStandardMaterial({ color: 0xe6f8ff, roughness: 0.16, transparent: true, opacity: 0.78 }),
  frogCompGreen: new THREE.MeshStandardMaterial({ color: 0x62c97a, roughness: 0.42 }),
  frogBellyGlow: new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffd166,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  }),
};

function resolveCachedColor(hex: string | undefined, fallback: string, out: THREE.Color): void {
  const key = hex || fallback;
  let c = hexColorCache.get(key);
  if (!c) {
    c = new THREE.Color();
    try {
      c.set(key);
    } catch {
      c.set(fallback);
    }
    if (hexColorCache.size > 160) hexColorCache.clear();
    hexColorCache.set(key, c);
  }
  out.copy(c);
}

export { getSoftShadowTexture };

export function disposeSharedMochiTextures(): void {
  disposeAllMochiTextures();
}

export interface MochiRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoMesh: THREE.Mesh;
  bellyMesh: THREE.Mesh;
  headGroup: THREE.Group;
  headMesh: THREE.Mesh;
  faceMesh: THREE.Mesh;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftSleeveGroup: THREE.Group;
  rightSleeveGroup: THREE.Group;
  tailGroup: THREE.Group;
  backGroup: THREE.Group;
  speciesGroup: THREE.Group;
  earGroup: THREE.Group;
  outfitGroup: THREE.Group;
  hairGroup: THREE.Group;
  hairAccGroup: THREE.Group;
  eyewearGroup: THREE.Group;
  neckAccGroup: THREE.Group;
  hatGroup: THREE.Group;
  leftShoeGroup: THREE.Group;
  rightShoeGroup: THREE.Group;
  shadowMesh: THREE.Mesh;
  highlightRing: THREE.Mesh;
  auraGroup: THREE.Group;
  auraOrbs: THREE.Mesh[];
  mainMat: THREE.MeshPhysicalMaterial;
  headMat: THREE.MeshPhysicalMaterial;
  bellyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  hatMat: THREE.MeshStandardMaterial;
  hatShadeMat: THREE.MeshStandardMaterial;
  patMat: THREE.MeshStandardMaterial;
  noseMat: THREE.MeshStandardMaterial;
  outfitSoftMat: THREE.MeshStandardMaterial;
  outfitMat1: THREE.MeshStandardMaterial;
  outfitMat2: THREE.MeshStandardMaterial;
  outfitMat3: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshPhysicalMaterial;
  hairShadeMat: THREE.MeshPhysicalMaterial;
  hairTipMat: THREE.MeshPhysicalMaterial;
  hairAccMat: THREE.MeshStandardMaterial;
  eyewearMat: THREE.MeshStandardMaterial;
  eyewearTintMat: THREE.MeshPhysicalMaterial;
  jewelryMat: THREE.MeshStandardMaterial;
  darkMat: THREE.MeshStandardMaterial;
  faceMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  // Pooled True 3D Multi-Layered Facial Assembly (zero per-frame GC!)
  faceFeaturesGroup: THREE.Group;
  eyeGroupL: THREE.Group;
  eyeGroupR: THREE.Group;
  eyeIrisL: THREE.Mesh;
  eyeIrisR: THREE.Mesh;
  eyeCorneaL: THREE.Mesh;
  eyeCorneaR: THREE.Mesh;
  eyeLidTopL: THREE.Mesh;
  eyeLidTopR: THREE.Mesh;
  eyeLidBotL: THREE.Mesh;
  eyeLidBotR: THREE.Mesh;
  eyeLashArcL: THREE.Mesh;
  eyeLashArcR: THREE.Mesh;
  eyeLashWingL1: THREE.Mesh;
  eyeLashWingL2: THREE.Mesh;
  eyeLashWingR1: THREE.Mesh;
  eyeLashWingR2: THREE.Mesh;
  eyeClosedArcL: THREE.Mesh;
  eyeClosedArcR: THREE.Mesh;
  browGroupL: THREE.Group;
  browGroupR: THREE.Group;
  browArcL: THREE.Mesh;
  browArcR: THREE.Mesh;
  browFluffL: THREE.Mesh;
  browFluffR: THREE.Mesh;
  mouthGroup: THREE.Group;
  mouthSmileMesh: THREE.Mesh;
  mouthCatWMesh: THREE.Mesh;
  mouthOpenCupMesh: THREE.Mesh;
  mouthTongueMesh: THREE.Mesh;
  mouthFangMesh: THREE.Mesh;
  lipCushionUpper: THREE.Mesh;
  lipCushionLower: THREE.Mesh;
  scleraMat: THREE.MeshStandardMaterial;
  corneaMat: THREE.MeshPhysicalMaterial;
  irisMatL: THREE.MeshStandardMaterial;
  irisMatR: THREE.MeshStandardMaterial;
  lidMat: THREE.MeshPhysicalMaterial;
  lashMat: THREE.MeshStandardMaterial;
  browMat: THREE.MeshStandardMaterial;
  lipMat: THREE.MeshPhysicalMaterial;
  mouthInnerMat: THREE.MeshStandardMaterial;
  tongueMat: THREE.MeshStandardMaterial;
  outfitCapeMesh?: THREE.Mesh;
  outfitTailMesh?: THREE.Mesh;
  outfitWingL?: THREE.Group;
  outfitWingR?: THREE.Group;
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
  hairSpring: HairSpringState;
  motionState: MochiMotionState;
  wingL?: THREE.Group;
  wingR?: THREE.Group;
  flightWingsGroup?: THREE.Group;
  flightWingL?: THREE.Group;
  flightWingR?: THREE.Group;
  flightWingMat?: THREE.MeshStandardMaterial;
  fishingRodGroup?: THREE.Group;
  fishingRodBasePivot?: THREE.Group;
  fishingRodMidPivot?: THREE.Group;
  fishingRodTipPivot?: THREE.Group;
  fishingRodTipMarker?: THREE.Object3D;
  fishingReelHandle?: THREE.Group;
  propBookGroup?: THREE.Group;
  propBrushGroup?: THREE.Group;
  propPaletteGroup?: THREE.Group;
  propCanGroup?: THREE.Group;
  propCupGroup?: THREE.Group;
  propPokerGroup?: THREE.Group;
  propTreatGroup?: THREE.Group;
  frogLids?: THREE.Mesh[];
  torsoBaseScale: [number, number, number];
  bellyBaseScale: [number, number, number];
  footBaseScale: [number, number, number];
  armBaseScale: [number, number, number];
  armBaseX: number;
  lastSpecKey: string;
  lastHatKey: string;
  lastHairKey: string;
  lastHairAccKey: string;
  lastEyewearKey: string;
  lastNeckAccKey: string;
  lastOutKey: string;
  lastFaceKey: string;
  lastIrisLKey: string;
  lastIrisRKey: string;
  lastBodyTexKey: string;
  lastHeadTexKey: string;
  lastBellyTexKey: string;
  lastCoatFinish: string;
}

export function disposeMochiRig(rig: MochiRig): void {
  const mats: (THREE.Material | undefined)[] = [
    rig.mainMat,
    rig.headMat,
    rig.bellyMat,
    rig.accentMat,
    rig.hatMat,
    rig.hatShadeMat,
    rig.patMat,
    rig.noseMat,
    rig.outfitSoftMat,
    rig.outfitMat1,
    rig.outfitMat2,
    rig.outfitMat3,
    rig.hairMat,
    rig.hairShadeMat,
    rig.hairTipMat,
    rig.hairAccMat,
    rig.eyewearMat,
    rig.eyewearTintMat,
    rig.jewelryMat,
    rig.darkMat,
    rig.faceMat,
    rig.shadowMat,
    rig.scleraMat,
    rig.corneaMat,
    rig.irisMatL,
    rig.irisMatR,
    rig.lidMat,
    rig.lashMat,
    rig.browMat,
    rig.lipMat,
    rig.mouthInnerMat,
    rig.tongueMat,
    rig.flightWingMat,
    rig.highlightRing.material as THREE.Material,
    ...rig.auraOrbs.map((o) => o.material as THREE.Material),
  ];
  for (const m of mats) m?.dispose();
}

export function createMochiRig(): MochiRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const plushSurface = getFurSurfaceMaps('plush');
  const hairMaps = getHairSurfaceMaps();

  const mainMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    bumpMap: plushSurface.bumpMap,
    bumpScale: 0.004,
    roughnessMap: plushSurface.roughnessMap,
    roughness: 0.56,
    metalness: 0.01,
    sheen: 0.44,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xfff4f8),
  });
  const headMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    bumpMap: plushSurface.bumpMap,
    bumpScale: 0.004,
    roughnessMap: plushSurface.roughnessMap,
    roughness: 0.56,
    metalness: 0.01,
    sheen: 0.44,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xfff4f8),
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xffeef4,
    bumpMap: plushSurface.bumpMap,
    bumpScale: 0.003,
    roughness: 0.58,
    metalness: 0.0,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xff7aa8,
    roughness: 0.44,
    metalness: 0.04,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0xff7aa8,
    roughness: 0.48,
    metalness: 0.03,
  });
  const hatShadeMat = new THREE.MeshStandardMaterial({
    color: 0xd95f89,
    roughness: 0.54,
    metalness: 0.03,
  });
  const patMat = new THREE.MeshStandardMaterial({
    color: 0xd984a0,
    roughness: 0.54,
    metalness: 0.02,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xff7aa8,
    roughness: 0.26,
    metalness: 0.04,
  });
  const outfitSoftMat = new THREE.MeshStandardMaterial({
    color: 0xffb3cc,
    roughness: 0.56,
    metalness: 0.02,
  });
  const outfitMat1 = new THREE.MeshStandardMaterial({
    color: 0xff7aa8,
    roughness: 0.62,
    metalness: 0.02,
  });
  const outfitMat2 = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.02,
  });
  const outfitMat3 = new THREE.MeshStandardMaterial({
    color: 0x5c4338,
    roughness: 0.54,
    metalness: 0.05,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x6e473b,
    map: hairMaps.map,
    bumpMap: hairMaps.bumpMap,
    bumpScale: 0.004,
    roughnessMap: hairMaps.roughnessMap,
    roughness: 0.5,
    metalness: 0.02,
    sheen: 0.35,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0xfff5fa),
  });
  const hairShadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x55352c,
    map: hairMaps.map,
    bumpMap: hairMaps.bumpMap,
    bumpScale: 0.004,
    roughnessMap: hairMaps.roughnessMap,
    roughness: 0.54,
    metalness: 0.02,
    sheen: 0.28,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0xf6eaf2),
  });
  const hairTipMat = new THREE.MeshPhysicalMaterial({
    color: 0xff8fb8,
    map: hairMaps.map,
    bumpMap: hairMaps.bumpMap,
    bumpScale: 0.004,
    roughnessMap: hairMaps.roughnessMap,
    roughness: 0.46,
    metalness: 0.03,
    sheen: 0.4,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color(0xfff5fa),
  });
  const hairAccMat = new THREE.MeshStandardMaterial({
    color: 0xff7aa8,
    roughness: 0.36,
    metalness: 0.12,
  });
  const eyewearMat = new THREE.MeshStandardMaterial({
    color: 0x2d243b,
    roughness: 0.26,
    metalness: 0.48,
  });
  const eyewearTintMat = new THREE.MeshPhysicalMaterial({
    color: 0xff7aa8,
    roughness: 0.08,
    metalness: 0.14,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.72,
  });
  const jewelryMat = new THREE.MeshStandardMaterial({
    color: 0xffd23f,
    roughness: 0.22,
    metalness: 0.65,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0xd984a0,
    bumpMap: plushSurface.bumpMap,
    bumpScale: 0.003,
    roughness: 0.56,
    metalness: 0.02,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.0,
    transparent: true,
    alphaTest: 0.01,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyPlushSSSShader(mainMat, 0.22);
  applyPlushSSSShader(headMat, 0.24);
  applyPlushSSSShader(bellyMat, 0.16);
  applyHairStrandShader(hairMat);
  applyHairStrandShader(hairShadeMat);
  applyHairStrandShader(hairTipMat);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: getSoftShadowTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  // Pooled 3D Facial Feature Materials
  const scleraMat = new THREE.MeshStandardMaterial({
    color: 0xfffdfd,
    roughness: 0.22,
    metalness: 0.0,
  });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const irisMatL = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.02,
    transparent: true,
    alphaTest: 0.05,
  });
  const irisMatR = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.02,
    transparent: true,
    alphaTest: 0.05,
  });
  const lidMat = new THREE.MeshPhysicalMaterial({
    color: 0xffb3c7,
    bumpMap: plushSurface.bumpMap,
    bumpScale: 0.003,
    roughness: 0.52,
    sheen: 0.38,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xfff4f8),
  });
  applyPlushSSSShader(lidMat, 0.22);
  const lashMat = new THREE.MeshStandardMaterial({
    color: 0x241630,
    roughness: 0.34,
    metalness: 0.04,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: 0x523438,
    roughness: 0.56,
    metalness: 0.02,
  });
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: 0xff5e95,
    roughness: 0.2,
    metalness: 0.02,
    clearcoat: 0.82,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0.88,
  });
  const mouthInnerMat = new THREE.MeshStandardMaterial({
    color: 0x992845,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: 0xff7da9,
    roughness: 0.26,
    clearcoat: 0.55,
  });

  const shadowMesh = new THREE.Mesh(GEO.shadow, shadowMat);
  shadowMesh.position.y = 0.02;
  root.add(shadowMesh);

  const highlightRing = new THREE.Mesh(
    GEO.ring,
    new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  highlightRing.position.y = 0.03;
  highlightRing.visible = false;
  root.add(highlightRing);

  const torsoMesh = new THREE.Mesh(GEO.torso, mainMat);
  torsoMesh.position.y = 0.37;
  torsoMesh.scale.set(1.06, 0.94, 0.96);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyPivot.add(torsoMesh);

  const bellyMesh = new THREE.Mesh(GEO.belly, bellyMat);
  bellyMesh.position.set(0, 0.34, 0.155);
  bellyMesh.scale.set(0.92, 0.84, 0.68);
  bodyPivot.add(bellyMesh);

  const leftLeg = new THREE.Mesh(GEO.leg, mainMat);
  leftLeg.position.set(-0.145, 0.165, 0.02);
  leftLeg.castShadow = true;
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Mesh(GEO.leg, mainMat);
  rightLeg.position.set(0.145, 0.165, 0.02);
  rightLeg.castShadow = true;
  bodyPivot.add(rightLeg);

  const leftFoot = new THREE.Mesh(GEO.foot, mainMat);
  leftFoot.position.set(-0.145, 0.086, 0.04);
  leftFoot.scale.set(1, 0.72, 1.32);
  leftFoot.castShadow = true;
  bodyPivot.add(leftFoot);

  const rightFoot = new THREE.Mesh(GEO.foot, mainMat);
  rightFoot.position.set(0.145, 0.086, 0.04);
  rightFoot.scale.set(1, 0.72, 1.32);
  rightFoot.castShadow = true;
  bodyPivot.add(rightFoot);

  // Anatomical Shoulder Pivots so arms swing smoothly around shoulder sockets!
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.282, 0.485, 0.02);
  leftArmPivot.rotation.z = -0.34;
  bodyPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.282, 0.485, 0.02);
  rightArmPivot.rotation.z = 0.34;
  bodyPivot.add(rightArmPivot);

  const leftArm = new THREE.Mesh(GEO.arm, mainMat);
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);

  const rightArm = new THREE.Mesh(GEO.arm, mainMat);
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);

  const leftSleeveGroup = new THREE.Group();
  leftArmPivot.add(leftSleeveGroup);

  const rightSleeveGroup = new THREE.Group();
  rightArmPivot.add(rightSleeveGroup);

  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.24, -0.27);
  bodyPivot.add(tailGroup);

  const backGroup = new THREE.Group();
  bodyPivot.add(backGroup);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.875;
  bodyPivot.add(headGroup);

  const headMesh = new THREE.Mesh(GEO.head, headMat);
  headMesh.scale.set(1.08, 0.98, 1.0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  const faceMesh = new THREE.Mesh(GEO.facePlane, faceMat);
  faceMesh.scale.set(1.08, 0.98, 1.0);
  headGroup.add(faceMesh);

  // Pooled True 3D Multi-Layered Face Assembly (eyes, irises, corneas, blinking lids, lashes, brows, 3D lips/mouth)
  const faceFeaturesGroup = new THREE.Group();
  headGroup.add(faceFeaturesGroup);

  const buildEyeSide = (k: -1 | 1, irisMaterial: THREE.MeshStandardMaterial) => {
    const grp = new THREE.Group();
    grp.position.set(k * 0.114, -0.004, 0.356);
    grp.rotation.y = k * 0.22;

    const sclera = new THREE.Mesh(GEO.eyeSclera, scleraMat);
    grp.add(sclera);

    const iris = new THREE.Mesh(GEO.eyeIris, irisMaterial);
    iris.position.set(-k * 0.002, 0.001, 0.0365);
    grp.add(iris);

    const cornea = new THREE.Mesh(GEO.eyeCornea, corneaMat);
    cornea.position.set(0, 0, 0.002);
    grp.add(cornea);

    const lidTop = new THREE.Mesh(GEO.eyeUpperLid, lidMat);
    lidTop.rotation.x = -0.68;
    grp.add(lidTop);

    const lidBot = new THREE.Mesh(GEO.eyeLowerLid, lidMat);
    lidBot.rotation.x = 0.18;
    grp.add(lidBot);

    const lashArc = new THREE.Mesh(GEO.eyeLashArc, lashMat);
    grp.add(lashArc);

    const wing1 = new THREE.Mesh(GEO.eyeLashWing, lashMat);
    wing1.position.set(k * 0.064, 0.018, 0.022);
    wing1.rotation.set(-0.2, -k * 0.1, -k * 0.88);
    wing1.scale.set(1.0, 1.0, 0.9);
    grp.add(wing1);

    const wing2 = new THREE.Mesh(GEO.eyeLashWing, lashMat);
    wing2.position.set(k * 0.068, 0.002, 0.018);
    wing2.rotation.set(-0.16, -k * 0.12, -k * 1.12);
    wing2.scale.set(0.84, 0.78, 0.85);
    grp.add(wing2);

    const closedArc = new THREE.Mesh(GEO.mouthSmileArc, lashMat);
    closedArc.position.set(0, -0.004, 0.049);
    closedArc.scale.set(1.22, 1.25, 0.9);
    closedArc.visible = false;
    grp.add(closedArc);

    faceFeaturesGroup.add(grp);
    return { grp, iris, cornea, lidTop, lidBot, lashArc, wing1, wing2, closedArc };
  };

  const eyeL = buildEyeSide(-1, irisMatL);
  const eyeR = buildEyeSide(1, irisMatR);

  const buildBrowSide = (k: -1 | 1) => {
    const grp = new THREE.Group();
    grp.position.set(k * 0.114, 0.084, 0.398);
    grp.rotation.y = k * 0.22;
    const arc = new THREE.Mesh(GEO.browArc, browMat);
    grp.add(arc);
    const fluff = new THREE.Mesh(GEO.browArc, browMat);
    fluff.position.set(k * 0.008, 0.009, 0.002);
    fluff.rotation.z = -k * 0.12;
    fluff.scale.set(0.72, 0.85, 0.85);
    fluff.visible = false;
    grp.add(fluff);
    faceFeaturesGroup.add(grp);
    return { grp, arc, fluff };
  };

  const browL = buildBrowSide(-1);
  const browR = buildBrowSide(1);

  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.076, 0.394);
  faceFeaturesGroup.add(mouthGroup);

  const lipCushionUpper = new THREE.Mesh(GEO.lipCushion, lipMat);
  lipCushionUpper.position.set(0, 0.004, -0.004);
  lipCushionUpper.scale.set(1.0, 0.82, 0.88);
  lipCushionUpper.visible = false;
  mouthGroup.add(lipCushionUpper);

  const lipCushionLower = new THREE.Mesh(GEO.lipCushion, lipMat);
  lipCushionLower.position.set(0, -0.011, -0.003);
  lipCushionLower.scale.set(0.92, 0.95, 0.92);
  lipCushionLower.visible = false;
  mouthGroup.add(lipCushionLower);

  const mouthSmileMesh = new THREE.Mesh(GEO.mouthSmileArc, lashMat);
  mouthGroup.add(mouthSmileMesh);

  const mouthCatWMesh = new THREE.Mesh(GEO.mouthCatW, lashMat);
  mouthCatWMesh.visible = false;
  mouthGroup.add(mouthCatWMesh);

  const mouthOpenCupMesh = new THREE.Mesh(GEO.mouthOpenCup, mouthInnerMat);
  mouthOpenCupMesh.position.set(0, -0.005, -0.01);
  mouthOpenCupMesh.rotation.x = Math.PI * 0.5;
  mouthOpenCupMesh.scale.set(1.05, 0.95, 0.88);
  mouthOpenCupMesh.visible = false;
  mouthGroup.add(mouthOpenCupMesh);

  const mouthTongueMesh = new THREE.Mesh(GEO.lipCushion, tongueMat);
  mouthTongueMesh.position.set(0, -0.016, 0.01);
  mouthTongueMesh.rotation.x = 0.35;
  mouthTongueMesh.scale.set(0.55, 0.65, 0.72);
  mouthTongueMesh.visible = false;
  mouthGroup.add(mouthTongueMesh);

  const mouthFangMesh = new THREE.Mesh(GEO.earInnerCone, STATIC_MAT.white);
  mouthFangMesh.position.set(0.025, -0.014, 0.005);
  mouthFangMesh.rotation.x = Math.PI;
  mouthFangMesh.scale.set(0.11, 0.16, 0.09);
  mouthFangMesh.visible = false;
  mouthGroup.add(mouthFangMesh);

  const speciesGroup = new THREE.Group();
  headGroup.add(speciesGroup);

  const earGroup = new THREE.Group();
  headGroup.add(earGroup);

  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  const hairAccGroup = new THREE.Group();
  headGroup.add(hairAccGroup);

  const eyewearGroup = new THREE.Group();
  headGroup.add(eyewearGroup);

  const outfitGroup = new THREE.Group();
  bodyPivot.add(outfitGroup);

  const neckAccGroup = new THREE.Group();
  bodyPivot.add(neckAccGroup);

  const leftShoeGroup = new THREE.Group();
  leftShoeGroup.position.copy(leftFoot.position);
  bodyPivot.add(leftShoeGroup);

  const rightShoeGroup = new THREE.Group();
  rightShoeGroup.position.copy(rightFoot.position);
  bodyPivot.add(rightShoeGroup);

  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.39, 0);
  headGroup.add(hatGroup);

  const auraGroup = new THREE.Group();
  bodyPivot.add(auraGroup);
  const auraOrbs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(
      GEO.orb,
      new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9 })
    );
    m.scale.setScalar(0.65);
    m.visible = false;
    auraGroup.add(m);
    auraOrbs.push(m);
  }

  const flightWingsGroup = new THREE.Group();
  flightWingsGroup.position.set(0, 0.38, -0.34);
  flightWingsGroup.visible = false;
  const flightWingMat = new THREE.MeshStandardMaterial({
    color: 0xf4fbff,
    emissive: 0x8fd5ff,
    emissiveIntensity: 0.48,
    roughness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const flightWingL = new THREE.Group();
  const flightWingR = new THREE.Group();
  flightWingL.position.set(-0.14, 0, 0);
  flightWingR.position.set(0.14, 0, 0);
  for (const [wg, k] of [
    [flightWingL, -1],
    [flightWingR, 1],
  ] as const) {
    const primary = new THREE.Mesh(GEO.wingPetal, flightWingMat);
    primary.position.set(k * 0.34, 0.16, -0.04);
    primary.rotation.set(0.18, k * 0.28, -k * 0.36);
    primary.scale.set(2.1, 1.15, 0.24);
    wg.add(primary);
    const mid = new THREE.Mesh(GEO.wingPetal, flightWingMat);
    mid.position.set(k * 0.28, 0.02, -0.06);
    mid.rotation.set(0.14, k * 0.25, -k * 0.12);
    mid.scale.set(1.75, 0.95, 0.22);
    wg.add(mid);
    const low = new THREE.Mesh(GEO.wingPetal, flightWingMat);
    low.position.set(k * 0.2, -0.1, -0.05);
    low.rotation.set(0.1, k * 0.2, k * 0.24);
    low.scale.set(1.3, 0.72, 0.2);
    wg.add(low);
    const tuft = new THREE.Mesh(GEO.pom, flightWingMat);
    tuft.position.set(k * 0.1, 0.06, 0.01);
    tuft.scale.set(1.15, 0.95, 0.85);
    wg.add(tuft);
    flightWingsGroup.add(wg);
  }
  bodyPivot.add(flightWingsGroup);

  // Segmented 3D Fishing Rod (hidden unless fishing pose active)
  const fishingRodGroup = new THREE.Group();
  fishingRodGroup.position.set(0.11, 0.34, 0.27);
  fishingRodGroup.visible = false;
  const fishingRodBasePivot = new THREE.Group();
  fishingRodGroup.add(fishingRodBasePivot);

  const gripMesh = new THREE.Mesh(GEO.rodGrip, STATIC_MAT.rodCork);
  gripMesh.position.set(0, 0, 0.04);
  fishingRodBasePivot.add(gripMesh);

  const reelBody = new THREE.Mesh(GEO.rodReelBody, STATIC_MAT.rodBrass);
  reelBody.position.set(0.036, 0.035, 0.14);
  fishingRodBasePivot.add(reelBody);

  const fishingReelHandle = new THREE.Group();
  fishingReelHandle.position.set(0.068, 0.035, 0.14);
  const crankArm = new THREE.Mesh(GEO.rodReelCrank, STATIC_MAT.rodBrass);
  crankArm.position.set(0, 0.036, 0);
  const crankKnob = new THREE.Mesh(GEO.rodReelKnob, STATIC_MAT.rodWood);
  crankKnob.position.set(0.015, 0.072, 0);
  fishingReelHandle.add(crankArm, crankKnob);
  fishingRodBasePivot.add(fishingReelHandle);

  const baseShaft = new THREE.Mesh(GEO.rodShaftBase, STATIC_MAT.rodWood);
  baseShaft.position.set(0, 0, 0.48);
  fishingRodBasePivot.add(baseShaft);

  const guide1 = new THREE.Mesh(GEO.rodGuide, STATIC_MAT.rodBrass);
  guide1.position.set(0, -0.02, 0.78);
  fishingRodBasePivot.add(guide1);

  const fishingRodMidPivot = new THREE.Group();
  fishingRodMidPivot.position.set(0, 0, 0.8);
  fishingRodBasePivot.add(fishingRodMidPivot);

  const midShaft = new THREE.Mesh(GEO.rodShaftMid, STATIC_MAT.rodWood);
  midShaft.position.set(0, 0, 0.29);
  fishingRodMidPivot.add(midShaft);

  const guide2 = new THREE.Mesh(GEO.rodGuide, STATIC_MAT.rodBrass);
  guide2.position.set(0, -0.016, 0.56);
  guide2.scale.setScalar(0.8);
  fishingRodMidPivot.add(guide2);

  const fishingRodTipPivot = new THREE.Group();
  fishingRodTipPivot.position.set(0, 0, 0.58);
  fishingRodMidPivot.add(fishingRodTipPivot);

  const tipShaft = new THREE.Mesh(GEO.rodShaftTip, STATIC_MAT.rodTip);
  tipShaft.position.set(0, 0, 0.27);
  fishingRodTipPivot.add(tipShaft);

  const tipEyelet = new THREE.Mesh(GEO.rodGuide, STATIC_MAT.rodBrass);
  tipEyelet.position.set(0, -0.012, 0.54);
  tipEyelet.scale.setScalar(0.62);
  fishingRodTipPivot.add(tipEyelet);

  const fishingRodTipMarker = new THREE.Object3D();
  fishingRodTipMarker.position.set(0, -0.015, 0.545);
  fishingRodTipPivot.add(fishingRodTipMarker);

  bodyPivot.add(fishingRodGroup);

  // Pooled 3D Handheld House Props (toggled via .visible — zero GC allocation at runtime!)
  const propBookGroup = new THREE.Group();
  propBookGroup.position.set(0, 0.41, 0.34);
  propBookGroup.rotation.x = -0.42;
  propBookGroup.visible = false;
  const bookCoverL = new THREE.Mesh(GEO.propBookCover, STATIC_MAT.wiz);
  bookCoverL.position.set(-0.082, 0, 0);
  bookCoverL.rotation.y = 0.28;
  const bookCoverR = new THREE.Mesh(GEO.propBookCover, STATIC_MAT.wiz);
  bookCoverR.position.set(0.082, 0, 0);
  bookCoverR.rotation.y = -0.28;
  const bookPageL = new THREE.Mesh(GEO.propBookPage, STATIC_MAT.cream);
  bookPageL.position.set(-0.078, 0.008, 0.014);
  bookPageL.rotation.y = 0.28;
  const bookPageR = new THREE.Mesh(GEO.propBookPage, STATIC_MAT.cream);
  bookPageR.position.set(0.078, 0.008, 0.014);
  bookPageR.rotation.y = -0.28;
  propBookGroup.add(bookCoverL, bookCoverR, bookPageL, bookPageR);
  bodyPivot.add(propBookGroup);

  const propBrushGroup = new THREE.Group();
  propBrushGroup.position.set(0, -0.21, 0.06);
  propBrushGroup.visible = false;
  const brushHandle = new THREE.Mesh(GEO.propBrushHandle, STATIC_MAT.rodWood);
  brushHandle.position.set(0, 0, 0.08);
  const brushTip = new THREE.Mesh(GEO.propBrushTip, STATIC_MAT.flowerPink);
  brushTip.position.set(0, 0, 0.24);
  propBrushGroup.add(brushHandle, brushTip);
  rightArmPivot.add(propBrushGroup);

  const propPaletteGroup = new THREE.Group();
  propPaletteGroup.position.set(0, -0.2, 0.08);
  propPaletteGroup.rotation.set(0.28, 0, 0);
  propPaletteGroup.visible = false;
  const paletteBoard = new THREE.Mesh(GEO.propPaletteDisc, STATIC_MAT.rodCork);
  const dab1 = new THREE.Mesh(GEO.propPaletteDab, STATIC_MAT.red);
  dab1.position.set(-0.06, 0.018, -0.04);
  const dab2 = new THREE.Mesh(GEO.propPaletteDab, STATIC_MAT.gold);
  dab2.position.set(0.06, 0.018, -0.04);
  const dab3 = new THREE.Mesh(GEO.propPaletteDab, STATIC_MAT.glass);
  dab3.position.set(0.02, 0.018, 0.06);
  propPaletteGroup.add(paletteBoard, dab1, dab2, dab3);
  leftArmPivot.add(propPaletteGroup);

  const propCanGroup = new THREE.Group();
  propCanGroup.position.set(0.02, -0.22, 0.14);
  propCanGroup.visible = false;
  const canBody = new THREE.Mesh(GEO.propCanBody, STATIC_MAT.rodBrass);
  const canSpout = new THREE.Mesh(GEO.propCanSpout, STATIC_MAT.rodBrass);
  canSpout.position.set(0, 0.04, 0.13);
  canSpout.rotation.x = 0.85;
  const canHandle = new THREE.Mesh(GEO.propCanHandle, STATIC_MAT.rodBrass);
  canHandle.position.set(0, 0.08, -0.04);
  canHandle.rotation.y = Math.PI / 2;
  propCanGroup.add(canBody, canSpout, canHandle);
  rightArmPivot.add(propCanGroup);

  const propCupGroup = new THREE.Group();
  propCupGroup.position.set(0, -0.21, 0.08);
  propCupGroup.visible = false;
  const cupOuter = new THREE.Mesh(GEO.propCupBody, STATIC_MAT.leaf);
  const cupRim = new THREE.Mesh(GEO.propPaletteDab, STATIC_MAT.cream);
  cupRim.scale.set(2.2, 0.4, 2.2);
  cupRim.position.y = 0.042;
  propCupGroup.add(cupOuter, cupRim);
  rightArmPivot.add(propCupGroup);

  const propPokerGroup = new THREE.Group();
  propPokerGroup.position.set(0, -0.21, 0.08);
  propPokerGroup.visible = false;
  const pokerShaft = new THREE.Mesh(GEO.propPokerShaft, STATIC_MAT.frameGold);
  pokerShaft.position.set(0, 0, 0.22);
  const pokerTip = new THREE.Mesh(GEO.rodGuide, STATIC_MAT.frameDark);
  pokerTip.position.set(0, 0, 0.45);
  propPokerGroup.add(pokerShaft, pokerTip);
  rightArmPivot.add(propPokerGroup);

  const propTreatGroup = new THREE.Group();
  propTreatGroup.position.set(0, -0.21, 0.08);
  propTreatGroup.visible = false;
  const treatCup = new THREE.Mesh(GEO.propCupBody, STATIC_MAT.cream);
  treatCup.scale.set(0.85, 0.85, 0.85);
  const treatBerry = new THREE.Mesh(GEO.propTreatBerry, STATIC_MAT.red);
  treatBerry.position.y = 0.055;
  propTreatGroup.add(treatCup, treatBerry);
  rightArmPivot.add(propTreatGroup);

  return {
    root,
    bodyPivot,
    torsoMesh,
    bellyMesh,
    headGroup,
    headMesh,
    faceMesh,
    leftFoot,
    rightFoot,
    leftLeg,
    rightLeg,
    leftArmPivot,
    rightArmPivot,
    leftArm,
    rightArm,
    leftSleeveGroup,
    rightSleeveGroup,
    tailGroup,
    backGroup,
    speciesGroup,
    earGroup,
    outfitGroup,
    hairGroup,
    hairAccGroup,
    eyewearGroup,
    neckAccGroup,
    hatGroup,
    leftShoeGroup,
    rightShoeGroup,
    shadowMesh,
    highlightRing,
    auraGroup,
    auraOrbs,
    mainMat,
    headMat,
    bellyMat,
    accentMat,
    hatMat,
    hatShadeMat,
    patMat,
    noseMat,
    outfitSoftMat,
    outfitMat1,
    outfitMat2,
    outfitMat3,
    hairMat,
    hairShadeMat,
    hairTipMat,
    hairAccMat,
    eyewearMat,
    eyewearTintMat,
    jewelryMat,
    darkMat,
    faceMat,
    shadowMat,
    faceFeaturesGroup,
    eyeGroupL: eyeL.grp,
    eyeGroupR: eyeR.grp,
    eyeIrisL: eyeL.iris,
    eyeIrisR: eyeR.iris,
    eyeCorneaL: eyeL.cornea,
    eyeCorneaR: eyeR.cornea,
    eyeLidTopL: eyeL.lidTop,
    eyeLidTopR: eyeR.lidTop,
    eyeLidBotL: eyeL.lidBot,
    eyeLidBotR: eyeR.lidBot,
    eyeLashArcL: eyeL.lashArc,
    eyeLashArcR: eyeR.lashArc,
    eyeLashWingL1: eyeL.wing1,
    eyeLashWingL2: eyeL.wing2,
    eyeLashWingR1: eyeR.wing1,
    eyeLashWingR2: eyeR.wing2,
    eyeClosedArcL: eyeL.closedArc,
    eyeClosedArcR: eyeR.closedArc,
    browGroupL: browL.grp,
    browGroupR: browR.grp,
    browArcL: browL.arc,
    browArcR: browR.arc,
    browFluffL: browL.fluff,
    browFluffR: browR.fluff,
    mouthGroup,
    mouthSmileMesh,
    mouthCatWMesh,
    mouthOpenCupMesh,
    mouthTongueMesh,
    mouthFangMesh,
    lipCushionUpper,
    lipCushionLower,
    scleraMat,
    corneaMat,
    irisMatL,
    irisMatR,
    lidMat,
    lashMat,
    browMat,
    lipMat,
    mouthInnerMat,
    tongueMat,
    outfitCapeMesh: undefined,
    outfitTailMesh: undefined,
    outfitWingL: undefined,
    outfitWingR: undefined,
    hairTailL: undefined,
    hairTailR: undefined,
    hairTailBack: undefined,
    hairSideL: undefined,
    hairSideR: undefined,
    hairBunL: undefined,
    hairBunR: undefined,
    hairCrest: undefined,
    hairBackAmp: 1,
    hairTailAmp: 1,
    hairHasDomeHat: false,
    hairHasCapHat: false,
    hairSpring: {
      pitch: 0,
      pitchVel: 0,
      roll: 0,
      rollVel: 0,
      bounce: 0,
      bounceVel: 0,
      initialized: false,
      prevTime: 0,
      prevYaw: 0,
      prevJumpZ: 0,
      prevJumpVy: 0,
      prevHop: 0,
      prevMoveSpeed: 0,
      lastHairKey: '',
    },
    motionState: {
      walkBlend: 0,
      sprintBlend: 0,
      swimBlend: 0,
      airBlend: 0,
      glideBlend: 0,
      diveBlend: 0,
      turnBank: 0,
      landSquash: 0,
      landVel: 0,
      earBounce: 0,
      earBounceVel: 0,
      stridePhase: 0,
      prevTime: 0,
      prevAirborne: false,
      prevJumpVy: 0,
      initialized: false,
    },
    wingL: undefined,
    wingR: undefined,
    flightWingsGroup,
    flightWingL,
    flightWingR,
    flightWingMat,
    fishingRodGroup,
    fishingRodBasePivot,
    fishingRodMidPivot,
    fishingRodTipPivot,
    fishingRodTipMarker,
    fishingReelHandle,
    propBookGroup,
    propBrushGroup,
    propPaletteGroup,
    propCanGroup,
    propCupGroup,
    propPokerGroup,
    propTreatGroup,
    frogLids: undefined,
    torsoBaseScale: [1.06, 0.94, 0.96],
    bellyBaseScale: [0.95, 0.86, 0.72],
    footBaseScale: [1, 0.72, 1.32],
    armBaseScale: [1, 1, 1],
    armBaseX: 0.282,
    lastSpecKey: '',
    lastHatKey: '',
    lastHairKey: '',
    lastHairAccKey: '',
    lastEyewearKey: '',
    lastNeckAccKey: '',
    lastOutKey: '',
    lastFaceKey: '',
    lastIrisLKey: '',
    lastIrisRKey: '',
    lastBodyTexKey: '',
    lastHeadTexKey: '',
    lastBellyTexKey: '',
    lastCoatFinish: '',
  };
}

function clearGroup(g: THREE.Object3D): void {
  while (g.children.length > 0) {
    g.remove(g.children[0]);
  }
}

/**
 * Rebuilds authentic 3D species anatomy across all 12 Mochi animal species:
 * sculpted muzzles, noses, dual-part 3D beaks, top frog eyeballs, feathered gills,
 * antlers, swept dragon/owl wings, flippers, webbed feet, curved tails, and 3D eyewear.
 */
function rebuildSpeciesParts(rig: MochiRig, sp: string, pat: number): void {
  clearGroup(rig.speciesGroup);
  clearGroup(rig.earGroup);
  clearGroup(rig.tailGroup);
  clearGroup(rig.backGroup);
  clearGroup(rig.leftFoot);
  clearGroup(rig.rightFoot);
  rig.wingL = undefined;
  rig.wingR = undefined;
  rig.frogLids = undefined;

  const pinkMat = STATIC_MAT.pink;
  const whiteMat = STATIC_MAT.white;
  const creamMat = STATIC_MAT.cream;
  const antlerMat = STATIC_MAT.antler;
  const goldMat = STATIC_MAT.gold;
  const beakMat = STATIC_MAT.beakOrange;
  const leafMat = STATIC_MAT.leaf;
  const whiskerMat = STATIC_MAT.whisker;

  // Head & Body Silhouette Proportions per Animal Species
  if (sp === 'penguin') {
    rig.headMesh.scale.set(1.04, 1.0, 1.02);
    rig.faceMesh.scale.set(1.04, 1.0, 1.03);
    rig.torsoBaseScale = [1.1, 0.96, 1.0];
    rig.bellyBaseScale = [0.95, 0.86, 0.72];
    rig.footBaseScale = [1.18, 0.54, 1.48];
    rig.armBaseScale = [0.58, 1.35, 1.08];
    rig.leftFoot.material = beakMat;
    rig.rightFoot.material = beakMat;
  } else if (sp === 'frog') {
    rig.headMesh.scale.set(1.16, 0.88, 1.06);
    rig.faceMesh.scale.set(1.16, 0.88, 1.07);
    rig.torsoBaseScale = [1.12, 0.9, 1.02];
    rig.bellyBaseScale = [0.98, 0.86, 0.76];
    rig.footBaseScale = [1.24, 0.52, 1.46];
    rig.armBaseScale = [0.95, 1.0, 0.95];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else if (sp === 'bear') {
    rig.headMesh.scale.set(1.12, 1.0, 1.02);
    rig.faceMesh.scale.set(1.12, 1.0, 1.03);
    rig.torsoBaseScale = [1.14, 0.96, 1.06];
    rig.bellyBaseScale = [0.98, 0.88, 0.76];
    rig.footBaseScale = [1.08, 0.72, 1.35];
    rig.armBaseScale = [1.1, 1.04, 1.1];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else if (sp === 'axolotl') {
    rig.headMesh.scale.set(1.14, 0.92, 1.04);
    rig.faceMesh.scale.set(1.14, 0.92, 1.05);
    rig.torsoBaseScale = [1.02, 0.92, 0.98];
    rig.bellyBaseScale = [0.92, 0.84, 0.72];
    rig.footBaseScale = [1.0, 0.65, 1.3];
    rig.armBaseScale = [0.9, 0.95, 0.9];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else if (sp === 'slime') {
    rig.headMesh.scale.set(1.06, 0.92, 1.02);
    rig.faceMesh.scale.set(1.06, 0.92, 1.03);
    rig.torsoBaseScale = [1.24, 1.08, 1.18];
    rig.bellyBaseScale = [0.95, 0.86, 0.72];
    rig.footBaseScale = [1, 0.7, 1.35];
    rig.armBaseScale = [1, 1, 1];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else {
    rig.headMesh.scale.set(1.08, 0.98, 1.0);
    rig.faceMesh.scale.set(1.08, 0.98, 1.01);
    rig.torsoBaseScale = [1.06, 0.92, 0.96];
    rig.bellyBaseScale = [0.95, 0.86, 0.72];
    rig.footBaseScale = [1.0, 0.7, 1.35];
    rig.armBaseScale = [1, 1, 1];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  }
  rig.torsoMesh.scale.set(rig.torsoBaseScale[0], rig.torsoBaseScale[1], rig.torsoBaseScale[2]);
  rig.bellyMesh.scale.set(rig.bellyBaseScale[0], rig.bellyBaseScale[1], rig.bellyBaseScale[2]);
  rig.leftFoot.scale.set(rig.footBaseScale[0], rig.footBaseScale[1], rig.footBaseScale[2]);
  rig.rightFoot.scale.set(rig.footBaseScale[0], rig.footBaseScale[1], rig.footBaseScale[2]);
  rig.leftArm.scale.set(rig.armBaseScale[0], rig.armBaseScale[1], rig.armBaseScale[2]);
  rig.rightArm.scale.set(rig.armBaseScale[0], rig.armBaseScale[1], rig.armBaseScale[2]);

  // Sculpted bare-foot toes / webbed feet / paw beans (inverse-scaled so parent stretch stays round)
  if (sp !== 'slime') {
    const [fx, fy, fz] = rig.footBaseScale;
    const invX = 1 / fx;
    const invY = 1 / fy;
    const invZ = 1 / fz;
    const isWebbed = sp === 'frog' || sp === 'penguin' || sp === 'axolotl';
    const footMat = rig.leftFoot.material;
    for (const foot of [rig.leftFoot, rig.rightFoot]) {
      for (const tx of [-0.048, 0, 0.048]) {
        const toe = new THREE.Mesh(GEO.orb, footMat);
        toe.position.set(tx, -0.015, tx === 0 ? 0.118 : 0.102);
        toe.scale.set(
          (isWebbed ? 0.34 : 0.32) * invX,
          (isWebbed ? 0.24 : 0.3) * invY,
          (isWebbed ? 0.56 : 0.44) * invZ
        );
        foot.add(toe);
      }
      if (!isWebbed && sp !== 'dragon' && sp !== 'owl') {
        const pad = new THREE.Mesh(GEO.spotDisc, pinkMat);
        pad.position.set(0, -0.105, -0.01);
        pad.scale.set(0.68 * invX, 0.22 * invY, 0.72 * invZ);
        foot.add(pad);
      }
    }
  }

  // --- SPECIES HEAD ANATOMY & 3D NOSES / BEAKS / EARS / EYES ---
  if (sp === 'cat') {
    for (const k of [-1, 1]) {
      const ear = new THREE.Mesh(GEO.earCone, rig.mainMat);
      ear.position.set(k * 0.27, 0.35, -0.01);
      ear.rotation.set(0.08, 0, -k * 0.42);
      ear.scale.set(1.04, 1.0, 0.86);
      ear.castShadow = true;
      rig.earGroup.add(ear);

      const inner = new THREE.Mesh(GEO.earInnerCone, pinkMat);
      inner.position.set(k * 0.265, 0.34, 0.048);
      inner.rotation.set(0.08, 0, -k * 0.42);
      inner.scale.set(0.92, 0.88, 0.65);
      rig.earGroup.add(inner);

      const muzzlePad = new THREE.Mesh(GEO.muzzle, rig.bellyMat);
      muzzlePad.position.set(k * 0.036, -0.056, 0.398);
      muzzlePad.scale.set(0.36, 0.26, 0.22);
      rig.speciesGroup.add(muzzlePad);

      for (const wIdx of [-1, 1]) {
        const w = new THREE.Mesh(GEO.whisker, whiskerMat);
        w.position.set(k * 0.31, -0.065 + wIdx * 0.025, 0.295);
        w.rotation.set(0, -k * 0.34, Math.PI / 2 - k * wIdx * 0.12);
        rig.speciesGroup.add(w);
      }
    }
    const nose = new THREE.Mesh(GEO.plushNose, rig.noseMat);
    nose.position.set(0, -0.036, 0.426);
    nose.scale.set(1.05, 0.95, 0.95);
    rig.speciesGroup.add(nose);
  } else if (sp === 'bunny') {
    for (const k of [-1, 1]) {
      const earBase = new THREE.Mesh(GEO.earCapsule, rig.mainMat);
      earBase.position.set(k * 0.19, 0.44, -0.01);
      earBase.rotation.set(-0.08, 0, -k * 0.16);
      earBase.scale.set(0.95, 0.9, 0.65);
      earBase.castShadow = true;
      rig.earGroup.add(earBase);

      const earTip = new THREE.Mesh(GEO.earCapsule, rig.mainMat);
      earTip.position.set(k * 0.23, 0.64, k > 0 ? 0.04 : -0.03);
      earTip.rotation.set(k > 0 ? 0.42 : 0.08, 0, -k * (k > 0 ? 0.34 : 0.14));
      earTip.scale.set(0.82, 0.72, 0.55);
      earTip.castShadow = true;
      rig.earGroup.add(earTip);

      const inner = new THREE.Mesh(GEO.earCapsule, pinkMat);
      inner.position.set(k * 0.195, 0.48, 0.045);
      inner.rotation.set(-0.04, 0, -k * 0.16);
      inner.scale.set(0.52, 0.92, 0.32);
      rig.earGroup.add(inner);

      const muzzlePad = new THREE.Mesh(GEO.muzzle, rig.bellyMat);
      muzzlePad.position.set(k * 0.034, -0.054, 0.402);
      muzzlePad.scale.set(0.34, 0.24, 0.22);
      rig.speciesGroup.add(muzzlePad);
    }
    const nose = new THREE.Mesh(GEO.plushNose, rig.noseMat);
    nose.position.set(0, -0.033, 0.428);
    nose.scale.set(1.02, 1.0, 0.95);
    rig.speciesGroup.add(nose);
  } else if (sp === 'bear') {
    for (const k of [-1, 1]) {
      const ear = new THREE.Mesh(GEO.earDisc, rig.mainMat);
      ear.position.set(k * 0.33, 0.33, -0.02);
      ear.scale.set(1.08, 1.04, 0.62);
      ear.castShadow = true;
      rig.earGroup.add(ear);

      const inner = new THREE.Mesh(GEO.earDisc, pinkMat);
      inner.position.set(k * 0.33, 0.325, 0.042);
      inner.scale.set(0.6, 0.58, 0.38);
      rig.earGroup.add(inner);
    }
    const snout = new THREE.Mesh(GEO.muzzle, rig.bellyMat);
    snout.position.set(0, -0.05, 0.392);
    snout.scale.set(0.92, 0.64, 0.48);
    rig.speciesGroup.add(snout);

    const nose = new THREE.Mesh(GEO.plushNose, rig.noseMat);
    nose.position.set(0, -0.03, 0.44);
    nose.scale.set(1.36, 1.18, 1.08);
    rig.speciesGroup.add(nose);
  } else if (sp === 'fox') {
    for (const k of [-1, 1]) {
      const ear = new THREE.Mesh(GEO.earCone, rig.mainMat);
      ear.position.set(k * 0.285, 0.36, -0.01);
      ear.rotation.set(0.06, 0, -k * 0.38);
      ear.scale.set(1.14, 1.22, 0.88);
      ear.castShadow = true;
      rig.earGroup.add(ear);

      const earTip = new THREE.Mesh(GEO.earInnerCone, STATIC_MAT.noseDark);
      earTip.position.set(k * 0.345, 0.49, 0.0);
      earTip.rotation.set(0.06, 0, -k * 0.38);
      earTip.scale.set(0.62, 0.52, 0.58);
      rig.earGroup.add(earTip);

      const inner = new THREE.Mesh(GEO.earInnerCone, creamMat);
      inner.position.set(k * 0.275, 0.34, 0.058);
      inner.rotation.set(0.06, 0, -k * 0.38);
      inner.scale.set(0.88, 0.9, 0.52);
      rig.earGroup.add(inner);

      const tuft = new THREE.Mesh(GEO.earInnerCone, creamMat);
      tuft.position.set(k * 0.42, -0.08, 0.06);
      tuft.rotation.z = -k * 1.42;
      tuft.scale.set(0.82, 0.78, 0.62);
      rig.earGroup.add(tuft);

      const tuft2 = new THREE.Mesh(GEO.earInnerCone, creamMat);
      tuft2.position.set(k * 0.38, -0.14, 0.08);
      tuft2.rotation.z = -k * 1.68;
      tuft2.scale.set(0.62, 0.58, 0.52);
      rig.earGroup.add(tuft2);
    }
    const snout = new THREE.Mesh(GEO.snoutCone, creamMat);
    snout.position.set(0, -0.04, 0.402);
    snout.rotation.x = Math.PI / 2 + 0.06;
    snout.scale.set(0.56, 0.4, 0.4);
    rig.speciesGroup.add(snout);

    const nose = new THREE.Mesh(GEO.plushNose, rig.noseMat);
    nose.position.set(0, -0.044, 0.468);
    nose.scale.set(0.92, 0.88, 0.88);
    rig.speciesGroup.add(nose);
  } else if (sp === 'dragon') {
    for (const k of [-1, 1]) {
      const horn = new THREE.Mesh(GEO.dragonHorn, goldMat);
      horn.position.set(k * 0.175, 0.33, -0.02);
      horn.rotation.set(-0.08, 0, -k * 0.25);
      horn.scale.setScalar(1.05);
      horn.castShadow = true;
      rig.earGroup.add(horn);

      const hornRing = new THREE.Mesh(GEO.hairBand, goldMat);
      hornRing.position.set(k * 0.176, 0.335, -0.02);
      hornRing.rotation.set(Math.PI / 2 - 0.08, 0, -k * 0.25);
      hornRing.scale.setScalar(0.52);
      rig.earGroup.add(hornRing);

      const earFin = new THREE.Mesh(GEO.featherBlade, rig.accentMat);
      earFin.position.set(k * 0.41, 0.05, -0.04);
      earFin.rotation.z = -k * 1.25;
      earFin.scale.set(0.58, 0.62, 0.35);
      rig.earGroup.add(earFin);
    }
    const snout = new THREE.Mesh(GEO.muzzle, rig.mainMat);
    snout.position.set(0, -0.036, 0.395);
    snout.scale.set(0.6, 0.34, 0.42);
    rig.speciesGroup.add(snout);
    for (const k of [-1, 1]) {
      const nostril = new THREE.Mesh(GEO.muzzle, rig.accentMat);
      nostril.position.set(k * 0.038, -0.026, 0.445);
      nostril.scale.set(0.16, 0.12, 0.14);
      rig.speciesGroup.add(nostril);
    }
    for (let s = 0; s < 3; s++) {
      const spike = new THREE.Mesh(GEO.dorsalRidge, rig.accentMat);
      spike.position.set(0, 0.39 - s * 0.11, -0.14 - s * 0.15);
      spike.rotation.x = -0.55 - s * 0.28;
      rig.speciesGroup.add(spike);
    }
    for (let s = 0; s < 3; s++) {
      const backSpike = new THREE.Mesh(GEO.dorsalRidge, rig.accentMat);
      backSpike.position.set(0, 0.46 - s * 0.13, -0.33 - s * 0.02);
      backSpike.rotation.x = -1.45;
      backSpike.scale.setScalar(0.88 - s * 0.1);
      rig.backGroup.add(backSpike);
    }
    const wingL = new THREE.Group();
    wingL.position.set(-0.2, 0.46, -0.26);
    const wingR = new THREE.Group();
    wingR.position.set(0.2, 0.46, -0.26);
    for (const [wg, k] of [[wingL, -1], [wingR, 1]] as const) {
      const mem = new THREE.Mesh(GEO.wingMembrane, rig.accentMat);
      mem.position.set(0, 0, -0.03);
      mem.rotation.set(0.16, k * -0.45, 0);
      mem.scale.set(k * 1.15, 1.15, 1.0);
      mem.castShadow = true;
      wg.add(mem);

      const bone = new THREE.Mesh(GEO.antlerTine, goldMat);
      bone.position.set(k * 0.16, 0.13, -0.1);
      bone.rotation.set(0.2, k * -0.45, -k * 0.96);
      bone.scale.set(0.95, 1.65, 0.95);
      wg.add(bone);

      rig.backGroup.add(wg);
    }
    rig.wingL = wingL;
    rig.wingR = wingR;
  } else if (sp === 'owl') {
    for (const k of [-1, 1]) {
      const tuft = new THREE.Mesh(GEO.earCone, rig.darkMat);
      tuft.position.set(k * 0.27, 0.34, 0.04);
      tuft.rotation.set(0.18, 0, -k * 0.52);
      tuft.scale.set(0.75, 0.88, 0.55);
      rig.earGroup.add(tuft);

      const browArch = new THREE.Mesh(GEO.featherBlade, rig.darkMat);
      browArch.position.set(k * 0.16, 0.2, 0.36);
      browArch.rotation.z = -k * 1.15;
      browArch.scale.set(0.5, 0.72, 0.45);
      rig.speciesGroup.add(browArch);
    }
    const beak = new THREE.Mesh(GEO.beakCone, beakMat);
    beak.position.set(0, -0.028, 0.452);
    beak.rotation.x = Math.PI * 0.58;
    beak.scale.set(0.88, 0.96, 0.78);
    rig.speciesGroup.add(beak);

    const lowerBeak = new THREE.Mesh(GEO.beakLower, goldMat);
    lowerBeak.position.set(0, -0.056, 0.432);
    lowerBeak.rotation.x = Math.PI * 0.48;
    lowerBeak.scale.set(0.8, 0.75, 0.68);
    rig.speciesGroup.add(lowerBeak);

    const wingL = new THREE.Group();
    wingL.position.set(-0.34, 0.42, -0.08);
    const wingR = new THREE.Group();
    wingR.position.set(0.34, 0.42, -0.08);
    for (const [wg, k] of [[wingL, -1], [wingR, 1]] as const) {
      const mainWing = new THREE.Mesh(GEO.featherBlade, rig.darkMat);
      mainWing.position.set(k * 0.06, -0.08, -0.04);
      mainWing.rotation.set(0.2, 0, -k * 0.35);
      mainWing.scale.set(1.2, 1.15, 0.7);
      mainWing.castShadow = true;
      wg.add(mainWing);
      const secWing = new THREE.Mesh(GEO.featherBlade, rig.bellyMat);
      secWing.position.set(k * 0.04, -0.13, -0.09);
      secWing.rotation.set(0.25, 0, -k * 0.25);
      secWing.scale.set(0.85, 0.9, 0.55);
      wg.add(secWing);
      const shoulderCuff = new THREE.Mesh(GEO.featherBlade, rig.accentMat);
      shoulderCuff.position.set(k * 0.04, 0.02, -0.02);
      shoulderCuff.rotation.set(0.18, 0, -k * 0.42);
      shoulderCuff.scale.set(0.68, 0.58, 0.52);
      wg.add(shoulderCuff);
      rig.backGroup.add(wg);
    }
    rig.wingL = wingL;
    rig.wingR = wingR;
  } else if (sp === 'frog') {
    const lids: THREE.Mesh[] = [];
    for (const k of [-1, 1]) {
      const socket = new THREE.Mesh(GEO.frogEyeDome, rig.mainMat);
      socket.position.set(k * 0.23, 0.35, 0.14);
      socket.scale.set(1.12, 1.05, 1.02);
      socket.castShadow = true;
      rig.speciesGroup.add(socket);

      const sclera = new THREE.Mesh(GEO.frogEyeball, rig.scleraMat);
      sclera.position.set(k * 0.23, 0.35, 0.22);
      rig.speciesGroup.add(sclera);

      const irisDisc = new THREE.Mesh(GEO.eyeIris, k < 0 ? rig.irisMatL : rig.irisMatR);
      irisDisc.position.set(k * 0.23, 0.35, 0.312);
      irisDisc.scale.set(1.12, 1.02, 1.0);
      rig.speciesGroup.add(irisDisc);

      const cornea = new THREE.Mesh(GEO.eyeCornea, rig.corneaMat);
      cornea.position.set(k * 0.23, 0.35, 0.27);
      cornea.scale.set(1.22, 1.15, 1.15);
      rig.speciesGroup.add(cornea);

      const lid = new THREE.Mesh(GEO.frogEyelid, rig.darkMat);
      lid.position.set(k * 0.23, 0.35, 0.225);
      lid.rotation.x = Math.PI * 0.5;
      lid.visible = false;
      rig.speciesGroup.add(lid);
      lids.push(lid);
    }
    rig.frogLids = lids;

    const throat = new THREE.Mesh(GEO.muzzle, rig.bellyMat);
    throat.position.set(0, -0.22, 0.25);
    throat.scale.set(1.6, 0.9, 1.1);
    rig.speciesGroup.add(throat);

    for (const [sx, sy, sz] of [[-0.14, 0.48, -0.28], [0.16, 0.42, -0.3], [0, 0.3, -0.34]]) {
      const spot = new THREE.Mesh(GEO.spotDisc, rig.darkMat);
      spot.position.set(sx, sy, sz);
      spot.scale.set(0.95, 0.95, 0.45);
      rig.backGroup.add(spot);
    }
  } else if (sp === 'axolotl') {
    for (const k of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const yOff = 0.16 - i * 0.115;
        const angle = -k * (1.15 + i * 0.22);
        const collar = new THREE.Mesh(GEO.hairBand, rig.accentMat);
        collar.position.set(k * 0.425, yOff - 0.01, 0.02);
        collar.rotation.set(0, Math.PI / 2, angle);
        collar.scale.setScalar(0.45);
        rig.earGroup.add(collar);

        const stalk = new THREE.Mesh(GEO.antlerStem, rig.mainMat);
        stalk.position.set(k * 0.45, yOff, 0.02);
        stalk.rotation.z = angle;
        stalk.scale.set(0.95, 0.88, 0.95);
        rig.earGroup.add(stalk);

        const frond = new THREE.Mesh(GEO.earCapsule, rig.accentMat);
        frond.position.set(k * 0.53, yOff + (1 - i) * 0.03, 0.02);
        frond.rotation.z = angle;
        frond.scale.set(0.62, 0.55, 0.45);
        rig.earGroup.add(frond);

        const tip = new THREE.Mesh(GEO.tailPuff, STATIC_MAT.pinkGloss);
        tip.position.set(k * 0.59, yOff + (1 - i) * 0.04, 0.02);
        tip.scale.setScalar(0.32);
        rig.earGroup.add(tip);
      }
    }
  } else if (sp === 'otter') {
    for (const k of [-1, 1]) {
      const ear = new THREE.Mesh(GEO.earDisc, rig.mainMat);
      ear.position.set(k * 0.37, 0.2, -0.02);
      ear.scale.set(0.88, 0.88, 0.55);
      rig.earGroup.add(ear);

      const inner = new THREE.Mesh(GEO.earDisc, rig.darkMat);
      inner.position.set(k * 0.37, 0.2, 0.03);
      inner.scale.set(0.48, 0.48, 0.35);
      rig.earGroup.add(inner);

      const muzzlePad = new THREE.Mesh(GEO.muzzle, rig.bellyMat);
      muzzlePad.position.set(k * 0.04, -0.056, 0.398);
      muzzlePad.scale.set(0.38, 0.26, 0.22);
      rig.speciesGroup.add(muzzlePad);

      for (const wIdx of [-1, 1]) {
        const w = new THREE.Mesh(GEO.whisker, whiskerMat);
        w.position.set(k * 0.3, -0.07 + wIdx * 0.025, 0.32);
        w.rotation.set(0, -k * 0.32, Math.PI / 2 - k * wIdx * 0.12);
        rig.speciesGroup.add(w);
      }
    }
    const nose = new THREE.Mesh(GEO.plushNose, rig.noseMat);
    nose.position.set(0, -0.033, 0.428);
    nose.scale.set(1.24, 1.04, 0.96);
    rig.speciesGroup.add(nose);
  } else if (sp === 'penguin') {
    const beak = new THREE.Mesh(GEO.beakCone, beakMat);
    beak.position.set(0, -0.036, 0.445);
    beak.rotation.x = Math.PI * 0.52;
    beak.scale.set(1.05, 0.95, 0.72);
    rig.speciesGroup.add(beak);

    const lowerBeak = new THREE.Mesh(GEO.beakLower, goldMat);
    lowerBeak.position.set(0, -0.066, 0.43);
    lowerBeak.rotation.x = Math.PI * 0.46;
    lowerBeak.scale.set(0.95, 0.8, 0.64);
    rig.speciesGroup.add(lowerBeak);

    const crest = new THREE.Mesh(GEO.earInnerCone, rig.darkMat);
    crest.position.set(0, 0.42, 0.02);
    crest.rotation.x = -0.35;
    crest.scale.set(0.65, 0.55, 0.65);
    rig.earGroup.add(crest);
  } else if (sp === 'deer') {
    for (const k of [-1, 1]) {
      const ear = new THREE.Mesh(GEO.earCapsule, rig.mainMat);
      ear.position.set(k * 0.39, 0.18, 0);
      ear.rotation.z = -k * 1.18;
      ear.scale.set(0.85, 0.68, 0.45);
      ear.castShadow = true;
      rig.earGroup.add(ear);

      const inner = new THREE.Mesh(GEO.earCapsule, creamMat);
      inner.position.set(k * 0.39, 0.17, 0.038);
      inner.rotation.z = -k * 1.18;
      inner.scale.set(0.45, 0.48, 0.25);
      rig.earGroup.add(inner);

      const beam = new THREE.Mesh(GEO.antlerStem, antlerMat);
      beam.position.set(k * 0.18, 0.47, -0.02);
      beam.rotation.set(-0.22, 0, -k * 0.34);
      beam.castShadow = true;
      rig.earGroup.add(beam);

      const brow = new THREE.Mesh(GEO.antlerTine, antlerMat);
      brow.position.set(k * 0.2, 0.45, 0.06);
      brow.rotation.set(0.65, 0, -k * 0.25);
      rig.earGroup.add(brow);

      const fork = new THREE.Mesh(GEO.antlerTine, antlerMat);
      fork.position.set(k * 0.27, 0.58, -0.05);
      fork.rotation.set(-0.1, 0, -k * 0.85);
      rig.earGroup.add(fork);
    }
    const nose = new THREE.Mesh(GEO.plushNose, rig.noseMat);
    nose.position.set(0, -0.037, 0.424);
    nose.scale.set(1.06, 0.94, 0.9);
    rig.speciesGroup.add(nose);

    for (const [sx, sy, sz] of [[-0.22, 0.42, -0.24], [0.22, 0.44, -0.22], [-0.12, 0.34, -0.31], [0.14, 0.32, -0.3]]) {
      const spot = new THREE.Mesh(GEO.spotDisc, creamMat);
      spot.position.set(sx, sy, sz);
      spot.scale.set(0.75, 0.75, 0.4);
      rig.backGroup.add(spot);
    }
  } else if (sp === 'slime') {
    const core = new THREE.Mesh(GEO.torso, rig.bellyMat);
    core.position.set(0, -0.06, 0);
    core.scale.set(0.62, 0.58, 0.62);
    rig.speciesGroup.add(core);

    const innerGem = new THREE.Mesh(GEO.gemFacet, goldMat);
    innerGem.position.set(-0.08, 0.08, 0.08);
    innerGem.rotation.set(0.45, 0.6, 0.2);
    innerGem.scale.setScalar(0.65);
    rig.speciesGroup.add(innerGem);

    for (const [bx, by, bz, bs] of [
      [-0.18, 0.02, 0.18, 0.75],
      [0.2, -0.08, 0.14, 0.55],
      [0.12, 0.1, -0.16, 0.6],
    ]) {
      const bub = new THREE.Mesh(GEO.orb, STATIC_MAT.slimeBubble);
      bub.position.set(bx, by, bz);
      bub.scale.setScalar(bs);
      rig.speciesGroup.add(bub);
    }

    const stem = new THREE.Mesh(GEO.antlerTine, leafMat);
    stem.position.set(0.02, 0.34, 0);
    stem.rotation.z = -0.25;
    rig.earGroup.add(stem);

    const leafA = new THREE.Mesh(GEO.flowerPetal, leafMat);
    leafA.position.set(0.04, 0.42, 0);
    leafA.rotation.set(Math.PI / 2 - 0.3, 0.1, -0.65);
    leafA.scale.set(1.5, 1.75, 1.2);
    rig.earGroup.add(leafA);

    const leafB = new THREE.Mesh(GEO.flowerPetal, leafMat);
    leafB.position.set(0.01, 0.4, 0.02);
    leafB.rotation.set(Math.PI / 2 - 0.25, -0.1, 0.75);
    leafB.scale.set(1.2, 1.35, 1.1);
    rig.earGroup.add(leafB);
  }

  // Body Coat Pattern Flank Accents (look.pat 1, 3, 5, 6, 7)
  if (pat === 1 || pat === 5 || pat === 6) {
    const pMat = rig.patMat;
    for (const [fx, fy, fz] of [[-0.26, 0.38, -0.16], [0.24, 0.32, -0.2]]) {
      const patch = new THREE.Mesh(GEO.spotDisc, pMat);
      patch.position.set(fx, fy, fz);
      patch.scale.set(1.3, 1.15, 0.75);
      rig.backGroup.add(patch);
    }
  } else if (pat === 3 || pat === 7) {
    const starCol = rig.patMat;
    for (const [fx, fy, fz] of [[-0.2, 0.44, -0.22], [0.18, 0.34, -0.26], [0, 0.46, -0.29]]) {
      const spDot = new THREE.Mesh(GEO.spotDisc, starCol);
      spDot.position.set(fx, fy, fz);
      spDot.scale.setScalar(0.65);
      rig.backGroup.add(spDot);
    }
  }

  // --- AUTHENTIC SPECIES TAILS ---
  if (sp === 'cat') {
    const tBase = new THREE.Mesh(GEO.tailCurve, rig.mainMat);
    tBase.position.set(0, 0.02, 0.04);
    tBase.scale.set(0.95, 0.95, 0.95);
    tBase.castShadow = true;
    rig.tailGroup.add(tBase);

    const tTip = new THREE.Mesh(GEO.tailPuff, rig.bellyMat);
    tTip.position.set(0, 0.34, -0.14);
    tTip.scale.setScalar(0.46);
    rig.tailGroup.add(tTip);
  } else if (sp === 'fox') {
    const tBase = new THREE.Mesh(GEO.foxTailCurve, rig.mainMat);
    tBase.position.set(0, 0.02, 0.02);
    tBase.castShadow = true;
    rig.tailGroup.add(tBase);

    const tipBall = new THREE.Mesh(GEO.tailPuff, whiteMat);
    tipBall.position.set(0, 0.31, -0.39);
    tipBall.scale.set(0.95, 0.95, 1.15);
    rig.tailGroup.add(tipBall);

    const tipPoint = new THREE.Mesh(GEO.earCone, whiteMat);
    tipPoint.position.set(0, 0.37, -0.46);
    tipPoint.rotation.x = -1.12;
    tipPoint.scale.set(0.75, 0.72, 0.75);
    rig.tailGroup.add(tipPoint);
  } else if (sp === 'bunny') {
    const puff = new THREE.Mesh(GEO.tailPuff, whiteMat);
    puff.position.set(0, 0.06, -0.09);
    puff.scale.setScalar(1.18);
    rig.tailGroup.add(puff);
    for (const [tx, ty, tz, ts] of [
      [-0.07, 0.09, -0.11, 0.56],
      [0.07, 0.08, -0.1, 0.52],
    ]) {
      const tuft = new THREE.Mesh(GEO.tailPuff, whiteMat);
      tuft.position.set(tx, ty, tz);
      tuft.scale.setScalar(ts);
      rig.tailGroup.add(tuft);
    }
  } else if (sp === 'deer') {
    const tTop = new THREE.Mesh(GEO.earCone, rig.mainMat);
    tTop.position.set(0, 0.1, -0.09);
    tTop.rotation.x = -1.1;
    tTop.scale.set(0.72, 0.58, 0.56);
    rig.tailGroup.add(tTop);
    const tUnder = new THREE.Mesh(GEO.tailPuff, whiteMat);
    tUnder.position.set(0, 0.05, -0.09);
    tUnder.scale.set(0.88, 0.92, 0.76);
    rig.tailGroup.add(tUnder);
  } else if (sp === 'bear') {
    const nub = new THREE.Mesh(GEO.tailPuff, rig.mainMat);
    nub.position.set(0, 0.06, -0.06);
    nub.scale.setScalar(0.75);
    rig.tailGroup.add(nub);
  } else if (sp === 'dragon') {
    const tail = new THREE.Mesh(GEO.dragonTailCurve, rig.mainMat);
    tail.position.set(0, 0.02, 0.02);
    tail.castShadow = true;
    rig.tailGroup.add(tail);

    const spade = new THREE.Mesh(GEO.tieBlade, rig.accentMat);
    spade.position.set(0, 0.175, -0.415);
    spade.rotation.x = -Math.PI / 2 - 0.36;
    spade.scale.set(1.38, 1.38, 0.9);
    rig.tailGroup.add(spade);
  } else if (sp === 'otter') {
    const tail = new THREE.Mesh(GEO.otterTailCurve, rig.darkMat);
    tail.position.set(0, 0.03, 0.02);
    tail.castShadow = true;
    rig.tailGroup.add(tail);
  } else if (sp === 'axolotl') {
    const tail = new THREE.Mesh(GEO.dragonTailCurve, rig.mainMat);
    tail.position.set(0, 0.03, 0.02);
    tail.scale.set(0.85, 0.92, 0.95);
    tail.castShadow = true;
    rig.tailGroup.add(tail);

    const fin = new THREE.Mesh(GEO.wingMembrane, rig.accentMat);
    fin.position.set(0, 0.14, -0.2);
    fin.rotation.set(-0.32, Math.PI / 2, 0);
    fin.scale.set(0.92, 0.75, 0.55);
    rig.tailGroup.add(fin);
  } else if (sp === 'owl' || sp === 'penguin') {
    for (const k of [-0.07, 0, 0.07]) {
      const feather = new THREE.Mesh(GEO.featherBlade, rig.darkMat);
      feather.position.set(k, 0.02, -0.09);
      feather.rotation.set(-1.15, 0, -k * 2.2);
      feather.scale.set(k === 0 ? 0.84 : 0.72, k === 0 ? 0.74 : 0.64, 0.38);
      rig.tailGroup.add(feather);
    }
  }
}

function rebuildHatParts(rig: MochiRig, hat: string, hairId = 'none'): void {
  clearGroup(rig.hatGroup);
  if (!hat || hat === 'none') return;

  const goldMat = STATIC_MAT.gold;
  const leafMat = STATIC_MAT.leaf;
  const whiteMat = STATIC_MAT.white;
  const brownMat = STATIC_MAT.brown;
  const redMat = STATIC_MAT.red;
  const navyMat = STATIC_MAT.navy;
  const wizMat = STATIC_MAT.wiz;
  const strawMat = STATIC_MAT.straw;
  const antMat = STATIC_MAT.antler;
  const dyeMat = rig.hatMat;
  const dyeShade = rig.hatShadeMat;
  const hasHair = Boolean(hairId && hairId !== 'none');

  if (hat === 'leaf' || hat === 'sprout') {
    const stem = new THREE.Mesh(GEO.tailCurve, leafMat);
    stem.position.y = 0.08;
    stem.scale.set(0.35, 0.45, 0.35);
    rig.hatGroup.add(stem);
    const l1 = new THREE.Mesh(GEO.flowerPetal, hat === 'sprout' ? leafMat : dyeMat);
    l1.position.set(0.02, 0.16, 0);
    l1.rotation.set(Math.PI / 2 - 0.28, 0.1, -0.75);
    l1.scale.set(1.55, 1.8, 1.15);
    rig.hatGroup.add(l1);
    const l2 = new THREE.Mesh(GEO.flowerPetal, leafMat);
    l2.position.set(-0.01, 0.15, 0.02);
    l2.rotation.set(Math.PI / 2 - 0.25, -0.1, 0.85);
    l2.scale.set(1.15, 1.35, 1.0);
    rig.hatGroup.add(l2);
    const dew = new THREE.Mesh(GEO.orb, STATIC_MAT.glass);
    dew.position.set(0.09, 0.19, 0.02);
    dew.scale.setScalar(0.24);
    rig.hatGroup.add(dew);
  } else if (hat === 'bow' || hat === 'ribbon') {
    for (const k of [-1, 1]) {
      const wing = new THREE.Mesh(GEO.wingPetal, dyeMat);
      wing.position.set(k * 0.13, 0.05, 0.06);
      wing.scale.set(0.95, 0.72, 0.42);
      wing.rotation.z = k * 0.25;
      rig.hatGroup.add(wing);

      const tail = new THREE.Mesh(GEO.outfitStrap, dyeMat);
      tail.position.set(k * 0.06, -0.04, 0.065);
      tail.rotation.set(-0.18, 0, -k * 0.28);
      tail.scale.set(0.45, 0.42, 0.38);
      rig.hatGroup.add(tail);
    }
    const knot = new THREE.Mesh(GEO.pom, whiteMat);
    knot.position.set(0, 0.05, 0.085);
    knot.scale.setScalar(0.86);
    rig.hatGroup.add(knot);
  } else if (hat === 'crown') {
    const cr = new THREE.Mesh(GEO.hatCrown, goldMat);
    cr.position.y = 0.065;
    cr.castShadow = true;
    rig.hatGroup.add(cr);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(GEO.dorsalRidge, goldMat);
      pt.position.set(Math.sin(a) * 0.185, 0.155, Math.cos(a) * 0.185);
      pt.scale.set(0.75, 0.72, 0.75);
      rig.hatGroup.add(pt);

      const pearl = new THREE.Mesh(GEO.orb, whiteMat);
      pearl.position.set(Math.sin(a) * 0.19, 0.215, Math.cos(a) * 0.19);
      pearl.scale.setScalar(0.24);
      rig.hatGroup.add(pearl);
    }
    const gem = new THREE.Mesh(GEO.gemFacet, dyeMat);
    gem.position.set(0, 0.075, 0.188);
    gem.scale.setScalar(0.58);
    rig.hatGroup.add(gem);
  } else if (hat === 'party') {
    const cone = new THREE.Mesh(GEO.hatCone, dyeMat);
    cone.position.y = 0.16;
    cone.scale.set(0.75, 0.85, 0.75);
    rig.hatGroup.add(cone);
    const pom = new THREE.Mesh(GEO.pom, goldMat);
    pom.position.y = 0.35;
    rig.hatGroup.add(pom);
  } else if (hat === 'wizard') {
    const brim = new THREE.Mesh(GEO.hatBrim, wizMat);
    brim.position.y = 0.01;
    brim.castShadow = true;
    rig.hatGroup.add(brim);
    const cone = new THREE.Mesh(GEO.hatWizardCone, wizMat);
    cone.position.y = 0.02;
    cone.castShadow = true;
    rig.hatGroup.add(cone);
    const band = new THREE.Mesh(GEO.hatTorus, goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.04;
    band.scale.setScalar(0.88);
    rig.hatGroup.add(band);
    const starGem = new THREE.Mesh(GEO.gemFacet, goldMat);
    starGem.position.set(0, 0.14, 0.19);
    starGem.scale.setScalar(0.45);
    rig.hatGroup.add(starGem);
  } else if (hat === 'witch_moon') {
    const brim = new THREE.Mesh(GEO.hatBrim, dyeShade);
    brim.position.y = 0.01;
    brim.scale.set(1.14, 1.0, 1.14);
    brim.castShadow = true;
    rig.hatGroup.add(brim);
    const cone = new THREE.Mesh(GEO.hatWizardCone, dyeMat);
    cone.position.y = 0.02;
    cone.rotation.y = Math.PI;
    cone.castShadow = true;
    rig.hatGroup.add(cone);
    const band = new THREE.Mesh(GEO.hatTorus, goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.045;
    band.scale.setScalar(0.9);
    rig.hatGroup.add(band);
    const moon = new THREE.Mesh(GEO.crescentMoon, goldMat);
    moon.position.set(0, 0.16, 0.185);
    moon.rotation.z = 0.25;
    moon.scale.setScalar(0.88);
    rig.hatGroup.add(moon);
  } else if (hat === 'straw') {
    const brim = new THREE.Mesh(GEO.hatBrim, strawMat);
    brim.scale.set(1.12, 1, 1.12);
    brim.castShadow = true;
    rig.hatGroup.add(brim);
    const dome = new THREE.Mesh(GEO.hatDome, strawMat);
    dome.scale.set(0.95, 0.72, 0.95);
    rig.hatGroup.add(dome);
    const band = new THREE.Mesh(GEO.hatTorus, dyeMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.04;
    band.scale.setScalar(1.05);
    rig.hatGroup.add(band);
  } else if (hat === 'beanie' || hat === 'lantern_cap') {
    const dome = new THREE.Mesh(GEO.hatDome, dyeMat);
    dome.position.y = -0.04;
    dome.scale.set(1.08, 0.92, 1.08);
    rig.hatGroup.add(dome);
    const cuff = new THREE.Mesh(GEO.hatCuff, hat === 'lantern_cap' ? goldMat : dyeShade);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.015;
    cuff.scale.set(1.03, 1.03, 1.15);
    rig.hatGroup.add(cuff);
    const pom = new THREE.Mesh(GEO.pom, hat === 'lantern_cap' ? goldMat : whiteMat);
    pom.position.y = 0.22;
    pom.scale.setScalar(1.14);
    rig.hatGroup.add(pom);
  } else if (hat === 'beret') {
    const disc = new THREE.Mesh(GEO.hatDome, dyeMat);
    disc.position.set(0.05, 0.02, 0);
    disc.scale.set(1.25, 0.45, 1.25);
    disc.rotation.z = -0.2;
    rig.hatGroup.add(disc);
    const stem = new THREE.Mesh(GEO.pom, dyeShade);
    stem.position.set(0.08, 0.16, 0);
    stem.scale.setScalar(0.36);
    rig.hatGroup.add(stem);
  } else if (hat === 'chef') {
    const cuff = new THREE.Mesh(GEO.hatCrown, whiteMat);
    cuff.position.y = 0.06;
    cuff.scale.set(1.1, 0.9, 1.1);
    rig.hatGroup.add(cuff);
    const top = new THREE.Mesh(GEO.torso, whiteMat);
    top.position.y = 0.2;
    top.scale.set(0.82, 0.48, 0.82);
    rig.hatGroup.add(top);
  } else if (hat === 'pirate') {
    const hatMesh = new THREE.Mesh(GEO.hatBrim, navyMat);
    hatMesh.position.y = 0.06;
    hatMesh.scale.set(1.05, 2.2, 0.7);
    rig.hatGroup.add(hatMesh);
    const crest = new THREE.Mesh(GEO.pom, dyeMat);
    crest.position.set(0, 0.08, 0.25);
    rig.hatGroup.add(crest);
  } else if (hat === 'halo') {
    const halo = new THREE.Mesh(GEO.hatTorus, goldMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.2;
    rig.hatGroup.add(halo);
  } else if (hat === 'star_circlet') {
    const band = new THREE.Mesh(GEO.hatTorus, goldMat);
    band.rotation.x = Math.PI / 2 + 0.16;
    band.position.set(0, 0.02, 0.02);
    band.scale.set(1.18, 1.18, 0.7);
    rig.hatGroup.add(band);
    for (const [gx, gy, gs] of [[-0.14, 0.08, 0.42], [0, 0.125, 0.72], [0.14, 0.08, 0.42]]) {
      const gem = new THREE.Mesh(gx === 0 ? GEO.gemFacet : GEO.pom, gx === 0 ? dyeMat : whiteMat);
      gem.position.set(gx, gy, 0.28);
      gem.scale.setScalar(gs);
      rig.hatGroup.add(gem);
    }
  } else if (hat === 'flower') {
    const fMats = [whiteMat, STATIC_MAT.flowerPink, goldMat, dyeMat];
    for (let i = 0; i < 4; i++) {
      const fx = -0.2 + i * 0.135;
      const fy = 0.042 - Math.abs(i - 1.5) * 0.008;
      const flGrp = new THREE.Group();
      flGrp.position.set(fx, fy, 0.155);
      flGrp.rotation.x = -0.22;
      const pMat = fMats[i];
      for (let p = 0; p < 5; p++) {
        const petal = new THREE.Mesh(GEO.flowerPetal, pMat);
        petal.rotation.z = (p / 5) * Math.PI * 2;
        petal.scale.setScalar(0.64);
        flGrp.add(petal);
      }
      const center = new THREE.Mesh(GEO.orb, i === 2 ? whiteMat : goldMat);
      center.position.z = 0.012;
      center.scale.setScalar(0.32);
      flGrp.add(center);
      rig.hatGroup.add(flGrp);
    }
  } else if (hat === 'mushroom') {
    const cap = new THREE.Mesh(GEO.hatDome, redMat);
    cap.position.y = -0.03;
    cap.scale.set(1.32, 0.96, 1.32);
    rig.hatGroup.add(cap);
    const gills = new THREE.Mesh(GEO.hatGills, STATIC_MAT.cream);
    gills.position.y = -0.048;
    gills.scale.set(1.06, 0.85, 1.06);
    rig.hatGroup.add(gills);
    for (const [sx, sy, sz, ss] of [
      [-0.14, 0.1, 0.14, 0.65],
      [0.14, 0.08, 0.15, 0.62],
      [0, 0.18, -0.05, 0.72],
      [-0.2, 0.04, -0.08, 0.54],
      [0.18, 0.06, -0.1, 0.5],
    ]) {
      const spot = new THREE.Mesh(GEO.pom, whiteMat);
      spot.position.set(sx, sy, sz);
      spot.scale.setScalar(ss);
      rig.hatGroup.add(spot);
    }
  } else if (hat === 'aviator') {
    const cap = new THREE.Mesh(GEO.hatDome, brownMat);
    cap.position.y = -0.04;
    cap.scale.set(1.12, 0.94, 1.12);
    rig.hatGroup.add(cap);
    for (const k of [-1, 1]) {
      const flap = new THREE.Mesh(GEO.earDisc, STATIC_MAT.cream);
      flap.position.set(k * 0.34, -0.14, 0.02);
      flap.rotation.z = k * 0.18;
      flap.scale.set(0.45, 0.85, 0.65);
      rig.hatGroup.add(flap);

      const gogRim = new THREE.Mesh(GEO.glassesRim, STATIC_MAT.frameGold);
      gogRim.position.set(k * 0.12, 0.04, 0.285);
      gogRim.scale.set(0.86, 0.68, 0.8);
      rig.hatGroup.add(gogRim);

      const gog = new THREE.Mesh(GEO.pom, STATIC_MAT.glass);
      gog.position.set(k * 0.12, 0.04, 0.28);
      gog.scale.set(1.06, 0.82, 0.45);
      rig.hatGroup.add(gog);
    }
    const strap = new THREE.Mesh(GEO.glassesBridge, STATIC_MAT.frameDark);
    strap.position.set(0, 0.04, 0.292);
    strap.scale.set(0.8, 1.2, 1.2);
    rig.hatGroup.add(strap);
  } else if (hat === 'earmuffs' || hat === 'cat_phones') {
    const arc = new THREE.Mesh(GEO.hatTorus, dyeMat);
    arc.position.set(0, -0.04, 0);
    arc.scale.set(1.75, 1.5, 0.65);
    if (hat === 'cat_phones') rig.hatGroup.add(arc);
    for (const k of [-1, 1]) {
      const muff = new THREE.Mesh(GEO.earDisc, hat === 'cat_phones' ? dyeMat : whiteMat);
      muff.position.set(k * (hasHair ? 0.48 : 0.45), -0.35, 0);
      muff.scale.setScalar(1.0);
      rig.hatGroup.add(muff);
      if (hat === 'cat_phones') {
        const ear = new THREE.Mesh(GEO.earCone, dyeMat);
        ear.position.set(k * 0.25, 0.16, 0);
        ear.rotation.z = -k * 0.42;
        ear.scale.set(0.75, 0.72, 0.6);
        rig.hatGroup.add(ear);
      }
    }
  } else if (hat === 'bunny_band') {
    const band = new THREE.Mesh(GEO.hatTorus, dyeMat);
    band.rotation.x = Math.PI / 2 + 0.15;
    band.position.y = -0.02;
    band.scale.set(1.3, 1.1, 0.65);
    rig.hatGroup.add(band);
    for (const k of [-1, 1]) {
      const ear = new THREE.Mesh(GEO.earCapsule, dyeMat);
      ear.position.set(k * 0.15, 0.22, 0);
      ear.rotation.z = -k * 0.2;
      ear.scale.set(0.72, 0.88, 0.52);
      rig.hatGroup.add(ear);
      const inn = new THREE.Mesh(GEO.earCapsule, whiteMat);
      inn.position.set(k * 0.15, 0.22, 0.035);
      inn.rotation.z = -k * 0.2;
      inn.scale.set(0.4, 0.62, 0.28);
      rig.hatGroup.add(inn);
    }
  } else if (hat === 'maid_frill') {
    const frill = new THREE.Mesh(GEO.scarfTorus, whiteMat);
    frill.position.set(0, 0.02, 0.04);
    frill.rotation.x = 0.25;
    frill.scale.set(1.18, 0.65, 0.55);
    rig.hatGroup.add(frill);
    for (const k of [-1, 1]) {
      const bow = new THREE.Mesh(GEO.wingPetal, dyeMat);
      bow.position.set(k * 0.22, 0.06, 0.08);
      bow.scale.set(0.68, 0.5, 0.35);
      rig.hatGroup.add(bow);
    }
  } else if (hat === 'froggy_hood') {
    const hood = new THREE.Mesh(GEO.hatDome, STATIC_MAT.frogCompGreen);
    hood.position.y = -0.04;
    hood.scale.set(1.16, 0.94, 1.14);
    rig.hatGroup.add(hood);
    for (const k of [-1, 1]) {
      const bump = new THREE.Mesh(GEO.frogEyeDome, STATIC_MAT.frogCompGreen);
      bump.position.set(k * 0.18, 0.16, 0.14);
      bump.scale.setScalar(0.72);
      rig.hatGroup.add(bump);
      const eye = new THREE.Mesh(GEO.frogEyeball, STATIC_MAT.eyeWhite);
      eye.position.set(k * 0.18, 0.16, 0.21);
      eye.scale.setScalar(0.65);
      rig.hatGroup.add(eye);
      const pup = new THREE.Mesh(GEO.frogPupil, STATIC_MAT.eyeGloss);
      pup.position.set(k * 0.18, 0.16, 0.26);
      pup.scale.setScalar(0.58);
      rig.hatGroup.add(pup);
    }
  } else if (hat === 'boba_hat') {
    const cup = new THREE.Mesh(GEO.hatCrown, STATIC_MAT.honeyCream);
    cup.position.set(0, 0.11, 0);
    cup.scale.set(0.88, 1.25, 0.88);
    rig.hatGroup.add(cup);
    for (const [bx, by, bz] of [
      [-0.08, 0.06, 0.13],
      [0.07, 0.05, 0.14],
      [0.0, 0.09, 0.145],
      [-0.04, 0.13, 0.135],
    ]) {
      const pearl = new THREE.Mesh(GEO.orb, STATIC_MAT.noseDark);
      pearl.position.set(bx, by, bz);
      pearl.scale.setScalar(0.32);
      rig.hatGroup.add(pearl);
    }
    const lid = new THREE.Mesh(GEO.hatDome, dyeMat);
    lid.position.set(0, 0.2, 0);
    lid.scale.set(0.68, 0.45, 0.68);
    rig.hatGroup.add(lid);
    const straw = new THREE.Mesh(GEO.antlerStem, redMat);
    straw.position.set(0.05, 0.3, 0.02);
    straw.rotation.z = -0.22;
    straw.scale.set(0.85, 0.85, 0.85);
    rig.hatGroup.add(straw);
  } else if (hat === 'tea_saucer') {
    const plate = new THREE.Mesh(GEO.hatBrim, whiteMat);
    plate.position.set(0.06, 0.02, 0);
    plate.rotation.z = -0.18;
    plate.scale.set(0.68, 0.9, 0.68);
    rig.hatGroup.add(plate);
    const cup = new THREE.Mesh(GEO.hatCrown, dyeMat);
    cup.position.set(0.07, 0.11, 0);
    cup.rotation.z = -0.18;
    cup.scale.set(0.68, 0.8, 0.68);
    rig.hatGroup.add(cup);
    const handle = new THREE.Mesh(GEO.hairBand, dyeMat);
    handle.position.set(0.21, 0.09, 0);
    handle.rotation.z = -0.18;
    handle.scale.setScalar(0.56);
    rig.hatGroup.add(handle);
  } else if (hat === 'antlers') {
    for (const k of [-1, 1]) {
      const stem = new THREE.Mesh(GEO.antlerStem, antMat);
      stem.position.set(k * 0.16, 0.12, 0);
      stem.rotation.z = -k * 0.38;
      rig.hatGroup.add(stem);
      const tine = new THREE.Mesh(GEO.antlerTine, antMat);
      tine.position.set(k * 0.24, 0.2, 0.04);
      tine.rotation.z = -k * 0.85;
      rig.hatGroup.add(tine);
    }
  } else if (hat === 'nightcap') {
    const cap = new THREE.Mesh(GEO.hatCone, wizMat);
    cap.position.set(0.08, 0.14, 0);
    cap.rotation.z = -0.55;
    cap.scale.set(0.95, 0.92, 0.95);
    rig.hatGroup.add(cap);
    const pom = new THREE.Mesh(GEO.pom, goldMat);
    pom.position.set(0.24, 0.24, 0);
    rig.hatGroup.add(pom);
  } else {
    const dome = new THREE.Mesh(
      GEO.hatDome,
      hat === 'seashell' ? rig.bellyMat : hat === 'honeycomb' ? goldMat : brownMat
    );
    dome.position.y = -0.02;
    dome.scale.set(0.95, 0.7, 0.95);
    rig.hatGroup.add(dome);
  }
}

function rebuildHairParts(rig: MochiRig, hairId: string, sp: string, hatKey = 'none'): void {
  clearGroup(rig.hairGroup);
  rig.hairTailL = undefined;
  rig.hairTailR = undefined;
  rig.hairTailBack = undefined;
  rig.hairSideL = undefined;
  rig.hairSideR = undefined;
  rig.hairBunL = undefined;
  rig.hairBunR = undefined;
  rig.hairCrest = undefined;
  rig.hairBackAmp = 1;
  rig.hairTailAmp = 1;
  rig.hairHasDomeHat = false;
  rig.hairHasCapHat = false;

  if (!hairId || hairId === 'none') return;

  const isSlime = sp === 'slime';
  const isFrog = sp === 'frog';
  const mat = rig.hairMat;
  const shade = rig.hairShadeMat;
  const tipMat = rig.hairTipMat;
  const bandMat = rig.accentMat;
  const hasCapHat = Boolean(
    hatKey &&
      hatKey !== 'none' &&
      hatKey !== 'halo' &&
      hatKey !== 'star_circlet' &&
      hatKey !== 'earmuffs' &&
      hatKey !== 'antlers'
  );
  const isDomeHat =
    hatKey === 'beanie' ||
    hatKey === 'lantern_cap' ||
    hatKey === 'aviator' ||
    hatKey === 'mushroom' ||
    hatKey === 'nightcap' ||
    hatKey === 'straw' ||
    hatKey === 'wizard' ||
    hatKey === 'witch_moon' ||
    hatKey === 'froggy_hood' ||
    hatKey === 'pirate' ||
    hatKey === 'chef';
  rig.hairHasDomeHat = isDomeHat;
  rig.hairHasCapHat = hasCapHat;

  rig.hairGroup.scale.set(
    isSlime ? 1.05 : isFrog ? 1.12 : 1.08,
    isSlime ? 0.86 : isFrog ? 0.88 : 0.98,
    isSlime ? 1.06 : isFrog ? 1.04 : 1.0
  );
  rig.hairGroup.position.set(0, isSlime ? -0.06 : isFrog ? -0.02 : 0.01, -0.01);

  // Crown & back hair caps leave the entire face window cleanly open while framing the forehead naturally
  const addCrownCap = (rotX = -0.06) => {
    const cap = new THREE.Mesh(GEO.hairCap, mat);
    cap.rotation.x = rotX;
    cap.scale.set(1.0, isDomeHat ? 0.94 : 1.0, 1.0);
    cap.castShadow = true;
    rig.hairGroup.add(cap);
  };

  const addBackCap = (scaleY = 0.98) => {
    const back = new THREE.Mesh(GEO.hairBackCap, shade);
    back.rotation.x = -0.04;
    back.scale.set(1.0, scaleY, 1.0);
    back.castShadow = true;
    rig.hairGroup.add(back);
  };

  const addAhogeWisp = (x = 0.02, rotY = 0.35, sc = 1.0) => {
    if (isDomeHat) return;
    const wisp = new THREE.Mesh(GEO.hairAhoge, tipMat);
    wisp.position.set(x, hasCapHat ? 0.39 : 0.425, 0.01);
    wisp.rotation.set(0.08, rotY, -0.08);
    wisp.scale.setScalar(sc * (hasCapHat ? 0.8 : 1.0));
    wisp.castShadow = true;
    rig.hairGroup.add(wisp);
  };

  // Side locks hug the temples & cheeks softly with layered fine wispy strands
  const addSideLocks = (lenScale = 0.95, sweepZ = 0.08) => {
    for (const k of [-1, 1]) {
      const sideGrp = new THREE.Group();
      sideGrp.position.set(k * 0.388, 0.14, 0.05);
      const lock = new THREE.Mesh(GEO.hairLock, mat);
      lock.position.set(0, -0.13 - (lenScale - 1) * 0.05, 0.01);
      lock.rotation.set(sweepZ, 0, -k * 0.18);
      lock.scale.set(0.92, lenScale, 0.88);
      lock.castShadow = true;
      sideGrp.add(lock);

      const innerWisp = new THREE.Mesh(GEO.hairWisp, tipMat);
      innerWisp.position.set(-k * 0.032, -0.12 - (lenScale - 1) * 0.045, 0.044);
      innerWisp.rotation.set(sweepZ + 0.08, k * 0.18, -k * 0.1);
      innerWisp.scale.set(0.95, lenScale * 0.92, 0.92);
      sideGrp.add(innerWisp);

      rig.hairGroup.add(sideGrp);
      if (k < 0) rig.hairSideL = sideGrp;
      else rig.hairSideR = sideGrp;
    }
  };

  // Forehead hairline bangs framing the upper brow cleanly with layered asymmetrical wispy tips
  const addPartedBangs = (spreadX = 0.13, lenScale = 0.85) => {
    for (const k of [-1, 1]) {
      const bang = new THREE.Mesh(GEO.hairLock, mat);
      bang.position.set(k * spreadX, 0.242, 0.335);
      bang.rotation.set(-0.34, k * 0.2, k * 0.52);
      bang.scale.set(0.95, lenScale, 0.72);
      rig.hairGroup.add(bang);

      const subBang = new THREE.Mesh(GEO.hairLock, shade);
      subBang.position.set(k * (spreadX + 0.075), 0.228, 0.308);
      subBang.rotation.set(-0.28, k * 0.28, k * 0.38);
      subBang.scale.set(0.7, lenScale * 0.8, 0.58);
      rig.hairGroup.add(subBang);

      const wispTip = new THREE.Mesh(GEO.hairWisp, tipMat);
      wispTip.position.set(k * (spreadX * 0.52), 0.248, 0.352);
      wispTip.rotation.set(-0.36, k * 0.12, k * 0.34);
      wispTip.scale.set(0.92, lenScale * 0.86, 0.85);
      rig.hairGroup.add(wispTip);
    }
  };

  // ==================== 1. MALE / SHORT STYLED CUTS ====================
  if (hairId === 'spiky') {
    addCrownCap(-0.04);
    if (isDomeHat) {
      for (const [sx, sy, sz, rx, rz] of [
        [-0.2, 0.3, 0.27, 0.95, 0.55],
        [0, 0.32, 0.29, 1.02, 0],
        [0.2, 0.3, 0.27, 0.95, -0.55],
        [-0.31, 0.24, -0.06, 0.15, 1.05],
        [0.31, 0.24, -0.06, 0.15, -1.05],
        [0, 0.26, -0.34, -0.95, 0],
      ] as const) {
        const s = new THREE.Mesh(GEO.hairSpike, mat);
        s.position.set(sx, sy, sz);
        s.rotation.set(rx, 0, rz);
        s.scale.set(0.85, 0.82, 0.72);
        rig.hairGroup.add(s);
      }
    } else {
      const crownMul = hasCapHat ? 0.78 : 1.0;
      const crestGrp = new THREE.Group();
      crestGrp.position.set(0, 0.32, 0.02);
      const spikeConfigs: [number, number, number, number, number, number][] = [
        [0, 0.43 * crownMul + 0.06, 0.12, 0.42, 0, 0],
        [-0.14, 0.4 * crownMul + 0.05, 0.15, 0.48, 0, 0.42],
        [0.14, 0.4 * crownMul + 0.05, 0.15, 0.48, 0, -0.42],
        [0, 0.43 * crownMul + 0.06, -0.06, -0.18, 0, 0.08],
        [-0.23, 0.34, -0.04, 0.12, 0, 0.7],
        [0.23, 0.34, -0.04, 0.12, 0, -0.7],
        [0, 0.35, -0.24, -0.62, 0, 0],
      ];
      for (const [x, y, z, rx, ry, rz] of spikeConfigs) {
        const s = new THREE.Mesh(GEO.hairSpike, mat);
        s.position.set(x, y - 0.32, z - 0.02);
        s.rotation.set(rx, ry, rz);
        s.scale.set(0.95, 1.0 * crownMul, 0.78);
        s.castShadow = true;
        crestGrp.add(s);
      }
      rig.hairGroup.add(crestGrp);
      rig.hairCrest = crestGrp;
    }
    for (const k of [-1, 0, 1]) {
      const b = new THREE.Mesh(GEO.hairSpike, shade);
      b.position.set(k * 0.115, 0.245, 0.33);
      b.rotation.set(Math.PI - 0.36, 0, -k * 0.36);
      b.scale.set(0.72, 0.7, 0.52);
      rig.hairGroup.add(b);
    }
    addSideLocks(0.7, 0.1);
  } else if (hairId === 'quiff') {
    addCrownCap(-0.04);
    const waveLift = isDomeHat ? 0.05 : hasCapHat ? 0.02 : 0;
    const crestGrp = new THREE.Group();
    crestGrp.position.set(0, 0.32, 0.22);
    const swoop = new THREE.Mesh(GEO.hairLock, mat);
    swoop.position.set(0.05, 0.37 - waveLift - 0.32, 0.02);
    swoop.rotation.set(0.55, 0.15, 1.15);
    swoop.scale.set(isDomeHat ? 0.95 : 1.18, isDomeHat ? 1.08 : 1.36, isDomeHat ? 0.88 : 1.02);
    swoop.castShadow = true;
    crestGrp.add(swoop);

    const crest = new THREE.Mesh(GEO.hairCurl, mat);
    crest.position.set(-0.07, 0.36 - waveLift - 0.32, 0.01);
    crest.scale.set(1.05, isDomeHat ? 0.62 : 0.78, 0.95);
    crestGrp.add(crest);
    rig.hairGroup.add(crestGrp);
    if (!isDomeHat) rig.hairCrest = crestGrp;

    const bangTip = new THREE.Mesh(GEO.hairSpike, shade);
    bangTip.position.set(0.17, 0.245, 0.325);
    bangTip.rotation.set(Math.PI - 0.42, 0, -0.78);
    bangTip.scale.set(0.72, 0.75, 0.5);
    rig.hairGroup.add(bangTip);

    addSideLocks(0.68, 0.08);
  } else if (hairId === 'curtains') {
    addCrownCap(-0.04);
    addBackCap(0.95);
    addPartedBangs(0.15, 0.96);
    for (const k of [-1, 1]) {
      const cheek = new THREE.Mesh(GEO.hairSpike, shade);
      cheek.position.set(k * 0.31, 0.18, 0.22);
      cheek.rotation.set(2.85, 0, k * 0.32);
      cheek.scale.set(0.78, 0.85, 0.58);
      rig.hairGroup.add(cheek);
    }
    addSideLocks(0.88, 0.1);
  } else if (hairId === 'tousled') {
    addCrownCap(-0.04);
    addAhogeWisp(0.03, 0.25, 1.05);
    const crestGrp = new THREE.Group();
    crestGrp.position.set(0, 0.32, 0);
    const puffs: [number, number, number, number][] = isDomeHat
      ? [
          [-0.24, 0.28, 0.22, 0.82],
          [0.24, 0.28, 0.22, 0.82],
          [-0.31, 0.2, 0.04, 0.88],
          [0.31, 0.2, 0.04, 0.88],
          [-0.18, 0.28, -0.26, 0.9],
          [0.18, 0.28, -0.26, 0.9],
          [0, 0.26, -0.34, 0.92],
        ]
      : [
          [0, 0.4, 0.12, 1.05],
          [-0.17, 0.36, 0.16, 0.96],
          [0.17, 0.36, 0.16, 0.96],
          [-0.29, 0.24, 0.14, 0.88],
          [0.29, 0.24, 0.14, 0.88],
          [-0.16, 0.34, -0.22, 0.98],
          [0.16, 0.34, -0.22, 0.98],
          [0, 0.3, -0.32, 0.98],
        ];
    for (let i = 0; i < puffs.length; i++) {
      const [px, py, pz, ps] = puffs[i];
      const puff = new THREE.Mesh(i % 2 === 0 ? GEO.hairCurlRinglet : GEO.hairCurl, i % 2 === 0 ? mat : shade);
      puff.position.set(px, py - 0.32 + (i % 2 === 0 ? 0.06 : 0), pz);
      puff.rotation.set(i % 2 === 0 ? 0.35 : 0, i * 0.7, i % 2 === 0 ? (px < 0 ? 0.32 : -0.32) : 0);
      puff.scale.setScalar(ps * (i % 2 === 0 ? 0.92 : 0.96));
      puff.castShadow = true;
      crestGrp.add(puff);
    }
    rig.hairGroup.add(crestGrp);
    if (!isDomeHat) rig.hairCrest = crestGrp;

    for (const k of [-1, 0, 1]) {
      const wisp = new THREE.Mesh(GEO.hairSpike, mat);
      wisp.position.set(k * 0.105, 0.245, 0.33);
      wisp.rotation.set(Math.PI - 0.36, 0, -k * 0.3);
      wisp.scale.set(0.65, 0.64, 0.46);
      rig.hairGroup.add(wisp);
    }
  } else if (hairId === 'undercut') {
    addCrownCap(-0.04);
    const layerCount = 6;
    for (let i = 0; i < layerCount; i++) {
      const a = (i / layerCount) * Math.PI * 2;
      if (isDomeHat && Math.abs(Math.cos(a)) > 0.3) continue;
      const topLayer = new THREE.Mesh(GEO.hairSpike, i % 2 === 0 ? mat : shade);
      topLayer.position.set(Math.sin(a) * 0.22, isDomeHat ? 0.31 : 0.38, Math.cos(a) * 0.2);
      topLayer.rotation.set(Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55);
      topLayer.scale.set(0.9, isDomeHat ? 0.72 : 0.92, 0.7);
      rig.hairGroup.add(topLayer);
    }
    addSideLocks(1.05, 0.12);
    const napeTail = new THREE.Group();
    napeTail.position.set(0, 0.04, -0.37);
    for (const k of [-1, 0, 1]) {
      const flick = new THREE.Mesh(GEO.hairSpike, shade);
      flick.position.set(k * 0.12, -0.06, -0.05);
      flick.rotation.set(-2.3, 0, k * 0.25);
      flick.scale.set(0.85, 1.1, 0.62);
      napeTail.add(flick);
    }
    rig.hairGroup.add(napeTail);
    rig.hairTailBack = napeTail;
    rig.hairBackAmp = 0.62;
  } else if (hairId === 'pomp') {
    addCrownCap(-0.04);
    const pompScale = isDomeHat ? 0.72 : hasCapHat ? 0.85 : 1.0;
    const crestGrp = new THREE.Group();
    crestGrp.position.set(0, 0.34, 0.18);
    const roll = new THREE.Mesh(GEO.hairLock, mat);
    roll.position.set(0, (isDomeHat ? 0.35 : 0.4) - 0.34, (isDomeHat ? 0.26 : 0.19) - 0.18);
    roll.rotation.set(0.45, 0, Math.PI / 2);
    roll.scale.set(1.32 * pompScale, 1.28, 1.32 * pompScale);
    roll.castShadow = true;
    crestGrp.add(roll);

    const crestFront = new THREE.Mesh(GEO.hairCurl, mat);
    crestFront.position.set(0, (isDomeHat ? 0.34 : 0.38) - 0.34, 0.1);
    crestFront.scale.set(1.12, 0.8 * pompScale, 0.95);
    crestGrp.add(crestFront);
    rig.hairGroup.add(crestGrp);
    if (!isDomeHat) rig.hairCrest = crestGrp;

    addSideLocks(0.68, 0.04);

  // ==================== 2. FEMALE & LONG / EXPRESSIVE CUTS ====================
  } else if (hairId === 'bob') {
    addCrownCap(-0.04);
    addBackCap(1.04);
    addAhogeWisp(-0.02, -0.4, 0.88);
    for (const bx of [-0.16, -0.055, 0.055, 0.16]) {
      const bang = new THREE.Mesh(GEO.hairLock, mat);
      bang.position.set(bx, 0.245, 0.33);
      bang.rotation.set(-0.36, bx * 0.55, -bx * 0.42);
      bang.scale.set(0.9, 0.72, 0.64);
      rig.hairGroup.add(bang);
    }
    // Sculpted layered inward bob locks flanking temples/cheeks
    for (const k of [-1, 1]) {
      const sideGrp = new THREE.Group();
      sideGrp.position.set(k * 0.382, 0.15, 0.02);
      const bobTail = new THREE.Mesh(GEO.hairTail, mat);
      bobTail.position.set(0, -0.14, 0);
      bobTail.rotation.set(0.12, 0, -k * 0.2);
      bobTail.scale.set(1.02, 0.68, 1.05);
      bobTail.castShadow = true;
      sideGrp.add(bobTail);

      const bobInward = new THREE.Mesh(GEO.hairWisp, shade);
      bobInward.position.set(-k * 0.038, -0.17, 0.042);
      bobInward.rotation.set(0.18, k * 0.12, -k * 0.24);
      bobInward.scale.set(1.15, 1.05, 0.95);
      sideGrp.add(bobInward);

      rig.hairGroup.add(sideGrp);
      if (k < 0) rig.hairSideL = sideGrp;
      else rig.hairSideR = sideGrp;
    }
  } else if (hairId === 'twintails') {
    addCrownCap(-0.04);
    addPartedBangs(0.12, 0.78);
    addAhogeWisp(0.02, 0.42, 0.9);
    for (const k of [-1, 1]) {
      const band = new THREE.Mesh(GEO.hairBand, bandMat);
      band.position.set(k * 0.385, 0.14, -0.08);
      band.rotation.y = (k * Math.PI) / 2;
      rig.hairGroup.add(band);

      const tailGrp = new THREE.Group();
      tailGrp.position.set(k * 0.395, 0.14, -0.09);
      const upper = new THREE.Mesh(GEO.hairTail, mat);
      upper.position.set(k * 0.1, -0.15, -0.03);
      upper.rotation.set(0.12, 0, k * 0.42);
      upper.scale.set(1.12, 1.22, 1.06);
      upper.castShadow = true;
      tailGrp.add(upper);

      const secondary = new THREE.Mesh(GEO.hairTail, shade);
      secondary.position.set(k * 0.16, -0.2, -0.07);
      secondary.rotation.set(0.22, k * 0.2, k * 0.28);
      secondary.scale.set(0.84, 1.08, 0.85);
      tailGrp.add(secondary);

      const tipRinglet = new THREE.Mesh(GEO.hairCurlRinglet, tipMat);
      tipRinglet.position.set(k * 0.14, -0.16, 0.02);
      tipRinglet.rotation.z = k * 0.32;
      tipRinglet.scale.set(1.05, 1.35, 1.05);
      tailGrp.add(tipRinglet);

      rig.hairGroup.add(tailGrp);
      if (k < 0) rig.hairTailL = tailGrp;
      else rig.hairTailR = tailGrp;
    }
    addSideLocks(0.82, 0.1);
  } else if (hairId === 'ponytail') {
    addCrownCap(-0.04);
    for (const bx of [-0.14, 0, 0.14]) {
      const bang = new THREE.Mesh(GEO.hairLock, mat);
      bang.position.set(bx, 0.245, 0.33);
      bang.rotation.set(-0.36, bx * 0.42, -bx * 0.36);
      bang.scale.set(0.88, 0.7, 0.64);
      rig.hairGroup.add(bang);
    }
    addSideLocks(0.82, 0.1);

    const band = new THREE.Mesh(GEO.hairBand, bandMat);
    band.position.set(0, 0.24, -0.385);
    band.rotation.x = 0.4;
    rig.hairGroup.add(band);

    const tailGrp = new THREE.Group();
    tailGrp.position.set(0, 0.24, -0.39);
    const tailMain = new THREE.Mesh(GEO.hairTail, mat);
    tailMain.position.set(0, -0.2, -0.13);
    tailMain.rotation.x = -0.54;
    tailMain.scale.set(1.24, 1.32, 1.15);
    tailMain.castShadow = true;
    tailGrp.add(tailMain);

    const tailUnder = new THREE.Mesh(GEO.hairTail, shade);
    tailUnder.position.set(0, -0.24, -0.17);
    tailUnder.rotation.x = -0.44;
    tailUnder.scale.set(0.95, 1.18, 0.92);
    tailGrp.add(tailUnder);

    rig.hairGroup.add(tailGrp);
    rig.hairTailBack = tailGrp;
  } else if (hairId === 'long_wavy') {
    addCrownCap(-0.04);
    addBackCap(1.06);
    addPartedBangs(0.14, 0.84);
    addSideLocks(1.16, 0.1);

    const waveGrp = new THREE.Group();
    waveGrp.position.set(0, 0.04, -0.345);
    for (const k of [-1, 0, 1]) {
      const wave = new THREE.Mesh(GEO.hairTail, k === 0 ? mat : shade);
      wave.position.set(k * 0.18, -0.2, -0.03);
      wave.rotation.set(-0.2, 0, k * 0.12);
      wave.scale.set(1.22, 1.42, 0.94);
      wave.castShadow = true;
      waveGrp.add(wave);

      const curlEnd = new THREE.Mesh(GEO.hairCurlRinglet, tipMat);
      curlEnd.position.set(k * 0.2, -0.28, -0.04);
      curlEnd.rotation.set(-0.18, k * 0.4, k * 0.1);
      curlEnd.scale.set(1.12, 1.24, 1.12);
      waveGrp.add(curlEnd);
    }
    rig.hairGroup.add(waveGrp);
    rig.hairTailBack = waveGrp;
  } else if (hairId === 'space_buns') {
    addCrownCap(-0.04);
    addPartedBangs(0.14, 0.78);
    const bunX = isDomeHat ? 0.4 : 0.34;
    const bunY = isDomeHat ? 0.22 : 0.35;
    const bunS = isDomeHat ? 0.98 : 1.15;
    for (const k of [-1, 1]) {
      const bunGrp = new THREE.Group();
      bunGrp.position.set(k * bunX, bunY, -0.14);
      const bun = new THREE.Mesh(GEO.hairCurl, mat);
      bun.scale.set(1.12 * bunS, 1.08 * bunS, 1.08 * bunS);
      bun.castShadow = true;
      bunGrp.add(bun);

      const swirl = new THREE.Mesh(GEO.hairSpiral, shade);
      swirl.position.set(0, 0.06, 0);
      swirl.rotation.x = Math.PI * 0.42;
      swirl.scale.set(0.68 * bunS, 0.35 * bunS, 0.68 * bunS);
      bunGrp.add(swirl);

      const wrap = new THREE.Mesh(GEO.hairBand, bandMat);
      wrap.position.set(k * -0.02, -0.06, 0);
      wrap.rotation.set(Math.PI / 2, k * 0.38, 0);
      wrap.scale.setScalar(1.22 * bunS);
      bunGrp.add(wrap);
      rig.hairGroup.add(bunGrp);
      if (k < 0) rig.hairBunL = bunGrp;
      else rig.hairBunR = bunGrp;
    }
    addSideLocks(0.88, 0.1);
  } else if (hairId === 'braids') {
    addCrownCap(-0.04);
    addBackCap(0.95);
    addPartedBangs(0.14, 0.8);
    rig.hairTailAmp = 0.82;
    for (const k of [-1, 1]) {
      const braidGrp = new THREE.Group();
      braidGrp.position.set(k * 0.392, 0.06, 0.02);

      const plaitA = new THREE.Mesh(GEO.hairPlaitBraid, mat);
      plaitA.position.set(k * 0.02, 0, 0.01);
      plaitA.rotation.set(0.08, 0, k * 0.12);
      plaitA.scale.set(1.08, 1.08, 1.05);
      plaitA.castShadow = true;
      braidGrp.add(plaitA);

      const plaitB = new THREE.Mesh(GEO.hairPlaitBraid, shade);
      plaitB.position.set(k * 0.025, 0, 0.012);
      plaitB.rotation.set(0.08, Math.PI * 0.65, k * 0.12);
      plaitB.scale.set(1.02, 1.06, 1.0);
      braidGrp.add(plaitB);

      const tie = new THREE.Mesh(GEO.hairBand, bandMat);
      tie.position.set(k * 0.062, -0.37, 0.04);
      tie.rotation.x = Math.PI / 2;
      tie.scale.setScalar(0.55);
      braidGrp.add(tie);

      const tip = new THREE.Mesh(GEO.hairWisp, tipMat);
      tip.position.set(k * 0.065, -0.42, 0.045);
      tip.scale.set(1.05, 0.72, 1.0);
      braidGrp.add(tip);

      rig.hairGroup.add(braidGrp);
      if (k < 0) rig.hairTailL = braidGrp;
      else rig.hairTailR = braidGrp;
    }
  } else if (hairId === 'hime') {
    addCrownCap(-0.04);
    addBackCap(1.06);
    for (const bx of [-0.17, -0.085, 0, 0.085, 0.17]) {
      const bang = new THREE.Mesh(GEO.hairLock, mat);
      bang.position.set(bx, 0.242, 0.33);
      bang.rotation.set(-0.35, bx * 0.4, -bx * 0.15);
      bang.scale.set(0.86, 0.68, 0.62);
      rig.hairGroup.add(bang);
    }
    for (const k of [-1, 1]) {
      const sideGrp = new THREE.Group();
      sideGrp.position.set(k * 0.382, 0.14, 0.05);
      const himeLock = new THREE.Mesh(GEO.hairTail, mat);
      himeLock.position.set(0, -0.18, 0);
      himeLock.rotation.z = -k * 0.06;
      himeLock.scale.set(0.92, 0.9, 0.76);
      himeLock.castShadow = true;
      sideGrp.add(himeLock);
      rig.hairGroup.add(sideGrp);
      if (k < 0) rig.hairSideL = sideGrp;
      else rig.hairSideR = sideGrp;
    }
    const backVeil = new THREE.Group();
    backVeil.position.set(0, 0.04, -0.345);
    for (const k of [-1, 0, 1]) {
      const veil = new THREE.Mesh(GEO.hairTail, k === 0 ? mat : shade);
      veil.position.set(k * 0.19, -0.2, -0.04);
      veil.rotation.x = -0.18;
      veil.scale.set(1.22, 1.48, 0.78);
      backVeil.add(veil);
    }
    rig.hairGroup.add(backVeil);
    rig.hairTailBack = backVeil;
    rig.hairBackAmp = 0.86;
  } else if (hairId === 'pixie_curl') {
    addCrownCap(-0.04);
    addAhogeWisp(0.02, 0.18, 0.95);
    const sweep = new THREE.Mesh(GEO.hairLock, mat);
    sweep.position.set(-0.06, 0.245, 0.33);
    sweep.rotation.set(-0.36, -0.18, -0.75);
    sweep.scale.set(0.95, 1.04, 0.68);
    rig.hairGroup.add(sweep);

    for (const k of [-1, 1]) {
      const sideGrp = new THREE.Group();
      sideGrp.position.set(k * 0.382, 0.12, 0.02);
      const earCurl = new THREE.Mesh(GEO.hairCurl, shade);
      earCurl.position.set(0, -0.08, 0);
      earCurl.scale.set(0.76, 0.98, 0.85);
      sideGrp.add(earCurl);
      rig.hairGroup.add(sideGrp);
      if (k < 0) rig.hairSideL = sideGrp;
      else rig.hairSideR = sideGrp;
    }
  } else if (hairId === 'fluffy_afro') {
    const ringCount = 10;
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      if (Math.cos(a) > 0.32) continue;
      const ringlet = new THREE.Mesh(GEO.hairCurlRinglet, i % 2 === 0 ? mat : shade);
      ringlet.position.set(Math.sin(a) * 0.37, 0.24, Math.cos(a) * 0.35 - 0.04);
      ringlet.rotation.set(0.12, a, 0);
      ringlet.scale.set(1.22, 1.15, 1.22);
      ringlet.castShadow = true;
      rig.hairGroup.add(ringlet);
    }
    if (!isDomeHat) {
      const crestGrp = new THREE.Group();
      crestGrp.position.set(0, 0.34, -0.02);
      const topCount = 6;
      for (let i = 0; i < topCount; i++) {
        const a = (i / topCount) * Math.PI * 2 + 0.35;
        const puff = new THREE.Mesh(GEO.hairCurl, i % 2 === 0 ? shade : mat);
        puff.position.set(Math.sin(a) * 0.22, (hasCapHat ? 0.34 : 0.37) - 0.34, Math.cos(a) * 0.2 - 0.01);
        puff.scale.setScalar(hasCapHat ? 0.92 : 1.1);
        puff.castShadow = true;
        crestGrp.add(puff);
      }
      rig.hairGroup.add(crestGrp);
      rig.hairCrest = crestGrp;
    } else {
      addCrownCap(-0.04);
    }
  } else if (hairId === 'prince_part') {
    addCrownCap(-0.04);
    addBackCap(0.98);
    addAhogeWisp(-0.02, -0.22, 0.88);
    const swoosh = new THREE.Mesh(GEO.hairLock, mat);
    swoosh.position.set(0.08, 0.245, 0.33);
    swoosh.rotation.set(-0.34, 0.22, 0.78);
    swoosh.scale.set(1.06, 1.18, 0.74);
    rig.hairGroup.add(swoosh);
    addSideLocks(0.86, 0.1);
  } else if (hairId === 'twin_drills') {
    addCrownCap(-0.04);
    addPartedBangs(0.14, 0.78);
    addAhogeWisp(0.0, 0.3, 0.92);
    for (const k of [-1, 1]) {
      const band = new THREE.Mesh(GEO.hairBand, bandMat);
      band.position.set(k * 0.385, 0.14, -0.06);
      band.rotation.y = (k * Math.PI) / 2;
      rig.hairGroup.add(band);

      const drillGrp = new THREE.Group();
      drillGrp.position.set(k * 0.405, 0.14, -0.06);

      const helix = new THREE.Mesh(GEO.hairSpiral, mat);
      helix.position.set(k * 0.09, -0.04, -0.02);
      helix.rotation.z = k * 0.22;
      helix.scale.set(1.18, 1.12, 1.18);
      helix.castShadow = true;
      drillGrp.add(helix);

      const innerCore = new THREE.Mesh(GEO.hairTail, shade);
      innerCore.position.set(k * 0.09, -0.2, -0.02);
      innerCore.rotation.z = k * 0.16;
      innerCore.scale.set(0.68, 0.95, 0.68);
      drillGrp.add(innerCore);

      rig.hairGroup.add(drillGrp);
      if (k < 0) rig.hairTailL = drillGrp;
      else rig.hairTailR = drillGrp;
    }
    addSideLocks(0.75, 0.08);
  } else if (hairId === 'messy_bun') {
    addCrownCap(-0.04);
    addBackCap(0.95);
    addPartedBangs(0.13, 0.78);
    addSideLocks(0.86, 0.12);
    addAhogeWisp(-0.03, -0.35, 0.85);
    const bunGrp = new THREE.Group();
    bunGrp.position.set(0, isDomeHat ? 0.22 : 0.38, isDomeHat ? -0.34 : -0.14);
    const bun = new THREE.Mesh(GEO.hairCurl, mat);
    bun.scale.set(1.32, 1.12, 1.18);
    bun.castShadow = true;
    bunGrp.add(bun);
    const swirl = new THREE.Mesh(GEO.hairSpiral, shade);
    swirl.position.set(0, 0.06, 0);
    swirl.rotation.x = Math.PI * 0.45;
    swirl.scale.set(0.82, 0.38, 0.82);
    bunGrp.add(swirl);
    const wrap = new THREE.Mesh(GEO.hairBand, bandMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = -0.05;
    wrap.scale.setScalar(1.3);
    bunGrp.add(wrap);
    rig.hairGroup.add(bunGrp);
    rig.hairTailBack = bunGrp;
    rig.hairBackAmp = 0.45;
  } else if (hairId === 'braid_crown') {
    addCrownCap(-0.04);
    addBackCap(1.0);
    addPartedBangs(0.15, 0.76);
    addSideLocks(0.82, 0.1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const arcSeg = new THREE.Mesh(GEO.hairPlaitBraid, i % 2 === 0 ? mat : shade);
      arcSeg.position.set(Math.sin(a) * 0.345, isDomeHat ? 0.275 : 0.315, Math.cos(a) * 0.325 - 0.02);
      arcSeg.rotation.set(Math.PI / 2, -a + Math.PI / 2, 0);
      arcSeg.scale.set(0.86, 0.65, 0.86);
      rig.hairGroup.add(arcSeg);
    }
  } else if (hairId === 'glam_waves') {
    addCrownCap(-0.04);
    addBackCap(1.06);
    addAhogeWisp(0.03, 0.28, 0.92);
    const waveBang = new THREE.Mesh(GEO.hairLock, mat);
    waveBang.position.set(0.08, 0.245, 0.33);
    waveBang.rotation.set(-0.34, 0.22, 0.68);
    waveBang.scale.set(1.1, 1.18, 0.78);
    rig.hairGroup.add(waveBang);
    addSideLocks(1.22, 0.08);
    const cascadeGrp = new THREE.Group();
    cascadeGrp.position.set(0, 0.05, -0.35);
    for (const k of [-1, 0, 1]) {
      const strand = new THREE.Mesh(GEO.hairTail, k === 0 ? mat : shade);
      strand.position.set(k * 0.2, -0.22, -0.02);
      strand.rotation.set(-0.18, 0, k * 0.14);
      strand.scale.set(1.28, 1.48, 0.96);
      strand.castShadow = true;
      cascadeGrp.add(strand);

      const curl = new THREE.Mesh(GEO.hairCurlRinglet, tipMat);
      curl.position.set(k * 0.22, -0.29, -0.03);
      curl.rotation.set(-0.14, k * 0.3, k * 0.12);
      curl.scale.set(1.18, 1.32, 1.18);
      cascadeGrp.add(curl);
    }
    rig.hairGroup.add(cascadeGrp);
    rig.hairTailBack = cascadeGrp;
    rig.hairBackAmp = 1.05;
  } else if (hairId === 'idol_ponytail') {
    addCrownCap(-0.04);
    addPartedBangs(0.14, 0.82);
    addSideLocks(0.95, 0.09);
    const highBand = new THREE.Mesh(GEO.hairBand, bandMat);
    highBand.position.set(0, 0.28, -0.36);
    highBand.rotation.x = 0.52;
    highBand.scale.setScalar(1.18);
    rig.hairGroup.add(highBand);

    const cascade = new THREE.Group();
    cascade.position.set(0, 0.28, -0.37);
    const topSweep = new THREE.Mesh(GEO.hairTail, mat);
    topSweep.position.set(0, -0.22, -0.14);
    topSweep.rotation.x = -0.58;
    topSweep.scale.set(1.36, 1.52, 1.2);
    topSweep.castShadow = true;
    cascade.add(topSweep);

    const tipSweep = new THREE.Mesh(GEO.hairTail, tipMat);
    tipSweep.position.set(0, -0.32, -0.18);
    tipSweep.rotation.x = -0.48;
    tipSweep.scale.set(1.02, 1.36, 0.98);
    cascade.add(tipSweep);
    rig.hairGroup.add(cascade);
    rig.hairTailBack = cascade;
    rig.hairTailAmp = 1.15;
  } else if (hairId === 'sleek_curtain') {
    addCrownCap(-0.04);
    addBackCap(1.05);
    addPartedBangs(0.16, 1.02);
    addSideLocks(1.18, 0.04);
    const backSheet = new THREE.Group();
    backSheet.position.set(0, 0.04, -0.35);
    for (const k of [-1, 0, 1]) {
      const sheet = new THREE.Mesh(GEO.hairTail, k === 0 ? mat : shade);
      sheet.position.set(k * 0.16, -0.2, -0.03);
      sheet.rotation.x = -0.14;
      sheet.scale.set(1.22, 1.38, 0.68);
      backSheet.add(sheet);
    }
    rig.hairGroup.add(backSheet);
    rig.hairTailBack = backSheet;
  } else if (hairId === 'ribbon_halfup') {
    addCrownCap(-0.04);
    addBackCap(1.0);
    addPartedBangs(0.14, 0.85);
    addSideLocks(1.12, 0.08);
    const halfTie = new THREE.Group();
    halfTie.position.set(0, 0.18, -0.37);
    const bowCenter = new THREE.Mesh(GEO.pom, bandMat);
    bowCenter.scale.setScalar(0.62);
    halfTie.add(bowCenter);
    for (const k of [-1, 1]) {
      const loop = new THREE.Mesh(GEO.wingPetal, bandMat);
      loop.position.set(k * 0.09, 0.01, -0.02);
      loop.rotation.z = k * 0.22;
      loop.scale.set(0.68, 0.44, 0.34);
      halfTie.add(loop);
    }
    const flowTail = new THREE.Mesh(GEO.hairTail, tipMat);
    flowTail.position.set(0, -0.22, -0.06);
    flowTail.rotation.x = -0.25;
    flowTail.scale.set(1.16, 1.28, 0.9);
    halfTie.add(flowTail);
    rig.hairGroup.add(halfTie);
    rig.hairTailBack = halfTie;
  }
}

function rebuildEyewearParts(rig: MochiRig, sp: string, eyewearId: string): void {
  clearGroup(rig.eyewearGroup);
  if (!eyewearId || eyewearId === 'none') return;

  const isFrog = sp === 'frog';
  const isAxolotl = sp === 'axolotl';
  const isOwl = sp === 'owl';
  const isSlime = sp === 'slime';
  const eyY = isFrog ? 0.34 : isSlime ? -0.008 : -0.004;
  const eyZ = isFrog ? 0.345 : isSlime ? 0.395 : 0.422;
  const spanX = isFrog ? 0.225 : isAxolotl ? 0.126 : isOwl ? 0.102 : 0.112;

  const frameMat = rig.eyewearMat;
  const tintMat = rig.eyewearTintMat;

  if (eyewearId === 'round') {
    for (const k of [-1, 1]) {
      const rim = new THREE.Mesh(GEO.glassesRim, frameMat);
      rim.position.set(k * spanX, eyY, eyZ);
      rim.rotation.y = k * 0.16;
      rim.scale.setScalar(isFrog ? 0.88 : 0.86);
      rig.eyewearGroup.add(rim);

      const lens = new THREE.Mesh(GEO.spotDisc, STATIC_MAT.lensGlass);
      lens.position.set(k * spanX, eyY, eyZ - 0.004);
      lens.rotation.y = k * 0.16;
      lens.scale.set(1.48, 1.48, 0.2);
      rig.eyewearGroup.add(lens);

      const temple = new THREE.Mesh(GEO.glassesBridge, frameMat);
      temple.position.set(k * (spanX + 0.135), eyY + 0.01, eyZ - 0.11);
      temple.rotation.y = Math.PI / 2 - k * 0.16;
      temple.scale.set(1, 2.4, 1);
      rig.eyewearGroup.add(temple);
    }
    const bridge = new THREE.Mesh(GEO.glassesBridge, frameMat);
    bridge.position.set(0, eyY + 0.012, eyZ + 0.014);
    bridge.scale.set(isFrog ? 2.4 : 0.88, 1.0, 1.0);
    rig.eyewearGroup.add(bridge);
  } else if (eyewearId === 'monocle') {
    const rim = new THREE.Mesh(GEO.glassesRim, STATIC_MAT.frameGold);
    rim.position.set(spanX, eyY, eyZ + 0.004);
    rim.rotation.y = 0.16;
    rim.scale.setScalar(isFrog ? 0.92 : 0.9);
    rig.eyewearGroup.add(rim);

    const lens = new THREE.Mesh(GEO.spotDisc, STATIC_MAT.lensGlass);
    lens.position.set(spanX, eyY, eyZ);
    lens.rotation.y = 0.16;
    lens.scale.set(1.52, 1.52, 0.2);
    rig.eyewearGroup.add(lens);

    const chain = new THREE.Mesh(GEO.glassesBridge, STATIC_MAT.frameGold);
    chain.position.set(spanX + 0.095, eyY - 0.08, eyZ - 0.015);
    chain.rotation.z = Math.PI / 2 - 0.18;
    chain.scale.set(0.65, 2.2, 0.65);
    rig.eyewearGroup.add(chain);
  } else if (eyewearId === 'sleep_mask') {
    const mask = new THREE.Mesh(GEO.sleepMask, tintMat);
    mask.position.set(0, eyY + 0.165, eyZ - 0.045);
    mask.rotation.x = -0.38;
    mask.scale.set(isFrog ? 1.28 : 1.02, 0.92, 1.0);
    rig.eyewearGroup.add(mask);

    const strap = new THREE.Mesh(GEO.headbandArch, frameMat);
    strap.position.set(0, eyY + 0.14, 0.0);
    strap.rotation.x = Math.PI / 2 - 0.25;
    strap.scale.set(1.18, 1.08, 1.0);
    rig.eyewearGroup.add(strap);
  } else {
    const lensGeo =
      eyewearId === 'heart_shades'
        ? GEO.heartLens
        : eyewearId === 'star_shades'
        ? GEO.starLens
        : eyewearId === 'cat_eye'
        ? GEO.catEyeRim
        : GEO.shadesLens;
    const isTinted = eyewearId === 'heart_shades' || eyewearId === 'star_shades' || eyewearId === 'cat_eye';
    for (const k of [-1, 1]) {
      const lens = new THREE.Mesh(lensGeo, isTinted ? tintMat : STATIC_MAT.lensDark);
      lens.position.set(k * spanX, eyY, eyZ + 0.008);
      lens.rotation.y = k * 0.16;
      if (eyewearId === 'cat_eye') {
        lens.scale.set(k * 0.96, 0.96, 1.0);
      } else {
        lens.scale.set(0.9, 0.9, 1.0);
      }
      rig.eyewearGroup.add(lens);

      const browTrim = new THREE.Mesh(GEO.glassesBridge, frameMat);
      browTrim.position.set(k * spanX, eyY + 0.062, eyZ + 0.015);
      browTrim.rotation.y = k * 0.16;
      browTrim.scale.set(2.1, 1.0, 1.0);
      rig.eyewearGroup.add(browTrim);

      const temple = new THREE.Mesh(GEO.glassesBridge, frameMat);
      temple.position.set(k * (spanX + 0.135), eyY + 0.02, eyZ - 0.105);
      temple.rotation.y = Math.PI / 2 - k * 0.16;
      temple.scale.set(1.2, 2.4, 1.2);
      rig.eyewearGroup.add(temple);
    }
    const bridge = new THREE.Mesh(GEO.glassesBridge, frameMat);
    bridge.position.set(0, eyY + 0.04, eyZ + 0.02);
    bridge.scale.set(isFrog ? 2.5 : 0.96, 1.1, 1.1);
    rig.eyewearGroup.add(bridge);
  }
}

function rebuildHairAccParts(rig: MochiRig, hairAccId: string, sp: string, hatKey: string): void {
  clearGroup(rig.hairAccGroup);
  if (!hairAccId || hairAccId === 'none') return;

  const accMat = rig.hairAccMat;
  const goldMat = STATIC_MAT.frameGold;
  const whiteMat = STATIC_MAT.white;
  const yLift = hatKey && hatKey !== 'none' ? 0.04 : 0;
  const isFrog = sp === 'frog';
  const yBase = (isFrog ? 0.34 : 0.36) + yLift;

  if (hairAccId === 'side_bow') {
    const grp = new THREE.Group();
    grp.position.set(-0.27, yBase - 0.05, 0.19);
    grp.rotation.set(0.15, -0.45, 0.35);
    const knot = new THREE.Mesh(GEO.pom, accMat);
    knot.scale.setScalar(0.58);
    grp.add(knot);
    for (const k of [-1, 1]) {
      const wing = new THREE.Mesh(GEO.wingPetal, accMat);
      wing.position.set(k * 0.085, 0.01, 0);
      wing.rotation.z = k * 0.2;
      wing.scale.set(0.65, 0.42, 0.32);
      grp.add(wing);
    }
    rig.hairAccGroup.add(grp);
  } else if (hairAccId === 'pearl_clips') {
    for (let i = 0; i < 3; i++) {
      const pearl = new THREE.Mesh(GEO.pearlBead, whiteMat);
      pearl.position.set(-0.24 - i * 0.032, 0.25 - i * 0.022, 0.26 - i * 0.025);
      pearl.scale.setScalar(0.95 - i * 0.08);
      rig.hairAccGroup.add(pearl);
    }
  } else if (hairAccId === 'star_pins') {
    for (const [px, py, pz, sc] of [
      [0.24, 0.26, 0.24, 0.5],
      [0.29, 0.21, 0.2, 0.36],
    ] as const) {
      const star = new THREE.Mesh(GEO.starLens, accMat);
      star.position.set(px, py, pz);
      star.rotation.y = 0.55;
      star.scale.setScalar(sc);
      rig.hairAccGroup.add(star);
    }
  } else if (hairAccId === 'tiara') {
    const arch = new THREE.Mesh(GEO.tiaraArch, goldMat);
    arch.position.set(0, yBase + 0.02, 0.18);
    arch.rotation.x = 0.18;
    rig.hairAccGroup.add(arch);
    for (const [gx, gy, sc] of [
      [0, yBase + 0.19, 0.65],
      [-0.085, yBase + 0.16, 0.45],
      [0.085, yBase + 0.16, 0.45],
    ] as const) {
      const gem = new THREE.Mesh(GEO.gemFacet, accMat);
      gem.position.set(gx, gy, 0.21);
      gem.scale.setScalar(sc);
      rig.hairAccGroup.add(gem);
    }
  } else if (hairAccId === 'flower_crown') {
    for (let i = -2; i <= 2; i++) {
      const ang = i * 0.42;
      const fl = new THREE.Mesh(GEO.flowerPetal, i % 2 === 0 ? accMat : whiteMat);
      fl.position.set(Math.sin(ang) * 0.31, yBase - 0.01, Math.cos(ang) * 0.28);
      fl.rotation.set(0.35, ang, 0);
      fl.scale.setScalar(1.05);
      rig.hairAccGroup.add(fl);
    }
  } else if (hairAccId === 'velvet_band') {
    const band = new THREE.Mesh(GEO.headbandArch, accMat);
    band.position.set(0, 0.08, 0.04);
    band.rotation.z = -0.05;
    band.scale.set(1.22, 1.18, 1.15);
    rig.hairAccGroup.add(band);
  } else if (hairAccId === 'butterfly_clips') {
    for (const k of [-1, 1]) {
      const bGrp = new THREE.Group();
      bGrp.position.set(k * 0.27, 0.25, 0.21);
      bGrp.rotation.set(0.18, k * 0.48, -k * 0.25);
      for (const wk of [-1, 1]) {
        const w = new THREE.Mesh(GEO.wingPetal, accMat);
        w.position.set(wk * 0.032, 0.01, 0);
        w.rotation.z = wk * 0.42;
        w.scale.set(0.42, 0.36, 0.2);
        bGrp.add(w);
      }
      rig.hairAccGroup.add(bGrp);
    }
  }
}

function rebuildNeckAccParts(rig: MochiRig, neckAccId: string, isSlime: boolean): void {
  clearGroup(rig.neckAccGroup);
  if (!neckAccId || neckAccId === 'none') return;

  const yNeck = isSlime ? 0.445 : 0.558;
  const matJ = rig.jewelryMat;

  if (neckAccId === 'pearl_necklace') {
    const count = 11;
    for (let i = 0; i < count; i++) {
      const a = -1.25 + (i / (count - 1)) * 2.5;
      const bead = new THREE.Mesh(GEO.pearlBead, STATIC_MAT.white);
      bead.position.set(Math.sin(a) * 0.24, yNeck - Math.cos(a) * 0.03, Math.cos(a) * 0.23 + 0.04);
      bead.scale.setScalar(0.88);
      rig.neckAccGroup.add(bead);
    }
  } else if (neckAccId === 'ribbon_choker' || neckAccId === 'gold_chain') {
    const band = new THREE.Mesh(
      GEO.chokerBand,
      neckAccId === 'gold_chain' ? STATIC_MAT.frameGold : matJ
    );
    band.position.set(0, yNeck, 0.015);
    band.rotation.x = Math.PI / 2 + 0.1;
    band.scale.set(isSlime ? 1.16 : 1.04, 1.04, neckAccId === 'gold_chain' ? 1.25 : 0.9);
    rig.neckAccGroup.add(band);

    const clasp = new THREE.Mesh(
      neckAccId === 'gold_chain' ? GEO.pearlBead : GEO.gemFacet,
      neckAccId === 'gold_chain' ? STATIC_MAT.frameGold : STATIC_MAT.white
    );
    clasp.position.set(0, yNeck - 0.04, 0.255);
    clasp.scale.setScalar(0.62);
    rig.neckAccGroup.add(clasp);
  } else if (neckAccId === 'gem_pendant' || neckAccId === 'heart_locket') {
    const chain = new THREE.Mesh(GEO.chokerBand, STATIC_MAT.frameGold);
    chain.position.set(0, yNeck + 0.005, 0.015);
    chain.rotation.x = Math.PI / 2 + 0.14;
    chain.scale.set(isSlime ? 1.15 : 1.02, 1.02, 0.55);
    rig.neckAccGroup.add(chain);

    const charm = new THREE.Mesh(
      neckAccId === 'heart_locket' ? GEO.heartLens : GEO.gemFacet,
      matJ
    );
    charm.position.set(0, yNeck - 0.068, 0.285);
    charm.scale.setScalar(neckAccId === 'heart_locket' ? 0.52 : 0.72);
    rig.neckAccGroup.add(charm);
  }
}

function applyFabricToMat(
  mat: THREE.MeshStandardMaterial,
  kind: FabricKind,
  outPattern = 'solid',
  bumpScale = 0.01
): void {
  const fm = getPatternedFabricMaps(kind, outPattern);
  const changed = mat.map !== fm.map || mat.bumpMap !== fm.bumpMap;
  mat.map = fm.map;
  mat.bumpMap = fm.bumpMap;
  mat.bumpScale = bumpScale;
  if (changed) mat.needsUpdate = true;
}

function rebuildOutfitParts(
  rig: MochiRig,
  top: string,
  bottom: string,
  layer: string,
  shoes: string,
  outPattern: string,
  isSlime: boolean
): void {
  clearGroup(rig.outfitGroup);
  clearGroup(rig.leftShoeGroup);
  clearGroup(rig.rightShoeGroup);
  clearGroup(rig.leftSleeveGroup);
  clearGroup(rig.rightSleeveGroup);
  rig.outfitCapeMesh = undefined;
  rig.outfitTailMesh = undefined;
  rig.outfitWingL = undefined;
  rig.outfitWingR = undefined;

  const hasLongSleeves =
    top === 'hoodie' ||
    top === 'cardigan' ||
    top === 'blazer' ||
    top === 'varsity' ||
    top === 'peacoat' ||
    top === 'tunic' ||
    top === 'kimono_top' ||
    top === 'blouse' ||
    top === 'sailor_top' ||
    top === 'parka' ||
    top === 'velvet_jacket' ||
    top === 'popstar_crop';

  const armMat =
    top === 'varsity'
      ? rig.outfitMat2
      : top === 'sailor_top'
      ? STATIC_MAT.white
      : hasLongSleeves
      ? rig.outfitMat1
      : rig.mainMat;
  rig.leftArm.material = armMat;
  rig.rightArm.material = armMat;

  const armX = hasLongSleeves ? 0.298 : 0.282;
  rig.armBaseX = armX;
  rig.leftArmPivot.position.x = -armX;
  rig.rightArmPivot.position.x = armX;
  rig.leftArm.position.set(0, 0, 0);
  rig.rightArm.position.set(0, 0, 0);

  const hasPants =
    bottom === 'trousers' ||
    bottom === 'jeans' ||
    bottom === 'shorts' ||
    bottom === 'cargo_pants' ||
    bottom === 'high_waist_flare';
  const hasSkirt =
    bottom === 'pleated_skirt' ||
    bottom === 'flared_skirt' ||
    bottom === 'petal_skirt' ||
    bottom === 'hakama' ||
    bottom === 'sequin_mini' ||
    bottom === 'tulle_gown';
  const hasBottom = hasPants || hasSkirt;
  const tuckedW = hasSkirt ? 0.99 : hasPants ? 1.03 : 1.07;

  // Bind tactile woven fabric textures + optional couture prints to outfit materials
  const topFabric: FabricKind =
    top === 'hoodie' || top === 'parka' || top === 'popstar_crop'
      ? 'fleece'
      : top === 'cardigan'
      ? 'knit'
      : top === 'kimono_top' ||
        top === 'tunic' ||
        top === 'blouse' ||
        top === 'corset_top' ||
        top === 'sequin_bodice' ||
        top === 'velvet_jacket' ||
        top === 'ballerina_leotard'
      ? 'brocade'
      : top === 'overalls_bib'
      ? 'denim'
      : 'cotton';
  const bottomFabric: FabricKind =
    bottom === 'jeans'
      ? 'denim'
      : bottom === 'pleated_skirt' ||
        bottom === 'flared_skirt' ||
        bottom === 'petal_skirt' ||
        bottom === 'hakama' ||
        bottom === 'sequin_mini' ||
        bottom === 'tulle_gown'
      ? 'brocade'
      : 'cotton';
  const trimFabric: FabricKind =
    shoes === 'boots' ||
    shoes === 'loafers' ||
    shoes === 'mary_janes' ||
    shoes === 'star_heels' ||
    shoes === 'platform_boots' ||
    layer === 'backpack'
      ? 'leather'
      : 'cotton';
  const softFabric: FabricKind = layer === 'scarf' ? 'knit' : topFabric;

  applyFabricToMat(
    rig.outfitMat1,
    topFabric,
    outPattern,
    topFabric === 'knit' || topFabric === 'fleece' ? 0.013 : 0.009
  );
  applyFabricToMat(
    rig.outfitMat2,
    bottom !== 'none' ? bottomFabric : layer === 'scarf' ? 'knit' : 'cotton',
    outPattern,
    bottomFabric === 'denim' ? 0.012 : 0.009
  );
  applyFabricToMat(rig.outfitMat3, trimFabric, 'solid', trimFabric === 'leather' ? 0.011 : 0.008);
  applyFabricToMat(rig.outfitSoftMat, softFabric, 'solid', 0.01);

  rig.outfitGroup.scale.set(isSlime ? 1.18 : 1.0, isSlime ? 0.96 : 1.0, isSlime ? 1.24 : 1.0);
  rig.outfitGroup.position.set(0, isSlime ? -0.05 : 0, 0);

  const goldMat = STATIC_MAT.gold;
  const whiteMat = STATIC_MAT.white;
  const creamMat = STATIC_MAT.cream;
  const redMat = STATIC_MAT.red;
  const darkMat = STATIC_MAT.eyeDark;
  const glassMat = STATIC_MAT.glass;
  const mat1 = rig.outfitMat1;
  const mat2 = rig.outfitMat2;
  const mat3 = rig.outfitMat3;

  // Arm-pivoted 3D sleeves, cuffs, and sculpted articulated plush paws (thumb, 3 fingers, paw pad)
  if (!isSlime) {
    for (const [sleeveGrp, k] of [
      [rig.leftSleeveGroup, -1],
      [rig.rightSleeveGroup, 1],
    ] as const) {
      // Plush articulated digits & thumb on hand tip (always visible at palm/cuff)
      const handMat = rig.mainMat;
      const thumb = new THREE.Mesh(GEO.handThumb, handMat);
      thumb.position.set(-k * 0.054, -0.194, 0.032);
      thumb.rotation.set(0.32, 0, k * 0.62);
      sleeveGrp.add(thumb);

      for (let fi = 0; fi < 3; fi++) {
        const fAng = (fi - 1) * 0.34;
        const finger = new THREE.Mesh(GEO.handFinger, handMat);
        finger.position.set(
          Math.sin(fAng) * 0.032,
          -0.214 + (fi === 1 ? -0.005 : 0.002),
          0.02 + Math.cos(fAng) * 0.016
        );
        finger.rotation.set(0.45, 0, -Math.sin(fAng) * 0.24);
        finger.scale.set(0.92, fi === 1 ? 1.02 : 0.88, 0.92);
        sleeveGrp.add(finger);
      }

      if (!hasLongSleeves) {
        const pawPad = new THREE.Mesh(GEO.handPawPad, STATIC_MAT.pink);
        pawPad.position.set(0, -0.198, 0.058);
        pawPad.scale.set(0.88, 0.72, 0.42);
        sleeveGrp.add(pawPad);
      }
      if (top === 'tshirt' || top === 'ballerina_leotard') {
        const shortSleeve = new THREE.Mesh(GEO.outfitPuffSleeve, mat1);
        shortSleeve.position.set(0, -0.012, 0);
        shortSleeve.scale.set(0.86, 0.72, 0.86);
        shortSleeve.castShadow = true;
        sleeveGrp.add(shortSleeve);
      } else if (top === 'blouse' || top === 'corset_top' || top === 'sequin_bodice') {
        const puff = new THREE.Mesh(GEO.outfitPuffSleeve, top === 'corset_top' ? whiteMat : mat1);
        puff.position.set(0, -0.015, 0);
        puff.scale.set(0.95, 0.96, 0.95);
        puff.castShadow = true;
        sleeveGrp.add(puff);

        const laceCuff = new THREE.Mesh(GEO.outfitCuff, top === 'sequin_bodice' ? goldMat : whiteMat);
        laceCuff.position.set(0, -0.11, 0);
        laceCuff.rotation.x = Math.PI / 2;
        laceCuff.scale.set(0.82, 0.82, 0.78);
        sleeveGrp.add(laceCuff);
      } else if (top === 'kimono_top') {
        const drape = new THREE.Mesh(GEO.outfitPuffSleeve, mat1);
        drape.position.set(0, -0.04, 0);
        drape.scale.set(1.04, 1.48, 1.24);
        drape.castShadow = true;
        sleeveGrp.add(drape);

        const trimCuff = new THREE.Mesh(GEO.outfitCuff, mat2);
        trimCuff.position.set(0, -0.195, 0);
        trimCuff.rotation.x = Math.PI / 2;
        trimCuff.scale.set(0.94, 1.05, 0.92);
        sleeveGrp.add(trimCuff);
      } else if (
        top === 'hoodie' ||
        top === 'parka' ||
        top === 'varsity' ||
        top === 'cardigan' ||
        top === 'blazer' ||
        top === 'peacoat' ||
        top === 'sailor_top' ||
        top === 'velvet_jacket' ||
        top === 'popstar_crop'
      ) {
        const cuffMat =
          top === 'parka' || top === 'sailor_top'
            ? whiteMat
            : top === 'hoodie' || top === 'varsity' || top === 'blazer' || top === 'velvet_jacket' || top === 'popstar_crop'
            ? mat2
            : mat1;
        const cuff = new THREE.Mesh(GEO.outfitCuff, cuffMat);
        cuff.position.set(0, -0.2, 0);
        cuff.rotation.x = Math.PI / 2;
        cuff.scale.set(0.86, 0.86, 0.95);
        sleeveGrp.add(cuff);
      }
    }
  }

  // ==================== 1. BOTTOMS (Trousers, Jeans, Shorts, Cargo Pants, Skirts, Gown, Tutu) ====================
  if (
    bottom === 'trousers' ||
    bottom === 'jeans' ||
    bottom === 'shorts' ||
    bottom === 'cargo_pants' ||
    bottom === 'high_waist_flare'
  ) {
    const hipMat = mat2;
    const hips = new THREE.Mesh(GEO.outfitTunic, hipMat);
    hips.position.set(0, 0.21, 0);
    hips.scale.set(1.09, bottom === 'shorts' ? 0.44 : 0.56, 1.05);
    hips.castShadow = true;
    rig.outfitGroup.add(hips);

    const belt = new THREE.Mesh(GEO.outfitBelt, bottom === 'high_waist_flare' ? goldMat : mat3);
    belt.position.set(0, bottom === 'high_waist_flare' ? 0.31 : 0.295, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.07, 1.03, 0.85);
    rig.outfitGroup.add(belt);

    if (bottom === 'jeans' || bottom === 'cargo_pants' || bottom === 'high_waist_flare') {
      const buckle = new THREE.Mesh(GEO.pom, goldMat);
      buckle.position.set(0, 0.295, 0.41);
      buckle.scale.set(0.62, 0.52, 0.3);
      rig.outfitGroup.add(buckle);
    }

    if (!isSlime) {
      const legLen = bottom === 'shorts' ? 0.48 : 0.68;
      const legY = bottom === 'shorts' ? 0.195 : 0.155;
      for (const k of [-1, 1]) {
        const leg = new THREE.Mesh(GEO.pantLeg, hipMat);
        leg.position.set(k * 0.14, legY, 0.02);
        leg.scale.set(
          bottom === 'high_waist_flare' ? 1.15 : 1.05,
          legLen,
          bottom === 'high_waist_flare' ? 1.18 : 1.08
        );
        rig.outfitGroup.add(leg);

        if (bottom === 'cargo_pants') {
          const pocket = new THREE.Mesh(GEO.outfitBib, mat1);
          pocket.position.set(k * 0.24, 0.17, 0.04);
          pocket.rotation.y = (k * Math.PI) / 2;
          pocket.scale.set(0.36, 0.32, 0.52);
          rig.outfitGroup.add(pocket);
        } else if (bottom === 'jeans') {
          const cuff = new THREE.Mesh(GEO.shoeCuff, whiteMat);
          cuff.position.set(k * 0.14, 0.098, 0.02);
          cuff.scale.set(1.12, 0.35, 1.15);
          rig.outfitGroup.add(cuff);
        } else if (bottom === 'high_waist_flare') {
          const bell = new THREE.Mesh(GEO.shoeCuff, hipMat);
          bell.position.set(k * 0.14, 0.09, 0.02);
          bell.scale.set(1.28, 0.65, 1.28);
          rig.outfitGroup.add(bell);
        }
      }
    }
  } else if (bottom === 'pleated_skirt' || bottom === 'sequin_mini') {
    const skirt = new THREE.Mesh(GEO.skirtCone, mat2);
    skirt.position.set(0, bottom === 'sequin_mini' ? 0.22 : 0.2, 0);
    skirt.scale.set(1.02, bottom === 'sequin_mini' ? 0.8 : 0.96, 1.02);
    skirt.castShadow = true;
    rig.outfitGroup.add(skirt);

    const waist = new THREE.Mesh(GEO.outfitBelt, bottom === 'sequin_mini' ? goldMat : mat1);
    waist.position.set(0, 0.31, 0);
    waist.rotation.x = Math.PI / 2;
    waist.scale.set(0.95, 0.95, 0.9);
    rig.outfitGroup.add(waist);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pleat = new THREE.Mesh(
        bottom === 'sequin_mini' ? GEO.gemFacet : GEO.skirtPleat,
        bottom === 'sequin_mini' ? goldMat : mat1
      );
      pleat.position.set(Math.sin(a) * 0.39, 0.19, Math.cos(a) * 0.39);
      pleat.rotation.y = a;
      pleat.rotation.x = -0.22;
      pleat.scale.setScalar(bottom === 'sequin_mini' ? 0.42 : 1);
      if (bottom !== 'sequin_mini') pleat.scale.set(0.45, 0.92, 0.45);
      rig.outfitGroup.add(pleat);
    }
    const hem = new THREE.Mesh(GEO.outfitBelt, bottom === 'sequin_mini' ? mat1 : whiteMat);
    hem.position.set(0, bottom === 'sequin_mini' ? 0.11 : 0.085, 0);
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.22, 1.22, 0.55);
    rig.outfitGroup.add(hem);
  } else if (bottom === 'flared_skirt' || bottom === 'tulle_gown') {
    const gown = new THREE.Mesh(
      bottom === 'tulle_gown' ? GEO.ballgownSkirt : GEO.skirtFlare,
      mat2
    );
    gown.position.set(0, bottom === 'tulle_gown' ? 0.16 : 0.18, 0);
    gown.scale.set(bottom === 'tulle_gown' ? 1.12 : 1.05, 1.0, bottom === 'tulle_gown' ? 1.12 : 1.05);
    gown.castShadow = true;
    rig.outfitGroup.add(gown);

    const peplum = new THREE.Mesh(GEO.skirtTutu, mat1);
    peplum.position.set(0, 0.27, 0);
    peplum.scale.set(1.06, 0.95, 1.06);
    rig.outfitGroup.add(peplum);

    if (bottom === 'tulle_gown') {
      const ruffle = new THREE.Mesh(GEO.skirtTutu, whiteMat);
      ruffle.position.set(0, 0.14, 0);
      ruffle.scale.set(1.26, 0.85, 1.26);
      rig.outfitGroup.add(ruffle);
    }

    const hem = new THREE.Mesh(GEO.outfitBelt, goldMat);
    hem.position.set(0, 0.04, 0);
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.42, 1.42, 0.65);
    rig.outfitGroup.add(hem);
  } else if (bottom === 'petal_skirt') {
    const baseSkirt = new THREE.Mesh(GEO.skirtCone, mat2);
    baseSkirt.position.set(0, 0.19, 0);
    baseSkirt.scale.set(1.02, 0.92, 1.02);
    baseSkirt.castShadow = true;
    rig.outfitGroup.add(baseSkirt);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(GEO.flowerPetal, i % 2 === 0 ? mat1 : mat2);
      petal.position.set(Math.sin(a) * 0.38, 0.25, Math.cos(a) * 0.38);
      petal.rotation.y = a;
      petal.rotation.x = Math.PI - 0.36;
      petal.scale.set(2.1, 1.65, 1.1);
      rig.outfitGroup.add(petal);
    }
  } else if (bottom === 'hakama') {
    const robeHem = new THREE.Mesh(GEO.skirtCone, mat1);
    robeHem.position.set(0, 0.19, 0);
    robeHem.scale.set(0.95, 0.9, 0.95);
    robeHem.castShadow = true;
    rig.outfitGroup.add(robeHem);
  }

  // ==================== 2. TOPS ====================
  if (top === 'tshirt' || top === 'popstar_crop') {
    const tee = new THREE.Mesh(GEO.outfitTunic, mat1);
    tee.position.set(0, top === 'popstar_crop' ? 0.41 : hasBottom ? 0.38 : 0.36, 0);
    tee.scale.set(tuckedW, top === 'popstar_crop' ? 0.56 : hasBottom ? 0.66 : 0.72, tuckedW - 0.02);
    tee.castShadow = true;
    rig.outfitGroup.add(tee);

    const collar = new THREE.Mesh(GEO.outfitCollar, top === 'popstar_crop' ? goldMat : whiteMat);
    collar.position.set(0, isSlime ? 0.46 : 0.555, 0);
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1.02, 0.98, 0.75);
    rig.outfitGroup.add(collar);

    const emblem = new THREE.Mesh(top === 'popstar_crop' ? GEO.starLens : GEO.pom, goldMat);
    emblem.position.set(top === 'popstar_crop' ? 0 : 0.11, 0.43, 0.365);
    emblem.scale.set(0.55, 0.55, 0.28);
    rig.outfitGroup.add(emblem);
  } else if (top === 'sequin_bodice' || top === 'ballerina_leotard') {
    const bodice = new THREE.Mesh(GEO.outfitTunic, mat1);
    bodice.position.set(0, hasBottom ? 0.38 : 0.36, 0);
    bodice.scale.set(tuckedW, hasBottom ? 0.68 : 0.74, tuckedW - 0.02);
    bodice.castShadow = true;
    rig.outfitGroup.add(bodice);

    const sashCol = top === 'sequin_bodice' ? goldMat : mat2;
    const belt = new THREE.Mesh(GEO.outfitBelt, sashCol);
    belt.position.set(0, 0.31, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.04, 1.0, 0.95);
    rig.outfitGroup.add(belt);

    for (const [gx, gy] of [
      [-0.08, 0.45],
      [0, 0.47],
      [0.08, 0.45],
    ] as const) {
      const gem = new THREE.Mesh(GEO.gemFacet, top === 'sequin_bodice' ? goldMat : whiteMat);
      gem.position.set(gx, gy, 0.365);
      gem.scale.setScalar(0.38);
      rig.outfitGroup.add(gem);
    }
  } else if (top === 'velvet_jacket') {
    const jacket = new THREE.Mesh(GEO.outfitTunic, mat1);
    jacket.position.set(0, 0.35, 0);
    jacket.scale.set(1.12, 0.88, 1.07);
    jacket.castShadow = true;
    rig.outfitGroup.add(jacket);

    const lapelV = new THREE.Mesh(GEO.outfitBib, goldMat);
    lapelV.position.set(0, 0.44, 0.35);
    lapelV.scale.set(0.4, 0.65, 0.65);
    rig.outfitGroup.add(lapelV);

    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(GEO.pom, goldMat);
      btn.position.set(0.08, 0.46 - b * 0.09, 0.39);
      btn.scale.set(0.35, 0.35, 0.25);
      rig.outfitGroup.add(btn);
    }
  } else if (top === 'hoodie') {
    const body = new THREE.Mesh(GEO.outfitTunic, mat1);
    body.position.set(0, 0.36, 0);
    body.scale.set(1.11, 0.84, 1.07);
    body.castShadow = true;
    rig.outfitGroup.add(body);

    const hood = new THREE.Mesh(GEO.scarfTorus, mat1);
    hood.position.set(0, isSlime ? 0.46 : 0.555, -0.05);
    hood.rotation.x = Math.PI / 2 + 0.18;
    hood.scale.set(1.12, 1.14, 1.05);
    rig.outfitGroup.add(hood);

    const pocket = new THREE.Mesh(GEO.outfitBib, mat2);
    pocket.position.set(0, 0.29, 0.385);
    pocket.scale.set(0.75, 0.45, 0.45);
    rig.outfitGroup.add(pocket);

    for (const k of [-1, 1]) {
      const string = new THREE.Mesh(GEO.outfitStrap, whiteMat);
      string.position.set(k * 0.06, 0.45, 0.37);
      string.scale.set(0.28, 0.48, 0.35);
      rig.outfitGroup.add(string);
    }
  } else if (top === 'cardigan') {
    const body = new THREE.Mesh(GEO.outfitTunic, mat1);
    body.position.set(0, 0.36, 0);
    body.scale.set(1.1, 0.82, 1.06);
    body.castShadow = true;
    rig.outfitGroup.add(body);

    const shirt = new THREE.Mesh(GEO.outfitBib, whiteMat);
    shirt.position.set(0, 0.41, 0.34);
    shirt.scale.set(0.45, 0.85, 0.65);
    rig.outfitGroup.add(shirt);

    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(GEO.pom, creamMat);
      btn.position.set(0.05, 0.46 - b * 0.09, 0.39);
      btn.scale.set(0.35, 0.35, 0.22);
      rig.outfitGroup.add(btn);
    }
  } else if (top === 'blazer' || top === 'peacoat') {
    const jacket = new THREE.Mesh(GEO.outfitTunic, mat1);
    jacket.position.set(0, 0.35, 0);
    jacket.scale.set(1.12, 0.88, 1.07);
    jacket.castShadow = true;
    rig.outfitGroup.add(jacket);

    const shirtV = new THREE.Mesh(GEO.outfitBib, whiteMat);
    shirtV.position.set(0, 0.44, 0.345);
    shirtV.scale.set(0.44, 0.68, 0.72);
    rig.outfitGroup.add(shirtV);

    for (const k of [-1, 1]) {
      const lapel = new THREE.Mesh(GEO.outfitStrap, top === 'peacoat' ? mat1 : mat2);
      lapel.position.set(k * 0.085, 0.46, 0.368);
      lapel.rotation.set(-0.2, 0, k * 0.42);
      lapel.scale.set(0.75, 0.72, 0.55);
      rig.outfitGroup.add(lapel);

      if (top === 'peacoat') {
        for (let row = 0; row < 2; row++) {
          const brass = new THREE.Mesh(GEO.pom, goldMat);
          brass.position.set(k * 0.09, 0.38 - row * 0.1, 0.4);
          brass.scale.set(0.38, 0.38, 0.24);
          rig.outfitGroup.add(brass);
        }
      }
    }
  } else if (top === 'vest') {
    const shirt = new THREE.Mesh(GEO.outfitTunic, creamMat);
    shirt.position.set(0, hasBottom ? 0.38 : 0.36, 0);
    shirt.scale.set(tuckedW, hasBottom ? 0.7 : 0.76, tuckedW - 0.02);
    rig.outfitGroup.add(shirt);

    for (const k of [-1, 1]) {
      const panel = new THREE.Mesh(GEO.outfitBib, mat1);
      panel.position.set(k * 0.15, 0.38, 0.25);
      panel.rotation.y = k * 0.42;
      panel.scale.set(0.55, 0.92, 1.3);
      rig.outfitGroup.add(panel);
    }
  } else if (top === 'varsity') {
    const jacket = new THREE.Mesh(GEO.outfitTunic, mat1);
    jacket.position.set(0, 0.36, 0);
    jacket.scale.set(1.12, 0.84, 1.07);
    jacket.castShadow = true;
    rig.outfitGroup.add(jacket);

    const collarRib = new THREE.Mesh(GEO.outfitCollar, mat2);
    collarRib.position.set(0, isSlime ? 0.45 : 0.545, 0);
    collarRib.rotation.x = Math.PI / 2;
    collarRib.scale.set(1.04, 1.0, 0.88);
    rig.outfitGroup.add(collarRib);

    const hemRib = new THREE.Mesh(GEO.outfitBelt, mat2);
    hemRib.position.set(0, 0.23, 0);
    hemRib.rotation.x = Math.PI / 2;
    hemRib.scale.set(1.11, 1.07, 0.95);
    rig.outfitGroup.add(hemRib);

    const placket = new THREE.Mesh(GEO.outfitStrap, mat2);
    placket.position.set(0, 0.37, 0.39);
    placket.scale.set(0.42, 0.95, 0.4);
    rig.outfitGroup.add(placket);

    const letterBadge = new THREE.Mesh(GEO.pom, goldMat);
    letterBadge.position.set(-0.12, 0.43, 0.38);
    letterBadge.scale.set(0.65, 0.65, 0.28);
    rig.outfitGroup.add(letterBadge);
  } else if (top === 'tunic') {
    const tunic = new THREE.Mesh(GEO.outfitTunic, mat1);
    tunic.position.set(0, 0.34, 0);
    tunic.scale.set(1.12, 0.92, 1.07);
    tunic.castShadow = true;
    rig.outfitGroup.add(tunic);

    const goldTrim = new THREE.Mesh(GEO.outfitCollar, goldMat);
    goldTrim.position.set(0, isSlime ? 0.45 : 0.535, 0);
    goldTrim.rotation.x = Math.PI / 2;
    goldTrim.scale.set(1.05, 1.0, 0.92);
    rig.outfitGroup.add(goldTrim);

    const belt = new THREE.Mesh(GEO.outfitBelt, mat2);
    belt.position.set(0, 0.28, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.12, 1.07, 1.2);
    rig.outfitGroup.add(belt);

    const clasp = new THREE.Mesh(GEO.pom, goldMat);
    clasp.position.set(0, 0.28, 0.42);
    clasp.scale.set(0.68, 0.58, 0.35);
    rig.outfitGroup.add(clasp);
  } else if (top === 'blouse') {
    const bodice = new THREE.Mesh(GEO.outfitTunic, mat1);
    bodice.position.set(0, hasBottom ? 0.39 : 0.37, 0);
    bodice.scale.set(hasSkirt ? 1.0 : hasPants ? 1.04 : 1.08, hasBottom ? 0.68 : 0.74, hasSkirt ? 0.98 : 1.04);
    bodice.castShadow = true;
    rig.outfitGroup.add(bodice);

    const ruffleCollar = new THREE.Mesh(GEO.scarfTorus, whiteMat);
    ruffleCollar.position.set(0, isSlime ? 0.46 : 0.555, 0);
    ruffleCollar.rotation.x = Math.PI / 2;
    ruffleCollar.scale.set(1.06, 1.02, 0.85);
    rig.outfitGroup.add(ruffleCollar);

    const gem = new THREE.Mesh(GEO.pom, mat2);
    gem.position.set(0, 0.45, 0.372);
    gem.scale.set(0.65, 0.65, 0.4);
    rig.outfitGroup.add(gem);
  } else if (top === 'corset_top') {
    const blouseUnder = new THREE.Mesh(GEO.outfitTunic, whiteMat);
    blouseUnder.position.set(0, 0.39, 0);
    blouseUnder.scale.set(hasSkirt ? 0.98 : 1.04, 0.65, hasSkirt ? 0.96 : 1.01);
    rig.outfitGroup.add(blouseUnder);

    const corset = new THREE.Mesh(GEO.outfitTunic, mat1);
    corset.position.set(0, hasSkirt ? 0.35 : 0.33, 0);
    corset.scale.set(hasSkirt ? 1.01 : 1.06, hasSkirt ? 0.56 : 0.62, hasSkirt ? 0.99 : 1.04);
    corset.castShadow = true;
    rig.outfitGroup.add(corset);

    for (let r = 0; r < 3; r++) {
      const lace = new THREE.Mesh(GEO.outfitStrap, mat2);
      lace.position.set(0, 0.41 - r * 0.06, hasSkirt ? 0.365 : 0.382);
      lace.rotation.z = Math.PI / 2;
      lace.scale.set(0.28, 0.45, 0.35);
      rig.outfitGroup.add(lace);
    }
  } else if (top === 'sailor_top') {
    const shirt = new THREE.Mesh(GEO.outfitTunic, whiteMat);
    shirt.position.set(0, hasBottom ? 0.38 : 0.36, 0);
    shirt.scale.set(tuckedW, hasBottom ? 0.66 : 0.72, tuckedW - 0.02);
    rig.outfitGroup.add(shirt);

    const backFlap = new THREE.Mesh(GEO.outfitFlap, mat1);
    backFlap.position.set(0, isSlime ? 0.41 : 0.495, -0.22);
    backFlap.rotation.x = 0.24;
    rig.outfitGroup.add(backFlap);

    const backTrim = new THREE.Mesh(GEO.outfitFlap, whiteMat);
    backTrim.position.set(0, isSlime ? 0.405 : 0.49, -0.235);
    backTrim.rotation.x = 0.24;
    backTrim.scale.set(1.07, 1.07, 0.75);
    rig.outfitGroup.add(backTrim);

    for (const k of [-1, 1]) {
      const lapel = new THREE.Mesh(GEO.outfitStrap, mat1);
      lapel.position.set(k * 0.12, isSlime ? 0.39 : 0.47, 0.305);
      lapel.rotation.set(-0.28, 0, k * 0.54);
      lapel.scale.set(1.15, 0.85, 1.0);
      rig.outfitGroup.add(lapel);

      const bowWing = new THREE.Mesh(GEO.earDisc, redMat);
      bowWing.position.set(k * 0.085, isSlime ? 0.34 : 0.42, 0.38);
      bowWing.scale.set(0.7, 0.5, 0.3);
      bowWing.rotation.z = k * 0.28;
      rig.outfitGroup.add(bowWing);

      const ribbon = new THREE.Mesh(GEO.outfitStrap, redMat);
      ribbon.position.set(k * 0.04, isSlime ? 0.25 : 0.33, 0.385);
      ribbon.rotation.set(-0.15, 0, -k * 0.22);
      ribbon.scale.set(0.45, 0.48, 0.45);
      rig.outfitGroup.add(ribbon);
    }

    const bowKnot = new THREE.Mesh(GEO.pom, redMat);
    bowKnot.position.set(0, isSlime ? 0.34 : 0.42, 0.39);
    bowKnot.scale.setScalar(0.68);
    rig.outfitGroup.add(bowKnot);
  } else if (top === 'kimono_top') {
    const robe = new THREE.Mesh(GEO.outfitTunic, mat1);
    robe.position.set(0, 0.31, 0);
    robe.scale.set(1.12, 0.92, 1.06);
    robe.castShadow = true;
    rig.outfitGroup.add(robe);

    const obi = new THREE.Mesh(GEO.outfitBelt, mat2);
    obi.position.set(0, 0.28, 0);
    obi.rotation.x = Math.PI / 2;
    obi.scale.set(1.12, 1.07, 1.75);
    rig.outfitGroup.add(obi);

    const obiKnot = new THREE.Mesh(GEO.outfitFlap, mat2);
    obiKnot.position.set(0, 0.29, -0.41);
    obiKnot.scale.set(0.58, 0.72, 1.1);
    rig.outfitGroup.add(obiKnot);

    const obiClasp = new THREE.Mesh(GEO.pom, goldMat);
    obiClasp.position.set(0, 0.28, 0.425);
    obiClasp.scale.set(0.8, 0.7, 0.45);
    rig.outfitGroup.add(obiClasp);

    for (const k of [-1, 1]) {
      const lapel = new THREE.Mesh(GEO.outfitStrap, whiteMat);
      lapel.position.set(k * 0.08, 0.43, 0.365);
      lapel.rotation.set(-0.2, 0, k * 0.56);
      lapel.scale.set(0.78, 0.78, 0.75);
      rig.outfitGroup.add(lapel);
    }
  } else if (top === 'overalls_bib') {
    const bib = new THREE.Mesh(GEO.outfitBib, mat1);
    bib.position.set(0, 0.39, 0.345);
    bib.rotation.x = -0.16;
    bib.scale.set(0.95, 0.9, 1.0);
    rig.outfitGroup.add(bib);

    const pocket = new THREE.Mesh(GEO.outfitBib, whiteMat);
    pocket.position.set(0, 0.35, 0.382);
    pocket.rotation.x = -0.16;
    pocket.scale.set(0.48, 0.38, 0.4);
    rig.outfitGroup.add(pocket);

    for (const k of [-1, 1]) {
      const btn = new THREE.Mesh(GEO.pom, goldMat);
      btn.position.set(k * 0.105, 0.48, 0.365);
      btn.scale.set(0.45, 0.45, 0.25);
      rig.outfitGroup.add(btn);

      const strapFront = new THREE.Mesh(GEO.outfitStrap, mat1);
      strapFront.position.set(k * 0.135, 0.49, 0.24);
      strapFront.rotation.x = 0.65;
      strapFront.scale.set(0.95, 0.92, 0.95);
      rig.outfitGroup.add(strapFront);

      const strapBack = new THREE.Mesh(GEO.outfitStrap, mat1);
      strapBack.position.set(k * 0.135, 0.43, -0.27);
      strapBack.rotation.x = -0.52;
      strapBack.scale.set(0.95, 1.0, 0.95);
      rig.outfitGroup.add(strapBack);
    }
  } else if (top === 'apron') {
    const skirt = new THREE.Mesh(GEO.outfitTunic, whiteMat);
    skirt.position.set(0, 0.26, 0.04);
    skirt.scale.set(1.06, 0.72, 1.06);
    skirt.castShadow = true;
    rig.outfitGroup.add(skirt);

    const bib = new THREE.Mesh(GEO.outfitBib, whiteMat);
    bib.position.set(0, 0.39, 0.355);
    bib.rotation.x = -0.15;
    bib.scale.set(0.9, 0.88, 1.0);
    rig.outfitGroup.add(bib);

    const halter = new THREE.Mesh(GEO.outfitCollar, mat2);
    halter.position.set(0, isSlime ? 0.44 : 0.545, 0.02);
    halter.rotation.x = Math.PI / 2;
    halter.scale.set(0.98, 0.96, 0.85);
    rig.outfitGroup.add(halter);

    const belt = new THREE.Mesh(GEO.outfitBelt, mat2);
    belt.position.set(0, 0.3, 0.01);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.09, 1.07, 1.05);
    rig.outfitGroup.add(belt);

    const pocket = new THREE.Mesh(GEO.outfitBib, mat2);
    pocket.position.set(0, 0.24, 0.4);
    pocket.scale.set(0.55, 0.42, 0.45);
    rig.outfitGroup.add(pocket);

    const badge = new THREE.Mesh(GEO.pom, goldMat);
    badge.position.set(0, 0.43, 0.39);
    badge.scale.set(0.55, 0.55, 0.3);
    rig.outfitGroup.add(badge);
  } else if (top === 'parka') {
    const coat = new THREE.Mesh(GEO.outfitTunic, mat1);
    coat.position.set(0, 0.32, 0);
    coat.scale.set(1.14, 0.96, 1.08);
    coat.castShadow = true;
    rig.outfitGroup.add(coat);

    const furCollar = new THREE.Mesh(GEO.scarfTorus, whiteMat);
    furCollar.position.set(0, isSlime ? 0.45 : 0.535, -0.01);
    furCollar.rotation.x = Math.PI / 2;
    furCollar.scale.set(1.14, 1.08, 1.12);
    rig.outfitGroup.add(furCollar);

    const furHem = new THREE.Mesh(GEO.outfitBelt, whiteMat);
    furHem.position.set(0, 0.15, 0);
    furHem.rotation.x = Math.PI / 2;
    furHem.scale.set(1.13, 1.08, 1.35);
    rig.outfitGroup.add(furHem);

    const zipper = new THREE.Mesh(GEO.outfitStrap, goldMat);
    zipper.position.set(0, 0.33, 0.395);
    zipper.scale.set(0.35, 1.15, 0.55);
    rig.outfitGroup.add(zipper);
  }

  // ==================== 3. OUTERWEAR / NECK / BACK LAYERS ====================
  if (layer === 'scarf') {
    const scarfMat = top !== 'none' ? mat2 : mat1;
    const scarf = new THREE.Mesh(GEO.scarfTorus, scarfMat);
    scarf.position.set(0, isSlime ? 0.44 : 0.57, 0);
    scarf.rotation.x = Math.PI / 2;
    scarf.scale.set(1.06, 1.02, 1.08);
    rig.outfitGroup.add(scarf);

    const knot = new THREE.Mesh(GEO.pom, scarfMat);
    knot.position.set(0.05, isSlime ? 0.41 : 0.53, 0.34);
    knot.scale.set(1.3, 0.95, 1.1);
    rig.outfitGroup.add(knot);

    const tail = new THREE.Mesh(GEO.outfitStrap, scarfMat);
    tail.position.set(0.11, isSlime ? 0.27 : 0.37, 0.38);
    tail.rotation.set(-0.22, 0, 0.22);
    tail.scale.set(1.25, 0.98, 1.15);
    rig.outfitGroup.add(tail);
    rig.outfitTailMesh = tail;

    const fringe = new THREE.Mesh(GEO.outfitStrap, whiteMat);
    fringe.position.set(0.145, isSlime ? 0.14 : 0.23, 0.405);
    fringe.rotation.set(-0.22, 0, 0.22);
    fringe.scale.set(1.25, 0.18, 1.18);
    rig.outfitGroup.add(fringe);

    const shortTail = new THREE.Mesh(GEO.outfitStrap, scarfMat);
    shortTail.position.set(-0.02, isSlime ? 0.3 : 0.41, 0.375);
    shortTail.rotation.set(-0.2, 0, -0.18);
    shortTail.scale.set(1.05, 0.65, 1.0);
    rig.outfitGroup.add(shortTail);
  } else if (layer === 'bowtie') {
    const bowCol = top !== 'none' ? mat2 : mat1;
    for (const k of [-1, 1]) {
      const wing = new THREE.Mesh(GEO.wingPetal, bowCol);
      wing.position.set(k * 0.08, isSlime ? 0.39 : 0.51, 0.38);
      wing.rotation.z = k * 0.22;
      wing.scale.set(0.66, 0.44, 0.32);
      rig.outfitGroup.add(wing);
    }
    const knot = new THREE.Mesh(GEO.pom, goldMat);
    knot.position.set(0, isSlime ? 0.39 : 0.51, 0.395);
    knot.scale.setScalar(0.5);
    rig.outfitGroup.add(knot);
  } else if (layer === 'necktie') {
    const knot = new THREE.Mesh(GEO.pom, mat2);
    knot.position.set(0, isSlime ? 0.41 : 0.52, 0.375);
    knot.scale.set(0.62, 0.55, 0.45);
    rig.outfitGroup.add(knot);

    const blade = new THREE.Mesh(GEO.tieBlade, mat2);
    blade.position.set(0, isSlime ? 0.29 : 0.4, 0.39);
    blade.rotation.set(-0.18, 0, Math.PI);
    blade.scale.set(1.1, 1.0, 0.5);
    rig.outfitGroup.add(blade);
  } else if (layer === 'bell_collar') {
    const colMat = top !== 'none' ? mat2 : mat1;
    const band = new THREE.Mesh(GEO.outfitCollar, colMat);
    band.position.set(0, isSlime ? 0.45 : 0.56, 0);
    band.rotation.x = Math.PI / 2;
    band.scale.set(1.04, 1.0, 0.72);
    rig.outfitGroup.add(band);

    const bell = new THREE.Mesh(GEO.pom, goldMat);
    bell.position.set(0, isSlime ? 0.4 : 0.505, 0.36);
    bell.scale.setScalar(0.88);
    rig.outfitGroup.add(bell);
  } else if (layer === 'cape' || layer === 'royal_cape' || layer === 'star_cloak') {
    const isRoyal = layer === 'royal_cape';
    const isStar = layer === 'star_cloak';
    const capeMat = top !== 'none' ? mat2 : mat1;
    const cape = new THREE.Mesh(GEO.outfitCape, capeMat);
    cape.position.set(0, 0.34, -0.04);
    cape.rotation.x = 0.18;
    cape.scale.set(isRoyal || isStar ? 1.12 : 1.04, isRoyal || isStar ? 1.08 : 1.0, 1.02);
    cape.castShadow = true;
    rig.outfitGroup.add(cape);
    rig.outfitCapeMesh = cape;

    const mantle = new THREE.Mesh(GEO.outfitCollar, isRoyal ? whiteMat : isStar ? goldMat : capeMat);
    mantle.position.set(0, isSlime ? 0.45 : 0.555, -0.02);
    mantle.rotation.x = Math.PI / 2 + 0.12;
    mantle.scale.set(1.18, 1.04, 0.92);
    rig.outfitGroup.add(mantle);

    if (isStar) {
      for (const [sx, sy, sz] of [[-0.14, 0.34, -0.45], [0.15, 0.25, -0.47], [0, 0.19, -0.49]]) {
        const star = new THREE.Mesh(GEO.spotDisc, goldMat);
        star.position.set(sx, sy, sz);
        star.scale.setScalar(0.62);
        rig.outfitGroup.add(star);
      }
    }

    const chestCord = new THREE.Mesh(GEO.outfitStrap, goldMat);
    chestCord.position.set(0, isSlime ? 0.43 : 0.525, 0.31);
    chestCord.rotation.z = Math.PI / 2;
    chestCord.scale.set(0.45, 1.15, 0.55);
    rig.outfitGroup.add(chestCord);

    for (const k of [-1, 1]) {
      const clasp = new THREE.Mesh(GEO.pom, goldMat);
      clasp.position.set(k * 0.16, isSlime ? 0.44 : 0.535, 0.28);
      clasp.scale.setScalar(0.75);
      rig.outfitGroup.add(clasp);
    }
  } else if (layer === 'backpack') {
    const packMat = top !== 'none' ? mat3 : mat1;
    const pack = new THREE.Mesh(GEO.packBox, packMat);
    pack.position.set(0, 0.36, -0.37);
    pack.scale.set(1.12, 1.06, 1.08);
    pack.castShadow = true;
    rig.outfitGroup.add(pack);

    const roll = new THREE.Mesh(GEO.outfitRoll, whiteMat);
    roll.position.set(0, 0.56, -0.37);
    roll.rotation.z = Math.PI / 2;
    rig.outfitGroup.add(roll);

    const buckle = new THREE.Mesh(GEO.pom, goldMat);
    buckle.position.set(0, 0.38, -0.49);
    buckle.scale.set(0.75, 0.75, 0.4);
    rig.outfitGroup.add(buckle);

    for (const k of [-1, 1]) {
      const frontStrap = new THREE.Mesh(GEO.outfitStrap, packMat);
      frontStrap.position.set(k * 0.175, 0.42, 0.285);
      frontStrap.rotation.set(0.32, 0, -k * 0.12);
      frontStrap.scale.set(0.85, 1.05, 0.85);
      rig.outfitGroup.add(frontStrap);
    }
  } else if (layer === 'back_bow') {
    const bowMat = mat2;
    const center = new THREE.Mesh(GEO.pom, bowMat);
    center.position.set(0, 0.3, -0.38);
    center.scale.set(0.85, 0.85, 0.65);
    rig.outfitGroup.add(center);

    for (const k of [-1, 1]) {
      const wing = new THREE.Mesh(GEO.wingPetal, bowMat);
      wing.position.set(k * 0.13, 0.32, -0.4);
      wing.rotation.z = k * 0.25;
      wing.scale.set(0.95, 0.68, 0.38);
      rig.outfitGroup.add(wing);

      const ribbon = new THREE.Mesh(GEO.outfitStrap, bowMat);
      ribbon.position.set(k * 0.08, 0.18, -0.41);
      ribbon.rotation.set(0.24, 0, -k * 0.28);
      ribbon.scale.set(0.65, 0.72, 0.4);
      rig.outfitGroup.add(ribbon);
    }
  } else if (layer === 'fairy_wings' || layer === 'angel_wings') {
    const isAngel = layer === 'angel_wings';
    const wingL = new THREE.Group();
    wingL.position.set(-0.18, 0.45, -0.32);
    const wingR = new THREE.Group();
    wingR.position.set(0.18, 0.45, -0.32);
    for (const [wg, k] of [[wingL, -1], [wingR, 1]] as const) {
      const upper = new THREE.Mesh(GEO.wingPetal, isAngel ? whiteMat : glassMat);
      upper.position.set(k * (isAngel ? 0.22 : 0.18), isAngel ? 0.12 : 0.1, -0.06);
      upper.rotation.set(0.2, k * 0.35, -k * (isAngel ? 0.42 : 0.55));
      upper.scale.set(isAngel ? 1.55 : 1.35, isAngel ? 0.98 : 0.9, 0.18);
      upper.castShadow = true;
      wg.add(upper);

      const lower = new THREE.Mesh(GEO.wingPetal, isAngel ? creamMat : mat2);
      lower.position.set(k * (isAngel ? 0.16 : 0.14), -0.08, -0.06);
      lower.rotation.set(0.15, k * 0.3, k * 0.45);
      lower.scale.set(isAngel ? 1.1 : 0.95, 0.68, 0.16);
      wg.add(lower);
      rig.outfitGroup.add(wg);
    }
    rig.outfitWingL = wingL;
    rig.outfitWingR = wingR;
  } else if (layer === 'sash') {
    const belt = new THREE.Mesh(GEO.outfitBelt, mat2);
    belt.position.set(0, 0.28, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.12, 1.07, 1.45);
    rig.outfitGroup.add(belt);

    const clasp = new THREE.Mesh(GEO.pom, goldMat);
    clasp.position.set(0, 0.28, 0.42);
    clasp.scale.set(0.7, 0.65, 0.38);
    rig.outfitGroup.add(clasp);
  }

  // ==================== 4. SCULPTED FOOTWEAR ====================
  if (!isSlime && shoes !== 'none') {
    for (const [shoeGrp, k] of [[rig.leftShoeGroup, -1], [rig.rightShoeGroup, 1]] as const) {
      const upperMat =
        shoes === 'boots' ? mat3 : shoes === 'loafers' ? mat3 : shoes === 'sneakers' ? mat1 : mat2;
      const upper = new THREE.Mesh(GEO.shoeUpper, upperMat);
      upper.position.set(0, 0.008, 0.01);
      upper.scale.set(1.06, 0.78, 1.36);
      upper.castShadow = true;
      shoeGrp.add(upper);

      const sole = new THREE.Mesh(GEO.shoeSole, shoes === 'sneakers' ? whiteMat : darkMat);
      sole.position.set(0, -0.068, 0.01);
      sole.scale.set(1.06, shoes === 'boots' ? 1.25 : 1.0, 1.38);
      shoeGrp.add(sole);

      if (shoes === 'sneakers') {
        const toe = new THREE.Mesh(GEO.shoeUpper, whiteMat);
        toe.position.set(0, 0.004, 0.095);
        toe.scale.set(0.78, 0.58, 0.72);
        shoeGrp.add(toe);

        const tongue = new THREE.Mesh(GEO.outfitBib, whiteMat);
        tongue.position.set(0, 0.072, 0.04);
        tongue.rotation.x = -0.35;
        tongue.scale.set(0.32, 0.28, 0.24);
        shoeGrp.add(tongue);
      } else if (shoes === 'boots') {
        const shaft = new THREE.Mesh(GEO.shoeCuff, mat3);
        shaft.position.set(0, 0.095, -0.01);
        shaft.scale.set(1.02, 1.08, 1.02);
        shoeGrp.add(shaft);

        const buckle = new THREE.Mesh(GEO.pom, goldMat);
        buckle.position.set(k * 0.088, 0.09, 0.03);
        buckle.scale.set(0.28, 0.42, 0.45);
        shoeGrp.add(buckle);
      } else if (shoes === 'mary_janes') {
        const strap = new THREE.Mesh(GEO.shoeCuff, mat1);
        strap.position.set(0, 0.055, 0.02);
        strap.scale.set(1.05, 0.26, 0.96);
        shoeGrp.add(strap);

        const buckle = new THREE.Mesh(GEO.pom, goldMat);
        buckle.position.set(k * 0.055, 0.072, 0.085);
        buckle.scale.setScalar(0.34);
        shoeGrp.add(buckle);
      } else if (shoes === 'loafers') {
        const bar = new THREE.Mesh(GEO.outfitBib, creamMat);
        bar.position.set(0, 0.068, 0.055);
        bar.scale.set(0.42, 0.12, 0.34);
        shoeGrp.add(bar);

        const coin = new THREE.Mesh(GEO.pom, goldMat);
        coin.position.set(0, 0.076, 0.068);
        coin.scale.set(0.32, 0.14, 0.24);
        shoeGrp.add(coin);
      } else if (shoes === 'slippers') {
        const collar = new THREE.Mesh(GEO.shoeCuff, creamMat);
        collar.position.set(0, 0.068, -0.01);
        collar.scale.set(1.08, 0.42, 1.08);
        shoeGrp.add(collar);

        const pom = new THREE.Mesh(GEO.pom, whiteMat);
        pom.position.set(0, 0.08, 0.115);
        pom.scale.setScalar(0.68);
        shoeGrp.add(pom);
      } else if (shoes === 'star_heels') {
        const heel = new THREE.Mesh(GEO.heelPump, goldMat);
        heel.position.set(0, -0.025, -0.068);
        heel.rotation.x = Math.PI;
        shoeGrp.add(heel);

        const starClip = new THREE.Mesh(GEO.starLens, goldMat);
        starClip.position.set(0, 0.068, 0.095);
        starClip.scale.setScalar(0.32);
        shoeGrp.add(starClip);
      } else if (shoes === 'platform_boots') {
        const platSole = new THREE.Mesh(GEO.shoeSole, whiteMat);
        platSole.position.set(0, -0.082, 0.01);
        platSole.scale.set(1.12, 1.65, 1.42);
        shoeGrp.add(platSole);

        const shaft = new THREE.Mesh(GEO.shoeCuff, mat1);
        shaft.position.set(0, 0.1, -0.01);
        shaft.scale.set(1.06, 1.18, 1.06);
        shoeGrp.add(shaft);
      }
    }
  }
}

export function updateMochiRig(rig: MochiRig, opts: MochiActorOptions): void {
  const {
    look,
    time,
    isMoving,
    isBlinking,
    facingYaw,
    headYaw = 0,
    headPitch = 0,
    scale = 1,
    opacity = 1,
    highlighted = false,
    isGreeting = false,
    bobOffset = 0,
    isSwimming = false,
    isSprinting = false,
    isGliding = false,
    isDiving = false,
    turnRate = 0,
    jumpZ = 0,
    jumpVy = 0,
    weatherBehavior = 'idle',
    emoteAnim = 'idle',
    housePose,
    houseSpotId,
  } = opts;
  const sp = look.sp || 'cat';
  const isSlime = sp === 'slime';
  const rawBloom = look.hollowColorBloom ?? look.hollowBloom;
  const bloom = rawBloom !== undefined ? rawBloom : look.isHollow ? 0 : 1;

  const resolvedOut = resolveOutfitParts(look);
  const patVal = look.pat || 0;

  // Resolve base + hollow interpolated colors with zero allocations
  const colHex = look.col || '#ffb3c7';
  resolveCachedColor(colHex, '#ffb3c7', _baseCol);
  if (look.c2) {
    resolveCachedColor(look.c2, '#ffeef4', _c2Col);
  } else {
    _c2Col.copy(_baseCol).lerp(STATIC_MAT.white.color, 0.55);
  }
  resolveCachedColor(look.ac, '#ff7aa8', _acCol);
  resolveCachedColor(look.hatCol || look.ac, '#ff7aa8', _hatCol);
  if (look.patCol) {
    resolveCachedColor(look.patCol, '#ffffff', _patCol);
  } else if (patVal === 6) {
    _patCol.setHex(0xffffff);
  } else if (patVal === 7) {
    _patCol.setHex(0xffd23f);
  } else if (look.dye2) {
    resolveCachedColor(look.dye2, '#d984a0', _patCol);
  } else {
    _patCol.copy(_baseCol).multiplyScalar(0.72);
  }
  const defaultNoseHex =
    sp === 'cat' || sp === 'bunny'
      ? '#ff7aa8'
      : sp === 'bear' || sp === 'fox' || sp === 'otter' || sp === 'deer'
      ? '#2a1d32'
      : '#ff7aa8';
  resolveCachedColor(look.noseCol, defaultNoseHex, _noseCol);

  resolveCachedColor(resolvedOut.col1, '#ff7aa8', _outCol1);
  resolveCachedColor(resolvedOut.col2, '#ffffff', _outCol2);
  if (resolvedOut.col3) {
    resolveCachedColor(resolvedOut.col3, '#5c4338', _outCol3);
  } else {
    _outCol3.copy(_outCol2).multiplyScalar(0.58);
  }
  const resolvedHairHex = resolveHairColor(look.hairCol, colHex);
  resolveCachedColor(resolvedHairHex, '#6e473b', _hairCol);
  if (look.hairTipCol) {
    resolveCachedColor(look.hairTipCol, '#ff8fb8', _hairTipCol);
  } else {
    _hairTipCol.copy(_hairCol).multiplyScalar(0.82);
  }
  resolveCachedColor(look.hairAccCol || look.ac, '#ff7aa8', _hairAccCol);
  resolveCachedColor(look.eyewearCol, '#2d243b', _eyewearCol);
  resolveCachedColor(look.jewelryCol, '#ffd23f', _jewelryCol);

  if (bloom < 1) {
    _baseCol.lerp(_hollowColA, 1 - bloom);
    _c2Col.lerp(_hollowColB, 1 - bloom);
    _acCol.lerp(_hollowColC, 1 - bloom);
    _hatCol.lerp(_hollowColC, 1 - bloom);
    _patCol.lerp(_hollowColC, 1 - bloom);
    _noseCol.lerp(_hollowColC, 1 - bloom);
    _outCol1.lerp(_hollowColC, 1 - bloom);
    _outCol2.lerp(_hollowColB, 1 - bloom);
    _outCol3.lerp(_hollowColA, 1 - bloom);
    _hairCol.lerp(_hollowColA, 1 - bloom);
    _hairTipCol.lerp(_hollowColA, 1 - bloom);
    _hairAccCol.lerp(_hollowColC, 1 - bloom);
    _eyewearCol.lerp(_hollowColC, 1 - bloom);
    _jewelryCol.lerp(_hollowColB, 1 - bloom);
  } else {
    boostPlushColor(_baseCol, 0.16, -0.025);
    boostPlushColor(_c2Col, 0.12, -0.015);
    boostPlushColor(_acCol, 0.2, -0.03);
    boostPlushColor(_hatCol, 0.2, -0.03);
    boostPlushColor(_patCol, 0.16, -0.02);
    boostPlushColor(_outCol1, 0.16, -0.02);
    boostPlushColor(_outCol2, 0.14, -0.015);
    if (resolvedOut.col3) boostPlushColor(_outCol3, 0.14, -0.02);
    boostPlushColor(_hairCol, 0.14, -0.01);
    if (look.hairTipCol) boostPlushColor(_hairTipCol, 0.16, -0.01);
  }

  rig.mainMat.color.setHex(0xffffff);
  rig.headMat.color.setHex(0xffffff);
  rig.bellyMat.color.copy(_c2Col);
  rig.accentMat.color.copy(_acCol);
  rig.hatMat.color.copy(_hatCol);
  rig.hatShadeMat.color.copy(_hatCol).multiplyScalar(0.76);
  rig.patMat.color.copy(_patCol);
  rig.noseMat.color.copy(_noseCol);
  rig.outfitSoftMat.color.copy(_acCol).lerp(STATIC_MAT.white.color, 0.22);
  rig.outfitMat1.color.copy(_outCol1);
  rig.outfitMat2.color.copy(_outCol2);
  rig.outfitMat3.color.copy(_outCol3);
  rig.hairMat.color.copy(_hairCol);
  rig.hairShadeMat.color.copy(_hairCol).multiplyScalar(0.8);
  rig.hairTipMat.color.copy(_hairTipCol);
  rig.hairAccMat.color.copy(_hairAccCol);
  rig.eyewearMat.color.copy(_eyewearCol);
  rig.eyewearTintMat.color.copy(_eyewearCol);
  rig.jewelryMat.color.copy(_jewelryCol);
  rig.darkMat.color.copy(_baseCol).multiplyScalar(0.74);
  rig.shadowMat.opacity = 0.54;

  // Coat finish PBR material properties + subtle plush bump/roughness maps
  const coatFinish: CoatFinishKind = isSlime ? 'pearl' : (look.coatFinish as CoatFinishKind) || 'plush';
  if (rig.lastCoatFinish !== coatFinish) {
    rig.lastCoatFinish = coatFinish;
    const furMaps = getFurSurfaceMaps(coatFinish);
    rig.mainMat.bumpMap = furMaps.bumpMap;
    rig.mainMat.roughnessMap = furMaps.roughnessMap;
    rig.mainMat.bumpScale =
      coatFinish === 'velvet' ? 0.006 : coatFinish === 'plush' ? 0.004 : coatFinish === 'silk' ? 0.0025 : 0.0015;
    rig.headMat.bumpMap = furMaps.bumpMap;
    rig.headMat.roughnessMap = furMaps.roughnessMap;
    rig.headMat.bumpScale = rig.mainMat.bumpScale;
    rig.bellyMat.bumpMap = furMaps.bumpMap;
    rig.darkMat.bumpMap = furMaps.bumpMap;
    rig.mainMat.needsUpdate = true;
    rig.headMat.needsUpdate = true;
    rig.bellyMat.needsUpdate = true;
    rig.darkMat.needsUpdate = true;
  }

  if (isSlime) {
    rig.mainMat.roughness = 0.14;
    rig.mainMat.sheen = 0.2;
    rig.mainMat.clearcoat = 0.75;
    rig.mainMat.clearcoatRoughness = 0.12;
  } else if (coatFinish === 'velvet') {
    rig.mainMat.roughness = 0.74;
    rig.mainMat.sheen = 0.78;
    rig.mainMat.sheenRoughness = 0.45;
    rig.mainMat.clearcoat = 0;
  } else if (coatFinish === 'pearl') {
    rig.mainMat.roughness = 0.24;
    rig.mainMat.sheen = 0.45;
    rig.mainMat.sheenRoughness = 0.35;
    rig.mainMat.clearcoat = 0.65;
    rig.mainMat.clearcoatRoughness = 0.18;
  } else if (coatFinish === 'silk') {
    rig.mainMat.roughness = 0.28;
    rig.mainMat.sheen = 0.56;
    rig.mainMat.sheenRoughness = 0.38;
    rig.mainMat.clearcoat = 0.3;
    rig.mainMat.clearcoatRoughness = 0.25;
  } else {
    rig.mainMat.roughness = 0.54;
    rig.mainMat.sheen = 0.34;
    rig.mainMat.sheenRoughness = 0.62;
    rig.mainMat.clearcoat = 0;
  }
  _sheenCol.copy(_baseCol).lerp(STATIC_MAT.white.color, 0.72);
  rig.mainMat.sheenColor.copy(_sheenCol);
  rig.headMat.roughness = rig.mainMat.roughness;
  rig.headMat.sheen = rig.mainMat.sheen;
  rig.headMat.sheenRoughness = rig.mainMat.sheenRoughness;
  rig.headMat.clearcoat = rig.mainMat.clearcoat;
  rig.headMat.clearcoatRoughness = rig.mainMat.clearcoatRoughness;
  rig.headMat.sheenColor.copy(_sheenCol);

  const isTranslucent = opacity < 0.99 || isSlime;
  const targetOpacity = isSlime ? Math.min(opacity, 0.84) : opacity;
  if (rig.mainMat.transparent !== isTranslucent) {
    rig.mainMat.transparent = isTranslucent;
    rig.mainMat.needsUpdate = true;
  }
  if (rig.headMat.transparent !== isTranslucent) {
    rig.headMat.transparent = isTranslucent;
    rig.headMat.needsUpdate = true;
  }
  rig.mainMat.opacity = targetOpacity;
  rig.headMat.opacity = targetOpacity;
  rig.faceMat.opacity = opacity;
  rig.eyewearTintMat.opacity = 0.72 * opacity;
  const subTrans = opacity < 0.99;
  for (const mat of [
    rig.bellyMat,
    rig.accentMat,
    rig.hatMat,
    rig.hatShadeMat,
    rig.patMat,
    rig.noseMat,
    rig.outfitSoftMat,
    rig.outfitMat1,
    rig.outfitMat2,
    rig.outfitMat3,
    rig.hairMat,
    rig.hairShadeMat,
    rig.hairTipMat,
    rig.hairAccMat,
    rig.eyewearMat,
    rig.jewelryMat,
  ]) {
    if (mat.transparent !== subTrans) {
      mat.transparent = subTrans;
      mat.needsUpdate = true;
    }
    mat.opacity = opacity;
  }

  // Rebuild geometry sub-groups only when species, pattern, eyewear, hair, hat, or outfit structure changes
  const faceVal = look.face || 0;
  const specKey = `${sp}|${patVal}`;
  const hairId = look.hair || 'none';
  const hatKey = look.hat || 'none';
  const eyewearId = resolveEyewearId(look);
  const hairAccId = look.hairAcc || 'none';
  const neckAccId = look.neckAcc || 'none';
  const outPattern = look.outPattern || 'solid';
  const hasHairCrown = hairId !== 'none';
  const isFullDomeHat =
    hatKey === 'beanie' ||
    hatKey === 'lantern_cap' ||
    hatKey === 'aviator' ||
    hatKey === 'mushroom' ||
    hatKey === 'nightcap' ||
    hatKey === 'straw' ||
    hatKey === 'wizard' ||
    hatKey === 'witch_moon' ||
    hatKey === 'froggy_hood' ||
    hatKey === 'pirate' ||
    hatKey === 'chef';

  const syncHatPlacement = () => {
    const hairTopLift = hasHairCrown
      ? isFullDomeHat
        ? 0.015
        : hairId === 'pomp' || hairId === 'fluffy_afro' || hairId === 'quiff'
        ? 0.055
        : hatKey === 'boba_hat' || hatKey === 'tea_saucer' || hatKey === 'cat_phones' || hatKey === 'bunny_band'
        ? 0.042
        : 0.028
      : 0;
    rig.hatGroup.position.y = (isSlime ? 0.33 : 0.39) + hairTopLift;
    const hatScale = hasHairCrown && isFullDomeHat ? (hairId === 'fluffy_afro' ? 1.07 : 1.03) : 1.0;
    rig.hatGroup.scale.setScalar(hatScale);
  };

  const hasShoes = !isSlime && resolvedOut.shoes !== 'none';
  const hasFullPants =
    !isSlime &&
    (resolvedOut.bottom === 'trousers' ||
      resolvedOut.bottom === 'jeans' ||
      resolvedOut.bottom === 'cargo_pants' ||
      resolvedOut.bottom === 'high_waist_flare');
  const hasFullChestTop =
    !isSlime &&
    resolvedOut.top !== 'none' &&
    resolvedOut.top !== 'overalls_bib' &&
    resolvedOut.top !== 'apron' &&
    resolvedOut.top !== 'vest';

  if (rig.lastSpecKey !== specKey) {
    rig.lastSpecKey = specKey;
    rebuildSpeciesParts(rig, sp, patVal);
    rig.leftArmPivot.visible = !isSlime;
    rig.rightArmPivot.visible = !isSlime;
    rig.leftArm.visible = !isSlime;
    rig.rightArm.visible = !isSlime;
    rig.headMesh.visible = !isSlime;
    rig.torsoMesh.position.y = isSlime ? 0.38 : 0.37;
    rig.headGroup.position.y = isSlime ? 0.44 : 0.875;
    syncHatPlacement();
  }
  rig.leftLeg.visible = !isSlime && !hasFullPants;
  rig.rightLeg.visible = !isSlime && !hasFullPants;
  rig.leftFoot.visible = !isSlime && !hasShoes;
  rig.rightFoot.visible = !isSlime && !hasShoes;
  rig.leftShoeGroup.visible = hasShoes;
  rig.rightShoeGroup.visible = hasShoes;
  rig.bellyMesh.visible = !isSlime && !hasFullChestTop;

  const eyewearKey = `${eyewearId}|${sp}`;
  if (rig.lastEyewearKey !== eyewearKey) {
    rig.lastEyewearKey = eyewearKey;
    rebuildEyewearParts(rig, sp, eyewearId);
  }

  const hairAccKey = `${hairAccId}|${sp}|${hatKey}`;
  if (rig.lastHairAccKey !== hairAccKey) {
    rig.lastHairAccKey = hairAccKey;
    rebuildHairAccParts(rig, hairAccId, sp, hatKey);
  }

  const neckAccKey = `${neckAccId}|${isSlime ? 1 : 0}`;
  if (rig.lastNeckAccKey !== neckAccKey) {
    rig.lastNeckAccKey = neckAccKey;
    rebuildNeckAccParts(rig, neckAccId, isSlime);
  }

  const hairKey = `${hairId}|${sp}|${hatKey}`;
  if (rig.lastHairKey !== hairKey) {
    rig.lastHairKey = hairKey;
    rebuildHairParts(rig, hairId, sp, hatKey);
    syncHatPlacement();
  }

  const hatFullKey = `${hatKey}|${hasHairCrown ? 1 : 0}`;
  if (rig.lastHatKey !== hatFullKey) {
    rig.lastHatKey = hatFullKey;
    rebuildHatParts(rig, hatKey, hairId);
    syncHatPlacement();
  }

  const outKey = `${resolvedOut.top}|${resolvedOut.bottom}|${resolvedOut.layer}|${resolvedOut.shoes}|${outPattern}|${isSlime ? 1 : 0}`;
  if (rig.lastOutKey !== outKey) {
    rig.lastOutKey = outKey;
    rebuildOutfitParts(rig, resolvedOut.top, resolvedOut.bottom, resolvedOut.layer, resolvedOut.shoes, outPattern, isSlime);
  }

  // Body Coat, Head Fur Mask & Belly CanvasTextures
  const bloomQ = Math.round(bloom * 4);
  const bodyTexKey = `${sp}|${patVal}|${colHex}|${look.c2 || ''}|${look.patCol || look.dye2 || ''}|${bloomQ}`;
  if (rig.lastBodyTexKey !== bodyTexKey) {
    rig.lastBodyTexKey = bodyTexKey;
    rig.mainMat.map = getOrCreateBodyTexture(look, bloomQ);
    rig.mainMat.needsUpdate = true;
  }
  if (rig.lastHeadTexKey !== bodyTexKey) {
    rig.lastHeadTexKey = bodyTexKey;
    rig.headMat.map = getOrCreateHeadTexture(look, bloomQ);
    rig.headMat.needsUpdate = true;
  }
  if (rig.lastBellyTexKey !== sp) {
    rig.lastBellyTexKey = sp;
    rig.bellyMat.map = getOrCreateBellyTexture(sp);
    rig.bellyMat.needsUpdate = true;
  }

  // Face Makeup-Only CanvasTexture (blush, freckles, decals, eyeshadow — while eyes/brows/lips are sculpted in true 3D!)
  const isHouseBedSleep = housePose === 'sleep';
  const isHouseBath = housePose === 'bath';
  const isHouseStargaze = housePose === 'stargaze';
  const isHouseSeatedMode =
    housePose === 'sit' ||
    housePose === 'read' ||
    housePose === 'piano' ||
    housePose === 'harp' ||
    housePose === 'feast' ||
    housePose === 'tea' ||
    (housePose === 'write' && houseSpotId === 'open_songweaver');
  const isHouseStandingAction = Boolean(housePose) && !isHouseBedSleep && !isHouseBath && !isHouseStargaze && !isHouseSeatedMode;
  const effBlinking =
    isBlinking ||
    isHouseBedSleep ||
    emoteAnim === 'sleep' ||
    (isHouseBath && Math.sin(time * 0.9 + bobOffset) > 0.72) ||
    (emoteAnim === 'yawn' && Math.sin(time * 2.2) > 0.25);
  const eyesVal = look.eyes || 0;
  const mouthVal = look.mouth || 0;
  const cheeksVal = look.cheeks ?? 0;
  const faceKey = `M|${sp}|${colHex}|${patVal}|${look.patCol || look.dye2 || ''}|${look.noseCol || ''}|${faceVal}|${cheeksVal}|${look.eyeshadow || ''}|${look.eyeshadowCol || ''}|${look.faceDecal || ''}|${effBlinking ? 1 : 0}|${bloomQ}`;
  if (rig.lastFaceKey !== faceKey) {
    rig.lastFaceKey = faceKey;
    const faceTex = getOrCreateFaceTexture(look, effBlinking, true);
    rig.faceMat.map = faceTex;
    rig.faceMat.needsUpdate = true;
  }

  // Update 3D Iris Textures (Left & Right, supporting Odd-Eye Heterochromia + bloom)
  const rawEyeCol = look.eyeCol || '';
  const eyeCol2 = look.eyeCol2 || '';
  const defaultIrisHexL =
    eyesVal === 11
      ? rawEyeCol || '#58b8ff'
      : eyesVal === 7
      ? rawEyeCol || '#5ecbff'
      : eyesVal === 10
      ? rawEyeCol || '#ffd23f'
      : eyesVal === 9
      ? rawEyeCol || '#4f46e5'
      : eyesVal === 4
      ? rawEyeCol || '#ffbe2e'
      : eyesVal === 5
      ? rawEyeCol || '#ff5d98'
      : sp === 'owl' && !rawEyeCol
      ? '#ffb703'
      : sp === 'dragon' && !rawEyeCol
      ? '#f4b41a'
      : rawEyeCol || '#46325c';
  const defaultIrisHexR =
    eyesVal === 11
      ? eyeCol2 || '#ff70a6'
      : eyeCol2 || defaultIrisHexL;

  const irisLKey = `${eyesVal}|${defaultIrisHexL}|${sp}|${bloomQ}`;
  if (rig.lastIrisLKey !== irisLKey) {
    rig.lastIrisLKey = irisLKey;
    rig.irisMatL.map = getOrCreateIrisTexture(eyesVal, defaultIrisHexL, sp, bloomQ);
    rig.irisMatL.needsUpdate = true;
  }
  const irisRKey = `${eyesVal}|${defaultIrisHexR}|${sp}|${bloomQ}`;
  if (rig.lastIrisRKey !== irisRKey) {
    rig.lastIrisRKey = irisRKey;
    rig.irisMatR.map = getOrCreateIrisTexture(eyesVal, defaultIrisHexR, sp, bloomQ);
    rig.irisMatR.needsUpdate = true;
  }

  // Sync 3D Facial Material colors & translucency
  rig.lidMat.color.copy(_baseCol);
  rig.lidMat.sheenColor.copy(_sheenCol);
  _browCol.copy(_hairCol).lerp(STATIC_MAT.noseDark.color, (look.browStyle === 'bold') ? 0.52 : 0.36);
  rig.browMat.color.copy(_browCol);
  if (look.eyeliner === 'none') {
    rig.lashMat.color.setHex(0x3a2648);
  } else {
    rig.lashMat.color.setHex(0x22142e);
  }

  const lipStyle = look.lipStyle || 'none';
  resolveCachedColor(look.lipCol, '#ff5e95', _lipCol);
  if (bloom < 1) _lipCol.lerp(_hollowColA, 1 - bloom);
  rig.lipMat.color.copy(_lipCol);
  rig.lipMat.clearcoat = lipStyle === 'gloss' || lipStyle === 'ombre_rose' || lipStyle === 'heart_pop' ? 0.96 : 0.32;
  rig.lipMat.clearcoatRoughness = lipStyle === 'gloss' ? 0.06 : 0.22;

  for (const fMat of [rig.scleraMat, rig.lidMat, rig.lashMat, rig.browMat, rig.irisMatL, rig.irisMatR, rig.mouthInnerMat, rig.tongueMat]) {
    const trans = fMat === rig.irisMatL || fMat === rig.irisMatR || opacity < 0.99;
    if (fMat.transparent !== trans) {
      fMat.transparent = trans;
      fMat.needsUpdate = true;
    }
    fMat.opacity = opacity;
  }
  rig.corneaMat.opacity = 0.16 * opacity;
  rig.lipMat.opacity = (lipStyle === 'tint' ? 0.72 : 0.9) * opacity;

  // True 3D Facial Alignment & Live Expression Animation (Eyes, Lids, Lashes, Brows, Lips & Mouth)
  const isFrog = sp === 'frog';
  const spanX = sp === 'axolotl' ? 0.128 : sp === 'owl' ? 0.104 : sp === 'bear' ? 0.118 : isSlime ? 0.112 : 0.114;
  const eyY = isSlime ? -0.012 : -0.004;
  const eyZ = isSlime ? 0.334 : sp === 'axolotl' ? 0.368 : sp === 'bear' ? 0.364 : sp === 'owl' ? 0.362 : 0.356;
  const eyRotY = isSlime ? 0.2 : 0.22;

  rig.eyeGroupL.visible = !isFrog;
  rig.eyeGroupR.visible = !isFrog;
  rig.browGroupL.visible = !isFrog;
  rig.browGroupR.visible = !isFrog;

  if (!isFrog) {
    rig.eyeGroupL.position.set(-spanX, eyY, eyZ);
    rig.eyeGroupR.position.set(spanX, eyY, eyZ);
    rig.eyeGroupL.rotation.y = -eyRotY;
    rig.eyeGroupR.rotation.y = eyRotY;

    // Subtle living saccadic gaze motion
    const gazeX = !isHouseBedSleep && emoteAnim !== 'sleep' ? Math.sin(time * 0.85 + bobOffset) * 0.004 : 0;
    const gazeY = emoteAnim === 'ponder' ? 0.005 : weatherBehavior === 'stargazing' ? 0.006 : 0;
    rig.eyeIrisL.position.set(0.002 + gazeX, 0.001 + gazeY, 0.0365);
    rig.eyeIrisR.position.set(-0.002 + gazeX, 0.001 + gazeY, 0.0365);

    const eyeliner = look.eyeliner || 'classic';
    const hasLash = eyeliner !== 'none';
    const showWing = eyeliner === 'winged' || eyeliner === 'idol_lash' || eyeliner === 'dramatic';
    const lashThick = eyeliner === 'dramatic' ? 1.28 : eyeliner === 'winged' ? 1.12 : 0.96;

    const winkActiveR = !effBlinking && (eyesVal === 8 || emoteAnim === 'wink');
    const happySquint = !effBlinking && (eyesVal === 2 || emoteAnim === 'cheer' || emoteAnim === 'fish_celebrate');
    const sleepyHalf = !effBlinking && (eyesVal === 3 || emoteAnim === 'yawn');
    const duchenneSmile = happySquint || mouthVal === 1 || mouthVal === 6 || emoteAnim === 'dance' || emoteAnim === 'wave';

    // Configure Left & Right eye state
    const applyEyeState = (
      side: -1 | 1,
      lidTop: THREE.Mesh,
      lidBot: THREE.Mesh,
      cornea: THREE.Mesh,
      lashArc: THREE.Mesh,
      wing1: THREE.Mesh,
      wing2: THREE.Mesh,
      closedArc: THREE.Mesh,
      isClosed: boolean,
      isHappy: boolean,
      isSleepy: boolean
    ) => {
      if (isClosed || isHappy) {
        lidTop.rotation.x = 0.58;
        lidBot.rotation.x = isHappy ? 0.02 : 0.14;
        cornea.visible = false;
        lashArc.visible = false;
        wing1.visible = false;
        wing2.visible = false;
        closedArc.visible = true;
        if (isHappy) {
          closedArc.rotation.z = Math.PI; // ^ happy arc
          closedArc.position.y = 0.002;
        } else {
          closedArc.rotation.z = 0; // U cozy closed lid
          closedArc.position.y = -0.008;
        }
      } else {
        lidTop.rotation.x = isSleepy ? -0.18 : -0.7;
        lidBot.rotation.x = duchenneSmile ? 0.06 : isSleepy ? 0.22 : 0.18;
        cornea.visible = true;
        lashArc.visible = hasLash;
        lashArc.scale.set(1.0, lashThick, 1.0);
        wing1.visible = hasLash && showWing;
        wing2.visible = hasLash && (eyeliner === 'idol_lash' || eyeliner === 'dramatic');
        wing1.position.set(side * 0.064, 0.018, 0.022);
        wing1.rotation.set(-0.2, -side * 0.1, -side * (eyeliner === 'dramatic' ? 0.94 : 0.88));
        wing1.scale.set(eyeliner === 'dramatic' ? 1.24 : 1.0, lashThick * 1.05, 0.9);
        wing2.position.set(side * 0.068, 0.002, 0.018);
        wing2.rotation.set(-0.16, -side * 0.12, -side * 1.12);
        wing2.scale.set(0.84, 0.78, 0.85);
        closedArc.visible = false;
      }
    };

    applyEyeState(
      -1,
      rig.eyeLidTopL,
      rig.eyeLidBotL,
      rig.eyeCorneaL,
      rig.eyeLashArcL,
      rig.eyeLashWingL1,
      rig.eyeLashWingL2,
      rig.eyeClosedArcL,
      effBlinking,
      happySquint,
      sleepyHalf
    );
    applyEyeState(
      1,
      rig.eyeLidTopR,
      rig.eyeLidBotR,
      rig.eyeCorneaR,
      rig.eyeLashArcR,
      rig.eyeLashWingR1,
      rig.eyeLashWingR2,
      rig.eyeClosedArcR,
      effBlinking || winkActiveR,
      happySquint || winkActiveR,
      sleepyHalf
    );

    // 3D Eyebrow styling + live expression lift/tilt
    const browStyle = look.browStyle || 'soft';
    const browThickness = browStyle === 'bold' ? 1.28 : browStyle === 'fluffy' ? 1.15 : 0.92;
    const isPonder = emoteAnim === 'ponder';
    const isSurprised = mouthVal === 2 || emoteAnim === 'yawn';
    const browBaseTilt = browStyle === 'arched' ? 0.22 : eyesVal === 3 ? -0.12 : eyesVal === 6 ? 0.16 : 0.06;

    rig.browFluffL.visible = browStyle === 'fluffy';
    rig.browFluffR.visible = browStyle === 'fluffy';
    rig.browArcL.scale.set(1.0, browThickness, 1.0);
    rig.browArcR.scale.set(1.0, browThickness, 1.0);

    const browLiftL = (isSurprised ? 0.014 : isPonder ? -0.006 : happySquint ? 0.01 : 0) + (eyesVal === 6 ? 0.008 : 0);
    const browLiftR = (isSurprised ? 0.014 : isPonder ? 0.012 : happySquint ? 0.01 : 0);
    rig.browGroupL.position.set(-spanX, eyY + 0.088 + browLiftL, eyZ + 0.042);
    rig.browGroupR.position.set(spanX, eyY + 0.088 + browLiftR, eyZ + 0.042);
    rig.browGroupL.rotation.set(0, -eyRotY, browBaseTilt + (isPonder ? -0.22 : 0));
    rig.browGroupR.rotation.set(0, eyRotY, -browBaseTilt + (isPonder ? -0.18 : 0));
  }

  // 3D Sculpted Mouth & Lips
  const isBeakBird = sp === 'owl' || sp === 'penguin';
  const mouthHidden = isBeakBird && mouthVal !== 1;
  rig.mouthGroup.visible = !mouthHidden;
  if (!mouthHidden) {
    const mouthY = isFrog ? -0.062 : isSlime ? -0.072 : -0.076;
    const mouthZ = isSlime ? 0.364 : 0.394;
    rig.mouthGroup.position.set(0, mouthY, mouthZ);

    const showLips = !isBeakBird && lipStyle !== 'none';
    rig.lipCushionUpper.visible = showLips;
    rig.lipCushionLower.visible = showLips;
    if (showLips) {
      const heartW = lipStyle === 'heart_pop' ? 0.85 : 1.05;
      rig.lipCushionUpper.scale.set(heartW, lipStyle === 'heart_pop' ? 0.96 : 0.78, 0.88);
      rig.lipCushionLower.scale.set(heartW * 0.92, lipStyle === 'heart_pop' ? 1.08 : 0.95, 0.92);
    }

    const effYawnOpen = emoteAnim === 'yawn' && Math.sin(time * 2.2) > 0.1;
    const isCatStyle = !isBeakBird && (mouthVal === 4 || mouthVal === 7 || mouthVal === 8 || ((mouthVal === 0) && (sp === 'cat' || sp === 'bunny' || sp === 'fox')));
    const isOpenOh = mouthVal === 2 || effYawnOpen || emoteAnim === 'whistle';
    const isJoyLaugh = mouthVal === 6;

    rig.mouthCatWMesh.visible = !isOpenOh && !isJoyLaugh && isCatStyle;
    rig.mouthSmileMesh.visible = !isOpenOh && !isJoyLaugh && !isCatStyle;
    rig.mouthOpenCupMesh.visible = isOpenOh || isJoyLaugh;
    rig.mouthFangMesh.visible = !isOpenOh && mouthVal === 7;
    rig.mouthTongueMesh.visible = isJoyLaugh || mouthVal === 8;

    if (rig.mouthSmileMesh.visible) {
      if (isFrog && mouthVal === 0) {
        rig.mouthSmileMesh.scale.set(1.8, 1.0, 1.0);
        rig.mouthSmileMesh.rotation.set(0, 0, 0);
      } else if (mouthVal === 5) {
        rig.mouthSmileMesh.scale.set(0.9, -0.85, 1.0);
        rig.mouthSmileMesh.rotation.set(0, 0, 0);
      } else if (mouthVal === 3) {
        rig.mouthSmileMesh.scale.set(0.95, 0.95, 1.0);
        rig.mouthSmileMesh.rotation.set(0, 0, 0.24);
      } else if (mouthVal === 1) {
        rig.mouthSmileMesh.scale.set(1.22, 1.25, 1.0);
        rig.mouthSmileMesh.rotation.set(0, 0, 0);
      } else {
        rig.mouthSmileMesh.scale.set(1.0, 1.0, 1.0);
        rig.mouthSmileMesh.rotation.set(0, 0, 0);
      }
    }

    if (rig.mouthOpenCupMesh.visible) {
      if (isOpenOh) {
        rig.mouthOpenCupMesh.scale.set(emoteAnim === 'whistle' ? 0.55 : 0.72, 0.85, 0.98);
      } else {
        rig.mouthOpenCupMesh.scale.set(1.25, 0.95, 0.95);
      }
    }

    if (rig.mouthTongueMesh.visible) {
      if (mouthVal === 8) {
        rig.mouthTongueMesh.position.set(0.014, -0.015, 0.012);
        rig.mouthTongueMesh.rotation.set(0.45, 0, -0.14);
        rig.mouthTongueMesh.scale.set(0.48, 0.78, 0.72);
      } else {
        rig.mouthTongueMesh.position.set(0, -0.016, 0.008);
        rig.mouthTongueMesh.rotation.set(0.28, 0, 0);
        rig.mouthTongueMesh.scale.set(0.62, 0.54, 0.68);
      }
    }
  }

  // Update 3D Frog blinking eyelids
  if (rig.frogLids) {
    for (let i = 0; i < rig.frogLids.length; i++) {
      rig.frogLids[i].visible = effBlinking;
    }
  }

  // Proportion Sliders (earScale, tailScale, chonk) & Size modifier
  const chonk = THREE.MathUtils.clamp(look.chonk ?? 1, 0.85, 1.18);
  const earSc = THREE.MathUtils.clamp(look.earScale ?? 1, 0.8, 1.35);
  const tailSc = THREE.MathUtils.clamp(look.tailScale ?? 1, 0.7, 1.45);
  rig.earGroup.scale.setScalar(earSc);
  rig.tailGroup.scale.setScalar(tailSc);

  const isFishingIdle = emoteAnim === 'fish_idle';
  const isFishingReel = emoteAnim === 'fish_reel';
  const isFishingCelebrate = emoteAnim === 'fish_celebrate';
  const isFishingMode = isFishingIdle || isFishingReel || isFishingCelebrate;
  const isHousePoseMode = Boolean(housePose) && !isFishingMode;
  const fishProg = THREE.MathUtils.clamp(opts.fishingProgress ?? 0, 0, 1);
  const isWingFlapping = Boolean(opts.isWingFlapping);
  const isAirborne = !isFishingMode && !isHousePoseMode && !isDiving && (jumpZ > 0.03 || isWingFlapping);

  // Frame-rate independent damped motion state & landing/ear springs
  const ms = rig.motionState;
  const rawDt =
    opts.dt !== undefined && Number.isFinite(opts.dt)
      ? opts.dt
      : ms.initialized
      ? time - ms.prevTime
      : 0.016;
  const dt = THREE.MathUtils.clamp(rawDt, 0, 0.05);

  if (!ms.initialized || rawDt < -0.02 || rawDt > 0.5) {
    ms.walkBlend = isMoving || emoteAnim === 'walk' ? 1 : 0;
    ms.sprintBlend = (isMoving || emoteAnim === 'walk') && isSprinting ? 1 : 0;
    ms.swimBlend = isSwimming ? 1 : 0;
    ms.airBlend = isAirborne ? 1 : 0;
    ms.glideBlend = isAirborne && isGliding ? 1 : 0;
    ms.diveBlend = isDiving ? 1 : 0;
    ms.turnBank = 0;
    ms.landSquash = 0;
    ms.landVel = 0;
    ms.earBounce = 0;
    ms.earBounceVel = 0;
    ms.stridePhase = 0;
    ms.prevTime = time;
    ms.prevAirborne = isAirborne;
    ms.prevJumpVy = jumpVy;
    ms.initialized = true;
  } else {
    ms.walkBlend = THREE.MathUtils.damp(ms.walkBlend, isMoving || emoteAnim === 'walk' ? 1 : 0, 12, dt);
    ms.sprintBlend = THREE.MathUtils.damp(
      ms.sprintBlend,
      (isMoving || emoteAnim === 'walk') && isSprinting ? 1 : 0,
      10,
      dt
    );
    ms.swimBlend = THREE.MathUtils.damp(ms.swimBlend, isSwimming ? 1 : 0, 10, dt);
    ms.airBlend = THREE.MathUtils.damp(ms.airBlend, isAirborne ? 1 : 0, 14, dt);
    ms.glideBlend = THREE.MathUtils.damp(ms.glideBlend, isAirborne && isGliding ? 1 : 0, 11, dt);
    ms.diveBlend = THREE.MathUtils.damp(ms.diveBlend, isDiving ? 1 : 0, 9, dt);
    const bankGain =
      ms.glideBlend > 0.25 || isSwimming || isDiving ? 0.082 : isSprinting ? 0.062 : 0.036;
    const targetBank = isMoving || isAirborne
      ? THREE.MathUtils.clamp(-turnRate * bankGain, -0.32, 0.32)
      : 0;
    ms.turnBank = THREE.MathUtils.damp(ms.turnBank, targetBank, 10, dt);

    if (ms.prevAirborne && !isAirborne) {
      const impact = THREE.MathUtils.clamp(Math.abs(ms.prevJumpVy) * 0.025 + 0.11, 0.1, 0.24);
      ms.landVel += impact * 7.5;
      ms.earBounceVel += impact * 9.0;
    } else if (!ms.prevAirborne && isAirborne && jumpVy > 0.5) {
      ms.earBounceVel -= 1.2;
    }

    const landAcc = -ms.landSquash * 185 - ms.landVel * 14.5;
    ms.landVel += landAcc * dt;
    ms.landSquash = THREE.MathUtils.clamp(ms.landSquash + ms.landVel * dt, -0.14, 0.2);

    const targetEar = -ms.walkBlend * 0.04;
    const earAcc = (targetEar - ms.earBounce) * 155 - ms.earBounceVel * 11.8;
    ms.earBounceVel += earAcc * dt;
    ms.earBounce = THREE.MathUtils.clamp(ms.earBounce + ms.earBounceVel * dt, -0.22, 0.26);

    ms.stridePhase += dt * (isSprinting ? 16.5 : 12) * Math.max(0.15, ms.walkBlend);
    ms.prevTime = time;
    ms.prevAirborne = isAirborne;
    ms.prevJumpVy = jumpVy;
  }

  // Gentle breathing chest expansion + chonk scale
  const breath = !isAirborne ? Math.sin(time * 2.5 + bobOffset) * 0.018 : 0;
  rig.torsoMesh.scale.set(
    rig.torsoBaseScale[0] * chonk * (1 + breath),
    rig.torsoBaseScale[1],
    rig.torsoBaseScale[2] * chonk * (1 + breath * 1.15)
  );
  rig.bellyMesh.scale.set(
    rig.bellyBaseScale[0] * chonk * (1 + breath),
    rig.bellyBaseScale[1],
    rig.bellyBaseScale[2] * chonk * (1 + breath * 1.15)
  );
  const outfitChonk = (isSlime ? 1.18 : 1.0) * (0.94 + chonk * 0.06) * (1 + breath * 0.7);
  rig.outfitGroup.scale.set(
    outfitChonk,
    isSlime ? 0.96 : 1.0,
    (isSlime ? 1.24 : 1.0) * (0.94 + chonk * 0.06) * (1 + breath * 0.7)
  );

  let sizeMul = scale;
  if (look.size === 'tiny') sizeMul *= 0.84;
  else if (look.size === 'small') sizeMul *= 0.92;
  else if (look.size === 'plump') sizeMul *= 1.14;
  rig.root.scale.setScalar(sizeMul);

  // Ear lively spring bounce
  rig.earGroup.position.y = Math.sin(time * 3.1 + bobOffset) * 0.008 + ms.earBounce * 0.035;
  rig.earGroup.rotation.x = THREE.MathUtils.clamp(ms.earBounce * 0.42 - ms.walkBlend * 0.06, -0.26, 0.28);

  const swimFreq = isSprinting ? 14.5 : 9.2;
  const swimBob = Math.sin(time * (isMoving ? swimFreq * 0.5 : 3.2) + bobOffset) * 0.045;
  const isDancing = !isFishingMode && !isAirborne && !isSwimming && (weatherBehavior === 'dancing' || emoteAnim === 'dance');
  const isTwirling = !isFishingMode && !isAirborne && !isSwimming && emoteAnim === 'twirl';
  const isCheering = !isFishingMode && !isAirborne && !isSwimming && emoteAnim === 'cheer';
  const isWaving = !isFishingMode && (isGreeting || emoteAnim === 'wave');
  const isSleeping = !isFishingMode && !isAirborne && !isSwimming && !isMoving && emoteAnim === 'sleep';
  const isBowing = !isFishingMode && !isAirborne && !isSwimming && !isMoving && emoteAnim === 'bow';
  const isPondering = !isFishingMode && !isAirborne && !isSwimming && !isMoving && emoteAnim === 'ponder';
  const isWinking = !isFishingMode && !isAirborne && !isSwimming && !isMoving && emoteAnim === 'wink';
  const isFloating = !isFishingMode && !isAirborne && !isSwimming && !isMoving && emoteAnim === 'float';
  const isWhistling = !isFishingMode && !isAirborne && !isSwimming && !isMoving && emoteAnim === 'whistle';
  const isYawning = !isFishingMode && !isAirborne && !isSwimming && !isMoving && emoteAnim === 'yawn';
  const isHugging = !isFishingMode && !isAirborne && !isSwimming && !isMoving && emoteAnim === 'hug';
  const isStargazing = !isFishingMode && !isAirborne && !isSwimming && weatherBehavior === 'stargazing';
  const isShivering = !isFishingMode && !isAirborne && !isSwimming && weatherBehavior === 'shivering';
  const isSheltering = !isFishingMode && !isAirborne && !isSwimming && weatherBehavior === 'sheltering';

  let hop = 0;
  if (isHouseBedSleep) {
    hop = 0.2 + Math.sin(time * 1.6 + bobOffset) * 0.012;
  } else if (isHouseBath) {
    hop = -0.14 + Math.sin(time * 2.1 + bobOffset) * 0.02;
  } else if (isHouseStargaze) {
    hop = 0.02 + Math.sin(time * 2.0 + bobOffset) * 0.008;
  } else if (isHouseSeatedMode) {
    const isInstrument = housePose === 'piano' || housePose === 'harp';
    const isSwing = housePose === 'sit' && houseSpotId === 'sit_swing';
    hop = -0.11 + (isSwing ? Math.abs(Math.sin(time * 1.2)) * 0.04 : Math.sin(time * (isInstrument ? 4.4 : 2.2) + bobOffset) * (isInstrument ? 0.018 : 0.008));
  } else if (isHouseStandingAction) {
    hop =
      housePose === 'plant' || housePose === 'tend_fire'
        ? -0.05 + Math.abs(Math.sin(time * 6.0)) * 0.03
        : housePose === 'pantry'
        ? 0.04 + Math.abs(Math.sin(time * 4.5)) * 0.04
        : housePose === 'clock' || housePose === 'wardrobe' || housePose === 'mirror'
        ? Math.abs(Math.sin(time * 5.2)) * 0.05
        : Math.sin(time * 3.2 + bobOffset) * 0.018;
  } else if (isFishingCelebrate) {
    hop = 0.22 + Math.abs(Math.sin(time * 7.8)) * 0.24;
  } else if (isFishingReel) {
    hop = 0.19 + Math.abs(Math.sin(time * 5.2)) * 0.025;
  } else if (isFishingIdle) {
    hop = 0.175 + Math.sin(time * 2.2) * 0.012;
  } else if (isAirborne) {
    hop = ms.glideBlend * Math.sin(time * 4.5 + bobOffset) * 0.032;
  } else if (isSwimming) {
    hop = swimBob;
  } else if (ms.diveBlend > 0.08) {
    const diveHover = 0.16 + Math.sin(time * (isMoving ? 5.2 : 2.5) + bobOffset) * 0.055;
    const diveWalk = Math.abs(Math.sin(ms.stridePhase + bobOffset)) * 0.12 * ms.walkBlend;
    hop = THREE.MathUtils.lerp(diveWalk, diveHover, ms.diveBlend);
  } else if (isFloating) {
    hop = 0.18 + Math.sin(time * 2.6 + bobOffset) * 0.07;
  } else if (isSleeping) {
    hop = -0.02 + Math.sin(time * 1.5 + bobOffset) * 0.012;
  } else if (isMoving || emoteAnim === 'walk') {
    hop =
      Math.abs(Math.sin(ms.stridePhase + bobOffset)) *
      (0.14 + ms.sprintBlend * 0.042) *
      ms.walkBlend;
  } else if (isDancing || isCheering) {
    hop = Math.abs(Math.sin(time * 6.8 + bobOffset)) * (isCheering ? 0.2 : 0.16);
  } else if (isTwirling) {
    hop = Math.abs(Math.sin(time * 5.2 + bobOffset)) * 0.1;
  } else if (isWinking || isWhistling) {
    hop = Math.abs(Math.sin(time * 4.4 + bobOffset)) * 0.055;
  } else if (isStargazing) {
    hop = 0.16 + Math.sin(time * 2.5 + bobOffset) * 0.09;
  } else {
    hop = Math.max(0, Math.sin(time * 2.8 + bobOffset)) * 0.036;
  }

  const airStretch = isAirborne ? THREE.MathUtils.clamp(jumpVy * 0.032, -0.1, 0.16) : 0;
  const squash = isHouseBedSleep
    ? Math.sin(time * 1.6 + bobOffset) * 0.022
    : isHouseBath || isHouseSeatedMode || isHouseStandingAction
    ? Math.sin(time * 2.4 + bobOffset) * 0.018
    : isFishingCelebrate
    ? Math.sin(time * 15.6) * 0.065
    : isFishingReel
    ? Math.sin(time * 10.4) * 0.035
    : isFishingIdle
    ? Math.sin(time * 2.2) * 0.018
    : isAirborne
    ? -airStretch
    : isSwimming
    ? Math.sin(time * (isMoving ? swimFreq : 3.2) + bobOffset) * 0.035
    : isMoving || emoteAnim === 'walk'
    ? Math.sin(ms.stridePhase * 2 + bobOffset) * 0.052 * ms.walkBlend
    : isDancing || isCheering
    ? Math.sin(time * 13.6 + bobOffset) * 0.06
    : isSheltering
    ? 0.05 + Math.sin(time * 4 + bobOffset) * 0.015
    : Math.sin(time * 2.8 + bobOffset) * 0.022;

  const totalSquash = squash + ms.landSquash;
  const shiverX = isShivering ? Math.sin(time * 26 + bobOffset) * 0.025 : 0;
  const swingExtraZ = isHouseSeatedMode && houseSpotId === 'sit_swing' ? Math.sin(time * 1.2) * 0.14 : 0;
  rig.bodyPivot.position.set(
    shiverX,
    (isHousePoseMode ? 0 : jumpZ) + hop,
    (isHouseBedSleep ? 0.34 : 0) + swingExtraZ
  );
  rig.bodyPivot.scale.set(1 + totalSquash * 0.85, 1 - totalSquash, 1 + totalSquash * 0.85);
  rig.bodyPivot.rotation.y =
    facingYaw +
    (housePose === 'mirror'
      ? Math.sin(time * 2.8) * 0.36
      : housePose === 'water'
      ? Math.sin(time * 2.5) * 0.24
      : isFishingCelebrate
      ? Math.sin(time * 6.5) * 0.24
      : isTwirling
      ? time * 4.2
      : isDancing && !isMoving
      ? Math.sin(time * 3.4 + bobOffset) * 0.28
      : 0);
  rig.headGroup.rotation.y =
    headYaw +
    (isHouseBedSleep
      ? Math.sin(time * 0.8 + bobOffset) * 0.06
      : housePose === 'mirror' || housePose === 'wardrobe' || housePose === 'pantry' || housePose === 'feed_fish'
      ? Math.sin(time * 3.2) * 0.18
      : isHouseBath || isHouseSeatedMode || isHouseStandingAction
      ? Math.sin(time * 1.4 + bobOffset) * 0.1
      : isFishingIdle
      ? Math.sin(time * 0.95) * 0.11
      : isFishingReel
      ? Math.sin(time * 5.2) * 0.06
      : isFishingCelebrate
      ? Math.sin(time * 6.5) * 0.14
      : isPondering
      ? -0.18
      : !isMoving && !isWaving && !isTwirling && !isBowing
      ? Math.sin(time * 1.45 + bobOffset) * 0.12
      : 0);

  // Align shoulder arm pivot X offset with current outfit armBaseX
  rig.leftArmPivot.position.x = -rig.armBaseX;
  rig.rightArmPivot.position.x = rig.armBaseX;

  if (isHouseBedSleep) {
    const breathRoll = Math.sin(time * 1.6 + bobOffset) * 0.025;
    rig.bodyPivot.rotation.x = -Math.PI / 2 + 0.06;
    rig.bodyPivot.rotation.z = breathRoll;
    rig.headGroup.rotation.x = 0.08;
    rig.headGroup.rotation.z = Math.sin(time * 0.8 + bobOffset) * 0.09;
    rig.leftFoot.position.set(-0.145, 0.09, 0.03);
    rig.rightFoot.position.set(0.145, 0.09, 0.03);
    rig.leftFoot.rotation.set(0.16, 0, 0);
    rig.rightFoot.rotation.set(0.16, 0, 0);
    rig.leftLeg.position.set(-0.145, 0.165, 0.02);
    rig.rightLeg.position.set(0.145, 0.165, 0.02);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.leftArmPivot.rotation.set(-0.12, 0, -0.28 + Math.sin(time * 1.6) * 0.03);
    rig.rightArmPivot.rotation.set(-0.12, 0, 0.28 - Math.sin(time * 1.6) * 0.03);
  } else if (isHouseBath) {
    const splash = Math.sin(time * 3.1 + bobOffset);
    rig.bodyPivot.rotation.x = -0.08 + Math.sin(time * 1.5) * 0.02;
    rig.bodyPivot.rotation.z = Math.sin(time * 1.2 + bobOffset) * 0.035;
    rig.headGroup.rotation.x = -0.06 + Math.sin(time * 1.4) * 0.03;
    rig.headGroup.rotation.z = Math.sin(time * 1.3 + bobOffset) * 0.07;
    rig.leftFoot.position.set(-0.15, 0.04, 0.27);
    rig.rightFoot.position.set(0.15, 0.04, 0.27);
    rig.leftFoot.rotation.set(0.55 + splash * 0.08, 0, 0);
    rig.rightFoot.rotation.set(0.55 - splash * 0.08, 0, 0);
    rig.leftLeg.position.set(-0.15, 0.13, 0.16);
    rig.rightLeg.position.set(0.15, 0.13, 0.16);
    rig.leftLeg.rotation.set(-1.12, 0, 0.1);
    rig.rightLeg.rotation.set(-1.12, 0, -0.1);
    rig.leftArmPivot.rotation.set(-0.46 + splash * 0.12, 0.15, -0.58 + splash * 0.08);
    rig.rightArmPivot.rotation.set(-0.46 - splash * 0.12, -0.15, 0.58 - splash * 0.08);
  } else if (isHouseStargaze) {
    const peer = Math.sin(time * 1.6 + bobOffset) * 0.025;
    rig.bodyPivot.rotation.x = 0.16 + peer * 0.4;
    rig.bodyPivot.rotation.z = Math.sin(time * 1.1 + bobOffset) * 0.02;
    rig.headGroup.rotation.x = -0.34 + peer * 0.5;
    rig.headGroup.rotation.z = 0.06;
    rig.leftFoot.position.set(-0.145, 0.086, 0.05);
    rig.rightFoot.position.set(0.145, 0.086, 0.07);
    rig.leftFoot.rotation.set(0, 0, 0);
    rig.rightFoot.rotation.set(0, 0, 0);
    rig.leftLeg.position.set(-0.145, 0.165, 0.04);
    rig.rightLeg.position.set(0.145, 0.165, 0.05);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.leftArmPivot.rotation.set(-1.12 + peer, 0.22, 0.18);
    rig.rightArmPivot.rotation.set(-1.08 - peer, -0.22, -0.18);
  } else if (isHouseSeatedMode) {
    const sway = Math.sin(time * 2.0 + bobOffset) * 0.08;
    const isReading = housePose === 'read';
    const isPiano = housePose === 'piano';
    const isHarp = housePose === 'harp';
    const isFeast = housePose === 'feast';
    const isTea = housePose === 'tea';
    const isWriteSit = housePose === 'write';
    const isSwing = housePose === 'sit' && houseSpotId === 'sit_swing';

    rig.bodyPivot.rotation.x = isReading || isWriteSit
      ? 0.12
      : isPiano
      ? 0.08 + Math.sin(time * 3.2) * 0.04
      : isSwing
      ? Math.sin(time * 1.2) * 0.14
      : isTea || isFeast
      ? 0.06 + Math.sin(time * 2.4) * 0.04
      : -0.03 + Math.sin(time * 1.5) * 0.015;
    rig.bodyPivot.rotation.z = isPiano || isHarp
      ? Math.sin(time * 2.6 + bobOffset) * 0.075
      : Math.sin(time * 1.2 + bobOffset) * 0.025;
    rig.headGroup.rotation.x = isReading || isWriteSit
      ? 0.18
      : isTea && Math.sin(time * 2.1) > 0.25
      ? -0.16
      : -0.02 + Math.sin(time * 1.6) * 0.03;
    rig.headGroup.rotation.z = isPiano || isHarp ? Math.sin(time * 3.2) * 0.11 : Math.sin(time * 1.1 + bobOffset) * 0.045;

    rig.leftFoot.position.set(-0.145, 0.04 + Math.max(0, sway) * 0.02, 0.31);
    rig.rightFoot.position.set(0.145, 0.04 + Math.max(0, -sway) * 0.02, 0.31);
    rig.leftFoot.rotation.set(0.55 + sway, 0, 0);
    rig.rightFoot.rotation.set(0.55 - sway, 0, 0);
    rig.leftLeg.position.set(-0.145, 0.14, 0.17);
    rig.rightLeg.position.set(0.145, 0.14, 0.17);
    rig.leftLeg.rotation.set(-1.24 + sway * 0.4, 0, 0);
    rig.rightLeg.rotation.set(-1.24 - sway * 0.4, 0, 0);

    if (isPiano) {
      const keyL = Math.sin(time * 10.5);
      const keyR = Math.cos(time * 11.2);
      rig.leftArmPivot.rotation.set(-1.08 + keyL * 0.18, 0.16 + Math.sin(time * 3.1) * 0.22, 0.14);
      rig.rightArmPivot.rotation.set(-1.08 + keyR * 0.18, -0.16 + Math.cos(time * 3.1) * 0.22, -0.14);
    } else if (isHarp) {
      const strum = Math.sin(time * 4.4);
      rig.leftArmPivot.rotation.set(-0.98 + strum * 0.12, 0.28 + strum * 0.26, 0.18);
      rig.rightArmPivot.rotation.set(-0.98 - strum * 0.12, -0.28 - strum * 0.26, -0.18);
    } else if (isTea) {
      const sipping = Math.sin(time * 2.1) > 0.25;
      const whisk = Math.sin(time * 12);
      rig.leftArmPivot.rotation.set(-0.76, 0.22, 0.22);
      rig.rightArmPivot.rotation.set(sipping ? -1.42 : -0.92 + whisk * 0.08, sipping ? -0.35 : -0.18 + whisk * 0.12, -0.2);
    } else if (isFeast) {
      const toast = Math.sin(time * 3.4);
      rig.leftArmPivot.rotation.set(-0.62, 0.18, -0.12);
      rig.rightArmPivot.rotation.set(-1.18 + toast * 0.24, -0.22, -0.18);
    } else if (isWriteSit) {
      const conduct = Math.sin(time * 5.2);
      rig.leftArmPivot.rotation.set(-0.78, 0.18, 0.18);
      rig.rightArmPivot.rotation.set(-1.02 + conduct * 0.18, -0.16 + Math.cos(time * 4.2) * 0.2, -0.2);
    } else if (isReading) {
      rig.leftArmPivot.rotation.set(-0.88, 0.25, 0.24);
      rig.rightArmPivot.rotation.set(-0.88, -0.25, -0.24);
    } else {
      rig.leftArmPivot.rotation.set(-0.34, 0.1, -0.32 + Math.sin(time * 2.1) * 0.04);
      rig.rightArmPivot.rotation.set(-0.34, -0.1, 0.32 - Math.sin(time * 2.1) * 0.04);
    }
  } else if (isHouseStandingAction) {
    rig.leftFoot.position.set(-0.145, 0.086, 0.04);
    rig.rightFoot.position.set(0.145, 0.086, 0.04);
    rig.leftFoot.rotation.set(0, 0, 0);
    rig.rightFoot.rotation.set(0, 0, 0);
    rig.leftLeg.position.set(-0.145, 0.165, 0.02);
    rig.rightLeg.position.set(0.145, 0.165, 0.02);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);

    if (housePose === 'paint') {
      const stroke = Math.sin(time * 5.2);
      const sweep = Math.cos(time * 3.8);
      rig.bodyPivot.rotation.set(0.06, facingYaw + sweep * 0.06, Math.sin(time * 2.2) * 0.05);
      rig.headGroup.rotation.set(-0.08, headYaw + sweep * 0.12, Math.sin(time * 1.9) * 0.09);
      rig.leftArmPivot.rotation.set(-0.92, 0.34, 0.22);
      rig.rightArmPivot.rotation.set(-1.14 + stroke * 0.24, -0.18 + sweep * 0.28, -0.16);
    } else if (housePose === 'water') {
      const pour = Math.sin(time * 3.8);
      rig.bodyPivot.rotation.x = 0.1;
      rig.bodyPivot.rotation.z = Math.sin(time * 2.5) * 0.06;
      rig.headGroup.rotation.x = 0.14;
      rig.leftArmPivot.rotation.set(-0.35, 0, -0.36);
      rig.rightArmPivot.rotation.set(-1.12 + pour * 0.12, -0.14, 0.18);
    } else if (housePose === 'plant' || housePose === 'birdbath') {
      const pat = Math.sin(time * 6.5);
      rig.bodyPivot.rotation.x = 0.26 + pat * 0.05;
      rig.bodyPivot.rotation.z = Math.sin(time * 3.2) * 0.04;
      rig.headGroup.rotation.x = 0.18;
      rig.leftArmPivot.rotation.set(-1.02 + pat * 0.22, 0.2, 0.18);
      rig.rightArmPivot.rotation.set(-1.08 - pat * 0.22, -0.2, -0.18);
    } else if (housePose === 'tend_fire') {
      const poke = Math.sin(time * 5.8);
      rig.bodyPivot.rotation.x = 0.22 + poke * 0.04;
      rig.bodyPivot.rotation.z = 0;
      rig.headGroup.rotation.x = 0.08;
      rig.leftArmPivot.rotation.set(-0.45, 0.15, -0.26);
      rig.rightArmPivot.rotation.set(-1.04 + poke * 0.28, -0.18, -0.12);
    } else if (housePose === 'clock') {
      rig.bodyPivot.rotation.x = -0.06;
      rig.bodyPivot.rotation.z = Math.sin(time * 2.2) * 0.05;
      rig.headGroup.rotation.x = -0.36 + Math.sin(time * 4.5) * 0.06;
      rig.headGroup.rotation.z = 0.12;
      rig.leftArmPivot.rotation.set(-0.36, 0.12, -0.3);
      rig.rightArmPivot.rotation.set(-0.96, -0.22, 0.2);
    } else if (housePose === 'wind_box') {
      const crank = time * 11.5;
      rig.bodyPivot.rotation.x = 0.18;
      rig.bodyPivot.rotation.z = Math.sin(time * 3.5) * 0.05;
      rig.headGroup.rotation.x = 0.16;
      rig.leftArmPivot.rotation.set(-0.82, 0.22, 0.2);
      rig.rightArmPivot.rotation.set(-0.96 + Math.sin(crank) * 0.22, -0.18 + Math.cos(crank) * 0.22, -0.18);
    } else if (housePose === 'cook' || housePose === 'brew') {
      const stir = time * 8.2;
      rig.bodyPivot.rotation.x = 0.1 + Math.sin(time * 3.0) * 0.04;
      rig.bodyPivot.rotation.z = Math.sin(time * 2.4) * 0.04;
      rig.headGroup.rotation.x = 0.08;
      rig.leftArmPivot.rotation.set(-0.74, 0.2, 0.18);
      rig.rightArmPivot.rotation.set(-0.98 + Math.sin(stir) * 0.18, -0.15 + Math.cos(stir) * 0.22, -0.18);
    } else if (housePose === 'pantry') {
      const reach = Math.sin(time * 5.2);
      rig.bodyPivot.rotation.x = -0.05;
      rig.bodyPivot.rotation.z = Math.sin(time * 3.2) * 0.05;
      rig.headGroup.rotation.x = -0.26;
      rig.leftArmPivot.rotation.set(-0.4, 0.1, -0.35);
      rig.rightArmPivot.rotation.set(-2.05 + reach * 0.18, -0.12, 0.2);
    } else if (housePose === 'icebox') {
      const nibble = Math.sin(time * 7.5);
      rig.bodyPivot.rotation.x = 0.06;
      rig.bodyPivot.rotation.z = Math.sin(time * 2.5) * 0.04;
      rig.headGroup.rotation.x = -0.08 + Math.max(0, nibble) * 0.08;
      rig.leftArmPivot.rotation.set(-0.95, 0.16, 0.2);
      rig.rightArmPivot.rotation.set(-1.26 + nibble * 0.14, -0.32, -0.22);
    } else if (housePose === 'wardrobe' || housePose === 'china') {
      const wave = Math.sin(time * 5.2);
      rig.bodyPivot.rotation.x = 0.08;
      rig.bodyPivot.rotation.z = Math.sin(time * 3.1) * 0.06;
      rig.headGroup.rotation.x = -0.08;
      rig.leftArmPivot.rotation.set(-0.98 + wave * 0.14, 0.25, 0.24);
      rig.rightArmPivot.rotation.set(-0.98 - wave * 0.14, -0.25, -0.24);
    } else if (housePose === 'mirror') {
      const primp = Math.sin(time * 6.5);
      rig.bodyPivot.rotation.x = 0.03;
      rig.bodyPivot.rotation.z = Math.sin(time * 2.8) * 0.08;
      rig.headGroup.rotation.x = -0.06;
      rig.headGroup.rotation.z = Math.sin(time * 3.0) * 0.11;
      rig.leftArmPivot.rotation.set(-0.52, 0.12, -0.45);
      rig.rightArmPivot.rotation.set(-1.35 + primp * 0.16, -0.34, 0.35 + primp * 0.14);
    } else if (housePose === 'spin_globe' || housePose === 'orrery') {
      const swipe = Math.sin(time * 7.0);
      rig.bodyPivot.rotation.x = 0.12;
      rig.bodyPivot.rotation.z = swipe * 0.05;
      rig.headGroup.rotation.x = -0.06;
      rig.leftArmPivot.rotation.set(-0.68, 0.16, 0.18);
      rig.rightArmPivot.rotation.set(-1.08 + swipe * 0.26, -0.18 + Math.cos(time * 7.0) * 0.32, -0.22);
    } else if (housePose === 'feed_fish') {
      const sprinkle = Math.sin(time * 10.5);
      rig.bodyPivot.rotation.x = 0.08;
      rig.bodyPivot.rotation.z = Math.sin(time * 3.0) * 0.04;
      rig.headGroup.rotation.x = -0.06;
      rig.leftArmPivot.rotation.set(-0.42, 0.1, -0.32);
      rig.rightArmPivot.rotation.set(-1.18 + sprinkle * 0.2, -0.18 + Math.cos(time * 9) * 0.16, -0.24);
    } else if (housePose === 'write') {
      const brush = Math.sin(time * 6.5);
      rig.bodyPivot.rotation.x = 0.18;
      rig.bodyPivot.rotation.z = Math.sin(time * 2.2) * 0.03;
      rig.headGroup.rotation.x = 0.18;
      rig.leftArmPivot.rotation.set(-0.82, 0.22, 0.2);
      rig.rightArmPivot.rotation.set(-1.04 + brush * 0.14, -0.18 + Math.cos(time * 4.5) * 0.22, -0.18);
    } else {
      // incense or fallback standing interact
      const wave = Math.sin(time * 4.8);
      rig.bodyPivot.rotation.x = 0.12;
      rig.bodyPivot.rotation.z = Math.sin(time * 2.5) * 0.03;
      rig.headGroup.rotation.x = 0.04;
      rig.leftArmPivot.rotation.set(-0.55, 0.15, -0.28);
      rig.rightArmPivot.rotation.set(-1.02 + wave * 0.18, -0.18, 0.22);
    }
  } else if (isFishingMode) {
    if (isFishingCelebrate) {
      const cheer = Math.sin(time * 9.5);
      rig.bodyPivot.rotation.x = -0.06;
      rig.bodyPivot.rotation.z = Math.sin(time * 6.5) * 0.08;
      rig.headGroup.rotation.x = -0.14 + Math.sin(time * 7.8) * 0.05;
      rig.headGroup.rotation.z = Math.sin(time * 6.5) * 0.11;
      rig.leftFoot.position.set(-0.145, 0.086 + Math.max(0, cheer) * 0.04, 0.06);
      rig.rightFoot.position.set(0.145, 0.086 + Math.max(0, -cheer) * 0.04, 0.06);
      rig.leftFoot.rotation.set(0, 0, 0);
      rig.rightFoot.rotation.set(0, 0, 0);
      rig.leftLeg.position.set(-0.145, 0.165 + Math.max(0, cheer) * 0.03, 0.04);
      rig.rightLeg.position.set(0.145, 0.165 + Math.max(0, -cheer) * 0.03, 0.04);
      rig.leftLeg.rotation.set(0, 0, 0);
      rig.rightLeg.rotation.set(0, 0, 0);
      rig.leftArmPivot.rotation.set(-0.36, 0, -(1.75 + cheer * 0.32));
      rig.rightArmPivot.rotation.set(-0.36, 0, 1.75 + cheer * 0.32);
    } else if (isFishingReel) {
      const crank = time * 14.5;
      const tugPump = Math.sin(time * 5.4);
      rig.bodyPivot.rotation.x = -0.22 + tugPump * 0.075;
      rig.bodyPivot.rotation.z = Math.sin(time * 5.4) * 0.055;
      rig.headGroup.rotation.x = 0.09 - tugPump * 0.05;
      rig.headGroup.rotation.z = Math.sin(time * 5.4) * 0.04;
      rig.leftFoot.position.set(-0.145, -0.02 + Math.sin(time * 8) * 0.025, 0.31);
      rig.rightFoot.position.set(0.145, -0.02 - Math.sin(time * 8) * 0.025, 0.31);
      rig.leftFoot.rotation.set(0.68 + Math.sin(time * 8) * 0.14, 0, 0);
      rig.rightFoot.rotation.set(0.68 - Math.sin(time * 8) * 0.14, 0, 0);
      rig.leftLeg.position.set(-0.145, 0.115, 0.17);
      rig.rightLeg.position.set(0.145, 0.115, 0.17);
      rig.leftLeg.rotation.set(-0.78 + Math.sin(time * 8) * 0.08, 0, 0);
      rig.rightLeg.rotation.set(-0.78 - Math.sin(time * 8) * 0.08, 0, 0);
      rig.leftArmPivot.rotation.set(-0.98 + tugPump * 0.12, 0.22, 0.22);
      rig.rightArmPivot.rotation.set(
        -0.94 + Math.sin(crank) * 0.26,
        -0.22 + Math.cos(crank) * 0.16,
        -0.24 + Math.cos(crank) * 0.14
      );
    } else {
      const dangleL = Math.sin(time * 2.1) * 0.14;
      const dangleR = Math.sin(time * 2.1 + 1.8) * 0.14;
      rig.bodyPivot.rotation.x = 0.05 + Math.sin(time * 1.9) * 0.02;
      rig.bodyPivot.rotation.z = Math.sin(time * 1.3) * 0.025;
      rig.headGroup.rotation.x = -0.05 + Math.sin(time * 1.5) * 0.03;
      rig.headGroup.rotation.z = Math.sin(time * 1.1) * 0.04;
      rig.leftFoot.position.set(-0.145, -0.03, 0.32);
      rig.rightFoot.position.set(0.145, -0.03, 0.32);
      rig.leftFoot.rotation.set(0.58 + dangleL, 0, 0);
      rig.rightFoot.rotation.set(0.58 + dangleR, 0, 0);
      rig.leftLeg.position.set(-0.145, 0.11, 0.18);
      rig.rightLeg.position.set(0.145, 0.11, 0.18);
      rig.leftLeg.rotation.set(-0.82 + dangleL * 0.6, 0, 0);
      rig.rightLeg.rotation.set(-0.82 + dangleR * 0.6, 0, 0);
      const calmHold = Math.sin(time * 2.1) * 0.04;
      rig.leftArmPivot.rotation.set(-0.78 + calmHold, 0.2, 0.24);
      rig.rightArmPivot.rotation.set(-0.78 + calmHold, -0.2, -0.24);
    }
  } else if (isAirborne) {
    const gb = ms.glideBlend;
    const flapPulse = isWingFlapping ? Math.sin(time * 13.5 + bobOffset) : 0;
    const baseAirPitch = isWingFlapping
      ? -0.18 + flapPulse * 0.08
      : isSwimming
      ? THREE.MathUtils.clamp(-jumpVy * 0.075, -0.45, 0.52)
      : THREE.MathUtils.clamp(-jumpVy * 0.032, -0.18, 0.18);
    rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(baseAirPitch, 0.22, gb * (isWingFlapping ? 0.3 : 1));
    rig.bodyPivot.rotation.z = ms.turnBank * (0.95 + gb * 0.65);
    rig.headGroup.rotation.x = isWingFlapping
      ? -0.22 + flapPulse * 0.05
      : THREE.MathUtils.lerp(-0.12, -0.22, gb);
    rig.headGroup.rotation.z = ms.turnBank * 0.28;

    const glideKick = Math.sin(time * 7.5 + bobOffset) * 0.08 * gb;
    const flapKick = isWingFlapping ? flapPulse * 0.14 : 0;
    rig.leftFoot.position.set(-0.145, 0.185 - 0.03 * gb, -0.05 - 0.09 * gb);
    rig.rightFoot.position.set(0.145, 0.155, THREE.MathUtils.lerp(0.07, -0.14, gb));
    rig.leftFoot.rotation.set(0.18 + 0.34 * gb + glideKick + flapKick, 0, 0);
    rig.rightFoot.rotation.set(-0.14 + 0.66 * gb - glideKick - flapKick, 0, 0);
    rig.leftLeg.position.set(-0.145, 0.22 - 0.02 * gb, -0.02 - 0.05 * gb);
    rig.rightLeg.position.set(0.145, 0.205, THREE.MathUtils.lerp(0.045, -0.07, gb));
    rig.leftLeg.rotation.set(0.24 + 0.34 * gb + glideKick + flapKick, 0, 0);
    rig.rightLeg.rotation.set(-0.22 + 0.8 * gb - glideKick - flapKick, 0, 0);

    const wingSpread = 1.48 + Math.sin(time * 6.8 + bobOffset) * 0.08;
    const flapArmZ = 1.28 + flapPulse * 0.62;
    const targetArmX = isWingFlapping ? -0.32 + flapPulse * 0.22 : THREE.MathUtils.lerp(-0.42, -0.16, gb);
    const targetArmZ = isWingFlapping ? flapArmZ : THREE.MathUtils.lerp(0.92, wingSpread, gb);
    rig.leftArmPivot.rotation.set(targetArmX, 0, -targetArmZ);
    rig.rightArmPivot.rotation.set(targetArmX, 0, targetArmZ);
  } else if (isSwimming || isDiving) {
    const diveFactor = ms.diveBlend;
    const vertSpeedMag = Math.abs(jumpVy);
    const isSteepDepthSwim = isDiving && (vertSpeedMag > 0.5 || jumpZ > 0.18);
    const effFreq = isDiving
      ? isSprinting || isSteepDepthSwim
        ? 11.4
        : 7.8
      : swimFreq;
    const activeSwim = isMoving || isSteepDepthSwim;
    const paddle = activeSwim ? Math.sin(time * effFreq) : Math.sin(time * 4.2 + bobOffset) * 0.45;
    const depthClear = THREE.MathUtils.clamp(jumpZ / 0.9, 0, 1);
    const divePitchScale = jumpVy > 0 ? 0.95 : 0.32 + 0.68 * depthClear;
    const vertDivePitch = isDiving
      ? THREE.MathUtils.clamp(-jumpVy * 0.12, -0.72, 0.78) * divePitchScale
      : 0;
    const baseBodyPitch = activeSwim
      ? (isSprinting ? (isDiving ? 0.78 : 0.72) : isDiving ? 0.54 : 0.54)
      : isDiving
      ? 0.22
      : 0.16;
    rig.bodyPivot.rotation.x = THREE.MathUtils.clamp(baseBodyPitch + vertDivePitch, -0.68, 1.08);
    rig.bodyPivot.rotation.z =
      (activeSwim ? Math.sin(time * effFreq * 0.5) * 0.14 : Math.sin(time * 2.4 + bobOffset) * 0.05) +
      ms.turnBank * 1.15;
    rig.headGroup.rotation.x = THREE.MathUtils.clamp(
      (activeSwim ? (isSprinting ? -0.48 : -0.36) : -0.14) - vertDivePitch * 0.28,
      -0.66,
      0.24
    );
    rig.headGroup.rotation.z = ms.turnBank * 0.25;

    const kick = activeSwim
      ? Math.sin(time * effFreq * (isDiving ? 1.25 : 1.45)) * (0.09 + diveFactor * 0.03)
      : Math.sin(time * 4.2 + bobOffset) * 0.03;
    rig.leftFoot.position.set(-0.145, 0.14 + kick, -0.14);
    rig.rightFoot.position.set(0.145, 0.14 - kick, -0.14);
    rig.leftFoot.rotation.set(0.28 + diveFactor * 0.18, 0, 0);
    rig.rightFoot.rotation.set(0.28 + diveFactor * 0.18, 0, 0);
    rig.leftLeg.position.set(-0.145, 0.185 + kick * 0.6, -0.07);
    rig.rightLeg.position.set(0.145, 0.185 - kick * 0.6, -0.07);
    rig.leftLeg.rotation.set(0.45 + diveFactor * 0.16, 0, 0);
    rig.rightLeg.rotation.set(0.45 + diveFactor * 0.16, 0, 0);

    if (activeSwim) {
      const strokeReach = isSprinting || isSteepDepthSwim ? 1.18 : 1.05;
      rig.leftArmPivot.rotation.set(-0.62 + paddle * strokeReach, 0, -0.52 - diveFactor * 0.18);
      rig.rightArmPivot.rotation.set(-0.62 - paddle * strokeReach, 0, 0.52 + diveFactor * 0.18);
    } else {
      rig.leftArmPivot.rotation.set(-0.32, 0, -0.64 + paddle * 0.28);
      rig.rightArmPivot.rotation.set(-0.32, 0, 0.64 - paddle * 0.28);
    }
  } else {
    const stride = Math.sin(ms.stridePhase + bobOffset) * ms.walkBlend;
    const walkLean = (0.065 + ms.sprintBlend * 0.105) * ms.walkBlend;

    rig.bodyPivot.rotation.x = isBowing
      ? 0.34 * (0.5 + 0.5 * Math.sin(time * 2.4 + bobOffset))
      : isSleeping
      ? 0.12
      : isSheltering
      ? 0.12
      : isStargazing
      ? -0.08
      : walkLean;
    rig.bodyPivot.rotation.z =
      (ms.walkBlend > 0.05
        ? Math.sin(ms.stridePhase * 0.5 + bobOffset) * 0.068 * ms.walkBlend
        : isDancing
        ? Math.sin(time * 3.4 + bobOffset) * 0.14
        : isSleeping
        ? 0.05 + Math.sin(time * 1.4 + bobOffset) * 0.02
        : Math.sin(time * 1.8 + bobOffset) * 0.032) + ms.turnBank;

    rig.headGroup.rotation.x =
      headPitch +
      (isBowing
        ? 0.24 * (0.5 + 0.5 * Math.sin(time * 2.4 + bobOffset))
        : isYawning
        ? -0.16 - Math.sin(time * 2.2) * 0.05
        : isSleeping
        ? 0.16
        : isStargazing
        ? -0.26
        : isSheltering
        ? 0.14
        : -walkLean * 0.6 + Math.sin(time * 2.4 + bobOffset) * 0.035);
    rig.headGroup.rotation.z = isDancing
      ? Math.sin(time * 3.4 + bobOffset) * 0.12
      : isPondering
      ? -0.16
      : isWinking
      ? 0.18
      : isSleeping
      ? 0.12
      : isWhistling
      ? Math.sin(time * 3.8 + bobOffset) * 0.14
      : Math.sin(time * 1.6 + bobOffset * 1.7) * 0.055 + ms.turnBank * 0.22;

    const footLiftL = Math.max(0, stride) * (0.075 + ms.sprintBlend * 0.032);
    const footLiftR = Math.max(0, -stride) * (0.075 + ms.sprintBlend * 0.032);
    const strideDepth = 0.12 + ms.sprintBlend * 0.035;
    rig.leftFoot.position.set(-0.145, 0.086 + footLiftL, 0.04 + stride * strideDepth);
    rig.rightFoot.position.set(0.145, 0.086 + footLiftR, 0.04 - stride * strideDepth);
    rig.leftFoot.rotation.set(-stride * (0.28 + ms.sprintBlend * 0.12), 0, 0);
    rig.rightFoot.rotation.set(stride * (0.28 + ms.sprintBlend * 0.12), 0, 0);
    rig.leftLeg.position.set(-0.145, 0.165 + footLiftL * 0.55, 0.02 + stride * (0.065 + ms.sprintBlend * 0.025));
    rig.rightLeg.position.set(0.145, 0.165 + footLiftR * 0.55, 0.02 - stride * (0.065 + ms.sprintBlend * 0.025));
    rig.leftLeg.rotation.set(-stride * (0.45 + ms.sprintBlend * 0.18), 0, 0);
    rig.rightLeg.rotation.set(stride * (0.45 + ms.sprintBlend * 0.18), 0, 0);

    if (isWaving && !isMoving) {
      rig.leftArmPivot.rotation.set(-0.12, 0, -0.36);
      rig.rightArmPivot.rotation.set(-0.42, 0, 2.22 + Math.sin(time * 10 + bobOffset) * 0.36);
    } else if ((isDancing || isCheering) && !isMoving) {
      const cheer = Math.sin(time * 6.8 + bobOffset);
      const lift = (isCheering ? 1.82 : 1.25) + cheer * 0.42;
      rig.leftArmPivot.rotation.set(-0.32, 0, -lift);
      rig.rightArmPivot.rotation.set(-0.32, 0, lift);
    } else if (isTwirling) {
      rig.leftArmPivot.rotation.set(-0.22, 0, -1.28);
      rig.rightArmPivot.rotation.set(-0.22, 0, 1.28);
    } else if (isPondering) {
      rig.leftArmPivot.rotation.set(-0.48, 0, 0.34);
      rig.rightArmPivot.rotation.set(-1.34, 0, -0.36);
    } else if (isWinking) {
      rig.leftArmPivot.rotation.set(-0.18, 0, -0.46);
      rig.rightArmPivot.rotation.set(-0.48, 0, 1.65);
    } else if (isFloating) {
      const fSway = Math.sin(time * 2.6 + bobOffset) * 0.14;
      rig.leftArmPivot.rotation.set(-0.24, 0, -1.12 + fSway);
      rig.rightArmPivot.rotation.set(-0.24, 0, 1.12 - fSway);
    } else if (isYawning) {
      const yLift = 1.95 + Math.sin(time * 2.2) * 0.16;
      rig.leftArmPivot.rotation.set(-0.32, 0, -yLift);
      rig.rightArmPivot.rotation.set(-0.32, 0, yLift);
    } else if (isHugging) {
      const hPulse = Math.sin(time * 3.2 + bobOffset) * 0.12;
      rig.leftArmPivot.rotation.set(-1.05, 0, 0.18 + hPulse);
      rig.rightArmPivot.rotation.set(-1.05, 0, -0.18 - hPulse);
    } else if (isBowing) {
      rig.leftArmPivot.rotation.set(-0.2, 0, -0.22);
      rig.rightArmPivot.rotation.set(-0.2, 0, 0.22);
    } else if (isSleeping) {
      rig.leftArmPivot.rotation.set(-0.35, 0, -0.24);
      rig.rightArmPivot.rotation.set(-0.35, 0, 0.24);
    } else if (isWhistling) {
      const wSwing = Math.sin(time * 3.8 + bobOffset) * 0.2;
      rig.leftArmPivot.rotation.set(0.35 + wSwing, 0, -0.28);
      rig.rightArmPivot.rotation.set(0.35 - wSwing, 0, 0.28);
    } else if (isShivering || isSheltering) {
      const hugTuck = isShivering ? Math.sin(time * 22 + bobOffset) * 0.08 : 0;
      rig.leftArmPivot.rotation.set(-0.74, 0.18, 0.48 + hugTuck);
      rig.rightArmPivot.rotation.set(-0.74, -0.18, -0.48 - hugTuck);
    } else {
      const idleSwing = Math.sin(time * 2.4 + bobOffset) * 0.09 * (1 - ms.walkBlend);
      const baseSpread = (sp === 'penguin' ? 0.54 : 0.36) + ms.sprintBlend * 0.16;
      const armPump = 0.62 + ms.sprintBlend * 0.34;
      rig.leftArmPivot.rotation.set(stride * armPump + idleSwing, 0, -baseSpread);
      rig.rightArmPivot.rotation.set(-stride * armPump - idleSwing, 0, baseSpread);
    }
  }

  // Sync sculpted shoes seamlessly with foot motion across walk, sprint, swim, jump & fishing
  rig.leftShoeGroup.position.copy(rig.leftFoot.position);
  rig.leftShoeGroup.rotation.copy(rig.leftFoot.rotation);
  rig.rightShoeGroup.position.copy(rig.rightFoot.position);
  rig.rightShoeGroup.rotation.copy(rig.rightFoot.rotation);

  // Toggle pooled handheld house props (zero runtime allocation)
  const hp = isHousePoseMode ? housePose : undefined;
  if (rig.propBookGroup) rig.propBookGroup.visible = hp === 'read';
  if (rig.propBrushGroup) rig.propBrushGroup.visible = hp === 'paint' || hp === 'write' || hp === 'cook';
  if (rig.propPaletteGroup) rig.propPaletteGroup.visible = hp === 'paint';
  if (rig.propCanGroup) rig.propCanGroup.visible = hp === 'water';
  if (rig.propCupGroup) rig.propCupGroup.visible = hp === 'tea' || hp === 'feast' || hp === 'brew';
  if (rig.propPokerGroup) rig.propPokerGroup.visible = hp === 'tend_fire';
  if (rig.propTreatGroup) rig.propTreatGroup.visible = hp === 'icebox';

  // Update 3D Fishing Rod flex & spinning reel crank
  if (
    rig.fishingRodGroup &&
    rig.fishingRodBasePivot &&
    rig.fishingRodMidPivot &&
    rig.fishingRodTipPivot &&
    rig.fishingReelHandle
  ) {
    rig.fishingRodGroup.visible = isFishingMode;
    if (isFishingMode) {
      if (isFishingCelebrate) {
        rig.fishingRodGroup.position.set(0.32, 0.34, 0.18);
        rig.fishingRodGroup.rotation.set(0, 0.14, -0.24);
        rig.fishingRodBasePivot.rotation.set(-0.52 + Math.sin(time * 7) * 0.06, 0, 0);
        rig.fishingRodMidPivot.rotation.set(0.06, 0, 0);
        rig.fishingRodTipPivot.rotation.set(0.08, 0, 0);
        rig.fishingReelHandle.rotation.x = 0;
      } else if (isFishingReel) {
        const tugPump = Math.sin(time * 5.4);
        const flex = 0.26 + fishProg * 0.18 + Math.max(0, Math.sin(time * 11.2)) * 0.16;
        rig.fishingRodGroup.position.set(0.11, 0.35, 0.27);
        rig.fishingRodGroup.rotation.set(0, -0.06, 0);
        rig.fishingRodBasePivot.rotation.set(-0.46 - tugPump * 0.09, 0, 0);
        rig.fishingRodMidPivot.rotation.set(flex * 0.62, 0, 0);
        rig.fishingRodTipPivot.rotation.set(flex * 0.96, 0, 0);
        rig.fishingReelHandle.rotation.x = time * 14.5;
      } else {
        const calmSway = Math.sin(time * 2.1);
        rig.fishingRodGroup.position.set(0.1, 0.33, 0.28);
        rig.fishingRodGroup.rotation.set(0, -0.04, 0);
        rig.fishingRodBasePivot.rotation.set(-0.34 + calmSway * 0.03, 0, 0);
        rig.fishingRodMidPivot.rotation.set(0.07 + calmSway * 0.02, 0, 0);
        rig.fishingRodTipPivot.rotation.set(0.09 + calmSway * 0.025, 0, 0);
        rig.fishingReelHandle.rotation.x = 0;
      }
    }
  }

  // Tail & Wing natural flutter animation
  rig.tailGroup.rotation.y = Math.sin(time * (isSwimming ? 7 : isMoving || isDancing ? 5.2 : 3.6) + bobOffset) * 0.38;
  rig.tailGroup.rotation.x = Math.cos(time * 2.8 + bobOffset) * 0.08;
  if (rig.wingL && rig.wingR) {
    const flapSpeed = isAirborne || isMoving ? 12 : isDancing ? 8 : 3.2;
    const flapAmp = isAirborne ? 0.45 : isMoving ? 0.28 : isDancing ? 0.24 : 0.14;
    const flap = Math.sin(time * flapSpeed + bobOffset) * flapAmp;
    rig.wingL.rotation.y = flap;
    rig.wingR.rotation.y = -flap;
  }

  if (rig.outfitCapeMesh) {
    rig.outfitCapeMesh.rotation.x =
      0.18 +
      (isAirborne
        ? 0.36
        : isSwimming
        ? 0.44
        : isMoving
        ? 0.2 + Math.sin(time * 10 + bobOffset) * 0.08
        : Math.sin(time * 2.8 + bobOffset) * 0.04);
  }
  if (rig.outfitTailMesh) {
    rig.outfitTailMesh.rotation.x =
      -0.22 - (isAirborne || isMoving ? 0.14 + Math.sin(time * 9 + bobOffset) * 0.06 : Math.sin(time * 3.2 + bobOffset) * 0.04);
  }
  if (rig.outfitWingL && rig.outfitWingR) {
    const fFlap = Math.sin(time * (isAirborne ? 16 : isMoving ? 11 : 4.2) + bobOffset) * (isAirborne ? 0.45 : 0.22);
    rig.outfitWingL.rotation.y = fFlap;
    rig.outfitWingR.rotation.y = -fFlap;
  }

  // Frame-rate independent second-order spring physics for hair
  if (
    rig.hairTailL ||
    rig.hairTailR ||
    rig.hairTailBack ||
    rig.hairSideL ||
    rig.hairSideR ||
    rig.hairBunL ||
    rig.hairBunR ||
    rig.hairCrest
  ) {
    const hs = rig.hairSpring;
    const stepDt = dt;
    const speedNorm =
      opts.moveSpeed !== undefined
        ? THREE.MathUtils.clamp(opts.moveSpeed, 0, 2.4)
        : isMoving
        ? isSprinting
          ? 1.55
          : 1.0
        : 0;
    const totalYaw = facingYaw + headYaw * 0.7;

    if (!hs.initialized || rawDt < -0.02 || rawDt > 0.5 || Math.abs(jumpZ - hs.prevJumpZ) > 0.85) {
      hs.pitch = THREE.MathUtils.clamp(speedNorm * 0.24, 0, 0.45);
      hs.pitchVel = 0;
      hs.roll = 0;
      hs.rollVel = 0;
      hs.bounce = 0;
      hs.bounceVel = 0;
      hs.initialized = true;
      hs.prevTime = time;
      hs.prevYaw = totalYaw;
      hs.prevJumpZ = jumpZ;
      hs.prevJumpVy = jumpVy;
      hs.prevHop = hop;
      hs.prevMoveSpeed = speedNorm;
      hs.lastHairKey = hairKey;
    } else {
      if (hs.lastHairKey !== hairKey) {
        hs.lastHairKey = hairKey;
        hs.pitchVel *= 0.25;
        hs.rollVel *= 0.25;
        hs.bounceVel *= 0.25;
      }

      const hopVy = stepDt > 0.001 ? THREE.MathUtils.clamp((hop - hs.prevHop) / stepDt, -4.5, 4.5) : 0;
      const effVy = isAirborne ? THREE.MathUtils.clamp(jumpVy, -10, 8) : hopVy;
      const dVy = THREE.MathUtils.clamp(effVy - hs.prevJumpVy, -8, 12);
      const dSpeed = THREE.MathUtils.clamp(speedNorm - hs.prevMoveSpeed, -1.6, 1.6);
      let dYaw = ((totalYaw - hs.prevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(dYaw) > 1.2) dYaw = 0;

      if (Math.abs(dVy) > 0.08) {
        hs.bounceVel -= dVy * 0.36;
        hs.pitchVel -= dVy * 0.28;
      }
      if (Math.abs(dSpeed) > 0.01) {
        hs.pitchVel += dSpeed * 1.15;
      }
      if (Math.abs(dYaw) > 0.001) {
        hs.rollVel += dYaw * 1.35;
      }

      const fallFloat = isAirborne && jumpVy < 0 ? Math.min(0.85, -jumpVy * 0.13) : 0;
      const riseDrag = isAirborne && jumpVy > 0 ? Math.min(0.28, jumpVy * 0.045) : 0;
      const swimDrag = isSwimming ? (isMoving ? 0.44 : 0.22) : 0;
      const strideFlutter = isMoving ? Math.sin(time * (isSprinting ? 14 : 10) + bobOffset) * 0.045 : 0;
      const idleBreeze = !isMoving && !isAirborne ? Math.sin(time * 2.1 + bobOffset) * 0.028 : 0;

      const targetPitch = THREE.MathUtils.clamp(
        speedNorm * 0.26 + fallFloat - riseDrag + swimDrag + strideFlutter + idleBreeze,
        -0.16,
        0.86
      );
      const strideSway = isMoving
        ? Math.sin(time * (isSprinting ? 7.5 : 5.5) + bobOffset) * 0.075
        : Math.sin(time * 1.6 + bobOffset) * 0.025;
      const yawRate = stepDt > 0.001 ? THREE.MathUtils.clamp(dYaw / stepDt, -8, 8) : 0;
      const targetRoll = THREE.MathUtils.clamp(strideSway + yawRate * 0.038, -0.35, 0.35);
      const targetBounce = THREE.MathUtils.clamp(
        (isAirborne ? THREE.MathUtils.clamp(-jumpVy * 0.048, -0.22, 0.36) : -hop * 0.32) +
          (isSwimming ? Math.sin(time * 3.5 + bobOffset) * 0.04 : 0),
        -0.25,
        0.38
      );

      const subSteps = stepDt > 0.018 ? 3 : 2;
      const h = stepDt / subSteps;
      const pitchK = isSwimming ? 58 : 138;
      const pitchC = isSwimming ? 11.2 : 13.6;
      const rollK = isSwimming ? 54 : 112;
      const rollC = isSwimming ? 10.6 : 12.2;
      const bounceK = isSwimming ? 75 : 185;
      const bounceC = isSwimming ? 12.0 : 14.8;

      for (let s = 0; s < subSteps; s++) {
        const pitchAcc = (targetPitch - hs.pitch) * pitchK - hs.pitchVel * pitchC;
        hs.pitchVel += pitchAcc * h;
        hs.pitch += hs.pitchVel * h;

        const rollAcc = (targetRoll - hs.roll) * rollK - hs.rollVel * rollC;
        hs.rollVel += rollAcc * h;
        hs.roll += hs.rollVel * h;

        const bounceAcc = (targetBounce - hs.bounce) * bounceK - hs.bounceVel * bounceC;
        hs.bounceVel += bounceAcc * h;
        hs.bounce += hs.bounceVel * h;
      }

      hs.pitch = THREE.MathUtils.clamp(hs.pitch, -0.26, 1.02);
      hs.roll = THREE.MathUtils.clamp(hs.roll, -0.48, 0.48);
      hs.bounce = THREE.MathUtils.clamp(hs.bounce, -0.34, 0.46);
      hs.pitchVel = THREE.MathUtils.clamp(hs.pitchVel, -8, 8);
      hs.rollVel = THREE.MathUtils.clamp(hs.rollVel, -7, 7);
      hs.bounceVel = THREE.MathUtils.clamp(hs.bounceVel, -7, 7);

      hs.prevTime = time;
      hs.prevYaw = totalYaw;
      hs.prevJumpZ = jumpZ;
      hs.prevJumpVy = effVy;
      hs.prevHop = hop;
      hs.prevMoveSpeed = speedNorm;
    }

    const backAmp = rig.hairBackAmp;
    const tailAmp = rig.hairTailAmp;

    if (rig.hairTailBack) {
      rig.hairTailBack.rotation.x = THREE.MathUtils.clamp(
        (hs.pitch * 1.02 + hs.bounce * 0.72) * backAmp,
        -0.16,
        0.92
      );
      rig.hairTailBack.rotation.z = THREE.MathUtils.clamp(hs.roll * 0.85 * backAmp, -0.42, 0.42);
    }

    if (rig.hairTailL && rig.hairTailR) {
      const flare = THREE.MathUtils.clamp(
        (hs.pitch * 0.46 + hs.bounce * 0.62) * tailAmp,
        -0.08,
        0.58
      );
      const tailLagX = THREE.MathUtils.clamp((hs.pitch * 0.85 + hs.bounce * 0.32) * tailAmp, -0.14, 0.74);
      const rollBias = hs.roll * 0.72 * tailAmp;
      rig.hairTailL.rotation.x = tailLagX;
      rig.hairTailR.rotation.x = tailLagX;
      rig.hairTailL.rotation.z = THREE.MathUtils.clamp(-flare + rollBias, -0.68, 0.35);
      rig.hairTailR.rotation.z = THREE.MathUtils.clamp(flare + rollBias, -0.35, 0.68);
    }

    if (rig.hairSideL || rig.hairSideR) {
      const sideBack = THREE.MathUtils.clamp(hs.pitch * 0.42 + hs.bounce * 0.22, -0.04, 0.36);
      const sideFlare = THREE.MathUtils.clamp(hs.pitch * 0.2 + hs.bounce * 0.24, -0.04, 0.24);
      if (rig.hairSideL) {
        rig.hairSideL.rotation.x = sideBack;
        rig.hairSideL.rotation.z = -sideFlare + hs.roll * 0.26;
      }
      if (rig.hairSideR) {
        rig.hairSideR.rotation.x = sideBack;
        rig.hairSideR.rotation.z = sideFlare + hs.roll * 0.26;
      }
    }

    if (rig.hairBunL || rig.hairBunR) {
      const bunLift = THREE.MathUtils.clamp(hs.bounce * 0.12, -0.025, 0.032);
      const bunTiltX = THREE.MathUtils.clamp(hs.pitch * 0.22, -0.06, 0.2);
      const bunTiltZ = THREE.MathUtils.clamp(hs.bounce * 0.2, -0.1, 0.14);
      const bunY = rig.hairHasDomeHat ? 0.22 : 0.35;
      if (rig.hairBunL) {
        rig.hairBunL.position.y = bunY + bunLift;
        rig.hairBunL.rotation.set(bunTiltX, 0, -bunTiltZ + hs.roll * 0.16);
      }
      if (rig.hairBunR) {
        rig.hairBunR.position.y = bunY + bunLift;
        rig.hairBunR.rotation.set(bunTiltX, 0, bunTiltZ + hs.roll * 0.16);
      }
    }

    if (rig.hairCrest && !rig.hairHasDomeHat) {
      const crestLiftMax = rig.hairHasCapHat ? 0.012 : 0.032;
      const crestPitch = THREE.MathUtils.clamp(-hs.pitch * 0.12 - hs.bounce * 0.08, -0.1, 0.05);
      const crestBounceY = THREE.MathUtils.clamp(hs.bounce * 0.1, -0.02, crestLiftMax);
      rig.hairCrest.rotation.set(crestPitch, 0, THREE.MathUtils.clamp(hs.roll * 0.14, -0.08, 0.08));
      const baseCrestY = hairId === 'fluffy_afro' || hairId === 'pomp' ? 0.34 : 0.32;
      rig.hairCrest.position.y = baseCrestY + crestBounceY;
    }
  }
  rig.leftShoeGroup.position.copy(rig.leftFoot.position);
  rig.rightShoeGroup.position.copy(rig.rightFoot.position);
  rig.leftShoeGroup.rotation.copy(rig.leftFoot.rotation);
  rig.rightShoeGroup.rotation.copy(rig.rightFoot.rotation);

  const shadowScale = isFishingMode ? 0.78 : Math.max(0.22, 1 - Math.max(0, jumpZ) * 0.14 - hop * 0.95);
  rig.shadowMesh.visible = !isHouseBedSleep && !isHouseBath && jumpZ > -0.15;
  rig.shadowMesh.scale.setScalar(isHouseSeatedMode ? 0.72 : shadowScale);
  rig.shadowMesh.position.y = isFishingMode ? 0.2 : isSwimming && !isAirborne ? 0.14 : 0.02;

  rig.highlightRing.visible = highlighted;
  if (highlighted) {
    const pulse = 1 + Math.sin(time * 6) * 0.12;
    rig.highlightRing.scale.setScalar(pulse);
  }

  if (rig.flightWingsGroup && rig.flightWingL && rig.flightWingR && rig.flightWingMat) {
    const showFlight = Boolean(opts.cloudWings) || ms.glideBlend > 0.08 || isWingFlapping;
    rig.flightWingsGroup.visible = showFlight;
    if (showFlight) {
      const isThermal = Boolean(opts.thermalWings);
      rig.flightWingMat.color.setHex(isThermal ? 0xffe4b8 : 0xf4fbff);
      rig.flightWingMat.emissive.setHex(isThermal ? 0xff7b39 : 0x8fd5ff);
      rig.flightWingMat.emissiveIntensity = isThermal
        ? 0.72 + Math.sin(time * 9) * 0.18
        : (0.45 + Math.sin(time * 6) * 0.12) *
          (opts.cloudWings || isWingFlapping ? 1 : Math.min(1, ms.glideBlend));
      const wingAlphaMul = opts.cloudWings || isWingFlapping ? 0.9 : 0.76 * ms.glideBlend;
      rig.flightWingMat.opacity = Math.min(wingAlphaMul, opacity);
      const wingFlap = isWingFlapping
        ? Math.sin(time * 13.5 + bobOffset) * 0.72 - 0.05
        : isGliding
        ? Math.sin(time * 4.5 + bobOffset) * 0.14 - 0.12
        : Math.sin(time * (isMoving ? 12.5 : 7.2) + bobOffset) * (isMoving ? 0.52 : 0.28);
      rig.flightWingL.rotation.y = wingFlap;
      rig.flightWingR.rotation.y = -wingFlap;
      rig.flightWingL.rotation.z = Math.cos(time * (isWingFlapping ? 13.5 : 6) + bobOffset) * (isWingFlapping ? 0.22 : 0.08);
      rig.flightWingR.rotation.z = -Math.cos(time * (isWingFlapping ? 13.5 : 6) + bobOffset) * (isWingFlapping ? 0.22 : 0.08);
    }
  }

  const hasAura = Boolean(look.aura && look.aura > 0);
  const auraHex = AURA_COLOR_MAP[look.aura || 0] ?? 0xffd23f;
  for (let i = 0; i < rig.auraOrbs.length; i++) {
    const orb = rig.auraOrbs[i];
    orb.visible = hasAura;
    if (hasAura) {
      const a = time * 2.1 + (i * Math.PI * 2) / rig.auraOrbs.length;
      orb.position.set(Math.cos(a) * 0.62, 0.52 + Math.sin(a * 1.5) * 0.2, Math.sin(a) * 0.62);
      (orb.material as THREE.MeshBasicMaterial).color.setHex(auraHex);
    }
  }
}

// ==================== 3D ADOPTED COMPANION RIG ====================
export interface CompanionRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  shadowMesh: THREE.Mesh;
  ownedMats: THREE.Material[];
  lastId: string;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  hindWingL?: THREE.Object3D;
  hindWingR?: THREE.Object3D;
  tailGroup?: THREE.Object3D;
  finL?: THREE.Object3D;
  finR?: THREE.Object3D;
  spoutGroup?: THREE.Object3D;
  glowPart?: THREE.Object3D;
  orbitMote?: THREE.Object3D;
  rippleRing?: THREE.Object3D;
  earL?: THREE.Object3D;
  earR?: THREE.Object3D;
}

export function createCompanionRig(): CompanionRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getSoftShadowTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(GEO.shadow, shadowMat);
  shadowMesh.scale.setScalar(0.62);
  shadowMesh.position.y = 0.02;
  root.add(shadowMesh);
  return { root, bodyGroup, shadowMesh, ownedMats: [], lastId: '' };
}

export function disposeCompanionRig(comp: CompanionRig): void {
  for (const m of comp.ownedMats) {
    m.dispose();
  }
  comp.ownedMats.length = 0;
  (comp.shadowMesh.material as THREE.Material).dispose();
}

function makeCompStdMat(
  comp: CompanionRig,
  params: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(params);
  comp.ownedMats.push(m);
  return m;
}

function makeCompPhysMat(
  comp: CompanionRig,
  params: THREE.MeshPhysicalMaterialParameters
): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial(params);
  comp.ownedMats.push(m);
  return m;
}

function addCompanionEyePair(
  comp: CompanionRig,
  parent: THREE.Group,
  eyeMat: THREE.Material,
  shineMat: THREE.Material,
  blushMat: THREE.Material,
  xSep: number,
  y: number,
  z: number,
  eyeScale: number,
  blushOffsetY = -0.048,
  blushOffsetX = 0.042
): void {
  const rimMat = makeCompStdMat(comp, { color: 0x3a2648, roughness: 0.42 });
  for (const k of [-1, 1]) {
    const rim = new THREE.Mesh(GEO.orb, rimMat);
    rim.position.set(k * xSep, y, z - 0.004);
    rim.scale.set(eyeScale * 1.12, eyeScale * 1.24, eyeScale * 0.64);
    parent.add(rim);

    const eye = new THREE.Mesh(GEO.orb, eyeMat);
    eye.position.set(k * xSep, y, z);
    eye.scale.set(eyeScale, eyeScale * 1.12, eyeScale * 0.72);
    parent.add(eye);

    const shine = new THREE.Mesh(GEO.orb, shineMat);
    shine.position.set(k * xSep + eyeScale * 0.028, y + eyeScale * 0.032, z + eyeScale * 0.056);
    shine.scale.setScalar(eyeScale * 0.36);
    parent.add(shine);

    const subShine = new THREE.Mesh(GEO.orb, shineMat);
    subShine.position.set(k * xSep - eyeScale * 0.022, y - eyeScale * 0.026, z + eyeScale * 0.052);
    subShine.scale.setScalar(eyeScale * 0.16);
    parent.add(subShine);

    const cheek = new THREE.Mesh(GEO.orb, blushMat);
    cheek.position.set(k * (xSep + blushOffsetX), y + blushOffsetY, z - 0.018);
    cheek.scale.set(eyeScale * 1.28, eyeScale * 0.72, eyeScale * 0.45);
    parent.add(cheek);
  }
}

export function updateCompanionRig(
  comp: CompanionRig,
  id: string,
  time: number,
  headingYaw = 0,
  isFollowing = false
): void {
  if (id === 'none') {
    comp.root.visible = false;
    return;
  }
  comp.root.visible = true;

  if (comp.lastId !== id) {
    comp.lastId = id;
    clearGroup(comp.bodyGroup);
    for (const m of comp.ownedMats) m.dispose();
    comp.ownedMats.length = 0;

    comp.wingL = undefined;
    comp.wingR = undefined;
    comp.hindWingL = undefined;
    comp.hindWingR = undefined;
    comp.tailGroup = undefined;
    comp.finL = undefined;
    comp.finR = undefined;
    comp.spoutGroup = undefined;
    comp.glowPart = undefined;
    comp.orbitMote = undefined;
    comp.rippleRing = undefined;
    comp.earL = undefined;
    comp.earR = undefined;

    const eyeMat = makeCompPhysMat(comp, {
      color: 0x22162b,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const shineMat = makeCompStdMat(comp, {
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
      roughness: 0.08,
    });
    const blushMat = makeCompPhysMat(comp, {
      color: 0xff8fb8,
      roughness: 0.62,
      sheen: 0.4,
      sheenColor: new THREE.Color(0xffc8dc),
    });

    if (id === 'gloom') {
      // Dusk-Cloud Hushling Sprite: 5-puff lavender-silver cloud body, floppy cloud ears, dusk scarf, heirloom stitched brass button, orbiting lullaby spark
      const cloudMat = makeCompPhysMat(comp, {
        color: 0xcdd2e4,
        roughness: 0.76,
        metalness: 0.02,
        sheen: 0.65,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xf4f0ff),
      });
      const cloudCreamMat = makeCompPhysMat(comp, {
        color: 0xe6e9f5,
        roughness: 0.72,
        sheen: 0.65,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xffffff),
      });
      const scarfMat = makeCompPhysMat(comp, {
        color: 0x4f4673,
        roughness: 0.8,
        sheen: 0.55,
        sheenColor: new THREE.Color(0x9a88cf),
      });
      const buttonMat = makeCompPhysMat(comp, {
        map: getCompanionTexture('gloom_button'),
        color: 0xffdf7a,
        emissive: 0xffb703,
        emissiveIntensity: 0.25,
        roughness: 0.24,
        metalness: 0.65,
        clearcoat: 0.5,
      });
      const moteMat = makeCompStdMat(comp, {
        color: 0xfff099,
        emissive: 0xffd23f,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });

      const core = new THREE.Mesh(GEO.torso, cloudMat);
      core.scale.set(0.76, 0.68, 0.72);
      core.castShadow = true;
      comp.bodyGroup.add(core);

      // Billowing cloud puffs around perimeter & crown
      for (const [ox, oy, oz, sc] of [
        [-0.2, -0.02, 0.0, 0.52],
        [0.2, -0.02, 0.0, 0.52],
        [0.0, 0.17, -0.03, 0.54],
        [0.0, -0.04, -0.18, 0.5],
      ] as const) {
        const puff = new THREE.Mesh(GEO.torso, ox === 0 && oy > 0 ? cloudCreamMat : cloudMat);
        puff.position.set(ox, oy, oz);
        puff.scale.setScalar(sc);
        puff.castShadow = true;
        comp.bodyGroup.add(puff);
      }

      // Floppy cloud ear tufts
      for (const k of [-1, 1] as const) {
        const earPivot = new THREE.Group();
        earPivot.position.set(k * 0.19, 0.22, 0.02);
        const ear = new THREE.Mesh(GEO.earCapsule, cloudCreamMat);
        ear.position.set(k * 0.04, -0.05, 0);
        ear.rotation.z = k * 0.45;
        ear.scale.set(0.78, 0.55, 0.72);
        earPivot.add(ear);
        comp.bodyGroup.add(earPivot);
        if (k < 0) comp.earL = earPivot;
        else comp.earR = earPivot;
      }

      // Cozy twilight neckerchief + trailing scarf ribbon
      const scarf = new THREE.Mesh(GEO.compNeckRing, scarfMat);
      scarf.position.set(0, -0.12, 0.01);
      scarf.rotation.x = Math.PI / 2;
      scarf.scale.set(1.06, 1.06, 0.85);
      comp.bodyGroup.add(scarf);

      const scarfTail = new THREE.Mesh(GEO.outfitStrap, scarfMat);
      scarfTail.position.set(0.11, -0.22, 0.21);
      scarfTail.rotation.set(-0.35, 0, 0.35);
      scarfTail.scale.set(0.9, 0.55, 0.75);
      comp.bodyGroup.add(scarfTail);

      // Heirloom 4-hole brass coat button charm
      const btn = new THREE.Mesh(GEO.compButtonDisc, buttonMat);
      btn.position.set(0, -0.11, 0.265);
      btn.scale.setScalar(0.95);
      comp.bodyGroup.add(btn);
      comp.glowPart = btn;

      // Stubby cloud paws
      for (const k of [-1, 1]) {
        const paw = new THREE.Mesh(GEO.foot, cloudCreamMat);
        paw.position.set(k * 0.13, -0.24, 0.08);
        paw.scale.set(0.78, 0.56, 0.9);
        comp.bodyGroup.add(paw);
      }

      addCompanionEyePair(comp, comp.bodyGroup, eyeMat, shineMat, blushMat, 0.095, 0.045, 0.245, 0.38, -0.05, 0.045);

      const mote = new THREE.Mesh(GEO.orb, moteMat);
      mote.scale.setScalar(0.42);
      comp.bodyGroup.add(mote);
      comp.orbitMote = mote;
    } else if (id === 'gloria') {
      // Singing River-Agate Stone: smooth layered discoid skipping stone, seafoam moss & shell clip, Echo rune, water-skipping ripple halo
      const agateMat = makeCompPhysMat(comp, {
        map: getCompanionTexture('gloria_agate'),
        roughness: 0.24,
        metalness: 0.06,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
      });
      const mossMat = makeCompPhysMat(comp, {
        color: 0x62cb82,
        roughness: 0.84,
        sheen: 0.55,
        sheenRoughness: 0.75,
        sheenColor: new THREE.Color(0x9ef0b2),
      });
      const shellMat = makeCompPhysMat(comp, {
        color: 0xffa6c4,
        roughness: 0.28,
        metalness: 0.08,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18,
      });
      const rippleMat = makeCompStdMat(comp, {
        color: 0x7de0ff,
        emissive: 0x52d1dc,
        emissiveIntensity: 0.55,
        roughness: 0.18,
        transparent: true,
        opacity: 0.72,
      });
      const echoMat = makeCompStdMat(comp, {
        color: 0xa6f4ff,
        emissive: 0x52d1dc,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      });

      const pebble = new THREE.Mesh(GEO.torso, agateMat);
      pebble.scale.set(0.94, 0.38, 0.82);
      pebble.castShadow = true;
      comp.bodyGroup.add(pebble);

      // Soft sea-moss crown cushion + shell hairpin
      for (const [mx, my, mz, sc] of [
        [-0.14, 0.13, 0.04, 0.58],
        [-0.06, 0.15, 0.07, 0.46],
        [-0.21, 0.11, -0.02, 0.44],
      ] as const) {
        const moss = new THREE.Mesh(GEO.orb, mossMat);
        moss.position.set(mx, my, mz);
        moss.scale.set(sc, sc * 0.65, sc);
        comp.bodyGroup.add(moss);
      }
      const shell = new THREE.Mesh(GEO.beakCone, shellMat);
      shell.position.set(-0.14, 0.18, 0.11);
      shell.rotation.set(0.7, 0, -0.5);
      shell.scale.setScalar(0.68);
      comp.bodyGroup.add(shell);

      addCompanionEyePair(comp, comp.bodyGroup, eyeMat, shineMat, blushMat, 0.088, 0.015, 0.275, 0.32, -0.036, 0.045);

      // Luminous Echo crest crystal
      const echoMote = new THREE.Mesh(GEO.beakCone, echoMat);
      echoMote.scale.set(0.45, 0.52, 0.45);
      comp.bodyGroup.add(echoMote);
      comp.orbitMote = echoMote;

      // Water-skipping ripple halo hovering right beneath Gloria
      const ripple = new THREE.Mesh(GEO.compRippleTorus, rippleMat);
      ripple.position.set(0, -0.17, 0);
      ripple.scale.setScalar(1.0);
      comp.bodyGroup.add(ripple);
      comp.rippleRing = ripple;
    } else if (id === 'gary') {
      // Aristocratic Desert Slate Pet Rock: chunky faceted dodecahedral granite crag, 3-leaf clover moss crown, coral bandana, googly storybook eyes, pebble feet
      const slateMat = makeCompStdMat(comp, {
        map: getCompanionTexture('gary_slate'),
        roughness: 0.9,
        metalness: 0.04,
      });
      const darkCragMat = makeCompStdMat(comp, { color: 0x67667a, roughness: 0.92 });
      const mossMat = makeCompStdMat(comp, { color: 0x5ec474, roughness: 0.66 });
      const bandanaMat = makeCompStdMat(comp, { color: 0xff6f61, roughness: 0.65 });
      const scleraMat = makeCompStdMat(comp, { color: 0xffffff, roughness: 0.2 });

      const crag = new THREE.Mesh(GEO.compRockFacet, slateMat);
      crag.scale.set(0.95, 0.88, 0.86);
      crag.castShadow = true;
      comp.bodyGroup.add(crag);

      // Shoulder chip crag for distinct asymmetric boulder profile
      const chip = new THREE.Mesh(GEO.compRockFacet, darkCragMat);
      chip.position.set(-0.18, -0.05, -0.04);
      chip.rotation.set(0.4, 0.7, 0.2);
      chip.scale.setScalar(0.5);
      comp.bodyGroup.add(chip);

      // Moss pad + sprouting 3-leaf clover crest
      const mossPad = new THREE.Mesh(GEO.earDisc, mossMat);
      mossPad.position.set(0.03, 0.22, 0.0);
      mossPad.scale.set(0.95, 0.34, 0.85);
      comp.bodyGroup.add(mossPad);

      const sprout = new THREE.Group();
      sprout.position.set(0.03, 0.25, 0.01);
      const stem = new THREE.Mesh(GEO.antlerTine, mossMat);
      stem.position.y = 0.07;
      stem.scale.set(0.7, 0.85, 0.7);
      sprout.add(stem);
      for (const [lx, lz, rot] of [
        [-0.055, 0.02, 0.45],
        [0.055, 0.02, -0.45],
        [0.0, -0.055, 0],
      ] as const) {
        const leaf = new THREE.Mesh(GEO.earDisc, mossMat);
        leaf.position.set(lx, 0.145, lz);
        leaf.rotation.set(0.25, rot, rot);
        leaf.scale.set(0.42, 0.12, 0.34);
        sprout.add(leaf);
      }
      comp.bodyGroup.add(sprout);
      comp.glowPart = sprout;

      // Dapper coral neckerchief & front bandana knot
      const collar = new THREE.Mesh(GEO.compNeckRing, bandanaMat);
      collar.position.set(0, -0.14, 0);
      collar.rotation.x = Math.PI / 2;
      collar.scale.set(1.06, 1.06, 0.72);
      comp.bodyGroup.add(collar);

      const knot = new THREE.Mesh(GEO.beakCone, bandanaMat);
      knot.position.set(0, -0.19, 0.24);
      knot.rotation.x = Math.PI * 0.88;
      knot.scale.set(1.15, 0.75, 0.6);
      comp.bodyGroup.add(knot);

      // Expressive mismatched googly storybook eyes
      for (const [k, pupOffX, pupOffY] of [
        [-1, 0.008, 0.006],
        [1, -0.006, -0.005],
      ] as const) {
        const sclera = new THREE.Mesh(GEO.orb, scleraMat);
        sclera.position.set(k * 0.095, 0.065, 0.22);
        sclera.scale.set(0.56, 0.62, 0.28);
        comp.bodyGroup.add(sclera);
        const pupil = new THREE.Mesh(GEO.orb, eyeMat);
        pupil.position.set(k * 0.095 + pupOffX, 0.065 + pupOffY, 0.242);
        pupil.scale.set(0.26, 0.3, 0.2);
        comp.bodyGroup.add(pupil);
      }

      // Tiny resting pebble slippers
      for (const k of [-1, 1]) {
        const shoe = new THREE.Mesh(GEO.foot, darkCragMat);
        shoe.position.set(k * 0.12, -0.23, 0.1);
        shoe.scale.set(0.68, 0.45, 0.86);
        comp.bodyGroup.add(shoe);
      }
    } else if (id === 'moth') {
      // Bioluminescent Luna Silk-Moth: cream-velvet thorax & ringed lantern abdomen, plumose gold antennae, 4 crescent-moon scalloped wings
      const velvetMat = makeCompPhysMat(comp, {
        color: 0xfff8e2,
        roughness: 0.78,
        sheen: 0.72,
        sheenRoughness: 0.68,
        sheenColor: new THREE.Color(0xfffef2),
      });
      const abdMat = makeCompStdMat(comp, {
        color: 0xffe084,
        emissive: 0xffbe3b,
        emissiveIntensity: 0.42,
        roughness: 0.45,
      });
      const antMat = makeCompStdMat(comp, {
        color: 0xffd23f,
        emissive: 0xffb703,
        emissiveIntensity: 0.25,
        roughness: 0.38,
      });
      const wingMat = makeCompPhysMat(comp, {
        map: getCompanionTexture('moth_wing'),
        transparent: true,
        alphaTest: 0.14,
        side: THREE.DoubleSide,
        emissive: 0xffe49c,
        emissiveIntensity: 0.26,
        roughness: 0.34,
        sheen: 0.65,
        sheenRoughness: 0.48,
        sheenColor: new THREE.Color(0xfff5cc),
      });
      const moteMat = makeCompStdMat(comp, {
        color: 0xfff5a8,
        emissive: 0xffd23f,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });

      const head = new THREE.Mesh(GEO.torso, velvetMat);
      head.position.set(0, 0.05, 0.14);
      head.scale.set(0.48, 0.44, 0.46);
      head.castShadow = true;
      comp.bodyGroup.add(head);

      const ruff = new THREE.Mesh(GEO.compNeckRing, velvetMat);
      ruff.position.set(0, 0.02, 0.06);
      ruff.rotation.x = Math.PI * 0.36;
      ruff.scale.set(0.74, 0.74, 0.95);
      comp.bodyGroup.add(ruff);

      const abdomen = new THREE.Mesh(GEO.tailCurve, abdMat);
      abdomen.position.set(0, -0.04, -0.1);
      abdomen.rotation.x = Math.PI * 0.44;
      abdomen.scale.set(2.0, 1.0, 1.9);
      abdomen.castShadow = true;
      comp.bodyGroup.add(abdomen);
      comp.glowPart = abdomen;

      // Ringed moth abdomen stripes
      const stripeMat = makeCompStdMat(comp, { color: 0x9b74c7, roughness: 0.5 });
      for (const sz of [-0.08, -0.17]) {
        const ring = new THREE.Mesh(GEO.hatTorus, stripeMat);
        ring.position.set(0, -0.04, sz);
        ring.scale.set(0.46, 0.46, 0.5);
        comp.bodyGroup.add(ring);
      }

      // Feathered plumose antennae
      for (const k of [-1, 1] as const) {
        const antPivot = new THREE.Group();
        antPivot.position.set(k * 0.06, 0.18, 0.18);
        const plume = new THREE.Mesh(GEO.featherBlade, antMat);
        plume.position.set(k * 0.06, 0.09, 0.04);
        plume.rotation.set(0.32, 0, -k * 0.48);
        plume.scale.set(0.58, 0.56, 0.24);
        antPivot.add(plume);
        comp.bodyGroup.add(antPivot);
        if (k < 0) comp.earL = antPivot;
        else comp.earR = antPivot;
      }

      addCompanionEyePair(comp, comp.bodyGroup, eyeMat, shineMat, blushMat, 0.072, 0.065, 0.275, 0.34, -0.04, 0.036);

      // 4 Pivoted Scalloped Wings (forewings + swallowtail hindwings)
      for (const k of [-1, 1] as const) {
        const fwPivot = new THREE.Group();
        fwPivot.position.set(k * 0.08, 0.07, 0.02);
        const fw = new THREE.Mesh(GEO.compWingPlane, wingMat);
        fw.position.set(k * 0.23, 0.02, 0);
        fw.rotation.x = -Math.PI / 2 + 0.14;
        fw.scale.set(k * 1.12, 1.05, 1);
        fwPivot.add(fw);
        comp.bodyGroup.add(fwPivot);
        if (k < 0) comp.wingL = fwPivot;
        else comp.wingR = fwPivot;

        const hwPivot = new THREE.Group();
        hwPivot.position.set(k * 0.07, 0.02, -0.09);
        const hw = new THREE.Mesh(GEO.compWingPlane, wingMat);
        hw.position.set(k * 0.17, -0.01, -0.06);
        hw.rotation.set(-Math.PI / 2 - 0.08, 0, -k * 0.34);
        hw.scale.set(k * 0.82, 0.78, 1);
        hwPivot.add(hw);
        comp.bodyGroup.add(hwPivot);
        if (k < 0) comp.hindWingL = hwPivot;
        else comp.hindWingR = hwPivot;
      }

      const pollen = new THREE.Mesh(GEO.orb, moteMat);
      pollen.scale.setScalar(0.36);
      comp.bodyGroup.add(pollen);
      comp.orbitMote = pollen;
    } else if (id === 'bee') {
      // Meadow-Nectar Fuzzy Bumblebee: plump striped body, cream neck ruff, curved antennae, pollen saddlebags, 4 veined gossamer wings
      const honeyMat = makeCompPhysMat(comp, {
        color: 0xffd23f,
        roughness: 0.62,
        sheen: 0.52,
        sheenRoughness: 0.68,
        sheenColor: new THREE.Color(0xfff099),
      });
      const stripeMat = makeCompStdMat(comp, { color: 0x3b2a45, roughness: 0.56 });
      const ruffMat = makeCompPhysMat(comp, {
        color: 0xfff5d6,
        roughness: 0.78,
        sheen: 0.7,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xffffff),
      });
      const pollenMat = makeCompStdMat(comp, { color: 0xff9f1c, roughness: 0.58 });
      const wingMat = makeCompPhysMat(comp, {
        map: getCompanionTexture('bee_wing'),
        transparent: true,
        alphaTest: 0.12,
        side: THREE.DoubleSide,
        roughness: 0.14,
        metalness: 0.08,
        clearcoat: 0.88,
        clearcoatRoughness: 0.08,
      });

      const body = new THREE.Mesh(GEO.torso, honeyMat);
      body.scale.set(0.64, 0.58, 0.84);
      body.castShadow = true;
      comp.bodyGroup.add(body);

      const ruff = new THREE.Mesh(GEO.compNeckRing, ruffMat);
      ruff.position.set(0, 0.01, 0.12);
      ruff.scale.set(0.84, 0.76, 1.0);
      comp.bodyGroup.add(ruff);

      // Espresso bee stripes around abdomen
      for (const [sz, sc] of [
        [-0.01, 0.92],
        [-0.14, 0.82],
      ] as const) {
        const stripe = new THREE.Mesh(GEO.hatTorus, stripeMat);
        stripe.position.set(0, 0, sz);
        stripe.scale.set(sc, sc * 0.9, 0.92);
        comp.bodyGroup.add(stripe);
      }

      // Cute tiny stinger tip
      const stinger = new THREE.Mesh(GEO.beakCone, stripeMat);
      stinger.position.set(0, -0.02, -0.32);
      stinger.rotation.x = -Math.PI / 2;
      stinger.scale.set(0.55, 0.65, 0.55);
      comp.bodyGroup.add(stinger);

      // Bulging marigold pollen saddlebags on hind sides
      for (const k of [-1, 1]) {
        const bag = new THREE.Mesh(GEO.orb, pollenMat);
        bag.position.set(k * 0.19, -0.11, -0.08);
        bag.scale.set(0.72, 0.86, 0.76);
        comp.bodyGroup.add(bag);
      }

      // Curved knobbed antennae
      for (const k of [-1, 1] as const) {
        const antPivot = new THREE.Group();
        antPivot.position.set(k * 0.06, 0.16, 0.22);
        const stalk = new THREE.Mesh(GEO.whisker, stripeMat);
        stalk.position.set(k * 0.025, 0.06, 0.02);
        stalk.rotation.set(0.35, 0, -k * 0.3);
        stalk.scale.set(1.2, 0.55, 1.2);
        const knob = new THREE.Mesh(GEO.orb, honeyMat);
        knob.position.set(k * 0.045, 0.12, 0.05);
        knob.scale.setScalar(0.28);
        antPivot.add(stalk, knob);
        comp.bodyGroup.add(antPivot);
        if (k < 0) comp.earL = antPivot;
        else comp.earR = antPivot;
      }

      addCompanionEyePair(comp, comp.bodyGroup, eyeMat, shineMat, blushMat, 0.086, 0.045, 0.265, 0.34, -0.042, 0.042);

      // 4 Pivoted Veined Gossamer Wings
      for (const k of [-1, 1] as const) {
        const fwPivot = new THREE.Group();
        fwPivot.position.set(k * 0.08, 0.16, 0.04);
        const fw = new THREE.Mesh(GEO.compWingPlane, wingMat);
        fw.position.set(k * 0.19, 0.02, -0.02);
        fw.rotation.x = -Math.PI / 2 + 0.18;
        fw.scale.set(k * 0.92, 0.76, 1);
        fwPivot.add(fw);
        comp.bodyGroup.add(fwPivot);
        if (k < 0) comp.wingL = fwPivot;
        else comp.wingR = fwPivot;

        const hwPivot = new THREE.Group();
        hwPivot.position.set(k * 0.07, 0.14, -0.08);
        const hw = new THREE.Mesh(GEO.compWingPlane, wingMat);
        hw.position.set(k * 0.14, 0.0, -0.04);
        hw.rotation.set(-Math.PI / 2, 0, -k * 0.25);
        hw.scale.set(k * 0.68, 0.58, 1);
        hwPivot.add(hw);
        comp.bodyGroup.add(hwPivot);
        if (k < 0) comp.hindWingL = hwPivot;
        else comp.hindWingR = hwPivot;
      }
    } else if (id === 'whale') {
      // Skyborne Cumulus Baleen Whale-Calf: sculpted sky-blue body, pleated ivory belly, pectoral flippers, cleft tail fluke, pastel rainbow mist spout
      const skyMat = makeCompPhysMat(comp, {
        color: 0x8ad6ff,
        roughness: 0.28,
        clearcoat: 0.78,
        clearcoatRoughness: 0.12,
      });
      const bellyMat = makeCompPhysMat(comp, {
        map: getCompanionTexture('whale_belly'),
        roughness: 0.38,
        clearcoat: 0.45,
        clearcoatRoughness: 0.22,
      });
      const mistWhite = makeCompStdMat(comp, { color: 0xffffff, roughness: 0.45 });
      const dropPink = makeCompStdMat(comp, {
        color: 0xff9ebb,
        emissive: 0xff7aa8,
        emissiveIntensity: 0.25,
        roughness: 0.25,
      });
      const dropGold = makeCompStdMat(comp, {
        color: 0xffdf7a,
        emissive: 0xffd23f,
        emissiveIntensity: 0.25,
        roughness: 0.25,
      });
      const dropAqua = makeCompStdMat(comp, {
        color: 0x9ef4ff,
        emissive: 0x52d1dc,
        emissiveIntensity: 0.25,
        roughness: 0.25,
      });

      const body = new THREE.Mesh(GEO.torso, skyMat);
      body.scale.set(0.76, 0.62, 0.96);
      body.castShadow = true;
      comp.bodyGroup.add(body);

      // Ivory pleated baleen throat & underside
      const belly = new THREE.Mesh(GEO.torso, bellyMat);
      belly.position.set(0, -0.075, 0.04);
      belly.scale.set(0.68, 0.48, 0.86);
      comp.bodyGroup.add(belly);

      // Swept pectoral flippers
      for (const k of [-1, 1] as const) {
        const finPivot = new THREE.Group();
        finPivot.position.set(k * 0.23, -0.07, 0.05);
        const fin = new THREE.Mesh(GEO.compFinBlade, skyMat);
        fin.position.set(k * 0.09, -0.02, -0.03);
        fin.rotation.set(0.25, 0, -k * 1.28);
        fin.scale.set(0.9, 0.85, 0.42);
        finPivot.add(fin);
        comp.bodyGroup.add(finPivot);
        if (k < 0) comp.finL = finPivot;
        else comp.finR = finPivot;
      }

      // Articulated tail stock + cleft horizontal tail fluke
      const tailGroup = new THREE.Group();
      tailGroup.position.set(0, -0.01, -0.28);
      const stock = new THREE.Mesh(GEO.snoutCone, skyMat);
      stock.position.set(0, 0, -0.07);
      stock.rotation.x = -Math.PI / 2;
      stock.scale.set(0.85, 0.9, 0.72);
      tailGroup.add(stock);
      for (const k of [-1, 1] as const) {
        const fluke = new THREE.Mesh(GEO.compFinBlade, skyMat);
        fluke.position.set(k * 0.09, 0.01, -0.17);
        fluke.rotation.set(0.15, k * 0.45, -k * 1.48);
        fluke.scale.set(0.82, 0.88, 0.34);
        tailGroup.add(fluke);
      }
      comp.bodyGroup.add(tailGroup);
      comp.tailGroup = tailGroup;

      // Side-set kind whale eyes & rosy cheeks
      for (const k of [-1, 1]) {
        const eye = new THREE.Mesh(GEO.orb, eyeMat);
        eye.position.set(k * 0.215, 0.025, 0.16);
        eye.scale.set(0.24, 0.32, 0.32);
        comp.bodyGroup.add(eye);
        const shine = new THREE.Mesh(GEO.orb, shineMat);
        shine.position.set(k * 0.235, 0.042, 0.178);
        shine.scale.setScalar(0.11);
        comp.bodyGroup.add(shine);
        const cheek = new THREE.Mesh(GEO.orb, blushMat);
        cheek.position.set(k * 0.22, -0.025, 0.11);
        cheek.scale.set(0.22, 0.22, 0.36);
        comp.bodyGroup.add(cheek);
      }

      // Blowhole cumulus puff + pastel rainbow droplets
      const spoutGroup = new THREE.Group();
      spoutGroup.position.set(0, 0.22, 0.08);
      const puff = new THREE.Mesh(GEO.orb, mistWhite);
      puff.scale.set(0.65, 0.42, 0.65);
      spoutGroup.add(puff);
      const drops: [number, number, number, THREE.Material][] = [
        [-0.07, 0.11, 0.01, dropPink],
        [0.0, 0.16, 0.02, dropGold],
        [0.07, 0.11, -0.01, dropAqua],
      ];
      for (const [dx, dy, dz, dMat] of drops) {
        const d = new THREE.Mesh(GEO.orb, dMat);
        d.position.set(dx, dy, dz);
        d.scale.setScalar(0.38);
        spoutGroup.add(d);
      }
      comp.bodyGroup.add(spoutGroup);
      comp.spoutGroup = spoutGroup;
    } else if (id === 'frog') {
      // Amber-Throat Lantern Frog: dappled emerald frog body, domed golden-iris eyes, pulsing amber lantern throat sac, webbed feet, dewdrop lily-pad beret
      const skinMat = makeCompPhysMat(comp, {
        map: getCompanionTexture('frog_skin'),
        roughness: 0.24,
        clearcoat: 0.88,
        clearcoatRoughness: 0.1,
      });
      const greenMat = makeCompPhysMat(comp, {
        color: 0x5cc976,
        roughness: 0.26,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      });
      const goldIrisMat = makeCompPhysMat(comp, {
        color: 0xffd23f,
        roughness: 0.14,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      });
      const lanternSacMat = makeCompStdMat(comp, {
        color: 0xffe68c,
        emissive: 0xffa81c,
        emissiveIntensity: 0.85,
        roughness: 0.28,
      });
      const lilyMat = makeCompStdMat(comp, { color: 0x4fb36b, roughness: 0.56 });
      const dewMat = makeCompPhysMat(comp, {
        color: 0xaef4ff,
        roughness: 0.08,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });

      const body = new THREE.Mesh(GEO.torso, skinMat);
      body.scale.set(0.76, 0.54, 0.76);
      body.castShadow = true;
      comp.bodyGroup.add(body);

      // Glowing inflatable amber lantern throat sac
      const sac = new THREE.Mesh(GEO.belly, lanternSacMat);
      sac.position.set(0, -0.065, 0.165);
      sac.scale.set(0.74, 0.64, 0.58);
      comp.bodyGroup.add(sac);
      comp.glowPart = sac;

      // Iconic tall domed frog eyes with golden iris + pupil + catchlight
      for (const k of [-1, 1]) {
        const dome = new THREE.Mesh(GEO.frogEyeDome, greenMat);
        dome.position.set(k * 0.125, 0.175, 0.1);
        dome.scale.setScalar(0.56);
        comp.bodyGroup.add(dome);
        const iris = new THREE.Mesh(GEO.orb, goldIrisMat);
        iris.position.set(k * 0.125, 0.18, 0.16);
        iris.scale.set(0.48, 0.48, 0.34);
        comp.bodyGroup.add(iris);
        const pupil = new THREE.Mesh(GEO.orb, eyeMat);
        pupil.position.set(k * 0.125, 0.18, 0.18);
        pupil.scale.set(0.3, 0.32, 0.25);
        comp.bodyGroup.add(pupil);
        const shine = new THREE.Mesh(GEO.orb, shineMat);
        shine.position.set(k * 0.125 + 0.016, 0.195, 0.196);
        shine.scale.setScalar(0.14);
        comp.bodyGroup.add(shine);

        const cheek = new THREE.Mesh(GEO.orb, blushMat);
        cheek.position.set(k * 0.165, 0.035, 0.19);
        cheek.scale.set(0.45, 0.25, 0.22);
        comp.bodyGroup.add(cheek);

        // Bent hind frog thigh & webbed foot
        const thigh = new THREE.Mesh(GEO.earDisc, greenMat);
        thigh.position.set(k * 0.21, -0.1, -0.05);
        thigh.scale.set(0.62, 0.62, 0.85);
        comp.bodyGroup.add(thigh);
        const foot = new THREE.Mesh(GEO.foot, greenMat);
        foot.position.set(k * 0.21, -0.18, 0.06);
        foot.scale.set(0.85, 0.36, 1.05);
        comp.bodyGroup.add(foot);
      }

      // Mini lily-pad beret + glistening dewdrop
      const lilyCap = new THREE.Mesh(GEO.compButtonDisc, lilyMat);
      lilyCap.position.set(-0.04, 0.205, -0.02);
      lilyCap.rotation.set(Math.PI / 2 - 0.18, 0, 0.22);
      lilyCap.scale.set(1.25, 1.15, 0.5);
      comp.bodyGroup.add(lilyCap);

      const dew = new THREE.Mesh(GEO.orb, dewMat);
      dew.position.set(-0.08, 0.235, 0.01);
      dew.scale.setScalar(0.32);
      comp.bodyGroup.add(dew);
    }
  }

  // Species-specific motion choreography & shadow grounding
  let baseY = 0.38;
  let bobAmp = isFollowing ? 0.11 : 0.085;
  let hoverFreq = isFollowing ? 6.4 : 3.4;
  let hoverOffset = Math.sin(time * hoverFreq) * bobAmp;
  let swayX = Math.sin(time * 2.1) * (isFollowing ? 0.06 : 0.13);
  let swayZ = Math.cos(time * 1.5) * (isFollowing ? 0.04 : 0.09);
  let bankRoll = Math.sin(time * 3.1) * (isFollowing ? 0.11 : 0.06);
  let bankPitch = isFollowing ? 0.16 : Math.sin(time * 2.4) * 0.06;

  if (id === 'gary') {
    baseY = 0.24;
    swayX = 0;
    swayZ = 0;
    hoverOffset = isFollowing ? Math.abs(Math.sin(time * 7.2)) * 0.11 : Math.abs(Math.sin(time * 1.4)) * 0.02;
    bankRoll = isFollowing ? Math.sin(time * 7.2) * 0.09 : 0;
    bankPitch = isFollowing ? 0.08 : 0;
    if (comp.glowPart) {
      comp.glowPart.rotation.z = Math.sin(time * 3.5) * 0.12;
    }
  } else if (id === 'gloria') {
    baseY = 0.26;
    hoverOffset = isFollowing
      ? Math.abs(Math.sin(time * 8.0)) * 0.13
      : Math.sin(time * 3.2) * 0.045;
    bankPitch = isFollowing ? 0.1 : Math.sin(time * 2.2) * 0.04;
    if (comp.rippleRing) {
      const rp = (time * 1.6) % 1;
      comp.rippleRing.scale.setScalar(0.85 + rp * 0.45);
      comp.rippleRing.position.y = -0.17 - hoverOffset * 0.65;
    }
  } else if (id === 'frog') {
    baseY = 0.25;
    const hopWave = Math.abs(Math.sin(time * (isFollowing ? 7.6 : 2.8)));
    hoverOffset = hopWave * (isFollowing ? 0.22 : 0.075);
    bankPitch = isFollowing ? (hopWave - 0.5) * 0.35 : Math.sin(time * 2.8) * 0.06;
    if (comp.glowPart) {
      const pulse = 1 + Math.sin(time * 3.8) * 0.14;
      comp.glowPart.scale.set(0.74 * pulse, 0.64 * pulse, 0.58 * pulse);
    }
  } else if (id === 'whale') {
    baseY = 0.54;
    hoverOffset = Math.sin(time * (isFollowing ? 4.4 : 2.4)) * 0.1;
    bankPitch = Math.sin(time * 2.4) * 0.1 + (isFollowing ? 0.12 : 0);
    if (comp.tailGroup) {
      comp.tailGroup.rotation.x = Math.sin(time * (isFollowing ? 8.5 : 4.5)) * 0.36;
    }
    if (comp.finL && comp.finR) {
      const row = Math.sin(time * (isFollowing ? 6.5 : 3.2)) * 0.28;
      comp.finL.rotation.z = row;
      comp.finR.rotation.z = -row;
    }
    if (comp.spoutGroup) {
      comp.spoutGroup.position.y = 0.22 + Math.abs(Math.sin(time * 3.8)) * 0.05;
      const sc = 0.9 + Math.sin(time * 3.8) * 0.16;
      comp.spoutGroup.scale.setScalar(sc);
    }
  } else if (id === 'moth' || id === 'bee') {
    baseY = 0.48;
    const flapFreq = id === 'bee' ? (isFollowing ? 28 : 22) : isFollowing ? 16 : 11;
    const flapAmp = id === 'bee' ? 0.52 : 0.58;
    const fl = Math.sin(time * flapFreq) * flapAmp;
    if (comp.wingL && comp.wingR) {
      comp.wingL.rotation.z = fl;
      comp.wingR.rotation.z = -fl;
    }
    if (comp.hindWingL && comp.hindWingR) {
      const hfl = Math.sin(time * flapFreq - 0.45) * (flapAmp * 0.85);
      comp.hindWingL.rotation.z = hfl;
      comp.hindWingR.rotation.z = -hfl;
    }
    if (comp.earL && comp.earR) {
      comp.earL.rotation.x = Math.sin(time * 4.2) * 0.12;
      comp.earR.rotation.x = -Math.sin(time * 4.2) * 0.12;
    }
  } else if (id === 'gloom') {
    baseY = 0.4;
    if (comp.earL && comp.earR) {
      const earBob = Math.sin(time * (isFollowing ? 8.2 : 3.8)) * 0.18;
      comp.earL.rotation.z = earBob;
      comp.earR.rotation.z = -earBob;
    }
    if (comp.glowPart) {
      const gScale = 0.95 + Math.sin(time * 3.4) * 0.06;
      comp.glowPart.scale.setScalar(gScale);
    }
  }

  if (comp.orbitMote) {
    const ma = time * 2.2;
    comp.orbitMote.position.set(
      Math.cos(ma) * 0.34,
      0.24 + Math.sin(ma * 1.7) * 0.08,
      Math.sin(ma) * 0.34
    );
  }

  const finalY = baseY + hoverOffset;
  comp.bodyGroup.position.set(swayX, finalY, swayZ);
  comp.bodyGroup.rotation.y = headingYaw + Math.sin(time * 1.8) * (isFollowing ? 0.08 : 0.24);
  comp.bodyGroup.rotation.x = bankPitch;
  comp.bodyGroup.rotation.z = bankRoll;

  const shScale = THREE.MathUtils.clamp(0.76 - finalY * 0.34, 0.42, 0.74);
  comp.shadowMesh.scale.setScalar(shScale);
}

