import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PlayerLook } from '../game/engine';
import {
  createMochiRig,
  updateMochiRig,
  disposeMochiRig,
  createCompanionRig,
  updateCompanionRig,
  disposeCompanionRig,
} from '../game/mochiModel3D';
import { MOCHI_GEO } from '../game/mochiGeometries3D';
import { isHumanSpecies } from '../game/constants';
import type { MerfolkPreviewPose } from '../game/merfolkModel3D';

export type { MerfolkPreviewPose };
export type WingPreviewPose = 'auto' | 'hover' | 'fly' | 'glide' | 'twirl' | 'wave';
export type StudioEmote = 'idle' | 'walk' | 'wave' | 'twirl' | 'dance';
export type StudioLightingMood = 'day' | 'dawn' | 'starlight' | 'boutique' | 'sakura';
export type StudioCameraPreset =
  | 'front'
  | 'three_quarter'
  | 'side'
  | 'back'
  | 'face'
  | 'hair_side'
  | 'hair_back'
  | 'outfit'
  | 'shoes'
  | 'companion';

interface MochiStudioPreview3DProps {
  look: PlayerLook;
  emote: StudioEmote;
  lightingMood: StudioLightingMood;
  cameraPreset: StudioCameraPreset;
  presetTrigger: number;
  forceShowWings?: boolean;
  wingRevealScale?: number;
  wingPartReveals?: {
    boots: number;
    legs: number;
    torso: number;
    arms: number;
    head: number;
    wings?: number;
  };
  wingPose?: WingPreviewPose;
  forceShowMerfolk?: boolean;
  merfolkRevealScale?: number;
  merfolkPartReveals?: {
    tail: number;
    outfit: number;
    bracers: number;
    hair?: number;
  };
  transformGlowBoost?: number;
  merfolkPose?: MerfolkPreviewPose;
  className?: string;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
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

interface PresetSpec {
  yaw: number;
  pitch: number;
  /** Fraction of measured character height that should fill the view vertically */
  fitFactor: number;
  /** Anchor mode relative to the live character rig */
  anchor: 'full' | 'head' | 'outfit' | 'shoes' | 'companion';
  /** Base distance floor before aspect compensation */
  minDist: number;
  maxDist: number;
}

const PRESET_SPECS: Record<StudioCameraPreset, PresetSpec> = {
  front: { yaw: 0, pitch: 0.08, fitFactor: 0.72, anchor: 'full', minDist: 2.35, maxDist: 4.5 },
  three_quarter: { yaw: 0.52, pitch: 0.12, fitFactor: 0.72, anchor: 'full', minDist: 2.35, maxDist: 4.5 },
  side: { yaw: Math.PI * 0.5, pitch: 0.09, fitFactor: 0.72, anchor: 'full', minDist: 2.35, maxDist: 4.5 },
  back: { yaw: Math.PI, pitch: 0.12, fitFactor: 0.72, anchor: 'full', minDist: 2.4, maxDist: 4.6 },
  face: { yaw: 0.1, pitch: 0.04, fitFactor: 0.28, anchor: 'head', minDist: 1.15, maxDist: 2.1 },
  hair_side: { yaw: Math.PI * 0.44, pitch: 0.08, fitFactor: 0.34, anchor: 'head', minDist: 1.32, maxDist: 2.35 },
  hair_back: { yaw: Math.PI - 0.14, pitch: 0.1, fitFactor: 0.36, anchor: 'head', minDist: 1.4, maxDist: 2.45 },
  outfit: { yaw: 0.28, pitch: 0.09, fitFactor: 0.56, anchor: 'outfit', minDist: 1.9, maxDist: 3.6 },
  shoes: { yaw: 0.42, pitch: 0.22, fitFactor: 0.34, anchor: 'shoes', minDist: 1.35, maxDist: 2.5 },
  companion: { yaw: -0.28, pitch: 0.18, fitFactor: 0.52, anchor: 'companion', minDist: 1.4, maxDist: 2.6 },
};

interface MoodTheme {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  bgHalo: string;
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  keyCol: number;
  keyInt: number;
  rimCol: number;
  rimInt: number;
  fillCol: number;
  fillInt: number;
  backBounceCol: number;
  backBounceInt: number;
  moteCol: number;
  turfCol: number;
  stoneCol: number;
  rimMetalCol: number;
  envIntensity: number;
}

const MOOD_THEMES: Record<StudioLightingMood, MoodTheme> = {
  day: {
    bgTop: '#7fa6cf',
    bgMid: '#b8d1ea',
    bgBottom: '#dce7f3',
    bgHalo: 'rgba(255, 252, 244, 0.72)',
    hemiSky: 0xffffff,
    hemiGround: 0xb9b4ab,
    hemiInt: 1.25,
    keyCol: 0xfff8ed,
    keyInt: 2.15,
    rimCol: 0xd9ecff,
    rimInt: 1.45,
    fillCol: 0xf4f7fc,
    fillInt: 0.92,
    backBounceCol: 0xfff3de,
    backBounceInt: 0.65,
    moteCol: 0xf6de8d,
    turfCol: 0xd8dce3,
    stoneCol: 0xe8e2d8,
    rimMetalCol: 0xd4a842,
    envIntensity: 0.85,
  },
  dawn: {
    bgTop: '#8e5a65',
    bgMid: '#d5a18e',
    bgBottom: '#f2d9c2',
    bgHalo: 'rgba(255, 232, 200, 0.68)',
    hemiSky: 0xffe6d4,
    hemiGround: 0x8a6d62,
    hemiInt: 1.22,
    keyCol: 0xffdfb8,
    keyInt: 2.25,
    rimCol: 0xffc69a,
    rimInt: 1.55,
    fillCol: 0xfff0e6,
    fillInt: 0.9,
    backBounceCol: 0xffbfa1,
    backBounceInt: 0.62,
    moteCol: 0xf8cf78,
    turfCol: 0xd6c4b8,
    stoneCol: 0xe5d8cd,
    rimMetalCol: 0xe0b254,
    envIntensity: 0.85,
  },
  starlight: {
    bgTop: '#161f38',
    bgMid: '#2a3960',
    bgBottom: '#3c4d7a',
    bgHalo: 'rgba(155, 188, 255, 0.42)',
    hemiSky: 0xbdd1ff,
    hemiGround: 0x3b4462,
    hemiInt: 1.22,
    keyCol: 0xf0f4ff,
    keyInt: 2.05,
    rimCol: 0x99d0ff,
    rimInt: 1.75,
    fillCol: 0xd4e0ff,
    fillInt: 0.88,
    backBounceCol: 0xe8c77a,
    backBounceInt: 0.58,
    moteCol: 0x9de6ff,
    turfCol: 0x4b5675,
    stoneCol: 0x8c94ab,
    rimMetalCol: 0xe6be5c,
    envIntensity: 0.9,
  },
  boutique: {
    bgTop: '#352647',
    bgMid: '#5a4370',
    bgBottom: '#7c6291',
    bgHalo: 'rgba(255, 224, 240, 0.46)',
    hemiSky: 0xf9e8f5,
    hemiGround: 0x624d72,
    hemiInt: 1.28,
    keyCol: 0xfff6ee,
    keyInt: 2.15,
    rimCol: 0xffd2e6,
    rimInt: 1.65,
    fillCol: 0xf9eef6,
    fillInt: 0.95,
    backBounceCol: 0xf2d58a,
    backBounceInt: 0.62,
    moteCol: 0xf5d684,
    turfCol: 0x68527a,
    stoneCol: 0xb7a7c2,
    rimMetalCol: 0xe8c15d,
    envIntensity: 0.92,
  },
  sakura: {
    bgTop: '#8e6e8f',
    bgMid: '#d9b7c8',
    bgBottom: '#f2e0e8',
    bgHalo: 'rgba(255, 245, 249, 0.72)',
    hemiSky: 0xfff0f6,
    hemiGround: 0x9c8698,
    hemiInt: 1.26,
    keyCol: 0xfff6ee,
    keyInt: 2.12,
    rimCol: 0xffcce0,
    rimInt: 1.5,
    fillCol: 0xfff2f7,
    fillInt: 0.92,
    backBounceCol: 0xffe0ee,
    backBounceInt: 0.6,
    moteCol: 0xf9d896,
    turfCol: 0xdfd0d8,
    stoneCol: 0xeadce2,
    rimMetalCol: 0xdfb458,
    envIntensity: 0.85,
  },
};

function createStudioBgTexture(theme: MoodTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Smooth studio cyclorama gradient
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, theme.bgTop);
    g.addColorStop(0.54, theme.bgMid);
    g.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Soft radial spotlight halo right behind the character silhouette
    const halo = ctx.createRadialGradient(128, 124, 10, 128, 124, 122);
    halo.addColorStop(0, theme.bgHalo);
    halo.addColorStop(0.52, theme.bgHalo.replace(/[\d.]+\)$/, '0.18)'));
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle bottom floor bounce glow
    const floorGlow = ctx.createRadialGradient(128, 224, 8, 128, 224, 118);
    floorGlow.addColorStop(0, theme.bgHalo.replace(/[\d.]+\)$/, '0.26)'));
    floorGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0, 'rgba(18, 20, 32, 0.44)');
    g.addColorStop(0.5, 'rgba(18, 20, 32, 0.22)');
    g.addColorStop(1, 'rgba(18, 20, 32, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Pre-allocated math helpers (zero per-frame GC allocation)
const _headWorld = new THREE.Vector3();
const _compWorld = new THREE.Vector3();
const _rigBox = new THREE.Box3();
const _tmpMeshBox = new THREE.Box3();
const _lookVec = new THREE.Vector3();

function accumulateVisibleBounds(obj: THREE.Object3D, out: THREE.Box3): void {
  if (!obj.visible) return;
  if ((obj as THREE.Mesh).isMesh) {
    const mesh = obj as THREE.Mesh;
    const geo = mesh.geometry;
    if (geo) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (geo.boundingBox) {
        _tmpMeshBox.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
        out.union(_tmpMeshBox);
      }
    }
  }
  const children = obj.children;
  for (let i = 0; i < children.length; i++) {
    accumulateVisibleBounds(children[i], out);
  }
}

const FOV_DEG = 34;
const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV_DEG * 0.5));

const ZOOM_MIN = 0.92;
const ZOOM_MAX = 5.4;

export const MochiStudioPreview3D: React.FC<MochiStudioPreview3DProps> = ({
  look,
  emote,
  lightingMood,
  cameraPreset,
  presetTrigger,
  forceShowWings = false,
  wingRevealScale,
  wingPartReveals,
  wingPose = 'auto',
  forceShowMerfolk = false,
  merfolkRevealScale,
  merfolkPartReveals,
  transformGlowBoost,
  merfolkPose = 'auto',
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const lookRef = useRef(look);
  const emoteRef = useRef(emote);
  const moodRef = useRef(lightingMood);
  const forceWingsRef = useRef(forceShowWings);
  const wingRevealRef = useRef<number | undefined>(wingRevealScale);
  const wingPartRevealsRef = useRef(wingPartReveals);
  const wingPoseRef = useRef<WingPreviewPose>(wingPose);
  const forceMerfolkRef = useRef(forceShowMerfolk);
  const merfolkRevealRef = useRef<number | undefined>(merfolkRevealScale);
  const merfolkPartRevealsRef = useRef(merfolkPartReveals);
  const txGlowBoostRef = useRef<number | undefined>(transformGlowBoost);
  const merfolkPoseRef = useRef<MerfolkPreviewPose>(merfolkPose);
  const presetKeyRef = useRef<StudioCameraPreset>(cameraPreset);
  const userOrbitRef = useRef({
    yaw: PRESET_SPECS[cameraPreset].yaw,
    pitch: PRESET_SPECS[cameraPreset].pitch,
    zoomMul: 1.0,
  });
  const isDraggingRef = useRef(false);

  lookRef.current = look;
  emoteRef.current = emote;
  moodRef.current = lightingMood;
  forceWingsRef.current = forceShowWings;
  wingRevealRef.current = wingRevealScale;
  wingPartRevealsRef.current = wingPartReveals;
  wingPoseRef.current = wingPose;
  forceMerfolkRef.current = forceShowMerfolk;
  merfolkRevealRef.current = merfolkRevealScale;
  merfolkPartRevealsRef.current = merfolkPartReveals;
  txGlowBoostRef.current = transformGlowBoost;
  merfolkPoseRef.current = merfolkPose;

  useEffect(() => {
    presetKeyRef.current = cameraPreset;
    const spec = PRESET_SPECS[cameraPreset];
    userOrbitRef.current.yaw = spec.yaw;
    userOrbitRef.current.pitch = spec.pitch;
    userOrbitRef.current.zoomMul = 1.0;
  }, [cameraPreset, presetTrigger]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let rafId = 0;
    let softTimer: ReturnType<typeof setTimeout> | null = null;
    let syncPollTimer: ReturnType<typeof setTimeout> | null = null;

    // Detect software WebGL once via temp context and release immediately
    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      probeCanvas.getContext('webgl');
    const isSoftware = probeGl ? detectSoftwareGl(probeGl) : false;
    probeGl?.getExtension('WEBGL_lose_context')?.loseContext();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftware,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    if (!isSoftware) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgTextures: Record<StudioLightingMood, THREE.CanvasTexture> = {
      day: createStudioBgTexture(MOOD_THEMES.day),
      dawn: createStudioBgTexture(MOOD_THEMES.dawn),
      starlight: createStudioBgTexture(MOOD_THEMES.starlight),
      boutique: createStudioBgTexture(MOOD_THEMES.boutique),
      sakura: createStudioBgTexture(MOOD_THEMES.sakura),
    };
    scene.background = bgTextures[moodRef.current] || bgTextures.day;

    // Neutral studio PMREM reflections so hair sheen, eyes, metallic trim & fabrics stay true-to-color
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      if ('environmentIntensity' in scene) {
        (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.85;
      }
      roomEnv.dispose();
    } catch {
      // Safe fallback if PMREM isn't available
    }

    const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.08, 40);

    // Balanced Studio 4-Light Rig (Warm Key, Cool Fill, Crisp Silhouette Rim, Soft Back Bounce)
    const hemi = new THREE.HemisphereLight(0xffffff, 0xb9b4ab, 1.25);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff8ed, 2.15);
    keyLight.position.set(2.4, 4.2, 3.2);
    if (!isSoftware) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2.2;
      keyLight.shadow.camera.right = 2.2;
      keyLight.shadow.camera.top = 3.2;
      keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.bias = -0.0006;
      keyLight.shadow.normalBias = 0.022;
      keyLight.shadow.radius = 2.5;
    }
    scene.add(keyLight);

    // Crisp rim light separates dark hair & dark outfits vividly from every backdrop
    const rimLight = new THREE.DirectionalLight(0xd9ecff, 1.45);
    rimLight.position.set(-2.6, 2.8, -2.6);
    scene.add(rimLight);

    // Sculpted soft front-side fill light so eyes, skin, bangs, & outfit details stay clear
    const fillLight = new THREE.DirectionalLight(0xf4f7fc, 0.92);
    fillLight.position.set(-2.2, 1.35, 3.1);
    scene.add(fillLight);

    // Opposite warm bounce light removes muddy shadow sides when orbiting to Back / Side
    const backBounceLight = new THREE.DirectionalLight(0xfff3de, 0.65);
    backBounceLight.position.set(2.1, 1.6, -2.9);
    scene.add(backBounceLight);

    // Clean Low-Profile Sculpted Studio Pedestal (owned geometries/materials disposed on unmount)
    const studioGroup = new THREE.Group();
    scene.add(studioGroup);

    const plinthProfile = [
      new THREE.Vector2(0.0, -0.18),
      new THREE.Vector2(1.42, -0.18),
      new THREE.Vector2(1.4, -0.1),
      new THREE.Vector2(1.32, -0.05),
      new THREE.Vector2(1.28, 0.01),
      new THREE.Vector2(1.22, 0.046),
      new THREE.Vector2(0.0, 0.046),
    ];
    const stoneGeo = new THREE.LatheGeometry(plinthProfile, 56);
    const stoneMat = new THREE.MeshPhysicalMaterial({
      color: 0xe8e2d8,
      roughness: 0.56,
      metalness: 0.04,
      clearcoat: 0.16,
      clearcoatRoughness: 0.42,
    });
    const stoneBase = new THREE.Mesh(stoneGeo, stoneMat);
    stoneBase.receiveShadow = true;
    studioGroup.add(stoneBase);

    const turfGeo = new THREE.CylinderGeometry(1.16, 1.18, 0.026, 56);
    const turfMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8dce3,
      roughness: 0.62,
      metalness: 0.05,
      clearcoat: 0.12,
      clearcoatRoughness: 0.4,
    });
    const turfTop = new THREE.Mesh(turfGeo, turfMat);
    turfTop.position.y = 0.046;
    turfTop.receiveShadow = true;
    studioGroup.add(turfTop);

    const rimGeo = new THREE.TorusGeometry(1.21, 0.016, 12, 64);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4a842,
      roughness: 0.24,
      metalness: 0.78,
      clearcoat: 0.45,
      clearcoatRoughness: 0.14,
    });
    const rimRing = new THREE.Mesh(rimGeo, rimMat);
    rimRing.position.y = 0.052;
    studioGroup.add(rimRing);

    const innerRingGeo = new THREE.TorusGeometry(0.86, 0.008, 10, 64);
    innerRingGeo.rotateX(Math.PI / 2);
    const innerRing = new THREE.Mesh(innerRingGeo, rimMat);
    innerRing.position.y = 0.06;
    studioGroup.add(innerRing);

    const tickGeo = new THREE.BoxGeometry(0.018, 0.006, 0.12);
    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, rimMat);
      tick.position.set(Math.sin(ka) * 0.99, 0.061, Math.cos(ka) * 0.99);
      tick.rotation.y = ka;
      studioGroup.add(tick);
    }

    // Soft radial contact shadow under character feet so it feels cleanly grounded
    const contactShadowGeo = new THREE.PlaneGeometry(1.05, 1.05);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const contactShadowTex = createContactShadowTexture();
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.position.y = 0.062;
    studioGroup.add(contactShadow);

    // Subtle botanical accents along the far rim (kept low so they never block shoes)
    const flowerMats = [
      new THREE.MeshPhysicalMaterial({
        color: 0xf4a8c4,
        roughness: 0.46,
        sheen: 0.45,
        sheenColor: new THREE.Color(0xffe4ee),
      }),
      new THREE.MeshPhysicalMaterial({
        color: 0xf5e3ae,
        roughness: 0.46,
        sheen: 0.45,
        sheenColor: new THREE.Color(0xffffff),
      }),
      new THREE.MeshPhysicalMaterial({
        color: 0x9cd2eb,
        roughness: 0.46,
        sheen: 0.45,
        sheenColor: new THREE.Color(0xe2f5ff),
      }),
    ];
    const pistilMat = new THREE.MeshStandardMaterial({ color: 0xe6ba46, roughness: 0.28, metalness: 0.65 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52;
      const blossom = new THREE.Group();
      blossom.position.set(Math.cos(a) * 1.19, 0.06, Math.sin(a) * 1.19);
      blossom.rotation.y = a * 1.3;
      const pMat = flowerMats[i % flowerMats.length];
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(MOCHI_GEO.flowerPetal, pMat);
        petal.position.set(Math.cos(pa) * 0.028, 0.004, Math.sin(pa) * 0.028);
        petal.rotation.set(Math.PI * 0.44, -pa + Math.PI / 2, 0);
        petal.scale.setScalar(0.28);
        blossom.add(petal);
      }
      const center = new THREE.Mesh(MOCHI_GEO.orb, pistilMat);
      center.position.y = 0.012;
      center.scale.set(0.2, 0.12, 0.2);
      blossom.add(center);
      studioGroup.add(blossom);
    }

    // Gentle Ambient Sparkle Motes (placed cleanly out at plinth perimeter so they never obscure face)
    const MOTE_COUNT = 10;
    const moteGeo = new THREE.SphereGeometry(0.022, 6, 6);
    const moteMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.55 });
    const motes: THREE.Mesh[] = [];
    for (let i = 0; i < MOTE_COUNT; i++) {
      const m = new THREE.Mesh(moteGeo, moteMat);
      studioGroup.add(m);
      motes.push(m);
    }

    // Character & Companion Rigs
    const rig = createMochiRig();
    rig.root.position.set(0, 0.059, 0);
    scene.add(rig.root);

    const companionRig = createCompanionRig();
    companionRig.root.position.set(-0.82, 0.06, -0.06);
    scene.add(companionRig.root);

    // Camera smoothed state
    const camCur = {
      yaw: userOrbitRef.current.yaw,
      pitch: userOrbitRef.current.pitch,
      dist: 2.9,
      lookX: 0,
      lookY: 0.85,
      lookZ: 0,
    };

    // Cached bounding estimates (updated smoothly on look/species/form changes)
    let measuredKey = '';
    let measuredTopY = 1.65;
    let measuredHeadY = 1.3;
    let measuredMinY = 0.06;

    // Track viewport size for responsive aspect-aware framing
    let viewportAspect = 1;
    const updateSize = () => {
      if (!host) return;
      const w = Math.max(120, host.clientWidth);
      const h = Math.max(120, host.clientHeight);
      viewportAspect = w / h;
      camera.aspect = viewportAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(host);

    // Pointer Drag Orbit + 2-Finger Touch Pinch Zoom + Wheel Zoom + Double-Click Reset
    const activePointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist: number | null = null;

    const getPinchDist = () => {
      if (activePointers.size < 2) return null;
      const pts = Array.from(activePointers.values());
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      isDraggingRef.current = true;
      lastPinchDist = getPinchDist();
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const prev = activePointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;

      if (activePointers.size >= 2) {
        const curDist = getPinchDist();
        if (curDist !== null && lastPinchDist !== null) {
          const delta = curDist - lastPinchDist;
          userOrbitRef.current.zoomMul = THREE.MathUtils.clamp(
            userOrbitRef.current.zoomMul - delta * 0.0045,
            0.48,
            1.75
          );
        }
        lastPinchDist = curDist;
      } else {
        userOrbitRef.current.yaw -= dx * 0.011;
        userOrbitRef.current.pitch = THREE.MathUtils.clamp(
          userOrbitRef.current.pitch + dy * 0.0075,
          -0.22,
          0.78
        );
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      lastPinchDist = getPinchDist();
      isDraggingRef.current = activePointers.size > 0;
      renderer.domElement.releasePointerCapture?.(e.pointerId);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      userOrbitRef.current.zoomMul = THREE.MathUtils.clamp(
        userOrbitRef.current.zoomMul + e.deltaY * 0.0012,
        0.48,
        1.75
      );
    };

    const onDoubleClick = () => {
      const spec = PRESET_SPECS[presetKeyRef.current];
      userOrbitRef.current.yaw = spec.yaw;
      userOrbitRef.current.pitch = spec.pitch;
      userOrbitRef.current.zoomMul = 1.0;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointercancel', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });
    domEl.addEventListener('dblclick', onDoubleClick);

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    domEl.addEventListener('webglcontextlost', onContextLost);
    domEl.addEventListener('webglcontextrestored', onContextRestored);

    let lastMs = performance.now();
    let lastMood: StudioLightingMood | null = null;
    let firstFrame = true;

    const scheduleNextFrame = () => {
      if (disposed || contextLost) return;
      if (!isSoftware) {
        rafId = requestAnimationFrame(animate);
        return;
      }
      const gl2 = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        let checks = 0;
        const pollSync = () => {
          if (disposed || contextLost) {
            if (sync) gl2.deleteSync(sync);
            return;
          }
          checks++;
          const status = sync ? gl2.clientWaitSync(sync, 0, 0) : gl2.ALREADY_SIGNALED;
          if (status === gl2.TIMEOUT_EXPIRED && checks < 40) {
            syncPollTimer = setTimeout(pollSync, 5);
            return;
          }
          if (sync) gl2.deleteSync(sync);
          softTimer = setTimeout(() => {
            if (!disposed && !contextLost) rafId = requestAnimationFrame(animate);
          }, 80);
        };
        syncPollTimer = setTimeout(pollSync, 5);
      } else {
        softTimer = setTimeout(() => {
          if (!disposed && !contextLost) rafId = requestAnimationFrame(animate);
        }, 80);
      }
    };

    const animate = (nowMs: number) => {
      if (disposed || contextLost) return;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      const t = nowMs / 1000;

      // Sync backdrop mood
      const mood = moodRef.current;
      if (lastMood !== mood) {
        lastMood = mood;
        const theme = MOOD_THEMES[mood] || MOOD_THEMES.day;
        scene.background = bgTextures[mood] || bgTextures.day;
        hemi.color.setHex(theme.hemiSky);
        hemi.groundColor.setHex(theme.hemiGround);
        hemi.intensity = theme.hemiInt;
        keyLight.color.setHex(theme.keyCol);
        keyLight.intensity = theme.keyInt;
        rimLight.color.setHex(theme.rimCol);
        rimLight.intensity = theme.rimInt;
        fillLight.color.setHex(theme.fillCol);
        fillLight.intensity = theme.fillInt;
        backBounceLight.color.setHex(theme.backBounceCol);
        backBounceLight.intensity = theme.backBounceInt;
        moteMat.color.setHex(theme.moteCol);
        turfMat.color.setHex(theme.turfCol);
        stoneMat.color.setHex(theme.stoneCol);
        rimMat.color.setHex(theme.rimMetalCol);
        if ('environmentIntensity' in scene) {
          (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = theme.envIntensity;
        }
      }

      // Update floating motes cleanly along perimeter
      for (let i = 0; i < MOTE_COUNT; i++) {
        const a = t * 0.36 + (i / MOTE_COUNT) * Math.PI * 2;
        const rad = 1.24 + (i % 3) * 0.18;
        motes[i].position.set(
          Math.cos(a) * rad,
          0.32 + ((i * 0.21 + t * 0.15) % 1.48),
          Math.sin(a) * rad
        );
      }

      // Update 3D Mochi + Companion BEFORE computing live bounding focus
      const curEmote = emoteRef.current;
      const curLook = lookRef.current;
      const curWings = forceWingsRef.current;
      const curMerfolk = forceMerfolkRef.current;
      const curMerPose = curMerfolk ? merfolkPoseRef.current : 'auto';
      const curWingPose = curWings && !curMerfolk ? wingPoseRef.current : 'auto';
      const isBlinking = t % 4.1 < 0.13;
      const isMerSwim = curMerPose === 'swim';
      const isWingHover = curWingPose === 'hover';
      const isWingFly = curWingPose === 'fly';
      const isWingGlide = curWingPose === 'glide';
      const isWingTwirl = curWingPose === 'twirl';
      const isWingWave = curWingPose === 'wave';
      const isWalk =
        curMerPose !== 'auto'
          ? isMerSwim
          : curWingPose !== 'auto'
          ? isWingFly || isWingGlide
          : curEmote === 'walk';
      const effectiveEmote =
        curMerPose === 'float'
          ? 'float'
          : curMerPose === 'twirl' || isWingTwirl
          ? 'twirl'
          : curMerPose === 'wave' || isWingWave
          ? 'wave'
          : curMerPose === 'swim' || curMerPose === 'glide' || isWingHover || isWingFly || isWingGlide
          ? 'idle'
          : curEmote;

      updateMochiRig(rig, {
        look: curLook,
        time: t,
        dt,
        isMoving: isWalk,
        moveSpeed: isMerSwim
          ? 1.0
          : isWingFly
          ? 1.0
          : isWingGlide
          ? 0.85
          : isWalk
          ? 1.0
          : effectiveEmote === 'twirl'
          ? 0.65
          : 0,
        isBlinking,
        facingYaw: 0,
        scale: 1,
        isSwimming: isMerSwim,
        isDiving: isMerSwim,
        isFlying: isWingHover || isWingFly,
        isWingFlapping: isWingHover || isWingFly,
        isGliding: isWingGlide,
        emoteAnim: effectiveEmote,
        forceShowWings: curWings,
        wingRevealScale: wingRevealRef.current,
        wingPartReveals: wingPartRevealsRef.current,
        wingPose: curWingPose,
        forceShowMerfolk: curMerfolk,
        merfolkRevealScale: merfolkRevealRef.current,
        merfolkPartReveals: merfolkPartRevealsRef.current,
        transformGlowBoost: txGlowBoostRef.current,
        merfolkStudioPreview: curMerfolk,
        merfolkPose: curMerPose,
      });

      const compId = curLook.companion ?? 'gloom';
      updateCompanionRig(companionRig, compId, t, 0.25, isWalk);

      // Re-measure character proportions whenever species, size, bodyType, hair, hat, wings, or merfolk changes
      const sizeScaleKey = `${curLook.sp}|${curLook.bodyType || ''}|${curLook.size || ''}|${curLook.hat || ''}|${curLook.hair || ''}|${curWings ? 1 : 0}|${curMerfolk ? 1 : 0}`;
      if (sizeScaleKey !== measuredKey) {
        measuredKey = sizeScaleKey;
        rig.root.updateMatrixWorld(true);
        rig.headGroup.getWorldPosition(_headWorld);
        _rigBox.makeEmpty();
        accumulateVisibleBounds(rig.root, _rigBox);
        const isHuman = isHumanSpecies(curLook.sp);
        if (!_rigBox.isEmpty() && isFinite(_rigBox.max.y) && _rigBox.max.y > _rigBox.min.y + 0.25) {
          // Keep topY generous for crowns/ears/hats without letting giant wing tips dwarf the player
          const rawTop = Math.min(_rigBox.max.y, isHuman ? 2.45 : 2.15);
          measuredTopY = THREE.MathUtils.clamp(rawTop, 0.72, 2.5);
          measuredMinY = THREE.MathUtils.clamp(_rigBox.min.y, -0.35, 0.3);
        } else {
          measuredTopY = isHuman ? 1.82 : 1.38;
          measuredMinY = 0.06;
        }
        measuredHeadY = THREE.MathUtils.clamp(_headWorld.y, 0.42, 2.2);
      }

      // Dynamic anchor & aspect-compensated framing for the active preset
      const presetKey = presetKeyRef.current;
      const spec = PRESET_SPECS[presetKey] || PRESET_SPECS.three_quarter;
      const charH = Math.max(0.75, measuredTopY - measuredMinY);
      const isHeadClose = spec.anchor === 'head';
      const isCompanionView = spec.anchor === 'companion';
      const isOutfitView = spec.anchor === 'outfit';
      const isShoesView = spec.anchor === 'shoes';

      let tgtLookX = 0;
      let tgtLookY = measuredMinY + charH * 0.52;
      let tgtLookZ = 0;

      if (isHeadClose) {
        tgtLookY = measuredHeadY + (presetKey === 'face' ? 0.01 : 0.055);
      } else if (isOutfitView) {
        tgtLookY = measuredMinY + charH * 0.44;
      } else if (isShoesView) {
        tgtLookY = measuredMinY + Math.min(0.32, charH * 0.2);
      } else if (isCompanionView) {
        companionRig.root.getWorldPosition(_compWorld);
        tgtLookX = _compWorld.x;
        tgtLookY = _compWorld.y + 0.42;
        tgtLookZ = _compWorld.z;
      } else {
        // Full body: nudge framing slightly higher so head/hair/hat have generous headroom and shoes rest nicely above bottom edge
        tgtLookY = measuredMinY + charH * (curWings ? 0.53 : curMerfolk ? 0.46 : 0.51);
      }

      // Compute distance so vertical target span fits cleanly inside viewport even on narrow/short containers
      const fitHeight = isHeadClose
        ? Math.max(0.58, charH * spec.fitFactor)
        : isShoesView
        ? Math.max(0.58, charH * spec.fitFactor)
        : isCompanionView
        ? 0.92
        : Math.max(0.95, charH) * (curWings ? 1.18 : curMerfolk ? 1.1 : 1.0);
      const verticalCoverage = isHeadClose ? 0.62 : isShoesView ? 0.56 : isOutfitView ? 0.68 : 0.72;
      let autoDist = fitHeight / (2 * TAN_HALF_FOV * verticalCoverage);
      // Narrow portrait canvases shrink horizontal FOV; gently step camera back so ears/shoulders/wings never clip
      if (viewportAspect < 0.85) {
        const aspectFactor = Math.min(1.42, 0.85 / Math.max(0.45, viewportAspect));
        autoDist *= 1 + (aspectFactor - 1) * (curWings ? 0.78 : 0.45);
      }
      // Very wide short canvases need a tiny step back when viewing wide wings
      if (curWings && viewportAspect > 1.35) {
        autoDist *= 1.08;
      }
      const clampedBaseDist = THREE.MathUtils.clamp(autoDist, spec.minDist, spec.maxDist);
      const tgtDist = THREE.MathUtils.clamp(clampedBaseDist * userOrbitRef.current.zoomMul, ZOOM_MIN, ZOOM_MAX);

      // Hide companion gently during tight head/hair/shoe close-ups or keep visible on full/buddy views
      companionRig.root.visible = !isHeadClose && !isShoesView;

      if (firstFrame) {
        firstFrame = false;
        camCur.yaw = userOrbitRef.current.yaw;
        camCur.pitch = userOrbitRef.current.pitch;
        camCur.dist = tgtDist;
        camCur.lookX = tgtLookX;
        camCur.lookY = tgtLookY;
        camCur.lookZ = tgtLookZ;
      } else {
        camCur.yaw = THREE.MathUtils.damp(camCur.yaw, userOrbitRef.current.yaw, 11, dt);
        camCur.pitch = THREE.MathUtils.damp(camCur.pitch, userOrbitRef.current.pitch, 11, dt);
        camCur.dist = THREE.MathUtils.damp(camCur.dist, tgtDist, 10, dt);
        camCur.lookX = THREE.MathUtils.damp(camCur.lookX, tgtLookX, 10, dt);
        camCur.lookY = THREE.MathUtils.damp(camCur.lookY, tgtLookY, 10, dt);
        camCur.lookZ = THREE.MathUtils.damp(camCur.lookZ, tgtLookZ, 10, dt);
      }

      const cosP = Math.cos(camCur.pitch);
      camera.position.set(
        camCur.lookX + Math.sin(camCur.yaw) * cosP * camCur.dist,
        camCur.lookY + Math.sin(camCur.pitch) * camCur.dist,
        camCur.lookZ + Math.cos(camCur.yaw) * cosP * camCur.dist
      );
      _lookVec.set(camCur.lookX, camCur.lookY, camCur.lookZ);
      camera.lookAt(_lookVec);

      // Soft contact shadow tracks character subtle hover/swim lift
      const footHeight = Math.max(0, measuredMinY - 0.05);
      contactShadowMat.opacity = curMerfolk || isWingHover || isWingFly ? 0.34 : THREE.MathUtils.clamp(0.68 - footHeight * 0.45, 0.28, 0.68);

      renderer.render(scene, camera);
      scheduleNextFrame();
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (softTimer !== null) clearTimeout(softTimer);
      if (syncPollTimer !== null) clearTimeout(syncPollTimer);
      ro.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointercancel', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('dblclick', onDoubleClick);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);

      stoneGeo.dispose();
      stoneMat.dispose();
      turfGeo.dispose();
      turfMat.dispose();
      rimGeo.dispose();
      innerRingGeo.dispose();
      tickGeo.dispose();
      rimMat.dispose();
      contactShadowGeo.dispose();
      contactShadowTex.dispose();
      contactShadowMat.dispose();
      flowerMats.forEach((m) => m.dispose());
      pistilMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      Object.values(bgTextures).forEach((tex) => tex.dispose());

      disposeMochiRig(rig);
      disposeCompanionRig(companionRig);

      envRT?.dispose();
      pmrem?.dispose();
      renderer.dispose();
      if (domEl.parentNode === host) host.removeChild(domEl);
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={`relative select-none cursor-grab active:cursor-grabbing overflow-hidden ${className}`}
      aria-label="Interactive 3D Mochi Character Preview — drag to rotate, scroll or pinch to zoom, double-click to reset"
    />
  );
};
