/**
 * Canvas 2D themed particle systems (18 distinct particle renderers),
 * custom frame overlays, and transition flash wipes for Wing & Merfolk transformations.
 */

import { FlashStyleKind, LetterboxStyleKind, OverlayParticleKind } from '../game/transformProfiles';

export interface ThemeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  alpha: number;
  tint: 0 | 1 | 2;
}

export function createThemeParticles(
  kind: OverlayParticleKind,
  width: number,
  height: number,
  count: number
): ThemeParticle[] {
  const arr: ThemeParticle[] = [];
  for (let i = 0; i < count; i++) {
    const upward =
      kind === 'embers' ||
      kind === 'flames' ||
      kind === 'pearls' ||
      kind === 'dew' ||
      kind === 'abyss_orbs';
    const falling = kind === 'feathers' || kind === 'petals' || kind === 'leaves';
    const horizontal = kind === 'bats' || kind === 'clouds' || kind === 'slash_waves';

    let vx = (Math.random() - 0.5) * 45;
    let vy = upward
      ? -(60 + Math.random() * 140)
      : falling
      ? 36 + Math.random() * 68
      : (Math.random() - 0.5) * 35;

    if (kind === 'bats') {
      vx = (Math.random() > 0.5 ? 1 : -1) * (160 + Math.random() * 180);
      vy = (Math.random() - 0.5) * 90;
    } else if (kind === 'slash_waves') {
      vx = 420 + Math.random() * 340;
      vy = -120 + (Math.random() - 0.5) * 60;
    } else if (kind === 'clouds') {
      vx = (Math.random() > 0.5 ? 1 : -1) * (18 + Math.random() * 28);
      vy = (Math.random() - 0.5) * 8;
    } else if (kind === 'butterflies') {
      vx = (Math.random() - 0.5) * 95;
      vy = -(25 + Math.random() * 48);
    } else if (kind === 'hexes' || kind === 'crystals' || kind === 'stars' || kind === 'crowns') {
      vx = (Math.random() - 0.5) * 24;
      vy = (Math.random() - 0.5) * 24;
    }

    const baseSize =
      kind === 'clouds'
        ? 34 + Math.random() * 42
        : kind === 'slash_waves'
        ? 48 + Math.random() * 64
        : kind === 'bats' || kind === 'butterflies' || kind === 'feathers'
        ? 11 + Math.random() * 11
        : kind === 'hexes'
        ? 12 + Math.random() * 18
        : kind === 'petals' || kind === 'leaves' || kind === 'coral'
        ? 7 + Math.random() * 8
        : 4 + Math.random() * 7;

    // Keep edges fuller so hero in the center remains crisp and unobstructed!
    let x = Math.random() * width;
    let y = Math.random() * height;
    if (!horizontal && i % 3 !== 0) {
      x = Math.random() < 0.5 ? Math.random() * width * 0.34 : width * (0.66 + Math.random() * 0.34);
    }
    if (kind === 'clouds') {
      y = Math.random() < 0.5 ? height * (0.04 + Math.random() * 0.22) : height * (0.76 + Math.random() * 0.22);
    }

    arr.push({
      x,
      y,
      vx,
      vy,
      size: baseSize,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.8,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.45 + Math.random() * 0.48,
      tint: (i % 3) as 0 | 1 | 2,
    });
  }
  return arr;
}

export function stepAndDrawThemeParticles(
  ctx: CanvasRenderingContext2D,
  particles: ThemeParticle[],
  kind: OverlayParticleKind,
  dt: number,
  elapsed: number,
  width: number,
  height: number,
  col1: string,
  col2: string,
  glow: string,
  intensity: number
) {
  if (intensity <= 0.01) return;
  const cols = [glow, col1, col2];

  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    const color = i % 4 === 0 ? '#ffffff' : cols[pt.tint];

    // Update motion
    if (kind === 'petals' || kind === 'feathers' || kind === 'leaves') {
      pt.x += (pt.vx + Math.sin(elapsed * 2.2 + pt.phase) * (kind === 'leaves' ? 54 : 38)) * dt;
      pt.y += pt.vy * dt;
      pt.rot += (pt.rotSpeed + Math.sin(elapsed * 3 + pt.phase) * 0.8) * dt;
    } else if (kind === 'butterflies') {
      pt.x += (pt.vx + Math.sin(elapsed * 3.2 + pt.phase) * 48) * dt;
      pt.y += (pt.vy + Math.cos(elapsed * 2.6 + pt.phase) * 28) * dt;
    } else if (kind === 'embers' || kind === 'flames') {
      pt.x += Math.sin(elapsed * 5.2 + pt.phase) * 28 * dt;
      pt.y += pt.vy * (1.2 + intensity * 0.6) * dt;
    } else if (kind === 'slash_waves') {
      pt.x += pt.vx * (1 + intensity * 0.45) * dt;
      pt.y += pt.vy * dt;
    } else if (kind === 'moth_dust') {
      pt.x += (Math.sin(elapsed * 1.1 + pt.phase) * 26) * dt;
      pt.y += (Math.cos(elapsed * 0.9 + pt.phase) * 18) * dt;
    } else {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.rotSpeed * dt;
    }

    // Wrap bounds
    if (pt.x < -80) pt.x = width + 70;
    if (pt.x > width + 80) pt.x = -70;
    if (pt.y < -80) pt.y = height + 70;
    if (pt.y > height + 80) pt.y = -70;

    // Fade gently right near center face so character always stays legible
    const dx = (pt.x - width * 0.5) / Math.max(1, width * 0.24);
    const dy = (pt.y - height * 0.48) / Math.max(1, height * 0.28);
    const centerKeep = Math.min(1, Math.max(0.24, Math.hypot(dx, dy) - 0.15));
    const a = pt.alpha * intensity * centerKeep;
    if (a <= 0.02) continue;

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    switch (kind) {
      case 'feathers': {
        ctx.rotate(pt.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 0.26, pt.size, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(0, pt.size);
        ctx.stroke();
        break;
      }
      case 'petals':
      case 'coral': {
        ctx.rotate(pt.rot);
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.quadraticCurveTo(pt.size * 0.9, -pt.size * 0.1, 0, pt.size);
        ctx.quadraticCurveTo(-pt.size * 0.9, -pt.size * 0.1, 0, -pt.size);
        ctx.fill();
        break;
      }
      case 'leaves': {
        ctx.rotate(pt.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 0.36, pt.size * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'butterflies': {
        const flap = 0.25 + 0.75 * Math.abs(Math.sin(elapsed * 11 + pt.phase));
        ctx.rotate(Math.atan2(pt.vy, pt.vx) + Math.PI * 0.5);
        ctx.beginPath();
        ctx.ellipse(-pt.size * 0.55 * flap, -pt.size * 0.15, pt.size * 0.65 * flap, pt.size * 0.42, -0.35, 0, Math.PI * 2);
        ctx.ellipse(pt.size * 0.55 * flap, -pt.size * 0.15, pt.size * 0.65 * flap, pt.size * 0.42, 0.35, 0, Math.PI * 2);
        ctx.ellipse(-pt.size * 0.35 * flap, pt.size * 0.38, pt.size * 0.38 * flap, pt.size * 0.32, 0.3, 0, Math.PI * 2);
        ctx.ellipse(pt.size * 0.35 * flap, pt.size * 0.38, pt.size * 0.38 * flap, pt.size * 0.32, -0.3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'bats': {
        const flap = Math.sin(elapsed * 14 + pt.phase) * pt.size * 0.45;
        ctx.fillStyle = i % 3 === 0 ? col1 : '#14051f';
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -pt.size * 0.25);
        ctx.quadraticCurveTo(-pt.size * 0.85, -pt.size * 0.9 + flap, -pt.size * 1.45, flap);
        ctx.quadraticCurveTo(-pt.size * 0.7, pt.size * 0.35, -pt.size * 0.25, pt.size * 0.15);
        ctx.lineTo(0, pt.size * 0.45);
        ctx.lineTo(pt.size * 0.25, pt.size * 0.15);
        ctx.quadraticCurveTo(pt.size * 0.7, pt.size * 0.35, pt.size * 1.45, flap);
        ctx.quadraticCurveTo(pt.size * 0.85, -pt.size * 0.9 + flap, 0, -pt.size * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'embers':
      case 'flames': {
        const flick = 0.8 + 0.35 * Math.sin(elapsed * 16 + pt.phase);
        ctx.beginPath();
        ctx.moveTo(0, -pt.size * 1.9 * flick);
        ctx.quadraticCurveTo(pt.size * 0.9, 0, 0, pt.size * 0.8);
        ctx.quadraticCurveTo(-pt.size * 0.9, 0, 0, -pt.size * 1.9 * flick);
        ctx.fill();
        break;
      }
      case 'hexes': {
        ctx.rotate(Math.round(pt.rot * 2) / 2);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ha = (k / 6) * Math.PI * 2;
          const hx = Math.cos(ha) * pt.size;
          const hy = Math.sin(ha) * pt.size;
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
        if (i % 4 === 0) {
          ctx.globalAlpha = a * 0.28;
          ctx.fill();
        }
        break;
      }
      case 'crystals': {
        ctx.rotate(pt.rot);
        ctx.beginPath();
        ctx.moveTo(0, -pt.size * 1.4);
        ctx.lineTo(pt.size * 0.72, 0);
        ctx.lineTo(0, pt.size * 1.4);
        ctx.lineTo(-pt.size * 0.72, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
        break;
      }
      case 'stars':
      case 'crowns': {
        const tw = 0.65 + 0.45 * Math.sin(elapsed * 6 + pt.phase);
        const s = pt.size * tw;
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.5);
        ctx.lineTo(s * 0.28, -s * 0.28);
        ctx.lineTo(s * 1.5, 0);
        ctx.lineTo(s * 0.28, s * 0.28);
        ctx.lineTo(0, s * 1.5);
        ctx.lineTo(-s * 0.28, s * 0.28);
        ctx.lineTo(-s * 1.5, 0);
        ctx.lineTo(-s * 0.28, -s * 0.28);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'clouds': {
        ctx.globalAlpha = a * 0.34;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-pt.size * 0.42, 0, pt.size * 0.45, 0, Math.PI * 2);
        ctx.arc(0, -pt.size * 0.18, pt.size * 0.56, 0, Math.PI * 2);
        ctx.arc(pt.size * 0.45, 0, pt.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'slash_waves': {
        ctx.rotate(-0.28);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-pt.size, 0);
        ctx.lineTo(pt.size, 0);
        ctx.stroke();
        break;
      }
      case 'abyss_orbs': {
        const pulse = 0.75 + 0.3 * Math.sin(elapsed * 4 + pt.phase);
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = a * 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * pulse * 2.1, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'pearls':
      case 'dew':
      case 'moth_dust':
      default: {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(-pt.size * 0.32, -pt.size * 0.32, pt.size * 0.28, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }
}

export function getFlashOverlayStyle(
  flashStyle: FlashStyleKind,
  alpha: number,
  col1: string,
  col2: string,
  glow: string
): { background: string; opacity: number } {
  switch (flashStyle) {
    case 'ember_sweep':
      return {
        opacity: alpha,
        background: `linear-gradient(0deg, ${glow} 0%, ${col1}cc 36%, transparent 82%)`,
      };
    case 'glitch_scan':
      return {
        opacity: alpha * 0.9,
        background: `repeating-linear-gradient(0deg, ${glow}cc 0px, ${glow}cc 4px, transparent 4px, transparent 14px, ${col2}88 14px, ${col2}88 16px, transparent 16px, transparent 28px)`,
      };
    case 'moon_blink':
      return {
        opacity: alpha * 0.85,
        background: `radial-gradient(circle at 50% 48%, transparent 18%, ${glow}aa 48%, #040814 96%)`,
      };
    case 'petal_wipe':
      return {
        opacity: alpha * 0.88,
        background: `linear-gradient(125deg, #ffffff 0%, ${col1}dd 32%, ${glow}66 64%, transparent 100%)`,
      };
    case 'water_curtain':
      return {
        opacity: alpha * 0.85,
        background: `linear-gradient(180deg, ${glow}ee 0%, ${col1}aa 42%, transparent 88%)`,
      };
    case 'prism_split':
      return {
        opacity: alpha * 0.92,
        background: `linear-gradient(135deg, ${col1}cc 0%, #ffffff 48%, ${col2}cc 100%)`,
      };
    case 'gold_bloom':
      return {
        opacity: alpha * 0.9,
        background: `radial-gradient(circle at 50% 24%, #ffffff 0%, ${glow}cc 38%, transparent 80%)`,
      };
    default:
      return {
        opacity: alpha,
        background: `radial-gradient(circle at 50% 48%, #ffffff 0%, ${glow} 44%, ${col1}00 78%)`,
      };
  }
}

export function getLetterboxBorderRadius(style: LetterboxStyleKind): {
  topBar: string;
  bottomBar: string;
  showBars: boolean;
} {
  switch (style) {
    case 'soft_vignette':
      return { topBar: '0', bottomBar: '0', showBars: false };
    case 'angled_cyber':
      return { topBar: 'polygon(0 0, 100% 0, 100% 62%, 82% 100%, 18% 100%, 0 62%)', bottomBar: 'polygon(18% 0, 82% 0, 100% 38%, 100% 100%, 0 100%, 0 38%)', showBars: true };
    case 'cathedral_arch':
      return { topBar: 'ellipse(72% 100% at 50% 0%)', bottomBar: 'none', showBars: true };
    case 'gothic_frame':
      return { topBar: 'polygon(0 0, 100% 0, 100% 70%, 50% 100%, 0 70%)', bottomBar: 'polygon(50% 0, 100% 30%, 100% 100%, 0 100%, 0 30%)', showBars: true };
    case 'wave_edge':
      return { topBar: 'ellipse(85% 95% at 50% 0%)', bottomBar: 'ellipse(85% 95% at 50% 100%)', showBars: true };
    default:
      return { topBar: 'none', bottomBar: 'none', showBars: true };
  }
}
