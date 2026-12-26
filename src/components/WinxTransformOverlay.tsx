import React, { useEffect, useRef, useState } from 'react';
import { PlayerLook } from '../game/engine';
import { getWingStyleDef, resolveWingForm } from '../game/constants';
import { getWingStyleLore } from '../game/transformationLore';
import { audio } from '../game/audio';
import {
  TransformSubBeat,
  evaluateWingTransform,
  getWingPhaseFromProgress,
} from '../game/transformSequence';
import { getWingTransformProfile } from '../game/transformProfiles';
import { TransformSigilSvg } from './TransformSigilSvg';
import {
  createThemeParticles,
  getFlashOverlayStyle,
  getLetterboxBorderRadius,
  stepAndDrawThemeParticles,
} from './transformOverlayFX';

export type WinxPhase = 'spark' | 'closeup' | 'ribbons' | 'spin' | 'wings' | 'pose';

interface WinxTransformOverlayProps {
  look: PlayerLook;
  destinationLabel?: string;
  durationMs?: number;
  onPhaseChange?: (phase: WinxPhase, progress: number) => void;
  onComplete: () => void;
  onSkip: () => void;
}

export const WinxTransformOverlay: React.FC<WinxTransformOverlayProps> = ({
  look,
  destinationLabel = 'Meadow Flight',
  durationMs,
  onPhaseChange,
  onComplete,
  onSkip,
}) => {
  const form = resolveWingForm(look);
  const isMale = form === 'male';
  const styleId = look.wingStyle || 'cloud';
  const prof = getWingTransformProfile(styleId);
  const effectiveDurationMs = durationMs ?? prof.durationMs;
  const styleDef = getWingStyleDef(styleId);
  const styleLore = getWingStyleLore(styleId);
  const col1 = look.wingCol1 || styleDef.defaultCol1;
  const col2 = look.wingCol2 || styleDef.defaultCol2;
  const glow = look.wingGlowCol || styleDef.defaultGlow;
  const chantLine = isMale ? prof.chantMale : prof.chantFemale;

  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<WinxPhase>('spark');
  const [subBeat, setSubBeat] = useState<TransformSubBeat>('awaken');

  const speedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const lastShotIdxRef = useRef<number>(-1);
  const onPhaseRef = useRef(onPhaseChange);
  const onCompleteRef = useRef(onComplete);
  onPhaseRef.current = onPhaseChange;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const canvas = speedCanvasRef.current;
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

    const lineCount = prof.speedLineMode === 'digital_dash' ? 32 : isMale ? 46 : 36;
    const lines = Array.from({ length: lineCount }, (_, i) => ({
      angle: (i / lineCount) * Math.PI * 2 + ((i * 7) % 11) * 0.015,
      xFrac: ((i * 37) % 100) / 100,
      thick: isMale ? 1.6 + (i % 4) * 1.3 : 1.2 + (i % 3) * 1.6,
      innerFrac: 0.36 + (i % 5) * 0.045,
      speed: 0.7 + (i % 4) * 0.35,
      tintWhite: i % 3 === 0,
    }));

    const themeParticles = createThemeParticles(
      prof.particleKind,
      width,
      height,
      prof.particleKind === 'clouds' ? 14 : prof.particleKind === 'bats' ? 16 : width < 640 ? 22 : 34
    );

    const start = performance.now();
    let prevTime = start;
    let raf = 0;

    const tick = (now: number) => {
      if (finishedRef.current) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const elapsed = (now - start) / 1000;
      const p = Math.min(1, Math.max(0, (now - start) / effectiveDurationMs));
      const nextPhase = getWingPhaseFromProgress(p);
      const ev = evaluateWingTransform(p, form, styleId);

      setProgress(p);
      setPhase(nextPhase);
      if (ev.shotIndex !== lastShotIdxRef.current) {
        lastShotIdxRef.current = ev.shotIndex;
        setSubBeat(ev.subBeat);
        try {
          audio.playAnimeTransformBeat('wing', form, ev.subBeat, styleId);
        } catch {
          // ignore audio errors
        }
      }
      onPhaseRef.current?.(nextPhase, p);

      if (ctx) {
        ctx.clearRect(0, 0, width, height);

        // Draw variation-specific themed particles throughout the entire sequence!
        const fadeIn = p < 0.06 ? p / 0.06 : 1;
        const fadeOut = p > 0.90 ? Math.max(0, (1 - p) / 0.10) : 1;
        const particleIntensity = fadeIn * fadeOut * (ev.subBeat === 'burst' ? 1.0 : 0.78);
        stepAndDrawThemeParticles(
          ctx,
          themeParticles,
          prof.particleKind,
          dt,
          elapsed,
          width,
          height,
          col1,
          col2,
          glow,
          particleIntensity
        );

        const speedStrength =
          ev.subBeat === 'burst'
            ? 0.78 * Math.max(0, 1 - ev.shotU * 0.85)
            : ev.subBeat === 'body'
            ? 0.56
            : ev.subBeat === 'hair'
            ? 0.42
            : ev.subBeat === 'lower'
            ? 0.28
            : ev.subBeat === 'eyes'
            ? 0.24
            : 0;

        if (speedStrength > 0.02) {
          const cx = width * 0.5;
          const cy = height * 0.48;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';

          if (prof.speedLineMode === 'upward_fire' || prof.speedLineMode === 'rain_fall') {
            const goingUp = prof.speedLineMode === 'upward_fire';
            for (let i = 0; i < lines.length; i++) {
              const ln = lines[i];
              const xEdge = ln.xFrac < 0.5 ? ln.xFrac * 0.56 : 0.72 + (ln.xFrac - 0.5) * 0.56;
              const x = xEdge * width;
              const cyc = (elapsed * (0.85 + ln.speed * 0.7) + i * 0.19) % 1;
              const y = goingUp ? height * (1.1 - cyc * 1.2) : height * (-0.1 + cyc * 1.2);
              const h = 44 + (i % 4) * 28;
              ctx.fillStyle = ln.tintWhite ? '#ffffff' : i % 2 === 0 ? glow : col1;
              ctx.globalAlpha = speedStrength * 0.5 * Math.sin(cyc * Math.PI);
              ctx.fillRect(x, y, ln.thick * 1.5, h);
            }
          } else if (prof.speedLineMode === 'digital_dash') {
            for (let i = 0; i < lines.length; i++) {
              const ln = lines[i];
              const x = ln.xFrac < 0.5 ? ln.xFrac * 0.48 * width : width * (0.76 + (ln.xFrac - 0.5) * 0.48);
              const cyc = (elapsed * (1.3 + ln.speed) + i * 0.23) % 1;
              const y = cyc * height;
              ctx.strokeStyle = i % 2 === 0 ? glow : col2;
              ctx.lineWidth = 2;
              ctx.globalAlpha = speedStrength * 0.6;
              ctx.strokeRect(x, y, 16 + (i % 3) * 14, 6);
            }
          } else if (prof.speedLineMode === 'soft_glow') {
            for (let i = 0; i < 18; i++) {
              const a = (i / 18) * Math.PI * 2 + elapsed * 0.35;
              const r = Math.min(width, height) * (0.36 + (i % 3) * 0.08);
              const px = cx + Math.cos(a) * r;
              const py = cy + Math.sin(a) * r * 0.78;
              ctx.fillStyle = i % 2 === 0 ? '#ffffff' : glow;
              ctx.globalAlpha = speedStrength * 0.42 * (0.5 + 0.5 * Math.sin(elapsed * 5 + i));
              ctx.beginPath();
              ctx.arc(px, py, 3 + (i % 3) * 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            const maxR = Math.hypot(width, height) * 0.65;
            const rotRate = prof.speedLineMode === 'swirl_vortex' ? 1.25 : isMale ? 0.55 : -0.32;
            for (let i = 0; i < lines.length; i++) {
              const ln = lines[i];
              const ang = ln.angle + elapsed * rotRate * ln.speed * prof.helixDir;
              const pulse = 0.55 + 0.45 * Math.sin(elapsed * 18 * ln.speed + i * 2.1);
              const r0 = maxR * (ln.innerFrac - speedStrength * 0.05 + (pulse - 0.5) * 0.04);
              const r1 = maxR * 1.1;
              const wHalf = ln.thick * (isMale ? 1.8 : 2.6) * pulse;
              const px = -Math.sin(ang) * wHalf;
              const py = Math.cos(ang) * wHalf;
              ctx.fillStyle = ln.tintWhite ? '#ffffff' : i % 2 === 0 ? glow : col1;
              ctx.globalAlpha = speedStrength * 0.48 * pulse;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
              ctx.lineTo(cx + Math.cos(ang) * r1 + px, cy + Math.sin(ang) * r1 + py);
              ctx.lineTo(cx + Math.cos(ang) * r1 - px, cy + Math.sin(ang) * r1 - py);
              ctx.closePath();
              ctx.fill();
            }
          }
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

  const ev = evaluateWingTransform(progress, form, styleId);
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
  const burstProgress = ev.shardBurst;
  const titleVisible = progress >= 0.04 && progress <= 0.97;
  const showBars = letterbox.showBars && progress > 0.02 && progress < 0.96;

  const burstParticles = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2 + (isMale ? 0.12 : 0.05);
    const radius = 26 + burstProgress * (34 + (i % 3) * 10);
    const x = 50 + Math.cos(angle) * radius;
    const y = 50 + Math.sin(angle) * radius * 0.8;
    const scale = 0.65 + Math.sin(Math.min(1, burstProgress) * Math.PI) * 0.65;
    return { i, x, y, scale, rot: (angle * 180) / Math.PI };
  });

  const eyeClass =
    prof.eyeFrame === 'diamond' || prof.eyeFrame === 'reticle'
      ? 'rotate-45 rounded-xl'
      : prof.eyeFrame === 'hex'
      ? 'rounded-2xl'
      : 'rounded-full';

  return (
    <div
      className="fixed inset-0 z-[120] pointer-events-none overflow-hidden select-none"
      aria-live="polite"
      style={{
        background: `radial-gradient(circle at 50% 48%, transparent 40%, ${col1}24 76%, ${prof.vignetteTintHex}94 100%)`,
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

      <canvas ref={speedCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {subBeat === 'eyes' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className={`w-[64vmin] h-[64vmin] ${eyeClass} ${prof.eyeFrame === 'reticle' ? 'border-2 border-dashed' : 'border-2'}`}
            style={{
              borderColor: glow,
              boxShadow: `0 0 38px ${glow}99, inset 0 0 24px ${col1}55`,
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
            className="w-[84vmin] h-[84vmin]"
            style={{
              transform: `rotate(${progress * prof.helixDir * (isMale ? 900 : 680)}deg) scale(${0.86 + (phase === 'wings' ? 0.22 : 0)})`,
              filter: `drop-shadow(0 0 20px ${glow})`,
            }}
          />
        </div>
      )}

      {(subBeat === 'burst' || subBeat === 'finisher') && (
        <div className="absolute inset-0">
          {burstParticles.map((pt) => (
            <div
              key={pt.i}
              className="absolute text-2xl sm:text-3xl font-bold"
              style={{
                left: `${pt.x}%`,
                top: `${pt.y}%`,
                color: pt.i % 2 === 0 ? '#ffffff' : glow,
                opacity: subBeat === 'finisher' ? Math.max(0, 1 - ev.shotU) * 0.72 : 0.9,
                transform: `translate(-50%, -50%) scale(${pt.scale}) rotate(${pt.rot}deg)`,
                filter: `drop-shadow(0 0 12px ${glow})`,
              }}
            >
              {prof.glyphs[pt.i % 3]}
            </div>
          ))}
        </div>
      )}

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
        <div className="absolute top-[max(1.25rem,env(safe-area-inset-top))] sm:top-9 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-center px-4 w-full max-w-xl">
          <div
            className="text-[10px] sm:text-xs font-black uppercase tracking-[0.28em] px-3.5 py-0.5 border"
            style={{
              backgroundColor: `${prof.vignetteTintHex}d8`,
              borderColor: glow,
              borderRadius: prof.letterboxStyle === 'angled_cyber' ? '2px' : '9999px',
              color: '#ffffff',
              boxShadow: `0 0 16px ${glow}77`,
            }}
          >
            {subLabel}
          </div>
          <div
            className="font-display font-black text-xl sm:text-3xl md:text-4xl tracking-tight text-white"
            style={{
              textShadow: `0 0 22px ${glow}, 0 3px 16px rgba(0,0,0,0.85)`,
              transform: `scale(${subBeat === 'burst' || subBeat === 'finisher' ? 1.07 : 1})`,
              transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {styleDef.transformTitle}
          </div>
          <div
            className="text-[11px] sm:text-xs font-extrabold tracking-widest uppercase"
            style={{
              color: isMale ? '#d9f0ff' : '#ffe8f8',
              textShadow: `0 0 10px ${glow}, 0 2px 8px rgba(0,0,0,0.9)`,
            }}
          >
            {subBeat === 'awaken' || subBeat === 'eyes' || subBeat === 'finisher'
              ? chantLine
              : `${styleDef.label} · ${styleLore.originRealm} · ${destinationLabel}`}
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
          onClick={handleSkip}
          className="pointer-events-auto px-4 py-1.5 rounded-lg bg-black/72 hover:bg-black/90 border border-white/30 text-white text-xs font-bold tracking-wide cursor-pointer transition-colors"
        >
          Skip Transformation
        </button>
      </div>
    </div>
  );
};
