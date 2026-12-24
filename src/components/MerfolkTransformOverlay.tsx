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

export type MerfolkPhase = 'bubbles' | 'closeup' | 'currents' | 'spin' | 'tail' | 'pose';

interface MerfolkTransformOverlayProps {
  look: PlayerLook;
  durationMs?: number;
  onPhaseChange?: (phase: MerfolkPhase, progress: number) => void;
  onComplete: () => void;
  onSkip: () => void;
}

const FEMALE_SUB_LABELS: Record<TransformSubBeat, string> = {
  awaken: 'Pearl Tide Surge',
  eyes: 'Siren Gaze',
  lower: 'Tail Scales Bloom',
  body: 'Whirlpool Elegance',
  hair: 'Coral Crown & Hair',
  burst: 'Fluke Awakens!',
  finisher: 'Dive Deep!',
};

const MALE_SUB_LABELS: Record<TransformSubBeat, string> = {
  awaken: 'Abyssal Surge',
  eyes: 'Trench Sovereign Gaze',
  lower: 'Leviathan Tail Forged',
  body: 'Tidal Armor Lock',
  hair: 'Sea Crest & Hair',
  burst: 'Fluke Unleashed!',
  finisher: 'Rule the Deep!',
};

interface BubbleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  baseR: number;
  buoyancy: number;
  wobblePhase: number;
  wobbleFreq: number;
  wobbleAmp: number;
  orbitBias: number;
  alpha: number;
  tint: 'glow' | 'col1' | 'col2' | 'white';
  isMote: boolean;
  depth: number;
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
  durationMs = 5800,
  onPhaseChange,
  onComplete,
  onSkip,
}) => {
  const form = resolveMerfolkForm(look);
  const isMale = form === 'male';
  const styleDef = getMerfolkTailStyleDef(look.merfolkTailStyle);
  const styleLore = getMerfolkStyleLore(look.merfolkTailStyle);
  const col1 = look.merfolkTailCol1 || styleDef.defaultCol1;
  const col2 = look.merfolkTailCol2 || styleDef.defaultCol2;
  const glow = look.merfolkGlowCol || styleDef.defaultGlow;
  const titleLabel = isMale ? 'Merman Transformation' : 'Mermaid Transformation';
  const chantLine = isMale
    ? 'Abyssal Sovereign — Rise!'
    : 'Pearl Tide — Awaken!';

  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<MerfolkPhase>('bubbles');
  const [subBeat, setSubBeat] = useState<TransformSubBeat>('awaken');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const lastSubBeatRef = useRef<TransformSubBeat | null>(null);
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

    const particles: BubbleParticle[] = [];
    const tintOrder: BubbleParticle['tint'][] = ['glow', 'col1', 'col2', 'white'];
    const bubbleCount = width < 640 ? 78 : 118;
    const moteCount = width < 640 ? 28 : 44;

    const spawnParticle = (isMote: boolean, initial: boolean, index: number): BubbleParticle => {
      const depth = 0.45 + Math.random() * 0.85;
      const baseR = isMote ? 1.8 + Math.random() * 2.8 : (4 + Math.random() * 14) * depth;
      const angle = Math.random() * Math.PI * 2;
      const spread = initial ? (0.14 + Math.random() * 0.56) * Math.max(width, height) : 0;
      return {
        x: initial ? cx() + Math.cos(angle) * spread : Math.random() * width,
        y: initial ? cy() + Math.sin(angle) * spread * 0.78 : height + 20 + Math.random() * 80,
        vx: (Math.random() - 0.5) * 40,
        vy: initial ? -(30 + Math.random() * 90) * depth : -(85 + Math.random() * 150) * depth,
        r: baseR,
        baseR,
        buoyancy: (isMote ? 35 : 95 + Math.random() * 125) * depth,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleFreq: 2.0 + Math.random() * 3.4,
        wobbleAmp: 22 + Math.random() * 58,
        orbitBias: 0.72 + Math.random() * 0.65,
        alpha: isMote ? 0.55 + Math.random() * 0.4 : 0.45 + Math.random() * 0.48,
        tint: tintOrder[index % tintOrder.length],
        isMote,
        depth,
      };
    };

    for (let i = 0; i < bubbleCount; i++) particles.push(spawnParticle(false, true, i));
    for (let i = 0; i < moteCount; i++) particles.push(spawnParticle(true, true, i + 1));

    const speedLines = Array.from({ length: isMale ? 44 : 34 }, (_, i) => ({
      angle: (i / (isMale ? 44 : 34)) * Math.PI * 2,
      innerFrac: 0.36 + (i % 5) * 0.045,
      thick: isMale ? 1.6 + (i % 3) * 1.4 : 1.2 + (i % 3) * 1.6,
      speed: 0.7 + (i % 4) * 0.32,
    }));

    const ripples: RippleRing[] = [];
    let tailBurstFired = false;

    const pushRipple = (maxR: number, color: string, lineWidth: number, alpha = 0.76) => {
      ripples.push({ radius: 18, maxRadius: maxR, alpha, lineWidth, color });
    };

    const start = performance.now();
    let prevTime = start;
    let raf = 0;

    try {
      audio.setUnderwaterAudio(true, Math.max(1.2, (durationMs / 1000) * 0.72));
    } catch {
      // ignore audio unavailability
    }

    const colorForTint = (tint: BubbleParticle['tint'], a: number) => {
      if (tint === 'glow') return hexToRgba(glow, a);
      if (tint === 'col1') return hexToRgba(col1, a);
      if (tint === 'col2') return hexToRgba(col2, a);
      return `rgba(255,255,255,${a})`;
    };

    const tick = (now: number) => {
      if (finishedRef.current) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const elapsedSec = (now - start) / 1000;
      const p = Math.min(1, Math.max(0, (now - start) / durationMs));
      const nextPhase = getMerfolkPhaseFromProgress(p);
      const ev = evaluateMerfolkTransform(p, form);

      setProgress(p);
      setPhase(nextPhase);
      if (ev.subBeat !== lastSubBeatRef.current) {
        lastSubBeatRef.current = ev.subBeat;
        setSubBeat(ev.subBeat);
        try {
          audio.playAnimeTransformBeat('merfolk', form, ev.subBeat);
        } catch {
          // ignore
        }
        if (ev.subBeat === 'awaken') {
          pushRipple(minDim() * 0.58, glow, 3.2, 0.7);
        } else if (ev.subBeat === 'eyes') {
          pushRipple(minDim() * 0.44, col1, 2.8, 0.65);
        } else if (ev.subBeat === 'lower') {
          pushRipple(minDim() * 0.64, glow, 3.4, 0.76);
          pushRipple(minDim() * 0.42, col2, 2.2, 0.58);
        } else if (ev.subBeat === 'body') {
          pushRipple(minDim() * 0.58, glow, 3.8, 0.8);
        } else if (ev.subBeat === 'hair') {
          pushRipple(minDim() * 0.48, '#ffffff', 3.4, 0.78);
        } else if (ev.subBeat === 'burst') {
          pushRipple(minDim() * 0.96, '#ffffff', 5.6, 0.94);
          pushRipple(minDim() * 0.78, glow, 4.4, 0.88);
          pushRipple(minDim() * 0.58, col1, 3.4, 0.78);
        }
      }
      onPhaseRef.current?.(nextPhase, p);

      const centerX = cx();
      const centerY = cy();
      const targetRingR = minDim() * (ev.subBeat === 'body' ? 0.2 : ev.subBeat === 'lower' ? 0.28 : 0.34);
      const swirlStrength =
        ev.subBeat === 'awaken'
          ? 280
          : ev.subBeat === 'eyes'
          ? 440
          : ev.subBeat === 'lower'
          ? 920
          : ev.subBeat === 'body'
          ? 1520
          : ev.subBeat === 'hair'
          ? 980
          : ev.subBeat === 'burst'
          ? 700
          : 260;
      const radialPull =
        ev.subBeat === 'awaken'
          ? 0.4
          : ev.subBeat === 'eyes'
          ? 1.5
          : ev.subBeat === 'lower'
          ? 2.8
          : ev.subBeat === 'body'
          ? 4.8
          : ev.subBeat === 'hair'
          ? 3.2
          : ev.subBeat === 'burst'
          ? -1.4
          : -0.3;

      if (ev.subBeat === 'burst' && !tailBurstFired) {
        tailBurstFired = true;
        for (const pt of particles) {
          const dx = pt.x - centerX;
          const dy = pt.y - centerY;
          const dist = Math.max(12, Math.hypot(dx, dy));
          const nx = dx / dist;
          const ny = dy / dist;
          const impulse = (pt.isMote ? 600 : 460 + Math.random() * 260) * pt.depth;
          pt.vx += nx * impulse - ny * 180;
          pt.vy += ny * impulse + nx * 180;
          if (!pt.isMote) pt.r = pt.baseR * 1.4;
        }
      }

      const drag = Math.exp(-(ev.subBeat === 'body' ? 2.15 : 1.55) * dt);

      if (ctx) {
        ctx.clearRect(0, 0, width, height);

        // Anime radial water/energy speed-lines on peak beats (center clear!)
        const speedStrength =
          ev.subBeat === 'burst'
            ? 0.88 * (1 - (p - 0.695) / 0.16)
            : ev.subBeat === 'body'
            ? 0.56
            : ev.subBeat === 'hair'
            ? 0.42
            : 0;
        if (speedStrength > 0.02) {
          const maxR = Math.hypot(width, height) * 0.65;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < speedLines.length; i++) {
            const ln = speedLines[i];
            const ang = ln.angle + elapsedSec * (isMale ? -0.58 : 0.34) * ln.speed;
            const pulse = 0.55 + 0.45 * Math.sin(elapsedSec * 16 * ln.speed + i * 2.0);
            const r0 = maxR * (ln.innerFrac - speedStrength * 0.05);
            const r1 = maxR * 1.1;
            const px = -Math.sin(ang) * ln.thick * 2.2 * pulse;
            const py = Math.cos(ang) * ln.thick * 2.2 * pulse;
            ctx.fillStyle = i % 3 === 0 ? '#ffffff' : glow;
            ctx.globalAlpha = speedStrength * 0.44 * pulse;
            ctx.beginPath();
            ctx.moveTo(centerX + Math.cos(ang) * r0, centerY + Math.sin(ang) * r0);
            ctx.lineTo(centerX + Math.cos(ang) * r1 + px, centerY + Math.sin(ang) * r1 + py);
            ctx.lineTo(centerX + Math.cos(ang) * r1 - px, centerY + Math.sin(ang) * r1 - py);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Expanding caustic ripple rings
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

        const fadeOut = p > 0.91 ? Math.max(0, (1 - p) / 0.09) : 1;
        const fadeIn = p < 0.06 ? p / 0.06 : 1;
        const globalAlpha = fadeIn * (0.28 + 0.72 * fadeOut);

        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          const dx = pt.x - centerX;
          const dy = pt.y - centerY;
          const dist = Math.max(24, Math.hypot(dx, dy));
          const rx = dx / dist;
          const ry = dy / dist;
          const tx = isMale ? ry : -ry;
          const ty = isMale ? -rx : rx;

          const falloff = Math.min(1.5, 220 / (dist + 60));
          const swirlForce = swirlStrength * falloff * pt.orbitBias;
          pt.vx += tx * swirlForce * dt;
          pt.vy += ty * swirlForce * dt;

          const desiredR = targetRingR * pt.orbitBias;
          const radialDelta = dist - desiredR;
          pt.vx -= rx * radialDelta * radialPull * dt;
          pt.vy -= ry * radialDelta * radialPull * dt;
          pt.vy -= pt.buoyancy * dt;
          pt.vx += Math.sin(elapsedSec * pt.wobbleFreq + pt.wobblePhase) * pt.wobbleAmp * dt;

          pt.vx *= drag;
          pt.vy *= drag;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.r += (pt.baseR - pt.r) * Math.min(1, dt * 4.5);

          if (p < 0.76) {
            if (pt.y < -40) {
              pt.y = height + 24;
              pt.x = Math.random() * width;
            }
            if (pt.x < -50) pt.x = width + 36;
            if (pt.x > width + 50) pt.x = -36;
          }

          const a = pt.alpha * globalAlpha;
          if (a <= 0.02) continue;

          if (pt.isMote) {
            ctx.fillStyle = colorForTint(pt.tint, a * 0.92);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
            ctx.fill();
            continue;
          }

          const speed = Math.hypot(pt.vx, pt.vy);
          const stretch = Math.min(1.28, 1 + speed / 1450);
          const squash = 1 / Math.sqrt(stretch);
          const moveAng = Math.atan2(pt.vy, pt.vx);

          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(moveAng);
          ctx.scale(stretch, squash);

          const bGrad = ctx.createRadialGradient(-pt.r * 0.32, -pt.r * 0.34, pt.r * 0.08, 0, 0, pt.r);
          bGrad.addColorStop(0, `rgba(255,255,255,${Math.min(0.9, a * 0.95)})`);
          bGrad.addColorStop(0.28, colorForTint(pt.tint, a * 0.34));
          bGrad.addColorStop(0.76, colorForTint(pt.tint === 'white' ? 'glow' : pt.tint, a * 0.16));
          bGrad.addColorStop(1, colorForTint('glow', a * 0.42));
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(0, 0, pt.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(255,255,255,${a * 0.62})`;
          ctx.lineWidth = Math.max(0.85, pt.r * 0.085);
          ctx.stroke();
          ctx.fillStyle = `rgba(255,255,255,${Math.min(0.95, a * 0.95)})`;
          ctx.beginPath();
          ctx.ellipse(-pt.r * 0.33, -pt.r * 0.33, pt.r * 0.24, pt.r * 0.13, -0.65, 0, Math.PI * 2);
          ctx.fill();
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
  }, [col1, col2, durationMs, form, glow, isMale]);

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onSkip();
  };

  const ev = evaluateMerfolkTransform(progress, form);
  const subLabel = isMale ? MALE_SUB_LABELS[subBeat] : FEMALE_SUB_LABELS[subBeat];
  const flashAlpha = Math.min(0.66, ev.cutFlash * 0.6);
  const sigilOpacity = subBeat === 'body' || subBeat === 'hair' ? 0.46 : subBeat === 'burst' ? 0.32 : 0;
  const titleVisible = progress >= 0.05 && progress <= 0.97;
  const showLetterbox = progress > 0.02 && progress < 0.96;

  return (
    <div
      className="fixed inset-0 z-[120] pointer-events-none overflow-hidden select-none"
      aria-live="polite"
      style={{
        background: `radial-gradient(circle at 50% 48%, transparent 40%, ${col1}32 78%, #07213e7a 100%)`,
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

      {/* Macro Pearl Focus Ring / Abyssal Crest */}
      {subBeat === 'eyes' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className={`w-[68vmin] h-[68vmin] ${isMale ? 'rotate-45 rounded-xl' : 'rounded-full'} border-2`}
            style={{
              borderColor: glow,
              boxShadow: `0 0 38px ${glow}99, inset 0 0 28px ${col1}55`,
              transform: `scale(${1.2 - ((progress - 0.11) / 0.12) * 0.22}) ${isMale ? 'rotate(45deg)' : ''}`,
              opacity: Math.sin(((progress - 0.11) / 0.12) * Math.PI) * 0.78,
            }}
          />
        </div>
      )}

      {/* Whirlpool Compass / Trident Crest Sigil */}
      {sigilOpacity > 0.01 && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ opacity: sigilOpacity }}>
          <svg
            viewBox="0 0 320 320"
            className="w-[80vmin] h-[80vmin]"
            style={{
              transform: `rotate(${progress * (isMale ? -520 : 420)}deg) scale(${0.86 + (phase === 'tail' ? 0.26 : 0)})`,
              filter: `drop-shadow(0 0 18px ${glow})`,
            }}
          >
            <circle cx="160" cy="160" r="142" fill="none" stroke={glow} strokeWidth="3.2" strokeDasharray={isMale ? '22 8' : '14 10'} />
            <circle cx="160" cy="160" r="110" fill="none" stroke={col1} strokeWidth="2.5" opacity="0.9" />
            <circle cx="160" cy="160" r="78" fill="none" stroke={col2} strokeWidth="2" strokeDasharray="8 6" opacity="0.82" />
            {Array.from({ length: isMale ? 12 : 8 }, (_, idx) => {
              const a = (idx / (isMale ? 12 : 8)) * Math.PI * 2;
              return (
                <line
                  key={idx}
                  x1={160 + Math.cos(a) * 44}
                  y1={160 + Math.sin(a) * 44}
                  x2={160 + Math.cos(a) * 140}
                  y2={160 + Math.sin(a) * 140}
                  stroke={idx % 2 === 0 ? glow : '#ffffff'}
                  strokeWidth={idx % 2 === 0 ? '2.5' : '1.4'}
                  opacity="0.78"
                />
              );
            })}
            {isMale && (
              <polygon
                points="160,22 276,220 44,220"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.72"
                strokeWidth="2.2"
              />
            )}
          </svg>
        </div>
      )}

      {/* Full-viewport Canvas 2D Swirling Bubbles, Speed-Lines & Caustic Ripples */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Dramatic Cut-Flash Bloom */}
      {flashAlpha > 0.01 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: flashAlpha,
            background: `radial-gradient(circle at 50% 50%, #ffffff 0%, ${glow}cc 38%, ${col1}66 72%, transparent 100%)`,
          }}
        />
      )}

      {/* Top Anime Title & Chant Banner */}
      {titleVisible && (
        <div className="absolute top-[max(1.25rem,env(safe-area-inset-top))] sm:top-9 left-1/2 -translate-x-1/2 flex flex-col items-center justify-center text-center px-4 w-full max-w-xl gap-1">
          <div
            className="text-[10px] sm:text-xs font-black uppercase tracking-[0.26em] px-3.5 py-0.5 rounded border text-white"
            style={{
              backgroundColor: isMale ? 'rgba(4, 22, 46, 0.86)' : 'rgba(6, 26, 48, 0.8)',
              borderColor: glow,
              boxShadow: `0 0 16px ${glow}66`,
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
