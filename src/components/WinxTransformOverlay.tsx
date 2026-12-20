import React, { useEffect, useRef, useState } from 'react';
import { PlayerLook } from '../game/engine';
import { getWingStyleDef } from '../game/constants';
import { audio } from '../game/audio';

export type WinxPhase = 'spark' | 'closeup' | 'ribbons' | 'spin' | 'wings' | 'pose';

interface WinxTransformOverlayProps {
  look: PlayerLook;
  destinationLabel?: string;
  durationMs?: number;
  onPhaseChange?: (phase: WinxPhase, progress: number) => void;
  onComplete: () => void;
  onSkip: () => void;
}

const PHASE_LABELS: Record<WinxPhase, string> = {
  spark: 'Magic Awakening',
  closeup: 'Spirit Focus',
  ribbons: 'Starlight Ribbons',
  spin: 'Pirouette Surge',
  wings: 'Wings Blossom!',
  pose: 'Take Flight!',
};

function getPhaseFromProgress(p: number): WinxPhase {
  if (p < 0.16) return 'spark';
  if (p < 0.34) return 'closeup';
  if (p < 0.56) return 'ribbons';
  if (p < 0.72) return 'spin';
  if (p < 0.88) return 'wings';
  return 'pose';
}

/** Play shimmering ascending Winx-inspired transformation chimes */
function playWinxBeatSound(phase: WinxPhase) {
  try {
    if (phase === 'spark') {
      audio.noteSpeech?.(67);
    } else if (phase === 'closeup') {
      audio.noteSpeech?.(72);
    } else if (phase === 'ribbons') {
      audio.noteSpeech?.(76);
      setTimeout(() => audio.noteSpeech?.(79), 90);
      setTimeout(() => audio.noteSpeech?.(83), 180);
    } else if (phase === 'spin') {
      audio.noteSpeech?.(84);
      setTimeout(() => audio.noteSpeech?.(88), 85);
    } else if (phase === 'wings') {
      audio.chime?.();
      setTimeout(() => audio.noteSpeech?.(91), 70);
      setTimeout(() => audio.noteSpeech?.(96), 150);
    } else if (phase === 'pose') {
      audio.noteSpeech?.(98);
    }
  } catch {
    // ignore audio unavailability
  }
}

export const WinxTransformOverlay: React.FC<WinxTransformOverlayProps> = ({
  look,
  destinationLabel = 'Meadow Flight',
  durationMs = 2900,
  onPhaseChange,
  onComplete,
  onSkip,
}) => {
  const styleDef = getWingStyleDef(look.wingStyle);
  const col1 = look.wingCol1 || styleDef.defaultCol1;
  const col2 = look.wingCol2 || styleDef.defaultCol2;
  const glow = look.wingGlowCol || styleDef.defaultGlow;
  const motif = styleDef.motif;

  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<WinxPhase>('spark');

  const finishedRef = useRef(false);
  const lastPhaseRef = useRef<WinxPhase | null>(null);
  const onPhaseRef = useRef(onPhaseChange);
  const onCompleteRef = useRef(onComplete);
  onPhaseRef.current = onPhaseChange;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      if (finishedRef.current) return;
      const raw = (now - start) / durationMs;
      const p = Math.min(1, Math.max(0, raw));
      const nextPhase = getPhaseFromProgress(p);
      setProgress(p);
      if (nextPhase !== lastPhaseRef.current) {
        lastPhaseRef.current = nextPhase;
        setPhase(nextPhase);
        playWinxBeatSound(nextPhase);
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
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [durationMs]);

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onSkip();
  };

  // Beat-specific normalized progress values
  const curtainAlpha = phase === 'spark' ? Math.sin((progress / 0.16) * Math.PI) * 0.72 : 0;
  const flashAlpha =
    phase === 'wings'
      ? Math.max(0, 1 - ((progress - 0.72) / 0.16) * 1.45) * 0.75
      : phase === 'pose'
      ? Math.max(0, (1 - (progress - 0.88) / 0.12) * 0.18)
      : 0;
  const ribbonOpacity =
    phase === 'ribbons'
      ? Math.min(1, (progress - 0.34) / 0.06)
      : phase === 'spin'
      ? Math.max(0.25, 1 - (progress - 0.56) / 0.16)
      : 0;
  const sigilOpacity = phase === 'spin' ? Math.sin(((progress - 0.56) / 0.16) * Math.PI) : phase === 'wings' ? 0.45 : 0;
  const burstProgress = phase === 'wings' ? (progress - 0.72) / 0.16 : phase === 'pose' ? 1 : 0;
  const titleVisible = progress >= 0.15 && progress <= 0.96;

  // Deterministic radial burst tokens (14 motifs fanning from center)
  const burstParticles = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2 + (i % 2 === 0 ? 0.08 : -0.05);
    const radius = 14 + burstProgress * (36 + (i % 3) * 12);
    const x = 50 + Math.cos(angle) * radius;
    const y = 50 + Math.sin(angle) * radius * 0.82;
    const scale = 0.7 + Math.sin(Math.min(1, burstProgress) * Math.PI) * 0.65;
    return { i, x, y, scale, rot: (angle * 180) / Math.PI };
  });

  return (
    <div
      className="fixed inset-0 z-[120] pointer-events-none overflow-hidden select-none"
      aria-live="polite"
      style={{
        background: `radial-gradient(circle at 50% 48%, transparent 30%, ${col1}42 74%, ${col2}78 100%)`,
      }}
    >
      {/* Beat 1: Elemental Fabric / Light Curtain Sweep */}
      {curtainAlpha > 0.01 && (
        <div
          className="absolute inset-0 transition-opacity duration-75"
          style={{
            opacity: curtainAlpha,
            background: `linear-gradient(125deg, ${col1}cc 0%, transparent 36%, ${glow}aa 52%, transparent 68%, ${col2}dd 100%)`,
          }}
        />
      )}

      {/* Beat 2: Focus Iris Frame & Confident Glint */}
      {phase === 'closeup' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-[70vmin] h-[70vmin] rounded-full border-4"
            style={{
              borderColor: glow,
              boxShadow: `0 0 42px ${glow}, inset 0 0 36px ${col1}80`,
              transform: `scale(${1.18 - ((progress - 0.16) / 0.18) * 0.24})`,
              opacity: Math.sin(((progress - 0.16) / 0.18) * Math.PI),
            }}
          />
          <div
            className="absolute text-5xl sm:text-6xl"
            style={{
              top: '31%',
              left: '58%',
              filter: `drop-shadow(0 0 18px ${glow})`,
              transform: `rotate(${(progress - 0.16) * 260}deg) scale(${0.7 + Math.sin(((progress - 0.16) / 0.18) * Math.PI) * 0.75})`,
            }}
          >
            {motif}
          </div>
        </div>
      )}

      {/* Beat 3: Flowing Winx Double-Helix Transformation Ribbons */}
      {ribbonOpacity > 0.01 && (
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          style={{ opacity: ribbonOpacity }}
        >
          <defs>
            <linearGradient id="winxRibA" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={col1} stopOpacity="0.1" />
              <stop offset="45%" stopColor={col1} stopOpacity="0.95" />
              <stop offset="100%" stopColor={glow} stopOpacity="0.2" />
            </linearGradient>
            <linearGradient id="winxRibB" x1="100%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor={col2} stopOpacity="0.1" />
              <stop offset="50%" stopColor={glow} stopOpacity="0.95" />
              <stop offset="100%" stopColor={col2} stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <path
            d={`M 180 620 C ${320 + Math.sin(progress * 26) * 90} 470, ${680 - Math.sin(progress * 24) * 90} 360, ${500 + Math.cos(progress * 20) * 140} 180 C ${350 + Math.sin(progress * 22) * 80} 80, 620 40, 520 -40`}
            fill="none"
            stroke="url(#winxRibA)"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray="1100"
            strokeDashoffset={Math.max(0, 1100 - (progress - 0.34) * 4400)}
          />
          <path
            d={`M 820 620 C ${680 - Math.sin(progress * 24) * 90} 460, ${320 + Math.cos(progress * 24) * 90} 340, ${500 - Math.cos(progress * 22) * 140} 170 C ${650 - Math.sin(progress * 20) * 80} 70, 380 30, 480 -40`}
            fill="none"
            stroke="url(#winxRibB)"
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray="1100"
            strokeDashoffset={Math.max(0, 1100 - (progress - 0.34) * 4600)}
          />
          <path
            d={`M 260 620 Q ${500 + Math.sin(progress * 30) * 170} 360, ${420 + Math.cos(progress * 22) * 140} 150 T 560 -20`}
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.82"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="900"
            strokeDashoffset={Math.max(0, 900 - (progress - 0.34) * 3900)}
          />
        </svg>
      )}

      {/* Beat 4: Celestial Magic-Circle Sigil & Centrifugal Spin Lines */}
      {sigilOpacity > 0.01 && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ opacity: sigilOpacity }}>
          <svg
            viewBox="0 0 320 320"
            className="w-[78vmin] h-[78vmin]"
            style={{
              transform: `rotate(${progress * 960}deg) scale(${0.86 + (phase === 'wings' ? 0.32 : 0)})`,
              filter: `drop-shadow(0 0 18px ${glow})`,
            }}
          >
            <circle cx="160" cy="160" r="142" fill="none" stroke={glow} strokeWidth="3.5" strokeDasharray="18 10" />
            <circle cx="160" cy="160" r="118" fill="none" stroke={col1} strokeWidth="2.5" />
            <circle cx="160" cy="160" r="88" fill="none" stroke={col2} strokeWidth="2" strokeDasharray="6 8" />
            {Array.from({ length: 8 }, (_, idx) => {
              const a = (idx / 8) * Math.PI * 2;
              const x1 = 160 + Math.cos(a) * 88;
              const y1 = 160 + Math.sin(a) * 88;
              const x2 = 160 + Math.cos(a) * 142;
              const y2 = 160 + Math.sin(a) * 142;
              return <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke={glow} strokeWidth="2" opacity="0.85" />;
            })}
            <polygon
              points="160,24 190,118 288,118 208,176 238,270 160,212 82,270 112,176 32,118 130,118"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.72"
              strokeWidth="2.2"
            />
          </svg>
        </div>
      )}

      {/* Beat 5: Radiant Wings Reveal Flash & Motif Burst */}
      {(phase === 'wings' || phase === 'pose') && (
        <div className="absolute inset-0">
          {burstParticles.map((pt) => (
            <div
              key={pt.i}
              className="absolute text-2xl sm:text-3xl"
              style={{
                left: `${pt.x}%`,
                top: `${pt.y}%`,
                opacity: phase === 'pose' ? Math.max(0, 1 - (progress - 0.88) / 0.12) * 0.7 : 0.95,
                transform: `translate(-50%, -50%) scale(${pt.scale}) rotate(${pt.rot}deg)`,
                filter: `drop-shadow(0 0 12px ${glow})`,
              }}
            >
              {pt.i % 3 === 0 ? styleDef.icon : motif}
            </div>
          ))}
        </div>
      )}

      {/* Radiant Flash Bloom */}
      {flashAlpha > 0.01 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: flashAlpha,
            background: `radial-gradient(circle at 50% 48%, #ffffff 0%, ${glow} 42%, ${col1}00 78%)`,
          }}
        />
      )}

      {/* Top Transformation Title Ribbon */}
      {titleVisible && (
        <div className="absolute top-6 sm:top-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 text-center px-4">
          <div
            className="text-[10px] sm:text-xs font-black uppercase tracking-[0.28em] px-3 py-0.5 rounded-full border"
            style={{
              backgroundColor: 'rgba(18, 12, 32, 0.72)',
              borderColor: glow,
              color: '#ffffff',
              boxShadow: `0 0 16px ${glow}66`,
            }}
          >
            {PHASE_LABELS[phase]}
          </div>
          <div
            className="font-display font-black text-2xl sm:text-4xl tracking-tight text-white"
            style={{
              textShadow: `0 0 18px ${glow}, 0 3px 14px rgba(0,0,0,0.65)`,
              transform: `scale(${phase === 'wings' || phase === 'pose' ? 1.06 : 1})`,
              transition: 'transform 180ms ease-out',
            }}
          >
            {styleDef.icon} {styleDef.transformTitle}
          </div>
          <div
            className="text-[11px] sm:text-xs font-bold tracking-wider uppercase"
            style={{
              color: '#fff6da',
              textShadow: '0 2px 6px rgba(0,0,0,0.75)',
            }}
          >
            {styleDef.label} · {destinationLabel}
          </div>
        </div>
      )}

      {/* Bottom Progress Bar & Skip Button */}
      <div className="absolute bottom-5 sm:bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2.5 w-[min(340px,84vw)]">
        <div className="w-full h-1.5 rounded-full bg-black/45 overflow-hidden border border-white/25">
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.round(progress * 100)}%`,
              background: `linear-gradient(90deg, ${col1}, ${glow}, ${col2})`,
              boxShadow: `0 0 10px ${glow}`,
            }}
          />
        </div>
        <button
          onClick={handleSkip}
          className="pointer-events-auto px-4 py-1.5 rounded-full bg-black/55 hover:bg-black/75 border border-white/35 text-white text-xs font-bold tracking-wide cursor-pointer transition-colors"
        >
          Skip Transformation
        </button>
      </div>
    </div>
  );
};
