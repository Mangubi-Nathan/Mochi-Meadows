/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { LoreEntry, Quest, ReveilleVerse, MoonDiaryEntry, MemoryEcho } from '../game/engine';
import {
  MAGIC_SPELLS,
  SPELL_HARMONIES,
  SeasonId,
  ACHIEVEMENTS,
  MERFOLK_UNLOCK_CHAPTER,
  WING_STYLE_OPTIONS,
  WING_SHAPE_OPTIONS,
  MERFOLK_TAIL_STYLES,
  MERFOLK_TAIL_SHAPES,
} from '../game/constants';
import { SEASON_THEMES, SEASON_ORDER, normalizeSeasonId } from '../game/seasons';
import { getSeasonalSpellVariant } from '../game/seasonalSpells';
import { getMerfolkSpellVariant, MERFOLK_SPELL_LORE_ENTRY } from '../game/merfolkSpells';
import { getSkySpellVariant, SKY_SPELL_LORE_ENTRY } from '../game/skySpells';
import {
  TRANSFORMATION_ORIGIN_LORE,
  getWingStyleLore,
  getWingShapeLore,
  getMerfolkStyleLore,
  getMerfolkShapeLore,
} from '../game/transformationLore';
import { VERSES_OF_REVEILLE, UNSUNG_VERSE, MOON_DIARY_PAGES, MEMORY_ECHOES, STORY_CHAPTERS } from '../game/worldData';
import type { EvaluatedChapterGuide } from '../game/storyGuide';
import { TOWN_CULTURE_LIST, CultureRealmId } from '../game/townCulture';
import { audio } from '../game/audio';
import { useDeviceProfile } from '../game/useDeviceProfile';

type JournalTab = 'quests' | 'chapters' | 'reveille' | 'cultures' | 'achievements' | 'diary' | 'harmonies' | 'theater';

interface JournalModalProps {
  objective: string;
  lore: LoreEntry[];
  quests: Quest[];
  unlockedCutscenes: string[];
  unlockedAchievements?: string[];
  currentChapter: number;
  merfolkUnlocked?: boolean;
  lullabyDone?: boolean;
  initialTab?: JournalTab;
  season?: SeasonId;
  visitedTownNames?: string[];
  showKeyboardHints?: boolean;
  onClose: () => void;
  onPlayCutscene: (sceneKey: string) => void;
  storyFocusOn?: boolean;
  onToggleStoryFocus?: () => void;
  onTrackChapter?: (chapterNum: number) => void;
  chapterGuides?: Record<number, EvaluatedChapterGuide>;
}

export const JournalModal: React.FC<JournalModalProps> = ({
  objective,
  lore,
  quests,
  unlockedCutscenes,
  unlockedAchievements = [],
  currentChapter,
  merfolkUnlocked = false,
  lullabyDone = false,
  initialTab = 'quests',
  season = 'spring',
  visitedTownNames = ['Willowbrook'],
  showKeyboardHints = true,
  onClose,
  onPlayCutscene,
  storyFocusOn = true,
  onToggleStoryFocus,
  onTrackChapter,
  chapterGuides,
}) => {
  const activeSeason = normalizeSeasonId(season);
  const [activeTab, setActiveTab] = useState<JournalTab>(initialTab);
  const [magicMode, setMagicMode] = useState<'seasonal' | 'merfolk' | 'sky' | 'lineages'>('seasonal');
  const [previewSeason, setPreviewSeason] = useState<SeasonId>(activeSeason);
  const [cultureRealmFilter, setCultureRealmFilter] = useState<'all' | CultureRealmId>('all');

  const cutsceneTitles: Record<string, string> = {
    intro: 'The Moon’s Lullaby & Hollow King',
    wake: 'The Waking at Sunnypeak',
    whispers: 'Whispers in Whisperwood',
    starlight: 'Moonfall Isle Starlight',
    deep: 'Glowdeep Bioluminescence',
    reveille: 'The 7th Verse of Reveille',
    finale: 'The Dawn Duet (Grand Finale)',
    skyarr: 'Ascent to Cirrus Kingdom',
    skyend: 'The Moon Road Unfolded',
    credits: 'Credits Roll & Dawn Chorus',
  };

  const device = useDeviceProfile();
  const isCompact = device.isPhone || device.isLandscapePhone || device.isShortHeight;
  const completedQuestsCount = quests.filter((q) => q.st === 3).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-modal-safe bg-[#0b0e18]/92 pointer-events-auto">
      <div
        className={`w-full max-w-3xl storybook-modal rounded-xl sm:rounded-2xl max-h-[97dvh] sm:max-h-[94dvh] flex flex-col animate-in fade-in zoom-in-95 duration-150 overflow-hidden ${
          isCompact ? 'p-2 sm:p-3 gap-1.5' : 'p-3.5 sm:p-5 gap-2.5 sm:gap-3.5'
        }`}
      >
        {/* Header Bar */}
        <div
          className={`flex items-center justify-between border-b border-[var(--bd)]/55 shrink-0 ${
            isCompact ? 'pb-1.5' : 'pb-2.5'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`${isCompact ? 'text-lg' : 'text-xl sm:text-2xl'} shrink-0`}>📖</span>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-lg font-bold tracking-tight text-[var(--fg)] leading-none truncate">
                Dream Journal &amp; Reveille
              </h2>
              {!isCompact && (
                <span className="text-[10px] sm:text-[11px] font-semibold text-[#9c7830] dark:text-[#e6c36e]">
                  Chapter <span className="font-mono-num">{currentChapter}</span> · Verses, Moon’s Diary, Harmonies &amp; Lore
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            title={showKeyboardHints ? 'Close Journal (Esc or J)' : 'Close Journal'}
            className="w-8 h-8 rounded-lg storybook-well hover:border-[#e6c36e] text-[var(--fg)] font-bold text-sm flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Segmented Tab Controls */}
        <div
          className={`flex storybook-well rounded-xl gap-1 w-full overflow-x-auto touch-pan-x select-none scrollbar-none shrink-0 ${
            isCompact ? 'p-0.5' : 'p-1'
          }`}
        >
          {[
            ['quests', 'Quests', `${completedQuestsCount}/${quests.length}`],
            ['chapters', 'Story Acts', lullabyDone ? '12/12' : `${currentChapter}/12`],
            ['reveille', 'Reveille', '7+1'],
            ['cultures', 'Cultures', `${TOWN_CULTURE_LIST.length}`],
            ['achievements', 'Milestones', `${unlockedAchievements.length}/${ACHIEVEMENTS.length}`],
            ['diary', 'Moon Diary', `${MOON_DIARY_PAGES.length}`],
            ['harmonies', 'Magic & Combos', `${MAGIC_SPELLS.length}+${SPELL_HARMONIES.length}`],
            ['theater', 'Theater', ''],
          ].map(([tabKey, label, badge]) => {
            const isActive = activeTab === tabKey;
            return (
              <button
                key={tabKey}
                onClick={() => {
                  audio.noteSpeech?.(80);
                  setActiveTab(tabKey as any);
                }}
                className={`${
                  isCompact ? 'py-1 px-2 text-[10.5px]' : 'py-1.5 px-2.5 sm:px-3 text-[11px] sm:text-xs'
                } rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] shadow-xs'
                    : 'text-[var(--fg)]/75 hover:text-[#c89b3c] dark:hover:text-[#e6c36e] hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <span>{label}</span>
                {badge && (
                  <span
                    className={`text-[9.5px] font-mono-num ${
                      isActive ? 'opacity-80' : 'opacity-55'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Content Container */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 sm:space-y-3.5 pr-1 text-[var(--fg)] overscroll-contain">
          {/* ================= 1. QUESTS TAB ================= */}
          {activeTab === 'quests' && (
            <div className="space-y-3 py-1">
              {/* Current Main Goal Card */}
              <div className="storybook-card rounded-xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-0.5">
                  Active Archipelago Objective
                </div>
                <div className="font-semibold text-sm text-[var(--fg)] leading-snug">
                  {objective}
                </div>
              </div>

              {/* Side Quests List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#9c7830] dark:text-[#e6c36e]">
                  <span className="uppercase tracking-wider">Islander Requests</span>
                  <span className="font-mono-num">{completedQuestsCount} / {quests.length} Completed</span>
                </div>

                {quests
                  .filter((q) => q.st > 0)
                  .map((q, idx) => (
                    <div
                      key={idx}
                      className="storybook-card p-3 rounded-xl space-y-1"
                    >
                      <div className="flex justify-between items-center font-bold text-xs">
                        <span className="flex items-center gap-1.5">
                          <span>{q.st === 3 ? '✓' : q.st === 2 ? '✦' : '•'}</span>
                          <span>{q.t}</span>
                        </span>
                        <span className="text-[10px] font-mono-num text-[#9c7830] dark:text-[#e6c36e]">
                          {q.g}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-80 leading-snug">
                        {q.st === 3
                          ? `Completed · ${q.l}`
                          : q.st === 2
                          ? `Ready to turn in to ${q.g}`
                          : q.k === 'c'
                          ? `Gathering: ${q.c} / ${q.n} ${q.it}`
                          : `Delivery in progress to ${q.to} ${q.it}`}
                      </div>
                    </div>
                  ))}

                {quests.filter((q) => q.st > 0).length === 0 && (
                  <div className="text-xs opacity-75 italic p-4 storybook-well rounded-xl text-center">
                    Talk to islanders across Sunnypeak, Whisperwood, Coral Cay, Moonfall Isle, Cloudrest, and Gloom Isle to take on quests.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= 2. STORY CHAPTERS TAB ================= */}
          {activeTab === 'chapters' && (
            <div className="space-y-3 py-1">
              <div className="storybook-card rounded-xl p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-[#9c7830] dark:text-[#e6c36e]">
                    {lullabyDone ? 'Everlight Finale Complete' : `Active Saga Progress · Chapter ${currentChapter} of 12`}
                  </span>
                  <div className="flex items-center gap-2">
                    {onToggleStoryFocus && !lullabyDone && (
                      <button
                        type="button"
                        onClick={onToggleStoryFocus}
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer transition-colors ${
                          storyFocusOn
                            ? 'bg-[#d9b35f]/25 border-[#e6c36e]/75 text-[#8f6614] dark:text-[#f2d682]'
                            : 'storybook-well border-[var(--bd)]/60 text-[var(--fg)]/80 hover:border-[#e6c36e]/60'
                        }`}
                      >
                        {storyFocusOn ? '🧭 Guided Story: ON' : '🌿 Free Roam: ON'}
                      </button>
                    )}
                    <span className="font-mono-num opacity-80">
                      {lullabyDone ? 12 : Math.max(0, currentChapter - 1)} / 12
                    </span>
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-sm bg-black/15 dark:bg-black/45 overflow-hidden">
                  <div
                    className="h-full bg-linear-to-r from-[#b58932] via-[#e6c36e] to-[#f4df9e] transition-all duration-300"
                    style={{
                      width: `${Math.round(((lullabyDone ? 12 : Math.max(0, currentChapter - 1)) / 12) * 100)}%`,
                    }}
                  />
                </div>
                <p className="text-[11px] opacity-75 leading-snug">
                  Follow each chapter’s numbered steps in order so you never miss a friend or Verse — the whole open world stays free to explore anytime.
                </p>
              </div>

              <div className="space-y-2.5">
                {STORY_CHAPTERS.map((ch) => {
                  const isCurrent = !lullabyDone && currentChapter === ch.num;
                  const isPast = lullabyDone || currentChapter > ch.num;
                  const guide = chapterGuides?.[ch.num];
                  const canTrack = Boolean(onTrackChapter && !lullabyDone && (isCurrent || isPast || ch.num === currentChapter + 1));
                  return (
                    <div
                      key={ch.num}
                      className={`p-3 rounded-xl border transition-all space-y-2 ${
                        isCurrent
                          ? 'storybook-card border-[#e6c36e] shadow-md'
                          : isPast
                          ? 'storybook-card border-[#5ec474]/55 opacity-95'
                          : 'storybook-well opacity-65'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-bold">
                            <span>{isPast ? '✓' : isCurrent ? '✦' : '·'}</span>
                            <span className="font-display">Ch. {ch.num}: {ch.title}</span>
                          </div>
                          {guide && (
                            <div className="text-[10.5px] opacity-75 mt-0.5">
                              <strong>{guide.realmName}</strong> · Key guide: <strong>{guide.primaryNpc}</strong>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] uppercase font-mono-num text-[#9c7830] dark:text-[#e6c36e]">
                            {ch.act}
                          </span>
                          {canTrack && (
                            <button
                              type="button"
                              onClick={() => onTrackChapter?.(ch.num)}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                                isCurrent
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] hover:brightness-105'
                                  : 'storybook-well border border-[var(--bd)]/60 text-[var(--fg)]/85 hover:border-[#e6c36e]/65'
                              }`}
                            >
                              🧭 {isCurrent ? 'Guide Me' : 'Pin'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="text-[11px] opacity-85 leading-snug">
                        {ch.goal}
                      </div>

                      {guide && guide.steps.length > 0 && (isCurrent || isPast) && (
                        <div className="rounded-lg bg-black/5 dark:bg-black/25 border border-[var(--bd)]/40 p-2 space-y-1.5">
                          <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                            {isCurrent ? 'Step-by-Step Guide' : 'Completed Steps'}
                          </div>
                          {guide.steps.map((st, sIdx) => (
                            <div
                              key={st.id}
                              className={`flex items-start gap-2 text-[11px] leading-snug ${
                                st.active
                                  ? 'text-[var(--fg)] font-semibold'
                                  : st.done
                                  ? 'opacity-70 line-through decoration-[#5ec474]/70'
                                  : 'opacity-75'
                              }`}
                            >
                              <span className={`font-mono-num shrink-0 font-bold ${
                                st.done
                                  ? 'text-[#3ea35a] dark:text-[#6fd988]'
                                  : st.active
                                  ? 'text-[#b88628] dark:text-[#f2d682]'
                                  : 'opacity-60'
                              }`}>
                                {st.done ? '✓' : `${sIdx + 1}.`}
                              </span>
                              <div className="min-w-0">
                                <span>{st.title}</span>
                                {st.active && (
                                  <div className="text-[10.5px] font-normal opacity-80 mt-0.5">
                                    {st.detail}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {guide && !isCurrent && !isPast && (
                        <div className="text-[10.5px] opacity-75">
                          Path: {guide.directionHint}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] pt-0.5">
                        <span className="text-[#9c7830] dark:text-[#e6c36e] font-semibold">
                          Reward: {ch.reward}
                        </span>
                        {isCurrent && guide?.openWorldNote && (
                          <span className="opacity-65 italic">
                            {guide.openWorldNote}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 2B. ACHIEVEMENTS TAB ================= */}
          {activeTab === 'achievements' && (
            <div className="space-y-3 py-1">
              <div className="storybook-card rounded-xl p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#9c7830] dark:text-[#e6c36e] flex items-center gap-1.5">
                    <span>🏆</span>
                    <span>Archipelago Milestones & Trophies</span>
                  </span>
                  <span className="font-mono-num opacity-85">
                    {unlockedAchievements.length} / {ACHIEVEMENTS.length} Unlocked
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-sm bg-black/15 dark:bg-black/45 overflow-hidden">
                  <div
                    className="h-full bg-linear-to-r from-[#b58932] via-[#e6c36e] to-[#f4df9e] transition-all duration-300"
                    style={{
                      width: `${Math.round((unlockedAchievements.length / Math.max(1, ACHIEVEMENTS.length)) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ACHIEVEMENTS.map((ach) => {
                  const unlocked = unlockedAchievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`p-3 rounded-xl border transition-all ${
                        unlocked
                          ? 'storybook-card border-[#e6c36e]/65 shadow-xs'
                          : 'storybook-well opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-bold text-xs">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span className="text-base shrink-0">{unlocked ? ach.icon : '🔒'}</span>
                          <span className="truncate">{ach.title}</span>
                        </span>
                        <span
                          className={`text-[9.5px] font-mono-num shrink-0 ${
                            unlocked
                              ? 'text-[#399955] dark:text-[#7de69d]'
                              : 'opacity-55'
                          }`}
                        >
                          {unlocked ? 'EARNED' : 'LOCKED'}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-80 mt-1 font-medium leading-snug">
                        {ach.desc}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 3. VERSES OF REVEILLE TAB ================= */}
          {activeTab === 'reveille' && (
            <div className="space-y-3 py-1">
              <div className="bg-[#e6c36e]/12 border border-[#e6c36e]/50 p-3 rounded-xl text-xs leading-relaxed">
                <span className="font-display font-bold text-[#9c7830] dark:text-[#e6c36e]">The 7 Verses of Reveille:</span> When combined, these sacred verses wake the sleeping Moon and soothe the Hollow King into the Dawn Chorus.
              </div>

              <div className="space-y-2">
                {VERSES_OF_REVEILLE.map((v) => {
                  const restored = lore.some((l) => l.id === `verse-${v.num}`) || currentChapter >= v.num + 3 || lullabyDone;
                  return (
                    <div
                      key={v.num}
                      className={`p-3 rounded-xl border transition-all ${
                        restored
                          ? 'storybook-card border-[#e6c36e]/65'
                          : 'storybook-well opacity-60'
                      }`}
                    >
                      <div className="flex justify-between items-center text-xs font-bold gap-2">
                        <span className="flex items-center gap-1.5 text-[#9c7830] dark:text-[#e6c36e]">
                          <span>{restored ? '🌅' : '🔒'}</span>
                          <span className="font-display">Verse {v.num}: {v.title}</span>
                        </span>
                        <span className="text-[10px] font-mono-num text-[var(--fg)]/70 shrink-0">
                          {restored ? 'Restored · ' : ''}{v.island}
                        </span>
                      </div>
                      <div className="font-serif-poetic italic text-xs font-semibold text-[#9c7830] dark:text-[#f2d488] mt-1">
                        “{v.quote}”
                      </div>
                      <div className="text-[11px] opacity-75 mt-0.5">
                        Keeper: {v.keeper} · {v.origin}
                      </div>
                    </div>
                  );
                })}

                {/* The Unsung Verse */}
                <div
                  className={`p-3 rounded-xl border transition-all ${
                    lullabyDone
                      ? 'storybook-card border-[#e6c36e] shadow-md'
                      : 'storybook-well opacity-60'
                  }`}
                >
                  <div className="flex justify-between items-center text-xs font-bold gap-2">
                    <span className="flex items-center gap-1.5 text-[#9c7830] dark:text-[#e6c36e]">
                      <span>{lullabyDone ? '✨' : '🔒'}</span>
                      <span className="font-display">The 9th Unsung Verse: {UNSUNG_VERSE.title}</span>
                    </span>
                    <span className="text-[10px] font-mono-num text-[#9c7830] dark:text-[#e6c36e] uppercase shrink-0">
                      {lullabyDone ? 'Restored · Dawn Duet' : 'The Lost Duet (Ch. 12)'}
                    </span>
                  </div>
                  <div className="font-serif-poetic italic text-xs font-semibold text-[#c89b3c] dark:text-[#f5dfa4] mt-1">
                    “{UNSUNG_VERSE.quote}”
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Found on: {UNSUNG_VERSE.island} · Keeper: {UNSUNG_VERSE.keeper}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= 3B. TOWNS & CULTURES ALMANAC TAB ================= */}
          {activeTab === 'cultures' && (
            <div className="space-y-3 py-1">
              <div className="storybook-card rounded-xl p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-xs font-bold text-[#9c7830] dark:text-[#e6c36e]">
                      Cultures of the Starlit Archipelago
                    </div>
                    <p className="text-[11px] opacity-80 leading-snug mt-0.5">
                      Local cuisine, architectural craft, traditional regalia, civic landmarks, and seasonal festivals across all 27 settlements.
                    </p>
                  </div>
                  <div className="text-[11px] font-mono-num font-bold text-[var(--fg)]/80">
                    {visitedTownNames.length} Visited · {TOWN_CULTURE_LIST.length} Recorded
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {(
                    [
                      ['all', 'All Realms'],
                      ['surface', 'Surface'],
                      ['sea', 'Coral Sea'],
                      ['sky', 'Sky Kingdom'],
                      ['glowdeep', 'Glowdeep'],
                      ['moonroad', 'Moon Road'],
                    ] as const
                  ).map(([realmId, label]) => {
                    const active = cultureRealmFilter === realmId;
                    return (
                      <button
                        key={realmId}
                        onClick={() => {
                          audio.noteSpeech?.(92);
                          setCultureRealmFilter(realmId);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                          active
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a] shadow-xs'
                            : 'storybook-well hover:border-[#e6c36e] text-[var(--fg)]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                {TOWN_CULTURE_LIST.filter(
                  (c) => cultureRealmFilter === 'all' || c.realm === cultureRealmFilter
                ).map((c) => {
                  const visited = visitedTownNames.includes(c.townName);
                  return (
                    <div
                      key={c.townName}
                      className="storybook-card rounded-xl p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--bd)]/45 pb-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[var(--fg)]">
                            <span>{c.icon}</span>
                            <span>{c.townName}</span>
                          </div>
                          <div className="text-[11px] font-semibold text-[#9c7830] dark:text-[#e6c36e] mt-0.5">
                            {c.realmLabel} · Patron: {c.patron}
                          </div>
                        </div>
                        <div className="text-[11px] font-mono-num font-bold text-[var(--fg)]/75 shrink-0">
                          {visited ? '✓ Visited' : 'Charted'}
                        </div>
                      </div>

                      <div className="font-serif-poetic italic text-xs font-semibold text-[#9c7830] dark:text-[#f2d488]">
                        {c.motto}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] leading-snug">
                        <div className="space-y-1">
                          <div className="font-bold text-[var(--fg)]">
                            Lore & Community
                          </div>
                          <p className="font-medium opacity-85">{c.lore}</p>
                          <p className="font-medium opacity-85">{c.community}</p>
                          <div className="font-semibold text-[#9c7830] dark:text-[#e6c36e]">
                            Festival: {c.annualTradition}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="font-bold text-[var(--fg)]">
                            Architecture & Landmarks
                          </div>
                          <p className="font-medium opacity-85">{c.infrastructure}</p>
                          <div className="font-semibold opacity-80">
                            Landmarks: {c.civicLandmarks.join(' · ')}
                          </div>
                          <div className="pt-0.5 font-bold text-[var(--fg)]">
                            Traditional Attire
                          </div>
                          <p className="font-medium opacity-85">{c.attire}</p>
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <span className="font-semibold opacity-75">Colors:</span>
                            {c.paletteSwatches.map((hex) => (
                              <span
                                key={hex}
                                className="inline-block w-3.5 h-3.5 rounded-xs border border-black/20 dark:border-white/25"
                                style={{ backgroundColor: hex }}
                                title={hex}
                              />
                            ))}
                            <span className="ml-1 font-semibold opacity-75">
                              · Folk: {c.notablePeople.join(', ')}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--bd)]/45 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] leading-snug">
                        {c.signatureFoods.map((food) => (
                          <div
                            key={food.name}
                            className="storybook-well rounded-lg px-2.5 py-2"
                          >
                            <div className="font-bold text-[var(--fg)]">
                              {food.icon} {food.name}
                            </div>
                            <div className="font-semibold opacity-80 mt-0.5">{food.flavorNote}</div>
                            <div className="font-medium opacity-70 mt-0.5 italic">{food.story}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 4. MOON'S DIARY TAB ================= */}
          {activeTab === 'diary' && (
            <div className="space-y-2.5 py-1">
              <div className="text-xs font-medium opacity-75">
                Pages from the Moon’s personal diary left behind before the Great Slumber:
              </div>

              <div className="space-y-2">
                {MOON_DIARY_PAGES.map((entry) => (
                  <div
                    key={entry.page}
                    className="p-3 storybook-card rounded-xl"
                  >
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span className="text-[#9c7830] dark:text-[#e6c36e] font-display">
                        🌙 Moon’s Diary · Page #{entry.page}
                      </span>
                      <span className="text-[10px] font-mono-num opacity-70">
                        {entry.w === 0 ? 'Ground Realm' : entry.w === 1 ? 'Coral Sea' : entry.w === 2 ? 'Cirrus Sky' : entry.w === 3 ? 'Glowdeep Caverns' : 'Moon Road'}
                      </span>
                    </div>
                    <div className="font-serif-poetic text-xs italic opacity-90 mt-1 leading-relaxed">
                      “{entry.entry}”
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= 5. SEASONAL SPELLS & COMBINATION HARMONIES TAB ================= */}
          {activeTab === 'harmonies' && (
            <div className="space-y-4 py-1">
              {/* Seasonal Spell Variations Almanac */}
              <div className="space-y-2.5">
                <div className="storybook-card rounded-xl p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-display text-xs font-bold flex items-center gap-1.5 text-[#9c7830] dark:text-[#e6c36e]">
                        <span>
                          {magicMode === 'merfolk'
                            ? '🧜'
                            : magicMode === 'sky'
                            ? '🪽'
                            : magicMode === 'lineages'
                            ? '📜'
                            : SEASON_THEMES[previewSeason].icon}
                        </span>
                        <span>
                          {magicMode === 'merfolk'
                            ? 'The Drowned Choir — Merfolk Underwater Magic'
                            : magicMode === 'sky'
                            ? 'The Zephyr Chorus — Winged Sky Magic'
                            : magicMode === 'lineages'
                            ? 'Form Lineages — Why Wings & Tails Vary'
                            : 'Seasonal Spell Variations'}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-80 leading-snug mt-0.5">
                        {magicMode === 'merfolk'
                          ? MERFOLK_SPELL_LORE_ENTRY.x
                          : magicMode === 'sky'
                          ? SKY_SPELL_LORE_ENTRY.x
                          : magicMode === 'lineages'
                          ? 'Every flying wing and merfolk tail shape exists because the islands drifted into distinct climates after the Great Slumber, preserving different echoes of the First Breath.'
                          : 'Every spell attunes to the current season, reshaping its aura, burst colors, and magical bonus.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          audio.noteSpeech?.(95);
                          setMagicMode('seasonal');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer flex items-center gap-1 border ${
                          magicMode === 'seasonal'
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a] shadow-xs'
                            : 'storybook-well hover:border-[#e6c36e] text-[var(--fg)]'
                        }`}
                      >
                        <span>{SEASON_THEMES[previewSeason].icon}</span>
                        <span>Seasonal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          audio.noteSpeech?.(108);
                          setMagicMode('merfolk');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer flex items-center gap-1 border ${
                          magicMode === 'merfolk'
                            ? 'bg-linear-to-b from-[#0891b2] to-[#0e7490] border-[#67e8f9] text-white shadow-xs'
                            : 'storybook-well hover:border-[#38bdf8] text-[#0284c7] dark:text-[#67e8f9]'
                        }`}
                      >
                        <span>🧜</span>
                        <span>{merfolkUnlocked ? 'Merfolk' : `Merfolk (Ch. ${MERFOLK_UNLOCK_CHAPTER})`}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          audio.noteSpeech?.(114);
                          setMagicMode('sky');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer flex items-center gap-1 border ${
                          magicMode === 'sky'
                            ? 'bg-linear-to-b from-[#0284c7] to-[#1d4ed8] border-[#fde047] text-white shadow-xs'
                            : 'storybook-well hover:border-[#fde047] text-[#0284c7] dark:text-[#fef08a]'
                        }`}
                      >
                        <span>🪽</span>
                        <span>Sky Flight</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          audio.noteSpeech?.(120);
                          setMagicMode('lineages');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer flex items-center gap-1 border ${
                          magicMode === 'lineages'
                            ? 'bg-linear-to-b from-[#7c3aed] to-[#5b21b6] border-[#d8b4fe] text-white shadow-xs'
                            : 'storybook-well hover:border-[#c084fc] text-[#6d28d9] dark:text-[#d8b4fe]'
                        }`}
                      >
                        <span>📜</span>
                        <span>Form Lineages</span>
                      </button>
                    </div>
                  </div>
                  {magicMode === 'seasonal' && (
                    <div className="flex items-center gap-1 flex-wrap pt-0.5">
                      {SEASON_ORDER.map((sId) => {
                        const sTheme = SEASON_THEMES[sId];
                        const isSelected = previewSeason === sId;
                        const isLive = activeSeason === sId;
                        return (
                          <button
                            key={sId}
                            onClick={() => {
                              audio.noteSpeech?.(95);
                              setPreviewSeason(sId);
                            }}
                            className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer flex items-center gap-1 border ${
                              isSelected
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a] shadow-xs'
                                : 'storybook-well hover:border-[#e6c36e] text-[var(--fg)]'
                            }`}
                          >
                            <span>{sTheme.icon}</span>
                            <span>{sTheme.name.split(' ')[0]}</span>
                            {isLive && (
                              <span
                                className={`text-[8.5px] font-mono-num uppercase ${
                                  isSelected ? 'opacity-80' : 'text-[#399955] dark:text-[#7de69d]'
                                }`}
                              >
                                · Live
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {magicMode === 'lineages' ? (
                  <div className="space-y-4">
                    {/* Flying Wing Lineages */}
                    <div className="storybook-card rounded-xl p-3 space-y-2 border border-[#fde047]/35">
                      <div>
                        <div className="font-display text-xs font-bold text-[#9c7830] dark:text-[#fde68a]">
                          🪽 {TRANSFORMATION_ORIGIN_LORE.wingTitle}
                        </div>
                        <p className="text-[11px] opacity-85 leading-snug mt-1">
                          {TRANSFORMATION_ORIGIN_LORE.wingSummary}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {WING_STYLE_OPTIONS.map((w) => {
                          const wLore = getWingStyleLore(w.id);
                          return (
                            <div
                              key={w.id}
                              className="storybook-well rounded-xl p-2.5 text-xs flex flex-col gap-1 border border-[#e6c36e]/25"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold flex items-center gap-1.5 min-w-0">
                                  <span className="text-base shrink-0">{w.icon}</span>
                                  <span className="truncate">{w.label}</span>
                                </span>
                                <span className="text-[9.5px] font-bold uppercase text-[#9c7830] dark:text-[#fde68a] shrink-0">
                                  {wLore.resonanceTag}
                                </span>
                              </div>
                              <div className="text-[10px] font-semibold opacity-80">
                                {wLore.lineageTitle} · {wLore.originRealm}
                              </div>
                              <div className="text-[10.5px] opacity-90 leading-snug">{wLore.whyExists}</div>
                              <div className="text-[10px] italic opacity-75 leading-snug border-t border-[var(--bd)]/25 pt-1">
                                {wLore.loreText}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="pt-1 border-t border-[var(--bd)]/30">
                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#9c7830] dark:text-[#fde68a] mb-1.5">
                          Why Wing Silhouettes Differ (6 Shapes)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                          {WING_SHAPE_OPTIONS.map((sh) => {
                            const sLore = getWingShapeLore(sh.id);
                            return (
                              <div key={sh.id} className="storybook-well rounded-lg p-2 text-[10.5px] leading-snug">
                                <div className="font-bold">{sh.label}</div>
                                <div className="opacity-85 mt-0.5">{sLore.whyExists}</div>
                                <div className="opacity-70 italic mt-0.5">{sLore.craftNote}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Swimming Merfolk Lineages */}
                    <div className="storybook-card rounded-xl p-3 space-y-2 border border-[#38bdf8]/40">
                      <div>
                        <div className="font-display text-xs font-bold text-[#0284c7] dark:text-[#67e8f9]">
                          🧜 {TRANSFORMATION_ORIGIN_LORE.merfolkTitle}
                        </div>
                        <p className="text-[11px] opacity-85 leading-snug mt-1">
                          {TRANSFORMATION_ORIGIN_LORE.merfolkSummary}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {MERFOLK_TAIL_STYLES.map((st) => {
                          const mLore = getMerfolkStyleLore(st.id);
                          return (
                            <div
                              key={st.id}
                              className="storybook-well rounded-xl p-2.5 text-xs flex flex-col gap-1 border border-[#38bdf8]/25"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold flex items-center gap-1.5 min-w-0">
                                  <span className="text-base shrink-0">{st.icon}</span>
                                  <span className="truncate">{st.label}</span>
                                </span>
                                <span className="text-[9.5px] font-bold uppercase text-[#0284c7] dark:text-[#67e8f9] shrink-0">
                                  {mLore.resonanceTag}
                                </span>
                              </div>
                              <div className="text-[10px] font-semibold opacity-80">
                                {mLore.lineageTitle} · {mLore.originRealm}
                              </div>
                              <div className="text-[10.5px] opacity-90 leading-snug">{mLore.whyExists}</div>
                              <div className="text-[10px] italic opacity-75 leading-snug border-t border-[var(--bd)]/25 pt-1">
                                {mLore.loreText}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="pt-1 border-t border-[var(--bd)]/30">
                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#0284c7] dark:text-[#67e8f9] mb-1.5">
                          Why Fluke Fin Shapes Differ (5 Shapes)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                          {MERFOLK_TAIL_SHAPES.map((sh) => {
                            const sLore = getMerfolkShapeLore(sh.id);
                            return (
                              <div key={sh.id} className="storybook-well rounded-lg p-2 text-[10.5px] leading-snug">
                                <div className="font-bold">{sh.label}</div>
                                <div className="opacity-85 mt-0.5">{sLore.whyExists}</div>
                                <div className="opacity-70 italic mt-0.5">{sLore.craftNote}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MAGIC_SPELLS.map((spell) => {
                    const merVar = magicMode === 'merfolk' ? getMerfolkSpellVariant(spell.id) : null;
                    const skyVar = magicMode === 'sky' ? getSkySpellVariant(spell.id) : null;
                    const modeVar = merVar || skyVar;
                    const variant = getSeasonalSpellVariant(spell.id, previewSeason);
                    const isLocked = magicMode === 'merfolk' ? !merfolkUnlocked : currentChapter < spell.unlockChapter;
                    const accentHex = modeVar?.ringColor || variant?.ringColor;
                    return (
                      <div
                        key={spell.id}
                        className={`p-2.5 rounded-xl text-xs flex flex-col gap-1 border ${
                          isLocked
                            ? 'storybook-well opacity-65 border-transparent'
                            : merVar
                            ? 'storybook-card border-[#38bdf8]/40'
                            : skyVar
                            ? 'storybook-card border-[#fde047]/40'
                            : 'storybook-card border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--fg)] flex items-center gap-1.5 min-w-0">
                            <span className="text-base shrink-0">{modeVar ? modeVar.icon : spell.icon}</span>
                            <span className="truncate">
                              {modeVar
                                ? modeVar.variantName
                                : variant
                                ? `${variant.seasonBadge} ${variant.variantName}`
                                : spell.name}
                            </span>
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {accentHex && (
                              <span
                                className="w-2.5 h-2.5 rounded-xs rotate-45 ring-1 ring-black/15 dark:ring-white/25"
                                style={{ backgroundColor: accentHex }}
                                title={
                                  merVar
                                    ? 'Abyssal Resonance Color'
                                    : skyVar
                                    ? 'Zephyr Resonance Color'
                                    : 'Seasonal Aura Color'
                                }
                              />
                            )}
                            <span className="text-[10px] font-mono-num text-[#9c7830] dark:text-[#e6c36e]">
                              {spell.cost} MP
                            </span>
                          </div>
                        </div>
                        <div
                          className={`text-[10px] font-semibold ${
                            merVar
                              ? 'text-[#0284c7] dark:text-[#67e8f9]'
                              : skyVar
                              ? 'text-[#0284c7] dark:text-[#fef08a]'
                              : 'text-[#9c7830] dark:text-[#e6c36e]'
                          }`}
                        >
                          Surface: {spell.name}{' '}
                          {magicMode === 'merfolk'
                            ? merfolkUnlocked
                              ? '· Unlocked'
                              : `· Unlocks Ch. ${MERFOLK_UNLOCK_CHAPTER}`
                            : magicMode === 'sky'
                            ? '· Active in Flight'
                            : isLocked
                            ? `· Unlocks Ch. ${spell.unlockChapter}`
                            : ''}
                        </div>
                        <div className="text-[10.5px] opacity-90 leading-snug">
                          {modeVar ? modeVar.effectSummary : variant?.bonusSummary || spell.desc}
                        </div>
                        {modeVar && (
                          <div className="text-[10px] italic opacity-75 leading-snug border-t border-[var(--bd)]/25 pt-1 mt-0.5">
                            {modeVar.loreNote}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                )}
              </div>

              {/* Combination Harmonies */}
              <div className="space-y-2 pt-1">
                <div className="bg-[#e6c36e]/12 border border-[#e6c36e]/50 p-3 rounded-xl text-xs leading-relaxed">
                  <span className="font-display font-bold text-[#9c7830] dark:text-[#e6c36e]">Spell Combination Harmonies:</span> Cast any two complementary spells within 3 seconds of each other to produce a magnificent musical and magical duet.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SPELL_HARMONIES.map((h, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 storybook-card rounded-xl text-xs"
                    >
                      <div className="flex items-center justify-between font-bold text-[#9c7830] dark:text-[#e6c36e]">
                        <span>{h.name}</span>
                        <span className="text-[10px] opacity-70 font-mono-num">Combo #{idx + 1}</span>
                      </div>
                      <div className="text-[11px] font-semibold mt-1 text-[var(--fg)]">
                        {h.spells[0]} + {h.spells[1]}
                      </div>
                      <div className="text-[10px] opacity-75 mt-0.5">
                        {h.desc}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================= 6. THEATER TAB ================= */}
          {activeTab === 'theater' && (
            <div className="space-y-3 py-1">
              <div className="text-xs font-medium opacity-75">
                Replay unlocked cinematic story sequences hummed by the Moon:
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Array.from(new Set(['intro', ...unlockedCutscenes])).map((sceneKey) => (
                  <button
                    key={sceneKey}
                    onClick={() => {
                      audio.chime();
                      onClose();
                      onPlayCutscene(sceneKey);
                    }}
                    className="p-3 storybook-card hover:border-[#e6c36e] rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer active:scale-95 text-left"
                  >
                    <span className="text-xl">🎬</span>
                    <span className="truncate flex-1">{cutsceneTitles[sceneKey] || sceneKey}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className="pt-2 border-t border-[var(--bd)]/55 flex items-center justify-between text-xs shrink-0">
          <span className="text-[11px] font-medium opacity-60">
            {showKeyboardHints ? 'Press J or Esc to close' : 'Tap ✕ or Close Journal to return'}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-linear-to-b from-[#d9b35f] to-[#b58932] hover:brightness-105 text-[#14110a] text-xs font-bold shadow-xs transition-transform active:scale-95 cursor-pointer"
          >
            ✕ Close Journal
          </button>
        </div>
      </div>
    </div>
  );
};
