/**
 * Centralized 1:1 world coordinate anchors for Mochi Meadows 2 (N = 600 tiles, 24,000 x 24,000 px).
 * Imported across constants, terrain generation, realm layouts, 2D/3D renderers, landmarks,
 * world data, and interactive maps so all five realms stay locked in exact parity.
 */

export const WORLD_GRID_SIZE = 600;
export const WORLD_TILE_PX = 40;
export const WORLD_CENTER_TILE = WORLD_GRID_SIZE / 2; // 300

export const WORLD_ANCHORS = {
  islands: {
    lanternIsle: { tx: 300, ty: 296, name: 'Lantern Isle' },
    honeycombHills: { tx: 108, ty: 108, name: 'Honeycomb Hills' },
    tidepoolAtoll: { tx: 88, ty: 452, name: 'Tidepool Atoll' },
    starfishCay: { tx: 138, ty: 506, name: 'Starfish Shallows' },
    cinderCradle: { tx: 294, ty: 514, name: 'Cinder Cradle' },
    mirrorFens: { tx: 446, ty: 506, name: 'Mirror Fens' },
    auroraReach: { tx: 492, ty: 110, name: 'Aurora Reach' },
    chimeCanopy: { tx: 300, ty: 78, name: 'Chime Canopy' },
    dawnSpire: { tx: 526, ty: 304, name: 'Dawn Spire' },
    // Expanded outer islands spanning the full archipelago
    sapphireBluff: { tx: 70, ty: 284, name: 'Sapphire Bluff' },
    mapleMist: { tx: 146, ty: 214, name: 'Maple Mist Isle' },
    starfallShoals: { tx: 520, ty: 412, name: 'Starfall Shoals' },
  },
  towns: {
    // Lantern Isle core & crossroads
    willowbrook: { tx: 274, ty: 300 },
    mochiHamlet: { tx: 314, ty: 306 },
    lanternTree: { tx: 300, ty: 291 },
    mossgate: { tx: 226, ty: 282 },
    oasisRest: { tx: 346, ty: 330 },
    frostholm: { tx: 290, ty: 224 },
    pebblePeaks: { tx: 324, ty: 260 },
    driftwoodDock: { tx: 248, ty: 348 },
    petalHollow: { tx: 242, ty: 240 },
    bramblebridge: { tx: 352, ty: 274 },

    // Outer Islands (each now a full-scale biome sanctuary!)
    honeycombVillage: { tx: 98, ty: 118 },
    wildflowerMill: { tx: 122, ty: 92 },
    tidepoolHaven: { tx: 94, ty: 446 },
    starfishShallows: { tx: 138, ty: 506 },
    cinderSpas: { tx: 292, ty: 520 },
    lilyPavilion: { tx: 446, ty: 508 },
    auroraStation: { tx: 492, ty: 118 },
    bellwoodTreetops: { tx: 300, ty: 82 },
    dawnSpireSummit: { tx: 526, ty: 304 },
    sapphireHaven: { tx: 70, ty: 284 },
    mapleCrossing: { tx: 146, ty: 214 },
    starfallObservatory: { tx: 520, ty: 412 },
  },
  reef: {
    coralConcertHall: { tx: 212, ty: 404 },
    pearlReef: { tx: 346, ty: 404 },
    atollSunkenRuins: { tx: 112, ty: 454 },
    starlitKelpTrench: { tx: 412, ty: 408 },
    driftwoodDiveLagoon: { tx: 248, ty: 360 },
    sunkenPearlGrotto: { tx: 152, ty: 338 },
    // Outer Ocean Quadrant Reef Destinations
    auroraCoralTrench: { tx: 424, ty: 60 },
    northernWhaleSanctuary: { tx: 196, ty: 66 },
    westernAbyssalGarden: { tx: 46, ty: 196 },
    easternShipwreckCove: { tx: 546, ty: 214 },
    cinderThermalVents: { tx: 388, ty: 536 },
    starfallSunkenPlaza: { tx: 548, ty: 534 },
    abyssalGlassArch: { tx: 48, ty: 544 },
    heartReefVault: { tx: 298, ty: 292 },
  },
  sky: {
    cirrusCastle: { tx: 312, ty: 162 },
    nimbusMarket: { tx: 202, ty: 202 },
    sunriseUpdraftSpire: { tx: 494, ty: 276 },
    aetherGarden: { tx: 148, ty: 356 },
    cloudhavenQuarter: { tx: 266, ty: 162 },
    starwingGarrison: { tx: 358, ty: 162 },
    sunbellPlaza: { tx: 312, ty: 202 },
    celestialGardens: { tx: 312, ty: 112 },
  },
  glowdeep: {
    rootedRest: { tx: 300, ty: 300 },
    returnTile: { tx: 300, ty: 291 },
    lumiHome: { tx: 300, ty: 304 },
    sporeGrotto: { tx: 142, ty: 336 },
    magmaGeode: { tx: 294, ty: 496 },
    prismIce: { tx: 454, ty: 158 },
    deepCanalHub: { tx: 128, ty: 128 },
    seEchoCavern: { tx: 472, ty: 458 },
    crystalConservatory: { tx: 486, ty: 296 },
    // Outer Perimeter Vaults & Subterranean Ring Arteries
    northernRootVault: { tx: 300, ty: 68 },
    northWestSporeBasin: { tx: 68, ty: 78 },
    northEastPrismSanctum: { tx: 526, ty: 78 },
    westernCinderWell: { tx: 66, ty: 300 },
    easternEchoSpire: { tx: 536, ty: 298 },
    southWestSubterraneanBay: { tx: 78, ty: 524 },
    southEastEmberCaldera: { tx: 522, ty: 520 },
    southernDeepGorge: { tx: 294, ty: 546 },
  },
  moonroad: {
    teaHouse: { tx: 300, ty: 288 },
    returnTile: { tx: 300, ty: 296 },
    twinStars: { tx: 206, ty: 166 },
    unsungShrine: { tx: 426, ty: 256 },
    edgeOfSilence: { tx: 536, ty: 308 },
    southStairLanding: { tx: 292, ty: 496 },
    westCrescentLanding: { tx: 82, ty: 452 },
    crescentBelvedere: { tx: 138, ty: 294 },
    // Outer Constellation Waystations & Orbital Bridges
    zenithAstralObservatory: { tx: 300, ty: 62 },
    northWestCometBridge: { tx: 88, ty: 82 },
    northEastAuroraPromenade: { tx: 508, ty: 82 },
    westernStarlightWharf: { tx: 60, ty: 292 },
    southWestLullabyIsle: { tx: 74, ty: 524 },
    southEastStarfallPier: { tx: 514, ty: 502 },
    twilightBazaar: { tx: 426, ty: 420 },
    lullabyBellArch: { tx: 174, ty: 422 },
  },
} as const;
