/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ComicPanel, GazetteComic } from '../game/gazetteData';
import {
  addGazetteStudioLights,
  buildComicPanelDiorama,
  isSoftwareGl,
  renderComicPanelSnapshot,
} from '../game/gazette3DStage';

interface Gazette3DViewportProps {
  panel: ComicPanel;
  comic?: GazetteComic;
  className?: string;
  compact?: boolean;
  label?: string;
}

const BIOME_BG_GRADIENTS: Record<ComicPanel['bg'], string> = {
  meadow: 'linear-gradient(180deg, #5fc4ff 0%, #c8f1ff 68%, #90de80 100%)',
  shore: 'linear-gradient(180deg, #56c4ff 0%, #dff7ff 64%, #f4d8a1 100%)',
  sea: 'linear-gradient(180deg, #0d3f75 0%, #1a6da8 68%, #2a97bd 100%)',
  sky: 'linear-gradient(180deg, #57a8f2 0%, #bfe4ff 70%, #f5fbff 100%)',
  glowdeep: 'linear-gradient(180deg, #120d26 0%, #241a4a 70%, #362564 100%)',
  moonroad: 'linear-gradient(180deg, #151030 0%, #2f2363 72%, #4c3880 100%)',
  bakery: 'linear-gradient(180deg, #ffe3c4 0%, #fff4e4 70%, #d4a678 100%)',
  teahouse: 'linear-gradient(180deg, #241b36 0%, #44315e 70%, #7d5740 100%)',
};

/**
 * Interactive real-time 3D WebGL miniature diorama stage for Mochi Gazette.
 * Supports smooth pointer/touch orbit rotation with exponential damping.
 */
export const Gazette3DViewport: React.FC<Gazette3DViewportProps> = ({
  panel,
  comic,
  className = '',
  compact = false,
  label,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const targetYawRef = useRef(0.18);
  const targetPitchRef = useRef(0.32);
  const targetDistRef = useRef(compact ? 6.0 : 5.45);
  const isDraggingRef = useRef(false);
  const lastPtrRef = useRef({ x: 0, y: 0 });
  const userInteractedRef = useRef(false);
  const [contextLost, setContextLost] = useState(false);

  const fallbackImg = comic ? renderComicPanelSnapshot(comic, panel, 480, 360) : null;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envMap: THREE.Texture | null = null;
    let diorama: ReturnType<typeof buildComicPanelDiorama> | null = null;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envMap = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    scene.environment = envMap;

    const darkMood = panel.bg === 'glowdeep' || panel.bg === 'moonroad' || panel.bg === 'teahouse';
    addGazetteStudioLights(scene, darkMood);

    diorama = buildComicPanelDiorama(panel, { includeSfx: true });
    scene.add(diorama.group);

    const camera = new THREE.PerspectiveCamera(34, 4 / 3, 0.1, 45);
    let curYaw = targetYawRef.current;
    let curPitch = targetPitchRef.current;
    let curDist = targetDistRef.current;

    const resize = () => {
      if (!renderer || !container) return;
      const w = Math.max(120, Math.floor(container.clientWidth));
      const h = Math.max(90, Math.floor(container.clientHeight));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(container);

    const startTime = performance.now();
    let prevTime = startTime;

    function afterDraw(cb: () => void) {
      if (!renderer || disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      if (!sync) {
        frameId = window.setTimeout(cb, 90);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    const tick = () => {
      if (disposed || !renderer || !diorama) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const elapsed = (now - startTime) / 1000;

      // Gentle storybook showcase sway until user orbits
      if (!isDraggingRef.current && !userInteractedRef.current) {
        targetYawRef.current = Math.sin(elapsed * 0.48) * 0.34;
        targetPitchRef.current = 0.31 + Math.sin(elapsed * 0.33) * 0.04;
      }

      curYaw = THREE.MathUtils.damp(curYaw, targetYawRef.current, 7.5, dt);
      curPitch = THREE.MathUtils.damp(curPitch, targetPitchRef.current, 7.5, dt);
      curDist = THREE.MathUtils.damp(curDist, targetDistRef.current, 7.5, dt);

      const cosP = Math.cos(curPitch);
      camera.position.set(
        Math.sin(curYaw) * cosP * curDist,
        0.72 + Math.sin(curPitch) * curDist,
        Math.cos(curYaw) * cosP * curDist
      );
      camera.lookAt(0, 0.72, 0);

      diorama.update(elapsed);
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro?.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      diorama?.dispose();
      envMap?.dispose();
      pmrem?.dispose();
      renderer?.dispose();
    };
  }, [panel, compact]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    userInteractedRef.current = true;
    lastPtrRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastPtrRef.current.x;
    const dy = e.clientY - lastPtrRef.current.y;
    lastPtrRef.current = { x: e.clientX, y: e.clientY };
    targetYawRef.current = THREE.MathUtils.clamp(targetYawRef.current - dx * 0.011, -1.35, 1.35);
    targetPitchRef.current = THREE.MathUtils.clamp(targetPitchRef.current + dy * 0.008, 0.08, 0.92);
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.stopPropagation();
    userInteractedRef.current = true;
    targetDistRef.current = THREE.MathUtils.clamp(targetDistRef.current + e.deltaY * 0.004, 3.8, 8.2);
  };

  return (
    <div
      className={`relative overflow-hidden select-none rounded-2xl border border-[#d9a441]/55 shadow-[0_14px_32px_rgba(24,12,38,0.28)] cursor-grab active:cursor-grabbing ${className}`}
      style={{ background: BIOME_BG_GRADIENTS[panel.bg] }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      aria-label={label || 'Interactive 3D Gazette diorama stage — drag to orbit'}
    >
      {contextLost && fallbackImg ? (
        <img src={fallbackImg} alt={label || '3D Diorama Preview'} className="w-full h-full object-cover" />
      ) : (
        <div ref={mountRef} className="w-full h-full" />
      )}

      {/* Subtle corner affordance without obstructing the 3D subject */}
      <div className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#181026]/72 text-[#fff5d6] text-[10px] font-bold tracking-wide">
        <span>Drag to orbit</span>
      </div>
    </div>
  );
};
