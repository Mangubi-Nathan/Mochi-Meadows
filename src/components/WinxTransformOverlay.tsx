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

export type WinxPhase = 'spark' | 'closeup' | 'ribbons' | 'spin' | 'wings' | 'pose';

interface WinxTransformOverlayProps {
  look: PlayerLook;
  destinationLabel?: string;
  durationMs?: number;
  onPhaseChange?: (phase: WinxPhase, progress: number) => void;
  onComplete: () => void;
  onSkip: () => void;
}

const FEMALE_SUB_LABELS: Record<TransformSubBeat, string> = {
  awaken: 'Prism Awakening',
  eyes: 'Starlight Focus',
  lower: 'Silk Ribbon Weave',
  body: 'Radiant Pirouette',
  hair: 'Crown & Hair Bloom',
  burst: 'Wings Blossom!',
  finisher: 'Take Flight!',
};

const MALE_SUB_LABELS: Record<TransformSubBeat, string> = {
  awaken: 'Astral Ignition',
  eyes: 'Sovereign Gaze',
  lower: 'Greaves Forged',
  body: 'Celestial Regalia',
  hair: 'Crest & Hair Ascend',
  burst: 'Wings Unleash!',
  finisher: 'Soar High!',
};

export const WinxTransformOverlay: React.FC<WinxTransformOverlayProps> = ({
  look,
  destinationLabel = 'Meadow Flight',
  durationMs = 5800,
  onPhaseChange,
  onComplete,
  onSkip,
}) => {
  const form = resolveWingForm(look);
  const isMale = form === 'male';
  const styleDef = getWingStyleDef(look.wingStyle);
  const styleLore = getWingStyleLore(look.wingStyle);
  const col1 = look.wingCol1 || styleDef.defaultCol1;
  const col2 = look.wingCol2 || styleDef.defaultCol2;
  const glow = look.wingGlowCol || styleDef.defaultGlow;
  const motif = isMale ? '✦' : styleDef.motif;
  const chantLine = isMale
    ? 'Celestial Crest — Ascend!'
    : 'Starlight Blossom — Transform!';

  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<WinxPhase>('spark');
  const [subBeat, setSubBeat] = useState<TransformSubBeat>('awaken');

  const speedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const lastSubBeatRef = useRef<TransformSubBeat | null>(null);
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

    // Pre-seed deterministic anime speed-lines around viewport edges (center 100% clear!)
    const lineCount = isMale ? 48 : 38;
    const lines = Array.from({ length: lineCount }, (_, i) => ({
      angle: (i / lineCount) * Math.PI * 2 + ((i * 7) % 11) * 0.015,
      thick: isMale ? 1.5 + (i % 4) * 1.4 : 1.2 + (i % 3) * 1.8,
      innerFrac: 0.36 + (i % 5) * 0.045,
      speed: 0.7 + (i % 4) * 0.35,
      tintWhite: i % 3 === 0,
    }));

    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      if (finishedRef.current) return;
      const elapsed = (now - start) / 1000;
      const p = Math.min(1, Math.max(0, (now - start) / durationMs));
      const nextPhase = getWingPhaseFromProgress(p);
      const ev = evaluateWingTransform(p, form);

      setProgress(p);
      setPhase(nextPhase);
      if (ev.subBeat !== lastSubBeatRef.current) {
        lastSubBeatRef.current = ev.subBeat;
        setSubBeat(ev.subBeat);
        try {
          audio.playAnimeTransformBeat('wing', form, ev.subBeat);
        } catch {
          // ignore audio errors
        }
      }
      onPhaseRef.current?.(nextPhase, p);

      // Draw crisp anime radial action speed-lines on body/burst beats
      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        const speedStrength =
          ev.subBeat === 'burst'
            ? 0.92 * (1 - (p - 0.695) / 0.16)
            : ev.subBeat === 'body'
            ? 0.62
            : ev.subBeat === 'hair'
            ? 0.48
            : ev.subBeat === 'lower'
            ? 0.32
            : ev.subBeat === 'eyes'
            ? 0.28
            : 0;

        if (speedStrength > 0.02) {
          const cx = width * 0.5;
          const cy = height * 0.48;
          const maxR = Math.hypot(width, height) * 0.65;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < lines.length; i++) {
            const ln = lines[i];
            const ang = ln.angle + elapsed * (isMale ? 0.55 : -0.32) * ln.speed;
            const pulse = 0.55 + 0.45 * Math.sin(elapsed * 18 * ln.speed + i * 2.1);
            const r0 = maxR * (ln.innerFrac - speedStrength * 0.06 + (pulse - 0.5) * 0.04);
            const r1 = maxR * 1.1;
            const x0 = cx + Math.cos(ang) * r0;
            const y0 = cy + Math.sin(ang) * r0;
            const x1 = cx + Math.cos(ang) * r1;
            const y1 = cy + Math.sin(ang) * r1;
            const wHalf = ln.thick * (isMale ? 1.8 : 2.8) * pulse;
            const px = -Math.sin(ang) * wHalf;
            const py = Math.cos(ang) * wHalf;
            ctx.fillStyle = ln.tintWhite
              ? `rgba(255,255,255,${speedStrength * 0.55 * pulse})`
              : i % 2 === 0
              ? glow
              : col1;
            ctx.globalAlpha = speedStrength * 0.52 * pulse;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1 + px, y1 + py);
            ctx.lineTo(x1 - px, y1 - py);
            ctx.closePath();
            ctx.fill();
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
  }, [col1, durationMs, form, glow, isMale]);

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onSkip();
  };

  const ev = evaluateWingTransform(progress, form);
  const subLabel = isMale ? MALE_SUB_LABELS[subBeat] : FEMALE_SUB_LABELS[subBeat];
  const flashAlpha = Math.min(0.68, ev.cutFlash * 0.62);
  const sigilOpacity =
    subBeat === 'body' || subBeat === 'hair'
      ? 0.44
      : subBeat === 'burst'
      ? 0.34
      : 0;
  const burstProgress = ev.shardBurst;
  const titleVisible = progress >= 0.05 && progress <= 0.97;
  const showLetterbox = progress > 0.02 && progress < 0.96;

  // Deterministic radial emblem burst framing edges while leaving hero center clean
  const burstParticles = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2 + (isMale ? 0.12 : 0.05);
    const radius = 26 + burstProgress * (34 + (i % 3) * 10);
    const x = 50 + Math.cos(angle) * radius;
    const y = 50 + Math.sin(angle) * radius * 0.8;
    const scale = 0.65 + Math.sin(Math.min(1, burstProgress) * Math.PI) * 0.65;
    return { i, x, y, scale, rot: (angle * 180) / Math.PI };
  });

  return (
    <div
      className="fixed inset-0 z-[120] pointer-events-none overflow-hidden select-none"
      aria-live="polite"
      style={{
        background: `radial-gradient(circle at 50% 48%, transparent 40%, ${col1}2c 78%, ${col2}58 100%)`,
      }}
    >
      {/* Dramatic Anime Widescreen Cinema Letterbox Bars */}
      <div
        className="absolute top-0 left-0 right-0 h-[5.5vh] max-h-11 bg-black/82 transition-transform duration-300"
        style={{
          transform: showLetterbox ? 'translateY(0)' : 'translateY(-100%)',
          borderBottom: `1px solid ${glow}66`,
        }}
      />
      <div
        className="absolute bottom-0 left-0 right-0 h-[5.5vh] max-h-11 bg-black/82 transition-transform duration-300"
        style={{
          transform: showLetterbox ? 'translateY(0)' : 'translateY(100%)',
          borderTop: `1px solid ${glow}66`,
        }}
      />

      {/* Full-viewport Anime Speed-Lines Canvas */}
      <canvas ref={speedCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Macro Eye Focus Ring / Diamond Frame */}
      {subBeat === 'eyes' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className={`w-[68vmin] h-[68vmin] ${isMale ? 'rotate-45 rounded-xl' : 'rounded-full'} border-2`}
            style={{
              borderColor: glow,
              boxShadow: `0 0 38px ${glow}99, inset 0 0 26px ${col1}66`,
              transform: `scale(${1.22 - ((progress - 0.11) / 0.12) * 0.24}) ${isMale ? 'rotate(45deg)' : ''}`,
              opacity: Math.sin(((progress - 0.11) / 0.12) * Math.PI) * 0.78,
            }}
          />
        </div>
      )}

      {/* Counter-rotating Celestial Magic-Circle Sigil Frame */}
      {sigilOpacity > 0.01 && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ opacity: sigilOpacity }}>
          <svg
            viewBox="0 0 320 320"
            className="w-[82vmin] h-[82vmin]"
            style={{
              transform: `rotate(${progress * (isMale ? 1120 : -920)}deg) scale(${0.88 + (phase === 'wings' ? 0.28 : 0)})`,
              filter: `drop-shadow(0 0 18px ${glow})`,
            }}
          >
            <circle cx="160" cy="160" r="144" fill="none" stroke={glow} strokeWidth="3.5" strokeDasharray={isMale ? '26 8' : '14 10'} />
            <circle cx="160" cy="160" r="118" fill="none" stroke={col1} strokeWidth="2.5" />
            <circle cx="160" cy="160" r="88" fill="none" stroke={col2} strokeWidth="2" strokeDasharray="6 8" />
            {Array.from({ length: isMale ? 12 : 8 }, (_, idx) => {
              const a = (idx / (isMale ? 12 : 8)) * Math.PI * 2;
              return (
                <line
                  key={idx}
                  x1={160 + Math.cos(a) * 88}
                  y1={160 + Math.sin(a) * 88}
                  x2={160 + Math.cos(a) * 144}
                  y2={160 + Math.sin(a) * 144}
                  stroke={idx % 2 === 0 ? glow : '#ffffff'}
                  strokeWidth="2"
                  opacity="0.85"
                />
              );
            })}
            <polygon
              points={
                isMale
                  ? '160,18 286,160 160,302 34,160'
                  : '160,22 190,118 288,118 208,176 238,272 160,212 82,272 112,176 32,118 130,118'
              }
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.78"
              strokeWidth="2.4"
            />
          </svg>
        </div>
      )}

      {/* Radiant Reveal Emblem Burst */}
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
                opacity: subBeat === 'finisher' ? Math.max(0, 1 - (progress - 0.85) / 0.15) * 0.72 : 0.96,
                transform: `translate(-50%, -50%) scale(${pt.scale}) rotate(${pt.rot}deg)`,
                filter: `drop-shadow(0 0 12px ${glow})`,
              }}
            >
              {pt.i % 3 === 0 ? styleDef.icon : motif}
            </div>
          ))}
        </div>
      )}

      {/* Dramatic Anime Cut-Flash Bloom */}
      {flashAlpha > 0.01 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: flashAlpha,
            background: `radial-gradient(circle at 50% 48%, #ffffff 0%, ${glow} 44%, ${col1}00 78%)`,
          }}
        />
      )}

      {/* Top Anime Title & Chant Banner */}
      {titleVisible && (
        <div className="absolute top-[max(1.25rem,env(safe-area-inset-top))] sm:top-9 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-center px-4 w-full max-w-xl">
          <div
            className="text-[10px] sm:text-xs font-black uppercase tracking-[0.28em] px-3.5 py-0.5 rounded border"
            style={{
              backgroundColor: isMale ? 'rgba(10, 16, 38, 0.84)' : 'rgba(26, 12, 38, 0.8)',
              borderColor: glow,
              color: '#ffffff',
              boxShadow: `0 0 16px ${glow}66`,
            }}
          >
            {subLabel}
          </div>
          <div
            className="font-display font-black text-xl sm:text-3xl md:text-4xl tracking-tight text-white"
            style={{
              textShadow: `0 0 22px ${glow}, 0 3px 16px rgba(0,0,0,0.82)`,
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

      {/* Bottom Progress Bar & Skip Button */}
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
          className="pointer-events-auto px-4 py-1.5 rounded-lg bg-black/70 hover:bg-black/88 border border-white/30 text-white text-xs font-bold tracking-wide cursor-pointer transition-colors"
        >
          Skip Transformation
        </button>
      </div>
    </div>
  );
};
