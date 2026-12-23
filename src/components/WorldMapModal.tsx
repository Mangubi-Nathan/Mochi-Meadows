import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import {
  N,
  T,
  BIOME_NAMES,
  Town,
  NPC,
  StarGem,
  Pearl,
  Feather,
  Quest,
  Ring,
  HollowCreature,
  hash,
  vn,
  fbm,
  getNpcLayer,
} from '../game/engine';
import type { SeasonId } from '../game/constants';
import { getSeasonalBiomeColor } from '../game/seasons';
import { MEMORY_ECHOES, MOON_DIARY_PAGES, TOWNS_DATA_MM2 } from '../game/worldData';
import { distToSegment, getGlowdeepCell, getMoonRoadCell } from '../game/realmCells';
import { WORLD_ANCHORS } from '../game/worldAnchors';
import { getTownCulture } from '../game/townCulture';
import { useDeviceProfile } from '../game/useDeviceProfile';

export type MapLayerId = 0 | 1 | 2 | 3 | 4;

const MIN_ZOOM = 0.14;
const MAX_ZOOM = 10.0;
const BASE_MAP_SIZE = N * 4; // 1680px base coordinate canvas

interface WorldMapModalProps {
  terrain: Uint8Array;
  underwaterDecor?: Uint8Array;
  townMap?: Uint8Array;
  skyTerrain?: Uint8Array;
  skyDecor?: Uint8Array;
  towns: Town[];
  npcs: NPC[];
  hollows?: HollowCreature[];
  rings?: Ring[];
  playerPos: { x: number; y: number; sky: boolean; dive: boolean; glowdeep?: boolean; moonroad?: boolean };
  playerName: string;
  currentBiomeName: string;
  stars: StarGem[];
  pearls: Pearl[];
  feathers: Feather[];
  quests: Quest[];
  mana?: number;
  season?: SeasonId;
  showKeyboardHints?: boolean;
  useTouchUI?: boolean;
  onTeleportToTown?: (town: Town) => void;
  onClose: () => void;
}

interface AreaDetail {
  id: string;
  title: string;
  subtitle: string;
  type: 'town' | 'npc' | 'tree' | 'landmark' | 'hollow' | 'point';
  x: number;
  y: number;
  icon: string;
  description: string;
  residents?: string[];
  collectiblesInfo?: string;
  distancePaces?: number;
  direction?: string;
  townObj?: Town;
}

interface PhaseLandmark {
  id: string;
  layer: MapLayerId;
  name: string;
  subtitle: string;
  icon: string;
  tx: number;
  ty: number;
  color: string;
  description: string;
  residents?: string[];
}

interface FocusHub {
  id: string;
  label: string;
  icon: string;
  tx: number;
  ty: number;
  zoom: number;
  detail: Omit<AreaDetail, 'distancePaces' | 'direction'>;
}

const ARCHIPELAGO_ISLANDS = [
  { name: WORLD_ANCHORS.islands.lanternIsle.name, tx: WORLD_ANCHORS.islands.lanternIsle.tx, ty: WORLD_ANCHORS.islands.lanternIsle.ty, icon: '🏮', desc: 'The verdant heart of the Starlit Archipelago where the Sacred Lantern Tree takes root.' },
  { name: WORLD_ANCHORS.islands.honeycombHills.name, tx: WORLD_ANCHORS.islands.honeycombHills.tx, ty: WORLD_ANCHORS.islands.honeycombHills.ty, icon: '🍯', desc: 'Golden clover terraces, honey windmills, and Bumble’s humming apiaries.' },
  { name: WORLD_ANCHORS.islands.tidepoolAtoll.name, tx: WORLD_ANCHORS.islands.tidepoolAtoll.tx, ty: WORLD_ANCHORS.islands.tidepoolAtoll.ty, icon: '🐚', desc: 'Crescent coral lagoons, starlight tidepools, and Tidbit’s coastal lighthouse.' },
  { name: WORLD_ANCHORS.islands.cinderCradle.name, tx: WORLD_ANCHORS.islands.cinderCradle.tx, ty: WORLD_ANCHORS.islands.cinderCradle.ty, icon: '🌋', desc: 'Steaming volcanic hot springs, glowing lava lamps, and Ember’s warm hearth.' },
  { name: WORLD_ANCHORS.islands.mirrorFens.name, tx: WORLD_ANCHORS.islands.mirrorFens.tx, ty: WORLD_ANCHORS.islands.mirrorFens.ty, icon: '🪷', desc: 'Misty weeping willows, luminous lily pads, and echoing opera lagoons.' },
  { name: WORLD_ANCHORS.islands.auroraReach.name, tx: WORLD_ANCHORS.islands.auroraReach.tx, ty: WORLD_ANCHORS.islands.auroraReach.ty, icon: '❄️', desc: 'Frosted crystal caves and snowfields crowned by dancing emerald auroras.' },
  { name: WORLD_ANCHORS.islands.chimeCanopy.name, tx: WORLD_ANCHORS.islands.chimeCanopy.tx, ty: WORLD_ANCHORS.islands.chimeCanopy.ty, icon: '🔔', desc: 'Towering bellwood boughs linked by pentatonic rope bridges.' },
  { name: WORLD_ANCHORS.islands.dawnSpire.name, tx: WORLD_ANCHORS.islands.dawnSpire.tx, ty: WORLD_ANCHORS.islands.dawnSpire.ty, icon: '🌅', desc: 'The golden eastern summit where Aurelle awaits the Dawn Duet.' },
  { name: WORLD_ANCHORS.islands.sapphireBluff.name, tx: WORLD_ANCHORS.islands.sapphireBluff.tx, ty: WORLD_ANCHORS.islands.sapphireBluff.ty, icon: '⚓', desc: 'Wind-carved sapphire headlands and lighthouse cliffs watching the far western sea.' },
  { name: WORLD_ANCHORS.islands.mapleMist.name, tx: WORLD_ANCHORS.islands.mapleMist.tx, ty: WORLD_ANCHORS.islands.mapleMist.ty, icon: '🍁', desc: 'Crimson blossom woodlands and cedar wind-chimes suspended in misty strait breezes.' },
  { name: WORLD_ANCHORS.islands.starfallShoals.name, tx: WORLD_ANCHORS.islands.starfallShoals.tx, ty: WORLD_ANCHORS.islands.starfallShoals.ty, icon: '🔭', desc: 'Warm southeastern sandbars and brass astrolabes where shooting stars touch the tide.' },
];

const PHASE_LANDMARKS: PhaseLandmark[] = [
  // Layer 0: Ground portals & docks
  {
    id: 'lm-lantern-tree',
    layer: 0,
    name: 'Sacred Lantern Tree',
    subtitle: 'Heart of Lantern Isle · Portal Roots',
    icon: '🌟',
    tx: WORLD_ANCHORS.towns.lanternTree.tx,
    ty: WORLD_ANCHORS.towns.lanternTree.ty,
    color: '#ffd23f',
    description: 'Ancient glowing tree whose roots descend into Glowdeep Caverns and whose Lantern Doors connect the realms.',
    residents: ['Wick', 'Pip'],
  },
  {
    id: 'lm-mochi-hamlet',
    layer: 0,
    name: 'Moonlit Cottage & Hamlet',
    subtitle: 'Home Sanctuary',
    icon: '🏡',
    tx: WORLD_ANCHORS.towns.mochiHamlet.tx,
    ty: WORLD_ANCHORS.towns.mochiHamlet.ty,
    color: '#ff9ebb',
    description: 'Your cozy cottage sanctuary with botanical garden plots, music box, coral aquarium, and neighbors.',
  },
  {
    id: 'lm-dawn-spire',
    layer: 0,
    name: 'Dawn Spire Summit',
    subtitle: 'Eastern Sanctuary',
    icon: '🌅',
    tx: WORLD_ANCHORS.towns.dawnSpireSummit.tx,
    ty: WORLD_ANCHORS.towns.dawnSpireSummit.ty,
    color: '#ffd23f',
    description: 'A soaring golden spire on the eastern horizon where the Dawn Chorus will one day be sung.',
    residents: ['Aurelle'],
  },

  // Layer 1: Reef / Sea landmarks
  {
    id: 'lm-coral-hall',
    layer: 1,
    name: 'Coral Concert Hall',
    subtitle: 'Resonant Undersea Amphitheater',
    icon: '🪸',
    tx: WORLD_ANCHORS.reef.coralConcertHall.tx,
    ty: WORLD_ANCHORS.reef.coralConcertHall.ty,
    color: '#ff7aa8',
    description: 'A natural prism of singing pink coral tubes where sea currents carry ancient whale-song echoes.',
  },
  {
    id: 'lm-atoll-trench',
    layer: 1,
    name: 'Atoll Sunken Ruins',
    subtitle: 'Submerged Tidepool Cavern',
    icon: '🏛️',
    tx: WORLD_ANCHORS.reef.atollSunkenRuins.tx,
    ty: WORLD_ANCHORS.reef.atollSunkenRuins.ty,
    color: '#52d6c6',
    description: 'Ancient stone arches beneath Tidepool Atoll accessible at low tide, guarding lost sea pearls.',
    residents: ['Atollia'],
  },
  {
    id: 'lm-abyss-trench',
    layer: 1,
    name: 'Starlit Kelp Trench',
    subtitle: 'Deep Bioluminescent Reef',
    icon: '🌿',
    tx: WORLD_ANCHORS.reef.starlitKelpTrench.tx,
    ty: WORLD_ANCHORS.reef.starlitKelpTrench.ty,
    color: '#7bd88f',
    description: 'Towering emerald sea-kelp sway beside deep sapphire trenches where Moon Koi and Lantern Eels glide.',
    residents: ['Kelpie'],
  },
  {
    id: 'lm-dock-whirlpool',
    layer: 1,
    name: 'Driftwood Dive Lagoon',
    subtitle: 'Surface Entry Reef',
    icon: '🌀',
    tx: WORLD_ANCHORS.reef.driftwoodDiveLagoon.tx,
    ty: WORLD_ANCHORS.reef.driftwoodDiveLagoon.ty,
    color: '#68c4e4',
    description: 'Clear turquoise plunge-basin just off Driftwood Dock. Great starting spot for pearl diving.',
  },
  {
    id: 'lm-pearl-grotto',
    layer: 1,
    name: 'Sunken Pearl Grotto',
    subtitle: 'Western Pearlescent Shrine',
    icon: '🫧',
    tx: WORLD_ANCHORS.reef.sunkenPearlGrotto.tx,
    ty: WORLD_ANCHORS.reef.sunkenPearlGrotto.ty,
    color: '#a8f7ff',
    description: 'Quiet mother-of-pearl sea arch between Sapphire Bluff and Maple Mist cradling ancient giant clams.',
    residents: ['Coraline'],
  },
  {
    id: 'lm-aurora-trench',
    layer: 1,
    name: 'Aurora Coral Trench',
    subtitle: 'Northern Glacial Reef Sanctuary',
    icon: '🧊',
    tx: WORLD_ANCHORS.reef.auroraCoralTrench.tx,
    ty: WORLD_ANCHORS.reef.auroraCoralTrench.ty,
    color: '#2fe6b5',
    description: 'Glowing emerald coral canyon under the far northern sea currents, anchored by a warm Bubble Sanctuary.',
    residents: ['Nautilus'],
  },
  {
    id: 'lm-whale-sanctuary',
    layer: 1,
    name: 'Northern Whale Sanctuary',
    subtitle: 'Northwestern Deep Shelf',
    icon: '🐋',
    tx: WORLD_ANCHORS.reef.northernWhaleSanctuary.tx,
    ty: WORLD_ANCHORS.reef.northernWhaleSanctuary.ty,
    color: '#7ee8fa',
    description: 'Broad sapphire kelp meadow west of Aurora Trench where luminous ocean songs drift undisturbed.',
    residents: ['Baleen'],
  },
  {
    id: 'lm-abyssal-garden',
    layer: 1,
    name: 'Western Abyssal Garden',
    subtitle: 'Far Western Bubble Outpost',
    icon: '🎐',
    tx: WORLD_ANCHORS.reef.westernAbyssalGarden.tx,
    ty: WORLD_ANCHORS.reef.westernAbyssalGarden.ty,
    color: '#6ef2ff',
    description: 'Marble sea-lantern colonnade and Bubble Sanctuary tucked west of Honeycomb Hills & Sapphire Bluff.',
    residents: ['Lumina'],
  },
  {
    id: 'lm-eastern-shipwreck',
    layer: 1,
    name: 'Eastern Shipwreck Cove',
    subtitle: 'Far Eastern Treasure Shelf',
    icon: '⚓',
    tx: WORLD_ANCHORS.reef.easternShipwreckCove.tx,
    ty: WORLD_ANCHORS.reef.easternShipwreckCove.ty,
    color: '#ffcf70',
    description: 'Ancient galleon ribs resting north of Dawn Spire surrounded by glittering pearl oysters.',
    residents: ['Shelly'],
  },
  {
    id: 'lm-cinder-vents',
    layer: 1,
    name: 'Cinder Thermal Vents',
    subtitle: 'Southern Geothermal Sea Floor',
    icon: '🌋',
    tx: WORLD_ANCHORS.reef.cinderThermalVents.tx,
    ty: WORLD_ANCHORS.reef.cinderThermalVents.ty,
    color: '#ff8e42',
    description: 'Warm bubbling sea-chimneys warming the southern ocean between Cinder Cradle and Starfall Shoals.',
    residents: ['Fumar'],
  },
  {
    id: 'lm-starfall-sea',
    layer: 1,
    name: 'Starfall Sunken Plaza',
    subtitle: 'Southeastern Star-Coral Outpost',
    icon: '🌟',
    tx: WORLD_ANCHORS.reef.starfallSunkenPlaza.tx,
    ty: WORLD_ANCHORS.reef.starfallSunkenPlaza.ty,
    color: '#ff9ebb',
    description: 'Sunken marble astrolabe and twin Bubble Sanctuaries blooming where shooting stars kiss the southern sea.',
    residents: ['Astrea'],
  },
  {
    id: 'lm-abyssal-glass',
    layer: 1,
    name: 'Abyssal Glass Arch',
    subtitle: 'Southwestern Deep Horizon',
    icon: '🐚',
    tx: WORLD_ANCHORS.reef.abyssalGlassArch.tx,
    ty: WORLD_ANCHORS.reef.abyssalGlassArch.ty,
    color: '#b4f0ff',
    description: 'Translucent sea-glass archway beyond Tidepool Atoll guarding deep-water treasures and fresh air domes.',
    residents: ['Nacre'],
  },
  {
    id: 'lm-heart-reef',
    layer: 1,
    name: 'Heart Reef Sanctuary',
    subtitle: 'Central Open Sea Crossroads',
    icon: '🫧',
    tx: WORLD_ANCHORS.reef.heartReefVault.tx,
    ty: WORLD_ANCHORS.reef.heartReefVault.ty,
    color: '#4be3d6',
    description: 'Luminous central sea cavern beneath Lantern Isle with fresh Bubble Sanctuaries, pearl beds, and open currents connecting all four sides of the ocean.',
    residents: ['Maris'],
  },

  // Layer 2: Sky Kingdom landmarks
  {
    id: 'lm-cirrus-castle',
    layer: 2,
    name: 'Cirrus Castle',
    subtitle: 'Royal Cloud Citadel',
    icon: '🏰',
    tx: WORLD_ANCHORS.sky.cirrusCastle.tx,
    ty: WORLD_ANCHORS.sky.cirrusCastle.ty,
    color: '#ffd23f',
    description: 'Gleaming alabaster palace floating high above Lantern Isle, home to the Sky Court and rainbow rings.',
  },
  {
    id: 'lm-nimbus-market',
    layer: 2,
    name: 'Nimbus Market',
    subtitle: 'Floating Cloud Bazaar',
    icon: '🛍️',
    tx: WORLD_ANCHORS.sky.nimbusMarket.tx,
    ty: WORLD_ANCHORS.sky.nimbusMarket.ty,
    color: '#8fd5ff',
    description: 'An airy trade terrace draped in rainbow awnings where skyfarers barter cloud feathers and starlight wares.',
  },
  {
    id: 'lm-updraft-spire',
    layer: 2,
    name: 'Sunrise Updraft Spire',
    subtitle: 'Eastern Wind Thermal',
    icon: '🌬️',
    tx: WORLD_ANCHORS.sky.sunriseUpdraftSpire.tx,
    ty: WORLD_ANCHORS.sky.sunriseUpdraftSpire.ty,
    color: '#ffe37a',
    description: 'Warm rising currents spiraling high above Dawn Spire, lifting gliders effortlessly toward the upper clouds.',
  },
  {
    id: 'lm-aether-garden',
    layer: 2,
    name: 'Aether Sky Garden',
    subtitle: 'Western Wind Harp Conservatory',
    icon: '🪷',
    tx: WORLD_ANCHORS.sky.aetherGarden.tx,
    ty: WORLD_ANCHORS.sky.aetherGarden.ty,
    color: '#9ee8ff',
    description: 'Floating blossom veranda where Zephyr tends the western jetstream’s marble wind-harp arch.',
    residents: ['Zephyr'],
  },

  // Layer 3: Glowdeep landmarks
  {
    id: 'lm-rooted-rest',
    layer: 3,
    name: 'Rooted Rest & Nana’s Hearth',
    subtitle: 'Heart of Glowdeep Caverns',
    icon: '🌳',
    tx: WORLD_ANCHORS.glowdeep.rootedRest.tx,
    ty: WORLD_ANCHORS.glowdeep.rootedRest.ty,
    color: '#7bd88f',
    description: 'Golden roots of Nana Mochi cradle a tranquil cavern hub with the cauldron for the Soup of Remembering.',
    residents: ['Lumi'],
  },
  {
    id: 'lm-gondola-west',
    layer: 3,
    name: 'Spore Grotto Gondola Pier',
    subtitle: 'Western Canal Station',
    icon: '🚤',
    tx: WORLD_ANCHORS.glowdeep.sporeGrotto.tx,
    ty: WORLD_ANCHORS.glowdeep.sporeGrotto.ty,
    color: '#45e3f5',
    description: 'Lantern-lit crystal gondola dock floating on liquid starlight currents beneath Tidepool Atoll.',
    residents: ['Mycel'],
  },
  {
    id: 'lm-cinder-geode',
    layer: 3,
    name: 'Magma Geode Vault',
    subtitle: 'Southern Thermal Cavern',
    icon: '💎',
    tx: WORLD_ANCHORS.glowdeep.magmaGeode.tx,
    ty: WORLD_ANCHORS.glowdeep.magmaGeode.ty,
    color: '#ff9f70',
    description: 'Warm amber amethyst veins beneath Cinder Cradle where underground springs boil peacefully.',
    residents: ['Basalt'],
  },
  {
    id: 'lm-aurora-cavern',
    layer: 3,
    name: 'Prism Ice Grotto',
    subtitle: 'Northeastern Crystal Hall',
    icon: '💠',
    tx: WORLD_ANCHORS.glowdeep.prismIce.tx,
    ty: WORLD_ANCHORS.glowdeep.prismIce.ty,
    color: '#b48cff',
    description: 'Refracting quartz pillars singing softly with crystal Cave Echoes below Aurora Reach.',
    residents: ['Glowbell'],
  },
  {
    id: 'lm-se-echo-cavern',
    layer: 3,
    name: 'SE Echo Cavern',
    subtitle: 'Southeastern Acoustic Amphitheater',
    icon: '🎵',
    tx: WORLD_ANCHORS.glowdeep.seEchoCavern.tx,
    ty: WORLD_ANCHORS.glowdeep.seEchoCavern.ty,
    color: '#d299ff',
    description: 'Tiered quartz amphitheater below Mirror Fens where resonant crystal pipes echo cavern songs.',
    residents: ['Resona'],
  },
  {
    id: 'lm-crystal-conservatory',
    layer: 3,
    name: 'Crystal Conservatory',
    subtitle: 'Eastern Luminous Chime Cavern',
    icon: '🔮',
    tx: WORLD_ANCHORS.glowdeep.crystalConservatory.tx,
    ty: WORLD_ANCHORS.glowdeep.crystalConservatory.ty,
    color: '#6bf5c9',
    description: 'Emerald-and-amethyst cavern gallery extending beneath the eastern sea toward Dawn Spire.',
    residents: ['Facet'],
  },
  {
    id: 'lm-deep-canal-hub',
    layer: 3,
    name: 'Deep Canal Basin',
    subtitle: 'Northwestern Gondola Terminal',
    icon: '⚓',
    tx: WORLD_ANCHORS.glowdeep.deepCanalHub.tx,
    ty: WORLD_ANCHORS.glowdeep.deepCanalHub.ty,
    color: '#52f2e0',
    description: 'Broad cyan canal hub joining the northwestern subterranean waterway with the outer ring canal.',
    residents: ['Venn'],
  },
  {
    id: 'lm-northern-root-vault',
    layer: 3,
    name: 'Northern Root Vault',
    subtitle: 'Far Northern Taproot Chamber',
    icon: '🌿',
    tx: WORLD_ANCHORS.glowdeep.northernRootVault.tx,
    ty: WORLD_ANCHORS.glowdeep.northernRootVault.ty,
    color: '#ffd23f',
    description: 'Ancient golden roots beneath Chime Canopy anchoring the northern perimeter ring canal.',
    residents: ['Acorn'],
  },
  {
    id: 'lm-nw-spore-basin',
    layer: 3,
    name: 'North-West Spore Basin',
    subtitle: 'Outer Perimeter Mushroom Vault',
    icon: '🍄',
    tx: WORLD_ANCHORS.glowdeep.northWestSporeBasin.tx,
    ty: WORLD_ANCHORS.glowdeep.northWestSporeBasin.ty,
    color: '#64f5c1',
    description: 'Vast far-northwestern glowcap cavern along the subterranean ring canal.',
    residents: ['Sporella'],
  },
  {
    id: 'lm-ne-prism-sanctum',
    layer: 3,
    name: 'North-East Prism Sanctum',
    subtitle: 'Far Corner Quartz Vault',
    icon: '✨',
    tx: WORLD_ANCHORS.glowdeep.northEastPrismSanctum.tx,
    ty: WORLD_ANCHORS.glowdeep.northEastPrismSanctum.ty,
    color: '#c298ff',
    description: 'Shimmering amethyst crystal hall at the northeastern boundary of Glowdeep.',
    residents: ['Quartz'],
  },
  {
    id: 'lm-western-cinder-well',
    layer: 3,
    name: 'Western Cinder Well',
    subtitle: 'Outer Geothermal Wellhead',
    icon: '🕯️',
    tx: WORLD_ANCHORS.glowdeep.westernCinderWell.tx,
    ty: WORLD_ANCHORS.glowdeep.westernCinderWell.ty,
    color: '#ffae4d',
    description: 'Steaming basalt geothermal well warming the far western subterranean canals beneath Sapphire Bluff.',
    residents: ['Emberkin'],
  },
  {
    id: 'lm-eastern-echo-spire',
    layer: 3,
    name: 'Eastern Echo Spire',
    subtitle: 'Far Eastern Quartz Obelisk',
    icon: '🔔',
    tx: WORLD_ANCHORS.glowdeep.easternEchoSpire.tx,
    ty: WORLD_ANCHORS.glowdeep.easternEchoSpire.ty,
    color: '#9ee8ff',
    description: 'Soaring quartz chime obelisk ringing beneath Dawn Spire along the eastern subterranean loop.',
    residents: ['Chime'],
  },
  {
    id: 'lm-sw-subterranean-bay',
    layer: 3,
    name: 'SW Subterranean Bay',
    subtitle: 'Southwestern Canal Harbor',
    icon: '⛵',
    tx: WORLD_ANCHORS.glowdeep.southWestSubterraneanBay.tx,
    ty: WORLD_ANCHORS.glowdeep.southWestSubterraneanBay.ty,
    color: '#68c4e4',
    description: 'Quiet lantern-lit bay mooring glowing skiffs at the southwestern corner of Glowdeep Caverns.',
    residents: ['Brook'],
  },
  {
    id: 'lm-ember-caldera',
    layer: 3,
    name: 'Ember Caldera Grotto',
    subtitle: 'Southeastern Thermal Reservoir',
    icon: '🔥',
    tx: WORLD_ANCHORS.glowdeep.southEastEmberCaldera.tx,
    ty: WORLD_ANCHORS.glowdeep.southEastEmberCaldera.ty,
    color: '#ff9642',
    description: 'Warm amber magma cavern feeding both Magma Geode Vault and the Southern Deep Gorge.',
    residents: ['Caldera'],
  },
  {
    id: 'lm-southern-gorge',
    layer: 3,
    name: 'Southern Deep Gorge',
    subtitle: 'Far Southern Perimeter Reach',
    icon: '🪨',
    tx: WORLD_ANCHORS.glowdeep.southernDeepGorge.tx,
    ty: WORLD_ANCHORS.glowdeep.southernDeepGorge.ty,
    color: '#ff7aa8',
    description: 'Echoing canyon along the southernmost subterranean loop beneath Cinder Cradle.',
    residents: ['Gorge'],
  },

  // Layer 4: Moon Road landmarks
  {
    id: 'lm-moons-teahouse',
    layer: 4,
    name: 'The Moon’s Tea House',
    subtitle: 'Chamomile & Twilight Pavilion',
    icon: '🍵',
    tx: WORLD_ANCHORS.moonroad.teaHouse.tx,
    ty: WORLD_ANCHORS.moonroad.teaHouse.ty,
    color: '#ffd23f',
    description: 'A cozy starlit veranda suspended on silver beams where The Moon pours chamomile twilight tea.',
    residents: ['The Moon'],
  },
  {
    id: 'lm-twin-stars',
    layer: 4,
    name: 'Twin Stars Gazebo',
    subtitle: 'Northern Constellation Arch',
    icon: '✨',
    tx: WORLD_ANCHORS.moonroad.twinStars.tx,
    ty: WORLD_ANCHORS.moonroad.twinStars.ty,
    color: '#b48cff',
    description: 'Crystal arch dedicated to Kevin & Kevin, shimmering along the northwestern silver ribbon road.',
    residents: ['Gemini'],
  },
  {
    id: 'lm-unsung-shrine',
    layer: 4,
    name: 'Shrine of the Unsung Verse',
    subtitle: 'Bridge of Two Notes',
    icon: '🎶',
    tx: WORLD_ANCHORS.moonroad.unsungShrine.tx,
    ty: WORLD_ANCHORS.moonroad.unsungShrine.ty,
    color: '#ff7aa8',
    description: 'Where the 9th Unsung Verse waits between the notes of the Lullaby and the Reveille.',
    residents: ['Cadence'],
  },
  {
    id: 'lm-edge-silence',
    layer: 4,
    name: 'The Edge of Silence',
    subtitle: 'Dusk’s Watchtower',
    icon: '🖤',
    tx: WORLD_ANCHORS.moonroad.edgeOfSilence.tx,
    ty: WORLD_ANCHORS.moonroad.edgeOfSilence.ty,
    color: '#cbd5e1',
    description: 'Quiet twilight horizon where Dusk the Hollow King whistles his unresolved 4-note melody.',
    residents: ['Dusk'],
  },
  {
    id: 'lm-crescent-belvedere',
    layer: 4,
    name: 'Crescent Belvedere',
    subtitle: 'Western Starlight Overlook',
    icon: '🌙',
    tx: WORLD_ANCHORS.moonroad.crescentBelvedere.tx,
    ty: WORLD_ANCHORS.moonroad.crescentBelvedere.ty,
    color: '#8fd5ff',
    description: 'Silver crescent observatory floating above the western sea along the path from West Crescent Landing.',
    residents: ['Selene'],
  },
  {
    id: 'lm-zenith-observatory',
    layer: 4,
    name: 'Zenith Observatory',
    subtitle: 'Northern Celestial Rotunda',
    icon: '🔭',
    tx: WORLD_ANCHORS.moonroad.zenithAstralObservatory.tx,
    ty: WORLD_ANCHORS.moonroad.zenithAstralObservatory.ty,
    color: '#ffd23f',
    description: 'Marble stargazing dome crowning the northern Moon Road orbital ring and nebula walkways.',
    residents: ['Comet'],
  },
  {
    id: 'lm-south-stair-landing',
    layer: 4,
    name: 'South Stair Landing',
    subtitle: 'Southern Marble Ascent',
    icon: '🪜',
    tx: WORLD_ANCHORS.moonroad.southStairLanding.tx,
    ty: WORLD_ANCHORS.moonroad.southStairLanding.ty,
    color: '#ffd87a',
    description: 'Grand ascending starlight stairs linking the southern orbital loop straight toward The Moon’s Tea House.',
    residents: ['Solstice'],
  },
  {
    id: 'lm-west-crescent-landing',
    layer: 4,
    name: 'West Crescent Landing',
    subtitle: 'Southwestern Star-Skiff Dock',
    icon: '⛵',
    tx: WORLD_ANCHORS.moonroad.westCrescentLanding.tx,
    ty: WORLD_ANCHORS.moonroad.westCrescentLanding.ty,
    color: '#7de0ff',
    description: 'Floating silver balcony with a moored starlight skiff suspended above Tidepool Atoll.',
    residents: ['Mariner'],
  },
  {
    id: 'lm-nw-comet-bridge',
    layer: 4,
    name: 'North-West Comet Bridge',
    subtitle: 'Corner Constellation Terrace',
    icon: '☄️',
    tx: WORLD_ANCHORS.moonroad.northWestCometBridge.tx,
    ty: WORLD_ANCHORS.moonroad.northWestCometBridge.ty,
    color: '#d8b4fe',
    description: 'Starlit orbital landing in the northwestern sky linking Twin Stars Gazebo to the outer star ring.',
    residents: ['Halley'],
  },
  {
    id: 'lm-ne-aurora-promenade',
    layer: 4,
    name: 'North-East Aurora Promenade',
    subtitle: 'Eastern Comet Veranda',
    icon: '🌌',
    tx: WORLD_ANCHORS.moonroad.northEastAuroraPromenade.tx,
    ty: WORLD_ANCHORS.moonroad.northEastAuroraPromenade.ty,
    color: '#9ef4ff',
    description: 'Shimmering ribbon terrace overlooking northern aurora nebulae on the way to Dusk’s watchtower.',
    residents: ['Borealis'],
  },
  {
    id: 'lm-western-starlight-wharf',
    layer: 4,
    name: 'Western Starlight Wharf',
    subtitle: 'Far Western Cloudship Pier',
    icon: '🛸',
    tx: WORLD_ANCHORS.moonroad.westernStarlightWharf.tx,
    ty: WORLD_ANCHORS.moonroad.westernStarlightWharf.ty,
    color: '#b8dcff',
    description: 'Outer sky-timber pier and tethered cloudship moored at the far western crescent boundary.',
    residents: ['Cloudskipper'],
  },
  {
    id: 'lm-twilight-bazaar',
    layer: 4,
    name: 'Twilight Bazaar',
    subtitle: 'Southeastern Star-Market Pavilion',
    icon: '🏮',
    tx: WORLD_ANCHORS.moonroad.twilightBazaar.tx,
    ty: WORLD_ANCHORS.moonroad.twilightBazaar.ty,
    color: '#c298ff',
    description: 'Lantern-strung celestial market awnings connecting Moon’s Tea House to Starfall Pier.',
    residents: ['Vesper'],
  },
  {
    id: 'lm-lullaby-bell-arch',
    layer: 4,
    name: 'Lullaby Bell Arch',
    subtitle: 'Southwestern Chime Bridge',
    icon: '🔔',
    tx: WORLD_ANCHORS.moonroad.lullabyBellArch.tx,
    ty: WORLD_ANCHORS.moonroad.lullabyBellArch.ty,
    color: '#fde68a',
    description: 'Resonant marble bell archway singing softly across the southwestern nebula cloud bridges.',
    residents: ['Lyric'],
  },
  {
    id: 'lm-sw-lullaby-isle',
    layer: 4,
    name: 'South-West Lullaby Isle',
    subtitle: 'Chamomile Blossom Pergola',
    icon: '🌸',
    tx: WORLD_ANCHORS.moonroad.southWestLullabyIsle.tx,
    ty: WORLD_ANCHORS.moonroad.southWestLullabyIsle.ty,
    color: '#f6d8ff',
    description: 'Fragrant celestial chamomile arbor blooming at the far southwestern orbital island.',
    residents: ['Dreama'],
  },
  {
    id: 'lm-se-starfall-pier',
    layer: 4,
    name: 'South-East Starfall Pier',
    subtitle: 'Outer Orbital Dock',
    icon: '🌠',
    tx: WORLD_ANCHORS.moonroad.southEastStarfallPier.tx,
    ty: WORLD_ANCHORS.moonroad.southEastStarfallPier.ty,
    color: '#ff9ebb',
    description: 'Distant star-timber pier extending into the far southeastern cosmos.',
    residents: ['Meteor'],
  },
];

const PHASE_META: Record<
  MapLayerId,
  {
    label: string;
    shortLabel: string;
    title: string;
    howToReach: string;
    accent: string;
    bgVoid: string;
    legend: { dot: string; label: string }[];
  }
> = {
  0: {
    label: '🌿 Ground',
    shortLabel: 'Ground',
    title: 'Surface Archipelago (11 Islands)',
    howToReach: 'Default Realm · Swim open seas, follow ferry lanes, or walk shores',
    accent: '#ff7aa8',
    bgVoid: '#2f7db8',
    legend: [
      { dot: '#ffd23f', label: 'Star Gems / Tree' },
      { dot: '#ff7aa8', label: 'Towns & Friends' },
      { dot: '#94a3b8', label: 'Hollows' },
      { dot: '#ffffff', label: 'Ferry Lanes' },
    ],
  },
  1: {
    label: '🌊 Reef',
    shortLabel: 'Reef',
    title: 'Coral Kingdom & Abyssal Seafloor',
    howToReach: 'Swim in water and press Dive (Key F)',
    accent: '#52d6c6',
    bgVoid: '#091f3a',
    legend: [
      { dot: '#3bc1cf', label: 'Coral Shelf' },
      { dot: '#2e9e75', label: 'Kelp Forest' },
      { dot: '#ff7aa8', label: 'Coral Beds / Ruins' },
      { dot: '#ffb3c7', label: 'Sea Pearls' },
    ],
  },
  2: {
    label: '☁️ Sky',
    shortLabel: 'Sky',
    title: 'Cirrus Kingdom & Floating Atolls',
    howToReach: 'Cast Cloud Wings (Key 2) to soar',
    accent: '#8fd5ff',
    bgVoid: '#63b8ec',
    legend: [
      { dot: '#ffffff', label: 'Cirrus Peaks' },
      { dot: '#a7efb0', label: 'Cloud Meadows' },
      { dot: '#ffd23f', label: 'Rainbow Rings' },
      { dot: '#ffe37a', label: 'Feathers / Castle' },
    ],
  },
  3: {
    label: '🍄 Glowdeep',
    shortLabel: 'Glowdeep',
    title: 'Bioluminescent Cavern & Root Canals',
    howToReach: 'Enter Lantern Tree Roots · Ride Crystal Gondola',
    accent: '#b48cff',
    bgVoid: '#0e071a',
    legend: [
      { dot: '#38d6e8', label: 'Gondola Canals' },
      { dot: '#64f5c1', label: 'Glowcap Groves' },
      { dot: '#e85a4f', label: 'Cinder Geodes' },
      { dot: '#7bd88f', label: 'Nana’s Roots' },
    ],
  },
  4: {
    label: '🌙 Moon Road',
    shortLabel: 'Moon Road',
    title: 'Celestial Night Dream Highway',
    howToReach: 'Cast Dreamwalk (Key -) on starry nights',
    accent: '#ffd23f',
    bgVoid: '#05020f',
    legend: [
      { dot: '#ffd23f', label: 'Starlight Road' },
      { dot: '#b48cff', label: 'Constellations' },
      { dot: '#ff7aa8', label: 'Memory / Diary' },
      { dot: '#cbd5e1', label: 'Edge of Silence' },
    ],
  },
};

// Layer bitmap builders use shared getGlowdeepCell / getMoonRoadCell from ../game/realmCells

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  terrain,
  underwaterDecor,
  townMap,
  skyTerrain,
  skyDecor,
  towns,
  npcs,
  hollows = [],
  rings = [],
  playerPos,
  playerName,
  currentBiomeName,
  stars,
  pearls,
  feathers,
  quests,
  mana = 0,
  season = 'spring',
  showKeyboardHints = true,
  useTouchUI = false,
  onTeleportToTown,
  onClose,
}) => {
  const device = useDeviceProfile();
  const isLandscapePhone = device.isLandscapePhone;
  const isPhone = device.isPhone;
  const isCompactMap = isPhone || isLandscapePhone || device.isTablet || device.isShortHeight;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const insetCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Layer selection: 0 = Ground (11 Islands), 1 = Sea Reef, 2 = Cirrus Sky, 3 = Glowdeep, 4 = Moon Road
  const [selectedLayer, setSelectedLayer] = useState<MapLayerId>(
    playerPos.sky ? 2 : playerPos.dive ? 1 : playerPos.glowdeep ? 3 : playerPos.moonroad ? 4 : 0
  );

  // Filters, Legend & Search (collapsed by default on phones & tablets so map stays 85%+ visible)
  const [filterType, setFilterType] = useState<'all' | 'towns' | 'npcs' | 'treasures' | 'quests'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [legendExpanded, setLegendExpanded] = useState(() => !device.isPhone && !device.isTablet && !device.isShortHeight);

  // Camera state managed in refs for 60fps smooth animation, synced cleanly to React UI state
  const camRef = useRef({ x: 0, y: 0, zoom: 1.05 });
  const targetCamRef = useRef({ x: 0, y: 0, zoom: 1.05 });
  const lastUiSyncRef = useRef({ zoom: 1.05 });

  const [zoomUi, setZoomUi] = useState(1.05);
  const [selectedArea, setSelectedArea] = useState<AreaDetail | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ tx: number; ty: number; label: string; icon: string } | null>(null);
  const [hoveredTown, setHoveredTown] = useState<{
    town: Town;
    title: string;
    subtitle: string;
    icon: string;
  } | null>(null);
  const hoverTileRef = useRef<{ tx: number; ty: number } | null>(null);
  const townTooltipRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  // Gesture / Dragging refs
  const isDraggingRef = useRef(false);
  const pointerDownPosRef = useRef({ x: 0, y: 0 });
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const lastClickRef = useRef({ time: 0, x: 0, y: 0 });
  const touchModeRef = useRef<'none' | 'pan' | 'pinch'>('none');
  const touchMovedRef = useRef(false);
  const lastPinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });
  const lastTouchTapZoomAtRef = useRef(0);
  const isInsetDraggingRef = useRef(false);

  // Pre-cached bitmaps for all 5 phases so each phase renders its own authentic map!
  const layerBitmapsRef = useRef<Record<MapLayerId, HTMLCanvasElement | null>>({
    0: null,
    1: null,
    2: null,
    3: null,
    4: null,
  });

  // Keep latest selectedArea & hoveredTown accessible inside RAF without forcing effect restart
  const selectedAreaRef = useRef<AreaDetail | null>(null);
  selectedAreaRef.current = selectedArea;

  // Merge runtime towns + canonical MM2 layer towns so all 5 layers have complete settlements
  const allTowns = useMemo(() => {
    const merged: Town[] = [...towns];
    const essentialLayerTowns = TOWNS_DATA_MM2.filter((t) => t.w >= 1);
    essentialLayerTowns.forEach((lt) => {
      if (!merged.some((m) => m.n.toLowerCase() === lt.n.toLowerCase() && m.w === lt.w)) {
        merged.push({ n: lt.n, x: lt.x, y: lt.y, w: lt.w, vis: lt.vis, island: lt.island });
      }
    });
    return merged;
  }, [towns]);

  // Match a Town on the given layer by name hint or close proximity (handles landmarks coinciding with towns)
  const findMatchingTown = useCallback(
    (tx: number, ty: number, layer: MapLayerId, nameHint?: string): Town | undefined => {
      const layerTowns = allTowns.filter((t) => t.w === layer);
      if (nameHint) {
        const lower = nameHint.toLowerCase();
        const byName = layerTowns.find(
          (t) => lower.includes(t.n.toLowerCase()) || t.n.toLowerCase().includes(lower)
        );
        if (byName) return byName;
      }
      let best: Town | undefined;
      let bestDist = 9;
      for (const t of layerTowns) {
        const d = Math.hypot(t.x - tx, t.y - ty);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      return best;
    },
    [allTowns]
  );

  const visitedTownsOnLayer = useMemo(
    () => allTowns.filter((t) => t.w === selectedLayer && t.vis === 1),
    [allTowns, selectedLayer]
  );

  // Active town to display in the anchored floating map tooltip (avoid duplicate popup on compact touch devices when side/bottom card is open)
  const activeTooltipTown = useMemo(() => {
    if (hoveredTown && hoveredTown.town.w === selectedLayer) {
      return hoveredTown;
    }
    if (!isCompactMap && selectedArea?.townObj && selectedArea.townObj.w === selectedLayer) {
      return {
        town: selectedArea.townObj,
        title: selectedArea.title,
        subtitle: selectedArea.subtitle,
        icon: selectedArea.icon,
      };
    }
    return null;
  }, [hoveredTown, selectedArea, selectedLayer, isCompactMap]);

  const activeTooltipTownRef = useRef(activeTooltipTown);
  activeTooltipTownRef.current = activeTooltipTown;

  useEffect(() => {
    return () => {
      if (hoverCloseTimerRef.current !== null) {
        window.clearTimeout(hoverCloseTimerRef.current);
      }
    };
  }, []);

  // NPC layer resolution uses shared getNpcLayer helper imported from ../game/engine

  // Clamp camera smoothly so map never scrolls completely out of viewport
  const clampCam = useCallback((x: number, y: number, z: number) => {
    const clampedZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
    const container = containerRef.current;
    const cw = container?.clientWidth || 800;
    const ch = container?.clientHeight || 520;
    const mapScreenSize = BASE_MAP_SIZE * clampedZ;

    // Keep at least ~20% of the viewport anchored onto map bounds
    const minX = cw * 0.18 - mapScreenSize;
    const maxX = cw * 0.82;
    const minY = ch * 0.18 - mapScreenSize;
    const maxY = ch * 0.82;

    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y)),
      zoom: clampedZ,
    };
  }, []);

  // Direct camera update (for 1-finger panning & 2-finger pinching)
  const setCameraImmediate = useCallback(
    (x: number, y: number, z: number) => {
      const clamped = clampCam(x, y, z);
      camRef.current = clamped;
      targetCamRef.current = clamped;
      if (Math.abs(clamped.zoom - lastUiSyncRef.current.zoom) >= 0.015) {
        lastUiSyncRef.current.zoom = clamped.zoom;
        setZoomUi(clamped.zoom);
      }
    },
    [clampCam]
  );

  // Smooth animated camera target (for buttons, wheel, hub chips, double-click/tap, search jumps)
  const animateCameraTo = useCallback(
    (x: number, y: number, z: number) => {
      targetCamRef.current = clampCam(x, y, z);
    },
    [clampCam]
  );

  // Focal-point zoom around viewport point (anchorX, anchorY)
  const zoomAtPoint = useCallback(
    (nextZoom: number, anchorX: number, anchorY: number, immediate = false) => {
      const base = immediate ? camRef.current : targetCamRef.current;
      const clampedZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
      const mapX = (anchorX - base.x) / base.zoom;
      const mapY = (anchorY - base.y) / base.zoom;
      const nextX = anchorX - mapX * clampedZ;
      const nextY = anchorY - mapY * clampedZ;
      if (immediate) {
        setCameraImmediate(nextX, nextY, clampedZ);
      } else {
        animateCameraTo(nextX, nextY, clampedZ);
      }
    },
    [animateCameraTo, setCameraImmediate]
  );

  // Build distinct 260x260 offscreen terrain bitmaps for each of the 5 phases
  useEffect(() => {
    const makeCanvas = (painter: (data: Uint8ClampedArray) => void) => {
      const off = document.createElement('canvas');
      off.width = N;
      off.height = N;
      const ctx = off.getContext('2d');
      if (!ctx) return null;
      const img = ctx.createImageData(N, N);
      painter(img.data);
      ctx.putImageData(img, 0, 0);
      return off;
    };

    const hexToRgb = (hex: string): [number, number, number] => {
      const num = parseInt(hex.replace('#', ''), 16);
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    };

    const groundPalette = Array.from({ length: 21 }, (_, b) => hexToRgb(getSeasonalBiomeColor(b, season)));

    // 0. GROUND ARCHIPELAGO BITMAP (Directional NW Relief Hill-Shading + Coastal Bathymetry)
    layerBitmapsRef.current[0] = makeCanvas((data) => {
      const elev = new Float32Array(N * N);
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = y * N + x;
          const b = terrain[i] || 0;
          if (b === 0) {
            elev[i] = -0.35 + fbm(x * 0.045, y * 0.045, 19) * 0.28;
          } else {
            const ridge = fbm(x * 0.075, y * 0.075, 29);
            const biomeBoost =
              b === 8 || b === 14 ? 0.62
              : b === 20 || b === 17 ? 0.50
              : b === 19 || b === 7 ? 0.42
              : b === 6 || b === 9 ? 0.36
              : b === 4 || b === 13 ? 0.30
              : b === 5 || b === 10 || b === 18 ? 0.24
              : b === 11 || b === 15 || b === 16 ? 0.10
              : b === 1 ? 0.06
              : 0.22;
            elev[i] = 0.22 + biomeBoost + ridge * 0.42;
          }
        }
      }
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = y * N + x;
          const b = terrain[i] || 0;
          const xL = Math.max(0, x - 1), xR = Math.min(N - 1, x + 1);
          const yU = Math.max(0, y - 1), yD = Math.min(N - 1, y + 1);
          const dX = elev[y * N + xR] - elev[y * N + xL];
          const dY = elev[yD * N + x] - elev[yU * N + x];
          // NW light source (-0.707, -0.707)
          const hill = (-dX - dY) * 1.45;
          let rgb: [number, number, number];

          if (b === 0) {
            const nearShore =
              (x > 0 && terrain[i - 1] > 0) ||
              (x < N - 1 && terrain[i + 1] > 0) ||
              (y > 0 && terrain[i - N] > 0) ||
              (y < N - 1 && terrain[i + N] > 0) ||
              (x > 1 && terrain[i - 2] > 0) ||
              (x < N - 2 && terrain[i + 2] > 0) ||
              (y > 1 && terrain[i - 2 * N] > 0) ||
              (y < N - 2 && terrain[i + 2 * N] > 0);
            const baseO = groundPalette[0] || [38, 92, 146];
            const depth = 0.78 + (elev[i] + 0.35) * 0.55;
            rgb = nearShore
              ? [Math.min(255, baseO[0] + 46), Math.min(255, baseO[1] + 54), Math.min(255, baseO[2] + 44)]
              : [Math.round(baseO[0] * depth), Math.round(baseO[1] * depth), Math.round(baseO[2] * (depth * 0.96 + 0.08))];
          } else {
            const base = groundPalette[b] || [95, 176, 130];
            const shade = 1 + Math.max(-0.34, Math.min(0.36, hill));
            rgb = [
              Math.max(0, Math.min(255, Math.round(base[0] * shade))),
              Math.max(0, Math.min(255, Math.round(base[1] * shade))),
              Math.max(0, Math.min(255, Math.round(base[2] * shade))),
            ];
            if (b >= 2 && x > 0 && y > 0 && x < N - 1 && y < N - 1) {
              if (terrain[i - 1] < 2 || terrain[i + 1] < 2 || terrain[i - N] < 2 || terrain[i + N] < 2) {
                rgb = season === 'winter' ? [228, 240, 252] : [244, 232, 206];
              }
            }
          }

          if (townMap && townMap[i] === 2) {
            rgb = season === 'winter' ? [202, 208, 222] : [218, 200, 174];
          }
          const idx = i * 4;
          data[idx] = rgb[0];
          data[idx + 1] = rgb[1];
          data[idx + 2] = rgb[2];
          data[idx + 3] = 255;
        }
      }
    });

    // 1. UNDERSEA REEF BITMAP (Bathymetric Trenches + Directional Seafloor Relief)
    layerBitmapsRef.current[1] = makeCanvas((data) => {
      const seaElev = new Float32Array(N * N);
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = y * N + x;
          const b = terrain[i] || 0;
          const ridge = fbm(x * 0.055, y * 0.055, 51);
          seaElev[i] = (b >= 2 ? 0.52 : b === 1 ? 0.68 : 0.16) + ridge * 0.45;
        }
      }
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = y * N + x;
          const b = terrain[i] || 0;
          const ud = underwaterDecor ? underwaterDecor[i] : 0;
          const ridge = fbm(x * 0.05, y * 0.05, 51);
          const xL = Math.max(0, x - 1), xR = Math.min(N - 1, x + 1);
          const yU = Math.max(0, y - 1), yD = Math.min(N - 1, y + 1);
          const hill = (seaElev[y * N + xL] - seaElev[y * N + xR] + seaElev[yU * N + x] - seaElev[yD * N + x]) * 1.15;
          const shade = 1 + Math.max(-0.28, Math.min(0.32, hill));

          let r = 12,
            g = 42,
            bl = 84;

          if (b >= 2) {
            r = 22 + Math.round(ridge * 20);
            g = 86 + Math.round(ridge * 38);
            bl = 144 + Math.round(ridge * 28);
          } else if (b === 1) {
            r = 36 + Math.round(ridge * 24);
            g = 152 + Math.round(ridge * 36);
            bl = 180 + Math.round(ridge * 25);
          } else if (ridge < 0.42) {
            r = 7;
            g = 22;
            bl = 56;
          } else {
            r = 16 + Math.round(ridge * 16);
            g = 56 + Math.round(ridge * 28);
            bl = 114 + Math.round(ridge * 24);
          }

          r = Math.max(0, Math.min(255, Math.round(r * shade)));
          g = Math.max(0, Math.min(255, Math.round(g * shade)));
          bl = Math.max(0, Math.min(255, Math.round(bl * shade)));

          if (ud === 1) {
            r = 38;
            g = 166;
            bl = 122;
          } else if (ud === 2) {
            r = 242;
            g = 116;
            bl = 162;
          } else if (ud === 3 || ud === 4) {
            r = 148;
            g = 218;
            bl = 242;
          } else if (ud === 5 || ud === 6 || ud === 7) {
            r = 246;
            g = 210;
            bl = 118;
          }

          const idx = i * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = bl;
          data[idx + 3] = 255;
        }
      }
    });

    // 2. CIRRUS SKY KINGDOM BITMAP (Volumetric Sunlit Cloud Shelf Relief)
    layerBitmapsRef.current[2] = makeCanvas((data) => {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = y * N + x;
          const sb = skyTerrain ? skyTerrain[i] : 0;
          const sd = skyDecor ? skyDecor[i] : 0;
          const wisp = vn(x * 0.045, y * 0.045, 39);
          const puff = fbm(x * 0.08, y * 0.08, 61);

          let r = 84 + Math.round(wisp * 32) - Math.round((y / N) * 18);
          let g = 160 + Math.round(wisp * 30) - Math.round((y / N) * 14);
          let b = 228;

          const shadowSrcX = Math.max(0, x - 3);
          const shadowSrcY = Math.max(0, y - 4);
          const hasShadow = skyTerrain && sb === 0 && skyTerrain[shadowSrcY * N + shadowSrcX] > 0;
          if (hasShadow) {
            r = 46;
            g = 104;
            b = 166;
          }

          if (sb === 1) {
            const s = 0.88 + puff * 0.22;
            r = Math.round(156 * s);
            g = Math.round(220 * s);
            b = Math.round(154 * s);
          } else if (sb === 2) {
            const s = 0.92 + puff * 0.1;
            r = Math.min(255, Math.round(244 * s));
            g = Math.min(255, Math.round(244 * s));
            b = Math.min(255, Math.round(248 * s));
          } else if (sb === 3) {
            r = 200;
            g = 228;
            b = 248;
          } else if (sb === 4) {
            r = 242;
            g = 198;
            b = 128;
          }

          if (sb > 0 && x > 0 && y > 0 && x < N - 1 && y < N - 1 && skyTerrain) {
            if (skyTerrain[i - 1] === 0 || skyTerrain[i - N] === 0) {
              r = 255;
              g = 255;
              b = 255;
            } else if (skyTerrain[i + 1] === 0 || skyTerrain[i + N] === 0) {
              r = Math.round(r * 0.82);
              g = Math.round(g * 0.85);
              b = Math.round(b * 0.94);
            }
          }

          if (sd === 9) {
            r = 242;
            g = 198;
            b = 64;
          } else if (sd === 1 || sd === 2) {
            r = 108;
            g = 196;
            b = 136;
          } else if (sd === 3) {
            r = 240;
            g = 142;
            b = 186;
          }

          const idx = i * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
    });

    // 3. GLOWDEEP CAVERNS BITMAP (Carved Rim Bevels + Bioluminescent Veins)
    layerBitmapsRef.current[3] = makeCanvas((data) => {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = y * N + x;
          const cell = getGlowdeepCell(x, y);
          const nVal = vn(x * 0.14, y * 0.14, 93);
          const ridge = fbm(x * 0.08, y * 0.08, 77);

          let r = 14,
            g = 9,
            b = 28;

          switch (cell) {
            case 'wall':
              r = 14 + Math.round((nVal * 0.6 + ridge * 0.4) * 12);
              g = 9 + Math.round((nVal * 0.6 + ridge * 0.4) * 9);
              b = 28 + Math.round((nVal * 0.6 + ridge * 0.4) * 18);
              break;
            case 'chamber': {
              const shade = 0.88 + ridge * 0.34;
              r = Math.round((36 + nVal * 14) * shade);
              g = Math.round((24 + nVal * 10) * shade);
              b = Math.round((66 + nVal * 20) * shade);
              break;
            }
            case 'canal':
              r = 24 + Math.round(nVal * 28);
              g = 178 + Math.round(nVal * 46);
              b = 216 + Math.round(nVal * 28);
              break;
            case 'glowcap':
              if (hash(x, y, 94) > 0.45) {
                r = 92;
                g = 235;
                b = 186;
              } else {
                r = 188;
                g = 128;
                b = 248;
              }
              break;
            case 'cinder':
              r = 228;
              g = 94;
              b = 72;
              break;
            case 'roots':
              r = 242;
              g = 200;
              b = 84;
              break;
          }

          if (cell !== 'wall' && x > 0 && y > 0 && x < N - 1 && y < N - 1) {
            if (getGlowdeepCell(x - 1, y) === 'wall' || getGlowdeepCell(x, y - 1) === 'wall') {
              r = Math.min(255, r + 24);
              g = Math.min(255, g + 22);
              b = Math.min(255, b + 36);
            }
          }

          const idx = i * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
    });

    // 4. MOON ROAD BITMAP (Cosmic Twilight Gradient + Luminous Bridge Borders)
    layerBitmapsRef.current[4] = makeCanvas((data) => {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = y * N + x;
          const cell = getMoonRoadCell(x, y);
          const neb1 = fbm(x * 0.03, y * 0.03, 102);
          const twinkle = hash(x, y, 105);

          let r = 8,
            g = 5,
            b = 22;

          switch (cell) {
            case 'void':
              r = 8 + Math.round(neb1 * 12);
              g = 5 + Math.round(neb1 * 8);
              b = 22 + Math.round(neb1 * 22);
              if (twinkle < 0.011) {
                r = 240;
                g = 232;
                b = 250;
              }
              break;
            case 'nebula':
              r = 34 + Math.round(neb1 * 44);
              g = 16 + Math.round(neb1 * 30);
              b = 82 + Math.round(neb1 * 54);
              if (twinkle < 0.022) {
                r = 246;
                g = 212;
                b = 132;
              }
              break;
            case 'road':
              r = 162 + Math.round(neb1 * 56);
              g = 144 + Math.round(neb1 * 68);
              b = 248;
              break;
            case 'platform':
              r = 244;
              g = 210;
              b = 112;
              break;
            case 'silence':
              r = 44;
              g = 50;
              b = 74;
              if (twinkle < 0.028) {
                r = 186;
                g = 200;
                b = 228;
              }
              break;
          }

          if (cell === 'road' && x > 0 && y > 0 && x < N - 1 && y < N - 1) {
            if (getMoonRoadCell(x - 1, y) === 'void' || getMoonRoadCell(x + 1, y) === 'void' || getMoonRoadCell(x, y - 1) === 'void' || getMoonRoadCell(x, y + 1) === 'void') {
              r = 245;
              g = 232;
              b = 255;
            }
          }

          const idx = i * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
    });
  }, [terrain, underwaterDecor, townMap, skyTerrain, skyDecor, season]);

  // Center on player on initial load with viewport-proportionate zoom
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    const minSide = Math.min(w, h);
    const fitRatio = minSide / BASE_MAP_SIZE;
    const initZoom =
      w < 640 || h < 540
        ? Math.max(MIN_ZOOM, Math.min(0.68, fitRatio * 1.85))
        : minSide < 780
        ? Math.max(0.45, Math.min(0.95, fitRatio * 2.0))
        : 1.05;

    const playerNormX = (playerPos.x / (N * T)) * BASE_MAP_SIZE;
    const playerNormY = (playerPos.y / (N * T)) * BASE_MAP_SIZE;

    setCameraImmediate(
      w / 2 - playerNormX * initZoom,
      h / 2 - playerNormY * initZoom,
      initZoom
    );
  }, [setCameraImmediate, playerPos.x, playerPos.y]);

  // Non-passive native wheel listener for smooth cursor-anchored zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const rect = el.getBoundingClientRect();
      const anchorX = e.clientX - rect.left;
      const anchorY = e.clientY - rect.top;

      // Normalize deltaMode (pixels vs lines vs pages)
      let deltaY = e.deltaY;
      if (e.deltaMode === 1) deltaY *= 28;
      else if (e.deltaMode === 2) deltaY *= 240;

      const factor = Math.exp(-deltaY * 0.0018);
      const nextZ = targetCamRef.current.zoom * factor;
      zoomAtPoint(nextZ, anchorX, anchorY, false);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAtPoint]);

  // Compute direction and distance from player
  const getNavInfo = useCallback(
    (targetWorldX: number, targetWorldY: number) => {
      const dx = targetWorldX - playerPos.x;
      const dy = targetWorldY - playerPos.y;
      const distPixels = Math.hypot(dx, dy);
      const paces = Math.round(distPixels / 20);

      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      let dir = 'East ➡️';
      if (angle >= -22.5 && angle < 22.5) dir = 'East ➡️';
      else if (angle >= 22.5 && angle < 67.5) dir = 'South-East ↘️';
      else if (angle >= 67.5 && angle < 112.5) dir = 'South ⬇️';
      else if (angle >= 112.5 && angle < 157.5) dir = 'South-West ↙️';
      else if (angle >= 157.5 || angle < -157.5) dir = 'West ⬅️';
      else if (angle >= -157.5 && angle < -112.5) dir = 'North-West ↖️';
      else if (angle >= -112.5 && angle < -67.5) dir = 'North ⬆️';
      else if (angle >= -67.5 && angle < -22.5) dir = 'North-East ↗️';

      return { paces, dir };
    },
    [playerPos]
  );

  // Compute Focus Hubs dynamically for the active phase (Landmarks + layer settlements/islands)
  const activeFocusHubs = useMemo<FocusHub[]>(() => {
    const hubs: FocusHub[] = [];

    PHASE_LANDMARKS.filter((lm) => lm.layer === selectedLayer).forEach((lm) => {
      const matchedTown = findMatchingTown(lm.tx, lm.ty, selectedLayer, lm.name);
      hubs.push({
        id: lm.id,
        label: lm.name.split('&')[0].trim(),
        icon: lm.icon,
        tx: lm.tx,
        ty: lm.ty,
        zoom: 2.8,
        detail: {
          id: lm.id,
          title: lm.name,
          subtitle: `${PHASE_META[selectedLayer].label} · ${lm.subtitle}`,
          type: 'landmark',
          x: (matchedTown ? matchedTown.x : lm.tx) * T,
          y: (matchedTown ? matchedTown.y : lm.ty) * T,
          icon: lm.icon,
          description: lm.description,
          residents: lm.residents,
          collectiblesInfo: matchedTown
            ? matchedTown.vis === 1
              ? '🌀 Teleportation Unlocked'
              : '🔒 Visit in person to unlock Teleport'
            : undefined,
          townObj: matchedTown,
        },
      });
    });

    // Add towns in active layer that aren't duplicates of landmarks
    allTowns
      .filter((t) => t.w === selectedLayer)
      .forEach((t) => {
        if (hubs.some((h) => Math.hypot(h.tx - t.x, h.ty - t.y) < 10)) return;
        hubs.push({
          id: `hub-town-${t.n}`,
          label: t.n,
          icon: '🏘️',
          tx: t.x,
          ty: t.y,
          zoom: 2.6,
          detail: {
            id: `town-${t.n}`,
            title: t.n,
            subtitle: `${PHASE_META[selectedLayer].label} Settlement`,
            type: 'town',
            x: t.x * T,
            y: t.y * T,
            icon: '🏘️',
            description: `A welcoming hub in the ${PHASE_META[selectedLayer].title} phase.`,
            collectiblesInfo: t.vis === 1 ? '🌀 Fast Travel Unlocked' : '🔒 Visit in person to unlock Song of Teleportation',
            townObj: t,
          },
        });
      });

    // On Ground phase, also include all 11 islands so players can zip straight into any island
    if (selectedLayer === 0) {
      ARCHIPELAGO_ISLANDS.forEach((isl) => {
        if (hubs.some((h) => h.label.toLowerCase().includes(isl.name.toLowerCase()))) return;
        hubs.push({
          id: `hub-isl-${isl.name}`,
          label: isl.name,
          icon: isl.icon,
          tx: isl.tx,
          ty: isl.ty,
          zoom: 2.1,
          detail: {
            id: `isl-${isl.name}`,
            title: isl.name,
            subtitle: 'Archipelago Island Region',
            type: 'landmark',
            x: isl.tx * T,
            y: isl.ty * T,
            icon: isl.icon,
            description: isl.desc,
          },
        });
      });
    }

    return hubs;
  }, [selectedLayer, allTowns, findMatchingTown]);

  // Smooth fly to world coords or tile coords
  const flyToWorld = useCallback(
    (worldX: number, worldY: number, targetZoom = 2.6, layer?: MapLayerId) => {
      if (layer !== undefined) {
        setSelectedLayer(layer);
      }
      const container = containerRef.current;
      if (!container) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const mx = (worldX / (N * T)) * BASE_MAP_SIZE;
      const my = (worldY / (N * T)) * BASE_MAP_SIZE;
      const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
      animateCameraTo(cw / 2 - mx * z, ch / 2 - my * z, z);
    },
    [animateCameraTo]
  );

  // Switch layer handler (preserves current zoom/pan for vertical layer comparison unless user clicks a hub or Fit Map)
  const handleSelectLayer = useCallback((layer: MapLayerId) => {
    setSelectedLayer(layer);
    setSelectedArea(null);
  }, []);

  // Center on Player handler
  const handleCenterOnPlayer = useCallback(() => {
    const targetLayer: MapLayerId = playerPos.sky ? 2 : playerPos.dive ? 1 : playerPos.glowdeep ? 3 : playerPos.moonroad ? 4 : 0;
    flyToWorld(playerPos.x, playerPos.y, 2.2, targetLayer);
  }, [flyToWorld, playerPos.dive, playerPos.glowdeep, playerPos.moonroad, playerPos.sky, playerPos.x, playerPos.y]);

  // Fit Entire Phase Map
  const handleFitAll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    const fitZoom = Math.max(MIN_ZOOM, Math.min((cw - 36) / BASE_MAP_SIZE, (ch - 36) / BASE_MAP_SIZE));
    animateCameraTo((cw - BASE_MAP_SIZE * fitZoom) / 2, (ch - BASE_MAP_SIZE * fitZoom) / 2, fitZoom);
  }, [animateCameraTo]);

  // Zoom +/- centered on viewport middle
  const handleStepZoom = useCallback(
    (multiplier: number) => {
      const container = containerRef.current;
      if (!container) return;
      zoomAtPoint(targetCamRef.current.zoom * multiplier, container.clientWidth / 2, container.clientHeight / 2);
    },
    [zoomAtPoint]
  );

  // Keyboard navigation inside modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        if (e.key === 'Escape') (document.activeElement as HTMLElement).blur();
        return;
      }

      if (e.key === 'Escape') {
        e.stopPropagation();
        if (selectedAreaRef.current) setSelectedArea(null);
        else onClose();
        return;
      }

      const container = containerRef.current;
      const cw = container?.clientWidth || 800;
      const ch = container?.clientHeight || 500;
      const panStep = 85;

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomAtPoint(targetCamRef.current.zoom * 1.35, cw / 2, ch / 2);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomAtPoint(targetCamRef.current.zoom * 0.74, cw / 2, ch / 2);
      } else if (e.key === '0' || e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleFitAll();
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCenterOnPlayer();
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        animateCameraTo(targetCamRef.current.x + panStep, targetCamRef.current.y, targetCamRef.current.zoom);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        animateCameraTo(targetCamRef.current.x - panStep, targetCamRef.current.y, targetCamRef.current.zoom);
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        animateCameraTo(targetCamRef.current.x, targetCamRef.current.y + panStep, targetCamRef.current.zoom);
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        animateCameraTo(targetCamRef.current.x, targetCamRef.current.y - panStep, targetCamRef.current.zoom);
      } else if (['1', '2', '3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        handleSelectLayer((parseInt(e.key, 10) - 1) as MapLayerId);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [animateCameraTo, handleCenterOnPlayer, handleFitAll, handleSelectLayer, onClose, zoomAtPoint]);

  // Describe a single tile deterministically per layer (used both for hover preview & click inspection)
  const describeTile = useCallback(
    (tileX: number, tileY: number, layer: MapLayerId): { title: string; icon: string; description: string } => {
      const idx = tileY * N + tileX;

      if (layer === 0) {
        const bIdx = terrain[idx];
        const isCobble = townMap && townMap[idx] === 2;
        if (isCobble) {
          return {
            title: 'Cobblestone Village Plaza',
            icon: '🏘️',
            description: 'Warm hand-laid flagstones connecting island cottages, shops, and glowing lantern posts.',
          };
        }
        return {
          title: BIOME_NAMES[bIdx] || 'Open Ocean',
          icon: bIdx < 2 ? '🌊' : '🌿',
          description:
            bIdx < 2
              ? 'Sparkling surface waters connecting the 11 archipelago islands. Swim here and press Dive (V) to descend to the Reef!'
              : 'Lush surface archipelago terrain dotted with wildflowers, star gems, and friendly islanders.',
        };
      }

      if (layer === 1) {
        const b = terrain[idx];
        const ud = underwaterDecor ? underwaterDecor[idx] : 0;
        if (ud === 1) {
          return {
            title: 'Giant Kelp Forest',
            icon: '🌿',
            description: 'Swaying emerald kelp fronds sheltering bright reef minnows and hidden sea pearls.',
          };
        }
        if (ud === 2) {
          return {
            title: 'Blooming Coral Reef Bed',
            icon: '🪸',
            description: 'Vibrant rose-coral formations nourished by warm shallow currents and sea pearls.',
          };
        }
        if (ud === 3 || ud === 4) {
          return {
            title: 'Sunken Marble Ruins',
            icon: '🏛️',
            description: 'Ancient sunken pillars and glowing sea anemones from before the Great Slumber.',
          };
        }
        if (ud === 5 || ud === 6 || ud === 7) {
          return {
            title: 'Reef Lantern Pavilion',
            icon: '🏮',
            description: 'Pearlescent sea-dwellings lit by glowing clam lanterns on the ocean floor.',
          };
        }
        if (b >= 2) {
          return {
            title: 'Central Sunlit Sea Cavern',
            icon: '🪸',
            description: 'Open bioluminescent sea passages beneath the central islands—swim straight across the sea in any direction!',
          };
        }
        if (b === 1) {
          return {
            title: 'Sunlit Coral Lagoon Shelf',
            icon: '🐚',
            description: 'Turquoise shallows shimmering with dappled sunlight and scattered pearl oysters.',
          };
        }
        return {
          title: 'Abyssal Sea Trench',
          icon: '🌌',
          description: 'Deep indigo undersea waters patrolled by luminescent squid and glowing moon fish.',
        };
      }

      if (layer === 2) {
        const sb = skyTerrain ? skyTerrain[idx] : 0;
        const sd = skyDecor ? skyDecor[idx] : 0;
        if (sd === 9) {
          return {
            title: 'Cirrus Castle Terrace',
            icon: '🏰',
            description: 'Gilded cloud-stone battlements standing high above the archipelago.',
          };
        }
        if (sb === 2) {
          return {
            title: 'Alabaster Cirrus Peak',
            icon: '🏔️',
            description: 'Fluffy snow-white cloud summit catching pure morning sunlight.',
          };
        }
        if (sb === 1) {
          return {
            title: 'Sky Meadow Platform',
            icon: '☁️',
            description: 'Buoyant green-turf cloud island dotted with drifting feathers and sky blossoms.',
          };
        }
        if (sb === 4) {
          return {
            title: 'Golden Sunset Cloud Atoll',
            icon: '🌅',
            description: 'Amber-tinted sky island suspended along the outer cirrus wind lanes.',
          };
        }
        if (sb === 3) {
          return {
            title: 'High Cumulus Mist Shoal',
            icon: '💨',
            description: 'Soft vapor stepping-stone ideal for gliding between major sky settlements.',
          };
        }
        return {
          title: 'Open Cirrus Jetstream',
          icon: '🪽',
          description: 'Wide cerulean sky currents. Fly through golden Rainbow Rings for speed bursts!',
        };
      }

      if (layer === 3) {
        const cell = getGlowdeepCell(tileX, tileY);
        if (cell === 'roots') {
          return {
            title: 'Nana Mochi’s Taproot Sanctuary',
            icon: '🌳',
            description: 'Luminous golden roots descending from the Sacred Lantern Tree into the cavern heart.',
          };
        }
        if (cell === 'canal') {
          return {
            title: 'Crystal Gondola Waterway',
            icon: '🚤',
            description: 'A glowing cyan subterranean river carrying crystal gondolas between underground grottoes.',
          };
        }
        if (cell === 'glowcap') {
          return {
            title: 'Glowcap Mushroom Grove',
            icon: '🍄',
            description: 'Bioluminescent mint and violet fungi illuminating the dark stone with soothing spores.',
          };
        }
        if (cell === 'cinder') {
          return {
            title: 'Cinder Thermal Magma Vein',
            icon: '🔥',
            description: 'Strawberry-warm geothermal fissures heating the southern caverns below Cinder Cradle.',
          };
        }
        if (cell === 'chamber') {
          return {
            title: 'Echoing Crystal Cavern',
            icon: '💠',
            description: 'Open subterranean hall lined with shimmering quartz veins and ancient cave echoes.',
          };
        }
        return {
          title: 'Deep Basalt Cavern Wall',
          icon: '🪨',
          description: 'Solid volcanic stone carving natural tunnels between the subterranean crystal rivers.',
        };
      }

      const cell = getMoonRoadCell(tileX, tileY);
      if (cell === 'platform') {
        return {
          title: 'Starlight Tea Pavilion',
          icon: '🍵',
          description: 'Dream-woven silver terrace floating softly above the mortal world.',
        };
      }
      if (cell === 'road') {
        return {
          title: 'The Silver Moon Road',
          icon: '🌙',
          description: 'A luminous starlight ribbon path walked only by Dreamwalkers during quiet night hours.',
        };
      }
      if (cell === 'silence') {
        return {
          title: 'The Edge of Silence',
          icon: '🖤',
          description: 'Hushed twilight border where Dusk kept lonely watch until a welcoming note arrived.',
        };
      }
      if (cell === 'nebula') {
        return {
          title: 'Chamomile Aurora Nebula',
          icon: '🌌',
          description: 'Walkable starlit velvet cloud banks linking the Moon Road’s outer constellation piers.',
        };
      }
      return {
        title: 'Starlit Dream Void',
        icon: '✨',
        description: 'Deep velvet night sky speckled with distant constellations and sleeping lullabies.',
      };
    },
    [skyDecor, skyTerrain, terrain, townMap, underwaterDecor]
  );

  // Main 60fps Canvas Render Loop with Progressive Level of Detail (LOD) & Smooth Camera Interpolation
  useEffect(() => {
    let animId: number;

    const render = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        animId = requestAnimationFrame(render);
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      // Smoothly interpolate camera toward targetCamRef
      const cam = camRef.current;
      const target = targetCamRef.current;
      const dx = target.x - cam.x;
      const dy = target.y - cam.y;
      const dz = target.zoom - cam.zoom;

      if (Math.abs(dx) > 0.08 || Math.abs(dy) > 0.08 || Math.abs(dz) > 0.0005) {
        const lerpSpeed = 0.25;
        cam.x += dx * lerpSpeed;
        cam.y += dy * lerpSpeed;
        cam.zoom += dz * lerpSpeed;
      } else {
        cam.x = target.x;
        cam.y = target.y;
        cam.zoom = target.zoom;
      }

      if (Math.abs(cam.zoom - lastUiSyncRef.current.zoom) >= 0.015) {
        lastUiSyncRef.current.zoom = cam.zoom;
        setZoomUi(cam.zoom);
      }

      const z = cam.zoom;
      // Adaptive readable scaling for overlays/labels at deep zoom
      const markerScale = Math.max(0.24, Math.min(1.05, 1 / Math.pow(z, 0.7)));
      const tileSizePx = BASE_MAP_SIZE / N; // 4 map units per tile
      const toPx = (tx: number) => (tx / N) * BASE_MAP_SIZE;

      ctx.clearRect(0, 0, cw, ch);

      // Phase-Specific Void Background
      ctx.fillStyle = PHASE_META[selectedLayer].bgVoid;
      ctx.fillRect(0, 0, cw, ch);

      ctx.save();
      ctx.translate(cam.x, cam.y);
      ctx.scale(z, z);

      const activeBitmap = layerBitmapsRef.current[selectedLayer];

      // 1. Draw Selected Phase's Own Terrain Bitmap
      if (activeBitmap) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(activeBitmap, 0, 0, BASE_MAP_SIZE, BASE_MAP_SIZE);
        ctx.imageSmoothingEnabled = true;
      }

      // Visible tile window for LOD micro-detail and pixel grid
      const visMinTx = Math.max(0, Math.floor((-cam.x / z / BASE_MAP_SIZE) * N) - 1);
      const visMaxTx = Math.min(N - 1, Math.ceil(((cw - cam.x) / z / BASE_MAP_SIZE) * N) + 1);
      const visMinTy = Math.max(0, Math.floor((-cam.y / z / BASE_MAP_SIZE) * N) - 1);
      const visMaxTy = Math.min(N - 1, Math.ceil(((ch - cam.y) / z / BASE_MAP_SIZE) * N) + 1);

      // 2. Progressive Micro-Detail Overlay when zoomed in (z >= 2.6)
      if (z >= 2.6 && visMaxTx - visMinTx <= 125 && visMaxTy - visMinTy <= 125) {
        ctx.save();
        for (let ty = visMinTy; ty <= visMaxTy; ty++) {
          for (let tx = visMinTx; tx <= visMaxTx; tx++) {
            const idx = ty * N + tx;
            const px = tx * tileSizePx;
            const py = ty * tileSizePx;

            if (selectedLayer === 1) {
              const ud = underwaterDecor ? underwaterDecor[idx] : 0;
              if (ud === 1) {
                // Kelp strokes
                ctx.strokeStyle = 'rgba(130, 255, 196, 0.75)';
                ctx.lineWidth = 0.55;
                ctx.beginPath();
                ctx.moveTo(px + 1.2, py + 3.4);
                ctx.quadraticCurveTo(px + 2.4, py + 2.0, px + 1.6, py + 0.6);
                ctx.stroke();
              } else if (ud === 2) {
                // Pink coral polyps
                ctx.fillStyle = 'rgba(255, 224, 238, 0.85)';
                ctx.beginPath();
                ctx.arc(px + 1.3, py + 1.6, 0.55, 0, Math.PI * 2);
                ctx.arc(px + 2.7, py + 2.5, 0.45, 0, Math.PI * 2);
                ctx.fill();
              } else if (ud === 3 || ud === 4) {
                // Marble ruin pillar square
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
                ctx.lineWidth = 0.45;
                ctx.strokeRect(px + 1, py + 1, 2, 2);
              }
            } else if (selectedLayer === 2) {
              const sb = skyTerrain ? skyTerrain[idx] : 0;
              if (sb === 2) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
                ctx.beginPath();
                ctx.arc(px + 2, py + 2, 0.8, 0, Math.PI * 2);
                ctx.fill();
              }
            } else if (selectedLayer === 3) {
              const cell = getGlowdeepCell(tx, ty);
              if (cell === 'glowcap') {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
                ctx.beginPath();
                ctx.arc(px + 2, py + 1.8, 0.65, Math.PI, 0);
                ctx.fill();
              } else if (cell === 'canal' && (tx + ty) % 3 === 0) {
                ctx.strokeStyle = 'rgba(210, 255, 255, 0.6)';
                ctx.lineWidth = 0.4;
                ctx.beginPath();
                ctx.moveTo(px + 0.6, py + 2);
                ctx.lineTo(px + 3.2, py + 2);
                ctx.stroke();
              }
            } else if (selectedLayer === 4) {
              const cell = getMoonRoadCell(tx, ty);
              if (cell === 'road' && hash(tx, ty, 33) < 0.25) {
                ctx.fillStyle = 'rgba(255, 245, 200, 0.85)';
                ctx.fillRect(px + 1.6, py + 1.6, 0.8, 0.8);
              }
            } else if (selectedLayer === 0 && townMap && townMap[idx] === 2) {
              ctx.strokeStyle = 'rgba(130, 95, 70, 0.32)';
              ctx.lineWidth = 0.35;
              ctx.strokeRect(px + 0.5, py + 0.5, 3, 3);
            }
          }
        }
        ctx.restore();
      }

      // 3. Subtle Tile Coordinate Grid when zoomed deep (z >= 2.3)
      if (z >= 2.3) {
        ctx.save();
        ctx.strokeStyle =
          selectedLayer === 2 || selectedLayer === 0 ? 'rgba(25, 20, 45, 0.14)' : 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 0.75 / z;
        ctx.beginPath();
        for (let tx = visMinTx; tx <= visMaxTx + 1; tx++) {
          const x = tx * tileSizePx;
          ctx.moveTo(x, visMinTy * tileSizePx);
          ctx.lineTo(x, (visMaxTy + 1) * tileSizePx);
        }
        for (let ty = visMinTy; ty <= visMaxTy + 1; ty++) {
          const y = ty * tileSizePx;
          ctx.moveTo(visMinTx * tileSizePx, y);
          ctx.lineTo((visMaxTx + 1) * tileSizePx, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 3b. Cartographic Latitude / Longitude Graticule & Compass Rose
      {
        ctx.save();
        ctx.strokeStyle =
          selectedLayer === 0 || selectedLayer === 2
            ? 'rgba(22, 18, 36, 0.13)'
            : 'rgba(230, 195, 110, 0.14)';
        ctx.lineWidth = 1.1 * markerScale;
        const stepGrid = BASE_MAP_SIZE / 5;
        ctx.beginPath();
        for (let i = 1; i < 5; i++) {
          const p = i * stepGrid;
          ctx.moveTo(p, 0);
          ctx.lineTo(p, BASE_MAP_SIZE);
          ctx.moveTo(0, p);
          ctx.lineTo(BASE_MAP_SIZE, p);
        }
        ctx.stroke();

        // Engraved Wind Rose in NW Sanctuary Waters
        const roseX = 115;
        const roseY = 120;
        const roseR = 46;
        ctx.strokeStyle =
          selectedLayer === 0 || selectedLayer === 2
            ? 'rgba(24, 18, 34, 0.22)'
            : 'rgba(230, 195, 110, 0.25)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(roseX, roseY, roseR, 0, Math.PI * 2);
        ctx.arc(roseX, roseY, roseR * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        for (let a = 0; a < 4; a++) {
          const ang = (a * Math.PI) / 2;
          const tipX = roseX + Math.cos(ang) * roseR;
          const tipY = roseY + Math.sin(ang) * roseR;
          const s1X = roseX + Math.cos(ang + 0.24) * roseR * 0.26;
          const s1Y = roseY + Math.sin(ang + 0.24) * roseR * 0.26;
          const s2X = roseX + Math.cos(ang - 0.24) * roseR * 0.26;
          const s2Y = roseY + Math.sin(ang - 0.24) * roseR * 0.26;
          ctx.fillStyle = a === 3 ? 'rgba(230, 195, 110, 0.55)' : 'rgba(230, 195, 110, 0.24)';
          ctx.beginPath();
          ctx.moveTo(roseX, roseY);
          ctx.lineTo(s1X, s1Y);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(s2X, s2Y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.font = `700 13px Cinzel, Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = selectedLayer === 0 || selectedLayer === 2 ? 'rgba(24,18,34,0.38)' : 'rgba(230,195,110,0.5)';
        ctx.fillText('N', roseX, roseY - roseR - 6);
        ctx.restore();
      }

      // 4. Phase-Specific Cartographic Vectors (Routes, Contours, Constellations, Updrafts)
      if (selectedLayer === 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 232, 200, 0.36)';
        ctx.lineWidth = 1.6 * markerScale;
        ctx.setLineDash([6 * markerScale, 6 * markerScale]);
        const hubX = toPx(WORLD_ANCHORS.towns.driftwoodDock.tx);
        const hubY = toPx(WORLD_ANCHORS.towns.driftwoodDock.ty);
        [
          WORLD_ANCHORS.islands.honeycombHills,
          WORLD_ANCHORS.islands.tidepoolAtoll,
          WORLD_ANCHORS.islands.cinderCradle,
          WORLD_ANCHORS.islands.mirrorFens,
          WORLD_ANCHORS.islands.auroraReach,
          WORLD_ANCHORS.islands.chimeCanopy,
          WORLD_ANCHORS.islands.dawnSpire,
          WORLD_ANCHORS.islands.sapphireBluff,
          WORLD_ANCHORS.islands.mapleMist,
          WORLD_ANCHORS.islands.starfallShoals,
        ].forEach((isl) => {
          ctx.beginPath();
          ctx.moveTo(hubX, hubY);
          ctx.lineTo(toPx(isl.tx), toPx(isl.ty));
          ctx.stroke();
        });
        ctx.restore();

        // 11 Archipelago Island Banner Labels (Cinzel Engraved Cartography)
        ctx.save();
        const fontSize = Math.max(4.5, 11.5 * markerScale);
        ctx.font = `700 ${fontSize}px Cinzel, Georgia, serif`;
        ctx.textAlign = 'center';
        ARCHIPELAGO_ISLANDS.forEach((isl) => {
          const lx = toPx(isl.tx);
          const ly = toPx(isl.ty);
          ctx.lineWidth = Math.max(1.2, 3.2 * markerScale);
          ctx.strokeStyle = 'rgba(14, 12, 24, 0.85)';
          ctx.fillStyle = '#f5e7c4';
          ctx.strokeText(isl.name.toUpperCase(), lx, ly - 17 * markerScale);
          ctx.fillText(isl.name.toUpperCase(), lx, ly - 17 * markerScale);
        });
        ctx.restore();
      } else if (selectedLayer === 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(104, 240, 226, 0.6)';
        ctx.lineWidth = 2.4 * markerScale;
        ctx.setLineDash([4 * markerScale, 6 * markerScale]);
        const pts = [
          WORLD_ANCHORS.reef.driftwoodDiveLagoon,
          WORLD_ANCHORS.reef.coralConcertHall,
          WORLD_ANCHORS.reef.sunkenPearlGrotto,
          WORLD_ANCHORS.reef.westernAbyssalGarden,
          WORLD_ANCHORS.reef.northernWhaleSanctuary,
          WORLD_ANCHORS.reef.auroraCoralTrench,
          WORLD_ANCHORS.reef.easternShipwreckCove,
          WORLD_ANCHORS.reef.starfallSunkenPlaza,
          WORLD_ANCHORS.reef.cinderThermalVents,
          WORLD_ANCHORS.reef.atollSunkenRuins,
          WORLD_ANCHORS.reef.abyssalGlassArch,
          WORLD_ANCHORS.reef.atollSunkenRuins,
          WORLD_ANCHORS.reef.starlitKelpTrench,
          WORLD_ANCHORS.reef.driftwoodDiveLagoon,
        ];
        ctx.beginPath();
        pts.forEach((pt, i) => {
          if (i === 0) ctx.moveTo(toPx(pt.tx), toPx(pt.ty));
          else ctx.lineTo(toPx(pt.tx), toPx(pt.ty));
        });
        ctx.stroke();
        ctx.restore();
      } else if (selectedLayer === 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 250, 210, 0.65)';
        ctx.lineWidth = 2.4 * markerScale;
        ctx.setLineDash([8 * markerScale, 6 * markerScale]);
        [
          [WORLD_ANCHORS.sky.nimbusMarket, WORLD_ANCHORS.sky.cirrusCastle],
          [WORLD_ANCHORS.sky.cirrusCastle, WORLD_ANCHORS.sky.sunriseUpdraftSpire],
          [WORLD_ANCHORS.sky.nimbusMarket, WORLD_ANCHORS.towns.lanternTree],
          [WORLD_ANCHORS.sky.aetherGarden, WORLD_ANCHORS.sky.nimbusMarket],
        ].forEach(([a, b]) => {
          ctx.beginPath();
          ctx.moveTo(toPx(a.tx), toPx(a.ty));
          ctx.quadraticCurveTo(toPx((a.tx + b.tx) / 2), toPx((a.ty + b.ty) / 2 - 22), toPx(b.tx), toPx(b.ty));
          ctx.stroke();
        });
        ctx.restore();

        if (filterType === 'all' || filterType === 'treasures') {
          rings.forEach((ring) => {
            if (!ring.got) {
              const rx = (ring.x / (N * T)) * BASE_MAP_SIZE;
              const ry = (ring.y / (N * T)) * BASE_MAP_SIZE;
              ctx.save();
              ctx.strokeStyle = '#ffd23f';
              ctx.lineWidth = 2.1 * markerScale;
              ctx.beginPath();
              ctx.arc(rx, ry, 5.2 * markerScale, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          });
        }
      } else if (selectedLayer === 3) {
        ctx.save();
        ctx.strokeStyle = 'rgba(69, 227, 245, 0.72)';
        ctx.lineWidth = 2.8 * markerScale;
        ctx.setLineDash([7 * markerScale, 5 * markerScale]);
        const rr = WORLD_ANCHORS.glowdeep.rootedRest;
        [
          WORLD_ANCHORS.glowdeep.sporeGrotto,
          WORLD_ANCHORS.glowdeep.magmaGeode,
          WORLD_ANCHORS.glowdeep.prismIce,
          WORLD_ANCHORS.glowdeep.seEchoCavern,
          WORLD_ANCHORS.glowdeep.deepCanalHub,
          WORLD_ANCHORS.glowdeep.crystalConservatory,
          WORLD_ANCHORS.glowdeep.northernRootVault,
          WORLD_ANCHORS.glowdeep.westernCinderWell,
          WORLD_ANCHORS.glowdeep.easternEchoSpire,
          WORLD_ANCHORS.glowdeep.southernDeepGorge,
        ].forEach((dest) => {
          ctx.beginPath();
          ctx.moveTo(toPx(rr.tx), toPx(rr.ty));
          ctx.lineTo(toPx(dest.tx), toPx(dest.ty));
          ctx.stroke();
        });
        const outerRing = [
          WORLD_ANCHORS.glowdeep.northernRootVault,
          WORLD_ANCHORS.glowdeep.northEastPrismSanctum,
          WORLD_ANCHORS.glowdeep.easternEchoSpire,
          WORLD_ANCHORS.glowdeep.southEastEmberCaldera,
          WORLD_ANCHORS.glowdeep.southernDeepGorge,
          WORLD_ANCHORS.glowdeep.southWestSubterraneanBay,
          WORLD_ANCHORS.glowdeep.westernCinderWell,
          WORLD_ANCHORS.glowdeep.northWestSporeBasin,
          WORLD_ANCHORS.glowdeep.northernRootVault,
        ];
        ctx.beginPath();
        outerRing.forEach((pt, i) => {
          if (i === 0) ctx.moveTo(toPx(pt.tx), toPx(pt.ty));
          else ctx.lineTo(toPx(pt.tx), toPx(pt.ty));
        });
        ctx.stroke();
        ctx.restore();
      } else if (selectedLayer === 4) {
        ctx.save();
        const tPulse = 0.55 + Math.sin(Date.now() / 400) * 0.25;
        ctx.strokeStyle = `rgba(255, 226, 132, ${tPulse})`;
        ctx.lineWidth = 2.6 * markerScale;
        ctx.beginPath();
        [
          WORLD_ANCHORS.moonroad.westCrescentLanding,
          WORLD_ANCHORS.moonroad.crescentBelvedere,
          WORLD_ANCHORS.moonroad.twinStars,
          WORLD_ANCHORS.moonroad.teaHouse,
          WORLD_ANCHORS.moonroad.unsungShrine,
          WORLD_ANCHORS.moonroad.edgeOfSilence,
        ].forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(toPx(pt.tx), toPx(pt.ty));
          else ctx.lineTo(toPx(pt.tx), toPx(pt.ty));
        });
        ctx.stroke();

        // Outer Constellation Orbital Loop + Cross Spokes
        ctx.beginPath();
        [
          WORLD_ANCHORS.moonroad.zenithAstralObservatory,
          WORLD_ANCHORS.moonroad.northEastAuroraPromenade,
          WORLD_ANCHORS.moonroad.edgeOfSilence,
          WORLD_ANCHORS.moonroad.southEastStarfallPier,
          WORLD_ANCHORS.moonroad.southStairLanding,
          WORLD_ANCHORS.moonroad.southWestLullabyIsle,
          WORLD_ANCHORS.moonroad.westernStarlightWharf,
          WORLD_ANCHORS.moonroad.northWestCometBridge,
          WORLD_ANCHORS.moonroad.zenithAstralObservatory,
        ].forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(toPx(pt.tx), toPx(pt.ty));
          else ctx.lineTo(toPx(pt.tx), toPx(pt.ty));
        });
        ctx.stroke();

        [
          [WORLD_ANCHORS.moonroad.teaHouse, WORLD_ANCHORS.moonroad.zenithAstralObservatory],
          [WORLD_ANCHORS.moonroad.teaHouse, WORLD_ANCHORS.moonroad.southStairLanding],
          [WORLD_ANCHORS.moonroad.teaHouse, WORLD_ANCHORS.moonroad.twilightBazaar],
          [WORLD_ANCHORS.moonroad.teaHouse, WORLD_ANCHORS.moonroad.lullabyBellArch],
          [WORLD_ANCHORS.moonroad.twilightBazaar, WORLD_ANCHORS.moonroad.southEastStarfallPier],
          [WORLD_ANCHORS.moonroad.lullabyBellArch, WORLD_ANCHORS.moonroad.southWestLullabyIsle],
        ].forEach(([a, b]) => {
          ctx.beginPath();
          ctx.moveTo(toPx(a.tx), toPx(a.ty));
          ctx.lineTo(toPx(b.tx), toPx(b.ty));
          ctx.stroke();
        });
        ctx.restore();
      }

      // 4b. Dynamic Travel Paths Between Visited Towns on Active Layer (Prim's MST)
      if (filterType === 'all' || filterType === 'towns') {
        const visitedOnLayer = allTowns.filter((t) => t.w === selectedLayer && t.vis === 1);
        if (visitedOnLayer.length >= 2) {
          // Build Minimum Spanning Tree of visited towns so paths look like a clean connected route network
          const connected = new Set<number>([0]);
          const edges: { a: Town; b: Town }[] = [];
          while (connected.size < visitedOnLayer.length) {
            let bestU = -1;
            let bestV = -1;
            let bestDist = Infinity;
            connected.forEach((u) => {
              for (let v = 0; v < visitedOnLayer.length; v++) {
                if (connected.has(v)) continue;
                const d = Math.hypot(
                  visitedOnLayer[u].x - visitedOnLayer[v].x,
                  visitedOnLayer[u].y - visitedOnLayer[v].y
                );
                if (d < bestDist) {
                  bestDist = d;
                  bestU = u;
                  bestV = v;
                }
              }
            });
            if (bestV === -1) break;
            connected.add(bestV);
            edges.push({ a: visitedOnLayer[bestU], b: visitedOnLayer[bestV] });
          }

          const nowMs = Date.now();
          ctx.save();
          edges.forEach(({ a, b }, idx) => {
            const ax = toPx(a.x);
            const ay = toPx(a.y);
            const bx = toPx(b.x);
            const by = toPx(b.y);
            const dx = bx - ax;
            const dy = by - ay;
            const len = Math.max(1, Math.hypot(dx, dy));
            const bend = Math.min(28 * markerScale, len * 0.16) * (idx % 2 === 0 ? 1 : -1);
            const cx = (ax + bx) / 2 - (dy / len) * bend;
            const cy = (ay + by) / 2 + (dx / len) * bend;

            // Soft golden aura path under-stroke
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 210, 63, 0.28)';
            ctx.lineWidth = 6 * markerScale;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.quadraticCurveTo(cx, cy, bx, by);
            ctx.stroke();

            // Crisp animated dashed route between visited towns
            ctx.strokeStyle = '#ffd23f';
            ctx.lineWidth = 2.3 * markerScale;
            ctx.setLineDash([6.5 * markerScale, 5.5 * markerScale]);
            ctx.lineDashOffset = -(nowMs / 48) * markerScale;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.quadraticCurveTo(cx, cy, bx, by);
            ctx.stroke();
            ctx.setLineDash([]);

            // Traveling starlight mote gliding along the route
            const u = (nowMs / 2600 + idx * 0.37) % 1;
            const omt = 1 - u;
            const mxPos = omt * omt * ax + 2 * omt * u * cx + u * u * bx;
            const myPos = omt * omt * ay + 2 * omt * u * cy + u * u * by;

            ctx.fillStyle = 'rgba(255, 210, 63, 0.45)';
            ctx.beginPath();
            ctx.arc(mxPos, myPos, 4.6 * markerScale, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#fff9d6';
            ctx.beginPath();
            ctx.arc(mxPos, myPos, 2.2 * markerScale, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
          ctx.restore();
        }
      }

      // Outer Realm Frame Border
      ctx.strokeStyle = PHASE_META[selectedLayer].accent;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 3 / Math.sqrt(z);
      ctx.strokeRect(0, 0, BASE_MAP_SIZE, BASE_MAP_SIZE);
      ctx.globalAlpha = 1;

      // 5. Collectibles, Memory Echoes & Moon Diary Pages for Active Phase
      if (filterType === 'all' || filterType === 'treasures') {
        if (selectedLayer === 0) {
          ctx.fillStyle = '#ffd23f';
          stars.forEach((s) => {
            if (!s.got) {
              const sx = (s.x / (N * T)) * BASE_MAP_SIZE;
              const sy = (s.y / (N * T)) * BASE_MAP_SIZE;
              ctx.beginPath();
              ctx.arc(sx, sy, 2.2 * markerScale, 0, Math.PI * 2);
              ctx.fill();
            }
          });
        } else if (selectedLayer === 1) {
          ctx.fillStyle = '#fff5fb';
          pearls.forEach((p) => {
            if (!p.got) {
              const px = (p.x / (N * T)) * BASE_MAP_SIZE;
              const py = (p.y / (N * T)) * BASE_MAP_SIZE;
              ctx.beginPath();
              ctx.arc(px, py, 2.6 * markerScale, 0, Math.PI * 2);
              ctx.fill();
            }
          });
        } else if (selectedLayer === 2) {
          ctx.fillStyle = '#fff8c9';
          feathers.forEach((f) => {
            if (!f.got) {
              const fx = (f.x / (N * T)) * BASE_MAP_SIZE;
              const fy = (f.y / (N * T)) * BASE_MAP_SIZE;
              ctx.beginPath();
              ctx.arc(fx, fy, 2.6 * markerScale, 0, Math.PI * 2);
              ctx.fill();
            }
          });
        }

        // Memory Echoes on selected layer
        MEMORY_ECHOES.filter((e) => e.w === selectedLayer).forEach((echo) => {
          const ex = toPx(echo.x);
          const ey = toPx(echo.y);
          ctx.save();
          ctx.fillStyle = '#ff7aa8';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5 * markerScale;
          ctx.beginPath();
          ctx.arc(ex, ey, 4.2 * markerScale, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (z >= 1.65) {
            ctx.font = `bold ${Math.max(4, 9 * markerScale)}px Nunito, sans-serif`;
            ctx.textAlign = 'center';
            ctx.lineWidth = 2.4 * markerScale;
            ctx.strokeStyle = '#150d24';
            ctx.fillStyle = '#ffd1e3';
            ctx.strokeText(`📻 ${echo.title}`, ex, ey - 7 * markerScale);
            ctx.fillText(`📻 ${echo.title}`, ex, ey - 7 * markerScale);
          }
          ctx.restore();
        });

        // Moon Diary Pages on selected layer
        MOON_DIARY_PAGES.filter((p) => p.w === selectedLayer).forEach((page) => {
          const px = toPx(page.x);
          const py = toPx(page.y);
          const rw = 5.2 * markerScale;
          const rh = 6.2 * markerScale;
          ctx.save();
          ctx.fillStyle = '#e2d4ff';
          ctx.fillRect(px - rw / 2, py - rh / 2, rw, rh);
          ctx.strokeStyle = '#5b3c96';
          ctx.lineWidth = 1.1 * markerScale;
          ctx.strokeRect(px - rw / 2, py - rh / 2, rw, rh);

          if (z >= 1.65) {
            ctx.font = `bold ${Math.max(4, 8.5 * markerScale)}px Nunito, sans-serif`;
            ctx.textAlign = 'center';
            ctx.lineWidth = 2.3 * markerScale;
            ctx.strokeStyle = '#150d24';
            ctx.fillStyle = '#e2d4ff';
            ctx.strokeText(`📜 Page #${page.page}`, px, py - 7 * markerScale);
            ctx.fillText(`📜 Page #${page.page}`, px, py - 7 * markerScale);
          }
          ctx.restore();
        });
      }

      // 6. Towns on Active Layer (Geometric Octagonal Waystone Badges)
      if (filterType === 'all' || filterType === 'towns') {
        allTowns.forEach((town) => {
          if (town.w === selectedLayer) {
            const tx = toPx(town.x);
            const ty = toPx(town.y);
            const isVisited = town.vis === 1;
            const isActiveTooltip = activeTooltipTownRef.current?.town.n === town.n;

            ctx.save();
            if (isVisited) {
              ctx.fillStyle = isActiveTooltip ? 'rgba(230, 195, 110, 0.45)' : 'rgba(230, 195, 110, 0.24)';
              ctx.beginPath();
              ctx.arc(tx, ty, (isActiveTooltip ? 11.5 : 9.4) * markerScale, 0, Math.PI * 2);
              ctx.fill();
            }

            const r = (isVisited ? 6.4 : 5.2) * markerScale;
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = 5 * markerScale;
            ctx.fillStyle = isVisited ? '#e6c36e' : '#585b70';
            ctx.beginPath();
            ctx.moveTo(tx, ty - r);
            ctx.lineTo(tx + r, ty);
            ctx.lineTo(tx, ty + r);
            ctx.lineTo(tx - r, ty);
            ctx.closePath();
            ctx.fill();
            ctx.lineWidth = (isVisited ? 1.8 : 1.3) * markerScale;
            ctx.strokeStyle = isVisited ? '#121320' : 'rgba(255,255,255,0.65)';
            ctx.stroke();

            if (isVisited) {
              ctx.fillStyle = PHASE_META[selectedLayer].accent;
              ctx.beginPath();
              ctx.arc(tx, ty, 2.2 * markerScale, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.font = `700 ${Math.max(4.5, 10.5 * markerScale)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = isVisited ? '#fdf5dc' : '#cbd0df';
            ctx.lineWidth = 2.8 * markerScale;
            ctx.strokeStyle = '#0e101c';
            const townLabel = isVisited ? town.n : `${town.n} (Unvisited)`;
            ctx.strokeText(townLabel, tx, ty - 11.5 * markerScale);
            ctx.fillText(townLabel, tx, ty - 11.5 * markerScale);
            ctx.restore();
          }
        });
      }

      // 7. Phase Landmarks (Four-Point Astral Shrine Compass Glyph)
      if (filterType === 'all' || filterType === 'towns') {
        PHASE_LANDMARKS.filter((lm) => lm.layer === selectedLayer).forEach((lm) => {
          const lx = toPx(lm.tx);
          const ly = toPx(lm.ty);
          const sR = 7.4 * markerScale;
          ctx.save();
          ctx.shadowColor = lm.color;
          ctx.shadowBlur = 8 * markerScale;
          ctx.fillStyle = lm.color;
          ctx.beginPath();
          ctx.moveTo(lx, ly - sR);
          ctx.lineTo(lx + sR * 0.34, ly - sR * 0.34);
          ctx.lineTo(lx + sR, ly);
          ctx.lineTo(lx + sR * 0.34, ly + sR * 0.34);
          ctx.lineTo(lx, ly + sR);
          ctx.lineTo(lx - sR * 0.34, ly + sR * 0.34);
          ctx.lineTo(lx - sR, ly);
          ctx.lineTo(lx - sR * 0.34, ly - sR * 0.34);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#121320';
          ctx.lineWidth = 1.4 * markerScale;
          ctx.stroke();

          ctx.font = `700 ${Math.max(4.5, 10.5 * markerScale)}px Cinzel, Georgia, serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 2.8 * markerScale;
          ctx.strokeStyle = '#0d0f1a';
          ctx.fillStyle = '#ffffff';
          ctx.strokeText(lm.name, lx, ly + 17 * markerScale);
          ctx.fillText(lm.name, lx, ly + 17 * markerScale);

          if (z >= 2.6) {
            ctx.font = `600 ${Math.max(3.6, 8.2 * markerScale)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillStyle = lm.color;
            ctx.strokeText(lm.subtitle, lx, ly + 26.5 * markerScale);
            ctx.fillText(lm.subtitle, lx, ly + 26.5 * markerScale);
          }
          ctx.restore();
        });
      }

      // 8. Roaming Hollow Creatures
      if (filterType === 'all' || filterType === 'npcs') {
        hollows.forEach((h) => {
          if ((h.w ?? 0) !== selectedLayer) return;
          const hx = (h.x / (N * T)) * BASE_MAP_SIZE;
          const hy = (h.y / (N * T)) * BASE_MAP_SIZE;
          ctx.save();
          ctx.fillStyle = h.soothed ? '#f082a6' : '#94a3b8';
          ctx.beginPath();
          ctx.arc(hx, hy, 4.2 * markerScale, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0e101c';
          ctx.lineWidth = 1.3 * markerScale;
          ctx.stroke();
          if (z >= 1.05 || selectedAreaRef.current?.title.includes(h.name)) {
            ctx.font = `600 ${Math.max(3.8, 9.2 * markerScale)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.lineWidth = 2.4 * markerScale;
            ctx.strokeStyle = '#0d0f1a';
            ctx.fillStyle = h.soothed ? '#e6c36e' : '#cbd5e1';
            const tag = h.soothed ? `${h.name} (Soothed)` : h.name;
            ctx.strokeText(tag, hx, hy - 8 * markerScale);
            ctx.fillText(tag, hx, hy - 8 * markerScale);

            if (z >= 2.8 && h.quote) {
              ctx.font = `italic ${Math.max(3.2, 8 * markerScale)}px Fraunces, Georgia, serif`;
              ctx.fillStyle = '#cbd5e1';
              const shortQ = h.quote.length > 36 ? `${h.quote.slice(0, 34)}…` : h.quote;
              ctx.strokeText(`“${shortQ}”`, hx, hy + 11 * markerScale);
              ctx.fillText(`“${shortQ}”`, hx, hy + 11 * markerScale);
            }
          }
          ctx.restore();
        });
      }

      // 9. NPCs on Active Layer
      if (filterType === 'all' || filterType === 'npcs' || filterType === 'quests') {
        npcs.forEach((npc) => {
          if (npc.tree) return;
          if (getNpcLayer(npc) !== selectedLayer) return;

          const nx = (npc.x / (N * T)) * BASE_MAP_SIZE;
          const ny = (npc.y / (N * T)) * BASE_MAP_SIZE;

          const hasQuest = quests.some((q) => q.g === npc.n && q.st < 3);
          if (filterType === 'quests' && !hasQuest) return;

          ctx.save();
          if (npc.fr || hasQuest) {
            ctx.strokeStyle = npc.fr ? 'rgba(240, 130, 166, 0.7)' : 'rgba(230, 195, 110, 0.75)';
            ctx.lineWidth = 1.3 * markerScale;
            ctx.beginPath();
            ctx.arc(nx, ny, 7.2 * markerScale, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.fillStyle = npc.fr ? '#f082a6' : hasQuest ? '#e6c36e' : '#65c489';
          ctx.beginPath();
          ctx.arc(nx, ny, 4.1 * markerScale, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1.3 * markerScale;
          ctx.strokeStyle = '#0e101c';
          ctx.stroke();

          if (z >= 1.05 || selectedLayer >= 1 || selectedAreaRef.current?.title === npc.n) {
            ctx.font = `600 ${Math.max(3.8, 9.2 * markerScale)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#f8f5ef';
            ctx.lineWidth = 2.4 * markerScale;
            ctx.strokeStyle = '#0d0f1a';
            const prefix = hasQuest ? '! ' : npc.fr ? '♥ ' : '';
            ctx.strokeText(`${prefix}${npc.n}`, nx, ny + 12 * markerScale);
            ctx.fillText(`${prefix}${npc.n}`, nx, ny + 12 * markerScale);

            if (z >= 2.8) {
              ctx.font = `500 ${Math.max(3.2, 7.8 * markerScale)}px "Plus Jakarta Sans", sans-serif`;
              ctx.fillStyle = '#e6c36e';
              const shortRole = npc.r.length > 34 ? `${npc.r.slice(0, 32)}…` : npc.r;
              ctx.strokeText(shortRole, nx, ny + 21 * markerScale);
              ctx.fillText(shortRole, nx, ny + 21 * markerScale);
            }
          }
          ctx.restore();
        });
      }

      // 10. Hovered Tile Highlight Box (desktop/pointer)
      if (hoverTileRef.current) {
        const { tx, ty } = hoverTileRef.current;
        if (tx >= 0 && tx < N && ty >= 0 && ty < N) {
          ctx.save();
          ctx.strokeStyle = 'rgba(230, 195, 110, 0.9)';
          ctx.fillStyle = 'rgba(230, 195, 110, 0.14)';
          ctx.lineWidth = 1.6 / z;
          ctx.fillRect(tx * tileSizePx, ty * tileSizePx, tileSizePx, tileSizePx);
          ctx.strokeRect(tx * tileSizePx, ty * tileSizePx, tileSizePx, tileSizePx);
          ctx.restore();
        }
      }

      // 11. Selected Area Inspection Reticle
      const activeSel = selectedAreaRef.current;
      if (activeSel) {
        const sx = (activeSel.x / (N * T)) * BASE_MAP_SIZE;
        const sy = (activeSel.y / (N * T)) * BASE_MAP_SIZE;
        const ringPulse = 11 + Math.sin(Date.now() / 190) * 2.5;
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0 * markerScale;
        ctx.setLineDash([4 * markerScale, 3 * markerScale]);
        ctx.beginPath();
        ctx.arc(sx, sy, ringPulse * markerScale, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.strokeStyle = '#e6c36e';
        ctx.lineWidth = 1.5 * markerScale;
        ctx.beginPath();
        ctx.arc(sx, sy, (ringPulse + 3.5) * markerScale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 12. Player Compass Beacon
      const playerLayer: MapLayerId = playerPos.sky ? 2 : playerPos.dive ? 1 : playerPos.glowdeep ? 3 : playerPos.moonroad ? 4 : 0;
      const px = (playerPos.x / (N * T)) * BASE_MAP_SIZE;
      const py = (playerPos.y / (N * T)) * BASE_MAP_SIZE;
      const isPlayerOnLayer = playerLayer === selectedLayer;

      ctx.save();
      if (!isPlayerOnLayer) ctx.globalAlpha = 0.45;
      const pulse = 6 + Math.sin(Date.now() / 200) * 2;
      ctx.strokeStyle = isPlayerOnLayer ? 'rgba(230, 195, 110, 0.92)' : 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1.8 * markerScale;
      ctx.beginPath();
      ctx.arc(px, py, pulse * 1.9 * markerScale, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#e6c36e';
      ctx.beginPath();
      ctx.arc(px, py, 5.4 * markerScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0e101c';
      ctx.lineWidth = 1.8 * markerScale;
      ctx.stroke();

      ctx.font = `700 ${Math.max(4.5, 10.5 * markerScale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f5dfa4';
      ctx.lineWidth = 2.8 * markerScale;
      ctx.strokeStyle = '#0d0f1a';
      const youText = isPlayerOnLayer
        ? `${playerName} (You)`
        : `${playerName} · ${PHASE_META[playerLayer].label}`;
      ctx.strokeText(youText, px, py - 11.5 * markerScale);
      ctx.fillText(youText, px, py - 11.5 * markerScale);
      ctx.restore();

      ctx.restore();

      // 13. Update Anchored Town Map Tooltip Screen Position (60fps lock to town pin)
      const tipEl = townTooltipRef.current;
      const tipTown = activeTooltipTownRef.current;
      if (tipEl && tipTown) {
        const mapPinX = (tipTown.town.x / N) * BASE_MAP_SIZE;
        const mapPinY = (tipTown.town.y / N) * BASE_MAP_SIZE;
        const screenX = cam.x + mapPinX * z;
        const screenY = cam.y + mapPinY * z;
        const clampedX = Math.max(124, Math.min(cw - 124, screenX));
        const clampedY = Math.max(115, Math.min(ch - 26, screenY - 18));
        tipEl.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -100%)`;
        tipEl.style.opacity = '1';
      } else if (tipEl) {
        tipEl.style.opacity = '0';
      }

      // 14. Update Corner Minimap Inset Canvas (visible when zoomed in >= 1.55x)
      const insetCanvas = insetCanvasRef.current;
      if (insetCanvas && activeBitmap && z >= 1.55) {
        const ictx = insetCanvas.getContext('2d');
        if (ictx) {
          const iw = insetCanvas.width;
          const ih = insetCanvas.height;
          ictx.clearRect(0, 0, iw, ih);
          ictx.imageSmoothingEnabled = false;
          ictx.drawImage(activeBitmap, 0, 0, iw, ih);

          // Draw current camera viewport box on minimap inset
          const viewLeft = ((-cam.x / z) / BASE_MAP_SIZE) * iw;
          const viewTop = ((-cam.y / z) / BASE_MAP_SIZE) * ih;
          const viewW = ((cw / z) / BASE_MAP_SIZE) * iw;
          const viewH = ((ch / z) / BASE_MAP_SIZE) * ih;

          ictx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ictx.fillRect(viewLeft, viewTop, viewW, viewH);
          ictx.strokeStyle = '#ffd23f';
          ictx.lineWidth = 1.6;
          ictx.strokeRect(viewLeft, viewTop, viewW, viewH);
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [
    allTowns,
    feathers,
    filterType,
    hollows,
    npcs,
    pearls,
    playerName,
    playerPos.dive,
    playerPos.glowdeep,
    playerPos.moonroad,
    playerPos.sky,
    playerPos.x,
    playerPos.y,
    quests,
    rings,
    selectedLayer,
    skyTerrain,
    stars,
    townMap,
    underwaterDecor,
  ]);

  // Inspect map point at canvas coordinates
  const inspectPointAt = useCallback(
    (mouseCanvasX: number, mouseCanvasY: number) => {
      const cam = camRef.current;
      const mapX = (mouseCanvasX - cam.x) / cam.zoom;
      const mapY = (mouseCanvasY - cam.y) / cam.zoom;

      const worldX = (mapX / BASE_MAP_SIZE) * (N * T);
      const worldY = (mapY / BASE_MAP_SIZE) * (N * T);
      const tileX = Math.floor((mapX / BASE_MAP_SIZE) * N);
      const tileY = Math.floor((mapY / BASE_MAP_SIZE) * N);

      // 1. Check Phase Landmarks
      for (const lm of PHASE_LANDMARKS) {
        if (lm.layer !== selectedLayer) continue;
        const lx = (lm.tx / N) * BASE_MAP_SIZE;
        const ly = (lm.ty / N) * BASE_MAP_SIZE;
        if (Math.hypot(lx - mapX, ly - mapY) < 20 / Math.pow(cam.zoom, 0.72)) {
          const matchedTown = findMatchingTown(lm.tx, lm.ty, selectedLayer, lm.name);
          const lwx = (matchedTown ? matchedTown.x : lm.tx) * T;
          const lwy = (matchedTown ? matchedTown.y : lm.ty) * T;
          const { paces, dir } = getNavInfo(lwx, lwy);
          setSelectedArea({
            id: lm.id,
            title: lm.name,
            subtitle: `${PHASE_META[selectedLayer].label} · ${lm.subtitle}`,
            type: 'landmark',
            x: lwx,
            y: lwy,
            icon: lm.icon,
            description: lm.description,
            residents: lm.residents,
            collectiblesInfo: matchedTown
              ? matchedTown.vis === 1
                ? '🌀 Teleportation Unlocked'
                : '🔒 Visit this settlement to unlock Teleport'
              : undefined,
            townObj: matchedTown,
            distancePaces: paces,
            direction: dir,
          });
          return;
        }
      }

      // 2. Check NPCs on selectedLayer
      let nearestNpc: NPC | null = null;
      let minNpcDist = 17 / Math.pow(cam.zoom, 0.72);
      for (const npc of npcs) {
        if (getNpcLayer(npc) !== selectedLayer) continue;
        const nx = (npc.x / (N * T)) * BASE_MAP_SIZE;
        const ny = (npc.y / (N * T)) * BASE_MAP_SIZE;
        const dist = Math.hypot(nx - mapX, ny - mapY);
        if (dist < minNpcDist) {
          minNpcDist = dist;
          nearestNpc = npc;
        }
      }

      if (nearestNpc) {
        const { paces, dir } = getNavInfo(nearestNpc.x, nearestNpc.y);
        const activeQuest = quests.find((q) => q.g === nearestNpc!.n && q.st < 3);
        setSelectedArea({
          id: `npc-${nearestNpc.n}`,
          title: nearestNpc.n,
          subtitle: nearestNpc.r,
          type: nearestNpc.tree ? 'tree' : 'npc',
          x: nearestNpc.x,
          y: nearestNpc.y,
          icon: nearestNpc.tree ? '🌳' : '👤',
          description: nearestNpc.g,
          distancePaces: paces,
          direction: dir,
          collectiblesInfo: activeQuest ? `Active Quest: ${activeQuest.t}` : undefined,
        });
        return;
      }

      // 3. Check Roaming Hollows on selectedLayer
      for (const h of hollows) {
        if ((h.w ?? 0) !== selectedLayer) continue;
        const hx = (h.x / (N * T)) * BASE_MAP_SIZE;
        const hy = (h.y / (N * T)) * BASE_MAP_SIZE;
        if (Math.hypot(hx - mapX, hy - mapY) < 17 / Math.pow(cam.zoom, 0.72)) {
          const { paces, dir } = getNavInfo(h.x, h.y);
          setSelectedArea({
            id: `hollow-${h.id}`,
            title: h.soothed ? `${h.name} (Soothed)` : `${h.name} (Hollow)`,
            subtitle: h.soothed ? 'Restored Companion Spirit' : 'Lost in the Great Silence',
            type: 'hollow',
            x: h.x,
            y: h.y,
            icon: h.soothed ? '💖' : '🩶',
            description: h.quote || 'Humming quietly, waiting for warmth and kindness.',
            collectiblesInfo: h.soothed ? 'Color bloomed back!' : 'Cast Hush Hug (8) nearby to soothe with warmth',
            distancePaces: paces,
            direction: dir,
          });
          return;
        }
      }

      // 4. Check Towns on selectedLayer
      let nearestTown: Town | null = null;
      let minTownDist = 22 / Math.pow(cam.zoom, 0.72);
      for (const town of allTowns) {
        if (town.w !== selectedLayer) continue;
        const tx = (town.x / N) * BASE_MAP_SIZE;
        const ty = (town.y / N) * BASE_MAP_SIZE;
        const dist = Math.hypot(tx - mapX, ty - mapY);
        if (dist < minTownDist) {
          minTownDist = dist;
          nearestTown = town;
        }
      }

      if (nearestTown) {
        const townWorldX = nearestTown.x * T;
        const townWorldY = nearestTown.y * T;
        const { paces, dir } = getNavInfo(townWorldX, townWorldY);
        const residents = npcs
          .filter((n) => getNpcLayer(n) === selectedLayer && Math.hypot(n.x - townWorldX, n.y - townWorldY) < 480)
          .map((n) => n.n);

        const townSubtitles: Record<MapLayerId, string> = {
          0: 'Island Settlement',
          1: 'Undersea Reef Sanctuary',
          2: 'Cirrus Sky Haven',
          3: 'Glowdeep Cavern Settlement',
          4: 'Moon Road Pavilion',
        };

        setSelectedArea({
          id: `town-${nearestTown.n}`,
          title: nearestTown.n,
          subtitle: townSubtitles[selectedLayer],
          type: 'town',
          x: townWorldX,
          y: townWorldY,
          icon: '🏘️',
          description: `A peaceful ${townSubtitles[selectedLayer].toLowerCase()} in the ${PHASE_META[selectedLayer].title} phase.`,
          residents,
          collectiblesInfo:
            nearestTown.vis === 1
              ? '🌀 Song of Teleportation Unlocked'
              : '🔒 Visit this town square to unlock Fast Travel',
          townObj: nearestTown,
          distancePaces: paces,
          direction: dir,
        });
        return;
      }

      // 5. Check Memory Echoes & Moon Diary Pages on selectedLayer
      for (const echo of MEMORY_ECHOES) {
        if (echo.w !== selectedLayer) continue;
        const ex = (echo.x / N) * BASE_MAP_SIZE;
        const ey = (echo.y / N) * BASE_MAP_SIZE;
        if (Math.hypot(ex - mapX, ey - mapY) < 15 / Math.pow(cam.zoom, 0.72)) {
          const { paces, dir } = getNavInfo(echo.x * T, echo.y * T);
          setSelectedArea({
            id: echo.id,
            title: `Memory Echo: ${echo.title}`,
            subtitle: `Speaker: ${echo.speaker}`,
            type: 'point',
            x: echo.x * T,
            y: echo.y * T,
            icon: '📻',
            description: echo.memory,
            collectiblesInfo: 'Cast Echo Call (0) nearby to resonate!',
            distancePaces: paces,
            direction: dir,
          });
          return;
        }
      }

      for (const page of MOON_DIARY_PAGES) {
        if (page.w !== selectedLayer) continue;
        const px = (page.x / N) * BASE_MAP_SIZE;
        const py = (page.y / N) * BASE_MAP_SIZE;
        if (Math.hypot(px - mapX, py - mapY) < 15 / Math.pow(cam.zoom, 0.72)) {
          const { paces, dir } = getNavInfo(page.x * T, page.y * T);
          setSelectedArea({
            id: `diary-${page.page}`,
            title: `Moon Diary Page #${page.page}`,
            subtitle: `${PHASE_META[selectedLayer].label} Collectible`,
            type: 'point',
            x: page.x * T,
            y: page.y * T,
            icon: '📜',
            description: `“${page.entry}”`,
            distancePaces: paces,
            direction: dir,
          });
          return;
        }
      }

      // 6. Phase-Specific Terrain Tile Inspection
      if (tileX >= 0 && tileX < N && tileY >= 0 && tileY < N) {
        const { paces, dir } = getNavInfo(worldX, worldY);
        const info = describeTile(tileX, tileY, selectedLayer);
        setSelectedArea({
          id: `coord-${selectedLayer}-${tileX}-${tileY}`,
          title: info.title,
          subtitle: `Tile (${tileX}, ${tileY}) · ${PHASE_META[selectedLayer].label}`,
          type: 'point',
          x: worldX,
          y: worldY,
          icon: info.icon,
          description: info.description,
          distancePaces: paces,
          direction: dir,
        });
      }
    },
    [allTowns, describeTile, findMatchingTown, getNavInfo, hollows, npcs, quests, selectedLayer]
  );

  // Canvas Click & Double-Click Zoom
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDraggingRef.current || touchMovedRef.current) return;
    if (Date.now() - lastTouchTapZoomAtRef.current < 450) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    const now = Date.now();
    const prev = lastClickRef.current;
    if (now - prev.time < 300 && Math.hypot(cx - prev.x, cy - prev.y) < 16) {
      // Double-click toggles deep focal zoom on this spot
      lastClickRef.current = { time: 0, x: 0, y: 0 };
      const curZ = targetCamRef.current.zoom;
      const nextZ = curZ >= 4.2 ? 1.25 : Math.min(MAX_ZOOM, curZ * 2.1);
      zoomAtPoint(nextZ, cx, cy);
      return;
    }
    lastClickRef.current = { time: now, x: cx, y: cy };
    inspectPointAt(cx, cy);
  };

  // Mouse Drag & Hover Inspection
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = false;
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (e.buttons === 1) {
      const dx = e.clientX - lastMousePosRef.current.x;
      const dy = e.clientY - lastMousePosRef.current.y;
      if (Math.hypot(e.clientX - pointerDownPosRef.current.x, e.clientY - pointerDownPosRef.current.y) > 4) {
        isDraggingRef.current = true;
      }
      setCameraImmediate(camRef.current.x + dx, camRef.current.y + dy, camRef.current.zoom);
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    // Hover live tile preview & interactive town tooltip detection
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const cam = camRef.current;
    const mapX = (cx - cam.x) / cam.zoom;
    const mapY = (cy - cam.y) / cam.zoom;
    const tx = Math.floor((mapX / BASE_MAP_SIZE) * N);
    const ty = Math.floor((mapY / BASE_MAP_SIZE) * N);

    // Check if pointer is hovering near any town or town-linked landmark on selectedLayer
    let nearHoverTown: { town: Town; title: string; subtitle: string; icon: string } | null = null;
    const hitRadiusMap = 22 / Math.pow(cam.zoom, 0.72);

    let bestTownDist = hitRadiusMap;
    for (const town of allTowns) {
      if (town.w !== selectedLayer) continue;
      const tpx = (town.x / N) * BASE_MAP_SIZE;
      const tpy = (town.y / N) * BASE_MAP_SIZE;
      const d = Math.hypot(tpx - mapX, tpy - mapY);
      if (d < bestTownDist) {
        bestTownDist = d;
        nearHoverTown = {
          town,
          title: town.n,
          subtitle: town.island ? `${town.island} · ${PHASE_META[selectedLayer].shortLabel}` : PHASE_META[selectedLayer].label,
          icon: '🏘️',
        };
      }
    }

    if (!nearHoverTown) {
      for (const lm of PHASE_LANDMARKS) {
        if (lm.layer !== selectedLayer) continue;
        const lpx = (lm.tx / N) * BASE_MAP_SIZE;
        const lpy = (lm.ty / N) * BASE_MAP_SIZE;
        if (Math.hypot(lpx - mapX, lpy - mapY) < hitRadiusMap) {
          const matchedTown = findMatchingTown(lm.tx, lm.ty, selectedLayer, lm.name);
          if (matchedTown) {
            nearHoverTown = {
              town: matchedTown,
              title: lm.name,
              subtitle: lm.subtitle,
              icon: lm.icon,
            };
          }
          break;
        }
      }
    }

    if (nearHoverTown) {
      if (hoverCloseTimerRef.current !== null) {
        window.clearTimeout(hoverCloseTimerRef.current);
        hoverCloseTimerRef.current = null;
      }
      setHoveredTown((prev) => (prev?.town.n === nearHoverTown!.town.n ? prev : nearHoverTown));
    } else if (hoveredTown && hoverCloseTimerRef.current === null) {
      hoverCloseTimerRef.current = window.setTimeout(() => {
        setHoveredTown(null);
        hoverCloseTimerRef.current = null;
      }, 220);
    }

    if (tx >= 0 && tx < N && ty >= 0 && ty < N) {
      if (!hoverTileRef.current || hoverTileRef.current.tx !== tx || hoverTileRef.current.ty !== ty) {
        hoverTileRef.current = { tx, ty };

        // Quick label lookup (Landmark -> Town -> Tile)
        let label = '';
        let icon = '';
        const nearLm = PHASE_LANDMARKS.find(
          (lm) => lm.layer === selectedLayer && Math.hypot(lm.tx - tx, lm.ty - ty) <= 4
        );
        if (nearLm) {
          label = nearLm.name;
          icon = nearLm.icon;
        } else {
          const nearTown = allTowns.find(
            (t) => t.w === selectedLayer && Math.hypot(t.x - tx, t.y - ty) <= 4
          );
          if (nearTown) {
            label = nearTown.n;
            icon = '🏘️';
          } else {
            const tileDesc = describeTile(tx, ty, selectedLayer);
            label = tileDesc.title;
            icon = tileDesc.icon;
          }
        }
        setHoverInfo({ tx, ty, label, icon });
      }
    } else if (hoverTileRef.current) {
      hoverTileRef.current = null;
      setHoverInfo(null);
    }
  };

  const handleMouseLeave = () => {
    hoverTileRef.current = null;
    setHoverInfo(null);
    if (hoverCloseTimerRef.current === null && hoveredTown) {
      hoverCloseTimerRef.current = window.setTimeout(() => {
        setHoveredTown(null);
        hoverCloseTimerRef.current = null;
      }, 220);
    }
  };

  // Touch Drag, Midpoint Focal Pinch-to-Zoom & Double-Tap Zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    const container = containerRef.current;
    const rect = container?.getBoundingClientRect();

    if (e.touches.length === 1) {
      touchModeRef.current = 'pan';
      touchMovedRef.current = false;
      pointerDownPosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      lastMousePosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      lastPinchRef.current = null;
    } else if (e.touches.length === 2 && rect) {
      touchModeRef.current = 'pinch';
      touchMovedRef.current = true;
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
      lastPinchRef.current = { dist: Math.max(10, d), midX, midY };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const container = containerRef.current;
    const rect = container?.getBoundingClientRect();

    if (e.touches.length === 1 && touchModeRef.current === 'pan') {
      const dx = e.touches[0].clientX - lastMousePosRef.current.x;
      const dy = e.touches[0].clientY - lastMousePosRef.current.y;
      if (
        Math.hypot(
          e.touches[0].clientX - pointerDownPosRef.current.x,
          e.touches[0].clientY - pointerDownPosRef.current.y
        ) > 5
      ) {
        touchMovedRef.current = true;
      }
      setCameraImmediate(camRef.current.x + dx, camRef.current.y + dy, camRef.current.zoom);
      lastMousePosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2 && lastPinchRef.current && rect) {
      touchMovedRef.current = true;
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;

      // Combine midpoint pan delta + focal pinch scale
      const panDx = midX - lastPinchRef.current.midX;
      const panDy = midY - lastPinchRef.current.midY;
      const base = camRef.current;
      const movedX = base.x + panDx;
      const movedY = base.y + panDy;

      const ratio = d / lastPinchRef.current.dist;
      const clampedZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, base.zoom * ratio));
      const mapX = (midX - movedX) / base.zoom;
      const mapY = (midY - movedY) / base.zoom;

      setCameraImmediate(midX - mapX * clampedZ, midY - mapY * clampedZ, clampedZ);
      lastPinchRef.current = { dist: Math.max(10, d), midX, midY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length === 0) {
      const wasTap = !touchMovedRef.current && touchModeRef.current === 'pan';
      touchModeRef.current = 'none';
      lastPinchRef.current = null;

      if (wasTap && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const cx = lastMousePosRef.current.x - rect.left;
        const cy = lastMousePosRef.current.y - rect.top;
        const now = Date.now();
        if (now - lastTapRef.current.time < 290 && Math.hypot(cx - lastTapRef.current.x, cy - lastTapRef.current.y) < 28) {
          lastTapRef.current = { time: 0, x: 0, y: 0 };
          lastTouchTapZoomAtRef.current = now;
          const curZ = targetCamRef.current.zoom;
          zoomAtPoint(curZ >= 4.0 ? 1.2 : Math.min(MAX_ZOOM, curZ * 2.0), cx, cy);
        } else {
          lastTapRef.current = { time: now, x: cx, y: cy };
        }
      }
    } else if (e.touches.length === 1) {
      touchModeRef.current = 'pan';
      lastPinchRef.current = null;
      lastMousePosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  // Interactive Minimap Inset scrubbing (when zoomed >= 1.55x)
  const scrubFromInset = (clientX: number, clientY: number) => {
    const inset = insetCanvasRef.current;
    const container = containerRef.current;
    if (!inset || !container) return;
    const rect = inset.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    const z = camRef.current.zoom;
    setCameraImmediate(cw / 2 - u * BASE_MAP_SIZE * z, ch / 2 - v * BASE_MAP_SIZE * z, z);
  };

  // Search filtered results across ALL 5 phases
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    const matches: { title: string; subtitle: string; x: number; y: number; layer: MapLayerId }[] = [];

    allTowns.forEach((t) => {
      if (t.n.toLowerCase().includes(q)) {
        matches.push({
          title: `🏘️ ${t.n}`,
          subtitle: `${PHASE_META[t.w as MapLayerId]?.label || 'Town'}`,
          x: t.x * T,
          y: t.y * T,
          layer: (t.w as MapLayerId) || 0,
        });
      }
    });

    PHASE_LANDMARKS.forEach((lm) => {
      if (lm.name.toLowerCase().includes(q) || lm.subtitle.toLowerCase().includes(q)) {
        matches.push({
          title: `${lm.icon} ${lm.name}`,
          subtitle: `${PHASE_META[lm.layer].label} · ${lm.subtitle}`,
          x: lm.tx * T,
          y: lm.ty * T,
          layer: lm.layer,
        });
      }
    });

    npcs.forEach((n) => {
      if (n.n.toLowerCase().includes(q) || n.r.toLowerCase().includes(q)) {
        const lyr = getNpcLayer(n);
        matches.push({
          title: `👤 ${n.n}`,
          subtitle: `${PHASE_META[lyr].label} · ${n.r}`,
          x: n.x,
          y: n.y,
          layer: lyr,
        });
      }
    });

    return matches.slice(0, 7);
  }, [searchQuery, allTowns, npcs]);

  const activePhase = PHASE_META[selectedLayer];
  const zoomPercent = Math.round(zoomUi * 100);

  const showDesktopToolbarRows = !isCompactMap;
  const showFloatingToolsDrawer = isCompactMap && mobileToolsOpen;

  const renderFiltersAndSearchRow = (isDrawer: boolean) => (
    <div
      className={`${
        isDrawer
          ? 'px-2.5 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5'
          : 'px-2.5 sm:px-3.5 py-1.5 border-b border-[var(--bd)]/60 flex items-center justify-between gap-2 storybook-well border-x-0 border-t-0 shrink-0'
      } overflow-visible`}
    >
      <div className="flex items-center gap-1 overflow-x-auto touch-pan-x text-xs font-bold py-0.5 scrollbar-none flex-nowrap shrink min-w-0">
        <span className="text-[10px] font-mono-num uppercase tracking-wider opacity-60 mr-1 hidden md:inline">Filter:</span>
        {[
          ['all', 'All'],
          ['towns', 'Landmarks'],
          ['npcs', 'Islanders'],
          ['treasures', 'Treasures'],
          ['quests', 'Quests'],
        ].map(([fKey, label]) => (
          <button
            key={fKey}
            onClick={() => setFilterType(fKey as 'all' | 'towns' | 'npcs' | 'treasures' | 'quests')}
            className={`min-h-[28px] px-2.5 py-1 rounded-lg text-[10.5px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              filterType === fKey
                ? 'bg-[#d9b35f] border-[#f5dfa4] text-[#14110a]'
                : 'storybook-card hover:border-[#e6c36e]/65 text-[var(--fg)]/80'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="relative w-36 xs:w-44 sm:w-56 shrink-0">
        <input
          type="text"
          placeholder="Search realm & waypoints..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full text-xs storybook-card rounded-lg px-2.5 py-1 text-[var(--fg)] placeholder:opacity-50 outline-none focus:border-[#e6c36e]"
        />
        {searchResults.length > 0 && (
          <div className="absolute right-0 top-8 w-64 storybook-modal rounded-xl shadow-2xl z-50 p-1 flex flex-col gap-1 max-h-[45dvh] overflow-y-auto">
            {searchResults.map((res, idx) => (
              <button
                key={`${res.title}-${idx}`}
                onClick={() => {
                  flyToWorld(res.x, res.y, 2.75, res.layer);
                  setSearchQuery('');
                  if (isCompactMap) setMobileToolsOpen(false);
                }}
                className="w-full text-left p-2 rounded-lg hover:bg-white/10 text-xs flex items-center justify-between cursor-pointer"
              >
                <div className="min-w-0 pr-2">
                  <p className="font-bold text-[var(--fg)] truncate">{res.title}</p>
                  <p className="text-[10px] text-[#c89b3c] dark:text-[#e6c36e] truncate">{res.subtitle}</p>
                </div>
                <span className="text-[10px] font-mono-num font-bold shrink-0 opacity-75">FOCUS →</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderQuickHubsRow = (isDrawer: boolean) => (
    <div
      className={`${
        isDrawer
          ? 'px-2.5 pb-2 pt-0.5 flex items-center gap-1.5 overflow-x-auto touch-pan-x scrollbar-none'
          : 'px-2.5 sm:px-3.5 py-1 border-b border-[var(--bd)]/50 flex items-center gap-1.5 overflow-x-auto touch-pan-x scrollbar-none bg-black/5 dark:bg-black/25 shrink-0'
      }`}
    >
      <span className="text-[9.5px] font-mono-num font-bold opacity-60 uppercase tracking-wider whitespace-nowrap shrink-0">
        Regions:
      </span>
      <button
        onClick={() => {
          handleFitAll();
          if (isCompactMap) setMobileToolsOpen(false);
        }}
        className="min-h-[26px] px-2 py-0.5 rounded-md storybook-card hover:border-[#e6c36e] text-[10px] font-bold text-[var(--fg)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
      >
        Overview ({activePhase.shortLabel})
      </button>
      {activeFocusHubs.map((hub) => {
        const isActive = selectedArea?.id === hub.detail.id;
        return (
          <button
            key={hub.id}
            onClick={() => {
              flyToWorld(hub.tx * T, hub.ty * T, hub.zoom);
              const { paces, dir } = getNavInfo(hub.tx * T, hub.ty * T);
              setSelectedArea({
                ...hub.detail,
                distancePaces: paces,
                direction: dir,
              });
              if (isCompactMap) setMobileToolsOpen(false);
            }}
            className={`min-h-[26px] px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all flex items-center gap-1 border ${
              isActive
                ? 'bg-[#e6c36e]/20 text-[var(--fg)] border-[#e6c36e]'
                : 'storybook-card hover:border-[#e6c36e]/55 text-[var(--fg)]/80'
            }`}
          >
            <span>{hub.icon}</span>
            <span>{hub.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#080a12]/94 flex flex-col items-center justify-center select-none animate-in fade-in duration-200 ${
        isCompactMap ? 'p-0.5 sm:p-1.5 pt-safe pb-safe pl-safe pr-safe' : 'p-modal-safe'
      }`}
    >
      <div
        className={`relative w-full storybook-modal flex flex-col overflow-hidden ${
          isCompactMap
            ? 'h-full rounded-xl max-w-none'
            : 'max-w-6xl h-[94dvh] rounded-2xl'
        }`}
      >
        {/* Top Header Bar */}
        <div
          className={`${
            isCompactMap ? 'px-2.5 py-1.5 gap-1.5' : 'px-4 py-2.5 gap-3'
          } border-b border-[var(--bd)]/70 flex flex-nowrap items-center justify-between shrink-0`}
        >
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <span className="w-2 h-2 rounded-xs rotate-45 bg-[#e6c36e] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                className={`font-display font-bold text-[var(--fg)] leading-tight truncate ${
                  isLandscapePhone ? 'text-xs hidden xs:block' : isPhone ? 'text-xs' : 'text-sm sm:text-lg'
                }`}
              >
                {isCompactMap ? 'World Atlas' : 'World Cartography · Five Realms'}
              </h2>
              {!isCompactMap && (
                <p className="text-[11px] text-[var(--fg)]/75 font-semibold truncate">
                  Current: <span className="text-[var(--fg)]">{currentBiomeName}</span> · Charting{' '}
                  <span className="font-bold" style={{ color: activePhase.accent }}>
                    {activePhase.title}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 min-w-0 flex-1 justify-end">
            <div className="flex storybook-well p-0.5 rounded-lg gap-0.5 overflow-x-auto touch-pan-x scrollbar-none min-w-0">
              {[
                { id: 0 as MapLayerId, label: 'Ground', activeCls: 'bg-[#d9b35f] text-[#14110a]' },
                { id: 1 as MapLayerId, label: 'Reef', activeCls: 'bg-[#45b8ab] text-[#0b1f1c]' },
                { id: 2 as MapLayerId, label: 'Sky', activeCls: 'bg-[#7dc2ee] text-[#102436]' },
                { id: 3 as MapLayerId, label: 'Glowdeep', activeCls: 'bg-[#9b74e8] text-white' },
                { id: 4 as MapLayerId, label: 'Moon Road', activeCls: 'bg-[#f0d07a] text-[#14110a]' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => handleSelectLayer(tab.id)}
                  className={`min-h-[28px] px-2.5 py-1 rounded-md text-[10.5px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedLayer === tab.id
                      ? `${tab.activeCls} shadow-xs`
                      : 'text-[var(--fg)]/75 hover:text-[var(--fg)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {isCompactMap && (
              <button
                onClick={() => setMobileToolsOpen((v) => !v)}
                className={`h-8 sm:h-9 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap border ${
                  mobileToolsOpen || filterType !== 'all'
                    ? 'bg-[#d9b35f] border-[#f5dfa4] text-[#14110a]'
                    : 'storybook-well text-[var(--fg)]'
                }`}
                title="Toggle filters & search"
              >
                <span>Filters</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg storybook-well hover:border-[#e6c36e] text-[var(--fg)] font-bold flex items-center justify-center transition-all cursor-pointer active:scale-95 text-sm shrink-0"
              title={showKeyboardHints ? 'Close Atlas (Esc)' : 'Close Atlas'}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Desktop Fixed Toolbars */}
        {showDesktopToolbarRows && (
          <>
            {renderFiltersAndSearchRow(false)}
            {renderQuickHubsRow(false)}
          </>
        )}

        {/* Map Viewport Area */}
        <div
          ref={containerRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="relative flex-1 w-full h-full cursor-grab active:cursor-grabbing overflow-hidden bg-[#0c0e18] touch-none"
        >
          <canvas ref={canvasRef} onClick={handleCanvasClick} className="block w-full h-full" />

          {showFloatingToolsDrawer && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="absolute inset-x-1.5 top-1.5 z-30 rounded-xl storybook-modal shadow-2xl overflow-visible"
            >
              {renderFiltersAndSearchRow(true)}
              {renderQuickHubsRow(true)}
            </div>
          )}

          {/* Active Phase Legend & Access Key */}
          <div className="absolute left-2 top-2 sm:left-3 sm:top-3 z-10 max-w-[78vw] sm:max-w-md flex flex-col gap-1.5 pointer-events-none">
            {isCompactMap ? (
              <div className="pointer-events-auto flex flex-col items-start gap-1">
                <button
                  type="button"
                  onClick={() => setLegendExpanded((v) => !v)}
                  className="bg-[#0e101c]/90 text-[#f4efe4] border border-[#e6c36e]/40 px-2.5 py-1 rounded-lg shadow-md flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer hover:border-[#e6c36e]"
                >
                  <span>{activePhase.label}</span>
                  <span className="opacity-70 font-mono-num">· {legendExpanded ? 'Hide ▴' : 'Key ▾'}</span>
                </button>
                {legendExpanded && (
                  <div className="bg-[#0e101c]/94 text-[#f4efe4] border border-white/15 px-2.5 py-1.5 rounded-lg shadow-xl flex flex-col gap-1 max-w-[72vw]">
                    <div className="text-[10px] font-semibold opacity-85">
                      {selectedLayer === 1 && useTouchUI && !showKeyboardHints
                        ? 'Swim in water and tap Dive'
                        : selectedLayer === 2 && useTouchUI && !showKeyboardHints
                        ? 'Cast Cloud Wings in Spells to soar'
                        : selectedLayer === 4 && useTouchUI && !showKeyboardHints
                        ? 'Cast Dreamwalk on starry nights'
                        : activePhase.howToReach}
                    </div>
                    <div className="flex items-center flex-wrap gap-x-2.5 gap-y-0.5 text-[9.5px] font-semibold">
                      {activePhase.legend.map((item) => (
                        <span key={item.label} className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-xs rotate-45 inline-block border border-white/40"
                            style={{ backgroundColor: item.dot }}
                          />
                          <span>{item.label}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[#0e101c]/90 text-[#f4efe4] border border-white/15 px-3 py-1.5 rounded-xl shadow-lg flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <span className="font-display text-[#e6c36e] truncate">{activePhase.label}</span>
                  <span className="opacity-40">·</span>
                  <span className="opacity-85 font-medium truncate">
                    {selectedLayer === 1 && useTouchUI && !showKeyboardHints
                      ? 'Swim in water and tap Dive'
                      : selectedLayer === 2 && useTouchUI && !showKeyboardHints
                      ? 'Cast Cloud Wings in Spells to soar'
                      : selectedLayer === 4 && useTouchUI && !showKeyboardHints
                      ? 'Cast Dreamwalk on starry nights'
                      : activePhase.howToReach}
                  </span>
                </div>
                <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-semibold opacity-90">
                  {activePhase.legend.map((item) => (
                    <span key={item.label} className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-xs rotate-45 inline-block border border-white/40"
                        style={{ backgroundColor: item.dot }}
                      />
                      <span>{item.label}</span>
                    </span>
                  ))}
                  {visitedTownsOnLayer.length >= 2 && (
                    <span className="flex items-center gap-1.5 text-[#e6c36e] font-bold">
                      <span className="w-3 h-0.5 border-t border-dashed border-[#e6c36e] inline-block" />
                      <span>Waystone Network ({visitedTownsOnLayer.length})</span>
                    </span>
                  )}
                </div>
              </div>
            )}

            {hoverInfo && (
              <div className="self-start bg-[#0e101c]/92 text-[#f4efe4] border border-[#e6c36e]/40 px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1.5 shadow-md">
                <span className="text-[#e6c36e] font-bold">{hoverInfo.label}</span>
                <span className="opacity-65 font-mono-num">
                  ({hoverInfo.tx}, {hoverInfo.ty})
                </span>
              </div>
            )}
          </div>

          {/* Interactive Anchored Map Tooltip */}
          {activeTooltipTown && (
            <div
              ref={townTooltipRef}
              onMouseEnter={() => {
                if (hoverCloseTimerRef.current !== null) {
                  window.clearTimeout(hoverCloseTimerRef.current);
                  hoverCloseTimerRef.current = null;
                }
              }}
              onMouseLeave={() => {
                if (hoverCloseTimerRef.current === null && hoveredTown) {
                  hoverCloseTimerRef.current = window.setTimeout(() => {
                    setHoveredTown(null);
                    hoverCloseTimerRef.current = null;
                  }, 180);
                }
              }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{ left: 0, top: 0, opacity: 0, willChange: 'transform' }}
              className="absolute z-30 w-56 sm:w-64 rounded-xl bg-[#0e101c]/96 text-[#f4efe4] border border-[#e6c36e]/65 shadow-2xl p-2.5 transition-opacity duration-100 pointer-events-auto"
            >
              {(() => {
                const { town, title, subtitle, icon } = activeTooltipTown;
                const isUnlocked = town.vis === 1;
                const { paces, dir } = getNavInfo(town.x * T, town.y * T);
                return (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-base shrink-0">{icon}</span>
                        <div className="min-w-0">
                          <h4 className="font-display text-xs font-bold text-[#f5dfa4] leading-tight truncate">{title}</h4>
                          <p className="text-[10px] font-medium text-slate-300 truncate">{subtitle}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-[9.5px] font-mono-num font-bold ${
                            isUnlocked ? 'text-[#74d491]' : 'text-slate-400'
                          }`}
                        >
                          {isUnlocked ? 'ATTUNED' : 'LOCKED'}
                        </span>
                        {!hoveredTown && selectedArea?.townObj && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedArea(null);
                            }}
                            className="w-5 h-5 rounded-md hover:bg-white/15 text-[10px] font-bold flex items-center justify-center cursor-pointer text-slate-300"
                            title="Close tooltip"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-300 border-t border-white/10 pt-1">
                      <span>{paces} paces · {dir}</span>
                      {isUnlocked && visitedTownsOnLayer.length >= 2 && (
                        <span className="text-[#e6c36e]">Connected</span>
                      )}
                    </div>

                    {isUnlocked && onTeleportToTown ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onTeleportToTown(town);
                        }}
                        disabled={mana < 25}
                        className={`w-full py-1.5 px-2.5 rounded-lg font-bold text-xs shadow-md transition-all flex items-center justify-between ${
                          mana >= 25
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] hover:brightness-105 text-[#14110a] active:scale-95 cursor-pointer'
                            : 'bg-white/10 text-slate-400 cursor-not-allowed'
                        }`}
                        title={mana >= 25 ? 'Sing Song of Teleportation (25 MP)' : 'Need 25 MP to teleport'}
                      >
                        <span>Fast Travel</span>
                        <span className="font-mono-num text-[10px] opacity-85">25 MP</span>
                      </button>
                    ) : (
                      <div className="text-[10px] font-bold text-slate-300/80 bg-white/5 rounded-lg px-2 py-1 text-center">
                        Visit in person to unlock Teleport
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Interactive Overview Minimap Inset */}
          {zoomUi >= 1.55 && !(isCompactMap && selectedArea) && (
            <div
              className="absolute right-2 top-2 sm:right-3 sm:top-3 z-10 rounded-xl overflow-hidden border border-[#e6c36e]/65 bg-[#0c0e18]/92 shadow-xl cursor-crosshair touch-none"
              title="Overview Inset — Click or drag to jump"
              onMouseDown={(e) => {
                e.stopPropagation();
                isInsetDraggingRef.current = true;
                scrubFromInset(e.clientX, e.clientY);
              }}
              onMouseMove={(e) => {
                if (isInsetDraggingRef.current && e.buttons === 1) {
                  e.stopPropagation();
                  scrubFromInset(e.clientX, e.clientY);
                }
              }}
              onMouseUp={() => {
                isInsetDraggingRef.current = false;
              }}
              onMouseLeave={() => {
                isInsetDraggingRef.current = false;
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                if (e.touches[0]) scrubFromInset(e.touches[0].clientX, e.touches[0].clientY);
              }}
              onTouchMove={(e) => {
                e.stopPropagation();
                if (e.touches[0]) scrubFromInset(e.touches[0].clientX, e.touches[0].clientY);
              }}
            >
              <canvas
                ref={insetCanvasRef}
                width={96}
                height={96}
                className={`block ${isLandscapePhone ? 'w-[58px] h-[58px]' : 'w-[72px] h-[72px] sm:w-[96px] sm:h-[96px]'}`}
              />
              <div className="bg-black/75 text-[8.5px] font-mono-num font-bold text-center text-[#e6c36e] py-0.5 tracking-wider">
                INSET · {zoomPercent}%
              </div>
            </div>
          )}

          {/* Floating Map Zoom Slider & Navigation Controls */}
          <div
            className={`absolute left-2 bottom-2 sm:left-3 sm:bottom-3 max-w-[calc(100%-1rem)] overflow-x-auto touch-pan-x scrollbar-none flex items-center gap-1 storybook-panel rounded-xl shadow-xl select-none z-10 ${
              isCompactMap ? 'p-1' : 'sm:gap-1.5 p-1 sm:p-1.5'
            }`}
          >
            <button
              onClick={() => handleStepZoom(0.75)}
              className="w-7.5 h-7.5 rounded-lg storybook-well hover:border-[#e6c36e] text-xs font-bold flex items-center justify-center cursor-pointer active:scale-95 shrink-0"
              title={showKeyboardHints ? 'Zoom Out (-)' : 'Zoom Out'}
            >
              −
            </button>

            <div className={`${isCompactMap ? 'hidden' : 'hidden sm:flex'} items-center gap-1.5 px-1`}>
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.05}
                value={zoomUi}
                onChange={(e) => {
                  const container = containerRef.current;
                  const cw = container?.clientWidth || 800;
                  const ch = container?.clientHeight || 500;
                  zoomAtPoint(parseFloat(e.target.value), cw / 2, ch / 2);
                }}
                aria-label="Map Zoom Level"
                className="w-24 accent-[#c89b3c] cursor-pointer"
              />
            </div>

            <span className="px-1.5 py-0.5 rounded-md storybook-well text-[10px] sm:text-xs font-mono-num font-bold text-[var(--fg)] min-w-[42px] text-center shrink-0">
              {zoomPercent}%
            </span>

            <button
              onClick={() => handleStepZoom(1.35)}
              className="w-7.5 h-7.5 rounded-lg storybook-well hover:border-[#e6c36e] text-xs font-bold flex items-center justify-center cursor-pointer active:scale-95 shrink-0"
              title={showKeyboardHints ? 'Zoom In (+)' : 'Zoom In'}
            >
              +
            </button>

            <div className="w-[1px] h-5 bg-[var(--bd)]/55 shrink-0" />

            <button
              onClick={handleCenterOnPlayer}
              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#d9b35f] hover:brightness-105 text-[#14110a] text-[10.5px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
              title={showKeyboardHints ? 'Recenter on Mochi (C)' : 'Recenter on Mochi'}
            >
              <span>{isCompactMap ? 'Me' : 'Center'}</span>
            </button>
            <button
              onClick={handleFitAll}
              className="min-h-[30px] px-2.5 py-1 rounded-lg storybook-well hover:border-[#e6c36e] text-[var(--fg)] text-[10.5px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
              title={showKeyboardHints ? 'Fit Entire Realm (F)' : 'Fit Entire Realm'}
            >
              <span>{isCompactMap ? 'Fit' : 'Fit Layer'}</span>
            </button>
          </div>

          {/* Floating Area Details Inspection Card */}
          {selectedArea && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className={`absolute ${
                isCompactMap
                  ? device.width >= 540
                    ? 'right-2 top-2 bottom-2 w-[min(39vw,276px)] max-h-none'
                    : 'left-2 right-2 bottom-12 max-h-[34dvh]'
                  : 'left-2 right-2 bottom-14 sm:left-auto sm:right-3 sm:bottom-3 sm:max-w-sm max-h-[58dvh]'
              } overflow-y-auto overscroll-contain storybook-modal p-3 sm:p-4 rounded-xl z-20 animate-in fade-in slide-in-from-bottom-2 duration-150`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-xl p-1.5 storybook-well rounded-lg shrink-0">
                    {selectedArea.icon}
                  </span>
                  <div>
                    <h4 className="font-display text-xs sm:text-sm font-bold text-[var(--fg)] leading-tight">
                      {selectedArea.title}
                    </h4>
                    <p className="text-[10px] sm:text-[11px] font-semibold text-[#c89b3c] dark:text-[#e6c36e]">
                      {selectedArea.subtitle}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedArea(null)}
                  className="w-6 h-6 rounded-md storybook-well hover:border-[#e6c36e] text-xs font-bold flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <p className="text-[11px] sm:text-xs text-[var(--fg)]/80 mt-2 font-medium leading-relaxed">
                {selectedArea.description}
              </p>

              {(() => {
                const culture = getTownCulture(selectedArea.townObj?.n || selectedArea.title);
                if (!culture) return null;
                return (
                  <div className="mt-2 pt-2 border-t border-[var(--bd)]/45 space-y-1 text-[10.5px] sm:text-[11px] leading-snug">
                    <div className="font-serif-poetic italic font-semibold text-[#b88628] dark:text-[#e6c36e]">
                      {culture.motto}
                    </div>
                    <div className="text-[var(--fg)] font-semibold">
                      Cuisine: {culture.signatureFoods.map((f) => `${f.icon} ${f.name}`).join(' · ')}
                    </div>
                    <div className="text-[var(--fg)]/75 font-medium">
                      <span className="font-bold">Architecture:</span> {culture.infrastructure}
                    </div>
                    <div className="text-[#c8527a] dark:text-[#f092b4] font-semibold">
                      Tradition: {culture.annualTradition}
                    </div>
                  </div>
                );
              })()}

              {selectedArea.distancePaces !== undefined && (
                <div className="mt-2 pt-2 border-t border-[var(--bd)]/45 flex items-center justify-between text-[11px] sm:text-xs font-bold">
                  <span className="text-[var(--fg)]/70">Distance:</span>
                  <span className="font-mono-num text-[#c89b3c] dark:text-[#e6c36e]">
                    {selectedArea.distancePaces} paces · {selectedArea.direction}
                  </span>
                </div>
              )}

              {selectedArea.residents && selectedArea.residents.length > 0 && (
                <div className="mt-1.5 text-[11px] sm:text-xs font-semibold">
                  <span className="text-[var(--fg)]/70">Keepers: </span>
                  <span className="text-[var(--fg)]">{selectedArea.residents.join(', ')}</span>
                </div>
              )}

              {selectedArea.collectiblesInfo && (
                <div className="mt-1.5 px-2.5 py-1 rounded-lg bg-[#e6c36e]/15 border border-[#e6c36e]/35 text-[var(--fg)] text-[10.5px] font-semibold">
                  {selectedArea.collectiblesInfo}
                </div>
              )}

              <div className="flex gap-2 mt-2.5">
                <button
                  onClick={() => {
                    flyToWorld(selectedArea.x, selectedArea.y, Math.max(2.6, Math.min(4.5, zoomUi * 1.45)));
                  }}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-linear-to-b from-[#d9b35f] to-[#b58932] hover:brightness-105 text-[#14110a] font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>Focus Camera</span>
                </button>
                {selectedArea.townObj?.vis === 1 && onTeleportToTown && (
                  <button
                    onClick={() => onTeleportToTown(selectedArea.townObj!)}
                    disabled={mana < 25}
                    className={`py-1.5 px-3 rounded-lg font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                      mana >= 25
                        ? 'bg-linear-to-b from-[#7a54cf] to-[#513199] hover:brightness-110 text-white active:scale-95 cursor-pointer'
                        : 'storybook-well opacity-50 cursor-not-allowed'
                    }`}
                    title={mana >= 25 ? 'Sing Song of Teleportation (25 MP)' : 'Need 25 MP to fast-travel'}
                  >
                    <span className="font-mono-num">Warp · 25 MP</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Quick Helper Tip */}
          {zoomUi < 1.55 && (
            <div className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3 hidden md:block bg-[#0e101c]/88 border border-white/15 text-[#f4efe4]/85 text-[10px] font-mono-num px-2.5 py-1 rounded-lg pointer-events-none">
              {useTouchUI && !showKeyboardHints
                ? 'Pinch zoom · Drag pan · Tap pins to inspect'
                : 'Scroll zoom · Drag/WASD pan · Click pins to inspect'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
