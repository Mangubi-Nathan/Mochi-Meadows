/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  DailyGazetteIssue,
  GazetteComic,
  GazetteLibraryItem,
  GazetteWorldContext,
  bumpGazetteViewSeq,
  getCurrentEditionSlot,
  getDailyGazetteIssue,
  getLocalDateKey,
  getNextPressCountdownMs,
  isTriviaSlotClaimed,
  markGazetteSlotSeen,
  markTriviaSlotClaimed,
} from '../game/gazetteData';
import {
  GazetteEmblemKind,
  renderComicPanelSnapshot,
  renderEmblemSnapshot,
} from '../game/gazette3DStage';
import { ComicStripRenderer } from './ComicStripRenderer';
import { Gazette3DViewport } from './Gazette3DViewport';
import { resolveApiUrl } from '../game/nativePlatform';
import { useDeviceProfile } from '../game/useDeviceProfile';

interface GazetteModalProps {
  onClose: () => void;
  activeWeather?: {
    name: string;
    icon: string;
    description: string;
  };
  worldContext?: GazetteWorldContext;
  coins: number;
  onSpendCoins: (amount: number, reason: string) => boolean;
  onEarnCoins: (amount: number, reason: string) => void;
  library: GazetteLibraryItem[];
  onSaveToLibrary: (item: GazetteLibraryItem) => void;
  onToggleKeepLibraryItem: (id: string) => void;
  onDeleteLibraryItem: (id: string) => void;
  onRestoreLibraryItem?: (item: GazetteLibraryItem) => void;
  onClearUnkeptLibraryItems?: () => void;
  onEditionSeen?: (slot: number) => void;
}

type GazetteTab = 'edition' | 'comics' | 'library';
type LibraryFilter = 'all' | 'kept' | 'edition' | 'comic';

function pickWeatherEmblem(name?: string): GazetteEmblemKind {
  const lower = (name || '').toLowerCase();
  if (lower.includes('snow') || lower.includes('frost') || lower.includes('blizzard')) return 'weather_snow';
  if (lower.includes('rain') || lower.includes('storm') || lower.includes('shower') || lower.includes('drizzle')) return 'weather_rain';
  if (lower.includes('sun') || lower.includes('clear') || lower.includes('warm') || lower.includes('dawn')) return 'weather_sun';
  return 'weather_cloud';
}

export const GazetteModal: React.FC<GazetteModalProps> = ({
  onClose,
  activeWeather,
  worldContext,
  coins,
  onSpendCoins,
  onEarnCoins,
  library,
  onSaveToLibrary,
  onToggleKeepLibraryItem,
  onDeleteLibraryItem,
  onRestoreLibraryItem,
  onClearUnkeptLibraryItems,
  onEditionSeen,
}) => {
  const device = useDeviceProfile();
  const isCompact = device.isPhone || device.isLandscapePhone || device.isShortHeight;
  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());
  const [realSlot, setRealSlot] = useState(() => getCurrentEditionSlot());
  const [countdownSec, setCountdownSec] = useState(() => Math.max(1, Math.ceil(getNextPressCountdownMs() / 1000)));
  const [editionOffset, setEditionOffset] = useState(() => bumpGazetteViewSeq());
  const [hotOffPressFlash, setHotOffPressFlash] = useState(false);
  const [serverDispatch, setServerDispatch] = useState<string | null>(null);

  const issue = useMemo<DailyGazetteIssue>(
    () => getDailyGazetteIssue(todayKey, editionOffset, worldContext, realSlot * 120000 + 1000),
    [todayKey, editionOffset, worldContext, realSlot]
  );

  const [tab, setTab] = useState<GazetteTab>('edition');
  const [libFilter, setLibFilter] = useState<LibraryFilter>('all');
  const [readingItem, setReadingItem] = useState<GazetteLibraryItem | null>(null);
  const [deletedUndoItem, setDeletedUndoItem] = useState<GazetteLibraryItem | null>(null);
  const [inspecting, setInspecting] = useState<{ comic: GazetteComic; panelIndex: number } | null>(null);

  const currentRewardSlotKey = `${todayKey}-t${realSlot}`;
  const [triviaClaimed, setTriviaClaimed] = useState<boolean>(() => isTriviaSlotClaimed(currentRewardSlotKey));
  const [triviaFeedback, setTriviaFeedback] = useState<string | null>(null);

  const onEditionSeenRef = useRef(onEditionSeen);
  onEditionSeenRef.current = onEditionSeen;

  // Bake crisp 3D desk emblems once via shared offscreen WebGL renderer
  const weatherKind = pickWeatherEmblem(activeWeather?.name);
  const pressEmblemImg = useMemo(() => renderEmblemSnapshot('press_quill', 120), []);
  const weatherEmblemImg = useMemo(() => renderEmblemSnapshot(weatherKind, 128), [weatherKind]);
  const astrolabeEmblemImg = useMemo(() => renderEmblemSnapshot('astrolabe', 128), []);
  const riddleCoinImg = useMemo(() => renderEmblemSnapshot('riddle_coin', 128), []);

  // Sync claimed status & mark active press slot as read
  useEffect(() => {
    setTriviaClaimed(isTriviaSlotClaimed(currentRewardSlotKey));
    markGazetteSlotSeen(realSlot);
    onEditionSeenRef.current?.(realSlot);
  }, [currentRewardSlotKey, realSlot]);

  useEffect(() => {
    setTriviaFeedback(null);
  }, [issue.editionKey]);

  // Live 1-second press countdown & automatic edition rotation every 2 minutes
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      const nextDateKey = getLocalDateKey(new Date(now));
      const nextRealSlot = getCurrentEditionSlot(now);
      const nextSecs = Math.max(0, Math.ceil(getNextPressCountdownMs(now) / 1000));

      setCountdownSec(nextSecs);
      if (nextDateKey !== todayKey) {
        setTodayKey(nextDateKey);
      }
      if (nextRealSlot !== realSlot) {
        setRealSlot(nextRealSlot);
        setHotOffPressFlash(true);
        window.setTimeout(() => setHotOffPressFlash(false), 3200);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [todayKey, realSlot]);

  const isEditionOwned = library.some((item) => item.id === `edition-${issue.editionKey}`);
  const isComicOwned = (comicId: string) =>
    library.some(
      (item) =>
        item.comicData?.id === comicId ||
        Boolean(item.editionData?.comics.some((c) => c.id === comicId))
    );

  // Optional dispatch supplement from /api/gazette keyed to the active edition
  useEffect(() => {
    let active = true;
    setServerDispatch(null);
    const loadServerWire = async () => {
      const gazetteUrl = resolveApiUrl(
        `/api/gazette?date=${encodeURIComponent(todayKey)}&slot=${encodeURIComponent(String(realSlot + editionOffset))}`
      );
      if (!gazetteUrl) return;
      try {
        const res = await fetch(gazetteUrl);
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        if (data.headline && typeof data.headline === 'string' && data.headline.trim().length > 8) {
          setServerDispatch(data.headline.trim());
        }
      } catch {
        // Offline / deterministic rotating edition already active
      }
    };
    loadServerWire();
    return () => {
      active = false;
    };
  }, [todayKey, realSlot, editionOffset]);

  const nextPrintText = useMemo(() => {
    const mins = Math.floor(countdownSec / 60);
    const secs = countdownSec % 60;
    return `Next press in ${mins}m ${String(secs).padStart(2, '0')}s`;
  }, [countdownSec]);

  const handleCycleFreshEdition = () => {
    setEditionOffset((prev) => prev + 1);
    setHotOffPressFlash(true);
    window.setTimeout(() => setHotOffPressFlash(false), 2000);
  };

  const handleBuyEdition = () => {
    if (isEditionOwned) {
      setTab('library');
      return;
    }
    if (!onSpendCoins(issue.editionPrice, `Bought Meadows Gazette Issue #${issue.issueNumber}`)) {
      return;
    }
    const newItem: GazetteLibraryItem = {
      id: `edition-${issue.editionKey}`,
      type: 'edition',
      title: issue.headline,
      subtitle: `Issue #${issue.issueNumber} · ${issue.editionTag} + 3 Comics`,
      issueNumber: issue.issueNumber,
      dateKey: issue.dateKey,
      dateLabel: issue.dateLabel,
      purchasedAt: new Date().toISOString(),
      paidCoins: issue.editionPrice,
      kept: true,
      editionData: issue,
    };
    onSaveToLibrary(newItem);
  };

  const handleBuyComic = (comic: GazetteComic) => {
    if (isComicOwned(comic.id)) {
      setTab('library');
      return;
    }
    if (!onSpendCoins(comic.price, `Bought comic "${comic.title}"`)) {
      return;
    }
    const newItem: GazetteLibraryItem = {
      id: `comic-${comic.id}-${issue.editionKey}`,
      type: 'comic',
      title: comic.title,
      subtitle: `${comic.series} · By ${comic.author}`,
      issueNumber: issue.issueNumber,
      dateKey: issue.dateKey,
      dateLabel: issue.dateLabel,
      purchasedAt: new Date().toISOString(),
      paidCoins: comic.price,
      kept: false,
      comicData: comic,
    };
    onSaveToLibrary(newItem);
  };

  const handleAnswerTrivia = (selectedIdx: number) => {
    if (selectedIdx === issue.trivia.correctIdx) {
      if (!triviaClaimed) {
        setTriviaClaimed(true);
        markTriviaSlotClaimed(currentRewardSlotKey);
        onEarnCoins(issue.trivia.rewardCoins, `Gazette Press Riddle (+${issue.trivia.rewardCoins} coins)`);
        setTriviaFeedback(`Correct! +${issue.trivia.rewardCoins} coins earned. ${issue.trivia.explanation}`);
      } else {
        setTriviaFeedback(`Spot on! ${issue.trivia.explanation} (Next +10 coin bonus unlocks when the press timer resets!)`);
      }
    } else {
      setTriviaFeedback('Not quite! Give another answer a try.');
    }
  };

  const handleDeleteWithUndo = (item: GazetteLibraryItem) => {
    setDeletedUndoItem(item);
    onDeleteLibraryItem(item.id);
    if (readingItem?.id === item.id) {
      setReadingItem(null);
    }
  };

  const filteredLibrary = useMemo(() => {
    return library.filter((item) => {
      if (libFilter === 'kept') return item.kept;
      if (libFilter === 'edition') return item.type === 'edition';
      if (libFilter === 'comic') return item.type === 'comic';
      return true;
    });
  }, [library, libFilter]);

  // Bake 3D miniature cover thumbnails for saved Library items
  const libraryThumbs = useMemo(() => {
    const map: Record<string, string | null> = {};
    for (const item of filteredLibrary) {
      const leadComic = item.type === 'comic' ? item.comicData : item.editionData?.comics[0];
      const leadPanel = leadComic?.panels[0];
      map[item.id] = leadComic && leadPanel ? renderComicPanelSnapshot(leadComic, leadPanel, 320, 240) : null;
    }
    return map;
  }, [filteredLibrary]);

  const unkeptCount = library.filter((i) => !i.kept).length;
  const combinedWires = serverDispatch
    ? [serverDispatch, ...issue.liveWire].slice(0, 3)
    : issue.liveWire;

  const leadComic = issue.comics[0];
  const heroPanel = leadComic?.panels[0];

  const inspectedPanel = inspecting ? inspecting.comic.panels[inspecting.panelIndex] : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-modal-safe bg-[#120b1e]/92 pointer-events-auto">
      <div
        className={`relative w-full max-w-5xl rounded-2xl sm:rounded-3xl border border-[#c8963e]/55 dark:border-[#d9a441]/55 bg-[#f8f3e8] dark:bg-[#1f172b] shadow-[0_28px_70px_-14px_rgba(8,4,18,0.72),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_28px_70px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,232,175,0.14)] flex flex-col overflow-hidden text-[#2a1c30] dark:text-[#f8effc] ${
          isCompact ? 'max-h-[97dvh]' : 'max-h-[94dvh]'
        }`}
      >
        {/* Sculpted Editorial Masthead */}
        <header
          className={`shrink-0 border-b border-[#c8963e]/35 dark:border-[#d9a441]/30 bg-linear-to-b from-[#f3ead8] to-[#ebe0ca] dark:from-[#2b203b] dark:to-[#21182f] shadow-[0_4px_14px_rgba(32,18,46,0.08)] ${
            isCompact ? 'px-3 pt-2 pb-1.5' : 'px-4 sm:px-6 pt-3.5 sm:pt-4 pb-2.5 sm:pb-3'
          }`}
        >
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              {pressEmblemImg && !isCompact && (
                <div className="w-12 h-12 shrink-0 rounded-xl bg-white/75 dark:bg-[#160f22]/70 border border-[#c8963e]/40 shadow-[0_6px_14px_rgba(32,16,48,0.18)] flex items-center justify-center overflow-hidden">
                  <img src={pressEmblemImg} alt="Meadows Gazette 3D Seal" className="w-11 h-11 object-contain" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] font-bold tracking-wide text-[#73546b] dark:text-[#cbb3dc] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                  {!isCompact && (
                    <>
                      <span>{issue.editionTag}</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>Issue #{issue.issueNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span>{issue.dateLabel}</span>
                  {!isCompact && (
                    <>
                      <span aria-hidden="true" className="hidden sm:inline">·</span>
                      <span className="hidden sm:inline text-[#a83160] dark:text-[#ff9ec0]">{nextPrintText}</span>
                    </>
                  )}
                  {hotOffPressFlash && (
                    <span className="text-[#a83160] dark:text-[#ffd23f] font-black">
                      · Fresh Press!
                    </span>
                  )}
                </div>
                <h2
                  className={`font-display font-black tracking-tight mt-0.5 text-[#25152b] dark:text-[#fff6fe] truncate ${
                    isCompact ? 'text-lg sm:text-xl' : 'text-xl sm:text-3xl'
                  }`}
                >
                  The Meadows Gazette
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className="text-xs sm:text-sm font-black tabular-nums text-[#8a5300] dark:text-[#ffd23f]"
                title="Your Island Coins"
              >
                {coins} Coins
              </div>
              <button
                onClick={onClose}
                aria-label="Close Gazette"
                className={`rounded-xl border border-[#3a2640]/20 dark:border-[#d9a441]/45 bg-white/75 dark:bg-[#322447] hover:bg-white dark:hover:bg-[#41305b] font-black text-sm flex items-center justify-center shadow-[0_3px_8px_rgba(28,14,42,0.12)] transition-all cursor-pointer ${
                  isCompact ? 'w-8 h-8' : 'w-9 h-9'
                }`}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Segmented Section Tabs & Primary Edition Controls */}
          <div className={`flex items-center justify-between flex-wrap gap-2 ${isCompact ? 'mt-1.5' : 'mt-3'}`}>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#dfd2b8] dark:bg-[#171121] border border-[#3a2640]/12 dark:border-[#d9a441]/25 max-w-full overflow-x-auto scrollbar-none shadow-[inset_0_2px_5px_rgba(28,14,42,0.14)]">
              {(
                [
                  ['edition', 'Latest Paper'],
                  ['comics', `Funnies (${issue.comics.length})`],
                  ['library', `My Library (${library.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => {
                    setReadingItem(null);
                    setTab(key);
                  }}
                  className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs font-black whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    tab === key
                      ? 'bg-linear-to-b from-white to-[#f7efe0] dark:from-[#433159] dark:to-[#342547] text-[#25152b] dark:text-white shadow-[0_3px_8px_rgba(28,14,42,0.18)]'
                      : 'text-[#624962] dark:text-[#cbb3dc] hover:text-[#25152b] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab !== 'library' && (
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <button
                  onClick={handleCycleFreshEdition}
                  title="Print a fresh rotating edition immediately"
                  className="px-3 py-1.5 rounded-xl border border-[#3a2640]/20 dark:border-[#d9a441]/40 bg-linear-to-b from-white to-[#f2e8d4] dark:from-[#3a2b4f] dark:to-[#2c203d] hover:brightness-105 text-[#2a1c30] dark:text-[#fdeeff] text-xs font-black whitespace-nowrap shrink-0 shadow-[0_4px_10px_rgba(28,14,42,0.12)] transition-all cursor-pointer active:scale-95"
                >
                  Fresh Edition
                </button>
                <button
                  onClick={handleBuyEdition}
                  className={`px-3.5 sm:px-4 py-1.5 rounded-xl text-xs font-black whitespace-nowrap shrink-0 transition-all cursor-pointer tabular-nums shadow-[0_4px_12px_rgba(168,49,96,0.28)] ${
                    isEditionOwned
                      ? 'bg-[#e3f5e8] dark:bg-[#224432] text-[#1d6435] dark:text-[#9ef0b8] border border-[#1d6435]/30 shadow-none'
                      : 'bg-linear-to-b from-[#e05288] to-[#b83264] hover:brightness-105 text-white active:scale-95'
                  }`}
                >
                  {isEditionOwned
                    ? 'Edition Saved'
                    : `Buy Issue #${issue.issueNumber} (${issue.editionPrice} Coins)`}
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Editorial Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 overscroll-contain">
          {/* Reader View for Saved Library Item */}
          {readingItem ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#3a2640]/15 dark:border-[#d9a441]/30">
                <button
                  onClick={() => setReadingItem(null)}
                  className="px-3.5 py-2 rounded-xl border border-[#3a2640]/20 dark:border-[#d9a441]/40 bg-white/80 dark:bg-[#2c213d] text-xs font-black hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                >
                  ← Back to Library
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onToggleKeepLibraryItem(readingItem.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      readingItem.kept
                        ? 'bg-[#fff2c2] dark:bg-[#4c3e1b] border-[#d69e00]/50 text-[#735200] dark:text-[#ffe066]'
                        : 'border-[#3a2640]/20 dark:border-[#d9a441]/40 hover:bg-[#3a2640]/5'
                    }`}
                  >
                    {readingItem.kept ? '★ Kept Favorite' : '☆ Keep Issue'}
                  </button>
                  <button
                    onClick={() => handleDeleteWithUndo(readingItem)}
                    className="px-3.5 py-2 rounded-xl border border-[#d63649]/35 text-[#b42336] dark:text-[#ff8a98] hover:bg-[#d63649]/10 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div className="text-xs font-bold text-[#73546b] dark:text-[#cbb3dc] tabular-nums">
                Archived Edition · Issue #{readingItem.issueNumber} · {readingItem.dateLabel}
              </div>

              {readingItem.type === 'comic' && readingItem.comicData && (
                <ComicStripRenderer
                  comic={readingItem.comicData}
                  onInspectPanel={(comic, panelIndex) => setInspecting({ comic, panelIndex })}
                />
              )}

              {readingItem.type === 'edition' && readingItem.editionData && (
                <div className="space-y-5">
                  <article className="bg-linear-to-br from-white to-[#f6efe2] dark:from-[#2c213d] dark:to-[#221931] border border-[#3a2640]/15 dark:border-[#d9a441]/30 rounded-2xl p-5 shadow-[0_12px_28px_-12px_rgba(32,16,48,0.28)] space-y-2">
                    <div className="text-[11px] font-black tracking-wider uppercase text-[#a83160] dark:text-[#ff9ec0]">
                      {readingItem.editionData.kicker}
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-black leading-tight text-balance">
                      {readingItem.editionData.headline}
                    </h3>
                    <p className="text-sm font-bold opacity-80">{readingItem.editionData.subhead}</p>
                    <div className="text-xs font-bold opacity-65 pt-1">{readingItem.editionData.byline}</div>
                    <p className="text-sm leading-relaxed pt-2">{readingItem.editionData.leadBody}</p>
                  </article>

                  <div className="space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-[0.14em] opacity-75">
                      Included 3D Diorama Comics ({readingItem.editionData.comics.length})
                    </h4>
                    {readingItem.editionData.comics.map((c) => (
                      <ComicStripRenderer
                        key={c.id}
                        comic={c}
                        onInspectPanel={(comic, panelIndex) => setInspecting({ comic, panelIndex })}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : tab === 'edition' ? (
            /* TAB 1: LATEST PAPER WITH LIVE 3D HERO STAGE */
            <div className="space-y-5">
              {/* Front-Page 3D Diorama Hero Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Live Interactive 3D Diorama Stage (left 5 cols) */}
                {heroPanel && !inspecting && (
                  <div className="lg:col-span-5 flex flex-col gap-2">
                    <Gazette3DViewport
                      panel={heroPanel}
                      comic={leadComic}
                      compact
                      className="w-full h-[235px] sm:h-[270px] lg:h-full lg:min-h-[285px]"
                      label={`${issue.headline} — Live 3D Diorama`}
                    />
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#6e5268] dark:text-[#cbb3dc] px-0.5">
                      <span>Featured Diorama · {leadComic.series}</span>
                      <button
                        onClick={() => setInspecting({ comic: leadComic, panelIndex: 0 })}
                        className="text-[#a83160] dark:text-[#ffd23f] font-black hover:underline cursor-pointer"
                      >
                        Expand 3D View
                      </button>
                    </div>
                  </div>
                )}

                {/* Lead Front Page Story Card (right 7 cols) */}
                <article
                  className={`${
                    heroPanel && !inspecting ? 'lg:col-span-7' : 'lg:col-span-12'
                  } bg-linear-to-br from-white to-[#f6efe2] dark:from-[#2d223f] dark:to-[#221931] border border-[#3a2640]/15 dark:border-[#d9a441]/35 rounded-2xl p-4 sm:p-6 shadow-[0_14px_30px_-14px_rgba(32,16,48,0.32),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,232,175,0.08)] flex flex-col justify-between gap-3`}
                >
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[#a83160] dark:text-[#ff9ec0]">
                      {issue.kicker} · Front Page Story
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-black leading-snug text-balance">
                      {issue.headline}
                    </h3>
                    <p className="text-sm font-bold opacity-80 leading-snug">
                      {issue.subhead}
                    </p>
                    <div className="text-xs font-semibold opacity-65 pb-2 border-b border-[#3a2640]/12 dark:border-white/10">
                      {issue.byline} · {issue.dateLabel}
                    </div>
                    <p className="text-sm leading-relaxed pt-0.5">
                      {issue.leadBody}
                    </p>
                  </div>

                  {/* Archipelago Live Wire Bulletins */}
                  {combinedWires.length > 0 && (
                    <div className="pt-3 mt-1 border-t border-[#3a2640]/12 dark:border-white/10 space-y-1.5">
                      <div className="text-[10.5px] font-black uppercase tracking-[0.12em] text-[#a83160] dark:text-[#ff9ec0]">
                        Archipelago Wire Dispatches
                      </div>
                      <ul className="space-y-1">
                        {combinedWires.map((line, i) => (
                          <li key={i} className="text-[11.5px] font-semibold opacity-88 flex items-start gap-2">
                            <span className="text-[#d9a441] shrink-0">◆</span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              </div>

              {/* Island Briefs Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {issue.briefs.map((brief, idx) => (
                  <div
                    key={idx}
                    className="bg-linear-to-br from-white/95 to-[#f3ebdb] dark:from-[#2b203b] dark:to-[#21182f] border border-[#3a2640]/14 dark:border-[#d9a441]/25 rounded-2xl p-4 shadow-[0_8px_20px_-10px_rgba(32,16,48,0.22)] space-y-1"
                  >
                    <div className="text-[10px] font-black uppercase tracking-[0.14em] text-[#7c5b7a] dark:text-[#d9a441]">
                      {brief.category}
                    </div>
                    <div className="text-xs sm:text-[13px] font-black leading-snug">{brief.title}</div>
                    <p className="text-[11.5px] opacity-82 leading-relaxed">{brief.body}</p>
                  </div>
                ))}
              </div>

              {/* 3D Desk Emblems Row: Weather + Star Forecast + Press Riddle */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                {/* Wisp's Weather Desk */}
                <section className="bg-linear-to-br from-white to-[#eef6fb] dark:from-[#26233d] dark:to-[#1d2238] border border-[#2d7ca8]/25 dark:border-[#60a5fa]/35 rounded-2xl p-4 shadow-[0_10px_24px_-12px_rgba(16,48,88,0.28)] flex flex-col gap-2">
                  <div className="flex items-center gap-3">
                    {weatherEmblemImg && (
                      <div className="w-14 h-14 shrink-0 rounded-xl bg-linear-to-b from-[#e0f2fe] to-[#bae6fd] dark:from-[#1e3a5f] dark:to-[#172554] border border-[#38bdf8]/40 flex items-center justify-center shadow-[0_4px_12px_rgba(14,116,144,0.2)]">
                        <img src={weatherEmblemImg} alt="3D Weather Emblem" className="w-12 h-12 object-contain" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#1d6fa5] dark:text-[#7dd3fc]">
                        Wisp’s Weather Desk
                      </div>
                      {activeWeather && (
                        <div className="text-xs font-extrabold truncate">
                          {activeWeather.name}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="text-xs opacity-85 leading-relaxed">
                    {activeWeather ? `${activeWeather.description} ${issue.weatherSummary}` : issue.weatherSummary}
                  </p>
                </section>

                {/* Orla's Star Forecast */}
                <section className="bg-linear-to-br from-white to-[#f3edfb] dark:from-[#2d2142] dark:to-[#211834] border border-[#7940a8]/25 dark:border-[#c084fc]/35 rounded-2xl p-4 shadow-[0_10px_24px_-12px_rgba(68,28,110,0.28)] flex flex-col gap-2">
                  <div className="flex items-center gap-3">
                    {astrolabeEmblemImg && (
                      <div className="w-14 h-14 shrink-0 rounded-xl bg-linear-to-b from-[#f3e8ff] to-[#e9d5ff] dark:from-[#3b1d5e] dark:to-[#231438] border border-[#a855f7]/40 flex items-center justify-center shadow-[0_4px_12px_rgba(107,33,168,0.2)]">
                        <img src={astrolabeEmblemImg} alt="3D Astrolabe Emblem" className="w-12 h-12 object-contain" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#7940a8] dark:text-[#d8b4fe]">
                        Orla’s Star Forecast
                      </div>
                      <div className="text-[11px] font-semibold opacity-75 truncate">
                        Lucky: {issue.luckyItem}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs opacity-85 leading-relaxed">{issue.horoscope}</p>
                </section>

                {/* Rotating Press Riddle */}
                <section className="bg-linear-to-br from-[#fff9e6] to-[#f7e8bc] dark:from-[#382b1d] dark:to-[#2a2016] border border-[#d69e00]/40 rounded-2xl p-4 shadow-[0_10px_24px_-12px_rgba(130,86,0,0.26)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {riddleCoinImg && (
                        <img src={riddleCoinImg} alt="3D Riddle Coin" className="w-9 h-9 shrink-0 object-contain" />
                      )}
                      <span className="text-xs font-black text-[#7a5000] dark:text-[#ffd23f] truncate">
                        Press Riddle
                      </span>
                    </div>
                    <span className="text-[11px] font-black tabular-nums text-[#7a5000] dark:text-[#ffd23f] shrink-0">
                      {triviaClaimed ? 'Claimed' : `+${issue.trivia.rewardCoins} Coins`}
                    </span>
                  </div>
                  <p className="text-xs font-bold leading-snug">{issue.trivia.question}</p>
                  <div className="space-y-1.5">
                    {issue.trivia.options.map((opt, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleAnswerTrivia(idx)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer bg-white/90 dark:bg-black/25 border-[#3a2640]/15 hover:border-[#d9487d] hover:translate-x-0.5"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {triviaFeedback && (
                    <p className="text-[11px] font-bold text-[#6e4b00] dark:text-[#ffe066]">
                      {triviaFeedback}
                    </p>
                  )}
                </section>
              </div>

              {/* Featured 3D Comic Strip Spotlight */}
              {leadComic && (
                <section className="space-y-3 pt-3 border-t border-[#c8963e]/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[10.5px] font-black uppercase tracking-[0.14em] text-[#a83160] dark:text-[#ff9ec0]">
                        Featured 3D Comic Strip · Tap any panel to orbit in 3D
                      </div>
                      <h3 className="font-display text-base sm:text-lg font-black">
                        {leadComic.series}: {leadComic.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setTab('comics')}
                        className="px-3.5 py-2 rounded-xl border border-[#3a2640]/20 dark:border-[#d9a441]/40 bg-white/80 dark:bg-[#2c213d] text-xs font-black hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        See All {issue.comics.length} Comics
                      </button>
                      <button
                        onClick={() => handleBuyComic(leadComic)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer tabular-nums shadow-xs ${
                          isComicOwned(leadComic.id)
                            ? 'bg-[#e3f5e8] dark:bg-[#224432] text-[#1d6435] dark:text-[#9ef0b8]'
                            : 'bg-linear-to-b from-[#493152] to-[#32203b] dark:from-[#8b5cf6] dark:to-[#6d28d9] hover:brightness-110 text-white'
                        }`}
                      >
                        {isComicOwned(leadComic.id)
                          ? 'In Library'
                          : `Buy Strip (${leadComic.price} Coins)`}
                      </button>
                    </div>
                  </div>
                  <ComicStripRenderer
                    comic={leadComic}
                    compact
                    onInspectPanel={(comic, panelIndex) => setInspecting({ comic, panelIndex })}
                  />
                </section>
              )}
            </div>
          ) : tab === 'comics' ? (
            /* TAB 2: ALL 3D DIORAMA COMIC STRIPS */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#c8963e]/30">
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-black">
                    Issue #{issue.issueNumber} 3D Diorama Funnies
                  </h3>
                  <p className="text-xs font-semibold opacity-75">
                    Tap any comic panel to open the interactive 3D stage and orbit around the characters.
                  </p>
                </div>
                <span className="text-xs font-bold opacity-70 tabular-nums">{nextPrintText}</span>
              </div>

              {issue.comics.map((comic, idx) => {
                const owned = isComicOwned(comic.id);
                return (
                  <div key={comic.id} className="space-y-2.5">
                    <ComicStripRenderer
                      comic={comic}
                      onInspectPanel={(c, panelIndex) => setInspecting({ comic: c, panelIndex })}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <span className="text-xs font-bold opacity-75">
                        Strip {idx + 1} of {issue.comics.length} · Issue #{issue.issueNumber}
                      </span>
                      <button
                        onClick={() => handleBuyComic(comic)}
                        className={`px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer transition-all tabular-nums shadow-xs ${
                          owned
                            ? 'bg-[#e3f5e8] dark:bg-[#224432] text-[#1d6435] dark:text-[#9ef0b8] border border-[#1d6435]/30'
                            : 'bg-linear-to-b from-[#e05288] to-[#b83264] hover:brightness-105 text-white active:scale-95'
                        }`}
                      >
                        {owned ? 'Saved in My Library' : `Buy & Save Strip (${comic.price} Coins)`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* TAB 3: ARCHIVE LIBRARY WITH 3D COVER THUMBNAILS */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#c8963e]/30">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#dfd2b8] dark:bg-[#171121]">
                  {(
                    [
                      ['all', `All (${library.length})`],
                      ['kept', `Kept (${library.filter((i) => i.kept).length})`],
                      ['edition', `Issues (${library.filter((i) => i.type === 'edition').length})`],
                      ['comic', `Comics (${library.filter((i) => i.type === 'comic').length})`],
                    ] as [LibraryFilter, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setLibFilter(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        libFilter === key
                          ? 'bg-white dark:bg-[#3b2c4e] text-[#25152b] dark:text-white shadow-xs'
                          : 'text-[#624962] dark:text-[#cbb3dc] hover:text-[#25152b]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {unkeptCount > 0 && onClearUnkeptLibraryItems && (
                  <button
                    onClick={() => {
                      setDeletedUndoItem(null);
                      onClearUnkeptLibraryItems();
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[#d63649]/35 text-[#b42336] dark:text-[#ff8a98] hover:bg-[#d63649]/10 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Delete Unkept ({unkeptCount})
                  </button>
                )}
              </div>

              {deletedUndoItem && onRestoreLibraryItem && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#fff2c2] dark:bg-[#3d3119] border border-[#d69e00]/40 text-xs font-bold">
                  <span>Removed “{deletedUndoItem.title}” from your library.</span>
                  <button
                    onClick={() => {
                      onRestoreLibraryItem(deletedUndoItem);
                      setDeletedUndoItem(null);
                    }}
                    className="px-3 py-1 rounded-lg bg-[#3a2640] text-white font-black cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Undo Delete
                  </button>
                </div>
              )}

              {filteredLibrary.length === 0 ? (
                <div className="py-10 px-4 text-center bg-linear-to-b from-white/80 to-[#f2e9d8] dark:from-[#2b203b] dark:to-[#21182f] border border-[#3a2640]/15 dark:border-[#d9a441]/30 rounded-2xl space-y-3 shadow-sm">
                  <h4 className="font-display text-base font-black">Your Meadows Gazette Library is empty</h4>
                  <p className="text-xs font-semibold opacity-75 max-w-md mx-auto leading-relaxed">
                    Buy full newspaper editions or individual 3D diorama comic strips to archive them permanently here.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      onClick={() => setTab('edition')}
                      className="px-4 py-2 rounded-xl bg-linear-to-b from-[#e05288] to-[#b83264] text-white text-xs font-black cursor-pointer"
                    >
                      Browse Today’s Paper
                    </button>
                    <button
                      onClick={() => setTab('comics')}
                      className="px-4 py-2 rounded-xl border border-[#3a2640]/20 dark:border-[#d9a441]/40 text-xs font-black cursor-pointer"
                    >
                      Read 3D Comics
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredLibrary.map((item) => {
                    const thumb = libraryThumbs[item.id];
                    return (
                      <div
                        key={item.id}
                        className="group bg-linear-to-br from-white to-[#f4ecdc] dark:from-[#2c213d] dark:to-[#21182f] border border-[#3a2640]/15 dark:border-[#d9a441]/30 rounded-2xl overflow-hidden shadow-[0_12px_26px_-12px_rgba(32,16,48,0.3)] flex flex-col justify-between transition-all hover:-translate-y-0.5"
                      >
                        {thumb && (
                          <div className="relative h-32 w-full overflow-hidden border-b border-[#3a2640]/12 dark:border-white/10 bg-[#2a1f3a]">
                            <img
                              src={thumb}
                              alt={`3D cover for ${item.title}`}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-x-0 bottom-0 h-8 bg-linear-to-t from-black/45 to-transparent" />
                          </div>
                        )}
                        <div className="p-4 flex flex-col justify-between gap-3 flex-1">
                          <div className="space-y-1">
                            <div className="text-[11px] font-bold text-[#73546b] dark:text-[#cbb3dc] tabular-nums">
                              {item.type === 'edition' ? 'Full Edition' : '3D Comic Strip'}
                              <span aria-hidden="true"> · </span>
                              Issue #{item.issueNumber}
                              <span aria-hidden="true"> · </span>
                              {item.dateLabel}
                            </div>
                            <h4 className="font-display text-sm sm:text-base font-black leading-snug">
                              {item.title}
                            </h4>
                            <p className="text-xs font-semibold opacity-75">{item.subtitle}</p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#3a2640]/10 dark:border-white/10">
                            <button
                              onClick={() => setReadingItem(item)}
                              className="px-3.5 py-1.5 rounded-xl bg-linear-to-b from-[#493152] to-[#32203b] dark:from-[#8b5cf6] dark:to-[#6d28d9] text-white text-xs font-black cursor-pointer whitespace-nowrap shrink-0 hover:brightness-110"
                            >
                              Read
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => onToggleKeepLibraryItem(item.id)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                  item.kept
                                    ? 'bg-[#fff2c2] dark:bg-[#4c3e1b] border-[#d69e00]/50 text-[#735200] dark:text-[#ffe066]'
                                    : 'border-[#3a2640]/20 dark:border-[#d9a441]/35 hover:bg-[#3a2640]/5'
                                }`}
                              >
                                {item.kept ? '★ Kept' : '☆ Keep'}
                              </button>
                              <button
                                onClick={() => handleDeleteWithUndo(item)}
                                className="px-3 py-1.5 rounded-xl border border-[#d63649]/35 text-[#b42336] dark:text-[#ff8a98] hover:bg-[#d63649]/10 text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-4 sm:px-6 py-3 border-t border-[#c8963e]/30 bg-linear-to-b from-[#f2e8d4] to-[#e7dac1] dark:from-[#261c34] dark:to-[#1c1428] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] font-bold opacity-75">
            {library.length} saved · Interactive 3D editions every 2 min
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-linear-to-b from-[#493152] to-[#2e1e36] dark:from-[#e05288] dark:to-[#b83264] hover:brightness-110 text-white font-black text-xs rounded-xl shadow-[0_4px_12px_rgba(28,14,42,0.28)] transition-transform active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </footer>

        {/* Interactive Live 3D Comic Panel Viewer Overlay */}
        {inspecting && inspectedPanel && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-modal-safe bg-[#0f0919]/92">
            <div className="w-full max-w-2xl rounded-2xl border border-[#d9a441]/60 bg-[#f8f3e8] dark:bg-[#221931] shadow-[0_30px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col text-[#2a1c30] dark:text-[#f8effc]">
              <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#c8963e]/30 bg-[#f1e7d3] dark:bg-[#2b203b]">
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-[0.14em] text-[#a83160] dark:text-[#ff9ec0]">
                    {inspecting.comic.series} · Panel {inspecting.panelIndex + 1} of {inspecting.comic.panels.length}
                  </div>
                  <h4 className="font-display text-base sm:text-lg font-black truncate">
                    {inspecting.comic.title}
                  </h4>
                </div>
                <button
                  onClick={() => setInspecting(null)}
                  aria-label="Close 3D viewer"
                  className="w-9 h-9 rounded-xl border border-[#3a2640]/20 dark:border-[#d9a441]/45 bg-white/80 dark:bg-[#37284f] font-black text-sm flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-3 sm:p-4 space-y-3">
                <Gazette3DViewport
                  panel={inspectedPanel}
                  comic={inspecting.comic}
                  className="w-full h-[270px] sm:h-[360px]"
                  label={`${inspecting.comic.title} Panel ${inspecting.panelIndex + 1}`}
                />

                {(inspectedPanel.caption || inspectedPanel.speech || inspectedPanel.reply) && (
                  <div className="rounded-xl bg-white/90 dark:bg-[#191124] border border-[#3a2640]/15 dark:border-[#d9a441]/30 px-3.5 py-2.5 space-y-1 text-xs sm:text-sm">
                    {inspectedPanel.caption && (
                      <div className="text-[10.5px] font-black uppercase tracking-wider text-[#7c5b7a] dark:text-[#d9a441]">
                        {inspectedPanel.caption}
                      </div>
                    )}
                    {inspectedPanel.speech && (
                      <p className="font-bold">
                        {inspectedPanel.speaker && (
                          <span className="text-[#a83160] dark:text-[#ff9ec0] mr-1">{inspectedPanel.speaker}:</span>
                        )}
                        “{inspectedPanel.speech}”
                      </p>
                    )}
                    {inspectedPanel.reply && (
                      <p className="font-bold opacity-85">
                        {inspectedPanel.replySpeaker && (
                          <span className="text-[#3b6ca8] dark:text-[#7dd3fc] mr-1">{inspectedPanel.replySpeaker}:</span>
                        )}
                        “{inspectedPanel.reply}”
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    disabled={inspecting.panelIndex <= 0}
                    onClick={() =>
                      setInspecting((prev) =>
                        prev ? { ...prev, panelIndex: Math.max(0, prev.panelIndex - 1) } : null
                      )
                    }
                    className="px-4 py-2 rounded-xl border border-[#3a2640]/20 dark:border-[#d9a441]/40 bg-white/80 dark:bg-[#2f2242] disabled:opacity-40 text-xs font-black cursor-pointer"
                  >
                    ← Prev Panel
                  </button>
                  <button
                    onClick={() => setInspecting(null)}
                    className="px-4 py-2 rounded-xl bg-linear-to-b from-[#493152] to-[#2e1e36] dark:from-[#e05288] dark:to-[#b83264] text-white text-xs font-black cursor-pointer"
                  >
                    Done
                  </button>
                  <button
                    disabled={inspecting.panelIndex >= inspecting.comic.panels.length - 1}
                    onClick={() =>
                      setInspecting((prev) =>
                        prev
                          ? {
                              ...prev,
                              panelIndex: Math.min(prev.comic.panels.length - 1, prev.panelIndex + 1),
                            }
                          : null
                      )
                    }
                    className="px-4 py-2 rounded-xl border border-[#3a2640]/20 dark:border-[#d9a441]/40 bg-white/80 dark:bg-[#2f2242] disabled:opacity-40 text-xs font-black cursor-pointer"
                  >
                    Next Panel →
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
