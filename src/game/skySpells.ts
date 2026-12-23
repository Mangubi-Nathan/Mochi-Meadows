/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Mochi Meadows 2: Winged Sky Flight Spell Shift ("The Zephyr Chorus")
 *
 * When Mochi transforms to fly—whether soaring through Cirrus Kingdom or
 * riding thermals over the islands—every spell attunes to the open heavens.
 * Unhindered by stone and forest, magic turns into high-altitude updrafts,
 * astrolabe beacons, cloud-silk jetstreams, and Bellwood canopy echoes.
 */

export interface SkySpellVariant {
  variantName: string;
  icon: string;
  effectSummary: string;
  loreNote: string;
  ringColor: string;
  burstColors: readonly [string, string, string, string?];
  flashColor: string;
}

export const SKY_SPELL_LORE_ENTRY = {
  id: 'sky-zephyr-chorus',
  t: 'The Zephyr Chorus — Winged Sky Magic',
  x: 'High above Mochi Meadows, Cirrus Castle drifts on sunlit pearl-quartz anchors tuned to Zephyr’s dawn whistle. When you transform to fly, your magic sheds earthbound limits: frost vapor swirls into Aurora Reach updrafts, fire climbs into solar thermals, tide energy turns into Nimbus trade winds, and every chime echoes clearly across the horizon like Aurelle’s Great Bell.',
};

export const SKY_SPELL_VARIANTS: Record<string, SkySpellVariant> = {
  star_sense: {
    variantName: 'Astrolabe Beacon',
    icon: '🌠',
    effectSummary: 'Extends reveal aura (+40%), restores +15 stamina, lifts altitude gently, and pings nearby Feathers & Rings.',
    loreNote: 'Above the cloud deck, your sight tunes to the Great Astrolabe measuring the rhythm between Moon’s lullaby and Aurelle’s dawn chimes.',
    ringColor: '#fde047',
    burstColors: ['#fde047', '#ffffff', '#7dd3fc', '#fef08a'],
    flashColor: '#fff9c4',
  },
  cloud_wings: {
    variantName: 'Sky-Silk Thermal Surge',
    icon: '🕊️',
    effectSummary: 'In Cirrus Kingdom, glides softly to the Meadow; over the surface, rockets upward with +18 stamina, pearl-wind scoop & +5 MP.',
    loreNote: 'Cloud-silk wings catch the sunlit pearl-quartz thermals keeping Cirrus Castle aloft—rising to ride higher winds or folding into a petal landing.',
    ringColor: '#7dd3fc',
    burstColors: ['#e0f2fe', '#7dd3fc', '#fde68a', '#ffffff'],
    flashColor: '#e6f7ff',
  },
  glimmer_step: {
    variantName: 'Gale Slipstream Dash',
    icon: '💨',
    effectSummary: 'Boosts air-blink reach (+45% to 240px), widens Feather/Ring/Star scoop to 68px, adds altitude lift & +50% scoop coins.',
    loreNote: 'Instead of hopping stone to stone, winged casters dart through the pentatonic wind tunnels joining Cirrus Castle to Bellwood Treetops.',
    ringColor: '#bae6fd',
    burstColors: ['#bae6fd', '#38bdf8', '#ffffff', '#fde047'],
    flashColor: '#e0f7ff',
  },
  frost_bridge: {
    variantName: 'Cirrus Frost-Thermal',
    icon: '🌨️',
    effectSummary: 'Unlocked mid-flight! Grants 22s Frost Shield, +10s free Thermal Glide, upward lift, and calms Hollows within 280px.',
    loreNote: 'Freezing cloud vapor spins sparkling updraft spires instead of lake ice—like the crisp aurora winds Penny & Quill race beneath.',
    ringColor: '#93c5fd',
    burstColors: ['#bae6fd', '#93c5fd', '#ffffff', '#6ee7b7'],
    flashColor: '#dbeafe',
  },
  tide_song: {
    variantName: 'Nimbus Jetstream Song',
    icon: '🌬️',
    effectSummary: 'Turns tide power into +18s Thermal Glide, 22s Jetstream speed, upward lift, scoops nearby Feathers/Rings/Stars (140px) & +10 MP.',
    loreNote: 'Rain clouds carry the ocean’s voice miles above the sea; singing to Nimbus Market’s trade winds reshapes water magic into pure air current.',
    ringColor: '#67e8f9',
    burstColors: ['#67e8f9', '#e0f2fe', '#fde68a', '#a5f3fc'],
    flashColor: '#d6faff',
  },
  moon_pull: {
    variantName: 'Celestial Vortex Pull',
    icon: '🪐',
    effectSummary: 'Extends pull field to 16s, reels in all Feathers, Rings & Stars within 190px, adds upward lift & +6 sky-dust coins.',
    loreNote: 'High above the island haze, the Moon’s gravity gathers stray feathers and starlight without earthbound friction.',
    ringColor: '#c4b5fd',
    burstColors: ['#c4b5fd', '#fde047', '#7dd3fc', '#ffffff'],
    flashColor: '#ede9fe',
  },
  bloom: {
    variantName: 'Aurelle Petal Gale',
    icon: '🌺',
    effectSummary: 'Scatters 30 sky blossoms, grants +14s free Thermal Glide, refills stamina & +10 MP, and calms Hollows (280px).',
    loreNote: 'Seeds lifted on Cirrus winds burst into color mid-flight before drifting down to repaint Mochi Meadows below.',
    ringColor: '#f9a8d4',
    burstColors: ['#f9a8d4', '#fde047', '#ffffff', '#86efac'],
    flashColor: '#fce7f3',
  },
  hush_hug: {
    variantName: 'Bellwood Wind-Chime Call',
    icon: '🎐',
    effectSummary: 'Expands soothing radius to 420px, calls friends below (400px), grants 18s Heart Aura, +20 stamina & +4 gift coins.',
    loreNote: 'From Bellamy’s high canopy bridges, an open-hearted chord rides across cloud banks like an arpeggio played on the wind.',
    ringColor: '#fda4af',
    burstColors: ['#fda4af', '#fde047', '#ffffff', '#c4b5fd'],
    flashColor: '#ffe4e6',
  },
  ember_warmth: {
    variantName: 'Sunfire Thermal Column',
    icon: '☀️',
    effectSummary: 'Rockets you upward in a hot-air column, grants +22s free Thermal Glide, 24s speed, full stamina, +8 MP & clears snowstorms.',
    loreNote: 'Sunlight warming the cloud deck builds the strongest rising thermals—turning flame magic into effortless vertical lift.',
    ringColor: '#fbbf24',
    burstColors: ['#fbbf24', '#fb923c', '#ffffff', '#fde68a'],
    flashColor: '#fef3c7',
  },
  echo_call: {
    variantName: 'Great Bell Sky Resonance',
    icon: '🛎️',
    effectSummary: 'Massive 480px sky sonar wave, auto-collects Echoes & Diary Pages within 420px (1.5× coins), and soothes Hollows (420px).',
    loreNote: 'With no walls or canopies to muffle the sound, every chime echoes with the pure bronze voice of Aurelle’s Great Bell.',
    ringColor: '#fcd34d',
    burstColors: ['#fcd34d', '#7dd3fc', '#f9a8d4', '#ffffff'],
    flashColor: '#fef9c3',
  },
  dreamwalk: {
    variantName: 'Starlight Aurora Drift',
    icon: '✨',
    effectSummary: 'Extends phase form to 24s, grants +20s free Thermal Glide, lifts altitude, refills stamina & opens the Moon Road (Ch. 7+).',
    loreNote: 'At high altitude where cloud-silk brushes the stars, winged magic thins the border between waking sky and the Moon Road.',
    ringColor: '#d8b4fe',
    burstColors: ['#d8b4fe', '#6ee7b7', '#7dd3fc', '#ffffff'],
    flashColor: '#f3e8ff',
  },
  dawn_break: {
    variantName: 'Zenith Dawnbreak Surge',
    icon: '🌄',
    effectSummary: '30s Dawn aura + 30s Star Sense + 26s Thermal Glide, huge upward boost, scoops up to 5 sky items (220px), +22 MP & 500px soothe.',
    loreNote: 'Cast from the open heavens, Dawn Break rings out unmuffled—rekindling the golden sunrise that once gilded every terrace of Cirrus Castle.',
    ringColor: '#fb923c',
    burstColors: ['#fde047', '#fb923c', '#f472b6', '#ffffff'],
    flashColor: '#ffedd5',
  },
  teleport: {
    variantName: 'Zephyr Waygate',
    icon: '🌀',
    effectSummary: 'Rides the high-altitude jetstreams to fast-travel straight from the sky to any visited town sanctuary.',
    loreNote: 'Every cloudspire and island dock connects along Cirrus Castle’s golden jetstream chart.',
    ringColor: '#38bdf8',
    burstColors: ['#38bdf8', '#fde047', '#ffffff', '#c4b5fd'],
    flashColor: '#e0f2fe',
  },
};

export function getSkySpellVariant(spellId: string): SkySpellVariant | null {
  return SKY_SPELL_VARIANTS[spellId] || null;
}
