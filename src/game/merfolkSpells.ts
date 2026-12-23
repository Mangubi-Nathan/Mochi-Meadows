/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Mochi Meadows 2: Merfolk Underwater Spell Shift ("The Drowned Choir")
 *
 * Once Chapter 6 awakens Mochi's mer-transformation, diving no longer dampens
 * magic into weak surface casts. Because salt water conducts sound and memory
 * far deeper than air, every spell attunes to the archipelago's ancient ocean
 * currents—from the singing pipes of Coral Concert Hall to the hydrothermal
 * vents beneath Cinder Cradle and the glacial brine of Aurora Coral Trench.
 */

export interface MerfolkSpellVariant {
  variantName: string;
  icon: string;
  effectSummary: string;
  loreNote: string;
  ringColor: string;
  burstColors: readonly [string, string, string, string?];
  flashColor: string;
}

export const MERFOLK_SPELL_LORE_ENTRY = {
  id: 'merfolk-drowned-choir',
  t: 'The Drowned Choir — Merfolk Magic Shift',
  x: 'Before the Dawn Duet parted sky from sea, the First Lullaby echoed straight through salt water. When your mer-transformation awakens in Chapter 6, the ocean stops muting your spells and becomes your resonator: flame bends into volcanic vents linked to Cinder Cradle, wings reshape into manta currents, frost cools into Aurora Trench haloclines, and every note rides the singing coral pipes of Pearl Reef.',
};

export const MERFOLK_SPELL_VARIANTS: Record<string, MerfolkSpellVariant> = {
  star_sense: {
    variantName: 'Abyssal Lantern Pulse',
    icon: '🪼',
    effectSummary: 'Extends reveal aura (+35%), restores +15 stamina, and illuminates sunken pearls & Bubble Sanctuaries.',
    loreNote: 'Starlight scatters into sea-snow beneath the waves, so mer-magic awakens the living bioluminescence tended in the Western Abyssal Garden.',
    ringColor: '#38f0d8',
    burstColors: ['#38f0d8', '#67e8f9', '#a78bfa', '#e0fffb'],
    flashColor: '#c4fff7',
  },
  cloud_wings: {
    variantName: 'Manta Thermal Surge',
    icon: '🪽',
    effectSummary: 'Unlocked underwater! Launches a high-speed manta glide surge that scoops pearls in your wake and refunds +6 MP.',
    loreNote: 'The Reef Court keeps an older verse: sky-wings and manta fins were carved from the same breath before the islands drifted apart.',
    ringColor: '#38bdf8',
    burstColors: ['#38bdf8', '#7dd3fc', '#c4b5fd', '#e0f2fe'],
    flashColor: '#cceeff',
  },
  glimmer_step: {
    variantName: 'Riptide Slipstream',
    icon: '🌀',
    effectSummary: 'Boosts blink reach (+40% to 230px), widens pearl scoop to 66px, sprouts bioluminescent blooms, and refunds +3 MP per pearl.',
    loreNote: 'Instead of tearing through thin air, you fold into the swift whale-song slipstreams charted by Capt. Tidecrest.',
    ringColor: '#22d3ee',
    burstColors: ['#22d3ee', '#67e8f9', '#ffffff', '#6ee7b7'],
    flashColor: '#cffafe',
  },
  frost_bridge: {
    variantName: 'Halocline Ice-Current',
    icon: '🧊',
    effectSummary: 'Unlocked underwater! Wraps you in a crystalline brine shield (24s), wakes a cold dash surge, and calms nearby Hollows.',
    loreNote: 'Surface frost forms bridges, but mer-blood invokes the dense, glowing halocline streams beneath the Aurora Coral Trench.',
    ringColor: '#67e8f9',
    burstColors: ['#67e8f9', '#a5f3fc', '#34d399', '#e0f2fe'],
    flashColor: '#d9fbff',
  },
  tide_song: {
    variantName: 'Ancient Whale-Song Chorus',
    icon: '🐋',
    effectSummary: 'Doubles pearl openings (up to 6), extends speed surge (30s), refunds +12 MP, and soothes Hollows within 280px.',
    loreNote: 'Inside Pearl Reef, coral amphitheaters amplify a merfolk voice into the ocean bassline of the First Lullaby.',
    ringColor: '#14b8a6',
    burstColors: ['#2dd4bf', '#38bdf8', '#fde68a', '#ecfeff'],
    flashColor: '#c2f7f0',
  },
  moon_pull: {
    variantName: 'Lunar Trench Gyre',
    icon: '🫧',
    effectSummary: 'Extends pull field to 16s, scoops sunken pearls within 165px, and sweeps loose sunken doubloons (+6 🪙) from kelp currents.',
    loreNote: 'The Moon governs every tide across the Starlit Archipelago; transformed, you become the eye of a miniature abyssal gyre.',
    ringColor: '#818cf8',
    burstColors: ['#818cf8', '#38bdf8', '#c084fc', '#e0e7ff'],
    flashColor: '#dce2ff',
  },
  bloom: {
    variantName: 'Bioluminescent Coral Bloom',
    icon: '🪸',
    effectSummary: 'Grows 32 glowing anemones, wakes 2 bonus sunken pearls from the sand, restores +10 MP & full stamina, and calms Hollows (290px).',
    loreNote: 'Land wildflowers drown below the breakers, so your magic coaxes singing coral polyps from the reef floor like Coral Concert Hall.',
    ringColor: '#f472b6',
    burstColors: ['#f472b6', '#38bdf8', '#fde047', '#a7f3d0'],
    flashColor: '#ffd9ee',
  },
  hush_hug: {
    variantName: 'Reef Siren Lullaby',
    icon: '🐚',
    effectSummary: 'Doubles soothe radius (480px), calls reef friends from 450px, boosts friendship gifts (+5 🪙 bonus), and grants 18s Heart Aura.',
    loreNote: 'Sound travels far without fading beneath the waves—a gentle embrace turns into a luminous Siren Lullaby across the trench.',
    ringColor: '#fb7185',
    burstColors: ['#fb7185', '#f9a8d4', '#67e8f9', '#fef08a'],
    flashColor: '#ffdbe5',
  },
  ember_warmth: {
    variantName: 'Hydrothermal Vent Surge',
    icon: '🌋',
    effectSummary: 'Spawns a steaming Hot Spring vent, cracks barnacled shells for coins, grants 24s speed +10 MP, and soothes Hollows (300px).',
    loreNote: 'Open flame dies underwater, so your magic taps the volcanic seams tying Cinder Cradle to the ocean floor—erupting as mineral vents.',
    ringColor: '#fb923c',
    burstColors: ['#fb923c', '#facc15', '#38bdf8', '#ffedd5'],
    flashColor: '#ffe0c2',
  },
  echo_call: {
    variantName: 'Singing Coral Echolocation',
    icon: '📡',
    effectSummary: 'Massive 460px Memory Echo & Diary auto-discovery, 520px sonar wave, 420px Hollow soothing, and 2× coins on Echo finds.',
    loreNote: 'Water carries memory four times faster than air; through the coral organ pipes, Echo Call resonates across entire trenches.',
    ringColor: '#5eead4',
    burstColors: ['#5eead4', '#fde047', '#818cf8', '#ecfeff'],
    flashColor: '#ccfbf1',
  },
  dreamwalk: {
    variantName: 'Pelagic Mirage Form',
    icon: '🔮',
    effectSummary: 'Extends phase form to 26s, trails glowing jellyfish blooms, refills stamina, and calms Hollows within 340px (Moon Road ready Ch. 7+).',
    loreNote: 'Where moonlight fractures across the ocean ceiling, the border of the Moon Road thins into translucent jellyfish-light.',
    ringColor: '#a78bfa',
    burstColors: ['#a78bfa', '#38bdf8', '#f0abfc', '#e0f2fe'],
    flashColor: '#e8ddff',
  },
  dawn_break: {
    variantName: 'First-Light Reef Aurora',
    icon: '🌌',
    effectSummary: 'Unleashes 28s Reef Aurora + 32s Star Sense, 30 glowing blooms, up to 5 pearl patches, 520px soothing wave & +22 MP refund.',
    loreNote: 'Aurelle’s sunrise refracts down through the sea dome like the emerald Aurora Coral Trench, lighting the whole abyss in living gold.',
    ringColor: '#34d399',
    burstColors: ['#34d399', '#fde047', '#38bdf8', '#f472b6'],
    flashColor: '#d1fae5',
  },
  teleport: {
    variantName: 'Tidegate Chorus',
    icon: '🌀',
    effectSummary: 'Sings through the archipelago’s deep currents to fast-travel straight from the sea floor to any visited sanctuary.',
    loreNote: 'Every port in the Starlit Archipelago hums along a single tidal leyline beneath the surface waves.',
    ringColor: '#22d3ee',
    burstColors: ['#22d3ee', '#818cf8', '#6ee7b7', '#ffffff'],
    flashColor: '#cffafe',
  },
};

export function getMerfolkSpellVariant(spellId: string): MerfolkSpellVariant | null {
  return MERFOLK_SPELL_VARIANTS[spellId] || null;
}
