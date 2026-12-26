/**
 * Mochi Meadows 2: The Dawn Duet Core Game Engine
 * Starlit Archipelago (8 Islands), Five Layers (Ground, Sea, Sky, Glowdeep, Moon Road),
 * The Hollows & Kindness System, Companions, Sailing, Song-Weaving, Cottage & Hamlet.
 */

import { N, T, SEED, BIOME_NAMES, BIOME_COLORS, FISH_SPECIES } from './constants';
export { N, T, SEED, BIOME_NAMES, BIOME_COLORS, FISH_SPECIES };

export type CoatFinish = 'plush' | 'velvet' | 'pearl' | 'silk';
export type BodyTypeId = 'balanced' | 'slender' | 'athletic' | 'curvy' | 'broad' | 'plush';
export type CompanionId = 'none' | 'gloom' | 'gloria' | 'gary' | 'moth' | 'whale' | 'bee' | 'frog';
export type HouseDecorThemeId =
  | 'storybook'
  | 'paris_glam'
  | 'starlight_loft'
  | 'sakura_blossom'
  | 'mint_bakery'
  | 'sunlit_boho';

export interface PlayerLook {
  sp: string;
  col: string;
  c2: string;
  ac: string;
  eyeCol?: string;
  eyeCol2?: string;
  noseCol?: string;
  patCol?: string;
  hatCol?: string;
  cheeks?: number;
  eyeshadow?: string;
  eyeshadowCol?: string;
  eyeliner?: string;
  browStyle?: string;
  lipStyle?: string;
  lipCol?: string;
  faceDecal?: string;
  coatFinish?: CoatFinish;
  earScale?: number;
  tailScale?: number;
  chonk?: number;
  dye2?: string;
  bodyType?: BodyTypeId;
  size?: 'tiny' | 'small' | 'normal' | 'plump';
  hat: string;
  eyes: number;
  mouth: number;
  pat: number;
  out: number;
  outTop?: string;
  outBottom?: string;
  outLayer?: string;
  outShoes?: string;
  outCol1?: string;
  outCol2?: string;
  outCol3?: string;
  outPattern?: string;
  outFabricFinish?: string;
  outHemScale?: number;
  outFlareScale?: number;
  outPatternScale?: number;
  outNeckline?: string;
  outSleeveCut?: string;
  customGarmentId?: string;
  wingStyle?: string;
  wingShape?: string;
  wingCol1?: string;
  wingCol2?: string;
  wingGlowCol?: string;
  wingSize?: number;
  wingOpacity?: number;
  wingIridescent?: boolean;
  wingTransformOn?: boolean;
  wingOutfit?: string;
  wingOutfitCol1?: string;
  wingOutfitCol2?: string;
  wingOutfitOn?: boolean;
  wingAccOn?: boolean;
  wingGender?: 'auto' | 'female' | 'male';
  merfolkGender?: 'auto' | 'female' | 'male';
  merfolkTailStyle?: string;
  merfolkTailShape?: string;
  merfolkTailCol1?: string;
  merfolkTailCol2?: string;
  merfolkGlowCol?: string;
  merfolkIridescent?: boolean;
  merfolkOpaqueTail?: boolean;
  merfolkOutfit?: string;
  merfolkOutfitCol1?: string;
  merfolkOutfitCol2?: string;
  merfolkTransformOn?: boolean;
  hair?: string;
  hairCol?: string;
  hairMidCol?: string;
  hairTipCol?: string;
  hairGrad?: 'none' | 'sunset' | 'sakura' | 'ocean' | 'aurora' | 'ember' | 'cotton' | 'champagne' | 'prism';
  hairOmbre?: 'none' | 'classic' | 'dip' | 'roots' | 'balayage' | 'underdye' | 'halo';
  hairOmbrePos?: number;
  hairBraidHL?: 'none' | 'temple_pair' | 'side_accent' | 'crown_halo' | 'viking_rows' | 'beaded_plaits';
  hairBraidCol?: string;
  hairVol?: 'sleek' | 'natural' | 'full' | 'lush';
  hairFit?: 'auto' | 'male' | 'female';
  hairTex?: 'auto' | 'silky' | 'wavy' | 'curly' | 'coily' | 'feathered' | 'braided';
  hairAcc?: string;
  hairAccCol?: string;
  eyewear?: string;
  eyewearCol?: string;
  neckAcc?: string;
  jewelryCol?: string;
  studioBackdrop?: string;
  face: number;
  aura: number;
  companion?: CompanionId;
  name: string;
  isHollow?: boolean;
  hollowColorBloom?: number; // 0 = grey, 1 = radiant color
  hollowBloom?: number;
}

export interface Quest {
  g: string;      // Giver NPC name
  t: string;      // Title
  k: 'c' | 'd';   // 'c' = collect, 'd' = deliver
  it: string;     // Item icon
  n?: number;     // Target count
  to?: string;    // Delivery recipient NPC
  w: number;      // Layer (0 = ground, 1 = sea, 2 = sky, 3 = glowdeep, 4 = moonroad)
  d: string;      // Offer dialogue
  dl?: string;    // Recipient dialogue
  e: string;      // Complete dialogue
  l: string;      // Lore unlocked
  st: number;     // 0 = unaccepted, 1 = in progress, 2 = ready to turn in, 3 = completed
  c: number;      // Current collected count
}

export interface NPC {
  n: string;
  r: string;
  bi: number;
  sp: string;
  col: string;
  hat: string;
  g: string;
  t: [string, string][];
  i: string[];
  qp: string[];
  e: string;
  x: number;
  y: number;
  hx: number;
  hy: number;
  tx: number;
  ty: number;
  f: number;
  ph: number;
  h: number[];
  wt: number;
  cool: number;
  sayT: number;
  say?: string;
  wave: number;
  mv: number;
  go: number;
  met?: boolean;
  fr?: boolean;
  hearts?: number; // 0 to 5 friendship hearts in MM2
  near?: boolean;
  hist: [string, string][];
  sky?: boolean;
  sea?: boolean;
  glowdeep?: boolean;
  moonroad?: boolean;
  tree?: boolean;
  nq?: boolean;
  island?: string;
  at?: string;
  duetPartner?: boolean;
  weatherBehavior?: 'dancing' | 'sheltering' | 'stargazing' | 'shivering' | 'idle';
  weatherPoseY?: number;
  merchantType?: string;
  c2?: string;
  ac?: string;
  out?: number;
  outTop?: string;
  outBottom?: string;
  outLayer?: string;
  outShoes?: string;
  outCol1?: string;
  outCol2?: string;
  hair?: string;
  hairCol?: string;
  face?: number;
  pat?: number;
  eyes?: number;
  mouth?: number;
  bodyType?: BodyTypeId;
  cultureNote?: string;
}

export type WorldLayerId = 0 | 1 | 2 | 3 | 4;

export function getNpcLayer(
  npc: Pick<NPC, 'sea' | 'sky' | 'glowdeep' | 'moonroad'>
): WorldLayerId {
  if (npc.moonroad) return 4;
  if (npc.glowdeep) return 3;
  if (npc.sky) return 2;
  if (npc.sea) return 1;
  return 0;
}

export function getPlayerLayer(player: {
  dive?: boolean;
  sky?: boolean;
  glowdeep?: boolean;
  moonroad?: boolean;
}): WorldLayerId {
  if (player.moonroad) return 4;
  if (player.glowdeep) return 3;
  if (player.sky) return 2;
  if (player.dive) return 1;
  return 0;
}

export function isNpcOnPlayerLayer(
  npc: Pick<NPC, 'sea' | 'sky' | 'glowdeep' | 'moonroad'>,
  player: { dive?: boolean; sky?: boolean; glowdeep?: boolean; moonroad?: boolean }
): boolean {
  return getNpcLayer(npc) === getPlayerLayer(player);
}

export function hasNpcDialogue(npc: Pick<NPC, 'g' | 't'>): boolean {
  return Boolean(npc.g?.trim() || (npc.t && npc.t.length > 0));
}

export interface LoreEntry {
  id: string;
  t: string;
  x: string;
}

export interface HollowCreature {
  id: string;
  x: number;
  y: number;
  w?: number;
  name: string;
  type?: 'drifter' | 'ashen' | 'bubble' | 'thorn' | 'petal' | 'mirage' | 'frost' | 'stone' | 'echo';
  itemHeld?: string; // e.g. ribbon, teacup, button
  soothed: boolean;
  colorBloom?: number; // 0 to 1
  humPhrase?: number[];
  revealedName?: string;
  species?: string;
  color?: string;
  bloomT?: number;
  quote?: string;
}

export interface MemoryEcho {
  id: string;
  title: string;
  speaker: string;
  memory: string;
  x: number;
  y: number;
  w: number;
  got: boolean;
}

export interface MoonDiaryEntry {
  page: number;
  entry: string;
  found: boolean;
  x: number;
  y: number;
  w: number;
}

export interface ReveilleVerse {
  num: number;
  title: string;
  island: string;
  keeper: string;
  quote: string;
  origin: string;
  unlocked: boolean;
}

export type HouseRoomId =
  | 'living'
  | 'kitchen'
  | 'dining'
  | 'bedroom'
  | 'study'
  | 'conservatory'
  | 'bath'
  | 'observatory'
  | 'atelier'
  | 'tea_loft'
  | 'laundry'
  | 'lounge'
  | 'attic'
  | 'patio';

export type FurnitureAnimationKind =
  | 'steam'
  | 'glow'
  | 'sparkle'
  | 'heart'
  | 'notes'
  | 'petals'
  | 'bubbles'
  | 'bounce';

export interface CottageDecoration {
  id: string;
  x: number;
  y: number;
  name: string;
  icon: string;
  room?: HouseRoomId;
  lastInteractedAt?: number;
  interactionCount?: number;
}

export type HousePoseMode =
  | 'sit'
  | 'sleep'
  | 'bath'
  | 'read'
  | 'stargaze'
  | 'piano'
  | 'harp'
  | 'paint'
  | 'cook'
  | 'brew'
  | 'pantry'
  | 'icebox'
  | 'feast'
  | 'tea'
  | 'write'
  | 'tend_fire'
  | 'clock'
  | 'wind_box'
  | 'wardrobe'
  | 'mirror'
  | 'spin_globe'
  | 'orrery'
  | 'water'
  | 'plant'
  | 'birdbath'
  | 'feed_fish'
  | 'incense'
  | 'china';

export interface HouseLiveEffects {
  iceboxOpenUntil: number;
  kettleSteamUntil: number;
  ovenBakeUntil: number;
  mirrorSplashUntil: number;
  aquariumFeedUntil: number;
  wateringCanUntil: number;
  musicNotesUntil: number;
  telescopeGazeUntil: number;
  telescopeAzimuth?: number;
  telescopeAltitude?: number;
  mirrorAdmireUntil?: number;
  easelPaintUntil?: number;
  harpPlayUntil?: number;
  feastToastUntil?: number;
  wardrobeOpenUntil?: number;
  chinaOpenUntil?: number;
  pantryBounceUntil?: number;
  globeSpinUntil?: number;
  orrerySpinUntil?: number;
  birdbathRippleUntil?: number;
  clockChimeUntil?: number;
  fireplacePokeUntil?: number;
  scrollCraftUntil?: number;
  matchaSipUntil?: number;
  easelStrokeCount?: number;
  catPetUntil?: number;
  laundryBubblesUntil?: number;
  laundryFlutterUntil?: number;
  trophySpinUntil?: number;
  grillHotUntil?: number;
  carryUseUntil?: number;
}

export interface HousePoseState {
  mode: HousePoseMode;
  spotId: string;
  label: string;
  icon: string;
  x: number;
  y: number;
  elevationY: number;
  facingYaw: number;
  exitX: number;
  exitY: number;
  exitFloorY?: number;
  startedAt?: number;
  expiresAt?: number;
  onCompleteModal?: 'wardrobe' | 'songweaver' | 'mirror';
  onCompleteMirrorKind?: 'vanity_pearl' | 'bath_gold' | 'atelier_full';
}

export interface CottageState {
  decorationsPlaced: CottageDecoration[];
  gardenPlots: { seedType: string; stage: number; plantedAt: number }[];
  aquariumFish: string[];
  musicBoxSong: number[]; // note pitches from Song Weaver
  weatherWindow: string;
  fireplaceLit?: boolean;
  lampOn?: boolean;
  tubFilled?: boolean;
  bubbleBath?: boolean;
  bathScent?: 'lavender' | 'citrus' | 'rose';
  incenseLit?: boolean;
  ovenWarm?: boolean;
  decorTheme?: HouseDecorThemeId;
  lastInteractedFurnitureId?: string;
  furnitureInteractCount?: number;
  telescopeDiscoveries?: string[];
  carriedItem?: string | null;
  houseItemPositions?: Record<string, { x: number; y: number; z: number; floorY: number; rotY?: number }>;
  vinylPlaying?: boolean;
  atticChestOpen?: boolean;
  lampsOff?: Record<string, boolean>;
  fountainActive?: boolean;
}

export interface HamletResident {
  npcName: string;
  houseX: number;
  houseY: number;
  doorColor?: string;
  dialogue?: string;
  shopType?: string;
}

// Procedural Hash and Noise
export function hash(x: number, y: number, s: number = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + SEED, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function vn(x: number, y: number, s: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s);
  const b = hash(xi + 1, yi, s);
  const c = hash(xi, yi + 1, s);
  const d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, s: number): number {
  return (vn(x, y, s) * 0.5 + vn(x * 2, y * 2, s) * 0.25 + vn(x * 4, y * 4, s) * 0.125 + vn(x * 8, y * 8, s) * 0.0625) / 0.9375;
}

export function shadeColor(hex: string, percent: number): string {
  if (!hex || hex[0] !== '#') return hex;
  const cleanHex = hex.replace('#', '');
  const num = parseInt(cleanHex.length === 3 ? cleanHex.split('').map(c => c+c).join('') : cleanHex, 16);
  if (isNaN(num)) return hex;
  let r = (num >> 16) + Math.round(255 * percent);
  let g = ((num >> 8) & 0x00ff) + Math.round(255 * percent);
  let b = (num & 0x0000ff) + Math.round(255 * percent);
  r = Math.min(255, Math.max(0, r));
  g = Math.min(255, Math.max(0, g));
  b = Math.min(255, Math.max(0, b));
  return `rgb(${r},${g},${b})`;
}

// Particle System
export type ParticleShape = 'orb' | 'petal' | 'spark' | 'crystal' | 'leaf' | 'heart' | 'note' | 'ring';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  l: number;
  c: string;
  maxL?: number;
  z?: number;
  vz?: number;
  ax?: number;
  ay?: number;
  az?: number;
  drag?: number;
  swirl?: number;
  spin?: number;
  size?: number;
  shape?: ParticleShape;
}

export type TownArchStyle =
  | 'meadow'
  | 'coastal'
  | 'desert'
  | 'nordic'
  | 'blossom'
  | 'volcanic'
  | 'observatory'
  | 'apiary';

export interface Town {
  n: string;
  x: number;
  y: number;
  w: number; // 0 = ground, 1 = sea, 2 = sky, 3 = glowdeep, 4 = moonroad
  vis: number;
  island?: string;
  bi?: number;
  arch?: TownArchStyle;
  prosperity?: number; // 1 = Cozy Hamlet, 2 = Bustling Square, 3 = Grand Festival Bazaar
}

export interface StarGem {
  x: number;
  y: number;
  got: number;
}

export interface Pearl {
  x: number;
  y: number;
  got: number;
}

export interface Feather {
  x: number;
  y: number;
  got: number;
}

export interface DawnChime {
  x: number;
  y: number;
  got: number;
}

export interface Ring {
  x: number;
  y: number;
  got: number;
}

export interface FishAmbient {
  hx: number;
  hy: number;
  s: number;
  ph: number;
  R: number;
  c: string;
}

export interface QuestItem {
  q: Quest;
  x: number;
  y: number;
  w: number;
  got: number;
}

export interface BloomEffect {
  x: number;
  y: number;
  u: boolean;
  b: number;
  c: number;
  e: number;
}

export interface MagicRing {
  x: number;
  y: number;
  t: number;
  m: number;
  r: number;
  c: string;
}
