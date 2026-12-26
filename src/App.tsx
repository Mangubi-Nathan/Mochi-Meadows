/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  N,
  T,
  BIOME_NAMES,
  PlayerLook,
  Quest,
  NPC,
  LoreEntry,
  Town,
  TownArchStyle,
  StarGem,
  Pearl,
  Feather,
  Ring,
  FishAmbient,
  QuestItem,
  BloomEffect,
  MagicRing,
  Particle,
  hash,
  vn,
  fbm,
  getNpcLayer,
  getPlayerLayer,
  isNpcOnPlayerLayer,
  hasNpcDialogue,
} from './game/engine';
import {
  ORIGINAL_ISLANDERS,
  REEF_COURT,
  SKY_COURT,
  TOWN_RESIDENTS,
  INITIAL_QUESTS,
  VERSES_OF_THE_LULLABY,
  CUTSCENE_MOVIES,
  ALL_CHARACTERS_MM2,
  TOWNS_DATA_MM2,
  VERSES_OF_REVEILLE,
  UNSUNG_VERSE,
  MOON_DIARY_PAGES,
  MEMORY_ECHOES,
  STORY_CHAPTERS,
} from './game/worldData';
import { drawMochi, drawCompanion } from './game/characterRenderer';
import { audio } from './game/audio';
import {
  Hud,
  QuestTrackerData,
  QuestTrackerSideQuest,
  HumanStorylineEntry,
  CooperativeTaskEntry,
  WayfinderPinTarget,
} from './components/Hud';
import { DialogModal } from './components/DialogModal';
import { JournalModal } from './components/JournalModal';
import { WardrobeModal } from './components/WardrobeModal';
import { CharacterCreatorModal } from './components/CharacterCreatorModal';
import { PauseMenuModal } from './components/PauseMenuModal';
import { BottleModal } from './components/BottleModal';
import { GazetteModal } from './components/GazetteModal';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { TitleScreen, SaveSlotSummary } from './components/TitleScreen';
import { FishingMinigame, FishingLiveState } from './components/FishingMinigame';
import { SongWeaverModal } from './components/SongWeaverModal';
import { CottageModal } from './components/CottageModal';
import { WinxTransformOverlay, WinxPhase } from './components/WinxTransformOverlay';
import { MerfolkTransformOverlay, MerfolkPhase } from './components/MerfolkTransformOverlay';
import { resolveMerfolkForm, MERFOLK_UNLOCK_CHAPTER } from './game/constants';
import {
  STORY_GUIDE_CHAPTERS,
  evaluateChapterGuide,
  resolveStoryCompassTarget,
  EvaluatedChapterGuide,
} from './game/storyGuide';
import { CutsceneSlide } from './game/cutscenes';
import { WeatherSystem, getWeatherForecast } from './game/weather';
import {
  ACHIEVEMENTS,
  WeatherConfig,
  SeasonId,
  MAGIC_SPELLS,
  SPELL_HARMONIES,
  MUSIC_TRACKS,
  SHOP_ITEMS,
  TOWN_MARKET_PROFILES,
  TOWN_COMMUNITY_REQUESTS,
  TownCommunityRequest,
  isHumanSpecies,
} from './game/constants';
import { MarketModal } from './components/MarketModal';
import { SEASON_THEMES, SEASON_DURATION_SEC, getSeasonalBiomeColor, getScheduledSeasonState } from './game/seasons';
import { getSeasonalSpellVariant } from './game/seasonalSpells';
import { getMerfolkSpellVariant, MERFOLK_SPELL_LORE_ENTRY } from './game/merfolkSpells';
import { getSkySpellVariant, SKY_SPELL_LORE_ENTRY } from './game/skySpells';
import { WING_LINEAGES_LORE_ENTRY, MERFOLK_LINEAGES_LORE_ENTRY } from './game/transformationLore';
import {
  triggerMagicSurge,
  tickWorldParticles,
  tickMagicRings,
  draw2DParticle,
  spawnPooledParticle,
  spawnPooledBurst,
  spawnMagicRing,
  clearMagicPools,
  createScreenShakeState,
  triggerScreenShake,
  tickScreenShake,
  ScreenShakeState,
} from './game/magicSurge';
import {
  SpellProjectile,
  spawnSpellProjectiles,
  tickSpellProjectiles,
  draw2DSpellProjectile,
} from './game/spellProjectiles';
import { updateNPCWeatherBehavior, getNPCWeatherChatter } from './game/npcWeatherBehavior';
import { useDeviceProfile } from './game/useDeviceProfile';
import { TouchControls } from './components/TouchControls';
import { WorldMapModal } from './components/WorldMapModal';
import { multiTouchTap } from './utils/touchTap';
import { TeleportModal } from './components/TeleportModal';
import { CottageState, HamletResident, HollowCreature, HouseLiveEffects, HousePoseState, HouseRoomId } from './game/engine';
import { WORLD_ANCHORS } from './game/worldAnchors';
import { stampGrandCirrusCastleLayout } from './game/skyCastle3D';
import { SKY_CITIZENS_DATA } from './game/skyCitizensData';
import { TelescopeSkyModal, CelestialTarget, getSkyTimeInfo } from './components/TelescopeSkyModal';
import { MirrorModal, MirrorSurfaceKind } from './components/MirrorModal';
import {
  HOUSE_DOOR_POS,
  HOUSE_HALF_D,
  HOUSE_INTERACTABLES,
  HOUSE_LOFT_ELEVATION,
  HOUSE_MAX_X,
  HOUSE_MIN_X,
  HOUSE_ORIGIN_TX,
  HOUSE_ORIGIN_TZ,
  HOUSE_SPAWN_POS,
  HOUSE_STAIR_ANCHOR,
  HouseInteractable,
  HouseInteractionAction,
  getHouseRoomAt,
  getHouseRoomCenterWorld,
  getNearbyHouseInteractables,
  getNearestHouseInteractable,
  isHouseInteriorBlocked,
  resolveHouseElevation,
} from './game/houseInterior3D';
import {
  HOUSE_CARRY_ITEMS,
  HouseCarryItemDef,
  computeHouseDropPlacement,
  getNearestHouseCarryItem,
  resolveHouseCarryPlacement,
} from './game/houseCarry3D';
import {
  HouseInspectEntry,
  getGalleryEntries,
  getGalleryNeighbors,
  getHouseInspectEntry,
} from './game/houseInspect3D';
import {
  GazetteLibraryItem,
  getCurrentEditionSlot,
  getLastSeenGazetteSlot,
  loadGazetteLibrary,
  markGazetteSlotSeen,
  saveGazetteLibrary,
} from './game/gazetteData';
import {
  RealmCollectible,
  renderLayerBackdrop,
  renderLayerAtmosphereOverlay,
  renderTerrainLayer,
  renderSkyTerrain,
  renderReefTerrain,
  renderGlowdeepTerrain,
  renderMoonRoadTerrain,
  collectSurfacePropDrawables,
  collectSkyPropDrawables,
  collectReefPropDrawables,
  collectGlowdeepPropDrawables,
  collectMoonRoadPropDrawables,
  collectGroundPortalDrawables,
  renderCollectibles,
  renderGreatLanternTree,
  renderPlayerMochiHouse,
  renderAmbientWorldMotes,
  renderWorldLightingAndAtmosphere,
  drawGlowHalo,
  executeYRenderQueue,
  YSortableItem,
} from './game/worldRenderer';
import {
  GLOWDEEP_SPAWN_TILE,
  GLOWDEEP_RETURN_TILE,
  MOONROAD_SPAWN_TILE,
  MOONROAD_RETURN_TILE,
  getGlowdeepCell,
  getMoonRoadCell,
  isGlowdeepWalkable,
  isMoonRoadWalkable,
} from './game/realmCells';
import { syncAllOfflineQueues, warmOfflineBundle } from './game/offlineStore';
import { WorldRenderer3D, World3DSyncState, CameraPreset3D, getTerrainHeight3D } from './game/worldRenderer3D';
import { disposeSharedMochiTextures } from './game/mochiModel3D';

const LOCAL_STORAGE_SAVE_PREFIX = 'mochi-meadows-v2-slot-';
const LOCAL_STORAGE_SLOT1_CLEARED_KEY = 'mochi-meadows-v2-slot-1-cleared';
const LOCAL_STORAGE_ACTIVE_SLOT_KEY = 'mochi-meadows-active-slot';
const LOCAL_STORAGE_LEGACY_SAVE = 'mochi-meadows-v1-save';
const LOCAL_STORAGE_SETTINGS_KEY = 'mochi-meadows-v2-settings';

function getSlotStorageKey(slot: number): string {
  return `${LOCAL_STORAGE_SAVE_PREFIX}${slot}`;
}

function readSlotSaveRaw(slot: number): string | null {
  try {
    const direct = localStorage.getItem(getSlotStorageKey(slot));
    if (direct) return direct;
    // One-way legacy fallback ONLY for Slot 1 if it has not been explicitly cleared/reset,
    // and only if the legacy entry is an actual MM2 v2 save (has worldN), never an MM1 save.
    if (slot === 1 && !localStorage.getItem(LOCAL_STORAGE_SLOT1_CLEARED_KEY)) {
      const legacy = localStorage.getItem(LOCAL_STORAGE_LEGACY_SAVE);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        if (parsed && typeof parsed.worldN === 'number') {
          return legacy;
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

function writeSlotSaveRaw(slot: number, payload: string): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_ACTIVE_SLOT_KEY, String(slot));
    localStorage.setItem(getSlotStorageKey(slot), payload);
    if (slot === 1) {
      localStorage.removeItem(LOCAL_STORAGE_SLOT1_CLEARED_KEY);
    }
  } catch {
    // Ignore storage quota or private-browsing access errors
  }
}

function eraseSlotSave(slot: number): void {
  try {
    localStorage.removeItem(getSlotStorageKey(slot));
    if (slot === 1) {
      localStorage.setItem(LOCAL_STORAGE_SLOT1_CLEARED_KEY, '1');
    }
  } catch {
    // Ignore storage quota or private-browsing access errors
  }
}

function readSlotSummaries(): SaveSlotSummary[] {
  return [1, 2, 3].map((slot) => {
    const raw = readSlotSaveRaw(slot);
    if (!raw) return { slot, hasSave: false };
    try {
      const parsed = JSON.parse(raw);
      return {
        slot,
        hasSave: true,
        name: typeof parsed?.L?.name === 'string' && parsed.L.name.trim() ? parsed.L.name : 'Mochi',
        chapter: typeof parsed?.ch === 'number' ? parsed.ch : 1,
        coins: typeof parsed?.coins === 'number' ? parsed.coins : 0,
      };
    } catch {
      return { slot, hasSave: false };
    }
  });
}

function createDefaultCottageState(): CottageState {
  return {
    decorationsPlaced: [
      { id: 'f-1', x: 24, y: 74, name: 'Cloud Cushion', icon: '☁️', room: 'living' },
      { id: 'f-2', x: 76, y: 72, name: 'Amber Lantern', icon: '🏮', room: 'living' },
      { id: 'f-3', x: 52, y: 80, name: 'Braided Rug', icon: '🧶', room: 'living' },
      { id: 'f-4', x: 26, y: 66, name: 'Porcelain Tea Set', icon: '🫖', room: 'kitchen' },
      { id: 'f-5', x: 30, y: 74, name: 'Cherry Bonsai', icon: '🌸', room: 'conservatory' },
    ],
    gardenPlots: [
      { seedType: 'Sunny Daisy', stage: 3, plantedAt: Date.now() - 100000 },
      { seedType: 'Glowcap Lantern', stage: 2, plantedAt: Date.now() - 50000 },
    ],
    aquariumFish: ['Star Tetra', 'Moon Guppy', 'Prism Ray'],
    musicBoxSong: [60, 64, 67, 69, 72, 67, 64, 60],
    weatherWindow: 'sunny',
    fireplaceLit: true,
    lampOn: true,
    tubFilled: true,
    ovenWarm: false,
  };
}

function createDefaultHamletResidents(): HamletResident[] {
  return [
    {
      npcName: 'Pip',
      houseX: WORLD_ANCHORS.towns.mochiHamlet.tx - 6,
      houseY: WORLD_ANCHORS.towns.mochiHamlet.ty - 2,
      dialogue: 'I love waking up next to the muffin oven!',
    },
    {
      npcName: 'Captain Barnacle',
      houseX: WORLD_ANCHORS.towns.mochiHamlet.tx + 2,
      houseY: WORLD_ANCHORS.towns.mochiHamlet.ty + 6,
      dialogue: 'Ahoy! Me hamlet cottage is shipwreck-free!',
    },
  ];
}

function createDefaultPlayerLook(): PlayerLook {
  return {
    sp: 'cat',
    col: '#ffb3c7',
    c2: '',
    ac: '#ff7aa8',
    hat: 'bow',
    eyes: 0,
    mouth: 0,
    pat: 0,
    out: 0,
    face: 0,
    aura: 0,
    companion: 'gloom',
    name: 'Mochi',
  };
}

const CAMERA_PRESETS_3D: CameraPreset3D[] = [
  'cozy',
  'close',
  'vista',
  'first_person',
  'third_forward',
  'third_backward',
];
const CAMERA_PRESET_LABELS = [
  'Adventure 3rd',
  'Action Shoulder',
  'Grand Panorama',
  '1st Person',
  '3rd Person (Forward)',
  '3rd Person (Backward)',
];

function computeViewportDpr(
  w: number,
  h: number,
  pixelRatio: number,
  isPhone: boolean,
  isTablet: boolean,
  lowQ: boolean,
  isSoftwareGl: boolean,
  gfxQuality = 0,
  isDiscreteGpu = false
): number {
  if (isSoftwareGl) return 1;
  const isUltra = !lowQ && !isPhone && !isTablet && (gfxQuality === 3 || (gfxQuality === 0 && isDiscreteGpu));
  const isSmooth = lowQ || gfxQuality === 1;
  const maxDeviceDpr = isSmooth ? 0.9 : isPhone ? 1.05 : isTablet ? 1.28 : isUltra ? 2.0 : 1.65;
  const rawDpr = Math.min(Math.max(1, pixelRatio || 1), maxDeviceDpr);
  const maxPixelBudget = isSmooth ? 560_000 : isPhone ? 640_000 : isTablet ? 900_000 : isUltra ? 4_100_000 : 1_450_000;
  const pixelCapDpr = Math.sqrt(maxPixelBudget / Math.max(1, w * h));
  const minDpr = isSmooth ? 0.72 : isPhone ? 0.72 : isTablet ? 0.8 : 1;
  return Math.max(minDpr, Math.min(rawDpr, pixelCapDpr));
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const renderer3DRef = useRef<WorldRenderer3D | null>(null);
  const camera3DStateRef = useRef({
    yaw: 0,
    pitch: 0,
    zoom: 1,
    pointerDown: false,
    dragging: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    didDrag: false,
    touchId: null as number | null,
    touchDownTime: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    lastManualYawMs: 0,
  });
  const lastJoystickEndMsRef = useRef(0);
  const suppressClickUntilRef = useRef(0);
  const [webglReady, setWebglReady] = useState(false);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const device = useDeviceProfile();
  const deviceRef = useRef(device);
  deviceRef.current = device;

  const tryLockLandscape = useCallback(async (allowFullscreen = false) => {
    if (typeof window === 'undefined') return;
    try {
      if (allowFullscreen && !document.fullscreenElement) {
        const rootEl = document.documentElement as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        };
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen().catch(() => {});
        } else if (rootEl.webkitRequestFullscreen) {
          rootEl.webkitRequestFullscreen();
        }
      }
      const scr = window.screen as Screen & {
        orientation?: ScreenOrientation & { lock?: (orientation: string) => Promise<void> };
        lockOrientation?: (orientation: string) => boolean;
        mozLockOrientation?: (orientation: string) => boolean;
        msLockOrientation?: (orientation: string) => boolean;
      };
      if (scr?.orientation?.lock) {
        await scr.orientation.lock('landscape').catch(() => {});
      } else if (scr?.lockOrientation) {
        scr.lockOrientation('landscape');
      } else if (scr?.mozLockOrientation) {
        scr.mozLockOrientation('landscape');
      } else if (scr?.msLockOrientation) {
        scr.msLockOrientation('landscape');
      }
    } catch {}
  }, []);

  useEffect(() => {
    void tryLockLandscape(false);
  }, [tryLockLandscape]);

  // Save Slot State (persisted across reloads)
  const [currentSlot, setCurrentSlot] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(LOCAL_STORAGE_ACTIVE_SLOT_KEY));
      if (saved === 1 || saved === 2 || saved === 3) return saved;
    } catch {}
    return 1;
  });
  const currentSlotRef = useRef(currentSlot);
  currentSlotRef.current = currentSlot;
  const [, setSaveSlotRevision] = useState(0);
  const initialDkRef = useRef<Uint8Array | null>(null);
  const baseHomeSpawnRef = useRef<{ x: number; y: number }>({
    x: WORLD_ANCHORS.towns.mochiHamlet.tx * T + T / 2,
    y: (WORLD_ANCHORS.towns.mochiHamlet.ty + 2) * T + T / 2,
  });
  const applySaveSnapshotRef = useRef<(data: any) => void>(() => {});

  // Game UI States
  const [gameState, setGameState] = useState<'title' | 'creating' | 'playing'>('title');
  const [activeModal, setActiveModal] = useState<
    'none' | 'dialog' | 'journal' | 'wardrobe' | 'pause' | 'bottles' | 'gazette' | 'fishing' | 'map' | 'songweaver' | 'cottage' | 'teleport' | 'market' | 'telescope' | 'mirror'
  >('none');
  const [mirrorKind, setMirrorKind] = useState<MirrorSurfaceKind>('atelier_full');
  const [activeMarketTown, setActiveMarketTown] = useState<string>('Willowbrook');
  const [marketInitialTab, setMarketInitialTab] = useState<'market' | 'board'>('market');
  const [townProsperity, setTownProsperity] = useState<Record<string, number>>({});
  const townProsperityRef = useRef(townProsperity);
  townProsperityRef.current = townProsperity;
  const [completedTownRequests, setCompletedTownRequests] = useState<string[]>([]);
  const completedTownRequestsRef = useRef(completedTownRequests);
  completedTownRequestsRef.current = completedTownRequests;
  const [nearbyTownAction, setNearbyTownAction] = useState<{
    kind: 'market' | 'board' | 'bench' | 'bistro' | 'well' | 'fountain' | 'signpost' | 'flower_cart' | 'lantern' | 'stand_up';
    townName: string;
    label: string;
    icon: string;
    shortLabel?: string;
    dk?: number;
    tx?: number;
    ty?: number;
  } | null>(null);
  const nearbyTownActionRef = useRef(nearbyTownAction);
  nearbyTownActionRef.current = nearbyTownAction;
  const nearbyTownWorldTargetRef = useRef<{ x: number; y: number } | null>(null);
  const townInteractFnRef = useRef<() => void>(() => {});
  const wellCooldownsRef = useRef<Record<string, number>>({});
  const outdoorPoseEnteredAtRef = useRef<number>(0);
  const [activeCutscene, setActiveCutscene] = useState<CutsceneSlide[] | null>(null);
  const [activeCutsceneKey, setActiveCutsceneKey] = useState<string | null>(null);
  const [questRevision, setQuestRevision] = useState(0);
  const [pauseInitialTab, setPauseInitialTab] = useState<'menu' | 'progress' | 'settings' | 'cloud' | 'help'>('menu');
  const [journalInitialTab, setJournalInitialTab] = useState<
    'quests' | 'chapters' | 'reveille' | 'achievements' | 'diary' | 'harmonies' | 'theater'
  >('quests');
  const [selectedSpellIdx, setSelectedSpellIdx] = useState(0);

  // Last cast spell for combination harmonies & always-fresh cast ref for keyboard listeners
  const lastCastSpellRef = useRef<{ id: string; time: number } | null>(null);
  const spellComboRef = useRef<{ streak: number; lastTime: number }>({ streak: 0, lastTime: -99 });
  const [spellComboStreak, setSpellComboStreak] = useState(0);
  const lastSpellCastRef = useRef<{ time: number; color: string }>({ time: -99, color: '#ffd23f' });
  const castSpellFnRef = useRef<(idx: number) => void>(() => {});
  const portalInteractFnRef = useRef<() => void>(() => {});
  const finishCutsceneFnRef = useRef<() => void>(() => {});
  const cutsceneQueueRef = useRef<string[]>([]);
  const pendingCharCreatorAfterIntroRef = useRef<boolean>(false);
  const moveTargetStallRef = useRef<{ timer: number; lastX: number; lastY: number }>({
    timer: 0,
    lastX: 0,
    lastY: 0,
  });

  // Cottage & Hamlet State
  const [cottageState, setCottageState] = useState<CottageState>(createDefaultCottageState);
  const cottageStateRef = useRef(cottageState);
  cottageStateRef.current = cottageState;

  const [hamletResidents, setHamletResidents] = useState<HamletResident[]>(createDefaultHamletResidents);
  const hamletResidentsRef = useRef(hamletResidents);
  hamletResidentsRef.current = hamletResidents;

  // Player State
  const [playerLook, setPlayerLook] = useState<PlayerLook>(createDefaultPlayerLook);
  const playerLookRef = useRef<PlayerLook>(playerLook);
  playerLookRef.current = playerLook;
  const activeModalRef = useRef(activeModal);
  activeModalRef.current = activeModal;
  const activeCutsceneRef = useRef(activeCutscene);
  activeCutsceneRef.current = activeCutscene;
  const activeCutsceneKeyRef = useRef(activeCutsceneKey);
  activeCutsceneKeyRef.current = activeCutsceneKey;
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [playerPos, setPlayerPos] = useState<{
    x: number;
    y: number;
    sky: boolean;
    dive: boolean;
    swim: boolean;
    sailing?: boolean;
    canSail?: boolean;
    flying?: boolean;
    glowdeep: boolean;
    moonroad: boolean;
    house: boolean;
    houseFloorY: number;
  }>({
    x: 0,
    y: 0,
    sky: false,
    dive: false,
    swim: false,
    sailing: false,
    canSail: false,
    flying: false,
    glowdeep: false,
    moonroad: false,
    house: false,
    houseFloorY: 0,
  });
  const [activeHouseInteractable, setActiveHouseInteractable] = useState<HouseInteractable | null>(null);
  const [houseNearbyItems, setHouseNearbyItems] = useState<HouseInteractable[]>([]);
  const [nearbyCarryItem, setNearbyCarryItem] = useState<HouseCarryItemDef | null>(null);
  const [activeHouseInspect, setActiveHouseInspect] = useState<HouseInspectEntry | null>(null);
  const activeHouseInspectRef = useRef<HouseInspectEntry | null>(null);
  const [housePose, setHousePose] = useState<HousePoseState | null>(null);
  const [housePanelMode, setHousePanelMode] = useState<'none' | 'telescope' | 'kitchen' | 'bookshelf'>('none');
  const [housePanelIndex, setHousePanelIndex] = useState<number>(0);
  const pendingHouseTargetRef = useRef<{
    action: HouseInteractionAction;
    x: number;
    y: number;
    radius: number;
    floorY?: number;
  } | null>(null);
  const houseWaypointsRef = useRef<{ x: number; y: number }[]>([]);
  const housePoseEnteredAtRef = useRef<number>(0);
  const is3DActiveRef = useRef(true);
  const [stamina, setStamina] = useState(100);
  const [air, setAir] = useState(100);
  const [mana, setMana] = useState(100);
  const [coins, setCoins] = useState(0);
  const [totalCoins, setTotalCoins] = useState(0);
  const [currentChapter, setCurrentChapter] = useState(1);
  const [lullabyDone, setLullabyDone] = useState(false);
  const [skyStoryDone, setSkyStoryDone] = useState(false);
  const [skyArrived, setSkyArrived] = useState(false);
  const [visitedGlowdeep, setVisitedGlowdeep] = useState(false);
  const [visitedMoonRoad, setVisitedMoonRoad] = useState(false);
  const [activeWinxTransform, setActiveWinxTransform] = useState<{
    action: 'ground_fly' | 'to_sky' | 'spell_sky';
    label: string;
  } | null>(null);
  const winxTransformStateRef = useRef<{ phase: WinxPhase; progress: number } | null>(null);
  const winxSpellFinishRef = useRef<(() => void) | null>(null);
  const [activeMerfolkTransform, setActiveMerfolkTransform] = useState<boolean>(false);
  const merfolkTransformStateRef = useRef<{ phase: MerfolkPhase; progress: number } | null>(null);
  const coinsRef = useRef(coins);
  coinsRef.current = coins;
  const totalCoinsRef = useRef(totalCoins);
  totalCoinsRef.current = totalCoins;
  const currentChapterRef = useRef(currentChapter);
  currentChapterRef.current = currentChapter;
  const lullabyDoneRef = useRef(lullabyDone);
  lullabyDoneRef.current = lullabyDone;
  const skyStoryDoneRef = useRef(skyStoryDone);
  skyStoryDoneRef.current = skyStoryDone;
  const skyArrivedRef = useRef(skyArrived);
  skyArrivedRef.current = skyArrived;
  const visitedGlowdeepRef = useRef(visitedGlowdeep);
  visitedGlowdeepRef.current = visitedGlowdeep;
  const visitedMoonRoadRef = useRef(visitedMoonRoad);
  visitedMoonRoadRef.current = visitedMoonRoad;

  // Upgrades & Progress
  const [upgrades, setUpgrades] = useState<Record<string, number>>({});
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);
  const [unlockedCutscenes, setUnlockedCutscenes] = useState<string[]>([]);
  const [loreEntries, setLoreEntries] = useState<LoreEntry[]>([]);
  const [fishLog, setFishLog] = useState<Record<string, number>>({});
  const upgradesRef = useRef(upgrades);
  upgradesRef.current = upgrades;
  const unlockedAchievementsRef = useRef(unlockedAchievements);
  unlockedAchievementsRef.current = unlockedAchievements;
  const unlockedCutscenesRef = useRef(unlockedCutscenes);
  unlockedCutscenesRef.current = unlockedCutscenes;
  const loreEntriesRef = useRef(loreEntries);
  loreEntriesRef.current = loreEntries;
  const fishLogRef = useRef(fishLog);
  fishLogRef.current = fishLog;
  const triggeredHarmoniesRef = useRef<Set<string>>(new Set());

  const [gazetteLibrary, setGazetteLibrary] = useState<GazetteLibraryItem[]>(() => loadGazetteLibrary());
  const [hasNewGazette, setHasNewGazette] = useState<boolean>(() => {
    const lastSeen = getLastSeenGazetteSlot();
    return lastSeen === null || lastSeen < getCurrentEditionSlot();
  });
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (activeModalRef.current === 'gazette') return;
      const lastSeen = getLastSeenGazetteSlot();
      const unread = lastSeen === null || lastSeen < getCurrentEditionSlot();
      setHasNewGazette((prev) => (prev === unread ? prev : unread));
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);
  const [currentBiomeName, setCurrentBiomeName] = useState('Sunny Meadow');
  const [activeNpc, setActiveNpc] = useState<NPC | null>(null);
  const activeNpcRef = useRef<NPC | null>(null);
  activeNpcRef.current = activeNpc;

  // Stable function refs & HUD/minimap diff caches
  const dashFnRef = useRef<() => void>(() => {});
  const jumpFnRef = useRef<() => void>(() => {});
  const diveFnRef = useRef<() => void>(() => {});
  const sailFnRef = useRef<() => void>(() => {});
  const flightActionFnRef = useRef<(action: 'ground_fly' | 'land' | 'to_sky' | 'to_ground') => void>(() => {});
  const [flightMenuToggle, setFlightMenuToggle] = useState(0);
  const touchJumpHeldRef = useRef(false);
  const touchDescendHeldRef = useRef(false);
  const turnPuffCooldownRef = useRef(0);
  const canFishFnRef = useRef<() => boolean>(() => false);
  const startFishingFnRef = useRef<() => void>(() => {});
  const cycleMusicFnRef = useRef<() => void>(() => {});
  const cycleCameraFnRef = useRef<() => void>(() => {});
  const saveGameFnRef = useRef<(showNotification?: boolean) => void>(() => {});
  const evalStoryFnRef = useRef<() => void>(() => {});
  const checkAchFnRef = useRef<() => void>(() => {});
  const houseActionFnRef = useRef<(action: HouseInteractionAction) => void>(() => {});
  const standUpHouseFnRef = useRef<() => void>(() => {});
  const pickUpCarryFnRef = useRef<(id: string) => void>(() => {});
  const placeCarryFnRef = useRef<() => void>(() => {});
  const useCarryFnRef = useRef<() => void>(() => {});
  const returnCarryFnRef = useRef<() => void>(() => {});
  const openHouseInspectFnRef = useRef<(id: string) => void>(() => {});
  const closeHouseInspectFnRef = useRef<() => void>(() => {});
  const stepHouseInspectFnRef = useRef<(dir: -1 | 1) => void>(() => {});
  const hudSyncRef = useRef({
    st: 100,
    o2: 100,
    mp: 100,
    biome: 'Sunny Meadow',
    npc: null as NPC | null,
    houseItemId: null as string | null,
    houseNearbyKey: '',
    houseCarryId: null as string | null,
    townActionKey: '',
    pxQuant: -999,
    pyQuant: -999,
    layerKey: '',
    wayfinderSig: '',
    lastWayfinderMs: 0,
    lastBarSyncMs: 0,
    lastPosSyncMs: 0,
    lastMinimapMs: 0,
    lastModalDrawMs: 0,
    lastTitle3DMs: 0,
  });
  const [wayfinderHud, setWayfinderHud] = useState<{
    label: string;
    icon: string;
    distanceM: number;
    relBearingRad: number;
  } | null>(null);
  const [pinnedQuestTarget, setPinnedQuestTarget] = useState<WayfinderPinTarget | null>(null);
  const pinnedQuestTargetRef = useRef<WayfinderPinTarget | null>(null);
  pinnedQuestTargetRef.current = pinnedQuestTarget;
  const [storyFocusOn, setStoryFocusOn] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mochi_meadows_story_guide_v1');
      if (saved === '0') return false;
      return true;
    } catch {
      return true;
    }
  });
  const storyFocusOnRef = useRef<boolean>(storyFocusOn);
  storyFocusOnRef.current = storyFocusOn;
  const syncState3DRef = useRef<World3DSyncState | null>(null);
  const aquariumFishCacheRef = useRef<{
    fishLog: Record<string, number>;
    starter: string[];
    list: string[];
  } | null>(null);
  const activeFishingSpotRef = useRef<{
    ledgeTx: number;
    ledgeTz: number;
    waterTx: number;
    waterTz: number;
    facingYaw: number;
    spotLabel: string;
    isGlowdeep: boolean;
  } | null>(null);
  const fishingLiveStateRef = useRef<FishingLiveState>({
    mode: 'idle',
    reelProgress: 0,
  });
  const minimapCacheRef = useRef<{ layer: string; season: SeasonId; canvas: HTMLCanvasElement } | null>(null);

  // Settings
  const [settings, setSettings] = useState<{
    vol: number;
    low: number;
    night: number;
    auto: number;
    hints: number;
    camPreset: number;
    inputMode: number;
    gfxQuality?: number;
    bloom?: number;
    touchSmoothing?: number;
  }>({
    vol: 0.8,
    low: 0,
    night: 1,
    auto: 1,
    hints: 1,
    camPreset: 0,
    inputMode: 0,
    gfxQuality: 0,
    bloom: 1,
    touchSmoothing: 1,
  });
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const inputModePref = settings.inputMode ?? 0;
  const resolvedUseTouchUI =
    inputModePref === 1 ? true : inputModePref === 2 ? false : device.useTouchUI;
  const resolvedShowKeyboardHints =
    inputModePref === 2 ? true : inputModePref === 1 ? false : device.showKeyboardHints;
  const showKeyboardHintsRef = useRef(resolvedShowKeyboardHints);
  showKeyboardHintsRef.current = resolvedShowKeyboardHints;

  // Track & Music
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [milestoneQueue, setMilestoneQueue] = useState<
    { id: string; kind: 'chapter' | 'achievement' | 'verse'; icon: string; eyebrow: string; title: string; subtitle: string }[]
  >([]);
  useEffect(() => {
    if (milestoneQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      setMilestoneQueue((prev) => prev.slice(1));
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [milestoneQueue]);

  // Automatic Periodic Seasons & Weather (progresses even when no user is playing)
  const initialSeasonState = getScheduledSeasonState(Date.now());
  const [currentSeason, setCurrentSeason] = useState<SeasonId>(initialSeasonState.season);
  const currentSeasonRef = useRef<SeasonId>(initialSeasonState.season);
  currentSeasonRef.current = currentSeason;
  const [seasonRemainingSec, setSeasonRemainingSec] = useState<number>(initialSeasonState.remainingSeconds);

  // Weather System
  const weatherRef = useRef<WeatherSystem>(new WeatherSystem());
  const [currentWeather, setCurrentWeather] = useState<WeatherConfig>(weatherRef.current.currentWeather);
  const [weatherRemainingSec, setWeatherRemainingSec] = useState<number>(
    Math.max(1, Math.ceil(weatherRef.current.weatherTimer))
  );

  // References to game world data
  const worldRef = useRef<{
    B: Uint8Array;
    DK: Uint8Array;
    UD: Uint8Array;
    TW: Uint8Array;
    SB: Uint8Array;
    SD: Uint8Array;
    stars: StarGem[];
    pearls: Pearl[];
    feathers: Feather[];
    rings: Ring[];
    glowSpores: RealmCollectible[];
    moonNotes: RealmCollectible[];
    glowdeepPortal?: { x: number; y: number; open: boolean };
    moonGatePortal?: { x: number; y: number; open: boolean };
    playerHomePortal?: { x: number; y: number; doorX: number; doorY: number };
    fish: FishAmbient[];
    towns: Town[];
    npcs: NPC[];
    hollows: HollowCreature[];
    quests: Quest[];
    questItems: QuestItem[];
    particles: Particle[];
    iceMap: Map<number, number>;
    lilyMap: Map<number, number>;
    hotSprings: { x: number; y: number; expires: number }[];
    dkRevision: number;
    echoTargets3D: { x: number; y: number; kind: 'echo' | 'diary' }[];
    blooms: BloomEffect[];
    magicRings: MagicRing[];
    spellProjectiles: SpellProjectile[];
    exploredMask: Uint8Array;
    starSenseTimer: number;
    moonPullTimer: number;
    warmthTimer: number;
    tideTimer: number;
    echoTimer: number;
    dreamwalkTimer: number;
    dawnTimer: number;
    frostShieldTimer: number;
    bloomStepTimer: number;
    hugTimer: number;
    frostGlowTimer: number;
    thermalGlideTimer: number;
    echoMagnetTimer: number;
    echoMagnetTick: number;
    bloomStepCooldown: number;
    marketSpeedTimer: number;
    marketDiveTimer: number;
    marketWarmthTimer: number;
    marketLuckTimer: number;
    shakenTiles: Set<number>;
    discoveredEchoIds: Set<string>;
    discoveredDiaryPages: Set<number>;
    dawnChimesCount: number;
    worldPopups: { x: number; y: number; text: string; color: string; age: number; maxAge: number }[];
    dashGhosts: { x: number; y: number; face: number; alpha: number }[];
    footstepTimer: number;
    camera: { x: number; y: number; initialized: boolean };
    screenShake: ScreenShakeState;
    realmFlash: { alpha: number; color: string };
    magicCooldown: number;
    time: number;
    lastSaveTime: number;
    player: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      dx: number;
      dy: number;
      face: number;
      st: number;
      stExhausted: boolean;
      o2: number;
      mp: number;
      dash: number;
      cd: number;
      sky: boolean;
      dive: boolean;
      swim: boolean;
      sailing: boolean;
      isSprinting: boolean;
      isGliding: boolean;
      isWingFlapping: boolean;
      isDivingPose: boolean;
      isFlying: boolean;
      groundFlightEnabled: boolean;
      realmTransition: {
        kind: 'sky_ascend' | 'sky_descend' | 'dive_down' | 'dive_up';
        progress: number;
        duration: number;
        switched: boolean;
        startX: number;
        startY: number;
        startZ: number;
        startDx?: number;
        startDy?: number;
        targetX: number;
        targetY: number;
        trailTick: number;
        splashDone?: boolean;
        onLandTrigger?: () => void;
      } | null;
      z: number;
      vz: number;
      jumpCount: number;
      coyoteTimer: number;
      wasSwimming: boolean;
      glowdeep: boolean;
      moonroad: boolean;
      house: boolean;
      houseFloorY: number;
      housePose: HousePoseState | null;
      outdoorPose: {
        mode: 'sit' | 'warm';
        x: number;
        y: number;
        elevationY: number;
        facingYaw: number;
        exitX: number;
        exitY: number;
        label: string;
      } | null;
      isMoving: boolean;
      moveTarget: { x: number; y: number } | null;
    };
    houseLiveEffects: HouseLiveEffects;
    companionPos: { x: number; y: number };
    keys: Set<string>;
    touchJoystick: { active: boolean; startX: number; startY: number; curX: number; curY: number; smoothX: number; smoothY: number };
    season?: SeasonId;
  }>({
    B: new Uint8Array(N * N),
    DK: new Uint8Array(N * N),
    UD: new Uint8Array(N * N),
    TW: new Uint8Array(N * N),
    SB: new Uint8Array(N * N),
    SD: new Uint8Array(N * N),
    stars: [],
    pearls: [],
    feathers: [],
    rings: [],
    glowSpores: [],
    moonNotes: [],
    fish: [],
    towns: [],
    npcs: [],
    hollows: [],
    quests: [],
    questItems: [],
    particles: [],
    iceMap: new Map(),
    lilyMap: new Map(),
    hotSprings: [],
    dkRevision: 0,
    echoTargets3D: [],
    blooms: [],
    magicRings: [],
    spellProjectiles: [],
    exploredMask: new Uint8Array(N * N),
    starSenseTimer: 0,
    moonPullTimer: 0,
    warmthTimer: 0,
    tideTimer: 0,
    echoTimer: 0,
    dreamwalkTimer: 0,
    dawnTimer: 0,
    frostShieldTimer: 0,
    bloomStepTimer: 0,
    hugTimer: 0,
    frostGlowTimer: 0,
    thermalGlideTimer: 0,
    echoMagnetTimer: 0,
    echoMagnetTick: 0,
    bloomStepCooldown: 0,
    marketSpeedTimer: 0,
    marketDiveTimer: 0,
    marketWarmthTimer: 0,
    marketLuckTimer: 0,
    shakenTiles: new Set(),
    discoveredEchoIds: new Set(),
    discoveredDiaryPages: new Set(),
    dawnChimesCount: 0,
    worldPopups: [],
    dashGhosts: [],
    footstepTimer: 0,
    camera: { x: 0, y: 0, initialized: false },
    screenShake: createScreenShakeState(),
    realmFlash: { alpha: 0, color: '#ffffff' },
    magicCooldown: 0,
    time: 0,
    lastSaveTime: 0,
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      dx: 0,
      dy: 1,
      face: 1,
      st: 100,
      stExhausted: false,
      o2: 100,
      mp: 100,
      dash: 0,
      cd: 0,
      sky: false,
      dive: false,
      swim: false,
      sailing: false,
      isSprinting: false,
      isGliding: false,
      isWingFlapping: false,
      isDivingPose: false,
      isFlying: false,
      groundFlightEnabled: false,
      realmTransition: null,
      z: 0,
      vz: 0,
      jumpCount: 0,
      coyoteTimer: 0,
      wasSwimming: false,
      glowdeep: false,
      moonroad: false,
      house: false,
      houseFloorY: 0,
      housePose: null,
      outdoorPose: null,
      isMoving: false,
      moveTarget: null,
    },
    houseLiveEffects: {
      iceboxOpenUntil: 0,
      kettleSteamUntil: 0,
      ovenBakeUntil: 0,
      mirrorSplashUntil: 0,
      aquariumFeedUntil: 0,
      wateringCanUntil: 0,
      musicNotesUntil: 0,
      telescopeGazeUntil: 0,
      telescopeAzimuth: 38,
      telescopeAltitude: 32,
      mirrorAdmireUntil: 0,
      easelPaintUntil: 0,
      harpPlayUntil: 0,
      feastToastUntil: 0,
      wardrobeOpenUntil: 0,
      chinaOpenUntil: 0,
      pantryBounceUntil: 0,
      globeSpinUntil: 0,
      orrerySpinUntil: 0,
      birdbathRippleUntil: 0,
      clockChimeUntil: 0,
      fireplacePokeUntil: 0,
      scrollCraftUntil: 0,
      matchaSipUntil: 0,
      easelStrokeCount: 0,
    },
    companionPos: { x: 0, y: 0 },
    keys: new Set(),
    touchJoystick: { active: false, startX: 0, startY: 0, curX: 0, curY: 0, smoothX: 0, smoothY: 0 },
  });

  const skyPatrolsRef = useRef<
    Map<
      string,
      {
        anchorTx: number;
        anchorTy: number;
        points: [number, number][];
        speed: number;
        idx: number;
        wait: number;
      }
    >
  >(new Map());

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 2500);
  }, []);

  const enqueueMilestone = useCallback(
    (item: { id: string; kind: 'chapter' | 'achievement' | 'verse'; icon: string; eyebrow: string; title: string; subtitle: string }) => {
      setMilestoneQueue((prev) => (prev.some((m) => m.id === item.id) ? prev : [...prev, item].slice(-6)));
    },
    []
  );

  const spawnWorldPopup = useCallback(
    (x: number, y: number, text: string, color: string = '#fff7d6', maxAge: number = 1.05) => {
      const popups = worldRef.current.worldPopups;
      popups.push({ x, y, text, color, age: 0, maxAge });
      if (popups.length > 24) popups.shift();
    },
    []
  );

  const triggerRealmFlash = useCallback((color: string = '#ffffff', alpha: number = 0.36) => {
    worldRef.current.realmFlash = { color, alpha };
  }, []);

  const triggerCameraShake = useCallback((intensity: number = 4, duration: number = 0.28, freq: number = 24) => {
    triggerScreenShake(worldRef.current.screenShake, intensity, duration, freq);
  }, []);

  const snapCamera = useCallback(() => {
    const W = worldRef.current;
    W.camera.x = W.player.x;
    W.camera.y = W.player.y;
    W.camera.initialized = true;
    renderer3DRef.current?.snapCameraNextFrame();
  }, []);

  const alignCameraForPreset = useCallback((prevIdx: number, nextIdx: number) => {
    const prevPreset = CAMERA_PRESETS_3D[prevIdx] ?? 'cozy';
    const nextPreset = CAMERA_PRESETS_3D[nextIdx] ?? 'cozy';
    const isNextPerspective =
      nextPreset === 'first_person' || nextPreset === 'third_forward' || nextPreset === 'third_backward';
    const wasPrevPerspective =
      prevPreset === 'first_person' || prevPreset === 'third_forward' || prevPreset === 'third_backward';

    if (isNextPerspective) {
      if (!wasPrevPerspective) {
        const W = worldRef.current;
        const spot = activeModalRef.current === 'fishing' ? activeFishingSpotRef.current : null;
        const faceYaw = spot
          ? spot.facingYaw
          : Math.hypot(W.player.dx, W.player.dy) > 0.01
          ? Math.atan2(W.player.dx, W.player.dy)
          : 0;
        camera3DStateRef.current.yaw = faceYaw + Math.PI;
      }
      camera3DStateRef.current.pitch = 0;
      camera3DStateRef.current.zoom = 1;
      camera3DStateRef.current.lastManualYawMs = 0;
    } else {
      camera3DStateRef.current.yaw = 0;
      camera3DStateRef.current.pitch = 0;
      camera3DStateRef.current.zoom = 1;
      camera3DStateRef.current.lastManualYawMs = 0;
    }
  }, []);

  const selectCameraPreset = useCallback((nextIdx: number) => {
    const safeIdx = Math.max(0, Math.min(CAMERA_PRESETS_3D.length - 1, nextIdx));
    setSettings((prev) => {
      const prevIdx = prev.camPreset ?? 0;
      alignCameraForPreset(prevIdx, safeIdx);
      const updated = { ...prev, camPreset: safeIdx };
      try {
        localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      showToast(`🎥 Camera: ${CAMERA_PRESET_LABELS[safeIdx]}`);
      return updated;
    });
  }, [alignCameraForPreset, showToast]);

  const cycleCameraPreset = useCallback(() => {
    setSettings((prev) => {
      const prevIdx = prev.camPreset ?? 0;
      const nextIdx = (prevIdx + 1) % CAMERA_PRESETS_3D.length;
      alignCameraForPreset(prevIdx, nextIdx);
      const updated = { ...prev, camPreset: nextIdx };
      try {
        localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      showToast(`🎥 Camera: ${CAMERA_PRESET_LABELS[nextIdx]}`);
      return updated;
    });
  }, [alignCameraForPreset, showToast]);
  cycleCameraFnRef.current = cycleCameraPreset;

  // Listen to Weather System changes (works in gameplay, title screen & UI theme sync)
  useEffect(() => {
    weatherRef.current.onWeatherChanged = (newWeather) => {
      setCurrentWeather(newWeather);
      setWeatherRemainingSec(Math.max(1, Math.ceil(weatherRef.current.weatherTimer)));
      document.documentElement.dataset.weather = newWeather.id;
      const wSys = weatherRef.current;
      audio.setEnvironment({
        weatherId: wSys.currentWeather.id,
        targetWeatherId: wSys.isTransitioning ? wSys.targetWeather.id : wSys.currentWeather.id,
        transitionProgress: wSys.isTransitioning ? wSys.transitionProgress : 0,
        seasonId: currentSeasonRef.current,
      });
      if (gameStateRef.current === 'playing') {
        showToast(newWeather.ambientMessage);
      }

      // Trigger unique NPC reaction bubbles & behavior shift on the player's active layer
      const npcs = worldRef.current.npcs;
      const activePlayer = worldRef.current.player;
      npcs.forEach((npc) => {
        if (!isNpcOnPlayerLayer(npc, activePlayer)) return;
        if (!npc.tree) {
          npc.say = getNPCWeatherChatter(npc, newWeather.id);
          npc.sayT = 6.0;
          npc.wt = 0; // Immediately re-evaluate movement behavior
        }
      });
    };
  }, [showToast]);

  // Continuous World Almanac Clock (advances Seasons & Weather even when no user is playing)
  useEffect(() => {
    let lastTickMs = Date.now();

    const syncNaturalCycles = () => {
      const now = Date.now();
      const elapsedSec = Math.max(0, (now - lastTickMs) / 1000);
      lastTickMs = now;

      // 1. Periodic Season Rollover (12m per season — ~5x longer than weather spells)
      const schedSeason = getScheduledSeasonState(now);
      if (schedSeason.season !== currentSeasonRef.current) {
        currentSeasonRef.current = schedSeason.season;
        setCurrentSeason(schedSeason.season);
        minimapCacheRef.current = null;
        worldRef.current.season = schedSeason.season;
        document.documentElement.dataset.season = schedSeason.season;
        const theme = SEASON_THEMES[schedSeason.season];
        if (gameStateRef.current === 'playing') {
          showToast(`${theme.icon} ${theme.name} has arrived! ${theme.subtitle} — ${theme.badgeText}`);
        }
      }

      // 2. Advance Weather automatically when idle, on Title Screen, or returning from background sleep
      if (gameStateRef.current !== 'playing' || document.hidden || elapsedSec > 3) {
        weatherRef.current.advanceClock(elapsedSec);
      }

      // 3. Keep Ambient Audio Engine synchronized with Weather, Crossfade Progress & Season
      const wSys = weatherRef.current;
      audio.setEnvironment({
        weatherId: wSys.currentWeather.id,
        targetWeatherId: wSys.isTransitioning ? wSys.targetWeather.id : wSys.currentWeather.id,
        transitionProgress: wSys.isTransitioning ? wSys.transitionProgress : 0,
        seasonId: schedSeason.season,
      });

      // 4. Keep modal countdowns fresh while Pause/Settings Almanac is open
      if (activeModalRef.current === 'pause') {
        setSeasonRemainingSec(schedSeason.remainingSeconds);
        setWeatherRemainingSec(Math.max(1, Math.ceil(weatherRef.current.weatherTimer)));
      }
    };

    syncNaturalCycles();
    const timer = window.setInterval(syncNaturalCycles, 1000);
    const handleResume = () => syncNaturalCycles();
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, [showToast]);

  // Automatic Offline Parity & Sync Manager
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      syncAllOfflineQueues().catch(() => {});
    }

    const handleOnline = async () => {
      warmOfflineBundle().catch(() => {});
      try {
        const { bottlesSynced, savesSynced } = await syncAllOfflineQueues();
        const total = bottlesSynced + savesSynced;
        if (gameStateRef.current === 'playing') {
          if (total > 0) {
            showToast(`☀️ Back Online — Synced ${total} offline update${total === 1 ? '' : 's'} to Cloud!`);
          } else {
            showToast('☀️ Back Online — Cloud Vault & Sky Bottles connected!');
          }
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const handleOffline = () => {
      if (gameStateRef.current === 'playing') {
        showToast('🌙 Offline Mode — Full archipelago, music & saves ready!');
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast]);

  // Initialize World Generation
  useEffect(() => {
    const W = worldRef.current;
    const SOL = [0, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 1];

    const dec = (b: number, h: number) => {
      switch (b) {
        case 3:
          return h < 0.06 ? 1 : h < 0.16 ? 9 : 0;
        case 4:
          return h < 0.30 ? 2 : h < 0.37 ? 3 : h < 0.42 ? 1 : 0;
        case 5:
          return h < 0.22 ? 4 : h < 0.42 ? 1 : h < 0.50 ? 9 : 0;
        case 6:
          return h < 0.06 ? 5 : h < 0.10 ? 6 : 0;
        case 7:
          return h < 0.16 ? 7 : h < 0.20 ? 6 : 0;
        case 8:
          return h < 0.26 ? 6 : h < 0.31 ? 7 : 0;
        case 2:
          return h < 0.04 ? 8 : 0;
        // Dedicated outer archipelago biome scatter (9..20)
        case 9: // Honeycomb Hills
          return h < 0.10 ? 1 : h < 0.28 ? 9 : h < 0.33 ? 2 : 0;
        case 10: // Wildflower Terraces
          return h < 0.08 ? 4 : h < 0.30 ? 9 : h < 0.38 ? 1 : 0;
        case 11: // Tidepool Lagoon
          return h < 0.08 ? 8 : h < 0.14 ? 1 : h < 0.18 ? 6 : 0;
        case 12: // Coral Shallows
          return h < 0.11 ? 8 : h < 0.15 ? 6 : h < 0.20 ? 9 : 0;
        case 13: // Hot Spring Terraces
          return h < 0.12 ? 6 : h < 0.16 ? 1 : 0;
        case 14: // Cinder Cradle
          return h < 0.22 ? 6 : h < 0.26 ? 5 : 0;
        case 15: // Lily Marsh
          return h < 0.12 ? 3 : h < 0.22 ? 1 : h < 0.30 ? 2 : 0;
        case 16: // Mirror Fens
          return h < 0.14 ? 3 : h < 0.26 ? 2 : h < 0.32 ? 1 : 0;
        case 17: // Crystal Ice Caves
          return h < 0.16 ? 7 : h < 0.24 ? 6 : 0;
        case 18: // Bellwood Floor
          return h < 0.28 ? 2 : h < 0.38 ? 3 : h < 0.44 ? 1 : 0;
        case 19: // Chime Canopy
          return h < 0.24 ? 2 : h < 0.34 ? 4 : h < 0.40 ? 9 : 0;
        case 20: // Dawn Spire
          return h < 0.12 ? 4 : h < 0.28 ? 9 : h < 0.34 ? 6 : 0;
      }
      return 0;
    };

    // Helper: raise an organic archipelago island bulge around (cx, cy)
    const islandBulge = (
      x: number,
      y: number,
      cx: number,
      cy: number,
      r: number,
      noiseVal: number
    ) => {
      const dist = Math.hypot(x - cx, y - cy);
      const effR = r * (0.86 + 0.28 * noiseVal);
      if (dist >= effR) return -1;
      const tNorm = 1 - dist / effR;
      return 0.36 + tNorm * 0.44 + (noiseVal - 0.5) * 0.14;
    };

    // 1. Surface Archipelago Generation (Balanced Central Lantern Isle + 10 Vast Outer Biome Islands across 600x600)
    const isl = WORLD_ANCHORS.islands;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        // Primary Central Continent (Lantern Isle — balanced so outer ocean & islands flourish equally)
        const dx = (x - isl.lanternIsle.tx) / 146;
        const dy = (y - isl.lanternIsle.ty) / 146;
        const d = Math.hypot(dx, dy);
        const shapeN = fbm(x * 0.017, y * 0.017, 1);
        let e = shapeN * 1.04 - Math.pow(d, 2.05) * 0.72 + 0.18;

        // Guarantee heart of Lantern Isle (Lantern Tree + Mochi Hamlet) is lush walkable meadow
        const distCenter = Math.hypot(x - isl.lanternIsle.tx, y - isl.lanternIsle.ty);
        if (distCenter < 34) {
          e = Math.max(e, 0.56);
        }

        const t = fbm(x * 0.015, y * 0.015, 2) * 0.5 + (y / N) * 0.5;
        const m = fbm(x * 0.024, y * 0.024, 3);
        const z = fbm(x * 0.036, y * 0.036, 4);

        let b = 3;
        if (e < 0.3) b = 0;
        else if (e < 0.37) b = 1;
        else if (e < 0.415) b = 2;
        else if (e > 0.80) b = 8;
        else if (t < 0.37) b = 7;
        else if (t > 0.59 && m < 0.52) b = 6;
        else if (m > 0.54) b = 4;
        else if (z > 0.58) b = 5;

        // Scenic Lantern Isle freshwater ponds (Mirror Pond & Meadow Brook Lagoon, anchored to Lantern Isle)
        const pondWarp = (vn(x * 0.12, y * 0.12, 29) - 0.5) * 2.2;
        const p1x = isl.lanternIsle.tx - 48;
        const p1y = isl.lanternIsle.ty - 38;
        const p2x = isl.lanternIsle.tx + 48;
        const p2y = isl.lanternIsle.ty + 36;
        if (b >= 3 && (Math.hypot(x - p1x, y - p1y) < 7.6 + pondWarp || Math.hypot(x - p2x, y - p2y) < 6.8 + pondWarp)) {
          b = 1;
        }

        // Outer Named Archipelago Islands — each expanded to full-scale biome territory (r = 42..52)
        const edgeN = vn(x * 0.075, y * 0.075, 17);
        const subN = fbm(x * 0.042, y * 0.042, 31);

        // Island 2: Honeycomb Hills (NW) — Biomes 9 (Honeycomb Hills) & 10 (Wildflower Terraces)
        const hHoney = islandBulge(x, y, isl.honeycombHills.tx, isl.honeycombHills.ty, 52.0, edgeN);
        if (hHoney > 0) {
          const distH = Math.hypot(x - isl.honeycombHills.tx, y - isl.honeycombHills.ty);
          b = distH > 42.5 ? 2 : distH < 24.0 + (subN - 0.5) * 10.0 ? 9 : 10;
        }

        // Island 3: Tidepool Atoll (SW Main Cay + Starfish Shallows Cay) — Biomes 11 (Tidepool Lagoon) & 12 (Coral Shallows)
        const hAtollA = islandBulge(x, y, isl.tidepoolAtoll.tx, isl.tidepoolAtoll.ty, 44.0, edgeN);
        const hAtollB = islandBulge(x, y, isl.starfishCay.tx, isl.starfishCay.ty, 34.0, edgeN);
        if (hAtollA > 0 || hAtollB > 0) {
          const dA = Math.hypot(x - isl.tidepoolAtoll.tx, y - isl.tidepoolAtoll.ty);
          const dB = Math.hypot(x - isl.starfishCay.tx, y - isl.starfishCay.ty);
          if (hAtollA >= hAtollB) {
            b = dA > 35.5 ? 2 : dA < 17.5 + (subN - 0.5) * 7.0 ? 11 : subN > 0.44 ? 12 : 3;
          } else {
            b = dB > 27.0 ? 2 : dB < 14.0 ? 12 : 11;
          }
          // Guaranteed lush dry headland right at Tidepool Haven
          if (Math.hypot(x - WORLD_ANCHORS.towns.tidepoolHaven.tx, y - WORLD_ANCHORS.towns.tidepoolHaven.ty) < 12.5) {
            b = 3;
          }
        }

        // Island 4: Cinder Cradle (South) — Biomes 13 (Hot Spring Terraces) & 14 (Cinder Cradle)
        const hCinder = islandBulge(x, y, isl.cinderCradle.tx, isl.cinderCradle.ty, 48.0, edgeN);
        if (hCinder > 0) {
          const dC = Math.hypot(x - isl.cinderCradle.tx, y - isl.cinderCradle.ty);
          b = dC > 39.5 ? 2 : (dC < 23.0 + (subN - 0.5) * 8.0 && y < isl.cinderCradle.ty + 6) || subN > 0.62 ? 14 : 13;
        }

        // Island 5: Mirror Fens (SE) — Biomes 15 (Lily Marsh) & 16 (Mirror Fens)
        const hFens = islandBulge(x, y, isl.mirrorFens.tx, isl.mirrorFens.ty, 48.0, edgeN);
        if (hFens > 0) {
          const dF = Math.hypot(x - isl.mirrorFens.tx, y - isl.mirrorFens.ty);
          b = dF > 39.5 ? 2 : dF < 23.0 + (subN - 0.5) * 9.0 ? 16 : 15;
        }

        // Island 6: Aurora Reach (NE) — Biomes 17 (Crystal Ice Caves), 7 (Frosty Tundra) & 8 (Peaks)
        const hAurora = islandBulge(x, y, isl.auroraReach.tx, isl.auroraReach.ty, 50.0, edgeN);
        if (hAurora > 0) {
          const dAu = Math.hypot(x - isl.auroraReach.tx, y - isl.auroraReach.ty);
          b =
            dAu > 41.0
              ? 2
              : dAu < 15.0 && y < isl.auroraReach.ty - 6
              ? 8
              : dAu < 27.0 + (subN - 0.5) * 10.0
              ? 17
              : 7;
        }

        // Island 7: Chime Canopy (North) — Biomes 18 (Bellwood Floor) & 19 (Chime Canopy)
        const hChime = islandBulge(x, y, isl.chimeCanopy.tx, isl.chimeCanopy.ty, 48.0, edgeN);
        if (hChime > 0) {
          const dCh = Math.hypot(x - isl.chimeCanopy.tx, y - isl.chimeCanopy.ty);
          b = dCh > 39.5 ? 2 : dCh < 24.5 + (subN - 0.5) * 9.0 ? 19 : 18;
        }

        // Island 8: Dawn Spire (East) — Biomes 20 (Dawn Spire) & 5 (Blossom Grove)
        const hDawn = islandBulge(x, y, isl.dawnSpire.tx, isl.dawnSpire.ty, 46.0, edgeN);
        if (hDawn > 0) {
          const dDa = Math.hypot(x - isl.dawnSpire.tx, y - isl.dawnSpire.ty);
          b = dDa > 37.5 ? 2 : dDa < 24.5 + (subN - 0.5) * 8.0 ? 20 : 5;
        }

        // Island 9: Sapphire Bluff (Far West) — Biomes 12 (Coral Shallows), 3 (Meadow) & 8 (Peaks)
        const hSapphire = islandBulge(x, y, isl.sapphireBluff.tx, isl.sapphireBluff.ty, 44.0, edgeN);
        if (hSapphire > 0) {
          const dSa = Math.hypot(x - isl.sapphireBluff.tx, y - isl.sapphireBluff.ty);
          b =
            dSa > 35.5
              ? 2
              : dSa < 13.0 && y < isl.sapphireBluff.ty - 5
              ? 8
              : dSa > 25.0 && subN > 0.48
              ? 12
              : 3;
        }

        // Island 10: Maple Mist Isle (NW Strait) — Biomes 5 (Maple/Blossom Grove) & 18 (Bellwood Floor)
        const hMaple = islandBulge(x, y, isl.mapleMist.tx, isl.mapleMist.ty, 42.0, edgeN);
        if (hMaple > 0) {
          const dMa = Math.hypot(x - isl.mapleMist.tx, y - isl.mapleMist.ty);
          b = dMa > 34.0 ? 2 : z > 0.44 ? 5 : 18;
        }

        // Island 11: Starfall Shoals (Far SE Atoll) — Biomes 20 (Dawn Spire Crest), 11 (Tidepool Lagoon) & 6 (Dunes)
        const hStarfall = islandBulge(x, y, isl.starfallShoals.tx, isl.starfallShoals.ty, 44.0, edgeN);
        if (hStarfall > 0) {
          const dSt = Math.hypot(x - isl.starfallShoals.tx, y - isl.starfallShoals.ty);
          b = dSt > 35.0 ? 2 : dSt < 18.0 ? 20 : subN > 0.5 ? 11 : 6;
        }

        // Preserve key Undersea Reef landmark basins & outer quadrant sanctuaries as open ocean water
        const rfA = WORLD_ANCHORS.reef;
        if (Math.hypot(x - rfA.atollSunkenRuins.tx, y - rfA.atollSunkenRuins.ty) < 6.8) {
          b = 1;
        }
        if (Math.hypot(x - rfA.coralConcertHall.tx, y - rfA.coralConcertHall.ty) < 10.0) {
          b = 0;
        }
        if (Math.hypot(x - rfA.starlitKelpTrench.tx, y - rfA.starlitKelpTrench.ty) < 10.0) {
          b = 0;
        }
        if (Math.hypot(x - rfA.driftwoodDiveLagoon.tx, y - rfA.driftwoodDiveLagoon.ty) < 5.5) {
          b = 1;
        }
        if (Math.hypot(x - rfA.sunkenPearlGrotto.tx, y - rfA.sunkenPearlGrotto.ty) < 8.0) {
          b = 1;
        }
        if (
          Math.hypot(x - rfA.auroraCoralTrench.tx, y - rfA.auroraCoralTrench.ty) < 12.0 ||
          Math.hypot(x - rfA.northernWhaleSanctuary.tx, y - rfA.northernWhaleSanctuary.ty) < 11.0 ||
          Math.hypot(x - rfA.westernAbyssalGarden.tx, y - rfA.westernAbyssalGarden.ty) < 12.0 ||
          Math.hypot(x - rfA.easternShipwreckCove.tx, y - rfA.easternShipwreckCove.ty) < 11.0 ||
          Math.hypot(x - rfA.cinderThermalVents.tx, y - rfA.cinderThermalVents.ty) < 12.0 ||
          Math.hypot(x - rfA.starfallSunkenPlaza.tx, y - rfA.starfallSunkenPlaza.ty) < 12.0 ||
          Math.hypot(x - rfA.abyssalGlassArch.tx, y - rfA.abyssalGlassArch.ty) < 11.0
        ) {
          b = 0;
        }

        W.B[y * N + x] = b;
        W.DK[y * N + x] = dec(b, hash(x, y, 9));

        if (b >= 2 && !W.DK[y * N + x] && hash(x, y, 5) < 0.0032) {
          W.stars.push({ x: x * T + T / 2, y: y * T + T / 2, got: 0 });
        }
      }
    }

    // 2. Underwater Layer
    const fishColors = ['#ff9f43', '#ffd23f', '#ff7aa8', '#7de0ff', '#b69cff'];
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        const i = y * N + x;
        const b = W.B[i];
        const h = hash(x, y, 21);
        if (b >= 2) {
          W.UD[i] =
            h < 0.085
              ? 1
              : h < 0.165
              ? 2
              : h < 0.195
              ? 3
              : h < 0.22
              ? 4
              : h < 0.232
              ? 7
              : 0;
        } else {
          W.UD[i] = b
            ? h < 0.1
              ? 1
              : h < 0.18
              ? 2
              : h < 0.21
              ? 3
              : h < 0.24
              ? 4
              : 0
            : h < 0.07
            ? 2
            : h < 0.13
            ? 1
            : h < 0.15
            ? 4
            : h < 0.17
            ? 3
            : 0;
        }

        if (!W.UD[i] && hash(x, y, 6) < (b ? 0.0052 : 0.0042)) {
          W.pearls.push({ x: x * T + T / 2, y: y * T + T / 2, got: 0 });
        }

        if (hash(x, y, 7) < (b >= 2 ? 0.0038 : 0.0044)) {
          W.fish.push({
            hx: x * T + T / 2,
            hy: y * T + T / 2,
            s: 0.6 + hash(x, y, 8),
            ph: hash(x, y, 12) * 6.3,
            R: 14 + hash(x, y, 13) * 14,
            c: fishColors[(hash(x, y, 14) * 5) | 0],
          });
        }
      }
    }

    // Clear center plaza & frame Undersea Landmarks
    const frameReefSite = (cx: number, cy: number, radius: number, ringKind: number, altKind: number) => {
      for (let dy = -radius - 1; dy <= radius + 1; dy++) {
        for (let dx = -radius - 1; dx <= radius + 1; dx++) {
          const px = cx + dx;
          const py = cy + dy;
          if (px < 2 || py < 2 || px >= N - 2 || py >= N - 2) continue;
          const dist = Math.hypot(dx, dy);
          const idx = py * N + px;
          if (dist < 2.2) {
            W.UD[idx] = 0;
          } else if (dist >= radius - 0.6 && dist <= radius + 0.6 && (dx + dy) % 2 === 0) {
            W.UD[idx] = Math.abs(dx) === Math.abs(dy) ? altKind : ringKind;
          }
        }
      }
    };
    frameReefSite(WORLD_ANCHORS.reef.coralConcertHall.tx, WORLD_ANCHORS.reef.coralConcertHall.ty, 3.6, 2, 7);
    frameReefSite(WORLD_ANCHORS.reef.starlitKelpTrench.tx, WORLD_ANCHORS.reef.starlitKelpTrench.ty, 3.8, 1, 7);
    frameReefSite(WORLD_ANCHORS.reef.atollSunkenRuins.tx, WORLD_ANCHORS.reef.atollSunkenRuins.ty, 2.8, 3, 4);
    frameReefSite(WORLD_ANCHORS.reef.driftwoodDiveLagoon.tx, WORLD_ANCHORS.reef.driftwoodDiveLagoon.ty, 2.5, 4, 7);
    frameReefSite(WORLD_ANCHORS.reef.sunkenPearlGrotto.tx, WORLD_ANCHORS.reef.sunkenPearlGrotto.ty, 3.8, 3, 7);
    frameReefSite(WORLD_ANCHORS.reef.auroraCoralTrench.tx, WORLD_ANCHORS.reef.auroraCoralTrench.ty, 4.4, 2, 7);
    frameReefSite(WORLD_ANCHORS.reef.northernWhaleSanctuary.tx, WORLD_ANCHORS.reef.northernWhaleSanctuary.ty, 3.8, 1, 7);
    frameReefSite(WORLD_ANCHORS.reef.westernAbyssalGarden.tx, WORLD_ANCHORS.reef.westernAbyssalGarden.ty, 4.4, 3, 7);
    frameReefSite(WORLD_ANCHORS.reef.easternShipwreckCove.tx, WORLD_ANCHORS.reef.easternShipwreckCove.ty, 3.8, 4, 7);
    frameReefSite(WORLD_ANCHORS.reef.cinderThermalVents.tx, WORLD_ANCHORS.reef.cinderThermalVents.ty, 4.2, 2, 7);
    frameReefSite(WORLD_ANCHORS.reef.starfallSunkenPlaza.tx, WORLD_ANCHORS.reef.starfallSunkenPlaza.ty, 4.4, 3, 7);
    frameReefSite(WORLD_ANCHORS.reef.abyssalGlassArch.tx, WORLD_ANCHORS.reef.abyssalGlassArch.ty, 3.8, 1, 7);
    frameReefSite(WORLD_ANCHORS.reef.heartReefVault.tx, WORLD_ANCHORS.reef.heartReefVault.ty, 4.4, 2, 7);

    // Dense themed tropical fish schools circling every Reef landmark so every sea destination feels alive
    const seedReefSchool = (cx: number, cy: number, palette: string[], count = 5) => {
      for (let f = 0; f < count; f++) {
        const ang = (f / count) * Math.PI * 2 + hash(cx, cy + f, 29);
        const rad = 2.6 + hash(cx + f, cy, 30) * 4.4;
        const fx = Math.max(4, Math.min(N - 5, Math.round(cx + Math.cos(ang) * rad)));
        const fy = Math.max(4, Math.min(N - 5, Math.round(cy + Math.sin(ang) * rad)));
        if (W.B[fy * N + fx] < 2) {
          W.fish.push({
            hx: fx * T + T / 2,
            hy: fy * T + T / 2,
            s: 0.78 + hash(fx, fy, 31) * 0.65,
            ph: hash(fx, fy, 32) * 6.28,
            R: 16 + hash(fx, fy, 33) * 18,
            c: palette[f % palette.length],
          });
        }
      }
    };
    seedReefSchool(WORLD_ANCHORS.reef.coralConcertHall.tx, WORLD_ANCHORS.reef.coralConcertHall.ty, ['#ff7aa8', '#ffd23f', '#ff9f43'], 6);
    seedReefSchool(WORLD_ANCHORS.reef.starlitKelpTrench.tx, WORLD_ANCHORS.reef.starlitKelpTrench.ty, ['#64f5c1', '#7de0ff', '#ffd23f'], 5);
    seedReefSchool(WORLD_ANCHORS.reef.atollSunkenRuins.tx, WORLD_ANCHORS.reef.atollSunkenRuins.ty, ['#ffd23f', '#a8f7ff', '#ff9f43'], 5);
    seedReefSchool(WORLD_ANCHORS.reef.sunkenPearlGrotto.tx, WORLD_ANCHORS.reef.sunkenPearlGrotto.ty, ['#a8f7ff', '#ffb8d9', '#fff4cc'], 5);
    seedReefSchool(WORLD_ANCHORS.reef.auroraCoralTrench.tx, WORLD_ANCHORS.reef.auroraCoralTrench.ty, ['#2fe6b5', '#7de0ff', '#b69cff'], 5);
    seedReefSchool(WORLD_ANCHORS.reef.northernWhaleSanctuary.tx, WORLD_ANCHORS.reef.northernWhaleSanctuary.ty, ['#7ee8fa', '#b69cff', '#ffd23f'], 6);
    seedReefSchool(WORLD_ANCHORS.reef.westernAbyssalGarden.tx, WORLD_ANCHORS.reef.westernAbyssalGarden.ty, ['#6ef2ff', '#7de0ff', '#ff7aa8'], 5);
    seedReefSchool(WORLD_ANCHORS.reef.easternShipwreckCove.tx, WORLD_ANCHORS.reef.easternShipwreckCove.ty, ['#ffd23f', '#ff9f43', '#7de0ff'], 6);
    seedReefSchool(WORLD_ANCHORS.reef.cinderThermalVents.tx, WORLD_ANCHORS.reef.cinderThermalVents.ty, ['#ff8e42', '#ffd23f', '#ff7aa8'], 5);
    seedReefSchool(WORLD_ANCHORS.reef.starfallSunkenPlaza.tx, WORLD_ANCHORS.reef.starfallSunkenPlaza.ty, ['#ff9ebb', '#ffd23f', '#b69cff'], 6);
    seedReefSchool(WORLD_ANCHORS.reef.abyssalGlassArch.tx, WORLD_ANCHORS.reef.abyssalGlassArch.ty, ['#b4f0ff', '#64f5c1', '#7de0ff'], 5);

    // 3. Towns Generation (Every settlement from TOWNS_DATA_MM2 anchored to its map coordinates)
    const house = (a: Uint8Array, x: number, y: number, c: number, f: number) => {
      for (let dx = 0; dx < 3; dx++) {
        for (let dy = -1; dy < 1; dy++) {
          a[(y + dy) * N + x + dx] = f;
        }
      }
      a[y * N + x] = c;
    };

    // Full 4x3 solid footprint for surface town cottages (matches scaled 3D cottage plinth cleanly with zero overhang)
    const surfaceCottage = (a: Uint8Array, x: number, y: number) => {
      for (let dx = 0; dx < 4; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const tx = x + dx;
          const ty = y + dy;
          if (tx > 1 && ty > 1 && tx < N - 2 && ty < N - 2) {
            a[ty * N + tx] = 16;
          }
        }
      }
      if (x > 1 && y > 1 && x < N - 2 && y < N - 2) {
        a[y * N + x] = 10;
      }
    };

    const regOK = (cx: number, cy: number, f: (v: number) => boolean) => {
      for (let y = cy - 7; y <= cy + 7; y++) {
        for (let x = cx - 9; x <= cx + 9; x++) {
          if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2 || !f(W.B[y * N + x])) return false;
        }
      }
      return true;
    };

    const AT = WORLD_ANCHORS.towns;
    const townConfigs: {
      nm: string;
      bi: number;
      arch: TownArchStyle;
      ax: number;
      ay: number;
      wt: number;
      island: string;
      monument?: boolean;
    }[] = [
      { nm: 'Willowbrook', bi: 3, arch: 'meadow', ax: AT.willowbrook.tx, ay: AT.willowbrook.ty, wt: 0, island: 'Lantern Isle' },
      { nm: 'Mossgate', bi: 4, arch: 'meadow', ax: AT.mossgate.tx, ay: AT.mossgate.ty, wt: 0, island: 'Lantern Isle' },
      { nm: 'Oasis Rest', bi: 6, arch: 'desert', ax: AT.oasisRest.tx, ay: AT.oasisRest.ty, wt: 0, island: 'Lantern Isle' },
      { nm: 'Frostholm', bi: 7, arch: 'nordic', ax: AT.frostholm.tx, ay: AT.frostholm.ty, wt: 0, island: 'Lantern Isle' },
      { nm: 'Pebble Peaks', bi: 8, arch: 'observatory', ax: AT.pebblePeaks.tx, ay: AT.pebblePeaks.ty, wt: 0, island: 'Lantern Isle' },
      { nm: 'Driftwood Dock', bi: 2, arch: 'coastal', ax: AT.driftwoodDock.tx, ay: AT.driftwoodDock.ty, wt: 1, island: 'Lantern Isle' },
      { nm: 'Petal Hollow', bi: 5, arch: 'blossom', ax: AT.petalHollow.tx, ay: AT.petalHollow.ty, wt: 0, island: 'Lantern Isle' },
      { nm: 'Bramblebridge', bi: 3, arch: 'meadow', ax: AT.bramblebridge.tx, ay: AT.bramblebridge.ty, wt: 0, island: 'Lantern Isle', monument: true },
      { nm: 'Honeycomb Village', bi: 5, arch: 'apiary', ax: AT.honeycombVillage.tx, ay: AT.honeycombVillage.ty, wt: 0, island: 'Honeycomb Hills' },
      { nm: 'Wildflower Mill', bi: 3, arch: 'apiary', ax: AT.wildflowerMill.tx, ay: AT.wildflowerMill.ty, wt: 0, island: 'Honeycomb Hills', monument: true },
      { nm: 'Tidepool Haven', bi: 3, arch: 'coastal', ax: AT.tidepoolHaven.tx, ay: AT.tidepoolHaven.ty, wt: 1, island: 'Tidepool Atoll', monument: true },
      { nm: 'Starfish Shallows', bi: 2, arch: 'coastal', ax: AT.starfishShallows.tx, ay: AT.starfishShallows.ty, wt: 1, island: 'Tidepool Atoll' },
      { nm: 'Cinder Spas', bi: 6, arch: 'volcanic', ax: AT.cinderSpas.tx, ay: AT.cinderSpas.ty, wt: 0, island: 'Cinder Cradle', monument: true },
      { nm: 'Lily Pavilion', bi: 4, arch: 'blossom', ax: AT.lilyPavilion.tx, ay: AT.lilyPavilion.ty, wt: 0, island: 'Mirror Fens', monument: true },
      { nm: 'Aurora Station', bi: 7, arch: 'nordic', ax: AT.auroraStation.tx, ay: AT.auroraStation.ty, wt: 0, island: 'Aurora Reach', monument: true },
      { nm: 'Bellwood Treetops', bi: 4, arch: 'blossom', ax: AT.bellwoodTreetops.tx, ay: AT.bellwoodTreetops.ty, wt: 0, island: 'Chime Canopy', monument: true },
      { nm: 'Dawn Spire Summit', bi: 3, arch: 'blossom', ax: AT.dawnSpireSummit.tx, ay: AT.dawnSpireSummit.ty, wt: 0, island: 'Dawn Spire', monument: true },
      { nm: 'Sapphire Haven', bi: 2, arch: 'coastal', ax: AT.sapphireHaven.tx, ay: AT.sapphireHaven.ty, wt: 1, island: 'Sapphire Bluff', monument: true },
      { nm: 'Maple Crossing', bi: 5, arch: 'blossom', ax: AT.mapleCrossing.tx, ay: AT.mapleCrossing.ty, wt: 1, island: 'Maple Mist Isle', monument: true },
      { nm: 'Starfall Observatory', bi: 6, arch: 'observatory', ax: AT.starfallObservatory.tx, ay: AT.starfallObservatory.ty, wt: 1, island: 'Starfall Shoals', monument: true },
    ];

    townConfigs.forEach(({ nm, bi, arch, ax, ay, wt, island, monument }) => {
      let bestX = ax;
      let bestY = ay;
      let bestScore = 1e9;

      for (let y = Math.max(11, ay - 22); y <= Math.min(N - 11, ay + 22); y++) {
        for (let x = Math.max(14, ax - 22); x <= Math.min(N - 14, ax + 22); x++) {
          if (W.towns.some((t) => Math.hypot(t.x - x, t.y - y) < 20)) continue;
          if (Math.hypot(x - AT.lanternTree.tx, y - AT.lanternTree.ty) < 16) continue;
          const bHere = W.B[y * N + x];
          if (bHere < 2) continue;
          if (!regOK(x, y, (v) => v >= 2)) continue;
          if (wt) {
            let hasWater = false;
            for (let dy = -14; dy <= 14 && !hasWater; dy += 2) {
              for (let dx = -14; dx <= 14; dx += 2) {
                const wx = x + dx;
                const wy = y + dy;
                if (wx >= 0 && wy >= 0 && wx < N && wy < N && W.B[wy * N + wx] < 2) {
                  hasWater = true;
                  break;
                }
              }
            }
            if (!hasWater) continue;
          }
          const biomePenalty = bHere === bi ? 0 : 6;
          const score = Math.hypot(x - ax, y - ay) + biomePenalty;
          if (score < bestScore) {
            bestScore = score;
            bestX = x;
            bestY = y;
          }
        }
      }

      // Expansive 25x19 walkable settlement terrace with rounded park edges, grand 3-tile avenues,
      // open central piazza, and neighborhood garden lanes
      const dryBiome = bi >= 2 ? bi : 3;
      for (let j = bestY - 10; j <= bestY + 10; j++) {
        for (let i = bestX - 13; i <= bestX + 13; i++) {
          if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue;
          const dx = i - bestX;
          const dy = j - bestY;
          const ovalDist = (dx * dx) / (13.2 * 13.2) + (dy * dy) / (10.2 * 10.2);
          if (ovalDist > 1.04) continue;
          const idx = j * N + i;
          // Preserve distant waterfront coves beyond dy >= 7 on coastal towns, keep inland/plaza & all cottage lots dry
          const keepCoastalWater = wt === 1 && dy >= 7 && Math.abs(dx) > 3 && W.B[idx] < 2;
          if (!keepCoastalWater && W.B[idx] < 2) {
            W.B[idx] = dryBiome;
          }
          if (W.B[idx] < 2) continue;
          W.DK[idx] = 0;

          const inCentralPiazza = Math.hypot(dx, dy) <= 5.2;
          const onGrandNS = Math.abs(dx) <= 1 && Math.abs(dy) <= 10;
          const onGrandEW = Math.abs(dy) <= 1 && Math.abs(dx) <= 12;
          const onNorthLane = dy === -6 && Math.abs(dx) <= 10;
          const onWestEastLoop = Math.abs(dx) === 6 && dy >= -6 && dy <= 6;
          const onCottageStoops =
            ((dx >= -10 && dx <= -7) || (dx >= 7 && dx <= 10)) && (Math.abs(dy) === 2 || Math.abs(dy) === 6);
          const onNorthCottageWalks =
            ((dx >= -7 && dx <= -4) || (dx >= 4 && dx <= 7)) && dy === -6;

          W.TW[idx] =
            inCentralPiazza || onGrandNS || onGrandEW || onNorthLane || onWestEastLoop || onCottageStoops || onNorthCottageWalks
              ? 2
              : 1;
        }
      }

      W.towns.push({
        n: nm,
        x: bestX,
        y: bestY,
        w: 0,
        vis: nm === 'Willowbrook' ? 1 : 0,
        island,
        bi,
        arch,
        prosperity: 1,
      });

      // 6 Spacious Residential Cottages framed with garden walks (4x3 colliders cleanly centered on 3D plinths)
      const cottageLots: [number, number][] = [
        [-10, -4], // West-Mid Manor (faces South onto West Avenue)
        [7, -4],   // East-Mid Manor (faces South onto East Avenue)
        [-10, 4],  // South-West Cottage (faces North onto West Avenue)
        [7, 4],    // South-East Cottage (faces North onto East Avenue)
        [-7, -8],  // North-West Manor (faces South onto North Street Loop)
        [4, -8],   // North-East Manor (faces South onto North Street Loop)
      ];
      cottageLots.forEach(([a, b]) => surfaceCottage(W.DK, bestX + a, bestY + b));

      // Logically zoned Piazza, Market Quarter, Bistro Café Terrace & Promenade Lighting (zero walkway pinch!)
      const treeDk = arch === 'blossom' || arch === 'apiary' ? 4 : 2;
      const streetProps: [number, number, number][] = [
        [0, 0, 14],      // Grand Central Fountain / Waystone (radius 1..3 completely clear!)
        [0, -8, 19],     // North Avenue Festival Gate Arch (walkable)
        [0, 8, 19],      // South Avenue Festival Gate Arch (walkable)
        [-11, 0, 19],    // West Avenue Festival Gate Arch (walkable)
        [11, 0, 19],     // East Avenue Festival Gate Arch (walkable)
        [-5, -4, 17],    // North-West Market Stall
        [5, -4, 17],     // North-East Market Stall
        [-3, 7, 23],     // Interactive Town Noticeboard beside South Gate
        [3, 7, 12],      // Town Waypost Sign beside South Gate
        [-3, -2, 11],    // Piazza Bench NW
        [3, -2, 11],     // Piazza Bench NE
        [-3, 2, 11],     // Piazza Bench SW
        [3, 2, 11],      // Piazza Bench SE
        [-2, -6, 13],    // North Promenade Lantern W
        [2, -6, 13],     // North Promenade Lantern E
        [-2, 6, 13],     // South Promenade Lantern W
        [2, 6, 13],      // South Promenade Lantern E
        [-6, -2, 13],    // West Promenade Lantern N
        [6, -2, 13],     // East Promenade Lantern N
        [-11, -8, treeDk], // NW Pocket Park Tree
        [11, -8, treeDk],  // NE Pocket Park Tree
        [-11, 8, treeDk],  // SW Pocket Park Tree
        [11, 8, treeDk],   // SE Pocket Park Tree
        [-3, -9, treeDk],  // North Gate Framing Tree W
        [3, -9, treeDk],   // North Gate Framing Tree E
        [-11, -2, 9],    // Cottage Garden Wildflowers (non-solid)
        [11, -2, 9],
        [-11, 2, 9],
        [11, 2, 9],
        [-8, -6, 9],
        [8, -6, 9],
      ];
      if (wt) {
        // Coastal Promenade: Waterfront Pier Clusters, Flower Cart & Waterside Café
        streetProps.push([-5, 4, 20], [5, 4, 21], [-5, 7, 22], [5, 7, 22], [5, -6, 20]);
      } else if (arch === 'volcanic') {
        streetProps.push([5, 3, 18], [-5, 3, 21], [-5, 6, 11], [5, 6, 11], [-2, -9, 13], [2, -9, 13]);
      } else if (arch === 'observatory') {
        streetProps.push([5, 3, 18], [-5, 3, 21], [3, 5, 21], [-5, 6, 11], [-2, -9, 13], [2, -9, 13]);
      } else if (arch === 'apiary') {
        streetProps.push([-5, 3, 20], [5, 3, 21], [-4, 6, 20], [4, 6, 21], [-5, -6, 20]);
      } else if (arch === 'blossom') {
        streetProps.push([-5, 3, 20], [5, 3, 21], [-4, 6, 11], [4, 6, 20], [5, -6, 11]);
      } else {
        streetProps.push([5, 3, 18], [-5, 3, 21], [-4, 6, 20], [4, 6, 21]);
        if (monument) {
          streetProps.push([-2, -9, 13], [2, -9, 13]);
        } else {
          streetProps.push([-5, 7, 11], [5, 7, 11]);
        }
      }
      streetProps.forEach(([a, b, t]) => {
        const sx = bestX + a;
        const sy = bestY + b;
        if (sx > 1 && sy > 1 && sx < N - 1 && sy < N - 1 && W.B[sy * N + sx] >= 2 && W.DK[sy * N + sx] === 0) {
          W.DK[sy * N + sx] = t;
        }
      });
    });

    // Helper: carve winding cobblestone & verge roads between landmarks/settlements, clearing trees & adding wayside lamps/benches
    const carveCobbleRoad = (
      ax: number,
      ay: number,
      bx: number,
      by: number,
      bendAmount: number,
      roadVal: 1 | 2 = 1,
      trimMargin = 3,
      lampSpacing = 14
    ) => {
      const dx = bx - ax;
      const dy = by - ay;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) return;
      const steps = Math.max(8, Math.ceil(dist * 1.45));
      const nx = -dy / dist;
      const ny = dx / dist;
      for (let s = trimMargin; s <= steps - trimMargin; s++) {
        const tFrac = s / steps;
        const bend = Math.sin(tFrac * Math.PI) * bendAmount;
        const rx = Math.round(ax + dx * tFrac + nx * bend);
        const ry = Math.round(ay + dy * tFrac + ny * bend);
        for (let vy = -1; vy <= 2; vy++) {
          for (let vx = -1; vx <= 2; vx++) {
            const tx = rx + vx;
            const ty = ry + vy;
            if (tx < 2 || ty < 2 || tx >= N - 2 || ty >= N - 2) continue;
            const idx = ty * N + tx;
            if (W.B[idx] < 2) continue;
            const existingDk = W.DK[idx];
            if (existingDk >= 10) continue; // Never overwrite houses, lanterns, benches, or plaza props
            const isCoreRoad = vx >= 0 && vx <= 1 && vy >= 0 && vy <= 1;
            if (isCoreRoad) {
              if (W.TW[idx] < roadVal) W.TW[idx] = roadVal;
              if (existingDk > 0 && existingDk <= 9) W.DK[idx] = 0;
            } else {
              if (W.TW[idx] === 0) W.TW[idx] = 1;
              if (existingDk > 0 && existingDk <= 8) W.DK[idx] = 0;
            }
          }
        }
        // Occasional roadside wrought-iron street lamp (turns on at night) or usable oak bench
        if (lampSpacing > 0 && s > trimMargin + 2 && s < steps - trimMargin - 2 && s % lampSpacing === Math.floor(lampSpacing * 0.5)) {
          const isBench = s % (lampSpacing * 2) === Math.floor(lampSpacing * 0.5);
          const sideSign = Math.floor(s / lampSpacing) % 2 === 0 ? 1 : -1;
          const lx = Math.round(rx + nx * sideSign * 2.2);
          const ly = Math.round(ry + ny * sideSign * 2.2);
          if (lx > 2 && ly > 2 && lx < N - 2 && ly < N - 2) {
            const lIdx = ly * N + lx;
            if (W.B[lIdx] >= 2 && W.DK[lIdx] === 0 && W.TW[lIdx] < 2) {
              W.DK[lIdx] = isBench ? 11 : 13;
            }
          }
        }
      }
    };

    // Connect neighboring Lantern Isle settlements with gentle winding cobblestone roads
    const roadPairs: [string, string][] = [
      ['Willowbrook', 'Mossgate'],
      ['Willowbrook', 'Driftwood Dock'],
      ['Willowbrook', 'Petal Hollow'],
      ['Petal Hollow', 'Frostholm'],
      ['Frostholm', 'Pebble Peaks'],
      ['Willowbrook', 'Pebble Peaks'],
      ['Willowbrook', 'Bramblebridge'],
      ['Bramblebridge', 'Pebble Peaks'],
      ['Bramblebridge', 'Oasis Rest'],
      ['Pebble Peaks', 'Oasis Rest'],
    ];
    roadPairs.forEach(([fromName, toName], roadIdx) => {
      const a = W.towns.find((t) => t.n === fromName && t.w === 0);
      const b = W.towns.find((t) => t.n === toName && t.w === 0);
      if (!a || !b) return;
      carveCobbleRoad(a.x, a.y, b.x, b.y, roadIdx % 2 === 0 ? 2.8 : -2.8, 1, 3, 14);
    });

    // Underwater Reef Towns & Outer Ocean Bubble Dome Outposts (Layer 1)
    const AR = WORLD_ANCHORS.reef;
    const placeReefBubbleOutpost = (cx: number, cy: number, domeCount: 2 | 4 = 2) => {
      for (let j = cy - 5; j <= cy + 5; j++) {
        for (let i = cx - 7; i <= cx + 7; i++) {
          if (i > 1 && j > 1 && i < N - 2 && j < N - 2) {
            W.UD[j * N + i] = 0;
          }
        }
      }
      const domeOffsets: [number, number][] =
        domeCount === 4
          ? [[-6, -2], [3, -2], [-6, 3], [3, 3]]
          : [[-5, -2], [2, -2]];
      domeOffsets.forEach(([a, b]) => {
        house(W.UD, cx + a, cy + b, 5, 6);
      });
      [[-3, 0], [3, 0], [0, -4], [0, 4], [-3, -4], [3, 4]].forEach(([a, b]) => {
        const px = cx + a;
        const py = cy + b;
        if (px > 1 && py > 1 && px < N - 2 && py < N - 2 && W.UD[py * N + px] === 0) {
          W.UD[py * N + px] = 7;
        }
      });
    };

    W.towns.push({ n: 'Coral Concert Hall', x: AR.coralConcertHall.tx, y: AR.coralConcertHall.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Atoll Sunken Ruins', x: AR.atollSunkenRuins.tx, y: AR.atollSunkenRuins.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Starlit Kelp Trench', x: AR.starlitKelpTrench.tx, y: AR.starlitKelpTrench.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Sunken Pearl Grotto', x: AR.sunkenPearlGrotto.tx, y: AR.sunkenPearlGrotto.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Aurora Coral Trench', x: AR.auroraCoralTrench.tx, y: AR.auroraCoralTrench.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Northern Whale Sanctuary', x: AR.northernWhaleSanctuary.tx, y: AR.northernWhaleSanctuary.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Western Abyssal Garden', x: AR.westernAbyssalGarden.tx, y: AR.westernAbyssalGarden.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Eastern Shipwreck Cove', x: AR.easternShipwreckCove.tx, y: AR.easternShipwreckCove.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Cinder Thermal Vents', x: AR.cinderThermalVents.tx, y: AR.cinderThermalVents.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Starfall Sunken Plaza', x: AR.starfallSunkenPlaza.tx, y: AR.starfallSunkenPlaza.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Abyssal Glass Arch', x: AR.abyssalGlassArch.tx, y: AR.abyssalGlassArch.ty, w: 1, vis: 0, island: 'Sea' });
    W.towns.push({ n: 'Heart Reef Sanctuary', x: AR.heartReefVault.tx, y: AR.heartReefVault.ty, w: 1, vis: 0, island: 'Sea' });

    placeReefBubbleOutpost(AR.sunkenPearlGrotto.tx, AR.sunkenPearlGrotto.ty, 2);
    placeReefBubbleOutpost(AR.auroraCoralTrench.tx, AR.auroraCoralTrench.ty, 2);
    placeReefBubbleOutpost(AR.westernAbyssalGarden.tx, AR.westernAbyssalGarden.ty, 2);
    placeReefBubbleOutpost(AR.starfallSunkenPlaza.tx, AR.starfallSunkenPlaza.ty, 2);
    placeReefBubbleOutpost(AR.cinderThermalVents.tx, AR.cinderThermalVents.ty, 2);
    placeReefBubbleOutpost(AR.northernWhaleSanctuary.tx, AR.northernWhaleSanctuary.ty, 2);
    placeReefBubbleOutpost(AR.easternShipwreckCove.tx, AR.easternShipwreckCove.ty, 2);
    placeReefBubbleOutpost(AR.abyssalGlassArch.tx, AR.abyssalGlassArch.ty, 2);
    placeReefBubbleOutpost(AR.heartReefVault.tx, AR.heartReefVault.ty, 2);

    const reefCandidates: [number, number][] = [];
    for (let y = 12; y < N - 12; y += 2) {
      for (let x = 12; x < N - 12; x += 2) {
        if (
          W.B[y * N + x] < 2 &&
          regOK(x, y, (v) => v < 2) &&
          Math.hypot(x - AR.coralConcertHall.tx, y - AR.coralConcertHall.ty) > 24 &&
          Math.hypot(x - AR.starlitKelpTrench.tx, y - AR.starlitKelpTrench.ty) > 18 &&
          Math.hypot(x - AR.atollSunkenRuins.tx, y - AR.atollSunkenRuins.ty) > 22 &&
          Math.hypot(x - AR.driftwoodDiveLagoon.tx, y - AR.driftwoodDiveLagoon.ty) > 18 &&
          Math.hypot(x - AR.sunkenPearlGrotto.tx, y - AR.sunkenPearlGrotto.ty) > 20
        ) {
          reefCandidates.push([x, y]);
        }
      }
    }
    if (reefCandidates.length) {
      let [px, py] = reefCandidates[0];
      let pBest = 1e9;
      for (const [cx, cy] of reefCandidates) {
        const d = Math.hypot(cx - AR.pearlReef.tx, cy - AR.pearlReef.ty);
        if (d < pBest) {
          pBest = d;
          px = cx;
          py = cy;
        }
      }
      W.towns.push({ n: 'Pearl Reef', x: px, y: py, w: 1, vis: 0, island: 'Sea' });
      placeReefBubbleOutpost(px, py, 4);
      frameReefSite(px, py, 4.2, 3, 7);
      seedReefSchool(px, py, ['#fffaf0', '#ff94b8', '#a8f7ff'], 6);
    }

    // 4. Sky Kingdom Layer
    const AS = WORLD_ANCHORS.sky;
    const KX = AS.cirrusCastle.tx;
    const KY = AS.cirrusCastle.ty;
    const skyIslands: { x: number; y: number; r: number; m?: number }[] = [
      { x: AS.nimbusMarket.tx, y: AS.nimbusMarket.ty, r: 16, m: 1 }, // Nimbus Market cloud terrace
      { x: AS.sunriseUpdraftSpire.tx, y: AS.sunriseUpdraftSpire.ty, r: 14, m: 2 }, // Sunrise Updraft Spire eastern thermal island
      { x: AS.aetherGarden.tx, y: AS.aetherGarden.ty, r: 14, m: 1 }, // Aether Sky Garden western terrace
    ];
    for (let k = 0; k < 58; k++) {
      const x = 16 + hash(k, 1, 40) * (N - 32);
      const y = 16 + hash(k, 2, 40) * (N - 32);
      if (
        Math.hypot(x - KX, y - KY) > 58 &&
        Math.hypot(x - AS.nimbusMarket.tx, y - AS.nimbusMarket.ty) > 22 &&
        Math.hypot(x - AS.sunriseUpdraftSpire.tx, y - AS.sunriseUpdraftSpire.ty) > 20 &&
        Math.hypot(x - AS.aetherGarden.tx, y - AS.aetherGarden.ty) > 20
      ) {
        skyIslands.push({ x, y, r: 5 + hash(k, 3, 40) * 7.5 });
      }
    }

    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        const i = y * N + x;
        // Colossal royal Cirrus Sky Continent (wide elliptical plateau encompassing castle + 4 districts)
        const dRoyal = Math.hypot((x - KX) / 1.08, (y - KY) / 0.96);
        const noise = vn(x * 0.16, y * 0.16, 32);
        let t = 0;
        if (dRoyal < 46 * (0.86 + 0.22 * noise)) {
          t = dRoyal < 36 ? 2 : 1;
        } else {
          for (const s of skyIslands) {
            const ds = Math.hypot(x - s.x, y - s.y);
            if (ds < s.r * (0.7 + 0.6 * noise)) {
              const z = fbm(x * 0.08, y * 0.08, 33);
              if (s.m === 1) t = ds < 9.5 ? 2 : 1;
              else if (s.m === 2) t = ds < 7.5 ? 4 : ds < 10.5 ? 2 : 1;
              else t = z > 0.62 ? 4 : z > 0.4 ? 1 : 3;
              break;
            }
          }
        }
        W.SB[i] = t;
        const h = hash(x, y, 34);
        if (t === 1) W.SD[i] = h < 0.055 ? 1 : h < 0.10 ? 3 : 0;
        if (t === 4) W.SD[i] = h < 0.08 ? 2 : 0;

        if ((t && !W.SD[i] && hash(x, y, 35) < 0.008) || (!t && hash(x, y, 36) < 0.00055)) {
          W.feathers.push({ x: x * T + T / 2, y: y * T + T / 2, got: 0 });
        }
      }
    }

    // Clear central Sky plazas for outer Sky settlements & royal districts
    for (const [cx, cy, rad] of [
      [AS.nimbusMarket.tx, AS.nimbusMarket.ty, 5],
      [AS.sunriseUpdraftSpire.tx, AS.sunriseUpdraftSpire.ty, 4],
      [AS.aetherGarden.tx, AS.aetherGarden.ty, 5],
      [AS.sunbellPlaza.tx, AS.sunbellPlaza.ty, 10],
      [AS.cloudhavenQuarter.tx, AS.cloudhavenQuarter.ty, 10],
      [AS.starwingGarrison.tx, AS.starwingGarrison.ty, 10],
      [AS.celestialGardens.tx, AS.celestialGardens.ty, 10],
    ]) {
      for (let py = cy - rad; py <= cy + rad; py++) {
        for (let px = cx - rad; px <= cx + rad; px++) {
          if (px > 0 && py > 0 && px < N - 1 && py < N - 1) {
            W.SD[py * N + px] = 0;
          }
        }
      }
    }
    // Stamp colossal explorable Grand Cirrus Castle, royal avenues, district plazas & marble sky-bridges
    stampGrandCirrusCastleLayout(W.SB, W.SD, N);
    W.towns.push({ n: 'Nimbus Market', x: AS.nimbusMarket.tx, y: AS.nimbusMarket.ty, w: 2, vis: 0, island: 'Sky' });
    W.towns.push({ n: 'Cirrus Castle', x: KX, y: KY, w: 2, vis: 0, island: 'Sky' });
    W.towns.push({ n: 'Sunbell Plaza', x: AS.sunbellPlaza.tx, y: AS.sunbellPlaza.ty, w: 2, vis: 0, island: 'Sky' });
    W.towns.push({ n: 'Cloudhaven Quarter', x: AS.cloudhavenQuarter.tx, y: AS.cloudhavenQuarter.ty, w: 2, vis: 0, island: 'Sky' });
    W.towns.push({ n: 'Starwing Garrison', x: AS.starwingGarrison.tx, y: AS.starwingGarrison.ty, w: 2, vis: 0, island: 'Sky' });
    W.towns.push({ n: 'Celestial Gardens', x: AS.celestialGardens.tx, y: AS.celestialGardens.ty, w: 2, vis: 0, island: 'Sky' });
    W.towns.push({ n: 'Aether Sky Garden', x: AS.aetherGarden.tx, y: AS.aetherGarden.ty, w: 2, vis: 0, island: 'Sky' });
    const AG = WORLD_ANCHORS.glowdeep;
    W.towns.push({ n: 'Rooted Rest', x: AG.rootedRest.tx, y: AG.rootedRest.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Spore Grotto', x: AG.sporeGrotto.tx, y: AG.sporeGrotto.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Crystal Conservatory', x: AG.crystalConservatory.tx, y: AG.crystalConservatory.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Prism Ice Grotto', x: AG.prismIce.tx, y: AG.prismIce.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Magma Geode Vault', x: AG.magmaGeode.tx, y: AG.magmaGeode.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Deep Canal Basin', x: AG.deepCanalHub.tx, y: AG.deepCanalHub.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'SE Echo Cavern', x: AG.seEchoCavern.tx, y: AG.seEchoCavern.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Northern Root Vault', x: AG.northernRootVault.tx, y: AG.northernRootVault.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'North-West Spore Basin', x: AG.northWestSporeBasin.tx, y: AG.northWestSporeBasin.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'North-East Prism Sanctum', x: AG.northEastPrismSanctum.tx, y: AG.northEastPrismSanctum.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Western Cinder Well', x: AG.westernCinderWell.tx, y: AG.westernCinderWell.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Eastern Echo Spire', x: AG.easternEchoSpire.tx, y: AG.easternEchoSpire.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'SW Subterranean Bay', x: AG.southWestSubterraneanBay.tx, y: AG.southWestSubterraneanBay.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Ember Caldera Grotto', x: AG.southEastEmberCaldera.tx, y: AG.southEastEmberCaldera.ty, w: 3, vis: 0, island: 'Glowdeep' });
    W.towns.push({ n: 'Southern Deep Gorge', x: AG.southernDeepGorge.tx, y: AG.southernDeepGorge.ty, w: 3, vis: 0, island: 'Glowdeep' });
    const AM = WORLD_ANCHORS.moonroad;
    W.towns.push({ n: 'Moon’s Tea House', x: AM.teaHouse.tx, y: AM.teaHouse.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'Twin Stars Gazebo', x: AM.twinStars.tx, y: AM.twinStars.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'Shrine of the Unsung Verse', x: AM.unsungShrine.tx, y: AM.unsungShrine.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'Crescent Belvedere', x: AM.crescentBelvedere.tx, y: AM.crescentBelvedere.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'Zenith Observatory', x: AM.zenithAstralObservatory.tx, y: AM.zenithAstralObservatory.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'Twilight Bazaar', x: AM.twilightBazaar.tx, y: AM.twilightBazaar.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'Lullaby Bell Arch', x: AM.lullabyBellArch.tx, y: AM.lullabyBellArch.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'Edge of Silence', x: AM.edgeOfSilence.tx, y: AM.edgeOfSilence.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'South Stair Landing', x: AM.southStairLanding.tx, y: AM.southStairLanding.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'West Crescent Landing', x: AM.westCrescentLanding.tx, y: AM.westCrescentLanding.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'North-West Comet Bridge', x: AM.northWestCometBridge.tx, y: AM.northWestCometBridge.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'North-East Aurora Promenade', x: AM.northEastAuroraPromenade.tx, y: AM.northEastAuroraPromenade.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'Western Starlight Wharf', x: AM.westernStarlightWharf.tx, y: AM.westernStarlightWharf.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'South-West Lullaby Isle', x: AM.southWestLullabyIsle.tx, y: AM.southWestLullabyIsle.ty, w: 4, vis: 0, island: 'Moon Road' });
    W.towns.push({ n: 'South-East Starfall Pier', x: AM.southEastStarfallPier.tx, y: AM.southEastStarfallPier.ty, w: 4, vis: 0, island: 'Moon Road' });

    // Rainbow Speed Rings (24 across the expansive sky zenith)
    for (let k = 0; k < 24; k++) {
      const a = hash(k, 1, 97) * 6.28;
      const r = 10 + hash(k, 2, 97) * 105;
      W.rings.push({
        x: Math.max(8, Math.min(N - 8, KX + Math.cos(a) * r)) * T,
        y: Math.max(8, Math.min(N - 8, KY + Math.sin(a) * r)) * T,
        got: 0,
      });
    }

    // 5. Place Player's Bespoke Mochi House & Hamlet near canonical anchor, and spawn player right outside
    {
      let homeTx: number = AT.mochiHamlet.tx;
      let homeTy: number = AT.mochiHamlet.ty;
      let bestHomeDist = 1e9;

      for (let cy = AT.mochiHamlet.ty - 12; cy <= AT.mochiHamlet.ty + 12; cy++) {
        for (let cx = AT.mochiHamlet.tx - 12; cx <= AT.mochiHamlet.tx + 12; cx++) {
          let plotOk = true;
          for (let dy = -1; dy <= 2 && plotOk; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
              const idx = (cy + dy) * N + (cx + dx);
              if (W.B[idx] < 2 || W.B[idx] === 8 || W.TW[idx] !== 0 || W.DK[idx] >= 10) {
                plotOk = false;
                break;
              }
            }
          }
          if (plotOk) {
            const dist = Math.hypot(cx - AT.mochiHamlet.tx, cy - AT.mochiHamlet.ty);
            if (dist < bestHomeDist) {
              bestHomeDist = dist;
              homeTx = cx;
              homeTy = cy;
            }
          }
        }
      }

      // Clear spacious Mochi Hamlet meadow estate around plot so orchard trees & lanterns frame a welcoming yard
      for (let dy = -5; dy <= 8; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
          const hx = homeTx + dx;
          const hy = homeTy + dy;
          if (hx < 2 || hy < 2 || hx >= N - 2 || hy >= N - 2) continue;
          const idx = hy * N + hx;
          if (W.B[idx] < 2) W.B[idx] = 3;
          W.DK[idx] = 0;
          if (dx >= -7 && dx <= 7 && dy >= -4 && dy <= 7 && W.TW[idx] === 0) {
            W.TW[idx] = 1;
          }
        }
      }
      // Solid wall footprint matching hero home 3D footprint (rows -1..0, cols -2..2)
      for (let dy = -1; dy <= 0; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          W.DK[(homeTy + dy) * N + (homeTx + dx)] = 16;
        }
      }
      // Grand cobblestone forecourt, wrapping garden promenade & driveway leading south into the road network
      for (let dy = 1; dy <= 5; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          W.TW[(homeTy + dy) * N + (homeTx + dx)] = 2;
        }
      }
      for (let dy = 5; dy <= 8; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          W.TW[(homeTy + dy) * N + (homeTx + dx)] = 2;
        }
      }
      // Flanking gate lanterns, front garden benches, fruit/blossom orchard perimeter & wildflowers
      const placeHomesteadProp = (dx: number, dy: number, dkKind: number) => {
        const px = homeTx + dx;
        const py = homeTy + dy;
        if (px > 2 && py > 2 && px < N - 2 && py < N - 2 && W.B[py * N + px] >= 2) {
          W.DK[py * N + px] = dkKind;
        }
      };
      placeHomesteadProp(-3, 5, 13); // West gate lantern
      placeHomesteadProp(3, 5, 13);  // East gate lantern
      placeHomesteadProp(-3, 2, 13); // Porch lantern west
      placeHomesteadProp(3, 2, 13);  // Porch lantern east
      placeHomesteadProp(3, 3, 11);  // Usable east garden bench
      placeHomesteadProp(-3, 3, 11); // Usable west garden bench
      placeHomesteadProp(-2, 7, 12); // Carved hamlet road signpost
      // Orchard blossom & oak trees framing the homestead boundary
      placeHomesteadProp(-6, -3, 4);
      placeHomesteadProp(6, -3, 2);
      placeHomesteadProp(-6, 3, 2);
      placeHomesteadProp(6, 3, 4);
      placeHomesteadProp(-6, 6, 4);
      placeHomesteadProp(6, 6, 2);
      placeHomesteadProp(-4, -3, 1);
      placeHomesteadProp(4, -3, 1);
      placeHomesteadProp(-5, 0, 9);
      placeHomesteadProp(5, 0, 9);
      placeHomesteadProp(-4, 2, 9);
      placeHomesteadProp(4, 2, 9);
      placeHomesteadProp(-4, 5, 9);
      placeHomesteadProp(4, 5, 9);

      // Carve crisp cobblestone roads connecting the house gate directly to Lantern Tree, Willowbrook, Bramblebridge & Oasis Rest
      const gateForkX = homeTx;
      const gateForkY = homeTy + 8;
      const lanternCrossX = AT.lanternTree.tx;
      const lanternCrossY = AT.lanternTree.ty + 4;
      carveCobbleRoad(gateForkX, gateForkY, lanternCrossX, lanternCrossY, -2.0, 2, 0, 8);

      const willowbrookTown = W.towns.find((t) => t.n === 'Willowbrook' && t.w === 0);
      if (willowbrookTown) {
        carveCobbleRoad(lanternCrossX, lanternCrossY, willowbrookTown.x, willowbrookTown.y, 1.8, 2, 0, 10);
      }
      const oasisTown = W.towns.find((t) => t.n === 'Oasis Rest' && t.w === 0);
      if (oasisTown) {
        carveCobbleRoad(gateForkX, gateForkY, oasisTown.x, oasisTown.y, -2.4, 2, 0, 11);
      }
      const brambleTown = W.towns.find((t) => t.n === 'Bramblebridge' && t.w === 0);
      if (brambleTown) {
        carveCobbleRoad(gateForkX, gateForkY, brambleTown.x, brambleTown.y, 2.6, 2, 0, 12);
      }

      W.playerHomePortal = {
        x: homeTx * T + T / 2,
        y: homeTy * T + T - 2,
        doorX: homeTx * T + T / 2,
        doorY: (homeTy + 1) * T + 12,
      };
      W.towns.push({ n: 'Mochi Hamlet', x: homeTx, y: homeTy, w: 0, vis: 1, island: 'Lantern Isle' });

      // Spawn Player cleanly on the cobblestone garden path in front of Mochi Hamlet
      W.player.x = homeTx * T + T / 2;
      W.player.y = (homeTy + 2) * T + T / 2;
      W.companionPos.x = W.player.x - 26;
      W.companionPos.y = W.player.y + 4;
    }

    // 6. Spawn NPCs (anchored near their matching islands/settlements)
    const npcsList: NPC[] = [];

    const groundChars = ALL_CHARACTERS_MM2.filter((c) => (c.layer ?? 0) === 0 && !c.at);
    const biomePreference: Record<string, { target: number[]; near?: { tx: number; ty: number } }> = {
      Pip: {
        target: [3, 5],
        near: { tx: Math.round(W.player.x / T), ty: Math.round(W.player.y / T) },
      },
      'Captain Barnacle': { target: [2, 3], near: { tx: AT.driftwoodDock.tx, ty: AT.driftwoodDock.ty } },
      Gloom: { target: [4, 3], near: { tx: AT.mossgate.tx, ty: AT.mossgate.ty } },
      Wick: {
        target: [3],
        near: { tx: AT.lanternTree.tx, ty: AT.lanternTree.ty },
      },
      Bumble: { target: [5, 3], near: { tx: AT.honeycombVillage.tx, ty: AT.honeycombVillage.ty } },
      Tidbit: { target: [2, 3], near: { tx: AT.tidepoolHaven.tx, ty: AT.tidepoolHaven.ty } },
      Ember: { target: [6, 8, 3], near: { tx: AT.cinderSpas.tx, ty: AT.cinderSpas.ty } },
      'Madame Mizzle': { target: [4, 3], near: { tx: AT.lilyPavilion.tx, ty: AT.lilyPavilion.ty } },
      'Penny and Quill': { target: [7, 3], near: { tx: AT.auroraStation.tx, ty: AT.auroraStation.ty } },
      Bellamy: { target: [4, 5, 3], near: { tx: AT.bellwoodTreetops.tx, ty: AT.bellwoodTreetops.ty } },
      Aurelle: { target: [3, 5, 6, 2], near: { tx: AT.dawnSpireSummit.tx, ty: AT.dawnSpireSummit.ty } },
      Waffles: { target: [5, 2, 3], near: { tx: AT.petalHollow.tx, ty: AT.petalHollow.ty } },
      Fennel: { target: [3, 4, 6], near: { tx: AT.oasisRest.tx, ty: AT.oasisRest.ty } },
    };

    const usedGroundTiles = new Set<number>();
    groundChars.forEach((d, k) => {
      const pref = biomePreference[d.n] || { target: [d.bi <= 8 ? d.bi : 3, 3] };
      let chosenIdx = -1;

      if (pref.near) {
        let bestScore = 1e9;
        for (let pass = 0; pass < 2 && chosenIdx === -1; pass++) {
          for (let i = 0; i < N * N; i++) {
            if (W.B[i] < 2 || W.DK[i] || usedGroundTiles.has(i)) continue;
            if (pass === 0 && W.TW[i] === 2) continue; // avoid plaza center road on pass 0
            if (d.n === 'Pip' && W.B[i] !== 3) continue;
            const dist = Math.hypot((i % N) - pref.near.tx, ((i / N) | 0) - pref.near.ty);
            if (d.n === 'Pip' && dist < 2.5) continue;
            if (dist < bestScore) {
              bestScore = dist;
              chosenIdx = i;
            }
          }
        }
      }

      if (chosenIdx === -1) {
        for (const targetB of pref.target) {
          const candidates: number[] = [];
          for (let i = 0; i < N * N; i++) {
            if (W.B[i] === targetB && !W.DK[i] && !W.TW[i] && !usedGroundTiles.has(i)) {
              candidates.push(i);
            }
          }
          if (candidates.length > 0) {
            chosenIdx = candidates[(hash(k, targetB + 11, 77) * candidates.length) | 0];
            break;
          }
        }
      }

      if (chosenIdx === -1) return;
      usedGroundTiles.add(chosenIdx);
      const x = (chosenIdx % N) * T + T / 2;
      const y = ((chosenIdx / N) | 0) * T + T / 2;
      npcsList.push({
        ...d,
        x,
        y,
        hx: x,
        hy: y,
        tx: x,
        ty: y,
        f: 1,
        ph: k * 1.7,
        h: d.t.map(() => 0),
        wt: Math.random() * 3,
        cool: Math.random() * 5,
        sayT: 0,
        wave: 0,
        mv: 0,
        go: 0,
        hist: [],
      });
    });

    // Lantern Tree at heart of Lantern Isle + Physical Surface Portals to Glowdeep & Moon Road
    let bestTreeIdx = -1;
    let bestTreeDist = 1e9;
    for (let i = 0; i < N * N; i++) {
      if (W.B[i] === 3 && !W.DK[i] && !W.TW[i]) {
        const dist = Math.hypot((i % N) - AT.lanternTree.tx, ((i / N) | 0) - AT.lanternTree.ty);
        if (dist < bestTreeDist) {
          bestTreeDist = dist;
          bestTreeIdx = i;
        }
      }
    }
    if (bestTreeIdx !== -1) {
      const treeTx = bestTreeIdx % N;
      const treeTy = (bestTreeIdx / N) | 0;
      const x = treeTx * T + T / 2;
      const y = treeTy * T + T / 2;
      npcsList.push({
        n: 'Lantern Tree',
        tree: true,
        x,
        y,
        hx: x,
        hy: y,
        tx: x,
        ty: y,
        f: 1,
        ph: 0,
        met: true,
        sayT: 0,
        wave: 0,
        mv: 0,
        go: 0,
        wt: 1e9,
        cool: 1e9,
        hist: [],
        t: [
          [
            'Tell me about the Lantern Doors',
            'Each glowing door beneath my boughs remembers an island melody. As you reunite old friends and restore the Verses, the sealed passages into Glowdeep and the Moon Road awaken.',
          ],
          [
            'Who slumbers in the roots below?',
            'Deep inside Glowdeep, Nana Mochi’s ancient roots cradle memories of the meadow’s first morning. Lumi watches over them beside the Soup of Remembering.',
          ],
          [
            'How will the Dawn Duet begin?',
            'Bring together the Moon’s Lullaby and Aurelle’s Reveille with warmth in your heart. When Chapter 12 shines over Dawn Spire, we can sing the Dawn Duet together!',
          ],
        ],
        h: [0, 0, 0],
        i: ['Leaves softly chime…', 'Lanterns glow warm…', 'Roots hum far below…'],
        qp: [
          'Every kind note you gather wakes another golden lantern along my branches.',
          'Listen closely—wind through my leaves still remembers when Sun and Moon sang together.',
        ],
        e: 'My golden canopy rings in timeless harmony with the Dawn Duet! 🌟',
        bi: 3,
        sp: 'owl',
        col: '#ffd86b',
        hat: 'flower',
        r: 'The ancient heart of Lantern Isle linking every realm',
        g: 'Warmth stirs through my golden boughs, little traveler. Beneath these roots and above these branches lie all five realms of the Starlit Archipelago.',
      });

      // Keep Wick close to the Lantern Tree & Portals
      const wickNpc = npcsList.find((n) => n.n === 'Wick');
      if (wickNpc) {
        const wx = Math.min(N - 3, treeTx + 2) * T + T / 2;
        const wy = Math.min(N - 3, treeTy + 1) * T + T / 2;
        wickNpc.x = wx;
        wickNpc.y = wy;
        wickNpc.hx = wx;
        wickNpc.hy = wy;
        wickNpc.tx = wx;
        wickNpc.ty = wy;
      }

      // Anchor Glowdeep Root Arch & Moon Road Silver Gate right beside the Lantern Tree
      const findPortalTile = (targetX: number, targetY: number, avoidIdx: number): [number, number] => {
        let bestX = Math.max(2, Math.min(N - 3, targetX));
        let bestY = Math.max(2, Math.min(N - 3, targetY));
        let bestD = 1e9;
        for (let py = targetY - 4; py <= targetY + 4; py++) {
          for (let px = targetX - 4; px <= targetX + 4; px++) {
            if (px < 2 || py < 2 || px >= N - 2 || py >= N - 2) continue;
            const pidx = py * N + px;
            if (pidx === bestTreeIdx || pidx === avoidIdx) continue;
            if (W.B[pidx] >= 2) {
              const dist = Math.hypot(px - targetX, py - targetY);
              if (dist < bestD) {
                bestD = dist;
                bestX = px;
                bestY = py;
              }
            }
          }
        }
        W.DK[bestY * N + bestX] = 0;
        return [bestX, bestY];
      };

      const [gx, gy] = findPortalTile(treeTx, treeTy + 2, -1);
      W.glowdeepPortal = { x: gx * T + T / 2, y: gy * T + T / 2, open: false };

      const [mx, my] = findPortalTile(treeTx - 3, treeTy + 1, gy * N + gx);
      W.moonGatePortal = { x: mx * T + T / 2, y: my * T + T / 2, open: false };
    }

    // Sky Court NPCs (Layer 2) — Queen Nimbus seated/standing before her Sun-Gold Throne inside the Great Hall
    skyPatrolsRef.current.clear();
    SKY_COURT.forEach((d, k) => {
      if (npcsList.some((n) => n.n === d.n)) return;
      const town = d.at ? W.towns.find((z) => z.n === d.at && z.w === 2) : undefined;
      const baseX = town ? town.x : KX;
      const baseY = town ? town.y : KY;
      const o = d.n === 'Queen Nimbus' ? [0, -8] : d.o || [k === 0 ? 0 : 2, 2];
      const x = (baseX + o[0]) * T + T / 2;
      const y = (baseY + o[1]) * T + T / 2;
      npcsList.push({
        ...d,
        sky: true,
        x,
        y,
        hx: x,
        hy: y,
        tx: x,
        ty: y,
        f: 1,
        ph: k * 1.3 + 5,
        h: d.t.map(() => 0),
        wt: Math.random() * 3,
        cool: Math.random() * 5,
        sayT: 0,
        wave: 0,
        mv: 0,
        go: 0,
        hist: [],
      });
    });

    // 42 Living Sky Kingdom Citizens, Royal Guards, Nobles, Scholars & Merchants
    SKY_CITIZENS_DATA.forEach((cit, idx) => {
      const d = cit.template;
      if (npcsList.some((n) => n.n === d.n)) return;
      const x = cit.anchorTx * T + T / 2;
      const y = cit.anchorTy * T + T / 2;
      npcsList.push({
        ...d,
        sky: true,
        x,
        y,
        hx: x,
        hy: y,
        tx: x,
        ty: y,
        f: idx % 2 === 0 ? 1 : -1,
        ph: idx * 0.91 + 2,
        h: d.t.map(() => 0),
        wt: Math.random() * 3,
        cool: Math.random() * 5,
        sayT: 0,
        wave: 0,
        mv: 0,
        go: 0,
        hist: [],
      });
      if (cit.patrolPoints && cit.patrolPoints.length > 0) {
        skyPatrolsRef.current.set(d.n, {
          anchorTx: cit.anchorTx,
          anchorTy: cit.anchorTy,
          points: cit.patrolPoints,
          speed: cit.patrolSpeed ?? 1.25,
          idx: idx % cit.patrolPoints.length,
          wait: Math.random() * 2.0,
        });
      }
    });

    // Undersea Reef NPCs (Layer 1 — anchored to walkable water tiles)
    REEF_COURT.forEach((d, k) => {
      if (npcsList.some((n) => n.n === d.n)) return;
      const town =
        (d.at ? W.towns.find((z) => z.n === d.at && z.w === 1) : undefined) ||
        W.towns.find((z) => z.w === 1);
      if (!town) return;
      const wantX = town.x + (d.o ? d.o[0] : 0);
      const wantY = town.y + (d.o ? d.o[1] : 1);
      let bestX = wantX;
      let bestY = wantY;
      let bestDist = 1e9;
      for (let py = Math.max(2, wantY - 8); py <= Math.min(N - 3, wantY + 8); py++) {
        for (let px = Math.max(2, wantX - 8); px <= Math.min(N - 3, wantX + 8); px++) {
          const idx = py * N + px;
          if (W.UD[idx] !== 5 && W.UD[idx] !== 6 && W.UD[idx] < 3) {
            const dist = Math.hypot(px - wantX, py - wantY);
            if (dist < bestDist) {
              bestDist = dist;
              bestX = px;
              bestY = py;
            }
          }
        }
      }
      const x = bestX * T + T / 2;
      const y = bestY * T + T / 2;
      npcsList.push({
        ...d,
        sea: true,
        x,
        y,
        hx: x,
        hy: y,
        tx: x,
        ty: y,
        f: 1,
        ph: k * 1.7 + 3,
        h: d.t.map(() => 0),
        wt: Math.random() * 3,
        cool: Math.random() * 5,
        sayT: 0,
        wave: 0,
        mv: 0,
        go: 0,
        hist: [],
      });
    });

    // Town Residents (preserve all layer flags across all 5 realms & snap safely onto dry walkable tiles)
    TOWN_RESIDENTS.forEach((d) => {
      if (npcsList.some((n) => n.n === d.n)) return;
      const targetW = d.layer ?? 0;
      const town =
        W.towns.find((z) => z.n === d.at && z.w === targetW) ||
        W.towns.find((z) => z.n === d.at);
      if (town) {
        let spawnTx = town.x + (d.o ? d.o[0] : 0);
        let spawnTy = town.y + (d.o ? d.o[1] : 0);
        const isSafeTile = (tx: number, ty: number) => {
          if (tx < 2 || ty < 2 || tx >= N - 2 || ty >= N - 2) return false;
          if (town.w === 3 || d.layer === 3) {
            return isGlowdeepWalkable(tx, ty) && getGlowdeepCell(tx, ty) !== 'canal';
          }
          if (town.w === 4 || d.layer === 4) {
            return isMoonRoadWalkable(tx, ty);
          }
          if (town.w === 1 || d.layer === 1) {
            return W.UD[ty * N + tx] !== 5 && W.UD[ty * N + tx] !== 6;
          }
          if (town.w === 2 || d.layer === 2) {
            return true;
          }
          const idx = ty * N + tx;
          return W.B[idx] >= 2 && !W.DK[idx] && !usedGroundTiles.has(idx);
        };
        if (!isSafeTile(spawnTx, spawnTy)) {
          let bestTx = spawnTx;
          let bestTy = spawnTy;
          let bestScore = 1e9;
          for (let py = Math.max(2, town.y - 12); py <= Math.min(N - 3, town.y + 12); py++) {
            for (let px = Math.max(2, town.x - 12); px <= Math.min(N - 3, town.x + 12); px++) {
              if (!isSafeTile(px, py)) continue;
              const fromMonument = Math.hypot(px - town.x, py - town.y);
              const fromWant = Math.hypot(px - spawnTx, py - spawnTy);
              const score = fromWant + (fromMonument < 1.35 ? 6 : 0);
              if (score < bestScore) {
                bestScore = score;
                bestTx = px;
                bestTy = py;
              }
            }
          }
          spawnTx = bestTx;
          spawnTy = bestTy;
        }
        if (town.w === 0 && !d.layer) {
          usedGroundTiles.add(spawnTy * N + spawnTx);
        }
        const x = spawnTx * T + T / 2;
        const y = spawnTy * T + T / 2;
        npcsList.push({
          ...d,
          sea: town.w === 1 || d.layer === 1,
          sky: town.w === 2 || d.layer === 2,
          glowdeep: town.w === 3 || d.layer === 3,
          moonroad: town.w === 4 || d.layer === 4,
          x,
          y,
          hx: x,
          hy: y,
          tx: x,
          ty: y,
          f: 1,
          ph: Math.random() * 6,
          h: d.t.map(() => 0),
          wt: Math.random() * 3,
          cool: Math.random() * 5,
          sayT: 0,
          wave: 0,
          mv: 0,
          go: 0,
          hist: [],
          bi: -1,
          nq: true,
        });
      }
    });

    // Glowdeep, Moon Road & Sky/Reef Keepers from MM2 Roster
    const layerSpecificSpecs: {
      name: string;
      tx: number;
      ty: number;
      sea?: boolean;
      sky?: boolean;
      glowdeep?: boolean;
      moonroad?: boolean;
    }[] = [
      { name: 'Lumi', tx: WORLD_ANCHORS.glowdeep.lumiHome.tx, ty: WORLD_ANCHORS.glowdeep.lumiHome.ty, glowdeep: true },
      { name: 'Glowbell', tx: WORLD_ANCHORS.glowdeep.prismIce.tx, ty: WORLD_ANCHORS.glowdeep.prismIce.ty + 2, glowdeep: true },
      { name: 'Basalt', tx: WORLD_ANCHORS.glowdeep.magmaGeode.tx, ty: WORLD_ANCHORS.glowdeep.magmaGeode.ty + 2, glowdeep: true },
      { name: 'The Moon', tx: WORLD_ANCHORS.moonroad.teaHouse.tx, ty: WORLD_ANCHORS.moonroad.teaHouse.ty, moonroad: true },
      { name: 'Dusk', tx: WORLD_ANCHORS.moonroad.edgeOfSilence.tx, ty: WORLD_ANCHORS.moonroad.edgeOfSilence.ty, moonroad: true },
      { name: 'Comet', tx: WORLD_ANCHORS.moonroad.zenithAstralObservatory.tx, ty: WORLD_ANCHORS.moonroad.zenithAstralObservatory.ty + 2, moonroad: true },
      { name: 'Vesper', tx: WORLD_ANCHORS.moonroad.twilightBazaar.tx, ty: WORLD_ANCHORS.moonroad.twilightBazaar.ty + 2, moonroad: true },
      { name: 'Zephyr', tx: WORLD_ANCHORS.sky.aetherGarden.tx, ty: WORLD_ANCHORS.sky.aetherGarden.ty + 2, sky: true },
      { name: 'Nautilus', tx: WORLD_ANCHORS.reef.auroraCoralTrench.tx, ty: WORLD_ANCHORS.reef.auroraCoralTrench.ty + 2, sea: true },
      { name: 'Coraline', tx: WORLD_ANCHORS.reef.sunkenPearlGrotto.tx, ty: WORLD_ANCHORS.reef.sunkenPearlGrotto.ty + 2, sea: true },
    ];

    layerSpecificSpecs.forEach((spec, idx) => {
      const charData = ALL_CHARACTERS_MM2.find((c) => c.n === spec.name);
      if (!charData || npcsList.some((n) => n.n === spec.name)) return;
      const x = spec.tx * T + T / 2;
      const y = spec.ty * T + T / 2;
      npcsList.push({
        ...charData,
        sea: spec.sea,
        sky: spec.sky,
        glowdeep: spec.glowdeep,
        moonroad: spec.moonroad,
        x,
        y,
        hx: x,
        hy: y,
        tx: x,
        ty: y,
        f: 1,
        ph: idx * 1.4,
        h: charData.t.map(() => 0),
        wt: Math.random() * 3,
        cool: Math.random() * 5,
        sayT: 0,
        wave: 0,
        mv: 0,
        go: 0,
        hist: [],
      });
    });

    // Sky Court Keeper (Queen Nimbus) & Reef Keeper (Pearlkeeper Marina)
    if (!npcsList.some((n) => n.sky)) {
      const x = KX * T + T / 2;
      const y = (KY + 2) * T + T / 2;
      npcsList.push({
        n: 'Queen Nimbus',
        r: 'gentle cloud monarch of Cirrus Castle',
        bi: -1,
        sp: 'owl',
        col: '#ffffff',
        hat: 'crown',
        sky: true,
        g: 'Welcome above the clouds! Ride the Rainbow Rings and collect drifting feathers!',
        t: [['How do clouds stay afloat?', 'On laughter and warm updrafts from Dawn Spire!']],
        i: ['So soft!', 'Breezy~'],
        qp: ['Cirrus Kingdom shines brightest when friends fly together.'],
        e: 'Your wings shine like morning gold!',
        x,
        y,
        hx: x,
        hy: y,
        tx: x,
        ty: y,
        f: 1,
        ph: 2.1,
        h: [0],
        wt: 2,
        cool: 4,
        sayT: 0,
        wave: 0,
        mv: 0,
        go: 0,
        hist: [],
      });
    }

    const pearlTown = W.towns.find((t) => t.n === 'Pearl Reef') || W.towns.find((t) => t.w === 1);
    if (pearlTown && !npcsList.some((n) => n.sea)) {
      const x = pearlTown.x * T + T / 2;
      const y = pearlTown.y * T + T / 2;
      npcsList.push({
        n: 'Marina',
        r: 'pearl diver & chorus conductor of Pearl Reef',
        bi: -1,
        sp: 'otter',
        col: '#52d6c6',
        hat: 'seashell',
        sea: true,
        g: 'Bloop-hello! Welcome to Pearl Reef! Listen to the Coral Concert Hall resonate!',
        t: [['Where are the pearls?', 'Hidden along the kelp trenches and sunken marble arches!']],
        i: ['Bloop!', 'Bubble tune~'],
        qp: ['Every pearl holds a sea-note from long ago.'],
        e: 'The whole reef is humming in chorus!',
        x,
        y,
        hx: x,
        hy: y,
        tx: x,
        ty: y,
        f: 1,
        ph: 3.3,
        h: [0],
        wt: 2,
        cool: 4,
        sayT: 0,
        wave: 0,
        mv: 0,
        go: 0,
        hist: [],
      });
    }

    W.npcs = npcsList;
    W.quests = INITIAL_QUESTS.map((q) => ({ ...q }));

    // Populate Surface Quest Collectibles (Star Shards for Tidbit, Wildflower Nectar for Bumble)
    const tidbitQuest = W.quests.find((q) => q.t === 'Lighthouse Kindling');
    const bumbleQuest = W.quests.find((q) => q.t === 'The Troubled Honeycomb');
    const qItems: QuestItem[] = [];

    if (tidbitQuest) {
      const tidbitNpc = W.npcs.find((n) => n.n === 'Tidbit');
      const shardTiles: number[] = [];
      for (let i = 0; i < N * N; i++) {
        if (W.B[i] === 2 && !W.DK[i] && !W.TW[i]) shardTiles.push(i);
      }
      if (tidbitNpc) {
        const txT = tidbitNpc.x / T;
        const tyT = tidbitNpc.y / T;
        shardTiles.sort(
          (a, b) =>
            Math.hypot((a % N) - txT, ((a / N) | 0) - tyT) -
            Math.hypot((b % N) - txT, ((b / N) | 0) - tyT)
        );
      }
      const chosen = shardTiles.filter((_, idx) => idx % 8 === 3).slice(0, 7);
      chosen.forEach((idx) => {
        qItems.push({ x: (idx % N) * T + T / 2, y: ((idx / N) | 0) * T + T / 2, w: 0, q: tidbitQuest, got: 0 });
      });
    }

    if (bumbleQuest) {
      const bumbleNpc = W.npcs.find((n) => n.n === 'Bumble');
      const nectarTiles: number[] = [];
      for (let i = 0; i < N * N; i++) {
        if ((W.B[i] === 5 || W.B[i] === 3) && !W.DK[i] && !W.TW[i]) nectarTiles.push(i);
      }
      if (bumbleNpc) {
        const bxT = bumbleNpc.x / T;
        const byT = bumbleNpc.y / T;
        nectarTiles.sort(
          (a, b) =>
            Math.hypot((a % N) - bxT, ((a / N) | 0) - byT) -
            Math.hypot((b % N) - bxT, ((b / N) | 0) - byT)
        );
      }
      const chosen = nectarTiles.filter((_, idx) => idx % 10 === 4).slice(0, 9);
      chosen.forEach((idx) => {
        qItems.push({ x: (idx % N) * T + T / 2, y: ((idx / N) | 0) * T + T / 2, w: 0, q: bumbleQuest, got: 0 });
      });
    }
    W.questItems = qItems;

    // Populate Glowdeep Bioluminescent Glowcap Spores across central & outer cavern vaults
    const spores: RealmCollectible[] = [];
    for (let y = 8; y < N - 8; y += 2) {
      for (let x = 8; x < N - 8; x += 2) {
        if (Math.hypot(x - GLOWDEEP_RETURN_TILE.x, y - GLOWDEEP_RETURN_TILE.y) < 3) continue;
        if (!isGlowdeepWalkable(x, y)) continue;
        const nearRootHall =
          Math.hypot(x - WORLD_ANCHORS.glowdeep.rootedRest.tx, y - WORLD_ANCHORS.glowdeep.rootedRest.ty) < 28 ||
          Math.hypot(x - WORLD_ANCHORS.glowdeep.northernRootVault.tx, y - WORLD_ANCHORS.glowdeep.northernRootVault.ty) < 20 ||
          Math.hypot(x - WORLD_ANCHORS.glowdeep.southEastEmberCaldera.tx, y - WORLD_ANCHORS.glowdeep.southEastEmberCaldera.ty) < 20 ||
          Math.hypot(x - WORLD_ANCHORS.glowdeep.deepCanalHub.tx, y - WORLD_ANCHORS.glowdeep.deepCanalHub.ty) < 18;
        if ((nearRootHall && hash(x, y, 501) < 0.082) || hash(x, y, 502) < 0.017) {
          spores.push({ x: x * T + T / 2, y: y * T + T / 2, got: 0 });
        }
      }
    }
    W.glowSpores = spores;

    // Populate Moon Road Starlight Notes along Celestial Bridges, Nebula Banks & Outer Waystations
    const notes: RealmCollectible[] = [];
    for (let y = 10; y < N - 10; y += 2) {
      for (let x = 10; x < N - 10; x += 2) {
        if (Math.hypot(x - MOONROAD_RETURN_TILE.x, y - MOONROAD_RETURN_TILE.y) < 3) continue;
        if (!isMoonRoadWalkable(x, y)) continue;
        const cell = getMoonRoadCell(x, y);
        const density = cell === 'nebula' ? 0.016 : 0.042;
        if (hash(x, y, 513) < density) {
          notes.push({ x: x * T + T / 2, y: y * T + T / 2, got: 0 });
        }
      }
    }
    W.moonNotes = notes;

    // 16 Roaming Hollow Creatures across Lantern Isle, outer archipelago, Sea, Glowdeep & Moon Road
    W.hollows = [
      { id: 'h-1', w: 0, name: 'Whisper', species: 'axolotl', x: (isl.lanternIsle.tx - 16) * T, y: (isl.lanternIsle.ty + 12) * T, soothed: false, bloomT: 0, color: '#b8c4d8', quote: 'I forgot the lyrics…' },
      { id: 'h-2', w: 0, name: 'Murmur', species: 'fox', x: (isl.lanternIsle.tx + 28) * T, y: (isl.lanternIsle.ty - 20) * T, soothed: false, bloomT: 0, color: '#fca5a5', quote: 'The Silence is so heavy…' },
      { id: 'h-3', w: 0, name: 'Shade', species: 'bunny', x: (isl.lanternIsle.tx - 32) * T, y: (isl.lanternIsle.ty - 26) * T, soothed: false, bloomT: 0, color: '#fbcfe8', quote: 'Can someone hold my hand?' },
      { id: 'h-4', w: 0, name: 'Mist', species: 'owl', x: (isl.lanternIsle.tx + 26) * T, y: (isl.lanternIsle.ty + 30) * T, soothed: false, bloomT: 0, color: '#fed7aa', quote: 'I want to see the sunrise…' },
      { id: 'h-5', w: 0, name: 'Emberlet', species: 'dragon', x: isl.cinderCradle.tx * T, y: (isl.cinderCradle.ty - 8) * T, soothed: false, bloomT: 0, color: '#fde047', quote: 'My sparks went out…' },
      { id: 'h-6', w: 0, name: 'Shiver', species: 'penguin', x: isl.auroraReach.tx * T, y: (isl.auroraReach.ty + 6) * T, soothed: false, bloomT: 0, color: '#a7f3d0', quote: 'It is cold without a song…' },
      { id: 'h-7', w: 0, name: 'Hush', species: 'cat', x: isl.sapphireBluff.tx * T, y: (isl.sapphireBluff.ty - 5) * T, soothed: false, bloomT: 0, color: '#93c5fd', quote: 'The western tide feels lonely…' },
      { id: 'h-8', w: 0, name: 'Rustle', species: 'fox', x: (isl.mapleMist.tx - 4) * T, y: (isl.mapleMist.ty + 4) * T, soothed: false, bloomT: 0, color: '#fdba74', quote: 'Even falling leaves miss summer…' },
      { id: 'h-9', w: 0, name: 'Glimmer', species: 'bunny', x: (isl.starfallShoals.tx - 5) * T, y: (isl.starfallShoals.ty - 4) * T, soothed: false, bloomT: 0, color: '#ddd6fe', quote: 'A fallen star lost its beam…' },
      { id: 'h-10', w: 0, name: 'Chime', species: 'deer', x: (isl.chimeCanopy.tx + 5) * T, y: (isl.chimeCanopy.ty + 5) * T, soothed: false, bloomT: 0, color: '#bef264', quote: 'The high branches stopped ringing…' },
      { id: 'h-11', w: 1, name: 'Ripplet', species: 'axolotl', x: (AR.northernWhaleSanctuary.tx + 2) * T, y: (AR.northernWhaleSanctuary.ty + 3) * T, soothed: false, bloomT: 0, color: '#7ee8fa', quote: 'The deep current forgot its whale-song…' },
      { id: 'h-12', w: 1, name: 'Shellwhisper', species: 'otter', x: (AR.abyssalGlassArch.tx + 3) * T, y: (AR.abyssalGlassArch.ty - 2) * T, soothed: false, bloomT: 0, color: '#a8f7ff', quote: 'No pearl echoes reach this far south…' },
      { id: 'h-13', w: 3, name: 'Glimmertuft', species: 'slime', x: (AG.northernRootVault.tx - 3) * T, y: (AG.northernRootVault.ty + 3) * T, soothed: false, bloomT: 0, color: '#64f5c1', quote: 'The old northern roots grew quiet…' },
      { id: 'h-14', w: 3, name: 'Geode', species: 'dragon', x: (AG.southWestSubterraneanBay.tx + 2) * T, y: (AG.southWestSubterraneanBay.ty - 2) * T, soothed: false, bloomT: 0, color: '#f5a664', quote: 'Even crystals miss a warm chorus…' },
      { id: 'h-15', w: 4, name: 'Starwisp', species: 'cat', x: (AM.northWestCometBridge.tx + 2) * T, y: (AM.northWestCometBridge.ty + 2) * T, soothed: false, bloomT: 0, color: '#d8b4fe', quote: 'A fallen comet lost its silver chord…' },
      { id: 'h-16', w: 4, name: 'Nocturne', species: 'owl', x: (AM.southEastStarfallPier.tx - 2) * T, y: (AM.southEastStarfallPier.ty - 2) * T, soothed: false, bloomT: 0, color: '#fde68a', quote: 'The outer piers miss morning bells…' },
    ];

    // Snapshot pristine generated surface decor & base spawn coordinates before loading any slot save
    initialDkRef.current = new Uint8Array(W.DK);
    baseHomeSpawnRef.current = { x: W.player.x, y: W.player.y };

    // Try loading saved game from browser storage for the active slot
    try {
      const slot = currentSlotRef.current;
      const saved = readSlotSaveRaw(slot);
      if (saved) {
        const data = JSON.parse(saved);
        applySaveSnapshotRef.current(data);
      } else {
        setPlayerPos({
          x: W.player.x,
          y: W.player.y,
          sky: false,
          dive: false,
          swim: false,
          glowdeep: false,
          moonroad: false,
          house: false,
          houseFloorY: 0,
        });
      }
    } catch (e) {}

    W.camera.x = W.player.x;
    W.camera.y = W.player.y;
    W.camera.initialized = true;

    // Load Settings
    try {
      const savedSet = localStorage.getItem(LOCAL_STORAGE_SETTINGS_KEY);
      if (savedSet) {
        const parsed = JSON.parse(savedSet);
        const { season: _legacySeason, render3d: _legacyRender3d, vibrantColors: _legacyVibrant, ...rest } = parsed;
        setSettings((prev) => ({ ...prev, ...rest }));
        audio.setVolume(parsed.vol ?? 0.8);
      }
    } catch (e) {}
  }, []);

  // Sync active Seasonal & Weather UI Theme attributes on root document
  useEffect(() => {
    document.documentElement.dataset.season = currentSeason;
  }, [currentSeason]);

  useEffect(() => {
    document.documentElement.dataset.weather = currentWeather.id;
  }, [currentWeather.id]);

  // Mount & Dispose 3D Storybook WebGL Engine cleanly
  useEffect(() => {
    const mount = threeMountRef.current;
    if (!mount) {
      if (renderer3DRef.current) {
        renderer3DRef.current.dispose();
        renderer3DRef.current = null;
      }
      setWebglReady(false);
      document.documentElement.dataset.softwareGl = '0';
      return;
    }

    let cancelled = false;
    let contextLostTimer: number | null = null;
    try {
      const r3d = new WorldRenderer3D(mount, {
        isMobile: deviceRef.current.isPhone || deviceRef.current.isTablet,
        deviceTier: deviceRef.current.screenType,
        onContextLost: () => {
          if (cancelled) return;
          if (contextLostTimer !== null) {
            window.clearTimeout(contextLostTimer);
          }
          contextLostTimer = window.setTimeout(() => {
            contextLostTimer = null;
            if (cancelled) return;
            const current = renderer3DRef.current;
            if (current && current.isContextLost()) {
              console.warn('[3D] WebGL context stayed lost; waiting for graphics recovery.');
              showToast('Graphics context paused — waiting for GPU recovery ✨');
            }
          }, 1800);
        },
        onContextRestored: () => {
          if (cancelled) return;
          if (contextLostTimer !== null) {
            window.clearTimeout(contextLostTimer);
            contextLostTimer = null;
          }
          const current = renderer3DRef.current;
          if (current) {
            const cw = Math.max(1, mount.clientWidth || window.innerWidth);
            const ch = Math.max(1, mount.clientHeight || window.innerHeight);
            const dev = deviceRef.current;
            const dpr = computeViewportDpr(
              cw,
              ch,
              dev.pixelRatio || 1,
              dev.isPhone,
              dev.isTablet,
              Boolean(settingsRef.current.low),
              current.isSoftwareGl,
              settingsRef.current.gfxQuality ?? 0,
              current.isDiscreteGpu
            );
            current.resize(cw, ch, dpr);
            current.snapCameraNextFrame();
          }
        },
      });
      if (cancelled) {
        r3d.dispose();
        return;
      }
      renderer3DRef.current = r3d;
      setWebglReady(true);
      document.documentElement.dataset.softwareGl = r3d.isSoftwareGl ? '1' : '0';
      const cw = Math.max(1, mount.clientWidth || window.innerWidth);
      const ch = Math.max(1, mount.clientHeight || window.innerHeight);
      const dev = deviceRef.current;
      const dpr = computeViewportDpr(
        cw,
        ch,
        dev.pixelRatio || 1,
        dev.isPhone,
        dev.isTablet,
        Boolean(settingsRef.current.low),
        r3d.isSoftwareGl,
        settingsRef.current.gfxQuality ?? 0,
        r3d.isDiscreteGpu
      );
      r3d.resize(cw, ch, dpr);
      r3d.snapCameraNextFrame();
    } catch (err) {
      console.warn('[3D] WebGL initialization failed:', err);
      renderer3DRef.current = null;
      setWebglReady(false);
      document.documentElement.dataset.softwareGl = '0';
    }

    return () => {
      cancelled = true;
      if (contextLostTimer !== null) {
        window.clearTimeout(contextLostTimer);
        contextLostTimer = null;
      }
      if (renderer3DRef.current) {
        renderer3DRef.current.dispose();
        renderer3DRef.current = null;
      }
      setWebglReady(false);
    };
  }, [showToast]);

  useEffect(() => {
    return () => {
      disposeSharedMochiTextures();
    };
  }, []);

  // Immediately refresh Season & Weather Forecast countdowns when Pause Menu opens
  useEffect(() => {
    if (activeModal === 'pause') {
      const sched = getScheduledSeasonState(Date.now());
      setSeasonRemainingSec(sched.remainingSeconds);
      setWeatherRemainingSec(Math.max(1, Math.ceil(weatherRef.current.weatherTimer)));
    }
  }, [activeModal]);

  // Sync Ground Portal Lock States cleanly with Current Chapter
  useEffect(() => {
    const W = worldRef.current;
    if (W.moonGatePortal) W.moonGatePortal.open = currentChapter >= 7;
    if (W.glowdeepPortal) W.glowdeepPortal.open = currentChapter >= 9;
  }, [currentChapter]);

  // Keyboard Event Handlers (stable mount-once binding reading fresh refs)
  useEffect(() => {
    const W = worldRef.current;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase() || '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const k = e.key.toLowerCase();
      W.keys.add(k);

      const modal = activeModalRef.current;
      const cutscene = activeCutsceneRef.current;

      if (k === ' ' && !cutscene && modal === 'none') {
        e.preventDefault();
        if (!e.repeat) jumpFnRef.current();
      } else if (k === 'q' && !cutscene && modal === 'none') {
        dashFnRef.current();
      } else if (k === 'f' && !cutscene && modal === 'none') {
        if (getNearbyPortal()) {
          portalInteractFnRef.current();
        } else {
          diveFnRef.current();
        }
      } else if (k === 'b' && !cutscene && modal === 'none') {
        e.preventDefault();
        sailFnRef.current();
      } else if ((k === 'e' || k === 'enter') && !cutscene && modal === 'none') {
        if (activeNpcRef.current) {
          e.preventDefault();
          audio.init();
          const npcNow = activeNpcRef.current;
          npcNow.met = true;
          npcNow.mv = 0;
          npcNow.weatherBehavior = 'idle';
          npcNow.weatherPoseY = 0;
          setQuestRevision((r) => r + 1);
          setActiveModal('dialog');
        } else if (W.player.house) {
          if (W.player.housePose) {
            e.preventDefault();
            audio.init();
            standUpHouseFnRef.current();
          } else if (cottageStateRef.current.carriedItem) {
            e.preventDefault();
            audio.init();
            placeCarryFnRef.current();
          } else {
            const lx = W.player.x / T - HOUSE_ORIGIN_TX;
            const lz = W.player.y / T - HOUSE_ORIGIN_TZ;
            const nearCarry = getNearestHouseCarryItem(
              lx,
              lz,
              W.player.houseFloorY || 0,
              cottageStateRef.current.houseItemPositions,
              cottageStateRef.current.carriedItem,
              1.65
            );
            if (nearCarry) {
              e.preventDefault();
              audio.init();
              pickUpCarryFnRef.current(nearCarry.id);
            } else {
              const nearItem = getNearestHouseInteractable(W.player.x, W.player.y, W.player.houseFloorY || 0);
              if (nearItem) {
                e.preventDefault();
                audio.init();
                houseActionFnRef.current(nearItem.id);
              }
            }
          }
        } else if (nearbyTownActionRef.current) {
          e.preventDefault();
          townInteractFnRef.current();
        }
      } else if (k === 'r' && !cutscene && modal === 'none') {
        if (W.player.house && cottageStateRef.current.carriedItem) {
          e.preventDefault();
          useCarryFnRef.current();
        } else if (canFishFnRef.current()) {
          startFishingFnRef.current();
        }
      } else if (k === 'q' && !cutscene && modal === 'none' && W.player.house && cottageStateRef.current.carriedItem) {
        e.preventDefault();
        returnCarryFnRef.current();
      } else if (k === 'j' && !cutscene) {
        setActiveModal((prev) => (prev === 'journal' ? 'none' : 'journal'));
      } else if (k === 'c' && !cutscene) {
        setActiveModal((prev) => (prev === 'wardrobe' ? 'none' : 'wardrobe'));
      } else if (k === 'm' && !cutscene) {
        setActiveModal((prev) => (prev === 'map' ? 'none' : 'map'));
      } else if (k === 'k' && !cutscene) {
        setActiveModal((prev) => (prev === 'songweaver' ? 'none' : 'songweaver'));
      } else if (k === 'h' && !cutscene) {
        setActiveModal((prev) => (prev === 'cottage' ? 'none' : 'cottage'));
      } else if (k === 'v' && !cutscene && (modal === 'none' || modal === 'fishing')) {
        cycleCameraFnRef.current();
      } else if (k === 'g' && !cutscene && modal === 'none') {
        const p = W.player;
        if (!p.house && !p.glowdeep && !p.moonroad && !p.dive) {
          setFlightMenuToggle((n) => n + 1);
        }
      } else if (k === 'n') {
        cycleMusicFnRef.current();
      } else if (k === 'escape') {
        if (activeHouseInspectRef.current) closeHouseInspectFnRef.current();
        else if (cutscene) finishCutsceneFnRef.current();
        else if (modal !== 'none') setActiveModal('none');
        else {
          setPauseInitialTab('menu');
          setActiveModal('pause');
        }
      } else if (k === 'arrowleft' && activeHouseInspectRef.current && !cutscene && modal === 'none') {
        e.preventDefault();
        stepHouseInspectFnRef.current(-1);
      } else if (k === 'arrowright' && activeHouseInspectRef.current && !cutscene && modal === 'none') {
        e.preventDefault();
        stepHouseInspectFnRef.current(1);
      } else if (k >= '1' && k <= '9' && !cutscene && modal === 'none') {
        const spellNum = Number(k) - 1;
        setSelectedSpellIdx(spellNum);
        castSpellFnRef.current(spellNum);
      } else if (k === '0' && !cutscene && modal === 'none') {
        setSelectedSpellIdx(9);
        castSpellFnRef.current(9);
      } else if (k === '-' && !cutscene && modal === 'none') {
        setSelectedSpellIdx(10);
        castSpellFnRef.current(10);
      } else if (k === '=' && !cutscene && modal === 'none') {
        setSelectedSpellIdx(11);
        castSpellFnRef.current(11);
      } else if (k === 't' && !cutscene && modal === 'none') {
        const tpIdx = MAGIC_SPELLS.findIndex((s) => s.id === 'teleport');
        if (tpIdx !== -1) {
          setSelectedSpellIdx(tpIdx);
          castSpellFnRef.current(tpIdx);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      W.keys.delete(e.key.toLowerCase());
    };

    const clearInputs = () => {
      W.keys.clear();
      W.touchJoystick.active = false;
      touchJumpHeldRef.current = false;
      touchDescendHeldRef.current = false;
      W.player.moveTarget = null;
    };

    const handleVisibility = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Dash / Freestyle Swim Surge / Sky Wing Burst with afterimage trail
  const handleDash = () => {
    const W = worldRef.current;
    if (W.player.realmTransition) return;
    if (!W.player.house && W.player.outdoorPose) {
      standUpFromOutdoorPose(true);
    }
    if (W.player.cd <= 0) {
      const inSkyOrAir = W.player.sky || W.player.z > 10;
      W.player.dash = W.player.dive ? 0.22 : inSkyOrAir ? 0.23 : 0.19;
      W.player.cd = W.player.sky ? 0.92 : 1.05;
      if (inSkyOrAir && !W.player.swim && !W.player.dive) {
        W.player.vz = Math.max(W.player.vz, 54);
      }
      audio.playDash();
      W.dashGhosts.push({ x: W.player.x, y: W.player.y, face: W.player.face, alpha: 0.58 });
      if (W.player.swim || W.player.dive) {
        spawnMagicRing(W.magicRings, {
          x: W.player.x,
          y: W.player.y + 4,
          m: 0.55,
          r: 46,
          c: W.player.dive ? '#7de8ff' : '#9eeeff',
        });
      } else if (inSkyOrAir) {
        spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 2, m: 0.48, r: 44, c: '#ffe8f4' });
      }
      for (let i = 0; i < 9; i++) {
        spawnPooledParticle(W.particles, {
          x: W.player.x,
          y: W.player.y + 6,
          vx: (Math.random() - 0.5) * 90,
          vy: (Math.random() - 0.5) * 90,
          z: Math.max(4, W.player.z + 4),
          vz: W.player.dive ? 44 : 18,
          shape: inSkyOrAir ? 'petal' : 'orb',
          size: W.player.dive ? 0.9 : 0.85,
          l: 0.48,
          maxL: 0.48,
          c:
            W.player.swim || W.player.dive
              ? i % 2 === 0
                ? '#ffffff'
                : '#8fd5ff'
              : inSkyOrAir
              ? i % 2 === 0
                ? '#fff7d6'
                : '#ffd3e2'
              : i % 2 === 0
              ? '#ffffff'
              : '#ff9ebb',
        });
      }
    }
  };
  dashFnRef.current = handleDash;

  // Jump / Double-Hop on Land, Dolphin Leap in Water, Continuous Wing Flight in Sky, or Buoyant Reef Swim
  const handleJump = () => {
    const W = worldRef.current;
    if (
      gameStateRef.current !== 'playing' ||
      activeModalRef.current !== 'none' ||
      activeCutsceneRef.current !== null ||
      W.player.realmTransition
    ) {
      return;
    }

    if (W.player.dive) {
      // Swim upward off the sea floor through the reef water column
      if (W.player.z < 112) {
        W.player.vz = Math.max(W.player.vz, 138);
        W.player.z = Math.max(W.player.z, 2);
      }
      W.player.dash = Math.max(W.player.dash, 0.14);
      audio.playJump(false, false);
      spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.5, r: 42, c: '#7de8ff' });
      for (let i = 0; i < 8; i++) {
        spawnPooledParticle(W.particles, {
          x: W.player.x + (Math.random() - 0.5) * 14,
          y: W.player.y + 6,
          vx: (Math.random() - 0.5) * 40,
          vy: -28 - Math.random() * 44,
          z: Math.max(6, W.player.z + 4),
          vz: 58,
          l: 0.62,
          maxL: 0.62,
          shape: 'orb',
          size: 0.92,
          c: i % 2 === 0 ? '#d8fbff' : '#7de0ff',
        });
      }
      return;
    }

    if (W.player.swim) {
      if (W.player.jumpCount < 2) {
        const firstLeap = W.player.jumpCount === 0;
        W.player.vz = firstLeap ? 262 : 216;
        W.player.z = Math.max(W.player.z, 2);
        W.player.jumpCount += 1;
        W.player.coyoteTimer = 0;
        W.player.dash = Math.max(W.player.dash, firstLeap ? 0.16 : 0.1);
        audio.playJump(!firstLeap, false);
        spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.58, r: 54, c: '#9ee8ff' });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          spawnPooledParticle(W.particles, {
            x: W.player.x,
            y: W.player.y + 4,
            vx: Math.cos(a) * 60,
            vy: Math.sin(a) * 46,
            z: 6,
            vz: 84,
            az: -240,
            drag: 1.2,
            shape: 'orb',
            size: 0.95,
            l: 0.48,
            maxL: 0.48,
            c: i % 2 === 0 ? '#ffffff' : '#8fd5ff',
          });
        }
      }
      return;
    }

    if (W.player.house && W.player.housePose) {
      standUpFromHousePose();
      return;
    }
    if (!W.player.house && W.player.outdoorPose) {
      standUpFromOutdoorPose();
      return;
    }

    // Land / Sky / Glowdeep / Moonroad Jump + Double-Jump Gliding + True Sustained Wing Flight
    const frogHopMult = (playerLookRef.current.companion ?? 'gloom') === 'frog' ? 1.1 : 1.0;
    const hasFlightWings =
      W.player.sky ||
      W.thermalGlideTimer > 0 ||
      Boolean(upgradesRef.current.cloud) ||
      Boolean(W.player.groundFlightEnabled);
    const maxAirFlaps = hasFlightWings ? 999 : 2;
    const canPrimaryJump =
      !W.player.isFlying &&
      (W.player.z <= 2 || W.player.coyoteTimer > 0 || (W.player.jumpCount === 0 && W.player.vz <= 0));
    if (canPrimaryJump) {
      W.player.vz = Math.round((W.player.sky ? 255 : 278) * frogHopMult);
      W.player.z = Math.max(W.player.z, 4);
      W.player.jumpCount = 1;
      W.player.coyoteTimer = 0;
      if (W.player.sky) {
        W.player.isFlying = true;
      }
      audio.playJump(false, W.player.sky);
      const jumpRingCol = W.player.sky
        ? '#d8f4ff'
        : W.player.swim
        ? '#a8f0ff'
        : 'rgba(255, 255, 255, 0.72)';
      spawnMagicRing(W.magicRings, {
        x: W.player.x,
        y: W.player.y + 6,
        m: 0.42,
        r: W.player.sky ? 40 : 28,
        c: jumpRingCol,
      });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        spawnPooledParticle(W.particles, {
          x: W.player.x,
          y: W.player.y + 6,
          vx: Math.cos(a) * 42,
          vy: Math.sin(a) * 28,
          z: 3,
          vz: 26,
          drag: 2.2,
          size: 0.85,
          shape: 'orb',
          l: 0.38,
          maxL: 0.38,
          c: W.player.swim
            ? i % 2 === 0
              ? '#ffffff'
              : '#8fd5ff'
            : i % 2 === 0
            ? '#ffffff'
            : '#ffd23f',
        });
      }
    } else if (W.player.jumpCount < maxAirFlaps && (!hasFlightWings || W.player.z < 245)) {
      if (hasFlightWings) {
        W.player.isFlying = true;
      }
      W.player.isGliding = true;
      const flapVz = hasFlightWings ? 212 : 228;
      W.player.vz = hasFlightWings
        ? Math.min(252, Math.max(W.player.vz + 84, Math.round(flapVz * frogHopMult)))
        : Math.round(flapVz * frogHopMult);
      W.player.jumpCount += 1;
      audio.playJump(true, true);
      spawnMagicRing(W.magicRings, {
        x: W.player.x,
        y: W.player.y + 4,
        m: 0.46,
        r: hasFlightWings ? 44 : 38,
        c: hasFlightWings ? '#d6f4ff' : '#ffe4f2',
      });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        spawnPooledParticle(W.particles, {
          x: W.player.x,
          y: W.player.y,
          vx: Math.cos(a) * 54,
          vy: Math.sin(a) * 40,
          z: Math.max(6, W.player.z),
          vz: 20,
          drag: 2.0,
          size: 0.95,
          shape: 'petal',
          l: 0.44,
          maxL: 0.44,
          c: hasFlightWings ? (i % 2 === 0 ? '#ffffff' : '#9eeeff') : i % 2 === 0 ? '#ffffff' : '#ffd2eb',
        });
      }
    }
  };
  jumpFnRef.current = handleJump;

  // Find nearest walkable cloud island tile in Cirrus Sky Kingdom
  const findNearestSafeSkyPoint = (worldX: number, worldY: number): { x: number; y: number } => {
    const W = worldRef.current;
    const baseTx = Math.max(2, Math.min(N - 3, Math.floor(worldX / T)));
    const baseTy = Math.max(2, Math.min(N - 3, Math.floor(worldY / T)));
    const isSkyIslandTile = (tx: number, ty: number) => {
      if (tx < 2 || ty < 2 || tx >= N - 2 || ty >= N - 2) return false;
      const idx = ty * N + tx;
      return W.SB[idx] > 0 && W.SD[idx] !== 1 && W.SD[idx] !== 9 && W.SD[idx] !== 10;
    };
    if (isSkyIslandTile(baseTx, baseTy)) {
      return findNearestSafeWorldPoint(2, worldX, worldY, false);
    }
    for (let r = 1; r <= 36; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const tx = baseTx + dx;
          const ty = baseTy + dy;
          if (isSkyIslandTile(tx, ty)) {
            return findNearestSafeWorldPoint(2, tx * T + T / 2, ty * T + T / 2, false);
          }
        }
      }
    }
    const skyTown = W.towns.find((t) => t.w === 2);
    if (skyTown) {
      return findNearestSafeWorldPoint(2, skyTown.x * T + T / 2, skyTown.y * T + T / 2, false);
    }
    return findNearestSafeWorldPoint(2, worldX, worldY, false);
  };

  // Start physical animated flight or deep-dive transition
  const getNormalizedLaunchDir = () => {
    const W = worldRef.current;
    const rawDx = W.player.dx || W.player.face || 1;
    const rawDy = W.player.dy || 0;
    const dLen = Math.hypot(rawDx, rawDy) || 1;
    return { dx: rawDx / dLen, dy: rawDy / dLen };
  };

  const startSkyAscendTransition = (onLandTrigger?: () => void) => {
    const W = worldRef.current;
    if (W.player.realmTransition) return;
    const AS = WORLD_ANCHORS.sky;
    const rawTarget = findNearestSafeSkyPoint(W.player.x, W.player.y);
    const farFromCapital = Math.hypot(rawTarget.x / T - AS.cirrusCastle.tx, rawTarget.y / T - AS.cirrusCastle.ty) > 52;
    const target = farFromCapital
      ? findNearestSafeSkyPoint(AS.cirrusCastle.tx * T + T / 2, (AS.cirrusCastle.ty + 16) * T + T / 2)
      : rawTarget;
    const dir = getNormalizedLaunchDir();
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.moveTarget = null;
    W.player.dash = 0;
    W.player.swim = false;
    W.player.sailing = false;
    W.player.wasSwimming = false;
    W.player.dive = false;
    W.player.isWingFlapping = true;
    W.player.isGliding = false;
    W.player.isDivingPose = false;
    W.player.isFlying = true;
    W.player.jumpCount = 1;
    W.player.realmTransition = {
      kind: 'sky_ascend',
      progress: 0,
      duration: 1.38,
      switched: false,
      startX: W.player.x,
      startY: W.player.y,
      startZ: Math.max(0, W.player.z || 0),
      startDx: dir.dx,
      startDy: dir.dy,
      targetX: target.x,
      targetY: target.y,
      trailTick: 0,
      onLandTrigger,
    };
    audio.pop();
    spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 0.72, r: 95, c: '#e6f7ff' });
  };

  const executeGroundFlyNow = () => {
    const W = worldRef.current;
    if (W.player.sky) return;
    if (W.player.outdoorPose) {
      standUpFromOutdoorPose();
    }
    W.player.swim = false;
    W.player.sailing = false;
    W.player.wasSwimming = false;
    W.player.groundFlightEnabled = true;
    W.player.isFlying = true;
    W.player.isGliding = false;
    W.player.isWingFlapping = true;
    W.player.jumpCount = 1;
    W.player.coyoteTimer = 0;
    W.player.z = Math.max(W.player.z || 0, 22);
    W.player.vz = Math.max(W.player.vz || 0, 195);
    audio.playJump(true, true);
    spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.56, r: 52, c: playerLookRef.current.wingGlowCol || '#d8f4ff' });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      spawnPooledParticle(W.particles, {
        x: W.player.x,
        y: W.player.y + 4,
        vx: Math.cos(a) * 60,
        vy: Math.sin(a) * 44,
        z: Math.max(8, W.player.z),
        vz: 32,
        drag: 1.9,
        size: 0.95,
        shape: 'petal',
        l: 0.46,
        maxL: 0.46,
        c: i % 2 === 0 ? '#ffffff' : playerLookRef.current.wingCol1 || '#9eeeff',
      });
    }
    setPlayerPos((prev) => ({ ...prev, flying: true, swim: false }));
    showToast('🪽 Flying over the Meadow! Climb with Space, descend with X/Ctrl, or head to Sky Kingdoms anytime.');
  };

  const executeToSkyNow = () => {
    const W = worldRef.current;
    if (W.player.sky) return;
    if (W.player.outdoorPose) {
      standUpFromOutdoorPose();
    }
    W.player.groundFlightEnabled = false;
    showToast('☁️ Spreading wings — soaring up to the Sky Kingdoms!');
    startSkyAscendTransition(() => {
      showToast('☁️ Arrived in Cirrus Sky Kingdom!');
      if (!skyArrivedRef.current) {
        setSkyArrived(true);
        triggerCutscene('skyarr');
      }
    });
  };

  const completeActiveWinxTransform = () => {
    const pending = activeWinxTransform;
    winxTransformStateRef.current = null;
    setActiveWinxTransform(null);
    if (!pending) return;
    if (pending.action === 'ground_fly') {
      executeGroundFlyNow();
    } else if (pending.action === 'to_sky') {
      executeToSkyNow();
    } else if (pending.action === 'spell_sky') {
      const cb = winxSpellFinishRef.current;
      winxSpellFinishRef.current = null;
      cb?.();
    }
  };

  const handleFlightAction = (action: 'ground_fly' | 'land' | 'to_sky' | 'to_ground') => {
    const W = worldRef.current;
    if (W.player.realmTransition || W.player.house || W.player.glowdeep || W.player.moonroad || W.player.dive) {
      return;
    }
    if (winxTransformStateRef.current && (action === 'ground_fly' || action === 'to_sky')) {
      return;
    }
    audio.init();
    if (action === 'ground_fly') {
      if (W.player.sky) return;
      if (playerLookRef.current.wingTransformOn !== false) {
        winxTransformStateRef.current = { phase: 'spark', progress: 0 };
        setActiveWinxTransform({ action: 'ground_fly', label: 'Meadow Flight' });
      } else {
        executeGroundFlyNow();
      }
    } else if (action === 'land') {
      if (W.player.sky) return;
      winxTransformStateRef.current = null;
      setActiveWinxTransform(null);
      W.player.groundFlightEnabled = false;
      W.player.isFlying = false;
      W.player.isWingFlapping = false;
      W.player.isGliding = false;
      setPlayerPos((prev) => ({ ...prev, flying: false }));
      showToast('🌿 Descending to walk on the ground.');
    } else if (action === 'to_sky') {
      if (W.player.sky) return;
      if (playerLookRef.current.wingTransformOn !== false) {
        winxTransformStateRef.current = { phase: 'spark', progress: 0 };
        setActiveWinxTransform({ action: 'to_sky', label: 'Sky Kingdoms' });
      } else {
        executeToSkyNow();
      }
    } else if (action === 'to_ground') {
      if (!W.player.sky) return;
      W.player.groundFlightEnabled = false;
      showToast('🌿 Gliding gently back down to the Meadow...');
      startSkyDescendTransition(() => {
        W.thermalGlideTimer = 0;
        audio.playLand(180, false);
        showToast('🌿 Returned to the Meadow.');
      });
    }
  };
  flightActionFnRef.current = handleFlightAction;

  const startSkyDescendTransition = (onLandTrigger?: () => void) => {
    const W = worldRef.current;
    if (W.player.realmTransition) return;
    const target = findNearestSafeWorldPoint(0, W.player.x, W.player.y, false);
    const dir = getNormalizedLaunchDir();
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.moveTarget = null;
    W.player.dash = 0;
    W.player.isGliding = true;
    W.player.isWingFlapping = false;
    W.player.isDivingPose = false;
    W.player.realmTransition = {
      kind: 'sky_descend',
      progress: 0,
      duration: 1.42,
      switched: false,
      startX: W.player.x,
      startY: W.player.y,
      startZ: Math.max(0, W.player.z || 0),
      startDx: dir.dx,
      startDy: dir.dy,
      targetX: target.x,
      targetY: target.y,
      trailTick: 0,
      onLandTrigger,
    };
    audio.pop();
    spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 0.65, r: 85, c: '#fff0d8' });
  };

  const startDiveTransition = (dir: 'down' | 'up', onLandTrigger?: () => void) => {
    const W = worldRef.current;
    if (W.player.realmTransition) return;
    const launchDir = getNormalizedLaunchDir();
    if (dir === 'down') {
      const target = findNearestSafeWorldPoint(1, W.player.x, W.player.y, false);
      W.player.vx = 0;
      W.player.vy = 0;
      W.player.moveTarget = null;
      W.player.dash = 0;
      W.player.isDivingPose = true;
      W.player.isWingFlapping = false;
      W.player.isGliding = false;
      W.player.realmTransition = {
        kind: 'dive_down',
        progress: 0,
        duration: 1.32,
        switched: false,
        startX: W.player.x,
        startY: W.player.y,
        startZ: Math.max(0, W.player.z || 0),
        startDx: launchDir.dx,
        startDy: launchDir.dy,
        targetX: target.x,
        targetY: target.y,
        trailTick: 0,
        onLandTrigger,
      };
      audio.playMerfolkPlunge();
      audio.setUnderwaterAudio(true, 0.9);
      spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.65, r: 64, c: '#8cebff' });
    } else {
      const target = findNearestSafeWorldPoint(0, W.player.x, W.player.y, false);
      W.player.vx = 0;
      W.player.vy = 0;
      W.player.moveTarget = null;
      W.player.dash = 0;
      W.player.isDivingPose = true;
      W.player.isWingFlapping = false;
      W.player.isGliding = false;
      W.player.realmTransition = {
        kind: 'dive_up',
        progress: 0,
        duration: 1.26,
        switched: false,
        startX: W.player.x,
        startY: W.player.y,
        startZ: Math.max(0, W.player.z || 0),
        startDx: launchDir.dx,
        startDy: launchDir.dy,
        targetX: target.x,
        targetY: target.y,
        trailTick: 0,
        onLandTrigger,
      };
      audio.playMerfolkSurfaceBreach();
      audio.setUnderwaterAudio(false, 0.85);
      spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.55, r: 58, c: '#a8f0ff' });
    }
  };

  // Dive / Surface (real animated plunge to the sea floor & breach back to the surface)
  const executeDiveDownNow = () => {
    const W = worldRef.current;
    const unlocked = currentChapterRef.current >= MERFOLK_UNLOCK_CHAPTER || lullabyDoneRef.current;
    if (unlocked) {
      const formLabel = resolveMerfolkForm(playerLookRef.current) === 'male' ? 'Merman' : 'Mermaid';
      showToast(`Diving deep as a ${formLabel}...`);
      startDiveTransition('down', () => {
        spawnWorldPopup(W.player.x, W.player.y - 22, `🌊 ${formLabel} Form`, '#8cebff');
        showToast(`Reached the coral sea floor — breathing freely in ${formLabel} form!`);
      });
    } else {
      showToast(`Diving into the reef — hold your breath! (Merfolk form unlocks in Ch. ${MERFOLK_UNLOCK_CHAPTER})`);
      startDiveTransition('down', () => {
        spawnWorldPopup(W.player.x, W.player.y - 22, '🫧 Hold Your Breath!', '#b8f2ff');
        showToast(`Watch your O₂ meter! Bubble Domes refill air.`);
      });
    }
  };

  const completeActiveMerfolkTransform = () => {
    merfolkTransformStateRef.current = null;
    setActiveMerfolkTransform(false);
    executeDiveDownNow();
  };

  const handleDiveToggle = () => {
    const W = worldRef.current;
    if (W.player.realmTransition || merfolkTransformStateRef.current) return;
    if (W.player.house) {
      showToast('Step outside to Lantern Isle first to swim or dive');
      return;
    }
    if (W.player.glowdeep || W.player.moonroad) {
      showToast('Step through the return arch to go back to the Meadow');
      return;
    }
    if (W.player.sky) {
      showToast('Land first to dive');
      return;
    }
    if (W.player.sailing) {
      showToast('Dock Puddle II first to dive (Press B)');
      return;
    }
    const tileX = (W.player.x / T) | 0;
    const tileY = (W.player.y / T) | 0;
    const b = W.B[tileY * N + tileX];
    const unlocked = currentChapterRef.current >= MERFOLK_UNLOCK_CHAPTER || lullabyDoneRef.current;

    if (W.player.dive) {
      merfolkTransformStateRef.current = null;
      setActiveMerfolkTransform(false);
      startDiveTransition('up', () => {
        spawnWorldPopup(W.player.x, W.player.y - 22, '🌊 Surfaced!', '#b8f2ff');
        showToast(
          unlocked
            ? 'Surfaced to the air — back on your feet! 🌊'
            : 'Surfaced safely for fresh air! 🌊'
        );
      });
    } else if (b < 2) {
      if (!unlocked && W.player.o2 < 15) {
        showToast('Catch your breath first!');
        return;
      }
      if (unlocked && playerLookRef.current.merfolkTransformOn !== false) {
        merfolkTransformStateRef.current = { phase: 'bubbles', progress: 0 };
        setActiveMerfolkTransform(true);
      } else {
        executeDiveDownNow();
      }
    } else {
      showToast('Swim into water to dive');
    }
  };
  diveFnRef.current = handleDiveToggle;

  const isNearSurfaceWater = (px: number, py: number, radiusTiles = 2): boolean => {
    const W = worldRef.current;
    if (W.player.house || W.player.sky || W.player.dive || W.player.glowdeep || W.player.moonroad) return false;
    const cx = Math.max(0, Math.min(N - 1, (px / T) | 0));
    const cy = Math.max(0, Math.min(N - 1, (py / T) | 0));
    for (let oy = -radiusTiles; oy <= radiusTiles; oy++) {
      for (let ox = -radiusTiles; ox <= radiusTiles; ox++) {
        const nx = cx + ox;
        const ny = cy + oy;
        if (nx >= 1 && ny >= 1 && nx < N - 1 && ny < N - 1 && W.B[ny * N + nx] < 2) {
          return true;
        }
      }
    }
    return false;
  };

  const findNearestOpenWaterPoint = (px: number, py: number, maxRadiusTiles = 8): { x: number; y: number } | null => {
    const W = worldRef.current;
    const cx = Math.max(1, Math.min(N - 2, (px / T) | 0));
    const cy = Math.max(1, Math.min(N - 2, (py / T) | 0));
    if (W.B[cy * N + cx] < 2) return { x: px, y: py };
    for (let r = 1; r <= maxRadiusTiles; r++) {
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          if (Math.abs(ox) !== r && Math.abs(oy) !== r) continue;
          const nx = cx + ox;
          const ny = cy + oy;
          if (nx >= 2 && ny >= 2 && nx < N - 2 && ny < N - 2 && W.B[ny * N + nx] < 2) {
            return { x: nx * T + T * 0.5, y: ny * T + T * 0.5 };
          }
        }
      }
    }
    return null;
  };

  const findNearestDryLandPoint = (px: number, py: number, maxRadiusTiles = 4): { x: number; y: number } | null => {
    const W = worldRef.current;
    const cx = Math.max(1, Math.min(N - 2, (px / T) | 0));
    const cy = Math.max(1, Math.min(N - 2, (py / T) | 0));
    for (let r = 0; r <= maxRadiusTiles; r++) {
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          if (r > 0 && Math.abs(ox) !== r && Math.abs(oy) !== r) continue;
          const nx = cx + ox;
          const ny = cy + oy;
          if (
            nx >= 1 &&
            ny >= 1 &&
            nx < N - 1 &&
            ny < N - 1 &&
            W.B[ny * N + nx] >= 2 &&
            !isSurfaceSolidDk(W.DK[ny * N + nx])
          ) {
            return { x: nx * T + T * 0.5, y: ny * T + T * 0.5 };
          }
        }
      }
    }
    return null;
  };

  const launchPuddleIIAt = (wx: number, wy: number, message: string) => {
    const W = worldRef.current;
    W.player.house = false;
    W.player.sky = false;
    W.player.dive = false;
    W.player.glowdeep = false;
    W.player.moonroad = false;
    W.player.outdoorPose = null;
    W.player.housePose = null;
    W.player.isFlying = false;
    W.player.groundFlightEnabled = false;
    W.player.isGliding = false;
    W.player.isWingFlapping = false;
    W.player.swim = false;
    W.player.wasSwimming = false;
    W.player.sailing = true;
    W.player.moveTarget = null;
    W.player.z = 0;
    W.player.vz = 0;
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.x = wx;
    W.player.y = wy;
    W.companionPos.x = wx + 18;
    W.companionPos.y = wy - 10;
    spawnMagicRing(W.magicRings, { x: wx, y: wy + 4, m: 0.72, r: 84, c: '#d8f6ff' });
    spawnWorldPopup(wx, wy - 28, '⛵ Puddle II!', '#ffe08a');
    audio.chime();
    audio.pop();
    setPlayerPos({
      x: wx,
      y: wy,
      sky: false,
      dive: false,
      swim: false,
      sailing: true,
      canSail: true,
      flying: false,
      glowdeep: false,
      moonroad: false,
      house: false,
      houseFloorY: 0,
    });
    showToast(message);
  };

  const handleSailToggle = () => {
    const W = worldRef.current;
    if (W.player.realmTransition || merfolkTransformStateRef.current || winxTransformStateRef.current) return;
    if (W.player.house || W.player.sky || W.player.dive || W.player.glowdeep || W.player.moonroad) {
      showToast('Head to the surface shoreline or Driftwood Dock to sail');
      return;
    }
    audio.init();
    if (W.player.sailing) {
      W.player.sailing = false;
      const land = findNearestDryLandPoint(W.player.x, W.player.y, 2);
      if (land) {
        W.player.x = land.x;
        W.player.y = land.y;
        W.player.vx = 0;
        W.player.vy = 0;
        W.player.swim = false;
        W.player.wasSwimming = false;
        spawnWorldPopup(land.x, land.y - 24, '⚓ Docked!', '#f5deb3');
        showToast('⚓ Docked the Puddle II safely ashore!');
      } else {
        W.player.swim = true;
        W.player.wasSwimming = true;
        spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.56, r: 48, c: '#b8f2ff' });
        spawnWorldPopup(W.player.x, W.player.y - 24, '⚓ Anchored!', '#b8f2ff');
        showToast('⚓ Dropped anchor — swimming beside Puddle II.');
      }
      audio.pop();
      setPlayerPos((prev) => ({
        ...prev,
        x: W.player.x,
        y: W.player.y,
        sailing: false,
        swim: W.player.swim,
        canSail: true,
      }));
      return;
    }

    const nearBarnacle = activeNpcRef.current?.n === 'Captain Barnacle';
    if (!isNearSurfaceWater(W.player.x, W.player.y, 2) && !nearBarnacle) {
      showToast('Walk near any beach, dock, or water edge to board Puddle II ⛵');
      return;
    }
    const waterSpot = findNearestOpenWaterPoint(W.player.x, W.player.y, nearBarnacle ? 14 : 6);
    if (!waterSpot) {
      showToast('No open water nearby to launch Puddle II');
      return;
    }
    launchPuddleIIAt(
      waterSpot.x,
      waterSpot.y,
      '⛵ All aboard the Puddle II! Use WASD to steer · Shift for full sail · B or ⚓ Dock to disembark.'
    );
  };
  sailFnRef.current = handleSailToggle;

  const handleBoardPuddleII = () => {
    setActiveModal('none');
    const dd = WORLD_ANCHORS.towns.driftwoodDock;
    const dockWater =
      findNearestOpenWaterPoint(dd.tx * T + T * 0.5, (dd.ty + 6) * T + T * 0.5, 16) ||
      findNearestOpenWaterPoint(worldRef.current.player.x, worldRef.current.player.y, 16);
    if (!dockWater) {
      showToast('Could not locate harbor water nearby');
      return;
    }
    const W = worldRef.current;
    W.player.dx = -0.3;
    W.player.dy = 0.95;
    launchPuddleIIAt(
      dockWater.x,
      dockWater.y,
      '⛵ Set sail aboard the Puddle II! Tidepool Atoll lies southwest across the open sea.'
    );
    snapCamera();
  };

  const handleFastSailAtoll = () => {
    setActiveModal('none');
    const atoll = WORLD_ANCHORS.towns.tidepoolHaven;
    const atollWater =
      findNearestOpenWaterPoint(atoll.tx * T + T * 0.5, (atoll.ty - 5) * T + T * 0.5, 18) ||
      { x: atoll.tx * T + T * 0.5, y: atoll.ty * T + T * 0.5 };
    const W = worldRef.current;
    W.player.dx = 0;
    W.player.dy = 1;
    // Mark Tidepool Haven visited so Captain's Mate badge unlocks naturally
    const havenTown = W.towns.find((t) => t.n === 'Tidepool Haven');
    if (havenTown) havenTown.vis = 1;
    triggerRealmFlash('#b8f2ff', 0.42);
    launchPuddleIIAt(
      atollWater.x,
      atollWater.y,
      '🧭 Fair winds brought the Puddle II to Tidepool Atoll! Steer onto the shore or press B to dock.'
    );
    snapCamera();
    evaluateStoryProgress();
    checkAchFnRef.current();
  };

  // Detect nearby Surface Entrance / Mochi's House Door / Realm Return Arch
  const getNearbyPortal = () => {
    const W = worldRef.current;
    if (W.player.house) {
      if (Math.hypot(W.player.x - HOUSE_DOOR_POS.x, W.player.y - HOUSE_DOOR_POS.y) < 66) {
        return {
          id: 'from_mochi_house' as const,
          label: 'Step Outside',
          icon: '🚪',
          locked: false,
        };
      }
      return null;
    }
    if (!W.player.sky && !W.player.dive && !W.player.glowdeep && !W.player.moonroad) {
      if (
        W.playerHomePortal &&
        Math.hypot(W.player.x - W.playerHomePortal.doorX, W.player.y - W.playerHomePortal.doorY) < 60
      ) {
        return {
          id: 'to_mochi_house' as const,
          label: `Enter ${playerLookRef.current.name || 'Mochi'}'s House`,
          icon: '🏡',
          locked: false,
        };
      }
      if (W.glowdeepPortal && Math.hypot(W.player.x - W.glowdeepPortal.x, W.player.y - W.glowdeepPortal.y) < 64) {
        return {
          id: 'to_glowdeep' as const,
          label: W.glowdeepPortal.open ? 'Enter Glowdeep' : 'Sealed Roots (Ch. 9)',
          icon: '🍄',
          locked: !W.glowdeepPortal.open,
        };
      }
      if (W.moonGatePortal && Math.hypot(W.player.x - W.moonGatePortal.x, W.player.y - W.moonGatePortal.y) < 64) {
        return {
          id: 'to_moonroad' as const,
          label: W.moonGatePortal.open ? 'Enter Moon Road' : 'Silver Gate (Ch. 7)',
          icon: '🌙',
          locked: !W.moonGatePortal.open,
        };
      }
    } else if (W.player.glowdeep) {
      const rx = GLOWDEEP_RETURN_TILE.x * T + T / 2;
      const ry = GLOWDEEP_RETURN_TILE.y * T + T / 2;
      if (Math.hypot(W.player.x - rx, W.player.y - ry) < 64) {
        return { id: 'from_glowdeep' as const, label: 'Ascend to Meadow', icon: '🌿', locked: false };
      }
    } else if (W.player.moonroad) {
      const rx = MOONROAD_RETURN_TILE.x * T + T / 2;
      const ry = MOONROAD_RETURN_TILE.y * T + T / 2;
      if (Math.hypot(W.player.x - rx, W.player.y - ry) < 64) {
        return { id: 'from_moonroad' as const, label: 'Return to Meadow', icon: '🌿', locked: false };
      }
    }
    return null;
  };

  const standUpFromOutdoorPose = (silent = false) => {
    const W = worldRef.current;
    const pose = W.player.outdoorPose;
    if (!pose) return;
    W.player.x = pose.exitX;
    W.player.y = pose.exitY;
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.z = 0;
    W.player.vz = 0;
    W.player.moveTarget = null;
    W.player.outdoorPose = null;
    hudSyncRef.current.townActionKey = '';
    if (!silent) {
      audio.pop();
    }
  };

  const standUpFromHousePose = (silent = false) => {
    const W = worldRef.current;
    const pose = W.player.housePose;
    if (!pose) return;
    W.player.x = pose.exitX;
    W.player.y = pose.exitY;
    W.player.houseFloorY = pose.exitFloorY ?? resolveHouseElevation(pose.exitX, pose.exitY, W.player.houseFloorY || 0);
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.z = 0;
    W.player.vz = 0;
    W.player.moveTarget = null;
    W.player.housePose = null;
    // Stop continuous sustained loops cleanly when stepping away
    W.houseLiveEffects.harpPlayUntil = 0;
    W.houseLiveEffects.easelPaintUntil = 0;
    W.houseLiveEffects.feastToastUntil = 0;
    W.houseLiveEffects.matchaSipUntil = 0;
    W.houseLiveEffects.telescopeGazeUntil = 0;
    pendingHouseTargetRef.current = null;
    houseWaypointsRef.current = [];
    hudSyncRef.current.houseItemId = null;
    setHousePose(null);
    setHousePanelMode((prev) => (prev === 'telescope' || prev === 'bookshelf' ? 'none' : prev));
    if (!silent) {
      audio.pop();
    }
  };
  standUpHouseFnRef.current = () => standUpFromHousePose(false);

  const enterHousePoseFromItem = (
    item: HouseInteractable,
    opts?: {
      durationMs?: number;
      onCompleteModal?: HousePoseState['onCompleteModal'];
      onCompleteMirrorKind?: HousePoseState['onCompleteMirrorKind'];
    }
  ) => {
    if (!item.poseSpot) return;
    const W = worldRef.current;
    const ps = item.poseSpot;
    const targetFloorY = ps.exitFloorY ?? item.floorY ?? 0;
    const startedAt = Date.now();
    const nextPose: HousePoseState = {
      mode: ps.mode,
      spotId: item.id,
      label: item.label,
      icon: item.icon,
      x: (HOUSE_ORIGIN_TX + ps.localX) * T,
      y: (HOUSE_ORIGIN_TZ + ps.localZ) * T,
      elevationY: ps.elevationY,
      facingYaw: ps.facingYaw,
      exitX: (HOUSE_ORIGIN_TX + ps.exitLocalX) * T,
      exitY: (HOUSE_ORIGIN_TZ + ps.exitLocalZ) * T,
      exitFloorY: targetFloorY,
      startedAt,
      expiresAt: opts?.durationMs ? startedAt + opts.durationMs : undefined,
      onCompleteModal: opts?.onCompleteModal,
      onCompleteMirrorKind: opts?.onCompleteMirrorKind,
    };
    W.player.housePose = nextPose;
    W.player.houseFloorY = targetFloorY;
    W.player.x = nextPose.x;
    W.player.y = nextPose.y;
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.z = 0;
    W.player.vz = 0;
    W.player.dash = 0;
    W.player.moveTarget = null;
    W.player.isMoving = false;
    W.player.dx = -Math.sin(ps.facingYaw);
    W.player.dy = -Math.cos(ps.facingYaw);
    if (Math.abs(W.player.dx) > 0.12) W.player.face = W.player.dx > 0 ? 1 : -1;
    housePoseEnteredAtRef.current = performance.now();
    setHousePose(nextPose);
  };

  const setHouseAutoRoute = (targetX: number, targetY: number, targetFloorY = 0) => {
    const W = worldRef.current;
    const curFloor = W.player.houseFloorY || 0;
    const isCrossUp = curFloor < 1.5 && targetFloorY >= 2.0;
    const isCrossDown = curFloor >= 2.0 && targetFloorY < 1.5;
    if (isCrossUp) {
      houseWaypointsRef.current = [
        { x: HOUSE_STAIR_ANCHOR.topX, y: HOUSE_STAIR_ANCHOR.topY },
        { x: HOUSE_STAIR_ANCHOR.galleryMidX, y: HOUSE_STAIR_ANCHOR.galleryMidY },
        { x: targetX, y: targetY },
      ];
      W.player.moveTarget = { x: HOUSE_STAIR_ANCHOR.bottomX, y: HOUSE_STAIR_ANCHOR.bottomY };
    } else if (isCrossDown) {
      houseWaypointsRef.current = [
        { x: HOUSE_STAIR_ANCHOR.topX, y: HOUSE_STAIR_ANCHOR.topY },
        { x: HOUSE_STAIR_ANCHOR.bottomX, y: HOUSE_STAIR_ANCHOR.bottomY },
        { x: targetX, y: targetY },
      ];
      W.player.moveTarget = { x: HOUSE_STAIR_ANCHOR.galleryMidX, y: HOUSE_STAIR_ANCHOR.galleryMidY };
    } else {
      houseWaypointsRef.current = [];
      W.player.moveTarget = { x: targetX, y: targetY };
    }
  };

  // Enter / Exit Full 3D Mochi Manor Estate (10 connected areas across 2 stories)
  const enterHouse3D = (initialRoom?: HouseRoomId) => {
    const W = worldRef.current;
    const dest = initialRoom ? getHouseRoomCenterWorld(initialRoom) : { ...HOUSE_SPAWN_POS, floorY: 0 };
    const nextFloorY = dest.floorY ?? 0;
    W.player.x = dest.x;
    W.player.y = dest.y;
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.dx = 0;
    W.player.dy = -1;
    W.player.dash = 0;
    W.player.moveTarget = null;
    pendingHouseTargetRef.current = null;
    houseWaypointsRef.current = [];
    W.player.sky = false;
    W.player.dive = false;
    W.player.swim = false;
    W.player.sailing = false;
    W.player.wasSwimming = false;
    W.player.glowdeep = false;
    W.player.moonroad = false;
    W.player.house = true;
    W.player.houseFloorY = nextFloorY;
    W.player.housePose = null;
    W.player.outdoorPose = null;
    W.player.isWingFlapping = false;
    W.player.isDivingPose = false;
    W.player.isFlying = false;
    W.player.groundFlightEnabled = false;
    W.player.realmTransition = null;
    W.player.z = 0;
    W.player.vz = 0;
    W.player.jumpCount = 0;
    W.companionPos.x = dest.x - 24;
    W.companionPos.y = dest.y + 8;
    W.touchJoystick.active = false;
    setHousePose(null);
    setHousePanelMode('none');
    snapCamera();
    triggerRealmFlash('#ffe6b8', 0.34);
    setPlayerPos({
      x: dest.x,
      y: dest.y,
      sky: false,
      dive: false,
      swim: false,
      glowdeep: false,
      moonroad: false,
      house: true,
      houseFloorY: nextFloorY,
    });
    audio.chime();
    showToast(`🏡 Welcome inside ${playerLookRef.current.name || 'Mochi'}'s Two-Story 3D Manor!`);
  };

  const exitHouse3D = () => {
    const W = worldRef.current;
    const doorX = W.playerHomePortal?.doorX ?? 136 * T + T / 2;
    const doorY = (W.playerHomePortal?.doorY ?? 133 * T + 12) + 14;
    W.player.house = false;
    W.player.houseFloorY = 0;
    W.player.housePose = null;
    W.player.outdoorPose = null;
    W.player.sky = false;
    W.player.dive = false;
    W.player.glowdeep = false;
    W.player.moonroad = false;
    W.player.swim = false;
    W.player.sailing = false;
    W.player.wasSwimming = false;
    W.player.x = doorX;
    W.player.y = doorY;
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.moveTarget = null;
    pendingHouseTargetRef.current = null;
    activeHouseInspectRef.current = null;
    setActiveHouseInspect(null);
    renderer3DRef.current?.clearHouseInspect();
    houseWaypointsRef.current = [];
    W.player.isWingFlapping = false;
    W.player.isDivingPose = false;
    W.player.isFlying = false;
    W.player.groundFlightEnabled = false;
    W.player.realmTransition = null;
    W.player.z = 0;
    W.player.vz = 0;
    W.player.jumpCount = 0;
    W.houseLiveEffects.harpPlayUntil = 0;
    W.houseLiveEffects.easelPaintUntil = 0;
    W.houseLiveEffects.feastToastUntil = 0;
    W.houseLiveEffects.matchaSipUntil = 0;
    W.houseLiveEffects.telescopeGazeUntil = 0;
    W.houseLiveEffects.mirrorAdmireUntil = 0;
    W.houseLiveEffects.wardrobeOpenUntil = 0;
    W.houseLiveEffects.chinaOpenUntil = 0;
    W.companionPos.x = doorX - 24;
    W.companionPos.y = doorY + 4;
    setHousePose(null);
    setHousePanelMode('none');
    setActiveHouseInteractable(null);
    setHouseNearbyItems([]);
    hudSyncRef.current.houseItemId = null;
    hudSyncRef.current.houseNearbyKey = '';
    snapCamera();
    triggerRealmFlash('#fff5e6', 0.3);
    spawnWorldPopup(doorX, doorY - 22, '🏡 Home Porch', '#ffe875');
    setPlayerPos({
      x: doorX,
      y: doorY,
      sky: false,
      dive: false,
      swim: false,
      glowdeep: false,
      moonroad: false,
      house: false,
      houseFloorY: 0,
    });
    audio.pop();
    showToast('🏡 Stepped onto your front porch on Lantern Isle!');
  };

  const jumpToHouseRoom3D = (room: HouseRoomId) => {
    const W = worldRef.current;
    if (!W.player.house) {
      enterHouse3D(room);
      return;
    }
    const dest = getHouseRoomCenterWorld(room);
    W.player.housePose = null;
    W.player.houseFloorY = dest.floorY ?? 0;
    setHousePose(null);
    setHousePanelMode('none');
    pendingHouseTargetRef.current = null;
    houseWaypointsRef.current = [];
    W.player.x = dest.x;
    W.player.y = dest.y;
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.moveTarget = null;
    W.companionPos.x = dest.x - 22;
    W.companionPos.y = dest.y + 8;
    snapCamera();
    setPlayerPos((prev) => ({
      ...prev,
      x: dest.x,
      y: dest.y,
      house: true,
      houseFloorY: dest.floorY ?? 0,
    }));
    audio.pop();
  };

  const HOUSE_STARGAZE_READINGS = [
    'The Lantern Constellation tilts east — lucky breezes carry drifted bottle notes toward Pearl Reef.',
    'The Silver Harp gleams above Cirrus Castle, inspiring golden melodies on your Song Weaver desk.',
    'Dewdrop Crescent shimmers warmly; newly misted blooms in your Sunroom will flourish quickly.',
    'Comet Whisker arcs past Aurora Reach, heralding bright skies for overland island journeys.',
  ];

  const HOUSE_BOOKSHELF_CHAPTERS = [
    {
      title: 'I. Song of the Cedar Roof',
      body: 'Every fireplace log and patchwork quilt inside Mochi House remembers the songs hummed beneath Lantern Isle’s twilight.',
    },
    {
      title: 'II. Almanac of Sky & Reef',
      body: 'Brew chamomile when stardust falls to double focus; tend Sunroom daisies after rain to harvest sparkling island coins.',
    },
    {
      title: 'III. Kitchen Notes of Pip',
      body: 'Honey cloud muffins rise highest beside a humming copper kettle, while chilled berry parfaits keep a traveler nimble on icy trails.',
    },
    {
      title: 'IV. Coral Tank Chronicles',
      body: 'Every rare fish caught across the five realms swims peacefully inside your saltwater wall reef — sprinkle kelp flakes anytime to watch them dart.',
    },
  ];

  const handleHouseCookItem = (recipe: 'muffin' | 'tart' | 'tea' | 'cocoa' | 'parfait') => {
    const W = worldRef.current;
    const nowMs = Date.now();
    if (W.player.house) {
      const targetStationId: HouseInteractionAction =
        recipe === 'muffin' || recipe === 'tart'
          ? 'bake_muffin'
          : recipe === 'tea' || recipe === 'cocoa'
          ? 'brew_tea'
          : 'icebox_snack';
      const stationItem = HOUSE_INTERACTABLES.find((it) => it.id === targetStationId && it.poseSpot);
      if (stationItem && W.player.housePose?.spotId !== targetStationId) {
        enterHousePoseFromItem(stationItem, { durationMs: 2800 });
      }
    }
    if (recipe === 'muffin') {
      W.houseLiveEffects.ovenBakeUntil = nowMs + 7000;
      setCottageState((prev) => {
        const next = { ...prev, ovenWarm: true };
        cottageStateRef.current = next;
        return next;
      });
      W.player.st = Math.min(100, W.player.st + 25);
      setStamina(Math.round(W.player.st));
      audio.chime();
      showToast('🧁 Baked warm Honey Cloud Muffins in the 3D oven (+25% ⚡)!');
    } else if (recipe === 'tart') {
      W.houseLiveEffects.ovenBakeUntil = nowMs + 7000;
      setCottageState((prev) => {
        const next = { ...prev, ovenWarm: true };
        cottageStateRef.current = next;
        return next;
      });
      W.player.st = Math.min(100, W.player.st + 20);
      W.player.mp = Math.min(100, W.player.mp + 10);
      setStamina(Math.round(W.player.st));
      setMana(Math.round(W.player.mp));
      audio.chime();
      showToast('🫐 Baked Meadow Berry Tart (+20% ⚡, +10% ✨)!');
    } else if (recipe === 'tea') {
      W.houseLiveEffects.kettleSteamUntil = nowMs + 7000;
      W.player.mp = Math.min(100, W.player.mp + 30);
      setMana(Math.round(W.player.mp));
      audio.chime();
      showToast('🫖 Steeped Starlight Chamomile Tea at the copper kettle (+30% ✨)!');
    } else if (recipe === 'cocoa') {
      W.houseLiveEffects.kettleSteamUntil = nowMs + 7000;
      W.player.st = Math.min(100, W.player.st + 15);
      W.player.mp = Math.min(100, W.player.mp + 20);
      setStamina(Math.round(W.player.st));
      setMana(Math.round(W.player.mp));
      audio.chime();
      showToast('☕ Whisked Spiced Starlight Cocoa (+15% ⚡, +20% ✨)!');
    } else {
      W.houseLiveEffects.iceboxOpenUntil = nowMs + 6500;
      W.player.st = Math.min(100, W.player.st + 15);
      W.player.mp = Math.min(100, W.player.mp + 15);
      setStamina(Math.round(W.player.st));
      setMana(Math.round(W.player.mp));
      audio.pop();
      showToast('🍓 Chilled Berry Parfait fresh from the 3D icebox (+15% ⚡ & +15% ✨)!');
    }
  };

  const handleHouseFeedAquarium = () => {
    const W = worldRef.current;
    W.houseLiveEffects.aquariumFeedUntil = Date.now() + 7500;
    W.player.mp = Math.min(100, W.player.mp + 8);
    setMana(Math.round(W.player.mp));
    audio.chime();
    showToast('✨ Sprinkled kelp flakes into the Reef Tank — the fish are darting happily! (+8% ✨)');
  };

  const handleHousePlantSunroom = () => {
    const plots = cottageStateRef.current.gardenPlots || [];
    if (plots.length >= 6) {
      showToast('🌱 All 6 cedar planter pots are full — mist or harvest ready blooms!');
      return;
    }
    const seedPool = ['daisy', 'sky_seed', 'glow_spore', 'ember_blossom'];
    const seedType = seedPool[plots.length % seedPool.length];
    const seedLabel =
      seedType === 'sky_seed'
        ? 'Cirrus Sky Flower'
        : seedType === 'glow_spore'
        ? 'Glowcap Lantern'
        : seedType === 'ember_blossom'
        ? 'Ember Rose'
        : 'Sunny Daisy';
    setCottageState((prev) => {
      const next = {
        ...prev,
        gardenPlots: [...(prev.gardenPlots || []), { seedType, stage: 1, plantedAt: Date.now() }],
      };
      cottageStateRef.current = next;
      return next;
    });
    audio.pop();
    showToast(`🌼 Planted ${seedLabel} in Sunroom pot #${plots.length + 1}!`);
  };

  const handleHouseHarvestSunroom = () => {
    const plots = cottageStateRef.current.gardenPlots || [];
    const readyCount = plots.filter((p) => (p.stage || 1) >= 3).length;
    if (readyCount === 0) {
      showToast('🌱 No blooms are ready yet — mist sprouts with the copper watering can!');
      return;
    }
    let earned = 0;
    for (const p of plots) {
      if ((p.stage || 1) >= 3) {
        earned += p.seedType === 'ember_blossom' ? 16 : p.seedType === 'glow_spore' ? 14 : p.seedType === 'sky_seed' ? 12 : 8;
      }
    }
    setCottageState((prev) => {
      const next = {
        ...prev,
        gardenPlots: (prev.gardenPlots || []).filter((p) => (p.stage || 1) < 3),
      };
      cottageStateRef.current = next;
      return next;
    });
    setCoins((c) => c + earned);
    setTotalCoins((c) => c + earned);
    audio.chime();
    showToast(`🌸 Harvested ${readyCount} radiant Sunroom bloom${readyCount > 1 ? 's' : ''} (+${earned} 🪙)!`);
  };

  const handleHouseDecoClick = (decoId: string) => {
    const target = (cottageStateRef.current.decorationsPlaced || []).find((d) => d.id === decoId);
    if (!target) return;
    const nowMs = Date.now();
    setCottageState((prev) => {
      const next = {
        ...prev,
        lastInteractedFurnitureId: decoId,
        furnitureInteractCount: (prev.furnitureInteractCount || 0) + 1,
        decorationsPlaced: (prev.decorationsPlaced || []).map((d) =>
          d.id === decoId
            ? { ...d, lastInteractedAt: nowMs, interactionCount: (d.interactionCount || 0) + 1 }
            : d
        ),
      };
      cottageStateRef.current = next;
      return next;
    });
    audio.pop();
    showToast(`${target.icon} Admired your ${target.name}!`);
  };

  const handleHouseAction = (action: HouseInteractionAction) => {
    const W = worldRef.current;
    const curCottage = cottageStateRef.current;
    const nowMs = Date.now();
    const poseSpotItem = HOUSE_INTERACTABLES.find((item) => item.id === action && item.poseSpot);

    if (poseSpotItem && W.player.house && W.player.housePose?.spotId === action) {
      standUpFromHousePose();
      return;
    }

    const enterActionPose = (opts?: {
      durationMs?: number;
      onCompleteModal?: HousePoseState['onCompleteModal'];
      onCompleteMirrorKind?: HousePoseState['onCompleteMirrorKind'];
    }) => {
      if (poseSpotItem && W.player.house) {
        enterHousePoseFromItem(poseSpotItem, opts);
      }
    };

    switch (action) {
      case 'exit_house':
        exitHouse3D();
        return;
      case 'toggle_fireplace': {
        enterActionPose({ durationMs: 1700 });
        W.houseLiveEffects.fireplacePokeUntil = nowMs + 2800;
        const nextLit = !(curCottage.fireplaceLit !== false);
        setCottageState((prev) => {
          const next = { ...prev, fireplaceLit: nextLit };
          cottageStateRef.current = next;
          return next;
        });
        audio.pop();
        showToast(nextLit ? '🔥 Stoked crackling logs across the 3D hearth!' : '🔥 Banked the hearth embers.');
        return;
      }
      case 'check_clock': {
        enterActionPose({ durationMs: 1900 });
        W.houseLiveEffects.clockChimeUntil = nowMs + 3400;
        const skyClock = getSkyTimeInfo(W.time, Boolean(settingsRef.current.night));
        const liveW = weatherRef.current.currentWeather;
        audio.chime();
        showToast(`🕰️ Mantel Clock chimes ${skyClock.icon} ${skyClock.label} · ${liveW.icon} ${liveW.name}!`);
        return;
      }
      case 'pet_hearth_cat': {
        if (!activeHouseInspectRef.current) openHouseInspectFnRef.current('hearth_cat');
        enterActionPose({ durationMs: 1800 });
        W.houseLiveEffects.catPetUntil = nowMs + 4200;
        W.player.st = Math.min(100, W.player.st + 8);
        setStamina(Math.round(W.player.st));
        audio.chime();
        const nm = playerLookRef.current.name || 'Mochi';
        const lines = [
          `🐱 Miso stretches beside the fire and purrs warmly at ${nm} (+8% ⚡)!`,
          `🐱 Miso curls around your slippers — she always waits by the hearth for you to come home!`,
          `🐱 Soft purrs rumble through the living room. Miso seems extra happy today!`,
        ];
        showToast(lines[Math.floor(Math.random() * lines.length)]);
        return;
      }
      case 'admire_portrait': {
        if (!activeHouseInspectRef.current) {
          const curRoom = getHouseRoomAt(W.player.x, W.player.y, W.player.houseFloorY || 0);
          openHouseInspectFnRef.current(
            curRoom === 'bedroom' ? 'portrait_keepsake' : curRoom === 'atelier' ? 'portrait_atelier' : 'portrait_royal'
          );
        }
        enterActionPose({ durationMs: 1800 });
        const lk = playerLookRef.current;
        const nm = lk.name || 'Mochi';
        const wingNote = lk.wingStyle && lk.wingStyle !== 'none' ? ' wearing your shimmering wings' : '';
        audio.chime();
        showToast(`🖼️ Painted by the lanternkeepers: "${nm}, the ${lk.sp} who carried morning back home"${wingNote}!`);
        return;
      }
      case 'read_memory_board': {
        if (!activeHouseInspectRef.current) openHouseInspectFnRef.current('memory_board');
        enterActionPose({ durationMs: 2000 });
        const starsGot = W.stars.filter((s) => s.got).length;
        const pearlsGot = W.pearls.filter((p) => p.got).length;
        const feathersGot = W.feathers.filter((f) => f.got).length;
        const doneQ = W.quests.filter((q) => q.st === 2).length;
        audio.pop();
        showToast(
          `📌 Memory Board: ⭐ ${starsGot} stars · 🫧 ${pearlsGot} pearls · 🪶 ${feathersGot} feathers · 📜 ${doneQ} deeds pinned with love!`
        );
        return;
      }
      case 'inspect_keepsakes': {
        if (!activeHouseInspectRef.current) openHouseInspectFnRef.current('keepsake_shelf');
        enterActionPose({ durationMs: 2000 });
        audio.chime();
        const nm = playerLookRef.current.name || 'Mochi';
        const trinkets = [
          `🔮 Snow Globe: Shaken gently, tiny sparkles drift over Lantern Isle’s lighthouse.`,
          `⛵ Sky-Galleon in a Bottle: A miniature ship gifted to ${nm} from Cirrus Harbor!`,
          `🪶 First Golden Feather: Found on your very first gust of wind across the meadow.`,
          `🎀 Ribbon Tin: Holds every festival ribbon and pressed daisy saved from home.`,
          `🍵 Painted Teacup: Chipped on the rim, still ${nm}’s favorite for rainy evenings.`,
        ];
        const idx = (cottageStateRef.current.furnitureInteractCount || 0) % trinkets.length;
        setCottageState((prev) => {
          const next = { ...prev, furnitureInteractCount: (prev.furnitureInteractCount || 0) + 1 };
          cottageStateRef.current = next;
          return next;
        });
        showToast(trinkets[idx]);
        return;
      }
      case 'read_adventure_map': {
        if (!activeHouseInspectRef.current) openHouseInspectFnRef.current('adventure_map');
        enterActionPose({ durationMs: 2000 });
        audio.pop();
        const echoes = W.discoveredEchoIds.size;
        const pages = W.discoveredDiaryPages.size;
        const nm = playerLookRef.current.name || 'Mochi';
        showToast(
          `🗺️ ${nm}’s Atlas: Red wax pins mark every journey — ${echoes} echoes heard & ${pages} diary pages gathered!`
        );
        return;
      }
      case 'inspect_entry_mail': {
        if (!activeHouseInspectRef.current) openHouseInspectFnRef.current('entry_mail_console');
        enterActionPose({ durationMs: 1900 });
        audio.pop();
        const nm = playerLookRef.current.name || 'Mochi';
        const letters = [
          `💌 Postcard from Pip: "Saved you a warm cloud muffin whenever you drop by! — Pip"`,
          `💌 Note from Queen Nimbus: "The Cirrus bells rang brighter on your last visit, ${nm}!"`,
          `💌 Card from Fennel: "Drew you a new treasure map! Only 60% wrong this time! — Fennel"`,
          `💌 Slip from The Moon: "Come share chamomile tea on the Moon Road soon. ♡"`,
        ];
        const idx = Math.floor(Date.now() / 1000) % letters.length;
        showToast(letters[idx]);
        return;
      }
      case 'scrub_laundry': {
        enterActionPose({ durationMs: 2200 });
        W.houseLiveEffects.laundryBubblesUntil = nowMs + 5200;
        audio.pop();
        showToast('🫧 Scrubbing linens in the copper wash basin — fresh soap bubbles rising!');
        return;
      }
      case 'toggle_vinyl': {
        enterActionPose({ durationMs: 1400 });
        const nextPlaying = !curCottage.vinylPlaying;
        setCottageState((prev) => {
          const next = { ...prev, vinylPlaying: nextPlaying };
          cottageStateRef.current = next;
          return next;
        });
        audio.chime();
        showToast(nextPlaying ? '💿 Dropped the needle on the vinyl player — warm lo-fi notes fill the den!' : '💿 Lifted the tonearm from the record.');
        return;
      }
      case 'toggle_chest': {
        enterActionPose({ durationMs: 1600 });
        const nextOpen = !curCottage.atticChestOpen;
        setCottageState((prev) => {
          const next = { ...prev, atticChestOpen: nextOpen };
          cottageStateRef.current = next;
          return next;
        });
        audio.chime();
        showToast(nextOpen ? '🗝️ Swung open the Heirloom Chest — golden keepsakes shimmer inside!' : '🗝️ Closed the Heirloom Chest gently.');
        return;
      }
      case 'sit_patio': {
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 16);
        setStamina(Math.round(W.player.st));
        audio.pop();
        showToast('⛱️ Relaxing beneath the wisteria pergola on the Sunlit Patio (+16% ⚡)!');
        return;
      }
      case 'grill_patio': {
        enterActionPose({ durationMs: 2100 });
        W.houseLiveEffects.grillHotUntil = nowMs + 6500;
        W.player.st = Math.min(100, W.player.st + 12);
        setStamina(Math.round(W.player.st));
        audio.pop();
        showToast('🔥 Sizzling fresh honey-glazed skewers on the patio grill (+12% ⚡)!');
        return;
      }
      case 'play_piano': {
        enterActionPose();
        W.houseLiveEffects.musicNotesUntil = nowMs + 7000;
        W.player.mp = Math.min(100, W.player.mp + 8);
        setMana(Math.round(W.player.mp));
        audio.playMusicBox(curCottage.musicBoxSong);
        setCottageState((prev) => {
          const next = { ...prev, furnitureInteractCount: (prev.furnitureInteractCount || 0) + 1 };
          cottageStateRef.current = next;
          return next;
        });
        showToast('🎹 Playing sunlit arpeggios on the Parlour Piano (+8% ✨)!');
        return;
      }
      case 'play_music_box': {
        enterActionPose({ durationMs: 2300 });
        W.houseLiveEffects.musicNotesUntil = nowMs + 6500;
        audio.playMusicBox(curCottage.musicBoxSong);
        setCottageState((prev) => {
          const next = { ...prev, furnitureInteractCount: (prev.furnitureInteractCount || 0) + 1 };
          cottageStateRef.current = next;
          return next;
        });
        showToast('🎠 Wound the Carousel Music Box — chiming your Song Weaver melody!');
        return;
      }
      case 'lounge_sofa':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 15);
        W.player.mp = Math.min(100, W.player.mp + 10);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🛋️ Seated on the Cloud Sofa (+⚡ & +✨ regenerating)!');
        return;
      case 'sit_hearth_chair':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 12);
        W.player.mp = Math.min(100, W.player.mp + 10);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🪑 Curled up by the warm brick hearth (+⚡ & +✨)!');
        return;
      case 'sit_cushion':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 10);
        W.player.mp = Math.min(100, W.player.mp + 10);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🟣 Perched cozily on the Velvet Floor Cushion (+10% ⚡ & +10% ✨)!');
        return;
      case 'bake_muffin':
        enterActionPose({ durationMs: 2800 });
        handleHouseCookItem('muffin');
        setHousePanelMode('kitchen');
        return;
      case 'brew_tea':
        enterActionPose({ durationMs: 2800 });
        handleHouseCookItem('tea');
        setHousePanelMode('kitchen');
        return;
      case 'open_pantry':
        enterActionPose({ durationMs: 2200 });
        W.houseLiveEffects.pantryBounceUntil = nowMs + 4000;
        W.player.st = Math.min(100, W.player.st + 8);
        W.player.mp = Math.min(100, W.player.mp + 6);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        setHousePanelMode('kitchen');
        audio.pop();
        showToast('🫙 Sorted the Pantry & Spice Shelf jars!');
        return;
      case 'icebox_snack':
        enterActionPose({ durationMs: 2600 });
        handleHouseCookItem('parfait');
        setHousePanelMode('kitchen');
        return;
      case 'sit_kitchen':
      case 'sit_dining_west':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 12);
        W.player.mp = Math.min(100, W.player.mp + 8);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🥐 Seated at the Cedar Dining Table (+12% ⚡, +8% ✨)!');
        return;
      case 'rest_bed':
        enterActionPose();
        W.player.st = 100;
        W.player.mp = 100;
        W.player.o2 = 100;
        setStamina(100);
        setMana(100);
        setAir(100);
        audio.chime();
        showToast('🛏️ Tucked into the Patchwork Bed — sleeping soundly!');
        return;
      case 'toggle_lamp': {
        enterActionPose({ durationMs: 1200 });
        const nextLamp = !(curCottage.lampOn !== false);
        setCottageState((prev) => {
          const next = { ...prev, lampOn: nextLamp };
          cottageStateRef.current = next;
          return next;
        });
        audio.pop();
        showToast(nextLamp ? '💡 Switched on the amber bedside lamp!' : '💡 Dimmed the bedroom for stargazing.');
        return;
      }
      case 'open_wardrobe':
        enterActionPose({ durationMs: 1100, onCompleteModal: 'wardrobe' });
        W.houseLiveEffects.wardrobeOpenUntil = nowMs + 4200;
        audio.pop();
        showToast('👒 Swinging open the Carved Oak Wardrobe...');
        return;
      case 'use_dresser':
        enterActionPose({
          durationMs: 1150,
          onCompleteModal: 'mirror',
          onCompleteMirrorKind: 'vanity_pearl',
        });
        W.houseLiveEffects.mirrorSplashUntil = nowMs + 3500;
        W.houseLiveEffects.mirrorAdmireUntil = nowMs + 6000;
        W.player.st = Math.min(100, W.player.st + 10);
        W.player.mp = Math.min(100, W.player.mp + 10);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('🪞 Stepping up to the Pearl Vanity Mirror (+10% ⚡ & +10% ✨)...');
        return;
      case 'sit_bedroom_pouf':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 10);
        W.player.mp = Math.min(100, W.player.mp + 12);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🌙 Resting on the Velvet Moon Pouf (+10% ⚡ & +12% ✨)!');
        return;
      case 'open_songweaver':
        enterActionPose({ durationMs: 1050, onCompleteModal: 'songweaver' });
        W.houseLiveEffects.scrollCraftUntil = nowMs + 3200;
        audio.pop();
        showToast('🎼 Sitting down at the Song Weaver Desk...');
        return;
      case 'sit_study':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 8);
        W.player.mp = Math.min(100, W.player.mp + 14);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('📖 Reading at the Study Writing Desk (+14% ✨ Mana)!');
        return;
      case 'read_book': {
        enterActionPose();
        W.player.mp = Math.min(100, W.player.mp + 8);
        setMana(Math.round(W.player.mp));
        setHousePanelIndex((prev) => (prev + 1) % HOUSE_BOOKSHELF_CHAPTERS.length);
        setHousePanelMode('bookshelf');
        audio.chime();
        showToast('📚 Pulled an Archipelago folio from the study shelf (+8% ✨)!');
        return;
      }
      case 'spin_globe':
        enterActionPose({ durationMs: 2400 });
        W.houseLiveEffects.globeSpinUntil = nowMs + 5000;
        W.houseLiveEffects.musicNotesUntil = nowMs + 4200;
        W.player.mp = Math.min(100, W.player.mp + 14);
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('🔮 Spun the Crystal Armillary Globe — rings humming (+14% ✨)!');
        return;
      case 'craft_scroll':
        enterActionPose({ durationMs: 2800 });
        W.houseLiveEffects.scrollCraftUntil = nowMs + 4500;
        W.player.mp = Math.min(100, W.player.mp + 12);
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('📜 Inking a fresh Starlight Calligraphy Scroll (+12% ✨)!');
        return;
      case 'stargaze': {
        enterActionPose();
        W.houseLiveEffects.telescopeGazeUntil = nowMs + 120000;
        W.player.mp = Math.min(100, W.player.mp + 12);
        setMana(Math.round(W.player.mp));
        setHousePanelMode('telescope');
        audio.chime();
        showToast('🔭 Peering through the Brass Observatory Telescope — tap Eyepiece to zoom skies!');
        return;
      }
      case 'read_starmap': {
        enterActionPose({ durationMs: 2400 });
        W.houseLiveEffects.orrerySpinUntil = nowMs + 5000;
        const nextForecast = getWeatherForecast(weatherRef.current.currentWeather.id, weatherRef.current.weatherTimer || 30, 1)[0];
        const skyInfo = getSkyTimeInfo(W.time, Boolean(settingsRef.current.night));
        W.player.mp = Math.min(100, W.player.mp + 10);
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast(
          `🗺️ Brass Orrery (${skyInfo.icon} ${skyInfo.label}): ${nextForecast.weather.icon} ${nextForecast.weather.name} in ~${Math.max(1, Math.round(nextForecast.startsInSec))}s (+10% ✨)`
        );
        return;
      }
      case 'sit_observatory':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 12);
        W.player.mp = Math.min(100, W.player.mp + 15);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('✨ Gazing out from the Observatory Loft Pouf (+12% ⚡ & +15% ✨)!');
        return;
      case 'water_sunroom': {
        enterActionPose({ durationMs: 3000 });
        W.houseLiveEffects.wateringCanUntil = nowMs + 5200;
        if (!curCottage.gardenPlots || curCottage.gardenPlots.length === 0) {
          handleHousePlantSunroom();
          return;
        }
        const grownCount = curCottage.gardenPlots.filter((p) => (p.stage || 1) < 3).length;
        if (grownCount > 0) {
          setCottageState((prev) => {
            const next = {
              ...prev,
              gardenPlots: prev.gardenPlots.map((p) => ({
                ...p,
                stage: Math.min(3, (p.stage || 1) + 1),
              })),
            };
            cottageStateRef.current = next;
            return next;
          });
          audio.chime();
          showToast('🚿 Pouring copper watering can mist over every 3D sunroom sprout!');
        } else {
          handleHouseHarvestSunroom();
        }
        return;
      }
      case 'open_sunroom': {
        enterActionPose({ durationMs: 2200 });
        const plots = curCottage.gardenPlots || [];
        if (plots.some((p) => (p.stage || 1) >= 3)) {
          handleHouseHarvestSunroom();
        } else if (plots.length < 6) {
          handleHousePlantSunroom();
        } else {
          W.houseLiveEffects.wateringCanUntil = nowMs + 4800;
          setCottageState((prev) => {
            const next = {
              ...prev,
              gardenPlots: prev.gardenPlots.map((p) => ({
                ...p,
                stage: Math.min(3, (p.stage || 1) + 1),
              })),
            };
            cottageStateRef.current = next;
            return next;
          });
          audio.chime();
          showToast('🌱 Tended & misted every cedar planter pot in the 3D Sunroom!');
        }
        return;
      }
      case 'sit_sunroom':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 12);
        W.player.mp = Math.min(100, W.player.mp + 12);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🌿 Resting on the sunlit Conservatory Bench (+12% ⚡ & +12% ✨)!');
        return;
      case 'sit_swing':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 14);
        W.player.mp = Math.min(100, W.player.mp + 12);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🪴 Swaying gently in the Hanging Rattan Swing Chair (+14% ⚡ & +12% ✨)!');
        return;
      case 'touch_birdbath':
        enterActionPose({ durationMs: 2300 });
        W.houseLiveEffects.birdbathRippleUntil = nowMs + 4600;
        W.houseLiveEffects.mirrorSplashUntil = nowMs + 4200;
        W.player.st = Math.min(100, W.player.st + 12);
        W.player.mp = Math.min(100, W.player.mp + 10);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('⛲ Rippled cool crystal water in the Conservatory Birdbath (+12% ⚡ & +10% ✨)!');
        return;
      case 'open_aquarium':
        enterActionPose({ durationMs: 2800 });
        handleHouseFeedAquarium();
        return;
      case 'soak_tub': {
        enterActionPose();
        if (curCottage.tubFilled === false) {
          setCottageState((prev) => {
            const next = { ...prev, tubFilled: true };
            cottageStateRef.current = next;
            return next;
          });
        }
        W.player.st = Math.min(100, W.player.st + 35);
        W.player.mp = Math.min(100, W.player.mp + 10);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('🛁 Soaking in steaming lavender cedar bathwater (+35% ⚡ & +10% ✨)!');
        return;
      }
      case 'toggle_bubbles': {
        const nextBubbles = !curCottage.bubbleBath;
        setCottageState((prev) => {
          const next = { ...prev, tubFilled: true, bubbleBath: nextBubbles };
          cottageStateRef.current = next;
          return next;
        });
        audio.pop();
        showToast(nextBubbles ? '🫧 Swirled iridescent lavender bubbles into the tub!' : '🛁 Cleared the bubble foam.');
        return;
      }
      case 'toggle_tub': {
        const nextFilled = !(curCottage.tubFilled !== false);
        if (!nextFilled && W.player.housePose?.spotId === 'soak_tub') {
          standUpFromHousePose(true);
        }
        setCottageState((prev) => {
          const next = { ...prev, tubFilled: nextFilled };
          cottageStateRef.current = next;
          return next;
        });
        audio.pop();
        showToast(nextFilled ? '🚿 Filled the cedar soaking tub with warm lavender water!' : '🚿 Drained the cedar tub.');
        return;
      }
      case 'sit_bath':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 10);
        W.player.mp = Math.min(100, W.player.mp + 8);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🪑 Resting on the warm Cedar Bath Stool (+10% ⚡, +8% ✨)!');
        return;
      case 'freshen_mirror':
        enterActionPose({
          durationMs: 1200,
          onCompleteModal: 'mirror',
          onCompleteMirrorKind: 'bath_gold',
        });
        W.houseLiveEffects.mirrorSplashUntil = nowMs + 4200;
        W.houseLiveEffects.mirrorAdmireUntil = nowMs + 6000;
        W.player.st = Math.min(100, W.player.st + 10);
        W.player.mp = Math.min(100, W.player.mp + 5);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('🪞 Splashing cool water at the Gilded Bathhouse Mirror...');
        return;
      case 'admire_full_mirror':
        enterActionPose({
          durationMs: 1150,
          onCompleteModal: 'mirror',
          onCompleteMirrorKind: 'atelier_full',
        });
        W.houseLiveEffects.mirrorAdmireUntil = nowMs + 6500;
        W.player.mp = Math.min(100, W.player.mp + 10);
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('🪞 Striking a pose before the Full-Length Atelier Cheval Mirror...');
        return;
      case 'dining_feast':
        enterActionPose();
        W.houseLiveEffects.feastToastUntil = nowMs + 120000;
        W.player.st = Math.min(100, W.player.st + 32);
        W.player.mp = Math.min(100, W.player.mp + 18);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('🍰 Dining at the Banquet Hall Feast (+32% ⚡, +18% ✨)!');
        return;
      case 'sit_dining_chair':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 14);
        W.player.mp = Math.min(100, W.player.mp + 10);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🪑 Seated on a crimson velvet banquet chair (+14% ⚡, +10% ✨)!');
        return;
      case 'admire_china':
        enterActionPose({ durationMs: 2400 });
        W.houseLiveEffects.chinaOpenUntil = nowMs + 4800;
        W.player.mp = Math.min(100, W.player.mp + 12);
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('🏺 Opened the glass China Hutch to admire heirloom porcelain (+12% ✨)!');
        return;
      case 'paint_easel':
        enterActionPose();
        W.houseLiveEffects.easelPaintUntil = nowMs + 120000;
        W.houseLiveEffects.easelStrokeCount = (W.houseLiveEffects.easelStrokeCount || 0) + 1;
        W.player.mp = Math.min(100, W.player.mp + 20);
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('🎨 Painting sunlit meadow strokes on the Atelier canvas (+20% ✨)!');
        return;
      case 'lounge_atelier':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 18);
        W.player.mp = Math.min(100, W.player.mp + 12);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🛋️ Reclining on the Atelier Velvet Fainting Chaise (+18% ⚡, +12% ✨)!');
        return;
      case 'play_harp':
        enterActionPose();
        W.houseLiveEffects.harpPlayUntil = nowMs + 120000;
        W.houseLiveEffects.musicNotesUntil = nowMs + 7000;
        W.player.mp = Math.min(100, W.player.mp + 16);
        setMana(Math.round(W.player.mp));
        audio.playMusicBox(curCottage.musicBoxSong);
        showToast('🎻 Strumming celestial chords across the Golden Concert Harp (+16% ✨)!');
        return;
      case 'drink_matcha':
        enterActionPose();
        W.houseLiveEffects.matchaSipUntil = nowMs + 120000;
        W.houseLiveEffects.kettleSteamUntil = nowMs + 120000;
        W.player.st = Math.min(100, W.player.st + 18);
        W.player.mp = Math.min(100, W.player.mp + 28);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.chime();
        showToast('🍵 Sipping emerald Ujicha matcha in the Moonlight Tea Loft (+18% ⚡, +28% ✨)!');
        return;
      case 'sit_tea_loft':
        enterActionPose();
        W.player.st = Math.min(100, W.player.st + 16);
        W.player.mp = Math.min(100, W.player.mp + 16);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        audio.pop();
        showToast('🌙 Lounging beneath skylight moonbeams on the Tea Loft Daybed (+16% ⚡, +16% ✨)!');
        return;
      case 'toggle_incense': {
        enterActionPose({ durationMs: 1500 });
        const nextIncense = !(curCottage.incenseLit !== false);
        setCottageState((prev) => {
          const next = { ...prev, incenseLit: nextIncense };
          cottageStateRef.current = next;
          return next;
        });
        if (nextIncense) {
          W.player.mp = Math.min(100, W.player.mp + 12);
          setMana(Math.round(W.player.mp));
        }
        audio.pop();
        showToast(nextIncense ? '🪔 Lit fragrant Lavender Cedar Incense in the Spa (+12% ✨)!' : '🪔 Banked the aromatic spa incense.');
        return;
      }
    }
  };
  houseActionFnRef.current = handleHouseAction;

  const pickUpHouseCarryItem = (itemId: string) => {
    const def = HOUSE_CARRY_ITEMS.find((i) => i.id === itemId);
    if (!def) return;
    setCottageState((prev) => {
      const next = { ...prev, carriedItem: itemId };
      cottageStateRef.current = next;
      return next;
    });
    audio.pop();
    showToast(`${def.icon} Picked up ${def.name} — [E] Place down · [R] ${def.useLabel} · [Q] Return`);
  };
  const placeDownHouseCarryItem = () => {
    const W = worldRef.current;
    const carriedId = cottageStateRef.current.carriedItem;
    if (!carriedId) return;
    const def = HOUSE_CARRY_ITEMS.find((i) => i.id === carriedId);
    const lx = W.player.x / T - HOUSE_ORIGIN_TX;
    const lz = W.player.y / T - HOUSE_ORIGIN_TZ;
    const yaw = renderer3DRef.current
      ? renderer3DRef.current.getPlayerFacingYaw()
      : Math.hypot(W.player.dx || 0, W.player.dy || 0) > 0.01
        ? Math.atan2(W.player.dx, W.player.dy)
        : 0;
    const dropPos = computeHouseDropPlacement(lx, lz, W.player.houseFloorY || 0, yaw);
    setCottageState((prev) => {
      const next = {
        ...prev,
        carriedItem: null,
        houseItemPositions: { ...(prev.houseItemPositions || {}), [carriedId]: dropPos },
      };
      cottageStateRef.current = next;
      return next;
    });
    audio.pop();
    showToast(def ? `${def.icon} Placed ${def.name} right there!` : 'Placed item down!');
  };
  const useCarriedHouseItem = () => {
    const W = worldRef.current;
    const carriedId = cottageStateRef.current.carriedItem;
    if (!carriedId) return;
    const def = HOUSE_CARRY_ITEMS.find((i) => i.id === carriedId);
    if (!def) return;
    W.houseLiveEffects.carryUseUntil = Date.now() + 1400;
    if (def.useVerb === 'steam') {
      W.player.st = Math.min(100, W.player.st + 8);
      setStamina(Math.round(W.player.st));
    }
    audio.chime();
    showToast(`${def.icon} ${def.useMessage}`);
  };
  const returnCarriedHouseItem = () => {
    const carriedId = cottageStateRef.current.carriedItem;
    if (!carriedId) return;
    const def = HOUSE_CARRY_ITEMS.find((i) => i.id === carriedId);
    setCottageState((prev) => {
      const nextPos = { ...(prev.houseItemPositions || {}) };
      delete nextPos[carriedId];
      const next = { ...prev, carriedItem: null, houseItemPositions: nextPos };
      cottageStateRef.current = next;
      return next;
    });
    audio.pop();
    showToast(def ? `${def.icon} Returned ${def.name} to its spot!` : 'Returned item!');
  };
  const openHouseInspect = (entryOrId: HouseInspectEntry | string) => {
    const entry = typeof entryOrId === 'string' ? getHouseInspectEntry(entryOrId) : entryOrId;
    if (!entry) return;
    activeHouseInspectRef.current = entry;
    setActiveHouseInspect(entry);
    renderer3DRef.current?.setHouseInspectTarget({
      localX: entry.localX,
      localY: entry.localY,
      localZ: entry.localZ,
      floorY: entry.floorY,
      normalX: entry.normalX,
      normalZ: entry.normalZ,
      dist: entry.dist,
      minDist: entry.minDist,
      maxDist: entry.maxDist,
      orbit: entry.orbit,
      elevOffset: entry.elevOffset,
    });
    audio.pop();
  };
  const closeHouseInspect = () => {
    activeHouseInspectRef.current = null;
    setActiveHouseInspect(null);
    renderer3DRef.current?.clearHouseInspect();
  };
  const stepHouseInspect = (dir: -1 | 1) => {
    const cur = activeHouseInspectRef.current;
    if (!cur) return;
    const { prev, next } = getGalleryNeighbors(cur.id);
    const target = dir < 0 ? prev : next;
    if (target) openHouseInspect(target);
  };
  const openCarryItemInspect = (def: HouseCarryItemDef) => {
    const W = worldRef.current;
    const isHeld = cottageStateRef.current.carriedItem === def.id;
    let lx: number;
    let ly: number;
    let lz: number;
    let floorY: number;
    if (isHeld) {
      const yaw = renderer3DRef.current
        ? renderer3DRef.current.getPlayerFacingYaw()
        : Math.hypot(W.player.dx || 0, W.player.dy || 0) > 0.01
          ? Math.atan2(W.player.dx, W.player.dy)
          : 0;
      lx = W.player.x / T - HOUSE_ORIGIN_TX + Math.sin(yaw) * 0.62;
      lz = W.player.y / T - HOUSE_ORIGIN_TZ + Math.cos(yaw) * 0.62;
      floorY = W.player.houseFloorY || 0;
      ly = floorY + 0.72;
    } else {
      const p = resolveHouseCarryPlacement(def.id, cottageStateRef.current.houseItemPositions);
      lx = p.x;
      ly = p.y + 0.18;
      lz = p.z;
      floorY = p.floorY;
    }
    openHouseInspect({
      id: `carry_${def.id}`,
      title: def.name,
      subtitle: isHeld ? 'In Your Hands · 3D View' : 'Household Object · 3D View',
      room: getHouseRoomAt((HOUSE_ORIGIN_TX + lx) * T, (HOUSE_ORIGIN_TZ + lz) * T, floorY),
      category: 'object',
      icon: def.icon,
      localX: lx,
      localY: ly,
      localZ: lz,
      floorY,
      normalX: 0,
      normalZ: 1,
      dist: 1.05,
      minDist: 0.55,
      maxDist: 2.4,
      orbit: true,
      elevOffset: 0.22,
      carryId: def.id,
      actionLabel: isHeld ? def.useLabel : `Pick up ${def.name}`,
      actionIcon: def.icon,
      story: def.useMessage,
    });
  };
  const triggerInspectPropAction = (entry: HouseInspectEntry) => {
    const W = worldRef.current;
    if (entry.carryId) {
      if (cottageStateRef.current.carriedItem === entry.carryId) {
        useCarriedHouseItem();
      } else {
        pickUpHouseCarryItem(entry.carryId);
      }
      return;
    }
    if (entry.propEffect === 'flutter_laundry') {
      W.houseLiveEffects.laundryFlutterUntil = Date.now() + 4200;
      audio.pop();
      showToast('💨 You shake the sun-warmed linens — fresh breeze flutters across the laundry room!');
      return;
    }
    if (entry.propEffect === 'spin_trophy') {
      W.houseLiveEffects.trophySpinUntil = Date.now() + 4500;
      audio.chime();
      showToast(`✨ ${entry.title} gleams and spins in the attic light!`);
      return;
    }
    if (entry.propEffect === 'toggle_fountain') {
      let nextOn = true;
      setCottageState((prev) => {
        nextOn = prev.fountainActive === false;
        const next = { ...prev, fountainActive: nextOn };
        cottageStateRef.current = next;
        return next;
      });
      audio.pop();
      showToast(nextOn ? '💧 Garden fountain turned ON — sparkling water fills the terrace!' : '⛲ Garden fountain paused softly.');
      return;
    }
    if (entry.propEffect === 'toggle_lamp' && entry.lightKey) {
      const lk = entry.lightKey;
      let nowOn = true;
      setCottageState((prev) => {
        const curOff = Boolean(prev.lampsOff?.[lk]);
        nowOn = curOff;
        const nextLamps = { ...(prev.lampsOff || {}), [lk]: !curOff };
        const next = { ...prev, lampsOff: nextLamps };
        cottageStateRef.current = next;
        return next;
      });
      audio.pop();
      showToast(nowOn ? '💡 Switched the brass floor lamp ON!' : '🌙 Switched the brass floor lamp OFF.');
      return;
    }
    if (entry.action) {
      handleHouseAction(entry.action);
    }
  };
  pickUpCarryFnRef.current = pickUpHouseCarryItem;
  placeCarryFnRef.current = placeDownHouseCarryItem;
  useCarryFnRef.current = useCarriedHouseItem;
  returnCarryFnRef.current = returnCarriedHouseItem;
  openHouseInspectFnRef.current = (id: string) => openHouseInspect(id);
  closeHouseInspectFnRef.current = closeHouseInspect;
  stepHouseInspectFnRef.current = stepHouseInspect;

  const isSurfaceSolidDk = (dk: number) =>
    dk === 2 ||
    dk === 4 ||
    dk === 5 ||
    dk === 6 ||
    dk === 7 ||
    dk === 10 ||
    dk === 11 ||
    dk === 13 ||
    dk === 14 ||
    dk === 16 ||
    dk === 17 ||
    dk === 18 ||
    dk === 20 ||
    dk === 21 ||
    dk === 23;

  // Locate nearest safe walkable center point on a realm layer so landing/teleport/portal transitions never trap the player
  const findNearestSafeWorldPoint = useCallback(
    (layer: 0 | 1 | 2 | 3 | 4, worldX: number, worldY: number, preferDryLand = true): { x: number; y: number } => {
      const W = worldRef.current;
      const baseTx = Math.max(1, Math.min(N - 2, Math.floor(worldX / T)));
      const baseTy = Math.max(1, Math.min(N - 2, Math.floor(worldY / T)));

      const isTileClearOnLayer = (tx: number, ty: number, requireDry: boolean): boolean => {
        if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1) return false;
        const idx = ty * N + tx;
        if (layer === 3) return isGlowdeepWalkable(tx, ty);
        if (layer === 4) return isMoonRoadWalkable(tx, ty);
        if (layer === 2) {
          const sd = W.SD[idx];
          return sd !== 1 && sd !== 9;
        }
        if (layer === 1) {
          return W.UD[idx] !== 5 && W.UD[idx] !== 6;
        }
        if (requireDry && W.B[idx] < 2) return false;
        return !isSurfaceSolidDk(W.DK[idx]);
      };

      // First try exact spot if no obstacle blocks the hitbox footprint
      const isPointClear = (px: number, py: number, requireDry: boolean): boolean => {
        const fy = py + 5;
        const rx = 8;
        const ry = 5;
        return (
          isTileClearOnLayer(((px - rx) / T) | 0, ((fy - ry) / T) | 0, requireDry) &&
          isTileClearOnLayer(((px + rx) / T) | 0, ((fy - ry) / T) | 0, requireDry) &&
          isTileClearOnLayer(((px - rx) / T) | 0, ((fy + ry) / T) | 0, requireDry) &&
          isTileClearOnLayer(((px + rx) / T) | 0, ((fy + ry) / T) | 0, requireDry)
        );
      };

      const clampedX = Math.max(T + 10, Math.min((N - 1) * T - 10, worldX));
      const clampedY = Math.max(T + 10, Math.min((N - 1) * T - 10, worldY));
      if (isPointClear(clampedX, clampedY, preferDryLand)) {
        return { x: clampedX, y: clampedY };
      }

      for (let pass = 0; pass < (layer === 0 && preferDryLand ? 2 : 1); pass++) {
        const requireDry = pass === 0 && preferDryLand;
        for (let r = 1; r <= 8; r++) {
          for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
              const tx = baseTx + dx;
              const ty = baseTy + dy;
              const cx = tx * T + T / 2;
              const cy = ty * T + T / 2;
              if (isPointClear(cx, cy, requireDry)) {
                return { x: cx, y: cy };
              }
            }
          }
        }
      }
      return { x: clampedX, y: clampedY };
    },
    []
  );

  // Enter / Exit Glowdeep Caverns & Moon Road via Physical Portals
  const enterRealmLayer = (layer: 0 | 3 | 4, destTileX: number, destTileY: number) => {
    const W = worldRef.current;
    const safePt = findNearestSafeWorldPoint(layer, destTileX * T + T / 2, destTileY * T + T / 2, false);
    const destX = safePt.x;
    const destY = safePt.y;
    W.player.x = destX;
    W.player.y = destY;
    W.player.vx = 0;
    W.player.vy = 0;
    W.player.dash = 0;
    W.player.moveTarget = null;
    W.player.sky = false;
    W.player.dive = false;
    W.player.swim = false;
    W.player.sailing = false;
    W.player.wasSwimming = false;
    W.player.house = false;
    W.player.houseFloorY = 0;
    W.player.housePose = null;
    W.player.outdoorPose = null;
    W.player.isWingFlapping = false;
    W.player.isDivingPose = false;
    W.player.isFlying = false;
    W.player.groundFlightEnabled = false;
    W.player.realmTransition = null;
    W.player.z = 0;
    W.player.vz = 0;
    W.player.jumpCount = 0;
    W.player.glowdeep = layer === 3;
    W.player.moonroad = layer === 4;
    W.companionPos.x = destX - 24;
    W.companionPos.y = destY + 4;
    snapCamera();
    triggerRealmFlash(layer === 3 ? '#64f5c1' : layer === 4 ? '#b48cff' : '#fff5d6', 0.44);
    setPlayerPos({
      x: destX,
      y: destY,
      sky: false,
      dive: false,
      swim: false,
      glowdeep: W.player.glowdeep,
      moonroad: W.player.moonroad,
      house: false,
      houseFloorY: 0,
    });
    W.magicRings.push({ x: destX, y: destY, t: 0, m: 1.0, r: 170, c: layer === 3 ? '#64f5c1' : '#ffd23f' });
    audio.teleportWarp();
  };

  const handlePortalInteract = () => {
    const portal = getNearbyPortal();
    const W = worldRef.current;
    if (!portal) return;

    if (portal.id === 'to_mochi_house') {
      if (is3DActiveRef.current) {
        enterHouse3D();
      } else {
        audio.chime();
        setActiveModal('cottage');
      }
      return;
    }

    if (portal.id === 'from_mochi_house') {
      exitHouse3D();
      return;
    }

    if (portal.id === 'to_glowdeep') {
      if (portal.locked) {
        showToast('🔒 The Lantern Roots unseal in Chapter 9 (The Bell Canopy). Check your Journal!');
        return;
      }
      enterRealmLayer(3, GLOWDEEP_SPAWN_TILE.x, GLOWDEEP_SPAWN_TILE.y);
      setVisitedGlowdeep(true);
      const rootedTown = W.towns.find((t) => t.n === 'Rooted Rest');
      if (rootedTown) rootedTown.vis = 1;
      if (!unlockedCutscenesRef.current.includes('deep')) triggerCutscene('deep');
      showToast('🍄 Descended beneath the Lantern Tree into Glowdeep Caverns!');
    } else if (portal.id === 'to_moonroad') {
      if (portal.locked) {
        showToast('🔒 The Silver Moon Gate opens in Chapter 7 (The Long Night). Check your Journal!');
        return;
      }
      enterRealmLayer(4, MOONROAD_SPAWN_TILE.x, MOONROAD_SPAWN_TILE.y);
      setVisitedMoonRoad(true);
      const moonTown = W.towns.find((t) => t.n === 'Moon’s Tea House');
      if (moonTown) moonTown.vis = 1;
      showToast('🌙 Stepped onto the starlit Moon Road! Follow the road to Moon’s Tea House & Dusk.');
    } else if (portal.id === 'from_glowdeep') {
      const gx = W.glowdeepPortal ? Math.round((W.glowdeepPortal.x - T / 2) / T) : Math.round(N / 2);
      const gy = W.glowdeepPortal ? Math.round((W.glowdeepPortal.y - T / 2) / T) : Math.round(N / 2);
      enterRealmLayer(0, gx, gy);
      showToast('🌿 Ascended back to Lantern Isle!');
    } else if (portal.id === 'from_moonroad') {
      const mx = W.moonGatePortal ? Math.round((W.moonGatePortal.x - T / 2) / T) : Math.round(N / 2);
      const my = W.moonGatePortal ? Math.round((W.moonGatePortal.y - T / 2) / T) : Math.round(N / 2);
      enterRealmLayer(0, mx, my);
      showToast('🌿 Returned through the Silver Gate to Lantern Isle!');
    }
  };
  portalInteractFnRef.current = handlePortalInteract;

  // Story Milestone Evaluator (Chapters 1 -> 12)
  const evaluateStoryProgress = useCallback(
    (overrides?: { chapter?: number; lullaby?: boolean }) => {
      const W = worldRef.current;
      let ch = overrides?.chapter ?? currentChapterRef.current;
      const done = overrides?.lullaby ?? lullabyDoneRef.current;
      if (done) return;

      const byName = (name: string) => W.npcs.find((n) => n.n === name);
      const townVisited = (name: string) => W.towns.some((t) => t.n === name && t.vis === 1);
      const friendsCount = W.npcs.filter((n) => n.fr && !n.tree).length;
      const townsVisitedCount = W.towns.filter((t) => t.vis === 1).length;
      const soothedCount = W.hollows.filter((h) => h.soothed).length;
      const starsGot = W.stars.filter((s) => s.got).length;
      const pearlsGot = W.pearls.filter((p) => p.got).length;
      const feathersGot = W.feathers.filter((f) => f.got).length;
      const ringsGot = W.rings.filter((r) => r.got).length;
      const sporesGot = W.glowSpores.filter((s) => s.got).length;
      const moonNotesGot = W.moonNotes.filter((n) => n.got).length;
      const echoAndDiaryCount = W.discoveredEchoIds.size + W.discoveredDiaryPages.size;
      const qByTitle = (title: string) => W.quests.find((q) => q.t === title);
      const addLoreIfMissing = (id: string, t: string, x: string) => {
        setLoreEntries((prev) => {
          if (prev.some((l) => l.id === id)) return prev;
          const next = [...prev, { id, t, x }];
          loreEntriesRef.current = next;
          return next;
        });
      };
      const markVerseRestored = (verseIdx: number) => {
        const v = VERSES_OF_REVEILLE[verseIdx];
        if (!v) return;
        v.unlocked = true;
        addLoreIfMissing(`verse-${v.num}`, `Verse ${v.num}: ${v.title}`, v.quote);
      };

      const startCh = ch;
      let coinReward = 0;

      if (ch === 1) {
        const pip = byName('Pip');
        const pq = qByTitle('Pip’s Flying Muffins');
        if (
          pip?.met ||
          pip?.h.some(Boolean) ||
          pip?.fr ||
          (pq && pq.st >= 1)
        ) {
          ch = 2;
          coinReward += 15;
          setUnlockedCutscenes((prev) => (prev.includes('wake') ? prev : [...prev, 'wake']));
        }
      }

      if (ch === 2) {
        const barnacle = byName('Captain Barnacle');
        const pq = qByTitle('Pip’s Flying Muffins');
        if (
          (pq && pq.st >= 2) ||
          barnacle?.met ||
          barnacle?.h.some(Boolean) ||
          barnacle?.fr ||
          friendsCount >= 2
        ) {
          ch = 3;
          coinReward += 15;
          if (!unlockedCutscenesRef.current.includes('whispers')) triggerCutscene('whispers');
        }
      }

      if (ch === 3) {
        const bumble = byName('Bumble');
        const bq = qByTitle('The Troubled Honeycomb');
        const honeyVisited = townVisited('Honeycomb Village') || townVisited('Wildflower Mill');
        if (
          bq?.st === 3 ||
          bumble?.fr ||
          (bumble?.met && ((bq?.c ?? 0) >= 2 || honeyVisited)) ||
          (honeyVisited && friendsCount >= 4 && starsGot >= 18)
        ) {
          ch = 4;
          coinReward += 15;
          markVerseRestored(0);
        }
      }

      if (ch === 4) {
        const tidbit = byName('Tidbit');
        const tq = qByTitle('Lighthouse Kindling');
        const atollVisited = townVisited('Tidepool Haven') || townVisited('Starfish Shallows');
        if (
          tq?.st === 3 ||
          tidbit?.fr ||
          (tidbit?.met && (pearlsGot >= 2 || (tq?.c ?? 0) >= 2 || atollVisited)) ||
          (atollVisited && pearlsGot >= 4)
        ) {
          ch = 5;
          coinReward += 15;
          markVerseRestored(1);
        }
      }

      if (ch === 5) {
        const ember = byName('Ember');
        const cinderVisited = townVisited('Cinder Spas');
        if (
          ember?.fr ||
          (ember?.met && cinderVisited) ||
          (cinderVisited && soothedCount >= 3) ||
          soothedCount >= 4
        ) {
          ch = 6;
          coinReward += 15;
          markVerseRestored(2);
        }
      }

      if (ch === 6) {
        const mizzle = byName('Madame Mizzle');
        const lilyVisited = townVisited('Lily Pavilion');
        if (
          mizzle?.fr ||
          (mizzle?.met && (lilyVisited || echoAndDiaryCount >= 1)) ||
          (lilyVisited && (soothedCount >= 3 || friendsCount >= 6))
        ) {
          ch = 7;
          coinReward += 15;
          markVerseRestored(3);
          if (W.moonGatePortal) W.moonGatePortal.open = true;
          if (!unlockedCutscenesRef.current.includes('starlight')) triggerCutscene('starlight');
        }
      }

      if (ch === 7) {
        const twins = byName('Penny and Quill');
        const auroraVisited = townVisited('Aurora Station');
        if (
          twins?.fr ||
          (twins?.met && auroraVisited) ||
          visitedMoonRoadRef.current ||
          W.player.moonroad ||
          (auroraVisited && (feathersGot >= 3 || ringsGot >= 2)) ||
          (feathersGot >= 6 && moonNotesGot >= 1)
        ) {
          ch = 8;
          coinReward += 15;
          markVerseRestored(4);
        }
      }

      if (ch === 8) {
        const bellamy = byName('Bellamy');
        const bellVisited = townVisited('Bellwood Treetops');
        const cirrus = W.towns.find((t) => t.n === 'Cirrus Castle');
        if (
          bellamy?.fr ||
          (bellamy?.met && (bellVisited || ringsGot >= 2)) ||
          (cirrus?.vis === 1 && (ringsGot >= 2 || feathersGot >= 5)) ||
          (bellVisited && ringsGot >= 3) ||
          (starsGot >= 45 && ringsGot >= 3)
        ) {
          ch = 9;
          coinReward += 15;
          markVerseRestored(5);
          if (W.glowdeepPortal) W.glowdeepPortal.open = true;
        }
      }

      if (ch === 9) {
        const lumi = byName('Lumi');
        const lq = qByTitle('Soup of Remembering');
        const rootedVisited = townVisited('Rooted Rest');
        if (
          lq?.st === 3 ||
          lumi?.fr ||
          (visitedGlowdeepRef.current && sporesGot >= 5) ||
          (lumi?.met && (sporesGot >= 3 || rootedVisited)) ||
          sporesGot >= 8
        ) {
          ch = 10;
          coinReward += 15;
          markVerseRestored(6);
          if (!unlockedCutscenesRef.current.includes('deep')) triggerCutscene('deep');
        }
      }

      if (ch === 10) {
        const moonNpc = byName('The Moon');
        const duskNpc = byName('Dusk');
        const moonTownVisited = townVisited('Moon’s Tea House');
        if (
          moonNpc?.fr ||
          duskNpc?.fr ||
          moonNpc?.met ||
          duskNpc?.met ||
          moonNpc?.h.some(Boolean) ||
          duskNpc?.h.some(Boolean) ||
          (moonTownVisited && moonNotesGot >= 3)
        ) {
          ch = 11;
          coinReward += 15;
        }
      }

      if (ch === 11) {
        const aurelle = byName('Aurelle');
        const dawnVisited = townVisited('Dawn Spire Summit');
        if (aurelle?.met || aurelle?.h.some(Boolean) || aurelle?.fr || dawnVisited) {
          ch = 12;
          coinReward += 25;
        }
      }

      if (ch !== startCh) {
        currentChapterRef.current = ch;
        setCurrentChapter(ch);
        if (W.moonGatePortal) W.moonGatePortal.open = ch >= 7;
        if (W.glowdeepPortal) W.glowdeepPortal.open = ch >= 9;
        if (coinReward > 0) {
          setCoins((c) => c + coinReward);
          setTotalCoins((c) => c + coinReward);
        }
        const chInfo = STORY_CHAPTERS.find((item) => item.num === ch);
        const prevChInfo = STORY_CHAPTERS.find((item) => item.num === ch - 1);
        const unlockedSpells = MAGIC_SPELLS.filter((s) => s.unlockChapter > startCh && s.unlockChapter <= ch)
          .map((s) => `${s.icon} ${s.name}`)
          .join(', ');
        const unlockedMerfolkNow = startCh < MERFOLK_UNLOCK_CHAPTER && ch >= MERFOLK_UNLOCK_CHAPTER;
        if (unlockedMerfolkNow) {
          setLoreEntries((prev) => {
            const next = [...prev];
            if (!next.some((l) => l.id === MERFOLK_SPELL_LORE_ENTRY.id)) next.push(MERFOLK_SPELL_LORE_ENTRY);
            if (!next.some((l) => l.id === MERFOLK_LINEAGES_LORE_ENTRY.id)) next.push(MERFOLK_LINEAGES_LORE_ENTRY);
            return next;
          });
        }
        const milestoneParts: string[] = [];
        if (unlockedSpells) milestoneParts.push(`Spells: ${unlockedSpells}`);
        if (unlockedMerfolkNow) milestoneParts.push('Merfolk Form, Underwater Breathing & Drowned Choir Spells');
        const nextGuide = STORY_GUIDE_CHAPTERS.find((g) => g.num === ch);
        const nextHint = nextGuide ? `Next: ${nextGuide.primaryNpc} · ${nextGuide.realmName}` : '';
        audio.chime();
        enqueueMilestone({
          id: `ch-${ch}`,
          kind: 'chapter',
          icon: ch >= 12 ? '🌅' : ch >= 9 ? '🍄' : ch >= 7 ? '🌙' : ch === MERFOLK_UNLOCK_CHAPTER ? '🧜' : '📖',
          eyebrow: `Chapter ${ch} of 12 Unlocked · +${coinReward} 🪙`,
          title: chInfo ? `Ch. ${ch}: ${chInfo.title}` : `Chapter ${ch}`,
          subtitle:
            milestoneParts.length > 0
              ? `Unlocked: ${milestoneParts.join(' · ')}${nextHint ? ` · ${nextHint}` : ''}`
              : nextHint || (prevChInfo ? `Reward: ${prevChInfo.reward}` : chInfo?.goal || 'A new chapter of the Dawn Duet begins!'),
        });
      }
    },
    [enqueueMilestone]
  );
  evalStoryFnRef.current = () => evaluateStoryProgress();

  // Trigger Grand Finale of Act III
  const completeDawnDuetFinale = useCallback(() => {
    if (lullabyDoneRef.current) return;
    lullabyDoneRef.current = true;
    setLullabyDone(true);
    setCoins((c) => c + 200);
    setTotalCoins((c) => c + 200);
    setLoreEntries((prev) =>
      prev.some((l) => l.id === 'unsung-verse')
        ? prev
        : [...prev, { id: 'unsung-verse', t: `The 9th Unsung Verse: ${UNSUNG_VERSE.title}`, x: UNSUNG_VERSE.quote }]
    );
    setUnlockedAchievements((prev) => {
      const next = prev.includes('duet_finale') ? prev : [...prev, 'duet_finale'];
      unlockedAchievementsRef.current = next;
      return next;
    });
    audio.harmonyChime?.('Dawn Duet');
    enqueueMilestone({
      id: 'finale-dawn-duet',
      kind: 'verse',
      icon: '🌅',
      eyebrow: 'Grand Finale Complete · +200 🪙',
      title: 'The Dawn Duet & Everlight Mode',
      subtitle: 'All realms awaken in morning harmony! Free-roam Everlight unlocked.',
    });
    triggerCutscene('finale');
    checkAchFnRef.current();
  }, [enqueueMilestone]);

  // Dynamic Island Achievement Evaluator
  const checkAchievements = useCallback(() => {
    const W = worldRef.current;
    const owned = unlockedAchievementsRef.current;
    const toUnlock: string[] = [];
    const tryAdd = (id: string, condition: boolean) => {
      if (condition && !owned.includes(id) && !toUnlock.includes(id)) {
        toUnlock.push(id);
      }
    };

    const starsGot = W.stars.filter((s) => s.got).length;
    const pearlsGot = W.pearls.filter((p) => p.got).length;
    const feathersGot = W.feathers.filter((f) => f.got).length;
    const ringsGot = W.rings.filter((r) => r.got).length;
    const soothedCount = W.hollows.filter((h) => h.soothed).length;
    const friendsCount = W.npcs.filter((n) => n.fr && !n.tree).length;
    const foundLoreCount = W.discoveredEchoIds.size + W.discoveredDiaryPages.size;
    const atollVisited =
      W.towns.some((t) => (t.n === 'Tidepool Haven' || t.n === 'Starfish Shallows') && t.vis === 1) ||
      W.npcs.some((n) => n.n === 'Tidbit' && Boolean(n.met));
    const verseCount = VERSES_OF_REVEILLE.filter(
      (v, idx) => Boolean(v.unlocked) || loreEntriesRef.current.some((l) => l.id === `verse-${idx + 1}`)
    ).length;

    tryAdd('first_light', currentChapterRef.current >= 2);
    tryAdd('sail_atoll', atollVisited);
    tryAdd('hush_soothe', soothedCount >= 1);
    tryAdd('befriend_5', friendsCount >= 5);
    tryAdd('act1_complete', currentChapterRef.current >= 5);
    tryAdd('act2_complete', currentChapterRef.current >= 9);
    tryAdd('star25', starsGot >= 25);
    tryAdd('star100', starsGot >= 100);
    tryAdd('pearl25', pearlsGot >= 25);
    tryAdd('feather25', feathersGot >= 25);
    tryAdd('chimes', W.dawnChimesCount + ringsGot >= 7);
    tryAdd('echo_hunter', foundLoreCount >= 3);
    tryAdd('echo_keeper', foundLoreCount >= 12);
    tryAdd('harmony_master', triggeredHarmoniesRef.current.size >= 5);
    tryAdd('cottage_home', (cottageStateRef.current.decorationsPlaced?.length ?? 0) >= 6);
    tryAdd('hamlet_mayor', hamletResidentsRef.current.length >= 5);
    tryAdd('fish10', Object.keys(fishLogRef.current).length >= 10);
    tryAdd('seven_verses', verseCount >= 7);
    tryAdd('duet_finale', lullabyDoneRef.current);

    if (toUnlock.length > 0) {
      setUnlockedAchievements((prev) => {
        const merged = [...prev];
        for (const id of toUnlock) {
          if (!merged.includes(id)) merged.push(id);
        }
        unlockedAchievementsRef.current = merged;
        return merged;
      });
      const bonusCoins = toUnlock.length * 15;
      setCoins((c) => c + bonusCoins);
      setTotalCoins((c) => c + bonusCoins);
      audio.chime();
      toUnlock.forEach((id) => {
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (def) {
          enqueueMilestone({
            id: `ach-${def.id}`,
            kind: 'achievement',
            icon: def.icon,
            eyebrow: 'Achievement Unlocked · +15 🪙',
            title: def.title,
            subtitle: def.desc,
          });
        }
      });
    }
  }, [enqueueMilestone]);
  checkAchFnRef.current = checkAchievements;

  // Locate nearest shoreline ledge & water target for 3D fishing (sea, rivers, lakes, oases, Glowdeep canals)
  const computeFishingSpot = useCallback(() => {
    const W = worldRef.current;
    if (W.player.house || W.player.sky || W.player.dive || W.player.moonroad) return null;
    const isGlow = Boolean(W.player.glowdeep);
    const ptx = W.player.x / T;
    const ptz = W.player.y / T;
    const cx = Math.floor(ptx);
    const cz = Math.floor(ptz);

    const isTileDry = (x: number, z: number) => {
      if (x < 1 || z < 1 || x >= N - 1 || z >= N - 1) return false;
      if (isGlow) {
        const cell = getGlowdeepCell(x, z);
        return cell !== 'canal' && cell !== 'wall';
      }
      const idx = z * N + x;
      return W.B[idx] >= 2 || W.iceMap.has(idx) || W.lilyMap.has(idx);
    };

    const isTileWater = (x: number, z: number, allowFrozen = false) => {
      if (x < 0 || z < 0 || x >= N || z >= N) return false;
      if (isGlow) {
        return getGlowdeepCell(x, z) === 'canal';
      }
      const idx = z * N + x;
      if (W.B[idx] >= 2) return false;
      if (!allowFrozen && (W.iceMap.has(idx) || W.lilyMap.has(idx))) return false;
      return true;
    };

    let bestDryX = -1;
    let bestDryZ = -1;
    let bestWatX = -1;
    let bestWatZ = -1;
    let bestScore = Infinity;

    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (!isTileDry(tx, tz)) continue;
        const playerDistSq = (tx + 0.5 - ptx) ** 2 + (tz + 0.5 - ptz) ** 2;
        for (let wz = -1; wz <= 1; wz++) {
          for (let wx = -1; wx <= 1; wx++) {
            if (wx === 0 && wz === 0) continue;
            const nwx = tx + wx;
            const nwz = tz + wz;
            if (!isTileWater(nwx, nwz, false)) continue;
            const orthBonus = wx === 0 || wz === 0 ? 0 : 0.45;
            const score = playerDistSq + orthBonus;
            if (score < bestScore) {
              bestScore = score;
              bestDryX = tx;
              bestDryZ = tz;
              bestWatX = nwx;
              bestWatZ = nwz;
            }
          }
        }
      }
    }

    if (bestDryX < 0 || bestWatX < 0) return null;

    const vx = bestWatX + 0.5 - (bestDryX + 0.5);
    const vz = bestWatZ + 0.5 - (bestDryZ + 0.5);
    const vLen = Math.hypot(vx, vz) || 1;
    const dirX = vx / vLen;
    const dirZ = vz / vLen;

    const ledgeTx = bestDryX + 0.5 + dirX * 0.34;
    const ledgeTz = bestDryZ + 0.5 + dirZ * 0.34;

    let waterTx = bestWatX + 0.5;
    let waterTz = bestWatZ + 0.5;
    for (const reach of [1.85, 1.45, 1.1, 0.78]) {
      const candX = ledgeTx + dirX * reach;
      const candZ = ledgeTz + dirZ * reach;
      if (isTileWater(Math.floor(candX), Math.floor(candZ), true)) {
        waterTx = candX;
        waterTz = candZ;
        break;
      }
    }

    const facingYaw = Math.atan2(waterTx - ledgeTx, waterTz - ledgeTz);
    const bVal = W.B[bestWatZ * N + bestWatX];
    const spotLabel = isGlow
      ? 'Glowdeep Crystal Canal'
      : bVal === 0
      ? 'Sea Shoreline Ledge'
      : 'Waterside Ledge';

    return { ledgeTx, ledgeTz, waterTx, waterTz, facingYaw, spotLabel, isGlowdeep: isGlow };
  }, []);

  const canFish = () => Boolean(computeFishingSpot());
  canFishFnRef.current = canFish;

  const startFishingSession = useCallback(() => {
    const spot = computeFishingSpot();
    if (!spot) return;
    audio.init();
    activeFishingSpotRef.current = spot;
    fishingLiveStateRef.current = { mode: 'idle', reelProgress: 0 };
    const curPreset = CAMERA_PRESETS_3D[settingsRef.current.camPreset ?? 0] ?? 'cozy';
    const isPersp =
      curPreset === 'first_person' || curPreset === 'third_forward' || curPreset === 'third_backward';
    camera3DStateRef.current.yaw = isPersp ? spot.facingYaw + Math.PI : 0;
    camera3DStateRef.current.pitch = 0;
    camera3DStateRef.current.zoom = 1;
    setActiveModal('fishing');
  }, [computeFishingSpot]);
  startFishingFnRef.current = startFishingSession;

  // Magic Spell Casting (13 Spells + Combination Harmonies)
  const handleCastSpell = (idx: number) => {
    const W = worldRef.current;
    if (W.player.realmTransition) return;
    const spell = MAGIC_SPELLS[idx];
    if (!spell) return;

    if (currentChapter < spell.unlockChapter) {
      showToast(`🔒 ${spell.name} unlocks after Chapter ${spell.unlockChapter}`);
      return;
    }

    // Song of Teleportation opens destination picker before spending mana
    if (spell.id === 'teleport') {
      if (W.player.mp < spell.cost) {
        showToast(`Need ${spell.cost} MP to sing Song of Teleportation`);
        return;
      }
      audio.init();
      setActiveModal('teleport');
      return;
    }

    // Toggle Landing if Cloud Wings cast in sky (handled below without blocking on MP)
    const castLowQuality = Boolean(settingsRef.current.low) || Boolean(deviceRef.current?.isPhone);
    const isCloudLanding = (spell.id === 'cloud_wings' || spell.id === 'wings') && W.player.sky;

    // Merfolk underwater spell shift activates once Ch. 6+ mer-form is unlocked & diving
    const merfolkActiveNow = Boolean(
      W.player.dive && (currentChapterRef.current >= MERFOLK_UNLOCK_CHAPTER || lullabyDoneRef.current)
    );
    const merVar = merfolkActiveNow ? getMerfolkSpellVariant(spell.id) : null;

    // Winged sky flight spell shift activates whenever flying, gliding, flapping, or in Cirrus Kingdom
    const skyActiveNow = Boolean(
      !merfolkActiveNow &&
        !W.player.house &&
        (W.player.sky || W.player.isFlying || W.player.isGliding || W.player.isWingFlapping)
    );
    const skyVar = skyActiveNow ? getSkySpellVariant(spell.id) : null;
    if (skyActiveNow) {
      const needsSkySpell = !loreEntriesRef.current.some((l) => l.id === SKY_SPELL_LORE_ENTRY.id);
      const needsWingLineages = !loreEntriesRef.current.some((l) => l.id === WING_LINEAGES_LORE_ENTRY.id);
      if (needsSkySpell || needsWingLineages) {
        setLoreEntries((prev) => {
          const next = [...prev];
          if (!next.some((l) => l.id === SKY_SPELL_LORE_ENTRY.id)) next.push(SKY_SPELL_LORE_ENTRY);
          if (!next.some((l) => l.id === WING_LINEAGES_LORE_ENTRY.id)) next.push(WING_LINEAGES_LORE_ENTRY);
          return next;
        });
      }
    }

    // Validate layer restrictions before deducting mana
    // (In Merfolk form, Cloud Wings -> Manta Thermal Surge & Frost Bridge -> Halocline Ice-Current!
    //  In Sky Flight, Frost Bridge -> Cirrus Frost-Thermal!)
    if (
      (spell.id === 'cloud_wings' || spell.id === 'wings') &&
      (W.player.house || W.player.glowdeep || W.player.moonroad || (W.player.dive && !merfolkActiveNow))
    ) {
      showToast(
        W.player.dive
          ? 'Surface to the ocean air first to spread your Cloud Wings 🌊'
          : 'Step outside to the Meadow first to spread your Cloud Wings'
      );
      return;
    }

    if (
      (spell.id === 'frost_bridge' || spell.id === 'frost') &&
      (W.player.house || (W.player.sky && !skyActiveNow) || (W.player.dive && !merfolkActiveNow) || W.player.glowdeep || W.player.moonroad)
    ) {
      showToast('Step onto the surface shoreline first to cast Frost Bridge');
      return;
    }

    const freeCloud = isCloudLanding || ((spell.id === 'cloud_wings' || spell.id === 'wings') && upgrades.cloud);
    if (W.player.mp < (freeCloud ? 0 : spell.cost)) {
      showToast('Not enough magic mana yet');
      return;
    }

    if (!freeCloud) {
      W.player.mp -= spell.cost;
      setMana(Math.round(W.player.mp));
    }

    // Play spell sound
    audio.castSpell?.(spell.id);

    // Helper for radial sparkle burst at any world point (pooled)
    const spawnBurst = (colors: string[], count = 16, speed = 85, originX = W.player.x, originY = W.player.y) => {
      spawnPooledBurst(W.particles, colors, count, speed, originX, originY, {
        lowQuality: castLowQuality,
      });
    };

    const isSurfaceLayer = !W.player.sky && !W.player.dive && !W.player.glowdeep && !W.player.moonroad;
    const coinMult = upgrades.clover ? 1.5 : 1;

    // Environmental Helper 1: Shake nearby trees/cacti/shells to shower petals & drop coins (once per tile)
    const shakeNearbyFlora = (radiusPx: number, coinReward = 3, colors = ['#7bd88f', '#ff9ebb', '#ffd23f']) => {
      if (!isSurfaceLayer) return 0;
      const ptx = (W.player.x / T) | 0;
      const pty = (W.player.y / T) | 0;
      const radTiles = Math.ceil(radiusPx / T);
      let shaken = 0;
      let coinsFound = 0;
      for (let y = Math.max(1, pty - radTiles); y <= Math.min(N - 2, pty + radTiles); y++) {
        for (let x = Math.max(1, ptx - radTiles); x <= Math.min(N - 2, ptx + radTiles); x++) {
          const idx = y * N + x;
          const dk = W.DK[idx];
          if (dk !== 2 && dk !== 4 && dk !== 5 && dk !== 7 && dk !== 8) continue;
          const cx = x * T + T / 2;
          const cy = y * T + T / 2;
          if (Math.hypot(cx - W.player.x, cy - W.player.y) > radiusPx) continue;
          spawnBurst(colors, 7, 65, cx, cy - 8);
          if (!W.shakenTiles.has(idx)) {
            W.shakenTiles.add(idx);
            shaken++;
            const tileCoins = Math.round(coinReward * coinMult);
            coinsFound += tileCoins;
            spawnWorldPopup(cx, cy - 16, `+${tileCoins} 🪙`, '#ffe875', 0.95);
          }
        }
      }
      if (coinsFound > 0) {
        setCoins((c) => c + coinsFound);
        setTotalCoins((c) => c + coinsFound);
      }
      return shaken > 0 ? coinsFound : 0;
    };

    // Environmental Helper 2: Permanently sprout wildflowers on bare meadow/forest tiles
    const plantPermanentWildflowers = (radiusTiles: number, chance = 0.48) => {
      if (!isSurfaceLayer) return 0;
      const ptx = (W.player.x / T) | 0;
      const pty = (W.player.y / T) | 0;
      let planted = 0;
      for (let y = Math.max(1, pty - radiusTiles); y <= Math.min(N - 2, pty + radiusTiles); y++) {
        for (let x = Math.max(1, ptx - radiusTiles); x <= Math.min(N - 2, ptx + radiusTiles); x++) {
          if (Math.hypot(x - ptx, y - pty) > radiusTiles + 0.3) continue;
          const idx = y * N + x;
          if (W.TW[idx] === 0 && W.DK[idx] === 0 && W.B[idx] >= 3 && W.B[idx] <= 5 && Math.random() < chance) {
            W.DK[idx] = 9; // Wildflower trio
            planted++;
          }
        }
      }
      if (planted > 0) {
        W.dkRevision += 1;
      }
      return planted;
    };

    // Environmental Helper 3: Check solid tile at arbitrary world coordinates (for safe Glimmer Step blink)
    const isPointSolidForBlink = (px: number, py: number) => {
      if (W.player.house) {
        return W.dreamwalkTimer > 0 ? false : isHouseInteriorBlocked(px, py, W.player.houseFloorY || 0);
      }
      const checkTile = (tx: number, ty: number) => {
        if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1) return true;
        if (W.dreamwalkTimer > 0) return false;
        if (W.player.glowdeep) return !isGlowdeepWalkable(tx, ty);
        if (W.player.moonroad) return !isMoonRoadWalkable(tx, ty);
        const idx = ty * N + tx;
        if (W.player.sky) return W.SD[idx] === 1 || W.SD[idx] === 9 || W.SD[idx] === 10;
        if (W.player.dive) return W.UD[idx] === 5 || W.UD[idx] === 6;
        const dk = W.DK[idx];
        return (
          dk === 2 ||
          dk === 4 ||
          dk === 5 ||
          dk === 6 ||
          dk === 7 ||
          dk === 10 ||
          dk === 11 ||
          dk === 13 ||
          dk === 14 ||
          dk === 16 ||
          dk === 17 ||
          dk === 18 ||
          dk === 20 ||
          dk === 21 ||
          dk === 23
        );
      };
      const fy = py + 5;
      const rx = 8;
      const ry = 5;
      return (
        checkTile(((px - rx) / T) | 0, ((fy - ry) / T) | 0) ||
        checkTile(((px + rx) / T) | 0, ((fy - ry) / T) | 0) ||
        checkTile(((px - rx) / T) | 0, ((fy + ry) / T) | 0) ||
        checkTile(((px + rx) / T) | 0, ((fy + ry) / T) | 0)
      );
    };

    // Environmental Helper 4: Collect nearby Memory Echoes & Moon Diary Pages with Echo Call
    const discoverNearbyMemoryAndDiary = (radiusPx: number, bonusMult = 1) => {
      const playerLayer = W.player.sky ? 2 : W.player.dive ? 1 : W.player.glowdeep ? 3 : W.player.moonroad ? 4 : 0;
      const foundTitles: string[] = [];

      MEMORY_ECHOES.forEach((echo) => {
        if (echo.w !== playerLayer || W.discoveredEchoIds.has(echo.id)) return;
        const ex = echo.x * T + T / 2;
        const ey = echo.y * T + T / 2;
        if (Math.hypot(ex - W.player.x, ey - W.player.y) <= radiusPx) {
          W.discoveredEchoIds.add(echo.id);
          echo.got = true;
          foundTitles.push(`Echo: ${echo.title}`);
          setLoreEntries((prev) =>
            prev.some((l) => l.id === echo.id)
              ? prev
              : [...prev, { id: echo.id, t: `Memory Echo — ${echo.title} (${echo.speaker})`, x: echo.memory }]
          );
          spawnBurst(['#ffd23f', '#8fd5ff', '#ff7aa8'], 16, 105, ex, ey);
        }
      });

      MOON_DIARY_PAGES.forEach((page) => {
        if (page.w !== playerLayer || W.discoveredDiaryPages.has(page.page)) return;
        const px = page.x * T + T / 2;
        const py = page.y * T + T / 2;
        if (Math.hypot(px - W.player.x, py - W.player.y) <= radiusPx) {
          W.discoveredDiaryPages.add(page.page);
          page.found = true;
          foundTitles.push(`Moon Diary p.${page.page}`);
          const loreId = `diary-${page.page}`;
          setLoreEntries((prev) =>
            prev.some((l) => l.id === loreId)
              ? prev
              : [...prev, { id: loreId, t: `Moon’s Diary — Page ${page.page}`, x: page.entry }]
          );
          spawnBurst(['#b48cff', '#ffd23f', '#ffffff'], 14, 95, px, py);
        }
      });

      if (foundTitles.length > 0) {
        const bonus = Math.round(15 * foundTitles.length * coinMult * bonusMult);
        setCoins((c) => c + bonus);
        setTotalCoins((c) => c + bonus);
        audio.chime();
      }
      return foundTitles;
    };

    // Combination Harmony Check (supports matching by spell name or id & applies rich synergy effects)
    const now = performance.now() / 1000;
    let harmonyTriggered: string | null = null;
    let skipBaseCloudLanding = false;
    let cometHopHandledMovement = false;
    if (lastCastSpellRef.current && now - lastCastSpellRef.current.time < 4.0) {
      const prevKey = lastCastSpellRef.current.id;
      const harmony = SPELL_HARMONIES.find(
        (h) =>
          (h.spells[0] === prevKey && (h.spells[1] === spell.name || h.spells[1] === spell.id)) ||
          ((h.spells[0] === spell.name || h.spells[0] === spell.id) && h.spells[1] === prevKey)
      );

      if (harmony) {
        harmonyTriggered = harmony.name;
        triggeredHarmoniesRef.current.add(harmony.name);
        audio.harmonyChime?.(harmony.name);
        W.player.mp = Math.min(100, W.player.mp + 20);
        setMana(Math.round(W.player.mp));
        spawnBurst(['#ffd23f', '#ff7aa8', '#8ed0ff', '#b48cff', '#7bd88f'], 24, 115);
        spawnWorldPopup(W.player.x, W.player.y - 34, `🎶 ${harmony.name}!`, '#ffe875', 1.3);

        if (harmony.name === 'Echo Magnet') {
          W.moonPullTimer = Math.max(W.moonPullTimer, 14);
          W.echoTimer = Math.max(W.echoTimer, 18);
          W.echoMagnetTimer = Math.max(W.echoMagnetTimer, 14);
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 1.1, r: 340, c: '#c29eff' });
          triggerCameraShake(4.2, 0.32, 22);
          const pulledLore = discoverNearbyMemoryAndDiary(520);
          if (pulledLore.length > 0) {
            spawnWorldPopup(W.player.x, W.player.y - 52, `🧲 Echoes Pulled! (${pulledLore.length})`, '#8fd5ff', 1.15);
          }
        } else if (harmony.name === 'Hot Spring') {
          W.player.st = 100;
          W.player.o2 = 100;
          W.player.mp = Math.min(100, W.player.mp + 25);
          W.warmthTimer = Math.max(W.warmthTimer, 18);
          W.hotSprings.push({ x: W.player.x, y: W.player.y, expires: W.time + 26 });
          if (W.hotSprings.length > 5) W.hotSprings.shift();
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 1.0, r: 150, c: '#74f7e2' });
          spawnBurst(['#74f7e2', '#fff7cc', '#ffb37b'], 22, 95, W.player.x, W.player.y);
          triggerCameraShake(4.5, 0.3, 18);
          setStamina(100);
          setAir(100);
          setMana(Math.round(W.player.mp));
        } else if (harmony.name === 'Lullaby Veil') {
          sootheNearbyHollows(720);
          W.dreamwalkTimer = Math.max(W.dreamwalkTimer, 18);
          W.hugTimer = Math.max(W.hugTimer, 14);
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 1.25, r: 380, c: '#e5d4ff' });
        } else if (harmony.name === 'Sunrise Lift') {
          // Zero mana cost: refund the triggering spell's mana cost!
          if (!freeCloud) {
            W.player.mp = Math.min(100, W.player.mp + spell.cost);
            setMana(Math.round(W.player.mp));
          }
          W.dawnTimer = Math.max(W.dawnTimer, 20);
          skipBaseCloudLanding = true;
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 1.0, r: 240, c: '#ffd23f' });
          triggerCameraShake(6.5, 0.36, 26);
          if (W.player.sky) {
            W.player.vz = Math.max(W.player.vz, 250);
            W.player.z = Math.max(W.player.z, 24);
            triggerRealmFlash('#ffd23f', 0.36);
          } else {
            triggerRealmFlash('#ffd23f', 0.28);
            startSkyAscendTransition(() => {
              spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 1.0, r: 240, c: '#ffd23f' });
              if (!skyArrivedRef.current) {
                setSkyArrived(true);
                triggerCutscene('skyarr');
              }
            });
          }
        } else if (harmony.name === 'Comet Hop') {
          const curLayerNum = getPlayerLayer(W.player);
          const itemPool = W.player.sky
            ? [...W.feathers, ...W.rings]
            : W.player.dive
            ? W.pearls
            : W.player.glowdeep
            ? W.glowSpores
            : W.player.moonroad
            ? W.moonNotes
            : [...W.stars, ...W.questItems.filter((q) => q.w === 0)];
          const echoCandidates = MEMORY_ECHOES.filter((e) => e.w === curLayerNum && !W.discoveredEchoIds.has(e.id)).map(
            (e) => ({ x: e.x * T + T / 2, y: e.y * T + T / 2, got: 0, ref: null as null | { got: number } })
          );
          const combined = [
            ...itemPool.filter((it) => !it.got).map((it) => ({ x: it.x, y: it.y, ref: it })),
            ...echoCandidates,
          ];
          const nearestUncollected = combined.sort(
            (a, b) => Math.hypot(a.x - W.player.x, a.y - W.player.y) - Math.hypot(b.x - W.player.x, b.y - W.player.y)
          )[0];
          W.starSenseTimer = Math.max(W.starSenseTimer, 22);
          if (nearestUncollected) {
            const hopOriginX = W.player.x;
            const hopOriginY = W.player.y;
            for (let gi = 0; gi < 4; gi++) {
              const gf = gi / 4;
              W.dashGhosts.push({
                x: hopOriginX + (nearestUncollected.x - hopOriginX) * gf,
                y: hopOriginY + (nearestUncollected.y - hopOriginY) * gf,
                face: W.player.face,
                alpha: 0.72 - gi * 0.14,
              });
            }
            const landOffX = Math.max(T * 1.5, Math.min((N - 1.5) * T, nearestUncollected.x + 14));
            const landOffY = Math.max(T * 1.5, Math.min((N - 1.5) * T, nearestUncollected.y + 6));
            W.player.x = landOffX;
            W.player.y = landOffY;
            W.player.z = 26;
            W.player.vz = 55;
            cometHopHandledMovement = true;
            snapCamera();
            triggerRealmFlash('#fff5b8', 0.36);
            triggerCameraShake(5.8, 0.28, 30);
            spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 0.9, r: 150, c: '#ffd23f' });
            spawnBurst(['#ffd23f', '#8fd5ff', '#ffffff'], 24, 110, W.player.x, W.player.y);
          }
        } else if (harmony.name === 'Lily Path') {
          W.tideTimer = Math.max(W.tideTimer, 16);
          W.bloomStepTimer = Math.max(W.bloomStepTimer, 12);
          const ptx = (W.player.x / T) | 0;
          const pty = (W.player.y / T) | 0;
          const rawDx = W.player.dx || W.player.face || 1;
          const rawDy = W.player.dy || 0;
          const dLen = Math.hypot(rawDx, rawDy) || 1;
          const fx = rawDx / dLen;
          const fy = rawDy / dLen;
          const lilyDur = W.time + 55;
          let lilyCount = 0;
          for (let y = pty - 4; y <= pty + 4; y++) {
            for (let x = ptx - 4; x <= ptx + 4; x++) {
              if (Math.hypot(x - ptx, y - pty) <= 4.3 && x > 0 && y > 0 && x < N - 1 && y < N - 1 && W.B[y * N + x] < 2) {
                W.lilyMap.set(y * N + x, lilyDur);
                lilyCount++;
              }
            }
          }
          for (let step = 1; step <= 13; step++) {
            const bx = Math.round(ptx + fx * step);
            const by = Math.round(pty + fy * step);
            for (let oy = -1; oy <= 1; oy++) {
              for (let ox = -1; ox <= 1; ox++) {
                const px = bx + ox;
                const py = by + oy;
                if (px > 0 && py > 0 && px < N - 1 && py < N - 1 && W.B[py * N + px] < 2) {
                  W.lilyMap.set(py * N + px, lilyDur);
                  lilyCount++;
                }
              }
            }
            if (step % 2 === 0) {
              spawnBurst(['#6fd97d', '#ff9ebb', '#7ce6ff'], 6, 55, bx * T + T / 2, by * T + T / 2);
            }
          }
          if (lilyCount > 0) {
            spawnMagicRing(W.magicRings, { x: W.player.x + fx * 65, y: W.player.y + fy * 65, m: 1.0, r: 165, c: '#7de68f' });
          }
        } else if (harmony.name === 'Frost Glow') {
          W.starSenseTimer = Math.max(W.starSenseTimer, 24);
          W.frostShieldTimer = Math.max(W.frostShieldTimer, 20);
          W.frostGlowTimer = 26;
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 1.1, r: 220, c: '#a8f2ff' });
        } else if (harmony.name === 'Thermal Breeze') {
          W.warmthTimer = Math.max(W.warmthTimer, 20);
          W.thermalGlideTimer = 24;
          skipBaseCloudLanding = true;
          triggerCameraShake(4.8, 0.3, 24);
          if (W.player.sky) {
            W.player.vz = Math.max(W.player.vz, 235);
            triggerRealmFlash('#ffbe78', 0.32);
          } else {
            triggerRealmFlash('#ffbe78', 0.26);
            startSkyAscendTransition(() => {
              spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 0.9, r: 195, c: '#ffbe78' });
              if (!skyArrivedRef.current) {
                setSkyArrived(true);
                triggerCutscene('skyarr');
              }
            });
          }
        } else if (harmony.name === 'Rain Roots') {
          W.bloomStepTimer = Math.max(W.bloomStepTimer, 18);
          plantPermanentWildflowers(4, 0.72);
          let plotsGrown = 0;
          setCottageState((prev) => {
            const nextPlots = prev.gardenPlots.map((g) => {
              if (g.stage < 3) plotsGrown++;
              return { ...g, stage: Math.min(3, g.stage + 1) };
            });
            return { ...prev, gardenPlots: nextPlots };
          });
          for (let k = 0; k < 28; k++) {
            const a = (k / 28) * Math.PI * 2;
            const r = 30 + Math.random() * 145;
            W.blooms.push({
              x: W.player.x + Math.cos(a) * r,
              y: W.player.y + Math.sin(a) * r * 0.85,
              u: W.player.dive,
              b: W.time,
              c: 4 + (k % 3),
              e: W.time + 80,
            });
          }
          if (plotsGrown > 0) {
            spawnWorldPopup(W.player.x, W.player.y - 54, `🌱 ${plotsGrown} Cottage Plant${plotsGrown > 1 ? 's' : ''} Grew!`, '#8ef5a8', 1.1);
          }
        } else if (harmony.name === 'Starway Chorus') {
          W.starSenseTimer = Math.max(W.starSenseTimer, 28);
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 1.3, r: 300, c: '#ffe875' });
          spawnBurst(['#ffd23f', '#ff9ebb', '#8fd5ff', '#b48cff'], 28, 125, W.player.x, W.player.y);
          triggerCameraShake(4.6, 0.32, 24);
        }
        checkAchFnRef.current();
        showToast(`🎶 DUET HARMONY: ${harmony.name}! ${harmony.desc}`);
      }
    }
    lastCastSpellRef.current = { id: spell.name, time: now };

    const comboActive = spellComboRef.current.lastTime > 0 && now - spellComboRef.current.lastTime < 5.5;
    const nextCombo = comboActive ? Math.min(8, spellComboRef.current.streak + 1) : 1;
    spellComboRef.current = { streak: nextCombo, lastTime: now };
    setSpellComboStreak(nextCombo);
    if (nextCombo >= 2) {
      audio.playComboChime(nextCombo);
      if (nextCombo >= 3) {
        const refund = Math.min(3, nextCombo - 1);
        W.player.mp = Math.min(100, W.player.mp + refund);
        setMana(Math.round(W.player.mp));
      }
    }

    const activeSeason = currentSeasonRef.current;
    const seasonVar = getSeasonalSpellVariant(spell.id, activeSeason);

    // Visual ring pulse themed per spell + active season
    const ringColors: Record<string, string> = {
      star_sense: '#ffd23f',
      cloud_wings: '#8fd5ff',
      glimmer_step: '#7de0ff',
      frost_bridge: '#b8f2ff',
      tide_song: '#52d6c6',
      moon_pull: '#b48cff',
      bloom: '#ff9ebb',
      hush_hug: '#ff7aa8',
      ember_warmth: '#ff7b47',
      echo_call: '#ffd23f',
      dreamwalk: '#b48cff',
      dawn_break: '#ffd23f',
    };
    const modeVar = merVar || skyVar;
    const spellRingColor = modeVar?.ringColor || seasonVar?.ringColor || ringColors[spell.id] || '#ffd23f';
    lastSpellCastRef.current = { time: W.time, color: modeVar?.flashColor || seasonVar?.flashColor || spellRingColor };
    const burstPalette = (colors: readonly string[]) =>
      modeVar
        ? [...modeVar.burstColors.filter((c): c is string => Boolean(c))]
        : seasonVar
        ? [...seasonVar.burstColors.filter((c): c is string => Boolean(c))]
        : [...colors];

    spawnMagicRing(W.magicRings, {
      x: W.player.x,
      y: W.player.y,
      m: modeVar ? 1.25 : 1.0,
      r: spell.id === 'echo_call' || spell.id === 'dawn_break' ? (modeVar ? 420 : 280) : modeVar ? 220 : 165,
      c: spellRingColor,
    });
    if (modeVar && !harmonyTriggered) {
      spawnWorldPopup(
        W.player.x,
        W.player.y - 38,
        `${modeVar.icon} ${modeVar.variantName}`,
        modeVar.ringColor,
        1.04
      );
    } else if (seasonVar && !harmonyTriggered) {
      spawnWorldPopup(
        W.player.x,
        W.player.y - 36,
        `${seasonVar.seasonBadge} ${seasonVar.variantName}`,
        seasonVar.orbiterColor,
        0.95
      );
    }

    // Launch real-time flying 3D/2D projectiles for projectile-type spells
    const projSpellId = spell.id === 'sunburst' ? 'dawn_break' : spell.id;
    let projTargetX: number | undefined;
    let projTargetY: number | undefined;
    if (projSpellId === 'hush_hug' || projSpellId === 'hug') {
      const curLayerH = getPlayerLayer(W.player);
      let bestD = 540;
      for (const h of W.hollows) {
        if (h.soothed || (h.w ?? 0) !== curLayerH) continue;
        const hd = Math.hypot(h.x - W.player.x, h.y - W.player.y);
        if (hd < bestD) {
          bestD = hd;
          projTargetX = h.x;
          projTargetY = h.y;
        }
      }
    } else if (projSpellId === 'star_sense' || projSpellId === 'weave') {
      const seekPool = W.player.dive
        ? W.pearls
        : W.player.sky
        ? [...W.feathers, ...W.rings]
        : W.stars;
      let bestD = 620;
      for (const it of seekPool) {
        if (it.got) continue;
        const id = Math.hypot(it.x - W.player.x, it.y - W.player.y);
        if (id < bestD) {
          bestD = id;
          projTargetX = it.x;
          projTargetY = it.y;
        }
      }
    }
    const projGlowColor = modeVar?.burstColors?.[0] || seasonVar?.burstColors?.[0] || '#fff8d6';
    spawnSpellProjectiles(W.spellProjectiles, {
      spellId: projSpellId,
      originX: W.player.x,
      originY: W.player.y,
      dirX: Math.hypot(W.player.dx, W.player.dy) > 0.01 ? W.player.dx : W.player.face || 1,
      dirY: Math.hypot(W.player.dx, W.player.dy) > 0.01 ? W.player.dy : 0,
      baseZ: W.player.z || 0,
      accentColor: spellRingColor,
      glowColor: projGlowColor,
      targetX: projTargetX,
      targetY: projTargetY,
    });

    // Spell-specific environmental & player interactions (Seasonal + Merfolk Abyssal + Sky Flight shifts!)
    if (spell.id === 'star_sense' || spell.id === 'weave') {
      const baseSense = upgrades.lens ? 36 : 20;
      const senseMult = activeSeason === 'winter' ? 1.25 : activeSeason === 'spring' ? 1.15 : 1.0;
      const modeMult = merfolkActiveNow ? 1.35 : skyActiveNow ? 1.4 : 1.0;
      W.starSenseTimer = Math.max(W.starSenseTimer, Math.round(baseSense * senseMult * modeMult));
      if (merfolkActiveNow) {
        W.player.st = Math.min(100, W.player.st + 15);
        setStamina(Math.round(W.player.st));
        // Ping up to 4 nearest sunken pearls with bioluminescent lantern rings
        const nearPearls = W.pearls
          .filter((p) => !p.got && Math.hypot(p.x - W.player.x, p.y - W.player.y) < 520)
          .sort((a, b) => Math.hypot(a.x - W.player.x, a.y - W.player.y) - Math.hypot(b.x - W.player.x, b.y - W.player.y))
          .slice(0, 4);
        nearPearls.forEach((p) => {
          spawnMagicRing(W.magicRings, { x: p.x, y: p.y, m: 0.9, r: 95, c: '#38f0d8' });
          spawnBurst(['#38f0d8', '#67e8f9', '#e0fffb'], 10, 75, p.x, p.y);
        });
      } else if (skyActiveNow) {
        W.player.st = Math.min(100, W.player.st + 15);
        W.player.vz = Math.max(W.player.vz, 120);
        setStamina(Math.round(W.player.st));
        const skyPool = W.player.sky ? [...W.feathers, ...W.rings] : W.stars;
        const nearSky = skyPool
          .filter((it) => !it.got && Math.hypot(it.x - W.player.x, it.y - W.player.y) < 560)
          .sort((a, b) => Math.hypot(a.x - W.player.x, a.y - W.player.y) - Math.hypot(b.x - W.player.x, b.y - W.player.y))
          .slice(0, 4);
        nearSky.forEach((it) => {
          spawnMagicRing(W.magicRings, { x: it.x, y: it.y, m: 0.95, r: 105, c: '#fde047' });
          spawnBurst(['#fde047', '#ffffff', '#7dd3fc'], 10, 80, it.x, it.y);
        });
      }
      if (activeSeason === 'spring') {
        sootheNearbyHollows(merfolkActiveNow || skyActiveNow ? 220 : 160);
      } else if (activeSeason === 'summer') {
        W.player.st = Math.min(100, W.player.st + 12);
        setStamina(Math.round(W.player.st));
      } else if (activeSeason === 'autumn') {
        shakeNearbyFlora(120, 2, burstPalette(['#ff9e44', '#ffd23f']));
      } else if (activeSeason === 'winter') {
        W.frostShieldTimer = Math.max(W.frostShieldTimer, 4);
      }
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'star_sense',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (!harmonyTriggered) {
        showToast(
          modeVar
            ? `${modeVar.icon} ${modeVar.variantName}: ${modeVar.effectSummary}`
            : seasonVar
            ? `${seasonVar.seasonBadge} ${seasonVar.variantName}: ${seasonVar.bonusSummary}`
            : '✨ Star Sense: orbiting star crown illuminates treasures & nearby Echoes!'
        );
      }
    } else if (spell.id === 'glimmer_step' || spell.id === 'blink') {
      const oldX = W.player.x;
      const oldY = W.player.y;
      const rawDx = W.player.dx || 0;
      const rawDy = W.player.dy || 0;
      const dLen = Math.hypot(rawDx, rawDy);
      const stepX = dLen > 0.1 ? rawDx / dLen : W.player.face || 1;
      const stepY = dLen > 0.1 ? rawDy / dLen : 0;
      const maxJumpDist = skyActiveNow ? 240 : merfolkActiveNow ? 230 : activeSeason === 'summer' ? 195 : 165;
      const scoopRadius = skyActiveNow ? 68 : merfolkActiveNow ? 66 : activeSeason === 'summer' ? 46 : 38;

      // Smart obstacle blink: skip normal hop movement if Comet Hop already vaulted right beside treasure
      let targetX = oldX;
      let targetY = oldY;
      if (!cometHopHandledMovement) {
        for (const frac of [1.0, 0.85, 0.7, 0.55, 0.4, 0.25]) {
          const candX = Math.max(T * 1.5, Math.min((N - 1.5) * T, oldX + stepX * maxJumpDist * frac));
          const candY = Math.max(T * 1.5, Math.min((N - 1.5) * T, oldY + stepY * maxJumpDist * frac));
          if (!isPointSolidForBlink(candX, candY)) {
            targetX = candX;
            targetY = candY;
            break;
          }
        }
      }

      // Starlight afterimage ghosts along departure & mid-blink path
      if (!cometHopHandledMovement && (targetX !== oldX || targetY !== oldY)) {
        for (const gf of [0, 0.4, 0.75]) {
          W.dashGhosts.push({
            x: oldX + (targetX - oldX) * gf,
            y: oldY + (targetY - oldY) * gf,
            face: W.player.face,
            alpha: 0.65 - gf * 0.25,
          });
        }
      }

      // Auto-scoop any gems/pearls/feathers/spores/notes touched along the starlight blink path
      let scooped = 0;
      const scoopPool = W.player.sky
        ? [...W.feathers, ...W.rings]
        : W.player.dive
        ? W.pearls
        : W.player.glowdeep
        ? W.glowSpores
        : W.player.moonroad
        ? W.moonNotes
        : W.stars;

      const trailPalette = burstPalette(['#ffd23f', '#8fd5ff']);
      let touchedWater = false;
      for (let i = 0; i <= 12; i++) {
        const tFrac = i / 12;
        const px = oldX + (targetX - oldX) * tFrac;
        const py = oldY + (targetY - oldY) * tFrac;
        const ttx = (px / T) | 0;
        const tty = (py / T) | 0;
        if (isSurfaceLayer && ttx > 0 && tty > 0 && ttx < N - 1 && tty < N - 1 && W.B[tty * N + ttx] < 2) {
          touchedWater = true;
        }
        spawnPooledParticle(W.particles, {
          x: px,
          y: py,
          vx: (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 40,
          shape: 'spark',
          l: 0.9,
          c: trailPalette[i % trailPalette.length],
        });
        for (const item of scoopPool) {
          if (!item.got && Math.hypot(item.x - px, item.y - py) < scoopRadius) {
            item.got = 1;
            scooped++;
            const val = Math.round(3 * coinMult);
            setCoins((c) => c + val);
            setTotalCoins((c) => c + val);
            spawnWorldPopup(item.x, item.y - 12, `+${val} 🪙 ✨`, '#ffe875', 0.9);
          }
        }
      }

      W.player.x = targetX;
      W.player.y = targetY;
      W.player.dash = 0.16;

      if (activeSeason === 'spring') {
        W.player.st = Math.min(100, W.player.st + 15);
        setStamina(Math.round(W.player.st));
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          W.blooms.push({ x: targetX + Math.cos(ang) * 20, y: targetY + Math.sin(ang) * 16, u: W.player.dive, b: W.time, c: k % 4, e: W.time + 32 });
        }
      } else if (activeSeason === 'autumn') {
        shakeNearbyFlora(115, 2, burstPalette(['#ffb347', '#e85d35']));
      } else if (activeSeason === 'winter' && isSurfaceLayer) {
        const ltx = (targetX / T) | 0;
        const lty = (targetY / T) | 0;
        const landTileWater = ltx > 0 && lty > 0 && ltx < N - 1 && lty < N - 1 && W.B[lty * N + ltx] < 2;
        if (touchedWater || landTileWater) {
          for (let iy = lty - 1; iy <= lty + 1; iy++) {
            for (let ix = ltx - 1; ix <= ltx + 1; ix++) {
              if (ix > 0 && iy > 0 && ix < N - 1 && iy < N - 1 && W.B[iy * N + ix] < 2) {
                W.iceMap.set(iy * N + ix, W.time + 30);
              }
            }
          }
        }
      }

      if (merfolkActiveNow) {
        for (let bi = 0; bi < 6; bi++) {
          const bf = bi / 6;
          W.blooms.push({
            x: oldX + (targetX - oldX) * bf + (Math.random() - 0.5) * 18,
            y: oldY + (targetY - oldY) * bf + (Math.random() - 0.5) * 14,
            u: true,
            b: W.time,
            c: 1 + (bi % 3),
            e: W.time + 36,
          });
        }
        if (scooped > 0) {
          W.player.mp = Math.min(100, W.player.mp + scooped * 3);
          setMana(Math.round(W.player.mp));
        }
      }

      if (skyActiveNow) {
        W.player.z = Math.max(W.player.z, 18) + 18;
        W.player.vz = Math.max(W.player.vz, 130);
        if (scooped > 0) {
          const skyBonus = Math.round(scooped * 1.5 * coinMult);
          setCoins((c) => c + skyBonus);
          setTotalCoins((c) => c + skyBonus);
        }
      }

      spawnMagicRing(W.magicRings, { x: targetX, y: targetY, m: modeVar ? 0.95 : 0.75, r: modeVar ? 140 : 105, c: spellRingColor });
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'glimmer_step',
        season: activeSeason,
        x: oldX,
        y: oldY,
        targetX,
        targetY,
        dirX: stepX,
        dirY: stepY,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (!harmonyTriggered) {
        showToast(
          merVar
            ? scooped > 0
              ? `${merVar.icon} ${merVar.variantName}: rode the slipstream, scooped ${scooped} pearl${scooped > 1 ? 's' : ''} (+${scooped * 3} MP)!`
              : `${merVar.icon} ${merVar.variantName}: ${merVar.effectSummary}`
            : skyVar
            ? scooped > 0
              ? `${skyVar.icon} ${skyVar.variantName}: dashed through the gale, scooped ${scooped} item${scooped > 1 ? 's' : ''} (+50% coins)!`
              : `${skyVar.icon} ${skyVar.variantName}: ${skyVar.effectSummary}`
            : scooped > 0
            ? `${seasonVar?.seasonBadge || '⚡'} ${seasonVar?.variantName || 'Glimmer Step'}: blinked & scooped ${scooped} treasure${scooped > 1 ? 's' : ''}!`
            : `${seasonVar?.seasonBadge || '⚡'} ${seasonVar?.variantName || 'Glimmer Step'}: ${seasonVar?.bonusSummary || 'vaulted in a flash of starlight!'}`
        );
      }
    } else if (spell.id === 'ember_warmth' || spell.id === 'warmth') {
      W.warmthTimer = Math.max(W.warmthTimer, merfolkActiveNow ? 24 : activeSeason === 'summer' ? 21 : 16);
      W.player.st = 100;
      setStamina(100);
      const ptx = (W.player.x / T) | 0;
      const pty = (W.player.y / T) | 0;
      const meltRad = activeSeason === 'winter' ? 7 : 5;
      const shatterRad = activeSeason === 'summer' ? 3.4 : 2.8;
      let melted = 0;
      let shattered = 0;
      let ventCoins = 0;

      if (merfolkActiveNow) {
        // Hydrothermal Vent Surge: erupt a steaming mineral vent & crack nearby barnacled shells!
        W.hotSprings.push({ x: W.player.x, y: W.player.y, expires: W.time + 32 });
        if (W.hotSprings.length > 5) W.hotSprings.shift();
        W.player.mp = Math.min(100, W.player.mp + 10);
        setMana(Math.round(W.player.mp));
        spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 1.2, r: 195, c: '#fb923c' });
        spawnBurst(['#fb923c', '#facc15', '#38bdf8', '#ffedd5'], 26, 120, W.player.x, W.player.y);
        for (let y = Math.max(1, pty - 4); y <= Math.min(N - 2, pty + 4) && shattered < 3; y++) {
          for (let x = Math.max(1, ptx - 4); x <= Math.min(N - 2, ptx + 4) && shattered < 3; x++) {
            const k = y * N + x;
            if (!W.shakenTiles.has(k) && Math.hypot(x - ptx, y - pty) <= 4) {
              W.shakenTiles.add(k);
              shattered++;
              const bx = x * T + T / 2;
              const by = y * T + T / 2;
              const rockGain = Math.round(6 * coinMult);
              ventCoins += rockGain;
              spawnMagicRing(W.magicRings, { x: bx, y: by, m: 0.72, r: 78, c: '#fb923c' });
              spawnWorldPopup(bx, by - 14, `+${rockGain} 🪙 🐚`, '#fcd34d', 1.05);
            }
          }
        }
        if (ventCoins > 0) {
          setCoins((c) => c + ventCoins);
          setTotalCoins((c) => c + ventCoins);
        }
      }

      for (let y = Math.max(1, pty - meltRad); y <= Math.min(N - 2, pty + meltRad); y++) {
        for (let x = Math.max(1, ptx - meltRad); x <= Math.min(N - 2, ptx + meltRad); x++) {
          const k = y * N + x;
          if (W.iceMap.has(k)) {
            W.iceMap.delete(k);
            melted++;
          }
          // Shatter brittle mossy boulders (DK=6) within shatterRad outside towns!
          if (isSurfaceLayer && W.DK[k] === 6 && W.TW[k] === 0 && Math.hypot(x - ptx, y - pty) <= shatterRad) {
            W.DK[k] = 0;
            shattered++;
            const bx = x * T + T / 2;
            const by = y * T + T / 2;
            const rockGain = Math.round(6 * coinMult);
            spawnMagicRing(W.magicRings, { x: bx, y: by, m: 0.72, r: 78, c: spellRingColor });
            spawnBurst(burstPalette(['#ff6b6b', '#ffd23f', '#b89f8d', '#ff9e44']), 16, 110, bx, by);
            spawnWorldPopup(bx, by - 14, `+${rockGain} 🪙 🪨`, '#ffb86b', 1.1);
          }
        }
      }

      if (!merfolkActiveNow && shattered > 0) {
        W.dkRevision += 1;
        const rockCoins = Math.round(shattered * 6 * coinMult);
        setCoins((c) => c + rockCoins);
        setTotalCoins((c) => c + rockCoins);
      }

      if (activeSeason === 'spring') {
        plantPermanentWildflowers(2, 0.45);
      } else if (activeSeason === 'winter') {
        W.player.mp = Math.min(100, W.player.mp + 8);
        setMana(Math.round(W.player.mp));
      }

      if (!merfolkActiveNow && weatherRef.current.currentWeather.id === 'snowy') {
        weatherRef.current.setWeather('sunny');
      }

      W.npcs.forEach((n) => {
        if (!n.tree && isNpcOnPlayerLayer(n, W.player) && Math.hypot(n.x - W.player.x, n.y - W.player.y) < 280) {
          n.say = merfolkActiveNow
            ? '🌋 Warm Cinder vent!'
            : activeSeason === 'autumn'
            ? '🔥 Bonfire warmth!'
            : '🔥 Cozy fire! (+20% stride)';
          n.sayT = 3.4;
          n.wave = 1;
        }
      });
      sootheNearbyHollows(merfolkActiveNow ? 300 : activeSeason === 'autumn' ? 260 : 180);
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'ember_warmth',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (skyActiveNow) {
        W.warmthTimer = Math.max(W.warmthTimer, 24);
        W.thermalGlideTimer = Math.max(W.thermalGlideTimer, 22);
        W.player.vz = Math.max(W.player.vz, 285);
        W.player.mp = Math.min(100, W.player.mp + 8);
        setMana(Math.round(W.player.mp));
        sootheNearbyHollows(280);
      }
      if (!harmonyTriggered) {
        if (merVar) {
          showToast(
            ventCoins > 0
              ? `${merVar.icon} ${merVar.variantName}: opened a steaming vent, cracked barnacled shells (+${ventCoins} 🪙), +10 MP & 24s surge!`
              : `${merVar.icon} ${merVar.variantName}: ${merVar.effectSummary}`
          );
        } else if (skyVar) {
          showToast(`${skyVar.icon} ${skyVar.variantName}: ${skyVar.effectSummary}`);
        } else if (shattered > 0) {
          showToast(`${seasonVar?.seasonBadge || '🔥'} ${seasonVar?.variantName || 'Ember Warmth'}: shattered ${shattered} boulder${shattered > 1 ? 's' : ''} (+${Math.round(shattered * 6 * coinMult)} 🪙)!`);
        } else if (melted > 0) {
          showToast(`${seasonVar?.seasonBadge || '🔥'} ${seasonVar?.variantName || 'Ember Warmth'}: thawed ${melted} ice tiles & ignited blazing stride!`);
        } else {
          showToast(`${seasonVar?.seasonBadge || '🔥'} ${seasonVar?.variantName || 'Ember Warmth'}: ${seasonVar?.bonusSummary || 'blazing +20% stride aura!'}`);
        }
      }
    } else if (spell.id === 'tide_song' || spell.id === 'glide') {
      if (skyActiveNow) {
        // Nimbus Jetstream Song: high-altitude trade winds & feather scoop!
        W.tideTimer = Math.max(W.tideTimer, 22);
        W.thermalGlideTimer = Math.max(W.thermalGlideTimer, 18);
        W.player.vz = Math.max(W.player.vz, 225);
        W.player.dash = Math.max(W.player.dash, 0.45);
        W.player.mp = Math.min(100, W.player.mp + 10);
        setMana(Math.round(W.player.mp));
        if (weatherRef.current.currentWeather.id === 'drizzle') {
          weatherRef.current.setWeather('sunny');
        }
        const skyItems = W.player.sky ? [...W.feathers, ...W.rings] : W.stars;
        let caughtSky = 0;
        for (const it of skyItems) {
          if (!it.got && Math.hypot(it.x - W.player.x, it.y - W.player.y) <= 140) {
            it.got = 1;
            caughtSky++;
            const val = Math.round(4 * coinMult);
            setCoins((c) => c + val);
            setTotalCoins((c) => c + val);
            spawnWorldPopup(it.x, it.y - 12, `+${val} 🪙 🌬️`, '#67e8f9', 0.95);
          }
        }
        triggerMagicSurge({
          particles: W.particles,
          magicRings: W.magicRings,
          spellId: 'tide_song',
          season: activeSeason,
          x: W.player.x,
          y: W.player.y,
          lowQuality: castLowQuality,
          comboLevel: nextCombo,
          triggerFlash: triggerRealmFlash,
          triggerShake: triggerCameraShake,
        });
        if (!harmonyTriggered) {
          showToast(
            skyVar
              ? caughtSky > 0
                ? `${skyVar.icon} ${skyVar.variantName}: scooped ${caughtSky} sky item${caughtSky > 1 ? 's' : ''}, +18s glide & +10 MP!`
                : `${skyVar.icon} ${skyVar.variantName}: ${skyVar.effectSummary}`
              : 'Nimbus Jetstream Song!'
          );
        }
        return;
      }
      W.tideTimer = Math.max(W.tideTimer, merfolkActiveNow ? 30 : activeSeason === 'summer' ? 20 : 15);
      W.player.dash = merfolkActiveNow ? 0.48 : 0.36;
      W.player.o2 = 100;
      setAir(100);
      if (!merfolkActiveNow && weatherRef.current.currentWeather.id === 'drizzle') {
        weatherRef.current.setWeather('sunny');
      }

      // Open shoreline seashells & wake shallow waves for bonus pearls!
      let pearlCoins = activeSeason === 'spring' ? 2 : 0;
      let shellsOpened = 0;
      const patchLimit = merfolkActiveNow ? 6 : activeSeason === 'summer' ? 4 : 3;
      if (!W.player.sky && !W.player.glowdeep && !W.player.moonroad) {
        const ptx = (W.player.x / T) | 0;
        const pty = (W.player.y / T) | 0;
        for (let y = Math.max(1, pty - 5); y <= Math.min(N - 2, pty + 5) && shellsOpened < patchLimit; y++) {
          for (let x = Math.max(1, ptx - 5); x <= Math.min(N - 2, ptx + 5) && shellsOpened < patchLimit; x++) {
            const k = y * N + x;
            if ((W.B[k] < 2 || W.DK[k] === 8) && !W.shakenTiles.has(k) && Math.hypot(x - ptx, y - pty) <= 5) {
              W.shakenTiles.add(k);
              shellsOpened++;
              const wx = x * T + T / 2;
              const wy = y * T + T / 2;
              const pGain = Math.round((merfolkActiveNow ? 6 : 4) * coinMult);
              pearlCoins += pGain;
              spawnMagicRing(W.magicRings, { x: wx, y: wy, m: 0.85, r: 80, c: spellRingColor });
              spawnBurst(burstPalette(['#ffffff', '#8fd5ff', '#ffd23f']), 14, 90, wx, wy);
              spawnWorldPopup(wx, wy - 14, `+${pGain} 🪙 🐚 Pearl!`, '#8ff6ff', 1.15);
              if (W.B[k] < 2) {
                W.pearls.push({ x: wx, y: wy, got: 0 });
              }
            }
          }
        }
      }
      if (pearlCoins > 0) {
        setCoins((c) => c + pearlCoins);
        setTotalCoins((c) => c + pearlCoins);
      }

      if (merfolkActiveNow) {
        W.player.mp = Math.min(100, W.player.mp + 12);
        setMana(Math.round(W.player.mp));
        sootheNearbyHollows(280);
        W.npcs.forEach((n) => {
          if (isNpcOnPlayerLayer(n, W.player) && Math.hypot(n.x - W.player.x, n.y - W.player.y) < 340) {
            n.say = '🐋 The whale-song echoes!';
            n.sayT = 3.6;
            n.wave = 1;
          }
        });
      }
      if (activeSeason === 'autumn') {
        W.player.st = Math.min(100, W.player.st + 25);
        setStamina(Math.round(W.player.st));
        sootheNearbyHollows(180);
      } else if (activeSeason === 'winter') {
        W.player.mp = Math.min(100, W.player.mp + 10);
        setMana(Math.round(W.player.mp));
      }

      // Sprout temporary coastal/reef blossoms around feet
      const blossomCount = merfolkActiveNow ? 14 : activeSeason === 'spring' ? 12 : 8;
      for (let k = 0; k < blossomCount; k++) {
        const a = (k / blossomCount) * Math.PI * 2;
        W.blooms.push({
          x: W.player.x + Math.cos(a) * (merfolkActiveNow ? 74 : 58),
          y: W.player.y + Math.sin(a) * (merfolkActiveNow ? 62 : 48),
          u: W.player.dive,
          b: W.time,
          c: k % 4,
          e: W.time + (merfolkActiveNow ? 52 : 35),
        });
      }

      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'tide_song',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (!harmonyTriggered) {
        showToast(
          merVar
            ? shellsOpened > 0
              ? `${merVar.icon} ${merVar.variantName}: sang open ${shellsOpened} pearl shell${shellsOpened > 1 ? 's' : ''} (+${pearlCoins} 🪙), +12 MP & 30s surge!`
              : `${merVar.icon} ${merVar.variantName}: ${merVar.effectSummary}`
            : shellsOpened > 0
            ? `${seasonVar?.seasonBadge || '🌊'} ${seasonVar?.variantName || 'Tide Song'}: opened ${shellsOpened} pearl shell${shellsOpened > 1 ? 's' : ''} (+${pearlCoins} 🪙), +35% speed & infinite O₂!`
            : `${seasonVar?.seasonBadge || '🌊'} ${seasonVar?.variantName || 'Tide Song'}: ${seasonVar?.bonusSummary || 'infinite air & +35% speed!'}`
        );
      }
    } else if (spell.id === 'bloom') {
      W.bloomStepTimer = Math.max(W.bloomStepTimer, merfolkActiveNow ? 22 : activeSeason === 'spring' ? 18 : 14);
      W.player.st = 100;
      W.player.o2 = 100;
      setStamina(100);
      setAir(100);
      const plantedCount = plantPermanentWildflowers(activeSeason === 'spring' ? 3 : 2, activeSeason === 'spring' ? 0.65 : 0.55);
      const treeCoins = shakeNearbyFlora(activeSeason === 'summer' ? 175 : 135, activeSeason === 'summer' ? 4 : 3, burstPalette(['#ff9ebb', '#ffd23f', '#7bd88f']));
      const ringCount = merfolkActiveNow ? 32 : activeSeason === 'spring' ? 28 : 20;
      for (let k = 0; k < ringCount; k++) {
        const a = (k / ringCount) * Math.PI * 2 + Math.random() * 0.25;
        const r = 24 + Math.random() * (merfolkActiveNow ? 140 : 115);
        W.blooms.push({
          x: W.player.x + Math.cos(a) * r,
          y: W.player.y + Math.sin(a) * r * 0.85,
          u: W.player.dive,
          b: W.time,
          c: merfolkActiveNow ? k % 5 : activeSeason === 'autumn' ? (k % 2 === 0 ? 1 : 2) : activeSeason === 'winter' ? 0 : k % 4,
          e: W.time + (merfolkActiveNow ? 85 : 60),
        });
      }
      let pearlsAwakened = 0;
      if (merfolkActiveNow) {
        W.player.mp = Math.min(100, W.player.mp + 10);
        setMana(Math.round(W.player.mp));
        for (let pi = 0; pi < 2; pi++) {
          const ang = Math.random() * Math.PI * 2;
          const px = Math.max(T * 2, Math.min((N - 2) * T, W.player.x + Math.cos(ang) * (58 + pi * 26)));
          const py = Math.max(T * 2, Math.min((N - 2) * T, W.player.y + Math.sin(ang) * (48 + pi * 20)));
          W.pearls.push({ x: px, y: py, got: 0 });
          spawnMagicRing(W.magicRings, { x: px, y: py, m: 0.78, r: 68, c: '#f472b6' });
          pearlsAwakened++;
        }
      } else if (activeSeason === 'autumn') {
        W.player.mp = Math.min(100, W.player.mp + 12);
        setMana(Math.round(W.player.mp));
      }
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'bloom',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (skyActiveNow) {
        W.thermalGlideTimer = Math.max(W.thermalGlideTimer, 14);
        W.player.mp = Math.min(100, W.player.mp + 10);
        setMana(Math.round(W.player.mp));
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          W.blooms.push({
            x: W.player.x + Math.cos(a) * 110,
            y: W.player.y + Math.sin(a) * 90,
            u: false,
            b: W.time,
            c: k % 4,
            e: W.time + 55,
          });
        }
      }
      sootheNearbyHollows(merfolkActiveNow ? 290 : skyActiveNow ? 280 : activeSeason === 'winter' ? 260 : 180);
      if (!harmonyTriggered) {
        if (merVar) {
          showToast(`${merVar.icon} ${merVar.variantName}: grew 32 glowing corals, woke ${pearlsAwakened} sunken pearl${pearlsAwakened === 1 ? '' : 's'} & restored +10 MP!`);
        } else if (skyVar) {
          showToast(`${skyVar.icon} ${skyVar.variantName}: ${skyVar.effectSummary}`);
        } else if (treeCoins > 0) {
          showToast(`${seasonVar?.seasonBadge || '🌸'} ${seasonVar?.variantName || 'Bloom'}: rustled +${treeCoins} 🪙, planted ${plantedCount} wildflowers & trailing petals!`);
        } else {
          showToast(`${seasonVar?.seasonBadge || '🌸'} ${seasonVar?.variantName || 'Bloom'}: ${seasonVar?.bonusSummary || 'wildflowers bloomed & stamina/air full!'}`);
        }
      }
    } else if (spell.id === 'cloud_wings' || spell.id === 'wings') {
      if (merfolkActiveNow) {
        // Manta Thermal Surge: underwater wing-fin jet dash scooping pearls in your wake!
        const oldX = W.player.x;
        const oldY = W.player.y;
        const rawDx = W.player.dx || 0;
        const rawDy = W.player.dy || 0;
        const dLen = Math.hypot(rawDx, rawDy);
        const dirX = dLen > 0.1 ? rawDx / dLen : W.player.face || 1;
        const dirY = dLen > 0.1 ? rawDy / dLen : 0;
        let targetX = oldX;
        let targetY = oldY;
        for (const frac of [1.0, 0.8, 0.6, 0.4, 0.2]) {
          const cx = Math.max(T * 1.5, Math.min((N - 1.5) * T, oldX + dirX * 185 * frac));
          const cy = Math.max(T * 1.5, Math.min((N - 1.5) * T, oldY + dirY * 185 * frac));
          if (!isPointSolidForBlink(cx, cy)) {
            targetX = cx;
            targetY = cy;
            break;
          }
        }
        let pearlsCaught = 0;
        for (let i = 0; i <= 10; i++) {
          const frac = i / 10;
          const px = oldX + (targetX - oldX) * frac;
          const py = oldY + (targetY - oldY) * frac;
          if (i % 2 === 0) {
            W.dashGhosts.push({ x: px, y: py, face: W.player.face, alpha: 0.58 - frac * 0.25 });
            W.blooms.push({ x: px, y: py, u: true, b: W.time, c: 2, e: W.time + 28 });
          }
          for (const pearl of W.pearls) {
            if (!pearl.got && Math.hypot(pearl.x - px, pearl.y - py) < 58) {
              pearl.got = 1;
              pearlsCaught++;
              const val = Math.round(4 * coinMult);
              setCoins((c) => c + val);
              setTotalCoins((c) => c + val);
              spawnWorldPopup(pearl.x, pearl.y - 12, `+${val} 🪙 🐚`, '#7dd3fc', 0.95);
            }
          }
        }
        W.player.x = targetX;
        W.player.y = targetY;
        W.player.dash = 0.55;
        W.player.mp = Math.min(100, W.player.mp + 6);
        setMana(Math.round(W.player.mp));
        spawnMagicRing(W.magicRings, { x: targetX, y: targetY, m: 1.05, r: 165, c: spellRingColor });
        spawnBurst(burstPalette(['#38bdf8', '#7dd3fc', '#c4b5fd']), 22, 125, targetX, targetY);
        triggerMagicSurge({
          particles: W.particles,
          magicRings: W.magicRings,
          spellId: 'cloud_wings',
          season: activeSeason,
          x: oldX,
          y: oldY,
          targetX,
          targetY,
          dirX,
          dirY,
          lowQuality: castLowQuality,
          comboLevel: nextCombo,
          triggerFlash: triggerRealmFlash,
          triggerShake: triggerCameraShake,
        });
        if (!harmonyTriggered) {
          showToast(
            merVar
              ? pearlsCaught > 0
                ? `${merVar.icon} ${merVar.variantName}: surged through the reef, caught ${pearlsCaught} pearl${pearlsCaught > 1 ? 's' : ''} & refunded +6 MP!`
                : `${merVar.icon} ${merVar.variantName}: ${merVar.effectSummary}`
              : 'Manta Thermal Surge!'
          );
        }
        return;
      }
      if (skyActiveNow && !W.player.sky && !skipBaseCloudLanding) {
        // Flying over the surface: Sky-Silk Thermal Surge instead of restarting takeoff cutscene!
        W.player.vz = Math.max(W.player.vz, 260);
        W.player.dash = Math.max(W.player.dash, 0.45);
        W.player.st = Math.min(100, W.player.st + 18);
        W.player.mp = Math.min(100, W.player.mp + 5);
        W.thermalGlideTimer = Math.max(W.thermalGlideTimer, 14);
        setStamina(Math.round(W.player.st));
        setMana(Math.round(W.player.mp));
        for (const s of W.stars) {
          if (!s.got && Math.hypot(s.x - W.player.x, s.y - W.player.y) <= 75) {
            s.got = 1;
            const val = Math.round(3 * coinMult);
            setCoins((c) => c + val);
            setTotalCoins((c) => c + val);
          }
        }
        triggerMagicSurge({
          particles: W.particles,
          magicRings: W.magicRings,
          spellId: 'cloud_wings',
          season: activeSeason,
          x: W.player.x,
          y: W.player.y,
          subtype: 'cast',
          lowQuality: castLowQuality,
          comboLevel: nextCombo,
          triggerFlash: triggerRealmFlash,
          triggerShake: triggerCameraShake,
        });
        if (!harmonyTriggered) {
          showToast(
            skyVar
              ? `${skyVar.icon} ${skyVar.variantName}: ${skyVar.effectSummary}`
              : 'Sky-Silk Thermal Surge!'
          );
        }
        return;
      }
      if (W.player.sky && !skipBaseCloudLanding) {
        // Real animated glide down from Cirrus Kingdom onto nearest unblocked surface spot
        showToast(`${seasonVar?.seasonBadge || '🌿'} Gliding gently back down to the Meadow...`);
        startSkyDescendTransition(() => {
          W.thermalGlideTimer = 0;
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 0.9, r: 175, c: spellRingColor });
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            W.blooms.push({
              x: W.player.x + Math.cos(a) * 65,
              y: W.player.y + Math.sin(a) * 55,
              u: false,
              b: W.time,
              c: k % 4,
              e: W.time + 45,
            });
          }
          if (activeSeason === 'winter') W.frostShieldTimer = Math.max(W.frostShieldTimer, 6);
          triggerMagicSurge({
            particles: W.particles,
            magicRings: W.magicRings,
            spellId: 'cloud_wings',
            season: activeSeason,
            x: W.player.x,
            y: W.player.y,
            subtype: 'landing',
            lowQuality: castLowQuality,
            comboLevel: nextCombo,
            triggerFlash: triggerRealmFlash,
            triggerShake: triggerCameraShake,
          });
          audio.playLand(180, false);
          if (!harmonyTriggered) {
            showToast(
              `${seasonVar?.seasonBadge || '🌿'} ${seasonVar?.variantName || 'Petal Landing'}: ${seasonVar?.bonusSummary || 'touched down softly!'}`
            );
          }
        });
        return;
      }
      if (!skipBaseCloudLanding) {
        if (activeSeason === 'spring') plantPermanentWildflowers(2, 0.5);
        if (activeSeason === 'autumn') shakeNearbyFlora(145, 3, burstPalette(['#ff884d', '#ffd23f']));
        if (activeSeason === 'summer') {
          W.player.mp = Math.min(100, W.player.mp + 5);
          setMana(Math.round(W.player.mp));
        }
        if (activeSeason === 'winter') {
          W.frostShieldTimer = Math.max(W.frostShieldTimer, 6);
        }
        const launchSpellSky = () => {
          spawnWorldPopup(W.player.x, W.player.y - 24, `${seasonVar?.seasonBadge || '☁️'} Soaring Up!`, seasonVar?.orbiterColor || '#e6f6ff');
          showToast(`${seasonVar?.seasonBadge || '☁️'} Spreading wings — flying up to Cirrus Kingdom!`);
          startSkyAscendTransition(() => {
            triggerMagicSurge({
              particles: W.particles,
              magicRings: W.magicRings,
              spellId: 'cloud_wings',
              season: activeSeason,
              x: W.player.x,
              y: W.player.y,
              subtype: 'cast',
              lowQuality: castLowQuality,
              comboLevel: nextCombo,
              triggerFlash: triggerRealmFlash,
              triggerShake: triggerCameraShake,
            });
            if (!harmonyTriggered) {
              showToast(`${seasonVar?.seasonBadge || '☁️'} ${seasonVar?.variantName || 'Cloud Wings'}: arrived in Cirrus Kingdom!`);
            }
            if (!skyArrivedRef.current) {
              setSkyArrived(true);
              triggerCutscene('skyarr');
            }
          });
        };
        if (playerLookRef.current.wingTransformOn !== false) {
          winxSpellFinishRef.current = launchSpellSky;
          winxTransformStateRef.current = { phase: 'spark', progress: 0 };
          setActiveWinxTransform({ action: 'spell_sky', label: 'Cirrus Kingdom' });
        } else {
          launchSpellSky();
        }
      }
    } else if (spell.id === 'hush_hug' || spell.id === 'hug') {
      W.hugTimer = Math.max(W.hugTimer, merfolkActiveNow || skyActiveNow ? 18 : activeSeason === 'summer' ? 16 : 12);
      const soothedCount = sootheNearbyHollows(merfolkActiveNow ? 480 : skyActiveNow ? 420 : activeSeason === 'winter' ? 360 : 280);
      const drawRadius = merfolkActiveNow ? 450 : skyActiveNow ? 400 : activeSeason === 'spring' ? 350 : 300;
      let huggedFriends = 0;
      let cheerBonus = 0;
      let firstFriendX = W.player.x;
      let firstFriendY = W.player.y;
      W.npcs.forEach((n) => {
        if (!n.tree && isNpcOnPlayerLayer(n, W.player) && Math.hypot(n.x - W.player.x, n.y - W.player.y) < drawRadius) {
          // Gently draw nearby NPC half-way closer to share a cozy wave & cheer
          n.tx = n.x + (W.player.x - n.x) * 0.45;
          n.ty = n.y + (W.player.y - n.y) * 0.45;
          n.wt = 4.5;
          if (!n.say && Math.random() < 0.8) {
            cheerBonus += 1;
          }
          n.say = merfolkActiveNow
            ? '🐚 What a soothing Siren song!'
            : skyActiveNow
            ? '🎐 Hear those wind-chimes!'
            : activeSeason === 'autumn'
            ? '🍵 Warm tea & hugs!'
            : activeSeason === 'winter'
            ? '🔥 Cozy hearth hug!'
            : '💖 Warm hug!';
          n.sayT = 3.8;
          n.wave = 1;
          if (huggedFriends === 0) {
            firstFriendX = n.x;
            firstFriendY = n.y;
          }
          huggedFriends++;
          spawnBurst(burstPalette(['#ff7aa8', '#ffb3c7', '#ffd23f']), 6, 55, n.x, n.y - 6);
        }
      });
      if (skyActiveNow) {
        W.player.st = Math.min(100, W.player.st + 20);
        setStamina(Math.round(W.player.st));
      } else if (activeSeason === 'summer') {
        W.player.st = Math.min(100, W.player.st + 25);
        setStamina(Math.round(W.player.st));
      } else if (activeSeason === 'winter') {
        W.warmthTimer = Math.max(W.warmthTimer, 6);
      }
      const merGiftBonus = merfolkActiveNow && huggedFriends > 0 ? 5 : skyActiveNow && huggedFriends > 0 ? 4 : 0;
      const autumnTreat = activeSeason === 'autumn' && huggedFriends > 0 ? 3 : 0;
      if (cheerBonus > 0 || autumnTreat > 0 || merGiftBonus > 0) {
        const giftCoins = Math.round((Math.min(6, cheerBonus * 2) + autumnTreat + merGiftBonus) * coinMult);
        setCoins((c) => c + giftCoins);
        setTotalCoins((c) => c + giftCoins);
        spawnWorldPopup(firstFriendX, firstFriendY - 22, `+${giftCoins} 🪙 💖`, '#ff9ebb', 1.15);
      }
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'hush_hug',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (!harmonyTriggered) {
        if (merVar) {
          showToast(
            soothedCount > 0
              ? `${merVar.icon} ${merVar.variantName}: Siren lullaby soothed ${soothedCount} Hollow${soothedCount > 1 ? 's' : ''} across 480px!`
              : `${merVar.icon} ${merVar.variantName}: ${merVar.effectSummary}`
          );
        } else if (skyVar) {
          showToast(
            soothedCount > 0
              ? `${skyVar.icon} ${skyVar.variantName}: chimes soothed ${soothedCount} Hollow${soothedCount > 1 ? 's' : ''} across 420px!`
              : `${skyVar.icon} ${skyVar.variantName}: ${skyVar.effectSummary}`
          );
        } else if (soothedCount > 0) {
          showToast(`${seasonVar?.seasonBadge || '🤗'} ${seasonVar?.variantName || 'Hush Hug'}: Soothed ${soothedCount} Hollow${soothedCount > 1 ? 's' : ''} & raised Heart Aura!`);
        } else if (huggedFriends > 0) {
          showToast(`${seasonVar?.seasonBadge || '🤗'} ${seasonVar?.variantName || 'Hush Hug'}: ${huggedFriends} friend${huggedFriends > 1 ? 's' : ''} gathered close!`);
        } else {
          showToast(`${seasonVar?.seasonBadge || '🤗'} ${seasonVar?.variantName || 'Hush Hug'}: ${seasonVar?.bonusSummary || 'orbiting Heart Aura active!'}`);
        }
      }
    } else if (spell.id === 'frost_bridge' || spell.id === 'frost') {
      if (skyActiveNow) {
        // Cirrus Frost-Thermal: shimmering high-altitude updraft shield & glide!
        W.frostShieldTimer = Math.max(W.frostShieldTimer, 22);
        W.thermalGlideTimer = Math.max(W.thermalGlideTimer, 10);
        W.player.vz = Math.max(W.player.vz, 210);
        sootheNearbyHollows(280);
        triggerMagicSurge({
          particles: W.particles,
          magicRings: W.magicRings,
          spellId: 'frost_bridge',
          season: activeSeason,
          x: W.player.x,
          y: W.player.y,
          lowQuality: castLowQuality,
          comboLevel: nextCombo,
          triggerFlash: triggerRealmFlash,
          triggerShake: triggerCameraShake,
        });
        if (!harmonyTriggered) {
          showToast(
            skyVar
              ? `${skyVar.icon} ${skyVar.variantName}: ${skyVar.effectSummary}`
              : 'Cirrus Frost-Thermal active!'
          );
        }
        return;
      }
      if (merfolkActiveNow) {
        // Halocline Ice-Current: dense brine shield, dash surge & calm reef aura!
        W.frostShieldTimer = Math.max(W.frostShieldTimer, 24);
        W.player.dash = Math.max(W.player.dash, 0.34);
        sootheNearbyHollows(260);
        const litPearls = W.pearls
          .filter((p) => !p.got && Math.hypot(p.x - W.player.x, p.y - W.player.y) < 380)
          .slice(0, 3);
        litPearls.forEach((p) => spawnMagicRing(W.magicRings, { x: p.x, y: p.y, m: 0.9, r: 85, c: '#67e8f9' }));
        triggerMagicSurge({
          particles: W.particles,
          magicRings: W.magicRings,
          spellId: 'frost_bridge',
          season: activeSeason,
          x: W.player.x,
          y: W.player.y,
          lowQuality: castLowQuality,
          comboLevel: nextCombo,
          triggerFlash: triggerRealmFlash,
          triggerShake: triggerCameraShake,
        });
        if (!harmonyTriggered) {
          showToast(
            merVar
              ? `${merVar.icon} ${merVar.variantName}: ${merVar.effectSummary}`
              : 'Halocline Ice-Current active!'
          );
        }
        return;
      }
      W.frostShieldTimer = activeSeason === 'winter' || activeSeason === 'summer' ? 22 : 16;
      const iceDur = activeSeason === 'winter' ? 90 : activeSeason === 'summer' ? 38 : 55;
      const pondRad = activeSeason === 'winter' ? 7 : 5;
      const forwardSteps = activeSeason === 'winter' ? 10 : activeSeason === 'autumn' ? 9 : 7;
      const tx = (W.player.x / T) | 0;
      const ty = (W.player.y / T) | 0;
      let waterFrozen = 0;
      // Freeze pond/channel around Mochi
      for (let y = ty - pondRad; y <= ty + pondRad; y++) {
        for (let x = tx - pondRad; x <= tx + pondRad; x++) {
          if (Math.hypot(x - tx, y - ty) <= pondRad + 0.4 && x > 0 && y > 0 && x < N - 1 && y < N - 1 && W.B[y * N + x] < 2) {
            W.iceMap.set(y * N + x, W.time + iceDur);
            waterFrozen++;
          }
        }
      }
      // Project a forward ice bridge corridor in Mochi's facing direction!
      const rawDx = W.player.dx || W.player.face || 1;
      const rawDy = W.player.dy || 0;
      const dLen = Math.hypot(rawDx, rawDy) || 1;
      const fx = rawDx / dLen;
      const fy = rawDy / dLen;
      for (let step = 1; step <= forwardSteps; step++) {
        const bx = Math.round(tx + fx * step);
        const by = Math.round(ty + fy * step);
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const px = bx + ox;
            const py = by + oy;
            if (px > 0 && py > 0 && px < N - 1 && py < N - 1 && W.B[py * N + px] < 2 && !W.iceMap.has(py * N + px)) {
              W.iceMap.set(py * N + px, W.time + iceDur);
              waterFrozen++;
            }
          }
        }
      }
      if (waterFrozen === 0) {
        // Skateable 3x3 crystal rink underfoot when cast inland!
        for (let y = ty - 1; y <= ty + 1; y++) {
          for (let x = tx - 1; x <= tx + 1; x++) {
            if (x > 0 && y > 0 && x < N - 1 && y < N - 1) {
              W.iceMap.set(y * N + x, W.time + iceDur);
            }
          }
        }
      }
      if (activeSeason === 'spring') {
        W.player.st = Math.min(100, W.player.st + 12);
        setStamina(Math.round(W.player.st));
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          W.blooms.push({ x: W.player.x + Math.cos(a) * 44, y: W.player.y + Math.sin(a) * 38, u: false, b: W.time, c: 2, e: W.time + 30 });
        }
      } else if (activeSeason === 'summer') {
        W.player.st = Math.min(100, W.player.st + 20);
        setStamina(Math.round(W.player.st));
      }
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'frost_bridge',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        dirX: fx,
        dirY: fy,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (!harmonyTriggered) {
        if (waterFrozen > 0) {
          showToast(`${seasonVar?.seasonBadge || '❄️'} ${seasonVar?.variantName || 'Frost Bridge'}: froze ${waterFrozen} water tiles & raised Frost Crystals!`);
        } else {
          showToast(`${seasonVar?.seasonBadge || '❄️'} ${seasonVar?.variantName || 'Frost Bridge'}: ${seasonVar?.bonusSummary || 'Ice Skate pad & orbiting Frost Crystals!'}`);
        }
      }
    } else if (spell.id === 'moon_pull' || spell.id === 'pull') {
      W.moonPullTimer = merfolkActiveNow || skyActiveNow ? 16.0 : activeSeason === 'summer' ? 12.0 : 9.0;
      if (activeSeason === 'spring') {
        W.bloomStepTimer = Math.max(W.bloomStepTimer, 6);
      } else if (activeSeason === 'winter') {
        W.player.dash = Math.max(W.player.dash, 0.22);
      }
      let gyrePearls = 0;
      let skyCaught = 0;
      if (merfolkActiveNow) {
        for (const pearl of W.pearls) {
          if (!pearl.got && Math.hypot(pearl.x - W.player.x, pearl.y - W.player.y) <= 165) {
            pearl.got = 1;
            gyrePearls++;
            const val = Math.round(4 * coinMult);
            setCoins((c) => c + val);
            setTotalCoins((c) => c + val);
            spawnWorldPopup(pearl.x, pearl.y - 12, `+${val} 🪙 🫧`, '#818cf8', 0.95);
          }
        }
        const doubloons = Math.round(6 * coinMult);
        setCoins((c) => c + doubloons);
        setTotalCoins((c) => c + doubloons);
        spawnWorldPopup(W.player.x, W.player.y - 18, `+${doubloons} 🪙 Kelp Gyre`, '#a5b4fc', 1.0);
      } else if (skyActiveNow) {
        W.player.vz = Math.max(W.player.vz, 150);
        const skyPool = W.player.sky ? [...W.feathers, ...W.rings] : W.stars;
        for (const it of skyPool) {
          if (!it.got && Math.hypot(it.x - W.player.x, it.y - W.player.y) <= 190) {
            it.got = 1;
            skyCaught++;
            const val = Math.round(4 * coinMult);
            setCoins((c) => c + val);
            setTotalCoins((c) => c + val);
            spawnWorldPopup(it.x, it.y - 12, `+${val} 🪙 🪐`, '#c4b5fd', 0.95);
          }
        }
        const dust = Math.round(6 * coinMult);
        setCoins((c) => c + dust);
        setTotalCoins((c) => c + dust);
        spawnWorldPopup(W.player.x, W.player.y - 18, `+${dust} 🪙 Sky Dust`, '#ddd6fe', 1.0);
      }
      const groveCoins = shakeNearbyFlora(activeSeason === 'autumn' ? 220 : 155, activeSeason === 'autumn' ? 3 : 2, burstPalette(['#b48cff', '#e2d4ff', '#ffd23f']));
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'moon_pull',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (!harmonyTriggered) {
        showToast(
          merVar
            ? gyrePearls > 0
              ? `${merVar.icon} ${merVar.variantName}: reeled in ${gyrePearls} pearl${gyrePearls > 1 ? 's' : ''} + doubloons for 16s!`
              : `${merVar.icon} ${merVar.variantName}: ${merVar.effectSummary}`
            : skyVar
            ? skyCaught > 0
              ? `${skyVar.icon} ${skyVar.variantName}: pulled ${skyCaught} sky item${skyCaught > 1 ? 's' : ''} + dust for 16s!`
              : `${skyVar.icon} ${skyVar.variantName}: ${skyVar.effectSummary}`
            : groveCoins > 0
            ? `${seasonVar?.seasonBadge || '🧲'} ${seasonVar?.variantName || 'Moon Pull'}: pulled +${groveCoins} 🪙 from groves & treasures!`
            : `${seasonVar?.seasonBadge || '🧲'} ${seasonVar?.variantName || 'Moon Pull'}: ${seasonVar?.bonusSummary || 'gravity field draws distant treasures!'}`
        );
      }
    } else if (spell.id === 'echo_call' || spell.id === 'echo') {
      W.dawnChimesCount += 1;
      W.echoTimer = merfolkActiveNow || skyActiveNow ? 24 : activeSeason === 'summer' ? 20 : 15;
      spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: modeVar ? 1.65 : 1.35, r: merfolkActiveNow ? 520 : skyActiveNow ? 480 : 340, c: spellRingColor });
      sootheNearbyHollows(merfolkActiveNow || skyActiveNow ? 420 : activeSeason === 'winter' ? 340 : 250);
      const foundLore = discoverNearbyMemoryAndDiary(
        merfolkActiveNow ? 460 : skyActiveNow ? 420 : activeSeason === 'autumn' ? 230 : 185,
        merfolkActiveNow ? 2 : skyActiveNow ? 1.5 : 1
      );
      const waveReach = merfolkActiveNow ? 480 : skyActiveNow ? 440 : activeSeason === 'spring' ? 360 : 300;
      W.npcs.forEach((n) => {
        if (!n.tree && isNpcOnPlayerLayer(n, W.player) && Math.hypot(n.x - W.player.x, n.y - W.player.y) < waveReach) {
          n.say = merfolkActiveNow
            ? '📡 The coral pipes carried your call!'
            : skyActiveNow
            ? '🛎️ It rang like the Great Bell!'
            : activeSeason === 'winter'
            ? '🔔 Crystal resonance!'
            : '🔔 Such a sweet resonance!';
          n.sayT = 3.2;
          n.wave = 1;
        }
      });
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'echo_call',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (!harmonyTriggered) {
        if (foundLore.length > 0) {
          showToast(`${modeVar?.icon || seasonVar?.seasonBadge || '🔔'} ${modeVar?.variantName || seasonVar?.variantName || 'Echo Call'}: recorded ${foundLore.join(', ')} (+${Math.round(15 * foundLore.length * coinMult * (merfolkActiveNow ? 2 : skyActiveNow ? 1.5 : 1))} 🪙)!`);
        } else {
          showToast(
            modeVar
              ? `${modeVar.icon} ${modeVar.variantName}: ${modeVar.effectSummary}`
              : `${seasonVar?.seasonBadge || '🔔'} ${seasonVar?.variantName || 'Echo Call'}: ${seasonVar?.bonusSummary || 'sonar wave chimes toward Memory Echoes!'}`
          );
        }
      }
    } else if (spell.id === 'dreamwalk') {
      W.dreamwalkTimer = merfolkActiveNow ? 26 : skyActiveNow ? 24 : activeSeason === 'summer' ? 20 : 16;
      if (merfolkActiveNow) {
        W.player.st = 100;
        setStamina(100);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          W.blooms.push({
            x: W.player.x + Math.cos(a) * 52,
            y: W.player.y + Math.sin(a) * 44,
            u: true,
            b: W.time,
            c: 3,
            e: W.time + 46,
          });
        }
      } else if (skyActiveNow) {
        W.player.st = 100;
        W.thermalGlideTimer = Math.max(W.thermalGlideTimer, 20);
        W.player.vz = Math.max(W.player.vz, 175);
        setStamina(100);
      } else if (activeSeason === 'spring') {
        W.bloomStepTimer = Math.max(W.bloomStepTimer, 6);
      } else if (activeSeason === 'autumn') {
        W.player.st = 100;
        setStamina(100);
      } else if (activeSeason === 'winter') {
        W.frostShieldTimer = Math.max(W.frostShieldTimer, 8);
      }
      sootheNearbyHollows(merfolkActiveNow ? 340 : skyActiveNow ? 320 : 220);
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'dreamwalk',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      const moonTeaTown = W.towns.find((t) => t.n === 'Moon’s Tea House');
      if (moonTeaTown && !moonTeaTown.vis) moonTeaTown.vis = 1;
      if (currentChapterRef.current >= 7) {
        if (W.player.moonroad) {
          const mx = W.moonGatePortal ? Math.round((W.moonGatePortal.x - T / 2) / T) : Math.round(N / 2);
          const my = W.moonGatePortal ? Math.round((W.moonGatePortal.y - T / 2) / T) : Math.round(N / 2);
          enterRealmLayer(0, mx, my);
          showToast(`${seasonVar?.seasonBadge || '🌿'} ${seasonVar?.variantName || 'Dreamwalk'}: stepped through the Silver Gate!`);
        } else {
          enterRealmLayer(4, MOONROAD_SPAWN_TILE.x, MOONROAD_SPAWN_TILE.y);
          setVisitedMoonRoad(true);
          showToast(`${modeVar?.icon || seasonVar?.seasonBadge || '🌙'} ${modeVar?.variantName || seasonVar?.variantName || 'Dreamwalk'}: stepped onto the Moon Road!`);
        }
      } else if (!harmonyTriggered) {
        showToast(
          modeVar
            ? `${modeVar.icon} ${modeVar.variantName}: ${modeVar.effectSummary}`
            : `${seasonVar?.seasonBadge || '🌙'} ${seasonVar?.variantName || 'Dreamwalk'}: ${seasonVar?.bonusSummary || 'ghostly Starlight Form (+32% speed)!'}`
        );
      }
      audio.duskWhistle?.();
    } else if (spell.id === 'dawn_break' || spell.id === 'sunburst') {
      W.dawnChimesCount += 1;
      W.dawnTimer = skyActiveNow ? 30 : merfolkActiveNow ? 28 : activeSeason === 'summer' ? 24 : 18;
      W.starSenseTimer = Math.max(W.starSenseTimer, merfolkActiveNow ? 32 : skyActiveNow ? 30 : 24);
      W.player.st = 100;
      W.player.o2 = 100;
      // Melt surrounding ice + clear storms
      const ptx = (W.player.x / T) | 0;
      const pty = (W.player.y / T) | 0;
      for (let y = Math.max(1, pty - 6); y <= Math.min(N - 2, pty + 6); y++) {
        for (let x = Math.max(1, ptx - 6); x <= Math.min(N - 2, ptx + 6); x++) {
          W.iceMap.delete(y * N + x);
        }
      }
      plantPermanentWildflowers(activeSeason === 'spring' ? 4 : 3, activeSeason === 'spring' ? 0.6 : 0.5);
      shakeNearbyFlora(activeSeason === 'summer' ? 210 : 160, 4, burstPalette(['#ffd23f', '#ff9f43', '#ff7aa8']));
      const dawnBlooms = merfolkActiveNow ? 30 : activeSeason === 'spring' ? 22 : 16;
      for (let k = 0; k < dawnBlooms; k++) {
        const a = (k / dawnBlooms) * Math.PI * 2;
        const dist = merfolkActiveNow ? 115 : 90;
        W.blooms.push({
          x: W.player.x + Math.cos(a) * dist,
          y: W.player.y + Math.sin(a) * (dist * 0.86),
          u: W.player.dive,
          b: W.time,
          c: k % 4,
          e: W.time + (merfolkActiveNow ? 90 : 65),
        });
      }
      if (merfolkActiveNow) {
        W.player.mp = Math.min(100, W.player.mp + 22);
        setMana(Math.round(W.player.mp));
        let auroraPearls = 0;
        for (let pi = 0; pi < 5; pi++) {
          const ang = (pi / 5) * Math.PI * 2;
          const px = Math.max(T * 2, Math.min((N - 2) * T, W.player.x + Math.cos(ang) * 92));
          const py = Math.max(T * 2, Math.min((N - 2) * T, W.player.y + Math.sin(ang) * 76));
          W.pearls.push({ x: px, y: py, got: 0 });
          spawnMagicRing(W.magicRings, { x: px, y: py, m: 0.85, r: 78, c: '#34d399' });
          auroraPearls++;
        }
        if (auroraPearls > 0) {
          const aurGain = Math.round(auroraPearls * 4 * coinMult);
          setCoins((c) => c + aurGain);
          setTotalCoins((c) => c + aurGain);
        }
      } else if (skyActiveNow) {
        W.thermalGlideTimer = Math.max(W.thermalGlideTimer, 26);
        W.player.vz = Math.max(W.player.vz, 300);
        W.player.mp = Math.min(100, W.player.mp + 22);
        setMana(Math.round(W.player.mp));
        const skyPool = W.player.sky ? [...W.feathers, ...W.rings] : W.stars;
        let skyScoops = 0;
        for (const it of skyPool) {
          if (!it.got && skyScoops < 5 && Math.hypot(it.x - W.player.x, it.y - W.player.y) <= 220) {
            it.got = 1;
            skyScoops++;
            const val = Math.round(4 * coinMult);
            setCoins((c) => c + val);
            setTotalCoins((c) => c + val);
            spawnWorldPopup(it.x, it.y - 12, `+${val} 🪙 🌄`, '#fde047', 1.0);
          }
        }
      } else if (activeSeason === 'autumn') {
        W.player.mp = Math.min(100, W.player.mp + 20);
        setMana(Math.round(W.player.mp));
      }
      if (!merfolkActiveNow && (weatherRef.current.currentWeather.id === 'drizzle' || weatherRef.current.currentWeather.id === 'snowy')) {
        weatherRef.current.setWeather('sunny');
      }
      sootheNearbyHollows(merfolkActiveNow ? 520 : skyActiveNow ? 500 : activeSeason === 'winter' ? 440 : 340);
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'dawn_break',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      if (currentChapterRef.current >= 12 && !lullabyDoneRef.current) {
        const finalePartner = W.npcs.find(
          (n) =>
            isNpcOnPlayerLayer(n, W.player) &&
            (n.n === 'Aurelle' || n.n === 'Lantern Tree' || n.n === 'Wick') &&
            Math.hypot(n.x - W.player.x, n.y - W.player.y) < 190
        );
        if (finalePartner) {
          completeDawnDuetFinale();
          return;
        }
      }
      if (!harmonyTriggered) {
        showToast(
          modeVar
            ? `${modeVar.icon} ${modeVar.variantName}: ${modeVar.effectSummary}`
            : `${seasonVar?.seasonBadge || '🌅'} ${seasonVar?.variantName || 'Dawn Break'}: ${seasonVar?.bonusSummary || 'sunrise blooms flowers & melts ice!'}`
        );
      }
    } else if (spell.id === 'duet') {
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'duet',
        season: activeSeason,
        x: W.player.x,
        y: W.player.y,
        companionX: W.companionPos.x,
        companionY: W.companionPos.y,
        lowQuality: castLowQuality,
        comboLevel: nextCombo,
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      showToast('🎶 Duet Harmony: harmonizing with your companion!');
      audio.harmonyChime?.();
    }
  };
  castSpellFnRef.current = handleCastSpell;

  // Fast-Travel via Song of Teleportation to an unlocked town center
  const handleTeleportToTown = useCallback(
    (town: Town) => {
      const W = worldRef.current;
      const teleportSpell = MAGIC_SPELLS.find((s) => s.id === 'teleport');
      const cost = teleportSpell?.cost ?? 25;

      if (town.vis !== 1) {
        showToast(`🔒 Visit ${town.n} in person first to unlock fast travel there!`);
        return;
      }

      if (W.player.mp < cost) {
        showToast(`Need ${cost} MP to sing the Song of Teleportation`);
        return;
      }

      W.player.mp -= cost;
      setMana(Math.round(W.player.mp));

      const rawDestX = town.x * T + T / 2;
      const rawDestY = (town.n === 'Mochi Hamlet' ? town.y + 2 : town.y) * T + T / 2;
      const townLayer = (town.w === 1 || town.w === 2 || town.w === 3 || town.w === 4 ? town.w : 0) as 0 | 1 | 2 | 3 | 4;
      const safeTownPt = findNearestSafeWorldPoint(townLayer, rawDestX, rawDestY, townLayer === 0);
      const destX = safeTownPt.x;
      const destY = safeTownPt.y;

      W.player.x = destX;
      W.player.y = destY;
      W.player.vx = 0;
      W.player.vy = 0;
      W.player.moveTarget = null;
      W.player.dash = 0;
      W.player.sky = town.w === 2;
      W.player.dive = town.w === 1;
      W.player.swim = false;
      W.player.wasSwimming = false;
      W.player.isWingFlapping = false;
      W.player.isDivingPose = false;
      W.player.isFlying = false;
      W.player.groundFlightEnabled = false;
      W.player.realmTransition = null;
      W.player.z = 0;
      W.player.vz = 0;
      W.player.jumpCount = 0;
      W.player.glowdeep = town.w === 3;
      W.player.moonroad = town.w === 4;
      W.player.house = false;
      W.player.houseFloorY = 0;
      W.player.housePose = null;
      W.player.outdoorPose = null;
      setHousePose(null);
      W.companionPos.x = destX - 24;
      W.companionPos.y = destY + 4;
      const warpSeason = currentSeasonRef.current;
      const warpVar = getSeasonalSpellVariant('teleport', warpSeason);
      W.player.st = Math.min(100, W.player.st + 15);
      setStamina(Math.round(W.player.st));
      snapCamera();
      spawnMagicRing(W.magicRings, { x: destX, y: destY, m: 1.0, r: 170, c: warpVar?.ringColor || '#b48cff' });
      triggerMagicSurge({
        particles: W.particles,
        magicRings: W.magicRings,
        spellId: 'teleport',
        season: warpSeason,
        x: destX,
        y: destY,
        subtype: 'arrival',
        lowQuality: Boolean(settingsRef.current.low) || Boolean(deviceRef.current?.isPhone),
        triggerFlash: triggerRealmFlash,
        triggerShake: triggerCameraShake,
      });
      spawnWorldPopup(destX, destY - 26, `${warpVar?.seasonBadge || '🌀'} ${town.n}`, warpVar?.orbiterColor || '#e8dcff', 1.25);
      if (town.w === 3) setVisitedGlowdeep(true);
      if (town.w === 4) setVisitedMoonRoad(true);

      setPlayerPos({
        x: destX,
        y: destY,
        sky: W.player.sky,
        dive: W.player.dive,
        swim: false,
        glowdeep: W.player.glowdeep,
        moonroad: W.player.moonroad,
        house: false,
        houseFloorY: 0,
      });

      audio.teleportWarp();

      // Arrival Starway Chorus harmony check if Star Sense was just cast
      const now = performance.now() / 1000;
      if (lastCastSpellRef.current && now - lastCastSpellRef.current.time < 4.5 && lastCastSpellRef.current.id === 'Star Sense') {
        W.starSenseTimer = Math.max(W.starSenseTimer, 28);
        triggeredHarmoniesRef.current.add('Starway Chorus');
        checkAchFnRef.current();
        audio.harmonyChime('Starway Chorus');
        spawnMagicRing(W.magicRings, { x: destX, y: destY, m: 1.35, r: 320, c: '#ffe875' });
        spawnPooledBurst(W.particles, ['#ffd23f', '#8fd5ff', '#ff9ebb'], 24, 115, destX, destY, {
          life: 1.15,
          shape: 'spark',
          lowQuality: Boolean(settingsRef.current.low) || Boolean(deviceRef.current?.isPhone),
        });
        triggerCameraShake(5.5, 0.34, 26);
        spawnWorldPopup(destX, destY - 46, '🎶 Starway Chorus! ✨', '#ffe875', 1.3);
        showToast(`🎶 DUET HARMONY: Starway Chorus at ${town.n}! Radiant beacons reveal nearby treasures! ✨`);
      } else {
        showToast(`${warpVar?.seasonBadge || '🌀'} ${warpVar?.variantName || 'Song of Teleportation'} to ${town.n}!`);
      }
      lastCastSpellRef.current = { id: 'Song of Teleportation', time: now };

      setActiveModal('none');
    },
    [findNearestSafeWorldPoint, showToast, snapCamera, spawnWorldPopup, triggerCameraShake, triggerRealmFlash]
  );

  // Soothe Hollows helper (strictly matched to player's current layer)
  const sootheNearbyHollows = (radius: number): number => {
    const W = worldRef.current;
    const curLayer = getPlayerLayer(W.player);
    let count = 0;
    W.hollows.forEach((h) => {
      if ((h.w ?? 0) !== curLayer) return;
      if (!h.soothed) {
        const dist = Math.hypot(h.x - W.player.x, h.y - W.player.y);
        if (dist < radius) {
          h.soothed = true;
          h.bloomT = 1.0;
          count++;
          audio.hollowBloom?.();
          setCoins((c) => c + 15);
          setTotalCoins((c) => c + 15);
          spawnWorldPopup(h.x, h.y - 24, `💖 ${h.name} Soothed! +15 🪙`, '#ff9ebb', 1.3);
          for (let p = 0; p < 12; p++) {
            spawnPooledParticle(W.particles, {
              x: h.x,
              y: h.y,
              vx: (Math.random() - 0.5) * 60,
              vy: -20 - Math.random() * 50,
              shape: 'heart',
              l: 1.0,
              c: '#ff7aa8',
            });
          }
        }
      }
    });
    if (count > 0) {
      evalStoryFnRef.current();
      checkAchFnRef.current();
    }
    return count;
  };

  // Music Cycling across all 15 composed themes + Mute
  const cycleMusic = () => {
    audio.init();
    const nextIdx = (currentTrackIdx + 1) % 16;
    setCurrentTrackIdx(nextIdx);
    audio.setTrack(nextIdx);
    const [icon, name] = MUSIC_TRACKS[nextIdx] || ['🎵', 'Adventure'];
    showToast(`🎵 Music: ${icon} ${name}`);
  };
  cycleMusicFnRef.current = cycleMusic;

  // Cutscene Trigger & FIFO Queue so back-to-back milestones never drop cutscenes
  const triggerCutscene = useCallback((sceneKey: string) => {
    const slides = CUTSCENE_MOVIES[sceneKey];
    if (!slides) return;

    if (!unlockedCutscenesRef.current.includes(sceneKey)) {
      const nextUnlocked = [...unlockedCutscenesRef.current, sceneKey];
      unlockedCutscenesRef.current = nextUnlocked;
      setUnlockedCutscenes(nextUnlocked);
    }

    if (activeCutsceneRef.current !== null) {
      if (
        activeCutsceneKeyRef.current !== sceneKey &&
        !cutsceneQueueRef.current.includes(sceneKey)
      ) {
        cutsceneQueueRef.current.push(sceneKey);
      }
      return;
    }

    activeCutsceneKeyRef.current = sceneKey;
    setActiveCutsceneKey(sceneKey);
    activeCutsceneRef.current = slides;
    setActiveCutscene(slides);
  }, []);

  const finishActiveCutscene = useCallback(() => {
    const finishedKey = activeCutsceneKeyRef.current;
    if (finishedKey === 'intro' && pendingCharCreatorAfterIntroRef.current) {
      pendingCharCreatorAfterIntroRef.current = false;
      cutsceneQueueRef.current = [];
      activeCutsceneKeyRef.current = null;
      setActiveCutsceneKey(null);
      activeCutsceneRef.current = null;
      setActiveCutscene(null);
      setGameState('creating');
      return;
    }
    if (
      finishedKey === 'intro' &&
      currentChapterRef.current === 1 &&
      !unlockedCutscenesRef.current.includes('wake')
    ) {
      const nextUnlocked = [...unlockedCutscenesRef.current, 'wake'];
      unlockedCutscenesRef.current = nextUnlocked;
      setUnlockedCutscenes(nextUnlocked);
      showToast('🌟 Chapter 1: Morning After — Talk to Pip near the Lantern Tree!');
    }

    while (cutsceneQueueRef.current.length > 0) {
      const nextKey = cutsceneQueueRef.current.shift()!;
      const nextSlides = CUTSCENE_MOVIES[nextKey];
      if (nextSlides) {
        activeCutsceneKeyRef.current = nextKey;
        setActiveCutsceneKey(nextKey);
        activeCutsceneRef.current = nextSlides;
        setActiveCutscene(nextSlides);
        return;
      }
    }

    activeCutsceneKeyRef.current = null;
    setActiveCutsceneKey(null);
    activeCutsceneRef.current = null;
    setActiveCutscene(null);
    evalStoryFnRef.current();
    checkAchFnRef.current();
  }, [showToast]);
  finishCutsceneFnRef.current = finishActiveCutscene;

  // Reset all React states, world entities, timers, and module-level discovery flags to a clean slate
  const resetGameStateToFresh = useCallback(
    (options?: { resetAppearance?: boolean }) => {
      const W = worldRef.current;
      const shouldResetLook = options?.resetAppearance !== false;

      if (shouldResetLook) {
        const freshLook = createDefaultPlayerLook();
        playerLookRef.current = freshLook;
        setPlayerLook(freshLook);
      }

      coinsRef.current = 0;
      totalCoinsRef.current = 0;
      currentChapterRef.current = 1;
      lullabyDoneRef.current = false;
      skyStoryDoneRef.current = false;
      skyArrivedRef.current = false;
      visitedGlowdeepRef.current = false;
      visitedMoonRoadRef.current = false;
      upgradesRef.current = {};
      unlockedAchievementsRef.current = [];
      unlockedCutscenesRef.current = [];
      loreEntriesRef.current = [];
      fishLogRef.current = {};
      townProsperityRef.current = {};
      completedTownRequestsRef.current = [];
      const freshCottage = createDefaultCottageState();
      cottageStateRef.current = freshCottage;
      const freshHamlet = createDefaultHamletResidents();
      hamletResidentsRef.current = freshHamlet;

      setCoins(0);
      setTotalCoins(0);
      setCurrentChapter(1);
      setLullabyDone(false);
      setSkyStoryDone(false);
      setSkyArrived(false);
      setVisitedGlowdeep(false);
      setVisitedMoonRoad(false);
      setUpgrades({});
      setUnlockedAchievements([]);
      setUnlockedCutscenes([]);
      cutsceneQueueRef.current = [];
      activeCutsceneKeyRef.current = null;
      setActiveCutsceneKey(null);
      activeCutsceneRef.current = null;
      setActiveCutscene(null);
      setQuestRevision((r) => r + 1);
      moveTargetStallRef.current = { timer: 0, lastX: 0, lastY: 0 };
      setLoreEntries([]);
      setFishLog({});
      setTownProsperity({});
      setCompletedTownRequests([]);
      setCottageState(freshCottage);
      setHamletResidents(freshHamlet);
      setActiveNpc(null);
      activeNpcRef.current = null;
      setNearbyTownAction(null);
      nearbyTownActionRef.current = null;
      nearbyTownWorldTargetRef.current = null;
      setActiveHouseInteractable(null);
      setSelectedSpellIdx(0);
      setMilestoneQueue([]);
      setCurrentBiomeName('Sunny Meadow');
      setStamina(100);
      setAir(100);
      setMana(100);

      triggeredHarmoniesRef.current.clear();
      lastCastSpellRef.current = null;

      // Reset world decor if wildflowers were blossomed
      if (initialDkRef.current && initialDkRef.current.length === W.DK.length) {
        W.DK.set(initialDkRef.current);
        W.dkRevision += 1;
      }

      // Reset collectibles
      W.stars.forEach((s) => { s.got = 0; });
      W.pearls.forEach((p) => { p.got = 0; });
      W.feathers.forEach((f) => { f.got = 0; });
      W.rings.forEach((r) => { r.got = 0; });
      W.glowSpores.forEach((s) => { s.got = 0; });
      W.moonNotes.forEach((n) => { n.got = 0; });

      // Reset quests cleanly & preserve live QuestItem.q links
      W.quests = INITIAL_QUESTS.map((q) => ({ ...q }));
      W.questItems.forEach((qi) => {
        qi.got = 0;
        const matched = W.quests.find((q) => q.t === qi.q.t);
        if (matched) qi.q = matched;
      });

      // Reset towns, NPCs, hollows, portals
      W.towns.forEach((t) => {
        t.vis = t.n === 'Mochi Hamlet' || t.n === 'Willowbrook' ? 1 : 0;
        t.prosperity = 1;
      });
      W.npcs.forEach((n) => {
        n.fr = false;
        n.met = Boolean(n.tree);
        n.h = n.t.map(() => 0);
        n.hist = [];
        n.sayT = 0;
        n.say = undefined;
        n.wave = 0;
        n.mv = 0;
        n.go = 0;
        n.x = n.hx;
        n.y = n.hy;
        n.tx = n.hx;
        n.ty = n.hy;
      });
      W.hollows.forEach((h) => {
        h.soothed = false;
        h.bloomT = 0;
      });
      if (W.moonGatePortal) W.moonGatePortal.open = false;
      if (W.glowdeepPortal) W.glowdeepPortal.open = false;

      // Clear transient effects, fog of war, spells & lore discovery state
      W.iceMap.clear();
      W.lilyMap.clear();
      W.hotSprings = [];
      W.blooms = [];
      clearMagicPools(W.particles, W.magicRings);
      W.spellProjectiles.length = 0;
      W.screenShake.intensity = 0;
      W.screenShake.duration = 0;
      W.screenShake.elapsed = 0;
      W.screenShake.offsetX = 0;
      W.screenShake.offsetY = 0;
      W.worldPopups = [];
      W.dashGhosts = [];
      W.exploredMask.fill(0);
      W.starSenseTimer = 0;
      W.moonPullTimer = 0;
      W.warmthTimer = 0;
      W.tideTimer = 0;
      W.echoTimer = 0;
      W.dreamwalkTimer = 0;
      W.dawnTimer = 0;
      W.frostShieldTimer = 0;
      W.bloomStepTimer = 0;
      W.hugTimer = 0;
      W.frostGlowTimer = 0;
      W.thermalGlideTimer = 0;
      W.echoMagnetTimer = 0;
      W.echoMagnetTick = 0;
      W.bloomStepCooldown = 0;
      W.marketSpeedTimer = 0;
      W.marketDiveTimer = 0;
      W.marketWarmthTimer = 0;
      W.marketLuckTimer = 0;
      W.magicCooldown = 0;
      W.dawnChimesCount = 0;
      W.shakenTiles.clear();
      W.discoveredEchoIds.clear();
      W.discoveredDiaryPages.clear();
      W.realmFlash = { alpha: 0, color: '#ffffff' };
      W.lastSaveTime = W.time;

      // Reset module-level story flags
      VERSES_OF_REVEILLE.forEach((v) => { v.unlocked = false; });
      MEMORY_ECHOES.forEach((e) => { e.got = false; });
      MOON_DIARY_PAGES.forEach((p) => { p.found = false; });

      // Reset player position, vitals & camera to home stoop
      const spawn = baseHomeSpawnRef.current;
      W.player.x = spawn.x;
      W.player.y = spawn.y;
      W.player.vx = 0;
      W.player.vy = 0;
      W.player.dx = 0;
      W.player.dy = 1;
      W.player.face = 1;
      W.player.st = 100;
      W.player.stExhausted = false;
      W.player.o2 = 100;
      W.player.mp = 100;
      W.player.dash = 0;
      W.player.cd = 0;
      W.player.sky = false;
      W.player.dive = false;
      W.player.swim = false;
      W.player.isSprinting = false;
      W.player.isGliding = false;
      W.player.isWingFlapping = false;
      W.player.isDivingPose = false;
      W.player.isFlying = false;
      W.player.groundFlightEnabled = false;
      W.player.realmTransition = null;
      W.player.z = 0;
      W.player.vz = 0;
      W.player.jumpCount = 0;
      W.player.coyoteTimer = 0;
      W.player.wasSwimming = false;
      W.player.glowdeep = false;
      W.player.moonroad = false;
      W.player.house = false;
      W.player.houseFloorY = 0;
      W.player.housePose = null;
      W.player.outdoorPose = null;
      pendingHouseTargetRef.current = null;
      setHousePose(null);
      setHousePanelMode('none');
      setHouseNearbyItems([]);
      W.player.isMoving = false;
      W.player.moveTarget = null;
      W.companionPos.x = spawn.x - 26;
      W.companionPos.y = spawn.y + 4;
      W.keys.clear();
      W.touchJoystick.active = false;

      hudSyncRef.current = {
        ...hudSyncRef.current,
        st: 100,
        o2: 100,
        mp: 100,
        biome: 'Sunny Meadow',
        npc: null,
        houseItemId: null,
        houseNearbyKey: '',
        townActionKey: '',
        pxQuant: -999,
        pyQuant: -999,
        layerKey: '',
        lastBarSyncMs: 0,
        lastPosSyncMs: 0,
      };

      setPlayerPos({
        x: spawn.x,
        y: spawn.y,
        sky: false,
        dive: false,
        swim: false,
        glowdeep: false,
        moonroad: false,
        house: false,
        houseFloorY: 0,
      });
      snapCamera();
    },
    [snapCamera]
  );

  // Serialize live progress & world state into a portable per-slot snapshot
  const serializeSaveSnapshot = useCallback(() => {
    const W = worldRef.current;
    return {
      worldN: N,
      L: playerLookRef.current,
      coins: coinsRef.current,
      tot: totalCoinsRef.current,
      ch: currentChapterRef.current,
      done: lullabyDoneRef.current,
      skd: skyStoryDoneRef.current,
      skArr: skyArrivedRef.current,
      vg: visitedGlowdeepRef.current,
      vm: visitedMoonRoadRef.current,
      lore: loreEntriesRef.current,
      ach: unlockedAchievementsRef.current,
      mv: unlockedCutscenesRef.current,
      ug: upgradesRef.current,
      fs: fishLogRef.current,
      cottage: cottageStateRef.current,
      hamlet: hamletResidentsRef.current,
      townProsperity: townProsperityRef.current,
      completedTownRequests: completedTownRequestsRef.current,
      visTowns: W.towns.filter((t) => t.vis === 1).map((t) => t.n),
      qu: W.quests.map((q) => ({ t: q.t, st: q.st, c: q.c })),
      fr: W.npcs.filter((n) => n.fr).map((n) => n.n),
      npcState: W.npcs
        .filter((n) => n.fr || n.met || n.h.some(Boolean) || (n.hist && n.hist.length > 0))
        .map((n) => ({
          n: n.n,
          fr: Boolean(n.fr),
          met: Boolean(n.met),
          h: n.h,
          hist: n.hist || [],
        })),
      starsGotIdx: W.stars.reduce<number[]>((acc, s, idx) => (s.got ? [...acc, idx] : acc), []),
      pearlsGotIdx: W.pearls.reduce<number[]>((acc, p, idx) => (p.got ? [...acc, idx] : acc), []),
      feathersGotIdx: W.feathers.reduce<number[]>((acc, f, idx) => (f.got ? [...acc, idx] : acc), []),
      ringsGotIdx: W.rings.reduce<number[]>((acc, r, idx) => (r.got ? [...acc, idx] : acc), []),
      sporesGotIdx: W.glowSpores.reduce<number[]>((acc, s, idx) => (s.got ? [...acc, idx] : acc), []),
      notesGotIdx: W.moonNotes.reduce<number[]>((acc, n, idx) => (n.got ? [...acc, idx] : acc), []),
      questItemsGotIdx: W.questItems.reduce<number[]>((acc, qi, idx) => (qi.got ? [...acc, idx] : acc), []),
      hollowsSoothedIds: W.hollows.filter((h) => h.soothed).map((h) => h.id),
      echoIds: Array.from(W.discoveredEchoIds),
      diaryPages: Array.from(W.discoveredDiaryPages),
      harmonies: Array.from(triggeredHarmoniesRef.current),
      shakenTiles: Array.from(W.shakenTiles),
      chimes: W.dawnChimesCount,
      pl: {
        st: W.player.st,
        o2: W.player.o2,
        mp: W.player.mp,
      },
      pos: W.player.realmTransition
        ? {
            x: W.player.realmTransition.targetX,
            y: W.player.realmTransition.targetY,
            sky: W.player.realmTransition.kind === 'sky_ascend',
            dive: W.player.realmTransition.kind === 'dive_down',
            glowdeep: false,
            moonroad: false,
            house: false,
          }
        : {
            x: W.player.x,
            y: W.player.y,
            sky: W.player.sky,
            dive: W.player.dive,
            glowdeep: W.player.glowdeep,
            moonroad: W.player.moonroad,
            house: W.player.house,
          },
    };
  }, []);

  // Reset to clean slate and overlay a parsed save payload strictly for one slot
  const applySaveSnapshotToState = useCallback(
    (data: any) => {
      resetGameStateToFresh({ resetAppearance: true });
      if (!data || typeof data !== 'object') return;

      const W = worldRef.current;
      const savedN = typeof data.worldN === 'number' && data.worldN > 0 ? data.worldN : 260;
      const coordScale = N / savedN;

      if (data.L && typeof data.L === 'object') {
        const mergedLook = { ...createDefaultPlayerLook(), ...data.L };
        playerLookRef.current = mergedLook;
        setPlayerLook(mergedLook);
      }
      if (typeof data.coins === 'number') {
        coinsRef.current = data.coins;
        setCoins(data.coins);
      }
      if (typeof data.tot === 'number') {
        totalCoinsRef.current = data.tot;
        setTotalCoins(data.tot);
      }
      if (typeof data.ch === 'number') {
        currentChapterRef.current = data.ch;
        setCurrentChapter(data.ch);
        if (W.moonGatePortal) W.moonGatePortal.open = data.ch >= 7;
        if (W.glowdeepPortal) W.glowdeepPortal.open = data.ch >= 9;
      }
      if (typeof data.chimes === 'number') W.dawnChimesCount = data.chimes;
      if (data.done !== undefined) {
        const doneVal = Boolean(data.done);
        lullabyDoneRef.current = doneVal;
        setLullabyDone(doneVal);
      }
      if (data.skd !== undefined) {
        const skdVal = Boolean(data.skd);
        skyStoryDoneRef.current = skdVal;
        setSkyStoryDone(skdVal);
      }
      if (data.skArr !== undefined) {
        const skArrVal = Boolean(data.skArr);
        skyArrivedRef.current = skArrVal;
        setSkyArrived(skArrVal);
      }
      if (data.vg) {
        visitedGlowdeepRef.current = true;
        setVisitedGlowdeep(true);
      }
      if (data.vm) {
        visitedMoonRoadRef.current = true;
        setVisitedMoonRoad(true);
      }
      if (Array.isArray(data.lore)) {
        const loadedLore: LoreEntry[] = [...data.lore];
        if ((typeof data.ch === 'number' && data.ch >= MERFOLK_UNLOCK_CHAPTER) || Boolean(data.done)) {
          if (!loadedLore.some((l: LoreEntry) => l.id === MERFOLK_SPELL_LORE_ENTRY.id)) {
            loadedLore.push(MERFOLK_SPELL_LORE_ENTRY);
          }
          if (!loadedLore.some((l: LoreEntry) => l.id === MERFOLK_LINEAGES_LORE_ENTRY.id)) {
            loadedLore.push(MERFOLK_LINEAGES_LORE_ENTRY);
          }
        }
        loreEntriesRef.current = loadedLore;
        setLoreEntries(loadedLore);
        VERSES_OF_REVEILLE.forEach((v) => {
          v.unlocked = loadedLore.some((l: LoreEntry) => l.id === `verse-${v.num}`);
        });
      }
      if (Array.isArray(data.ach)) {
        unlockedAchievementsRef.current = data.ach;
        setUnlockedAchievements(data.ach);
      }
      if (Array.isArray(data.mv)) {
        unlockedCutscenesRef.current = data.mv;
        setUnlockedCutscenes(data.mv);
      }
      if (data.ug && typeof data.ug === 'object') {
        upgradesRef.current = data.ug;
        setUpgrades(data.ug);
      }
      if (data.fs && typeof data.fs === 'object') {
        fishLogRef.current = data.fs;
        setFishLog(data.fs);
      }
      if (data.cottage && typeof data.cottage === 'object') {
        cottageStateRef.current = data.cottage;
        setCottageState(data.cottage);
      }
      if (Array.isArray(data.hamlet)) {
        const scaledHamlet =
          coordScale !== 1
            ? data.hamlet.map((r: HamletResident) => ({
                ...r,
                houseX: Math.round(r.houseX * coordScale),
                houseY: Math.round(r.houseY * coordScale),
              }))
            : data.hamlet;
        hamletResidentsRef.current = scaledHamlet;
        setHamletResidents(scaledHamlet);
      }
      if (data.townProsperity && typeof data.townProsperity === 'object') {
        townProsperityRef.current = data.townProsperity;
        setTownProsperity(data.townProsperity);
        W.towns.forEach((tw) => {
          if (typeof data.townProsperity[tw.n] === 'number') tw.prosperity = data.townProsperity[tw.n];
        });
      }
      if (Array.isArray(data.completedTownRequests)) {
        completedTownRequestsRef.current = data.completedTownRequests;
        setCompletedTownRequests(data.completedTownRequests);
      }
      if (Array.isArray(data.visTowns)) {
        W.towns.forEach((t) => {
          if (data.visTowns.includes(t.n)) t.vis = 1;
        });
      }
      if (Array.isArray(data.qu)) {
        data.qu.forEach((sq: { t: string; st: number; c: number }) => {
          const q = W.quests.find((item) => item.t === sq.t);
          if (q) {
            q.st = sq.st;
            q.c = sq.c;
          }
        });
      }
      setQuestRevision((r) => r + 1);
      if (Array.isArray(data.npcState)) {
        data.npcState.forEach((sn: { n: string; fr?: boolean; met?: boolean; h?: number[]; hist?: any[] }) => {
          const npc = W.npcs.find((item) => item.n === sn.n);
          if (!npc) return;
          if (sn.fr !== undefined) npc.fr = Boolean(sn.fr);
          if (sn.met !== undefined) npc.met = Boolean(sn.met);
          if (Array.isArray(sn.h)) {
            npc.h = npc.h.map((v, idx) => (sn.h && sn.h[idx] !== undefined ? sn.h[idx] : v));
          }
          if (Array.isArray(sn.hist)) npc.hist = sn.hist;
        });
      } else if (Array.isArray(data.fr)) {
        W.npcs.forEach((n) => {
          if (data.fr.includes(n.n)) {
            n.fr = true;
            n.met = true;
            n.h = n.h.map(() => 1);
          }
        });
      }

      if (Array.isArray(data.starsGotIdx)) {
        data.starsGotIdx.forEach((idx: number) => {
          if (W.stars[idx]) W.stars[idx].got = 1;
        });
      }
      if (Array.isArray(data.pearlsGotIdx)) {
        data.pearlsGotIdx.forEach((idx: number) => {
          if (W.pearls[idx]) W.pearls[idx].got = 1;
        });
      }
      if (Array.isArray(data.feathersGotIdx)) {
        data.feathersGotIdx.forEach((idx: number) => {
          if (W.feathers[idx]) W.feathers[idx].got = 1;
        });
      }
      if (Array.isArray(data.ringsGotIdx)) {
        data.ringsGotIdx.forEach((idx: number) => {
          if (W.rings[idx]) W.rings[idx].got = 1;
        });
      }
      if (Array.isArray(data.sporesGotIdx)) {
        data.sporesGotIdx.forEach((idx: number) => {
          if (W.glowSpores[idx]) W.glowSpores[idx].got = 1;
        });
      }
      if (Array.isArray(data.notesGotIdx)) {
        data.notesGotIdx.forEach((idx: number) => {
          if (W.moonNotes[idx]) W.moonNotes[idx].got = 1;
        });
      }
      if (Array.isArray(data.questItemsGotIdx)) {
        data.questItemsGotIdx.forEach((idx: number) => {
          if (W.questItems[idx]) W.questItems[idx].got = 1;
        });
      }
      if (Array.isArray(data.hollowsSoothedIds)) {
        W.hollows.forEach((h) => {
          if (data.hollowsSoothedIds.includes(h.id)) h.soothed = true;
        });
      }
      if (Array.isArray(data.echoIds)) {
        data.echoIds.forEach((id: string) => W.discoveredEchoIds.add(id));
        MEMORY_ECHOES.forEach((e) => { e.got = W.discoveredEchoIds.has(e.id); });
      }
      if (Array.isArray(data.diaryPages)) {
        data.diaryPages.forEach((pg: number) => W.discoveredDiaryPages.add(pg));
        MOON_DIARY_PAGES.forEach((p) => { p.found = W.discoveredDiaryPages.has(p.page); });
      }
      if (Array.isArray(data.harmonies)) {
        data.harmonies.forEach((hm: string) => triggeredHarmoniesRef.current.add(hm));
      }
      if (Array.isArray(data.shakenTiles)) {
        data.shakenTiles.forEach((tileIdx: number) => W.shakenTiles.add(tileIdx));
      }

      if (data.pl && typeof data.pl === 'object') {
        if (typeof data.pl.st === 'number') {
          W.player.st = data.pl.st;
          setStamina(Math.round(data.pl.st));
        }
        if (typeof data.pl.o2 === 'number') {
          W.player.o2 = data.pl.o2;
          setAir(Math.round(data.pl.o2));
        }
        if (typeof data.pl.mp === 'number') {
          W.player.mp = data.pl.mp;
          setMana(Math.round(data.pl.mp));
        }
      }

      if (data.pos && typeof data.pos.x === 'number' && typeof data.pos.y === 'number') {
        const sky = Boolean(data.pos.sky);
        const dive = Boolean(data.pos.dive);
        const glowdeep = Boolean(data.pos.glowdeep);
        const moonroad = Boolean(data.pos.moonroad);
        const house = Boolean(data.pos.house);
        let px = Math.max(T * 2, Math.min((N - 2) * T, data.pos.x * coordScale));
        let py = Math.max(T * 2, Math.min((N - 2) * T, data.pos.y * coordScale));

        if (!house) {
          const loadLayer: 0 | 1 | 2 | 3 | 4 = glowdeep ? 3 : moonroad ? 4 : sky ? 2 : dive ? 1 : 0;
          const tx = Math.max(2, Math.min(N - 3, (px / T) | 0));
          const ty = Math.max(2, Math.min(N - 3, (py / T) | 0));
          if (!sky && !dive && !glowdeep && !moonroad && coordScale !== 1 && W.B[ty * N + tx] < 2) {
            const safeSurface = findNearestSafeWorldPoint(0, baseHomeSpawnRef.current.x, baseHomeSpawnRef.current.y, true);
            px = safeSurface.x;
            py = safeSurface.y;
          } else {
            const safeLoaded = findNearestSafeWorldPoint(loadLayer, px, py, loadLayer === 0 && W.B[ty * N + tx] >= 2);
            px = safeLoaded.x;
            py = safeLoaded.y;
          }
        }
        const loadedFloorY = house ? resolveHouseElevation(px, py, 0) : 0;
        W.player.x = px;
        W.player.y = py;
        W.player.sky = sky;
        W.player.dive = dive;
        W.player.glowdeep = glowdeep;
        W.player.moonroad = moonroad;
        W.player.house = house;
        W.player.houseFloorY = loadedFloorY;
        W.player.outdoorPose = null;
        W.player.isWingFlapping = false;
        W.player.isDivingPose = false;
        W.player.isFlying = false;
        W.player.groundFlightEnabled = false;
        W.player.realmTransition = null;
        W.player.z = 0;
        W.player.vz = 0;
        W.companionPos.x = px - 26;
        W.companionPos.y = py + 4;
        setPlayerPos({
          x: px,
          y: py,
          sky,
          dive,
          swim: false,
          glowdeep,
          moonroad,
          house,
          houseFloorY: loadedFloorY,
        });
        snapCamera();
      }
    },
    [resetGameStateToFresh, snapCamera]
  );
  applySaveSnapshotRef.current = applySaveSnapshotToState;

  // Save game state strictly to the currently selected slot
  const handleSaveGame = useCallback(
    (showNotification: boolean = true) => {
      const slot = currentSlotRef.current;
      const snapshot = serializeSaveSnapshot();
      try {
        writeSlotSaveRaw(slot, JSON.stringify(snapshot));
        setSaveSlotRevision((r) => r + 1);
        if (showNotification) showToast(`Game saved to Slot ${slot}! 💾`);
      } catch (e) {
        if (showNotification) showToast('Saving failed');
      }
    },
    [serializeSaveSnapshot, showToast]
  );
  saveGameFnRef.current = handleSaveGame;

  // Select Save Slot (isolates every slot cleanly and clears state for empty slots)
  const handleSelectSlot = useCallback(
    (slotNum: number) => {
      setCurrentSlot(slotNum);
      currentSlotRef.current = slotNum;
      try {
        localStorage.setItem(LOCAL_STORAGE_ACTIVE_SLOT_KEY, String(slotNum));
      } catch {}
      const saved = readSlotSaveRaw(slotNum);
      if (saved) {
        try {
          const data = JSON.parse(saved);
          applySaveSnapshotToState(data);
          showToast(`Loaded Slot ${slotNum}! ✨`);
          return;
        } catch (e) {}
      }
      resetGameStateToFresh({ resetAppearance: true });
      showToast(`Slot ${slotNum} is empty — ready for a fresh journey! 🌱`);
    },
    [applySaveSnapshotToState, resetGameStateToFresh, showToast]
  );

  // Erase a specific save slot cleanly
  const handleDeleteSlot = useCallback(
    (slotNum: number) => {
      try {
        eraseSlotSave(slotNum);
      } catch {}
      if (slotNum === currentSlotRef.current) {
        resetGameStateToFresh({ resetAppearance: true });
      }
      setSaveSlotRevision((r) => r + 1);
      showToast(`Cleared Slot ${slotNum} — ready for a fresh start! 🌱`);
    },
    [resetGameStateToFresh, showToast]
  );

  // Start a fresh adventure in the active slot (opening cutscene -> character creation -> gameplay)
  const handleStartNewGame = useCallback(
    (preserveEmptySlotLook: boolean = false) => {
      const slot = currentSlotRef.current;
      try {
        eraseSlotSave(slot);
      } catch {}
      resetGameStateToFresh({ resetAppearance: !preserveEmptySlotLook });
      pendingCharCreatorAfterIntroRef.current = true;
      setSaveSlotRevision((r) => r + 1);
      audio.init();
      snapCamera();
      setActiveModal('none');
      setGameState('creating');
      triggerCutscene('intro');
    },
    [resetGameStateToFresh, snapCamera, triggerCutscene]
  );

  // Finalize character creation and begin gameplay in Mochi Hamlet
  const handleCompleteCharacterCreator = useCallback(
    (finalName: string) => {
      const cleanedName = finalName.trim().slice(0, 20) || 'Mochi';
      const nextLook = { ...playerLookRef.current, name: cleanedName };
      playerLookRef.current = nextLook;
      setPlayerLook(nextLook);

      if (currentChapterRef.current === 1 && !unlockedCutscenesRef.current.includes('wake')) {
        const nextUnlocked = [...unlockedCutscenesRef.current, 'wake'];
        unlockedCutscenesRef.current = nextUnlocked;
        setUnlockedCutscenes(nextUnlocked);
      }

      try {
        writeSlotSaveRaw(currentSlotRef.current, JSON.stringify(serializeSaveSnapshot()));
      } catch {}
      setSaveSlotRevision((r) => r + 1);
      snapCamera();
      setActiveModal('none');
      setGameState('playing');
      showToast('🌟 Chapter 1: Morning After — Talk to Pip near the Lantern Tree!');
      evalStoryFnRef.current();
      checkAchFnRef.current();
    },
    [serializeSaveSnapshot, showToast, snapCamera]
  );

  const handleCancelCharacterCreator = useCallback(() => {
    pendingCharCreatorAfterIntroRef.current = false;
    setActiveModal('none');
    setGameState('title');
  }, []);

  // Carry Over from Mochi Meadows 1 into a fresh active slot
  const handleCarryOverMM1 = (code?: string) => {
    let legacyData: any = null;
    if (code) {
      try {
        legacyData = JSON.parse(atob(code));
      } catch (e) {
        showToast('Decoded custom save code! ✨');
      }
    } else {
      try {
        const raw = localStorage.getItem(LOCAL_STORAGE_LEGACY_SAVE);
        if (raw) {
          legacyData = JSON.parse(raw);
        }
      } catch {
        // ignore storage/parse errors
      }
    }

    const slot = currentSlotRef.current;
    try {
      eraseSlotSave(slot);
    } catch {}
    resetGameStateToFresh({ resetAppearance: true });

    // Grant exclusive First-Dream Scarf, Golden Note, and 100 Island Coins cleanly on top of fresh state
    coinsRef.current = 100;
    totalCoinsRef.current = 100;
    setCoins(100);
    setTotalCoins(100);
    const carryUpgrades = { firstDreamScarf: 1, goldenNote: 1 };
    upgradesRef.current = carryUpgrades;
    setUpgrades(carryUpgrades);
    if (legacyData?.L) {
      const carryLook = { ...createDefaultPlayerLook(), ...legacyData.L, hat: 'crown' };
      playerLookRef.current = carryLook;
      setPlayerLook(carryLook);
    }
    try {
      writeSlotSaveRaw(slot, JSON.stringify(serializeSaveSnapshot()));
    } catch {}
    setSaveSlotRevision((r) => r + 1);
    audio.chime();
    showToast(`🌸 MM1 Carry-Over Blessing saved to Slot ${slot}! First-Dream Scarf & 100 coins!`);
    snapCamera();
    setGameState('playing');
  };

  castSpellFnRef.current = handleCastSpell;
  portalInteractFnRef.current = handlePortalInteract;

  // Stable callbacks for React.memo(TouchControls) & React.memo(Hud) so ticks never trigger redundant UI reconciliations
  const handleTouchJoystickMove = useCallback((dx: number, dy: number, active: boolean) => {
    const tj = worldRef.current.touchJoystick;
    if (!active && tj.active) {
      lastJoystickEndMsRef.current = performance.now();
    }
    tj.active = active;
    tj.startX = 0;
    tj.startY = 0;
    tj.curX = dx;
    tj.curY = dy;
  }, []);

  const handleToggleTouchSmoothing = useCallback(() => {
    setSettings((prev) => {
      const nextVal = (prev.touchSmoothing ?? 1) ? 0 : 1;
      const updated = { ...prev, touchSmoothing: nextVal };
      try {
        localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      return updated;
    });
  }, []);

  const handleStableDash = useCallback(() => dashFnRef.current(), []);
  const handleStableJump = useCallback(() => jumpFnRef.current(), []);
  const handleStableJumpHoldChange = useCallback((held: boolean) => {
    touchJumpHeldRef.current = held;
  }, []);
  const handleStableDescendHoldChange = useCallback((held: boolean) => {
    touchDescendHeldRef.current = held;
  }, []);
  const handleStableDive = useCallback(() => diveFnRef.current(), []);
  const handleStableSail = useCallback(() => sailFnRef.current(), []);
  const handleStableFlightAction = useCallback(
    (action: 'ground_fly' | 'land' | 'to_sky' | 'to_ground') => flightActionFnRef.current(action),
    []
  );
  const handleStableFish = useCallback(() => startFishingFnRef.current(), []);
  const handleStablePortal = useCallback(() => portalInteractFnRef.current(), []);
  const handleStableCastSpell = useCallback((idx: number) => castSpellFnRef.current(idx), []);
  const handleStableTouchCastSpell = useCallback((idx: number) => {
    setSelectedSpellIdx(idx);
    castSpellFnRef.current(idx);
  }, []);
  const handleStableCycleSpell = useCallback(() => {
    setSelectedSpellIdx((s) => (s + 1) % MAGIC_SPELLS.length);
  }, []);
  const handleStableTalk = useCallback(() => {
    const npc = activeNpcRef.current;
    if (npc) {
      audio.init();
      npc.met = true;
      npc.mv = 0;
      npc.weatherBehavior = 'idle';
      npc.weatherPoseY = 0;
      setQuestRevision((r) => r + 1);
      setActiveModal('dialog');
    }
  }, []);
  const handleStableTownInteract = useCallback(() => {
    const act = nearbyTownActionRef.current;
    const W = worldRef.current;
    if (!act && !W.player.outdoorPose) return;
    audio.init();
    if (W.player.outdoorPose || act?.kind === 'stand_up') {
      standUpFromOutdoorPose(false);
      return;
    }
    if (!act) return;
    if (act.kind === 'market' || act.kind === 'board') {
      setActiveMarketTown(act.townName);
      setMarketInitialTab(act.kind);
      setActiveModal('market');
      return;
    }
    const target = nearbyTownWorldTargetRef.current;
    if (!target) return;
    if (act.kind === 'bench') {
      const exitX = W.player.x;
      const exitY = W.player.y;
      const seatX = target.x + 0.06 * T;
      const seatY = target.y - 0.04 * T;
      W.player.outdoorPose = {
        mode: 'sit',
        x: seatX,
        y: seatY,
        elevationY: 0.44,
        facingYaw: 0,
        exitX,
        exitY,
        label: act.label,
      };
      W.player.x = seatX;
      W.player.y = seatY;
      W.player.vx = 0;
      W.player.vy = 0;
      W.player.moveTarget = null;
      outdoorPoseEnteredAtRef.current = performance.now();
      W.player.st = Math.min(100, W.player.st + 10);
      setStamina(Math.round(W.player.st));
      audio.pop();
      showToast('🪑 Resting on the 3D Oak Bench (+⚡ & +✨ regenerating) — move to stand up!');
      return;
    }
    if (act.kind === 'bistro') {
      const tx = act.tx ?? Math.floor(target.x / T);
      const ty = act.ty ?? Math.floor(target.y / T);
      const rotY = hash(tx, ty, 601) * Math.PI;
      const s1x = target.x - 0.58 * T * Math.cos(rotY);
      const s1y = target.y + 0.58 * T * Math.sin(rotY);
      const s2x = target.x + 0.58 * T * Math.cos(rotY);
      const s2y = target.y - 0.58 * T * Math.sin(rotY);
      const d1 = Math.hypot(W.player.x - s1x, W.player.y - s1y);
      const d2 = Math.hypot(W.player.x - s2x, W.player.y - s2y);
      const seatX = d1 <= d2 ? s1x : s2x;
      const seatY = d1 <= d2 ? s1y : s2y;
      const facingYaw = Math.atan2(target.x - seatX, target.y - seatY);
      const exitX = W.player.x;
      const exitY = W.player.y;
      W.player.outdoorPose = {
        mode: 'sit',
        x: seatX,
        y: seatY,
        elevationY: 0.355,
        facingYaw,
        exitX,
        exitY,
        label: act.label,
      };
      W.player.x = seatX;
      W.player.y = seatY;
      W.player.vx = 0;
      W.player.vy = 0;
      W.player.moveTarget = null;
      outdoorPoseEnteredAtRef.current = performance.now();
      W.player.st = Math.min(100, W.player.st + 12);
      W.player.mp = Math.min(100, W.player.mp + 10);
      setStamina(Math.round(W.player.st));
      setMana(Math.round(W.player.mp));
      audio.chime();
      showToast('🍵 Sipping warm café tea at the 3D Bistro Table (+⚡ & +✨)!');
      return;
    }
    if (act.kind === 'well') {
      const key = `${act.tx ?? 0},${act.ty ?? 0}`;
      const nowSec = W.time;
      const lastWish = wellCooldownsRef.current[key] ?? -999;
      W.player.st = Math.min(100, W.player.st + 16);
      W.player.mp = Math.min(100, W.player.mp + 16);
      setStamina(Math.round(W.player.st));
      setMana(Math.round(W.player.mp));
      spawnMagicRing(W.magicRings, { x: target.x, y: target.y, m: 0.7, r: 72, c: '#7de8ff' });
      audio.chime();
      if (nowSec - lastWish >= 20) {
        wellCooldownsRef.current[key] = nowSec;
        setCoins((c) => c + 4);
        setTotalCoins((c) => c + 4);
        spawnWorldPopup(target.x, target.y - 22, '🪙 +4 Lucky Wish!', '#ffe875');
        showToast(`⛲ Made a wish at the ${act.townName} Wishing Well (+4 🪙, +16% ⚡ & +16% ✨)!`);
      } else {
        showToast(`⛲ Refreshed by crisp spring water from the ${act.townName} Well (+16% ⚡ & +16% ✨)!`);
      }
      return;
    }
    if (act.kind === 'fountain') {
      W.player.st = Math.min(100, W.player.st + 22);
      W.player.mp = Math.min(100, W.player.mp + 18);
      setStamina(Math.round(W.player.st));
      setMana(Math.round(W.player.mp));
      spawnMagicRing(W.magicRings, { x: target.x, y: target.y, m: 0.85, r: 90, c: '#a8f0ff' });
      spawnPooledBurst(W.particles, ['#ffffff', '#9eeeff', '#ffd23f'], 12, 68, target.x, target.y, { life: 0.85, shape: 'spark' });
      audio.chime();
      showToast(`✨ Splashed in the ${act.townName} Town Fountain (+22% ⚡ & +18% ✨)!`);
      return;
    }
    if (act.kind === 'signpost') {
      const sortedTowns = W.towns
        .filter((tw) => tw.w === 0)
        .map((tw) => {
          const txW = tw.x * T + T / 2;
          const tyW = tw.y * T + T / 2;
          const dx = txW - target.x;
          const dy = tyW - target.y;
          const distTiles = Math.round(Math.hypot(dx, dy) / T);
          const ns = dy < -T * 2 ? 'N' : dy > T * 2 ? 'S' : '';
          const ew = dx > T * 2 ? 'E' : dx < -T * 2 ? 'W' : '';
          return { name: tw.n, distTiles, dir: ns + ew || 'Here' };
        })
        .sort((a, b) => a.distTiles - b.distTiles)
        .slice(0, 2);
      const summary = sortedTowns.map((t) => `${t.name} (${t.dir}, ${t.distTiles}t)`).join(' · ');
      audio.pop();
      showToast(`🪧 Road Signpost: ${summary}`);
      return;
    }
    if (act.kind === 'flower_cart') {
      W.player.mp = Math.min(100, W.player.mp + 12);
      setMana(Math.round(W.player.mp));
      spawnPooledBurst(W.particles, ['#ff9ebb', '#ffd23f', '#ffffff'], 10, 52, target.x, target.y, { life: 0.9, shape: 'petal' });
      audio.chime();
      showToast(`💐 Inhaled fresh blossoms from the ${act.townName} Flower Cart (+12% ✨)!`);
      return;
    }
    if (act.kind === 'lantern') {
      const skyInfo = getSkyTimeInfo(W.time, Boolean(settingsRef.current.night));
      const curWeatherId = weatherRef.current.currentWeather.id;
      const litNow = skyInfo.nightWeight > 0.25 || skyInfo.sunsetWeight > 0.25 || curWeatherId === 'aurora' || curWeatherId === 'stardust';
      W.player.st = Math.min(100, W.player.st + (litNow ? 10 : 5));
      W.player.mp = Math.min(100, W.player.mp + (litNow ? 10 : 4));
      setStamina(Math.round(W.player.st));
      setMana(Math.round(W.player.mp));
      audio.pop();
      showToast(
        litNow
          ? `🏮 Warmed paws beside the glowing amber Street Lantern (+10% ⚡ & +10% ✨)!`
          : `🏮 Inspected the wrought-iron Street Lantern (${skyInfo.icon} ${skyInfo.label}) — lights ignite at dusk!`
      );
    }
  }, [showToast, spawnWorldPopup]);
  townInteractFnRef.current = handleStableTownInteract;
  const handleStableCycleMusic = useCallback(() => cycleMusicFnRef.current(), []);
  const handleStableCycleCamera = useCallback(() => cycleCameraFnRef.current(), []);
  const handleStableOpenMap = useCallback(() => setActiveModal('map'), []);
  const handleStableOpenJournal = useCallback(() => {
    setJournalInitialTab('quests');
    setActiveModal('journal');
  }, []);
  const handleStableOpenAchievements = useCallback(() => {
    setJournalInitialTab('achievements');
    setActiveModal('journal');
  }, []);
  const handleStableOpenPause = useCallback(() => {
    setPauseInitialTab('menu');
    setActiveModal('pause');
  }, []);
  const handleStableOpenGazette = useCallback(() => {
    markGazetteSlotSeen();
    setHasNewGazette(false);
    setActiveModal('gazette');
  }, []);

  // Save automatically when closing/reloading browser tab while playing
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (gameStateRef.current === 'playing' && settingsRef.current.auto) {
        saveGameFnRef.current(false);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Keep game canvas backing resolution crisp and aligned with CSS viewport (debounced against mobile URL-bar jitter)
  useEffect(() => {
    let resizeTimer: number | null = null;
    let lastTouchW = -1;
    let lastTouchH = -1;

    const applyResize = (force = false) => {
      const dev = deviceRef.current;
      const lowQ = Boolean(settingsRef.current.low);
      const canvas = canvasRef.current;
      if (canvas) {
        const vv = window.visualViewport;
        const cw = Math.max(1, canvas.parentElement?.clientWidth || vv?.width || window.innerWidth);
        const ch = Math.max(1, canvas.parentElement?.clientHeight || vv?.height || window.innerHeight);
        if (
          !force &&
          dev.isTouch &&
          lastTouchW > 0 &&
          Math.abs(cw - lastTouchW) <= 2 &&
          Math.abs(ch - lastTouchH) < 36
        ) {
          return;
        }
        lastTouchW = cw;
        lastTouchH = ch;
        const r3d = renderer3DRef.current;
        const dpr = computeViewportDpr(
          cw,
          ch,
          dev.pixelRatio || 1,
          dev.isPhone,
          dev.isTablet,
          lowQ,
          Boolean(r3d?.isSoftwareGl),
          settingsRef.current.gfxQuality ?? 0,
          Boolean(r3d?.isDiscreteGpu)
        );
        const bw = Math.max(1, Math.round(cw * dpr));
        const bh = Math.max(1, Math.round(ch * dpr));
        if (canvas.width !== bw) canvas.width = bw;
        if (canvas.height !== bh) canvas.height = bh;
      }
      const r3d = renderer3DRef.current;
      if (r3d) {
        const vv = window.visualViewport;
        const mw = Math.max(1, threeMountRef.current?.clientWidth || vv?.width || window.innerWidth);
        const mh = Math.max(1, threeMountRef.current?.clientHeight || vv?.height || window.innerHeight);
        const dpr = computeViewportDpr(
          mw,
          mh,
          dev.pixelRatio || 1,
          dev.isPhone,
          dev.isTablet,
          lowQ,
          r3d.isSoftwareGl,
          settingsRef.current.gfxQuality ?? 0,
          r3d.isDiscreteGpu
        );
        r3d.resize(mw, mh, dpr);
      }
    };

    const onWindowResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        applyResize(false);
      }, 120);
    };
    const onOrientation = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        applyResize(true);
      }, 60);
    };

    applyResize(true);
    window.addEventListener('resize', onWindowResize, { passive: true });
    window.addEventListener('orientationchange', onOrientation, { passive: true });
    window.visualViewport?.addEventListener('resize', onWindowResize, { passive: true });
    window.screen?.orientation?.addEventListener?.('change', onOrientation);
    return () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onWindowResize);
      window.removeEventListener('orientationchange', onOrientation);
      window.visualViewport?.removeEventListener('resize', onWindowResize);
      window.screen?.orientation?.removeEventListener?.('change', onOrientation);
    };
  }, [device.width, device.height, device.isPortraitViewport, device.pixelRatio, settings.low, settings.gfxQuality, webglReady]);

  // Main Canvas Game Loop (mounted once with live refs — zero loop teardowns on state changes)
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();
    let lastLoopWorkMs = 0;
    let emaWorkMs = 12;
    let emaFrameMs = 16.7;
    let slowFrameStreak = 0;
    let fastFrameStreak = 0;
    let adaptiveLowQ = false;
    let drsScale = 1.0;
    let drsSlowStreak = 0;
    let drsFastStreak = 0;
    let lastDrsAdjustMs = 0;
    let lastAudioEnvSyncMs = 0;
    let lastAudioEnvKey = '';
    const projOut = { x: 0, y: 0, visible: false };
    const playerProjOut = { x: 0, y: 0, visible: false };

    const loop = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        lastLoopWorkMs = 0;
        slowFrameStreak = 0;
        fastFrameStreak = 0;
        animId = requestAnimationFrame(loop);
        return;
      }

      const W = worldRef.current;
      const liveSettings = settingsRef.current;
      const liveSeason = currentSeasonRef.current;
      W.season = liveSeason;
      const liveDevice = deviceRef.current;
      const isPhone = liveDevice.isPhone;
      const isTablet = liveDevice.isTablet;
      const r3d = renderer3DRef.current;

      // Render live orbiting 3D Great Lantern Tree & Mochi diorama behind TitleScreen
      if (gameStateRef.current !== 'playing') {
        const dtTitle = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
        lastTime = now;
        const cutsceneOpen = activeCutsceneRef.current !== null;
        const modalOpen = activeModalRef.current !== 'none';
        if (!cutsceneOpen && !modalOpen && r3d && !r3d.isContextLost()) {
          W.time += dtTitle;
          const wSys = weatherRef.current;
          let sync = syncState3DRef.current;
          if (!sync) {
            sync = {
              B: W.B,
              DK: W.DK,
              UD: W.UD,
              TW: W.TW,
              SB: W.SB,
              SD: W.SD,
              stars: W.stars,
              pearls: W.pearls,
              feathers: W.feathers,
              rings: W.rings,
              glowSpores: W.glowSpores,
              moonNotes: W.moonNotes,
              questItems: W.questItems,
              fish: W.fish,
              towns: W.towns,
              npcs: W.npcs,
              hollows: W.hollows,
              blooms: W.blooms,
              magicRings: W.magicRings,
              particles: W.particles,
              spellProjectiles: W.spellProjectiles,
              iceMap: W.iceMap,
              lilyMap: W.lilyMap,
              hotSprings: W.hotSprings,
              dkRevision: W.dkRevision,
              echoTargets3D: W.echoTargets3D,
              glowdeepPortal: W.glowdeepPortal,
              moonGatePortal: W.moonGatePortal,
              playerHomePortal: W.playerHomePortal,
              dashGhosts: W.dashGhosts,
              player: W.player,
              companionPos: W.companionPos,
              playerLook: playerLookRef.current,
              companionId: playerLookRef.current.companion ?? 'gloom',
              time: W.time,
              season: liveSeason,
              weatherId: wSys.currentWeather.id,
              weatherParticleType: wSys.currentWeather.particleType,
              nightCycleEnabled: Boolean(liveSettings.night),
              lullabyDone: lullabyDoneRef.current,
              fireplaceLit: cottageStateRef.current.fireplaceLit !== false,
              nearestNpc: null,
              activeSpellTimers: {
                frostShieldTimer: 0,
                hugTimer: 0,
                starSenseTimer: 0,
                dawnTimer: 0,
                warmthTimer: 0,
                dreamwalkTimer: 0,
                tideTimer: 0,
                moonPullTimer: 0,
                echoTimer: 0,
                frostGlowTimer: 0,
                thermalGlideTimer: 0,
                echoMagnetTimer: 0,
              },
              lowQuality: Boolean(liveSettings.low) || isPhone || isTablet,
              gfxQuality: liveSettings.gfxQuality ?? 0,
              bloomEnabled: (liveSettings.bloom ?? 1) !== 0,
              wayfinderTarget: null,
              spellCastTime: -99,
              spellCastColor: '#ffd23f',
              comboStreak: 0,
              isTitleMode: true,
              cameraYaw: 0,
              cameraPitch: 0,
              cameraZoom: 1,
              cameraPreset: CAMERA_PRESETS_3D[liveSettings.camPreset ?? 0] ?? 'cozy',
            };
            syncState3DRef.current = sync;
          } else {
            sync.B = W.B;
            sync.DK = W.DK;
            sync.UD = W.UD;
            sync.TW = W.TW;
            sync.SB = W.SB;
            sync.SD = W.SD;
            sync.stars = W.stars;
            sync.pearls = W.pearls;
            sync.feathers = W.feathers;
            sync.rings = W.rings;
            sync.glowSpores = W.glowSpores;
            sync.moonNotes = W.moonNotes;
            sync.questItems = W.questItems;
            sync.fish = W.fish;
            sync.towns = W.towns;
            sync.npcs = W.npcs;
            sync.hollows = W.hollows;
            sync.blooms = W.blooms;
            sync.magicRings = W.magicRings;
            sync.particles = W.particles;
            sync.iceMap = W.iceMap;
            sync.lilyMap = W.lilyMap;
            sync.hotSprings = W.hotSprings;
            sync.dkRevision = W.dkRevision;
            sync.echoTargets3D = W.echoTargets3D;
            sync.glowdeepPortal = W.glowdeepPortal;
            sync.moonGatePortal = W.moonGatePortal;
            sync.playerHomePortal = W.playerHomePortal;
            sync.dashGhosts = W.dashGhosts;
            sync.player = W.player;
            sync.companionPos = W.companionPos;
            sync.playerLook = playerLookRef.current;
            sync.companionId = playerLookRef.current.companion ?? 'gloom';
            sync.time = W.time;
            sync.season = liveSeason;
            sync.weatherId = wSys.currentWeather.id;
            sync.weatherParticleType = wSys.currentWeather.particleType;
            sync.nightCycleEnabled = Boolean(liveSettings.night);
            sync.lullabyDone = lullabyDoneRef.current;
            sync.fireplaceLit = cottageStateRef.current.fireplaceLit !== false;
            sync.houseLiveEffects = null;
            sync.nearestNpc = null;
            sync.activeSpellTimers.frostShieldTimer = 0;
            sync.activeSpellTimers.hugTimer = 0;
            sync.activeSpellTimers.starSenseTimer = 0;
            sync.activeSpellTimers.dawnTimer = 0;
            sync.activeSpellTimers.warmthTimer = 0;
            sync.activeSpellTimers.dreamwalkTimer = 0;
            sync.activeSpellTimers.tideTimer = 0;
            sync.activeSpellTimers.moonPullTimer = 0;
            sync.activeSpellTimers.echoTimer = 0;
            sync.activeSpellTimers.frostGlowTimer = 0;
            sync.activeSpellTimers.thermalGlideTimer = 0;
            sync.activeSpellTimers.echoMagnetTimer = 0;
            sync.lowQuality = Boolean(liveSettings.low) || isPhone || isTablet;
            sync.gfxQuality = liveSettings.gfxQuality ?? 0;
            sync.bloomEnabled = (liveSettings.bloom ?? 1) !== 0;
            sync.wayfinderTarget = null;
            sync.spellCastTime = -99;
            sync.spellCastColor = '#ffd23f';
            sync.comboStreak = 0;
            sync.isTitleMode = true;
            sync.cameraYaw = 0;
            sync.cameraPitch = 0;
            sync.cameraZoom = 1;
            sync.cameraPreset = CAMERA_PRESETS_3D[liveSettings.camPreset ?? 0] ?? 'cozy';
          }
          r3d.render(sync, dtTitle);
        }
        animId = requestAnimationFrame(loop);
        return;
      }

      const frameWorkStart = performance.now();
      const rawFrameMs = now - lastTime;
      const dt = Math.max(0, Math.min(0.05, rawFrameMs / 1000));
      lastTime = now;
      const liveUpgrades = upgradesRef.current;
      const lowQ = Boolean(liveSettings.low);

      // Stable adaptive quality & Dynamic Resolution Scaling (DRS) across PC, tablets & phones
      if (rawFrameMs > 2 && rawFrameMs < 240) {
        emaFrameMs = emaFrameMs * 0.92 + rawFrameMs * 0.08;
      }
      if (!isPhone && !liveDevice.isLowEnd && lastLoopWorkMs > 0) {
        emaWorkMs = emaWorkMs * 0.9 + Math.min(80, lastLoopWorkMs) * 0.1;
        const isGpuSlow = rawFrameMs > 38 && rawFrameMs < 240;
        if (lastLoopWorkMs > 42 || isGpuSlow) {
          slowFrameStreak++;
          fastFrameStreak = 0;
          if (slowFrameStreak >= 22) adaptiveLowQ = true;
        } else {
          slowFrameStreak = 0;
          if (emaWorkMs < 16 && rawFrameMs < 24) {
            fastFrameStreak++;
            if (fastFrameStreak >= 300) adaptiveLowQ = false;
          }
        }
      }
      // Gentle hysteresis-guarded DRS for phones, tablets & integrated GPUs (keeps frame pacing silky with zero pumping)
      if ((isPhone || isTablet || liveDevice.isLowEnd) && r3d && !r3d.isSoftwareGl) {
        const minDrs = isPhone ? 0.72 : 0.8;
        if (rawFrameMs > 2 && rawFrameMs < 240 && now - lastDrsAdjustMs >= 1600) {
          if (emaFrameMs > 21.5 && drsScale > minDrs + 0.01) {
            drsSlowStreak++;
            drsFastStreak = 0;
            if (drsSlowStreak >= 36) {
              drsScale = Math.max(minDrs, Number((drsScale - 0.08).toFixed(2)));
              drsSlowStreak = 0;
              lastDrsAdjustMs = now;
            }
          } else if (emaFrameMs < 15.6 && drsScale < 0.99 && now - lastDrsAdjustMs >= 2600) {
            drsFastStreak++;
            drsSlowStreak = 0;
            if (drsFastStreak >= 150) {
              drsScale = Math.min(1.0, Number((drsScale + 0.06).toFixed(2)));
              drsFastStreak = 0;
              lastDrsAdjustMs = now;
            }
          } else {
            drsSlowStreak = Math.max(0, drsSlowStreak - 1);
            drsFastStreak = Math.max(0, drsFastStreak - 1);
          }
        }
      } else {
        drsScale = 1.0;
      }

      const dropNonEssentialUi = false;
      const effLowQ = lowQ || isPhone || liveDevice.isLowEnd || adaptiveLowQ;
      const viewScale = liveDevice.viewScale || 1;
      W.time += dt;

      // Update Weather System simulation in zoomed world-view coordinates
      const canvasEl = canvasRef.current;
      const logicalW = canvasEl ? canvasEl.clientWidth || liveDevice.width : liveDevice.width;
      const logicalH = canvasEl ? canvasEl.clientHeight || liveDevice.height : liveDevice.height;
      weatherRef.current.update(
        dt,
        logicalW / viewScale,
        logicalH / viewScale,
        W.player.dive
      );

      // Update NPC Weather Behavior strictly for NPCs on the player's current layer with terrain walkability guard
      const activeWorldLayer = W.player.house ? undefined : getPlayerLayer(W.player);
      const canNpcWalk = (nx: number, ny: number, npc: NPC) => {
        const tx = Math.floor(nx / T);
        const ty = Math.floor(ny / T);
        if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1) return false;
        const lyr = getNpcLayer(npc);
        if (lyr === 3) return isGlowdeepWalkable(tx, ty);
        if (lyr === 4) return isMoonRoadWalkable(tx, ty);
        if (lyr === 2) {
          const idx = ty * N + tx;
          return W.SB[idx] > 0 && W.SD[idx] === 0;
        }
        if (lyr === 1) {
          const idx = ty * N + tx;
          return W.UD[idx] !== 5 && W.UD[idx] !== 6;
        }
        const idx = ty * N + tx;
        return W.B[idx] >= 2 && !isSurfaceSolidDk(W.DK[idx]);
      };
      const talkingNpc = activeModalRef.current === 'dialog' ? activeNpcRef.current : null;
      updateNPCWeatherBehavior(W.npcs, weatherRef.current.currentWeather.id, W.time, dt, activeWorldLayer, W.towns, canNpcWalk, talkingNpc);

      // Tick living patrol routes for Sky Kingdom guards, nobles, scholars & civilians
      if (activeWorldLayer === 2 && skyPatrolsRef.current.size > 0) {
        const patrols = skyPatrolsRef.current;
        for (let i = 0; i < W.npcs.length; i++) {
          const n = W.npcs[i];
          if (!n.sky) continue;
          const p = patrols.get(n.n);
          if (!p || p.points.length === 0) continue;
          // Pause completely while being talked to or when player is right beside them to chat
          if ((talkingNpc && n === talkingNpc) || Math.hypot(W.player.x - n.x, W.player.y - n.y) < 76) {
            n.mv = 0;
            continue;
          }
          if (p.wait > 0) {
            p.wait -= dt;
            n.mv = 0;
            continue;
          }
          const wp = p.points[p.idx];
          const wx = (p.anchorTx + wp[0]) * T + T / 2;
          const wy = (p.anchorTy + wp[1]) * T + T / 2;
          const dx = wx - n.x;
          const dy = wy - n.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 6) {
            p.idx = (p.idx + 1) % p.points.length;
            p.wait = 1.4 + (i % 4) * 0.55;
            n.mv = 0;
          } else {
            const step = Math.min(dist, p.speed * T * dt);
            const nx = n.x + (dx / dist) * step;
            const ny = n.y + (dy / dist) * step;
            const ntx = Math.floor(nx / T);
            const nty = Math.floor(ny / T);
            const idxTile = nty * N + ntx;
            if (ntx > 1 && nty > 1 && ntx < N - 2 && nty < N - 2 && W.SB[idxTile] > 0 && W.SD[idxTile] !== 1 && W.SD[idxTile] !== 9 && W.SD[idxTile] !== 10) {
              n.x = nx;
              n.y = ny;
              n.tx = wx;
              n.ty = wy;
              n.f = dx >= 0 ? 1 : -1;
              n.mv = 1;
            } else {
              // Gently hop to the next waypoint if an edge tile is solid
              p.idx = (p.idx + 1) % p.points.length;
              p.wait = 0.6;
              n.mv = 0;
            }
          }
        }
      }

      // Update audio biome, weather/season crossfade & HUD realm location (diff-guarded)
      const tileX = (W.player.x / T) | 0;
      const tileY = (W.player.y / T) | 0;
      let curB = 3;
      let audioBiome = 3;
      if (W.player.house) {
        audioBiome = 3;
        audio.setBiome(3);
        const roomId = getHouseRoomAt(W.player.x, W.player.y, W.player.houseFloorY || 0);
        const roomLabel =
          roomId === 'living'
            ? '🏡 Living Atrium'
            : roomId === 'kitchen'
            ? '🍳 Kitchen & Bakery'
            : roomId === 'dining'
            ? '🍽️ Banquet Hall'
            : roomId === 'bedroom'
            ? '🛏️ Master Suite'
            : roomId === 'study'
            ? '📚 Grand Library'
            : roomId === 'observatory'
            ? '🔭 2F · Sky Observatory'
            : roomId === 'atelier'
            ? '🎨 2F · Painter’s Atelier'
            : roomId === 'tea_loft'
            ? '🍵 2F · Moonlight Tea Loft'
            : roomId === 'conservatory'
            ? '🌿 Botanical Sunroom'
            : roomId === 'laundry'
            ? '🧺 Mudroom & Laundry'
            : roomId === 'lounge'
            ? '🎵 Game & Vinyl Lounge'
            : roomId === 'attic'
            ? '🗝️ 2F · Collector’s Attic'
            : roomId === 'patio'
            ? '⛱️ Sunlit Patio Terrace'
            : '🛁 Bath & Reef Spa';
        if (hudSyncRef.current.biome !== roomLabel) {
          hudSyncRef.current.biome = roomLabel;
          setCurrentBiomeName(roomLabel);
        }
      } else if (tileX >= 0 && tileY >= 0 && tileX < N && tileY < N) {
        curB = W.B[tileY * N + tileX];
        let nextBiome: string;
        if (W.player.glowdeep) {
          audioBiome = 22;
          audio.setBiome(22);
          nextBiome = 'Glowdeep Caverns';
        } else if (W.player.moonroad) {
          audioBiome = 23;
          audio.setBiome(23);
          nextBiome = 'The Moon Road';
        } else if (W.player.dive) {
          audioBiome = 24;
          audio.setBiome(24);
          nextBiome = 'Undersea Reef';
        } else if (W.player.sky) {
          audioBiome = 21;
          audio.setBiome(21);
          nextBiome = 'Cirrus Sky Kingdom';
        } else {
          audioBiome = curB;
          audio.setBiome(curB);
          nextBiome = BIOME_NAMES[curB] || 'Sunny Meadow';
        }
        if (hudSyncRef.current.biome !== nextBiome) {
          hudSyncRef.current.biome = nextBiome;
          setCurrentBiomeName(nextBiome);
        }
      }
      const wSysLoop = weatherRef.current;
      const envKey = `${wSysLoop.currentWeather.id}|${
        wSysLoop.isTransitioning ? wSysLoop.targetWeather.id : wSysLoop.currentWeather.id
      }|${audioBiome}|${liveSeason}`;
      if (envKey !== lastAudioEnvKey || (wSysLoop.isTransitioning && now - lastAudioEnvSyncMs >= 220)) {
        lastAudioEnvKey = envKey;
        lastAudioEnvSyncMs = now;
        audio.setEnvironment({
          weatherId: wSysLoop.currentWeather.id,
          targetWeatherId: wSysLoop.isTransitioning ? wSysLoop.targetWeather.id : wSysLoop.currentWeather.id,
          transitionProgress: wSysLoop.isTransitioning ? wSysLoop.transitionProgress : 0,
          biomeId: audioBiome,
          seasonId: liveSeason,
        });
        const shouldSubmerge =
          Boolean(W.player.dive) ||
          W.player.realmTransition?.kind === 'dive_down' ||
          Boolean(merfolkTransformStateRef.current);
        if (!W.player.realmTransition || W.player.realmTransition.kind === 'dive_down') {
          audio.setUnderwaterAudio(shouldSubmerge, shouldSubmerge ? 0.85 : 0.75);
        }
      }

      // 1. Player Movement & Input handling (freeze cleanly when modal or cutscene is open)
      const isControlLocked =
        gameStateRef.current !== 'playing' ||
        activeModalRef.current !== 'none' ||
        activeCutsceneRef.current !== null;

      let ix = 0;
      let iy = 0;
      let rawCamIx = 0;
      let rawCamIy = 0;
      let touchSprint = false;
      let usedTouchJoystick = false;
      const hasKeyboardDir =
        W.keys.has('d') ||
        W.keys.has('arrowright') ||
        W.keys.has('a') ||
        W.keys.has('arrowleft') ||
        W.keys.has('s') ||
        W.keys.has('arrowdown') ||
        W.keys.has('w') ||
        W.keys.has('arrowup');
      const touchSmoothEnabled = (liveSettings.touchSmoothing ?? 1) !== 0;
      const activeRealmTr = W.player.realmTransition;

      if (isControlLocked || activeRealmTr) {
        if (W.keys.size > 0 && isControlLocked) W.keys.clear();
        if (isControlLocked) {
          W.touchJoystick.active = false;
          W.touchJoystick.smoothX = 0;
          W.touchJoystick.smoothY = 0;
          touchJumpHeldRef.current = false;
          touchDescendHeldRef.current = false;
        }
        W.player.moveTarget = null;
      } else {
        if (W.keys.has('d') || W.keys.has('arrowright')) ix += 1;
        if (W.keys.has('a') || W.keys.has('arrowleft')) ix -= 1;
        if (W.keys.has('s') || W.keys.has('arrowdown')) iy += 1;
        if (W.keys.has('w') || W.keys.has('arrowup')) iy -= 1;

        if (W.touchJoystick.active) {
          const jx = W.touchJoystick.curX - W.touchJoystick.startX;
          const jy = W.touchJoystick.curY - W.touchJoystick.startY;
          const rawDist = Math.hypot(jx, jy);
          if (touchSmoothEnabled) {
            const deadzone = 0.11;
            let targetJx = 0;
            let targetJy = 0;
            if (rawDist > deadzone) {
              const normX = jx / rawDist;
              const normY = jy / rawDist;
              const normMag = Math.min(1, (rawDist - deadzone) / (1 - deadzone));
              const curvedMag = Math.pow(normMag, 1.24);
              targetJx = normX * curvedMag;
              targetJy = normY * curvedMag;
            }
            const prevSmoothDist = Math.hypot(W.touchJoystick.smoothX, W.touchJoystick.smoothY);
            const tgtDist = Math.hypot(targetJx, targetJy);
            let stickLambda = 13.5;
            if (prevSmoothDist < 0.03 && tgtDist > 0.05) {
              stickLambda = 19.0;
            } else if (prevSmoothDist > 0.05 && tgtDist > 0.05) {
              const dirDot =
                (W.touchJoystick.smoothX * targetJx + W.touchJoystick.smoothY * targetJy) /
                (prevSmoothDist * tgtDist);
              stickLambda = dirDot > 0.85 ? 10.0 : 14.5;
            } else if (tgtDist <= 0.01) {
              stickLambda = 18.0;
            }
            const stickAlpha = 1 - Math.exp(-stickLambda * dt);
            W.touchJoystick.smoothX += (targetJx - W.touchJoystick.smoothX) * stickAlpha;
            W.touchJoystick.smoothY += (targetJy - W.touchJoystick.smoothY) * stickAlpha;

            const smoothDist = Math.hypot(W.touchJoystick.smoothX, W.touchJoystick.smoothY);
            if (smoothDist > 0.025) {
              ix += W.touchJoystick.smoothX;
              iy += W.touchJoystick.smoothY;
              usedTouchJoystick = true;
              if (rawDist > 0.87 || smoothDist > 0.84) {
                touchSprint = true;
              }
            }
          } else {
            W.touchJoystick.smoothX = jx;
            W.touchJoystick.smoothY = jy;
            if (rawDist > 0.1) {
              const normX = jx / rawDist;
              const normY = jy / rawDist;
              const strength = Math.min(1, (rawDist - 0.1) / 0.85);
              ix += normX * strength;
              iy += normY * strength;
              usedTouchJoystick = true;
              if (rawDist > 0.86) {
                touchSprint = true;
              }
            }
          }
        } else if (W.touchJoystick.smoothX !== 0 || W.touchJoystick.smoothY !== 0) {
          const decay = Math.exp(-20 * dt);
          W.touchJoystick.smoothX *= decay;
          W.touchJoystick.smoothY *= decay;
          if (Math.hypot(W.touchJoystick.smoothX, W.touchJoystick.smoothY) < 0.01) {
            W.touchJoystick.smoothX = 0;
            W.touchJoystick.smoothY = 0;
          }
        }

        // Rotate manual directional input by active 3D camera yaw so WASD/joystick always align with screen
        rawCamIx = ix;
        rawCamIy = iy;
        const activeCamPreset = r3d ? CAMERA_PRESETS_3D[liveSettings.camPreset ?? 0] ?? 'cozy' : 'cozy';
        const effectiveYaw =
          camera3DStateRef.current.yaw + (activeCamPreset === 'third_backward' ? Math.PI : 0);
        if (r3d && effectiveYaw !== 0 && (ix !== 0 || iy !== 0)) {
          const cosY = Math.cos(effectiveYaw);
          const sinY = Math.sin(effectiveYaw);
          const rx = ix * cosY + iy * sinY;
          const ry = -ix * sinY + iy * cosY;
          ix = rx;
          iy = ry;
        }

        const manualInputMag = Math.hypot(ix, iy);
        if (W.player.house && W.player.housePose) {
          if (manualInputMag > 0.25 && now - housePoseEnteredAtRef.current > 220) {
            standUpHouseFnRef.current();
          } else {
            ix = 0;
            iy = 0;
            W.player.moveTarget = null;
          }
        } else if (!W.player.house && W.player.outdoorPose) {
          if (manualInputMag > 0.25 && now - outdoorPoseEnteredAtRef.current > 220) {
            standUpFromOutdoorPose(true);
          } else {
            ix = 0;
            iy = 0;
            W.player.moveTarget = null;
          }
        } else if (manualInputMag > 0.05) {
          // Manual directional input overrides click-to-move destination
          W.player.moveTarget = null;
          pendingHouseTargetRef.current = null;
          houseWaypointsRef.current = [];
          if (W.player.house && manualInputMag > 0.25) {
            setHousePanelMode((prev) => (prev !== 'none' ? 'none' : prev));
          }
        } else if (W.player.moveTarget) {
          const tx = W.player.moveTarget.x - W.player.x;
          const ty = W.player.moveTarget.y - W.player.y;
          const tDist = Math.hypot(tx, ty);
          const pending = W.player.house ? pendingHouseTargetRef.current : null;
          const sameFloorAsPending = pending
            ? Math.abs((pending.floorY ?? 0) - (W.player.houseFloorY || 0)) < 1.25
            : false;
          if (
            pending &&
            sameFloorAsPending &&
            Math.hypot(pending.x - W.player.x, pending.y - W.player.y) <= Math.max(T * 1.15, pending.radius * T * 0.94)
          ) {
            W.player.moveTarget = null;
            pendingHouseTargetRef.current = null;
            houseWaypointsRef.current = [];
            houseActionFnRef.current(pending.action);
          } else if (tDist < 9) {
            if (W.player.house && houseWaypointsRef.current.length > 0) {
              W.player.moveTarget = houseWaypointsRef.current.shift()!;
            } else {
              W.player.moveTarget = null;
              if (pending && sameFloorAsPending) {
                pendingHouseTargetRef.current = null;
                houseActionFnRef.current(pending.action);
              }
            }
          } else {
            ix = tx / tDist;
            iy = ty / tDist;
          }
        }
      }

      const len = Math.hypot(ix, iy);
      const moveMag = Math.min(1, len);
      if (len > 0) {
        ix /= len;
        iy /= len;
        const curDirLen = Math.hypot(W.player.dx, W.player.dy);
        if (touchSmoothEnabled && usedTouchJoystick && !hasKeyboardDir && curDirLen > 0.01) {
          const curAng = Math.atan2(W.player.dy, W.player.dx);
          const tgtAng = Math.atan2(iy, ix);
          const diff = ((tgtAng - curAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          const turnRate = W.player.isFlying ? 9.5 : W.player.swim || W.player.dive ? 11.0 : 14.0;
          const newAng = curAng + diff * (1 - Math.exp(-turnRate * dt));
          W.player.dx = Math.cos(newAng);
          W.player.dy = Math.sin(newAng);
        } else {
          W.player.dx = ix;
          W.player.dy = iy;
        }
        const faceThreshold = touchSmoothEnabled && usedTouchJoystick ? 0.24 : 0.15;
        if (Math.abs(W.player.dx) > faceThreshold) W.player.face = W.player.dx > 0 ? 1 : -1;
      } else if (r3d && !isControlLocked && !activeRealmTr && (CAMERA_PRESETS_3D[liveSettings.camPreset ?? 0] ?? 'cozy') === 'first_person') {
        const lookDx = -Math.sin(camera3DStateRef.current.yaw);
        const lookDy = -Math.cos(camera3DStateRef.current.yaw);
        W.player.dx = lookDx;
        W.player.dy = lookDy;
        if (Math.abs(lookDx) > 0.15) W.player.face = lookDx > 0 ? 1 : -1;
      }

      // Smooth automatic follow camera exclusively for 3rd Person (Forward) view
      if (
        r3d &&
        !isControlLocked &&
        !activeRealmTr &&
        activeModalRef.current !== 'fishing' &&
        !W.player.housePose &&
        !W.player.outdoorPose &&
        len > 0 &&
        (CAMERA_PRESETS_3D[liveSettings.camPreset ?? 0] ?? 'cozy') === 'third_forward'
      ) {
        const cam = camera3DStateRef.current;
        const manualOverrideActive =
          cam.dragging || (cam.lastManualYawMs > 0 && now - cam.lastManualYawMs < 1100);
        if (!manualOverrideActive) {
          const rawMag = Math.hypot(rawCamIx, rawCamIy);
          const isClickMove = rawMag <= 0.05 && Boolean(W.player.moveTarget);
          const sX = rawMag > 0.05 ? rawCamIx / rawMag : 0;
          const sY = rawMag > 0.05 ? rawCamIy / rawMag : 0;
          // Avoid whipping 180° when stepping backward directly toward the camera
          const backingStraight = !isClickMove && sY > 0.55 && Math.abs(sX) < 0.55;
          if (!backingStraight) {
            const targetCamYaw = Math.atan2(W.player.dx, W.player.dy) + Math.PI;
            const yawDelta = ((targetCamYaw - cam.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            const speedBoost = W.player.isFlying || W.player.isSprinting ? 1.28 : 1.0;
            let followLambda = 0;
            if (isClickMove) {
              followLambda = (W.player.house ? 2.4 : 3.4) * speedBoost;
            } else if (Math.abs(sX) > 0.08) {
              const turnWeight = 0.45 + 0.55 * Math.min(1, Math.abs(sX) / 0.7);
              followLambda = (W.player.house ? 1.8 : 2.3) * turnWeight * speedBoost;
            } else if (sY < 0) {
              followLambda = (W.player.house ? 1.8 : 2.4) * speedBoost;
            }
            if (followLambda > 0 && Math.abs(yawDelta) > 0.0005) {
              cam.yaw += yawDelta * (1 - Math.exp(-followLambda * dt));
            }
          }
        }
      }

      const curTileIdx = tileY * N + tileX;
      const isSurface = !W.player.house && !W.player.sky && !W.player.dive && !W.player.glowdeep && !W.player.moonroad;
      const onFrozenIce = isSurface && W.iceMap.has(curTileIdx) && W.iceMap.get(curTileIdx)! > W.time;
      const onLilyPad = isSurface && W.lilyMap.has(curTileIdx) && W.lilyMap.get(curTileIdx)! > W.time;
      const inGlowCanal = W.player.glowdeep && tileX >= 0 && tileY >= 0 && tileX < N && tileY < N && getGlowdeepCell(tileX, tileY) === 'canal';
      const inWaterTile = Boolean(
        !activeRealmTr && ((isSurface && curB < 2 && !onFrozenIce && !onLilyPad) || inGlowCanal)
      );
      const isSailing = Boolean(W.player.sailing && isSurface && !activeRealmTr);
      const isSwimming = inWaterTile && !isSailing && !W.player.isFlying && W.player.z <= 4;

      // Physical Sky Flight & Deep Ocean Dive Transition Simulation (curved arcs, zero ground clipping, chunk-safe)
      if (!isControlLocked && activeRealmTr) {
        activeRealmTr.progress = Math.min(1, activeRealmTr.progress + dt / activeRealmTr.duration);
        const p = activeRealmTr.progress;
        const ldx = activeRealmTr.startDx ?? 1;
        const ldy = activeRealmTr.startDy ?? 0;
        const perpX = -ldy;
        const perpY = ldx;

        const pathDx = activeRealmTr.targetX - activeRealmTr.startX;
        const pathDy = activeRealmTr.targetY - activeRealmTr.startY;
        const pathDist = Math.hypot(pathDx, pathDy);

        const switchAt =
          activeRealmTr.kind === 'sky_ascend'
            ? 0.45
            : activeRealmTr.kind === 'sky_descend'
            ? 0.34
            : activeRealmTr.kind === 'dive_down'
            ? 0.30
            : 0.56;

        // Keep horizontal displacement during Stage 1 compact (<= 2.6 tiles) so terrain chunks never churn mid-takeoff
        const maxStage1Dist = 84;
        const stage1T = pathDist > maxStage1Dist ? maxStage1Dist / pathDist : 0.36;
        const midX = activeRealmTr.startX + pathDx * stage1T;
        const midY = activeRealmTr.startY + pathDy * stage1T;

        let baseNextX = activeRealmTr.startX;
        let baseNextY = activeRealmTr.startY;
        let arcOffsetX = 0;
        let arcOffsetY = 0;

        if (p < switchAt) {
          const u1 = p / switchAt;
          const s1 = u1 * u1 * (3 - 2 * u1);
          baseNextX = activeRealmTr.startX + (midX - activeRealmTr.startX) * s1;
          baseNextY = activeRealmTr.startY + (midY - activeRealmTr.startY) * s1;
          const bankCurve = Math.sin(u1 * Math.PI);
          const fwdPush = activeRealmTr.kind === 'sky_descend' || activeRealmTr.kind === 'sky_ascend' ? 52 : 28;
          const latSwoop = activeRealmTr.kind === 'sky_ascend' ? 28 : activeRealmTr.kind === 'dive_up' ? 20 : 18;
          arcOffsetX = ldx * bankCurve * fwdPush + perpX * bankCurve * latSwoop;
          arcOffsetY = ldy * bankCurve * fwdPush + perpY * bankCurve * latSwoop;
        } else {
          const u2 = (p - switchAt) / (1 - switchAt);
          const s2 = u2 * u2 * (3 - 2 * u2);
          baseNextX = midX + (activeRealmTr.targetX - midX) * s2;
          baseNextY = midY + (activeRealmTr.targetY - midY) * s2;
          const glideWave = Math.sin(u2 * Math.PI);
          const latGlide =
            activeRealmTr.kind === 'sky_ascend' || activeRealmTr.kind === 'sky_descend'
              ? Math.sin(u2 * Math.PI * 1.15) * 38
              : Math.sin(u2 * Math.PI * 1.25) * 24;
          arcOffsetX = perpX * glideWave * latGlide * 0.65;
          arcOffsetY = perpY * glideWave * latGlide * 0.65;
        }

        const nextX = baseNextX + arcOffsetX;
        const nextY = baseNextY + arcOffsetY;
        const stepDx = nextX - W.player.x;
        const stepDy = nextY - W.player.y;
        const stepD = Math.hypot(stepDx, stepDy);
        if (stepD > 0.2) {
          W.player.dx = stepDx / stepD;
          W.player.dy = stepDy / stepD;
          if (Math.abs(W.player.dx) > 0.15) W.player.face = W.player.dx > 0 ? 1 : -1;
        }
        W.player.vx = dt > 0.001 ? stepDx / dt : 0;
        W.player.vy = dt > 0.001 ? stepDy / dt : 0;
        W.player.x = nextX;
        W.player.y = nextY;
        W.player.isMoving = true;
        W.player.isSprinting = false;

        activeRealmTr.trailTick += dt;
        const emitTrail = activeRealmTr.trailTick >= 0.11 && W.particles.length < 135;
        if (emitTrail) activeRealmTr.trailTick = 0;

        if (activeRealmTr.kind === 'sky_ascend') {
          if (p < switchAt) {
            const u1 = p / switchAt;
            W.player.isWingFlapping = true;
            W.player.isGliding = false;
            W.player.isDivingPose = false;
            W.player.swim = false;
            W.player.z = activeRealmTr.startZ + (252 - activeRealmTr.startZ) * Math.pow(u1, 0.88);
            W.player.vz = 230;
          } else {
            if (!activeRealmTr.switched) {
              activeRealmTr.switched = true;
              W.player.sky = true;
              W.player.dive = false;
              W.player.swim = false;
              W.player.wasSwimming = false;
              W.player.z = 136;
              W.player.vz = 18;
              triggerRealmFlash('#ffffff', 0.10);
              spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 0.68, r: 96, c: '#d8f4ff' });
              setPlayerPos({
                x: W.player.x,
                y: W.player.y,
                sky: true,
                dive: false,
                swim: false,
                glowdeep: false,
                moonroad: false,
                house: false,
                houseFloorY: 0,
              });
            }
            const u2 = (p - switchAt) / (1 - switchAt);
            W.player.isWingFlapping = u2 < 0.14;
            W.player.isGliding = u2 >= 0.14;
            W.player.z = Math.max(0, 136 * Math.pow(1 - u2, 1.24));
            W.player.vz = u2 < 0.14 ? 12 : -110 * (1 - u2 * 0.55);
          }
          if (emitTrail) {
            spawnPooledParticle(W.particles, {
              x: W.player.x + (Math.random() - 0.5) * 18,
              y: W.player.y + 4,
              vx: (Math.random() - 0.5) * 20,
              vy: (Math.random() - 0.5) * 16,
              z: Math.max(8, W.player.z - 6),
              vz: -28,
              shape: Math.random() > 0.45 ? 'petal' : 'spark',
              size: 0.9,
              l: 0.52,
              maxL: 0.52,
              c: Math.random() > 0.4 ? '#ffffff' : '#9eeeff',
            });
          }
        } else if (activeRealmTr.kind === 'sky_descend') {
          if (p < switchAt) {
            const u1 = p / switchAt;
            W.player.isWingFlapping = u1 < 0.35;
            W.player.isGliding = u1 >= 0.35;
            W.player.isDivingPose = false;
            // Arc up & forward off cloud islands without ever sinking negatively through cloud terrain
            const hopArch = Math.sin(u1 * Math.PI) * 52;
            W.player.z = activeRealmTr.startZ * (1 - u1 * 0.4) + hopArch + 14 * u1;
            W.player.vz = u1 < 0.45 ? 125 : -95;
          } else {
            if (!activeRealmTr.switched) {
              activeRealmTr.switched = true;
              W.player.sky = false;
              W.player.dive = false;
              W.player.swim = false;
              W.player.z = 238;
              W.player.vz = -125;
              triggerRealmFlash('#fff9eb', 0.10);
              spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y, m: 0.62, r: 90, c: '#ffe8f4' });
              setPlayerPos({
                x: W.player.x,
                y: W.player.y,
                sky: false,
                dive: false,
                swim: false,
                glowdeep: false,
                moonroad: false,
                house: false,
                houseFloorY: 0,
              });
            }
            const u2 = (p - switchAt) / (1 - switchAt);
            W.player.isWingFlapping = false;
            W.player.isGliding = true;
            W.player.z = Math.max(0, 238 * Math.pow(1 - u2, 1.3));
            W.player.vz = -118 * (1 - u2 * 0.62);
          }
          if (emitTrail) {
            spawnPooledParticle(W.particles, {
              x: W.player.x + (Math.random() - 0.5) * 16,
              y: W.player.y + 4,
              vx: (Math.random() - 0.5) * 18,
              vy: (Math.random() - 0.5) * 14,
              z: Math.max(8, W.player.z),
              vz: 14,
              shape: 'petal',
              size: 0.88,
              l: 0.5,
              maxL: 0.5,
              c: Math.random() > 0.45 ? '#ffd6eb' : '#ffffff',
            });
          }
        } else if (activeRealmTr.kind === 'dive_down') {
          if (p < switchAt) {
            const u1 = p / switchAt;
            W.player.isDivingPose = true;
            W.player.isWingFlapping = false;
            W.player.isGliding = false;
            W.player.swim = u1 >= 0.72;
            // Crisp dolphin arch kissing surface wave cleanly (never sinking beneath opaque seabed!)
            W.player.z = activeRealmTr.startZ * (1 - u1) + Math.sin(u1 * Math.PI) * 34 - u1 * 3;
            W.player.vz = u1 < 0.45 ? 120 : -150;
            if (u1 >= 0.78 && !activeRealmTr.splashDone) {
              activeRealmTr.splashDone = true;
              spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.68, r: 78, c: '#9eeeff' });
              audio.pop();
            }
          } else {
            if (!activeRealmTr.switched) {
              activeRealmTr.switched = true;
              W.player.dive = true;
              W.player.sky = false;
              W.player.swim = false;
              W.player.wasSwimming = false;
              W.player.z = 150;
              W.player.vz = -145;
              spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.7, r: 82, c: '#7de8ff' });
              setPlayerPos({
                x: W.player.x,
                y: W.player.y,
                sky: false,
                dive: true,
                swim: false,
                glowdeep: false,
                moonroad: false,
                house: false,
                houseFloorY: 0,
              });
            }
            const u2 = (p - switchAt) / (1 - switchAt);
            const s2 = u2 * u2 * (3 - 2 * u2);
            W.player.isDivingPose = true;
            W.player.z = Math.max(44, 150 * Math.pow(1 - s2, 1.15) + 44 * s2);
            W.player.vz = -145 * Math.sin(Math.max(0.06, u2) * Math.PI) * (1 - u2 * 0.45);
          }
          if (emitTrail) {
            spawnPooledParticle(W.particles, {
              x: W.player.x + (Math.random() - 0.5) * 16,
              y: W.player.y + 4,
              vx: (Math.random() - 0.5) * 16,
              vy: -12 - Math.random() * 12,
              z: Math.max(4, W.player.z + 6),
              vz: 44,
              shape: 'orb',
              size: 0.85,
              l: 0.56,
              maxL: 0.56,
              c: Math.random() > 0.35 ? '#d6fbff' : '#7de4ff',
            });
          }
        } else if (activeRealmTr.kind === 'dive_up') {
          if (p < switchAt) {
            const u1 = p / switchAt;
            W.player.isDivingPose = true;
            W.player.isWingFlapping = false;
            W.player.isGliding = false;
            W.player.z = activeRealmTr.startZ + (158 - activeRealmTr.startZ) * Math.pow(u1, 1.04);
            W.player.vz = 165;
          } else {
            if (!activeRealmTr.switched) {
              activeRealmTr.switched = true;
              W.player.dive = false;
              W.player.swim = true;
              W.player.wasSwimming = true;
              W.player.z = -3;
              W.player.vz = 195;
              audio.pop();
              spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.72, r: 80, c: '#b8f2ff' });
              setPlayerPos({
                x: W.player.x,
                y: W.player.y,
                sky: false,
                dive: false,
                swim: true,
                glowdeep: false,
                moonroad: false,
                house: false,
                houseFloorY: 0,
              });
            }
            const u2 = (p - switchAt) / (1 - switchAt);
            W.player.isDivingPose = u2 < 0.62;
            W.player.swim = u2 >= 0.38;
            if (u2 < 0.72) {
              const bU = u2 / 0.72;
              W.player.z = -3 + Math.sin(bU * Math.PI) * 44;
              W.player.vz = Math.cos(bU * Math.PI) * 165;
            } else {
              const setU = (u2 - 0.72) / 0.28;
              W.player.z = Math.max(0, 6 * (1 - setU));
              W.player.vz = -45 * (1 - setU);
            }
          }
          if (emitTrail) {
            spawnPooledParticle(W.particles, {
              x: W.player.x + (Math.random() - 0.5) * 16,
              y: W.player.y + 4,
              vx: (Math.random() - 0.5) * 18,
              vy: -14 - Math.random() * 14,
              z: Math.max(4, W.player.z),
              vz: 38,
              shape: 'orb',
              size: 0.86,
              l: 0.54,
              maxL: 0.54,
              c: Math.random() > 0.35 ? '#ffffff' : '#9eeeff',
            });
          }
        }

        if (p >= 1) {
          const doneCb = activeRealmTr.onLandTrigger;
          const kind = activeRealmTr.kind;
          W.player.x = activeRealmTr.targetX;
          W.player.y = activeRealmTr.targetY;
          W.player.vx = 0;
          W.player.vy = 0;
          W.player.z = kind === 'dive_down' ? 44 : 0;
          W.player.vz = 0;
          W.player.jumpCount = 0;
          W.player.isMoving = false;
          W.player.isWingFlapping = false;
          W.player.isGliding = false;
          W.player.isDivingPose = false;
          W.player.realmTransition = null;
          if (kind === 'sky_ascend') {
            const landTx = Math.max(0, Math.min(N - 1, (W.player.x / T) | 0));
            const landTy = Math.max(0, Math.min(N - 1, (W.player.y / T) | 0));
            const overSkyVoid = W.SB[landTy * N + landTx] === 0;
            W.player.isFlying = overSkyVoid;
            if (overSkyVoid) W.player.z = 26;
          } else {
            W.player.isFlying = false;
            W.player.groundFlightEnabled = false;
          }
          if (kind === 'dive_up' || kind === 'sky_descend') {
            const landTx = (W.player.x / T) | 0;
            const landTy = (W.player.y / T) | 0;
            const landInWater = landTx >= 0 && landTy >= 0 && landTx < N && landTy < N && W.B[landTy * N + landTx] < 2;
            W.player.swim = landInWater;
            W.player.wasSwimming = landInWater;
          } else {
            W.player.swim = false;
            W.player.wasSwimming = false;
          }
          spawnMagicRing(W.magicRings, {
            x: W.player.x,
            y: W.player.y + 4,
            m: 0.65,
            r: kind === 'dive_down' || kind === 'dive_up' ? 68 : 95,
            c: kind === 'dive_down' || kind === 'dive_up' ? '#9eeeff' : '#fff5d6',
          });
          audio.pop();
          if (kind === 'dive_up') {
            W.player.o2 = Math.max(W.player.o2, 42);
          }
          setPlayerPos({
            x: W.player.x,
            y: W.player.y,
            sky: W.player.sky,
            dive: W.player.dive,
            swim: W.player.swim,
            flying: W.player.isFlying,
            glowdeep: W.player.glowdeep,
            moonroad: W.player.moonroad,
            house: W.player.house,
            houseFloorY: W.player.houseFloorY || 0,
          });
          if (doneCb) doneCb();
        }
      }

      // Prune expired ice tiles, lily path pads, and hot springs so 3D props & collisions stay exact
      if (W.iceMap.size > 0) {
        for (const [k, exp] of W.iceMap) {
          if (exp <= W.time) W.iceMap.delete(k);
        }
      }
      if (W.lilyMap.size > 0) {
        for (const [k, exp] of W.lilyMap) {
          if (exp <= W.time) W.lilyMap.delete(k);
        }
      }
      if (W.hotSprings.length > 0) {
        for (let hi = W.hotSprings.length - 1; hi >= 0; hi--) {
          if (W.hotSprings[hi].expires <= W.time) W.hotSprings.splice(hi, 1);
        }
      }

      // Water Entry Splash & Exit Hop (pooled)
      if (!activeRealmTr) {
        if (isSwimming && !W.player.wasSwimming && W.player.z <= 4) {
          const ringColor = inGlowCanal ? '#64f5c1' : '#a8f0ff';
          const dropColor = inGlowCanal ? '#4cf2ff' : '#8fd5ff';
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.62, r: inGlowCanal ? 62 : 52, c: ringColor });
          for (let sp = 0; sp < (inGlowCanal ? 10 : 8); sp++) {
            const sa = (sp / (inGlowCanal ? 10 : 8)) * Math.PI * 2;
            spawnPooledParticle(W.particles, {
              x: W.player.x,
              y: W.player.y + 4,
              vx: Math.cos(sa) * 52,
              vy: Math.sin(sa) * 38,
              z: 4,
              vz: 72,
              az: -220,
              drag: 1.4,
              size: inGlowCanal ? 0.96 : 0.85,
              shape: 'orb',
              l: 0.44,
              maxL: 0.44,
              c: sp % 2 === 0 ? (inGlowCanal ? '#caffef' : '#ffffff') : dropColor,
            });
          }
          if (inGlowCanal) {
            spawnWorldPopup(W.player.x, W.player.y - 22, '🧜 Tail Glide', '#64f5c1');
          }
          audio.pop();
        } else if (
          !inWaterTile &&
          isSailing &&
          len > 0.25 &&
          W.player.z <= 4
        ) {
          // Smooth auto-dock when steering Puddle II onto a beach or dock!
          W.player.sailing = false;
          W.player.vz = Math.max(W.player.vz, 78);
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 6, m: 0.5, r: 42, c: '#ffe8b8' });
          spawnWorldPopup(W.player.x, W.player.y - 24, '⚓ Ashore!', '#f5deb3');
          audio.pop();
        } else if (
          !inWaterTile &&
          W.player.wasSwimming &&
          !isSailing &&
          !W.player.sky &&
          !W.player.dive &&
          !W.player.isFlying &&
          len > 0.25 &&
          W.player.z <= 4
        ) {
          W.player.vz = Math.max(W.player.vz, 96);
          spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 6, m: 0.45, r: 30, c: '#b8f2ff' });
        }
        W.player.wasSwimming = isSwimming;
        W.player.swim = isSwimming;
      }

      if (W.player.st <= 0.4) W.player.stExhausted = true;
      else if (W.player.st >= 16) W.player.stExhausted = false;
      const wantsSprint = !activeRealmTr && (W.keys.has('shift') || touchSprint);
      const isRunning = wantsSprint && len > 0 && W.player.st > 0 && !W.player.stExhausted;
      if (!activeRealmTr) W.player.isSprinting = isRunning;

      const isJumpHeld = !isControlLocked && !activeRealmTr && (W.keys.has(' ') || touchJumpHeldRef.current);
      const isDescendHeld =
        !isControlLocked &&
        !activeRealmTr &&
        (W.keys.has('x') || W.keys.has('control') || touchDescendHeldRef.current);
      const hasSustainedFlight =
        W.player.sky ||
        W.thermalGlideTimer > 0 ||
        Boolean(liveUpgrades.cloud) ||
        Boolean(W.player.groundFlightEnabled);
      if (!hasSustainedFlight && W.player.isFlying && !activeRealmTr) {
        W.player.isFlying = false;
      }
      if (inWaterTile && isDescendHeld && W.player.z <= 3 && W.player.isFlying && !activeRealmTr) {
        W.player.isFlying = false;
        W.player.groundFlightEnabled = false;
      }
      const isGliding =
        !activeRealmTr &&
        !W.player.house &&
        !W.player.dive &&
        !isSwimming &&
        (W.player.isFlying ||
          (W.player.z > 6 && (W.player.jumpCount >= 2 || (W.player.vz < 18 && (isJumpHeld || W.thermalGlideTimer > 0)))));
      if (!activeRealmTr) {
        W.player.isWingFlapping = Boolean(
          (W.player.sky || W.player.isFlying) &&
            (isJumpHeld || (W.player.z > 2 && W.player.vz > 24))
        );
        W.player.isGliding = isGliding && !W.player.isWingFlapping;
        W.player.isDivingPose = false;
      }

      let baseSpeed = 160 * (liveUpgrades.boots ? 1.15 : 1);
      if (isSailing) {
        const jibMult = liveUpgrades.boat_jib ? (isRunning ? 1.22 : 1.15) : 1;
        const hydroMult = liveUpgrades.boat_hull ? 1.15 : 1;
        baseSpeed =
          (isRunning ? 278 : 228) *
          (liveUpgrades.boat_sail ? 1.25 : 1) *
          jibMult *
          hydroMult *
          (liveUpgrades.boots ? 1.15 : 1);
      } else if (isSwimming) {
        const swimPace = inGlowCanal ? (isRunning ? 190 : 170) : isRunning ? 156 : 138;
        baseSpeed = (curB === 0 && !inGlowCanal ? swimPace - 8 : swimPace) * (liveUpgrades.boots ? 1.12 : 1);
      } else if (onLilyPad) {
        baseSpeed *= 1.12;
      }
      if (W.player.dive) {
        const divePace = isRunning ? 186 : 168;
        baseSpeed = divePace * (liveUpgrades.boots ? 1.12 : 1);
      }
      if (W.player.sky || W.player.isFlying) {
        baseSpeed = 236 * (isDescendHeld && len > 0 ? 1.24 : 1);
      } else if (isGliding) {
        baseSpeed = Math.max(baseSpeed, 204) * (isDescendHeld && len > 0 ? 1.28 : 1);
      }

      // Surface Dunes / Frostbite Tundra terrain feel (Cozy Scarf grants smooth traction boost)
      if (isSurface && (curB === 6 || curB === 7)) {
        baseSpeed *= liveUpgrades.cozy_scarf ? 1.05 : 0.94;
      }

      // Active Weather gameplay modifiers (speed, stamina cost/regen & mana regen)
      const weatherCfg = weatherRef.current.currentWeather;
      const weatherMods = weatherCfg.modifiers;
      const weatherSpeedMult =
        weatherCfg.id === 'snowy' && liveUpgrades.cozy_scarf
          ? Math.max(1, weatherMods.speedMultiplier)
          : weatherMods.speedMultiplier;
      baseSpeed *= weatherSpeedMult;

      // Active spell speed boosts, trails & buffs
      if (W.starSenseTimer > 0) W.starSenseTimer = Math.max(0, W.starSenseTimer - dt);
      if (W.frostGlowTimer > 0) W.frostGlowTimer = Math.max(0, W.frostGlowTimer - dt);
      if (W.thermalGlideTimer > 0) {
        W.thermalGlideTimer = Math.max(0, W.thermalGlideTimer - dt);
        if (W.player.sky || isGliding) {
          baseSpeed *= 1.22;
          W.player.st = Math.min(100, W.player.st + 24 * dt);
          if (Math.random() < 0.45 && W.particles.length < 185) {
            spawnPooledParticle(W.particles, {
              x: W.player.x + (Math.random() - 0.5) * 18,
              y: W.player.y + 4,
              vx: -ix * 28 + (Math.random() - 0.5) * 20,
              vy: -iy * 28 - 10,
              z: Math.max(8, W.player.z),
              vz: 38,
              az: -15,
              size: 0.95,
              shape: 'spark',
              l: 0.68,
              c: Math.random() > 0.4 ? '#ff9642' : '#ffe073',
            });
          }
        }
      }
      if (W.tideTimer > 0) {
        W.tideTimer = Math.max(0, W.tideTimer - dt);
        baseSpeed *= 1.35;
      }
      if (W.dreamwalkTimer > 0) {
        W.dreamwalkTimer = Math.max(0, W.dreamwalkTimer - dt);
        baseSpeed *= 1.32;
        if (len > 0 && Math.random() < 0.35 && W.particles.length < 180) {
          const dwVar = getSeasonalSpellVariant('dreamwalk', currentSeasonRef.current);
          spawnPooledParticle(W.particles, {
            x: W.player.x + (Math.random() - 0.5) * 14,
            y: W.player.y + (Math.random() - 0.5) * 10,
            vx: -ix * 25,
            vy: -iy * 25 - 10,
            shape: 'crystal',
            l: 0.65,
            c: dwVar ? (Math.random() > 0.5 ? dwVar.orbiterColor : dwVar.orbiterAccent) : '#b48cff',
          });
        }
      }
      if (W.warmthTimer > 0) {
        W.warmthTimer = Math.max(0, W.warmthTimer - dt);
        baseSpeed *= 1.2;
        if (len > 0 && Math.random() < 0.3 && W.particles.length < 180) {
          const ewVar = getSeasonalSpellVariant('ember_warmth', currentSeasonRef.current);
          spawnPooledParticle(W.particles, {
            x: W.player.x + (Math.random() - 0.5) * 12,
            y: W.player.y + 8,
            vx: -ix * 20,
            vy: -14 - Math.random() * 14,
            shape: 'spark',
            l: 0.5,
            c: ewVar ? (Math.random() > 0.5 ? ewVar.orbiterColor : ewVar.orbiterAccent) : '#ff7b47',
          });
        }
      }
      if (W.frostShieldTimer > 0) {
        W.frostShieldTimer = Math.max(0, W.frostShieldTimer - dt);
        baseSpeed *= 1.15;
        if (len > 0 && Math.random() < 0.25 && W.particles.length < 180) {
          const fbVar = getSeasonalSpellVariant('frost_bridge', currentSeasonRef.current);
          spawnPooledParticle(W.particles, {
            x: W.player.x + (Math.random() - 0.5) * 16,
            y: W.player.y + 6,
            vx: -ix * 18,
            vy: -10,
            shape: 'crystal',
            l: 0.55,
            c: fbVar?.orbiterColor || '#b8f2ff',
          });
        }
      }
      if (W.bloomStepTimer > 0) {
        W.bloomStepTimer = Math.max(0, W.bloomStepTimer - dt);
        W.bloomStepCooldown = Math.max(0, W.bloomStepCooldown - dt);
        W.player.st = Math.min(100, W.player.st + 12 * dt);
        if (len > 0 && W.bloomStepCooldown <= 0) {
          W.bloomStepCooldown = 0.16;
          W.blooms.push({
            x: W.player.x + (Math.random() - 0.5) * 14,
            y: W.player.y + 8 + (Math.random() - 0.5) * 6,
            u: W.player.dive,
            b: W.time,
            c: (Math.random() * 4) | 0,
            e: W.time + 22,
          });
        }
      }
      if (W.hugTimer > 0) {
        W.hugTimer = Math.max(0, W.hugTimer - dt);
        W.player.mp = Math.min(100, W.player.mp + 8 * dt);
        W.player.st = Math.min(100, W.player.st + 14 * dt);
        if (Math.random() < 0.08 && W.particles.length < 180) {
          spawnPooledParticle(W.particles, {
            x: W.player.x + (Math.random() - 0.5) * 24,
            y: W.player.y - 8,
            vx: (Math.random() - 0.5) * 14,
            vy: -24,
            shape: 'heart',
            l: 0.75,
            c: '#ff9ebb',
          });
        }
      }
      if (W.echoTimer > 0) W.echoTimer = Math.max(0, W.echoTimer - dt);
      if (W.dawnTimer > 0) {
        W.dawnTimer = Math.max(0, W.dawnTimer - dt);
        baseSpeed *= 1.25;
      }
      // Active Hot Springs rapidly rejuvenate Stamina & Oxygen + emit cozy steam puffs
      if (W.hotSprings.length > 0) {
        for (let hi = 0; hi < W.hotSprings.length; hi++) {
          const hs = W.hotSprings[hi];
          if (Math.random() < 0.25 && W.particles.length < 185) {
            spawnPooledParticle(W.particles, {
              x: hs.x + (Math.random() - 0.5) * 56,
              y: hs.y + (Math.random() - 0.5) * 40,
              vx: (Math.random() - 0.5) * 12,
              vy: -22 - Math.random() * 14,
              z: 4,
              vz: 35,
              az: -5,
              l: 0.9,
              c: Math.random() > 0.35 ? '#d8fff8' : '#ffb878',
            });
          }
          if (Math.hypot(W.player.x - hs.x, W.player.y - hs.y) <= 125) {
            W.player.st = Math.min(100, W.player.st + 45 * dt);
            W.player.o2 = Math.min(100, W.player.o2 + 50 * dt);
            W.player.mp = Math.min(100, W.player.mp + 16 * dt);
          }
        }
      }
      if (W.marketSpeedTimer > 0) {
        W.marketSpeedTimer = Math.max(0, W.marketSpeedTimer - dt);
        baseSpeed *= 1.22;
      }
      if (W.marketWarmthTimer > 0) {
        W.marketWarmthTimer = Math.max(0, W.marketWarmthTimer - dt);
        baseSpeed *= 1.08;
        W.player.st = Math.min(100, W.player.st + 6 * dt);
      }
      if (W.marketDiveTimer > 0) W.marketDiveTimer = Math.max(0, W.marketDiveTimer - dt);
      if (W.marketLuckTimer > 0) W.marketLuckTimer = Math.max(0, W.marketLuckTimer - dt);

      if (onFrozenIce) {
        baseSpeed *= 1.46;
      }
      if (isGliding) {
        baseSpeed *= W.player.sky ? 1.14 : 1.18;
        if (Math.random() < 0.24 && W.particles.length < 180) {
          spawnPooledParticle(W.particles, {
            x: W.player.x + (Math.random() - 0.5) * 16,
            y: W.player.y + 4,
            vx: -ix * 22 + (Math.random() - 0.5) * 16,
            vy: -iy * 22 + (Math.random() - 0.5) * 16,
            z: Math.max(6, W.player.z),
            vz: 8,
            az: -12,
            size: 0.85,
            shape: 'petal',
            l: 0.52,
            maxL: 0.52,
            c: W.thermalGlideTimer > 0 ? '#ffd27a' : '#e8f7ff',
          });
        }
      }

      if (isRunning) {
        baseSpeed *= W.player.sky ? 1.38 : W.player.dive ? 1.52 : isSwimming ? 1.58 : 1.72;
        const drainRate = W.player.sky ? 20 : W.player.dive ? 22 : isSwimming ? 26 : 33;
        W.player.st = Math.max(0, W.player.st - drainRate * weatherMods.staminaDrainMultiplier * dt);
      } else {
        const lanternStamBonus = liveUpgrades.lantern_charm ? 4.5 : 0;
        const regenScale = W.player.stExhausted ? 1.25 : 1.0;
        W.player.st = Math.min(100, W.player.st + (24 * regenScale * weatherMods.staminaRegenMultiplier + lanternStamBonus) * dt);
      }

      if (W.player.cd > 0) W.player.cd -= dt;

      if (W.player.dash > 0) {
        const prevDashBucket = Math.floor(W.player.dash * 24);
        W.player.dash -= dt;
        if (W.player.dash > 0 && Math.floor(W.player.dash * 24) !== prevDashBucket) {
          W.dashGhosts.push({ x: W.player.x, y: W.player.y, face: W.player.face, alpha: 0.42 });
          if (W.dashGhosts.length > 8) W.dashGhosts.shift();
        }
        baseSpeed = isSwimming ? 368 : W.player.dive ? 390 : W.player.sky ? 535 : 510;
        ix = W.player.dx;
        iy = W.player.dy;
      }

      // Smooth velocity acceleration / deceleration curve (skip manual velocity overwrite during realmTransition)
      if (!activeRealmTr) {
        const inputSpeedMul = W.player.dash > 0 ? 1 : moveMag;
        const desiredVx = len > 0 || W.player.dash > 0 ? ix * baseSpeed * inputSpeedMul : 0;
        const desiredVy = len > 0 || W.player.dash > 0 ? iy * baseSpeed * inputSpeedMul : 0;
        let accelRate =
          W.player.dash > 0
            ? 34
            : W.player.isFlying
            ? len > 0
              ? 13.8
              : 6.8
            : isGliding
            ? len > 0
              ? 13.2
              : 6.2
            : isSailing
            ? (len > 0 ? 5.2 : 3.0) *
              (liveUpgrades.boat_keel ? 1.4 : 1) *
              (liveUpgrades.boat_hull ? 1.2 : 1)
            : isSwimming
            ? len > 0
              ? 11.2
              : 6.4
            : W.player.dive
            ? len > 0
              ? 12.2
              : 6.8
            : onFrozenIce
            ? len > 0
              ? 7.2
              : 3.4
            : len > 0
            ? isRunning
              ? 20
              : 18
            : 15;
        const isTouchMomentumActive =
          touchSmoothEnabled &&
          !hasKeyboardDir &&
          !W.player.moveTarget &&
          W.player.dash <= 0 &&
          (usedTouchJoystick || performance.now() - lastJoystickEndMsRef.current < 650);
        if (isTouchMomentumActive) {
          const isAirOrWater = W.player.isFlying || isGliding || isSwimming || W.player.dive || onFrozenIce;
          accelRate *= len > 0 ? (isAirOrWater ? 0.84 : 0.78) : isAirOrWater ? 0.74 : 0.58;
        }
        const blend = 1 - Math.exp(-accelRate * dt);
        W.player.vx += (desiredVx - W.player.vx) * blend;
        W.player.vy += (desiredVy - W.player.vy) * blend;
      }

      // Crisp cornering dust/splash puff on sharp sprint direction reversals
      turnPuffCooldownRef.current = Math.max(0, turnPuffCooldownRef.current - dt);
      if (len > 0 && isRunning && !W.player.house && W.player.z <= 4 && turnPuffCooldownRef.current <= 0) {
        const curSpd = Math.hypot(W.player.vx, W.player.vy);
        if (curSpd > 190) {
          const dirDot = (W.player.vx / curSpd) * ix + (W.player.vy / curSpd) * iy;
          if (dirDot < -0.25 && W.particles.length < 180) {
            turnPuffCooldownRef.current = 0.28;
            for (let tp = 0; tp < 3; tp++) {
              spawnPooledParticle(W.particles, {
                x: W.player.x + (Math.random() - 0.5) * 10,
                y: W.player.y + 6,
                vx: W.player.vx * 0.16 + (Math.random() - 0.5) * 32,
                vy: W.player.vy * 0.16 + (Math.random() - 0.5) * 24,
                z: 2,
                vz: 28 + Math.random() * 14,
                az: -120,
                size: 0.78,
                shape: 'orb',
                l: 0.36,
                maxL: 0.36,
                c: isSwimming || W.player.dive ? '#b8f2ff' : onFrozenIce || curB === 7 ? '#e8f8ff' : '#fff4db',
              });
            }
          }
        }
      }

      // Solid obstacle collision with clean wall-sliding (Jumping clears boulders dk === 6!)
      const isTileSolid = (tx: number, ty: number) => {
        if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1) return true;
        if (W.dreamwalkTimer > 0) return false;
        if (W.player.glowdeep) {
          return !isGlowdeepWalkable(tx, ty);
        }
        if (W.player.moonroad) {
          return !isMoonRoadWalkable(tx, ty);
        }
        const idx = ty * N + tx;
        if (W.player.sky) {
          if (W.player.z >= 64) return false;
          const sd = W.SD[idx];
          return sd === 1 || sd === 9 || sd === 10;
        }
        if (W.player.dive) {
          return W.UD[idx] === 5 || W.UD[idx] === 6;
        }
        const dk = W.DK[idx];
        if (W.player.z >= 56) return false;
        if (dk === 6 && W.player.z >= 13) return false;
        return isSurfaceSolidDk(dk);
      };

      const isPosBlocked = (px: number, py: number) => {
        if (W.player.house) {
          return W.dreamwalkTimer > 0 ? false : isHouseInteriorBlocked(px, py, W.player.houseFloorY || 0);
        }
        const fy = py + 5;
        const rx = 8;
        const ry = 5;
        return (
          isTileSolid(((px - rx) / T) | 0, ((fy - ry) / T) | 0) ||
          isTileSolid(((px + rx) / T) | 0, ((fy - ry) / T) | 0) ||
          isTileSolid(((px - rx) / T) | 0, ((fy + ry) / T) | 0) ||
          isTileSolid(((px + rx) / T) | 0, ((fy + ry) / T) | 0)
        );
      };

      const activeHousePose = W.player.house ? W.player.housePose : null;
      const activeOutdoorPose = !W.player.house ? W.player.outdoorPose : null;
      if (activeHousePose) {
        if (activeHousePose.expiresAt && Date.now() >= activeHousePose.expiresAt) {
          const nextModal = activeHousePose.onCompleteModal;
          const nextMirrorKind = activeHousePose.onCompleteMirrorKind;
          standUpFromHousePose(true);
          if (nextModal === 'mirror' && nextMirrorKind) {
            setMirrorKind(nextMirrorKind);
          }
          if (nextModal) {
            setActiveModal(nextModal);
          }
        } else {
          W.player.x = activeHousePose.x;
          W.player.y = activeHousePose.y;
          W.player.vx = 0;
          W.player.vy = 0;
          W.player.moveTarget = null;
          W.player.isMoving = false;
          const regenRates =
            activeHousePose.mode === 'sleep'
              ? { st: 22, mp: 18, o2: 30 }
              : activeHousePose.mode === 'bath'
              ? { st: 14, mp: 10, o2: 20 }
              : activeHousePose.mode === 'tea' || activeHousePose.mode === 'feast'
              ? { st: 12, mp: 10, o2: 18 }
              : activeHousePose.expiresAt
              ? { st: 2, mp: 2, o2: 12 }
              : { st: 8, mp: 6, o2: 15 };
          W.player.st = Math.min(100, W.player.st + regenRates.st * dt);
          W.player.mp = Math.min(100, W.player.mp + regenRates.mp * dt);
          W.player.o2 = Math.min(100, W.player.o2 + regenRates.o2 * dt);
        }
      } else if (activeOutdoorPose) {
        W.player.x = activeOutdoorPose.x;
        W.player.y = activeOutdoorPose.y;
        W.player.vx = 0;
        W.player.vy = 0;
        W.player.moveTarget = null;
        W.player.isMoving = false;
        W.player.st = Math.min(100, W.player.st + 7 * dt);
        W.player.mp = Math.min(100, W.player.mp + 5 * dt);
      }

      // Gently push player to nearest unblocked offset if trapped on a solid edge instead of walking through walls
      if (!activeHousePose && !activeOutdoorPose && !activeRealmTr && W.dreamwalkTimer <= 0 && isPosBlocked(W.player.x, W.player.y)) {
        const pushDirs: [number, number][] = [
          [1, 0], [-1, 0], [0, 1], [0, -1],
          [1, 1], [-1, 1], [1, -1], [-1, -1],
        ];
        outerPush: for (let distPx = 4; distPx <= 28; distPx += 6) {
          for (const [pdx, pdy] of pushDirs) {
            const cx = Math.max(T, Math.min((N - 1) * T, W.player.x + pdx * distPx));
            const cy = Math.max(T, Math.min((N - 1) * T, W.player.y + pdy * distPx));
            if (!isPosBlocked(cx, cy)) {
              W.player.x = cx;
              W.player.y = cy;
              break outerPush;
            }
          }
        }
        if (!W.player.house && isPosBlocked(W.player.x, W.player.y)) {
          const curRescueLayer: 0 | 1 | 2 | 3 | 4 = W.player.glowdeep ? 3 : W.player.moonroad ? 4 : W.player.sky ? 2 : W.player.dive ? 1 : 0;
          const rescued = findNearestSafeWorldPoint(curRescueLayer, W.player.x, W.player.y, false);
          W.player.x = rescued.x;
          W.player.y = rescued.y;
          W.player.vx = 0;
          W.player.vy = 0;
        }
      }

      const preMoveX = W.player.x;
      const preMoveY = W.player.y;
      const moveDeltaMag = activeHousePose || activeOutdoorPose || activeRealmTr ? 0 : Math.hypot(W.player.vx * dt, W.player.vy * dt);
      const subSteps = activeHousePose || activeOutdoorPose || activeRealmTr ? 0 : Math.min(5, Math.max(1, Math.ceil(moveDeltaMag / 6)));
      const subDt = subSteps > 0 ? dt / subSteps : 0;

      for (let s = 0; s < subSteps; s++) {
        const stepX = Math.max(T, Math.min((N - 1) * T, W.player.x + W.player.vx * subDt));
        const stepY = Math.max(T, Math.min((N - 1) * T, W.player.y + W.player.vy * subDt));
        const stillBlocked = W.dreamwalkTimer <= 0 && isPosBlocked(W.player.x, W.player.y);

        if (!stillBlocked && !isPosBlocked(stepX, W.player.y)) {
          W.player.x = stepX;
        } else {
          // Tangent nudge: slide smoothly around single trees/rocks/boulders when hitting slightly off-center
          let nudgedX = false;
          if (!stillBlocked && Math.abs(stepX - W.player.x) > 0.05 && Math.abs(W.player.vy) < 45) {
            for (const offset of [6, -6, 12, -12]) {
              const tryY = Math.max(T, Math.min((N - 1) * T, W.player.y + offset));
              if (!isPosBlocked(stepX, tryY)) {
                W.player.x = stepX;
                W.player.y = W.player.y + Math.sign(offset) * Math.min(Math.abs(offset), Math.abs(W.player.vx * subDt) * 0.85);
                nudgedX = true;
                break;
              }
            }
          }
          if (!nudgedX) W.player.vx = 0;
        }

        if (!stillBlocked && !isPosBlocked(W.player.x, stepY)) {
          W.player.y = stepY;
        } else {
          let nudgedY = false;
          if (!stillBlocked && Math.abs(stepY - W.player.y) > 0.05 && Math.abs(W.player.vx) < 45) {
            for (const offset of [6, -6, 12, -12]) {
              const tryX = Math.max(T, Math.min((N - 1) * T, W.player.x + offset));
              if (!isPosBlocked(tryX, stepY)) {
                W.player.y = stepY;
                W.player.x = W.player.x + Math.sign(offset) * Math.min(Math.abs(offset), Math.abs(W.player.vy * subDt) * 0.85);
                nudgedY = true;
                break;
              }
            }
          }
          if (!nudgedY) W.player.vy = 0;
        }
      }

      if (W.player.house && !activeHousePose && !activeRealmTr) {
        W.player.houseFloorY = resolveHouseElevation(W.player.x, W.player.y, W.player.houseFloorY || 0);
      }

      // Tolerate brief corner slides during tap-to-move; cancel only if stalled > 0.35s
      if (W.player.moveTarget) {
        const movedDist = Math.hypot(W.player.x - preMoveX, W.player.y - preMoveY);
        if (movedDist < Math.max(0.25, 16 * dt)) {
          moveTargetStallRef.current.timer += dt;
          if (moveTargetStallRef.current.timer > 0.35) {
            W.player.moveTarget = null;
            houseWaypointsRef.current = [];
            pendingHouseTargetRef.current = null;
            moveTargetStallRef.current.timer = 0;
          }
        } else {
          moveTargetStallRef.current.timer = 0;
        }
      } else {
        moveTargetStallRef.current.timer = 0;
      }

      // Vertical Jump, True Sustained Flight, Boulder-Perch & Buoyant Reef Dive Physics
      const postTileX = Math.max(0, Math.min(N - 1, (W.player.x / T) | 0));
      const postTileY = Math.max(0, Math.min(N - 1, (W.player.y / T) | 0));
      const postIdx = postTileY * N + postTileX;
      const postDk = isSurface ? W.DK[postIdx] : 0;
      const postSB = W.player.sky ? W.SB[postIdx] : 1;
      const overSkyVoid = Boolean(W.player.sky && postSB === 0);
      if (overSkyVoid && !activeRealmTr) {
        W.player.isFlying = true;
      }
      const groundFloorZ = postDk === 6 && !isSwimming ? 15 : 0;
      const skyVoidFloorZ = overSkyVoid ? (isDescendHeld ? 14 : 18) : groundFloorZ;
      W.player.coyoteTimer = Math.max(0, W.player.coyoteTimer - dt);

      if (
        !activeRealmTr &&
        (W.player.isFlying ||
          W.player.z > skyVoidFloorZ ||
          W.player.vz > 0 ||
          (W.player.dive && (isJumpHeld || isDescendHeld)))
      ) {
        const prevZ = W.player.z;
        if (W.player.dive) {
          if (isJumpHeld && W.player.z < 118) {
            W.player.vz += (168 - W.player.vz) * (1 - Math.exp(-8.0 * dt));
          } else if (isDescendHeld) {
            W.player.vz += (-168 - W.player.vz) * (1 - Math.exp(-8.0 * dt));
          } else {
            // True neutral underwater buoyancy with soft breathing drift
            const targetDiveHoverVz = len > 0 ? 0 : Math.sin(W.time * 2.2) * 3.5;
            W.player.vz += (targetDiveHoverVz - W.player.vz) * (1 - Math.exp(-5.5 * dt));
          }
        } else if (W.player.isFlying && !isSwimming) {
          if (isJumpHeld && W.player.z < 245) {
            W.player.vz += (192 - W.player.vz) * (1 - Math.exp(-9.5 * dt));
          } else if (isDescendHeld) {
            W.player.vz += (-210 - W.player.vz) * (1 - Math.exp(-9.5 * dt));
          } else if (overSkyVoid && W.player.z < 24) {
            // Smooth buoyant lift over Sky void instead of a sudden teleport snap
            W.player.vz += (155 - W.player.vz) * (1 - Math.exp(-10.5 * dt));
          } else {
            // Crisp aerodynamic hover & level flight (zero unintended sink)
            const targetFlyVz = len > 0 ? 0 : Math.sin(W.time * 2.4) * 3.2;
            W.player.vz += (targetFlyVz - W.player.vz) * (1 - Math.exp(-9.0 * dt));
          }
        } else if (isGliding) {
          const targetGlideVz = isDescendHeld
            ? -205
            : W.thermalGlideTimer > 0
            ? -28
            : W.player.sky
            ? -44
            : -36;
          if (W.player.vz > 14 && !isDescendHeld) {
            W.player.vz -= 640 * dt;
          } else {
            W.player.vz += (targetGlideVz - W.player.vz) * (1 - Math.exp(-10.5 * dt));
          }
        } else {
          const gravity = W.player.sky ? 460 : isSwimming && W.player.vz < 0 ? 640 : 740;
          W.player.vz -= gravity * dt;
        }
        W.player.z += W.player.vz * dt;
        if (W.player.dive && W.player.z > 115) {
          W.player.z = 115;
          W.player.vz = Math.min(W.player.vz, 0);
        }
        if (W.player.isFlying && W.player.z > 250) {
          W.player.z = 250;
          W.player.vz = Math.min(W.player.vz, 0);
        }
        if (W.player.z <= skyVoidFloorZ) {
          const impactVel = Math.abs(W.player.vz);
          W.player.z = skyVoidFloorZ;
          W.player.vz = 0;
          W.player.jumpCount = 0;
          W.player.isGliding = false;
          if (!overSkyVoid && (!W.player.isFlying || isDescendHeld || (!isJumpHeld && !isGliding))) {
            W.player.isFlying = false;
            W.player.groundFlightEnabled = false;
            W.player.isWingFlapping = false;
          }
          if (!overSkyVoid && prevZ > skyVoidFloorZ + 8) {
            if (isSwimming || W.player.dive) {
              spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 4, m: 0.62, r: 56, c: '#a8f0ff' });
              for (let sp = 0; sp < 8; sp++) {
                const sa = (sp / 8) * Math.PI * 2;
                spawnPooledParticle(W.particles, {
                  x: W.player.x,
                  y: W.player.y + 4,
                  vx: Math.cos(sa) * 58,
                  vy: Math.sin(sa) * 44,
                  z: 6,
                  vz: 68,
                  az: -220,
                  drag: 1.4,
                  size: 0.9,
                  shape: 'orb',
                  l: 0.44,
                  maxL: 0.44,
                  c: sp % 2 === 0 ? '#ffffff' : '#8fd5ff',
                });
              }
              audio.playLand(impactVel, true);
            } else {
              audio.playLand(impactVel, false);
              spawnMagicRing(W.magicRings, { x: W.player.x, y: W.player.y + 6, m: 0.38, r: 24, c: 'rgba(255, 255, 255, 0.68)' });
              if (W.particles.length < 176) {
                const landColor = W.player.glowdeep
                  ? '#78f5c8'
                  : W.player.moonroad
                  ? '#e2d4ff'
                  : onFrozenIce || curB === 7
                  ? '#e8f8ff'
                  : curB === 6 || curB === 2
                  ? '#f4d79b'
                  : curB === 5
                  ? '#ffb3c7'
                  : '#ddf2cc';
                for (let lp = 0; lp < 5; lp++) {
                  const la = (lp / 5) * Math.PI * 2 + Math.random() * 0.4;
                  const spd = 28 + Math.random() * 20;
                  spawnPooledParticle(W.particles, {
                    x: W.player.x + Math.cos(la) * 4,
                    y: W.player.y + 5 + Math.sin(la) * 4,
                    vx: Math.cos(la) * spd,
                    vy: Math.sin(la) * spd,
                    z: 2,
                    vz: 42 + Math.random() * 24,
                    az: -155,
                    drag: 1.8,
                    size: 0.72 + Math.random() * 0.25,
                    shape: 'orb',
                    l: 0.42,
                    maxL: 0.42,
                    c: landColor,
                  });
                }
              }
            }
          }
        }
      } else {
        W.player.z = skyVoidFloorZ;
        W.player.vz = 0;
        W.player.jumpCount = 0;
        W.player.coyoteTimer = 0.12;
      }

      const actualSpeed = Math.hypot(W.player.vx, W.player.vy);
      W.player.isMoving = actualSpeed > 18;

      // Biome-reactive footsteps, swim wakes, underwater bubbles & aerodynamic flight slipstreams
      if (W.player.isMoving && (W.player.isFlying || isGliding) && W.player.z > 6 && !isControlLocked) {
        W.footstepTimer -= dt * (isRunning ? 1.5 : 1);
        if (W.footstepTimer <= 0 && W.particles.length < 180) {
          W.footstepTimer = isRunning || isDescendHeld ? 0.08 : 0.13;
          const sideSign = Math.random() > 0.5 ? 1 : -1;
          spawnPooledParticle(W.particles, {
            x: W.player.x - ix * 10 + sideSign * iy * 12,
            y: W.player.y + 4 - iy * 10 - sideSign * ix * 10,
            vx: -ix * 36 + (Math.random() - 0.5) * 14,
            vy: -iy * 36 + (Math.random() - 0.5) * 14,
            z: Math.max(8, W.player.z + 6),
            vz: (W.player.vz || 0) * -0.15 + 6,
            drag: 1.6,
            size: isRunning || isDescendHeld ? 0.92 : 0.72,
            shape: Math.random() > 0.45 ? 'petal' : 'spark',
            l: 0.42,
            maxL: 0.42,
            c: W.thermalGlideTimer > 0 ? '#ffd080' : '#d8f4ff',
          });
        }
      } else if (W.player.isMoving && !W.player.isFlying && (!W.player.sky || W.player.z <= 3) && (W.player.z <= 3 || W.player.dive) && !isControlLocked) {
        W.footstepTimer -= dt * (isRunning ? 1.6 : 1);
        if (W.footstepTimer <= 0) {
          W.footstepTimer = isSwimming ? (isRunning ? 0.12 : 0.2) : W.player.dive ? (isRunning ? 0.15 : 0.23) : 0.22;
          const stepSurface: 'grass' | 'stone' | 'sand' | 'snow' | 'water' | 'wood' | 'crystal' =
            W.player.house
              ? 'wood'
              : isSwimming || W.player.dive
              ? 'water'
              : W.player.glowdeep || W.player.moonroad || onFrozenIce
              ? 'crystal'
              : curB === 7
              ? 'snow'
              : curB === 6 || curB === 2
              ? 'sand'
              : curB === 8 ||
                (isSurface && postTileX >= 0 && postTileY >= 0 && postTileX < N && postTileY < N && W.TW[postTileY * N + postTileX] > 0)
              ? 'stone'
              : 'grass';
          audio.playFootstep(stepSurface, isRunning);
          if (isSailing) {
            spawnMagicRing(W.magicRings, {
              x: W.player.x,
              y: W.player.y + 8,
              m: isRunning ? 0.64 : 0.56,
              r: isRunning ? 56 : 42,
              c: 'rgba(235, 252, 255, 0.85)',
            });
            if (W.particles.length < 180) {
              for (let sIdx = 0; sIdx < 2; sIdx++) {
                const lat = sIdx === 0 ? 1 : -1;
                spawnPooledParticle(W.particles, {
                  x: W.player.x + ix * 12 + lat * iy * 14,
                  y: W.player.y + iy * 12 - lat * ix * 14,
                  vx: -ix * 36 + lat * iy * 24,
                  vy: -iy * 36 - lat * ix * 24,
                  z: 3,
                  vz: isRunning ? 42 : 26,
                  az: -110,
                  size: isRunning ? 1.1 : 0.9,
                  shape: 'orb',
                  l: 0.45,
                  maxL: 0.45,
                  c: '#ffffff',
                });
              }
            }
          } else if (isSwimming) {
            spawnMagicRing(W.magicRings, {
              x: W.player.x,
              y: W.player.y + 6,
              m: isRunning ? 0.56 : 0.48,
              r: isRunning ? (inGlowCanal ? 34 : 28) : inGlowCanal ? 25 : 20,
              c: inGlowCanal
                ? isRunning
                  ? 'rgba(100, 245, 193, 0.92)'
                  : 'rgba(76, 242, 255, 0.78)'
                : isRunning
                ? 'rgba(235, 252, 255, 0.88)'
                : 'rgba(205, 245, 255, 0.72)',
            });
            if (W.particles.length < 180) {
              const splashCount = isRunning ? 2 : 1;
              for (let sIdx = 0; sIdx < splashCount; sIdx++) {
                const lat = sIdx === 0 ? 1 : -1;
                spawnPooledParticle(W.particles, {
                  x: W.player.x + ix * 6 + lat * iy * 8 + (Math.random() - 0.5) * 6,
                  y: W.player.y + 4 + iy * 6 - lat * ix * 6,
                  vx: -ix * 28 + (Math.random() - 0.5) * 20,
                  vy: -iy * 28 + (Math.random() - 0.5) * 20,
                  z: 2,
                  vz: isRunning ? 38 : 22,
                  az: -115,
                  l: 0.38,
                  maxL: 0.38,
                  size: isRunning ? 0.98 : 0.78,
                  shape: 'orb',
                  c: inGlowCanal
                    ? Math.random() > 0.4
                      ? '#64f5c1'
                      : '#4cf2ff'
                    : Math.random() > 0.35
                    ? '#ffffff'
                    : '#9eeeff',
                });
              }
            }
          } else if (W.player.dive && W.particles.length < 180) {
            const bubbleCount = isRunning ? 2 : 1;
            for (let bIdx = 0; bIdx < bubbleCount; bIdx++) {
              spawnPooledParticle(W.particles, {
                x: W.player.x + (Math.random() - 0.5) * 10,
                y: W.player.y + 4 + (Math.random() - 0.5) * 6,
                vx: -ix * 14 + (Math.random() - 0.5) * 18,
                vy: -18 - Math.random() * 14,
                z: Math.max(4, W.player.z + 4),
                vz: 38 + Math.random() * 16,
                az: 12,
                drag: 0.9,
                size: isRunning ? 0.88 : 0.68,
                shape: 'orb',
                l: 0.55,
                maxL: 0.55,
                c: Math.random() > 0.4 ? '#e0fbff' : '#7de8ff',
              });
            }
          } else if (W.particles.length < 180) {
            const stepColor = W.player.glowdeep
              ? '#78f5c8'
              : W.player.moonroad
              ? '#e2d4ff'
              : onFrozenIce || curB === 7
              ? '#e8f8ff'
              : curB === 6 || curB === 2
              ? '#f4d79b'
              : curB === 5
              ? '#ffb3c7'
              : '#ddf2cc';
            const stepDirX = Math.abs(W.player.dx) + Math.abs(W.player.dy) > 0.01 ? W.player.dx : ix;
            const stepDirY = Math.abs(W.player.dx) + Math.abs(W.player.dy) > 0.01 ? W.player.dy : iy;
            const puffCount = isRunning ? 2 : 1;
            for (let sp = 0; sp < puffCount; sp++) {
              const lateral = sp === 0 ? 1 : -1;
              spawnPooledParticle(W.particles, {
                x: W.player.x - stepDirX * 5 + (Math.random() - 0.5) * 6 + lateral * stepDirY * 3,
                y: W.player.y + 6 - stepDirY * 5 + (Math.random() - 0.5) * 4 - lateral * stepDirX * 3,
                vx: -stepDirX * (isRunning ? 28 : 16) + (Math.random() - 0.5) * 18,
                vy: -stepDirY * (isRunning ? 28 : 16) + (Math.random() - 0.5) * 18,
                z: 2,
                vz: isRunning ? 36 + Math.random() * 16 : 22 + Math.random() * 12,
                az: -120,
                drag: 1.5,
                size: isRunning ? 0.88 : 0.68,
                shape: 'orb',
                l: 0.42,
                maxL: 0.42,
                c: stepColor,
              });
            }
          }
        }
      } else {
        W.footstepTimer = 0.05;
      }

      // Smooth spring-follow camera with subtle velocity look-ahead (framerate-independent)
      if (!W.camera.initialized) {
        W.camera.x = W.player.x;
        W.camera.y = W.player.y;
        W.camera.initialized = true;
      } else {
        const targetCamX = W.player.x + W.player.vx * 0.04;
        const targetCamY = W.player.y + W.player.vy * 0.04;
        const camLerp = 1 - Math.exp(-14 * dt);
        W.camera.x += (targetCamX - W.camera.x) * camLerp;
        W.camera.y += (targetCamY - W.camera.y) * camLerp;
      }

      // Smooth spring-follow for adopted Companion Buddy trailing behind heading with gentle figure-8 hover
      const compHeadingLen = Math.hypot(W.player.dx, W.player.dy);
      const compBackX = compHeadingLen > 0.01 ? -W.player.dx / compHeadingLen : -W.player.face;
      const compBackY = compHeadingLen > 0.01 ? -W.player.dy / compHeadingLen : 0;
      const compSideX = -compBackY;
      const compSideY = compBackX;
      const orbitSwayX = Math.sin(W.time * 1.45) * 7;
      const orbitSwayY = Math.sin(W.time * 2.9) * 4;
      const targetCompX = W.player.x + compBackX * 22 + compSideX * (10 + orbitSwayX);
      const targetCompY = W.player.y + 4 + compBackY * 22 + compSideY * (10 + orbitSwayX) + orbitSwayY;
      const compFollow = 1 - Math.exp(-6.2 * dt);
      W.companionPos.x += (targetCompX - W.companionPos.x) * compFollow;
      W.companionPos.y += (targetCompY - W.companionPos.y) * compFollow;

      // Subtle signature ambient trail motes from active companion
      const activeCompId = playerLookRef.current.companion ?? 'gloom';
      if (
        activeCompId !== 'none' &&
        activeCompId !== 'gary' &&
        W.particles.length < 180 &&
        Math.random() < (W.player.isMoving ? 3.2 : 1.1) * dt
      ) {
        const compMoteColor =
          activeCompId === 'gloom'
            ? '#ffe580'
            : activeCompId === 'gloria'
            ? '#7de0ff'
            : activeCompId === 'moth'
            ? '#ffd23f'
            : activeCompId === 'bee'
            ? '#ffbf3f'
            : activeCompId === 'whale'
            ? Math.random() < 0.5
              ? '#ff9ebb'
              : '#9ef4ff'
            : '#ffb703';
        spawnPooledParticle(W.particles, {
          x: W.companionPos.x + (Math.random() - 0.5) * 10,
          y: W.companionPos.y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 12,
          vy: -6 - Math.random() * 10,
          z: 6 + Math.random() * 6,
          vz: 10,
          drag: 2.2,
          size: activeCompId === 'whale' ? 0.9 : 0.65,
          shape: activeCompId === 'whale' ? 'orb' : 'spark',
          l: 0.55,
          maxL: 0.55,
          c: compMoteColor,
        });
      }

      // Natural Mana regeneration
      const lanternManaBonus = liveUpgrades.lantern_charm ? 4.5 : 0;
      W.player.mp = Math.min(
        100,
        W.player.mp + ((liveUpgrades.crys ? 14 : 9) * weatherMods.manaRegenMultiplier + lanternManaBonus) * dt
      );

      // Diving oxygen handling: Chapter 6+ Merfolk form breathes underwater freely; earlier divers hold breath (Bubble Domes, Reef Hubs & Tide Song protect O2)
      const hasMerfolkBreathing = currentChapterRef.current >= MERFOLK_UNLOCK_CHAPTER || lullabyDoneRef.current;
      if (!activeRealmTr && W.player.dive && hasMerfolkBreathing) {
        W.player.o2 = 100;
      } else if (!activeRealmTr && W.player.dive && W.tideTimer <= 0) {
        const ptx = Math.max(2, Math.min(N - 3, (W.player.x / T) | 0));
        const pty = Math.max(2, Math.min(N - 3, (W.player.y / T) | 0));
        let nearAirPocket = false;
        scanBubble: for (let dy = -4; dy <= 4; dy++) {
          for (let dx = -4; dx <= 4; dx++) {
            const ud = W.UD[(pty + dy) * N + (ptx + dx)];
            if (ud === 5 || ud === 6 || ud === 7) {
              nearAirPocket = true;
              break scanBubble;
            }
          }
        }
        if (!nearAirPocket) {
          for (let i = 0; i < W.towns.length; i++) {
            const tw = W.towns[i];
            if (tw.w === 1 && Math.hypot(tw.x - W.player.x / T, tw.y - W.player.y / T) < 5.2) {
              nearAirPocket = true;
              break;
            }
          }
        }
        if (nearAirPocket) {
          const prevO2 = W.player.o2;
          W.player.o2 = Math.min(100, W.player.o2 + 38 * dt);
          if (prevO2 < 96 && Math.random() < 4.5 * dt && W.particles.length < 180) {
            spawnPooledParticle(W.particles, {
              x: W.player.x + (Math.random() - 0.5) * 20,
              y: W.player.y + 4,
              vx: (Math.random() - 0.5) * 10,
              vy: -36 - Math.random() * 18,
              z: 8,
              vz: 16,
              size: 0.72,
              shape: 'orb',
              l: 0.52,
              maxL: 0.52,
              c: '#c8f8ff',
            });
          }
          if (prevO2 < 65 && W.player.o2 >= 65) {
            showToast('🫧 Refilling fresh air at the Bubble Sanctuary!');
          }
        } else {
          const o2Drain = W.marketDiveTimer > 0 ? 3.0 : 6.2;
          W.player.o2 = Math.max(0, W.player.o2 - o2Drain * dt);
          if (W.player.o2 <= 0) {
            showToast('Out of air! Swimming up to the surface... 🌊');
            startDiveTransition('up', () => {
              spawnWorldPopup(W.player.x, W.player.y - 22, '🌊 Surfaced!', '#b8f2ff');
              showToast('Surfaced safely for fresh air! 🌊');
            });
          }
        }
      } else if (!W.player.dive && !activeRealmTr) {
        W.player.o2 = Math.min(100, W.player.o2 + 40 * dt);
      }

      if (spellComboRef.current.streak > 0 && now / 1000 - spellComboRef.current.lastTime >= 5.5) {
        spellComboRef.current.streak = 0;
        setSpellComboStreak(0);
      }

      // Throttled & diff-guarded React HUD sync (caps React commits to ~10Hz bars / ~4.5Hz pos so mobile CPUs stay jitter-free)
      const stInt = Math.round(W.player.st);
      const o2Int = Math.round(W.player.o2);
      const mpInt = Math.round(W.player.mp);
      const barBoundary =
        (stInt !== hudSyncRef.current.st && (stInt === 0 || stInt === 100)) ||
        (o2Int !== hudSyncRef.current.o2 && (o2Int === 0 || o2Int === 100)) ||
        (mpInt !== hudSyncRef.current.mp && (mpInt === 0 || mpInt === 100));
      if (barBoundary || now - hudSyncRef.current.lastBarSyncMs >= 95) {
        let anyBarChanged = false;
        if (stInt !== hudSyncRef.current.st) {
          hudSyncRef.current.st = stInt;
          setStamina(stInt);
          anyBarChanged = true;
        }
        if (o2Int !== hudSyncRef.current.o2) {
          hudSyncRef.current.o2 = o2Int;
          setAir(o2Int);
          anyBarChanged = true;
        }
        if (mpInt !== hudSyncRef.current.mp) {
          hudSyncRef.current.mp = mpInt;
          setMana(mpInt);
          anyBarChanged = true;
        }
        if (anyBarChanged) hudSyncRef.current.lastBarSyncMs = now;
      }

      const houseRoomTag = W.player.house ? `:${getHouseRoomAt(W.player.x, W.player.y, W.player.houseFloorY || 0)}:${Math.round(W.player.houseFloorY || 0)}` : '';
      const canSailTile =
        isSurface &&
        !W.player.sky &&
        !W.player.dive &&
        !W.player.glowdeep &&
        !W.player.moonroad &&
        !W.player.house &&
        (inWaterTile || isNearSurfaceWater(W.player.x, W.player.y, 2));
      const layerKey = `${
        W.player.house
          ? 'house'
          : W.player.sky
          ? 'sky'
          : W.player.dive
          ? 'dive'
          : W.player.glowdeep
          ? 'glow'
          : W.player.moonroad
          ? 'moon'
          : 'surf'
      }:${W.player.sailing ? 'B' : W.player.isFlying || W.player.isGliding ? 'F' : W.player.swim ? 'S' : 'L'}${canSailTile ? 'c' : ''}${houseRoomTag}`;
      const pxQuant = Math.round(W.player.x / 48);
      const pyQuant = Math.round(W.player.y / 48);
      const mapOrTeleportOpen = activeModalRef.current === 'map' || activeModalRef.current === 'teleport';
      const layerChanged = layerKey !== hudSyncRef.current.layerKey;
      const posIntervalOk = now - hudSyncRef.current.lastPosSyncMs >= (mapOrTeleportOpen ? 100 : 220);
      const shouldSyncPlayerPos =
        layerChanged ||
        (!dropNonEssentialUi &&
          posIntervalOk &&
          (pxQuant !== hudSyncRef.current.pxQuant || pyQuant !== hudSyncRef.current.pyQuant)) ||
        (mapOrTeleportOpen && posIntervalOk && actualSpeed > 2);
      if (shouldSyncPlayerPos) {
        hudSyncRef.current.layerKey = layerKey;
        hudSyncRef.current.pxQuant = pxQuant;
        hudSyncRef.current.pyQuant = pyQuant;
        hudSyncRef.current.lastPosSyncMs = now;
        setPlayerPos({
          x: W.player.x,
          y: W.player.y,
          sky: W.player.sky,
          dive: W.player.dive,
          swim: W.player.swim,
          sailing: Boolean(W.player.sailing),
          canSail: canSailTile,
          flying: Boolean(W.player.isFlying || W.player.isGliding),
          glowdeep: W.player.glowdeep,
          moonroad: W.player.moonroad,
          house: W.player.house,
          houseFloorY: W.player.houseFloorY || 0,
        });
      }

      // Dawn Break magnetic starlight + Moon Pull + Echo Magnet + Bee nectar magnet attraction toward player (allocation-free)
      const hasBeeMagnet = (playerLookRef.current.companion ?? 'gloom') === 'bee';
      const pickupRadBonus =
        (W.dawnTimer > 0 ? 34 : 0) +
        (W.moonPullTimer > 0 || W.echoMagnetTimer > 0 ? 24 : 0) +
        (hasBeeMagnet ? 16 : 0);
      if (W.moonPullTimer > 0 || W.dawnTimer > 0 || W.echoMagnetTimer > 0 || hasBeeMagnet) {
        if (W.moonPullTimer > 0) W.moonPullTimer = Math.max(0, W.moonPullTimer - dt);
        if (W.echoMagnetTimer > 0) {
          W.echoMagnetTimer = Math.max(0, W.echoMagnetTimer - dt);
          W.echoMagnetTick += dt;
          if (W.echoMagnetTick >= 0.35) {
            W.echoMagnetTick = 0;
            const curLayerMagnet = getPlayerLayer(W.player);
            const magnetCoinMult = (liveUpgrades.clover ? 1.5 : 1) * (W.marketLuckTimer > 0 ? 1.35 : 1);
            for (const echo of MEMORY_ECHOES) {
              if (echo.w !== curLayerMagnet || W.discoveredEchoIds.has(echo.id)) continue;
              const ex = echo.x * T + T / 2;
              const ey = echo.y * T + T / 2;
              if (Math.hypot(ex - W.player.x, ey - W.player.y) <= 640) {
                W.discoveredEchoIds.add(echo.id);
                echo.got = true;
                const b = Math.round(15 * magnetCoinMult);
                setCoins((c) => c + b);
                setTotalCoins((c) => c + b);
                setLoreEntries((prev) =>
                  prev.some((l) => l.id === echo.id)
                    ? prev
                    : [...prev, { id: echo.id, t: `Memory Echo — ${echo.title} (${echo.speaker})`, x: echo.memory }]
                );
                spawnMagicRing(W.magicRings, { x: ex, y: ey, m: 0.75, r: 75, c: '#8fd5ff' });
                spawnWorldPopup(W.player.x, W.player.y - 30, `🧲 Echo: ${echo.title} +${b} 🪙`, '#8fd5ff', 1.25);
                audio.chime();
                break;
              }
            }
          }
        }
        const pullRadius = W.echoMagnetTimer > 0 ? 840 : W.moonPullTimer > 0 ? 580 : W.dawnTimer > 0 ? 210 : 92;
        const pullRadius2 = pullRadius * pullRadius;
        const pullSpeed = (W.echoMagnetTimer > 0 ? 520 : W.moonPullTimer > 0 ? 410 : W.dawnTimer > 0 ? 225 : 120) * dt;
        const attractItem = (item: { x: number; y: number; got: number }) => {
          if (item.got) return;
          const dx = W.player.x - item.x;
          const dy = W.player.y - item.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > 16 && d2 < pullRadius2) {
            const dist = Math.sqrt(d2);
            item.x += (dx / dist) * pullSpeed;
            item.y += (dy / dist) * pullSpeed;
          }
        };
        if (W.player.sky) {
          for (let i = 0; i < W.feathers.length; i++) attractItem(W.feathers[i]);
        } else if (W.player.dive) {
          for (let i = 0; i < W.pearls.length; i++) attractItem(W.pearls[i]);
        } else if (W.player.glowdeep) {
          for (let i = 0; i < W.glowSpores.length; i++) attractItem(W.glowSpores[i]);
        } else if (W.player.moonroad) {
          for (let i = 0; i < W.moonNotes.length; i++) attractItem(W.moonNotes[i]);
        } else {
          for (let i = 0; i < W.stars.length; i++) attractItem(W.stars[i]);
          for (let i = 0; i < W.questItems.length; i++) {
            const qi = W.questItems[i];
            if (qi.w === 0) attractItem(qi);
          }
        }
      }

      // 2. Collectibles (Stars, Quest Items, Pearls, Feathers, Rings, Glowdeep Spores, Moon Road Notes)
      const coinMult = (liveUpgrades.clover ? 1.5 : 1) * (W.marketLuckTimer > 0 ? 1.35 : 1);
      const px0 = W.player.x;
      const py0 = W.player.y;
      if (!W.player.sky && !W.player.dive && !W.player.glowdeep && !W.player.moonroad) {
        const starPickupR2 = (28 + pickupRadBonus) * (28 + pickupRadBonus);
        const questPickupR2 = (30 + pickupRadBonus) * (30 + pickupRadBonus);
        for (const s of W.stars) {
          if (s.got) continue;
          const dx = s.x - px0;
          const dy = s.y - py0;
          if (dx * dx + dy * dy < starPickupR2) {
            s.got = 1;
            const gain = Math.round(3 * coinMult);
            setCoins((c) => c + gain);
            setTotalCoins((c) => c + gain);
            audio.chime();
            spawnWorldPopup(s.x, s.y - 12, `+${gain} 🪙 ⭐`, '#ffe875');
            showToast('Found a Star Gem! ✨');
            checkAchFnRef.current();
          }
        }
        for (const qi of W.questItems) {
          if (qi.got || qi.w !== 0) continue;
          const dx = qi.x - px0;
          const dy = qi.y - py0;
          if (dx * dx + dy * dy < questPickupR2) {
            qi.got = 1;
            qi.q.c = (qi.q.c || 0) + 1;
            setQuestRevision((r) => r + 1);
            audio.chime();
            spawnWorldPopup(qi.x, qi.y - 12, `✨ ${qi.q.it}`, '#b8f2ff');
            if (qi.q.st === 1 && qi.q.c >= (qi.q.n || 1)) {
              qi.q.st = 2;
              showToast(`🎁 Gathered all ${qi.q.it}! Return to ${qi.q.g}!`);
            } else {
              showToast(`✨ Found ${qi.q.it}! (${qi.q.c}/${qi.q.n || 1})`);
            }
          }
        }
      } else if (W.player.dive) {
        const pearlPickupR2 = (26 + pickupRadBonus) * (26 + pickupRadBonus);
        for (const p of W.pearls) {
          if (p.got) continue;
          const dx = p.x - px0;
          const dy = p.y - py0;
          if (dx * dx + dy * dy < pearlPickupR2) {
            p.got = 1;
            W.player.o2 = 100;
            const gain = Math.round(4 * coinMult);
            setCoins((c) => c + gain);
            setTotalCoins((c) => c + gain);
            audio.chime();
            spawnWorldPopup(p.x, p.y - 12, `+${gain} 🪙 🐚`, '#b8f2ff');
            showToast('Gathered a luminous Pearl! Air restored 🐚');
            checkAchFnRef.current();
          }
        }
      } else if (W.player.sky) {
        const featherPickupR2 = (30 + pickupRadBonus) * (30 + pickupRadBonus);
        for (const f of W.feathers) {
          if (f.got) continue;
          const dx = f.x - px0;
          const dy = f.y - py0;
          if (dx * dx + dy * dy < featherPickupR2) {
            f.got = 1;
            const gain = Math.round(2 * coinMult);
            setCoins((c) => c + gain);
            setTotalCoins((c) => c + gain);
            audio.chime();
            spawnWorldPopup(f.x, f.y - 12, `+${gain} 🪙 🪶`, '#fff7d6');
            showToast('Found a Cloud Feather! 🪶');
            checkAchFnRef.current();
          }
        }
        for (const r of W.rings) {
          if (r.got) continue;
          const dx = r.x - px0;
          const dy = r.y - py0;
          if (dx * dx + dy * dy < 1764) {
            r.got = 1;
            W.player.dash = 0.42;
            W.player.jumpCount = 0;
            W.player.vz = Math.max(W.player.vz, 145);
            W.player.st = Math.min(100, W.player.st + 28);
            W.player.stExhausted = false;
            W.player.mp = Math.min(100, W.player.mp + 12);
            spawnMagicRing(W.magicRings, { x: r.x, y: r.y, m: 0.72, r: 82, c: '#ffd3e2' });
            const gain = Math.round(5 * coinMult);
            setCoins((c) => c + gain);
            setTotalCoins((c) => c + gain);
            audio.chime();
            spawnWorldPopup(r.x, r.y - 14, `🌈 +${gain} 🪙`, '#ff9ebb');
            showToast('Zoomed through a Rainbow Ring! Wind lift restored! 🌈');
            checkAchFnRef.current();
          }
        }
      } else if (W.player.glowdeep) {
        const sporePickupR2 = (30 + pickupRadBonus) * (30 + pickupRadBonus);
        for (const sp of W.glowSpores) {
          if (sp.got) continue;
          const dx = sp.x - px0;
          const dy = sp.y - py0;
          if (dx * dx + dy * dy < sporePickupR2) {
            sp.got = 1;
            const gain = Math.round(4 * coinMult);
            setCoins((c) => c + gain);
            setTotalCoins((c) => c + gain);
            audio.chime();
            spawnWorldPopup(sp.x, sp.y - 12, `+${gain} 🪙 🍄`, '#64f5c1');
            const soupQ = W.quests.find((q) => q.t === 'Soup of Remembering');
            if (soupQ) {
              soupQ.c = (soupQ.c || 0) + 1;
              setQuestRevision((r) => r + 1);
              if (soupQ.st === 1 && soupQ.c >= (soupQ.n || 5)) {
                soupQ.st = 2;
                showToast('🍲 Enough Glowcap Spores! Return to Lumi in Glowdeep!');
              } else {
                showToast(`🍄 Gathered a Glowcap Spore! (${Math.min(soupQ.c, soupQ.n || 5)}/${soupQ.n || 5})`);
              }
            } else {
              showToast('🍄 Gathered a glowing Spore!');
            }
            evalStoryFnRef.current();
          }
        }
      } else if (W.player.moonroad) {
        const notePickupR2 = (30 + pickupRadBonus) * (30 + pickupRadBonus);
        for (const mn of W.moonNotes) {
          if (mn.got) continue;
          const dx = mn.x - px0;
          const dy = mn.y - py0;
          if (dx * dx + dy * dy < notePickupR2) {
            mn.got = 1;
            const gain = Math.round(5 * coinMult);
            setCoins((c) => c + gain);
            setTotalCoins((c) => c + gain);
            audio.chime();
            spawnWorldPopup(mn.x, mn.y - 12, `+${gain} 🪙 ♪`, '#e2d4ff');
            showToast('♪ Gathered a Starlight Note! ✨');
            evalStoryFnRef.current();
          }
        }
      }

      // Check nearby NPC on current layer (only entities with dialogue trigger Talk)
      let nearest: NPC | null = null;
      let minDist2 = 110 * 110;
      if (activeModalRef.current === 'dialog' && activeNpcRef.current) {
        nearest = activeNpcRef.current;
      } else if (!W.player.house) {
        const curPlayerLayer = getPlayerLayer(W.player);
        for (const n of W.npcs) {
          if (getNpcLayer(n) !== curPlayerLayer || !hasNpcDialogue(n)) continue;
          const dx = n.x - px0;
          const dy = n.y - py0;
          const d2 = dx * dx + dy * dy;
          if (d2 < minDist2) {
            minDist2 = d2;
            nearest = n;
          }
        }
      }
      if (nearest !== hudSyncRef.current.npc) {
        hudSyncRef.current.npc = nearest;
        setActiveNpc(nearest);
      }

      const nearHouseItem = W.player.house ? getNearestHouseInteractable(px0, py0, W.player.houseFloorY || 0) : null;
      const nextHouseItemId = nearHouseItem?.id ?? null;
      if (nextHouseItemId !== hudSyncRef.current.houseItemId) {
        hudSyncRef.current.houseItemId = nextHouseItemId;
        setActiveHouseInteractable(nearHouseItem);
      }
      const nearbyHouseList = W.player.house ? getNearbyHouseInteractables(px0, py0, W.player.houseFloorY || 0) : [];
      const nearbyHouseKey = nearbyHouseList.map((i) => i.id).join(',');
      if (nearbyHouseKey !== hudSyncRef.current.houseNearbyKey) {
        hudSyncRef.current.houseNearbyKey = nearbyHouseKey;
        setHouseNearbyItems(nearbyHouseList);
      }
      const nearCarry = W.player.house
        ? getNearestHouseCarryItem(
            px0 / T - HOUSE_ORIGIN_TX,
            py0 / T - HOUSE_ORIGIN_TZ,
            W.player.houseFloorY || 0,
            cottageStateRef.current.houseItemPositions,
            cottageStateRef.current.carriedItem,
            1.65
          )
        : null;
      const nextCarryId = nearCarry?.id ?? null;
      if (nextCarryId !== hudSyncRef.current.houseCarryId) {
        hudSyncRef.current.houseCarryId = nextCarryId;
        setNearbyCarryItem(nearCarry);
      }

      // Check nearby interactive Outdoor 3D Props (Stalls, Boards, Benches, Bistro Tables, Wells, Fountains, Signposts, Carts, Street Lanterns)
      let nextTownAction: {
        kind: 'market' | 'board' | 'bench' | 'bistro' | 'well' | 'fountain' | 'signpost' | 'flower_cart' | 'lantern' | 'stand_up';
        townName: string;
        label: string;
        icon: string;
        shortLabel?: string;
        dk?: number;
        tx?: number;
        ty?: number;
      } | null = null;
      let nextTownTargetWorld: { x: number; y: number } | null = null;
      if (!W.player.house && W.player.outdoorPose) {
        nextTownAction = {
          kind: 'stand_up',
          townName: 'Outdoor Seat',
          label: 'Stand Up',
          icon: '⬆️',
          shortLabel: 'Stand',
        };
        nextTownTargetWorld = { x: W.player.outdoorPose.x, y: W.player.outdoorPose.y };
      } else if (!W.player.house && !W.player.dive && !W.player.glowdeep && !W.player.moonroad) {
        if (W.player.sky) {
          const skyMarkets = [
            {
              tx: WORLD_ANCHORS.sky.nimbusMarket.tx,
              ty: WORLD_ANCHORS.sky.nimbusMarket.ty,
              townName: 'Nimbus Market',
              label: 'Nimbus Sky Bazaar',
            },
            {
              tx: WORLD_ANCHORS.sky.aetherGarden.tx,
              ty: WORLD_ANCHORS.sky.aetherGarden.ty,
              townName: 'Aether Sky Garden',
              label: 'Aether Wind Market',
            },
          ];
          let bestDist2 = 130 * 130;
          for (const sm of skyMarkets) {
            const sx = sm.tx * T + T / 2;
            const sy = sm.ty * T + T / 2;
            const d2 = (px0 - sx) * (px0 - sx) + (py0 - sy) * (py0 - sy);
            if (d2 < bestDist2) {
              bestDist2 = d2;
              nextTownAction = {
                kind: 'market',
                townName: sm.townName,
                label: sm.label,
                icon: '☁️',
                shortLabel: 'Market',
              };
              nextTownTargetWorld = { x: sx, y: sy };
            }
          }
        } else {
          const ptx = (px0 / T) | 0;
          const pty = (py0 / T) | 0;
          let bestScore = 88;
          let bestDk = 0;
          let bestTx = 0;
          let bestTy = 0;
          let bestPropX = 0;
          let bestPropY = 0;
          for (let oy = -2; oy <= 2; oy++) {
            for (let ox = -2; ox <= 2; ox++) {
              const tx = ptx + ox;
              const ty = pty + oy;
              if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1) continue;
              const dk = W.DK[ty * N + tx];
              const isInteractiveProp =
                dk === 17 ||
                dk === 23 ||
                dk === 11 ||
                dk === 21 ||
                dk === 18 ||
                dk === 14 ||
                dk === 12 ||
                dk === 20 ||
                dk === 13;
              if (!isInteractiveProp) continue;
              const cx = tx * T + T / 2;
              const cy = ty * T + T / 2;
              const dist = Math.hypot(cx - px0, cy - py0);
              if (dist > 88) continue;
              const priorityBias =
                dk === 17 || dk === 23
                  ? -8
                  : dk === 11 || dk === 21 || dk === 18 || dk === 14
                  ? -4
                  : 0;
              const score = dist + priorityBias;
              if (score < bestScore) {
                bestScore = score;
                bestDk = dk;
                bestTx = tx;
                bestTy = ty;
                bestPropX = cx;
                bestPropY = cy;
              }
            }
          }
          if (bestDk) {
            let bestTownName = 'Willowbrook';
            let bestTownD2 = 1e9;
            for (let i = 0; i < W.towns.length; i++) {
              const tw = W.towns[i];
              if (tw.w !== 0) continue;
              const cx = tw.x * T + T / 2;
              const cy = tw.y * T + T / 2;
              const td2 = (cx - bestPropX) * (cx - bestPropX) + (cy - bestPropY) * (cy - bestPropY);
              if (td2 < bestTownD2) {
                bestTownD2 = td2;
                bestTownName = tw.n;
              }
            }
            nextTownAction =
              bestDk === 23
                ? { kind: 'board', townName: bestTownName, label: `${bestTownName} Noticeboard`, icon: '📋', shortLabel: 'Board', dk: bestDk, tx: bestTx, ty: bestTy }
                : bestDk === 17
                ? { kind: 'market', townName: bestTownName, label: `${bestTownName} Bazaar`, icon: '🛍️', shortLabel: 'Market', dk: bestDk, tx: bestTx, ty: bestTy }
                : bestDk === 11
                ? { kind: 'bench', townName: bestTownName, label: 'Sit on Garden Bench', icon: '🪑', shortLabel: 'Sit', dk: bestDk, tx: bestTx, ty: bestTy }
                : bestDk === 21
                ? { kind: 'bistro', townName: bestTownName, label: 'Sit at Bistro Café', icon: '🍵', shortLabel: 'Bistro', dk: bestDk, tx: bestTx, ty: bestTy }
                : bestDk === 18
                ? { kind: 'well', townName: bestTownName, label: 'Make a Wish at Well', icon: '⛲', shortLabel: 'Wish', dk: bestDk, tx: bestTx, ty: bestTy }
                : bestDk === 14
                ? { kind: 'fountain', townName: bestTownName, label: `${bestTownName} Fountain`, icon: '💧', shortLabel: 'Drink', dk: bestDk, tx: bestTx, ty: bestTy }
                : bestDk === 12
                ? { kind: 'signpost', townName: bestTownName, label: 'Read Waypost Sign', icon: '🪧', shortLabel: 'Sign', dk: bestDk, tx: bestTx, ty: bestTy }
                : bestDk === 20
                ? { kind: 'flower_cart', townName: bestTownName, label: 'Smell Flower Cart', icon: '💐', shortLabel: 'Cart', dk: bestDk, tx: bestTx, ty: bestTy }
                : { kind: 'lantern', townName: bestTownName, label: 'Street Lantern', icon: '🏮', shortLabel: 'Lamp', dk: bestDk, tx: bestTx, ty: bestTy };
            nextTownTargetWorld = { x: bestPropX, y: bestPropY };
          }
        }
      }
      nearbyTownWorldTargetRef.current = nextTownTargetWorld;
      const nextActionKey = nextTownAction ? `${nextTownAction.kind}:${nextTownAction.townName}:${nextTownAction.tx ?? 0}:${nextTownAction.ty ?? 0}` : '';
      if (nextActionKey !== hudSyncRef.current.townActionKey) {
        hudSyncRef.current.townActionKey = nextActionKey;
        setNearbyTownAction(nextTownAction);
      }

      // Unlock visited Town Centers when entering their square on the matching layer
      for (const town of W.towns) {
        if (town.vis === 1 || W.player.house) continue;
        const onTownLayer =
          (town.w === 0 && !W.player.sky && !W.player.dive && !W.player.glowdeep && !W.player.moonroad) ||
          (town.w === 1 && W.player.dive) ||
          (town.w === 2 && W.player.sky) ||
          (town.w === 3 && W.player.glowdeep) ||
          (town.w === 4 && W.player.moonroad);
        if (!onTownLayer) continue;

        const tx = town.x * T + T / 2;
        const ty = town.y * T + T / 2;
        const unlockRadius = town.w >= 3 ? 210 : town.w === 2 ? 320 : 440;
        const dx = px0 - tx;
        const dy = py0 - ty;
        if (dx * dx + dy * dy < unlockRadius * unlockRadius) {
          town.vis = 1;
          if (town.n === 'Bellwood Treetops') W.dawnChimesCount += 2;
          audio.chime();
          spawnMagicRing(W.magicRings, { x: tx, y: ty, m: 1.0, r: 160, c: '#7bd88f' });
          spawnWorldPopup(tx, ty - 28, `🏘️ ${town.n} Unlocked!`, '#9be8a8', 1.5);
          showToast(`🏘️ Town Center Unlocked: ${town.n}! Fast travel ready via Song of Teleportation 🌀`);
          evalStoryFnRef.current();
          checkAchFnRef.current();
          break;
        }
      }

      // Periodically evaluate story progression milestones & achievements (~every 2s)
      if (Math.floor(W.time * 0.5) !== Math.floor((W.time - dt) * 0.5)) {
        evalStoryFnRef.current();
        checkAchFnRef.current();
      }

      // Autosave every 15s if playing
      if (liveSettings.auto && gameStateRef.current === 'playing' && W.time - W.lastSaveTime > 15) {
        W.lastSaveTime = W.time;
        saveGameFnRef.current(false);
      }

      // Pause world rendering when occluded by fullscreen cutscenes or fullscreen opaque modals
      // (prevents dual-WebGL context contention on phones & zero preserveDrawingBuffer:false strobing)
      if (activeCutsceneRef.current !== null) {
        lastLoopWorkMs = 0;
        animId = requestAnimationFrame(loop);
        return;
      }
      const curModal = activeModalRef.current;
      const isSideDrawerModal = curModal === 'cottage' && W.player.house;
      const modalOccluding3D =
        curModal !== 'none' && curModal !== 'dialog' && curModal !== 'fishing' && !isSideDrawerModal;
      const modalCovering = curModal !== 'none' && !isSideDrawerModal;
      if (modalOccluding3D && renderer3DRef.current) {
        lastLoopWorkMs = 0;
        animId = requestAnimationFrame(loop);
        return;
      }

      // 2b. Real-time Flying Spell Projectiles (3D + 2D shared simulation)
      if (W.spellProjectiles.length > 0) {
        const projSurf = !W.player.sky && !W.player.dive && !W.player.glowdeep && !W.player.moonroad && !W.player.house;
        const projLayer = getPlayerLayer(W.player);
        let projCoinGain = 0;
        let dkDirty = false;
        tickSpellProjectiles(W.spellProjectiles, {
          dt,
          playerX: W.player.x,
          playerY: W.player.y,
          particles: W.particles,
          magicRings: W.magicRings,
          lowQuality: lowQ,
          getHomingTarget: (p) => {
            if (p.spellId === 'hush_hug') {
              let best: { x: number; y: number } | null = null;
              let bestD = 560;
              for (const h of W.hollows) {
                if (h.soothed || (h.w ?? 0) !== projLayer) continue;
                const d = Math.hypot(h.x - p.x, h.y - p.y);
                if (d < bestD) {
                  bestD = d;
                  best = { x: h.x, y: h.y };
                }
              }
              return best;
            }
            if (p.spellId === 'star_sense') {
              const pool = W.player.dive ? W.pearls : W.player.sky ? [...W.feathers, ...W.rings] : W.stars;
              let best: { x: number; y: number } | null = null;
              let bestD = 640;
              for (const it of pool) {
                if (it.got) continue;
                const d = Math.hypot(it.x - p.x, it.y - p.y);
                if (d < bestD) {
                  bestD = d;
                  best = { x: it.x, y: it.y };
                }
              }
              return best;
            }
            return null;
          },
          onTilePass: (p, tx, ty) => {
            if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1) return false;
            const k = ty * N + tx;
            const cx = tx * T + T * 0.5;
            const cy = ty * T + T * 0.5;
            if (p.spellId === 'frost_bridge') {
              if (projSurf && W.B[k] < 2 && !W.iceMap.has(k)) {
                W.iceMap.set(k, W.time + 28);
                spawnPooledBurst(W.particles, ['#b8f2ff', '#ffffff', '#7de8ff'], 5, 48, cx, cy, {
                  life: 0.55,
                  shape: 'crystal',
                });
              }
            } else if (p.spellId === 'ember_warmth') {
              if (W.iceMap.has(k)) {
                W.iceMap.delete(k);
                spawnPooledBurst(W.particles, ['#ff9e44', '#a5f3fc', '#ffffff'], 5, 52, cx, cy, {
                  life: 0.45,
                  shape: 'spark',
                });
              }
              if (projSurf && W.DK[k] === 6 && W.TW[k] === 0) {
                W.DK[k] = 0;
                dkDirty = true;
                const g = Math.round(6 * coinMult);
                projCoinGain += g;
                spawnMagicRing(W.magicRings, { x: cx, y: cy, m: 0.65, r: 72, c: '#ff7b47' });
                spawnPooledBurst(W.particles, ['#ff6b35', '#ffd23f', '#b89f8d'], 12, 95, cx, cy, {
                  life: 0.65,
                  shape: 'spark',
                });
                spawnWorldPopup(cx, cy - 14, `+${g} 🪙 🪨`, '#ffb86b', 1.05);
                return true;
              }
            } else if (p.spellId === 'dawn_break') {
              if (W.iceMap.has(k)) {
                W.iceMap.delete(k);
              }
              if (projSurf && (W.B[k] === 2 || W.B[k] === 3) && W.DK[k] === 0 && W.TW[k] === 0 && Math.random() < 0.45) {
                W.DK[k] = 1;
                dkDirty = true;
              }
            } else if (p.spellId === 'bloom') {
              if (projSurf && (W.B[k] === 2 || W.B[k] === 3) && W.DK[k] === 0 && W.TW[k] === 0 && Math.random() < 0.5) {
                W.DK[k] = 1;
                dkDirty = true;
                W.blooms.push({ x: cx, y: cy, u: false, b: W.time, c: (tx + ty) % 4, e: W.time + 38 });
              }
              if (projSurf && (W.DK[k] === 2 || W.DK[k] === 4 || W.DK[k] === 5 || W.DK[k] === 7 || W.DK[k] === 8) && !W.shakenTiles.has(k)) {
                W.shakenTiles.add(k);
                const g = Math.round(3 * coinMult);
                projCoinGain += g;
                spawnPooledBurst(W.particles, ['#ff9ebb', '#ffd23f', '#ffffff'], 8, 65, cx, cy, {
                  life: 0.65,
                  shape: 'petal',
                });
                spawnWorldPopup(cx, cy - 14, `+${g} 🪙 🌸`, '#ffb3d6', 0.96);
              }
            } else if (p.spellId === 'tide_song') {
              if ((W.B[k] < 2 || W.DK[k] === 8) && !W.shakenTiles.has(k)) {
                W.shakenTiles.add(k);
                const g = Math.round(2 * coinMult);
                projCoinGain += g;
                spawnPooledBurst(W.particles, ['#38bdf8', '#a5f3fc', '#ffffff'], 6, 52, cx, cy, {
                  life: 0.5,
                  shape: 'orb',
                });
              }
            }
            return false;
          },
          onHitCheck: (p) => {
            if (p.spellId === 'hush_hug' || p.spellId === 'ember_warmth' || p.spellId === 'dawn_break' || p.spellId === 'tide_song') {
              for (const h of W.hollows) {
                if (!h.soothed && (h.w ?? 0) === projLayer && Math.hypot(h.x - p.x, h.y - p.y) <= p.radius + 14) {
                  h.soothed = true;
                  h.bloomT = 1;
                  const g = Math.round(10 * coinMult);
                  projCoinGain += g;
                  spawnMagicRing(W.magicRings, { x: h.x, y: h.y, m: 0.95, r: 95, c: '#ff9ebb' });
                  spawnPooledBurst(W.particles, ['#ff7aa8', '#ffd23f', '#ffffff'], 14, 78, h.x, h.y, {
                    life: 0.85,
                    shape: 'heart',
                  });
                  spawnWorldPopup(h.x, h.y - 22, `Soothed! +${g} 🪙 💖`, '#ffb3c7', 1.12);
                  return true;
                }
              }
            }
            if (p.spellId === 'moon_pull') {
              const pullR = p.radius + 44;
              const pullPools: { x: number; y: number; got: number }[][] = W.player.dive
                ? [W.pearls]
                : W.player.sky
                ? [W.feathers, W.rings]
                : [W.stars];
              for (const pool of pullPools) {
                for (const it of pool) {
                  if (it.got) continue;
                  const dx = p.x - it.x;
                  const dy = p.y - it.y;
                  const d = Math.hypot(dx, dy);
                  if (d < pullR && d > 1) {
                    const pullSpd = 210 * dt;
                    it.x += (dx / d) * Math.min(d, pullSpd);
                    it.y += (dy / d) * Math.min(d, pullSpd);
                  }
                }
              }
            }
            if (p.spellId === 'star_sense') {
              const pool = W.player.dive ? W.pearls : W.player.sky ? [...W.feathers, ...W.rings] : W.stars;
              for (const it of pool) {
                if (!it.got && Math.hypot(it.x - p.x, it.y - p.y) <= p.radius + 10) {
                  spawnMagicRing(W.magicRings, { x: it.x, y: it.y, m: 1.0, r: 108, c: '#ffd23f' });
                  return true;
                }
              }
            }
            return false;
          },
          onImpact: (p) => {
            spawnPooledBurst(W.particles, [p.color, p.glowColor, '#ffffff'], 9, 75, p.x, p.y, {
              life: 0.55,
              shape: p.shape === 'bloom_orb' ? 'petal' : p.shape === 'frost_lance' ? 'crystal' : p.shape === 'heart_lantern' ? 'heart' : 'spark',
            });
          },
        });
        if (dkDirty) W.dkRevision += 1;
        if (projCoinGain > 0) {
          setCoins((c) => c + projCoinGain);
          setTotalCoins((c) => c + projCoinGain);
          audio.chime();
        }
      }

      // 3. Render Canvas (deterministic pixel-budget DPR — never cleared mid-walk by micro viewport jitter)
      const canvas = canvasRef.current;
      if (canvas) {
        const rawW = canvas.clientWidth || logicalW;
        const rawH = canvas.clientHeight || logicalH;
        const w = Number.isFinite(rawW) && rawW > 0 ? rawW : 320;
        const h = Number.isFinite(rawH) && rawH > 0 ? rawH : 240;
        const safeDpr = computeViewportDpr(
          w,
          h,
          liveDevice.pixelRatio || 1,
          isPhone,
          isTablet,
          lowQ,
          Boolean(r3d?.isSoftwareGl),
          liveSettings.gfxQuality ?? 0,
          Boolean(r3d?.isDiscreteGpu)
        );
        const safeScale = Number.isFinite(viewScale) && viewScale > 0 ? viewScale : 1;
        const bw = Math.max(1, Math.round(w * safeDpr));
        const bh = Math.max(1, Math.round(h * safeDpr));
        if (Math.abs(canvas.width - bw) >= 2 || Math.abs(canvas.height - bh) >= 2) {
          canvas.width = bw;
          canvas.height = bh;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (!Number.isFinite(W.camera.x)) W.camera.x = Number.isFinite(W.player.x) ? W.player.x : (N * T) / 2;
          if (!Number.isFinite(W.camera.y)) W.camera.y = Number.isFinite(W.player.y) ? W.player.y : (N * T) / 2;

          ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);

          if (r3d && !r3d.isContextLost()) {
            // === 3D STORYBOOK DIORAMA RENDER + TRANSPARENT 2D PROJECTED LABELS ===
            const layerName3D: 'surface' | 'sky' | 'dive' | 'glowdeep' | 'moonroad' | 'house' = W.player.house
              ? 'house'
              : W.player.sky
              ? 'sky'
              : W.player.dive
              ? 'dive'
              : W.player.glowdeep
              ? 'glowdeep'
              : W.player.moonroad
              ? 'moonroad'
              : 'surface';
            const liveLook = playerLookRef.current;
            const liveLullabyDone = lullabyDoneRef.current;
            const liveCottage = cottageStateRef.current;
            const liveFishLog = fishLogRef.current;
            if (
              !aquariumFishCacheRef.current ||
              aquariumFishCacheRef.current.fishLog !== liveFishLog ||
              aquariumFishCacheRef.current.starter !== liveCottage.aquariumFish
            ) {
              const caught = Object.keys(liveFishLog).filter((k) => liveFishLog[k] > 0);
              const starter = (liveCottage.aquariumFish || []).filter((k) => !liveFishLog[k]);
              aquariumFishCacheRef.current = {
                fishLog: liveFishLog,
                starter: liveCottage.aquariumFish,
                list: [...caught, ...starter],
              };
            }
            const liveAquariumFish = aquariumFishCacheRef.current.list;

            // Tick dynamic VFX lifetimes identically to 2D pass
            for (let i = W.blooms.length - 1; i >= 0; i--) {
              if (W.time > W.blooms[i].e) W.blooms.splice(i, 1);
            }
            for (let i = W.dashGhosts.length - 1; i >= 0; i--) {
              W.dashGhosts[i].alpha -= dt * 2.6;
              if (W.dashGhosts[i].alpha <= 0) W.dashGhosts.splice(i, 1);
            }
            tickMagicRings(W.magicRings, dt);
            tickWorldParticles(W.particles, dt, effLowQ);
            tickScreenShake(W.screenShake, dt);
            for (let i = W.hollows.length - 1; i >= 0; i--) {
              const hl = W.hollows[i];
              if (hl.bloomT && hl.bloomT > 0) {
                hl.bloomT = Math.max(0, hl.bloomT - dt * 0.4);
              }
            }
            for (let i = W.worldPopups.length - 1; i >= 0; i--) {
              W.worldPopups[i].age += dt;
              if (W.worldPopups[i].age >= W.worldPopups[i].maxAge) W.worldPopups.splice(i, 1);
            }

            const targetDpr3D = Math.max(r3d.isSoftwareGl ? 1 : 0.7, safeDpr * drsScale);
            r3d.resize(w, h, targetDpr3D);
            // Refresh W.echoTargets3D when Star Sense (within 680px) or Echo Call (map-wide) is active
            W.echoTargets3D.length = 0;
            if ((W.echoTimer > 0 || W.starSenseTimer > 0) && !W.player.house) {
              const curEchoLayer = getPlayerLayer(W.player);
              const maxEchoD2 = W.echoTimer > 0 ? 1e12 : 680 * 680;
              for (const e of MEMORY_ECHOES) {
                if (e.w === curEchoLayer && !W.discoveredEchoIds.has(e.id)) {
                  const ex = e.x * T + T / 2;
                  const ey = e.y * T + T / 2;
                  const d2 = (ex - W.player.x) * (ex - W.player.x) + (ey - W.player.y) * (ey - W.player.y);
                  if (d2 <= maxEchoD2) {
                    W.echoTargets3D.push({ x: ex, y: ey, kind: 'echo' });
                  }
                }
              }
              for (const p of MOON_DIARY_PAGES) {
                if (p.w === curEchoLayer && !W.discoveredDiaryPages.has(p.page)) {
                  const ex = p.x * T + T / 2;
                  const ey = p.y * T + T / 2;
                  const d2 = (ex - W.player.x) * (ex - W.player.x) + (ey - W.player.y) * (ey - W.player.y);
                  if (d2 <= maxEchoD2) {
                    W.echoTargets3D.push({ x: ex, y: ey, kind: 'diary' });
                  }
                }
              }
              if (W.echoTargets3D.length > 1) {
                W.echoTargets3D.sort(
                  (a, b) =>
                    (a.x - W.player.x) * (a.x - W.player.x) +
                    (a.y - W.player.y) * (a.y - W.player.y) -
                    ((b.x - W.player.x) * (b.x - W.player.x) + (b.y - W.player.y) * (b.y - W.player.y))
                );
              }
            }

            // Compute highest-priority outdoor 3D Wayfinder & Compass Target
            let nextWayfinderTarget: { x: number; y: number; label: string; icon: string; color?: string } | null = null;
            if (!W.player.house) {
              const curWfLayer = getPlayerLayer(W.player);
              const pinned = pinnedQuestTargetRef.current;
              if (pinned) {
                let pxT = pinned.x;
                let pyT = pinned.y;
                let pLayer = pinned.layer;
                if (pinned.npcName) {
                  const targetNpc = W.npcs.find((n) => n.n === pinned.npcName);
                  if (targetNpc) {
                    pxT = targetNpc.x;
                    pyT = targetNpc.y;
                    pLayer = getNpcLayer(targetNpc);
                  }
                }
                if (pLayer === curWfLayer) {
                  nextWayfinderTarget = {
                    x: pxT,
                    y: pyT,
                    label: pinned.label,
                    icon: pinned.icon,
                    color: pinned.color || '#ffd23f',
                  };
                } else if (pLayer === 3 && curWfLayer === 0 && W.glowdeepPortal) {
                  nextWayfinderTarget = {
                    x: W.glowdeepPortal.x,
                    y: W.glowdeepPortal.y,
                    label: `Glowdeep Portal (${pinned.label})`,
                    icon: '🍄',
                    color: '#64f5c1',
                  };
                } else if (pLayer === 4 && curWfLayer === 0 && W.moonGatePortal) {
                  nextWayfinderTarget = {
                    x: W.moonGatePortal.x,
                    y: W.moonGatePortal.y,
                    label: `Moon Gate (${pinned.label})`,
                    icon: '🌙',
                    color: '#c298ff',
                  };
                }
              }
              // Golden Thread: automatically steer new players straight to the active chapter beat in Guided mode
              if (!nextWayfinderTarget && storyFocusOnRef.current && !lullabyDoneRef.current) {
                const storyTarget = resolveStoryCompassTarget(
                  currentChapterRef.current,
                  {
                    npcs: W.npcs,
                    towns: W.towns,
                    quests: W.quests,
                    questItems: W.questItems,
                    hollows: W.hollows,
                    rings: W.rings,
                    stars: W.stars,
                    pearls: W.pearls,
                    feathers: W.feathers,
                    glowSpores: W.glowSpores,
                    moonNotes: W.moonNotes,
                    glowdeepPortal: W.glowdeepPortal,
                    moonGatePortal: W.moonGatePortal,
                    visitedGlowdeep: visitedGlowdeepRef.current,
                    visitedMoonRoad: visitedMoonRoadRef.current,
                    playerMoonroad: Boolean(W.player.moonroad),
                    lullabyDone: lullabyDoneRef.current,
                    currentChapter: currentChapterRef.current,
                  },
                  curWfLayer,
                  W.player.x,
                  W.player.y
                );
                if (storyTarget) {
                  nextWayfinderTarget = {
                    x: storyTarget.x,
                    y: storyTarget.y,
                    label: storyTarget.label,
                    icon: storyTarget.icon,
                    color: storyTarget.color,
                  };
                }
              }
              let bestDist2 = Infinity;
              if (!nextWayfinderTarget) {
                for (let i = 0; i < W.questItems.length; i++) {
                  const qi = W.questItems[i];
                  if (qi.got || qi.w !== curWfLayer || qi.q.st === 3) continue;
                  const d2 = (qi.x - W.player.x) * (qi.x - W.player.x) + (qi.y - W.player.y) * (qi.y - W.player.y);
                  const weighted = qi.q.st === 1 ? d2 : d2 * 2.2;
                  if (weighted < bestDist2) {
                    bestDist2 = weighted;
                    nextWayfinderTarget = {
                      x: qi.x,
                      y: qi.y,
                      label: qi.q.it || qi.q.t,
                      icon: '✨',
                      color: '#ffd23f',
                    };
                  }
                }
              }
              if (!nextWayfinderTarget) {
                let bestNpcD2 = Infinity;
                for (let i = 0; i < W.npcs.length; i++) {
                  const n = W.npcs[i];
                  if (n.fr || n.tree || getNpcLayer(n) !== curWfLayer) continue;
                  const d2 = (n.x - W.player.x) * (n.x - W.player.x) + (n.y - W.player.y) * (n.y - W.player.y);
                  const hasPriority = Boolean(n.qp?.length || n.duetPartner);
                  const weighted = hasPriority ? d2 : d2 * 2.5;
                  if (weighted < bestNpcD2) {
                    bestNpcD2 = weighted;
                    nextWayfinderTarget = {
                      x: n.x,
                      y: n.y,
                      label: n.n,
                      icon: '💬',
                      color: '#ff9ebb',
                    };
                  }
                }
              }
              if (!nextWayfinderTarget) {
                let bestHlD2 = Infinity;
                for (let i = 0; i < W.hollows.length; i++) {
                  const h = W.hollows[i];
                  if (h.soothed || (h.w ?? 0) !== curWfLayer) continue;
                  const d2 = (h.x - W.player.x) * (h.x - W.player.x) + (h.y - W.player.y) * (h.y - W.player.y);
                  if (d2 < bestHlD2) {
                    bestHlD2 = d2;
                    nextWayfinderTarget = {
                      x: h.x,
                      y: h.y,
                      label: h.name,
                      icon: '🕯️',
                      color: '#b48cff',
                    };
                  }
                }
              }
              if (!nextWayfinderTarget) {
                let bestTwD2 = Infinity;
                for (let i = 0; i < W.towns.length; i++) {
                  const tw = W.towns[i];
                  if (tw.vis || tw.w !== curWfLayer) continue;
                  const tx = tw.x * T + T / 2;
                  const ty = tw.y * T + T / 2;
                  const d2 = (tx - W.player.x) * (tx - W.player.x) + (ty - W.player.y) * (ty - W.player.y);
                  if (d2 < bestTwD2) {
                    bestTwD2 = d2;
                    nextWayfinderTarget = {
                      x: tx,
                      y: ty,
                      label: tw.n,
                      icon: '🏘️',
                      color: '#7bd88f',
                    };
                  }
                }
              }
              if (!nextWayfinderTarget && W.echoTargets3D.length > 0) {
                const et = W.echoTargets3D[0];
                nextWayfinderTarget = {
                  x: et.x,
                  y: et.y,
                  label: et.kind === 'echo' ? 'Memory Echo' : 'Moon Diary',
                  icon: '🔔',
                  color: '#7de0ff',
                };
              }
            }

            let sync = syncState3DRef.current;
            const livePreset = CAMERA_PRESETS_3D[liveSettings.camPreset ?? 0] ?? 'cozy';
            if (!sync) {
              sync = {
                B: W.B,
                DK: W.DK,
                UD: W.UD,
                TW: W.TW,
                SB: W.SB,
                SD: W.SD,
                stars: W.stars,
                pearls: W.pearls,
                feathers: W.feathers,
                rings: W.rings,
                glowSpores: W.glowSpores,
                moonNotes: W.moonNotes,
                questItems: W.questItems,
                fish: W.fish,
                towns: W.towns,
                npcs: W.npcs,
                hollows: W.hollows,
                blooms: W.blooms,
                magicRings: W.magicRings,
                particles: W.particles,
                iceMap: W.iceMap,
                lilyMap: W.lilyMap,
                hotSprings: W.hotSprings,
                dkRevision: W.dkRevision,
                echoTargets3D: W.echoTargets3D,
                glowdeepPortal: W.glowdeepPortal,
                moonGatePortal: W.moonGatePortal,
                playerHomePortal: W.playerHomePortal,
                dashGhosts: W.dashGhosts,
                player: W.player,
                companionPos: W.companionPos,
                playerLook: liveLook,
                companionId: liveLook.companion ?? 'gloom',
                time: W.time,
                season: liveSeason,
                weatherId: weatherRef.current.currentWeather.id,
                weatherParticleType: weatherRef.current.currentWeather.particleType,
                nightCycleEnabled: Boolean(liveSettings.night),
                lullabyDone: liveLullabyDone,
                fireplaceLit: liveCottage.fireplaceLit !== false,
                cottage: liveCottage,
                aquariumFishList: liveAquariumFish,
                houseLiveEffects: W.houseLiveEffects,
                nearestNpc: nearest,
                activeSpellTimers: {
                  frostShieldTimer: W.frostShieldTimer,
                  hugTimer: W.hugTimer,
                  starSenseTimer: W.starSenseTimer,
                  dawnTimer: W.dawnTimer,
                  warmthTimer: W.warmthTimer,
                  dreamwalkTimer: W.dreamwalkTimer,
                  tideTimer: W.tideTimer,
                  moonPullTimer: W.moonPullTimer,
                  echoTimer: W.echoTimer,
                  frostGlowTimer: W.frostGlowTimer,
                  thermalGlideTimer: W.thermalGlideTimer,
                  echoMagnetTimer: W.echoMagnetTimer,
                },
                lowQuality: effLowQ,
                gfxQuality: liveSettings.gfxQuality ?? 0,
                bloomEnabled: (liveSettings.bloom ?? 1) !== 0,
                hasBoatSail: Boolean(liveUpgrades.boat_sail),
                boatUpgrades: {
                  sail: Boolean(liveUpgrades.boat_sail),
                  rudder: Boolean(liveUpgrades.boat_rudder),
                  keel: Boolean(liveUpgrades.boat_keel),
                  jib: Boolean(liveUpgrades.boat_jib),
                  hull: Boolean(liveUpgrades.boat_hull),
                },
                wayfinderTarget: nextWayfinderTarget,
                spellCastTime: lastSpellCastRef.current.time,
                spellCastColor: lastSpellCastRef.current.color,
                comboStreak: spellComboRef.current.streak,
                isTitleMode: false,
                cameraYaw: camera3DStateRef.current.yaw,
                cameraPitch: camera3DStateRef.current.pitch,
                cameraZoom: camera3DStateRef.current.zoom,
                cameraPreset: livePreset,
                cameraShake: { x: W.screenShake.offsetX, y: W.screenShake.offsetY },
                winxTransform: winxTransformStateRef.current ?? undefined,
                merfolkUnlocked: currentChapterRef.current >= MERFOLK_UNLOCK_CHAPTER || lullabyDoneRef.current,
                merfolkTransform: merfolkTransformStateRef.current ?? undefined,
              };
              syncState3DRef.current = sync;
            } else {
              sync.B = W.B;
              sync.DK = W.DK;
              sync.UD = W.UD;
              sync.TW = W.TW;
              sync.SB = W.SB;
              sync.SD = W.SD;
              sync.stars = W.stars;
              sync.pearls = W.pearls;
              sync.feathers = W.feathers;
              sync.rings = W.rings;
              sync.glowSpores = W.glowSpores;
              sync.moonNotes = W.moonNotes;
              sync.questItems = W.questItems;
              sync.fish = W.fish;
              sync.towns = W.towns;
              sync.npcs = W.npcs;
              sync.hollows = W.hollows;
              sync.blooms = W.blooms;
              sync.magicRings = W.magicRings;
              sync.particles = W.particles;
              sync.spellProjectiles = W.spellProjectiles;
              sync.iceMap = W.iceMap;
              sync.lilyMap = W.lilyMap;
              sync.hotSprings = W.hotSprings;
              sync.dkRevision = W.dkRevision;
              sync.echoTargets3D = W.echoTargets3D;
              sync.glowdeepPortal = W.glowdeepPortal;
              sync.moonGatePortal = W.moonGatePortal;
              sync.playerHomePortal = W.playerHomePortal;
              sync.dashGhosts = W.dashGhosts;
              sync.player = W.player;
              sync.companionPos = W.companionPos;
              sync.playerLook = liveLook;
              sync.companionId = liveLook.companion ?? 'gloom';
              sync.time = W.time;
              sync.season = liveSeason;
              sync.weatherId = weatherRef.current.currentWeather.id;
              sync.weatherParticleType = weatherRef.current.currentWeather.particleType;
              sync.nightCycleEnabled = Boolean(liveSettings.night);
              sync.lullabyDone = liveLullabyDone;
              sync.fireplaceLit = liveCottage.fireplaceLit !== false;
              sync.cottage = liveCottage;
              sync.aquariumFishList = liveAquariumFish;
              sync.houseLiveEffects = W.houseLiveEffects;
              sync.nearestNpc = nearest;
              sync.activeSpellTimers.frostShieldTimer = W.frostShieldTimer;
              sync.activeSpellTimers.hugTimer = W.hugTimer;
              sync.activeSpellTimers.starSenseTimer = W.starSenseTimer;
              sync.activeSpellTimers.dawnTimer = W.dawnTimer;
              sync.activeSpellTimers.warmthTimer = W.warmthTimer;
              sync.activeSpellTimers.dreamwalkTimer = W.dreamwalkTimer;
              sync.activeSpellTimers.tideTimer = W.tideTimer;
              sync.activeSpellTimers.moonPullTimer = W.moonPullTimer;
              sync.activeSpellTimers.echoTimer = W.echoTimer;
              sync.activeSpellTimers.frostGlowTimer = W.frostGlowTimer;
              sync.activeSpellTimers.thermalGlideTimer = W.thermalGlideTimer;
              sync.activeSpellTimers.echoMagnetTimer = W.echoMagnetTimer;
              sync.lowQuality = effLowQ;
              sync.gfxQuality = liveSettings.gfxQuality ?? 0;
              sync.bloomEnabled = (liveSettings.bloom ?? 1) !== 0;
              sync.wayfinderTarget = nextWayfinderTarget;
              sync.spellCastTime = lastSpellCastRef.current.time;
              sync.spellCastColor = lastSpellCastRef.current.color;
              sync.comboStreak = spellComboRef.current.streak;
              sync.isTitleMode = false;
              sync.cameraYaw = camera3DStateRef.current.yaw;
              sync.cameraPitch = camera3DStateRef.current.pitch;
              sync.cameraZoom = camera3DStateRef.current.zoom;
              sync.cameraPreset = livePreset;
              if (!sync.cameraShake) {
                sync.cameraShake = { x: W.screenShake.offsetX, y: W.screenShake.offsetY };
              } else {
                sync.cameraShake.x = W.screenShake.offsetX;
                sync.cameraShake.y = W.screenShake.offsetY;
              }
              sync.winxTransform = winxTransformStateRef.current ?? undefined;
              sync.merfolkUnlocked = currentChapterRef.current >= MERFOLK_UNLOCK_CHAPTER || lullabyDoneRef.current;
              sync.merfolkTransform = merfolkTransformStateRef.current ?? undefined;
              const fSpot = activeModalRef.current === 'fishing' ? activeFishingSpotRef.current : null;
              if (fSpot) {
                const fls = fishingLiveStateRef.current;
                sync.fishing = {
                  active: true,
                  mode: fls.mode,
                  ledgeTx: fSpot.ledgeTx,
                  ledgeTz: fSpot.ledgeTz,
                  waterTx: fSpot.waterTx,
                  waterTz: fSpot.waterTz,
                  facingYaw: fSpot.facingYaw,
                  reelProgress: fls.reelProgress,
                  caughtFishColor: fls.caughtFishColor,
                  celebrateElapsed: fls.celebrateElapsed,
                };
              } else {
                sync.fishing = undefined;
              }
            }
            if (now - hudSyncRef.current.lastWayfinderMs >= 115) {
              hudSyncRef.current.lastWayfinderMs = now;
              if (!nextWayfinderTarget) {
                if (hudSyncRef.current.wayfinderSig !== '') {
                  hudSyncRef.current.wayfinderSig = '';
                  setWayfinderHud(null);
                }
              } else {
                const wfDx = nextWayfinderTarget.x - W.player.x;
                const wfDy = nextWayfinderTarget.y - W.player.y;
                const distM = Math.max(1, Math.round(Math.hypot(wfDx, wfDy) / 14));
                const viewYaw = livePreset === 'third_backward' ? camera3DStateRef.current.yaw + Math.PI : camera3DStateRef.current.yaw;
                const fwdDot = wfDx * -Math.sin(viewYaw) + wfDy * -Math.cos(viewYaw);
                const rightDot = wfDx * Math.cos(viewYaw) + wfDy * -Math.sin(viewYaw);
                const relBearingRad = Math.atan2(rightDot, fwdDot);
                const qBearing = Math.round(relBearingRad * 20);
                const wfSig = `${nextWayfinderTarget.label}:${distM}:${qBearing}`;
                if (wfSig !== hudSyncRef.current.wayfinderSig) {
                  hudSyncRef.current.wayfinderSig = wfSig;
                  setWayfinderHud({
                    label: nextWayfinderTarget.label,
                    icon: nextWayfinderTarget.icon,
                    distanceM: distM,
                    relBearingRad,
                  });
                }
              }
            }
            r3d.render(sync, dt);

            ctx.clearRect(0, 0, w, h);

            // Subtle atmospheric edge vignette & realm flash without duplicating 2D particles
            if (!dropNonEssentialUi && !W.player.glowdeep && !W.player.moonroad) {
              weatherRef.current.render(ctx, w, h, W.player.sky, W.player.dive, W.time, effLowQ, true);
            }
            if (W.realmFlash.alpha > 0.01) {
              ctx.save();
              ctx.fillStyle = W.realmFlash.color;
              ctx.globalAlpha = Math.min(0.45, W.realmFlash.alpha);
              ctx.fillRect(0, 0, w, h);
              ctx.restore();
              W.realmFlash.alpha = Math.max(0, W.realmFlash.alpha - dt * 2.8);
            }

            // Projected World Overlays (Player, NPCs, Hollows, Portals, Popups, Guide Beams)
            r3d.projectWorldToScreen(
              W.player.x,
              W.player.y,
              0.7,
              w,
              h,
              W.B,
              W.SB,
              W.iceMap,
              layerName3D,
              playerProjOut
            );

            if (!dropNonEssentialUi && !modalCovering) {
              // Player nameplate (hidden in 1st person since camera is at eye level)
              if (livePreset !== 'first_person') {
                r3d.projectWorldToScreen(
                  W.player.x,
                  W.player.y,
                  1.45,
                  w,
                  h,
                  W.B,
                  W.SB,
                  W.iceMap,
                  layerName3D,
                  projOut
                );
                if (projOut.visible) {
                  ctx.save();
                  ctx.font = '900 12.5px Nunito, sans-serif';
                  ctx.textAlign = 'center';
                  ctx.strokeStyle = 'rgba(42,18,56,0.88)';
                  ctx.lineWidth = 3.2;
                  ctx.strokeText(liveLook.name, projOut.x, projOut.y);
                  ctx.fillStyle = '#ffffff';
                  ctx.fillText(liveLook.name, projOut.x, projOut.y);
                  ctx.restore();
                }
              }

              // Visible NPC names, [E] Talk tags, and Speech Bubbles (skip indoors)
              if (!W.player.house) {
              const curLayer3D = getPlayerLayer(W.player);
              const npcLabelDist = effLowQ ? 480 : 740;
              const npcLabelDist2 = npcLabelDist * npcLabelDist;
              ctx.save();
              ctx.textAlign = 'center';
              for (const npc of W.npcs) {
                if (getNpcLayer(npc) !== curLayer3D) continue;
                const ndx = npc.x - W.player.x;
                const ndy = npc.y - W.player.y;
                if (ndx * ndx + ndy * ndy > npcLabelDist2) continue;

                const isTargeted = nearest === npc && hasNpcDialogue(npc);
                if (!npc.tree) {
                  r3d.projectWorldToScreen(
                    npc.x,
                    npc.y,
                    0.05,
                    w,
                    h,
                    W.B,
                    W.SB,
                    W.iceMap,
                    layerName3D,
                    projOut
                  );
                  if (!projOut.visible || projOut.x < -60 || projOut.x > w + 60 || projOut.y < -40 || projOut.y > h + 40) {
                    continue;
                  }
                  const moodEmoji =
                    npc.weatherBehavior === 'dancing'
                      ? ' ☀️'
                      : npc.weatherBehavior === 'sheltering'
                      ? ' 🍃'
                      : npc.weatherBehavior === 'stargazing'
                      ? ' ✨'
                      : npc.weatherBehavior === 'shivering'
                      ? ' ❄️'
                      : '';
                  ctx.font = '900 11.5px Nunito, sans-serif';
                  ctx.strokeStyle = 'rgba(42,18,56,0.88)';
                  ctx.lineWidth = 3;
                  const nameLabel = moodEmoji ? `${npc.n}${moodEmoji}` : npc.n;
                  ctx.strokeText(nameLabel, projOut.x, projOut.y + 18);
                  ctx.fillStyle = '#ffffff';
                  ctx.fillText(nameLabel, projOut.x, projOut.y + 18);
                }

                const promptHeight = npc.tree ? 2.15 : 1.55;
                if (isTargeted && !(npc.say && npc.sayT > 0)) {
                  r3d.projectWorldToScreen(npc.x, npc.y, promptHeight, w, h, W.B, W.SB, W.iceMap, layerName3D, projOut);
                  if (projOut.visible) {
                    const tag = showKeyboardHintsRef.current ? '[E] Talk' : '💬 Talk';
                    ctx.font = '800 11px Nunito, sans-serif';
                    const tw = ctx.measureText(tag).width + 14;
                    const tx = projOut.x - tw / 2;
                    const ty = projOut.y - 20 + Math.sin(W.time * 5) * 2;
                    ctx.fillStyle = 'rgba(255, 250, 244, 0.96)';
                    ctx.strokeStyle = '#ffd23f';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.roundRect(tx, ty, tw, 19, 6);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#4a3550';
                    ctx.fillText(tag, projOut.x, ty + 13);
                  }
                } else if (npc.say && npc.sayT > 0) {
                  r3d.projectWorldToScreen(npc.x, npc.y, promptHeight, w, h, W.B, W.SB, W.iceMap, layerName3D, projOut);
                  if (projOut.visible) {
                    ctx.font = 'bold 11px Nunito, sans-serif';
                    const textW = ctx.measureText(npc.say).width;
                    const bubbleW = textW + 16;
                    const bubbleH = 22;
                    const bubbleX = projOut.x - bubbleW / 2;
                    const bubbleY = projOut.y - 22;
                    ctx.fillStyle = 'rgba(255, 252, 246, 0.96)';
                    ctx.strokeStyle = '#ff7aa8';
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.roundRect(bubbleX, bubbleY, bubbleW, bubbleH, 7);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#4a3550';
                    ctx.fillText(npc.say, projOut.x, bubbleY + 15);
                  }
                }
              }
              ctx.restore();
              }

              // Indoor 3D Mochi House Interactable Prompt ([E] Hearth, Bed, Tub, Oven, Planters, etc.)
              if (W.player.house && nearHouseItem) {
                const ixWorld = (HOUSE_ORIGIN_TX + nearHouseItem.localX) * T;
                const izWorld = (HOUSE_ORIGIN_TZ + nearHouseItem.localZ) * T;
                r3d.projectWorldToScreen(ixWorld, izWorld, 1.45, w, h, W.B, W.SB, W.iceMap, layerName3D, projOut);
                if (projOut.visible) {
                  const tag = showKeyboardHintsRef.current
                    ? nearHouseItem.id === 'exit_house'
                      ? `[F / E] ${nearHouseItem.icon} ${nearHouseItem.label}`
                      : `[E] ${nearHouseItem.icon} ${nearHouseItem.label}`
                    : `${nearHouseItem.icon} ${nearHouseItem.label}`;
                  ctx.save();
                  ctx.font = '800 11px Nunito, sans-serif';
                  ctx.textAlign = 'center';
                  const tw = ctx.measureText(tag).width + 16;
                  const tx = projOut.x - tw / 2;
                  const ty = projOut.y - 20 + Math.sin(W.time * 4.5) * 2;
                  ctx.fillStyle = 'rgba(34, 22, 48, 0.92)';
                  ctx.strokeStyle = '#ff9ebb';
                  ctx.lineWidth = 1.8;
                  ctx.beginPath();
                  ctx.roundRect(tx, ty, tw, 21, 7);
                  ctx.fill();
                  ctx.stroke();
                  ctx.fillStyle = '#fffaf4';
                  ctx.fillText(tag, projOut.x, ty + 14);
                  ctx.restore();
                }
              }

              // Outdoor 3D Market Stall / Noticeboard Prompt ([E])
              if (!W.player.house && !nearest && nearbyTownActionRef.current && nearbyTownWorldTargetRef.current) {
                const tw = nearbyTownWorldTargetRef.current;
                r3d.projectWorldToScreen(tw.x, tw.y, 2.05, w, h, W.B, W.SB, W.iceMap, layerName3D, projOut);
                if (projOut.visible) {
                  const tag = showKeyboardHintsRef.current
                    ? `[E] ${nearbyTownActionRef.current.icon} ${nearbyTownActionRef.current.label}`
                    : `${nearbyTownActionRef.current.icon} ${nearbyTownActionRef.current.label}`;
                  ctx.save();
                  ctx.font = '800 11px Nunito, sans-serif';
                  ctx.textAlign = 'center';
                  const pillW = ctx.measureText(tag).width + 16;
                  const pillX = projOut.x - pillW / 2;
                  const pillY = projOut.y - 20 + Math.sin(W.time * 4.2) * 2;
                  ctx.fillStyle = 'rgba(34, 22, 48, 0.92)';
                  ctx.strokeStyle = nearbyTownActionRef.current.kind === 'board' ? '#b89eff' : '#ff9ebb';
                  ctx.lineWidth = 1.8;
                  ctx.beginPath();
                  ctx.roundRect(pillX, pillY, pillW, 21, 7);
                  ctx.fill();
                  ctx.stroke();
                  ctx.fillStyle = '#fffaf4';
                  ctx.fillText(tag, projOut.x, pillY + 14);
                  ctx.restore();
                }
              }

              // Visible Hollow Creature labels & sighs (filtered strictly by active layer)
              if (!W.player.house) {
                const HOLLOW_SIGHS = ['…so quiet…', '…remember the dawn?…', '…warmth helps…'];
                const curHollowLayer = getPlayerLayer(W.player);
                const hollowLabelDist = effLowQ ? 480 : 720;
                const hollowLabelDist2 = hollowLabelDist * hollowLabelDist;
                ctx.save();
                ctx.textAlign = 'center';
                ctx.strokeStyle = 'rgba(42,18,56,0.88)';
                ctx.lineWidth = 2.6;
                for (let idx = 0; idx < W.hollows.length; idx++) {
                  const hollow = W.hollows[idx];
                  if ((hollow.w ?? 0) !== curHollowLayer) continue;
                  const hdx = hollow.x - W.player.x;
                  const hdy = hollow.y - W.player.y;
                  const hd2 = hdx * hdx + hdy * hdy;
                  if (hd2 > hollowLabelDist2) continue;
                  r3d.projectWorldToScreen(hollow.x, hollow.y, 1.38, w, h, W.B, W.SB, W.iceMap, layerName3D, projOut);
                  if (!projOut.visible) continue;
                  ctx.globalAlpha = 1;
                  ctx.font = '900 11px Nunito, sans-serif';
                  const hTag = hollow.soothed ? `💖 ${hollow.name}` : `🩶 ${hollow.name} (Hollow)`;
                  ctx.strokeText(hTag, projOut.x, projOut.y);
                  ctx.fillStyle = hollow.soothed ? '#ff7aa8' : '#e2e8f0';
                  ctx.fillText(hTag, projOut.x, projOut.y);
                  if (!hollow.soothed && hd2 < 145 * 145) {
                    ctx.globalAlpha = 0.88;
                    ctx.font = 'italic bold 10px Nunito, sans-serif';
                    const sigh = HOLLOW_SIGHS[idx % HOLLOW_SIGHS.length];
                    ctx.strokeText(sigh, projOut.x, projOut.y - 14);
                    ctx.fillStyle = '#f1f5f9';
                    ctx.fillText(sigh, projOut.x, projOut.y - 14);
                  }
                }
                ctx.restore();
              }

              // Portal [F] proximity prompt badge
              let portalWorld: { x: number; y: number; text: string; accent: string } | null = null;
              if (isSurface) {
                if (
                  W.playerHomePortal &&
                  Math.hypot(W.player.x - W.playerHomePortal.doorX, W.player.y - W.playerHomePortal.doorY) < 60
                ) {
                  portalWorld = {
                    x: W.playerHomePortal.doorX,
                    y: W.playerHomePortal.doorY,
                    text: showKeyboardHintsRef.current ? '[F] Enter House' : '🏡 Enter House',
                    accent: '#ff9ebb',
                  };
                } else if (
                  W.glowdeepPortal &&
                  Math.hypot(W.player.x - W.glowdeepPortal.x, W.player.y - W.glowdeepPortal.y) < 64
                ) {
                  portalWorld = {
                    x: W.glowdeepPortal.x,
                    y: W.glowdeepPortal.y,
                    text: W.glowdeepPortal.open
                      ? showKeyboardHintsRef.current
                        ? '[F] Enter Glowdeep'
                        : '🍄 Enter Glowdeep'
                      : '🔒 Sealed (Ch. 9)',
                    accent: W.glowdeepPortal.open ? '#64f5c1' : '#cbd5e1',
                  };
                } else if (
                  W.moonGatePortal &&
                  Math.hypot(W.player.x - W.moonGatePortal.x, W.player.y - W.moonGatePortal.y) < 64
                ) {
                  portalWorld = {
                    x: W.moonGatePortal.x,
                    y: W.moonGatePortal.y,
                    text: W.moonGatePortal.open
                      ? showKeyboardHintsRef.current
                        ? '[F] Moon Road'
                        : '🌙 Moon Road'
                      : '🔒 Sealed (Ch. 7)',
                    accent: W.moonGatePortal.open ? '#ffd23f' : '#cbd5e1',
                  };
                }
              } else if (W.player.glowdeep) {
                const rx = GLOWDEEP_RETURN_TILE.x * T + T / 2;
                const ry = GLOWDEEP_RETURN_TILE.y * T + T / 2;
                if (Math.hypot(W.player.x - rx, W.player.y - ry) < 64) {
                  portalWorld = {
                    x: rx,
                    y: ry,
                    text: showKeyboardHintsRef.current ? '[F] Ascend Home' : '🌿 Ascend Home',
                    accent: '#64f5c1',
                  };
                }
              } else if (W.player.moonroad) {
                const rx = MOONROAD_RETURN_TILE.x * T + T / 2;
                const ry = MOONROAD_RETURN_TILE.y * T + T / 2;
                if (Math.hypot(W.player.x - rx, W.player.y - ry) < 64) {
                  portalWorld = {
                    x: rx,
                    y: ry,
                    text: showKeyboardHintsRef.current ? '[F] Lantern Isle' : '🏮 Lantern Isle',
                    accent: '#ffd23f',
                  };
                }
              }
              if (portalWorld) {
                r3d.projectWorldToScreen(
                  portalWorld.x,
                  portalWorld.y,
                  1.5,
                  w,
                  h,
                  W.B,
                  W.SB,
                  W.iceMap,
                  layerName3D,
                  projOut
                );
                if (projOut.visible) {
                  ctx.save();
                  ctx.font = '800 11px Nunito, sans-serif';
                  ctx.textAlign = 'center';
                  const tw = ctx.measureText(portalWorld.text).width + 16;
                  const px = projOut.x - tw / 2;
                  const py = projOut.y - 20 + Math.sin(W.time * 4.5) * 2;
                  ctx.fillStyle = 'rgba(28, 16, 44, 0.9)';
                  ctx.strokeStyle = portalWorld.accent;
                  ctx.lineWidth = 1.6;
                  ctx.beginPath();
                  ctx.roundRect(px, py, tw, 21, 6);
                  ctx.fill();
                  ctx.stroke();
                  ctx.fillStyle = '#fffaf4';
                  ctx.fillText(portalWorld.text, projOut.x, py + 14);
                  ctx.restore();
                }
              }

              // Floating World Popups (coins, pearls, quests)
              for (let i = 0; i < W.worldPopups.length; i++) {
                const wp = W.worldPopups[i];
                const p = wp.age / wp.maxAge;
                const alpha = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
                r3d.projectWorldToScreen(
                  wp.x,
                  wp.y,
                  0.85 + p * 1.15,
                  w,
                  h,
                  W.B,
                  W.SB,
                  W.iceMap,
                  layerName3D,
                  projOut
                );
                if (!projOut.visible) continue;
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.font = '900 13px Nunito, sans-serif';
                ctx.textAlign = 'center';
                ctx.strokeStyle = 'rgba(42, 18, 56, 0.9)';
                ctx.lineWidth = 3.5;
                ctx.strokeText(wp.text, projOut.x, projOut.y);
                ctx.fillStyle = wp.color;
                ctx.fillText(wp.text, projOut.x, projOut.y);
                ctx.restore();
              }
            }

            // Star Sense, Moon Pull & Echo Call Projected Guide Beams (timer decremented once in physics loop)
            if (W.starSenseTimer > 0) {
              if (playerProjOut.visible) {
                const nearestItems: { x: number; y: number; d2: number; echoLabel?: string }[] = [];
                const consider = (x: number, y: number, got: number | boolean | undefined, echoLabel?: string) => {
                  if (got) return;
                  const dx = x - W.player.x;
                  const dy = y - W.player.y;
                  const d2 = dx * dx + dy * dy;
                  if (nearestItems.length < 7) {
                    nearestItems.push({ x, y, d2, echoLabel });
                  } else {
                    let worst = 0;
                    for (let k = 1; k < nearestItems.length; k++) {
                      if (nearestItems[k].d2 > nearestItems[worst].d2) worst = k;
                    }
                    if (d2 < nearestItems[worst].d2) nearestItems[worst] = { x, y, d2, echoLabel };
                  }
                };
                if (W.player.sky) {
                  for (const f of W.feathers) consider(f.x, f.y, f.got);
                  for (const r of W.rings) consider(r.x, r.y, r.got);
                } else if (W.player.dive) {
                  for (const p of W.pearls) consider(p.x, p.y, p.got);
                } else if (W.player.glowdeep) {
                  for (const s of W.glowSpores) consider(s.x, s.y, s.got);
                } else if (W.player.moonroad) {
                  for (const m of W.moonNotes) consider(m.x, m.y, m.got);
                } else {
                  for (const s of W.stars) consider(s.x, s.y, s.got);
                  for (const qi of W.questItems) {
                    if (qi.w === 0) consider(qi.x, qi.y, qi.got);
                  }
                }
                const ssLayer = getPlayerLayer(W.player);
                for (const e of MEMORY_ECHOES) {
                  if (e.w === ssLayer && !W.discoveredEchoIds.has(e.id)) {
                    const ex = e.x * T + T / 2;
                    const ey = e.y * T + T / 2;
                    if (Math.hypot(ex - W.player.x, ey - W.player.y) <= 680) {
                      consider(ex, ey, false, `✨ ${e.title}`);
                    }
                  }
                }
                for (const p of MOON_DIARY_PAGES) {
                  if (p.w === ssLayer && !W.discoveredDiaryPages.has(p.page)) {
                    const px = p.x * T + T / 2;
                    const py = p.y * T + T / 2;
                    if (Math.hypot(px - W.player.x, py - W.player.y) <= 680) {
                      consider(px, py, false, `🌙 Diary p.${p.page}`);
                    }
                  }
                }
                ctx.save();
                for (const item of nearestItems) {
                  r3d.projectWorldToScreen(item.x, item.y, 0.55, w, h, W.B, W.SB, W.iceMap, layerName3D, projOut);
                  if (!projOut.visible) continue;
                  ctx.strokeStyle = item.echoLabel ? 'rgba(130, 226, 255, 0.85)' : 'rgba(255, 216, 77, 0.85)';
                  ctx.lineWidth = 2;
                  ctx.setLineDash([5, 5]);
                  ctx.lineDashOffset = -W.time * 24;
                  ctx.beginPath();
                  ctx.moveTo(playerProjOut.x, playerProjOut.y);
                  ctx.lineTo(projOut.x, projOut.y);
                  ctx.stroke();
                  ctx.setLineDash([]);
                  ctx.strokeStyle = item.echoLabel ? '#7ce6ff' : '#ffd23f';
                  ctx.lineWidth = 2.4;
                  ctx.beginPath();
                  ctx.arc(projOut.x, projOut.y, 12 + Math.sin(W.time * 5) * 3, 0, Math.PI * 2);
                  ctx.stroke();
                  if (item.echoLabel) {
                    ctx.font = '800 11px Nunito, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillStyle = '#fff5b8';
                    ctx.fillText(item.echoLabel, projOut.x, projOut.y - 16);
                  }
                }
                ctx.restore();
              }
            }

            if ((W.moonPullTimer > 0 || W.echoMagnetTimer > 0) && playerProjOut.visible) {
              ctx.save();
              ctx.strokeStyle = W.echoMagnetTimer > 0 ? 'rgba(143, 213, 255, 0.88)' : 'rgba(180, 140, 255, 0.85)';
              ctx.lineWidth = 2.4;
              ctx.setLineDash([4, 6]);
              ctx.lineDashOffset = W.time * 48;
              const maxPullD2 = W.echoMagnetTimer > 0 ? 820 * 820 : 540 * 540;
              const drawPull = (x: number, y: number, got: number | boolean | undefined) => {
                if (got) return;
                const dx = x - W.player.x;
                const dy = y - W.player.y;
                if (dx * dx + dy * dy >= maxPullD2) return;
                r3d.projectWorldToScreen(x, y, 0.5, w, h, W.B, W.SB, W.iceMap, layerName3D, projOut);
                if (!projOut.visible) return;
                ctx.beginPath();
                ctx.moveTo(projOut.x, projOut.y);
                ctx.lineTo(playerProjOut.x, playerProjOut.y);
                ctx.stroke();
              };
              if (W.player.sky) for (const it of W.feathers) drawPull(it.x, it.y, it.got);
              else if (W.player.dive) for (const it of W.pearls) drawPull(it.x, it.y, it.got);
              else if (W.player.glowdeep) for (const it of W.glowSpores) drawPull(it.x, it.y, it.got);
              else if (W.player.moonroad) for (const it of W.moonNotes) drawPull(it.x, it.y, it.got);
              else {
                for (const it of W.stars) drawPull(it.x, it.y, it.got);
                for (const qi of W.questItems) if (qi.w === 0) drawPull(qi.x, qi.y, qi.got);
              }
              ctx.restore();
            }

            if (W.echoTimer > 0 && playerProjOut.visible) {
              ctx.save();
              const playerLayerNum = W.player.sky
                ? 2
                : W.player.dive
                ? 1
                : W.player.glowdeep
                ? 3
                : W.player.moonroad
                ? 4
                : 0;
              const sonarTargets = [
                ...MEMORY_ECHOES.filter((e) => e.w === playerLayerNum && !W.discoveredEchoIds.has(e.id)).map((e) => ({
                  label: `🔔 ${e.title}`,
                  ex: e.x * T + T / 2,
                  ey: e.y * T + T / 2,
                })),
                ...MOON_DIARY_PAGES.filter((p) => p.w === playerLayerNum && !W.discoveredDiaryPages.has(p.page)).map((p) => ({
                  label: `🌙 Diary p.${p.page}`,
                  ex: p.x * T + T / 2,
                  ey: p.y * T + T / 2,
                })),
              ]
                .sort(
                  (a, b) =>
                    Math.hypot(a.ex - W.player.x, a.ey - W.player.y) -
                    Math.hypot(b.ex - W.player.x, b.ey - W.player.y)
                )
                .slice(0, 3);

              sonarTargets.forEach(({ label, ex, ey }) => {
                r3d.projectWorldToScreen(ex, ey, 0.75, w, h, W.B, W.SB, W.iceMap, layerName3D, projOut);
                if (!projOut.visible) return;
                ctx.strokeStyle = 'rgba(143, 213, 255, 0.88)';
                ctx.lineWidth = 2.4;
                ctx.setLineDash([6, 6]);
                ctx.lineDashOffset = -W.time * 30;
                ctx.beginPath();
                ctx.moveTo(playerProjOut.x, playerProjOut.y);
                ctx.lineTo(projOut.x, projOut.y);
                ctx.stroke();

                ctx.setLineDash([]);
                ctx.fillStyle = 'rgba(255, 122, 168, 0.9)';
                ctx.beginPath();
                ctx.arc(projOut.x, projOut.y, 9 + Math.sin(W.time * 6) * 2.5, 0, Math.PI * 2);
                ctx.fill();

                const clX = Math.max(70, Math.min(w - 70, projOut.x));
                const clY = Math.max(85, Math.min(h - 85, projOut.y - 16));
                ctx.font = '800 11px Nunito, sans-serif';
                ctx.textAlign = 'center';
                ctx.strokeStyle = 'rgba(40,20,60,0.85)';
                ctx.lineWidth = 3;
                ctx.strokeText(label, clX, clY);
                ctx.fillStyle = '#fff5b8';
                ctx.fillText(label, clX, clY);
              });
              ctx.restore();
            }
          } else {
            // === CLASSIC 2D CANVAS RENDER ===
            tickScreenShake(W.screenShake, dt);
            const vw = w / safeScale;
            const vh = h / safeScale;
            const cx = W.camera.x - vw / 2 - W.screenShake.offsetX;
            const cy = W.camera.y - vh / 2 - W.screenShake.offsetY;

            // Scaled World-Viewport Camera Frame (keeps proportions consistent from phones to ultrawides)
            ctx.save();
            try {
            ctx.scale(safeScale, safeScale);

            // Rich Layer Backdrop (Ocean / Stratosphere / Abyssal Reef / Glowdeep / Moon Road)
            renderLayerBackdrop(
              ctx,
              vw,
              vh,
              cx,
              cy,
              W.time,
              W.player.sky,
              W.player.dive,
              W.player.glowdeep,
              W.player.moonroad,
              liveSeason
            );

          ctx.save();
          try {
          ctx.translate(-cx, -cy);

          // Visible Tile Bounds
          const startX = Math.max(0, Math.floor(cx / T));
          const endX = Math.min(N - 1, Math.ceil((cx + vw) / T));
          const startY = Math.max(0, Math.floor(cy / T));
          const endY = Math.min(N - 1, Math.ceil((cy + vh) / T));

          // 1. Rich Terrain Layer + Collect Y-sorted Props across all 5 Realms
          let yQueue: YSortableItem[] = [];
          if (W.player.sky) {
            renderSkyTerrain(ctx, W, startX, endX, startY, endY);
            yQueue = collectSkyPropDrawables(ctx, W, startX, endX, startY, endY);
          } else if (W.player.dive) {
            renderReefTerrain(ctx, W, startX, endX, startY, endY);
            yQueue = collectReefPropDrawables(ctx, W, startX, endX, startY, endY);
          } else if (W.player.glowdeep) {
            renderGlowdeepTerrain(ctx, W, startX, endX, startY, endY);
            yQueue = collectGlowdeepPropDrawables(ctx, W, startX, endX, startY, endY);
          } else if (W.player.moonroad) {
            renderMoonRoadTerrain(ctx, W, startX, endX, startY, endY);
            yQueue = collectMoonRoadPropDrawables(ctx, W, startX, endX, startY, endY);
          } else {
            renderTerrainLayer(ctx, W, startX, endX, startY, endY);
            yQueue = collectSurfacePropDrawables(ctx, W, startX, endX, startY, endY);
            const portals = collectGroundPortalDrawables(W, ctx);
            for (let pi = 0; pi < portals.length; pi++) yQueue.push(portals[pi]);
          }

          // Click-to-move destination marker on ground
          if (W.player.moveTarget) {
            const mt = W.player.moveTarget;
            const ringR = 11 + Math.sin(W.time * 7) * 2.5;
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 122, 168, 0.85)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(mt.x, mt.y + 4, ringR, ringR * 0.55, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#ffd23f';
            ctx.beginPath();
            ctx.arc(mt.x, mt.y + 4, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 2. Active Spell Auras & Steaming Hot Springs (Dawn Break / Warmth / Dreamwalk / Tide / Moon Pull)
          for (let hi = 0; hi < W.hotSprings.length; hi++) {
            const hs = W.hotSprings[hi];
            ctx.save();
            const hsGrad = ctx.createRadialGradient(hs.x, hs.y, 8, hs.x, hs.y, 76);
            hsGrad.addColorStop(0, 'rgba(128, 255, 232, 0.62)');
            hsGrad.addColorStop(0.6, 'rgba(64, 215, 198, 0.34)');
            hsGrad.addColorStop(1, 'rgba(64, 215, 198, 0)');
            ctx.fillStyle = hsGrad;
            ctx.beginPath();
            ctx.ellipse(hs.x, hs.y, 76, 56, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(220, 255, 248, 0.72)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(hs.x, hs.y, 58 + Math.sin(W.time * 3.5) * 4, 42 + Math.sin(W.time * 3.5) * 3, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (W.dawnTimer > 0) {
            ctx.save();
            drawGlowHalo(ctx, '255, 224, 120', W.player.x, W.player.y, 210, 0.46);
            ctx.strokeStyle = 'rgba(255, 215, 90, 0.7)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(W.player.x, W.player.y, 180 + Math.sin(W.time * 4) * 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (W.warmthTimer > 0) {
            drawGlowHalo(ctx, '255, 160, 75', W.player.x, W.player.y, 145, 0.44);
          }

          if (W.dreamwalkTimer > 0) {
            ctx.save();
            ctx.strokeStyle = 'rgba(190, 145, 255, 0.75)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([7, 7]);
            ctx.lineDashOffset = -W.time * 32;
            ctx.beginPath();
            ctx.arc(W.player.x, W.player.y, 64, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (W.tideTimer > 0) {
            ctx.save();
            ctx.strokeStyle = 'rgba(82, 214, 198, 0.72)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(W.player.x, W.player.y, 52 + Math.sin(W.time * 6) * 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (W.moonPullTimer > 0 || W.echoMagnetTimer > 0) {
            ctx.save();
            ctx.strokeStyle = W.echoMagnetTimer > 0 ? 'rgba(130, 226, 255, 0.75)' : 'rgba(180, 140, 255, 0.7)';
            ctx.lineWidth = 2;
            const rMagnet = Math.max(4, 65 - ((Math.max(0, W.time) * 90) % 45));
            ctx.beginPath();
            ctx.arc(W.player.x, W.player.y, rMagnet, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // 3. Spell Blooms (flowers, coral anemones, cloud blossoms, plus Rain Roots rainbow hybrids c>=4)
          const bloomColors = ['#ff7aa8', '#ffd23f', '#9be8a8', '#b48cff'];
          for (let i = W.blooms.length - 1; i >= 0; i--) {
            const bl = W.blooms[i];
            if (W.time > bl.e) {
              W.blooms.splice(i, 1);
              continue;
            }
            if (dropNonEssentialUi || Boolean(bl.u) !== W.player.dive) continue;
            const age = Math.min(1, (W.time - bl.b) * 3.5);
            const sway = Math.sin(W.time * 3 + bl.x) * 1.5;
            const petalColor = bl.c >= 4
              ? `hsl(${((W.time * 65 + bl.x * 0.4 + bl.c * 45) % 360) | 0}, 92%, 70%)`
              : bloomColors[bl.c % bloomColors.length];
            ctx.save();
            ctx.translate(bl.x + sway, bl.y);
            ctx.scale(age * (bl.c >= 4 ? 1.3 : 1), age * (bl.c >= 4 ? 1.3 : 1));
            ctx.fillStyle = petalColor;
            for (let p = 0; p < 5; p++) {
              const pa = (p / 5) * Math.PI * 2;
              ctx.beginPath();
              ctx.arc(Math.cos(pa) * 4.5, Math.sin(pa) * 4.5, 3.2, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = '#fff5a8';
            ctx.beginPath();
            ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 4. Faceted Collectibles (Star Gems, Clam Pearls, Wing Feathers, Rainbow Rings, Glow Spores, Moon Notes)
          renderCollectibles(
            ctx,
            W,
            cx,
            cy,
            vw,
            vh,
            W.player.sky,
            W.player.dive,
            W.player.glowdeep,
            W.player.moonroad
          );

          // 5. Ambient World Motes (Fireflies / Bubbles / Sky Sparkles / Glow Spores / Starlight)
          if (!dropNonEssentialUi) {
            renderAmbientWorldMotes(
              ctx,
              cx,
              cy,
              vw,
              vh,
              W.time,
              W.player.sky,
              W.player.dive,
              W.player.glowdeep,
              W.player.moonroad,
              effLowQ,
              liveSeason,
              weatherRef.current.currentWeather.id
            );
          }

          // 6. Build Y-Sorted 2.5D Render Queue (Viewport-culled Props, Cottages, Mochi's House, Trees, NPCs, Hollows, Companion, Player)
          const cullMinX = cx - 120;
          const cullMaxX = cx + vw + 120;
          const cullMinY = cy - 120;
          const cullMaxY = cy + vh + 180;

          if (isSurface && W.playerHomePortal) {
            const home = W.playerHomePortal;
            if (home.x >= cullMinX - 80 && home.x <= cullMaxX + 80 && home.y >= cullMinY && home.y <= cullMaxY + 60) {
              const ownerName = playerLookRef.current.name || 'Mochi';
              const fireLit = cottageStateRef.current.fireplaceLit !== false;
              yQueue.push({
                sortY: home.y + 4,
                draw: () => renderPlayerMochiHouse(ctx, home.x, home.y, W.time, ownerName, fireLit, liveSeason),
              });
            }
          }

          const liveLullabyDone = lullabyDoneRef.current;
          const liveLook = playerLookRef.current;

          const curLayer2D = getPlayerLayer(W.player);
          W.npcs.forEach((npc) => {
            if (!isNpcOnPlayerLayer(npc, W.player)) return;

            // Frustum cull offscreen trees and residents to save huge mobile CPU/GPU work
            if (npc.tree) {
              if (npc.x < cullMinX - 100 || npc.x > cullMaxX + 100 || npc.y < cullMinY || npc.y > cullMaxY + 80) {
                return;
              }
              const isTargetedTree =
                nearest === npc && hasNpcDialogue(npc) && !modalCovering && gameStateRef.current === 'playing';
              yQueue.push({
                sortY: npc.y + 8,
                draw: () => {
                  renderGreatLanternTree(ctx, npc.x, npc.y, W.time, liveLullabyDone, liveSeason);
                  if (!dropNonEssentialUi && isTargetedTree) {
                    ctx.save();
                    const tag = showKeyboardHintsRef.current ? '[E] Talk' : '💬 Talk';
                    ctx.font = '800 10.5px Nunito, sans-serif';
                    ctx.textAlign = 'center';
                    const tw = ctx.measureText(tag).width + 14;
                    const tx = npc.x - tw / 2;
                    const ty = npc.y - 78 + Math.sin(W.time * 5) * 2;
                    ctx.fillStyle = 'rgba(255, 250, 244, 0.95)';
                    ctx.strokeStyle = '#ffd23f';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.roundRect(tx, ty, tw, 19, 6);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#4a3550';
                    ctx.fillText(tag, npc.x, ty + 13);
                    ctx.restore();
                  }
                },
              });
            } else {
              if (npc.x < cullMinX || npc.x > cullMaxX || npc.y < cullMinY || npc.y > cullMaxY) {
                return;
              }
              const isTargeted = nearest === npc && !modalCovering && gameStateRef.current === 'playing';
              yQueue.push({
                sortY: npc.y + 8,
                draw: () => {
                  if (isTargeted && !dropNonEssentialUi) {
                    const pulse = 1 + Math.sin(W.time * 6) * 0.1;
                    ctx.save();
                    ctx.strokeStyle = 'rgba(255, 210, 63, 0.85)';
                    ctx.fillStyle = 'rgba(255, 232, 130, 0.16)';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.ellipse(npc.x, npc.y + 10, 18 * pulse, 8.5 * pulse, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();
                  }

                  const npcLook: PlayerLook = {
                    sp: npc.sp,
                    col: npc.col,
                    c2: '',
                    ac: '#ff7aa8',
                    hat: npc.hat,
                    eyes: 0,
                    mouth: 0,
                    pat: 0,
                    out: 0,
                    face: 0,
                    aura: 0,
                    name: npc.n,
                  };
                  drawMochi(
                    ctx,
                    npc.x,
                    npc.y,
                    1.12,
                    npc.weatherPoseY !== undefined ? npc.weatherPoseY : Math.sin(W.time * 2.5 + npc.ph),
                    npc.f,
                    (W.time + npc.ph) % 4 < 0.12,
                    npcLook,
                    npc.mv === 1,
                    W.time
                  );

                  const moodEmoji = dropNonEssentialUi
                    ? ''
                    : npc.weatherBehavior === 'dancing'
                      ? ' ☀️'
                      : npc.weatherBehavior === 'sheltering'
                      ? ' 🍃'
                      : npc.weatherBehavior === 'stargazing'
                      ? ' ✨'
                      : npc.weatherBehavior === 'shivering'
                      ? ' ❄️'
                      : '';

                  ctx.font = '900 12px Nunito, sans-serif';
                  ctx.textAlign = 'center';
                  ctx.fillStyle = '#ffffff';
                  ctx.strokeStyle = 'rgba(60,30,80,0.85)';
                  ctx.lineWidth = 3;
                  const nameLabel = `${npc.n}${moodEmoji}`;
                  ctx.strokeText(nameLabel, npc.x, npc.y + 21);
                  ctx.fillText(nameLabel, npc.x, npc.y + 21);

                  if (!dropNonEssentialUi && isTargeted && !(npc.say && npc.sayT > 0)) {
                    ctx.save();
                    const tag = showKeyboardHintsRef.current ? '[E] Talk' : '💬 Talk';
                    ctx.font = '800 10.5px Nunito, sans-serif';
                    const tw = ctx.measureText(tag).width + 14;
                    const tx = npc.x - tw / 2;
                    const ty = npc.y - 52 + Math.sin(W.time * 5) * 2;
                    ctx.fillStyle = 'rgba(255, 250, 244, 0.95)';
                    ctx.strokeStyle = '#ffd23f';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.roundRect(tx, ty, tw, 19, 6);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#4a3550';
                    ctx.fillText(tag, npc.x, ty + 13);
                    ctx.restore();
                  }

                  if (!dropNonEssentialUi && npc.say && npc.sayT > 0) {
                    ctx.save();
                    ctx.font = 'bold 11px Nunito, sans-serif';
                    const textW = ctx.measureText(npc.say).width;
                    const bubbleW = textW + 16;
                    const bubbleH = 22;
                    const bubbleX = npc.x - bubbleW / 2;
                    const bubbleY = npc.y - 49;

                    ctx.fillStyle = 'rgba(255, 252, 246, 0.96)';
                    ctx.strokeStyle = '#ff7aa8';
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.roundRect(bubbleX, bubbleY, bubbleW, bubbleH, 7);
                    ctx.fill();
                    ctx.stroke();

                    ctx.fillStyle = 'rgba(255, 252, 246, 0.96)';
                    ctx.beginPath();
                    ctx.moveTo(npc.x - 4, bubbleY + bubbleH);
                    ctx.lineTo(npc.x, bubbleY + bubbleH + 4);
                    ctx.lineTo(npc.x + 4, bubbleY + bubbleH);
                    ctx.fill();
                    ctx.beginPath();
                    ctx.moveTo(npc.x - 4, bubbleY + bubbleH);
                    ctx.lineTo(npc.x, bubbleY + bubbleH + 4);
                    ctx.lineTo(npc.x + 4, bubbleY + bubbleH);
                    ctx.stroke();

                    ctx.fillStyle = '#4a3550';
                    ctx.textAlign = 'center';
                    ctx.fillText(npc.say, npc.x, bubbleY + 15);
                    ctx.restore();
                  }
                },
              });
            }
          });

          // Living Roaming Hollow Creatures (strictly filtered to active layer)
          const HOLLOW_SIGHS = ['…so quiet…', '…remember the dawn?…', '…warmth helps…'];
          W.hollows.forEach((hollow, idx) => {
            if ((hollow.w ?? 0) !== curLayer2D) return;
            const hDist = Math.hypot(hollow.x - W.player.x, hollow.y - W.player.y);
            if (hDist < 800) {
              if (hollow.bloomT && hollow.bloomT > 0) {
                hollow.bloomT = Math.max(0, hollow.bloomT - dt * 0.4);
              }
              const swayX = hollow.soothed ? 0 : Math.sin(W.time * 0.9 + idx * 1.7) * 4;
              const swayY = hollow.soothed ? 0 : Math.cos(W.time * 0.7 + idx * 1.1) * 2.5;
              const drawX = hollow.x + swayX;
              const drawY = hollow.y + swayY;

              yQueue.push({
                sortY: drawY + 8,
                draw: () => {
                  const hollowLook: PlayerLook = {
                    sp: (hollow.species as any) || 'cat',
                    col: hollow.soothed ? (hollow.color || '#ffb3c7') : '#8a94a6',
                    c2: hollow.soothed ? '#ffd23f' : '#4b5563',
                    ac: hollow.soothed ? '#ff7aa8' : '#6b7280',
                    hat: hollow.soothed ? 'flower' : 'none',
                    eyes: 0,
                    mouth: 0,
                    pat: 0,
                    out: 0,
                    face: 0,
                    aura: hollow.soothed ? 1 : 0,
                    name: hollow.name,
                    isHollow: !hollow.soothed,
                    hollowBloom: hollow.bloomT,
                  };
                  drawMochi(
                    ctx,
                    drawX,
                    drawY,
                    1.08,
                    Math.sin(W.time * 2.2 + hollow.x) * 1.5,
                    1,
                    false,
                    hollowLook,
                    false,
                    W.time
                  );

                  ctx.font = '900 11px Nunito, sans-serif';
                  ctx.textAlign = 'center';
                  ctx.strokeStyle = 'rgba(60,30,80,0.85)';
                  ctx.lineWidth = 2.5;
                  ctx.fillStyle = hollow.soothed ? '#ff7aa8' : '#cbd5e1';
                  const hTag = hollow.soothed ? `💖 ${hollow.name}` : `🩶 ${hollow.name} (Hollow)`;
                  ctx.strokeText(hTag, drawX, drawY - 29);
                  ctx.fillText(hTag, drawX, drawY - 29);

                  if (!dropNonEssentialUi && !hollow.soothed && hDist < 145) {
                    const sigh = HOLLOW_SIGHS[idx % HOLLOW_SIGHS.length];
                    ctx.save();
                    ctx.globalAlpha = 0.86;
                    ctx.font = 'italic bold 10px Nunito, sans-serif';
                    ctx.strokeStyle = 'rgba(24, 18, 36, 0.85)';
                    ctx.lineWidth = 2.5;
                    ctx.strokeText(sigh, drawX, drawY - 43);
                    ctx.fillStyle = '#e2e8f0';
                    ctx.fillText(sigh, drawX, drawY - 43);
                    ctx.restore();
                  }
                },
              });
            }
          });

          // Dash Afterimage Ghosts
          for (let i = W.dashGhosts.length - 1; i >= 0; i--) {
            const g = W.dashGhosts[i];
            g.alpha -= dt * 2.6;
            if (g.alpha <= 0) {
              W.dashGhosts.splice(i, 1);
              continue;
            }
            const gAlpha = g.alpha;
            const gx = g.x;
            const gy = g.y;
            const gFace = g.face;
            yQueue.push({
              sortY: gy + 7,
              draw: () => {
                ctx.save();
                ctx.globalAlpha = Math.max(0, gAlpha);
                drawMochi(ctx, gx, gy, 1.12, -2, gFace, false, liveLook, true, W.time);
                ctx.restore();
              },
            });
          }

          // Player's Adopted Companion Buddy (Gloom, Glow-Moth, Cloud Whale, Gloria, Gary)
          const activeComp = liveLook.companion ?? 'gloom';
          if (activeComp !== 'none') {
            yQueue.push({
              sortY: W.companionPos.y + 6,
              draw: () => {
                ctx.save();
                ctx.translate(W.companionPos.x, W.companionPos.y);
                ctx.scale(1.05, 1.05);
                drawCompanion(ctx, 0, 0, activeComp, W.time);
                ctx.restore();
              },
            });
          }

          // Player Mochi (with Dreamwalk translucency & orbiting Frost / Heart / Star spell effects)
          yQueue.push({
            sortY: W.player.y + 8,
            draw: () => {
              const clampedZ2D = Math.max(-36, Math.min(145, W.player.z || 0));
              // 2D Cloud Wings / Thermal Breeze Ember Wings behind Mochi when soaring, flapping, or gliding
              if (W.player.sky || W.thermalGlideTimer > 0 || W.player.isGliding || W.player.isWingFlapping) {
                const flapFreq2D = W.player.isWingFlapping ? 15 : W.player.isMoving ? 10 : 5;
                const flapAmp2D = W.player.isWingFlapping ? 9 : 6;
                const flap2D = Math.sin(W.time * flapFreq2D) * flapAmp2D;
                const isEmberW = W.thermalGlideTimer > 0;
                ctx.save();
                ctx.translate(W.player.x, W.player.y - 6 - clampedZ2D * 0.5);
                ctx.fillStyle = isEmberW ? 'rgba(255, 168, 72, 0.85)' : 'rgba(232, 248, 255, 0.88)';
                ctx.strokeStyle = isEmberW ? '#ffd23f' : '#8fd5ff';
                ctx.lineWidth = 1.6;
                for (const side of [-1, 1]) {
                  ctx.beginPath();
                  ctx.moveTo(side * 6, 0);
                  ctx.quadraticCurveTo(side * 24, -14 + flap2D, side * 30, -2 + flap2D * 0.6);
                  ctx.quadraticCurveTo(side * 18, 9 + flap2D * 0.3, side * 6, 5);
                  ctx.closePath();
                  ctx.fill();
                  ctx.stroke();
                }
                ctx.restore();
              }

              ctx.save();
              const submergeFade2D = (W.player.z || 0) < -4 ? Math.max(0.32, 1 + (W.player.z || 0) / 85) : 1;
              if (W.dreamwalkTimer > 0) {
                ctx.globalAlpha = (0.72 + Math.sin(W.time * 7) * 0.1) * submergeFade2D;
              } else if (submergeFade2D < 1) {
                ctx.globalAlpha = submergeFade2D;
              }
              drawMochi(
                ctx,
                W.player.x,
                W.player.y,
                1.14,
                W.player.isMoving ? -Math.abs(Math.sin(W.time * 11)) * 3 : Math.sin(W.time * 3),
                W.player.face,
                W.time % 4 < 0.12,
                liveLook,
                W.player.isMoving,
                W.time,
                clampedZ2D,
                W.player.swim || W.player.isDivingPose
              );
              ctx.restore();

              if (!dropNonEssentialUi) {
                // Orbiting Frost Crystals (Frost Bridge — tinted per season)
                if (W.frostShieldTimer > 0) {
                  const fbVar = getSeasonalSpellVariant('frost_bridge', liveSeason);
                  for (let k = 0; k < 3; k++) {
                    const ang = W.time * 2.8 + (k * Math.PI * 2) / 3;
                    const ox = W.player.x + Math.cos(ang) * 32;
                    const oy = W.player.y - 4 + Math.sin(ang) * 18;
                    ctx.save();
                    ctx.translate(ox, oy);
                    ctx.rotate(ang);
                    ctx.fillStyle = fbVar?.orbiterColor || '#d4f6ff';
                    ctx.strokeStyle = fbVar?.orbiterAccent || '#67d4ff';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.moveTo(0, -6);
                    ctx.lineTo(4.5, 0);
                    ctx.lineTo(0, 6);
                    ctx.lineTo(-4.5, 0);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();
                  }
                }

                // Orbiting Cozy Hearts / Seasonal Charms (Hush Hug)
                if (W.hugTimer > 0) {
                  const hugGlyph =
                    liveSeason === 'spring'
                      ? '🌸'
                      : liveSeason === 'summer'
                      ? '💛'
                      : liveSeason === 'autumn'
                      ? '🧡'
                      : '🩵';
                  ctx.save();
                  ctx.font = '13px sans-serif';
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'middle';
                  for (let k = 0; k < 3; k++) {
                    const ang = -W.time * 2.3 + (k * Math.PI * 2) / 3;
                    const ox = W.player.x + Math.cos(ang) * 34;
                    const oy = W.player.y - 8 + Math.sin(ang) * 18;
                    ctx.fillText(k === 0 ? hugGlyph : '💖', ox, oy);
                  }
                  ctx.restore();
                }

                // Orbiting Crown Stars (Star Sense — seasonal palette)
                if (W.starSenseTimer > 0) {
                  const ssVar = getSeasonalSpellVariant('star_sense', liveSeason);
                  ctx.save();
                  ctx.font = '12px sans-serif';
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'middle';
                  ctx.fillStyle = ssVar?.orbiterColor || '#ffd23f';
                  for (let k = 0; k < 3; k++) {
                    const ang = W.time * 2.1 + (k * Math.PI * 2) / 3;
                    const ox = W.player.x + Math.cos(ang) * 26;
                    const oy = W.player.y - 26 + Math.sin(ang) * 8;
                    ctx.fillText(liveSeason === 'winter' ? '❄️' : '✦', ox, oy);
                  }
                  ctx.restore();
                }
              }

              ctx.font = '900 13px Nunito, sans-serif';
              ctx.textAlign = 'center';
              ctx.strokeStyle = 'rgba(60,30,80,0.85)';
              ctx.lineWidth = 3;
              ctx.fillStyle = '#ffffff';
              ctx.strokeText(liveLook.name, W.player.x, W.player.y - 49);
              ctx.fillText(liveLook.name, W.player.x, W.player.y - 49);
            },
          });

          executeYRenderQueue(ctx, yQueue);

          // Pooled Expanding Magic Rings & Sparkle Particles (always tick lifetimes; skip drawing under >30ms load)
          tickMagicRings(W.magicRings, dt);
          if (!dropNonEssentialUi) {
            for (let i = 0; i < W.magicRings.length; i++) {
              const mr = W.magicRings[i];
              if (mr.t < 0) continue;
              const prog = Math.max(0, Math.min(1, mr.t / mr.m));
              const ringRadius = Math.max(0.5, mr.r * prog);
              ctx.save();
              ctx.strokeStyle = mr.c;
              ctx.globalAlpha = Math.max(0, 1 - prog);
              ctx.lineWidth = 3 * (1 - prog) + 1;
              ctx.beginPath();
              ctx.arc(mr.x, mr.y, ringRadius, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          tickWorldParticles(W.particles, dt, effLowQ);
          if (!dropNonEssentialUi) {
            for (let i = 0; i < W.particles.length; i++) {
              draw2DParticle(ctx, W.particles[i]);
            }
            for (let i = 0; i < W.spellProjectiles.length; i++) {
              draw2DSpellProjectile(ctx, W.spellProjectiles[i]);
            }
          }

          // Floating In-World Pickup / Harmony / Town Unlock Popups (always tick age; skip drawing under >30ms load)
          for (let i = W.worldPopups.length - 1; i >= 0; i--) {
            const wp = W.worldPopups[i];
            wp.age += dt;
            if (wp.age >= wp.maxAge) {
              W.worldPopups.splice(i, 1);
              continue;
            }
            if (dropNonEssentialUi) continue;
            const p = wp.age / wp.maxAge;
            const scale = p < 0.18 ? 0.65 + (p / 0.18) * 0.45 : 1.0;
            const alpha = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
            const py = wp.y - p * 34;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(wp.x, py);
            ctx.scale(scale, scale);
            ctx.font = '900 13px Nunito, sans-serif';
            ctx.textAlign = 'center';
            ctx.strokeStyle = 'rgba(42, 18, 56, 0.9)';
            ctx.lineWidth = 3.5;
            ctx.strokeText(wp.text, 0, 0);
            ctx.fillStyle = wp.color;
            ctx.fillText(wp.text, 0, 0);
            ctx.restore();
          }

          // In-World Proximity Portal Prompt Tag (Mochi's House Door, Glowdeep Roots, Moon Gate, Return Arches)
          if (!dropNonEssentialUi && !modalCovering && gameStateRef.current === 'playing') {
            let portalWorld: { x: number; y: number; text: string; accent: string } | null = null;
            if (isSurface) {
              if (
                W.playerHomePortal &&
                Math.hypot(W.player.x - W.playerHomePortal.doorX, W.player.y - W.playerHomePortal.doorY) < 60
              ) {
                portalWorld = {
                  x: W.playerHomePortal.doorX,
                  y: W.playerHomePortal.doorY - 34,
                  text: showKeyboardHintsRef.current ? '[F] Enter House' : '🏡 Enter House',
                  accent: '#ff9ebb',
                };
              } else if (
                W.glowdeepPortal &&
                Math.hypot(W.player.x - W.glowdeepPortal.x, W.player.y - W.glowdeepPortal.y) < 64
              ) {
                portalWorld = {
                  x: W.glowdeepPortal.x,
                  y: W.glowdeepPortal.y - 34,
                  text: W.glowdeepPortal.open
                    ? showKeyboardHintsRef.current
                      ? '[F] Enter Glowdeep'
                      : '🍄 Enter Glowdeep'
                    : '🔒 Sealed (Ch. 9)',
                  accent: W.glowdeepPortal.open ? '#64f5c1' : '#cbd5e1',
                };
              } else if (
                W.moonGatePortal &&
                Math.hypot(W.player.x - W.moonGatePortal.x, W.player.y - W.moonGatePortal.y) < 64
              ) {
                portalWorld = {
                  x: W.moonGatePortal.x,
                  y: W.moonGatePortal.y - 34,
                  text: W.moonGatePortal.open
                    ? showKeyboardHintsRef.current
                      ? '[F] Moon Road'
                      : '🌙 Moon Road'
                    : '🔒 Sealed (Ch. 7)',
                  accent: W.moonGatePortal.open ? '#ffd23f' : '#cbd5e1',
                };
              }
            } else if (W.player.glowdeep) {
              const rx = GLOWDEEP_RETURN_TILE.x * T + T / 2;
              const ry = GLOWDEEP_RETURN_TILE.y * T + T / 2;
              if (Math.hypot(W.player.x - rx, W.player.y - ry) < 64) {
                portalWorld = {
                  x: rx,
                  y: ry - 34,
                  text: showKeyboardHintsRef.current ? '[F] Ascend Home' : '🌿 Ascend Home',
                  accent: '#64f5c1',
                };
              }
            } else if (W.player.moonroad) {
              const rx = MOONROAD_RETURN_TILE.x * T + T / 2;
              const ry = MOONROAD_RETURN_TILE.y * T + T / 2;
              if (Math.hypot(W.player.x - rx, W.player.y - ry) < 64) {
                portalWorld = {
                  x: rx,
                  y: ry - 34,
                  text: showKeyboardHintsRef.current ? '[F] Lantern Isle' : '🏮 Lantern Isle',
                  accent: '#ffd23f',
                };
              }
            }
            if (portalWorld) {
              ctx.save();
              ctx.font = '800 11px Nunito, sans-serif';
              ctx.textAlign = 'center';
              const tw = ctx.measureText(portalWorld.text).width + 16;
              const px = portalWorld.x - tw / 2;
              const py = portalWorld.y + Math.sin(W.time * 4.5) * 2;
              ctx.fillStyle = 'rgba(28, 16, 44, 0.9)';
              ctx.strokeStyle = portalWorld.accent;
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.roundRect(px, py, tw, 21, 6);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#fffaf4';
              ctx.fillText(portalWorld.text, portalWorld.x, py + 14);
              ctx.restore();
            }
          }

          } finally {
            ctx.restore();
          }

          if (!dropNonEssentialUi) {
            // Subtle Sky Sun-Rays, Reef Light Shafts, Glowdeep Cavern Glow & Moon Road Veil
            renderLayerAtmosphereOverlay(
              ctx,
              vw,
              vh,
              W.time,
              W.player.sky,
              W.player.dive,
              W.player.glowdeep,
              W.player.moonroad
            );

            // Drifting Cloud Shadows, 7-min Golden Hour -> Starlight Cycle, Warm Lantern Glows & Vignette
            renderWorldLightingAndAtmosphere(
              ctx,
              vw,
              vh,
              cx,
              cy,
              W.time,
              W.player.sky,
              W.player.dive,
              Boolean(liveSettings.night),
              W.towns,
              W.player.glowdeep,
              W.player.moonroad,
              effLowQ,
              liveSeason,
              weatherRef.current.currentWeather.id
            );

            // Render Global Weather System atmospheric tint, vignette, and ambient particles (surface / sky)
            if (!W.player.glowdeep && !W.player.moonroad) {
              weatherRef.current.render(ctx, vw, vh, W.player.sky, W.player.dive, W.time, effLowQ);
            }
          }

          // Realm Transition Soft Shimmer Overlay
          if (W.realmFlash.alpha > 0.01) {
            ctx.save();
            ctx.fillStyle = W.realmFlash.color;
            ctx.globalAlpha = Math.min(0.45, W.realmFlash.alpha);
            ctx.fillRect(0, 0, vw, vh);
            ctx.restore();
            W.realmFlash.alpha = Math.max(0, W.realmFlash.alpha - dt * 2.8);
          }

          // Star Sense & Moon Pull World Beacons (allocation-light nearest selection; timers decremented once in physics loop)
          if (W.starSenseTimer > 0) {
            ctx.save();
            const nearest: { x: number; y: number; d2: number; echoLabel?: string }[] = [];
            const considerTarget = (x: number, y: number, got: number | boolean | undefined, echoLabel?: string) => {
              if (got) return;
              const dx = x - W.player.x;
              const dy = y - W.player.y;
              const d2 = dx * dx + dy * dy;
              if (nearest.length < 7) {
                nearest.push({ x, y, d2, echoLabel });
              } else {
                let worstIdx = 0;
                for (let k = 1; k < nearest.length; k++) {
                  if (nearest[k].d2 > nearest[worstIdx].d2) worstIdx = k;
                }
                if (d2 < nearest[worstIdx].d2) {
                  nearest[worstIdx] = { x, y, d2, echoLabel };
                }
              }
            };
            if (W.player.sky) {
              for (const f of W.feathers) considerTarget(f.x, f.y, f.got);
              for (const r of W.rings) considerTarget(r.x, r.y, r.got);
            } else if (W.player.dive) {
              for (const p of W.pearls) considerTarget(p.x, p.y, p.got);
            } else if (W.player.glowdeep) {
              for (const s of W.glowSpores) considerTarget(s.x, s.y, s.got);
            } else if (W.player.moonroad) {
              for (const m of W.moonNotes) considerTarget(m.x, m.y, m.got);
            } else {
              for (const s of W.stars) considerTarget(s.x, s.y, s.got);
              for (const qi of W.questItems) {
                if (qi.w === 0) considerTarget(qi.x, qi.y, qi.got);
              }
            }
            const ss2DLayer = getPlayerLayer(W.player);
            for (const e of MEMORY_ECHOES) {
              if (e.w === ss2DLayer && !W.discoveredEchoIds.has(e.id)) {
                const ex = e.x * T + T / 2;
                const ey = e.y * T + T / 2;
                if (Math.hypot(ex - W.player.x, ey - W.player.y) <= 680) {
                  considerTarget(ex, ey, false, `✨ ${e.title}`);
                }
              }
            }
            for (const p of MOON_DIARY_PAGES) {
              if (p.w === ss2DLayer && !W.discoveredDiaryPages.has(p.page)) {
                const px = p.x * T + T / 2;
                const py = p.y * T + T / 2;
                if (Math.hypot(px - W.player.x, py - W.player.y) <= 680) {
                  considerTarget(px, py, false, `🌙 Diary p.${p.page}`);
                }
              }
            }

            for (const item of nearest) {
              const sx = item.x - cx;
              const sy = item.y - cy;

              ctx.strokeStyle = item.echoLabel ? 'rgba(130, 226, 255, 0.85)' : 'rgba(255, 216, 77, 0.85)';
              ctx.lineWidth = 2;
              ctx.setLineDash([5, 5]);
              ctx.lineDashOffset = -W.time * 24;
              ctx.beginPath();
              ctx.moveTo(vw / 2, vh / 2);
              ctx.lineTo(sx, sy);
              ctx.stroke();

              // Pulsing target ring around visible items
              ctx.setLineDash([]);
              ctx.strokeStyle = item.echoLabel ? '#7ce6ff' : '#ffd23f';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(sx, sy, 13 + Math.sin(W.time * 5) * 3, 0, Math.PI * 2);
              ctx.stroke();

              if (item.echoLabel) {
                ctx.font = '800 11px Nunito, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#fff5b8';
                ctx.fillText(item.echoLabel, sx, sy - 16);
              }
            }
            ctx.restore();
          }

          // Moon Pull & Echo Magnet beams visibly pulling nearby gems/pearls/feathers/spores/notes
          if (W.moonPullTimer > 0 || W.echoMagnetTimer > 0) {
            ctx.save();
            ctx.strokeStyle = W.echoMagnetTimer > 0 ? 'rgba(143, 213, 255, 0.88)' : 'rgba(180, 140, 255, 0.85)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([4, 6]);
            ctx.lineDashOffset = W.time * 48;
            const maxPullD2 = W.echoMagnetTimer > 0 ? 820 * 820 : 520 * 520;
            const drawPullBeam = (x: number, y: number, got: number | boolean | undefined) => {
              if (got) return;
              const dx = x - W.player.x;
              const dy = y - W.player.y;
              if (dx * dx + dy * dy < maxPullD2) {
                ctx.beginPath();
                ctx.moveTo(x - cx, y - cy);
                ctx.lineTo(vw / 2, vh / 2);
                ctx.stroke();
              }
            };
            if (W.player.sky) {
              for (const item of W.feathers) drawPullBeam(item.x, item.y, item.got);
            } else if (W.player.dive) {
              for (const item of W.pearls) drawPullBeam(item.x, item.y, item.got);
            } else if (W.player.glowdeep) {
              for (const item of W.glowSpores) drawPullBeam(item.x, item.y, item.got);
            } else if (W.player.moonroad) {
              for (const item of W.moonNotes) drawPullBeam(item.x, item.y, item.got);
            } else {
              for (const item of W.stars) drawPullBeam(item.x, item.y, item.got);
              for (const qi of W.questItems) {
                if (qi.w === 0) drawPullBeam(qi.x, qi.y, qi.got);
              }
            }
            ctx.restore();
          }

          // Echo Call Sonar Beacons toward unfound Memory Echoes & Moon Diary Pages on current layer
          if (W.echoTimer > 0) {
            ctx.save();
            const playerLayer = W.player.sky
              ? 2
              : W.player.dive
              ? 1
              : W.player.glowdeep
              ? 3
              : W.player.moonroad
              ? 4
              : 0;
            const sonarTargets = [
              ...MEMORY_ECHOES.filter((e) => e.w === playerLayer && !W.discoveredEchoIds.has(e.id)).map((e) => ({
                label: `🔔 ${e.title}`,
                ex: e.x * T + T / 2,
                ey: e.y * T + T / 2,
              })),
              ...MOON_DIARY_PAGES.filter((p) => p.w === playerLayer && !W.discoveredDiaryPages.has(p.page)).map((p) => ({
                label: `🌙 Diary p.${p.page}`,
                ex: p.x * T + T / 2,
                ey: p.y * T + T / 2,
              })),
            ]
              .sort(
                (a, b) =>
                  Math.hypot(a.ex - W.player.x, a.ey - W.player.y) -
                  Math.hypot(b.ex - W.player.x, b.ey - W.player.y)
              )
              .slice(0, 3);

            sonarTargets.forEach(({ label, ex, ey }) => {
              const sx = ex - cx;
              const sy = ey - cy;
              ctx.strokeStyle = 'rgba(143, 213, 255, 0.88)';
              ctx.lineWidth = 2.4;
              ctx.setLineDash([6, 6]);
              ctx.lineDashOffset = -W.time * 30;
              ctx.beginPath();
              ctx.moveTo(vw / 2, vh / 2);
              ctx.lineTo(sx, sy);
              ctx.stroke();

              ctx.setLineDash([]);
              ctx.fillStyle = 'rgba(255, 122, 168, 0.9)';
              ctx.beginPath();
              ctx.arc(sx, sy, 9 + Math.sin(W.time * 6) * 2.5, 0, Math.PI * 2);
              ctx.fill();

              // Floating Echo / Diary edge label
              const clX = Math.max(70, Math.min(vw - 70, sx));
              const clY = Math.max(85, Math.min(vh - 85, sy - 16));
              ctx.font = '800 11px Nunito, sans-serif';
              ctx.textAlign = 'center';
              ctx.strokeStyle = 'rgba(40,20,60,0.85)';
              ctx.lineWidth = 3;
              ctx.strokeText(label, clX, clY);
              ctx.fillStyle = '#fff5b8';
              ctx.fillText(label, clX, clY);
            });
            ctx.restore();
          }

          } catch (err) {
            console.warn('[Renderer] Frame pass recovered cleanly:', err);
          } finally {
            ctx.restore();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
          }
          }

          // Cached Offscreen Minimap (builds terrain once per realm layer + redraws blips at 10Hz on phones/lowQ, 20Hz on desktop)
          const mm = minimapRef.current;
          const mmInterval = effLowQ || isPhone ? 100 : 50;
          if (!dropNonEssentialUi && mm && mm.width > 0 && mm.height > 0 && !modalCovering && now - hudSyncRef.current.lastMinimapMs >= mmInterval) {
            hudSyncRef.current.lastMinimapMs = now;
            const mCtx = mm.getContext('2d');
            if (mCtx) {
              mCtx.save();
              try {
              if (!minimapCacheRef.current || minimapCacheRef.current.layer !== layerKey || minimapCacheRef.current.season !== liveSeason) {
                const offCanvas = minimapCacheRef.current?.canvas ?? document.createElement('canvas');
                offCanvas.width = 128;
                offCanvas.height = 128;
                const cCtx = offCanvas.getContext('2d');
                if (cCtx) {
                  if (W.player.house) {
                    cCtx.fillStyle = '#121320';
                    cCtx.fillRect(0, 0, 128, 128);
                    const rooms: [number, number, number, number, string][] = [
                      [10, 20, 27, 44, '#362e4b'],
                      [37, 20, 32, 44, '#443832'],
                      [69, 20, 27, 44, '#29434d'],
                      [10, 64, 27, 44, '#47362b'],
                      [37, 64, 32, 44, '#4a323e'],
                      [69, 64, 27, 44, '#49352f'],
                      [96, 20, 22, 88, '#284539'],
                    ];
                    for (const [rx, ry, rw, rh, rc] of rooms) {
                      cCtx.fillStyle = rc;
                      cCtx.fillRect(rx, ry, rw, rh);
                      cCtx.strokeStyle = 'rgba(230, 195, 110, 0.55)';
                      cCtx.lineWidth = 1;
                      cCtx.strokeRect(rx, ry, rw, rh);
                    }
                  } else {
                    const img = cCtx.createImageData(128, 128);
                    const d = img.data;
                    const sTheme = SEASON_THEMES[liveSeason];
                    const parseRgb = (hex: string): [number, number, number] => {
                      const clean = hex.replace('#', '');
                      const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
                      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
                    };
                    const baseOcean = W.player.sky
                      ? [74, 146, 204]
                      : W.player.dive
                      ? [7, 25, 48]
                      : W.player.glowdeep
                      ? [13, 8, 28]
                      : W.player.moonroad
                      ? [6, 5, 22]
                      : parseRgb(sTheme.world.surfaceBackdrop[0]);
                    const paletteCache: Record<number, [number, number, number]> = {};
                    const getSurfaceCol = (b: number): [number, number, number] => {
                      if (!paletteCache[b]) paletteCache[b] = parseRgb(getSeasonalBiomeColor(b, liveSeason));
                      return paletteCache[b];
                    };
                    const elevSample = (tx: number, ty: number): number => {
                      const cx = Math.max(0, Math.min(N - 1, tx));
                      const cy = Math.max(0, Math.min(N - 1, ty));
                      const i = cy * N + cx;
                      if (W.player.sky) return W.SB[i] > 0 ? (W.SB[i] === 4 ? 1.0 : 0.7) : 0.0;
                      if (W.player.dive) return W.B[i] > 0 ? 0.5 + (W.UD[i] > 0 ? 0.35 : 0) : 0.0;
                      if (W.player.glowdeep) {
                        const c = getGlowdeepCell(cx, cy);
                        return c === 'wall' ? 0.0 : c === 'canal' ? 0.25 : 0.72;
                      }
                      if (W.player.moonroad) {
                        const c = getMoonRoadCell(cx, cy);
                        return c === 'void' ? 0.0 : c === 'platform' ? 0.95 : 0.65;
                      }
                      const b = W.B[i];
                      if (b === 0) return 0.0;
                      return 0.45 + (b === 4 ? 0.42 : b === 6 ? 0.28 : 0.14);
                    };

                    for (let py = 0; py < 128; py++) {
                      const ty = Math.min(N - 1, Math.floor((py / 128) * N));
                      for (let px = 0; px < 128; px++) {
                        const tx = Math.min(N - 1, Math.floor((px / 128) * N));
                        const idx = ty * N + tx;
                        const o = (py * 128 + px) * 4;
                        let r = baseOcean[0];
                        let g = baseOcean[1];
                        let bCh = baseOcean[2];

                        const eL = elevSample(tx - 2, ty);
                        const eR = elevSample(tx + 2, ty);
                        const eU = elevSample(tx, ty - 2);
                        const eD = elevSample(tx, ty + 2);
                        const slope = ((eL - eR) + (eU - eD)) * 0.5;
                        const shade = 1 + Math.max(-0.28, Math.min(0.32, slope * 0.65));

                        if (W.player.sky) {
                          const sb = W.SB[idx];
                          if (sb > 0) {
                            const col = sb === 2 ? [245, 248, 255] : sb === 4 ? [242, 198, 120] : [142, 214, 152];
                            r = col[0]; g = col[1]; bCh = col[2];
                          }
                        } else if (W.player.dive) {
                          const bi = W.B[idx];
                          const ud = W.UD[idx];
                          if (ud === 5 || ud === 6 || ud === 7) { r = 104; g = 224; bCh = 212; }
                          else if (ud === 2) { r = 226; g = 104; bCh = 152; }
                          else if (ud === 1) { r = 42; g = 148; bCh = 110; }
                          else if (bi === 1) { r = 34; g = 132; bCh = 156; }
                          else if (bi >= 2) { r = 22; g = 92; bCh = 138; }
                        } else if (W.player.glowdeep) {
                          const cell = getGlowdeepCell(tx, ty);
                          if (cell === 'canal') { r = 64; g = 214; bCh = 186; }
                          else if (cell === 'roots') { r = 144; g = 112; bCh = 232; }
                          else if (cell === 'cinder') { r = 226; g = 142; bCh = 94; }
                          else if (cell === 'glowcap') { r = 96; g = 198; bCh = 144; }
                          else if (cell !== 'wall') { r = 74; g = 52; bCh = 118; }
                        } else if (W.player.moonroad) {
                          const cell = getMoonRoadCell(tx, ty);
                          if (cell === 'platform') { r = 235; g = 195; bCh = 78; }
                          else if (cell === 'silence') { r = 68; g = 74; bCh = 108; }
                          else if (cell === 'nebula') { r = 60; g = 34; bCh = 108; }
                          else if (cell !== 'void') { r = 204; g = 194; bCh = 240; }
                        } else {
                          const bi = W.B[idx];
                          if (bi > 0) {
                            const col = getSurfaceCol(bi);
                            r = col[0]; g = col[1]; bCh = col[2];
                            // Crisp coastal foam highlight where land meets open ocean
                            if (eL === 0 || eR === 0 || eU === 0 || eD === 0) {
                              r = Math.min(255, r + 28);
                              g = Math.min(255, g + 28);
                              bCh = Math.min(255, bCh + 24);
                            }
                          }
                        }

                        // Subtle radar crosshairs every 32px
                        const gridTint = (px === 64 || py === 64) ? 10 : 0;
                        d[o] = Math.max(0, Math.min(255, Math.round(r * shade) + gridTint));
                        d[o + 1] = Math.max(0, Math.min(255, Math.round(g * shade) + gridTint));
                        d[o + 2] = Math.max(0, Math.min(255, Math.round(bCh * shade) + gridTint));
                        d[o + 3] = 255;
                      }
                    }
                    cCtx.putImageData(img, 0, 0);
                  }
                }
                minimapCacheRef.current = { layer: layerKey, season: liveSeason, canvas: offCanvas };
              }

              const cachedMini = minimapCacheRef.current.canvas;
              if (cachedMini.width > 0 && cachedMini.height > 0) {
                mCtx.drawImage(cachedMini, 0, 0);
              }

              // NPC blips on current layer
              if (!W.player.house) {
              W.npcs.forEach((n) => {
                if (!isNpcOnPlayerLayer(n, W.player)) return;
                const nx = (n.x / (N * T)) * 128;
                const ny = (n.y / (N * T)) * 128;
                mCtx.fillStyle = n.tree ? '#e6c36e' : 'rgba(255, 255, 255, 0.88)';
                mCtx.beginPath();
                mCtx.arc(nx, ny, n.tree ? 2.2 : 1.5, 0, Math.PI * 2);
                mCtx.fill();
              });
              }

              // Surface portal & home blips
              if (isSurface) {
                if (W.playerHomePortal) {
                  const hx = (W.playerHomePortal.x / (N * T)) * 128;
                  const hy = (W.playerHomePortal.y / (N * T)) * 128;
                  mCtx.fillStyle = '#e6c36e';
                  mCtx.strokeStyle = '#121320';
                  mCtx.lineWidth = 1;
                  mCtx.fillRect(hx - 2.5, hy - 2.5, 5, 5);
                  mCtx.strokeRect(hx - 2.5, hy - 2.5, 5, 5);
                }
                if (W.glowdeepPortal) {
                  const gx = (W.glowdeepPortal.x / (N * T)) * 128;
                  const gy = (W.glowdeepPortal.y / (N * T)) * 128;
                  mCtx.fillStyle = W.glowdeepPortal.open ? '#64f5c1' : '#8e7fa3';
                  mCtx.fillRect(gx - 2, gy - 2, 4, 4);
                }
                if (W.moonGatePortal) {
                  const mx = (W.moonGatePortal.x / (N * T)) * 128;
                  const my = (W.moonGatePortal.y / (N * T)) * 128;
                  mCtx.fillStyle = W.moonGatePortal.open ? '#ffd23f' : '#cbd5e1';
                  mCtx.fillRect(mx - 2, my - 2, 4, 4);
                }
              }

              // Active Objective / Quest Waypoint Pin on Minimap (current layer)
              if (!W.player.house && !lullabyDoneRef.current) {
                const curLyr = getPlayerLayer(W.player);
                let wayX: number | null = null;
                let wayY: number | null = null;
                const readyQ = W.quests.find((q) => q.st === 2);
                const delivQ = W.quests.find((q) => q.k === 'd' && q.st === 1 && q.to);
                const questNpcName = readyQ ? readyQ.g : delivQ ? delivQ.to! : '';
                if (questNpcName) {
                  const qNpc = W.npcs.find((n) => n.n === questNpcName && getNpcLayer(n) === curLyr);
                  if (qNpc) {
                    wayX = qNpc.x;
                    wayY = qNpc.y;
                  }
                }
                if (wayX === null) {
                  const chNow = currentChapterRef.current;
                  const chNpcMap: Record<number, string> = {
                    1: 'Pip',
                    2: 'Captain Barnacle',
                    3: 'Bumble',
                    4: 'Tidbit',
                    5: 'Ember',
                    6: 'Madame Mizzle',
                    7: curLyr === 4 ? 'The Moon' : 'Penny and Quill',
                    8: 'Bellamy',
                    9: 'Lumi',
                    10: 'The Moon',
                    11: 'Aurelle',
                    12: 'Aurelle',
                  };
                  const targetNpcName = chNpcMap[chNow];
                  const tNpc = targetNpcName ? W.npcs.find((n) => n.n === targetNpcName && getNpcLayer(n) === curLyr) : null;
                  if (tNpc) {
                    wayX = tNpc.x;
                    wayY = tNpc.y;
                  } else if (curLyr === 0 && (chNow === 7 || chNow === 10) && W.moonGatePortal) {
                    wayX = W.moonGatePortal.x;
                    wayY = W.moonGatePortal.y;
                  } else if (curLyr === 0 && chNow === 9 && W.glowdeepPortal) {
                    wayX = W.glowdeepPortal.x;
                    wayY = W.glowdeepPortal.y;
                  }
                }
                if (wayX !== null && wayY !== null) {
                  const wx = Math.max(5, Math.min(123, (wayX / (N * T)) * 128));
                  const wy = Math.max(5, Math.min(123, (wayY / (N * T)) * 128));
                  mCtx.save();
                  mCtx.fillStyle = '#e6c36e';
                  mCtx.strokeStyle = '#121320';
                  mCtx.lineWidth = 1.4;
                  mCtx.translate(wx, wy);
                  mCtx.rotate(Math.PI / 4);
                  mCtx.fillRect(-3.2, -3.2, 6.4, 6.4);
                  mCtx.strokeRect(-3.2, -3.2, 6.4, 6.4);
                  mCtx.restore();
                }
              }

              // Sharp AAA Player Chevron
              const px = W.player.house
                ? Math.max(10, Math.min(118, 10 + ((W.player.x / T - HOUSE_ORIGIN_TX - HOUSE_MIN_X) / (HOUSE_MAX_X - HOUSE_MIN_X)) * 108))
                : Math.max(5, Math.min(123, (W.player.x / (N * T)) * 128));
              const py = W.player.house
                ? Math.max(20, Math.min(108, 20 + ((W.player.y / T - HOUSE_ORIGIN_TZ + HOUSE_HALF_D) / (HOUSE_HALF_D * 2)) * 88))
                : Math.max(5, Math.min(123, (W.player.y / (N * T)) * 128));
              const dirLen = Math.hypot(W.player.dx, W.player.dy);
              const fdx = dirLen > 0.01 ? W.player.dx / dirLen : W.player.face;
              const fdy = dirLen > 0.01 ? W.player.dy / dirLen : 0;
              mCtx.fillStyle = '#ffffff';
              mCtx.strokeStyle = '#121320';
              mCtx.lineWidth = 1.6;
              mCtx.beginPath();
              mCtx.moveTo(px + fdx * 7.2, py + fdy * 7.2);
              mCtx.lineTo(px + fdy * 4.2 - fdx * 3.4, py - fdx * 4.2 - fdy * 3.4);
              mCtx.lineTo(px - fdx * 1.4, py - fdy * 1.4);
              mCtx.lineTo(px - fdy * 4.2 - fdx * 3.4, py + fdx * 4.2 - fdy * 3.4);
              mCtx.closePath();
              mCtx.fill();
              mCtx.stroke();

              mCtx.fillStyle = '#e6c36e';
              mCtx.beginPath();
              mCtx.arc(px, py, 2.1, 0, Math.PI * 2);
              mCtx.fill();
              } finally {
                mCtx.restore();
              }
            }
          }
        }
      }

      lastLoopWorkMs = performance.now() - frameWorkStart;
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Objective summary text across all 12 Story Chapters (one clear primary action per chapter)
  const getObjectiveText = () => {
    if (lullabyDone) return '✨ The Dawn Duet echoes forever! Wander all 5 realms freely.';
    switch (currentChapter) {
      case 1:
        return 'Ch. 1: Talk to Pip right beside the Lantern Tree';
      case 2:
        return 'Ch. 2: Bring Pip’s muffin south to Captain Barnacle at Driftwood Dock';
      case 3:
        return 'Ch. 3: Travel NW to Honeycomb Village and help Bumble restore Verse 1';
      case 4:
        return 'Ch. 4: Travel SW to Tidepool Haven and help Tidbit relight the lighthouse';
      case 5:
        return 'Ch. 5: Head South to Cinder Spas and meet Ember for Verse 3';
      case 6:
        return 'Ch. 6: Travel SE to Lily Pavilion and meet Madame Mizzle (unlocks Merfolk Form!)';
      case 7:
        return 'Ch. 7: Head NE to Aurora Station and meet Penny & Quill for Verse 5';
      case 8:
        return 'Ch. 8: Climb North to Bellwood Treetops and meet Bellamy to unseal Glowdeep';
      case 9:
        return 'Ch. 9: Enter Glowdeep Portal by the Lantern Tree & cook Soup with Lumi';
      case 10:
        return 'Ch. 10: Enter Silver Moon Gate by the Lantern Tree & meet The Moon or Dusk';
      case 11:
        return 'Ch. 11: Travel East to Dawn Spire Summit and meet Aurelle';
      case 12:
        return 'Ch. 12: Sing the Dawn Duet using the Quest Tracker button or with Aurelle!';
      default:
        return 'Explore Mochi Meadows across all 5 Realms';
    }
  };

  // Detailed persistent Quest Tracker data for the HUD overlay (questRevision keeps UI reactive on in-place mutations)
  const getQuestTrackerData = (): QuestTrackerData => {
    void questRevision;
    const W = worldRef.current;
    const chInfo = STORY_CHAPTERS.find((c) => c.num === currentChapter) ?? STORY_CHAPTERS[0];
    const friendsCount = W.npcs.filter((n) => n.fr && !n.tree).length;
    const soothedCount = W.hollows.filter((h) => h.soothed).length;
    const pearlsGot = W.pearls.filter((p) => p.got).length;
    const feathersGot = W.feathers.filter((f) => f.got).length;
    const starsGot = W.stars.filter((s) => s.got).length;
    const questsDone = W.quests.filter((q) => q.st === 3).length;
    const questsTotal = Math.max(1, W.quests.length);
    const byName = (name: string) => W.npcs.find((n) => n.n === name);
    const qByTitle = (title: string) => W.quests.find((q) => q.t === title);

    // Find highest-priority active side quest (preferring the chapter's featured quest)
    const chapterQuestMap: Record<number, string> = {
      2: 'Pip’s Flying Muffins',
      3: 'The Troubled Honeycomb',
      4: 'Lighthouse Kindling',
      9: 'Soup of Remembering',
    };
    const featuredTitle = chapterQuestMap[currentChapter];
    const activeQ =
      (featuredTitle
        ? W.quests.find((q) => q.t === featuredTitle && (q.st === 1 || q.st === 2))
        : undefined) ?? W.quests.find((q) => q.st === 1 || q.st === 2);

    let activeSideQuest: QuestTrackerSideQuest | null = null;
    if (activeQ) {
      if (activeQ.k === 'd') {
        activeSideQuest = {
          title: activeQ.t,
          detail: `Deliver ${activeQ.it} → ${activeQ.to || activeQ.g}`,
          current: 1,
          target: 1,
          ready: true,
        };
      } else {
        const qNeed = activeQ.n ?? 1;
        const doneCount = Math.min(activeQ.c, qNeed);
        const isReady = activeQ.c >= qNeed || activeQ.st === 2;
        activeSideQuest = {
          title: activeQ.t,
          detail: isReady
            ? `Ready! Return to ${activeQ.g}`
            : `Collect ${activeQ.it} (${doneCount}/${qNeed}) for ${activeQ.g}`,
          current: doneCount,
          target: qNeed,
          ready: isReady,
        };
      }
    }

    if (lullabyDone) {
      return {
        chapterNum: 12,
        chapterTitle: 'Everlight Mode',
        actLabel: 'Epilogue · Dawn Restored',
        objective: 'The Dawn Duet echoes forever! Wander all 5 realms, finish friendships & side quests.',
        locationHint: 'All 5 Realms Open',
        progressCurrent: questsDone,
        progressTarget: questsTotal,
        progressUnit: 'Quests',
        everlightMode: true,
        activeSideQuest,
      };
    }

    let objective = chInfo.goal;
    let locationHint = 'Mochi Meadows';
    let progressCurrent = 0;
    let progressTarget = 1;
    let progressUnit = 'Step';

    const activeGuide = evaluateChapterGuide(chInfo.num, {
      npcs: W.npcs,
      towns: W.towns,
      quests: W.quests,
      questItems: W.questItems,
      hollows: W.hollows,
      rings: W.rings,
      stars: W.stars,
      pearls: W.pearls,
      feathers: W.feathers,
      glowSpores: W.glowSpores,
      moonNotes: W.moonNotes,
      glowdeepPortal: W.glowdeepPortal,
      moonGatePortal: W.moonGatePortal,
      visitedGlowdeep,
      visitedMoonRoad,
      playerMoonroad: Boolean(W.player.moonroad),
      lullabyDone,
      currentChapter,
    });
    const currentStepIdx = activeGuide.activeStep
      ? Math.max(1, activeGuide.steps.findIndex((s) => s.id === activeGuide.activeStep?.id) + 1)
      : activeGuide.totalCount;

    switch (currentChapter) {
      case 1: {
        const pip = byName('Pip');
        const pq = qByTitle('Pip’s Flying Muffins');
        const spokePip = Boolean(
          pip?.met || pip?.h.some(Boolean) || pip?.fr || (pq && pq.st >= 1)
        );
        objective = 'Talk to Pip right beside the Lantern Tree to begin your journey.';
        locationHint = 'Lantern Tree Clearing';
        progressCurrent = spokePip ? 1 : 0;
        progressTarget = 1;
        progressUnit = 'Step';
        break;
      }
      case 2: {
        const pq = qByTitle('Pip’s Flying Muffins');
        objective =
          pq?.st === 1
            ? 'Bring Pip’s Warm Cloud Muffin south to Captain Barnacle at Driftwood Dock.'
            : 'Talk to Pip for her muffin, then meet Captain Barnacle at Driftwood Dock.';
        locationHint = pq?.st === 1 ? 'Driftwood Dock (South)' : 'Lantern Tree → Driftwood Dock';
        progressCurrent = activeGuide.completedCount;
        progressTarget = activeGuide.totalCount;
        progressUnit = 'Steps';
        break;
      }
      case 3: {
        const bq = qByTitle('The Troubled Honeycomb');
        const bNeed = bq?.n ?? 4;
        locationHint = 'Honeycomb Village (NW)';
        progressTarget = bNeed;
        progressUnit = 'Nectar';
        if (bq && bq.st === 1) {
          progressCurrent = Math.min(bq.c, progressTarget);
          objective =
            bq.c >= bNeed
              ? 'Return to Bumble in Honeycomb Village to restore Verse 1: Wake!'
              : `Gather Wildflower Nectar (${bq.c}/${bNeed}) for Bumble in Honeycomb Village.`;
        } else {
          progressCurrent = Math.min(bNeed, Math.floor(starsGot / 4));
          objective = activeGuide.activeStep?.detail || 'Travel NW to Honeycomb Village and speak with Bumble.';
        }
        break;
      }
      case 4: {
        const tq = qByTitle('Lighthouse Kindling');
        locationHint = 'Tidepool Haven (SW)';
        if (tq && tq.st === 1) {
          const tNeed = tq.n ?? 3;
          progressTarget = tNeed;
          progressCurrent = Math.min(tq.c, tNeed);
          progressUnit = 'Shards';
          objective =
            tq.c >= tNeed
              ? 'Return to Tidbit at Tidepool Haven to relight the lighthouse!'
              : `Gather ${tNeed} Star Shards (${tq.c}/${tNeed}) along Tidepool Atoll for Tidbit.`;
        } else {
          progressTarget = activeGuide.totalCount;
          progressCurrent = activeGuide.completedCount;
          progressUnit = 'Steps';
          objective = activeGuide.activeStep?.detail || 'Travel SW to Tidepool Haven and speak with Tidbit.';
        }
        break;
      }
      case 5: {
        objective = activeGuide.activeStep?.detail || 'Head South to Cinder Spas and meet Ember for Verse 3.';
        locationHint = 'Cinder Spas (South)';
        progressCurrent = activeGuide.completedCount;
        progressTarget = activeGuide.totalCount;
        progressUnit = 'Steps';
        break;
      }
      case 6: {
        objective = activeGuide.activeStep?.detail || 'Travel SE to Lily Pavilion and meet Madame Mizzle to unlock Merfolk Form!';
        locationHint = 'Lily Pavilion (SE · Merfolk Unlock)';
        progressCurrent = activeGuide.completedCount;
        progressTarget = activeGuide.totalCount;
        progressUnit = 'Steps';
        break;
      }
      case 7: {
        objective = activeGuide.activeStep?.detail || 'Travel NE to Aurora Station and meet Penny & Quill for Verse 5.';
        locationHint = 'Aurora Station (NE)';
        progressCurrent = activeGuide.completedCount;
        progressTarget = activeGuide.totalCount;
        progressUnit = 'Steps';
        break;
      }
      case 8: {
        objective = activeGuide.activeStep?.detail || 'Head North to Bellwood Treetops and meet Bellamy to unseal Glowdeep.';
        locationHint = 'Bellwood Treetops (North)';
        progressCurrent = activeGuide.completedCount;
        progressTarget = activeGuide.totalCount;
        progressUnit = 'Steps';
        break;
      }
      case 9: {
        const lq = qByTitle('Soup of Remembering');
        const lNeed = lq?.n ?? 5;
        const sporesGot = W.glowSpores.filter((s) => s.got).length;
        locationHint = 'Glowdeep Portal (Lantern Tree)';
        progressTarget = lNeed;
        progressUnit = 'Spores';
        progressCurrent = Math.min(lNeed, Math.max(lq?.c ?? 0, sporesGot));
        if (lq && lq.st === 1) {
          objective =
            lq.c >= lNeed
              ? 'Return to Lumi in Glowdeep to brew the Soup of Remembering!'
              : `Collect Glowcap Spores (${lq.c}/${lNeed}) inside Glowdeep for Lumi.`;
        } else {
          objective = activeGuide.activeStep?.detail || 'Enter Glowdeep Portal by the Lantern Tree & meet Lumi.';
        }
        break;
      }
      case 10: {
        objective = activeGuide.activeStep?.detail || 'Step through the Silver Moon Gate & visit The Moon or Dusk.';
        locationHint = 'Silver Moon Gate (Lantern Tree)';
        progressCurrent = activeGuide.completedCount;
        progressTarget = activeGuide.totalCount;
        progressUnit = 'Steps';
        break;
      }
      case 11: {
        objective = activeGuide.activeStep?.detail || 'Travel East to Dawn Spire Summit & meet Aurelle.';
        locationHint = 'Dawn Spire Summit (East)';
        progressCurrent = activeGuide.completedCount;
        progressTarget = activeGuide.totalCount;
        progressUnit = 'Steps';
        break;
      }
      case 12:
        objective = 'Press "Sing the Dawn Duet" below or speak with Aurelle, Wick, or the Lantern Tree!';
        locationHint = 'Dawn Spire Summit';
        progressCurrent = 1;
        progressTarget = 2;
        progressUnit = 'Finale';
        break;
      default:
        objective = chInfo.goal;
        locationHint = 'Mochi Meadows';
        progressCurrent = questsDone;
        progressTarget = questsTotal;
        progressUnit = 'Quests';
        break;
    }

    return {
      chapterNum: chInfo.num,
      chapterTitle: chInfo.title,
      actLabel: chInfo.act,
      objective,
      locationHint,
      progressCurrent,
      progressTarget,
      progressUnit,
      everlightMode: false,
      activeSideQuest,
      stepIndex: currentStepIdx,
      stepTotal: activeGuide.totalCount,
      targetNpc: activeGuide.primaryNpc,
      openWorldNote: activeGuide.openWorldNote,
    };
  };

  const handleTrackQuestTarget = useCallback(
    (target: WayfinderPinTarget | null) => {
      setPinnedQuestTarget(target);
      pinnedQuestTargetRef.current = target;
      hudSyncRef.current.wayfinderSig = '';
      if (!target) {
        showToast(
          storyFocusOnRef.current
            ? 'Compass returned to Guided Story tracking.'
            : 'Compass returned to Free Roam tracking.'
        );
        return;
      }
      const curLyr = getPlayerLayer(worldRef.current.player);
      if (target.layer !== curLyr) {
        showToast(`Pinned ${target.label} · Travel to ${target.realmName} for direct beacon!`);
      } else {
        showToast(`Compass tracking: ${target.label}`);
      }
    },
    [showToast]
  );

  const handleToggleStoryFocus = useCallback(() => {
    setStoryFocusOn((prev) => {
      const next = !prev;
      storyFocusOnRef.current = next;
      try {
        localStorage.setItem('mochi_meadows_story_guide_v1', next ? '1' : '0');
      } catch {}
      if (next) {
        setPinnedQuestTarget(null);
        pinnedQuestTargetRef.current = null;
      }
      hudSyncRef.current.wayfinderSig = '';
      showToast(
        next
          ? '🧭 Guided Story Mode on — compass leads to your next chapter beat.'
          : '🌿 Free Roam compass on — explore at your own pace anytime.'
      );
      return next;
    });
  }, [showToast]);

  const handleTrackStoryChapter = useCallback(
    (chapterNum: number) => {
      const W = worldRef.current;
      const curLyr = getPlayerLayer(W.player);
      const target = resolveStoryCompassTarget(
        chapterNum,
        {
          npcs: W.npcs,
          towns: W.towns,
          quests: W.quests,
          questItems: W.questItems,
          hollows: W.hollows,
          rings: W.rings,
          stars: W.stars,
          pearls: W.pearls,
          feathers: W.feathers,
          glowSpores: W.glowSpores,
          moonNotes: W.moonNotes,
          glowdeepPortal: W.glowdeepPortal,
          moonGatePortal: W.moonGatePortal,
          visitedGlowdeep: visitedGlowdeepRef.current,
          visitedMoonRoad: visitedMoonRoadRef.current,
          playerMoonroad: Boolean(W.player.moonroad),
          lullabyDone: lullabyDoneRef.current,
          currentChapter: currentChapterRef.current,
        },
        curLyr,
        W.player.x,
        W.player.y
      );
      if (!target) {
        showToast('No active target found for this chapter.');
        return;
      }
      // If tracking the current active chapter, enable Guided Story Mode & clear manual pin
      if (chapterNum === currentChapterRef.current && !lullabyDoneRef.current) {
        setStoryFocusOn(true);
        storyFocusOnRef.current = true;
        try {
          localStorage.setItem('mochi_meadows_story_guide_v1', '1');
        } catch {}
        setPinnedQuestTarget(null);
        pinnedQuestTargetRef.current = null;
        hudSyncRef.current.wayfinderSig = '';
        showToast(`🧭 Guiding to Ch. ${chapterNum}: ${target.label}`);
      } else {
        handleTrackQuestTarget({
          id: target.id,
          label: target.label,
          icon: target.icon,
          x: target.x,
          y: target.y,
          layer: target.layer,
          realmName: target.realmName,
          npcName: target.npcName,
          color: target.color,
        });
      }
      setActiveModal('none');
    },
    [handleTrackQuestTarget, showToast]
  );

  const storyChapterGuides = useMemo<Record<number, EvaluatedChapterGuide>>(() => {
    void questRevision;
    void currentChapter;
    void lullabyDone;
    void visitedGlowdeep;
    void visitedMoonRoad;
    const W = worldRef.current;
    const snap = {
      npcs: W.npcs,
      towns: W.towns,
      quests: W.quests,
      questItems: W.questItems,
      hollows: W.hollows,
      rings: W.rings,
      stars: W.stars,
      pearls: W.pearls,
      feathers: W.feathers,
      glowSpores: W.glowSpores,
      moonNotes: W.moonNotes,
      glowdeepPortal: W.glowdeepPortal,
      moonGatePortal: W.moonGatePortal,
      visitedGlowdeep,
      visitedMoonRoad,
      playerMoonroad: Boolean(W.player.moonroad),
      lullabyDone,
      currentChapter,
    };
    const out: Record<number, EvaluatedChapterGuide> = {};
    for (const ch of STORY_GUIDE_CHAPTERS) {
      out[ch.num] = evaluateChapterGuide(ch.num, snap);
    }
    return out;
  }, [questRevision, currentChapter, lullabyDone, visitedGlowdeep, visitedMoonRoad]);

  const characterQuestLogData = useMemo<{
    humanStorylines: HumanStorylineEntry[];
    cooperativeTasks: CooperativeTaskEntry[];
  }>(() => {
    void questRevision;
    void currentChapter;
    void gameState;
    const W = worldRef.current;
    const curLayer = getPlayerLayer(W.player);
    const px = W.player.x;
    const py = W.player.y;
    const layerLabel = (lyr: number) =>
      lyr === 2
        ? 'Cloudspire'
        : lyr === 3
        ? 'Glowdeep'
        : lyr === 4
        ? 'Moon Road'
        : lyr === 1
        ? 'Tidepool Reef'
        : 'Surface Isles';

    const humanNpcs = W.npcs.filter((n) => isHumanSpecies(n.sp) && !n.tree);
    const humanByTown = new Map<string, string>();
    for (const hn of humanNpcs) {
      if (hn.at && !humanByTown.has(hn.at)) {
        humanByTown.set(hn.at, hn.n);
      }
    }

    const humanStorylines: HumanStorylineEntry[] = humanNpcs
      .map((n) => {
        const lyr = getNpcLayer(n);
        const sameLayer = lyr === curLayer;
        const distM = Math.max(1, Math.round(Math.hypot(n.x - px, n.y - py) / 14));
        const topicsTotal = Math.max(1, n.t.length);
        const topicsHeard = n.h.reduce((sum, v) => sum + (v ? 1 : 0), 0);
        const met = Boolean(n.met);
        const isFriend = Boolean(n.fr);
        const realm = n.island || layerLabel(lyr);
        const town = n.at || realm;
        const nextTopicTitle = n.t.find((_, idx) => !n.h[idx])?.[0];
        const storyBeat = isFriend
          ? n.qp?.[0] || n.e || n.r
          : met && nextTopicTitle
          ? `Ask: "${nextTopicTitle}" (${n.r})`
          : met
          ? n.qp?.[0] || n.r
          : `${n.r.charAt(0).toUpperCase() + n.r.slice(1)} — meet in ${town}`;

        return {
          id: `npc-${n.n}`,
          name: n.n,
          genderLabel: (n.sp === 'human_f' ? 'Female' : 'Male') as 'Male' | 'Female',
          role: n.r,
          town,
          realm,
          layer: lyr,
          met,
          isFriend,
          topicsHeard: Math.min(topicsTotal, topicsHeard),
          topicsTotal,
          storyBeat,
          distanceM: distM,
          sameLayer,
          x: n.x,
          y: n.y,
          color: n.sp === 'human_f' ? '#ff9ebb' : '#7dc5ff',
        };
      })
      .sort((a, b) => {
        if (a.isFriend !== b.isFriend) return a.isFriend ? 1 : -1;
        if (a.sameLayer !== b.sameLayer) return a.sameLayer ? -1 : 1;
        const aStarted = a.met && a.topicsHeard > 0 ? 0 : 1;
        const bStarted = b.met && b.topicsHeard > 0 ? 0 : 1;
        if (aStarted !== bStarted) return aStarted - bStarted;
        return a.distanceM - b.distanceM;
      });

    const starsGot = W.stars.filter((s) => s.got).length;
    const pearlsGot = W.pearls.filter((p) => p.got).length;
    const feathersGot = W.feathers.filter((f) => f.got).length;
    const friendsCount = W.npcs.filter((n) => n.fr).length;
    const fishCaughtCount = Object.values(fishLog).reduce((sum, count) => sum + count, 0);

    const questTasks: CooperativeTaskEntry[] = W.quests.map((q) => {
      const giverNpc = W.npcs.find((n) => n.n === q.g);
      const targetNpc = q.to ? W.npcs.find((n) => n.n === q.to) : undefined;
      const focusNpc = q.st === 1 && q.k === 'd' && targetNpc ? targetNpc : giverNpc;
      const lyr = focusNpc ? getNpcLayer(focusNpc) : q.w;
      const completed = q.st === 3;
      const targetCount = q.k === 'd' ? 1 : Math.max(1, q.n ?? 1);
      const currentCount =
        completed || q.st === 2
          ? targetCount
          : q.k === 'd'
          ? q.st === 1
            ? 1
            : 0
          : Math.min(targetCount, q.c);
      const ready = !completed && (q.st === 2 || (q.st === 1 && (q.k === 'd' || q.c >= targetCount)));
      const description = completed
        ? q.l
        : q.st === 0
        ? `Talk to ${q.g} in ${giverNpc?.at || layerLabel(q.w)} to begin.`
        : q.k === 'd'
        ? q.st === 2
          ? `Return to ${q.g} to finish delivery.`
          : `Deliver ${q.it} to ${q.to || q.g}.`
        : ready
        ? `Ready! Return to ${q.g} with ${q.it}.`
        : `Gather ${q.it} (${currentCount}/${targetCount}) with ${q.g}.`;

      return {
        id: `quest-${q.t}`,
        kind: 'quest',
        title: q.t,
        partnerName: q.to ? `${q.g} → ${q.to}` : q.g,
        townOrRealm: focusNpc?.at || giverNpc?.island || layerLabel(lyr),
        description,
        current: currentCount,
        target: targetCount,
        unitLabel: q.k === 'd' ? 'Step' : q.it,
        ready,
        completed,
        rewardText: '+25 Coins',
        layer: lyr,
        sameLayer: lyr === curLayer,
        x: focusNpc?.x,
        y: focusNpc?.y,
      };
    });

    const reqTasks: CooperativeTaskEntry[] = TOWN_COMMUNITY_REQUESTS.map((req) => {
      const completed = completedTownRequests.includes(req.id);
      const townObj = W.towns.find((t) => t.n === req.townName);
      const lyr = townObj?.w ?? 0;
      const current =
        req.requirementKind === 'coins_donate'
          ? coins
          : req.requirementKind === 'stars'
          ? starsGot
          : req.requirementKind === 'pearls'
          ? pearlsGot
          : req.requirementKind === 'feathers'
          ? feathersGot
          : req.requirementKind === 'friends'
          ? friendsCount
          : fishCaughtCount;
      const unitLabel =
        req.requirementKind === 'coins_donate'
          ? 'Coins'
          : req.requirementKind === 'stars'
          ? 'Stars'
          : req.requirementKind === 'pearls'
          ? 'Pearls'
          : req.requirementKind === 'feathers'
          ? 'Feathers'
          : req.requirementKind === 'friends'
          ? 'Friends'
          : 'Fish';
      const ready = !completed && current >= req.targetCount;
      const humanPartner = humanByTown.get(req.townName);
      const partnerName =
        humanPartner && !req.requester.includes(humanPartner)
          ? `${humanPartner} & ${req.requester}`
          : req.requester;

      return {
        id: `coop-${req.id}`,
        kind: 'town_request',
        title: req.title,
        partnerName,
        townOrRealm: req.townName,
        description: ready
          ? `Ready to fulfill at ${req.townName} Noticeboard!`
          : req.desc,
        current: completed ? req.targetCount : current,
        target: req.targetCount,
        unitLabel,
        ready,
        completed,
        rewardText: `+${req.rewardCoins} Coins`,
        layer: lyr,
        sameLayer: lyr === curLayer,
        x: townObj ? townObj.x * T + T / 2 : undefined,
        y: townObj ? townObj.y * T + T / 2 : undefined,
      };
    });

    const cooperativeTasks = [...questTasks, ...reqTasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.ready !== b.ready) return a.ready ? -1 : 1;
      const aActiveQuest = a.kind === 'quest' && a.current > 0 ? 0 : 1;
      const bActiveQuest = b.kind === 'quest' && b.current > 0 ? 0 : 1;
      if (aActiveQuest !== bActiveQuest) return aActiveQuest - bActiveQuest;
      if (a.sameLayer !== b.sameLayer) return a.sameLayer ? -1 : 1;
      const aPct = a.current / Math.max(1, a.target);
      const bPct = b.current / Math.max(1, b.target);
      return bPct - aPct;
    });

    return { humanStorylines, cooperativeTasks };
  }, [questRevision, currentChapter, coins, completedTownRequests, fishLog, playerPos, gameState]);

  const nearbyPortal = gameState === 'playing' ? getNearbyPortal() : null;
  const is3DActive = webglReady;
  is3DActiveRef.current = is3DActive;
  const activeCamPresetLabel = CAMERA_PRESET_LABELS[settings.camPreset ?? 0] ?? 'Adventure 3rd';
  const is3DOccluded =
    activeCutscene !== null ||
    gameState === 'creating' ||
    (gameState !== 'playing' && activeModal !== 'none') ||
    (gameState === 'playing' &&
      activeModal !== 'none' &&
      activeModal !== 'dialog' &&
      activeModal !== 'fishing' &&
      !(activeModal === 'cottage' && playerPos.house));

  const handleBuyShopItem = useCallback(
    (itemId: string, cost: number) => {
      const shopDef = SHOP_ITEMS.find((s) => s.id === itemId);
      const W = worldRef.current;
      setCoins((c) => Math.max(0, c - cost));
      audio.chime();
      if (shopDef?.consumable) {
        if (itemId === 'tonic') {
          W.player.mp = 100;
          showToast('Drank Mana Tonic! Magic restored ✨');
        } else if (itemId === 'snack' || itemId === 'cairn_biscuit') {
          W.player.st = 100;
          W.player.o2 = 100;
          if (itemId === 'cairn_biscuit') {
            W.marketSpeedTimer = Math.max(W.marketSpeedTimer, 35);
            showToast('Ate Highland Cairn Biscuit! Full Stamina & +15% Speed for 35s 🥨');
          } else {
            showToast('Ate Stamina Snack! Energy & Air full 🥐');
          }
        } else if (itemId === 'willow_muffin') {
          W.player.st = 100;
          W.marketSpeedTimer = Math.max(W.marketSpeedTimer, 35);
          showToast('Sun-Berry Cloud Loaf! Full Stamina & +15% Speed for 35s 🧁');
        } else if (itemId === 'moss_tartlet') {
          W.player.mp = 100;
          W.marketWarmthTimer = Math.max(W.marketWarmthTimer, 40);
          showToast('Glow-Herb Tartlet! Magic full & soothing warmth for 40s 🌿');
        } else if (itemId === 'oasis_datecake') {
          W.player.st = 100;
          W.player.mp = 100;
          W.marketSpeedTimer = Math.max(W.marketSpeedTimer, 45);
          showToast('Cardamom Date Halva! Full Energy & Brisk Stride for 45s 🏜️');
        } else if (itemId === 'frost_crisp') {
          W.player.mp = 100;
          W.marketWarmthTimer = Math.max(W.marketWarmthTimer, 45);
          showToast('Pine-Berry Crisp! Magic full & Chill Immunity for 45s ❄️');
        } else if (itemId === 'honey_tart' || itemId === 'maple_wagashi' || itemId === 'cloud_souffle') {
          W.player.st = 100;
          W.player.mp = 100;
          const dur = itemId === 'cloud_souffle' ? 50 : 45;
          W.marketSpeedTimer = Math.max(W.marketSpeedTimer, dur);
          showToast(`${shopDef.name}! Full Energy & Swift Wind for ${dur}s ${shopDef.icon}`);
        } else if (itemId === 'tide_chowder' || itemId === 'coral_jelly') {
          W.player.st = 100;
          W.player.o2 = 100;
          const dur = itemId === 'coral_jelly' ? 65 : 60;
          W.marketDiveTimer = Math.max(W.marketDiveTimer, dur);
          showToast(`${shopDef.name}! Deep Tide Breath & Grace for ${dur}s ${shopDef.icon}`);
        } else if (itemId === 'cinder_cocoa') {
          W.player.st = 100;
          W.player.mp = 100;
          W.marketWarmthTimer = Math.max(W.marketWarmthTimer, 45);
          showToast('Cinder Spice Cocoa! Frost immunity & warmth for 45s ☕');
        } else if (itemId === 'lily_broth' || itemId === 'starfall_drop' || itemId === 'starlight_tea') {
          W.player.mp = 100;
          W.player.st = 100;
          const dur = itemId === 'starlight_tea' ? 60 : itemId === 'starfall_drop' ? 55 : 45;
          W.marketLuckTimer = Math.max(W.marketLuckTimer, dur);
          showToast(`${shopDef.name}! Golden Coin Charm for ${dur}s ${shopDef.icon}`);
        }
        setMana(Math.round(W.player.mp));
        setStamina(Math.round(W.player.st));
        setAir(Math.round(W.player.o2));
        spawnWorldPopup(W.player.x, W.player.y - 18, `${shopDef.icon} ${shopDef.name}!`, '#ffe89e');
      } else {
        setUpgrades((prev) => ({ ...prev, [itemId]: 1 }));
        if (shopDef?.category === 'boat') {
          showToast(`Fitted ${shopDef.icon} ${shopDef.name} to Puddle II! ⛵`);
        } else {
          showToast(`Unlocked ${shopDef?.name || 'upgrade'}! ✨`);
        }
      }
    },
    [audio, showToast, spawnWorldPopup]
  );

  return (
    <div
      className="fixed inset-0 w-full h-[var(--vvh,100dvh)] overflow-hidden select-none bg-[#181028]"
      onWheel={(e) => {
        if (!is3DActive || gameState !== 'playing' || (activeModal !== 'none' && activeModal !== 'fishing') || activeCutscene) return;
        if (activeHouseInspectRef.current && renderer3DRef.current) {
          renderer3DRef.current.zoomHouseInspect(Math.sign(e.deltaY) * 0.22);
          return;
        }
        const delta = Math.sign(e.deltaY) * 0.08;
        camera3DStateRef.current.zoom = Math.max(0.65, Math.min(1.55, camera3DStateRef.current.zoom + delta));
      }}
    >
      {/* 3D WebGL Storybook Diorama Layer */}
      <div
        ref={threeMountRef}
        aria-hidden="true"
        className={`fixed inset-0 w-full h-[var(--vvh,100dvh)] z-0 pointer-events-none ${is3DActive && !is3DOccluded ? 'opacity-100 visible' : 'opacity-0 invisible'}`}
      />

      {/* Transparent 2D HUD projection overlay above 3D world canvas */}
      <canvas
        ref={canvasRef}
        onContextMenu={(e) => {
          if (is3DActive) e.preventDefault();
        }}
        onMouseDown={(e) => {
          if (!is3DActive || gameState !== 'playing' || (activeModal !== 'none' && activeModal !== 'fishing') || activeCutscene) return;
          if (e.button === 0 || e.button === 1 || e.button === 2) {
            const cam = camera3DStateRef.current;
            cam.pointerDown = true;
            cam.dragging =
              activeModal === 'fishing' || e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey);
            cam.startX = e.clientX;
            cam.startY = e.clientY;
            cam.lastX = e.clientX;
            cam.lastY = e.clientY;
            cam.didDrag = false;
          }
        }}
        onMouseMove={(e) => {
          const cam = camera3DStateRef.current;
          if (!cam.pointerDown) return;
          const dx = e.clientX - cam.lastX;
          const dy = e.clientY - cam.lastY;
          cam.lastX = e.clientX;
          cam.lastY = e.clientY;
          if (!cam.dragging && Math.hypot(e.clientX - cam.startX, e.clientY - cam.startY) > 5) {
            cam.dragging = true;
          }
          if (!cam.dragging) return;
          cam.didDrag = true;
          if (activeHouseInspectRef.current && renderer3DRef.current) {
            renderer3DRef.current.nudgeHouseInspectOrbit(-dx * 0.009, dy * 0.007);
            return;
          }
          cam.yaw -= dx * 0.008;
          cam.pitch = Math.max(-0.38, Math.min(0.72, cam.pitch - dy * 0.0055));
          cam.lastManualYawMs = performance.now();
        }}
        onMouseUp={() => {
          camera3DStateRef.current.pointerDown = false;
          camera3DStateRef.current.dragging = false;
        }}
        onMouseLeave={() => {
          camera3DStateRef.current.pointerDown = false;
          camera3DStateRef.current.dragging = false;
        }}
        onTouchStart={(e) => {
          if (gameState !== 'playing' || (activeModal !== 'none' && activeModal !== 'fishing') || activeCutscene) return;
          const cam = camera3DStateRef.current;
          // Use e.targetTouches (touches on the canvas itself) so Finger 1 on the joystick
          // never blocks Finger 2 from rotating/zooming the 3D camera on the canvas.
          if (e.targetTouches.length === 1) {
            const t0 = e.targetTouches[0];
            cam.touchId = t0.identifier;
            cam.touchDownTime = performance.now();
            cam.pointerDown = true;
            cam.dragging = false;
            cam.startX = t0.clientX;
            cam.startY = t0.clientY;
            cam.lastX = t0.clientX;
            cam.lastY = t0.clientY;
            cam.didDrag = false;
            cam.pinchStartDist = 0;
          } else if (e.targetTouches.length >= 2) {
            const t0 = e.targetTouches[0];
            const t1 = e.targetTouches[1];
            cam.pinchStartDist = Math.max(12, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
            cam.pinchStartZoom = cam.zoom;
            cam.pointerDown = false;
            cam.dragging = false;
            cam.touchId = null;
            cam.didDrag = true;
          }
        }}
        onTouchMove={(e) => {
          const cam = camera3DStateRef.current;
          if (e.targetTouches.length >= 2 && cam.pinchStartDist > 0) {
            const t0 = e.targetTouches[0];
            const t1 = e.targetTouches[1];
            const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
            cam.zoom = Math.max(0.65, Math.min(1.55, cam.pinchStartZoom * (dist / cam.pinchStartDist)));
            cam.didDrag = true;
            return;
          }
          if (!cam.pointerDown || cam.touchId === null) return;
          let tMatch: React.Touch | null = null;
          for (let i = 0; i < e.targetTouches.length; i++) {
            if (e.targetTouches[i].identifier === cam.touchId) {
              tMatch = e.targetTouches[i];
              break;
            }
          }
          if (!tMatch) return;
          const dx = tMatch.clientX - cam.lastX;
          const dy = tMatch.clientY - cam.lastY;
          cam.lastX = tMatch.clientX;
          cam.lastY = tMatch.clientY;
          if (!cam.dragging && Math.hypot(tMatch.clientX - cam.startX, tMatch.clientY - cam.startY) > 6) {
            cam.dragging = true;
          }
          if (!cam.dragging) return;
          cam.didDrag = true;
          if (activeHouseInspectRef.current && renderer3DRef.current) {
            renderer3DRef.current.nudgeHouseInspectOrbit(-dx * 0.01, dy * 0.0075);
            return;
          }
          cam.yaw -= dx * 0.009;
          cam.pitch = Math.max(-0.38, Math.min(0.72, cam.pitch - dy * 0.006));
          cam.lastManualYawMs = performance.now();
        }}
        onTouchEnd={(e) => {
          const cam = camera3DStateRef.current;
          if (e.targetTouches.length >= 2) {
            const t0 = e.targetTouches[0];
            const t1 = e.targetTouches[1];
            cam.pinchStartDist = Math.max(12, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
            cam.pinchStartZoom = cam.zoom;
            return;
          }
          cam.pinchStartDist = 0;
          if (e.targetTouches.length === 1) {
            const rem = e.targetTouches[0];
            cam.touchId = rem.identifier;
            cam.pointerDown = true;
            cam.dragging = false;
            cam.startX = rem.clientX;
            cam.startY = rem.clientY;
            cam.lastX = rem.clientX;
            cam.lastY = rem.clientY;
            return;
          }
          const wasCleanTap = !cam.didDrag && !cam.dragging && e.changedTouches.length === 1;
          const tapAge = performance.now() - cam.touchDownTime;
          const endedTouch = wasCleanTap ? e.changedTouches[0] : null;
          cam.pointerDown = false;
          cam.dragging = false;
          cam.touchId = null;
          cam.didDrag = false;

          // Instant 0ms tap-to-move on clean single-finger canvas tap (eliminates 300ms mobile ghost-click lag)
          if (endedTouch) {
            suppressClickUntilRef.current = performance.now() + 650;
            const sinceJoystick = performance.now() - lastJoystickEndMsRef.current;
            if (
              tapAge < 260 &&
              sinceJoystick > 160 &&
              !worldRef.current.touchJoystick.active &&
              gameState === 'playing' &&
              activeModal === 'none' &&
              !activeCutscene
            ) {
              const canvas = canvasRef.current;
              if (canvas) {
                const rect = canvas.getBoundingClientRect();
                const W = worldRef.current;
                if (is3DActive && renderer3DRef.current) {
                  const layerName3D: 'surface' | 'sky' | 'dive' | 'glowdeep' | 'moonroad' | 'house' = W.player.house
                    ? 'house'
                    : W.player.sky
                    ? 'sky'
                    : W.player.dive
                    ? 'dive'
                    : W.player.glowdeep
                    ? 'glowdeep'
                    : W.player.moonroad
                    ? 'moonroad'
                    : 'surface';
                  if (W.player.house) {
                    const hitObj = renderer3DRef.current.raycastHouseInteractable(
                      endedTouch.clientX,
                      endedTouch.clientY,
                      rect
                    );
                    if (hitObj?.carryId) {
                      pickUpHouseCarryItem(hitObj.carryId);
                      return;
                    }
                    if (hitObj?.inspectId) {
                      openHouseInspect(hitObj.inspectId);
                      return;
                    }
                    if (hitObj?.decoId) {
                      handleHouseDecoClick(hitObj.decoId);
                      return;
                    }
                    if (hitObj?.action) {
                      const targetItem = HOUSE_INTERACTABLES.find((x) => x.id === hitObj.action);
                      if (targetItem) {
                        const tx = (HOUSE_ORIGIN_TX + targetItem.localX) * T;
                        const ty = (HOUSE_ORIGIN_TZ + targetItem.localZ) * T;
                        const itemFloorY = targetItem.floorY ?? 0;
                        const sameFloor = Math.abs(itemFloorY - (W.player.houseFloorY || 0)) < 1.25;
                        if (
                          W.player.housePose?.spotId === targetItem.id ||
                          (sameFloor && Math.hypot(W.player.x - tx, W.player.y - ty) <= targetItem.radius * T * 1.15)
                        ) {
                          handleHouseAction(targetItem.id);
                        } else {
                          if (W.player.housePose) standUpFromHousePose(true);
                          pendingHouseTargetRef.current = {
                            action: targetItem.id,
                            x: tx,
                            y: ty,
                            radius: targetItem.radius,
                            floorY: itemFloorY,
                          };
                          setHouseAutoRoute(tx, ty, itemFloorY);
                        }
                        return;
                      }
                    }
                  }
                  if (W.player.house) {
                    const hitWalk = { x: W.player.x, y: W.player.y, floorY: W.player.houseFloorY || 0 };
                    if (
                      renderer3DRef.current.raycastHouseWalkPoint(
                        endedTouch.clientX,
                        endedTouch.clientY,
                        rect,
                        W.player.houseFloorY || 0,
                        hitWalk
                      )
                    ) {
                      if (W.player.housePose) standUpFromHousePose(true);
                      pendingHouseTargetRef.current = null;
                      setHouseAutoRoute(hitWalk.x, hitWalk.y, hitWalk.floorY);
                    }
                  } else {
                    const planeY = getTerrainHeight3D(W.player.x / T, W.player.y / T, layerName3D, W.B, W.SB, W.iceMap, W.lilyMap);
                    const hit = { x: W.player.x, y: W.player.y };
                    if (renderer3DRef.current.raycastGroundPoint(endedTouch.clientX, endedTouch.clientY, rect, planeY, hit)) {
                      if (W.player.outdoorPose) standUpFromOutdoorPose(true);
                      pendingHouseTargetRef.current = null;
                      W.player.moveTarget = hit;
                    }
                  }
                } else {
                  const z = device.viewScale || 1;
                  const wx = (W.camera.initialized ? W.camera.x : W.player.x) + (endedTouch.clientX - rect.left - rect.width / 2) / z;
                  const wy = (W.camera.initialized ? W.camera.y : W.player.y) + (endedTouch.clientY - rect.top - rect.height / 2) / z;
                  if (W.player.house && W.player.housePose) standUpFromHousePose(true);
                  else if (!W.player.house && W.player.outdoorPose) standUpFromOutdoorPose(true);
                  W.player.moveTarget = {
                    x: Math.max(T * 1.5, Math.min((N - 1.5) * T, wx)),
                    y: Math.max(T * 1.5, Math.min((N - 1.5) * T, wy)),
                  };
                }
              }
            }
          }
        }}
        onTouchCancel={(e) => {
          const cam = camera3DStateRef.current;
          cam.pinchStartDist = 0;
          if (e.targetTouches.length === 0) {
            cam.pointerDown = false;
            cam.dragging = false;
            cam.touchId = null;
            cam.didDrag = false;
          }
        }}
        onClick={(e) => {
          if (performance.now() < suppressClickUntilRef.current) {
            return;
          }
          if (camera3DStateRef.current.didDrag) {
            camera3DStateRef.current.didDrag = false;
            return;
          }
          if (worldRef.current.touchJoystick.active || performance.now() - lastJoystickEndMsRef.current < 180) {
            return;
          }
          if (gameState !== 'playing' || activeModal !== 'none' || activeCutscene) return;
          const canvas = canvasRef.current;
          if (!canvas) return;
          const rect = canvas.getBoundingClientRect();
          const W = worldRef.current;

          if (is3DActive && renderer3DRef.current) {
            const layerName3D: 'surface' | 'sky' | 'dive' | 'glowdeep' | 'moonroad' | 'house' = W.player.house
              ? 'house'
              : W.player.sky
              ? 'sky'
              : W.player.dive
              ? 'dive'
              : W.player.glowdeep
              ? 'glowdeep'
              : W.player.moonroad
              ? 'moonroad'
              : 'surface';
            if (W.player.house) {
              const hitObj = renderer3DRef.current.raycastHouseInteractable(e.clientX, e.clientY, rect);
              if (hitObj?.carryId) {
                pickUpHouseCarryItem(hitObj.carryId);
                return;
              }
              if (hitObj?.inspectId) {
                openHouseInspect(hitObj.inspectId);
                return;
              }
              if (hitObj?.decoId) {
                handleHouseDecoClick(hitObj.decoId);
                return;
              }
              if (hitObj?.action) {
                const targetItem = HOUSE_INTERACTABLES.find((x) => x.id === hitObj.action);
                if (targetItem) {
                  const tx = (HOUSE_ORIGIN_TX + targetItem.localX) * T;
                  const ty = (HOUSE_ORIGIN_TZ + targetItem.localZ) * T;
                  const itemFloorY = targetItem.floorY ?? 0;
                  const sameFloor = Math.abs(itemFloorY - (W.player.houseFloorY || 0)) < 1.25;
                  if (
                    W.player.housePose?.spotId === targetItem.id ||
                    (sameFloor && Math.hypot(W.player.x - tx, W.player.y - ty) <= targetItem.radius * T * 1.15)
                  ) {
                    handleHouseAction(targetItem.id);
                  } else {
                    if (W.player.housePose) standUpFromHousePose(true);
                    pendingHouseTargetRef.current = {
                      action: targetItem.id,
                      x: tx,
                      y: ty,
                      radius: targetItem.radius,
                      floorY: itemFloorY,
                    };
                    setHouseAutoRoute(tx, ty, itemFloorY);
                  }
                  return;
                }
              }
            }
            if (W.player.house) {
              const hitWalk = { x: W.player.x, y: W.player.y, floorY: W.player.houseFloorY || 0 };
              if (
                renderer3DRef.current.raycastHouseWalkPoint(
                  e.clientX,
                  e.clientY,
                  rect,
                  W.player.houseFloorY || 0,
                  hitWalk
                )
              ) {
                if (W.player.housePose) standUpFromHousePose(true);
                pendingHouseTargetRef.current = null;
                setHouseAutoRoute(hitWalk.x, hitWalk.y, hitWalk.floorY);
              }
              return;
            }
            const planeY = getTerrainHeight3D(W.player.x / T, W.player.y / T, layerName3D, W.B, W.SB, W.iceMap, W.lilyMap);
            const hit = { x: W.player.x, y: W.player.y };
            if (renderer3DRef.current.raycastGroundPoint(e.clientX, e.clientY, rect, planeY, hit)) {
              if (W.player.outdoorPose) standUpFromOutdoorPose(true);
              pendingHouseTargetRef.current = null;
              W.player.moveTarget = hit;
            }
            return;
          }

          const z = device.viewScale || 1;
          const wx = (W.camera.initialized ? W.camera.x : W.player.x) + (e.clientX - rect.left - rect.width / 2) / z;
          const wy = (W.camera.initialized ? W.camera.y : W.player.y) + (e.clientY - rect.top - rect.height / 2) / z;
          if (W.player.house && W.player.housePose) standUpFromHousePose(true);
          else if (!W.player.house && W.player.outdoorPose) standUpFromOutdoorPose(true);
          W.player.moveTarget = {
            x: Math.max(T * 1.5, Math.min((N - 1.5) * T, wx)),
            y: Math.max(T * 1.5, Math.min((N - 1.5) * T, wy)),
          };
        }}
        className="relative z-1 block w-full h-full touch-none cursor-pointer"
      />

      {/* Title Screen */}
      {gameState === 'title' && (
        <TitleScreen
          hasSavedGame={Boolean(readSlotSaveRaw(currentSlot))}
          playerLook={playerLook}
          currentSlot={currentSlot}
          slotSummaries={readSlotSummaries()}
          season={currentSeason}
          weather={currentWeather}
          is3DBackdrop={is3DActive}
          onSelectSlot={handleSelectSlot}
          onDeleteSlot={handleDeleteSlot}
          onContinue={() => {
            audio.init();
            void tryLockLandscape(false);
            snapCamera();
            setGameState('playing');
          }}
          onNewGame={(preserveEmptySlotLook) => {
            void tryLockLandscape(false);
            handleStartNewGame(Boolean(preserveEmptySlotLook));
          }}
          onCustomize={() => setActiveModal('wardrobe')}
          onOpenSettings={() => {
            setPauseInitialTab('settings');
            setActiveModal('pause');
          }}
          onOpenCredits={() => triggerCutscene('credits')}
          onOpenGazette={() => setActiveModal('gazette')}
          onCarryOverMM1={handleCarryOverMM1}
        />
      )}

      {/* Post-Intro Character Creation Screen */}
      {gameState === 'creating' && !activeCutscene && (
        <CharacterCreatorModal
          look={playerLook}
          onUpdateLook={(up) =>
            setPlayerLook((prev) => {
              const next = { ...prev, ...up };
              playerLookRef.current = next;
              return next;
            })
          }
          onComplete={handleCompleteCharacterCreator}
          onBackToTitle={handleCancelCharacterCreator}
        />
      )}

      {/* In-Game HUD */}
      {gameState === 'playing' && (
        <Hud
          biomeName={currentBiomeName}
          starsGot={worldRef.current.stars.filter((s) => s.got).length}
          starsTotal={worldRef.current.stars.length}
          pearlsGot={worldRef.current.pearls.filter((p) => p.got).length}
          pearlsTotal={worldRef.current.pearls.length}
          feathersGot={worldRef.current.feathers.filter((f) => f.got).length}
          feathersTotal={worldRef.current.feathers.length}
          heartsGot={worldRef.current.npcs.filter((n) => n.fr && !n.sky && !n.tree && !n.sea && !n.glowdeep && !n.moonroad).length}
          heartsTotal={worldRef.current.npcs.filter((n) => !n.sky && !n.tree && !n.sea && !n.glowdeep && !n.moonroad).length || 8}
          skyHeartsGot={worldRef.current.npcs.filter((n) => n.fr && n.sky).length}
          questsDone={worldRef.current.quests.filter((q) => q.st === 3).length}
          questsTotal={worldRef.current.quests.length}
          coins={coins}
          objectiveText={getObjectiveText()}
          questTracker={getQuestTrackerData()}
          achievementsUnlocked={unlockedAchievements.length}
          achievementsTotal={ACHIEVEMENTS.length}
          onOpenAchievements={handleStableOpenAchievements}
          canSingDawnDuet={currentChapter >= 12 && !lullabyDone}
          onSingDawnDuet={completeDawnDuetFinale}
          stamina={stamina}
          air={air}
          mana={mana}
          isDiving={playerPos.dive}
          isSwimming={playerPos.swim}
          isSailing={Boolean(playerPos.sailing)}
          isFlying={Boolean(playerPos.flying)}
          isSky={playerPos.sky}
          isGlowdeep={playerPos.glowdeep}
          isMoonRoad={playerPos.moonroad}
          canDive={(playerPos.dive || playerPos.swim) && !playerPos.sky && !playerPos.glowdeep && !playerPos.moonroad && !playerPos.house}
          canSail={Boolean(playerPos.canSail || playerPos.sailing)}
          onSail={handleStableSail}
          canFish={activeModal !== 'fishing' && canFish()}
          isFishing={activeModal === 'fishing'}
          nearNpc={Boolean(activeNpc)}
          nearbyTownAction={nearbyTownAction}
          onTownInteract={handleStableTownInteract}
          nearbyPortal={nearbyPortal}
          currentChapter={currentChapter}
          merfolkUnlocked={currentChapter >= MERFOLK_UNLOCK_CHAPTER || lullabyDone}
          minimapRef={minimapRef}
          activeSpells={{
            star_sense: worldRef.current.starSenseTimer > 0,
            cloud_wings: playerPos.sky,
            frost_bridge: worldRef.current.frostShieldTimer > 0,
            tide_song: worldRef.current.tideTimer > 0,
            moon_pull: worldRef.current.moonPullTimer > 0,
            bloom: worldRef.current.bloomStepTimer > 0,
            hush_hug: worldRef.current.hugTimer > 0,
            ember_warmth: worldRef.current.warmthTimer > 0,
            echo_call: worldRef.current.echoTimer > 0,
            dreamwalk: worldRef.current.dreamwalkTimer > 0,
            dawn_break: worldRef.current.dawnTimer > 0,
          }}
          onCastSpell={handleStableCastSpell}
          onDive={handleStableDive}
          canFlightTravel={!playerPos.house && !playerPos.glowdeep && !playerPos.moonroad && !playerPos.dive}
          flightMenuToggle={flightMenuToggle}
          onFlightAction={handleStableFlightAction}
          onUsePortal={handleStablePortal}
          onTalk={handleStableTalk}
          onFish={handleStableFish}
          onToggleMusic={handleStableCycleMusic}
          onOpenMap={handleStableOpenMap}
          onOpenJournal={handleStableOpenJournal}
          onOpenPause={handleStableOpenPause}
          onOpenGazette={handleStableOpenGazette}
          hasNewGazette={hasNewGazette}
          musicIcon={currentTrackIdx === 15 ? '🔇' : '🎵'}
          hasCustomMusic={audio.customTracks.length > 0}
          weather={currentWeather}
          season={currentSeason}
          seasonRemainingSec={seasonRemainingSec}
          isTouch={device.isTouch}
          useTouchUI={resolvedUseTouchUI}
          showKeyboardHints={resolvedShowKeyboardHints}
          isPhone={device.isPhone}
          isTablet={device.isTablet}
          isLandscapePhone={device.isLandscapePhone}
          isPortraitPhone={device.isPortraitPhone}
          isCompactPhone={device.isCompactPhone}
          isShortHeight={device.isShortHeight}
          is3D={is3DActive}
          cameraPresetLabel={activeCamPresetLabel}
          cameraPresetIdx={settings.camPreset ?? 0}
          onCycleCamera={handleStableCycleCamera}
          onSelectCameraPreset={selectCameraPreset}
          wayfinder={wayfinderHud}
          spellComboStreak={spellComboStreak}
          humanStorylines={characterQuestLogData.humanStorylines}
          cooperativeTasks={characterQuestLogData.cooperativeTasks}
          trackedTargetId={pinnedQuestTarget?.id ?? null}
          onTrackQuestTarget={handleTrackQuestTarget}
          storyFocusOn={storyFocusOn}
          onToggleStoryFocus={handleToggleStoryFocus}
        />
      )}

      {/* On-Screen Touch Controls (Virtual Joystick & Action Cluster for Phone/Tablet in both portrait & landscape) */}
      {gameState === 'playing' && resolvedUseTouchUI && activeModal === 'none' && !activeCutscene && (
        <TouchControls
          isPhone={device.isPhone}
          isTablet={device.isTablet}
          isLandscapePhone={device.isLandscapePhone}
          isPortraitPhone={device.isPortraitPhone}
          isCompactPhone={device.isCompactPhone}
          currentChapter={currentChapter}
          season={currentSeason}
          nearNpc={Boolean(activeNpc)}
          activeNpcName={activeNpc?.n}
          nearbyTownAction={nearbyTownAction}
          onTownInteract={handleStableTownInteract}
          canDive={(playerPos.dive || playerPos.swim) && !playerPos.sky && !playerPos.glowdeep && !playerPos.moonroad && !playerPos.house}
          canSail={Boolean(playerPos.canSail || playerPos.sailing)}
          onSail={handleStableSail}
          isDiving={playerPos.dive}
          isSwimming={playerPos.swim}
          isSailing={Boolean(playerPos.sailing)}
          isFlying={Boolean(playerPos.flying)}
          isSky={playerPos.sky}
          canFish={canFish()}
          mana={mana}
          selectedSpellIdx={selectedSpellIdx}
          nearbyPortal={nearbyPortal}
          onUsePortal={handleStablePortal}
          onJoystickMove={handleTouchJoystickMove}
          onDash={handleStableDash}
          onJump={handleStableJump}
          onJumpHoldChange={handleStableJumpHoldChange}
          onDescendHoldChange={handleStableDescendHoldChange}
          onTalk={handleStableTalk}
          onDive={handleStableDive}
          canFlightTravel={!playerPos.house && !playerPos.glowdeep && !playerPos.moonroad && !playerPos.dive}
          onFlightAction={handleStableFlightAction}
          onFish={handleStableFish}
          onCastSpell={handleStableTouchCastSpell}
          onCycleSpell={handleStableCycleSpell}
          touchSmoothing={(settings.touchSmoothing ?? 1) !== 0}
          onToggleTouchSmoothing={handleToggleTouchSmoothing}
        />
      )}

      {/* 3D Mochi House Interior Room Navigator & Interactive Controls */}
      {gameState === 'playing' && playerPos.house && activeModal === 'none' && !activeCutscene && (
        <>
          {/* Integrated Translucent In-House 3D Observatory, Kitchen & Bookshelf Overlay */}
          {housePanelMode !== 'none' && (
            <div
              className={`fixed z-30 pointer-events-auto max-h-[68dvh] overflow-y-auto overscroll-contain ${
                device.isLandscapePhone
                  ? 'right-3 bottom-[4.4rem] w-[min(46vw,300px)]'
                  : resolvedUseTouchUI
                  ? 'left-1/2 -translate-x-1/2 bottom-[max(8.8rem,calc(env(safe-area-inset-bottom,0px)+8.8rem))] w-[min(92vw,370px)]'
                  : 'right-4 bottom-[max(4.9rem,calc(env(safe-area-inset-bottom,0px)+4.9rem))] w-[min(92vw,360px)]'
              }`}
            >
              {housePanelMode === 'telescope' && (() => {
                const forecasts = getWeatherForecast(currentWeather.id, weatherRemainingSec, 2);
                const reading = HOUSE_STARGAZE_READINGS[housePanelIndex % HOUSE_STARGAZE_READINGS.length];
                const isFirstPersonNow = (settings.camPreset ?? 0) === 3;
                return (
                  <div className="storybook-modal border-2 border-[#a88bff] rounded-2xl p-3 shadow-2xl space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-lg">🔭</span>
                        <span className="text-xs sm:text-sm font-black text-[#4a3550] dark:text-[#fdeeff] truncate">
                          Brass Observatory
                        </span>
                      </div>
                      <button
                        type="button"
                        {...multiTouchTap(() => {
                          setHousePanelMode('none');
                          if (housePose?.mode === 'stargaze') standUpFromHousePose(false);
                        })}
                        className="w-7 h-7 rounded-lg storybook-well text-xs font-black text-[#4a3550] dark:text-[#fdeeff] cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="storybook-well rounded-xl p-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-black text-[#4a3550] dark:text-[#fdeeff]">
                        {currentWeather.icon} {currentWeather.name}
                      </span>
                      <span className="font-bold text-[#7a6380] dark:text-[#d5bce0] capitalize">
                        {currentSeason} · {Math.ceil(weatherRemainingSec)}s
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {forecasts.map((f, idx) => (
                        <div key={idx} className="storybook-well rounded-xl px-2 py-1.5 text-[10px]">
                          <div className="font-black text-[#4a3550] dark:text-[#fdeeff] truncate">
                            {f.weather.icon} {f.weather.name}
                          </div>
                          <div className="text-[#7a6380] dark:text-[#d5bce0] font-bold">
                            In ~{Math.max(1, Math.round(f.startsInSec))}s
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] font-bold leading-snug text-[#5b4462] dark:text-[#e9daf2]">
                      ✨ {reading}
                    </p>
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        {...multiTouchTap(() => selectCameraPreset(isFirstPersonNow ? 0 : 3))}
                        className="flex-1 py-1.5 px-2.5 rounded-xl bg-linear-to-r from-[#7c6bff] to-[#a855f7] text-white text-[11px] font-black shadow-sm cursor-pointer active:scale-95"
                      >
                        {isFirstPersonNow ? '🎥 Cozy 3D View' : '👁️ 1st-Person Starview'}
                      </button>
                      <button
                        type="button"
                        {...multiTouchTap(() =>
                          setHousePanelIndex((i) => (i + 1) % HOUSE_STARGAZE_READINGS.length)
                        )}
                        className="py-1.5 px-2.5 rounded-xl storybook-well text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black cursor-pointer active:scale-95"
                      >
                        ✨ Next Star
                      </button>
                    </div>
                  </div>
                );
              })()}

              {housePanelMode === 'kitchen' && (
                <div className="storybook-modal border-2 border-[#ffb28a] rounded-2xl p-3 shadow-2xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg">🍳</span>
                      <span className="text-xs sm:text-sm font-black text-[#4a3550] dark:text-[#fdeeff]">
                        Kitchen Oven, Kettle & Icebox
                      </span>
                    </div>
                    <button
                      type="button"
                      {...multiTouchTap(() => setHousePanelMode('none'))}
                      className="w-7 h-7 rounded-lg storybook-well text-xs font-black text-[#4a3550] dark:text-[#fdeeff] cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseCookItem('muffin'))}
                      className="py-1.5 px-2 rounded-xl bg-linear-to-r from-[#ff8fb1] to-[#ff6b98] text-white text-[11px] font-black cursor-pointer active:scale-95 text-left"
                    >
                      🧁 Cloud Muffin (+25% ⚡)
                    </button>
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseCookItem('tart'))}
                      className="py-1.5 px-2 rounded-xl storybook-well text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black cursor-pointer active:scale-95 text-left"
                    >
                      🫐 Berry Tart (+20⚡ +10✨)
                    </button>
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseCookItem('tea'))}
                      className="py-1.5 px-2 rounded-xl bg-linear-to-r from-[#f6a96b] to-[#d97706] text-white text-[11px] font-black cursor-pointer active:scale-95 text-left"
                    >
                      🫖 Chamomile Tea (+30% ✨)
                    </button>
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseCookItem('cocoa'))}
                      className="py-1.5 px-2 rounded-xl storybook-well text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black cursor-pointer active:scale-95 text-left"
                    >
                      ☕ Cocoa (+15⚡ +20✨)
                    </button>
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseCookItem('parfait'))}
                      className="col-span-2 py-1.5 px-2 rounded-xl bg-linear-to-r from-[#4cc9f0] to-[#3b82f6] text-white text-[11px] font-black cursor-pointer active:scale-95 text-center"
                    >
                      🍓 Open Cold-Mist Icebox · Berry Parfait (+15% ⚡ & +15% ✨)
                    </button>
                  </div>
                </div>
              )}

              {housePanelMode === 'bookshelf' && (() => {
                const ch = HOUSE_BOOKSHELF_CHAPTERS[housePanelIndex % HOUSE_BOOKSHELF_CHAPTERS.length];
                return (
                  <div className="storybook-modal border-2 border-[#f4c06d] rounded-2xl p-3 shadow-2xl space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-black text-[#4a3550] dark:text-[#fdeeff] truncate">
                        📚 {ch.title}
                      </span>
                      <button
                        type="button"
                        {...multiTouchTap(() => setHousePanelMode('none'))}
                        className="w-7 h-7 rounded-lg storybook-well text-xs font-black text-[#4a3550] dark:text-[#fdeeff] cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="text-[11px] font-bold leading-snug text-[#5b4462] dark:text-[#e9daf2]">
                      {ch.body}
                    </p>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        {...multiTouchTap(() =>
                          setHousePanelIndex((i) => (i + 1) % HOUSE_BOOKSHELF_CHAPTERS.length)
                        )}
                        className="py-1.5 px-3 rounded-xl bg-linear-to-r from-[#f59e0b] to-[#d97706] text-white text-[11px] font-black cursor-pointer active:scale-95"
                      >
                        📖 Next Page
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          <div
            className={`fixed left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col items-center gap-1.5 ${
              device.isLandscapePhone
                ? 'top-2 pt-safe max-w-[min(52vw,420px)]'
                : resolvedUseTouchUI
                ? 'top-2 pt-safe max-w-[min(64vw,540px)]'
                : 'bottom-[max(4.75rem,calc(env(safe-area-inset-bottom,0px)+4.75rem))] max-w-[94vw]'
            }`}
          >
            {!resolvedUseTouchUI && (
              housePose ? (
                <div className="storybook-modal border-2 border-[#ff9ebb] rounded-2xl px-3 py-1.5 shadow-xl flex flex-wrap items-center justify-center gap-1.5">
                  <span className="text-xs font-black text-[#4a3550] dark:text-[#fdeeff] flex items-center gap-1">
                    <span>{housePose.icon}</span>
                    <span>
                      {housePose.mode === 'sleep'
                        ? 'Sleeping in Bed'
                        : housePose.mode === 'bath'
                        ? 'Bathing in Cedar Water'
                        : housePose.mode === 'read'
                        ? 'Reading Storybook Lore'
                        : housePose.mode === 'stargaze'
                        ? 'Looking Through 3D Telescope'
                        : housePose.mode === 'piano'
                        ? 'Playing Parlour Piano'
                        : housePose.mode === 'harp'
                        ? 'Strumming Golden Harp'
                        : housePose.mode === 'paint'
                        ? 'Painting on Atelier Canvas'
                        : housePose.mode === 'feast'
                        ? 'Feasting at Banquet Table'
                        : housePose.mode === 'tea'
                        ? 'Sipping Moonlight Matcha'
                        : housePose.mode === 'cook'
                        ? 'Baking at Cloud Oven'
                        : housePose.mode === 'brew'
                        ? 'Steeping Copper Kettle'
                        : housePose.mode === 'icebox'
                        ? 'Snacking from Icebox'
                        : housePose.mode === 'water'
                        ? 'Watering Sunroom Sprouts'
                        : housePose.mode === 'feed_fish'
                        ? 'Feeding Reef Aquarium'
                        : housePose.mode === 'write'
                        ? 'Inking Starlight Scroll'
                        : housePose.mode === 'tend_fire'
                        ? 'Tending Brick Hearth'
                        : housePose.mode === 'mirror'
                        ? 'Looking in Mirror'
                        : housePose.label}
                    </span>
                  </span>
                  {housePose.mode === 'bath' && (
                    <>
                      <button
                        type="button"
                        {...multiTouchTap(() => handleHouseAction('toggle_bubbles'))}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-black cursor-pointer transition-transform active:scale-95 ${
                          cottageState.bubbleBath
                            ? 'bg-[#b48cff] text-white'
                            : 'storybook-well text-[#4a3550] dark:text-[#fdeeff]'
                        }`}
                      >
                        🫧 {cottageState.bubbleBath ? 'Bubbles On' : 'Add Bubbles'}
                      </button>
                      <button
                        type="button"
                        {...multiTouchTap(() => handleHouseAction('toggle_tub'))}
                        className="px-2.5 py-1 rounded-xl storybook-well text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black cursor-pointer"
                      >
                        🚿 Drain Tub
                      </button>
                    </>
                  )}
                  {housePose.mode === 'sleep' && (
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseAction('toggle_lamp'))}
                      className="px-2.5 py-1 rounded-xl storybook-well text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black cursor-pointer"
                    >
                      💡 {cottageState.lampOn !== false ? 'Dim Lamp' : 'Lamp On'}
                    </button>
                  )}
                  {housePose.mode === 'read' && (
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseAction('open_songweaver'))}
                      className="px-2.5 py-1 rounded-xl bg-[#b48cff] text-white text-[11px] font-black cursor-pointer"
                    >
                      🎼 Composer
                    </button>
                  )}
                  {(housePose.mode === 'piano' || housePose.mode === 'harp') && (
                    <button
                      type="button"
                      {...multiTouchTap(() => {
                        const W = worldRef.current;
                        const tNow = Date.now();
                        W.houseLiveEffects.musicNotesUntil = tNow + 7000;
                        if (housePose.mode === 'harp') W.houseLiveEffects.harpPlayUntil = tNow + 120000;
                        audio.playMusicBox(cottageState.musicBoxSong);
                      })}
                      className="px-2.5 py-1 rounded-xl bg-[#b48cff] text-white text-[11px] font-black cursor-pointer active:scale-95"
                    >
                      🎵 Encore
                    </button>
                  )}
                  {housePose.mode === 'paint' && (
                    <button
                      type="button"
                      {...multiTouchTap(() => {
                        const W = worldRef.current;
                        W.houseLiveEffects.easelPaintUntil = Date.now() + 120000;
                        W.houseLiveEffects.easelStrokeCount = (W.houseLiveEffects.easelStrokeCount || 0) + 1;
                        W.player.mp = Math.min(100, W.player.mp + 6);
                        setMana(Math.round(W.player.mp));
                        audio.chime();
                      })}
                      className="px-2.5 py-1 rounded-xl bg-[#ff9f5a] text-white text-[11px] font-black cursor-pointer active:scale-95"
                    >
                      🎨 Brush Stroke
                    </button>
                  )}
                  {housePose.mode === 'stargaze' && (
                    <>
                      <button
                        type="button"
                        {...multiTouchTap(() => setActiveModal('telescope'))}
                        className="px-2.5 py-1 rounded-xl bg-linear-to-r from-[#5b4ce8] to-[#8b5cf6] text-white text-[11px] font-black cursor-pointer"
                      >
                        🔭 Eyepiece
                      </button>
                      <button
                        type="button"
                        {...multiTouchTap(() => selectCameraPreset((settings.camPreset ?? 0) === 3 ? 0 : 3))}
                        className="px-2.5 py-1 rounded-xl bg-[#7c6bff] text-white text-[11px] font-black cursor-pointer"
                      >
                        👁️ {(settings.camPreset ?? 0) === 3 ? 'Cozy View' : '1st-Person'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    {...multiTouchTap(() => standUpFromHousePose())}
                    className="px-3 py-1 rounded-xl bg-linear-to-r from-[#ff7aa8] to-[#f46496] text-white font-black text-xs shadow-sm cursor-pointer hover:brightness-105 active:scale-95 transition-transform"
                  >
                    {resolvedShowKeyboardHints
                      ? `[Space / E] ${housePose.mode === 'sleep' ? 'Wake Up' : housePose.mode === 'bath' ? 'Step Out' : 'Stand Up'}`
                      : housePose.mode === 'sleep'
                      ? 'Wake Up'
                      : housePose.mode === 'bath'
                      ? 'Step Out'
                      : 'Stand Up'}
                  </button>
                </div>
              ) : (
                activeHouseInteractable && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseAction(activeHouseInteractable.id))}
                      className="px-3.5 py-1.5 rounded-2xl touch-none bg-linear-to-r from-[#ff7aa8] to-[#f46496] text-white font-black text-xs shadow-lg border border-white/60 flex items-center gap-1.5 cursor-pointer hover:brightness-105 active:scale-95 transition-transform"
                    >
                      <span>{activeHouseInteractable.icon}</span>
                      <span>
                        {resolvedShowKeyboardHints
                          ? `[${activeHouseInteractable.id === 'exit_house' ? 'F / E' : 'E'}] ${activeHouseInteractable.label}`
                          : activeHouseInteractable.label}
                      </span>
                    </button>
                    {activeHouseInteractable.id === 'soak_tub' && (
                      <>
                        <button
                          type="button"
                          {...multiTouchTap(() => handleHouseAction('toggle_bubbles'))}
                          className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#ffd3e2] cursor-pointer hover:brightness-105 active:scale-95"
                        >
                          🫧 {cottageState.bubbleBath ? 'Bubbles On' : 'Add Bubbles'}
                        </button>
                        <button
                          type="button"
                          {...multiTouchTap(() => handleHouseAction('toggle_tub'))}
                          className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#ffd3e2] cursor-pointer hover:brightness-105 active:scale-95"
                        >
                          🚿 {cottageState.tubFilled !== false ? 'Drain' : 'Fill Water'}
                        </button>
                      </>
                    )}
                    {activeHouseInteractable.id === 'open_aquarium' && (
                      <button
                        type="button"
                        {...multiTouchTap(() => setActiveModal('cottage'))}
                        className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#9ce2ff] cursor-pointer hover:brightness-105 active:scale-95"
                      >
                        🐠 Tank List
                      </button>
                    )}
                    {activeHouseInteractable.id === 'freshen_mirror' && (
                      <button
                        type="button"
                        {...multiTouchTap(() => handleHouseAction('open_wardrobe'))}
                        className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#ffd3e2] cursor-pointer hover:brightness-105 active:scale-95"
                      >
                        👒 Wardrobe
                      </button>
                    )}
                    {(activeHouseInteractable.id === 'open_sunroom' || activeHouseInteractable.id === 'water_sunroom') && (
                      <>
                        {(cottageState.gardenPlots?.length || 0) < 6 && (
                          <button
                            type="button"
                            {...multiTouchTap(handleHousePlantSunroom)}
                            className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#b4e8be] cursor-pointer hover:brightness-105 active:scale-95"
                          >
                            🌼 Plant
                          </button>
                        )}
                        {(cottageState.gardenPlots || []).some((p) => (p.stage || 1) >= 3) && (
                          <button
                            type="button"
                            {...multiTouchTap(handleHouseHarvestSunroom)}
                            className="px-2.5 py-1.5 rounded-2xl touch-none bg-[#ffd23f] text-[#4a3550] font-black text-xs shadow-md border border-white/60 cursor-pointer hover:brightness-105 active:scale-95"
                          >
                            🌸 Harvest
                          </button>
                        )}
                        <button
                          type="button"
                          {...multiTouchTap(() => setActiveModal('cottage'))}
                          className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#b4e8be] cursor-pointer hover:brightness-105 active:scale-95"
                        >
                          🪴 Manor Garden
                        </button>
                      </>
                    )}
                    {houseNearbyItems
                      .filter((it) => it.id !== activeHouseInteractable.id && it.id !== 'exit_house')
                      .slice(0, 2)
                      .map((sec) => (
                        <button
                          key={sec.id}
                          type="button"
                          {...multiTouchTap(() => handleHouseAction(sec.id))}
                          className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#ffd3e2] cursor-pointer hover:brightness-105 active:scale-95 flex items-center gap-1"
                        >
                          <span>{sec.icon}</span>
                          <span>{sec.label}</span>
                        </button>
                      ))}
                  </div>
                )
              )
            )}

            {cottageState.carriedItem ? (() => {
              const cDef = HOUSE_CARRY_ITEMS.find((i) => i.id === cottageState.carriedItem);
              if (!cDef) return null;
              return (
                <div className="flex flex-wrap items-center justify-center gap-1.5 mb-1">
                  <div className="px-3 py-1.5 rounded-2xl storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-lg border border-[#ffd3e2] flex items-center gap-1.5">
                    <span>{cDef.icon}</span>
                    <span>Holding {cDef.name}</span>
                  </div>
                  <button
                    type="button"
                    {...multiTouchTap(() => placeDownHouseCarryItem())}
                    className="px-3 py-1.5 rounded-2xl touch-none bg-[#ff7aa8] text-white font-black text-xs shadow-md cursor-pointer active:scale-95"
                  >
                    Place Down [E]
                  </button>
                  <button
                    type="button"
                    {...multiTouchTap(() => useCarriedHouseItem())}
                    className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#ffd3e2] cursor-pointer active:scale-95"
                  >
                    {cDef.useLabel} [R]
                  </button>
                  <button
                    type="button"
                    {...multiTouchTap(() => openCarryItemInspect(cDef))}
                    className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#ffd3e2] cursor-pointer active:scale-95"
                  >
                    🔍 Inspect 3D
                  </button>
                  <button
                    type="button"
                    {...multiTouchTap(() => returnCarriedHouseItem())}
                    className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#ffd3e2] cursor-pointer active:scale-95"
                  >
                    Return [Q]
                  </button>
                </div>
              );
            })() : nearbyCarryItem && !activeHouseInspect ? (
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <button
                  type="button"
                  {...multiTouchTap(() => pickUpHouseCarryItem(nearbyCarryItem.id))}
                  className="px-3 py-1.5 rounded-2xl touch-none bg-[#ff9ec0] text-white font-black text-xs shadow-md cursor-pointer active:scale-95 flex items-center gap-1.5"
                >
                  <span>{nearbyCarryItem.icon}</span>
                  <span>Pick up {nearbyCarryItem.name} [E]</span>
                </button>
                <button
                  type="button"
                  {...multiTouchTap(() => openCarryItemInspect(nearbyCarryItem))}
                  className="px-2.5 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-md border border-[#ffd3e2] cursor-pointer active:scale-95"
                >
                  🔍 Inspect 3D
                </button>
              </div>
            ) : null}

            {activeHouseInspect ? (() => {
              const nav = getGalleryNeighbors(activeHouseInspect.id);
              return (
                <div className="storybook-modal border border-[#ffd3e2] dark:border-[#6b4a7a] rounded-2xl p-2.5 shadow-xl max-w-[min(92vw,620px)] w-full flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xl shrink-0">{activeHouseInspect.icon}</span>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-[#4a3550] dark:text-[#fdeeff] truncate">
                          {activeHouseInspect.title}
                        </div>
                        <div className="text-[10px] font-bold text-[#8a6a92] dark:text-[#cbb0d8] truncate">
                          {activeHouseInspect.subtitle}
                          {nav.index >= 0 ? ` · ${nav.index + 1}/${nav.total}` : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      {...multiTouchTap(closeHouseInspect)}
                      className="px-2.5 py-1 rounded-xl touch-none bg-[#ff7aa8] text-white text-xs font-black shrink-0 cursor-pointer active:scale-95"
                    >
                      ✕ Close
                    </button>
                  </div>
                  <p className="text-[11px] font-semibold text-[#5e4466] dark:text-[#e9d8f2] leading-snug">
                    {activeHouseInspect.story}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                    <div className="flex items-center gap-1.5">
                      {nav.prev && nav.next && (
                        <>
                          <button
                            type="button"
                            {...multiTouchTap(() => stepHouseInspect(-1))}
                            className="px-2.5 py-1 rounded-xl touch-none storybook-well text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black cursor-pointer hover:brightness-105 active:scale-95"
                          >
                            ← Prev Art
                          </button>
                          <button
                            type="button"
                            {...multiTouchTap(() => stepHouseInspect(1))}
                            className="px-2.5 py-1 rounded-xl touch-none storybook-well text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black cursor-pointer hover:brightness-105 active:scale-95"
                          >
                            Next Art →
                          </button>
                        </>
                      )}
                      {(activeHouseInspect.action || activeHouseInspect.propEffect || activeHouseInspect.carryId) && (
                        <button
                          type="button"
                          {...multiTouchTap(() => triggerInspectPropAction(activeHouseInspect))}
                          className="px-3 py-1 rounded-xl touch-none bg-[#ffd23f] hover:brightness-105 text-[#4a3550] text-[11px] font-black cursor-pointer active:scale-95 flex items-center gap-1"
                        >
                          <span>{activeHouseInspect.actionIcon || '✨'}</span>
                          <span>{activeHouseInspect.actionLabel || 'Interact'}</span>
                        </button>
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-[#9978a1] dark:text-[#baa0c9]">
                      Drag to look · Scroll to zoom
                    </span>
                  </div>
                </div>
              );
            })() : null}

            <div className="storybook-panel border border-[#ffd3e2] dark:border-[#6b4a7a] rounded-2xl p-1 flex items-center gap-1 overflow-x-auto touch-pan-x scrollbar-none shadow-lg max-w-full">
              {(
                [
                  { id: 'living', icon: '🛋️', label: 'Living' },
                  { id: 'kitchen', icon: '🍳', label: 'Kitchen' },
                  { id: 'laundry', icon: '🧺', label: 'Laundry' },
                  { id: 'dining', icon: '🍽️', label: 'Dining' },
                  { id: 'bedroom', icon: '🛏️', label: 'Bedroom' },
                  { id: 'lounge', icon: '🎵', label: 'Lounge' },
                  { id: 'study', icon: '📚', label: 'Study' },
                  { id: 'bath', icon: '🛁', label: 'Bath' },
                  { id: 'conservatory', icon: '🌿', label: 'Sunroom' },
                  { id: 'patio', icon: '⛱️', label: 'Patio' },
                  { id: 'atelier', icon: '🎨', label: '2F · Atelier' },
                  { id: 'attic', icon: '🗝️', label: '2F · Attic' },
                  { id: 'observatory', icon: '🔭', label: '2F · Loft' },
                  { id: 'tea_loft', icon: '🍵', label: '2F · Tea' },
                ] as { id: HouseRoomId; icon: string; label: string }[]
              ).map((rm) => {
                const curRoom = getHouseRoomAt(playerPos.x, playerPos.y, playerPos.houseFloorY ?? 0);
                const active = curRoom === rm.id;
                return (
                  <button
                    key={rm.id}
                    type="button"
                    {...multiTouchTap(() => jumpToHouseRoom3D(rm.id))}
                    className={`min-h-[32px] px-2 py-1 rounded-xl touch-none text-[11px] font-black whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#ff7aa8] text-white shadow-xs'
                        : 'text-[#4a3550] dark:text-[#fdeeff] hover:bg-[#ffd3e2]/55 dark:hover:bg-[#5a3a6b]/60'
                    }`}
                  >
                    <span>{rm.icon}</span>
                    <span className="hidden md:inline">{rm.label}</span>
                  </button>
                );
              })}
              <span className="w-px h-5 bg-[#e4b8ca] dark:bg-[#5f4070] shrink-0 mx-0.5" />
              <button
                type="button"
                {...multiTouchTap(() => {
                  const first = getGalleryEntries()[0];
                  if (first) openHouseInspect(first);
                })}
                className="min-h-[32px] px-2.5 py-1 rounded-xl touch-none bg-[#ff9ec0] hover:brightness-105 text-white text-[11px] font-black whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
                title="Browse all portraits, paintings, maps & keepsakes in close-up 3D"
              >
                <span>🖼️</span>
                <span className={device.isPhone ? 'hidden sm:inline' : ''}>Gallery</span>
              </button>
              <button
                type="button"
                {...multiTouchTap(() => setActiveModal('cottage'))}
                className="min-h-[32px] px-2.5 py-1 rounded-xl touch-none bg-[#ffd23f] hover:brightness-105 text-[#4a3550] text-[11px] font-black whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
                title={resolvedShowKeyboardHints ? 'Open House Decorator & Hamlet (Key H)' : 'Open House Decorator & Hamlet'}
              >
                <span>🎨</span>
                <span className={device.isPhone ? 'hidden sm:inline' : ''}>Decorate</span>
              </button>
              <button
                type="button"
                {...multiTouchTap(exitHouse3D)}
                className="min-h-[32px] px-2.5 py-1 rounded-xl touch-none storybook-well hover:border-[#ff7aa8] border border-transparent text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
                title="Step Outside onto Lantern Isle"
              >
                <span>🚪</span>
                <span className="hidden sm:inline">Exit</span>
              </button>
            </div>
          </div>

          {/* Touch-Friendly Bottom-Center Pose & Object Action Prompt (Phones & Tablets) */}
          {resolvedUseTouchUI && (housePose || activeHouseInteractable) && (
            <div
              className={`fixed left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 ${
                device.isPortraitPhone
                  ? 'max-w-[92vw] bottom-[max(9rem,calc(env(safe-area-inset-bottom,0px)+9rem))]'
                  : device.isLandscapePhone
                  ? 'max-w-[62vw] bottom-[max(4.4rem,calc(env(safe-area-inset-bottom,0px)+4.4rem))]'
                  : 'max-w-[66vw] bottom-[max(5.5rem,calc(env(safe-area-inset-bottom,0px)+5.5rem))]'
              }`}
            >
              {housePose ? (
                <div className="storybook-modal border-2 border-[#ff9ebb] rounded-2xl p-1.5 shadow-xl flex flex-wrap items-center justify-center gap-1.5">
                  <span className="text-[11px] font-black text-[#4a3550] dark:text-[#fdeeff] px-1 flex items-center gap-1">
                    <span>{housePose.icon}</span>
                    <span className="truncate max-w-[140px]">
                      {housePose.mode === 'sleep'
                        ? 'Sleeping'
                        : housePose.mode === 'bath'
                        ? 'Soaking'
                        : housePose.mode === 'read'
                        ? 'Reading'
                        : housePose.mode === 'stargaze'
                        ? 'Stargazing'
                        : housePose.mode === 'piano'
                        ? 'Playing Piano'
                        : housePose.mode === 'harp'
                        ? 'Playing Harp'
                        : housePose.mode === 'paint'
                        ? 'Painting'
                        : housePose.mode === 'feast'
                        ? 'Feasting'
                        : housePose.mode === 'tea'
                        ? 'Matcha Tea'
                        : housePose.mode === 'cook'
                        ? 'Baking'
                        : housePose.mode === 'brew'
                        ? 'Steeping Tea'
                        : housePose.mode === 'water'
                        ? 'Watering'
                        : housePose.mode === 'feed_fish'
                        ? 'Feeding Fish'
                        : housePose.mode === 'mirror'
                        ? 'Mirror'
                        : housePose.label}
                    </span>
                  </span>
                  {housePose.mode === 'bath' && (
                    <>
                      <button
                        type="button"
                        {...multiTouchTap(() => handleHouseAction('toggle_bubbles'))}
                        className={`min-h-[38px] px-2.5 py-1 rounded-xl touch-none text-[11px] font-black cursor-pointer active:scale-95 ${
                          cottageState.bubbleBath
                            ? 'bg-[#b48cff] text-white'
                            : 'storybook-well text-[#4a3550] dark:text-[#fdeeff]'
                        }`}
                      >
                        🫧 {cottageState.bubbleBath ? 'Bubbles' : '+Bubbles'}
                      </button>
                      <button
                        type="button"
                        {...multiTouchTap(() => handleHouseAction('toggle_tub'))}
                        className="min-h-[38px] px-2.5 py-1 rounded-xl touch-none storybook-well text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black cursor-pointer active:scale-95"
                      >
                        🚿 Drain
                      </button>
                    </>
                  )}
                  {housePose.mode === 'sleep' && (
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseAction('toggle_lamp'))}
                      className="min-h-[38px] px-2.5 py-1 rounded-xl touch-none storybook-well text-[#4a3550] dark:text-[#fdeeff] text-[11px] font-black cursor-pointer active:scale-95"
                    >
                      💡 Lamp
                    </button>
                  )}
                  {(housePose.mode === 'piano' || housePose.mode === 'harp') && (
                    <button
                      type="button"
                      {...multiTouchTap(() => {
                        const W = worldRef.current;
                        const tNow = Date.now();
                        W.houseLiveEffects.musicNotesUntil = tNow + 7000;
                        if (housePose.mode === 'harp') W.houseLiveEffects.harpPlayUntil = tNow + 120000;
                        audio.playMusicBox(cottageState.musicBoxSong);
                      })}
                      className="min-h-[38px] px-2.5 py-1 rounded-xl touch-none bg-[#b48cff] text-white text-[11px] font-black cursor-pointer active:scale-95"
                    >
                      🎵 Encore
                    </button>
                  )}
                  {housePose.mode === 'paint' && (
                    <button
                      type="button"
                      {...multiTouchTap(() => {
                        const W = worldRef.current;
                        W.houseLiveEffects.easelPaintUntil = Date.now() + 120000;
                        W.houseLiveEffects.easelStrokeCount = (W.houseLiveEffects.easelStrokeCount || 0) + 1;
                        W.player.mp = Math.min(100, W.player.mp + 6);
                        setMana(Math.round(W.player.mp));
                        audio.chime();
                      })}
                      className="min-h-[38px] px-2.5 py-1 rounded-xl touch-none bg-[#ff9f5a] text-white text-[11px] font-black cursor-pointer active:scale-95"
                    >
                      🎨 Paint
                    </button>
                  )}
                  {housePose.mode === 'stargaze' && (
                    <>
                      <button
                        type="button"
                        {...multiTouchTap(() => setActiveModal('telescope'))}
                        className="min-h-[38px] px-2.5 py-1 rounded-xl touch-none bg-linear-to-r from-[#5b4ce8] to-[#8b5cf6] text-white text-[11px] font-black cursor-pointer active:scale-95"
                      >
                        🔭 Lens
                      </button>
                      <button
                        type="button"
                        {...multiTouchTap(() => selectCameraPreset((settings.camPreset ?? 0) === 3 ? 0 : 3))}
                        className="min-h-[38px] px-2.5 py-1 rounded-xl touch-none bg-[#7c6bff] text-white text-[11px] font-black cursor-pointer active:scale-95"
                      >
                        👁️ {(settings.camPreset ?? 0) === 3 ? 'Cozy' : '1st-Person'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    {...multiTouchTap(() => standUpFromHousePose())}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl touch-none bg-linear-to-r from-[#ff7aa8] to-[#f46496] text-white font-black text-xs shadow-md cursor-pointer active:scale-95"
                  >
                    {housePose.mode === 'sleep' ? '☀️ Wake Up' : housePose.mode === 'bath' ? '🪜 Step Out' : '⬆️ Stand Up'}
                  </button>
                </div>
              ) : (
                activeHouseInteractable && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      {...multiTouchTap(() => handleHouseAction(activeHouseInteractable.id))}
                      className="min-h-[42px] px-4 py-1.5 rounded-2xl touch-none bg-linear-to-r from-[#ff7aa8] to-[#f46496] text-white font-black text-xs shadow-xl border-2 border-white/75 flex items-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <span className="text-base">{activeHouseInteractable.icon}</span>
                      <span>{activeHouseInteractable.label}</span>
                    </button>
                    {activeHouseInteractable.id === 'soak_tub' && (
                      <>
                        <button
                          type="button"
                          {...multiTouchTap(() => handleHouseAction('toggle_bubbles'))}
                          className="min-h-[40px] px-3 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-lg border border-[#ffd3e2] cursor-pointer active:scale-95"
                        >
                          🫧 {cottageState.bubbleBath ? 'Bubbles' : '+Bubbles'}
                        </button>
                        <button
                          type="button"
                          {...multiTouchTap(() => handleHouseAction('toggle_tub'))}
                          className="min-h-[40px] px-3 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-lg border border-[#ffd3e2] cursor-pointer active:scale-95"
                        >
                          🚿 {cottageState.tubFilled !== false ? 'Drain' : 'Fill'}
                        </button>
                      </>
                    )}
                    {activeHouseInteractable.id === 'open_aquarium' && (
                      <button
                        type="button"
                        {...multiTouchTap(() => setActiveModal('cottage'))}
                        className="min-h-[40px] px-3 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-lg border border-[#9ce2ff] cursor-pointer active:scale-95"
                      >
                        🐠 Tank List
                      </button>
                    )}
                    {activeHouseInteractable.id === 'freshen_mirror' && (
                      <button
                        type="button"
                        {...multiTouchTap(() => handleHouseAction('open_wardrobe'))}
                        className="min-h-[40px] px-3 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-lg border border-[#ffd3e2] cursor-pointer active:scale-95"
                      >
                        👒 Wardrobe
                      </button>
                    )}
                    {(activeHouseInteractable.id === 'open_sunroom' || activeHouseInteractable.id === 'water_sunroom') && (
                      <>
                        {(cottageState.gardenPlots?.length || 0) < 6 && (
                          <button
                            type="button"
                            {...multiTouchTap(handleHousePlantSunroom)}
                            className="min-h-[40px] px-3 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-lg border border-[#b4e8be] cursor-pointer active:scale-95"
                          >
                            🌼 Plant
                          </button>
                        )}
                        {(cottageState.gardenPlots || []).some((p) => (p.stage || 1) >= 3) && (
                          <button
                            type="button"
                            {...multiTouchTap(handleHouseHarvestSunroom)}
                            className="min-h-[40px] px-3 py-1.5 rounded-2xl touch-none bg-[#ffd23f] text-[#4a3550] font-black text-xs shadow-lg border border-white/75 cursor-pointer active:scale-95"
                          >
                            🌸 Harvest
                          </button>
                        )}
                        <button
                          type="button"
                          {...multiTouchTap(() => setActiveModal('cottage'))}
                          className="min-h-[40px] px-3 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-lg border border-[#b4e8be] cursor-pointer active:scale-95"
                        >
                          🪴 Garden
                        </button>
                      </>
                    )}
                    {houseNearbyItems
                      .filter((it) => it.id !== activeHouseInteractable.id && it.id !== 'exit_house')
                      .slice(0, 1)
                      .map((sec) => (
                        <button
                          key={sec.id}
                          type="button"
                          {...multiTouchTap(() => handleHouseAction(sec.id))}
                          className="min-h-[40px] px-3 py-1.5 rounded-2xl touch-none storybook-modal text-[#4a3550] dark:text-[#fdeeff] font-black text-xs shadow-lg border border-[#ffd3e2] cursor-pointer active:scale-95 flex items-center gap-1"
                        >
                          <span>{sec.icon}</span>
                          <span className="truncate max-w-[120px]">{sec.label}</span>
                        </button>
                      ))}
                  </div>
                )
              )}
            </div>
          )}
        </>
      )}

      {/* Celebratory Chapter & Achievement Milestone Banner (Queued, Non-Overwriting) */}
      {milestoneQueue[0] && (
        <div
          key={milestoneQueue[0].id}
          className={`fixed left-1/2 -translate-x-1/2 z-50 pointer-events-none w-[90vw] max-w-md animate-in fade-in slide-in-from-top-4 duration-200 ${
            device.isLandscapePhone ? 'top-2' : 'top-3 sm:top-5'
          }`}
        >
          <div
            className={`storybook-modal rounded-2xl px-4 py-2.5 border-2 shadow-xl flex items-center gap-3 ${
              milestoneQueue[0].kind === 'achievement'
                ? 'border-[#ffd23f] bg-linear-to-r from-[#fff9e2]/95 to-[#ffeaf2]/95 dark:from-[#36264a]/95 dark:to-[#2b1f3b]/95'
                : 'border-[#ff7aa8] bg-linear-to-r from-[#fff4f9]/95 to-[#fff9df]/95 dark:from-[#3a2346]/95 dark:to-[#281b35]/95'
            }`}
          >
            <span className="w-10 h-10 rounded-xl bg-linear-to-br from-[#ffd23f]/35 to-[#ff7aa8]/35 border border-[#ffd23f]/60 flex items-center justify-center text-2xl shrink-0">
              {milestoneQueue[0].icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider text-[#d85784] dark:text-[#ffd23f]">
                {milestoneQueue[0].eyebrow}
              </div>
              <div className="text-xs sm:text-sm font-black text-[#4a3550] dark:text-[#fdeeff] truncate">
                {milestoneQueue[0].title}
              </div>
              <div className="text-[10px] sm:text-[11px] font-bold text-[#5a425f]/85 dark:text-[#e2d4f0]/85 truncate">
                {milestoneQueue[0].subtitle}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-40 storybook-panel border-2 border-[#ffd3e2] dark:border-[#6b4a7a] text-[#4a3550] dark:text-[#fdeeff] px-4 sm:px-5 py-1.5 sm:py-2.5 rounded-full font-black text-[11px] sm:text-sm animate-in fade-in slide-in-from-top-4 duration-150 whitespace-nowrap max-w-[92vw] truncate pointer-events-none ${
            device.isLandscapePhone ? 'top-14' : 'top-20 sm:top-24'
          }`}
        >
          {toastMessage}
        </div>
      )}

      {/* NPC Dialogue & AI Chat Modal */}
      {activeModal === 'dialog' && activeNpc && (
        <DialogModal
          npc={activeNpc}
          playerLook={playerLook}
          isFriend={Boolean(activeNpc.fr)}
          lullabyDone={lullabyDone}
          currentChapter={currentChapter}
          coins={coins}
          activeQuest={worldRef.current.quests.find((q) => q.g === activeNpc.n)}
          deliverableQuest={worldRef.current.quests.find((q) => q.k === 'd' && q.to === activeNpc.n && q.st === 1)}
          canSingDawnDuet={
            currentChapter >= 12 &&
            !lullabyDone &&
            (activeNpc.n === 'Aurelle' || activeNpc.n === 'Lantern Tree' || activeNpc.n === 'Wick')
          }
          onSingDawnDuet={() => {
            setActiveModal('none');
            completeDawnDuetFinale();
          }}
          onBoardPuddleII={handleBoardPuddleII}
          onFastSailAtoll={handleFastSailAtoll}
          onClose={() => {
            setActiveModal('none');
            evaluateStoryProgress();
            checkAchFnRef.current();
          }}
          onSelectTopic={(idx) => {
            activeNpc.h[idx] = 1;
            const allHeard = activeNpc.h.every(Boolean);
            if (allHeard && !activeNpc.fr) {
              activeNpc.fr = true;
              audio.chime();
              showToast(`Unlocked heart friendship with ${activeNpc.n}! ❤️`);
              // Unlock verse
              const verse = VERSES_OF_THE_LULLABY.find((v) => v[0].toLowerCase().includes(activeNpc.n.toLowerCase()));
              if (verse) {
                setLoreEntries((prev) => [
                  ...prev,
                  { id: `v-${activeNpc.n}`, t: verse[0], x: `${verse[1]} — ${verse[2]}` },
                ]);
              }
            }
            setQuestRevision((r) => r + 1);
            evaluateStoryProgress();
            checkAchFnRef.current();
          }}
          onAcceptQuest={(q) => {
            if (q.k === 'c' && q.c >= (q.n || 1)) {
              q.st = 2;
              showToast(`Accepted & ready to turn in: ${q.t}! 🎁`);
            } else {
              q.st = 1;
              showToast(`Accepted quest: ${q.t}! 📜`);
            }
            setQuestRevision((r) => r + 1);
            evaluateStoryProgress();
            checkAchFnRef.current();
          }}
          onTurnInQuest={(q) => {
            q.st = 3;
            setCoins((c) => c + 25);
            setTotalCoins((c) => c + 25);
            setQuestRevision((r) => r + 1);
            audio.chime();
            showToast(`Quest completed: ${q.t}! +25 coins! 🎁`);
            setLoreEntries((prev) =>
              prev.some((l) => l.id === `q-${q.t}`) ? prev : [...prev, { id: `q-${q.t}`, t: q.t, x: q.l }]
            );
            evaluateStoryProgress();
            checkAchFnRef.current();
          }}
          onDeliverQuest={(q) => {
            q.st = 2;
            setQuestRevision((r) => r + 1);
            showToast(`Delivered item for ${q.t}! Return to ${q.g} to finish.`);
            evaluateStoryProgress();
          }}
          onBuyItem={handleBuyShopItem}
          ownedUpgrades={upgrades}
          weather={currentWeather}
        />
      )}

      {/* Interactive Town Bazaar, Fish Scales & Community Noticeboard Modal */}
      {activeModal === 'market' && (
        <MarketModal
          townName={activeMarketTown}
          prosperity={townProsperity[activeMarketTown] || 1}
          coins={coins}
          upgrades={upgrades}
          fishLog={fishLog}
          completedRequests={completedTownRequests}
          stats={{
            stars: worldRef.current.stars.filter((s) => s.got).length,
            pearls: worldRef.current.pearls.filter((p) => p.got).length,
            feathers: worldRef.current.feathers.filter((f) => f.got).length,
            friends: worldRef.current.npcs.filter((n) => n.fr).length,
            fishCaught: Object.values(fishLog).reduce((sum, count) => sum + count, 0),
          }}
          initialTab={marketInitialTab}
          showKeyboardHints={resolvedShowKeyboardHints}
          onClose={() => setActiveModal('none')}
          onBuyItem={handleBuyShopItem}
          onSellFish={(fishName, sellAll, unitPrice) => {
            const curQty = fishLogRef.current[fishName] || 0;
            if (curQty <= 0) return;
            const qtySold = sellAll ? curQty : 1;
            const payout = qtySold * unitPrice;
            setFishLog((prev) => {
              const next = { ...prev, [fishName]: Math.max(0, (prev[fishName] || 0) - qtySold) };
              fishLogRef.current = next;
              return next;
            });
            setCoins((c) => c + payout);
            setTotalCoins((c) => c + payout);
            audio.chime();
            spawnWorldPopup(worldRef.current.player.x, worldRef.current.player.y - 18, `+${payout} 🪙 🐟`, '#a8f0c6');
          }}
          onFulfillRequest={(req) => {
            if (completedTownRequestsRef.current.includes(req.id)) return;
            const coinCost = req.requirementKind === 'coins_donate' ? req.targetCount : 0;
            if (coinCost > coinsRef.current) return;
            setCompletedTownRequests((prev) => [...prev, req.id]);
            setTownProsperity((prev) => {
              const nextLevel = Math.min(3, (prev[req.townName] || 1) + 1);
              const next = { ...prev, [req.townName]: nextLevel };
              const matchingTown = worldRef.current.towns.find((t) => t.n === req.townName);
              if (matchingTown) matchingTown.prosperity = nextLevel;
              return next;
            });
            const netDelta = req.rewardCoins - coinCost;
            setCoins((c) => Math.max(0, c + netDelta));
            setTotalCoins((c) => c + req.rewardCoins);
            audio.chime();
            showToast(`🌟 ${req.townName} completed "${req.title}"! (+${req.rewardCoins} 🪙)`);
            spawnWorldPopup(worldRef.current.player.x, worldRef.current.player.y - 22, `🎉 ${req.townName} Tier Up!`, '#ffd23f');
          }}
        />
      )}

      {/* Story Journal Modal */}
      {activeModal === 'journal' && (
        <JournalModal
          objective={getObjectiveText()}
          lore={loreEntries}
          quests={worldRef.current.quests}
          unlockedCutscenes={unlockedCutscenes}
          unlockedAchievements={unlockedAchievements}
          currentChapter={currentChapter}
          merfolkUnlocked={currentChapter >= MERFOLK_UNLOCK_CHAPTER || lullabyDone}
          lullabyDone={lullabyDone}
          initialTab={journalInitialTab}
          season={currentSeason}
          visitedTownNames={worldRef.current.towns.filter((t) => t.vis > 0).map((t) => t.n)}
          showKeyboardHints={resolvedShowKeyboardHints}
          onClose={() => setActiveModal('none')}
          onPlayCutscene={(key) => triggerCutscene(key)}
          storyFocusOn={storyFocusOn}
          onToggleStoryFocus={handleToggleStoryFocus}
          onTrackChapter={handleTrackStoryChapter}
          chapterGuides={storyChapterGuides}
        />
      )}

      {/* Wing Transformation Sequence */}
      {activeWinxTransform && (
        <WinxTransformOverlay
          look={playerLook}
          destinationLabel={activeWinxTransform.label}
          onPhaseChange={(phase, progress) => {
            winxTransformStateRef.current = { phase, progress };
          }}
          onComplete={completeActiveWinxTransform}
          onSkip={completeActiveWinxTransform}
        />
      )}

      {/* Mermaid / Merman Underwater Dive Transformation Sequence */}
      {activeMerfolkTransform && (currentChapter >= MERFOLK_UNLOCK_CHAPTER || lullabyDone) && (
        <MerfolkTransformOverlay
          look={playerLook}
          onPhaseChange={(phase, progress) => {
            merfolkTransformStateRef.current = { phase, progress };
          }}
          onComplete={completeActiveMerfolkTransform}
          onSkip={completeActiveMerfolkTransform}
        />
      )}

      {/* Wardrobe Modal */}
      {activeModal === 'wardrobe' && (
        <WardrobeModal
          look={playerLook}
          merfolkUnlocked={currentChapter >= MERFOLK_UNLOCK_CHAPTER || lullabyDone}
          currentChapter={currentChapter}
          cottageDecorTheme={cottageState.decorTheme || 'storybook'}
          onChangeDecorTheme={(decorTheme) => {
            setCottageState((prev) => {
              const next = { ...prev, decorTheme };
              cottageStateRef.current = next;
              return next;
            });
          }}
          onUpdateLook={(up) =>
            setPlayerLook((prev) => {
              const next = { ...prev, ...up };
              playerLookRef.current = next;
              return next;
            })
          }
          onClose={() => {
            if (gameStateRef.current === 'playing' || readSlotSaveRaw(currentSlotRef.current)) {
              handleSaveGame(false);
            }
            setActiveModal('none');
          }}
          onSave={() => handleSaveGame(true)}
          onCopySaveCode={() => {
            const code = btoa(JSON.stringify(serializeSaveSnapshot()));
            navigator.clipboard.writeText(code);
            showToast(`Slot ${currentSlotRef.current} save code copied to clipboard! 📋`);
          }}
          onLoadSaveCode={(code?: string) => {
            if (!code) return;
            try {
              const parsed = JSON.parse(atob(code));
              if (parsed && (typeof parsed.worldN === 'number' || typeof parsed.ch === 'number')) {
                applySaveSnapshotToState(parsed);
              } else {
                if (parsed.L) {
                  setPlayerLook((prev) => {
                    const next = { ...prev, ...parsed.L };
                    playerLookRef.current = next;
                    return next;
                  });
                }
                if (typeof parsed.coins === 'number') {
                  coinsRef.current = parsed.coins;
                  setCoins(parsed.coins);
                }
              }
              handleSaveGame(false);
              showToast(`Save loaded into Slot ${currentSlotRef.current}! 📥`);
            } catch (e) {
              showToast('Invalid save code');
            }
          }}
          onNewGame={() => handleStartNewGame(false)}
          currentTrackIndex={currentTrackIdx}
          onSelectTrack={(idx) => {
            setCurrentTrackIdx(idx);
            audio.setTrack(idx);
          }}
        />
      )}

      {/* Pause Menu & Cloud Saves Modal */}
      {activeModal === 'pause' && (
        <PauseMenuModal
          completionPercentage={Math.round(
            (worldRef.current.stars.filter((s) => s.got).length / Math.max(1, worldRef.current.stars.length) +
              worldRef.current.pearls.filter((p) => p.got).length / Math.max(1, worldRef.current.pearls.length) +
              worldRef.current.feathers.filter((f) => f.got).length / Math.max(1, worldRef.current.feathers.length) +
              worldRef.current.quests.filter((q) => q.st === 3).length / Math.max(1, worldRef.current.quests.length)) *
              25
          )}
          coins={coins}
          starsGot={worldRef.current.stars.filter((s) => s.got).length}
          starsTotal={worldRef.current.stars.length}
          pearlsGot={worldRef.current.pearls.filter((p) => p.got).length}
          pearlsTotal={worldRef.current.pearls.length}
          feathersGot={worldRef.current.feathers.filter((f) => f.got).length}
          feathersTotal={worldRef.current.feathers.length}
          ringsGot={worldRef.current.rings.filter((r) => r.got).length}
          ringsTotal={worldRef.current.rings.length}
          questsDone={worldRef.current.quests.filter((q) => q.st === 3).length}
          questsTotal={worldRef.current.quests.length}
          unlockedAchievements={unlockedAchievements}
          fishLog={fishLog}
          onClose={() => setActiveModal('none')}
          onResume={() => setActiveModal('none')}
          onSave={() => handleSaveGame(true)}
          onOpenJournal={() => setActiveModal('journal')}
          onOpenWardrobe={() => setActiveModal('wardrobe')}
          onQuitToTitle={() => {
            handleSaveGame(false);
            setActiveModal('none');
            setGameState('title');
          }}
          currentSlot={currentSlot}
          onStartFreshInSlot={() => handleStartNewGame(false)}
          settings={settings}
          onUpdateSettings={(key, val) => {
            setSettings((prev) => {
              if (key === 'camPreset') {
                alignCameraForPreset(prev.camPreset ?? 0, val);
              }
              const updated = { ...prev, [key]: val };
              try {
                localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(updated));
              } catch {
                // ignore storage quota errors
              }
              return updated;
            });
          }}
          onExportSave={serializeSaveSnapshot}
          onImportSave={(data) => {
            applySaveSnapshotToState(data);
            handleSaveGame(false);
            return true;
          }}
          currentSeason={currentSeason}
          seasonRemainingSec={seasonRemainingSec || SEASON_DURATION_SEC}
          currentWeather={currentWeather}
          currentWeatherId={currentWeather.id}
          weatherRemainingSec={weatherRemainingSec}
          initialTab={pauseInitialTab}
          isTitleScreen={gameState === 'title'}
          onOpenMap={() => setActiveModal('map')}
          onOpenSongWeaver={() => setActiveModal('songweaver')}
          onOpenCottage={() => setActiveModal('cottage')}
          onOpenBottles={() => setActiveModal('bottles')}
          currentTrackIndex={currentTrackIdx}
          onSelectTrack={(idx) => {
            setCurrentTrackIdx(idx);
            audio.setTrack(idx);
          }}
          useTouchUI={resolvedUseTouchUI}
          showKeyboardHints={resolvedShowKeyboardHints}
          hasHardwareKeyboard={device.hasHardwareKeyboard}
          deviceScreenType={device.screenType}
        />
      )}

      {/* Full Interactive Five-Phase World Atlas Modal */}
      {activeModal === 'map' && (
        <WorldMapModal
          terrain={worldRef.current.B}
          underwaterDecor={worldRef.current.UD}
          townMap={worldRef.current.TW}
          skyTerrain={worldRef.current.SB}
          skyDecor={worldRef.current.SD}
          towns={worldRef.current.towns}
          npcs={worldRef.current.npcs}
          hollows={worldRef.current.hollows}
          rings={worldRef.current.rings}
          playerPos={playerPos}
          playerName={playerLook.name}
          currentBiomeName={currentBiomeName}
          stars={worldRef.current.stars}
          pearls={worldRef.current.pearls}
          feathers={worldRef.current.feathers}
          quests={worldRef.current.quests}
          mana={mana}
          season={currentSeason}
          showKeyboardHints={resolvedShowKeyboardHints}
          useTouchUI={resolvedUseTouchUI}
          onTeleportToTown={handleTeleportToTown}
          onClose={() => setActiveModal('none')}
        />
      )}

      {/* Song of Teleportation Fast-Travel Modal */}
      {activeModal === 'teleport' && (
        <TeleportModal
          towns={worldRef.current.towns}
          playerPos={playerPos}
          mana={mana}
          spellCost={MAGIC_SPELLS.find((s) => s.id === 'teleport')?.cost ?? 25}
          showKeyboardHints={resolvedShowKeyboardHints}
          onTeleport={handleTeleportToTown}
          onClose={() => setActiveModal('none')}
        />
      )}

      {/* Messages in a Bottle Modal */}
      {activeModal === 'bottles' && (
        <BottleModal playerName={playerLook.name} onClose={() => setActiveModal('none')} />
      )}

      {/* Meadows Gazette Modal */}
      {activeModal === 'gazette' && (
        <GazetteModal
          onClose={() => setActiveModal('none')}
          activeWeather={currentWeather}
          onEditionSeen={() => setHasNewGazette(false)}
          worldContext={{
            playerName: playerLook.name || 'Mochi',
            currentBiomeName,
            starsGot: worldRef.current.stars.filter((s) => s.got).length,
            pearlsGot: worldRef.current.pearls.filter((p) => p.got).length,
            feathersGot: worldRef.current.feathers.filter((f) => f.got).length,
            friendsGot: worldRef.current.npcs.filter((n) => n.fr && !n.tree).length,
            visitedTownsCount: worldRef.current.towns.filter((t) => t.vis === 1).length,
            currentChapter,
          }}
          coins={coins}
          onSpendCoins={(amount, reason) => {
            if (coins < amount) {
              showToast(`Need ${amount} coins — try the Daily Press Riddle or explore for gems!`);
              return false;
            }
            setCoins((c) => c - amount);
            audio.chime();
            showToast(`🗞️ ${reason} (-${amount} coins)`);
            return true;
          }}
          onEarnCoins={(amount, reason) => {
            setCoins((c) => c + amount);
            setTotalCoins((c) => c + amount);
            audio.chime();
            showToast(`🪙 ${reason}!`);
          }}
          library={gazetteLibrary}
          onSaveToLibrary={(item) => {
            setGazetteLibrary((prev) => {
              const filtered = prev.filter((p) => p.id !== item.id);
              const next = [item, ...filtered];
              saveGazetteLibrary(next);
              return next;
            });
          }}
          onToggleKeepLibraryItem={(id) => {
            setGazetteLibrary((prev) => {
              const next = prev.map((item) =>
                item.id === id ? { ...item, kept: !item.kept } : item
              );
              saveGazetteLibrary(next);
              const toggled = next.find((item) => item.id === id);
              if (toggled) {
                showToast(
                  toggled.kept
                    ? `★ Marked "${toggled.title}" to Keep in your Library`
                    : `Removed Keep pin from "${toggled.title}"`
                );
              }
              return next;
            });
          }}
          onDeleteLibraryItem={(id) => {
            setGazetteLibrary((prev) => {
              const next = prev.filter((item) => item.id !== id);
              saveGazetteLibrary(next);
              return next;
            });
            showToast('Removed item from Meadows Gazette Library');
          }}
          onRestoreLibraryItem={(item) => {
            setGazetteLibrary((prev) => {
              if (prev.some((p) => p.id === item.id)) return prev;
              const next = [item, ...prev];
              saveGazetteLibrary(next);
              return next;
            });
            showToast(`Restored "${item.title}" to Library!`);
          }}
          onClearUnkeptLibraryItems={() => {
            setGazetteLibrary((prev) => {
              const next = prev.filter((item) => item.kept);
              saveGazetteLibrary(next);
              return next;
            });
            showToast('Cleared unkept items from Gazette Library');
          }}
        />
      )}

      {/* 3D Shoreline Fishing Dock HUD */}
      {activeModal === 'fishing' && (
        <FishingMinigame
          hasSturdyRod={Boolean(upgrades.rod)}
          is3D={is3DActive}
          isGlowdeep={Boolean(activeFishingSpotRef.current?.isGlowdeep || playerPos.glowdeep)}
          spotLabel={activeFishingSpotRef.current?.spotLabel || 'Waterside Ledge'}
          showKeyboardHints={resolvedShowKeyboardHints}
          useTouchUI={resolvedUseTouchUI}
          onSyncFishingState={(nextState) => {
            fishingLiveStateRef.current = nextState;
          }}
          onCatchFish={(fishName, coinsEarned) => {
            setFishLog((prev) => {
              const next = { ...prev, [fishName]: (prev[fishName] || 0) + 1 };
              fishLogRef.current = next;
              return next;
            });
            setCoins((c) => c + Math.round(coinsEarned * (upgrades.clover ? 1.5 : 1)));
            setTotalCoins((c) => c + coinsEarned);
            checkAchFnRef.current();
            // Spawn celebratory splash & star sparkles in 3D world
            const W = worldRef.current;
            const spot = activeFishingSpotRef.current;
            const px = (spot ? spot.ledgeTx : W.player.x / T) * T;
            const py = (spot ? spot.ledgeTz : W.player.y / T) * T;
            for (let p = 0; p < 18 && W.particles.length < 240; p++) {
              const ang = (p / 18) * Math.PI * 2;
              const spd = 35 + Math.random() * 55;
              W.particles.push({
                x: px,
                y: py,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                z: 18,
                vz: 50 + Math.random() * 65,
                c: p % 2 === 0 ? '#ffd23f' : '#8fd5ff',
                l: 0.95,
                maxL: 0.95,
                shape: p % 3 === 0 ? 'heart' : 'spark',
                size: 1.05,
              });
            }
          }}
          onClose={() => {
            fishingLiveStateRef.current = { mode: 'idle', reelProgress: 0 };
            activeFishingSpotRef.current = null;
            setActiveModal('none');
          }}
        />
      )}

      {/* Song Weaver Composer Tool */}
      {activeModal === 'songweaver' && (
        <SongWeaverModal
          onClose={() => setActiveModal('none')}
          initialNotes={cottageState.musicBoxSong}
          onSaveToMusicBox={(notes: number[]) => {
            setCottageState((prev) => ({ ...prev, musicBoxSong: notes }));
            if (!unlockedAchievementsRef.current.includes('song_weaver')) {
              setUnlockedAchievements((prev) => {
                const next = prev.includes('song_weaver') ? prev : [...prev, 'song_weaver'];
                unlockedAchievementsRef.current = next;
                return next;
              });
              const swAch = ACHIEVEMENTS.find((a) => a.id === 'song_weaver');
              if (swAch) {
                enqueueMilestone({
                  id: 'ach-song_weaver',
                  kind: 'achievement',
                  icon: swAch.icon,
                  eyebrow: 'Achievement Unlocked · +15 🪙',
                  title: swAch.title,
                  subtitle: swAch.desc,
                });
                setCoins((c) => c + 15);
                setTotalCoins((c) => c + 15);
              }
            }
            showToast('Pentatonic melody saved to your Moonlit Music Box! 🎶');
          }}
        />
      )}

      {/* Player Cozy Multi-Room 3D House & Mochi Hamlet Modal / Drawer */}
      {activeModal === 'cottage' && (
        <CottageModal
          cottage={cottageState}
          hamletResidents={hamletResidents}
          playerLook={playerLook}
          activeWeather={currentWeather}
          fishLog={fishLog}
          stamina={stamina}
          mana={mana}
          coins={coins}
          inHouse3D={playerPos.house}
          currentRoom3D={playerPos.house ? getHouseRoomAt(playerPos.x, playerPos.y, playerPos.houseFloorY ?? 0) : undefined}
          onSelectRoom3D={jumpToHouseRoom3D}
          onEnterHouse3D={is3DActive ? () => enterHouse3D() : undefined}
          onUpdateCottage={(updated: Partial<CottageState>) => {
            setCottageState((prev) => {
              const next = { ...prev, ...updated };
              cottageStateRef.current = next;
              return next;
            });
            checkAchFnRef.current();
          }}
          onSpendCoins={(amount, reason) => {
            if (coins < amount) {
              showToast(`Need ${amount} coins for ${reason} — harvest sunroom flowers or explore for gems!`);
              return false;
            }
            setCoins((c) => c - amount);
            showToast(`🪙 ${reason} (-${amount} coins)`);
            return true;
          }}
          onEarnCoins={(amount, reason) => {
            setCoins((c) => c + amount);
            setTotalCoins((c) => c + amount);
            audio.chime();
            showToast(`🪙 ${reason} (+${amount} coins)`);
          }}
          onRestRestore={() => {
            const W = worldRef.current;
            W.player.st = 100;
            W.player.mp = 100;
            W.player.o2 = 100;
            setStamina(100);
            setMana(100);
            setAir(100);
            audio.chime();
            showToast('🛏️ Rested in your patchwork bed — Stamina, Mana & Air 100% restored!');
          }}
          onRestoreVitals={(stDelta, mpDelta, message) => {
            const W = worldRef.current;
            if (stDelta > 0) {
              W.player.st = Math.min(100, W.player.st + stDelta);
              setStamina(Math.round(W.player.st));
            }
            if (mpDelta > 0) {
              W.player.mp = Math.min(100, W.player.mp + mpDelta);
              setMana(Math.round(W.player.mp));
            }
            audio.chime();
            showToast(message);
          }}
          onInviteToHamlet={(npcName: string) => {
            if (hamletResidentsRef.current.some((r) => r.npcName === npcName)) return;
            const nextResident: HamletResident = {
              npcName,
              houseX: WORLD_ANCHORS.towns.mochiHamlet.tx - 10 + Math.floor(Math.random() * 20),
              houseY: WORLD_ANCHORS.towns.mochiHamlet.ty - 8 + Math.floor(Math.random() * 16),
              dialogue: `Happy to move to Mochi Hamlet on Lantern Isle!`,
            };
            setHamletResidents((prev) => {
              const next = [...prev, nextResident];
              hamletResidentsRef.current = next;
              return next;
            });
            checkAchFnRef.current();
            showToast(`${npcName} has moved to Mochi Hamlet! 🏘️`);
          }}
          onOpenSongWeaver={() => setActiveModal('songweaver')}
          onOpenWardrobe={() => setActiveModal('wardrobe')}
          onPlayMusicBox={() => {
            audio.playMusicBox(cottageState.musicBoxSong);
            if (!unlockedAchievementsRef.current.includes('song_weaver')) {
              setUnlockedAchievements((prev) => {
                const next = prev.includes('song_weaver') ? prev : [...prev, 'song_weaver'];
                unlockedAchievementsRef.current = next;
                return next;
              });
              const swAch = ACHIEVEMENTS.find((a) => a.id === 'song_weaver');
              if (swAch) {
                enqueueMilestone({
                  id: 'ach-song_weaver',
                  kind: 'achievement',
                  icon: swAch.icon,
                  eyebrow: 'Achievement Unlocked · +15 🪙',
                  title: swAch.title,
                  subtitle: swAch.desc,
                });
                setCoins((c) => c + 15);
                setTotalCoins((c) => c + 15);
              }
            }
            showToast('Music box is chiming your melody! 🎶');
          }}
          onStepOutside={exitHouse3D}
          onTriggerHouseAction={handleHouseAction}
          activeHousePoseMode={housePose?.mode ?? null}
          showKeyboardHints={resolvedShowKeyboardHints}
          useTouchUI={resolvedUseTouchUI}
          onClose={() => setActiveModal('none')}
        />
      )}

      {/* 3D Observatory Brass Telescope Sky & Celestial Eyepiece Modal */}
      {activeModal === 'telescope' && (
        <TelescopeSkyModal
          playerName={playerLook.name || 'Mochi'}
          worldTimeSec={worldRef.current.time}
          nightCycleEnabled={Boolean(settings.night)}
          season={currentSeason}
          weatherId={currentWeather.id}
          initialAzimuthDeg={worldRef.current.houseLiveEffects.telescopeAzimuth ?? 38}
          initialAltitudeDeg={worldRef.current.houseLiveEffects.telescopeAltitude ?? 32}
          discoveredIds={cottageState.telescopeDiscoveries || []}
          onAimChange={(az, alt) => {
            const W = worldRef.current;
            W.houseLiveEffects.telescopeAzimuth = az;
            W.houseLiveEffects.telescopeAltitude = alt;
            W.houseLiveEffects.telescopeGazeUntil = Date.now() + 60000;
          }}
          onDiscoverCelestial={(target: CelestialTarget) => {
            const W = worldRef.current;
            const prev = cottageStateRef.current.telescopeDiscoveries || [];
            if (prev.includes(target.id)) return;
            setCottageState((curr) => {
              const curIds = curr.telescopeDiscoveries || [];
              if (curIds.includes(target.id)) return curr;
              const next = { ...curr, telescopeDiscoveries: [...curIds, target.id] };
              cottageStateRef.current = next;
              return next;
            });
            W.player.mp = Math.min(100, W.player.mp + 15);
            setMana(Math.round(W.player.mp));
            setCoins((c) => c + 8);
            setTotalCoins((c) => c + 8);
            audio.chime();
            showToast(`${target.icon} Discovered ${target.name} in the 3D Sky (+15% ✨, +8 🪙)!`);
          }}
          onClose={() => {
            setActiveModal('none');
            if (worldRef.current.player.housePose?.mode === 'stargaze') {
              standUpFromHousePose(true);
            }
          }}
        />
      )}

      {/* Real-Time Interactive 3D Mirror Reflection Modal */}
      {activeModal === 'mirror' && (
        <MirrorModal
          playerLook={playerLook}
          mirrorKind={mirrorKind}
          onFreshenUp={() => {
            const W = worldRef.current;
            W.houseLiveEffects.mirrorSplashUntil = Date.now() + 4500;
            W.player.st = Math.min(100, W.player.st + 8);
            W.player.mp = Math.min(100, W.player.mp + 8);
            setStamina(Math.round(W.player.st));
            setMana(Math.round(W.player.mp));
            audio.chime();
            showToast('✨ Freshened whiskers & sparkling clean in the mirror (+8% ⚡ & +8% ✨)!');
          }}
          onOpenWardrobe={() => setActiveModal('wardrobe')}
          onClose={() => setActiveModal('none')}
        />
      )}

      {/* Cutscene Overlay */}
      {activeCutscene && (
        <CutsceneOverlay
          key={activeCutsceneKey || 'cutscene'}
          slides={activeCutscene}
          playerLook={playerLook}
          season={currentSeason}
          showKeyboardHints={resolvedShowKeyboardHints}
          useTouchUI={resolvedUseTouchUI}
          getNpcLook={(name) => {
            const found = worldRef.current.npcs.find((n) => n.n === name);
            if (!found) return null;
            return {
              sp: found.sp,
              col: found.col,
              c2: '',
              ac: '#ff7aa8',
              hat: found.hat,
              eyes: 0,
              mouth: 0,
              pat: 0,
              out: 0,
              face: 0,
              aura: 0,
              name: found.n,
            };
          }}
          onFinish={finishActiveCutscene}
        />
      )}

    </div>
  );
}
