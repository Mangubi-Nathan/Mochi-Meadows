/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ACHIEVEMENTS, FISH_SPECIES, MUSIC_TRACKS, WEATHER_TYPES, WeatherConfig, WeatherId, SeasonId } from '../game/constants';
import { SEASON_ORDER, SEASON_THEMES, SEASON_DURATION_SEC, WEATHER_UI_THEMES, normalizeSeasonId } from '../game/seasons';
import { getWeatherForecast } from '../game/weather';
import { audio } from '../game/audio';
import {
  BackupSlotMeta,
  downloadBackupSlotOfflineFirst,
  listBackupSlotsOfflineFirst,
  uploadBackupSlotOfflineFirst,
} from '../game/offlineStore';
import { PWAInstallButton } from './PWAInstallButton';
import { WeatherEffectBadges } from './WeatherEffectBadges';
import { useDeviceProfile } from '../game/useDeviceProfile';

interface PauseMenuModalProps {
  completionPercentage: number;
  coins: number;
  starsGot: number;
  starsTotal: number;
  pearlsGot: number;
  pearlsTotal: number;
  feathersGot: number;
  feathersTotal: number;
  ringsGot: number;
  ringsTotal: number;
  questsDone: number;
  questsTotal: number;
  unlockedAchievements: string[];
  fishLog: Record<string, number>;
  onClose: () => void;
  onResume: () => void;
  onSave: () => void;
  onOpenJournal: () => void;
  onOpenWardrobe: () => void;
  onQuitToTitle: () => void;
  settings: {
    vol: number;
    low: number;
    night: number;
    auto: number;
    hints: number;
    camPreset?: number;
    inputMode?: number;
    gfxQuality?: number;
    bloom?: number;
    touchSmoothing?: number;
  };
  onUpdateSettings: (key: string, val: number) => void;
  onExportSave: () => any;
  onImportSave: (data: any) => boolean;
  currentSeason?: SeasonId;
  seasonRemainingSec?: number;
  currentWeather?: WeatherConfig;
  currentWeatherId?: WeatherId;
  weatherRemainingSec?: number;
  initialTab?: 'menu' | 'progress' | 'settings' | 'cloud' | 'help';
  isTitleScreen?: boolean;
  onOpenMap?: () => void;
  onOpenSongWeaver?: () => void;
  onOpenCottage?: () => void;
  onOpenBottles?: () => void;
  currentTrackIndex?: number;
  onSelectTrack?: (idx: number) => void;
  currentSlot?: number;
  onStartFreshInSlot?: () => void;
  useTouchUI?: boolean;
  showKeyboardHints?: boolean;
  hasHardwareKeyboard?: boolean;
  deviceScreenType?: 'phone' | 'tablet' | 'desktop';
}

export const PauseMenuModal: React.FC<PauseMenuModalProps> = ({
  completionPercentage,
  coins,
  starsGot,
  starsTotal,
  pearlsGot,
  pearlsTotal,
  feathersGot,
  feathersTotal,
  ringsGot,
  ringsTotal,
  questsDone,
  questsTotal,
  unlockedAchievements,
  fishLog,
  onClose,
  onResume,
  onSave,
  onOpenJournal,
  onOpenWardrobe,
  onQuitToTitle,
  settings,
  onUpdateSettings,
  onExportSave,
  onImportSave,
  currentSeason = 'spring',
  seasonRemainingSec = SEASON_DURATION_SEC,
  currentWeather,
  currentWeatherId,
  weatherRemainingSec = 140,
  initialTab = 'menu',
  isTitleScreen = false,
  onOpenMap,
  onOpenSongWeaver,
  onOpenCottage,
  onOpenBottles,
  currentTrackIndex = 0,
  onSelectTrack,
  currentSlot = 1,
  onStartFreshInSlot,
  useTouchUI = false,
  showKeyboardHints = true,
  hasHardwareKeyboard = !useTouchUI,
  deviceScreenType = 'desktop',
}) => {
  const [activeTab, setActiveTab] = useState<'menu' | 'progress' | 'settings' | 'cloud' | 'help'>(initialTab);
  const [cloudSlots, setCloudSlots] = useState<BackupSlotMeta[]>([]);
  const [cloudStatus, setCloudStatus] = useState<string>('');
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(false);
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);
  const [downloadingTrackIdx, setDownloadingTrackIdx] = useState<number | null>(null);
  const [isDownloadingAll, setIsDownloadingAll] = useState<boolean>(false);
  const [trackDownloadMsg, setTrackDownloadMsg] = useState<string>('');
  const [confirmResetSlot, setConfirmResetSlot] = useState(false);
  const device = useDeviceProfile();
  const isCompact = device.isLandscapePhone || device.isPhone || device.isShortHeight;

  const formatMinSec = (totalSec: number) => {
    const clamped = Math.max(0, Math.round(totalSec));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  };

  const activeWeatherCfg =
    currentWeather ||
    WEATHER_TYPES.find((w) => w.id === currentWeatherId) ||
    WEATHER_TYPES[0];
  const activeWeatherMood = WEATHER_UI_THEMES[activeWeatherCfg.id];
  const weatherForecast = getWeatherForecast(activeWeatherCfg.id, weatherRemainingSec, 3);

  // Sync initialTab if changed
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Fetch Cloud + Offline Vault Saves
  useEffect(() => {
    if (activeTab === 'cloud') {
      fetchCloudSlots();
    }
  }, [activeTab]);

  const fetchCloudSlots = async () => {
    setIsLoadingCloud(true);
    setCloudStatus('');
    try {
      const { slots, offline } = await listBackupSlotsOfflineFirst();
      setCloudSlots(slots);
      if (offline) {
        setCloudStatus('Offline Vault Active — your backup slots are safely stored on this device and will sync when online!');
      }
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const handleCloudUpload = async (slotName: string) => {
    setIsLoadingCloud(true);
    setCloudStatus('Saving backup slot…');
    try {
      const snapshot = onExportSave();
      const { syncedOnline } = await uploadBackupSlotOfflineFirst(
        slotName,
        snapshot.L?.name || 'Mochi Explorer',
        snapshot
      );
      audio.chime();
      setCloudStatus(
        syncedOnline
          ? `Saved to Cloud & Offline Vault (${slotName})! ✨`
          : `Saved to Offline Vault (${slotName}) — will sync to Cloud when back online! 💾`
      );
      await fetchCloudSlots();
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const handleCloudDownload = async (slotName: string) => {
    setIsLoadingCloud(true);
    setCloudStatus(`Loading ${slotName}…`);
    try {
      const { data, source } = await downloadBackupSlotOfflineFirst(slotName);
      if (data && onImportSave(data)) {
        audio.chime();
        setCloudStatus(
          source === 'cloud'
            ? `Loaded ${slotName} from Cloud! 🎉`
            : `Loaded ${slotName} from Offline Vault! 🎉`
        );
        onSave();
      } else {
        setCloudStatus('No saved data found in this backup slot yet');
      }
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const handleQuickSave = () => {
    onSave();
    audio.chime();
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  const handleDownloadSoundtrack = async (idx: number) => {
    if (downloadingTrackIdx !== null || isDownloadingAll) return;
    setDownloadingTrackIdx(idx);
    setTrackDownloadMsg(`Rendering ${MUSIC_TRACKS[idx]?.[1] || 'Track'} to .wav...`);
    try {
      const filename = await audio.downloadTrackAsWav(idx);
      audio.chime();
      setTrackDownloadMsg(`Downloaded ${filename}! 🎵`);
    } catch {
      setTrackDownloadMsg('Could not export audio on this browser.');
    } finally {
      setDownloadingTrackIdx(null);
      setTimeout(() => setTrackDownloadMsg(''), 3400);
    }
  };

  const handleDownloadAllSoundtracks = async () => {
    if (downloadingTrackIdx !== null || isDownloadingAll) return;
    setIsDownloadingAll(true);
    setTrackDownloadMsg('Preparing complete 14-track album archive...');
    try {
      const zipName = await audio.downloadAllTracksZip((cur, total, title) => {
        setTrackDownloadMsg(`⏳ Rendering ${cur}/${total}: ${title}...`);
      });
      audio.chime();
      setTrackDownloadMsg(`🎉 Downloaded ${zipName} (all 14 songs)!`);
    } catch {
      setTrackDownloadMsg('Could not export complete soundtrack on this browser.');
    } finally {
      setIsDownloadingAll(false);
      setTimeout(() => setTrackDownloadMsg(''), 5000);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-modal-safe bg-[#0b0e18]/92 pointer-events-auto">
      <div
        className={`w-full max-w-3xl lg:max-w-4xl storybook-modal rounded-xl sm:rounded-2xl max-h-[97dvh] sm:max-h-[93dvh] flex flex-col animate-in fade-in zoom-in-95 duration-150 overflow-hidden ${
          isCompact ? 'p-2 sm:p-2.5 gap-1.5' : 'p-3.5 sm:p-5 gap-2.5 sm:gap-3.5'
        }`}
      >
        {/* Header Bar */}
        <div
          className={`flex items-center justify-between border-b border-[var(--bd)]/55 shrink-0 gap-2 ${
            isCompact ? 'pb-1.5' : 'pb-2.5'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`${isCompact ? 'text-lg' : 'text-lg sm:text-xl'} shrink-0`}>
              {activeTab === 'settings'
                ? '⚙️'
                : activeTab === 'progress'
                ? '🏆'
                : activeTab === 'cloud'
                ? '☁️'
                : activeTab === 'help'
                ? '🧭'
                : '⏸'}
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-lg font-bold tracking-tight text-[var(--fg)] leading-none truncate">
                {isTitleScreen && activeTab === 'settings'
                  ? 'Game Settings'
                  : 'Mochi Meadows Menu'}
              </h2>
              {!isCompact && (
                <span className="text-[10px] sm:text-[11px] font-semibold text-[#9c7830] dark:text-[#e6c36e] block truncate mt-0.5">
                {activeTab === 'menu'
                  ? 'Adventure Overview & Actions'
                  : activeTab === 'progress'
                  ? 'Collection & Discoveries'
                  : activeTab === 'settings'
                  ? 'Audio, Graphics & Atmosphere'
                  : activeTab === 'cloud'
                  ? 'Cloud & Device Vault Slots'
                  : useTouchUI
                  ? showKeyboardHints
                    ? 'Touch & Keyboard Guide'
                    : 'Touch & Gesture Controls'
                  : 'Keyboard & Mouse Guide'}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            title={showKeyboardHints ? 'Close Menu (Esc)' : 'Close Menu'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg storybook-well hover:border-[#e6c36e] text-[var(--fg)] font-bold text-sm flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Unified Segmented Navigation Control */}
        <div className={`flex storybook-well rounded-xl gap-1 w-full overflow-x-auto touch-pan-x select-none scrollbar-none shrink-0 ${isCompact ? 'p-0.5' : 'p-1'}`}>
          {[
            ['menu', 'Overview'],
            ['progress', 'Progress'],
            ['settings', 'Settings'],
            ['cloud', 'Vault & Cloud'],
            ['help', 'Controls'],
          ].map(([tabKey, label]) => {
            const isActive = activeTab === tabKey;
            return (
              <button
                key={tabKey}
                onClick={() => {
                  audio.noteSpeech(80);
                  setActiveTab(tabKey as any);
                }}
                className={`flex-1 min-h-[36px] sm:min-h-[38px] py-1.5 px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] shadow-xs'
                    : 'text-[var(--fg)]/75 hover:text-[#c89b3c] dark:hover:text-[#e6c36e] hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Container */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 sm:space-y-4 pr-1 text-[var(--fg)] overscroll-contain">
          {/* ================= 1. OVERVIEW TAB ================= */}
          {activeTab === 'menu' && (
            <div className="space-y-2.5 sm:space-y-3.5 py-0.5 sm:py-1">
              {/* Island Completion Card */}
              <div className={`storybook-card rounded-xl ${isCompact ? 'p-3' : 'p-3.5 sm:p-4'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                    Island Journey Completion
                  </span>
                  <span className="text-xl font-mono-num font-bold text-[var(--fg)]">
                    {completionPercentage}%
                  </span>
                </div>

                {/* Precision Progress Gauge */}
                <div className="w-full h-2.5 rounded-sm bg-black/15 dark:bg-black/45 overflow-hidden border border-[var(--bd)]/50">
                  <div
                    className="h-full bg-linear-to-r from-[#b58932] via-[#e6c36e] to-[#f4df9e] transition-all duration-500"
                    style={{ width: `${Math.max(5, completionPercentage)}%` }}
                  />
                </div>

                {/* Milestone Markers */}
                <div className="flex justify-between text-[10px] font-bold opacity-70 mt-1.5 px-0.5">
                  <span>Meadows</span>
                  <span>Reef</span>
                  <span>Sky Kingdom</span>
                  <span>Lullaby Restored</span>
                </div>
              </div>

              {/* Action Buttons Grid */}
              <div className="grid grid-cols-1 min-[500px]:grid-cols-2 gap-2 sm:gap-2.5">
                {!isTitleScreen ? (
                  <button
                    onClick={onResume}
                    className={`${isCompact ? 'p-2.5' : 'p-3.5'} min-h-[52px] bg-linear-to-b from-[#d9b35f] to-[#b58932] border border-[#f0cf7b] hover:brightness-105 text-[#14110a] font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <span className="text-base sm:text-lg shrink-0">▶</span>
                      <div className="text-left min-w-0">
                        <div className="leading-tight truncate">Resume Adventure</div>
                        <div className="text-[10px] opacity-80 font-semibold truncate">Return to exploration</div>
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono-num opacity-80 shrink-0">
                      {useTouchUI ? (showKeyboardHints ? 'Esc' : '▶') : 'ESC'}
                    </span>
                  </button>
                ) : (
                  <button
                    onClick={onClose}
                    className={`${isCompact ? 'p-2.5' : 'p-3.5'} min-h-[52px] bg-linear-to-b from-[#d9b35f] to-[#b58932] border border-[#f0cf7b] text-[#14110a] font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <span className="text-base sm:text-lg shrink-0">🏠</span>
                      <div className="text-left min-w-0">
                        <div className="leading-tight truncate">Back to Title</div>
                        <div className="text-[10px] opacity-80 font-semibold truncate">Return to main screen</div>
                      </div>
                    </div>
                  </button>
                )}

                <button
                  onClick={handleQuickSave}
                  className={`${isCompact ? 'p-2.5' : 'p-3.5'} min-h-[52px] rounded-xl font-bold text-xs sm:text-sm transition-all active:scale-95 flex items-center justify-between gap-2 cursor-pointer ${
                    savedFeedback
                      ? 'storybook-card border-[#5ec474] text-[#399955] dark:text-[#7de69d]'
                      : 'storybook-card hover:border-[#e6c36e]'
                  }`}
                >
                  <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                    <span className="text-base sm:text-lg shrink-0">{savedFeedback ? '✓' : '💾'}</span>
                    <div className="text-left min-w-0">
                      <div className="leading-tight truncate">{savedFeedback ? 'Chronicle Saved' : 'Save Chronicle'}</div>
                      <div className="text-[10px] opacity-70 font-medium truncate">Store progress locally</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-num opacity-65 shrink-0">AUTO 15s</span>
                </button>

                <button
                  onClick={() => {
                    onClose();
                    onOpenJournal();
                  }}
                  className={`${isCompact ? 'p-2.5' : 'p-3.5'} min-h-[52px] storybook-card hover:border-[#e6c36e] font-bold text-xs sm:text-sm rounded-xl transition-all active:scale-95 flex items-center justify-between gap-2 cursor-pointer`}
                >
                  <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                    <span className="text-base sm:text-lg shrink-0">📖</span>
                    <div className="text-left min-w-0">
                      <div className="leading-tight truncate">Dream Journal</div>
                      <div className="text-[10px] opacity-70 font-medium truncate">Quests, verses & cutscenes</div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-num font-bold text-[#9c7830] dark:text-[#e6c36e] shrink-0">{questsDone}/{questsTotal}</span>
                </button>

                <button
                  onClick={() => {
                    onClose();
                    onOpenWardrobe();
                  }}
                  className={`${isCompact ? 'p-2.5' : 'p-3.5'} min-h-[52px] storybook-card hover:border-[#e6c36e] font-bold text-xs sm:text-sm rounded-xl transition-all active:scale-95 flex items-center justify-between gap-2 cursor-pointer`}
                >
                  <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                    <span className="text-base sm:text-lg shrink-0">✨</span>
                    <div className="text-left min-w-0">
                      <div className="leading-tight truncate">Character Studio</div>
                      <div className="text-[10px] opacity-70 font-medium truncate">Appearance, attire & music</div>
                    </div>
                  </div>
                  <span className="text-[10.5px] font-mono-num opacity-65 shrink-0">
                    {useTouchUI ? (showKeyboardHints ? 'C' : '›') : '[C]'}
                  </span>
                </button>

                {onOpenSongWeaver && !isTitleScreen && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenSongWeaver();
                    }}
                    className={`${isCompact ? 'p-2.5' : 'p-3.5'} min-h-[52px] storybook-card hover:border-[#e6c36e] font-bold text-xs sm:text-sm rounded-xl transition-all active:scale-95 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <span className="text-base sm:text-lg shrink-0">🎼</span>
                      <div className="text-left min-w-0">
                        <div className="leading-tight truncate">Song Weaver</div>
                        <div className="text-[10px] opacity-70 font-medium truncate">Compose pentatonic music boxes</div>
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono-num opacity-65 shrink-0">
                      {useTouchUI ? (showKeyboardHints ? 'K' : '›') : '[K]'}
                    </span>
                  </button>
                )}

                {onOpenCottage && !isTitleScreen && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenCottage();
                    }}
                    className={`${isCompact ? 'p-2.5' : 'p-3.5'} min-h-[52px] storybook-card hover:border-[#e6c36e] font-bold text-xs sm:text-sm rounded-xl transition-all active:scale-95 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <span className="text-base sm:text-lg shrink-0">🏡</span>
                      <div className="text-left min-w-0">
                        <div className="leading-tight truncate">Moonlit Cottage</div>
                        <div className="text-[10px] opacity-70 font-medium truncate">Decorate room, garden &amp; hamlet</div>
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono-num opacity-65 shrink-0">
                      {useTouchUI ? (showKeyboardHints ? 'H' : '›') : '[H]'}
                    </span>
                  </button>
                )}

                {onOpenBottles && !isTitleScreen && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenBottles();
                    }}
                    className={`${isCompact ? 'p-2.5' : 'p-3.5'} min-h-[52px] storybook-card hover:border-[#e6c36e] font-bold text-xs sm:text-sm rounded-xl transition-all active:scale-95 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <span className="text-base sm:text-lg shrink-0">🍾</span>
                      <div className="text-left min-w-0">
                        <div className="leading-tight truncate">Seaside Postcards</div>
                        <div className="text-[10px] opacity-70 font-medium truncate">Read &amp; float messages in a bottle</div>
                      </div>
                    </div>
                  </button>
                )}

                {onOpenMap && !isTitleScreen && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenMap();
                    }}
                    className={`${onOpenBottles ? '' : 'col-span-1 min-[500px]:col-span-2 '}${isCompact ? 'p-2.5' : 'p-3.5'} min-h-[52px] storybook-card border-[#e6c36e]/65 hover:border-[#e6c36e] font-bold text-xs sm:text-sm rounded-xl transition-all active:scale-95 flex items-center justify-between gap-2 cursor-pointer`}
                  >
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <span className="text-base sm:text-lg shrink-0">🗺️</span>
                      <div className="text-left min-w-0">
                        <div className="leading-tight truncate">Interactive World Atlas</div>
                        <div className="text-[10px] opacity-70 font-medium truncate">Inspect 8 islands &amp; 5 realm layers</div>
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono-num text-[#9c7830] dark:text-[#e6c36e] shrink-0">
                      {useTouchUI ? (showKeyboardHints ? 'M' : '›') : '[M]'}
                    </span>
                  </button>
                )}
              </div>

              {/* Weather Forecast Planner Card */}
              <div className={`storybook-card rounded-2xl space-y-2.5 ${isCompact ? 'p-3' : 'p-3.5'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black flex items-center gap-1.5 text-[var(--ac)]">
                      <span>🔭</span> Weather Forecast
                    </div>
                    <div className="text-[10px] font-bold opacity-75">
                      Plan treks, sprinting, and spellcasting around the predicted weather cycle
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      audio.noteSpeech(80);
                      setActiveTab('settings');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--bd)]/35 hover:bg-[var(--ac)] hover:text-white text-[10px] font-black transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Full Almanac →
                  </button>
                </div>

                <div className="grid grid-cols-1 min-[560px]:grid-cols-3 gap-2">
                  {/* Current Active Weather */}
                  <div
                    className="p-2.5 rounded-xl bg-[var(--card)] border-2 space-y-1.5"
                    style={{ borderColor: activeWeatherMood.accentHint }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="px-1.5 py-0.5 rounded-md text-white text-[8.5px] font-black uppercase tracking-wider"
                        style={{ backgroundColor: activeWeatherMood.accentHint }}
                      >
                        Now
                      </span>
                      <span className="text-[10px] font-extrabold opacity-80 tabular-nums">
                        {formatMinSec(weatherRemainingSec)} left
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-lg shrink-0">{activeWeatherCfg.icon}</span>
                      <span className="text-xs font-black truncate text-[var(--fg)]">
                        {activeWeatherCfg.name}
                      </span>
                    </div>
                    <WeatherEffectBadges badges={activeWeatherCfg.effectBadges} compact />
                  </div>

                  {/* Next Two Upcoming Weather States */}
                  {weatherForecast.slice(0, 2).map((entry, idx) => {
                    const entryMood = WEATHER_UI_THEMES[entry.weather.id];
                    return (
                      <div
                        key={`${entry.weather.id}-${idx}`}
                        className="p-2.5 rounded-xl bg-[var(--card)] border border-[var(--bd)] space-y-1.5 flex flex-col justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="px-1.5 py-0.5 rounded-md text-[8.5px] font-black uppercase tracking-wider text-white"
                              style={{ backgroundColor: entryMood.accentHint }}
                            >
                              {idx === 0 ? 'Next Up' : 'After That'}
                            </span>
                            <span className="text-[10px] font-extrabold opacity-80 tabular-nums">
                              In {formatMinSec(entry.startsInSec)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-lg shrink-0">{entry.weather.icon}</span>
                            <span className="text-xs font-black truncate text-[var(--fg)]">
                              {entry.weather.name}
                            </span>
                          </div>
                          <WeatherEffectBadges badges={entry.weather.effectBadges} compact />
                        </div>
                        <div className="text-[9.5px] font-bold opacity-75 leading-snug line-clamp-2 pt-0.5">
                          {entry.explorationTip}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Install & Offline Mode Card */}
              <PWAInstallButton variant="menu" />

              {/* Save & Quit Button */}
              {!isTitleScreen && (
                <div className="space-y-2 mt-1">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={onQuitToTitle}
                      className="flex-1 p-2.5 storybook-card hover:border-[#e6c36e] font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      <span>🏠</span>
                      <span>Save Slot {currentSlot} &amp; Exit to Title</span>
                    </button>
                    {onStartFreshInSlot && (
                      <button
                        onClick={() => setConfirmResetSlot((v) => !v)}
                        className="sm:w-auto px-3.5 p-2.5 storybook-well hover:border-[#e55d75] hover:text-[#e55d75] font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <span>↺</span>
                        <span>Start Fresh (Slot {currentSlot})</span>
                      </button>
                    )}
                  </div>
                  {confirmResetSlot && onStartFreshInSlot && (
                    <div className="p-3 rounded-xl bg-[#e55d75]/12 border border-[#e55d75]/60 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                      <span>Erase Slot {currentSlot} and begin a brand-new journey from Chapter 1?</span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => {
                            setConfirmResetSlot(false);
                            onStartFreshInSlot();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#d9445f] hover:brightness-105 text-white text-xs font-bold cursor-pointer"
                        >
                          Yes, Start Fresh
                        </button>
                        <button
                          onClick={() => setConfirmResetSlot(false)}
                          className="px-3 py-1.5 rounded-lg storybook-well text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================= 2. PROGRESS TAB ================= */}
          {activeTab === 'progress' && (
            <div className="space-y-4 py-1">
              {/* Stat Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { icon: '🪙', label: 'Coins', val: coins },
                  { icon: '✨', label: 'Star Gems', val: `${starsGot} / ${starsTotal}` },
                  { icon: '🐚', label: 'Sea Pearls', val: `${pearlsGot} / ${pearlsTotal}` },
                  { icon: '🪶', label: 'Cloud Feathers', val: `${feathersGot} / ${feathersTotal}` },
                  { icon: '🌈', label: 'Rainbow Rings', val: `${ringsGot} / ${ringsTotal}` },
                  { icon: '📜', label: 'Quests Done', val: `${questsDone} / ${questsTotal}` },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 storybook-card rounded-xl flex items-center gap-2.5"
                  >
                    <span className="text-2xl">{item.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] truncate">
                        {item.label}
                      </div>
                      <div className="text-sm font-mono-num font-bold truncate">{item.val}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Achievements Section */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] flex items-center gap-1.5">
                    <span>🏆</span> Island Milestones
                  </h3>
                  <span className="text-xs font-mono-num font-bold opacity-75">
                    {unlockedAchievements.length} / {ACHIEVEMENTS.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-2">
                  {ACHIEVEMENTS.map((ach) => {
                    const unlocked = unlockedAchievements.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`p-2.5 rounded-xl border transition-all ${
                          unlocked
                            ? 'storybook-card border-[#e6c36e]/65'
                            : 'storybook-well opacity-55'
                        }`}
                      >
                        <div className="font-bold text-xs flex items-center gap-1.5 text-[var(--fg)]">
                          <span className="text-base">{unlocked ? ach.icon : '🔒'}</span>
                          <span className="truncate">{ach.title}</span>
                        </div>
                        <div className="text-[11px] opacity-75 mt-0.5 font-medium leading-snug">
                          {ach.desc}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Fish Log Section */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] flex items-center gap-1.5">
                    <span>🎣</span> Fish Encyclopedia
                  </h3>
                  <span className="text-xs font-mono-num font-bold opacity-75">
                    {Object.keys(fishLog).length} / {FISH_SPECIES.length} species
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {FISH_SPECIES.map((fish) => {
                    const count = fishLog[fish.name] || 0;
                    const caught = count > 0;
                    return (
                      <div
                        key={fish.name}
                        className={`p-2.5 rounded-xl border text-center transition-all ${
                          caught
                            ? 'storybook-card'
                            : 'storybook-well opacity-45'
                        }`}
                      >
                        <div className="text-2xl">{caught ? fish.icon : '❔'}</div>
                        <div className="font-bold text-xs mt-1 truncate">{caught ? fish.name : 'Unknown Fish'}</div>
                        <div className="text-[10px] font-mono-num text-[#9c7830] dark:text-[#e6c36e] font-semibold mt-0.5">
                          {caught ? `×${count} · ${fish.coins} 🪙` : fish.rarity}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================= 3. SETTINGS TAB ================= */}
          {activeTab === 'settings' && (
            <div className="space-y-4 py-1">
              {/* Master Volume */}
              <div className="p-3.5 storybook-card rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs font-bold">
                  <span className="flex items-center gap-1.5">
                    <span>{settings.vol > 0 ? '🔊' : '🔇'}</span>
                    <span>Master Audio Volume</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const newVol = settings.vol > 0 ? 0 : 0.8;
                        onUpdateSettings('vol', newVol);
                        audio.setVolume(newVol);
                      }}
                      className="px-2 py-0.5 rounded-md storybook-well hover:border-[#e6c36e] text-[11px] font-bold cursor-pointer"
                    >
                      {settings.vol > 0 ? 'Mute' : 'Unmute'}
                    </button>
                    <span className="font-mono-num">{Math.round(settings.vol * 100)}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.vol}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      onUpdateSettings('vol', val);
                      audio.setVolume(val);
                    }}
                    className="w-full accent-[#c89b3c] h-2 rounded-lg cursor-pointer"
                  />
                  <button
                    onClick={() => audio.chime()}
                    title="Play sound test"
                    className="px-2.5 py-1 rounded-lg storybook-well hover:border-[#e6c36e] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Test
                  </button>
                </div>
              </div>

              {/* Live Natural World Cycles (Automatic Seasons & Weather) */}
              {(() => {
                const activeSeasonId = normalizeSeasonId(currentSeason);
                const activeSeason = SEASON_THEMES[activeSeasonId];
                const seasonElapsed = Math.max(0, SEASON_DURATION_SEC - seasonRemainingSec);
                const seasonPct = Math.min(100, Math.max(4, Math.round((seasonElapsed / SEASON_DURATION_SEC) * 100)));
                const sMin = Math.floor(seasonRemainingSec / 60);
                const sSec = seasonRemainingSec % 60;

                const weatherDur = activeWeatherCfg.duration || 140;
                const weatherElapsed = Math.max(0, weatherDur - weatherRemainingSec);
                const weatherPct = Math.min(100, Math.max(4, Math.round((weatherElapsed / weatherDur) * 100)));
                const wMin = Math.floor(weatherRemainingSec / 60);
                const wSec = weatherRemainingSec % 60;
                const weatherMood = activeWeatherMood;

                return (
                  <div className="storybook-card rounded-2xl p-3.5 space-y-3">
                    <div className="flex flex-wrap justify-between items-center gap-1 text-xs font-black">
                      <span className="flex items-center gap-1.5 text-[var(--ac)]">
                        <span>🌍</span> Natural World Cycles &amp; Living UI
                      </span>
                      <span className="text-[10.5px] opacity-75 font-bold">
                        Seasons &amp; weather progress automatically
                      </span>
                    </div>

                    <div className="grid grid-cols-1 min-[560px]:grid-cols-2 gap-2.5">
                      {/* Active Season Read-Only Card */}
                      <div className="p-3 rounded-2xl bg-[var(--card)] border border-[var(--bd)] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-2xl">{activeSeason.icon}</span>
                            <div className="min-w-0">
                              <div className="font-black text-xs text-[var(--fg)] truncate">
                                {activeSeason.name} · {activeSeason.subtitle}
                              </div>
                              <div className="text-[10px] font-bold opacity-75 truncate">
                                Next season in {sMin}m {String(sSec).padStart(2, '0')}s
                              </div>
                            </div>
                          </div>
                          <span
                            className="px-2 py-0.5 rounded-md text-white text-[9px] font-black uppercase tracking-wider shrink-0"
                            style={{ backgroundColor: activeSeason.ui.accent }}
                          >
                            12m Cycle
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-sm bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-sm transition-all duration-700"
                            style={{ width: `${seasonPct}%`, backgroundColor: activeSeason.ui.accent }}
                          />
                        </div>
                        <div className="grid grid-cols-4 gap-1 pt-0.5">
                          {SEASON_ORDER.map((sid) => {
                            const st = SEASON_THEMES[sid];
                            const isCur = sid === activeSeasonId;
                            return (
                              <div
                                key={sid}
                                className={`px-1 py-1 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 ${
                                  isCur ? 'text-white shadow-xs' : 'bg-black/5 dark:bg-white/5 opacity-60'
                                }`}
                                style={isCur ? { backgroundColor: st.ui.accent } : undefined}
                              >
                                <span>{st.icon}</span>
                                <span className="truncate">{st.name}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Active Weather Read-Only Card */}
                      <div className="p-3 rounded-2xl bg-[var(--card)] border border-[var(--bd)] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-2xl">{activeWeatherCfg.icon}</span>
                            <div className="min-w-0">
                              <div className="font-black text-xs text-[var(--fg)] truncate">
                                {activeWeatherCfg.name} · {weatherMood.moodLabel}
                              </div>
                              <div className="text-[10px] font-bold opacity-75 truncate">
                                Next weather in {wMin}m {String(wSec).padStart(2, '0')}s
                              </div>
                            </div>
                          </div>
                          <span
                            className="px-2 py-0.5 rounded-md text-white text-[9px] font-black uppercase tracking-wider shrink-0"
                            style={{ backgroundColor: weatherMood.accentHint }}
                          >
                            ~2.4m Cycle
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-sm bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-sm transition-all duration-700"
                            style={{ width: `${weatherPct}%`, backgroundColor: weatherMood.accentHint }}
                          />
                        </div>
                        <div className="text-[10px] font-bold opacity-75 leading-snug line-clamp-2">
                          {activeWeatherCfg.description}
                        </div>
                        <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                          <WeatherEffectBadges badges={activeWeatherCfg.effectBadges} showLabels />
                        </div>
                      </div>
                    </div>

                    {/* Detailed Upcoming Weather Forecast */}
                    <div className="p-3 rounded-2xl bg-[var(--card)] border border-[var(--bd)] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-black flex items-center gap-1.5 text-[var(--fg)]">
                          <span>🔭</span> Upcoming Weather Forecast (Next 3 Spells)
                        </div>
                        <span className="text-[9.5px] font-bold opacity-70">
                          Deterministic archipelago cycle
                        </span>
                      </div>
                      <div className="grid grid-cols-1 min-[560px]:grid-cols-3 gap-2">
                        {weatherForecast.map((entry, idx) => {
                          const entryMood = WEATHER_UI_THEMES[entry.weather.id];
                          return (
                            <div
                              key={`${entry.weather.id}-almanac-${idx}`}
                              className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-[var(--bd)]/70 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className="px-1.5 py-0.5 rounded-md text-white text-[8.5px] font-black uppercase tracking-wider"
                                  style={{ backgroundColor: entryMood.accentHint }}
                                >
                                  {idx === 0 ? 'Next' : idx === 1 ? '+2 Spells' : '+3 Spells'}
                                </span>
                                <span className="text-[10px] font-extrabold opacity-75 tabular-nums">
                                  In {formatMinSec(entry.startsInSec)}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-lg shrink-0">{entry.weather.icon}</span>
                                <div className="min-w-0">
                                  <div className="text-[11px] font-black truncate text-[var(--fg)]">
                                    {entry.weather.name}
                                  </div>
                                  <div className="text-[9px] font-bold opacity-70">
                                    Lasts {formatMinSec(entry.durationSec)}
                                  </div>
                                </div>
                              </div>
                              <WeatherEffectBadges badges={entry.weather.effectBadges} showLabels />
                              <div className="text-[9.5px] font-bold opacity-75 leading-snug">
                                {entry.explorationTip}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Island Soundtrack & Offline Downloads */}
              <div className="storybook-card rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-xs font-bold flex items-center gap-1.5 text-[#9c7830] dark:text-[#e6c36e]">
                      <span>🎼</span> Island Soundtrack & Offline Downloads
                    </div>
                    <div className="text-[10px] font-medium opacity-75">
                      Pick a song, export a single 44.1kHz WAV, or download the entire 14-song album at once
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      onClick={() =>
                        handleDownloadSoundtrack(currentTrackIndex >= 1 && currentTrackIndex <= 14 ? currentTrackIndex : 1)
                      }
                      disabled={downloadingTrackIdx !== null || isDownloadingAll}
                      className="px-3 py-2 rounded-lg bg-linear-to-b from-[#d9b35f] to-[#b58932] hover:brightness-105 text-[#14110a] text-xs font-bold shadow-xs transition-transform active:scale-95 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {downloadingTrackIdx !== null ? 'Rendering...' : 'Download Selected (.wav)'}
                    </button>
                    <button
                      onClick={handleDownloadAllSoundtracks}
                      disabled={downloadingTrackIdx !== null || isDownloadingAll}
                      className="px-3 py-2 rounded-lg storybook-well hover:border-[#e6c36e] text-[var(--fg)] text-xs font-bold shadow-xs transition-transform active:scale-95 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                      title="Render and download all 14 game songs together inside one ZIP archive"
                    >
                      {isDownloadingAll ? 'Bundling All 14...' : 'All Songs (.zip)'}
                    </button>
                  </div>
                </div>

                {trackDownloadMsg && (
                  <div className="px-2.5 py-1 rounded-lg bg-[#e6c36e]/15 border border-[#e6c36e] text-[11px] font-bold text-center">
                    {trackDownloadMsg}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
                  {MUSIC_TRACKS.slice(0, 16).map(([icon, name], idx) => (
                    <button
                      key={name}
                      onClick={() => {
                        audio.init();
                        onSelectTrack?.(idx);
                      }}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-all cursor-pointer truncate text-left ${
                        currentTrackIndex === idx
                          ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                          : 'storybook-well hover:border-[#e6c36e]'
                      }`}
                      title={name}
                    >
                      {icon} {name.split('(')[0].trim()}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3D Camera & Perspective */}
              <div className="storybook-card rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-xs font-bold flex items-center gap-1.5 text-[#9c7830] dark:text-[#e6c36e]">
                      <span>🎥</span> 3D Camera &amp; Perspective
                    </div>
                    <div className="text-[10.5px] font-medium opacity-75">
                      {useTouchUI && !showKeyboardHints
                        ? 'Choose your camera preset, drag to orbit, or pinch with two fingers to zoom'
                        : useTouchUI && showKeyboardHints
                        ? 'Choose your camera preset, drag to orbit, or pinch / scroll to zoom (Key V)'
                        : 'Choose your camera preset, or drag in-world to orbit and scroll to zoom '}
                      {!useTouchUI && <span className="opacity-75 hidden sm:inline font-mono-num">(Key V)</span>}
                    </div>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-[var(--bd)]/50 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { val: 0, label: 'Adventure 3rd' },
                      { val: 1, label: 'Action Shoulder' },
                      { val: 2, label: 'Grand Panorama' },
                      { val: 3, label: '1st Person' },
                      { val: 4, label: '3rd Person (Forward)' },
                      { val: 5, label: '3rd Person (Backward)' },
                    ].map((cam) => {
                      const active = (settings.camPreset ?? 0) === cam.val;
                      return (
                        <button
                          key={cam.val}
                          onClick={() => onUpdateSettings('camPreset', cam.val)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-[10.5px] sm:text-[11px] font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                              : 'storybook-well hover:border-[#e6c36e]'
                          }`}
                        >
                          {cam.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Adaptive Input Controls Mode */}
              <div className="storybook-card rounded-xl p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-xs font-bold flex items-center gap-1.5 text-[#9c7830] dark:text-[#e6c36e]">
                      <span>{useTouchUI ? '📱' : '⌨️'}</span> Controls &amp; Device Layout
                    </div>
                    <div className="text-[10.5px] font-medium opacity-75">
                      Detected:{' '}
                      {deviceScreenType === 'phone'
                        ? 'Phone'
                        : deviceScreenType === 'tablet'
                        ? 'Tablet'
                        : 'Desktop PC'}
                      {hasHardwareKeyboard && deviceScreenType !== 'desktop' ? ' + Keyboard' : ''}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { val: 0, label: 'Auto' },
                    { val: 1, label: 'Touch' },
                    { val: 2, label: 'Keyboard' },
                  ].map((mode) => {
                    const active = (settings.inputMode ?? 0) === mode.val;
                    return (
                      <button
                        key={mode.val}
                        onClick={() => onUpdateSettings('inputMode', mode.val)}
                        className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                            : 'storybook-well hover:border-[#e6c36e]'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-[var(--bd)]/50 flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold opacity-90 flex items-center gap-1.5">
                      <span>〰️</span>
                      <span>Joystick Motion Smoothing &amp; Damping</span>
                    </div>
                    <div className="text-[10px] font-medium opacity-70 leading-tight mt-0.5">
                      Filters thumb jitter, shapes deadzone precision &amp; adds smooth momentum curves to touch steering.
                    </div>
                  </div>
                  <button
                    onClick={() => onUpdateSettings('touchSmoothing', (settings.touchSmoothing ?? 1) ? 0 : 1)}
                    className={`w-11 h-6 rounded-lg border transition-colors p-0.5 flex items-center shrink-0 cursor-pointer ${
                      (settings.touchSmoothing ?? 1)
                        ? 'bg-[#c89b3c] border-[#f0cf7b] justify-end'
                        : 'storybook-well justify-start'
                    }`}
                    aria-label="Toggle joystick motion smoothing and momentum damping"
                    aria-pressed={Boolean(settings.touchSmoothing ?? 1)}
                  >
                    <div className="w-4.5 h-4.5 rounded-md bg-white shadow-sm" />
                  </button>
                </div>
              </div>

              {/* Graphics Tier & Post-Processing */}
              <div className="storybook-card rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-xs font-bold flex items-center gap-1.5 text-[#9c7830] dark:text-[#e6c36e]">
                      <span>💎</span> Graphics Quality &amp; Bloom
                    </div>
                    <div className="text-[10.5px] font-medium opacity-75">
                      Auto adapts to your GPU; Ultra RTX unlocks 4096 soft shadows, expanded draw radius &amp; crisp render scale.
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { val: 0, label: 'Auto' },
                    { val: 1, label: 'Smooth' },
                    { val: 2, label: 'High' },
                    { val: 3, label: 'Ultra RTX' },
                  ].map((tier) => {
                    const active = (settings.gfxQuality ?? 0) === tier.val;
                    return (
                      <button
                        key={tier.val}
                        onClick={() => onUpdateSettings('gfxQuality', tier.val)}
                        className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                            : 'storybook-well hover:border-[#e6c36e]'
                        }`}
                      >
                        {tier.label}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-1 border-t border-[var(--bd)]/50 flex items-center justify-between gap-2">
                  <div className="text-[11px] font-semibold opacity-85">
                    Atmospheric Bloom &amp; Spell Glow
                  </div>
                  <button
                    onClick={() => onUpdateSettings('bloom', (settings.bloom ?? 1) ? 0 : 1)}
                    className={`w-11 h-6 rounded-lg border transition-colors p-0.5 flex items-center shrink-0 cursor-pointer ${
                      (settings.bloom ?? 1) ? 'bg-[#c89b3c] border-[#f0cf7b] justify-end' : 'storybook-well justify-start'
                    }`}
                    aria-label="Toggle atmospheric bloom glow"
                  >
                    <div className="w-4.5 h-4.5 rounded-md bg-white shadow-sm" />
                  </button>
                </div>
              </div>

              {/* Game Toggles */}
              <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-2 sm:gap-2.5">
                {[
                  ['low', 'Low Graphics Mode', 'Reduces particle density for battery saving', '⚡'],
                  ['night', 'Day & Night Cycle', '7-minute ambient lighting with evening stars', '🌙'],
                  ['auto', 'Autosave to Browser', 'Automatically backs up journey every 15s', '💾'],
                  [
                    'hints',
                    'Controls & Guidance',
                    useTouchUI && !showKeyboardHints
                      ? 'Shows action prompts and exploration hints in HUD'
                      : 'Shows keyboard and interaction hints in HUD',
                    '💡',
                  ],
                ].map(([key, title, desc, icon]) => {
                  const isOn = Boolean(settings[key as keyof typeof settings]);
                  return (
                    <button
                      key={key}
                      onClick={() => onUpdateSettings(key, isOn ? 0 : 1)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isOn
                          ? 'storybook-card border-[#e6c36e]/65'
                          : 'storybook-well opacity-65'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 font-bold text-xs">
                          <span>{icon}</span>
                          <span>{title}</span>
                        </div>
                        <div className="text-[11px] opacity-75 mt-0.5 font-medium leading-tight line-clamp-2">
                          {desc}
                        </div>
                      </div>

                      {/* Tactile Toggle Switch */}
                      <div
                        className={`w-11 h-6 rounded-lg border transition-colors p-0.5 flex items-center shrink-0 ${
                          isOn ? 'bg-[#c89b3c] border-[#f0cf7b] justify-end' : 'storybook-well justify-start'
                        }`}
                      >
                        <div className="w-4.5 h-4.5 rounded-md bg-white shadow-sm" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 4. CLOUD SAVES TAB ================= */}
          {activeTab === 'cloud' && (
            <div className="space-y-3 py-1">
              <div className="storybook-card rounded-xl p-3 text-xs font-medium leading-relaxed flex flex-col min-[480px]:flex-row items-start min-[480px]:items-center justify-between gap-2.5 sm:gap-3">
                <div>
                  <span className="font-bold text-[#9c7830] dark:text-[#e6c36e]">Cloud &amp; Offline Vault Saves:</span> Save anytime — stored in this device&apos;s persistent vault offline and synced to server backup slots when online.
                </div>
                <button
                  onClick={fetchCloudSlots}
                  disabled={isLoadingCloud}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg storybook-well hover:border-[#e6c36e] text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
                >
                  Refresh
                </button>
              </div>

              {cloudStatus && (
                <div className="p-2.5 rounded-xl bg-[#e6c36e]/15 border border-[#e6c36e]/60 text-xs font-bold text-center text-[var(--fg)] animate-in fade-in">
                  {cloudStatus}
                </div>
              )}

              <div className="space-y-2">
                {['slot-1', 'slot-2', 'slot-3'].map((slotId, index) => {
                  const existing = cloudSlots.find((s) => s.slot === slotId);
                  return (
                    <div
                      key={slotId}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 sm:p-3.5 storybook-card rounded-xl"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 shrink-0 rounded-lg storybook-well flex items-center justify-center text-xl">
                          {existing?.source === 'offline-vault' ? '💾' : '☁️'}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm flex flex-wrap items-center gap-1.5">
                            <span className="font-display">Backup Slot #{index + 1}</span>
                            {existing?.pendingSync ? (
                              <span className="text-[10px] font-mono-num font-bold text-[#c89b3c] dark:text-[#e6c36e]">
                                · Pending Sync
                              </span>
                            ) : existing?.source === 'offline-vault' ? (
                              <span className="text-[10px] font-mono-num font-bold text-[#529dc8]">
                                · Offline Vault
                              </span>
                            ) : existing?.source === 'cloud' ? (
                              <span className="text-[10px] font-mono-num font-bold text-[#399955] dark:text-[#7de69d]">
                                · Synced
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] opacity-75 font-mono-num mt-0.5 truncate">
                            {existing ? (
                              <span>
                                {existing.playerName} · {new Date(existing.updatedAt).toLocaleDateString()} {new Date(existing.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            ) : (
                              <span className="opacity-55">Empty backup slot</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          disabled={isLoadingCloud}
                          onClick={() => handleCloudUpload(slotId)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-linear-to-b from-[#d9b35f] to-[#b58932] hover:brightness-105 text-[#14110a] text-xs font-bold transition-transform active:scale-95 shadow-xs cursor-pointer"
                        >
                          Save Backup
                        </button>
                        {existing && (
                          <button
                            disabled={isLoadingCloud}
                            onClick={() => handleCloudDownload(slotId)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-linear-to-b from-[#499f62] to-[#347848] hover:brightness-105 text-white text-xs font-bold transition-transform active:scale-95 shadow-xs cursor-pointer"
                          >
                            Load
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 5. HELP TAB ================= */}
          {activeTab === 'help' && (() => {
            const touchSection = (
              <div className="storybook-card rounded-xl p-3.5 space-y-1.5">
                <div className="font-display font-bold text-xs uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] flex items-center gap-1.5">
                  <span>📱</span>{' '}
                  {deviceScreenType === 'tablet'
                    ? 'Tablet Touch & Gesture Controls'
                    : 'Phone & Touch Controls'}
                </div>
                <ul className="space-y-1 text-xs opacity-90 list-disc list-inside">
                  <li><strong>Virtual Analog Stick:</strong> Bottom-left thumbstick moves Mochi smoothly in any direction. Push outward past 80% to sprint or freestyle swim! Toggle <strong>Smooth / Raw</strong> next to the stick (or in Settings) for motion smoothing &amp; momentum damping.</li>
                  <li><strong>Action Cluster:</strong> Bottom-right buttons trigger Jump / Dolphin Leap (⬆️/🐬), Dash (⚡), Talk (💬), Fish (🎣), Market (🏪), Portal, and Dive (🤿).</li>
                  <li>
                    <strong>Magic Spells:</strong>{' '}
                    {deviceScreenType === 'phone'
                      ? 'Tap ✨ to open your Spell Tray, or tap 🔄 on the purple orb to cycle spells and tap the orb to cast.'
                      : 'Tap any spell icon along the bottom dock to cast it, or use the purple Spell Orb & 🔄 cycle button.'}
                  </li>
                  <li><strong>3D Fishing:</strong> Tap 🎣 near water to sit on the ledge, then press &amp; hold the blue Reel button until you haul in a catch.</li>
                  <li><strong>Camera &amp; Tap-to-Move:</strong> Drag with 1 finger to orbit, pinch with 2 fingers to zoom, tap ground to walk there, or pick camera views via the Camera button.</li>
                  <li><strong>Interactive World Atlas:</strong> Tap the top-right minimap to open the 5-layer atlas, then pinch to zoom, drag to pan, and tap pins to inspect or Warp.</li>
                </ul>
              </div>
            );

            const keyboardGrid = (
              <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-2 text-xs">
                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Move Mochi</span>
                  <div className="flex gap-1 font-mono-num text-[11px]">
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">W</kbd>
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">A</kbd>
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">S</kbd>
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">D</kbd>
                  </div>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Sprint / Freestyle Swim</span>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600 font-mono-num text-[11px]">Shift</kbd>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Jump / Dolphin Leap / Reel Fish</span>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600 font-mono-num text-[11px]">Space</kbd>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Quick Dash</span>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600 font-mono-num text-[11px]">Q</kbd>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Talk / Market / House Action</span>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600 font-mono-num text-[11px]">E / Enter</kbd>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Dive / Use Portal</span>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600 font-mono-num text-[11px]">F</kbd>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Cast Magic Spells</span>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600 font-mono-num text-[11px]">1–9 · 0 · - · =</kbd>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Fishing Minigame / Teleport</span>
                  <div className="flex gap-1 font-mono-num text-[11px]">
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">R</kbd>
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">T</kbd>
                  </div>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Full World Atlas</span>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600 font-mono-num text-[11px]">M / Click Minimap</kbd>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Journal / Look / Cottage / Weaver</span>
                  <div className="flex gap-1 font-mono-num text-[11px]">
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">J</kbd>
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">C</kbd>
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">H</kbd>
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">K</kbd>
                  </div>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Cycle Camera / Music</span>
                  <div className="flex items-center gap-1 font-mono-num text-[11px]">
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">V</kbd>
                    <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">N</kbd>
                    <span>· Drag</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-1.5 storybook-well rounded-lg">
                  <span>Pause / Close Menu</span>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600 font-mono-num text-[11px]">Esc</kbd>
                </div>
              </div>
            );

            return (
              <div className="space-y-3 text-xs font-medium leading-relaxed py-1">
                {useTouchUI ? (
                  <>
                    {touchSection}
                    <details
                      open={hasHardwareKeyboard}
                      className="storybook-card rounded-xl p-3.5"
                    >
                      <summary className="font-display font-bold text-xs uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] flex items-center justify-between cursor-pointer select-none">
                        <span className="flex items-center gap-1.5">
                          <span>⌨️</span> External / Bluetooth Keyboard Shortcuts
                        </span>
                        <span className="text-[10px] opacity-75 normal-case">
                          {hasHardwareKeyboard ? 'Detected' : 'Optional'}
                        </span>
                      </summary>
                      <div className="pt-2.5">{keyboardGrid}</div>
                    </details>
                  </>
                ) : (
                  <>
                    <div className="storybook-card rounded-xl p-3.5 space-y-2">
                      <div className="font-display font-bold text-xs uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] flex items-center gap-1.5">
                        <span>⌨️</span> Keyboard &amp; Mouse Shortcuts
                      </div>
                      {keyboardGrid}
                    </div>
                    {touchSection}
                  </>
                )}

                {/* Tips & Guidance */}
                <div className="storybook-card rounded-xl p-3.5 space-y-1.5">
                  <div className="font-display font-bold text-xs uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                    Island Exploration Tips
                  </div>
                  <ul className="space-y-1 text-xs opacity-90 list-disc list-inside">
                    <li>Talk to Pip the Bunny Baker near your waking spot to begin your quest.</li>
                    <li>
                      In water, pick up sea pearls or cast Bloom{' '}
                      {showKeyboardHints ? '(Key 7)' : '(🌸 in Spells)'} to replenish your oxygen bar.
                    </li>
                    <li>
                      Soar into the Cirrus Sky Kingdom with Cloud Wings{' '}
                      {showKeyboardHints ? '(Key 2)' : '(☁️ in Spells)'} once unlocked in Chapter 4!
                    </li>
                    <li>Villagers react to the changing weather—talk to them or watch them dance and shelter!</li>
                    <li>Inside Moonlit Cottage, soak in the cedar tub, nap in bed, sit on chairs &amp; benches, or read storybooks.</li>
                  </ul>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Footer Bar */}
        <div className="pt-2 border-t border-[var(--bd)]/55 flex items-center justify-between text-xs shrink-0 gap-2">
          <span className="text-[11px] font-medium opacity-60 truncate">
            {useTouchUI
              ? showKeyboardHints
                ? 'Esc or tap Close Menu'
                : 'Tap ✕ or Close Menu to return'
              : 'Esc closes menu'}
          </span>
          <button
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-linear-to-b from-[#d9b35f] to-[#b58932] hover:brightness-105 text-[#14110a] text-xs font-bold shadow-xs transition-transform active:scale-95 cursor-pointer shrink-0"
          >
            ✕ Close Menu
          </button>
        </div>
      </div>
    </div>
  );
};
