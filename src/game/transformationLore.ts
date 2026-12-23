/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Mochi Meadows 2: Transformation Variation Lore ("Echoes of the First Breath")
 *
 * Explains WHY Mochi's flying (Wing) and swimming (Merfolk) transformations
 * take multiple distinct forms instead of a single fixed silhouette.
 *
 * Core World Reason:
 * Before the Great Slumber parted sky, meadow, cavern, and sea, Mochi's kind
 * flew and swam on one unified current—the First Breath of the Dawn Duet.
 * When the Moon fell asleep and the Hollows split the archipelago into
 * separate realms, each isolated sanctuary preserved a different harmonic
 * echo of that breath to survive its own climate (volcanic updrafts,
 * aurora winds, crushing abyssal trenches, dense coral pipes, starlight
 * refraction, and blossom pollen).
 *
 * Because the player is a Dream-Binder gathering the scattered Verses, their
 * body remembers every sanctuary's adaptation—shaping wings and tails into
 * the exact lineage that matches their spirit and the realm's craft.
 */

export interface TransformationLineageLore {
  id: string;
  lineageTitle: string;
  originRealm: string;
  whyExists: string;
  loreText: string;
  resonanceTag: string;
}

export interface TransformationShapeLore {
  id: string;
  whyExists: string;
  craftNote: string;
}

export const TRANSFORMATION_ORIGIN_LORE = {
  wingTitle: 'Why Twelve Wing Forms Exist',
  wingSummary:
    'Before the Great Slumber, every sky-walker rode the single golden breath of the Dawn Duet. When the islands drifted apart, each realm’s wind, light, and climate reshaped that magic—forging twelve distinct wing lineages so keepers could fly through fog, blizzard, volcanic heat, and starlight alike. As a Dream-Binder, your wings mirror whichever sanctuary’s sky answers your heart.',
  merfolkTitle: 'Why Six Merfolk Forms Exist',
  merfolkSummary:
    'When the First Lullaby sank beneath the waves, the sea broke into sun-drenched shallows, singing coral halls, kelp labyrinths, magma chimneys, and the freezing Aurora Coral Trench. No single tail could survive every depth—so the Reef Court adapted six scale lineages. Awakening your mer-form in Chapter 6 lets your body echo the exact ocean current you attune to.',
};

export const WING_LINEAGES_LORE_ENTRY = {
  id: 'wing-twelve-lineages',
  t: 'Echoes of the First Breath — Twelve Wing Lineages',
  x: TRANSFORMATION_ORIGIN_LORE.wingSummary,
};

export const MERFOLK_LINEAGES_LORE_ENTRY = {
  id: 'merfolk-six-lineages',
  t: 'Children of Six Tides — Merfolk Tail Lineages',
  x: TRANSFORMATION_ORIGIN_LORE.merfolkSummary,
};

export const WING_STYLE_LORE: Record<string, TransformationLineageLore> = {
  fairy: {
    id: 'fairy',
    lineageTitle: 'Dew-Veil Lineage',
    originRealm: 'Whisperwood Glades',
    whyExists: 'Spun thin to slip silently between dense canopy leaves and morning mist.',
    loreText:
      'Whisperwood sprites wove their wings from sunlit spider-silk and dew so they could hover between moss lanterns without knocking down fragile spores.',
    resonanceTag: 'Canopy Hover',
  },
  angel: {
    id: 'angel',
    lineageTitle: 'Choir-Plume Lineage',
    originRealm: 'Aurelle’s Great Bell Spire',
    whyExists: 'Layered broad feathers built to carry harmonic chimes across high storm winds.',
    loreText:
      'Modeled after the dawn choir that once circled Aurelle’s belfry, each overlapping quill vibrates softly when morning light strikes the clouds.',
    resonanceTag: 'Dawn Resonance',
  },
  dragon: {
    id: 'dragon',
    lineageTitle: 'Cinder-Span Lineage',
    originRealm: 'Cinder Cradle Caldera',
    whyExists: 'Heat-tempered membranes forged to ride violent volcanic updrafts without tearing.',
    loreText:
      'Feathers char above magma vents, so the caldera’s ancient flyers grew curved bone spars and resilient leather wings that catch scorching rising air.',
    resonanceTag: 'Magma Updraft',
  },
  butterfly: {
    id: 'butterfly',
    lineageTitle: 'Strait-Silk Lineage',
    originRealm: 'Maple Strait & Meadow',
    whyExists: 'Split swallowtail tips sense subtle crosswinds where two island breezes meet.',
    loreText:
      'Where maple petals drift toward Nimbus Market, travelers copied the swallowtail silhouette—twin tails steering gracefully across swirling sea currents.',
    resonanceTag: 'Crosswind Grace',
  },
  crystal: {
    id: 'crystal',
    lineageTitle: 'Refracted Quartz Lineage',
    originRealm: 'Crystal Conservatory & Glowdeep',
    whyExists: 'Faceted prism blades split faint starlight and cavern glow into usable lift beams.',
    loreText:
      'Deep beneath the islands where wind barely stirs, Glowdeep scholars shaped wings from floating pearl-quartz shards tuned to light instead of air.',
    resonanceTag: 'Prism Refraction',
  },
  phoenix: {
    id: 'phoenix',
    lineageTitle: 'Ember-Crest Lineage',
    originRealm: 'Sunnypeak & Ember Caldera',
    whyExists: 'Self-warming solar plumes melt freezing frost off wings at extreme high altitudes.',
    loreText:
      'First kindled when dawn-singers crossed the high cold ridges between Sunnypeak and Cinder Cradle, these radiant plumes turn stored ember magic into heat lift.',
    resonanceTag: 'Solar Thermal',
  },
  moth: {
    id: 'moth',
    lineageTitle: 'Moon-Velvet Lineage',
    originRealm: 'Moonfall Isle & Twilight Bazaar',
    whyExists: 'Plush down damps every wingbeat to complete silence under sleeping moons.',
    loreText:
      'Because loud gusts can stir the Hollows during restless nights, Moonfall’s watchkeepers adapted velvety moth wings that glide without casting a sound.',
    resonanceTag: 'Silent Glide',
  },
  petal: {
    id: 'petal',
    lineageTitle: 'Blossom-Drift Lineage',
    originRealm: 'Bellwood Treetops & Mochi Meadows',
    whyExists: 'Lightweight curved petals ride spring pollen streams while scattering healing seeds.',
    loreText:
      'Bellwood’s caretakers sing dormant meadow petals into living wings, repainting barren island ridges with drifting flowers as they soar overhead.',
    resonanceTag: 'Pollen Lift',
  },
  starlight: {
    id: 'starlight',
    lineageTitle: 'Astrolabe Orbit Lineage',
    originRealm: 'The Great Astrolabe & Moon Road',
    whyExists: 'Golden gyro-rings stabilize flight high above the cloud deck where air grows thin.',
    loreText:
      'Navigators charting the Moon Road needed steady poise where ordinary winds vanish; their crescent wings lock onto miniature brass-and-starlight orbits.',
    resonanceTag: 'Astral Balance',
  },
  tech: {
    id: 'tech',
    lineageTitle: 'Holo-Lattice Lineage',
    originRealm: 'Nimbus Market Sky-Docks',
    whyExists: 'Projected energy vanes adjust span instantly to haul trade cargo in shifting squalls.',
    loreText:
      'Tinkerers at Nimbus Market combined salvaged starlight lenses with Cirrus quartz runes, creating weightless holographic ribs that fold down on landing.',
    resonanceTag: 'Runic Lift',
  },
  bat: {
    id: 'bat',
    lineageTitle: 'Dusk-Echo Lineage',
    originRealm: 'Gloom Isle & Outer Caverns',
    whyExists: 'Elastic nocturne sails catch tight downdrafts around sea cliffs and dark arches.',
    loreText:
      'Shaped for sharp banking turns inside shadow-draped canyons, these velvet membranes pair naturally with echolocation beneath moonless cloud banks.',
    resonanceTag: 'Night Agility',
  },
  cloud: {
    id: 'cloud',
    lineageTitle: 'Cirrus-Mist Lineage',
    originRealm: 'Cirrus Castle',
    whyExists: 'Condensed sky-vapor pinions dissolve weightlessly into the castle’s own pearl-quartz currents.',
    loreText:
      'The oldest surviving form of the First Breath: soft sunlit cumulus sculpted by Zephyr’s dawn whistle so visitors can drift gently between sky and meadow.',
    resonanceTag: 'First Breath',
  },
};

export const WING_SHAPE_LORE: Record<string, TransformationShapeLore> = {
  classic: {
    id: 'classic',
    whyExists: 'Balanced everyday arch favored by wandering island messengers.',
    craftNote: 'Offers steady lift in calm meadow breezes and high cloud decks alike.',
  },
  swept: {
    id: 'swept',
    whyExists: 'Built to slice headwinds during fast crossings over the open strait.',
    craftNote: 'Borrowed from the swift gulls guiding ferries out of Tidepool Atoll.',
  },
  wide: {
    id: 'wide',
    whyExists: 'Maximizes surface area to ride lazy thermals with almost zero effort.',
    craftNote: 'Traditionally worn by Cirrus Castle ceremonial sky-guards.',
  },
  pointed: {
    id: 'pointed',
    whyExists: 'Sharp tips shed turbulence inside narrow Bellwood canopy tunnels.',
    craftNote: 'Preferred by couriers racing between wind-chime arches.',
  },
  double: {
    id: 'double',
    whyExists: 'Secondary lower vanes catch rising gusts for crisp mid-air hovering.',
    craftNote: 'Inspired by dragonflies darting above Mirror Fens.',
  },
  delicate: {
    id: 'delicate',
    whyExists: 'Compact silhouette weaves effortlessly indoors and between tree lanterns.',
    craftNote: 'Cherished by Whisperwood botanists and gentle tea-house hosts.',
  },
};

export const MERFOLK_STYLE_LORE: Record<string, TransformationLineageLore> = {
  pearl: {
    id: 'pearl',
    lineageTitle: 'Nacre-Song Lineage',
    originRealm: 'Pearl Reef & Coral Concert Hall',
    whyExists: 'Smooth mother-of-pearl scales reflect acoustic chimes cleanly through sunlit shallows.',
    loreText:
      'Born around the pink organ pipes of Coral Concert Hall, nacre scales amplify music underwater while gleaming in the lighthouse beams from Tidepool Atoll.',
    resonanceTag: 'Acoustic Shimmer',
  },
  coral: {
    id: 'coral',
    lineageTitle: 'Living-Reef Lineage',
    originRealm: 'Coral Cay Atolls',
    whyExists: 'Ruffled dorsal fins act like rudders through tight, jagged reef gardens.',
    loreText:
      'Reef tenders weave their silhouettes with living coral hues so shy sea sprites and lantern-fish swim beside them instead of scattering.',
    resonanceTag: 'Reef Maneuver',
  },
  abyssal: {
    id: 'abyssal',
    lineageTitle: 'Hadal-Glow Lineage',
    originRealm: 'Aurora Coral Trench & Abyssal Garden',
    whyExists: 'Bioluminescent fin ribs light pitch-black depths while flexing under crushing pressure.',
    loreText:
      'Where sunlight vanishes into icy midnight blue, the deepest merfolk evolved glowing lantern scales patterned like constellations along the trench floor.',
    resonanceTag: 'Deep Pressure',
  },
  kelp: {
    id: 'kelp',
    lineageTitle: 'Current-Leaf Lineage',
    originRealm: 'Emerald Kelp Forests',
    whyExists: 'Soft leaf-edged fins hush ripples and blend seamlessly into swaying kelp beds.',
    loreText:
      'Gardeners of the swaying underwater groves mimic sea-fronds so they can tend pearled sprouts and slip past curious Hollow currents unseen.',
    resonanceTag: 'Current Stealth',
  },
  shark: {
    id: 'shark',
    lineageTitle: 'Riptide-Vanguard Lineage',
    originRealm: 'Outer Strait & Sunken Plazas',
    whyExists: 'Hydrodynamic plating and a bold dorsal spine slice straight through fierce riptides.',
    loreText:
      'When Capt. Tidecrest’s ferries brave stormy swells, guardian divers take the streamlined vanguard form built for endurance and raw forward thrust.',
    resonanceTag: 'Riptide Thrust',
  },
  golden: {
    id: 'golden',
    lineageTitle: 'Sunken-Crown Lineage',
    originRealm: 'Starfall Sunken Plaza',
    whyExists: 'Sun-filigreed scales store surface daylight to warm swimmers in cool twilight water.',
    loreText:
      'Forged in memory of the sunlit plaza before the great tide rose over it, royal gold fins carry a faint glimmer of Aurelle’s sunrise beneath the sea dome.',
    resonanceTag: 'Stored Daylight',
  },
};

export const MERFOLK_SHAPE_LORE: Record<string, TransformationShapeLore> = {
  classic: {
    id: 'classic',
    whyExists: 'Twin balanced fluke suited for every depth from tidepool to trench.',
    craftNote: 'The original silhouette first sung in Pearl Reef.',
  },
  veil: {
    id: 'veil',
    whyExists: 'Long silky ribbons feel shifting currents long before waves arrive.',
    craftNote: 'Favored by dancers and soloists inside Coral Concert Hall.',
  },
  crescent: {
    id: 'crescent',
    whyExists: 'High-speed moon-blade sweep cuts drag on long ocean voyages.',
    craftNote: 'Adopted by messengers traveling north to the Aurora Coral Trench.',
  },
  fan: {
    id: 'fan',
    whyExists: 'Broad scalloped fluke generates effortless glide in calm sunlit lagoons.',
    craftNote: 'Popular among royal keepers of Starfall Sunken Plaza.',
  },
  dragon_fin: {
    id: 'dragon_fin',
    whyExists: 'Armored trident spines steady swimmers near surging hydrothermal vents.',
    craftNote: 'Forged by divers exploring the magma chimneys below Cinder Cradle.',
  },
};

export function getWingStyleLore(styleId?: string): TransformationLineageLore {
  return WING_STYLE_LORE[styleId || 'cloud'] || WING_STYLE_LORE.cloud;
}

export function getWingShapeLore(shapeId?: string): TransformationShapeLore {
  return WING_SHAPE_LORE[shapeId || 'classic'] || WING_SHAPE_LORE.classic;
}

export function getMerfolkStyleLore(styleId?: string): TransformationLineageLore {
  return MERFOLK_STYLE_LORE[styleId || 'pearl'] || MERFOLK_STYLE_LORE.pearl;
}

export function getMerfolkShapeLore(shapeId?: string): TransformationShapeLore {
  return MERFOLK_SHAPE_LORE[shapeId || 'classic'] || MERFOLK_SHAPE_LORE.classic;
}
