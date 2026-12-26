import React, { useEffect, useRef, useState } from 'react';
import { PlayerLook } from '../game/engine';
import { getMerfolkTailStyleDef, resolveMerfolkForm } from '../game/constants';
import { getMerfolkStyleLore } from '../game/transformationLore';
import { audio } from '../game/audio';
import {
  TransformSubBeat,
  evaluateMerfolkTransform,
  getMerfolkPhaseFromProgress,
} from '../game/transformSequence';
import { getMerfolkTransformProfile } from '../game/transformProfiles';
import { TransformSigilSvg } from './TransformSigilSvg';
import {
  createThemeParticles,
  getFlashOverlayStyle,
  getLetterboxBorderRadius,
  stepAndDrawThemeParticles,
} from './transformOverlayFX';

export type MerfolkPhase = 'bubbles' | 'closeup' | 'currents' | 'spin' | 'tail' | 'pose';

interface MerfolkTransformOverlayProps {
  look: PlayerLook;
  durationMs?: number;
  onPhaseChange?: (phase: MerfolkPhase, progress: number) => void;
  onComplete: () => void;
  onSkip: () => void;
}

interface RippleRing {
  radius: number;
  maxRadius: number;
  alpha: number;
  lineWidth: number;
  color: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  return `rgba(180,240,255,${alpha})`;
}

export const MerfolkTransformOverlay: React.FC<MerfolkTransformOverlayProps> = ({
  look,
  durationMs,
  onPhaseChange,
  onComplete,
  onSkip,
}) => {
  const form = resolveMerfolkForm(look);
  const isMale = form === 'male';
  const styleId = look.merfolkTailStyle || 'pearl';
  const prof = getMerfolkTransformProfile(styleId);
  const effectiveDurationMs = durationMs ?? prof.durationMs;
  const styleDef = getMerfolkTailStyleDef(styleId);
  const styleLore = getMerfolkStyleLore(styleId);
  const col1 = look.merfolkTailCol1 || styleDef.defaultCol1;
  const col2 = look.merfolkTailCol2 || styleDef.defaultCol2;
  const glow = look.merfolkGlowCol || styleDef.defaultGlow;
  const titleLabel = isMale ? 'Merman Transformation' : 'Mermaid Transformation';
  const chantLine = isMale ? prof.chantMale : prof.chantFemale;

  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<MerfolkPhase>('bubbles');
  const [subBeat, setSubBeat] = useState<TransformSubBeat>('awaken');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const lastShotIdxRef = useRef<number>(-1);
  const onPhaseRef = useRef(onPhaseChange);
  const onCompleteRef = useRef(onComplete);
  onPhaseRef.current = onPhaseChange;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;
    let width = typeof window !== 'undefined' ? window.innerWidth : 1280;
    let height = typeof window !== 'undefined' ? window.innerHeight : 720;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

    const resize = () => {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const cx = () => width * 0.5;
    const cy = () => height * 0.48;
    const minDim = () => Math.min(width, height);

    const themeParticles = createThemeParticles(
      prof.particleKind,
      width,
      height,
      prof.particleKind === 'slash_waves' ? 18 : width < 640 ? 28 : 44
    );

    const speedLines = Array.from({ length: isMale ? 42 : 32 }, (_, i) => ({
      angle: (i / (isMale ? 42 : 32)) * Math.PI * 2,
      innerFrac: 0.36 + (i % 5) * 0.045,
      thick: isMale ? 1.6 + (i % 3) * 1.4 : 1.2 + (i % 3) * 1.6,
      speed: 0.7 + (i % 4) * 0.32,
    }));

    const ripples: RippleRing[] = [];
    const pushRipple = (maxR: number, color: string, lineWidth: number, alpha = 0.72) => {
      ripples.push({ radius: 18, maxRadius: maxR, alpha, lineWidth, color });
    };

    const start = performance.now();
    let prevTime = start;
    let raf = 0;

    try {
      audio.setUnderwaterAudio(true, Math.max(1.2, (effectiveDurationMs / 1000) * 0.72));
    } catch {
      // ignore audio unavailability
    }

    const tick = (now: number) => {
      if (finishedRef.current) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const elapsedSec = (now - start) / 1000;
      const p = Math.min(1, Math.max(0, (now - start) / effectiveDurationMs));
      const nextPhase = getMerfolkPhaseFromProgress(p);
      const ev = evaluateMerfolkTransform(p, form, styleId);

      setProgress(p);
      setPhase(nextPhase);
      if (ev.shotIndex !== lastShotIdxRef.current) {
        lastShotIdxRef.current = ev.shotIndex;
        setSubBeat(ev.subBeat);
        try {
          audio.playAnimeTransformBeat('merfolk', form, ev.subBeat, styleId);
        } catch {
          // ignore
        }
        if (ev.subBeat === 'awaken') {
          pushRipple(minDim() * 0.58, glow, 3.2, 0.7);
        } else if (ev.subBeat === 'eyes') {
          pushRipple(minDim() * 0.44, col1, 2.8, 0.65);
        } else if (ev.subBeat === 'lower') {
          pushRipple(minDim() * 0.64, glow, 3.4, 0.76);
        } else if (ev.subBeat === 'body') {
          pushRipple(minDim() * 0.58, glow, 3.8, 0.8);
        } else if (ev.subBeat === 'hair') {
          pushRipple(minDim() * 0.48, '#ffffff', 3.4, 0.78);
        } else if (ev.subBeat === 'burst') {
          pushRipple(minDim() * 0.96, '#ffffff', 5.2, 0.9);
          pushRipple(minDim() * 0.76, glow, 4.0, 0.84);
        }
      }
      onPhaseRef.current?.(nextPhase, p);

      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        const centerX = cx();
        const centerY = cy();

        const fadeOut = p > 0.90 ? Math.max(0, (1 - p) / 0.10) : 1;
        const fadeIn = p < 0.06 ? p / 0.06 : 1;
        stepAndDrawThemeParticles(
          ctx,
          themeParticles,
          prof.particleKind,
          dt,
          elapsedSec,
          width,
          height,
          col1,
          col2,
          glow,
          fadeIn * fadeOut * (ev.subBeat === 'burst' ? 1.0 : 0.82)
        );

        const speedStrength =
          ev.subBeat === 'burst'
            ? 0.76 * Math.max(0, 1 - ev.shotU * 0.85)
            : ev.subBeat === 'body'
            ? 0.52
            : ev.subBeat === 'hair'
            ? 0.36
            : 0;
        if (speedStrength > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          if (prof.speedLineMode === 'sonar_ring') {
            for (let i = 0; i < 4; i++) {
              const cyc = (elapsedSec * 0.9 + i * 0.25) % 1;
              const rr = minDim() * (0.28 + cyc * 0.52);
              ctx.strokeStyle = i % 2 === 0 ? glow : col2;
              ctx.lineWidth = 2.6 * (1 - cyc);
              ctx.globalAlpha = speedStrength * (1 - cyc) * 0.7;
              ctx.beginPath();
              ctx.arc(centerX, centerY, rr, 0, Math.PI * 2);
              ctx.stroke();
            }
          } else if (prof.speedLineMode === 'digital_dash') {
            for (let i = 0; i < 20; i++) {
              const cyc = (elapsedSec * (1.8 + (i % 4) * 0.35) + i * 0.17) % 1;
              const y = ((i * 53) % 100) / 100 * height;
              const x = cyc * width;
              ctx.fillStyle = i % 2 === 0 ? '#ffffff' : glow;
              ctx.globalAlpha = speedStrength * 0.55 * Math.sin(cyc * Math.PI);
              ctx.fillRect(x, y, 70 + (i % 3) * 35, 2.5);
            }
          } else {
            const maxR = Math.hypot(width, height) * 0.65;
            for (let i = 0; i < speedLines.length; i++) {
              const ln = speedLines[i];
              const ang = ln.angle + elapsedSec * prof.helixDir * (prof.speedLineMode === 'swirl_vortex' ? 0.95 : 0.4) * ln.speed;
              const pulse = 0.55 + 0.45 * Math.sin(elapsedSec * 16 * ln.speed + i * 2.0);
              const r0 = maxR * (ln.innerFrac - speedStrength * 0.05);
              const r1 = maxR * 1.1;
              const px = -Math.sin(ang) * ln.thick * 2.1 * pulse;
              const py = Math.cos(ang) * ln.thick * 2.1 * pulse;
              ctx.fillStyle = i % 3 === 0 ? '#ffffff' : glow;
              ctx.globalAlpha = speedStrength * 0.42 * pulse;
              ctx.beginPath();
              ctx.moveTo(centerX + Math.cos(ang) * r0, centerY + Math.sin(ang) * r0);
              ctx.lineTo(centerX + Math.cos(ang) * r1 + px, centerY + Math.sin(ang) * r1 + py);
              ctx.lineTo(centerX + Math.cos(ang) * r1 - px, centerY + Math.sin(ang) * r1 - py);
              ctx.closePath();
              ctx.fill();
            }
          }
          ctx.restore();
        }

        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.radius += (rp.maxRadius - rp.radius) * Math.min(1, dt * 4.5) + 88 * dt;
          const norm = rp.radius / rp.maxRadius;
          const a = rp.alpha * Math.max(0, 1 - norm);
          if (a <= 0.015 || norm >= 1.05) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.strokeStyle = rp.color === '#ffffff' ? `rgba(255,255,255,${a})` : hexToRgba(rp.color, a);
          ctx.lineWidth = rp.lineWidth * (1 - norm * 0.55);
          ctx.beginPath();
          ctx.arc(centerX, centerY, rp.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (p >= 1) {
        finishedRef.current = true;
        onCompleteRef.current();
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [col1, col2, effectiveDurationMs, form, glow, isMale, prof.helixDir, prof.particleKind, prof.speedLineMode, styleId]);

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onSkip();
  };

  const ev = evaluateMerfolkTransform(progress, form, styleId);
  const subLabel = isMale ? prof.subLabelsMale[subBeat] : prof.subLabelsFemale[subBeat];
  const flashAlpha = Math.min(0.42, ev.cutFlash * 0.42);
  const flashStyleObj = getFlashOverlayStyle(prof.flashStyle, flashAlpha, col1, col2, glow);
  const letterbox = getLetterboxBorderRadius(prof.letterboxStyle);
  const sigilOpacity =
    subBeat === 'body' || subBeat === 'hair'
      ? prof.sigilOverlayOpacity
      : subBeat === 'burst'
      ? prof.sigilOverlayOpacity * 0.72
      : subBeat === 'awaken'
      ? prof.sigilOverlayOpacity * 0.45
      : 0;
  const titleVisible = progress >= 0.04 && progress <= 0.97;
  const showBars = letterbox.showBars && progress > 0.02 && progress < 0.96;

  const eyeClass =
    prof.eyeFrame === 'diamond' || prof.eyeFrame === 'reticle'
      ? 'rotate-45 rounded-xl'
      : 'rounded-full';

  return (
    <div
      className="fixed inset-0 z-[120] pointer-events-none overflow-hidden select-none"
      aria-live="polite"
      style={{
        background: `radial-gradient(circle at 50% 48%, transparent 40%, ${col1}24 76%, ${prof.vignetteTintHex}96 100%)`,
      }}
    >
      {letterbox.showBars && (
        <>
          <div
            className="absolute top-0 left-0 right-0 h-[6.5vh] max-h-14 bg-black/84 transition-transform duration-300"
            style={{
              transform: showBars ? 'translateY(0)' : 'translateY(-100%)',
              clipPath: letterbox.topBar !== 'none' ? letterbox.topBar : undefined,
              borderBottom: letterbox.topBar === 'none' ? `1px solid ${glow}66` : undefined,
            }}
          />
          <div
            className="absolute bottom-0 left-0 right-0 h-[6.5vh] max-h-14 bg-black/84 transition-transform duration-300"
            style={{
              transform: showBars ? 'translateY(0)' : 'translateY(100%)',
              clipPath: letterbox.bottomBar !== 'none' ? letterbox.bottomBar : undefined,
              borderTop: letterbox.bottomBar === 'none' ? `1px solid ${glow}66` : undefined,
            }}
          />
        </>
      )}

      {subBeat === 'eyes' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className={`w-[64vmin] h-[64vmin] ${eyeClass} ${prof.eyeFrame === 'reticle' ? 'border-2 border-dashed' : 'border-2'}`}
            style={{
              borderColor: glow,
              boxShadow: `0 0 38px ${glow}99, inset 0 0 26px ${col1}55`,
              transform: `scale(${1.22 - ev.shotU * 0.24}) ${prof.eyeFrame === 'diamond' || prof.eyeFrame === 'reticle' ? 'rotate(45deg)' : ''}`,
              opacity: Math.sin(ev.shotU * Math.PI) * 0.78,
            }}
          />
        </div>
      )}

      {sigilOpacity > 0.01 && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ opacity: sigilOpacity }}>
          <TransformSigilSvg
            shape={prof.sigilShape}
            col1={col1}
            col2={col2}
            glow={glow}
            className="w-[82vmin] h-[82vmin]"
            style={{
              transform: `rotate(${progress * prof.helixDir * (isMale ? 540 : 420)}deg) scale(${0.86 + (phase === 'tail' ? 0.22 : 0)})`,
              filter: `drop-shadow(0 0 20px ${glow})`,
            }}
          />
        </div>
      )}

      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {flashAlpha > 0.01 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: flashStyleObj.opacity,
            background: flashStyleObj.background,
          }}
        />
      )}

      {titleVisible && (
        <div className="absolute top-[max(1.25rem,env(safe-area-inset-top))] sm:top-9 left-1/2 -translate-x-1/2 flex flex-col items-center justify-center text-center px-4 w-full max-w-xl gap-1">
          <div
            className="text-[10px] sm:text-xs font-black uppercase tracking-[0.26em] px-3.5 py-0.5 border text-white"
            style={{
              backgroundColor: `${prof.vignetteTintHex}d8`,
              borderColor: glow,
              borderRadius: prof.letterboxStyle === 'angled_cyber' ? '2px' : '9999px',
              boxShadow: `0 0 16px ${glow}77`,
            }}
          >
            {subLabel}
          </div>
          <div
            className="font-display text-xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white"
            style={{
              textShadow: `0 0 24px ${glow}, 0 4px 16px rgba(4, 24, 48, 0.92)`,
              transform: `scale(${subBeat === 'burst' || subBeat === 'finisher' ? 1.07 : 1})`,
              transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {titleLabel}
          </div>
          <div
            className="text-[11px] sm:text-xs font-extrabold uppercase tracking-widest text-cyan-100"
            style={{ textShadow: `0 0 10px ${glow}, 0 2px 8px rgba(4, 24, 48, 0.95)` }}
          >
            {subBeat === 'awaken' || subBeat === 'eyes' || subBeat === 'finisher'
              ? chantLine
              : `${styleDef.label} · ${styleLore.originRealm}`}
          </div>
        </div>
      )}

      <div className="absolute bottom-[max(1.1rem,env(safe-area-inset-bottom))] sm:bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-[min(340px,84vw)]">
        <div className="w-full h-1.5 rounded-full bg-black/55 overflow-hidden border border-white/25">
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.round(progress * 100)}%`,
              background: `linear-gradient(90deg, ${col1}, ${glow}, ${col2})`,
              boxShadow: `0 0 12px ${glow}`,
            }}
          />
        </div>
        <button
          type="button"
          onClick={handleSkip}
          className="pointer-events-auto px-4 py-1.5 rounded-lg text-xs font-bold text-white/95 hover:text-white cursor-pointer transition-colors"
          style={{
            background: 'rgba(6, 26, 48, 0.72)',
            border: '1px solid rgba(255, 255, 255, 0.32)',
          }}
        >
          Skip Transformation
        </button>
      </div>
    </div>
  );
};
