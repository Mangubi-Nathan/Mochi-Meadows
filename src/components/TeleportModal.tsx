import React, { useEffect, useMemo, useState } from 'react';
import { T, Town } from '../game/engine';
import { useDeviceProfile } from '../game/useDeviceProfile';

interface TeleportModalProps {
  towns: Town[];
  playerPos: { x: number; y: number; sky: boolean; dive: boolean; glowdeep?: boolean; moonroad?: boolean };
  mana: number;
  spellCost: number;
  showKeyboardHints?: boolean;
  onTeleport: (town: Town) => void;
  onClose: () => void;
}

const LAYER_LABELS: Record<number, { label: string; textClass: string }> = {
  0: { label: 'Ground Archipelago', textClass: 'text-[#2c8a4e] dark:text-[#74d491]' },
  1: { label: 'Undersea Reef', textClass: 'text-[#1c857d] dark:text-[#65ded1]' },
  2: { label: 'Cirrus Sky Kingdom', textClass: 'text-[#2674b0] dark:text-[#8fd5ff]' },
  3: { label: 'Glowdeep Caverns', textClass: 'text-[#6a42b8] dark:text-[#c4a6ff]' },
  4: { label: 'Moon Road', textClass: 'text-[#9e7418] dark:text-[#e6c36e]' },
};

export const TeleportModal: React.FC<TeleportModalProps> = ({
  towns,
  playerPos,
  mana,
  spellCost,
  showKeyboardHints = true,
  onTeleport,
  onClose,
}) => {
  const device = useDeviceProfile();
  const isCompact = device.isPhone || device.isLandscapePhone || device.isShortHeight;
  const [filterMode, setFilterMode] = useState<'all' | 'unlocked' | 'ground' | 'realms'>('all');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const unlockedCount = useMemo(() => towns.filter((t) => t.vis === 1).length, [towns]);
  const hasEnoughMana = mana >= spellCost;

  const filteredTowns = useMemo(() => {
    const list = towns.filter((t) => {
      if (filterMode === 'unlocked') return t.vis === 1;
      if (filterMode === 'ground') return t.w === 0;
      if (filterMode === 'realms') return t.w >= 1;
      return true;
    });

    return [...list].sort((a, b) => {
      if (a.vis !== b.vis) return b.vis - a.vis;
      if (a.w !== b.w) return a.w - b.w;
      return a.n.localeCompare(b.n);
    });
  }, [towns, filterMode]);

  const unlockedList = filteredTowns.filter((t) => t.vis === 1);
  const lockedList = filteredTowns.filter((t) => t.vis !== 1);

  return (
    <div className="fixed inset-0 z-50 bg-[#080a12]/90 flex items-center justify-center p-modal-safe select-none animate-in fade-in duration-150">
      <div
        className={`w-full max-w-2xl storybook-modal rounded-2xl flex flex-col overflow-hidden ${
          isCompact ? 'max-h-[97dvh]' : 'max-h-[94dvh]'
        }`}
      >
        {/* Header */}
        <div
          className={`border-b border-[var(--bd)]/70 flex items-center justify-between gap-2 shrink-0 ${
            isCompact ? 'p-2.5 sm:p-3' : 'p-4'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`rounded-xl bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] flex items-center justify-center shadow-md shrink-0 font-bold ${
                isCompact ? 'w-8 h-8 text-base' : 'w-10 h-10 text-xl'
              }`}
            >
              ✦
            </div>
            <div className="min-w-0">
              <h2
                className={`font-display font-bold text-[var(--fg)] leading-tight truncate ${
                  isCompact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
                }`}
              >
                Waystone Network · Fast Travel
              </h2>
              <p className="text-[11px] font-mono-num font-semibold text-[var(--fg)]/70 truncate">
                {unlockedCount}/{towns.length} Attuned · Cost {spellCost} MP
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-num font-bold border ${
                hasEnoughMana
                  ? 'storybook-well text-[#2b74c7] dark:text-[#8fd5ff]'
                  : 'bg-[#c83e5b]/15 border-[#c83e5b]/45 text-[#c83e5b] dark:text-[#ff9c9c]'
              }`}
            >
              {mana} MP
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg storybook-well hover:border-[#e6c36e] text-[var(--fg)] font-bold flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0"
              title={showKeyboardHints ? 'Close (Esc)' : 'Close'}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div
          className={`border-b border-[var(--bd)]/55 flex items-center gap-1.5 overflow-x-auto touch-pan-x scrollbar-none bg-black/5 dark:bg-black/25 shrink-0 ${
            isCompact ? 'px-2.5 py-1.5' : 'px-4 py-2'
          }`}
        >
          {(
            [
              ['all', 'All Waystones'],
              ['unlocked', `Attuned (${unlockedCount})`],
              ['ground', 'Archipelago'],
              ['realms', 'Outer Realms'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilterMode(key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all border ${
                filterMode === key
                  ? 'bg-[#d9b35f] border-[#f5dfa4] text-[#14110a]'
                  : 'storybook-card border-transparent hover:border-[#e6c36e]/55 text-[var(--fg)]/75'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Town List */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-4">
          {!hasEnoughMana && (
            <div className="p-2.5 rounded-xl bg-[#c83e5b]/15 border border-[#c83e5b]/40 text-xs font-semibold text-[#c83e5b] dark:text-[#ffb0b0] text-center">
              Requires {spellCost} MP to invoke the Song of Teleportation.
            </div>
          )}

          {/* Unlocked Destinations */}
          {unlockedList.length > 0 ? (
            <div className="space-y-2">
              <div className="text-[10.5px] font-mono-num font-bold uppercase tracking-wider text-[var(--fg)]/60 px-1">
                Attuned Settlements
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {unlockedList.map((town) => {
                  const layerMeta = LAYER_LABELS[town.w] || LAYER_LABELS[0];
                  const targetX = town.x * T + T / 2;
                  const targetY = town.y * T + T / 2;
                  const distPx = Math.hypot(targetX - playerPos.x, targetY - playerPos.y);
                  const paces = Math.round(distPx / 20);
                  const playerLayer = playerPos.sky ? 2 : playerPos.dive ? 1 : playerPos.glowdeep ? 3 : playerPos.moonroad ? 4 : 0;
                  const isAlreadyAtCenter = distPx < 75 && town.w === playerLayer;

                  return (
                    <div
                      key={`${town.w}-${town.n}`}
                      className="p-3 rounded-xl storybook-card flex items-center justify-between gap-2.5 hover:border-[#e6c36e]/70 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-display font-bold text-[var(--fg)] truncate">
                          {town.n}
                        </div>
                        <div className="text-[10.5px] font-semibold mt-0.5 truncate flex items-center gap-1.5">
                          <span className={layerMeta.textClass}>{layerMeta.label}</span>
                          <span className="opacity-35" aria-hidden="true">·</span>
                          <span className="font-mono-num text-[var(--fg)]/65">
                            {isAlreadyAtCenter ? 'Present' : `${paces}p (${town.x},${town.y})`}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => onTeleport(town)}
                        disabled={!hasEnoughMana || isAlreadyAtCenter}
                        className={`px-3 py-1.5 rounded-lg font-bold text-xs whitespace-nowrap shrink-0 transition-all ${
                          isAlreadyAtCenter
                            ? 'storybook-well text-[#2c8a4e] dark:text-[#74d491] cursor-default'
                            : hasEnoughMana
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] hover:brightness-105 text-[#14110a] cursor-pointer active:scale-95 shadow-sm'
                            : 'storybook-well opacity-50 cursor-not-allowed'
                        }`}
                      >
                        {isAlreadyAtCenter ? 'Here' : 'Travel'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl storybook-well text-center text-xs font-semibold text-[var(--fg)]/70">
              No attuned waystones match this filter yet. Visit a settlement square to attune its melody.
            </div>
          )}

          {/* Locked / Unvisited Town Centers */}
          {lockedList.length > 0 && filterMode !== 'unlocked' && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[10.5px] font-mono-num font-bold uppercase tracking-wider text-[var(--fg)]/50 px-1">
                Uncharted ({lockedList.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {lockedList.map((town) => {
                  const layerMeta = LAYER_LABELS[town.w] || LAYER_LABELS[0];
                  return (
                    <div
                      key={`locked-${town.w}-${town.n}`}
                      className="p-2.5 rounded-xl storybook-well flex items-center justify-between gap-2 opacity-70"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[var(--fg)]/80 truncate">{town.n}</div>
                        <p className="text-[10px] font-semibold mt-0.5 truncate flex items-center gap-1.5">
                          <span className={layerMeta.textClass}>{layerMeta.label}</span>
                          <span className="opacity-35" aria-hidden="true">·</span>
                          <span className="font-mono-num opacity-65">({town.x}, {town.y})</span>
                        </p>
                      </div>
                      <span className="text-[9.5px] font-mono-num font-bold opacity-60 shrink-0">LOCKED</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
