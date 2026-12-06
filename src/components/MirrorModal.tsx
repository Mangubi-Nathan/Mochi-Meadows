import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PlayerLook } from '../game/engine';
import { createMochiRig, disposeMochiRig, MochiEmoteAnim, updateMochiRig } from '../game/mochiModel3D';
import { multiTouchTap } from '../utils/touchTap';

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

export type MirrorSurfaceKind = 'vanity_pearl' | 'bath_gold' | 'atelier_full';

interface MirrorModalProps {
  playerLook: PlayerLook;
  mirrorKind?: MirrorSurfaceKind;
  onFreshenUp?: () => void;
  onOpenWardrobe: () => void;
  onClose: () => void;
}

type LightingPreset = 'candle' | 'daylight' | 'moonlight' | 'spring';

const MIRROR_TITLES: Record<MirrorSurfaceKind, { title: string; subtitle: string }> = {
  vanity_pearl: {
    title: 'Pearl Vanity Mirror',
    subtitle: 'Bedroom Dressing Table · Real-Time Reflection',
  },
  bath_gold: {
    title: 'Gilded Bathhouse Mirror',
    subtitle: 'Spa Alcove · Refresh & Admire Your Reflection',
  },
  atelier_full: {
    title: 'Grand Cheval Dressing Mirror',
    subtitle: 'Second-Floor Painter’s Atelier · Full-Length Reflection',
  },
};

const EMOTE_OPTIONS: { id: MochiEmoteAnim; icon: string; label: string }[] = [
  { id: 'idle', icon: '✨', label: 'Calm' },
  { id: 'wave', icon: '👋', label: 'Wave' },
  { id: 'twirl', icon: '🌀', label: 'Twirl' },
  { id: 'wink', icon: '😉', label: 'Wink' },
  { id: 'dance', icon: '💃', label: 'Dance' },
  { id: 'cheer', icon: '🎉', label: 'Cheer' },
  { id: 'bow', icon: '🙇', label: 'Bow' },
];

const LIGHTING_PRESETS: Record<
  LightingPreset,
  {
    icon: string;
    label: string;
    bgHex: number;
    keyHex: number;
    keyInt: number;
    fillHex: number;
    fillInt: number;
    rimHex: number;
    rimInt: number;
    sconceHex: number;
  }
> = {
  candle: {
    icon: '🕯️',
    label: 'Candlelight',
    bgHex: 0x261a32,
    keyHex: 0xffe0ad,
    keyInt: 2.0,
    fillHex: 0xdcb4ff,
    fillInt: 0.9,
    rimHex: 0xffb37d,
    rimInt: 1.45,
    sconceHex: 0xffc66e,
  },
  daylight: {
    icon: '☀️',
    label: 'Morning Sun',
    bgHex: 0x3b486e,
    keyHex: 0xfff8ea,
    keyInt: 2.25,
    fillHex: 0xb6e2ff,
    fillInt: 1.25,
    rimHex: 0xffe49e,
    rimInt: 1.3,
    sconceHex: 0xfff2ba,
  },
  moonlight: {
    icon: '🌙',
    label: 'Starlight',
    bgHex: 0x131633,
    keyHex: 0xc2d8ff,
    keyInt: 1.85,
    fillHex: 0x8e80ff,
    fillInt: 1.0,
    rimHex: 0x76eeff,
    rimInt: 1.65,
    sconceHex: 0x9bd7ff,
  },
  spring: {
    icon: '🌸',
    label: 'Spring Mist',
    bgHex: 0x2f213d,
    keyHex: 0xfff0f7,
    keyInt: 2.05,
    fillHex: 0xa2f2e4,
    fillInt: 1.15,
    rimHex: 0xffa6d0,
    rimInt: 1.5,
    sconceHex: 0xffb6da,
  },
};

export const MirrorModal: React.FC<MirrorModalProps> = ({
  playerLook,
  mirrorKind = 'atelier_full',
  onFreshenUp,
  onOpenWardrobe,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [emote, setEmote] = useState<MochiEmoteAnim>('wave');
  const [lighting, setLighting] = useState<LightingPreset>(
    mirrorKind === 'bath_gold' ? 'spring' : mirrorKind === 'vanity_pearl' ? 'candle' : 'daylight'
  );
  const [closeup, setCloseup] = useState(mirrorKind !== 'atelier_full');
  const [autoSpin, setAutoSpin] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [splashedNotice, setSplashedNotice] = useState(false);

  const stateRef = useRef({
    look: playerLook,
    emote,
    lighting,
    closeup,
    autoSpin,
  });
  stateRef.current = { look: playerLook, emote, lighting, closeup, autoSpin };

  const orbitRef = useRef({
    yaw: 0.14,
    pitch: 0.12,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isCompact = typeof window !== 'undefined' && (window.innerWidth < 640 || window.innerHeight <= 520);
    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      probeCanvas.getContext('webgl');
    const isSoftware = probeGl ? detectSoftwareGl(probeGl) : false;
    probeGl?.getExtension('WEBGL_lose_context')?.loseContext();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftware && !isCompact,
        powerPreference: isCompact ? 'default' : 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, isCompact ? 1.25 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    if (!isSoftware) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    let contextLost = false;
    const onLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      setWebglError(true);
    };
    const onRestored = () => {
      contextLost = false;
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(LIGHTING_PRESETS[stateRef.current.lighting].bgHex);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      40
    );

    const ownedGeos: THREE.BufferGeometry[] = [];
    const ownedMats: THREE.Material[] = [];
    const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
      ownedGeos.push(g);
      return g;
    };
    const trackM = <T extends THREE.Material>(m: T): T => {
      ownedMats.push(m);
      return m;
    };

    // Three-point studio mirror lighting
    const hemiLight = new THREE.HemisphereLight(0xfff4e0, 0x3b2c4e, 1.0);
    const keyLight = new THREE.DirectionalLight(0xffe0ad, 2.0);
    keyLight.position.set(2.8, 3.8, 4.0);
    if (!isSoftware) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
    }
    const fillLight = new THREE.DirectionalLight(0xdcb4ff, 0.9);
    fillLight.position.set(-3.2, 2.4, 2.6);
    const rimLight = new THREE.DirectionalLight(0xffb37d, 1.45);
    rimLight.position.set(0.4, 2.8, -3.5);
    scene.add(hemiLight, keyLight, fillLight, rimLight);

    // Ornate Velvet Mirror Alcove Pedestal + Gilded Arch Frame behind Mochi Reflection
    const goldMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0xf4c752,
        roughness: 0.22,
        metalness: 0.88,
        clearcoat: 0.45,
        clearcoatRoughness: 0.16,
      })
    );
    const pearlMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0xfff3f9,
        roughness: 0.16,
        metalness: 0.28,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
      })
    );
    const walnutMat = trackM(new THREE.MeshStandardMaterial({ color: 0x6f432c, roughness: 0.58 }));
    const velvetMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0xd96695,
        roughness: 0.82,
        sheen: 0.72,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xffb8d4),
      })
    );
    const floorMat = trackM(new THREE.MeshStandardMaterial({ color: 0x3a2a4d, roughness: 0.68 }));
    const glassBackMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbf4ff,
        emissive: 0x5c8ab8,
        emissiveIntensity: 0.25,
        roughness: 0.05,
        metalness: 0.92,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      })
    );
    const sconceBulbMat = trackM(
      new THREE.MeshStandardMaterial({
        color: 0xffe4a0,
        emissive: 0xffc66e,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      })
    );

    const floorMesh = new THREE.Mesh(trackG(new THREE.CircleGeometry(4.5, 36)), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const pedestalRug = new THREE.Mesh(trackG(new THREE.CylinderGeometry(1.18, 1.24, 0.06, 32)), velvetMat);
    pedestalRug.position.y = 0.03;
    pedestalRug.receiveShadow = true;
    const rugTrim = new THREE.Mesh(trackG(new THREE.TorusGeometry(1.18, 0.035, 8, 36)), goldMat);
    rugTrim.rotation.x = Math.PI / 2;
    rugTrim.position.y = 0.06;
    scene.add(pedestalRug, rugTrim);

    // Architectural Mirror Arch Backdrop behind the Reflection (z = -0.85)
    const mirrorArch = new THREE.Group();
    mirrorArch.position.set(0, 0.05, -0.92);
    const pillarL = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.075, 0.09, 2.25, 12)), goldMat);
    pillarL.position.set(-1.12, 1.12, 0);
    const pillarR = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.075, 0.09, 2.25, 12)), goldMat);
    pillarR.position.set(1.12, 1.12, 0);
    const archTop = new THREE.Mesh(trackG(new THREE.TorusGeometry(1.12, 0.085, 12, 32, Math.PI)), goldMat);
    archTop.position.set(0, 2.22, 0);
    const archPearlTrim = new THREE.Mesh(trackG(new THREE.TorusGeometry(1.01, 0.04, 10, 30, Math.PI)), pearlMat);
    archPearlTrim.position.set(0, 2.22, 0.02);
    const crownGem = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(0.14, 1)), pearlMat);
    crownGem.position.set(0, 3.42, 0.04);
    const backGlassRect = new THREE.Mesh(trackG(new THREE.PlaneGeometry(2.14, 2.25)), glassBackMat);
    backGlassRect.position.set(0, 1.12, -0.04);
    const backGlassTop = new THREE.Mesh(trackG(new THREE.CircleGeometry(1.07, 28, 0, Math.PI)), glassBackMat);
    backGlassTop.position.set(0, 2.22, -0.04);
    const basePlinth = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.55, 0.14, 0.34)), walnutMat);
    basePlinth.position.set(0, 0.05, 0);
    mirrorArch.add(pillarL, pillarR, archTop, archPearlTrim, crownGem, backGlassRect, backGlassTop, basePlinth);

    // Pair of Warm Wall Sconces flanking the Mirror Frame
    for (const sx of [-1.36, 1.36]) {
      const sArm = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.22, 0.05, 0.05)), goldMat);
      sArm.position.set(sx, 1.68, 0.05);
      const sCup = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.05, 0.09, 10)), goldMat);
      sCup.position.set(sx + Math.sign(sx) * 0.08, 1.73, 0.1);
      const sBulb = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.08, 10, 8)), sconceBulbMat);
      sBulb.position.set(sx + Math.sign(sx) * 0.08, 1.84, 0.1);
      mirrorArch.add(sArm, sCup, sBulb);
    }
    scene.add(mirrorArch);

    // Subtle floating shimmer sparkles around mirror glass
    const sparkleMotes: THREE.Mesh[] = [];
    const moteGeo = trackG(new THREE.OctahedronGeometry(0.032, 0));
    const moteMat = trackM(new THREE.MeshBasicMaterial({ color: 0xfff3a6, transparent: true, opacity: 0.78 }));
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(moteGeo, moteMat);
      scene.add(m);
      sparkleMotes.push(m);
    }

    // Live 3D Mochi Mirror Rig
    const mochiRig = createMochiRig();
    mochiRig.root.position.set(0, 0.06, 0.02);
    scene.add(mochiRig.root);

    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(container);

    let disposed = false;
    let raf = 0;
    let softTimer: ReturnType<typeof setTimeout> | null = null;
    let syncPollTimer: ReturnType<typeof setTimeout> | null = null;
    let lastNow = performance.now();
    let elapsed = 0;
    let camDistCur = stateRef.current.closeup ? 2.15 : 3.4;
    let camTargetYCur = stateRef.current.closeup ? 0.92 : 0.78;

    const scheduleNextFrame = () => {
      if (disposed || contextLost) return;
      if (!isSoftware) {
        raf = requestAnimationFrame(tick);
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
            if (!disposed && !contextLost) raf = requestAnimationFrame(tick);
          }, 80);
        };
        syncPollTimer = setTimeout(pollSync, 5);
      } else {
        softTimer = setTimeout(() => {
          if (!disposed && !contextLost) raf = requestAnimationFrame(tick);
        }, 80);
      }
    };

    const tick = (now: number) => {
      if (disposed || contextLost) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      const cur = stateRef.current;
      const lp = LIGHTING_PRESETS[cur.lighting];
      scene.background = (scene.background as THREE.Color).setHex(lp.bgHex);
      keyLight.color.setHex(lp.keyHex);
      keyLight.intensity = lp.keyInt;
      fillLight.color.setHex(lp.fillHex);
      fillLight.intensity = lp.fillInt;
      rimLight.color.setHex(lp.rimHex);
      rimLight.intensity = lp.rimInt;
      sconceBulbMat.emissive.setHex(lp.sconceHex);

      if (cur.autoSpin && !orbitRef.current.dragging) {
        orbitRef.current.yaw += dt * 0.68;
      }

      const targetDist = cur.closeup ? 2.15 : 3.4;
      const targetY = cur.closeup ? 0.92 : 0.78;
      camDistCur = THREE.MathUtils.damp(camDistCur, targetDist, 9, dt);
      camTargetYCur = THREE.MathUtils.damp(camTargetYCur, targetY, 9, dt);

      const yaw = orbitRef.current.yaw;
      const pitch = orbitRef.current.pitch;
      const cosP = Math.cos(pitch);
      camera.position.set(
        Math.sin(yaw) * cosP * camDistCur,
        camTargetYCur + Math.sin(pitch) * camDistCur + 0.16,
        Math.cos(yaw) * cosP * camDistCur
      );
      camera.lookAt(0, camTargetYCur, -0.08);

      const isBlinking = elapsed % 3.6 < 0.13;
      updateMochiRig(mochiRig, {
        look: cur.look,
        time: elapsed,
        isMoving: false,
        isBlinking,
        facingYaw: 0,
        headYaw: Math.sin(elapsed * 0.9) * 0.08,
        headPitch: Math.cos(elapsed * 0.7) * 0.05,
        scale: 1.15,
        emoteAnim: cur.emote,
        dt,
      });

      for (let i = 0; i < sparkleMotes.length; i++) {
        const sp = sparkleMotes[i];
        const ph = (elapsed * 0.35 + i * 0.125) % 1;
        const ang = elapsed * 0.7 + i * 0.785;
        sp.position.set(
          Math.cos(ang) * (0.95 + (i % 3) * 0.12),
          0.35 + ph * 2.4,
          -0.65 + Math.sin(ang) * 0.25
        );
        sp.rotation.y = elapsed * 2 + i;
        sp.scale.setScalar(0.5 + Math.sin(ph * Math.PI) * 0.75);
      }

      renderer.render(scene, camera);
      scheduleNextFrame();
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      if (softTimer !== null) clearTimeout(softTimer);
      if (syncPollTimer !== null) clearTimeout(syncPollTimer);
      ro?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      disposeMochiRig(mochiRig);
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const meta = MIRROR_TITLES[mirrorKind];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    orbitRef.current.dragging = true;
    orbitRef.current.lastX = e.clientX;
    orbitRef.current.lastY = e.clientY;
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const o = orbitRef.current;
    if (!o.dragging) return;
    const dx = e.clientX - o.lastX;
    const dy = e.clientY - o.lastY;
    o.lastX = e.clientX;
    o.lastY = e.clientY;
    o.yaw = Math.max(-1.45, Math.min(1.45, o.yaw - dx * 0.0085));
    o.pitch = Math.max(-0.18, Math.min(0.65, o.pitch + dy * 0.0065));
  };
  const handlePointerUp = () => {
    orbitRef.current.dragging = false;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#120b20]/82">
      <div className="relative w-full max-w-2xl storybook-modal border-2 border-[#f2be66] dark:border-[#8562a8] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]">
        {/* Top Ornate Mirror Header */}
        <div className="px-4 py-2.5 bg-linear-to-r from-[#fff6e5] via-[#ffeef5] to-[#f4ebff] dark:from-[#2c1f3c] dark:via-[#362248] dark:to-[#282042] border-b border-[#f0c783]/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl shrink-0">🪞</span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base text-[#4a3550] dark:text-[#fdeeff] truncate">
                {playerLook.name || 'Mochi'} in the {meta.title}
              </h2>
              <p className="text-[11px] font-bold text-[#7c5c7f] dark:text-[#d4bfe5] truncate">
                {meta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            {...multiTouchTap(onClose)}
            className="w-8 h-8 rounded-full storybook-well border border-[#eab4c9] text-[#4a3550] dark:text-[#fdeeff] font-black text-sm flex items-center justify-center cursor-pointer hover:brightness-105 shrink-0"
            aria-label="Close mirror"
          >
            ✕
          </button>
        </div>

        {/* 3D Mirror Viewport */}
        <div
          className="relative w-full aspect-16/11 min-h-[240px] max-h-[48dvh] bg-[#1e1429] cursor-grab active:cursor-grabbing select-none touch-none overflow-hidden"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {webglError ? (
            <div className="w-full h-full flex items-center justify-center p-6 text-center text-white/90 text-xs font-bold">
              3D Mirror reflection requires WebGL support in this browser tab.
            </div>
          ) : (
            <div ref={mountRef} className="w-full h-full" />
          )}

          {/* Semantic Top Overlay Controls (no backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-xl bg-[#20142f]/90 border border-[#f2be66]/50 text-[#fff6df] text-[10px] font-extrabold shadow-sm">
              🔄 Drag to turn reflection · {playerLook.sp.toUpperCase()}
            </span>
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                {...multiTouchTap(() => setCloseup((v) => !v))}
                className="px-2.5 py-1 rounded-xl bg-[#2a1d3b]/92 hover:bg-[#3b2952] border border-[#f2be66]/60 text-white text-[10px] font-black cursor-pointer"
              >
                {closeup ? '🧍 Full View' : '🔍 Close-Up'}
              </button>
              <button
                type="button"
                {...multiTouchTap(() => setAutoSpin((v) => !v))}
                className={`px-2.5 py-1 rounded-xl border text-[10px] font-black cursor-pointer ${
                  autoSpin
                    ? 'bg-[#ff7aa8] border-white text-white'
                    : 'bg-[#2a1d3b]/92 border-[#f2be66]/60 text-white hover:bg-[#3b2952]'
                }`}
              >
                {autoSpin ? '⏸ Spin' : '💫 Turnaround'}
              </button>
            </div>
          </div>

          {splashedNotice && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-xl bg-[#20142f]/95 border border-[#8ce8ff] text-[#dffbff] text-[11px] font-black shadow-lg">
              💧 Refreshed whiskers & sparkles!
            </div>
          )}
        </div>

        {/* Interactive Mirror Poses, Lighting & Wardrobe Bar */}
        <div className="p-3 sm:p-4 space-y-2.5 overflow-y-auto">
          {/* Emote / Pose Selector */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-[#9c4c79] dark:text-[#f0b4d8] mb-1.5">
              Mirror Pose & Expression
            </p>
            <div className="flex flex-wrap gap-1.5">
              {EMOTE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  {...multiTouchTap(() => setEmote(opt.id))}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black cursor-pointer transition-all flex items-center gap-1 ${
                    emote === opt.id
                      ? 'bg-[#ff7aa8] text-white shadow-sm'
                      : 'storybook-well border border-[#ead0dc] dark:border-[#5f4375] text-[#4a3550] dark:text-[#fdeeff] hover:border-[#ff7aa8]'
                  }`}
                >
                  <span>{opt.icon}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Lighting Mood + Wardrobe Action */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#ebd3df] dark:border-[#513766]">
            <div className="flex flex-wrap items-center gap-1">
              {(Object.keys(LIGHTING_PRESETS) as LightingPreset[]).map((key) => {
                const p = LIGHTING_PRESETS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    {...multiTouchTap(() => setLighting(key))}
                    className={`px-2 py-1 rounded-xl text-[10px] font-black cursor-pointer flex items-center gap-1 ${
                      lighting === key
                        ? 'bg-[#ffd23f] text-[#4a3550] shadow-xs'
                        : 'storybook-well text-[#4a3550] dark:text-[#fdeeff] hover:brightness-105'
                    }`}
                  >
                    <span>{p.icon}</span>
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 ml-auto">
              {onFreshenUp && (
                <button
                  type="button"
                  {...multiTouchTap(() => {
                    onFreshenUp();
                    setSplashedNotice(true);
                    setTimeout(() => setSplashedNotice(false), 2000);
                  })}
                  className="px-2.5 py-1.5 rounded-xl bg-[#52b8c6] hover:brightness-105 text-white text-[11px] font-black cursor-pointer shadow-xs"
                >
                  💧 Freshen Up
                </button>
              )}
              <button
                type="button"
                {...multiTouchTap(() => {
                  onClose();
                  onOpenWardrobe();
                })}
                className="px-3 py-1.5 rounded-xl bg-linear-to-r from-[#ff7aa8] to-[#f46496] text-white text-[11px] font-black cursor-pointer shadow-xs hover:brightness-105"
              >
                👒 Change Look
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
