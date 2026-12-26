/**
 * Real-time magical Spell Projectile system for Mochi Meadows 2.
 * Gives 8 spells tangible flying projectiles with unique 3D shapes,
 * flight physics (straight fan, homing, boomerang, gliding wave),
 * sparkling trails, and real world interactions along their path.
 */

import { MagicRing, Particle } from './engine';
import { spawnMagicRing, spawnPooledParticle } from './magicSurge';

export type ProjectileShapeKind =
  | 'fireball'
  | 'frost_lance'
  | 'tide_wave'
  | 'bloom_orb'
  | 'heart_lantern'
  | 'comet_star'
  | 'moon_crescent'
  | 'solar_orb';

export type ProjectileSpellKind =
  | 'ember_warmth'
  | 'frost_bridge'
  | 'tide_song'
  | 'bloom'
  | 'hush_hug'
  | 'star_sense'
  | 'moon_pull'
  | 'dawn_break';

export interface SpellProjectile {
  id: number;
  spellId: ProjectileSpellKind;
  shape: ProjectileShapeKind;
  x: number;
  y: number;
  z: number; // height above ground in px
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  radius: number; // hit radius in px
  size: number; // visual scale (1.0 = normal)
  color: string;
  glowColor: string;
  age: number;
  maxAge: number;
  trailAccum: number;
  lastTileIdx: number;
  behavior: 'straight' | 'homing' | 'boomerang' | 'glide';
  targetX?: number;
  targetY?: number;
  returning?: boolean;
  pierceLeft: number;
  bobPhase: number;
}

export interface ProjectileTickContext {
  dt: number;
  playerX: number;
  playerY: number;
  particles: Particle[];
  magicRings: MagicRing[];
  lowQuality?: boolean;
  /** Called whenever the projectile enters a new tile (for ice bridges, boulder shattering, wildflowers, melting ice) */
  onTilePass?: (proj: SpellProjectile, tx: number, ty: number) => boolean | void;
  /** Called continuously or on arrival to soothe hollows, collect items, shake trees, etc. */
  onHitCheck?: (proj: SpellProjectile) => boolean | void;
  /** Called when projectile expires or bursts on impact */
  onImpact?: (proj: SpellProjectile) => void;
  /** Optional dynamic homing target resolver */
  getHomingTarget?: (proj: SpellProjectile) => { x: number; y: number } | null;
}

let nextProjectileId = 1;
const MAX_ACTIVE_PROJECTILES = 36;

export const PROJECTILE_SPELL_IDS = new Set<string>([
  'ember_warmth',
  'warmth',
  'frost_bridge',
  'frost',
  'tide_song',
  'glide',
  'bloom',
  'hush_hug',
  'hug',
  'star_sense',
  'weave',
  'moon_pull',
  'pull',
  'dawn_break',
]);

export function isProjectileSpell(spellId: string): boolean {
  return PROJECTILE_SPELL_IDS.has(spellId);
}

function normalizeDir(dx: number, dy: number): { x: number; y: number } {
  const len = Math.hypot(dx, dy);
  if (len > 0.001) return { x: dx / len, y: dy / len };
  return { x: 0, y: 1 };
}

function rotateVec(vx: number, vy: number, angRad: number): { x: number; y: number } {
  const c = Math.cos(angRad);
  const s = Math.sin(angRad);
  return { x: vx * c - vy * s, y: vx * s + vy * c };
}

function pushProjectile(list: SpellProjectile[], proj: Omit<SpellProjectile, 'id'>) {
  if (list.length >= MAX_ACTIVE_PROJECTILES) {
    list.shift();
  }
  list.push({ ...proj, id: nextProjectileId++ });
}

/**
 * Spawn the signature projectile volley for a given spell along Mochi's facing vector.
 */
export function spawnSpellProjectiles(
  list: SpellProjectile[],
  opts: {
    spellId: string;
    originX: number;
    originY: number;
    dirX: number;
    dirY: number;
    baseZ?: number;
    accentColor?: string;
    glowColor?: string;
    targetX?: number;
    targetY?: number;
  }
): number {
  const { originX, originY } = opts;
  const dir = normalizeDir(opts.dirX, opts.dirY);
  const z0 = (opts.baseZ ?? 0) + 18;
  const sid = opts.spellId;
  const startLen = list.length;

  if (sid === 'ember_warmth' || sid === 'warmth') {
    // 3 blazing fireballs fanned forward!
    const angles = [0, -0.22, 0.22];
    const col = opts.accentColor || '#ff6b35';
    const glow = opts.glowColor || '#ffe066';
    angles.forEach((a, i) => {
      const v = rotateVec(dir.x, dir.y, a);
      const spd = i === 0 ? 345 : 310;
      pushProjectile(list, {
        spellId: 'ember_warmth',
        shape: 'fireball',
        x: originX + v.x * 16,
        y: originY + v.y * 16,
        z: z0 + (i === 0 ? 2 : 0),
        vx: v.x * spd,
        vy: v.y * spd,
        vz: 0,
        speed: spd,
        radius: 26,
        size: i === 0 ? 1.25 : 0.92,
        color: col,
        glowColor: glow,
        age: 0,
        maxAge: i === 0 ? 1.35 : 1.15,
        trailAccum: 0,
        lastTileIdx: -1,
        behavior: 'straight',
        pierceLeft: 2,
        bobPhase: i * 1.4,
      });
    });
  } else if (sid === 'frost_bridge' || sid === 'frost') {
    // Gliding crystalline frost lance that freezes water beneath its path
    const col = opts.accentColor || '#7de8ff';
    const glow = opts.glowColor || '#e8fbff';
    const spd = 290;
    pushProjectile(list, {
      spellId: 'frost_bridge',
      shape: 'frost_lance',
      x: originX + dir.x * 18,
      y: originY + dir.y * 18,
      z: z0 - 6,
      vx: dir.x * spd,
      vy: dir.y * spd,
      vz: 0,
      speed: spd,
      radius: 30,
      size: 1.32,
      color: col,
      glowColor: glow,
      age: 0,
      maxAge: 1.45,
      trailAccum: 0,
      lastTileIdx: -1,
      behavior: 'glide',
      pierceLeft: 99,
      bobPhase: 0,
    });
  } else if (sid === 'tide_song' || sid === 'glide') {
    // Sweeping center wave crest + 2 playful flanking pearl orbs
    const col = opts.accentColor || '#38bdf8';
    const glow = opts.glowColor || '#a5f3fc';
    [-0.28, 0, 0.28].forEach((a, i) => {
      const v = rotateVec(dir.x, dir.y, a);
      const isCenter = i === 1;
      const spd = isCenter ? 280 : 255;
      pushProjectile(list, {
        spellId: 'tide_song',
        shape: 'tide_wave',
        x: originX + v.x * 18,
        y: originY + v.y * 18,
        z: z0 - 2,
        vx: v.x * spd,
        vy: v.y * spd,
        vz: 0,
        speed: spd,
        radius: isCenter ? 32 : 22,
        size: isCenter ? 1.35 : 0.85,
        color: col,
        glowColor: glow,
        age: 0,
        maxAge: 1.35,
        trailAccum: 0,
        lastTileIdx: -1,
        behavior: 'glide',
        pierceLeft: 99,
        bobPhase: i * 1.1,
      });
    });
  } else if (sid === 'bloom') {
    // Graceful swirling sakura blossom orb planting permanent flowers along its arc
    const col = opts.accentColor || '#ff8cc6';
    const glow = opts.glowColor || '#ffe3f1';
    [-0.18, 0.18].forEach((a, i) => {
      const v = rotateVec(dir.x, dir.y, a);
      const spd = 250;
      pushProjectile(list, {
        spellId: 'bloom',
        shape: 'bloom_orb',
        x: originX + v.x * 16,
        y: originY + v.y * 16,
        z: z0 + 4,
        vx: v.x * spd,
        vy: v.y * spd,
        vz: 24,
        speed: spd,
        radius: 28,
        size: 1.18,
        color: col,
        glowColor: glow,
        age: 0,
        maxAge: 1.5,
        trailAccum: 0,
        lastTileIdx: -1,
        behavior: 'glide',
        pierceLeft: 99,
        bobPhase: i * Math.PI,
      });
    });
  } else if (sid === 'hush_hug' || sid === 'hug') {
    // Warm homing heart lantern that seeks nearby Hollows!
    const col = opts.accentColor || '#ff80ab';
    const glow = opts.glowColor || '#ffd9ec';
    const spd = 240;
    pushProjectile(list, {
      spellId: 'hush_hug',
      shape: 'heart_lantern',
      x: originX + dir.x * 16,
      y: originY + dir.y * 16,
      z: z0 + 8,
      vx: dir.x * spd,
      vy: dir.y * spd,
      vz: 0,
      speed: spd,
      radius: 34,
      size: 1.25,
      color: col,
      glowColor: glow,
      age: 0,
      maxAge: 2.3,
      trailAccum: 0,
      lastTileIdx: -1,
      behavior: 'homing',
      targetX: opts.targetX,
      targetY: opts.targetY,
      pierceLeft: 1,
      bobPhase: 0,
    });
  } else if (sid === 'star_sense' || sid === 'weave') {
    // Shooting-star seeker comet curving toward the nearest treasure/echo!
    const col = opts.accentColor || '#ffd23f';
    const glow = opts.glowColor || '#fff7c2';
    const spd = 330;
    pushProjectile(list, {
      spellId: 'star_sense',
      shape: 'comet_star',
      x: originX + dir.x * 16,
      y: originY + dir.y * 16,
      z: z0 + 12,
      vx: dir.x * spd,
      vy: dir.y * spd,
      vz: 0,
      speed: spd,
      radius: 28,
      size: 1.22,
      color: col,
      glowColor: glow,
      age: 0,
      maxAge: 2.1,
      trailAccum: 0,
      lastTileIdx: -1,
      behavior: 'homing',
      targetX: opts.targetX,
      targetY: opts.targetY,
      pierceLeft: 1,
      bobPhase: 0.5,
    });
  } else if (sid === 'moon_pull' || sid === 'pull') {
    // Crescent gravity boomerang orb that sweeps forward and returns to Mochi!
    const col = opts.accentColor || '#b48cff';
    const glow = opts.glowColor || '#efe5ff';
    const spd = 320;
    pushProjectile(list, {
      spellId: 'moon_pull',
      shape: 'moon_crescent',
      x: originX + dir.x * 18,
      y: originY + dir.y * 18,
      z: z0 + 6,
      vx: dir.x * spd,
      vy: dir.y * spd,
      vz: 0,
      speed: spd,
      radius: 52,
      size: 1.38,
      color: col,
      glowColor: glow,
      age: 0,
      maxAge: 1.9,
      trailAccum: 0,
      lastTileIdx: -1,
      behavior: 'boomerang',
      returning: false,
      pierceLeft: 99,
      bobPhase: 0,
    });
  } else if (sid === 'dawn_break') {
    // Radiant soaring solar flare orb
    const col = opts.accentColor || '#ffbe3b';
    const glow = opts.glowColor || '#fff5c4';
    const spd = 300;
    pushProjectile(list, {
      spellId: 'dawn_break',
      shape: 'solar_orb',
      x: originX + dir.x * 18,
      y: originY + dir.y * 18,
      z: z0 + 14,
      vx: dir.x * spd,
      vy: dir.y * spd,
      vz: 0,
      speed: spd,
      radius: 40,
      size: 1.65,
      color: col,
      glowColor: glow,
      age: 0,
      maxAge: 1.6,
      trailAccum: 0,
      lastTileIdx: -1,
      behavior: 'glide',
      pierceLeft: 99,
      bobPhase: 0,
    });
  }

  return Math.max(0, list.length - startLen);
}

/**
 * Tick all active spell projectiles (framerate-independent) and trigger trail/impact VFX.
 */
export function tickSpellProjectiles(list: SpellProjectile[], ctx: ProjectileTickContext): void {
  const { dt } = ctx;
  if (list.length === 0 || dt <= 0) return;

  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.age += dt;

    // Update steering behavior
    if (p.behavior === 'homing') {
      const target =
        ctx.getHomingTarget?.(p) ??
        (p.targetX !== undefined && p.targetY !== undefined
          ? { x: p.targetX, y: p.targetY }
          : null);
      if (target) {
        const tx = target.x - p.x;
        const ty = target.y - p.y;
        const dist = Math.hypot(tx, ty);
        if (dist > 4) {
          const desiredVx = (tx / dist) * p.speed;
          const desiredVy = (ty / dist) * p.speed;
          const steer = 1 - Math.exp(-5.5 * dt);
          p.vx += (desiredVx - p.vx) * steer;
          p.vy += (desiredVy - p.vy) * steer;
          const curLen = Math.hypot(p.vx, p.vy);
          if (curLen > 0.001) {
            p.vx = (p.vx / curLen) * p.speed;
            p.vy = (p.vy / curLen) * p.speed;
          }
        }
      }
    } else if (p.behavior === 'boomerang') {
      if (!p.returning && p.age >= p.maxAge * 0.42) {
        p.returning = true;
      }
      if (p.returning) {
        const rx = ctx.playerX - p.x;
        const ry = ctx.playerY - p.y;
        const dist = Math.hypot(rx, ry);
        if (dist < 22) {
          ctx.onImpact?.(p);
          list.splice(i, 1);
          continue;
        }
        const desiredVx = (rx / dist) * (p.speed * 1.18);
        const desiredVy = (ry / dist) * (p.speed * 1.18);
        const steer = 1 - Math.exp(-7.5 * dt);
        p.vx += (desiredVx - p.vx) * steer;
        p.vy += (desiredVy - p.vy) * steer;
      }
    }

    // Integrate motion
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z = Math.max(4, p.z + Math.sin(p.age * 7.5 + p.bobPhase) * 28 * dt + p.vz * dt);
    p.vz *= Math.exp(-3.2 * dt);

    // Emit crisp trail particles
    p.trailAccum += dt;
    const trailInterval = ctx.lowQuality ? 0.075 : 0.04;
    if (p.trailAccum >= trailInterval && ctx.particles.length < (ctx.lowQuality ? 150 : 230)) {
      p.trailAccum = 0;
      const shape =
        p.shape === 'bloom_orb'
          ? 'petal'
          : p.shape === 'frost_lance'
          ? 'crystal'
          : p.shape === 'heart_lantern'
          ? 'heart'
          : p.shape === 'fireball' || p.shape === 'comet_star'
          ? 'spark'
          : 'orb';
      spawnPooledParticle(ctx.particles, {
        x: p.x + (Math.random() - 0.5) * 8,
        y: p.y + (Math.random() - 0.5) * 8,
        vx: -p.vx * 0.14 + (Math.random() - 0.5) * 28,
        vy: -p.vy * 0.14 + (Math.random() - 0.5) * 28,
        z: p.z,
        vz: 16 + Math.random() * 24,
        az: -40,
        drag: 2.0,
        size: p.size * (0.65 + Math.random() * 0.35),
        shape,
        l: 0.42,
        maxL: 0.42,
        c: Math.random() > 0.38 ? p.glowColor : p.color,
      });
    }

    // World tile crossing callback (ice freezing, shattering boulders, planting flowers!)
    const tx = Math.floor(p.x / 32);
    const ty = Math.floor(p.y / 32);
    const tIdx = ty * 10000 + tx;
    let shouldPop = false;
    if (tIdx !== p.lastTileIdx) {
      p.lastTileIdx = tIdx;
      if (ctx.onTilePass?.(p, tx, ty)) {
        shouldPop = true;
      }
    }

    // Continuous hit check (Hollows, collectibles, flora shaking)
    if (!shouldPop && ctx.onHitCheck?.(p)) {
      p.pierceLeft -= 1;
      if (p.pierceLeft <= 0) shouldPop = true;
    }

    if (shouldPop || p.age >= p.maxAge) {
      spawnMagicRing(ctx.magicRings, {
        x: p.x,
        y: p.y,
        m: 0.58,
        r: p.shape === 'solar_orb' ? 140 : 82,
        c: p.glowColor,
      });
      ctx.onImpact?.(p);
      list.splice(i, 1);
    }
  }
}

/**
 * Draw a glowing projectile cleanly in the 2D fallback renderer.
 */
export function draw2DSpellProjectile(ctx: CanvasRenderingContext2D, p: SpellProjectile): void {
  const pulse = 1 + Math.sin(p.age * 16 + p.bobPhase) * 0.14;
  const r = 8 * p.size * pulse;
  ctx.save();
  ctx.translate(p.x, p.y - p.z * 0.45);
  ctx.fillStyle = p.color;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.glowColor;
  ctx.globalAlpha = 0.96;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
