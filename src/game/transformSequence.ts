/**
 * Shared choreography timeline & per-part materialization curves for
 * Wing (Winx-style) and Merfolk (Mermaid / Merman) 3D transformation sequences.
 * Single source of truth used by WorldRenderer3D, MochiStudioPreview3D,
 * WardrobeModal, and the transformation overlays.
 */

export type WingTransformPhase = 'spark' | 'closeup' | 'ribbons' | 'spin' | 'wings' | 'pose';
export type MerfolkTransformPhase = 'bubbles' | 'closeup' | 'currents' | 'spin' | 'tail' | 'pose';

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
}

export interface WingTransformEval {
  phase: WingTransformPhase;
  parts: WingPartReveals;
  /** World-local Y (0..1.9) of the sweeping transformation scan ring */
  ringY: number;
  ringAlpha: number;
  helixAlpha: number;
  pillarAlpha: number;
  runeAlpha: number;
  shockwave: number;
  glowBoost: number;
  lift: number;
  spinYaw: number;
  emote: 'float' | 'wink' | 'twirl' | 'cheer';
}

export interface MerfolkTransformEval {
  phase: MerfolkTransformPhase;
  parts: MerfolkPartReveals;
  /** World-local Y (0..1.8) of the sweeping transformation scan ring */
  ringY: number;
  ringAlpha: number;
  helixAlpha: number;
  pillarAlpha: number;
  runeAlpha: number;
  shockwave: number;
  glowBoost: number;
  lift: number;
  spinYaw: number;
  emote: 'float' | 'wink' | 'twirl' | 'cheer';
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

/** Smooth elastic overshoot so newly formed armor/boots/tail/wings snap into place */
export function easeOutBack(x: number, overshoot = 1.65): number {
  const t = clamp01(x);
  if (t === 0) return 0;
  if (t === 1) return 1;
  const c1 = overshoot;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function segReveal(progress: number, start: number, end: number, overshoot = 1.6): number {
  if (progress <= start) return 0;
  if (progress >= end) return 1;
  return easeOutBack((progress - start) / (end - start), overshoot);
}

/** Local glow surge peaking right as a body zone transforms */
function pulseBand(progress: number, start: number, end: number): number {
  if (progress <= start || progress >= end) return 0;
  const u = (progress - start) / (end - start);
  return Math.sin(u * Math.PI);
}

export function getWingPhaseFromProgress(p: number): WingTransformPhase {
  if (p < 0.14) return 'spark';
  if (p < 0.30) return 'closeup';
  if (p < 0.56) return 'ribbons';
  if (p < 0.72) return 'spin';
  if (p < 0.89) return 'wings';
  return 'pose';
}

export function getMerfolkPhaseFromProgress(p: number): MerfolkTransformPhase {
  if (p < 0.14) return 'bubbles';
  if (p < 0.30) return 'closeup';
  if (p < 0.56) return 'currents';
  if (p < 0.72) return 'spin';
  if (p < 0.89) return 'tail';
  return 'pose';
}

/** Evaluate full 3D Wing transformation state at normalized progress 0..1 */
export function evaluateWingTransform(progress: number): WingTransformEval {
  const p = clamp01(progress);
  const phase = getWingPhaseFromProgress(p);

  // Piece-by-piece upward sweep: Boots -> Legs -> Torso -> Arms/Bracers -> Head/Halo -> Wings
  const parts: WingPartReveals = {
    boots: segReveal(p, 0.30, 0.41, 1.75),
    legs: segReveal(p, 0.39, 0.50, 1.55),
    torso: segReveal(p, 0.47, 0.59, 1.65),
    arms: segReveal(p, 0.55, 0.67, 1.7),
    head: segReveal(p, 0.63, 0.74, 1.85),
    wings: segReveal(p, 0.72, 0.86, 2.05),
  };

  // Morph scan ring glides upward from ground to halo/wing root during materialization
  let ringY = 0.08;
  let ringAlpha = 0;
  if (p >= 0.26 && p <= 0.78) {
    const u = clamp01((p - 0.26) / 0.48);
    ringY = 0.06 + u * 1.68;
    ringAlpha = Math.sin(clamp01((p - 0.26) / 0.52) * Math.PI);
  } else if (p > 0.78 && p < 0.92) {
    ringY = 1.05;
    ringAlpha = Math.max(0, 1 - (p - 0.78) / 0.14) * 0.45;
  }

  const helixAlpha =
    p < 0.14
      ? (p / 0.14) * 0.35
      : p < 0.30
      ? 0.35 + ((p - 0.14) / 0.16) * 0.5
      : p < 0.72
      ? 0.95
      : Math.max(0, 1 - (p - 0.72) / 0.22) * 0.95;

  const pillarAlpha =
    p < 0.18
      ? Math.sin((p / 0.18) * Math.PI) * 0.45
      : p >= 0.70 && p <= 0.92
      ? Math.sin(((p - 0.70) / 0.22) * Math.PI) * 0.78
      : p >= 0.30 && p < 0.70
      ? 0.18 + pulseBand(p, 0.30, 0.70) * 0.18
      : 0;

  const runeAlpha =
    p < 0.12
      ? p / 0.12
      : p < 0.86
      ? 0.95
      : Math.max(0, 1 - (p - 0.86) / 0.14);

  const shockwave = p >= 0.72 && p <= 0.94 ? clamp01((p - 0.72) / 0.22) : 0;

  const glowBoost =
    pulseBand(p, 0.30, 0.42) * 0.65 +
    pulseBand(p, 0.44, 0.60) * 0.75 +
    pulseBand(p, 0.58, 0.74) * 0.85 +
    pulseBand(p, 0.72, 0.88) * 1.45;

  // Graceful levitation rising gently through spin and hovering on hero pose
  const lift =
    p < 0.14
      ? (p / 0.14) * 0.12
      : p < 0.72
      ? 0.12 + ((p - 0.14) / 0.58) * 0.34
      : 0.46 + Math.sin(((p - 0.72) / 0.28) * Math.PI) * 0.08;

  // Graceful twirl during ribbons + accelerating double pirouette during spin
  let spinYaw = 0;
  if (p >= 0.30 && p < 0.56) {
    const u = (p - 0.30) / 0.26;
    spinYaw = u * u * Math.PI * 1.2;
  } else if (p >= 0.56 && p < 0.72) {
    const u = (p - 0.56) / 0.16;
    // Ease smoothly into 2 full spins landing cleanly facing camera angle
    const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    spinYaw = Math.PI * 1.2 + eased * Math.PI * 2.8;
  } else if (p >= 0.72) {
    spinYaw = Math.PI * 4;
  }

  const emote: WingTransformEval['emote'] =
    phase === 'closeup'
      ? 'wink'
      : phase === 'ribbons' || phase === 'spin'
      ? 'twirl'
      : phase === 'wings' || phase === 'pose'
      ? 'cheer'
      : 'float';

  return {
    phase,
    parts,
    ringY,
    ringAlpha,
    helixAlpha,
    pillarAlpha,
    runeAlpha,
    shockwave,
    glowBoost,
    lift,
    spinYaw,
    emote,
  };
}

/** Evaluate full 3D Merfolk transformation state at normalized progress 0..1 */
export function evaluateMerfolkTransform(progress: number): MerfolkTransformEval {
  const p = clamp01(progress);
  const phase = getMerfolkPhaseFromProgress(p);

  // Tail forms from hips downward first, then underwater bodice/armor & bracers lock on during spin
  const parts: MerfolkPartReveals = {
    tail: segReveal(p, 0.30, 0.54, 1.75),
    outfit: segReveal(p, 0.52, 0.66, 1.65),
    bracers: segReveal(p, 0.62, 0.74, 1.85),
  };

  // Morph scan ring first sweeps DOWN from hips to fluke tip (forging tail), then UP to shoulders/wrists
  let ringY = 0.78;
  let ringAlpha = 0;
  if (p >= 0.28 && p < 0.53) {
    const u = clamp01((p - 0.28) / 0.25);
    ringY = 0.88 - u * 0.84;
    ringAlpha = Math.sin(u * Math.PI * 0.85) * 0.98;
  } else if (p >= 0.53 && p <= 0.76) {
    const u = clamp01((p - 0.53) / 0.23);
    ringY = 0.25 + u * 1.12;
    ringAlpha = Math.sin(u * Math.PI) * 0.95;
  } else if (p > 0.76 && p < 0.90) {
    ringY = 0.6;
    ringAlpha = Math.max(0, 1 - (p - 0.76) / 0.14) * 0.4;
  }

  const helixAlpha =
    p < 0.14
      ? (p / 0.14) * 0.4
      : p < 0.30
      ? 0.4 + ((p - 0.14) / 0.16) * 0.48
      : p < 0.74
      ? 0.96
      : Math.max(0, 1 - (p - 0.74) / 0.2) * 0.96;

  const pillarAlpha =
    p < 0.18
      ? Math.sin((p / 0.18) * Math.PI) * 0.42
      : p >= 0.70 && p <= 0.92
      ? Math.sin(((p - 0.70) / 0.22) * Math.PI) * 0.72
      : p >= 0.30 && p < 0.70
      ? 0.16 + pulseBand(p, 0.30, 0.70) * 0.2
      : 0;

  const runeAlpha =
    p < 0.12
      ? p / 0.12
      : p < 0.86
      ? 0.92
      : Math.max(0, 1 - (p - 0.86) / 0.14);

  const shockwave = p >= 0.72 && p <= 0.94 ? clamp01((p - 0.72) / 0.22) : 0;

  const glowBoost =
    pulseBand(p, 0.30, 0.54) * 0.85 +
    pulseBand(p, 0.52, 0.68) * 0.75 +
    pulseBand(p, 0.62, 0.76) * 0.75 +
    pulseBand(p, 0.72, 0.89) * 1.35;

  // Lift higher during tail reveal so the full undulating fluke clears the ground gracefully!
  const lift =
    p < 0.14
      ? (p / 0.14) * 0.18
      : p < 0.52
      ? 0.18 + ((p - 0.14) / 0.38) * 0.34
      : 0.52 + Math.sin(clamp01((p - 0.52) / 0.48) * Math.PI) * 0.14;

  let spinYaw = 0;
  if (p >= 0.30 && p < 0.56) {
    const u = (p - 0.30) / 0.26;
    spinYaw = u * u * Math.PI * 1.25;
  } else if (p >= 0.56 && p < 0.72) {
    const u = (p - 0.56) / 0.16;
    const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    spinYaw = Math.PI * 1.25 + eased * Math.PI * 2.75;
  } else if (p >= 0.72) {
    spinYaw = Math.PI * 4;
  }

  const emote: MerfolkTransformEval['emote'] =
    phase === 'closeup'
      ? 'wink'
      : phase === 'currents' || phase === 'spin'
      ? 'twirl'
      : phase === 'tail' || phase === 'pose'
      ? 'cheer'
      : 'float';

  return {
    phase,
    parts,
    ringY,
    ringAlpha,
    helixAlpha,
    pillarAlpha,
    runeAlpha,
    shockwave,
    glowBoost,
    lift,
    spinYaw,
    emote,
  };
}
