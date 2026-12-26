/**
 * Mochi Meadows 2 — Full 3D Two-Story Mochi Manor Estate
 * 10 Connected Rooms across 2 Full Stories (7 Ground Floor + 3 Second-Floor Suites & Mezzanine Gallery)
 *
 * Architectural Floorplan (Local House Units; 1 unit = T = 40px, centered at HOUSE_ORIGIN_TX/TZ):
 *   North (dz = -13.0)
 *   ┌──────────────────┬──────────────────┬──────────────────┬─────────────────┐
 *   │  1F: BEDROOM     │  1F: STUDY       │  1F: BATH & REEF │                 │
 *   │  2F: ATELIER     │  2F: OBSERVATORY │  2F: TEA LOFT    │   BOTANICAL     │
 *   │  (-19..-7, -13..0│  (-7..+7,-13..0) │  (+7..+19,-13..0)│   SUNROOM       │
 *   ├────── arch ──────┼── arch + STAIRS ─┼────── arch ──────┤  (+19..+28,     │
 *   │  1F: KITCHEN     │  1F: LIVING      │  1F: DINING      │    -13..+13)    │
 *   │  (-19..-7, 0..13)│  (-7..+7, 0..13) │  (+7..+19, 0..13)│                 │
 *   └──────────────────┴── [FRONT DOOR] ──┴──────────────────┴─────────────────┘
 *   South (dz = +13.0)
 */

import * as THREE from 'three';
import { T, WeatherId, HOUSE_DECOR_THEMES } from './constants';
import { CottageDecoration, CottageState, HouseLiveEffects, HousePoseMode, HousePoseState, HouseRoomId } from './engine';
import { ArchMaterialPack, TrackGeoFn, TrackMatFn } from './architecturePack3D';
import { getWorldCausticTexture, getWorldTextureSet } from './worldTextures3D';
import { attachHouseHomeLife3D, HouseLoreContext } from './houseHomeLife3D';
import { buildHouseCarrySystem3D } from './houseCarry3D';
import { buildHouseExpansion3D } from './houseExpansion3D';
import { paintGalleryArtworkCanvas } from './houseInspect3D';

export const HOUSE_ORIGIN_TX = 130;
export const HOUSE_ORIGIN_TZ = 130;
export const HOUSE_MIN_X = -28.0;
export const HOUSE_MAX_X = 36.0;
export const HOUSE_HALF_W = 23.5;
export const HOUSE_HALF_D = 13.0;
export const HOUSE_LOFT_ELEVATION = 3.55;

export const HOUSE_SPAWN_POS = {
  x: HOUSE_ORIGIN_TX * T,
  y: (HOUSE_ORIGIN_TZ + 10.6) * T,
};

export const HOUSE_DOOR_POS = {
  x: HOUSE_ORIGIN_TX * T,
  y: (HOUSE_ORIGIN_TZ + 12.1) * T,
};

// Unobstructed Grand Staircase anchors for automatic click-to-walk floor transitions
export const HOUSE_STAIR_ANCHOR = {
  bottomX: (HOUSE_ORIGIN_TX + 5.25) * T,
  bottomY: (HOUSE_ORIGIN_TZ + 6.6) * T,
  topX: (HOUSE_ORIGIN_TX + 5.25) * T,
  topY: (HOUSE_ORIGIN_TZ - 1.35) * T,
  galleryMidX: (HOUSE_ORIGIN_TX + 0.0) * T,
  galleryMidY: (HOUSE_ORIGIN_TZ - 2.4) * T,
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
  bedroom: { minX: -19.0, maxX: -7.0, minZ: -13.0, maxZ: 0, floorPadX: 1.2, floorPadZ: 1.2, elevY: 0 },
  study: { minX: -7.0, maxX: 7.0, minZ: -13.0, maxZ: 0, floorPadX: 1.2, floorPadZ: 1.2, elevY: 0 },
  bath: { minX: 7.0, maxX: 19.0, minZ: -13.0, maxZ: 0, floorPadX: 1.2, floorPadZ: 1.2, elevY: 0 },
  kitchen: { minX: -19.0, maxX: -7.0, minZ: 0, maxZ: 13.0, floorPadX: 1.2, floorPadZ: 1.2, elevY: 0 },
  living: { minX: -7.0, maxX: 7.0, minZ: 0, maxZ: 13.0, floorPadX: 1.2, floorPadZ: 1.2, elevY: 0 },
  dining: { minX: 7.0, maxX: 19.0, minZ: 0, maxZ: 13.0, floorPadX: 1.2, floorPadZ: 1.2, elevY: 0 },
  conservatory: { minX: 19.0, maxX: 28.0, minZ: -13.0, maxZ: 13.0, floorPadX: 1.0, floorPadZ: 1.4, elevY: 0 },
  atelier: { minX: -19.0, maxX: -7.0, minZ: -13.0, maxZ: -0.2, floorPadX: 1.2, floorPadZ: 1.1, elevY: HOUSE_LOFT_ELEVATION },
  observatory: { minX: -7.0, maxX: 7.0, minZ: -13.0, maxZ: -4.6, floorPadX: 1.1, floorPadZ: 1.0, elevY: HOUSE_LOFT_ELEVATION },
  tea_loft: { minX: 7.0, maxX: 19.0, minZ: -13.0, maxZ: -0.2, floorPadX: 1.2, floorPadZ: 1.1, elevY: HOUSE_LOFT_ELEVATION },
  laundry: { minX: -28.0, maxX: -19.0, minZ: 0, maxZ: 13.0, floorPadX: 1.0, floorPadZ: 1.2, elevY: 0 },
  lounge: { minX: -28.0, maxX: -19.0, minZ: -13.0, maxZ: 0, floorPadX: 1.0, floorPadZ: 1.2, elevY: 0 },
  attic: { minX: -28.0, maxX: -19.0, minZ: -13.0, maxZ: -0.2, floorPadX: 1.0, floorPadZ: 1.1, elevY: HOUSE_LOFT_ELEVATION },
  patio: { minX: 28.0, maxX: 36.0, minZ: -10.5, maxZ: 10.5, floorPadX: 1.0, floorPadZ: 1.2, elevY: 0 },
};

// Partition walls with grand 3.6–4.4 unit timber colonnade archways + cohesive furniture footprints.
// Colliders are cleanly separated by elevation floorY (1F <= 1.8 vs 2F >= 2.0) and never pinch stairways!
const INTERIOR_COLLIDERS: LocalBoxCollider[] = [
  // === 1F PARTITIONS (only active at ground height or full height where wall rises cleanly) ===
  // North-South partition x = -7.0: Bedroom<->Study arch at z = -6.5 (-8.3..-4.7), Kitchen<->Living arch at z = +9.0 (+7.0..+11.0)
  { minX: -7.24, maxX: -6.76, minZ: -13.0, maxZ: -8.3, maxFloor: 2.0 },
  { minX: -7.24, maxX: -6.76, minZ: -4.7, maxZ: 7.0, maxFloor: 2.0 },
  { minX: -7.24, maxX: -6.76, minZ: 11.0, maxZ: 13.0, maxFloor: 2.0 },

  // North-South partition x = +7.0: Study<->Bath arch at z = -6.5 (-8.3..-4.7), Living<->Dining arch at z = +8.5 (+6.5..+10.5)
  { minX: 6.76, maxX: 7.24, minZ: -13.0, maxZ: -8.3, maxFloor: 2.0 },
  { minX: 6.76, maxX: 7.24, minZ: -4.7, maxZ: 6.5, maxFloor: 2.0 },
  { minX: 6.76, maxX: 7.24, minZ: 10.5, maxZ: 13.0, maxFloor: 2.0 },

  // East Wing conservatory glass partition x = +19.0 (z: -13..+13): French doorways at z = -6.5 (-8.5..-4.5) and z = +6.5 (+4.3..+8.7)
  { minX: 18.76, maxX: 19.24, minZ: -13.0, maxZ: -8.5 },
  { minX: 18.76, maxX: 19.24, minZ: -4.5, maxZ: 4.3 },
  { minX: 18.76, maxX: 19.24, minZ: 8.7, maxZ: 13.0 },

  // East-West partition z = 0: arches at x = -13.0 (-14.8..-11.2), x = -1.5 (-3.4..+0.4), x = +13.0 (+11.1..+14.9)
  // Stairwell occupies x = +3.85..+6.76 across z = +5.8..-0.2! Guard Study back-under-stairs at z = -0.35 (maxFloor 1.45)
  { minX: -19.0, maxX: -14.8, minZ: -0.24, maxZ: 0.24, maxFloor: 2.0 },
  { minX: -11.2, maxX: -3.4, minZ: -0.24, maxZ: 0.24, maxFloor: 2.0 },
  { minX: 0.4, maxX: 3.82, minZ: -0.24, maxZ: 0.24, maxFloor: 2.0 },
  { minX: 3.85, maxX: 6.76, minZ: -0.5, maxZ: -0.1, maxFloor: 1.45 }, // Prevents ground Study walking under top stair tread, NEVER blocks 2F descent!
  { minX: 7.24, maxX: 11.1, minZ: -0.24, maxZ: 0.24, maxFloor: 2.0 },
  { minX: 14.9, maxX: 19.0, minZ: -0.24, maxZ: 0.24, maxFloor: 2.0 },

  // Grand Atrium Staircase left-side balustrade rail ONLY (x = +3.72, z = -0.15 .. +5.55)
  { minX: 3.58, maxX: 3.86, minZ: -0.15, maxZ: 5.55, minFloor: 0, maxFloor: 3.9 },

  // === 1F FURNITURE: HEARTH-CENTERED LIVING ATRIUM (x: -7..+7, z: 0..+13) ===
  { minX: -6.8, maxX: -4.9, minZ: 3.4, maxZ: 5.4, maxFloor: 2.0 }, // Brick Hearth Fireplace
  { minX: -2.32, maxX: -1.18, minZ: 2.85, maxZ: 5.95, maxFloor: 2.0 }, // Cloud Sofa facing West into Fireplace
  { minX: -4.32, maxX: -3.48, minZ: 3.62, maxZ: 5.18, maxFloor: 2.0 }, // Cedar Coffee Table on Hearth Rug
  { minX: -4.55, maxX: -3.35, minZ: 6.25, maxZ: 7.45, maxFloor: 2.0 }, // Wingback Hearth Armchair
  { minX: -4.4, maxX: -3.4, minZ: 1.55, maxZ: 2.55, maxFloor: 2.0 }, // Velvet Hearth Cushion
  { minX: -5.15, maxX: -3.25, minZ: 10.5, maxZ: 12.05, maxFloor: 2.0 }, // Rosewood Parlour Piano & Bench (SW bay)
  { minX: 1.8, maxX: 2.9, minZ: 9.1, maxZ: 10.1, maxFloor: 2.0 }, // Carousel Music Box Table
  { minX: 4.9, maxX: 6.1, minZ: 10.8, maxZ: 12.0, maxFloor: 2.0 }, // Corner Blossom Tree

  // === 1F FURNITURE: L-SHAPED KITCHEN & BREAKFAST NOOK (x: -19..-7, z: 0..+13) ===
  { minX: -18.6, maxX: -8.5, minZ: 0.55, maxZ: 2.05, maxFloor: 2.0 }, // North Counter, Oven, Kettle, Spice Rack
  { minX: -18.8, maxX: -17.3, minZ: 1.9, maxZ: 4.1, maxFloor: 2.0 }, // L-Return Pantry & Herb Counter (clear of Laundry arch)
  { minX: -18.7, maxX: -16.9, minZ: 9.6, maxZ: 11.6, maxFloor: 2.0 }, // Cold-Mist Icebox (SW corner, clear of Laundry arch)
  { minX: -13.8, maxX: -11.0, minZ: 7.3, maxZ: 9.1, maxFloor: 2.0 }, // Baking Island & Breakfast Nook Table
  { minX: -14.1, maxX: -10.9, minZ: 11.75, maxZ: 12.85, maxFloor: 2.0 }, // South Kitchen Window Seat

  // === 1F FURNITURE: DINING BANQUET HALL (x: +7..+19, z: 0..+13) ===
  { minX: 11.0, maxX: 15.0, minZ: 5.6, maxZ: 8.0, maxFloor: 2.0 }, // Grand Oak Banquet Table
  { minX: 15.1, maxX: 18.1, minZ: 0.7, maxZ: 2.0, maxFloor: 2.0 }, // Porcelain China Hutch (North-East wall, keeping Conservatory doors open!)
  { minX: 9.2, maxX: 12.0, minZ: 0.7, maxZ: 1.9, maxFloor: 2.0 }, // Dessert Buffet Sideboard (North-West wall)

  // === 1F FURNITURE: BEDROOM SUITE (x: -19..-7, z: -13..0) ===
  { minX: -14.75, maxX: -11.25, minZ: -11.6, maxZ: -8.0, maxFloor: 2.0 }, // Canopy Four-Poster Bed
  { minX: -10.1, maxX: -8.7, minZ: -11.0, maxZ: -9.6, maxFloor: 2.0 }, // East Nightstand Lamp & Firefly Jar
  { minX: -17.3, maxX: -15.9, minZ: -11.0, maxZ: -9.6, maxFloor: 2.0 }, // West Matching Book Nightstand
  // West archway at z = -8.5..-4.5 kept wide open into Game & Vinyl Lounge
  { minX: -18.6, maxX: -16.4, minZ: -3.8, maxZ: -1.2, maxFloor: 2.0 }, // Carved Wardrobe (SW dressing nook)
  { minX: -9.0, maxX: -7.6, minZ: -3.6, maxZ: -1.4, maxFloor: 2.0 }, // Pearl Vanity Mirror Dresser (SE dressing wall)
  { minX: -11.4, maxX: -10.2, minZ: -4.2, maxZ: -3.0, maxFloor: 2.0 }, // Moon Pouf

  // === 1F FURNITURE: STUDY & LIBRARY (x: -7..+7, z: -13..0) ===
  { minX: -5.5, maxX: -2.9, minZ: -12.6, maxZ: -11.4, maxFloor: 2.0 }, // West Bookcase
  { minX: -1.3, maxX: 1.3, minZ: -12.6, maxZ: -11.4, maxFloor: 2.0 }, // Center Bookcase
  { minX: 2.9, maxX: 5.5, minZ: -12.6, maxZ: -11.4, maxFloor: 2.0 }, // East Bookcase
  { minX: -1.4, maxX: 1.4, minZ: -6.4, maxZ: -4.8, maxFloor: 2.0 }, // Song Weaver Desk
  { minX: -0.55, maxX: 0.55, minZ: -4.35, maxZ: -3.45, maxFloor: 2.0 }, // Study Chair
  { minX: -5.5, maxX: -4.3, minZ: -3.6, maxZ: -2.4, maxFloor: 2.0 }, // Armillary Globe
  { minX: -5.5, maxX: -4.3, minZ: -9.4, maxZ: -8.2, maxFloor: 2.0 }, // Scroll Bureau
  { minX: 3.6, maxX: 5.2, minZ: -9.7, maxZ: -8.7, maxFloor: 2.0 }, // East Library Reading Settee

  // === 1F FURNITURE: HINOKI BATHHOUSE & REEF SPA (x: +7..+19, z: -13..0) ===
  { minX: 9.2, maxX: 11.6, minZ: -12.5, maxZ: -10.8, maxFloor: 2.0 }, // Vanity Sink & Gold Mirror
  { minX: 14.5, maxX: 16.3, minZ: -11.8, maxZ: -10.2, maxFloor: 2.0 }, // Incense Shrine Table
  { minX: 11.5, maxX: 14.9, minZ: -7.2, maxZ: -4.4, maxFloor: 2.0 }, // Cedar Soaking Tub on Slatted Dais
  { minX: 10.1, maxX: 11.1, minZ: -6.3, maxZ: -5.3, maxFloor: 2.0 }, // Bath Stool
  { minX: 7.4, maxX: 8.8, minZ: -4.5, maxZ: -0.5, maxFloor: 2.0 }, // West-Wall Glowing Coral Reef Aquarium (facing East!)

  // === 1F FURNITURE: BOTANICAL SUNROOM (x: +19..+28, z: -13..+13) ===
  { minX: 20.5, maxX: 26.6, minZ: -11.8, maxZ: -10.1, maxFloor: 2.0 }, // Planter Potting Bench
  { minX: 25.4, maxX: 27.0, minZ: -6.8, maxZ: -4.4, maxFloor: 2.0 }, // Cedar Garden Bench
  { minX: 20.4, maxX: 22.0, minZ: -3.6, maxZ: -2.0, maxFloor: 2.0 }, // Swing Chair
  { minX: 23.0, maxX: 24.6, minZ: 1.0, maxZ: 2.6, maxFloor: 2.0 }, // Crystal Birdbath
  { minX: 22.5, maxX: 24.7, minZ: 7.4, maxZ: 9.4, maxFloor: 2.0 }, // Conservatory Tea Table

  // === 2ND STORY (y = 3.55; active ONLY when minFloor: 2.0) ===
  // 2F South Boundary & Mezzanine Balcony Railing at z = -0.2 (leaves Stairhead OPEN at x: +3.75..+6.8!)
  { minX: -19.0, maxX: 3.75, minZ: -0.45, maxZ: 0.05, minFloor: 2.0 },
  { minX: 7.0, maxX: 19.0, minZ: -0.45, maxZ: 0.05, minFloor: 2.0 },
  // 2F East Edge (no walking out into Conservatory roof from 2F; Tea Loft overlooks East glass)
  { minX: 18.65, maxX: 19.3, minZ: -13.0, maxZ: -0.1, minFloor: 2.0 },
  // 2F Internal Wall x = -7.0 (Atelier <-> Gallery/Observatory): wide doorways at z = -2.4 and z = -8.5
  { minX: -7.24, maxX: -6.76, minZ: -13.0, maxZ: -10.0, minFloor: 2.0 },
  { minX: -7.24, maxX: -6.76, minZ: -7.0, maxZ: -3.9, minFloor: 2.0 },
  { minX: -7.24, maxX: -6.76, minZ: -0.9, maxZ: 0.0, minFloor: 2.0 },
  // 2F Internal Wall x = +7.0 (Gallery/Observatory <-> Tea Loft): wide doorways at z = -2.4 and z = -8.5
  { minX: 6.76, maxX: 7.24, minZ: -13.0, maxZ: -10.0, minFloor: 2.0 },
  { minX: 6.76, maxX: 7.24, minZ: -7.0, maxZ: -3.9, minFloor: 2.0 },
  { minX: 6.76, maxX: 7.24, minZ: -0.9, maxZ: 0.0, minFloor: 2.0 },
  // 2F Gallery <-> Observatory arched piers at z = -4.6 (open center x: -3.2..+3.2)
  { minX: -7.0, maxX: -3.2, minZ: -4.84, maxZ: -4.36, minFloor: 2.0 },
  { minX: 3.2, maxX: 7.0, minZ: -4.84, maxZ: -4.36, minFloor: 2.0 },

  // 2F Observatory Props (x: -7..+7, z: -13..-4.6)
  { minX: 1.0, maxX: 2.7, minZ: -10.0, maxZ: -8.3, minFloor: 2.0 }, // Brass Telescope Tripod
  { minX: -4.9, maxX: -2.9, minZ: -11.4, maxZ: -9.6, minFloor: 2.0 }, // Orrery Star Map Table
  { minX: -2.4, maxX: -1.1, minZ: -8.5, maxZ: -7.2, minFloor: 2.0 }, // Stargaze Velvet Pouf

  // 2F Atelier & Full-Length Mirror Props (x: -19..-7, z: -13..-0.2)
  { minX: -17.9, maxX: -16.1, minZ: -11.8, maxZ: -9.8, minFloor: 2.0 }, // Full-Length Dressing Mirror (NW corner, clear of Attic arch)
  { minX: -13.6, maxX: -11.6, minZ: -10.8, maxZ: -9.0, minFloor: 2.0 }, // Painter's Easel
  { minX: -16.8, maxX: -14.2, minZ: -3.6, maxZ: -2.0, minFloor: 2.0 }, // Velvet Fainting Sofa
  { minX: -10.5, maxX: -8.5, minZ: -11.6, maxZ: -10.2, minFloor: 2.0 }, // Supply & Curio Table

  // 2F Moonlight Tea Loft Props (x: +7..+19, z: -13..-0.2)
  { minX: 11.4, maxX: 14.2, minZ: -7.8, maxZ: -5.4, minFloor: 2.0 }, // Matcha Ceremony Low Table
  { minX: 15.8, maxX: 17.6, minZ: -10.4, maxZ: -8.6, minFloor: 2.0 }, // Celestial Concert Harp
  { minX: 9.0, maxX: 10.6, minZ: -4.0, maxZ: -2.4, minFloor: 2.0 }, // Crescent Daybed

  // === NEW EXPANSION WING COLLIDERS (clean wide archways!) ===
  // West Partition x = -19.0: archways at z = -6.5 (-8.5..-4.5) and z = +6.5 (+4.5..+8.5)
  { minX: -19.24, maxX: -18.76, minZ: -13.0, maxZ: -8.5 },
  { minX: -19.24, maxX: -18.76, minZ: -4.5, maxZ: 4.5 },
  { minX: -19.24, maxX: -18.76, minZ: 8.5, maxZ: 13.0 },
  // West Wing Laundry <-> Lounge divider z = 0 (open doorway x = -25.1..-21.9)
  { minX: -28.0, maxX: -25.1, minZ: -0.24, maxZ: 0.24, maxFloor: 2.0 },
  { minX: -21.9, maxX: -19.0, minZ: -0.24, maxZ: 0.24, maxFloor: 2.0 },
  // West 2F Attic south rail (keep inside z < -0.5)
  { minX: -28.0, maxX: -19.0, minZ: -0.45, maxZ: 0.05, minFloor: 2.0 },
  // East Conservatory <-> Patio French Doors x = +28.0 (open doorway z = -2.8..+2.8)
  { minX: 27.76, maxX: 28.24, minZ: -13.0, maxZ: -2.8 },
  { minX: 27.76, maxX: 28.24, minZ: 2.8, maxZ: 13.0 },
  // Laundry Props
  { minX: -25.6, maxX: -22.8, minZ: 1.4, maxZ: 2.6, maxFloor: 2.0 }, // Copper Wash Basin Counter
  { minX: -26.5, maxX: -25.7, minZ: 8.5, maxZ: 10.5, maxFloor: 2.0 }, // Drying Rack
  // Lounge Props
  { minX: -24.9, maxX: -22.3, minZ: -12.2, maxZ: -11.2, maxFloor: 2.0 }, // Vinyl Cabinet
  { minX: -24.8, maxX: -22.4, minZ: -7.4, maxZ: -5.8, maxFloor: 2.0 }, // Board-Game Table
  // 2F Attic Props
  { minX: -25.1, maxX: -23.3, minZ: -10.3, maxZ: -9.3, minFloor: 2.0 }, // Treasure Chest
  // Outdoor Patio Props
  { minX: 30.9, maxX: 33.3, minZ: -1.5, maxZ: 0.9, maxFloor: 2.0 }, // Umbrella Table
  { minX: 32.8, maxX: 34.8, minZ: -7.8, maxZ: -6.6, maxFloor: 2.0 }, // Brick Grill
  { minX: 32.5, maxX: 34.7, minZ: 6.5, maxZ: 8.7, maxFloor: 2.0 }, // Corner Fountain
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
  | 'dining_feast'
  | 'sit_dining_chair'
  | 'admire_china'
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
  | 'admire_full_mirror'
  | 'paint_easel'
  | 'lounge_atelier'
  | 'play_harp'
  | 'drink_matcha'
  | 'sit_tea_loft'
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
  | 'open_aquarium'
  | 'admire_portrait'
  | 'read_memory_board'
  | 'inspect_keepsakes'
  | 'pet_hearth_cat'
  | 'read_adventure_map'
  | 'inspect_entry_mail'
  | 'toggle_vinyl'
  | 'scrub_laundry'
  | 'toggle_chest'
  | 'sit_patio'
  | 'grill_patio';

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
  // === LIVING ATRIUM (x: -7..+7, z: 0..+13) ===
  { id: 'exit_house', label: 'Step Outside', icon: '🚪', room: 'living', localX: 0, localZ: 12.1, radius: 2.0 },
  {
    id: 'toggle_fireplace',
    label: 'Hearth Fire',
    icon: '🔥',
    room: 'living',
    localX: -4.85,
    localZ: 4.4,
    radius: 2.2,
    poseSpot: { mode: 'tend_fire', localX: -4.55, localZ: 4.4, elevationY: 0, facingYaw: -Math.PI / 2, exitLocalX: -4.48, exitLocalZ: 5.55 },
  },
  {
    id: 'check_clock',
    label: 'Mantel Clock',
    icon: '🕰️',
    room: 'living',
    localX: -4.5,
    localZ: 5.1,
    radius: 1.75,
    poseSpot: { mode: 'clock', localX: -4.55, localZ: 4.4, elevationY: 0, facingYaw: -Math.PI / 2, exitLocalX: -4.48, exitLocalZ: 5.55 },
  },
  // === PERSONAL HOME LORE, PORTRAITS, KEEPSAKES & HEARTH CAT ===
  {
    id: 'pet_hearth_cat',
    label: 'Pet Miso',
    icon: '🐱',
    room: 'living',
    localX: -5.35,
    localZ: 2.15,
    radius: 1.9,
  },
  {
    id: 'admire_portrait',
    label: 'My Portrait',
    icon: '🖼️',
    room: 'living',
    localX: -5.2,
    localZ: 3.9,
    radius: 2.2,
  },
  {
    id: 'read_memory_board',
    label: 'Memory Corkboard',
    icon: '📌',
    room: 'living',
    localX: -5.4,
    localZ: 1.45,
    radius: 2.1,
  },
  {
    id: 'inspect_entry_mail',
    label: 'Letters & Keys',
    icon: '💌',
    room: 'living',
    localX: 3.7,
    localZ: 11.4,
    radius: 1.95,
  },
  {
    id: 'inspect_keepsakes',
    label: 'Trinket Shelf',
    icon: '🔮',
    room: 'bedroom',
    localX: -8.3,
    localZ: -2.55,
    radius: 2.15,
  },
  {
    id: 'read_adventure_map',
    label: 'Archipelago Map',
    icon: '🗺️',
    room: 'study',
    localX: -5.5,
    localZ: -2.55,
    radius: 2.2,
  },
  // === EXPANSION WING INTERACTABLES (Mudroom, Lounge, 2F Attic & Outdoor Patio) ===
  {
    id: 'scrub_laundry',
    label: 'Wash & Scrub Laundry',
    icon: '🫧',
    room: 'laundry',
    localX: -24.2,
    localZ: 3.1,
    radius: 2.15,
  },
  {
    id: 'toggle_vinyl',
    label: 'Play Vinyl Record',
    icon: '💿',
    room: 'lounge',
    localX: -23.6,
    localZ: -10.6,
    radius: 2.15,
  },
  {
    id: 'toggle_chest',
    label: 'Open Treasure Chest',
    icon: '🗝️',
    room: 'attic',
    localX: -24.2,
    localZ: -8.6,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 2.15,
  },
  {
    id: 'sit_patio',
    label: 'Relax at Patio Table',
    icon: '⛱️',
    room: 'patio',
    localX: 30.2,
    localZ: -0.3,
    radius: 2.2,
    poseSpot: { mode: 'sit', localX: 30.55, localZ: -0.3, elevationY: 0.44, facingYaw: Math.PI / 2, exitLocalX: 29.8, exitLocalZ: -0.3 },
  },
  {
    id: 'grill_patio',
    label: 'Sizzle Garden Grill',
    icon: '🔥',
    room: 'patio',
    localX: 32.3,
    localZ: -7.2,
    radius: 2.15,
  },
  {
    id: 'lounge_sofa',
    label: 'Sit on Cloud Sofa',
    icon: '🛋️',
    room: 'living',
    localX: -2.85,
    localZ: 4.4,
    radius: 2.1,
    poseSpot: { mode: 'sit', localX: -1.9, localZ: 4.4, elevationY: 0.585, facingYaw: -Math.PI / 2, exitLocalX: -2.9, exitLocalZ: 5.65 },
  },
  {
    id: 'sit_hearth_chair',
    label: 'Sit in Hearth Armchair',
    icon: '🪑',
    room: 'living',
    localX: -3.25,
    localZ: 6.85,
    radius: 1.9,
    poseSpot: { mode: 'sit', localX: -3.95, localZ: 6.85, elevationY: 0.49, facingYaw: -2.45, exitLocalX: -2.9, exitLocalZ: 6.85 },
  },
  {
    id: 'sit_cushion',
    label: 'Sit on Velvet Cushion',
    icon: '🟣',
    room: 'living',
    localX: -3.9,
    localZ: 2.05,
    radius: 1.65,
    poseSpot: { mode: 'sit', localX: -3.9, localZ: 2.05, elevationY: 0.25, facingYaw: -0.75, exitLocalX: -2.9, exitLocalZ: 2.05 },
  },
  {
    id: 'play_piano',
    label: 'Play Parlour Piano',
    icon: '🎹',
    room: 'living',
    localX: -4.2,
    localZ: 10.1,
    radius: 2.0,
    poseSpot: { mode: 'piano', localX: -4.2, localZ: 10.73, elevationY: 0.49, facingYaw: 0, exitLocalX: -4.2, exitLocalZ: 9.75 },
  },
  {
    id: 'play_music_box',
    label: 'Play Music Box',
    icon: '🎠',
    room: 'living',
    localX: 2.35,
    localZ: 8.65,
    radius: 1.9,
    poseSpot: { mode: 'wind_box', localX: 2.35, localZ: 8.65, elevationY: 0, facingYaw: 0, exitLocalX: 2.35, exitLocalZ: 8.45 },
  },

  // === KITCHEN & PATISSERIE (x: -19..-7, z: 0..+13) ===
  {
    id: 'bake_muffin',
    label: 'Cloud Pastry Oven',
    icon: '🧁',
    room: 'kitchen',
    localX: -15.5,
    localZ: 2.45,
    radius: 2.0,
    poseSpot: { mode: 'cook', localX: -15.5, localZ: 2.45, elevationY: 0, facingYaw: Math.PI, exitLocalX: -15.5, exitLocalZ: 2.6 },
  },
  {
    id: 'brew_tea',
    label: 'Steep Copper Kettle',
    icon: '🫖',
    room: 'kitchen',
    localX: -12.3,
    localZ: 2.45,
    radius: 2.0,
    poseSpot: { mode: 'brew', localX: -12.3, localZ: 2.45, elevationY: 0, facingYaw: Math.PI, exitLocalX: -12.3, exitLocalZ: 2.6 },
  },
  {
    id: 'open_pantry',
    label: 'Pantry & Spice Shelf',
    icon: '🫙',
    room: 'kitchen',
    localX: -9.8,
    localZ: 2.45,
    radius: 1.9,
    poseSpot: { mode: 'pantry', localX: -9.8, localZ: 2.45, elevationY: 0, facingYaw: Math.PI, exitLocalX: -9.8, exitLocalZ: 2.6 },
  },
  {
    id: 'icebox_snack',
    label: 'Cold-Mist Icebox',
    icon: '🍓',
    room: 'kitchen',
    localX: -16.4,
    localZ: 10.6,
    radius: 2.0,
    poseSpot: { mode: 'icebox', localX: -16.4, localZ: 10.6, elevationY: 0, facingYaw: -Math.PI / 2, exitLocalX: -16.25, exitLocalZ: 10.6 },
  },
  {
    id: 'sit_kitchen',
    label: 'Sit at Kitchen Bar (East)',
    icon: '🥐',
    room: 'kitchen',
    localX: -10.2,
    localZ: 8.2,
    radius: 1.85,
    poseSpot: { mode: 'sit', localX: -10.5, localZ: 8.2, elevationY: 0.48, facingYaw: -Math.PI / 2, exitLocalX: -9.6, exitLocalZ: 8.2 },
  },
  {
    id: 'sit_dining_west',
    label: 'Sit at Kitchen Bar (West)',
    icon: '🍯',
    room: 'kitchen',
    localX: -14.6,
    localZ: 8.2,
    radius: 1.85,
    poseSpot: { mode: 'sit', localX: -14.3, localZ: 8.2, elevationY: 0.48, facingYaw: Math.PI / 2, exitLocalX: -15.2, exitLocalZ: 8.2 },
  },

  // === DINING BANQUET HALL (x: +7..+19, z: 0..+13) ===
  {
    id: 'dining_feast',
    label: 'Banquet Feast Table',
    icon: '🍽️',
    room: 'dining',
    localX: 13.0,
    localZ: 8.6,
    radius: 2.3,
    poseSpot: { mode: 'feast', localX: 13.0, localZ: 5.1, elevationY: 0.52, facingYaw: 0, exitLocalX: 13.0, exitLocalZ: 4.1 },
  },
  {
    id: 'sit_dining_chair',
    label: 'Sit at Banquet Chair',
    icon: '🪑',
    room: 'dining',
    localX: 13.0,
    localZ: 4.6,
    radius: 1.9,
    poseSpot: { mode: 'sit', localX: 13.0, localZ: 5.1, elevationY: 0.52, facingYaw: 0, exitLocalX: 13.0, exitLocalZ: 4.1 },
  },
  {
    id: 'admire_china',
    label: 'Porcelain Hutch',
    icon: '🏺',
    room: 'dining',
    localX: 16.6,
    localZ: 2.55,
    radius: 2.0,
    poseSpot: { mode: 'china', localX: 16.6, localZ: 2.55, elevationY: 0, facingYaw: Math.PI, exitLocalX: 16.6, exitLocalZ: 2.75 },
  },

  // === BEDROOM SUITE (x: -19..-7, z: -13..0) ===
  {
    id: 'rest_bed',
    label: 'Sleep in Patchwork Bed',
    icon: '🛏️',
    room: 'bedroom',
    localX: -13.0,
    localZ: -7.2,
    radius: 2.4,
    poseSpot: { mode: 'sleep', localX: -13.0, localZ: -9.8, elevationY: 0.82, facingYaw: 0, exitLocalX: -13.0, exitLocalZ: -7.1 },
  },
  {
    id: 'open_wardrobe',
    label: 'Carved Wardrobe',
    icon: '👒',
    room: 'bedroom',
    localX: -15.95,
    localZ: -2.5,
    radius: 2.0,
    poseSpot: { mode: 'wardrobe', localX: -15.95, localZ: -2.5, elevationY: 0, facingYaw: -Math.PI / 2, exitLocalX: -15.8, exitLocalZ: -2.5 },
  },
  {
    id: 'toggle_lamp',
    label: 'Bedside Lamp',
    icon: '💡',
    room: 'bedroom',
    localX: -9.4,
    localZ: -9.1,
    radius: 1.9,
    poseSpot: { mode: 'incense', localX: -9.4, localZ: -9.1, elevationY: 0, facingYaw: Math.PI, exitLocalX: -9.4, exitLocalZ: -8.9 },
  },
  {
    id: 'use_dresser',
    label: 'Pearl Vanity Mirror',
    icon: '🪞',
    room: 'bedroom',
    localX: -9.45,
    localZ: -2.5,
    radius: 2.0,
    poseSpot: { mode: 'mirror', localX: -9.45, localZ: -2.5, elevationY: 0, facingYaw: Math.PI / 2, exitLocalX: -9.65, exitLocalZ: -2.5 },
  },
  {
    id: 'sit_bedroom_pouf',
    label: 'Sit on Moon Pouf',
    icon: '🌙',
    room: 'bedroom',
    localX: -10.8,
    localZ: -3.6,
    radius: 1.75,
    poseSpot: { mode: 'sit', localX: -10.8, localZ: -3.6, elevationY: 0.34, facingYaw: 0.3, exitLocalX: -10.8, exitLocalZ: -2.3 },
  },

  // === STUDY & LIBRARY (x: -7..+7, z: -13..0) ===
  {
    id: 'open_songweaver',
    label: 'Song Weaver Desk',
    icon: '🎼',
    room: 'study',
    localX: 0.0,
    localZ: -6.8,
    radius: 2.0,
    poseSpot: { mode: 'write', localX: 0.0, localZ: -3.9, elevationY: 0.52, facingYaw: Math.PI, exitLocalX: -1.45, exitLocalZ: -3.2 },
  },
  {
    id: 'sit_study',
    label: 'Read at Study Desk',
    icon: '📖',
    room: 'study',
    localX: 0.0,
    localZ: -3.0,
    radius: 1.9,
    poseSpot: { mode: 'read', localX: 0.0, localZ: -3.9, elevationY: 0.52, facingYaw: Math.PI, exitLocalX: -1.45, exitLocalZ: -3.2 },
  },
  {
    id: 'read_book',
    label: 'Archipelago Bookshelf',
    icon: '📚',
    room: 'study',
    localX: 0.0,
    localZ: -10.85,
    radius: 2.2,
    poseSpot: { mode: 'read', localX: 0.0, localZ: -10.85, elevationY: 0, facingYaw: Math.PI, exitLocalX: 0.0, exitLocalZ: -10.6 },
  },
  {
    id: 'spin_globe',
    label: 'Spin Starlight Globe',
    icon: '🔮',
    room: 'study',
    localX: -3.85,
    localZ: -3.0,
    radius: 2.0,
    poseSpot: { mode: 'spin_globe', localX: -3.85, localZ: -3.0, elevationY: 0, facingYaw: -Math.PI / 2, exitLocalX: -3.7, exitLocalZ: -3.0 },
  },
  {
    id: 'craft_scroll',
    label: 'Calligraphy Table',
    icon: '📜',
    room: 'study',
    localX: -3.85,
    localZ: -8.8,
    radius: 2.0,
    poseSpot: { mode: 'write', localX: -3.85, localZ: -8.8, elevationY: 0, facingYaw: -Math.PI / 2, exitLocalX: -3.7, exitLocalZ: -8.8 },
  },

  // === BATH & REEF SPA (x: +7..+19, z: -13..0) ===
  {
    id: 'freshen_mirror',
    label: 'Look in Gold Bath Mirror',
    icon: '🪞',
    room: 'bath',
    localX: 10.4,
    localZ: -10.3,
    radius: 2.0,
    poseSpot: { mode: 'mirror', localX: 10.4, localZ: -10.3, elevationY: 0, facingYaw: Math.PI, exitLocalX: 10.4, exitLocalZ: -10.1 },
  },
  {
    id: 'toggle_incense',
    label: 'Cedar Incense Burner',
    icon: '🪔',
    room: 'bath',
    localX: 15.4,
    localZ: -9.7,
    radius: 1.9,
    poseSpot: { mode: 'incense', localX: 15.4, localZ: -9.7, elevationY: 0, facingYaw: Math.PI, exitLocalX: 15.4, exitLocalZ: -9.5 },
  },
  {
    id: 'soak_tub',
    label: 'Bathe in Cedar Tub',
    icon: '🛁',
    room: 'bath',
    localX: 13.2,
    localZ: -7.8,
    radius: 2.35,
    poseSpot: { mode: 'bath', localX: 13.2, localZ: -5.8, elevationY: 0.39, facingYaw: -Math.PI / 2, exitLocalX: 13.2, exitLocalZ: -7.9 },
  },
  {
    id: 'sit_bath',
    label: 'Sit on Bath Stool',
    icon: '🪑',
    room: 'bath',
    localX: 10.6,
    localZ: -7.1,
    radius: 1.75,
    poseSpot: { mode: 'sit', localX: 10.6, localZ: -5.8, elevationY: 0.525, facingYaw: Math.PI / 2, exitLocalX: 10.6, exitLocalZ: -7.2 },
  },
  {
    id: 'open_aquarium',
    label: 'Feed Reef Aquarium',
    icon: '🐠',
    room: 'bath',
    localX: 9.45,
    localZ: -2.5,
    radius: 2.2,
    poseSpot: { mode: 'feed_fish', localX: 9.45, localZ: -2.5, elevationY: 0, facingYaw: -Math.PI / 2, exitLocalX: 9.65, exitLocalZ: -2.5 },
  },

  // === BOTANICAL SUNROOM (x: +19..+28, z: -13..+13) ===
  {
    id: 'open_sunroom',
    label: 'Tend Sunroom Planters',
    icon: '🌱',
    room: 'conservatory',
    localX: 22.8,
    localZ: -9.5,
    radius: 2.2,
    poseSpot: { mode: 'plant', localX: 23.0, localZ: -9.6, elevationY: 0, facingYaw: Math.PI, exitLocalX: 23.0, exitLocalZ: -9.4 },
  },
  {
    id: 'water_sunroom',
    label: 'Mist Sunroom Sprouts',
    icon: '🚿',
    room: 'conservatory',
    localX: 25.0,
    localZ: -9.5,
    radius: 2.1,
    poseSpot: { mode: 'water', localX: 24.4, localZ: -9.6, elevationY: 0, facingYaw: Math.PI, exitLocalX: 24.4, exitLocalZ: -9.4 },
  },
  {
    id: 'sit_sunroom',
    label: 'Sit on Garden Bench',
    icon: '🌿',
    room: 'conservatory',
    localX: 24.8,
    localZ: -5.6,
    radius: 2.0,
    poseSpot: { mode: 'sit', localX: 26.16, localZ: -5.42, elevationY: 0.49, facingYaw: -Math.PI / 2, exitLocalX: 24.6, exitLocalZ: -5.6 },
  },
  {
    id: 'sit_swing',
    label: 'Lounge in Swing Chair',
    icon: '🪴',
    room: 'conservatory',
    localX: 21.2,
    localZ: -2.8,
    radius: 1.9,
    poseSpot: { mode: 'sit', localX: 21.2, localZ: -2.8, elevationY: 0.62, facingYaw: 0.4, exitLocalX: 22.5, exitLocalZ: -2.4 },
  },
  {
    id: 'touch_birdbath',
    label: 'Crystal Birdbath',
    icon: '⛲',
    room: 'conservatory',
    localX: 23.8,
    localZ: 2.8,
    radius: 2.1,
    poseSpot: { mode: 'birdbath', localX: 23.8, localZ: 2.95, elevationY: 0, facingYaw: Math.PI, exitLocalX: 23.8, exitLocalZ: 3.15 },
  },

  // === 2F OBSERVATORY SKY-DOME (floorY = 3.55; x: -7..+7, z: -13..-4.6) ===
  {
    id: 'stargaze',
    label: 'Look Through 3D Telescope',
    icon: '🔭',
    room: 'observatory',
    localX: 1.25,
    localZ: -8.6,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 2.2,
    poseSpot: {
      mode: 'stargaze',
      localX: 1.25,
      localZ: -8.6,
      elevationY: HOUSE_LOFT_ELEVATION,
      facingYaw: 2.32,
      exitLocalX: 0.3,
      exitLocalZ: -7.9,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },
  {
    id: 'read_starmap',
    label: 'Spin Star Map & Orrery',
    icon: '🗺️',
    room: 'observatory',
    localX: -3.9,
    localZ: -9.2,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 2.0,
    poseSpot: {
      mode: 'orrery',
      localX: -3.9,
      localZ: -9.2,
      elevationY: HOUSE_LOFT_ELEVATION,
      facingYaw: Math.PI,
      exitLocalX: -3.9,
      exitLocalZ: -9.0,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },
  {
    id: 'sit_observatory',
    label: 'Sit on Stargaze Pouf',
    icon: '✨',
    room: 'observatory',
    localX: -1.75,
    localZ: -7.85,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 1.75,
    poseSpot: {
      mode: 'sit',
      localX: -1.75,
      localZ: -7.85,
      elevationY: HOUSE_LOFT_ELEVATION + 0.34,
      facingYaw: 2.75,
      exitLocalX: -0.8,
      exitLocalZ: -7.2,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },

  // === 2F PAINTER'S ATELIER & DRESSING MIRROR (floorY = 3.55; x: -19..-7, z: -13..-0.2) ===
  {
    id: 'admire_full_mirror',
    label: 'Look in Full-Length Mirror',
    icon: '🪞',
    room: 'atelier',
    localX: -15.6,
    localZ: -10.0,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 2.35,
    poseSpot: {
      mode: 'mirror',
      localX: -15.75,
      localZ: -9.7,
      elevationY: HOUSE_LOFT_ELEVATION,
      facingYaw: -2.356,
      exitLocalX: -15.25,
      exitLocalZ: -9.2,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },
  {
    id: 'paint_easel',
    label: 'Paint Island Canvas',
    icon: '🎨',
    room: 'atelier',
    localX: -13.0,
    localZ: -8.7,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 2.1,
    poseSpot: {
      mode: 'paint',
      localX: -13.0,
      localZ: -8.82,
      elevationY: HOUSE_LOFT_ELEVATION,
      facingYaw: 2.79,
      exitLocalX: -13.2,
      exitLocalZ: -8.35,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },
  {
    id: 'lounge_atelier',
    label: 'Rest on Atelier Fainting Sofa',
    icon: '🛋️',
    room: 'atelier',
    localX: -15.5,
    localZ: -4.2,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 2.0,
    poseSpot: {
      mode: 'sit',
      localX: -15.5,
      localZ: -2.8,
      elevationY: HOUSE_LOFT_ELEVATION + 0.45,
      facingYaw: 0.15,
      exitLocalX: -15.5,
      exitLocalZ: -4.3,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },

  // === 2F MOONLIGHT TEA LOFT & HARP SALON (floorY = 3.55; x: +7..+19, z: -13..-0.2) ===
  {
    id: 'drink_matcha',
    label: 'Serve Matcha Tea Ceremony',
    icon: '🍵',
    room: 'tea_loft',
    localX: 12.8,
    localZ: -4.8,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 2.2,
    poseSpot: {
      mode: 'tea',
      localX: 12.8,
      localZ: -5.35,
      elevationY: HOUSE_LOFT_ELEVATION + 0.14,
      facingYaw: Math.PI,
      exitLocalX: 12.8,
      exitLocalZ: -4.25,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },
  {
    id: 'play_harp',
    label: 'Strum Celestial Harp',
    icon: '🪕',
    room: 'tea_loft',
    localX: 15.6,
    localZ: -8.4,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 2.1,
    poseSpot: {
      mode: 'harp',
      localX: 15.9,
      localZ: -8.9,
      elevationY: HOUSE_LOFT_ELEVATION + 0.44,
      facingYaw: 2.21,
      exitLocalX: 15.05,
      exitLocalZ: -8.1,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },
  {
    id: 'sit_tea_loft',
    label: 'Relax on Crescent Daybed',
    icon: '🌙',
    room: 'tea_loft',
    localX: 9.8,
    localZ: -4.4,
    floorY: HOUSE_LOFT_ELEVATION,
    radius: 1.9,
    poseSpot: {
      mode: 'sit',
      localX: 9.8,
      localZ: -3.2,
      elevationY: HOUSE_LOFT_ELEVATION + 0.42,
      facingYaw: 0.4,
      exitLocalX: 10.6,
      exitLocalZ: -4.5,
      exitFloorY: HOUSE_LOFT_ELEVATION,
    },
  },
];

export function getHouseElevationForRoom(room: HouseRoomId): number {
  return ROOM_LOCAL_BOUNDS[room]?.elevY || 0;
}

/**
 * Computes smooth floor elevation inside the 2-story Manor Estate.
 * Grand Atrium Staircase: `x in [3.85, 6.76]`, climbing smoothly Northward from `z = +5.8` (y=0) to `z = -0.2` (y=3.55).
 */
export function resolveHouseElevation(worldX: number, worldY: number, currentFloorY = 0): number {
  const lx = worldX / T - HOUSE_ORIGIN_TX;
  const lz = worldY / T - HOUSE_ORIGIN_TZ;
  // Wide Grand Atrium Staircase channel
  if (lx >= 3.8 && lx <= 6.8 && lz <= 5.85 && lz >= -0.25) {
    const t = Math.max(0, Math.min(1, (5.8 - lz) / 6.0));
    return t * HOUSE_LOFT_ELEVATION;
  }
  // Full 2nd-story floor footprint across West Attic, West Atelier, Center Gallery/Observatory, East Tea Loft
  if (currentFloorY >= 1.95 && lx >= -28.0 && lx <= 19.0 && lz >= -13.0 && lz <= -0.1) {
    return HOUSE_LOFT_ELEVATION;
  }
  return 0;
}

export function getHouseRoomAt(worldX: number, worldY: number, floorY = 0): HouseRoomId {
  const lx = worldX / T - HOUSE_ORIGIN_TX;
  const lz = worldY / T - HOUSE_ORIGIN_TZ;
  if (floorY >= 2.0) {
    if (lx < -19.0) return 'attic';
    if (lx < -7.0) return 'atelier';
    if (lx > 7.0) return 'tea_loft';
    return 'observatory';
  }
  if (lx > 28.0) return 'patio';
  if (lx > 19.0) return 'conservatory';
  if (lx < -19.0) return lz < 0 ? 'lounge' : 'laundry';
  if (lz < 0) {
    if (lx < -7.0) return 'bedroom';
    if (lx > 7.0) return 'bath';
    return 'study';
  }
  if (lx < -7.0) return 'kitchen';
  if (lx > 7.0) return 'dining';
  return 'living';
}

export function getHouseRoomCenterWorld(room: HouseRoomId): { x: number; y: number; floorY: number } {
  const centers: Record<HouseRoomId, [number, number, number]> = {
    living: [-0.2, 8.8, 0],
    kitchen: [-12.5, 5.2, 0],
    dining: [13.0, 9.6, 0],
    bedroom: [-13.0, -5.6, 0],
    study: [0.0, -2.0, 0],
    bath: [13.2, -9.2, 0],
    conservatory: [23.5, -5.6, 0],
    observatory: [0.0, -6.5, HOUSE_LOFT_ELEVATION],
    atelier: [-13.0, -6.4, HOUSE_LOFT_ELEVATION],
    tea_loft: [12.8, -4.4, HOUSE_LOFT_ELEVATION],
    laundry: [-23.5, 6.2, 0],
    lounge: [-23.5, -4.0, 0],
    attic: [-23.5, -6.0, HOUSE_LOFT_ELEVATION],
    patio: [30.2, 2.2, 0],
  };
  const [lx, lz, fy] = centers[room] || centers.living;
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
    if (Math.abs(floorY - itemFloor) > 1.95) continue;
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
    if (Math.abs(floorY - itemFloor) > 1.95) continue;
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
  // Expanded outer mansion shell (-28..+28 main house, +28..+36 patio terrace with z:-10.5..+10.5)
  if (
    lx < HOUSE_MIN_X + 0.45 ||
    lx > HOUSE_MAX_X - 0.45 ||
    lz < -HOUSE_HALF_D + 0.45 ||
    lz > HOUSE_HALF_D - 0.45 ||
    (lx > 28.0 && (lz < -10.0 || lz > 10.0))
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
  living: { x: 0, y: 0, z: 6.5 },
  kitchen: { x: -13.0, y: 0, z: 6.5 },
  dining: { x: 13.0, y: 0, z: 6.5 },
  bedroom: { x: -13.0, y: 0, z: -6.5 },
  study: { x: 0, y: 0, z: -6.5 },
  bath: { x: 13.0, y: 0, z: -6.5 },
  conservatory: { x: 23.5, y: 0, z: -2.0 },
  observatory: { x: 0, y: HOUSE_LOFT_ELEVATION, z: -8.8 },
  atelier: { x: -13.0, y: HOUSE_LOFT_ELEVATION, z: -6.5 },
  tea_loft: { x: 13.0, y: HOUSE_LOFT_ELEVATION, z: -6.5 },
  laundry: { x: -23.5, y: 0, z: 6.5 },
  lounge: { x: -23.5, y: 0, z: -6.5 },
  attic: { x: -23.5, y: HOUSE_LOFT_ELEVATION, z: -6.5 },
  patio: { x: 32.0, y: 0, z: 0 },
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
  setCutaway: (cutaway: boolean, playerLocalZ?: number, playerFloorY?: number) => void;
  getRaycastTargets: () => THREE.Object3D[];
  getRaycastRoot: () => THREE.Object3D;
  getWalkableTargets: () => THREE.Object3D[];
  update: (
    time: number,
    cottage: CottageState | undefined,
    weatherId: WeatherId,
    aquariumFishList: string[],
    poseState?: HousePoseState | null,
    liveEffects?: HouseLiveEffects | null,
    daylightInfo?: { sunsetFactor: number; nightFactor: number } | null,
    loreCtx?: HouseLoreContext | null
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
  const secondFloorGroup = new THREE.Group();
  const secondFloorCenterGallery = new THREE.Group();
  secondFloorGroup.position.set(0, HOUSE_LOFT_ELEVATION, 0);
  secondFloorCenterGallery.position.set(0, HOUSE_LOFT_ELEVATION, 0);

  const staticRaycastTargets: THREE.Object3D[] = [];
  const allRaycastTargets: THREE.Object3D[] = [];
  const walkableTargets: THREE.Object3D[] = [];

  const tagInteractable = <T extends THREE.Object3D>(obj: T, action: HouseInteractionAction): T => {
    obj.userData.houseAction = action;
    staticRaycastTargets.push(obj);
    return obj;
  };
  const tagWalkable = <T extends THREE.Object3D>(obj: T, floorY: number): T => {
    obj.userData.walkFloorY = floorY;
    walkableTargets.push(obj);
    return obj;
  };
  root.add(cutawayWallGroup, ceilingGroup, secondFloorGroup, secondFloorCenterGallery);

  // Rich Architectural PBR Materials & Procedural Texture Sets
  const wallTex = getWorldTextureSet('wallpaper', 3.6, 1.6);
  const wainscotTex = getWorldTextureSet('wainscot', 5, 1);
  const oakTex = getWorldTextureSet('hardwoodOak', 4.5, 4.5);
  const walnutTex = getWorldTextureSet('hardwoodWalnut', 4.5, 4.5);
  const ceramicTex = getWorldTextureSet('ceramicTile');
  const flagstoneTex = getWorldTextureSet('flagstone', 3.4, 3.4);
  const spaTex = getWorldTextureSet('spaTile', 4, 4);
  const brickTex = getWorldTextureSet('brick', 2.2, 3.2);
  const grassTex = getWorldTextureSet('foliage', 22, 18);
  const quiltTex = getWorldTextureSet('quilt', 2.4, 2.4);
  const fabricTex = getWorldTextureSet('cushionFabric', 2.4, 2.4);
  const paintedWoodTex = getWorldTextureSet('paintedWood', 2, 2);
  const marbleTex = getWorldTextureSet('marble', 2, 2);
  const parchmentTex = getWorldTextureSet('parchment');
  const wovenCarpetTex = getWorldTextureSet('wovenCarpet', 1, 2);
  const shojiTex = getWorldTextureSet('shojiLattice', 2, 1.4);
  const mirrorTex = getWorldTextureSet('mirrorGlass', 1, 1);
  const leafTex = getWorldTextureSet('foliage');
  const flowerTex = getWorldTextureSet('flower');

  const warmWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff5e8, roughness: 0.86, map: wallTex.map, bumpMap: wallTex.bumpMap, bumpScale: 0.015, roughnessMap: wallTex.roughnessMap }));
  const wainscotMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd7ae8d, roughness: 0.68, map: wainscotTex.map, bumpMap: wainscotTex.bumpMap, bumpScale: 0.028, roughnessMap: wainscotTex.roughnessMap }));
  const kitchenWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff9ee, roughness: 0.84, map: wallTex.map, bumpMap: wallTex.bumpMap, bumpScale: 0.014, roughnessMap: wallTex.roughnessMap }));
  const diningWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfdecd9, roughness: 0.82, map: wallTex.map, bumpMap: wallTex.bumpMap, bumpScale: 0.015, roughnessMap: wallTex.roughnessMap }));
  const bedroomWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf7ebf9, roughness: 0.84, map: wallTex.map, bumpMap: wallTex.bumpMap, bumpScale: 0.014, roughnessMap: wallTex.roughnessMap }));
  const studyWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeee0cf, roughness: 0.82, map: wallTex.map, bumpMap: wallTex.bumpMap, bumpScale: 0.015, roughnessMap: wallTex.roughnessMap }));
  const bathWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6f6f9, roughness: 0.72, map: spaTex.map, bumpMap: spaTex.bumpMap, bumpScale: 0.018, roughnessMap: spaTex.roughnessMap }));
  const atelierWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef0e6, roughness: 0.84, map: wallTex.map, bumpMap: wallTex.bumpMap, bumpScale: 0.014, roughnessMap: wallTex.roughnessMap }));
  const teaLoftWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xebeff7, roughness: 0.82, map: wallTex.map, bumpMap: wallTex.bumpMap, bumpScale: 0.015, roughnessMap: wallTex.roughnessMap }));

  const oakFloorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc8956e, roughness: 0.62, map: oakTex.map, bumpMap: oakTex.bumpMap, bumpScale: 0.024, roughnessMap: oakTex.roughnessMap }));
  const walnutFloorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8a583b, roughness: 0.58, map: walnutTex.map, bumpMap: walnutTex.bumpMap, bumpScale: 0.026, roughnessMap: walnutTex.roughnessMap }));
  const lavenderFloorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd5ab8f, roughness: 0.62, map: oakTex.map, bumpMap: oakTex.bumpMap, bumpScale: 0.022, roughnessMap: oakTex.roughnessMap }));
  const tileCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf6e2cc, roughness: 0.48, map: ceramicTex.map, bumpMap: ceramicTex.bumpMap, bumpScale: 0.016, roughnessMap: ceramicTex.roughnessMap }));
  const tileTerraMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdf9e78, roughness: 0.54, map: ceramicTex.map, bumpMap: ceramicTex.bumpMap, bumpScale: 0.016, roughnessMap: ceramicTex.roughnessMap }));
  const flagstoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc6c0b6, roughness: 0.78, map: flagstoneTex.map, bumpMap: flagstoneTex.bumpMap, bumpScale: 0.036, roughnessMap: flagstoneTex.roughnessMap }));
  const spaTileMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdfd0be, roughness: 0.5, map: spaTex.map, bumpMap: spaTex.bumpMap, bumpScale: 0.022, roughnessMap: spaTex.roughnessMap }));
  const yardGrassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x62bd6b, roughness: 0.9, map: grassTex.map, bumpMap: grassTex.bumpMap, bumpScale: 0.022 }));
  const marbleCounterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbf9fd, roughness: 0.36, metalness: 0.04, map: marbleTex.map, bumpMap: marbleTex.bumpMap, bumpScale: 0.01, roughnessMap: marbleTex.roughnessMap }));
  const parchmentMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.85, map: parchmentTex.map, bumpMap: parchmentTex.bumpMap, bumpScale: 0.01 }));

  const ironMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x426b5f, roughness: 0.36, metalness: 0.54 }));
  const mirrorReflectMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0faff,
      emissive: 0x6eaed8,
      emissiveIntensity: 0.18,
      roughness: 0.04,
      metalness: 0.92,
      map: mirrorTex.map,
      roughnessMap: mirrorTex.roughnessMap,
    })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4f6ff,
      roughness: 0.1,
      metalness: 0.12,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    })
  );
  const brickMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc57460, roughness: 0.86, map: brickTex.map, bumpMap: brickTex.bumpMap, bumpScale: 0.04 }));
  const creamCabinetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff3e2, roughness: 0.54, map: paintedWoodTex.map, bumpMap: paintedWoodTex.bumpMap, bumpScale: 0.014, roughnessMap: paintedWoodTex.roughnessMap }));
  const stairRunnerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd85e88, roughness: 0.78, map: wovenCarpetTex.map, bumpMap: wovenCarpetTex.bumpMap, bumpScale: 0.018 }));
  const shojiScreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8ea, emissive: 0xffe4b2, emissiveIntensity: 0.16, roughness: 0.74, map: shojiTex.map, bumpMap: shojiTex.bumpMap, bumpScale: 0.02, roughnessMap: shojiTex.roughnessMap }));
  const pastelPinkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffb8cf, roughness: 0.62, map: quiltTex.map, bumpMap: quiltTex.bumpMap, bumpScale: 0.022 }));
  const sofaCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe0ea, roughness: 0.72, map: fabricTex.map, bumpMap: fabricTex.bumpMap, bumpScale: 0.018 }));
  const velvetCrimsonMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb64166, roughness: 0.72, map: fabricTex.map, bumpMap: fabricTex.bumpMap, bumpScale: 0.02 }));
  const emeraldVelvetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2e7d67, roughness: 0.7, map: fabricTex.map, bumpMap: fabricTex.bumpMap, bumpScale: 0.018 }));
  const mintFridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa4e4e7, roughness: 0.26, metalness: 0.14 }));
  const softPlumMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc5a8f2, roughness: 0.74, map: quiltTex.map, bumpMap: quiltTex.bumpMap, bumpScale: 0.022 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x42ad65, roughness: 0.68, map: leafTex.map, bumpMap: leafTex.bumpMap, bumpScale: 0.022 }));
  const cherryPetalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xff8ab5, roughness: 0.55, map: flowerTex.map }));
  const pianoEbonyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d1f35, roughness: 0.22, metalness: 0.2 }));
  const skyPaneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x89cff9, emissive: 0x4796dc, emissiveIntensity: 0.42, roughness: 0.16 }));
  const sconceGlowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff0b2, emissive: 0xffc64d, emissiveIntensity: 0.72, roughness: 0.22 }));
  const noteGeo = trackGeo(new THREE.OctahedronGeometry(0.06, 0));
  const swayCurtains: THREE.Mesh[] = [];
  const hangingPlants: THREE.Group[] = [];
  const atriumDustMotes: THREE.Mesh[] = [];
  const courtyardTrees: THREE.Group[] = [];
  const pondRipples: THREE.Mesh[] = [];
  const mantelCandleFlames: THREE.Mesh[] = [];
  let observatoryMobile: THREE.Group | null = null;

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

  const artLocalTextures: THREE.CanvasTexture[] = [];
  let artVariantCounter = 0;

  // Helper: Framed High-Resolution Hand-Painted Artwork on interior walls (every canvas is 3D inspectable!)
  const addWallPainting = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    rotY: number,
    w: number,
    h: number,
    _accentMat: THREE.Material,
    motif: 'sun' | 'moon' | 'blossom',
    inspectId?: string
  ) => {
    const g = new THREE.Group();
    if (inspectId) {
      g.userData.houseInspectId = inspectId;
      staticRaycastTargets.push(g);
    }
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    addBox(g, w, h, 0.06, 0, 0, 0, pack.timber);
    addBox(g, w - 0.1, h - 0.1, 0.066, 0, 0, 0.008, pack.gold);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = Math.max(256, Math.round(512 * (h / Math.max(0.2, w))));
    paintGalleryArtworkCanvas(canvas, motif, artVariantCounter++);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    artLocalTextures.push(tex);
    const artMat = trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.64, metalness: 0.04 }));
    const artPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w - 0.18, h - 0.18)), artMat);
    artPlane.position.set(0, 0, 0.048);
    g.add(artPlane);
    parent.add(g);
    return g;
  };

  // Helper: Draped Garden Window with Mullions & Brass Curtain Rod
  const addDrapedWindow = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    rotY: number,
    w: number,
    h: number,
    drapeMat: THREE.Material
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    addBox(g, w + 0.18, h + 0.18, 0.08, 0, 0, 0, pack.timber);
    const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), skyPaneMat);
    pane.position.z = 0.048;
    addBox(g, 0.06, h, 0.05, 0, 0, 0.045, pack.timber);
    addBox(g, w, 0.06, 0.05, 0, 0.08, 0.045, pack.timber);
    addBox(g, w + 0.34, 0.1, 0.22, 0, -h * 0.5 - 0.06, 0.08, pack.timber);
    // Brass rod + side velvet drapes (animated gentle breeze sway)
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, w + 0.7, 8)), pack.gold);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, h * 0.5 + 0.16, 0.09);
    const drapeL = addBox(g, 0.28, h + 0.24, 0.1, -w * 0.5 - 0.12, -0.02, 0.08, drapeMat);
    const drapeR = addBox(g, 0.28, h + 0.24, 0.1, w * 0.5 + 0.12, -0.02, 0.08, drapeMat);
    swayCurtains.push(drapeL, drapeR);
    g.add(pane, rod);
    parent.add(g);
    return g;
  };

  // Helper: Brass Wall Sconce with Warm Light Pool
  const addWallSconce = (parent: THREE.Object3D, x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12)), pack.gold);
    plate.rotation.x = Math.PI / 2;
    const arm = addBox(g, 0.04, 0.04, 0.18, 0, -0.02, 0.09, pack.gold);
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 10, 8)), sconceGlowMat);
    bulb.position.set(0, 0.06, 0.17);
    g.add(plate, arm, bulb);
    parent.add(g);
    return g;
  };

  // === 0. SURROUNDING STORYBOOK GARDEN APRON, STEPPING PATH, KOI POND & BLOSSOM COURTYARD ===
  const gardenApron = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(82, 58)), yardGrassMat);
  gardenApron.rotation.x = -Math.PI / 2;
  gardenApron.position.set(4.5, -0.065, 0);
  gardenApron.receiveShadow = true;
  root.add(gardenApron);

  // Winding Flagstone Stepping-Stone Path outside Front Walkway & Conservatory Windows
  const stepStoneGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.68, 0.05, 10));
  const stepPathCoords: [number, number][] = [
    [0, 14.3], [0, 15.8], [0, 17.3],
    [19.8, 14.5], [22.2, 15.1], [24.8, 15.3], [27.4, 14.7],
    [29.8, 12.6], [30.2, 9.6], [30.4, 6.6], [30.2, 3.6], [30.2, -3.6], [30.4, -6.8], [30.1, -10.2],
    [27.8, -14.5], [24.2, -15.2], [20.6, -15.0],
  ];
  for (const [sx, sz] of stepPathCoords) {
    const st = new THREE.Mesh(stepStoneGeo, flagstoneMat);
    st.position.set(sx, -0.04, sz);
    st.rotation.y = (sx + sz) * 0.4;
    st.receiveShadow = true;
    root.add(st);
  }

  // Outdoor Koi & Lily Pond visible right through the Conservatory East Glasshouse!
  const koiPondG = new THREE.Group();
  koiPondG.position.set(33.4, -0.02, 0.0);
  const pondRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.35, 0.24, 8, 24)), pack.masonry);
  pondRim.rotation.x = Math.PI / 2;
  pondRim.scale.set(1.0, 1.38, 1);
  const pondWater = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(2.26, 24)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x45c8ea, emissive: 0x16688a, emissiveIntensity: 0.42, roughness: 0.1 }))
  );
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.scale.set(1.0, 1.38, 1);
  pondWater.position.y = 0.02;
  koiPondG.add(pondRim, pondWater);
  const padGeo = trackGeo(new THREE.CircleGeometry(0.32, 12));
  for (const [px, pz] of [[-0.7, -0.9], [0.65, 0.45], [-0.45, 1.15]]) {
    const pad = new THREE.Mesh(padGeo, leafMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(px, 0.036, pz);
    const lotus = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 7, 5)), cherryPetalMat);
    lotus.position.set(px, 0.1, pz);
    koiPondG.add(pad, lotus);
  }
  const pondRippleMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.55, depthWrite: false }));
  for (let pr = 0; pr < 2; pr++) {
    const rp = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.24, 0.3, 20)), pondRippleMat);
    rp.rotation.x = -Math.PI / 2;
    rp.position.y = 0.038;
    koiPondG.add(rp);
    pondRipples.push(rp);
  }
  root.add(koiPondG);

  // 6 Multi-Part Courtyard Cherry Blossom & Cypress Trees visible through windows
  const cTreeTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.32, 2.2, 8));
  const cTreeCrownGeo = trackGeo(new THREE.SphereGeometry(1.35, 10, 8));
  const cTreeAccentGeo = trackGeo(new THREE.SphereGeometry(0.92, 8, 6));
  const courtyardTreeSpots: [number, number, boolean][] = [
    [31.8, -10.4, true],
    [32.2, 8.8, false],
    [23.5, 16.6, true],
    [11.2, -16.2, false],
    [-11.5, -16.2, true],
    [-22.2, -5.8, false],
  ];
  for (const [tx, tz, blossom] of courtyardTreeSpots) {
    const tg = new THREE.Group();
    tg.position.set(tx, -0.04, tz);
    const trunk = new THREE.Mesh(cTreeTrunkGeo, pack.timber);
    trunk.position.y = 1.1;
    const crown = new THREE.Mesh(cTreeCrownGeo, leafMat);
    crown.position.y = 2.65;
    const accent = new THREE.Mesh(cTreeAccentGeo, blossom ? cherryPetalMat : leafMat);
    accent.position.set(0.55, 3.1, 0.4);
    tg.add(trunk, crown, accent);
    root.add(tg);
    courtyardTrees.push(tg);
  }

  // 8 Warm Garden Fairy Lantern Posts framing exterior paths & windows (zero extra PointLights)
  const gardenLampCoords: [number, number][] = [
    [-2.4, 14.5], [2.4, 14.5], [29.4, 11.4], [29.4, 4.4],
    [29.4, -4.4], [29.4, -11.4], [-1.8, -15.4], [1.8, -15.4],
  ];
  for (const [lx, lz] of gardenLampCoords) {
    const glPost = addBox(root, 0.1, 1.35, 0.1, lx, 0.65, lz, ironMat, false, false);
    const glBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 6)), sconceGlowMat);
    glBulb.position.set(0, 0.74, 0);
    glPost.add(glBulb);
  }

  const flowerBedGeo = trackGeo(new THREE.SphereGeometry(0.24, 7, 5));
  for (let i = 0; i < 24; i++) {
    const fx = 36.65 + (i % 2) * 0.65;
    const fz = -10.2 + i * 0.88;
    const bush = new THREE.Mesh(flowerBedGeo, leafMat);
    bush.position.set(fx, 0.1, fz);
    const bloom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 6, 5)), i % 2 === 0 ? cherryPetalMat : pack.gold);
    bloom.position.set(fx, 0.27, fz);
    root.add(bush, bloom);
  }
  // Foundation slab covering entire expanded estate footprint (x: -28.5..+36.5, z: -13.5..+13.5)
  addBox(root, 65.0, 0.15, HOUSE_HALF_D * 2 + 1.0, 4.0, -0.105, 0, pack.masonry, false, true);

  // === 1. EXPANSIVE GROUND FLOOR SURFACES (all tagged walkable at y=0) ===
  tagWalkable(addBox(root, 13.96, 0.03, 12.96, 0, -0.015, 6.5, oakFloorMat, false, true), 0); // Living
  tagWalkable(addBox(root, 11.96, 0.03, 12.96, 13.0, -0.015, 6.5, oakFloorMat, false, true), 0); // Dining
  tagWalkable(addBox(root, 11.96, 0.03, 12.96, -13.0, -0.015, -6.5, lavenderFloorMat, false, true), 0); // Bedroom
  tagWalkable(addBox(root, 13.96, 0.03, 12.96, 0, -0.015, -6.5, walnutFloorMat, false, true), 0); // Study
  tagWalkable(addBox(root, 11.96, 0.03, 12.96, 13.0, -0.015, -6.5, spaTileMat, false, true), 0); // Bath
  tagWalkable(addBox(root, 8.96, 0.03, 25.96, 23.5, -0.015, 0, flagstoneMat, false, true), 0); // Conservatory (full East wing!)

  // Kitchen Checkerboard 12x13 Floor
  const checkW = 11.96 / 12;
  const checkD = 12.96 / 12;
  const checkTileGeo = trackGeo(new THREE.BoxGeometry(checkW - 0.012, 0.03, checkD - 0.012));
  for (let cx = 0; cx < 12; cx++) {
    for (let cz = 0; cz < 12; cz++) {
      const tile = new THREE.Mesh(checkTileGeo, (cx + cz) % 2 === 0 ? tileCreamMat : tileTerraMat);
      tile.position.set(-18.98 + (cx + 0.5) * checkW, -0.015, 0.02 + (cz + 0.5) * checkD);
      tile.receiveShadow = true;
      tagWalkable(tile, 0);
      root.add(tile);
    }
  }

  // === 2. ARCHITECTURAL WALLS, PANELLED WAINSCOTING, ARCHED PORTALS & TWO-STORY ATRIUM SHELL ===
  const wallH = HOUSE_LOFT_ELEVATION;
  const upperStoryH = 3.25;
  const totalNorthH = wallH + upperStoryH;
  const wainscotH = 1.02;

  const addWallSegment = (
    parent: THREE.Object3D,
    len: number,
    thick: number,
    x: number,
    z: number,
    rotY: number,
    upperMat: THREE.Material,
    customH = wallH,
    baseY = 0
  ) => {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = rotY;
    addBox(g, len, wainscotH, thick + 0.04, 0, wainscotH * 0.5, 0, wainscotMat, true, true);
    // Decorative wood wainscot stiles along wall
    const stileCount = Math.max(1, Math.floor(len / 2.2));
    for (let s = 0; s < stileCount; s++) {
      const sx = -len * 0.5 + ((s + 0.5) / stileCount) * len;
      addBox(g, 0.09, wainscotH - 0.14, thick + 0.065, sx, wainscotH * 0.5, 0, pack.timber, false, true);
    }
    addBox(g, len + 0.04, 0.08, thick + 0.08, 0, wainscotH + 0.04, 0, pack.timber, false, true);
    addBox(g, len, customH - wainscotH, thick, 0, wainscotH + (customH - wainscotH) * 0.5, 0, upperMat, true, true);
    addBox(g, len + 0.05, 0.11, thick + 0.08, 0, customH + 0.05, 0, pack.timber, false, false);
    parent.add(g);
    return g;
  };

  const addDoorwayFrame = (parent: THREE.Object3D, x: number, z: number, rotY: number, width = 3.0, baseY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = rotY;
    const half = width * 0.5;
    addBox(g, 0.2, 2.55, 0.42, -half - 0.06, 1.275, 0, pack.timber, true, true);
    addBox(g, 0.2, 2.55, 0.42, half + 0.06, 1.275, 0, pack.timber, true, true);
    addBox(g, width + 0.34, 0.9, 0.28, 0, 3.1, 0, warmWallMat, true, true);
    addBox(g, width + 0.4, 0.18, 0.44, 0, 2.56, 0, pack.timber, true, true);
    // Carved angled archway corner corbels
    const corbelL = addBox(g, 0.36, 0.36, 0.32, -half + 0.16, 2.34, 0, pack.timber, false, true);
    corbelL.rotation.z = Math.PI / 4;
    const corbelR = addBox(g, 0.36, 0.36, 0.32, half - 0.16, 2.34, 0, pack.timber, false, true);
    corbelR.rotation.z = Math.PI / 4;
    addBox(g, width, 0.025, 0.42, 0, 0.015, 0, pack.timber, false, true);
    parent.add(g);
  };

  // --- OUTER PERIMETER WALLS ---
  // North Outer Wall (z = -13.0): rises full 2 stories from x = -19..+19, plus Observatory Panoramic Bay Window!
  addWallSegment(root, 12.0, 0.3, -13.0, -13.0, 0, bedroomWallMat, wallH, 0);
  addWallSegment(secondFloorGroup, 12.0, 0.3, -13.0, -13.0, 0, atelierWallMat, upperStoryH, 0);
  addWallSegment(root, 14.0, 0.3, 0.0, -13.0, 0, studyWallMat, wallH, 0);
  // 2F Observatory Panoramic Sky-Window Bay (x: -7..+7, y: 3.55..6.8)
  addBox(secondFloorGroup, 14.0, 0.65, 0.3, 0, 0.325, -13.0, wainscotMat, true, true);
  addBox(secondFloorGroup, 13.8, 2.45, 0.06, 0, 1.88, -13.0, glassMat, false, false);
  for (const mx of [-6.85, -3.4, 0, 3.4, 6.85]) {
    addBox(secondFloorGroup, 0.14, 2.65, 0.2, mx, 1.92, -13.0, pack.timber, true, false);
  }
  addBox(secondFloorGroup, 14.1, 0.16, 0.26, 0, 3.22, -13.0, pack.timber, true, false);

  addWallSegment(root, 12.0, 0.3, 13.0, -13.0, 0, bathWallMat, wallH, 0);
  addWallSegment(secondFloorGroup, 12.0, 0.3, 13.0, -13.0, 0, teaLoftWallMat, upperStoryH, 0);

  // Conservatory North Glass Wall (z = -13.0, x: +19..+28)
  addBox(root, 9.0, 0.72, 0.3, 23.5, 0.36, -13.0, pack.masonry, true, true);
  addBox(root, 9.0, 2.75, 0.06, 23.5, 2.1, -13.0, glassMat, false, false);
  for (const mx of [19.1, 22.0, 25.0, 27.9]) {
    addBox(root, 0.12, 2.82, 0.16, mx, 2.12, -13.0, ironMat, true, false);
  }
  addBox(root, 9.1, 0.14, 0.22, 23.5, 3.52, -13.0, ironMat, true, false);

  // West Partition Wall (x = -19.0): Wide open archways into Game Lounge (-6.5), Mudroom/Laundry (+6.5) & 2F Attic (-6.5)!
  addWallSegment(root, 4.5, 0.3, -19.0, -10.75, Math.PI / 2, bedroomWallMat, wallH, 0);
  addWallSegment(root, 9.0, 0.3, -19.0, 0.0, Math.PI / 2, warmWallMat, wallH, 0);
  addWallSegment(root, 4.5, 0.3, -19.0, 10.75, Math.PI / 2, kitchenWallMat, wallH, 0);
  addDoorwayFrame(root, -19.0, -6.5, Math.PI / 2, 4.0, 0);
  addDoorwayFrame(root, -19.0, 6.5, Math.PI / 2, 4.0, 0);

  addWallSegment(secondFloorGroup, 4.5, 0.3, -19.0, -10.75, Math.PI / 2, atelierWallMat, upperStoryH, 0);
  addWallSegment(secondFloorGroup, 4.3, 0.3, -19.0, -2.35, Math.PI / 2, atelierWallMat, upperStoryH, 0);
  addDoorwayFrame(secondFloorGroup, -19.0, -6.5, Math.PI / 2, 4.0, 0);

  // Far East Crystal Conservatory Glass Wall (x = +28.0) with WIDE French Patio Doors at z = 0 (-2.8..+2.8)!
  addBox(root, 0.3, 0.72, 10.2, 28.0, 0.36, -7.9, pack.masonry, true, true);
  addBox(root, 0.06, 2.75, 10.2, 28.0, 2.1, -7.9, glassMat, false, false);
  addBox(root, 0.3, 0.72, 10.2, 28.0, 0.36, 7.9, pack.masonry, true, true);
  addBox(root, 0.06, 2.75, 10.2, 28.0, 2.1, 7.9, glassMat, false, false);
  addDoorwayFrame(root, 28.0, 0, Math.PI / 2, 5.4, 0);
  for (const mz of [-12.8, -9.4, -6.0, -2.8, 2.8, 6.0, 9.4, 12.8]) {
    addBox(root, 0.16, 2.82, 0.12, 28.0, 2.12, mz, ironMat, true, false);
  }
  addBox(root, 0.22, 0.14, 26.1, 28.0, 3.52, 0, ironMat, true, false);
  // Conservatory South Glass Wall (cutaway top in diorama!)
  addBox(root, 9.0, 0.62, 0.28, 23.5, 0.31, 13.0, pack.masonry, true, true);
  addBox(cutawayWallGroup, 9.0, 2.75, 0.06, 23.5, 2.02, 13.0, glassMat, false, false);
  addBox(cutawayWallGroup, 9.1, 0.14, 0.22, 23.5, 3.45, 13.0, ironMat, true, false);

  // South Front Outer Wall (z = +13.0, x: -19..+19): Baseboard always shown, Upper Wall on cutawayWallGroup
  addBox(root, 17.5, 0.38, 0.28, -10.25, 0.19, 13.0, wainscotMat, true, true);
  addBox(root, 17.5, 0.38, 0.28, 10.25, 0.19, 13.0, wainscotMat, true, true);
  const addCutawayFrontWall = (len: number, cx: number, upperMat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, 13.0);
    addBox(g, len, wainscotH - 0.38, 0.26, 0, 0.38 + (wainscotH - 0.38) * 0.5, 0, wainscotMat, true, true);
    addBox(g, len + 0.02, 0.08, 0.31, 0, wainscotH + 0.04, 0, pack.timber, false, true);
    addBox(g, len, wallH - wainscotH, 0.25, 0, wainscotH + (wallH - wainscotH) * 0.5, 0, upperMat, true, true);
    addBox(g, len + 0.04, 0.11, 0.3, 0, wallH + 0.05, 0, pack.timber, false, false);
    cutawayWallGroup.add(g);
  };
  addCutawayFrontWall(11.8, -13.0, kitchenWallMat);
  addCutawayFrontWall(5.4, -4.3, warmWallMat);
  addCutawayFrontWall(5.4, 4.3, warmWallMat);
  addCutawayFrontWall(11.8, 13.0, diningWallMat);

  // Double Front Entrance Door (x = 0, z = +13.0) + Welcome Mat
  addBox(root, 0.2, 0.38, 0.34, -1.45, 0.19, 13.0, pack.timber);
  addBox(root, 0.2, 0.38, 0.34, 1.45, 0.19, 13.0, pack.timber);
  addBox(cutawayWallGroup, 2.7, 2.55, 0.18, 0, 1.275, 13.0, pack.copper, true, true);
  addBox(cutawayWallGroup, 3.0, 0.85, 0.28, 0, 3.05, 13.0, warmWallMat, true, true);
  addBox(cutawayWallGroup, 0.2, 2.25, 0.34, -1.45, 1.5, 13.0, pack.timber);
  addBox(cutawayWallGroup, 0.2, 2.25, 0.34, 1.45, 1.5, 13.0, pack.timber);
  const doorHandle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 8, 6)), pack.gold);
  doorHandle.position.set(0.95, 1.15, 12.86);
  cutawayWallGroup.add(doorHandle);

  const welcomeMatGroup = tagInteractable(new THREE.Group(), 'exit_house');
  welcomeMatGroup.position.set(0, 0, 12.05);
  addBox(welcomeMatGroup, 2.6, 0.04, 1.25, 0, 0.022, 0, pastelPinkMat, false, true);
  addBox(welcomeMatGroup, 2.05, 0.045, 0.85, 0, 0.032, 0, pack.gold, false, true);
  root.add(welcomeMatGroup);

  // Lived-In Foyer: Cozy Pastel Mochi House Slippers parked neatly beside Welcome Mat + Turned Coat Rack
  const slipperGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  for (const [sx, sz, sRot] of [[1.62, 11.45, 0.15], [1.88, 11.55, -0.08]]) {
    const sl = new THREE.Mesh(slipperGeo, pastelPinkMat);
    sl.scale.set(0.75, 0.45, 1.35);
    sl.position.set(sx, 0.055, sz);
    sl.rotation.y = sRot;
    root.add(sl);
  }
  const coatTreeG = new THREE.Group();
  coatTreeG.position.set(2.85, 0, 12.1);
  const ctBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.32, 0.12, 10)), walnutFloorMat);
  ctBase.position.y = 0.06;
  const ctPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.06, 1.72, 8)), pack.timber);
  ctPole.position.y = 0.92;
  const ctFinial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.07, 8, 6)), pack.gold);
  ctFinial.position.y = 1.82;
  const ctScarf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.56, 0.06)), velvetCrimsonMat);
  ctScarf.position.set(-0.14, 1.42, 0.06);
  ctScarf.rotation.z = 0.14;
  const ctHatBrim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12)), creamCabinetMat);
  ctHatBrim.position.set(0.16, 1.66, 0.04);
  ctHatBrim.rotation.z = -0.5;
  coatTreeG.add(ctBase, ctPole, ctFinial, ctScarf, ctHatBrim);
  root.add(coatTreeG);

  // --- INTERNAL GROUND-FLOOR PARTITIONS (Wide 3.6–4.4u Timber Colonnade Archways!) ---
  // x = -7.0 (Bedroom <-> Study at z = -6.5 [-8.3..-4.7]; Kitchen <-> Living at z = +9.0 [+7.0..+11.0])
  addWallSegment(root, 4.7, 0.26, -7.0, -10.65, Math.PI / 2, bedroomWallMat);
  addWallSegment(root, 11.7, 0.26, -7.0, 1.15, Math.PI / 2, warmWallMat);
  addWallSegment(root, 2.0, 0.26, -7.0, 12.0, Math.PI / 2, kitchenWallMat);
  addDoorwayFrame(root, -7.0, -6.5, Math.PI / 2, 3.6, 0);
  addDoorwayFrame(root, -7.0, 9.0, Math.PI / 2, 4.0, 0);

  // x = +7.0 (Study <-> Bath at z = -6.5 [-8.3..-4.7]; Living <-> Dining at z = +8.5 [+6.5..+10.5])
  addWallSegment(root, 4.7, 0.26, 7.0, -10.65, Math.PI / 2, studyWallMat);
  addWallSegment(root, 11.2, 0.26, 7.0, 0.9, Math.PI / 2, warmWallMat);
  addWallSegment(root, 2.5, 0.26, 7.0, 11.75, Math.PI / 2, diningWallMat);
  addDoorwayFrame(root, 7.0, -6.5, Math.PI / 2, 3.6, 0);
  addDoorwayFrame(root, 7.0, 8.5, Math.PI / 2, 4.0, 0);

  // x = +19.0 (Conservatory Glass Partition: wide French arches to Bath z = -6.5 [-8.5..-4.5] and Dining z = +6.5 [+4.3..+8.7])
  addBox(root, 0.26, 0.72, 4.5, 19.0, 0.36, -10.75, pack.masonry, true, true);
  addBox(root, 0.08, 2.75, 4.5, 19.0, 2.1, -10.75, glassMat, false, false);
  addBox(root, 0.26, 0.72, 8.8, 19.0, 0.36, -0.1, pack.masonry, true, true);
  addBox(root, 0.08, 2.75, 8.8, 19.0, 2.1, -0.1, glassMat, false, false);
  addBox(root, 0.26, 0.72, 4.3, 19.0, 0.36, 10.85, pack.masonry, true, true);
  addBox(root, 0.08, 2.75, 4.3, 19.0, 2.1, 10.85, glassMat, false, false);
  addDoorwayFrame(root, 19.0, -6.5, Math.PI / 2, 4.0, 0);
  addDoorwayFrame(root, 19.0, 6.5, Math.PI / 2, 4.4, 0);

  // z = 0 (Bedroom <-> Kitchen at x = -13.0 [-14.8..-11.2]; Study <-> Living at x = -1.5 [-3.4..+0.4]; Bath <-> Dining at x = +13.0 [+11.1..+14.9])
  // NOTE: x: +3.85..+6.76 stays OPEN at z = 0 above ground stairs so stairwell flows unimpeded!
  addWallSegment(root, 4.2, 0.26, -16.9, 0, 0, kitchenWallMat);
  addWallSegment(root, 7.8, 0.26, -7.3, 0, 0, warmWallMat);
  addWallSegment(root, 3.42, 0.26, 2.11, 0, 0, warmWallMat);
  addWallSegment(root, 3.86, 0.26, 9.17, 0, 0, diningWallMat);
  addWallSegment(root, 4.1, 0.26, 16.95, 0, 0, diningWallMat);
  addDoorwayFrame(root, -13.0, 0, 0, 3.6, 0);
  addDoorwayFrame(root, -1.5, 0, 0, 3.8, 0);
  addDoorwayFrame(root, 13.0, 0, 0, 3.8, 0);

  // Full-house Roof Beams, Sunroom Sky-Glass & Grand Atrium Chandeliers (visible in 1st-person; tucked away in diorama cutaway)
  for (const bz of [-9.5, -3.5, 3.5, 9.5]) {
    addBox(ceilingGroup, 47.0, 0.18, 0.26, -4.5, 3.6, bz, pack.timber, false, false);
  }
  addBox(ceilingGroup, 47.2, 0.14, 13.2, -4.5, 3.74, 6.5, warmWallMat, false, true);
  addBox(ceilingGroup, 9.0, 0.08, 26.0, 23.5, 3.58, 0, glassMat, false, false);
  // 2F Skylight Glass Roof over Observatory, Attic & Full 2nd Story Ceiling Beams
  addBox(ceilingGroup, 47.2, 0.14, 13.2, -4.5, totalNorthH + 0.06, -6.5, glassMat, false, false);
  const ceilLanternGeo = trackGeo(new THREE.SphereGeometry(0.3, 10, 8));
  for (const [lx, ly, lz] of [
    [-1.0, 3.45, 7.2],
    [-13.0, 3.45, 6.5],
    [-23.5, 3.45, 6.5],
    [13.0, 3.45, 6.5],
    [-23.5, 3.45, -6.5],
    [-13.0, 3.45, -6.5],
    [0, 3.45, -6.5],
    [13.0, 3.45, -6.5],
    [-23.5, totalNorthH - 0.15, -6.5],
    [0, totalNorthH - 0.15, -8.6],
    [-13.0, totalNorthH - 0.15, -6.5],
    [13.0, totalNorthH - 0.15, -6.5],
  ]) {
    addBox(ceilingGroup, 0.04, 0.55, 0.04, lx, ly - 0.3, lz, pack.timber, false, false);
    const lOrb = new THREE.Mesh(ceilLanternGeo, pack.warmWindow);
    lOrb.position.set(lx, ly - 0.62, lz);
    ceilingGroup.add(lOrb);
  }

  // === 3. ROOM 1: HEARTH-CENTERED LIVING ATRIUM & GRAND STAIRCASE (x: -7..+7, z: 0..+13) ===
  const braidedTex = getWorldTextureSet('braidedRug');
  const rugOuterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, map: braidedTex.map, bumpMap: braidedTex.bumpMap, bumpScale: 0.024 }));
  const rugTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe67099, roughness: 0.9 }));
  const braidedRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.65, 2.65, 0.035, 32)), rugOuterMat);
  braidedRug.scale.set(1.25, 1, 1.15);
  braidedRug.position.set(-3.2, 0.025, 4.4);
  braidedRug.receiveShadow = true;
  const rugBorder = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.58, 0.075, 6, 32)), rugTrimMat);
  rugBorder.rotation.x = Math.PI / 2;
  rugBorder.scale.set(1.25, 1.15, 1);
  rugBorder.position.set(-3.2, 0.036, 4.4);
  // Warm woven Foyer Promenade Runner leading from Welcome Mat into Atrium
  const foyerRunner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.025, 4.4)), stairRunnerMat);
  foyerRunner.position.set(0.0, 0.016, 9.2);
  foyerRunner.receiveShadow = true;
  root.add(braidedRug, rugBorder, foyerRunner);

  // Ambient Wall Sconces & Framed Gallery Art in Atrium (clean separation, zero overlapping frames!)
  addWallPainting(root, -4.6, 2.0, 0.18, 0, 1.75, 1.15, mintFridgeMat, 'sun', 'painting_living_sun');
  addWallSconce(root, -5.8, 2.1, 0.16, 0);
  addWallSconce(root, 0.95, 2.1, 0.16, 0);
  addWallSconce(root, 3.25, 2.1, 0.16, 0);

  // Weather Picture Window (cleanly framed at x = 2.1, z = 0.22 beside Study arch)
  const weatherWinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7bc6f7, emissive: 0x3b8ed6, emissiveIntensity: 0.45, roughness: 0.2 }));
  const weatherWinGroup = new THREE.Group();
  weatherWinGroup.position.set(2.1, 1.98, 0.22);
  addBox(weatherWinGroup, 1.65, 1.32, 0.08, 0, 0, 0, pack.timber);
  const weatherPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.42, 1.1)), weatherWinMat);
  weatherPane.position.z = 0.048;
  addBox(weatherWinGroup, 0.06, 1.14, 0.05, 0, 0, 0.045, pack.timber);
  addBox(weatherWinGroup, 1.44, 0.06, 0.05, 0, 0, 0.045, pack.timber);
  weatherWinGroup.add(weatherPane);
  root.add(weatherWinGroup);

  // Sunlit Living Atrium Motes + Hanging Planter beside Gallery Arch
  const atriumMoteGeo = trackGeo(new THREE.SphereGeometry(0.032, 5, 5));
  const atriumMoteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffeaa8, transparent: true, opacity: 0.6 }));
  for (let dm = 0; dm < 14; dm++) {
    const m = new THREE.Mesh(atriumMoteGeo, atriumMoteMat);
    m.position.set(-4.0 + (dm % 5) * 2.1, 1.1 + (dm % 3) * 0.7, 2.2 + Math.floor(dm / 5) * 2.4);
    root.add(m);
    atriumDustMotes.push(m);
  }
  const atriumHang = new THREE.Group();
  atriumHang.position.set(2.4, 3.35, 0.55);
  addBox(atriumHang, 0.03, 0.65, 0.03, 0, -0.32, 0, pack.gold, false, false);
  const hPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.13, 0.22, 10)), creamCabinetMat);
  hPot.position.y = -0.7;
  const hFern = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.28, 0)), leafMat);
  hFern.scale.set(1.15, 0.78, 1.15);
  hFern.position.y = -0.54;
  atriumHang.add(hPot, hFern);
  root.add(atriumHang);
  hangingPlants.push(atriumHang);

  // Towering Brick Hearth Fireplace (x = -5.9, z = 4.4) anchored cleanly against West partition wall
  const hearthGroup = tagInteractable(new THREE.Group(), 'toggle_fireplace');
  hearthGroup.position.set(-5.9, 0, 4.4);
  addBox(hearthGroup, 1.85, 0.2, 1.8, 0.14, 0.1, 0, marbleCounterMat);
  addBox(hearthGroup, 1.48, 3.4, 1.55, 0, 1.7, 0, brickMat);
  addBox(hearthGroup, 1.72, 0.18, 1.72, 0.08, 1.72, 0, pack.timber);
  const fireBackMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x221720, roughness: 0.95 }));
  addBox(hearthGroup, 0.28, 0.98, 1.02, 0.64, 0.65, 0, fireBackMat);
  addBox(hearthGroup, 0.15, 1.0, 0.18, 0.72, 0.65, -0.58, pack.masonry);
  addBox(hearthGroup, 0.15, 1.0, 0.18, 0.72, 0.65, 0.58, pack.masonry);
  addBox(hearthGroup, 0.18, 0.2, 1.34, 0.72, 1.2, 0, pack.masonry);
  const logHGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.78, 8));
  logHGeo.rotateX(Math.PI / 2);
  const log1 = new THREE.Mesh(logHGeo, pack.timber);
  log1.position.set(0.66, 0.29, 0);
  const log2 = new THREE.Mesh(logHGeo, pack.timber);
  log2.position.set(0.7, 0.36, 0.1);
  log2.rotation.y = 0.34;
  const emberBed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.38, 0.06, 0.78)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4500, emissiveIntensity: 0.95 }))
  );
  emberBed.position.set(0.68, 0.23, 0);
  hearthGroup.add(log1, log2, emberBed);

  // Interactive Mantel Clock ('check_clock') with Swinging Brass Pendulum atop the Fireplace Mantel
  const mantelClockG = tagInteractable(new THREE.Group(), 'check_clock');
  mantelClockG.position.set(-5.65, 1.82, 4.4);
  addBox(mantelClockG, 0.24, 0.48, 0.32, 0, 0.24, 0, walnutFloorMat);
  const mantelClockFace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 14)), creamCabinetMat);
  mantelClockFace.rotation.z = Math.PI / 2;
  mantelClockFace.position.set(0.12, 0.28, 0);
  const clockHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.085, 0.015)), pack.darkSlate);
  clockHand.position.set(0.155, 0.31, 0);
  const clockPendulum = new THREE.Group();
  clockPendulum.position.set(0.145, 0.2, 0);
  const pendArm = addBox(clockPendulum, 0.015, 0.14, 0.015, 0, -0.07, 0, pack.gold);
  const pendBob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 8, 6)), pack.gold);
  pendBob.position.set(0, -0.14, 0);
  clockPendulum.add(pendArm, pendBob);
  mantelClockG.add(mantelClockFace, clockHand, clockPendulum);
  root.add(mantelClockG);

  const flameMat1 = trackMat(new THREE.MeshBasicMaterial({ color: 0xff7b33, transparent: true, opacity: 0.92 }));
  const flameMat2 = trackMat(new THREE.MeshBasicMaterial({ color: 0xffdf66, transparent: true, opacity: 0.95 }));
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0.68, 0.4, 0);
  const fCone1 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.58, 7)), flameMat1);
  fCone1.position.y = 0.24;
  const fCone2 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.13, 0.4, 7)), flameMat2);
  fCone2.position.set(0.02, 0.19, 0.07);
  flameGroup.add(fCone1, fCone2);
  const hearthSparks: THREE.Mesh[] = [];
  const sparkGeo = trackGeo(new THREE.SphereGeometry(0.028, 5, 5));
  for (let sp = 0; sp < 4; sp++) {
    const sm = new THREE.Mesh(sparkGeo, flameMat2);
    hearthGroup.add(sm);
    hearthSparks.push(sm);
  }
  hearthGroup.add(flameGroup);
  const hearthLight = new THREE.PointLight(0xff9f45, 2.7, 14.5, 1.35);
  hearthLight.position.set(1.3, 0.95, 0);
  hearthGroup.add(hearthLight);
  root.add(hearthGroup);

  // Cast-iron Fire Guard Rim, Stacked Birch Firewood Basket, Mantel Candlesticks & Companion Pet Bed
  addBox(hearthGroup, 0.04, 0.65, 1.12, 0.94, 0.34, 0, ironMat, false, false);
  for (const cz of [-0.62, 0.62]) {
    const cStick = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.065, 0.26, 8)), pack.gold);
    cStick.position.set(0.76, 1.94, cz);
    const cWax = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 8)), creamCabinetMat);
    cWax.position.set(0.76, 2.13, cz);
    const cFlame = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 6, 6)), flameMat2);
    cFlame.position.set(0.76, 2.24, cz);
    hearthGroup.add(cStick, cWax, cFlame);
    mantelCandleFlames.push(cFlame);
  }
  const woodBasket = new THREE.Group();
  woodBasket.position.set(0.45, 0, 1.25);
  addBox(woodBasket, 0.52, 0.24, 0.44, 0, 0.12, 0, pack.timber);
  for (let lw = 0; lw < 3; lw++) {
    const bl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 7)), creamCabinetMat);
    bl.rotation.x = Math.PI / 2;
    bl.position.set((lw - 1) * 0.13, 0.25 + (lw % 2) * 0.05, 0);
    woodBasket.add(bl);
  }
  hearthGroup.add(woodBasket);

  const companionBedG = new THREE.Group();
  companionBedG.position.set(-5.35, 0, 2.15);
  const cbRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.38, 0.09, 8, 18)), stairRunnerMat);
  cbRim.rotation.x = Math.PI / 2;
  cbRim.position.y = 0.09;
  const cbPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 14)), creamCabinetMat);
  cbPad.position.y = 0.05;
  const petBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 10)), mintFridgeMat);
  petBowl.position.set(0.56, 0.04, 0.1);
  companionBedG.add(cbRim, cbPad, petBowl);
  root.add(companionBedG);

  // Oversized Cloud Sofa (x = -1.75, z = 4.4) turned West (-Math.PI / 2) to face warmly into the Hearth Fire!
  const sofaGroup = tagInteractable(new THREE.Group(), 'lounge_sofa');
  sofaGroup.position.set(-1.75, 0, 4.4);
  sofaGroup.rotation.y = -Math.PI / 2;
  addBox(sofaGroup, 3.1, 0.36, 1.08, 0, 0.27, 0, pastelPinkMat);
  addBox(sofaGroup, 3.1, 0.72, 0.3, 0, 0.71, -0.39, pastelPinkMat);
  addBox(sofaGroup, 0.34, 0.58, 1.12, -1.48, 0.5, 0, pastelPinkMat);
  addBox(sofaGroup, 0.34, 0.58, 1.12, 1.48, 0.5, 0, pastelPinkMat);
  addBox(sofaGroup, 1.24, 0.19, 0.88, -0.66, 0.49, 0.06, sofaCreamMat);
  addBox(sofaGroup, 1.24, 0.19, 0.88, 0.66, 0.49, 0.06, sofaCreamMat);
  const pillowGold = addBox(sofaGroup, 0.38, 0.32, 0.15, -0.98, 0.68, -0.1, pack.gold);
  pillowGold.rotation.z = 0.22;
  const pillowMint = addBox(sofaGroup, 0.36, 0.3, 0.15, 0.98, 0.67, -0.08, mintFridgeMat);
  pillowMint.rotation.z = -0.18;
  // Lived-in folded knitted throw blanket draped warmly over sofa arm
  const sofaBlanket = addBox(sofaGroup, 0.44, 0.08, 0.96, 1.48, 0.81, 0.02, emeraldVelvetMat);
  sofaBlanket.rotation.z = 0.06;
  const sofaBlanketEdge = addBox(sofaGroup, 0.1, 0.42, 0.88, 1.66, 0.6, 0.02, emeraldVelvetMat);
  sofaBlanketEdge.rotation.z = -0.08;
  root.add(sofaGroup);

  // Rosewood Parlour Piano tucked cleanly into the South-West Parlor Bay (-4.2, 0, 11.45), keys & bench facing North
  const pianoGroup = tagInteractable(new THREE.Group(), 'play_piano');
  pianoGroup.position.set(-4.2, 0, 11.45);
  pianoGroup.rotation.y = Math.PI;
  addBox(pianoGroup, 1.68, 1.36, 0.66, 0, 0.68, -0.14, walnutFloorMat);
  addBox(pianoGroup, 1.74, 0.14, 0.44, 0, 0.74, 0.24, walnutFloorMat);
  for (const fx of [-0.78, 0.78]) {
    addBox(pianoGroup, 0.1, 0.68, 0.22, fx, 0.34, 0.32, walnutFloorMat);
  }
  for (const pedX of [-0.14, 0, 0.14]) {
    addBox(pianoGroup, 0.05, 0.04, 0.14, pedX, 0.06, 0.22, pack.gold);
  }
  const pianoWhiteKeys: THREE.Mesh[] = [];
  const keyGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.055, 0.25));
  for (let wk = 0; wk < 8; wk++) {
    const km = new THREE.Mesh(keyGeo, creamCabinetMat);
    km.position.set(-0.665 + wk * 0.19, 0.82, 0.26);
    pianoGroup.add(km);
    pianoWhiteKeys.push(km);
  }
  for (let bk = -5; bk <= 5; bk++) {
    if (bk % 3 === 0) continue;
    addBox(pianoGroup, 0.055, 0.045, 0.14, bk * 0.125, 0.85, 0.2, pianoEbonyMat);
  }
  addBox(pianoGroup, 0.62, 0.34, 0.04, 0, 1.08, 0.17, parchmentMat);
  for (const psx of [-0.65, 0.65]) {
    const pBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 6, 5)), sconceGlowMat);
    pBulb.position.set(psx, 1.18, 0.24);
    pianoGroup.add(pBulb);
  }
  addBox(pianoGroup, 1.0, 0.1, 0.38, 0, 0.46, 0.72, pack.timber);
  addBox(pianoGroup, 0.94, 0.06, 0.34, 0, 0.52, 0.72, stairRunnerMat);
  const pianoNotes: THREE.Mesh[] = [];
  const pianoNoteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff8ab5, transparent: true, opacity: 0.9 }));
  for (let pn = 0; pn < 4; pn++) {
    const pnm = new THREE.Mesh(noteGeo, pianoNoteMat);
    pnm.visible = false;
    pianoGroup.add(pnm);
    pianoNotes.push(pnm);
  }
  root.add(pianoGroup);

  // Wingback Hearth Armchair (-3.95, 0, 6.85) angled warmly North-West toward Fireplace & Coffee Table
  const armchairGroup = tagInteractable(new THREE.Group(), 'sit_hearth_chair');
  armchairGroup.position.set(-3.95, 0, 6.85);
  armchairGroup.rotation.y = -2.45;
  addBox(armchairGroup, 1.04, 0.28, 0.98, 0, 0.24, 0, pack.shingleCoral);
  addBox(armchairGroup, 1.04, 0.72, 0.24, 0, 0.68, -0.37, pack.shingleCoral);
  addBox(armchairGroup, 0.18, 0.48, 0.92, -0.46, 0.46, 0.02, pack.shingleCoral);
  addBox(armchairGroup, 0.18, 0.48, 0.92, 0.46, 0.46, 0.02, pack.shingleCoral);
  addBox(armchairGroup, 0.74, 0.14, 0.74, 0, 0.42, 0.06, creamCabinetMat);
  root.add(armchairGroup);

  // Velvet Hearth Cushion (-3.9, 0, 2.05) completing the U-shaped Fireside Circle
  const velvetCushion = tagInteractable(new THREE.Group(), 'sit_cushion');
  velvetCushion.position.set(-3.9, 0, 2.05);
  const vcDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.54, 0.24, 16)), softPlumMat);
  vcDisc.position.y = 0.12;
  const vcButton = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), pack.gold);
  vcButton.position.y = 0.25;
  velvetCushion.add(vcDisc, vcButton);
  root.add(velvetCushion);

  // Cedar Coffee Table (-3.9, 0, 4.4) rotated along Hearth Sofa axis, leaving clear rug walkway beside sofa
  const coffeeTable = new THREE.Group();
  coffeeTable.position.set(-3.9, 0, 4.4);
  coffeeTable.rotation.y = Math.PI / 2;
  addBox(coffeeTable, 1.56, 0.1, 0.82, 0, 0.42, 0, pack.timber);
  for (const [cx, cz] of [[-0.64, -0.3], [0.64, -0.3], [-0.64, 0.3], [0.64, 0.3]]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.032, 0.4, 8)), walnutFloorMat);
    leg.position.set(cx, 0.2, cz);
    coffeeTable.add(leg);
  }
  const ctVase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 10)), mintFridgeMat);
  ctVase.position.set(0.06, 0.56, -0.06);
  const ctBloom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 6)), cherryPetalMat);
  ctBloom.position.set(0.06, 0.71, -0.06);
  // Flower vase stays on the table; interactive cocoa_mug & storybook live in houseCarry3D (zero duplicate ghosts!)
  coffeeTable.add(ctVase, ctBloom);
  root.add(coffeeTable);

  // Carousel Music Box Table (x = +2.35, z = 9.6) beside East Foyer & Stair approach
  const musicTableGroup = tagInteractable(new THREE.Group(), 'play_music_box');
  musicTableGroup.position.set(2.35, 0, 9.6);
  addBox(musicTableGroup, 1.06, 0.1, 0.86, 0, 0.62, 0, pack.timber);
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

  // Corner Cherry Blossom Tree (x = +5.5, z = +11.4)
  const cornerPotG = new THREE.Group();
  cornerPotG.position.set(5.5, 0, 11.4);
  const cPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.26, 0.44, 12)), pack.copper);
  cPot.position.y = 0.22;
  const cStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 0.68, 8)), pack.timber);
  cStem.position.y = 0.68;
  const cCrown1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 10, 8)), leafMat);
  cCrown1.position.set(0, 1.12, 0);
  const cCrown2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.26, 8, 6)), cherryPetalMat);
  cCrown2.position.set(0.2, 1.28, 0.14);
  cornerPotG.add(cPot, cStem, cCrown1, cCrown2);
  root.add(cornerPotG);

  // --- GRAND ATRIUM OAK & BRASS STAIRCASE (x = 5.3, wide 2.65 units, z: +5.8 -> -0.2, rising y: 0 -> 3.55!) ---
  const stairGroup = new THREE.Group();
  const numSteps = 14;
  const stepRise = HOUSE_LOFT_ELEVATION / numSteps;
  const stepRun = 6.0 / numSteps;
  for (let s = 0; s < numSteps; s++) {
    const topY = (s + 1) * stepRise;
    const sz = 5.8 - (s + 0.5) * stepRun;
    // Closed solid mahogany riser-and-tread carriage so steps look grounded & sturdy!
    const tread = addBox(stairGroup, 2.62, topY, stepRun + 0.04, 5.3, topY * 0.5, sz, pack.timber, true, true);
    tagWalkable(tread, topY);
    // Tailored crimson wool center stair runner + brass stair rod
    const runner = addBox(stairGroup, 1.65, 0.022, stepRun * 0.9, 5.3, topY + 0.011, sz, stairRunnerMat, false, true);
    tagWalkable(runner, topY);
    const brassRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 1.72, 6)), pack.gold);
    brassRod.rotation.z = Math.PI / 2;
    brassRod.position.set(5.3, topY + 0.02, sz + stepRun * 0.42);
    stairGroup.add(brassRod);
  }
  // Welcoming bottom newel lantern post at South-West corner & Upper Landing Post (never blocking wide entry!)
  addBox(stairGroup, 0.22, 1.08, 0.22, 3.82, 0.54, 5.82, pack.timber);
  const bottomNewelOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), pack.warmWindow);
  bottomNewelOrb.position.set(3.82, 1.18, 5.82);
  stairGroup.add(bottomNewelOrb);
  addBox(stairGroup, 0.22, 1.08, 0.22, 3.82, HOUSE_LOFT_ELEVATION + 0.5, -0.22, pack.timber);
  const topNewelOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), pack.warmWindow);
  topNewelOrb.position.set(3.82, HOUSE_LOFT_ELEVATION + 1.14, -0.22);
  stairGroup.add(topNewelOrb);
  // Sweeping outer handrail strictly along x = 3.82 (angled neatly upward from z=+5.8 -> -0.2!)
  const railDx = 6.0;
  const railDy = HOUSE_LOFT_ELEVATION;
  const railLen = Math.hypot(railDx, railDy);
  const handrail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.1, railLen)), pack.timber);
  handrail.position.set(3.82, railDy * 0.5 + 0.92, 2.8);
  handrail.rotation.x = Math.atan2(railDy, railDx);
  stairGroup.add(handrail);
  const stairSpindleGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.044, 0.92, 8));
  for (let p = 1; p <= 6; p++) {
    const t = p / 7;
    const py = t * railDy;
    const pz = 5.8 - t * 6.0;
    const sp = new THREE.Mesh(stairSpindleGeo, pack.gold);
    sp.position.set(3.82, py + 0.46, pz);
    stairGroup.add(sp);
  }
  root.add(stairGroup);

  // === 4. ROOM 2: L-SHAPED FARMHOUSE KITCHEN & BREAKFAST NOOK (x: -19..-7, z: 0..+13) ===
  const kitchenCounter = new THREE.Group();
  kitchenCounter.position.set(-13.4, 0, 1.3);
  addBox(kitchenCounter, 9.6, 0.92, 1.2, 0, 0.46, 0, creamCabinetMat);
  addBox(kitchenCounter, 9.8, 0.1, 1.3, 0, 0.97, 0, marbleCounterMat);
  addBox(kitchenCounter, 9.4, 0.85, 0.05, 0, 1.44, -0.95, tileCreamMat, false, true);
  // Paneled Shaker cabinet doors + Brass drawer pulls along front face + Copper Apron Sink + Glass Cake Cloche
  for (let d = 0; d < 6; d++) {
    const dx = -3.8 + d * 1.5;
    if (d === 1) continue; // skip stove slot
    addBox(kitchenCounter, 1.28, 0.68, 0.04, dx, 0.44, 0.61, creamCabinetMat, false, true);
    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 6, 5)), pack.gold);
    knob.position.set(dx + 0.42, 0.62, 0.65);
    kitchenCounter.add(knob);
  }
  addBox(kitchenCounter, 1.35, 0.42, 0.72, 3.65, 0.82, 0.32, pack.copper);
  const kFaucet = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.026, 6, 12, Math.PI)), pack.gold);
  kFaucet.rotation.y = Math.PI / 2;
  kFaucet.position.set(3.65, 1.18, -0.18);
  const cakeStand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.16, 0.12, 14)), marbleCounterMat);
  cakeStand.position.set(2.3, 1.08, -0.18);
  const berryCake = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.18, 0.14, 14)), pastelPinkMat);
  berryCake.position.set(2.3, 1.2, -0.18);
  const clocheDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), glassMat);
  clocheDome.position.set(2.3, 1.14, -0.18);
  kitchenCounter.add(kFaucet, cakeStand, berryCake, clocheDome);

  const pantryShelf = tagInteractable(new THREE.Group(), 'open_pantry');
  pantryShelf.position.set(3.6, 0, 0);
  addBox(pantryShelf, 2.3, 0.08, 0.44, 0, 1.88, -0.36, pack.timber);
  const pantryJars: THREE.Mesh[] = [];
  for (let j = 0; j < 5; j++) {
    const jar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.25, 8)),
      j % 3 === 0 ? pastelPinkMat : j % 3 === 1 ? leafMat : pack.gold
    );
    jar.position.set(-0.84 + j * 0.42, 2.04, -0.36);
    pantryShelf.add(jar);
    pantryJars.push(jar);
  }
  kitchenCounter.add(pantryShelf);

  const stoveZone = tagInteractable(new THREE.Group(), 'bake_muffin');
  stoveZone.position.set(-2.1, 0, 0);
  addBox(stoveZone, 1.6, 1.0, 1.24, 0, 0.5, 0.04, pastelPinkMat);
  const ovenWindowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2a40, emissive: 0xff8c2b, emissiveIntensity: 0.28, roughness: 0.2 }));
  const ovenDoorPivot = new THREE.Group();
  ovenDoorPivot.position.set(0, 0.21, 0.64);
  addBox(ovenDoorPivot, 1.08, 0.54, 0.06, 0, 0.27, 0, ovenWindowMat);
  addBox(ovenDoorPivot, 0.96, 0.05, 0.06, 0, 0.57, 0.03, pack.gold);
  stoveZone.add(ovenDoorPivot);
  const ovenMuffinTray = new THREE.Group();
  ovenMuffinTray.position.set(0, 0.36, 0.6);
  const muffinGeo = trackGeo(new THREE.SphereGeometry(0.09, 8, 6));
  for (let mf = -1; mf <= 1; mf++) {
    const muffin = new THREE.Mesh(muffinGeo, pack.gold);
    muffin.position.set(mf * 0.24, 0, 0);
    muffin.scale.set(1, 0.8, 0.6);
    ovenMuffinTray.add(muffin);
  }
  stoveZone.add(ovenMuffinTray);
  const stoveBurnerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f2535, emissive: 0xff6b24, emissiveIntensity: 0.16, roughness: 0.4 }));
  for (const [bx, bz] of [[-0.34, -0.2], [0.34, -0.2], [-0.34, 0.22], [0.34, 0.22]]) {
    const burner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.21, 0.04, 14)), stoveBurnerMat);
    burner.position.set(bx, 1.03, bz);
    stoveZone.add(burner);
  }
  const ovenHood = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.9, 0.72, 4)), creamCabinetMat);
  ovenHood.position.set(0, 2.38, -0.08);
  ovenHood.rotation.y = Math.PI / 4;
  stoveZone.add(ovenHood);
  kitchenCounter.add(stoveZone);

  const teaStation = tagInteractable(new THREE.Group(), 'brew_tea');
  teaStation.position.set(1.1, 0, 0);
  const teaBurner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.28, 0.04, 14)), stoveBurnerMat);
  teaBurner.position.set(-0.25, 1.03, 0.08);
  const kettle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 12, 10)), pack.copper);
  kettle.position.set(-0.25, 1.24, 0.08);
  kettle.scale.set(1.1, 0.88, 1.1);
  const kettleHandle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.03, 6, 14, Math.PI)), pack.darkSlate);
  kettleHandle.position.set(-0.25, 1.39, 0.08);
  const kettleSteamMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
  const kettleSteams: THREE.Mesh[] = [];
  const kSteamGeo = trackGeo(new THREE.SphereGeometry(0.085, 7, 6));
  for (let ks = 0; ks < 4; ks++) {
    const ksm = new THREE.Mesh(kSteamGeo, kettleSteamMat);
    teaStation.add(ksm);
    kettleSteams.push(ksm);
  }
  teaStation.add(teaBurner, kettle, kettleHandle);
  kitchenCounter.add(teaStation);

  addBox(kitchenCounter, 2.4, 0.05, 0.05, 0, 2.12, -0.62, pack.copper);
  const hangingPans: THREE.Group[] = [];
  for (let p = 0; p < 3; p++) {
    const panPivot = new THREE.Group();
    panPivot.position.set(-0.65 + p * 0.65, 2.12, -0.6);
    const pan = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.04, 12)), pack.copper);
    pan.rotation.x = Math.PI / 2;
    pan.position.y = -0.34;
    addBox(panPivot, 0.03, 0.28, 0.02, 0, -0.16, 0, pack.darkSlate);
    panPivot.add(pan);
    kitchenCounter.add(panPivot);
    hangingPans.push(panPivot);
  }
  // Lived-in Kitchen Counter Clutter: Glazed Plates Stack & Pinned Parchment Recipe Card
  for (let pl = 0; pl < 3; pl++) {
    const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.16, 0.03, 14)), marbleCounterMat);
    plate.position.set(2.3, 1.04 + pl * 0.036, 0.08);
    kitchenCounter.add(plate);
  }
  addBox(kitchenCounter, 0.42, 0.52, 0.02, 2.1, 1.56, -0.92, parchmentMat, false, true);
  root.add(kitchenCounter);

  // L-Shaped West Butcher-Block Return Counter + Herb Pots (clear of Laundry archway at z = +4.5..+8.5)
  addBox(root, 1.25, 0.92, 2.0, -18.05, 0.46, 3.0, creamCabinetMat);
  addBox(root, 1.32, 0.1, 2.1, -18.05, 0.97, 3.0, pack.timber);
  for (const hz of [2.45, 3.55]) {
    const hPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.1, 0.18, 8)), pack.copper);
    hPot.position.set(-18.05, 1.11, hz);
    const hBush = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 6)), leafMat);
    hBush.position.set(-18.05, 1.26, hz);
    root.add(hPot, hBush);
  }

  const fridgeGroup = tagInteractable(new THREE.Group(), 'icebox_snack');
  fridgeGroup.position.set(-17.8, 0, 10.6);
  addBox(fridgeGroup, 0.24, 2.3, 1.44, -0.48, 1.15, 0, mintFridgeMat);
  addBox(fridgeGroup, 1.08, 2.3, 0.12, -0.04, 1.15, -0.65, mintFridgeMat);
  addBox(fridgeGroup, 1.08, 2.3, 0.12, -0.04, 1.15, 0.65, mintFridgeMat);
  addBox(fridgeGroup, 1.12, 0.16, 1.44, -0.04, 2.22, 0, mintFridgeMat);
  addBox(fridgeGroup, 1.12, 0.2, 1.44, -0.04, 0.1, 0, mintFridgeMat);
  const frostGlowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6fbff, emissive: 0x8be4ff, emissiveIntensity: 0.72, roughness: 0.25 }));
  addBox(fridgeGroup, 0.06, 1.9, 1.12, -0.34, 1.15, 0, frostGlowMat, false, false);
  const fridgeDoorPivot = new THREE.Group();
  fridgeDoorPivot.position.set(0.56, 0, -0.65);
  addBox(fridgeDoorPivot, 0.12, 2.12, 1.36, 0, 1.16, 0.65, mintFridgeMat);
  addBox(fridgeDoorPivot, 0.08, 0.46, 0.08, 0.08, 1.66, 1.1, creamCabinetMat);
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

  // Woven Rag Rug beneath Breakfast Nook Table + South Cushioned Window Bench
  const kitchenRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 0.03, 24)), rugOuterMat);
  kitchenRug.scale.set(1.25, 1, 0.9);
  kitchenRug.position.set(-12.4, 0.022, 8.2);
  kitchenRug.receiveShadow = true;
  root.add(kitchenRug);
  addBox(root, 3.0, 0.44, 0.9, -12.5, 0.22, 12.3, wainscotMat);
  addBox(root, 2.86, 0.12, 0.78, -12.5, 0.49, 12.3, pastelPinkMat);

  const bTableGroup = tagInteractable(new THREE.Group(), 'sit_kitchen');
  bTableGroup.position.set(-12.4, 0, 8.2);
  addBox(bTableGroup, 2.5, 0.12, 1.56, 0, 0.76, 0, pack.timber);
  for (const [tx, tz] of [[-1.02, -0.6], [1.02, -0.6], [-1.02, 0.6], [1.02, 0.6]]) {
    addBox(bTableGroup, 0.11, 0.74, 0.11, tx, 0.37, tz, walnutFloorMat);
  }
  const croissant = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.05, 6, 10, Math.PI * 1.2)), pack.gold);
  croissant.rotation.x = Math.PI / 2;
  croissant.position.set(-0.34, 0.87, 0.14);
  // Baker's Mixing Bowl, Rolling Pin & Cooling Berry Tart
  const doughBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.14, 0.14, 12)), marbleCounterMat);
  doughBowl.position.set(0.46, 0.89, -0.18);
  const rollingPin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8)), pack.timber);
  rollingPin.rotation.z = Math.PI / 2;
  rollingPin.rotation.y = 0.35;
  rollingPin.position.set(0.08, 0.86, 0.28);
  bTableGroup.add(croissant, doughBowl, rollingPin);
  const stoolTopE = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.3, 0.28, 0.09, 12)), pastelPinkMat);
  stoolTopE.position.set(1.9, 0.46, 0);
  const stoolLegE = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.13, 0.44, 8)), pack.timber);
  stoolLegE.position.set(1.9, 0.22, 0);
  bTableGroup.add(stoolTopE, stoolLegE);
  root.add(bTableGroup);

  const stoolW = tagInteractable(new THREE.Group(), 'sit_dining_west');
  stoolW.position.set(-14.3, 0, 8.2);
  const stoolTopW = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.3, 0.28, 0.09, 12)), softPlumMat);
  stoolTopW.position.y = 0.46;
  const stoolLegW = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.13, 0.44, 8)), pack.timber);
  stoolLegW.position.y = 0.22;
  stoolW.add(stoolTopW, stoolLegW);
  root.add(stoolW);

  // === 5. BANQUET DINING HALL (x: +7..+19, z: 0..+13) — Open Sightlines Straight Out to Conservatory! ===
  const diningRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 2.6, 0.03, 28)), emeraldVelvetMat);
  diningRug.scale.set(1.4, 1, 0.95);
  diningRug.position.set(13.0, 0.02, 6.8);
  const diningRugRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.52, 0.06, 6, 28)), pack.gold);
  diningRugRim.rotation.x = Math.PI / 2;
  diningRugRim.scale.set(1.4, 0.95, 1);
  diningRugRim.position.set(13.0, 0.03, 6.8);
  root.add(diningRug, diningRugRim);

  addWallPainting(root, 9.6, 2.0, 0.22, 0, 1.5, 1.0, pastelPinkMat, 'blossom', 'painting_dining_blossom');
  addWallSconce(root, 15.2, 2.1, 0.2, 0);

  // Grand Oak Banquet Table & Candelabra ('dining_feast')
  const banquetGroup = tagInteractable(new THREE.Group(), 'dining_feast');
  banquetGroup.position.set(13.0, 0, 6.8);
  addBox(banquetGroup, 3.4, 0.14, 1.8, 0, 0.82, 0, walnutFloorMat);
  addBox(banquetGroup, 3.0, 0.03, 0.72, 0, 0.9, 0, creamCabinetMat); // Lace runner
  for (const lx of [-1.2, 1.2]) {
    const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 0.78, 12)), pack.timber);
    ped.position.set(lx, 0.39, 0);
    banquetGroup.add(ped);
  }
  const candStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.14, 0.34, 10)), pack.gold);
  candStem.position.set(0, 1.08, 0);
  banquetGroup.add(candStem);
  addBox(banquetGroup, 0.54, 0.035, 0.04, 0, 1.2, 0, pack.gold);
  const feastCandleFlames: THREE.Mesh[] = [];
  for (const cx of [-0.22, 0, 0.22]) {
    const cTip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 8)), creamCabinetMat);
    cTip.position.set(cx, 1.28, 0);
    const fl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 6, 6)), flameMat2);
    fl.position.set(cx, 1.4, 0);
    banquetGroup.add(cTip, fl);
    feastCandleFlames.push(fl);
  }
  // Golden Honey Feast Roast & Berry Pie Platters + Warm Feast Steam + Complete Dinner Place Settings
  const feastPlatter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.22, 0.05, 14)), pack.gold);
  feastPlatter.position.set(-0.52, 0.94, 0.35);
  const feastPie = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.22, 0.11, 14)), pack.shingleCoral);
  feastPie.position.set(-0.52, 1.01, 0.35);
  const feastGoblet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.045, 0.16, 10)), pack.gold);
  feastGoblet.position.set(0.0, 0.98, -0.58);
  banquetGroup.add(feastPlatter, feastPie, feastGoblet);
  const feastSteams: THREE.Mesh[] = [];
  for (let fs = 0; fs < 3; fs++) {
    const fsp = new THREE.Mesh(kSteamGeo, kettleSteamMat);
    fsp.visible = false;
    banquetGroup.add(fsp);
    feastSteams.push(fsp);
  }
  for (const [px, pz] of [[-1.02, 0.56], [1.02, 0.56], [-1.02, -0.56], [1.02, -0.56]]) {
    const dPlate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.18, 0.035, 14)), creamCabinetMat);
    dPlate.position.set(px, 0.92, pz);
    const napkin = addBox(banquetGroup, 0.14, 0.025, 0.2, px - 0.24, 0.92, pz, velvetCrimsonMat, false, true);
    napkin.rotation.y = 0.08;
    const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.03, 0.12, 8)), pack.gold);
    cup.position.set(px + 0.22, 0.97, pz * 0.72);
    banquetGroup.add(dPlate, cup);
  }
  const diningLight = new THREE.PointLight(0xffd78c, 1.8, 11.0, 1.4);
  diningLight.position.set(13.0, 2.6, 6.8);
  root.add(banquetGroup, diningLight);

  // Dining Chairs + North Host Chair ('sit_dining_chair')
  const hostChair = tagInteractable(new THREE.Group(), 'sit_dining_chair');
  hostChair.position.set(13.0, 0, 5.1);
  addBox(hostChair, 0.72, 0.12, 0.68, 0, 0.46, 0, velvetCrimsonMat);
  addBox(hostChair, 0.72, 0.68, 0.12, 0, 0.84, -0.28, velvetCrimsonMat);
  for (const [cx, cz] of [[-0.28, -0.25], [0.28, -0.25], [-0.28, 0.25], [0.28, 0.25]]) {
    addBox(hostChair, 0.08, 0.44, 0.08, cx, 0.22, cz, walnutFloorMat);
  }
  root.add(hostChair);
  for (const [chx, chz, rot] of [[11.9, 8.45, Math.PI + 0.14], [14.1, 8.42, Math.PI - 0.16], [10.55, 6.8, Math.PI / 2 - 0.12]]) {
    const ch = new THREE.Group();
    ch.position.set(chx, 0, chz);
    ch.rotation.y = rot;
    addBox(ch, 0.68, 0.12, 0.64, 0, 0.46, 0, velvetCrimsonMat);
    addBox(ch, 0.68, 0.64, 0.12, 0, 0.82, -0.26, velvetCrimsonMat);
    for (const [lx, lz] of [[-0.26, -0.22], [0.26, -0.22], [-0.26, 0.22], [0.26, 0.22]]) {
      addBox(ch, 0.07, 0.44, 0.07, lx, 0.22, lz, walnutFloorMat);
    }
    root.add(ch);
  }

  // Porcelain Hutch Display Cabinet ('admire_china') tucked flush against North-East Dining Wall so Conservatory French Doors stay 100% open!
  const chinaHutch = tagInteractable(new THREE.Group(), 'admire_china');
  chinaHutch.position.set(16.6, 0, 1.35);
  chinaHutch.rotation.y = Math.PI / 2;
  addBox(chinaHutch, 1.1, 2.35, 2.8, 0, 1.175, 0, walnutFloorMat);
  const chinaDoorL = new THREE.Group();
  chinaDoorL.position.set(-0.56, 1.65, -1.24);
  addBox(chinaDoorL, 0.06, 1.1, 1.22, 0, 0, 0.61, glassMat, false, false);
  const chinaDoorR = new THREE.Group();
  chinaDoorR.position.set(-0.56, 1.65, 1.24);
  addBox(chinaDoorR, 0.06, 1.1, 1.22, 0, 0, -0.61, glassMat, false, false);
  chinaHutch.add(chinaDoorL, chinaDoorR);
  const chinaUrns: THREE.Mesh[] = [];
  for (let c = -1; c <= 1; c++) {
    const urn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), c === 0 ? pack.gold : mintFridgeMat);
    urn.position.set(-0.22, 1.48, c * 0.72);
    chinaHutch.add(urn);
    chinaUrns.push(urn);
  }
  root.add(chinaHutch);

  // Sideboard Dessert Buffet (x = +10.6, z = +1.3) with Marble Top & Berry Punch Chalices
  addBox(root, 2.6, 0.88, 0.96, 10.6, 0.44, 1.3, pack.timber);
  addBox(root, 2.68, 0.07, 1.02, 10.6, 0.915, 1.3, marbleCounterMat);
  const punchBowl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 12, 8)), glassMat);
  punchBowl.position.set(10.6, 1.07, 1.3);
  for (const gx of [-0.56, 0.56]) {
    const chal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.04, 0.14, 8)), pack.gold);
    chal.position.set(10.6 + gx, 1.02, 1.32);
    root.add(chal);
  }
  root.add(punchBowl);

  // === 6. ROOM 3: SANCTUARY CANOPY BEDROOM SUITE (x: -19..-7, z: -13..0) ===
  const bedRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.55, 2.55, 0.03, 28)), softPlumMat);
  bedRug.position.set(-13.0, 0.02, -5.8);
  bedRug.scale.set(1.28, 1, 0.9);
  root.add(bedRug);

  addWallPainting(root, -16.6, 2.05, -12.76, 0, 1.45, 0.98, pastelPinkMat, 'blossom', 'painting_bedroom_blossom');
  addWallPainting(root, -9.4, 2.05, -12.76, 0, 1.45, 0.98, mintFridgeMat, 'moon', 'painting_bedroom_moon');
  // Open archway on West Wall (z = -8.5..-4.5) leads cleanly into the Game & Vinyl Lounge

  // Carved Wardrobe tucked cleanly in the South-West Dressing Corner (-17.4, 0, -2.5)
  const wardrobeGroup = tagInteractable(new THREE.Group(), 'open_wardrobe');
  wardrobeGroup.position.set(-17.4, 0, -2.5);
  addBox(wardrobeGroup, 1.38, 2.55, 2.1, -0.05, 1.275, 0, pack.timber);
  // Hanging Garment Rail & Pastel Outfits revealed when double doors swing open!
  addBox(wardrobeGroup, 0.05, 0.05, 1.75, 0.35, 2.02, 0, pack.gold);
  addBox(wardrobeGroup, 0.32, 0.88, 0.36, 0.35, 1.45, -0.5, pastelPinkMat);
  addBox(wardrobeGroup, 0.32, 0.92, 0.36, 0.35, 1.43, 0.0, mintFridgeMat);
  addBox(wardrobeGroup, 0.32, 0.84, 0.36, 0.35, 1.47, 0.5, softPlumMat);
  const knobGeo = trackGeo(new THREE.SphereGeometry(0.05, 6, 6));
  const wardrobeDoorL = new THREE.Group();
  wardrobeDoorL.position.set(0.72, 1.26, -0.94);
  addBox(wardrobeDoorL, 0.08, 2.15, 0.9, 0, 0, 0.45, walnutFloorMat);
  const k1 = new THREE.Mesh(knobGeo, pack.gold);
  k1.position.set(0.06, 0, 0.81);
  wardrobeDoorL.add(k1);
  const wardrobeDoorR = new THREE.Group();
  wardrobeDoorR.position.set(0.72, 1.26, 0.94);
  addBox(wardrobeDoorR, 0.08, 2.15, 0.9, 0, 0, -0.45, walnutFloorMat);
  const k2 = new THREE.Mesh(knobGeo, pack.gold);
  k2.position.set(0.06, 0, -0.81);
  wardrobeDoorR.add(k2);
  wardrobeGroup.add(wardrobeDoorL, wardrobeDoorR);
  root.add(wardrobeGroup);

  const bedGroup = tagInteractable(new THREE.Group(), 'rest_bed');
  bedGroup.position.set(-13.0, 0, -9.8);
  addBox(bedGroup, 3.05, 0.5, 3.15, 0, 0.28, 0, pack.timber);
  addBox(bedGroup, 3.05, 1.32, 0.22, 0, 0.94, -1.52, walnutFloorMat);
  addBox(bedGroup, 2.8, 0.32, 2.88, 0, 0.6, 0.02, creamCabinetMat);
  addBox(bedGroup, 2.82, 0.25, 1.92, 0, 0.72, 0.48, pastelPinkMat);
  addBox(bedGroup, 2.4, 0.04, 1.12, 0, 0.85, 0.66, pack.gold);
  addBox(bedGroup, 0.96, 0.22, 0.54, -0.68, 0.82, -1.04, creamCabinetMat);
  addBox(bedGroup, 0.96, 0.22, 0.54, 0.68, 0.82, -1.04, creamCabinetMat);
  // Cuddly Mochi Bunny Plushie propped against pillows + Fluffy Bedroom Slippers beside Bed
  const bedPlushHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.17, 10, 8)), softPlumMat);
  bedPlushHead.position.set(0.05, 1.06, -0.9);
  const bedPlushEarL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 6, 5)), pastelPinkMat);
  bedPlushEarL.scale.set(0.7, 1.7, 0.7);
  bedPlushEarL.position.set(-0.04, 1.24, -0.9);
  const bedPlushEarR = bedPlushEarL.clone();
  bedPlushEarR.position.set(0.14, 1.24, -0.9);
  bedGroup.add(bedPlushHead, bedPlushEarL, bedPlushEarR);
  for (const [bx, bz] of [[2.05, 0.9], [2.25, 1.02]]) {
    const bsl = new THREE.Mesh(slipperGeo, softPlumMat);
    bsl.scale.set(0.7, 0.45, 1.3);
    bsl.position.set(bx, 0.05, bz);
    bedGroup.add(bsl);
  }
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.105, 2.48, 8));
  const finialGeo = trackGeo(new THREE.SphereGeometry(0.1, 8, 6));
  for (const [px, pz] of [[-1.48, -1.5], [1.48, -1.5], [-1.48, 1.5], [1.48, 1.5]]) {
    const p = new THREE.Mesh(postGeo, pack.timber);
    p.position.set(px, 1.24, pz);
    const fin = new THREE.Mesh(finialGeo, pack.gold);
    fin.position.set(px, 2.6, pz);
    const drape = addBox(bedGroup, 0.26, 1.95, 0.22, px * 0.96, 1.48, pz * 0.96, softPlumMat, false, false);
    drape.rotation.y = 0.25;
    bedGroup.add(p, fin);
  }
  addBox(bedGroup, 3.12, 0.18, 3.18, 0, 2.48, 0, pastelPinkMat);
  addBox(bedGroup, 3.16, 0.18, 0.06, 0, 2.34, 1.58, creamCabinetMat);
  addBox(bedGroup, 3.16, 0.18, 0.06, 0, 2.34, -1.58, creamCabinetMat);
  const bolster = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 1.9, 10)), creamCabinetMat);
  bolster.rotation.z = Math.PI / 2;
  bolster.position.set(0, 0.88, -0.58);
  bedGroup.add(bolster);
  for (const mx of [-2.15, 2.15]) {
    addBox(bedGroup, 0.85, 0.024, 1.35, mx, 0.015, 0.15, stairRunnerMat, false, true);
  }
  const sleepMoteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.82 }));
  const sleepMotes: THREE.Mesh[] = [];
  for (let m = 0; m < 4; m++) {
    const sm = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 1)), sleepMoteMat);
    sm.visible = false;
    root.add(sm);
    sleepMotes.push(sm);
  }
  root.add(bedGroup);

  // Matching West Book & Tea Nightstand framing the symmetrical Canopy Bed
  const westStandG = new THREE.Group();
  westStandG.position.set(-16.6, 0, -10.3);
  addBox(westStandG, 1.02, 0.76, 1.02, 0, 0.38, 0, walnutFloorMat);
  addBox(westStandG, 0.44, 0.08, 0.32, -0.1, 0.8, 0.05, velvetCrimsonMat);
  const wCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.055, 0.12, 10)), mintFridgeMat);
  wCup.position.set(0.24, 0.82, -0.12);
  westStandG.add(wCup);
  root.add(westStandG);

  const lampTableGroup = tagInteractable(new THREE.Group(), 'toggle_lamp');
  lampTableGroup.position.set(-9.4, 0, -10.3);
  addBox(lampTableGroup, 1.02, 0.76, 1.02, 0, 0.38, 0, walnutFloorMat);
  const lampStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.12, 0.38, 8)), pack.gold);
  lampStem.position.y = 0.93;
  const lampShadeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe488, emissive: 0xffb833, emissiveIntensity: 0.9, roughness: 0.35 }));
  const lampShade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.21, 0.32, 0.36, 12)), lampShadeMat);
  lampShade.position.y = 1.24;
  // Enchanted Glowing Firefly Jar sitting on the Nightstand
  const jarGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 10)), glassMat);
  jarGlass.position.set(0.3, 0.86, 0.24);
  const jarLid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10)), pack.copper);
  jarLid.position.set(0.3, 0.96, 0.24);
  const jarFireflyGeo = trackGeo(new THREE.SphereGeometry(0.022, 5, 5));
  const jarFireflyMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff380 }));
  const jarFireflies: THREE.Mesh[] = [];
  for (let ff = 0; ff < 3; ff++) {
    const jf = new THREE.Mesh(jarFireflyGeo, jarFireflyMat);
    lampTableGroup.add(jf);
    jarFireflies.push(jf);
  }
  const bedroomLampLight = new THREE.PointLight(0xffd27a, 2.3, 12.0, 1.35);
  bedroomLampLight.position.set(0, 1.4, 0.25);
  lampTableGroup.add(lampStem, lampShade, jarGlass, jarLid, bedroomLampLight);
  root.add(lampTableGroup);

  // Pearl Vanity Dresser & Reflective Gold Mirror (x = -8.4, z = -2.5, facing West into Dressing Area)
  const dresserGroup = tagInteractable(new THREE.Group(), 'use_dresser');
  dresserGroup.position.set(-8.4, 0, -2.5);
  dresserGroup.rotation.y = -Math.PI / 2;
  addBox(dresserGroup, 1.9, 0.86, 0.82, 0, 0.43, 0, creamCabinetMat);
  addBox(dresserGroup, 1.98, 0.08, 0.88, 0, 0.9, 0, marbleCounterMat);
  // Perfume Flacons & Pearl Comb Box on Vanity
  const perfumeBottle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.075, 0.14, 10)), pack.crystalCyan);
  perfumeBottle.position.set(-0.55, 1.01, 0.08);
  const vanityJewelBox = addBox(dresserGroup, 0.26, 0.1, 0.18, 0.56, 0.99, 0.08, pastelPinkMat);
  vanityJewelBox.rotation.y = -0.2;
  const dresserMirrorRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.52, 0.06, 8, 24)), pack.gold);
  dresserMirrorRing.position.set(0, 1.66, -0.26);
  const dresserMirrorGlass = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.49, 22)), mirrorReflectMat);
  dresserMirrorGlass.position.set(0, 1.66, -0.24);
  dresserGroup.add(dresserMirrorRing, dresserMirrorGlass, perfumeBottle);
  root.add(dresserGroup);

  const bedPouf = tagInteractable(new THREE.Group(), 'sit_bedroom_pouf');
  bedPouf.position.set(-10.8, 0, -3.6);
  const bpBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.5, 0.56, 0.32, 16)), pastelPinkMat);
  bpBase.position.y = 0.16;
  const bpTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.48, 0.045, 6, 18)), pack.gold);
  bpTrim.rotation.x = Math.PI / 2;
  bpTrim.position.y = 0.32;
  bedPouf.add(bpBase, bpTrim);
  root.add(bedPouf);

  const moonFrame = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.78, 0.09, 8, 22)), pack.timber);
  moonFrame.position.set(-13.0, 2.18, -12.76);
  const moonSkyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x202758, emissive: 0x303a7a, emissiveIntensity: 0.6 }));
  const moonDisk = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.72, 20)), moonSkyMat);
  moonDisk.position.set(-13.0, 2.18, -12.79);
  const crescentOrb = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.24, 14)), pack.gold);
  crescentOrb.position.set(-13.2, 2.3, -12.74);
  root.add(moonFrame, moonDisk, crescentOrb);

  // === 7. ROOM 4: STUDY & GRAND LIBRARY (x: -7..+7, z: -13..0) ===
  const studyRugTex = getWorldTextureSet('studyRug');
  const studyRugMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, map: studyRugTex.map, bumpMap: studyRugTex.bumpMap, bumpScale: 0.022 }));
  addBox(root, 6.4, 0.025, 4.6, 0, 0.016, -5.2, studyRugMat, false, true);

  const bookCols = [0xff7aa8, 0x52d6c6, 0xffd23f, 0x9a82f6, 0x7bd88f, 0xf49b6c];
  const bookMats = bookCols.map((hex) => trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62 })));
  const bookGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.38, 0.28));
  let pulledShelfBook: THREE.Mesh | null = null;
  for (const bx of [-4.2, 0.0, 4.2]) {
    const shelf = tagInteractable(new THREE.Group(), 'read_book');
    shelf.position.set(bx, 0, -12.0);
    addBox(shelf, 2.2, 2.55, 0.68, 0, 1.275, 0, walnutFloorMat);
    addBox(shelf, 2.34, 0.14, 0.78, 0, 2.6, 0.02, pack.timber);
    for (let tier = 0; tier < 3; tier++) {
      const sy = 0.62 + tier * 0.66;
      addBox(shelf, 2.02, 0.07, 0.62, 0, sy, 0.04, pack.timber);
      for (let b = 0; b < 9; b++) {
        const book = new THREE.Mesh(bookGeo, bookMats[(b + tier) % bookMats.length]);
        book.position.set(-0.78 + b * 0.195, sy + 0.22, 0.12);
        book.scale.y = 0.85 + ((b + tier) % 3) * 0.14;
        shelf.add(book);
        if (bx === 0.0 && tier === 1 && b === 4) {
          pulledShelfBook = book;
        }
      }
    }
    root.add(shelf);
  }
  addBox(root, 10.8, 0.12, 0.72, 0, 2.68, -12.0, pack.timber);
  addWallSconce(root, -2.1, 2.05, -12.42, 0);
  addWallSconce(root, 2.1, 2.05, -12.42, 0);

  // Leaning Oak & Brass Rolling Library Ladder against East Bookcase
  const ladderG = new THREE.Group();
  ladderG.position.set(5.05, 0, -11.42);
  ladderG.rotation.x = -0.18;
  for (const lx of [-0.22, 0.22]) {
    addBox(ladderG, 0.055, 2.35, 0.06, lx, 1.18, 0, pack.timber);
  }
  for (let r = 0; r < 6; r++) {
    addBox(ladderG, 0.42, 0.04, 0.08, 0, 0.34 + r * 0.34, 0, pack.gold);
  }
  root.add(ladderG);

  const deskGroup = tagInteractable(new THREE.Group(), 'open_songweaver');
  deskGroup.position.set(0, 0, -5.6);
  addBox(deskGroup, 2.45, 0.12, 1.24, 0, 0.8, 0, pack.timber);
  addBox(deskGroup, 0.56, 0.76, 1.06, -0.88, 0.38, 0, walnutFloorMat);
  addBox(deskGroup, 0.56, 0.76, 1.06, 0.88, 0.38, 0, walnutFloorMat);
  addBox(deskGroup, 0.42, 0.24, 0.42, -0.68, 0.97, -0.1, pack.copper);
  const gramHorn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.26, 0.46, 12, 1, true)), pack.gold);
  gramHorn.position.set(-0.68, 1.28, -0.02);
  gramHorn.rotation.x = 0.88;
  addBox(deskGroup, 0.54, 0.02, 0.38, 0.1, 0.87, 0.14, parchmentMat);
  const inkwell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 8)), pack.gold);
  inkwell.position.set(0.68, 0.9, 0.24);
  const quillPlume = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.028, 0.26, 5)), creamCabinetMat);
  quillPlume.position.set(0.73, 1.04, 0.22);
  quillPlume.rotation.z = -0.35;
  // Green-Shade Brass Banker's Desk Lamp + Crooked Floor Book Stack
  const bLampBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.04, 10)), pack.gold);
  bLampBase.position.set(0.86, 0.88, -0.26);
  const bLampNeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 6)), pack.gold);
  bLampNeck.position.set(0.86, 1.04, -0.26);
  const bLampShade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 0.14, 10)), emeraldVelvetMat);
  bLampShade.rotation.z = Math.PI / 2;
  bLampShade.position.set(0.78, 1.18, -0.22);
  const bLampBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 6, 5)), sconceGlowMat);
  bLampBulb.position.set(0.78, 1.13, -0.22);
  for (let sb = 0; sb < 3; sb++) {
    const stackB = addBox(deskGroup, 0.34, 0.075, 0.24, 1.56, 0.04 + sb * 0.076, -0.1, bookMats[(sb * 2) % bookMats.length]);
    stackB.rotation.y = (sb - 1) * 0.18;
  }
  deskGroup.add(gramHorn, inkwell, quillPlume, bLampBase, bLampNeck, bLampShade, bLampBulb);
  root.add(deskGroup);

  const studyChair = tagInteractable(new THREE.Group(), 'sit_study');
  studyChair.position.set(0, 0, -3.9);
  addBox(studyChair, 0.68, 0.12, 0.64, 0, 0.46, 0, softPlumMat);
  addBox(studyChair, 0.68, 0.6, 0.12, 0, 0.78, 0.26, softPlumMat);
  for (const [cx, cz] of [[-0.25, -0.23], [0.25, -0.23], [-0.25, 0.23], [0.25, 0.23]]) {
    addBox(studyChair, 0.07, 0.44, 0.07, cx, 0.22, cz, walnutFloorMat);
  }
  root.add(studyChair);

  const globeGroup = tagInteractable(new THREE.Group(), 'spin_globe');
  globeGroup.position.set(-4.9, 0, -3.0);
  addBox(globeGroup, 0.84, 0.84, 0.84, 0, 0.42, 0, walnutFloorMat);
  const globeBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.18, 12)), pack.gold);
  globeBase.position.set(0, 0.92, 0);
  const globeOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.26, 14, 12)), pack.crystalCyan);
  globeOrb.position.set(0, 1.24, 0);
  const globeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.02, 6, 22)), pack.gold);
  globeRing.position.set(0, 1.24, 0);
  globeRing.rotation.x = 0.55;
  const globeMeridian = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.35, 0.018, 6, 22)), pack.gold);
  globeMeridian.position.set(0, 1.24, 0);
  globeMeridian.rotation.y = 0.4;
  globeGroup.add(globeBase, globeOrb, globeRing, globeMeridian);
  root.add(globeGroup);

  const scrollTable = tagInteractable(new THREE.Group(), 'craft_scroll');
  scrollTable.position.set(-4.9, 0, -8.8);
  addBox(scrollTable, 1.0, 0.76, 0.92, 0, 0.38, 0, pack.timber);
  const scrollSheet = addBox(scrollTable, 0.44, 0.04, 0.58, -0.1, 0.79, 0.02, creamCabinetMat);
  const scrollRoll = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.54, 8)), pack.gold);
  scrollRoll.rotation.z = Math.PI / 2;
  scrollRoll.position.set(0.2, 0.82, -0.22);
  const scrollInkMotes: THREE.Mesh[] = [];
  const inkMoteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9 }));
  for (let sm = 0; sm < 3; sm++) {
    const im = new THREE.Mesh(noteGeo, inkMoteMat);
    im.visible = false;
    scrollTable.add(im);
    scrollInkMotes.push(im);
  }
  scrollTable.add(scrollRoll);
  root.add(scrollTable);

  // Cozy Velvet Reading Settee & Warm Brass Floor Lamp balancing Study East Reading Corner (x = +4.4, z = -9.2)
  addBox(root, 1.4, 0.38, 0.78, 4.4, 0.19, -9.2, walnutFloorMat);
  addBox(root, 1.32, 0.14, 0.7, 4.4, 0.44, -9.2, emeraldVelvetMat);
  addBox(root, 1.32, 0.42, 0.14, 4.4, 0.64, -9.52, emeraldVelvetMat);
  const stLampP = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.032, 1.65, 8)), pack.gold);
  stLampP.position.set(5.4, 0.82, -9.35);
  const stLampS = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.26, 12)), sconceGlowMat);
  stLampS.position.set(5.4, 1.66, -9.35);
  root.add(stLampP, stLampS);

  // === 8. ROOM 5: BOTANICAL GLASS CONSERVATORY (East Wing x: +19..+28, z: -13..+13) ===
  const benchGroup = tagInteractable(new THREE.Group(), 'open_sunroom');
  benchGroup.position.set(23.5, 0, -11.0);
  addBox(benchGroup, 5.8, 0.12, 1.3, 0, 0.88, 0, pack.timber);
  for (const bx of [-2.6, 2.6]) {
    addBox(benchGroup, 0.18, 0.85, 1.08, bx, 0.425, 0, walnutFloorMat);
  }
  root.add(benchGroup);

  const soilTex = getWorldTextureSet('pottingSoil');
  const terraTex = getWorldTextureSet('terracotta');
  const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3c2a, roughness: 0.92, map: soilTex.map, bumpMap: soilTex.bumpMap, bumpScale: 0.032 }));
  const terraPotMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc96b47, roughness: 0.72, map: terraTex.map, bumpMap: terraTex.bumpMap, bumpScale: 0.02 }));
  const sproutMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x62d672, roughness: 0.6 }));
  const bloomMats = [
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.45 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x6cd8ff, roughness: 0.45 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x64f5c1, emissive: 0x2de8a6, emissiveIntensity: 0.75, roughness: 0.25 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xff5a85, roughness: 0.45 })),
  ];

  const gardenSlotGroups: { sprout: THREE.Mesh; leafCrown: THREE.Mesh; flowerHead: THREE.Mesh }[] = [];
  for (let i = 0; i < 6; i++) {
    const px = 21.25 + i * 0.88;
    const pz = -11.0;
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

  const canGroup = tagInteractable(new THREE.Group(), 'water_sunroom');
  canGroup.position.set(25.8, 0.94, -11.0);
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

  const gardenBench = tagInteractable(new THREE.Group(), 'sit_sunroom');
  gardenBench.position.set(26.15, 0, -5.6);
  gardenBench.rotation.y = -Math.PI / 2;
  // Slatted cedar seat (exact top = 0.49)
  addBox(gardenBench, 1.76, 0.09, 0.21, 0, 0.445, -0.22, pack.timber);
  addBox(gardenBench, 1.76, 0.09, 0.21, 0, 0.445, 0.01, pack.timber);
  addBox(gardenBench, 1.76, 0.09, 0.21, 0, 0.445, 0.24, pack.timber);
  // Slatted tilted backrest
  const gbLowSlat = addBox(gardenBench, 1.76, 0.14, 0.08, 0, 0.66, -0.29, pack.timber);
  gbLowSlat.rotation.x = -0.09;
  const gbTopSlat = addBox(gardenBench, 1.80, 0.16, 0.09, 0, 0.88, -0.31, pack.timber);
  gbTopSlat.rotation.x = -0.09;
  // Iron leg frames, lower stretcher & oak armrests
  addBox(gardenBench, 0.09, 0.42, 0.62, -0.82, 0.21, 0, ironMat);
  addBox(gardenBench, 0.09, 0.42, 0.62, 0.82, 0.21, 0, ironMat);
  addBox(gardenBench, 1.62, 0.06, 0.06, 0, 0.16, -0.18, ironMat);
  addBox(gardenBench, 0.08, 0.28, 0.08, -0.82, 0.56, 0.22, ironMat);
  addBox(gardenBench, 0.08, 0.28, 0.08, 0.82, 0.56, 0.22, ironMat);
  addBox(gardenBench, 0.13, 0.06, 0.60, -0.82, 0.70, 0.0, pack.timber);
  addBox(gardenBench, 0.13, 0.06, 0.60, 0.82, 0.70, 0.0, pack.timber);
  addBox(gardenBench, 0.42, 0.22, 0.18, -0.44, 0.59, -0.12, pastelPinkMat);
  root.add(gardenBench);

  const swingChair = tagInteractable(new THREE.Group(), 'sit_swing');
  swingChair.position.set(21.2, 0, -2.8);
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

  const birdbath = tagInteractable(new THREE.Group(), 'touch_birdbath');
  birdbath.position.set(23.8, 0, 1.8);
  const bbPed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.3, 0.84, 12)), pack.masonry);
  bbPed.position.y = 0.42;
  const bbBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.66, 0.24, 0.22, 16)), creamCabinetMat);
  bbBowl.position.y = 0.9;
  const bbWater = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.58, 16)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x7beeff, emissive: 0x2496b8, emissiveIntensity: 0.45, roughness: 0.1 }))
  );
  bbWater.rotation.x = -Math.PI / 2;
  bbWater.position.y = 1.015;
  const bbSpout = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 6)), pack.crystalCyan);
  bbSpout.position.y = 1.07;
  const bbRippleMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.65, depthWrite: false }));
  const bbRipple1 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.18, 0.24, 20)), bbRippleMat);
  bbRipple1.rotation.x = -Math.PI / 2;
  bbRipple1.position.y = 1.028;
  const bbRipple2 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.32, 0.38, 20)), bbRippleMat);
  bbRipple2.rotation.x = -Math.PI / 2;
  bbRipple2.position.y = 1.028;
  const bbSplashes: THREE.Mesh[] = [];
  for (let bs = 0; bs < 4; bs++) {
    const bsp = new THREE.Mesh(dropGeo, waterDropMat);
    bsp.visible = false;
    birdbath.add(bsp);
    bbSplashes.push(bsp);
  }
  birdbath.add(bbPed, bbBowl, bbWater, bbSpout, bbRipple1, bbRipple2);
  root.add(birdbath);

  // Botanical Conservatory Wrought-Iron Roof Rib Arches & Overhead Fairy Lanterns
  for (const rz of [-9.5, -3.2, 3.2, 9.5]) {
    const ribArc = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(4.35, 0.065, 8, 28, Math.PI)), ironMat);
    ribArc.position.set(23.5, 2.25, rz);
    ribArc.scale.set(1.0, 0.3, 1.0);
    const ribBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 6)), sconceGlowMat);
    ribBulb.position.set(23.5, 3.36, rz);
    root.add(ribArc, ribBulb);
  }

  // Subtle Conservatory & Atrium Sunbeam Shafts (lightweight additive-feel planes, zero extra PointLights!)
  const sunbeamMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }));
  for (const [sbx, sbz] of [[23.8, -7.0], [23.8, 0.0], [23.8, 7.0], [-1.8, 4.4], [1.6, 5.2]]) {
    const beam = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 4.4)), sunbeamMat);
    beam.position.set(sbx, 1.85, sbz);
    beam.rotation.z = -0.34;
    beam.rotation.y = Math.PI / 4;
    root.add(beam);
  }

  // Trailing Hanging Conservatory Fern Baskets (animated breeze sway)
  for (const [hpx, hpz] of [[21.4, -7.5], [25.8, -1.8], [21.8, 5.4]]) {
    const hVine = new THREE.Group();
    hVine.position.set(hpx, 3.46, hpz);
    addBox(hVine, 0.03, 0.6, 0.03, 0, -0.3, 0, ironMat, false, false);
    const vPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.12, 0.2, 10)), terraPotMat);
    vPot.position.y = -0.62;
    const vFern = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.28, 0)), leafMat);
    vFern.position.y = -0.46;
    const vTail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.42, 6)), leafMat);
    vTail.rotation.x = Math.PI;
    vTail.position.set(0.1, -0.78, 0.06);
    hVine.add(vPot, vFern, vTail);
    root.add(hVine);
    hangingPlants.push(hVine);
  }

  // 3 Animated Pre-Pooled Pastel Conservatory Butterflies fluttering lazily around flowers & birdbath!
  const bWingGeo = trackGeo(new THREE.PlaneGeometry(0.14, 0.11));
  const bWingCols = [0x82e6ff, 0xff9ec7, 0xffdf6b];
  const butterflies: {
    group: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    cx: number;
    cy: number;
    cz: number;
    speed: number;
    phase: number;
  }[] = [];
  for (let b = 0; b < 3; b++) {
    const bg = new THREE.Group();
    const bMat = trackMat(new THREE.MeshBasicMaterial({ color: bWingCols[b], side: THREE.DoubleSide }));
    const wingL = new THREE.Mesh(bWingGeo, bMat);
    wingL.position.x = -0.07;
    const wingR = new THREE.Mesh(bWingGeo, bMat);
    wingR.position.x = 0.07;
    bg.add(wingL, wingR);
    root.add(bg);
    butterflies.push({
      group: bg,
      wingL,
      wingR,
      cx: b === 0 ? 23.2 : b === 1 ? 23.8 : 23.6,
      cy: b === 0 ? 1.85 : b === 1 ? 1.65 : 1.72,
      cz: b === 0 ? -9.8 : b === 1 ? 1.6 : 7.8,
      speed: 0.72 + b * 0.14,
      phase: b * 2.1,
    });
  }

  // Garden Cafe Gazebo Table in South Conservatory (x = +23.6, z = +8.4)
  const consCafe = new THREE.Group();
  consCafe.position.set(23.6, 0, 8.4);
  const ccTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.82, 0.82, 0.08, 16)), marbleCounterMat);
  ccTop.position.y = 0.74;
  const ccPed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.26, 0.72, 10)), ironMat);
  ccPed.position.y = 0.36;
  const ccTeapot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), creamCabinetMat);
  ccTeapot.position.set(0, 0.88, 0);
  const ccLid = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 6)), pack.gold);
  ccLid.position.set(0, 1.02, 0);
  const ccFlower = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 8, 6)), cherryPetalMat);
  ccFlower.position.set(-0.34, 0.85, -0.2);
  for (const [tx, tz] of [[0.32, 0.24], [-0.24, 0.32]]) {
    const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.045, 0.08, 10)), pastelPinkMat);
    cup.position.set(tx, 0.82, tz);
    consCafe.add(cup);
  }
  consCafe.add(ccTop, ccPed, ccTeapot, ccLid, ccFlower);
  root.add(consCafe);

  // === 9. ROOM 6: HINOKI CEDAR BATHHOUSE & CORAL REEF SPA (x: +7..+19, z: -13..0) ===
  const vanityGroup = tagInteractable(new THREE.Group(), 'freshen_mirror');
  vanityGroup.position.set(10.4, 0, -11.75);
  addBox(vanityGroup, 1.75, 0.84, 0.82, 0, 0.42, 0, creamCabinetMat);
  addBox(vanityGroup, 1.84, 0.08, 0.88, 0, 0.87, 0, marbleCounterMat);
  const sinkBasin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.26, 0.16, 16)), marbleCounterMat);
  sinkBasin.position.set(0, 0.94, 0.04);
  const sinkFaucet = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.024, 6, 12, Math.PI)), pack.gold);
  sinkFaucet.position.set(0, 1.06, -0.22);
  for (const sx of [-0.66, 0.66]) {
    const sconce = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 6)), sconceGlowMat);
    sconce.position.set(sx, 1.78, -0.34);
    vanityGroup.add(sconce);
  }
  const mirrorFrame = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.52, 0.06, 8, 24)), pack.gold);
  mirrorFrame.position.set(0, 1.74, -0.36);
  const mirrorGlass = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.49, 22)), mirrorReflectMat);
  mirrorGlass.position.set(0, 1.74, -0.34);
  const faucetStream = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.24, 6)), waterDropMat);
  faucetStream.position.set(0, 1.01, -0.11);
  faucetStream.visible = false;
  const mirrorSparkles: THREE.Mesh[] = [];
  const starMoteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe985, transparent: true, opacity: 0.9 }));
  for (let ms = 0; ms < 4; ms++) {
    const msp = new THREE.Mesh(noteGeo, starMoteMat);
    msp.visible = false;
    vanityGroup.add(msp);
    mirrorSparkles.push(msp);
  }
  vanityGroup.add(sinkBasin, sinkFaucet, mirrorFrame, mirrorGlass, faucetStream);
  root.add(vanityGroup);

  const incenseGroup = tagInteractable(new THREE.Group(), 'toggle_incense');
  incenseGroup.position.set(15.4, 0, -11.0);
  addBox(incenseGroup, 1.12, 0.74, 0.92, 0, 0.37, 0, walnutFloorMat);
  const censerBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.21, 0.15, 0.18, 12)), pack.copper);
  censerBowl.position.set(0, 0.83, 0);
  const incenseEmber = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), trackMat(new THREE.MeshBasicMaterial({ color: 0xff94c2 })));
  incenseEmber.position.set(0, 0.92, 0);
  const incenseSmokeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.5 }));
  const incenseWisps: THREE.Mesh[] = [];
  for (let iw = 0; iw < 4; iw++) {
    const wm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 6, 5)), incenseSmokeMat);
    incenseGroup.add(wm);
    incenseWisps.push(wm);
  }
  incenseGroup.add(censerBowl, incenseEmber);
  root.add(incenseGroup);

  const bathStool = tagInteractable(new THREE.Group(), 'sit_bath');
  bathStool.position.set(10.6, 0, -5.8);
  const bStoolTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.33, 0.09, 14)), pack.timber);
  bStoolTop.position.y = 0.42;
  const bStoolBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.25, 0.4, 10)), walnutFloorMat);
  bStoolBase.position.y = 0.2;
  addBox(bathStool, 0.4, 0.07, 0.32, 0, 0.49, 0, softPlumMat);
  // Rolled Fluffy Spa Towels stacked on Bath Stool edge
  for (let tw = 0; tw < 2; tw++) {
    const towel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 8)), tw === 0 ? pastelPinkMat : creamCabinetMat);
    towel.rotation.z = Math.PI / 2;
    towel.position.set(-0.02, 0.57 + tw * 0.08, -0.05 + tw * 0.06);
    bathStool.add(towel);
  }
  bathStool.add(bStoolTop, bStoolBase);
  root.add(bathStool);

  // Slatted Hinoki Cedar & River-Stone Spa Dais elevating the Soaking Tub cleanly
  addBox(root, 4.1, 0.08, 3.0, 13.2, 0.04, -5.8, pack.masonry, false, true);
  addBox(root, 3.7, 0.06, 2.6, 13.2, 0.09, -5.8, walnutFloorMat, false, true);

  const tubGroup = tagInteractable(new THREE.Group(), 'soak_tub');
  tubGroup.position.set(13.2, 0.11, -5.8);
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
  const tubRippleMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.42, depthWrite: false }));
  const tubRipple1 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.22, 0.28, 22)), tubRippleMat);
  tubRipple1.rotation.x = -Math.PI / 2;
  const tubRipple2 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.5, 0.56, 22)), tubRippleMat);
  tubRipple2.rotation.x = -Math.PI / 2;
  const bubbleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff7ff, emissiveIntensity: 0.25, roughness: 0.2, transparent: true, opacity: 0.88 }));
  const tubBubbles: THREE.Mesh[] = [];
  const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.12, 8, 6));
  for (let b = 0; b < 14; b++) {
    const bm = new THREE.Mesh(bubbleGeo, bubbleMat);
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
  const tubAquaLight = new THREE.PointLight(0x7beeff, 1.15, 7.2, 1.45);
  tubAquaLight.position.set(0, 1.15, 0);
  const steamMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42 }));
  const tubSteams: THREE.Mesh[] = [];
  for (let s = 0; s < 5; s++) {
    const sm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 6)), steamMat);
    sm.position.set((s - 2) * 0.32, 1.02 + s * 0.12, (s % 2 === 0 ? 1 : -1) * 0.18);
    tubGroup.add(sm);
    tubSteams.push(sm);
  }
  tubGroup.add(cedarHollowShell, tubHoopLower, tubHoopUpper, tubBasinFloor, faucetPipe, faucetNeck, tubWater, tubRipple1, tubRipple2, duckGroup, tubAquaLight);
  // Cedar Bath Caddy Tray + Spa Candle & Sea Salt Jar + Fringed Spa Bathmat
  addBox(tubGroup, 2.38, 0.05, 0.34, 0, 0.93, 0.28, walnutFloorMat);
  const spaCandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 8)), creamCabinetMat);
  spaCandle.position.set(0.45, 1.01, 0.28);
  const spaFlame = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 6, 6)), flameMat2);
  spaFlame.position.set(0.45, 1.1, 0.28);
  mantelCandleFlames.push(spaFlame);
  const saltJar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.14, 10)), mintFridgeMat);
  saltJar.position.set(-0.35, 1.02, 0.28);
  tubGroup.add(spaCandle, spaFlame, saltJar);
  addBox(root, 1.8, 0.025, 0.95, 13.2, 0.014, -7.8, stairRunnerMat, false, true);
  root.add(tubGroup);

  // Glowing Coral Reef Aquarium mounted along West Bath Wall (x = 8.1, z = -2.5), rotated to shine East over the Cedar Tub & keep Conservatory French Doors unobstructed!
  const aqGroup = tagInteractable(new THREE.Group(), 'open_aquarium');
  aqGroup.position.set(8.1, 0, -2.5);
  aqGroup.rotation.y = Math.PI;
  addBox(aqGroup, 1.05, 0.66, 3.8, 0, 0.33, 0, pack.timber);
  const aqWaterBackMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0d5c86, emissive: 0x1680b8, emissiveIntensity: 0.64, roughness: 0.16 }));
  addBox(aqGroup, 0.82, 1.65, 3.55, 0.06, 1.48, 0, aqWaterBackMat);
  addBox(aqGroup, 0.78, 0.1, 3.52, 0.05, 0.72, 0, pack.gold, false, true);
  addBox(aqGroup, 0.98, 0.16, 3.8, 0, 2.34, 0, pack.timber);
  addBox(aqGroup, 0.06, 1.65, 3.56, -0.4, 1.48, 0, glassMat, false, false);
  const kelpGreen = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.095, 0.86, 6)), leafMat);
  kelpGreen.position.set(0.02, 1.1, 1.1);
  const kelpGreen2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 0.68, 6)), leafMat);
  kelpGreen2.position.set(-0.1, 1.0, 0.78);
  // Sculpted Branching Coral Reef & Glowing Pearl Clam on Aquarium Sandbed
  const coralPink = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.15, 0.44, 6)), cherryPetalMat);
  coralPink.position.set(-0.08, 0.95, -0.95);
  const coralPlum = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.16, 0)), softPlumMat);
  coralPlum.position.set(0.06, 0.86, -0.58);
  const pearlOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 8, 6)), sconceGlowMat);
  pearlOrb.position.set(-0.08, 0.82, 0.15);
  const aqBubbles: THREE.Mesh[] = [];
  const aqBubbleGeo = trackGeo(new THREE.SphereGeometry(0.045, 6, 5));
  for (let ab = 0; ab < 5; ab++) {
    const abm = new THREE.Mesh(aqBubbleGeo, frostMistMat);
    abm.position.set(-0.12, 0.84 + ab * 0.26, -0.9 + ab * 0.42);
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
  const aqLight = new THREE.PointLight(0x4be0ff, 1.75, 8.5, 1.4);
  aqLight.position.set(-0.95, 1.55, 0);
  aqGroup.add(kelpGreen, kelpGreen2, coralPink, coralPlum, pearlOrb, aqLight);
  const fishBodyGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  const fishTailGeo = trackGeo(new THREE.ConeGeometry(0.085, 0.15, 4));
  fishTailGeo.rotateX(Math.PI / 2);
  const fishPal = [0xff8c66, 0xffd23f, 0x64f5c1, 0xff7aa8, 0x8fd5ff];
  const aqFishMeshes: THREE.Group[] = [];
  const fishScaleTex = getWorldTextureSet('fishScale');
  for (let f = 0; f < 8; f++) {
    const fg = new THREE.Group();
    const fMat = trackMat(new THREE.MeshStandardMaterial({ color: fishPal[f % fishPal.length], roughness: 0.25, map: fishScaleTex.map, bumpMap: fishScaleTex.bumpMap, bumpScale: 0.016, roughnessMap: fishScaleTex.roughnessMap }));
    const fb = new THREE.Mesh(fishBodyGeo, fMat);
    fb.scale.set(0.75, 0.85, 1.35);
    const ft = new THREE.Mesh(fishTailGeo, fMat);
    ft.position.z = -0.15;
    fg.add(fb, ft);
    aqGroup.add(fg);
    aqFishMeshes.push(fg);
  }
  root.add(aqGroup);

  // === 10. FULL SECOND STORY (y = 3.55; Mezzanine Gallery + Observatory Dome + Painter's Atelier + Moonlight Tea Loft!) ===
  // 10A. Second-Floor Floor Slabs (walkableTargets at y = HOUSE_LOFT_ELEVATION)
  const centerSlab = addBox(secondFloorCenterGallery, 13.96, 0.18, 12.82, 0, -0.09, -6.58, walnutFloorMat, true, true);
  tagWalkable(centerSlab, HOUSE_LOFT_ELEVATION);
  addBox(secondFloorCenterGallery, 14.0, 0.2, 0.28, 0, -0.1, -0.18, pack.timber, true, true);
  // 2F Mezzanine Balcony Balustrade overlooking Living Atrium (x: -7.0..+3.75 at z = -0.22; keeps +3.75..+6.8 open for Stairhead!)
  addBox(secondFloorCenterGallery, 10.75, 0.1, 0.16, -1.62, 0.92, -0.22, pack.timber);
  addBox(secondFloorCenterGallery, 10.75, 0.07, 0.14, -1.62, 0.08, -0.22, pack.timber);
  for (let bx = -6.7; bx <= 3.65; bx += 0.72) {
    const sp = new THREE.Mesh(stairSpindleGeo, pack.gold);
    sp.position.set(bx, 0.48, -0.22);
    secondFloorCenterGallery.add(sp);
  }
  // Cozy Mezzanine Warm Fairy Bulbs draped along upper Balcony Rail
  const fairyBulbGeo = trackGeo(new THREE.SphereGeometry(0.055, 6, 5));
  for (let fb = 0; fb < 9; fb++) {
    const fx = -6.2 + fb * 1.18;
    const fy = 0.82 - Math.abs(Math.sin(fb * 0.9)) * 0.14;
    const bulb = new THREE.Mesh(fairyBulbGeo, sconceGlowMat);
    bulb.position.set(fx, fy, -0.14);
    secondFloorCenterGallery.add(bulb);
  }
  // Support Columns beneath Mezzanine corners (in Living Atrium / z = -0.22)
  for (const colX of [-6.8, -3.1, 3.68]) {
    addBox(secondFloorCenterGallery, 0.24, HOUSE_LOFT_ELEVATION - 0.18, 0.24, colX, -(HOUSE_LOFT_ELEVATION * 0.5) - 0.08, -0.22, pack.timber);
  }

  // West (Atelier) & East (Tea Loft) 2nd-story floor slabs + South Balcony walls + Internal Partition Arches
  const atelierSlab = addBox(secondFloorGroup, 11.96, 0.18, 12.82, -13.0, -0.09, -6.58, oakFloorMat, true, true);
  tagWalkable(atelierSlab, HOUSE_LOFT_ELEVATION);
  const teaLoftSlab = addBox(secondFloorGroup, 11.96, 0.18, 12.82, 13.0, -0.09, -6.58, lavenderFloorMat, true, true);
  tagWalkable(teaLoftSlab, HOUSE_LOFT_ELEVATION);

  // 2F East Glass/Rail Wall (x = +19.0, z: -13..-0.2) overlooking Conservatory Glasshouse
  addBox(secondFloorGroup, 0.26, 0.98, 12.8, 19.0, 0.49, -6.6, wainscotMat, true, true);
  addBox(secondFloorGroup, 0.1, 1.9, 12.6, 19.0, 1.95, -6.6, glassMat, false, false);
  for (let tz = -12.6; tz <= -0.4; tz += 3.0) {
    addBox(secondFloorGroup, 0.16, 2.2, 0.14, 19.0, 2.0, tz, pack.timber, true, false);
  }

  // 2F South Balustrades along z = -0.22 for Atelier & Tea Loft (cutaway low rails so everything upstairs is crystal clear!)
  for (const cx of [-13.0, 13.0]) {
    addBox(secondFloorGroup, 11.8, 0.1, 0.16, cx, 0.92, -0.22, pack.timber);
    addBox(secondFloorGroup, 11.8, 0.07, 0.14, cx, 0.08, -0.22, pack.timber);
    for (let bx = cx - 5.4; bx <= cx + 5.4; bx += 0.78) {
      const sp = new THREE.Mesh(stairSpindleGeo, pack.gold);
      sp.position.set(bx, 0.48, -0.22);
      secondFloorGroup.add(sp);
    }
  }

  // 2F Internal Partitions x = -7.0 & x = +7.0 (doorways at z = -2.4 and z = -8.5!)
  for (const wx of [-7.0, 7.0]) {
    const matL = wx < 0 ? atelierWallMat : teaLoftWallMat;
    addWallSegment(secondFloorGroup, 3.0, 0.24, wx, -11.5, Math.PI / 2, matL, upperStoryH, 0);
    addWallSegment(secondFloorGroup, 3.1, 0.24, wx, -5.45, Math.PI / 2, matL, upperStoryH, 0);
    addWallSegment(secondFloorGroup, 0.9, 0.24, wx, -0.45, Math.PI / 2, matL, upperStoryH, 0);
    addDoorwayFrame(secondFloorGroup, wx, -8.5, Math.PI / 2, 3.0, 0);
    addDoorwayFrame(secondFloorGroup, wx, -2.4, Math.PI / 2, 3.0, 0);
  }
  // Observatory <-> Central Gallery Piers (z = -4.6, open x: -3.2..+3.2!)
  addWallSegment(secondFloorCenterGallery, 3.8, 0.24, -5.1, -4.6, 0, studyWallMat, upperStoryH, 0);
  addWallSegment(secondFloorCenterGallery, 3.8, 0.24, 5.1, -4.6, 0, studyWallMat, upperStoryH, 0);

  // --- 10B. 2F CENTER OBSERVATORY SKY-DOME & MEZZANINE GALLERY ---
  const loftRugMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3575, emissive: 0x1c1848, emissiveIntensity: 0.28, roughness: 0.88 }));
  const loftRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.7, 2.7, 0.03, 28)), loftRugMat);
  loftRug.scale.set(1.45, 1, 0.9);
  loftRug.position.set(0, 0.02, -8.8);
  const loftRugRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.58, 0.045, 6, 28)), pack.gold);
  loftRugRing.rotation.x = Math.PI / 2;
  loftRugRing.scale.set(1.45, 0.9, 1);
  loftRugRing.position.set(0, 0.03, -8.8);
  const galleryRunner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 0.025, 1.4)), stairRunnerMat);
  galleryRunner.position.set(-1.4, 0.015, -2.4);
  // Sweeping Brass Observatory Meridian Arches overhead + Mini Planetarium Mobile
  for (const archRot of [0, Math.PI / 2]) {
    const domeRib = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(4.2, 0.055, 8, 32, Math.PI)), pack.gold);
    domeRib.position.set(0, 0.4, -8.8);
    domeRib.rotation.y = archRot;
    secondFloorCenterGallery.add(domeRib);
  }
  observatoryMobile = new THREE.Group();
  observatoryMobile.position.set(0, 2.85, -8.8);
  const mobBar = addBox(observatoryMobile, 1.9, 0.025, 0.025, 0, 0, 0, pack.gold);
  mobBar.rotation.y = 0.4;
  for (let mo = 0; mo < 3; mo++) {
    const mx = (mo - 1) * 0.72;
    const mOrb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(mo === 1 ? 0.13 : 0.085, 8, 6)),
      mo === 0 ? cherryPetalMat : mo === 1 ? pack.gold : pack.crystalCyan
    );
    mOrb.position.set(mx, -0.22 - (mo % 2) * 0.14, 0);
    observatoryMobile.add(mOrb);
  }
  secondFloorCenterGallery.add(loftRug, loftRugRing, galleryRunner, observatoryMobile);

  // Celestial Orrery & Star Map Table (x = -3.9, z = -10.5)
  const orreryTable = tagInteractable(new THREE.Group(), 'read_starmap');
  orreryTable.position.set(-3.9, 0, -10.5);
  addBox(orreryTable, 1.75, 0.78, 1.25, 0, 0.39, 0, walnutFloorMat);
  addBox(orreryTable, 1.5, 0.03, 1.0, 0, 0.8, 0, moonSkyMat);
  const orrerySun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 10, 8)), pack.gold);
  orrerySun.position.set(0, 0.98, 0);
  const orreryOrbit = new THREE.Group();
  orreryOrbit.position.set(0, 0.98, 0);
  const orreryRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.016, 6, 20)), pack.gold);
  orreryRing.rotation.x = Math.PI / 2;
  const orreryPlanet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 8, 6)), pack.crystalCyan);
  orreryPlanet.position.set(0.32, 0, 0);
  orreryOrbit.add(orreryRing, orreryPlanet);
  orreryTable.add(orrerySun, orreryOrbit);
  secondFloorCenterGallery.add(orreryTable);

  const loftPouf = tagInteractable(new THREE.Group(), 'sit_observatory');
  loftPouf.position.set(-1.75, 0, -7.85);
  const lpBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.54, 0.6, 0.34, 16)), softPlumMat);
  lpBody.position.y = 0.17;
  const lpGold = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.5, 0.04, 6, 18)), pack.gold);
  lpGold.rotation.x = Math.PI / 2;
  lpGold.position.y = 0.34;
  loftPouf.add(lpBody, lpGold);
  secondFloorCenterGallery.add(loftPouf);

  const scopeGroup = tagInteractable(new THREE.Group(), 'stargaze');
  scopeGroup.position.set(1.85, 0, -9.15);
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.034, 1.42, 8));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(legGeo, walnutFloorMat);
    leg.position.set(Math.cos(a) * 0.28, 0.66, Math.sin(a) * 0.28);
    leg.rotation.z = Math.cos(a) * 0.34;
    leg.rotation.x = -Math.sin(a) * 0.34;
    const brassFoot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 6, 6)), pack.gold);
    brassFoot.position.set(Math.cos(a) * 0.49, 0.05, Math.sin(a) * 0.49);
    scopeGroup.add(leg, brassFoot);
  }
  const scopeMount = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 12)), pack.gold);
  scopeMount.position.y = 1.28;
  const scopeAzimuthPivot = new THREE.Group();
  scopeAzimuthPivot.position.set(0, 1.4, 0);
  const scopeAltitudePivot = new THREE.Group();
  scopeAltitudePivot.rotation.x = 0.72;
  const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.09, 1.56, 16)), pack.gold);
  const eyepiece = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.068, 0.25, 10)), pack.copper);
  eyepiece.position.y = -0.82;
  const finderScope = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.028, 0.46, 8)), pack.copper);
  finderScope.position.set(0.14, 0.14, 0.06);
  const scopeLensMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8beeff, emissive: 0x3b82f6, emissiveIntensity: 0.78, roughness: 0.1 }));
  const scopeLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.12, 14)), scopeLensMat);
  scopeLens.rotation.x = -Math.PI / 2;
  scopeLens.position.y = 0.785;
  scopeAltitudePivot.add(barrel, eyepiece, finderScope, scopeLens);
  scopeAzimuthPivot.add(scopeAltitudePivot);
  const starMotes: THREE.Mesh[] = [];
  for (let sm = 0; sm < 4; sm++) {
    const mote = new THREE.Mesh(noteGeo, starMoteMat);
    mote.visible = false;
    scopeGroup.add(mote);
    starMotes.push(mote);
  }
  const loftLampLight = new THREE.PointLight(0x9fc2ff, 1.65, 12.0, 1.35);
  loftLampLight.position.set(0, 2.2, -8.5);
  scopeGroup.add(scopeMount, scopeAzimuthPivot);
  secondFloorCenterGallery.add(scopeGroup, loftLampLight);

  // --- 10C. NEW 2F ROOM: PAINTER'S ATELIER & GRAND CHEVAL MIRROR (x: -19..-7, z: -13..-0.2) ---
  const atelierRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.4, 2.4, 0.03, 28)), pastelPinkMat);
  atelierRug.scale.set(1.25, 1, 0.9);
  atelierRug.position.set(-13.0, 0.02, -6.6);
  secondFloorGroup.add(atelierRug);
  addWallPainting(secondFloorGroup, -18.78, 2.0, -9.2, Math.PI / 2, 1.6, 1.05, emeraldVelvetMat, 'sun', 'painting_atelier_sun');
  addWallSconce(secondFloorGroup, -13.0, 2.15, -12.78, 0);

  // Grand Full-Length Ornate Cheval Mirror ('admire_full_mirror' — opens interactive 3D Reflection!)
  const fullMirrorGroup = tagInteractable(new THREE.Group(), 'admire_full_mirror');
  fullMirrorGroup.position.set(-17.0, 0, -10.8);
  fullMirrorGroup.rotation.y = Math.PI / 4;
  // Base feet & upright posts
  addBox(fullMirrorGroup, 1.56, 0.14, 0.62, 0, 0.07, 0, walnutFloorMat);
  addBox(fullMirrorGroup, 0.1, 2.38, 0.12, -0.68, 1.24, 0, pack.gold);
  addBox(fullMirrorGroup, 0.1, 2.38, 0.12, 0.68, 1.24, 0, pack.gold);
  addBox(fullMirrorGroup, 1.46, 0.12, 0.14, 0, 2.44, 0, pack.gold);
  const fullMirrorGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.16, 2.04)), mirrorReflectMat);
  fullMirrorGlass.position.set(0, 1.32, 0.045);
  const fullMirrorBack = addBox(fullMirrorGroup, 1.24, 2.12, 0.06, 0, 1.32, 0, pack.timber);
  const fullMirrorCrown = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.42, 0.045, 8, 16, Math.PI)), pack.gold);
  fullMirrorCrown.position.set(0, 2.48, 0.03);
  const fullMirrorPedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.02, 0.04, 20)), softPlumMat);
  fullMirrorPedestal.position.set(0, 0.02, 0.9);
  fullMirrorGroup.add(fullMirrorGlass, fullMirrorBack, fullMirrorCrown, fullMirrorPedestal);
  secondFloorGroup.add(fullMirrorGroup);

  // Standing Artist's Easel & Palette Workbench ('paint_easel') with Dynamic Brush Strokes
  const easelGroup = tagInteractable(new THREE.Group(), 'paint_easel');
  easelGroup.position.set(-12.6, 0, -9.9);
  easelGroup.rotation.y = -0.35;
  addBox(easelGroup, 0.08, 2.25, 0.08, -0.36, 1.08, 0.1, pack.timber);
  addBox(easelGroup, 0.08, 2.25, 0.08, 0.36, 1.08, 0.1, pack.timber);
  addBox(easelGroup, 0.08, 2.15, 0.08, 0, 1.04, -0.52, pack.timber);
  addBox(easelGroup, 1.18, 1.42, 0.06, 0, 1.44, 0.16, creamCabinetMat);
  addBox(easelGroup, 1.02, 1.26, 0.07, 0, 1.44, 0.17, skyPaneMat);
  const easelArtSun = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.18, 12)), pack.gold);
  easelArtSun.position.set(-0.22, 1.72, 0.215);
  const easelArtHill = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.42, 14, 0, Math.PI)), leafMat);
  easelArtHill.position.set(0.12, 1.08, 0.218);
  const easelStroke1 = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.12, 10)), cherryPetalMat);
  easelStroke1.position.set(-0.26, 1.24, 0.222);
  const easelStroke2 = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.14, 10)), softPlumMat);
  easelStroke2.position.set(0.24, 1.62, 0.222);
  const easelStroke3 = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.1, 10)), pastelPinkMat);
  easelStroke3.position.set(0.02, 1.42, 0.224);
  const easelPaintMotes: THREE.Mesh[] = [];
  for (let ep = 0; ep < 3; ep++) {
    const epm = new THREE.Mesh(noteGeo, starMoteMat);
    epm.visible = false;
    easelGroup.add(epm);
    easelPaintMotes.push(epm);
  }
  easelGroup.add(easelArtSun, easelArtHill, easelStroke1, easelStroke2, easelStroke3);
  secondFloorGroup.add(easelGroup);

  // Curio & Paint Table (x = -9.5, z = -10.9) + Artist's Paint-Speckled Dropcloth & Palette
  const dropcloth = addBox(secondFloorGroup, 2.2, 0.014, 1.85, -12.6, 0.018, -9.8, sofaCreamMat, false, true);
  dropcloth.rotation.y = -0.22;
  addBox(secondFloorGroup, 1.65, 0.82, 0.96, -9.5, 0.41, -10.9, walnutFloorMat);
  const paintPalette = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.024, 14)), pack.timber);
  paintPalette.scale.set(1.25, 1, 0.85);
  paintPalette.position.set(-9.9, 0.84, -10.75);
  secondFloorGroup.add(paintPalette);
  for (let pc = 0; pc < 4; pc++) {
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 0.18, 8)), bookMats[pc]);
    pot.position.set(-9.5 + pc * 0.26, 0.91, -10.95);
    const dab = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 6, 5)), bookMats[pc]);
    dab.scale.set(1, 0.35, 1);
    dab.position.set(-10.04 + pc * 0.09, 0.86, -10.75 + (pc % 2) * 0.08);
    secondFloorGroup.add(pot, dab);
  }
  const brushJar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.07, 0.18, 10)), pack.copper);
  brushJar.position.set(-8.85, 0.91, -10.72);
  const brushStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 6)), pack.timber);
  brushStem.position.set(-8.83, 1.06, -10.72);
  brushStem.rotation.z = 0.18;
  const leanCanvas1 = addBox(secondFloorGroup, 0.06, 0.92, 0.72, -8.52, 0.46, -10.9, creamCabinetMat);
  leanCanvas1.rotation.z = 0.14;
  const leanCanvas2 = addBox(secondFloorGroup, 0.05, 0.74, 0.56, -8.42, 0.38, -10.72, pastelPinkMat);
  leanCanvas2.rotation.z = 0.18;
  secondFloorGroup.add(brushJar, brushStem);

  // Velvet Fainting Sofa ('lounge_atelier') + Standing Brass Reading Lamp
  const atelierLounge = tagInteractable(new THREE.Group(), 'lounge_atelier');
  atelierLounge.position.set(-15.5, 0, -2.8);
  addBox(atelierLounge, 2.2, 0.38, 1.02, 0, 0.25, 0, softPlumMat);
  addBox(atelierLounge, 0.35, 0.68, 1.04, -0.95, 0.56, 0, softPlumMat);
  addBox(atelierLounge, 2.2, 0.54, 0.24, 0, 0.56, -0.39, softPlumMat);
  const floorLampBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.05, 12)), pack.gold);
  floorLampBase.position.set(-1.55, 0.025, -0.2);
  const floorLampPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 1.65, 8)), pack.gold);
  floorLampPole.position.set(-1.55, 0.85, -0.2);
  const floorLampShade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.26, 0.28, 12)), sconceGlowMat);
  floorLampShade.position.set(-1.55, 1.72, -0.2);
  atelierLounge.add(floorLampBase, floorLampPole, floorLampShade);
  const atelierLight = new THREE.PointLight(0xffe6ba, 1.55, 12.0, 1.4);
  atelierLight.position.set(-13.5, 2.4, -6.5);
  secondFloorGroup.add(atelierLounge, atelierLight);

  // --- 10D. NEW 2F ROOM: MOONLIGHT TEA LOFT & CELESTIAL HARP SALON (x: +7..+19, z: -13..-0.2) ---
  const teaLoftRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.45, 2.45, 0.03, 28)), emeraldVelvetMat);
  teaLoftRug.scale.set(1.25, 1, 0.92);
  teaLoftRug.position.set(12.8, 0.02, -6.6);
  secondFloorGroup.add(teaLoftRug);
  addWallPainting(secondFloorGroup, 13.0, 2.1, -12.78, 0, 1.65, 1.05, softPlumMat, 'moon', 'painting_tealoft_moon');
  // Hinged 3-Panel Shoji Lattice Screen & 2 Hanging Chochin Paper Lanterns
  const shojiScreenG = new THREE.Group();
  shojiScreenG.position.set(11.6, 0, -10.55);
  for (let sp = 0; sp < 3; sp++) {
    const panel = new THREE.Group();
    panel.position.set((sp - 1) * 0.92, 0, (sp % 2) * 0.14);
    panel.rotation.y = sp === 0 ? 0.22 : sp === 2 ? -0.22 : 0;
    addBox(panel, 0.88, 1.95, 0.04, 0, 0.98, 0, walnutFloorMat);
    addBox(panel, 0.78, 1.78, 0.05, 0, 1.0, 0, shojiScreenMat);
    shojiScreenG.add(panel);
  }
  secondFloorGroup.add(shojiScreenG);
  for (const [lx, lz] of [[10.2, -9.2], [15.5, -3.5]]) {
    const lShade = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 12, 10)), sconceGlowMat);
    lShade.scale.set(1, 1.35, 1);
    lShade.position.set(lx, 2.38, lz);
    const lCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 10)), pack.copper);
    lCap.position.set(lx, 2.66, lz);
    secondFloorGroup.add(lShade, lCap);
  }

  // Matcha Ceremonial Tea Table ('drink_matcha') + Rising Matcha Steam Wisps
  const matchaGroup = tagInteractable(new THREE.Group(), 'drink_matcha');
  matchaGroup.position.set(12.8, 0, -6.6);
  addBox(matchaGroup, 2.1, 0.1, 1.45, 0, 0.34, 0, walnutFloorMat);
  for (const [mx, mz] of [[-0.85, -0.55], [0.85, -0.55], [-0.85, 0.55], [0.85, 0.55]]) {
    addBox(matchaGroup, 0.1, 0.32, 0.1, mx, 0.16, mz, pack.timber);
  }
  const matchaPot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), pack.copper);
  matchaPot.position.set(0, 0.5, 0);
  const teaCaddy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.15, 10)), walnutFloorMat);
  teaCaddy.position.set(0.45, 0.46, 0.28);
  const teaWhisk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.025, 0.12, 8)), creamCabinetMat);
  teaWhisk.position.set(-0.26, 0.45, 0.32);
  const matchaBowl1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.1, 12)), leafMat);
  matchaBowl1.position.set(-0.48, 0.44, 0.24);
  const matchaBowl2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.1, 12)), creamCabinetMat);
  matchaBowl2.position.set(0.48, 0.44, -0.24);
  const teaCushionS = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.14, 16)), pastelPinkMat);
  teaCushionS.position.set(0, 0.07, 1.25);
  const matchaSteams: THREE.Mesh[] = [];
  for (let ms = 0; ms < 3; ms++) {
    const mst = new THREE.Mesh(kSteamGeo, kettleSteamMat);
    mst.visible = false;
    matchaGroup.add(mst);
    matchaSteams.push(mst);
  }
  matchaGroup.add(matchaPot, teaCaddy, teaWhisk, matchaBowl1, matchaBowl2, teaCushionS);
  secondFloorGroup.add(matchaGroup);

  // Golden Celestial Concert Harp ('play_harp') + Velvet Harp Stool & Vibrating Strings
  const harpGroup = tagInteractable(new THREE.Group(), 'play_harp');
  harpGroup.position.set(16.7, 0, -9.5);
  harpGroup.rotation.y = 0.64;
  addBox(harpGroup, 0.48, 0.16, 0.82, 0, 0.08, 0, walnutFloorMat);
  const harpPillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 1.92, 10)), pack.gold);
  harpPillar.position.set(0, 1.04, 0.34);
  const harpBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.65, 0.22)), pack.timber);
  harpBody.position.set(0, 0.9, -0.22);
  harpBody.rotation.x = 0.32;
  const harpArch = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.42, 0.048, 8, 16, Math.PI)), pack.gold);
  harpArch.rotation.y = Math.PI / 2;
  harpArch.position.set(0, 1.75, 0.06);
  harpGroup.add(harpPillar, harpBody, harpArch);
  const harpStrings: THREE.Mesh[] = [];
  for (let hs = 0; hs < 6; hs++) {
    const str = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 1.1 + hs * 0.1, 4)), pack.gold);
    str.position.set(0, 1.08, -0.14 + hs * 0.085);
    harpGroup.add(str);
    harpStrings.push(str);
  }
  const harpNotes: THREE.Mesh[] = [];
  for (let hn = 0; hn < 3; hn++) {
    const hnm = new THREE.Mesh(noteGeo, starMoteMat);
    hnm.visible = false;
    harpGroup.add(hnm);
    harpNotes.push(hnm);
  }
  const harpStool = tagInteractable(new THREE.Group(), 'play_harp');
  harpStool.position.set(15.9, 0, -8.9);
  const hStoolTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.29, 0.09, 14)), pastelPinkMat);
  hStoolTop.position.y = 0.42;
  const hStoolBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.2, 0.38, 10)), walnutFloorMat);
  hStoolBase.position.y = 0.19;
  harpStool.add(hStoolTop, hStoolBase);
  const harpLight = new THREE.PointLight(0xbbe6ff, 1.55, 11.5, 1.4);
  harpLight.position.set(13.0, 2.35, -6.5);
  secondFloorGroup.add(harpGroup, harpStool, harpLight);

  // Moonview Daybed ('sit_tea_loft')
  const teaDaybed = tagInteractable(new THREE.Group(), 'sit_tea_loft');
  teaDaybed.position.set(9.8, 0, -3.2);
  addBox(teaDaybed, 1.35, 0.36, 1.35, 0, 0.18, 0, pack.timber);
  addBox(teaDaybed, 1.24, 0.14, 1.24, 0, 0.42, 0, softPlumMat);
  addBox(teaDaybed, 0.56, 0.08, 1.08, 0.24, 0.52, 0, pastelPinkMat);
  secondFloorGroup.add(teaDaybed);

  // === 11. DYNAMIC CUSTOM PLACED 3D FURNITURE (cottage.decorationsPlaced) ===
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
      const poufMat = trackDecoMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, map: fabricTex.map, bumpMap: fabricTex.bumpMap, bumpScale: 0.016 }));
      const base = new THREE.Mesh(trackDecoGeo(new THREE.SphereGeometry(0.28, 12, 8)), poufMat);
      base.scale.set(1.2, 0.56, 1.2);
      base.position.y = 0.15;
      const top = new THREE.Mesh(trackDecoGeo(new THREE.SphereGeometry(0.18, 10, 8)), pastelPinkMat);
      top.scale.set(1.2, 0.5, 1.2);
      top.position.y = 0.28;
      g.add(base, top);
    } else if (lower.includes('rug')) {
      const rMat = trackDecoMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, map: braidedTex.map, bumpMap: braidedTex.bumpMap, bumpScale: 0.022 }));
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
    } else if (lower.includes('tea') || lower.includes('pastry') || lower.includes('berry') || lower.includes('herb') || lower.includes('matcha') || lower.includes('cider')) {
      const ped = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.28, 0.22, 0.38, 10)), pack.timber);
      ped.position.y = 0.19;
      const tray = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.32, 0.28, 0.05, 12)), creamCabinetMat);
      tray.position.y = 0.4;
      const item = new THREE.Mesh(trackDecoGeo(new THREE.SphereGeometry(0.12, 10, 8)), lower.includes('tea') || lower.includes('matcha') ? pack.crystalCyan : lower.includes('herb') ? leafMat : pastelPinkMat);
      item.position.y = 0.52;
      g.add(ped, tray, item);
    } else if (lower.includes('bonsai') || lower.includes('fern') || lower.includes('bouquet')) {
      const pot = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.2, 0.15, 0.22, 10)), terraPotMat);
      pot.position.y = 0.11;
      const trunk = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.28, 6)), pack.timber);
      trunk.position.y = 0.3;
      const crown = new THREE.Mesh(trackDecoGeo(new THREE.SphereGeometry(0.24, 10, 8)), lower.includes('fern') ? leafMat : cherryPetalMat);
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
    } else if (lower.includes('mirror')) {
      const ped = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.14, 10)), pack.timber);
      ped.position.y = 0.07;
      const frame = new THREE.Mesh(trackDecoGeo(new THREE.TorusGeometry(0.28, 0.04, 8, 18)), pack.gold);
      frame.position.y = 0.56;
      const gl = new THREE.Mesh(trackDecoGeo(new THREE.CircleGeometry(0.26, 16)), mirrorReflectMat);
      gl.position.set(0, 0.56, 0.01);
      g.add(ped, frame, gl);
    } else if (lower.includes('globe') || lower.includes('mobile') || lower.includes('chime') || lower.includes('astrolabe') || lower.includes('planetarium')) {
      const base = new THREE.Mesh(trackDecoGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.36, 10)), pack.gold);
      base.position.y = 0.18;
      const orb = new THREE.Mesh(trackDecoGeo(new THREE.OctahedronGeometry(0.18, 1)), pack.crystalViolet);
      orb.position.y = 0.52;
      g.add(base, orb);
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
  let globeSpinVel = 0.85;
  let orrerySpinVel = 0.9;
  let iceboxDoorAngle = 0;
  let ovenDoorAngle = 0;
  let wardrobeDoorAngle = 0;
  let chinaDoorAngle = 0;
  let lastDecorThemeId = 'storybook';
  const activeKeys = new Set<string>();
  const homeLife = attachHouseHomeLife3D(root, secondFloorGroup, pack, trackGeo, trackMat, tagInteractable);
  const expansion = buildHouseExpansion3D(
    root,
    secondFloorGroup,
    cutawayWallGroup,
    pack,
    trackGeo,
    trackMat,
    tagInteractable,
    tagWalkable,
    addWallSegment,
    addDoorwayFrame,
    {
      oakFloor: oakFloorMat,
      walnutFloor: walnutFloorMat,
      spaTile: spaTileMat,
      flagstone: flagstoneMat,
      warmWall: warmWallMat,
      kitchenWall: kitchenWallMat,
      atelierWall: atelierWallMat,
      pastelPink: pastelPinkMat,
      emeraldVelvet: emeraldVelvetMat,
      creamCabinet: creamCabinetMat,
      leaf: leafMat,
      cherryPetal: cherryPetalMat,
      iron: ironMat,
    }
  );
  const carrySystem = buildHouseCarrySystem3D(root, pack, trackGeo, trackMat);

  return {
    group: root,
    setCutaway: (cutaway: boolean, playerLocalZ = 6.0, playerFloorY = 0) => {
      // Hide upper south enclosure walls & roof in 3rd-person diorama cutaway so camera sees right inside; show full front wall & door in 1st-person!
      cutawayWallGroup.visible = !cutaway;
      ceilingGroup.visible = !cutaway;
      // Show 2nd story in full splendor in 1st-person, when upstairs/climbing stairs, OR when standing in front Atrium / South Wing!
      // Only tuck away the north upper deck in diorama mode when Mochi walks directly underneath it (Bedroom / Study / Bath)!
      const underNorthSecondFloor = cutaway && playerFloorY < 1.25 && playerLocalZ < -0.5;
      secondFloorGroup.visible = !underNorthSecondFloor;
      secondFloorCenterGallery.visible = !underNorthSecondFloor;
    },
    getRaycastTargets: () => {
      allRaycastTargets.length = 0;
      const carryTargets = carrySystem.getRaycastTargets();
      for (let i = 0; i < carryTargets.length; i++) {
        allRaycastTargets.push(carryTargets[i]);
      }
      for (let i = 0; i < staticRaycastTargets.length; i++) {
        allRaycastTargets.push(staticRaycastTargets[i]);
      }
      for (const entry of placedMap.values()) {
        allRaycastTargets.push(entry.mesh);
      }
      return allRaycastTargets;
    },
    getRaycastRoot: () => root,
    getWalkableTargets: () => walkableTargets,
    update: (time, cottage, weatherId, aquariumFishList, poseState, liveEffects, daylightInfo, loreCtx) => {
      const nowMs = Date.now();
      const nextThemeId = cottage?.decorTheme || 'storybook';
      if (nextThemeId !== lastDecorThemeId) {
        lastDecorThemeId = nextThemeId;
        const th = HOUSE_DECOR_THEMES.find((t) => t.id === nextThemeId) || HOUSE_DECOR_THEMES[0];
        warmWallMat.color.setHex(th.warmWall);
        kitchenWallMat.color.setHex(th.kitchenWall);
        diningWallMat.color.setHex(th.diningWall);
        bedroomWallMat.color.setHex(th.bedroomWall);
        studyWallMat.color.setHex(th.studyWall);
        bathWallMat.color.setHex(th.bathWall);
        atelierWallMat.color.setHex(th.atelierWall);
        teaLoftWallMat.color.setHex(th.teaLoftWall);
        oakFloorMat.color.setHex(th.oakFloor);
        walnutFloorMat.color.setHex(th.walnutFloor);
        lavenderFloorMat.color.setHex(th.lavenderFloor);
        wainscotMat.color.setHex(th.wainscot);
        stairRunnerMat.color.setHex(th.stairRunner);
        sofaCreamMat.color.setHex(th.sofa);
        pastelPinkMat.color.setHex(th.pastelAccent);
        velvetCrimsonMat.color.setHex(th.crimsonVelvet);
      }
      const sunsetFactor = daylightInfo?.sunsetFactor ?? 0;
      const nightFactor = daylightInfo?.nightFactor ?? 0;
      const fireplaceLit = cottage ? cottage.fireplaceLit !== false : true;
      const lampOn = cottage ? cottage.lampOn !== false : true;
      const tubFilled = cottage ? cottage.tubFilled !== false : true;
      const bubbleBath = cottage ? cottage.bubbleBath !== false : true;
      const incenseLit = cottage ? cottage.incenseLit !== false : true;
      const ovenWarm = Boolean(cottage?.ovenWarm);

      const iceboxOpen = Boolean(liveEffects && liveEffects.iceboxOpenUntil > nowMs) || poseState?.mode === 'icebox';
      const kettleSteamingFast = Boolean(liveEffects && liveEffects.kettleSteamUntil > nowMs) || poseState?.mode === 'brew';
      const ovenBaking = Boolean(liveEffects && liveEffects.ovenBakeUntil > nowMs) || ovenWarm || poseState?.mode === 'cook';
      const mirrorSplashing = Boolean(liveEffects && liveEffects.mirrorSplashUntil > nowMs);
      const aquariumFed = Boolean(liveEffects && liveEffects.aquariumFeedUntil > nowMs) || poseState?.mode === 'feed_fish';
      const wateringNow = Boolean(liveEffects && liveEffects.wateringCanUntil > nowMs) || poseState?.mode === 'water';
      const wardrobeOpen = Boolean(liveEffects && (liveEffects.wardrobeOpenUntil || 0) > nowMs) || poseState?.mode === 'wardrobe';
      const chinaOpen = Boolean(liveEffects && (liveEffects.chinaOpenUntil || 0) > nowMs) || poseState?.mode === 'china';
      const pantryBounce = Boolean(liveEffects && (liveEffects.pantryBounceUntil || 0) > nowMs) || poseState?.mode === 'pantry';
      const globeFast = Boolean(liveEffects && (liveEffects.globeSpinUntil || 0) > nowMs) || poseState?.mode === 'spin_globe';
      const orreryFast = Boolean(liveEffects && (liveEffects.orrerySpinUntil || 0) > nowMs) || poseState?.mode === 'orrery';
      const birdbathRippling = Boolean(liveEffects && (liveEffects.birdbathRippleUntil || 0) > nowMs) || poseState?.mode === 'birdbath';
      const clockChiming = Boolean(liveEffects && (liveEffects.clockChimeUntil || 0) > nowMs) || poseState?.mode === 'clock';
      const fireplacePoking = Boolean(liveEffects && (liveEffects.fireplacePokeUntil || 0) > nowMs) || poseState?.mode === 'tend_fire';
      const scrollCrafting = Boolean(liveEffects && (liveEffects.scrollCraftUntil || 0) > nowMs) || (poseState?.mode === 'write' && poseState.spotId === 'craft_scroll');
      const easelPainting = Boolean(liveEffects && (liveEffects.easelPaintUntil || 0) > nowMs) || poseState?.mode === 'paint';
      const harpPlaying = Boolean(liveEffects && (liveEffects.harpPlayUntil || 0) > nowMs) || poseState?.mode === 'harp';
      const feastActive = Boolean(liveEffects && (liveEffects.feastToastUntil || 0) > nowMs) || poseState?.mode === 'feast';
      const matchaActive = Boolean(liveEffects && (liveEffects.matchaSipUntil || 0) > nowMs) || poseState?.mode === 'tea';
      const pianoPlaying = poseState?.mode === 'piano';
      const musicPlaying = Boolean(liveEffects && liveEffects.musicNotesUntil > nowMs) || pianoPlaying || harpPlaying || poseState?.mode === 'wind_box';
      const stargazingNow = poseState?.mode === 'stargaze' || Boolean(liveEffects && liveEffects.telescopeGazeUntil > nowMs);

      // Dynamic Day / Golden Hour / Starlit Night Windows, Sunbeams, Shoji & Sconces
      const eveningGlow = Math.min(1, nightFactor * 1.1 + sunsetFactor * 0.7);
      sconceGlowMat.emissiveIntensity = 0.62 + eveningGlow * 0.85 + Math.sin(time * 3.1) * 0.06;
      shojiScreenMat.emissiveIntensity = 0.14 + eveningGlow * 0.24;
      moonSkyMat.emissiveIntensity = 0.42 + eveningGlow * 0.65;
      sunbeamMat.opacity = Math.max(0.012, (0.062 - nightFactor * 0.048) + sunsetFactor * 0.015);
      if (nightFactor > 0.25 || weatherId === 'stardust' || weatherId === 'aurora') {
        skyPaneMat.color.setHex(0x28356b);
        skyPaneMat.emissive.setHex(weatherId === 'aurora' ? 0x2f7d8c : 0x3b488f);
        skyPaneMat.emissiveIntensity = 0.55;
      } else if (sunsetFactor > 0.15) {
        skyPaneMat.color.setHex(0xffb48a);
        skyPaneMat.emissive.setHex(0xe87a5e);
        skyPaneMat.emissiveIntensity = 0.52;
      } else if (weatherId === 'drizzle') {
        skyPaneMat.color.setHex(0x6b8aa8);
        skyPaneMat.emissive.setHex(0x3a5a7a);
        skyPaneMat.emissiveIntensity = 0.35;
      } else {
        skyPaneMat.color.setHex(0x89cff9);
        skyPaneMat.emissive.setHex(0x4796dc);
        skyPaneMat.emissiveIntensity = 0.42;
      }

      // Gentle Ambient Home & Courtyard Life: Courtyard Trees, Pond Ripples, Candles, Mobile, Curtains & Planters
      for (let ct = 0; ct < courtyardTrees.length; ct++) {
        courtyardTrees[ct].rotation.z = Math.sin(time * 0.7 + ct * 1.4) * 0.025;
      }
      for (let pr = 0; pr < pondRipples.length; pr++) {
        const rph = (time * 0.35 + pr * 0.5) % 1;
        pondRipples[pr].scale.setScalar(0.55 + rph * 1.35);
      }
      for (let mc = 0; mc < mantelCandleFlames.length; mc++) {
        mantelCandleFlames[mc].scale.setScalar(0.88 + Math.sin(time * 7.8 + mc * 1.9) * 0.18);
      }
      if (observatoryMobile) {
        observatoryMobile.rotation.y += 0.008;
      }
      for (let sc = 0; sc < swayCurtains.length; sc++) {
        swayCurtains[sc].rotation.z = Math.sin(time * 1.15 + sc * 1.4) * 0.032;
      }
      for (let hp = 0; hp < hangingPlants.length; hp++) {
        hangingPlants[hp].rotation.z = Math.sin(time * 0.95 + hp * 1.7) * 0.045;
        hangingPlants[hp].rotation.x = Math.cos(time * 0.8 + hp * 1.3) * 0.025;
      }
      for (let dm = 0; dm < atriumDustMotes.length; dm++) {
        const m = atriumDustMotes[dm];
        const baseX = -4.0 + (dm % 5) * 2.1;
        const baseZ = 2.2 + Math.floor(dm / 5) * 2.4;
        m.position.set(
          baseX + Math.sin(time * 0.45 + dm * 1.3) * 0.38,
          1.05 + (dm % 3) * 0.65 + Math.cos(time * 0.58 + dm) * 0.24,
          baseZ + Math.cos(time * 0.38 + dm * 0.9) * 0.32
        );
        m.scale.setScalar(0.75 + Math.sin(time * 2.2 + dm) * 0.25);
      }
      // Cocoa steam is animated by the grabbable cocoa_mug inside houseCarry3D
      for (let pk = 0; pk < hangingPans.length; pk++) {
        hangingPans[pk].rotation.z = Math.sin(time * 1.4 + pk * 2.1) * 0.035;
      }
      for (let ff = 0; ff < jarFireflies.length; ff++) {
        const jf = jarFireflies[ff];
        const ang = time * (1.8 + ff * 0.5) + ff * 2.1;
        jf.position.set(
          0.3 + Math.cos(ang) * 0.048,
          0.84 + Math.sin(time * 2.6 + ff * 1.7) * 0.055,
          0.24 + Math.sin(ang) * 0.048
        );
        jf.scale.setScalar((0.75 + eveningGlow * 0.5) + Math.sin(time * 5 + ff) * 0.25);
      }
      for (let b = 0; b < butterflies.length; b++) {
        const bf = butterflies[b];
        const bt = time * bf.speed + bf.phase;
        const nx = bf.cx + Math.sin(bt) * 1.35;
        const ny = bf.cy + Math.sin(bt * 2.1) * 0.34;
        const nz = bf.cz + Math.sin(bt * 2.0) * 0.95;
        const vx = Math.cos(bt) * 1.35;
        const vz = Math.cos(bt * 2.0) * 1.9;
        bf.group.position.set(nx, ny, nz);
        bf.group.rotation.y = Math.atan2(vx, vz);
        const flap = Math.sin(time * 13.5 + bf.phase) * 0.85;
        bf.wingL.rotation.y = flap;
        bf.wingR.rotation.y = -flap;
      }

      flameGroup.visible = fireplaceLit;
      hearthLight.visible = fireplaceLit;
      emberBed.visible = fireplaceLit;
      if (fireplaceLit) {
        const stokeBoost = fireplacePoking ? 1.32 : 1.0;
        const flameWave = (0.96 + Math.sin(time * (fireplacePoking ? 11.2 : 5.4)) * 0.09 + Math.cos(time * 8.1) * 0.04) * stokeBoost;
        flameGroup.scale.set(fireplacePoking ? 1.18 : 1, flameWave, fireplacePoking ? 1.18 : 1);
        hearthLight.intensity = (fireplacePoking ? 3.2 : 2.35 + eveningGlow * 0.45) + Math.sin(time * 2.6) * 0.1;
      }
      for (let sp = 0; sp < hearthSparks.length; sp++) {
        const hs = hearthSparks[sp];
        hs.visible = fireplaceLit;
        if (fireplaceLit) {
          const ph = (time * (fireplacePoking ? 1.85 : 0.8) + sp * 0.25) % 1;
          hs.position.set(0.68 + Math.sin(time * 3 + sp) * (fireplacePoking ? 0.14 : 0.05), 0.44 + ph * (fireplacePoking ? 1.25 : 0.72), (sp - 1.5) * 0.15);
          hs.scale.setScalar((fireplacePoking ? 0.85 : 0.5) + (1 - ph) * 0.7);
        }
      }
      clockHand.rotation.x = time * (clockChiming ? 5.2 : 0.2);
      clockPendulum.rotation.x = Math.sin(time * (clockChiming ? 7.5 : 3.2)) * (clockChiming ? 0.42 : 0.24);

      if (musicPlaying) {
        spinRotorBoost = Math.max(spinRotorBoost, 0.75);
      }
      musicBoxRotor.rotation.y += 0.025 + spinRotorBoost * 0.08;
      spinRotorBoost = Math.max(0, spinRotorBoost - 0.008);
      for (let wk = 0; wk < pianoWhiteKeys.length; wk++) {
        const km = pianoWhiteKeys[wk];
        if (pianoPlaying || musicPlaying) {
          const keyPress = Math.max(0, Math.sin(time * 11.5 - wk * 0.85));
          km.position.y = 0.82 - keyPress * 0.026;
        } else {
          km.position.y = 0.82;
        }
      }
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
        pnm.visible = pianoPlaying || musicPlaying;
        if (pnm.visible) {
          const ph = (time * 0.65 + mn * 0.25) % 1;
          pnm.position.set((mn - 1.5) * 0.28, 1.15 + ph * 0.8, 0.2);
          pnm.rotation.y = time * 2.2 + mn;
        }
      }

      if (nightFactor > 0.25 || weatherId === 'stardust' || weatherId === 'aurora') {
        weatherWinMat.color.setHex(0x1f2857);
        weatherWinMat.emissive.setHex(weatherId === 'aurora' ? 0x2c788a : 0x3a488f);
      } else if (sunsetFactor > 0.15) {
        weatherWinMat.color.setHex(0xffab82);
        weatherWinMat.emissive.setHex(0xd96852);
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

      // Pantry spice jars bounce playfully when checked
      for (let j = 0; j < pantryJars.length; j++) {
        const jar = pantryJars[j];
        jar.position.y = pantryBounce ? 2.04 + Math.abs(Math.sin(time * 9.5 + j * 0.9)) * 0.14 : 2.04;
        jar.rotation.y = pantryBounce ? Math.sin(time * 6 + j) * 0.35 : 0;
      }

      // Oven door hinges open & Muffin tray slides out when baking
      const targetOvenAngle = poseState?.mode === 'cook' ? 0.85 : ovenBaking ? 0.22 : 0;
      ovenDoorAngle += (targetOvenAngle - ovenDoorAngle) * 0.14;
      ovenDoorPivot.rotation.x = ovenDoorAngle;
      ovenMuffinTray.position.z = 0.6 + ovenDoorAngle * 0.34;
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

      // Banquet Feast candles & rising roast steam + China Hutch hinged glass doors
      for (let cf = 0; cf < feastCandleFlames.length; cf++) {
        feastCandleFlames[cf].scale.setScalar((feastActive ? 1.35 : 0.95) + Math.sin(time * 7.2 + cf) * 0.14);
      }
      for (let fs = 0; fs < feastSteams.length; fs++) {
        const fsp = feastSteams[fs];
        fsp.visible = feastActive;
        if (feastActive) {
          const ph = (time * 0.7 + fs * 0.33) % 1;
          fsp.position.set(-0.52 + Math.sin(time * 2.5 + fs) * 0.08, 1.08 + ph * 0.65, 0.35);
          fsp.scale.setScalar(0.45 + Math.sin(ph * Math.PI) * 0.55);
        }
      }
      const targetChinaAngle = chinaOpen ? 1.15 : 0;
      chinaDoorAngle += (targetChinaAngle - chinaDoorAngle) * 0.14;
      chinaDoorL.rotation.y = chinaDoorAngle;
      chinaDoorR.rotation.y = -chinaDoorAngle;
      for (let cu = 0; cu < chinaUrns.length; cu++) {
        chinaUrns[cu].position.y = 1.48 + (chinaOpen ? Math.abs(Math.sin(time * 3.8 + cu)) * 0.05 : 0);
      }

      // Wardrobe double doors hinge wide open when inspecting outfits
      const targetWardrobeAngle = wardrobeOpen ? 1.32 : 0;
      wardrobeDoorAngle += (targetWardrobeAngle - wardrobeDoorAngle) * 0.14;
      wardrobeDoorL.rotation.y = -wardrobeDoorAngle;
      wardrobeDoorR.rotation.y = wardrobeDoorAngle;

      bedroomLampLight.visible = lampOn;
      lampShadeMat.emissiveIntensity = lampOn ? 0.92 : 0.04;
      lampShadeMat.color.setHex(lampOn ? 0xffe488 : 0x9ca3af);
      const isSleepingInBed = poseState?.mode === 'sleep';
      for (let m = 0; m < sleepMotes.length; m++) {
        const sm = sleepMotes[m];
        sm.visible = isSleepingInBed;
        if (isSleepingInBed) {
          const ph = (time * 0.36 + m * 0.25) % 1;
          sm.position.set(-13.0 + Math.sin(time * 1.4 + m * 1.6) * 0.24, 1.3 + ph * 0.95, -9.8 + Math.cos(time * 1.1 + m) * 0.14);
          sm.rotation.y = time * 1.5 + m;
          sm.scale.setScalar(0.55 + Math.sin(ph * Math.PI) * 0.55);
        }
      }

      // Bookshelf pulled tome + Scroll calligraphy sparks + High-speed Armillary Globe & Solar Orrery spin
      if (pulledShelfBook) {
        const readingShelf = poseState?.spotId === 'read_book';
        pulledShelfBook.position.z = readingShelf ? 0.36 + Math.sin(time * 2.5) * 0.04 : 0.12;
        pulledShelfBook.position.y = 1.28 + 0.22 + (readingShelf ? Math.sin(time * 3.1) * 0.05 : 0);
      }
      for (let sm = 0; sm < scrollInkMotes.length; sm++) {
        const im = scrollInkMotes[sm];
        im.visible = scrollCrafting;
        if (scrollCrafting) {
          const ph = (time * 0.9 + sm * 0.33) % 1;
          im.position.set(-0.1 + Math.sin(time * 4 + sm) * 0.18, 0.86 + ph * 0.45, Math.cos(time * 3 + sm) * 0.18);
          im.scale.setScalar(0.55 + Math.sin(ph * Math.PI) * 0.5);
        }
      }

      globeSpinVel += ((globeFast ? 7.8 : 0.85) - globeSpinVel) * 0.08;
      globeRing.rotation.y += globeSpinVel * 0.016;
      globeOrb.rotation.y += globeSpinVel * 0.012;
      globeRing.rotation.z = Math.sin(time * 0.5) * 0.28 + (globeFast ? Math.sin(time * 4.5) * 0.2 : 0);

      orrerySpinVel += ((orreryFast ? 6.8 : 0.9) - orrerySpinVel) * 0.08;
      orreryOrbit.rotation.y += orrerySpinVel * 0.016;
      if (liveEffects?.telescopeAzimuth !== undefined && liveEffects?.telescopeAltitude !== undefined) {
        const azRad = THREE.MathUtils.degToRad(liveEffects.telescopeAzimuth);
        const altRad = THREE.MathUtils.degToRad(Math.max(10, Math.min(82, liveEffects.telescopeAltitude)));
        scopeAzimuthPivot.rotation.y += (Math.PI - azRad - scopeAzimuthPivot.rotation.y) * 0.16;
        scopeAltitudePivot.rotation.x += (Math.PI * 0.5 - altRad - scopeAltitudePivot.rotation.x) * 0.16;
      } else {
        scopeAzimuthPivot.rotation.y = 2.48 + (stargazingNow ? Math.sin(time * 0.9) * 0.09 : 0);
        scopeAltitudePivot.rotation.x = 0.64;
      }
      scopeLensMat.emissiveIntensity = stargazingNow ? 1.3 + Math.sin(time * 4.2) * 0.25 : 0.6;
      for (let sm = 0; sm < starMotes.length; sm++) {
        const mote = starMotes[sm];
        mote.visible = stargazingNow || sm < 2;
        if (mote.visible) {
          const ang = time * (stargazingNow ? 1.8 : 0.65) + sm * 1.57;
          const rad = stargazingNow ? 0.42 : 0.26;
          mote.position.set(Math.cos(ang) * rad, (stargazingNow ? 1.72 : 1.58) + Math.sin(time * 2.2 + sm) * 0.16, Math.sin(ang) * rad);
          mote.rotation.y = time * 3 + sm;
          mote.scale.setScalar((stargazingNow ? 0.78 : 0.42) + Math.sin(time * 4 + sm) * 0.2);
        }
      }

      // Easel Painter progression & sparkling strokes + Celestial Harp vibrating strings + Matcha wisps
      const strokePhase = ((liveEffects?.easelStrokeCount || 0) % 4);
      easelStroke1.visible = easelPainting || strokePhase >= 1;
      easelStroke2.visible = easelPainting || strokePhase >= 2;
      easelStroke3.visible = easelPainting || strokePhase >= 3;
      if (easelPainting) {
        const dabPulse = 1 + Math.sin(time * 6.5) * 0.18;
        easelStroke1.scale.setScalar(dabPulse);
        easelStroke2.scale.setScalar(1 + Math.cos(time * 5.8) * 0.18);
      } else {
        easelStroke1.scale.setScalar(1);
        easelStroke2.scale.setScalar(1);
      }
      for (let ep = 0; ep < easelPaintMotes.length; ep++) {
        const epm = easelPaintMotes[ep];
        epm.visible = easelPainting;
        if (easelPainting) {
          const ph = (time * 0.8 + ep * 0.33) % 1;
          epm.position.set(-0.35 + Math.sin(time * 4.2 + ep) * 0.35, 1.15 + ph * 0.72, 0.34);
          epm.scale.setScalar(0.6 + Math.sin(ph * Math.PI) * 0.5);
        }
      }

      for (let hs = 0; hs < harpStrings.length; hs++) {
        const str = harpStrings[hs];
        str.position.x = harpPlaying ? Math.sin(time * (18 + hs * 3) + hs) * 0.016 : 0;
        str.scale.x = harpPlaying ? 1.3 : 1;
      }
      for (let hn = 0; hn < harpNotes.length; hn++) {
        const hnm = harpNotes[hn];
        hnm.visible = harpPlaying;
        if (harpPlaying) {
          const ph = (time * 0.75 + hn * 0.33) % 1;
          hnm.position.set(Math.sin(time * 3 + hn) * 0.22, 1.2 + ph * 0.85, 0.15 * hn);
          hnm.rotation.y = time * 3 + hn;
          hnm.scale.setScalar(0.65 + Math.sin(ph * Math.PI) * 0.55);
        }
      }
      for (let ms = 0; ms < matchaSteams.length; ms++) {
        const mst = matchaSteams[ms];
        mst.visible = matchaActive || ms < 2;
        if (mst.visible) {
          const rate = matchaActive ? 0.65 : 0.28;
          const ph = (time * rate + ms * 0.33) % 1;
          mst.position.set((matchaActive ? -0.48 : 0.0) + Math.sin(time * 2.2 + ms) * 0.05, 0.54 + ph * (matchaActive ? 0.65 : 0.42), matchaActive ? 0.24 : 0.0);
          mst.scale.setScalar((matchaActive ? 0.45 : 0.3) + Math.sin(ph * Math.PI) * 0.42);
        }
      }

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
          if (wateringNow || poseState?.mode === 'plant') {
            const growBounce = 1 + Math.abs(Math.sin(time * 6 + i)) * 0.18;
            slot.sprout.scale.setScalar(growBounce);
            slot.leafCrown.scale.setScalar(growBounce);
          } else {
            slot.sprout.scale.setScalar(1);
            slot.leafCrown.scale.setScalar(1);
          }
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
        canGroup.position.set(23.2 + Math.sin(time * 2.5) * 1.55, 1.52, -10.6);
        canGroup.rotation.z = 0.48;
      } else {
        canGroup.position.set(25.8, 0.94, -11.0);
        canGroup.rotation.z = 0;
      }
      for (let wd = 0; wd < wateringDrops.length; wd++) {
        const dm = wateringDrops[wd];
        dm.visible = wateringNow;
        if (wateringNow) {
          const ph = (time * 1.9 + wd * 0.16) % 1;
          dm.position.set(canGroup.position.x - 0.36 + (wd % 2) * 0.08, 1.42 - ph * 0.44, -10.95 + ((wd % 3) - 1) * 0.06);
        }
      }

      // Birdbath concentric expanding ripples & crystal droplets
      bbRipple1.visible = birdbathRippling;
      bbRipple2.visible = birdbathRippling;
      if (birdbathRippling) {
        const rp1 = (time * 1.4) % 1;
        const rp2 = (time * 1.4 + 0.5) % 1;
        bbRipple1.scale.setScalar(0.5 + rp1 * 1.45);
        bbRipple2.scale.setScalar(0.5 + rp2 * 1.25);
      }
      for (let bs = 0; bs < bbSplashes.length; bs++) {
        const bsp = bbSplashes[bs];
        bsp.visible = birdbathRippling;
        if (birdbathRippling) {
          const ph = (time * 1.9 + bs * 0.25) % 1;
          const ang = bs * (Math.PI / 2) + time * 1.6;
          bsp.position.set(Math.cos(ang) * ph * 0.36, 1.04 + Math.sin(ph * Math.PI) * 0.32, Math.sin(ang) * ph * 0.36);
        }
      }

      faucetStream.visible = mirrorSplashing;
      for (let ms = 0; ms < mirrorSparkles.length; ms++) {
        const msp = mirrorSparkles[ms];
        msp.visible = mirrorSplashing;
        if (mirrorSplashing) {
          const ang = time * 3.0 + ms * 1.57;
          msp.position.set(Math.cos(ang) * 0.44, 1.66 + Math.sin(ang) * 0.32, -0.25);
          msp.scale.setScalar(0.65 + Math.sin(time * 6 + ms) * 0.35);
        }
      }
      incenseEmber.visible = incenseLit;
      for (let iw = 0; iw < incenseWisps.length; iw++) {
        const wm = incenseWisps[iw];
        wm.visible = incenseLit;
        if (incenseLit) {
          const ph = (time * 0.35 + iw * 0.25) % 1;
          wm.position.set(Math.sin(time * 2.2 + iw) * 0.08, 0.98 + ph * 0.85, Math.cos(time * 1.7 + iw) * 0.06);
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
          bm.position.set(Math.cos(ang) * rad * 1.18, 0.75 + (isBathing ? 0.03 : 0) + Math.sin(time * 2.8 + b) * 0.025, Math.sin(ang) * rad * 0.88);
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
          afm.position.set(-0.08 + Math.sin(time * 3 + af) * 0.12, 2.1 - ph * 1.2, (af - 2) * 0.5);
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
            travel * 1.35
          );
          fm.rotation.y = Math.cos(phase) >= 0 ? 0 : Math.PI;
        }
      }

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
          entry = { key: deco.id, mesh: model, baseY: 0.03, lastTrigger: deco.lastInteractedAt || 0 };
          placedMap.set(deco.id, entry);
        }
        const room = (deco.room || 'living') as HouseRoomId;
        const pos = mapRoomPercentToHouseWorld(room, deco.x, deco.y);
        const ageMs = deco.lastInteractedAt ? nowMs - deco.lastInteractedAt : 99999;
        const bounce = ageMs < 1400 ? Math.abs(Math.sin((ageMs / 1000) * Math.PI * 3)) * 0.24 : 0;
        entry.mesh.position.set(pos.x, pos.y + bounce, pos.z);
        entry.mesh.rotation.y = ageMs < 1400 ? Math.sin((ageMs / 1000) * Math.PI * 2) * 0.25 : 0;
      }
      for (const [k, entry] of placedMap.entries()) {
        if (!activeKeys.has(k)) {
          decoGroup.remove(entry.mesh);
          placedMap.delete(k);
        }
      }
      homeLife.update(time, nowMs, eveningGlow, loreCtx);
      expansion.update(
        time,
        nowMs,
        Boolean(cottage?.vinylPlaying),
        liveEffects?.laundryBubblesUntil || 0,
        Boolean(cottage?.atticChestOpen),
        liveEffects?.grillHotUntil || 0,
        liveEffects?.laundryFlutterUntil || 0,
        liveEffects?.trophySpinUntil || 0,
        !cottage?.lampsOff?.lounge_lamp,
        cottage?.fountainActive !== false
      );
      carrySystem.update(
        time,
        nowMs,
        cottage?.houseItemPositions,
        cottage?.carriedItem,
        loreCtx?.playerLocalX ?? 0,
        loreCtx?.playerLocalZ ?? 6,
        loreCtx?.playerFloorY ?? 0,
        loreCtx?.playerYaw ?? 0,
        liveEffects?.carryUseUntil || 0
      );
    },
    dispose: () => {
      homeLife.dispose();
      expansion.dispose();
      carrySystem.dispose();
      for (const g of decoLocalGeos) g.dispose();
      for (const m of decoLocalMats) m.dispose();
      for (const t of artLocalTextures) t.dispose();
      placedMap.clear();
    },
  };
}
