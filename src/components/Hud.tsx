/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { MAGIC_SPELLS, SeasonId, WeatherConfig } from '../game/constants';
import { SEASON_THEMES, normalizeSeasonId } from '../game/seasons';
import { getSeasonalSpellVariant } from '../game/seasonalSpells';
import { getMerfolkSpellVariant } from '../game/merfolkSpells';
import { getSkySpellVariant } from '../game/skySpells';
import { WeatherEffectBadges } from './WeatherEffectBadges';
import { multiTouchTap } from '../utils/touchTap';

export interface QuestTrackerSideQuest {
  title: string;
  detail: string;
  current: number;
  target: number;
  ready?: boolean;
}

export interface QuestTrackerData {
  chapterNum: number;
  chapterTitle: string;
  actLabel: string;
  objective: string;
  locationHint: string;
  progressCurrent: number;
  progressTarget: number;
  progressUnit: string;
  everlightMode?: boolean;
  activeSideQuest?: QuestTrackerSideQuest | null;
  stepIndex?: number;
  stepTotal?: number;
  targetNpc?: string;
  openWorldNote?: string;
}

export interface HumanStorylineEntry {
  id: string;
  name: string;
  genderLabel: 'Male' | 'Female';
  role: string;
  town: string;
  realm: string;
  layer: number;
  met: boolean;
  isFriend: boolean;
  topicsHeard: number;
  topicsTotal: number;
  storyBeat: string;
  distanceM: number;
  sameLayer: boolean;
  x: number;
  y: number;
  color: string;
}

export interface CooperativeTaskEntry {
  id: string;
  kind: 'quest' | 'town_request';
  title: string;
  partnerName: string;
  townOrRealm: string;
  description: string;
  current: number;
  target: number;
  unitLabel: string;
  ready: boolean;
  completed: boolean;
  rewardText?: string;
  layer: number;
  sameLayer: boolean;
  x?: number;
  y?: number;
}

export interface WayfinderPinTarget {
  id: string;
  label: string;
  icon: string;
  x: number;
  y: number;
  layer: number;
  realmName: string;
  color?: string;
  npcName?: string;
}

interface HudProps {
  biomeName: string;
  starsGot: number;
  starsTotal: number;
  pearlsGot: number;
  pearlsTotal: number;
  feathersGot: number;
  feathersTotal: number;
  heartsGot: number;
  heartsTotal: number;
  skyHeartsGot: number;
  questsDone: number;
  questsTotal: number;
  coins: number;
  objectiveText: string;
  stamina: number;
  air: number;
  mana: number;
  isDiving: boolean;
  isSwimming?: boolean;
  isSailing?: boolean;
  isFlying?: boolean;
  isSky: boolean;
  canDive: boolean;
  canSail?: boolean;
  canFish: boolean;
  nearNpc: boolean;
  currentChapter: number;
  merfolkUnlocked?: boolean;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  onCastSpell: (idx: number) => void;
  onDive: () => void;
  onSail?: () => void;
  canFlightTravel?: boolean;
  flightMenuToggle?: number;
  onFlightAction?: (action: 'ground_fly' | 'land' | 'to_sky' | 'to_ground') => void;
  onTalk: () => void;
  onFish: () => void;
  onToggleMusic: () => void;
  onOpenMap: () => void;
  onOpenJournal: () => void;
  onOpenPause: () => void;
  onOpenGazette: () => void;
  musicIcon: string;
  hasCustomMusic: boolean;
  weather?: {
    id: string;
    name: string;
    icon: string;
    description: string;
    ambientMessage?: string;
    effectBadges?: WeatherConfig['effectBadges'];
  };
  season?: SeasonId;
  seasonRemainingSec?: number;
  isTouch?: boolean;
  isPhone?: boolean;
  isTablet?: boolean;
  isLandscapePhone?: boolean;
  isPortraitPhone?: boolean;
  isCompactPhone?: boolean;
  isShortHeight?: boolean;
  useTouchUI?: boolean;
  showKeyboardHints?: boolean;
  activeSpells?: Record<string, boolean>;
  isGlowdeep?: boolean;
  isMoonRoad?: boolean;
  nearbyPortal?: { label: string; icon: string; locked?: boolean } | null;
  onUsePortal?: () => void;
  hasNewGazette?: boolean;
  is3D?: boolean;
  cameraPresetLabel?: string;
  cameraPresetIdx?: number;
  onCycleCamera?: () => void;
  onSelectCameraPreset?: (idx: number) => void;
  questTracker?: QuestTrackerData;
  achievementsUnlocked?: number;
  achievementsTotal?: number;
  onOpenAchievements?: () => void;
  canSingDawnDuet?: boolean;
  onSingDawnDuet?: () => void;
  nearbyTownAction?: {
    kind: 'market' | 'board' | 'bench' | 'bistro' | 'well' | 'fountain' | 'signpost' | 'flower_cart' | 'lantern' | 'stand_up';
    townName: string;
    label: string;
    icon: string;
    shortLabel?: string;
  } | null;
  onTownInteract?: () => void;
  isFishing?: boolean;
  wayfinder?: {
    label: string;
    icon: string;
    distanceM: number;
    relBearingRad: number;
  } | null;
  spellComboStreak?: number;
  humanStorylines?: HumanStorylineEntry[];
  cooperativeTasks?: CooperativeTaskEntry[];
  trackedTargetId?: string | null;
  onTrackQuestTarget?: (target: WayfinderPinTarget | null) => void;
  storyFocusOn?: boolean;
  onToggleStoryFocus?: () => void;
}

export const Hud: React.FC<HudProps> = React.memo(({
  biomeName,
  starsGot,
  starsTotal,
  pearlsGot,
  pearlsTotal,
  feathersGot,
  feathersTotal,
  heartsGot,
  heartsTotal,
  skyHeartsGot,
  questsDone,
  questsTotal,
  coins,
  objectiveText,
  stamina,
  air,
  mana,
  isDiving,
  isSwimming = false,
  isSailing = false,
  isFlying = false,
  isSky,
  canDive,
  canSail = false,
  canFish,
  isFishing = false,
  nearNpc,
  currentChapter,
  merfolkUnlocked = false,
  minimapRef,
  onCastSpell,
  onDive,
  onSail,
  canFlightTravel = false,
  flightMenuToggle = 0,
  onFlightAction,
  onTalk,
  onFish,
  onToggleMusic,
  onOpenMap,
  onOpenJournal,
  onOpenPause,
  onOpenGazette,
  musicIcon,
  weather,
  season = 'spring',
  seasonRemainingSec,
  isTouch = false,
  isPhone = false,
  isTablet = false,
  isLandscapePhone = false,
  isPortraitPhone = false,
  isCompactPhone = false,
  isShortHeight = false,
  useTouchUI: useTouchUIProp,
  showKeyboardHints: showKeyboardHintsProp,
  activeSpells = {},
  isGlowdeep = false,
  isMoonRoad = false,
  nearbyPortal = null,
  onUsePortal,
  hasNewGazette = false,
  is3D = false,
  cameraPresetLabel = 'Adventure 3rd',
  cameraPresetIdx = 0,
  onCycleCamera,
  onSelectCameraPreset,
  questTracker,
  achievementsUnlocked = 0,
  nearbyTownAction = null,
  onTownInteract,
  achievementsTotal = 20,
  onOpenAchievements,
  canSingDawnDuet = false,
  onSingDawnDuet,
  wayfinder = null,
  spellComboStreak = 0,
  humanStorylines = [],
  cooperativeTasks = [],
  trackedTargetId = null,
  onTrackQuestTarget,
  storyFocusOn = true,
  onToggleStoryFocus,
}) => {
  const useTouchUI = useTouchUIProp ?? isTouch;
  const showKeyboardHints = showKeyboardHintsProp ?? !useTouchUI;
  const isCompactHud = isLandscapePhone || isPortraitPhone || isPhone || isShortHeight;
  const [minimapCollapsed, setMinimapCollapsed] = useState(() => isPhone || isLandscapePhone || isPortraitPhone || (isTablet && isShortHeight));
  const [trackerCollapsed, setTrackerCollapsed] = useState(() => isPhone || isLandscapePhone || isPortraitPhone || isTablet);
  const [charLogCollapsed, setCharLogCollapsed] = useState(() => isPhone || isLandscapePhone || isPortraitPhone || isTablet);
  const [charLogTab, setCharLogTab] = useState<'all' | 'humans' | 'coop'>('all');
  const [statusCollapsed, setStatusCollapsed] = useState(() => isCompactPhone || isPortraitPhone);
  const [spellsCollapsed, setSpellsCollapsed] = useState(() => isTablet && isShortHeight);
  const [camMenuOpen, setCamMenuOpen] = useState(false);
  const [flightMenuOpen, setFlightMenuOpen] = useState(false);
  const lastFlightToggleRef = React.useRef(flightMenuToggle);
  React.useEffect(() => {
    if (flightMenuToggle !== lastFlightToggleRef.current) {
      lastFlightToggleRef.current = flightMenuToggle;
      if (canFlightTravel) {
        if (isSky) {
          onFlightAction?.('to_ground');
          setFlightMenuOpen(false);
        } else {
          setFlightMenuOpen((v) => !v);
        }
      }
    }
  }, [flightMenuToggle, canFlightTravel, isSky, onFlightAction]);
  React.useEffect(() => {
    if (!canFlightTravel && flightMenuOpen) setFlightMenuOpen(false);
  }, [canFlightTravel, flightMenuOpen]);

  const camShortBadge =
    cameraPresetIdx === 3
      ? '1st'
      : cameraPresetIdx === 4
      ? '3rd ▸'
      : cameraPresetIdx === 5
      ? '3rd ◂'
      : cameraPresetIdx === 1
      ? 'Shoulder'
      : cameraPresetIdx === 2
      ? 'Panorama'
      : '3rd';

  useEffect(() => {
    setMinimapCollapsed(isPhone || isLandscapePhone || isPortraitPhone || (isTablet && isShortHeight));
    setTrackerCollapsed(isPhone || isLandscapePhone || isPortraitPhone || isTablet);
    setCharLogCollapsed(isPhone || isLandscapePhone || isPortraitPhone || isTablet);
    if (isCompactPhone || isPortraitPhone) setStatusCollapsed(true);
    setSpellsCollapsed(isTablet && isShortHeight);
  }, [isPhone, isLandscapePhone, isPortraitPhone, isCompactPhone, isTablet, isShortHeight]);

  const renderGazetteButton = (sizeClass: string) => (
    <button
      type="button"
      {...multiTouchTap(onOpenGazette)}
      title={hasNewGazette ? 'Meadows Gazette — Fresh Edition Available' : 'Island Gazette Newspaper'}
      aria-label={hasNewGazette ? 'Open Meadows Gazette (New edition available)' : 'Open Meadows Gazette'}
      className={`relative ${sizeClass} touch-none rounded-lg flex items-center justify-center cursor-pointer transition-all hover:bg-white/10 active:scale-95 shrink-0 ${
        hasNewGazette
          ? 'ring-1 ring-[#e6c36e] bg-[#e6c36e]/15 text-[var(--fg)]'
          : 'text-[var(--fg)]'
      }`}
    >
      <span className="text-sm">📰</span>
      {hasNewGazette && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-xs bg-[#e6c36e] ring-1 ring-[#131522]"
        />
      )}
    </button>
  );

  const dockBtnSize = isLandscapePhone || isPortraitPhone || isCompactPhone
    ? 'w-8 h-8 text-sm'
    : isPhone
    ? 'w-8.5 h-8.5 text-sm'
    : 'w-9 h-9 text-base';

  return (
    <div id="hud-container" className="fixed inset-0 pointer-events-none select-none z-10">
      {/* Top Center: Compact AAA Wayfinder Compass Ribbon */}
      {(wayfinder || spellComboStreak >= 2) && !isFishing && !isLandscapePhone && !isCompactPhone && (
        <div className="fixed left-1/2 -translate-x-1/2 top-2 sm:top-3 pt-safe pointer-events-none hidden md:flex items-center gap-2 z-10">
          {wayfinder && (
            <div
              title={`Tracking: ${wayfinder.label} (${Math.round(wayfinder.distanceM)}m)`}
              className="storybook-panel rounded-xl px-3 py-1.5 flex items-center gap-2.5 text-[var(--fg)] max-w-[280px]"
            >
              <span
                className="w-5 h-5 rounded-md bg-[var(--bd)]/28 flex items-center justify-center shrink-0"
                style={{ transform: `rotate(${wayfinder.relBearingRad.toFixed(3)}rad)` }}
              >
                <svg viewBox="0 0 24 24" className="w-3 h-3 text-[#c89b3c] dark:text-[#e6c36e]" fill="currentColor" aria-hidden="true">
                  <path d="M12 3l6 15.5-6-3.2L6 18.5 12 3z" />
                </svg>
              </span>
              <span className="text-xs leading-none shrink-0">{wayfinder.icon}</span>
              <span className="text-[11px] font-bold tracking-wide truncate">{wayfinder.label}</span>
              <span className="text-[10.5px] font-mono-num font-bold text-[#b88628] dark:text-[#e6c36e] shrink-0">
                {Math.round(wayfinder.distanceM)}m
              </span>
            </div>
          )}
          {spellComboStreak >= 2 && (
            <div className="storybook-panel border-[#e6c36e]/65! rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 text-[11px] font-mono-num font-bold text-[#b88628] dark:text-[#e6c36e]">
              <span>COMBO</span>
              <span>×{spellComboStreak}</span>
            </div>
          )}
        </div>
      )}

      {/* Top Left: Telemetry, Vitals & Quest Tracker */}
      <div
        className={`absolute flex flex-col gap-1.5 pointer-events-auto ${
          isLandscapePhone
            ? 'left-[max(0.5rem,env(safe-area-inset-left,0px))] top-[max(0.45rem,env(safe-area-inset-top,0px))] max-w-[44vw]'
            : isPortraitPhone
            ? 'left-[max(0.5rem,env(safe-area-inset-left,0px))] top-[max(0.5rem,env(safe-area-inset-top,0px))] max-w-[calc(100vw-8.75rem)]'
            : isCompactPhone
            ? 'left-[max(0.5rem,env(safe-area-inset-left,0px))] top-[max(0.45rem,env(safe-area-inset-top,0px))] max-w-[calc(100vw-8.5rem)]'
            : isPhone
            ? 'left-[max(0.5rem,env(safe-area-inset-left,0px))] top-[max(0.5rem,env(safe-area-inset-top,0px))] max-w-[calc(100vw-9rem)]'
            : isTablet
            ? 'left-[max(0.75rem,env(safe-area-inset-left,0px))] top-[max(0.75rem,env(safe-area-inset-top,0px))] max-w-[272px]'
            : 'left-[max(0.75rem,env(safe-area-inset-left,0px))] top-[max(0.75rem,env(safe-area-inset-top,0px))] max-w-[336px]'
        }`}
      >
        {statusCollapsed ? (
          <button
            type="button"
            {...multiTouchTap(() => setStatusCollapsed(false))}
            title="Expand Status & Vitals"
            aria-label="Expand Status and Vitals panel"
            className="storybook-panel touch-none rounded-xl px-2.5 py-1 flex items-center justify-between gap-2 text-[var(--fg)] cursor-pointer hover:border-[#e6c36e]/65 transition-colors w-fit max-w-full"
          >
            <span className="flex items-center gap-1.5 min-w-0 text-[10.5px] font-bold">
              <span className="truncate font-display text-[var(--fg)]">{biomeName}</span>
              <span aria-hidden="true" className="opacity-35">·</span>
              <span className="text-[#b88628] dark:text-[#e6c36e] shrink-0 font-mono-num">{coins}c</span>
              <span aria-hidden="true" className="opacity-35">·</span>
              <span className="text-[#2f9653] dark:text-[#74d491] shrink-0 font-mono-num">{Math.round(stamina)}%</span>
              {(isDiving || air < 100) && (
                <span
                  className={`shrink-0 font-mono-num ${
                    isDiving && merfolkUnlocked
                      ? 'text-[#0e9fb5] dark:text-[#67e8f9]'
                      : air < 30
                      ? 'text-[#d94646] dark:text-[#ff8585] animate-pulse'
                      : 'text-[#2b8be0] dark:text-[#7de0ff]'
                  }`}
                >
                  {isDiving && merfolkUnlocked ? '∞ O₂' : `${Math.round(air)}%`}
                </span>
              )}
              <span className="text-[#7e58d6] dark:text-[#bea2ff] shrink-0 font-mono-num">{Math.round(mana)}%</span>
            </span>
            <span className="text-[9px] opacity-65 shrink-0">▾</span>
          </button>
        ) : (
        <div
          className={`storybook-panel rounded-xl text-[var(--fg)] ${
            isCompactHud ? 'px-2.5 py-1.5 flex flex-col gap-1' : 'p-2.5 sm:p-3 flex flex-col gap-1.5'
          }`}
        >
          {/* Header Row: Biome & Season */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-bold truncate flex items-center gap-1.5 min-w-0">
              <span className="w-1.5 h-1.5 rounded-xs bg-[#c89b3c] dark:bg-[#e6c36e] shrink-0" aria-hidden="true" />
              <span
                className={`font-display font-bold text-[var(--fg)] truncate ${
                  isLandscapePhone ? 'text-xs' : 'text-xs sm:text-[13.5px]'
                }`}
              >
                {biomeName}
              </span>
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              {(() => {
                const activeSeasonTheme = SEASON_THEMES[normalizeSeasonId(season)];
                const remText =
                  typeof seasonRemainingSec === 'number'
                    ? ` · Next in ${Math.floor(seasonRemainingSec / 60)}m ${seasonRemainingSec % 60}s`
                    : '';
                return (
                  <span
                    title={`${activeSeasonTheme.name} (${activeSeasonTheme.subtitle}) — Shifts periodically${remText}`}
                    className="text-[var(--fg)]/75 text-[10px] font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <span>{activeSeasonTheme.icon}</span>
                    <span className={isLandscapePhone || isPhone ? 'hidden md:inline' : 'hidden sm:inline'}>
                      {activeSeasonTheme.name}
                    </span>
                  </span>
                );
              })()}
              <button
                type="button"
                {...multiTouchTap(() => setStatusCollapsed(true))}
                title="Minimize Status & Vitals"
                aria-label="Minimize Status and Vitals panel"
                className="w-5 h-5 touch-none rounded-md storybook-well hover:border-[#e6c36e]/70 text-[10px] font-bold flex items-center justify-center cursor-pointer transition-colors shrink-0 opacity-75 hover:opacity-100"
              >
                —
              </button>
            </div>
          </div>

          {/* Ambient Weather Line */}
          {weather && !isLandscapePhone && !isPhone && (() => {
            const rawMsg = (weather.ambientMessage || weather.name).trim();
            const cleanMsg =
              rawMsg.endsWith(weather.icon)
                ? rawMsg.slice(0, rawMsg.length - weather.icon.length).trim()
                : rawMsg;
            const effectSummary = weather.effectBadges?.length
              ? ` | Effects: ${weather.effectBadges.map((b) => `${b.label} ${b.delta}`).join(', ')}`
              : '';
            return (
              <div
                title={`${weather.name}: ${weather.description}${effectSummary}`}
                className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg storybook-well min-w-0"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] shrink-0 leading-none">{weather.icon}</span>
                  <span className="text-[10px] font-semibold text-[var(--fg)]/85 truncate">
                    {cleanMsg}
                  </span>
                </div>
                <WeatherEffectBadges
                  badges={weather.effectBadges}
                  compact={isTablet || isShortHeight}
                />
              </div>
            );
          })()}

          {/* Unboxed Resource Telemetry Row */}
          {isCompactHud ? (
            <div className="flex items-center gap-2 text-[10.5px] font-mono-num font-bold opacity-90 overflow-x-auto scrollbar-none">
              <span title="Star Gems">✨{starsGot}/{starsTotal}</span>
              <span title="Sea Pearls">🐚{pearlsGot}/{pearlsTotal}</span>
              <span className="text-[#b88628] dark:text-[#e6c36e]" title="Island Coins">🪙{coins}</span>
              <span className="text-[#c8466c] dark:text-[#ff85a8]" title="Hearts">❤{heartsGot}/{heartsTotal}</span>
            </div>
          ) : (
            <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] font-mono-num font-semibold text-[var(--fg)]/90">
              <span className="flex items-center gap-1" title="Star Gems Collected">
                <span>✨</span>
                <span>{starsGot}/{starsTotal}</span>
              </span>
              <span aria-hidden="true" className="opacity-30">·</span>
              <span className="flex items-center gap-1" title="Sea Pearls Collected">
                <span>🐚</span>
                <span>{pearlsGot}/{pearlsTotal}</span>
              </span>
              {(isSky || feathersGot > 0) && (
                <>
                  <span aria-hidden="true" className="opacity-30">·</span>
                  <span className="flex items-center gap-1" title="Cloud Feathers">
                    <span>🪶</span>
                    <span>{feathersGot}/{feathersTotal}</span>
                  </span>
                </>
              )}
              <span aria-hidden="true" className="opacity-30">·</span>
              <span className="flex items-center gap-1 text-[#b88628] dark:text-[#e6c36e]" title="Island Coins">
                <span>🪙</span>
                <span>{coins}</span>
              </span>
              <span aria-hidden="true" className="opacity-30">·</span>
              <span className="flex items-center gap-1 text-[#c8466c] dark:text-[#ff85a8]" title="Heart Friendships">
                <span>❤</span>
                <span>{heartsGot}/{heartsTotal}{skyHeartsGot ? ` (☁${skyHeartsGot})` : ''}</span>
              </span>
            </div>
          )}

          {/* AAA Precision Notched Vitals Gauges */}
          {isCompactHud ? (
            <div className="flex items-center gap-2 pt-0.5">
              <div className="flex items-center gap-1 flex-1 min-w-0">
                <span className="text-[9px] font-mono-num font-bold opacity-75">ST</span>
                <div className="flex-1 h-1.5 rounded-sm bg-black/20 dark:bg-black/45 overflow-hidden">
                  <div
                    className="h-full bg-linear-to-r from-[#459c62] to-[#74d491] transition-all duration-100"
                    style={{ width: `${stamina}%` }}
                  />
                </div>
              </div>
              {(isDiving || air < 100) && (
                <div
                  className="flex items-center gap-1 flex-1 min-w-0"
                  title={
                    isDiving && merfolkUnlocked
                      ? 'Breathing freely underwater in Merfolk form'
                      : 'Breath meter — refill at Bubble Domes or surface'
                  }
                >
                  <span
                    className={`text-[9px] font-mono-num font-bold ${
                      isDiving && merfolkUnlocked
                        ? 'text-[#0e9fb5] dark:text-[#67e8f9]'
                        : air < 30
                        ? 'text-[#d94646] dark:text-[#ff8585]'
                        : 'text-[#2b8be0] dark:text-[#7de0ff]'
                    }`}
                  >
                    {isDiving && merfolkUnlocked ? 'O2 ∞' : 'O2'}
                  </span>
                  <div className="flex-1 h-1.5 rounded-sm bg-black/20 dark:bg-black/45 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        isDiving && merfolkUnlocked
                          ? 'bg-linear-to-r from-[#0891b2] to-[#67e8f9]'
                          : air < 30
                          ? 'bg-linear-to-r from-[#c43a3a] to-[#ff7d7d]'
                          : 'bg-linear-to-r from-[#2e7fa8] to-[#67d4ff]'
                      }`}
                      style={{ width: `${isDiving && merfolkUnlocked ? 100 : air}%` }}
                    />
                  </div>
                </div>
              )}
              <div className="flex items-center gap-1 flex-1 min-w-0">
                <span className="text-[9px] font-mono-num font-bold text-[#7e58d6] dark:text-[#bea2ff]">MP</span>
                <div className="flex-1 h-1.5 rounded-sm bg-black/20 dark:bg-black/45 overflow-hidden">
                  <div
                    className="h-full bg-linear-to-r from-[#6e52c4] to-[#bea2ff] transition-all duration-100"
                    style={{ width: `${mana}%` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center gap-2">
                <span className="text-[9.5px] font-mono-num font-bold w-6 opacity-75">ST</span>
                <div className="relative flex-1 h-2 rounded-sm bg-black/15 dark:bg-black/50 border border-[var(--bd)]/35 overflow-hidden">
                  <div
                    className="h-full bg-linear-to-r from-[#3f915b] via-[#5bb87a] to-[#87e0a4] transition-all duration-100"
                    style={{ width: `${stamina}%` }}
                  />
                  <div className="pointer-events-none absolute inset-0 flex justify-evenly opacity-25">
                    <span className="w-[1px] h-full bg-white" />
                    <span className="w-[1px] h-full bg-white" />
                    <span className="w-[1px] h-full bg-white" />
                  </div>
                </div>
                <span className="text-[9.5px] font-mono-num font-semibold w-7 text-right opacity-75">
                  {Math.round(stamina)}
                </span>
              </div>

              {(isDiving || air < 100) && (
                <div
                  className="flex items-center gap-2"
                  title={
                    isDiving && merfolkUnlocked
                      ? 'Breathing freely underwater in Merfolk form'
                      : 'Hold your breath underwater — refill at Bubble Domes or surface'
                  }
                >
                  <span
                    className={`text-[9.5px] font-mono-num font-bold w-6 ${
                      isDiving && merfolkUnlocked
                        ? 'text-[#0e9fb5] dark:text-[#67e8f9]'
                        : air < 30
                        ? 'text-[#d94646] dark:text-[#ff8585]'
                        : 'text-[#2b8be0] dark:text-[#7de0ff]'
                    }`}
                  >
                    O₂
                  </span>
                  <div className="relative flex-1 h-2 rounded-sm bg-black/15 dark:bg-black/50 border border-[var(--bd)]/35 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        isDiving && merfolkUnlocked
                          ? 'bg-linear-to-r from-[#0891b2] via-[#22d3ee] to-[#a5f3fc]'
                          : air < 30
                          ? 'bg-linear-to-r from-[#b83232] via-[#e05252] to-[#ff9494]'
                          : 'bg-linear-to-r from-[#2878a3] via-[#45abdb] to-[#82e2ff]'
                      }`}
                      style={{ width: `${isDiving && merfolkUnlocked ? 100 : air}%` }}
                    />
                  </div>
                  <span
                    className={`text-[9.5px] font-mono-num font-semibold w-7 text-right ${
                      isDiving && merfolkUnlocked
                        ? 'text-[#0e9fb5] dark:text-[#67e8f9]'
                        : air < 30
                        ? 'text-[#d94646] dark:text-[#ff8585] animate-pulse'
                        : 'text-[#2b8be0] dark:text-[#7de0ff]'
                    }`}
                  >
                    {isDiving && merfolkUnlocked ? '∞' : Math.round(air)}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <span className="text-[9.5px] font-mono-num font-bold w-6 text-[#7e58d6] dark:text-[#bea2ff]">MP</span>
                <div className="relative flex-1 h-2 rounded-sm bg-black/15 dark:bg-black/50 border border-[var(--bd)]/35 overflow-hidden">
                  <div
                    className="h-full bg-linear-to-r from-[#5c40ad] via-[#7f60de] to-[#bea2ff] transition-all duration-100"
                    style={{ width: `${mana}%` }}
                  />
                  <div className="pointer-events-none absolute inset-0 flex justify-evenly opacity-25">
                    <span className="w-[1px] h-full bg-white" />
                    <span className="w-[1px] h-full bg-white" />
                    <span className="w-[1px] h-full bg-white" />
                  </div>
                </div>
                <span className="text-[9.5px] font-mono-num font-semibold w-7 text-right text-[#7e58d6] dark:text-[#bea2ff]">
                  {Math.round(mana)}
                </span>
              </div>

              {isSwimming && !isDiving && (
                <div className="flex items-center justify-between gap-2 px-2 py-0.5 rounded-md bg-[#2b8be0]/15 border border-[#52c4eb]/35 text-[10px] font-semibold text-[#165e88] dark:text-[#9ef0ff]">
                  <span>Swimming</span>
                  <span className="opacity-85">
                    {showKeyboardHints && !useTouchUI
                      ? 'Shift: Dash · F: Dive · Space: Leap'
                      : useTouchUI && showKeyboardHints
                      ? 'Stick: Swim · 🤿/F: Dive · Leap'
                      : 'Stick: Swim · 🤿 Dive · 🐬 Leap'}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
        )}

        {/* Active Quest Tracker */}
        {(() => {
          const qt: QuestTrackerData = questTracker ?? {
            chapterNum: currentChapter,
            chapterTitle: `Chapter ${currentChapter}`,
            actLabel: 'Story Objective',
            objective: objectiveText,
            locationHint: biomeName,
            progressCurrent: questsDone,
            progressTarget: Math.max(1, questsTotal),
            progressUnit: 'Quests',
          };
          const safeTarget = Math.max(1, qt.progressTarget);
          const clampedProgress = Math.max(0, Math.min(safeTarget, qt.progressCurrent));
          const progressPct = Math.round((clampedProgress / safeTarget) * 100);

          if (trackerCollapsed) {
            return (
              <div className="storybook-panel rounded-xl px-2.5 py-1 flex items-center justify-between gap-2 text-[var(--fg)]">
                <button
                  type="button"
                  {...multiTouchTap(() => setTrackerCollapsed(false))}
                  title="Expand Quest Tracker"
                  className="flex items-center gap-1.5 min-w-0 flex-1 text-left touch-none cursor-pointer group"
                >
                  <span className="text-[10px] font-mono-num font-bold uppercase text-[#c89b3c] dark:text-[#e6c36e] shrink-0">
                    {qt.everlightMode ? 'EVERLIGHT' : `CH.${qt.chapterNum}`}
                  </span>
                  <span className="text-[10.5px] font-semibold truncate opacity-90 group-hover:text-[#c89b3c] dark:group-hover:text-[#e6c36e]">
                    {qt.chapterTitle}
                  </span>
                  <span className="text-[10px] font-mono-num opacity-70 shrink-0">
                    {clampedProgress}/{safeTarget}
                  </span>
                  <span className="text-[9px] opacity-65 shrink-0">▾</span>
                </button>
                <button
                  type="button"
                  {...multiTouchTap(onOpenJournal)}
                  title="Open Story Journal"
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-md touch-none storybook-well hover:border-[#e6c36e]/65 cursor-pointer shrink-0"
                >
                  📖
                </button>
              </div>
            );
          }

          return (
            <div
              aria-label="Quest Tracker"
              className={`storybook-panel rounded-xl text-[var(--fg)] ${
                isLandscapePhone ? 'px-2.5 py-1.5 space-y-1' : 'p-2.5 space-y-1.5'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[9.5px] font-mono-num font-bold uppercase tracking-wider text-[#b88628] dark:text-[#e6c36e] shrink-0">
                    {qt.everlightMode ? 'Everlight' : `Ch.${qt.chapterNum}`}
                  </span>
                  <span aria-hidden="true" className="opacity-30 text-[10px]">·</span>
                  <span className="text-[11px] sm:text-xs font-display font-bold truncate text-[var(--fg)]">
                    {qt.chapterTitle}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onToggleStoryFocus && !qt.everlightMode && (
                    <button
                      type="button"
                      {...multiTouchTap(onToggleStoryFocus)}
                      title={
                        storyFocusOn
                          ? 'Guided Story Mode: Compass follows your next chapter step (tap for Free Roam)'
                          : 'Free Roam Mode: Compass tracks nearby discoveries (tap for Guided Story)'
                      }
                      className={`px-1.5 py-0.5 rounded-md touch-none text-[9.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors border ${
                        storyFocusOn
                          ? 'bg-[#d9b35f]/22 border-[#e6c36e]/70 text-[#8f6614] dark:text-[#f2d682]'
                          : 'storybook-well border-[var(--bd)]/55 text-[var(--fg)]/75 hover:border-[#e6c36e]/55'
                      }`}
                    >
                      <span>{storyFocusOn ? '🧭' : '🌿'}</span>
                      <span className="hidden sm:inline">{storyFocusOn ? 'Guided' : 'Free'}</span>
                    </button>
                  )}
                  {onOpenAchievements && (
                    <button
                      type="button"
                      {...multiTouchTap(onOpenAchievements)}
                      title="Achievements & Milestones"
                      className="px-1.5 py-0.5 rounded-md touch-none storybook-well hover:border-[#e6c36e]/65 text-[9.5px] font-mono-num font-bold text-[#b88628] dark:text-[#e6c36e] flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>🏆</span>
                      <span>{achievementsUnlocked}/{achievementsTotal}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    {...multiTouchTap(onOpenJournal)}
                    title={showKeyboardHints ? 'Open Story Journal (Key J)' : 'Open Story Journal'}
                    className="px-1.5 py-0.5 rounded-md touch-none storybook-well hover:border-[#e6c36e]/65 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>📖</span>
                    {showKeyboardHints && <span className="font-mono-num opacity-75">J</span>}
                  </button>
                  <button
                    type="button"
                    {...multiTouchTap(() => setTrackerCollapsed(true))}
                    title="Minimize Quest Tracker"
                    aria-label="Minimize Quest Tracker"
                    className="w-5 h-5 touch-none rounded-md storybook-well hover:border-[#e6c36e]/65 text-[10px] font-bold flex items-center justify-center cursor-pointer transition-colors shrink-0 opacity-75 hover:opacity-100"
                  >
                    —
                  </button>
                </div>
              </div>

              <div
                {...multiTouchTap(onOpenJournal)}
                title="Tap to open full Story Journal & Chapter Steps"
                className="cursor-pointer touch-none group space-y-1"
              >
                <p
                  className={`font-medium leading-snug text-[var(--fg)]/90 group-hover:text-[#c89b3c] dark:group-hover:text-[#e6c36e] transition-colors ${
                    isLandscapePhone ? 'text-[10.5px] line-clamp-2' : 'text-[11px] sm:text-[11.5px]'
                  }`}
                >
                  {qt.objective}
                </p>

                <div className="flex items-center justify-between gap-2 text-[9.5px] sm:text-[10px] font-semibold">
                  <span className="text-[var(--fg)]/65 truncate flex items-center gap-1 min-w-0">
                    <span className="truncate">{qt.locationHint}</span>
                  </span>
                  <span className="shrink-0 font-mono-num font-bold text-[#b88628] dark:text-[#e6c36e]">
                    {qt.stepTotal && qt.stepTotal > 1 && !qt.everlightMode
                      ? `Step ${qt.stepIndex ?? 1}/${qt.stepTotal} · ${clampedProgress}/${safeTarget}`
                      : `${clampedProgress}/${safeTarget}`}
                  </span>
                </div>

                <div className="w-full h-1 rounded-sm bg-black/15 dark:bg-black/45 overflow-hidden">
                  <div
                    className="h-full bg-linear-to-r from-[#c4973e] to-[#f0d07a] transition-all duration-300"
                    style={{ width: `${Math.max(progressPct, clampedProgress > 0 ? 8 : 0)}%` }}
                  />
                </div>
              </div>

              {qt.activeSideQuest && (
                <div
                  {...multiTouchTap(onOpenJournal)}
                  className={`rounded-lg px-2 py-1 border touch-none cursor-pointer transition-colors ${
                    qt.activeSideQuest.ready
                      ? 'bg-[#2e784b]/18 border-[#4da86f]/50'
                      : 'storybook-well'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold">
                    <span className="truncate flex items-center gap-1 min-w-0">
                      <span className="shrink-0">{qt.activeSideQuest.ready ? '✓' : '◇'}</span>
                      <span className="truncate">{qt.activeSideQuest.title}</span>
                    </span>
                    <span className="shrink-0 font-mono-num opacity-85">
                      {qt.activeSideQuest.current}/{qt.activeSideQuest.target}
                    </span>
                  </div>
                  <p className="text-[9.5px] font-medium opacity-75 truncate mt-0.5">
                    {qt.activeSideQuest.detail}
                  </p>
                </div>
              )}

              {canSingDawnDuet && onSingDawnDuet && (
                <button
                  type="button"
                  {...multiTouchTap(onSingDawnDuet)}
                  className="w-full py-1.5 px-2.5 rounded-lg touch-none border border-[#f5dfa4]/60 bg-linear-to-r from-[#d9b35f] to-[#b58932] text-[#14110a] text-[10.5px] font-extrabold shadow-sm hover:brightness-105 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>🎶</span>
                  <span>Sing the Dawn Duet</span>
                </button>
              )}
            </div>
          );
        })()}
      </div>

      {/* Top Right: Precision Radar Minimap & Utility Dock */}
      <div
        className={`absolute flex flex-col items-end gap-1.5 pointer-events-auto ${
          isCompactHud
            ? 'right-[max(0.5rem,env(safe-area-inset-right,0px))] top-[max(0.45rem,env(safe-area-inset-top,0px))]'
            : 'right-[max(0.75rem,env(safe-area-inset-right,0px))] top-[max(0.75rem,env(safe-area-inset-top,0px))]'
        }`}
      >
        <div className="relative group flex items-center gap-1.5">
          {minimapCollapsed ? (
            <div className="storybook-panel rounded-xl p-1 flex items-center gap-1">
              <button
                type="button"
                {...multiTouchTap(() => setMinimapCollapsed(false))}
                title="Show Radar"
                className="px-2 h-7.5 touch-none rounded-lg hover:bg-white/10 text-[10.5px] font-bold text-[var(--fg)] flex items-center gap-1 cursor-pointer"
              >
                <span>🧭</span>
                <span className="hidden xs:inline">Radar</span>
              </button>
              <button
                type="button"
                {...multiTouchTap(onOpenMap)}
                title={showKeyboardHints ? 'Open World Atlas (Key M)' : 'Open World Atlas'}
                aria-label="Open World Atlas"
                className="w-7.5 h-7.5 touch-none rounded-lg hover:bg-white/10 text-[var(--fg)] flex items-center justify-center cursor-pointer"
              >
                🗺️
              </button>
            </div>
          ) : (
            <div className="relative">
              <div
                {...multiTouchTap(onOpenMap)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenMap();
                  }
                }}
                aria-label="Open Full World Atlas"
                title={showKeyboardHints ? 'Open World Atlas (Key M)' : 'Open World Atlas'}
                className="cursor-pointer touch-none relative overflow-hidden rounded-xl border border-[#e6c36e]/45 ring-1 ring-black/45 group transition-transform active:scale-95 shadow-[0_14px_32px_rgba(6,8,16,0.58)]"
              >
                <canvas
                  ref={minimapRef}
                  width={128}
                  height={128}
                  className={`block bg-[#0c111e] transition-opacity duration-200 ${
                    isLandscapePhone
                      ? 'w-14 h-14'
                      : isPhone
                      ? 'w-16 h-16'
                      : isTablet
                      ? 'w-20 h-20'
                      : 'w-28 h-28'
                  }`}
                />
                {/* Engraved Brass Cardinal N & Atlas Label */}
                <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[8px] font-mono-num font-bold tracking-widest bg-[#0e101c]/82 border border-[#e6c36e]/45 text-[#e6c36e] px-1 rounded-xs pointer-events-none">
                  N
                </span>
                <span className="absolute bottom-1 right-1 text-[8px] font-mono-num font-bold tracking-wider bg-[#0e101c]/85 border border-white/15 text-[#f4efe4] px-1.5 py-0.5 rounded-xs pointer-events-none opacity-85 group-hover:opacity-100 whitespace-nowrap">
                  {showKeyboardHints ? 'MAP · M' : 'ATLAS'}
                </span>
              </div>
              <button
                type="button"
                {...multiTouchTap(() => setMinimapCollapsed(true))}
                title="Minimize Radar"
                aria-label="Minimize minimap"
                className="absolute left-1 top-1 z-10 w-5 h-5 touch-none rounded-md bg-[#0e101c]/85 border border-white/15 text-white/80 text-[10px] font-bold flex items-center justify-center hover:border-[#e6c36e] hover:text-[#e6c36e] cursor-pointer"
              >
                —
              </button>
            </div>
          )}
        </div>

        {/* Streamlined Utility Dock */}
        <div className="storybook-panel rounded-xl p-1 flex items-center gap-0.5 sm:gap-1 select-none">
          {is3D && (onSelectCameraPreset || onCycleCamera) && (
            <div className="relative">
              <button
                type="button"
                {...multiTouchTap(() => {
                  if (onSelectCameraPreset) setCamMenuOpen((prev) => !prev);
                  else onCycleCamera?.();
                })}
                title={
                  showKeyboardHints
                    ? `Camera: ${cameraPresetLabel} (Key V)`
                    : `Camera: ${cameraPresetLabel}`
                }
                className="h-8.5 sm:h-9 px-2 touch-none rounded-lg hover:bg-white/10 text-[var(--fg)] flex items-center gap-1 cursor-pointer transition-all active:scale-95 text-[10.5px] font-bold"
              >
                <span>{cameraPresetLabel === '1st Person' ? '👁️' : '🎥'}</span>
                <span className="hidden md:inline font-mono-num">{camShortBadge}</span>
                <span className="text-[8px] opacity-65">▾</span>
              </button>
              {camMenuOpen && onSelectCameraPreset && (
                <div className="absolute right-0 top-full mt-1.5 w-52 storybook-panel rounded-xl p-1.5 shadow-2xl z-50 flex flex-col gap-0.5">
                  <div className="px-2 py-1 text-[9.5px] font-mono-num font-bold uppercase tracking-wider opacity-65">
                    {showKeyboardHints ? 'Camera Preset · V' : 'Camera Preset'}
                  </div>
                  {[
                    { idx: 0, icon: '🎥', label: 'Adventure 3rd' },
                    { idx: 1, icon: '🎯', label: 'Action Shoulder' },
                    { idx: 2, icon: '🏔️', label: 'Grand Panorama' },
                    { idx: 3, icon: '👁️', label: '1st Person' },
                    { idx: 4, icon: '🚶', label: '3rd Person (Forward)' },
                    { idx: 5, icon: '🔄', label: '3rd Person (Backward)' },
                  ].map((opt) => {
                    const active = cameraPresetIdx === opt.idx;
                    return (
                      <button
                        key={opt.idx}
                        type="button"
                        {...multiTouchTap(() => {
                          onSelectCameraPreset(opt.idx);
                          setCamMenuOpen(false);
                        })}
                        className={`w-full px-2.5 ${useTouchUI ? 'min-h-[38px] py-2' : 'py-1.5'} touch-none rounded-lg text-left text-[11px] font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#d9b35f] text-[#14110a] font-bold'
                            : 'hover:bg-white/10 text-[var(--fg)]'
                        }`}
                      >
                        <span>{opt.icon}</span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            {...multiTouchTap(onToggleMusic)}
            title={showKeyboardHints ? 'Cycle Music / Mute (Key N)' : 'Cycle Music / Mute'}
            aria-label="Cycle Music Track"
            className={`${dockBtnSize} touch-none rounded-lg hover:bg-white/10 text-[var(--fg)] flex items-center justify-center cursor-pointer transition-all active:scale-95`}
          >
            {musicIcon}
          </button>
          {renderGazetteButton(dockBtnSize)}
          <button
            type="button"
            {...multiTouchTap(onOpenPause)}
            title={showKeyboardHints ? 'System Menu & Tools (Esc)' : 'System Menu & Tools'}
            aria-label="Open Game Menu"
            className={`${dockBtnSize} touch-none rounded-lg bg-linear-to-b from-[#d9b35f] to-[#b58932] hover:brightness-105 text-[#14110a] font-bold flex items-center justify-center cursor-pointer transition-all active:scale-95`}
          >
            ⚙️
          </button>
        </div>

        {/* Dedicated Character Quest Log Widget (Human Storylines & Cooperative Tasks) */}
        {(humanStorylines.length > 0 || cooperativeTasks.length > 0) && (() => {
          const humanFriendsCount = humanStorylines.filter((h) => h.isFriend).length;
          const activeHumans = humanStorylines.filter((h) => !h.isFriend);
          const highlightedHumans = (activeHumans.length > 0 ? activeHumans : humanStorylines).slice(0, 2);
          const openCoop = cooperativeTasks.filter((t) => !t.completed);
          const readyCoopCount = openCoop.filter((t) => t.ready).length;
          const highlightedCoop = (openCoop.length > 0 ? openCoop : cooperativeTasks).slice(0, 2);

          if (charLogCollapsed) {
            return (
              <button
                type="button"
                {...multiTouchTap(() => setCharLogCollapsed(false))}
                aria-label="Expand Character Quest Log"
                title="Open Character Quest Log (Human Storylines & Cooperative Tasks)"
                className="storybook-panel touch-none rounded-xl px-2.5 py-1.5 flex items-center gap-2 text-[var(--fg)] cursor-pointer hover:border-[#e6c36e]/65 transition-colors max-w-[260px]"
              >
                <span className="text-[11px] font-display font-bold truncate">Character Log</span>
                <span aria-hidden="true" className="opacity-35 text-[10px]">·</span>
                <span className="text-[10px] font-mono-num font-bold text-[#c89b3c] dark:text-[#e6c36e] shrink-0">
                  {humanFriendsCount}/{humanStorylines.length} Allies
                </span>
                {readyCoopCount > 0 && (
                  <>
                    <span aria-hidden="true" className="opacity-35 text-[10px]">·</span>
                    <span className="text-[10px] font-mono-num font-bold text-[#2f9653] dark:text-[#74d491] shrink-0">
                      {readyCoopCount} Ready
                    </span>
                  </>
                )}
                <span className="text-[9px] opacity-65 shrink-0">▾</span>
              </button>
            );
          }

          const renderHumanRow = (npc: HumanStorylineEntry) => {
            const isTracked = trackedTargetId === npc.id;
            const pct = npc.isFriend
              ? 100
              : Math.round((npc.topicsHeard / Math.max(1, npc.topicsTotal)) * 100);
            const statusText = npc.isFriend
              ? 'Heart Ally'
              : npc.met
              ? `${npc.topicsHeard}/${npc.topicsTotal} Stories`
              : 'Unmet';

            return (
              <div key={npc.id} className="px-2.5 py-2 space-y-1 transition-colors hover:bg-white/[0.03]">
                <div className="flex items-baseline justify-between gap-2 min-w-0">
                  <div className="flex items-baseline gap-1.5 min-w-0">
                    <span className="text-[11.5px] font-display font-bold text-[var(--fg)] truncate">
                      {npc.name}
                    </span>
                    <span className="text-[9.5px] font-medium text-[var(--fg)]/60 truncate">
                      {npc.genderLabel} · {npc.town}
                    </span>
                  </div>
                  <span
                    className={`text-[9.5px] font-mono-num font-bold shrink-0 ${
                      npc.isFriend
                        ? 'text-[#c8466c] dark:text-[#ff85a8]'
                        : npc.met
                        ? 'text-[#b88628] dark:text-[#e6c36e]'
                        : 'text-[var(--fg)]/65'
                    }`}
                  >
                    {statusText}
                  </span>
                </div>

                <p className="text-[10px] leading-snug text-[var(--fg)]/80 line-clamp-2">
                  {npc.storyBeat}
                </p>

                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex-1 h-1 rounded-sm bg-black/15 dark:bg-black/45 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        npc.isFriend
                          ? 'bg-linear-to-r from-[#d45780] to-[#ff8eb2]'
                          : 'bg-linear-to-r from-[#c4973e] to-[#f0d07a]'
                      }`}
                      style={{ width: `${Math.max(pct, npc.met ? 18 : 6)}%` }}
                    />
                  </div>
                  <span className="text-[9.5px] font-mono-num text-[var(--fg)]/65 shrink-0">
                    {npc.sameLayer ? `${Math.round(npc.distanceM)}m` : npc.realm}
                  </span>
                  {onTrackQuestTarget && (
                    <button
                      type="button"
                      {...multiTouchTap(() =>
                        onTrackQuestTarget(
                          isTracked
                            ? null
                            : {
                                id: npc.id,
                                label: `${npc.name} (${npc.town})`,
                                icon: '🧭',
                                x: npc.x,
                                y: npc.y,
                                layer: npc.layer,
                                realmName: npc.realm,
                                color: npc.color,
                                npcName: npc.name,
                              }
                        )
                      )}
                      title={isTracked ? `Stop tracking ${npc.name}` : `Pin ${npc.name} to Wayfinder Compass`}
                      className={`px-2 py-0.5 rounded-md touch-none text-[9.5px] font-bold cursor-pointer transition-colors shrink-0 ${
                        isTracked
                          ? 'bg-[#d9b35f] text-[#14110a]'
                          : 'storybook-well hover:border-[#e6c36e]/70 text-[var(--fg)]/90'
                      }`}
                    >
                      {isTracked ? 'Tracking' : 'Track'}
                    </button>
                  )}
                </div>
              </div>
            );
          };

          const renderCoopRow = (task: CooperativeTaskEntry) => {
            const isTracked = trackedTargetId === task.id;
            const safeTarget = Math.max(1, task.target);
            const clampedCurrent = Math.min(safeTarget, Math.max(0, task.current));
            const pct = task.completed ? 100 : Math.round((clampedCurrent / safeTarget) * 100);
            const progressLabel = task.completed
              ? 'Completed'
              : task.ready
              ? 'Ready'
              : `${clampedCurrent}/${safeTarget} ${task.unitLabel}`;

            return (
              <div
                key={task.id}
                className={`px-2.5 py-2 space-y-1 transition-colors ${
                  task.completed ? 'opacity-60' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 min-w-0">
                  <span className="text-[11.5px] font-display font-bold text-[var(--fg)] truncate">
                    {task.title}
                  </span>
                  <span
                    className={`text-[9.5px] font-mono-num font-bold shrink-0 ${
                      task.completed
                        ? 'text-[var(--fg)]/60'
                        : task.ready
                        ? 'text-[#2f9653] dark:text-[#74d491]'
                        : 'text-[#b88628] dark:text-[#e6c36e]'
                    }`}
                  >
                    {progressLabel}
                  </span>
                </div>

                <div className="text-[9.5px] font-semibold text-[var(--fg)]/65 truncate">
                  {task.partnerName} · {task.townOrRealm}
                  {task.rewardText ? ` · ${task.rewardText}` : ''}
                </div>

                <p className="text-[10px] leading-snug text-[var(--fg)]/80 line-clamp-2">
                  {task.description}
                </p>

                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex-1 h-1 rounded-sm bg-black/15 dark:bg-black/45 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        task.ready || task.completed
                          ? 'bg-linear-to-r from-[#3f915b] to-[#74d491]'
                          : 'bg-linear-to-r from-[#c4973e] to-[#f0d07a]'
                      }`}
                      style={{ width: `${Math.max(pct, clampedCurrent > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                  {!task.completed && onTrackQuestTarget && task.x !== undefined && task.y !== undefined && (
                    <button
                      type="button"
                      {...multiTouchTap(() =>
                        onTrackQuestTarget(
                          isTracked
                            ? null
                            : {
                                id: task.id,
                                label: task.title,
                                icon: task.kind === 'quest' ? '📜' : '🤝',
                                x: task.x!,
                                y: task.y!,
                                layer: task.layer,
                                realmName: task.townOrRealm,
                                color: task.ready ? '#74d491' : '#ffd23f',
                              }
                        )
                      )}
                      title={isTracked ? `Stop tracking ${task.title}` : `Pin ${task.townOrRealm} to Wayfinder Compass`}
                      className={`px-2 py-0.5 rounded-md touch-none text-[9.5px] font-bold cursor-pointer transition-colors shrink-0 ${
                        isTracked
                          ? 'bg-[#d9b35f] text-[#14110a]'
                          : 'storybook-well hover:border-[#e6c36e]/70 text-[var(--fg)]/90'
                      }`}
                    >
                      {isTracked ? 'Tracking' : 'Track'}
                    </button>
                  )}
                </div>
              </div>
            );
          };

          return (
            <section
              aria-label="Character Quest Log"
              className={`storybook-panel rounded-xl text-[var(--fg)] flex flex-col overflow-hidden ${
                isPhone || isLandscapePhone
                  ? 'w-[258px] max-w-[calc(100vw-1rem)]'
                  : isTablet
                  ? 'w-[280px]'
                  : 'w-[306px] xl:w-[322px]'
              }`}
            >
              {/* Header */}
              <div className="px-2.5 py-2 border-b border-[var(--bd)]/25 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-xs font-display font-bold text-[var(--fg)] truncate">
                    Character Quest Log
                  </h2>
                  <div className="text-[9.5px] font-mono-num text-[var(--fg)]/65 truncate">
                    {humanFriendsCount}/{humanStorylines.length} Human Allies · {openCoop.length} Active Co-op
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {trackedTargetId && onTrackQuestTarget && (
                    <button
                      type="button"
                      {...multiTouchTap(() => onTrackQuestTarget(null))}
                      title="Clear pinned Wayfinder target"
                      className="px-1.5 h-5 touch-none rounded-md storybook-well hover:border-[#e6c36e]/70 text-[9px] font-bold cursor-pointer transition-colors"
                    >
                      Unpin
                    </button>
                  )}
                  <button
                    type="button"
                    {...multiTouchTap(() => setCharLogCollapsed(true))}
                    title="Minimize Character Quest Log"
                    aria-label="Minimize Character Quest Log"
                    className="w-5 h-5 touch-none rounded-md storybook-well hover:border-[#e6c36e]/70 text-[10px] font-bold flex items-center justify-center cursor-pointer transition-colors opacity-75 hover:opacity-100"
                  >
                    —
                  </button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="px-2 py-1.5 border-b border-[var(--bd)]/20 bg-black/[0.06] dark:bg-black/25 flex items-center gap-1">
                {(
                  [
                    { id: 'all', label: 'Highlights' },
                    { id: 'humans', label: `Humans (${humanStorylines.length})` },
                    { id: 'coop', label: `Co-op (${openCoop.length})` },
                  ] as const
                ).map((tab) => {
                  const active = charLogTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      {...multiTouchTap(() => setCharLogTab(tab.id))}
                      className={`flex-1 py-1 px-1.5 rounded-md touch-none text-[10px] font-bold cursor-pointer transition-colors truncate ${
                        active
                          ? 'bg-[#d9b35f] text-[#14110a] shadow-xs'
                          : 'text-[var(--fg)]/75 hover:text-[var(--fg)] hover:bg-white/5'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Storyline & Cooperative Task Feed */}
              <div
                className={`overflow-y-auto overscroll-contain divide-y divide-[var(--bd)]/20 ${
                  isLandscapePhone || isShortHeight
                    ? 'max-h-[min(32dvh,220px)]'
                    : isPortraitPhone
                    ? 'max-h-[min(38dvh,260px)]'
                    : 'max-h-[min(42dvh,310px)]'
                }`}
              >
                {charLogTab === 'all' && (
                  <>
                    <div className="px-2.5 pt-2 pb-1 flex items-center justify-between text-[9.5px] font-bold tracking-wide text-[var(--fg)]/60">
                      <span>Human NPC Storylines</span>
                      {humanStorylines.length > highlightedHumans.length && (
                        <button
                          type="button"
                          {...multiTouchTap(() => setCharLogTab('humans'))}
                          className="text-[#b88628] dark:text-[#e6c36e] hover:underline cursor-pointer touch-none"
                        >
                          All {humanStorylines.length}
                        </button>
                      )}
                    </div>
                    {highlightedHumans.map(renderHumanRow)}

                    <div className="px-2.5 pt-2 pb-1 flex items-center justify-between text-[9.5px] font-bold tracking-wide text-[var(--fg)]/60">
                      <span>Cooperative Tasks</span>
                      {cooperativeTasks.length > highlightedCoop.length && (
                        <button
                          type="button"
                          {...multiTouchTap(() => setCharLogTab('coop'))}
                          className="text-[#b88628] dark:text-[#e6c36e] hover:underline cursor-pointer touch-none"
                        >
                          All {cooperativeTasks.length}
                        </button>
                      )}
                    </div>
                    {highlightedCoop.map(renderCoopRow)}
                  </>
                )}

                {charLogTab === 'humans' && humanStorylines.map(renderHumanRow)}

                {charLogTab === 'coop' && cooperativeTasks.map(renderCoopRow)}
              </div>
            </section>
          );
        })()}
      </div>

      {/* Bottom Center: Architectural Spell Hotbar */}
      {!isFishing && (spellsCollapsed ? (
        <button
          type="button"
          {...multiTouchTap(() => setSpellsCollapsed(false))}
          title="Restore Spells Bar"
          aria-label="Restore Spells Bar"
          className={`fixed left-1/2 -translate-x-1/2 items-center gap-1.5 pointer-events-auto touch-none storybook-panel rounded-xl px-3 py-1.5 text-[11px] font-bold text-[var(--fg)] hover:border-[#e6c36e]/65 cursor-pointer transition-colors ${
            useTouchUI
              ? isPhone
                ? 'hidden'
                : 'hidden sm:flex bottom-[max(0.85rem,env(safe-area-inset-bottom,0px))]'
              : 'flex bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:bottom-[max(1rem,env(safe-area-inset-bottom,0px))]'
          }`}
        >
          <span>✨</span>
          <span>Spells</span>
          {Object.values(activeSpells).some(Boolean) && (
            <span className="w-1.5 h-1.5 rounded-xs bg-[#e6c36e]" />
          )}
          <span className="text-[9px] opacity-70">▴</span>
        </button>
      ) : (
      <div
        className={`fixed left-1/2 -translate-x-1/2 items-center gap-1 pointer-events-auto storybook-panel rounded-xl p-1 sm:p-1.5 overflow-x-auto scrollbar-none touch-pan-x transition-colors ${
          isDiving && merfolkUnlocked
            ? 'ring-1 ring-[#38f0d8]/75 shadow-[0_0_20px_rgba(34,211,238,0.28)]'
            : !isDiving && (isSky || isFlying)
            ? 'ring-1 ring-[#fde047]/70 shadow-[0_0_20px_rgba(125,211,252,0.28)]'
            : ''
        } ${
          useTouchUI
            ? isPhone
              ? 'hidden'
              : 'hidden sm:flex bottom-[max(0.85rem,env(safe-area-inset-bottom,0px))] max-w-[calc(100vw-25.5rem)] lg:max-w-[min(560px,calc(100vw-26.5rem))]'
            : 'flex bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:bottom-[max(1rem,env(safe-area-inset-bottom,0px))] max-w-[calc(100vw-18.5rem)] md:max-w-[calc(100vw-21rem)] lg:max-w-fit'
        }`}
      >
        {isDiving && merfolkUnlocked && (
          <span
            title="The Drowned Choir — Merfolk Abyssal Magic Active"
            className="hidden lg:inline-flex items-center px-1.5 py-0.5 mr-0.5 rounded-md bg-[#0891b2]/25 border border-[#38f0d8]/50 text-[9px] font-black uppercase tracking-wider text-[#67e8f9] shrink-0"
          >
            Mer
          </span>
        )}
        {!isDiving && (isSky || isFlying) && (
          <span
            title="The Zephyr Chorus — Winged Sky Magic Active"
            className="hidden lg:inline-flex items-center px-1.5 py-0.5 mr-0.5 rounded-md bg-[#0284c7]/25 border border-[#fde047]/55 text-[9px] font-black uppercase tracking-wider text-[#fef08a] shrink-0"
          >
            Sky
          </span>
        )}
        {MAGIC_SPELLS.map((spell, idx) => {
          const isLocked = currentChapter < spell.unlockChapter;
          const notEnoughMana = mana < spell.cost;
          const isActive = Boolean(activeSpells[spell.id]);
          const isTeleport = spell.id === 'teleport';
          const activeSeason = normalizeSeasonId(season);
          const merVar = isDiving && merfolkUnlocked ? getMerfolkSpellVariant(spell.id) : null;
          const skyVar = !merVar && !isDiving && (isSky || isFlying) ? getSkySpellVariant(spell.id) : null;
          const modeVar = merVar || skyVar;
          const variant = getSeasonalSpellVariant(spell.id, activeSeason);
          const accentColor = modeVar?.ringColor || variant?.ringColor;
          const keyLabel = isTeleport
            ? 'T'
            : idx === 9
            ? '0'
            : idx === 10
            ? '-'
            : idx === 11
            ? '='
            : String(idx + 1);
          const spellTooltip = merVar
            ? `${merVar.variantName} [Merfolk] (${spell.name}${showKeyboardHints ? `, Key ${keyLabel}` : ''}, ${spell.cost} MP) — ${merVar.effectSummary} Lore: ${merVar.loreNote}`
            : skyVar
            ? `${skyVar.variantName} [Sky Flight] (${spell.name}${showKeyboardHints ? `, Key ${keyLabel}` : ''}, ${spell.cost} MP) — ${skyVar.effectSummary} Lore: ${skyVar.loreNote}`
            : variant
            ? `${variant.variantName} (${spell.name}${showKeyboardHints ? `, Key ${keyLabel}` : ''}, ${spell.cost} MP) — ${variant.bonusSummary}`
            : `${spell.name} (${showKeyboardHints ? `Key ${keyLabel}, ` : ''}${spell.cost} MP) - ${spell.desc}`;
          return (
            <button
              key={spell.name}
              type="button"
              {...multiTouchTap(() => onCastSpell(idx), { disabled: isLocked })}
              title={spellTooltip}
              disabled={isLocked}
              style={
                isActive && accentColor
                  ? {
                      boxShadow: `0 0 12px ${accentColor}99`,
                      borderColor: accentColor,
                    }
                  : modeVar
                  ? { borderColor: `${modeVar.ringColor}66` }
                  : undefined
              }
              className={`relative w-8.5 h-8.5 sm:w-9 sm:h-9 lg:w-10 lg:h-10 touch-none rounded-lg flex items-center justify-center text-base sm:text-lg transition-all cursor-pointer shrink-0 border ${
                isTeleport ? 'ml-0.5' : ''
              } ${
                isLocked
                  ? 'opacity-25 grayscale cursor-not-allowed border-transparent'
                  : isActive
                  ? merVar
                    ? 'bg-[#0891b2]/35 border-[#38f0d8] scale-105'
                    : skyVar
                    ? 'bg-[#0284c7]/35 border-[#fde047] scale-105'
                    : 'bg-[#e6c36e]/22 border-[#e6c36e] scale-105'
                  : notEnoughMana
                  ? 'opacity-50 border-transparent hover:border-white/20'
                  : merVar
                  ? 'bg-[#0c4a6e]/25 hover:bg-[#0891b2]/30 active:scale-95'
                  : skyVar
                  ? 'bg-[#0c4a6e]/20 hover:bg-[#0284c7]/28 active:scale-95'
                  : 'border-[var(--bd)]/35 hover:border-[#e6c36e]/65 hover:bg-white/10 active:scale-95'
              }`}
            >
              <span>{modeVar ? modeVar.icon : spell.icon}</span>
              {!isLocked && accentColor && (
                <span
                  aria-hidden="true"
                  className="absolute left-0.5 top-0.5 w-1.5 h-1.5 rounded-xs"
                  style={{ backgroundColor: accentColor }}
                />
              )}
              {showKeyboardHints && (
                <span className="absolute right-0.5 bottom-0 text-[7.5px] font-mono-num font-bold opacity-85 bg-black/55 text-[#f4efe4] px-0.5 rounded-xs">
                  {keyLabel}
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          {...multiTouchTap(() => setSpellsCollapsed(true))}
          title="Minimize Spells Bar"
          aria-label="Minimize Magic Spells Bar"
          className="w-6 h-8.5 sm:h-9 touch-none rounded-lg storybook-well hover:border-[#e6c36e]/65 text-[10px] font-bold flex items-center justify-center cursor-pointer transition-colors shrink-0 ml-0.5 opacity-75 hover:opacity-100"
        >
          —
        </button>
      </div>
      ))}

      {/* Desktop AAA Keycap Contextual Interaction Prompts */}
      {!useTouchUI && !isFishing && (
        <>
          {nearNpc && (
            <button
              onClick={onTalk}
              className="absolute left-4 bottom-[max(1rem,env(safe-area-inset-bottom,0px))] pointer-events-auto h-11 px-3.5 rounded-xl bg-linear-to-b from-[#d9b35f] to-[#b58932] border border-[#fff2cb]/65 text-[#14110a] font-extrabold text-xs flex items-center gap-2 shadow-[0_10px_24px_rgba(0,0,0,0.45)] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
              title={showKeyboardHints ? 'Talk (Key E)' : 'Talk'}
            >
              {showKeyboardHints && (
                <span className="px-1.5 py-0.5 rounded-md bg-black/20 text-[10px] font-mono-num font-bold">
                  E
                </span>
              )}
              <span className="font-display uppercase tracking-wider">Talk</span>
            </button>
          )}

          {nearbyTownAction && onTownInteract && (!nearNpc || nearbyTownAction.kind === 'stand_up') && (
            <button
              onClick={onTownInteract}
              className="absolute left-4 bottom-[max(1rem,env(safe-area-inset-bottom,0px))] pointer-events-auto px-3.5 h-11 rounded-xl storybook-panel border-[#e6c36e]/60! text-[var(--fg)] font-bold text-xs flex items-center gap-2 shadow-[0_10px_24px_rgba(0,0,0,0.45)] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
              title={showKeyboardHints ? `${nearbyTownAction.label} (Key E)` : nearbyTownAction.label}
            >
              {showKeyboardHints && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#e6c36e] text-[#14110a] text-[10px] font-mono-num font-extrabold">
                  E
                </span>
              )}
              <span>{nearbyTownAction.icon}</span>
              <span className="hidden sm:inline whitespace-nowrap">{nearbyTownAction.label}</span>
            </button>
          )}

          {canFish && (
            <button
              onClick={onFish}
              className={`absolute ${
                nearNpc ? 'left-32' : nearbyTownAction ? 'left-48' : 'left-4'
              } bottom-[max(1rem,env(safe-area-inset-bottom,0px))] pointer-events-auto h-11 px-3.5 rounded-xl bg-linear-to-b from-[#4fa8d9] to-[#28729c] border border-white/40 text-white font-bold text-xs flex items-center gap-2 shadow-[0_10px_24px_rgba(0,0,0,0.45)] hover:brightness-105 active:scale-95 transition-all cursor-pointer`}
              title={showKeyboardHints ? 'Fish (Key R)' : 'Fish'}
            >
              {showKeyboardHints && (
                <span className="px-1.5 py-0.5 rounded-md bg-black/25 text-[10px] font-mono-num font-bold">
                  R
                </span>
              )}
              <span>🎣</span>
              <span className="hidden sm:inline">Fish</span>
            </button>
          )}

          {(isFlying || isDiving) && showKeyboardHints && !nearbyPortal && !flightMenuOpen && (
            <div className="absolute right-4 bottom-[max(4.1rem,calc(env(safe-area-inset-bottom,0px)+4.1rem))] pointer-events-none px-2.5 h-8 rounded-lg storybook-panel text-[10.5px] font-bold text-[var(--fg)] flex items-center gap-2 opacity-90">
              <span className="px-1.5 py-0.5 rounded-md bg-black/25 text-[9.5px] font-mono-num font-bold">
                Space
              </span>
              <span>{isDiving ? 'Swim Up' : 'Fly Up'}</span>
              <span aria-hidden="true" className="opacity-35">·</span>
              <span className="px-1.5 py-0.5 rounded-md bg-black/25 text-[9.5px] font-mono-num font-bold">
                X / Ctrl
              </span>
              <span>{isDiving ? 'Dive Down' : 'Descend'}</span>
            </div>
          )}

          <div className="absolute right-4 bottom-[max(1rem,env(safe-area-inset-bottom,0px))] flex items-center gap-2 pointer-events-none">
            {canFlightTravel && onFlightAction && (
              <div className="relative pointer-events-auto">
                {flightMenuOpen && !isSky && (
                  <div className="absolute right-0 bottom-full mb-2 w-52 storybook-panel rounded-xl p-1.5 shadow-2xl z-50 flex flex-col gap-1">
                    <div className="px-2 py-1 text-[9.5px] font-mono-num font-bold uppercase tracking-wider opacity-65 text-[var(--fg)]">
                      Flight Travel
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFlightMenuOpen(false);
                        onFlightAction(isFlying ? 'land' : 'ground_fly');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-bold flex items-center gap-2 bg-[var(--season-card-bg)] hover:brightness-105 border border-[var(--season-card-bd)] text-[var(--fg)] cursor-pointer transition-all"
                    >
                      <span className="text-base leading-none">{isFlying ? '🌿' : '🪽'}</span>
                      <div className="min-w-0">
                        <div className="leading-tight">{isFlying ? 'Land on Ground' : 'Fly on Ground'}</div>
                        <div className="text-[10px] font-normal opacity-75 leading-tight">
                          {isFlying ? 'Walk the Meadow again' : 'Soar freely over towns & hills'}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFlightMenuOpen(false);
                        onFlightAction('to_sky');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-bold flex items-center gap-2 bg-linear-to-b from-[#3f8ed6] to-[#2664a8] hover:brightness-105 border border-[#b5e4ff]/50 text-white cursor-pointer transition-all"
                    >
                      <span className="text-base leading-none">☁️</span>
                      <div className="min-w-0">
                        <div className="leading-tight">Sky Kingdoms</div>
                        <div className="text-[10px] font-normal text-white/85 leading-tight">
                          Ascend to Cirrus Kingdom
                        </div>
                      </div>
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (isSky) {
                      setFlightMenuOpen(false);
                      onFlightAction('to_ground');
                    } else {
                      setFlightMenuOpen((v) => !v);
                    }
                  }}
                  className={`h-11 px-3.5 rounded-xl border font-bold text-xs flex items-center gap-2 shadow-[0_10px_24px_rgba(0,0,0,0.45)] hover:brightness-105 active:scale-95 transition-all cursor-pointer ${
                    isSky
                      ? 'bg-linear-to-b from-[#4da86f] to-[#2e784b] border-[#c2f2d2]/55 text-white'
                      : isFlying || flightMenuOpen
                      ? 'bg-linear-to-b from-[#4796e0] to-[#2763a6] border-[#bce8ff]/65 text-white'
                      : 'bg-linear-to-b from-[#5c8bd1] to-[#365c9c] border-white/40 text-white'
                  }`}
                  title={
                    showKeyboardHints
                      ? isSky
                        ? 'Return to Ground (Key G)'
                        : 'Flight Travel: Ground or Sky Kingdoms (Key G)'
                      : isSky
                      ? 'Return to Ground'
                      : 'Flight Travel: Ground or Sky Kingdoms'
                  }
                >
                  {showKeyboardHints && (
                    <span className="px-1.5 py-0.5 rounded-md bg-black/25 text-[10px] font-mono-num font-bold">
                      G
                    </span>
                  )}
                  <span>{isSky ? '🌿' : '🪽'}</span>
                  <span className="hidden sm:inline whitespace-nowrap">
                    {isSky ? 'Ground' : isFlying ? 'Flying' : 'Fly'}
                  </span>
                </button>
              </div>
            )}

            {nearbyPortal && onUsePortal && (
              <button
                onClick={onUsePortal}
                className="pointer-events-auto px-3.5 h-11 rounded-xl border font-bold text-xs flex items-center gap-2 shadow-[0_10px_24px_rgba(0,0,0,0.45)] hover:brightness-105 active:scale-95 transition-all cursor-pointer bg-linear-to-b from-[#7a54cf] to-[#513199] border-[#e6c36e]/55 text-white"
                title={showKeyboardHints ? `${nearbyPortal.label} (Key F)` : nearbyPortal.label}
              >
                {showKeyboardHints && (
                  <span className="px-1.5 py-0.5 rounded-md bg-black/25 text-[10px] font-mono-num font-bold">
                    F
                  </span>
                )}
                <span>{nearbyPortal.icon}</span>
                <span className="hidden sm:inline whitespace-nowrap">{nearbyPortal.label}</span>
              </button>
            )}

            {(canSail || isSailing) && onSail && !nearbyPortal && !isGlowdeep && !isMoonRoad && !isSky && !isDiving && (
              <button
                onClick={onSail}
                className={`pointer-events-auto h-11 px-3.5 rounded-xl border border-white/40 text-white font-bold text-xs flex items-center gap-2 shadow-[0_10px_24px_rgba(0,0,0,0.45)] hover:brightness-105 active:scale-95 transition-all cursor-pointer ${
                  isSailing
                    ? 'bg-linear-to-b from-[#b56f32] to-[#7c4318]'
                    : 'bg-linear-to-b from-[#2f6fa3] to-[#1a4369]'
                }`}
                title={
                  showKeyboardHints
                    ? isSailing
                      ? 'Dock Puddle II (Key B)'
                      : 'Board Puddle II & Sail (Key B)'
                    : isSailing
                    ? 'Dock Puddle II'
                    : 'Board Puddle II & Sail'
                }
              >
                {showKeyboardHints && (
                  <span className="px-1.5 py-0.5 rounded-md bg-black/25 text-[10px] font-mono-num font-bold">
                    B
                  </span>
                )}
                <span>{isSailing ? '⚓' : '⛵'}</span>
                <span className="hidden sm:inline">{isSailing ? 'Dock' : 'Sail'}</span>
              </button>
            )}

            {canDive && !nearbyPortal && !isGlowdeep && !isMoonRoad && !isSailing && (
              <button
                onClick={onDive}
                className="pointer-events-auto h-11 px-3.5 rounded-xl bg-linear-to-b from-[#3eb8ab] to-[#237d73] border border-white/40 text-white font-bold text-xs flex items-center gap-2 shadow-[0_10px_24px_rgba(0,0,0,0.45)] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                title={
                  showKeyboardHints
                    ? isDiving
                      ? 'Surface (Key F)'
                      : isSky
                      ? 'Land via Cloud Wings'
                      : merfolkUnlocked
                      ? 'Dive in Merfolk Form (Key F)'
                      : 'Dive Underwater — Hold Breath (Key F)'
                    : isDiving
                    ? 'Surface'
                    : isSky
                    ? 'Land'
                    : merfolkUnlocked
                    ? 'Dive in Merfolk Form'
                    : 'Dive Underwater (Hold Breath)'
                }
              >
                {showKeyboardHints && (
                  <span className="px-1.5 py-0.5 rounded-md bg-black/25 text-[10px] font-mono-num font-bold">
                    F
                  </span>
                )}
                <span>{isDiving ? '🌊' : isSky ? '☁️' : '🤿'}</span>
                <span className="hidden sm:inline">{isDiving ? 'Surface' : isSky ? 'Land' : 'Dive'}</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
});
