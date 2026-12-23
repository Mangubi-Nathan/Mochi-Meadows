import React, { useEffect, useRef, useState } from 'react';
import { PlayerLook } from '../game/engine';
import { getMerfolkTailStyleDef, resolveMerfolkForm } from '../game/constants';
import { getMerfolkStyleLore } from '../game/transformationLore';
import { audio } from '../game/audio';
import { getMerfolkPhaseFromProgress } from '../game/transformSequence';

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
  currents: 'Tail Forging',
  spin: 'Whirlpool & Armor',
  tail: 'Fluke Awakens!',
  pose: 'Dive Deep',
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
  life: number;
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
  durationMs = 3450,
  onPhaseChange,
  onComplete,
  onSkip,
}) => {
  const form = resolveMerfolkForm(look);
  const styleDef = getMerfolkTailStyleDef(look.merfolkTailStyle);
  const styleLore = getMerfolkStyleLore(look.merfolkTailStyle);
  const col1 = look.merfolkTailCol1 || styleDef.defaultCol1;
  const col2 = look.merfolkTailCol2 || styleDef.defaultCol2;
  const glow = look.merfolkGlowCol || styleDef.defaultGlow;
  const titleLabel = form === 'male' ? 'Merman Transformation' : 'Mermaid Transformation';

  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<MerfolkPhase>('bubbles');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const lastPhaseRef = useRef<MerfolkPhase | null>(null);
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

    // Seed physically rich swirling bubbles + shimmering caustic motes
    const particles: BubbleParticle[] = [];
    const tintOrder: BubbleParticle['tint'][] = ['glow', 'col1', 'col2', 'white'];
    const bubbleCount = width < 640 ? 78 : 118;
    const moteCount = width < 640 ? 24 : 38;

    const spawnParticle = (isMote: boolean, initial: boolean, index: number): BubbleParticle => {
      const depth = 0.45 + Math.random() * 0.85;
      const baseR = isMote ? 1.6 + Math.random() * 2.8 : (4 + Math.random() * 14) * depth;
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
        life: 0,
      };
    };

    for (let i = 0; i < bubbleCount; i++) particles.push(spawnParticle(false, true, i));
    for (let i = 0; i < moteCount; i++) particles.push(spawnParticle(true, true, i + 1));

    const ripples: RippleRing[] = [];
    let tailBurstFired = false;

    const pushRipple = (maxR: number, color: string, lineWidth: number, alpha = 0.72) => {
      ripples.push({ radius: 18, maxRadius: maxR, alpha, lineWidth, color });
    };

    const start = performance.now();
    let prevTime = start;
    let raf = 0;

    // Gentle audio submerge begins smoothly as the transformation overlay opens
    try {
      audio.setUnderwaterAudio(true, Math.max(1.2, durationMs / 1000 * 0.72));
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

      setProgress(p);
      if (nextPhase !== lastPhaseRef.current) {
        lastPhaseRef.current = nextPhase;
        setPhase(nextPhase);
        try {
          audio.playMerfolkBeat(nextPhase);
        } catch {
          // ignore
        }
        if (nextPhase === 'bubbles') {
          pushRipple(minDim() * 0.56, glow, 3.2, 0.65);
        } else if (nextPhase === 'closeup') {
          pushRipple(minDim() * 0.44, col1, 2.8, 0.6);
        } else if (nextPhase === 'currents') {
          pushRipple(minDim() * 0.62, glow, 3.4, 0.72);
          pushRipple(minDim() * 0.42, col2, 2.2, 0.58);
        } else if (nextPhase === 'spin') {
          pushRipple(minDim() * 0.54, glow, 3.6, 0.76);
        } else if (nextPhase === 'tail') {
          pushRipple(minDim() * 0.92, '#ffffff', 5.2, 0.9);
          pushRipple(minDim() * 0.74, glow, 4.0, 0.85);
          pushRipple(minDim() * 0.56, col1, 3.2, 0.76);
        }
      }
      onPhaseRef.current?.(nextPhase, p);

      // Update swirling vortex particle physics
      const centerX = cx();
      const centerY = cy();
      const targetRingR = minDim() * (nextPhase === 'spin' ? 0.21 : nextPhase === 'currents' ? 0.28 : 0.34);

      const swirlStrength =
        nextPhase === 'bubbles'
          ? 240
          : nextPhase === 'closeup'
          ? 420
          : nextPhase === 'currents'
          ? 880
          : nextPhase === 'spin'
          ? 1420
          : nextPhase === 'tail'
          ? 640
          : 260;

      const radialPull =
        nextPhase === 'bubbles'
          ? 0.4
          : nextPhase === 'closeup'
          ? 1.5
          : nextPhase === 'currents'
          ? 2.8
          : nextPhase === 'spin'
          ? 4.6
          : nextPhase === 'tail'
          ? -1.2
          : -0.3;

      if (nextPhase === 'tail' && !tailBurstFired) {
        tailBurstFired = true;
        for (const pt of particles) {
          const dx = pt.x - centerX;
          const dy = pt.y - centerY;
          const dist = Math.max(12, Math.hypot(dx, dy));
          const nx = dx / dist;
          const ny = dy / dist;
          const impulse = (pt.isMote ? 560 : 420 + Math.random() * 260) * pt.depth;
          pt.vx += nx * impulse - ny * 180;
          pt.vy += ny * impulse + nx * 180;
          if (!pt.isMote) {
            pt.r = pt.baseR * 1.38;
          }
        }
      }

      const drag = Math.exp(-(nextPhase === 'spin' ? 2.1 : 1.55) * dt);

      if (ctx) {
        ctx.clearRect(0, 0, width, height);

        // Soft caustic glow halo orbiting center
        const haloR = minDim() * (0.28 + Math.sin(elapsedSec * 2.8) * 0.03 + (nextPhase === 'tail' ? 0.14 : 0));
        const haloGrad = ctx.createRadialGradient(centerX, centerY, haloR * 0.08, centerX, centerY, haloR);
        haloGrad.addColorStop(0, hexToRgba(glow, nextPhase === 'spin' || nextPhase === 'tail' ? 0.28 : 0.14));
        haloGrad.addColorStop(0.55, hexToRgba(col1, 0.12));
        haloGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(centerX, centerY, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Expanding caustic ripple rings
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.radius += (rp.maxRadius - rp.radius) * Math.min(1, dt * 4.4) + 85 * dt;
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

        // Integrate & draw bubbles + caustic stardust motes
        const fadeOut = p > 0.9 ? Math.max(0, (1 - p) / 0.1) : 1;
        const fadeIn = p < 0.06 ? p / 0.06 : 1;
        const globalAlpha = fadeIn * (0.28 + 0.72 * fadeOut);

        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          pt.life += dt;
          const dx = pt.x - centerX;
          const dy = pt.y - centerY;
          const dist = Math.max(24, Math.hypot(dx, dy));
          const rx = dx / dist;
          const ry = dy / dist;
          // Tangential swirl unit vector (counter-clockwise whirlpool)
          const tx = -ry;
          const ty = rx;

          const falloff = Math.min(1.5, 220 / (dist + 60));
          const swirlForce = swirlStrength * falloff * pt.orbitBias;
          pt.vx += tx * swirlForce * dt;
          pt.vy += ty * swirlForce * dt;

          // Pull smoothly toward orbiting ring during currents/spin, let expand on tail reveal
          const desiredR = targetRingR * pt.orbitBias;
          const radialDelta = dist - desiredR;
          pt.vx -= rx * radialDelta * radialPull * dt;
          pt.vy -= ry * radialDelta * radialPull * dt;

          // Upward buoyancy & organic sinusoidal side wobble
          pt.vy -= pt.buoyancy * dt;
          pt.vx += Math.sin(elapsedSec * pt.wobbleFreq + pt.wobblePhase) * pt.wobbleAmp * dt;

          pt.vx *= drag;
          pt.vy *= drag;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;

          // Relax post-burst bubble puff back toward base radius
          pt.r += (pt.baseR - pt.r) * Math.min(1, dt * 4.5);

          // Wrap stray bubbles gently back in from bottom/edges when not bursting out
          if (p < 0.78) {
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

          // Velocity-aligned subtle squash/stretch for fast-swirling bubbles
          const speed = Math.hypot(pt.vx, pt.vy);
          const stretch = Math.min(1.28, 1 + speed / 1450);
          const squash = 1 / Math.sqrt(stretch);
          const moveAng = Math.atan2(pt.vy, pt.vx);

          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(moveAng);
          ctx.scale(stretch, squash);

          // Glossy translucent iridescent bubble fill
          const bGrad = ctx.createRadialGradient(-pt.r * 0.32, -pt.r * 0.34, pt.r * 0.08, 0, 0, pt.r);
          bGrad.addColorStop(0, `rgba(255,255,255,${Math.min(0.9, a * 0.95)})`);
          bGrad.addColorStop(0.28, colorForTint(pt.tint, a * 0.34));
          bGrad.addColorStop(0.76, colorForTint(pt.tint === 'white' ? 'glow' : pt.tint, a * 0.16));
          bGrad.addColorStop(1, colorForTint('glow', a * 0.42));
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(0, 0, pt.r, 0, Math.PI * 2);
          ctx.fill();

          // Crisp rim
          ctx.strokeStyle = `rgba(255,255,255,${a * 0.62})`;
          ctx.lineWidth = Math.max(0.85, pt.r * 0.085);
          ctx.stroke();

          // Specular crescent highlight + secondary micro reflection dot
          ctx.fillStyle = `rgba(255,255,255,${Math.min(0.95, a * 0.95)})`;
          ctx.beginPath();
          ctx.ellipse(-pt.r * 0.33, -pt.r * 0.33, pt.r * 0.24, pt.r * 0.13, -0.65, 0, Math.PI * 2);
          ctx.fill();
          if (pt.r >= 7) {
            ctx.beginPath();
            ctx.arc(pt.r * 0.3, pt.r * 0.34, pt.r * 0.09, 0, Math.PI * 2);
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
  }, [col1, col2, durationMs, glow]);

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onSkip();
  };

  const curtainAlpha = phase === 'bubbles' ? Math.sin((progress / 0.14) * Math.PI) * 0.44 : 0;
  const flashAlpha =
    phase === 'tail'
      ? Math.max(0, 1 - ((progress - 0.72) / 0.17) * 1.65) * 0.42
      : phase === 'pose'
      ? Math.max(0, (1 - (progress - 0.89) / 0.11) * 0.12)
      : 0;
  const currentOpacity =
    phase === 'currents'
      ? Math.min(0.62, (progress - 0.3) / 0.08)
      : phase === 'spin'
      ? Math.max(0.18, 0.62 - ((progress - 0.56) / 0.16) * 0.44)
      : 0;
  const sigilOpacity =
    phase === 'spin' ? Math.sin(((progress - 0.56) / 0.16) * Math.PI) * 0.46 : phase === 'tail' ? 0.26 : 0;
  const titleVisible = progress >= 0.12 && progress <= 0.96;

  return (
    <div
      className="fixed inset-0 z-[120] pointer-events-none overflow-hidden select-none"
      aria-live="polite"
      style={{
        background: `radial-gradient(circle at 50% 48%, transparent 38%, ${col1}3c 78%, #07213e8c 100%)`,
      }}
    >
      {/* Beat 1: Tidal Curtain Sweep */}
      {curtainAlpha > 0.01 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: curtainAlpha,
            background: `linear-gradient(180deg, transparent 0%, ${col1}85 52%, ${col2}a8 100%)`,
          }}
        />
      )}

      {/* Beat 2: Unobstructed Pearl Iris Focus Ring */}
      {phase === 'closeup' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-[70vmin] h-[70vmin] rounded-full border-2"
            style={{
              borderColor: glow,
              boxShadow: `0 0 38px ${glow}99, inset 0 0 28px ${col1}55`,
              transform: `scale(${1.18 - ((progress - 0.14) / 0.16) * 0.2})`,
              opacity: Math.sin(((progress - 0.14) / 0.16) * Math.PI) * 0.72,
            }}
          />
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
              <stop offset="48%" stopColor={col1} stopOpacity="0.92" />
              <stop offset="100%" stopColor={glow} stopOpacity="0.24" />
            </linearGradient>
            <linearGradient id="merRibB" x1="100%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor={col2} stopOpacity="0.1" />
              <stop offset="50%" stopColor={glow} stopOpacity="0.92" />
              <stop offset="100%" stopColor={col2} stopOpacity="0.24" />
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
            style={{ transform: `rotate(${progress * 340}deg) scale(${0.86 + sigilOpacity * 0.2})` }}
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

      {/* Full-viewport Canvas 2D Swirling Bubble Physics & Caustic Ripples */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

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

      {/* Top Title & Phase label (keeps lower-center tail reveal clear) */}
      {titleVisible && (
        <div className="absolute top-[max(1rem,env(safe-area-inset-top))] sm:top-8 left-1/2 -translate-x-1/2 flex flex-col items-center justify-center text-center px-4 w-full max-w-lg gap-1">
          <div
            className="text-[10px] sm:text-xs font-black uppercase tracking-[0.24em] px-3 py-0.5 rounded-lg border text-white"
            style={{
              backgroundColor: 'rgba(6, 26, 48, 0.72)',
              borderColor: glow,
              boxShadow: `0 0 14px ${glow}55`,
            }}
          >
            {PHASE_SUBTITLES[phase]}
          </div>
          <div
            className="font-display text-xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white"
            style={{
              textShadow: `0 0 22px ${glow}, 0 4px 16px rgba(4, 24, 48, 0.9)`,
              transform: `scale(${phase === 'tail' || phase === 'pose' ? 1.05 : 1})`,
              transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {titleLabel}
          </div>
          <div
            className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-cyan-100/95"
            style={{ textShadow: '0 2px 8px rgba(4, 24, 48, 0.9)' }}
          >
            {styleDef.label} · {styleLore.originRealm}
          </div>
        </div>
      )}

      {/* Bottom Progress Bar & Skip Button */}
      <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-7 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-[min(320px,84vw)]">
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
          type="button"
          onClick={handleSkip}
          className="pointer-events-auto px-4 py-1.5 rounded-lg text-xs font-bold text-white/95 hover:text-white cursor-pointer transition-colors"
          style={{
            background: 'rgba(6, 26, 48, 0.65)',
            border: '1px solid rgba(255, 255, 255, 0.3)',
          }}
        >
          Skip Transformation
        </button>
      </div>
    </div>
  );
};
