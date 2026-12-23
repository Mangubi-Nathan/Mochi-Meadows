/**
 * Mochi Meadows 2 — Procedural 3D Chibi Character & Companion Rig
 * Builds expressive multi-part 3D models for all 12 playable animal species
 * (Cat, Bunny, Bear, Fox, Dragon, Slime, Owl, Frog, Axolotl, Otter, Penguin, Deer),
 * 22 hats, 10 outfits, 8 eye styles, 6 mouth styles, 10 patterns, 5 face gear items,
 * 3D beaks/muzzles/frog-eyes/gills/wings/tails, Hollow states, and 7 detailed 3D companions.
 */

import * as THREE from 'three';
import { BodyTypeId, HousePoseMode, PlayerLook } from './engine';
import {
  resolveOutfitParts,
  resolveHairColor,
  resolveHairStyleId,
  resolveEyewearId,
  isHumanSpecies,
  isMaleHumanSpecies,
  isFemaleHumanSpecies,
  getWingStyleDef,
  getMerfolkTailStyleDef,
  resolveWingForm,
  resolveMerfolkForm,
} from './constants';
import {
  TransformHairDescriptor,
  buildTransformationHair,
} from './transformationHair3D';
import {
  MerfolkPreviewPose,
  MerfolkRigParts,
  createMerfolkRigParts,
  disposeMerfolkRigParts,
  updateMerfolkRigParts,
} from './merfolkModel3D';
import {
  WingRegaliaParts,
  createWingRegaliaParts,
  disposeWingRegaliaParts,
  updateWingRegaliaParts,
} from './wingRegalia3D';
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
import {
  MOCHI_GEO as GEO,
  sampleHumanHeadSurfaceX,
  sampleHumanHeadSurfaceZ,
} from './mochiGeometries3D';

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
  spellCastAge?: number; // seconds since last spell cast for wand/arm sweep
  comboAura?: number; // harmonic spell combo streak level
  isFlying?: boolean; // explicit sky/wing flight state
  forceShowWings?: boolean; // force wing visibility (e.g. Wardrobe Wings tab / transform)
  wingRevealScale?: number; // 0..1.25 scale override during wing transformation reveal
  wingPartReveals?: {
    boots: number;
    legs: number;
    torso: number;
    arms: number;
    head: number;
    wings?: number;
  };
  forceShowMerfolk?: boolean; // force merfolk tail/outfit preview (Wardrobe / Creator)
  merfolkUnlocked?: boolean; // true once Chapter 6 unlocks merfolk form & underwater breathing
  merfolkRevealScale?: number; // 0..1.25 scale override during dive transformation
  merfolkPartReveals?: {
    tail: number;
    outfit: number;
    bracers: number;
  };
  transformGlowBoost?: number; // 0..2 extra emissive glow surge while transforming
  merfolkStudioPreview?: boolean; // graceful upright S-curve resting above studio plinth
  merfolkPose?: MerfolkPreviewPose; // pose selection for underwater preview toolbar
  wingPose?: 'auto' | 'hover' | 'fly' | 'glide' | 'twirl' | 'wave'; // pose selection for flight/wings preview toolbar
  lowDetail?: boolean; // light CPU mode for distant/ghost actors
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
  flyBlend: number;
  moveBlend: number;
  turnBank: number;
  landSquash: number;
  landVel: number;
  earBounce: number;
  earBounceVel: number;
  stridePhase: number;
  swimPhase: number;
  flyPhase: number;
  bodyPitch: number;
  bodyRoll: number;
  hipLiftY: number;
  spinePitch: number;
  spineYaw: number;
  headPitch: number;
  headRoll: number;
  headYawPose: number;
  legLX: number;
  legLZ: number;
  legRX: number;
  legRZ: number;
  kneeL: number;
  kneeR: number;
  footL: number;
  footR: number;
  armLX: number;
  armLY: number;
  armLZ: number;
  armRX: number;
  armRY: number;
  armRZ: number;
  elbowL: number;
  elbowR: number;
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
 * UE5-Style Pre-Integrated Subsurface Scattering Skin & Plush Shader:
 * Smooth wrap diffuse, warm hemoglobin/peach scatter across the light terminator,
 * delicate grazing velvet sheen, hemisphere sky/ground bounce & translucent rim glow.
 */
function applyPlushSSSShader(mat: THREE.Material, scatterStrength = 0.25): void {
  const tag = `mochi_ue5_sss_v1_${scatterStrength.toFixed(2)}`;
  mat.customProgramCacheKey = () => tag;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMochiLocalPos;\nvarying vec3 vMochiWorldN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMochiLocalPos = transformed;\nvMochiWorldN = normalize( mat3( modelMatrix ) * objectNormal );'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMochiLocalPos;\nvarying vec3 vMochiWorldN;')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 sN = normalize( geometryNormal );
          vec3 sV = normalize( geometryViewDir );
          vec3 sWN = normalize( vMochiWorldN );
          float mochiNoV = saturate( dot( sN, sV ) );
          float directLum = dot( reflectedLight.directDiffuse, vec3( 0.299, 0.587, 0.114 ) );
          float upGrad = clamp( sWN.y * 0.5 + 0.5, 0.0, 1.0 );
          float heightGrad = smoothstep( -0.38, 0.42, vMochiLocalPos.y );
          float wrapLit = smoothstep( 0.0, 0.48, directLum );
          // Soft ruby/peach subsurface terminator scatter adapting naturally across all skin tones
          float terminatorZone = smoothstep( 0.02, 0.22, directLum ) * ( 1.0 - smoothstep( 0.24, 0.56, directLum ) );
          vec3 sssTint = mix( diffuseColor.rgb * vec3( 1.24, 0.62, 0.54 ), vec3( 0.96, 0.44, 0.36 ), 0.32 );
          // Subtle cool sky / warm bounce hemisphere fill + soft cavity AO
          float cavityAO = mix( 0.78, 1.04, clamp( heightGrad * 0.5 + upGrad * 0.5, 0.0, 1.0 ) );
          vec3 warmBounce = mix( diffuseColor.rgb, vec3( 1.0, 0.78, 0.68 ), 0.35 ) * ( 1.0 - upGrad ) * 0.09;
          vec3 coolFill = mix( diffuseColor.rgb, vec3( 0.66, 0.76, 0.96 ), 0.28 ) * ( 1.0 - wrapLit ) * upGrad * 0.14;
          // Delicate grazing micro-velvet Fresnel & backlit ear/contour translucency
          float fresnel = pow( saturate( 1.0 - mochiNoV ), 3.2 );
          float backTrans = pow( saturate( 1.0 - mochiNoV ), 2.0 ) * ( 0.35 + 0.65 * wrapLit );
          reflectedLight.directDiffuse *= mix( 0.92, 1.08, wrapLit );
          reflectedLight.directDiffuse += sssTint * terminatorZone * ${(scatterStrength * 0.56).toFixed(3)};
          reflectedLight.indirectDiffuse *= cavityAO;
          reflectedLight.indirectDiffuse += warmBounce + coolFill;
          reflectedLight.indirectDiffuse += mix( diffuseColor.rgb, vec3( 1.0, 0.94, 0.92 ), 0.45 ) * fresnel * ${(scatterStrength * 0.68).toFixed(3)};
          reflectedLight.indirectDiffuse += sssTint * backTrans * ${(scatterStrength * 0.22).toFixed(3)};
        }`
      );
  };
}

/**
 * UE5-Style Physically Based Fabric, Leather & Trim Shader:
 * Continuous soft wrap lighting, grazing velvet/microfiber sheen, vertical contact AO,
 * and refined rim light without cartoon banding.
 */
function applyOutfitToonPBRShader(mat: THREE.Material, rimStrength = 0.24): void {
  const tag = `mochi_ue5_outfit_v1_${rimStrength.toFixed(2)}`;
  mat.customProgramCacheKey = () => tag;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMochiLocalPos;\nvarying vec3 vMochiWorldN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMochiLocalPos = transformed;\nvMochiWorldN = normalize( mat3( modelMatrix ) * objectNormal );'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMochiLocalPos;\nvarying vec3 vMochiWorldN;')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 oN = normalize( geometryNormal );
          vec3 oV = normalize( geometryViewDir );
          vec3 oWN = normalize( vMochiWorldN );
          float oNoV = saturate( dot( oN, oV ) );
          float oDirectLum = dot( reflectedLight.directDiffuse, vec3( 0.299, 0.587, 0.114 ) );
          float oLit = smoothstep( 0.0, 0.45, oDirectLum );
          float oUp = clamp( oWN.y * 0.5 + 0.5, 0.0, 1.0 );
          float oVertAO = mix( 0.72, 1.06, smoothstep( -0.36, 0.44, vMochiLocalPos.y ) );
          // Grazing Charlie/velvet cloth sheen + crisp subtle rim lift
          float oSheen = pow( saturate( 1.0 - oNoV ), 2.6 ) * ( 0.30 + 0.70 * oLit );
          float oRim = pow( saturate( 1.0 - oNoV ), 3.8 ) * ( 0.25 + 0.75 * oUp );
          vec3 oSheenTint = mix( diffuseColor.rgb * 1.18 + vec3( 0.08 ), vec3( 0.98, 0.96, 1.0 ), 0.42 );
          vec3 oBounce = mix( diffuseColor.rgb, vec3( 0.68, 0.78, 0.98 ), 0.22 ) * ( 1.0 - oLit ) * oUp * 0.12;
          reflectedLight.directDiffuse *= mix( 0.90, 1.10, oLit );
          reflectedLight.indirectDiffuse *= oVertAO;
          reflectedLight.indirectDiffuse += oBounce + oSheenTint * oSheen * ${(rimStrength * 0.62).toFixed(3)};
          reflectedLight.indirectSpecular += vec3( 0.94, 0.96, 1.0 ) * oRim * ${(rimStrength * 0.32).toFixed(3)};
        }`
      );
  };
}

/**
 * UE5-Style Dual-Lobe Anisotropic Kajiya-Kay / Marschner Hair Shader:
 * Real view-space strand-tangent highlights gliding dynamically across sculpted lock curvature,
 * shifted primary dielectric sheen + secondary hair-tinted warm bounce lobe,
 * deep root-to-tip ambient occlusion & sunlit translucent rim scatter.
 */
function applyHairStrandShader(mat: THREE.Material): void {
  mat.customProgramCacheKey = () => 'mochi_ue5_hair_kk_v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vMochiHairLocal;\nvarying vec3 vMochiHairTanV;\nvarying vec3 vMochiHairWorldN;\nvarying vec3 vMochiHairKeyDirV;\nvarying vec3 vMochiHairRimDirV;\nvarying vec2 vMochiHairUv;'
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vMochiHairLocal = transformed;
        vMochiHairUv = uv;
        vMochiHairWorldN = normalize( mat3( modelMatrix ) * objectNormal );
        vMochiHairKeyDirV = normalize( ( viewMatrix * vec4( 0.44, 0.76, 0.48, 0.0 ) ).xyz );
        vMochiHairRimDirV = normalize( ( viewMatrix * vec4( -0.38, 0.55, -0.74, 0.0 ) ).xyz );
        vec3 _hairFlowObj = vec3( 0.0, -1.0, 0.0 ) - objectNormal * dot( vec3( 0.0, -1.0, 0.0 ), objectNormal );
        if ( length( _hairFlowObj ) < 0.001 ) _hairFlowObj = vec3( 0.0, 0.0, -1.0 );
        _hairFlowObj = normalize( _hairFlowObj );
        vMochiHairTanV = normalize( ( modelViewMatrix * vec4( _hairFlowObj, 0.0 ) ).xyz );`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vMochiHairLocal;\nvarying vec3 vMochiHairTanV;\nvarying vec3 vMochiHairWorldN;\nvarying vec3 vMochiHairKeyDirV;\nvarying vec3 vMochiHairRimDirV;\nvarying vec2 vMochiHairUv;'
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 hN = normalize( geometryNormal );
          vec3 hV = normalize( geometryViewDir );
          vec3 hWN = normalize( vMochiHairWorldN );
          float hNoV = saturate( dot( hN, hV ) );
          float hLum = dot( reflectedLight.directDiffuse, vec3( 0.299, 0.587, 0.114 ) );
          float hLitGate = smoothstep( 0.02, 0.28, hLum );
          float hUp = clamp( hWN.y * 0.5 + 0.5, 0.0, 1.0 );

          // Orthogonalized hair strand tangent in view space
          vec3 hT = normalize( vMochiHairTanV - hN * dot( vMochiHairTanV, hN ) + vec3( 1e-4, 0.0, 0.0 ) );
          // Organic fiber-bundle tangent shift (multi-frequency strand glint break-up, no uniform stripes)
          float hStrandShift =
            sin( vMochiHairUv.x * 50.265 + vMochiHairUv.y * 3.1 ) * 0.055 +
            cos( vMochiHairUv.x * 113.09 - vMochiHairUv.y * 4.7 ) * 0.028;

          // World-anchored key light half-vector in view space so angel-ring sheen glides as character turns
          vec3 hKeyDirV = normalize( vMochiHairKeyDirV );
          vec3 hRimDirV = normalize( vMochiHairRimDirV );
          vec3 hHalf1 = normalize( hKeyDirV + hV );
          vec3 hHalf2 = normalize( hRimDirV + hV );

          // Dual-lobe Marschner/Kajiya-Kay specular (shifted cuticle primary + colored internal secondary)
          vec3 hT1 = normalize( hT + hN * ( hStrandShift - 0.12 ) );
          vec3 hT2 = normalize( hT + hN * ( hStrandShift + 0.22 ) );
          float hDot1 = dot( hT1, hHalf1 );
          float hDot2 = dot( hT2, hHalf1 );
          float hSin1 = sqrt( max( 0.0, 1.0 - hDot1 * hDot1 ) );
          float hSin2 = sqrt( max( 0.0, 1.0 - hDot2 * hDot2 ) );
          float hPrimary = pow( hSin1, 56.0 ) * ( 0.45 + 0.55 * hLitGate );
          float hSecondary = pow( hSin2, 18.0 ) * ( 0.35 + 0.65 * hLitGate );

          // Backlit crown/tip translucency scatter
          float hBack = pow( saturate( 1.0 - hNoV ), 2.2 ) * ( 0.25 + 0.75 * saturate( dot( hN, hHalf2 ) * 0.5 + 0.5 ) );
          float hRootAO = mix( 0.62, 1.06, clamp( smoothstep( -0.32, 0.30, vMochiHairLocal.y ) * 0.55 + hUp * 0.45, 0.0, 1.0 ) );

          vec3 hSpecPrimary = mix( diffuseColor.rgb * 1.15 + vec3( 0.48 ), vec3( 1.0, 0.98, 0.95 ), 0.65 );
          vec3 hSpecSecondary = mix( diffuseColor.rgb * 1.65 + vec3( 0.06 ), vec3( 1.0, 0.88, 0.80 ), 0.32 );
          vec3 hRimCol = mix( diffuseColor.rgb * 1.45, vec3( 1.0, 0.94, 0.90 ), 0.45 );

          reflectedLight.directDiffuse *= mix( 0.86, 1.08, hLitGate );
          reflectedLight.indirectDiffuse *= hRootAO;
          reflectedLight.indirectDiffuse += hRimCol * hBack * 0.22;
          reflectedLight.directSpecular += hSpecPrimary * hPrimary * 0.48;
          reflectedLight.directSpecular += hSpecSecondary * hSecondary * 0.30;
          reflectedLight.indirectSpecular += hRimCol * pow( saturate( 1.0 - hNoV ), 3.4 ) * 0.22;
        }`
      );
  };
}

function createCelInkOutlineMaterial(offset = 0.0085): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x261a38,
    side: THREE.BackSide,
  });
  mat.customProgramCacheKey = () => `mochi_ink_outline_v2_${offset.toFixed(4)}`;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec3 mochiOutlineN = length( normal ) > 0.0001 ? normalize( normal ) : vec3( 0.0, 1.0, 0.0 );
      transformed += mochiOutlineN * ${offset.toFixed(4)};`
    );
  };
  return mat;
}

const INK_OUTLINE_MAT = {
  head: createCelInkOutlineMaterial(0.0062),
  torso: createCelInkOutlineMaterial(0.0062),
  limb: createCelInkOutlineMaterial(0.0055),
};

/**
 * Stylized Anime Sclera Cel Shader:
 * Soft upper-eyelid cast shadow gradient + cool nocturnal tint without losing eye clarity.
 */
function applyScleraCelShader(mat: THREE.Material): void {
  mat.customProgramCacheKey = () => 'mochi_sclera_cel_v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMochiScleraLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMochiScleraLocal = transformed;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMochiScleraLocal;')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float scLum = dot( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3( 0.299, 0.587, 0.114 ) );
          float topShade = smoothstep( 0.015, 0.055, vMochiScleraLocal.y );
          vec3 lidShadowTint = mix( vec3( 1.0 ), vec3( 0.80, 0.83, 0.96 ), topShade * 0.68 );
          float celBright = mix( 0.86, 1.04, smoothstep( 0.12, 0.36, scLum ) );
          reflectedLight.directDiffuse *= lidShadowTint * celBright;
          reflectedLight.indirectDiffuse *= lidShadowTint;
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
  gold: new THREE.MeshStandardMaterial({ color: 0xe6ba46, roughness: 0.24, metalness: 0.72 }),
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
  frameDark: new THREE.MeshStandardMaterial({ color: 0x3b2a45, roughness: 0.3, metalness: 0.52 }),
  frameGold: new THREE.MeshStandardMaterial({ color: 0xebbf4e, roughness: 0.22, metalness: 0.74 }),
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

// Apply cohesive cel-shaded light & shadow gradient shaders to static opaque character/hat/species accents
for (const staticKey of [
  'pink',
  'pinkGloss',
  'white',
  'cream',
  'antler',
  'gold',
  'beakOrange',
  'leaf',
  'brown',
  'red',
  'navy',
  'wiz',
  'straw',
  'frameDark',
  'frameGold',
  'flowerPink',
  'cloud',
  'noseDark',
  'whisker',
] as const) {
  applyOutfitToonPBRShader(STATIC_MAT[staticKey], staticKey === 'gold' || staticKey === 'frameGold' ? 0.3 : 0.22);
}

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
  spinePivot: THREE.Group;
  torsoMesh: THREE.Mesh;
  bellyMesh: THREE.Mesh;
  headGroup: THREE.Group;
  headMesh: THREE.Mesh;
  faceMesh: THREE.Mesh;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftCalf: THREE.Mesh;
  rightCalf: THREE.Mesh;
  leftLegGarmentGroup: THREE.Group;
  rightLegGarmentGroup: THREE.Group;
  leftCalfGarmentGroup: THREE.Group;
  rightCalfGarmentGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftForearm: THREE.Mesh;
  rightForearm: THREE.Mesh;
  leftSleeveGroup: THREE.Group;
  rightSleeveGroup: THREE.Group;
  leftForearmSleeveGroup: THREE.Group;
  rightForearmSleeveGroup: THREE.Group;
  tailGroup: THREE.Group;
  backGroup: THREE.Group;
  speciesGroup: THREE.Group;
  earGroup: THREE.Group;
  outfitGroup: THREE.Group;
  outfitLowerGroup: THREE.Group;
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
  hatMat: THREE.MeshPhysicalMaterial;
  hatShadeMat: THREE.MeshStandardMaterial;
  patMat: THREE.MeshStandardMaterial;
  noseMat: THREE.MeshStandardMaterial;
  outfitSoftMat: THREE.MeshPhysicalMaterial;
  outfitMat1: THREE.MeshPhysicalMaterial;
  outfitMat2: THREE.MeshPhysicalMaterial;
  outfitMat3: THREE.MeshPhysicalMaterial;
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
  baseHairCol: THREE.Color;
  baseHairTipCol: THREE.Color;
  baseHairAccCol: THREE.Color;
  lastTransformHairKey: string;
  baseHatVisible: boolean;
  hairSpring: HairSpringState;
  motionState: MochiMotionState;
  wingL?: THREE.Group;
  wingR?: THREE.Group;
  flightWingsGroup?: THREE.Group;
  flightWingL?: THREE.Group;
  flightWingR?: THREE.Group;
  flightWingMat?: THREE.MeshStandardMaterial;
  flightWingAccentMat?: THREE.MeshStandardMaterial;
  flightWingGlowMat?: THREE.MeshStandardMaterial;
  lastWingKey?: string;
  wingRegalia?: WingRegaliaParts;
  baseLegsVisible?: boolean;
  baseFootVisible?: boolean;
  baseShoesVisible?: boolean;
  baseBellyVisible?: boolean;
  merfolk?: MerfolkRigParts;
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
  inkOutlines: THREE.Mesh[];
  headOutlineMesh: THREE.Mesh;
  torsoBaseScale: [number, number, number];
  bellyBaseScale: [number, number, number];
  footBaseScale: [number, number, number];
  armBaseScale: [number, number, number];
  armBaseX: number;
  hipBaseX: number;
  torsoLenScale: number;
  legLenScale: number;
  armLenScale: number;
  limbThickScale: number;
  hipWidthScale: number;
  spineBaseY: number;
  shoulderBaseY: number;
  hipBaseY: number;
  kneeBaseY: number;
  footBaseY: number;
  elbowBaseY: number;
  pivotH: number;
  auraCenterY: number;
  topOutBaseScale: [number, number, number];
  lowOutBaseScale: [number, number, number];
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
  lastVisualColorKey: string;
  lastMatAlphaKey: string;
  subFadeMats: THREE.Material[];
  faceFadeMats: THREE.Material[];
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
    rig.flightWingAccentMat,
    rig.flightWingGlowMat,
    rig.highlightRing.material as THREE.Material,
    ...rig.auraOrbs.map((o) => o.material as THREE.Material),
  ];
  for (const m of mats) m?.dispose();
  disposeMerfolkRigParts(rig.merfolk);
  disposeWingRegaliaParts(rig.wingRegalia);
}

export function createMochiRig(): MochiRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.rotation.order = 'YXZ';
  root.add(bodyPivot);
  const spinePivot = new THREE.Group();
  spinePivot.rotation.order = 'YXZ';
  spinePivot.position.set(0, 0.78, 0);
  bodyPivot.add(spinePivot);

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
  const hatMat = new THREE.MeshPhysicalMaterial({
    color: 0xff7aa8,
    roughness: 0.5,
    metalness: 0.03,
    sheen: 0.38,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xfff4f8),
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
  const outfitSoftMat = new THREE.MeshPhysicalMaterial({
    color: 0xffb3cc,
    roughness: 0.56,
    metalness: 0.02,
    sheen: 0.42,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xfff4f8),
  });
  const outfitMat1 = new THREE.MeshPhysicalMaterial({
    color: 0xff7aa8,
    roughness: 0.6,
    metalness: 0.02,
    sheen: 0.38,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xfff4f8),
  });
  const outfitMat2 = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.6,
    metalness: 0.02,
    sheen: 0.36,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xfff8fa),
  });
  const outfitMat3 = new THREE.MeshPhysicalMaterial({
    color: 0x5c4338,
    roughness: 0.46,
    metalness: 0.08,
    clearcoat: 0.18,
    clearcoatRoughness: 0.34,
    sheen: 0.2,
    sheenRoughness: 0.55,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x6e473b,
    map: hairMaps.map,
    bumpMap: hairMaps.bumpMap,
    bumpScale: 0.0068,
    roughnessMap: hairMaps.roughnessMap,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.24,
    clearcoatRoughness: 0.24,
    sheen: 0.52,
    sheenRoughness: 0.36,
    sheenColor: new THREE.Color(0xfff5fa),
  });
  const hairShadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x5f3c32,
    map: hairMaps.map,
    bumpMap: hairMaps.bumpMap,
    bumpScale: 0.0072,
    roughnessMap: hairMaps.roughnessMap,
    roughness: 0.36,
    metalness: 0.03,
    clearcoat: 0.22,
    clearcoatRoughness: 0.26,
    sheen: 0.48,
    sheenRoughness: 0.38,
    sheenColor: new THREE.Color(0xf8eef4),
  });
  const hairTipMat = new THREE.MeshPhysicalMaterial({
    color: 0xff8fb8,
    map: hairMaps.map,
    bumpMap: hairMaps.bumpMap,
    bumpScale: 0.0062,
    roughnessMap: hairMaps.roughnessMap,
    roughness: 0.30,
    metalness: 0.05,
    clearcoat: 0.28,
    clearcoatRoughness: 0.22,
    sheen: 0.58,
    sheenRoughness: 0.32,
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
    color: 0xe6ba46,
    roughness: 0.2,
    metalness: 0.78,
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
  applyPlushSSSShader(mainMat, 0.25);
  applyPlushSSSShader(headMat, 0.26);
  applyPlushSSSShader(bellyMat, 0.18);
  applyPlushSSSShader(patMat, 0.22);
  applyOutfitToonPBRShader(noseMat, 0.26);
  applyOutfitToonPBRShader(outfitMat1, 0.26);
  applyOutfitToonPBRShader(outfitMat2, 0.24);
  applyOutfitToonPBRShader(outfitMat3, 0.2);
  applyOutfitToonPBRShader(outfitSoftMat, 0.25);
  applyOutfitToonPBRShader(hatMat, 0.26);
  applyOutfitToonPBRShader(hatShadeMat, 0.2);
  applyOutfitToonPBRShader(accentMat, 0.24);
  applyOutfitToonPBRShader(darkMat, 0.18);
  applyOutfitToonPBRShader(hairAccMat, 0.24);
  applyOutfitToonPBRShader(eyewearMat, 0.28);
  applyOutfitToonPBRShader(jewelryMat, 0.32);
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
  applyScleraCelShader(scleraMat);
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.025,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    reflectivity: 1.0,
    transparent: true,
    opacity: 0.22,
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
  applyOutfitToonPBRShader(browMat, 0.16);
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
  applyPlushSSSShader(tongueMat, 0.18);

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

  const inkOutlines: THREE.Mesh[] = [];
  const attachInkOutline = (host: THREE.Mesh, mat: THREE.MeshBasicMaterial): THREE.Mesh => {
    const out = new THREE.Mesh(host.geometry, mat);
    out.castShadow = false;
    out.receiveShadow = false;
    host.add(out);
    inkOutlines.push(out);
    return out;
  };

  const torsoMesh = new THREE.Mesh(GEO.torso, mainMat);
  torsoMesh.position.y = 0.16;
  torsoMesh.scale.set(0.78, 1.04, 0.74);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  spinePivot.add(torsoMesh);

  const bellyMesh = new THREE.Mesh(GEO.belly, bellyMat);
  bellyMesh.position.set(0, 0.12, 0.115);
  bellyMesh.scale.set(0.64, 0.76, 0.5);
  bellyMesh.receiveShadow = true;
  spinePivot.add(bellyMesh);

  // Articulated Hip -> Thigh -> Knee -> Calf -> Ankle/Foot kinematic chains
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.108, 0.71, 0.01);
  bodyPivot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.108, 0.71, 0.01);
  bodyPivot.add(rightLegPivot);

  const leftLeg = new THREE.Mesh(GEO.leg, mainMat);
  leftLeg.castShadow = true;
  leftLeg.receiveShadow = true;
  leftLegPivot.add(leftLeg);

  const rightLeg = new THREE.Mesh(GEO.leg, mainMat);
  rightLeg.castShadow = true;
  rightLeg.receiveShadow = true;
  rightLegPivot.add(rightLeg);

  const leftLegGarmentGroup = new THREE.Group();
  leftLegPivot.add(leftLegGarmentGroup);

  const rightLegGarmentGroup = new THREE.Group();
  rightLegPivot.add(rightLegGarmentGroup);

  const leftKneePivot = new THREE.Group();
  leftKneePivot.position.set(0, -0.3, 0);
  leftLegPivot.add(leftKneePivot);

  const rightKneePivot = new THREE.Group();
  rightKneePivot.position.set(0, -0.3, 0);
  rightLegPivot.add(rightKneePivot);

  const leftCalf = new THREE.Mesh(GEO.calf, mainMat);
  leftCalf.castShadow = true;
  leftCalf.receiveShadow = true;
  leftKneePivot.add(leftCalf);

  const rightCalf = new THREE.Mesh(GEO.calf, mainMat);
  rightCalf.castShadow = true;
  rightCalf.receiveShadow = true;
  rightKneePivot.add(rightCalf);

  const leftCalfGarmentGroup = new THREE.Group();
  leftKneePivot.add(leftCalfGarmentGroup);

  const rightCalfGarmentGroup = new THREE.Group();
  rightKneePivot.add(rightCalfGarmentGroup);

  const leftFoot = new THREE.Mesh(GEO.foot, mainMat);
  leftFoot.position.set(0, -0.345, 0.028);
  leftFoot.scale.set(0.82, 0.68, 1.08);
  leftFoot.castShadow = true;
  leftFoot.receiveShadow = true;
  leftKneePivot.add(leftFoot);

  const rightFoot = new THREE.Mesh(GEO.foot, mainMat);
  rightFoot.position.set(0, -0.345, 0.028);
  rightFoot.scale.set(0.82, 0.68, 1.08);
  rightFoot.castShadow = true;
  rightFoot.receiveShadow = true;
  rightKneePivot.add(rightFoot);

  // Articulated Shoulder -> Upper Arm -> Elbow -> Forearm/Hand kinematic chains (child of spinePivot for realistic upper-body torsion)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.194, 0.33, 0.01);
  leftArmPivot.rotation.z = -0.2;
  spinePivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.194, 0.33, 0.01);
  rightArmPivot.rotation.z = 0.2;
  spinePivot.add(rightArmPivot);

  const leftArm = new THREE.Mesh(GEO.arm, mainMat);
  leftArm.castShadow = true;
  leftArm.receiveShadow = true;
  leftArmPivot.add(leftArm);

  const rightArm = new THREE.Mesh(GEO.arm, mainMat);
  rightArm.castShadow = true;
  rightArm.receiveShadow = true;
  rightArmPivot.add(rightArm);

  const leftSleeveGroup = new THREE.Group();
  leftArmPivot.add(leftSleeveGroup);

  const rightSleeveGroup = new THREE.Group();
  rightArmPivot.add(rightSleeveGroup);

  const leftElbowPivot = new THREE.Group();
  leftElbowPivot.position.set(0, -0.225, 0);
  leftArmPivot.add(leftElbowPivot);

  const rightElbowPivot = new THREE.Group();
  rightElbowPivot.position.set(0, -0.225, 0);
  rightArmPivot.add(rightElbowPivot);

  const leftForearm = new THREE.Mesh(GEO.forearm, mainMat);
  leftForearm.castShadow = true;
  leftForearm.receiveShadow = true;
  leftElbowPivot.add(leftForearm);

  const rightForearm = new THREE.Mesh(GEO.forearm, mainMat);
  rightForearm.castShadow = true;
  rightForearm.receiveShadow = true;
  rightElbowPivot.add(rightForearm);

  const leftForearmSleeveGroup = new THREE.Group();
  leftElbowPivot.add(leftForearmSleeveGroup);

  const rightForearmSleeveGroup = new THREE.Group();
  rightElbowPivot.add(rightForearmSleeveGroup);

  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.74, -0.18);
  bodyPivot.add(tailGroup);

  const backGroup = new THREE.Group();
  backGroup.position.y = -0.22;
  spinePivot.add(backGroup);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.6;
  headGroup.scale.setScalar(0.57);
  spinePivot.add(headGroup);

  const headMesh = new THREE.Mesh(GEO.head, headMat);
  headMesh.scale.set(1.0, 1.01, 1.0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  const headOutlineMesh = attachInkOutline(headMesh, INK_OUTLINE_MAT.head);
  headGroup.add(headMesh);

  const faceMesh = new THREE.Mesh(GEO.facePlane, faceMat);
  faceMesh.scale.set(1.0, 1.01, 1.0);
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
  outfitGroup.position.set(0, -0.22, 0);
  spinePivot.add(outfitGroup);

  const outfitLowerGroup = new THREE.Group();
  outfitLowerGroup.position.set(0, 0.56, 0);
  bodyPivot.add(outfitLowerGroup);

  const neckAccGroup = new THREE.Group();
  neckAccGroup.position.set(0, -0.78, 0);
  spinePivot.add(neckAccGroup);

  const leftShoeGroup = new THREE.Group();
  leftShoeGroup.position.copy(leftFoot.position);
  leftKneePivot.add(leftShoeGroup);

  const rightShoeGroup = new THREE.Group();
  rightShoeGroup.position.copy(rightFoot.position);
  rightKneePivot.add(rightShoeGroup);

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
  flightWingsGroup.position.set(0, 0.24, -0.17);
  flightWingsGroup.visible = false;
  const flightWingMat = new THREE.MeshStandardMaterial({
    color: 0xf6fcff,
    emissive: 0x8fd5ff,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.08,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const flightWingAccentMat = new THREE.MeshStandardMaterial({
    color: 0x9eeeff,
    emissive: 0x8fd5ff,
    emissiveIntensity: 0.28,
    roughness: 0.26,
    metalness: 0.16,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
  });
  const flightWingGlowMat = new THREE.MeshStandardMaterial({
    color: 0x8fd5ff,
    emissive: 0x8fd5ff,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const flightWingL = new THREE.Group();
  const flightWingR = new THREE.Group();
  flightWingL.position.set(-0.12, 0.02, 0);
  flightWingR.position.set(0.12, 0.02, 0);
  flightWingsGroup.add(flightWingL);
  flightWingsGroup.add(flightWingR);
  spinePivot.add(flightWingsGroup);

  // Articulated 3D Mermaid / Merman Tail & Underwater Outfits (shown when diving or previewing)
  const merfolk = createMerfolkRigParts();
  // Parent tailRoot directly to spinePivot so waist belt & upper tail stay seamlessly locked on swim pitch/yaw
  spinePivot.add(merfolk.tailRoot);
  spinePivot.add(merfolk.outfitGroup);
  leftElbowPivot.add(merfolk.bracerL);
  rightElbowPivot.add(merfolk.bracerR);

  // Articulated 3D Wing Transformation Outfits & Lore Accessories (shown with wings outside water)
  const wingRegalia = createWingRegaliaParts();
  spinePivot.add(wingRegalia.torsoGroup);
  leftArmPivot.add(wingRegalia.sleeveL);
  rightArmPivot.add(wingRegalia.sleeveR);
  leftElbowPivot.add(wingRegalia.bracerL);
  rightElbowPivot.add(wingRegalia.bracerR);
  leftLegPivot.add(wingRegalia.thighL);
  rightLegPivot.add(wingRegalia.thighR);
  leftKneePivot.add(wingRegalia.greaveL);
  rightKneePivot.add(wingRegalia.greaveR);
  headGroup.add(wingRegalia.headAccGroup);

  // Segmented 3D Fishing Rod (hidden unless fishing pose active)
  const fishingRodGroup = new THREE.Group();
  fishingRodGroup.position.set(0.11, -0.24, 0.26);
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

  spinePivot.add(fishingRodGroup);

  // Pooled 3D Handheld House Props (toggled via .visible — zero GC allocation at runtime!)
  const propBookGroup = new THREE.Group();
  propBookGroup.position.set(0, 0.18, 0.32);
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
  spinePivot.add(propBookGroup);

  const propBrushGroup = new THREE.Group();
  propBrushGroup.position.set(0, -0.22, 0.048);
  propBrushGroup.visible = false;
  const brushHandle = new THREE.Mesh(GEO.propBrushHandle, STATIC_MAT.rodWood);
  brushHandle.position.set(0, 0, 0.08);
  const brushTip = new THREE.Mesh(GEO.propBrushTip, STATIC_MAT.flowerPink);
  brushTip.position.set(0, 0, 0.24);
  propBrushGroup.add(brushHandle, brushTip);
  rightElbowPivot.add(propBrushGroup);

  const propPaletteGroup = new THREE.Group();
  propPaletteGroup.position.set(0, -0.21, 0.068);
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
  leftElbowPivot.add(propPaletteGroup);

  const propCanGroup = new THREE.Group();
  propCanGroup.position.set(0.02, -0.23, 0.12);
  propCanGroup.visible = false;
  const canBody = new THREE.Mesh(GEO.propCanBody, STATIC_MAT.rodBrass);
  const canSpout = new THREE.Mesh(GEO.propCanSpout, STATIC_MAT.rodBrass);
  canSpout.position.set(0, 0.04, 0.13);
  canSpout.rotation.x = 0.85;
  const canHandle = new THREE.Mesh(GEO.propCanHandle, STATIC_MAT.rodBrass);
  canHandle.position.set(0, 0.08, -0.04);
  canHandle.rotation.y = Math.PI / 2;
  propCanGroup.add(canBody, canSpout, canHandle);
  rightElbowPivot.add(propCanGroup);

  const propCupGroup = new THREE.Group();
  propCupGroup.position.set(0, -0.22, 0.068);
  propCupGroup.visible = false;
  const cupOuter = new THREE.Mesh(GEO.propCupBody, STATIC_MAT.leaf);
  const cupRim = new THREE.Mesh(GEO.propPaletteDab, STATIC_MAT.cream);
  cupRim.scale.set(2.2, 0.4, 2.2);
  cupRim.position.y = 0.042;
  propCupGroup.add(cupOuter, cupRim);
  rightElbowPivot.add(propCupGroup);

  const propPokerGroup = new THREE.Group();
  propPokerGroup.position.set(0, -0.22, 0.068);
  propPokerGroup.visible = false;
  const pokerShaft = new THREE.Mesh(GEO.propPokerShaft, STATIC_MAT.frameGold);
  pokerShaft.position.set(0, 0, 0.22);
  const pokerTip = new THREE.Mesh(GEO.rodGuide, STATIC_MAT.frameDark);
  pokerTip.position.set(0, 0, 0.45);
  propPokerGroup.add(pokerShaft, pokerTip);
  rightElbowPivot.add(propPokerGroup);

  const propTreatGroup = new THREE.Group();
  propTreatGroup.position.set(0, -0.22, 0.068);
  propTreatGroup.visible = false;
  const treatCup = new THREE.Mesh(GEO.propCupBody, STATIC_MAT.cream);
  treatCup.scale.set(0.85, 0.85, 0.85);
  const treatBerry = new THREE.Mesh(GEO.propTreatBerry, STATIC_MAT.red);
  treatBerry.position.y = 0.055;
  propTreatGroup.add(treatCup, treatBerry);
  rightElbowPivot.add(propTreatGroup);

  const subFadeMats: THREE.Material[] = [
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
    jewelryMat,
  ];
  const faceFadeMats: THREE.Material[] = [
    scleraMat,
    lidMat,
    lashMat,
    browMat,
    irisMatL,
    irisMatR,
    mouthInnerMat,
    tongueMat,
  ];

  return {
    root,
    bodyPivot,
    spinePivot,
    torsoMesh,
    bellyMesh,
    headGroup,
    headMesh,
    faceMesh,
    leftFoot,
    rightFoot,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftLeg,
    rightLeg,
    leftCalf,
    rightCalf,
    leftLegGarmentGroup,
    rightLegGarmentGroup,
    leftCalfGarmentGroup,
    rightCalfGarmentGroup,
    leftArmPivot,
    rightArmPivot,
    leftElbowPivot,
    rightElbowPivot,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftSleeveGroup,
    rightSleeveGroup,
    leftForearmSleeveGroup,
    rightForearmSleeveGroup,
    tailGroup,
    backGroup,
    speciesGroup,
    earGroup,
    outfitGroup,
    outfitLowerGroup,
    wingRegalia,
    merfolk,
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
    baseHairCol: new THREE.Color(0x6e473b),
    baseHairTipCol: new THREE.Color(0xff8fb8),
    baseHairAccCol: new THREE.Color(0xff7aa8),
    lastTransformHairKey: '',
    baseHatVisible: true,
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
      flyBlend: 0,
      moveBlend: 0,
      turnBank: 0,
      landSquash: 0,
      landVel: 0,
      earBounce: 0,
      earBounceVel: 0,
      stridePhase: 0,
      swimPhase: 0,
      flyPhase: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      hipLiftY: 0,
      spinePitch: 0,
      spineYaw: 0,
      headPitch: 0,
      headRoll: 0,
      headYawPose: 0,
      legLX: 0,
      legLZ: -0.03,
      legRX: 0,
      legRZ: 0.03,
      kneeL: 0.05,
      kneeR: 0.05,
      footL: 0,
      footR: 0,
      armLX: 0,
      armLY: 0,
      armLZ: -0.22,
      armRX: 0,
      armRY: 0,
      armRZ: 0.22,
      elbowL: -0.2,
      elbowR: -0.2,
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
    flightWingAccentMat,
    flightWingGlowMat,
    lastWingKey: '',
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
    inkOutlines,
    headOutlineMesh,
    torsoBaseScale: [0.78, 1.04, 0.74],
    bellyBaseScale: [0.64, 0.76, 0.5],
    footBaseScale: [0.82, 0.68, 1.08],
    armBaseScale: [0.92, 1.0, 0.92],
    armBaseX: 0.194,
    hipBaseX: 0.108,
    torsoLenScale: 1,
    legLenScale: 1,
    armLenScale: 1,
    limbThickScale: 1,
    hipWidthScale: 1,
    spineBaseY: 0.78,
    shoulderBaseY: 0.33,
    hipBaseY: 0.71,
    kneeBaseY: -0.3,
    footBaseY: -0.345,
    elbowBaseY: -0.225,
    pivotH: 0.68,
    auraCenterY: 0.72,
    topOutBaseScale: [0.76, 1.04, 0.76],
    lowOutBaseScale: [0.76, 1.04, 0.76],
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
    lastVisualColorKey: '',
    lastMatAlphaKey: '',
    subFadeMats,
    faceFadeMats,
  };
}

function clearGroup(g: THREE.Object3D): void {
  while (g.children.length > 0) {
    g.remove(g.children[0]);
  }
}

function enableCharacterShadowReceiving(g: THREE.Object3D): void {
  g.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.Material | undefined;
    if (mat && !mat.transparent) {
      m.receiveShadow = true;
    }
  });
}

/**
 * Rebuilds authentic 3D species anatomy across all 12 Mochi animal species:
 * sculpted muzzles, noses, dual-part 3D beaks, top frog eyeballs, feathered gills,
 * antlers, swept dragon/owl wings, flippers, webbed feet, curved tails, and 3D eyewear.
 */
interface RigProportionProfile {
  torsoX: number;
  torsoY: number;
  torsoZ: number;
  shoulderX: number;
  hipX: number;
  hipZ: number;
  torsoLen: number;
  legLen: number;
  armLen: number;
  limbThick: number;
  headScale: number;
}

function computeRigProportions(sp: string, bodyType: BodyTypeId = 'balanced'): RigProportionProfile {
  const isSlime = sp === 'slime';
  const isHuman = isHumanSpecies(sp);
  const isMaleHuman = isMaleHumanSpecies(sp);
  const isFemaleHuman = isFemaleHumanSpecies(sp);

  let torsoX = 1;
  let torsoY = 1;
  let torsoZ = 1;
  let shoulderX = 1;
  let hipX = 1;
  let hipZ = 1;
  let torsoLen = isHuman ? (isMaleHuman ? 1.07 : 1.04) : 1.0;
  let legLen = isHuman ? (isMaleHuman ? 1.16 : 1.14) : 1.0;
  let armLen = isHuman ? (isMaleHuman ? 1.08 : 1.05) : 1.0;
  let limbThick = isHuman ? (isMaleHuman ? 0.96 : 0.88) : 1.0;
  let headScale = isSlime
    ? 0.96
    : isMaleHuman
    ? 0.525
    : isFemaleHuman
    ? 0.515
    : sp === 'bear' || sp === 'frog' || sp === 'axolotl'
    ? 0.59
    : 0.57;

  const humanScaleWeight = isHuman ? 1.0 : 0.58;
  switch (bodyType) {
    case 'slender':
      torsoX = 1 - 0.11 * humanScaleWeight;
      torsoZ = 1 - 0.10 * humanScaleWeight;
      shoulderX = 1 - 0.08 * humanScaleWeight;
      hipX = 1 - 0.09 * humanScaleWeight;
      hipZ = 1 - 0.08 * humanScaleWeight;
      torsoLen *= 1 + 0.03 * humanScaleWeight;
      legLen *= 1 + 0.04 * humanScaleWeight;
      armLen *= 1 + 0.03 * humanScaleWeight;
      limbThick *= 1 - 0.12 * humanScaleWeight;
      headScale *= 0.985;
      break;
    case 'athletic':
      torsoX = 1 + 0.04 * humanScaleWeight;
      torsoZ = 1 + 0.02 * humanScaleWeight;
      shoulderX = 1 + 0.09 * humanScaleWeight;
      hipX = 1 - 0.04 * humanScaleWeight;
      hipZ = 1 - 0.02 * humanScaleWeight;
      torsoLen *= 1 + 0.02 * humanScaleWeight;
      legLen *= 1 + 0.03 * humanScaleWeight;
      armLen *= 1 + 0.02 * humanScaleWeight;
      limbThick *= 1 + 0.05 * humanScaleWeight;
      break;
    case 'curvy':
      torsoX = 1 + 0.02 * humanScaleWeight;
      torsoZ = 1 + 0.06 * humanScaleWeight;
      shoulderX = 1 - 0.04 * humanScaleWeight;
      hipX = 1 + 0.11 * humanScaleWeight;
      hipZ = 1 + 0.10 * humanScaleWeight;
      limbThick *= 0.98;
      break;
    case 'broad':
      torsoX = 1 + 0.14 * humanScaleWeight;
      torsoZ = 1 + 0.11 * humanScaleWeight;
      shoulderX = 1 + 0.15 * humanScaleWeight;
      hipX = 1 + 0.08 * humanScaleWeight;
      hipZ = 1 + 0.08 * humanScaleWeight;
      limbThick *= 1 + 0.13 * humanScaleWeight;
      headScale *= 1.02;
      break;
    case 'plush':
      torsoX = 1 + 0.18 * humanScaleWeight;
      torsoZ = 1 + 0.18 * humanScaleWeight;
      shoulderX = 1 + 0.10 * humanScaleWeight;
      hipX = 1 + 0.15 * humanScaleWeight;
      hipZ = 1 + 0.16 * humanScaleWeight;
      torsoLen *= 1 - 0.03 * humanScaleWeight;
      legLen *= 1 - 0.06 * humanScaleWeight;
      armLen *= 1 - 0.05 * humanScaleWeight;
      limbThick *= 1 + 0.15 * humanScaleWeight;
      headScale *= 1.045;
      break;
    case 'balanced':
    default:
      break;
  }

  return {
    torsoX,
    torsoY,
    torsoZ,
    shoulderX,
    hipX,
    hipZ,
    torsoLen,
    legLen,
    armLen,
    limbThick,
    headScale,
  };
}

function rebuildSpeciesParts(rig: MochiRig, sp: string, pat: number, bodyType: BodyTypeId = 'balanced'): void {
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

  const isSlime = sp === 'slime';
  const isHuman = isHumanSpecies(sp);
  const isMaleHuman = isMaleHumanSpecies(sp);
  const isFemaleHuman = isFemaleHumanSpecies(sp);
  const prof = computeRigProportions(sp, bodyType);

  rig.torsoMesh.geometry = isMaleHuman
    ? GEO.torsoHumanMale
    : isFemaleHuman
    ? GEO.torsoHumanFemale
    : GEO.torso;

  rig.headMesh.geometry = isMaleHuman
    ? GEO.humanHeadMale
    : isFemaleHuman
    ? GEO.humanHeadFemale
    : GEO.head;
  rig.headOutlineMesh.geometry = rig.headMesh.geometry;
  rig.faceMesh.geometry = isMaleHuman
    ? GEO.humanFacePlaneMale
    : isFemaleHuman
    ? GEO.humanFacePlaneFemale
    : GEO.facePlane;

  rig.torsoLenScale = prof.torsoLen;
  rig.legLenScale = prof.legLen;
  rig.armLenScale = prof.armLen;
  rig.limbThickScale = prof.limbThick;
  rig.hipWidthScale = prof.hipX;

  rig.kneeBaseY = -0.3 * prof.legLen;
  rig.footBaseY = -0.345 * prof.legLen;
  rig.hipBaseY = isSlime ? 0.71 : 0.065 + (0.3 + 0.345) * prof.legLen;
  rig.spineBaseY = isSlime ? 0 : rig.hipBaseY + 0.07 * prof.torsoLen;
  rig.shoulderBaseY = 0.325 * prof.torsoLen;
  rig.elbowBaseY = -0.225 * prof.armLen;
  rig.pivotH = isSlime ? 0.36 : rig.hipBaseY - 0.03;
  rig.auraCenterY = isSlime ? 0.56 : rig.hipBaseY + 0.14 * prof.torsoLen;
  rig.hipBaseX = (isMaleHuman ? 0.104 : isFemaleHuman ? 0.094 : 0.108) * prof.hipX;

  // Head & Body Silhouette Proportions per Character, Species & Body Type
  if (isMaleHuman) {
    rig.headMesh.scale.set(1, 1, 1);
    rig.faceMesh.scale.set(1, 1, 1);
    rig.torsoBaseScale = [0.86 * prof.torsoX, 1.04 * prof.torsoLen, 0.78 * prof.torsoZ];
    rig.bellyBaseScale = [0.58 * prof.torsoX, 0.68 * prof.torsoLen, 0.44 * prof.torsoZ];
    rig.footBaseScale = [0.76, 0.62, 1.12];
    rig.armBaseScale = [0.9 * prof.limbThick, prof.armLen, 0.9 * prof.limbThick];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else if (isFemaleHuman) {
    rig.headMesh.scale.set(1, 1, 1);
    rig.faceMesh.scale.set(1, 1, 1);
    rig.torsoBaseScale = [0.80 * prof.torsoX, 1.02 * prof.torsoLen, 0.75 * prof.torsoZ];
    rig.bellyBaseScale = [0.54 * prof.torsoX, 0.66 * prof.torsoLen, 0.42 * prof.torsoZ];
    rig.footBaseScale = [0.7, 0.58, 1.05];
    rig.armBaseScale = [0.78 * prof.limbThick, prof.armLen, 0.78 * prof.limbThick];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else if (sp === 'penguin') {
    rig.headMesh.scale.set(0.99, 1.01, 1.01);
    rig.faceMesh.scale.set(0.99, 1.01, 1.02);
    rig.torsoBaseScale = [0.82 * prof.torsoX, 1.04 * prof.torsoLen, 0.78 * prof.torsoZ];
    rig.bellyBaseScale = [0.68 * prof.torsoX, 0.78 * prof.torsoLen, 0.54 * prof.torsoZ];
    rig.footBaseScale = [0.94, 0.54, 1.18];
    rig.armBaseScale = [0.64 * prof.limbThick, 1.06 * prof.armLen, 0.96 * prof.limbThick];
    rig.leftFoot.material = beakMat;
    rig.rightFoot.material = beakMat;
  } else if (sp === 'frog') {
    rig.headMesh.scale.set(1.08, 0.9, 1.03);
    rig.faceMesh.scale.set(1.08, 0.9, 1.04);
    rig.torsoBaseScale = [0.83 * prof.torsoX, 1.01 * prof.torsoLen, 0.79 * prof.torsoZ];
    rig.bellyBaseScale = [0.68 * prof.torsoX, 0.76 * prof.torsoLen, 0.55 * prof.torsoZ];
    rig.footBaseScale = [0.98, 0.52, 1.18];
    rig.armBaseScale = [0.92 * prof.limbThick, prof.armLen, 0.92 * prof.limbThick];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else if (sp === 'bear') {
    rig.headMesh.scale.set(1.04, 1.0, 1.01);
    rig.faceMesh.scale.set(1.04, 1.0, 1.02);
    rig.torsoBaseScale = [0.84 * prof.torsoX, 1.04 * prof.torsoLen, 0.8 * prof.torsoZ];
    rig.bellyBaseScale = [0.7 * prof.torsoX, 0.78 * prof.torsoLen, 0.56 * prof.torsoZ];
    rig.footBaseScale = [0.88, 0.68, 1.12];
    rig.armBaseScale = [0.98 * prof.limbThick, prof.armLen, 0.98 * prof.limbThick];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else if (sp === 'axolotl') {
    rig.headMesh.scale.set(1.06, 0.94, 1.02);
    rig.faceMesh.scale.set(1.06, 0.94, 1.03);
    rig.torsoBaseScale = [0.78 * prof.torsoX, 1.02 * prof.torsoLen, 0.75 * prof.torsoZ];
    rig.bellyBaseScale = [0.64 * prof.torsoX, 0.75 * prof.torsoLen, 0.52 * prof.torsoZ];
    rig.footBaseScale = [0.84, 0.64, 1.1];
    rig.armBaseScale = [0.9 * prof.limbThick, 0.98 * prof.armLen, 0.9 * prof.limbThick];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else if (sp === 'slime') {
    rig.headMesh.scale.set(1.06, 0.92, 1.02);
    rig.faceMesh.scale.set(1.06, 0.92, 1.03);
    rig.torsoBaseScale = [1.24 * prof.torsoX, 1.08 * prof.torsoLen, 1.18 * prof.torsoZ];
    rig.bellyBaseScale = [0.95 * prof.torsoX, 0.86 * prof.torsoLen, 0.72 * prof.torsoZ];
    rig.footBaseScale = [1, 0.7, 1.35];
    rig.armBaseScale = [1, 1, 1];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  } else {
    rig.headMesh.scale.set(1.0, 1.01, 1.0);
    rig.faceMesh.scale.set(1.0, 1.01, 1.01);
    rig.torsoBaseScale = [0.78 * prof.torsoX, 1.04 * prof.torsoLen, 0.74 * prof.torsoZ];
    rig.bellyBaseScale = [0.64 * prof.torsoX, 0.76 * prof.torsoLen, 0.5 * prof.torsoZ];
    rig.footBaseScale = [0.82, 0.68, 1.08];
    rig.armBaseScale = [0.92 * prof.limbThick, prof.armLen, 0.92 * prof.limbThick];
    rig.leftFoot.material = rig.mainMat;
    rig.rightFoot.material = rig.mainMat;
  }

  const legThickX = (isHuman ? (isMaleHuman ? 0.88 : 0.82) : 1.0) * prof.limbThick;
  const legThickZ = (isHuman ? (isMaleHuman ? 0.88 : 0.83) : 1.0) * prof.limbThick;
  rig.leftLeg.scale.set(legThickX, prof.legLen, legThickZ);
  rig.rightLeg.scale.set(legThickX, prof.legLen, legThickZ);
  rig.leftCalf.scale.set(legThickX * 0.96, prof.legLen, legThickZ * 0.96);
  rig.rightCalf.scale.set(legThickX * 0.96, prof.legLen, legThickZ * 0.96);

  rig.leftLegPivot.position.set(-rig.hipBaseX, rig.hipBaseY, 0.01);
  rig.rightLegPivot.position.set(rig.hipBaseX, rig.hipBaseY, 0.01);
  rig.leftKneePivot.position.set(0, rig.kneeBaseY, 0);
  rig.rightKneePivot.position.set(0, rig.kneeBaseY, 0);
  rig.leftFoot.position.set(0, rig.footBaseY, 0.028);
  rig.rightFoot.position.set(0, rig.footBaseY, 0.028);
  rig.leftElbowPivot.position.set(0, rig.elbowBaseY, 0);
  rig.rightElbowPivot.position.set(0, rig.elbowBaseY, 0);

  if (rig.propBrushGroup) rig.propBrushGroup.position.y = -0.22 * prof.armLen;
  if (rig.propPaletteGroup) rig.propPaletteGroup.position.y = -0.21 * prof.armLen;
  if (rig.propCanGroup) rig.propCanGroup.position.y = -0.23 * prof.armLen;
  if (rig.propCupGroup) rig.propCupGroup.position.y = -0.22 * prof.armLen;
  if (rig.propPokerGroup) rig.propPokerGroup.position.y = -0.22 * prof.armLen;
  if (rig.propTreatGroup) rig.propTreatGroup.position.y = -0.22 * prof.armLen;

  rig.torsoMesh.scale.set(rig.torsoBaseScale[0], rig.torsoBaseScale[1], rig.torsoBaseScale[2]);
  rig.bellyMesh.scale.set(rig.bellyBaseScale[0], rig.bellyBaseScale[1], rig.bellyBaseScale[2]);
  rig.leftFoot.scale.set(rig.footBaseScale[0], rig.footBaseScale[1], rig.footBaseScale[2]);
  rig.rightFoot.scale.set(rig.footBaseScale[0], rig.footBaseScale[1], rig.footBaseScale[2]);
  rig.leftArm.scale.set(rig.armBaseScale[0], rig.armBaseScale[1], rig.armBaseScale[2]);
  rig.rightArm.scale.set(rig.armBaseScale[0], rig.armBaseScale[1], rig.armBaseScale[2]);
  rig.leftForearm.scale.set(rig.armBaseScale[0], rig.armBaseScale[1], rig.armBaseScale[2]);
  rig.rightForearm.scale.set(rig.armBaseScale[0], rig.armBaseScale[1], rig.armBaseScale[2]);

  // Sculpted bare-foot toes / webbed feet / paw beans (skip on slimes and humans)
  if (sp !== 'slime' && !isHuman) {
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

  // --- SPECIES & HUMAN HEAD ANATOMY (EARS, NOSE, MUZZLES, BEAKS) ---
  if (isHuman) {
    const earScale = isMaleHuman ? 0.92 : 0.86;
    const earX = sampleHumanHeadSurfaceX(-0.022, -0.012, isFemaleHuman) - 0.004;
    for (const k of [-1, 1] as const) {
      const ear = new THREE.Mesh(k < 0 ? GEO.humanEarL : GEO.humanEarR, rig.mainMat);
      ear.position.set(k * earX, -0.022, -0.012);
      ear.rotation.set(0.04, k * 0.24, -k * 0.04);
      ear.scale.setScalar(earScale);
      ear.castShadow = true;
      rig.earGroup.add(ear);
    }
    const noseY = -0.056;
    const noseZ = sampleHumanHeadSurfaceZ(0, noseY, isFemaleHuman) + 0.006;
    const nose = new THREE.Mesh(GEO.humanNose, rig.noseMat);
    nose.position.set(0, noseY, noseZ);
    nose.rotation.x = 0.08;
    nose.scale.set(isMaleHuman ? 0.95 : 0.82, isMaleHuman ? 1.0 : 0.9, 0.92);
    rig.speciesGroup.add(nose);
  } else if (sp === 'cat') {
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
    wingL.position.set(-0.16, 0.44, -0.22);
    const wingR = new THREE.Group();
    wingR.position.set(0.16, 0.44, -0.22);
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
    wingL.position.set(-0.26, 0.42, -0.09);
    const wingR = new THREE.Group();
    wingR.position.set(0.26, 0.42, -0.09);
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

  // Body Coat Pattern Flank Accents (look.pat 1, 3, 5, 6, 7 - animals only)
  if (!isHuman && (pat === 1 || pat === 5 || pat === 6)) {
    const pMat = rig.patMat;
    for (const [fx, fy, fz] of [[-0.26, 0.38, -0.16], [0.24, 0.32, -0.2]]) {
      const patch = new THREE.Mesh(GEO.spotDisc, pMat);
      patch.position.set(fx, fy, fz);
      patch.scale.set(1.3, 1.15, 0.75);
      rig.backGroup.add(patch);
    }
  } else if (!isHuman && (pat === 3 || pat === 7)) {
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
  enableCharacterShadowReceiving(rig.speciesGroup);
  enableCharacterShadowReceiving(rig.earGroup);
  enableCharacterShadowReceiving(rig.tailGroup);
  enableCharacterShadowReceiving(rig.backGroup);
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
  enableCharacterShadowReceiving(rig.hatGroup);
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
  const isHuman = isHumanSpecies(sp);
  const isFemaleHuman = isFemaleHumanSpecies(sp);
  const hSX = isHuman ? (isFemaleHuman ? 0.895 : 0.925) : 1.0;
  const hFZ = isHuman ? 0.915 : 1.0;
  const hBZ = isHuman ? 0.99 : 1.0;
  const bangS = isHuman ? 0.95 : 1.0;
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
    isSlime ? 1.05 : isFrog ? 1.07 : 1.0,
    isSlime ? 0.86 : isFrog ? 0.9 : isHuman ? 1.0 : 1.01,
    isSlime ? 1.06 : isFrog ? 1.03 : 1.0
  );
  rig.hairGroup.position.set(0, isSlime ? -0.06 : isFrog ? -0.02 : isHuman ? 0.002 : 0.01, isHuman ? 0 : -0.01);

  // Crown & back hair caps leave the entire face window cleanly open while framing the forehead naturally
  const addCrownCap = (rotX = -0.06) => {
    const capGeo = isHuman
      ? isFemaleHuman
        ? GEO.humanHairCapFemale
        : GEO.humanHairCapMale
      : GEO.hairCap;
    const cap = new THREE.Mesh(capGeo, mat);
    cap.rotation.x = isHuman ? 0 : rotX;
    cap.scale.set(1.0, isHuman ? 1.0 : isDomeHat ? 0.96 : 1.0, 1.0);
    cap.castShadow = true;
    rig.hairGroup.add(cap);
  };

  const addBackCap = (scaleY = 0.98) => {
    const backGeo = isHuman
      ? isFemaleHuman
        ? GEO.humanHairBackCapFemale
        : GEO.humanHairBackCapMale
      : GEO.hairBackCap;
    // Use harmonious base mat on human back shell so front & back read as ONE seamless sculpted volume
    const back = new THREE.Mesh(backGeo, isHuman ? mat : shade);
    back.rotation.x = isHuman ? 0 : -0.04;
    back.scale.set(1.0, isHuman ? 1.0 : scaleY, 1.0);
    back.castShadow = true;
    rig.hairGroup.add(back);
  };

  const addAhogeWisp = (x = 0.02, rotY = 0.35, sc = 1.0) => {
    if (isDomeHat) return;
    const wisp = new THREE.Mesh(GEO.hairAhoge, tipMat);
    wisp.position.set(x, (hasCapHat ? 0.39 : 0.425) + (isHuman ? 0.02 : 0), 0.01 * hFZ);
    wisp.rotation.set(0.08, rotY, -0.08);
    wisp.scale.setScalar(sc * (hasCapHat ? 0.8 : 1.0) * (isHuman ? 0.9 : 1.0));
    wisp.castShadow = true;
    rig.hairGroup.add(wisp);
  };

  // Side locks hug the temples & cheeks softly with layered fine wispy strands
  const addSideLocks = (lenScale = 0.95, sweepZ = 0.08) => {
    for (const k of [-1, 1]) {
      const sideGrp = new THREE.Group();
      sideGrp.position.set(k * 0.388 * hSX, 0.14, 0.05 * hFZ);
      const lock = new THREE.Mesh(GEO.hairLock, mat);
      lock.position.set(0, -0.13 - (lenScale - 1) * 0.05, 0.01);
      lock.rotation.set(sweepZ, 0, -k * 0.18);
      lock.scale.set(0.92 * bangS, lenScale, 0.88 * bangS);
      lock.castShadow = true;
      sideGrp.add(lock);

      const innerWisp = new THREE.Mesh(GEO.hairWisp, tipMat);
      innerWisp.position.set(-k * 0.032 * hSX, -0.12 - (lenScale - 1) * 0.045, 0.044);
      innerWisp.rotation.set(sweepZ + 0.08, k * 0.18, -k * 0.1);
      innerWisp.scale.set(0.95 * bangS, lenScale * 0.92, 0.92 * bangS);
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
      bang.position.set(k * spreadX * hSX, 0.242, 0.335 * hFZ);
      bang.rotation.set(-0.34, k * 0.2, k * 0.52);
      bang.scale.set(0.95 * bangS, lenScale * (isHuman ? 0.94 : 1.0), 0.72 * bangS);
      rig.hairGroup.add(bang);

      const subBang = new THREE.Mesh(GEO.hairLock, shade);
      subBang.position.set(k * (spreadX + 0.075) * hSX, 0.228, 0.308 * hFZ);
      subBang.rotation.set(-0.28, k * 0.28, k * 0.38);
      subBang.scale.set(0.7 * bangS, lenScale * 0.8, 0.58 * bangS);
      rig.hairGroup.add(subBang);

      const wispTip = new THREE.Mesh(GEO.hairWisp, tipMat);
      wispTip.position.set(k * (spreadX * 0.52) * hSX, 0.248, 0.352 * hFZ);
      wispTip.rotation.set(-0.36, k * 0.12, k * 0.34);
      wispTip.scale.set(0.92 * bangS, lenScale * 0.86, 0.85 * bangS);
      rig.hairGroup.add(wispTip);
    }
  };

  // ==================== HUMAN PRECISION SKULL-ANCHORED SMOOTH HAIR SYSTEM ====================
  // Seamless high-res sculpted dome + skull-hugging fringe & side drapes (zero choppy shards, zero floating gaps)
  if (isHuman) {
    const addHumanCrownLayers = (volume = 1.0, hasPart = true) => {
      addCrownCap(0);
      // Optional subtle sleek part-side crown lift only — never spiky floating ribbons!
      if (!isDomeHat && volume > 1.05) {
        const partOffset = isFemaleHuman ? 0.02 : -0.06;
        for (const side of [-1, 1] as const) {
          const arc = new THREE.Mesh(GEO.humanCrownSweep, side === 1 ? mat : shade);
          arc.position.set(hasPart ? partOffset * 0.3 : 0, 0.392, 0.015);
          arc.rotation.set(0.02, side * 0.32, side * 0.08);
          arc.scale.set(1.22, 0.88 + (volume - 1.0) * 0.35, 0.86);
          arc.castShadow = true;
          rig.hairGroup.add(arc);
        }
      }
    };

    const addHumanBangsFan = (
      mode: 'curtain' | 'straight' | 'swept_r' | 'swept_l' | 'spiky' | 'soft_part' | 'airy',
      lenScale = 0.88
    ) => {
      // Smooth overlapping fringe ribbons anchored high along the natural hairline, finishing cleanly above the brows
      const xs =
        mode === 'curtain'
          ? [-0.215, -0.155, -0.10, -0.055, 0.055, 0.10, 0.155, 0.215]
          : [-0.20, -0.145, -0.09, -0.032, 0.032, 0.09, 0.145, 0.20];
      for (let i = 0; i < xs.length; i++) {
        const bx = xs[i];
        const sideSign = bx < 0 ? -1 : 1;
        const absX = Math.abs(bx);
        const by = 0.304 - absX * 0.13;
        const surfZ = sampleHumanHeadSurfaceZ(absX, by, isFemaleHuman);
        // Compute local forehead normal so outer ribbon edges never clip into the curved brow
        const surfZIn = sampleHumanHeadSurfaceZ(Math.max(0, absX - 0.045), by, isFemaleHuman);
        const normLen = Math.hypot(bx, Math.max(0.08, surfZ)) || 1;
        const nx = bx / normLen;
        const nz = Math.max(0.08, surfZ) / normLen;
        const baseZ = Math.max(surfZ, surfZIn - 0.008);
        const stagger = (i % 2 === 0 ? 0.010 : 0.015) + absX * 0.045;
        const useMat = i % 4 === 2 ? tipMat : i % 3 === 1 ? shade : mat;
        const lock = new THREE.Mesh(GEO.humanForeheadLock, useMat);
        lock.position.set(bx + nx * stagger * 0.6, by, baseZ + nz * stagger);

        let rotZ = 0;
        let localLen = lenScale * 0.78 * (0.86 + (absX > 0.13 ? 0.14 : 0));
        if (mode === 'curtain') {
          rotZ = sideSign * (0.16 + absX * 0.62);
          localLen *= 0.90 + absX * 0.40;
        } else if (mode === 'swept_r') {
          rotZ = 0.22 + bx * 0.32;
          localLen *= 0.86 + (bx + 0.18) * 0.22;
        } else if (mode === 'swept_l') {
          rotZ = -0.22 + bx * 0.32;
          localLen *= 0.86 + (0.18 - bx) * 0.22;
        } else if (mode === 'spiky') {
          rotZ = -bx * 0.55 + (i % 2 === 0 ? 0.07 : -0.07);
          localLen *= 0.72 + (i % 2) * 0.10;
        } else if (mode === 'soft_part') {
          rotZ = bx < 0.0 ? -0.18 - absX * 0.46 : 0.18 + absX * 0.46;
          localLen *= 0.84 + absX * 0.22;
        } else if (mode === 'airy') {
          rotZ = -bx * 0.42;
          localLen *= 0.74 + (i % 2) * 0.12;
        } else {
          rotZ = -bx * 0.34;
        }

        const rotY = Math.atan2(bx * 0.92, Math.max(0.14, surfZ));
        lock.rotation.set(0.0, rotY, rotZ);
        lock.scale.set(
          (mode === 'airy' ? 0.94 : 1.12) * (isFemaleHuman ? 0.99 : 1.02),
          localLen,
          1.0
        );
        lock.castShadow = true;
        rig.hairGroup.add(lock);
      }
    };

    const addHumanTempleLocks = (lenScale = 0.96, hugIn = 0.12) => {
      for (const k of [-1, 1] as const) {
        const yRoot = 0.21;
        const zFront = 0.072;
        const surfX = sampleHumanHeadSurfaceX(yRoot, zFront, isFemaleHuman);
        const sideGrp = new THREE.Group();
        sideGrp.position.set(k * surfX, yRoot, zFront);

        const cheekGeo = k < 0 ? GEO.humanCheekFrameL : GEO.humanCheekFrame;
        const mainLock = new THREE.Mesh(cheekGeo, mat);
        mainLock.rotation.set(0.02, k * 0.08, -k * (hugIn * 0.04));
        mainLock.scale.set(0.95, lenScale, 0.90);
        mainLock.castShadow = true;
        sideGrp.add(mainLock);

        const backLock = new THREE.Mesh(cheekGeo, mat);
        backLock.position.set(k * 0.006, -0.01, -0.068);
        backLock.rotation.set(0.02, k * 0.05, -k * (hugIn * 0.02));
        backLock.scale.set(0.98, lenScale * 0.96, 1.0);
        backLock.castShadow = true;
        sideGrp.add(backLock);

        rig.hairGroup.add(sideGrp);
        if (k < 0) rig.hairSideL = sideGrp;
        else rig.hairSideR = sideGrp;
      }
    };

    const addHumanNapeCurtain = (lenScale = 1.0, spread = 1.0, animateGroup = true) => {
      const grp = new THREE.Group();
      grp.position.set(0, 0.06, -0.355 * hBZ);
      const count = 7;
      for (let i = 0; i < count; i++) {
        const u = (i / (count - 1)) * 2 - 1;
        const angle = u * 0.95 * spread;
        const x = Math.sin(angle) * (isFemaleHuman ? 0.285 : 0.295);
        const z = (1 - Math.cos(angle)) * 0.135;
        const strand = new THREE.Mesh(
          GEO.humanBackCascade,
          i % 2 === 0 ? (Math.abs(u) < 0.2 ? tipMat : mat) : mat
        );
        strand.position.set(x, 0.02 - Math.abs(u) * 0.03, z);
        strand.rotation.set(-0.10 - (1 - Math.abs(u)) * 0.04, angle * 0.45, u * 0.08);
        strand.scale.set(1.18, lenScale * (1.0 - Math.abs(u) * 0.10), 0.88);
        strand.castShadow = true;
        grp.add(strand);
      }
      rig.hairGroup.add(grp);
      if (animateGroup) rig.hairTailBack = grp;
      return grp;
    };

    const addHumanBackShortNape = () => {
      for (let i = -2; i <= 2; i++) {
        const u = i / 2;
        const yRoot = -0.02;
        const angle = u * 0.62;
        const rx = isFemaleHuman ? 0.35 : 0.36;
        const rz = isFemaleHuman ? 0.39 : 0.40;
        const flick = new THREE.Mesh(GEO.humanForeheadLock, mat);
        flick.position.set(Math.sin(angle) * rx * 0.72, yRoot + 0.03, -Math.cos(angle) * rz);
        flick.rotation.set(0.0, Math.PI + angle, u * 0.08);
        flick.scale.set(1.36, 0.78, 0.78);
        flick.castShadow = true;
        rig.hairGroup.add(flick);
      }
    };

    // --- Assemble Every Human Hairstyle with Lush UE5 Layered Strands ---
    if (hairId === 'spiky') {
      addHumanCrownLayers(1.08, false);
      addBackCap(0.96);
      addHumanBackShortNape();
      addHumanBangsFan('spiky', 0.88);
      addHumanTempleLocks(0.58, 0.06);
      if (!isDomeHat) {
        const crownMul = hasCapHat ? 0.78 : 1.0;
        const crestGrp = new THREE.Group();
        crestGrp.position.set(0, 0.34, 0.0);
        const spikes: [number, number, number, number, number, number, number][] = [
          [0, 0.11, 0.14, 0.65, 0, 0, 1.15],
          [-0.12, 0.09, 0.15, 0.58, -0.2, 0.45, 1.04],
          [0.12, 0.09, 0.15, 0.58, 0.2, -0.45, 1.04],
          [0, 0.12, -0.02, -0.14, 0, 0.1, 1.12],
          [-0.18, 0.06, -0.05, 0.05, -0.35, 0.62, 0.96],
          [0.18, 0.06, -0.05, 0.05, 0.35, -0.62, 0.96],
          [-0.08, 0.07, -0.20, -0.58, -0.25, 0.22, 0.98],
          [0.08, 0.07, -0.20, -0.58, 0.25, -0.22, 0.98],
          [0, 0.06, -0.28, -0.82, 0, 0, 1.0],
        ];
        for (let i = 0; i < spikes.length; i++) {
          const [sx, sy, sz, rx, ry, rz, sc] = spikes[i];
          const spk = new THREE.Mesh(GEO.hairSpike, i % 3 === 0 ? tipMat : i % 2 === 0 ? mat : shade);
          spk.position.set(sx, sy * crownMul, sz);
          spk.rotation.set(rx, ry, rz);
          spk.scale.set(1.08 * sc, 1.06 * sc * crownMul, 0.92 * sc);
          spk.castShadow = true;
          crestGrp.add(spk);
        }
        rig.hairGroup.add(crestGrp);
        rig.hairCrest = crestGrp;
      }
    } else if (hairId === 'quiff') {
      addHumanCrownLayers(1.12, true);
      addBackCap(0.95);
      addHumanBackShortNape();
      addHumanBangsFan('swept_r', 0.80);
      addHumanTempleLocks(0.56, 0.05);
      if (!isDomeHat) {
        const crestGrp = new THREE.Group();
        crestGrp.position.set(0.01, 0.36, 0.16);
        for (let i = -2; i <= 2; i++) {
          const qWave = new THREE.Mesh(GEO.humanCrownSweep, i === 0 ? tipMat : i % 2 === 0 ? mat : shade);
          qWave.position.set(i * 0.055, 0.035 - Math.abs(i) * 0.012, 0.04);
          qWave.rotation.set(0.32 - Math.abs(i) * 0.04, 0.24 - i * 0.08, -0.14 + i * 0.05);
          qWave.scale.set(0.94, 1.08, 0.88);
          qWave.castShadow = true;
          crestGrp.add(qWave);
        }
        rig.hairGroup.add(crestGrp);
        rig.hairCrest = crestGrp;
      }
    } else if (hairId === 'curtains') {
      addHumanCrownLayers(1.05, true);
      addBackCap(0.98);
      addHumanBackShortNape();
      addHumanBangsFan('curtain', 1.02);
      addHumanTempleLocks(0.82, 0.14);
    } else if (hairId === 'tousled') {
      addHumanCrownLayers(1.14, false);
      addBackCap(0.97);
      addHumanBackShortNape();
      addAhogeWisp(0.02, 0.28, 0.95);
      addHumanBangsFan('airy', 0.86);
      addHumanTempleLocks(0.68, 0.09);
      if (!isDomeHat) {
        const crestGrp = new THREE.Group();
        crestGrp.position.set(0, 0.34, 0.0);
        const curls = 9;
        for (let i = 0; i < curls; i++) {
          const a = (i / curls) * Math.PI * 2;
          const r = 0.12 + (i % 2) * 0.08;
          const puff = new THREE.Mesh(GEO.hairSpike, i % 3 === 0 ? tipMat : i % 2 === 0 ? mat : shade);
          puff.position.set(Math.sin(a) * r, 0.06 + (i % 2) * 0.025, Math.cos(a) * r * 0.96);
          puff.rotation.set(Math.cos(a) * 0.72, a, -Math.sin(a) * 0.72);
          puff.scale.set(1.12, 0.92, 0.94);
          puff.castShadow = true;
          crestGrp.add(puff);
        }
        rig.hairGroup.add(crestGrp);
        rig.hairCrest = crestGrp;
      }
    } else if (hairId === 'undercut') {
      addHumanCrownLayers(1.06, true);
      addBackCap(0.96);
      addHumanBangsFan('swept_l', 0.84);
      addHumanTempleLocks(0.76, 0.10);
      addHumanNapeCurtain(0.56, 0.78, true);
      rig.hairBackAmp = 0.55;
    } else if (hairId === 'pomp') {
      addHumanCrownLayers(1.12, false);
      addBackCap(0.96);
      addHumanBackShortNape();
      addHumanTempleLocks(0.55, 0.04);
      if (!isDomeHat) {
        const crestGrp = new THREE.Group();
        crestGrp.position.set(0, 0.35, 0.14);
        for (let i = -3; i <= 3; i++) {
          const roll = new THREE.Mesh(GEO.humanCrownSweep, i === 0 ? tipMat : i % 2 === 0 ? mat : shade);
          roll.position.set(i * 0.042, 0.065 - Math.abs(i) * 0.01, -0.02);
          roll.rotation.set(0.46, -i * 0.08, i * 0.04);
          roll.scale.set(0.96, 1.15, 0.96);
          roll.castShadow = true;
          crestGrp.add(roll);
        }
        rig.hairGroup.add(crestGrp);
        rig.hairCrest = crestGrp;
      }
    } else if (hairId === 'bob') {
      addHumanCrownLayers(1.04, true);
      addBackCap(1.04);
      addHumanBangsFan('straight', 0.84);
      addHumanTempleLocks(0.92, 0.24);
      addHumanNapeCurtain(0.64, 1.05, true);
      rig.hairBackAmp = 0.42;
    } else if (hairId === 'twintails') {
      addHumanCrownLayers(1.02, true);
      addBackCap(0.98);
      addHumanBangsFan('soft_part', 0.84);
      addHumanTempleLocks(0.76, 0.12);
      addAhogeWisp(0.02, 0.38, 0.86);
      for (const k of [-1, 1] as const) {
        const xTie = sampleHumanHeadSurfaceX(0.16, -0.08, isFemaleHuman) + 0.018;
        const band = new THREE.Mesh(GEO.hairBand, bandMat);
        band.position.set(k * xTie, 0.17, -0.08);
        band.rotation.y = (k * Math.PI) / 2;
        band.scale.setScalar(0.94);
        rig.hairGroup.add(band);

        const tailGrp = new THREE.Group();
        tailGrp.position.set(k * (xTie + 0.018), 0.17, -0.08);
        for (let s = 0; s < 3; s++) {
          const strand = new THREE.Mesh(GEO.humanBackCascade, s === 0 ? mat : s === 1 ? shade : tipMat);
          strand.position.set(k * (0.04 + s * 0.028), -0.02 - s * 0.02, -s * 0.025);
          strand.rotation.set(0.08 + s * 0.08, k * (0.25 + s * 0.35), k * (0.34 - s * 0.08));
          strand.scale.set(0.96 - s * 0.14, 1.02 + s * 0.08, 0.92);
          strand.castShadow = true;
          tailGrp.add(strand);
        }
        rig.hairGroup.add(tailGrp);
        if (k < 0) rig.hairTailL = tailGrp;
        else rig.hairTailR = tailGrp;
      }
    } else if (hairId === 'ponytail') {
      addHumanCrownLayers(1.02, true);
      addBackCap(0.98);
      addHumanBangsFan('airy', 0.84);
      addHumanTempleLocks(0.74, 0.10);
      const band = new THREE.Mesh(GEO.hairBand, bandMat);
      band.position.set(0, 0.22, -0.375);
      band.rotation.x = 0.44;
      band.scale.setScalar(0.98);
      rig.hairGroup.add(band);

      const tailGrp = new THREE.Group();
      tailGrp.position.set(0, 0.22, -0.385);
      for (let s = -2; s <= 2; s++) {
        const strand = new THREE.Mesh(GEO.humanBackCascade, s === 0 ? tipMat : Math.abs(s) === 1 ? mat : shade);
        strand.position.set(s * 0.04, 0.01, -0.02 - Math.abs(s) * 0.01);
        strand.rotation.set(-0.28 + Math.abs(s) * 0.04, s * 0.22, s * 0.08);
        strand.scale.set(0.98 - Math.abs(s) * 0.08, 1.08 - Math.abs(s) * 0.06, 0.96);
        strand.castShadow = true;
        tailGrp.add(strand);
      }
      rig.hairGroup.add(tailGrp);
      rig.hairTailBack = tailGrp;
    } else if (hairId === 'long_wavy') {
      addHumanCrownLayers(1.04, true);
      addBackCap(1.06);
      addHumanBangsFan('curtain', 0.94);
      addHumanTempleLocks(1.16, 0.10);
      addHumanNapeCurtain(1.18, 1.12, true);
    } else if (hairId === 'space_buns') {
      addHumanCrownLayers(1.02, true);
      addBackCap(0.98);
      addHumanBangsFan('soft_part', 0.84);
      addHumanTempleLocks(0.78, 0.11);
      for (const k of [-1, 1] as const) {
        const bunGrp = new THREE.Group();
        bunGrp.position.set(k * (isDomeHat ? 0.36 : 0.29), isDomeHat ? 0.22 : 0.37, -0.11);
        const bun = new THREE.Mesh(GEO.hairCurl, mat);
        bun.scale.set(1.10, 1.05, 1.06);
        bun.castShadow = true;
        bunGrp.add(bun);
        const swirl = new THREE.Mesh(GEO.hairSpiral, shade);
        swirl.position.set(0, 0.055, 0);
        swirl.rotation.x = Math.PI * 0.42;
        swirl.scale.set(0.68, 0.34, 0.68);
        bunGrp.add(swirl);
        const wrap = new THREE.Mesh(GEO.hairBand, bandMat);
        wrap.position.set(-k * 0.02, -0.055, 0);
        wrap.rotation.set(Math.PI / 2, k * 0.35, 0);
        wrap.scale.setScalar(1.18);
        bunGrp.add(wrap);
        rig.hairGroup.add(bunGrp);
        if (k < 0) rig.hairBunL = bunGrp;
        else rig.hairBunR = bunGrp;
      }
    } else if (hairId === 'braids') {
      addHumanCrownLayers(1.02, true);
      addBackCap(0.98);
      addHumanBangsFan('soft_part', 0.84);
      rig.hairTailAmp = 0.78;
      for (const k of [-1, 1] as const) {
        const xRoot = sampleHumanHeadSurfaceX(0.08, 0.04, isFemaleHuman) + 0.018;
        const braidGrp = new THREE.Group();
        braidGrp.position.set(k * xRoot, 0.08, 0.04);
        const plaitA = new THREE.Mesh(GEO.hairPlaitBraid, mat);
        plaitA.rotation.set(0.08, 0, k * 0.12);
        plaitA.scale.set(1.02, 1.12, 1.0);
        plaitA.castShadow = true;
        braidGrp.add(plaitA);
        const plaitB = new THREE.Mesh(GEO.hairPlaitBraid, shade);
        plaitB.rotation.set(0.08, Math.PI * 0.65, k * 0.12);
        plaitB.scale.set(0.96, 1.10, 0.96);
        braidGrp.add(plaitB);
        const tie = new THREE.Mesh(GEO.hairBand, bandMat);
        tie.position.set(k * 0.058, -0.39, 0.04);
        tie.rotation.x = Math.PI / 2;
        tie.scale.setScalar(0.55);
        braidGrp.add(tie);
        const tip = new THREE.Mesh(GEO.hairWisp, tipMat);
        tip.position.set(k * 0.062, -0.44, 0.045);
        tip.scale.set(1.05, 0.72, 1.0);
        braidGrp.add(tip);
        rig.hairGroup.add(braidGrp);
        if (k < 0) rig.hairTailL = braidGrp;
        else rig.hairTailR = braidGrp;
      }
    } else if (hairId === 'hime') {
      addHumanCrownLayers(1.04, false);
      addBackCap(1.06);
      addHumanBangsFan('straight', 0.86);
      addHumanTempleLocks(0.92, 0.04);
      addHumanNapeCurtain(1.26, 1.12, true);
      rig.hairBackAmp = 0.82;
    } else if (hairId === 'pixie_curl') {
      addHumanCrownLayers(1.04, true);
      addBackCap(0.96);
      addHumanBackShortNape();
      addHumanBangsFan('swept_l', 0.84);
      addHumanTempleLocks(0.62, 0.12);
      addAhogeWisp(0.02, 0.22, 0.85);
    } else if (hairId === 'fluffy_afro') {
      addCrownCap(-0.02);
      const ringCount = 12;
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        if (Math.cos(a) > 0.42) continue;
        const ringlet = new THREE.Mesh(GEO.hairCurlRinglet, i % 2 === 0 ? mat : shade);
        ringlet.position.set(Math.sin(a) * 0.355, 0.22, Math.cos(a) * 0.34 - 0.04);
        ringlet.rotation.set(0.12, a, 0);
        ringlet.scale.set(1.18, 1.15, 1.18);
        ringlet.castShadow = true;
        rig.hairGroup.add(ringlet);
      }
      if (!isDomeHat) {
        const crestGrp = new THREE.Group();
        crestGrp.position.set(0, 0.34, -0.02);
        const topCount = 8;
        for (let i = 0; i < topCount; i++) {
          const a = (i / topCount) * Math.PI * 2 + 0.35;
          const puff = new THREE.Mesh(GEO.hairCurl, i % 3 === 0 ? tipMat : i % 2 === 0 ? shade : mat);
          puff.position.set(Math.sin(a) * 0.21, hasCapHat ? 0.0 : 0.04, Math.cos(a) * 0.20 - 0.01);
          puff.scale.setScalar(hasCapHat ? 0.90 : 1.08);
          puff.castShadow = true;
          crestGrp.add(puff);
        }
        rig.hairGroup.add(crestGrp);
        rig.hairCrest = crestGrp;
      }
    } else if (hairId === 'prince_part') {
      addHumanCrownLayers(1.06, true);
      addBackCap(1.0);
      addHumanBackShortNape();
      addHumanBangsFan('swept_r', 0.94);
      addHumanTempleLocks(0.76, 0.10);
    } else if (hairId === 'twin_drills') {
      addHumanCrownLayers(1.02, true);
      addBackCap(0.98);
      addHumanBangsFan('curtain', 0.86);
      addHumanTempleLocks(0.68, 0.10);
      for (const k of [-1, 1] as const) {
        const xTie = sampleHumanHeadSurfaceX(0.16, -0.06, isFemaleHuman) + 0.02;
        const band = new THREE.Mesh(GEO.hairBand, bandMat);
        band.position.set(k * xTie, 0.15, -0.06);
        band.rotation.y = (k * Math.PI) / 2;
        rig.hairGroup.add(band);

        const drillGrp = new THREE.Group();
        drillGrp.position.set(k * (xTie + 0.02), 0.15, -0.06);
        const helix = new THREE.Mesh(GEO.hairSpiral, mat);
        helix.position.set(k * 0.075, -0.04, -0.01);
        helix.rotation.z = k * 0.20;
        helix.scale.set(1.12, 1.12, 1.12);
        helix.castShadow = true;
        drillGrp.add(helix);
        const innerCore = new THREE.Mesh(GEO.hairTail, shade);
        innerCore.position.set(k * 0.075, -0.20, -0.01);
        innerCore.rotation.z = k * 0.15;
        innerCore.scale.set(0.68, 0.95, 0.68);
        drillGrp.add(innerCore);
        rig.hairGroup.add(drillGrp);
        if (k < 0) rig.hairTailL = drillGrp;
        else rig.hairTailR = drillGrp;
      }
    } else if (hairId === 'messy_bun') {
      addHumanCrownLayers(1.05, true);
      addBackCap(0.98);
      addHumanBangsFan('airy', 0.86);
      addHumanTempleLocks(0.76, 0.12);
      const bunGrp = new THREE.Group();
      bunGrp.position.set(0, isDomeHat ? 0.22 : 0.37, isDomeHat ? -0.34 : -0.15);
      const bun = new THREE.Mesh(GEO.hairCurl, mat);
      bun.scale.set(1.26, 1.08, 1.14);
      bun.castShadow = true;
      bunGrp.add(bun);
      const swirl = new THREE.Mesh(GEO.hairSpiral, shade);
      swirl.position.set(0, 0.055, 0);
      swirl.rotation.x = Math.PI * 0.45;
      swirl.scale.set(0.80, 0.36, 0.80);
      bunGrp.add(swirl);
      const wrap = new THREE.Mesh(GEO.hairBand, bandMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.y = -0.05;
      wrap.scale.setScalar(1.22);
      bunGrp.add(wrap);
      rig.hairGroup.add(bunGrp);
      rig.hairTailBack = bunGrp;
      rig.hairBackAmp = 0.42;
    } else if (hairId === 'braid_crown') {
      addHumanCrownLayers(1.02, true);
      addBackCap(1.0);
      addHumanBangsFan('soft_part', 0.82);
      addHumanTempleLocks(0.76, 0.10);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const arcSeg = new THREE.Mesh(GEO.hairPlaitBraid, i % 2 === 0 ? mat : shade);
        arcSeg.position.set(Math.sin(a) * 0.34, isDomeHat ? 0.275 : 0.32, Math.cos(a) * 0.335 - 0.015);
        arcSeg.rotation.set(Math.PI / 2, -a + Math.PI / 2, 0);
        arcSeg.scale.set(0.84, 0.62, 0.84);
        rig.hairGroup.add(arcSeg);
      }
    } else if (hairId === 'glam_waves') {
      addHumanCrownLayers(1.06, true);
      addBackCap(1.06);
      addHumanBangsFan('swept_r', 0.96);
      addHumanTempleLocks(1.22, 0.08);
      addHumanNapeCurtain(1.28, 1.18, true);
      rig.hairBackAmp = 1.0;
    } else if (hairId === 'idol_ponytail') {
      addHumanCrownLayers(1.04, true);
      addBackCap(0.98);
      addHumanBangsFan('curtain', 0.88);
      addHumanTempleLocks(0.88, 0.11);
      const highBand = new THREE.Mesh(GEO.hairBand, bandMat);
      highBand.position.set(0, 0.29, -0.345);
      highBand.rotation.x = 0.52;
      highBand.scale.setScalar(1.12);
      rig.hairGroup.add(highBand);
      const cascade = new THREE.Group();
      cascade.position.set(0, 0.29, -0.355);
      for (let s = -2; s <= 2; s++) {
        const strand = new THREE.Mesh(GEO.humanBackCascade, s === 0 ? tipMat : Math.abs(s) === 1 ? mat : shade);
        strand.position.set(s * 0.045, 0.0, -0.02 - Math.abs(s) * 0.012);
        strand.rotation.set(-0.36 + Math.abs(s) * 0.04, s * 0.20, s * 0.09);
        strand.scale.set(1.06 - Math.abs(s) * 0.08, 1.24 - Math.abs(s) * 0.08, 1.0);
        strand.castShadow = true;
        cascade.add(strand);
      }
      rig.hairGroup.add(cascade);
      rig.hairTailBack = cascade;
      rig.hairTailAmp = 1.1;
    } else if (hairId === 'sleek_curtain') {
      addHumanCrownLayers(1.02, true);
      addBackCap(1.05);
      addHumanBangsFan('curtain', 1.04);
      addHumanTempleLocks(1.18, 0.04);
      addHumanNapeCurtain(1.22, 1.08, true);
    } else {
      // ribbon_halfup (default fallback)
      addHumanCrownLayers(1.04, true);
      addBackCap(1.02);
      addHumanBangsFan('soft_part', 0.88);
      addHumanTempleLocks(1.06, 0.09);
      const halfTie = new THREE.Group();
      halfTie.position.set(0, 0.16, -0.365);
      const bowCenter = new THREE.Mesh(GEO.pom, bandMat);
      bowCenter.scale.setScalar(0.62);
      halfTie.add(bowCenter);
      for (const k of [-1, 1]) {
        const loop = new THREE.Mesh(GEO.wingPetal, bandMat);
        loop.position.set(k * 0.085, 0.01, -0.02);
        loop.rotation.z = k * 0.22;
        loop.scale.set(0.66, 0.44, 0.34);
        halfTie.add(loop);
      }
      for (let s = -2; s <= 2; s++) {
        const flow = new THREE.Mesh(GEO.humanBackCascade, s === 0 ? tipMat : Math.abs(s) === 1 ? mat : shade);
        flow.position.set(s * 0.06, -0.06, -0.02);
        flow.rotation.set(-0.20, s * 0.15, s * 0.08);
        flow.scale.set(0.98, 1.12 - Math.abs(s) * 0.06, 0.90);
        flow.castShadow = true;
        halfTie.add(flow);
      }
      rig.hairGroup.add(halfTie);
      rig.hairTailBack = halfTie;
    }

    enableCharacterShadowReceiving(rig.hairGroup);
    return;
  }

  // ==================== 1. MALE / SHORT STYLED CUTS (NON-HUMAN MOCHI SPECIES) ====================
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
        s.position.set(sx * hSX, sy, sz * (sz >= 0 ? hFZ : hBZ));
        s.rotation.set(rx, 0, rz);
        s.scale.set(0.85 * bangS, 0.82, 0.72 * bangS);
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
        s.position.set(x * hSX, y - 0.32, (z - 0.02) * (z >= 0 ? hFZ : hBZ));
        s.rotation.set(rx, ry, rz);
        s.scale.set(0.95 * bangS, 1.0 * crownMul, 0.78 * bangS);
        s.castShadow = true;
        crestGrp.add(s);
      }
      rig.hairGroup.add(crestGrp);
      rig.hairCrest = crestGrp;
    }
    for (const k of [-1, 0, 1]) {
      const b = new THREE.Mesh(GEO.hairSpike, shade);
      b.position.set(k * 0.115 * hSX, 0.245, 0.33 * hFZ);
      b.rotation.set(Math.PI - 0.36, 0, -k * 0.36);
      b.scale.set(0.72 * bangS, 0.7, 0.52 * bangS);
      rig.hairGroup.add(b);
    }
    addSideLocks(0.7, 0.1);
  } else if (hairId === 'quiff') {
    addCrownCap(-0.04);
    const waveLift = isDomeHat ? 0.05 : hasCapHat ? 0.02 : 0;
    const crestGrp = new THREE.Group();
    crestGrp.position.set(0, 0.32, 0.22 * hFZ);
    const swoop = new THREE.Mesh(GEO.hairLock, mat);
    swoop.position.set(0.05 * hSX, 0.37 - waveLift - 0.32, 0.02);
    swoop.rotation.set(0.55, 0.15, 1.15);
    swoop.scale.set((isDomeHat ? 0.95 : 1.18) * bangS, isDomeHat ? 1.08 : 1.36, (isDomeHat ? 0.88 : 1.02) * bangS);
    swoop.castShadow = true;
    crestGrp.add(swoop);

    const crest = new THREE.Mesh(GEO.hairCurl, mat);
    crest.position.set(-0.07 * hSX, 0.36 - waveLift - 0.32, 0.01);
    crest.scale.set(1.05 * bangS, isDomeHat ? 0.62 : 0.78, 0.95 * bangS);
    crestGrp.add(crest);
    rig.hairGroup.add(crestGrp);
    if (!isDomeHat) rig.hairCrest = crestGrp;

    const bangTip = new THREE.Mesh(GEO.hairSpike, shade);
    bangTip.position.set(0.17 * hSX, 0.245, 0.325 * hFZ);
    bangTip.rotation.set(Math.PI - 0.42, 0, -0.78);
    bangTip.scale.set(0.72 * bangS, 0.75, 0.5 * bangS);
    rig.hairGroup.add(bangTip);

    addSideLocks(0.68, 0.08);
  } else if (hairId === 'curtains') {
    addCrownCap(-0.04);
    addBackCap(0.95);
    addPartedBangs(0.15, 0.96);
    for (const k of [-1, 1]) {
      const cheek = new THREE.Mesh(GEO.hairSpike, shade);
      cheek.position.set(k * 0.31 * hSX, 0.18, 0.22 * hFZ);
      cheek.rotation.set(2.85, 0, k * 0.32);
      cheek.scale.set(0.78 * bangS, 0.85, 0.58 * bangS);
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
      puff.position.set(px * hSX, py - 0.32 + (i % 2 === 0 ? 0.06 : 0), pz * (pz >= 0 ? hFZ : hBZ));
      puff.rotation.set(i % 2 === 0 ? 0.35 : 0, i * 0.7, i % 2 === 0 ? (px < 0 ? 0.32 : -0.32) : 0);
      puff.scale.setScalar(ps * (i % 2 === 0 ? 0.92 : 0.96) * (isHuman ? 0.88 : 1.0));
      puff.castShadow = true;
      crestGrp.add(puff);
    }
    rig.hairGroup.add(crestGrp);
    if (!isDomeHat) rig.hairCrest = crestGrp;

    for (const k of [-1, 0, 1]) {
      const wisp = new THREE.Mesh(GEO.hairSpike, mat);
      wisp.position.set(k * 0.105 * hSX, 0.245, 0.33 * hFZ);
      wisp.rotation.set(Math.PI - 0.36, 0, -k * 0.3);
      wisp.scale.set(0.65 * bangS, 0.64, 0.46 * bangS);
      rig.hairGroup.add(wisp);
    }
  } else if (hairId === 'undercut') {
    addCrownCap(-0.04);
    const layerCount = 6;
    for (let i = 0; i < layerCount; i++) {
      const a = (i / layerCount) * Math.PI * 2;
      if (isDomeHat && Math.abs(Math.cos(a)) > 0.3) continue;
      const topLayer = new THREE.Mesh(GEO.hairSpike, i % 2 === 0 ? mat : shade);
      topLayer.position.set(Math.sin(a) * 0.22 * hSX, isDomeHat ? 0.31 : 0.38, Math.cos(a) * 0.2 * hFZ);
      topLayer.rotation.set(Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55);
      topLayer.scale.set(0.9 * bangS, isDomeHat ? 0.72 : 0.92, 0.7 * bangS);
      rig.hairGroup.add(topLayer);
    }
    addSideLocks(1.05, 0.12);
    const napeTail = new THREE.Group();
    napeTail.position.set(0, 0.04, -0.37 * hBZ);
    for (const k of [-1, 0, 1]) {
      const flick = new THREE.Mesh(GEO.hairSpike, shade);
      flick.position.set(k * 0.12 * hSX, -0.06, -0.05);
      flick.rotation.set(-2.3, 0, k * 0.25);
      flick.scale.set(0.85 * bangS, 1.1, 0.62);
      napeTail.add(flick);
    }
    rig.hairGroup.add(napeTail);
    rig.hairTailBack = napeTail;
    rig.hairBackAmp = 0.62;
  } else if (hairId === 'pomp') {
    addCrownCap(-0.04);
    const pompScale = (isDomeHat ? 0.72 : hasCapHat ? 0.85 : 1.0) * (isHuman ? 0.88 : 1.0);
    const crestGrp = new THREE.Group();
    crestGrp.position.set(0, 0.34, 0.18 * hFZ);
    const roll = new THREE.Mesh(GEO.hairLock, mat);
    roll.position.set(0, (isDomeHat ? 0.35 : 0.4) - 0.34, (isDomeHat ? 0.26 : 0.19) * hFZ - 0.18 * hFZ);
    roll.rotation.set(0.45, 0, Math.PI / 2);
    roll.scale.set(1.32 * pompScale, 1.28 * bangS, 1.32 * pompScale);
    roll.castShadow = true;
    crestGrp.add(roll);

    const crestFront = new THREE.Mesh(GEO.hairCurl, mat);
    crestFront.position.set(0, (isDomeHat ? 0.34 : 0.38) - 0.34, 0.1 * hFZ);
    crestFront.scale.set(1.12 * bangS, 0.8 * pompScale, 0.95);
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
      bang.position.set(bx * hSX, 0.245, 0.33 * hFZ);
      bang.rotation.set(-0.36, bx * 0.55, -bx * 0.42);
      bang.scale.set(0.9 * bangS, 0.72, 0.64 * bangS);
      rig.hairGroup.add(bang);
    }
    // Sculpted layered inward bob locks flanking temples/cheeks
    for (const k of [-1, 1]) {
      const sideGrp = new THREE.Group();
      sideGrp.position.set(k * 0.382 * hSX, 0.15, 0.02);
      const bobTail = new THREE.Mesh(GEO.hairTail, mat);
      bobTail.position.set(0, -0.14, 0);
      bobTail.rotation.set(0.12, 0, -k * 0.2);
      bobTail.scale.set(1.02 * bangS, 0.68, 1.05 * bangS);
      bobTail.castShadow = true;
      sideGrp.add(bobTail);

      const bobInward = new THREE.Mesh(GEO.hairWisp, shade);
      bobInward.position.set(-k * 0.038 * hSX, -0.17, 0.042);
      bobInward.rotation.set(0.18, k * 0.12, -k * 0.24);
      bobInward.scale.set(1.15 * bangS, 1.05, 0.95);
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
      band.position.set(k * 0.385 * hSX, 0.14, -0.08 * hBZ);
      band.rotation.y = (k * Math.PI) / 2;
      band.scale.setScalar(bangS);
      rig.hairGroup.add(band);

      const tailGrp = new THREE.Group();
      tailGrp.position.set(k * 0.395 * hSX, 0.14, -0.09 * hBZ);
      const upper = new THREE.Mesh(GEO.hairTail, mat);
      upper.position.set(k * 0.1, -0.15, -0.03);
      upper.rotation.set(0.12, 0, k * 0.42);
      upper.scale.set(1.12 * bangS, 1.22, 1.06 * bangS);
      upper.castShadow = true;
      tailGrp.add(upper);

      const secondary = new THREE.Mesh(GEO.hairTail, shade);
      secondary.position.set(k * 0.16, -0.2, -0.07);
      secondary.rotation.set(0.22, k * 0.2, k * 0.28);
      secondary.scale.set(0.84 * bangS, 1.08, 0.85 * bangS);
      tailGrp.add(secondary);

      const tipRinglet = new THREE.Mesh(GEO.hairCurlRinglet, tipMat);
      tipRinglet.position.set(k * 0.14, -0.16, 0.02);
      tipRinglet.rotation.z = k * 0.32;
      tipRinglet.scale.set(1.05 * bangS, 1.35, 1.05 * bangS);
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
      bang.position.set(bx * hSX, 0.245, 0.33 * hFZ);
      bang.rotation.set(-0.36, bx * 0.42, -bx * 0.36);
      bang.scale.set(0.88 * bangS, 0.7, 0.64 * bangS);
      rig.hairGroup.add(bang);
    }
    addSideLocks(0.82, 0.1);

    const band = new THREE.Mesh(GEO.hairBand, bandMat);
    band.position.set(0, 0.24, -0.385 * hBZ);
    band.rotation.x = 0.4;
    band.scale.setScalar(bangS);
    rig.hairGroup.add(band);

    const tailGrp = new THREE.Group();
    tailGrp.position.set(0, 0.24, -0.39 * hBZ);
    const tailMain = new THREE.Mesh(GEO.hairTail, mat);
    tailMain.position.set(0, -0.2, -0.13);
    tailMain.rotation.x = -0.54;
    tailMain.scale.set(1.24 * bangS, 1.32, 1.15 * bangS);
    tailMain.castShadow = true;
    tailGrp.add(tailMain);

    const tailUnder = new THREE.Mesh(GEO.hairTail, shade);
    tailUnder.position.set(0, -0.24, -0.17);
    tailUnder.rotation.x = -0.44;
    tailUnder.scale.set(0.95 * bangS, 1.18, 0.92 * bangS);
    tailGrp.add(tailUnder);

    rig.hairGroup.add(tailGrp);
    rig.hairTailBack = tailGrp;
  } else if (hairId === 'long_wavy') {
    addCrownCap(-0.04);
    addBackCap(1.06);
    addPartedBangs(0.14, 0.84);
    addSideLocks(1.16, 0.1);

    const waveGrp = new THREE.Group();
    waveGrp.position.set(0, 0.04, -0.345 * hBZ);
    for (const k of [-1, 0, 1]) {
      const wave = new THREE.Mesh(GEO.hairTail, k === 0 ? mat : shade);
      wave.position.set(k * 0.18 * hSX, -0.2, -0.03);
      wave.rotation.set(-0.2, 0, k * 0.12);
      wave.scale.set(1.22 * bangS, 1.42, 0.94 * bangS);
      wave.castShadow = true;
      waveGrp.add(wave);

      const curlEnd = new THREE.Mesh(GEO.hairCurlRinglet, tipMat);
      curlEnd.position.set(k * 0.2 * hSX, -0.28, -0.04);
      curlEnd.rotation.set(-0.18, k * 0.4, k * 0.1);
      curlEnd.scale.set(1.12 * bangS, 1.24, 1.12 * bangS);
      waveGrp.add(curlEnd);
    }
    rig.hairGroup.add(waveGrp);
    rig.hairTailBack = waveGrp;
  } else if (hairId === 'space_buns') {
    addCrownCap(-0.04);
    addPartedBangs(0.14, 0.78);
    const bunX = (isDomeHat ? 0.4 : 0.34) * hSX;
    const bunY = isDomeHat ? 0.22 : 0.35;
    const bunS = (isDomeHat ? 0.98 : 1.15) * (isHuman ? 0.9 : 1.0);
    for (const k of [-1, 1]) {
      const bunGrp = new THREE.Group();
      bunGrp.position.set(k * bunX, bunY, -0.14 * hBZ);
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
      braidGrp.position.set(k * 0.392 * hSX, 0.06, 0.02);

      const plaitA = new THREE.Mesh(GEO.hairPlaitBraid, mat);
      plaitA.position.set(k * 0.02, 0, 0.01);
      plaitA.rotation.set(0.08, 0, k * 0.12);
      plaitA.scale.set(1.08 * bangS, 1.08, 1.05 * bangS);
      plaitA.castShadow = true;
      braidGrp.add(plaitA);

      const plaitB = new THREE.Mesh(GEO.hairPlaitBraid, shade);
      plaitB.position.set(k * 0.025, 0, 0.012);
      plaitB.rotation.set(0.08, Math.PI * 0.65, k * 0.12);
      plaitB.scale.set(1.02 * bangS, 1.06, 1.0 * bangS);
      braidGrp.add(plaitB);

      const tie = new THREE.Mesh(GEO.hairBand, bandMat);
      tie.position.set(k * 0.062, -0.37, 0.04);
      tie.rotation.x = Math.PI / 2;
      tie.scale.setScalar(0.55 * bangS);
      braidGrp.add(tie);

      const tip = new THREE.Mesh(GEO.hairWisp, tipMat);
      tip.position.set(k * 0.065, -0.42, 0.045);
      tip.scale.set(1.05 * bangS, 0.72, 1.0 * bangS);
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
      bang.position.set(bx * hSX, 0.242, 0.33 * hFZ);
      bang.rotation.set(-0.35, bx * 0.4, -bx * 0.15);
      bang.scale.set(0.86 * bangS, 0.68, 0.62 * bangS);
      rig.hairGroup.add(bang);
    }
    for (const k of [-1, 1]) {
      const sideGrp = new THREE.Group();
      sideGrp.position.set(k * 0.382 * hSX, 0.14, 0.05 * hFZ);
      const himeLock = new THREE.Mesh(GEO.hairTail, mat);
      himeLock.position.set(0, -0.18, 0);
      himeLock.rotation.z = -k * 0.06;
      himeLock.scale.set(0.92 * bangS, 0.9, 0.76 * bangS);
      himeLock.castShadow = true;
      sideGrp.add(himeLock);
      rig.hairGroup.add(sideGrp);
      if (k < 0) rig.hairSideL = sideGrp;
      else rig.hairSideR = sideGrp;
    }
    const backVeil = new THREE.Group();
    backVeil.position.set(0, 0.04, -0.345 * hBZ);
    for (const k of [-1, 0, 1]) {
      const veil = new THREE.Mesh(GEO.hairTail, k === 0 ? mat : shade);
      veil.position.set(k * 0.19 * hSX, -0.2, -0.04);
      veil.rotation.x = -0.18;
      veil.scale.set(1.22 * bangS, 1.48, 0.78 * bangS);
      backVeil.add(veil);
    }
    rig.hairGroup.add(backVeil);
    rig.hairTailBack = backVeil;
    rig.hairBackAmp = 0.86;
  } else if (hairId === 'pixie_curl') {
    addCrownCap(-0.04);
    addAhogeWisp(0.02, 0.18, 0.95);
    const sweep = new THREE.Mesh(GEO.hairLock, mat);
    sweep.position.set(-0.06 * hSX, 0.245, 0.33 * hFZ);
    sweep.rotation.set(-0.36, -0.18, -0.75);
    sweep.scale.set(0.95 * bangS, 1.04, 0.68 * bangS);
    rig.hairGroup.add(sweep);

    for (const k of [-1, 1]) {
      const sideGrp = new THREE.Group();
      sideGrp.position.set(k * 0.382 * hSX, 0.12, 0.02);
      const earCurl = new THREE.Mesh(GEO.hairCurl, shade);
      earCurl.position.set(0, -0.08, 0);
      earCurl.scale.set(0.76 * bangS, 0.98, 0.85 * bangS);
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
      ringlet.position.set(Math.sin(a) * 0.37 * hSX, 0.24, (Math.cos(a) * 0.35 - 0.04) * hBZ);
      ringlet.rotation.set(0.12, a, 0);
      ringlet.scale.set(1.22 * bangS, 1.15, 1.22 * bangS);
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
        puff.position.set(Math.sin(a) * 0.22 * hSX, (hasCapHat ? 0.34 : 0.37) - 0.34, Math.cos(a) * 0.2 * hBZ - 0.01);
        puff.scale.setScalar((hasCapHat ? 0.92 : 1.1) * bangS);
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
    swoosh.position.set(0.08 * hSX, 0.245, 0.33 * hFZ);
    swoosh.rotation.set(-0.34, 0.22, 0.78);
    swoosh.scale.set(1.06 * bangS, 1.18, 0.74 * bangS);
    rig.hairGroup.add(swoosh);
    addSideLocks(0.86, 0.1);
  } else if (hairId === 'twin_drills') {
    addCrownCap(-0.04);
    addPartedBangs(0.14, 0.78);
    addAhogeWisp(0.0, 0.3, 0.92);
    for (const k of [-1, 1]) {
      const band = new THREE.Mesh(GEO.hairBand, bandMat);
      band.position.set(k * 0.385 * hSX, 0.14, -0.06 * hBZ);
      band.rotation.y = (k * Math.PI) / 2;
      band.scale.setScalar(bangS);
      rig.hairGroup.add(band);

      const drillGrp = new THREE.Group();
      drillGrp.position.set(k * 0.405 * hSX, 0.14, -0.06 * hBZ);

      const helix = new THREE.Mesh(GEO.hairSpiral, mat);
      helix.position.set(k * 0.09, -0.04, -0.02);
      helix.rotation.z = k * 0.22;
      helix.scale.set(1.18 * bangS, 1.12, 1.18 * bangS);
      helix.castShadow = true;
      drillGrp.add(helix);

      const innerCore = new THREE.Mesh(GEO.hairTail, shade);
      innerCore.position.set(k * 0.09, -0.2, -0.02);
      innerCore.rotation.z = k * 0.16;
      innerCore.scale.set(0.68 * bangS, 0.95, 0.68 * bangS);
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
    bunGrp.position.set(0, isDomeHat ? 0.22 : 0.38, (isDomeHat ? -0.34 : -0.14) * hBZ);
    const bun = new THREE.Mesh(GEO.hairCurl, mat);
    bun.scale.set(1.32 * bangS, 1.12 * bangS, 1.18 * bangS);
    bun.castShadow = true;
    bunGrp.add(bun);
    const swirl = new THREE.Mesh(GEO.hairSpiral, shade);
    swirl.position.set(0, 0.06, 0);
    swirl.rotation.x = Math.PI * 0.45;
    swirl.scale.set(0.82 * bangS, 0.38 * bangS, 0.82 * bangS);
    bunGrp.add(swirl);
    const wrap = new THREE.Mesh(GEO.hairBand, bandMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = -0.05;
    wrap.scale.setScalar(1.3 * bangS);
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
      const cz = Math.cos(a);
      const arcSeg = new THREE.Mesh(GEO.hairPlaitBraid, i % 2 === 0 ? mat : shade);
      arcSeg.position.set(
        Math.sin(a) * 0.345 * hSX,
        isDomeHat ? 0.275 : 0.315,
        cz * 0.325 * (cz >= 0 ? hFZ : hBZ) - 0.02
      );
      arcSeg.rotation.set(Math.PI / 2, -a + Math.PI / 2, 0);
      arcSeg.scale.set(0.86 * bangS, 0.65, 0.86 * bangS);
      rig.hairGroup.add(arcSeg);
    }
  } else if (hairId === 'glam_waves') {
    addCrownCap(-0.04);
    addBackCap(1.06);
    addAhogeWisp(0.03, 0.28, 0.92);
    const waveBang = new THREE.Mesh(GEO.hairLock, mat);
    waveBang.position.set(0.08 * hSX, 0.245, 0.33 * hFZ);
    waveBang.rotation.set(-0.34, 0.22, 0.68);
    waveBang.scale.set(1.1 * bangS, 1.18, 0.78 * bangS);
    rig.hairGroup.add(waveBang);
    addSideLocks(1.22, 0.08);
    const cascadeGrp = new THREE.Group();
    cascadeGrp.position.set(0, 0.05, -0.35 * hBZ);
    for (const k of [-1, 0, 1]) {
      const strand = new THREE.Mesh(GEO.hairTail, k === 0 ? mat : shade);
      strand.position.set(k * 0.2 * hSX, -0.22, -0.02);
      strand.rotation.set(-0.18, 0, k * 0.14);
      strand.scale.set(1.28 * bangS, 1.48, 0.96 * bangS);
      strand.castShadow = true;
      cascadeGrp.add(strand);

      const curl = new THREE.Mesh(GEO.hairCurlRinglet, tipMat);
      curl.position.set(k * 0.22 * hSX, -0.29, -0.03);
      curl.rotation.set(-0.14, k * 0.3, k * 0.12);
      curl.scale.set(1.18 * bangS, 1.32, 1.18 * bangS);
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
    highBand.position.set(0, 0.28, -0.36 * hBZ);
    highBand.rotation.x = 0.52;
    highBand.scale.setScalar(1.18 * bangS);
    rig.hairGroup.add(highBand);

    const cascade = new THREE.Group();
    cascade.position.set(0, 0.28, -0.37 * hBZ);
    const topSweep = new THREE.Mesh(GEO.hairTail, mat);
    topSweep.position.set(0, -0.22, -0.14);
    topSweep.rotation.x = -0.58;
    topSweep.scale.set(1.36 * bangS, 1.52, 1.2 * bangS);
    topSweep.castShadow = true;
    cascade.add(topSweep);

    const tipSweep = new THREE.Mesh(GEO.hairTail, tipMat);
    tipSweep.position.set(0, -0.32, -0.18);
    tipSweep.rotation.x = -0.48;
    tipSweep.scale.set(1.02 * bangS, 1.36, 0.98 * bangS);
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
    backSheet.position.set(0, 0.04, -0.35 * hBZ);
    for (const k of [-1, 0, 1]) {
      const sheet = new THREE.Mesh(GEO.hairTail, k === 0 ? mat : shade);
      sheet.position.set(k * 0.16 * hSX, -0.2, -0.03);
      sheet.rotation.x = -0.14;
      sheet.scale.set(1.22 * bangS, 1.38, 0.68 * bangS);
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
    halfTie.position.set(0, 0.18, -0.37 * hBZ);
    const bowCenter = new THREE.Mesh(GEO.pom, bandMat);
    bowCenter.scale.setScalar(0.62 * bangS);
    halfTie.add(bowCenter);
    for (const k of [-1, 1]) {
      const loop = new THREE.Mesh(GEO.wingPetal, bandMat);
      loop.position.set(k * 0.09 * hSX, 0.01, -0.02);
      loop.rotation.z = k * 0.22;
      loop.scale.set(0.68 * bangS, 0.44, 0.34);
      halfTie.add(loop);
    }
    const flowTail = new THREE.Mesh(GEO.hairTail, tipMat);
    flowTail.position.set(0, -0.22, -0.06);
    flowTail.rotation.x = -0.25;
    flowTail.scale.set(1.16 * bangS, 1.28, 0.9 * bangS);
    halfTie.add(flowTail);
    rig.hairGroup.add(halfTie);
    rig.hairTailBack = halfTie;
  }
  enableCharacterShadowReceiving(rig.hairGroup);
}

function rebuildEyewearParts(rig: MochiRig, sp: string, eyewearId: string): void {
  clearGroup(rig.eyewearGroup);
  if (!eyewearId || eyewearId === 'none') return;

  const isFrog = sp === 'frog';
  const isAxolotl = sp === 'axolotl';
  const isOwl = sp === 'owl';
  const isSlime = sp === 'slime';
  const isHuman = isHumanSpecies(sp);
  const isFemaleHuman = isFemaleHumanSpecies(sp);
  const eyY = isFrog ? 0.34 : isSlime ? -0.008 : isHuman ? -0.008 : -0.004;
  const spanX = isFrog ? 0.225 : isAxolotl ? 0.126 : isOwl ? 0.102 : isHuman ? (isFemaleHuman ? 0.106 : 0.112) : 0.112;
  const eyZ = isFrog
    ? 0.345
    : isSlime
    ? 0.395
    : isHuman
    ? sampleHumanHeadSurfaceZ(spanX, eyY, isFemaleHuman) + 0.042
    : 0.422;
  const glScale = isHuman ? 0.88 : 1.0;

  const frameMat = rig.eyewearMat;
  const tintMat = rig.eyewearTintMat;

  if (eyewearId === 'round') {
    for (const k of [-1, 1]) {
      const rim = new THREE.Mesh(GEO.glassesRim, frameMat);
      rim.position.set(k * spanX, eyY, eyZ);
      rim.rotation.y = k * 0.16;
      rim.scale.setScalar((isFrog ? 0.88 : 0.86) * glScale);
      rig.eyewearGroup.add(rim);

      const lens = new THREE.Mesh(GEO.spotDisc, STATIC_MAT.lensGlass);
      lens.position.set(k * spanX, eyY, eyZ - 0.004);
      lens.rotation.y = k * 0.16;
      lens.scale.set(1.48 * glScale, 1.48 * glScale, 0.2);
      rig.eyewearGroup.add(lens);

      const temple = new THREE.Mesh(GEO.glassesBridge, frameMat);
      temple.position.set(k * (spanX + 0.135 * glScale), eyY + 0.01, eyZ - 0.11);
      temple.rotation.y = Math.PI / 2 - k * 0.16;
      temple.scale.set(1, 2.4, 1);
      rig.eyewearGroup.add(temple);
    }
    const bridge = new THREE.Mesh(GEO.glassesBridge, frameMat);
    bridge.position.set(0, eyY + 0.012, eyZ + 0.014);
    bridge.scale.set(isFrog ? 2.4 : 0.88 * glScale, 1.0, 1.0);
    rig.eyewearGroup.add(bridge);
  } else if (eyewearId === 'monocle') {
    const rim = new THREE.Mesh(GEO.glassesRim, STATIC_MAT.frameGold);
    rim.position.set(spanX, eyY, eyZ + 0.004);
    rim.rotation.y = 0.16;
    rim.scale.setScalar((isFrog ? 0.92 : 0.9) * glScale);
    rig.eyewearGroup.add(rim);

    const lens = new THREE.Mesh(GEO.spotDisc, STATIC_MAT.lensGlass);
    lens.position.set(spanX, eyY, eyZ);
    lens.rotation.y = 0.16;
    lens.scale.set(1.52 * glScale, 1.52 * glScale, 0.2);
    rig.eyewearGroup.add(lens);

    const chain = new THREE.Mesh(GEO.glassesBridge, STATIC_MAT.frameGold);
    chain.position.set(spanX + 0.095 * glScale, eyY - 0.08, eyZ - 0.015);
    chain.rotation.z = Math.PI / 2 - 0.18;
    chain.scale.set(0.65, 2.2, 0.65);
    rig.eyewearGroup.add(chain);
  } else if (eyewearId === 'sleep_mask') {
    const mask = new THREE.Mesh(GEO.sleepMask, tintMat);
    mask.position.set(0, eyY + 0.165, eyZ - 0.045);
    mask.rotation.x = -0.38;
    mask.scale.set((isFrog ? 1.28 : 1.02) * (isHuman ? 0.84 : 1.0), 0.92, 1.0);
    rig.eyewearGroup.add(mask);

    const strap = new THREE.Mesh(GEO.headbandArch, frameMat);
    strap.position.set(0, eyY + 0.14, 0.0);
    strap.rotation.x = Math.PI / 2 - 0.25;
    strap.scale.set(isHuman ? 0.94 : 1.18, 1.08, 1.0);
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
        lens.scale.set(0.96 * glScale, 0.96 * glScale, 1.0);
        lens.rotation.z = k * 0.14;
      } else {
        lens.scale.set(0.9 * glScale, 0.9 * glScale, 1.0);
      }
      rig.eyewearGroup.add(lens);

      const browTrim = new THREE.Mesh(GEO.glassesBridge, frameMat);
      browTrim.position.set(k * spanX, eyY + 0.062 * glScale, eyZ + 0.015);
      browTrim.rotation.y = k * 0.16;
      browTrim.scale.set(2.1 * glScale, 1.0, 1.0);
      rig.eyewearGroup.add(browTrim);

      const temple = new THREE.Mesh(GEO.glassesBridge, frameMat);
      temple.position.set(k * (spanX + 0.135 * glScale), eyY + 0.02, eyZ - 0.105);
      temple.rotation.y = Math.PI / 2 - k * 0.16;
      temple.scale.set(1.2, 2.4, 1.2);
      rig.eyewearGroup.add(temple);
    }
    const bridge = new THREE.Mesh(GEO.glassesBridge, frameMat);
    bridge.position.set(0, eyY + 0.04 * glScale, eyZ + 0.02);
    bridge.scale.set(isFrog ? 2.5 : 0.96 * glScale, 1.1, 1.1);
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
  const isHuman = isHumanSpecies(sp);
  const isFemaleHuman = isFemaleHumanSpecies(sp);
  const hSX = isHuman ? (isFemaleHuman ? 0.895 : 0.925) : 1.0;
  const hFZ = isHuman ? 0.915 : 1.0;
  const yBase = (isFrog ? 0.34 : isHuman ? 0.37 : 0.36) + yLift;

  if (hairAccId === 'side_bow') {
    const grp = new THREE.Group();
    grp.position.set(-0.27 * hSX, yBase - 0.05, 0.19 * hFZ);
    grp.rotation.set(0.15, -0.45, 0.35);
    const knot = new THREE.Mesh(GEO.pom, accMat);
    knot.scale.setScalar(0.58 * (isHuman ? 0.88 : 1));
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
      pearl.position.set((-0.24 - i * 0.032) * hSX, 0.25 - i * 0.022, (0.26 - i * 0.025) * hFZ);
      pearl.scale.setScalar((0.95 - i * 0.08) * (isHuman ? 0.86 : 1));
      rig.hairAccGroup.add(pearl);
    }
  } else if (hairAccId === 'star_pins') {
    for (const [px, py, pz, sc] of [
      [0.24, 0.26, 0.24, 0.5],
      [0.29, 0.21, 0.2, 0.36],
    ] as const) {
      const star = new THREE.Mesh(GEO.starLens, accMat);
      star.position.set(px * hSX, py, pz * hFZ);
      star.rotation.y = 0.55;
      star.scale.setScalar(sc * (isHuman ? 0.86 : 1));
      rig.hairAccGroup.add(star);
    }
  } else if (hairAccId === 'tiara') {
    const arch = new THREE.Mesh(GEO.tiaraArch, goldMat);
    arch.position.set(0, yBase + 0.02, 0.18 * hFZ);
    arch.rotation.x = 0.18;
    arch.scale.set(hSX, 1, hFZ);
    rig.hairAccGroup.add(arch);
    for (const [gx, gy, sc] of [
      [0, yBase + 0.19, 0.65],
      [-0.085, yBase + 0.16, 0.45],
      [0.085, yBase + 0.16, 0.45],
    ] as const) {
      const gem = new THREE.Mesh(GEO.gemFacet, accMat);
      gem.position.set(gx * hSX, gy, 0.21 * hFZ);
      gem.scale.setScalar(sc * (isHuman ? 0.88 : 1));
      rig.hairAccGroup.add(gem);
    }
  } else if (hairAccId === 'flower_crown') {
    for (let i = -2; i <= 2; i++) {
      const ang = i * 0.42;
      const fl = new THREE.Mesh(GEO.flowerPetal, i % 2 === 0 ? accMat : whiteMat);
      fl.position.set(Math.sin(ang) * 0.31 * hSX, yBase - 0.01, Math.cos(ang) * 0.28 * hFZ);
      fl.rotation.set(0.35, ang, 0);
      fl.scale.setScalar(1.05 * (isHuman ? 0.88 : 1));
      rig.hairAccGroup.add(fl);
    }
  } else if (hairAccId === 'velvet_band') {
    const band = new THREE.Mesh(GEO.headbandArch, accMat);
    band.position.set(0, 0.08, 0.04);
    band.rotation.z = -0.05;
    band.scale.set(1.22 * hSX, 1.18, 1.15 * hFZ);
    rig.hairAccGroup.add(band);
  } else if (hairAccId === 'butterfly_clips') {
    for (const k of [-1, 1]) {
      const bGrp = new THREE.Group();
      bGrp.position.set(k * 0.27 * hSX, 0.25, 0.21 * hFZ);
      bGrp.rotation.set(0.18, k * 0.48, -k * 0.25);
      for (const wk of [-1, 1]) {
        const w = new THREE.Mesh(GEO.wingPetal, accMat);
        w.position.set(wk * 0.032, 0.01, 0);
        w.rotation.z = wk * 0.42;
        w.scale.set(0.42 * (isHuman ? 0.88 : 1), 0.36, 0.2);
        bGrp.add(w);
      }
      rig.hairAccGroup.add(bGrp);
    }
  }
}

function rebuildNeckAccParts(
  rig: MochiRig,
  neckAccId: string,
  sp: string,
  torsoLenScale = 1,
  limbThickScale = 1,
  torsoScale: [number, number, number] = [0.8, 1.02, 0.75]
): void {
  clearGroup(rig.neckAccGroup);
  if (!neckAccId || neckAccId === 'none') return;

  const isSlime = sp === 'slime';
  const isHuman = isHumanSpecies(sp);
  const isFemaleHuman = isFemaleHumanSpecies(sp);
  const [tsx, tsy, tsz] = torsoScale;
  const torsoCenterY = isSlime ? 0.38 : 0.16 * torsoLenScale;
  // Exact sculpted neck base (y_local = 0.258 human / 0.242 animal) and upper sternum (y_local = 0.195)
  const neckYLocal = isSlime ? 0.18 : isHuman ? 0.254 : 0.238;
  const neckBaseR = isSlime
    ? 0.195
    : isHuman
    ? isFemaleHuman
      ? 0.112
      : 0.142
    : 0.165;
  const yNeck = torsoCenterY + neckYLocal * tsy;
  const neckRX = neckBaseR * tsx + (isSlime ? 0.01 : 0.008);
  const neckRZ = neckBaseR * tsz + (isSlime ? 0.01 : 0.008);
  const scaleX = neckRX / 0.215;
  const scaleZ = neckRZ / 0.215;
  const matJ = rig.jewelryMat;
  void limbThickScale;

  if (neckAccId === 'pearl_necklace') {
    const count = 13;
    for (let i = 0; i < count; i++) {
      const a = -1.75 + (i / (count - 1)) * 3.5;
      const bead = new THREE.Mesh(GEO.pearlBead, STATIC_MAT.white);
      bead.position.set(
        Math.sin(a) * (neckRX + 0.005),
        yNeck - Math.cos(a) * (isSlime ? 0.022 : 0.018),
        Math.cos(a) * (neckRZ + 0.006)
      );
      bead.scale.setScalar(isSlime ? 0.72 : 0.44);
      rig.neckAccGroup.add(bead);
    }
  } else if (neckAccId === 'ribbon_choker' || neckAccId === 'gold_chain') {
    const band = new THREE.Mesh(
      GEO.chokerBand,
      neckAccId === 'gold_chain' ? STATIC_MAT.frameGold : matJ
    );
    band.position.set(0, yNeck, 0.003);
    band.rotation.x = Math.PI / 2 + 0.08;
    band.scale.set(scaleX, scaleZ, neckAccId === 'gold_chain' ? 0.56 : 0.72);
    rig.neckAccGroup.add(band);

    const clasp = new THREE.Mesh(
      neckAccId === 'gold_chain' ? GEO.pearlBead : GEO.gemFacet,
      neckAccId === 'gold_chain' ? STATIC_MAT.frameGold : STATIC_MAT.white
    );
    clasp.position.set(0, yNeck - 0.016, neckRZ + 0.012);
    clasp.scale.setScalar(isSlime ? 0.56 : 0.36);
    rig.neckAccGroup.add(clasp);
  } else if (neckAccId === 'gem_pendant' || neckAccId === 'heart_locket') {
    const chain = new THREE.Mesh(GEO.chokerBand, STATIC_MAT.frameGold);
    chain.position.set(0, yNeck + 0.002, 0.003);
    chain.rotation.x = Math.PI / 2 + 0.14;
    chain.scale.set(scaleX, scaleZ, 0.44);
    rig.neckAccGroup.add(chain);

    const charmYLocal = isSlime ? 0.12 : 0.192;
    const charmR = isSlime
      ? 0.21
      : isHuman
      ? isFemaleHuman
        ? 0.206
        : 0.248
      : 0.228;
    const charm = new THREE.Mesh(
      neckAccId === 'heart_locket' ? GEO.heartLens : GEO.gemFacet,
      matJ
    );
    charm.position.set(0, torsoCenterY + charmYLocal * tsy, charmR * tsz + 0.016);
    charm.scale.setScalar((neckAccId === 'heart_locket' ? 0.42 : 0.5) * (isSlime ? 1 : 0.78));
    rig.neckAccGroup.add(charm);
  }
}

function applyFabricToMat(
  mat: THREE.MeshPhysicalMaterial,
  kind: FabricKind,
  outPattern = 'solid',
  bumpScale = 0.01,
  finishOverride = 'auto',
  patternScale = 1
): void {
  const effectiveKind: FabricKind =
    finishOverride === 'denim'
      ? 'denim'
      : finishOverride === 'knit'
      ? 'knit'
      : finishOverride === 'leather'
      ? 'leather'
      : finishOverride === 'velvet' || finishOverride === 'silk'
      ? 'brocade'
      : kind;
  const fm = getPatternedFabricMaps(effectiveKind, outPattern);
  const changed = mat.map !== fm.map || mat.bumpMap !== fm.bumpMap;
  mat.map = fm.map;
  mat.bumpMap = fm.bumpMap;
  const rep = Math.max(1, Math.min(4, Math.round(patternScale * 2)));
  if (fm.map && outPattern !== 'solid') {
    fm.map.repeat.set(rep, rep);
  }
  mat.bumpScale = finishOverride === 'silk' || finishOverride === 'metallic' ? bumpScale * 0.35 : bumpScale;
  if (finishOverride === 'silk') {
    mat.roughness = 0.24;
    mat.metalness = 0.12;
    mat.clearcoat = 0.42;
    mat.clearcoatRoughness = 0.20;
    mat.sheen = 0.85;
    mat.sheenRoughness = 0.28;
  } else if (finishOverride === 'velvet') {
    mat.roughness = 0.78;
    mat.metalness = 0.02;
    mat.clearcoat = 0.0;
    mat.sheen = 0.95;
    mat.sheenRoughness = 0.52;
  } else if (finishOverride === 'metallic') {
    mat.roughness = 0.22;
    mat.metalness = 0.78;
    mat.clearcoat = 0.55;
    mat.clearcoatRoughness = 0.16;
    mat.sheen = 0.25;
  } else if (effectiveKind === 'leather') {
    mat.roughness = 0.36;
    mat.metalness = 0.1;
    mat.clearcoat = 0.34;
    mat.clearcoatRoughness = 0.24;
    mat.sheen = 0.14;
  } else if (effectiveKind === 'brocade') {
    mat.roughness = 0.42;
    mat.metalness = 0.06;
    mat.clearcoat = 0.14;
    mat.clearcoatRoughness = 0.32;
    mat.sheen = 0.62;
    mat.sheenRoughness = 0.42;
  } else if (effectiveKind === 'knit' || effectiveKind === 'fleece') {
    mat.roughness = 0.72;
    mat.metalness = 0.01;
    mat.clearcoat = 0;
    mat.sheen = 0.58;
    mat.sheenRoughness = 0.68;
  } else {
    mat.roughness = effectiveKind === 'denim' ? 0.68 : 0.56;
    mat.metalness = 0.02;
    mat.clearcoat = 0;
    mat.sheen = 0.34;
    mat.sheenRoughness = 0.58;
  }
  if (changed) mat.needsUpdate = true;
}

interface CustomOutfitTuning {
  fabricFinish?: string;
  hemScale?: number;
  flareScale?: number;
  patternScale?: number;
  neckline?: string;
  sleeveCut?: string;
}

function rebuildOutfitParts(
  rig: MochiRig,
  top: string,
  bottom: string,
  layer: string,
  shoes: string,
  outPattern: string,
  sp: string,
  isSlime: boolean,
  bodyType: BodyTypeId = 'balanced',
  tuning: CustomOutfitTuning = {}
): void {
  const isHuman = isHumanSpecies(sp);
  const isMaleHuman = isMaleHumanSpecies(sp);
  const isFemaleHuman = isFemaleHumanSpecies(sp);
  const prof = computeRigProportions(sp, bodyType);
  clearGroup(rig.outfitGroup);
  clearGroup(rig.outfitLowerGroup);
  clearGroup(rig.leftShoeGroup);
  clearGroup(rig.rightShoeGroup);
  clearGroup(rig.leftSleeveGroup);
  clearGroup(rig.rightSleeveGroup);
  clearGroup(rig.leftForearmSleeveGroup);
  clearGroup(rig.rightForearmSleeveGroup);
  clearGroup(rig.leftLegGarmentGroup);
  clearGroup(rig.rightLegGarmentGroup);
  clearGroup(rig.leftCalfGarmentGroup);
  clearGroup(rig.rightCalfGarmentGroup);
  rig.outfitCapeMesh = undefined;
  rig.outfitTailMesh = undefined;
  rig.outfitWingL = undefined;
  rig.outfitWingR = undefined;

  const finishOverride = tuning.fabricFinish || 'auto';
  const hemScale = THREE.MathUtils.clamp(tuning.hemScale ?? 1.0, 0.45, 1.05);
  const flareScale = THREE.MathUtils.clamp(tuning.flareScale ?? 1.0, 0.72, 1.45);
  const patternScale = THREE.MathUtils.clamp(tuning.patternScale ?? 1.0, 0.5, 2.0);
  const necklineOv = tuning.neckline || 'auto';
  const sleeveOv = tuning.sleeveCut || 'auto';

  const hasLongSleeves =
    sleeveOv === 'long' ||
    sleeveOv === 'bell' ||
    (sleeveOv === 'auto' &&
      (top === 'hoodie' ||
        top === 'cardigan' ||
        top === 'blazer' ||
        top === 'tailcoat_top' ||
        top === 'varsity' ||
        top === 'leather_jacket' ||
        top === 'bomber_crop' ||
        top === 'peacoat' ||
        top === 'trench_top' ||
        top === 'chef_coat' ||
        top === 'tunic' ||
        top === 'mage_robe_top' ||
        top === 'hanfu_top' ||
        top === 'kimono_top' ||
        top === 'blouse' ||
        top === 'sailor_top' ||
        top === 'parka' ||
        top === 'velvet_jacket' ||
        top === 'popstar_crop'));

  const armMat =
    top === 'varsity'
      ? rig.outfitMat2
      : top === 'sailor_top' || top === 'chef_coat'
      ? STATIC_MAT.white
      : hasLongSleeves
      ? rig.outfitMat1
      : rig.mainMat;
  // Bare sculpted arms & hands stay in mainMat; tailored 3D sleeve shells wrap over them cleanly!
  rig.leftArm.material = rig.mainMat;
  rig.rightArm.material = rig.mainMat;
  rig.leftForearm.material = rig.mainMat;
  rig.rightForearm.material = rig.mainMat;

  const baseArmX = isMaleHuman
    ? hasLongSleeves
      ? 0.238
      : 0.228
    : isFemaleHuman
    ? hasLongSleeves
      ? 0.188
      : 0.18
    : hasLongSleeves
    ? 0.204
    : 0.194;
  const armX = baseArmX * prof.shoulderX;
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
    bottom === 'wide_cargo' ||
    bottom === 'high_waist_flare';
  const hasSkirt =
    bottom === 'pleated_skirt' ||
    bottom === 'flared_skirt' ||
    bottom === 'petal_skirt' ||
    bottom === 'hakama' ||
    bottom === 'sequin_mini' ||
    bottom === 'tulle_gown' ||
    bottom === 'floor_ballgown' ||
    bottom === 'mermaid_gown' ||
    bottom === 'column_maxi' ||
    bottom === 'pleated_maxi' ||
    bottom === 'hanfu_robe' ||
    bottom === 'trench_coat_hem';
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
    topFabric === 'knit' || topFabric === 'fleece' ? 0.013 : 0.009,
    finishOverride,
    patternScale
  );
  applyFabricToMat(
    rig.outfitMat2,
    bottom !== 'none' ? bottomFabric : layer === 'scarf' ? 'knit' : 'cotton',
    outPattern,
    bottomFabric === 'denim' ? 0.012 : 0.009,
    finishOverride,
    patternScale
  );
  applyFabricToMat(rig.outfitMat3, trimFabric, 'solid', trimFabric === 'leather' ? 0.011 : 0.008);
  applyFabricToMat(rig.outfitSoftMat, softFabric, 'solid', 0.01);

  const topOutScaleX = (isSlime ? 1.18 : isMaleHuman ? 0.85 : isFemaleHuman ? 0.78 : 0.76) * prof.torsoX;
  const topOutScaleY = (isSlime ? 0.96 : isHuman ? 1.04 : 1.04) * prof.torsoLen;
  const topOutScaleZ = (isSlime ? 1.24 : isMaleHuman ? 0.78 : isFemaleHuman ? 0.75 : 0.76) * prof.torsoZ;
  const lowOutScaleX = (isSlime ? 1.18 : isMaleHuman ? 0.83 : isFemaleHuman ? 0.79 : 0.76) * prof.hipX;
  const lowOutScaleY = isSlime ? 0.96 : (isHuman ? 1.04 : 1.04) * (0.85 + 0.15 * prof.legLen);
  const lowOutScaleZ = topOutScaleZ * (prof.hipZ / prof.torsoZ);
  rig.topOutBaseScale = [topOutScaleX, topOutScaleY, topOutScaleZ];
  rig.lowOutBaseScale = [lowOutScaleX, lowOutScaleY, lowOutScaleZ];
  rig.outfitGroup.scale.set(topOutScaleX, topOutScaleY, topOutScaleZ);
  rig.outfitGroup.position.set(0, isSlime ? -0.05 : -0.22 * prof.torsoLen, 0);
  rig.outfitLowerGroup.scale.set(lowOutScaleX, lowOutScaleY, lowOutScaleZ);
  rig.outfitLowerGroup.position.set(
    0,
    isSlime ? -0.05 : rig.hipBaseY - 0.15 + (prof.torsoLen - 1) * 0.05,
    0
  );

  const goldMat = STATIC_MAT.gold;
  const whiteMat = STATIC_MAT.white;
  const creamMat = STATIC_MAT.cream;
  const redMat = STATIC_MAT.red;
  const darkMat = STATIC_MAT.eyeDark;
  const glassMat = STATIC_MAT.glass;
  const mat1 = rig.outfitMat1;
  const mat2 = rig.outfitMat2;
  const mat3 = rig.outfitMat3;

  // Articulated Upper-Arm & Forearm 3D Sleeves, Cuffs & Sculpted Hands
  if (!isSlime) {
    for (const [upperGrp, forearmGrp, k] of [
      [rig.leftSleeveGroup, rig.leftForearmSleeveGroup, -1],
      [rig.rightSleeveGroup, rig.rightForearmSleeveGroup, 1],
    ] as const) {
      const handMat = rig.mainMat;
      const thumb = new THREE.Mesh(GEO.handThumb, handMat);
      thumb.position.set(-k * 0.032 * prof.limbThick, -0.214 * prof.armLen, 0.018);
      thumb.rotation.set(0.32, 0, k * 0.52);
      thumb.scale.set(0.68 * prof.limbThick, 0.68, 0.68 * prof.limbThick);
      forearmGrp.add(thumb);

      for (let fi = 0; fi < 3; fi++) {
        const fAng = (fi - 1) * 0.28;
        const finger = new THREE.Mesh(GEO.handFinger, handMat);
        finger.position.set(
          Math.sin(fAng) * 0.017 * prof.limbThick,
          (-0.232 + (fi === 1 ? -0.004 : 0.002)) * prof.armLen,
          0.012 + Math.cos(fAng) * 0.009
        );
        finger.rotation.set(0.38, 0, -Math.sin(fAng) * 0.16);
        finger.scale.set(0.66 * prof.limbThick, fi === 1 ? 0.78 : 0.66, 0.66 * prof.limbThick);
        forearmGrp.add(finger);
      }

      if (!hasLongSleeves && !isHuman) {
        const pawPad = new THREE.Mesh(GEO.handPawPad, STATIC_MAT.pink);
        pawPad.position.set(0, -0.216 * prof.armLen, 0.034);
        pawPad.scale.set(0.56 * prof.limbThick, 0.48, 0.28);
        forearmGrp.add(pawPad);
      }

      if (sleeveOv === 'sleeveless') {
        // intentionally sleeveless
      } else if (sleeveOv === 'short' || (sleeveOv === 'auto' && (top === 'tshirt' || top === 'polo_top' || top === 'ballerina_leotard'))) {
        const shortSleeve = new THREE.Mesh(GEO.outfitPuffSleeve, mat1);
        shortSleeve.position.set(0, -0.012, 0);
        shortSleeve.scale.set(0.76 * prof.limbThick, 0.88 * prof.armLen, 0.76 * prof.limbThick);
        shortSleeve.castShadow = true;
        upperGrp.add(shortSleeve);
      } else if (
        sleeveOv === 'puff' ||
        (sleeveOv === 'auto' && (top === 'blouse' || top === 'corset_top' || top === 'sequin_bodice' || top === 'lace_bodice' || top === 'velvet_bodice' || top === 'draped_top'))
      ) {
        const puff = new THREE.Mesh(GEO.outfitPuffSleeve, top === 'corset_top' || top === 'lace_bodice' ? whiteMat : mat1);
        puff.position.set(0, -0.014, 0);
        puff.scale.set(0.86 * prof.limbThick, 1.05 * prof.armLen, 0.86 * prof.limbThick);
        puff.castShadow = true;
        upperGrp.add(puff);

        const laceCuff = new THREE.Mesh(GEO.outfitCuff, top === 'sequin_bodice' || top === 'velvet_bodice' ? goldMat : whiteMat);
        laceCuff.position.set(0, -0.114 * prof.armLen, 0);
        laceCuff.rotation.x = Math.PI / 2;
        laceCuff.scale.set(0.78 * prof.limbThick, 0.78 * prof.limbThick, 0.76);
        upperGrp.add(laceCuff);
      } else if (
        sleeveOv === 'bell' ||
        (sleeveOv === 'auto' && (top === 'kimono_top' || top === 'hanfu_top' || top === 'mage_robe_top'))
      ) {
        const drapeUpper = new THREE.Mesh(GEO.outfitPuffSleeve, mat1);
        drapeUpper.position.set(0, -0.055 * prof.armLen, 0);
        drapeUpper.scale.set(0.92 * prof.limbThick, 1.72 * prof.armLen, 1.12 * prof.limbThick);
        drapeUpper.castShadow = true;
        upperGrp.add(drapeUpper);

        const drapeLower = new THREE.Mesh(GEO.forearmSleeve, mat1);
        drapeLower.scale.set(1.18 * prof.limbThick, 1.04 * prof.armLen, 1.38 * prof.limbThick);
        drapeLower.castShadow = true;
        forearmGrp.add(drapeLower);

        const trimCuff = new THREE.Mesh(GEO.outfitCuff, mat2);
        trimCuff.position.set(0, -0.172 * prof.armLen, 0);
        trimCuff.rotation.x = Math.PI / 2;
        trimCuff.scale.set(1.02 * prof.limbThick, 1.16 * prof.limbThick, 0.9);
        forearmGrp.add(trimCuff);
      } else if (hasLongSleeves) {
        const upShell = new THREE.Mesh(GEO.upperSleeve, armMat);
        upShell.scale.set(prof.limbThick, prof.armLen, prof.limbThick);
        upShell.castShadow = true;
        upperGrp.add(upShell);

        const lowShell = new THREE.Mesh(GEO.forearmSleeve, armMat);
        lowShell.scale.set(prof.limbThick, prof.armLen, prof.limbThick);
        lowShell.castShadow = true;
        forearmGrp.add(lowShell);

        const cuffMat =
          top === 'parka' || top === 'sailor_top'
            ? whiteMat
            : top === 'hoodie' ||
              top === 'varsity' ||
              top === 'blazer' ||
              top === 'velvet_jacket' ||
              top === 'popstar_crop'
            ? mat2
            : mat1;
        const cuff = new THREE.Mesh(GEO.outfitCuff, cuffMat);
        cuff.position.set(0, -0.172 * prof.armLen, 0);
        cuff.rotation.x = Math.PI / 2;
        cuff.scale.set(0.84 * prof.limbThick, 0.84 * prof.limbThick, 0.92);
        forearmGrp.add(cuff);
      }
    }
  }

  // ==================== 1. BOTTOMS (Attached to outfitLowerGroup on bodyPivot so hips/skirts track legs) ====================
  if (
    bottom === 'trousers' ||
    bottom === 'jeans' ||
    bottom === 'shorts' ||
    bottom === 'cargo_pants' ||
    bottom === 'wide_cargo' ||
    bottom === 'high_waist_flare'
  ) {
    const hipMat = mat2;
    const hips = new THREE.Mesh(GEO.outfitTunic, hipMat);
    hips.position.set(0, 0.2, 0);
    hips.scale.set(1.04, bottom === 'shorts' ? 0.44 : 0.52, 1.02);
    hips.castShadow = true;
    rig.outfitLowerGroup.add(hips);

    const belt = new THREE.Mesh(GEO.outfitBelt, bottom === 'high_waist_flare' ? goldMat : mat3);
    belt.position.set(0, bottom === 'high_waist_flare' ? 0.3 : 0.285, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.03, 1.0, 0.85);
    rig.outfitLowerGroup.add(belt);

    if (bottom === 'jeans' || bottom === 'cargo_pants' || bottom === 'high_waist_flare') {
      const buckle = new THREE.Mesh(GEO.pom, goldMat);
      buckle.position.set(0, 0.285, 0.39);
      buckle.scale.set(0.6, 0.5, 0.3);
      rig.outfitLowerGroup.add(buckle);
    }

    if (!isSlime) {
      const isShorts = bottom === 'shorts';
      for (const [legGarment, calfGarment, k] of [
        [rig.leftLegGarmentGroup, rig.leftCalfGarmentGroup, -1],
        [rig.rightLegGarmentGroup, rig.rightCalfGarmentGroup, 1],
      ] as const) {
        const thigh = new THREE.Mesh(GEO.pantThigh, hipMat);
        thigh.position.set(0, (isShorts ? -0.105 : -0.155) * prof.legLen, 0);
        thigh.scale.set(
          prof.limbThick,
          (isShorts ? 0.68 : 1.02) * prof.legLen,
          1.02 * prof.limbThick
        );
        thigh.castShadow = true;
        legGarment.add(thigh);

        if (bottom === 'cargo_pants') {
          const pocket = new THREE.Mesh(GEO.outfitBib, mat1);
          pocket.position.set(k * 0.088 * prof.limbThick, -0.16 * prof.legLen, 0.015);
          pocket.rotation.y = (k * Math.PI) / 2;
          pocket.scale.set(0.32, 0.32, 0.44);
          legGarment.add(pocket);
        }

        if (!isShorts) {
          const calf = new THREE.Mesh(GEO.pantCalf, hipMat);
          calf.position.set(0, -0.155 * prof.legLen, 0);
          calf.scale.set(
            (bottom === 'high_waist_flare' ? 1.12 : 1.0) * prof.limbThick,
            1.02 * prof.legLen,
            (bottom === 'high_waist_flare' ? 1.14 : 1.02) * prof.limbThick
          );
          calf.castShadow = true;
          calfGarment.add(calf);

          if (bottom === 'jeans') {
            const cuff = new THREE.Mesh(GEO.shoeCuff, whiteMat);
            cuff.position.set(0, -0.295 * prof.legLen, 0);
            cuff.scale.set(0.76 * prof.limbThick, 0.38, 0.78 * prof.limbThick);
            calfGarment.add(cuff);
          } else if (bottom === 'high_waist_flare') {
            const bell = new THREE.Mesh(GEO.shoeCuff, hipMat);
            bell.position.set(0, -0.28 * prof.legLen, 0);
            bell.scale.set(0.98 * prof.limbThick, 0.85, 0.98 * prof.limbThick);
            calfGarment.add(bell);
          }
        }
      }
    }
  } else if (bottom === 'pleated_skirt' || bottom === 'sequin_mini') {
    const skirt = new THREE.Mesh(GEO.skirtCone, mat2);
    skirt.position.set(0, bottom === 'sequin_mini' ? 0.22 : 0.2, 0);
    skirt.scale.set(1.02, bottom === 'sequin_mini' ? 0.8 : 0.96, 1.02);
    skirt.castShadow = true;
    rig.outfitLowerGroup.add(skirt);

    const waist = new THREE.Mesh(GEO.outfitBelt, bottom === 'sequin_mini' ? goldMat : mat1);
    waist.position.set(0, 0.31, 0);
    waist.rotation.x = Math.PI / 2;
    waist.scale.set(0.95, 0.95, 0.9);
    rig.outfitLowerGroup.add(waist);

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
      rig.outfitLowerGroup.add(pleat);
    }
    const hem = new THREE.Mesh(GEO.outfitBelt, bottom === 'sequin_mini' ? mat1 : whiteMat);
    hem.position.set(0, bottom === 'sequin_mini' ? 0.11 : 0.085, 0);
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.22, 1.22, 0.55);
    rig.outfitLowerGroup.add(hem);
  } else if (bottom === 'flared_skirt' || bottom === 'tulle_gown') {
    const gown = new THREE.Mesh(
      bottom === 'tulle_gown' ? GEO.ballgownSkirt : GEO.skirtFlare,
      mat2
    );
    gown.position.set(0, bottom === 'tulle_gown' ? 0.16 : 0.18, 0);
    gown.scale.set(bottom === 'tulle_gown' ? 1.12 : 1.05, 1.0, bottom === 'tulle_gown' ? 1.12 : 1.05);
    gown.castShadow = true;
    rig.outfitLowerGroup.add(gown);

    const peplum = new THREE.Mesh(GEO.skirtTutu, mat1);
    peplum.position.set(0, 0.27, 0);
    peplum.scale.set(1.06, 0.95, 1.06);
    rig.outfitLowerGroup.add(peplum);

    if (bottom === 'tulle_gown') {
      const ruffle = new THREE.Mesh(GEO.skirtTutu, whiteMat);
      ruffle.position.set(0, 0.14, 0);
      ruffle.scale.set(1.26, 0.85, 1.26);
      rig.outfitLowerGroup.add(ruffle);
    }

    const hem = new THREE.Mesh(GEO.outfitBelt, goldMat);
    hem.position.set(0, 0.04, 0);
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.42, 1.42, 0.65);
    rig.outfitLowerGroup.add(hem);
  } else if (bottom === 'petal_skirt') {
    const baseSkirt = new THREE.Mesh(GEO.skirtCone, mat2);
    baseSkirt.position.set(0, 0.19, 0);
    baseSkirt.scale.set(1.02, 0.92, 1.02);
    baseSkirt.castShadow = true;
    rig.outfitLowerGroup.add(baseSkirt);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(GEO.flowerPetal, i % 2 === 0 ? mat1 : mat2);
      petal.position.set(Math.sin(a) * 0.38, 0.25, Math.cos(a) * 0.38);
      petal.rotation.y = a;
      petal.rotation.x = Math.PI - 0.36;
      petal.scale.set(2.1, 1.65, 1.1);
      rig.outfitLowerGroup.add(petal);
    }
  } else if (bottom === 'hakama') {
    const robeHem = new THREE.Mesh(GEO.skirtCone, mat1);
    robeHem.position.set(0, 0.19, 0);
    robeHem.scale.set(0.95, 0.9, 0.95);
    robeHem.castShadow = true;
    rig.outfitLowerGroup.add(robeHem);
  } else if (
    bottom === 'floor_ballgown' ||
    bottom === 'mermaid_gown' ||
    bottom === 'column_maxi' ||
    bottom === 'pleated_maxi' ||
    bottom === 'hanfu_robe' ||
    bottom === 'trench_coat_hem'
  ) {
    const geoMap: Record<string, THREE.BufferGeometry> = {
      floor_ballgown: GEO.floorBallgownSkirt,
      mermaid_gown: GEO.mermaidGownSkirt,
      column_maxi: GEO.columnMaxiSkirt,
      pleated_maxi: GEO.pleatedMaxiSkirt,
      hanfu_robe: GEO.hanfuRobeSkirt,
      trench_coat_hem: GEO.trenchCoatSkirt,
    };
    const isCoat = bottom === 'trench_coat_hem';
    const isRobe = bottom === 'hanfu_robe';
    const useMat = isCoat || isRobe ? mat1 : mat2;
    const gownMesh = new THREE.Mesh(geoMap[bottom], useMat);
    const waistY = 0.29;
    // Scale hem around waist pivot so Designer hem slider stretches seamlessly from mini -> floor-length!
    gownMesh.position.set(0, waistY * (1 - hemScale), 0);
    gownMesh.scale.set(flareScale, hemScale, flareScale);
    gownMesh.castShadow = true;
    gownMesh.receiveShadow = true;
    rig.outfitLowerGroup.add(gownMesh);

    const waistBelt = new THREE.Mesh(GEO.outfitBelt, isCoat ? mat3 : bottom === 'floor_ballgown' || bottom === 'mermaid_gown' ? goldMat : mat2);
    waistBelt.position.set(0, waistY + 0.015, 0);
    waistBelt.rotation.x = Math.PI / 2;
    waistBelt.scale.set(0.92, 0.92, 0.85);
    rig.outfitLowerGroup.add(waistBelt);

    if (bottom === 'floor_ballgown' || bottom === 'hanfu_robe') {
      const hemTrim = new THREE.Mesh(GEO.outfitBelt, bottom === 'hanfu_robe' ? mat2 : goldMat);
      const trimY = waistY - 0.77 * hemScale;
      hemTrim.position.set(0, trimY, 0);
      hemTrim.rotation.x = Math.PI / 2;
      const rTrim = (bottom === 'floor_ballgown' ? 2.15 : 1.78) * flareScale;
      hemTrim.scale.set(rTrim, rTrim, 0.6);
      rig.outfitLowerGroup.add(hemTrim);
    }
    if (bottom === 'floor_ballgown') {
      const peplum = new THREE.Mesh(GEO.skirtTutu, mat1);
      peplum.position.set(0, waistY - 0.04, 0);
      peplum.scale.set(1.04 * flareScale, 0.85, 1.04 * flareScale);
      rig.outfitLowerGroup.add(peplum);
    }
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
  } else if (
    top === 'polo_top' ||
    top === 'tailcoat_top' ||
    top === 'leather_jacket' ||
    top === 'bomber_crop' ||
    top === 'trench_top' ||
    top === 'chef_coat' ||
    top === 'mage_robe_top' ||
    top === 'hanfu_top' ||
    top === 'draped_top' ||
    top === 'lace_bodice' ||
    top === 'velvet_bodice'
  ) {
    const isCrop = top === 'bomber_crop';
    const isGownBodice = top === 'lace_bodice' || top === 'velvet_bodice' || top === 'draped_top';
    const body = new THREE.Mesh(GEO.outfitTunic, mat1);
    body.position.set(0, isCrop ? 0.4 : hasBottom ? 0.37 : 0.35, 0);
    body.scale.set(
      isGownBodice ? tuckedW * 0.98 : 1.09,
      isCrop ? 0.62 : top === 'tailcoat_top' || top === 'trench_top' || top === 'mage_robe_top' ? 0.94 : 0.78,
      isGownBodice ? tuckedW * 0.94 : 1.05
    );
    body.castShadow = true;
    rig.outfitGroup.add(body);

    const colMat =
      top === 'velvet_bodice' || top === 'tailcoat_top' || top === 'mage_robe_top'
        ? goldMat
        : top === 'lace_bodice' || top === 'chef_coat' || top === 'polo_top'
        ? whiteMat
        : top === 'leather_jacket'
        ? darkMat
        : mat2;
    const collar = new THREE.Mesh(GEO.outfitCollar, colMat);
    collar.position.set(0, isSlime ? 0.45 : 0.555, 0);
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1.06, 1.02, top === 'mage_robe_top' ? 0.95 : 0.78);
    rig.outfitGroup.add(collar);

    if (top === 'chef_coat' || top === 'trench_top' || top === 'tailcoat_top') {
      const cols = top === 'tailcoat_top' ? [-0.075, 0.075] : [-0.06, 0.06];
      for (const bx of cols) {
        for (let b = 0; b < 3; b++) {
          const btn = new THREE.Mesh(GEO.pom, top === 'chef_coat' ? darkMat : goldMat);
          btn.position.set(bx, 0.46 - b * 0.09, 0.385);
          btn.scale.set(0.32, 0.32, 0.22);
          rig.outfitGroup.add(btn);
        }
      }
    } else if (top === 'velvet_bodice' || top === 'lace_bodice' || top === 'draped_top') {
      const belt = new THREE.Mesh(GEO.outfitBelt, top === 'lace_bodice' ? whiteMat : goldMat);
      belt.position.set(0, 0.30, 0);
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(1.02, 0.98, 0.88);
      rig.outfitGroup.add(belt);
      const brooch = new THREE.Mesh(GEO.gemFacet, goldMat);
      brooch.position.set(0, 0.47, 0.36);
      brooch.scale.setScalar(0.42);
      rig.outfitGroup.add(brooch);
    } else if (top === 'hanfu_top' || top === 'mage_robe_top') {
      for (const k of [-1, 1]) {
        const lapel = new THREE.Mesh(GEO.outfitStrap, top === 'mage_robe_top' ? goldMat : mat2);
        lapel.position.set(k * 0.06, 0.41, 0.34);
        lapel.rotation.z = k * 0.38;
        lapel.scale.set(0.75, 1.05, 0.55);
        rig.outfitGroup.add(lapel);
      }
    } else if (top === 'leather_jacket' || top === 'bomber_crop') {
      const zip = new THREE.Mesh(GEO.outfitStrap, goldMat);
      zip.position.set(0.03, 0.40, 0.39);
      zip.scale.set(0.28, 0.92, 0.45);
      rig.outfitGroup.add(zip);
    }
  }

  // Optional Custom Designer Neckline Collar Overlay
  if (top !== 'none' && necklineOv !== 'auto') {
    const ovMat =
      necklineOv === 'gold'
        ? goldMat
        : necklineOv === 'ruffle' || necklineOv === 'fur'
        ? whiteMat
        : necklineOv === 'sailor'
        ? mat2
        : mat1;
    const ovCollar = new THREE.Mesh(
      necklineOv === 'ruffle' ? GEO.skirtTutu : GEO.outfitCollar,
      ovMat
    );
    ovCollar.position.set(0, isSlime ? 0.45 : 0.555, 0);
    if (necklineOv !== 'ruffle') ovCollar.rotation.x = Math.PI / 2;
    ovCollar.scale.set(
      necklineOv === 'ruffle' ? 0.68 : 1.08,
      necklineOv === 'ruffle' ? 0.45 : 1.04,
      necklineOv === 'fur' ? 1.35 : 0.85
    );
    rig.outfitGroup.add(ovCollar);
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
  } else if (layer === 'cape' || layer === 'royal_cape' || layer === 'star_cloak' || layer === 'royal_train') {
    const isRoyal = layer === 'royal_cape' || layer === 'royal_train';
    const isStar = layer === 'star_cloak';
    const isTrain = layer === 'royal_train';
    const capeMat = top !== 'none' ? mat2 : mat1;
    const cape = new THREE.Mesh(isTrain ? GEO.royalTrainCape : GEO.outfitCape, capeMat);
    cape.position.set(0, isTrain ? 0.04 : 0.34, isTrain ? -0.02 : -0.04);
    cape.rotation.x = isTrain ? 0.08 : 0.18;
    cape.scale.set(isTrain ? 1.02 : isRoyal || isStar ? 1.12 : 1.04, isTrain ? 1.0 : isRoyal || isStar ? 1.08 : 1.0, isTrain ? 1.04 : 1.02);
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
      upper.scale.set(1.04, 0.82, 1.28);
      upper.castShadow = true;
      shoeGrp.add(upper);

      const sole = new THREE.Mesh(GEO.shoeSole, shoes === 'sneakers' ? whiteMat : darkMat);
      sole.position.set(0, -0.054, 0.01);
      sole.scale.set(1.0, shoes === 'boots' ? 1.2 : 0.96, 1.28);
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
  enableCharacterShadowReceiving(rig.outfitGroup);
  enableCharacterShadowReceiving(rig.outfitLowerGroup);
  enableCharacterShadowReceiving(rig.leftSleeveGroup);
  enableCharacterShadowReceiving(rig.rightSleeveGroup);
  enableCharacterShadowReceiving(rig.leftForearmSleeveGroup);
  enableCharacterShadowReceiving(rig.rightForearmSleeveGroup);
  enableCharacterShadowReceiving(rig.leftLegGarmentGroup);
  enableCharacterShadowReceiving(rig.rightLegGarmentGroup);
  enableCharacterShadowReceiving(rig.leftCalfGarmentGroup);
  enableCharacterShadowReceiving(rig.rightCalfGarmentGroup);
  enableCharacterShadowReceiving(rig.leftFoot);
  enableCharacterShadowReceiving(rig.rightFoot);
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
  const colHex = look.col || '#ffb3c7';
  const isHuman = isHumanSpecies(sp);
  const isMaleHuman = isMaleHumanSpecies(sp);
  const isFemaleHuman = isFemaleHumanSpecies(sp);
  const resolvedHairHex = resolveHairColor(look.hairCol, colHex);
  const coatFinish: CoatFinishKind = isSlime ? 'pearl' : (look.coatFinish as CoatFinishKind) || 'plush';
  const finishKey = isHuman ? 'human_skin' : coatFinish;
  const lipStyle = look.lipStyle || 'none';

  // Zero-GC material color/finish caching (skips 20+ HSL conversions & copies when look is static)
  const visualColorKey = `${sp}|${colHex}|${look.c2 || ''}|${look.ac || ''}|${look.hatCol || ''}|${patVal}|${look.patCol || ''}|${look.dye2 || ''}|${look.noseCol || ''}|${resolvedOut.col1}|${resolvedOut.col2}|${resolvedOut.col3 || ''}|${resolvedHairHex}|${look.hairTipCol || ''}|${look.hairAccCol || ''}|${look.eyewearCol || ''}|${look.jewelryCol || ''}|${look.lipCol || ''}|${lipStyle}|${look.browStyle || ''}|${look.eyeliner || ''}|${finishKey}|${Math.round(bloom * 100)}`;
  if (rig.lastVisualColorKey !== visualColorKey) {
    rig.lastVisualColorKey = visualColorKey;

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
    if (isHuman && !look.noseCol) {
      _noseCol.copy(_baseCol);
      _noseCol.r *= 0.98;
      _noseCol.g *= 0.85;
      _noseCol.b *= 0.8;
    } else {
      resolveCachedColor(look.noseCol, defaultNoseHex, _noseCol);
    }

    resolveCachedColor(resolvedOut.col1, '#ff7aa8', _outCol1);
    resolveCachedColor(resolvedOut.col2, '#ffffff', _outCol2);
    if (resolvedOut.col3) {
      resolveCachedColor(resolvedOut.col3, '#5c4338', _outCol3);
    } else {
      _outCol3.copy(_outCol2).multiplyScalar(0.58);
    }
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
      boostPlushColor(_baseCol, isHuman ? 0.06 : 0.16, isHuman ? -0.01 : -0.025);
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
    _sheenCol.copy(_outCol1).lerp(STATIC_MAT.white.color, 0.68);
    rig.outfitMat1.sheenColor.copy(_sheenCol);
    _sheenCol.copy(_outCol2).lerp(STATIC_MAT.white.color, 0.68);
    rig.outfitMat2.sheenColor.copy(_sheenCol);
    _sheenCol.copy(_hatCol).lerp(STATIC_MAT.white.color, 0.66);
    rig.hatMat.sheenColor.copy(_sheenCol);
    _sheenCol.copy(rig.outfitSoftMat.color).lerp(STATIC_MAT.white.color, 0.68);
    rig.outfitSoftMat.sheenColor.copy(_sheenCol);
    rig.hairMat.color.copy(_hairCol);
    rig.hairShadeMat.color.copy(_hairCol).multiplyScalar(0.8);
    rig.hairTipMat.color.copy(_hairTipCol);
    rig.hairAccMat.color.copy(_hairAccCol);
    rig.baseHairCol.copy(_hairCol);
    rig.baseHairTipCol.copy(_hairTipCol);
    rig.baseHairAccCol.copy(_hairAccCol);
    rig.lastTransformHairKey = '';
    rig.eyewearMat.color.copy(_eyewearCol);
    rig.eyewearTintMat.color.copy(_eyewearCol);
    rig.jewelryMat.color.copy(_jewelryCol);
    rig.darkMat.color.copy(_baseCol).multiplyScalar(0.74);
    rig.shadowMat.opacity = 0.54;

    if (rig.lastCoatFinish !== finishKey) {
      rig.lastCoatFinish = finishKey;
      if (isHuman) {
        rig.mainMat.bumpMap = null;
        rig.mainMat.roughnessMap = null;
        rig.mainMat.bumpScale = 0;
        rig.headMat.bumpMap = null;
        rig.headMat.roughnessMap = null;
        rig.headMat.bumpScale = 0;
        rig.bellyMat.bumpMap = null;
        rig.darkMat.bumpMap = null;
      } else {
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
      }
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
    } else if (isHuman) {
      rig.mainMat.roughness = 0.4;
      rig.mainMat.sheen = 0.22;
      rig.mainMat.sheenRoughness = 0.52;
      rig.mainMat.clearcoat = 0.06;
      rig.mainMat.clearcoatRoughness = 0.35;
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

    // Sync 3D facial colors & clearcoat only when look changes
    rig.lidMat.color.copy(_baseCol);
    rig.lidMat.sheenColor.copy(_sheenCol);
    _browCol.copy(_hairCol).lerp(STATIC_MAT.noseDark.color, look.browStyle === 'bold' ? 0.52 : 0.36);
    rig.browMat.color.copy(_browCol);
    rig.lashMat.color.setHex(look.eyeliner === 'none' ? 0x3a2648 : 0x22142e);

    resolveCachedColor(look.lipCol, '#ff5e95', _lipCol);
    if (bloom < 1) _lipCol.lerp(_hollowColA, 1 - bloom);
    rig.lipMat.color.copy(_lipCol);
    rig.lipMat.clearcoat = lipStyle === 'gloss' || lipStyle === 'ombre_rose' || lipStyle === 'heart_pop' ? 0.96 : 0.32;
    rig.lipMat.clearcoatRoughness = lipStyle === 'gloss' ? 0.06 : 0.22;
  }

  const matAlphaKey = `${Math.round(opacity * 200)}|${isSlime ? 1 : 0}|${lipStyle}`;
  if (rig.lastMatAlphaKey !== matAlphaKey) {
    rig.lastMatAlphaKey = matAlphaKey;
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
    for (let i = 0; i < rig.subFadeMats.length; i++) {
      const mat = rig.subFadeMats[i];
      if (mat.transparent !== subTrans) {
        mat.transparent = subTrans;
        mat.needsUpdate = true;
      }
      mat.opacity = opacity;
    }
    for (let i = 0; i < rig.faceFadeMats.length; i++) {
      const fMat = rig.faceFadeMats[i];
      const trans = fMat === rig.irisMatL || fMat === rig.irisMatR || opacity < 0.99;
      if (fMat.transparent !== trans) {
        fMat.transparent = trans;
        fMat.needsUpdate = true;
      }
      fMat.opacity = opacity;
    }
    rig.corneaMat.opacity = 0.16 * opacity;
    rig.lipMat.opacity = (lipStyle === 'tint' ? 0.72 : 0.9) * opacity;
  }

  // Rebuild geometry sub-groups only when species, bodyType, pattern, eyewear, hair, hat, or outfit structure changes
  const faceVal = look.face || 0;
  const bodyType: BodyTypeId = look.bodyType || 'balanced';
  const specKey = `${sp}|${patVal}|${bodyType}`;
  const hairId = resolveHairStyleId(look.hair);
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
    rig.hatGroup.position.y = (isSlime ? 0.33 : isHuman ? 0.405 : 0.39) + hairTopLift;
    const crownFit = hasHairCrown && isFullDomeHat ? (hairId === 'fluffy_afro' ? 1.07 : 1.03) : 1.0;
    const hatScale = crownFit * (isHuman ? (isFemaleHuman ? 0.94 : 0.97) : 1.0);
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
    rebuildSpeciesParts(rig, sp, patVal, bodyType);
    const prof = computeRigProportions(sp, bodyType);
    rig.headMesh.visible = !isSlime;
    rig.spinePivot.position.set(0, rig.spineBaseY, 0);
    rig.torsoMesh.position.y = isSlime ? 0.38 : 0.16 * rig.torsoLenScale;
    rig.bellyMesh.position.y = isSlime ? 0.34 : 0.12 * rig.torsoLenScale;
    rig.backGroup.position.y = isSlime ? 0 : -0.22 * rig.torsoLenScale;
    rig.tailGroup.position.set(0, isSlime ? 0.24 : rig.hipBaseY + 0.03, isSlime ? -0.255 : -0.18);
    const headProportionScale = prof.headScale;
    rig.headGroup.scale.setScalar(headProportionScale);
    rig.headGroup.position.y = isSlime
      ? 0.44
      : isHuman
      ? rig.torsoMesh.position.y + 0.338 * rig.torsoBaseScale[1] + 0.395 * headProportionScale - 0.052
      : 0.6 + (rig.torsoLenScale - 1) * 0.44;
    rig.neckAccGroup.position.y = 0;
    if (rig.flightWingsGroup) {
      rig.flightWingsGroup.position.set(0, isSlime ? 0.38 : 0.2 * rig.torsoLenScale, isSlime ? -0.34 : -0.22);
    }
    if (rig.propBookGroup) {
      rig.propBookGroup.position.set(0, isSlime ? 0.41 : 0.18 * rig.torsoLenScale, 0.34);
    }
    syncHatPlacement();
  }
  // Disable chunky cartoon inverted-hull outlines so UE5 PBR shaders, SSS & Fresnel rims read cleanly
  const showOutlines = false;
  for (let i = 0; i < rig.inkOutlines.length; i++) {
    rig.inkOutlines[i].visible = showOutlines;
  }
  rig.leftArmPivot.visible = !isSlime;
  rig.rightArmPivot.visible = !isSlime;
  rig.leftArm.visible = !isSlime;
  rig.rightArm.visible = !isSlime;
  rig.leftForearm.visible = !isSlime;
  rig.rightForearm.visible = !isSlime;
  rig.leftLegPivot.visible = !isSlime;
  rig.rightLegPivot.visible = !isSlime;
  rig.leftLeg.visible = !isSlime && !hasFullPants;
  rig.rightLeg.visible = !isSlime && !hasFullPants;
  rig.leftCalf.visible = !isSlime && !hasFullPants;
  rig.rightCalf.visible = !isSlime && !hasFullPants;
  rig.leftFoot.visible = !isSlime && !hasShoes;
  rig.rightFoot.visible = !isSlime && !hasShoes;
  rig.leftShoeGroup.visible = hasShoes;
  rig.rightShoeGroup.visible = hasShoes;
  rig.bellyMesh.visible = !isSlime && !isHuman && !hasFullChestTop;
  rig.baseLegsVisible = !isSlime && !hasFullPants;
  rig.baseFootVisible = !isSlime && !hasShoes;
  rig.baseShoesVisible = hasShoes;
  rig.baseBellyVisible = !isSlime && !isHuman && !hasFullChestTop;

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

  const neckAccKey = `${neckAccId}|${sp}|${bodyType}|${rig.torsoBaseScale[0].toFixed(2)}_${rig.torsoBaseScale[1].toFixed(2)}_${rig.torsoBaseScale[2].toFixed(2)}`;
  if (rig.lastNeckAccKey !== neckAccKey) {
    rig.lastNeckAccKey = neckAccKey;
    rebuildNeckAccParts(rig, neckAccId, sp, rig.torsoLenScale, rig.limbThickScale, rig.torsoBaseScale);
  }

  const hairKey = `${hairId}|${sp}|${hatKey}`;
  if (rig.lastHairKey !== hairKey) {
    rig.lastHairKey = hairKey;
    rig.lastTransformHairKey = '';
    rebuildHairParts(rig, hairId, sp, hatKey);
    syncHatPlacement();
  }

  const hatFullKey = `${hatKey}|${hasHairCrown ? 1 : 0}|${isHuman ? (isFemaleHuman ? 'F' : 'M') : 'A'}`;
  if (rig.lastHatKey !== hatFullKey) {
    rig.lastHatKey = hatFullKey;
    rebuildHatParts(rig, hatKey, hairId);
    syncHatPlacement();
  }

  const outFinish = look.outFabricFinish || 'auto';
  const outHem = Number((look.outHemScale ?? 1).toFixed(2));
  const outFlare = Number((look.outFlareScale ?? 1).toFixed(2));
  const outPatScale = Number((look.outPatternScale ?? 1).toFixed(2));
  const outNeck = look.outNeckline || 'auto';
  const outSleeve = look.outSleeveCut || 'auto';
  const bodyClass = isSlime ? 'S' : isMaleHuman ? 'M' : isFemaleHuman ? 'F' : 'A';
  const outKey = `${resolvedOut.top}|${resolvedOut.bottom}|${resolvedOut.layer}|${resolvedOut.shoes}|${outPattern}|${outFinish}|${outHem}|${outFlare}|${outPatScale}|${outNeck}|${outSleeve}|${bodyClass}|${bodyType}`;
  if (rig.lastOutKey !== outKey) {
    rig.lastOutKey = outKey;
    rebuildOutfitParts(
      rig,
      resolvedOut.top,
      resolvedOut.bottom,
      resolvedOut.layer,
      resolvedOut.shoes,
      outPattern,
      sp,
      isSlime,
      bodyType,
      {
        fabricFinish: outFinish,
        hemScale: outHem,
        flareScale: outFlare,
        patternScale: outPatScale,
        neckline: outNeck,
        sleeveCut: outSleeve,
      }
    );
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

  // Facial opacity & translucency handled in matAlphaKey block above (zero per-frame loop)

  // True 3D Facial Alignment & Live Expression Animation (Eyes, Lids, Lashes, Brows, Lips & Mouth)
  const isFrog = sp === 'frog';
  const spanX =
    isFemaleHuman
      ? 0.106
      : isMaleHuman
      ? 0.112
      : sp === 'axolotl'
      ? 0.122
      : sp === 'owl'
      ? 0.1
      : sp === 'bear'
      ? 0.112
      : isSlime
      ? 0.11
      : 0.106;
  const eyY = isSlime ? -0.012 : isHuman ? -0.008 : -0.004;
  const eyZ =
    isSlime
      ? 0.334
      : isHuman
      ? sampleHumanHeadSurfaceZ(spanX, eyY, isFemaleHuman) - 0.016
      : sp === 'axolotl'
      ? 0.368
      : sp === 'bear'
      ? 0.364
      : sp === 'owl'
      ? 0.362
      : 0.354;
  const eyRotY = isHuman ? 0.2 : isSlime ? 0.2 : 0.22;

  const eyeScale = isHuman ? (isFemaleHuman ? 0.84 : 0.78) : 1.0;
  rig.eyeGroupL.scale.setScalar(eyeScale);
  rig.eyeGroupR.scale.setScalar(eyeScale);
  const browScale = isHuman ? (isFemaleHuman ? 0.84 : 0.88) : 1.0;
  rig.browGroupL.scale.setScalar(browScale);
  rig.browGroupR.scale.setScalar(browScale);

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
    const browYL = eyY + (isHuman ? (isFemaleHuman ? 0.08 : 0.076) : 0.088) + browLiftL * (isHuman ? 0.8 : 1);
    const browYR = eyY + (isHuman ? (isFemaleHuman ? 0.08 : 0.076) : 0.088) + browLiftR * (isHuman ? 0.8 : 1);
    const browZL = isHuman
      ? sampleHumanHeadSurfaceZ(spanX, browYL, isFemaleHuman) + 0.012
      : eyZ + 0.042;
    const browZR = isHuman
      ? sampleHumanHeadSurfaceZ(spanX, browYR, isFemaleHuman) + 0.012
      : eyZ + 0.042;
    rig.browGroupL.position.set(-spanX, browYL, browZL);
    rig.browGroupR.position.set(spanX, browYR, browZR);
    rig.browGroupL.rotation.set(0, -eyRotY, browBaseTilt + (isPonder ? -0.22 : 0));
    rig.browGroupR.rotation.set(0, eyRotY, -browBaseTilt + (isPonder ? -0.18 : 0));
  }

  // 3D Sculpted Mouth & Lips
  const isBeakBird = sp === 'owl' || sp === 'penguin';
  const mouthHidden = isBeakBird && mouthVal !== 1;
  rig.mouthGroup.visible = !mouthHidden;
  if (!mouthHidden) {
    const mouthY = isFrog ? -0.062 : isSlime ? -0.072 : isHuman ? -0.118 : -0.076;
    const mouthZ = isSlime
      ? 0.364
      : isHuman
      ? sampleHumanHeadSurfaceZ(0, mouthY, isFemaleHuman) + 0.012
      : 0.394;
    rig.mouthGroup.position.set(0, mouthY, mouthZ);
    rig.mouthGroup.scale.setScalar(isHuman ? (isFemaleHuman ? 0.86 : 0.88) : 1.0);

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
  const isFlyRequested =
    !isFishingMode &&
    !isHousePoseMode &&
    !isDiving &&
    (Boolean(opts.isFlying) ||
      (!isSwimming && jumpZ > 0.24 && (Boolean(opts.cloudWings) || isGliding || isWingFlapping)));
  const isFlying = isFlyRequested;
  // Prevent shallow water splashes (jumpZ <= 0.18) from snapping swimmer into upright airborne jump pose
  const isAirborne =
    !isFishingMode &&
    !isHousePoseMode &&
    !isDiving &&
    (isFlying || isWingFlapping || opts.wingPose === 'glide' || (isSwimming ? jumpZ > 0.18 : jumpZ > 0.03));

  const effMoveSpd = THREE.MathUtils.clamp(
    opts.moveSpeed !== undefined ? opts.moveSpeed : isMoving || emoteAnim === 'walk' ? (isSprinting ? 1.48 : 1.0) : 0,
    0,
    2.2
  );
  const targetWalk = !isAirborne && !isSwimming && !isDiving && (isMoving || emoteAnim === 'walk') ? 1 : 0;
  const targetMoveBlend = THREE.MathUtils.clamp(
    isMoving || emoteAnim === 'walk' ? Math.max(0.2, effMoveSpd / 1.15) : 0,
    0,
    1.25
  );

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
    ms.walkBlend = targetWalk;
    ms.sprintBlend = targetWalk * (isSprinting ? 1 : 0);
    ms.swimBlend = isSwimming && !isAirborne ? 1 : 0;
    ms.airBlend = isAirborne ? 1 : 0;
    ms.glideBlend = isAirborne && isGliding ? 1 : 0;
    ms.diveBlend = isDiving ? 1 : 0;
    ms.flyBlend = isFlying ? 1 : 0;
    ms.moveBlend = THREE.MathUtils.clamp(targetMoveBlend, 0, 1);
    ms.turnBank = 0;
    ms.landSquash = 0;
    ms.landVel = 0;
    ms.earBounce = 0;
    ms.earBounceVel = 0;
    ms.stridePhase = 0;
    ms.swimPhase = bobOffset;
    ms.flyPhase = bobOffset;
    ms.prevTime = time;
    ms.prevAirborne = isAirborne;
    ms.prevJumpVy = jumpVy;
  } else {
    ms.walkBlend = THREE.MathUtils.damp(ms.walkBlend, targetWalk, 14, dt);
    ms.sprintBlend = THREE.MathUtils.damp(ms.sprintBlend, (isMoving || emoteAnim === 'walk') && isSprinting ? 1 : 0, 11, dt);
    ms.swimBlend = THREE.MathUtils.damp(ms.swimBlend, isSwimming && !isAirborne ? 1 : 0, 12, dt);
    ms.airBlend = THREE.MathUtils.damp(ms.airBlend, isAirborne ? 1 : 0, 15, dt);
    ms.glideBlend = THREE.MathUtils.damp(ms.glideBlend, isAirborne && isGliding ? 1 : 0, 12, dt);
    ms.diveBlend = THREE.MathUtils.damp(ms.diveBlend, isDiving ? 1 : 0, 10, dt);
    ms.flyBlend = THREE.MathUtils.damp(ms.flyBlend, isFlying ? 1 : 0, 12, dt);
    ms.moveBlend = THREE.MathUtils.damp(ms.moveBlend, THREE.MathUtils.clamp(targetMoveBlend, 0, 1), 11, dt);

    const bankGain =
      ms.flyBlend > 0.25 || ms.glideBlend > 0.25
        ? 0.062
        : isSwimming || isDiving
        ? 0.048
        : isSprinting
        ? 0.045
        : 0.03;
    const targetBank = isMoving || isAirborne ? THREE.MathUtils.clamp(-turnRate * bankGain, -0.28, 0.28) : 0;
    ms.turnBank = THREE.MathUtils.damp(ms.turnBank, targetBank, 10, dt);

    if (ms.prevAirborne && !isAirborne) {
      const impact = THREE.MathUtils.clamp(Math.abs(ms.prevJumpVy) * 0.024 + 0.09, 0.08, 0.22);
      ms.landVel += impact * 7.5;
      ms.earBounceVel += impact * 8.5;
    } else if (!ms.prevAirborne && isAirborne && jumpVy > 0.5) {
      ms.earBounceVel -= 1.1;
    }

    const landAcc = -ms.landSquash * 185 - ms.landVel * 14.5;
    ms.landVel += landAcc * dt;
    ms.landSquash = THREE.MathUtils.clamp(ms.landSquash + ms.landVel * dt, -0.12, 0.18);

    const targetEar = -ms.walkBlend * 0.04;
    const earAcc = (targetEar - ms.earBounce) * 155 - ms.earBounceVel * 11.8;
    ms.earBounceVel += earAcc * dt;
    ms.earBounce = THREE.MathUtils.clamp(ms.earBounce + ms.earBounceVel * dt, -0.22, 0.26);

    // Synced accumulated phase integrators (eliminates speed/mode phase jumps)
    const walkStrideRate = 9.4 * Math.max(0.28, effMoveSpd);
    ms.stridePhase += dt * walkStrideRate * (ms.walkBlend > 0.02 ? 1 : 0);

    const swimStrokeRate = isDiving
      ? isMoving || Math.abs(jumpVy) > 0.45
        ? isSprinting
          ? 8.8
          : 6.8
        : 3.4
      : isMoving
      ? isSprinting
        ? 10.8
        : 7.8
      : 3.8;
    ms.swimPhase += dt * swimStrokeRate;

    const flyBeatRate = isWingFlapping ? 13.0 : isGliding ? 4.4 : isMoving ? 10.2 : 5.6;
    ms.flyPhase += dt * flyBeatRate;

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
  const topOutX = rig.topOutBaseScale[0] * (0.94 + chonk * 0.06) * (1 + breath * 0.7);
  const topOutY = rig.topOutBaseScale[1];
  const topOutZ = rig.topOutBaseScale[2] * (0.94 + chonk * 0.06) * (1 + breath * 0.7);
  const lowOutX = rig.lowOutBaseScale[0] * (0.94 + chonk * 0.06) * (1 + breath * 0.7);
  const lowOutY = rig.lowOutBaseScale[1];
  const lowOutZ = rig.lowOutBaseScale[2] * (0.94 + chonk * 0.06) * (1 + breath * 0.7);
  rig.outfitGroup.scale.set(topOutX, topOutY, topOutZ);
  rig.outfitLowerGroup.scale.set(lowOutX, lowOutY, lowOutZ);

  let sizeMul = scale;
  if (look.size === 'tiny') sizeMul *= 0.84;
  else if (look.size === 'small') sizeMul *= 0.92;
  else if (look.size === 'plump') sizeMul *= 1.14;
  rig.root.scale.setScalar(sizeMul);

  // Ear lively spring bounce
  rig.earGroup.position.y = Math.sin(time * 3.1 + bobOffset) * 0.008 + ms.earBounce * 0.035;
  rig.earGroup.rotation.x = THREE.MathUtils.clamp(ms.earBounce * 0.42 - ms.walkBlend * 0.06, -0.26, 0.28);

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

  // Target Pose Channels (continuously damped below for zero-snap locomotion transitions!)
  const pivotH = rig.pivotH;
  let tHipLiftY = 0;
  let tBodyPitch = 0;
  let tBodyRoll = 0;
  let tSpinePitch = 0;
  let tSpineYaw = 0;
  let tHeadPitch = headPitch;
  let tHeadRoll = 0;
  let tHeadYaw = headYaw;
  let tLegLX = 0;
  let tLegLZ = -0.03;
  let tLegRX = 0;
  let tLegRZ = 0.03;
  let tKneeL = 0.05;
  let tKneeR = 0.05;
  let tFootL = 0;
  let tFootR = 0;
  let tArmLX = 0;
  let tArmLY = 0;
  let tArmLZ = -0.22;
  let tArmRX = 0;
  let tArmRY = 0;
  let tArmRZ = 0.22;
  let tElbowL = -0.2;
  let tElbowR = -0.2;
  let bodyYawExtra = 0;
  let snapPoseThisFrame = !ms.initialized;

  if (isHouseBedSleep) {
    snapPoseThisFrame = true;
    tHipLiftY = 0.2 + Math.sin(time * 1.6 + bobOffset) * 0.012;
    tBodyPitch = -Math.PI / 2 + 0.06;
    tBodyRoll = Math.sin(time * 1.6 + bobOffset) * 0.025;
    tHeadPitch = 0.08;
    tHeadRoll = Math.sin(time * 0.8 + bobOffset) * 0.09;
    tHeadYaw = headYaw + Math.sin(time * 0.8 + bobOffset) * 0.06;
    tLegLX = 0.05; tLegLZ = -0.04;
    tLegRX = 0.05; tLegRZ = 0.04;
    tKneeL = 0.08; tKneeR = 0.08;
    tFootL = 0.22; tFootR = 0.22;
    tArmLX = -0.12; tArmLZ = -0.28 + Math.sin(time * 1.6) * 0.03;
    tArmRX = -0.12; tArmRZ = 0.28 - Math.sin(time * 1.6) * 0.03;
    tElbowL = -0.26; tElbowR = -0.26;
  } else if (isHouseBath) {
    snapPoseThisFrame = true;
    const splash = Math.sin(time * 3.1 + bobOffset);
    tHipLiftY = -0.14 + Math.sin(time * 2.1 + bobOffset) * 0.02;
    tBodyPitch = -0.08 + Math.sin(time * 1.5) * 0.02;
    tBodyRoll = Math.sin(time * 1.2 + bobOffset) * 0.035;
    tHeadPitch = -0.06 + Math.sin(time * 1.4) * 0.03;
    tHeadRoll = Math.sin(time * 1.3 + bobOffset) * 0.07;
    tHeadYaw = headYaw + Math.sin(time * 1.4 + bobOffset) * 0.1;
    tLegLX = -1.32; tLegLZ = -0.1;
    tLegRX = -1.32; tLegRZ = 0.1;
    tKneeL = 0.75 + splash * 0.14; tKneeR = 0.75 - splash * 0.14;
    tFootL = 0.38 + splash * 0.1; tFootR = 0.38 - splash * 0.1;
    tArmLX = -0.36 + splash * 0.12; tArmLY = 0.15; tArmLZ = -0.58 + splash * 0.08;
    tArmRX = -0.36 - splash * 0.12; tArmRY = -0.15; tArmRZ = 0.58 - splash * 0.08;
    tElbowL = -0.48; tElbowR = -0.48;
  } else if (isHouseStargaze) {
    snapPoseThisFrame = true;
    const peer = Math.sin(time * 1.6 + bobOffset) * 0.025;
    tHipLiftY = 0.02 + Math.sin(time * 2.0 + bobOffset) * 0.008;
    tBodyPitch = 0.16 + peer * 0.4;
    tBodyRoll = Math.sin(time * 1.1 + bobOffset) * 0.02;
    tHeadPitch = -0.34 + peer * 0.5;
    tHeadRoll = 0.06;
    tHeadYaw = headYaw + Math.sin(time * 1.4 + bobOffset) * 0.1;
    tLegLX = -0.08; tLegLZ = -0.04;
    tLegRX = 0.1; tLegRZ = 0.04;
    tKneeL = 0.14; tKneeR = 0.08;
    tFootL = -0.06; tFootR = -0.18;
    tArmLX = -0.68 + peer; tArmLY = 0.22; tArmLZ = 0.14;
    tArmRX = -0.66 - peer; tArmRY = -0.22; tArmRZ = -0.14;
    tElbowL = -0.82; tElbowR = -0.82;
  } else if (isHouseSeatedMode) {
    snapPoseThisFrame = true;
    const sway = Math.sin(time * 2.0 + bobOffset) * 0.08;
    const isReading = housePose === 'read';
    const isPiano = housePose === 'piano';
    const isHarp = housePose === 'harp';
    const isFeast = housePose === 'feast';
    const isTea = housePose === 'tea';
    const isWriteSit = housePose === 'write';
    const isSwing = housePose === 'sit' && houseSpotId === 'sit_swing';

    tHipLiftY =
      -0.11 +
      (isSwing
        ? Math.abs(Math.sin(time * 1.2)) * 0.04
        : Math.sin(time * (isPiano || isHarp ? 4.4 : 2.2) + bobOffset) * (isPiano || isHarp ? 0.018 : 0.008));
    tBodyPitch = isReading || isWriteSit
      ? 0.12
      : isPiano
      ? 0.08 + Math.sin(time * 3.2) * 0.04
      : isSwing
      ? Math.sin(time * 1.2) * 0.14
      : isTea || isFeast
      ? 0.06 + Math.sin(time * 2.4) * 0.04
      : -0.03 + Math.sin(time * 1.5) * 0.015;
    tBodyRoll = isPiano || isHarp ? Math.sin(time * 2.6 + bobOffset) * 0.075 : Math.sin(time * 1.2 + bobOffset) * 0.025;
    tHeadPitch = isReading || isWriteSit
      ? 0.18
      : isTea && Math.sin(time * 2.1) > 0.25
      ? -0.16
      : -0.02 + Math.sin(time * 1.6) * 0.03;
    tHeadRoll = isPiano || isHarp ? Math.sin(time * 3.2) * 0.11 : Math.sin(time * 1.1 + bobOffset) * 0.045;
    tHeadYaw = headYaw + Math.sin(time * 1.4 + bobOffset) * 0.1;

    tLegLX = -1.42 + sway * 0.18; tLegLZ = -0.04;
    tLegRX = -1.42 - sway * 0.18; tLegRZ = 0.04;
    tKneeL = 1.24 + sway * 0.5; tKneeR = 1.24 - sway * 0.5;
    tFootL = 0.24 + sway * 0.2; tFootR = 0.24 - sway * 0.2;

    if (isPiano) {
      const keyL = Math.sin(time * 10.5);
      const keyR = Math.cos(time * 11.2);
      tArmLX = -0.56 + keyL * 0.14; tArmLY = 0.16 + Math.sin(time * 3.1) * 0.2; tArmLZ = 0.14;
      tArmRX = -0.56 + keyR * 0.14; tArmRY = -0.16 + Math.cos(time * 3.1) * 0.2; tArmRZ = -0.14;
      tElbowL = -0.88 + keyL * 0.12; tElbowR = -0.88 + keyR * 0.12;
    } else if (isHarp) {
      const strum = Math.sin(time * 4.4);
      tArmLX = -0.54 + strum * 0.12; tArmLY = 0.26 + strum * 0.24; tArmLZ = 0.18;
      tArmRX = -0.54 - strum * 0.12; tArmRY = -0.26 - strum * 0.24; tArmRZ = -0.18;
      tElbowL = -0.84; tElbowR = -0.84;
    } else if (isTea) {
      const sipping = Math.sin(time * 2.1) > 0.25;
      const whisk = Math.sin(time * 12);
      tArmLX = -0.42; tArmLY = 0.22; tArmLZ = 0.18;
      tArmRX = sipping ? -0.78 : -0.5 + whisk * 0.08; tArmRY = sipping ? -0.3 : -0.18 + whisk * 0.12; tArmRZ = -0.18;
      tElbowL = -0.72; tElbowR = sipping ? -1.16 : -0.78;
    } else if (isFeast) {
      const toast = Math.sin(time * 3.4);
      tArmLX = -0.36; tArmLY = 0.16; tArmLZ = -0.12;
      tArmRX = -0.68 + toast * 0.18; tArmRY = -0.2; tArmRZ = -0.16;
      tElbowL = -0.58; tElbowR = -0.92 + toast * 0.14;
    } else if (isWriteSit) {
      const conduct = Math.sin(time * 5.2);
      tArmLX = -0.44; tArmLY = 0.18; tArmLZ = 0.16;
      tArmRX = -0.58 + conduct * 0.16; tArmRY = -0.16 + Math.cos(time * 4.2) * 0.18; tArmRZ = -0.18;
      tElbowL = -0.78; tElbowR = -0.82;
    } else if (isReading) {
      tArmLX = -0.5; tArmLY = 0.24; tArmLZ = 0.2;
      tArmRX = -0.5; tArmRY = -0.24; tArmRZ = -0.2;
      tElbowL = -0.84; tElbowR = -0.84;
    } else {
      tArmLX = -0.24; tArmLY = 0.08; tArmLZ = -0.26 + Math.sin(time * 2.1) * 0.04;
      tArmRX = -0.24; tArmRY = -0.08; tArmRZ = 0.26 - Math.sin(time * 2.1) * 0.04;
      tElbowL = -0.52; tElbowR = -0.52;
    }
  } else if (isHouseStandingAction) {
    snapPoseThisFrame = true;
    tHipLiftY =
      housePose === 'plant' || housePose === 'tend_fire'
        ? -0.05 + Math.abs(Math.sin(time * 6.0)) * 0.03
        : housePose === 'pantry'
        ? 0.04 + Math.abs(Math.sin(time * 4.5)) * 0.04
        : housePose === 'clock' || housePose === 'wardrobe' || housePose === 'mirror'
        ? Math.abs(Math.sin(time * 5.2)) * 0.05
        : Math.sin(time * 3.2 + bobOffset) * 0.018;
    tHeadYaw =
      headYaw +
      (housePose === 'mirror' || housePose === 'wardrobe' || housePose === 'pantry' || housePose === 'feed_fish'
        ? Math.sin(time * 3.2) * 0.18
        : Math.sin(time * 1.4 + bobOffset) * 0.1);
    if (housePose === 'mirror') bodyYawExtra = Math.sin(time * 2.8) * 0.36;
    else if (housePose === 'water') bodyYawExtra = Math.sin(time * 2.5) * 0.24;

    tLegLX = 0.04; tLegLZ = -0.04;
    tLegRX = -0.04; tLegRZ = 0.04;
    tKneeL = 0.08; tKneeR = 0.08;
    tFootL = -0.06; tFootR = -0.04;

    if (housePose === 'paint') {
      const stroke = Math.sin(time * 5.2);
      const sweep = Math.cos(time * 3.8);
      bodyYawExtra = sweep * 0.06;
      tBodyPitch = 0.06; tBodyRoll = Math.sin(time * 2.2) * 0.05;
      tHeadPitch = -0.08; tHeadYaw = headYaw + sweep * 0.12; tHeadRoll = Math.sin(time * 1.9) * 0.09;
      tArmLX = -0.48; tArmLY = 0.3; tArmLZ = 0.2;
      tArmRX = -0.72 + stroke * 0.22; tArmRY = -0.18 + sweep * 0.26; tArmRZ = -0.16;
      tElbowL = -0.84; tElbowR = -0.68;
    } else if (housePose === 'water') {
      const pour = Math.sin(time * 3.8);
      tBodyPitch = 0.1; tBodyRoll = Math.sin(time * 2.5) * 0.06;
      tHeadPitch = 0.14;
      tArmLX = -0.25; tArmLZ = -0.32;
      tArmRX = -0.74 + pour * 0.12; tArmRY = -0.14; tArmRZ = 0.16;
      tElbowL = -0.28; tElbowR = -0.62;
    } else if (housePose === 'plant' || housePose === 'birdbath') {
      const pat = Math.sin(time * 6.5);
      tBodyPitch = 0.26 + pat * 0.05; tBodyRoll = Math.sin(time * 3.2) * 0.04;
      tHeadPitch = 0.18;
      tArmLX = -0.66 + pat * 0.2; tArmLY = 0.2; tArmLZ = 0.16;
      tArmRX = -0.7 - pat * 0.2; tArmRY = -0.2; tArmRZ = -0.16;
      tElbowL = -0.64; tElbowR = -0.64;
    } else if (housePose === 'tend_fire') {
      const poke = Math.sin(time * 5.8);
      tBodyPitch = 0.22 + poke * 0.04;
      tHeadPitch = 0.08;
      tArmLX = -0.32; tArmLY = 0.15; tArmLZ = -0.24;
      tArmRX = -0.68 + poke * 0.24; tArmRY = -0.18; tArmRZ = -0.12;
      tElbowL = -0.34; tElbowR = -0.56;
    } else if (housePose === 'clock') {
      tBodyPitch = -0.06; tBodyRoll = Math.sin(time * 2.2) * 0.05;
      tHeadPitch = -0.36 + Math.sin(time * 4.5) * 0.06; tHeadRoll = 0.12;
      tArmLX = -0.26; tArmLY = 0.12; tArmLZ = -0.28;
      tArmRX = -0.62; tArmRY = -0.22; tArmRZ = 0.2;
      tElbowL = -0.26; tElbowR = -0.72;
    } else if (housePose === 'wind_box') {
      const crank = time * 11.5;
      tBodyPitch = 0.18; tBodyRoll = Math.sin(time * 3.5) * 0.05;
      tHeadPitch = 0.16;
      tArmLX = -0.48; tArmLY = 0.22; tArmLZ = 0.18;
      tArmRX = -0.58 + Math.sin(crank) * 0.2; tArmRY = -0.18 + Math.cos(crank) * 0.2; tArmRZ = -0.18;
      tElbowL = -0.68; tElbowR = -0.74;
    } else if (housePose === 'cook' || housePose === 'brew') {
      const stir = time * 8.2;
      tBodyPitch = 0.1 + Math.sin(time * 3.0) * 0.04; tBodyRoll = Math.sin(time * 2.4) * 0.04;
      tHeadPitch = 0.08;
      tArmLX = -0.46; tArmLY = 0.2; tArmLZ = 0.16;
      tArmRX = -0.62 + Math.sin(stir) * 0.18; tArmRY = -0.15 + Math.cos(stir) * 0.2; tArmRZ = -0.18;
      tElbowL = -0.62; tElbowR = -0.72;
    } else if (housePose === 'pantry') {
      const reach = Math.sin(time * 5.2);
      tBodyPitch = -0.05; tBodyRoll = Math.sin(time * 3.2) * 0.05;
      tHeadPitch = -0.26;
      tArmLX = -0.28; tArmLY = 0.1; tArmLZ = -0.32;
      tArmRX = -1.75 + reach * 0.18; tArmRY = -0.12; tArmRZ = 0.2;
      tElbowL = -0.28; tElbowR = -0.34;
    } else if (housePose === 'icebox') {
      const nibble = Math.sin(time * 7.5);
      tBodyPitch = 0.06; tBodyRoll = Math.sin(time * 2.5) * 0.04;
      tHeadPitch = -0.08 + Math.max(0, nibble) * 0.08;
      tArmLX = -0.56; tArmLY = 0.16; tArmLZ = 0.18;
      tArmRX = -0.74 + nibble * 0.14; tArmRY = -0.28; tArmRZ = -0.2;
      tElbowL = -0.72; tElbowR = -1.05;
    } else if (housePose === 'wardrobe' || housePose === 'china') {
      const wave = Math.sin(time * 5.2);
      tBodyPitch = 0.08; tBodyRoll = Math.sin(time * 3.1) * 0.06;
      tHeadPitch = -0.08;
      tArmLX = -0.62 + wave * 0.14; tArmLY = 0.22; tArmLZ = 0.22;
      tArmRX = -0.62 - wave * 0.14; tArmRY = -0.22; tArmRZ = -0.22;
      tElbowL = -0.56; tElbowR = -0.56;
    } else if (housePose === 'mirror') {
      const primp = Math.sin(time * 6.5);
      tBodyPitch = 0.03; tBodyRoll = Math.sin(time * 2.8) * 0.08;
      tHeadPitch = -0.06; tHeadRoll = Math.sin(time * 3.0) * 0.11;
      tArmLX = -0.36; tArmLY = 0.12; tArmLZ = -0.4;
      tArmRX = -0.82 + primp * 0.14; tArmRY = -0.32; tArmRZ = 0.34 + primp * 0.12;
      tElbowL = -0.36; tElbowR = -0.98;
    } else if (housePose === 'spin_globe' || housePose === 'orrery') {
      const swipe = Math.sin(time * 7.0);
      tBodyPitch = 0.12; tBodyRoll = swipe * 0.05;
      tHeadPitch = -0.06;
      tArmLX = -0.42; tArmLY = 0.16; tArmLZ = 0.16;
      tArmRX = -0.72 + swipe * 0.24; tArmRY = -0.18 + Math.cos(time * 7.0) * 0.28; tArmRZ = -0.2;
      tElbowL = -0.48; tElbowR = -0.54;
    } else if (housePose === 'feed_fish') {
      const sprinkle = Math.sin(time * 10.5);
      tBodyPitch = 0.08; tBodyRoll = Math.sin(time * 3.0) * 0.04;
      tHeadPitch = -0.06;
      tArmLX = -0.28; tArmLY = 0.1; tArmLZ = -0.28;
      tArmRX = -0.76 + sprinkle * 0.18; tArmRY = -0.18 + Math.cos(time * 9) * 0.16; tArmRZ = -0.22;
      tElbowL = -0.34; tElbowR = -0.7;
    } else if (housePose === 'write') {
      const brush = Math.sin(time * 6.5);
      tBodyPitch = 0.18; tBodyRoll = Math.sin(time * 2.2) * 0.03;
      tHeadPitch = 0.18;
      tArmLX = -0.48; tArmLY = 0.22; tArmLZ = 0.18;
      tArmRX = -0.64 + brush * 0.14; tArmRY = -0.18 + Math.cos(time * 4.5) * 0.2; tArmRZ = -0.18;
      tElbowL = -0.72; tElbowR = -0.78;
    } else {
      const wave = Math.sin(time * 4.8);
      tBodyPitch = 0.12; tBodyRoll = Math.sin(time * 2.5) * 0.03;
      tHeadPitch = 0.04;
      tArmLX = -0.36; tArmLY = 0.15; tArmLZ = -0.26;
      tArmRX = -0.66 + wave * 0.16; tArmRY = -0.18; tArmRZ = 0.2;
      tElbowL = -0.4; tElbowR = -0.68;
    }
  } else if (isFishingMode) {
    snapPoseThisFrame = true;
    if (isFishingCelebrate) {
      const cheer = Math.sin(time * 9.5);
      bodyYawExtra = Math.sin(time * 6.5) * 0.24;
      tHipLiftY = 0.22 + Math.abs(Math.sin(time * 7.8)) * 0.24;
      tBodyPitch = -0.06; tBodyRoll = Math.sin(time * 6.5) * 0.08;
      tHeadPitch = -0.14 + Math.sin(time * 7.8) * 0.05; tHeadYaw = headYaw + Math.sin(time * 6.5) * 0.14; tHeadRoll = Math.sin(time * 6.5) * 0.11;
      tLegLX = -0.14 - Math.max(0, cheer) * 0.28; tLegLZ = -0.06;
      tLegRX = -0.14 - Math.max(0, -cheer) * 0.28; tLegRZ = 0.06;
      tKneeL = 0.24 + Math.max(0, cheer) * 0.44; tKneeR = 0.24 + Math.max(0, -cheer) * 0.44;
      tFootL = 0.1; tFootR = 0.1;
      tArmLX = -0.36; tArmLZ = -(1.75 + cheer * 0.32);
      tArmRX = -0.36; tArmRZ = 1.75 + cheer * 0.32;
      tElbowL = -0.42; tElbowR = -0.42;
    } else if (isFishingReel) {
      const crank = time * 14.5;
      const tugPump = Math.sin(time * 5.4);
      tHipLiftY = 0.19 + Math.abs(Math.sin(time * 5.2)) * 0.025;
      tBodyPitch = -0.22 + tugPump * 0.075; tBodyRoll = Math.sin(time * 5.4) * 0.055;
      tHeadPitch = 0.09 - tugPump * 0.05; tHeadYaw = headYaw + Math.sin(time * 5.2) * 0.06; tHeadRoll = Math.sin(time * 5.4) * 0.04;
      tLegLX = -1.12 + Math.sin(time * 8) * 0.08; tLegLZ = -0.04;
      tLegRX = -1.12 - Math.sin(time * 8) * 0.08; tLegRZ = 0.04;
      tKneeL = 1.18 + Math.sin(time * 8) * 0.14; tKneeR = 1.18 - Math.sin(time * 8) * 0.14;
      tFootL = 0.28; tFootR = 0.28;
      tArmLX = -0.62 + tugPump * 0.12; tArmLY = 0.2; tArmLZ = 0.2;
      tArmRX = -0.58 + Math.sin(crank) * 0.24; tArmRY = -0.2 + Math.cos(crank) * 0.15; tArmRZ = -0.22 + Math.cos(crank) * 0.12;
      tElbowL = -0.78; tElbowR = -0.92;
    } else {
      const dangleL = Math.sin(time * 2.1) * 0.14;
      const dangleR = Math.sin(time * 2.1 + 1.8) * 0.14;
      const calmHold = Math.sin(time * 2.1) * 0.04;
      tHipLiftY = 0.175 + Math.sin(time * 2.2) * 0.012;
      tBodyPitch = 0.05 + Math.sin(time * 1.9) * 0.02; tBodyRoll = Math.sin(time * 1.3) * 0.025;
      tHeadPitch = -0.05 + Math.sin(time * 1.5) * 0.03; tHeadYaw = headYaw + Math.sin(time * 0.95) * 0.11; tHeadRoll = Math.sin(time * 1.1) * 0.04;
      tLegLX = -1.38 + dangleL * 0.25; tLegLZ = -0.04;
      tLegRX = -1.38 + dangleR * 0.25; tLegRZ = 0.04;
      tKneeL = 1.12 + dangleL * 0.8; tKneeR = 1.12 + dangleR * 0.8;
      tFootL = 0.32 + dangleL * 0.4; tFootR = 0.32 + dangleR * 0.4;
      tArmLX = -0.48 + calmHold; tArmLY = 0.18; tArmLZ = 0.22;
      tArmRX = -0.48 + calmHold; tArmRY = -0.18; tArmRZ = -0.22;
      tElbowL = -0.7; tElbowR = -0.7;
    }
  } else if (isFlying || (isAirborne && (ms.flyBlend > 0.16 || ms.glideBlend > 0.16))) {
    // Unified Aerodynamic 3D Flight & Gliding (true YXZ heading-aligned pitch, clean banking, level head)
    const flyMove = THREE.MathUtils.clamp(ms.moveBlend, 0, 1);
    const flapPulse = Math.sin(ms.flyPhase);
    const flapCos = Math.cos(ms.flyPhase);
    const hoverFloat = Math.sin(time * 2.7 + bobOffset);
    const isActiveWing = Boolean(isFlying || isWingFlapping);
    const diveSwoop = THREE.MathUtils.clamp(-jumpVy * 0.2, 0, 1);
    const climbTilt = THREE.MathUtils.clamp(-jumpVy * 0.068, -0.42, 0.38);

    if (isActiveWing) {
      const hoverPitch = isSlime ? 0.1 + hoverFloat * 0.03 : 0.18 + hoverFloat * 0.035;
      const cruisePitch = isSlime ? 0.36 + ms.sprintBlend * 0.08 : 0.94 + ms.sprintBlend * 0.16;
      const flightPitch = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(hoverPitch, cruisePitch, flyMove) + climbTilt * (isSlime ? 0.45 : 1),
        isSlime ? -0.14 : -0.22,
        isSlime ? 0.52 : 1.24
      );

      tBodyPitch = flightPitch;
      tHipLiftY =
        pivotH * (1 - Math.cos(flightPitch)) +
        (1 - flyMove) * (0.06 + hoverFloat * 0.045) +
        flyMove * flapPulse * 0.018;
      tBodyRoll =
        ms.turnBank * (0.95 + flyMove * 0.25) +
        (1 - flyMove) * Math.sin(time * 1.9 + bobOffset) * 0.03;
      tSpinePitch = THREE.MathUtils.lerp(-0.03, -0.07, flyMove);
      tSpineYaw = 0;
      tHeadPitch = THREE.MathUtils.clamp(
        -0.1 - flightPitch * 0.78 - tSpinePitch * 0.5 + hoverFloat * 0.02,
        -1.05,
        0.14
      );
      tHeadYaw = headYaw * (1 - flyMove * 0.55);
      tHeadRoll = -tBodyRoll * 0.35;

      const kickFlutter = isWingFlapping ? Math.sin(ms.flyPhase * 1.5) * 0.1 : Math.sin(time * 4.2 + bobOffset) * 0.035;
      tLegLX = THREE.MathUtils.lerp(0.05 + hoverFloat * 0.05, 0.2 + ms.sprintBlend * 0.1 + kickFlutter, flyMove);
      tLegRX = THREE.MathUtils.lerp(0.18 - hoverFloat * 0.05, 0.28 + ms.sprintBlend * 0.1 - kickFlutter, flyMove);
      tLegLZ = -0.04;
      tLegRZ = 0.04;
      tKneeL = THREE.MathUtils.lerp(0.38 + hoverFloat * 0.06, 0.14 + diveSwoop * 0.08, flyMove);
      tKneeR = THREE.MathUtils.lerp(0.52 - hoverFloat * 0.06, 0.24 + diveSwoop * 0.08, flyMove);
      tFootL = THREE.MathUtils.lerp(0.42, 0.72, flyMove);
      tFootR = THREE.MathUtils.lerp(0.48, 0.76, flyMove);

      const flapCounter = isWingFlapping ? flapCos * 0.18 : Math.sin(time * 4.0 + bobOffset) * 0.04;
      tArmLX = THREE.MathUtils.lerp(-0.26 + hoverFloat * 0.05, 0.38 + ms.sprintBlend * 0.22 + flapCounter, flyMove);
      tArmRX = tArmLX;
      const wingSpread =
        THREE.MathUtils.lerp(0.68, 0.56 - ms.sprintBlend * 0.16 - diveSwoop * 0.14, flyMove) +
        (isWingFlapping ? flapPulse * 0.24 : 0);
      tArmLZ = -wingSpread;
      tArmRZ = wingSpread;
      tElbowL = THREE.MathUtils.lerp(-0.34, -0.2 - ms.sprintBlend * 0.08, flyMove);
      tElbowR = tElbowL;
    } else {
      // Aerodynamic Wind-Glider Pose (double-jump / surface glide: arms sweep out catching airflow, clean banking)
      const glidePitch = isSlime
        ? THREE.MathUtils.lerp(0.14, 0.38, flyMove)
        : THREE.MathUtils.clamp(
            THREE.MathUtils.lerp(0.26, 0.74 + ms.sprintBlend * 0.14, flyMove) + climbTilt * 0.75,
            0.08,
            1.05
          );
      tBodyPitch = glidePitch;
      tHipLiftY = pivotH * (1 - Math.cos(glidePitch)) + 0.04 + hoverFloat * 0.025;
      tBodyRoll = ms.turnBank * (0.95 + flyMove * 0.28) + Math.sin(time * 3.1 + bobOffset) * 0.03;
      tSpinePitch = -0.06;
      tSpineYaw = 0;
      tHeadPitch = THREE.MathUtils.clamp(-0.12 - glidePitch * 0.76, -0.92, 0.12);
      tHeadYaw = headYaw * (1 - flyMove * 0.5);
      tHeadRoll = -tBodyRoll * 0.35;

      const trailKick = Math.sin(time * 6.4 + bobOffset) * 0.07;
      tLegLX = 0.18 + flyMove * 0.14 + trailKick;
      tLegRX = 0.3 + flyMove * 0.14 - trailKick;
      tLegLZ = -0.045;
      tLegRZ = 0.045;
      tKneeL = 0.34 - flyMove * 0.1;
      tKneeR = 0.48 - flyMove * 0.12;
      tFootL = 0.58;
      tFootR = 0.64;

      const windFlutter = Math.sin(time * 6.8 + bobOffset) * 0.05;
      tArmLX = THREE.MathUtils.lerp(-0.45, -0.25 + diveSwoop * 0.45, flyMove);
      tArmRX = tArmLX;
      const gliderSpan = 1.16 - diveSwoop * 0.28 + windFlutter;
      tArmLZ = -gliderSpan;
      tArmRZ = gliderSpan;
      tElbowL = -0.3;
      tElbowR = -0.3;
    }
  } else if (isAirborne) {
    // True Airborne Jump Arc: expressive upward tuck & downward brace
    const riseBlend = THREE.MathUtils.clamp(jumpVy * 0.085, -1, 1);
    tBodyPitch = THREE.MathUtils.clamp(-jumpVy * 0.036, -0.16, 0.18);
    tHipLiftY = pivotH * (1 - Math.cos(tBodyPitch));
    tBodyRoll = ms.turnBank * 0.95;
    tHeadPitch = THREE.MathUtils.clamp(-0.1 - jumpVy * 0.015, -0.26, 0.08);
    tHeadRoll = ms.turnBank * 0.24;

    tLegLX = THREE.MathUtils.lerp(0.18, -0.58, Math.max(0, riseBlend));
    tLegRX = THREE.MathUtils.lerp(-0.14, 0.26, Math.max(0, riseBlend));
    tKneeL = THREE.MathUtils.lerp(0.32, 0.88, Math.max(0, riseBlend));
    tKneeR = THREE.MathUtils.lerp(0.42, 0.46, Math.max(0, riseBlend));
    tFootL = 0.26;
    tFootR = 0.34;
    tArmLX = THREE.MathUtils.lerp(-0.22, -0.52, Math.max(0, riseBlend));
    tArmRX = THREE.MathUtils.lerp(-0.22, -0.46, Math.max(0, riseBlend));
    tArmLZ = -0.96;
    tArmRZ = 0.96;
    tElbowL = -0.44;
    tElbowR = -0.44;
  } else if (isSwimming || isDiving || ms.diveBlend > 0.12) {
    // True 3D Swimming & Underwater Diving (accumulated phase, waterline-locked depth, zero gimbal twist)
    const vertMove = isDiving ? THREE.MathUtils.clamp(Math.abs(jumpVy) * 0.55, 0, 1) : 0;
    const swimActive = THREE.MathUtils.clamp(Math.max(ms.moveBlend, vertMove), 0, 1);
    const sPh = ms.swimPhase;
    const bob = Math.sin(sPh * 0.5 + bobOffset);

    if (isDiving || ms.diveBlend > 0.35) {
      // Underwater Dive: Neutral-buoyancy streamlined breaststroke & dolphin/flutter propulsion
      const depthClear = THREE.MathUtils.clamp(jumpZ / 0.55, 0, 1);
      const divePitchScale = jumpVy > 0 ? 1.0 : 0.62 + 0.38 * depthClear;
      const vertDivePitch = THREE.MathUtils.clamp(-jumpVy * 0.15, -0.68, 0.68) * divePitchScale;
      const baseDivePitch = isSlime
        ? THREE.MathUtils.lerp(0.16, 0.42, swimActive)
        : THREE.MathUtils.lerp(0.42, isSprinting ? 1.24 : 1.14, swimActive);
      tBodyPitch = THREE.MathUtils.clamp(baseDivePitch + vertDivePitch * (isSlime ? 0.5 : 1), -0.25, isSlime ? 0.55 : 1.38);
      tHipLiftY = pivotH * (1 - Math.cos(tBodyPitch)) + 0.04 + bob * 0.03;
      tBodyRoll =
        THREE.MathUtils.lerp(Math.sin(sPh * 0.5) * 0.035, Math.sin(sPh * 0.5) * 0.09, swimActive) +
        ms.turnBank * 0.95;
      tSpinePitch = THREE.MathUtils.lerp(-0.04, -0.08, swimActive);
      tSpineYaw = swimActive * Math.sin(sPh) * 0.1;
      tHeadPitch = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(-0.18, isSlime ? -0.38 : -0.88, swimActive) - vertDivePitch * 0.52,
        -1.06,
        0.18
      );
      tHeadYaw = headYaw * (1 - swimActive * 0.55);
      tHeadRoll = -tBodyRoll * 0.32;

      const kickAmp = THREE.MathUtils.lerp(0.14, 0.34, swimActive);
      const kick = Math.sin(sPh * 1.55) * kickAmp;
      tLegLX = 0.2 + kick;
      tLegRX = 0.2 - kick;
      tLegLZ = -0.045;
      tLegRZ = 0.045;
      tKneeL = 0.22 + Math.max(0, -kick) * 0.72;
      tKneeR = 0.22 + Math.max(0, kick) * 0.72;
      tFootL = 0.72;
      tFootR = 0.72;

      // Full wide breaststroke: forward glide reach -> wide outward water scoop -> narrow hip tuck -> shoot forward
      const ph = sPh * 0.85;
      const pullWave = Math.sin(ph);
      const glideWave = Math.cos(ph);
      const scull = Math.sin(sPh * 0.9);
      tArmLX = THREE.MathUtils.lerp(-0.48, -1.4 - glideWave * 0.85, swimActive);
      tArmRX = tArmLX;
      tArmLY = THREE.MathUtils.lerp(0.08, -0.22 * Math.max(0, pullWave), swimActive);
      tArmRY = -tArmLY;
      tArmLZ = THREE.MathUtils.lerp(-0.74 + scull * 0.22, -0.2 - Math.max(0, pullWave) * 0.96, swimActive);
      tArmRZ = THREE.MathUtils.lerp(0.74 - scull * 0.22, 0.2 + Math.max(0, pullWave) * 0.96, swimActive);
      tElbowL = THREE.MathUtils.lerp(-0.4, -0.22 - Math.max(0, pullWave) * 0.54, swimActive);
      tElbowR = tElbowL;
    } else {
      // Surface Water: True Waterline-Locked Transition (Head/Eyes cleanly above water <-> Skimming Freestyle Crawl)
      const crawlPitch = isSlime ? 0.45 : isSprinting ? 1.18 : 1.1;
      const treadPitch = 0.08 + bob * 0.02;
      tBodyPitch = THREE.MathUtils.lerp(treadPitch, crawlPitch, swimActive);

      // Anchor neck/upper-chest cleanly above water surface so head is never buried below lake level
      const torsoUpperH = isSlime ? 0.22 : 1.11;
      const targetUpperLocalY = isSlime
        ? THREE.MathUtils.lerp(-0.1, -0.05, swimActive)
        : THREE.MathUtils.lerp(0.32, 0.24, swimActive);
      tHipLiftY =
        targetUpperLocalY -
        torsoUpperH * Math.cos(tBodyPitch) +
        (1 - swimActive) * (bob * 0.025) +
        swimActive * Math.sin(sPh * 2.0) * 0.014;

      const strokeL = sPh;
      const bodyRollCrawl = -Math.sin(strokeL) * (isSlime ? 0.08 : 0.16);
      tBodyRoll = THREE.MathUtils.lerp(Math.sin(sPh * 0.5) * 0.04, bodyRollCrawl, swimActive) + ms.turnBank * 0.95;
      tSpinePitch = THREE.MathUtils.lerp(-0.04, -0.06, swimActive);
      tSpineYaw = swimActive * Math.sin(strokeL) * 0.18;
      tHeadPitch = THREE.MathUtils.lerp(-0.08 + bob * 0.02, isSlime ? -0.36 : -0.92, swimActive);
      tHeadYaw = headYaw * (1 - swimActive * 0.65) + swimActive * Math.sin(strokeL) * 0.08;
      tHeadRoll = -bodyRollCrawl * 0.45 * swimActive - ms.turnBank * 0.35;

      const treadLegX = -0.32 + bob * 0.24;
      const crawlKick = Math.sin(sPh * 2.0) * 0.32;
      tLegLX = THREE.MathUtils.lerp(treadLegX, 0.14 + crawlKick, swimActive);
      tLegRX = THREE.MathUtils.lerp(-0.32 - bob * 0.24, 0.14 - crawlKick, swimActive);
      tLegLZ = THREE.MathUtils.lerp(-0.08, -0.045, swimActive);
      tLegRZ = THREE.MathUtils.lerp(0.08, 0.045, swimActive);
      tKneeL = THREE.MathUtils.lerp(0.64 - bob * 0.24, 0.2 + Math.max(0, -crawlKick) * 0.64, swimActive);
      tKneeR = THREE.MathUtils.lerp(0.64 + bob * 0.24, 0.2 + Math.max(0, crawlKick) * 0.64, swimActive);
      tFootL = THREE.MathUtils.lerp(0.45, 0.72, swimActive);
      tFootR = tFootL;

      // Damped baseline for treading & smooth arm-flare / athletic elbow bend synced with 360° crawl cycle
      const treadArmLX = -0.22 + Math.cos(sPh) * 0.18;
      const treadArmRX = -0.22 - Math.cos(sPh) * 0.18;
      const treadArmZ = 0.94 + bob * 0.18;
      const flareL = Math.max(0, Math.sin(strokeL));
      const flareR = Math.max(0, -Math.sin(strokeL));
      const overAirL = Math.max(0, -Math.cos(strokeL));
      const overAirR = Math.max(0, Math.cos(strokeL));
      const crawlArmLZ = -(0.18 + flareL * 0.48 + overAirL * 0.22);
      const crawlArmRZ = 0.18 + flareR * 0.48 + overAirR * 0.22;
      const crawlElbowL = -0.22 - overAirL * 0.28 - flareL * 0.28;
      const crawlElbowR = -0.22 - overAirR * 0.28 - flareR * 0.28;

      tArmLX = treadArmLX;
      tArmRX = treadArmRX;
      tArmLZ = THREE.MathUtils.lerp(-treadArmZ, crawlArmLZ, swimActive);
      tArmRZ = THREE.MathUtils.lerp(treadArmZ, crawlArmRZ, swimActive);
      tElbowL = THREE.MathUtils.lerp(-0.44, crawlElbowL, swimActive);
      tElbowR = THREE.MathUtils.lerp(-0.44, crawlElbowR, swimActive);
    }
  } else {
    // Grounded Idle, Walking & Sprinting (natural foot-planted contact, hip drop on extension, swing knee clearance)
    const wb = ms.walkBlend;
    const sb = ms.sprintBlend;
    const phase = ms.stridePhase + bobOffset;
    const stride = Math.sin(phase) * wb;
    const swingClearL = Math.max(0, Math.cos(phase)) * wb;
    const swingClearR = Math.max(0, -Math.cos(phase)) * wb;
    const walkLean = (0.055 + sb * 0.11) * wb;

    // Subtle grounded weight drop during stride extension so soles remain anchored on terrain (no moon-bounce hop!)
    const isMerfolkGlide = Boolean(opts.merfolkStudioPreview) && opts.merfolkPose === 'glide';
    const isMerfolkFloat = Boolean(opts.merfolkStudioPreview) && opts.merfolkPose === 'float';
    const walkVertical = (-Math.abs(stride) * (0.036 + sb * 0.038) + Math.abs(Math.cos(phase)) * 0.014) * wb;
    const idleVertical = isMerfolkGlide
      ? 0.14 + Math.sin(time * 2.2 + bobOffset) * 0.06
      : isMerfolkFloat || isFloating
      ? 0.18 + Math.sin(time * 2.0 + bobOffset) * 0.08
      : isSleeping
      ? -0.02 + Math.sin(time * 1.5 + bobOffset) * 0.012
      : isDancing || isCheering
      ? Math.abs(Math.sin(time * 6.8 + bobOffset)) * (isCheering ? 0.18 : 0.14)
      : isTwirling
      ? Math.abs(Math.sin(time * 5.2 + bobOffset)) * 0.09
      : isWinking || isWhistling
      ? Math.abs(Math.sin(time * 4.4 + bobOffset)) * 0.045
      : isStargazing
      ? 0.12 + Math.sin(time * 2.5 + bobOffset) * 0.06
      : Math.max(0, Math.sin(time * 2.8 + bobOffset)) * 0.018;
    tHipLiftY = THREE.MathUtils.lerp(idleVertical, walkVertical, wb);

    tSpineYaw = isMerfolkFloat
      ? Math.sin(time * 1.3 + bobOffset) * 0.08
      : isMerfolkGlide
      ? Math.sin(time * 1.9 + bobOffset) * 0.06
      : wb * -stride * (0.14 + sb * 0.12);
    tSpinePitch = isMerfolkGlide ? -0.14 : isMerfolkFloat ? -0.08 : wb * (0.035 + sb * 0.06);

    tBodyPitch = isMerfolkGlide
      ? 0.68 + Math.sin(time * 1.9 + bobOffset) * 0.05
      : isMerfolkFloat
      ? -0.1 + Math.sin(time * 1.5 + bobOffset) * 0.06
      : isBowing
      ? 0.34 * (0.5 + 0.5 * Math.sin(time * 2.4 + bobOffset))
      : isSleeping
      ? 0.12
      : isSheltering
      ? 0.12
      : isStargazing
      ? -0.08
      : walkLean;
    tBodyRoll =
      (isMerfolkFloat
        ? Math.sin(time * 1.15 + bobOffset) * 0.08
        : isMerfolkGlide
        ? Math.sin(time * 1.45 + bobOffset) * 0.07
        : wb > 0.04
        ? Math.sin(phase) * 0.035 * wb
        : isDancing
        ? Math.sin(time * 3.4 + bobOffset) * 0.14
        : isSleeping
        ? 0.05 + Math.sin(time * 1.4 + bobOffset) * 0.02
        : Math.sin(time * 1.8 + bobOffset) * 0.025) + ms.turnBank;
    if (isTwirling) bodyYawExtra = time * 4.2;
    else if (isDancing && !isMoving) bodyYawExtra = Math.sin(time * 3.4 + bobOffset) * 0.28;

    tHeadYaw =
      headYaw +
      (isPondering
        ? -0.18
        : !isMoving && !isWaving && !isTwirling && !isBowing
        ? Math.sin(time * 1.45 + bobOffset) * 0.12
        : 0);
    tHeadPitch =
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
        : -walkLean * 0.6 + Math.sin(time * 2.4 + bobOffset) * 0.03);
    tHeadRoll = isDancing
      ? Math.sin(time * 3.4 + bobOffset) * 0.12
      : isPondering
      ? -0.16
      : isWinking
      ? 0.18
      : isSleeping
      ? 0.12
      : isWhistling
      ? Math.sin(time * 3.8 + bobOffset) * 0.14
      : Math.sin(time * 1.6 + bobOffset * 1.7) * 0.045 + ms.turnBank * 0.22;

    const hipAmp = (0.52 + sb * 0.34) * THREE.MathUtils.clamp(ms.moveBlend, 0.35, 1.15);
    tLegLX = -stride * hipAmp;
    tLegRX = stride * hipAmp;
    tLegLZ = -0.03;
    tLegRZ = 0.03;
    tKneeL = wb * (0.08 + swingClearL * (0.64 + sb * 0.44) + Math.max(0, -stride) * 0.12) + (1 - wb) * 0.05;
    tKneeR = wb * (0.08 + swingClearR * (0.64 + sb * 0.44) + Math.max(0, stride) * 0.12) + (1 - wb) * 0.05;
    // Counter-pitch ankles keep planted foot flat on terrain during stance while toes drop slightly during push-off
    tFootL = THREE.MathUtils.clamp(-tLegLX - tKneeL * 0.48 + swingClearL * 0.22, -0.45, 0.42);
    tFootR = THREE.MathUtils.clamp(-tLegRX - tKneeR * 0.48 + swingClearR * 0.22, -0.45, 0.42);

    if (opts.merfolkStudioPreview && opts.merfolkPose === 'glide') {
      const sway = Math.sin(time * 2.1 + bobOffset) * 0.09;
      tHeadPitch = -0.46 + Math.sin(time * 1.8 + bobOffset) * 0.04;
      tArmLX = 0.36; tArmLZ = -0.78 - sway;
      tArmRX = 0.36; tArmRZ = 0.78 + sway;
      tElbowL = -0.22; tElbowR = -0.22;
    } else if (opts.merfolkStudioPreview && opts.merfolkPose === 'float') {
      const drift = Math.sin(time * 1.7 + bobOffset) * 0.16;
      tHeadPitch = -0.06 + Math.sin(time * 1.4 + bobOffset) * 0.04;
      tArmLX = -0.26 + drift * 0.5; tArmLZ = -0.92 - drift * 0.45;
      tArmRX = -0.26 - drift * 0.5; tArmRZ = 0.92 + drift * 0.45;
      tElbowL = -0.34 - Math.abs(drift) * 0.35; tElbowR = -0.34 - Math.abs(drift) * 0.35;
    } else if (isWaving && !isMoving) {
      tArmLX = -0.12; tArmLZ = -0.26;
      tArmRX = -0.42; tArmRZ = 2.15 + Math.sin(time * 10 + bobOffset) * 0.32;
      tElbowL = -0.24; tElbowR = -0.48 + Math.sin(time * 10 + bobOffset) * 0.18;
    } else if ((isDancing || isCheering) && !isMoving) {
      const cheer = Math.sin(time * 6.8 + bobOffset);
      const lift = (isCheering ? 1.82 : 1.25) + cheer * 0.42;
      tArmLX = -0.32; tArmLZ = -lift;
      tArmRX = -0.32; tArmRZ = lift;
      tElbowL = -0.44; tElbowR = -0.44;
    } else if (isTwirling) {
      tArmLX = -0.22; tArmLZ = -1.28;
      tArmRX = -0.22; tArmRZ = 1.28;
      tElbowL = -0.34; tElbowR = -0.34;
    } else if (isPondering) {
      tArmLX = -0.32; tArmLZ = 0.26;
      tArmRX = -0.74; tArmRZ = -0.28;
      tElbowL = -0.56; tElbowR = -1.14;
    } else if (isWinking) {
      tArmLX = -0.16; tArmLZ = -0.34;
      tArmRX = -0.44; tArmRZ = 1.52;
      tElbowL = -0.26; tElbowR = -0.68;
    } else if (isFloating) {
      const fSway = Math.sin(time * 2.6 + bobOffset) * 0.14;
      tArmLX = -0.24; tArmLZ = -1.08 + fSway;
      tArmRX = -0.24; tArmRZ = 1.08 - fSway;
      tElbowL = -0.36; tElbowR = -0.36;
    } else if (isYawning) {
      const yLift = 1.92 + Math.sin(time * 2.2) * 0.16;
      tArmLX = -0.32; tArmLZ = -yLift;
      tArmRX = -0.32; tArmRZ = yLift;
      tElbowL = -0.52; tElbowR = -0.52;
    } else if (isHugging) {
      const hPulse = Math.sin(time * 3.2 + bobOffset) * 0.12;
      tArmLX = -0.72; tArmLZ = 0.18 + hPulse;
      tArmRX = -0.72; tArmRZ = -0.18 - hPulse;
      tElbowL = -0.82; tElbowR = -0.82;
    } else if (isBowing) {
      tArmLX = -0.18; tArmLZ = -0.2;
      tArmRX = -0.18; tArmRZ = 0.2;
      tElbowL = -0.28; tElbowR = -0.28;
    } else if (isSleeping) {
      tArmLX = -0.28; tArmLZ = -0.22;
      tArmRX = -0.28; tArmRZ = 0.22;
      tElbowL = -0.38; tElbowR = -0.38;
    } else if (isWhistling) {
      const wSwing = Math.sin(time * 3.8 + bobOffset) * 0.2;
      tArmLX = 0.32 + wSwing; tArmLZ = -0.24;
      tArmRX = 0.32 - wSwing; tArmRZ = 0.24;
      tElbowL = -0.34; tElbowR = -0.34;
    } else if (isShivering || isSheltering) {
      const hugTuck = isShivering ? Math.sin(time * 22 + bobOffset) * 0.08 : 0;
      tArmLX = -0.52; tArmLY = 0.18; tArmLZ = 0.36 + hugTuck;
      tArmRX = -0.52; tArmRY = -0.18; tArmRZ = -0.36 - hugTuck;
      tElbowL = -0.88; tElbowR = -0.88;
    } else {
      const idleSwing = Math.sin(time * 2.4 + bobOffset) * 0.06 * (1 - wb);
      const baseSpread = (sp === 'penguin' ? 0.36 : 0.22) + sb * 0.12;
      const armPump = (0.56 + sb * 0.36) * THREE.MathUtils.clamp(ms.moveBlend, 0.35, 1.15);
      tArmLX = stride * armPump + idleSwing;
      tArmRX = -stride * armPump - idleSwing;
      tArmLZ = -baseSpread;
      tArmRZ = baseSpread;
      tElbowL = -(0.18 + wb * (0.28 + sb * 0.38 + Math.max(0, -stride) * 0.22));
      tElbowR = -(0.18 + wb * (0.28 + sb * 0.38 + Math.max(0, stride) * 0.22));
    }
  }

  // Smooth exponential damping across all pose channels (silky walk<->jump<->fly<->swim<->dive transitions!)
  if (snapPoseThisFrame || dt <= 0.0001) {
    ms.bodyPitch = tBodyPitch;
    ms.bodyRoll = tBodyRoll;
    ms.hipLiftY = tHipLiftY;
    ms.spinePitch = tSpinePitch;
    ms.spineYaw = tSpineYaw;
    ms.headPitch = tHeadPitch;
    ms.headRoll = tHeadRoll;
    ms.headYawPose = tHeadYaw;
    ms.legLX = tLegLX; ms.legLZ = tLegLZ;
    ms.legRX = tLegRX; ms.legRZ = tLegRZ;
    ms.kneeL = tKneeL; ms.kneeR = tKneeR;
    ms.footL = tFootL; ms.footR = tFootR;
    ms.armLX = tArmLX; ms.armLY = tArmLY; ms.armLZ = tArmLZ;
    ms.armRX = tArmRX; ms.armRY = tArmRY; ms.armRZ = tArmRZ;
    ms.elbowL = tElbowL; ms.elbowR = tElbowR;
    ms.initialized = true;
  } else {
    const bodyLam = 15;
    const limbLam = 20;
    ms.bodyPitch = THREE.MathUtils.damp(ms.bodyPitch, tBodyPitch, bodyLam, dt);
    ms.bodyRoll = THREE.MathUtils.damp(ms.bodyRoll, tBodyRoll, bodyLam, dt);
    ms.hipLiftY = THREE.MathUtils.damp(ms.hipLiftY, tHipLiftY, bodyLam, dt);
    ms.spinePitch = THREE.MathUtils.damp(ms.spinePitch, tSpinePitch, bodyLam, dt);
    ms.spineYaw = THREE.MathUtils.damp(ms.spineYaw, tSpineYaw, bodyLam, dt);
    ms.headPitch = THREE.MathUtils.damp(ms.headPitch, tHeadPitch, bodyLam, dt);
    ms.headRoll = THREE.MathUtils.damp(ms.headRoll, tHeadRoll, bodyLam, dt);
    ms.headYawPose = THREE.MathUtils.damp(ms.headYawPose, tHeadYaw, bodyLam, dt);

    ms.legLX = THREE.MathUtils.damp(ms.legLX, tLegLX, limbLam, dt);
    ms.legLZ = THREE.MathUtils.damp(ms.legLZ, tLegLZ, limbLam, dt);
    ms.legRX = THREE.MathUtils.damp(ms.legRX, tLegRX, limbLam, dt);
    ms.legRZ = THREE.MathUtils.damp(ms.legRZ, tLegRZ, limbLam, dt);
    ms.kneeL = THREE.MathUtils.damp(ms.kneeL, tKneeL, limbLam, dt);
    ms.kneeR = THREE.MathUtils.damp(ms.kneeR, tKneeR, limbLam, dt);
    ms.footL = THREE.MathUtils.damp(ms.footL, tFootL, limbLam, dt);
    ms.footR = THREE.MathUtils.damp(ms.footR, tFootR, limbLam, dt);

    ms.armLX = THREE.MathUtils.damp(ms.armLX, tArmLX, limbLam, dt);
    ms.armLY = THREE.MathUtils.damp(ms.armLY, tArmLY, limbLam, dt);
    ms.armLZ = THREE.MathUtils.damp(ms.armLZ, tArmLZ, limbLam, dt);
    ms.armRX = THREE.MathUtils.damp(ms.armRX, tArmRX, limbLam, dt);
    ms.armRY = THREE.MathUtils.damp(ms.armRY, tArmRY, limbLam, dt);
    ms.armRZ = THREE.MathUtils.damp(ms.armRZ, tArmRZ, limbLam, dt);
    ms.elbowL = THREE.MathUtils.damp(ms.elbowL, tElbowL, limbLam, dt);
    ms.elbowR = THREE.MathUtils.damp(ms.elbowR, tElbowR, limbLam, dt);
  }

  const hop = ms.hipLiftY;
  const airStretch = isAirborne && !isFlying ? THREE.MathUtils.clamp(jumpVy * 0.028, -0.09, 0.14) : 0;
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
    ? Math.sin(ms.swimPhase) * 0.028
    : isMoving || emoteAnim === 'walk'
    ? Math.sin(ms.stridePhase * 2 + bobOffset) * 0.035 * ms.walkBlend
    : isDancing || isCheering
    ? Math.sin(time * 13.6 + bobOffset) * 0.06
    : isSheltering
    ? 0.05 + Math.sin(time * 4 + bobOffset) * 0.015
    : Math.sin(time * 2.8 + bobOffset) * 0.018;

  const totalSquash = squash + ms.landSquash;
  const shiverX = isShivering ? Math.sin(time * 26 + bobOffset) * 0.025 : 0;
  const swingExtraZ = isHouseSeatedMode && houseSpotId === 'sit_swing' ? Math.sin(time * 1.2) * 0.14 : 0;

  rig.bodyPivot.position.set(shiverX, (isHousePoseMode ? 0 : jumpZ) + hop, (isHouseBedSleep ? 0.34 : 0) + swingExtraZ);
  rig.bodyPivot.scale.set(1 + totalSquash * 0.85, 1 - totalSquash, 1 + totalSquash * 0.85);
  rig.bodyPivot.rotation.set(ms.bodyPitch, facingYaw + bodyYawExtra, ms.bodyRoll);

  rig.spinePivot.position.set(0, rig.spineBaseY, 0);
  rig.spinePivot.rotation.set(ms.spinePitch, ms.spineYaw, 0);

  rig.headGroup.rotation.set(ms.headPitch, ms.headYawPose, ms.headRoll);

  rig.leftArmPivot.position.set(-rig.armBaseX, rig.shoulderBaseY, 0.01);
  rig.rightArmPivot.position.set(rig.armBaseX, rig.shoulderBaseY, 0.01);
  rig.leftLegPivot.position.set(-rig.hipBaseX, rig.hipBaseY, 0.01);
  rig.rightLegPivot.position.set(rig.hipBaseX, rig.hipBaseY, 0.01);
  rig.leftKneePivot.position.set(0, rig.kneeBaseY, 0);
  rig.rightKneePivot.position.set(0, rig.kneeBaseY, 0);
  rig.leftFoot.position.set(0, rig.footBaseY, 0.028);
  rig.rightFoot.position.set(0, rig.footBaseY, 0.028);

  rig.leftLegPivot.rotation.set(ms.legLX, 0, ms.legLZ);
  rig.rightLegPivot.rotation.set(ms.legRX, 0, ms.legRZ);
  rig.leftKneePivot.rotation.set(ms.kneeL, 0, 0);
  rig.rightKneePivot.rotation.set(ms.kneeR, 0, 0);
  rig.leftFoot.rotation.set(ms.footL, 0, 0);
  rig.rightFoot.rotation.set(ms.footR, 0, 0);

  rig.leftArmPivot.rotation.set(ms.armLX, ms.armLY, ms.armLZ);
  rig.rightArmPivot.rotation.set(ms.armRX, ms.armRY, ms.armRZ);
  rig.leftElbowPivot.rotation.set(ms.elbowL, 0, 0);
  rig.rightElbowPivot.rotation.set(ms.elbowR, 0, 0);

  // Continuous 360° freestyle crawl rotation overlay (bypasses scalar ±π wrap damping lock!)
  const crawlSpinWeight =
    !isFishingMode && !isHousePoseMode
      ? ms.swimBlend * (1 - ms.diveBlend) * (1 - ms.airBlend) * THREE.MathUtils.clamp(ms.moveBlend, 0, 1)
      : 0;
  if (crawlSpinWeight > 0.01) {
    const rawL = ms.swimPhase % (Math.PI * 2);
    const wrapL = rawL > Math.PI ? rawL - Math.PI * 2 : rawL < -Math.PI ? rawL + Math.PI * 2 : rawL;
    const rawR = (ms.swimPhase + Math.PI) % (Math.PI * 2);
    const wrapR = rawR > Math.PI ? rawR - Math.PI * 2 : rawR < -Math.PI ? rawR + Math.PI * 2 : rawR;
    const diffL = ((wrapL - ms.armLX + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const diffR = ((wrapR - ms.armRX + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    rig.leftArmPivot.rotation.x = ms.armLX + diffL * crawlSpinWeight;
    rig.rightArmPivot.rotation.x = ms.armRX + diffR * crawlSpinWeight;
  }

  // Expressive spell cast wand/arm sweep & upward poise (blends smoothly even while moving/flying)
  const castAge = opts.spellCastAge;
  if (
    !isHousePoseMode &&
    !isFishingMode &&
    castAge !== undefined &&
    castAge >= 0 &&
    castAge < 0.52
  ) {
    const castArc = Math.sin((castAge / 0.52) * Math.PI);
    rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
      rig.rightArmPivot.rotation.x,
      -1.85,
      castArc
    );
    rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(
      rig.rightArmPivot.rotation.z,
      0.68,
      castArc * 0.85
    );
    rig.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(
      rig.rightElbowPivot.rotation.x,
      -0.28,
      castArc
    );
    rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(
      rig.leftArmPivot.rotation.z,
      -0.78,
      castArc * 0.45
    );
    rig.bodyPivot.rotation.x -= 0.09 * castArc;
    rig.headGroup.rotation.x -= 0.14 * castArc;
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
        rig.fishingRodGroup.position.set(0.28, 0.1, 0.18);
        rig.fishingRodGroup.rotation.set(0, 0.14, -0.24);
        rig.fishingRodBasePivot.rotation.set(-0.52 + Math.sin(time * 7) * 0.06, 0, 0);
        rig.fishingRodMidPivot.rotation.set(0.06, 0, 0);
        rig.fishingRodTipPivot.rotation.set(0.08, 0, 0);
        rig.fishingReelHandle.rotation.x = 0;
      } else if (isFishingReel) {
        const tugPump = Math.sin(time * 5.4);
        const flex = 0.26 + fishProg * 0.18 + Math.max(0, Math.sin(time * 11.2)) * 0.16;
        rig.fishingRodGroup.position.set(0.11, 0.1, 0.26);
        rig.fishingRodGroup.rotation.set(0, -0.06, 0);
        rig.fishingRodBasePivot.rotation.set(-0.46 - tugPump * 0.09, 0, 0);
        rig.fishingRodMidPivot.rotation.set(flex * 0.62, 0, 0);
        rig.fishingRodTipPivot.rotation.set(flex * 0.96, 0, 0);
        rig.fishingReelHandle.rotation.x = time * 14.5;
      } else {
        const calmSway = Math.sin(time * 2.1);
        rig.fishingRodGroup.position.set(0.1, 0.08, 0.27);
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
    const flap = Math.sin(isAirborne ? ms.flyPhase : time * (isMoving ? 10 : isDancing ? 8 : 3.2) + bobOffset) * (isAirborne ? 0.48 : isMoving ? 0.26 : isDancing ? 0.24 : 0.14);
    rig.wingL.rotation.y = flap;
    rig.wingR.rotation.y = -flap;
  }

  if (rig.outfitCapeMesh) {
    rig.outfitCapeMesh.rotation.x =
      0.18 +
      (isAirborne
        ? 0.38
        : isSwimming
        ? 0.44
        : isMoving
        ? 0.2 + Math.sin(ms.stridePhase + bobOffset) * 0.08
        : Math.sin(time * 2.8 + bobOffset) * 0.04);
  }
  if (rig.outfitTailMesh) {
    rig.outfitTailMesh.rotation.x =
      -0.22 - (isAirborne || isMoving ? 0.14 + Math.sin(ms.stridePhase + bobOffset) * 0.06 : Math.sin(time * 3.2 + bobOffset) * 0.04);
  }
  if (rig.outfitWingL && rig.outfitWingR) {
    const fFlap = Math.sin(isAirborne ? ms.flyPhase : time * (isMoving ? 11 : 4.2) + bobOffset) * (isAirborne ? 0.46 : 0.22);
    rig.outfitWingL.rotation.y = fFlap;
    rig.outfitWingR.rotation.y = -fFlap;
  }

  // Frame-rate independent second-order spring physics for hair (respecting lowDetail CPU budget)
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
    const speedNorm = THREE.MathUtils.clamp(effMoveSpd, 0, 2.4);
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

      const subSteps = opts.lowDetail ? 1 : stepDt > 0.018 ? 3 : 2;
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

  const shadowScale = isFishingMode
    ? 0.78
    : Math.max(0.22, 1 - Math.max(0, jumpZ) * 0.14 - Math.max(0, hop) * 0.65);
  // Hide floating black shadow disc over open water surface (kept underwater on seabed when close to reef floor)
  rig.shadowMesh.visible =
    !isHouseBedSleep &&
    !isHouseBath &&
    !(isSwimming && !isAirborne) &&
    (!isDiving || jumpZ < 2.4) &&
    jumpZ > -0.15;
  rig.shadowMesh.scale.setScalar(isHouseSeatedMode ? 0.72 : shadowScale);
  rig.shadowMesh.position.y = isFishingMode ? 0.2 : 0.02;

  rig.highlightRing.visible = highlighted;
  if (highlighted) {
    const pulse = 1 + Math.sin(time * 6) * 0.12;
    rig.highlightRing.scale.setScalar(pulse);
  }

  if (
    rig.flightWingsGroup &&
    rig.flightWingL &&
    rig.flightWingR &&
    rig.flightWingMat &&
    rig.flightWingAccentMat &&
    rig.flightWingGlowMat
  ) {
    const showFlight =
      Boolean(opts.forceShowWings) ||
      Boolean(opts.cloudWings) ||
      ms.flyBlend > 0.08 ||
      ms.glideBlend > 0.08 ||
      isWingFlapping;
    rig.flightWingsGroup.visible = showFlight;
    if (showFlight) {
      const styleDef = getWingStyleDef(look.wingStyle);
      const wingShape = look.wingShape || 'classic';
      const wingSize = THREE.MathUtils.clamp(look.wingSize ?? 1.0, 0.65, 1.55);
      const wingOpacity = THREE.MathUtils.clamp(look.wingOpacity ?? styleDef.defaultOpacity, 0.35, 0.99);
      const wingIridescent = look.wingIridescent ?? styleDef.defaultIridescent;
      const col1Hex = look.wingCol1 || styleDef.defaultCol1;
      const col2Hex = look.wingCol2 || styleDef.defaultCol2;
      const glowHex = look.wingGlowCol || styleDef.defaultGlow;
      const wingBuildKey = `${styleDef.id}|${wingShape}`;

      if (rig.lastWingKey !== wingBuildKey) {
        rig.lastWingKey = wingBuildKey;
        const primaryMat = rig.flightWingMat;
        const accentMat = rig.flightWingAccentMat;
        const glowMat = rig.flightWingGlowMat;

        for (const [wg, k] of [
          [rig.flightWingL, -1],
          [rig.flightWingR, 1],
        ] as const) {
          wg.clear();
          const holder = new THREE.Group();
          const buildSingleWingSet = (target: THREE.Group, isLowerTier: boolean) => {
            const side = new THREE.Group();
            const tierMul = isLowerTier ? 0.62 : 1.0;
            side.scale.set(k * tierMul, tierMul, tierMul);
            if (isLowerTier) {
              side.position.set(k * 0.02, -0.22, -0.04);
              side.rotation.set(0.08, -k * 0.06, -k * 0.42);
            }

            const addMesh = (
              geo: THREE.BufferGeometry,
              mat: THREE.Material,
              px: number,
              py: number,
              pz: number,
              rx = 0,
              ry = 0,
              rz = 0,
              sx = 1,
              sy = 1,
              sz = 1
            ) => {
              const m = new THREE.Mesh(geo, mat);
              m.position.set(px, py, pz);
              m.rotation.set(rx, ry, rz);
              m.scale.set(sx, sy, sz);
              side.add(m);
              return m;
            };

            switch (styleDef.id) {
              case 'fairy': {
                addMesh(GEO.wingFairyUpper, primaryMat, 0, 0.05, 0, 0.06, -0.14, 0.08, 1.02, 1.06, 1.0);
                addMesh(GEO.wingFairyLower, primaryMat, 0.01, 0.0, -0.01, 0.08, -0.16, -0.04, 1.0, 1.02, 1.0);
                // Filigree glowing veins & crest
                addMesh(GEO.wingFairyRib, glowMat, 0, 0.05, 0.008, 0.06, -0.14, 0.08, 1.0, 1.04, 1.0);
                addMesh(GEO.wingFairyRib, accentMat, 0.02, -0.02, 0.008, 0.06, -0.14, -0.46, 0.72, 0.68, 0.9);
                addMesh(GEO.wingFairyRib, glowMat, 0.01, -0.08, 0.006, 0.06, -0.14, -0.82, 0.56, 0.56, 0.8);
                // Sparkle dew gems along outer upper curve
                addMesh(GEO.pom, glowMat, 0.58, 0.36, 0.02, 0, 0, 0, 0.28, 0.28, 0.22);
                addMesh(GEO.pom, accentMat, 0.88, 0.44, 0.015, 0, 0, 0, 0.22, 0.22, 0.2);
                addMesh(GEO.pom, glowMat, 0.48, -0.34, 0.01, 0, 0, 0, 0.22, 0.22, 0.18);
                break;
              }
              case 'angel': {
                addMesh(GEO.pom, accentMat, 0.12, 0.1, 0.02, 0, 0, 0, 0.85, 0.68, 0.55);
                // Sweeping outer primary feathers with gold accent tips
                const angFeathers: [number, number, number, number, number, number, number][] = [
                  [0.64, 0.34, -0.04, 0.1, 0.16, -0.12, 3.25],
                  [0.58, 0.2, -0.04, 0.12, 0.14, -0.24, 2.95],
                  [0.48, 0.07, -0.045, 0.12, 0.12, -0.36, 2.55],
                  [0.39, -0.07, -0.05, 0.1, 0.1, -0.5, 2.18],
                  [0.29, -0.2, -0.055, 0.08, 0.08, -0.66, 1.78],
                  [0.2, -0.32, -0.06, 0.06, 0.06, -0.82, 1.38],
                ];
                angFeathers.forEach(([x, y, z, rx, ry, rz, sx], i) => {
                  const mat = i === 0 || i === 2 ? accentMat : primaryMat;
                  addMesh(GEO.wingPetal, mat, x, y, z, rx, -ry, rz, sx, 1.18 - i * 0.07, 0.24);
                  // Inner bright rachis highlight on top 3 feathers
                  if (i < 3) {
                    addMesh(GEO.wingFairyRib, glowMat, 0.04, 0.06 - i * 0.04, 0.0, rx, -ry, rz - 0.12, 0.62 - i * 0.1, 0.55, 0.65);
                  }
                });
                break;
              }
              case 'dragon': {
                addMesh(GEO.wingDragonMembrane, primaryMat, 0, 0, 0, 0.06, -0.14, 0.08, 1.0, 1.0, 1.0);
                addMesh(GEO.wingDragonArm, accentMat, 0, 0, 0.008, 0.06, -0.14, 0.08, 1.0, 1.0, 1.0);
                addMesh(GEO.wingDragonSpoke, accentMat, 0, 0, 0.006, 0.06, -0.14, 0.08, 1.0, 1.0, 1.0);
                addMesh(GEO.wingDragonSpoke, accentMat, -0.26, -0.06, 0.006, 0.06, -0.14, -0.14, 0.85, 0.9, 0.95);
                addMesh(GEO.wingDragonSpoke, accentMat, -0.46, -0.16, 0.005, 0.06, -0.14, -0.34, 0.68, 0.72, 0.85);
                // Wrist thumb talon & glowing wing edge sigil
                addMesh(GEO.dragonHorn, glowMat, 0.72, 0.56, 0.02, 0.16, 0, -0.45, 0.52, 0.62, 0.52);
                addMesh(GEO.pom, glowMat, 0.7, 0.48, 0.025, 0, 0, 0, 0.24, 0.24, 0.22);
                break;
              }
              case 'butterfly': {
                addMesh(GEO.wingButterflyUpper, primaryMat, 0, 0.04, 0, 0.06, -0.14, 0.1, 1.04, 1.04, 1.0);
                addMesh(GEO.wingButterflyLower, primaryMat, 0, -0.02, -0.015, 0.08, -0.16, -0.02, 1.0, 1.04, 1.0);
                // Contrasting wing border veins & ocelli eyespots
                addMesh(GEO.wingFairyRib, accentMat, 0, 0.05, 0.01, 0.06, -0.14, 0.12, 0.98, 1.0, 1.0);
                addMesh(GEO.wingFairyRib, accentMat, 0, 0.0, 0.01, 0.06, -0.14, -0.38, 0.72, 0.68, 0.95);
                addMesh(GEO.pom, accentMat, 0.66, 0.34, 0.02, 0, 0, 0, 0.58, 0.52, 0.18);
                addMesh(GEO.pom, glowMat, 0.66, 0.34, 0.032, 0, 0, 0, 0.28, 0.26, 0.16);
                addMesh(GEO.pom, glowMat, 0.42, -0.36, 0.016, 0, 0, 0, 0.36, 0.42, 0.16);
                break;
              }
              case 'crystal': {
                // Floating faceted prism shards with glowing center core
                addMesh(GEO.pom, glowMat, 0.12, 0.06, 0.01, 0, 0, 0, 0.42, 0.42, 0.28);
                const shards: [number, number, number, number, number, number][] = [
                  [0.14, 0.18, -0.01, 0.42, 1.12, 0.95],
                  [0.16, 0.07, -0.02, 0.16, 1.02, 0.88],
                  [0.14, -0.06, -0.025, -0.14, 0.84, 0.82],
                  [0.12, -0.18, -0.03, -0.44, 0.68, 0.76],
                  [0.24, 0.36, 0.02, 0.66, 0.54, 0.6],
                ];
                shards.forEach(([x, y, z, rz, sx, sy], i) => {
                  const mat = i % 2 === 0 ? primaryMat : accentMat;
                  addMesh(GEO.wingCrystalShard, mat, x, y, z, 0.06, -0.18, rz, sx, sy, 1.0);
                  if (i < 3) {
                    addMesh(GEO.wingCrystalShard, glowMat, x + 0.04, y, z + 0.015, 0.06, -0.18, rz, sx * 0.62, sy * 0.34, 0.65);
                  }
                });
                break;
              }
              case 'phoenix': {
                addMesh(GEO.pom, glowMat, 0.14, 0.08, 0.02, 0, 0, 0, 0.8, 0.62, 0.52);
                const flames: [number, number, number, number, number, number, number][] = [
                  [0.72, 0.42, -0.03, 0.1, -0.16, 0.18, 3.35],
                  [0.58, 0.24, -0.035, 0.1, -0.14, 0.02, 2.95],
                  [0.48, 0.06, -0.04, 0.08, -0.12, -0.18, 2.55],
                  [0.36, -0.12, -0.045, 0.08, -0.1, -0.4, 2.1],
                  [0.24, -0.28, -0.05, 0.06, -0.08, -0.64, 1.65],
                ];
                flames.forEach(([x, y, z, rx, ry, rz, sx], i) => {
                  const mat = i === 0 || i === 3 ? accentMat : i === 1 ? primaryMat : glowMat;
                  addMesh(GEO.wingPetal, mat, x, y, z, rx, ry, rz, sx, 1.24 - i * 0.08, 0.26);
                });
                // Hovering fiery ember tips
                addMesh(GEO.pom, glowMat, 1.12, 0.52, -0.02, 0, 0, 0, 0.26, 0.38, 0.2);
                addMesh(GEO.pom, accentMat, 0.94, 0.18, -0.02, 0, 0, 0, 0.22, 0.28, 0.2);
                break;
              }
              case 'moth': {
                addMesh(GEO.wingMothUpper, primaryMat, 0, 0.05, 0, 0.06, -0.14, 0.1, 1.04, 1.02, 1.0);
                addMesh(GEO.wingMothTail, primaryMat, 0, -0.02, -0.012, 0.08, -0.16, -0.04, 1.02, 1.06, 1.0);
                // Fluffy pale collar base & moonlit crescent eyespots
                addMesh(GEO.pom, accentMat, 0.1, 0.08, 0.03, 0, 0, 0, 0.65, 0.62, 0.45);
                addMesh(GEO.ring, glowMat, 0.56, 0.16, 0.028, Math.PI / 2, 0, 0, 0.32, 0.32, 0.2);
                addMesh(GEO.pom, accentMat, 0.56, 0.16, 0.03, 0, 0, 0, 0.2, 0.2, 0.15);
                addMesh(GEO.wingFairyRib, accentMat, 0, 0.06, 0.012, 0.06, -0.14, 0.06, 0.92, 0.85, 0.9);
                break;
              }
              case 'petal': {
                addMesh(GEO.pom, glowMat, 0.08, 0.02, 0.02, 0, 0, 0, 0.52, 0.46, 0.36);
                const petals: [number, number, number, number, number, number, THREE.Material][] = [
                  [0.08, 0.08, -0.01, 0.54, 1.24, 1.08, primaryMat],
                  [0.08, 0.03, -0.02, 0.2, 1.12, 1.02, primaryMat],
                  [0.06, -0.03, -0.028, -0.16, 0.96, 0.95, primaryMat],
                  [0.04, -0.08, -0.035, -0.54, 0.78, 0.88, accentMat],
                  [0.06, 0.04, 0.01, 0.38, 0.64, 0.72, accentMat],
                ];
                petals.forEach(([x, y, z, rz, sx, sy, mat]) => {
                  addMesh(GEO.wingPetalBlade, mat, x, y, z, 0.06, -0.14, rz, sx, sy, 1.0);
                });
                addMesh(GEO.pom, glowMat, 0.78, 0.48, 0.02, 0, 0, 0, 0.22, 0.22, 0.18);
                break;
              }
              case 'starlight': {
                addMesh(GEO.wingFairyUpper, primaryMat, 0, 0.06, -0.01, 0.06, -0.16, 0.12, 1.06, 1.02, 0.95);
                addMesh(GEO.wingFairyLower, primaryMat, 0, -0.02, -0.02, 0.08, -0.16, -0.06, 0.9, 0.9, 0.95);
                // Celestial golden orbital rings & floating stars
                addMesh(GEO.ring, accentMat, 0.58, 0.18, 0.03, Math.PI / 2 - 0.18, 0.28, 0.22, 1.05, 1.05, 0.45);
                addMesh(GEO.ring, glowMat, 0.42, -0.16, 0.02, Math.PI / 2 + 0.16, -0.22, -0.3, 0.62, 0.62, 0.35);
                addMesh(GEO.pom, glowMat, 0.96, 0.5, 0.04, 0, 0, 0, 0.32, 0.32, 0.25);
                addMesh(GEO.pom, accentMat, 0.52, -0.44, 0.03, 0, 0, 0, 0.24, 0.24, 0.2);
                addMesh(GEO.pom, glowMat, 0.78, 0.08, 0.05, 0, 0, 0, 0.22, 0.22, 0.18);
                break;
              }
              case 'tech': {
                addMesh(GEO.wingTechPane, primaryMat, 0, 0.05, 0, 0.06, -0.14, 0.06, 1.02, 1.04, 1.0);
                addMesh(GEO.wingTechPane, accentMat, 0.04, -0.14, -0.025, 0.06, -0.14, -0.42, 0.72, 0.72, 0.9);
                // Holographic neon edge bars
                addMesh(GEO.wingFairyRib, glowMat, 0, 0.08, 0.015, 0.06, -0.14, 0.14, 1.04, 1.0, 0.85);
                addMesh(GEO.wingCrystalShard, glowMat, 0.28, 0.2, 0.022, 0.06, -0.14, 0.36, 0.85, 0.22, 0.75);
                addMesh(GEO.wingCrystalShard, glowMat, 0.24, -0.04, 0.022, 0.06, -0.14, -0.22, 0.68, 0.2, 0.75);
                addMesh(GEO.pom, glowMat, 0.12, 0.04, 0.025, 0, 0, 0, 0.34, 0.34, 0.3);
                break;
              }
              case 'bat': {
                addMesh(GEO.wingBatMembrane, primaryMat, 0, 0.04, 0, 0.06, -0.14, 0.12, 1.06, 1.08, 1.0);
                addMesh(GEO.wingDragonArm, accentMat, 0, 0.04, 0.008, 0.06, -0.14, 0.08, 0.82, 0.82, 0.85);
                addMesh(GEO.wingDragonSpoke, accentMat, -0.08, 0.0, 0.008, 0.06, -0.14, -0.08, 0.74, 0.82, 0.85);
                addMesh(GEO.wingDragonSpoke, accentMat, -0.34, -0.12, 0.008, 0.06, -0.14, -0.32, 0.62, 0.62, 0.8);
                // Subtle glowing crest gem
                addMesh(GEO.dragonHorn, glowMat, 0.56, 0.42, 0.018, 0.16, 0, -0.4, 0.38, 0.48, 0.38);
                break;
              }
              case 'cloud':
              default: {
                addMesh(GEO.pom, primaryMat, 0.14, 0.06, 0.01, 0, 0, 0, 1.35, 0.95, 0.85);
                addMesh(GEO.wingPetal, primaryMat, 0.68, 0.24, -0.05, 0.14, 0.24, -0.28, 3.2, 1.38, 0.22);
                addMesh(GEO.wingPetal, primaryMat, 0.44, 0.12, -0.04, 0.16, 0.24, -0.34, 2.55, 1.24, 0.22);
                addMesh(GEO.wingPetal, accentMat, 0.34, -0.03, -0.05, 0.12, 0.2, -0.14, 2.05, 1.02, 0.2);
                addMesh(GEO.wingPetal, primaryMat, 0.24, -0.15, -0.05, 0.08, 0.16, 0.16, 1.5, 0.78, 0.18);
                addMesh(GEO.pom, glowMat, 0.28, 0.14, 0.01, 0, 0, 0, 0.46, 0.4, 0.32);
                break;
              }
            }

            target.add(side);
          };

          buildSingleWingSet(holder, false);
          if (wingShape === 'double') {
            buildSingleWingSet(holder, true);
          }

          // Shape silhouette modifiers
          let sx = 1.0;
          let sy = 1.0;
          let sz = 1.0;
          let rotY = 0;
          let rotZ = 0;
          if (wingShape === 'swept') {
            sx = 1.1;
            sy = 0.88;
            rotY = -0.32;
            rotZ = 0.22;
          } else if (wingShape === 'wide') {
            sx = 1.24;
            sy = 1.06;
            rotZ = -0.04;
          } else if (wingShape === 'pointed') {
            sx = 1.18;
            sy = 1.26;
            rotZ = 0.18;
          } else if (wingShape === 'delicate') {
            sx = 0.8;
            sy = 0.84;
          }
          holder.scale.set(sx, sy, sz);
          holder.rotation.set(0, k * rotY, k * rotZ);
          wg.add(holder);
        }
      }

      // Live material color, opacity, thermal override, and iridescent shimmer
      const isThermal = Boolean(opts.thermalWings);
      if (isThermal) {
        rig.flightWingMat.color.setHex(0xffe4b8);
        rig.flightWingMat.emissive.setHex(0xff7b39);
        rig.flightWingAccentMat.color.setHex(0xffc966);
        rig.flightWingAccentMat.emissive.setHex(0xff6020);
        rig.flightWingGlowMat.color.setHex(0xfff1c1);
        rig.flightWingGlowMat.emissive.setHex(0xff5b2a);
      } else {
        rig.flightWingMat.color.set(col1Hex);
        rig.flightWingMat.emissive.set(glowHex);
        rig.flightWingAccentMat.color.set(col2Hex);
        rig.flightWingAccentMat.emissive.set(glowHex);
        rig.flightWingGlowMat.color.set(glowHex);
        rig.flightWingGlowMat.emissive.set(glowHex);
        if (wingIridescent) {
          const shift = Math.sin(time * 2.4) * 0.085;
          rig.flightWingMat.color.offsetHSL(shift, 0.08, 0.02);
          rig.flightWingMat.emissive.offsetHSL(-shift * 1.4, 0.12, 0.04);
          rig.flightWingGlowMat.emissive.offsetHSL(shift * 1.8, 0.1, 0.03);
        }
      }

      const visWeight =
        opts.forceShowWings || opts.cloudWings || isWingFlapping
          ? 1
          : Math.min(1, Math.max(ms.flyBlend, ms.glideBlend));
      rig.flightWingMat.emissiveIntensity = isThermal
        ? 0.72 + Math.sin(time * 9) * 0.18
        : (0.42 + (wingIridescent ? 0.18 : 0) + Math.sin(time * 5.2) * 0.12) * visWeight;
      const txBoost = Math.max(0, opts.transformGlowBoost ?? 0);
      rig.flightWingAccentMat.emissiveIntensity = (0.28 + Math.sin(time * 4.4 + 0.8) * 0.08 + txBoost * 0.65) * visWeight;
      rig.flightWingGlowMat.emissiveIntensity = (0.88 + Math.sin(time * 6.8) * 0.24 + txBoost * 1.15) * visWeight;

      const effectiveOpacity = Math.min(wingOpacity * (opts.forceShowWings || opts.cloudWings || isWingFlapping ? 1 : visWeight), opacity);
      rig.flightWingMat.opacity = effectiveOpacity;
      rig.flightWingAccentMat.opacity = Math.min(0.98, effectiveOpacity + 0.12);
      rig.flightWingGlowMat.opacity = Math.min(0.96, effectiveOpacity + 0.16);

      // Apply wingspan + transformation reveal scale
      const revealMul = opts.wingRevealScale !== undefined ? THREE.MathUtils.clamp(opts.wingRevealScale, 0, 1.35) : 1;
      rig.flightWingsGroup.scale.setScalar(wingSize * revealMul);

      const isWingPoseTwirl = Boolean(opts.forceShowWings) && opts.wingPose === 'twirl';
      const isWingPoseGlide = Boolean(opts.forceShowWings) && opts.wingPose === 'glide';
      const isPreviewOnly = Boolean(opts.forceShowWings) && !isFlying && !isGliding && !isWingFlapping && !isWingPoseTwirl;
      const swoopFold = isPreviewOnly
        ? 0
        : isWingPoseGlide
        ? 0.08
        : isWingPoseTwirl
        ? 0
        : THREE.MathUtils.clamp(ms.moveBlend * 0.24 + Math.max(0, -jumpVy * 0.075), 0, 0.56);
      const wingSweepY = isWingFlapping
        ? Math.sin(ms.flyPhase) * 0.78 - 0.16
        : isWingPoseTwirl
        ? Math.sin(time * 9.2) * 0.42 - 0.06
        : isPreviewOnly
        ? Math.sin(time * 2.2) * 0.11 - 0.08
        : isGliding && !isFlying
        ? Math.sin(time * 6.5 + bobOffset) * 0.09 - 0.22 - swoopFold * 0.45
        : Math.sin(ms.flyPhase) * (isMoving ? 0.34 : 0.28) - swoopFold;
      const wingDihedralZ = isWingFlapping
        ? Math.cos(ms.flyPhase) * 0.28 + 0.08
        : isWingPoseTwirl
        ? Math.cos(time * 9.2) * 0.18 + 0.12
        : isPreviewOnly
        ? Math.cos(time * 2.2) * 0.05 + 0.08
        : isGliding && !isFlying
        ? 0.14 + Math.sin(time * 6.5 + bobOffset) * 0.04
        : Math.cos(ms.flyPhase) * (isMoving ? 0.16 : 0.12) + 0.06;

      rig.flightWingL.rotation.set(0.12 + swoopFold * 0.28, wingSweepY, wingDihedralZ);
      rig.flightWingR.rotation.set(0.12 + swoopFold * 0.28, -wingSweepY, -wingDihedralZ);
    }
  }

  // Lift winged character cleanly above the studio plinth when previewing aerial flight poses
  if (opts.forceShowWings && !opts.forceShowMerfolk && !isHousePoseMode && opts.wingPose && opts.wingPose !== 'auto') {
    const wingLift =
      opts.wingPose === 'fly'
        ? 0.46 + Math.sin(time * 3.0) * 0.04
        : opts.wingPose === 'glide'
        ? 0.42 + Math.sin(time * 2.4) * 0.035
        : opts.wingPose === 'hover'
        ? 0.3 + Math.sin(time * 2.7) * 0.035
        : opts.wingPose === 'twirl'
        ? 0.16 + Math.sin(time * 4.5) * 0.03
        : 0;
    if (wingLift > 0) {
      rig.bodyPivot.position.y += wingLift;
    }
  }

  // Articulated 3D Mermaid / Merman & Wing Transformation outfit/accessory swap (lossless restore on land!)
  const wpr = opts.wingPartReveals;
  const mpr = opts.merfolkPartReveals;
  const txGlowBoost = opts.transformGlowBoost;

  const canUseMerfolkDive = opts.merfolkUnlocked !== false;
  const showMerfolk =
    Boolean(rig.merfolk) &&
    (Boolean(opts.forceShowMerfolk) ||
      (canUseMerfolkDive &&
        (Boolean(mpr) ||
          (isDiving && !isHousePoseMode) ||
          (opts.merfolkRevealScale !== undefined && opts.merfolkRevealScale > 0.02))));
  const showWingsNow = Boolean(rig.flightWingsGroup?.visible);
  const showWingOutfit =
    Boolean(rig.wingRegalia) &&
    (showWingsNow || Boolean(wpr)) &&
    !showMerfolk &&
    !isHousePoseMode &&
    look.wingOutfitOn !== false &&
    look.wingOutfit !== 'none';
  const showWingAcc =
    Boolean(rig.wingRegalia) &&
    (showWingsNow || Boolean(wpr)) &&
    !showMerfolk &&
    !isHousePoseMode &&
    look.wingAccOn !== false;

  // Swap land garments off progressively per body zone during active transformations!
  const hideLegsForMer = showMerfolk && (!mpr || mpr.tail > 0.18);
  const hideTorsoForMer = showMerfolk && (!mpr || mpr.outfit > 0.18);
  const hideArmsForMer = showMerfolk && (!mpr || mpr.bracers > 0.18);

  // ==================== TRANSFORMATION HAIRSTYLE SWAP (36 UNIQUE VARIATIONS) ====================
  // Every flying (12 wing styles x M/F) and swimming (6 merfolk styles x M/F) transformation
  // grants its own distinct, skull-fitted hairstyle with harmonized ombre tips & ornaments!
  const useMerfolkHair = showMerfolk && (!mpr || mpr.outfit > 0.22 || mpr.tail > 0.35);
  const useWingHair =
    !useMerfolkHair &&
    !isHousePoseMode &&
    ((showWingsNow && !wpr) ||
      Boolean(wpr && wpr.head > 0.22) ||
      showWingOutfit ||
      showWingAcc);
  let activeTxHairKey = 'none';
  let activeTxHairDesc: TransformHairDescriptor | null = null;
  if (useMerfolkHair) {
    const mfStyle = getMerfolkTailStyleDef(look.merfolkTailStyle);
    const mfForm = resolveMerfolkForm(look);
    const accentHex = look.merfolkGlowCol || look.merfolkTailCol2 || mfStyle.defaultGlow;
    const bandHex = look.merfolkOutfitCol2 || look.merfolkTailCol1 || mfStyle.defaultCol1;
    activeTxHairKey = `merfolk|${mfStyle.id}|${mfForm}|${sp}|${accentHex}|${bandHex}`;
    activeTxHairDesc = {
      kind: 'merfolk',
      variant: mfStyle.id,
      form: mfForm,
      accentHex,
      bandHex,
    };
  } else if (useWingHair) {
    const wStyle = getWingStyleDef(look.wingStyle);
    const wForm = resolveWingForm(look);
    const accentHex = look.wingGlowCol || look.wingCol2 || wStyle.defaultGlow;
    const bandHex = look.wingOutfitCol2 || look.wingCol1 || wStyle.defaultCol1;
    activeTxHairKey = `wing|${wStyle.id}|${wForm}|${sp}|${accentHex}|${bandHex}`;
    activeTxHairDesc = {
      kind: 'wing',
      variant: wStyle.id,
      form: wForm,
      accentHex,
      bandHex,
    };
  }

  if (rig.lastTransformHairKey !== activeTxHairKey) {
    rig.lastTransformHairKey = activeTxHairKey;
    if (activeTxHairDesc) {
      buildTransformationHair(rig, GEO, activeTxHairDesc, sp, isHuman);
      enableCharacterShadowReceiving(rig.hairGroup);
      // Harmonize ombre tips, ornaments & silk sheen with active wing/merfolk palette
      resolveCachedColor(activeTxHairDesc.accentHex, '#fff0c8', _hairTipCol);
      resolveCachedColor(activeTxHairDesc.bandHex, '#ffd23f', _hairAccCol);
      rig.hairTipMat.color.copy(rig.baseHairCol).lerp(_hairTipCol, 0.72);
      rig.hairAccMat.color.copy(_hairAccCol);
      rig.hairMat.sheenColor.copy(_hairTipCol).lerp(STATIC_MAT.white.color, 0.42);
      rig.hatGroup.visible = false;
    } else {
      // Restore player's everyday hairstyle, colors & hat cleanly
      const baseHat = look.hat || 'none';
      rebuildHairParts(rig, hairId, sp, baseHat);
      rig.hairTipMat.color.copy(rig.baseHairTipCol);
      rig.hairAccMat.color.copy(rig.baseHairAccCol);
      rig.hairMat.sheenColor.setHex(0xfff5fa);
      rig.hatGroup.visible = true;
    }
  }

  const hideBootsForWing = showWingAcc && !isSlime && (!wpr || wpr.boots > 0.18);
  const hideLegsForWing = showWingOutfit && (!wpr || wpr.legs > 0.18);
  const hideTorsoForWing = showWingOutfit && (!wpr || wpr.torso > 0.18);
  const hideArmsForWing = showWingOutfit && (!wpr || wpr.arms > 0.18);

  const hideTorsoGarment = hideTorsoForMer || hideTorsoForWing;
  const hideArmGarment = hideArmsForMer || hideArmsForWing;
  const hideLegGarment = hideLegsForMer || hideLegsForWing;
  const hideCalfGarment = hideLegsForMer || hideBootsForWing || hideLegsForWing;

  rig.leftLegPivot.visible = !hideLegsForMer && !isSlime;
  rig.rightLegPivot.visible = !hideLegsForMer && !isSlime;
  rig.tailGroup.visible = !hideLegsForMer;
  rig.outfitLowerGroup.visible = !hideTorsoGarment;
  rig.outfitGroup.visible = !hideTorsoGarment;
  rig.leftSleeveGroup.visible = !hideArmGarment;
  rig.rightSleeveGroup.visible = !hideArmGarment;
  rig.leftForearmSleeveGroup.visible = !hideArmGarment;
  rig.rightForearmSleeveGroup.visible = !hideArmGarment;
  rig.leftLegGarmentGroup.visible = !hideLegGarment;
  rig.rightLegGarmentGroup.visible = !hideLegGarment;
  rig.leftCalfGarmentGroup.visible = !hideCalfGarment;
  rig.rightCalfGarmentGroup.visible = !hideCalfGarment;

  const baseLegsVis = rig.baseLegsVisible ?? !isSlime;
  const baseFootVis = rig.baseFootVisible ?? !isSlime;
  const baseShoesVis = rig.baseShoesVisible ?? false;
  const baseBellyVis = rig.baseBellyVisible ?? (!isSlime && !isHuman);
  if (hideLegsForWing) {
    rig.leftLeg.visible = !isSlime;
    rig.rightLeg.visible = !isSlime;
    rig.leftCalf.visible = !isSlime;
    rig.rightCalf.visible = !isSlime;
  } else if (!hideLegsForMer) {
    rig.leftLeg.visible = baseLegsVis;
    rig.rightLeg.visible = baseLegsVis;
    rig.leftCalf.visible = baseLegsVis;
    rig.rightCalf.visible = baseLegsVis;
  }
  if (hideLegsForMer || hideBootsForWing) {
    rig.leftShoeGroup.visible = false;
    rig.rightShoeGroup.visible = false;
    rig.leftFoot.visible = false;
    rig.rightFoot.visible = false;
  } else {
    rig.leftShoeGroup.visible = baseShoesVis;
    rig.rightShoeGroup.visible = baseShoesVis;
    rig.leftFoot.visible = baseFootVis;
    rig.rightFoot.visible = baseFootVis;
  }

  // Sync neckAccGroup breathing/chonk with torso so collars & necklaces never clip underwater or on land
  rig.neckAccGroup.scale.set(chonk * (1 + breath), 1, chonk * (1 + breath * 1.15));

  let hidesBellyOverride = false;
  if (rig.merfolk) {
    // Hide animal belly tuft when wearing full-bodice underwater outfits
    const merfolkOutfitId = look.merfolkOutfit || 'auto';
    if (
      hideTorsoForMer &&
      (merfolkOutfitId === 'coral_wrap' ||
        merfolkOutfitId === 'kelp_tunic' ||
        merfolkOutfitId === 'bubble_silk' ||
        merfolkOutfitId === 'golden_regalia' ||
        merfolkOutfitId === 'abyssal_armor')
    ) {
      hidesBellyOverride = true;
    }

    const liftOffset = updateMerfolkRigParts(rig.merfolk, {
      visible: showMerfolk,
      styleId: look.merfolkTailStyle,
      shapeId: look.merfolkTailShape,
      outfitId: look.merfolkOutfit,
      form: resolveMerfolkForm(look),
      tailCol1: look.merfolkTailCol1,
      tailCol2: look.merfolkTailCol2,
      glowCol: look.merfolkGlowCol,
      iridescent: look.merfolkIridescent,
      outfitCol1: look.merfolkOutfitCol1,
      outfitCol2: look.merfolkOutfitCol2,
      hipBaseY: rig.hipBaseY,
      hipWidthScale: rig.hipWidthScale,
      torsoCenterY: rig.torsoMesh.position.y,
      torsoScale: rig.torsoBaseScale,
      armScale: rig.armBaseScale,
      breathX: chonk * (1 + breath),
      breathZ: chonk * (1 + breath * 1.15),
      isHuman,
      isSlime,
      time,
      isMoving: isMoving || emoteAnim === 'walk',
      studioPreview: Boolean(opts.merfolkStudioPreview),
      studioPose: opts.merfolkPose,
      revealScale: opts.merfolkRevealScale,
      partReveals: mpr,
      transformGlowBoost: txGlowBoost,
    });
    if (showMerfolk && (!mpr || mpr.tail > 0.12) && liftOffset > 0 && !isHousePoseMode) {
      rig.bodyPivot.position.y += liftOffset * Math.min(1, mpr ? mpr.tail : 1);
    }
  }

  if (rig.wingRegalia) {
    const lsx = Math.max(0.5, rig.leftLeg.scale.x || 1);
    const lsy = Math.max(0.5, rig.leftLeg.scale.y || 1);
    const lsz = Math.max(0.5, rig.leftLeg.scale.z || 1);
    const csx = Math.max(0.5, rig.leftCalf.scale.x || 1);
    const csy = Math.max(0.5, rig.leftCalf.scale.y || 1);
    const csz = Math.max(0.5, rig.leftCalf.scale.z || 1);
    const wingStyleDef = getWingStyleDef(look.wingStyle);
    const wingHidesBelly = updateWingRegaliaParts(rig.wingRegalia, {
      visibleOutfit: showWingOutfit,
      visibleAcc: showWingAcc,
      outfitId: look.wingOutfit,
      wingStyle: look.wingStyle,
      outfitCol1: look.wingOutfitCol1,
      outfitCol2: look.wingOutfitCol2,
      glowCol: look.wingGlowCol || wingStyleDef.defaultGlow,
      form: resolveWingForm(look),
      torsoCenterY: rig.torsoMesh.position.y,
      torsoScale: rig.torsoBaseScale,
      armScale: rig.armBaseScale,
      legScale: [lsx, lsy, lsz],
      calfScale: [csx, csy, csz],
      footScale: [
        rig.footBaseScale[0] / csx,
        rig.footBaseScale[1] / csy,
        rig.footBaseScale[2] / csz,
      ],
      breathX: chonk * (1 + breath),
      breathZ: chonk * (1 + breath * 1.15),
      isHuman,
      isSlime,
      time,
      revealScale: opts.wingRevealScale,
      partReveals: wpr,
      transformGlowBoost: txGlowBoost,
    });
    if (hideTorsoForWing && wingHidesBelly) {
      hidesBellyOverride = true;
    }
  }
  rig.bellyMesh.visible = baseBellyVis && !hidesBellyOverride;

  const hasAura = Boolean(look.aura && look.aura > 0);
  const auraHex = AURA_COLOR_MAP[look.aura || 0] ?? 0xffd23f;
  for (let i = 0; i < rig.auraOrbs.length; i++) {
    const orb = rig.auraOrbs[i];
    orb.visible = hasAura;
    if (hasAura) {
      const a = time * 2.1 + (i * Math.PI * 2) / rig.auraOrbs.length;
      orb.position.set(Math.cos(a) * 0.56, rig.auraCenterY + Math.sin(a * 1.5) * 0.24, Math.sin(a) * 0.56);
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
  bodyGroup.rotation.order = 'YXZ';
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

