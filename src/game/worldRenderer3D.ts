/**
 * Mochi Meadows 2 — 3D Storybook Diorama WebGL Engine (Three.js)
 * Renders all 5 interconnected realms, seasonal biome transitions, dynamic weather,
 * instanced forests/props, composite storybook cottages, Great Lantern Tree,
 * and pooled composite 3D Mochi characters while syncing 1:1 with the 2D simulation grid.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  N,
  T,
  hash,
  vn,
  fbm,
  PlayerLook,
  Town,
  TownArchStyle,
  NPC,
  HollowCreature,
  StarGem,
  Pearl,
  Feather,
  Ring,
  FishAmbient,
  QuestItem,
  BloomEffect,
  MagicRing,
  Particle,
  CottageState,
  HousePoseState,
  HouseLiveEffects,
  getNpcLayer,
  getPlayerLayer,
} from './engine';
import {
  HOUSE_HALF_D,
  HOUSE_MAX_X,
  HOUSE_MIN_X,
  HOUSE_ORIGIN_TX,
  HOUSE_ORIGIN_TZ,
  HouseInteriorHandle,
  HouseInteractionAction,
  buildHouseInterior3D,
  resolveHouseElevation,
} from './houseInterior3D';
import type { SeasonId, WeatherId } from './constants';
import {
  getWingStyleDef,
  getMerfolkTailStyleDef,
  resolveWingForm,
  resolveMerfolkForm,
} from './constants';
import { evaluateWingTransform, evaluateMerfolkTransform } from './transformSequence';
import { SEASON_THEMES, getSeasonalBiomeColor } from './seasons';
import { getSeasonalSpellVariant } from './seasonalSpells';
import {
  GLOWDEEP_RETURN_TILE,
  MOONROAD_RETURN_TILE,
  getGlowdeepCell,
  getMoonRoadCell,
  distToSegment,
} from './realmCells';
import { WORLD_ANCHORS } from './worldAnchors';
import {
  MochiRig,
  CompanionRig,
  createMochiRig,
  updateMochiRig,
  disposeMochiRig,
  createCompanionRig,
  updateCompanionRig,
  disposeCompanionRig,
  getSoftShadowTexture,
} from './mochiModel3D';
import { WorldLandmark3D, buildAllLandmarks3D } from './landmarks3D';
import {
  ArchMaterialPack,
  createArchMaterialPack,
  buildDetailedCottage,
  buildDetailedHeroMochiHouse,
  buildDetailedFountainWaystone,
  buildDetailedBubbleDome,
  buildDetailedGreatLanternTree,
  buildDetailedPortalArch,
  buildDetailedCauldronShrine,
  buildDetailedTeaHouseGazebo,
  buildDetailedMarketStall,
  buildDetailedTownWell,
  buildDetailedFestivalArch,
  buildDetailedFlowerCart,
  buildDetailedBistroSet,
  buildDetailedHarborPierCluster,
  buildDetailedNoticeboard,
} from './architecturePack3D';
import {
  SharedWorldShaderUniforms,
  createWorldShaderUniforms,
  createSkyDomeMaterial,
  applyTerrainShader,
  applyWaterShader,
  applyFoliageShader,
  applyUnderwaterSwayShader,
  applyGrassShader,
  applyCritterWingShader,
  applyFarTerrainShader,
  applyHorizonRidgeShader,
  createCumulusCloudGeometry,
  createOrganicTreeTrunkGeometry,
  createOrganicLeafClusterGeometry,
  createFlutedPineBoughGeometry,
  createGrassTuftGeometry,
  createCritterWingGeometry,
  createOutdoorEnvScene,
  createToadstoolCapGeometry,
  createWildflowerBlossomGeometry,
  createCoastalSkiffHullGeometry,
  createWeatherCrystalGeometry,
  createLilyPadGeometry,
  createHorizonPeakGeometry,
} from './worldShaders3D';
import {
  configureWorldTextureAnisotropy,
  getWorldCausticTexture,
  getWorldTextureSet,
  disposeAllWorldTextures,
} from './worldTextures3D';
import {
  evaluateReefFishPose,
  ReefFishSampleOut,
  collectVisibleSkyIslandAnchors,
} from './ambientWildlife';
import type { SpellProjectile } from './spellProjectiles';

const _fishPoseScratch: ReefFishSampleOut = {
  tx: 0,
  tz: 0,
  vx: 0,
  vz: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  liftY: 0.45,
  scaleMul: 1,
  tailFreq: 11,
  tailAmp: 0.42,
  bodySwayAmp: 0.12,
};

export type CameraPreset3D =
  | 'cozy'
  | 'close'
  | 'vista'
  | 'first_person'
  | 'third_forward'
  | 'third_backward';

export interface RealmCollectible3D {
  x: number;
  y: number;
  got: number;
}

export interface World3DSyncState {
  B: Uint8Array;
  DK: Uint8Array;
  UD: Uint8Array;
  TW: Uint8Array;
  SB: Uint8Array;
  SD: Uint8Array;
  stars: StarGem[];
  pearls: Pearl[];
  feathers: Feather[];
  rings: Ring[];
  glowSpores: RealmCollectible3D[];
  moonNotes: RealmCollectible3D[];
  questItems: QuestItem[];
  fish: FishAmbient[];
  towns: Town[];
  npcs: NPC[];
  hollows: HollowCreature[];
  blooms: BloomEffect[];
  magicRings: MagicRing[];
  particles: Particle[];
  spellProjectiles?: SpellProjectile[];
  iceMap: Map<number, number>;
  lilyMap?: Map<number, number>;
  hotSprings?: { x: number; y: number; expires: number }[];
  dkRevision?: number;
  echoTargets3D?: { x: number; y: number; kind: 'echo' | 'diary' }[];
  glowdeepPortal?: { x: number; y: number; open: boolean };
  moonGatePortal?: { x: number; y: number; open: boolean };
  playerHomePortal?: { x: number; y: number; doorX: number; doorY: number };
  dashGhosts: { x: number; y: number; face: number; alpha: number }[];
  player: {
    x: number;
    y: number;
    dx: number;
    dy: number;
    face: number;
    sky: boolean;
    dive: boolean;
    glowdeep: boolean;
    moonroad: boolean;
    house?: boolean;
    isMoving: boolean;
    moveTarget: { x: number; y: number } | null;
    z?: number;
    vz?: number;
    vx?: number;
    vy?: number;
    swim?: boolean;
    sailing?: boolean;
    isSprinting?: boolean;
    isGliding?: boolean;
    isWingFlapping?: boolean;
    isDivingPose?: boolean;
    isFlying?: boolean;
    houseFloorY?: number;
    housePose?: HousePoseState | null;
    outdoorPose?: {
      mode: 'sit' | 'warm';
      x: number;
      y: number;
      elevationY: number;
      facingYaw: number;
    } | null;
  };
  companionPos: { x: number; y: number };
  playerLook: PlayerLook;
  companionId: string;
  time: number;
  season: SeasonId;
  weatherId: WeatherId;
  weatherParticleType: string;
  nightCycleEnabled: boolean;
  lullabyDone: boolean;
  fireplaceLit: boolean;
  cottage?: CottageState;
  aquariumFishList?: string[];
  houseLiveEffects?: HouseLiveEffects | null;
  nearestNpc: NPC | null;
  activeSpellTimers: {
    frostShieldTimer: number;
    hugTimer: number;
    starSenseTimer: number;
    dawnTimer: number;
    warmthTimer: number;
    dreamwalkTimer: number;
    tideTimer: number;
    moonPullTimer: number;
    echoTimer?: number;
    frostGlowTimer?: number;
    thermalGlideTimer?: number;
    echoMagnetTimer?: number;
  };
  lowQuality: boolean;
  gfxQuality?: number; // 0=Auto, 1=Smooth, 2=High, 3=Ultra
  bloomEnabled?: boolean;
  wayfinderTarget?: { x: number; y: number; label: string; icon: string; color?: string } | null;
  spellCastTime?: number;
  spellCastColor?: string;
  comboStreak?: number;
  isTitleMode: boolean;
  cameraYaw: number;
  cameraPitch?: number;
  cameraZoom: number;
  cameraPreset: CameraPreset3D;
  cameraShake?: { x: number; y: number };
  winxTransform?: {
    phase: 'spark' | 'closeup' | 'ribbons' | 'spin' | 'wings' | 'pose';
    progress: number;
  };
  merfolkUnlocked?: boolean;
  hasBoatSail?: boolean;
  boatUpgrades?: {
    sail?: boolean;
    rudder?: boolean;
    keel?: boolean;
    jib?: boolean;
    hull?: boolean;
  };
  merfolkTransform?: {
    phase: 'bubbles' | 'closeup' | 'currents' | 'spin' | 'tail' | 'pose';
    progress: number;
  };
  fishing?: {
    active: boolean;
    mode: 'idle' | 'reeling' | 'celebrate';
    ledgeTx: number;
    ledgeTz: number;
    waterTx: number;
    waterTz: number;
    facingYaw: number;
    reelProgress: number;
    caughtFishColor?: string;
    celebrateElapsed?: number;
  };
}

// Module-level reusable math scratch objects (zero-GC inside animation loop)
const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _v3Up = new THREE.Vector3(0, 1, 0);
const _v3Dir = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _col = new THREE.Color();
const _col2 = new THREE.Color();
const _col3 = new THREE.Color();
const _col4 = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function enrichVibrantColor(
  c: THREE.Color,
  satBoost = 0.24,
  lightShift = -0.04,
  minChroma = 0.08
): THREE.Color {
  const maxC = Math.max(c.r, c.g, c.b);
  const minC = Math.min(c.r, c.g, c.b);
  const chroma = maxC - minC;
  if (chroma < minChroma) return c; // keep sparkling snow & clouds crisp white
  c.getHSL(_hsl);
  const nextS = Math.min(1.0, _hsl.s + satBoost * (1 - _hsl.s * 0.32));
  const scaledShift = lightShift * Math.min(1, chroma * 2.4);
  const nextL = Math.max(0.06, Math.min(0.92, _hsl.l + scaledShift));
  c.setHSL(_hsl.h, nextS, nextL);
  return c;
}

const CHUNK_HALF = 30; // 60x60 tiles visible terrain
const CHUNK_SIZE = CHUNK_HALF * 2;
const PROP_RADIUS_ULTRA = 34;
const PROP_RADIUS = 23;
const PROP_RADIUS_TABLET = 18;
const PROP_RADIUS_LOW = 15;

const TOWN_ROOF_HEX = [0xe86f88, 0x5ea0de, 0xeb9d4d, 0x8574dc, 0x57b181];

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    let rendererStr = String(gl.getParameter(gl.RENDERER) || '');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const unmasked = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
      if (unmasked) rendererStr += ' ' + String(unmasked);
    }
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa Offscreen/i.test(rendererStr);
  } catch {
    return false;
  }
}

function detectDiscreteHighEndGpu(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    let rendererStr = String(gl.getParameter(gl.RENDERER) || '');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const unmasked = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
      if (unmasked) rendererStr += ' ' + String(unmasked);
    }
    return /RTX|GTX|Radeon RX|Intel Arc|Apple M[1-9]\s*(Pro|Max|Ultra)/i.test(rendererStr);
  } catch {
    return false;
  }
}

const FilmicGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVibrance: { value: 0.16 },
    uVignette: { value: 0.09 },
    uMagicFlash: { value: 0.0 },
    uMagicColor: { value: new THREE.Color('#ffd23f') },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVibrance;
    uniform float uVignette;
    uniform float uMagicFlash;
    uniform vec3 uMagicColor;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float maxCh = max(col.r, max(col.g, col.b));
      float minCh = min(col.r, min(col.g, col.b));
      float sat = maxCh - minCh;
      col = mix(vec3(lum), col, 1.0 + uVibrance * (1.0 - sat));
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      float vig = 1.0 - smoothstep(0.18, 0.76, r2) * uVignette;
      col *= vig;
      if (uMagicFlash > 0.002) {
        float halo = smoothstep(0.12, 0.72, r2);
        col += uMagicColor * uMagicFlash * (0.14 + halo * 0.34);
      }
      gl_FragColor = vec4(col, texel.a);
    }
  `,
};

const TERRAIN_SUBDIV = 2; // 0.5-tile grid resolution for silky smooth slopes & coastlines

interface TerraceAnchor {
  tx: number;
  tz: number;
  baseH: number;
  innerR: number;
  outerR: number;
}

let activeSurfaceTerraces: TerraceAnchor[] = [];
let activeDiveTerraces: TerraceAnchor[] = [];
let activeSkyTerraces: TerraceAnchor[] = [];
let activeGlowdeepTerraces: TerraceAnchor[] = [];
let activeMoonTerraces: TerraceAnchor[] = [];

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function applyTerraceFlatten(h: number, tx: number, tz: number, terraces: readonly TerraceAnchor[]): number {
  let maxW = 0;
  let targetH = h;
  for (let i = 0; i < terraces.length; i++) {
    const tr = terraces[i];
    const dx = tx - tr.tx;
    const dz = tz - tr.tz;
    const dSq = dx * dx + dz * dz;
    if (dSq >= tr.outerR * tr.outerR) continue;
    const d = Math.sqrt(dSq);
    const w = 1 - smoothstep01(tr.innerR, tr.outerR, d);
    if (w > maxW) {
      maxW = w;
      targetH = tr.baseH;
    }
  }
  return maxW > 0 ? h + (targetH - h) * maxW : h;
}

function sampleSurfaceMacroTileH(ix: number, iz: number, B: Uint8Array): number {
  const x = Math.max(0, Math.min(N - 1, ix));
  const z = Math.max(0, Math.min(N - 1, iz));
  const b = B[z * N + x];
  if (b === 0) return -0.82;
  if (b === 1) return -0.19;
  if (b === 2) return 0.19;
  if (b === 3) return 0.50; // Meadow
  if (b === 4) return 0.32; // Whisper Woods
  if (b === 5) return 0.62; // Blossom Grove
  if (b === 6) return 0.88; // Sunlit Dunes
  if (b === 7) return 1.04; // Frostpeak Tundra
  if (b === 8) return 2.48; // Pebble Peaks massif
  if (b === 9) return 0.84; // Honeycomb Hills
  if (b === 10) return 0.68; // Wildflower Terraces
  if (b === 11) return 0.14; // Tidepool Lagoon
  if (b === 12) return 0.22; // Coral Shallows
  if (b === 13) return 0.72; // Hot Spring Terraces
  if (b === 14) return 1.38; // Cinder Cradle
  if (b === 15) return 0.24; // Lily Marsh
  if (b === 16) return 0.20; // Mirror Fens
  if (b === 17) return 1.12; // Crystal Ice Caves
  if (b === 18) return 0.48; // Bellwood Floor
  if (b === 19) return 1.06; // Chime Canopy
  if (b === 20) return 1.28; // Dawn Spire
  return 0.50;
}

function sampleSurfaceFilteredMacro(tx: number, tz: number, B: Uint8Array): number {
  const rx = Math.round(tx);
  const rz = Math.round(tz);
  // 9-tap diamond kernel spanning ±2.5 tiles for wide, natural mountain foothills & valleys
  const hC = sampleSurfaceMacroTileH(rx, rz, B);
  const hN = sampleSurfaceMacroTileH(rx, rz - 2, B);
  const hS = sampleSurfaceMacroTileH(rx, rz + 2, B);
  const hW = sampleSurfaceMacroTileH(rx - 2, rz, B);
  const hE = sampleSurfaceMacroTileH(rx + 2, rz, B);
  const hNW = sampleSurfaceMacroTileH(rx - 1, rz - 1, B);
  const hNE = sampleSurfaceMacroTileH(rx + 1, rz - 1, B);
  const hSW = sampleSurfaceMacroTileH(rx - 1, rz + 1, B);
  const hSE = sampleSurfaceMacroTileH(rx + 1, rz + 1, B);
  return hC * 0.24 + (hN + hS + hW + hE) * 0.10 + (hNW + hNE + hSW + hSE) * 0.09;
}

function getBathymetryRelief(tx: number, tz: number, isShallow: boolean): number {
  const rf = WORLD_ANCHORS.reef;

  // 1. Starlit Kelp Trench: deep V-shaped NW-SE submarine tectonic rift (-2.10)
  const dKelpAxis =
    distToSegment(
      tx,
      tz,
      rf.starlitKelpTrench.tx - 16,
      rf.starlitKelpTrench.ty - 12,
      rf.starlitKelpTrench.tx + 16,
      rf.starlitKelpTrench.ty + 14
    ) +
    (vn(tx * 0.11, tz * 0.11, 71) - 0.5) * 2.6;
  const kelpTrenchWall = 1 - smoothstep01(1.8, 8.4, dKelpAxis);
  const kelpRim = smoothstep01(4.6, 8.8, dKelpAxis) * (1 - smoothstep01(8.8, 14.5, dKelpAxis));

  // 2. Coral Concert Hall: sculpted submarine amphitheater bowl
  const dCoral = Math.hypot(tx - rf.coralConcertHall.tx, tz - rf.coralConcertHall.ty);
  const coralBowl = 1 - smoothstep01(2.4, 7.2, dCoral);
  const coralRim = smoothstep01(5.4, 8.4, dCoral) * (1 - smoothstep01(8.4, 12.6, dCoral));

  // 3. Atoll Sunken Ruins: sunken cove basin
  const dRuins = Math.hypot(tx - rf.atollSunkenRuins.tx, tz - rf.atollSunkenRuins.ty);
  const ruinsBowl = 1 - smoothstep01(1.6, 5.2, dRuins);

  // 4. Sunken Pearl Grotto: western reef amphitheater grotto
  const dGrotto = Math.hypot(tx - rf.sunkenPearlGrotto.tx, tz - rf.sunkenPearlGrotto.ty);
  const grottoBowl = 1 - smoothstep01(2.0, 6.4, dGrotto);

  // 5. Outer Quadrant Ocean Basins & Shelves (aurora trench, whale sanctuary, abyssal garden, thermal vents, starfall plaza)
  const dAuroraTrench = Math.hypot(tx - rf.auroraCoralTrench.tx, tz - rf.auroraCoralTrench.ty);
  const auroraBowl = 1 - smoothstep01(2.2, 7.6, dAuroraTrench);
  const dWestGarden = Math.hypot(tx - rf.westernAbyssalGarden.tx, tz - rf.westernAbyssalGarden.ty);
  const westGardenBowl = 1 - smoothstep01(2.0, 7.0, dWestGarden);
  const dStarfallSea = Math.hypot(tx - rf.starfallSunkenPlaza.tx, tz - rf.starfallSunkenPlaza.ty);
  const starfallBowl = 1 - smoothstep01(2.2, 7.2, dStarfallSea);
  const dVents = Math.hypot(tx - rf.cinderThermalVents.tx, tz - rf.cinderThermalVents.ty);
  const ventsMound = smoothstep01(4.2, 7.5, dVents) * (1 - smoothstep01(7.5, 11.5, dVents));

  // 6. Winding abyssal oceanic trenches between outer islands vs raised coral seamount banks
  const riftWave = Math.abs(
    Math.sin(tx * 0.036 + tz * 0.028 + (vn(tx * 0.025, tz * 0.025, 72) - 0.5) * 3.1)
  );
  const abyssRift = 1 - smoothstep01(0.06, 0.34, riftWave);
  const reefSeamount = smoothstep01(0.54, 0.92, fbm(tx * 0.042, tz * 0.042, 73));

  if (isShallow) {
    const shelfRipple = (vn(tx * 0.22, tz * 0.22, 74) - 0.5) * 0.09;
    return -0.17 + shelfRipple - ruinsBowl * 0.38 - coralBowl * 0.48 - grottoBowl * 0.34;
  }

  let depth = -0.62 - abyssRift * 0.96 + reefSeamount * 0.34;
  depth -= kelpTrenchWall * 1.42;
  depth += kelpRim * 0.24;
  depth -= coralBowl * 0.52;
  depth += coralRim * 0.22;
  depth -= grottoBowl * 0.48;
  depth -= auroraBowl * 0.42 + westGardenBowl * 0.34 + starfallBowl * 0.36;
  depth += ventsMound * 0.26;
  depth += (vn(tx * 0.19, tz * 0.19, 75) - 0.5) * 0.14;
  return Math.max(-2.18, Math.min(-0.22, depth));
}

// Precomputed O(1) surface terrain heightfield cache (rebuilt once per world generation B array)
let cachedSurfaceGridB: Uint8Array | null = null;
let cachedSurfaceGrid: Float32Array | null = null;
const SURFACE_GRID_STRIDE = N + 1;

function computeExactRawSurfaceTerrainH(tx: number, tz: number, B: Uint8Array): number {
  const cx = Math.max(0, Math.min(N - 1, Math.floor(tx)));
  const cz = Math.max(0, Math.min(N - 1, Math.floor(tz)));
  const b = B[cz * N + cx];

  if (b < 2) {
    const rx = Math.round(tx);
    const rz = Math.round(tz);
    let landNear = 0;
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = Math.max(0, Math.min(N - 1, rx + ox));
      const nz = Math.max(0, Math.min(N - 1, rz + oz));
      if (B[nz * N + nx] >= 2) landNear += Math.abs(ox) + Math.abs(oz) === 1 ? 0.45 : 0.22;
    }
    const coastShelf = clamp01(landNear);
    const bathy = getBathymetryRelief(tx, tz, b === 1);
    return Math.min(-0.08, bathy * (1 - coastShelf * 0.55) - 0.11 * coastShelf);
  }

  const rx = Math.round(tx);
  const rz = Math.round(tz);
  let waterNear = 0;
  for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
    const nx = Math.max(0, Math.min(N - 1, rx + ox));
    const nz = Math.max(0, Math.min(N - 1, rz + oz));
    if (B[nz * N + nx] < 2) waterNear += Math.abs(ox) + Math.abs(oz) === 1 ? 0.55 : 0.24;
  }
  const coastAtten = 1 - clamp01(waterNear) * 0.84;

  const sx = tx - 0.5;
  const sz = tz - 0.5;
  const x0 = Math.floor(sx);
  const z0 = Math.floor(sz);
  const fx = sx - x0;
  const fz = sz - z0;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const f00 = sampleSurfaceFilteredMacro(x0, z0, B);
  const f10 = sampleSurfaceFilteredMacro(x0 + 1, z0, B);
  const f01 = sampleSurfaceFilteredMacro(x0, z0 + 1, B);
  const f11 = sampleSurfaceFilteredMacro(x0 + 1, z0 + 1, B);
  let h = (f00 * (1 - ux) + f10 * ux) * (1 - uz) + (f01 * (1 - ux) + f11 * ux) * uz;

  const isl = WORLD_ANCHORS.islands;
  const tws = WORLD_ANCHORS.towns;

  // 1. Lantern Isle Central Heart Valley (scaled for 600x600)
  const dCenterValley = Math.hypot(tx - isl.lanternIsle.tx, tz - isl.lanternIsle.ty);
  const centerValleyMask = 1 - smoothstep01(16.0, 34.0, dCenterValley);
  h = h * (1 - centerValleyMask * 0.72) + 0.39 * (centerValleyMask * 0.72);

  // 2. Rolling Meadow & Blossom Hills
  const rollingHills =
    (fbm(tx * 0.036, tz * 0.036, 41) - 0.42) * 1.28 +
    Math.sin(tx * 0.11 + tz * 0.075) * Math.cos(tz * 0.10 - tx * 0.068) * 0.24;
  if (b === 3 || b === 5) {
    h += Math.max(-0.15, rollingHills * 1.08) * (1 - centerValleyMask * 0.84);
  }

  // 3. Honeycomb Hills & Wildflower Terraces: sweeping golden clover hills & terraced amphitheaters
  const dHoney = Math.hypot(tx - isl.honeycombHills.tx, tz - isl.honeycombHills.ty);
  if (dHoney < 52 || b === 9 || b === 10) {
    const honeyMask = dHoney < 52 ? 1 - smoothstep01(24.0, 50.0, dHoney) : 0.45;
    const hillUndul =
      0.72 +
      0.78 * (Math.sin(tx * 0.11) * Math.cos(tz * 0.10) * 0.5 + 0.5) +
      0.56 * vn(tx * 0.08, tz * 0.08, 42);
    const terraceStep = b === 10 ? Math.sin(hillUndul * Math.PI * 2.2) * 0.12 : 0;
    h += honeyMask * (hillUndul + terraceStep);
  }

  // 4. Whisper Woods & Mossgate Sheltered Valley
  if (b === 4) {
    const dMoss = Math.hypot(tx - tws.mossgate.tx, tz - tws.mossgate.ty);
    const mossHollow = 1 - smoothstep01(10.0, 28.0, dMoss);
    const forestHollow = (fbm(tx * 0.048, tz * 0.048, 43) - 0.55) * 0.54;
    h = h * 0.68 + 0.27 * 0.32 + forestHollow - mossHollow * 0.14;
  }

  // 5. Mirror Fens & Lily Marsh Wetland Valley
  const dFens = Math.hypot(tx - isl.mirrorFens.tx, tz - isl.mirrorFens.ty);
  if (dFens < 48 || b === 15 || b === 16) {
    const fenBasin = dFens < 48 ? 1 - smoothstep01(10.0, 29.0, dFens) : 0.55;
    const fenBank = dFens < 48 ? smoothstep01(20.0, 31.0, dFens) * (1 - smoothstep01(31.0, 44.0, dFens)) : 0;
    h = h * (1 - fenBasin * 0.78) + 0.21 * (fenBasin * 0.78) + fenBank * 0.52;
  }

  // 6. Sunlit Dunes Slot Canyons & Terraced Sandstone Mesas
  if (b === 6 && tz < isl.cinderCradle.ty - 64) {
    const ox = tws.oasisRest.tx;
    const oz = tws.oasisRest.ty;
    const canyonWiggle = (vn(tx * 0.072, tz * 0.072, 44) - 0.5) * 5.6;
    const dCan1 = distToSegment(tx, tz, ox - 26, oz - 24, ox + 32, oz + 28) + canyonWiggle;
    const dCan2 = distToSegment(tx, tz, ox, oz, ox + 34, oz - 22) + canyonWiggle * 0.75;
    const dCan = Math.min(dCan1, dCan2);
    const dOasis = Math.hypot(tx - ox, tz - oz);
    const oasisBasin = 1 - smoothstep01(4.2, 12.0, dOasis);

    if (dCan < 4.4 || oasisBasin > 0.35) {
      const gorgeFactor = Math.max(1 - smoothstep01(1.8, 4.8, dCan), oasisBasin);
      h = h * (1 - gorgeFactor * 0.85) + 0.28 * (gorgeFactor * 0.85);
    } else {
      const mesaRise = smoothstep01(3.2, 9.8, dCan) * (1 - oasisBasin);
      const rawMesa = h + mesaRise * (1.18 + 1.38 * fbm(tx * 0.072, tz * 0.072, 45));
      h = rawMesa + Math.sin(rawMesa * Math.PI * 2.1) * 0.16;
    }
  }

  // 7. Pebble Peaks & Northern Frostholm Alpine Mountain Massif
  if (b === 8 || b === 7) {
    const ridgeA = 1 - Math.abs(Math.sin(tx * 0.15 + Math.cos(tz * 0.13) * 1.45));
    const ridgeB = 1 - Math.abs(Math.cos(tz * 0.19 - Math.sin(tx * 0.12) * 1.25));
    const alpineCrest = ridgeA * 0.62 + ridgeB * 0.38;
    const detailPeak = fbm(tx * 0.075, tz * 0.075, 46);
    if (b === 8) {
      h += alpineCrest * 2.25 + detailPeak * 1.28;
    } else {
      h += alpineCrest * 0.88 + (detailPeak - 0.35) * 0.84;
    }
  }

  // 8. Cinder Cradle Volcanic Peak & Geothermal Hot Spring Terraces
  const dCinder = Math.hypot(tx - isl.cinderCradle.tx, tz - isl.cinderCradle.ty);
  if (dCinder < 48) {
    const dCrater = Math.hypot(tx - isl.cinderCradle.tx, tz - (isl.cinderCradle.ty - 14.0));
    const cone = (1 - smoothstep01(5.2, 29.0, dCrater)) * 3.85;
    const calderaBowl = (1 - smoothstep01(1.8, 7.2, dCrater)) * 2.45;
    const southSlope = smoothstep01(isl.cinderCradle.ty - 10, isl.cinderCradle.ty + 14, tz) * 0.88;
    let volc = Math.max(0, cone - calderaBowl - southSlope);
    if (b === 13) {
      // Stepped travertine hot spring shelves
      volc = Math.floor(volc * 2.2) / 2.2 + Math.sin(volc * Math.PI * 2.2) * 0.08;
    }
    h += volc;
  }

  // 9. Aurora Reach Glacial Massif & Crystal Ice Caves
  const dAurora = Math.hypot(tx - isl.auroraReach.tx, tz - isl.auroraReach.ty);
  if (dAurora < 50) {
    const dPeakAu = Math.hypot(tx - isl.auroraReach.tx, tz - (isl.auroraReach.ty - 11));
    const glacierRidge = 1 - Math.abs(Math.sin(tx * 0.17 - tz * 0.15));
    const crystalStep = b === 17 ? 0.55 + glacierRidge * 0.85 : 0;
    h += (1 - smoothstep01(5.0, 32.0, dPeakAu)) * (2.05 + glacierRidge * 1.45) + crystalStep * (1 - smoothstep01(18.0, 46.0, dAurora));
  }

  // 10. Chime Canopy Twin Wooded Valley Ridges
  const dChime = Math.hypot(tx - isl.chimeCanopy.tx, tz - isl.chimeCanopy.ty);
  if (dChime < 48) {
    const dxBell = Math.abs(tx - isl.chimeCanopy.tx);
    const sideRidge = smoothstep01(6.5, 19.0, dxBell) * (1 - smoothstep01(20.0, 37.0, dxBell));
    h += sideRidge * 1.56 + (b === 19 ? 0.36 : 0);
  }

  // 11. Dawn Spire Eastern Mountain Peak
  const dDawn = Math.hypot(tx - isl.dawnSpire.tx, tz - isl.dawnSpire.ty);
  if (dDawn < 46) {
    const islandMask = 1 - smoothstep01(26.0, 43.0, dDawn);
    const eastAscent =
      smoothstep01(isl.dawnSpire.tx - 32, isl.dawnSpire.tx + 4, tx) *
      (1 - smoothstep01(isl.dawnSpire.tx + 8, isl.dawnSpire.tx + 28, tx) * 0.52);
    const summitCrown = 1 - smoothstep01(4.5, 22.0, dDawn);
    h += islandMask * (eastAscent * 2.55 + summitCrown * 1.38);
  }

  // 12. Tidepool Atoll & Coral Shallows Gentle Coastal Knolls
  const dAtoll = Math.hypot(tx - isl.tidepoolAtoll.tx, tz - isl.tidepoolAtoll.ty);
  if (dAtoll < 44) {
    h += (1 - smoothstep01(6.0, 34.0, dAtoll)) * (b === 11 ? 0.18 : 0.62);
  }

  // 13. Expanded Outer Islands: Sapphire Bluff, Maple Mist Isle, Starfall Shoals
  const dSapphire = Math.hypot(tx - isl.sapphireBluff.tx, tz - isl.sapphireBluff.ty);
  if (dSapphire < 44) {
    const bluffMask = 1 - smoothstep01(18.0, 39.0, dSapphire);
    const cliffStep = Math.sin(bluffMask * Math.PI * 1.6) * 0.52;
    h += bluffMask * 1.62 + cliffStep * 0.45;
  }
  const dMaple = Math.hypot(tx - isl.mapleMist.tx, tz - isl.mapleMist.ty);
  if (dMaple < 42) {
    h += (1 - smoothstep01(8.0, 35.0, dMaple)) * 1.12;
  }
  const dStarfall = Math.hypot(tx - isl.starfallShoals.tx, tz - isl.starfallShoals.ty);
  if (dStarfall < 44) {
    h += (1 - smoothstep01(7.0, 36.0, dStarfall)) * 1.72;
  }

  const microUndul =
    Math.sin(tx * 0.34) * Math.cos(tz * 0.31) * 0.055 +
    Math.sin(tx * 0.14 - tz * 0.12) * 0.04;
  const elevated = 0.16 + (h - 0.16) * coastAtten + microUndul * (0.45 + 0.55 * coastAtten);
  return Math.max(0.13, elevated);
}

function ensureSurfaceHeightGrid(B: Uint8Array): Float32Array {
  if (cachedSurfaceGrid && cachedSurfaceGridB === B) {
    return cachedSurfaceGrid;
  }
  const grid = cachedSurfaceGrid || new Float32Array(SURFACE_GRID_STRIDE * SURFACE_GRID_STRIDE);
  for (let z = 0; z < SURFACE_GRID_STRIDE; z++) {
    const row = z * SURFACE_GRID_STRIDE;
    for (let x = 0; x < SURFACE_GRID_STRIDE; x++) {
      grid[row + x] = computeExactRawSurfaceTerrainH(x, z, B);
    }
  }
  cachedSurfaceGrid = grid;
  cachedSurfaceGridB = B;
  return grid;
}

function getRawSurfaceTerrainH(
  tx: number,
  tz: number,
  B: Uint8Array,
  iceMap: Map<number, number>,
  lilyMap?: Map<number, number>
): number {
  const cx = Math.max(0, Math.min(N - 1, Math.floor(tx)));
  const cz = Math.max(0, Math.min(N - 1, Math.floor(tz)));
  const cIdx = cz * N + cx;
  if (B[cIdx] < 2 && (iceMap.has(cIdx) || (lilyMap && lilyMap.has(cIdx)))) return 0.08;

  const grid = ensureSurfaceHeightGrid(B);
  const clampedX = Math.max(0, Math.min(N, tx));
  const clampedZ = Math.max(0, Math.min(N, tz));
  const x0 = Math.min(N - 1, Math.floor(clampedX));
  const z0 = Math.min(N - 1, Math.floor(clampedZ));
  const fx = clampedX - x0;
  const fz = clampedZ - z0;
  const i00 = z0 * SURFACE_GRID_STRIDE + x0;
  const h00 = grid[i00];
  const h10 = grid[i00 + 1];
  const h01 = grid[i00 + SURFACE_GRID_STRIDE];
  const h11 = grid[i00 + SURFACE_GRID_STRIDE + 1];
  return (h00 * (1 - fx) + h10 * fx) * (1 - fz) + (h01 * (1 - fx) + h11 * fx) * fz;
}

function sampleGlowdeepBaseH(ix: number, iz: number): number {
  const x = Math.max(0, Math.min(N - 1, ix));
  const z = Math.max(0, Math.min(N - 1, iz));
  const cell = getGlowdeepCell(x, z);
  if (cell === 'wall') {
    const spire = Math.abs(Math.sin(x * 0.46) * Math.cos(z * 0.42)) * 0.85;
    return 2.32 + spire + vn(x * 0.25, z * 0.25, 87) * 0.45;
  }
  if (cell === 'canal') return -0.48;
  if (cell === 'roots') return 0.18;
  if (cell === 'cinder') return 0.16 + Math.sin(x * 0.28 + z * 0.22) * 0.12;
  return 0.08;
}

function sampleSkyBaseH(ix: number, iz: number, SB: Uint8Array): number {
  const x = Math.max(0, Math.min(N - 1, ix));
  const z = Math.max(0, Math.min(N - 1, iz));
  const sb = SB[z * N + x];
  if (sb === 0) return -0.86;
  if (sb === 4) return 0.92;
  if (sb === 2) return 0.66;
  return 0.42;
}

function sampleMoonRoadBaseH(ix: number, iz: number): number {
  const x = Math.max(0, Math.min(N - 1, ix));
  const z = Math.max(0, Math.min(N - 1, iz));
  const cell = getMoonRoadCell(x, z);
  if (cell === 'silence') return 0.68;
  if (cell === 'platform') return 0.46;
  if (cell === 'road') return 0.34;
  if (cell === 'nebula') return 0.22;
  return -1.48;
}

export type WorldLayer3D = 'surface' | 'sky' | 'dive' | 'glowdeep' | 'moonroad' | 'house';

export function getTerrainHeight3D(
  tx: number,
  tz: number,
  layer: WorldLayer3D,
  B: Uint8Array,
  SB: Uint8Array,
  iceMap: Map<number, number>,
  lilyMap?: Map<number, number>
): number {
  if (layer === 'house') return 0;

  if (layer === 'surface') {
    let h = getRawSurfaceTerrainH(tx, tz, B, iceMap, lilyMap);
    if (bIsDryForTerrace(tx, tz, B) && activeSurfaceTerraces.length) {
      h = applyTerraceFlatten(h, tx, tz, activeSurfaceTerraces);
    }
    return h;
  }

  const sx = tx - 0.5;
  const sz = tz - 0.5;
  const x0 = Math.floor(sx);
  const z0 = Math.floor(sz);
  const fx = sx - x0;
  const fz = sz - z0;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  if (layer === 'sky') {
    const h00 = sampleSkyBaseH(x0, z0, SB);
    const h10 = sampleSkyBaseH(x0 + 1, z0, SB);
    const h01 = sampleSkyBaseH(x0, z0 + 1, SB);
    const h11 = sampleSkyBaseH(x0 + 1, z0 + 1, SB);
    let base = (h00 * (1 - ux) + h10 * ux) * (1 - uz) + (h01 * (1 - ux) + h11 * ux) * uz;
    if (base > 0) {
      const sk = WORLD_ANCHORS.sky;
      const dCastle = Math.hypot(tx - sk.cirrusCastle.tx, tz - sk.cirrusCastle.ty);
      const dUpdraft = Math.hypot(tx - sk.sunriseUpdraftSpire.tx, tz - sk.sunriseUpdraftSpire.ty);
      const dGarden = Math.hypot(tx - sk.aetherGarden.tx, tz - sk.aetherGarden.ty);
      base += (1 - smoothstep01(4.5, 16.0, dCastle)) * 0.48;
      base += (1 - smoothstep01(3.0, 12.5, dUpdraft)) * 0.74;
      base += (1 - smoothstep01(3.5, 12.0, dGarden)) * 0.36;
      base += Math.sin(tx * 0.28 + tz * 0.24) * 0.08;
      if (activeSkyTerraces.length) {
        base = applyTerraceFlatten(base, tx, tz, activeSkyTerraces);
      }
    }
    return base;
  }
  if (layer === 'dive') {
    const cx = Math.max(0, Math.min(N - 1, Math.floor(tx)));
    const cz = Math.max(0, Math.min(N - 1, Math.floor(tz)));
    const bHere = B[cz * N + cx];
    let h = getBathymetryRelief(tx, tz, bHere === 1);
    if (bHere >= 2) {
      // Smooth central sunlit sea-cavern floor so players swim cleanly straight across the middle
      const dHeart = Math.hypot(tx - WORLD_ANCHORS.reef.heartReefVault.tx, tz - WORLD_ANCHORS.reef.heartReefVault.ty);
      const heartBowl = 1 - smoothstep01(3.0, 9.5, dHeart);
      h = h * 0.65 - 0.16 - heartBowl * 0.18;
    }
    if (activeDiveTerraces.length) {
      h = applyTerraceFlatten(h, tx, tz, activeDiveTerraces);
    }
    return h;
  }
  if (layer === 'glowdeep') {
    const h00 = sampleGlowdeepBaseH(x0, z0);
    const h10 = sampleGlowdeepBaseH(x0 + 1, z0);
    const h01 = sampleGlowdeepBaseH(x0, z0 + 1);
    const h11 = sampleGlowdeepBaseH(x0 + 1, z0 + 1);
    let base = (h00 * (1 - ux) + h10 * ux) * (1 - uz) + (h01 * (1 - ux) + h11 * ux) * uz;
    if (activeGlowdeepTerraces.length) {
      base = applyTerraceFlatten(base, tx, tz, activeGlowdeepTerraces);
    }
    const gd = WORLD_ANCHORS.glowdeep;
    const dRoot = Math.hypot(tx - gd.rootedRest.tx, tz - gd.rootedRest.ty);
    const dCons = Math.hypot(tx - gd.crystalConservatory.tx, tz - gd.crystalConservatory.ty);
    if (dRoot < 7.0 || dCons < 6.5) return 0.16;
    return base + Math.sin(tx * 0.55) * Math.cos(tz * 0.52) * 0.04;
  }

  // Smooth bilinear Moon Road elevation across platforms, silver bridges, silence watchtower & walkable nebulae
  const m00 = sampleMoonRoadBaseH(x0, z0);
  const m10 = sampleMoonRoadBaseH(x0 + 1, z0);
  const m01 = sampleMoonRoadBaseH(x0, z0 + 1);
  const m11 = sampleMoonRoadBaseH(x0 + 1, z0 + 1);
  let moonH = (m00 * (1 - ux) + m10 * ux) * (1 - uz) + (m01 * (1 - ux) + m11 * ux) * uz;
  if (activeMoonTerraces.length) {
    moonH = applyTerraceFlatten(moonH, tx, tz, activeMoonTerraces);
  }
  return moonH;
}

function bIsDryForTerrace(tx: number, tz: number, B: Uint8Array): boolean {
  const cx = Math.max(0, Math.min(N - 1, Math.floor(tx)));
  const cz = Math.max(0, Math.min(N - 1, Math.floor(tz)));
  return B[cz * N + cx] >= 2;
}

function getActorGroundY3D(
  x2d: number,
  y2d: number,
  layer: WorldLayer3D,
  B: Uint8Array,
  SB: Uint8Array,
  iceMap: Map<number, number>,
  lilyMap?: Map<number, number>
): number {
  if (layer === 'house') return 0;
  const tx = x2d / T;
  const tz = y2d / T;
  const h = getTerrainHeight3D(tx, tz, layer, B, SB, iceMap, lilyMap);
  if (layer === 'surface' && h < 0) return -0.18; // waterline anchor for surface swimming & wakes
  if (layer === 'glowdeep' && h < -0.1) return -0.14; // luminous canal waterline anchor
  if (layer === 'sky' && h < 0) return 0.36; // sky flight floor baseline
  if (layer === 'moonroad' && h < 0.15) return 0.24;
  return h;
}

function fastActorGroundY3D(
  x2d: number,
  y2d: number,
  layer: WorldLayer3D,
  B: Uint8Array,
  SB: Uint8Array,
  iceMap: Map<number, number>
): number {
  if (layer === 'house') return 0;
  if (layer === 'surface') {
    const h = getRawSurfaceTerrainH(x2d / T, y2d / T, B, iceMap);
    return h < 0 ? -0.18 : h;
  }
  return getActorGroundY3D(x2d, y2d, layer, B, SB, iceMap);
}

interface InstancedBatch {
  mesh: THREE.InstancedMesh;
  max: number;
  count: number;
}

export class WorldRenderer3D {
  public readonly isSoftwareGl: boolean;
  public readonly isDiscreteGpu: boolean;
  public readonly isMobileMode: boolean;
  public readonly isTabletMode: boolean;
  public readonly container: HTMLElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  private shadowMapRes = 2048;
  private shadowExtent = 24;

  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private composer: EffectComposer | null = null;
  private composerFailed = false;
  private composerColorType: THREE.TextureDataType = THREE.HalfFloatType;
  private renderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private filmicPass: ShaderPass | null = null;
  private outputPass: OutputPass | null = null;
  private activeQualityTier: 'smooth' | 'high' | 'ultra' = 'high';
  private onContextLostCb?: () => void;
  private onContextRestoredCb?: () => void;
  private surfaceHeightCache = new Float32Array(52 * 52);
  private chunkTileR = new Float32Array(64 * 64);
  private chunkTileG = new Float32Array(64 * 64);
  private chunkTileB = new Float32Array(64 * 64);
  private chunkTileBiome = new Float32Array(64 * 64);
  private chunkTileRoad = new Float32Array(64 * 64);
  private bgColor = new THREE.Color('#66b5ea');
  private biomeFogCol = new THREE.Color('#9ad5f8');
  private biomeZenithCol = new THREE.Color('#3b90d9');
  private biomeSunCol = new THREE.Color('#fff5d8');
  private biomeRimCol = new THREE.Color('#d6f2ff');
  private biomeFogDensitySmooth = 0.0023;
  private lastBiomeAtmosTime = -1;
  private fog: THREE.FogExp2;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private playerLight: THREE.PointLight;
  private lanternTreeLight: THREE.PointLight;
  private spellCastLight: THREE.PointLight;

  // Terrain & Realm Backdrops
  private skyDomeMesh: THREE.Mesh;
  private skyDomeMat: THREE.ShaderMaterial;
  private terrainGeo: THREE.BufferGeometry;
  private terrainMat: THREE.MeshStandardMaterial;
  private terrainMesh: THREE.Mesh;
  private farTerrainGeo!: THREE.BufferGeometry;
  private farTerrainMat!: THREE.MeshStandardMaterial;
  private farTerrainMesh!: THREE.Mesh;
  private farTerrainStateKey = '';
  private horizonMountainsMesh!: THREE.InstancedMesh;
  private sunShaftGroup!: THREE.Group;
  private sunShaftMats: THREE.MeshBasicMaterial[] = [];
  private waterMesh: THREE.Mesh;
  private diveCausticsMesh: THREE.Mesh;
  private causticTex: THREE.CanvasTexture;
  private skyCloudsMesh: THREE.InstancedMesh;
  private reefRayGroup: THREE.Group;
  private starDome: THREE.Points;
  private terrainOriginTx = -9999;
  private terrainOriginTz = -9999;
  private terrainStateKey = '';

  // Prop & Collectible Instanced Pools
  private batches: Record<string, InstancedBatch> = {};
  private propRebuildKey = '';
  private worldMapSize = N;
  private worldMapBytes = new Uint8Array(N * N * 4);
  private worldMapTex: THREE.DataTexture;
  private worldMapLayerKey = '';
  private shaderUniforms: SharedWorldShaderUniforms = createWorldShaderUniforms();

  // Composite Landmarks & Pooled Buildings
  private archPack!: ArchMaterialPack;
  private landmarkGroup = new THREE.Group();
  private lanternTreeGroup: THREE.Group | null = null;
  private lanternOrbs: THREE.Mesh[] = [];
  private lanternCrownMat1: THREE.MeshStandardMaterial | null = null;
  private lanternCrownMat2: THREE.MeshStandardMaterial | null = null;
  private lanternBarkMat: THREE.MeshStandardMaterial | null = null;
  private homeGroup: THREE.Group | null = null;
  private homeSmokePuffs: THREE.Mesh[] = [];
  private cauldronGroup: THREE.Group | null = null;
  private cauldronBubbles: THREE.Mesh[] = [];
  private teaHouseGroup: THREE.Group | null = null;
  private teaCrescent: THREE.Mesh | null = null;
  private glowPortalGroup: THREE.Group | null = null;
  private moonPortalGroup: THREE.Group | null = null;
  private glowReturnGroup: THREE.Group | null = null;
  private moonReturnGroup: THREE.Group | null = null;
  private cottagePool: THREE.Group[] = [];
  private cottagePoolsByStyle: Record<
    TownArchStyle,
    { groups: THREE.Group[]; roofMats: THREE.MeshStandardMaterial[] }
  > = {
    meadow: { groups: [], roofMats: [] },
    coastal: { groups: [], roofMats: [] },
    desert: { groups: [], roofMats: [] },
    nordic: { groups: [], roofMats: [] },
    blossom: { groups: [], roofMats: [] },
    volcanic: { groups: [], roofMats: [] },
    observatory: { groups: [], roofMats: [] },
    apiary: { groups: [], roofMats: [] },
  };
  private cottageFlowerMats: THREE.MeshStandardMaterial[] = [];
  private cottageSmokePool: THREE.Mesh[][] = [];
  private fountainPool: THREE.Group[] = [];
  private marketStallPools: Record<'bakery' | 'produce' | 'alchemy' | 'fish', THREE.Group[]> = {
    bakery: [],
    produce: [],
    alchemy: [],
    fish: [],
  };
  private townWellPool: THREE.Group[] = [];
  private festivalArchPool: THREE.Group[] = [];
  private flowerCartPool: THREE.Group[] = [];
  private bistroPool: THREE.Group[] = [];
  private pierClusterPool: THREE.Group[] = [];
  private noticeboardPool: THREE.Group[] = [];
  private townPlazaLights: THREE.PointLight[] = [];
  private plazaLightAnchors: { x: number; y: number; z: number }[] = [];
  private streetLampLights: THREE.PointLight[] = [];
  private streetLampAnchors: { x: number; y: number; z: number }[] = [];
  private streetLampGlobeMat: THREE.MeshStandardMaterial | null = null;
  private bubbleDomePool: THREE.Group[] = [];
  private boatPool: THREE.Group[] = [];
  private boatAnchors: { x: number; z: number; yaw: number }[] = [];
  private playerBoatGroup!: THREE.Group;
  private playerBoatSailMesh!: THREE.Mesh;
  private playerBoatJibMesh!: THREE.Mesh;
  private playerBoatPennant!: THREE.Mesh;
  private playerBoatGoldTrim!: THREE.Mesh;
  private playerBoatRudderL!: THREE.Mesh;
  private playerBoatRudderR!: THREE.Mesh;
  private playerBoatKeel!: THREE.Mesh;
  private playerBoatWheel!: THREE.Group;
  private playerBoatWakeL!: THREE.Mesh;
  private playerBoatWakeR!: THREE.Mesh;
  private playerBoatWakeMat!: THREE.MeshBasicMaterial;
  private playerBoatPennantMat!: THREE.MeshStandardMaterial;
  private customLandmarks: WorldLandmark3D[] = [];
  private cachedTownsRef: Town[] | null = null;
  private resolvedLandmarkCoords: { tx: number; tz: number }[] = [];
  private houseInterior: HouseInteriorHandle | null = null;
  private readonly houseDaylightScratch = { sunsetFactor: 0, nightFactor: 0 };

  // Actors
  private playerRig: MochiRig;
  private companionRig: CompanionRig;
  private npcRigs: MochiRig[] = [];
  private hollowRigs: MochiRig[] = [];
  private ghostRigs: MochiRig[] = [];
  private npcSmoothYawMap = new WeakMap<NPC, number>();
  private compSmoothYaw = 0;
  private lastCompX = 0;
  private lastCompZ = 0;
  private hasLastComp = false;

  // Dynamic World VFX (Spells, Move Marker, Orbiters, Weather Particles & Ambient Motes)
  private moveMarkerGroup: THREE.Group;
  private moveMarkerRing: THREE.Mesh;
  private spellAuraRing: THREE.Mesh;
  private spellAuraRing2: THREE.Mesh;
  private frostOrbiters: THREE.Group[] = [];
  private starOrbiters: THREE.Mesh[] = [];
  private hugOrbiters: THREE.Mesh[] = [];
  private flameOrbiters: THREE.Mesh[] = [];
  private treasureBeaconsPool: {
    group: THREE.Group;
    beamMat: THREE.MeshBasicMaterial;
    haloMat: THREE.MeshBasicMaterial;
  }[] = [];
  private magnetBeamsPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private constellationRunesMesh: THREE.InstancedMesh;
  private echoCompassGroup: THREE.Group;
  private echoCompassMat: THREE.MeshBasicMaterial;
  private wayfinderPrismGroup: THREE.Group;
  private wayfinderPrismMat: THREE.MeshBasicMaterial;
  private wayfinderBeamGroup: THREE.Group;
  private wayfinderBeamMat: THREE.MeshBasicMaterial;
  private wayfinderBeamHaloMat: THREE.MeshBasicMaterial;
  private dawnSunGroup: THREE.Group;
  private dawnPillarMat: THREE.MeshBasicMaterial;
  private dawnCoronaMat: THREE.MeshBasicMaterial;
  private hotSpringPoolGroup: THREE.Group;
  private hotSpringMat: THREE.MeshBasicMaterial;
  private hotSpringSteam: THREE.Mesh[] = [];
  private weatherInstMesh: THREE.InstancedMesh;
  private weatherMax = 180;
  private ambientMotesMesh: THREE.InstancedMesh;
  private ambientMotesMax = 130;
  private auroraGroup: THREE.Group;
  private auroraRibbons: THREE.Mesh[] = [];
  private bloomBatch: InstancedBatch;
  private ringVfxPool: THREE.Mesh[] = [];
  private spellProjGeos!: Record<string, THREE.BufferGeometry>;
  private spellProjPool: {
    group: THREE.Group;
    core: THREE.Mesh;
    halo: THREE.Mesh;
    ring: THREE.Mesh;
    coreMat: THREE.MeshBasicMaterial;
    haloMat: THREE.MeshBasicMaterial;
    ringMat: THREE.MeshBasicMaterial;
  }[] = [];
  private particleVfxBatch: InstancedBatch;
  private waterRipplesMesh!: THREE.InstancedMesh;
  private waterRipplesMax = 48;
  private stepRipples: {
    active: boolean;
    x: number;
    y: number;
    z: number;
    age: number;
    maxAge: number;
    maxRadius: number;
    colHex: number;
  }[] = [];
  private lastStepRippleTime = -10;
  private lastBoatRippleTime = -10;

  // 3D Waterside Fishing Stage (Ledge Dock, Bobber, Catenary Line & Leaping Fish)
  private fishingStageGroup!: THREE.Group;
  private fishingLedgeGroup!: THREE.Group;
  private fishingBobberGroup!: THREE.Group;
  private fishingLine!: THREE.Line;
  private fishingLinePositions!: Float32Array;
  private caughtFishGroup!: THREE.Group;
  private caughtFishTail!: THREE.Mesh;
  private caughtFishBodyMat!: THREE.MeshStandardMaterial;
  private caughtFishSparkles: THREE.Mesh[] = [];
  private lastFishingRippleTime = -10;
  private lastFishingSplashTime = -10;

  // Reusable 3D Transformation Stage VFX Rig (Wing & Merfolk sequences)
  private txStageGroup!: THREE.Group;
  private txSigilGroup!: THREE.Group;
  private txSigilOuterMat!: THREE.MeshBasicMaterial;
  private txSigilInnerMat!: THREE.MeshBasicMaterial;
  private txSigilDiskMat!: THREE.MeshBasicMaterial;
  private txSigilStar!: THREE.Group;
  private txMorphRingGroup!: THREE.Group;
  private txMorphRingMat!: THREE.MeshBasicMaterial;
  private txMorphInnerMat!: THREE.MeshBasicMaterial;
  private txHelixGroup!: THREE.Group;
  private txHelixAMat!: THREE.MeshBasicMaterial;
  private txHelixBMat!: THREE.MeshBasicMaterial;
  private txPillarMesh!: THREE.Mesh;
  private txPillarMat!: THREE.MeshBasicMaterial;
  private txShockwaveMesh!: THREE.Mesh;
  private txShockwaveMat!: THREE.MeshBasicMaterial;
  private txMotes: THREE.Mesh[] = [];
  private txMoteMats: THREE.MeshBasicMaterial[] = [];
  private txBackdropMesh!: THREE.Mesh;
  private txBackdropMat!: THREE.ShaderMaterial;
  private txAstrolabeGroup!: THREE.Group;
  private txAstrolabeRings: THREE.Mesh[] = [];
  private txAstrolabeMats: THREE.MeshBasicMaterial[] = [];
  private txBackBurstGroup!: THREE.Group;
  private txBackBurstBlades: THREE.Mesh[] = [];
  private txBackBurstMat!: THREE.MeshBasicMaterial;
  private txCocoonMesh!: THREE.Mesh;
  private txCocoonMat!: THREE.MeshBasicMaterial;
  private txShards: THREE.Mesh[] = [];
  private txShardMats: THREE.MeshBasicMaterial[] = [];
  private txCamRoll = 0;

  // Camera smooth state
  private camPos = new THREE.Vector3();
  private camTarget = new THREE.Vector3();
  private camInitialized = false;
  private activeCamFov = 54;
  private activeCamNear = 0.45;
  private camLandDip = 0;
  private houseInspect: {
    localX: number;
    localY: number;
    localZ: number;
    floorY: number;
    normalX: number;
    normalZ: number;
    dist: number;
    minDist: number;
    maxDist: number;
    orbit: boolean;
    elevOffset: number;
    yawOffset: number;
    pitchOffset: number;
  } | null = null;
  private wasAirborneCam = false;
  private playerSmoothYaw = 0;
  private playerHeadTurn = 0;
  private playerTurnRate = 0;
  private playerGlowTailReveal = 0;
  private currentLayer: WorldLayer3D = 'surface';
  private contextLost = false;
  private disposed = false;

  // Performance & Pooling Caches
  private lastResizeW = -1;
  private lastResizeH = -1;
  private lastResizeDpr = -1;
  private shadowFrameCounter = 0;
  private lastShadowSnapX = 1e9;
  private lastShadowSnapZ = 1e9;
  private lastShadowLayer: WorldLayer3D | '' = '';
  private lastCloudsUpdateTime = -10;
  private lastCloudsLayer: WorldLayer3D | '' = '';
  private lastCloudsKey = '';
  private lastWeatherColorKey = '';
  private lastMoteColorKey = '';
  private activeLowQuality: boolean | null = null;
  private vibrantInitialized = false;
  private cachedNpcsRef: NPC[] | null = null;
  private cachedLanternTree: NPC | null = null;
  private npcLookPool: PlayerLook[] = [];
  private hollowLookPool: PlayerLook[] = [];

  // Owned shared geometries/materials/textures for clean dispose()
  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMats: THREE.Material[] = [];
  private ownedTextures: THREE.Texture[] = [];

  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    hooks?: {
      onContextLost?: () => void;
      onContextRestored?: () => void;
      isMobile?: boolean;
      deviceTier?: 'phone' | 'tablet' | 'desktop';
    }
  ) {
    this.container = container;
    this.onContextLostCb = hooks?.onContextLost;
    this.onContextRestoredCb = hooks?.onContextRestored;
    const coarseTouch =
      typeof window !== 'undefined' &&
      (('ontouchstart' in window) || (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches));
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const inferredPhone = Boolean(coarseTouch && (vw < 640 || (vw >= vh && vh <= 540)));
    const inferredTablet = Boolean(coarseTouch && !inferredPhone && Math.max(vw, vh) <= 1520);
    const isTablet = hooks?.deviceTier === 'tablet' || (hooks?.deviceTier === undefined && inferredTablet);
    const isMobile =
      hooks?.isMobile ?? (hooks?.deviceTier === 'phone' || isTablet || inferredPhone);
    this.isMobileMode = isMobile;
    this.isTabletMode = isTablet;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: isMobile ? 'default' : 'high-performance',
    });
    const gl = renderer.getContext();
    this.isSoftwareGl = detectSoftwareWebGL(gl);
    this.isDiscreteGpu = !this.isSoftwareGl && !isMobile && detectDiscreteHighEndGpu(gl);
    if (this.isSoftwareGl) {
      renderer.setPixelRatio(1);
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = isMobile || this.isSoftwareGl ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    // Pace shadow-map redraws on phones & tablets so mobile GPUs skip redundant double-rendering every frame
    if (isMobile && !this.isSoftwareGl) {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.pointerEvents = 'none';

    container.appendChild(renderer.domElement);
    this.renderer = renderer;
    configureWorldTextureAnisotropy(
      renderer.capabilities.getMaxAnisotropy(),
      isMobile,
      isTablet
    );

    const buildEnvRT = () => {
      const outdoorEnv = createOutdoorEnvScene();
      const rt = this.pmrem.fromScene(outdoorEnv, 0.04);
      outdoorEnv.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
      return rt;
    };

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      this.onContextLostCb?.();
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      try {
        this.envRT?.dispose();
        this.pmrem?.dispose();
        this.pmrem = new THREE.PMREMGenerator(this.renderer);
        this.envRT = buildEnvRT();
        this.scene.environment = this.envRT.texture;
        this.composer?.reset();
      } catch {}
      this.terrainStateKey = '';
      this.worldMapLayerKey = '';
      this.propRebuildKey = '';
      this.vibrantInitialized = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.onContextRestoredCb?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.scene = new THREE.Scene();
    this.scene.background = this.bgColor;
    this.fog = new THREE.FogExp2('#9ad5f8', 0.0023);
    this.scene.fog = this.fog;

    // Outdoor Atmospheric PMREM IBL for sunlit water speculars, bronze reflections, and sky/meadow bounce
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = buildEnvRT();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.62;

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.45, 1350);

    // 3-Point / Hemisphere + Sun + Cool/Warm Rim Fill + Player & Tree Lantern Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xfff5e8, 0x527a6e, 0.88);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3d8, 1.65);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const isPhoneOnly = isMobile && !isTablet;
    const sMapRes = this.isSoftwareGl ? 512 : isPhoneOnly ? 512 : isTablet ? 1024 : 2048;
    this.shadowMapRes = sMapRes;
    this.sunLight.shadow.mapSize.set(sMapRes, sMapRes);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = isMobile ? 64 : 84;
    const sExtent = isMobile ? 19 : 24;
    this.shadowExtent = sExtent;
    this.sunLight.shadow.camera.left = -sExtent;
    this.sunLight.shadow.camera.right = sExtent;
    this.sunLight.shadow.camera.top = sExtent;
    this.sunLight.shadow.camera.bottom = -sExtent;
    this.sunLight.shadow.bias = isMobile ? -0.0007 : -0.00055;
    this.sunLight.shadow.normalBias = isMobile ? 0.036 : 0.025;
    this.sunLight.shadow.radius = isMobile ? 1.0 : 1.5;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // High-resolution world height/road/bathymetry lookup DataTexture for terrain & water shaders
    this.worldMapTex = new THREE.DataTexture(
      this.worldMapBytes,
      this.worldMapSize,
      this.worldMapSize,
      THREE.RGBAFormat
    );
    this.worldMapTex.magFilter = THREE.LinearFilter;
    this.worldMapTex.minFilter = THREE.LinearFilter;
    this.worldMapTex.wrapS = THREE.ClampToEdgeWrapping;
    this.worldMapTex.wrapT = THREE.ClampToEdgeWrapping;
    this.worldMapTex.colorSpace = THREE.NoColorSpace;
    this.worldMapTex.needsUpdate = true;
    this.ownedTextures.push(this.worldMapTex);
    this.shaderUniforms.uWorldMapTex.value = this.worldMapTex;
    this.shaderUniforms.uWorldMapSize.value = this.worldMapSize;

    this.rimLight = new THREE.DirectionalLight(0xd9f2ff, 0.46);
    this.rimLight.castShadow = false;
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    this.playerLight = new THREE.PointLight(0xffe090, 0.0, 12, 1.4);
    this.scene.add(this.playerLight);

    this.lanternTreeLight = new THREE.PointLight(0xffcf60, 0.0, 15, 1.35);
    this.scene.add(this.lanternTreeLight);

    this.spellCastLight = new THREE.PointLight(0xffd23f, 0.0, 14, 1.4);
    this.scene.add(this.spellCastLight);

    // Skip dead plaza PointLights on phones & tablets so Three.js excludes them from every PBR fragment shader
    if (!isMobile) {
      for (let i = 0; i < 2; i++) {
        const pl = new THREE.PointLight(0xffcb78, 0.0, 14, 1.45);
        this.scene.add(pl);
        this.townPlazaLights.push(pl);
      }
    }

    const streetLampLightCount = isMobile ? 2 : 4;
    for (let i = 0; i < streetLampLightCount; i++) {
      const sl = new THREE.PointLight(0xffd272, 0.0, 11.5, 1.5);
      this.scene.add(sl);
      this.streetLampLights.push(sl);
    }

    // Atmospheric Procedural Sky Dome (vast horizon dome for sweeping AAA open-world vistas)
    const skyGeo = isMobile ? new THREE.SphereGeometry(1100, 28, 18) : new THREE.SphereGeometry(1100, 48, 28);
    this.skyDomeMat = createSkyDomeMaterial(this.shaderUniforms);
    this.ownedGeos.push(skyGeo);
    this.ownedMats.push(this.skyDomeMat);
    this.skyDomeMesh = new THREE.Mesh(skyGeo, this.skyDomeMat);
    this.skyDomeMesh.frustumCulled = false;
    this.skyDomeMesh.renderOrder = -10;
    this.scene.add(this.skyDomeMesh);

    // Build Terrain Sliding Chunk Geometry + Biome Micro-Detail Shader
    this.terrainGeo = this.createTerrainChunkGeometry();
    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: false,
    });
    applyTerrainShader(this.terrainMat, this.shaderUniforms);
    this.ownedGeos.push(this.terrainGeo);
    this.ownedMats.push(this.terrainMat);
    this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);

    // Coarse 420x420 Far-World LOD Terrain Skirt (seamless archipelago islands & distant mountain peaks)
    this.farTerrainGeo = this.createFarTerrainGeometry();
    this.farTerrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });
    applyFarTerrainShader(this.farTerrainMat, this.shaderUniforms);
    this.ownedGeos.push(this.farTerrainGeo);
    this.ownedMats.push(this.farTerrainMat);
    this.farTerrainMesh = new THREE.Mesh(this.farTerrainGeo, this.farTerrainMat);
    this.farTerrainMesh.receiveShadow = false;
    this.farTerrainMesh.frustumCulled = false;
    this.scene.add(this.farTerrainMesh);

    // World-Anchored Panoramic Horizon Mountain Range & Archipelago Ring (eliminates tabletop cutout edge)
    const horizonPeakGeo = createHorizonPeakGeometry();
    const horizonPeakMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    });
    applyHorizonRidgeShader(horizonPeakMat, this.shaderUniforms);
    this.ownedGeos.push(horizonPeakGeo);
    this.ownedMats.push(horizonPeakMat);
    const peakCount = 136;
    this.horizonMountainsMesh = new THREE.InstancedMesh(horizonPeakGeo, horizonPeakMat, peakCount);
    this.horizonMountainsMesh.frustumCulled = false;
    this.horizonMountainsMesh.receiveShadow = false;
    const worldCenter = N * 0.5;
    for (let i = 0; i < peakCount; i++) {
      const ang = (i / peakCount) * Math.PI * 2 + (hash(i, 1, 701) - 0.5) * 0.06;
      const tier = i % 3;
      const dirX = Math.cos(ang);
      const dirZ = Math.sin(ang);
      // Distance from worldCenter to the square [0..N, 0..N] map edge along this ray
      const edgeR = worldCenter / Math.max(Math.abs(dirX), Math.abs(dirZ));
      const baseR = (tier === 0 ? 28 : tier === 1 ? 38 : 50) + hash(i, 3, 703) * 16;
      const zScale = 0.72 + hash(i, 6, 706) * 0.32;
      // Conservative peak footprint bound (createHorizonPeakGeometry max radial flare ≈ 1.89x baseR)
      const peakFootprintPad = baseR * 1.92;
      const tierGap = (tier === 0 ? 16 : tier === 1 ? 66 : 128) + hash(i, 2, 702) * 24;
      const ringR = edgeR + peakFootprintPad + tierGap;
      const px = worldCenter + dirX * ringR;
      const pz = worldCenter + dirZ * ringR;
      const peakH = (tier === 0 ? 26 : tier === 1 ? 42 : 60) + hash(i, 4, 704) * 20;
      _v3.set(px, -1.6, pz);
      _euler.set(0, ang + Math.PI * 0.5 + (hash(i, 5, 705) - 0.5) * 0.6, 0);
      _q.setFromEuler(_euler);
      _scale.set(baseR, peakH, baseR * zScale);
      _m4.compose(_v3, _q, _scale);
      this.horizonMountainsMesh.setMatrixAt(i, _m4);
      _col.setHex(tier === 0 ? 0x628b80 : tier === 1 ? 0x5c7d92 : 0x6b84a6);
      this.horizonMountainsMesh.setColorAt(i, _col);
    }
    this.horizonMountainsMesh.instanceMatrix.needsUpdate = true;
    if (this.horizonMountainsMesh.instanceColor) this.horizonMountainsMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.horizonMountainsMesh);

    // Subtle Outdoor Volumetric-Style Sun Shafts (Surface & Sky golden-hour cinema atmosphere)
    this.sunShaftGroup = new THREE.Group();
    const shaftGeo = new THREE.ConeGeometry(4.2, 46, 10, 1, true);
    this.ownedGeos.push(shaftGeo);
    for (let i = 0; i < 4; i++) {
      const sMat = new THREE.MeshBasicMaterial({
        color: 0xffeab8,
        transparent: true,
        opacity: 0.032,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.ownedMats.push(sMat);
      this.sunShaftMats.push(sMat);
      const sMesh = new THREE.Mesh(shaftGeo, sMat);
      sMesh.position.set((i - 1.5) * 14, 18, -28 - (i % 2) * 12);
      sMesh.rotation.z = 0.24;
      sMesh.rotation.x = 0.14;
      this.sunShaftGroup.add(sMesh);
    }
    this.sunShaftGroup.visible = false;
    this.scene.add(this.sunShaftGroup);

    // Shared Procedural Scrolling Water Caustic & Wave Shimmer Texture
    this.causticTex = getWorldCausticTexture();

    // Wide Animated Translucent Ocean / Glowdeep Canal Water Plane (extends cleanly to sky dome horizon)
    const waterSegs = isMobile ? 40 : 72;
    const waterGeo = new THREE.PlaneGeometry(1200, 1200, waterSegs, waterSegs);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x35a8e8,
      emissive: 0x165e88,
      emissiveMap: this.causticTex,
      emissiveIntensity: 0.42,
      roughness: 0.09,
      metalness: 0.16,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    applyWaterShader(waterMat, this.shaderUniforms);
    this.ownedGeos.push(waterGeo);
    this.ownedMats.push(waterMat);
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.y = 0.0;
    this.waterMesh.receiveShadow = false;
    this.scene.add(this.waterMesh);

    // Underwater Projected Sun Caustics Plane (hovers delicately over reef sandbar without blocking camera!)
    const diveCausticGeo = new THREE.PlaneGeometry(100, 100);
    diveCausticGeo.rotateX(-Math.PI / 2);
    const diveCausticMat = new THREE.MeshBasicMaterial({
      map: this.causticTex,
      color: 0x9cfaff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ownedGeos.push(diveCausticGeo);
    this.ownedMats.push(diveCausticMat);
    this.diveCausticsMesh = new THREE.Mesh(diveCausticGeo, diveCausticMat);
    this.diveCausticsMesh.visible = false;
    this.scene.add(this.diveCausticsMesh);

    // Fluffy Multi-Puff 3D Cumulus Clouds (Sky Kingdom cloud deck + Surface horizon clouds)
    const cloudGeo = createCumulusCloudGeometry();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      transparent: true,
      opacity: 0.92,
    });
    this.ownedGeos.push(cloudGeo);
    this.ownedMats.push(cloudMat);
    this.skyCloudsMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, 80);
    this.skyCloudsMesh.frustumCulled = false;
    this.skyCloudsMesh.visible = false;
    this.scene.add(this.skyCloudsMesh);

    // Reef Distant Horizon Light Shafts (strictly kept far back & delicate so foreground stays 100% crisp)
    this.reefRayGroup = new THREE.Group();
    const rayGeo = new THREE.ConeGeometry(1.8, 20, 10, 1, true);
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0x9cf4ff,
      transparent: true,
      opacity: 0.025,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ownedGeos.push(rayGeo);
    this.ownedMats.push(rayMat);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(rayGeo, rayMat);
      m.position.set((i - 1.5) * 9.5, 9.5, -24.0);
      m.rotation.z = 0.18;
      this.reefRayGroup.add(m);
    }
    this.reefRayGroup.visible = false;
    this.scene.add(this.reefRayGroup);

    // Starlight / Moon Road Cosmic Star Dome
    const starPositions = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      const theta = hash(i, 1, 901) * Math.PI * 2;
      const phi = (hash(i, 2, 902) - 0.15) * Math.PI;
      const r = 46 + hash(i, 3, 903) * 14;
      starPositions[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      starPositions[i * 3 + 1] = Math.sin(phi) * r * 0.75 + 6;
      starPositions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    const domeGeo = new THREE.BufferGeometry();
    domeGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const domeMat = new THREE.PointsMaterial({
      color: 0xfff3b8,
      size: 0.55,
      transparent: true,
      opacity: 0.88,
      sizeAttenuation: true,
    });
    this.ownedGeos.push(domeGeo);
    this.ownedMats.push(domeMat);
    this.starDome = new THREE.Points(domeGeo, domeMat);
    this.starDome.visible = false;
    this.scene.add(this.starDome);

    // Shared Architectural Shader Material Pack
    this.archPack = createArchMaterialPack(this.shaderUniforms, (m) => {
      this.ownedMats.push(m);
      return m;
    });

    // Initialize InstancedMesh Batches for all Foliage, Props, Collectibles & Fish
    this.initPropBatches();
    this.scene.add(this.landmarkGroup);

    // Pre-build Landmark Structures
    this.buildStaticLandmarks();

    // Pooled Storybook Town Cottages, Waystones & Bubble Domes (Shader-Enhanced Model Pack)
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.ownedGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.ownedMats.push(m);
      return m;
    };
    const structShadowGeo = trackGeo(new THREE.PlaneGeometry(3.2, 2.5));
    structShadowGeo.rotateX(-Math.PI / 2);
    const structShadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: getSoftShadowTexture(),
        color: 0xffffff,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const styleCounts: [TownArchStyle, number][] = [
      ['meadow', 14],
      ['coastal', 12],
      ['desert', 8],
      ['nordic', 10],
      ['blossom', 14],
      ['volcanic', 8],
      ['observatory', 10],
      ['apiary', 10],
    ];
    for (const [style, count] of styleCounts) {
      for (let i = 0; i < count; i++) {
        const { group, roofMat, smokePuffs } = buildDetailedCottage(
          TOWN_ROOF_HEX[i % TOWN_ROOF_HEX.length],
          this.shaderUniforms,
          this.archPack,
          trackGeo,
          trackMat,
          this.cottageFlowerMats,
          style
        );
        const cotAo = new THREE.Mesh(structShadowGeo, structShadowMat);
        cotAo.position.set(0, 0.03, 0.08);
        group.add(cotAo);
        group.visible = false;
        this.landmarkGroup.add(group);
        this.cottagePool.push(group);
        this.cottageSmokePool.push(smokePuffs);
        this.cottagePoolsByStyle[style].groups.push(group);
        this.cottagePoolsByStyle[style].roofMats.push(roofMat);
      }
    }
    if (this.homeGroup) {
      const homeAo = new THREE.Mesh(structShadowGeo, structShadowMat);
      homeAo.scale.set(1.12, 1, 1.12);
      homeAo.position.set(0.18, 0.03, 0.08);
      this.homeGroup.add(homeAo);
    }
    if (this.lanternTreeGroup) {
      const treeAo = new THREE.Mesh(structShadowGeo, structShadowMat);
      treeAo.scale.set(1.55, 1, 1.9);
      treeAo.position.set(0, 0.03, 0);
      this.lanternTreeGroup.add(treeAo);
    }
    for (let i = 0; i < 12; i++) {
      const f = buildDetailedFountainWaystone(this.archPack, trackGeo);
      f.visible = false;
      this.landmarkGroup.add(f);
      this.fountainPool.push(f);
    }
    const stallVariants: ('bakery' | 'produce' | 'alchemy' | 'fish')[] = ['bakery', 'produce', 'alchemy', 'fish'];
    for (const sv of stallVariants) {
      for (let i = 0; i < 10; i++) {
        const ms = buildDetailedMarketStall(sv, this.shaderUniforms, this.archPack, trackGeo, trackMat);
        ms.visible = false;
        this.landmarkGroup.add(ms);
        this.marketStallPools[sv].push(ms);
      }
    }
    for (let i = 0; i < 10; i++) {
      const tw = buildDetailedTownWell(this.archPack, trackGeo, trackMat);
      tw.visible = false;
      this.landmarkGroup.add(tw);
      this.townWellPool.push(tw);
    }
    for (let i = 0; i < 24; i++) {
      const fa = buildDetailedFestivalArch(this.shaderUniforms, this.archPack, trackGeo, trackMat);
      fa.visible = false;
      this.landmarkGroup.add(fa);
      this.festivalArchPool.push(fa);
    }
    for (let i = 0; i < 20; i++) {
      const fc = buildDetailedFlowerCart(this.archPack, trackGeo, trackMat);
      fc.visible = false;
      this.landmarkGroup.add(fc);
      this.flowerCartPool.push(fc);
    }
    for (let i = 0; i < 20; i++) {
      const bs = buildDetailedBistroSet(this.archPack, trackGeo, trackMat);
      bs.visible = false;
      this.landmarkGroup.add(bs);
      this.bistroPool.push(bs);
    }
    for (let i = 0; i < 18; i++) {
      const hp = buildDetailedHarborPierCluster(this.archPack, trackGeo, trackMat);
      hp.visible = false;
      this.landmarkGroup.add(hp);
      this.pierClusterPool.push(hp);
    }
    for (let i = 0; i < 12; i++) {
      const nb = buildDetailedNoticeboard(this.archPack, trackGeo, trackMat);
      nb.visible = false;
      this.landmarkGroup.add(nb);
      this.noticeboardPool.push(nb);
    }
    for (let i = 0; i < 16; i++) {
      const d = buildDetailedBubbleDome(this.archPack, trackGeo, trackMat);
      d.visible = false;
      this.landmarkGroup.add(d);
      this.bubbleDomePool.push(d);
    }

    // Pooled Coastal Harbor Rowboats / Sail-Skiffs (tapered skiff hulls bobbing gently along island coastlines)
    const hullGeo = trackGeo(createCoastalSkiffHullGeometry());
    const gunwaleGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.04, 0.72));
    const mastGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.038, 0.94, 7));
    const sailGeo = trackGeo(new THREE.PlaneGeometry(0.46, 0.62));
    const sailTex = getWorldTextureSet('wovenSail');
    const sailMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff8ef,
        map: sailTex.map,
        bumpMap: sailTex.bumpMap,
        bumpScale: 0.014,
        roughness: 0.58,
        side: THREE.DoubleSide,
      })
    );
    const benchGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.045, 0.14));
    const lanternGeo = trackGeo(new THREE.SphereGeometry(0.068, 8, 6));
    for (let i = 0; i < 7; i++) {
      const bg = new THREE.Group();
      const hull = new THREE.Mesh(hullGeo, this.archPack.timber);
      hull.position.y = 0.02;
      hull.castShadow = true;
      const deck = new THREE.Mesh(gunwaleGeo, this.archPack.plaster);
      deck.position.set(0, 0.12, 0);
      const bench = new THREE.Mesh(benchGeo, this.archPack.copper);
      bench.position.set(0, 0.17, 0);
      const mast = new THREE.Mesh(mastGeo, this.archPack.timber);
      mast.position.set(0, 0.56, 0.08);
      const sail = new THREE.Mesh(sailGeo, sailMat);
      sail.position.set(0.04, 0.62, 0.08);
      sail.rotation.y = 0.25;
      sail.name = 'boatSail';
      const bowLamp = new THREE.Mesh(lanternGeo, this.archPack.warmWindow);
      bowLamp.position.set(0, 0.3, 0.46);
      bg.add(hull, deck, bench, mast, sail, bowLamp);
      bg.visible = false;
      this.landmarkGroup.add(bg);
      this.boatPool.push(bg);
    }

    // Player's Full-3D Puddle II Schooner (Captain Barnacle's upgraded vessel, scaled to generously fit player & companion!)
    const PLAYER_BOAT_SCALE = 2.1;
    this.playerBoatGroup = new THREE.Group();
    this.playerBoatGroup.scale.setScalar(PLAYER_BOAT_SCALE);
    this.playerBoatGroup.visible = false;
    const pbHull = new THREE.Mesh(hullGeo, this.archPack.timber);
    pbHull.position.y = 0.0;
    pbHull.scale.set(2.05, 1.55, 2.25);
    pbHull.castShadow = true;
    pbHull.receiveShadow = true;

    const pbDeckGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.075, 1.68));
    const pbDeck = new THREE.Mesh(pbDeckGeo, this.archPack.plaster);
    pbDeck.position.set(0, 0.28, -0.02);
    pbDeck.receiveShadow = true;

    // Raised stern quarterdeck where player stands at the helm
    const pbSternGeo = trackGeo(new THREE.BoxGeometry(0.96, 0.16, 0.68));
    const pbStern = new THREE.Mesh(pbSternGeo, this.archPack.timber);
    pbStern.position.set(0, 0.36, -0.58);
    pbStern.castShadow = true;
    pbStern.receiveShadow = true;

    // Side gunwale rails & stern rail
    const pbRailGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.18, 1.85));
    const pbRailL = new THREE.Mesh(pbRailGeo, this.archPack.timber);
    pbRailL.position.set(-0.46, 0.39, -0.05);
    const pbRailR = new THREE.Mesh(pbRailGeo, this.archPack.timber);
    pbRailR.position.set(0.46, 0.39, -0.05);
    const pbSternRailGeo = trackGeo(new THREE.BoxGeometry(0.98, 0.16, 0.065));
    const pbSternRail = new THREE.Mesh(pbSternRailGeo, this.archPack.copper);
    pbSternRail.position.set(0, 0.5, -0.9);

    // Optional gilded brass hull stripe (gleams gold once Sea Legs Sail is owned!)
    const pbTrimGeo = trackGeo(new THREE.BoxGeometry(1.0, 0.045, 1.72));
    const pbGoldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4c542,
        emissive: 0x704c08,
        emissiveIntensity: 0.35,
        metalness: 0.85,
        roughness: 0.22,
      })
    );
    this.playerBoatGoldTrim = new THREE.Mesh(pbTrimGeo, pbGoldMat);
    this.playerBoatGoldTrim.position.set(0, 0.29, -0.02);
    this.playerBoatGoldTrim.visible = false;

    // Bowsprit + glowing brass prow lantern
    const pbBowspritGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.048, 0.82, 7));
    pbBowspritGeo.rotateX(Math.PI * 0.42);
    const pbBowsprit = new THREE.Mesh(pbBowspritGeo, this.archPack.timber);
    pbBowsprit.position.set(0, 0.46, 1.18);
    const pbLantern = new THREE.Mesh(lanternGeo, this.archPack.warmWindow);
    pbLantern.position.set(0, 0.52, 1.54);
    pbLantern.scale.setScalar(1.3);

    // Main mast + yardarms + billowing main sail
    const pbMastGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.058, 2.05, 8));
    const pbMast = new THREE.Mesh(pbMastGeo, this.archPack.timber);
    pbMast.position.set(0, 1.24, 0.18);
    pbMast.castShadow = true;

    const pbYardGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1.12, 6));
    pbYardGeo.rotateZ(Math.PI * 0.5);
    const pbYardTop = new THREE.Mesh(pbYardGeo, this.archPack.timber);
    pbYardTop.position.set(0, 1.88, 0.24);
    const pbYardBot = new THREE.Mesh(pbYardGeo, this.archPack.timber);
    pbYardBot.position.set(0, 0.84, 0.24);

    // Gently billowing curved sail geometry
    const pbSailGeo = trackGeo(new THREE.PlaneGeometry(1.06, 1.04, 8, 6));
    const pbSailPos = pbSailGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < pbSailPos.count; vi++) {
      const vx = pbSailPos.getX(vi);
      const vy = pbSailPos.getY(vi);
      const curve = Math.cos((vx / 0.55) * Math.PI * 0.5) * Math.cos((vy / 0.55) * Math.PI * 0.45);
      pbSailPos.setZ(vi, Math.max(0, curve) * 0.26);
    }
    pbSailGeo.computeVertexNormals();
    this.playerBoatSailMesh = new THREE.Mesh(pbSailGeo, sailMat);
    this.playerBoatSailMesh.position.set(0, 1.36, 0.26);
    this.playerBoatSailMesh.castShadow = true;

    // Triangular fore-jib sail from masthead to bowsprit
    const pbJibGeo = trackGeo(new THREE.BufferGeometry());
    const jibVerts = new Float32Array([
      0, 1.92, 0.22,
      0, 0.54, 1.34,
      0, 0.64, 0.34,
    ]);
    pbJibGeo.setAttribute('position', new THREE.BufferAttribute(jibVerts, 3));
    pbJibGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 0, 0, 0]), 2));
    pbJibGeo.computeVertexNormals();
    this.playerBoatJibMesh = new THREE.Mesh(pbJibGeo, sailMat);

    // Fluttering masthead pennant (turns gleaming gold when Sea Legs Sail is owned!)
    const pbPennantGeo = trackGeo(new THREE.ConeGeometry(0.1, 0.46, 4));
    pbPennantGeo.rotateX(-Math.PI * 0.5);
    this.playerBoatPennantMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6657c,
        roughness: 0.55,
      })
    );
    this.playerBoatPennant = new THREE.Mesh(pbPennantGeo, this.playerBoatPennantMat);
    this.playerBoatPennant.position.set(0, 2.24, -0.02);

    // Captain's brass helm wheel (stand stays bolted to the deck; only the wheel spins!)
    const wheelPostGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.048, 0.39, 6));
    const wheelPost = new THREE.Mesh(wheelPostGeo, this.archPack.timber);
    wheelPost.position.set(0, 0.51, -0.17);
    const wheelHubGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 8));
    wheelHubGeo.rotateX(Math.PI * 0.5);
    const wheelHub = new THREE.Mesh(wheelHubGeo, this.archPack.copper);
    wheelHub.position.set(0, 0.68, -0.155);
    this.playerBoatWheel = new THREE.Group();
    this.playerBoatWheel.position.set(0, 0.68, -0.13);
    const wheelRimGeo = trackGeo(new THREE.TorusGeometry(0.14, 0.018, 6, 12));
    const wheelRim = new THREE.Mesh(wheelRimGeo, this.archPack.copper);
    const wheelSpokeGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.022, 0.022));
    const spokeA = new THREE.Mesh(wheelSpokeGeo, this.archPack.copper);
    const spokeB = new THREE.Mesh(wheelSpokeGeo, this.archPack.copper);
    spokeB.rotation.z = Math.PI * 0.5;
    this.playerBoatWheel.add(wheelRim, spokeA, spokeB);

    // Crisp V-shaped foam bow wake ribbons trailing behind hull
    const wakeGeo = trackGeo(new THREE.PlaneGeometry(0.24, 2.1));
    wakeGeo.rotateX(-Math.PI * 0.5);
    this.playerBoatWakeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xeafcff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.playerBoatWakeL = new THREE.Mesh(wakeGeo, this.playerBoatWakeMat);
    this.playerBoatWakeL.position.set(-0.62, 0.11, -0.58);
    this.playerBoatWakeL.rotation.y = 0.42;
    this.playerBoatWakeR = new THREE.Mesh(wakeGeo, this.playerBoatWakeMat);
    this.playerBoatWakeR.position.set(0.62, 0.11, -0.58);
    this.playerBoatWakeR.rotation.y = -0.42;

    // Optional Brass Twin Rudders (visible when Brass Twin Rudder upgrade is fitted!)
    const pbRudderGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.34, 0.32));
    this.playerBoatRudderL = new THREE.Mesh(pbRudderGeo, pbGoldMat);
    this.playerBoatRudderL.position.set(-0.22, 0.18, -1.24);
    this.playerBoatRudderL.visible = false;
    this.playerBoatRudderR = new THREE.Mesh(pbRudderGeo, pbGoldMat);
    this.playerBoatRudderR.position.set(0.22, 0.18, -1.24);
    this.playerBoatRudderR.visible = false;

    // Optional Copper Fin Keel waterline band (visible when Copper Fin Keel upgrade is fitted!)
    const pbKeelGeo = trackGeo(new THREE.BoxGeometry(1.12, 0.075, 1.64));
    this.playerBoatKeel = new THREE.Mesh(pbKeelGeo, this.archPack.copper);
    this.playerBoatKeel.position.set(0, 0.17, -0.02);
    this.playerBoatKeel.visible = false;

    this.playerBoatGroup.add(
      pbHull,
      pbDeck,
      pbStern,
      pbRailL,
      pbRailR,
      pbSternRail,
      this.playerBoatGoldTrim,
      this.playerBoatRudderL,
      this.playerBoatRudderR,
      this.playerBoatKeel,
      pbBowsprit,
      pbLantern,
      pbMast,
      pbYardTop,
      pbYardBot,
      this.playerBoatSailMesh,
      this.playerBoatJibMesh,
      this.playerBoatPennant,
      wheelPost,
      wheelHub,
      this.playerBoatWheel,
      this.playerBoatWakeL,
      this.playerBoatWakeR
    );
    this.scene.add(this.playerBoatGroup);

    // Hero, Companion, NPCs, Hollows & Dash Ghost Actors
    this.playerRig = createMochiRig();
    this.scene.add(this.playerRig.root);

    this.companionRig = createCompanionRig();
    this.scene.add(this.companionRig.root);

    // Build reusable 3D Transformation Stage VFX rig (zero per-frame allocations)
    this.txStageGroup = new THREE.Group();
    this.txStageGroup.visible = false;
    this.scene.add(this.txStageGroup);

    this.txSigilGroup = new THREE.Group();
    this.txStageGroup.add(this.txSigilGroup);

    const txSigilOuterGeo = new THREE.TorusGeometry(1.18, 0.032, 8, 48);
    txSigilOuterGeo.rotateX(Math.PI * 0.5);
    this.txSigilOuterMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const txSigilOuter = new THREE.Mesh(txSigilOuterGeo, this.txSigilOuterMat);
    txSigilOuter.position.y = 0.04;
    this.txSigilGroup.add(txSigilOuter);

    const txSigilInnerGeo = new THREE.TorusGeometry(0.84, 0.022, 8, 40);
    txSigilInnerGeo.rotateX(Math.PI * 0.5);
    this.txSigilInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffd2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const txSigilInner = new THREE.Mesh(txSigilInnerGeo, this.txSigilInnerMat);
    txSigilInner.position.y = 0.05;
    this.txSigilGroup.add(txSigilInner);

    this.txSigilStar = new THREE.Group();
    this.txSigilStar.position.y = 0.045;
    const txTickGeo = new THREE.BoxGeometry(0.035, 0.012, 0.34);
    for (let i = 0; i < 8; i++) {
      const tick = new THREE.Mesh(txTickGeo, this.txSigilOuterMat);
      const a = (i / 8) * Math.PI * 2;
      tick.position.set(Math.sin(a) * 1.0, 0, Math.cos(a) * 1.0);
      tick.rotation.y = a;
      this.txSigilStar.add(tick);
    }
    const txStarGeo = new THREE.RingGeometry(0.38, 0.44, 6);
    txStarGeo.rotateX(-Math.PI * 0.5);
    const txStarRing = new THREE.Mesh(txStarGeo, this.txSigilInnerMat);
    this.txSigilStar.add(txStarRing);
    this.txSigilGroup.add(this.txSigilStar);

    const txSigilDiskGeo = new THREE.CircleGeometry(1.16, 36);
    txSigilDiskGeo.rotateX(-Math.PI * 0.5);
    this.txSigilDiskMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const txSigilDisk = new THREE.Mesh(txSigilDiskGeo, this.txSigilDiskMat);
    txSigilDisk.position.y = 0.025;
    this.txSigilGroup.add(txSigilDisk);

    // Sweeping horizontal Morph Scan Ring that glides across forming body zones
    this.txMorphRingGroup = new THREE.Group();
    this.txStageGroup.add(this.txMorphRingGroup);

    const txMorphGeo = new THREE.TorusGeometry(0.68, 0.038, 10, 44);
    txMorphGeo.rotateX(Math.PI * 0.5);
    this.txMorphRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.txMorphRingGroup.add(new THREE.Mesh(txMorphGeo, this.txMorphRingMat));

    const txMorphBandGeo = new THREE.CylinderGeometry(0.66, 0.58, 0.14, 32, 1, true);
    this.txMorphInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.txMorphRingGroup.add(new THREE.Mesh(txMorphBandGeo, this.txMorphInnerMat));

    const txRingGemGeo = new THREE.OctahedronGeometry(0.068, 0);
    for (let i = 0; i < 4; i++) {
      const gem = new THREE.Mesh(txRingGemGeo, this.txMorphRingMat);
      const a = (i / 4) * Math.PI * 2;
      gem.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
      this.txMorphRingGroup.add(gem);
    }

    // Twin 3D Double-Helix Light Ribbons wrapping upward around the character
    this.txHelixGroup = new THREE.Group();
    this.txStageGroup.add(this.txHelixGroup);

    const makeHelixGeo = (phaseOff: number, baseR: number) => {
      const pts: THREE.Vector3[] = [];
      const steps = 42;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const ang = u * Math.PI * 5 + phaseOff;
        const rad = baseR + Math.sin(u * Math.PI) * 0.24;
        pts.push(new THREE.Vector3(Math.cos(ang) * rad, 0.04 + u * 1.92, Math.sin(ang) * rad));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      return new THREE.TubeGeometry(curve, 52, 0.028, 6, false);
    };
    const txHelixAGeo = makeHelixGeo(0, 0.56);
    const txHelixBGeo = makeHelixGeo(Math.PI, 0.62);
    this.txHelixAMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.txHelixBMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.txHelixGroup.add(new THREE.Mesh(txHelixAGeo, this.txHelixAMat));
    this.txHelixGroup.add(new THREE.Mesh(txHelixBGeo, this.txHelixBMat));

    // Vertical Radiant Light Pillar
    const txPillarGeo = new THREE.CylinderGeometry(0.92, 1.18, 8.5, 24, 1, true);
    this.txPillarMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.txPillarMesh = new THREE.Mesh(txPillarGeo, this.txPillarMat);
    this.txPillarMesh.position.y = 4.2;
    this.txStageGroup.add(this.txPillarMesh);

    // Expanding Reveal Shockwave Ring
    const txShockGeo = new THREE.TorusGeometry(1.0, 0.065, 10, 48);
    txShockGeo.rotateX(Math.PI * 0.5);
    this.txShockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.txShockwaveMesh = new THREE.Mesh(txShockGeo, this.txShockwaveMat);
    this.txShockwaveMesh.position.y = 0.85;
    this.txStageGroup.add(this.txShockwaveMesh);

    // Orbiting elemental sparks / bubble motes
    const txMoteGeo = new THREE.OctahedronGeometry(0.055, 0);
    for (let i = 0; i < 14; i++) {
      const mMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mote = new THREE.Mesh(txMoteGeo, mMat);
      this.txStageGroup.add(mote);
      this.txMotes.push(mote);
      this.txMoteMats.push(mMat);
      this.ownedMats.push(mMat);
    }

    // 3D Anime Pocket-Dimension Backdrop Dome (swirling aurora nebula, radiating speed-rays & stars)
    const txBackdropGeo = new THREE.SphereGeometry(28, 36, 24);
    this.txBackdropMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uAlpha: { value: 0 },
        uCol1: { value: new THREE.Color('#ff8ad8') },
        uCol2: { value: new THREE.Color('#6b3fa0') },
        uGlow: { value: new THREE.Color('#fff2b2') },
        uDarkBase: { value: new THREE.Color('#140a28') },
        uIsMale: { value: 0 },
        uIsMerfolk: { value: 0 },
        uMode: { value: 0 },
        uRayFreq: { value: 14 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uAlpha;
        uniform vec3 uCol1;
        uniform vec3 uCol2;
        uniform vec3 uGlow;
        uniform vec3 uDarkBase;
        uniform float uIsMale;
        uniform float uIsMerfolk;
        uniform float uMode;
        uniform float uRayFreq;
        varying vec3 vDir;
        void main() {
          float y = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          float az = atan(vDir.z, vDir.x);
          int mode = int(uMode + 0.5);
          vec3 col = uDarkBase;

          if (mode == 0) {
            // FAIRY: Bright enchanted twilight glade with rising bokeh orbs & soft floral waves
            col = mix(vec3(0.28, 0.14, 0.42), vec3(0.11, 0.25, 0.34), smoothstep(0.0, 0.9, y));
            float wave = sin(az * 6.0 + uTime * 1.4 + y * 8.0) * 0.5 + 0.5;
            col += mix(uCol1, uGlow, 0.5) * smoothstep(0.55, 0.98, wave) * 0.42 * (1.0 - abs(y - 0.52) * 1.3);
            vec2 bg = vec2(az * 7.0, y * 9.0 - uTime * 0.65);
            float bk = fract(sin(dot(floor(bg), vec2(41.7, 289.1))) * 43758.5453);
            float orb = smoothstep(0.32, 0.05, length(fract(bg) - 0.5)) * step(0.68, bk);
            col += mix(uGlow, vec3(0.85, 1.0, 0.72), 0.5) * orb * 0.75;
          } else if (mode == 1) {
            // ANGEL: Warm sunlit golden cathedral sky with descending zenith god-rays!
            col = mix(vec3(0.95, 0.80, 0.56), vec3(0.45, 0.36, 0.55), smoothstep(0.12, 0.96, y));
            float shaft = pow(max(0.0, cos(az * 14.0 + sin(uTime * 0.3) * 0.5)), 4.0);
            col += vec3(1.0, 0.94, 0.76) * shaft * smoothstep(0.05, 0.95, y) * 0.68;
            float zenithGlow = exp(-pow(abs((1.0 - y) * 2.2), 2.0));
            col += vec3(1.0, 0.96, 0.84) * zenithGlow * 0.55;
          } else if (mode == 2) {
            // DRAGON: Cracked volcanic caldera floor glowing magma below dark ash sky
            col = mix(vec3(0.75, 0.16, 0.04), vec3(0.09, 0.02, 0.02), smoothstep(0.08, 0.72, y));
            float crack = abs(sin(az * 8.0 + sin(y * 11.0 - uTime * 2.4) * 1.6));
            float lava = smoothstep(0.16, 0.01, crack) * smoothstep(0.78, 0.05, y);
            col += vec3(1.0, 0.58, 0.12) * lava * 1.35;
            float smoke = sin(az * 5.0 - uTime * 1.2 + y * 6.0) * 0.5 + 0.5;
            col = mix(col, vec3(0.18, 0.04, 0.02), smoothstep(0.55, 0.98, smoke) * smoothstep(0.2, 0.9, y) * 0.45);
          } else if (mode == 3) {
            // BUTTERFLY: Warm sunset stained-glass rainbow ribbons sweeping diagonally
            vec3 skyA = mix(vec3(0.95, 0.45, 0.58), vec3(0.32, 0.18, 0.58), y);
            float diag = sin((az * 3.0 + y * 6.0) - uTime * 1.1) * 0.5 + 0.5;
            float diag2 = cos((az * 4.0 - y * 5.0) + uTime * 0.85) * 0.5 + 0.5;
            col = mix(skyA, mix(uCol1, uCol2, diag), 0.55);
            col += uGlow * smoothstep(0.72, 0.98, diag2) * 0.45;
          } else if (mode == 4) {
            // CRYSTAL: Faceted kaleidoscopic diamond mirror-room tessellation
            col = mix(vec3(0.08, 0.18, 0.36), vec3(0.22, 0.48, 0.72), y);
            float fx = abs(fract((az * 7.0 + y * 11.0 + uTime * 0.3) * 0.5) - 0.5);
            float fy = abs(fract((az * 7.0 - y * 11.0 - uTime * 0.28) * 0.5) - 0.5);
            float edge = smoothstep(0.41, 0.495, fx + fy);
            float glint = smoothstep(0.92, 1.0, sin(az * 15.0 + y * 19.0 + uTime * 3.2) * 0.5 + 0.5);
            col += mix(uCol1, vec3(0.85, 0.96, 1.0), 0.7) * edge * 0.85 + vec3(1.0) * glint * 0.55;
          } else if (mode == 5) {
            // PHOENIX: Blazing solar flare corona ring & rising firestorms
            col = mix(vec3(0.68, 0.18, 0.03), vec3(0.16, 0.03, 0.01), smoothstep(0.15, 0.88, y));
            float flare = pow(max(0.0, cos(az * 18.0 + uTime * 1.4)), 6.0);
            float corona = exp(-pow(abs((y - 0.5) * 4.5), 2.0));
            col += vec3(1.0, 0.78, 0.22) * (flare * 0.65 + corona * 0.52);
            float ember = sin(y * 28.0 - uTime * 5.0 + sin(az * 10.0) * 1.5) * 0.5 + 0.5;
            col += vec3(1.0, 0.45, 0.08) * smoothstep(0.85, 0.99, ember) * 0.5;
          } else if (mode == 6) {
            // MOTH: Hushed velvet midnight sky with glowing silver lunar halo band
            col = mix(vec3(0.03, 0.07, 0.15), vec3(0.06, 0.16, 0.24), smoothstep(0.0, 0.85, y));
            float moonBand = exp(-pow(abs((y - 0.60) * 16.0), 2.0));
            float mist = sin(az * 3.0 - uTime * 0.5 + y * 5.0) * 0.5 + 0.5;
            col += vec3(0.68, 0.92, 0.98) * moonBand * 0.78 + uCol1 * smoothstep(0.6, 0.98, mist) * 0.22;
          } else if (mode == 7) {
            // PETAL: Soft blush sakura dawn with diagonal silk blossom veils
            col = mix(vec3(0.96, 0.68, 0.78), vec3(0.55, 0.34, 0.62), smoothstep(0.08, 0.95, y));
            float band = sin((y * 12.0 + az * 3.0) - uTime * 1.4) * 0.5 + 0.5;
            col += vec3(1.0, 0.90, 0.95) * smoothstep(0.62, 0.96, band) * 0.42;
          } else if (mode == 8) {
            // STARLIGHT: Deep indigo cosmos with crisp constellation grid & bright star field
            col = mix(vec3(0.04, 0.03, 0.18), vec3(0.01, 0.01, 0.07), smoothstep(0.1, 0.9, y));
            float g1 = abs(fract(az * 5.0 / 3.14159 + y * 2.0) - 0.5);
            float g2 = abs(fract(az * 5.0 / 3.14159 - y * 2.0) - 0.5);
            float line = smoothstep(0.485, 0.5, max(g1, g2));
            col += mix(uCol1, uGlow, 0.6) * line * 0.38;
            vec2 sg = vec2(az * 24.0, y * 30.0);
            float sc = fract(sin(dot(floor(sg), vec2(127.1, 311.7))) * 43758.5453);
            float tw = 0.5 + 0.5 * sin(uTime * 4.5 + sc * 31.4);
            float st = smoothstep(0.16, 0.02, length(fract(sg) - 0.5)) * step(0.68, sc) * tw;
            col += vec3(1.0, 0.96, 0.85) * st * 1.65;
          } else if (mode == 9) {
            // TECH: Dark cyber wireframe tunnel with rushing horizontal scanlines
            col = mix(vec3(0.01, 0.08, 0.14), vec3(0.01, 0.02, 0.06), smoothstep(0.25, 0.9, abs(y - 0.5) * 2.0));
            float gA = abs(fract(az * 12.0 / 3.14159) - 0.5);
            float gY = abs(fract(y * 18.0 - uTime * 1.4) - 0.5);
            float grid = smoothstep(0.455, 0.495, max(gA, gY));
            float scan = smoothstep(0.90, 1.0, sin(y * 54.0 - uTime * 9.0) * 0.5 + 0.5);
            col += uCol1 * grid * 0.95 + uGlow * scan * 0.48;
          } else if (mode == 10) {
            // BAT: Blood-violet gothic storm eclipse with periodic lightning pulse
            col = mix(vec3(0.16, 0.04, 0.24), vec3(0.04, 0.01, 0.07), smoothstep(0.1, 0.88, y));
            float eRing = exp(-pow(abs((y - 0.58) * 14.0), 2.0));
            float bolt = pow(max(0.0, sin(uTime * 5.8 + sin(uTime * 17.0))), 16.0);
            float cloud = sin(az * 6.0 + uTime * 1.8) * 0.5 + 0.5;
            col += uCol1 * eRing * 0.9 + vec3(0.85, 0.55, 1.0) * bolt * 0.55 * cloud;
          } else if (mode == 11) {
            // CLOUD: Bright sunlit cerulean daytime sky with soft white cumulus strata!
            col = mix(vec3(0.76, 0.91, 1.0), vec3(0.22, 0.52, 0.90), smoothstep(0.15, 0.92, y));
            float puff = sin(az * 5.0 + uTime * 0.45) * 0.5 + 0.5;
            float strata = smoothstep(0.28 + puff * 0.22, 0.08, y);
            col = mix(col, vec3(1.0, 1.0, 1.0), strata * 0.72);
            float sun = exp(-pow(abs((y - 0.72) * 3.5), 2.0)) * 0.35;
            col += vec3(1.0, 0.98, 0.88) * sun;
          } else if (mode == 12) {
            // PEARL: Luminous aquamarine ocean sunlit surface shimmering from zenith
            col = mix(vec3(0.04, 0.24, 0.42), vec3(0.42, 0.88, 0.96), smoothstep(0.15, 0.96, y));
            float cA = sin(az * 9.0 + uTime * 1.2 + y * 8.0);
            float cB = cos(az * 6.0 - uTime * 1.5 - y * 11.0);
            float caust = smoothstep(0.35, 0.95, (cA * cB) * 0.5 + 0.5);
            col += vec3(0.88, 1.0, 1.0) * caust * smoothstep(0.2, 0.95, y) * 0.52;
          } else if (mode == 13) {
            // CORAL: Warm tropical turquoise-to-coral sunlit reef lagoon
            col = mix(vec3(0.92, 0.36, 0.48), vec3(0.06, 0.68, 0.74), smoothstep(0.15, 0.85, y));
            float rip = sin(az * 8.0 - uTime * 1.6 + y * 10.0) * 0.5 + 0.5;
            col += mix(uGlow, vec3(1.0, 0.82, 0.68), 0.5) * smoothstep(0.62, 0.98, rip) * 0.42;
          } else if (mode == 14) {
            // ABYSSAL: Pitch-black trench void broken ONLY by crisp pulsing sonar rings!
            col = vec3(0.004, 0.012, 0.036);
            float pulse = sin(y * 24.0 - uTime * 4.0) * 0.5 + 0.5;
            float sonar = smoothstep(0.88, 0.99, pulse) * (1.0 - abs(y - 0.5) * 1.3);
            col += uGlow * max(0.0, sonar) * 1.05;
            vec2 mg = vec2(az * 14.0, y * 16.0 + uTime * 0.4);
            float mc = fract(sin(dot(floor(mg), vec2(53.1, 173.7))) * 43758.5453);
            col += uCol1 * smoothstep(0.2, 0.02, length(fract(mg) - 0.5)) * step(0.86, mc) * 1.1;
          } else if (mode == 15) {
            // KELP: Deep emerald underwater forest with tall swaying kelp silhouettes
            col = mix(vec3(0.02, 0.14, 0.11), vec3(0.08, 0.46, 0.34), smoothstep(0.12, 0.95, y));
            float sway = sin(y * 8.0 + uTime * 1.2) * 0.35;
            float frond = smoothstep(0.22, 0.0, abs(fract((az + sway) * 3.5 / 3.14159) - 0.5));
            col = mix(col, vec3(0.01, 0.08, 0.05), frond * smoothstep(0.9, 0.1, y) * 0.65);
            float sunRay = pow(max(0.0, cos(az * 6.0 + uTime * 0.4)), 5.0) * smoothstep(0.3, 0.98, y);
            col += vec3(0.55, 0.98, 0.78) * sunRay * 0.38;
          } else if (mode == 16) {
            // SHARK: Storm-steel high-speed ocean current tunnel
            col = mix(vec3(0.03, 0.08, 0.14), vec3(0.12, 0.34, 0.52), smoothstep(0.2, 0.8, y));
            float streak = pow(max(0.0, sin(az * 20.0 - uTime * 8.0 + y * 4.0)), 10.0);
            col += vec3(0.65, 0.92, 1.0) * streak * 0.78;
            float band = exp(-pow(abs((y - 0.5) * 6.0), 2.0));
            col += uGlow * band * 0.3;
          } else {
            // GOLDEN: Sunken royal temple with grand golden vertical light shafts
            col = mix(vec3(0.04, 0.12, 0.26), vec3(0.28, 0.24, 0.14), smoothstep(0.1, 0.92, y));
            float pillar = pow(max(0.0, cos(az * 8.0)), 10.0);
            col += vec3(1.0, 0.84, 0.42) * pillar * 0.52 * smoothstep(0.05, 0.92, y);
            float ray = pow(max(0.0, cos(az * 16.0 - uTime * 0.4)), 6.0);
            col += vec3(1.0, 0.92, 0.58) * ray * smoothstep(0.2, 0.96, y) * 0.48;
          }

          gl_FragColor = vec4(col, uAlpha * 0.94);
        }
      `,
    });
    this.txBackdropMesh = new THREE.Mesh(txBackdropGeo, this.txBackdropMat);
    this.txBackdropMesh.renderOrder = -10;
    this.txStageGroup.add(this.txBackdropMesh);

    // Triple Counter-Rotating 3D Celestial Astrolabe Rings (Sailor Moon / Saint Seiya vibe!)
    this.txAstrolabeGroup = new THREE.Group();
    this.txAstrolabeGroup.position.y = 0.96;
    this.txStageGroup.add(this.txAstrolabeGroup);

    const astroSpecs = [
      { r: 1.56, tube: 0.026, rx: Math.PI * 0.24, rz: 0.25 },
      { r: 1.92, tube: 0.022, rx: -Math.PI * 0.31, rz: -0.35 },
      { r: 2.34, tube: 0.018, rx: Math.PI * 0.14, rz: 0.62 },
    ];
    const astroGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < astroSpecs.length; i++) {
      const sp = astroSpecs[i];
      const ag = new THREE.TorusGeometry(sp.r, sp.tube, 8, 56);
      const am = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ag, am);
      ring.rotation.set(sp.rx, 0, sp.rz);
      // Small diamond jewel nodes orbiting each astrolabe ring
      const nodeGeo = new THREE.OctahedronGeometry(0.068, 0);
      for (let k = 0; k < 4; k++) {
        const na = (k / 4) * Math.PI * 2;
        const node = new THREE.Mesh(nodeGeo, am);
        node.position.set(Math.cos(na) * sp.r, Math.sin(na) * sp.r, 0);
        ring.add(node);
      }
      this.txAstrolabeGroup.add(ring);
      this.txAstrolabeRings.push(ring);
      this.txAstrolabeMats.push(am);
      astroGeos.push(ag, nodeGeo);
      this.ownedMats.push(am);
    }

    // 8-Blade Radiating Back-Halo Starburst fanning behind hero on reveal burst!
    this.txBackBurstGroup = new THREE.Group();
    this.txBackBurstGroup.position.set(0, 1.05, 0);
    this.txStageGroup.add(this.txBackBurstGroup);
    const txBladeGeo = new THREE.ConeGeometry(0.14, 1.95, 4);
    txBladeGeo.translate(0, 1.25, 0);
    this.txBackBurstMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
      const blade = new THREE.Mesh(txBladeGeo, this.txBackBurstMat);
      blade.rotation.z = (i / 8) * Math.PI * 2;
      this.txBackBurstGroup.add(blade);
      this.txBackBurstBlades.push(blade);
    }

    // Translucent Prism/Pearl Cocoon Sphere (swells during spin, shatters on burst!)
    const txCocoonGeo = new THREE.SphereGeometry(1.12, 24, 18);
    this.txCocoonMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.txCocoonMesh = new THREE.Mesh(txCocoonGeo, this.txCocoonMat);
    this.txCocoonMesh.position.y = 0.96;
    this.txStageGroup.add(this.txCocoonMesh);

    // 24 Sculpted Radial Shatter Shards (crystals / petals / star diamonds exploding on reveal!)
    const txShardGeo = new THREE.OctahedronGeometry(0.088, 0);
    for (let i = 0; i < 24; i++) {
      const sm = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const shard = new THREE.Mesh(txShardGeo, sm);
      this.txStageGroup.add(shard);
      this.txShards.push(shard);
      this.txShardMats.push(sm);
      this.ownedMats.push(sm);
    }

    this.ownedGeos.push(
      txSigilOuterGeo,
      txSigilInnerGeo,
      txTickGeo,
      txStarGeo,
      txSigilDiskGeo,
      txMorphGeo,
      txMorphBandGeo,
      txRingGemGeo,
      txHelixAGeo,
      txHelixBGeo,
      txPillarGeo,
      txShockGeo,
      txMoteGeo,
      txBackdropGeo,
      txBladeGeo,
      txCocoonGeo,
      txShardGeo,
      ...astroGeos
    );
    this.ownedMats.push(
      this.txSigilOuterMat,
      this.txSigilInnerMat,
      this.txSigilDiskMat,
      this.txMorphRingMat,
      this.txMorphInnerMat,
      this.txHelixAMat,
      this.txHelixBMat,
      this.txPillarMat,
      this.txShockwaveMat,
      this.txBackdropMat,
      this.txBackBurstMat,
      this.txCocoonMat
    );

    for (let i = 0; i < 64; i++) {
      const rig = createMochiRig();
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.npcRigs.push(rig);
      this.npcLookPool.push({
        sp: 'cat',
        col: '#ffb3c7',
        c2: '',
        ac: '#ff7aa8',
        hat: 'none',
        eyes: 0,
        mouth: 0,
        pat: 0,
        out: 0,
        outTop: undefined,
        outBottom: undefined,
        outLayer: undefined,
        outShoes: undefined,
        outCol1: undefined,
        outCol2: undefined,
        hair: 'none',
        hairCol: '',
        face: 0,
        aura: 0,
        name: '',
      });
    }
    for (let i = 0; i < 8; i++) {
      const rig = createMochiRig();
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.hollowRigs.push(rig);
      this.hollowLookPool.push({
        sp: 'cat',
        col: '#8a94a6',
        c2: '#4b5563',
        ac: '#6b7280',
        hat: 'none',
        eyes: 0,
        mouth: 0,
        pat: 0,
        out: 0,
        face: 0,
        aura: 0,
        name: '',
        isHollow: true,
        hollowBloom: 0,
      });
    }
    for (let i = 0; i < 5; i++) {
      const rig = createMochiRig();
      rig.root.visible = false;
      rig.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      this.scene.add(rig.root);
      this.ghostRigs.push(rig);
    }

    // Move Target Ring on Ground
    this.moveMarkerGroup = new THREE.Group();
    const mmRingGeo = new THREE.TorusGeometry(0.32, 0.04, 8, 22);
    mmRingGeo.rotateX(Math.PI / 2);
    const mmRingMat = new THREE.MeshBasicMaterial({ color: 0xff7aa8, transparent: true, opacity: 0.9 });
    const mmDotGeo = new THREE.SphereGeometry(0.09, 10, 8);
    const mmDotMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
    this.ownedGeos.push(mmRingGeo, mmDotGeo);
    this.ownedMats.push(mmRingMat, mmDotMat);
    this.moveMarkerRing = new THREE.Mesh(mmRingGeo, mmRingMat);
    const mmDot = new THREE.Mesh(mmDotGeo, mmDotMat);
    mmDot.position.y = 0.06;
    this.moveMarkerGroup.add(this.moveMarkerRing, mmDot);
    this.moveMarkerGroup.visible = false;
    this.scene.add(this.moveMarkerGroup);

    // Active Spell Floor Ring & Orbiters
    const spellRingGeo = new THREE.TorusGeometry(1.5, 0.055, 8, 36);
    spellRingGeo.rotateX(Math.PI / 2);
    const spellRingMat = new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.72,
    });
    this.ownedGeos.push(spellRingGeo);
    this.ownedMats.push(spellRingMat);
    this.spellAuraRing = new THREE.Mesh(spellRingGeo, spellRingMat);
    this.spellAuraRing.visible = false;
    this.scene.add(this.spellAuraRing);

    const spellRing2Geo = new THREE.TorusGeometry(1.05, 0.032, 6, 28);
    spellRing2Geo.rotateX(Math.PI / 2);
    const spellRing2Mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ownedGeos.push(spellRing2Geo);
    this.ownedMats.push(spellRing2Mat);
    this.spellAuraRing2 = new THREE.Mesh(spellRing2Geo, spellRing2Mat);
    this.spellAuraRing2.visible = false;
    this.scene.add(this.spellAuraRing2);

    // Sculpted 5-Point Star Crown Geometry (for Star Sense crown)
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.16 : 0.072;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();
    const crownStarGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    crownStarGeo.center();

    // Sculpted 3D Heart Geometry (for Hush Hug orbiting hearts)
    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, -0.11);
    heartShape.bezierCurveTo(-0.15, -0.02, -0.16, 0.13, -0.06, 0.13);
    heartShape.bezierCurveTo(-0.015, 0.13, 0, 0.075, 0, 0.055);
    heartShape.bezierCurveTo(0, 0.075, 0.015, 0.13, 0.06, 0.13);
    heartShape.bezierCurveTo(0.16, 0.13, 0.15, -0.02, 0, -0.11);
    const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    heartGeo.center();

    // Sculpted Hexagonal Ice Shield Blade Geometry (for Frost Bridge frost shields)
    const crystalBladeGeo = new THREE.OctahedronGeometry(0.15, 0);
    crystalBladeGeo.scale(0.65, 1.45, 0.38);
    const crystalInnerGeo = new THREE.OctahedronGeometry(0.08, 0);
    const emberTearGeo = new THREE.ConeGeometry(0.085, 0.22, 7);

    this.ownedGeos.push(crownStarGeo, heartGeo, crystalBladeGeo, crystalInnerGeo, emberTearGeo);
    for (let i = 0; i < 3; i++) {
      const fMat = new THREE.MeshStandardMaterial({
        color: 0xd4f6ff,
        emissive: 0x67d4ff,
        emissiveIntensity: 0.72,
        roughness: 0.15,
        metalness: 0.2,
        transparent: true,
        opacity: 0.92,
      });
      const fCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const sMat = new THREE.MeshStandardMaterial({
        color: 0xffd84d,
        emissive: 0xffb703,
        emissiveIntensity: 0.75,
        roughness: 0.22,
        metalness: 0.3,
      });
      const hMat = new THREE.MeshStandardMaterial({
        color: 0xff7aa8,
        emissive: 0xff4d8d,
        emissiveIntensity: 0.65,
        roughness: 0.28,
      });
      const eMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff7b47 : 0xffd23f,
        transparent: true,
        opacity: 0.9,
      });
      this.ownedMats.push(fMat, fCoreMat, sMat, hMat, eMat);

      const frostGrp = new THREE.Group();
      const fmMain = new THREE.Mesh(crystalBladeGeo, fMat);
      const fmCross = new THREE.Mesh(crystalBladeGeo, fMat);
      fmCross.rotation.z = Math.PI / 3;
      const fmCore = new THREE.Mesh(crystalInnerGeo, fCoreMat);
      frostGrp.add(fmMain, fmCross, fmCore);
      frostGrp.visible = false;

      const sm = new THREE.Mesh(crownStarGeo, sMat);
      const hm = new THREE.Mesh(heartGeo, hMat);
      const em = new THREE.Mesh(emberTearGeo, eMat);
      sm.visible = false;
      hm.visible = false;
      em.visible = false;
      this.scene.add(frostGrp, sm, hm, em);
      this.frostOrbiters.push(frostGrp);
      this.starOrbiters.push(sm);
      this.hugOrbiters.push(hm);
      this.flameOrbiters.push(em);
    }

    // 3D Rising Light Beacons (Star Sense treasure/echo illumination & Starway Chorus)
    const beaconCylGeo = new THREE.CylinderGeometry(0.11, 0.24, 3.2, 10, 1, true);
    beaconCylGeo.translate(0, 1.6, 0);
    const beaconRingGeo = new THREE.RingGeometry(0.28, 0.42, 20);
    beaconRingGeo.rotateX(-Math.PI / 2);
    this.ownedGeos.push(beaconCylGeo, beaconRingGeo);
    for (let i = 0; i < 10; i++) {
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffd23f,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xfff5b8,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.ownedMats.push(beamMat, haloMat);
      const grp = new THREE.Group();
      const beam = new THREE.Mesh(beaconCylGeo, beamMat);
      const halo = new THREE.Mesh(beaconRingGeo, haloMat);
      halo.position.y = 0.08;
      grp.add(beam, halo);
      grp.visible = false;
      this.scene.add(grp);
      this.treasureBeaconsPool.push({ group: grp, beamMat, haloMat });
    }

    // 3D Magnetic Tether Beams (Moon Pull / Dawn Break / Echo Magnet)
    const magBeamGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 6, 1, true);
    this.ownedGeos.push(magBeamGeo);
    for (let i = 0; i < 12; i++) {
      const mMat = new THREE.MeshBasicMaterial({
        color: 0xb48cff,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.ownedMats.push(mMat);
      const beam = new THREE.Mesh(magBeamGeo, mMat);
      beam.visible = false;
      this.scene.add(beam);
      this.magnetBeamsPool.push({ mesh: beam, mat: mMat });
    }

    // 3D Frost Glow Constellations across ice bridges
    const runeGeo = new THREE.OctahedronGeometry(0.11, 0);
    runeGeo.scale(1.1, 0.25, 1.1);
    const runeMat = new THREE.MeshBasicMaterial({
      color: 0xffe885,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ownedGeos.push(runeGeo);
    this.ownedMats.push(runeMat);
    this.constellationRunesMesh = new THREE.InstancedMesh(runeGeo, runeMat, 140);
    this.constellationRunesMesh.frustumCulled = false;
    this.constellationRunesMesh.visible = false;
    this.scene.add(this.constellationRunesMesh);

    // 3D Echo Call Directional Sonar Compass Prism
    const arrowGeo = new THREE.ConeGeometry(0.16, 0.42, 4);
    arrowGeo.rotateX(Math.PI / 2);
    const compassRingGeo = new THREE.TorusGeometry(0.24, 0.025, 6, 18);
    this.echoCompassMat = new THREE.MeshBasicMaterial({
      color: 0x8fd5ff,
      transparent: true,
      opacity: 0.92,
    });
    this.ownedGeos.push(arrowGeo, compassRingGeo);
    this.ownedMats.push(this.echoCompassMat);
    this.echoCompassGroup = new THREE.Group();
    this.echoCompassGroup.add(new THREE.Mesh(arrowGeo, this.echoCompassMat));
    const cRing = new THREE.Mesh(compassRingGeo, this.echoCompassMat);
    cRing.position.z = -0.1;
    this.echoCompassGroup.add(cRing);
    this.echoCompassGroup.visible = false;
    this.scene.add(this.echoCompassGroup);

    // 3D Quest & Landmark Wayfinder Prism + Distant Skyward Pillar
    const wfArrowGeo = new THREE.OctahedronGeometry(0.18, 0);
    wfArrowGeo.scale(0.85, 0.55, 1.55);
    const wfHaloGeo = new THREE.TorusGeometry(0.28, 0.022, 6, 20);
    wfHaloGeo.rotateX(Math.PI / 2);
    this.wayfinderPrismMat = new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.ownedGeos.push(wfArrowGeo, wfHaloGeo);
    this.ownedMats.push(this.wayfinderPrismMat);
    this.wayfinderPrismGroup = new THREE.Group();
    this.wayfinderPrismGroup.add(new THREE.Mesh(wfArrowGeo, this.wayfinderPrismMat));
    const wfHalo = new THREE.Mesh(wfHaloGeo, this.wayfinderPrismMat);
    wfHalo.position.y = -0.05;
    this.wayfinderPrismGroup.add(wfHalo);
    this.wayfinderPrismGroup.visible = false;
    this.scene.add(this.wayfinderPrismGroup);

    const wfBeamGeo = new THREE.CylinderGeometry(0.14, 0.34, 14.0, 12, 1, true);
    wfBeamGeo.translate(0, 7.0, 0);
    const wfGroundRingGeo = new THREE.RingGeometry(0.65, 0.95, 24);
    wfGroundRingGeo.rotateX(-Math.PI / 2);
    this.wayfinderBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.wayfinderBeamHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfff5c0,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ownedGeos.push(wfBeamGeo, wfGroundRingGeo);
    this.ownedMats.push(this.wayfinderBeamMat, this.wayfinderBeamHaloMat);
    this.wayfinderBeamGroup = new THREE.Group();
    this.wayfinderBeamGroup.add(new THREE.Mesh(wfBeamGeo, this.wayfinderBeamMat));
    const wfRingMesh = new THREE.Mesh(wfGroundRingGeo, this.wayfinderBeamHaloMat);
    wfRingMesh.position.y = 0.08;
    this.wayfinderBeamGroup.add(wfRingMesh);
    this.wayfinderBeamGroup.visible = false;
    this.scene.add(this.wayfinderBeamGroup);

    // 3D Dawn Break Golden Sunrise Pillar & Solar Corona
    const sunPillarGeo = new THREE.CylinderGeometry(0.55, 1.35, 5.2, 16, 1, true);
    sunPillarGeo.translate(0, 2.6, 0);
    const sunCoronaGeo = new THREE.RingGeometry(1.1, 1.55, 28);
    sunCoronaGeo.rotateX(-Math.PI / 2);
    this.dawnPillarMat = new THREE.MeshBasicMaterial({
      color: 0xffdf6b,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.dawnCoronaMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ownedGeos.push(sunPillarGeo, sunCoronaGeo);
    this.ownedMats.push(this.dawnPillarMat, this.dawnCoronaMat);
    this.dawnSunGroup = new THREE.Group();
    this.dawnSunGroup.add(new THREE.Mesh(sunPillarGeo, this.dawnPillarMat));
    const coronaMesh = new THREE.Mesh(sunCoronaGeo, this.dawnCoronaMat);
    coronaMesh.position.y = 0.08;
    this.dawnSunGroup.add(coronaMesh);
    this.dawnSunGroup.visible = false;
    this.scene.add(this.dawnSunGroup);

    // 3D Hot Spring Harmony Steaming Thermal Pool
    const springDiskGeo = new THREE.CircleGeometry(2.15, 28);
    springDiskGeo.rotateX(-Math.PI / 2);
    const springRimGeo = new THREE.TorusGeometry(2.15, 0.16, 8, 28);
    springRimGeo.rotateX(Math.PI / 2);
    const steamGeo = new THREE.SphereGeometry(0.18, 8, 6);
    this.hotSpringMat = new THREE.MeshBasicMaterial({
      color: 0x4df5e2,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const springStoneTex = getWorldTextureSet('rock', 2, 1);
    const springRimMat = new THREE.MeshStandardMaterial({
      color: 0xa69688,
      map: springStoneTex.map,
      bumpMap: springStoneTex.bumpMap,
      bumpScale: 0.032,
      roughness: 0.78,
    });
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.ownedGeos.push(springDiskGeo, springRimGeo, steamGeo);
    this.ownedMats.push(this.hotSpringMat, springRimMat, steamMat);
    this.hotSpringPoolGroup = new THREE.Group();
    const hsDisk = new THREE.Mesh(springDiskGeo, this.hotSpringMat);
    hsDisk.position.y = 0.06;
    const hsRim = new THREE.Mesh(springRimGeo, springRimMat);
    hsRim.position.y = 0.08;
    this.hotSpringPoolGroup.add(hsDisk, hsRim);
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(steamGeo, steamMat);
      this.hotSpringPoolGroup.add(puff);
      this.hotSpringSteam.push(puff);
    }
    this.hotSpringPoolGroup.visible = false;
    this.scene.add(this.hotSpringPoolGroup);

    // 3D Weather Particle System + Ambient Realm Motes + Aurora Sky Ribbons
    const wGeo = createWeatherCrystalGeometry();
    const wMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.86 });
    this.ownedGeos.push(wGeo);
    this.ownedMats.push(wMat);
    this.weatherInstMesh = new THREE.InstancedMesh(wGeo, wMat, this.weatherMax);
    this.weatherInstMesh.frustumCulled = false;
    this.weatherInstMesh.visible = false;
    this.scene.add(this.weatherInstMesh);

    const moteGeo = new THREE.OctahedronGeometry(0.08, 1);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.ownedGeos.push(moteGeo);
    this.ownedMats.push(moteMat);
    this.ambientMotesMesh = new THREE.InstancedMesh(moteGeo, moteMat, this.ambientMotesMax);
    this.ambientMotesMesh.frustumCulled = false;
    this.ambientMotesMesh.visible = true;
    this.scene.add(this.ambientMotesMesh);

    this.auroraGroup = new THREE.Group();
    const aurGeo = new THREE.PlaneGeometry(34, 4.5, 16, 1);
    this.ownedGeos.push(aurGeo);
    const aurCols = [0x64f5c1, 0xa87ef5, 0x7de0ff];
    for (let i = 0; i < 3; i++) {
      const aMat = new THREE.MeshBasicMaterial({
        color: aurCols[i],
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.ownedMats.push(aMat);
      const rib = new THREE.Mesh(aurGeo, aMat);
      rib.position.set((i - 1) * 4, 11 + i * 1.4, -12 - i * 3);
      rib.rotation.x = 0.35;
      this.auroraGroup.add(rib);
      this.auroraRibbons.push(rib);
    }
    this.auroraGroup.visible = false;
    this.scene.add(this.auroraGroup);

    // Dynamic Spell Blooms, Expanding Magic Toruses & Particle Sparkles
    const blGeo = new THREE.ConeGeometry(0.18, 0.14, 5);
    const blFlowerTex = getWorldTextureSet('flower');
    const blMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: blFlowerTex.map,
      roughness: 0.48,
    });
    this.ownedGeos.push(blGeo);
    this.ownedMats.push(blMat);
    const blMesh = new THREE.InstancedMesh(blGeo, blMat, 80);
    blMesh.frustumCulled = false;
    this.scene.add(blMesh);
    this.bloomBatch = { mesh: blMesh, max: 80, count: 0 };

    const ptGeo = new THREE.OctahedronGeometry(0.09, 0);
    const ptMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.ownedGeos.push(ptGeo);
    this.ownedMats.push(ptMat);
    const ptMesh = new THREE.InstancedMesh(ptGeo, ptMat, 260);
    ptMesh.frustumCulled = false;
    this.scene.add(ptMesh);
    this.particleVfxBatch = { mesh: ptMesh, max: 260, count: 0 };

    const rvGeo = new THREE.TorusGeometry(1.0, 0.045, 8, 32);
    rvGeo.rotateX(Math.PI / 2);
    this.ownedGeos.push(rvGeo);
    for (let i = 0; i < 24; i++) {
      const rm = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8 });
      this.ownedMats.push(rm);
      const mesh = new THREE.Mesh(rvGeo, rm);
      mesh.visible = false;
      this.scene.add(mesh);
      this.ringVfxPool.push(mesh);
    }

    // Pooled 3D Spell Projectiles (36 zero-GC reusable slots with distinct shape silhouettes)
    const projSphereGeo = new THREE.SphereGeometry(0.24, 14, 10);
    const projCrystalGeo = new THREE.OctahedronGeometry(0.28, 0);
    projCrystalGeo.rotateX(Math.PI / 2);
    projCrystalGeo.scale(0.68, 0.68, 2.05);
    const projWaveGeo = new THREE.TorusGeometry(0.32, 0.085, 8, 18, Math.PI * 1.18);
    projWaveGeo.rotateX(Math.PI / 2);
    projWaveGeo.rotateY(-Math.PI * 0.09);
    const projCrescentGeo = new THREE.TorusGeometry(0.32, 0.088, 8, 20, Math.PI * 1.25);
    projCrescentGeo.rotateX(Math.PI / 2);
    const projBloomGeo = new THREE.DodecahedronGeometry(0.26, 0);
    const projStarShape = new THREE.Shape();
    for (let si = 0; si < 10; si++) {
      const sr = si % 2 === 0 ? 0.34 : 0.14;
      const sa = (si / 10) * Math.PI * 2 - Math.PI / 2;
      if (si === 0) projStarShape.moveTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
      else projStarShape.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
    }
    projStarShape.closePath();
    const projStarGeo = new THREE.ExtrudeGeometry(projStarShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    projStarGeo.center();
    const projHeartShape = new THREE.Shape();
    projHeartShape.moveTo(0, -0.2);
    projHeartShape.bezierCurveTo(0.24, -0.02, 0.3, 0.22, 0.12, 0.26);
    projHeartShape.bezierCurveTo(0.04, 0.27, 0, 0.2, 0, 0.15);
    projHeartShape.bezierCurveTo(0, 0.2, -0.04, 0.27, -0.12, 0.26);
    projHeartShape.bezierCurveTo(-0.3, 0.22, -0.24, -0.02, 0, -0.2);
    const projHeartGeo = new THREE.ExtrudeGeometry(projHeartShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    projHeartGeo.center();
    const projHaloGeo = new THREE.SphereGeometry(0.42, 12, 8);
    const projRingGeo = new THREE.TorusGeometry(0.4, 0.038, 6, 20);
    this.spellProjGeos = {
      fireball: projSphereGeo,
      frost_lance: projCrystalGeo,
      tide_wave: projWaveGeo,
      bloom_orb: projBloomGeo,
      heart_lantern: projHeartGeo,
      comet_star: projStarGeo,
      moon_crescent: projCrescentGeo,
      solar_orb: projSphereGeo,
    };
    this.ownedGeos.push(
      projSphereGeo,
      projCrystalGeo,
      projWaveGeo,
      projCrescentGeo,
      projBloomGeo,
      projStarGeo,
      projHeartGeo,
      projHaloGeo,
      projRingGeo
    );
    for (let i = 0; i < 36; i++) {
      const grp = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xffd23f,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.ownedMats.push(coreMat, haloMat, ringMat);
      const core = new THREE.Mesh(projSphereGeo, coreMat);
      const halo = new THREE.Mesh(projHaloGeo, haloMat);
      const ring = new THREE.Mesh(projRingGeo, ringMat);
      grp.add(halo, core, ring);
      grp.visible = false;
      this.scene.add(grp);
      this.spellProjPool.push({ group: grp, core, halo, ring, coreMat, haloMat, ringMat });
    }

    // Expanding Water Ripples & Footstep Dust/Splash Rings (pooled zero-GC InstancedMesh)
    const ripGeo = new THREE.RingGeometry(0.68, 1.0, 22);
    ripGeo.rotateX(-Math.PI / 2);
    const ripMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.ownedGeos.push(ripGeo);
    this.ownedMats.push(ripMat);
    this.waterRipplesMesh = new THREE.InstancedMesh(ripGeo, ripMat, this.waterRipplesMax);
    this.waterRipplesMesh.frustumCulled = false;
    this.waterRipplesMesh.count = 0;
    this.waterRipplesMesh.visible = false;
    this.scene.add(this.waterRipplesMesh);

    // 3D Waterside Fishing Stage (pre-allocated once, toggled when fishing)
    this.fishingStageGroup = new THREE.Group();
    this.fishingStageGroup.visible = false;
    this.scene.add(this.fishingStageGroup);

    this.fishingLedgeGroup = new THREE.Group();
    const dockPlankTex = getWorldTextureSet('woodPlank');
    const dockCushionTex = getWorldTextureSet('cushionFabric');
    const plankMat = new THREE.MeshStandardMaterial({
      color: 0xb57b4a,
      map: dockPlankTex.map,
      bumpMap: dockPlankTex.bumpMap,
      bumpScale: 0.024,
      roughnessMap: dockPlankTex.roughnessMap,
      roughness: 0.76,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x7b4f2f,
      map: dockPlankTex.map,
      bumpMap: dockPlankTex.bumpMap,
      bumpScale: 0.028,
      roughness: 0.8,
    });
    const cushionMat = new THREE.MeshStandardMaterial({
      color: 0xff8fb1,
      map: dockCushionTex.map,
      bumpMap: dockCushionTex.bumpMap,
      bumpScale: 0.018,
      roughness: 0.58,
    });
    const cushionTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfff5e4,
      map: dockCushionTex.map,
      bumpMap: dockCushionTex.bumpMap,
      bumpScale: 0.012,
      roughness: 0.52,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffdf7a,
      emissive: 0xffb830,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const plankGeo = new THREE.BoxGeometry(1.42, 0.14, 0.3);
    const crossBeamGeo = new THREE.BoxGeometry(0.14, 0.12, 1.05);
    const postGeo = new THREE.CylinderGeometry(0.085, 0.095, 1.45, 8);
    const cushionGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.09, 16);
    const cushionPipingGeo = new THREE.TorusGeometry(0.39, 0.025, 6, 18);
    cushionPipingGeo.rotateX(Math.PI / 2);
    const bucketGeo = new THREE.CylinderGeometry(0.17, 0.13, 0.24, 12);
    const lanternPostGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.85, 8);
    const lanternBodyGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.ownedGeos.push(
      plankGeo,
      crossBeamGeo,
      postGeo,
      cushionGeo,
      cushionPipingGeo,
      bucketGeo,
      lanternPostGeo,
      lanternBodyGeo
    );
    this.ownedMats.push(plankMat, postMat, cushionMat, cushionTrimMat, lanternGlowMat);

    // 4 staggered cedar planks forming a waterside ledge overhanging +Z toward water
    for (let p = 0; p < 4; p++) {
      const plank = new THREE.Mesh(plankGeo, plankMat);
      plank.position.set(p % 2 === 0 ? 0.02 : -0.02, 0.14, -0.34 + p * 0.27);
      plank.castShadow = !isMobile && !this.isSoftwareGl;
      plank.receiveShadow = !isMobile && !this.isSoftwareGl;
      this.fishingLedgeGroup.add(plank);
    }
    for (const bx of [-0.52, 0.52]) {
      const beam = new THREE.Mesh(crossBeamGeo, postMat);
      beam.position.set(bx, 0.04, 0.05);
      this.fishingLedgeGroup.add(beam);
      for (const pz of [-0.36, 0.44]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(bx, -0.5, pz);
        this.fishingLedgeGroup.add(post);
      }
    }
    const cushion = new THREE.Mesh(cushionGeo, cushionMat);
    cushion.position.set(0, 0.23, 0.14);
    const piping = new THREE.Mesh(cushionPipingGeo, cushionTrimMat);
    piping.position.set(0, 0.24, 0.14);
    this.fishingLedgeGroup.add(cushion, piping);

    const bucket = new THREE.Mesh(bucketGeo, postMat);
    bucket.position.set(-0.52, 0.32, 0.08);
    this.fishingLedgeGroup.add(bucket);

    const lPost = new THREE.Mesh(lanternPostGeo, postMat);
    lPost.position.set(0.56, 0.56, 0.26);
    const lLantern = new THREE.Mesh(lanternBodyGeo, lanternGlowMat);
    lLantern.position.set(0.56, 1.0, 0.32);
    this.fishingLedgeGroup.add(lPost, lLantern);
    this.fishingStageGroup.add(this.fishingLedgeGroup);

    // 3D Floating Bobber
    this.fishingBobberGroup = new THREE.Group();
    const bobTopGeo = new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const bobBotGeo = new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    const bobPinGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.16, 8);
    const bobRedMat = new THREE.MeshStandardMaterial({ color: 0xff5478, roughness: 0.32 });
    const bobCreamMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.4 });
    this.ownedGeos.push(bobTopGeo, bobBotGeo, bobPinGeo);
    this.ownedMats.push(bobRedMat, bobCreamMat);
    const bobTop = new THREE.Mesh(bobTopGeo, bobRedMat);
    const bobBot = new THREE.Mesh(bobBotGeo, bobCreamMat);
    const bobPin = new THREE.Mesh(bobPinGeo, bobRedMat);
    bobPin.position.y = 0.11;
    this.fishingBobberGroup.add(bobTop, bobBot, bobPin);
    this.fishingStageGroup.add(this.fishingBobberGroup);

    // Pre-allocated 12-point Catenary Fishing Line
    this.fishingLinePositions = new Float32Array(12 * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(this.fishingLinePositions, 3));
    const lineBasicMat = new THREE.LineBasicMaterial({ color: 0xeaf8ff, transparent: true, opacity: 0.88 });
    this.ownedGeos.push(lineGeo);
    this.ownedMats.push(lineBasicMat);
    this.fishingLine = new THREE.Line(lineGeo, lineBasicMat);
    this.fishingLine.frustumCulled = false;
    this.fishingStageGroup.add(this.fishingLine);

    // Sculpted 3D Leaping Fish + Celebration Sparkles
    this.caughtFishGroup = new THREE.Group();
    const caughtFishTex = getWorldTextureSet('fishScale');
    this.caughtFishBodyMat = new THREE.MeshStandardMaterial({
      color: 0xff9f43,
      map: caughtFishTex.map,
      bumpMap: caughtFishTex.bumpMap,
      bumpScale: 0.02,
      roughnessMap: caughtFishTex.roughnessMap,
      roughness: 0.26,
      metalness: 0.14,
      emissive: 0x442200,
      emissiveIntensity: 0.18,
    });
    const fBodyGeo = new THREE.SphereGeometry(0.18, 16, 12);
    fBodyGeo.scale(0.68, 0.88, 1.48);
    const fTailGeo = new THREE.ConeGeometry(0.14, 0.22, 4);
    fTailGeo.rotateX(Math.PI / 2);
    const fDorsalGeo = new THREE.ConeGeometry(0.08, 0.16, 4);
    const fEyeGeo = new THREE.SphereGeometry(0.036, 8, 8);
    const fSparkGeo = new THREE.OctahedronGeometry(0.075, 0);
    const fEyeMat = new THREE.MeshBasicMaterial({ color: 0x22162b });
    const fSparkMat = new THREE.MeshBasicMaterial({ color: 0xffe46b });
    this.ownedGeos.push(fBodyGeo, fTailGeo, fDorsalGeo, fEyeGeo, fSparkGeo);
    this.ownedMats.push(this.caughtFishBodyMat, fEyeMat, fSparkMat);

    const fBody = new THREE.Mesh(fBodyGeo, this.caughtFishBodyMat);
    this.caughtFishTail = new THREE.Mesh(fTailGeo, this.caughtFishBodyMat);
    this.caughtFishTail.position.set(0, 0, -0.28);
    const fDorsal = new THREE.Mesh(fDorsalGeo, this.caughtFishBodyMat);
    fDorsal.position.set(0, 0.17, -0.02);
    fDorsal.rotation.x = -0.35;
    const fEyeL = new THREE.Mesh(fEyeGeo, fEyeMat);
    fEyeL.position.set(-0.09, 0.05, 0.15);
    const fEyeR = new THREE.Mesh(fEyeGeo, fEyeMat);
    fEyeR.position.set(0.09, 0.05, 0.15);
    this.caughtFishGroup.add(fBody, this.caughtFishTail, fDorsal, fEyeL, fEyeR);
    for (let s = 0; s < 6; s++) {
      const sp = new THREE.Mesh(fSparkGeo, fSparkMat);
      this.caughtFishGroup.add(sp);
      this.caughtFishSparkles.push(sp);
    }
    this.caughtFishGroup.visible = false;
    this.fishingStageGroup.add(this.caughtFishGroup);
    for (let i = 0; i < this.waterRipplesMax; i++) {
      this.stepRipples.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        age: 0,
        maxAge: 1,
        maxRadius: 1,
        colHex: 0xffffff,
      });
    }

    // Skip offscreen EffectComposer on phones, tablets & software GL so mobile GPUs render straight
    // to hardware MSAA backbuffer with zero FBO pipeline stalls. On PC Ultra, run clean half-res Bloom + Filmic grade (zero diorama DoF blur).
    if (!this.isSoftwareGl && !this.isMobileMode) {
      const canRenderHalfFloat =
        Boolean(renderer.capabilities.isWebGL2)
          ? Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
          : Boolean(gl.getExtension('EXT_color_buffer_half_float'));
      this.composerColorType = canRenderHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;

      const pr = Math.min(1.35, this.renderer.getPixelRatio());
      const pw = Math.max(1, Math.round(w * pr));
      const ph = Math.max(1, Math.round(h * pr));
      const bw = Math.max(1, Math.round(pw * 0.5));
      const bh = Math.max(1, Math.round(ph * 0.5));

      const composerRT = new THREE.WebGLRenderTarget(pw, ph, {
        type: this.composerColorType,
        depthBuffer: true,
      });
      composerRT.texture.name = 'OpenWorldComposer.rt1';

      this.composer = new EffectComposer(this.renderer, composerRT);
      this.composer.setPixelRatio(1);
      this.composer.setSize(pw, ph);

      this.renderPass = new RenderPass(this.scene, this.camera);
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(bw, bh), 0.22, 0.45, 0.88);
      this.filmicPass = new ShaderPass(FilmicGradeShader);
      this.outputPass = new OutputPass();

      this.composer.addPass(this.renderPass);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(this.filmicPass);
      this.composer.addPass(this.outputPass);
    }

    this.renderer.compile(this.scene, this.camera);
  }

  private createFarTerrainGeometry(): THREE.BufferGeometry {
    const segs = 120;
    const vertsPerSide = segs + 1;
    const count = vertsPerSide * vertsPerSide;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const indices: number[] = [];
    for (let gz = 0; gz < segs; gz++) {
      for (let gx = 0; gx < segs; gx++) {
        const a = gz * vertsPerSide + gx;
        const b = a + 1;
        const c = a + vertsPerSide;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  private createTerrainChunkGeometry(): THREE.BufferGeometry {
    const stepsPerSide = CHUNK_SIZE * TERRAIN_SUBDIV;
    const vertsPerSide = stepsPerSide + 1;
    const count = vertsPerSide * vertsPerSide;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const meta = new Float32Array(count * 4);
    const indices: number[] = [];

    for (let gz = 0; gz < stepsPerSide; gz++) {
      for (let gx = 0; gx < stepsPerSide; gx++) {
        const a = gz * vertsPerSide + gx;
        const b = a + 1;
        const c = a + vertsPerSide;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aTerrainMeta', new THREE.BufferAttribute(meta, 4));
    geo.setIndex(indices);
    return geo;
  }

  private makeBatch(
    key: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    max: number,
    castShadow = true,
    receiveShadow = true
  ): InstancedBatch {
    this.ownedGeos.push(geo);
    this.ownedMats.push(mat);
    const mesh = new THREE.InstancedMesh(geo, mat, max);
    mesh.castShadow = castShadow && !this.isSoftwareGl;
    mesh.receiveShadow = receiveShadow;
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.scene.add(mesh);
    const batch = { mesh, max, count: 0 };
    this.batches[key] = batch;
    return batch;
  }

  private initPropBatches(): void {
    const barkTex = getWorldTextureSet('bark');
    const foliageTex = getWorldTextureSet('foliage');
    const pineTex = getWorldTextureSet('pine');
    const rockTex = getWorldTextureSet('rock');
    const plankTex = getWorldTextureSet('woodPlank');
    const toadTex = getWorldTextureSet('toadstool');
    const flowerTex = getWorldTextureSet('flower');
    const fishTex = getWorldTextureSet('fishScale');
    const iceTex = getWorldTextureSet('ice');
    const lilyTex = getWorldTextureSet('lilyPad');

    // 1. Simple Stalks / Cactus Stems / Logs / Mushrooms
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.19, 0.85, 8);
    trunkGeo.translate(0, 0.425, 0);
    this.makeBatch(
      'trunks',
      trunkGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: barkTex.map,
        bumpMap: barkTex.bumpMap,
        bumpScale: 0.032,
        roughness: 0.88,
      }),
      620,
      false,
      true
    );

    // 1b. Gnarled Flared-Root Forked Tree Trunks (Oak, Blossom, Sky Blossom, Pine, Moon Star-Blossom)
    const treeTrunkGeo = createOrganicTreeTrunkGeometry();
    this.makeBatch(
      'treeTrunks',
      treeTrunkGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: barkTex.map,
        bumpMap: barkTex.bumpMap,
        bumpScale: 0.038,
        roughness: 0.9,
      }),
      1150
    );

    // 2. Painterly Switch-Grade Crossed Leaf-Frond Canopy Clusters (alphaTest cutout + Wind-Sway + Translucency)
    const foliageFrondTex = getWorldTextureSet('foliageFrond');
    const canopyGeo = createOrganicLeafClusterGeometry();
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: foliageFrondTex.map,
      bumpMap: foliageFrondTex.bumpMap,
      bumpScale: 0.022,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.68,
    });
    applyFoliageShader(canopyMat, this.shaderUniforms);
    // Phones skip DoubleSide alphaTest cutout shadow-casting to preserve mobile tile-based early-Z speed (treeTrunks & buildings still cast crisp shadows)
    const castFoliageShadow = !(this.isMobileMode && !this.isTabletMode) && !this.isSoftwareGl;
    const canopyBatch = this.makeBatch('canopies', canopyGeo, canopyMat, 5800, castFoliageShadow);
    if (castFoliageShadow && foliageFrondTex.map) {
      const canopyDepthMat = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: foliageFrondTex.map,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
      });
      this.ownedMats.push(canopyDepthMat);
      canopyBatch.mesh.customDepthMaterial = canopyDepthMat;
    }

    // 2b. Radiating Evergreen Pine Bough Fronds (alphaTest cutout + Wind-Sway Shader)
    const pineFrondTex = getWorldTextureSet('pineFrond');
    const pineBoughGeo = createFlutedPineBoughGeometry();
    const pineBoughMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pineFrondTex.map,
      bumpMap: pineFrondTex.bumpMap,
      bumpScale: 0.024,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    applyFoliageShader(pineBoughMat, this.shaderUniforms);
    const pineBatch = this.makeBatch('pineBoughs', pineBoughGeo, pineBoughMat, 1400, castFoliageShadow);
    if (castFoliageShadow && pineFrondTex.map) {
      const pineDepthMat = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: pineFrondTex.map,
        alphaTest: 0.38,
        side: THREE.DoubleSide,
      });
      this.ownedMats.push(pineDepthMat);
      pineBatch.mesh.customDepthMaterial = pineDepthMat;
    }

    // 2c. Distant Horizon Silhouette Trees (zero diorama cutoff across outer hills)
    const dTrunk = new THREE.CylinderGeometry(0.14, 0.24, 1.35, 5).toNonIndexed();
    dTrunk.translate(0, 0.675, 0);
    const dCrownA = new THREE.SphereGeometry(0.95, 7, 5).toNonIndexed();
    dCrownA.scale(1.18, 0.86, 1.18);
    dCrownA.translate(0, 1.88, 0);
    const dCrownB = new THREE.SphereGeometry(0.72, 6, 4).toNonIndexed();
    dCrownB.scale(1.12, 0.84, 1.12);
    dCrownB.translate(0.18, 2.38, -0.1);
    const dParts = [dTrunk, dCrownA, dCrownB];
    let dVerts = 0;
    for (const dp of dParts) dVerts += dp.getAttribute('position').count;
    const dPos = new Float32Array(dVerts * 3);
    const dNorm = new Float32Array(dVerts * 3);
    let dOff = 0;
    for (const dp of dParts) {
      const pAttr = dp.getAttribute('position');
      const nAttr = dp.getAttribute('normal');
      for (let i = 0; i < pAttr.count; i++) {
        const idx3 = (dOff + i) * 3;
        dPos[idx3] = pAttr.getX(i);
        dPos[idx3 + 1] = pAttr.getY(i);
        dPos[idx3 + 2] = pAttr.getZ(i);
        dNorm[idx3] = nAttr.getX(i);
        dNorm[idx3 + 1] = nAttr.getY(i);
        dNorm[idx3 + 2] = nAttr.getZ(i);
      }
      dOff += pAttr.count;
      dp.dispose();
    }
    const distTreeGeo = new THREE.BufferGeometry();
    distTreeGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    distTreeGeo.setAttribute('normal', new THREE.BufferAttribute(dNorm, 3));
    distTreeGeo.computeBoundingSphere();
    this.makeBatch(
      'distantTrees',
      distTreeGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.86,
      }),
      2000,
      false,
      false
    );

    // 3. Sharp Cones (Cirrus Castle Spires, Ice Crystals, Staghorn Corals, Agave)
    const coneGeo = new THREE.ConeGeometry(0.56, 0.85, 9);
    coneGeo.translate(0, 0.425, 0);
    this.makeBatch(
      'cones',
      coneGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        bumpMap: rockTex.bumpMap,
        bumpScale: 0.022,
        roughness: 0.65,
      }),
      2200,
      false,
      true
    );

    // 3b. Swaying Underwater Reef Kelp & Sea Anemone Plumes (Ocean Current Shader)
    const seaFloraGeo = new THREE.ConeGeometry(0.42, 0.9, 8, 4);
    seaFloraGeo.translate(0, 0.45, 0);
    const seaFloraMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: foliageTex.bumpMap,
      bumpScale: 0.022,
      roughness: 0.54,
    });
    applyUnderwaterSwayShader(seaFloraMat, this.shaderUniforms);
    this.makeBatch('seaFlora', seaFloraGeo, seaFloraMat, 1100, false, true);

    // 4. Faceted Boulders, Scree & Coastal Pebbles
    const rockGeo = new THREE.DodecahedronGeometry(0.42, 0);
    this.makeBatch(
      'rocks',
      rockGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: rockTex.map,
        bumpMap: rockTex.bumpMap,
        bumpScale: 0.032,
        roughness: 0.84,
        flatShading: true,
      }),
      1250,
      false,
      true
    );

    // 5. Boxes (Clam shells, Cactus arms, Signposts, Lantern posts, Castle Towers, Driftwood)
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.makeBatch(
      'boxes',
      boxGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        bumpMap: plankTex.bumpMap,
        bumpScale: 0.02,
        roughness: 0.68,
      }),
      1200,
      false,
      true
    );

    // 6. Emissive Glow Orbs / Blossoms / Coral Buds
    const domeGeo = new THREE.SphereGeometry(0.32, 12, 10);
    this.makeBatch(
      'glowSpheres',
      domeGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.48,
        roughness: 0.32,
      }),
      2400,
      false,
      false
    );

    // 6a-0. Street Lantern Glass Globes (dim frosted glass by day, warm amber glow at dusk & night)
    this.streetLampGlobeMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffc64d,
      emissiveIntensity: 0.06,
      roughness: 0.25,
    });
    this.makeBatch(
      'streetLampGlobes',
      domeGeo,
      this.streetLampGlobeMat,
      160,
      false,
      false
    );

    // 6a-1. Domed Bell Toadstool & Bioluminescent Mushroom Caps
    const capGeo = createToadstoolCapGeometry();
    this.makeBatch(
      'toadstoolCaps',
      capGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: toadTex.map,
        bumpMap: toadTex.bumpMap,
        bumpScale: 0.024,
        emissive: 0xffffff,
        emissiveIntensity: 0.24,
        roughness: 0.44,
      }),
      1100,
      false,
      true
    );

    // 6a-2. Sculpted 5-Petal Cupped Wildflower Blossoms
    const flowerGeo = createWildflowerBlossomGeometry();
    this.makeBatch(
      'flowers',
      flowerGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: flowerTex.map,
        emissive: 0xffffff,
        emissiveIntensity: 0.14,
        roughness: 0.46,
      }),
      1400,
      false,
      true
    );

    // 6b. Living Wind-Swept & Trampled Biome Grass Tufts
    const grassGeo = createGrassTuftGeometry();
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.68,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    applyGrassShader(grassMat, this.shaderUniforms);
    this.makeBatch('grassBlades', grassGeo, grassMat, 10500, false, !this.isMobileMode && !this.isSoftwareGl);

    // 6c. Wing-Flapping Living Wildlife (Butterflies, Songbirds, Dragonflies, Sky Swallows, Jellyfish)
    const critterGeo = createCritterWingGeometry();
    const critterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.24,
      roughness: 0.34,
      side: THREE.DoubleSide,
    });
    applyCritterWingShader(critterMat, this.shaderUniforms);
    this.makeBatch('critters', critterGeo, critterMat, 340, false, false);

    // 7. Collectibles (Spinning Star Gems, Pearls, Feathers, Moon Notes, Quest Items)
    const starGeo = new THREE.OctahedronGeometry(0.28, 0);
    this.makeBatch(
      'stars',
      starGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffd23f,
        emissive: 0xffaa00,
        emissiveIntensity: 0.52,
        roughness: 0.2,
        metalness: 0.35,
      }),
      120,
      false,
      false
    );

    // 8. Sky Rainbow Torus Rings
    const ringGeo = new THREE.TorusGeometry(0.75, 0.09, 10, 24);
    this.makeBatch(
      'skyRings',
      ringGeo,
      new THREE.MeshStandardMaterial({
        color: 0xff9ebb,
        emissive: 0xff7aa8,
        emissiveIntensity: 0.45,
        roughness: 0.28,
      }),
      32,
      false,
      false
    );

    // 9. Reef Swimming Tropical Fish Bodies + Wagging Tail Fins
    const fishGeo = new THREE.SphereGeometry(0.16, 10, 8);
    fishGeo.scale(0.8, 0.72, 1.8);
    this.makeBatch(
      'fish',
      fishGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: fishTex.map,
        bumpMap: fishTex.bumpMap,
        bumpScale: 0.018,
        roughnessMap: fishTex.roughnessMap,
        roughness: 0.28,
        metalness: 0.08,
        emissive: 0xffffff,
        emissiveIntensity: 0.12,
      }),
      360,
      false,
      false
    );

    const fishTailGeo = new THREE.ConeGeometry(0.13, 0.26, 4);
    fishTailGeo.rotateX(-Math.PI / 2);
    fishTailGeo.scale(0.28, 1.0, 1.0);
    this.makeBatch(
      'fishTails',
      fishTailGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: fishTex.map,
        bumpMap: fishTex.bumpMap,
        bumpScale: 0.014,
        roughness: 0.32,
        emissive: 0xffffff,
        emissiveIntensity: 0.16,
      }),
      360,
      false,
      false
    );

    // 10. Ice Bridge Crystalline Slabs
    const iceGeo = new THREE.BoxGeometry(0.98, 0.16, 0.98);
    this.makeBatch(
      'ice',
      iceGeo,
      new THREE.MeshStandardMaterial({
        color: 0xb9eeff,
        map: iceTex.map,
        bumpMap: iceTex.bumpMap,
        bumpScale: 0.024,
        roughnessMap: iceTex.roughnessMap,
        emissive: 0x4fb8e8,
        emissiveIntensity: 0.25,
        roughness: 0.16,
        metalness: 0.18,
        transparent: true,
        opacity: 0.88,
      }),
      180,
      false,
      true
    );

    // 11. Sheltered Surface Pond & Cove Floating Lily Pads
    const lilyGeo = createLilyPadGeometry();
    this.makeBatch(
      'lilyPads',
      lilyGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: lilyTex.map,
        bumpMap: lilyTex.bumpMap,
        bumpScale: 0.022,
        roughness: 0.36,
        metalness: 0.04,
      }),
      160,
      false,
      true
    );

    // 12. Grounding Soft Contact AO Shadows for Trees, Bushes & Boulders
    const propAoGeo = new THREE.PlaneGeometry(1.75, 1.75);
    propAoGeo.rotateX(-Math.PI / 2);
    this.makeBatch(
      'propShadows',
      propAoGeo,
      new THREE.MeshBasicMaterial({
        map: getSoftShadowTexture(),
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      900 + 500,
      false,
      false
    );
  }

  private pushInstance(
    key: string,
    px: number,
    py: number,
    pz: number,
    sx: number,
    sy: number,
    sz: number,
    rx: number,
    ry: number,
    rz: number,
    colorHex: string | number
  ): void {
    const batch = this.batches[key];
    if (!batch || batch.count >= batch.max) return;
    _v3.set(px, py, pz);
    _euler.set(rx, ry, rz);
    _q.setFromEuler(_euler);
    _scale.set(sx, sy, sz);
    _m4.compose(_v3, _q, _scale);
    batch.mesh.setMatrixAt(batch.count, _m4);
    if (typeof colorHex === 'number') _col.setHex(colorHex);
    else _col.set(colorHex);
    if (key !== 'propShadows') {
      enrichVibrantColor(_col, 0.22, -0.03);
    }
    batch.mesh.setColorAt(batch.count, _col);
    batch.count++;
  }

  private pushInstanceDirected(
    key: string,
    px: number,
    py: number,
    pz: number,
    sx: number,
    sy: number,
    sz: number,
    pitch: number,
    yaw: number,
    roll: number,
    colorHex: string | number
  ): void {
    const batch = this.batches[key];
    if (!batch || batch.count >= batch.max) return;
    _v3.set(px, py, pz);
    _euler.set(pitch, yaw, roll, 'YXZ');
    _q.setFromEuler(_euler);
    _scale.set(sx, sy, sz);
    _m4.compose(_v3, _q, _scale);
    batch.mesh.setMatrixAt(batch.count, _m4);
    if (typeof colorHex === 'number') _col.setHex(colorHex);
    else _col.set(colorHex);
    if (key !== 'propShadows') {
      enrichVibrantColor(_col, 0.22, -0.03);
    }
    batch.mesh.setColorAt(batch.count, _col);
    batch.count++;
  }

  private buildStaticLandmarks(): void {
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.ownedGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.ownedMats.push(m);
      return m;
    };

    // 1. Ancient Great Lantern Tree Sanctuary
    const lt = buildDetailedGreatLanternTree(this.shaderUniforms, this.archPack, trackGeo, trackMat);
    this.lanternBarkMat = lt.barkMat;
    this.lanternCrownMat1 = lt.crownMat1;
    this.lanternCrownMat2 = lt.crownMat2;
    this.lanternOrbs = lt.lanternOrbs;
    lt.group.visible = false;
    lt.group.scale.setScalar(1.78);
    this.landmarkGroup.add(lt.group);
    this.lanternTreeGroup = lt.group;

    // 2. Hero Player Bespoke Mochi House (Main half-timbered gable + glass conservatory + picket fence + mailbox)
    const home = buildDetailedHeroMochiHouse(this.shaderUniforms, this.archPack, trackGeo, trackMat);
    this.homeSmokePuffs = home.smokePuffs;
    home.group.visible = false;
    home.group.scale.set(1.56, 1.82, 1.56);
    this.landmarkGroup.add(home.group);
    this.homeGroup = home.group;

    // 3. Carved Rune-Stone Portals, Glowdeep Cauldron & Moon Road Tea House
    const addPortal = (ringHex: number, coreHex: number) => {
      const arch = buildDetailedPortalArch(ringHex, coreHex, this.shaderUniforms, this.archPack, trackGeo, trackMat);
      arch.visible = false;
      arch.scale.setScalar(1.45);
      this.landmarkGroup.add(arch);
      return arch;
    };
    this.glowPortalGroup = addPortal(0x64f5c1, 0xb48cff);
    this.moonPortalGroup = addPortal(0xffd23f, 0x9980ff);
    this.glowReturnGroup = addPortal(0x7bd88f, 0xd2ffe1);
    this.moonReturnGroup = addPortal(0xffd23f, 0x8fd5ff);

    const cauldron = buildDetailedCauldronShrine(this.archPack, trackGeo, trackMat);
    this.cauldronBubbles = cauldron.bubbles;
    cauldron.group.position.set(
      WORLD_ANCHORS.glowdeep.rootedRest.tx + 0.5,
      0.16,
      WORLD_ANCHORS.glowdeep.rootedRest.ty + 0.5
    );
    cauldron.group.scale.setScalar(1.32);
    cauldron.group.visible = false;
    this.landmarkGroup.add(cauldron.group);
    this.cauldronGroup = cauldron.group;

    const tea = buildDetailedTeaHouseGazebo(this.archPack, trackGeo, trackMat);
    this.teaCrescent = tea.crescent;
    tea.group.position.set(
      WORLD_ANCHORS.moonroad.teaHouse.tx + 0.5,
      0.46,
      WORLD_ANCHORS.moonroad.teaHouse.ty + 0.5
    );
    tea.group.scale.setScalar(1.38);
    tea.group.visible = false;
    this.landmarkGroup.add(tea.group);
    this.teaHouseGroup = tea.group;

    // 4. All 24 Map-Synced Archipelago, Reef, Sky, Glowdeep & Moon Road Landmarks
    this.customLandmarks = buildAllLandmarks3D(
      this.landmarkGroup,
      this.ownedGeos,
      this.ownedMats,
      this.shaderUniforms
    );
    for (const lm of this.customLandmarks) {
      lm.group.scale.setScalar(1.42);
    }

    // 5. Full 6-Room Architectural 3D Mochi House Interior
    this.houseInterior = buildHouseInterior3D(this.archPack, trackGeo, trackMat);
    this.houseInterior.group.position.set(HOUSE_ORIGIN_TX, 0, HOUSE_ORIGIN_TZ);
    this.houseInterior.group.visible = false;
    this.scene.add(this.houseInterior.group);
  }

  private getLayerName(W: World3DSyncState): WorldLayer3D {
    if (W.player.house) return 'house';
    if (W.player.sky) return 'sky';
    if (W.player.dive) return 'dive';
    if (W.player.glowdeep) return 'glowdeep';
    if (W.player.moonroad) return 'moonroad';
    return 'surface';
  }

  private sampleSurfaceTileColor(
    ix: number,
    iz: number,
    W: World3DSyncState,
    season: SeasonId,
    out: THREE.Color
  ): { biomeCode: number; roadW: number } {
    const x = Math.max(0, Math.min(N - 1, ix));
    const z = Math.max(0, Math.min(N - 1, iz));
    const idx = z * N + x;
    const b = W.B[idx];
    const tw = W.TW[idx];

    if (tw > 0 && b >= 2) {
      out.set(tw === 2 ? '#ecd9b2' : '#d9c094');
      return { biomeCode: 3, roadW: tw === 2 ? 1.0 : 0.52 };
    }
    if (b < 2) {
      out.set(b === 1 ? '#22addb' : '#0d4a84');
      return { biomeCode: b, roadW: 0 };
    }
    out.set(getSeasonalBiomeColor(b, season));
    enrichVibrantColor(out, 0.25, -0.042);
    const nVar = (hash(x, z, 19) - 0.5) * 0.08;
    out.offsetHSL(0, 0, nVar);
    const biomeCode =
      b === 2 ? 2
      : b === 4 ? 4
      : b === 6 ? 5
      : b === 7 ? 6
      : b === 8 ? 7
      : b === 9 || b === 10 ? 8
      : b === 11 || b === 12 ? 9
      : b === 13 || b === 14 ? 10
      : b === 15 || b === 16 ? 11
      : b === 17 ? 12
      : b === 18 || b === 19 ? 13
      : b === 20 ? 14
      : 3;
    return { biomeCode, roadW: 0 };
  }

  private rebuildWorldMapTexture(layer: WorldLayer3D, W: World3DSyncState): void {
    if (layer === 'house') return;
    if (layer !== 'surface') {
      // Shaders only read uWorldMapTex on Surface (shoreline bathymetry & cobblestone roads)
      this.worldMapBytes.fill(0);
      this.worldMapTex.needsUpdate = true;
      return;
    }
    const size = this.worldMapSize;
    const data = this.worldMapBytes;
    for (let z = 0; z < size; z++) {
      const rowOff = z * size;
      for (let x = 0; x < size; x++) {
        const idx = rowOff + x;
        const h = getTerrainHeight3D(x + 0.5, z + 0.5, layer, W.B, W.SB, W.iceMap);
        const r = Math.max(0, Math.min(255, Math.round(((h + 2.4) / 8.0) * 255)));
        const b = W.B[idx];
        const tw = W.TW[idx];
        const g = b >= 2 ? 255 : b === 1 ? 128 : 0;
        const bByte = tw === 2 ? 255 : tw === 1 ? 140 : 0;
        const aByte = Math.max(0, Math.min(255, Math.round((b / 20) * 255)));
        const p4 = idx * 4;
        data[p4] = r;
        data[p4 + 1] = g;
        data[p4 + 2] = bByte;
        data[p4 + 3] = aByte;
      }
    }
    this.worldMapTex.needsUpdate = true;
  }

  private rebuildTerrainChunk(
    originTx: number,
    originTz: number,
    layer: WorldLayer3D,
    W: World3DSyncState
  ): void {
    if (layer === 'house') return;
    const pos = this.terrainGeo.getAttribute('position') as THREE.BufferAttribute;
    const col = this.terrainGeo.getAttribute('color') as THREE.BufferAttribute;
    const meta = this.terrainGeo.getAttribute('aTerrainMeta') as THREE.BufferAttribute;
    const stepsPerSide = CHUNK_SIZE * TERRAIN_SUBDIV;
    const vertsPerSide = stepsPerSide + 1;
    const step = 1 / TERRAIN_SUBDIV;
    const season = W.season || 'spring';
    const wt = SEASON_THEMES[season].world;

    // Precompute surface tile colors & metadata once per chunk (~3,969 tiles vs 58,564 sub-vertex HSL conversions!)
    const cacheSpan = CHUNK_SIZE + 3;
    const baseTileX = Math.floor(Math.max(0, Math.min(N - 1, originTx)) - 0.5);
    const baseTileZ = Math.floor(Math.max(0, Math.min(N - 1, originTz)) - 0.5);
    if (layer === 'surface') {
      for (let tzOff = 0; tzOff < cacheSpan; tzOff++) {
        const rowOff = tzOff * cacheSpan;
        const sz = baseTileZ + tzOff;
        for (let txOff = 0; txOff < cacheSpan; txOff++) {
          const sx = baseTileX + txOff;
          const m = this.sampleSurfaceTileColor(sx, sz, W, season, _col);
          const ci = rowOff + txOff;
          this.chunkTileR[ci] = _col.r;
          this.chunkTileG[ci] = _col.g;
          this.chunkTileB[ci] = _col.b;
          this.chunkTileBiome[ci] = m.biomeCode;
          this.chunkTileRoad[ci] = m.roadW;
        }
      }
    }

    for (let gz = 0; gz < vertsPerSide; gz++) {
      const tz = originTz + gz * step;
      const clampedZ = Math.max(0, Math.min(N - 1, tz));
      const izFloor = Math.max(0, Math.min(N - 1, Math.floor(clampedZ)));
      for (let gx = 0; gx < vertsPerSide; gx++) {
        const tx = originTx + gx * step;
        const clampedX = Math.max(0, Math.min(N - 1, tx));
        const ixFloor = Math.max(0, Math.min(N - 1, Math.floor(clampedX)));
        const vIdx = gz * vertsPerSide + gx;
        const idx = izFloor * N + ixFloor;

        const h = getTerrainHeight3D(clampedX, clampedZ, layer, W.B, W.SB, W.iceMap);
        pos.setXYZ(vIdx, tx, h, tz);

        let biomeCode = 3;
        let roadW = 0;

        // Seasonal Vertex Color & Metadata Mapping per Biome & Layer
        if (layer === 'sky') {
          const sb = W.SB[idx];
          if (sb === 2) _col.set('#ffffff');
          else if (sb === 4) _col.set('#ffcf60');
          else if (sb === 3) _col.set('#e9f7ff');
          else if (sb === 1) {
            _col.set(wt.grassLight);
            enrichVibrantColor(_col, 0.24, -0.03);
          } else {
            _col.set('#f5fbff');
          }
          biomeCode = sb;
        } else if (layer === 'dive') {
          const sx = clampedX - 0.5;
          const sz = clampedZ - 0.5;
          const x0 = Math.floor(sx);
          const z0 = Math.floor(sz);
          const fx = sx - x0;
          const fz = sz - z0;
          const sampleB = (qx: number, qz: number) =>
            W.B[Math.max(0, Math.min(N - 1, qz)) * N + Math.max(0, Math.min(N - 1, qx))];
          const b00 = sampleB(x0, z0);
          const b10 = sampleB(x0 + 1, z0);
          const b01 = sampleB(x0, z0 + 1);
          const b11 = sampleB(x0 + 1, z0 + 1);
          const sandMix =
            ((b00 === 1 ? 1 : 0) * (1 - fx) + (b10 === 1 ? 1 : 0) * fx) * (1 - fz) +
            ((b01 === 1 ? 1 : 0) * (1 - fx) + (b11 === 1 ? 1 : 0) * fx) * fz;
          const grottoMix =
            ((b00 >= 2 ? 1 : 0) * (1 - fx) + (b10 >= 2 ? 1 : 0) * fx) * (1 - fz) +
            ((b01 >= 2 ? 1 : 0) * (1 - fx) + (b11 >= 2 ? 1 : 0) * fx) * fz;
          _col.set('#136399').lerp(_col2.set('#289cc4'), grottoMix * 0.85).lerp(_col2.set('#f5e0a2'), sandMix);
          const nVar = (hash(ixFloor, izFloor, 29) - 0.5) * 0.045;
          _col.offsetHSL(0, 0, nVar);
          biomeCode = Math.max(sandMix, grottoMix * 0.65);
        } else if (layer === 'glowdeep') {
          const cell = getGlowdeepCell(ixFloor, izFloor);
          if (cell === 'wall') {
            _col.set('#271454');
            biomeCode = 1;
          } else if (cell === 'canal') {
            _col.set('#17dce8');
            biomeCode = 4;
          } else if (cell === 'roots') {
            _col.set('#825233');
            biomeCode = 2;
          } else if (cell === 'cinder') {
            _col.set('#9e2e56');
            biomeCode = 3;
          } else if (cell === 'glowcap') {
            _col.set('#4f2c91');
            biomeCode = 5;
          } else {
            _col.set('#3b2170');
            biomeCode = 0;
          }
        } else if (layer === 'moonroad') {
          const cell = getMoonRoadCell(ixFloor, izFloor);
          if (cell === 'platform') _col.set('#fff0a8');
          else if (cell === 'road') _col.set('#d5c4ff');
          else if (cell === 'silence') _col.set('#39405e');
          else if (cell === 'nebula') _col.set(hash(ixFloor, izFloor, 443) > 0.5 ? '#4c2c85' : '#583496');
          else _col.set('#140c33');
        } else {
          // Smooth bilinear color & biome blend across sub-tile vertices using pre-cached tile grid
          const sx = clampedX - 0.5;
          const sz = clampedZ - 0.5;
          const x0 = Math.floor(sx);
          const z0 = Math.floor(sz);
          const fx = sx - x0;
          const fz = sz - z0;
          const ux = fx * fx * (3 - 2 * fx);
          const uz = fz * fz * (3 - 2 * fz);

          const cx0 = Math.max(0, Math.min(cacheSpan - 2, x0 - baseTileX));
          const cz0 = Math.max(0, Math.min(cacheSpan - 2, z0 - baseTileZ));
          const i00 = cz0 * cacheSpan + cx0;
          const i10 = i00 + 1;
          const i01 = i00 + cacheSpan;
          const i11 = i01 + 1;

          const w00 = (1 - ux) * (1 - uz);
          const w10 = ux * (1 - uz);
          const w01 = (1 - ux) * uz;
          const w11 = ux * uz;

          _col.setRGB(
            this.chunkTileR[i00] * w00 + this.chunkTileR[i10] * w10 + this.chunkTileR[i01] * w01 + this.chunkTileR[i11] * w11,
            this.chunkTileG[i00] * w00 + this.chunkTileG[i10] * w10 + this.chunkTileG[i01] * w01 + this.chunkTileG[i11] * w11,
            this.chunkTileB[i00] * w00 + this.chunkTileB[i10] * w10 + this.chunkTileB[i01] * w01 + this.chunkTileB[i11] * w11
          );
          biomeCode =
            this.chunkTileBiome[i00] * w00 +
            this.chunkTileBiome[i10] * w10 +
            this.chunkTileBiome[i01] * w01 +
            this.chunkTileBiome[i11] * w11;
          roadW =
            this.chunkTileRoad[i00] * w00 +
            this.chunkTileRoad[i10] * w10 +
            this.chunkTileRoad[i01] * w01 +
            this.chunkTileRoad[i11] * w11;
        }
        col.setXYZ(vIdx, _col.r, _col.g, _col.b);
        meta.setXYZW(vIdx, biomeCode, roadW, h, hash(ixFloor, izFloor, 77));
      }
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    meta.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();
    this.terrainGeo.computeBoundingSphere();
  }

  private rebuildFarTerrain(layer: WorldLayer3D, W: World3DSyncState): void {
    if (layer === 'house') return;
    const pos = this.farTerrainGeo.getAttribute('position') as THREE.BufferAttribute;
    const col = this.farTerrainGeo.getAttribute('color') as THREE.BufferAttribute;
    const segs = 120;
    const vertsPerSide = segs + 1;
    const span = N - 1;
    const season = W.season || 'spring';
    const wt = SEASON_THEMES[season].world;

    for (let gz = 0; gz < vertsPerSide; gz++) {
      const tz = (gz / segs) * span;
      const iz = Math.max(0, Math.min(N - 1, Math.floor(tz)));
      for (let gx = 0; gx < vertsPerSide; gx++) {
        const tx = (gx / segs) * span;
        const ix = Math.max(0, Math.min(N - 1, Math.floor(tx)));
        const vIdx = gz * vertsPerSide + gx;
        const idx = iz * N + ix;

        let h = getTerrainHeight3D(tx, tz, layer, W.B, W.SB, W.iceMap);
        if (layer === 'sky') {
          const sb = W.SB[idx];
          if (sb === 0) h = -1.4;
          if (sb === 2) _col.set('#ffffff');
          else if (sb === 4) _col.set('#ffcf60');
          else if (sb === 3) _col.set('#e9f7ff');
          else if (sb === 1) {
            _col.set(wt.grassLight);
            enrichVibrantColor(_col, 0.24, -0.03);
          } else {
            _col.set('#e6f5ff');
          }
        } else if (layer === 'dive') {
          const b = W.B[idx];
          if (b === 1) _col.set('#f5e0a2');
          else if (b >= 2) _col.set('#289cc4');
          else _col.set('#136399');
        } else if (layer === 'glowdeep') {
          const cell = getGlowdeepCell(ix, iz);
          if (cell === 'wall') _col.set('#271454');
          else if (cell === 'canal') _col.set('#17dce8');
          else if (cell === 'roots') _col.set('#825233');
          else if (cell === 'cinder') _col.set('#9e2e56');
          else _col.set('#3b2170');
        } else if (layer === 'moonroad') {
          const cell = getMoonRoadCell(ix, iz);
          if (cell === 'platform') _col.set('#fff0a8');
          else if (cell === 'road') _col.set('#d5c4ff');
          else if (cell === 'silence') _col.set('#39405e');
          else if (cell === 'nebula') _col.set('#583496');
          else _col.set('#140c33');
        } else {
          this.sampleSurfaceTileColor(ix, iz, W, season, _col);
        }

        pos.setXYZ(vIdx, tx, h, tz);
        col.setXYZ(vIdx, _col.r, _col.g, _col.b);
      }
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.farTerrainGeo.computeVertexNormals();
    this.farTerrainGeo.computeBoundingSphere();
  }

  private rebuildStaticPropInstances(
    centerTx: number,
    centerTz: number,
    layer: WorldLayer3D,
    W: World3DSyncState,
    propRadius: number
  ): void {
    // Reset all batch counters & hide pooled props
    for (const k of Object.keys(this.batches)) {
      this.batches[k].count = 0;
    }

    for (const c of this.cottagePool) c.visible = false;
    for (const f of this.fountainPool) f.visible = false;
    for (const tw of this.townWellPool) tw.visible = false;
    for (const fa of this.festivalArchPool) fa.visible = false;
    for (const fc of this.flowerCartPool) fc.visible = false;
    for (const bs of this.bistroPool) bs.visible = false;
    for (const hp of this.pierClusterPool) hp.visible = false;
    for (const nb of this.noticeboardPool) nb.visible = false;
    for (const sv of ['bakery', 'produce', 'alchemy', 'fish'] as const) {
      for (const ms of this.marketStallPools[sv]) ms.visible = false;
    }
    for (const d of this.bubbleDomePool) d.visible = false;
    for (const bt of this.boatPool) bt.visible = false;
    this.boatAnchors.length = 0;
    this.plazaLightAnchors.length = 0;
    this.streetLampAnchors.length = 0;
    const cottageStyleIdx: Record<TownArchStyle, number> = {
      meadow: 0,
      coastal: 0,
      desert: 0,
      nordic: 0,
      blossom: 0,
      volcanic: 0,
      observatory: 0,
      apiary: 0,
    };
    const stallStyleIdx: Record<'bakery' | 'produce' | 'alchemy' | 'fish', number> = {
      bakery: 0,
      produce: 0,
      alchemy: 0,
      fish: 0,
    };
    let fountainIdx = 0;
    let wellIdx = 0;
    let archIdx = 0;
    let cartIdx = 0;
    let bistroIdx = 0;
    let pierIdx = 0;
    let boardIdx = 0;
    let domeIdx = 0;
    if (layer === 'house') {
      for (const k of Object.keys(this.batches)) {
        const b = this.batches[k];
        b.mesh.count = 0;
        b.mesh.instanceMatrix.needsUpdate = true;
      }
      return;
    }

    const minX = Math.max(1, centerTx - propRadius);
    const maxX = Math.min(N - 2, centerTx + propRadius);
    const minZ = Math.max(1, centerTz - propRadius);
    const maxZ = Math.min(N - 2, centerTz + propRadius);
    const season = W.season || 'spring';
    const wt = SEASON_THEMES[season].world;

    if (layer === 'surface') {
      const grassBaseHex = wt.grassLight || '#6fd67e';
      const grassDeepHex = wt.grassDark || '#42b361';
      const spanX = maxX - minX + 2;
      const spanZ = maxZ - minZ + 2;
      const neededCache = spanX * spanZ;
      if (this.surfaceHeightCache.length < neededCache) {
        this.surfaceHeightCache = new Float32Array(neededCache);
      }
      for (let gz = 0; gz < spanZ; gz++) {
        const tz = minZ + gz + 0.5;
        for (let gx = 0; gx < spanX; gx++) {
          this.surfaceHeightCache[gz * spanX + gx] = getTerrainHeight3D(minX + gx + 0.5, tz, 'surface', W.B, W.SB, W.iceMap);
        }
      }

      for (let z = minZ; z <= maxZ; z++) {
        const gzRow = (z - minZ) * spanX;
        const dzFocus = z - centerTz;
        for (let x = minX; x <= maxX; x++) {
          const idx = z * N + x;
          const b = W.B[idx];
          const tw = W.TW[idx];
          // Ice bridge tile on water
          if (b < 2 && W.iceMap.has(idx)) {
            this.pushInstance('ice', x + 0.5, 0.06, z + 0.5, 1, 1, 1, 0, 0, 0, 0xb9eeff);
          }

          // Lily Path Harmony bridge on water (giant floating lily pads + lotus blooms!)
          if (b < 2 && W.lilyMap && W.lilyMap.has(idx)) {
            this.pushInstance('lilyPads', x + 0.5, 0.048, z + 0.5, 1.75, 1.2, 1.75, 0, (x * 1.1 + z * 0.7) % (Math.PI * 2), 0, '#38b86a');
            this.pushInstance('flowers', x + 0.5, 0.095, z + 0.5, 0.85, 0.85, 0.85, 0, (x + z) * 0.9, 0, (x + z) % 2 === 0 ? '#ff94bd' : '#fff5de');
          }

          const dk = W.DK[idx];
          const h1 = hash(x, z, 601);
          const h2 = hash(x, z, 602);
          const h3 = hash(x, z, 603);
          const h4 = hash(x, z, 604);
          const wx = x + 0.5;
          const wz = z + 0.5;
          const gxRel = x - minX;
          const gy = this.surfaceHeightCache[gzRow + gxRel];
          const gyDx = this.surfaceHeightCache[gzRow + gxRel + 1];
          const gyDz = this.surfaceHeightCache[gzRow + spanX + gxRel];
          const localSlope = Math.abs(gyDx - gy) + Math.abs(gyDz - gy);
          const grassMaxDistSq = this.isMobileMode && !this.isTabletMode ? 196 : 324;
          const nearFocusForGrass = (x - centerTx) * (x - centerTx) + dzFocus * dzFocus <= grassMaxDistSq;

          // Sheltered pond/cove water lilies, lotus blooms & swaying shore reeds
          if (b === 1 && !W.iceMap.has(idx) && !dk && h1 < 0.085 && gy > -0.48) {
            const nL = W.B[(z - 1) * N + x];
            const nR = W.B[(z + 1) * N + x];
            const nU = W.B[z * N + (x - 1)];
            const nD = W.B[z * N + (x + 1)];
            const touchesMeadow =
              nL === 3 || nL === 4 || nL === 5 || nR === 3 || nR === 4 || nR === 5 ||
              nU === 3 || nU === 4 || nU === 5 || nD === 3 || nD === 4 || nD === 5;
            if (touchesMeadow) {
              const lx = wx + (h2 - 0.5) * 0.42;
              const lz = wz + (h3 - 0.5) * 0.42;
              this.pushInstance('lilyPads', lx, 0.038, lz, 0.9 + h4 * 0.35, 1, 0.9 + h4 * 0.35, 0, h1 * 6.28, 0, h2 > 0.5 ? '#48b86a' : '#359c5b');
              if (h4 < 0.48) {
                this.pushInstance('flowers', lx + 0.05, 0.055, lz - 0.03, 0.58, 0.58, 0.58, 0, h3 * 6.28, 0, h2 > 0.4 ? '#ff94bd' : '#fff5de');
              }
              if (h1 < 0.042) {
                const rx = wx + (nL >= 3 ? -0.35 : nR >= 3 ? 0.35 : 0);
                const rz = wz + (nU >= 3 ? -0.35 : nD >= 3 ? 0.35 : 0);
                this.pushInstance('grassBlades', rx, -0.04, rz, 0.95, 1.45, 0.95, 0, h4 * 6.28, 0, '#4ea65a');
                this.pushInstance('trunks', rx + 0.05, -0.02, rz + 0.04, 0.2, 0.55, 0.2, 0.04, h2 * 4, 0, '#6e452b');
              }
            }
          }

          // Cozy village plaza flower planters & moored coastal rowboats (keep Mochi's immediate gate aisle clear)
          const nearHomeDoor =
            W.playerHomePortal &&
            Math.hypot(wx - W.playerHomePortal.x / T, wz - (W.playerHomePortal.y / T + 1.5)) < 3.4;
          if (tw === 2 && !dk && !nearHomeDoor && h1 < 0.06 && h2 > 0.35) {
            this.pushInstance('rocks', wx + 0.28, gy + 0.12, wz + 0.28, 0.34, 0.24, 0.34, 0, h3 * 3, 0, '#b57b56');
            this.pushInstance('glowSpheres', wx + 0.28, gy + 0.29, wz + 0.28, 0.38, 0.26, 0.38, 0, 0, 0, wt.flowerPetals[h3 > 0.5 ? 0 : 1]);
          }
          if (b === 2 && !dk && this.boatAnchors.length < this.boatPool.length && h1 < 0.045) {
            const dirs: [number, number][] = [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ];
            for (const [ox, oz] of dirs) {
              const nx = x + ox;
              const nz = z + oz;
              if (nx > 1 && nx < N - 2 && nz > 1 && nz < N - 2 && W.B[nz * N + nx] < 2 && W.B[(nz + oz) * N + (nx + ox)] < 2) {
                const bx = nx + ox * 0.45 + 0.5;
                const bz = nz + oz * 0.45 + 0.5;
                let tooClose = false;
                for (const ba of this.boatAnchors) {
                  if (Math.hypot(ba.x - bx, ba.z - bz) < 9) {
                    tooClose = true;
                    break;
                  }
                }
                if (!tooClose) {
                  this.boatAnchors.push({ x: bx, z: bz, yaw: Math.atan2(oz, -ox) + h2 * 0.6 });
                  break;
                }
              }
            }
          }

          // Biome-specific living 3D grass tufts & natural ground scatter (skip sheer vertical cliff faces)
          const hasStructure =
            dk === 10 ||
            dk === 14 ||
            dk === 11 ||
            dk === 12 ||
            dk === 13 ||
            (dk >= 17 && dk <= 23);
          if (b >= 2 && tw === 0 && !hasStructure && localSlope < 0.44) {
            if (b === 3 || b === 5) {
              // Meadow & Blossom Glade: dense swaying grass carpets + clover/petal flecks
              if (nearFocusForGrass) {
                const tuftCount = h3 < 0.72 ? (h4 < 0.36 ? 2 : 1) : 0;
                for (let g = 0; g < tuftCount; g++) {
                  const gh = hash(x * 3 + g, z * 5 + g, 611);
                  const ox = (hash(x, z + g * 7, 612) - 0.5) * 0.76;
                  const oz = (hash(x + g * 7, z, 613) - 0.5) * 0.76;
                  const gx = wx + ox;
                  const gz = wz + oz;
                  const ggy = localSlope < 0.14 ? gy : getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                  const gs = (0.82 + gh * 0.55) * 1.32;
                  const gCol = b === 5 && gh > 0.65 ? '#ff9ec2' : gh > 0.45 ? grassBaseHex : grassDeepHex;
                  this.pushInstance('grassBlades', gx, ggy - 0.02, gz, gs, gs * (0.94 + gh * 0.48), gs, 0, gh * 6.28, 0, gCol);
                }
              }
              if (!dk && h1 < 0.09) {
                // Sculpted 5-petal wildflower / clover blossom
                const fx = wx + (h2 - 0.5) * 0.5;
                const fz = wz + (h4 - 0.5) * 0.5;
                const fgy = localSlope < 0.14 ? gy : getTerrainHeight3D(fx, fz, 'surface', W.B, W.SB, W.iceMap);
                const fs = (0.65 + h3 * 0.35) * 1.18;
                this.pushInstance('flowers', fx, fgy + 0.02, fz, fs, fs, fs, 0, h4 * 6.28, 0, b === 5 ? wt.blossomPetal : wt.flowerPetals[h2 > 0.5 ? 0 : 1]);
              } else if (!dk && h1 > 0.94) {
                this.pushInstance('rocks', wx + (h2 - 0.5) * 0.4, gy + 0.04, wz + (h3 - 0.5) * 0.4, 0.32, 0.18, 0.30, h1, h2 * 3, 0, '#9a96a8');
              }
            } else if (b === 4) {
              // Whisper Woods: lush tall fern/emerald grass tufts + mossy logs & fallen twigs
              if (nearFocusForGrass && h3 < 0.62) {
                const gx = wx + (h1 - 0.5) * 0.7;
                const gz = wz + (h2 - 0.5) * 0.7;
                const ggy = localSlope < 0.14 ? gy : getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                const gs = (1.0 + h4 * 0.55) * 1.32;
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, gs * 1.15, gs * 1.18, gs * 1.15, 0, h1 * 6.28, 0, h4 > 0.4 ? '#2e8f58' : grassDeepHex);
              }
              if (!dk && h4 < 0.065) {
                // Mossy fallen log
                this.pushInstance('trunks', wx, gy + 0.14, wz, 0.78, 1.02, 0.78, Math.PI / 2, h1 * 3.14, 0, '#5a3a29');
                this.pushInstance('canopies', wx + 0.14, gy + 0.21, wz, 0.34, 0.18, 0.32, 0, h2, 0, '#46ab66');
              } else if (!dk && h1 > 0.91) {
                // Tiny forest shelf fungi
                this.pushInstance('glowSpheres', wx, gy + 0.08, wz, 0.28, 0.16, 0.28, 0, 0, 0, '#ffd478');
              }
            } else if (b === 2) {
              // Beach: coastal pebbles, driftwood & sea-oats grass
              if (!dk && h3 < 0.24) {
                const gx = wx + (h1 - 0.5) * 0.6;
                const gz = wz + (h2 - 0.5) * 0.6;
                const ggy = getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, 1.18, 1.38, 1.18, 0, h4 * 6.28, 0, '#c7cf74');
              }
              if (!dk && h1 < 0.11) {
                // Smooth beach pebbles cluster
                this.pushInstance('rocks', wx, gy + 0.03, wz, 0.34, 0.18, 0.28, 0, h2 * 4, 0, h4 > 0.5 ? '#c7bfae' : '#9aa1ab');
                this.pushInstance('rocks', wx + 0.2, gy + 0.02, wz + 0.14, 0.22, 0.12, 0.22, 0, h1 * 4, 0, '#ded6c6');
              } else if (!dk && h4 > 0.95) {
                // Weathered driftwood branch
                this.pushInstance('boxes', wx, gy + 0.07, wz, 0.76, 0.12, 0.14, 0.05, h2 * 3, 0.06, '#b09172');
              } else if (!dk && h2 > 0.96) {
                // Coral starfish
                this.pushInstance('glowSpheres', wx, gy + 0.04, wz, 0.28, 0.09, 0.28, 0, h1 * 3, 0, '#ff7866');
              }
            } else if (b === 6) {
              // Sunlit Dunes: desert sage/agave rosettes, golden marram tufts & sandstone canyon boulders
              if (!dk && h3 < 0.22) {
                const gx = wx + (h1 - 0.5) * 0.6;
                const gz = wz + (h2 - 0.5) * 0.6;
                const ggy = getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, 1.12, 1.24, 1.12, 0, h4 * 6.28, 0, '#d8be66');
              }
              if (!dk && h1 < 0.075) {
                // Desert agave rosette (3 splayed pointed blades)
                for (let a = 0; a < 3; a++) {
                  const ang = (a / 3) * Math.PI * 2 + h2 * 3;
                  this.pushInstance('cones', wx + Math.cos(ang) * 0.10, gy, wz + Math.sin(ang) * 0.10, 0.24, 0.56, 0.24, Math.sin(ang) * 0.52, ang, -Math.cos(ang) * 0.52, '#6ba66c');
                }
              } else if (!dk && h4 > 0.90) {
                // Warm sandstone canyon rock rib
                this.pushInstance('rocks', wx, gy + 0.10, wz, 0.58, 0.34, 0.48, 0.2, h1 * 4, 0, '#c98e5b');
              }
            } else if (b === 7) {
              // Frostpeak Tundra: translucent cyan ice crystal spires & frosted grass
              if (!dk && h3 < 0.2) {
                const gx = wx + (h1 - 0.5) * 0.6;
                const gz = wz + (h2 - 0.5) * 0.6;
                const ggy = getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, 1.02, 1.10, 1.02, 0, h4 * 6.28, 0, '#9bd6cf');
              }
              if (!dk && h1 < 0.085) {
                // Crystal ice cluster
                this.pushInstance('cones', wx, gy, wz, 0.28, 0.78 + h2 * 0.36, 0.28, 0.12, h4 * 4, -0.1, '#9eedff');
                this.pushInstance('cones', wx + 0.16, gy, wz + 0.1, 0.20, 0.52, 0.20, -0.22, h1 * 3, 0.24, '#70d8ff');
              } else if (!dk && h4 > 0.92) {
                // Snow-dusted slate rock
                this.pushInstance('rocks', wx, gy + 0.12, wz, 0.56, 0.38, 0.52, h1, h2 * 3, 0, '#9aaec2');
              }
            } else if (b === 8) {
              // Pebble Peaks: alpine grass tufts + stacked slate cairn scree
              if (!dk && h3 < 0.3) {
                const gx = wx + (h1 - 0.5) * 0.65;
                const gz = wz + (h2 - 0.5) * 0.65;
                const ggy = getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, 1.02, 1.0, 1.02, 0, h4 * 6.28, 0, '#6cb06e');
              }
              if (!dk && h1 < 0.12) {
                this.pushInstance('rocks', wx, gy + 0.12, wz, 0.62, 0.36, 0.56, h1 * 0.4, h2 * 4, 0, '#78778c');
                if (h4 > 0.5) {
                  this.pushInstance('rocks', wx + 0.04, gy + 0.34, wz - 0.02, 0.36, 0.26, 0.36, h2 * 0.3, h1 * 3, 0, '#9291a8');
                }
              }
            } else if (b === 9 || b === 10) {
              // Honeycomb Hills & Wildflower Terraces: golden amber clover carpet, marigold blooms & stacked honeycomb hives
              if (nearFocusForGrass && h3 < 0.72) {
                const gx = wx + (h1 - 0.5) * 0.72;
                const gz = wz + (h2 - 0.5) * 0.72;
                const ggy = localSlope < 0.14 ? gy : getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                const gs = (0.9 + h4 * 0.5) * 1.32;
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, gs, gs * 1.05, gs, 0, h4 * 6.28, 0, h2 > 0.45 ? '#b9cc4f' : '#e0b848');
              }
              if (!dk && h1 < (b === 10 ? 0.17 : 0.12)) {
                const fx = wx + (h2 - 0.5) * 0.52;
                const fz = wz + (h4 - 0.5) * 0.52;
                const fgy = localSlope < 0.14 ? gy : getTerrainHeight3D(fx, fz, 'surface', W.B, W.SB, W.iceMap);
                const fs = (0.72 + h3 * 0.42) * 1.24;
                const fCol = h2 > 0.66 ? '#ffca3a' : h2 > 0.33 ? '#ff8b4a' : '#fff0a6';
                this.pushInstance('flowers', fx, fgy + 0.02, fz, fs, fs, fs, 0, h4 * 6.28, 0, fCol);
              } else if (!dk && b === 9 && h4 > 0.945) {
                // Golden honeycomb hive pillar with glowing nectar crown
                this.pushInstance('boxes', wx, gy + 0.24, wz, 0.52, 0.48, 0.52, 0, h1 * 1.2, 0, '#e8a229');
                this.pushInstance('boxes', wx, gy + 0.62, wz, 0.38, 0.32, 0.38, 0, h1 * 1.2 + 0.52, 0, '#f5c042');
                this.pushInstance('glowSpheres', wx, gy + 0.88, wz, 0.24, 0.20, 0.24, 0, 0, 0, '#ffe88a');
              }
            } else if (b === 11 || b === 12) {
              // Tidepool Lagoon & Coral Shallows: sea-oats, pink/peach/teal coral fans & tidepool stones
              if (!dk && h3 < 0.28) {
                const gx = wx + (h1 - 0.5) * 0.65;
                const gz = wz + (h2 - 0.5) * 0.65;
                const ggy = getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, 1.15, 1.32, 1.15, 0, h4 * 6.28, 0, '#5ac4a8');
              }
              if (!dk && h1 < 0.095) {
                const cCol = h2 > 0.66 ? '#ff7ea8' : h2 > 0.33 ? '#ff9d70' : '#3fd9cc';
                this.pushInstance('cones', wx, gy, wz, 0.22, 0.52 + h4 * 0.28, 0.22, 0.24, h2 * 5, -0.18, cCol);
                this.pushInstance('cones', wx + 0.14, gy, wz + 0.10, 0.18, 0.38, 0.18, -0.25, h1 * 4, 0.22, cCol);
              } else if (!dk && h4 > 0.90) {
                this.pushInstance('rocks', wx, gy + 0.04, wz, 0.50, 0.16, 0.44, 0, h2 * 4, 0, b === 11 ? '#57a8a4' : '#d9c9ba');
              }
            } else if (b === 13 || b === 14) {
              // Hot Spring Terraces & Cinder Cradle: basalt spires, ember crystals & turquoise mineral discs
              if (!dk && b === 13 && h1 < 0.085) {
                this.pushInstance('lilyPads', wx, gy + 0.03, wz, 1.45 + h2 * 0.6, 0.6, 1.45 + h2 * 0.6, 0, h4 * 6, 0, '#3fd1d6');
                this.pushInstance('glowSpheres', wx + 0.16, gy + 0.14, wz - 0.12, 0.20, 0.20, 0.20, 0, 0, 0, '#e8fbff');
              }
              if (!dk && h4 > 0.895) {
                this.pushInstance('cones', wx, gy, wz, 0.30, 0.86 + h2 * 0.52, 0.30, 0.12, h1 * 4, -0.08, b === 14 ? '#362e3d' : '#584c5c');
                if (h2 > 0.42) {
                  this.pushInstance('glowSpheres', wx + 0.14, gy + 0.22, wz + 0.12, 0.22, 0.26, 0.22, 0, 0, 0, '#ff6d38');
                }
              } else if (!dk && b === 14 && h1 < 0.09) {
                this.pushInstance('rocks', wx, gy + 0.08, wz, 0.56, 0.32, 0.48, h2 * 0.3, h1 * 4, 0, '#3a303e');
                if (h3 > 0.55) {
                  this.pushInstance('glowSpheres', wx, gy + 0.18, wz, 0.24, 0.12, 0.24, 0, 0, 0, '#ff9447');
                }
              }
            } else if (b === 15 || b === 16) {
              // Lily Marsh & Mirror Fens: tall emerald reeds, giant lily pads, lotus blooms & firefly orbs
              if (nearFocusForGrass && h3 < 0.64) {
                const gx = wx + (h1 - 0.5) * 0.72;
                const gz = wz + (h2 - 0.5) * 0.72;
                const ggy = localSlope < 0.14 ? gy : getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                const gs = (0.95 + h4 * 0.5) * 1.40;
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, gs * 0.9, gs * 1.28, gs * 0.9, 0, h1 * 6.28, 0, b === 16 ? '#398f88' : '#35a66c');
              }
              if (!dk && h1 < 0.085) {
                this.pushInstance('lilyPads', wx, gy + 0.03, wz, 1.15 + h4 * 0.4, 0.8, 1.15 + h4 * 0.4, 0, h2 * 6.28, 0, '#2ea86a');
                if (h2 > 0.45) {
                  this.pushInstance('flowers', wx + 0.06, gy + 0.07, wz - 0.04, 0.72, 0.72, 0.72, 0, h3 * 6, 0, '#ffa8cc');
                }
              } else if (!dk && h4 > 0.92) {
                // Marsh firefly lantern orb
                this.pushInstance('glowSpheres', wx, gy + 0.62 + h2 * 0.35, wz, 0.16, 0.16, 0.16, 0, 0, 0, '#d8ff8a');
              } else if (!dk && h2 > 0.94) {
                // Cattail reed stalk
                this.pushInstance('trunks', wx, gy + 0.25, wz, 0.16, 0.85, 0.16, 0.05, h1 * 4, 0, '#6e472c');
                this.pushInstance('toadstoolCaps', wx, gy + 0.68, wz, 0.24, 0.32, 0.24, 0, 0, 0, '#59331f');
              }
            } else if (b === 17) {
              // Crystal Ice Caves: prismatic cyan/violet crystal spires & snow-frosted rocks
              if (!dk && h3 < 0.22) {
                const gx = wx + (h1 - 0.5) * 0.62;
                const gz = wz + (h2 - 0.5) * 0.62;
                const ggy = getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, 1.0, 1.08, 1.0, 0, h4 * 6.28, 0, '#a6ecff');
              }
              if (!dk && h1 < 0.13) {
                const crCol = h2 > 0.5 ? '#66e8ff' : '#c08eff';
                this.pushInstance('cones', wx, gy, wz, 0.34, 1.18 + h4 * 0.68, 0.34, 0.16, h3 * 5, -0.14, crCol);
                this.pushInstance('cones', wx + 0.22, gy, wz + 0.12, 0.24, 0.72 + h2 * 0.35, 0.24, -0.24, h1 * 4, 0.22, '#9cf5ff');
                this.pushInstance('glowSpheres', wx, gy + 0.18, wz, 0.28, 0.20, 0.28, 0, 0, 0, crCol);
              } else if (!dk && h4 > 0.90) {
                this.pushInstance('rocks', wx, gy + 0.14, wz, 0.64, 0.42, 0.56, h1 * 0.3, h2 * 4, 0, '#96a8c9');
              }
            } else if (b === 18 || b === 19) {
              // Bellwood Floor & Chime Canopy: cathedral emerald ferns, mossy logs & hanging chime bell posts
              if (nearFocusForGrass && h3 < 0.68) {
                const gx = wx + (h1 - 0.5) * 0.72;
                const gz = wz + (h2 - 0.5) * 0.72;
                const ggy = localSlope < 0.14 ? gy : getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                const gs = (1.0 + h4 * 0.55) * 1.36;
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, gs * 1.1, gs * 1.18, gs * 1.1, 0, h1 * 6.28, 0, b === 19 ? '#62bd6b' : '#2d8f5e');
              }
              if (!dk && h4 < 0.055) {
                // Hanging golden chime bell post
                this.pushInstance('trunks', wx, gy + 0.42, wz, 0.18, 1.25, 0.18, 0, h2 * 3, 0, '#6e4c32');
                this.pushInstance('glowSpheres', wx + 0.18, gy + 0.92, wz, 0.20, 0.26, 0.20, 0, 0, 0, '#ffe278');
              } else if (!dk && h1 > 0.92) {
                this.pushInstance('trunks', wx, gy + 0.14, wz, 0.78, 1.05, 0.78, Math.PI / 2, h2 * 3.14, 0, '#5a3a29');
                this.pushInstance('canopies', wx + 0.12, gy + 0.22, wz, 0.36, 0.20, 0.32, 0, h1, 0, '#4bb872');
              }
            } else if (b === 20) {
              // Dawn Spire: gilded ivory-marble sanctuary pillars & radiant golden blossom carpets
              if (nearFocusForGrass && h3 < 0.52) {
                const gx = wx + (h1 - 0.5) * 0.68;
                const gz = wz + (h2 - 0.5) * 0.68;
                const ggy = localSlope < 0.14 ? gy : getTerrainHeight3D(gx, gz, 'surface', W.B, W.SB, W.iceMap);
                this.pushInstance('grassBlades', gx, ggy - 0.02, gz, 1.08, 1.14, 1.08, 0, h4 * 6.28, 0, h2 > 0.5 ? '#c7d96c' : '#e8cb68');
              }
              if (!dk && h1 < 0.085) {
                const fx = wx + (h2 - 0.5) * 0.45;
                const fz = wz + (h4 - 0.5) * 0.45;
                const fgy = localSlope < 0.14 ? gy : getTerrainHeight3D(fx, fz, 'surface', W.B, W.SB, W.iceMap);
                this.pushInstance('flowers', fx, fgy + 0.02, fz, 0.92, 0.92, 0.92, 0, h4 * 6.28, 0, h3 > 0.5 ? '#ffe680' : '#ffb8d4');
              } else if (!dk && h4 > 0.955) {
                // Sunlit ivory sanctuary pillar with golden finial
                this.pushInstance('trunks', wx, gy + 0.52, wz, 0.34, 1.48, 0.34, 0, 0, 0, '#f2ead9');
                this.pushInstance('glowSpheres', wx, gy + 1.32, wz, 0.24, 0.24, 0.24, 0, 0, 0, '#ffd859');
              }
            }
          }

          if (!dk || dk === 16) continue;

          if (dk === 10) {
            let nearTown: Town | null = null;
            let bestDist = 22;
            for (const tw of W.towns) {
              if (tw.w !== 0) continue;
              const d = Math.hypot(tw.x - x, tw.y - z);
              if (d < bestDist) {
                bestDist = d;
                nearTown = tw;
              }
            }
              const archStyle: TownArchStyle =
              nearTown?.arch ??
              (b === 2 || b === 11 || b === 12
                ? 'coastal'
                : b === 6
                ? 'desert'
                : b === 7 || b === 8 || b === 17
                ? 'nordic'
                : b === 5 || b === 20
                ? 'blossom'
                : b === 9 || b === 10
                ? 'apiary'
                : b === 13 || b === 14
                ? 'volcanic'
                : 'meadow');
            const pool = this.cottagePoolsByStyle[archStyle];
            const sIdx = cottageStyleIdx[archStyle];
            if (sIdx < pool.groups.length) {
              const cot = pool.groups[sIdx];
              const rMat = pool.roofMats[sIdx];
              cottageStyleIdx[archStyle]++;
              const cgy = getTerrainHeight3D(wx + 1.5, wz, 'surface', W.B, W.SB, W.iceMap);
              cot.position.set(wx + 1.5, cgy, wz);
              // Face south (+Z) for north-side rows, or north (-Z) toward town center for south-side rows
              cot.rotation.y = nearTown && z > nearTown.y ? Math.PI : 0;
              const tName = nearTown?.n || '';
              if (tName === 'Maple Crossing') {
                const mapleRoof = [0xc94038, 0xe06c3a, 0xb8322e];
                rMat.color.setHex(mapleRoof[(x + z) % mapleRoof.length]);
              } else if (archStyle === 'volcanic') {
                const volcRoof = [0x453852, 0xd45538, 0x5c2c38];
                rMat.color.setHex(volcRoof[(x + z) % volcRoof.length]);
              } else if (archStyle === 'apiary') {
                const apiRoof = [0xe8aa35, 0x76b358, 0xd68c27];
                rMat.color.setHex(apiRoof[(x + z) % apiRoof.length]);
              } else if (archStyle === 'observatory') {
                const obsRoof = [0x584896, 0x3f5899, 0x6f5bb8];
                rMat.color.setHex(obsRoof[(x + z) % obsRoof.length]);
              } else if (archStyle === 'coastal') {
                const coastRoof = [0x3b8ec2, 0x3db3a0, 0x2f7da8];
                rMat.color.setHex(coastRoof[(x + z) % coastRoof.length]);
              } else {
                rMat.color.setHex(TOWN_ROOF_HEX[(x + z) % TOWN_ROOF_HEX.length]);
              }
              enrichVibrantColor(rMat.color, 0.22, -0.03);
              cot.scale.set(1.48, 1.88, 1.48);
              cot.visible = true;
            }
          } else if (dk === 14) {
            if (fountainIdx < this.fountainPool.length) {
              let nearTown: Town | null = null;
              let bestDist = 22;
              for (const tw of W.towns) {
                if (tw.w !== 0) continue;
                const d = Math.hypot(tw.x - x, tw.y - z);
                if (d < bestDist) {
                  bestDist = d;
                  nearTown = tw;
                }
              }
              const fn = this.fountainPool[fountainIdx++];
              fn.position.set(wx, gy, wz);
              const prosp = nearTown?.prosperity ?? 1;
              fn.scale.setScalar((prosp >= 3 ? 1.12 : prosp >= 2 ? 1.06 : 1) * 1.38);
              fn.visible = true;
              if (this.plazaLightAnchors.length < this.townPlazaLights.length) {
                this.plazaLightAnchors.push({ x: wx, y: gy + 2.8, z: wz });
              }
            }
          } else if (dk === 17) {
            // Bustling Striped Market Stall facing toward town center
            let nearTown: Town | null = null;
            let bestDist = 22;
            for (const tw of W.towns) {
              if (tw.w !== 0) continue;
              const d = Math.hypot(tw.x - x, tw.y - z);
              if (d < bestDist) {
                bestDist = d;
                nearTown = tw;
              }
            }
            const tName = nearTown?.n || '';
            const arch = nearTown?.arch ?? 'meadow';
            const variant: 'bakery' | 'produce' | 'alchemy' | 'fish' =
              arch === 'coastal' ||
              tName === 'Tidepool Haven' ||
              tName === 'Driftwood Dock' ||
              tName === 'Starfish Shallows' ||
              tName === 'Sapphire Haven'
                ? 'fish'
                : arch === 'volcanic' ||
                  arch === 'observatory' ||
                  tName === 'Mossgate' ||
                  tName === 'Petal Hollow' ||
                  tName === 'Lily Pavilion' ||
                  tName === 'Maple Crossing'
                ? h1 > 0.42
                  ? 'alchemy'
                  : 'produce'
                : arch === 'apiary' ||
                  tName === 'Willowbrook' ||
                  tName === 'Bramblebridge' ||
                  tName === 'Oasis Rest' ||
                  tName === 'Frostholm'
                ? h1 > 0.45
                  ? 'bakery'
                  : 'produce'
                : h1 > 0.5
                ? 'bakery'
                : 'produce';
            const pool = this.marketStallPools[variant];
            const sIdx = stallStyleIdx[variant];
            if (sIdx < pool.length) {
              const ms = pool[sIdx];
              stallStyleIdx[variant]++;
              ms.position.set(wx, gy, wz);
              ms.rotation.y = nearTown ? Math.atan2(nearTown.x + 0.5 - wx, nearTown.y + 0.5 - wz) : 0;
              ms.scale.set(1.34, 1.38, 1.34);
              ms.visible = true;
              if (this.plazaLightAnchors.length < this.townPlazaLights.length) {
                this.plazaLightAnchors.push({ x: wx, y: gy + 2.4, z: wz });
              }
            }
          } else if (dk === 18) {
            if (wellIdx < this.townWellPool.length) {
              const tw = this.townWellPool[wellIdx++];
              tw.position.set(wx, gy, wz);
              tw.rotation.y = h1 * 1.2;
              tw.scale.setScalar(1.38);
              tw.visible = true;
              if (this.plazaLightAnchors.length < this.townPlazaLights.length) {
                this.plazaLightAnchors.push({ x: wx, y: gy + 2.6, z: wz });
              }
            }
          } else if (dk === 19) {
            if (archIdx < this.festivalArchPool.length) {
              let nearTown: Town | null = null;
              let bestDist = 22;
              for (const tw of W.towns) {
                if (tw.w !== 0) continue;
                const d = Math.hypot(tw.x - x, tw.y - z);
                if (d < bestDist) {
                  bestDist = d;
                  nearTown = tw;
                }
              }
              const fa = this.festivalArchPool[archIdx++];
              fa.position.set(wx, gy, wz);
              fa.rotation.y = nearTown && Math.abs(x - nearTown.x) > Math.abs(z - nearTown.y) ? Math.PI / 2 : 0;
              fa.scale.set(1.54, 1.62, 1.54);
              fa.visible = true;
            }
          } else if (dk === 20) {
            if (cartIdx < this.flowerCartPool.length) {
              const fc = this.flowerCartPool[cartIdx++];
              fc.position.set(wx, gy, wz);
              fc.rotation.y = h1 * Math.PI * 2;
              fc.scale.setScalar(1.30);
              fc.visible = true;
            }
          } else if (dk === 21) {
            if (bistroIdx < this.bistroPool.length) {
              const bs = this.bistroPool[bistroIdx++];
              bs.position.set(wx, gy, wz);
              bs.rotation.y = h1 * Math.PI;
              bs.scale.setScalar(1.28);
              bs.visible = true;
            }
          } else if (dk === 22) {
            if (pierIdx < this.pierClusterPool.length) {
              const hp = this.pierClusterPool[pierIdx++];
              hp.position.set(wx, gy, wz);
              hp.rotation.y = h1 * Math.PI * 2;
              hp.scale.setScalar(1.38);
              hp.visible = true;
            }
          } else if (dk === 23) {
            if (boardIdx < this.noticeboardPool.length) {
              let nearTown: Town | null = null;
              let bestDist = 22;
              for (const tw of W.towns) {
                if (tw.w !== 0) continue;
                const d = Math.hypot(tw.x - x, tw.y - z);
                if (d < bestDist) {
                  bestDist = d;
                  nearTown = tw;
                }
              }
              const nb = this.noticeboardPool[boardIdx++];
              nb.position.set(wx, gy, wz);
              nb.rotation.y = nearTown ? Math.atan2(nearTown.x + 0.5 - wx, nearTown.y + 0.5 - wz) : 0;
              nb.scale.setScalar(1.32);
              nb.visible = true;
            }
          } else if (dk === 1) {
            // Layered scalloped bush + seasonal blossoms + soft ground contact shadow
            if (localSlope < 0.26) {
              this.pushInstance('propShadows', wx, gy + 0.03, wz, 1.05, 1, 1.05, 0, 0, 0, 0xffffff);
            }
            this.pushInstance('canopies', wx - 0.16, gy + 0.28, wz, 0.70, 0.58, 0.68, 0, h1 * 3.1, 0, wt.bushLeafDark);
            this.pushInstance('canopies', wx + 0.18, gy + 0.26, wz + 0.10, 0.60, 0.52, 0.60, 0, h2 * 3.1, 0, wt.bushLeafLight);
            this.pushInstance('canopies', wx, gy + 0.42, wz - 0.12, 0.50, 0.45, 0.50, 0, h3 * 3.1, 0, wt.bushLeafLight);
            this.pushInstance('glowSpheres', wx + 0.10, gy + 0.54, wz + 0.16, 0.26, 0.26, 0.26, 0, 0, 0, h1 > 0.5 ? wt.bushBlossoms[0] : wt.bushBlossoms[1]);
          } else if (dk === 2 || dk === 4) {
            // Tall BotW/Switch-grade Oak or Blossom/Maple Tree with multi-limb trunk & airy frond crown
            const bark = dk === 4 ? wt.blossomBark : '#6b4939';
            const shades = dk === 4 ? wt.blossomShades : wt.oakShades;
            const sMul = 1.78 + h1 * 0.72;
            const rotY = h2 * Math.PI * 2;
            if (localSlope < 0.26) {
              this.pushInstance('propShadows', wx, gy + 0.03, wz, 1.48 * sMul, 1, 1.48 * sMul, 0, 0, 0, 0xffffff);
            }
            this.pushInstance('treeTrunks', wx, gy, wz, sMul, sMul, sMul, 0, rotY, 0, bark);
            this.pushInstance('canopies', wx, gy + 1.96 * sMul, wz, 1.24 * sMul, 0.94 * sMul, 1.22 * sMul, 0, h1 * 4, 0, shades[0]);
            this.pushInstance('canopies', wx - 0.54 * sMul, gy + 1.84 * sMul, wz + 0.22 * sMul, 0.88 * sMul, 0.74 * sMul, 0.88 * sMul, 0, h2 * 4, 0, shades[1]);
            this.pushInstance('canopies', wx + 0.52 * sMul, gy + 1.80 * sMul, wz - 0.20 * sMul, 0.86 * sMul, 0.72 * sMul, 0.86 * sMul, 0, h3 * 4, 0, shades[1]);
            this.pushInstance('canopies', wx + 0.08 * sMul, gy + 2.30 * sMul, wz + 0.06 * sMul, 0.84 * sMul, 0.70 * sMul, 0.84 * sMul, 0, h1 * 2, 0, shades[2]);
            this.pushInstance('canopies', wx - 0.14 * sMul, gy + 1.94 * sMul, wz - 0.46 * sMul, 0.76 * sMul, 0.64 * sMul, 0.76 * sMul, 0, h4 * 4, 0, shades[2]);
            if (dk === 4 || h1 < 0.6) {
              const dotCol = dk === 4 ? wt.blossomPetal : wt.oakFruit[h2 > 0.5 ? 0 : 1];
              const dotSz = 0.28 + h2 * 0.08;
              this.pushInstance('glowSpheres', wx + 0.36 * sMul, gy + 1.88 * sMul, wz + 0.46 * sMul, dotSz, dotSz, dotSz, 0, 0, 0, dotCol);
              this.pushInstance('glowSpheres', wx - 0.38 * sMul, gy + 2.14 * sMul, wz + 0.28 * sMul, dotSz * 0.88, dotSz * 0.88, dotSz * 0.88, 0, 0, 0, dotCol);
            }
          } else if (dk === 7) {
            // Layered Radiating Evergreen Spruce Pine Tree (open bough frond fans + contact shadow)
            const sMul = 1.88 + h1 * 0.76;
            if (localSlope < 0.26) {
              this.pushInstance('propShadows', wx, gy + 0.03, wz, 1.32 * sMul, 1, 1.32 * sMul, 0, 0, 0, 0xffffff);
            }
            this.pushInstance('trunks', wx, gy, wz, 1.05 * sMul, 1.48 * sMul, 1.05 * sMul, 0, 0, 0, '#6b4939');
            wt.pineTiers.forEach((tier, tIdx) => {
              const tierCol = wt.snowTrim && tIdx >= 1 ? tier.cap : tier.c;
              const r = (1.24 - tIdx * 0.24) * sMul;
              this.pushInstance('pineBoughs', wx, gy + (0.48 + tIdx * 0.56) * sMul, wz, r, 1.04 * sMul, r, 0, h2 * 3 + tIdx * 0.95, 0, tierCol);
            });
          } else if (dk === 3) {
            // Woodland Domed Toadstool cluster
            this.pushInstance('trunks', wx - 0.14, gy, wz, 0.48, 0.38, 0.48, 0, 0, 0, '#fff4e4');
            this.pushInstance('toadstoolCaps', wx - 0.14, gy + 0.32, wz, 0.82, 0.82, 0.82, 0.05, h1 * 4, -0.04, '#ff6b8b');
            this.pushInstance('trunks', wx + 0.16, gy, wz + 0.1, 0.38, 0.28, 0.38, 0, 0, 0, '#fff4e4');
            this.pushInstance('toadstoolCaps', wx + 0.16, gy + 0.24, wz + 0.1, 0.62, 0.62, 0.62, -0.06, h2 * 4, 0.05, '#ff8fab');
          } else if (dk === 5) {
            // Desert Cactus + flower
            if (localSlope < 0.26) {
              this.pushInstance('propShadows', wx, gy + 0.03, wz, 0.82, 1, 0.82, 0, 0, 0, 0xffffff);
            }
            this.pushInstance('trunks', wx, gy, wz, 1.25, 1.32, 1.25, 0, 0, 0, '#4ea163');
            this.pushInstance('boxes', wx - 0.28, gy + 0.74, wz, 0.30, 0.18, 0.18, 0, 0, 0, '#4ea163');
            this.pushInstance('boxes', wx + 0.28, gy + 0.66, wz, 0.30, 0.18, 0.18, 0, 0, 0, '#4ea163');
            this.pushInstance('flowers', wx, gy + 1.16, wz, 0.92, 0.92, 0.92, 0, h1 * 4, 0, '#ff7aa8');
          } else if (dk === 6) {
            // Faceted Boulder + seasonal moss/snow cap + contact shadow
            if (localSlope < 0.26) {
              this.pushInstance('propShadows', wx, gy + 0.03, wz, 1.18, 1, 1.18, 0, 0, 0, 0xffffff);
            }
            this.pushInstance('rocks', wx, gy + 0.36, wz, 1.28, 0.98, 1.22, h1, h2 * 4, 0, '#7e7d94');
            if (h1 < 0.75) {
              this.pushInstance('canopies', wx - 0.06, gy + 0.68, wz, 0.56, 0.28, 0.50, 0, 0, 0, wt.boulderCap);
            }
          } else if (dk === 8) {
            // Conch Shell
            this.pushInstance('glowSpheres', wx, gy + 0.08, wz, 0.48, 0.32, 0.40, 0, h1 * 5, 0, '#ffd1df');
          } else if (dk === 9) {
            // Sculpted Wildflower Trio + base stem tufts
            this.pushInstance('grassBlades', wx, gy - 0.02, wz, 0.96, 0.92, 0.96, 0, h1 * 6, 0, grassDeepHex);
            this.pushInstance('flowers', wx - 0.15, gy + 0.09, wz + 0.09, 0.88, 0.88, 0.88, 0.08, h1 * 6, 0, wt.flowerPetals[0]);
            this.pushInstance('flowers', wx + 0.15, gy + 0.11, wz - 0.07, 0.86, 0.86, 0.86, -0.06, h2 * 6, 0.06, wt.flowerPetals[1]);
            this.pushInstance('flowers', wx, gy + 0.07, wz + 0.16, 0.64, 0.64, 0.64, 0, h3 * 6, 0, '#ffe475');
          } else if (dk === 11) {
            // Crafted Storybook Oak Garden Bench (seat top = gy + 0.44) with slatted oak planks, wrought-iron frame, armrests & seasonal cushion
            if (localSlope < 0.26) {
              this.pushInstance('propShadows', wx, gy + 0.03, wz, 1.44, 1, 0.88, 0, 0, 0, 0xffffff);
            }
            // Wrought-iron legs, rear backrest uprights & armrest supports
            this.pushInstance('boxes', wx - 0.64, gy + 0.20, wz + 0.19, 0.085, 0.40, 0.085, 0, 0, 0, '#463742');
            this.pushInstance('boxes', wx + 0.64, gy + 0.20, wz + 0.19, 0.085, 0.40, 0.085, 0, 0, 0, '#463742');
            this.pushInstance('boxes', wx - 0.64, gy + 0.51, wz - 0.24, 0.085, 1.02, 0.085, -0.09, 0, 0, '#463742');
            this.pushInstance('boxes', wx + 0.64, gy + 0.51, wz - 0.24, 0.085, 1.02, 0.085, -0.09, 0, 0, '#463742');
            this.pushInstance('boxes', wx - 0.64, gy + 0.55, wz + 0.17, 0.07, 0.26, 0.07, 0, 0, 0, '#463742');
            this.pushInstance('boxes', wx + 0.64, gy + 0.55, wz + 0.17, 0.07, 0.26, 0.07, 0, 0, 0, '#463742');
            // Under-seat rail & lower stretcher bar
            this.pushInstance('boxes', wx, gy + 0.34, wz + 0.01, 1.32, 0.065, 0.44, 0, 0, 0, '#7c4c30');
            this.pushInstance('boxes', wx, gy + 0.14, wz - 0.16, 1.30, 0.055, 0.055, 0, 0, 0, '#493c46');
            // Three slatted oak seat planks (exact top surface = gy + 0.44)
            this.pushInstance('boxes', wx, gy + 0.405, wz - 0.17, 1.48, 0.07, 0.16, 0, 0, 0, '#c78556');
            this.pushInstance('boxes', wx, gy + 0.405, wz + 0.01, 1.48, 0.07, 0.16, 0, 0, 0, '#cf8e5e');
            this.pushInstance('boxes', wx, gy + 0.405, wz + 0.19, 1.48, 0.07, 0.16, 0, 0, 0, '#c78556');
            // Wide flat oak armrests
            this.pushInstance('boxes', wx - 0.64, gy + 0.68, wz - 0.03, 0.125, 0.06, 0.52, 0, 0, 0, '#b06d42');
            this.pushInstance('boxes', wx + 0.64, gy + 0.68, wz - 0.03, 0.125, 0.06, 0.52, 0, 0, 0, '#b06d42');
            // Three angled slatted oak backrest planks
            this.pushInstance('boxes', wx, gy + 0.62, wz - 0.24, 1.44, 0.105, 0.055, -0.09, 0, 0, '#b8764a');
            this.pushInstance('boxes', wx, gy + 0.78, wz - 0.255, 1.44, 0.105, 0.055, -0.09, 0, 0, '#c78556');
            this.pushInstance('boxes', wx, gy + 0.94, wz - 0.27, 1.50, 0.115, 0.065, -0.09, 0, 0, '#a36540');
            // Cozy seasonal throw pillow resting against the left corner
            this.pushInstance('boxes', wx - 0.48, gy + 0.53, wz - 0.10, 0.28, 0.24, 0.11, -0.22, 0.24, 0.06, wt.flowerPetals[0] || '#f4b6c2');
          } else if (dk === 12) {
            // Carved Timber Waypost Sign with stone plinth, post & gabled sign board
            this.pushInstance('rocks', wx, gy + 0.08, wz, 0.34, 0.16, 0.34, 0, 0, 0, '#9e97a8');
            this.pushInstance('trunks', wx, gy, wz, 0.72, 0.88, 0.72, 0, 0, 0, '#6b4734');
            this.pushInstance('boxes', wx + 0.10, gy + 0.86, wz, 0.88, 0.36, 0.11, 0, 0, 0, '#ebbf86');
            this.pushInstance('boxes', wx, gy + 1.08, wz, 0.30, 0.08, 0.30, 0, 0, 0, '#78513c');
          } else if (dk === 13) {
            // Ornate Wrought-Iron Street Lantern with stone pedestal, scrolled bracket & warm lantern hood
            if (localSlope < 0.26) {
              this.pushInstance('propShadows', wx, gy + 0.03, wz, 0.70, 1, 0.70, 0, 0, 0, 0xffffff);
            }
            this.pushInstance('rocks', wx, gy + 0.13, wz, 0.36, 0.26, 0.36, 0, 0, 0, '#857d94');
            this.pushInstance('boxes', wx, gy + 0.96, wz, 0.13, 1.84, 0.13, 0, 0, 0, '#362e45');
            this.pushInstance('boxes', wx + 0.17, gy + 1.84, wz, 0.36, 0.08, 0.09, 0, 0, 0, '#362e45');
            this.pushInstance('streetLampGlobes', wx + 0.31, gy + 1.68, wz, 0.44, 0.54, 0.44, 0, 0, 0, '#ffe57f');
            this.pushInstance('cones', wx + 0.31, gy + 1.85, wz, 0.32, 0.20, 0.32, 0, 0, 0, '#362e45');
            this.streetLampAnchors.push({ x: wx + 0.31, y: gy + 1.85, z: wz });
          }
        }
      }

      // Outer Horizon Forest Ring (continuous forested ridges beyond propRadius so the world has zero diorama edge)
      const horizonRadius = this.isMobileMode || W.lowQuality ? 52 : 76;
      const hMinX = Math.max(4, centerTx - horizonRadius);
      const hMaxX = Math.min(N - 5, centerTx + horizonRadius);
      const hMinZ = Math.max(4, centerTz - horizonRadius);
      const hMaxZ = Math.min(N - 5, centerTz + horizonRadius);
      for (let z = hMinZ; z <= hMaxZ; z += 2) {
        const insidePropZ = z >= minZ && z <= maxZ;
        for (let x = hMinX; x <= hMaxX; x += 2) {
          if (insidePropZ && x >= minX && x <= maxX) continue;
          const idx = z * N + x;
          const b = W.B[idx];
          if (b < 3 || W.TW[idx] !== 0) continue;
          const dk = W.DK[idx];
          const h1 = hash(x, z, 671);
          const isForestTile =
            dk === 2 ||
            dk === 4 ||
            dk === 7 ||
            ((b === 4 || b === 18 || b === 19) && h1 < 0.26) ||
            ((b === 3 || b === 5 || b === 8 || b === 9 || b === 10 || b === 15 || b === 16 || b === 17 || b === 20) && h1 < 0.085);
          if (!isForestTile) continue;
          const wx = x + 0.5;
          const wz = z + 0.5;
          const gy = getTerrainHeight3D(wx, wz, 'surface', W.B, W.SB, W.iceMap);
          const h2 = hash(x, z, 672);
          const sMul = 1.65 + h2 * 0.75;
          const treeCol =
            dk === 4 || ((b === 5 || b === 20) && h1 < 0.14)
              ? wt.blossomShades[0]
              : b === 9 || b === 10
              ? '#c9a838'
              : b === 15 || b === 16
              ? '#2e7d6c'
              : b === 17
              ? '#78b8d6'
              : b === 18 || b === 19
              ? '#2f8254'
              : dk === 7 || b === 8
              ? wt.pineTiers[0].c
              : wt.oakShades[0];
          this.pushInstance('distantTrees', wx, gy - 0.12, wz, sMul, sMul * (1.0 + h1 * 0.22), sMul, 0, h2 * 6.28, 0, treeCol);
        }
      }
    } else if (layer === 'sky') {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const idx = z * N + x;
          const sb = W.SB[idx];
          const sd = W.SD[idx];
          const wx = x + 0.5;
          const wz = z + 0.5;
          const gy = getTerrainHeight3D(wx, wz, 'sky', W.B, W.SB, W.iceMap);
          const h1 = hash(x, z, 651);
          const h2 = hash(x, z, 652);

          if (!sd && sb === 1 && h1 < 0.45) {
            this.pushInstance('grassBlades', wx + (h2 - 0.5) * 0.6, gy - 0.02, wz + (h1 - 0.5) * 0.6, 1.12, 1.14, 1.12, 0, h2 * 6, 0, h2 > 0.6 ? '#ffb8d9' : '#85e8b2');
          } else if (!sd && sb === 4 && h1 < 0.12) {
            this.pushInstance('cones', wx, gy, wz, 0.24, 0.66, 0.24, 0.1, h2 * 4, 0, '#ffe478');
          }

          if (!sd) continue;
          if (sd === 1) {
            const skyS = 1.64 + h1 * 0.42;
            this.pushInstance('treeTrunks', wx, gy, wz, skyS * 0.88, skyS * 0.88, skyS * 0.88, 0, h1 * 6, 0, '#c49b8f');
            this.pushInstance('canopies', wx, gy + 1.82 * skyS, wz, 1.15 * skyS, 0.94 * skyS, 1.15 * skyS, 0, x, 0, '#ffbbd6');
            this.pushInstance('canopies', wx + 0.42 * skyS, gy + 2.02 * skyS, wz - 0.14 * skyS, 0.80 * skyS, 0.68 * skyS, 0.80 * skyS, 0, z, 0, '#ffe0ed');
            this.pushInstance('canopies', wx - 0.40 * skyS, gy + 1.96 * skyS, wz + 0.18 * skyS, 0.76 * skyS, 0.64 * skyS, 0.76 * skyS, 0, h2 * 4, 0, '#ffd4e6');
          } else if (sd === 2) {
            this.pushInstance('boxes', wx, gy + 0.55, wz, 0.12, 1.1, 0.12, 0, 0, 0, '#ffd23f');
            this.pushInstance('glowSpheres', wx, gy + 1.12, wz, 0.48, 0.48, 0.48, 0, 0, 0, '#fff1a6');
          } else if (sd === 3) {
            this.pushInstance('glowSpheres', wx, gy + 0.65, wz, 0.44, 0.44, 0.44, 0, 0, 0, '#ffe585');
          } else if (sd === 9) {
            // Cirrus Castle Pearly Turret with stone plinth, gold collar & spire finial
            this.pushInstance('boxes', wx, gy + 0.12, wz, 0.86, 0.24, 0.86, 0, 0, 0, '#dbd4e8');
            this.pushInstance('boxes', wx, gy + 0.76, wz, 0.68, 1.18, 0.68, 0, 0, 0, '#fcfaff');
            this.pushInstance('cones', wx, gy + 1.34, wz, 0.84, 0.88, 0.84, 0, 0, 0, (x + z) % 2 === 0 ? '#7cb0ff' : '#ff8fb8');
            this.pushInstance('glowSpheres', wx, gy + 2.24, wz, 0.26, 0.26, 0.26, 0, 0, 0, '#ffd23f');
          }
        }
      }
    } else if (layer === 'dive') {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const idx = z * N + x;
          const ud = W.UD[idx];
          const b = W.B[idx];
          const wx = x + 0.5;
          const wz = z + 0.5;
          const gy = getTerrainHeight3D(wx, wz, 'dive', W.B, W.SB, W.iceMap);
          const h1 = hash(x, z, 701);
          const h2 = hash(x, z, 702);

          // Swaying underwater seagrass tufts & seafloor pebbles
          if ((!ud || ud === 6) && h1 < (b === 1 ? 0.34 : 0.18)) {
            this.pushInstance('grassBlades', wx + (h2 - 0.5) * 0.6, gy - 0.02, wz + (h1 - 0.5) * 0.6, 0.9, 1.15, 0.9, 0, h2 * 6, 0, h2 > 0.5 ? '#20b58a' : '#32d49a');
          } else if (!ud && h2 < 0.09) {
            this.pushInstance('rocks', wx, gy + 0.03, wz, 0.3, 0.15, 0.26, 0, h1 * 4, 0, '#6a9ab0');
          }

          if (!ud || ud === 6) continue;
          if (ud === 1) {
            // Lush Swaying Emerald & Jade Kelp Blades (animated by ocean current shader!)
            const kH = 0.9 + h1 * 0.5;
            this.pushInstance('seaFlora', wx - 0.13, gy, wz, 0.34, kH * 1.18, 0.18, 0.06, h1 * 2, 0.1, '#149663');
            this.pushInstance('seaFlora', wx + 0.13, gy, wz + 0.08, 0.3, kH * 0.98, 0.16, -0.05, h2 * 2, -0.1, '#23ba7f');
            this.pushInstance('seaFlora', wx, gy, wz - 0.1, 0.24, kH * 0.84, 0.14, 0.04, h1 * 3.1, 0.05, '#38d493');
          } else if (ud === 2) {
            // Saturated Branching Staghorn & Fan Coral Clusters
            const cCols = ['#f04278', '#f27529', '#8e4ff0', '#16bfa0', '#e83d5d'];
            const cc = cCols[Math.floor(h1 * cCols.length) % cCols.length];
            const sc = 0.85 + h2 * 0.4;
            this.pushInstance('cones', wx, gy, wz, 0.34 * sc, 0.98 * sc, 0.34 * sc, 0.08, h1 * 4, 0.12, cc);
            this.pushInstance('cones', wx - 0.19, gy + 0.04, wz + 0.1, 0.28 * sc, 0.78 * sc, 0.28 * sc, -0.14, h2 * 4, 0.38, cc);
            this.pushInstance('cones', wx + 0.19, gy + 0.04, wz - 0.08, 0.26 * sc, 0.72 * sc, 0.26 * sc, 0.12, h1 * 3, -0.36, cc);
            this.pushInstance('canopies', wx, gy + 0.76 * sc, wz, 0.28 * sc, 0.28 * sc, 0.28 * sc, 0, 0, 0, cc);
          } else if (ud === 3) {
            // Jewel-Toned Magenta/Orchid Sea Anemone Crown (swaying tendrils in current!)
            const tentCol = h1 > 0.5 ? '#d636e0' : '#9647eb';
            for (let k = 0; k < 4; k++) {
              const ang = (k / 4) * Math.PI * 2 + h1 * 2;
              this.pushInstance('seaFlora', wx + Math.cos(ang) * 0.12, gy + 0.02, wz + Math.sin(ang) * 0.12, 0.24, 0.62, 0.24, Math.sin(ang) * 0.34, ang, -Math.cos(ang) * 0.34, tentCol);
            }
            this.pushInstance('glowSpheres', wx, gy + 0.28, wz, 0.34, 0.3, 0.34, 0, 0, 0, '#4cf0ff');
          } else if (ud === 4) {
            // Rich Rose-Plum Giant Clam Shell + Crisp Gleaming Pearl
            this.pushInstance('boxes', wx, gy + 0.06, wz, 0.62, 0.13, 0.52, 0.08, h1 * 2, 0, '#b54d7e');
            this.pushInstance('boxes', wx, gy + 0.28, wz - 0.22, 0.6, 0.13, 0.48, -0.78, h1 * 2, 0, '#8a3460');
            this.pushInstance('glowSpheres', wx, gy + 0.2, wz + 0.02, 0.3, 0.3, 0.3, 0, 0, 0, '#fff7fc');
          } else if (ud === 5) {
            if (domeIdx < this.bubbleDomePool.length) {
              const dm = this.bubbleDomePool[domeIdx++];
              const dgy = getTerrainHeight3D(wx + 1.0, wz - 0.3, 'dive', W.B, W.SB, W.iceMap);
              dm.position.set(wx + 1.0, dgy, wz - 0.3);
              dm.visible = true;
            }
          } else if (ud === 7) {
            // Aqua Sea-Lantern Stalk
            this.pushInstance('trunks', wx, gy, wz, 0.36, 0.68, 0.36, 0.12, 0, 0.1, '#1a6f82');
            this.pushInstance('glowSpheres', wx + 0.08, gy + 0.66, wz + 0.06, 0.48, 0.48, 0.48, 0, 0, 0, '#54fce8');
          }
        }
      }
    } else if (layer === 'glowdeep') {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const cell = getGlowdeepCell(x, z);
          const h1 = hash(x, z, 731);
          const h2 = hash(x, z, 732);
          const h3 = hash(x, z, 733);
          const wx = x + 0.5;
          const wz = z + 0.5;
          const gy = getTerrainHeight3D(wx, wz, 'glowdeep', W.B, W.SB, W.iceMap);
          const nearCanal =
            cell !== 'canal' &&
            cell !== 'wall' &&
            ((z < N - 1 && getGlowdeepCell(x, z + 1) === 'canal') ||
              (z > 0 && getGlowdeepCell(x, z - 1) === 'canal') ||
              (x < N - 1 && getGlowdeepCell(x + 1, z) === 'canal') ||
              (x > 0 && getGlowdeepCell(x - 1, z) === 'canal'));

          if (nearCanal && h1 < 0.095) {
            // Timber & glowing cyan canal wharf lantern bollard
            this.pushInstance('boxes', wx, gy + 0.38, wz, 0.14, 0.76, 0.14, 0, h2 * 3, 0, '#784c35');
            this.pushInstance('glowSpheres', wx, gy + 0.84, wz, 0.34, 0.34, 0.34, 0, 0, 0, '#52f2e0');
          } else if (cell === 'glowcap' && h1 < 0.62) {
            const isMint = h2 > 0.38;
            const capCol = isMint ? '#5af7c2' : '#c47dff';
            const stemH = 0.36 + h3 * 0.3;
            this.pushInstance('trunks', wx, gy, wz, 0.48, stemH, 0.48, 0.06, 0, -0.05, '#e6e2ff');
            this.pushInstance('toadstoolCaps', wx, gy + stemH - 0.01, wz, 0.92 + h2 * 0.28, 0.9 + h2 * 0.24, 0.92 + h2 * 0.28, 0, h1 * 4, 0, capCol);
            if (h3 > 0.42) {
              this.pushInstance('trunks', wx + 0.2, gy, wz + 0.14, 0.28, stemH * 0.58, 0.28, -0.1, 0, 0.15, '#e6e2ff');
              this.pushInstance('toadstoolCaps', wx + 0.22, gy + stemH * 0.52, wz + 0.14, 0.54, 0.54, 0.54, 0.08, h2 * 4, 0, isMint ? '#c47dff' : '#5af7c2');
            }
          } else if (cell === 'roots' && h1 < 0.38) {
            this.pushInstance('grassBlades', wx, gy - 0.02, wz, 0.95, 1.08, 0.95, 0, h2 * 6, 0, '#72f0b8');
            if (h3 < 0.26) {
              this.pushInstance('trunks', wx, gy, wz, 0.48, 0.62, 0.48, 0.24, h1 * 4, 0.18, '#7d4f32');
              this.pushInstance('glowSpheres', wx + 0.12, gy + 0.54, wz + 0.08, 0.22, 0.22, 0.22, 0, 0, 0, '#ffd86b');
            }
          } else if (cell === 'cinder' && h1 < 0.28) {
            this.pushInstance('cones', wx, gy, wz, 0.28, 0.65 + h3 * 0.28, 0.28, 0.14, h2 * 4, -0.1, h2 > 0.5 ? '#ff7b4d' : '#ff648c');
            if (h2 > 0.48) {
              this.pushInstance('glowSpheres', wx + 0.14, gy + 0.12, wz - 0.1, 0.32, 0.18, 0.32, 0, 0, 0, '#ff9860');
            }
            if (h3 < 0.25) {
              this.pushInstance('rocks', wx - 0.15, gy + 0.16, wz + 0.12, 0.65, 0.45, 0.6, h1, h2 * 4, 0, '#44263b');
            }
          } else if (cell === 'chamber') {
            if (h1 < 0.16) {
              this.pushInstance('grassBlades', wx + (h2 - 0.5) * 0.4, gy - 0.02, wz + (h3 - 0.5) * 0.4, 0.9, 0.95, 0.9, 0, h2 * 6, 0, h3 > 0.5 ? '#50e8b8' : '#967dff');
            } else if (h1 < 0.22) {
              this.pushInstance('cones', wx, gy, wz, 0.22, 0.56 + h3 * 0.3, 0.22, 0.1, h2 * 5, -0.08, h2 > 0.5 ? '#8f6bff' : '#52f2e0');
            } else if (h1 < 0.255) {
              this.pushInstance('trunks', wx, gy, wz, 0.3, 0.26, 0.3, 0, 0, 0, '#e6e2ff');
              this.pushInstance('toadstoolCaps', wx, gy + 0.24, wz, 0.62, 0.62, 0.62, 0, h2 * 4, 0, h2 > 0.5 ? '#64f5c1' : '#c684ff');
            }
          } else if (cell === 'wall') {
            const onEdge =
              (z < N - 1 && getGlowdeepCell(x, z + 1) !== 'wall') ||
              (x < N - 1 && getGlowdeepCell(x + 1, z) !== 'wall') ||
              (x > 0 && getGlowdeepCell(x - 1, z) !== 'wall');
            if (onEdge && h1 < 0.54) {
              const cCol = h2 > 0.5 ? '#9b6bff' : '#58f2d4';
              this.pushInstance('cones', wx, gy - 0.05, wz, 0.42, 1.0 + h3 * 0.48, 0.42, 0.12, h1 * 5, -0.1, cCol);
              this.pushInstance('cones', wx + 0.18, gy - 0.08, wz + 0.14, 0.24, 0.66, 0.24, -0.22, h2 * 4, 0.25, cCol);
            }
          }
        }
      }
    } else if (layer === 'moonroad') {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const cell = getMoonRoadCell(x, z);
          if (cell === 'void') continue;
          const h1 = hash(x, z, 741);
          const h2 = hash(x, z, 742);
          const h3 = hash(x, z, 743);
          const wx = x + 0.5;
          const wz = z + 0.5;
          const gy = getTerrainHeight3D(wx, wz, 'moonroad', W.B, W.SB, W.iceMap);

          if (cell === 'road' && h1 < 0.055) {
            this.pushInstance('boxes', wx, gy + 0.34, wz, 0.11, 0.64, 0.11, 0, 0, 0, '#e5d4ff');
            this.pushInstance('glowSpheres', wx, gy + 0.76, wz, 0.42, 0.42, 0.42, 0, 0, 0, '#ffd23f');
          } else if (cell === 'platform') {
            const onEdge =
              (z < N - 1 && getMoonRoadCell(x, z + 1) !== 'platform') ||
              (x < N - 1 && getMoonRoadCell(x + 1, z) !== 'platform') ||
              (x > 0 && getMoonRoadCell(x - 1, z) !== 'platform');
            if (onEdge && h1 < 0.14) {
              // Marble balustrade post & golden star-lantern finial around plazas
              this.pushInstance('boxes', wx, gy + 0.28, wz, 0.16, 0.56, 0.16, 0, 0, 0, '#f3ecff');
              this.pushInstance('glowSpheres', wx, gy + 0.66, wz, 0.32, 0.32, 0.32, 0, 0, 0, '#ffd23f');
            } else if (onEdge && h1 < 0.21) {
              // Silver-barked Moon-Blossom Tree framing constellation plazas
              const sMul = 1.58 + h2 * 0.45;
              this.pushInstance('treeTrunks', wx, gy, wz, sMul, sMul, sMul, 0, h3 * 6, 0, '#a696c4');
              this.pushInstance('canopies', wx, gy + 1.84 * sMul, wz, 1.08 * sMul, 0.86 * sMul, 1.08 * sMul, 0, h1 * 4, 0, '#d6b4ff');
              this.pushInstance('canopies', wx + 0.38 * sMul, gy + 1.98 * sMul, wz - 0.16 * sMul, 0.76 * sMul, 0.64 * sMul, 0.76 * sMul, 0, h2 * 4, 0, '#ffcae4');
              this.pushInstance('glowSpheres', wx - 0.26 * sMul, gy + 1.92 * sMul, wz + 0.3 * sMul, 0.28, 0.28, 0.28, 0, 0, 0, '#ffe888');
            } else if (h2 < 0.08) {
              this.pushInstance('cones', wx + (h1 - 0.5) * 0.5, gy, wz + (h2 - 0.5) * 0.5, 0.20, 0.56, 0.20, 0.08, h1 * 4, 0, '#c6a6ff');
            }
          } else if (cell === 'road' && h2 < 0.085) {
            this.pushInstance('cones', wx + (h1 - 0.5) * 0.55, gy, wz + (h2 - 0.5) * 0.55, 0.20, 0.54, 0.20, 0.1, h1 * 4, 0, '#c6a6ff');
          } else if (cell === 'silence' && h1 < 0.1) {
            this.pushInstance('cones', wx, gy, wz, 0.24, 0.82 + h2 * 0.42, 0.24, 0.06, h3 * 4, 0, '#7882a6');
          } else if (cell === 'nebula') {
            if (h1 < 0.016) {
              // Scattered celestial blossom trees rooted in glowing aurora clouds
              const sMul = 1.54 + h3 * 0.45;
              this.pushInstance('treeTrunks', wx, gy, wz, sMul, sMul, sMul, 0, h2 * 6, 0, '#9684bd');
              this.pushInstance('canopies', wx, gy + 1.82 * sMul, wz, 1.04 * sMul, 0.84 * sMul, 1.04 * sMul, 0, h1 * 5, 0, h2 > 0.5 ? '#c8a6ff' : '#f2b8e4');
              this.pushInstance('glowSpheres', wx + 0.24 * sMul, gy + 1.94 * sMul, wz + 0.22 * sMul, 0.26, 0.26, 0.26, 0, 0, 0, '#ffd87a');
            } else if (h1 < 0.058) {
              this.pushInstance('flowers', wx + (h2 - 0.5) * 0.5, gy + 0.06, wz + (h1 - 0.5) * 0.5, 0.76, 0.76, 0.76, 0, h2 * 6, 0, h2 > 0.5 ? '#c49bff' : '#ffd87a');
            } else if (h3 < 0.04) {
              this.pushInstance('grassBlades', wx, gy - 0.02, wz, 1.12, 1.18, 1.12, 0, h2 * 6, 0, '#a67dff');
            }
          }
        }
      }
    }

    for (const k of ['trunks', 'treeTrunks', 'canopies', 'pineBoughs', 'distantTrees', 'cones', 'seaFlora', 'rocks', 'boxes', 'glowSpheres', 'toadstoolCaps', 'flowers', 'ice', 'grassBlades', 'lilyPads', 'streetLampGlobes', 'propShadows']) {
      const b = this.batches[k];
      b.mesh.count = b.count;
      if (b.count > 0) {
        b.mesh.instanceMatrix.needsUpdate = true;
        if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateAnimatedCollectiblesAndFish(
    centerTx: number,
    centerTz: number,
    layer: WorldLayer3D,
    W: World3DSyncState,
    propRadius: number
  ): void {
    const t = W.time;
    const starBatch = this.batches.stars;
    const ringBatch = this.batches.skyRings;
    const fishBatch = this.batches.fish;
    const fishTailBatch = this.batches.fishTails;
    starBatch.count = 0;
    ringBatch.count = 0;
    fishBatch.count = 0;
    fishTailBatch.count = 0;

    const addStarItem = (x2d: number, y2d: number, colorHex: string | number, scale = 1) => {
      const tx = x2d / T;
      const tz = y2d / T;
      if (Math.abs(tx - centerTx) > propRadius || Math.abs(tz - centerTz) > propRadius) return;
      const gy = getActorGroundY3D(x2d, y2d, layer, W.B, W.SB, W.iceMap);
      const bob = Math.sin(t * 3 + x2d) * 0.12;
      this.pushInstance('stars', tx, gy + 0.45 + bob, tz, scale, scale, scale, 0, t * 1.9 + x2d * 0.1, 0, colorHex);
    };

    if (layer === 'surface') {
      for (const s of W.stars) {
        if (!s.got) addStarItem(s.x, s.y, '#ffd23f', 1.0);
      }
      for (const qi of W.questItems) {
        if (!qi.got && qi.w === 0) {
          const isNectar = qi.q.it.toLowerCase().includes('nectar');
          addStarItem(qi.x, qi.y, isNectar ? '#ff8fb8' : '#7de0ff', 1.15);
        }
      }
      // Surface shallow-water koi & coastal silverfish schooling beneath crystal waters (reacts gently to waders)
      const shallowCols = ['#ff8559', '#ffd257', '#ff6fa3', '#73e8ff', '#fff0d6'];
      const pTxSurf = W.player.x / T;
      const pTzSurf = W.player.y / T;
      for (let i = 0; i < 20; i++) {
        const anchorTx = Math.floor(centerTx / 8) * 8 + (hash(i, 1, 781) - 0.5) * 28;
        const anchorTz = Math.floor(centerTz / 8) * 8 + (hash(i, 2, 782) - 0.5) * 28;
        if (Math.abs(anchorTx - centerTx) > propRadius || Math.abs(anchorTz - centerTz) > propRadius) continue;
        const spd = 0.65 + hash(i, 3, 783) * 0.55;
        const ang = t * spd + i * 2.1;
        const rad = 1.15 + hash(i, 4, 784) * 1.4;
        let px = anchorTx + Math.cos(ang) * rad;
        let pz = anchorTz + Math.sin(ang * 1.25) * rad * 0.65;
        let vx = -Math.sin(ang) * rad;
        let vz = 1.25 * Math.cos(ang * 1.25) * rad * 0.65;
        const pdx = px - pTxSurf;
        const pdz = pz - pTzSurf;
        const pDist = Math.hypot(pdx, pdz);
        let dartBoost = 0;
        if (pDist < 3.2) {
          dartBoost = (3.2 - pDist) / 3.2;
          const safeD = Math.max(0.15, pDist);
          px += (pdx / safeD) * dartBoost * 1.1;
          pz += (pdz / safeD) * dartBoost * 1.1;
          vx += (pdx / safeD) * dartBoost * 1.6;
          vz += (pdz / safeD) * dartBoost * 1.6;
        }
        const ix = Math.max(0, Math.min(N - 1, Math.floor(px)));
        const iz = Math.max(0, Math.min(N - 1, Math.floor(pz)));
        if (W.B[iz * N + ix] >= 2) continue;
        const bedY = getTerrainHeight3D(px, pz, 'surface', W.B, W.SB, W.iceMap);
        if (bedY > -0.14) continue;
        const yaw = Math.atan2(vx, vz);
        const sc = 0.58 + (i % 3) * 0.14;
        const swimY = Math.max(bedY + 0.11, -0.22 + Math.sin(t * 1.8 + i) * 0.04);
        const bodySway = Math.sin(t * (10 + dartBoost * 8) + i) * (0.12 + dartBoost * 0.06);
        const tailWag = Math.sin(t * (12 + dartBoost * 9) + i) * (0.44 + dartBoost * 0.22);
        const fc = shallowCols[i % shallowCols.length];
        this.pushInstanceDirected('fish', px, swimY, pz, sc, sc, sc, 0, yaw + bodySway, Math.sin(ang) * 0.15, fc);
        this.pushInstanceDirected(
          'fishTails',
          px - Math.sin(yaw + bodySway) * 0.3 * sc,
          swimY,
          pz - Math.cos(yaw + bodySway) * 0.3 * sc,
          sc,
          sc,
          sc,
          0,
          yaw + tailWag,
          Math.sin(ang) * 0.15,
          fc
        );
      }
    } else if (layer === 'dive') {
      for (const p of W.pearls) {
        if (!p.got) addStarItem(p.x, p.y, '#fff4fe', 1.08);
      }
      const lowMode = Boolean(W.lowQuality || this.isMobileMode || this.isSoftwareGl);
      const schoolSize = lowMode ? 2 : 3;
      const pTx = W.player.x / T;
      const pTz = W.player.y / T;
      const hasDivePlayer = Boolean(W.player.dive && !W.player.house);

      for (let i = 0; i < W.fish.length && fishBatch.count < fishBatch.max - schoolSize; i++) {
        const f = W.fish[i];
        const homeTx = f.hx / T;
        const homeTz = f.hy / T;
        if (Math.abs(homeTx - centerTx) > propRadius || Math.abs(homeTz - centerTz) > propRadius) continue;

        for (let m = 0; m < schoolSize; m++) {
          evaluateReefFishPose(f, i, m, t, W.UD, pTx, pTz, hasDivePlayer, _fishPoseScratch);
          const px = _fishPoseScratch.tx;
          const pz = _fishPoseScratch.tz;
          const fishFloor = getTerrainHeight3D(px, pz, 'dive', W.B, W.SB, W.iceMap);
          let slopePitch = 0;
          if (!lowMode && Math.abs(px - centerTx) <= 16 && Math.abs(pz - centerTz) <= 16) {
            const vMag = Math.max(0.05, Math.hypot(_fishPoseScratch.vx, _fishPoseScratch.vz));
            const aheadX = Math.max(0.5, Math.min(N - 0.5, px + (_fishPoseScratch.vx / vMag) * 0.48));
            const aheadZ = Math.max(0.5, Math.min(N - 0.5, pz + (_fishPoseScratch.vz / vMag) * 0.48));
            const floorAhead = getTerrainHeight3D(aheadX, aheadZ, 'dive', W.B, W.SB, W.iceMap);
            slopePitch = Math.max(-0.42, Math.min(0.42, -Math.atan2(floorAhead - fishFloor, 0.48) * 0.55));
          }
          const finalPitch = Math.max(-0.48, Math.min(0.48, _fishPoseScratch.pitch + slopePitch));

          const swimY = fishFloor + _fishPoseScratch.liftY;
          const sc = (0.78 + f.s * 0.26) * _fishPoseScratch.scaleMul;
          const bodySway = Math.sin(t * (_fishPoseScratch.tailFreq * 0.85) + i + m * 0.6) * _fishPoseScratch.bodySwayAmp;
          const tailWag = Math.sin(t * _fishPoseScratch.tailFreq + i + m * 0.6) * _fishPoseScratch.tailAmp;
          const headYaw = _fishPoseScratch.yaw + bodySway;

          this.pushInstanceDirected(
            'fish',
            px,
            swimY,
            pz,
            sc,
            sc,
            sc,
            finalPitch,
            headYaw,
            _fishPoseScratch.roll,
            f.c
          );
          this.pushInstanceDirected(
            'fishTails',
            px - Math.sin(headYaw) * 0.31 * sc,
            swimY + Math.sin(finalPitch) * 0.26 * sc,
            pz - Math.cos(headYaw) * 0.31 * sc,
            sc,
            sc,
            sc,
            finalPitch,
            _fishPoseScratch.yaw + tailWag,
            _fishPoseScratch.roll,
            f.c
          );
        }
      }
    } else if (layer === 'sky') {
      for (const f of W.feathers) {
        if (!f.got) addStarItem(f.x, f.y, '#fff7c2', 0.95);
      }
      const rCols = ['#ff7aa8', '#ffd23f', '#7bd88f', '#7de0ff', '#b48cff'];
      W.rings.forEach((r, idx) => {
        if (r.got) return;
        const tx = r.x / T;
        const tz = r.y / T;
        if (Math.abs(tx - centerTx) > propRadius || Math.abs(tz - centerTz) > propRadius) return;
        const bob = Math.sin(t * 2.5 + idx) * 0.14;
        this.pushInstance('skyRings', tx, 1.05 + bob, tz, 1, 1, 1, 0, t * 1.1 + idx, 0, rCols[idx % rCols.length]);
      });
    } else if (layer === 'glowdeep') {
      for (const gs of W.glowSpores) {
        if (!gs.got) addStarItem(gs.x, gs.y, '#64f5c1', 0.95);
      }
    } else if (layer === 'moonroad') {
      for (const mn of W.moonNotes) {
        if (!mn.got) addStarItem(mn.x, mn.y, '#ffd23f', 1.05);
      }
    }

    for (const k of ['stars', 'skyRings', 'fish', 'fishTails']) {
      const b = this.batches[k];
      b.mesh.count = b.count;
      if (b.count > 0) {
        b.mesh.instanceMatrix.needsUpdate = true;
        if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private syncDayNightScratch(t: number, nightCycleEnabled: boolean, layer: WorldLayer3D): void {
    let nightFactor = 0;
    let sunsetFactor = 0;
    if (nightCycleEnabled && (layer === 'surface' || layer === 'house')) {
      const phase = (t % 420) / 420;
      if (phase > 0.42 && phase < 0.56) {
        sunsetFactor = Math.sin(((phase - 0.42) / 0.14) * Math.PI);
      } else if (phase >= 0.56 && phase < 0.86) {
        nightFactor = Math.min(1, Math.sin(((phase - 0.56) / 0.3) * Math.PI) * 1.25);
      } else if (phase >= 0.86) {
        sunsetFactor = Math.sin(((phase - 0.86) / 0.14) * Math.PI) * 0.6;
      }
    }
    this.houseDaylightScratch.sunsetFactor = sunsetFactor;
    this.houseDaylightScratch.nightFactor = nightFactor;
  }

  private updateAtmosphereAndWeather(
    layer: WorldLayer3D,
    W: World3DSyncState,
    focusX: number,
    focusY: number,
    focusZ: number
  ): void {
    const t = W.time;
    const season = W.season || 'spring';
    const wt = SEASON_THEMES[season].world;

    // 7-minute Day / Golden Hour / Starlight cycle
    this.syncDayNightScratch(t, W.nightCycleEnabled, layer);
    const sunsetFactor = this.houseDaylightScratch.sunsetFactor;
    const nightFactor = this.houseDaylightScratch.nightFactor;

    // Scroll procedural caustics / ocean shimmer UV smoothly
    this.causticTex.offset.x = (t * 0.024) % 1;
    this.causticTex.offset.y = (t * 0.017) % 1;

    // Keep sky dome centered on camera focus so horizon/clouds/stars never clip
    this.skyDomeMesh.position.set(focusX, 0, focusZ);
    this.shaderUniforms.uNightFactor.value = nightFactor;
    this.shaderUniforms.uSunsetFactor.value = sunsetFactor;
    this.shaderUniforms.uWeatherMode.value =
      W.weatherId === 'drizzle'
        ? 1
        : W.weatherId === 'snowy'
        ? 2
        : W.weatherId === 'stardust'
        ? 3
        : W.weatherId === 'aurora'
        ? 4
        : 0;

    // Realm Sky, Fog & Lighting (zero-GC in-place updates — vibrant pipeline always active)
    if (layer === 'house') {
      _col.set('#3d93eb');
      _col2.set('#89d0ff');
      if (W.weatherId === 'drizzle') {
        _col.lerp(_col3.set('#5a7a9e'), 0.45);
        _col2.lerp(_col4.set('#8ea9c4'), 0.45);
      } else if (W.weatherId === 'snowy') {
        _col.lerp(_col3.set('#8fb8db'), 0.45);
        _col2.lerp(_col4.set('#d9ecfa'), 0.45);
      } else if (W.weatherId === 'stardust') {
        _col.lerp(_col3.set('#24174a'), 0.65);
        _col2.lerp(_col4.set('#5c3e8c'), 0.55);
      } else if (W.weatherId === 'aurora') {
        _col.lerp(_col3.set('#13354a'), 0.6);
        _col2.lerp(_col4.set('#2c6b78'), 0.55);
      }
      if (sunsetFactor > 0.01) {
        _col.lerp(_col3.set('#70509c'), sunsetFactor * 0.55);
        _col2.lerp(_col4.set('#ff9d6e'), sunsetFactor * 0.78);
      }
      if (nightFactor > 0.01) {
        _col.lerp(_col3.set('#0c0b24'), nightFactor * 0.88);
        _col2.lerp(_col4.set('#1d204a'), nightFactor * 0.82);
      }

      this.bgColor.copy(_col2);
      this.fog.color.copy(_col2);
      this.fog.density = 0.0018;
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.06, 1.03, nightFactor);
      this.scene.environmentIntensity = THREE.MathUtils.lerp(0.60, 0.36, nightFactor);
      this.shaderUniforms.uSkyZenith.value.copy(_col);
      this.shaderUniforms.uSkyHorizon.value.copy(_col2);
      this.shaderUniforms.uSkyBottom.value.set('#96d4a0').lerp(_col3.set('#182138'), nightFactor * 0.78);
      this.shaderUniforms.uSunColor.value.set('#fff3c4');
      if (sunsetFactor > 0.01) this.shaderUniforms.uSunColor.value.lerp(_col3.set('#ff9e58'), sunsetFactor * 0.68);
      if (nightFactor > 0.01) this.shaderUniforms.uSunColor.value.lerp(_col3.set('#a8c2ff'), nightFactor * 0.75);

      this.sunLight.color.set('#fff5de');
      if (sunsetFactor > 0.01) this.sunLight.color.lerp(_col3.set('#ff9e5a'), sunsetFactor * 0.68);
      if (nightFactor > 0.01) this.sunLight.color.lerp(_col3.set('#9fb8ff'), nightFactor * 0.78);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.50, 0.72, nightFactor);

      this.rimLight.color.set(sunsetFactor > 0.25 ? '#ffc794' : nightFactor > 0.4 ? '#9ab4ff' : '#ffe4b8');
      this.rimLight.intensity = THREE.MathUtils.lerp(0.46, 0.34, nightFactor);

      this.hemiLight.color.set('#fff7eb');
      if (sunsetFactor > 0.01) this.hemiLight.color.lerp(_col3.set('#ffd5b0'), sunsetFactor * 0.45);
      if (nightFactor > 0.01) this.hemiLight.color.lerp(_col3.set('#7a8ec9'), nightFactor * 0.55);
      this.hemiLight.groundColor.set('#c79f7c');
      if (nightFactor > 0.01) this.hemiLight.groundColor.lerp(_col3.set('#6b4f45'), nightFactor * 0.72);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.96, 0.62, nightFactor);

      this.waterMesh.visible = false;
      this.diveCausticsMesh.visible = false;
      this.skyCloudsMesh.visible = false;
      this.reefRayGroup.visible = false;
      const showHouseStars = nightFactor > 0.25 || W.weatherId === 'stardust' || W.weatherId === 'aurora';
      this.starDome.visible = showHouseStars;
      if (showHouseStars) this.starDome.position.set(focusX, 0, focusZ);
    } else if (layer === 'sky') {
      _col.set('#60bdfc');
      this.bgColor.copy(_col);
      this.fog.color.set('#a3e1ff');
      this.fog.density = 0.0018;
      this.renderer.toneMappingExposure = 1.10;
      this.scene.environmentIntensity = 0.64;
      this.shaderUniforms.uSkyZenith.value.set('#277ee8');
      this.shaderUniforms.uSkyHorizon.value.set('#b8ecff');
      this.shaderUniforms.uSkyBottom.value.set('#64b8f2');
      this.shaderUniforms.uSunColor.value.set('#fff6cf');

      this.sunLight.color.set('#fff9dc');
      this.sunLight.intensity = 1.72;
      this.rimLight.color.set('#d9f5ff');
      this.rimLight.intensity = 0.42;
      this.hemiLight.color.set('#ffffff');
      this.hemiLight.groundColor.set('#6cb8ea');
      this.hemiLight.intensity = 0.80;
      this.waterMesh.visible = false;
      this.diveCausticsMesh.visible = false;
      this.skyCloudsMesh.visible = true;
      this.reefRayGroup.visible = false;
      this.starDome.visible = false;
    } else if (layer === 'dive') {
      // Crystal-clear tropical coral reef (zero overhead waterMesh veil blocking camera sightlines)
      _col.set('#0e6ca6');
      this.bgColor.copy(_col);
      this.fog.color.set('#147fc0');
      this.fog.density = 0.0014;
      this.renderer.toneMappingExposure = 1.06;
      this.scene.environmentIntensity = 0.58;
      this.shaderUniforms.uSkyZenith.value.set('#56e0ff');
      this.shaderUniforms.uSkyHorizon.value.set('#1480c2');
      this.shaderUniforms.uSkyBottom.value.set('#062d52');
      this.shaderUniforms.uSunColor.value.set('#d8fbff');

      this.sunLight.color.set('#f0fcff');
      this.sunLight.intensity = 1.64;
      this.rimLight.color.set('#5ceee0');
      this.rimLight.intensity = 0.46;
      this.hemiLight.color.set('#96ebff');
      this.hemiLight.groundColor.set('#114a75');
      this.hemiLight.intensity = 0.94;
      this.waterMesh.visible = false;
      this.diveCausticsMesh.visible = false;
      this.skyCloudsMesh.visible = false;
      this.reefRayGroup.visible = true;
      this.reefRayGroup.position.set(focusX, 0, focusZ);
      for (let i = 0; i < this.reefRayGroup.children.length; i++) {
        this.reefRayGroup.children[i].rotation.z = 0.16 + Math.sin(t * 0.45 + i) * 0.03;
      }
      this.starDome.visible = false;
    } else if (layer === 'glowdeep') {
      _col.set('#14082b');
      this.bgColor.copy(_col);
      this.fog.color.set('#1f0c42');
      this.fog.density = 0.0115;
      this.renderer.toneMappingExposure = 1.05;
      this.scene.environmentIntensity = 0.44;
      this.shaderUniforms.uSkyZenith.value.set('#0b041c');
      this.shaderUniforms.uSkyHorizon.value.set('#27124f');
      this.shaderUniforms.uSkyBottom.value.set('#0e0621');
      this.shaderUniforms.uSunColor.value.set('#70ffd8');

      this.sunLight.color.set('#9ef5dc');
      this.sunLight.intensity = 1.08;
      this.rimLight.color.set('#c48cff');
      this.rimLight.intensity = 0.50;
      this.hemiLight.color.set('#84ffd8');
      this.hemiLight.groundColor.set('#2e194d');
      this.hemiLight.intensity = 0.78;

      // Bioluminescent crystal river fills the carved Glowdeep canals smoothly
      this.waterMesh.visible = true;
      this.waterMesh.position.set(focusX, -0.055, focusZ);
      const gwMat = this.waterMesh.material as THREE.MeshStandardMaterial;
      gwMat.color.set('#1de8df');
      gwMat.emissive.set('#137882');
      gwMat.emissiveIntensity = 0.72;
      gwMat.roughness = 0.12;
      gwMat.opacity = 0.88;

      this.diveCausticsMesh.visible = false;
      this.skyCloudsMesh.visible = false;
      this.reefRayGroup.visible = false;
      this.starDome.visible = false;
    } else if (layer === 'moonroad') {
      _col.set('#0a0621');
      this.bgColor.copy(_col);
      this.fog.color.set('#160d3d');
      this.fog.density = 0.0052;
      this.renderer.toneMappingExposure = 1.05;
      this.scene.environmentIntensity = 0.46;
      this.shaderUniforms.uSkyZenith.value.set('#07041a');
      this.shaderUniforms.uSkyHorizon.value.set('#241459');
      this.shaderUniforms.uSkyBottom.value.set('#0b0626');
      this.shaderUniforms.uSunColor.value.set('#ffe499');

      this.sunLight.color.set('#e5dcff');
      this.sunLight.intensity = 1.32;
      this.rimLight.color.set('#ffd23f');
      this.rimLight.intensity = 0.50;
      this.hemiLight.color.set('#ffd23f');
      this.hemiLight.groundColor.set('#241450');
      this.hemiLight.intensity = 0.80;
      this.waterMesh.visible = false;
      this.diveCausticsMesh.visible = false;
      this.skyCloudsMesh.visible = false;
      this.reefRayGroup.visible = false;
      this.starDome.visible = true;
      this.starDome.position.set(focusX, 0, focusZ);
    } else {
      // Surface Realm: blend Season + Weather + Day/Night cycle into Sky Dome, Fog, Ocean & Sun
      _col.set(wt.skyBackdrop[0]);
      _col2.set(wt.skyBackdrop[2]);
      enrichVibrantColor(_col, 0.2, -0.02);
      if (W.weatherId === 'drizzle') {
        _col.lerp(_col3.set('#5a7a9e'), 0.45);
        _col2.lerp(_col4.set('#8ea9c4'), 0.45);
      } else if (W.weatherId === 'snowy') {
        _col.lerp(_col3.set('#8fb8db'), 0.45);
        _col2.lerp(_col4.set('#d9ecfa'), 0.45);
      } else if (W.weatherId === 'stardust') {
        _col.lerp(_col3.set('#24174a'), 0.65);
        _col2.lerp(_col4.set('#5c3e8c'), 0.55);
      } else if (W.weatherId === 'aurora') {
        _col.lerp(_col3.set('#13354a'), 0.6);
        _col2.lerp(_col4.set('#2c6b78'), 0.55);
      }
      if (sunsetFactor > 0.01) {
        _col.lerp(_col3.set('#70509c'), sunsetFactor * 0.55);
        _col2.lerp(_col4.set('#ff9d6e'), sunsetFactor * 0.78);
      }
      if (nightFactor > 0.01) {
        _col.lerp(_col3.set('#0c0b24'), nightFactor * 0.88);
        _col2.lerp(_col4.set('#1d204a'), nightFactor * 0.82);
      }

      // Dynamic per-biome atmosphere tinting (smoothly damped so entering every biome feels distinct!)
      const pBx = Math.max(0, Math.min(N - 1, Math.floor(focusX)));
      const pBz = Math.max(0, Math.min(N - 1, Math.floor(focusZ)));
      const playerBiome = W.B[pBz * N + pBx];
      const atmosDt = Math.min(0.08, Math.max(0.008, this.lastBiomeAtmosTime >= 0 ? t - this.lastBiomeAtmosTime : 0.016));
      this.lastBiomeAtmosTime = t;
      const isStorm = W.weatherId === 'drizzle' || W.weatherId === 'snowy';
      const atmosSoften = (1 - nightFactor * 0.65) * (isStorm ? 0.55 : 1.0);

      let targetFogDensity = isStorm ? 0.0052 : 0.0023;
      if (playerBiome === 9 || playerBiome === 10) {
        // Honeycomb Hills & Wildflower Terraces: warm golden-amber sunlit haze
        _col.lerp(_col3.set('#5a98d6'), 0.28 * atmosSoften);
        _col2.lerp(_col4.set('#ffe4a3'), 0.36 * atmosSoften);
        targetFogDensity = isStorm ? 0.0052 : 0.0025;
      } else if (playerBiome === 11 || playerBiome === 12) {
        // Tidepool Lagoon & Coral Shallows: bright tropical aqua horizon
        _col.lerp(_col3.set('#1f8ec7'), 0.35 * atmosSoften);
        _col2.lerp(_col4.set('#9cf2ef'), 0.38 * atmosSoften);
        targetFogDensity = isStorm ? 0.0048 : 0.0019;
      } else if (playerBiome === 13 || playerBiome === 14) {
        // Hot Spring Terraces & Cinder Cradle: dramatic warm ember dusk haze
        _col.lerp(_col3.set('#6e3a59'), 0.42 * atmosSoften);
        _col2.lerp(_col4.set('#ff9b6e'), 0.46 * atmosSoften);
        targetFogDensity = isStorm ? 0.0058 : 0.0036;
      } else if (playerBiome === 15 || playerBiome === 16) {
        // Lily Marsh & Mirror Fens: misty jade-teal twilight reflection haze
        _col.lerp(_col3.set('#2c6e73'), 0.38 * atmosSoften);
        _col2.lerp(_col4.set('#a8e0cc'), 0.42 * atmosSoften);
        targetFogDensity = isStorm ? 0.0058 : 0.0039;
      } else if (playerBiome === 17) {
        // Crystal Ice Caves: crisp aurora-cyan frost light
        _col.lerp(_col3.set('#1f4e8c'), 0.40 * atmosSoften);
        _col2.lerp(_col4.set('#bdf2ff'), 0.46 * atmosSoften);
        targetFogDensity = isStorm ? 0.0054 : 0.0029;
      } else if (playerBiome === 18 || playerBiome === 19) {
        // Bellwood Floor & Chime Canopy: lush cathedral moss-emerald mist
        _col.lerp(_col3.set('#2c6e5c'), 0.32 * atmosSoften);
        _col2.lerp(_col4.set('#b8ebba'), 0.30 * atmosSoften);
        targetFogDensity = isStorm ? 0.0055 : 0.0031;
      } else if (playerBiome === 20) {
        // Dawn Spire: radiant golden-rose sunrise altitude
        _col.lerp(_col3.set('#5e66b8'), 0.32 * atmosSoften);
        _col2.lerp(_col4.set('#ffd4a8'), 0.44 * atmosSoften);
        targetFogDensity = isStorm ? 0.0046 : 0.0018;
      } else if (playerBiome === 6) {
        // Sunlit Dunes: warm golden desert dust haze
        _col.lerp(_col3.set('#4c8ac7'), 0.20 * atmosSoften);
        _col2.lerp(_col4.set('#f5d59c'), 0.34 * atmosSoften);
        targetFogDensity = isStorm ? 0.0052 : 0.0028;
      } else if (playerBiome === 7 || playerBiome === 8) {
        // Frostpeak Tundra & Pebble Peaks: crisp high-alpine clarity
        _col.lerp(_col3.set('#3f78b8'), 0.28 * atmosSoften);
        _col2.lerp(_col4.set('#d2ecff'), 0.34 * atmosSoften);
        targetFogDensity = isStorm ? 0.0054 : 0.0021;
      }

      const dampRate = t < 0.2 ? 60 : 1.45;
      const alpha = 1 - Math.exp(-dampRate * atmosDt);
      this.biomeZenithCol.lerp(_col, alpha);
      this.biomeFogCol.lerp(_col2, alpha);
      this.biomeFogDensitySmooth = THREE.MathUtils.damp(this.biomeFogDensitySmooth, targetFogDensity, dampRate, atmosDt);

      this.shaderUniforms.uSkyZenith.value.copy(this.biomeZenithCol);
      this.shaderUniforms.uSkyHorizon.value.copy(this.biomeFogCol);
      this.shaderUniforms.uSkyBottom.value.set(wt.surfaceBackdrop[0]);

      this.bgColor.copy(this.biomeFogCol);
      this.fog.color.copy(this.biomeFogCol);
      this.fog.density = this.biomeFogDensitySmooth;
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.10, 1.04, nightFactor);
      this.scene.environmentIntensity = THREE.MathUtils.lerp(0.62, 0.42, nightFactor);

      // Sun, Rim & Hemisphere light balance (sculpted AAA sunlit contrast + biome warmth)
      _col3.set('#fff5d8');
      if (playerBiome === 9 || playerBiome === 10 || playerBiome === 20) _col3.lerp(_col4.set('#ffe49e'), 0.45 * atmosSoften);
      else if (playerBiome === 13 || playerBiome === 14) _col3.lerp(_col4.set('#ffad7a'), 0.50 * atmosSoften);
      else if (playerBiome === 15 || playerBiome === 16) _col3.lerp(_col4.set('#d6ffeb'), 0.35 * atmosSoften);
      else if (playerBiome === 17) _col3.lerp(_col4.set('#c4f0ff'), 0.48 * atmosSoften);
      if (sunsetFactor > 0.01) _col3.lerp(_col4.set('#ff9c54'), sunsetFactor * 0.72);
      if (nightFactor > 0.01) _col3.lerp(_col4.set('#a5c0ff'), nightFactor * 0.76);
      this.biomeSunCol.lerp(_col3, alpha);
      this.sunLight.color.copy(this.biomeSunCol);
      this.shaderUniforms.uSunColor.value.copy(this.biomeSunCol);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.86, 0.88, nightFactor);

      _col3.set(sunsetFactor > 0.25 ? '#ffc794' : nightFactor > 0.4 ? '#9ab4ff' : '#d6f2ff');
      if (playerBiome === 17) _col3.lerp(_col4.set('#c29eff'), 0.45 * atmosSoften);
      else if (playerBiome === 13 || playerBiome === 14) _col3.lerp(_col4.set('#ff946b'), 0.45 * atmosSoften);
      else if (playerBiome === 20) _col3.lerp(_col4.set('#ffe09e'), 0.40 * atmosSoften);
      this.biomeRimCol.lerp(_col3, alpha);
      this.rimLight.color.copy(this.biomeRimCol);
      this.rimLight.intensity = THREE.MathUtils.lerp(0.46, 0.36, nightFactor);

      this.hemiLight.color.set('#ffffff');
      this.hemiLight.groundColor.set('#407566');
      if (nightFactor > 0.01) {
        this.hemiLight.color.lerp(_col3.set('#8094d8'), nightFactor * 0.68);
        this.hemiLight.intensity = THREE.MathUtils.lerp(0.72, 0.56, nightFactor);
      } else {
        this.hemiLight.intensity = 0.72;
      }

      // Ocean wave color shimmer
      this.waterMesh.visible = true;
      this.diveCausticsMesh.visible = false;
      this.waterMesh.position.set(focusX, Math.sin(t * 1.4) * 0.025, focusZ);
      const wMat = this.waterMesh.material as THREE.MeshStandardMaterial;
      wMat.color.set(wt.surfaceBackdrop[1]);
      enrichVibrantColor(wMat.color, 0.26, -0.02);
      wMat.emissive.set(wt.surfaceBackdrop[0]);
      enrichVibrantColor(wMat.emissive, 0.18, -0.08);
      wMat.emissiveIntensity = 0.52;
      wMat.roughness = 0.09;
      wMat.opacity = 0.78;
      this.skyCloudsMesh.visible = true;
      this.reefRayGroup.visible = false;
      this.starDome.visible = nightFactor > 0.25 || W.weatherId === 'stardust' || W.weatherId === 'aurora';
      this.starDome.position.set(focusX, 0, focusZ);
    }

    // Horizon mountain silhouette ring (active in open outdoor realms)
    this.horizonMountainsMesh.visible =
      layer === 'surface' || layer === 'sky' || layer === 'dive' || layer === 'moonroad';
    if (this.horizonMountainsMesh.visible) {
      this.horizonMountainsMesh.position.y =
        layer === 'sky' ? -4.5 : layer === 'dive' ? -2.8 : layer === 'moonroad' ? -2.0 : 0.0;
    }

    // Dynamic Dusk/Night Window & Fountain Water Warmth + Warm Town Plaza Lights + Rotating Starfield
    const winWarmth = layer === 'surface'
      ? 0.58 + sunsetFactor * 0.55 + nightFactor * 0.95 + Math.sin(t * 3.1) * 0.08
      : 0.85 + Math.sin(t * 2.5) * 0.08;
    this.archPack.warmWindow.emissiveIntensity = winWarmth;
    this.archPack.waterPool.emissiveIntensity = 0.6 + Math.sin(t * 2.6) * 0.14;

    const allowExtraPlazaLights = !this.isMobileMode && !W.lowQuality && !this.isSoftwareGl;
    const plazaBaseIntensity =
      layer === 'surface' && allowExtraPlazaLights
        ? 0.42 + sunsetFactor * 0.85 + nightFactor * 1.45 + (W.weatherId === 'drizzle' || W.weatherId === 'stardust' ? 0.35 : 0)
        : 0;
    for (let li = 0; li < this.townPlazaLights.length; li++) {
      const ptLight = this.townPlazaLights[li];
      const anchor = this.plazaLightAnchors[li];
      if (layer === 'surface' && anchor && allowExtraPlazaLights) {
        ptLight.position.set(anchor.x, anchor.y, anchor.z);
        ptLight.intensity = plazaBaseIntensity + Math.sin(t * 2.4 + li * 1.7) * 0.08;
      } else {
        ptLight.intensity = 0;
      }
    }

    // All Street Lanterns come on automatically at Dusk, Night, Stardust & Aurora
    const streetLampGlow =
      layer === 'surface'
        ? Math.min(
            1,
            nightFactor * 1.15 +
              sunsetFactor * 0.65 +
              (W.weatherId === 'stardust' || W.weatherId === 'aurora' ? 0.7 : 0)
          )
        : 0;
    if (this.streetLampGlobeMat) {
      this.streetLampGlobeMat.emissiveIntensity =
        layer === 'surface' ? THREE.MathUtils.lerp(0.06, 1.85, streetLampGlow) : 0.06;
    }
    const allowStreetLights = !this.isSoftwareGl && !W.lowQuality;
    if (layer === 'surface' && streetLampGlow > 0.08 && allowStreetLights && this.streetLampAnchors.length > 0) {
      // Pick the nearest N street lamps to focusX/focusZ without allocating arrays
      const anchors = this.streetLampAnchors;
      for (let slot = 0; slot < this.streetLampLights.length; slot++) {
        let bestIdx = -1;
        let bestD2 = Infinity;
        for (let ai = 0; ai < anchors.length; ai++) {
          const a = anchors[ai];
          let alreadyUsed = false;
          for (let prev = 0; prev < slot; prev++) {
            const pLight = this.streetLampLights[prev];
            if (pLight.intensity > 0 && Math.abs(pLight.position.x - a.x) < 0.05 && Math.abs(pLight.position.z - a.z) < 0.05) {
              alreadyUsed = true;
              break;
            }
          }
          if (alreadyUsed) continue;
          const dx = a.x - focusX;
          const dz = a.z - focusZ;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestIdx = ai;
          }
        }
        const sl = this.streetLampLights[slot];
        if (bestIdx >= 0 && bestD2 < 24 * 24) {
          const anchor = anchors[bestIdx];
          sl.position.set(anchor.x, anchor.y, anchor.z);
          sl.intensity = streetLampGlow * 2.15 + Math.sin(t * 2.7 + slot) * 0.08;
        } else {
          sl.intensity = 0;
        }
      }
    } else {
      for (let slot = 0; slot < this.streetLampLights.length; slot++) {
        this.streetLampLights[slot].intensity = 0;
      }
    }

    if (this.starDome.visible) {
      this.starDome.rotation.y = t * 0.008;
    }

    // Sync terrain horizon fade color
    this.shaderUniforms.uHorizonFogColor.value.copy(this.fog.color);

    // Center shadow frustum & opposing rim light forward along camera sightline (gentle solar arc + exact texel snap)
    const dayArc = W.nightCycleEnabled && layer === 'surface' ? Math.sin(((t % 420) / 420) * Math.PI * 2) * 0.35 : 0;
    const sunAngle = sunsetFactor * 0.6 + dayArc;
    const sunRelX = 12 + sunAngle * 8;
    const sunRelY = Math.max(11, 22 - Math.abs(sunAngle) * 6);
    const sunRelZ = 10 + Math.cos(((t % 420) / 420) * Math.PI * 2) * 1.5;
    this.shaderUniforms.uSunDir.value.set(sunRelX, sunRelY, sunRelZ).normalize();

    const showSunShafts = (layer === 'surface' || layer === 'sky') && nightFactor < 0.72 && !this.isSoftwareGl;
    this.sunShaftGroup.visible = showSunShafts;
    if (showSunShafts) {
      this.sunShaftGroup.position.set(focusX + sunRelX * 0.65, focusY, focusZ - 12);
      const isStormShaft = W.weatherId === 'drizzle' || W.weatherId === 'snowy';
      const shaftAlpha = (1 - nightFactor) * (isStormShaft ? 0.012 : 0.036) * (1 + sunsetFactor * 0.45);
      for (let i = 0; i < this.sunShaftMats.length; i++) {
        this.sunShaftMats[i].opacity = shaftAlpha;
      }
    }

    this.camera.getWorldDirection(_v3Dir);
    const fwdBias = this.activeLowQuality ? 0 : 6.0;
    const shadowFocusX = focusX + _v3Dir.x * fwdBias;
    const shadowFocusZ = focusZ + _v3Dir.z * fwdBias;
    const shadowTexel = (this.shadowExtent * 2) / this.shadowMapRes;
    const snapX = Math.round(shadowFocusX / shadowTexel) * shadowTexel;
    const snapZ = Math.round(shadowFocusZ / shadowTexel) * shadowTexel;
    const snapY = Math.round(focusY / shadowTexel) * shadowTexel;
    this.sunLight.position.set(snapX + sunRelX, snapY + sunRelY, snapZ + sunRelZ);
    this.sunLight.target.position.set(snapX, snapY, snapZ);
    this.sunLight.target.updateMatrixWorld();

    if (this.isMobileMode && !this.isSoftwareGl && !this.renderer.shadowMap.autoUpdate) {
      this.shadowFrameCounter++;
      const movedShadow =
        Math.abs(snapX - this.lastShadowSnapX) >= shadowTexel * 2 ||
        Math.abs(snapZ - this.lastShadowSnapZ) >= shadowTexel * 2 ||
        layer !== this.lastShadowLayer;
      const interval = this.isTabletMode ? 2 : 3;
      if (movedShadow || this.shadowFrameCounter >= interval) {
        this.shadowFrameCounter = 0;
        this.lastShadowSnapX = snapX;
        this.lastShadowSnapZ = snapZ;
        this.lastShadowLayer = layer;
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    this.rimLight.position.set(focusX - 10, focusY + 10, focusZ - 11);
    this.rimLight.target.position.set(focusX, focusY, focusZ);
    this.rimLight.target.updateMatrixWorld();

    // Update volumetric cumulus clouds (throttled to ~12Hz on phones/tablets since clouds drift gently)
    if (this.skyCloudsMesh.visible) {
      const cloudLowMode = Boolean(W.lowQuality || this.isMobileMode || this.isSoftwareGl);
      const cloudsKey = `${layer}|${Math.floor(focusX * 0.5)},${Math.floor(focusZ * 0.5)}|${cloudLowMode ? 1 : 0}`;
      const shouldUpdateClouds =
        !cloudLowMode ||
        layer !== this.lastCloudsLayer ||
        cloudsKey !== this.lastCloudsKey ||
        t - this.lastCloudsUpdateTime >= 0.085 ||
        t < this.lastCloudsUpdateTime;
      if (shouldUpdateClouds) {
        this.lastCloudsLayer = layer;
        this.lastCloudsKey = cloudsKey;
        this.lastCloudsUpdateTime = t;
        const cloudCount = cloudLowMode ? 26 : 58;
        const cMat = this.skyCloudsMesh.material as THREE.MeshStandardMaterial;
        if (layer === 'surface') {
          cMat.color.set('#ffffff');
          if (sunsetFactor > 0.05) cMat.color.lerp(_col2.set('#ffbfa8'), sunsetFactor * 0.55);
          if (nightFactor > 0.05) cMat.color.lerp(_col2.set('#465280'), nightFactor * 0.72);
          cMat.opacity = 0.86;
          for (let i = 0; i < cloudCount; i++) {
            const ang = (i / cloudCount) * Math.PI * 2 + hash(i, 1, 885) * 0.25 + t * 0.004;
            const dist = 30 + hash(i, 2, 886) * 44;
            const cx = focusX + Math.cos(ang) * dist;
            const cz = focusZ + Math.sin(ang) * dist;
            const cy = 12.2 + hash(i, 3, 887) * 8.5 + Math.sin(t * 0.35 + i) * 0.25;
            const s = 2.0 + hash(i, 4, 888) * 2.3;
            _v3.set(cx, cy, cz);
            _euler.set(0, -ang, 0);
            _q.setFromEuler(_euler);
            _scale.set(s * 1.45, s * 0.75, s);
            _m4.compose(_v3, _q, _scale);
            this.skyCloudsMesh.setMatrixAt(i, _m4);
          }
        } else {
          cMat.color.set('#ffffff');
          cMat.opacity = 0.94;
          for (let i = 0; i < cloudCount; i++) {
            const cx = focusX + (((hash(i, 1, 881) - 0.5) * 72 + t * (0.28 + (i % 3) * 0.09)) % 72);
            const cz = focusZ + (hash(i, 2, 882) - 0.5) * 72;
            const isUpper = i % 4 === 0;
            const cy = isUpper ? 9.8 + hash(i, 3, 883) * 4.8 : -2.2 - hash(i, 3, 883) * 3.0;
            const s = (isUpper ? 1.85 : 2.15) + hash(i, 4, 884) * 2.5;
            _v3.set(cx, cy, cz);
            _euler.set(0, hash(i, 5, 889) * 3.14, 0);
            _q.setFromEuler(_euler);
            _scale.set(s * 1.45, s * 0.72, s);
            _m4.compose(_v3, _q, _scale);
            this.skyCloudsMesh.setMatrixAt(i, _m4);
          }
        }
        this.skyCloudsMesh.count = cloudCount;
        this.skyCloudsMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Dynamic 3D Weather Particle Field + Northern Aurora Ribbons
    const showWeather = layer === 'surface' || layer === 'sky';
    const wType = W.weatherParticleType;
    this.auroraGroup.visible = showWeather && W.weatherId === 'aurora';
    if (this.auroraGroup.visible) {
      this.auroraGroup.position.set(focusX, 0, focusZ);
      this.auroraRibbons.forEach((rib, idx) => {
        rib.position.x = Math.sin(t * 0.35 + idx * 1.4) * 5;
        (rib.material as THREE.MeshBasicMaterial).opacity = 0.22 + Math.sin(t * 0.9 + idx) * 0.09;
      });
    }

    const activeCount =
      !showWeather || wType === 'none' ? 0 : W.lowQuality || this.isMobileMode || this.isSoftwareGl ? 38 : 120;
    this.weatherInstMesh.visible = activeCount > 0;
    if (activeCount > 0) {
      const weatherColorKey = `${wType}|${activeCount}`;
      const weatherColorsDirty = weatherColorKey !== this.lastWeatherColorKey;
      for (let i = 0; i < activeCount; i++) {
        const speed = wType === 'rain' ? 14 : wType === 'muffins' ? 3.5 : 2.1;
        const fall = (t * speed + hash(i, 5, 910) * 16) % 14;
        const py = 12.5 - fall;
        const swayX = wType === 'rain' ? -fall * 0.16 : Math.sin(t * 1.5 + i) * 0.65;
        const px = focusX + (hash(i, 1, 911) - 0.5) * 32 + swayX;
        const pz = focusZ + (hash(i, 2, 912) - 0.5) * 26;

        if (wType === 'rain') {
          _scale.set(0.35, 3.2, 0.35);
          _euler.set(0, 0, 0.2);
          if (weatherColorsDirty) _col.set('#b8e4ff');
        } else if (wType === 'snow') {
          _scale.set(0.9, 0.6, 0.9);
          _euler.set(t + i, t * 0.7, 0);
          if (weatherColorsDirty) _col.set('#ffffff');
        } else if (wType === 'muffins') {
          _scale.set(1.5, 1.3, 1.5);
          _euler.set(t * 0.5, t + i, 0);
          if (weatherColorsDirty) _col.set(i % 2 === 0 ? '#ffd27d' : '#ff9ebb');
        } else {
          // stardust / aurora motes
          _scale.set(0.85, 0.85, 0.85);
          _euler.set(t, t, 0);
          if (weatherColorsDirty) _col.set(i % 2 === 0 ? '#ffe89a' : '#64f5c1');
        }
        _v3.set(px, py, pz);
        _q.setFromEuler(_euler);
        _m4.compose(_v3, _q, _scale);
        this.weatherInstMesh.setMatrixAt(i, _m4);
        if (weatherColorsDirty) this.weatherInstMesh.setColorAt(i, _col);
      }
      this.weatherInstMesh.count = activeCount;
      this.weatherInstMesh.instanceMatrix.needsUpdate = true;
      if (weatherColorsDirty) {
        this.lastWeatherColorKey = weatherColorKey;
        if (this.weatherInstMesh.instanceColor) this.weatherInstMesh.instanceColor.needsUpdate = true;
      }
    }

    // Continuous Ambient Realm Motes (rising pearl bubbles underwater, fireflies/petals on surface, spores in caverns, starlight)
    const lowFX = Boolean(W.lowQuality || this.isMobileMode || this.isSoftwareGl);
    const moteCount =
      layer === 'house'
        ? lowFX
          ? 8
          : 18
        : lowFX
        ? 34
        : 96;
    const isNightSurface = layer === 'surface' && (nightFactor > 0.28 || sunsetFactor > 0.38);
    const moteColorKey = `${layer}|${season}|${isNightSurface ? 1 : 0}|${moteCount}`;
    const moteColorsDirty = moteColorKey !== this.lastMoteColorKey;
    for (let i = 0; i < moteCount; i++) {
      const hX = hash(i, 1, 951);
      const hZ = hash(i, 2, 952);
      const hP = hash(i, 3, 953);
      let mx = focusX + (hX - 0.5) * (layer === 'house' ? 32 : 32);
      let mz = focusZ + (hZ - 0.5) * (layer === 'house' ? 22 : 26);
      let my = 1.0;
      let mScale = 1.0;

      if (layer === 'house') {
        my = 0.65 + focusY + hP * 2.1 + Math.sin(t * 0.9 + i) * 0.18;
        mx += Math.sin(t * 0.55 + i) * 0.22;
        mScale = 0.32 + Math.sin(t * 2.1 + i) * 0.12;
        if (moteColorsDirty) _col.set(i % 2 === 0 ? '#fff2bd' : '#ffd8ea');
      } else if (layer === 'dive') {
        // Delicate rising air bubbles & tiny golden sea-plankton (tracks local trench depth)
        const rise = (t * (0.85 + (i % 4) * 0.22) + hP * 7) % 6.2;
        my = Math.min(-0.1, focusY) + 0.05 + rise;
        mx += Math.sin(t * 2.1 + i) * 0.26;
        mz += Math.cos(t * 1.7 + i) * 0.2;
        mScale = 0.36 + Math.sin(t * 3 + i) * 0.14 + (i % 6 === 0 ? 0.18 : 0);
        if (moteColorsDirty) _col.set(i % 5 === 0 ? '#ffd87a' : i % 2 === 0 ? '#c4f8ff' : '#6eeeff');
      } else if (layer === 'glowdeep') {
        const floatY = (t * 0.55 + hP * 5) % 4.5;
        my = 0.25 + floatY;
        mx += Math.sin(t * 1.4 + i) * 0.45;
        mScale = 0.75 + Math.sin(t * 3.5 + i) * 0.3;
        if (moteColorsDirty) _col.set(i % 2 === 0 ? '#64f5c1' : '#d299ff');
      } else if (layer === 'moonroad') {
        my = 0.45 + ((t * 0.4 + hP * 5) % 4.2);
        mx += Math.cos(t * 1.2 + i) * 0.4;
        mScale = 0.6 + Math.abs(Math.sin(t * 2.8 + i)) * 0.6;
        if (moteColorsDirty) _col.set(i % 2 === 0 ? '#ffe484' : '#c9b8ff');
      } else if (layer === 'sky') {
        my = Math.max(0.4, focusY) + hP * 4.5 + Math.sin(t * 1.4 + i) * 0.45;
        mx += Math.sin(t * 0.9 + i) * 0.5;
        mScale = 0.7 + Math.sin(t * 2.6 + i) * 0.25;
        if (moteColorsDirty) _col.set(i % 2 === 0 ? '#fff5b8' : '#b2ebff');
      } else if (isNightSurface) {
        // Warm golden twilight/night fireflies with soft organic lantern glow pulse
        my = Math.max(0.15, focusY) + 0.35 + hP * 2.2 + Math.sin(t * 1.6 + i) * 0.38;
        mx += Math.sin(t * 1.15 + i * 0.7) * 0.72;
        mz += Math.cos(t * 0.95 + i) * 0.62;
        const glowPulse = Math.max(0, Math.sin(t * 2.2 + i * 1.9));
        mScale = 0.42 + glowPulse * glowPulse * 0.92;
        if (moteColorsDirty) _col.set(i % 3 === 0 ? '#a6ff88' : '#ffd65a');
      } else {
        // Daytime seasonal blossoms / dandelion / autumn leaves / frost sparkle with wind drift
        const drift = (t * 0.72 + hP * 5) % 4.8;
        my = Math.max(0.3, focusY) + 4.4 - drift;
        mx += Math.sin(t * 1.1 + i) * 0.95 + drift * 0.28;
        mz += Math.cos(t * 0.85 + i * 1.3) * 0.42;
        const tumble = 0.72 + 0.34 * Math.abs(Math.sin(t * 2.4 + i));
        mScale = (season === 'spring' || season === 'autumn' ? 1.02 : 0.76) * tumble;
        if (moteColorsDirty) {
          if (season === 'spring') _col.set(i % 2 === 0 ? '#ffb5d0' : '#ffe3ee');
          else if (season === 'summer') _col.set(i % 2 === 0 ? '#fff39e' : '#a8f2ff');
          else if (season === 'autumn') _col.set(i % 2 === 0 ? '#ff944d' : '#ffcb52');
          else _col.set('#dff7ff');
        }
      }

      _v3.set(mx, my, mz);
      _q.identity();
      _scale.setScalar(mScale);
      _m4.compose(_v3, _q, _scale);
      this.ambientMotesMesh.setMatrixAt(i, _m4);
      if (moteColorsDirty) this.ambientMotesMesh.setColorAt(i, _col);
    }
    this.ambientMotesMesh.count = moteCount;
    if (moteCount > 0) {
      this.ambientMotesMesh.instanceMatrix.needsUpdate = true;
      if (moteColorsDirty) {
        this.lastMoteColorKey = moteColorKey;
        if (this.ambientMotesMesh.instanceColor) this.ambientMotesMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateAmbientWildlife(
    layer: WorldLayer3D,
    W: World3DSyncState,
    focusX: number,
    focusZ: number
  ): void {
    const batch = this.batches.critters;
    if (!batch) return;
    batch.count = 0;
    if (layer === 'house') {
      batch.mesh.count = 0;
      return;
    }

    const t = W.time;
    const lowMode = Boolean(W.lowQuality || this.isMobileMode || this.isSoftwareGl);
    const maxCritters = lowMode ? 48 : 132;
    const bflyCols = ['#ff7aa8', '#ffb347', '#5ce1ff', '#ffe45e', '#d69eff'];
    const birdCols = ['#fff8ee', '#f5c07a', '#7cc6fe', '#e88fb4'];
    const skySwallowCols = ['#fff9ee', '#ffd27a', '#8fd5ff', '#ff9ec7', '#b6f7e2'];
    const gridSpan = 38;
    const anchorX = Math.floor(focusX / 6) * 6;
    const anchorZ = Math.floor(focusZ / 6) * 6;

    if (layer === 'sky') {
      // Sky Kingdom Flocks: Swallows & Crest Birds genuinely circling floating cloud islands, spires & wind harps
      const { anchors, count: anchorCount } = collectVisibleSkyIslandAnchors(W.SB, W.SD, focusX, focusZ, 34);
      const birdsPerIsland = lowMode ? 3 : 5;
      for (let aIdx = 0; aIdx < anchorCount && batch.count < batch.max; aIdx++) {
        const anch = anchors[aIdx];
        const flockCount =
          anch.kind === 'castle'
            ? lowMode
              ? 5
              : 9
            : anch.kind === 'updraft' || anch.kind === 'market' || anch.kind === 'garden'
            ? lowMode
              ? 4
              : 6
            : birdsPerIsland;

        // World-anchored neighboring island pull (occasionally birds arc toward the next cloud island)
        const nextAnch = anchors[(aIdx + 1) % anchorCount];
        const dirSign = aIdx % 2 === 0 ? 1 : -1;

        const updraftGy =
          anch.kind === 'updraft'
            ? Math.max(0.2, getTerrainHeight3D(anch.tx, anch.tz, 'sky', W.B, W.SB, W.iceMap))
            : 0;

        for (let b = 0; b < flockCount && batch.count < batch.max; b++) {
          const bSeed = anch.seed + b * 3.17;
          const h1 = hash(aIdx, b, 991);
          const h2 = hash(aIdx, b, 992);
          const angularSpeed = (0.38 + h1 * 0.24) * (anch.kind === 'castle' ? 0.78 : 1.0) * dirSign;
          const flockPhase = b * ((Math.PI * 2) / flockCount) + h2 * 0.45;
          const ph = t * angularSpeed + flockPhase;

          if (anch.kind === 'updraft') {
            // Rising thermal helix around Sunrise Updraft Spire with smooth swoop-down reset
            const thermalCycle = (t * 0.14 + b / flockCount + h1 * 0.3) % 1;
            const spireR = anch.radius * (0.48 + 0.55 * Math.sin(thermalCycle * Math.PI));
            const cx = anch.tx + Math.cos(ph * 1.35) * spireR;
            const cz = anch.tz + Math.sin(ph * 1.35) * spireR;
            const vx = -Math.sin(ph * 1.35) * spireR * angularSpeed * 1.35;
            const vz = Math.cos(ph * 1.35) * spireR * angularSpeed * 1.35;
            const yaw = Math.atan2(vx, vz);
            const climbCurve = Math.sin(thermalCycle * Math.PI);
            const cy = updraftGy + 1.55 + climbCurve * 4.4 + Math.sin(t * 1.4 + b) * 0.22;
            const vy = Math.cos(thermalCycle * Math.PI) * 1.3;
            const horizSpd = Math.max(0.4, Math.hypot(vx, vz));
            const pitch = Math.max(-0.42, Math.min(0.42, -Math.atan2(vy, horizSpd)));
            const bankRoll = dirSign * (0.28 + h2 * 0.18);
            const sc = 1.48 + h1 * 0.34;
            this.pushInstanceDirected('critters', cx, cy, cz, sc, sc, sc, pitch, yaw, bankRoll, skySwallowCols[(aIdx + b) % skySwallowCols.length]);
          } else {
            // Sweeping island-perimeter & castle-turret orbits hugging cloud rims and rising over treetops
            const islandStretch = 0.8 + 0.35 * Math.sin(bSeed);
            const orbitR = anch.radius * (0.76 + (b % 3) * 0.2 + Math.sin(ph * 0.5 + b) * 0.1);
            // Subtle island-hopping sweep on outer flock members when another island is nearby
            const hopPull =
              anchorCount > 1 && b === 0
                ? Math.max(0, Math.sin(t * 0.28 + aIdx)) * 0.18
                : 0;
            const centerX = anch.tx + (nextAnch.tx - anch.tx) * hopPull;
            const centerZ = anch.tz + (nextAnch.tz - anch.tz) * hopPull;

            const cx = centerX + Math.cos(ph) * orbitR;
            const cz = centerZ + Math.sin(ph) * orbitR * islandStretch;
            const vx = -Math.sin(ph) * orbitR * angularSpeed;
            const vz = Math.cos(ph) * orbitR * islandStretch * angularSpeed;
            const yaw = Math.atan2(vx, vz);

            const groundHere = Math.max(-0.2, getTerrainHeight3D(cx, cz, 'sky', W.B, W.SB, W.iceMap));
            const rimLift = groundHere > 0.05 ? groundHere + 2.35 : 1.45;
            const waveAltitude = Math.sin(ph * 2.0 + b) * 0.55 + Math.cos(t * 0.9 + bSeed) * 0.28;
            const cy = rimLift + h2 * 1.85 + waveAltitude;
            const vy = Math.cos(ph * 2.0 + b) * 0.55 * Math.abs(angularSpeed) * 2.0;
            const horizSpd = Math.max(0.4, Math.hypot(vx, vz));
            const pitch = Math.max(-0.36, Math.min(0.36, -Math.atan2(vy, horizSpd)));
            const bankRoll = dirSign * (0.24 + 0.14 * Math.sin(ph + b));
            const sc = (anch.kind === 'castle' ? 1.62 : 1.48) + h1 * 0.28;

            this.pushInstanceDirected(
              'critters',
              cx,
              cy,
              cz,
              sc,
              sc,
              sc,
              pitch,
              yaw,
              bankRoll,
              skySwallowCols[(aIdx + b) % skySwallowCols.length]
            );
          }
        }
      }

      batch.mesh.count = batch.count;
      if (batch.count > 0) {
        batch.mesh.instanceMatrix.needsUpdate = true;
        if (batch.mesh.instanceColor) batch.mesh.instanceColor.needsUpdate = true;
      }
      return;
    }

    for (let i = 0; i < maxCritters && batch.count < batch.max; i++) {
      const h1 = hash(i, 1, 971);
      const h2 = hash(i, 2, 972);
      const h3 = hash(i, 3, 973);

      const baseX = anchorX + (h1 - 0.5) * gridSpan;
      const baseZ = anchorZ + (h2 - 0.5) * gridSpan;
      const speed = 0.72 + h3 * 0.95;
      const ph = t * speed + i * 1.93;

      if (layer === 'surface') {
        const isBird = i % 4 === 0;
        const baseTileX = Math.max(1, Math.min(N - 2, Math.floor(baseX)));
        const baseTileZ = Math.max(1, Math.min(N - 2, Math.floor(baseZ)));
        const baseBiome = W.B[baseTileZ * N + baseTileX];
        const isCoastalBird = isBird && baseBiome <= 2;

        const rad = isBird ? (isCoastalBird ? 5.6 + h3 * 4.5 : 4.4 + h3 * 3.8) : 1.15 + h3 * 1.25;
        const orbitDir = i % 8 === 0 ? -1 : 1;
        const signedPh = ph * orbitDir;
        const orbitMod = isBird ? 1.0 + Math.sin(ph * 0.25) * 0.14 : 1.0 + Math.sin(ph * 0.35 + i) * 0.28;
        const cx = baseX + Math.cos(signedPh) * rad * orbitMod;
        const cz = baseZ + Math.sin(signedPh * (isBird ? 1.0 : 2.0)) * rad * 0.78;
        const vx = -Math.sin(signedPh) * rad * orbitDir;
        const vz = Math.cos(signedPh * (isBird ? 1.0 : 2.0)) * rad * 0.78 * (isBird ? 1.0 : 2.0) * orbitDir;
        const yaw = Math.atan2(vx, vz);
        const bankRoll = isBird ? orbitDir * (0.24 + Math.sin(ph * 1.2) * 0.16) : Math.cos(ph * 2.0) * 0.18;
        const pitch = isBird ? -Math.cos(t * 1.3 + i) * 0.16 : 0.12;

        const gy = getRawSurfaceTerrainH(cx, cz, W.B, W.iceMap);
        const localTileX = Math.max(1, Math.min(N - 2, Math.floor(cx)));
        const localTileZ = Math.max(1, Math.min(N - 2, Math.floor(cz)));
        const localDk = W.DK[localTileZ * N + localTileX];
        const nearFlower = localDk === 5 || localDk === 6 || localDk === 8 || localDk === 11;
        const dwellDip = isBird ? 0 : Math.max(0, Math.sin(t * 0.9 + i * 2.3)) * (nearFlower ? 0.36 : 0.22);
        const cy = isBird
          ? Math.max(0.6, gy) + (isCoastalBird ? 2.9 : 3.7) + Math.sin(t * 1.3 + i) * 0.62
          : gy < -0.02
          ? 0.24 + Math.sin(t * 4.1 + i * 1.7) * 0.12
          : Math.max(0.05, gy) + 0.66 - dwellDip + Math.sin(t * 3.6 + i * 1.7) * 0.24;
        const sc = isBird ? 1.62 : gy < -0.02 ? 0.96 : 0.88 + h3 * 0.32;
        const col = isBird
          ? isCoastalBird
            ? i % 8 === 0
              ? '#fffdf8'
              : '#d8f0ff'
            : birdCols[i % birdCols.length]
          : gy < -0.02
          ? '#4fe8ff'
          : bflyCols[i % bflyCols.length];

        this.pushInstanceDirected('critters', cx, cy, cz, sc, sc, sc, pitch, yaw, bankRoll, col);
      } else if (layer === 'dive') {
        // Drifting glowing sea-skaters, manta-wisps & pulsing moon jellyfish near reef floor
        const cx = baseX + Math.sin(ph * 0.55) * 1.9;
        const cz = baseZ + Math.cos(ph * 0.48) * 1.9;
        const reefY = getTerrainHeight3D(cx, cz, 'dive', W.B, W.SB, W.iceMap);
        const cy = reefY + 0.6 + ((t * 0.28 + h3 * 2.2) % 2.4);
        const sc = 1.05 + h3 * 0.48;
        const diveCols = ['#a8f6ff', '#ff9ee8', '#64f5c1', '#ffd87a'];
        this.pushInstanceDirected('critters', cx, cy, cz, sc, sc * 0.8, sc, 0.25, ph * 0.4, Math.sin(ph) * 0.14, diveCols[i % diveCols.length]);
      } else {
        // Bioluminescent cave moths & starlight celestial butterflies hovering smoothly above actual terrain
        const cx = baseX + Math.cos(ph) * 1.85;
        const cz = baseZ + Math.sin(ph * 1.65) * 1.45;
        const yaw = Math.atan2(-Math.sin(ph), 1.65 * Math.cos(ph * 1.65));
        const gy = Math.max(0.1, getTerrainHeight3D(cx, cz, layer, W.B, W.SB, W.iceMap));
        const cy = gy + 0.72 + h3 * 1.65 + Math.sin(t * 2.8 + i) * 0.34;
        const col =
          layer === 'glowdeep'
            ? i % 3 === 0
              ? '#64f5c1'
              : i % 3 === 1
              ? '#d299ff'
              : '#ffae4d'
            : i % 3 === 0
            ? '#ffe484'
            : i % 3 === 1
            ? '#c298ff'
            : '#8fd5ff';
        this.pushInstance(
          'critters',
          cx,
          cy,
          cz,
          1.08 + h3 * 0.25,
          1.08 + h3 * 0.25,
          1.08 + h3 * 0.25,
          0.1,
          yaw,
          Math.sin(ph * 1.4) * 0.18,
          col
        );
      }
    }

    batch.mesh.count = batch.count;
    if (batch.count > 0) {
      batch.mesh.instanceMatrix.needsUpdate = true;
      if (batch.mesh.instanceColor) batch.mesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnStepRipple(x: number, y: number, z: number, maxRadius: number, maxAge: number, colHex: number): void {
    for (let i = 0; i < this.stepRipples.length; i++) {
      const sr = this.stepRipples[i];
      if (!sr.active) {
        sr.active = true;
        sr.x = x;
        sr.y = y;
        sr.z = z;
        sr.age = 0;
        sr.maxAge = maxAge;
        sr.maxRadius = maxRadius;
        sr.colHex = colHex;
        return;
      }
    }
  }

  private updateStepRipples(
    layer: WorldLayer3D,
    W: World3DSyncState,
    dt: number,
    pY: number
  ): void {
    const t = W.time;
    const isSurfaceOrDive = layer === 'surface' || layer === 'dive';
    if (!W.isTitleMode && layer !== 'house') {
      const px = W.player.x / T;
      const pz = W.player.y / T;
      const zWorld = (W.player.z || 0) / T;
      const inWater = Boolean(W.player.swim) || (layer === 'surface' && pY < -0.02);
      if (layer === 'surface' && zWorld >= -0.25 && zWorld <= 0.22) {
        if (W.player.isMoving) {
          const interval = inWater ? (W.player.isSprinting ? 0.1 : 0.15) : W.player.isSprinting ? 0.18 : 0.29;
          if (t - this.lastStepRippleTime >= interval) {
            this.lastStepRippleTime = t;
            if (inWater) {
              const lateral = Math.sin(t * 10.5) * 0.24;
              const rx = px + Math.cos(this.playerSmoothYaw) * lateral;
              const rz = pz - Math.sin(this.playerSmoothYaw) * lateral;
              this.spawnStepRipple(rx, 0.042, rz, W.player.isSprinting ? 0.86 : 0.62, 0.92, 0xd8f8ff);
            } else {
              this.spawnStepRipple(px, pY + 0.045, pz, W.player.isSprinting ? 0.36 : 0.22, 0.45, 0xf2e8c9);
            }
          }
        } else if (inWater && t - this.lastStepRippleTime >= 0.58) {
          this.lastStepRippleTime = t;
          this.spawnStepRipple(px, 0.04, pz, 0.46, 0.95, 0xc8f4ff);
        }
      } else if (layer === 'glowdeep' && inWater && zWorld >= -0.25 && zWorld <= 0.25) {
        if (W.player.isMoving) {
          const interval = W.player.isSprinting ? 0.11 : 0.16;
          if (t - this.lastStepRippleTime >= interval) {
            this.lastStepRippleTime = t;
            const tailSweep = Math.sin(t * 9.0) * 0.26;
            const rx = px - Math.sin(this.playerSmoothYaw) * 0.72 + Math.cos(this.playerSmoothYaw) * tailSweep;
            const rz = pz - Math.cos(this.playerSmoothYaw) * 0.72 - Math.sin(this.playerSmoothYaw) * tailSweep;
            this.spawnStepRipple(rx, -0.015, rz, W.player.isSprinting ? 0.96 : 0.68, 0.95, 0x64f5c1);
          }
        } else if (t - this.lastStepRippleTime >= 0.52) {
          this.lastStepRippleTime = t;
          this.spawnStepRipple(px, -0.015, pz, 0.54, 1.05, 0x4cf2ff);
        }
      } else if (layer === 'dive' && W.player.isMoving && t - this.lastStepRippleTime >= (W.player.isSprinting ? 0.18 : 0.28)) {
        this.lastStepRippleTime = t;
        this.spawnStepRipple(px, Math.max(0.08, pY + zWorld + 0.15), pz, W.player.isSprinting ? 0.68 : 0.48, 0.72, 0x9cf4ff);
      }
      if (layer === 'surface' && t - this.lastBoatRippleTime >= 0.75) {
        this.lastBoatRippleTime = t;
        for (let b = 0; b < this.boatPool.length; b++) {
          if (this.boatPool[b].visible && this.boatAnchors[b]) {
            this.spawnStepRipple(this.boatAnchors[b].x, 0.04, this.boatAnchors[b].z, 1.05, 1.5, 0xc8f4ff);
          }
        }
      }
    }

    let count = 0;
    for (let i = 0; i < this.stepRipples.length; i++) {
      const sr = this.stepRipples[i];
      if (!sr.active) continue;
      sr.age += dt;
      if (sr.age >= sr.maxAge) {
        sr.active = false;
        continue;
      }
      const prog = sr.age / sr.maxAge;
      const easeOut = 1 - (1 - prog) * (1 - prog);
      const radius = Math.max(0.06, sr.maxRadius * (0.18 + easeOut * 0.82));
      const thicknessScale = Math.max(0.1, 1 - prog);
      _v3.set(sr.x, sr.y, sr.z);
      _q.identity();
      _scale.set(radius, thicknessScale, radius);
      _m4.compose(_v3, _q, _scale);
      this.waterRipplesMesh.setMatrixAt(count, _m4);
      _col.setHex(sr.colHex).lerp(_col2.setHex(0xffffff), 0.25);
      _col.multiplyScalar(1 - prog * 0.45);
      this.waterRipplesMesh.setColorAt(count, _col);
      count++;
    }
    this.waterRipplesMesh.visible = count > 0;
    this.waterRipplesMesh.count = count;
    if (count > 0) {
      this.waterRipplesMesh.instanceMatrix.needsUpdate = true;
      if (this.waterRipplesMesh.instanceColor) this.waterRipplesMesh.instanceColor.needsUpdate = true;
    }
  }

  public resize(width: number, height: number, dpr: number): void {
    if (this.disposed) return;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const maxDpr = this.isMobileMode ? 1.5 : 2;
    const safeDpr = this.isSoftwareGl ? 1 : Math.max(0.7, Math.min(Number.isFinite(dpr) ? dpr : 1, maxDpr));
    const dimTolerance = this.isMobileMode && this.lastResizeW > 0 ? 6 : 1;
    if (
      Math.abs(w - this.lastResizeW) < dimTolerance &&
      Math.abs(h - this.lastResizeH) < dimTolerance &&
      Math.abs(safeDpr - this.lastResizeDpr) < 0.04
    ) {
      return;
    }
    this.lastResizeW = w;
    this.lastResizeH = h;
    this.lastResizeDpr = safeDpr;
    this.renderer.setPixelRatio(safeDpr);
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      const compDpr = Math.min(1.35, safeDpr);
      const pw = Math.max(1, Math.round(w * compDpr));
      const ph = Math.max(1, Math.round(h * compDpr));
      const bw = Math.max(1, Math.round(pw * 0.5));
      const bh = Math.max(1, Math.round(ph * 0.5));
      this.composer.setPixelRatio(1);
      this.composer.setSize(pw, ph);
      this.bloomPass?.resolution.set(bw, bh);
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  public isContextLost(): boolean {
    return this.contextLost;
  }

  public render(W: World3DSyncState, dt: number): void {
    if (this.disposed || this.contextLost) return;
    const safeDt = Number.isFinite(dt) ? Math.max(0.001, Math.min(0.05, dt)) : 0.016;
    if (!this.vibrantInitialized) {
      this.vibrantInitialized = true;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.scene.environmentIntensity = 0.62;
      this.terrainMat.roughness = 0.9;
      this.terrainMat.metalness = 0.0;
      if (this.lanternBarkMat) this.lanternBarkMat.color.setHex(0x66392c);
      if (this.lanternCrownMat1) this.lanternCrownMat1.color.setHex(0x268f56);
      if (this.lanternCrownMat2) this.lanternCrownMat2.color.setHex(0x52d97b);
      for (const fm of this.cottageFlowerMats) {
        fm.color.setHex(0xff5a96);
      }
    }

    const lowMode = Boolean(W.lowQuality || W.gfxQuality === 1 || this.isMobileMode || this.isSoftwareGl);
    // Track quality tier smoothly for prop scatter/particle budget without toggling shadowMap.enabled or camera.far
    this.activeLowQuality = lowMode;
    const resolvedTier: 'smooth' | 'high' | 'ultra' = lowMode
      ? 'smooth'
      : W.gfxQuality === 3 || ((W.gfxQuality ?? 0) === 0 && this.isDiscreteGpu)
      ? 'ultra'
      : 'high';

    if (resolvedTier !== this.activeQualityTier) {
      this.activeQualityTier = resolvedTier;
      if (!this.isSoftwareGl && !this.isMobileMode) {
        const nextMapRes = resolvedTier === 'ultra' ? 2048 : resolvedTier === 'high' ? 1024 : 512;
        const nextExt = resolvedTier === 'ultra' ? 26 : resolvedTier === 'high' ? 22 : 18;
        if (this.shadowMapRes !== nextMapRes) {
          this.shadowMapRes = nextMapRes;
          this.sunLight.shadow.mapSize.set(nextMapRes, nextMapRes);
          this.sunLight.shadow.map?.dispose();
          this.sunLight.shadow.map = null;
          this.sunLight.shadow.needsUpdate = true;
        }
        if (this.shadowExtent !== nextExt) {
          this.shadowExtent = nextExt;
          this.sunLight.shadow.camera.left = -nextExt;
          this.sunLight.shadow.camera.right = nextExt;
          this.sunLight.shadow.camera.top = nextExt;
          this.sunLight.shadow.camera.bottom = -nextExt;
          this.sunLight.shadow.camera.updateProjectionMatrix();
        }
      }
      this.propRebuildKey = '';
    }

    const propRadius = lowMode
      ? this.isTabletMode && !W.lowQuality && W.gfxQuality !== 1 && !this.isSoftwareGl
        ? PROP_RADIUS_TABLET
        : PROP_RADIUS_LOW
      : resolvedTier === 'ultra'
      ? PROP_RADIUS_ULTRA
      : PROP_RADIUS;
    const layer = this.getLayerName(W);
    const t = Number.isFinite(W.time) ? W.time : 0;

    // Update shared GLSL shader uniforms once per frame (zero allocation)
    const houseFloorY = layer === 'house' ? W.player.houseFloorY ?? 0 : 0;
    const pGroundY =
      layer === 'house'
        ? houseFloorY
        : getActorGroundY3D(W.player.x, W.player.y, layer, W.B, W.SB, W.iceMap);
    this.shaderUniforms.uTime.value = t;
    this.shaderUniforms.uPlayerPos.value.set(W.player.x / T, pGroundY, W.player.y / T);
    this.shaderUniforms.uLayer.value =
      layer === 'surface' ? 0 : layer === 'sky' ? 1 : layer === 'dive' ? 2 : layer === 'glowdeep' ? 3 : 4;
    this.shaderUniforms.uVibrant.value = 1;
    this.shaderUniforms.uSeason.value =
      W.season === 'summer' ? 1 : W.season === 'autumn' ? 2 : W.season === 'winter' ? 3 : 0;
    this.shaderUniforms.uLowQuality.value = lowMode ? 1 : 0;

    // Cache Great Lantern Tree lookup across frames
    if (this.cachedNpcsRef !== W.npcs) {
      this.cachedNpcsRef = W.npcs;
      this.cachedLanternTree =
        W.npcs.find((n) => n.tree && !n.sky && !n.sea && !n.glowdeep && !n.moonroad) ?? null;
    }
    const lanternTree = this.cachedLanternTree;

    // Determine camera look center (Title Mode frames Great Lantern Tree cleanly!)
    let focusX = Number.isFinite(W.player.x) ? W.player.x / T : N / 2;
    let focusZ = Number.isFinite(W.player.y) ? W.player.y / T : N / 2;
    if (W.isTitleMode && lanternTree) {
      focusX = lanternTree.x / T;
      focusZ = lanternTree.y / T + 1.4;
    }
    this.shaderUniforms.uFocusPos.value.set(focusX, pGroundY, focusZ);
    dt = safeDt;

    // Populate synchronized settlement/landmark terrace anchors once per world so cottages & plazas stay level
    if (this.cachedTownsRef !== W.towns || this.resolvedLandmarkCoords.length !== this.customLandmarks.length) {
      this.cachedTownsRef = W.towns;
      this.resolvedLandmarkCoords = this.customLandmarks.map((lm) => {
        if (lm.townName) {
          const match = W.towns.find((tw) => tw.n === lm.townName);
          if (match) {
            return {
              tx: match.x + (lm.offsetTx ?? 0),
              tz: match.y + (lm.offsetTz ?? 0),
            };
          }
        }
        return { tx: lm.tx, tz: lm.tz };
      });

      const nextSurface: TerraceAnchor[] = [];
      const nextDive: TerraceAnchor[] = [];
      const nextSky: TerraceAnchor[] = [];

      for (const tw of W.towns) {
        if (tw.w === 0) {
          const baseH = Math.max(0.18, getRawSurfaceTerrainH(tw.x + 0.5, tw.y + 0.5, W.B, W.iceMap));
          nextSurface.push({ tx: tw.x + 0.5, tz: tw.y + 0.5, baseH, innerR: 13.2, outerR: 20.0 });
        } else if (tw.w === 1) {
          const baseH = getBathymetryRelief(tw.x + 0.5, tw.y + 0.5, false);
          nextDive.push({ tx: tw.x + 0.5, tz: tw.y + 0.5, baseH, innerR: 6.2, outerR: 10.5 });
        } else if (tw.w === 2) {
          const isCastle = tw.n === 'Cirrus Castle';
          const isDistrict =
            tw.n === 'Sunbell Plaza' ||
            tw.n === 'Cloudhaven Quarter' ||
            tw.n === 'Starwing Garrison' ||
            tw.n === 'Celestial Gardens';
          nextSky.push({
            tx: tw.x + 0.5,
            tz: tw.y + 0.5,
            baseH: isCastle || isDistrict ? 1.05 : 0.72,
            innerR: isCastle ? 20.0 : isDistrict ? 12.0 : 7.5,
            outerR: isCastle ? 32.0 : isDistrict ? 18.0 : 12.5,
          });
        }
      }

      if (W.playerHomePortal) {
        const hx = W.playerHomePortal.x / T;
        const hz = W.playerHomePortal.y / T;
        nextSurface.push({
          tx: hx,
          tz: hz + 0.9,
          baseH: Math.max(0.24, getRawSurfaceTerrainH(hx, hz, W.B, W.iceMap)),
          innerR: 6.8,
          outerR: 12.2,
        });
      }
      if (lanternTree) {
        const lx = lanternTree.x / T;
        const lz = lanternTree.y / T;
        nextSurface.push({
          tx: lx,
          tz: lz,
          baseH: Math.max(0.28, getRawSurfaceTerrainH(lx, lz, W.B, W.iceMap)),
          innerR: 3.0,
          outerR: 6.4,
        });
      }
      if (W.glowdeepPortal) {
        const gx = W.glowdeepPortal.x / T;
        const gz = W.glowdeepPortal.y / T;
        nextSurface.push({
          tx: gx,
          tz: gz,
          baseH: Math.max(0.22, getRawSurfaceTerrainH(gx, gz, W.B, W.iceMap)),
          innerR: 2.0,
          outerR: 4.8,
        });
      }
      if (W.moonGatePortal) {
        const mx = W.moonGatePortal.x / T;
        const mz = W.moonGatePortal.y / T;
        nextSurface.push({
          tx: mx,
          tz: mz,
          baseH: Math.max(0.22, getRawSurfaceTerrainH(mx, mz, W.B, W.iceMap)),
          innerR: 2.0,
          outerR: 4.8,
        });
      }

      const nextGlow: TerraceAnchor[] = [];
      const nextMoon: TerraceAnchor[] = [];

      for (let i = 0; i < this.customLandmarks.length; i++) {
        const lm = this.customLandmarks[i];
        const pos = this.resolvedLandmarkCoords[i];
        const lx = (pos ? pos.tx : lm.tx) + 0.5;
        const lz = (pos ? pos.tz : lm.tz) + 0.5;
        if (lm.layer === 'surface') {
          const baseH = Math.max(0.2, getRawSurfaceTerrainH(lx, lz, W.B, W.iceMap));
          nextSurface.push({ tx: lx, tz: lz, baseH, innerR: 2.6, outerR: 5.8 });
        } else if (lm.layer === 'dive') {
          const baseH = getBathymetryRelief(lx, lz, false);
          nextDive.push({ tx: lx, tz: lz, baseH, innerR: 2.8, outerR: 6.2 });
        } else if (lm.layer === 'sky') {
          const isCastle = lm.id === 'cirrus_citadel';
          const isDistrict =
            lm.id === 'sunbell_plaza' ||
            lm.id === 'cloudhaven_quarter' ||
            lm.id === 'starwing_garrison' ||
            lm.id === 'celestial_gardens';
          nextSky.push({
            tx: lx,
            tz: lz,
            baseH: isCastle || isDistrict ? 1.05 : lm.id === 'sunrise_updraft_spire' ? 1.52 : 0.85,
            innerR: isCastle ? 20.0 : isDistrict ? 12.0 : 3.2,
            outerR: isCastle ? 32.0 : isDistrict ? 18.0 : 7.0,
          });
        } else if (lm.layer === 'glowdeep') {
          nextGlow.push({ tx: lx, tz: lz, baseH: 0.14, innerR: 2.8, outerR: 6.2 });
        } else if (lm.layer === 'moonroad') {
          nextMoon.push({
            tx: lx,
            tz: lz,
            baseH: lm.id === 'edge_of_silence_tower' ? 0.68 : 0.46,
            innerR: 2.8,
            outerR: 6.2,
          });
        }
      }

      activeSurfaceTerraces = nextSurface;
      activeDiveTerraces = nextDive;
      activeSkyTerraces = nextSky;
      activeGlowdeepTerraces = nextGlow;
      activeMoonTerraces = nextMoon;
      this.terrainStateKey = '';
      this.worldMapLayerKey = '';
      this.propRebuildKey = '';
    }

    const focusTileX = Math.floor(focusX);
    const focusTileZ = Math.floor(focusZ);
    const focusY =
      layer === 'house'
        ? houseFloorY
        : getTerrainHeight3D(focusX, focusZ, layer, W.B, W.SB, W.iceMap);

    const camPresetActive: CameraPreset3D = W.isTitleMode ? 'cozy' : W.cameraPreset || 'cozy';
    const isHouse = layer === 'house';
    this.terrainMesh.visible = !isHouse;
    this.farTerrainMesh.visible = !isHouse;
    if (this.houseInterior) {
      this.houseInterior.group.visible = isHouse;
      if (isHouse) {
        this.syncDayNightScratch(t, W.nightCycleEnabled, layer);
        const inspectFloorY = this.houseInspect ? this.houseInspect.floorY : houseFloorY;
        const inspectZ = this.houseInspect ? this.houseInspect.localZ : focusZ - HOUSE_ORIGIN_TZ;
        this.houseInterior.setCutaway(
          this.houseInspect ? inspectFloorY < 1.5 : camPresetActive !== 'first_person',
          inspectZ,
          inspectFloorY
        );
        this.houseInterior.update(
          t,
          W.cottage,
          W.weatherId,
          W.aquariumFishList || [],
          W.player.housePose,
          W.houseLiveEffects,
          this.houseDaylightScratch,
          {
            playerLook: W.playerLook,
            catPetUntil: W.houseLiveEffects?.catPetUntil,
            playerLocalX: W.player.x / T - HOUSE_ORIGIN_TX,
            playerLocalZ: W.player.y / T - HOUSE_ORIGIN_TZ,
            playerFloorY: houseFloorY,
            playerYaw: this.playerRig.root.rotation.y,
          }
        );
      }
    }

    // 1. Sync World Map DataTexture, Coarse 420x420 Far Terrain & Active 60x60 Terrain Chunk
    const iceSig = W.iceMap.size;
    const lilySig = W.lilyMap ? W.lilyMap.size : 0;
    const dkSig = W.dkRevision ?? 0;
    const tKey = `${layer}|${W.season}|${iceSig}|${lilySig}|${dkSig}`;
    const mapKey = `${layer}|${iceSig}|${lilySig}|${activeSurfaceTerraces.length}`;
    if (!isHouse && mapKey !== this.worldMapLayerKey) {
      this.worldMapLayerKey = mapKey;
      this.rebuildWorldMapTexture(layer, W);
    }
    if (!isHouse && tKey !== this.farTerrainStateKey) {
      this.farTerrainStateKey = tKey;
      this.rebuildFarTerrain(layer, W);
    }
    const layerOrSeasonChanged = tKey !== this.terrainStateKey;
    const terrainCenterTx = this.terrainOriginTx + CHUNK_HALF;
    const terrainCenterTz = this.terrainOriginTz + CHUNK_HALF;
    let terrainRebuiltThisFrame = false;
    if (
      !isHouse &&
      (layerOrSeasonChanged ||
        Math.abs(focusTileX - terrainCenterTx) >= 4 ||
        Math.abs(focusTileZ - terrainCenterTz) >= 4)
    ) {
      this.terrainStateKey = tKey;
      this.terrainOriginTx = focusTileX - CHUNK_HALF;
      this.terrainOriginTz = focusTileZ - CHUNK_HALF;
      this.rebuildTerrainChunk(this.terrainOriginTx, this.terrainOriginTz, layer, W);
      terrainRebuiltThisFrame = true;
    }

    // 2. Staggered Static/Instanced Prop Window Rebuild (max 1 heavy rebuild/frame when walking)
    const propKey = `${Math.floor(focusTileX / 3)},${Math.floor(focusTileZ / 3)}|${tKey}|${lowMode ? 1 : 0}`;
    if (propKey !== this.propRebuildKey && (!terrainRebuiltThisFrame || layerOrSeasonChanged)) {
      this.propRebuildKey = propKey;
      this.rebuildStaticPropInstances(focusTileX, focusTileZ, layer, W, propRadius);
    }

    // 3. Update Unique Hero Landmarks Visibility & Animations
    const isSurface = layer === 'surface';
    if (this.lanternTreeGroup) {
      if (isSurface && lanternTree) {
        const ltx = lanternTree.x / T;
        const ltz = lanternTree.y / T;
        const vis = Math.abs(ltx - focusX) < 32 && Math.abs(ltz - focusZ) < 32;
        this.lanternTreeGroup.visible = vis;
        if (vis) {
          const lgy = getTerrainHeight3D(ltx, ltz, 'surface', W.B, W.SB, W.iceMap);
          this.lanternTreeGroup.position.set(ltx, lgy, ltz);
          this.lanternTreeLight.position.set(ltx, lgy + 3.6, ltz + 1.1);
          this.lanternTreeLight.intensity = W.lullabyDone ? 2.1 : 1.05;
          this.lanternOrbs.forEach((orb, idx) => {
            const mat = orb.material as THREE.MeshStandardMaterial;
            mat.emissiveIntensity = W.lullabyDone ? 1.05 + Math.sin(t * 4 + idx) * 0.28 : 0.55 + Math.sin(t * 2 + idx) * 0.14;
          });
        } else {
          this.lanternTreeLight.intensity = 0;
        }
      } else {
        this.lanternTreeGroup.visible = false;
        this.lanternTreeLight.intensity = 0;
      }
    }

    for (let fIdx = 0; fIdx < this.fountainPool.length; fIdx++) {
      const fn = this.fountainPool[fIdx];
      if (!fn.visible) continue;
      const gem = fn.getObjectByName('waystoneGem');
      if (gem) {
        gem.rotation.y = t * 1.6;
        gem.position.y = 1.24 + Math.sin(t * 2.8 + fIdx) * 0.08;
      }
      const rip = fn.getObjectByName('waystoneRipple');
      if (rip) {
        const rs = 0.72 + ((t * 0.65) % 1) * 0.68;
        rip.scale.setScalar(rs);
      }
      for (let d = 0; d < 6; d++) {
        const drop = fn.getObjectByName(`waterSpray${d}`);
        if (drop) {
          const ph = (t * 1.25 + d * 0.167 + fIdx * 0.2) % 1;
          const a = (d / 6) * Math.PI * 2 + t * 0.25;
          const rad = 0.16 + ph * 0.64;
          const arcY = 1.12 + ph * 0.36 - ph * ph * 1.02;
          drop.position.set(Math.cos(a) * rad, arcY, Math.sin(a) * rad);
          drop.scale.setScalar(Math.max(0.25, Math.sin(ph * Math.PI) * 1.15));
        }
      }
    }

    for (let cIdx = 0; cIdx < this.cottagePool.length; cIdx++) {
      const cot = this.cottagePool[cIdx];
      if (!cot.visible) continue;
      const puffs = this.cottageSmokePool[cIdx];
      if (puffs) {
        for (let s = 0; s < puffs.length; s++) {
          const ph = (t * 0.38 + s * 0.33 + cIdx * 0.21) % 1;
          puffs[s].position.set(
            0.68 + Math.sin(t * 1.7 + s + cIdx) * 0.09 + ph * 0.22,
            2.42 + ph * 0.92,
            -0.22 + Math.cos(t * 1.3 + s) * 0.05
          );
          puffs[s].scale.setScalar(0.6 + Math.sin(ph * Math.PI) * 0.72);
        }
      }
    }

    for (let bIdx = 0; bIdx < this.boatPool.length; bIdx++) {
      const bg = this.boatPool[bIdx];
      const anchor = this.boatAnchors[bIdx];
      if (isSurface && anchor) {
        bg.visible = true;
        const bob = Math.sin(t * 2.1 + bIdx * 1.7) * 0.045;
        bg.position.set(anchor.x, -0.02 + bob, anchor.z);
        bg.rotation.set(
          Math.sin(t * 1.8 + bIdx) * 0.06,
          anchor.yaw + Math.sin(t * 0.7 + bIdx) * 0.08,
          Math.cos(t * 2.2 + bIdx) * 0.08
        );
        const sail = bg.getObjectByName('boatSail');
        if (sail) {
          sail.rotation.y = 0.25 + Math.sin(t * 1.9 + bIdx) * 0.14;
        }
      } else {
        bg.visible = false;
      }
    }

    if (this.homeGroup) {
      if (isSurface && W.playerHomePortal) {
        const hx = W.playerHomePortal.x / T;
        const hz = W.playerHomePortal.y / T;
        const vis = Math.abs(hx - focusX) < 32 && Math.abs(hz - focusZ) < 32;
        this.homeGroup.visible = vis;
        if (vis) {
          const hgy = getTerrainHeight3D(hx, hz, 'surface', W.B, W.SB, W.iceMap);
          this.homeGroup.position.set(hx, hgy, hz);
          this.homeSmokePuffs.forEach((puff, idx) => {
            puff.visible = W.fireplaceLit;
            if (W.fireplaceLit) {
              const phase = (t * 0.45 + idx * 0.33) % 1;
              puff.position.set(0.68 + Math.sin(t * 2 + idx) * 0.09 + phase * 0.22, 2.4 + phase * 1.05, -0.22);
              puff.scale.setScalar(0.85 + Math.sin(phase * Math.PI) * 0.85);
            }
          });
        }
      } else {
        this.homeGroup.visible = false;
      }
    }

    if (this.glowPortalGroup) {
      const gp = W.glowdeepPortal;
      this.glowPortalGroup.visible = Boolean(isSurface && gp && Math.abs(gp.x / T - focusX) < 30 && Math.abs(gp.y / T - focusZ) < 30);
      if (this.glowPortalGroup.visible && gp) {
        const gy = getTerrainHeight3D(gp.x / T, gp.y / T, 'surface', W.B, W.SB, W.iceMap);
        this.glowPortalGroup.position.set(gp.x / T, gy, gp.y / T);
        const core = this.glowPortalGroup.getObjectByName('portalCore');
        if (core) core.visible = gp.open;
      }
    }
    if (this.moonPortalGroup) {
      const mp = W.moonGatePortal;
      this.moonPortalGroup.visible = Boolean(isSurface && mp && Math.abs(mp.x / T - focusX) < 30 && Math.abs(mp.y / T - focusZ) < 30);
      if (this.moonPortalGroup.visible && mp) {
        const gy = getTerrainHeight3D(mp.x / T, mp.y / T, 'surface', W.B, W.SB, W.iceMap);
        this.moonPortalGroup.position.set(mp.x / T, gy, mp.y / T);
        const core = this.moonPortalGroup.getObjectByName('portalCore');
        if (core) core.visible = mp.open;
      }
    }

    if (this.cauldronGroup) {
      this.cauldronGroup.visible = layer === 'glowdeep';
      if (this.cauldronGroup.visible) {
        this.cauldronBubbles.forEach((bub, idx) => {
          const ph = (t * 0.9 + idx * 0.25) % 1;
          bub.position.set(Math.cos(idx * 1.6 + t) * 0.24, 0.9 + ph * 0.65, Math.sin(idx * 1.6 + t) * 0.24);
          bub.scale.setScalar(Math.sin(ph * Math.PI) * 1.15);
        });
      }
    }
    if (this.glowReturnGroup) {
      this.glowReturnGroup.visible = layer === 'glowdeep';
      this.glowReturnGroup.position.set(GLOWDEEP_RETURN_TILE.x + 0.5, 0.16, GLOWDEEP_RETURN_TILE.y + 0.5);
    }
    if (this.teaHouseGroup) {
      this.teaHouseGroup.visible = layer === 'moonroad';
      if (this.teaHouseGroup.visible && this.teaCrescent) {
        this.teaCrescent.rotation.y = t * 1.2;
      }
    }
    if (this.moonReturnGroup) {
      this.moonReturnGroup.visible = layer === 'moonroad';
      this.moonReturnGroup.position.set(MOONROAD_RETURN_TILE.x + 0.5, 0.46, MOONROAD_RETURN_TILE.y + 0.5);
    }

    for (let i = 0; i < this.customLandmarks.length; i++) {
      const lm = this.customLandmarks[i];
      if (lm.layer !== layer) {
        lm.group.visible = false;
        continue;
      }
      const pos = this.resolvedLandmarkCoords[i];
      const lx = pos ? pos.tx : lm.tx;
      const lz = pos ? pos.tz : lm.tz;
      const lmCullRange = layer === 'sky' ? 84 : 42;
      const vis = Math.abs(lx + 0.5 - focusX) < lmCullRange && Math.abs(lz + 0.5 - focusZ) < lmCullRange;
      lm.group.visible = vis;
      if (vis) {
        const gy = getTerrainHeight3D(lx + 0.5, lz + 0.5, layer, W.B, W.SB, W.iceMap);
        lm.group.position.set(lx + 0.5, gy, lz + 0.5);
        lm.update?.(t);
      }
    }

    // 4. Update Dynamic Collectibles, Swimming Fish, Living Wildlife, Blooms, Rings, Ripples & Particles
    this.updateAnimatedCollectiblesAndFish(focusTileX, focusTileZ, layer, W, propRadius);
    this.updateAtmosphereAndWeather(layer, W, focusX, focusY, focusZ);
    this.updateAmbientWildlife(layer, W, focusX, focusZ);
    this.updateStepRipples(layer, W, dt, pGroundY);

    // 3D Spell Blooms (including Rain Roots rainbow hybrid flowers when bl.c >= 4)
    this.bloomBatch.count = 0;
    const blCols = [0xff7aa8, 0xffd23f, 0x9be8a8, 0xb48cff, 0x7de0ff, 0xff9f43];
    for (let i = 0; i < W.blooms.length && this.bloomBatch.count < this.bloomBatch.max; i++) {
      const bl = W.blooms[i];
      if (Boolean(bl.u) !== W.player.dive) continue;
      const bx = bl.x / T;
      const bz = bl.y / T;
      if (Math.abs(bx - focusX) > propRadius || Math.abs(bz - focusZ) > propRadius) continue;
      const isRainbow = bl.c >= 4;
      const age = Math.min(1, Math.max(0.15, (t - bl.b) * 3.5)) * (isRainbow ? 1.38 : 1.0);
      const bgy = getActorGroundY3D(bl.x, bl.y, layer, W.B, W.SB, W.iceMap, W.lilyMap);
      _v3.set(bx, bgy + 0.08 * age, bz);
      _euler.set(Math.PI, t * (isRainbow ? 1.8 : 0.7) + bl.x, 0);
      _q.setFromEuler(_euler);
      _scale.setScalar(age);
      _m4.compose(_v3, _q, _scale);
      this.bloomBatch.mesh.setMatrixAt(this.bloomBatch.count, _m4);
      if (isRainbow) {
        _col.setHSL(((t * 0.45 + bl.x * 0.05) % 1 + 1) % 1, 0.92, 0.64);
      } else {
        _col.setHex(blCols[bl.c % blCols.length]);
      }
      this.bloomBatch.mesh.setColorAt(this.bloomBatch.count, _col);
      this.bloomBatch.count++;
    }
    this.bloomBatch.mesh.count = this.bloomBatch.count;
    if (this.bloomBatch.count > 0) {
      this.bloomBatch.mesh.instanceMatrix.needsUpdate = true;
      if (this.bloomBatch.mesh.instanceColor) this.bloomBatch.mesh.instanceColor.needsUpdate = true;
    }

    // Expanding Magic Rings (supports negative t for staggered concentric waves)
    for (let i = 0; i < this.ringVfxPool.length; i++) {
      const mesh = this.ringVfxPool[i];
      const mr = W.magicRings[i];
      if (mr && mr.t >= 0) {
        mesh.visible = true;
        const prog = Math.max(0.02, Math.min(1, mr.t / mr.m));
        const easeOut = 1 - (1 - prog) * (1 - prog);
        const rgy = getActorGroundY3D(mr.x, mr.y, layer, W.B, W.SB, W.iceMap);
        const ringY =
          layer === 'surface' && rgy < 0
            ? 0.045 + easeOut * 0.04
            : layer === 'glowdeep' && rgy < -0.1
            ? -0.012 + easeOut * 0.04
            : rgy + 0.14 + easeOut * 0.08;
        mesh.position.set(mr.x / T, ringY, mr.y / T);
        mesh.scale.setScalar(Math.max(0.05, (mr.r / T) * easeOut));
        const rm = mesh.material as THREE.MeshBasicMaterial;
        rm.color.set(mr.c);
        rm.opacity = Math.max(0, 1 - prog);
      } else {
        mesh.visible = false;
      }
    }

    // 3D Flying Spell Projectiles (pooled silhouettes + additive halos)
    const activeProjs = W.spellProjectiles;
    for (let i = 0; i < this.spellProjPool.length; i++) {
      const slot = this.spellProjPool[i];
      const sp = activeProjs && i < activeProjs.length ? activeProjs[i] : undefined;
      if (sp) {
        slot.group.visible = true;
        const px3 = sp.x / T;
        const pz3 = sp.y / T;
        const pgy = fastActorGroundY3D(sp.x, sp.y, layer, W.B, W.SB, W.iceMap);
        slot.group.position.set(px3, Math.max(pgy + 0.18, pgy + sp.z / T), pz3);

        const moveYaw = Math.atan2(sp.vx, sp.vy);
        slot.group.rotation.set(0, moveYaw, 0);

        const desiredGeo = this.spellProjGeos[sp.shape] || this.spellProjGeos.fireball;
        if (slot.core.geometry !== desiredGeo) {
          slot.core.geometry = desiredGeo;
        }

        const lifeRatio = sp.maxAge > 0 ? Math.min(1, sp.age / sp.maxAge) : 0;
        const fadeOut = lifeRatio > 0.78 ? Math.max(0.05, (1 - lifeRatio) / 0.22) : 1;
        const popIn = sp.age < 0.09 ? sp.age / 0.09 : 1;
        const pulse = 1 + Math.sin(sp.age * 16 + sp.bobPhase) * 0.12;
        const baseS = sp.size * pulse * (0.45 + 0.55 * popIn) * fadeOut;

        if (sp.shape === 'fireball') {
          slot.core.scale.set(baseS * 0.92, baseS * 0.92, baseS * 1.38);
          slot.core.rotation.set(sp.age * 5, sp.age * 7, 0);
          slot.ring.rotation.set(0, 0, sp.age * 10);
          slot.ring.scale.setScalar(baseS * 1.05);
        } else if (sp.shape === 'frost_lance') {
          slot.core.scale.setScalar(baseS * 1.15);
          slot.core.rotation.set(0, 0, sp.age * 7.5);
          slot.ring.rotation.set(0, Math.PI * 0.5, sp.age * 8);
          slot.ring.scale.setScalar(baseS * 0.95);
        } else if (sp.shape === 'tide_wave') {
          slot.core.scale.set(baseS * 1.55, baseS * 1.1, baseS * 1.25);
          slot.core.rotation.set(Math.sin(sp.age * 10) * 0.14, Math.PI, 0);
          slot.ring.rotation.set(Math.PI * 0.5, 0, sp.age * 4);
          slot.ring.scale.set(baseS * 1.28, baseS * 1.28, baseS * 0.6);
        } else if (sp.shape === 'bloom_orb') {
          slot.core.scale.setScalar(baseS * 1.0);
          slot.core.rotation.set(sp.age * 4.2, sp.age * 5.8, sp.age * 2.1);
          slot.ring.rotation.set(Math.PI * 0.35 + Math.sin(sp.age * 4) * 0.3, sp.age * 4, 0);
          slot.ring.scale.setScalar(baseS * 1.22);
        } else if (sp.shape === 'heart_lantern') {
          slot.core.scale.setScalar(baseS * 1.18);
          slot.core.rotation.set(0, Math.sin(sp.age * 5) * 0.25, 0);
          slot.ring.rotation.set(0.3, sp.age * 5, 0);
          slot.ring.scale.setScalar(baseS * 1.28);
        } else if (sp.shape === 'comet_star') {
          slot.core.scale.setScalar(baseS * 1.15);
          slot.core.rotation.set(sp.age * 2, sp.age * 3, sp.age * 9.5);
          slot.ring.rotation.set(0, 0, -sp.age * 10);
          slot.ring.scale.setScalar(baseS * 1.25);
        } else if (sp.shape === 'moon_crescent') {
          slot.core.scale.setScalar(baseS * 1.35);
          slot.core.rotation.set(0, sp.age * 13.5, 0);
          slot.ring.rotation.set(Math.PI * 0.5, 0, -sp.age * 9);
          slot.ring.scale.setScalar(baseS * 1.38);
        } else {
          // solar_orb
          slot.core.scale.setScalar(baseS * 1.12);
          slot.core.rotation.set(sp.age * 3, sp.age * 4, 0);
          slot.ring.rotation.set(Math.sin(sp.age * 3) * 0.6, sp.age * 6, sp.age * 4);
          slot.ring.scale.setScalar(baseS * 1.5);
        }

        slot.halo.scale.setScalar(baseS * (sp.shape === 'solar_orb' ? 1.75 : 1.35));
        slot.coreMat.color.set(sp.glowColor);
        slot.haloMat.color.set(sp.color);
        slot.haloMat.opacity = (sp.shape === 'solar_orb' ? 0.62 : 0.48) * fadeOut;
        slot.ringMat.color.set(sp.glowColor);
        slot.ringMat.opacity = 0.72 * fadeOut;
      } else {
        slot.group.visible = false;
      }
    }

    // 3D Particles (supports Magic Surge shapes, altitude, swirl, and smooth fade)
    this.particleVfxBatch.count = 0;
    const maxParticlesFrame =
      W.lowQuality || this.isMobileMode || this.isSoftwareGl
        ? Math.min(90, this.particleVfxBatch.max)
        : this.particleVfxBatch.max;
    const partRadius = propRadius + 3;
    for (let i = 0; i < W.particles.length && this.particleVfxBatch.count < maxParticlesFrame; i++) {
      const pt = W.particles[i];
      const ptx = pt.x / T;
      const ptz = pt.y / T;
      if (Math.abs(ptx - focusX) > partRadius || Math.abs(ptz - focusZ) > partRadius) continue;
      const pgy = fastActorGroundY3D(pt.x, pt.y, layer, W.B, W.SB, W.iceMap);
      const lifeFrac = pt.maxL ? Math.max(0, Math.min(1, pt.l / pt.maxL)) : Math.min(1, pt.l);
      const popIn = pt.maxL && lifeFrac > 0.88 ? (1 - lifeFrac) / 0.12 : 1;
      const altY = pt.z !== undefined ? pt.z / T : (1 - Math.min(1, pt.l)) * 0.65;
      _v3.set(ptx, pgy + 0.34 + altY, ptz);

      const age = pt.maxL ? pt.maxL - pt.l : 1 - Math.min(1, pt.l);
      const spinRate = pt.spin ?? 2.5;
      const baseScale = (pt.size ?? 1) * (0.35 + 0.8 * Math.min(1, lifeFrac * 1.35)) * (0.5 + 0.5 * popIn);

      if (pt.shape === 'spark') {
        const moveYaw = Math.atan2(pt.vx, pt.vy);
        const movePitch = -Math.atan2(pt.vz ?? 0, Math.max(12, Math.hypot(pt.vx, pt.vy)));
        _euler.set(movePitch, moveYaw, 0, 'YXZ');
        _q.setFromEuler(_euler);
        _scale.set(0.65 * baseScale, 0.65 * baseScale, 2.15 * baseScale);
      } else if (pt.shape === 'petal' || pt.shape === 'leaf') {
        _euler.set(Math.sin(age * 4 + i) * 0.55, age * spinRate, Math.cos(age * 3 + i) * 0.45);
        _q.setFromEuler(_euler);
        _scale.set(1.35 * baseScale, 0.28 * baseScale, 0.95 * baseScale);
      } else if (pt.shape === 'crystal') {
        _euler.set(0.18 * Math.sin(age * 3), age * spinRate, 0.18 * Math.cos(age * 3));
        _q.setFromEuler(_euler);
        _scale.set(0.75 * baseScale, 1.85 * baseScale, 0.75 * baseScale);
      } else if (pt.shape === 'heart' || pt.shape === 'note') {
        _euler.set(0, age * spinRate * 0.7, Math.sin(age * 5 + i) * 0.22);
        _q.setFromEuler(_euler);
        _scale.set(1.25 * baseScale, 1.2 * baseScale, 0.75 * baseScale);
      } else if (pt.shape === 'ring') {
        _euler.set(Math.PI * 0.12 * Math.sin(age * 4), age * spinRate, 0);
        _q.setFromEuler(_euler);
        _scale.set(1.6 * baseScale, 0.24 * baseScale, 1.6 * baseScale);
      } else {
        _euler.set(age * 1.5, age * spinRate * 0.6, 0);
        _q.setFromEuler(_euler);
        _scale.setScalar(1.08 * baseScale);
      }

      _m4.compose(_v3, _q, _scale);
      this.particleVfxBatch.mesh.setMatrixAt(this.particleVfxBatch.count, _m4);
      _col.set(pt.c);
      this.particleVfxBatch.mesh.setColorAt(this.particleVfxBatch.count, _col);
      this.particleVfxBatch.count++;
    }
    this.particleVfxBatch.mesh.count = this.particleVfxBatch.count;
    if (this.particleVfxBatch.count > 0) {
      this.particleVfxBatch.mesh.instanceMatrix.needsUpdate = true;
      if (this.particleVfxBatch.mesh.instanceColor) this.particleVfxBatch.mesh.instanceColor.needsUpdate = true;
    }

    // 5. Update Player, Companion, NPCs, Hollows & Dash Ghosts
    const pY = isHouse
      ? houseFloorY
      : getActorGroundY3D(W.player.x, W.player.y, layer, W.B, W.SB, W.iceMap, W.lilyMap);
    const dLen = Math.hypot(W.player.dx, W.player.dy);
    const targetYaw = dLen > 0.01 ? Math.atan2(W.player.dx, W.player.dy) : this.playerSmoothYaw;
    if (!this.camInitialized) {
      this.playerSmoothYaw = targetYaw;
      this.playerHeadTurn = 0;
      this.playerTurnRate = 0;
    } else {
      let yawDiff = ((targetYaw - this.playerSmoothYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(yawDiff) < 0.001) yawDiff = 0;
      const boatTurnMult =
        (W.boatUpgrades?.rudder ? 1.45 : 1) * (W.boatUpgrades?.hull ? 1.15 : 1);
      const yawLambda =
        W.player.sailing
          ? 7.5 * boatTurnMult
          : W.player.isFlying || W.player.isGliding
          ? 12.5
          : W.player.swim || W.player.dive
          ? 14.0
          : 18.0;
      const stepFactor = 1 - Math.exp(-yawLambda * dt);
      const yawDelta = yawDiff * stepFactor;
      this.playerSmoothYaw += yawDelta;
      const instTurnRate = dt > 0.001 ? THREE.MathUtils.clamp(yawDelta / dt, -5.5, 5.5) : 0;
      this.playerTurnRate = THREE.MathUtils.damp(this.playerTurnRate, instTurnRate, 11, dt);
      this.playerHeadTurn = THREE.MathUtils.damp(
        this.playerHeadTurn,
        THREE.MathUtils.clamp(yawDiff * 0.35, -0.35, 0.35),
        14,
        dt
      );
    }
    const dreamOpacity = W.activeSpellTimers.dreamwalkTimer > 0 ? 0.68 + Math.sin(t * 7) * 0.12 : 1.0;

    const wt = W.winxTransform && !W.isTitleMode && !isHouse ? W.winxTransform : null;
    const mt =
      !wt && W.merfolkTransform && W.merfolkUnlocked !== false && !W.isTitleMode && !isHouse
        ? W.merfolkTransform
        : null;
    const activeTransform = Boolean(wt || mt);
    const isFirstPerson = !W.isTitleMode && camPresetActive === 'first_person' && !activeTransform;
    const fishingActive = Boolean(W.fishing?.active && !W.isTitleMode && !isHouse && !activeTransform);
    this.playerRig.root.visible = !isFirstPerson || fishingActive || activeTransform;
    this.playerRig.headGroup.visible = !(fishingActive && isFirstPerson) || activeTransform;
    this.fishingStageGroup.visible = fishingActive;
    this.playerBoatGroup.visible = false;

    if (W.isTitleMode && lanternTree) {
      // Frame Hero Mochi & Companion beside Great Lantern Tree looking toward sweeping world vistas!
      const lx = lanternTree.x / T - 0.55;
      const lz = lanternTree.y / T + 2.25;
      const ly = getTerrainHeight3D(lx, lz, 'surface', W.B, W.SB, W.iceMap);
      this.playerRig.root.position.set(lx, ly, lz);
      updateMochiRig(this.playerRig, {
        look: W.playerLook,
        time: t,
        isMoving: false,
        isBlinking: t % 3.5 < 0.12,
        facingYaw: Math.sin(t * 0.35) * 0.32 - 0.2,
        headYaw: Math.sin(t * 0.52) * 0.16,
        scale: 1.05,
        opacity: 1,
        dt,
        moveSpeed: 0,
        emoteAnim: Math.sin(t * 0.35) > 0.45 ? 'wave' : 'idle',
      });
      this.companionRig.root.position.set(lx + 0.92, ly, lz + 0.14);
      updateCompanionRig(this.companionRig, W.companionId, t);
    } else if (fishingActive && W.fishing) {
      const fs = W.fishing;
      const ledgeGroundY = getTerrainHeight3D(fs.ledgeTx, fs.ledgeTz, layer, W.B, W.SB, W.iceMap, W.lilyMap);
      const waterSurfaceY = layer === 'glowdeep' ? -0.055 : Math.sin(t * 1.4) * 0.025;
      this.fishingLedgeGroup.position.set(fs.ledgeTx, ledgeGroundY, fs.ledgeTz);
      this.fishingLedgeGroup.rotation.y = fs.facingYaw;

      this.playerSmoothYaw = fs.facingYaw;
      this.playerRig.root.position.set(fs.ledgeTx, ledgeGroundY + 0.03, fs.ledgeTz);
      const fishEmote =
        fs.mode === 'celebrate' ? 'fish_celebrate' : fs.mode === 'reeling' ? 'fish_reel' : 'fish_idle';
      updateMochiRig(this.playerRig, {
        look: W.playerLook,
        time: t,
        isMoving: false,
        isBlinking: fs.mode === 'celebrate' ? false : t % 4 < 0.12,
        facingYaw: fs.facingYaw,
        headYaw: 0,
        scale: 0.92,
        opacity: dreamOpacity,
        dt,
        moveSpeed: 0,
        emoteAnim: fishEmote,
        fishingProgress: fs.reelProgress,
      });

      this.playerRig.root.updateWorldMatrix(true, true);
      if (this.playerRig.fishingRodTipMarker) {
        this.playerRig.fishingRodTipMarker.getWorldPosition(_v3);
      } else {
        _v3.set(
          fs.ledgeTx + Math.sin(fs.facingYaw) * 1.15,
          ledgeGroundY + 1.05,
          fs.ledgeTz + Math.cos(fs.facingYaw) * 1.15
        );
      }

      const pullFrac = fs.mode === 'reeling' ? fs.reelProgress * 0.44 : 0;
      const tugJitter = fs.mode === 'reeling' ? Math.sin(t * 14) * 0.11 : 0;
      const perpX = Math.cos(fs.facingYaw);
      const perpZ = -Math.sin(fs.facingYaw);
      const bobX = THREE.MathUtils.lerp(fs.waterTx, fs.ledgeTx, pullFrac) + perpX * tugJitter;
      const bobZ = THREE.MathUtils.lerp(fs.waterTz, fs.ledgeTz, pullFrac) + perpZ * tugJitter;
      const bobY =
        fs.mode === 'celebrate'
          ? Math.max(waterSurfaceY + 0.35, _v3.y - 0.58)
          : fs.mode === 'reeling'
          ? waterSurfaceY - 0.035 + Math.sin(t * 16) * 0.045
          : waterSurfaceY + Math.sin(t * 3.4) * 0.035;

      this.fishingBobberGroup.visible = fs.mode !== 'celebrate';
      this.fishingBobberGroup.position.set(bobX, bobY, bobZ);
      this.fishingBobberGroup.rotation.set(
        fs.mode === 'reeling' ? 0.38 : Math.sin(t * 2.8) * 0.12,
        fs.facingYaw,
        Math.cos(t * 3.1) * 0.1
      );

      // Update catenary fishing line between rod tip (_v3) and line target (_v3b)
      if (fs.mode === 'celebrate') {
        const celeb = fs.celebrateElapsed ?? 0.5;
        const arcLift = Math.sin(Math.min(1, celeb / 0.9) * Math.PI * 0.5);
        const fX = THREE.MathUtils.lerp(bobX, _v3.x, arcLift * 0.85);
        const fZ = THREE.MathUtils.lerp(bobZ, _v3.z, arcLift * 0.85);
        const fY = THREE.MathUtils.lerp(waterSurfaceY + 0.35, _v3.y - 0.38, arcLift) + Math.sin(t * 9) * 0.06;
        _v3b.set(fX, fY + 0.14, fZ);
        this.caughtFishGroup.visible = true;
        this.caughtFishGroup.position.set(fX, fY, fZ);
        this.caughtFishGroup.rotation.set(
          Math.sin(t * 10) * 0.22 - 0.25,
          fs.facingYaw + Math.PI * 0.5 + Math.sin(t * 5) * 0.35,
          Math.sin(t * 12) * 0.16
        );
        this.caughtFishTail.rotation.y = Math.sin(t * 22) * 0.42;
        this.caughtFishBodyMat.color.set(fs.caughtFishColor || '#ff9f43');
        for (let s = 0; s < this.caughtFishSparkles.length; s++) {
          const sp = this.caughtFishSparkles[s];
          const ang = t * 4.2 + (s / this.caughtFishSparkles.length) * Math.PI * 2;
          const rad = 0.34 + Math.sin(t * 6 + s) * 0.1;
          sp.position.set(Math.cos(ang) * rad, Math.sin(t * 5 + s * 1.4) * 0.22, Math.sin(ang) * rad);
          sp.rotation.set(t * 3, t * 4, s);
          sp.scale.setScalar(0.75 + Math.sin(t * 8 + s) * 0.35);
        }
      } else {
        this.caughtFishGroup.visible = false;
        _v3b.set(bobX, bobY + 0.16, bobZ);
      }

      const lineSag = fs.mode === 'idle' ? 0.16 : 0.025;
      for (let i = 0; i < 12; i++) {
        const u = i / 11;
        const idx3 = i * 3;
        this.fishingLinePositions[idx3] = THREE.MathUtils.lerp(_v3.x, _v3b.x, u);
        this.fishingLinePositions[idx3 + 1] =
          THREE.MathUtils.lerp(_v3.y, _v3b.y, u) - 4 * u * (1 - u) * lineSag;
        this.fishingLinePositions[idx3 + 2] = THREE.MathUtils.lerp(_v3.z, _v3b.z, u);
      }
      this.fishingLine.geometry.attributes.position.needsUpdate = true;

      // Water splash & concentric ripples around the bobber
      if (fs.mode === 'reeling') {
        if (t - this.lastFishingSplashTime > 0.16) {
          this.lastFishingSplashTime = t;
          this.spawnStepRipple(bobX, waterSurfaceY + 0.04, bobZ, 0.72, 0.62, 0xe8fbff);
        }
      } else if (fs.mode === 'idle') {
        if (t - this.lastFishingRippleTime > 1.15) {
          this.lastFishingRippleTime = t;
          this.spawnStepRipple(bobX, waterSurfaceY + 0.035, bobZ, 0.56, 1.05, 0xd8f8ff);
        }
      }

      // Cozy companion cheering next to the ledge!
      const compX = fs.ledgeTx - Math.cos(fs.facingYaw) * 0.95 - Math.sin(fs.facingYaw) * 0.35;
      const compZ = fs.ledgeTz + Math.sin(fs.facingYaw) * 0.95 - Math.cos(fs.facingYaw) * 0.35;
      const compY = getTerrainHeight3D(compX, compZ, layer, W.B, W.SB, W.iceMap, W.lilyMap);
      this.companionRig.root.position.set(compX, Math.max(ledgeGroundY - 0.1, compY), compZ);
      updateCompanionRig(this.companionRig, W.companionId, t, fs.facingYaw, fs.mode === 'celebrate');
    } else {
      const activePose = isHouse ? W.player.housePose ?? null : null;
      const outdoorPose = !isHouse ? W.player.outdoorPose ?? null : null;
      if (activePose) {
        this.playerSmoothYaw = activePose.facingYaw;
        this.playerHeadTurn = 0;
        this.playerRig.root.position.set(activePose.x / T, activePose.elevationY, activePose.y / T);
        if (!isFirstPerson) {
          updateMochiRig(this.playerRig, {
            look: W.playerLook,
            time: t,
            isMoving: false,
            isBlinking: activePose.mode === 'sleep' ? true : t % 4 < 0.12,
            facingYaw: activePose.facingYaw,
            headYaw: 0,
            scale: 0.92,
            opacity: dreamOpacity,
            dt,
            moveSpeed: 0,
            housePose: activePose.mode,
            houseSpotId: activePose.spotId,
          });
        }
      } else if (outdoorPose) {
        this.playerSmoothYaw = outdoorPose.facingYaw;
        this.playerHeadTurn = 0;
        const outBaseY = getActorGroundY3D(
          outdoorPose.x,
          outdoorPose.y,
          layer,
          W.B,
          W.SB,
          W.iceMap,
          W.lilyMap
        );
        this.playerRig.root.position.set(
          outdoorPose.x / T,
          outBaseY + outdoorPose.elevationY,
          outdoorPose.y / T
        );
        if (!isFirstPerson) {
          updateMochiRig(this.playerRig, {
            look: W.playerLook,
            time: t,
            isMoving: false,
            isBlinking: t % 4 < 0.12,
            facingYaw: outdoorPose.facingYaw,
            headYaw: Math.sin(t * 0.5) * 0.14,
            scale: 0.92,
            opacity: dreamOpacity,
            dt,
            moveSpeed: 0,
            housePose: outdoorPose.mode === 'sit' ? 'sit' : undefined,
          });
        }
      } else {
        const isSailingNow = Boolean(W.player.sailing) && isSurface && !isHouse && !activeTransform && !fishingActive;
        const sailScale = this.playerBoatGroup.scale.x || 2.1;
        const sailBaseY = -0.16;
        const sailBob = isSailingNow ? Math.sin(t * 2.15) * 0.05 : 0;
        const sailForwardX = Math.sin(this.playerSmoothYaw);
        const sailForwardZ = Math.cos(this.playerSmoothYaw);
        const sailSpdNorm = isSailingNow
          ? THREE.MathUtils.clamp(Math.hypot(W.player.vx || 0, W.player.vy || 0) / 260, 0, 1.35)
          : 0;
        this.playerBoatGroup.visible = isSailingNow;
        if (isSailingNow) {
          const bu = W.boatUpgrades;
          const hasUpgradeSail = Boolean(bu?.sail ?? W.hasBoatSail);
          const hasRudder = Boolean(bu?.rudder);
          const hasKeel = Boolean(bu?.keel);
          const hasJib = Boolean(bu?.jib);
          const hasHydroHull = Boolean(bu?.hull);
          this.playerBoatGroup.position.set(W.player.x / T, sailBaseY + sailBob, W.player.y / T);
          const rollDamp = hasKeel ? 0.65 : 1;
          const heelRoll =
            (THREE.MathUtils.clamp(-this.playerTurnRate * 0.065, -0.18, 0.18) + Math.cos(t * 1.9) * 0.025) *
            rollDamp;
          const bowPitch = (-0.022 * Math.min(1, sailSpdNorm) + Math.sin(t * 2.2) * 0.016) * rollDamp;
          this.playerBoatGroup.rotation.set(bowPitch, this.playerSmoothYaw, heelRoll);
          this.playerBoatGoldTrim.visible = hasUpgradeSail;
          this.playerBoatRudderL.visible = hasRudder;
          this.playerBoatRudderR.visible = hasRudder;
          this.playerBoatKeel.visible = hasKeel;
          if (hasRudder) {
            const rudderYaw = THREE.MathUtils.clamp(-this.playerTurnRate * 0.24, -0.45, 0.45);
            this.playerBoatRudderL.rotation.y = rudderYaw;
            this.playerBoatRudderR.rotation.y = rudderYaw;
          }
          this.playerBoatPennantMat.color.setHex(hasUpgradeSail ? 0xffd54f : 0xe6657c);
          this.playerBoatSailMesh.rotation.y = Math.sin(t * 1.8) * 0.1 - this.playerTurnRate * 0.06;
          const jibScaleBoost = hasJib ? 1.18 : 1;
          this.playerBoatSailMesh.scale.set(
            hasJib ? 1.08 : 1,
            1,
            (0.85 + Math.min(0.65, sailSpdNorm * 0.55)) * jibScaleBoost
          );
          this.playerBoatJibMesh.scale.set(1, hasJib ? 1.08 : 1, hasJib ? 1.12 : 1);
          this.playerBoatJibMesh.rotation.y = Math.sin(t * 2.4 + 0.6) * 0.12;
          this.playerBoatPennant.rotation.y = Math.sin(t * 4.5) * 0.24;
          this.playerBoatWheel.rotation.z = this.playerTurnRate * (hasRudder ? 0.85 : 0.6);
          this.playerBoatWakeMat.color.setHex(hasHydroHull ? 0x9cf8ff : 0xeafcff);
          this.playerBoatWakeMat.opacity =
            sailSpdNorm > 0.08 ? Math.min(hasHydroHull ? 0.82 : 0.68, sailSpdNorm * (hasHydroHull ? 0.62 : 0.52)) : 0;
          const wakeScale = (0.72 + sailSpdNorm * 0.55) * (hasHydroHull ? 1.18 : 1);
          this.playerBoatWakeL.scale.set(hasHydroHull ? 1.15 : 1, 1, wakeScale);
          this.playerBoatWakeR.scale.set(hasHydroHull ? 1.15 : 1, 1, wakeScale);
          // Place player standing flush on the raised stern quarterdeck right behind the brass helm wheel
          const sternAft = 0.4 * sailScale;
          const sternTopY = sailBaseY + 0.44 * sailScale + sailBob;
          this.playerRig.root.position.set(
            W.player.x / T - sailForwardX * sternAft,
            sternTopY,
            W.player.y / T - sailForwardZ * sternAft
          );
        } else {
          this.playerRig.root.position.set(W.player.x / T, pY, W.player.y / T);
        }
        if (!isFirstPerson) {
          const playerMoveSpeed =
            isSailingNow
              ? 0
              : W.player.vx !== undefined || W.player.vy !== undefined
              ? Math.min(2.2, Math.hypot(W.player.vx || 0, W.player.vy || 0) / 185)
              : W.player.isMoving
              ? W.player.isSprinting
                ? 1.55
                : 1.0
              : 0;
          const wtForm = resolveWingForm(W.playerLook);
          const mtForm = resolveMerfolkForm(W.playerLook);
          const wtEval = wt ? evaluateWingTransform(wt.progress, wtForm, W.playerLook.wingStyle) : null;
          const mtEval = mt ? evaluateMerfolkTransform(mt.progress, mtForm, W.playerLook.merfolkTailStyle) : null;
          const txLift = wtEval ? wtEval.lift : mtEval ? mtEval.lift : 0;
          const txSpin = wtEval ? wtEval.spinYaw : mtEval ? mtEval.spinYaw : 0;
          const txOffX = wtEval ? wtEval.heroOffsetX : mtEval ? mtEval.heroOffsetX : 0;
          const txOffZ = wtEval ? wtEval.heroOffsetZ : mtEval ? mtEval.heroOffsetZ : 0;
          const txPitch = wtEval ? wtEval.heroPitch : mtEval ? mtEval.heroPitch : 0;
          const txRoll = wtEval ? wtEval.heroRoll : mtEval ? mtEval.heroRoll : 0;
          const txEmote = wtEval ? wtEval.emote : mtEval ? mtEval.emote : isSailingNow ? 'idle' : undefined;
          const txGlowBoost = wtEval ? wtEval.glowBoost : mtEval ? mtEval.glowBoost : 0;
          if (wtEval || mtEval) {
            this.playerRig.root.position.set(
              W.player.x / T + txOffX,
              pY + txLift,
              W.player.y / T + txOffZ
            );
            this.playerRig.root.rotation.x = txPitch;
            this.playerRig.root.rotation.z = txRoll;
          } else {
            this.playerRig.root.rotation.x = 0;
            this.playerRig.root.rotation.z = 0;
          }
          const anyTx = Boolean(wtEval || mtEval);
          const showWingsForTx = Boolean(wtEval && wtEval.parts.wings > 0.01);
          const showMerfolkForTx = Boolean(
            mtEval &&
              (mtEval.parts.tail > 0.01 ||
                mtEval.parts.outfit > 0.01 ||
                mtEval.parts.bracers > 0.01 ||
                mtEval.parts.hair > 0.01)
          );
          const glowTailWanted = !anyTx && !isSailingNow && layer === 'glowdeep' && Boolean(W.player.swim) && !isHouse;
          if (glowTailWanted) {
            this.playerGlowTailReveal = THREE.MathUtils.damp(this.playerGlowTailReveal, 1.0, 9.5, dt);
          } else if (!mtEval) {
            this.playerGlowTailReveal = 0;
          }
          updateMochiRig(this.playerRig, {
            look: W.playerLook,
            time: t,
            isMoving: anyTx || isSailingNow ? false : W.player.isMoving,
            isBlinking: anyTx ? false : t % 4 < 0.12,
            facingYaw: this.playerSmoothYaw + txSpin,
            headYaw: anyTx ? 0 : this.playerHeadTurn,
            scale: 0.92,
            opacity: dreamOpacity,
            isSwimming: anyTx || isSailingNow ? false : Boolean(W.player.swim),
            useMerfolkTail: glowTailWanted,
            isDiving: anyTx || isSailingNow ? false : Boolean(W.player.dive) || Boolean(W.player.isDivingPose),
            isGliding: anyTx || isSailingNow ? false : Boolean(W.player.isGliding),
            isWingFlapping: wtEval ? wtEval.phase === 'wings' || wtEval.phase === 'pose' : mtEval || isSailingNow ? false : Boolean(W.player.isWingFlapping),
            isFlying: wtEval ? wtEval.phase === 'wings' || wtEval.phase === 'pose' : mtEval || isSailingNow ? false : Boolean(W.player.isFlying),
            isSprinting: anyTx || isSailingNow ? false : Boolean(W.player.isSprinting),
            turnRate: anyTx ? 0 : this.playerTurnRate,
            jumpZ: isSailingNow || anyTx ? 0 : (W.player.z || 0) / T,
            jumpVy: isSailingNow ? 0 : (W.player.vz || 0) / T,
            dt,
            moveSpeed: anyTx ? 0 : playerMoveSpeed,
            emoteAnim: txEmote,
            cloudWings:
              Boolean(W.player.sky) ||
              Boolean(W.player.isFlying) ||
              Boolean(W.player.isGliding) ||
              Boolean(W.player.isWingFlapping) ||
              (W.activeSpellTimers.thermalGlideTimer ?? 0) > 0,
            forceShowWings: wtEval ? showWingsForTx : undefined,
            wingRevealScale: wtEval ? wtEval.parts.wings : undefined,
            wingPartReveals: wtEval ? wtEval.parts : undefined,
            forceShowMerfolk: mtEval ? showMerfolkForTx : undefined,
            merfolkUnlocked: Boolean(W.merfolkUnlocked) || glowTailWanted,
            merfolkRevealScale: mtEval ? mtEval.parts.tail : glowTailWanted ? Math.max(0.18, this.playerGlowTailReveal) : undefined,
            merfolkPartReveals: mtEval ? mtEval.parts : undefined,
            merfolkStudioPreview: mtEval ? showMerfolkForTx : undefined,
            transformGlowBoost: anyTx ? txGlowBoost : undefined,
            thermalWings: (W.activeSpellTimers.thermalGlideTimer ?? 0) > 0,
            spellCastAge: W.spellCastTime !== undefined ? t - W.spellCastTime : 99,
            comboAura: W.comboStreak ?? 0,
          });
        }
      }

      if (!fishingActive) {
        const isSailingComp = Boolean(W.player.sailing) && isSurface && !isHouse && !activeTransform;
        const compSailScale = this.playerBoatGroup.scale.x || 2.1;
        const compFwd = 0.56 * compSailScale;
        const compSide = 0.24 * compSailScale;
        const compTx = isSailingComp
          ? W.player.x / T + Math.sin(this.playerSmoothYaw) * compFwd + Math.cos(this.playerSmoothYaw) * compSide
          : W.companionPos.x / T;
        const compTz = isSailingComp
          ? W.player.y / T + Math.cos(this.playerSmoothYaw) * compFwd - Math.sin(this.playerSmoothYaw) * compSide
          : W.companionPos.y / T;
        const compY = isSailingComp
          ? -0.16 + 0.3175 * compSailScale + Math.sin(t * 2.15) * 0.05
          : isHouse
          ? resolveHouseElevation(W.companionPos.x, W.companionPos.y, houseFloorY)
          : getActorGroundY3D(W.companionPos.x, W.companionPos.y, layer, W.B, W.SB, W.iceMap, W.lilyMap);
        this.companionRig.root.position.set(compTx, compY, compTz);
        const cdx = this.hasLastComp ? compTx - this.lastCompX : 0;
        const cdz = this.hasLastComp ? compTz - this.lastCompZ : 0;
        const cDist = Math.hypot(cdx, cdz);
        const isCompMoving = cDist > 0.012;
        if (isCompMoving) {
          const targetCompYaw = Math.atan2(cdx, cdz);
          const diff = ((targetCompYaw - this.compSmoothYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          this.compSmoothYaw += diff * Math.min(1, 12 * dt);
        } else if (dLen > 0.01) {
          const targetCompYaw = this.playerSmoothYaw;
          const diff = ((targetCompYaw - this.compSmoothYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          this.compSmoothYaw += diff * Math.min(1, 5 * dt);
        }
        this.lastCompX = compTx;
        this.lastCompZ = compTz;
        this.hasLastComp = true;
        updateCompanionRig(this.companionRig, W.companionId, t, this.compSmoothYaw, isCompMoving);
      }
    }

    // Active Player Light in dark realms / subtle warm clarity underwater + luminous companion lantern boost
    this.playerLight.position.set(focusX, focusY + 1.4, focusZ);
    const hasLuminousComp =
      W.companionId === 'moth' || W.companionId === 'gloom' || W.companionId === 'frog';
    const compLightBonus = hasLuminousComp
      ? layer === 'glowdeep' || layer === 'moonroad'
        ? 0.65
        : 0.25
      : 0;
    this.playerLight.intensity =
      (layer === 'glowdeep' || layer === 'moonroad' ? 1.85 : layer === 'dive' ? 0.5 : 0.35) +
      compLightBonus;

    // Animate reusable 3D Transformation Stage VFX rig + live palette lighting
    const spellCastAge = W.spellCastTime !== undefined ? Math.max(0, t - W.spellCastTime) : 99;
    let spellFlashDecay = spellCastAge < 0.85 ? Math.pow(1 - spellCastAge / 0.85, 1.85) : 0;
    let txMagicColor = W.spellCastColor || '#ffd23f';
    if ((wt || mt) && !W.isTitleMode) {
      const txForm = wt ? resolveWingForm(W.playerLook) : resolveMerfolkForm(W.playerLook);
      const isMaleTx = txForm === 'male';
      const txEval = wt
        ? evaluateWingTransform(wt.progress, txForm, W.playerLook.wingStyle)
        : evaluateMerfolkTransform(mt!.progress, txForm, W.playerLook.merfolkTailStyle);
      const prof = txEval.profile;
      const px = W.player.x / T;
      const pz = W.player.y / T;
      let col1Hex: string;
      let col2Hex: string;
      let glowHex: string;
      if (wt) {
        const wDef = getWingStyleDef(W.playerLook.wingStyle);
        col1Hex = W.playerLook.wingCol1 || wDef.defaultCol1;
        col2Hex = W.playerLook.wingCol2 || wDef.defaultCol2;
        glowHex = W.playerLook.wingGlowCol || wDef.defaultGlow;
      } else {
        const mDef = getMerfolkTailStyleDef(W.playerLook.merfolkTailStyle);
        col1Hex = W.playerLook.merfolkTailCol1 || mDef.defaultCol1;
        col2Hex = W.playerLook.merfolkTailCol2 || mDef.defaultCol2;
        glowHex = W.playerLook.merfolkGlowCol || mDef.defaultGlow;
      }

      this.txStageGroup.visible = true;
      this.txStageGroup.position.set(
        px + txEval.heroOffsetX * 0.45,
        pY + txEval.lift * 0.25,
        pz + txEval.heroOffsetZ * 0.45
      );

      // Pocket-dimension anime backdrop dome tailored to active variation
      this.txBackdropMesh.visible = txEval.backdropAlpha > 0.01;
      this.txBackdropMat.uniforms.uTime.value = t;
      this.txBackdropMat.uniforms.uAlpha.value = txEval.backdropAlpha;
      this.txBackdropMat.uniforms.uCol1.value.set(col1Hex);
      this.txBackdropMat.uniforms.uCol2.value.set(col2Hex);
      this.txBackdropMat.uniforms.uGlow.value.set(glowHex);
      this.txBackdropMat.uniforms.uDarkBase.value.set(prof.backdropDarkHex);
      this.txBackdropMat.uniforms.uIsMale.value = isMaleTx ? 1.0 : 0.0;
      this.txBackdropMat.uniforms.uIsMerfolk.value = mt ? 1.0 : 0.0;
      this.txBackdropMat.uniforms.uMode.value = prof.backdropMode;
      this.txBackdropMat.uniforms.uRayFreq.value = prof.backdropRayFreq;

      // Reposition sigil according to variation (floor / behind hero like rose window / overhead halo)
      this.txSigilGroup.visible = txEval.runeAlpha > 0.02;
      const sigilScale = 0.85 + txEval.runeAlpha * 0.56 + (txEval.shockwave > 0 ? txEval.shockwave * 0.55 : 0);
      this.txSigilGroup.scale.setScalar(sigilScale);
      if (prof.sigilPlacement === 'behind_hero') {
        const backDist = 1.35;
        this.txSigilGroup.position.set(
          -Math.sin(this.playerSmoothYaw) * backDist,
          txEval.lift * 0.82 + 1.08,
          -Math.cos(this.playerSmoothYaw) * backDist
        );
        this.txSigilGroup.rotation.set(Math.PI * 0.5, this.playerSmoothYaw, t * prof.helixDir * 0.72);
        this.txSigilStar.rotation.y = -t * prof.helixDir * 1.4;
      } else if (prof.sigilPlacement === 'overhead_halo') {
        this.txSigilGroup.position.set(0, txEval.lift * 0.82 + 2.35, 0);
        this.txSigilGroup.rotation.set(0.12, t * prof.helixDir * 0.85, 0);
        this.txSigilStar.rotation.y = -t * prof.helixDir * 1.8;
      } else {
        this.txSigilGroup.position.set(0, 0.0, 0);
        this.txSigilGroup.rotation.set(0, t * prof.helixDir * (1.05 + Math.abs(prof.astrolabeSpeed) * 0.22), 0);
        this.txSigilStar.rotation.y = -t * prof.helixDir * (isMaleTx ? 2.6 : 2.1);
      }
      this.txSigilOuterMat.color.set(glowHex);
      this.txSigilOuterMat.opacity = txEval.runeAlpha * 0.94;
      this.txSigilInnerMat.color.set(col1Hex);
      this.txSigilInnerMat.opacity = txEval.runeAlpha * 0.84;
      this.txSigilDiskMat.color.set(col2Hex);
      this.txSigilDiskMat.opacity = txEval.runeAlpha * 0.26;

      // Triple counter-rotating tilted 3D astrolabe rings with distinct layout per variation
      this.txAstrolabeGroup.visible = txEval.astrolabeAlpha > 0.02;
      this.txAstrolabeGroup.position.y =
        prof.astrolabeLayout === 'halo_crown'
          ? txEval.lift * 0.82 + 1.82
          : txEval.lift * 0.72 + 0.98;
      const astroScale = (0.78 + txEval.astrolabeAlpha * 0.34 + txEval.shockwave * 0.65) * prof.astrolabeScale;
      this.txAstrolabeGroup.scale.setScalar(astroScale);
      const baseTiltX =
        prof.astrolabeLayout === 'vertical_gate'
          ? [Math.PI * 0.5, Math.PI * 0.5, Math.PI * 0.5]
          : prof.astrolabeLayout === 'flat_rings'
          ? [0.06, -0.04, 0.08]
          : prof.astrolabeLayout === 'halo_crown'
          ? [Math.PI * 0.08, -Math.PI * 0.06, Math.PI * 0.1]
          : prof.astrolabeLayout === 'tilted_x'
          ? [Math.PI * 0.38, -Math.PI * 0.38, Math.PI * 0.5]
          : [Math.PI * 0.24, -Math.PI * 0.31, Math.PI * 0.14];
      const baseTiltZ =
        prof.astrolabeLayout === 'vertical_gate'
          ? [0.0, 0.0, 0.0]
          : prof.astrolabeLayout === 'tilted_x'
          ? [0.78, -0.78, 0.0]
          : [0.25, -0.35, 0.62];
      for (let i = 0; i < this.txAstrolabeRings.length; i++) {
        const ring = this.txAstrolabeRings[i];
        const dir = (i % 2 === 0 ? 1 : -1) * prof.helixDir;
        const speed = prof.astrolabeSpeed + i * 0.55 + (txEval.subBeat === 'body' ? 1.4 : 0);
        ring.rotation.x = baseTiltX[i] * (prof.astrolabeLayout === 'sphere' ? prof.astrolabeTiltMult : 1);
        ring.rotation.z =
          prof.astrolabeLayout === 'vertical_gate'
            ? t * speed * dir * 0.65
            : baseTiltZ[i] * prof.astrolabeSpread;
        ring.rotation.y =
          prof.astrolabeLayout === 'vertical_gate'
            ? this.playerSmoothYaw
            : t * speed * dir;
        if (prof.astrolabeLayout === 'vertical_gate') {
          ring.position.set(0, 0, -0.95 - i * 0.42);
        } else if (prof.astrolabeLayout === 'flat_rings') {
          ring.position.set(0, (i - 1) * 0.62, 0);
        } else {
          ring.position.set(0, 0, 0);
        }
        const mat = this.txAstrolabeMats[i];
        mat.color.set(i === 0 ? glowHex : i === 1 ? col1Hex : isMaleTx ? '#ffe48f' : col2Hex);
        mat.opacity = txEval.astrolabeAlpha * (i === 0 ? 0.88 : i === 1 ? 0.74 : 0.64);
      }

      // Sweeping morph ring follows exact transformed body zone & sweep pattern!
      this.txMorphRingGroup.visible = txEval.ringAlpha > 0.02;
      this.txMorphRingGroup.position.y = txEval.lift * 0.75 + txEval.ringY;
      this.txMorphRingGroup.rotation.y = t * prof.helixDir * (4.2 + Math.abs(prof.helixSpeed) * 0.35);
      const mrPulse = 0.94 + Math.sin(t * 15) * 0.09 + txEval.glowBoost * 0.18;
      this.txMorphRingGroup.scale.set(mrPulse, prof.ringMode === 'scan_grid' ? 0.5 : 1, mrPulse);
      this.txMorphRingMat.color.set(glowHex);
      this.txMorphRingMat.opacity = txEval.ringAlpha * 0.98;
      this.txMorphInnerMat.color.set(col1Hex);
      this.txMorphInnerMat.opacity = txEval.ringAlpha * 0.54;

      // Twin spiral ribbons customized per helixMode
      this.txHelixGroup.visible = txEval.helixAlpha > 0.02;
      this.txHelixGroup.position.y = txEval.lift * 0.65;
      this.txHelixGroup.rotation.y = t * prof.helixSpeed;
      const hTight =
        (txEval.subBeat === 'body' ? 0.82 : txEval.subBeat === 'burst' ? 1.28 : 0.92) *
        prof.helixRadiusMult;
      const hScale = hTight + Math.sin(t * 7) * 0.07;
      if (prof.helixMode === 'flat_rings') {
        this.txHelixGroup.rotation.x = Math.sin(t * 3.5) * 0.32;
        this.txHelixGroup.scale.set(hScale * 1.18, 0.58 * prof.helixStretchY, hScale * 1.18);
      } else if (prof.helixMode === 'chaotic') {
        this.txHelixGroup.rotation.x = Math.sin(t * 5.2) * 0.25;
        this.txHelixGroup.rotation.z = Math.cos(t * 4.4) * 0.22;
        this.txHelixGroup.scale.set(hScale, (1 + txEval.helixAlpha * 0.2) * prof.helixStretchY, hScale);
      } else if (prof.helixMode === 'tight_whip') {
        this.txHelixGroup.rotation.x = 0;
        this.txHelixGroup.rotation.z = 0;
        this.txHelixGroup.scale.set(hScale * 0.82, (1.1 + txEval.helixAlpha * 0.25) * prof.helixStretchY, hScale * 0.82);
      } else {
        this.txHelixGroup.rotation.x = 0;
        this.txHelixGroup.rotation.z = 0;
        this.txHelixGroup.scale.set(hScale, (1 + txEval.helixAlpha * 0.2) * prof.helixStretchY, hScale);
      }
      this.txHelixAMat.color.set(col1Hex);
      this.txHelixAMat.opacity = txEval.helixAlpha * 0.84;
      this.txHelixBMat.color.set(glowHex);
      this.txHelixBMat.opacity = txEval.helixAlpha * 0.88;

      // Radiant Back-Halo Starburst silhouette tailored to backBurstStyle
      this.txBackBurstGroup.visible = txEval.haloBurst > 0.02;
      if (this.txBackBurstGroup.visible) {
        this.txBackBurstGroup.position.set(0, txEval.lift * 0.82 + 1.05, 0);
        this.txBackBurstGroup.rotation.set(0, this.playerSmoothYaw, t * prof.helixDir * (isMaleTx ? 0.95 : -0.68));
        const bScale = 0.6 + txEval.haloBurst * (isMaleTx ? 1.18 : 1.08);
        this.txBackBurstGroup.scale.set(bScale, bScale, 1);
        this.txBackBurstMat.color.set(glowHex);
        this.txBackBurstMat.opacity = txEval.haloBurst * 0.56;
        for (let i = 0; i < this.txBackBurstBlades.length; i++) {
          const bl = this.txBackBurstBlades[i];
          const pulse = (i % 2 === 0 ? 1.12 : 0.84) + Math.sin(t * 10 + i) * 0.1;
          if (prof.backBurstStyle === 'cyber_cross') {
            bl.scale.set(i % 2 === 0 ? 0.72 : 0.28, i % 2 === 0 ? 1.38 : 0.55, 0.7);
          } else if (prof.backBurstStyle === 'flame_crown') {
            bl.scale.set(1.25, pulse * (i < 5 ? 1.32 : 0.7), 1.0);
          } else if (prof.backBurstStyle === 'petal_bloom') {
            bl.scale.set(1.85, pulse * 0.82, 0.5);
          } else if (prof.backBurstStyle === 'moon_crescent') {
            bl.scale.set(0.9, i < 4 ? pulse * 1.18 : 0.32, 0.6);
          } else if (prof.backBurstStyle === 'halo_ring') {
            bl.scale.set(1.3, 0.58 + Math.sin(t * 8 + i) * 0.08, 0.6);
          } else {
            bl.scale.set(isMaleTx ? 1.2 : 0.9, pulse, isMaleTx ? 1.0 : 0.8);
          }
        }
      }

      // Prism/Pearl Cocoon Sphere swelling before shatter reveal
      this.txCocoonMesh.visible = txEval.cocoonAlpha > 0.02;
      if (this.txCocoonMesh.visible) {
        this.txCocoonMesh.position.y = txEval.lift * 0.82 + 0.96;
        const cScale = 0.72 + txEval.cocoonAlpha * 0.56 + txEval.shardBurst * 1.45;
        this.txCocoonMesh.scale.setScalar(cScale);
        this.txCocoonMat.color.set(col1Hex);
        this.txCocoonMat.opacity = txEval.cocoonAlpha * 0.16;
      }

      // 24 radial shatter shards with unique shape & burst trajectory per variation!
      const showShards = txEval.shardBurst > 0.01 && txEval.shardBurst < 0.99;
      for (let i = 0; i < this.txShards.length; i++) {
        const sh = this.txShards[i];
        sh.visible = showShards && i < prof.shardCount;
        if (!sh.visible) continue;
        const sb = txEval.shardBurst;
        const basePhi = (i / this.txShards.length) * Math.PI * 2 + (i % 3) * 0.35;
        const elev = ((i % 5) - 2) * 0.34;
        const dist = 0.55 + Math.pow(Math.max(0, sb), 0.78) * (3.6 + (i % 4) * 0.72);
        let sxPos = 0;
        let syPos = 0;
        let szPos = 0;
        if (prof.shardTrajectory === 'fountain_up') {
          sxPos = Math.cos(basePhi) * dist * 0.62;
          syPos = txEval.lift * 0.5 + 0.25 + sb * (3.8 + (i % 4) * 0.6);
          szPos = Math.sin(basePhi) * dist * 0.62;
        } else if (prof.shardTrajectory === 'cascade_down') {
          sxPos = Math.cos(basePhi) * dist * 0.85;
          syPos = txEval.lift + 2.8 - sb * (2.6 + (i % 3) * 0.5);
          szPos = Math.sin(basePhi) * dist * 0.85;
        } else if (prof.shardTrajectory === 'vortex' || prof.shardTrajectory === 'spiral_burst') {
          const vPhi = basePhi + sb * Math.PI * (prof.shardTrajectory === 'vortex' ? 2.8 : 1.6) * prof.helixDir;
          sxPos = Math.cos(vPhi) * dist * 0.9;
          syPos = txEval.lift * 0.7 + 0.65 + (elev * 1.4 + sb * 1.6);
          szPos = Math.sin(vPhi) * dist * 0.9;
        } else if (prof.shardTrajectory === 'ring_plane') {
          sxPos = Math.cos(basePhi) * dist * 1.15;
          syPos = txEval.lift * 0.8 + 0.98 + (i % 2 === 0 ? 0.14 : -0.14);
          szPos = Math.sin(basePhi) * dist * 1.15;
        } else {
          sxPos = Math.cos(basePhi) * Math.cos(elev) * dist;
          syPos = txEval.lift * 0.8 + 0.98 + Math.sin(elev) * dist + sb * 0.5;
          szPos = Math.sin(basePhi) * Math.cos(elev) * dist;
        }
        sh.position.set(sxPos, syPos, szPos);
        sh.rotation.set(t * 6.5 + i, t * 5.2 - i, i * 0.8);
        const sSc = (1 - sb * 0.55) * (0.85 + (i % 3) * 0.32);
        if (prof.shardShape === 'petal') sh.scale.set(sSc * 1.45, sSc * 1.15, sSc * 0.25);
        else if (prof.shardShape === 'feather') sh.scale.set(sSc * 0.65, sSc * 2.4, sSc * 0.22);
        else if (prof.shardShape === 'cube') sh.scale.set(sSc * 1.1, sSc * 1.1, sSc * 1.1);
        else if (prof.shardShape === 'blade') sh.scale.set(sSc * 0.42, sSc * 2.6, sSc * 0.42);
        else if (prof.shardShape === 'bubble') sh.scale.setScalar(sSc * 1.25);
        else if (prof.shardShape === 'ember') sh.scale.set(sSc * 0.8, sSc * 1.65, sSc * 0.8);
        else sh.scale.set(isMaleTx ? sSc * 0.65 : sSc * 1.15, sSc * 1.7, sSc * 0.5);
        const sm = this.txShardMats[i];
        sm.color.set(i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? glowHex : col1Hex);
        sm.opacity = (1 - sb) * 0.95;
      }

      // Vertical radiant pillar tuned by pillarWidthMult
      this.txPillarMesh.visible = txEval.pillarAlpha > 0.02;
      this.txPillarMat.color.set(glowHex);
      this.txPillarMat.opacity = Math.min(0.28, txEval.pillarAlpha * 0.18);
      const pRad = (0.82 + txEval.shockwave * 0.95) * prof.pillarWidthMult;
      this.txPillarMesh.scale.set(pRad, 1, pRad);

      // Burst shockwave ring when wings blossom / fluke awakens
      this.txShockwaveMesh.visible = txEval.shockwave > 0.01 && txEval.shockwave < 0.99;
      if (this.txShockwaveMesh.visible) {
        const swScale = 0.52 + txEval.shockwave * 4.85;
        this.txShockwaveMesh.position.y = txEval.lift * 0.78 + 0.88;
        this.txShockwaveMesh.scale.setScalar(swScale);
        this.txShockwaveMat.color.set(glowHex);
        this.txShockwaveMat.opacity = (1 - txEval.shockwave) * 0.96;
      }

      // Orbiting elemental motes with unique per-variation trajectories
      const pNorm = wt ? wt.progress : mt!.progress;
      const moteAlpha = pNorm < 0.08 ? pNorm / 0.08 : pNorm > 0.92 ? (1 - pNorm) / 0.08 : 1;
      for (let i = 0; i < this.txMotes.length; i++) {
        const ang = t * prof.helixDir * (3.0 + Math.abs(prof.helixSpeed) * 0.2) + (i / this.txMotes.length) * Math.PI * 2;
        const cycle = (t * (prof.moteTrajectory === 'rise_fast' ? 1.85 : 1.0) + i / this.txMotes.length) % 1;
        const rad = 0.68 + (i % 3) * 0.28 + txEval.shockwave * 1.65;
        const mote = this.txMotes[i];
        let mx = Math.cos(ang) * rad;
        let my = txEval.lift * 0.4 + 0.12 + cycle * 2.25;
        let mz = Math.sin(ang) * rad;
        if (prof.moteTrajectory === 'snow_drift' || prof.moteTrajectory === 'meteor_fall') {
          my = txEval.lift + 2.65 - cycle * 2.6;
          mx += Math.sin(t * 2.4 + i) * 0.35;
        } else if (prof.moteTrajectory === 'orbit_flat') {
          my = txEval.lift * 0.7 + 0.92 + Math.sin(ang * 2 + i) * 0.22;
        } else if (prof.moteTrajectory === 'bounce_bubble') {
          mx += Math.sin(t * 4.5 + i * 1.7) * 0.18;
          my = txEval.lift * 0.4 + 0.1 + cycle * 2.15 + Math.sin(cycle * Math.PI * 3) * 0.08;
        } else if (prof.moteTrajectory === 'swarm') {
          mx = Math.cos(ang * 1.3 + Math.sin(t * 2.5 + i)) * (rad * 1.1);
          my = txEval.lift * 0.5 + 0.8 + Math.sin(t * 3.1 + i * 2.1) * 0.85;
          mz = Math.sin(ang * 1.3 + Math.cos(t * 2.5 + i)) * (rad * 1.1);
        }
        mote.position.set(mx, my, mz);
        mote.rotation.set(t * 2.8 + i, t * 3.4, i);
        const sc = 0.7 + Math.sin(cycle * Math.PI) * 0.85 + txEval.glowBoost * 0.26;
        mote.scale.setScalar(sc);
        const mMat = this.txMoteMats[i];
        mMat.color.set(i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? glowHex : col1Hex);
        mMat.opacity = moteAlpha * Math.sin(cycle * Math.PI) * 0.96;
      }

      // Dramatic dynamic anime lighting illuminating hair sheen, scales & armor bevels
      this.spellCastLight.position.set(px, pY + txEval.lift + 1.25, pz);
      this.spellCastLight.color.set(glowHex);
      this.spellCastLight.intensity = 2.6 + txEval.glowBoost * 2.8 + (txEval.shockwave > 0 ? (1 - txEval.shockwave) * 3.4 : 0);
      spellFlashDecay = Math.min(0.75, txEval.cutFlash * 0.48 + txEval.glowBoost * 0.22 + (txEval.shockwave > 0 ? (1 - txEval.shockwave) * 0.42 : 0));
      txMagicColor = glowHex;
    } else {
      this.txStageGroup.visible = false;
      // Spell Cast Transient Impact PointLight & Post-Process Flare Decay
      if (spellFlashDecay > 0.005 && !W.isTitleMode) {
        this.spellCastLight.position.set(
          W.player.x / T,
          pY + (W.player.z || 0) / T + 1.15,
          W.player.y / T
        );
        this.spellCastLight.color.set(W.spellCastColor || '#ffd23f');
        this.spellCastLight.intensity = spellFlashDecay * (2.6 + Math.min(2.0, (W.comboStreak ?? 0) * 0.28));
      } else {
        this.spellCastLight.intensity = 0;
      }
    }

    // Move target ring
    if (W.player.moveTarget && !W.isTitleMode) {
      const mt = W.player.moveTarget;
      const my = isHouse
        ? resolveHouseElevation(mt.x, mt.y, houseFloorY)
        : getActorGroundY3D(mt.x, mt.y, layer, W.B, W.SB, W.iceMap);
      this.moveMarkerGroup.visible = true;
      this.moveMarkerGroup.position.set(mt.x / T, Math.max(-0.02, my) + 0.04, mt.y / T);
      this.moveMarkerRing.scale.setScalar(1 + Math.sin(t * 7) * 0.16);
    } else {
      this.moveMarkerGroup.visible = false;
    }

    // Active Player Spell Ring, Orbiters, 3D Beacons, Magnet Tethers, Echo Compass, Dawn Pillar & Frost Glow Constellations
    const timers = W.activeSpellTimers;
    const pElevationY = pY + (W.player.z || 0) / T;
    const hasAuraSpell =
      !W.isTitleMode &&
      (timers.dawnTimer > 0 ||
        timers.warmthTimer > 0 ||
        timers.dreamwalkTimer > 0 ||
        timers.tideTimer > 0 ||
        timers.moonPullTimer > 0 ||
        timers.hugTimer > 0);
    this.spellAuraRing.visible = hasAuraSpell;
    this.spellAuraRing2.visible = hasAuraSpell;
    if (hasAuraSpell) {
      const px = W.player.x / T;
      const pz = W.player.y / T;
      this.spellAuraRing.position.set(px, Math.max(-0.02, pElevationY) + 0.08, pz);
      this.spellAuraRing2.position.set(px, Math.max(-0.02, pElevationY) + 0.14, pz);
      this.spellAuraRing.rotation.y = t * 1.4;
      this.spellAuraRing2.rotation.y = -t * 2.2;
      const rMat = this.spellAuraRing.material as THREE.MeshBasicMaterial;
      const rMat2 = this.spellAuraRing2.material as THREE.MeshBasicMaterial;
      if (timers.dawnTimer > 0) {
        rMat.color.setHex(0xffd75a);
        rMat2.color.setHex(0xff9f43);
        this.spellAuraRing.scale.setScalar(2.1 + Math.sin(t * 4) * 0.1);
        this.spellAuraRing2.scale.setScalar(1.45 + Math.cos(t * 5) * 0.08);
      } else if (timers.dreamwalkTimer > 0) {
        rMat.color.setHex(0xbe91ff);
        rMat2.color.setHex(0xe2d4ff);
        this.spellAuraRing.scale.setScalar(1.0 + Math.sin(t * 3.5) * 0.08);
        this.spellAuraRing2.scale.setScalar(0.85);
      } else if (timers.tideTimer > 0) {
        rMat.color.setHex(0x52d6c6);
        rMat2.color.setHex(0xb8f2ff);
        this.spellAuraRing.scale.setScalar(0.95 + Math.sin(t * 6) * 0.1);
        this.spellAuraRing2.scale.setScalar(0.72 + Math.cos(t * 6) * 0.08);
      } else if (timers.moonPullTimer > 0) {
        rMat.color.setHex(0xb48cff);
        rMat2.color.setHex(0xffd23f);
        const shrink = 1.25 - ((t * 0.9) % 0.85);
        this.spellAuraRing.scale.setScalar(shrink);
        this.spellAuraRing2.scale.setScalar(1.3 - shrink * 0.4);
      } else if (timers.hugTimer > 0) {
        rMat.color.setHex(0xff7aa8);
        rMat2.color.setHex(0xffd6e6);
        this.spellAuraRing.scale.setScalar(0.95 + Math.sin(t * 4) * 0.06);
        this.spellAuraRing2.scale.setScalar(0.75);
      } else {
        rMat.color.setHex(0xff8c42);
        rMat2.color.setHex(0xffd23f);
        this.spellAuraRing.scale.setScalar(1.22 + Math.sin(t * 7) * 0.09);
        this.spellAuraRing2.scale.setScalar(0.9);
      }
    }

    // Dawn Break Rising Solar Pillar & Corona
    this.dawnSunGroup.visible = !W.isTitleMode && timers.dawnTimer > 0;
    if (this.dawnSunGroup.visible) {
      this.dawnSunGroup.position.set(W.player.x / T, Math.max(-0.02, pElevationY), W.player.y / T);
      this.dawnSunGroup.rotation.y = t * 0.8;
      this.dawnPillarMat.opacity = 0.16 + Math.sin(t * 3.5) * 0.05;
      this.dawnCoronaMat.opacity = 0.44 + Math.cos(t * 4) * 0.12;
    }

    const fbVar = getSeasonalSpellVariant('frost_bridge', W.season);
    const ssVar = getSeasonalSpellVariant('star_sense', W.season);
    const pxW = W.player.x / T;
    const pzW = W.player.y / T;
    for (let k = 0; k < 3; k++) {
      // Sculpted Spinning Ice Shield Blades (Frost Bridge)
      const fm = this.frostOrbiters[k];
      fm.visible = !W.isTitleMode && timers.frostShieldTimer > 0;
      if (fm.visible) {
        const ang = t * 2.9 + (k * Math.PI * 2) / 3;
        fm.position.set(pxW + Math.cos(ang) * 0.88, pElevationY + 0.48 + Math.sin(t * 4 + k) * 0.06, pzW + Math.sin(ang) * 0.88);
        fm.rotation.set(0.25, -ang, t * 2.2);
        if (fbVar?.orbiterColor) {
          const bladeMat = (fm.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
          bladeMat.color.set(fbVar.orbiterColor);
          bladeMat.emissive.set(fbVar.orbiterAccent || fbVar.orbiterColor);
        }
      }

      // Sculpted 5-Point Crown Stars hovering as a royal crown (Star Sense)
      const sm = this.starOrbiters[k];
      sm.visible = !W.isTitleMode && timers.starSenseTimer > 0;
      if (sm.visible) {
        const ang = t * 2.2 + (k * Math.PI * 2) / 3;
        sm.position.set(pxW + Math.cos(ang) * 0.62, pElevationY + 1.18 + Math.sin(t * 5 + k) * 0.06, pzW + Math.sin(ang) * 0.62);
        sm.rotation.set(0.32, ang * 2.4, Math.sin(t * 3 + k) * 0.25);
        if (ssVar?.orbiterColor) {
          const starMat = sm.material as THREE.MeshStandardMaterial;
          starMat.color.set(ssVar.orbiterColor);
          starMat.emissive.set(ssVar.orbiterAccent || ssVar.orbiterColor);
        }
      }

      // Sculpted 3D Hearts (Hush Hug)
      const hm = this.hugOrbiters[k];
      hm.visible = !W.isTitleMode && timers.hugTimer > 0;
      if (hm.visible) {
        const ang = -t * 2.4 + (k * Math.PI * 2) / 3;
        const beat = 1 + Math.sin(t * 6 + k) * 0.14;
        hm.position.set(pxW + Math.cos(ang) * 0.92, pElevationY + 0.68 + Math.sin(t * 4 + k) * 0.1, pzW + Math.sin(ang) * 0.92);
        hm.rotation.y = ang + Math.PI / 2;
        hm.scale.setScalar(beat);
      }

      // Orbiting Ember Flames (Ember Warmth)
      const em = this.flameOrbiters[k];
      em.visible = !W.isTitleMode && timers.warmthTimer > 0;
      if (em.visible) {
        const ang = t * 3.6 + (k * Math.PI * 2) / 3;
        em.position.set(pxW + Math.cos(ang) * 0.78, pElevationY + 0.42 + Math.abs(Math.sin(t * 7 + k)) * 0.22, pzW + Math.sin(ang) * 0.78);
        em.rotation.z = Math.sin(t * 10 + k) * 0.22;
        em.scale.setScalar(0.9 + Math.sin(t * 12 + k) * 0.25);
      }
    }

    // 3D Star Sense + Echo Call Light Beacons on nearest treasures & Echoes/Diary Pages
    let beaconUsed = 0;
    const showStarBeacons = !W.isTitleMode && timers.starSenseTimer > 0;
    const showEchoBeacons = !W.isTitleMode && ((timers.echoTimer ?? 0) > 0 || timers.starSenseTimer > 0);
    if (showStarBeacons) {
      const collectPool =
        layer === 'sky'
          ? W.feathers
          : layer === 'dive'
          ? W.pearls
          : layer === 'glowdeep'
          ? W.glowSpores
          : layer === 'moonroad'
          ? W.moonNotes
          : W.stars;
      for (let pass = 0; pass < 6 && beaconUsed < 6; pass++) {
        let bestIdx = -1;
        let bestD2 = 1e9;
        for (let i = 0; i < collectPool.length; i++) {
          const item = collectPool[i];
          if (item.got) continue;
          const dx = item.x - W.player.x;
          const dy = item.y - W.player.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2 && d2 > 400) {
            // Skip items already claimed in earlier pass
            let dup = false;
            for (let p = 0; p < beaconUsed; p++) {
              const bg = this.treasureBeaconsPool[p].group;
              if (Math.hypot(bg.position.x * T - item.x, bg.position.z * T - item.y) < 4) {
                dup = true;
                break;
              }
            }
            if (!dup) {
              bestD2 = d2;
              bestIdx = i;
            }
          }
        }
        if (bestIdx >= 0 && bestD2 < 780 * 780) {
          const item = collectPool[bestIdx];
          const b = this.treasureBeaconsPool[beaconUsed++];
          const by = getActorGroundY3D(item.x, item.y, layer, W.B, W.SB, W.iceMap, W.lilyMap);
          b.group.visible = true;
          b.group.position.set(item.x / T, by, item.y / T);
          const s = 0.85 + Math.sin(t * 5 + beaconUsed) * 0.16;
          b.group.scale.set(s, 1, s);
          b.beamMat.color.setHex(0xffd23f);
          b.beamMat.opacity = 0.34;
          b.haloMat.color.setHex(0xfff5b8);
        } else {
          break;
        }
      }
    }
    if (showEchoBeacons && W.echoTargets3D && W.echoTargets3D.length > 0) {
      for (let i = 0; i < W.echoTargets3D.length && beaconUsed < this.treasureBeaconsPool.length; i++) {
        const et = W.echoTargets3D[i];
        const b = this.treasureBeaconsPool[beaconUsed++];
        const by = getActorGroundY3D(et.x, et.y, layer, W.B, W.SB, W.iceMap, W.lilyMap);
        b.group.visible = true;
        b.group.position.set(et.x / T, by, et.y / T);
        const s = 1.0 + Math.sin(t * 6 + i) * 0.18;
        b.group.scale.set(s, 1.35, s);
        b.beamMat.color.setHex(et.kind === 'echo' ? 0x7de0ff : 0xff8fb8);
        b.beamMat.opacity = 0.44;
        b.haloMat.color.setHex(et.kind === 'echo' ? 0xc2f0ff : 0xffd2e6);
      }
    }
    for (let i = beaconUsed; i < this.treasureBeaconsPool.length; i++) {
      this.treasureBeaconsPool[i].group.visible = false;
    }

    // 3D Echo Call Directional Sonar Compass Prism pointing to nearest unfound Echo/Diary Page
    const hasEchoSonar = !W.isTitleMode && (timers.echoTimer ?? 0) > 0 && Boolean(W.echoTargets3D && W.echoTargets3D.length > 0);
    this.echoCompassGroup.visible = hasEchoSonar;
    if (hasEchoSonar && W.echoTargets3D && W.echoTargets3D.length > 0) {
      let nearestEcho = W.echoTargets3D[0];
      let minEchoD2 = (nearestEcho.x - W.player.x) ** 2 + (nearestEcho.y - W.player.y) ** 2;
      for (let i = 1; i < W.echoTargets3D.length; i++) {
        const et = W.echoTargets3D[i];
        const d2 = (et.x - W.player.x) ** 2 + (et.y - W.player.y) ** 2;
        if (d2 < minEchoD2) {
          minEchoD2 = d2;
          nearestEcho = et;
        }
      }
      const ang = Math.atan2(nearestEcho.x - W.player.x, nearestEcho.y - W.player.y);
      this.echoCompassGroup.position.set(
        pxW + Math.sin(ang) * 1.45,
        pElevationY + 0.72 + Math.sin(t * 4.5) * 0.08,
        pzW + Math.cos(ang) * 1.45
      );
      this.echoCompassGroup.rotation.set(0, ang, 0);
      this.echoCompassMat.color.setHex(nearestEcho.kind === 'echo' ? 0x7de0ff : 0xff9ebb);
    }

    // 3D Quest & Landmark Wayfinder Prism + Skyward Target Pillar
    const wf = !W.isTitleMode && !isHouse && !fishingActive ? W.wayfinderTarget : null;
    if (wf && Number.isFinite(wf.x) && Number.isFinite(wf.y)) {
      const wfDx = wf.x - W.player.x;
      const wfDy = wf.y - W.player.y;
      const wfDistTiles = Math.hypot(wfDx, wfDy) / T;
      if (wfDistTiles > 1.8) {
        const wfAng = Math.atan2(wfDx, wfDy);
        this.wayfinderPrismGroup.visible = !hasEchoSonar;
        this.wayfinderPrismGroup.position.set(
          pxW + Math.sin(wfAng) * 1.9,
          pElevationY + 0.65 + Math.sin(t * 3.8) * 0.08,
          pzW + Math.cos(wfAng) * 1.9
        );
        this.wayfinderPrismGroup.rotation.set(0, wfAng, 0);
        this.wayfinderPrismMat.color.set(wf.color || '#ffd23f');

        const showFarPillar = wfDistTiles > 4.5 && wfDistTiles < 120;
        this.wayfinderBeamGroup.visible = showFarPillar;
        if (showFarPillar) {
          const wtX = wf.x / T;
          const wtZ = wf.y / T;
          const wtY = getActorGroundY3D(wf.x, wf.y, layer, W.B, W.SB, W.iceMap, W.lilyMap);
          this.wayfinderBeamGroup.position.set(wtX, wtY, wtZ);
          this.wayfinderBeamMat.color.set(wf.color || '#ffd23f');
          this.wayfinderBeamMat.opacity = 0.16 + Math.sin(t * 3.2) * 0.06;
          this.wayfinderBeamHaloMat.opacity = 0.52 + Math.cos(t * 4.2) * 0.14;
        }
      } else {
        this.wayfinderPrismGroup.visible = false;
        this.wayfinderBeamGroup.visible = false;
      }
    } else {
      this.wayfinderPrismGroup.visible = false;
      this.wayfinderBeamGroup.visible = false;
    }

    // 3D Magnetic Tether Beams (Moon Pull / Dawn Break / Echo Magnet)
    let magUsed = 0;
    const showTethers = !W.isTitleMode && (timers.moonPullTimer > 0 || timers.dawnTimer > 0 || (timers.echoMagnetTimer ?? 0) > 0);
    if (showTethers) {
      const magRange = (timers.echoMagnetTimer ?? 0) > 0 ? 780 : timers.moonPullTimer > 0 ? 540 : 190;
      const magRange2 = magRange * magRange;
      const pullPool =
        layer === 'sky'
          ? W.feathers
          : layer === 'dive'
          ? W.pearls
          : layer === 'glowdeep'
          ? W.glowSpores
          : layer === 'moonroad'
          ? W.moonNotes
          : W.stars;
      const beamColor = timers.moonPullTimer > 0 || (timers.echoMagnetTimer ?? 0) > 0 ? 0xc29eff : 0xffd23f;
      for (let i = 0; i < pullPool.length && magUsed < this.magnetBeamsPool.length; i++) {
        const it = pullPool[i];
        if (it.got) continue;
        const dx = it.x - W.player.x;
        const dy = it.y - W.player.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < magRange2 && d2 > 64) {
          const itY = getActorGroundY3D(it.x, it.y, layer, W.B, W.SB, W.iceMap, W.lilyMap) + 0.45;
          _v3.set(pxW, pElevationY + 0.48, pzW);
          _v3b.set(it.x / T, itY, it.y / T);
          _v3Dir.subVectors(_v3b, _v3);
          const dist = _v3Dir.length();
          if (dist > 0.05) {
            _v3Dir.multiplyScalar(1 / dist);
            const mb = this.magnetBeamsPool[magUsed++];
            mb.mesh.visible = true;
            mb.mesh.position.copy(_v3).addScaledVector(_v3Dir, dist * 0.5);
            mb.mesh.quaternion.setFromUnitVectors(_v3Up, _v3Dir);
            mb.mesh.scale.set(1, dist, 1);
            mb.mat.color.setHex(beamColor);
            mb.mat.opacity = 0.55 + Math.sin(t * 10 + i) * 0.25;
          }
        }
      }
    }
    for (let i = magUsed; i < this.magnetBeamsPool.length; i++) {
      this.magnetBeamsPool[i].mesh.visible = false;
    }

    // 3D Frost Glow Constellations across frozen ice bridges
    const showFrostGlow = !W.isTitleMode && isSurface && (timers.frostGlowTimer ?? 0) > 0 && W.iceMap.size > 0;
    this.constellationRunesMesh.visible = showFrostGlow;
    if (showFrostGlow) {
      let runeCount = 0;
      W.iceMap.forEach((_exp, idx) => {
        if (runeCount >= 140) return;
        const ix = idx % N;
        const iz = (idx / N) | 0;
        if (Math.abs(ix - focusX) > propRadius || Math.abs(iz - focusZ) > propRadius) return;
        _v3.set(ix + 0.5, 0.18 + Math.sin(t * 4 + ix + iz) * 0.03, iz + 0.5);
        _euler.set(0, t * 1.4 + ix * 0.5, 0);
        _q.setFromEuler(_euler);
        const s = 0.8 + Math.sin(t * 5 + ix * 1.3 + iz) * 0.3;
        _scale.setScalar(s);
        _m4.compose(_v3, _q, _scale);
        this.constellationRunesMesh.setMatrixAt(runeCount++, _m4);
      });
      this.constellationRunesMesh.count = runeCount;
      this.constellationRunesMesh.instanceMatrix.needsUpdate = true;
    }

    // 3D Hot Spring Harmony Steaming Thermal Pool
    const activeSpring = !W.isTitleMode && isSurface && W.hotSprings && W.hotSprings.length > 0 ? W.hotSprings[W.hotSprings.length - 1] : null;
    this.hotSpringPoolGroup.visible = Boolean(activeSpring);
    if (activeSpring) {
      const hx = activeSpring.x / T;
      const hz = activeSpring.y / T;
      const hgy = getActorGroundY3D(activeSpring.x, activeSpring.y, 'surface', W.B, W.SB, W.iceMap, W.lilyMap);
      this.hotSpringPoolGroup.position.set(hx, Math.max(0.02, hgy), hz);
      this.hotSpringMat.opacity = 0.62 + Math.sin(t * 3.2) * 0.14;
      for (let i = 0; i < this.hotSpringSteam.length; i++) {
        const ph = (t * 0.75 + i * 0.167) % 1;
        const ang = (i / this.hotSpringSteam.length) * Math.PI * 2 + t * 0.6;
        const rad = 0.45 + Math.sin(t * 2 + i) * 0.35;
        this.hotSpringSteam[i].position.set(Math.cos(ang) * rad, 0.2 + ph * 1.35, Math.sin(ang) * rad);
        this.hotSpringSteam[i].scale.setScalar(Math.max(0.15, Math.sin(ph * Math.PI) * 1.15));
      }
    }

    // Visible NPCs (using pooled look objects for zero-GC, smooth heading & expressive weather/greeting poses)
    const curLayer = getPlayerLayer(W.player);
    const lowActorDetail = Boolean(W.lowQuality || this.isMobileMode || this.isSoftwareGl);
    let npcIdx = 0;
    if (!isHouse) {
      for (let i = 0; i < W.npcs.length && npcIdx < this.npcRigs.length; i++) {
        const n = W.npcs[i];
        if (n.tree) continue;
        if (getNpcLayer(n) !== curLayer) continue;

        const nx = n.x / T;
        const nz = n.y / T;
        const npcCullR = layer === 'sky' && !lowActorDetail ? Math.max(propRadius, 36) : propRadius;
        if (Math.abs(nx - focusX) > npcCullR || Math.abs(nz - focusZ) > npcCullR) continue;

        const look = this.npcLookPool[npcIdx];
        look.sp = n.sp;
        look.col = n.col;
        look.c2 = n.c2 ?? '';
        look.ac = n.ac ?? '#ff7aa8';
        look.hat = n.hat;
        look.eyes = n.eyes ?? 0;
        look.mouth = n.mouth ?? 0;
        look.pat = n.pat ?? 0;
        look.out = n.out ?? 0;
        look.outTop = n.outTop;
        look.outBottom = n.outBottom;
        look.outLayer = n.outLayer;
        look.outShoes = n.outShoes;
        look.outCol1 = n.outCol1;
        look.outCol2 = n.outCol2;
        look.hair = n.hair ?? 'none';
        look.hairCol = n.hairCol ?? '';
        look.face = n.face ?? 0;
        look.bodyType = n.bodyType ?? 'balanced';
        look.name = n.n;

        const rig = this.npcRigs[npcIdx++];
        rig.root.visible = true;
        const npcTerrainH = getTerrainHeight3D(nx, nz, layer, W.B, W.SB, W.iceMap, W.lilyMap);
        const ny =
          layer === 'surface' && npcTerrainH < 0
            ? -0.18
            : layer === 'glowdeep' && npcTerrainH < -0.1
            ? -0.14
            : layer === 'sky' && npcTerrainH < 0
            ? 0.36
            : layer === 'moonroad' && npcTerrainH < 0.15
            ? 0.24
            : npcTerrainH;
        rig.root.position.set(nx, ny, nz);

        const toPlayerDx = W.player.x - n.x;
        const toPlayerDy = W.player.y - n.y;
        const distToPlayer = Math.hypot(toPlayerDx, toPlayerDy);
        const isNearPlayer = !W.isTitleMode && distToPlayer < 135;
        const moveDx = n.tx - n.x;
        const moveDy = n.ty - n.y;
        const isNpcMoving = n.mv === 1 && Math.hypot(moveDx, moveDy) > 3;

        let targetNpcYaw = Math.sin(t * 0.42 + n.ph) * 0.65;
        if (isNpcMoving) {
          targetNpcYaw = Math.atan2(moveDx, moveDy);
        } else if (isNearPlayer) {
          targetNpcYaw = Math.atan2(toPlayerDx, toPlayerDy);
        }

        const prevYaw = this.npcSmoothYawMap.get(n) ?? targetNpcYaw;
        const yawDiff = ((targetNpcYaw - prevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const smoothNpcYaw = prevYaw + yawDiff * Math.min(1, 9 * dt);
        this.npcSmoothYawMap.set(n, smoothNpcYaw);

        const headGlance =
          isNearPlayer && isNpcMoving
            ? THREE.MathUtils.clamp(((Math.atan2(toPlayerDx, toPlayerDy) - smoothNpcYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -0.55, 0.55)
            : 0;

        const npcInWater = (layer === 'surface' && npcTerrainH < -0.05) || (layer === 'glowdeep' && npcTerrainH < -0.1);
        const npcFlyingSky = layer === 'sky' && npcTerrainH < -0.05;

        updateMochiRig(rig, {
          look,
          time: t,
          isMoving: isNpcMoving,
          moveSpeed: isNpcMoving ? 0.85 : 0,
          isBlinking: (t + n.ph) % 4 < 0.12,
          facingYaw: smoothNpcYaw,
          headYaw: headGlance,
          scale: 0.9,
          highlighted: W.nearestNpc === n && !W.isTitleMode,
          isGreeting: isNearPlayer && !isNpcMoving,
          isSwimming: npcInWater,
          isFlying: npcFlyingSky,
          cloudWings: npcFlyingSky,
          bobOffset: n.ph,
          dt,
          lowDetail: lowActorDetail || distToPlayer > 14 * T,
          weatherBehavior: n.weatherBehavior ?? 'idle',
        });
      }
    }
    for (let i = npcIdx; i < this.npcRigs.length; i++) {
      this.npcRigs[i].root.visible = false;
    }

    // Visible Hollow Creatures (strictly matched to current layer, pooled look objects for zero-GC)
    let hIdx = 0;
    if (!isHouse) {
      for (let i = 0; i < W.hollows.length && hIdx < this.hollowRigs.length; i++) {
        const h = W.hollows[i];
        if ((h.w ?? 0) !== curLayer) continue;
        const hx = h.x / T;
        const hz = h.y / T;
        if (Math.abs(hx - focusX) > propRadius || Math.abs(hz - focusZ) > propRadius) continue;
        const hLook = this.hollowLookPool[hIdx];
        hLook.sp = (h.species as any) || 'cat';
        hLook.col = h.soothed ? h.color || '#ffb3c7' : '#8a94a6';
        hLook.c2 = h.soothed ? '#ffd23f' : '#4b5563';
        hLook.ac = h.soothed ? '#ff7aa8' : '#6b7280';
        hLook.hat = h.soothed ? 'flower' : 'none';
        hLook.aura = h.soothed ? 1 : 0;
        hLook.name = h.name;
        hLook.isHollow = !h.soothed;
        hLook.hollowBloom = h.bloomT;

        const rig = this.hollowRigs[hIdx++];
        rig.root.visible = true;
        const swayX = h.soothed ? 0 : Math.sin(t * 0.9 + i * 1.7) * 0.1;
        const swayZ = h.soothed ? 0 : Math.cos(t * 0.7 + i * 1.1) * 0.08;
        const hy = getActorGroundY3D(h.x, h.y, layer, W.B, W.SB, W.iceMap);
        rig.root.position.set(hx + swayX, hy, hz + swayZ);
        updateMochiRig(rig, {
          look: hLook,
          time: t,
          isMoving: false,
          isBlinking: false,
          facingYaw: 0.25,
          scale: 0.88,
          bobOffset: i * 1.3,
          dt,
          lowDetail: lowActorDetail || Math.hypot(hx - focusX, hz - focusZ) > 14,
        });
      }
    }
    for (let i = hIdx; i < this.hollowRigs.length; i++) {
      this.hollowRigs[i].root.visible = false;
    }

    // Dash Ghost Afterimages
    let gIdx = 0;
    for (let i = 0; i < W.dashGhosts.length && gIdx < this.ghostRigs.length; i++) {
      const gh = W.dashGhosts[i];
      const gx = gh.x / T;
      const gz = gh.y / T;
      if (isFirstPerson && Math.hypot(gx - focusX, gz - focusZ) < 1.25) continue;
      const rig = this.ghostRigs[gIdx++];
      rig.root.visible = true;
      const gy = getActorGroundY3D(gh.x, gh.y, layer, W.B, W.SB, W.iceMap);
      rig.root.position.set(gx, gy, gz);
      updateMochiRig(rig, {
        look: W.playerLook,
        time: t,
        isMoving: true,
        isBlinking: false,
        facingYaw: this.playerSmoothYaw,
        scale: 0.9,
        opacity: Math.max(0.05, gh.alpha * 0.7),
        isSwimming: Boolean(W.player.swim),
        useMerfolkTail: layer === 'glowdeep' && Boolean(W.player.swim),
        isDiving: Boolean(W.player.dive) || Boolean(W.player.isDivingPose),
        isGliding: Boolean(W.player.isGliding),
        isWingFlapping: Boolean(W.player.isWingFlapping),
        isFlying: Boolean(W.player.isFlying),
        cloudWings: Boolean(W.player.sky) || Boolean(W.player.isFlying),
        jumpZ: (W.player.z || 0) / T,
        dt,
        lowDetail: true,
      });
    }
    for (let i = gIdx; i < this.ghostRigs.length; i++) {
      this.ghostRigs[i].root.visible = false;
    }

    // 6. AAA Open-World Camera System (Adventure 3rd, Action Shoulder, Grand Panorama, 1st/3rd Person & Title Establishing Shot)
    const zMul = THREE.MathUtils.clamp(W.cameraZoom || 1, 0.65, 1.55);
    const yaw = W.isTitleMode ? Math.sin(t * 0.14) * 0.42 + 0.28 : W.cameraYaw;
    const pitch = W.isTitleMode ? 0 : THREE.MathUtils.clamp(W.cameraPitch ?? 0, -0.45, 0.72);
    const jumpZWorld = (W.player.z || 0) / T;
    const playerFeetY = pY + jumpZWorld;

    const isAirborneNow = (W.player.z || 0) > 4 && !isHouse && !fishingActive && !W.isTitleMode;
    if (this.wasAirborneCam && !isAirborneNow) {
      this.camLandDip = Math.min(0.24, Math.abs(W.player.vz || 0) * 0.00055);
    }
    this.wasAirborneCam = isAirborneNow;
    this.camLandDip = THREE.MathUtils.damp(this.camLandDip, 0, 12, dt);

    let desiredTargetX = focusX;
    let desiredTargetY = focusY + 1.05;
    let desiredTargetZ = focusZ;
    let desiredCamX = focusX;
    let desiredCamY = focusY + 3.2;
    let desiredCamZ = focusZ + 7.4;
    let targetFov = 54;
    let targetNear = 0.4;
    let dampPosLambda = 11;
    let dampTargetLambda = 12;

    const isPlayerMoving = W.player.isMoving || Boolean(W.player.moveTarget);
    if (W.isTitleMode) {
      // Grounded AAA Hero Establishing Shot looking past Great Lantern Tree toward rolling hills & horizon peaks
      const dist = 5.6;
      const height = 1.38;
      desiredTargetX = focusX;
      desiredTargetY = focusY + 1.24;
      desiredTargetZ = focusZ - 1.4;
      desiredCamX = focusX + Math.sin(yaw) * dist;
      desiredCamY = focusY + height;
      desiredCamZ = focusZ + Math.cos(yaw) * dist;
      targetFov = 56;
      targetNear = 0.4;
      dampPosLambda = 6;
      dampTargetLambda = 6;
    } else if (wt || mt) {
      // Storyboard-driven Full-3D Anime Transformation Camera Cuts (18 unique directors!)
      const p = wt ? wt.progress : mt!.progress;
      const evCam = wt
        ? evaluateWingTransform(p, resolveWingForm(W.playerLook), W.playerLook.wingStyle)
        : evaluateMerfolkTransform(p, resolveMerfolkForm(W.playerLook), W.playerLook.merfolkTailStyle);
      const shot = evCam.shot;
      const u = evCam.shotU;
      const baseFrontYaw = this.playerSmoothYaw;
      const aspectPull =
        this.camera.aspect < 1
          ? THREE.MathUtils.clamp(1 / Math.max(0.56, this.camera.aspect), 1.0, 1.5)
          : 1.0;
      const dir = evCam.profile.spinDir;
      let camOrbitYaw = baseFrontYaw;
      let camDist = shot.dist;
      let camElev = shot.elev;
      const lookYOff = shot.targetY;

      switch (shot.cam) {
        case 'wide_establish':
          camOrbitYaw = baseFrontYaw + dir * (0.48 - u * 0.62);
          camDist = shot.dist * (1.12 - u * 0.16);
          break;
        case 'overhead_god':
          camOrbitYaw = baseFrontYaw + dir * (u * 1.15 - 0.58);
          camElev = Math.max(0.68, shot.elev - u * 0.18);
          break;
        case 'low_hero':
          camOrbitYaw = baseFrontYaw + dir * (-0.36 + u * 0.54);
          camElev = Math.min(-0.14, shot.elev + u * 0.1);
          break;
        case 'eye_macro':
          camOrbitYaw = baseFrontYaw + dir * Math.sin(u * Math.PI) * 0.18;
          break;
        case 'crown_close':
          camOrbitYaw = baseFrontYaw + dir * (-0.52 + u * 1.04);
          break;
        case 'feet_track':
          camOrbitYaw = baseFrontYaw + dir * (0.35 + u * Math.PI * 0.95);
          break;
        case 'side_profile_l':
          camOrbitYaw = baseFrontYaw - Math.PI * 0.52 + u * 0.34;
          break;
        case 'side_profile_r':
          camOrbitYaw = baseFrontYaw + Math.PI * 0.52 - u * 0.34;
          break;
        case 'rear_silhouette':
          camOrbitYaw = baseFrontYaw + Math.PI + dir * (-0.24 + u * 0.48);
          break;
        case 'rear_wings':
          camOrbitYaw = baseFrontYaw + Math.PI * dir * 0.85 - dir * u * 0.42;
          camDist = shot.dist * (0.94 + u * 0.22);
          break;
        case 'dutch_whip':
          camOrbitYaw = baseFrontYaw + dir * (Math.floor(u * 2.5) * 1.12 + 0.45);
          camElev = shot.elev + (u < 0.5 ? -0.1 : 0.16);
          break;
        case 'spiral_ascent':
          camOrbitYaw = baseFrontYaw + dir * (u * Math.PI * 1.85);
          camElev = shot.elev + u * 0.34;
          break;
        case 'figure8_sweep':
          camOrbitYaw = baseFrontYaw + Math.sin(u * Math.PI * 2) * 1.15;
          camElev = shot.elev + Math.cos(u * Math.PI * 2) * 0.16;
          break;
        case 'pendulum_drift':
          camOrbitYaw = baseFrontYaw + Math.sin(u * Math.PI * 1.5) * 0.92 * dir;
          break;
        case 'torpedo_chase':
          camOrbitYaw = baseFrontYaw + Math.PI * 0.72 * dir + u * 0.45;
          camDist = shot.dist * (1.2 - u * 0.32);
          break;
        case 'zoom_burst':
          camOrbitYaw = baseFrontYaw + dir * (0.28 - u * 0.56);
          camDist = shot.dist * (0.72 + u * 0.46);
          break;
        case 'finisher_low':
          camOrbitYaw = baseFrontYaw + dir * (0.22 - u * 0.14);
          camElev = Math.min(-0.1, shot.elev);
          break;
        case 'finisher_high':
          camOrbitYaw = baseFrontYaw + dir * (-0.28 + u * 0.16);
          camElev = Math.max(0.22, shot.elev);
          break;
        case 'finisher_side':
          camOrbitYaw = baseFrontYaw + dir * (0.68 - u * 0.24);
          break;
        default:
          camOrbitYaw = baseFrontYaw + dir * (0.26 - u * 0.18);
          break;
      }

      const heroWorldX = focusX + evCam.heroOffsetX;
      const heroWorldZ = focusZ + evCam.heroOffsetZ;
      camDist *= aspectPull;
      desiredCamX = heroWorldX + Math.sin(camOrbitYaw) * Math.cos(camElev) * camDist;
      desiredCamY = playerFeetY + evCam.lift + Math.sin(camElev) * camDist + (wt ? 0.48 : 0.38);
      desiredCamZ = heroWorldZ + Math.cos(camOrbitYaw) * Math.cos(camElev) * camDist;
      desiredTargetX = heroWorldX;
      desiredTargetY = playerFeetY + evCam.lift + lookYOff;
      desiredTargetZ = heroWorldZ;
      targetFov = THREE.MathUtils.clamp(50 + evCam.fovOffset, 36, 70);
      targetNear = 0.16;
      dampPosLambda = evCam.cutSnap ? 40 : 13.5;
      dampTargetLambda = evCam.cutSnap ? 46 : 16;
      this.txCamRoll = THREE.MathUtils.damp(this.txCamRoll, evCam.camRoll, evCam.cutSnap ? 18 : 11, dt);
    } else if (isHouse && this.houseInspect) {
      const hi = this.houseInspect;
      const baseYaw = Math.atan2(hi.normalX, hi.normalZ);
      const yawAbs = baseYaw + hi.yawOffset;
      const elevAbs = THREE.MathUtils.clamp(hi.pitchOffset, -0.45, 0.72);
      const hDist = Math.cos(elevAbs) * hi.dist;
      desiredTargetX = HOUSE_ORIGIN_TX + hi.localX;
      desiredTargetY = hi.localY;
      desiredTargetZ = HOUSE_ORIGIN_TZ + hi.localZ;
      desiredCamX = desiredTargetX + Math.sin(yawAbs) * hDist;
      desiredCamY = Math.max(hi.floorY + 0.22, desiredTargetY + Math.sin(elevAbs) * hi.dist + hi.elevOffset);
      desiredCamZ = desiredTargetZ + Math.cos(yawAbs) * hDist;
      targetFov = 46;
      targetNear = 0.08;
      dampPosLambda = 9.5;
      dampTargetLambda = 11.0;
    } else if (fishingActive && W.fishing) {
      const fs = W.fishing;
      const ledgeGroundY = getTerrainHeight3D(fs.ledgeTx, fs.ledgeTz, layer, W.B, W.SB, W.iceMap, W.lilyMap);
      const isCeleb = fs.mode === 'celebrate';
      if (camPresetActive === 'first_person') {
        const fishPitch = THREE.MathUtils.clamp(pitch - 0.14, -0.68, 0.55);
        const cosP = Math.cos(fishPitch);
        const lookX = -Math.sin(yaw) * cosP;
        const lookY = Math.sin(fishPitch);
        const lookZ = -Math.cos(yaw) * cosP;

        desiredCamX = fs.ledgeTx + Math.sin(fs.facingYaw) * 0.14;
        desiredCamY = Math.max(0.05, ledgeGroundY) + (isCeleb ? 1.12 : 0.94);
        desiredCamZ = fs.ledgeTz + Math.cos(fs.facingYaw) * 0.14;
        desiredTargetX = desiredCamX + lookX * 7.5;
        desiredTargetY = desiredCamY + lookY * 7.5;
        desiredTargetZ = desiredCamZ + lookZ * 7.5;
        targetFov = THREE.MathUtils.clamp(62 / Math.sqrt(zMul), 44, 76);
        targetNear = 0.1;
        dampPosLambda = 18;
        dampTargetLambda = 24;
      } else if (camPresetActive === 'third_forward') {
        const dist = (isCeleb ? 3.2 : 3.65) * zMul;
        const elev = THREE.MathUtils.clamp(0.24 + pitch * 0.85, 0.06, 0.92);
        const horizDist = Math.cos(elev) * dist;
        const height = Math.sin(elev) * dist + 0.72;

        desiredTargetX = THREE.MathUtils.lerp(fs.ledgeTx, fs.waterTx, 0.44);
        desiredTargetZ = THREE.MathUtils.lerp(fs.ledgeTz, fs.waterTz, 0.44);
        desiredTargetY = Math.max(0, ledgeGroundY) + (isCeleb ? 0.65 : 0.46) + Math.sin(pitch) * 1.1;
        desiredCamX = fs.ledgeTx + Math.sin(yaw) * horizDist;
        desiredCamY = Math.max(0.2, ledgeGroundY) + height;
        desiredCamZ = fs.ledgeTz + Math.cos(yaw) * horizDist;
        targetFov = 54;
        targetNear = 0.25;
        dampPosLambda = 11;
        dampTargetLambda = 13;
      } else if (camPresetActive === 'third_backward') {
        const camYaw = yaw + Math.PI;
        const dist = (isCeleb ? 3.0 : 3.6) * zMul;
        const elev = THREE.MathUtils.clamp(0.22 + pitch * 0.85, 0.05, 0.92);
        const horizDist = Math.cos(elev) * dist;
        const height = Math.sin(elev) * dist + 0.68;

        desiredTargetX = THREE.MathUtils.lerp(fs.ledgeTx, fs.waterTx, isCeleb ? 0.14 : 0.25);
        desiredTargetZ = THREE.MathUtils.lerp(fs.ledgeTz, fs.waterTz, isCeleb ? 0.14 : 0.25);
        desiredTargetY = Math.max(0, ledgeGroundY) + (isCeleb ? 0.62 : 0.48) + Math.sin(pitch) * 1.0;
        desiredCamX = desiredTargetX + Math.sin(camYaw) * horizDist;
        desiredCamY = Math.max(0.2, ledgeGroundY) + height;
        desiredCamZ = desiredTargetZ + Math.cos(camYaw) * horizDist;
        targetFov = 52;
        targetNear = 0.25;
        dampPosLambda = 11;
        dampTargetLambda = 13;
      } else {
        const fishChaseCfg: Record<
          'cozy' | 'close' | 'vista',
          { dist: number; height: number; sideOffset: number; targetBias: number; targetY: number; fov: number }
        > = {
          cozy: {
            dist: isCeleb ? 3.8 : 4.3,
            height: isCeleb ? 1.45 : 1.55,
            sideOffset: 1.08,
            targetBias: isCeleb ? 0.24 : 0.42,
            targetY: isCeleb ? 0.62 : 0.48,
            fov: 52,
          },
          close: {
            dist: isCeleb ? 2.7 : 3.1,
            height: isCeleb ? 1.12 : 1.18,
            sideOffset: 0.78,
            targetBias: isCeleb ? 0.18 : 0.30,
            targetY: isCeleb ? 0.68 : 0.54,
            fov: 54,
          },
          vista: {
            dist: isCeleb ? 7.4 : 8.6,
            height: isCeleb ? 3.1 : 3.4,
            sideOffset: 1.24,
            targetBias: 0.48,
            targetY: 0.56,
            fov: 54,
          },
        };
        const cfg = fishChaseCfg[camPresetActive] || fishChaseCfg.cozy;
        const sideYaw = fs.facingYaw + cfg.sideOffset + yaw;
        const dist = cfg.dist * zMul;
        const height = Math.max(0.45, cfg.height * zMul * (1 + pitch * 0.45));
        desiredTargetX = THREE.MathUtils.lerp(fs.ledgeTx, fs.waterTx, cfg.targetBias);
        desiredTargetZ = THREE.MathUtils.lerp(fs.ledgeTz, fs.waterTz, cfg.targetBias);
        desiredTargetY = Math.max(0, ledgeGroundY) + cfg.targetY;
        desiredCamX = desiredTargetX + Math.sin(sideYaw) * dist;
        desiredCamZ = desiredTargetZ + Math.cos(sideYaw) * dist;
        desiredCamY = Math.max(0.25, ledgeGroundY) + height;
        targetFov = cfg.fov;
        targetNear = 0.25;
        dampPosLambda = 8.5;
        dampTargetLambda = 9.5;
      }
    } else if (camPresetActive === 'first_person') {
      const housePoseCam = isHouse ? W.player.housePose : null;
      const outPoseCam = !isHouse ? W.player.outdoorPose : null;
      const headBob =
        housePoseCam || outPoseCam
          ? Math.sin(t * 2.0) * 0.006
          : isPlayerMoving
          ? Math.sin(t * 9.5) * 0.028
          : Math.sin(t * 2.4) * 0.008;
      const baseFeetY = housePoseCam ? housePoseCam.elevationY : playerFeetY;
      const eyeOffset = housePoseCam
        ? (housePoseCam.mode === 'sleep'
            ? 0.42
            : housePoseCam.mode === 'bath'
            ? 0.78
            : housePoseCam.mode === 'stargaze'
            ? 1.24
            : housePoseCam.mode === 'sit' ||
              housePoseCam.mode === 'piano' ||
              housePoseCam.mode === 'harp' ||
              housePoseCam.mode === 'feast' ||
              housePoseCam.mode === 'tea' ||
              (housePoseCam.mode === 'read' && housePoseCam.spotId === 'sit_study') ||
              (housePoseCam.mode === 'write' && housePoseCam.spotId === 'open_songweaver')
            ? 0.94
            : 1.40) + headBob
        : outPoseCam
        ? (outPoseCam.mode === 'sit' ? outPoseCam.elevationY + 0.94 : 1.38) + headBob
        : (W.player.swim && jumpZWorld < 0.08 ? 0.34 : 1.44) + headBob;
      const cosP = Math.cos(pitch);
      const lookX = -Math.sin(yaw) * cosP;
      const lookY = Math.sin(pitch);
      const lookZ = -Math.cos(yaw) * cosP;

      desiredCamX =
        (housePoseCam ? housePoseCam.x / T : outPoseCam ? outPoseCam.x / T : focusX) - Math.sin(yaw) * 0.12;
      desiredCamY = baseFeetY + eyeOffset;
      desiredCamZ =
        (housePoseCam ? housePoseCam.y / T : outPoseCam ? outPoseCam.y / T : focusZ) - Math.cos(yaw) * 0.12;
      desiredTargetX = desiredCamX + lookX * 9;
      desiredTargetY = desiredCamY + lookY * 9;
      desiredTargetZ = desiredCamZ + lookZ * 9;
      targetFov = 62;
      targetNear = 0.12;
      dampPosLambda = 24;
      dampTargetLambda = 30;
    } else if (camPresetActive === 'third_forward') {
      const dist = 5.4 * zMul;
      const elev = THREE.MathUtils.clamp(0.24 + pitch * 0.85, 0.06, 0.96);
      const horizDist = Math.cos(elev) * dist;
      const height = Math.sin(elev) * dist + 0.88;

      desiredCamX = focusX + Math.sin(yaw) * horizDist;
      desiredCamY = playerFeetY + height;
      desiredCamZ = focusZ + Math.cos(yaw) * horizDist;
      desiredTargetX = focusX - Math.sin(yaw) * 1.8;
      desiredTargetY = playerFeetY + 1.24 + Math.sin(pitch) * 1.3;
      desiredTargetZ = focusZ - Math.cos(yaw) * 1.8;
      targetFov = 54;
      targetNear = 0.25;
      dampPosLambda = 13;
      dampTargetLambda = 15;
    } else if (camPresetActive === 'third_backward') {
      const camYaw = yaw + Math.PI;
      const dist = 5.4 * zMul;
      const elev = THREE.MathUtils.clamp(0.22 + pitch * 0.85, 0.06, 0.96);
      const horizDist = Math.cos(elev) * dist;
      const height = Math.sin(elev) * dist + 0.84;

      desiredCamX = focusX + Math.sin(camYaw) * horizDist;
      desiredCamY = playerFeetY + height;
      desiredCamZ = focusZ + Math.cos(camYaw) * horizDist;
      desiredTargetX = focusX - Math.sin(camYaw) * 1.5;
      desiredTargetY = playerFeetY + 1.22 + Math.sin(pitch) * 1.2;
      desiredTargetZ = focusZ - Math.cos(camYaw) * 1.5;
      targetFov = 52;
      targetNear = 0.25;
      dampPosLambda = 13;
      dampTargetLambda = 15;
    } else {
      const chaseCfg: Record<
        'cozy' | 'close' | 'vista',
        { dist: number; baseElev: number; shoulder: number; lookAheadY: number; fov: number }
      > = isHouse
        ? {
            cozy: { dist: 7.4, baseElev: 0.36, shoulder: 0.0, lookAheadY: 1.06, fov: 54 },
            close: { dist: 4.6, baseElev: 0.30, shoulder: 0.38, lookAheadY: 1.04, fov: 55 },
            vista: { dist: 10.6, baseElev: 0.44, shoulder: 0.0, lookAheadY: 0.98, fov: 58 },
          }
        : {
            cozy: { dist: 5.2, baseElev: 0.14, shoulder: 0.42, lookAheadY: 1.34, fov: 58 },
            close: { dist: 3.4, baseElev: 0.095, shoulder: 0.46, lookAheadY: 1.36, fov: 56 },
            vista: { dist: 9.8, baseElev: 0.21, shoulder: 0.0, lookAheadY: 1.56, fov: 64 },
          };
      const cfg = chaseCfg[camPresetActive] || chaseCfg.cozy;
      const housePoseCam = isHouse ? W.player.housePose : null;
      const isSailingCam = !housePoseCam && Boolean(W.player.sailing) && isSurface;
      const sailSpdNormCam = isSailingCam ? THREE.MathUtils.clamp(Math.hypot(W.player.vx || 0, W.player.vy || 0) / 280, 0, 1) : 0;
      const isSoaringCam = !housePoseCam && (Boolean(W.player.isFlying) || Boolean(W.player.isGliding));
      const soarSpdNorm = isSoaringCam ? THREE.MathUtils.clamp(Math.hypot(W.player.vx || 0, W.player.vy || 0) / 260, 0, 1) : 0;
      const airZoomOut = housePoseCam
        ? 1
        : isSailingCam
        ? 1.62 + sailSpdNormCam * 0.16
        : 1 + Math.min(0.22, Math.max(0, jumpZWorld) * 0.025 + soarSpdNorm * 0.14);
      const dist = cfg.dist * zMul * airZoomOut;
      const soarElevAdj = isSoaringCam ? -0.055 * soarSpdNorm : isSailingCam ? 0.13 : 0;
      const elev = THREE.MathUtils.clamp(cfg.baseElev + soarElevAdj + pitch * 0.85, -0.08, 1.08);
      const horizDist = Math.cos(elev) * dist;
      const height = Math.sin(elev) * dist + (isHouse ? 0.45 : 0.28);
      const airFollow = housePoseCam ? 0 : THREE.MathUtils.clamp(jumpZWorld * 0.92, -0.35, 9.6);
      const shX = Math.cos(yaw) * cfg.shoulder;
      const shZ = -Math.sin(yaw) * cfg.shoulder;
      const leadScale = isSoaringCam ? 0.0022 : 0;
      const leadX = (W.player.vx || 0) * leadScale;
      const leadZ = (W.player.vy || 0) * leadScale;

      desiredTargetX = (housePoseCam ? housePoseCam.x / T : focusX) + shX + leadX;
      desiredTargetY =
        (housePoseCam
          ? housePoseCam.elevationY + cfg.lookAheadY * 0.85
          : focusY + airFollow + cfg.lookAheadY) - this.camLandDip;
      desiredTargetZ = (housePoseCam ? housePoseCam.y / T : focusZ) + shZ + leadZ;
      desiredCamX = desiredTargetX + Math.sin(yaw) * horizDist;
      desiredCamY = desiredTargetY + height;
      desiredCamZ = desiredTargetZ + Math.cos(yaw) * horizDist;
      targetFov = cfg.fov;
      targetNear = isHouse ? 0.25 : 0.4;
    }

    // Subtle speed-responsive camera FOV for sprinting, gliding, dashing, & sky/dive travel
    if (!W.isTitleMode && !fishingActive && !isHouse) {
      const horizSpd = Math.hypot(W.player.vx || 0, W.player.vy || 0);
      const vertSpd = Math.abs(W.player.vz || 0);
      const speedNormCam = THREE.MathUtils.clamp((Math.max(horizSpd, vertSpd * 0.85) - 165) / 240, 0, 1);
      const glideBonusCam = W.player.isGliding ? 2.4 : W.player.isWingFlapping ? 2.8 : 0;
      const fovBoostMax = camPresetActive === 'first_person' ? 2.2 : 5.6;
      targetFov += Math.min(fovBoostMax, speedNormCam * fovBoostMax + glideBonusCam * 0.72);
    }

    // Hor+ responsive FOV scaling & subtle pullback on portrait / narrow viewports (phone, split-screen, narrow tablet)
    const liveAspect = this.camera.aspect || 1;
    if (liveAspect < 1.15) {
      const narrowFactor = THREE.MathUtils.clamp((1.15 - liveAspect) / 0.7, 0, 1);
      const targetVertBoost = THREE.MathUtils.lerp(0, camPresetActive === 'first_person' ? 18 : 24, narrowFactor);
      targetFov = Math.min(88, targetFov + targetVertBoost);
      if (camPresetActive !== 'first_person' && !isHouse) {
        const pullBack = 1 + narrowFactor * 0.24;
        desiredCamX = desiredTargetX + (desiredCamX - desiredTargetX) * pullBack;
        desiredCamZ = desiredTargetZ + (desiredCamZ - desiredTargetZ) * pullBack;
        desiredCamY = desiredTargetY + (desiredCamY - desiredTargetY) * (1 + narrowFactor * 0.14);
      }
    }

    // Prevent 3rd-person / orbit cameras from ever clipping below hills, cliffs, or cavern walls
    if (camPresetActive !== 'first_person' && !isHouse) {
      const camGroundY = getTerrainHeight3D(desiredCamX, desiredCamZ, layer, W.B, W.SB, W.iceMap);
      desiredCamY = Math.max(desiredCamY, camGroundY + 0.75);
    }

    const nextFov = THREE.MathUtils.damp(this.activeCamFov, targetFov, 7.5, dt);
    if (Math.abs(nextFov - this.activeCamFov) > 0.04 || Math.abs(targetNear - this.activeCamNear) > 0.01) {
      this.activeCamFov = Math.abs(nextFov - targetFov) < 0.05 ? targetFov : nextFov;
      this.activeCamNear = targetNear;
      this.camera.fov = this.activeCamFov;
      this.camera.near = this.activeCamNear;
      this.camera.updateProjectionMatrix();
    }

    if (
      !Number.isFinite(desiredTargetX) ||
      !Number.isFinite(desiredTargetY) ||
      !Number.isFinite(desiredTargetZ) ||
      !Number.isFinite(desiredCamX) ||
      !Number.isFinite(desiredCamY) ||
      !Number.isFinite(desiredCamZ)
    ) {
      return;
    }

    const prevLayer = this.currentLayer;
    const isSmoothRealmSwitch =
      prevLayer !== null &&
      prevLayer !== layer &&
      ((prevLayer === 'surface' && (layer === 'sky' || layer === 'dive')) ||
        (layer === 'surface' && (prevLayer === 'sky' || prevLayer === 'dive'))) &&
      Math.hypot(desiredTargetX - this.camTarget.x, desiredTargetZ - this.camTarget.z) < 18;

    if (!this.camInitialized || (prevLayer !== layer && !isSmoothRealmSwitch)) {
      this.currentLayer = layer;
      this.camInitialized = true;
      this.camTarget.set(desiredTargetX, desiredTargetY, desiredTargetZ);
      this.camPos.set(desiredCamX, desiredCamY, desiredCamZ);
    } else {
      this.currentLayer = layer;
      const posLambda = isSmoothRealmSwitch ? 7.5 : dampPosLambda;
      const tgtLambda = isSmoothRealmSwitch ? 8.5 : dampTargetLambda;
      this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, desiredTargetX, tgtLambda, dt);
      this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, desiredTargetY, tgtLambda, dt);
      this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, desiredTargetZ, tgtLambda, dt);
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, desiredCamX, posLambda, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, desiredCamY, posLambda, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, desiredCamZ, posLambda, dt);
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    if (!wt && !mt) {
      this.txCamRoll = THREE.MathUtils.damp(this.txCamRoll, 0, 12, dt);
    }
    if (Math.abs(this.txCamRoll) > 0.0005) {
      this.camera.rotateZ(this.txCamRoll);
    }
    if (W.cameraShake && (W.cameraShake.x !== 0 || W.cameraShake.y !== 0)) {
      const sx = (W.cameraShake.x / T) * 0.72;
      const sy = (W.cameraShake.y / T) * 0.56;
      _v3.set(1, 0, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(sx);
      _v3b.set(0, 1, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(sy);
      this.camera.position.add(_v3).add(_v3b);
      _v3Dir.copy(this.camTarget).add(_v3).add(_v3b);
      this.camera.lookAt(_v3Dir);
      if (Math.abs(this.txCamRoll) > 0.0005) {
        this.camera.rotateZ(this.txCamRoll);
      }
    }
    if (
      this.composer &&
      !this.composerFailed &&
      !this.isSoftwareGl &&
      !this.isMobileMode &&
      !W.lowQuality &&
      resolvedTier === 'ultra' &&
      (W.bloomEnabled ?? true)
    ) {
      if (this.bloomPass) {
        this.bloomPass.enabled = true;
        this.bloomPass.strength = 0.24;
      }
      if (this.filmicPass) {
        this.filmicPass.enabled = true;
        this.filmicPass.uniforms.uMagicFlash.value = spellFlashDecay * 0.72;
        this.filmicPass.uniforms.uMagicColor.value.set(txMagicColor);
      }
      try {
        this.composer.render(safeDt);
      } catch (err) {
        this.composerFailed = true;
        console.warn('3D composer fallback to direct backbuffer:', err);
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public projectWorldToScreen(
    x2d: number,
    y2d: number,
    heightUnits: number,
    viewportW: number,
    viewportH: number,
    B: Uint8Array,
    SB: Uint8Array,
    iceMap: Map<number, number>,
    layer: WorldLayer3D,
    out: { x: number; y: number; visible: boolean }
  ): void {
    const gy = getActorGroundY3D(x2d, y2d, layer, B, SB, iceMap);
    _v3.set(x2d / T, gy + heightUnits, y2d / T);
    _v3.project(this.camera);
    out.visible = _v3.z < 1 && _v3.z > -1;
    out.x = (_v3.x * 0.5 + 0.5) * viewportW;
    out.y = (-_v3.y * 0.5 + 0.5) * viewportH;
  }

  public raycastGroundPoint(
    clientX: number,
    clientY: number,
    rect: DOMRect,
    planeY: number,
    out: { x: number; y: number }
  ): boolean {
    if (rect.width <= 0 || rect.height <= 0) return false;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    _groundPlane.constant = -planeY;
    const hit = _raycaster.ray.intersectPlane(_groundPlane, _v3b);
    const towardHit = hit
      ? (hit.x - _raycaster.ray.origin.x) * _raycaster.ray.direction.x +
        (hit.z - _raycaster.ray.origin.z) * _raycaster.ray.direction.z
      : -1;
    if (hit && towardHit > 0 && Math.hypot(hit.x - this.camTarget.x, hit.z - this.camTarget.z) <= 44) {
      out.x = Math.max(T * 1.5, Math.min((N - 1.5) * T, hit.x * T));
      out.y = Math.max(T * 1.5, Math.min((N - 1.5) * T, hit.z * T));
      return true;
    }
    const dirX = _raycaster.ray.direction.x;
    const dirZ = _raycaster.ray.direction.z;
    const hLen = Math.hypot(dirX, dirZ);
    if (hLen < 0.001) return false;
    const px = this.camTarget.x + (dirX / hLen) * 16;
    const pz = this.camTarget.z + (dirZ / hLen) * 16;
    out.x = Math.max(T * 1.5, Math.min((N - 1.5) * T, px * T));
    out.y = Math.max(T * 1.5, Math.min((N - 1.5) * T, pz * T));
    return true;
  }

  public raycastHouseWalkPoint(
    clientX: number,
    clientY: number,
    rect: DOMRect,
    fallbackFloorY: number,
    out: { x: number; y: number; floorY: number }
  ): boolean {
    if (!this.houseInterior || !this.houseInterior.group.visible || rect.width <= 0 || rect.height <= 0) {
      return false;
    }
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);

    const targets = this.houseInterior.getWalkableTargets();
    if (targets && targets.length > 0) {
      const hits = _raycaster.intersectObjects(targets, true);
      for (let i = 0; i < hits.length; i++) {
        const hitObj = hits[i].object;
        let p: THREE.Object3D | null = hitObj;
        let vis = true;
        let foundFloor: number | null = null;
        while (p && p !== this.houseInterior.group) {
          if (!p.visible) {
            vis = false;
            break;
          }
          if (foundFloor === null && typeof p.userData?.walkFloorY === 'number') {
            foundFloor = p.userData.walkFloorY;
          }
          p = p.parent;
        }
        if (!vis) continue;
        const pt = hits[i].point;
        const clampedLx = Math.max(HOUSE_MIN_X + 0.55, Math.min(HOUSE_MAX_X - 0.55, pt.x - HOUSE_ORIGIN_TX));
        const clampedLz = Math.max(-HOUSE_HALF_D + 0.55, Math.min(HOUSE_HALF_D - 0.55, pt.z - HOUSE_ORIGIN_TZ));
        out.x = (HOUSE_ORIGIN_TX + clampedLx) * T;
        out.y = (HOUSE_ORIGIN_TZ + clampedLz) * T;
        out.floorY = foundFloor ?? fallbackFloorY;
        return true;
      }
    }

    _groundPlane.constant = -fallbackFloorY;
    const planeHit = _raycaster.ray.intersectPlane(_groundPlane, _v3b);
    if (!planeHit) return false;
    const clampedLx = Math.max(HOUSE_MIN_X + 0.55, Math.min(HOUSE_MAX_X - 0.55, planeHit.x - HOUSE_ORIGIN_TX));
    const clampedLz = Math.max(-HOUSE_HALF_D + 0.55, Math.min(HOUSE_HALF_D - 0.55, planeHit.z - HOUSE_ORIGIN_TZ));
    out.x = (HOUSE_ORIGIN_TX + clampedLx) * T;
    out.y = (HOUSE_ORIGIN_TZ + clampedLz) * T;
    out.floorY = fallbackFloorY;
    return true;
  }

  public setHouseInspectTarget(target: {
    localX: number;
    localY: number;
    localZ: number;
    floorY: number;
    normalX: number;
    normalZ: number;
    dist: number;
    minDist: number;
    maxDist: number;
    orbit: boolean;
    elevOffset?: number;
  } | null): void {
    if (!target) {
      this.houseInspect = null;
      return;
    }
    const nLen = Math.hypot(target.normalX, target.normalZ) || 1;
    this.houseInspect = {
      localX: target.localX,
      localY: target.localY,
      localZ: target.localZ,
      floorY: target.floorY,
      normalX: target.normalX / nLen,
      normalZ: target.normalZ / nLen,
      dist: target.dist,
      minDist: target.minDist,
      maxDist: target.maxDist,
      orbit: target.orbit,
      elevOffset: target.elevOffset ?? 0,
      yawOffset: 0,
      pitchOffset: target.orbit ? 0.14 : 0.0,
    };
  }

  public nudgeHouseInspectOrbit(deltaYaw: number, deltaPitch: number): void {
    const hi = this.houseInspect;
    if (!hi) return;
    if (hi.orbit) {
      hi.yawOffset += deltaYaw;
    } else {
      hi.yawOffset = THREE.MathUtils.clamp(hi.yawOffset + deltaYaw, -0.68, 0.68);
    }
    hi.pitchOffset = THREE.MathUtils.clamp(hi.pitchOffset + deltaPitch, hi.orbit ? -0.35 : -0.38, 0.68);
  }

  public zoomHouseInspect(delta: number): void {
    const hi = this.houseInspect;
    if (!hi) return;
    hi.dist = THREE.MathUtils.clamp(hi.dist + delta, hi.minDist, hi.maxDist);
  }

  public clearHouseInspect(): void {
    this.houseInspect = null;
  }

  public isHouseInspectActive(): boolean {
    return this.houseInspect !== null;
  }

  public getPlayerFacingYaw(): number {
    return this.playerRig.root.rotation.y;
  }

  public raycastHouseInteractable(
    clientX: number,
    clientY: number,
    rect: DOMRect
  ): {
    action?: HouseInteractionAction;
    decoId?: string;
    carryId?: string;
    inspectId?: string;
  } | null {
    if (!this.houseInterior || !this.houseInterior.group.visible || rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const targets = this.houseInterior.getRaycastTargets();
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    if (targets && targets.length > 0) {
      const hits = _raycaster.intersectObjects(targets, true);
      for (let i = 0; i < hits.length; i++) {
        let cur: THREE.Object3D | null = hits[i].object;
        let vis = true;
        let action: HouseInteractionAction | undefined;
        let decoId: string | undefined;
        let carryId: string | undefined;
        let inspectId: string | undefined;
        while (cur && cur !== this.houseInterior.group) {
          if (!cur.visible) {
            vis = false;
            break;
          }
          if (!carryId && cur.userData?.houseCarryId) carryId = String(cur.userData.houseCarryId);
          if (!inspectId && cur.userData?.houseInspectId) inspectId = String(cur.userData.houseInspectId);
          if (!decoId && cur.userData?.houseDecoId) decoId = String(cur.userData.houseDecoId);
          if (!action && cur.userData?.houseAction) action = cur.userData.houseAction as HouseInteractionAction;
          cur = cur.parent;
        }
        if (vis && (carryId || inspectId || decoId || action)) {
          return { action, decoId, carryId, inspectId };
        }
      }
    }

    // Secondary pass over full house root so tagged artworks, props, and carryables outside the fast target list remain clickable.
    const rootObj = this.houseInterior.getRaycastRoot();
    const allHits = _raycaster.intersectObject(rootObj, true);
    for (let i = 0; i < allHits.length; i++) {
      const h = allHits[i];
      let cur: THREE.Object3D | null = h.object;
      let vis = true;
      let inspectId: string | undefined;
      let action: HouseInteractionAction | undefined;
      let carryId: string | undefined;
      let decoId: string | undefined;
      while (cur && cur !== rootObj) {
        if (!cur.visible) {
          vis = false;
          break;
        }
        if (!carryId && cur.userData?.houseCarryId) carryId = String(cur.userData.houseCarryId);
        if (!inspectId && cur.userData?.houseInspectId) inspectId = String(cur.userData.houseInspectId);
        if (!decoId && cur.userData?.houseDecoId) decoId = String(cur.userData.houseDecoId);
        if (!action && cur.userData?.houseAction) action = cur.userData.houseAction as HouseInteractionAction;
        cur = cur.parent;
      }
      if (!vis) continue;
      if (carryId || inspectId || decoId || action) {
        return { carryId, inspectId, decoId, action };
      }
    }
    return null;
  }

  public snapCameraNextFrame(): void {
    this.camInitialized = false;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    for (const g of this.ownedGeos) g.dispose();
    for (const m of this.ownedMats) m.dispose();
    for (const tex of this.ownedTextures) tex.dispose();
    this.ownedGeos = [];
    this.ownedMats = [];
    this.ownedTextures = [];
    disposeAllWorldTextures();
    this.houseInterior?.dispose();
    this.houseInterior = null;
    disposeMochiRig(this.playerRig);
    for (const rig of this.npcRigs) disposeMochiRig(rig);
    for (const rig of this.hollowRigs) disposeMochiRig(rig);
    for (const rig of this.ghostRigs) disposeMochiRig(rig);
    disposeCompanionRig(this.companionRig);

    this.renderPass?.dispose();
    this.bloomPass?.dispose();
    this.filmicPass?.dispose();
    this.outputPass?.dispose();
    this.composer?.dispose();
    this.renderPass = null;
    this.bloomPass = null;
    this.filmicPass = null;
    this.outputPass = null;
    this.composer = null;

    this.envRT.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
