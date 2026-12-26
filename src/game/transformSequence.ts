/**
 * Shared choreography timeline, per-variation storyboards, hero motion paths,
 * per-part materialization curves, and 3D stage cues for all 12 Wing and 6 Merfolk
 * full-3D transformation sequences.
 */

import {
  TransformHeroEmote,
  TransformShot,
  TransformVariationProfile,
  getMerfolkTransformProfile,
  getWingTransformProfile,
} from './transformProfiles';

export type WingTransformPhase = 'spark' | 'closeup' | 'ribbons' | 'spin' | 'wings' | 'pose';
export type MerfolkTransformPhase = 'bubbles' | 'closeup' | 'currents' | 'spin' | 'tail' | 'pose';

export type TransformSubBeat =
  | 'awaken'
  | 'eyes'
  | 'lower'
  | 'body'
  | 'hair'
  | 'burst'
  | 'finisher';

export type TransformCamCut =
  | 'hero_wide'
  | 'eye_macro'
  | 'low_track'
  | 'orbit_fast'
  | 'hair_orbit'
  | 'rear_burst'
  | 'finisher';

export interface WingPartReveals {
  boots: number;
  legs: number;
  torso: number;
  arms: number;
  head: number;
  wings: number;
}

export interface MerfolkPartReveals {
  tail: number;
  outfit: number;
  bracers: number;
  hair: number;
}

export interface TransformEvalBase {
  profile: TransformVariationProfile;
  shot: TransformShot;
  shotIndex: number;
  /** Progress inside current storyboard shot (0..1) */
  shotU: number;
  subBeat: TransformSubBeat;
  camCut: TransformCamCut;
  /** True on the exact opening frames of a storyboard shot cut */
  cutSnap: boolean;
  /** World-local Y (0..1.9) of the sweeping transformation scan ring */
  ringY: number;
  ringAlpha: number;
  helixAlpha: number;
  pillarAlpha: number;
  runeAlpha: number;
  astrolabeAlpha: number;
  cocoonAlpha: number;
  shardBurst: number;
  haloBurst: number;
  backdropAlpha: number;
  camRoll: number;
  fovOffset: number;
  cutFlash: number;
  shockwave: number;
  glowBoost: number;
  lift: number;
  spinYaw: number;
  /** Horizontal/depth hero choreography offset (meters) */
  heroOffsetX: number;
  heroOffsetZ: number;
  /** Dynamic body pitch tilt for heroic lean / lunge / dive */
  heroPitch: number;
  /** Dynamic body roll tilt for sway / dance / whip */
  heroRoll: number;
  emote: TransformHeroEmote;
}

export interface WingTransformEval extends TransformEvalBase {
  phase: WingTransformPhase;
  parts: WingPartReveals;
}

export interface MerfolkTransformEval extends TransformEvalBase {
  phase: MerfolkTransformPhase;
  parts: MerfolkPartReveals;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

export function easeOutBack(x: number, overshoot = 1.65): number {
  const t = clamp01(x);
  if (t === 0) return 0;
  if (t === 1) return 1;
  const c1 = overshoot;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function easeInOutCubic(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(Math.max(0, -2 * t + 2), 3) / 2;
}

function easeOutQuart(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(Math.max(0, 1 - t), 4);
}

function segReveal(progress: number, start: number, end: number, overshoot = 1.65): number {
  if (progress <= start) return 0;
  if (progress >= end) return 1;
  return easeOutBack((progress - start) / Math.max(0.01, end - start), overshoot);
}

function pulseBand(progress: number, start: number, end: number): number {
  if (progress <= start || progress >= end) return 0;
  const u = (progress - start) / Math.max(0.01, end - start);
  return Math.sin(u * Math.PI);
}

function cutSpike(progress: number, at: number, width = 0.045): number {
  if (progress < at || progress > at + width) return 0;
  const u = (progress - at) / Math.max(0.001, width);
  return Math.pow(Math.max(0, 1 - u), 2.2);
}

function resolveActiveShot(p: number, shots: TransformShot[]): { shot: TransformShot; index: number; u: number } {
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    if (p >= s.start && (p < s.end || i === shots.length - 1)) {
      const span = Math.max(0.001, s.end - s.start);
      return { shot: s, index: i, u: clamp01((p - s.start) / span) };
    }
  }
  const last = shots[shots.length - 1];
  return { shot: last, index: shots.length - 1, u: 1 };
}

function subBeatToCamCut(sub: TransformSubBeat): TransformCamCut {
  switch (sub) {
    case 'awaken':
      return 'hero_wide';
    case 'eyes':
      return 'eye_macro';
    case 'lower':
      return 'low_track';
    case 'body':
      return 'orbit_fast';
    case 'hair':
      return 'hair_orbit';
    case 'burst':
      return 'rear_burst';
    default:
      return 'finisher';
  }
}

export function getWingPhaseFromProgress(p: number): WingTransformPhase {
  if (p < 0.14) return 'spark';
  if (p < 0.26) return 'closeup';
  if (p < 0.45) return 'ribbons';
  if (p < 0.72) return 'spin';
  if (p < 0.88) return 'wings';
  return 'pose';
}

export function getMerfolkPhaseFromProgress(p: number): MerfolkTransformPhase {
  if (p < 0.14) return 'bubbles';
  if (p < 0.26) return 'closeup';
  if (p < 0.45) return 'currents';
  if (p < 0.72) return 'spin';
  if (p < 0.88) return 'tail';
  return 'pose';
}

function evalSpinYaw(p: number, prof: TransformVariationProfile): number {
  const totalRad = prof.spinTurns * Math.PI * 2 * prof.spinDir;
  if (p < 0.16) {
    if (prof.spinCurve === 'pendulum') {
      return Math.sin((p / 0.16) * Math.PI) * 0.32 * prof.spinDir;
    }
    return 0;
  }
  if (p >= 0.78) {
    const settle = clamp01((p - 0.78) / 0.12);
    const nearestFront = Math.round(totalRad / (Math.PI * 2)) * (Math.PI * 2);
    return totalRad + (nearestFront - totalRad) * easeInOutCubic(settle);
  }
  const u = clamp01((p - 0.16) / 0.62);
  switch (prof.spinCurve) {
    case 'snap': {
      const q = u * 4;
      const idx = Math.floor(q);
      const frac = q - idx;
      const stepped = (idx + easeOutQuart(Math.min(1, frac * 1.65))) / 4;
      return totalRad * stepped;
    }
    case 'spiral':
      return totalRad * (u < 0.5 ? 2.4 * u * u : 1 - Math.pow(Math.max(0, 1 - u), 2.4) * 2.4);
    case 'pendulum':
      return Math.sin(u * Math.PI * 2.6) * 0.78 * prof.spinDir + easeInOutCubic(u) * totalRad;
    case 'surge': {
      if (u < 0.20) {
        return -Math.sin((u / 0.20) * Math.PI * 0.5) * 0.52 * prof.spinDir;
      }
      const uu = (u - 0.20) / 0.80;
      return -0.52 * prof.spinDir + (totalRad + 0.52 * prof.spinDir) * easeInOutCubic(uu);
    }
    case 'hover':
      return totalRad * easeInOutCubic(u);
    default:
      return totalRad * (0.28 * u + 0.72 * easeInOutCubic(u));
  }
}

function evalLift(p: number, prof: TransformVariationProfile, isMale: boolean): number {
  const peak = prof.liftPeak + (isMale ? 0.03 : 0);
  switch (prof.liftCurve) {
    case 'launch': {
      if (p < 0.22) return easeOutQuart(p / 0.22) * peak * 0.18;
      if (p < 0.42) return peak * (0.18 + easeOutQuart((p - 0.22) / 0.20) * 0.82);
      return peak + Math.sin(clamp01((p - 0.42) / 0.58) * Math.PI * 2) * 0.05;
    }
    case 'sink_rise': {
      if (p < 0.14) return easeOutQuart(p / 0.14) * peak * 0.36;
      if (p < 0.30) return peak * (0.36 - Math.sin(((p - 0.14) / 0.16) * Math.PI * 0.5) * 0.32);
      if (p < 0.74) return peak * (0.04 + easeInOutCubic((p - 0.30) / 0.44) * 0.96);
      return peak + Math.sin(clamp01((p - 0.74) / 0.26) * Math.PI) * 0.12;
    }
    case 'vault': {
      if (p < 0.20) return 0.02 + (p / 0.20) * 0.06;
      if (p < 0.58) return 0.08 + easeOutBack((p - 0.20) / 0.38, 1.35) * (peak - 0.08);
      return peak + Math.sin(clamp01((p - 0.58) / 0.42) * Math.PI) * 0.14;
    }
    case 'bob': {
      const base = easeOutQuart(clamp01(p / 0.68)) * peak;
      return base + Math.sin(p * Math.PI * 6.5) * 0.09;
    }
    case 'step': {
      if (p < 0.24) return peak * 0.24 * easeOutQuart(p / 0.24);
      if (p < 0.44) return peak * (0.24 + 0.28 * easeOutQuart(Math.min(1, (p - 0.24) / 0.06)));
      if (p < 0.64) return peak * (0.52 + 0.26 * easeOutQuart(Math.min(1, (p - 0.44) / 0.06)));
      return peak * (0.78 + 0.22 * easeOutQuart(Math.min(1, (p - 0.64) / 0.09)));
    }
    default: {
      if (p < 0.14) return easeOutQuart(p / 0.14) * peak * 0.22;
      if (p < 0.74) return peak * (0.22 + easeInOutCubic((p - 0.14) / 0.60) * 0.78);
      return peak + Math.sin(clamp01((p - 0.74) / 0.26) * Math.PI) * 0.06;
    }
  }
}

function evalHeroPath(p: number, prof: TransformVariationProfile): { x: number; z: number } {
  const amp = prof.heroPathAmp;
  const fadeEnd = p > 0.86 ? Math.max(0, 1 - (p - 0.86) / 0.14) : 1;
  switch (prof.heroPathMode) {
    case 'figure8':
      return {
        x: Math.sin(p * Math.PI * 4) * amp * fadeEnd,
        z: Math.sin(p * Math.PI * 2) * amp * 0.45 * fadeEnd,
      };
    case 'pendulum_sway':
      return {
        x: Math.sin(p * Math.PI * 3.2) * amp * fadeEnd,
        z: Math.cos(p * Math.PI * 1.6) * amp * 0.25 * fadeEnd,
      };
    case 'spiral_orbit':
      return {
        x: Math.cos(p * Math.PI * 4) * amp * Math.sin(p * Math.PI) * fadeEnd,
        z: Math.sin(p * Math.PI * 4) * amp * Math.sin(p * Math.PI) * fadeEnd,
      };
    case 'recoil_burst':
      if (p < 0.68) return { x: 0, z: -Math.sin((p / 0.68) * Math.PI) * amp * 0.85 };
      return { x: 0, z: Math.sin(clamp01((p - 0.68) / 0.20) * Math.PI) * amp * 0.95 };
    case 'dive_launch':
      if (p < 0.55) return { x: 0, z: Math.sin((p / 0.55) * Math.PI) * amp * 0.65 };
      return { x: 0, z: -Math.sin(clamp01((p - 0.55) / 0.30) * Math.PI) * amp * 0.45 };
    case 'step_lock':
      return {
        x: (Math.floor(p * 6) % 2 === 0 ? -1 : 1) * amp * 0.55 * fadeEnd,
        z: 0,
      };
    case 'hover_bob':
      return {
        x: Math.sin(p * Math.PI * 5) * amp * 0.45 * fadeEnd,
        z: Math.cos(p * Math.PI * 3) * amp * 0.3 * fadeEnd,
      };
    default:
      return { x: 0, z: 0 };
  }
}

function evalRing(p: number, prof: TransformVariationProfile, isMerfolk: boolean): { y: number; alpha: number } {
  if (!prof.showMorphRing || p < 0.18 || p > 0.88) return { y: 0.9, alpha: 0 };
  if (p > 0.74) {
    return {
      y: isMerfolk ? 0.66 : 1.06,
      alpha: Math.max(0, 1 - (p - 0.74) / 0.14) * 0.46,
    };
  }
  const u = clamp01((p - 0.18) / 0.56);
  switch (prof.ringMode) {
    case 'descend':
      return { y: 1.72 - u * 1.62, alpha: Math.sin(u * Math.PI) * 0.96 };
    case 'double_sweep': {
      const wave = u < 0.5 ? u * 2 : 2 - u * 2;
      return { y: 0.12 + wave * 1.52, alpha: Math.sin(u * Math.PI) * 0.96 };
    }
    case 'crisscross':
      return { y: 0.88 + Math.sin(u * Math.PI * 3.2) * 0.74, alpha: Math.sin(u * Math.PI) * 0.94 };
    case 'pulse_step': {
      const st = Math.floor(u * 4) / 3;
      return { y: 0.16 + st * 1.42, alpha: 0.55 + Math.sin(u * Math.PI * 4) * 0.4 };
    }
    case 'scan_grid': {
      const cyc = (u * 3.5) % 1;
      return { y: 0.08 + cyc * 1.66, alpha: Math.sin(u * Math.PI) * 0.98 };
    }
    default:
      if (isMerfolk) {
        if (u < 0.44) {
          const d = u / 0.44;
          return { y: 0.92 - d * 0.84, alpha: Math.sin(d * Math.PI * 0.92) * 0.96 };
        }
        const a = (u - 0.44) / 0.56;
        return { y: 0.18 + a * 1.38, alpha: Math.sin(a * Math.PI) * 0.94 };
      }
      return { y: 0.08 + u * 1.58, alpha: Math.sin(u * Math.PI) * 0.94 };
  }
}

function evalWingParts(p: number, prof: TransformVariationProfile, isMale: boolean): WingPartReveals {
  const ov = isMale ? 1.45 : 1.75;
  switch (prof.revealOrder) {
    case 'top_down':
    case 'head_first':
      return {
        head: segReveal(p, 0.22, 0.36, ov),
        arms: segReveal(p, 0.32, 0.46, ov),
        torso: segReveal(p, 0.42, 0.55, ov),
        legs: segReveal(p, 0.50, 0.63, ov),
        boots: segReveal(p, 0.58, 0.70, ov),
        wings: segReveal(p, 0.72, 0.88, isMale ? 1.75 : 1.95),
      };
    case 'core_out':
      return {
        torso: segReveal(p, 0.22, 0.36, ov),
        arms: segReveal(p, 0.34, 0.48, ov),
        legs: segReveal(p, 0.44, 0.56, ov),
        boots: segReveal(p, 0.52, 0.64, ov),
        head: segReveal(p, 0.58, 0.71, ov),
        wings: segReveal(p, 0.72, 0.88, isMale ? 1.85 : 2.0),
      };
    case 'wings_early':
      return {
        wings: segReveal(p, 0.22, 0.54, isMale ? 1.75 : 1.95),
        torso: segReveal(p, 0.34, 0.48, ov),
        arms: segReveal(p, 0.44, 0.56, ov),
        legs: segReveal(p, 0.50, 0.64, ov),
        boots: segReveal(p, 0.56, 0.68, ov),
        head: segReveal(p, 0.62, 0.76, ov),
      };
    case 'flash_lock':
      return {
        boots: segReveal(p, 0.24, 0.30, 1.35),
        legs: segReveal(p, 0.33, 0.39, 1.35),
        torso: segReveal(p, 0.44, 0.50, 1.4),
        arms: segReveal(p, 0.53, 0.59, 1.4),
        head: segReveal(p, 0.61, 0.67, 1.45),
        wings: segReveal(p, 0.72, 0.82, 1.7),
      };
    default:
      return {
        boots: segReveal(p, 0.22, 0.34, ov),
        legs: segReveal(p, 0.32, 0.44, ov),
        torso: segReveal(p, 0.42, 0.55, ov),
        arms: segReveal(p, 0.52, 0.62, ov),
        head: segReveal(p, 0.60, 0.72, isMale ? 1.55 : 1.82),
        wings: segReveal(p, 0.74, 0.88, isMale ? 1.75 : 1.95),
      };
  }
}

function evalMerfolkParts(p: number, prof: TransformVariationProfile, isMale: boolean): MerfolkPartReveals {
  const ov = isMale ? 1.45 : 1.7;
  switch (prof.revealOrder) {
    case 'head_first':
      return {
        hair: segReveal(p, 0.22, 0.36, ov),
        outfit: segReveal(p, 0.34, 0.48, ov),
        bracers: segReveal(p, 0.44, 0.56, ov),
        tail: segReveal(p, 0.48, 0.76, ov),
      };
    case 'core_out':
      return {
        outfit: segReveal(p, 0.22, 0.38, ov),
        tail: segReveal(p, 0.32, 0.60, ov),
        bracers: segReveal(p, 0.50, 0.62, ov),
        hair: segReveal(p, 0.60, 0.74, ov),
      };
    case 'wings_early':
      return {
        tail: segReveal(p, 0.22, 0.52, ov),
        outfit: segReveal(p, 0.34, 0.50, ov),
        bracers: segReveal(p, 0.46, 0.60, ov),
        hair: segReveal(p, 0.58, 0.74, ov),
      };
    case 'flash_lock':
      return {
        tail: segReveal(p, 0.22, 0.42, 1.35),
        outfit: segReveal(p, 0.42, 0.50, 1.35),
        bracers: segReveal(p, 0.52, 0.59, 1.4),
        hair: segReveal(p, 0.60, 0.68, 1.45),
      };
    default:
      return {
        tail: segReveal(p, 0.22, 0.44, ov),
        outfit: segReveal(p, 0.42, 0.56, ov),
        bracers: segReveal(p, 0.52, 0.62, ov),
        hair: segReveal(p, 0.60, 0.72, isMale ? 1.55 : 1.82),
      };
  }
}

function evalBase(p: number, profile: TransformVariationProfile, isMale: boolean, isMerfolk: boolean): TransformEvalBase {
  const { shot, index: shotIndex, u: shotU } = resolveActiveShot(p, profile.storyboard);
  const subBeat = shot.subBeat;
  const camCut = subBeatToCamCut(subBeat);
  const ring = evalRing(p, profile, isMerfolk);
  const path = evalHeroPath(p, profile);

  const backdropAlpha =
    p < 0.06
      ? easeOutQuart(p / 0.06)
      : p > 0.93
      ? Math.max(0, 1 - (p - 0.93) / 0.07)
      : 1.0;

  const helixAlpha = !profile.showHelix
    ? 0
    : p < 0.10
    ? (p / 0.10) * 0.55
    : p < 0.78
    ? 0.88
    : Math.max(0, 1 - (p - 0.78) / 0.15) * 0.88;

  const astrolabeAlpha = !profile.showAstrolabe
    ? 0
    : p < 0.08
    ? (p / 0.08) * 0.6
    : p < 0.90
    ? 0.78 + pulseBand(p, 0.42, 0.78) * 0.22
    : Math.max(0, 1 - (p - 0.90) / 0.10) * 0.78;

  const cocoonAlpha = !profile.showCocoon
    ? 0
    : p >= 0.62 && p < 0.74
    ? Math.pow(Math.max(0, (p - 0.62) / 0.12), 1.35) * 0.34
    : p >= 0.74 && p < 0.81
    ? Math.max(0, 1 - (p - 0.74) / 0.07) * 0.34
    : 0;

  const burstStart =
    profile.storyboard.find((s) => s.subBeat === 'burst')?.start ?? 0.72;
  const shardBurst = p >= burstStart && p <= Math.min(0.98, burstStart + 0.22)
    ? clamp01((p - burstStart) / 0.22)
    : 0;

  const haloBurst = !profile.showBackBurst
    ? 0
    : p < burstStart
    ? pulseBand(p, Math.max(0.2, burstStart - 0.18), burstStart) * 0.28
    : p <= 0.96
    ? Math.sin(clamp01((p - burstStart) / Math.max(0.08, 0.96 - burstStart)) * Math.PI * 0.88) * 0.92
    : Math.max(0, 1 - (p - 0.96) / 0.04) * 0.5;

  const pillarAlpha = !profile.showPillar
    ? 0
    : (p < 0.16
        ? Math.sin((p / 0.16) * Math.PI) * 0.5
        : p >= burstStart - 0.02 && p <= 0.94
        ? Math.sin(clamp01((p - (burstStart - 0.02)) / Math.max(0.08, 0.96 - burstStart)) * Math.PI) * 0.68
        : 0.22 + pulseBand(p, 0.16, burstStart) * 0.2) * profile.pillarIntensity;

  const runeAlpha = !profile.showFloorSigil
    ? 0
    : p < 0.08
    ? p / 0.08
    : p < 0.92
    ? 0.96
    : Math.max(0, 1 - (p - 0.92) / 0.08);

  const shockwave = p >= burstStart && p <= Math.min(0.96, burstStart + 0.18)
    ? clamp01((p - burstStart) / 0.18)
    : 0;

  const glowBoost =
    pulseBand(p, 0.20, 0.44) * 0.52 +
    pulseBand(p, 0.44, 0.62) * 0.62 +
    pulseBand(p, 0.62, burstStart) * 0.78 +
    pulseBand(p, burstStart, Math.min(0.96, burstStart + 0.18)) * 1.25;

  // Compute flash strictly from storyboard shot cuts!
  let cutFlash = 0;
  for (let i = 0; i < profile.storyboard.length; i++) {
    const s = profile.storyboard[i];
    if (s.flash && s.flash > 0) {
      cutFlash += cutSpike(p, s.start, s.subBeat === 'burst' ? 0.055 : 0.036) * s.flash;
    }
  }
  cutFlash = Math.min(0.58, cutFlash);

  const cutSnap = Boolean(shot.snap && p - shot.start < 0.02);
  const lift = evalLift(p, profile, isMale);
  const spinYaw = evalSpinYaw(p, profile);

  const camRoll = shot.roll * (1 - shotU * 0.25) + Math.sin(p * Math.PI * 3) * 0.012;
  const fovOffset = shot.fov * (subBeat === 'burst' ? Math.sin(Math.min(1, shotU) * Math.PI) * 0.85 + 0.15 : 1);

  const heroPitch =
    profile.heroPitchBias +
    shot.leanPitch +
    Math.sin(p * Math.PI * 4) * profile.heroTiltWave * 0.4;
  const heroRoll = shot.leanRoll + Math.sin(p * Math.PI * 3.5) * profile.heroTiltWave * 0.55;

  return {
    profile,
    shot,
    shotIndex,
    shotU,
    subBeat,
    camCut,
    cutSnap,
    ringY: ring.y,
    ringAlpha: ring.alpha,
    helixAlpha,
    pillarAlpha,
    runeAlpha,
    astrolabeAlpha,
    cocoonAlpha,
    shardBurst,
    haloBurst,
    backdropAlpha,
    camRoll,
    fovOffset,
    cutFlash,
    shockwave,
    glowBoost,
    lift,
    spinYaw,
    heroOffsetX: path.x,
    heroOffsetZ: path.z,
    heroPitch,
    heroRoll,
    emote: shot.emote,
  };
}

export function evaluateWingTransform(
  progress: number,
  form: 'female' | 'male' = 'female',
  styleId?: string
): WingTransformEval {
  const p = clamp01(progress);
  const isMale = form === 'male';
  const profile = getWingTransformProfile(styleId);
  const base = evalBase(p, profile, isMale, false);
  return {
    ...base,
    phase: getWingPhaseFromProgress(p),
    parts: evalWingParts(p, profile, isMale),
  };
}

export function evaluateMerfolkTransform(
  progress: number,
  form: 'female' | 'male' = 'female',
  styleId?: string
): MerfolkTransformEval {
  const p = clamp01(progress);
  const isMale = form === 'male';
  const profile = getMerfolkTransformProfile(styleId);
  const base = evalBase(p, profile, isMale, true);
  return {
    ...base,
    phase: getMerfolkPhaseFromProgress(p),
    parts: evalMerfolkParts(p, profile, isMale),
  };
}
