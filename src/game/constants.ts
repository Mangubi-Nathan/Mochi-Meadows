/**
 * Mochi Meadows 2: The Dawn Duet
 * Core Game Constants: 12 Species, 18 Biomes, 12 Spells, 21 Harmonies,
 * 30 Fish, 60 Achievements, 15 Music Tracks, Seasons, and Companions.
 */

import { WORLD_GRID_SIZE, WORLD_TILE_PX } from './worldAnchors';

export const N = WORLD_GRID_SIZE; // Expanded Archipelago Dimension (420x420 tiles, ~2.6x larger world)
export const T = WORLD_TILE_PX;   // Tile size in pixels
export const SEED = 42; // Deterministic procedural world seed for Starlit Archipelago

// 18 Biomes across the 8 Islands and 5 Layers
export const BIOME_NAMES = [
  'Deep Sea',               // 0
  'Shallows',               // 1
  'Sandy Shore',            // 2
  'Sunny Meadow',           // 3 (Lantern Isle)
  'Whisper Woods',          // 4 (Lantern Isle)
  'Blossom Grove',          // 5 (Lantern Isle)
  'Sunbaked Dunes',         // 6 (Lantern Isle)
  'Frosty Tundra',          // 7 (Lantern Isle)
  'Pebble Peaks',           // 8 (Lantern Isle)
  'Honeycomb Hills',        // 9 (Island 2)
  'Wildflower Terraces',    // 10 (Island 2)
  'Tidepool Lagoon',        // 11 (Island 3)
  'Coral Shallows',         // 12 (Island 3)
  'Hot Spring Terraces',    // 13 (Island 4 - Cinder Cradle)
  'Cinder Cradle',          // 14 (Island 4)
  'Lily Marsh',             // 15 (Island 5 - Mirror Fens)
  'Mirror Fens',            // 16 (Island 5)
  'Crystal Ice Caves',      // 17 (Island 6 - Aurora Reach)
  'Bellwood Floor',         // 18 (Island 7 - Chime Canopy)
  'Chime Canopy',           // 19 (Island 7)
  'Dawn Spire',             // 20 (Island 8 - Dawn Spire)
];

export const BIOME_COLORS = [
  '#3d8ec5', // 0 Deep Sea
  '#68c4e4', // 1 Shallows
  '#f8e5b5', // 2 Sandy Shore
  '#9ee087', // 3 Sunny Meadow
  '#5ebc6c', // 4 Whisper Woods
  '#e9b7ce', // 5 Blossom Grove
  '#f6d588', // 6 Sunbaked Dunes
  '#eef4ff', // 7 Frosty Tundra
  '#9f9cb2', // 8 Pebble Peaks
  '#fdd05a', // 9 Honeycomb Hills
  '#e5bd47', // 10 Wildflower Terraces
  '#4bc3b5', // 11 Tidepool Lagoon
  '#ff95ad', // 12 Coral Shallows
  '#ffa26b', // 13 Hot Spring Terraces
  '#7a3c4d', // 14 Cinder Cradle
  '#74c39f', // 15 Lily Marsh
  '#449880', // 16 Mirror Fens
  '#b4e5ff', // 17 Crystal Ice Caves
  '#79986b', // 18 Bellwood Floor
  '#a2cf7d', // 19 Chime Canopy
  '#ffe37a', // 20 Dawn Spire
];

// 14 Playable Species (6 original + 6 new creatures + distinct Male & Female Humans)
export const SPECIES_LIST = [
  ['human_m', '🧑 Human (Male)'],
  ['human_f', '👩 Human (Female)'],
  ['cat', '🐱 Cat'],
  ['bunny', '🐰 Bunny'],
  ['bear', '🐻 Bear'],
  ['fox', '🦊 Fox'],
  ['dragon', '🐲 Dragon'],
  ['slime', '🫧 Slime'],
  ['owl', '🦉 Owl (New)'],
  ['frog', '🐸 Frog (New)'],
  ['axolotl', '🦎 Axolotl (New)'],
  ['otter', '🦦 Otter (New)'],
  ['penguin', '🐧 Penguin (New)'],
  ['deer', '🦌 Deer (New)'],
] as const;

export function isHumanSpecies(sp?: string): boolean {
  return sp === 'human_m' || sp === 'human_f';
}

export function isMaleHumanSpecies(sp?: string): boolean {
  return sp === 'human_m';
}

export function isFemaleHumanSpecies(sp?: string): boolean {
  return sp === 'human_f';
}

export const HUMAN_SKIN_PALETTE = [
  '#fde7d6', // Fair porcelain peach
  '#f7d2b8', // Warm ivory
  '#eec19b', // Sunlit honey peach
  '#dfab81', // Golden apricot
  '#cc8e63', // Warm terracotta tan
  '#b4754d', // Bronze caramel
  '#8c5538', // Rich sienna
  '#633a27', // Deep espresso
  '#f9dbd2', // Cool rose fair
  '#e6b99c', // Olive sunlit beige
] as const;

export const COLOR_PALETTE = [
  '#ffb3c7', '#ff9f9f', '#ffd6a5', '#fdf4a8', '#b8f0b0',
  '#9be8d8', '#a8e6ff', '#9fb8ff', '#cdb4ff', '#e6a8e0',
  '#ffffff', '#c9a27e', '#8a8a9a', '#3b3550', '#ffc27a',
  '#7de0ff', '#ffe66d', '#ff6b8b', '#48dbfb', '#1dd1a1',
];

export const ACCENT_PALETTE = [
  '#ff7aa8', '#ff6b6b', '#ffb347', '#ffd23f', '#7bd88f',
  '#4fd1c5', '#5aa9ff', '#8f7bff', '#c26bff', '#ffffff',
  '#3b3550', '#ff9ff3', '#feca57', '#ff4757', '#2ed573',
];

// Curated Eye & Marking Palettes
export const EYE_COLOR_PALETTE = [
  '#3b2a45', '#1d192b', '#4d3328', '#7a4b2c',
  '#345d9d', '#3a86ff', '#2b9348', '#52b788',
  '#7b2cbf', '#c77dff', '#d94862', '#ff7aa8',
  '#e09f3e', '#ffd23f',
] as const;

export const PATTERN_COLOR_PALETTE = [
  '#ffffff', '#fff3d6', '#3b3550', '#6e473b',
  '#c97a63', '#ff7aa8', '#ff9ebb', '#ffd23f',
  '#7bd88f', '#7de0ff', '#b48cff', '#d94862',
] as const;

export const CHEEK_OPTIONS = [
  [0, '🍑 Soft Peach'],
  [1, '🌸 Rosy Pink'],
  [2, '💗 Kawaii Pop'],
  [3, '✨ Starry Blush'],
  [4, '— Clean (None)'],
] as const;

export const COAT_FINISH_OPTIONS = [
  ['plush', '🧸 Soft Plush'],
  ['velvet', '🪶 Cozy Velvet'],
  ['pearl', '🫧 Starlit Pearl'],
  ['silk', '✨ Satin Silk'],
] as const;

export const SIZE_OPTIONS = [
  ['tiny', '🌱 Tiny'],
  ['small', '🐣 Petite'],
  ['normal', '🐾 Standard'],
  ['plump', '🍡 Plump'],
] as const;

export const BODY_TYPE_OPTIONS = [
  ['balanced', '✨ Balanced'],
  ['slender', '🎋 Lithe & Lean'],
  ['athletic', '🏃 Athletic'],
  ['curvy', '🌸 Curvy'],
  ['broad', '🛡️ Broad & Heroic'],
  ['plush', '🍡 Soft & Cozy'],
] as const;

// 30 Hats and Hairpieces
export const HAT_OPTIONS = [
  ['none', '— None'],
  ['bow', '🎀 Silk Bow'],
  ['crown', '👑 Golden Crown'],
  ['leaf', '🍃 Doris Leaf Hat'],
  ['party', '🎉 Party Cone'],
  ['wizard', '🧙 Star Wizard Hat'],
  ['witch_moon', '🌙 Moon Witch Hat'],
  ['flower', '🌼 Daisy Wreath'],
  ['halo', '😇 Angelic Halo'],
  ['star_circlet', '✦ Celestial Circlet'],
  ['beanie', '🧢 Knitted Beanie'],
  ['beret', '🎨 Artist Beret'],
  ['chef', '👨‍🍳 Baker Toque'],
  ['straw', '👒 Island Straw Hat'],
  ['pirate', '🏴‍☠️ Captain Tricorn'],
  ['lantern_cap', '🏮 Lantern Keeper Cap'],
  ['nightcap', '💤 Starry Nightcap'],
  ['aviator', '✈️ Skyfarer Goggles'],
  ['earmuffs', '🎧 Fluffy Earmuffs'],
  ['cat_phones', '🐱 Kitty Headphones'],
  ['bunny_band', '🐰 Bunny Headband'],
  ['maid_frill', '🤍 Lace Headband'],
  ['froggy_hood', '🐸 Froggy Cap'],
  ['boba_hat', '🧋 Boba Teacup'],
  ['tea_saucer', '🫖 Teacup Fascinator'],
  ['sprout', '🌱 Lucky Sprout'],
  ['antlers', '🦌 Little Antlers'],
  ['mushroom', '🍄 Toadstool Cap'],
  ['seashell', '🐚 Nautilus Shell'],
  ['honeycomb', '🍯 Honey Dipper'],
] as const;

// 12 Eye Styles
export const EYE_OPTIONS = [
  [0, '● Luminous Anime'],
  [1, '◉ Double Sparkle'],
  [2, '^ Happy Arcs'],
  [3, '– Cozy Sleepy'],
  [4, '★ Star Eyes'],
  [5, '♥ Heart Eyes'],
  [6, 'ᵔ Curious Brow'],
  [7, '✦ Crystal Gem'],
  [8, '😉 Playful Wink'],
  [9, '🌙 Crescent Dream'],
  [10, '🐱 Sharp Cat Slit'],
  [11, '💎 Odd-Eye Jewel'],
] as const;

// 9 Smile Styles
export const MOUTH_OPTIONS = [
  [0, '🙂 Sweet Smile'],
  [1, '😀 Happy Grin'],
  [2, '😮 Little "Oh"'],
  [3, '😏 Playful Smirk'],
  [4, '3 Cat Mouf'],
  [5, 'ω Bunny Pout'],
  [6, '😄 Joyful Laugh'],
  [7, '😸 Cute Fang'],
  [8, '😛 Cheeky Blep'],
] as const;

// 10 Patterns
export const PATTERN_OPTIONS = [
  [0, 'Plain Fluff'],
  [1, 'Cozy Spots'],
  [2, 'Gentle Stripes'],
  [3, 'Star Sparkles'],
  [4, 'Sweet Freckles'],
  [5, 'Panda Patches'],
  [6, 'Fluffy Clouds'],
  [7, 'Cosmic Stars'],
  [8, 'Galaxy Swirl'],
  [9, 'Soft Gradient'],
] as const;

export type OutfitCategory = 'classic' | 'male' | 'female';
export type PieceStyle = 'unisex' | 'male' | 'female';

export interface OutfitPieceOption {
  id: string;
  label: string;
  style: PieceStyle;
}

export interface OutfitPresetConfig {
  id: number;
  label: string;
  category: OutfitCategory;
  top: string;
  bottom: string;
  layer: string;
  shoes: string;
  defaultCol1: string;
  defaultCol2: string;
}

export const OUTFIT_PRESETS: readonly OutfitPresetConfig[] = [
  // Classic / Unisex (0..9 — preserves existing saves & NPC defaults)
  { id: 0, label: 'Natural Fluff', category: 'classic', top: 'none', bottom: 'none', layer: 'none', shoes: 'none', defaultCol1: '', defaultCol2: '' },
  { id: 1, label: '🧣 Knitted Scarf', category: 'classic', top: 'none', bottom: 'none', layer: 'scarf', shoes: 'none', defaultCol1: '', defaultCol2: '#ffffff' },
  { id: 2, label: '🦸 Brave Cape', category: 'classic', top: 'none', bottom: 'none', layer: 'cape', shoes: 'none', defaultCol1: '', defaultCol2: '#ffd23f' },
  { id: 3, label: '👖 Denim Overalls', category: 'classic', top: 'overalls_bib', bottom: 'jeans', layer: 'none', shoes: 'sneakers', defaultCol1: '#4c7cc4', defaultCol2: '#35568d' },
  { id: 4, label: '🎒 Explorer Pack', category: 'classic', top: 'none', bottom: 'none', layer: 'backpack', shoes: 'boots', defaultCol1: '#8b5e3c', defaultCol2: '#6b472b' },
  { id: 5, label: '⚓ Sailor Collar', category: 'classic', top: 'sailor_top', bottom: 'none', layer: 'none', shoes: 'loafers', defaultCol1: '#2f539b', defaultCol2: '#ffffff' },
  { id: 6, label: '👘 Blossom Yukata', category: 'classic', top: 'kimono_top', bottom: 'hakama', layer: 'sash', shoes: 'slippers', defaultCol1: '#f598ba', defaultCol2: '#c93c74' },
  { id: 7, label: '🧥 Winter Parka', category: 'classic', top: 'parka', bottom: 'trousers', layer: 'none', shoes: 'boots', defaultCol1: '#4a90c4', defaultCol2: '#ffffff' },
  { id: 8, label: '🍳 Bakery Apron', category: 'classic', top: 'apron', bottom: 'none', layer: 'back_bow', shoes: 'slippers', defaultCol1: '#ffffff', defaultCol2: '#ff8da8' },
  { id: 9, label: '🍯 Beekeeper Suit', category: 'classic', top: 'tunic', bottom: 'trousers', layer: 'sash', shoes: 'boots', defaultCol1: '#fff4cc', defaultCol2: '#ffd23f' },

  // Male Outfits (10..18)
  { id: 10, label: '🤵 Gentleman Tuxedo', category: 'male', top: 'blazer', bottom: 'trousers', layer: 'bowtie', shoes: 'loafers', defaultCol1: '#2d3250', defaultCol2: '#1d2136' },
  { id: 11, label: '👑 Prince Tunic & Cloak', category: 'male', top: 'tunic', bottom: 'trousers', layer: 'royal_cape', shoes: 'boots', defaultCol1: '#3c5aa6', defaultCol2: '#ffd23f' },
  { id: 12, label: '🏅 Varsity Jacket', category: 'male', top: 'varsity', bottom: 'jeans', layer: 'none', shoes: 'sneakers', defaultCol1: '#d94862', defaultCol2: '#fff8ec' },
  { id: 13, label: '🧭 Meadow Ranger Vest', category: 'male', top: 'vest', bottom: 'cargo_pants', layer: 'backpack', shoes: 'boots', defaultCol1: '#4c8c62', defaultCol2: '#6b4c35' },
  { id: 14, label: '📚 Scholar Cardigan', category: 'male', top: 'cardigan', bottom: 'trousers', layer: 'necktie', shoes: 'loafers', defaultCol1: '#7a5440', defaultCol2: '#483b56' },
  { id: 15, label: '✈️ Sky Captain Bomber', category: 'male', top: 'varsity', bottom: 'cargo_pants', layer: 'scarf', shoes: 'boots', defaultCol1: '#5e4334', defaultCol2: '#f0e2c8' },
  { id: 16, label: '⚓ Nautical Peacoat', category: 'male', top: 'peacoat', bottom: 'trousers', layer: 'none', shoes: 'loafers', defaultCol1: '#233b6e', defaultCol2: '#17284a' },
  { id: 17, label: '🛡️ Guild Knight Tunic', category: 'male', top: 'tunic', bottom: 'cargo_pants', layer: 'cape', shoes: 'boots', defaultCol1: '#8b9bb4', defaultCol2: '#b83b5e' },
  { id: 18, label: '🌌 Celestial Archmage', category: 'male', top: 'tunic', bottom: 'hakama', layer: 'star_cloak', shoes: 'boots', defaultCol1: '#483475', defaultCol2: '#ffd23f' },

  // Female Outfits (19..27)
  { id: 19, label: '👑 Ribbon Princess Gown', category: 'female', top: 'blouse', bottom: 'flared_skirt', layer: 'back_bow', shoes: 'mary_janes', defaultCol1: '#ff94b8', defaultCol2: '#ffd4e5' },
  { id: 20, label: '🌻 Petal Sundress', category: 'female', top: 'tshirt', bottom: 'petal_skirt', layer: 'sash', shoes: 'mary_janes', defaultCol1: '#ffe07d', defaultCol2: '#ff8da8' },
  { id: 21, label: '🎀 Sweater & Pleated Skirt', category: 'female', top: 'hoodie', bottom: 'pleated_skirt', layer: 'none', shoes: 'sneakers', defaultCol1: '#b89eff', defaultCol2: '#3f355c' },
  { id: 22, label: '🧚 Starlight Fairy Dress', category: 'female', top: 'corset_top', bottom: 'petal_skirt', layer: 'fairy_wings', shoes: 'mary_janes', defaultCol1: '#7bd8ff', defaultCol2: '#f7e6ff' },
  { id: 23, label: '🫖 Tea Party Pinafore', category: 'female', top: 'blouse', bottom: 'pleated_skirt', layer: 'back_bow', shoes: 'mary_janes', defaultCol1: '#fff8ec', defaultCol2: '#7bd8a4' },
  { id: 24, label: '🧶 Pastel Cardigan & Skirt', category: 'female', top: 'cardigan', bottom: 'flared_skirt', layer: 'bowtie', shoes: 'loafers', defaultCol1: '#ffa6c9', defaultCol2: '#fff4f8' },
  { id: 25, label: '⚓ Sailor Skirt Uniform', category: 'female', top: 'sailor_top', bottom: 'pleated_skirt', layer: 'none', shoes: 'mary_janes', defaultCol1: '#ffffff', defaultCol2: '#2d4d94' },
  { id: 26, label: '🌿 Cottagecore Corset Dress', category: 'female', top: 'corset_top', bottom: 'flared_skirt', layer: 'scarf', shoes: 'boots', defaultCol1: '#6aa872', defaultCol2: '#f4e3c1' },
  { id: 27, label: '👼 Seraphim Ballgown', category: 'female', top: 'blouse', bottom: 'flared_skirt', layer: 'angel_wings', shoes: 'mary_janes', defaultCol1: '#fff6fb', defaultCol2: '#ffd23f' },

  // Cultural Regalia Presets (28..33 — regional dress worn across archipelago towns)
  { id: 28, label: '🏜️ Oasis Caravan Tunic', category: 'classic', top: 'tunic', bottom: 'hakama', layer: 'sash', shoes: 'boots', defaultCol1: '#f4d8af', defaultCol2: '#c94c4c' },
  { id: 29, label: '🌋 Cinder Spa Yukata', category: 'classic', top: 'kimono_top', bottom: 'hakama', layer: 'sash', shoes: 'slippers', defaultCol1: '#42384c', defaultCol2: '#ef6b4b' },
  { id: 30, label: '🌌 Aurora Glacier Parka', category: 'classic', top: 'parka', bottom: 'cargo_pants', layer: 'scarf', shoes: 'boots', defaultCol1: '#5887c7', defaultCol2: '#7ef4c8' },
  { id: 31, label: '🔔 Canopy Chime Vest', category: 'classic', top: 'vest', bottom: 'trousers', layer: 'bell_collar', shoes: 'boots', defaultCol1: '#4c8c62', defaultCol2: '#ffd23f' },
  { id: 32, label: '🔭 Starfall Astronomer', category: 'classic', top: 'tunic', bottom: 'flared_skirt', layer: 'star_cloak', shoes: 'boots', defaultCol1: '#483475', defaultCol2: '#ffd23f' },
  { id: 33, label: '⚓ Sapphire Gale Mariner', category: 'classic', top: 'peacoat', bottom: 'trousers', layer: 'scarf', shoes: 'boots', defaultCol1: '#233b6e', defaultCol2: '#3f8fe0' },
  // High-Fashion Glam & Popstar Runway Presets (34..39)
  { id: 34, label: '✨ Popstar Sequin Dress', category: 'female', top: 'sequin_bodice', bottom: 'tulle_gown', layer: 'back_bow', shoes: 'star_heels', defaultCol1: '#ff6ba8', defaultCol2: '#ffd23f' },
  { id: 35, label: '🩰 Ballet Tulle Tutu', category: 'female', top: 'ballerina_leotard', bottom: 'tulle_gown', layer: 'sash', shoes: 'mary_janes', defaultCol1: '#ffd4e6', defaultCol2: '#ffffff' },
  { id: 36, label: '🌟 Velvet Runway Suit', category: 'male', top: 'velvet_jacket', bottom: 'high_waist_flare', layer: 'bowtie', shoes: 'loafers', defaultCol1: '#492e78', defaultCol2: '#ffd23f' },
  { id: 37, label: '💖 Heartthrob Streetwear', category: 'classic', top: 'popstar_crop', bottom: 'sequin_mini', layer: 'none', shoes: 'platform_boots', defaultCol1: '#ff528e', defaultCol2: '#2d243b' },
  { id: 38, label: '👑 Diamond Gala Gown', category: 'female', top: 'sequin_bodice', bottom: 'tulle_gown', layer: 'royal_cape', shoes: 'star_heels', defaultCol1: '#8fc8ff', defaultCol2: '#ffffff' },
  { id: 39, label: '🪩 Disco Idol Set', category: 'classic', top: 'velvet_jacket', bottom: 'high_waist_flare', layer: 'star_cloak', shoes: 'platform_boots', defaultCol1: '#c870ff', defaultCol2: '#7de8ff' },

  // Floor-Length Formal, Bridal & Cultural Gowns (40..49)
  { id: 40, label: 'Midnight Gala Ballgown', category: 'female', top: 'velvet_bodice', bottom: 'floor_ballgown', layer: 'sash', shoes: 'star_heels', defaultCol1: '#1d2754', defaultCol2: '#ffd23f' },
  { id: 41, label: 'Siren Mermaid Gown', category: 'female', top: 'sequin_bodice', bottom: 'mermaid_gown', layer: 'none', shoes: 'star_heels', defaultCol1: '#1f7a8c', defaultCol2: '#89e2e8' },
  { id: 42, label: 'Cathedral Bridal Gown', category: 'female', top: 'lace_bodice', bottom: 'floor_ballgown', layer: 'royal_train', shoes: 'star_heels', defaultCol1: '#fffdf9', defaultCol2: '#f4e6d2' },
  { id: 43, label: 'Olympus Goddess Maxi', category: 'female', top: 'draped_top', bottom: 'column_maxi', layer: 'sash', shoes: 'mary_janes', defaultCol1: '#fff7e8', defaultCol2: '#e6b84c' },
  { id: 44, label: 'Velvet Opera Gown', category: 'female', top: 'corset_top', bottom: 'floor_ballgown', layer: 'back_bow', shoes: 'star_heels', defaultCol1: '#7c1d35', defaultCol2: '#ffd23f' },
  { id: 45, label: 'Starfall Empress Gown', category: 'female', top: 'velvet_bodice', bottom: 'mermaid_gown', layer: 'royal_train', shoes: 'star_heels', defaultCol1: '#31215e', defaultCol2: '#e6c36e' },
  { id: 46, label: 'Imperial Silk Hanfu', category: 'classic', top: 'hanfu_top', bottom: 'hanfu_robe', layer: 'sash', shoes: 'slippers', defaultCol1: '#d9536f', defaultCol2: '#f6d58e' },
  { id: 47, label: 'Kyoto Furisode Kimono', category: 'female', top: 'kimono_top', bottom: 'hanfu_robe', layer: 'back_bow', shoes: 'slippers', defaultCol1: '#c43e6d', defaultCol2: '#ffd8e4' },
  { id: 48, label: 'Noir Trench Overcoat', category: 'male', top: 'trench_top', bottom: 'trench_coat_hem', layer: 'scarf', shoes: 'boots', defaultCol1: '#363b48', defaultCol2: '#1f232c' },
  { id: 49, label: 'Arcane Archmage Robe', category: 'male', top: 'mage_robe_top', bottom: 'hanfu_robe', layer: 'royal_train', shoes: 'boots', defaultCol1: '#372b66', defaultCol2: '#e6c36e' },

  // Streetwear, Athletic, Resort & Everyday Couture (50..55)
  { id: 50, label: 'Tokyo Street Techwear', category: 'classic', top: 'bomber_crop', bottom: 'cargo_pants', layer: 'backpack', shoes: 'platform_boots', defaultCol1: '#232833', defaultCol2: '#50d8c8' },
  { id: 51, label: 'Match-Point Tennis Set', category: 'female', top: 'polo_top', bottom: 'pleated_skirt', layer: 'none', shoes: 'sneakers', defaultCol1: '#ffffff', defaultCol2: '#2d7a5e' },
  { id: 52, label: 'Skater Oversized Fit', category: 'male', top: 'hoodie', bottom: 'wide_cargo', layer: 'none', shoes: 'sneakers', defaultCol1: '#6e7f91', defaultCol2: '#2c3540' },
  { id: 53, label: 'Cozy Autumn Knit Set', category: 'female', top: 'cardigan', bottom: 'pleated_maxi', layer: 'scarf', shoes: 'boots', defaultCol1: '#b86f43', defaultCol2: '#f0dfc4' },
  { id: 54, label: 'Harajuku Pastel Pop', category: 'female', top: 'popstar_crop', bottom: 'tulle_gown', layer: 'back_bow', shoes: 'platform_boots', defaultCol1: '#ffb3d9', defaultCol2: '#9de5ff' },
  { id: 55, label: 'Riviera Resort Linen', category: 'classic', top: 'draped_top', bottom: 'high_waist_flare', layer: 'sash', shoes: 'loafers', defaultCol1: '#f5efe2', defaultCol2: '#6ea8c9' },

  // Fantasy, Historical, Stage & Career (56..63)
  { id: 56, label: 'Victorian Tailcoat', category: 'male', top: 'tailcoat_top', bottom: 'trousers', layer: 'bowtie', shoes: 'loafers', defaultCol1: '#241c38', defaultCol2: '#c9a24b' },
  { id: 57, label: 'Airship Captain Coat', category: 'male', top: 'trench_top', bottom: 'trench_coat_hem', layer: 'royal_cape', shoes: 'boots', defaultCol1: '#5c3424', defaultCol2: '#e6c36e' },
  { id: 58, label: 'Botanical Alchemist', category: 'classic', top: 'apron', bottom: 'pleated_maxi', layer: 'backpack', shoes: 'boots', defaultCol1: '#4d7a58', defaultCol2: '#e6d3b3' },
  { id: 59, label: 'Punk Rebel Leather', category: 'classic', top: 'leather_jacket', bottom: 'cargo_pants', layer: 'bell_collar', shoes: 'platform_boots', defaultCol1: '#242129', defaultCol2: '#d9385f' },
  { id: 60, label: 'Nordic Winter Fur Coat', category: 'classic', top: 'parka', bottom: 'trench_coat_hem', layer: 'scarf', shoes: 'boots', defaultCol1: '#8b3a4c', defaultCol2: '#f7f2eb' },
  { id: 61, label: 'Patisserie Chef Deluxe', category: 'classic', top: 'chef_coat', bottom: 'column_maxi', layer: 'sash', shoes: 'loafers', defaultCol1: '#fffdf9', defaultCol2: '#d97a8c' },
  { id: 62, label: 'Forest Druid Mantle', category: 'classic', top: 'mage_robe_top', bottom: 'column_maxi', layer: 'royal_train', shoes: 'boots', defaultCol1: '#2f5d42', defaultCol2: '#c9a65d' },
  { id: 63, label: 'Solar Paladin Regalia', category: 'male', top: 'tailcoat_top', bottom: 'hanfu_robe', layer: 'royal_train', shoes: 'boots', defaultCol1: '#f4f0e6', defaultCol2: '#e6b83e' },
];

export const OUTFIT_OPTIONS: readonly (readonly [number, string])[] = OUTFIT_PRESETS.map(
  (p) => [p.id, p.label] as const
);

export const OUTFIT_TOP_OPTIONS: readonly OutfitPieceOption[] = [
  { id: 'none', label: '— Bare Fur', style: 'unisex' },
  { id: 'tshirt', label: 'Cozy Tee', style: 'unisex' },
  { id: 'hoodie', label: 'Sweater / Hoodie', style: 'unisex' },
  { id: 'cardigan', label: 'Knit Cardigan', style: 'unisex' },
  { id: 'polo_top', label: 'Crisp Polo Shirt', style: 'unisex' },
  { id: 'blazer', label: 'Tailored Blazer', style: 'male' },
  { id: 'tailcoat_top', label: 'Victorian Tailcoat', style: 'male' },
  { id: 'vest', label: 'Ranger Vest', style: 'male' },
  { id: 'varsity', label: 'Varsity Jacket', style: 'male' },
  { id: 'leather_jacket', label: 'Leather Moto Jacket', style: 'unisex' },
  { id: 'bomber_crop', label: 'Tech Bomber Jacket', style: 'unisex' },
  { id: 'peacoat', label: 'Peacoat', style: 'male' },
  { id: 'trench_top', label: 'Belted Trench Top', style: 'unisex' },
  { id: 'chef_coat', label: 'Double-Breast Chef', style: 'unisex' },
  { id: 'tunic', label: 'Noble Tunic', style: 'male' },
  { id: 'mage_robe_top', label: 'Archmage Robe Top', style: 'unisex' },
  { id: 'hanfu_top', label: 'Imperial Hanfu Top', style: 'unisex' },
  { id: 'blouse', label: 'Ruffled Blouse', style: 'female' },
  { id: 'draped_top', label: 'Goddess Draped Top', style: 'female' },
  { id: 'lace_bodice', label: 'Bridal Lace Bodice', style: 'female' },
  { id: 'velvet_bodice', label: 'Velvet Gown Bodice', style: 'female' },
  { id: 'corset_top', label: 'Laced Bodice', style: 'female' },
  { id: 'sailor_top', label: 'Sailor Top', style: 'female' },
  { id: 'kimono_top', label: 'Yukata Robe', style: 'unisex' },
  { id: 'overalls_bib', label: 'Overalls Bib', style: 'unisex' },
  { id: 'apron', label: 'Apron Top', style: 'female' },
  { id: 'parka', label: 'Fur Parka', style: 'unisex' },
  { id: 'sequin_bodice', label: 'Sequin Glam Bodice', style: 'female' },
  { id: 'velvet_jacket', label: 'Velvet Stage Jacket', style: 'male' },
  { id: 'popstar_crop', label: 'Popstar Crop Hoodie', style: 'female' },
  { id: 'ballerina_leotard', label: 'Ballet Ribbon Bodice', style: 'female' },
];

export const OUTFIT_BOTTOM_OPTIONS: readonly OutfitPieceOption[] = [
  { id: 'none', label: '— None', style: 'unisex' },
  { id: 'trousers', label: 'Tailored Trousers', style: 'male' },
  { id: 'jeans', label: 'Denim Pants', style: 'male' },
  { id: 'shorts', label: 'Meadow Shorts', style: 'male' },
  { id: 'cargo_pants', label: 'Cargo Pants', style: 'male' },
  { id: 'wide_cargo', label: 'Wide Baggy Cargo', style: 'unisex' },
  { id: 'high_waist_flare', label: 'Runway Flares', style: 'unisex' },
  { id: 'pleated_skirt', label: 'Pleated Skirt', style: 'female' },
  { id: 'flared_skirt', label: 'Flared Gown', style: 'female' },
  { id: 'petal_skirt', label: 'Petal Tutu', style: 'female' },
  { id: 'hakama', label: 'Wrap Hem', style: 'unisex' },
  { id: 'sequin_mini', label: 'Sequin Stage Skirt', style: 'female' },
  { id: 'tulle_gown', label: 'Layered Tulle Tutu', style: 'female' },
  // Floor-Length & Maxi Silhouettes
  { id: 'floor_ballgown', label: 'Floor Ballgown', style: 'female' },
  { id: 'mermaid_gown', label: 'Floor Mermaid Gown', style: 'female' },
  { id: 'column_maxi', label: 'Floor Column Maxi', style: 'unisex' },
  { id: 'pleated_maxi', label: 'Floor Pleated Maxi', style: 'female' },
  { id: 'hanfu_robe', label: 'Floor Imperial Robe', style: 'unisex' },
  { id: 'trench_coat_hem', label: 'Floor Overcoat Hem', style: 'unisex' },
];

export const OUTFIT_LAYER_OPTIONS: readonly OutfitPieceOption[] = [
  { id: 'none', label: '— None', style: 'unisex' },
  { id: 'scarf', label: 'Cozy Scarf', style: 'unisex' },
  { id: 'bell_collar', label: 'Golden Bell Collar', style: 'unisex' },
  { id: 'bowtie', label: 'Crisp Bowtie', style: 'male' },
  { id: 'necktie', label: 'Scholar Tie', style: 'male' },
  { id: 'cape', label: 'Hero Cape', style: 'unisex' },
  { id: 'royal_cape', label: 'Royal Cloak', style: 'male' },
  { id: 'royal_train', label: 'Floor Royal Train', style: 'unisex' },
  { id: 'star_cloak', label: 'Starlight Cloak', style: 'unisex' },
  { id: 'backpack', label: 'Explorer Pack', style: 'unisex' },
  { id: 'back_bow', label: 'Ribbon Back Bow', style: 'female' },
  { id: 'fairy_wings', label: 'Fairy Wings', style: 'female' },
  { id: 'angel_wings', label: 'Angel Wings', style: 'unisex' },
  { id: 'sash', label: 'Waist Sash', style: 'female' },
];

export const OUTFIT_SHOE_OPTIONS: readonly OutfitPieceOption[] = [
  { id: 'none', label: 'Bare Paws', style: 'unisex' },
  { id: 'sneakers', label: 'Sneakers', style: 'unisex' },
  { id: 'boots', label: 'Ranger Boots', style: 'male' },
  { id: 'loafers', label: 'Dress Loafers', style: 'male' },
  { id: 'mary_janes', label: 'Mary Janes', style: 'female' },
  { id: 'slippers', label: 'Plush Slippers', style: 'female' },
  { id: 'star_heels', label: 'Glam Star Heels', style: 'female' },
  { id: 'platform_boots', label: 'Idol Platforms', style: 'unisex' },
];

export const OUT_PATTERN_OPTIONS = [
  ['solid', 'Solid Couture'],
  ['polka', 'Polka Dots'],
  ['plaid', 'Tartan Plaid'],
  ['stars', 'Starlight Print'],
  ['hearts', 'Sweet Hearts'],
  ['stripes', 'Boutique Stripes'],
  ['floral', 'Botanical Floral'],
  ['damask', 'Royal Damask'],
  ['galaxy', 'Nebula Galaxy'],
  ['chevron', 'Art Chevron'],
  ['lace', 'Ivory Lace'],
  ['checkered', 'Atelier Check'],
] as const;

export const FABRIC_FINISH_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'cotton', label: 'Cotton' },
  { id: 'silk', label: 'Silk Satin' },
  { id: 'velvet', label: 'Plush Velvet' },
  { id: 'denim', label: 'Denim' },
  { id: 'knit', label: 'Cozy Knit' },
  { id: 'leather', label: 'Leather' },
  { id: 'metallic', label: 'Metallic Foil' },
] as const;

export const NECKLINE_OPTIONS = [
  { id: 'auto', label: 'Default' },
  { id: 'crew', label: 'Crew Collar' },
  { id: 'ruffle', label: 'Ruffled Lace' },
  { id: 'fur', label: 'Fur Trim' },
  { id: 'gold', label: 'Gold Collar' },
  { id: 'sailor', label: 'Sailor Collar' },
] as const;

export const SLEEVE_CUT_OPTIONS = [
  { id: 'auto', label: 'Default' },
  { id: 'sleeveless', label: 'Sleeveless' },
  { id: 'short', label: 'Short Sleeve' },
  { id: 'puff', label: 'Puff Sleeve' },
  { id: 'long', label: 'Tailored Long' },
  { id: 'bell', label: 'Draped Bell' },
] as const;

export interface WingStyleOption {
  id: string;
  label: string;
  icon: string;
  transformTitle: string;
  motif: string;
  defaultCol1: string;
  defaultCol2: string;
  defaultGlow: string;
  defaultOpacity: number;
  defaultIridescent: boolean;
  desc: string;
}

export const WING_STYLE_OPTIONS: WingStyleOption[] = [
  {
    id: 'fairy',
    label: 'Fairy Gossamer',
    icon: '🧚',
    transformTitle: 'Fairy Power!',
    motif: '✨',
    defaultCol1: '#ff9be0',
    defaultCol2: '#fff2a6',
    defaultGlow: '#ff69b4',
    defaultOpacity: 0.72,
    defaultIridescent: true,
    desc: 'Luminous multi-lobed gossamer wings with glowing filigree veins.',
  },
  {
    id: 'angel',
    label: 'Angel Feathers',
    icon: '🕊️',
    transformTitle: 'Seraphim Ascent!',
    motif: '🪶',
    defaultCol1: '#f8fbff',
    defaultCol2: '#f4d57b',
    defaultGlow: '#bfe8ff',
    defaultOpacity: 0.94,
    defaultIridescent: false,
    desc: 'Tiered celestial feathered pinions tipped with sunlit gold.',
  },
  {
    id: 'dragon',
    label: 'Dragon Membrane',
    icon: '🐉',
    transformTitle: 'Dragon Ignite!',
    motif: '🔥',
    defaultCol1: '#b8253a',
    defaultCol2: '#331c24',
    defaultGlow: '#ff7b39',
    defaultOpacity: 0.9,
    defaultIridescent: false,
    desc: 'Scalloped wyvern membranes framed by curved bone spars & talons.',
  },
  {
    id: 'butterfly',
    label: 'Swallowtail',
    icon: '🦋',
    transformTitle: 'Butterfly Bloom!',
    motif: '🦋',
    defaultCol1: '#64d8ff',
    defaultCol2: '#3c3499',
    defaultGlow: '#b8f4ff',
    defaultOpacity: 0.78,
    defaultIridescent: true,
    desc: 'Arched swallowtail forewings & delicate trailing hindwings.',
  },
  {
    id: 'crystal',
    label: 'Crystal Prism',
    icon: '💎',
    transformTitle: 'Crystal Shine!',
    motif: '💎',
    defaultCol1: '#a6e8ff',
    defaultCol2: '#d8b4fe',
    defaultGlow: '#ffffff',
    defaultOpacity: 0.72,
    defaultIridescent: true,
    desc: 'Floating faceted prism blades refracting rainbow light.',
  },
  {
    id: 'phoenix',
    label: 'Phoenix Flame',
    icon: '🔥',
    transformTitle: 'Phoenix Rise!',
    motif: '🔥',
    defaultCol1: '#ff6e2b',
    defaultCol2: '#ffd23f',
    defaultGlow: '#ff3b5c',
    defaultOpacity: 0.88,
    defaultIridescent: false,
    desc: 'Sweeping layered solar flame plumes blazing with golden embers.',
  },
  {
    id: 'moth',
    label: 'Luna Moth',
    icon: '🌙',
    transformTitle: 'Moonlight Drift!',
    motif: '🌙',
    defaultCol1: '#c8f7dc',
    defaultCol2: '#f4e8b8',
    defaultGlow: '#8ef5c8',
    defaultOpacity: 0.86,
    defaultIridescent: true,
    desc: 'Plush velvety moonlit wings with graceful ribbon-tail streamers.',
  },
  {
    id: 'petal',
    label: 'Flora Petal',
    icon: '🌸',
    transformTitle: 'Blossom Power!',
    motif: '🌸',
    defaultCol1: '#ffb3d6',
    defaultCol2: '#7bd88f',
    defaultGlow: '#ffe0ef',
    defaultOpacity: 0.82,
    defaultIridescent: true,
    desc: 'Sculpted blossom petals fanning outward like a spring garden.',
  },
  {
    id: 'starlight',
    label: 'Stellar Orbit',
    icon: '⭐',
    transformTitle: 'Starlight Soar!',
    motif: '⭐',
    defaultCol1: '#7c65f5',
    defaultCol2: '#ffd966',
    defaultGlow: '#c9b8ff',
    defaultOpacity: 0.84,
    defaultIridescent: true,
    desc: 'Crescent astral wings crowned with glowing golden orbit rings.',
  },
  {
    id: 'tech',
    label: 'Prism Tech',
    icon: '🔷',
    transformTitle: 'Prism Pulse!',
    motif: '⚡',
    defaultCol1: '#22d3ee',
    defaultCol2: '#7c3aed',
    defaultGlow: '#a5f3fc',
    defaultOpacity: 0.68,
    defaultIridescent: true,
    desc: 'Angular holographic cyber wings encased in luminous neon ribs.',
  },
  {
    id: 'bat',
    label: 'Nightfall Bat',
    icon: '🦇',
    transformTitle: 'Nightfall Rise!',
    motif: '🦇',
    defaultCol1: '#2b2040',
    defaultCol2: '#7b4397',
    defaultGlow: '#c084fc',
    defaultOpacity: 0.94,
    defaultIridescent: false,
    desc: 'Sleek sculpted gothic nocturne membranes with velvet glow trim.',
  },
  {
    id: 'cloud',
    label: 'Cloud Plume',
    icon: '☁️',
    transformTitle: 'Cirrus Wings!',
    motif: '☁️',
    defaultCol1: '#f4fbff',
    defaultCol2: '#9eeeff',
    defaultGlow: '#8fd5ff',
    defaultOpacity: 0.92,
    defaultIridescent: false,
    desc: 'Classic soft airy sky-cloud pinions glowing with gentle mist.',
  },
];

export const WING_SHAPE_OPTIONS = [
  { id: 'classic', label: 'Classic', desc: 'Balanced arched silhouette' },
  { id: 'swept', label: 'Swept Back', desc: 'Sleek aerodynamic angle' },
  { id: 'wide', label: 'Regal Wide', desc: 'Broad majestic wingspan' },
  { id: 'pointed', label: 'Sharp Tip', desc: 'Elongated fantasy points' },
  { id: 'double', label: 'Double Tier', desc: 'Layered upper & lower pair' },
  { id: 'delicate', label: 'Delicate', desc: 'Dainty petite fairy span' },
] as const;

export const WING_COLOR_SWATCHES = [
  '#f8fbff',
  '#ff9be0',
  '#ff5e9e',
  '#b8253a',
  '#ff7b39',
  '#ffd23f',
  '#c8f7dc',
  '#4ade80',
  '#64d8ff',
  '#2563eb',
  '#7c65f5',
  '#c084fc',
  '#2b2040',
  '#1b263b',
  '#f4d57b',
  '#14b8a6',
] as const;

export function getWingStyleDef(wingStyle?: string): WingStyleOption {
  return WING_STYLE_OPTIONS.find((w) => w.id === wingStyle) || WING_STYLE_OPTIONS[11]; // default 'cloud'
}

export interface WingOutfitOption {
  id: string;
  wingStyle: string;
  label: string;
  femaleLabel: string;
  maleLabel: string;
  icon: string;
  accLabel: string;
  femaleAccLabel: string;
  maleAccLabel: string;
  defaultCol1: string;
  defaultCol2: string;
  defaultGlow: string;
  hidesBelly: boolean;
  desc: string;
  femaleDesc: string;
  maleDesc: string;
}

export const WING_OUTFIT_OPTIONS: WingOutfitOption[] = [
  {
    id: 'fairy_gossamer',
    wingStyle: 'fairy',
    label: 'Gossamer Bloom',
    femaleLabel: 'Gossamer Petal Dress',
    maleLabel: 'Fae Ranger Doublet',
    icon: '🧚',
    accLabel: 'Dewdrop tiara, pearl wristlets & ribbon anklets',
    femaleAccLabel: 'Dewdrop tiara, pearl wristlets & satin winged slippers',
    maleAccLabel: 'Leaf-gold circlet, ranger vambraces & winged boots',
    defaultCol1: '#f472b6',
    defaultCol2: '#fde68a',
    defaultGlow: '#ff69b4',
    hidesBelly: true,
    desc: 'Petal-scalloped fairy bodice, layered sheer peplum skirt & ribbon choker.',
    femaleDesc: 'Sweetheart petal corset with double-tier sheer gossamer petal skirt.',
    maleDesc: 'Fitted fae doublet with diagonal leaf-gold baldric & split coat-tails.',
  },
  {
    id: 'seraphim_robe',
    wingStyle: 'angel',
    label: 'Seraphim Choir',
    femaleLabel: 'Seraphim Choir Gown',
    maleLabel: 'Archangel Plate',
    icon: '🕊️',
    accLabel: 'Floating golden halo, gilded cuffs & ankle wings',
    femaleAccLabel: 'Floating golden halo, feather wristlets & winged slippers',
    maleAccLabel: 'Double sunburst halo, gilded gauntlets & knight greaves',
    defaultCol1: '#f8fbff',
    defaultCol2: '#f4d57b',
    defaultGlow: '#bfe8ff',
    hidesBelly: true,
    desc: 'Celestial ivory tunic with crossed golden baldric sash & feathered pauldrons.',
    femaleDesc: 'Graceful ivory-and-gold celestial dress with pleated hem & light trim.',
    maleDesc: 'Broad archangel cuirass, crossed golden baldric, pauldrons & war tabards.',
  },
  {
    id: 'wyvern_armor',
    wingStyle: 'dragon',
    label: 'Wyvern Scale Mail',
    femaleLabel: 'Wyvern Valkyrie Mail',
    maleLabel: 'Wyvern Knight Armor',
    icon: '🐉',
    accLabel: 'Curved dragon horns, clawed vambraces & scale greaves',
    femaleAccLabel: 'Slender swept horns, scale cuffs & pointed ankle boots',
    maleAccLabel: 'Massive curved horns, clawed gauntlets & tall shin greaves',
    defaultCol1: '#7f1d1d',
    defaultCol2: '#e6c36e',
    defaultGlow: '#ff7b39',
    hidesBelly: true,
    desc: 'Sculpted ember-scale cuirass with bone-ridged pauldrons & hip tassets.',
    femaleDesc: 'Fitted drake-scale corset-plate with sharp flared hip-fins.',
    maleDesc: 'Heavy wyvern breastplate, spiked pauldrons & armored hip tassets.',
  },
  {
    id: 'swallowtail_gown',
    wingStyle: 'butterfly',
    label: 'Swallowtail Silk',
    femaleLabel: 'Swallowtail Silk Dress',
    maleLabel: 'Swallowtail Tailcoat',
    icon: '🦋',
    accLabel: 'Dew-tipped antennae, silk wristlets & bow anklets',
    femaleAccLabel: 'Curled dew antennae, silk wristlets & ribbon anklets',
    maleAccLabel: 'Swept crest antennae, noble cuffs & buckled boots',
    defaultCol1: '#38bdf8',
    defaultCol2: '#3c3499',
    defaultGlow: '#b8f4ff',
    hidesBelly: true,
    desc: 'Iridescent silk bodice crowned with arched twin swallowtail coat-tails.',
    femaleDesc: 'Flowing silk bodice with pleated skirt & twin trailing swallowtails.',
    maleDesc: 'High-collared noble coat-vest with structured twin swallowtail tails.',
  },
  {
    id: 'prism_regalia',
    wingStyle: 'crystal',
    label: 'Prism Shard',
    femaleLabel: 'Prism Shard Gown',
    maleLabel: 'Prism Bastion Armor',
    icon: '💎',
    accLabel: 'Orbiting prism crown, crystal gauntlets & faceted anklets',
    femaleAccLabel: 'Floating diamond crown, crystal wristlets & prism anklets',
    maleAccLabel: 'Spiked shard crown, crystal gauntlets & faceted boots',
    defaultCol1: '#7dd3fc',
    defaultCol2: '#c084fc',
    defaultGlow: '#ffffff',
    hidesBelly: true,
    desc: 'Faceted crystalline cuirass framed by floating diamond shoulder shards.',
    femaleDesc: 'Faceted crystal-corset bodice with shimmering flared shard skirt.',
    maleDesc: 'Broad crystal cuirass with twin floating shoulder monoliths & plates.',
  },
  {
    id: 'solar_plume',
    wingStyle: 'phoenix',
    label: 'Solar Ember',
    femaleLabel: 'Solar Flame Gown',
    maleLabel: 'Phoenix Sovereign Mail',
    icon: '🔥',
    accLabel: 'Flame sun-diadem, gilded ember cuffs & gold greaves',
    femaleAccLabel: 'Sunburst diadem, golden wristlets & ember slippers',
    maleAccLabel: 'Tall spiked sun-crown, gilded gauntlets & heavy greaves',
    defaultCol1: '#ea580c',
    defaultCol2: '#ffd23f',
    defaultGlow: '#ff3b5c',
    hidesBelly: true,
    desc: 'Blazing royal flame breastplate & tiered sunburst feathered hip mantle.',
    femaleDesc: 'Radiant ember bodice with sweeping layered flame-plume skirt.',
    maleDesc: 'Royal solar breastplate with blazing chest core & split war tabards.',
  },
  {
    id: 'luna_velvet',
    wingStyle: 'moth',
    label: 'Luna Velvet',
    femaleLabel: 'Luna Velvet Dress',
    maleLabel: 'Luna Cloak-Tunic',
    icon: '🌙',
    accLabel: 'Feathered moth antennae, moonlet jewel & velvet cuffs',
    femaleAccLabel: 'Feathered antennae, forehead moonlet & plush slippers',
    maleAccLabel: 'Swept moth-crest antennae, velvet gauntlets & fur boots',
    defaultCol1: '#34d399',
    defaultCol2: '#f4e8b8',
    defaultGlow: '#8ef5c8',
    hidesBelly: true,
    desc: 'Velvet moon-tunic framed by a plush fluffy collar ruff & drifting drape.',
    femaleDesc: 'Velvet dress bodice with plush crescent collar & moon-silk skirt.',
    maleDesc: 'Structured velvet cloak-tunic with broad fur mantle & split drape.',
  },
  {
    id: 'blossom_garb',
    wingStyle: 'petal',
    label: 'Blossom Guardian',
    femaleLabel: 'Blossom Petal Dress',
    maleLabel: 'Spring Warden Haori',
    icon: '🌸',
    accLabel: 'Sakura flower wreath, vine bracers & floral anklets',
    femaleAccLabel: 'Sakura blossom wreath, vine wristlets & floral anklets',
    maleAccLabel: 'Gold-sakura brow circlet, vine bracers & warden boots',
    defaultCol1: '#f9a8d4',
    defaultCol2: '#4ade80',
    defaultGlow: '#ffe0ef',
    hidesBelly: true,
    desc: 'Sculpted spring-petal bodice & scalloped sakura overskirt trimmed in leaf gold.',
    femaleDesc: 'Spring petal corset with lush double-tier blossom skirt & rosette.',
    maleDesc: 'Tailored warden haori-tunic with vine baldric & split robe panels.',
  },
  {
    id: 'astral_vestment',
    wingStyle: 'starlight',
    label: 'Astral Oracle',
    femaleLabel: 'Astral Starlit Gown',
    maleLabel: 'Astral Sage Coat',
    icon: '⭐',
    accLabel: 'Crescent star halo, astrolabe cuffs & constellation anklets',
    femaleAccLabel: 'Crescent tiara halo, astrolabe wristlets & star slippers',
    maleAccLabel: 'Double-ring moon halo, engraved gauntlets & star boots',
    defaultCol1: '#4338ca',
    defaultCol2: '#ffd966',
    defaultGlow: '#c9b8ff',
    hidesBelly: true,
    desc: 'Midnight starry vestment encircled by an orbiting golden planet-ring belt.',
    femaleDesc: 'Fitted starlit corset dress framed by a tilted orbiting moon ring.',
    maleDesc: 'High-collar astral coat-cuirass with waist astrolabe & cloak tails.',
  },
  {
    id: 'cyber_frame',
    wingStyle: 'tech',
    label: 'Prism Harness',
    femaleLabel: 'Prism Flight Suit',
    maleLabel: 'Prism Exo-Harness',
    icon: '🔷',
    accLabel: 'Holographic temple visor, wrist projectors & thruster rings',
    femaleAccLabel: 'Compact holo-visor, neon wrist rings & slim anklets',
    maleAccLabel: 'Full tactical visor, tall antennas & heavy thruster boots',
    defaultCol1: '#0f172a',
    defaultCol2: '#22d3ee',
    defaultGlow: '#a5f3fc',
    hidesBelly: true,
    desc: 'Sleek futuristic flight suit lit with glowing neon circuit ribs & holo-fins.',
    femaleDesc: 'Sleek contoured cyber bodysuit with glowing holo-peplum panels.',
    maleDesc: 'Broad exosuit chestplate with wide shoulder holo-fins & hip pods.',
  },
  {
    id: 'nocturne_coat',
    wingStyle: 'bat',
    label: 'Nocturne Velvet',
    femaleLabel: 'Nocturne Gothic Dress',
    maleLabel: 'Nocturne Vampire Coat',
    icon: '🦇',
    accLabel: 'Bat-wing ear crown, spiked bracers & dusk anklets',
    femaleAccLabel: 'Mini bat-wing tiara, velvet cuffs & buckled anklets',
    maleAccLabel: 'Horned bat war-circlet, spiked vambraces & tall boots',
    defaultCol1: '#2b2040',
    defaultCol2: '#9333ea',
    defaultGlow: '#c084fc',
    hidesBelly: true,
    desc: 'Gothic tailored velvet waistcoat with high scalloped collar & pointed tails.',
    femaleDesc: 'Fitted gothic velvet corset with scalloped collar & bat-petal skirt.',
    maleDesc: 'Sharp vampire waistcoat with high swept collar & pointed tailcoat.',
  },
  {
    id: 'cirrus_tunic',
    wingStyle: 'cloud',
    label: 'Cirrus Sky Tunic',
    femaleLabel: 'Cirrus Puff Dress',
    maleLabel: 'Cirrus Sky-Knight',
    icon: '☁️',
    accLabel: 'Mini nimbus star crown, puffy cuffs & winged anklets',
    femaleAccLabel: 'Floating nimbus star crown, puff cuffs & winged anklets',
    maleAccLabel: 'Gold wind-crest circlet, sky gauntlets & winged tall boots',
    defaultCol1: '#e0f2fe',
    defaultCol2: '#7dd3fc',
    defaultGlow: '#f4d57b',
    hidesBelly: true,
    desc: 'Breezy sky-blue tunic accented with soft cumulus cloud shoulder puffs & sash.',
    femaleDesc: 'Airy sky bodice dress with soft cumulus puff-skirt & star sash.',
    maleDesc: 'Breezy sky-knight tunic with broad cloud mantle & crossed gold sash.',
  },
];

export function getWingOutfitDef(outfitId?: string, wingStyle?: string): WingOutfitOption {
  if (outfitId && outfitId !== 'auto') {
    const found = WING_OUTFIT_OPTIONS.find((o) => o.id === outfitId);
    if (found) return found;
  }
  const styleKey = wingStyle || 'cloud';
  return WING_OUTFIT_OPTIONS.find((o) => o.wingStyle === styleKey) || WING_OUTFIT_OPTIONS[11];
}

export function resolveWingForm(look: {
  wingGender?: 'auto' | 'female' | 'male';
  merfolkGender?: 'auto' | 'female' | 'male';
  sp?: string;
  out?: number;
  hair?: string;
}): MerfolkForm {
  if (look.wingGender === 'female' || look.wingGender === 'male') {
    return look.wingGender;
  }
  return resolveMerfolkForm(look);
}

export const MERFOLK_UNLOCK_CHAPTER = 6;

export type MerfolkForm = 'female' | 'male';

export interface MerfolkTailStyleOption {
  id: string;
  label: string;
  icon: string;
  motif: string;
  defaultCol1: string;
  defaultCol2: string;
  defaultGlow: string;
  defaultIridescent: boolean;
  desc: string;
}

export const MERFOLK_TAIL_STYLES: MerfolkTailStyleOption[] = [
  {
    id: 'pearl',
    label: 'Royal Pearl',
    icon: '🐚',
    motif: '🫧',
    defaultCol1: '#38bdf8',
    defaultCol2: '#c084fc',
    defaultGlow: '#bae6fd',
    defaultIridescent: true,
    desc: 'Iridescent nacre scales with luminous opal shimmer and pearled waist trim.',
  },
  {
    id: 'coral',
    label: 'Coral Reef',
    icon: '🪸',
    motif: '🪸',
    defaultCol1: '#fb7185',
    defaultCol2: '#fdba74',
    defaultGlow: '#ffe4e6',
    defaultIridescent: true,
    desc: 'Vibrant reef-coral scales crowned with scalloped dorsal ridges and hip fins.',
  },
  {
    id: 'abyssal',
    label: 'Abyssal Glow',
    icon: '🌌',
    motif: '✨',
    defaultCol1: '#1e3a8a',
    defaultCol2: '#06b6d4',
    defaultGlow: '#67e8f9',
    defaultIridescent: true,
    desc: 'Midnight deep-sea scales lit by bioluminescent fin ribs and pulsing glow beads.',
  },
  {
    id: 'kelp',
    label: 'Emerald Tide',
    icon: '🌿',
    motif: '🍃',
    defaultCol1: '#0d9488',
    defaultCol2: '#4ade80',
    defaultGlow: '#99f6e4',
    defaultIridescent: false,
    desc: 'Sleek jade-emerald ocean scales edged with flowing sea-leaf fins.',
  },
  {
    id: 'shark',
    label: 'Tide Guardian',
    icon: '🦈',
    motif: '🌊',
    defaultCol1: '#334155',
    defaultCol2: '#94a3b8',
    defaultGlow: '#7dd3fc',
    defaultIridescent: false,
    desc: 'Streamlined athletic scales with bold dorsal spine and sweeping ocean fluke.',
  },
  {
    id: 'golden',
    label: 'Sunlit Royal',
    icon: '👑',
    motif: '⭐',
    defaultCol1: '#0284c7',
    defaultCol2: '#facc15',
    defaultGlow: '#fef08a',
    defaultIridescent: true,
    desc: 'Cerulean royal scales filigreed with antique sunken gold fins and crown trim.',
  },
];

export const MERFOLK_TAIL_SHAPES = [
  { id: 'classic', label: 'Classic Fluke', desc: 'Balanced twin ocean tailfin' },
  { id: 'veil', label: 'Flowing Veil', desc: 'Long silky ribbon fins' },
  { id: 'crescent', label: 'Crescent', desc: 'Swept moon-blade fluke' },
  { id: 'fan', label: 'Royal Fan', desc: 'Broad scalloped fan fin' },
  { id: 'dragon_fin', label: 'Trident Spine', desc: 'Sharp pointed drake fins' },
] as const;

export interface MerfolkOutfitOption {
  id: string;
  label: string;
  recommended: 'both' | MerfolkForm;
  defaultCol1: string;
  defaultCol2: string;
  desc: string;
}

export const MERFOLK_OUTFIT_OPTIONS: MerfolkOutfitOption[] = [
  {
    id: 'pearl_shell',
    label: '🐚 Pearl Shell',
    recommended: 'female',
    defaultCol1: '#f8e1f4',
    defaultCol2: '#f5d47a',
    desc: 'Sculpted twin scallop shells strung with shimmering pearls and a sea-star clasp.',
  },
  {
    id: 'triton_harness',
    label: '🔱 Triton Harness',
    recommended: 'male',
    defaultCol1: '#0ea5e9',
    defaultCol2: '#e6c36e',
    desc: 'Crossed ocean-guardian chest sash, sculpted shoulder fin guard, and brass bracers.',
  },
  {
    id: 'coral_wrap',
    label: '🪸 Coral Wrap',
    recommended: 'both',
    defaultCol1: '#fb7185',
    defaultCol2: '#fde68a',
    desc: 'Woven reef-silk band trimmed with sculpted pink coral and tide beads.',
  },
  {
    id: 'kelp_tunic',
    label: '🌿 Kelp Silk',
    recommended: 'both',
    defaultCol1: '#0f766e',
    defaultCol2: '#a7f3d0',
    desc: 'Draped sea-emerald wrap accented with glowing tide-leaf epaulettes.',
  },
  {
    id: 'golden_regalia',
    label: '👑 Royal Gold',
    recommended: 'both',
    defaultCol1: '#d9a441',
    defaultCol2: '#fef3c7',
    desc: 'Ornate sunken-kingdom breastplate trim, gemstone collar, and armlets.',
  },
  {
    id: 'abyssal_armor',
    label: '🌌 Abyssal Plate',
    recommended: 'male',
    defaultCol1: '#1e293b',
    defaultCol2: '#22d3ee',
    desc: 'Sleek deep-sea cuirass glowing with bioluminescent cyan wave lines.',
  },
  {
    id: 'bubble_silk',
    label: '🫧 Seafoam Veil',
    recommended: 'female',
    defaultCol1: '#bae6fd',
    defaultCol2: '#e0e7ff',
    desc: 'Airy pearlescent seafoam bodice with floating bubble-pearl shoulder drapes.',
  },
  {
    id: 'minimal',
    label: '🌊 Natural Scales',
    recommended: 'male',
    defaultCol1: '#67e8f9',
    defaultCol2: '#facc15',
    desc: 'Bare-shoulder swimmer look with a simple carved shell pendant & armlets.',
  },
];

export const MERFOLK_COLOR_SWATCHES = [
  '#38bdf8',
  '#0284c7',
  '#0d9488',
  '#14b8a6',
  '#4ade80',
  '#1e3a8a',
  '#312e81',
  '#7c3aed',
  '#c084fc',
  '#f472b6',
  '#fb7185',
  '#fb923c',
  '#facc15',
  '#fef3c7',
  '#334155',
  '#94a3b8',
] as const;

export function getMerfolkTailStyleDef(styleId?: string): MerfolkTailStyleOption {
  return MERFOLK_TAIL_STYLES.find((s) => s.id === styleId) || MERFOLK_TAIL_STYLES[0];
}

export function getMerfolkOutfitDef(outfitId: string | undefined, form: MerfolkForm): MerfolkOutfitOption {
  if (outfitId) {
    const found = MERFOLK_OUTFIT_OPTIONS.find((o) => o.id === outfitId);
    if (found) return found;
  }
  return form === 'male' ? MERFOLK_OUTFIT_OPTIONS[1] : MERFOLK_OUTFIT_OPTIONS[0];
}

export function resolveMerfolkForm(look: {
  merfolkGender?: 'auto' | 'female' | 'male';
  sp?: string;
  out?: number;
  hair?: string;
}): MerfolkForm {
  if (look.merfolkGender === 'female' || look.merfolkGender === 'male') {
    return look.merfolkGender;
  }
  if (look.sp === 'human_m') return 'male';
  if (look.sp === 'human_f') return 'female';
  const preset = OUTFIT_PRESETS.find((o) => o.id === look.out);
  if (preset?.category === 'male') return 'male';
  if (preset?.category === 'female') return 'female';
  const hairOpt = HAIR_OPTIONS.find((h) => h.id === look.hair);
  if (hairOpt?.style === 'male') return 'male';
  if (hairOpt?.style === 'female') return 'female';
  return 'female';
}


export interface CustomGarmentDesign {
  id: string;
  name: string;
  createdAt: number;
  top: string;
  bottom: string;
  layer: string;
  shoes: string;
  col1: string;
  col2: string;
  col3: string;
  pattern: string;
  fabricFinish: string;
  neckline: string;
  sleeveCut: string;
  hemScale: number;
  flareScale: number;
  patternScale: number;
}

export const OUTFIT_COLOR_PALETTE = [
  '#2d3250', '#1f2937', '#3c5aa6', '#4c8c62',
  '#8b5e3c', '#b83b5e', '#d94862', '#ff7aa8',
  '#ffa6c9', '#b89eff', '#7bd8ff', '#7bd8a4',
  '#ffd23f', '#f4e3c1', '#ffffff', '#e67e22',
  '#7c1d35', '#1f7a8c', '#31215e', '#2f5d42',
] as const;

export interface ResolvedOutfitParts {
  top: string;
  bottom: string;
  layer: string;
  shoes: string;
  col1: string;
  col2: string;
  col3: string;
  hasCustomMix: boolean;
  legacyOutId: number;
}

export function resolveOutfitParts(look: {
  out?: number;
  outTop?: string;
  outBottom?: string;
  outLayer?: string;
  outShoes?: string;
  outCol1?: string;
  outCol2?: string;
  outCol3?: string;
  ac?: string;
  dye2?: string;
}): ResolvedOutfitParts {
  const outId = look.out ?? 0;
  const preset = OUTFIT_PRESETS[outId] ?? OUTFIT_PRESETS[0];
  const hasCustomMix =
    look.outTop !== undefined ||
    look.outBottom !== undefined ||
    look.outLayer !== undefined ||
    look.outShoes !== undefined;

  const top = hasCustomMix ? look.outTop || 'none' : preset.top;
  const bottom = hasCustomMix ? look.outBottom || 'none' : preset.bottom;
  const layer = hasCustomMix ? look.outLayer || 'none' : preset.layer;
  const shoes = hasCustomMix ? look.outShoes || 'none' : preset.shoes;

  const col1 = look.outCol1 || preset.defaultCol1 || look.ac || '#ff7aa8';
  const col2 = look.outCol2 || preset.defaultCol2 || look.dye2 || '#ffffff';
  const col3 = look.outCol3 || '';

  return {
    top,
    bottom,
    layer,
    shoes,
    col1,
    col2,
    col3,
    hasCustomMix,
    legacyOutId: outId,
  };
}

export interface HairOption {
  id: string;
  label: string;
  style: PieceStyle;
}

export const HAIR_OPTIONS: readonly HairOption[] = [
  { id: 'none', label: '— Natural Fur', style: 'unisex' },
  // Male / Short Styled Cuts
  { id: 'spiky', label: '⚡ Adventurer Spikes', style: 'male' },
  { id: 'quiff', label: '✨ Dapper Swoop', style: 'male' },
  { id: 'curtains', label: '🌿 Soft Curtain Part', style: 'male' },
  { id: 'tousled', label: '🍃 Tousled Curls', style: 'male' },
  { id: 'undercut', label: '🗡️ Wolf Cut', style: 'male' },
  { id: 'pomp', label: '🎸 Cloud Pompadour', style: 'male' },
  { id: 'prince_part', label: '👑 Prince Side-Swept', style: 'male' },
  // Female / Long & Expressive Cuts
  { id: 'bob', label: '🌸 Classic Glossy Bob', style: 'female' },
  { id: 'twintails', label: '🎀 Bouncy Twintails', style: 'female' },
  { id: 'twin_drills', label: '🌀 Royal Twin Drills', style: 'female' },
  { id: 'ponytail', label: '🌟 High Ponytail', style: 'female' },
  { id: 'messy_bun', label: '🥐 Cozy Messy Bun', style: 'female' },
  { id: 'long_wavy', label: '🌊 Flowing Waves', style: 'female' },
  { id: 'space_buns', label: '🍡 Mochi Space Buns', style: 'female' },
  { id: 'braids', label: '🌻 Cottage Braids', style: 'female' },
  { id: 'hime', label: '🌺 Princess Hime Cut', style: 'female' },
  { id: 'pixie_curl', label: '🧚 Fairy Pixie Cut', style: 'female' },
  // Unisex Fluffy, Halo & Glam Styles
  { id: 'braid_crown', label: '🌼 Halo Braid Crown', style: 'unisex' },
  { id: 'glam_waves', label: '💃 Hollywood Glam Waves', style: 'female' },
  { id: 'idol_ponytail', label: '🌟 Popstar Cascade', style: 'female' },
  { id: 'sleek_curtain', label: '✨ Silky Runway Part', style: 'unisex' },
  { id: 'ribbon_halfup', label: '🎀 Half-Up Princess', style: 'female' },
  // Afro, Coily & Protective Natural Styles
  { id: 'signature_afro', label: '👑 Signature Afro', style: 'unisex' },
  { id: 'fluffy_afro', label: '☁️ Cloud Puff Curls', style: 'unisex' },
  { id: 'afro_puffs', label: '🌟 Double Afro Puffs', style: 'unisex' },
  { id: 'afro_puff_high', label: '💫 High Afro Puff', style: 'unisex' },
  { id: 'triple_puffs', label: '🎀 Puff Trio', style: 'unisex' },
  { id: 'heart_afro', label: '💖 Heart Afro', style: 'unisex' },
  { id: 'tapered_fro', label: '✨ Tapered Fro', style: 'unisex' },
  { id: 'hi_top_fade', label: '🔥 Hi-Top Afro', style: 'unisex' },
  { id: 'twist_out', label: '🌀 Twist-Out Fro', style: 'unisex' },
  { id: 'pineapple_fro', label: '🍍 Pineapple Curls', style: 'unisex' },
  { id: 'cornrow_fro', label: '⚡ Cornrow Crown Fro', style: 'unisex' },
  { id: 'cornrows_long', label: '⚡ Braided Cornrows', style: 'unisex' },
  { id: 'bantu_knots', label: '🌺 Bantu Knots', style: 'unisex' },
  { id: 'locs_full', label: '🌿 Full Locs', style: 'unisex' },
  { id: 'locs_swept', label: '🌿 Swept Dreadlocks', style: 'male' },
  { id: 'box_braids', label: '💛 Full Box Braids', style: 'unisex' },
  { id: 'frohawk', label: '⚡ Coily Frohawk', style: 'unisex' },
  { id: 'half_up_afro', label: '🎀 Half-Up Afro Puff', style: 'unisex' },
  { id: 'cornrow_puffs', label: '✨ Cornrow Double Puffs', style: 'unisex' },
  { id: 'fulani_braids', label: '🐚 Fulani Braids', style: 'unisex' },
  { id: 'butterfly_locs', label: '🦋 Butterfly Locs', style: 'unisex' },
  // Reference Chart Signature Styles (Curly, Braided, Fade & Classic)
  { id: 'curly_voluminous', label: '🌀 Voluminous Curls', style: 'female' },
  { id: 'curly_short', label: '🍃 Curly Crop', style: 'male' },
  { id: 'fade_high', label: '🔥 High Curly Fade', style: 'male' },
  { id: 'side_braid', label: '🌾 Side Braid', style: 'female' },
  { id: 'low_ponytail', label: '🌸 Low Ponytail', style: 'female' },
  { id: 'man_bun', label: '🍂 Man Bun', style: 'male' },
  { id: 'buzz_cut', label: '✨ Buzz Cut', style: 'male' },
  { id: 'slick_undercut', label: '💼 Slicked Undercut', style: 'male' },
];

export const AFRO_HAIR_IDS = new Set<string>([
  'signature_afro',
  'fluffy_afro',
  'afro_puffs',
  'afro_puff_high',
  'triple_puffs',
  'heart_afro',
  'tapered_fro',
  'hi_top_fade',
  'twist_out',
  'pineapple_fro',
  'cornrow_fro',
  'cornrows_long',
  'bantu_knots',
  'locs_full',
  'locs_swept',
  'box_braids',
  'frohawk',
  'half_up_afro',
  'cornrow_puffs',
  'fulani_braids',
  'butterfly_locs',
  'fade_high',
]);

export function isAfroHairId(hairId?: string): boolean {
  if (!hairId) return false;
  return AFRO_HAIR_IDS.has(resolveHairStyleId(hairId));
}

export const HAIR_COLOR_PALETTE = [
  '#2b2129', '#3c3a47', '#6e473b', '#8d5b4c',
  '#a64d36', '#d98a4e', '#f2c96b', '#f7e39c',
  '#d6dce8', '#ffffff', '#ff8fb8', '#b89eff',
  '#7bd8e8', '#7bc48d',
] as const;

export function resolveHairColor(hairCol?: string, bodyCol?: string): string {
  if (hairCol) return hairCol;
  const base = (bodyCol || '#ffb3c7').replace('#', '');
  if (base.length !== 6) return '#6e473b';
  const r = Math.max(24, Math.min(245, Math.round(parseInt(base.slice(0, 2), 16) * 0.62)));
  const g = Math.max(18, Math.min(240, Math.round(parseInt(base.slice(2, 4), 16) * 0.56)));
  const b = Math.max(28, Math.min(245, Math.round(parseInt(base.slice(4, 6), 16) * 0.64)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const HAIR_STYLE_ALIASES: Record<string, string> = {
  short_crop: 'curtains',
  long_waves: 'long_wavy',
  wavy_long: 'long_wavy',
  twin_braids: 'braids',
  wolf_cut: 'undercut',
  side_swept: 'prince_part',
  high_pony: 'ponytail',
  long_straight: 'sleek_curtain',
  curly_bob: 'bob',
  afro: 'signature_afro',
  round_afro: 'signature_afro',
  classic_afro: 'signature_afro',
  double_puffs: 'afro_puffs',
  high_puff: 'afro_puff_high',
  hi_top: 'hi_top_fade',
  tapered_afro: 'tapered_fro',
  pineapple: 'pineapple_fro',
  puff_trio: 'triple_puffs',
  locs: 'locs_full',
  dreadlocks: 'locs_swept',
  dreads_swept: 'locs_swept',
  cornrows: 'cornrows_long',
  braided_rows: 'cornrows_long',
  afro_natural: 'signature_afro',
  curly_medium: 'curly_voluminous',
  voluminous_curls: 'curly_voluminous',
  high_fade: 'fade_high',
  side_braided: 'side_braid',
  low_pony: 'low_ponytail',
  buzz: 'buzz_cut',
  undercut_slick: 'slick_undercut',
  coily_mohawk: 'frohawk',
  half_up_fro: 'half_up_afro',
  fulani: 'fulani_braids',
};

export function resolveHairStyleId(hair?: string): string {
  if (!hair || hair === 'none') return 'none';
  return HAIR_STYLE_ALIASES[hair] || hair;
}

export type HairVolumeId = 'sleek' | 'natural' | 'full' | 'lush';
export type HairFitId = 'auto' | 'male' | 'female';

export const HAIR_VOLUME_OPTIONS: readonly [HairVolumeId, string][] = [
  ['sleek', 'Sleek'],
  ['natural', 'Natural'],
  ['full', 'Full'],
  ['lush', 'Lush'],
];

export const HAIR_FIT_OPTIONS: readonly [HairFitId, string][] = [
  ['auto', 'Auto'],
  ['male', 'Male Fit'],
  ['female', 'Female Fit'],
];

export function resolveHairVolumeScale(vol?: string): number {
  switch (vol) {
    case 'sleek':
      return 0.94;
    case 'full':
      return 1.20;
    case 'lush':
      return 1.34;
    default:
      return 1.06;
  }
}

export function resolveHairFitGender(
  hairFit: string | undefined,
  sp: string | undefined,
  hairId?: string,
  fallbackForm?: 'male' | 'female'
): 'male' | 'female' {
  if (hairFit === 'male') return 'male';
  if (hairFit === 'female') return 'female';
  if (sp === 'human_f') return 'female';
  if (sp === 'human_m') return 'male';
  if (fallbackForm === 'male' || fallbackForm === 'female') return fallbackForm;
  const resolvedId = resolveHairStyleId(hairId);
  const opt = HAIR_OPTIONS.find((h) => h.id === resolvedId);
  if (opt?.style === 'female') return 'female';
  if (opt?.style === 'male') return 'male';
  return 'female';
}

export type HairTextureId = 'auto' | 'silky' | 'wavy' | 'curly' | 'coily' | 'feathered' | 'braided';
export type ResolvedHairTextureId = Exclude<HairTextureId, 'auto'>;

export const HAIR_TEXTURE_OPTIONS: readonly [HairTextureId, string][] = [
  ['auto', 'Auto'],
  ['silky', 'Silky'],
  ['wavy', 'Wavy'],
  ['curly', 'Curly'],
  ['coily', 'Coily'],
  ['feathered', 'Feathered'],
  ['braided', 'Braided'],
];

export function resolveHairTexture(hairTex: string | undefined, hairId?: string): ResolvedHairTextureId {
  if (
    hairTex === 'silky' ||
    hairTex === 'wavy' ||
    hairTex === 'curly' ||
    hairTex === 'coily' ||
    hairTex === 'feathered' ||
    hairTex === 'braided'
  ) {
    return hairTex;
  }
  const id = resolveHairStyleId(hairId);
  if (
    id === 'braids' ||
    id === 'braid_crown' ||
    id === 'box_braids' ||
    id === 'cornrows_long' ||
    id === 'fulani_braids' ||
    id === 'side_braid'
  ) {
    return 'braided';
  }
  if (
    id === 'twin_drills' ||
    id === 'tousled' ||
    id === 'pixie_curl' ||
    id === 'curly_voluminous' ||
    id === 'curly_short' ||
    id === 'fade_high'
  ) {
    return 'curly';
  }
  if (id === 'buzz_cut' || AFRO_HAIR_IDS.has(id)) return 'coily';
  if (id === 'long_wavy' || id === 'glam_waves' || id === 'curtains' || id === 'low_ponytail' || id === 'man_bun') {
    return 'wavy';
  }
  if (id === 'spiky' || id === 'quiff' || id === 'pomp' || id === 'undercut' || id === 'idol_ponytail') return 'feathered';
  return 'silky';
}

export type HairGradientId =
  | 'none'
  | 'sunset'
  | 'sakura'
  | 'ocean'
  | 'aurora'
  | 'ember'
  | 'cotton'
  | 'champagne'
  | 'prism';

export interface HairGradientDef {
  id: HairGradientId;
  label: string;
  root: string;
  mid: string;
  tip: string;
}

export const HAIR_GRADIENT_OPTIONS: readonly HairGradientDef[] = [
  { id: 'none', label: 'Custom', root: '', mid: '', tip: '' },
  { id: 'sunset', label: 'Sunset Glow', root: '#8c2d3a', mid: '#ff6e5a', tip: '#ffd166' },
  { id: 'sakura', label: 'Sakura Mist', root: '#5d3448', mid: '#ff85b3', tip: '#ffe4ef' },
  { id: 'ocean', label: 'Ocean Tide', root: '#1a365d', mid: '#2596be', tip: '#8ef6e4' },
  { id: 'aurora', label: 'Aurora Veil', root: '#2e2466', mid: '#7f5af0', tip: '#52f2c4' },
  { id: 'ember', label: 'Ember Ash', root: '#261b1c', mid: '#c83e2b', tip: '#ffa238' },
  { id: 'cotton', label: 'Cotton Candy', root: '#6c9eff', mid: '#cf82ff', tip: '#ff9ec4' },
  { id: 'champagne', label: 'Honey Gold', root: '#553626', mid: '#c7934c', tip: '#f9e5a8' },
  { id: 'prism', label: 'Prism Opal', root: '#ff7aa8', mid: '#b784ff', tip: '#6fd6ff' },
];

export function getHairGradientDef(id?: string): HairGradientDef | null {
  if (!id || id === 'none') return null;
  return HAIR_GRADIENT_OPTIONS.find((g) => g.id === id) || null;
}

export type HairOmbreId = 'none' | 'classic' | 'dip' | 'roots' | 'balayage' | 'underdye' | 'halo';

export const HAIR_OMBRE_OPTIONS: readonly [HairOmbreId, string, string][] = [
  ['none', 'Solid', 'Even tone'],
  ['classic', 'Classic Ombré', 'Smooth fade'],
  ['dip', 'Dip Dye', 'Crisp ends'],
  ['roots', 'Shadow Roots', 'Deep crown'],
  ['balayage', 'Balayage', 'Painted streaks'],
  ['underdye', 'Peekaboo', 'Inner nape glow'],
  ['halo', 'Halo Band', 'Mid-crown ring'],
];

export function resolveHairOmbrePos(pos?: number): number {
  if (typeof pos !== 'number' || !Number.isFinite(pos)) return 0.52;
  return Math.max(0.2, Math.min(0.8, pos));
}

export type HairBraidHighlightId =
  | 'none'
  | 'temple_pair'
  | 'side_accent'
  | 'crown_halo'
  | 'viking_rows'
  | 'beaded_plaits';

export const HAIR_BRAID_HL_OPTIONS: readonly [HairBraidHighlightId, string, string][] = [
  ['none', 'None', 'No braids'],
  ['temple_pair', 'Temple Braids', 'Face framing'],
  ['side_accent', 'Side Plait', 'Asymmetric'],
  ['crown_halo', 'Halo Braid', 'Woven arch'],
  ['viking_rows', 'Warrior Rows', 'Swept ridges'],
  ['beaded_plaits', 'Beaded Plaits', 'Cuffed wisps'],
];

export const BRAID_HIGHLIGHT_PALETTE = [
  '#f4d06f', '#ffe8a8', '#ff9ebb', '#c284ff',
  '#70d2ff', '#7ce8cf', '#ff8c66', '#e8edf5',
  '#d94862', '#8c5a3c', '#2596be', '#1f192b',
] as const;

export const MAKEUP_PALETTE = [
  '#ff7aa8', '#e64980', '#d94862', '#a62c53',
  '#ff9ebb', '#ff9e7d', '#ffd23f', '#c284ff',
  '#8c6eff', '#70d2ff', '#4fd1c5', '#52b788',
  '#fff0d6', '#8d5b4c', '#4a3548', '#1f192b',
] as const;

export const EYESHADOW_OPTIONS = [
  ['none', '— Natural Lid'],
  ['shimmer', '✨ Soft Shimmer'],
  ['smoky', '🖤 Velvet Smoky'],
  ['sunset_cut', '🌅 Cut Crease'],
  ['starlit', '🌟 Glitter Pop'],
  ['pastel_wing', '🦋 Pastel Halo'],
] as const;

export const EYELINER_OPTIONS = [
  ['none', '— Clean Lash'],
  ['classic', '✏️ Crisp Line'],
  ['winged', '🦋 Cat Wing'],
  ['idol_lash', '🌟 Fluffy Lashes'],
  ['dramatic', '🖤 Double Wing'],
] as const;

export const BROW_OPTIONS = [
  ['soft', '🌿 Soft Arch'],
  ['arched', '✨ Glam High Arch'],
  ['fluffy', '☁️ Feathered Brow'],
  ['bold', '🖋️ Defined Editorial'],
] as const;

export const LIP_STYLE_OPTIONS = [
  ['none', '— Natural Cute'],
  ['tint', '🍓 Berry Stain'],
  ['gloss', '💄 Crystal Gloss'],
  ['ombre_rose', '🌹 Gradient Ombré'],
  ['heart_pop', '💋 Heart Pout'],
] as const;

export const FACE_DECAL_OPTIONS = [
  ['none', '— Clean Skin'],
  ['freckles', '☀️ Sunlit Freckles'],
  ['rhinestones', '💎 Eye Rhinestones'],
  ['star_gems', '⭐ Starlight Gems'],
  ['cheek_hearts', '💖 Cheek Hearts'],
  ['gold_foil', '✨ Golden Dew'],
  ['mermaid_scales', '🧜 Pearl Scales'],
] as const;

export const HAIR_ACC_OPTIONS = [
  ['none', '— No Clip'],
  ['afro_pick', '🪮 Golden Afro Pick'],
  ['headwrap', '🧣 Satin Headwrap'],
  ['satin_bandana', '🎀 Knotted Bandana'],
  ['cowrie_crown', '🐚 Cowrie Shell Halo'],
  ['gold_cuffs', '✨ Gold Hair Cuffs'],
  ['scrunchies', '☁️ Plush Scrunchies'],
  ['hibiscus', '🌺 Tropical Hibiscus'],
  ['halo_beads', '📿 Temple Hair Beads'],
  ['side_bow', '🎀 Side Silk Bow'],
  ['pearl_clips', '🦪 Pearl Bobby Pins'],
  ['star_pins', '⭐ Celestial Pins'],
  ['tiara', '👑 Crystal Tiara'],
  ['flower_crown', '🌸 Blossom Wreath'],
  ['velvet_band', '〰️ Velvet Headband'],
  ['butterfly_clips', '🦋 Butterfly Clips'],
] as const;

export const EYEWEAR_OPTIONS = [
  ['none', '— None'],
  ['round', '👓 Wire Rounds'],
  ['shades', '😎 Aviator Shades'],
  ['heart_shades', '💕 Heart Shades'],
  ['star_shades', '⭐ Popstar Shades'],
  ['cat_eye', '🐱 Parisian Cat-Eye'],
  ['monocle', '🧐 Golden Monocle'],
  ['sleep_mask', '😴 Cozy Eye Mask'],
] as const;

export const EYEWEAR_COLOR_PALETTE = [
  '#2d243b', '#ffd23f', '#ff7aa8', '#e64980', '#70d2ff',
  '#b89eff', '#ffffff', '#c9a27e', '#52d1a0', '#191624',
] as const;

export const NECK_ACC_OPTIONS = [
  ['none', '— None'],
  ['pearl_necklace', '🦪 Pearl Strand'],
  ['ribbon_choker', '🎀 Velvet Choker'],
  ['gem_pendant', '💎 Tear Pendant'],
  ['heart_locket', '💖 Gold Locket'],
  ['gold_chain', '⛓️ Idol Chain'],
] as const;

export function resolveEyewearId(look: { eyewear?: string; face?: number }): string {
  if (look.eyewear !== undefined) return look.eyewear || 'none';
  if (look.face === 1) return 'round';
  if (look.face === 2) return 'shades';
  return 'none';
}

export const FACE_OPTIONS = [
  [0, 'None'],
  [1, '👓 Wire Glasses'],
  [2, '😎 Cool Shades'],
  [3, '🌸 Cheerful Blush'],
  [4, '✨ Star Freckles'],
] as const;

export interface HouseDecorThemeDef {
  id: 'storybook' | 'paris_glam' | 'starlight_loft' | 'sakura_blossom' | 'mint_bakery' | 'sunlit_boho';
  label: string;
  swatch: string;
  desc: string;
  warmWall: number;
  kitchenWall: number;
  diningWall: number;
  bedroomWall: number;
  studyWall: number;
  bathWall: number;
  atelierWall: number;
  teaLoftWall: number;
  oakFloor: number;
  walnutFloor: number;
  lavenderFloor: number;
  wainscot: number;
  stairRunner: number;
  sofa: number;
  pastelAccent: number;
  crimsonVelvet: number;
}

export const HOUSE_DECOR_THEMES: readonly HouseDecorThemeDef[] = [
  {
    id: 'storybook',
    label: '🏡 Storybook Cream',
    swatch: '#ffe9d2',
    desc: 'Warm sunlit plaster, honey oak floors, and roseberry runner.',
    warmWall: 0xfff5e8,
    kitchenWall: 0xfff9ee,
    diningWall: 0xfdecd9,
    bedroomWall: 0xf7ebf9,
    studyWall: 0xeee0cf,
    bathWall: 0xe6f6f9,
    atelierWall: 0xfef0e6,
    teaLoftWall: 0xebeff7,
    oakFloor: 0xc8956e,
    walnutFloor: 0x8a583b,
    lavenderFloor: 0xd5ab8f,
    wainscot: 0xd7ae8d,
    stairRunner: 0xd85e88,
    sofa: 0xffe0ea,
    pastelAccent: 0xffb8cf,
    crimsonVelvet: 0xb64166,
  },
  {
    id: 'paris_glam',
    label: '💖 Parisian Boutique',
    swatch: '#ff9ec4',
    desc: 'Blush macaron walls, champagne oak floors, and rose-gold velvet.',
    warmWall: 0xffe8f1,
    kitchenWall: 0xfff1f6,
    diningWall: 0xfcdde9,
    bedroomWall: 0xfbe2f4,
    studyWall: 0xf3dce6,
    bathWall: 0xf5e8f6,
    atelierWall: 0xffe4f0,
    teaLoftWall: 0xf6e6f2,
    oakFloor: 0xdcb89e,
    walnutFloor: 0x9b6b5c,
    lavenderFloor: 0xe6c8d8,
    wainscot: 0xf2dce4,
    stairRunner: 0xe85a98,
    sofa: 0xffd1e6,
    pastelAccent: 0xff8fbd,
    crimsonVelvet: 0xc93b7b,
  },
  {
    id: 'starlight_loft',
    label: '🌌 Starlight Velvet',
    swatch: '#7c6de6',
    desc: 'Twilight plum-periwinkle walls, espresso timber, and indigo silk.',
    warmWall: 0xd5cff2,
    kitchenWall: 0xdce0f6,
    diningWall: 0xc9c3ea,
    bedroomWall: 0xc6bae8,
    studyWall: 0xbeb7de,
    bathWall: 0xc3ddf0,
    atelierWall: 0xd0c6f0,
    teaLoftWall: 0xbcc5e6,
    oakFloor: 0x735b78,
    walnutFloor: 0x4b3b54,
    lavenderFloor: 0x8d7ca8,
    wainscot: 0x8c7ca3,
    stairRunner: 0x6f5ed9,
    sofa: 0xbfb2f0,
    pastelAccent: 0x9f8cf2,
    crimsonVelvet: 0x5c47b3,
  },
  {
    id: 'sakura_blossom',
    label: '🌸 Sakura Matcha',
    swatch: '#ffb7d0',
    desc: 'Soft petal plaster, tatami bamboo wood, and matcha sage upholstery.',
    warmWall: 0xfff0f4,
    kitchenWall: 0xf5f9ee,
    diningWall: 0xffeef2,
    bedroomWall: 0xfdebf3,
    studyWall: 0xf2efe2,
    bathWall: 0xe9f6ef,
    atelierWall: 0xfff0f5,
    teaLoftWall: 0xeff6ea,
    oakFloor: 0xd8c398,
    walnutFloor: 0x9a825c,
    lavenderFloor: 0xe2d2b5,
    wainscot: 0xbcc79e,
    stairRunner: 0xe87fa6,
    sofa: 0xd9ecd0,
    pastelAccent: 0xffa6c6,
    crimsonVelvet: 0x6ba67a,
  },
  {
    id: 'mint_bakery',
    label: '🧁 Mint Patisserie',
    swatch: '#7de0d0',
    desc: 'Pistachio cream walls, bleached birch timber, and sky macaron trim.',
    warmWall: 0xeaf9f4,
    kitchenWall: 0xf2fcf8,
    diningWall: 0xe6f7f5,
    bedroomWall: 0xecf6fc,
    studyWall: 0xe6f2ee,
    bathWall: 0xe0f8fa,
    atelierWall: 0xf0faf6,
    teaLoftWall: 0xeaf3fa,
    oakFloor: 0xdec4a4,
    walnutFloor: 0xaa8664,
    lavenderFloor: 0xcce3dc,
    wainscot: 0x9bd6c8,
    stairRunner: 0x45b8aa,
    sofa: 0xc7f2e8,
    pastelAccent: 0x7be0d2,
    crimsonVelvet: 0x3b8f9c,
  },
  {
    id: 'sunlit_boho',
    label: '🌻 Sunlit Terracotta',
    swatch: '#f3b363',
    desc: 'Apricot plaster, warm walnut parquet, and saffron botanicals.',
    warmWall: 0xfff0da,
    kitchenWall: 0xfff5e4,
    diningWall: 0xfde2c4,
    bedroomWall: 0xfae6d2,
    studyWall: 0xf2d9be,
    bathWall: 0xf0ece0,
    atelierWall: 0xfdebd4,
    teaLoftWall: 0xf7e8d6,
    oakFloor: 0xc68252,
    walnutFloor: 0x7e482b,
    lavenderFloor: 0xd49c74,
    wainscot: 0xc27e54,
    stairRunner: 0xd96b43,
    sofa: 0xffd7a3,
    pastelAccent: 0xf2a462,
    crimsonVelvet: 0xb85235,
  },
];

// 12 Magic Trails
export const AURA_OPTIONS = [
  [0, 'None'],
  [1, '✨ Sparkle Trail'],
  [2, '💗 Heart Bubbles'],
  [3, '🌸 Blossom Petals'],
  [4, '🔥 Firefly Embers'],
  [5, '🫧 Ocean Bubbles'],
  [6, '❄️ Snowflakes'],
  [7, '🎵 Music Notes'],
  [8, '🍃 Autumn Leaves'],
  [9, '🌈 Rainbow Motes'],
  [10, '🍯 Honey Drops'],
  [11, '🌌 Stardust Aurora'],
] as const;

// 12 Emotes
export const EMOTE_OPTIONS = [
  ['wave', '👋 Wave'],
  ['twirl', '🩰 Twirl'],
  ['sleep', '💤 Sleep'],
  ['dance', '💃 Happy Dance'],
  ['bow', '🙇 Gentle Bow'],
  ['cheer', '🙌 Big Cheer'],
  ['ponder', '🤔 Ponder'],
  ['wink', '😉 Cozy Wink'],
  ['float', '🎈 Floating'],
  ['whistle', '🎶 Whistle'],
  ['yawn', '🥱 Mochi Yawn'],
  ['hug', '🤗 Hush Hug'],
] as const;

// 13 Spells in Mochi Meadows 2
export const MAGIC_SPELLS = [
  { id: 'star_sense', icon: '✨', name: 'Star Sense', cost: 20, unlockChapter: 0, desc: 'Crowns Mochi with orbiting stars, illuminates treasures, and reveals nearby Echoes & Diary Pages.' },
  { id: 'cloud_wings', icon: '☁️', name: 'Cloud Wings', cost: 15, unlockChapter: 0, desc: 'Soar skyward on a wind shockwave, or dive-land in a petal gust that shakes trees for coins.' },
  { id: 'glimmer_step', icon: '⚡', name: 'Glimmer Step', cost: 10, unlockChapter: 0, desc: 'Smart-blink across obstacles and streams while scooping up gems along your starlight path.' },
  { id: 'frost_bridge', icon: '❄️', name: 'Frost Bridge', cost: 35, unlockChapter: 0, desc: 'Projects a forward ice bridge across water and shields Mochi with orbiting speed-skating crystals.' },
  { id: 'tide_song', icon: '🌊', name: 'Tide Song', cost: 30, unlockChapter: 0, desc: 'Opens shoreline seashells & wakes waves for bonus pearls while boosting swim speed & infinite air.' },
  { id: 'moon_pull', icon: '🧲', name: 'Moon Pull', cost: 30, unlockChapter: 0, desc: 'Magnetically pulls distant gems, pearls, feathers & quest items while shaking loose coins from groves.' },
  { id: 'bloom', icon: '🌸', name: 'Bloom', cost: 25, unlockChapter: 0, desc: 'Plants wildflowers permanently, shakes trees for coins, leaves flower footsteps & refills stamina/air.' },
  { id: 'hush_hug', icon: '🤗', name: 'Hush Hug', cost: 10, unlockChapter: 0, desc: 'Soothes Hollows, draws nearby villagers in for a cheer & coin gift, and orbits hearts for faster regen.' },
  { id: 'ember_warmth', icon: '🔥', name: 'Ember Warmth', cost: 25, unlockChapter: 0, desc: 'Shatters brittle mossy boulders into coins, melts ice, clears snow, and grants blazing speed.' },
  { id: 'echo_call', icon: '🔔', name: 'Echo Call', cost: 20, unlockChapter: 0, desc: 'Collects nearby Memory Echoes & Moon Diary Pages into your Journal and points sonar across the map.' },
  { id: 'dreamwalk', icon: '🌙', name: 'Dreamwalk', cost: 40, unlockChapter: 0, desc: 'Turn ghostly to phase right through trees and rocks with comet speed, or step onto the Moon Road.' },
  { id: 'dawn_break', icon: '🌅', name: 'Dawn Break', cost: 45, unlockChapter: 0, desc: 'Unleashes a golden sunrise that blooms flora, melts ice, shakes trees, clears storms & magnetizes stars.' },
  { id: 'teleport', icon: '🌀', name: 'Song of Teleportation', cost: 25, unlockChapter: 0, desc: 'Sing a resonant warp melody to fast-travel to any unlocked town center you have already visited.' },
];

// Spell Harmonies (Synergies triggered when casting 2 spells in quick succession)
export const SPELL_HARMONIES = [
  { name: 'Lily Path', spells: ['Bloom', 'Tide Song'], desc: 'Creates a bridge of floating water lilies across open ocean.' },
  { name: 'Hot Spring', spells: ['Frost Bridge', 'Ember Warmth'], desc: 'Forms a steaming thermal pool that rapidly rejuvenates stamina and oxygen.' },
  { name: 'Echo Magnet', spells: ['Moon Pull', 'Echo Call'], desc: 'Pulls distant collectibles and Echoes from across the entire screen.' },
  { name: 'Sunrise Lift', spells: ['Cloud Wings', 'Dawn Break'], desc: 'A blazing updraft catapults you to high cloud platforms with zero mana cost.' },
  { name: 'Comet Hop', spells: ['Glimmer Step', 'Star Sense'], desc: 'A colossal leap that lands directly beside the closest hidden treasure.' },
  { name: 'Lullaby Veil', spells: ['Dreamwalk', 'Hush Hug'], desc: 'Casts a tranquil celestial aura that soothes every Hollow in the area.' },
  { name: 'Frost Glow', spells: ['Frost Bridge', 'Star Sense'], desc: 'Ice sheets illuminate with glowing constellations guiding the path.' },
  { name: 'Thermal Breeze', spells: ['Ember Warmth', 'Cloud Wings'], desc: 'Leaves a trail of warm embers allowing continuous free gliding.' },
  { name: 'Rain Roots', spells: ['Bloom', 'Ember Warmth'], desc: 'Accelerates garden plant growth and blooms rare rainbow hybrid flowers.' },
  { name: 'Starway Chorus', spells: ['Song of Teleportation', 'Star Sense'], desc: 'Arrival shimmers with radiant beacons guiding you toward nearby treasures.' },
];

// 30 Fish Species across Archipelago
export const FISH_SPECIES = [
  { name: 'Minnow', icon: '🐟', coins: 3, weight: 50, rarity: 'Common', location: 'Anywhere' },
  { name: 'Sunfish', icon: '🐠', coins: 5, weight: 35, rarity: 'Common', location: 'Freshwater streams' },
  { name: 'Honey Carp', icon: '🍯', coins: 12, weight: 20, rarity: 'Uncommon', location: 'Honeycomb Hills ponds' },
  { name: 'Puffer', icon: '🐡', coins: 8, weight: 25, rarity: 'Common', location: 'Shallows & Reef' },
  { name: 'Shrimp', icon: '🦐', coins: 6, weight: 30, rarity: 'Common', location: 'Tidepools' },
  { name: 'Crab', icon: '🦀', coins: 10, weight: 15, rarity: 'Uncommon', location: 'Sandy shoreline' },
  { name: 'Squid', icon: '🦑', coins: 14, weight: 12, rarity: 'Uncommon', location: 'Deep Sea' },
  { name: 'Lantern Eel', icon: '🏮', coins: 25, weight: 8, rarity: 'Rare', location: 'Mirror Fens at night' },
  { name: 'Glowcap Cavefish', icon: '🍄', coins: 30, weight: 6, rarity: 'Rare', location: 'Glowdeep underground rivers' },
  { name: 'Aurora Trout', icon: '🌌', coins: 35, weight: 5, rarity: 'Very Rare', location: 'Aurora Reach icy lakes' },
  { name: 'Moon Koi', icon: '🎏', coins: 40, weight: 4, rarity: 'Very Rare', location: 'Full moon nights' },
  { name: 'Cinder Koi', icon: '🔥', coins: 50, weight: 3, rarity: 'Legendary', location: 'Cinder Cradle hot springs in winter' },
  { name: 'Dawn Koi', icon: '🌅', coins: 120, weight: 1, rarity: 'Mythic', location: 'Golden hour rainy mornings' },
  { name: 'Sea Turtle', icon: '🐢', coins: 45, weight: 4, rarity: 'Very Rare', location: 'Coral shallows' },
  { name: 'Starfish', icon: '⭐', coins: 15, weight: 18, rarity: 'Uncommon', location: 'Tidepool Atoll' },
];

export interface CompanionDef {
  id: 'gloom' | 'gloria' | 'gary' | 'moth' | 'bee' | 'whale' | 'frog';
  name: string;
  icon: string;
  species: string;
  origin: string;
  anatomy: string;
  desc: string;
  perk: string;
  palette: [string, string, string];
}

// 7 Adoptable Companions
export const COMPANIONS_LIST: CompanionDef[] = [
  {
    id: 'gloom',
    name: 'Gloom the Hushling',
    icon: '☁️',
    species: 'Dusk-Cloud Hushling Sprite',
    origin: 'Whisperwood & Mochi Hamlet',
    anatomy: 'Fluffy 5-puff twilight cloud body · floppy cloud ear-tufts · stitched dusk scarf · heirloom 4-hole brass coat button · orbiting lullaby spark',
    desc: 'What is a Hushling? A gentle spirit born where twilight mist gathers around quiet lullabies. Bound together by a cozy dusk neckerchief and an antique brass coat-button charm on its chest, Gloom calms frightened Hollows and glows warmly with every Verse.',
    perk: 'Calms nearby Hollows & illuminates dark paths with a brass-button glow',
    palette: ['#cdd2e4', '#4f4673', '#ffd23f'],
  },
  {
    id: 'gloria',
    name: 'Gloria the Singing Stone',
    icon: '🪨',
    species: 'Tide-Polished River-Agate Stone',
    origin: 'Pebble Cove · Gifted by Pebble Pete',
    anatomy: 'Flat discoid skipping pebble · swirling seafoam & quartz mineral strata · carved Echo brow rune · mossy shell hairpin · shimmering water-ripple halo',
    desc: 'Far more than a plain pebble, Gloria is a flat, tide-smoothed river agate etched with a singing coastal Echo spiral. Gifted by Pebble Pete at Pebble Cove, she skims effortlessly over water on a turquoise ripple ring and hums near hidden Echoes.',
    perk: 'Skims across water surfaces & chimes softly when Echoes are near',
    palette: ['#9ea9c2', '#52d1dc', '#7bd88f'],
  },
  {
    id: 'gary',
    name: 'Gary the Pet Rock',
    icon: '🗿',
    species: 'Aristocratic Desert Slate Pet Rock',
    origin: 'Sunbaked Dune · Entrusted by Dune Dave',
    anatomy: 'Chunky faceted granite boulder · lush three-leaf clover moss crown · dapper coral adventurer neckerchief · expressive googly storybook eyes · tiny pebble slippers',
    desc: 'Dune Dave’s meticulously pampered pet rock—unmistakably distinct from smooth Gloria thanks to his chiseled slate crags, sprouting clover-moss tuft, and crisp coral bandana. Does absolutely nothing with supreme, dignified perfection.',
    perk: 'Provides 100% stoic emotional support and zero drama',
    palette: ['#868599', '#5ec474', '#ff7b6b'],
  },
  {
    id: 'moth',
    name: 'Glow-Moth',
    icon: '🦋',
    species: 'Bioluminescent Luna Silk-Moth',
    origin: 'Glowdeep Crystal Caverns',
    anatomy: 'Cream-velvet fluffy thorax & ringed golden abdomen · twin feathered plumose antennae · 4 scalloped wings with crescent moon eye-spots & swallowtail tips · drifting pollen motes',
    desc: 'A velvety lantern silk-moth hatched beneath Glowdeep’s glowing crystal mycelium caps. Its twin feathered golden antennae sense hidden chambers, while four crescent-marked wings flutter softly and scatter warm amber pollen light.',
    perk: 'Casts a warm bioluminescent lantern aura through dark caverns',
    palette: ['#fff3c4', '#ffd23f', '#9a84d6'],
  },
  {
    id: 'bee',
    name: 'Bumble-Bee',
    icon: '🐝',
    species: 'Meadow-Nectar Fuzzy Bumblebee',
    origin: 'Honeycomb Hills Flower Terraces',
    anatomy: 'Plump honey-gold & espresso-striped body · creamy fuzzy neck ruff · curved antennae · 4 veined gossamer wings · bright marigold pollen saddlebags',
    desc: 'A round, fuzz-collared meadow pollinator raised among Honeycomb Hills’ sunlit clover terraces. Carrying bulging golden pollen saddlebags on its hind legs, this cheerful bee buzzes at your shoulder and tugs wild coins and nectar closer.',
    perk: 'Magnetically gathers nearby coins & sweet nectar drops',
    palette: ['#ffd23f', '#3b2a45', '#fff4cc'],
  },
  {
    id: 'whale',
    name: 'Mini Cloud-Whale',
    icon: '🐳',
    species: 'Skyborne Cumulus Baleen Calf',
    origin: 'Cirrus Kingdom Floating Atolls',
    anatomy: 'Streamlined sky-cerulean whale body · ivory pleated baleen belly · sweeping pectoral flippers · undulating cleft tail fluke · pastel rainbow mist blowhole spout',
    desc: 'A pocket-sized sky whale formed where Cirrus Kingdom clouds dip into warm sea spray. It swims gracefully through the breeze using sculpted flippers and a cleft tail fluke, puffing sparkling rainbow mist droplets from its blowhole.',
    perk: 'Drifts gracefully on sky updrafts & trails pastel cloud mist',
    palette: ['#8fd8ff', '#fff7eb', '#ff9ebb'],
  },
  {
    id: 'frog',
    name: 'Lantern Frog',
    icon: '🐸',
    species: 'Amber-Throat Lotus Pond Frog',
    origin: 'Mirror Fens Whispering Marshes',
    anatomy: 'Moss-dappled emerald frog body · tall domed golden-iris eyes · pulsing amber lantern vocal throat sac · webbed feet · mini dewdrop lily-pad beret',
    desc: 'A cheerful Mirror Fens tree-frog whose translucent vocal throat sac inflates and glows like a warm amber paper lantern at dusk. Crowned with a tiny dewdrop lily-pad leaf, it hops eagerly beside you and inspires extra spring in every leap.',
    perk: 'Boosts jump spring by +10% & lights misty marsh reeds',
    palette: ['#5cc976', '#ffbe3b', '#8cebff'],
  },
];

export interface ShopItemDef {
  id: string;
  icon: string;
  name: string;
  price: number;
  desc: string;
  consumable?: boolean;
  category: 'treat' | 'gear' | 'charm' | 'boat';
  statLabel?: string;
}

// Shop Upgrades & Regional Market Delicacies
export const SHOP_ITEMS: ShopItemDef[] = [
  { id: 'tonic', icon: '🧪', name: 'Mana Tonic', price: 20, desc: 'Instantly refills your magic bar.', consumable: true, category: 'treat' },
  { id: 'snack', icon: '🥐', name: 'Stamina Snack', price: 10, desc: 'Instantly refills stamina and oxygen air.', consumable: true, category: 'treat' },
  { id: 'willow_muffin', icon: '🧁', name: 'Sun-Berry Cloud Loaf', price: 22, desc: 'Willowbrook specialty! Refills Stamina & +15% Speed for 35s.', consumable: true, category: 'treat' },
  { id: 'moss_tartlet', icon: '🌿', name: 'Glow-Herb Tartlet', price: 24, desc: 'Mossgate specialty! Refills Mana & boosts recovery warmth.', consumable: true, category: 'treat' },
  { id: 'oasis_datecake', icon: '🏜️', name: 'Cardamom Date Halva', price: 26, desc: 'Oasis Rest specialty! Full Stamina & Mana + 45s Brisk Stride.', consumable: true, category: 'treat' },
  { id: 'frost_crisp', icon: '❄️', name: 'Pine-Berry Crisp', price: 25, desc: 'Frostholm specialty! Full Mana & 45s Alpine Chill Immunity.', consumable: true, category: 'treat' },
  { id: 'cairn_biscuit', icon: '🥨', name: 'Highland Cairn Biscuit', price: 20, desc: 'Pebble Peaks specialty! Full Stamina & Air + +15% Speed for 35s.', consumable: true, category: 'treat' },
  { id: 'honey_tart', icon: '🍯', name: 'Sun-Glazed Honey Tart', price: 28, desc: 'Honeycomb specialty! Refills Stamina & Mana +22% Speed for 45s.', consumable: true, category: 'treat' },
  { id: 'tide_chowder', icon: '🍲', name: 'Harbor Pearl Chowder', price: 32, desc: 'Coastal specialty! Full Air & Stamina + diving grace for 60s.', consumable: true, category: 'treat' },
  { id: 'cinder_cocoa', icon: '☕', name: 'Cinder Spice Cocoa', price: 26, desc: 'Volcanic hearth specialty! Full Stamina & Mana + 45s warmth aura.', consumable: true, category: 'treat' },
  { id: 'lily_broth', icon: '🪷', name: 'Dewdrop Lotus Broth', price: 28, desc: 'Mirror Fens specialty! Full Mana & Stamina + +25% Coin Luck for 45s.', consumable: true, category: 'treat' },
  { id: 'maple_wagashi', icon: '🍁', name: 'Smoked Maple Wagashi', price: 30, desc: 'Maple Crossing specialty! Full Stamina & Mana + +22% Speed for 45s.', consumable: true, category: 'treat' },
  { id: 'starfall_drop', icon: '⭐', name: 'Meteor Sugar Drop', price: 34, desc: 'Starfall specialty! Full Mana & Stamina + +35% Coin Charm for 55s.', consumable: true, category: 'treat' },
  { id: 'cloud_souffle', icon: '☁️', name: 'Cloud-Spun Soufflé', price: 38, desc: 'Nimbus specialty! Full Stamina & Mana + +25% Swift Wind for 50s.', consumable: true, category: 'treat' },
  { id: 'coral_jelly', icon: '🪸', name: 'Coral-Pearl Jelly', price: 32, desc: 'Reef specialty! Full Air & Stamina + 65s Deep Tide Breath.', consumable: true, category: 'treat' },
  { id: 'starlight_tea', icon: '🫖', name: 'Moonbeam Steeped Tea', price: 36, desc: 'Celestial blend! Full Mana & Stamina + +35% Coin Charm for 60s.', consumable: true, category: 'treat' },
  { id: 'boots', icon: '👟', name: 'Swift Boots', price: 120, desc: 'Walk, fly and sail 15% faster (Permanent).', category: 'gear' },
  { id: 'crys', icon: '💎', name: 'Mana Crystal', price: 150, desc: 'Magic refills 60% faster (Permanent).', category: 'charm' },
  { id: 'clover', icon: '🍀', name: 'Lucky Clover', price: 100, desc: 'Earn 50% more coins from all sources (Permanent).', category: 'charm' },
  { id: 'rod', icon: '🎣', name: 'Sturdy Rod', price: 80, desc: 'Expands the green catch zone when fishing (Permanent).', category: 'gear' },
  { id: 'cloud', icon: '☁️', name: 'Cloud Charm', price: 200, desc: 'Cloud Wings cost 0 mana (Permanent).', category: 'charm' },
  { id: 'lens', icon: '🔭', name: 'Star Lens', price: 90, desc: 'Star Sense beacons last twice as long and reveal Echoes (Permanent).', category: 'charm' },
  { id: 'boat_sail', icon: '⛵', name: 'Sea Legs Sail', price: 140, desc: 'Puddle II sails 25% faster with gilded hull trim and a gold pennant (Permanent).', category: 'boat', statLabel: '+25% Speed' },
  { id: 'boat_rudder', icon: '🧭', name: 'Brass Twin Rudder', price: 115, desc: 'Twin pivoting brass rudders give 45% faster turning and tighter cornering (Permanent).', category: 'boat', statLabel: '+45% Turn' },
  { id: 'boat_keel', icon: '⚓', name: 'Copper Fin Keel', price: 155, desc: 'Boosts acceleration & braking by 40% and steadies wave roll by 35% (Permanent).', category: 'boat', statLabel: '+40% Accel' },
  { id: 'boat_jib', icon: '🌬️', name: 'Gale-Weave Jib Rig', price: 190, desc: 'Full-camber sails add 15% cruise speed and 22% sprint wind boost (Permanent).', category: 'boat', statLabel: '+22% Sprint' },
  { id: 'boat_hull', icon: '🛡️', name: 'Star-Glazed Hydro Hull', price: 240, desc: 'Hydro-polished hull adds 15% top speed, 20% acceleration & shimmering wakes (Permanent).', category: 'boat', statLabel: '+15% Speed' },
  { id: 'doris_deluxe', icon: '🍃', name: 'Doris Deluxe Leaf', price: 130, desc: 'Leaf Glide descent lasts twice as long (Permanent).', category: 'gear' },
  { id: 'cozy_scarf', icon: '🧣', name: 'Cozy Scarf', price: 110, desc: 'Immunity to movement slowdown in deep snow or desert sand (Permanent).', category: 'gear' },
  { id: 'satchel', icon: '🎒', name: 'Lantern Satchel', price: 90, desc: 'Doubles inventory carrying capacity (Permanent).', category: 'gear' },
  { id: 'market_bell', icon: '🛎️', name: 'Golden Market Bell', price: 145, desc: '15% merchant discount & +20% fish sell value across every bazaar (Permanent).', category: 'charm' },
  { id: 'lantern_charm', icon: '🏮', name: 'Festival Lantern Charm', price: 165, desc: 'Warm plaza glow aura that passively speeds stamina & mana recovery (Permanent).', category: 'charm' },
];

export interface TownMarketProfile {
  townName: string;
  bazaarTitle: string;
  merchantName: string;
  tagline: string;
  bannerColor: string;
  itemIds: string[];
}

export const TOWN_MARKET_PROFILES: Record<string, TownMarketProfile> = {
  Willowbrook: {
    townName: 'Willowbrook',
    bazaarTitle: 'Willowbrook Bakery & Morning Square',
    merchantName: 'Pip, Barley & Marigold',
    tagline: 'Sun-berry loaves straight from the cob-oven, fresh wildflowers, and traveler provisions.',
    bannerColor: '#ff7aa8',
    itemIds: ['willow_muffin', 'snack', 'tonic', 'boots', 'clover', 'market_bell'],
  },
  Mossgate: {
    townName: 'Mossgate',
    bazaarTitle: 'Mossgate Root & Lantern Exchange',
    merchantName: 'Elder Fern',
    tagline: 'Woodland glow-herb tartlets, moss-bound relics, and amber lanterns carved by elders.',
    bannerColor: '#4bb37e',
    itemIds: ['moss_tartlet', 'tonic', 'starlight_tea', 'doris_deluxe', 'satchel', 'lantern_charm'],
  },
  'Oasis Rest': {
    townName: 'Oasis Rest',
    bazaarTitle: 'Sun-Baked Caravanserai Souk',
    merchantName: 'Dune Dave',
    tagline: 'Cardamom date halva, spice jars, and desert shade scarves beside the courtyard spring.',
    bannerColor: '#e89643',
    itemIds: ['oasis_datecake', 'snack', 'cinder_cocoa', 'cozy_scarf', 'market_bell'],
  },
  Frostholm: {
    townName: 'Frostholm',
    bazaarTitle: 'Frostholm Timber & Hearth Lodge',
    merchantName: 'Flurry',
    tagline: 'Pine-berry oven crisps, alpine cocoa, knitted scarves, and sleigh-runner waxed boots.',
    bannerColor: '#69b8f0',
    itemIds: ['frost_crisp', 'cinder_cocoa', 'tonic', 'cozy_scarf', 'boots', 'lantern_charm'],
  },
  'Pebble Peaks': {
    townName: 'Pebble Peaks',
    bazaarTitle: 'Highland Quarry & Stargazer Market',
    merchantName: 'Pebble Pete',
    tagline: 'Crisp cairn biscuits, polished agate geodes, and brass telescopes for ridge climbers.',
    bannerColor: '#8b7ec8',
    itemIds: ['cairn_biscuit', 'snack', 'starlight_tea', 'lens', 'satchel', 'crys'],
  },
  'Driftwood Dock': {
    townName: 'Driftwood Dock',
    bazaarTitle: 'Driftwood Wharf Fishmonger & Chandlery',
    merchantName: 'Captain Barnacle',
    tagline: 'Steaming harbor chowder, sea-legs rigging, and brass weigh-in fish scales.',
    bannerColor: '#3ab3c8',
    itemIds: ['tide_chowder', 'snack', 'rod', 'boat_sail', 'boat_rudder', 'boat_keel', 'boat_jib', 'boat_hull', 'market_bell'],
  },
  'Petal Hollow': {
    townName: 'Petal Hollow',
    bazaarTitle: 'Blossom Pavilion Tea & Silk Stalls',
    merchantName: 'Hana & Blossom Guild',
    tagline: 'Silk paper lanterns, sakura tea sets, and petal-custard tarts under curving eaves.',
    bannerColor: '#f57cb2',
    itemIds: ['starlight_tea', 'honey_tart', 'doris_deluxe', 'clover', 'lantern_charm'],
  },
  'Honeycomb Village': {
    townName: 'Honeycomb Village',
    bazaarTitle: 'Golden Hive Apiary & Confectionery',
    merchantName: 'Bumble & Combsworth',
    tagline: 'Amber nectar combs, sun-glazed honey tarts, and golden clover charms.',
    bannerColor: '#f3b43f',
    itemIds: ['honey_tart', 'tonic', 'snack', 'clover', 'satchel'],
  },
  'Wildflower Mill': {
    townName: 'Wildflower Mill',
    bazaarTitle: 'Windmill Granary & Orchard Market',
    merchantName: 'Miller Grain',
    tagline: 'Stone-ground oat galettes, orchard cider, and breeze-woven meadow ribbons.',
    bannerColor: '#77c268',
    itemIds: ['snack', 'honey_tart', 'willow_muffin', 'boots', 'clover'],
  },
  'Tidepool Haven': {
    townName: 'Tidepool Haven',
    bazaarTitle: 'Coral Pier & Lighthouse Provisions',
    merchantName: 'Tidbit',
    tagline: 'Sea-salt kelp broth, lighthouse glass lenses, and buoyant diving provisions.',
    bannerColor: '#4ac2d6',
    itemIds: ['tide_chowder', 'coral_jelly', 'tonic', 'rod', 'boat_sail', 'boat_rudder', 'boat_keel', 'lens'],
  },
  'Starfish Shallows': {
    townName: 'Starfish Shallows',
    bazaarTitle: 'Conch Shell & Tide Bazaar',
    merchantName: 'Dot',
    tagline: 'Driftwood conch booths stocked with coastal crab cakes, bait, and swift sails.',
    bannerColor: '#58b4e3',
    itemIds: ['tide_chowder', 'snack', 'tonic', 'rod', 'boat_sail', 'boat_rudder'],
  },
  'Cinder Spas': {
    townName: 'Cinder Spas',
    bazaarTitle: 'Volcanic Bathhouse & Ember Goods',
    merchantName: 'Ember & Solana',
    tagline: 'Lava-warmed spice cocoa, basalt bath salts, and glowing hearth charms.',
    bannerColor: '#ef6b4b',
    itemIds: ['cinder_cocoa', 'tonic', 'cozy_scarf', 'lantern_charm'],
  },
  'Lily Pavilion': {
    townName: 'Lily Pavilion',
    bazaarTitle: 'Fenway Lantern & Echo Boutique',
    merchantName: 'Madame Mizzle & Sedge',
    tagline: 'Dewdrop lotus broths, mist-lantern curios, and echo-tuned acoustic charms.',
    bannerColor: '#6bb892',
    itemIds: ['lily_broth', 'starlight_tea', 'tonic', 'lens', 'doris_deluxe'],
  },
  'Aurora Station': {
    townName: 'Aurora Station',
    bazaarTitle: 'Polar Sled & Aurora Trade Post',
    merchantName: 'Penny, Quill & Rime',
    tagline: 'Peppermint cocoa, pine-berry crisps, prism goggles, and aurora scarves.',
    bannerColor: '#7c96f2',
    itemIds: ['frost_crisp', 'cinder_cocoa', 'starlight_tea', 'cozy_scarf', 'lens', 'boots'],
  },
  'Bellwood Treetops': {
    townName: 'Bellwood Treetops',
    bazaarTitle: 'Canopy Chime & Leaf-Glider Loft',
    merchantName: 'Bellamy & Aria',
    tagline: 'Treetop herb teas, bronze chimes, and deluxe leaf gliders.',
    bannerColor: '#78b86a',
    itemIds: ['moss_tartlet', 'starlight_tea', 'tonic', 'doris_deluxe', 'lantern_charm'],
  },
  'Dawn Spire Summit': {
    townName: 'Dawn Spire Summit',
    bazaarTitle: 'Suncrest Sanctuary Armory & Brews',
    merchantName: 'Aurelle & Dawn Keepers',
    tagline: 'Saffron ambrosia tarts, celestial teas, and summit expedition charms.',
    bannerColor: '#f5b041',
    itemIds: ['starlight_tea', 'honey_tart', 'crys', 'cloud', 'lantern_charm'],
  },
  'Nimbus Market': {
    townName: 'Nimbus Market',
    bazaarTitle: 'Grand Cloudstone Sky Bazaar',
    merchantName: 'Cumulo',
    tagline: 'Cloud-spun soufflés, sky-feathered relics, and iridescent rainbow banners.',
    bannerColor: '#9c78f5',
    itemIds: ['cloud_souffle', 'starlight_tea', 'tonic', 'cloud', 'crys', 'lens', 'market_bell'],
  },
  Bramblebridge: {
    townName: 'Bramblebridge',
    bazaarTitle: 'Bramblebridge Meadow Pantry & Tea Shed',
    merchantName: 'Bramble',
    tagline: 'Riverstone blackberry loaves, wildberry honey, and sturdy walking boots.',
    bannerColor: '#76b96c',
    itemIds: ['snack', 'willow_muffin', 'honey_tart', 'boots', 'clover', 'lantern_charm'],
  },
  'Sapphire Haven': {
    townName: 'Sapphire Haven',
    bazaarTitle: 'Sapphire Cliff Chandlery & Compass Guild',
    merchantName: 'Capt. Tidecrest',
    tagline: 'Bluff-storm fisherman stew, deep-sea spyglasses, and harbor brass fittings.',
    bannerColor: '#3f8fe0',
    itemIds: ['tide_chowder', 'cairn_biscuit', 'rod', 'boat_sail', 'boat_rudder', 'boat_keel', 'boat_jib', 'lens', 'market_bell'],
  },
  'Maple Crossing': {
    townName: 'Maple Crossing',
    bazaarTitle: 'Crimson Eaves Tea & Chime Bazaar',
    merchantName: 'Momiji & Tarin',
    tagline: 'Smoked maple wagashi, cedar-fired teas, and warm silk travel cloaks.',
    bannerColor: '#e66c55',
    itemIds: ['maple_wagashi', 'starlight_tea', 'cinder_cocoa', 'cozy_scarf', 'doris_deluxe', 'lantern_charm'],
  },
  'Starfall Observatory': {
    townName: 'Starfall Observatory',
    bazaarTitle: 'Astrolabe Terrace Curio & Lens Exchange',
    merchantName: 'Astra & Sora',
    tagline: 'Meteor sugar drops, brass celestial astrolabes, and starlight lenses.',
    bannerColor: '#8d74eb',
    itemIds: ['starfall_drop', 'starlight_tea', 'tonic', 'lens', 'crys', 'satchel'],
  },
  'Aether Sky Garden': {
    townName: 'Aether Sky Garden',
    bazaarTitle: 'Western Wind-Harp Sky Emporium',
    merchantName: 'Zephyr',
    tagline: 'Cloud-spun soufflés, wind-harp chimes, and featherlight charms.',
    bannerColor: '#7dc5ff',
    itemIds: ['cloud_souffle', 'tonic', 'starlight_tea', 'cloud', 'clover', 'market_bell'],
  },
  'Pearl Reef': {
    townName: 'Pearl Reef',
    bazaarTitle: 'Pearl Reef Diver Provisioner',
    merchantName: 'Marina',
    tagline: 'Coral-pearl nectar jelly, diving chowder, and pearl-weighted nets.',
    bannerColor: '#52d6c6',
    itemIds: ['coral_jelly', 'tide_chowder', 'rod', 'boat_sail', 'boat_jib', 'boat_hull', 'lens'],
  },
  'Coral Concert Hall': {
    townName: 'Coral Concert Hall',
    bazaarTitle: 'Octavia’s Sunken Curio Exchange',
    merchantName: 'Octavia',
    tagline: 'Coral-pearl sweets, nocturnal kelp teas, and deep-trench lenses.',
    bannerColor: '#ff7aa8',
    itemIds: ['coral_jelly', 'starlight_tea', 'crys', 'lens', 'lantern_charm'],
  },
  'Rooted Rest': {
    townName: 'Rooted Rest',
    bazaarTitle: 'Glowdeep Spore & Hearth Exchange',
    merchantName: 'Lumi',
    tagline: 'Glowcap treats, magma-brewed cocoa, and deep-cavern lanterns.',
    bannerColor: '#64f5c1',
    itemIds: ['moss_tartlet', 'cinder_cocoa', 'tonic', 'lantern_charm', 'satchel'],
  },
  'Moon’s Tea House': {
    townName: 'Moon’s Tea House',
    bazaarTitle: 'Celestial Tea & Biscuit Veranda',
    merchantName: 'The Moon & Vesper',
    tagline: 'Moonbeam steeped tea, crescent biscuits, and starlit keepsakes.',
    bannerColor: '#c298ff',
    itemIds: ['starlight_tea', 'starfall_drop', 'crys', 'lens', 'cloud'],
  },
};

export interface TownCommunityRequest {
  id: string;
  townName: string;
  title: string;
  requester: string;
  desc: string;
  requirementKind: 'stars' | 'pearls' | 'feathers' | 'fish' | 'friends' | 'coins_donate';
  targetCount: number;
  rewardCoins: number;
}

export const TOWN_COMMUNITY_REQUESTS: TownCommunityRequest[] = [
  {
    id: 'req-willowbrook-lanterns',
    townName: 'Willowbrook',
    title: 'Square Garland Lighting',
    requester: 'Pip',
    desc: 'Share 40 coins to string extra golden festival garlands across Willowbrook Square.',
    requirementKind: 'coins_donate',
    targetCount: 40,
    rewardCoins: 75,
  },
  {
    id: 'req-dock-catch',
    townName: 'Driftwood Dock',
    title: 'Harbor Fishmonger Stock',
    requester: 'Captain Barnacle',
    desc: 'Show you have caught at least 3 fish across the archipelago to celebrate the Wharf Market.',
    requirementKind: 'fish',
    targetCount: 3,
    rewardCoins: 65,
  },
  {
    id: 'req-mossgate-stars',
    townName: 'Mossgate',
    title: 'Ancient Root Illuminations',
    requester: 'Mossgate Guild',
    desc: 'Gather 10 Star Gems in your travels so Mossgate lanterns glow bright green.',
    requirementKind: 'stars',
    targetCount: 10,
    rewardCoins: 60,
  },
  {
    id: 'req-oasis-fund',
    townName: 'Oasis Rest',
    title: 'Shade Pergola Weaving',
    requester: 'Dune Dave',
    desc: 'Contribute 45 coins to weave cool saffron awnings over the Oasis Rest caravanserai.',
    requirementKind: 'coins_donate',
    targetCount: 45,
    rewardCoins: 85,
  },
  {
    id: 'req-frostholm-friends',
    townName: 'Frostholm',
    title: 'Hearthwarming Choir',
    requester: 'Flurry',
    desc: 'Become Heart Friends with 3 islanders so Frostholm’s lodge fires roar with song.',
    requirementKind: 'friends',
    targetCount: 3,
    rewardCoins: 80,
  },
  {
    id: 'req-petal-garland',
    townName: 'Petal Hollow',
    title: 'Blossom Festival Banner',
    requester: 'Blossom Artisans',
    desc: 'Gather 15 Star Gems to adorn Petal Hollow’s pagoda eaves with lantern shimmer.',
    requirementKind: 'stars',
    targetCount: 15,
    rewardCoins: 80,
  },
  {
    id: 'req-honeycomb-feast',
    townName: 'Honeycomb Village',
    title: 'Golden Hive Jubilee',
    requester: 'Bumble',
    desc: 'Invest 35 coins in sugar-glaze barrels for the Honeycomb market festival.',
    requirementKind: 'coins_donate',
    targetCount: 35,
    rewardCoins: 70,
  },
  {
    id: 'req-tidepool-pearls',
    townName: 'Tidepool Haven',
    title: 'Sea-Glass Lantern Pier',
    requester: 'Tidbit',
    desc: 'Collect 5 Sea Pearls from coastal waters to line Tidepool Haven’s wharf posts.',
    requirementKind: 'pearls',
    targetCount: 5,
    rewardCoins: 85,
  },
  {
    id: 'req-nimbus-feathers',
    townName: 'Nimbus Market',
    title: 'Sky Caravan Sail Upgrade',
    requester: 'Cumulo',
    desc: 'Collect 6 Cloud Feathers in the Sky Kingdom to sew iridescent market streamers.',
    requirementKind: 'feathers',
    targetCount: 6,
    rewardCoins: 110,
  },
  {
    id: 'req-sapphire-catch',
    townName: 'Sapphire Haven',
    title: 'Western Lighthouse Beacon',
    requester: 'Capt. Tidecrest',
    desc: 'Gather 8 Sea Pearls along the western shoals to polish the Sapphire Beacon prism.',
    requirementKind: 'pearls',
    targetCount: 8,
    rewardCoins: 95,
  },
  {
    id: 'req-maple-lanterns',
    townName: 'Maple Crossing',
    title: 'Autumn Pagoda Chimes',
    requester: 'Momiji',
    desc: 'Contribute 50 coins to string scarlet paper lanterns across the Maple Crossing bridge.',
    requirementKind: 'coins_donate',
    targetCount: 50,
    rewardCoins: 95,
  },
  {
    id: 'req-starfall-charts',
    townName: 'Starfall Observatory',
    title: 'Southern Constellation Atlas',
    requester: 'Astra',
    desc: 'Collect 20 Star Gems across the outer islands to calibrate the brass astrolabe.',
    requirementKind: 'stars',
    targetCount: 20,
    rewardCoins: 105,
  },
  {
    id: 'req-bramble-fellowship',
    townName: 'Bramblebridge',
    title: 'Bridgefoot Tea Festival',
    requester: 'Bramble',
    desc: 'Become Heart Friends with 4 islanders so the whole eastern valley gathers at Bramblebridge.',
    requirementKind: 'friends',
    targetCount: 4,
    rewardCoins: 85,
  },
  {
    id: 'req-pebble-geodes',
    townName: 'Pebble Peaks',
    title: 'Highland Cairn Lanterns',
    requester: 'Pebble Pete',
    desc: 'Collect 12 Star Gems along ridge paths to light Pebble Peaks’ skipping-stone trail cairns.',
    requirementKind: 'stars',
    targetCount: 12,
    rewardCoins: 75,
  },
  {
    id: 'req-wildflower-sails',
    townName: 'Wildflower Mill',
    title: 'Windmill Canvas Mend',
    requester: 'Miller Grain',
    desc: 'Share 35 coins to patch the twin windmill sails with crisp golden clover cloth.',
    requirementKind: 'coins_donate',
    targetCount: 35,
    rewardCoins: 70,
  },
  {
    id: 'req-starfish-shells',
    townName: 'Starfish Shallows',
    title: 'Tidepool Nursery Choir',
    requester: 'Dot',
    desc: 'Catch 4 coastal fish so Dot can trade fresh tidbits with the singing tidepool crabs.',
    requirementKind: 'fish',
    targetCount: 4,
    rewardCoins: 70,
  },
  {
    id: 'req-cinder-lamps',
    townName: 'Cinder Spas',
    title: 'Lava Lamp Festival Globes',
    requester: 'Ember & Solana',
    desc: 'Contribute 45 coins for blown amber-glass spheres floating across the basalt soaking pools.',
    requirementKind: 'coins_donate',
    targetCount: 45,
    rewardCoins: 90,
  },
  {
    id: 'req-lily-echoes',
    townName: 'Lily Pavilion',
    title: 'Chorus of Mirrors Stage',
    requester: 'Madame Mizzle',
    desc: 'Become Heart Friends with 5 islanders to host an open-water harmonic recital.',
    requirementKind: 'friends',
    targetCount: 5,
    rewardCoins: 95,
  },
  {
    id: 'req-aurora-relay',
    townName: 'Aurora Station',
    title: 'Aurora Relay Torchlight',
    requester: 'Penny and Quill',
    desc: 'Collect 18 Star Gems to crown Aurora Station’s sled-run arch in northern brilliance.',
    requirementKind: 'stars',
    targetCount: 18,
    rewardCoins: 95,
  },
  {
    id: 'req-bellwood-bronze',
    townName: 'Bellwood Treetops',
    title: 'Pentatonic Wind-Bell Set',
    requester: 'Bellamy & Aria',
    desc: 'Share 50 coins to cast five bronze chimes hung beneath the eastern canopy bridge.',
    requirementKind: 'coins_donate',
    targetCount: 50,
    rewardCoins: 100,
  },
  {
    id: 'req-dawn-choir',
    townName: 'Dawn Spire Summit',
    title: 'Suncrest Sanctuary Ribbons',
    requester: 'Aurelle',
    desc: 'Collect 8 Cloud Feathers so golden sunrise banners flutter across Dawn Spire’s peak.',
    requirementKind: 'feathers',
    targetCount: 8,
    rewardCoins: 115,
  },
  {
    id: 'req-aether-harps',
    townName: 'Aether Sky Garden',
    title: 'Jetstream Harp Strings',
    requester: 'Zephyr',
    desc: 'Gather 5 Cloud Feathers to string silk harmonics along the western sky terrace.',
    requirementKind: 'feathers',
    targetCount: 5,
    rewardCoins: 100,
  },
  {
    id: 'req-pearl-chorus',
    townName: 'Pearl Reef',
    title: 'Mother-of-Pearl Choir Arch',
    requester: 'Marina',
    desc: 'Collect 10 Sea Pearls to tune the underwater amphitheater beside Pearl Reef.',
    requirementKind: 'pearls',
    targetCount: 10,
    rewardCoins: 105,
  },
];

// 20 Achievements in Mochi Meadows 2
export const ACHIEVEMENTS = [
  { id: 'first_light', icon: '🌅', title: 'First Light', desc: 'Complete Chapter 1 and begin your journey across Lantern Isle.' },
  { id: 'sail_atoll', icon: '⛵', title: 'Captain’s Mate', desc: 'Cross the waves and arrive at Tidepool Atoll on the southern sea.' },
  { id: 'hush_soothe', icon: '🤍', title: 'The Heart Healer', desc: 'Soothe your first lonely Hollow and watch color bloom back.' },
  { id: 'befriend_5', icon: '💞', title: 'Island Heartbeat', desc: 'Become heart friends with 5 islanders across the archipelago.' },
  { id: 'act1_complete', icon: '🌞', title: 'The Answering Note', desc: 'Complete Act I and restore the warmth of Tidepool & Honeycomb Hills.' },
  { id: 'act2_complete', icon: '🌙', title: 'Keeper of the Two Songs', desc: 'Complete Act II and unseal the ancient roots beneath the Lantern Tree.' },
  { id: 'star25', icon: '🌟', title: 'Star Collector', desc: 'Collect 25 star gems across the archipelago.' },
  { id: 'star100', icon: '✨', title: 'Constellation Seeker', desc: 'Collect 100 star gems.' },
  { id: 'pearl25', icon: '🐚', title: 'Reef Wanderer', desc: 'Collect 25 sea pearls in the ocean shallows and coral beds.' },
  { id: 'feather25', icon: '🪶', title: 'Sky Glider', desc: 'Collect 25 cloud feathers above the clouds.' },
  { id: 'chimes', icon: '🔔', title: 'Golden Hour Chimes', desc: 'Ring 7 Chimes via Sky Rainbow Rings, Echo Call, or Dawn Break.' },
  { id: 'echo_hunter', icon: '📻', title: 'Echo Hunter', desc: 'Discover 3 Memory Echoes or Moon Diary Pages using Echo Call.' },
  { id: 'echo_keeper', icon: '📜', title: 'Echo Keeper', desc: 'Recover 12 Memory Echoes & Moon Diary Pages across the realms.' },
  { id: 'harmony_master', icon: '🎶', title: 'Harmony Maestro', desc: 'Trigger 5 different combination spell harmonies.' },
  { id: 'cottage_home', icon: '🏡', title: 'Home Sweet Home', desc: 'Decorate your Moonlit Cottage with 6 cozy furniture pieces.' },
  { id: 'hamlet_mayor', icon: '🏘️', title: 'Hamlet Founder', desc: 'Invite 5 islander friends to move into Mochi Hamlet.' },
  { id: 'fish10', icon: '🎣', title: 'Master Angler', desc: 'Catch 10 different species of island fish.' },
  { id: 'seven_verses', icon: '📖', title: 'The Seven Keepers', desc: 'Collect all seven Verses of the Reveille.' },
  { id: 'song_weaver', icon: '🎼', title: 'Song Weaver', desc: 'Compose a melody on the musical staff and play it on the music box.' },
  { id: 'duet_finale', icon: '✨', title: 'The Dawn Duet', desc: 'Sing the Lullaby and the Reveille together atop Dawn Spire.' },
];

// 15 Composed Musical Themes
export const MUSIC_TRACKS = [
  ['🌈', 'Adventure (Dynamic Biome)'],
  ['🎠', 'Music Box Waltz'],
  ['☕', 'Lo-Fi Chill'],
  ['🌞', 'Sunny Strum'],
  ['☁️', 'Dreamy Echoes'],
  ['🌙', 'Night Bells'],
  ['🍯', 'Honeyhum (Honeycomb Hills)'],
  ['🌊', 'Tide Waltz (Tidepool Atoll)'],
  ['🔥', 'Cinder Lounge (Cinder Cradle)'],
  ['🐸', 'Fen Whispers (Mirror Fens)'],
  ['🌌', 'Aurora (Aurora Reach)'],
  ['🔔', 'Chimewood (Chime Canopy)'],
  ['🍄', 'Glowdeep Caverns'],
  ['✨', 'The Moon Road (Dreamwalk)'],
  ['🌅', 'The Dawn Duet (Finale Song)'],
  ['🔇', 'Mute Music'],
  ['🎧', 'Custom Audio'],
] as const;

// Weather Config
export type WeatherId = 'sunny' | 'drizzle' | 'stardust' | 'snowy' | 'aurora' | 'muffin_rain';

export type WeatherEffectKind = 'speed' | 'stamina_regen' | 'stamina_cost' | 'mana_regen';

export interface WeatherEffectBadge {
  kind: WeatherEffectKind;
  delta: string;
  label: string;
  detail: string;
  tone: 'buff' | 'caution' | 'magic';
}

export interface WeatherModifiers {
  speedMultiplier: number;
  staminaDrainMultiplier: number;
  staminaRegenMultiplier: number;
  manaRegenMultiplier: number;
}

export interface WeatherConfig {
  id: WeatherId;
  name: string;
  icon: string;
  description: string;
  duration: number;
  tintColor: string;
  vignetteColor: string;
  skyTint: string;
  particleType: 'none' | 'rain' | 'stardust' | 'snow' | 'aurora' | 'muffins';
  ambientMessage: string;
  modifiers: WeatherModifiers;
  effectBadges: WeatherEffectBadge[];
}

export const WEATHER_TYPES: WeatherConfig[] = [
  {
    id: 'sunny',
    name: 'Warm Sunshine',
    icon: '☀️',
    description: 'Bright golden sunbeams warm the meadows and shimmer over the calm waves.',
    duration: 160,
    tintColor: 'rgba(255, 226, 140, 0.08)',
    vignetteColor: 'rgba(255, 200, 80, 0.05)',
    skyTint: 'rgba(255, 235, 170, 0.12)',
    particleType: 'none',
    ambientMessage: 'Warm sunshine breaks through the morning clouds! ☀️',
    modifiers: {
      speedMultiplier: 1.05,
      staminaDrainMultiplier: 1.0,
      staminaRegenMultiplier: 1.35,
      manaRegenMultiplier: 1.0,
    },
    effectBadges: [
      {
        kind: 'speed',
        delta: '+5%',
        label: 'Speed',
        detail: 'Sunny tailwind: +5% movement speed',
        tone: 'buff',
      },
      {
        kind: 'stamina_regen',
        delta: '+35%',
        label: 'Stamina Regen',
        detail: 'Warm sunbeams: +35% faster stamina recovery',
        tone: 'buff',
      },
    ],
  },
  {
    id: 'drizzle',
    name: 'Cozy Drizzle',
    icon: '🌧️',
    description: 'A gentle, peaceful rain patters softly on the leaves, with ripples shimmering in the water.',
    duration: 140,
    tintColor: 'rgba(70, 105, 160, 0.16)',
    vignetteColor: 'rgba(40, 65, 110, 0.18)',
    skyTint: 'rgba(50, 75, 120, 0.22)',
    particleType: 'rain',
    ambientMessage: 'A soft, cozy drizzle begins to patter on the grass… 🌧️',
    modifiers: {
      speedMultiplier: 0.94,
      staminaDrainMultiplier: 0.75,
      staminaRegenMultiplier: 1.0,
      manaRegenMultiplier: 1.1,
    },
    effectBadges: [
      {
        kind: 'speed',
        delta: '-6%',
        label: 'Speed',
        detail: 'Slick dew paths: -6% movement speed',
        tone: 'caution',
      },
      {
        kind: 'stamina_cost',
        delta: '-25%',
        label: 'Sprint Cost',
        detail: 'Cool mist: 25% less stamina spent while sprinting',
        tone: 'buff',
      },
    ],
  },
  {
    id: 'stardust',
    name: 'Glowing Stardust',
    icon: '✨',
    description: 'Luminous celestial motes drift down from the Moon, bathing the island in purple-gold starlight.',
    duration: 150,
    tintColor: 'rgba(150, 100, 240, 0.14)',
    vignetteColor: 'rgba(120, 60, 200, 0.16)',
    skyTint: 'rgba(130, 70, 220, 0.22)',
    particleType: 'stardust',
    ambientMessage: 'Glowing stardust showers down from the Moon! ✨',
    modifiers: {
      speedMultiplier: 1.06,
      staminaDrainMultiplier: 1.0,
      staminaRegenMultiplier: 1.0,
      manaRegenMultiplier: 1.45,
    },
    effectBadges: [
      {
        kind: 'mana_regen',
        delta: '+45%',
        label: 'Mana Regen',
        detail: 'Lunar stardust: +45% faster mana recovery',
        tone: 'magic',
      },
      {
        kind: 'speed',
        delta: '+6%',
        label: 'Speed',
        detail: 'Starlight float: +6% movement speed',
        tone: 'buff',
      },
    ],
  },
  {
    id: 'snowy',
    name: 'Fluffy Snowfall',
    icon: '❄️',
    description: 'Delicate snowflakes flutter through the air, dusting the trees and rocks in crisp silver.',
    duration: 140,
    tintColor: 'rgba(190, 225, 255, 0.15)',
    vignetteColor: 'rgba(150, 195, 240, 0.15)',
    skyTint: 'rgba(170, 210, 255, 0.22)',
    particleType: 'snow',
    ambientMessage: 'Soft, silent snowflakes begin to dance on the breeze… ❄️',
    modifiers: {
      speedMultiplier: 0.9,
      staminaDrainMultiplier: 1.2,
      staminaRegenMultiplier: 1.0,
      manaRegenMultiplier: 1.0,
    },
    effectBadges: [
      {
        kind: 'speed',
        delta: '-10%',
        label: 'Speed',
        detail: 'Deep snowdrifts: -10% speed (Cozy Scarf negates)',
        tone: 'caution',
      },
      {
        kind: 'stamina_cost',
        delta: '+20%',
        label: 'Sprint Cost',
        detail: 'Chilly powder: +20% stamina spent while sprinting',
        tone: 'caution',
      },
    ],
  },
  {
    id: 'aurora',
    name: 'Shimmering Aurora',
    icon: '🌌',
    description: 'Vibrant green and violet ribbons dance gracefully across the evening sky.',
    duration: 150,
    tintColor: 'rgba(120, 255, 210, 0.12)',
    vignetteColor: 'rgba(80, 200, 180, 0.15)',
    skyTint: 'rgba(100, 240, 200, 0.2)',
    particleType: 'aurora',
    ambientMessage: 'An enchanting aurora unfurls across the night sky! 🌌',
    modifiers: {
      speedMultiplier: 1.0,
      staminaDrainMultiplier: 0.65,
      staminaRegenMultiplier: 1.15,
      manaRegenMultiplier: 1.35,
    },
    effectBadges: [
      {
        kind: 'stamina_cost',
        delta: '-35%',
        label: 'Sprint Cost',
        detail: 'Aurora vigor: 35% less stamina spent sprinting',
        tone: 'buff',
      },
      {
        kind: 'mana_regen',
        delta: '+35%',
        label: 'Mana Regen',
        detail: 'Polar shimmer: +35% faster mana recovery',
        tone: 'magic',
      },
    ],
  },
  {
    id: 'muffin_rain',
    name: 'Cloud Muffin Breeze',
    icon: '🧁',
    description: 'A gentle gust from Pip’s bakery sends warm, fluffy cloud muffins floating over the island!',
    duration: 120,
    tintColor: 'rgba(255, 240, 210, 0.1)',
    vignetteColor: 'rgba(255, 210, 180, 0.08)',
    skyTint: 'rgba(255, 230, 200, 0.15)',
    particleType: 'muffins',
    ambientMessage: 'Pip’s runaway cloud muffins are floating gently on the breeze! 🧁',
    modifiers: {
      speedMultiplier: 1.12,
      staminaDrainMultiplier: 0.85,
      staminaRegenMultiplier: 1.5,
      manaRegenMultiplier: 1.1,
    },
    effectBadges: [
      {
        kind: 'speed',
        delta: '+12%',
        label: 'Speed',
        detail: 'Sugar breeze: +12% movement speed',
        tone: 'buff',
      },
      {
        kind: 'stamina_regen',
        delta: '+50%',
        label: 'Stamina Regen',
        detail: 'Warm bakery aroma: +50% faster stamina recovery',
        tone: 'buff',
      },
    ],
  },
];

// The Four Movements of the Year (Seasons)
export const SEASONS = [
  { id: 'spring', name: 'Spring Allegro', icon: '🌸', desc: 'Gardens bloom, bridges sprout quickly, and birds sing bright major melodies.' },
  { id: 'summer', name: 'Summer Forte', icon: '☀️', desc: 'Golden warm days, lively reefs, and lively outdoor gatherings.' },
  { id: 'autumn', name: 'Autumn Adagio', icon: '🍂', desc: 'Amber leaves, rich harvest recipes, and cozy tea parties.' },
  { id: 'winter', name: 'Winter Pianissimo', icon: '❄️', desc: 'Quiet snowy beauty, frost bridges, and starry aurora nights.' },
] as const;

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
