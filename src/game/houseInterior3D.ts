/**
 * Mochi Meadows 2 — Full 3D Mochi House Estate (6 Expanded Ground Rooms + 2nd-Story Observatory Loft)
 *
 * Architectural Floorplan (Local House Units; 1 unit = T = 40px, centered at HOUSE_ORIGIN_TX/TZ):
 *   North (dz = -12.0)
 *   ┌────────────────────────┬────────────────────────┬────────────────────────┐
 *   │        BEDROOM         │  STUDY & LIBRARY       │   BOTANICAL SUNROOM    │
 *   │    (-16.5 .. -5.5)     │   (+ Mezzanine Loft    │     (+5.5 .. +16.5)    │
 *   │     (-12.0 .. 0)       │    Observatory y=3.25) │     (-12.0 .. 0)       │
 *   ├──────── arch ──────────┼──────── arch ──────────┼──────── arch ──────────┤
 *   │   KITCHEN & TEA HALL   │   LIVING ROOM &        │    BATH & REEF SPA     │
 *   │    (-16.5 .. -5.5)     │     GRAND FOYER        │     (+5.5 .. +16.5)    │
 *   │      (0 .. +12.0)      │    (-5.5 .. +5.5)      │      (0 .. +12.0)      │
 *   └────────────────────────┴───── [FRONT DOOR] ─────┴────────────────────────┘
 *   South (dz = +12.0)
 */

import * as THREE from 'three';
import { T, WeatherId } from './constants';
import { CottageDecoration, CottageState, HouseLiveEffects, HousePoseMode, HousePoseState, HouseRoomId } from './engine';
import { ArchMaterialPack, TrackGeoFn, TrackMatFn } from './architecturePack3D';
import { getWorldCausticTexture, getWorldTextureSet } from './worldTextures3D';

export const HOUSE_ORIGIN_TX = 130;
export const HOUSE_ORIGIN_TZ = 130;
export const HOUSE_HALF_W = 16.5;
export const HOUSE_HALF_D = 12.0;
export const HOUSE_LOFT_ELEVATION = 3.25;

export const HOUSE_SPAWN_POS = {
  x: HOUSE_ORIGIN_TX * T,
  y: (HOUSE_ORIGIN_TZ + 9.8) * T,
};

export const HOUSE_DOOR_POS = {
  x: HOUSE_ORIGIN_TX * T,
  y: (HOUSE_ORIGIN_TZ + 11.2) * T,
};

interface LocalBoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minFloor?: number;
  maxFloor?: number;
}

const ROOM_LOCAL_BOUNDS: Record<
  HouseRoomId,
  { minX: number; maxX: number; minZ: number; maxZ: number; floorPadX: number; floorPadZ: number; elevY: number }
> = {
  bedroom: { minX: -16.5, maxX: -5.5, minZ: -12.0, maxZ: 0, floorPadX: 1.2, floorPadZ: 1.2, elevY: 0 },
  study: { minX: -5.5, maxX: 5.5, minZ: -12.0, maxZ: 0, floorPadX: 1.15, floorPadZ: 1.15, elevY: 0 },
  conservatory: { minX: 5.5, maxX: 16.5, minZ: -12.0, maxZ: 0, floorPadX: 1.1, floorPadZ: 1.1, elevY: 0 },
  kitchen: { minX: -16.5, maxX: -5.5, minZ: 0, maxZ: 12.0, floorPadX: 1.2, floorPadZ: 1.2, elevY: 0 },
  living: { minX: -5.5, maxX: 5.5, minZ: 0, maxZ: 12.0, floorPadX: 1.15, floorPadZ: 1.15, elevY: 0 },
  bath: { minX: 5.5, maxX: 16.5, minZ: 0, maxZ: 12.0, floorPadX: 1.15, floorPadZ: 1.15, elevY: 0 },
  observatory: { minX: -5.3, maxX: 5.3, minZ: -11.9, maxZ: -6.2, floorPadX: 1.0, floorPadZ: 0.9, elevY: HOUSE_LOFT_ELEVATION },
};

// Partition walls with generous arched doorways left open, plus immovable furniture footprints.
// Colliders honor elevation bands so ground-floor spaces under the 2nd-story Mezzanine Loft remain walkable!
const INTERIOR_COLLIDERS: LocalBoxCollider[] = [
  // Internal North-South partition along x = -5.5 (doorways at z = -4.0 and z = +6.0)
  { minX: -5.72, maxX: -5.28, minZ: -12.0, maxZ: -5.35 },
  { minX: -5.72, maxX: -5.28, minZ: -2.65, maxZ: 4.65 },
  { minX: -5.72, maxX: -5.28, minZ: 7.35, maxZ: 12.0 },

  // Internal North-South partition along x = +5.5 (doorways at z = -9.0 under loft, and z = +6.0)
  { minX: 5.28, maxX: 5.72, minZ: -12.0, maxZ: -10.35 },
  { minX: 5.28, maxX: 5.72, minZ: -7.65, maxZ: 4.65 },
  { minX: 5.28, maxX: 5.72, minZ: 7.35, maxZ: 12.0 },

  // Internal East-West partition along z = 0 (doorways at x = -11.0, x = 0, x = +11.0)
  { minX: -16.5, maxX: -12.35, minZ: -0.22, maxZ: 0.22 },
  { minX: -9.65, maxX: -1.35, minZ: -0.22, maxZ: 0.22 },
  { minX: 1.35, maxX: 9.65, minZ: -0.22, maxZ: 0.22 },
  { minX: 12.35, maxX: 16.5, minZ: -0.22, maxZ: 0.22 },

  // Grand Staircase stringer guard (keep players entering/exiting cleanly at south/north ends, block side drop when below)
  { minX: 3.38, maxX: 3.62, minZ: -5.85, maxZ: -0.75, minFloor: 0, maxFloor: 3.6 },

  // --- GROUND FLOOR: LIVING ROOM (x: -5.5..+5.5, z: 0..+12.0) ---
  { minX: -5.25, maxX: -3.45, minZ: 1.35, maxZ: 3.15, maxFloor: 2.2 }, // Brick Hearth Fireplace
  { minX: -1.45, maxX: 1.45, minZ: 2.0, maxZ: 3.25, maxFloor: 2.2 }, // Cloud Sofa
  { minX: 3.1, maxX: 4.85, minZ: 1.45, maxZ: 2.85, maxFloor: 2.2 }, // Upright Parlour Piano
  { minX: -4.2, maxX: -2.95, minZ: 5.05, maxZ: 6.25, maxFloor: 2.2 }, // Hearth Reading Armchair
  { minX: -0.78, maxX: 0.78, minZ: 4.98, maxZ: 5.82, maxFloor: 2.2 }, // Cedar Coffee Table
  { minX: 3.55, maxX: 4.85, minZ: 5.25, maxZ: 6.35, maxFloor: 2.2 }, // Music Box Parlor Table
  { minX: 1.75, maxX: 2.65, minZ: 5.15, maxZ: 6.05, maxFloor: 2.2 }, // Velvet Floor Cushion
  { minX: 3.9, maxX: 5.0, minZ: 9.25, maxZ: 10.35, maxFloor: 2.2 }, // Corner Potted Cherry Tree

  // --- GROUND FLOOR: KITCHEN (x: -16.5..-5.5, z: 0..+12.0) ---
  { minX: -16.25, maxX: -6.2, minZ: 0.45, maxZ: 1.85, maxFloor: 2.2 }, // Counter, Oven, Kettle, Spice Rack
  { minX: -16.2, maxX: -14.55, minZ: 5.9, maxZ: 7.75, maxFloor: 2.2 }, // Cold-Mist Icebox Fridge
  { minX: -12.0, maxX: -9.2, minZ: 5.15, maxZ: 7.25, maxFloor: 2.2 }, // Farmhouse Dining Table

  // --- GROUND FLOOR: BEDROOM (x: -16.5..-5.5, z: -12.0..0) ---
  { minX: -16.1, maxX: -14.3, minZ: -10.3, maxZ: -8.1, maxFloor: 2.2 }, // Carved Wardrobe
  { minX: -12.6, maxX: -9.4, minZ: -10.85, maxZ: -7.55, maxFloor: 2.2 }, // Four-Poster Bed
  { minX: -8.4, maxX: -7.1, minZ: -10.45, maxZ: -9.15, maxFloor: 2.2 }, // Bedside Lamp Nightstand
  { minX: -15.65, maxX: -13.55, minZ: -3.95, maxZ: -2.45, maxFloor: 2.2 }, // Pearl Vanity Dresser
  { minX: -9.85, maxX: -8.55, minZ: -4.25, maxZ: -2.95, maxFloor: 2.2 }, // Bedroom Pouf

  // --- GROUND FLOOR: STUDY & LIBRARY (x: -5.5..+5.5, z: -12.0..0) ---
  { minX: -4.65, maxX: -2.55, minZ: -11.75, maxZ: -10.65, maxFloor: 2.2 }, // West Bookcase
  { minX: 0.75, maxX: 2.85, minZ: -11.75, maxZ: -10.65, maxFloor: 2.2 }, // East Bookcase
  { minX: -2.35, maxX: 0.05, minZ: -5.15, maxZ: -3.65, maxFloor: 2.2 }, // Song Weaver Writing Desk
  { minX: -1.65, maxX: -0.75, minZ: -3.45, maxZ: -2.75, maxFloor: 2.2 }, // Carved Study Chair
  { minX: -4.35, maxX: -3.25, minZ: -3.35, maxZ: -2.25, maxFloor: 2.2 }, // Crystal Armillary Globe Pedestal
  { minX: -4.45, maxX: -3.15, minZ: -6.85, maxZ: -5.55, maxFloor: 2.2 }, // Scroll & Calligraphy Side Table

  // --- 2ND-STORY OBSERVATORY LOFT (y = 3.25; x: -5.3..+5.3, z: -11.9..-6.2) ---
  // Front balcony railing along z = -6.2 (leaving stairhead open at x = +3.65..+5.3)
  { minX: -5.5, maxX: 3.6, minZ: -6.35, maxZ: -5.95, minFloor: 2.0 },
  // Loft side perimeter when upstairs so Mochi cannot step off left/north walls
  { minX: -5.65, maxX: -5.15, minZ: -12.0, maxZ: -6.0, minFloor: 2.0 },
  { minX: 5.15, maxX: 5.65, minZ: -12.0, maxZ: -6.0, minFloor: 2.0 },
  // Telescope Tripod + Star Map Table + Stargaze Pouf
  { minX: 0.45, maxX: 1.95, minZ: -9.55, maxZ: -8.05, minFloor: 2.0 }, // Astronomical Telescope
  { minX: -4.25, maxX: -2.55, minZ: -11.0, maxZ: -9.4, minFloor: 2.0 }, // Star Map & Orrery Table
  { minX: -2.55, maxX: -1.45, minZ: -8.55, maxZ: -7.45, minFloor: 2.0 }, // Velvet Stargaze Pouf

  // --- GROUND FLOOR: CONSERVATORY (x: +5.5..+16.5, z: -12.0..0) ---
  { minX: 8.5, maxX: 15.0, minZ: -11.2, maxZ: -9.75, maxFloor: 2.2 }, // Potting Bench
  { minX: 14.1, maxX: 15.5, minZ: -5.5, maxZ: -3.5, maxFloor: 2.2 }, // Garden Bench
  { minX: 7.75, maxX: 9.05, minZ: -4.15, maxZ: -2.85, maxFloor: 2.2 }, // Rattan Swing Chair
  { minX: 10.55, maxX: 11.85, minZ: -5.85, maxZ: -4.55, maxFloor: 2.2 }, // Stone Birdbath Fountain

  // --- GROUND FLOOR: BATH & REEF SPA (x: +5.5..+16.5, z: 0..+12.0) ---
  { minX: 7.35, maxX: 9.1, minZ: 0.55, maxZ: 1.75, maxFloor: 2.2 }, // Ceramic Vanity Sink
  { minX: 13.05, maxX: 14.55, minZ: 1.35, maxZ: 2.65, maxFloor: 2.2 }, // Incense & Tea Tray Table
  { minX: 8.35, maxX: 11.25, minZ: 5.55, maxZ: 8.05, maxFloor: 2.2 }, // Cedar Soaking Tub
  { minX: 6.75, maxX: 7.65, minZ: 6.35, maxZ: 7.25, maxFloor: 2.2 }, // Cedar Bath Stool
  { minX: 14.4, maxX: 16.2, minZ: 4.1, maxZ: 8.3, maxFloor: 2.2 }, // Wall Aquarium Bench
];

export type HouseInteractionAction =
  | 'exit_house'
  | 'toggle_fireplace'
  | 'check_clock'
  | 'play_piano'
  | 'play_music_box'
  | 'lounge_sofa'
  | 'sit_hearth_chair'
  | 'sit_cushion'
  | 'bake_muffin'
  | 'brew_tea'
  | 'open_pantry'
  | 'icebox_snack'
  | 'sit_kitchen'
  | 'sit_dining_west'
  | 'rest_bed'
  | 'toggle_lamp'
  | 'open_wardrobe'
  | 'use_dresser'
  | 'sit_bedroom_pouf'
  | 'open_songweaver'
  | 'sit_study'
  | 'read_book'
  | 'spin_globe'
  | 'craft_scroll'
  | 'stargaze'
  | 'read_starmap'
  | 'sit_observatory'
  | 'water_sunroom'
  | 'open_sunroom'
  | 'sit_sunroom'
  | 'sit_swing'
  | 'touch_birdbath'
  | 'soak_tub'
  | 'toggle_bubbles'
  | 'toggle_tub'
  | 'sit_bath'
  | 'freshen_mirror'
  | 'toggle_incense'
  | 'open_aquarium';

export interface HousePoseSpot {
  mode: HousePoseMode;
  localX: number;
  localZ: number;
  elevationY: number;
  facingYaw: number;
  exitLocalX: number;
  exitLocalZ: number;
  exitFloorY?: number;
}

export interface HouseInteractable {
  id: HouseInteractionAction;
  label: string;
  icon: string;
  room: HouseRoomId;
  localX: number;
  localZ: number;
  floorY?: number;
  radius: number;
  poseSpot?: HousePoseSpot;
}

export const HOUSE_INTERACTABLES: HouseInteractable[] = [
  // Living Room
  { id: 'exit_house', label: 'Step Outside', icon: '🚪', room: 'living', localX: 0, localZ: 11.1, radius: 1.85 },
  { id: 'toggle_fireplace', label: 'Hearth Fire', icon: '🔥', room: 'living', localX: -3.95, localZ: 2.3, radius: 2.0 },
  { id: 'check_clock', label: 'Mantel Clock', icon: '🕰️', room: 'living', localX: -3.2, localZ: 3.1, radius: 1.5 },
  {
    id: 'lounge_sofa',
    label: 'Sit on Cloud Sofa',
    icon: '🛋️',
    room: 'living',
    localX: 0,
    localZ: 3.65,
    radius: 1.9,
    poseSpot: { mode: 'sit', localX: -0.35, localZ: 2.65, elevationY: 0.49, facingYaw: 0.12, exitLocalX: 0, exitLocalZ: 3.9 },
  },
  {
    id: 'sit_hearth_chair',
    label: 'Sit in Hearth Armchair',
    icon: '🪑',
    room: 'living',
    localX: -3.05,
    localZ: 6.3,
    radius: 1.85,
    poseSpot: { mode: 'sit', localX: -3.55, localZ: 5.65, elevationY: 0.44, facingYaw: 2.35, exitLocalX: -2.9, exitLocalZ: 6.6 },
  },
  {
    id: 'sit_cushion',
    label: 'Sit on Velvet Cushion',
    icon: '🟣',
    room: 'living',
    localX: 2.2,
    localZ: 5.6,
    radius: 1.55,
    poseSpot: { mode: 'sit', localX: 2.2, localZ: 5.6, elevationY: 0.25, facingYaw: -0.7, exitLocalX: 2.2, exitLocalZ: 6.8 },
  },
  { id: 'play_piano', label: 'Play Parlour Piano', icon: '🎹', room: 'living', localX: 3.95, localZ: 3.25, radius: 1.85 },
  { id: 'play_music_box', label: 'Play Music Box', icon: '🎠', room: 'living', localX: 4.1, localZ: 6.55, radius: 1.8 },

  // Kitchen & Bakery Hall
  { id: 'bake_muffin', label: 'Cloud Pastry Oven', icon: '🧁', room: 'kitchen', localX: -13.2, localZ: 2.2, radius: 1.95 },
  { id: 'brew_tea', label: 'Steep Copper Kettle', icon: '🫖', room: 'kitchen', localX: -10.0, localZ: 2.2, radius: 1.95 },
  { id: 'open_pantry', label: 'Pantry & Spice Shelf', icon: '🫙', room: 'kitchen', localX: -7.5, localZ: 2.2, radius: 1.8 },
  { id: 'icebox_snack', label: 'Cold-Mist Icebox', icon: '🍓', room: 'kitchen', localX: -14.1, localZ: 6.8, radius: 1.95 },
  {
    id: 'sit_kitchen',
    label: 'Sit at Dining Table (East)',
    icon: '🥐',
    room: 'kitchen',
    localX: -8.8,
    localZ: 6.2,
    radius: 1.85,
    poseSpot: { mode: 'sit', localX: -9.1, localZ: 6.2, elevationY: 0.48, facingYaw: -Math.PI / 2, exitLocalX: -8.2, exitLocalZ: 6.2 },
  },
  {
    id: 'sit_dining_west',
    label: 'Sit at Dining Table (West)',
    icon: '🍯',
    room: 'kitchen',
    localX: -12.4,
    localZ: 6.2,
    radius: 1.85,
    poseSpot: { mode: 'sit', localX: -12.1, localZ: 6.2, elevationY: 0.48, facingYaw: Math.PI / 2, exitLocalX: -13.0, exitLocalZ: 6.2 },
  },

  // Bedroom Suite
  {
    id: 'rest_bed',
    label: 'Sleep in Patchwork Bed',
    icon: '🛏️',
    room: 'bedroom',
    localX: -11.0,
    localZ: -6.9,
    radius: 2.3,
    poseSpot: { mode: 'sleep', localX: -11.0, localZ: -9.3, elevationY: 0.82, facingYaw: 0, exitLocalX: -11.0, exitLocalZ: -6.7 },
  },
  { id: 'open_wardrobe', label: 'Carved Wardrobe', icon: '👒', room: 'bedroom', localX: -14.2, localZ: -8.2, radius: 1.95 },
  { id: 'toggle_lamp', label: 'Bedside Lamp', icon: '💡', room: 'bedroom', localX: -7.75, localZ: -8.6, radius: 1.85 },
  { id: 'use_dresser', label: 'Pearl Vanity Dresser', icon: '🎀', room: 'bedroom', localX: -14.6, localZ: -2.0, radius: 1.8 },
  {
    id: 'sit_bedroom_pouf',
    label: 'Sit on Moon Pouf',
    icon: '🌙',
    room: 'bedroom',
    localX: -9.2,
    localZ: -3.6,
    radius: 1.55,
    poseSpot: { mode: 'sit', localX: -9.2, localZ: -3.6, elevationY: 0.34, facingYaw: 0.3, exitLocalX: -9.2, exitLocalZ: -2.4 },
  },

  // Ground Study & Library
  { id: 'open_songweaver', label: 'Song Weaver Desk', icon: '🎼', room: 'study', localX: -1.2, localZ: -5.45, radius: 1.85 },
  {
    id: 'sit_study',
    label: 'Read at Study Desk',
    icon: '📖',
    room: 'study',
    localX: -1.2,
    localZ: -2.45,
    radius: 1.8,
    poseSpot: { mode: 'read', localX: -1.2, localZ: -3.1, elevationY: 0.46, facingYaw: Math.PI, exitLocalX: -2.35, exitLocalZ: -2.7 },
  },
  { id: 'read_book', label: 'Archipelago Bookshelf', icon: '📚', room: 'study', localX: -3.6, localZ: -10.1, radius: 1.95 },
  { id: 'spin_globe', label: 'Spin Starlight Globe', icon: '🔮', room: 'study', localX: -3.8, localZ: -2.8, radius: 1.75 },
  { id: 'craft_scroll', label: 'Calligraphy Table', icon: '📜', room: 'study', localX: -3.8, localZ: -6.2, radius: 1.75 },

  // 2nd-Story Observatory Sky-Loft (floorY = 3.25)
  {
    id: 'stargaze',
    label: 'Look Through 3D Telescope',
    icon: '🔭',
    room: 'observatory',
    localX: 0.55,
    localZ: -8.6,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 2.1,
    poseSpot: {
      mode: 'stargaze',
      localX: 0.52,
      localZ: -8.45,
      elevationY: HOUSE_LOFT_ELEVATION,
      facingYaw: -0.75,
      exitLocalX: -0.25,
      exitLocalZ: -8.1,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },
  {
    id: 'read_starmap',
    label: 'Celestial Star Map & Orrery',
    icon: '🗺️',
    room: 'observatory',
    localX: -3.4,
    localZ: -9.15,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 1.9,
  },
  {
    id: 'sit_observatory',
    label: 'Sit on Stargaze Pouf',
    icon: '✨',
    room: 'observatory',
    localX: -2.0,
    localZ: -8.0,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 1.65,
    poseSpot: {
      mode: 'sit',
      localX: -2.0,
      localZ: -8.0,
      elevationY: HOUSE_LOFT_ELEVATION + 0.34,
      facingYaw: 2.75,
      exitLocalX: -1.1,
      exitLocalZ: -7.5,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },

  // Conservatory Sunroom
  { id: 'open_sunroom', label: 'Sunroom Planter Boxes', icon: '🌱', room: 'conservatory', localX: 10.6, localZ: -9.15, radius: 2.1 },
  { id: 'water_sunroom', label: 'Mist Sunroom Sprouts', icon: '🚿', room: 'conservatory', localX: 14.0, localZ: -9.15, radius: 2.0 },
  {
    id: 'sit_sunroom',
    label: 'Sit on Garden Bench',
    icon: '🌿',
    room: 'conservatory',
    localX: 13.6,
    localZ: -4.5,
    radius: 1.9,
    poseSpot: { mode: 'sit', localX: 14.78, localZ: -4.5, elevationY: 0.45, facingYaw: -Math.PI / 2, exitLocalX: 13.5, exitLocalZ: -4.5 },
  },
  {
    id: 'sit_swing',
    label: 'Lounge in Swing Chair',
    icon: '🪴',
    room: 'conservatory',
    localX: 8.4,
    localZ: -3.5,
    radius: 1.75,
    poseSpot: { mode: 'sit', localX: 8.4, localZ: -3.5, elevationY: 0.56, facingYaw: 0.4, exitLocalX: 9.5, exitLocalZ: -3.1 },
  },
  { id: 'touch_birdbath', label: 'Crystal Birdbath', icon: '⛲', room: 'conservatory', localX: 11.2, localZ: -5.2, radius: 1.8 },

  // Bath & Reef Spa
  { id: 'freshen_mirror', label: 'Vanity Basin & Mirror', icon: '🪞', room: 'bath', localX: 8.2, localZ: 2.1, radius: 1.8 },
  { id: 'toggle_incense', label: 'Cedar Incense Burner', icon: '🪔', room: 'bath', localX: 13.8, localZ: 2.9, radius: 1.75 },
  {
    id: 'soak_tub',
    label: 'Bathe in Cedar Tub',
    icon: '🛁',
    room: 'bath',
    localX: 9.8,
    localZ: 5.05,
    radius: 2.25,
    poseSpot: { mode: 'bath', localX: 9.8, localZ: 6.8, elevationY: 0.28, facingYaw: -0.22, exitLocalX: 9.8, exitLocalZ: 4.8 },
  },
  {
    id: 'sit_bath',
    label: 'Sit on Bath Stool',
    icon: '🪑',
    room: 'bath',
    localX: 7.2,
    localZ: 5.7,
    radius: 1.65,
    poseSpot: { mode: 'sit', localX: 7.2, localZ: 6.8, elevationY: 0.44, facingYaw: Math.PI / 2, exitLocalX: 7.2, exitLocalZ: 5.5 },
  },
  { id: 'open_aquarium', label: 'Saltwater Reef Tank', icon: '🐠', room: 'bath', localX: 13.8, localZ: 6.2, radius: 2.1 },
];

export function getHouseElevationForRoom(room: HouseRoomId): number {
  return ROOM_LOCAL_BOUNDS[room]?.elevY || 0;
}

/**
 * Computes the smooth floor elevation inside the 2-story house so walking up/down
 * the Grand Staircase (`x in [3.62, 5.28], z in [-0.6, -6.2]`) carries the Mochi cleanly between y=0 and y=3.25.
 */
export function resolveHouseElevation(worldX: number, worldY: number, currentFloorY = 0): number {
  const lx = worldX / T - HOUSE_ORIGIN_TX;
  const lz = worldY / T - HOUSE_ORIGIN_TZ;
  // On the Grand Staircase channel (along East Study wall)
  if (lx >= 3.6 && lx <= 5.32 && lz <= -0.55 && lz >= -6.25) {
    const t = Math.max(0, Math.min(1, (-0.6 - lz) / 5.55));
    return t * HOUSE_LOFT_ELEVATION;
  }
  // On 2nd-story Observatory Loft deck
  if (currentFloorY >= 2.0 && lx >= -5.45 && lx <= 5.45 && lz >= -12.0 && lz <= -6.1) {
    return HOUSE_LOFT_ELEVATION;
  }
  return 0;
}

export function getHouseRoomAt(worldX: number, worldY: number, floorY = 0): HouseRoomId {
  const lx = worldX / T - HOUSE_ORIGIN_TX;
  const lz = worldY / T - HOUSE_ORIGIN_TZ;
  if (floorY >= 2.1 && lx >= -5.5 && lx <= 5.5 && lz <= -5.8) {
    return 'observatory';
  }
  if (lz < 0) {
    if (lx < -5.5) return 'bedroom';
    if (lx > 5.5) return 'conservatory';
    return 'study';
  }
  if (lx < -5.5) return 'kitchen';
  if (lx > 5.5) return 'bath';
  return 'living';
}

export function getHouseRoomCenterWorld(room: HouseRoomId): { x: number; y: number; floorY: number } {
  const centers: Record<HouseRoomId, [number, number, number]> = {
    living: [0, 7.6, 0],
    kitchen: [-10.8, 4.1, 0],
    bedroom: [-11.0, -5.2, 0],
    study: [-1.1, -2.1, 0],
    conservatory: [10.8, -6.5, 0],
    bath: [10.6, 4.1, 0],
    observatory: [-0.8, -7.2, HOUSE_LOFT_ELEVATION],
  };
  const [lx, lz, fy] = centers[room];
  return {
    x: (HOUSE_ORIGIN_TX + lx) * T,
    y: (HOUSE_ORIGIN_TZ + lz) * T,
    floorY: fy,
  };
}

export function getNearestHouseInteractable(worldX: number, worldY: number, floorY = 0): HouseInteractable | null {
  const lx = worldX / T - HOUSE_ORIGIN_TX;
  const lz = worldY / T - HOUSE_ORIGIN_TZ;
  let best: HouseInteractable | null = null;
  let bestDist = Infinity;
  for (const item of HOUSE_INTERACTABLES) {
    const itemFloor = item.floorY || 0;
    if (Math.abs(floorY - itemFloor) > 1.85) continue;
    const d = Math.hypot(lx - item.localX, lz - item.localZ);
    if (d <= item.radius && d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

export function getNearbyHouseInteractables(worldX: number, worldY: number, floorY = 0): HouseInteractable[] {
  const lx = worldX / T - HOUSE_ORIGIN_TX;
  const lz = worldY / T - HOUSE_ORIGIN_TZ;
  const matches: { item: HouseInteractable; d: number }[] = [];
  for (const item of HOUSE_INTERACTABLES) {
    const itemFloor = item.floorY || 0;
    if (Math.abs(floorY - itemFloor) > 1.85) continue;
    const d = Math.hypot(lx - item.localX, lz - item.localZ);
    if (d <= item.radius) {
      matches.push({ item, d });
    }
  }
  matches.sort((a, b) => a.d - b.d);
  return matches.map((m) => m.item);
}

export function isHouseInteriorBlocked(worldX: number, worldY: number, floorY = 0): boolean {
  const lx = worldX / T - HOUSE_ORIGIN_TX;
  const lz = worldY / T - HOUSE_ORIGIN_TZ;
  const pad = 0.28;
  // Outer walls boundary
  if (
    lx < -HOUSE_HALF_W + 0.45 ||
    lx > HOUSE_HALF_W - 0.45 ||
    lz < -HOUSE_HALF_D + 0.45 ||
    lz > HOUSE_HALF_D - 0.45
  ) {
    return true;
  }
  for (let i = 0; i < INTERIOR_COLLIDERS.length; i++) {
    const c = INTERIOR_COLLIDERS[i];
    if (c.minFloor !== undefined && floorY < c.minFloor) continue;
    if (c.maxFloor !== undefined && floorY > c.maxFloor) continue;
    if (lx + pad > c.minX && lx - pad < c.maxX && lz + pad > c.minZ && lz - pad < c.maxZ) {
      return true;
    }
  }
  return false;
}

export function mapRoomPercentToHouseWorld(room: HouseRoomId, xPct: number, yPct: number): { x: number; y: number; z: number } {
  const b = ROOM_LOCAL_BOUNDS[room] || ROOM_LOCAL_BOUNDS.living;
  const nx = Math.max(0.08, Math.min(0.92, xPct / 100));
  const nz = Math.max(0.15, Math.min(0.9, yPct / 100));
  const lx = b.minX + b.floorPadX + nx * (b.maxX - b.minX - b.floorPadX * 2);
  const lz = b.minZ + b.floorPadZ + nz * (b.maxZ - b.minZ - b.floorPadZ * 2);
  return { x: lx, y: b.elevY + 0.03, z: lz };
}

export const HOUSE_ROOM_LOCAL_CENTERS: Record<HouseRoomId, { x: number; y: number; z: number }> = {
  living: { x: 0, y: 0, z: 6.0 },
  kitchen: { x: -11.0, y: 0, z: 6.0 },
  bedroom: { x: -11.0, y: 0, z: -6.0 },
  study: { x: -0.5, y: 0, z: -4.5 },
  conservatory: { x: 11.0, y: 0, z: -6.0 },
  bath: { x: 11.0, y: 0, z: 6.0 },
  observatory: { x: 0, y: HOUSE_LOFT_ELEVATION, z: -8.9 },
};

export function unmapHouseWorldToRoomPercent(
  room: HouseRoomId,
  localX: number,
  localZ: number
): { x: number; y: number } {
  const b = ROOM_LOCAL_BOUNDS[room] || ROOM_LOCAL_BOUNDS.living;
  const spanX = Math.max(0.1, b.maxX - b.minX - b.floorPadX * 2);
  const spanZ = Math.max(0.1, b.maxZ - b.minZ - b.floorPadZ * 2);
  const nx = Math.max(0.08, Math.min(0.92, (localX - (b.minX + b.floorPadX)) / spanX));
  const nz = Math.max(0.15, Math.min(0.9, (localZ - (b.minZ + b.floorPadZ)) / spanZ));
  return {
    x: Math.round(nx * 100),
    y: Math.round(nz * 100),
  };
}

export interface HouseInteriorHandle {
  group: THREE.Group;
  setCutaway: (cutaway: boolean) => void;
  getRaycastTargets: () => THREE.Object3D[];
  update: (
    time: number,
    cottage: CottageState | undefined,
    weatherId: WeatherId,
    aquariumFishList: string[],
    poseState?: HousePoseState | null,
    liveEffects?: HouseLiveEffects | null
  ) => void;
  dispose: () => void;
}

interface PlacedDecoEntry {
  key: string;
  mesh: THREE.Group;
  baseY: number;
  lastTrigger: number;
}

export function buildHouseInterior3D(
  pack: ArchMaterialPack,
  trackGeo: TrackGeoFn,
  trackMat: TrackMatFn
): HouseInteriorHandle {
  const root = new THREE.Group();
  const cutawayWallGroup = new THREE.Group();
  const ceilingGroup = new THREE.Group();
  const staticRaycastTargets: THREE.Object3D[] = [];
  const allRaycastTargets: THREE.Object3D[] = [];
  const tagInteractable = <T extends THREE.Object3D>(obj: T, action: HouseInteractionAction): T => {
    obj.userData.houseAction = action;
    staticRaycastTargets.push(obj);
    return obj;
  };
  root.add(cutawayWallGroup, ceilingGroup);

  // Materials dedicated to architectural interior
  const wallTex = getWorldTextureSet('wallpaper', 3.5, 1.5);
  const wainscotTex = getWorldTextureSet('wainscot', 5, 1);
  const oakTex = getWorldTextureSet('hardwoodOak', 4, 4);
  const walnutTex = getWorldTextureSet('hardwoodWalnut', 4, 4);
  const ceramicTex = getWorldTextureSet('ceramicTile');
  const flagstoneTex = getWorldTextureSet('flagstone', 3.2, 3.2);
  const spaTex = getWorldTextureSet('spaTile', 4, 4);
  const brickTex = getWorldTextureSet('brick', 2, 3);
  const grassTex = getWorldTextureSet('foliage', 18, 15);
  const quiltTex = getWorldTextureSet('quilt', 2.4, 2.4);
  const fabricTex = getWorldTextureSet('cushionFabric', 2.4, 2.4);
  const leafTex = getWorldTextureSet('foliage');
  const flowerTex = getWorldTextureSet('flower');

  const warmWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5e9,
      roughness: 0.85,
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.01,
    })
  );
  const wainscotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9b396,
      roughness: 0.72,
      map: wainscotTex.map,
      bumpMap: wainscotTex.bumpMap,
      bumpScale: 0.022,
    })
  );
  const kitchenWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff9ee,
      roughness: 0.84,
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.01,
    })
  );
  const bedroomWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6eaf8,
      roughness: 0.84,
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.01,
    })
  );
  const studyWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xefe1d1,
      roughness: 0.82,
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.01,
    })
  );
  const bathWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe8f6f8,
      roughness: 0.78,
      map: spaTex.map,
      bumpMap: spaTex.bumpMap,
      bumpScale: 0.016,
    })
  );

  const oakFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc5926b,
      roughness: 0.68,
      map: oakTex.map,
      bumpMap: oakTex.bumpMap,
      bumpScale: 0.022,
    })
  );
  const walnutFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8e5d3e,
      roughness: 0.64,
      map: walnutTex.map,
      bumpMap: walnutTex.bumpMap,
      bumpScale: 0.022,
    })
  );
  const lavenderFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd3a98d,
      roughness: 0.68,
      map: oakTex.map,
      bumpMap: oakTex.bumpMap,
      bumpScale: 0.02,
    })
  );
  const tileCreamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4dec8,
      roughness: 0.52,
      map: ceramicTex.map,
      bumpMap: ceramicTex.bumpMap,
      bumpScale: 0.014,
    })
  );
  const tileTerraMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xde9e79,
      roughness: 0.58,
      map: ceramicTex.map,
      bumpMap: ceramicTex.bumpMap,
      bumpScale: 0.014,
    })
  );
  const flagstoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc4beb4,
      roughness: 0.78,
      map: flagstoneTex.map,
      bumpMap: flagstoneTex.bumpMap,
      bumpScale: 0.032,
    })
  );
  const spaTileMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdccbb8,
      roughness: 0.56,
      map: spaTex.map,
      bumpMap: spaTex.bumpMap,
      bumpScale: 0.02,
    })
  );
  const yardGrassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x62bd6b,
      roughness: 0.9,
      map: grassTex.map,
      bumpMap: grassTex.bumpMap,
      bumpScale: 0.022,
    })
  );

  const ironMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x456e62, roughness: 0.42, metalness: 0.45 }));
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd2f5ff,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  const brickMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc47360,
      roughness: 0.86,
      map: brickTex.map,
      bumpMap: brickTex.bumpMap,
      bumpScale: 0.036,
    })
  );
  const creamCabinetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3e2,
      roughness: 0.64,
      map: fabricTex.map,
      bumpMap: fabricTex.bumpMap,
      bumpScale: 0.008,
    })
  );
  const pastelPinkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffb8cf,
      roughness: 0.56,
      map: quiltTex.map,
      bumpMap: quiltTex.bumpMap,
      bumpScale: 0.018,
    })
  );
  const sofaCreamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffdfe9,
      roughness: 0.64,
      map: fabricTex.map,
      bumpMap: fabricTex.bumpMap,
      bumpScale: 0.016,
    })
  );
  const mintFridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa4e4e7, roughness: 0.32, metalness: 0.12 }));
  const softPlumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc5a8f2,
      roughness: 0.72,
      map: quiltTex.map,
      bumpMap: quiltTex.bumpMap,
      bumpScale: 0.02,
    })
  );
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x42ad65,
      roughness: 0.68,
      map: leafTex.map,
      bumpMap: leafTex.bumpMap,
      bumpScale: 0.022,
    })
  );
  const cherryPetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xff8ab5, roughness: 0.55, map: flowerTex.map })
  );
  const pianoEbonyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2f2136, roughness: 0.28, metalness: 0.15 })
  );
  const noteGeo = trackGeo(new THREE.OctahedronGeometry(0.06, 0));

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    parent.add(m);
    return m;
  };

  // === 0. SURROUNDING SUNLIT GARDEN APRON ===
  const gardenApron = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(54, 44)), yardGrassMat);
  gardenApron.rotation.x = -Math.PI / 2;
  gardenApron.position.set(0, -0.06, 0);
  gardenApron.receiveShadow = true;
  root.add(gardenApron);

  const flowerBedGeo = trackGeo(new THREE.SphereGeometry(0.22, 7, 5));
  for (let i = 0; i < 24; i++) {
    const fx = 17.5 + (i % 3) * 0.8;
    const fz = -11.0 + i * 0.92;
    const bush = new THREE.Mesh(flowerBedGeo, leafMat);
    bush.position.set(fx, 0.09, fz);
    const bloom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 6, 5)), i % 2 === 0 ? cherryPetalMat : pack.gold);
    bloom.position.set(fx, 0.25, fz);
    root.add(bush, bloom);
  }

  // Stone foundation plinth
  addBox(root, HOUSE_HALF_W * 2 + 0.8, 0.14, HOUSE_HALF_D * 2 + 0.8, 0, -0.105, 0, pack.masonry, false, true);

  // === 1. EXPANSIVE 11x12 FLOORS FOR ALL 6 GROUND ROOMS ===
  // Living Room (-5.5..5.5, 0..12.0)
  addBox(root, 10.96, 0.03, 11.96, 0, -0.015, 6.0, oakFloorMat, false, true);
  // Kitchen (-16.5..-5.5, 0..12.0) — 12x12 terracotta & cream checkerboard
  const checkW = 10.96 / 12;
  const checkD = 11.96 / 12;
  const checkTileGeo = trackGeo(new THREE.BoxGeometry(checkW - 0.012, 0.03, checkD - 0.012));
  for (let cx = 0; cx < 12; cx++) {
    for (let cz = 0; cz < 12; cz++) {
      const tile = new THREE.Mesh(checkTileGeo, (cx + cz) % 2 === 0 ? tileCreamMat : tileTerraMat);
      tile.position.set(-16.48 + (cx + 0.5) * checkW, -0.015, 0.02 + (cz + 0.5) * checkD);
      tile.receiveShadow = true;
      root.add(tile);
    }
  }
  // Bedroom (-16.5..-5.5, -12.0..0)
  addBox(root, 10.96, 0.03, 11.96, -11.0, -0.015, -6.0, lavenderFloorMat, false, true);
  // Study & Library (-5.5..5.5, -12.0..0)
  addBox(root, 10.96, 0.03, 11.96, 0, -0.015, -6.0, walnutFloorMat, false, true);
  // Sunroom Conservatory (5.5..16.5, -12.0..0)
  addBox(root, 10.96, 0.03, 11.96, 11.0, -0.015, -6.0, flagstoneMat, false, true);
  // Bath & Reef Spa (5.5..16.5, 0..12.0)
  addBox(root, 10.96, 0.03, 11.96, 11.0, -0.015, 6.0, spaTileMat, false, true);

  // === 2. ARCHITECTURAL WALLS, WAINSCOTING & TWO-STORY OBSERVATORY WALLS ===
  const wallH = 3.15;
  const upperStudyWallH = 6.2; // Taller Study/Observatory north tower walls
  const wainscotH = 0.96;
  const addWallSegment = (
    parent: THREE.Object3D,
    len: number,
    thick: number,
    x: number,
    z: number,
    rotY: number,
    upperMat: THREE.Material,
    customH = wallH
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    addBox(g, len, wainscotH, thick + 0.03, 0, wainscotH * 0.5, 0, wainscotMat, true, true);
    addBox(g, len + 0.04, 0.07, thick + 0.07, 0, wainscotH + 0.035, 0, pack.timber, false, true);
    addBox(g, len, customH - wainscotH, thick, 0, wainscotH + (customH - wainscotH) * 0.5, 0, upperMat, true, true);
    addBox(g, len + 0.04, 0.08, thick + 0.06, 0, customH + 0.04, 0, pack.timber, false, false);
    parent.add(g);
    return g;
  };

  const addDoorwayFrame = (x: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    addBox(g, 0.18, 2.38, 0.4, -1.26, 1.19, 0, pack.timber, true, true);
    addBox(g, 0.18, 2.38, 0.4, 1.26, 1.19, 0, pack.timber, true, true);
    addBox(g, 2.7, 0.7, 0.28, 0, 2.78, 0, warmWallMat, true, true);
    addBox(g, 2.8, 0.15, 0.42, 0, 2.38, 0, pack.timber, true, true);
    addBox(g, 2.48, 0.025, 0.4, 0, 0.016, 0, pack.timber, false, true);
    root.add(g);
  };

  // North Outer Wall (z = -12.0): Bedroom | Study+Observatory | Conservatory Glass Wall
  addWallSegment(root, 10.96, 0.3, -11.02, -12.0, 0, bedroomWallMat);
  // Study North Lower Wall + 2nd-story Observatory Panoramic Star-Bay Window
  addWallSegment(root, 10.96, 0.3, 0.0, -12.0, 0, studyWallMat, 3.25);
  // 2nd-story Observatory North Bay Window Frame (y = 3.25..6.2)
  addBox(root, 10.96, 0.55, 0.3, 0, 3.525, -12.0, wainscotMat, true, true);
  addBox(root, 10.96, 2.25, 0.06, 0, 4.92, -12.0, glassMat, false, false);
  for (const mx of [-5.35, -2.7, 0, 2.7, 5.35]) {
    addBox(root, 0.12, 2.45, 0.18, mx, 4.95, -12.0, pack.timber, true, false);
  }
  addBox(root, 11.1, 0.14, 0.24, 0, 6.18, -12.0, pack.timber, true, false);
  // Conservatory North Glasshouse Wall (z = -12.0, x = +5.5..+16.5)
  addBox(root, 10.96, 0.68, 0.3, 11.02, 0.34, -12.0, pack.masonry, true, true);
  addBox(root, 10.96, 2.45, 0.06, 11.02, 1.9, -12.0, glassMat, false, false);
  for (const mx of [5.62, 8.3, 11.0, 13.7, 16.42]) {
    addBox(root, 0.11, 2.52, 0.15, mx, 1.93, -12.0, ironMat, true, false);
  }
  addBox(root, 11.02, 0.12, 0.2, 11.02, 3.18, -12.0, ironMat, true, false);

  // West Outer Wall (x = -16.5)
  addWallSegment(root, 11.7, 0.3, -16.5, -6.0, Math.PI / 2, bedroomWallMat);
  addWallSegment(root, 11.7, 0.3, -16.5, 6.0, Math.PI / 2, kitchenWallMat);

  // East Outer Wall (x = +16.5): Conservatory Glasshouse + Bath Spa Wall
  addBox(root, 0.3, 0.68, 11.7, 16.5, 0.34, -6.0, pack.masonry, true, true);
  addBox(root, 0.06, 2.45, 11.7, 16.5, 1.9, -6.0, glassMat, false, false);
  for (const mz of [-11.84, -8.8, -5.8, -2.8, -0.16]) {
    addBox(root, 0.15, 2.52, 0.11, 16.5, 1.93, mz, ironMat, true, false);
  }
  addBox(root, 0.2, 0.12, 11.76, 16.5, 3.18, -6.0, ironMat, true, false);
  addWallSegment(root, 11.7, 0.3, 16.5, 6.0, Math.PI / 2, bathWallMat);

  // South Front Outer Wall (z = +12.0): Low front baseboard + Cutaway Upper Wall
  addBox(root, 14.9, 0.36, 0.28, -9.05, 0.18, 12.0, wainscotMat, true, true);
  addBox(root, 14.9, 0.36, 0.28, 9.05, 0.18, 12.0, wainscotMat, true, true);
  const addCutawayFrontWall = (len: number, cx: number, upperMat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, 12.0);
    addBox(g, len, wainscotH - 0.36, 0.26, 0, 0.36 + (wainscotH - 0.36) * 0.5, 0, wainscotMat, true, true);
    addBox(g, len + 0.02, 0.07, 0.31, 0, wainscotH + 0.035, 0, pack.timber, false, true);
    addBox(g, len, wallH - wainscotH, 0.25, 0, wainscotH + (wallH - wainscotH) * 0.5, 0, upperMat, true, true);
    addBox(g, len + 0.02, 0.08, 0.3, 0, wallH + 0.04, 0, pack.timber, false, false);
    cutawayWallGroup.add(g);
  };
  addCutawayFrontWall(10.8, -11.0, kitchenWallMat);
  addCutawayFrontWall(4.1, -3.45, warmWallMat);
  addCutawayFrontWall(4.1, 3.45, warmWallMat);
  addCutawayFrontWall(10.8, 11.0, bathWallMat);

  // Front Entrance Door (x = 0, z = +12.0) + Welcome Mat
  addBox(root, 0.18, 0.36, 0.32, -1.25, 0.18, 12.0, pack.timber);
  addBox(root, 0.18, 0.36, 0.32, 1.25, 0.18, 12.0, pack.timber);
  addBox(cutawayWallGroup, 2.3, 2.38, 0.18, 0, 1.19, 12.0, pack.copper, true, true);
  addBox(cutawayWallGroup, 2.6, 0.72, 0.26, 0, 2.79, 12.0, warmWallMat, true, true);
  addBox(cutawayWallGroup, 0.18, 2.02, 0.32, -1.25, 1.38, 12.0, pack.timber);
  addBox(cutawayWallGroup, 0.18, 2.02, 0.32, 1.25, 1.38, 12.0, pack.timber);
  const doorHandle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 6)), pack.gold);
  doorHandle.position.set(0.85, 1.1, 11.86);
  cutawayWallGroup.add(doorHandle);

  const welcomeMatGroup = tagInteractable(new THREE.Group(), 'exit_house');
  welcomeMatGroup.position.set(0, 0, 11.1);
  addBox(welcomeMatGroup, 2.2, 0.035, 1.15, 0, 0.022, 0, pastelPinkMat, false, true);
  addBox(welcomeMatGroup, 1.7, 0.04, 0.78, 0, 0.032, 0, pack.gold, false, true);
  root.add(welcomeMatGroup);

  // Internal Partition Walls
  // x = -5.5 (Bedroom <-> Study at z = -4.0; Kitchen <-> Living at z = +6.0)
  addWallSegment(root, 6.65, 0.26, -5.5, -8.68, Math.PI / 2, bedroomWallMat);
  addWallSegment(root, 7.3, 0.26, -5.5, 1.0, Math.PI / 2, warmWallMat);
  addWallSegment(root, 4.65, 0.26, -5.5, 9.68, Math.PI / 2, kitchenWallMat);
  addDoorwayFrame(-5.5, -4.0, Math.PI / 2);
  addDoorwayFrame(-5.5, 6.0, Math.PI / 2);
  // 2nd-story West Loft Wall above Bedroom partition (x = -5.5, z = -12.0..-6.0, y = 3.15..6.2)
  addBox(root, 0.26, upperStudyWallH - wallH, 6.0, -5.5, wallH + (upperStudyWallH - wallH) * 0.5, -9.0, studyWallMat);

  // x = +5.5 (Study <-> Conservatory at z = -9.0 under loft; Living <-> Bath at z = +6.0)
  addWallSegment(root, 1.65, 0.26, 5.5, -11.18, Math.PI / 2, studyWallMat);
  addWallSegment(root, 12.3, 0.26, 5.5, -1.5, Math.PI / 2, warmWallMat);
  addWallSegment(root, 4.65, 0.26, 5.5, 9.68, Math.PI / 2, bathWallMat);
  addDoorwayFrame(5.5, -9.0, Math.PI / 2);
  addDoorwayFrame(5.5, 6.0, Math.PI / 2);
  // 2nd-story East Loft Wall above Conservatory partition (x = +5.5, z = -12.0..-6.0, y = 3.15..6.2)
  addBox(root, 0.26, upperStudyWallH - wallH, 6.0, 5.5, wallH + (upperStudyWallH - wallH) * 0.5, -9.0, studyWallMat);

  // z = 0 (Bedroom <-> Kitchen at x = -11.0; Study <-> Living at x = 0; Conservatory <-> Bath at x = +11.0)
  addWallSegment(root, 4.15, 0.26, -14.42, 0, 0, kitchenWallMat);
  addWallSegment(root, 8.3, 0.26, -5.5, 0, 0, warmWallMat);
  addWallSegment(root, 8.3, 0.26, 5.5, 0, 0, warmWallMat);
  addWallSegment(root, 4.15, 0.26, 14.42, 0, 0, bathWallMat);
  addDoorwayFrame(-11.0, 0, 0);
  addDoorwayFrame(0, 0, 0);
  addDoorwayFrame(11.0, 0, 0);

  // Ceiling Rafters, Hanging Lanterns & Sunroom/Observatory Glass Roof (visible when cutaway is false)
  for (const bz of [-9.0, -3.5, 3.5, 9.0]) {
    addBox(ceilingGroup, 21.8, 0.16, 0.24, -5.5, 3.25, bz, pack.timber, false, false);
  }
  addBox(ceilingGroup, 22.0, 0.14, 24.0, -5.5, 3.4, 0, warmWallMat, false, true);
  addBox(ceilingGroup, 11.0, 0.08, 12.0, 11.0, 3.28, -6.0, glassMat, false, false);
  // Observatory Sky-Dome Glass Roof over 2nd-story loft
  addBox(ceilingGroup, 11.2, 0.12, 6.2, 0, 6.26, -9.0, glassMat, false, false);
  const ceilLanternGeo = trackGeo(new THREE.SphereGeometry(0.28, 10, 8));
  for (const [lx, ly, lz] of [
    [0, 3.1, 6.0],
    [-11.0, 3.1, 6.0],
    [-11.0, 3.1, -6.0],
    [-1.0, 3.1, -3.2],
    [11.0, 3.1, 6.0],
    [0, 6.05, -9.0],
  ]) {
    addBox(ceilingGroup, 0.04, 0.55, 0.04, lx, ly - 0.3, lz, pack.timber, false, false);
    const lOrb = new THREE.Mesh(ceilLanternGeo, pack.warmWindow);
    lOrb.position.set(lx, ly - 0.62, lz);
    ceilingGroup.add(lOrb);
  }

  // === 3. ROOM 1: GRAND LIVING ROOM & FOYER (x: -5.5..+5.5, z: 0..+12.0) ===
  const braidedTex = getWorldTextureSet('braidedRug');
  const rugOuterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      map: braidedTex.map,
      bumpMap: braidedTex.bumpMap,
      bumpScale: 0.024,
    })
  );
  const rugTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe67099, roughness: 0.9 }));
  const braidedRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.65, 2.65, 0.035, 28)), rugOuterMat);
  braidedRug.scale.set(1.25, 1, 0.9);
  braidedRug.position.set(-0.2, 0.025, 5.8);
  braidedRug.receiveShadow = true;
  const rugBorder = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.58, 0.075, 6, 30)), rugTrimMat);
  rugBorder.rotation.x = Math.PI / 2;
  rugBorder.scale.set(1.25, 0.9, 1);
  rugBorder.position.set(-0.2, 0.035, 5.8);
  root.add(braidedRug, rugBorder);

  // Brick Hearth Fireplace (West Living Wall: x = -4.35, z = 2.25)
  const hearthGroup = tagInteractable(new THREE.Group(), 'toggle_fireplace');
  hearthGroup.position.set(-4.35, 0, 2.25);
  addBox(hearthGroup, 1.75, 0.18, 1.68, 0.12, 0.09, 0, pack.masonry);
  addBox(hearthGroup, 1.4, 2.95, 1.45, 0, 1.475, 0, brickMat);
  addBox(hearthGroup, 1.62, 0.15, 1.62, 0.06, 1.62, 0, pack.timber);
  const fireBackMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x221720, roughness: 0.95 }));
  addBox(hearthGroup, 0.28, 0.94, 0.96, 0.62, 0.62, 0, fireBackMat);
  addBox(hearthGroup, 0.14, 0.96, 0.16, 0.7, 0.62, -0.54, pack.masonry);
  addBox(hearthGroup, 0.14, 0.96, 0.16, 0.7, 0.62, 0.54, pack.masonry);
  addBox(hearthGroup, 0.16, 0.18, 1.24, 0.7, 1.14, 0, pack.masonry);

  const logHGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.72, 8));
  logHGeo.rotateX(Math.PI / 2);
  const log1 = new THREE.Mesh(logHGeo, pack.timber);
  log1.position.set(0.64, 0.27, 0);
  const log2 = new THREE.Mesh(logHGeo, pack.timber);
  log2.position.set(0.68, 0.34, 0.1);
  log2.rotation.y = 0.34;
  const emberBed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.06, 0.74)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4500, emissiveIntensity: 0.95 }))
  );
  emberBed.position.set(0.66, 0.21, 0);
  hearthGroup.add(log1, log2, emberBed);

  // Interactive Mantel Grandfather Clock (clickable 'check_clock')
  const mantelClockG = tagInteractable(new THREE.Group(), 'check_clock');
  mantelClockG.position.set(-4.15, 1.7, 2.35);
  addBox(mantelClockG, 0.22, 0.42, 0.28, 0, 0.21, 0, walnutFloorMat);
  const mantelClockFace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14)), creamCabinetMat);
  mantelClockFace.rotation.z = Math.PI / 2;
  mantelClockFace.position.set(0.11, 0.25, 0);
  const clockHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.08, 0.015)), pack.darkSlate);
  clockHand.position.set(0.145, 0.28, 0);
  mantelClockG.add(mantelClockFace, clockHand);
  root.add(mantelClockG);

  const candle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 8)), creamCabinetMat);
  candle.position.set(0.28, 1.8, -0.45);
  const candleFlame = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 6, 6)), pack.gold);
  candleFlame.position.set(0.28, 1.95, -0.45);
  hearthGroup.add(candle, candleFlame);

  const flameMat1 = trackMat(new THREE.MeshBasicMaterial({ color: 0xff7b33, transparent: true, opacity: 0.92 }));
  const flameMat2 = trackMat(new THREE.MeshBasicMaterial({ color: 0xffdf66, transparent: true, opacity: 0.95 }));
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0.66, 0.38, 0);
  const fCone1 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.2, 0.54, 7)), flameMat1);
  fCone1.position.y = 0.22;
  const fCone2 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.12, 0.38, 7)), flameMat2);
  fCone2.position.set(0.02, 0.18, 0.07);
  flameGroup.add(fCone1, fCone2);
  const hearthSparks: THREE.Mesh[] = [];
  const sparkGeo = trackGeo(new THREE.SphereGeometry(0.028, 5, 5));
  for (let sp = 0; sp < 4; sp++) {
    const sm = new THREE.Mesh(sparkGeo, flameMat2);
    sm.position.set(0.66, 0.5 + sp * 0.13, (sp - 1.5) * 0.13);
    hearthGroup.add(sm);
    hearthSparks.push(sm);
  }
  hearthGroup.add(flameGroup);
  const hearthLight = new THREE.PointLight(0xff9f45, 2.6, 12.5, 1.35);
  hearthLight.position.set(1.15, 0.85, 0);
  hearthGroup.add(hearthLight);
  root.add(hearthGroup);

  // Oversized Cloud Sofa (x = 0, z = 2.65)
  const sofaGroup = tagInteractable(new THREE.Group(), 'lounge_sofa');
  sofaGroup.position.set(0, 0, 2.65);
  addBox(sofaGroup, 2.75, 0.34, 1.0, 0, 0.26, 0, pastelPinkMat);
  addBox(sofaGroup, 2.75, 0.66, 0.28, 0, 0.68, -0.36, pastelPinkMat);
  addBox(sofaGroup, 0.3, 0.54, 1.04, -1.32, 0.48, 0, pastelPinkMat);
  addBox(sofaGroup, 0.3, 0.54, 1.04, 1.32, 0.48, 0, pastelPinkMat);
  addBox(sofaGroup, 1.12, 0.18, 0.84, -0.58, 0.47, 0.06, sofaCreamMat);
  addBox(sofaGroup, 1.12, 0.18, 0.84, 0.58, 0.47, 0.06, sofaCreamMat);
  addBox(sofaGroup, 0.58, 0.05, 0.92, 0.8, 0.58, 0.05, softPlumMat);
  const pillowGold = addBox(sofaGroup, 0.36, 0.3, 0.15, -0.88, 0.66, -0.1, pack.gold);
  pillowGold.rotation.z = 0.22;
  const pillowMint = addBox(sofaGroup, 0.34, 0.28, 0.15, 0.92, 0.65, -0.08, mintFridgeMat);
  pillowMint.rotation.z = -0.18;
  root.add(sofaGroup);

  // Upright Pastel-Timber Parlour Piano & Bench (x = +3.95, z = 2.15, clickable 'play_piano')
  const pianoGroup = tagInteractable(new THREE.Group(), 'play_piano');
  pianoGroup.position.set(3.95, 0, 2.15);
  addBox(pianoGroup, 1.56, 1.32, 0.62, 0, 0.66, -0.14, walnutFloorMat);
  addBox(pianoGroup, 1.62, 0.14, 0.42, 0, 0.72, 0.24, walnutFloorMat); // Keyboard shelf
  addBox(pianoGroup, 1.44, 0.06, 0.24, 0, 0.8, 0.26, creamCabinetMat); // White keys
  for (let bk = -5; bk <= 5; bk++) {
    if (bk % 3 === 0) continue;
    addBox(pianoGroup, 0.055, 0.045, 0.14, bk * 0.12, 0.83, 0.2, pianoEbonyMat);
  }
  addBox(pianoGroup, 0.56, 0.04, 0.34, 0, 1.06, 0.18, creamCabinetMat); // Sheet music stand
  addBox(pianoGroup, 0.95, 0.1, 0.36, 0, 0.46, 0.68, pack.timber); // Piano bench
  addBox(pianoGroup, 0.9, 0.06, 0.32, 0, 0.52, 0.68, softPlumMat);
  for (const [bx, bz] of [[-0.4, 0.54], [0.4, 0.54], [-0.4, 0.82], [0.4, 0.82]]) {
    addBox(pianoGroup, 0.07, 0.44, 0.07, bx, 0.22, bz, walnutFloorMat);
  }
  const pianoNotes: THREE.Mesh[] = [];
  const pianoNoteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff8ab5, transparent: true, opacity: 0.9 }));
  for (let pn = 0; pn < 4; pn++) {
    const pnm = new THREE.Mesh(noteGeo, pianoNoteMat);
    pnm.visible = false;
    pianoGroup.add(pnm);
    pianoNotes.push(pnm);
  }
  root.add(pianoGroup);

  // Hearth Wingback Armchair (x = -3.55, z = 5.65)
  const armchairGroup = tagInteractable(new THREE.Group(), 'sit_hearth_chair');
  armchairGroup.position.set(-3.55, 0, 5.65);
  armchairGroup.rotation.y = 2.35;
  addBox(armchairGroup, 1.02, 0.28, 0.96, 0, 0.24, 0, pack.shingleCoral);
  addBox(armchairGroup, 1.02, 0.68, 0.22, 0, 0.66, -0.37, pack.shingleCoral);
  addBox(armchairGroup, 0.18, 0.46, 0.9, -0.46, 0.44, 0.02, pack.shingleCoral);
  addBox(armchairGroup, 0.18, 0.46, 0.9, 0.46, 0.44, 0.02, pack.shingleCoral);
  addBox(armchairGroup, 0.72, 0.14, 0.72, 0, 0.42, 0.06, creamCabinetMat);
  for (const [ax, az] of [[-0.38, -0.36], [0.38, -0.36], [-0.38, 0.36], [0.38, 0.36]]) {
    addBox(armchairGroup, 0.09, 0.14, 0.09, ax, 0.07, az, pack.timber);
  }
  root.add(armchairGroup);

  // Plush Velvet Floor Cushion (x = +2.2, z = 5.6, clickable 'sit_cushion')
  const velvetCushion = tagInteractable(new THREE.Group(), 'sit_cushion');
  velvetCushion.position.set(2.2, 0, 5.6);
  const vcDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.54, 0.24, 16)), softPlumMat);
  vcDisc.position.y = 0.12;
  const vcButton = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), pack.gold);
  vcButton.position.y = 0.25;
  velvetCushion.add(vcDisc, vcButton);
  root.add(velvetCushion);

  // Cedar Coffee Table (x = 0, z = 5.4)
  const coffeeTable = new THREE.Group();
  coffeeTable.position.set(0, 0, 5.4);
  addBox(coffeeTable, 1.46, 0.09, 0.76, 0, 0.4, 0, pack.timber);
  for (const [cx, cz] of [[-0.6, -0.28], [0.6, -0.28], [-0.6, 0.28], [0.6, 0.28]]) {
    addBox(coffeeTable, 0.09, 0.38, 0.09, cx, 0.19, cz, walnutFloorMat);
  }
  addBox(coffeeTable, 0.36, 0.05, 0.26, -0.3, 0.47, 0.05, softPlumMat);
  const ctCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.06, 0.13, 10)), creamCabinetMat);
  ctCup.position.set(0.32, 0.51, -0.02);
  const ctVase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.095, 0.18, 10)), mintFridgeMat);
  ctVase.position.set(0.04, 0.53, -0.08);
  const ctBloom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 8, 6)), cherryPetalMat);
  ctBloom.position.set(0.04, 0.66, -0.08);
  coffeeTable.add(ctCup, ctVase, ctBloom);
  root.add(coffeeTable);

  // Side Table & Spinning Carousel Music Box (x = 4.2, z = 5.8)
  const musicTableGroup = tagInteractable(new THREE.Group(), 'play_music_box');
  musicTableGroup.position.set(4.2, 0, 5.8);
  addBox(musicTableGroup, 1.04, 0.1, 0.84, 0, 0.62, 0, pack.timber);
  for (const [lx, lz] of [[-0.42, -0.32], [0.42, -0.32], [-0.42, 0.32], [0.42, 0.32]]) {
    addBox(musicTableGroup, 0.09, 0.58, 0.09, lx, 0.29, lz, pack.timber);
  }
  const mbBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.27, 0.25, 12)), pastelPinkMat);
  mbBase.position.y = 0.79;
  const mbCanopy = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.29, 0.25, 12)), pack.shingleCoral);
  mbCanopy.position.y = 1.08;
  const mbSpire = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 6)), pack.gold);
  mbSpire.position.y = 1.24;
  const musicBoxRotor = new THREE.Group();
  musicBoxRotor.position.y = 0.94;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 6)), pack.gold);
    pole.position.set(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15);
    musicBoxRotor.add(pole);
  }
  const musicNoteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9 }));
  const musicNoteMotes: THREE.Mesh[] = [];
  for (let n = 0; n < 4; n++) {
    const nm = new THREE.Mesh(noteGeo, musicNoteMat);
    nm.visible = false;
    musicTableGroup.add(nm);
    musicNoteMotes.push(nm);
  }
  musicTableGroup.add(mbBase, mbCanopy, mbSpire, musicBoxRotor);
  root.add(musicTableGroup);

  // Corner Potted Blossom Tree (x = 4.45, z = 9.8)
  const cornerPotG = new THREE.Group();
  cornerPotG.position.set(4.45, 0, 9.8);
  const cPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.24, 0.4, 10)), pack.copper);
  cPot.position.y = 0.2;
  const cStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.56, 6)), pack.timber);
  cStem.position.y = 0.58;
  const cCrown1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.38, 10, 8)), leafMat);
  cCrown1.position.set(0, 0.96, 0);
  const cCrown2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 8, 6)), cherryPetalMat);
  cCrown2.position.set(0.18, 1.12, 0.12);
  cornerPotG.add(cPot, cStem, cCrown1, cCrown2);
  root.add(cornerPotG);

  // Framed Meadow Landscape Painting + Weather Picture Window
  const livingArt = new THREE.Group();
  livingArt.position.set(-2.3, 1.85, 0.18);
  addBox(livingArt, 1.32, 0.88, 0.06, 0, 0, 0, pack.timber);
  addBox(livingArt, 1.14, 0.72, 0.07, 0, 0, 0.01, mintFridgeMat);
  const artSun = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.12, 12)), pack.gold);
  artSun.position.set(-0.26, 0.14, 0.05);
  const artHill = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.3, 14, 0, Math.PI)), leafMat);
  artHill.position.set(0.12, -0.26, 0.052);
  livingArt.add(artSun, artHill);
  root.add(livingArt);

  const weatherWinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7bc6f7, emissive: 0x3b8ed6, emissiveIntensity: 0.45, roughness: 0.2 })
  );
  const weatherWinGroup = new THREE.Group();
  weatherWinGroup.position.set(2.35, 1.82, 0.18);
  addBox(weatherWinGroup, 1.56, 1.28, 0.08, 0, 0, 0, pack.timber);
  const weatherPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.36, 1.08)), weatherWinMat);
  weatherPane.position.z = 0.045;
  addBox(weatherWinGroup, 0.06, 1.1, 0.05, 0, 0, 0.04, pack.timber);
  addBox(weatherWinGroup, 1.38, 0.06, 0.05, 0, 0, 0.04, pack.timber);
  addBox(weatherWinGroup, 1.66, 0.1, 0.22, 0, -0.64, 0.08, pack.timber);
  weatherWinGroup.add(weatherPane);
  root.add(weatherWinGroup);

  // === 4. ROOM 2: KITCHEN & TEA HALL (x: -16.5..-5.5, z: 0..+12.0) ===
  const kitchenCounter = new THREE.Group();
  kitchenCounter.position.set(-11.25, 0, 1.15);
  addBox(kitchenCounter, 9.6, 0.9, 1.15, 0, 0.45, 0, creamCabinetMat);
  addBox(kitchenCounter, 9.75, 0.1, 1.24, 0, 0.95, 0, pack.timber);
  addBox(kitchenCounter, 9.4, 0.68, 0.04, 0, 1.34, -0.82, tileCreamMat, false, true);

  // Spice & Pantry Shelf Zone (East end of counter: local offset +3.75 -> world x = -7.5, clickable 'open_pantry')
  const pantryShelf = tagInteractable(new THREE.Group(), 'open_pantry');
  pantryShelf.position.set(3.75, 0, 0);
  addBox(pantryShelf, 2.2, 0.08, 0.42, 0, 1.82, -0.36, pack.timber);
  for (let j = 0; j < 5; j++) {
    const jar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.24, 8)),
      j % 3 === 0 ? pastelPinkMat : j % 3 === 1 ? leafMat : pack.gold
    );
    jar.position.set(-0.82 + j * 0.41, 1.98, -0.36);
    pantryShelf.add(jar);
  }
  kitchenCounter.add(pantryShelf);

  // Pink Cloud Pastry Oven (offset -1.95 -> x = -13.2, clickable 'bake_muffin')
  const stoveZone = tagInteractable(new THREE.Group(), 'bake_muffin');
  stoveZone.position.set(-1.95, 0, 0);
  addBox(stoveZone, 1.52, 0.98, 1.2, 0, 0.49, 0.04, pastelPinkMat);
  const ovenWindowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b2a40, emissive: 0xff8c2b, emissiveIntensity: 0.28, roughness: 0.2 })
  );
  addBox(stoveZone, 1.04, 0.52, 0.06, 0, 0.46, 0.62, ovenWindowMat);
  addBox(stoveZone, 0.92, 0.05, 0.06, 0, 0.76, 0.65, pack.gold);
  const ovenMuffinTray = new THREE.Group();
  ovenMuffinTray.position.set(0, 0.35, 0.59);
  const muffinGeo = trackGeo(new THREE.SphereGeometry(0.09, 8, 6));
  for (let mf = -1; mf <= 1; mf++) {
    const muffin = new THREE.Mesh(muffinGeo, pack.gold);
    muffin.position.set(mf * 0.24, 0, 0);
    muffin.scale.set(1, 0.8, 0.6);
    ovenMuffinTray.add(muffin);
  }
  stoveZone.add(ovenMuffinTray);
  const stoveBurnerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2f2535, emissive: 0xff6b24, emissiveIntensity: 0.16, roughness: 0.4 })
  );
  for (const [bx, bz] of [[-0.32, -0.2], [0.32, -0.2], [-0.32, 0.22], [0.32, 0.22]]) {
    const burner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.2, 0.04, 14)), stoveBurnerMat);
    burner.position.set(bx, 1.01, bz);
    stoveZone.add(burner);
  }
  for (let kb = 0; kb < 4; kb++) {
    const knob = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 8)), pack.gold);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(-0.45 + kb * 0.3, 0.86, 0.65);
    stoveZone.add(knob);
  }
  const ovenHood = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.86, 0.68, 4)), creamCabinetMat);
  ovenHood.position.set(0, 2.34, -0.08);
  ovenHood.rotation.y = Math.PI / 4;
  stoveZone.add(ovenHood);
  kitchenCounter.add(stoveZone);

  // Copper Kettle & Tea Prep Station (offset +1.25 -> x = -10.0, clickable 'brew_tea')
  const teaStation = tagInteractable(new THREE.Group(), 'brew_tea');
  teaStation.position.set(1.25, 0, 0);
  const teaBurner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.27, 0.04, 14)), stoveBurnerMat);
  teaBurner.position.set(-0.25, 1.01, 0.08);
  const kettle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.23, 12, 10)), pack.copper);
  kettle.position.set(-0.25, 1.21, 0.08);
  kettle.scale.set(1.1, 0.88, 1.1);
  const kettleHandle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.03, 6, 14, Math.PI)), pack.darkSlate);
  kettleHandle.position.set(-0.25, 1.37, 0.08);
  const kettleSpout = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.05, 0.18, 8)), pack.copper);
  kettleSpout.position.set(-0.02, 1.26, 0.08);
  kettleSpout.rotation.z = -0.65;
  const teaCupCounter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.06, 0.11, 10)), creamCabinetMat);
  teaCupCounter.position.set(0.45, 1.06, 0.14);
  const teaCupSaucer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.12, 0.025, 12)), pastelPinkMat);
  teaCupSaucer.position.set(0.45, 1.01, 0.14);
  const kettleSteamMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
  const kettleSteams: THREE.Mesh[] = [];
  const kSteamGeo = trackGeo(new THREE.SphereGeometry(0.085, 7, 6));
  for (let ks = 0; ks < 4; ks++) {
    const ksm = new THREE.Mesh(kSteamGeo, kettleSteamMat);
    ksm.position.set(0.0, 1.4 + ks * 0.14, 0.08);
    teaStation.add(ksm);
    kettleSteams.push(ksm);
  }
  teaStation.add(teaBurner, kettle, kettleHandle, kettleSpout, teaCupCounter, teaCupSaucer);
  kitchenCounter.add(teaStation);

  // Hanging Copper Skillet Rack
  addBox(kitchenCounter, 2.2, 0.05, 0.05, 0.0, 2.08, -0.6, pack.copper);
  for (let p = 0; p < 3; p++) {
    const pan = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.13, 0.04, 12)), pack.copper);
    pan.rotation.x = Math.PI / 2;
    pan.position.set(-0.6 + p * 0.6, 1.76, -0.58);
    const stem = addBox(kitchenCounter, 0.03, 0.26, 0.02, -0.6 + p * 0.6, 1.94, -0.58, pack.darkSlate);
    kitchenCounter.add(pan, stem);
  }
  root.add(kitchenCounter);

  // Cold-Mist Icebox Fridge (West Kitchen Wall: x = -15.4, z = 6.8)
  const fridgeGroup = tagInteractable(new THREE.Group(), 'icebox_snack');
  fridgeGroup.position.set(-15.4, 0, 6.8);
  addBox(fridgeGroup, 0.24, 2.25, 1.38, -0.48, 1.125, 0, mintFridgeMat);
  addBox(fridgeGroup, 1.06, 2.25, 0.12, -0.04, 1.125, -0.62, mintFridgeMat);
  addBox(fridgeGroup, 1.06, 2.25, 0.12, -0.04, 1.125, 0.62, mintFridgeMat);
  addBox(fridgeGroup, 1.1, 0.16, 1.38, -0.04, 2.17, 0, mintFridgeMat);
  addBox(fridgeGroup, 1.1, 0.2, 1.38, -0.04, 0.1, 0, mintFridgeMat);
  const frostGlowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6fbff, emissive: 0x8be4ff, emissiveIntensity: 0.72, roughness: 0.25 })
  );
  addBox(fridgeGroup, 0.06, 1.88, 1.08, -0.34, 1.12, 0, frostGlowMat, false, false);
  addBox(fridgeGroup, 0.8, 0.05, 1.08, 0.04, 1.44, 0, glassMat, false, false);
  addBox(fridgeGroup, 0.8, 0.05, 1.08, 0.04, 0.8, 0, glassMat, false, false);
  const milkBottle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.085, 0.3, 10)), creamCabinetMat);
  milkBottle.position.set(0.06, 1.61, -0.26);
  const berryBowl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 8, 6)), cherryPetalMat);
  berryBowl.scale.set(1, 0.65, 1);
  berryBowl.position.set(0.1, 1.54, 0.2);
  const jamJar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 8)), pack.gold);
  jamJar.position.set(0.08, 0.94, -0.16);
  const frostMelon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 6)), leafMat);
  frostMelon.position.set(0.08, 0.96, 0.24);
  fridgeGroup.add(milkBottle, berryBowl, jamJar, frostMelon);
  const fridgeDoorPivot = new THREE.Group();
  fridgeDoorPivot.position.set(0.54, 0, -0.62);
  addBox(fridgeDoorPivot, 0.12, 2.08, 1.3, 0, 1.14, 0.62, mintFridgeMat);
  addBox(fridgeDoorPivot, 0.08, 0.44, 0.08, 0.08, 1.64, 1.06, creamCabinetMat);
  addBox(fridgeDoorPivot, 0.08, 0.54, 0.08, 0.08, 0.94, 1.06, creamCabinetMat);
  fridgeGroup.add(fridgeDoorPivot);
  const frostMistMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xdff9ff, transparent: true, opacity: 0.48 }));
  const frostMists: THREE.Mesh[] = [];
  for (let fm = 0; fm < 3; fm++) {
    const fmesh = new THREE.Mesh(kSteamGeo, frostMistMat);
    fmesh.visible = false;
    fridgeGroup.add(fmesh);
    frostMists.push(fmesh);
  }
  root.add(fridgeGroup);

  // Expansive Farmhouse Dining Table & Twin Stools (x = -10.6, z = 6.2)
  const bTableGroup = tagInteractable(new THREE.Group(), 'sit_kitchen');
  bTableGroup.position.set(-10.6, 0, 6.2);
  addBox(bTableGroup, 2.25, 0.11, 1.48, 0, 0.74, 0, pack.timber);
  for (const [tx, tz] of [[-0.92, -0.58], [0.92, -0.58], [-0.92, 0.58], [0.92, 0.58]]) {
    addBox(bTableGroup, 0.1, 0.72, 0.1, tx, 0.36, tz, walnutFloorMat);
  }
  const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.22, 0.04, 12)), creamCabinetMat);
  plate.position.set(-0.32, 0.81, 0.14);
  const croissant = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.1, 0.048, 6, 10, Math.PI * 1.2)), pack.gold);
  croissant.rotation.x = Math.PI / 2;
  croissant.position.set(-0.32, 0.85, 0.14);
  const mug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.075, 0.15, 10)), pastelPinkMat);
  mug.position.set(0.36, 0.86, -0.14);
  bTableGroup.add(plate, croissant, mug);
  // East Dining Stool (paired with sit_kitchen)
  const stoolE = new THREE.Group();
  stoolE.position.set(1.5, 0, 0);
  const stoolTopE = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.26, 0.08, 12)), pastelPinkMat);
  stoolTopE.position.y = 0.46;
  const stoolLegE = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 0.44, 8)), pack.timber);
  stoolLegE.position.y = 0.22;
  stoolE.add(stoolTopE, stoolLegE);
  bTableGroup.add(stoolE);
  root.add(bTableGroup);

  // West Dining Stool (separate clickable target 'sit_dining_west')
  const stoolW = tagInteractable(new THREE.Group(), 'sit_dining_west');
  stoolW.position.set(-12.1, 0, 6.2);
  const stoolTopW = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.26, 0.08, 12)), softPlumMat);
  stoolTopW.position.y = 0.46;
  const stoolLegW = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 0.44, 8)), pack.timber);
  stoolLegW.position.y = 0.22;
  stoolW.add(stoolTopW, stoolLegW);
  root.add(stoolW);

  // === 5. ROOM 3: BEDROOM SUITE (x: -16.5..-5.5, z: -12.0..0) ===
  const bedRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.3, 2.3, 0.03, 24)), softPlumMat);
  bedRug.position.set(-11.0, 0.02, -5.2);
  bedRug.scale.set(1.25, 1, 0.88);
  bedRug.receiveShadow = true;
  root.add(bedRug);

  // Carved Timber Wardrobe (x = -15.2, z = -9.2)
  const wardrobeGroup = tagInteractable(new THREE.Group(), 'open_wardrobe');
  wardrobeGroup.position.set(-15.2, 0, -9.2);
  addBox(wardrobeGroup, 1.32, 2.42, 1.95, 0, 1.21, 0, pack.timber);
  addBox(wardrobeGroup, 0.08, 2.05, 0.85, 0.66, 1.2, -0.46, walnutFloorMat);
  addBox(wardrobeGroup, 0.08, 2.05, 0.85, 0.66, 1.2, 0.46, walnutFloorMat);
  const knobGeo = trackGeo(new THREE.SphereGeometry(0.05, 6, 6));
  const k1 = new THREE.Mesh(knobGeo, pack.gold);
  k1.position.set(0.72, 1.2, -0.12);
  const k2 = new THREE.Mesh(knobGeo, pack.gold);
  k2.position.set(0.72, 1.2, 0.12);
  wardrobeGroup.add(k1, k2);
  root.add(wardrobeGroup);

  // Grand Four-Poster Patchwork Bed (x = -11.0, z = -9.2)
  const bedGroup = tagInteractable(new THREE.Group(), 'rest_bed');
  bedGroup.position.set(-11.0, 0, -9.2);
  addBox(bedGroup, 2.85, 0.48, 2.95, 0, 0.28, 0, pack.timber);
  addBox(bedGroup, 2.85, 1.28, 0.2, 0, 0.92, -1.45, walnutFloorMat);
  addBox(bedGroup, 2.62, 0.3, 2.72, 0, 0.58, 0.02, creamCabinetMat);
  addBox(bedGroup, 2.64, 0.24, 1.82, 0, 0.7, 0.45, pastelPinkMat);
  addBox(bedGroup, 2.28, 0.04, 1.05, 0, 0.83, 0.62, pack.gold);
  addBox(bedGroup, 0.9, 0.22, 0.52, -0.65, 0.8, -0.98, creamCabinetMat);
  addBox(bedGroup, 0.9, 0.22, 0.52, 0.65, 0.8, -0.98, creamCabinetMat);
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.1, 2.38, 8));
  const finialGeo = trackGeo(new THREE.SphereGeometry(0.095, 8, 6));
  for (const [px, pz] of [[-1.38, -1.42], [1.38, -1.42], [-1.38, 1.42], [1.38, 1.42]]) {
    const p = new THREE.Mesh(postGeo, pack.timber);
    p.position.set(px, 1.19, pz);
    p.castShadow = true;
    const fin = new THREE.Mesh(finialGeo, pack.gold);
    fin.position.set(px, 2.52, pz);
    bedGroup.add(p, fin);
  }
  addBox(bedGroup, 2.92, 0.18, 3.0, 0, 2.38, 0, pastelPinkMat);
  addBox(bedGroup, 2.66, 0.08, 0.32, 0, 0.8, -0.32, creamCabinetMat);
  for (const sx of [-0.3, 0.3]) {
    const slip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 8, 6)), pastelPinkMat);
    slip.scale.set(0.85, 0.45, 1.45);
    slip.position.set(-11.0 + sx, 0.06, -7.25);
    root.add(slip);
  }
  const sleepMoteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.82 }));
  const sleepMotes: THREE.Mesh[] = [];
  for (let m = 0; m < 4; m++) {
    const sm = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 1)), sleepMoteMat);
    sm.position.set(-11.0 + (m - 1.5) * 0.24, 1.45 + m * 0.18, -9.5);
    sm.visible = false;
    root.add(sm);
    sleepMotes.push(sm);
  }
  root.add(bedGroup);

  // Nightstand & Toggleable Amber Bedside Lamp (x = -7.75, z = -9.8)
  const lampTableGroup = tagInteractable(new THREE.Group(), 'toggle_lamp');
  lampTableGroup.position.set(-7.75, 0, -9.8);
  addBox(lampTableGroup, 0.98, 0.74, 0.98, 0, 0.37, 0, walnutFloorMat);
  addBox(lampTableGroup, 0.26, 0.05, 0.32, -0.22, 0.765, 0.18, softPlumMat);
  const lampStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.12, 0.36, 8)), pack.gold);
  lampStem.position.y = 0.91;
  const lampShadeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffe488, emissive: 0xffb833, emissiveIntensity: 0.9, roughness: 0.35 })
  );
  const lampShade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.31, 0.34, 12)), lampShadeMat);
  lampShade.position.y = 1.2;
  const bedroomLampLight = new THREE.PointLight(0xffd27a, 2.2, 11.0, 1.35);
  bedroomLampLight.position.set(0, 1.35, 0.2);
  lampTableGroup.add(lampStem, lampShade, bedroomLampLight);
  root.add(lampTableGroup);

  // Pearl Vanity Dresser & Mirror (x = -14.6, z = -3.2, clickable 'use_dresser')
  const dresserGroup = tagInteractable(new THREE.Group(), 'use_dresser');
  dresserGroup.position.set(-14.6, 0, -3.2);
  addBox(dresserGroup, 1.75, 0.88, 0.78, 0, 0.44, 0, creamCabinetMat);
  addBox(dresserGroup, 1.82, 0.08, 0.84, 0, 0.92, 0, pack.timber);
  const dresserMirrorRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.45, 0.055, 8, 22)), pack.gold);
  dresserMirrorRing.position.set(0, 1.56, -0.24);
  const dresserMirrorGlass = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.42, 20)),
    trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff0fb, emissive: 0xd9a8ff, emissiveIntensity: 0.3, roughness: 0.08, metalness: 0.65 })
    )
  );
  dresserMirrorGlass.position.set(0, 1.56, -0.22);
  const perfumeBottle = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.08, 0)), pastelPinkMat);
  perfumeBottle.position.set(-0.5, 1.04, 0.14);
  dresserGroup.add(dresserMirrorRing, dresserMirrorGlass, perfumeBottle);
  root.add(dresserGroup);

  // Bedroom Moon Pouf (x = -9.2, z = -3.6, clickable 'sit_bedroom_pouf')
  const bedPouf = tagInteractable(new THREE.Group(), 'sit_bedroom_pouf');
  bedPouf.position.set(-9.2, 0, -3.6);
  const bpBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.54, 0.32, 16)), pastelPinkMat);
  bpBase.position.y = 0.16;
  const bpTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.045, 6, 18)), pack.gold);
  bpTrim.rotation.x = Math.PI / 2;
  bpTrim.position.y = 0.32;
  bedPouf.add(bpBase, bpTrim);
  root.add(bedPouf);

  // Round Moon Skylight on Bedroom North Wall
  const moonFrame = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.75, 0.09, 8, 22)), pack.timber);
  moonFrame.position.set(-11.0, 2.08, -11.76);
  const moonSkyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x202758, emissive: 0x303a7a, emissiveIntensity: 0.6 })
  );
  const moonDisk = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.7, 20)), moonSkyMat);
  moonDisk.position.set(-11.0, 2.08, -11.79);
  const crescentOrb = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.22, 14)), pack.gold);
  crescentOrb.position.set(-11.2, 2.2, -11.74);
  root.add(moonFrame, moonDisk, crescentOrb);

  // === 6. ROOM 4: STUDY & LIBRARY + 2ND-STORY GRAND STAIRCASE & OBSERVATORY LOFT ===
  const studyRugTex = getWorldTextureSet('studyRug');
  const studyRugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      map: studyRugTex.map,
      bumpMap: studyRugTex.bumpMap,
      bumpScale: 0.022,
    })
  );
  addBox(root, 5.2, 0.025, 3.8, -1.1, 0.016, -4.2, studyRugMat, false, true);

  // Twin Archipelago Bookshelves tucked cleanly under Observatory Mezzanine
  const bookCols = [0xff7aa8, 0x52d6c6, 0xffd23f, 0x9a82f6, 0x7bd88f, 0xf49b6c];
  const bookMats = bookCols.map((hex) => trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62 })));
  const bookGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.36, 0.28));
  for (const bx of [-3.6, 1.8]) {
    const shelf = tagInteractable(new THREE.Group(), 'read_book');
    shelf.position.set(bx, 0, -11.2);
    addBox(shelf, 1.9, 2.35, 0.66, 0, 1.175, 0, walnutFloorMat);
    for (let tier = 0; tier < 3; tier++) {
      const sy = 0.56 + tier * 0.62;
      addBox(shelf, 1.76, 0.07, 0.6, 0, sy, 0.04, pack.timber);
      for (let b = 0; b < 8; b++) {
        const book = new THREE.Mesh(bookGeo, bookMats[(b + tier) % bookMats.length]);
        book.position.set(-0.7 + b * 0.2, sy + 0.21, 0.12);
        book.scale.y = 0.85 + ((b + tier) % 3) * 0.14;
        shelf.add(book);
      }
    }
    root.add(shelf);
  }

  // Framed Celestial Star Chart under Loft on North Study Wall
  const starChartG = new THREE.Group();
  starChartG.position.set(-0.9, 1.8, -11.78);
  addBox(starChartG, 1.25, 0.9, 0.06, 0, 0, 0, pack.timber);
  addBox(starChartG, 1.08, 0.72, 0.07, 0, 0, 0.01, moonSkyMat);
  const chartRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.018, 6, 18)), pack.gold);
  chartRing.position.set(0, 0, 0.05);
  starChartG.add(chartRing);
  root.add(starChartG);

  // Song Weaver Writing Desk + Brass Gramophone (x = -1.2, z = -4.4)
  const deskGroup = tagInteractable(new THREE.Group(), 'open_songweaver');
  deskGroup.position.set(-1.2, 0, -4.4);
  addBox(deskGroup, 2.25, 0.12, 1.18, 0, 0.78, 0, pack.timber);
  addBox(deskGroup, 0.52, 0.74, 1.02, -0.8, 0.37, 0, walnutFloorMat);
  addBox(deskGroup, 0.52, 0.74, 1.02, 0.8, 0.37, 0, walnutFloorMat);
  addBox(deskGroup, 0.4, 0.22, 0.4, -0.62, 0.95, -0.1, pack.copper);
  const gramHorn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.25, 0.44, 12, 1, true)), pack.gold);
  gramHorn.position.set(-0.62, 1.25, -0.02);
  gramHorn.rotation.x = 0.88;
  addBox(deskGroup, 0.5, 0.02, 0.36, 0.08, 0.85, 0.14, creamCabinetMat);
  addBox(deskGroup, 0.24, 0.04, 0.32, -0.04, 0.87, 0.14, pastelPinkMat);
  addBox(deskGroup, 0.24, 0.04, 0.32, 0.2, 0.87, 0.14, creamCabinetMat);
  const inkwell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 8)), pack.gold);
  inkwell.position.set(0.62, 0.88, 0.24);
  deskGroup.add(gramHorn, inkwell);
  root.add(deskGroup);

  // Upholstered Study Desk Chair (x = -1.2, z = -3.1)
  const studyChair = tagInteractable(new THREE.Group(), 'sit_study');
  studyChair.position.set(-1.2, 0, -3.1);
  addBox(studyChair, 0.66, 0.12, 0.62, 0, 0.46, 0, softPlumMat);
  addBox(studyChair, 0.66, 0.58, 0.12, 0, 0.76, 0.25, softPlumMat);
  for (const [cx, cz] of [[-0.25, -0.23], [0.25, -0.23], [-0.25, 0.23], [0.25, 0.23]]) {
    addBox(studyChair, 0.07, 0.44, 0.07, cx, 0.22, cz, walnutFloorMat);
  }
  root.add(studyChair);

  // Spinning Crystal Starlight Globe Pedestal (x = -3.8, z = -2.8, clickable 'spin_globe')
  const globeGroup = tagInteractable(new THREE.Group(), 'spin_globe');
  globeGroup.position.set(-3.8, 0, -2.8);
  addBox(globeGroup, 0.78, 0.82, 0.78, 0, 0.41, 0, walnutFloorMat);
  const globeBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.2, 0.16, 12)), pack.gold);
  globeBase.position.set(0, 0.9, 0);
  const globeOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 14, 12)), pack.crystalCyan);
  globeOrb.position.set(0, 1.2, 0);
  const globeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.3, 0.018, 6, 22)), pack.gold);
  globeRing.position.set(0, 1.2, 0);
  globeRing.rotation.x = 0.55;
  globeGroup.add(globeBase, globeOrb, globeRing);
  root.add(globeGroup);

  // Calligraphy & Scroll Craft Side Table (x = -3.8, z = -6.2, clickable 'craft_scroll')
  const scrollTable = tagInteractable(new THREE.Group(), 'craft_scroll');
  scrollTable.position.set(-3.8, 0, -6.2);
  addBox(scrollTable, 0.96, 0.74, 0.88, 0, 0.37, 0, pack.timber);
  addBox(scrollTable, 0.42, 0.04, 0.56, -0.1, 0.77, 0.02, creamCabinetMat);
  const scrollRoll = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.52, 8)), pack.gold);
  scrollRoll.rotation.z = Math.PI / 2;
  scrollRoll.position.set(0.18, 0.8, -0.22);
  const brushStand = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.05, 0.24, 6)), pack.copper);
  brushStand.position.set(0.28, 0.86, 0.2);
  scrollTable.add(scrollRoll, brushStand);
  root.add(scrollTable);

  // --- WALKABLE 12-STEP GRAND TIMBER & BRASS STAIRCASE (x = +4.45, z = -0.65 .. -6.2) ---
  const stairGroup = new THREE.Group();
  const numSteps = 12;
  const stepRise = HOUSE_LOFT_ELEVATION / numSteps;
  const stepRun = 5.55 / numSteps;
  for (let s = 0; s < numSteps; s++) {
    const sy = (s + 0.5) * stepRise;
    const sz = -0.6 - (s + 0.5) * stepRun;
    addBox(stairGroup, 1.62, stepRise, stepRun + 0.03, 4.45, sy, sz, pack.timber, true, true);
    // Non-slip pastel brass/crimson stair runner strip
    addBox(stairGroup, 1.02, 0.02, stepRun * 0.88, 4.45, sy + stepRise * 0.5 + 0.01, sz, pastelPinkMat, false, true);
  }
  // Staircase Diagonal Oak & Brass Handrail (along x = 3.58)
  const railSpan = Math.hypot(5.55, HOUSE_LOFT_ELEVATION);
  const handrail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.09, railSpan)), pack.timber);
  handrail.position.set(3.58, HOUSE_LOFT_ELEVATION * 0.5 + 0.82, -3.38);
  handrail.rotation.x = Math.atan2(HOUSE_LOFT_ELEVATION, 5.55);
  stairGroup.add(handrail);
  for (let p = 0; p <= 4; p++) {
    const t = p / 4;
    const py = t * HOUSE_LOFT_ELEVATION;
    const pz = -0.65 - t * 5.5;
    addBox(stairGroup, 0.08, 0.86, 0.08, 3.58, py + 0.43, pz, pack.gold);
  }
  root.add(stairGroup);

  // --- 2ND-STORY OBSERVATORY MEZZANINE LOFT (y = 3.25; x: -5.35..+5.35, z: -11.95..-6.15) ---
  const loftGroup = new THREE.Group();
  loftGroup.position.set(0, HOUSE_LOFT_ELEVATION, 0);
  // Structural oak floor slab & chamfered front fascia beam
  addBox(loftGroup, 10.75, 0.16, 5.82, 0, -0.08, -9.06, walnutFloorMat, true, true);
  addBox(loftGroup, 10.8, 0.18, 0.24, 0, -0.09, -6.16, pack.timber, true, true);
  // Support Columns under South front balcony corners & center
  for (const colX of [-5.1, -0.2, 3.56]) {
    addBox(loftGroup, 0.22, HOUSE_LOFT_ELEVATION - 0.16, 0.22, colX, -(HOUSE_LOFT_ELEVATION * 0.5) - 0.08, -6.22, pack.timber);
  }
  // Front Balcony Balustrade Railing at z = -6.22 (leaves x: 3.6..5.35 open for stairs!)
  addBox(loftGroup, 8.95, 0.09, 0.14, -0.88, 0.88, -6.22, pack.timber);
  addBox(loftGroup, 8.95, 0.06, 0.12, -0.88, 0.08, -6.22, pack.timber);
  for (let bx = -5.1; bx <= 3.55; bx += 0.72) {
    addBox(loftGroup, 0.07, 0.82, 0.07, bx, 0.46, -6.22, pack.gold);
  }
  // Deep Indigo Constellation Rug on Loft Floor
  const loftRugMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b3575, emissive: 0x1c1848, emissiveIntensity: 0.25, roughness: 0.88 })
  );
  const loftRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.35, 2.35, 0.03, 24)), loftRugMat);
  loftRug.scale.set(1.35, 1, 0.88);
  loftRug.position.set(-0.6, 0.02, -8.8);
  loftRug.receiveShadow = true;
  const loftRugRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.2, 0.04, 6, 26)), pack.gold);
  loftRugRing.rotation.x = Math.PI / 2;
  loftRugRing.scale.set(1.35, 0.88, 1);
  loftRugRing.position.set(-0.6, 0.03, -8.8);
  loftGroup.add(loftRug, loftRugRing);

  // Celestial Star Map & Spinning Orrery Table on Loft (x = -3.4, z = -10.2, clickable 'read_starmap')
  const orreryTable = tagInteractable(new THREE.Group(), 'read_starmap');
  orreryTable.position.set(-3.4, 0, -10.2);
  addBox(orreryTable, 1.55, 0.76, 1.15, 0, 0.38, 0, walnutFloorMat);
  addBox(orreryTable, 1.35, 0.03, 0.95, 0, 0.78, 0, moonSkyMat);
  const orrerySun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), pack.gold);
  orrerySun.position.set(0, 0.96, 0);
  const orreryOrbit = new THREE.Group();
  orreryOrbit.position.set(0, 0.96, 0);
  const orreryRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.015, 6, 20)), pack.gold);
  orreryRing.rotation.x = Math.PI / 2;
  const orreryPlanet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 6)), pack.crystalCyan);
  orreryPlanet.position.set(0.28, 0, 0);
  orreryOrbit.add(orreryRing, orreryPlanet);
  orreryTable.add(orrerySun, orreryOrbit);
  loftGroup.add(orreryTable);

  // Velvet Stargaze Floor Pouf on Loft (x = -2.0, z = -8.0, clickable 'sit_observatory')
  const loftPouf = tagInteractable(new THREE.Group(), 'sit_observatory');
  loftPouf.position.set(-2.0, 0, -8.0);
  const lpBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.5, 0.56, 0.32, 16)), softPlumMat);
  lpBody.position.y = 0.16;
  const lpGold = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.04, 6, 18)), pack.gold);
  lpGold.rotation.x = Math.PI / 2;
  lpGold.position.y = 0.32;
  loftPouf.add(lpBody, lpGold);
  loftGroup.add(loftPouf);

  // Articulated 3D Hero Brass Astronomical Telescope on Mezzanine Loft (x = +1.2, z = -8.8, clickable 'stargaze')
  const scopeGroup = tagInteractable(new THREE.Group(), 'stargaze');
  scopeGroup.position.set(1.2, 0, -8.8);
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.032, 1.38, 8));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(legGeo, walnutFloorMat);
    leg.position.set(Math.cos(a) * 0.27, 0.64, Math.sin(a) * 0.27);
    leg.rotation.z = Math.cos(a) * 0.34;
    leg.rotation.x = -Math.sin(a) * 0.34;
    const brassFoot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 6, 6)), pack.gold);
    brassFoot.position.set(Math.cos(a) * 0.48, 0.045, Math.sin(a) * 0.48);
    scopeGroup.add(leg, brassFoot);
  }
  const scopeMount = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.13, 0.16, 12)), pack.gold);
  scopeMount.position.y = 1.24;
  // Articulated Azimuth + Altitude pivots (slew smoothly toward live sky aim!)
  const scopeAzimuthPivot = new THREE.Group();
  scopeAzimuthPivot.position.set(0, 1.36, 0);
  const scopeAltitudePivot = new THREE.Group();
  scopeAltitudePivot.rotation.x = 0.72;
  const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.085, 1.48, 16)), pack.gold);
  const eyepiece = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.065, 0.24, 10)), pack.copper);
  eyepiece.position.y = -0.78;
  const finderScope = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.028, 0.44, 8)), pack.copper);
  finderScope.position.set(0.13, 0.14, 0.06);
  const scopeLensMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8beeff, emissive: 0x3b82f6, emissiveIntensity: 0.78, roughness: 0.1 })
  );
  const scopeLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.115, 14)), scopeLensMat);
  scopeLens.rotation.x = -Math.PI / 2;
  scopeLens.position.y = 0.745;
  scopeAltitudePivot.add(barrel, eyepiece, finderScope, scopeLens);
  scopeAzimuthPivot.add(scopeAltitudePivot);

  const starMotes: THREE.Mesh[] = [];
  const starMoteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe985, transparent: true, opacity: 0.9 }));
  for (let sm = 0; sm < 4; sm++) {
    const mote = new THREE.Mesh(noteGeo, starMoteMat);
    mote.visible = false;
    scopeGroup.add(mote);
    starMotes.push(mote);
  }
  const loftLampLight = new THREE.PointLight(0x9fc2ff, 1.4, 9.0, 1.4);
  loftLampLight.position.set(-0.8, 1.9, -8.5);
  loftGroup.add(loftLampLight);
  scopeGroup.add(scopeMount, scopeAzimuthPivot);
  loftGroup.add(scopeGroup);
  root.add(loftGroup);

  // === 7. ROOM 5: BOTANICAL SUNROOM CONSERVATORY (x: +5.5..+16.5, z: -12.0..0) ===
  const benchGroup = tagInteractable(new THREE.Group(), 'open_sunroom');
  benchGroup.position.set(11.4, 0, -10.5);
  addBox(benchGroup, 5.8, 0.12, 1.25, 0, 0.88, 0, pack.timber);
  for (const bx of [-2.6, 2.6]) {
    addBox(benchGroup, 0.18, 0.85, 1.04, bx, 0.425, 0, walnutFloorMat);
  }
  root.add(benchGroup);

  const soilTex = getWorldTextureSet('pottingSoil');
  const terraTex = getWorldTextureSet('terracotta');
  const soilMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c3c2a, roughness: 0.92, map: soilTex.map, bumpMap: soilTex.bumpMap, bumpScale: 0.032 })
  );
  const terraPotMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc96b47, roughness: 0.72, map: terraTex.map, bumpMap: terraTex.bumpMap, bumpScale: 0.02 })
  );
  const sproutMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x62d672, roughness: 0.6 }));
  const bloomMats = [
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.45 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x6cd8ff, roughness: 0.45 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x64f5c1, emissive: 0x2de8a6, emissiveIntensity: 0.75, roughness: 0.25 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xff5a85, roughness: 0.45 })),
  ];

  const gardenSlotGroups: { sprout: THREE.Mesh; leafCrown: THREE.Mesh; flowerHead: THREE.Mesh }[] = [];
  for (let i = 0; i < 6; i++) {
    const px = 9.05 + i * 0.88;
    const pz = -10.5;
    const slotG = tagInteractable(new THREE.Group(), 'open_sunroom');
    slotG.position.set(px, 0.94, pz);
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.19, 0.3, 10)), terraPotMat);
    pot.position.y = 0.15;
    const soil = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 10)), soilMat);
    soil.position.y = 0.29;
    const sprout = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.085, 0.25, 6)), sproutMat);
    sprout.position.y = 0.42;
    const leafCrown = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.22, 0)), leafMat);
    leafCrown.position.y = 0.48;
    const flowerHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 10, 8)), bloomMats[0]);
    flowerHead.position.y = 0.68;
    sprout.visible = false;
    leafCrown.visible = false;
    flowerHead.visible = false;
    slotG.add(pot, soil, sprout, leafCrown, flowerHead);
    root.add(slotG);
    gardenSlotGroups.push({ sprout, leafCrown, flowerHead });
  }

  // Copper Watering Can (x = 14.0, z = -10.5)
  const canGroup = tagInteractable(new THREE.Group(), 'water_sunroom');
  canGroup.position.set(14.0, 0.94, -10.5);
  const canBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.2, 0.32, 12)), pack.copper);
  canBody.position.y = 0.16;
  const canSpout = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.045, 0.3, 8)), pack.copper);
  canSpout.position.set(-0.19, 0.25, 0);
  canSpout.rotation.z = 0.75;
  const canHandle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.024, 6, 12, Math.PI)), pack.copper);
  canHandle.position.set(0.08, 0.23, 0);
  canHandle.rotation.z = -0.8;
  canGroup.add(canBody, canSpout, canHandle);
  const waterDropMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x72e4ff, transparent: true, opacity: 0.85 }));
  const wateringDrops: THREE.Mesh[] = [];
  const dropGeo = trackGeo(new THREE.SphereGeometry(0.036, 5, 5));
  for (let wd = 0; wd < 6; wd++) {
    const dm = new THREE.Mesh(dropGeo, waterDropMat);
    dm.visible = false;
    root.add(dm);
    wateringDrops.push(dm);
  }
  root.add(canGroup);

  // Cedar & Wrought-Iron Sunroom Garden Bench (x = 14.8, z = -4.5)
  const gardenBench = tagInteractable(new THREE.Group(), 'sit_sunroom');
  gardenBench.position.set(14.8, 0, -4.5);
  gardenBench.rotation.y = -Math.PI / 2;
  addBox(gardenBench, 1.72, 0.1, 0.66, 0, 0.44, 0, pack.timber);
  addBox(gardenBench, 1.72, 0.46, 0.1, 0, 0.73, -0.28, pack.timber);
  addBox(gardenBench, 0.1, 0.42, 0.62, -0.78, 0.21, 0, ironMat);
  addBox(gardenBench, 0.1, 0.42, 0.62, 0.78, 0.21, 0, ironMat);
  addBox(gardenBench, 0.36, 0.14, 0.34, -0.38, 0.54, 0, pastelPinkMat);
  root.add(gardenBench);

  // Hanging Rattan Swing Chair (x = 8.4, z = -3.5, clickable 'sit_swing')
  const swingChair = tagInteractable(new THREE.Group(), 'sit_swing');
  swingChair.position.set(8.4, 0, -3.5);
  const swingStandBase = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.56, 0.045, 8, 22)), ironMat);
  swingStandBase.rotation.x = Math.PI / 2;
  swingStandBase.position.y = 0.05;
  addBox(swingChair, 0.08, 2.25, 0.08, 0, 1.12, -0.52, ironMat);
  addBox(swingChair, 0.08, 0.08, 0.62, 0, 2.22, -0.25, ironMat);
  const swingBasket = new THREE.Group();
  swingBasket.position.set(0, 1.0, 0);
  const sbSeat = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.52, 14, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58)), pack.timber);
  sbSeat.position.y = -0.18;
  const sbCushion = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 12)), creamCabinetMat);
  sbCushion.position.y = -0.44;
  swingBasket.add(sbSeat, sbCushion);
  swingChair.add(swingStandBase, swingBasket);
  root.add(swingChair);

  // Crystal Garden Birdbath Fountain (x = 11.2, z = -5.2, clickable 'touch_birdbath')
  const birdbath = tagInteractable(new THREE.Group(), 'touch_birdbath');
  birdbath.position.set(11.2, 0, -5.2);
  const bbPed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.28, 0.82, 12)), pack.masonry);
  bbPed.position.y = 0.41;
  const bbBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.22, 0.22, 16)), creamCabinetMat);
  bbBowl.position.y = 0.88;
  const bbWater = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.54, 16)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x7beeff, emissive: 0x2496b8, emissiveIntensity: 0.45, roughness: 0.1 }))
  );
  bbWater.rotation.x = -Math.PI / 2;
  bbWater.position.y = 0.995;
  const bbSpout = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 6)), pack.crystalCyan);
  bbSpout.position.y = 1.05;
  birdbath.add(bbPed, bbBowl, bbWater, bbSpout);
  root.add(birdbath);

  // Hanging Conservatory Ferns
  const fernBasket = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 10, 8)), leafMat);
  fernBasket.position.set(7.5, 2.45, -8.5);
  const fernBasket2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.3, 10, 8)), cherryPetalMat);
  fernBasket2.position.set(13.6, 2.5, -7.8);
  root.add(fernBasket, fernBasket2);

  // === 8. ROOM 6: BATH & CORAL REEF SPA (x: +5.5..+16.5, z: 0..+12.0) ===
  // Ceramic Vanity Sink & Mirror (x = 8.2, z = 1.1)
  const vanityGroup = tagInteractable(new THREE.Group(), 'freshen_mirror');
  vanityGroup.position.set(8.2, 0, 1.1);
  addBox(vanityGroup, 1.62, 0.82, 0.78, 0, 0.41, 0, creamCabinetMat);
  addBox(vanityGroup, 1.7, 0.08, 0.84, 0, 0.85, 0, pack.timber);
  const sinkBasin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.25, 0.16, 16)), creamCabinetMat);
  sinkBasin.position.set(0, 0.92, 0.02);
  const sinkFaucet = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.024, 6, 12, Math.PI)), pack.gold);
  sinkFaucet.position.set(0, 1.04, -0.22);
  const soapBottle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.18, 8)), mintFridgeMat);
  soapBottle.position.set(-0.54, 0.97, 0.05);
  for (const sx of [-0.62, 0.62]) {
    const sconce = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 8, 6)), pack.warmWindow);
    sconce.position.set(sx, 1.72, -0.34);
    vanityGroup.add(sconce);
  }
  const mirrorFrame = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.055, 8, 22)), pack.gold);
  mirrorFrame.position.set(0, 1.68, -0.36);
  const mirrorGlassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6fbff, emissive: 0x7ecae8, emissiveIntensity: 0.34, roughness: 0.08, metalness: 0.65 })
  );
  const mirrorGlass = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.42, 20)), mirrorGlassMat);
  mirrorGlass.position.set(0, 1.68, -0.34);
  const faucetStream = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.24, 6)), waterDropMat);
  faucetStream.position.set(0, 0.99, -0.11);
  faucetStream.visible = false;
  const mirrorSparkles: THREE.Mesh[] = [];
  for (let ms = 0; ms < 4; ms++) {
    const msp = new THREE.Mesh(noteGeo, starMoteMat);
    msp.visible = false;
    vanityGroup.add(msp);
    mirrorSparkles.push(msp);
  }
  vanityGroup.add(sinkBasin, sinkFaucet, soapBottle, mirrorFrame, mirrorGlass, faucetStream);
  root.add(vanityGroup);

  // Aromatherapy Cedar Incense Burner Table (x = 13.8, z = 2.0, clickable 'toggle_incense')
  const incenseGroup = tagInteractable(new THREE.Group(), 'toggle_incense');
  incenseGroup.position.set(13.8, 0, 2.0);
  addBox(incenseGroup, 1.08, 0.72, 0.88, 0, 0.36, 0, walnutFloorMat);
  const censerBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.14, 0.18, 12)), pack.copper);
  censerBowl.position.set(0, 0.81, 0);
  const incenseEmber = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.06, 8, 6)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xff94c2 }))
  );
  incenseEmber.position.set(0, 0.9, 0);
  const incenseSmokeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.5 }));
  const incenseWisps: THREE.Mesh[] = [];
  for (let iw = 0; iw < 4; iw++) {
    const wm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 6, 5)), incenseSmokeMat);
    wm.position.set(0, 1.0 + iw * 0.16, 0);
    incenseGroup.add(wm);
    incenseWisps.push(wm);
  }
  incenseGroup.add(censerBowl, incenseEmber);
  root.add(incenseGroup);

  // Cedar Bath Stool (x = 7.2, z = 6.8)
  const bathStool = tagInteractable(new THREE.Group(), 'sit_bath');
  bathStool.position.set(7.2, 0, 6.8);
  const bStoolTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.35, 0.32, 0.09, 14)), pack.timber);
  bStoolTop.position.y = 0.42;
  const bStoolBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.24, 0.4, 10)), walnutFloorMat);
  bStoolBase.position.y = 0.2;
  addBox(bathStool, 0.38, 0.07, 0.3, 0, 0.49, 0, softPlumMat);
  bathStool.add(bStoolTop, bStoolBase);
  root.add(bathStool);

  // Hollow Open-Top Banded Cedar Soaking Tub (x = 9.8, z = 6.8)
  const tubGroup = tagInteractable(new THREE.Group(), 'soak_tub');
  tubGroup.position.set(9.8, 0, 6.8);
  const tubProfile = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(1.08, 0.02),
    new THREE.Vector2(1.24, 0.9),
    new THREE.Vector2(1.18, 0.93),
    new THREE.Vector2(1.08, 0.9),
    new THREE.Vector2(0.96, 0.16),
    new THREE.Vector2(0.0, 0.14),
  ];
  const cedarHollowShell = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(tubProfile, 26)), pack.timber);
  cedarHollowShell.scale.set(1.22, 1, 0.92);
  cedarHollowShell.castShadow = true;
  cedarHollowShell.receiveShadow = true;

  const tubHoopLower = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.15, 0.036, 8, 26)), pack.darkSlate);
  tubHoopLower.rotation.x = Math.PI / 2;
  tubHoopLower.scale.set(1.22, 0.92, 1);
  tubHoopLower.position.y = 0.26;
  const tubHoopUpper = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.21, 0.04, 8, 26)), pack.darkSlate);
  tubHoopUpper.rotation.x = Math.PI / 2;
  tubHoopUpper.scale.set(1.22, 0.92, 1);
  tubHoopUpper.position.y = 0.7;

  const tubBasinFloor = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.96, 22)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b8ea8, emissive: 0x164c66, emissiveIntensity: 0.35, roughness: 0.45 }))
  );
  tubBasinFloor.rotation.x = -Math.PI / 2;
  tubBasinFloor.scale.set(1.22, 0.92, 1);
  tubBasinFloor.position.y = 0.16;

  const faucetPipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 0.34, 8)), pack.gold);
  faucetPipe.position.set(0, 1.04, -0.98);
  const faucetNeck = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.15, 0.034, 8, 14, Math.PI)), pack.gold);
  faucetNeck.rotation.y = Math.PI / 2;
  faucetNeck.position.set(0, 1.18, -0.84);
  const valveL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.04, 0.07, 8)), pack.gold);
  valveL.position.set(-0.24, 0.96, -0.98);
  const valveR = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.04, 0.07, 8)), pack.gold);
  valveR.position.set(0.24, 0.96, -0.98);

  const tubCausticTex = getWorldCausticTexture();
  const tubWaterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6ce5ff,
      emissive: 0x1c7291,
      emissiveIntensity: 0.42,
      roughness: 0.1,
      metalness: 0.12,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      map: tubCausticTex,
    })
  );
  const tubWater = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.04, 26)), tubWaterMat);
  tubWater.rotation.x = -Math.PI / 2;
  tubWater.scale.set(1.18, 0.88, 1);
  tubWater.position.y = 0.74;

  const tubRippleMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.42, depthWrite: false })
  );
  const tubRipple1 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.22, 0.28, 22)), tubRippleMat);
  tubRipple1.rotation.x = -Math.PI / 2;
  tubRipple1.position.y = 0.755;
  const tubRipple2 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.5, 0.56, 22)), tubRippleMat);
  tubRipple2.rotation.x = -Math.PI / 2;
  tubRipple2.position.y = 0.756;

  const bubbleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff7ff, emissiveIntensity: 0.25, roughness: 0.2, transparent: true, opacity: 0.88 })
  );
  const tubBubbles: THREE.Mesh[] = [];
  const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.12, 8, 6));
  for (let b = 0; b < 16; b++) {
    const ang = (b / 16) * Math.PI * 2;
    const rad = 0.36 + ((b * 17) % 5) * 0.14;
    const bm = new THREE.Mesh(bubbleGeo, bubbleMat);
    bm.position.set(Math.cos(ang) * rad * 1.18, 0.75, Math.sin(ang) * rad * 0.88);
    bm.scale.setScalar(0.65 + ((b * 13) % 5) * 0.18);
    tubGroup.add(bm);
    tubBubbles.push(bm);
  }

  const duckGroup = new THREE.Group();
  duckGroup.position.set(-0.6, 0.76, 0.28);
  const duckBody = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 8, 6)), pack.gold);
  duckBody.scale.set(1.25, 0.85, 0.9);
  const duckHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 8, 6)), pack.gold);
  duckHead.position.set(0.1, 0.1, 0);
  const duckBeak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.034, 0.065, 6)), pack.shingleCoral);
  duckBeak.rotation.z = -Math.PI / 2;
  duckBeak.position.set(0.17, 0.09, 0);
  duckGroup.add(duckBody, duckHead, duckBeak);

  const tubAquaLight = new THREE.PointLight(0x7beeff, 1.05, 6.4, 1.45);
  tubAquaLight.position.set(0, 1.15, 0);
  const steamMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42 }));
  const tubSteams: THREE.Mesh[] = [];
  for (let s = 0; s < 5; s++) {
    const sm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 6)), steamMat);
    sm.position.set((s - 2) * 0.32, 1.02 + s * 0.12, (s % 2 === 0 ? 1 : -1) * 0.18);
    tubGroup.add(sm);
    tubSteams.push(sm);
  }
  tubGroup.add(
    cedarHollowShell,
    tubHoopLower,
    tubHoopUpper,
    tubBasinFloor,
    faucetPipe,
    faucetNeck,
    valveL,
    valveR,
    tubWater,
    tubRipple1,
    tubRipple2,
    duckGroup,
    tubAquaLight
  );
  root.add(tubGroup);

  // Built-In Panoramic Saltwater Wall Aquarium (East Wall of Bath: x = 15.65, z = 6.2)
  const aqGroup = tagInteractable(new THREE.Group(), 'open_aquarium');
  aqGroup.position.set(15.65, 0, 6.2);
  addBox(aqGroup, 1.05, 0.66, 4.0, 0, 0.33, 0, pack.timber);
  const aqWaterBackMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0d5c86, emissive: 0x1680b8, emissiveIntensity: 0.64, roughness: 0.16 })
  );
  addBox(aqGroup, 0.82, 1.65, 3.75, 0.06, 1.48, 0, aqWaterBackMat);
  addBox(aqGroup, 0.78, 0.1, 3.72, 0.05, 0.72, 0, pack.gold, false, true);
  addBox(aqGroup, 0.98, 0.16, 4.0, 0, 2.34, 0, pack.timber);
  addBox(aqGroup, 0.06, 1.65, 3.76, -0.4, 1.48, 0, glassMat, false, false);
  const coralPink = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.54, 7)), cherryPetalMat);
  coralPink.position.set(-0.08, 0.94, -1.15);
  const coralPink2 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.13, 0.38, 7)), pastelPinkMat);
  coralPink2.position.set(0.05, 0.88, -0.82);
  const kelpGreen = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.095, 0.86, 6)), leafMat);
  kelpGreen.position.set(0.02, 1.1, 1.18);
  const kelpGreen2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 0.68, 6)), leafMat);
  kelpGreen2.position.set(-0.1, 1.0, 0.82);
  const aqBubbles: THREE.Mesh[] = [];
  const aqBubbleGeo = trackGeo(new THREE.SphereGeometry(0.045, 6, 5));
  for (let ab = 0; ab < 5; ab++) {
    const abm = new THREE.Mesh(aqBubbleGeo, frostMistMat);
    abm.position.set(-0.12, 0.84 + ab * 0.26, -0.96 + ab * 0.44);
    aqGroup.add(abm);
    aqBubbles.push(abm);
  }
  const aqFlakes: THREE.Mesh[] = [];
  const flakeGeo = trackGeo(new THREE.OctahedronGeometry(0.045, 0));
  for (let af = 0; af < 5; af++) {
    const afm = new THREE.Mesh(flakeGeo, starMoteMat);
    afm.visible = false;
    aqGroup.add(afm);
    aqFlakes.push(afm);
  }
  const aqLight = new THREE.PointLight(0x4be0ff, 1.8, 8.5, 1.4);
  aqLight.position.set(-0.95, 1.55, 0);
  aqGroup.add(coralPink, coralPink2, kelpGreen, kelpGreen2, aqLight);

  const fishBodyGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  const fishTailGeo = trackGeo(new THREE.ConeGeometry(0.085, 0.15, 4));
  fishTailGeo.rotateX(Math.PI / 2);
  const fishPal = [0xff8c66, 0xffd23f, 0x64f5c1, 0xff7aa8, 0x8fd5ff];
  const aqFishMeshes: THREE.Group[] = [];
  const fishScaleTex = getWorldTextureSet('fishScale');
  for (let f = 0; f < 8; f++) {
    const fg = new THREE.Group();
    const fMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: fishPal[f % fishPal.length],
        roughness: 0.25,
        map: fishScaleTex.map,
        bumpMap: fishScaleTex.bumpMap,
        bumpScale: 0.016,
        roughnessMap: fishScaleTex.roughnessMap,
      })
    );
    const fb = new THREE.Mesh(fishBodyGeo, fMat);
    fb.scale.set(0.75, 0.85, 1.35);
    const ft = new THREE.Mesh(fishTailGeo, fMat);
    ft.position.z = -0.15;
    fg.add(fb, ft);
    aqGroup.add(fg);
    aqFishMeshes.push(fg);
  }
  root.add(aqGroup);

  // === 9. DYNAMIC CUSTOM PLACED 3D FURNITURE (cottage.decorationsPlaced) ===
  const decoGroup = new THREE.Group();
  root.add(decoGroup);
  const placedMap = new Map<string, PlacedDecoEntry>();
  const decoLocalGeos: THREE.BufferGeometry[] = [];
  const decoLocalMats: THREE.Material[] = [];

  const trackDecoGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    decoLocalGeos.push(g);
    return g;
  };
  const trackDecoMat = <T extends THREE.Material>(m: T): T => {
    decoLocalMats.push(m);
    return m;
  };

  const buildFurniture3DModel = (name: string): THREE.Group => {
    const g = new THREE.Group();
    const lower = name.toLowerCase();

    if (lower.includes('cushion') || lower.includes('pillow') || lower.includes('pouf')) {
      const poufMat = trackDecoMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.78,
          map: fabricTex.map,
          bumpMap: fabricTex.bumpMap,
          bumpScale: 0.016,
        })
      );
      const base = new THREE.Mesh(trackDecoGeo(new THREE.SphereGeometry(0.28, 12, 8)), poufMat);
      base.scale.set(1.2, 0.56, 1.2);
      base.position.y = 0.15;
      const top = new THREE.Mesh(trackDecoGeo(new THREE.SphereGeometry(0.18, 10, 8)), pastelPinkMat);
      top.scale.set(1.2, 0.5, 1.2);
      top.position.y = 0.28;
      g.add(base, top);
    } else if (lower.includes('rug')) {
      const rMat = trackDecoMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.9,
          map: braidedTex.map,
          bumpMap: braidedTex.bumpMap,
          bumpScale: 0.022,
        })
      );
      const disc = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.68, 0.68, 0.03, 18)), rMat);
      disc.position.y = 0.015;
      const ring = new THREE.Mesh(trackDecoGeo(new THREE.TorusGeometry(0.54, 0.04, 6, 20)), pack.gold);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03;
      g.add(disc, ring);
    } else if (lower.includes('lantern') || lower.includes('lamp') || lower.includes('candle') || lower.includes('terrarium')) {
      const stand = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 10)), pack.timber);
      stand.position.y = 0.06;
      const orb = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.38, 10)), pack.warmWindow);
      orb.position.y = 0.31;
      const cap = new THREE.Mesh(trackDecoGeo(new THREE.ConeGeometry(0.2, 0.14, 10)), pack.copper);
      cap.position.y = 0.55;
      g.add(stand, orb, cap);
    } else if (lower.includes('tea') || lower.includes('pastry') || lower.includes('berry') || lower.includes('herb')) {
      const ped = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.28, 0.22, 0.38, 10)), pack.timber);
      ped.position.y = 0.19;
      const tray = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.32, 0.28, 0.05, 12)), creamCabinetMat);
      tray.position.y = 0.4;
      const item = new THREE.Mesh(
        trackDecoGeo(new THREE.SphereGeometry(0.12, 10, 8)),
        lower.includes('tea') ? pack.crystalCyan : lower.includes('herb') ? leafMat : pastelPinkMat
      );
      item.position.y = 0.52;
      g.add(ped, tray, item);
    } else if (lower.includes('bonsai') || lower.includes('fern') || lower.includes('bouquet')) {
      const pot = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.2, 0.15, 0.22, 10)), terraPotMat);
      pot.position.y = 0.11;
      const trunk = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.28, 6)), pack.timber);
      trunk.position.y = 0.3;
      const crown = new THREE.Mesh(
        trackDecoGeo(new THREE.SphereGeometry(0.24, 10, 8)),
        lower.includes('fern') ? leafMat : cherryPetalMat
      );
      crown.position.y = 0.52;
      g.add(pot, trunk, crown);
    } else if (lower.includes('plush') || lower.includes('duck')) {
      const col = lower.includes('duck') ? pack.gold : pastelPinkMat;
      const body = new THREE.Mesh(trackDecoGeo(new THREE.SphereGeometry(0.22, 12, 10)), col);
      body.position.y = 0.22;
      const earL = new THREE.Mesh(trackDecoGeo(new THREE.SphereGeometry(0.08, 8, 6)), col);
      earL.position.set(-0.14, 0.41, 0);
      const earR = new THREE.Mesh(trackDecoGeo(new THREE.SphereGeometry(0.08, 8, 6)), col);
      earR.position.set(0.14, 0.41, 0);
      g.add(body, earL, earR);
    } else if (lower.includes('globe') || lower.includes('mirror') || lower.includes('mobile') || lower.includes('chime') || lower.includes('astrolabe') || lower.includes('planetarium')) {
      const base = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.36, 10)), pack.gold);
      base.position.y = 0.18;
      const orb = new THREE.Mesh(trackDecoGeo(new THREE.OctahedronGeometry(0.18, 1)), pack.crystalViolet);
      orb.position.y = 0.52;
      g.add(base, orb);
    } else if (lower.includes('book') || lower.includes('desk')) {
      const box = new THREE.Mesh(trackDecoGeo(new THREE.BoxGeometry(0.64, 0.82, 0.36)), walnutFloorMat);
      box.position.y = 0.41;
      const b1 = new THREE.Mesh(trackDecoGeo(new THREE.BoxGeometry(0.12, 0.22, 0.22)), pastelPinkMat);
      b1.position.set(-0.12, 0.92, 0);
      const b2 = new THREE.Mesh(trackDecoGeo(new THREE.BoxGeometry(0.12, 0.26, 0.22)), pack.crystalCyan);
      b2.position.set(0.05, 0.94, 0);
      g.add(box, b1, b2);
    } else {
      const plinth = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.28, 10)), creamCabinetMat);
      plinth.position.y = 0.14;
      const ornament = new THREE.Mesh(trackDecoGeo(new THREE.TorusKnotGeometry(0.13, 0.045, 32, 8)), pack.gold);
      ornament.position.y = 0.42;
      g.add(plinth, ornament);
    }
    return g;
  };

  let spinRotorBoost = 0;
  let iceboxDoorAngle = 0;
  const activeKeys = new Set<string>();

  return {
    group: root,
    setCutaway: (cutaway: boolean) => {
      cutawayWallGroup.visible = cutaway;
      ceilingGroup.visible = !cutaway;
    },
    getRaycastTargets: () => {
      allRaycastTargets.length = 0;
      for (let i = 0; i < staticRaycastTargets.length; i++) {
        allRaycastTargets.push(staticRaycastTargets[i]);
      }
      for (const entry of placedMap.values()) {
        allRaycastTargets.push(entry.mesh);
      }
      return allRaycastTargets;
    },
    update: (time, cottage, weatherId, aquariumFishList, poseState, liveEffects) => {
      const nowMs = Date.now();
      const fireplaceLit = cottage ? cottage.fireplaceLit !== false : true;
      const lampOn = cottage ? cottage.lampOn !== false : true;
      const tubFilled = cottage ? cottage.tubFilled !== false : true;
      const bubbleBath = cottage ? cottage.bubbleBath !== false : true;
      const incenseLit = cottage ? cottage.incenseLit !== false : true;
      const ovenWarm = Boolean(cottage?.ovenWarm);

      const iceboxOpen = Boolean(liveEffects && liveEffects.iceboxOpenUntil > nowMs);
      const kettleSteamingFast = Boolean(liveEffects && liveEffects.kettleSteamUntil > nowMs);
      const ovenBaking = Boolean(liveEffects && liveEffects.ovenBakeUntil > nowMs) || ovenWarm;
      const mirrorSplashing = Boolean(liveEffects && liveEffects.mirrorSplashUntil > nowMs);
      const aquariumFed = Boolean(liveEffects && liveEffects.aquariumFeedUntil > nowMs);
      const wateringNow = Boolean(liveEffects && liveEffects.wateringCanUntil > nowMs);
      const musicPlaying = Boolean(liveEffects && liveEffects.musicNotesUntil > nowMs);
      const stargazingNow = poseState?.mode === 'stargaze' || Boolean(liveEffects && liveEffects.telescopeGazeUntil > nowMs);

      // 1. Living Room Fireplace, Clock, Piano & Music Box Notes
      flameGroup.visible = fireplaceLit;
      hearthLight.visible = fireplaceLit;
      emberBed.visible = fireplaceLit;
      if (fireplaceLit) {
        const flameWave = 0.96 + Math.sin(time * 5.4) * 0.08 + Math.cos(time * 8.1) * 0.04;
        flameGroup.scale.set(1, flameWave, 1);
        hearthLight.intensity = 2.35 + Math.sin(time * 2.6) * 0.08;
      }
      for (let sp = 0; sp < hearthSparks.length; sp++) {
        const hs = hearthSparks[sp];
        hs.visible = fireplaceLit;
        if (fireplaceLit) {
          const ph = (time * 0.8 + sp * 0.25) % 1;
          hs.position.set(0.66 + Math.sin(time * 3 + sp) * 0.05, 0.42 + ph * 0.7, (sp - 1.5) * 0.12);
          hs.scale.setScalar(0.5 + (1 - ph) * 0.7);
        }
      }
      clockHand.rotation.x = time * 0.2;

      if ((cottage?.furnitureInteractCount || 0) > 0 && musicPlaying) {
        spinRotorBoost = Math.max(spinRotorBoost, 0.55);
      }
      musicBoxRotor.rotation.y += 0.025 + spinRotorBoost * 0.06;
      spinRotorBoost = Math.max(0, spinRotorBoost - 0.008);
      for (let mn = 0; mn < musicNoteMotes.length; mn++) {
        const nm = musicNoteMotes[mn];
        nm.visible = musicPlaying;
        if (musicPlaying) {
          const ph = (time * 0.7 + mn * 0.25) % 1;
          const ang = time * 2.2 + mn * 1.57;
          nm.position.set(Math.cos(ang) * 0.24, 1.08 + ph * 0.78, Math.sin(ang) * 0.24);
          nm.rotation.y = time * 2.5 + mn;
          nm.scale.setScalar(0.6 + Math.sin(ph * Math.PI) * 0.6);
        }
        const pnm = pianoNotes[mn];
        pnm.visible = musicPlaying;
        if (musicPlaying) {
          const ph = (time * 0.65 + mn * 0.25) % 1;
          pnm.position.set((mn - 1.5) * 0.28, 1.15 + ph * 0.8, 0.2);
          pnm.rotation.y = time * 2.2 + mn;
        }
      }

      // 2. Live Weather Picture Window Tint
      if (weatherId === 'stardust' || weatherId === 'aurora') {
        weatherWinMat.color.setHex(0x1f2857);
        weatherWinMat.emissive.setHex(0x3a488f);
      } else if (weatherId === 'drizzle') {
        weatherWinMat.color.setHex(0x5e7d9e);
        weatherWinMat.emissive.setHex(0x2e4e6e);
      } else if (weatherId === 'snowy') {
        weatherWinMat.color.setHex(0xcbe8ff);
        weatherWinMat.emissive.setHex(0x7fb4e0);
      } else {
        weatherWinMat.color.setHex(0x7bc6f7);
        weatherWinMat.emissive.setHex(0x3b8ed6);
      }

      // 3. Kitchen Oven, Kettle Steam & Icebox Door
      ovenWindowMat.emissiveIntensity = ovenBaking ? 0.95 + Math.sin(time * 5.2) * 0.12 : 0.06;
      stoveBurnerMat.emissiveIntensity = ovenBaking || kettleSteamingFast ? 0.82 + Math.sin(time * 4.5) * 0.14 : 0.12;
      ovenMuffinTray.scale.y = ovenBaking ? 1.0 + Math.sin(time * 2.4) * 0.12 : 0.78;
      for (let ks = 0; ks < kettleSteams.length; ks++) {
        const ksm = kettleSteams[ks];
        const rate = kettleSteamingFast ? 1.15 : 0.42;
        const ph = (time * rate + ks * 0.25) % 1;
        ksm.position.set(Math.sin(time * 3 + ks) * 0.04, 1.35 + ph * (kettleSteamingFast ? 0.85 : 0.46), 0.08);
        ksm.scale.setScalar((kettleSteamingFast ? 0.9 : 0.45) * (0.45 + Math.sin(ph * Math.PI) * 0.7));
      }
      const targetDoorAngle = iceboxOpen ? -1.25 : 0;
      iceboxDoorAngle += (targetDoorAngle - iceboxDoorAngle) * 0.14;
      fridgeDoorPivot.rotation.y = iceboxDoorAngle;
      for (let fm = 0; fm < frostMists.length; fm++) {
        const fmesh = frostMists[fm];
        fmesh.visible = iceboxDoorAngle < -0.2;
        if (fmesh.visible) {
          const ph = (time * 0.75 + fm * 0.33) % 1;
          fmesh.position.set(0.45 + ph * 0.55, 0.88 + fm * 0.34 - ph * 0.2, -0.15 + fm * 0.18);
          fmesh.scale.setScalar(0.6 + Math.sin(ph * Math.PI) * 0.75);
        }
      }

      // 4. Bedroom Night Lamp & Sleep 'Zzz' Motes
      bedroomLampLight.visible = lampOn;
      lampShadeMat.emissiveIntensity = lampOn ? 0.92 : 0.04;
      lampShadeMat.color.setHex(lampOn ? 0xffe488 : 0x9ca3af);
      const isSleepingInBed = poseState?.mode === 'sleep';
      for (let m = 0; m < sleepMotes.length; m++) {
        const sm = sleepMotes[m];
        sm.visible = isSleepingInBed;
        if (isSleepingInBed) {
          const ph = (time * 0.36 + m * 0.25) % 1;
          sm.position.set(
            -11.0 + Math.sin(time * 1.4 + m * 1.6) * 0.24,
            1.25 + ph * 0.95,
            -9.4 + Math.cos(time * 1.1 + m) * 0.14
          );
          sm.rotation.y = time * 1.5 + m;
          sm.scale.setScalar(0.55 + Math.sin(ph * Math.PI) * 0.55);
        }
      }

      // 4B. Study Globe, Orrery & Articulated 3D Observatory Telescope
      globeRing.rotation.y = time * 0.85;
      globeRing.rotation.z = Math.sin(time * 0.5) * 0.28;
      orreryOrbit.rotation.y = time * 0.9;
      if (liveEffects?.telescopeAzimuth !== undefined && liveEffects?.telescopeAltitude !== undefined) {
        const azRad = THREE.MathUtils.degToRad(liveEffects.telescopeAzimuth);
        const altRad = THREE.MathUtils.degToRad(Math.max(10, Math.min(82, liveEffects.telescopeAltitude)));
        scopeAzimuthPivot.rotation.y += (-azRad - scopeAzimuthPivot.rotation.y) * 0.16;
        scopeAltitudePivot.rotation.x += (Math.PI * 0.5 - altRad - scopeAltitudePivot.rotation.x) * 0.16;
      } else {
        scopeAzimuthPivot.rotation.y = -0.68 + (stargazingNow ? Math.sin(time * 0.9) * 0.09 : 0);
        scopeAltitudePivot.rotation.x = 0.64;
      }
      scopeLensMat.emissiveIntensity = stargazingNow ? 1.3 + Math.sin(time * 4.2) * 0.25 : 0.6;
      for (let sm = 0; sm < starMotes.length; sm++) {
        const mote = starMotes[sm];
        mote.visible = stargazingNow;
        if (stargazingNow) {
          const ang = time * 1.8 + sm * 1.57;
          mote.position.set(Math.cos(ang) * 0.42, 1.72 + Math.sin(time * 2.5 + sm) * 0.2, Math.sin(ang) * 0.42);
          mote.rotation.y = time * 3 + sm;
          mote.scale.setScalar(0.75 + Math.sin(time * 4 + sm) * 0.25);
        }
      }

      // 5. Sunroom Garden Planters, Swing Chair & Tipping Watering Can
      const plots = cottage?.gardenPlots || [];
      for (let i = 0; i < gardenSlotGroups.length; i++) {
        const slot = gardenSlotGroups[i];
        const plot = plots[i];
        if (!plot) {
          slot.sprout.visible = false;
          slot.leafCrown.visible = false;
          slot.flowerHead.visible = false;
        } else {
          const st = plot.stage || 1;
          slot.sprout.visible = st === 1;
          slot.leafCrown.visible = st >= 2;
          slot.flowerHead.visible = st >= 3;
          if (st >= 3) {
            const sn = (plot.seedType || '').toLowerCase();
            const matIdx = sn.includes('sky') || sn.includes('cirrus') ? 1 : sn.includes('glow') ? 2 : sn.includes('ember') ? 3 : 0;
            slot.flowerHead.material = bloomMats[matIdx];
            slot.flowerHead.position.y = 0.68 + Math.sin(time * 2.4 + i) * 0.02;
          }
        }
      }
      swingBasket.rotation.x = Math.sin(time * 1.2) * (poseState?.spotId === 'sit_swing' ? 0.14 : 0.04);
      if (wateringNow) {
        canGroup.position.set(11.35 + Math.sin(time * 2.5) * 1.55, 1.52, -10.1);
        canGroup.rotation.z = 0.48;
      } else {
        canGroup.position.set(14.0, 0.94, -10.5);
        canGroup.rotation.z = 0;
      }
      for (let wd = 0; wd < wateringDrops.length; wd++) {
        const dm = wateringDrops[wd];
        dm.visible = wateringNow;
        if (wateringNow) {
          const ph = (time * 1.9 + wd * 0.16) % 1;
          dm.position.set(canGroup.position.x - 0.36 + (wd % 2) * 0.08, 1.42 - ph * 0.44, -10.45 + ((wd % 3) - 1) * 0.06);
        }
      }

      // 6. Bath Tub Water, Incense Smoke & Vanity Mirror
      faucetStream.visible = mirrorSplashing;
      for (let ms = 0; ms < mirrorSparkles.length; ms++) {
        const msp = mirrorSparkles[ms];
        msp.visible = mirrorSplashing;
        if (mirrorSplashing) {
          const ang = time * 3.0 + ms * 1.57;
          msp.position.set(Math.cos(ang) * 0.42, 1.62 + Math.sin(ang) * 0.32, -0.25);
          msp.scale.setScalar(0.65 + Math.sin(time * 6 + ms) * 0.35);
        }
      }
      incenseEmber.visible = incenseLit;
      for (let iw = 0; iw < incenseWisps.length; iw++) {
        const wm = incenseWisps[iw];
        wm.visible = incenseLit;
        if (incenseLit) {
          const ph = (time * 0.35 + iw * 0.25) % 1;
          wm.position.set(Math.sin(time * 2.2 + iw) * 0.08, 0.96 + ph * 0.85, Math.cos(time * 1.7 + iw) * 0.06);
          wm.scale.setScalar(0.45 + Math.sin(ph * Math.PI) * 0.65);
        }
      }
      const isBathing = poseState?.mode === 'bath';
      tubWater.visible = tubFilled;
      tubBasinFloor.visible = tubFilled;
      tubRipple1.visible = tubFilled;
      tubRipple2.visible = tubFilled;
      tubAquaLight.visible = tubFilled;
      duckGroup.visible = tubFilled;
      if (tubFilled) {
        tubCausticTex.offset.x = (time * 0.045) % 1;
        tubCausticTex.offset.y = (time * 0.032) % 1;
        tubWater.position.y = 0.74 + Math.sin(time * 2.2) * 0.008 + (isBathing ? 0.025 : 0);
        const r1 = 0.7 + ((time * (isBathing ? 0.95 : 0.45)) % 1) * 0.82;
        const r2 = 0.7 + ((time * (isBathing ? 0.95 : 0.45) + 0.5) % 1) * 0.82;
        tubRipple1.scale.set(r1 * 1.2, r1 * 0.9, 1);
        tubRipple2.scale.set(r2 * 1.2, r2 * 0.9, 1);
        tubRipple1.position.y = tubWater.position.y + 0.015;
        tubRipple2.position.y = tubWater.position.y + 0.015;
        duckGroup.position.y = tubWater.position.y + 0.02 + Math.sin(time * 3.1) * 0.025;
        duckGroup.rotation.y = Math.sin(time * 1.4) * 0.35;
        duckGroup.rotation.z = Math.cos(time * 2.6) * 0.08;
      }
      for (let b = 0; b < tubBubbles.length; b++) {
        const bm = tubBubbles[b];
        bm.visible = tubFilled && bubbleBath;
        if (bm.visible) {
          const ang = (b / tubBubbles.length) * Math.PI * 2 + time * 0.08;
          const rad = 0.38 + ((b * 17) % 5) * 0.14 + Math.sin(time * 1.6 + b) * 0.04;
          bm.position.set(
            Math.cos(ang) * rad * 1.18,
            0.75 + (isBathing ? 0.03 : 0) + Math.sin(time * 2.8 + b) * 0.025,
            Math.sin(ang) * rad * 0.88
          );
        }
      }
      for (let s = 0; s < tubSteams.length; s++) {
        const stMesh = tubSteams[s];
        stMesh.visible = tubFilled;
        if (tubFilled) {
          const ph = (time * 0.42 + s * 0.2) % 1;
          stMesh.position.y = 0.94 + ph * 0.88;
          stMesh.scale.setScalar(0.45 + Math.sin(ph * Math.PI) * 0.62);
        }
      }

      // 7. Panoramic Wall Aquarium
      kelpGreen.rotation.z = Math.sin(time * 1.4) * 0.08;
      kelpGreen2.rotation.z = Math.cos(time * 1.2) * 0.09;
      for (let ab = 0; ab < aqBubbles.length; ab++) {
        const abm = aqBubbles[ab];
        const ph = (time * 0.55 + ab * 0.2) % 1;
        abm.position.y = 0.8 + ph * 1.38;
        abm.scale.setScalar(0.6 + Math.sin(ph * Math.PI) * 0.45);
      }
      for (let af = 0; af < aqFlakes.length; af++) {
        const afm = aqFlakes[af];
        afm.visible = aquariumFed;
        if (aquariumFed) {
          const ph = (time * 0.48 + af * 0.18) % 1;
          afm.position.set(-0.08 + Math.sin(time * 3 + af) * 0.12, 2.1 - ph * 1.2, (af - 2) * 0.52);
          afm.rotation.y = time * 4 + af;
        }
      }
      const fishCount = Math.min(aqFishMeshes.length, Math.max(2, aquariumFishList.length));
      for (let f = 0; f < aqFishMeshes.length; f++) {
        const fm = aqFishMeshes[f];
        fm.visible = f < fishCount;
        if (fm.visible) {
          const speed = (aquariumFed ? 1.55 : 0.65) + (f % 3) * 0.22;
          const phase = time * speed + f * 1.37;
          const travel = Math.sin(phase);
          fm.position.set(
            (f % 2 === 0 ? -0.08 : 0.08) + Math.sin(time * 1.4 + f) * 0.08,
            (aquariumFed ? 1.44 : 1.08) + (f % 3) * 0.32 + Math.sin(time * (aquariumFed ? 4.4 : 2.2) + f * 2) * 0.09,
            travel * 1.42
          );
          fm.rotation.y = Math.cos(phase) >= 0 ? 0 : Math.PI;
        }
      }

      // 8. Custom Placed Furniture Sync
      const placed = cottage?.decorationsPlaced || [];
      activeKeys.clear();
      for (let i = 0; i < placed.length; i++) {
        const deco = placed[i];
        activeKeys.add(deco.id);
        let entry = placedMap.get(deco.id);
        if (!entry) {
          const model = buildFurniture3DModel(deco.name);
          model.userData.houseDecoId = deco.id;
          decoGroup.add(model);
          entry = {
            key: deco.id,
            mesh: model,
            baseY: 0.03,
            lastTrigger: deco.lastInteractedAt || 0,
          };
          placedMap.set(deco.id, entry);
        }
        const room = (deco.room || 'living') as HouseRoomId;
        const pos = mapRoomPercentToHouseWorld(room, deco.x, deco.y);
        const ageMs = deco.lastInteractedAt ? nowMs - deco.lastInteractedAt : 99999;
        const bounce = ageMs < 1400 ? Math.abs(Math.sin((ageMs / 1000) * Math.PI * 3)) * 0.24 : 0;
        entry.mesh.position.set(pos.x, pos.y + bounce, pos.z);
        if (ageMs < 1400) {
          entry.mesh.rotation.y = Math.sin((ageMs / 1000) * Math.PI * 2) * 0.25;
        } else {
          entry.mesh.rotation.y = 0;
        }
      }
      for (const [k, entry] of placedMap.entries()) {
        if (!activeKeys.has(k)) {
          decoGroup.remove(entry.mesh);
          placedMap.delete(k);
        }
      }
    },
    dispose: () => {
      for (const g of decoLocalGeos) g.dispose();
      for (const m of decoLocalMats) m.dispose();
      placedMap.clear();
    },
  };
}
