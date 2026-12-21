import { HouseRoomId } from './engine';
import type { HouseInteractionAction } from './houseInterior3D';

const HOUSE_LOFT_ELEVATION = 3.55;

export type HouseInspectCategory =
  | 'art'
  | 'lore'
  | 'object'
  | 'furniture'
  | 'light'
  | 'plant'
  | 'window';

export interface HouseInspectEntry {
  id: string;
  title: string;
  subtitle: string;
  room: HouseRoomId;
  category: HouseInspectCategory;
  icon: string;
  /** Local house coordinates of the focal center of the 3D object/artwork. */
  localX: number;
  localY: number;
  localZ: number;
  floorY: number;
  /** Outward facing unit normal (used to position camera straight-on in front of wall art & boards). */
  normalX: number;
  normalZ: number;
  /** Camera distance from target center. */
  dist: number;
  minDist: number;
  maxDist: number;
  /** If true, allows full 360° orbit; otherwise clamps to a comfortable viewing arc facing the artwork. */
  orbit: boolean;
  /** Optional vertical camera lift above target center (looks slightly down on tables/pets). */
  elevOffset?: number;
  /** Optional interactive action triggered from the inspection bar. */
  action?: HouseInteractionAction;
  actionLabel?: string;
  actionIcon?: string;
  /** Optional toggleable light key (lamps/sconces). */
  lightKey?: string;
  /** Optional grabbable 3D carry item ID. */
  carryId?: string;
  /** Optional interactive expansion prop effect. */
  propEffect?: 'flutter_laundry' | 'toggle_fountain' | 'spin_trophy' | 'toggle_lamp';
  /** Short, cozy description of what the player sees. */
  story: string;
  /** Include in Prev/Next gallery browsing strip. */
  inGallery?: boolean;
}

export const HOUSE_INSPECT_GALLERY: HouseInspectEntry[] = [
  // === DYNAMIC MOCHI PORTRAITS & LORE BOARDS (face-on 3D canvas inspection!) ===
  {
    id: 'portrait_royal',
    title: 'Royal Hearth Portrait',
    subtitle: 'Living Atrium · Hand-Painted Oil',
    room: 'living',
    category: 'art',
    icon: '🖼️',
    localX: -6.58,
    localY: 2.74,
    localZ: 4.4,
    floorY: 0,
    normalX: 1,
    normalZ: 0,
    dist: 2.15,
    minDist: 1.05,
    maxDist: 3.6,
    orbit: false,
    action: 'admire_portrait',
    actionLabel: 'Admire Portrait',
    actionIcon: '✨',
    story: 'Painted in warm hearthlight and gilded leaf—every change to your outfit, hair, or wings updates this canvas automatically.',
    inGallery: true,
  },
  {
    id: 'portrait_keepsake',
    title: 'Keepsake Bedroom Portrait',
    subtitle: 'Bedroom Suite · Oval Gold Frame',
    room: 'bedroom',
    category: 'art',
    icon: '🖼️',
    localX: -13.0,
    localY: 2.28,
    localZ: -12.76,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.95,
    minDist: 0.95,
    maxDist: 3.2,
    orbit: false,
    action: 'admire_portrait',
    actionLabel: 'Admire Portrait',
    actionIcon: '✨',
    story: 'A soft bedside portrait painted on the night you first moved into Mochi Manor.',
    inGallery: true,
  },
  {
    id: 'portrait_atelier',
    title: 'Skyward Atelier Portrait',
    subtitle: '2F Atelier · Timber Frame',
    room: 'atelier',
    category: 'art',
    icon: '🖼️',
    localX: -15.4,
    localY: 2.08 + HOUSE_LOFT_ELEVATION,
    localZ: -12.76,
    floorY: HOUSE_LOFT_ELEVATION,
    normalX: 0,
    normalZ: 1,
    dist: 2.0,
    minDist: 0.95,
    maxDist: 3.2,
    orbit: false,
    action: 'admire_portrait',
    actionLabel: 'Admire Portrait',
    actionIcon: '✨',
    story: 'A bright sunlit study of your skybound self, hung above the painter’s easel.',
    inGallery: true,
  },
  {
    id: 'memory_board',
    title: 'Memory Corkboard & Polaroids',
    subtitle: 'Living Atrium · Pinned Keepsakes',
    room: 'living',
    category: 'lore',
    icon: '📌',
    localX: -6.82,
    localY: 1.9,
    localZ: 1.72,
    floorY: 0,
    normalX: 1,
    normalZ: 0,
    dist: 1.9,
    minDist: 0.85,
    maxDist: 3.0,
    orbit: false,
    action: 'read_memory_board',
    actionLabel: 'Read Notes',
    actionIcon: '💌',
    story: 'Polaroids from the blossom festivals, pressed clover, ticket stubs, and handwritten reminders pinned with brass tacks.',
    inGallery: true,
  },
  {
    id: 'adventure_map',
    title: 'Archipelago Sea & Sky Map',
    subtitle: 'Study & Library · Cartographer’s Plate',
    room: 'study',
    category: 'lore',
    icon: '🗺️',
    localX: -6.82,
    localY: 1.96,
    localZ: -2.55,
    floorY: 0,
    normalX: 1,
    normalZ: 0,
    dist: 2.05,
    minDist: 0.85,
    maxDist: 3.3,
    orbit: false,
    action: 'read_adventure_map',
    actionLabel: 'Trace Routes',
    actionIcon: '🧭',
    story: 'A hand-inked chart tracing the floating sky bridges, sunlit islands, and compass routes across the archipelago.',
    inGallery: true,
  },
  {
    id: 'recipe_chalkboard',
    title: 'Kitchen Recipe Chalkboard',
    subtitle: 'Kitchen & Nook · Daily Specials',
    room: 'kitchen',
    category: 'lore',
    icon: '📋',
    localX: -9.15,
    localY: 2.1,
    localZ: 0.22,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.8,
    minDist: 0.85,
    maxDist: 2.9,
    orbit: false,
    action: 'bake_muffin',
    actionLabel: 'Bake Recipe',
    actionIcon: '🍳',
    story: 'Chalk-dusted notes for honeyberry muffins, spiced cocoa, and warm miso broth simmering on the hearth.',
    inGallery: true,
  },
  {
    id: 'dining_still_life',
    title: 'Orchard Harvest Still-Life',
    subtitle: 'Dining Hall · Gilded Frame',
    room: 'dining',
    category: 'art',
    icon: '🍐',
    localX: 17.0,
    localY: 2.04,
    localZ: 0.22,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.8,
    minDist: 0.85,
    maxDist: 2.9,
    orbit: false,
    action: 'dining_feast',
    actionLabel: 'Taste Feast',
    actionIcon: '🍰',
    story: 'Sun-ripened pears, figs, and a silver pitcher painted during an autumn harvest afternoon.',
    inGallery: true,
  },

  // === HOUSE WALL PAINTINGS (upgraded crisp painted CanvasTextures!) ===
  {
    id: 'painting_living_sun',
    title: 'Golden Dawn Over the Hills',
    subtitle: 'Living Atrium · Gallery Painting',
    room: 'living',
    category: 'art',
    icon: '🌅',
    localX: -4.6,
    localY: 2.0,
    localZ: 0.18,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.95,
    minDist: 0.9,
    maxDist: 3.1,
    orbit: false,
    story: 'Warm amber brushstrokes depicting the first morning light spilling over the terraced hills beyond the manor.',
    inGallery: true,
  },
  {
    id: 'painting_dining_blossom',
    title: 'Spring Blossom Promenade',
    subtitle: 'Dining Hall · Gallery Painting',
    room: 'dining',
    category: 'art',
    icon: '🌸',
    localX: 9.6,
    localY: 2.0,
    localZ: 0.22,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.85,
    minDist: 0.9,
    maxDist: 3.0,
    orbit: false,
    story: 'A swirling canvas of pink sakura petals drifting over a turquoise garden brook.',
    inGallery: true,
  },
  {
    id: 'painting_bedroom_blossom',
    title: 'Sakura Twilight Study',
    subtitle: 'Bedroom Suite · Gallery Painting',
    room: 'bedroom',
    category: 'art',
    icon: '🌸',
    localX: -16.6,
    localY: 2.05,
    localZ: -12.76,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.8,
    minDist: 0.9,
    maxDist: 3.0,
    orbit: false,
    story: 'Soft rose clouds drifting behind cherry boughs—hung where the morning sun warms its gold trim.',
    inGallery: true,
  },
  {
    id: 'painting_bedroom_moon',
    title: 'Lullaby Crescent Moon',
    subtitle: 'Bedroom Suite · Gallery Painting',
    room: 'bedroom',
    category: 'art',
    icon: '🌙',
    localX: -9.4,
    localY: 2.05,
    localZ: -12.76,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.8,
    minDist: 0.9,
    maxDist: 3.0,
    orbit: false,
    story: 'A calm indigo night sky painted with silver stars and a glowing crescent watching over quiet valleys.',
    inGallery: true,
  },
  {
    id: 'painting_atelier_sun',
    title: 'Cloudtop Sunburst Canvas',
    subtitle: '2F Atelier · Gallery Painting',
    room: 'atelier',
    category: 'art',
    icon: '☀️',
    localX: -18.78,
    localY: 2.0 + HOUSE_LOFT_ELEVATION,
    localZ: -9.2,
    floorY: HOUSE_LOFT_ELEVATION,
    normalX: 1,
    normalZ: 0,
    dist: 1.9,
    minDist: 0.9,
    maxDist: 3.1,
    orbit: false,
    action: 'paint_easel',
    actionLabel: 'Paint Canvas',
    actionIcon: '🎨',
    story: 'A radiant landscape painted high above the clouds where gold rays pierce sunlit emerald peaks.',
    inGallery: true,
  },
  {
    id: 'painting_tealoft_moon',
    title: 'Moonlit Tea Sanctuary',
    subtitle: '2F Tea Loft · Gallery Painting',
    room: 'tea_loft',
    category: 'art',
    icon: '🌕',
    localX: 13.0,
    localY: 2.1 + HOUSE_LOFT_ELEVATION,
    localZ: -12.78,
    floorY: HOUSE_LOFT_ELEVATION,
    normalX: 0,
    normalZ: 1,
    dist: 1.9,
    minDist: 0.9,
    maxDist: 3.1,
    orbit: false,
    action: 'drink_matcha',
    actionLabel: 'Serve Matcha',
    actionIcon: '🍵',
    story: 'A serene silver moon mirrored in quiet teal water, framed above the matcha ceremony corner.',
    inGallery: true,
  },

  // === HEIRLOOM KEEPSAKES, CAT MISO, FOYER CONSOLE ===
  {
    id: 'keepsake_shelf',
    title: 'Heirloom Trinket Shelf',
    subtitle: 'Bedroom Suite · Curios & Souvenirs',
    room: 'bedroom',
    category: 'lore',
    icon: '🪆',
    localX: -7.18,
    localY: 1.88,
    localZ: -2.55,
    floorY: 0,
    normalX: -1,
    normalZ: 0,
    dist: 2.15,
    minDist: 0.9,
    maxDist: 3.3,
    orbit: false,
    action: 'inspect_keepsakes',
    actionLabel: 'Inspect Trinkets',
    actionIcon: '✨',
    story: 'A swirling snow globe, a miniature sky-galleon in a bottle, a golden feather under glass, and a tiny painted teacup.',
    inGallery: true,
  },
  {
    id: 'hearth_cat',
    title: 'Miso the Hearth Cat',
    subtitle: 'Living Atrium · Resident Napper',
    room: 'living',
    category: 'object',
    icon: '🐱',
    localX: -5.35,
    localY: 0.34,
    localZ: 2.15,
    floorY: 0,
    normalX: 0.78,
    normalZ: 0.62,
    dist: 1.45,
    minDist: 0.75,
    maxDist: 2.8,
    orbit: true,
    elevOffset: 0.55,
    action: 'pet_hearth_cat',
    actionLabel: 'Pet Miso',
    actionIcon: '💗',
    story: 'Warm ginger fur, a rose collar, and a gentle purr right beside the crackling fireplace.',
  },
  {
    id: 'entry_mail_console',
    title: 'Foyer Mail Console & Keys',
    subtitle: 'Living Atrium · Front Entry',
    room: 'living',
    category: 'lore',
    icon: '📬',
    localX: 3.85,
    localY: 0.88,
    localZ: 12.18,
    floorY: 0,
    normalX: 0,
    normalZ: -1,
    dist: 1.95,
    minDist: 0.95,
    maxDist: 3.2,
    orbit: true,
    elevOffset: 0.55,
    action: 'inspect_entry_mail',
    actionLabel: 'Read Mail',
    actionIcon: '✉️',
    story: 'Wax-sealed postcards from the islands, a brass dish holding your manor keys, a fresh daisy vase, and pastel umbrellas.',
  },

  // === EXPANSION ROOMS: EVERY PROP FULLY 3D INTERACTIVE ===
  {
    id: 'laundry_rack',
    title: 'Pastel Linen Drying Rack',
    subtitle: 'Mudroom & Laundry · Sun-Fresh Clothes',
    room: 'laundry',
    category: 'object',
    icon: '👕',
    localX: -26.1,
    localY: 0.95,
    localZ: 9.5,
    floorY: 0,
    normalX: 1,
    normalZ: 0,
    dist: 2.3,
    minDist: 1.1,
    maxDist: 4.0,
    orbit: true,
    elevOffset: 0.45,
    propEffect: 'flutter_laundry',
    actionLabel: 'Fluff & Shake',
    actionIcon: '💨',
    story: 'Clean rose, sky-blue, and mint linens swaying softly in the breeze drifting from the kitchen garden.',
  },
  {
    id: 'jam_shelf',
    title: 'Preserved Jam Jar Pantry',
    subtitle: 'Mudroom & Laundry · Homemade Jars',
    room: 'laundry',
    category: 'object',
    icon: '🫙',
    localX: -24.2,
    localY: 1.82,
    localZ: 1.8,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.85,
    minDist: 0.85,
    maxDist: 3.0,
    orbit: false,
    action: 'scrub_laundry',
    actionLabel: 'Scrub & Bubble',
    actionIcon: '🫧',
    story: 'Rows of glowing ruby berry, apricot, pear, and lavender-plum preserves sealed straight from the orchard.',
  },
  {
    id: 'mudroom_bench',
    title: 'Mudroom Bench & Rain Boots',
    subtitle: 'Mudroom & Laundry · Garden Entry',
    room: 'laundry',
    category: 'furniture',
    icon: '🥾',
    localX: -22.2,
    localY: 0.42,
    localZ: 11.4,
    floorY: 0,
    normalX: 0,
    normalZ: -1,
    dist: 2.15,
    minDist: 1.0,
    maxDist: 3.5,
    orbit: true,
    elevOffset: 0.55,
    story: 'Sturdy timber bench with forest-green rain boots still faintly dusted from your morning walk.',
  },
  {
    id: 'wicker_hamper',
    title: 'Woven Laundry Hamper',
    subtitle: 'Mudroom & Laundry · Cozy Basket',
    room: 'laundry',
    category: 'object',
    icon: '🧺',
    localX: -20.4,
    localY: 0.36,
    localZ: 2.2,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.65,
    minDist: 0.85,
    maxDist: 2.8,
    orbit: true,
    elevOffset: 0.55,
    action: 'scrub_laundry',
    actionLabel: 'Wash Load',
    actionIcon: '🫧',
    story: 'A braided willow hamper smelling faintly of lavender soap and cedar.',
  },
  {
    id: 'vinyl_turntable',
    title: 'Vintage Vinyl Turntable',
    subtitle: 'Game & Vinyl Lounge · Analog Hi-Fi',
    room: 'lounge',
    category: 'object',
    icon: '🎵',
    localX: -23.6,
    localY: 1.06,
    localZ: -11.7,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.75,
    minDist: 0.85,
    maxDist: 3.1,
    orbit: true,
    elevOffset: 0.5,
    action: 'toggle_vinyl',
    actionLabel: 'Play / Pause Vinyl',
    actionIcon: '🎶',
    story: 'A gleaming brass tone-arm and warm vinyl platter spinning cozy acoustic records across the lounge.',
  },
  {
    id: 'board_game_table',
    title: 'Carved Board-Game Table',
    subtitle: 'Game & Vinyl Lounge · Table Night',
    room: 'lounge',
    category: 'furniture',
    icon: '♟️',
    localX: -23.6,
    localY: 0.56,
    localZ: -6.6,
    floorY: 0,
    normalX: 0,
    normalZ: 1,
    dist: 1.9,
    minDist: 0.85,
    maxDist: 3.3,
    orbit: true,
    elevOffset: 0.72,
    story: 'Rose and emerald pieces poised mid-match atop a low walnut table flanked by plush floor beanbags.',
  },
  {
    id: 'lounge_floor_lamp',
    title: 'Brass Shade Floor Lamp',
    subtitle: 'Game & Vinyl Lounge · Warm Reading Light',
    room: 'lounge',
    category: 'light',
    icon: '💡',
    localX: -26.8,
    localY: 1.9,
    localZ: -11.4,
    floorY: 0,
    normalX: 0.7,
    normalZ: 0.7,
    dist: 2.2,
    minDist: 1.0,
    maxDist: 3.6,
    orbit: true,
    elevOffset: 0.25,
    lightKey: 'lounge_lamp',
    propEffect: 'toggle_lamp',
    actionLabel: 'Toggle Lamp',
    actionIcon: '💡',
    story: 'A tall brushed-brass reading lamp casting a soft golden pool over the corner beanbag.',
  },
  {
    id: 'attic_chest',
    title: 'Heirloom Treasure Chest',
    subtitle: '2F Collector’s Attic · Hinged Vault',
    room: 'attic',
    category: 'object',
    icon: '🧰',
    localX: -24.2,
    localY: 0.65 + HOUSE_LOFT_ELEVATION,
    localZ: -9.8,
    floorY: HOUSE_LOFT_ELEVATION,
    normalX: 0,
    normalZ: 1,
    dist: 2.2,
    minDist: 1.0,
    maxDist: 3.6,
    orbit: true,
    elevOffset: 0.65,
    action: 'toggle_chest',
    actionLabel: 'Open / Close Chest',
    actionIcon: '🔑',
    story: 'Gold-strapped oak chest packed with shimmering coins and forgotten sky-kingdom curios.',
  },
  {
    id: 'trophy_star',
    title: 'Starflight Crystal Trophy',
    subtitle: '2F Collector’s Attic · Pedestal I',
    room: 'attic',
    category: 'object',
    icon: '🏆',
    localX: -26.4,
    localY: 1.48 + HOUSE_LOFT_ELEVATION,
    localZ: -3.2,
    floorY: HOUSE_LOFT_ELEVATION,
    normalX: 0.3,
    normalZ: -0.95,
    dist: 1.45,
    minDist: 0.75,
    maxDist: 2.6,
    orbit: true,
    elevOffset: 0.25,
    propEffect: 'spin_trophy',
    actionLabel: 'Spin Trophy',
    actionIcon: '✨',
    story: 'An octahedral golden prize celebrating your very first soaring flight above the cloudline.',
  },
  {
    id: 'trophy_crown',
    title: 'Sky Ribbon Knot Trophy',
    subtitle: '2F Collector’s Attic · Pedestal II',
    room: 'attic',
    category: 'object',
    icon: '🥇',
    localX: -23.8,
    localY: 1.48 + HOUSE_LOFT_ELEVATION,
    localZ: -3.2,
    floorY: HOUSE_LOFT_ELEVATION,
    normalX: 0,
    normalZ: -1,
    dist: 1.45,
    minDist: 0.75,
    maxDist: 2.6,
    orbit: true,
    elevOffset: 0.25,
    propEffect: 'spin_trophy',
    actionLabel: 'Spin Trophy',
    actionIcon: '✨',
    story: 'An intricate golden torus-knot emblem gifted by the artisans of the Sunbell Plaza.',
  },
  {
    id: 'trophy_emerald',
    title: 'Explorer’s Dodecahedron',
    subtitle: '2F Collector’s Attic · Pedestal III',
    room: 'attic',
    category: 'object',
    icon: '🌟',
    localX: -21.2,
    localY: 1.48 + HOUSE_LOFT_ELEVATION,
    localZ: -3.2,
    floorY: HOUSE_LOFT_ELEVATION,
    normalX: -0.3,
    normalZ: -0.95,
    dist: 1.45,
    minDist: 0.75,
    maxDist: 2.6,
    orbit: true,
    elevOffset: 0.25,
    propEffect: 'spin_trophy',
    actionLabel: 'Spin Trophy',
    actionIcon: '✨',
    story: 'Awarded for discovering hidden secrets across every corner of the archipelago.',
  },
  {
    id: 'travel_trunk',
    title: 'Emerald Travel Trunk',
    subtitle: '2F Collector’s Attic · Journey Gear',
    room: 'attic',
    category: 'lore',
    icon: '🧳',
    localX: -21.4,
    localY: 0.35 + HOUSE_LOFT_ELEVATION,
    localZ: -11.4,
    floorY: HOUSE_LOFT_ELEVATION,
    normalX: 0,
    normalZ: 1,
    dist: 1.9,
    minDist: 0.9,
    maxDist: 3.1,
    orbit: true,
    elevOffset: 0.55,
    story: 'A velvet-lined explorer trunk packed with spare wool scarves, pressed flowers, and maps from past journeys.',
  },
  {
    id: 'patio_table',
    title: 'Sunlit Umbrella Table',
    subtitle: 'Garden Patio Terrace · Afternoon Tea',
    room: 'patio',
    category: 'furniture',
    icon: '⛱️',
    localX: 32.1,
    localY: 0.92,
    localZ: -0.3,
    floorY: 0,
    normalX: -1,
    normalZ: 0,
    dist: 3.2,
    minDist: 1.5,
    maxDist: 5.0,
    orbit: true,
    elevOffset: 0.65,
    action: 'sit_patio',
    actionLabel: 'Sit & Relax',
    actionIcon: '☕',
    story: 'A scalloped blush umbrella shading two cedar chairs right under the wisteria pergola.',
  },
  {
    id: 'patio_grill',
    title: 'Brick Outdoor Grill',
    subtitle: 'Garden Patio Terrace · Courtyard Hearth',
    room: 'patio',
    category: 'object',
    icon: '🔥',
    localX: 33.8,
    localY: 0.95,
    localZ: -7.2,
    floorY: 0,
    normalX: -0.7,
    normalZ: 0.7,
    dist: 2.3,
    minDist: 1.1,
    maxDist: 3.6,
    orbit: true,
    elevOffset: 0.55,
    action: 'grill_patio',
    actionLabel: 'Fire Up Grill',
    actionIcon: '🔥',
    story: 'Warm stacked brick and iron grates ready to send savory smoke drifting across the terrace.',
  },
  {
    id: 'patio_fountain',
    title: 'Tiered Stone Garden Fountain',
    subtitle: 'Garden Patio Terrace · Sparkling Water',
    room: 'patio',
    category: 'object',
    icon: '⛲',
    localX: 33.6,
    localY: 0.72,
    localZ: 7.6,
    floorY: 0,
    normalX: -0.7,
    normalZ: -0.7,
    dist: 2.6,
    minDist: 1.2,
    maxDist: 4.2,
    orbit: true,
    elevOffset: 0.65,
    propEffect: 'toggle_fountain',
    actionLabel: 'Toggle Fountain',
    actionIcon: '💧',
    story: 'Carved marble and cool rippling water sparkling with gentle sunlit mist.',
  },
];

const INSPECT_BY_ID = new Map<string, HouseInspectEntry>(
  HOUSE_INSPECT_GALLERY.map((e) => [e.id, e])
);

export function getHouseInspectEntry(id: string): HouseInspectEntry | null {
  return INSPECT_BY_ID.get(id) || null;
}

export function getGalleryEntries(): HouseInspectEntry[] {
  return HOUSE_INSPECT_GALLERY.filter((e) => e.inGallery);
}

export function getGalleryNeighbors(id: string): { prev: HouseInspectEntry | null; next: HouseInspectEntry | null; index: number; total: number } {
  const list = getGalleryEntries();
  const idx = list.findIndex((e) => e.id === id);
  if (idx === -1) return { prev: null, next: null, index: -1, total: list.length };
  return {
    prev: list[(idx - 1 + list.length) % list.length],
    next: list[(idx + 1) % list.length],
    index: idx,
    total: list.length,
  };
}

/**
 * Generates crisp, richly layered hand-painted CanvasTexture artwork
 * for every decorative wall painting across the 14 manor rooms.
 */
export function paintGalleryArtworkCanvas(
  canvas: HTMLCanvasElement,
  motif: 'sun' | 'moon' | 'blossom',
  variantSeed = 0
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);

  // Subtle cream linen mat background
  ctx.fillStyle = '#faf3e6';
  ctx.fillRect(0, 0, w, h);

  const pad = Math.round(Math.min(w, h) * 0.06);
  const ix = pad;
  const iy = pad;
  const iw = w - pad * 2;
  const ih = h - pad * 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ix, iy, iw, ih);
  ctx.clip();

  // Sky gradient by motif
  const sky = ctx.createLinearGradient(0, iy, 0, iy + ih);
  if (motif === 'sun') {
    sky.addColorStop(0, variantSeed % 2 === 0 ? '#5c83b8' : '#f48c7c');
    sky.addColorStop(0.52, '#f9c78b');
    sky.addColorStop(1, '#fff0c4');
  } else if (motif === 'moon') {
    sky.addColorStop(0, '#182447');
    sky.addColorStop(0.55, '#3b4f82');
    sky.addColorStop(1, '#7a7fa8');
  } else {
    sky.addColorStop(0, '#9bd2ea');
    sky.addColorStop(0.55, '#f8d7e4');
    sky.addColorStop(1, '#fff3e6');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(ix, iy, iw, ih);

  // Painterly brush dabs across the sky
  for (let i = 0; i < 42; i++) {
    const px = ix + ((i * 73 + variantSeed * 31) % iw);
    const py = iy + ((i * 41 + variantSeed * 19) % (ih * 0.65));
    const rw = 22 + (i % 5) * 14;
    ctx.fillStyle =
      motif === 'moon'
        ? 'rgba(180,200,255,0.08)'
        : motif === 'sun'
          ? 'rgba(255,245,210,0.16)'
          : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(px, py, rw, 8 + (i % 3) * 4, ((i % 7) - 3) * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  if (motif === 'sun') {
    // Glowing golden sun & soft reflection rays
    const sx = ix + iw * 0.34;
    const sy = iy + ih * 0.42;
    const halo = ctx.createRadialGradient(sx, sy, iw * 0.04, sx, sy, iw * 0.32);
    halo.addColorStop(0, 'rgba(255,248,200,0.95)');
    halo.addColorStop(0.35, 'rgba(255,214,120,0.55)');
    halo.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = '#fff5cf';
    ctx.beginPath();
    ctx.arc(sx, sy, Math.min(iw, ih) * 0.13, 0, Math.PI * 2);
    ctx.fill();

    // Soft clouds
    ctx.fillStyle = 'rgba(255,245,232,0.72)';
    for (let c = 0; c < 4; c++) {
      const cx = ix + iw * (0.2 + c * 0.22);
      const cy = iy + ih * (0.28 + (c % 2) * 0.12);
      ctx.beginPath();
      ctx.ellipse(cx, cy, iw * 0.11, ih * 0.045, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 18, cy - 8, iw * 0.07, ih * 0.038, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered rolling meadow hills
    const layers = [
      { y: 0.63, amp: 24, col: '#8aa88b' },
      { y: 0.72, amp: 30, col: '#5c8c64' },
      { y: 0.84, amp: 18, col: '#3a6646' },
    ];
    for (const [li, L] of layers.entries()) {
      ctx.fillStyle = L.col;
      ctx.beginPath();
      ctx.moveTo(ix, iy + ih);
      for (let x = 0; x <= iw; x += 12) {
        const y = iy + ih * L.y + Math.sin(x * 0.015 + li * 2.1 + variantSeed) * L.amp;
        ctx.lineTo(ix + x, y);
      }
      ctx.lineTo(ix + iw, iy + ih);
      ctx.closePath();
      ctx.fill();
    }

    // Distant cottage silhouette on mid hill
    const hx = ix + iw * 0.68;
    const hy = iy + ih * 0.66;
    ctx.fillStyle = '#fff0d8';
    ctx.fillRect(hx, hy, 26, 20);
    ctx.fillStyle = '#c45b4a';
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy + 2);
    ctx.lineTo(hx + 13, hy - 14);
    ctx.lineTo(hx + 32, hy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffde7d';
    ctx.fillRect(hx + 9, hy + 7, 7, 8);
  } else if (motif === 'moon') {
    // Twinkling starfield
    for (let s = 0; s < 48; s++) {
      const sx = ix + ((s * 97 + variantSeed * 43) % iw);
      const sy = iy + ((s * 59 + variantSeed * 29) % (ih * 0.64));
      const sr = s % 7 === 0 ? 2.8 : 1.4;
      ctx.fillStyle = s % 5 === 0 ? '#fff6b8' : 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Luminous crescent moon
    const mx = ix + iw * 0.68;
    const my = iy + ih * 0.3;
    const mg = ctx.createRadialGradient(mx, my, 10, mx, my, iw * 0.24);
    mg.addColorStop(0, 'rgba(240,248,255,0.85)');
    mg.addColorStop(0.4, 'rgba(180,210,255,0.32)');
    mg.addColorStop(1, 'rgba(120,150,230,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.arc(mx, my, Math.min(iw, ih) * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#25345f';
    ctx.beginPath();
    ctx.arc(mx - 12, my - 6, Math.min(iw, ih) * 0.115, 0, Math.PI * 2);
    ctx.fill();

    // Water horizon + moon shimmer
    const waterTop = iy + ih * 0.66;
    const wGrad = ctx.createLinearGradient(0, waterTop, 0, iy + ih);
    wGrad.addColorStop(0, '#2a4a75');
    wGrad.addColorStop(1, '#14233d');
    ctx.fillStyle = wGrad;
    ctx.fillRect(ix, waterTop, iw, ih * 0.35);

    ctx.fillStyle = 'rgba(255,248,200,0.55)';
    for (let r = 0; r < 10; r++) {
      const ry = waterTop + 8 + r * 9;
      const rw = 44 - r * 2.2 + Math.sin(r * 1.4) * 12;
      ctx.fillRect(mx - rw * 0.5, ry, rw, 3);
    }

    // Dark silhouetted mountains & pine edge
    ctx.fillStyle = '#1b2642';
    ctx.beginPath();
    ctx.moveTo(ix, waterTop + 2);
    ctx.lineTo(ix + iw * 0.18, waterTop - 52);
    ctx.lineTo(ix + iw * 0.36, waterTop - 22);
    ctx.lineTo(ix + iw * 0.52, waterTop - 38);
    ctx.lineTo(ix + iw * 0.62, waterTop + 2);
    ctx.closePath();
    ctx.fill();
  } else {
    // Blossom branch sweeping over sparkling brook
    ctx.fillStyle = '#8cc9b6';
    ctx.beginPath();
    ctx.moveTo(ix, iy + ih * 0.72);
    ctx.quadraticCurveTo(ix + iw * 0.35, iy + ih * 0.62, ix + iw * 0.65, iy + ih * 0.76);
    ctx.lineTo(ix + iw, iy + ih * 0.68);
    ctx.lineTo(ix + iw, iy + ih);
    ctx.lineTo(ix, iy + ih);
    ctx.closePath();
    ctx.fill();

    // Winding brook
    ctx.fillStyle = '#6dbad9';
    ctx.beginPath();
    ctx.moveTo(ix + iw * 0.42, iy + ih * 0.68);
    ctx.bezierCurveTo(ix + iw * 0.62, iy + ih * 0.78, ix + iw * 0.22, iy + ih * 0.88, ix + iw * 0.52, iy + ih);
    ctx.lineTo(ix + iw * 0.82, iy + ih);
    ctx.bezierCurveTo(ix + iw * 0.48, iy + ih * 0.88, ix + iw * 0.76, iy + ih * 0.76, ix + iw * 0.54, iy + ih * 0.68);
    ctx.closePath();
    ctx.fill();

    // Sweeping cherry branch
    ctx.strokeStyle = '#5c3c36';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ix - 10, iy + ih * 0.16);
    ctx.quadraticCurveTo(ix + iw * 0.32, iy + ih * 0.28, ix + iw * 0.72, iy + ih * 0.18);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ix + iw * 0.32, iy + ih * 0.23);
    ctx.quadraticCurveTo(ix + iw * 0.45, iy + ih * 0.42, ix + iw * 0.58, iy + ih * 0.44);
    ctx.stroke();

    // Lush sakura blossom clusters
    const centers = [
      [0.14, 0.22], [0.24, 0.16], [0.33, 0.28], [0.46, 0.22],
      [0.56, 0.18], [0.68, 0.2], [0.44, 0.38], [0.56, 0.44],
    ];
    for (const [cxn, cyn] of centers) {
      for (let p = 0; p < 9; p++) {
        const ang = (p / 9) * Math.PI * 2;
        const rad = 10 + (p % 3) * 7;
        const px = ix + iw * cxn + Math.cos(ang) * rad;
        const py = iy + ih * cyn + Math.sin(ang) * rad;
        ctx.fillStyle = p % 2 === 0 ? '#ffb7cf' : '#ffe3ed';
        ctx.beginPath();
        ctx.arc(px, py, 9 + (p % 3) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f26a9b';
      ctx.beginPath();
      ctx.arc(ix + iw * cxn, iy + ih * cyn, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating falling petals
    ctx.fillStyle = '#ffd0e2';
    for (let fp = 0; fp < 14; fp++) {
      const fx = ix + ((fp * 67 + variantSeed * 21) % iw);
      const fy = iy + ih * 0.34 + ((fp * 49) % (ih * 0.56));
      ctx.beginPath();
      ctx.ellipse(fx, fy, 6, 3.2, fp * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // Inner gilded hairline border around canvas
  ctx.strokeStyle = '#c89e4b';
  ctx.lineWidth = 3;
  ctx.strokeRect(ix + 1.5, iy + 1.5, iw - 3, ih - 3);
}
