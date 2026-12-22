import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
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
import { createOutdoorEnvScene } from '../game/worldShaders3D';
import type { MerfolkPreviewPose } from '../game/merfolkModel3D';

export type { MerfolkPreviewPose };
export type WingPreviewPose = 'auto' | 'hover' | 'fly' | 'glide' | 'twirl' | 'wave';
export type StudioEmote = 'idle' | 'walk' | 'wave' | 'twirl' | 'dance';
export type StudioLightingMood = 'day' | 'dawn' | 'starlight' | 'boutique' | 'sakura';
export type StudioCameraPreset = 'front' | 'three_quarter' | 'side' | 'back' | 'face' | 'companion';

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

const PRESET_ANGLES: Record<
  StudioCameraPreset,
  { yaw: number; pitch: number; dist: number; lookX: number; lookY: number; lookZ: number }
> = {
  front: { yaw: 0, pitch: 0.11, dist: 3.1, lookX: 0, lookY: 0.92, lookZ: 0 },
  three_quarter: { yaw: 0.56, pitch: 0.16, dist: 3.05, lookX: 0, lookY: 0.92, lookZ: 0 },
  side: { yaw: Math.PI * 0.5, pitch: 0.12, dist: 3.1, lookX: 0, lookY: 0.92, lookZ: 0 },
  back: { yaw: Math.PI, pitch: 0.15, dist: 3.1, lookX: 0, lookY: 0.92, lookZ: 0 },
  face: { yaw: 0.12, pitch: 0.06, dist: 1.32, lookX: 0, lookY: 1.38, lookZ: 0 },
  companion: { yaw: -0.32, pitch: 0.22, dist: 1.56, lookX: -0.62, lookY: 0.48, lookZ: 0.14 },
};

const MOOD_THEMES: Record<
  StudioLightingMood,
  {
    bgTop: string;
    bgBottom: string;
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    keyCol: number;
    keyInt: number;
    rimCol: number;
    rimInt: number;
    moteCol: number;
    turfCol: number;
    stoneCol: number;
    fillCol: number;
    fillInt: number;
  }
> = {
  day: {
    bgTop: '#4a78a8',
    bgBottom: '#c9dff2',
    hemiSky: 0xdcf4ff,
    hemiGround: 0x6c826e,
    hemiInt: 1.15,
    keyCol: 0xfff6e3,
    keyInt: 1.95,
    rimCol: 0xffe6b8,
    rimInt: 0.85,
    moteCol: 0xf4dc8a,
    turfCol: 0x3b495e,
    stoneCol: 0xd6cfc2,
    fillCol: 0xeef5fc,
    fillInt: 0.56,
  },
  dawn: {
    bgTop: '#7a444d',
    bgBottom: '#dfb394',
    hemiSky: 0xffd2b8,
    hemiGround: 0x6f4d43,
    hemiInt: 1.08,
    keyCol: 0xffc682,
    keyInt: 2.15,
    rimCol: 0xff9a6e,
    rimInt: 1.05,
    moteCol: 0xf6c96e,
    turfCol: 0x453b4a,
    stoneCol: 0xd9cbbd,
    fillCol: 0xffe0cb,
    fillInt: 0.54,
  },
  starlight: {
    bgTop: '#0b0e18',
    bgBottom: '#1e2640',
    hemiSky: 0x8d9ce8,
    hemiGround: 0x1e2235,
    hemiInt: 1.0,
    keyCol: 0xdbe7ff,
    keyInt: 1.65,
    rimCol: 0xc89b3c,
    rimInt: 1.25,
    moteCol: 0x9de6ff,
    turfCol: 0x1f2639,
    stoneCol: 0x73798c,
    fillCol: 0xbac7f0,
    fillInt: 0.48,
  },
  boutique: {
    bgTop: '#1c1528',
    bgBottom: '#3e2d50',
    hemiSky: 0xf3dff0,
    hemiGround: 0x4a3552,
    hemiInt: 1.16,
    keyCol: 0xfff3e6,
    keyInt: 2.0,
    rimCol: 0xe6ba46,
    rimInt: 1.2,
    moteCol: 0xf0cf7b,
    turfCol: 0x261f33,
    stoneCol: 0x9b8da3,
    fillCol: 0xf2e4f0,
    fillInt: 0.58,
  },
  sakura: {
    bgTop: '#4e3f5b',
    bgBottom: '#cfb2bf',
    hemiSky: 0xfce0ec,
    hemiGround: 0x5c5266,
    hemiInt: 1.14,
    keyCol: 0xfff2e6,
    keyInt: 1.9,
    rimCol: 0xf4a8c4,
    rimInt: 1.0,
    moteCol: 0xf7d08a,
    turfCol: 0x3b354a,
    stoneCol: 0xded2d7,
    fillCol: 0xfcebf2,
    fillInt: 0.56,
  },
};

function createStudioBgTexture(top: string, bottom: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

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
  const camTargetRef = useRef({ ...PRESET_ANGLES[cameraPreset] });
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
    camTargetRef.current = { ...PRESET_ANGLES[cameraPreset] };
  }, [cameraPreset, presetTrigger]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let rafId = 0;
    let softTimer: ReturnType<typeof setTimeout> | null = null;
    let syncPollTimer: ReturnType<typeof setTimeout> | null = null;

    // Detect software WebGL once via temp context and immediately release the probe context slot
    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      probeCanvas.getContext('webgl');
    const isSoftware = probeGl ? detectSoftwareGl(probeGl) : false;
    probeGl?.getExtension('WEBGL_lose_context')?.loseContext();

    const isCompactViewport = typeof window !== 'undefined' && (window.innerWidth < 640 || window.innerHeight <= 520);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftware && !isCompactViewport,
      alpha: false,
      powerPreference: isCompactViewport ? 'default' : 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    if (!isSoftware) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = isCompactViewport ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    }
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, isCompactViewport ? 1.15 : 1.75));
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgTextures: Record<StudioLightingMood, THREE.CanvasTexture> = {
      day: createStudioBgTexture(MOOD_THEMES.day.bgTop, MOOD_THEMES.day.bgBottom),
      dawn: createStudioBgTexture(MOOD_THEMES.dawn.bgTop, MOOD_THEMES.dawn.bgBottom),
      starlight: createStudioBgTexture(MOOD_THEMES.starlight.bgTop, MOOD_THEMES.starlight.bgBottom),
      boutique: createStudioBgTexture(MOOD_THEMES.boutique.bgTop, MOOD_THEMES.boutique.bgBottom),
      sakura: createStudioBgTexture(MOOD_THEMES.sakura.bgTop, MOOD_THEMES.sakura.bgBottom),
    };
    scene.background = bgTextures[moodRef.current] || bgTextures.day;

    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = createOutdoorEnvScene();
      envRT = pmrem.fromScene(envScene, 0.04);
      scene.environment = envRT.texture;
      envScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat.dispose();
        }
      });
    } catch {
      // Safe fallback if PMREM isn't available
    }

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);

    // 3-Point Studio Lighting
    const hemi = new THREE.HemisphereLight(0xdcf4ff, 0x9cd88c, 1.18);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff8e6, 2.05);
    keyLight.position.set(2.2, 4.4, 2.8);
    if (!isSoftware) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2;
      keyLight.shadow.camera.right = 2;
      keyLight.shadow.camera.top = 2.8;
      keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.bias = -0.0008;
      keyLight.shadow.normalBias = 0.022;
      keyLight.shadow.radius = 2.0;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd8ecff, 1.25);
    rimLight.position.set(-2.6, 2.4, -2.5);
    scene.add(rimLight);

    // Soft sculpted front fill preserves crisp Nintendo cheek & outfit planes without flattening shadows
    const fillLight = new THREE.DirectionalLight(0xfff6f0, 0.44);
    fillLight.position.set(-1.5, 1.15, 3.2);
    scene.add(fillLight);

    // Carved Architectural Observatory Astrolabe Plinth (owned geometries/materials disposed on unmount)
    const studioGroup = new THREE.Group();
    scene.add(studioGroup);

    const plinthProfile = [
      new THREE.Vector2(0.0, -0.22),
      new THREE.Vector2(1.36, -0.22),
      new THREE.Vector2(1.34, -0.14),
      new THREE.Vector2(1.26, -0.09),
      new THREE.Vector2(1.24, -0.02),
      new THREE.Vector2(1.16, 0.045),
      new THREE.Vector2(0.0, 0.045),
    ];
    const stoneGeo = new THREE.LatheGeometry(plinthProfile, 48);
    const stoneMat = new THREE.MeshPhysicalMaterial({
      color: 0xd6cfc2,
      roughness: 0.62,
      metalness: 0.06,
      clearcoat: 0.14,
      clearcoatRoughness: 0.45,
    });
    const stoneBase = new THREE.Mesh(stoneGeo, stoneMat);
    stoneBase.receiveShadow = true;
    studioGroup.add(stoneBase);

    const turfGeo = new THREE.CylinderGeometry(1.06, 1.08, 0.032, 48);
    const turfMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b495e,
      roughness: 0.42,
      metalness: 0.12,
      clearcoat: 0.28,
      clearcoatRoughness: 0.28,
    });
    const turfTop = new THREE.Mesh(turfGeo, turfMat);
    turfTop.position.y = 0.045;
    turfTop.receiveShadow = true;
    studioGroup.add(turfTop);

    const rimGeo = new THREE.TorusGeometry(1.15, 0.018, 12, 56);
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

    const innerRingGeo = new THREE.TorusGeometry(0.84, 0.009, 10, 56);
    innerRingGeo.rotateX(Math.PI / 2);
    const innerRing = new THREE.Mesh(innerRingGeo, rimMat);
    innerRing.position.y = 0.062;
    studioGroup.add(innerRing);

    const tickGeo = new THREE.BoxGeometry(0.02, 0.008, 0.14);
    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, rimMat);
      tick.position.set(Math.sin(ka) * 0.96, 0.062, Math.cos(ka) * 0.96);
      tick.rotation.y = ka;
      studioGroup.add(tick);
    }

    // Symmetrical gilded botanical alcoves around plinth perimeter (shared MOCHI_GEO petal/orb)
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
      blossom.position.set(Math.cos(a) * 1.12, 0.064, Math.sin(a) * 1.12);
      blossom.rotation.y = a * 1.3;
      const pMat = flowerMats[i % flowerMats.length];
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(MOCHI_GEO.flowerPetal, pMat);
        petal.position.set(Math.cos(pa) * 0.032, 0.006, Math.sin(pa) * 0.032);
        petal.rotation.set(Math.PI * 0.42, -pa + Math.PI / 2, 0);
        petal.scale.setScalar(0.32);
        blossom.add(petal);
      }
      const center = new THREE.Mesh(MOCHI_GEO.orb, pistilMat);
      center.position.y = 0.015;
      center.scale.set(0.22, 0.14, 0.22);
      blossom.add(center);
      studioGroup.add(blossom);
    }

    // Floating Ambient Sparkle Motes
    const MOTE_COUNT = 14;
    const moteGeo = new THREE.SphereGeometry(0.028, 6, 6);
    const moteMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.72 });
    const motes: THREE.Mesh[] = [];
    for (let i = 0; i < MOTE_COUNT; i++) {
      const m = new THREE.Mesh(moteGeo, moteMat);
      studioGroup.add(m);
      motes.push(m);
    }

    // Character & Companion Rigs
    const rig = createMochiRig();
    rig.root.position.set(0, 0.06, 0);
    scene.add(rig.root);

    const companionRig = createCompanionRig();
    companionRig.root.position.set(-0.64, 0.08, 0.14);
    scene.add(companionRig.root);

    // Camera Orbit State (zero allocation in loop)
    const camCur = { ...camTargetRef.current };
    const lookVec = new THREE.Vector3(camCur.lookX, camCur.lookY, camCur.lookZ);

    // Resize observer
    const updateSize = () => {
      if (!host) return;
      const w = Math.max(120, host.clientWidth);
      const h = Math.max(120, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(host);

    // Pointer Drag Orbit + 2-Finger Touch Pinch Zoom + Wheel Zoom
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
          camTargetRef.current.dist = THREE.MathUtils.clamp(
            camTargetRef.current.dist - delta * 0.0085,
            1.45,
            3.8
          );
        }
        lastPinchDist = curDist;
      } else {
        camTargetRef.current.yaw -= dx * 0.012;
        camTargetRef.current.pitch = THREE.MathUtils.clamp(
          camTargetRef.current.pitch + dy * 0.008,
          -0.15,
          0.65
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
      camTargetRef.current.dist = THREE.MathUtils.clamp(
        camTargetRef.current.dist + e.deltaY * 0.0022,
        1.45,
        3.8
      );
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointercancel', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });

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
        moteMat.color.setHex(theme.moteCol);
        turfMat.color.setHex(theme.turfCol);
        stoneMat.color.setHex(theme.stoneCol);
      }

      // Frame-rate independent camera damping
      const tgt = camTargetRef.current;
      camCur.yaw = THREE.MathUtils.damp(camCur.yaw, tgt.yaw, 10, dt);
      camCur.pitch = THREE.MathUtils.damp(camCur.pitch, tgt.pitch, 10, dt);
      camCur.dist = THREE.MathUtils.damp(camCur.dist, tgt.dist, 10, dt);
      camCur.lookX = THREE.MathUtils.damp(camCur.lookX, tgt.lookX, 10, dt);
      camCur.lookY = THREE.MathUtils.damp(camCur.lookY, tgt.lookY, 10, dt);
      camCur.lookZ = THREE.MathUtils.damp(camCur.lookZ, tgt.lookZ, 10, dt);

      const cosP = Math.cos(camCur.pitch);
      camera.position.set(
        camCur.lookX + Math.sin(camCur.yaw) * cosP * camCur.dist,
        camCur.lookY + Math.sin(camCur.pitch) * camCur.dist,
        camCur.lookZ + Math.cos(camCur.yaw) * cosP * camCur.dist
      );
      lookVec.set(camCur.lookX, camCur.lookY, camCur.lookZ);
      camera.lookAt(lookVec);

      // Update floating motes
      for (let i = 0; i < MOTE_COUNT; i++) {
        const a = t * 0.45 + (i / MOTE_COUNT) * Math.PI * 2;
        const rad = 1.05 + (i % 3) * 0.22;
        motes[i].position.set(
          Math.cos(a) * rad,
          0.35 + ((i * 0.17 + t * 0.18) % 1.35),
          Math.sin(a) * rad
        );
      }

      // Update 3D Mochi + Companion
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
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);

      // Clean disposal of studio-owned GPU assets (do not dispose shared MOCHI_GEO or face cache)
      stoneGeo.dispose();
      stoneMat.dispose();
      turfGeo.dispose();
      turfMat.dispose();
      rimGeo.dispose();
      innerRingGeo.dispose();
      tickGeo.dispose();
      rimMat.dispose();
      flowerMats.forEach((m) => m.dispose());
      pistilMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      Object.values(bgTextures).forEach((t) => t.dispose());

      // Dispose per-rig cloned materials created inside createMochiRig / createCompanionRig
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
      aria-label="Interactive 3D Mochi Character Preview — drag to rotate, scroll to zoom"
    />
  );
};
