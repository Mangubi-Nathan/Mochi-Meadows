/**
 * Shared choreography timeline, per-part materialization curves, anime camera cuts,
 * and gender-specific Magical Girl / Magical Boy staging for Wing & Merfolk
 * full-3D transformation sequences.
 * Single source of truth used by WorldRenderer3D, MochiStudioPreview3D,
 * WardrobeModal, and the transformation overlays.
 */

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
}

export interface TransformEvalBase {
  subBeat: TransformSubBeat;
  camCut: TransformCamCut;
  /** True on the exact opening frames of a dramatic anime camera cut */
  cutSnap: boolean;
  /** World-local Y (0..1.9) of the sweeping transformation scan ring */
  ringY: number;
  ringAlpha: number;
  helixAlpha: number;
  pillarAlpha: number;
  runeAlpha: number;
  /** Counter-rotating tilted 3D astrolabe rings (0..1) */
  astrolabeAlpha: number;
  /** Expanding 3D prism/pearl cocoon sphere right before the burst (0..1) */
  cocoonAlpha: number;
  /** Shattering 3D crystal/petal/bubble shard burst progression (0..1) */
  shardBurst: number;
  /** 3D radiating back-halo starburst behind hero silhouette (0..1) */
  haloBurst: number;
  /** Anime pocket-dimension backdrop dome fade (0..1) */
  backdropAlpha: number;
  /** Dynamic anime Dutch-angle camera roll in radians */
  camRoll: number;
  /** Additive FOV punch in degrees (-10 close-up compress .. +12 burst wide) */
  fovOffset: number;
  /** Brief dramatic white/accent cut-flash intensity (0..1) */
  cutFlash: number;
  shockwave: number;
  glowBoost: number;
  lift: number;
  spinYaw: number;
  /** Dynamic body pitch tilt for heroic lean / soaring pose */
  heroPitch: number;
  emote: 'float' | 'wink' | 'twirl' | 'cheer';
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

function easeInOutCubic(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuart(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 4);
}

function segReveal(progress: number, start: number, end: number, overshoot = 1.65): number {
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

/** Sharp anime cut-flash spike right after a camera cut boundary */
function cutSpike(progress: number, at: number, width = 0.045): number {
  if (progress < at || progress > at + width) return 0;
  const u = (progress - at) / width;
  return Math.pow(1 - u, 2.2);
}

export function getWingPhaseFromProgress(p: number): WingTransformPhase {
  if (p < 0.11) return 'spark';
  if (p < 0.23) return 'closeup';
  if (p < 0.45) return 'ribbons';
  if (p < 0.69) return 'spin';
  if (p < 0.85) return 'wings';
  return 'pose';
}

export function getMerfolkPhaseFromProgress(p: number): MerfolkTransformPhase {
  if (p < 0.11) return 'bubbles';
  if (p < 0.23) return 'closeup';
  if (p < 0.45) return 'currents';
  if (p < 0.69) return 'spin';
  if (p < 0.85) return 'tail';
  return 'pose';
}

function getSubBeat(p: number): TransformSubBeat {
  if (p < 0.11) return 'awaken';
  if (p < 0.23) return 'eyes';
  if (p < 0.41) return 'lower';
  if (p < 0.56) return 'body';
  if (p < 0.69) return 'hair';
  if (p < 0.85) return 'burst';
  return 'finisher';
}

function getCamCut(sub: TransformSubBeat): TransformCamCut {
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

/**
 * Evaluate full 3D anime Wing (Magical Girl / Magical Boy) transformation state at 0..1.
 * `form`: 'female' favors graceful sweeping ballet pirouettes & soft ribbon swells;
 * 'male' favors bold, crisp celestial-knight snaps, sharper tilts & heroic power pose.
 */
export function evaluateWingTransform(
  progress: number,
  form: 'female' | 'male' = 'female'
): WingTransformEval {
  const p = clamp01(progress);
  const isMale = form === 'male';
  const phase = getWingPhaseFromProgress(p);
  const subBeat = getSubBeat(p);
  const camCut = getCamCut(subBeat);

  // Piece-by-piece anime armor/garment sweep:
  // Boots -> Legs -> Torso -> Arms/Bracers -> Hair/Crown -> Grand Wings Burst
  const parts: WingPartReveals = {
    boots: segReveal(p, 0.24, 0.34, isMale ? 1.45 : 1.85),
    legs: segReveal(p, 0.32, 0.42, isMale ? 1.4 : 1.65),
    torso: segReveal(p, 0.41, 0.51, isMale ? 1.55 : 1.75),
    arms: segReveal(p, 0.48, 0.57, isMale ? 1.55 : 1.78),
    head: segReveal(p, 0.57, 0.67, isMale ? 1.65 : 1.92),
    wings: segReveal(p, 0.695, 0.815, isMale ? 1.9 : 2.15),
  };

  // Morph scan ring glides upward from ground to halo/wing root during materialization
  let ringY = 0.08;
  let ringAlpha = 0;
  if (p >= 0.22 && p <= 0.72) {
    const u = clamp01((p - 0.22) / 0.46);
    ringY = 0.06 + u * 1.66;
    ringAlpha = Math.sin(clamp01((p - 0.22) / 0.5) * Math.PI);
  } else if (p > 0.72 && p < 0.88) {
    ringY = 1.06;
    ringAlpha = Math.max(0, 1 - (p - 0.72) / 0.16) * 0.5;
  }

  const backdropAlpha =
    p < 0.07
      ? easeOutQuart(p / 0.07)
      : p > 0.91
      ? Math.max(0, 1 - (p - 0.91) / 0.09)
      : 1.0;

  const helixAlpha =
    p < 0.11
      ? (p / 0.11) * 0.45
      : p < 0.23
      ? 0.45 + ((p - 0.11) / 0.12) * 0.42
      : p < 0.69
      ? 1.0
      : Math.max(0, 1 - (p - 0.69) / 0.18) * 1.0;

  const astrolabeAlpha =
    p < 0.08
      ? (p / 0.08) * 0.55
      : p < 0.87
      ? 0.72 + pulseBand(p, 0.41, 0.74) * 0.28
      : Math.max(0, 1 - (p - 0.87) / 0.13) * 0.72;

  const cocoonAlpha =
    p >= 0.58 && p < 0.72
      ? Math.pow((p - 0.58) / 0.14, 1.35) * 0.92
      : p >= 0.72 && p < 0.78
      ? Math.max(0, 1 - (p - 0.72) / 0.06) * 0.92
      : 0;

  const shardBurst = p >= 0.695 && p <= 0.96 ? clamp01((p - 0.695) / 0.265) : 0;

  const haloBurst =
    p < 0.69
      ? pulseBand(p, 0.57, 0.69) * 0.28
      : p <= 0.94
      ? Math.sin(clamp01((p - 0.69) / 0.25) * Math.PI * 0.85) * 0.98
      : Math.max(0, 1 - (p - 0.94) / 0.06) * 0.6;

  const pillarAlpha =
    p < 0.12
      ? Math.sin((p / 0.12) * Math.PI) * 0.65
      : p >= 0.68 && p <= 0.9
      ? Math.sin(((p - 0.68) / 0.22) * Math.PI) * 0.95
      : p >= 0.23 && p < 0.68
      ? 0.22 + pulseBand(p, 0.23, 0.68) * 0.24
      : 0;

  const runeAlpha =
    p < 0.09 ? p / 0.09 : p < 0.88 ? 0.98 : Math.max(0, 1 - (p - 0.88) / 0.12);

  const shockwave = p >= 0.695 && p <= 0.93 ? clamp01((p - 0.695) / 0.235) : 0;

  const glowBoost =
    pulseBand(p, 0.24, 0.36) * 0.75 +
    pulseBand(p, 0.38, 0.53) * 0.85 +
    pulseBand(p, 0.56, 0.69) * 1.15 +
    pulseBand(p, 0.69, 0.86) * 1.85;

  // Dramatic cut-flashes on major anime camera transitions
  const cutFlash = Math.min(
    1,
    cutSpike(p, 0.0, 0.04) * 0.55 +
      cutSpike(p, 0.11, 0.032) * 0.4 +
      cutSpike(p, 0.56, 0.035) * 0.55 +
      cutSpike(p, 0.695, 0.065) * 0.95
  );

  // Brief crisp camera snap flags on beat boundaries
  const cutSnap =
    (p >= 0.11 && p < 0.128) ||
    (p >= 0.23 && p < 0.248) ||
    (p >= 0.41 && p < 0.428) ||
    (p >= 0.56 && p < 0.578) ||
    (p >= 0.695 && p < 0.715) ||
    (p >= 0.85 && p < 0.868);

  // Dramatic levitation: ascends smoothly through transformation, lifts on reveal burst
  const lift =
    p < 0.11
      ? easeOutQuart(p / 0.11) * (isMale ? 0.22 : 0.18)
      : p < 0.56
      ? (isMale ? 0.22 : 0.18) + ((p - 0.11) / 0.45) * 0.36
      : p < 0.72
      ? (isMale ? 0.58 : 0.54) + Math.sin(((p - 0.56) / 0.16) * Math.PI * 0.5) * 0.18
      : (isMale ? 0.76 : 0.72) + Math.sin(((p - 0.72) / 0.28) * Math.PI) * 0.1;

  // Magical Girl: graceful accelerating triple ballet pirouette;
  // Magical Boy: sharp dramatic half-spin lock-on + crisp heroic full revolution into power stance!
  let spinYaw = 0;
  if (isMale) {
    if (p >= 0.23 && p < 0.45) {
      spinYaw = easeInOutCubic((p - 0.23) / 0.22) * Math.PI * 1.0;
    } else if (p >= 0.45 && p < 0.69) {
      spinYaw = Math.PI * 1.0 + easeInOutCubic((p - 0.45) / 0.24) * Math.PI * 3.0;
    } else if (p >= 0.69) {
      spinYaw = Math.PI * 4.0;
    }
  } else {
    if (p >= 0.23 && p < 0.45) {
      const u = (p - 0.23) / 0.22;
      spinYaw = u * u * Math.PI * 1.6;
    } else if (p >= 0.45 && p < 0.69) {
      const u = (p - 0.45) / 0.24;
      spinYaw = Math.PI * 1.6 + easeInOutCubic(u) * Math.PI * 4.4;
    } else if (p >= 0.69) {
      spinYaw = Math.PI * 6.0;
    }
  }

  // Dramatic Dutch-angle camera tilt for true anime cinematography
  let camRoll = 0;
  if (subBeat === 'eyes') camRoll = isMale ? -0.14 : 0.08;
  else if (subBeat === 'lower') camRoll = isMale ? 0.16 : -0.1;
  else if (subBeat === 'body') camRoll = Math.sin((p - 0.41) * 16) * (isMale ? 0.15 : 0.09);
  else if (subBeat === 'hair') camRoll = isMale ? -0.12 : 0.1;
  else if (subBeat === 'burst') camRoll = (1 - (p - 0.69) / 0.16) * (isMale ? 0.14 : -0.09);
  else if (subBeat === 'finisher') camRoll = isMale ? -0.05 : 0.04;

  // Dynamic dolly-zoom FOV kick (tight macro compress -> wide explosive reveal!)
  let fovOffset = 0;
  if (subBeat === 'awaken') fovOffset = 4 - (p / 0.11) * 5;
  else if (subBeat === 'eyes') fovOffset = -10;
  else if (subBeat === 'lower') fovOffset = 2;
  else if (subBeat === 'body') fovOffset = 5;
  else if (subBeat === 'hair') fovOffset = -6;
  else if (subBeat === 'burst') fovOffset = 12 * Math.sin(clamp01((p - 0.69) / 0.16) * Math.PI) + 4;
  else fovOffset = 1.5;

  const heroPitch =
    subBeat === 'burst'
      ? isMale
        ? -0.08
        : -0.05
      : subBeat === 'finisher'
      ? isMale
        ? -0.04
        : 0.02
      : 0;

  const emote: WingTransformEval['emote'] =
    phase === 'closeup'
      ? isMale
        ? 'float'
        : 'wink'
      : phase === 'ribbons' || phase === 'spin'
      ? 'twirl'
      : phase === 'wings' || phase === 'pose'
      ? isMale
        ? 'cheer'
        : 'cheer'
      : 'float';

  return {
    phase,
    subBeat,
    camCut,
    cutSnap,
    parts,
    ringY,
    ringAlpha,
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
    heroPitch,
    emote,
  };
}

/**
 * Evaluate full 3D anime Merfolk (Magical Girl / Magical Boy) transformation state at 0..1.
 */
export function evaluateMerfolkTransform(
  progress: number,
  form: 'female' | 'male' = 'female'
): MerfolkTransformEval {
  const p = clamp01(progress);
  const isMale = form === 'male';
  const phase = getMerfolkPhaseFromProgress(p);
  const subBeat = getSubBeat(p);
  const camCut = getCamCut(subBeat);

  // Tail forms from hips downward first, then bodice/armor, bracers, & crown/hair lock in
  const parts: MerfolkPartReveals = {
    tail: segReveal(p, 0.24, 0.46, isMale ? 1.55 : 1.85),
    outfit: segReveal(p, 0.44, 0.56, isMale ? 1.5 : 1.75),
    bracers: segReveal(p, 0.52, 0.63, isMale ? 1.6 : 1.85),
  };

  // Scan ring sweeps DOWN forging the scaled tail, then UP forging armor/crown
  let ringY = 0.78;
  let ringAlpha = 0;
  if (p >= 0.22 && p < 0.46) {
    const u = clamp01((p - 0.22) / 0.24);
    ringY = 0.92 - u * 0.88;
    ringAlpha = Math.sin(u * Math.PI * 0.88) * 0.98;
  } else if (p >= 0.46 && p <= 0.72) {
    const u = clamp01((p - 0.46) / 0.26);
    ringY = 0.22 + u * 1.24;
    ringAlpha = Math.sin(u * Math.PI) * 0.96;
  } else if (p > 0.72 && p < 0.88) {
    ringY = 0.62;
    ringAlpha = Math.max(0, 1 - (p - 0.72) / 0.16) * 0.45;
  }

  const backdropAlpha =
    p < 0.07
      ? easeOutQuart(p / 0.07)
      : p > 0.91
      ? Math.max(0, 1 - (p - 0.91) / 0.09)
      : 1.0;

  const helixAlpha =
    p < 0.11
      ? (p / 0.11) * 0.48
      : p < 0.23
      ? 0.48 + ((p - 0.11) / 0.12) * 0.42
      : p < 0.70
      ? 1.0
      : Math.max(0, 1 - (p - 0.70) / 0.18) * 1.0;

  const astrolabeAlpha =
    p < 0.08
      ? (p / 0.08) * 0.55
      : p < 0.87
      ? 0.72 + pulseBand(p, 0.41, 0.74) * 0.28
      : Math.max(0, 1 - (p - 0.87) / 0.13) * 0.72;

  const cocoonAlpha =
    p >= 0.58 && p < 0.72
      ? Math.pow((p - 0.58) / 0.14, 1.35) * 0.9
      : p >= 0.72 && p < 0.78
      ? Math.max(0, 1 - (p - 0.72) / 0.06) * 0.9
      : 0;

  const shardBurst = p >= 0.695 && p <= 0.96 ? clamp01((p - 0.695) / 0.265) : 0;

  const haloBurst =
    p < 0.69
      ? pulseBand(p, 0.57, 0.69) * 0.3
      : p <= 0.94
      ? Math.sin(clamp01((p - 0.69) / 0.25) * Math.PI * 0.85) * 0.95
      : Math.max(0, 1 - (p - 0.94) / 0.06) * 0.6;

  const pillarAlpha =
    p < 0.12
      ? Math.sin((p / 0.12) * Math.PI) * 0.6
      : p >= 0.68 && p <= 0.9
      ? Math.sin(((p - 0.68) / 0.22) * Math.PI) * 0.9
      : p >= 0.23 && p < 0.68
      ? 0.2 + pulseBand(p, 0.23, 0.68) * 0.25
      : 0;

  const runeAlpha =
    p < 0.09 ? p / 0.09 : p < 0.88 ? 0.96 : Math.max(0, 1 - (p - 0.88) / 0.12);

  const shockwave = p >= 0.695 && p <= 0.93 ? clamp01((p - 0.695) / 0.235) : 0;

  const glowBoost =
    pulseBand(p, 0.24, 0.46) * 0.95 +
    pulseBand(p, 0.44, 0.58) * 0.85 +
    pulseBand(p, 0.56, 0.69) * 1.15 +
    pulseBand(p, 0.69, 0.86) * 1.75;

  const cutFlash = Math.min(
    1,
    cutSpike(p, 0.0, 0.04) * 0.52 +
      cutSpike(p, 0.11, 0.032) * 0.38 +
      cutSpike(p, 0.56, 0.035) * 0.52 +
      cutSpike(p, 0.695, 0.065) * 0.92
  );

  const cutSnap =
    (p >= 0.11 && p < 0.128) ||
    (p >= 0.23 && p < 0.248) ||
    (p >= 0.41 && p < 0.428) ||
    (p >= 0.56 && p < 0.578) ||
    (p >= 0.695 && p < 0.715) ||
    (p >= 0.85 && p < 0.868);

  // Lift higher during tail reveal so the full undulating fluke clears the ground gracefully!
  const lift =
    p < 0.11
      ? easeOutQuart(p / 0.11) * 0.24
      : p < 0.46
      ? 0.24 + ((p - 0.11) / 0.35) * 0.42
      : 0.66 + Math.sin(clamp01((p - 0.46) / 0.54) * Math.PI) * 0.16;

  let spinYaw = 0;
  if (isMale) {
    if (p >= 0.23 && p < 0.45) {
      spinYaw = easeInOutCubic((p - 0.23) / 0.22) * Math.PI * 1.0;
    } else if (p >= 0.45 && p < 0.69) {
      spinYaw = Math.PI * 1.0 + easeInOutCubic((p - 0.45) / 0.24) * Math.PI * 3.0;
    } else if (p >= 0.69) {
      spinYaw = Math.PI * 4.0;
    }
  } else {
    if (p >= 0.23 && p < 0.45) {
      const u = (p - 0.23) / 0.22;
      spinYaw = u * u * Math.PI * 1.6;
    } else if (p >= 0.45 && p < 0.69) {
      const u = (p - 0.45) / 0.24;
      spinYaw = Math.PI * 1.6 + easeInOutCubic(u) * Math.PI * 4.4;
    } else if (p >= 0.69) {
      spinYaw = Math.PI * 6.0;
    }
  }

  let camRoll = 0;
  if (subBeat === 'eyes') camRoll = isMale ? 0.12 : -0.08;
  else if (subBeat === 'lower') camRoll = isMale ? -0.15 : 0.1;
  else if (subBeat === 'body') camRoll = Math.sin((p - 0.41) * 16) * (isMale ? -0.14 : 0.08);
  else if (subBeat === 'hair') camRoll = isMale ? 0.1 : -0.09;
  else if (subBeat === 'burst') camRoll = (1 - (p - 0.69) / 0.16) * (isMale ? -0.12 : 0.08);
  else if (subBeat === 'finisher') camRoll = isMale ? 0.04 : -0.03;

  let fovOffset = 0;
  if (subBeat === 'awaken') fovOffset = 4 - (p / 0.11) * 5;
  else if (subBeat === 'eyes') fovOffset = -9.5;
  else if (subBeat === 'lower') fovOffset = 2;
  else if (subBeat === 'body') fovOffset = 5;
  else if (subBeat === 'hair') fovOffset = -5.5;
  else if (subBeat === 'burst') fovOffset = 11.5 * Math.sin(clamp01((p - 0.69) / 0.16) * Math.PI) + 4;
  else fovOffset = 1.5;

  const heroPitch =
    subBeat === 'burst'
      ? isMale
        ? -0.07
        : -0.04
      : subBeat === 'finisher'
      ? isMale
        ? -0.03
        : 0.02
      : 0;

  const emote: MerfolkTransformEval['emote'] =
    phase === 'closeup'
      ? isMale
        ? 'float'
        : 'wink'
      : phase === 'currents' || phase === 'spin'
      ? 'twirl'
      : phase === 'tail' || phase === 'pose'
      ? 'cheer'
      : 'float';

  return {
    phase,
    subBeat,
    camCut,
    cutSnap,
    parts,
    ringY,
    ringAlpha,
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
    heroPitch,
    emote,
  };
}
