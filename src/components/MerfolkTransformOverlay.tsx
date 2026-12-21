import React, { useEffect, useRef, useState } from 'react';
import { PlayerLook } from '../game/engine';
import { getMerfolkTailStyleDef, resolveMerfolkForm } from '../game/constants';
import { audio } from '../game/audio';

export type MerfolkPhase = 'bubbles' | 'closeup' | 'currents' | 'spin' | 'tail' | 'pose';

interface MerfolkTransformOverlayProps {
  look: PlayerLook;
  durationMs?: number;
  onPhaseChange?: (phase: MerfolkPhase, progress: number) => void;
  onComplete: () => void;
  onSkip: () => void;
}

const PHASE_SUBTITLES: Record<MerfolkPhase, string> = {
  bubbles: 'Tidal Surge',
  closeup: 'Pearl Focus',
  currents: 'Ocean Currents',
  spin: 'Whirlpool Spin',
  tail: 'Tail Awakens',
  pose: 'Dive Deep',
};

function getPhaseFromProgress(p: number): MerfolkPhase {
  if (p < 0.16) return 'bubbles';
  if (p < 0.34) return 'closeup';
  if (p < 0.56) return 'currents';
  if (p < 0.72) return 'spin';
  if (p < 0.88) return 'tail';
  return 'pose';
}

function playMerfolkBeatSound(phase: MerfolkPhase) {
  try {
    if (phase === 'bubbles') {
      audio.pop?.();
      audio.noteSpeech?.(64);
    } else if (phase === 'closeup') {
      audio.noteSpeech?.(69);
    } else if (phase === 'currents') {
      audio.noteSpeech?.(74);
      setTimeout(() => audio.noteSpeech?.(78), 85);
      setTimeout(() => audio.noteSpeech?.(81), 170);
    } else if (phase === 'spin') {
      audio.noteSpeech?.(83);
      setTimeout(() => audio.noteSpeech?.(86), 80);
    } else if (phase === 'tail') {
      audio.chime?.();
      setTimeout(() => audio.noteSpeech?.(90), 65);
      setTimeout(() => audio.noteSpeech?.(95), 140);
    } else if (phase === 'pose') {
      audio.pop?.();
      audio.noteSpeech?.(98);
    }
  } catch {
    // ignore audio unavailability
  }
}

export const MerfolkTransformOverlay: React.FC<MerfolkTransformOverlayProps> = ({
  look,
  durationMs = 2850,
  onPhaseChange,
  onComplete,
  onSkip,
}) => {
  const form = resolveMerfolkForm(look);
  const styleDef = getMerfolkTailStyleDef(look.merfolkTailStyle);
  const col1 = look.merfolkTailCol1 || styleDef.defaultCol1;
  const col2 = look.merfolkTailCol2 || styleDef.defaultCol2;
  const glow = look.merfolkGlowCol || styleDef.defaultGlow;
  const titleLabel = form === 'male' ? 'Merman Transformation' : 'Mermaid Transformation';

  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<MerfolkPhase>('bubbles');

  const finishedRef = useRef(false);
  const lastPhaseRef = useRef<MerfolkPhase | null>(null);
  const onPhaseRef = useRef(onPhaseChange);
  const onCompleteRef = useRef(onComplete);
  onPhaseRef.current = onPhaseChange;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      if (finishedRef.current) return;
      const p = Math.min(1, Math.max(0, (now - start) / durationMs));
      const nextPhase = getPhaseFromProgress(p);
      setProgress(p);
      if (nextPhase !== lastPhaseRef.current) {
        lastPhaseRef.current = nextPhase;
        setPhase(nextPhase);
        playMerfolkBeatSound(nextPhase);
      }
      onPhaseRef.current?.(nextPhase, p);

      if (p >= 1) {
        finishedRef.current = true;
        onCompleteRef.current();
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [durationMs]);

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onSkip();
  };

  const curtainAlpha = phase === 'bubbles' ? Math.sin((progress / 0.16) * Math.PI) * 0.78 : 0;
  const flashAlpha =
    phase === 'tail'
      ? Math.max(0, 1 - ((progress - 0.72) / 0.16) * 1.45) * 0.72
      : phase === 'pose'
      ? Math.max(0, (1 - (progress - 0.88) / 0.12) * 0.2)
      : 0;
  const currentOpacity =
    phase === 'currents'
      ? Math.min(1, (progress - 0.34) / 0.06)
      : phase === 'spin'
      ? Math.max(0.28, 1 - (progress - 0.56) / 0.16)
      : 0;
  const sigilOpacity =
    phase === 'spin' ? Math.sin(((progress - 0.56) / 0.16) * Math.PI) : phase === 'tail' ? 0.48 : 0;
  const burstProgress = phase === 'tail' ? (progress - 0.72) / 0.16 : phase === 'pose' ? 1 : 0;
  const titleVisible = progress >= 0.14 && progress <= 0.96;

  // Deterministic rising bubble stream
  const risingBubbles = Array.from({ length: 18 }, (_, i) => {
    const left = ((i * 53 + 11) % 94) + 3;
    const speed = 0.85 + (i % 4) * 0.28;
    const bottom = ((progress * 115 * speed + i * 19) % 118) - 10;
    const size = 10 + (i % 5) * 6;
    return { i, left, bottom, size };
  });

  // Radial pearl burst when the tail appears
  const burstParticles = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2;
    const radius = 12 + burstProgress * (34 + (i % 3) * 12);
    const x = 50 + Math.cos(angle) * radius;
    const y = 50 + Math.sin(angle) * radius * 0.82;
    const scale = 0.65 + Math.sin(Math.min(1, burstProgress) * Math.PI) * 0.7;
    return { i, x, y, scale };
  });

  return (
    <div
      className="fixed inset-0 z-[120] pointer-events-none overflow-hidden select-none"
      aria-live="polite"
      style={{
        background: `radial-gradient(circle at 50% 48%, transparent 28%, ${col1}48 72%, #07213e99 100%)`,
      }}
    >
      {/* Rising translucent ocean bubbles */}
      {risingBubbles.map((b) => (
        <div
          key={b.i}
          className="absolute rounded-full border border-white/60"
          style={{
            left: `${b.left}%`,
            bottom: `${b.bottom}%`,
            width: `${b.size}px`,
            height: `${b.size}px`,
            background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.75), ${glow}30 58%, transparent)`,
            opacity: 0.45 + Math.sin(progress * Math.PI) * 0.45,
          }}
        />
      ))}

      {/* Beat 1: Tidal Curtain Sweep */}
      {curtainAlpha > 0.01 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: curtainAlpha,
            background: `linear-gradient(180deg, transparent 0%, ${col1}aa 48%, ${col2}cc 100%)`,
          }}
        />
      )}

      {/* Beat 2: Pearl Iris Focus */}
      {phase === 'closeup' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-[68vmin] h-[68vmin] rounded-full border-4"
            style={{
              borderColor: glow,
              boxShadow: `0 0 46px ${glow}, inset 0 0 38px ${col1}80`,
              transform: `scale(${1.18 - ((progress - 0.16) / 0.18) * 0.24})`,
              opacity: Math.sin(((progress - 0.16) / 0.18) * Math.PI),
            }}
          />
          <div
            className="absolute text-5xl sm:text-6xl"
            style={{
              top: '30%',
              left: '58%',
              filter: `drop-shadow(0 0 20px ${glow})`,
              transform: `rotate(${(progress - 0.16) * 200}deg) scale(${0.75 + Math.sin(((progress - 0.16) / 0.18) * Math.PI) * 0.65})`,
            }}
          >
            {form === 'male' ? '🔱' : '🐚'}
          </div>
        </div>
      )}

      {/* Beat 3: Double-Helix Ocean Current Ribbons */}
      {currentOpacity > 0.01 && (
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          style={{ opacity: currentOpacity }}
        >
          <defs>
            <linearGradient id="merRibA" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={col1} stopOpacity="0.1" />
              <stop offset="48%" stopColor={col1} stopOpacity="0.95" />
              <stop offset="100%" stopColor={glow} stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id="merRibB" x1="100%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor={col2} stopOpacity="0.1" />
              <stop offset="50%" stopColor={glow} stopOpacity="0.95" />
              <stop offset="100%" stopColor={col2} stopOpacity="0.25" />
            </linearGradient>
          </defs>
          <path
            d={`M 140 620 C ${340 + Math.sin(progress * 26) * 100} 450, ${660 - Math.sin(progress * 24) * 100} 340, ${500 + Math.cos(progress * 20) * 140} 160 C ${360 + Math.sin(progress * 22) * 80} 70, 620 20, 520 -40`}
            fill="none"
            stroke="url(#merRibA)"
            strokeWidth="26"
            strokeLinecap="round"
            strokeDasharray="1150"
            strokeDashoffset={Math.max(0, 1150 - (progress - 0.34) * 4500)}
          />
          <path
            d={`M 860 620 C ${660 - Math.sin(progress * 24) * 100} 450, ${340 + Math.cos(progress * 24) * 100} 320, ${500 - Math.cos(progress * 22) * 140} 150 C ${640 - Math.sin(progress * 20) * 80} 60, 380 20, 480 -40`}
            fill="none"
            stroke="url(#merRibB)"
            strokeWidth="18"
            strokeLinecap="round"
            strokeDasharray="1150"
            strokeDashoffset={Math.max(0, 1150 - (progress - 0.34) * 4700)}
          />
        </svg>
      )}

      {/* Beat 4: Whirlpool Compass Sigil */}
      {sigilOpacity > 0.01 && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ opacity: sigilOpacity }}>
          <svg
            viewBox="0 0 320 320"
            className="w-[74vmin] h-[74vmin]"
            style={{ transform: `rotate(${progress * 320}deg) scale(${0.86 + sigilOpacity * 0.2})` }}
          >
            <circle cx="160" cy="160" r="138" fill="none" stroke={glow} strokeWidth="3" strokeDasharray="14 10" />
            <circle cx="160" cy="160" r="108" fill="none" stroke={col1} strokeWidth="2.5" opacity="0.88" />
            <circle cx="160" cy="160" r="78" fill="none" stroke={col2} strokeWidth="2" strokeDasharray="8 6" opacity="0.82" />
            {Array.from({ length: 8 }, (_, idx) => {
              const a = (idx / 8) * Math.PI * 2;
              return (
                <line
                  key={idx}
                  x1={160 + Math.cos(a) * 42}
                  y1={160 + Math.sin(a) * 42}
                  x2={160 + Math.cos(a) * 136}
                  y2={160 + Math.sin(a) * 136}
                  stroke={idx % 2 === 0 ? glow : '#ffffff'}
                  strokeWidth={idx % 2 === 0 ? '2.5' : '1.4'}
                  opacity="0.72"
                />
              );
            })}
          </svg>
        </div>
      )}

      {/* Beat 5: Tail Bloom Pearl Burst */}
      {burstProgress > 0 && (
        <div className="absolute inset-0">
          {burstParticles.map((p) => (
            <div
              key={p.i}
              className="absolute text-2xl sm:text-3xl -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                opacity: Math.max(0, 1 - burstProgress * 0.85),
                transform: `translate(-50%, -50%) scale(${p.scale})`,
                filter: `drop-shadow(0 0 12px ${glow})`,
              }}
            >
              {p.i % 3 === 0 ? styleDef.motif : p.i % 2 === 0 ? '🫧' : '✨'}
            </div>
          ))}
        </div>
      )}

      {/* Aqua flash on tail reveal */}
      {flashAlpha > 0.01 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: flashAlpha,
            background: `radial-gradient(circle at 50% 50%, #ffffff 0%, ${glow}cc 38%, ${col1}66 72%, transparent 100%)`,
          }}
        />
      )}

      {/* Title & Phase label */}
      {titleVisible && (
        <div className="absolute inset-x-0 bottom-10 sm:bottom-14 flex flex-col items-center justify-center text-center px-4">
          <div
            className="text-xs font-bold uppercase tracking-[0.22em] text-white/85 mb-1.5"
            style={{ textShadow: `0 2px 10px rgba(4, 24, 48, 0.85)` }}
          >
            {PHASE_SUBTITLES[phase]} · {styleDef.label}
          </div>
          <div
            className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white"
            style={{
              textShadow: `0 0 24px ${glow}, 0 4px 18px rgba(4, 24, 48, 0.88)`,
              transform: `scale(${phase === 'tail' ? 1.06 : 1})`,
              transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {titleLabel}
          </div>
        </div>
      )}

      {/* Skip control */}
      <button
        type="button"
        onClick={handleSkip}
        className="pointer-events-auto absolute top-4 right-4 px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold text-white/95 hover:text-white cursor-pointer transition-colors"
        style={{
          background: 'rgba(6, 26, 48, 0.62)',
          border: '1px solid rgba(255, 255, 255, 0.25)',
        }}
      >
        Skip
      </button>
    </div>
  );
};
