import React, { useRef, useState, useCallback, useEffect } from 'react';
import { MAGIC_SPELLS, SeasonId } from '../game/constants';
import { normalizeSeasonId } from '../game/seasons';
import { getSeasonalSpellVariant } from '../game/seasonalSpells';
import { multiTouchTap } from '../utils/touchTap';

interface TouchControlsProps {
  isPhone: boolean;
  isTablet: boolean;
  isLandscapePhone?: boolean;
  isPortraitPhone?: boolean;
  isCompactPhone?: boolean;
  currentChapter?: number;
  season?: SeasonId;
  nearNpc: boolean;
  activeNpcName?: string;
  canDive: boolean;
  canSail?: boolean;
  isDiving: boolean;
  isSwimming?: boolean;
  isSailing?: boolean;
  isFlying?: boolean;
  isSky: boolean;
  canFish: boolean;
  mana: number;
  selectedSpellIdx: number;
  onJoystickMove: (dx: number, dy: number, active: boolean) => void;
  onDash: () => void;
  onJump?: () => void;
  onJumpHoldChange?: (held: boolean) => void;
  onDescendHoldChange?: (held: boolean) => void;
  onTalk: () => void;
  onDive: () => void;
  onSail?: () => void;
  canFlightTravel?: boolean;
  onFlightAction?: (action: 'ground_fly' | 'land' | 'to_sky' | 'to_ground') => void;
  onFish: () => void;
  onCastSpell: (idx: number) => void;
  onCycleSpell?: () => void;
  nearbyPortal?: { label: string; icon: string; locked?: boolean } | null;
  onUsePortal?: () => void;
  nearbyTownAction?: {
    kind: 'market' | 'board' | 'bench' | 'bistro' | 'well' | 'fountain' | 'signpost' | 'flower_cart' | 'lantern' | 'stand_up';
    townName: string;
    label: string;
    icon: string;
    shortLabel?: string;
  } | null;
  onTownInteract?: () => void;
  touchSmoothing?: boolean;
  onToggleTouchSmoothing?: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = React.memo(({
  isPhone,
  isTablet,
  isLandscapePhone = false,
  isPortraitPhone = false,
  isCompactPhone = false,
  currentChapter = 1,
  season = 'spring',
  nearNpc,
  activeNpcName,
  canDive,
  canSail = false,
  isDiving,
  isSwimming = false,
  isSailing = false,
  isFlying = false,
  isSky,
  canFish,
  mana,
  selectedSpellIdx,
  onJoystickMove,
  onDash,
  onJump,
  onJumpHoldChange,
  onDescendHoldChange,
  onTalk,
  onDive,
  onSail,
  canFlightTravel = false,
  onFlightAction,
  onFish,
  onCastSpell,
  onCycleSpell,
  nearbyPortal = null,
  onUsePortal,
  nearbyTownAction = null,
  onTownInteract,
  touchSmoothing = true,
  onToggleTouchSmoothing,
}) => {
  const [flightMenuOpen, setFlightMenuOpen] = React.useState(false);
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const jumpPointerIdRef = useRef<number | null>(null);
  const descendPointerIdRef = useRef<number | null>(null);
  const stickCenterRef = useRef<{ cx: number; cy: number }>({ cx: 0, cy: 0 });
  const onJoystickMoveRef = useRef(onJoystickMove);
  onJoystickMoveRef.current = onJoystickMove;
  const onJumpHoldChangeRef = useRef(onJumpHoldChange);
  onJumpHoldChangeRef.current = onJumpHoldChange;
  const onDescendHoldChangeRef = useRef(onDescendHoldChange);
  onDescendHoldChangeRef.current = onDescendHoldChange;

  const [spellDrawerOpen, setSpellDrawerOpen] = useState(false);
  const [spellDrawerPinned, setSpellDrawerPinned] = useState(false);

  const baseSize = isCompactPhone
    ? 82
    : isLandscapePhone
    ? 86
    : isPortraitPhone
    ? 90
    : isPhone
    ? 94
    : isTablet
    ? 112
    : 124;
  const knobSize = isCompactPhone || isLandscapePhone || isPortraitPhone ? 38 : isPhone ? 40 : 46;
  const maxRadius = (baseSize - knobSize) / 2 + 4;

  const triggerHaptic = useCallback(() => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {}
    }
  }, []);

  const setKnobVisualActive = useCallback((active: boolean) => {
    const base = joystickBaseRef.current;
    const knob = knobRef.current;
    if (base) {
      base.style.borderColor = active ? 'rgba(230, 195, 110, 0.85)' : '';
    }
    if (knob) {
      knob.style.background = active ? 'linear-gradient(135deg, #e6c36e, #c4973e)' : '';
      knob.style.borderColor = active ? '#fff8e2' : '';
    }
  }, []);

  const touchSmoothingRef = useRef(touchSmoothing);
  touchSmoothingRef.current = touchSmoothing;

  const updateStickVector = useCallback(
    (clientX: number, clientY: number) => {
      const { cx, cy } = stickCenterRef.current;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      let px = 0;
      let py = 0;
      let normX = 0;
      let normY = 0;
      if (dist > 0) {
        const clampedDist = Math.min(dist, maxRadius);
        const ux = dx / dist;
        const uy = dy / dist;
        px = ux * clampedDist;
        py = uy * clampedDist;
        const mag = clampedDist / maxRadius;
        if (!touchSmoothingRef.current || dist > 2.5) {
          normX = ux * mag;
          normY = uy * mag;
        }
      }

      if (knobRef.current) {
        knobRef.current.style.transition = 'none';
        knobRef.current.style.transform = `translate3d(${px}px, ${py}px, 0)`;
      }
      onJoystickMoveRef.current(normX, normY, true);
    },
    [maxRadius]
  );

  const releaseStick = useCallback(() => {
    if (pointerIdRef.current === null) return;
    pointerIdRef.current = null;
    setKnobVisualActive(false);
    if (knobRef.current) {
      knobRef.current.style.transition = touchSmoothingRef.current
        ? 'transform 110ms cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none';
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    onJoystickMoveRef.current(0, 0, false);
  }, [setKnobVisualActive]);

  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (pointerIdRef.current !== null) return;
    const base = joystickBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    stickCenterRef.current.cx = rect.left + rect.width / 2;
    stickCenterRef.current.cy = rect.top + rect.height / 2;
    pointerIdRef.current = e.pointerId;
    setKnobVisualActive(true);
    updateStickVector(e.clientX, e.clientY);
  };

  useEffect(() => {
    const releaseJumpHold = () => {
      if (jumpPointerIdRef.current !== null) {
        jumpPointerIdRef.current = null;
        onJumpHoldChangeRef.current?.(false);
      }
      if (descendPointerIdRef.current !== null) {
        descendPointerIdRef.current = null;
        onDescendHoldChangeRef.current?.(false);
      }
    };
    const handleWindowPointerMove = (e: PointerEvent) => {
      if (pointerIdRef.current === null || e.pointerId !== pointerIdRef.current) return;
      updateStickVector(e.clientX, e.clientY);
    };
    const handleWindowPointerEnd = (e: PointerEvent) => {
      if (jumpPointerIdRef.current !== null && e.pointerId === jumpPointerIdRef.current) {
        jumpPointerIdRef.current = null;
        onJumpHoldChangeRef.current?.(false);
      }
      if (descendPointerIdRef.current !== null && e.pointerId === descendPointerIdRef.current) {
        descendPointerIdRef.current = null;
        onDescendHoldChangeRef.current?.(false);
      }
      if (pointerIdRef.current === null || e.pointerId !== pointerIdRef.current) return;
      releaseStick();
    };
    const handleWindowBlur = () => {
      releaseStick();
      releaseJumpHold();
    };
    const handleVisibility = () => {
      if (document.hidden) {
        releaseStick();
        releaseJumpHold();
      }
    };

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', handleWindowPointerEnd, { passive: true });
    window.addEventListener('pointercancel', handleWindowPointerEnd, { passive: true });
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseStick();
      releaseJumpHold();
    };
  }, [updateStickVector, releaseStick]);

  const activeSeason = normalizeSeasonId(season);
  const spell = MAGIC_SPELLS[selectedSpellIdx] || MAGIC_SPELLS[0];
  const activeVariant = getSeasonalSpellVariant(spell.id, activeSeason);
  const spellUnlocked = currentChapter >= spell.unlockChapter;
  const hasEnoughMana = spellUnlocked && mana >= spell.cost;

  const btnSizeClass =
    isCompactPhone || isLandscapePhone || isPortraitPhone
      ? 'w-11 h-11 text-lg'
      : isPhone
      ? 'w-11 h-11 text-xl'
      : 'w-12 h-12 sm:w-13 sm:h-13 text-xl';

  const dashSizeClass =
    isCompactPhone || isLandscapePhone || isPortraitPhone
      ? 'w-[50px] h-[50px] text-xl'
      : isPhone
      ? 'w-[54px] h-[54px] text-2xl'
      : 'w-15 h-15 sm:w-16 sm:h-16 text-2xl';

  return (
    <div className="fixed inset-0 pointer-events-none select-none z-20 overflow-hidden">
      {/* Low-Profile Architectural Analog Stick — strictly inside safe-area bounds */}
      <div
        onPointerDown={handleJoystickPointerDown}
        className={`absolute pointer-events-auto touch-none ${
          isLandscapePhone
            ? 'left-[max(0.5rem,env(safe-area-inset-left,0px))] bottom-[max(0.45rem,env(safe-area-inset-bottom,0px))]'
            : isPhone
            ? 'left-[max(0.5rem,env(safe-area-inset-left,0px))] bottom-[max(0.65rem,env(safe-area-inset-bottom,0px))]'
            : 'left-[max(1.25rem,env(safe-area-inset-left,0px))] bottom-[max(1.25rem,env(safe-area-inset-bottom,0px))]'
        }`}
      >
        <div
          ref={joystickBaseRef}
          style={{ width: baseSize, height: baseSize }}
          className="relative rounded-full flex items-center justify-center cursor-pointer touch-none shadow-[0_10px_28px_rgba(6,8,16,0.55)] bg-[#101320]/62 border border-[#e6c36e]/35 ring-1 ring-white/10 transition-colors"
        >
          {/* Precision reticle crosshairs */}
          <span className="pointer-events-none absolute top-1.5 text-[7px] text-[#e6c36e]/65 font-bold">▲</span>
          <span className="pointer-events-none absolute bottom-1.5 text-[7px] text-[#e6c36e]/65 font-bold">▼</span>
          <span className="pointer-events-none absolute left-1.5 text-[7px] text-[#e6c36e]/65 font-bold">◀</span>
          <span className="pointer-events-none absolute right-1.5 text-[7px] text-[#e6c36e]/65 font-bold">▶</span>

          {/* Tactile Thumb Knob */}
          <div
            ref={knobRef}
            style={{
              width: knobSize,
              height: knobSize,
              transform: 'translate3d(0px, 0px, 0)',
              willChange: 'transform',
            }}
            className="pointer-events-none rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_4px_12px_rgba(0,0,0,0.45)] flex items-center justify-center bg-linear-to-b from-[#2c3148] to-[#191c2b] border border-[#e6c36e]/60"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-[#e6c36e]/75" />
          </div>
        </div>
        {onToggleTouchSmoothing && (
          <button
            type="button"
            {...multiTouchTap(() => {
              triggerHaptic();
              onToggleTouchSmoothing();
            })}
            aria-label="Toggle joystick motion smoothing and momentum damping"
            aria-pressed={touchSmoothing}
            title={
              touchSmoothing
                ? 'Motion Smoothing & Damping: ON (tap for raw instant stick)'
                : 'Motion Smoothing & Damping: OFF (tap for smooth jitter-free steering)'
            }
            className={`absolute -top-6 left-0 z-10 pointer-events-auto touch-none px-1.5 py-0.5 rounded-lg border text-[9px] font-bold tracking-tight flex items-center gap-1 shadow-md transition-colors cursor-pointer whitespace-nowrap ${
              touchSmoothing
                ? 'bg-[#171b2e]/85 border-[#e6c36e]/75 text-[#f7dca0]'
                : 'bg-[#101320]/75 border-white/20 text-[#9aa3b8]'
            }`}
          >
            <span className="pointer-events-none leading-none">{touchSmoothing ? '〰️' : '⚡'}</span>
            {!isCompactPhone && (
              <span className="pointer-events-none leading-none">{touchSmoothing ? 'Smooth' : 'Raw'}</span>
            )}
          </button>
        )}
      </div>

      {/* Tactical Action Cluster — strictly inside safe-area bounds */}
      <div
        className={`absolute pointer-events-auto flex flex-col items-end ${
          isPortraitPhone
            ? 'right-[max(0.5rem,env(safe-area-inset-right,0px))] bottom-[max(0.65rem,env(safe-area-inset-bottom,0px))] gap-1.5 max-w-[calc(100vw-6.5rem)]'
            : isLandscapePhone
            ? 'right-[max(0.6rem,env(safe-area-inset-right,0px))] bottom-[max(0.45rem,env(safe-area-inset-bottom,0px))] gap-1.5 max-w-[60vw]'
            : isPhone
            ? 'right-[max(0.6rem,env(safe-area-inset-right,0px))] bottom-[max(0.65rem,env(safe-area-inset-bottom,0px))] gap-2 max-w-[60vw]'
            : 'right-[max(1.25rem,env(safe-area-inset-right,0px))] bottom-[max(1.25rem,env(safe-area-inset-bottom,0px))] gap-2.5 max-w-[44vw]'
        }`}
      >
        {spellDrawerOpen && (
          <div className="storybook-panel rounded-xl p-2 flex flex-col gap-1.5 shadow-2xl touch-none max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-9rem)] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between gap-2 px-0.5 text-[10px] font-bold text-[var(--fg)]">
              <span className="truncate font-mono-num">
                {activeVariant ? activeVariant.variantName : spell.name} · {spell.cost} MP
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  {...multiTouchTap(() => {
                    triggerHaptic();
                    setSpellDrawerPinned((p) => !p);
                  })}
                  title={spellDrawerPinned ? 'Auto-close after casting' : 'Keep spell tray pinned open'}
                  className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold touch-none cursor-pointer transition-colors ${
                    spellDrawerPinned
                      ? 'bg-[#d9b35f] text-[#14110a]'
                      : 'storybook-well text-[var(--fg)]'
                  }`}
                >
                  {spellDrawerPinned ? 'Pinned' : 'Pin'}
                </button>
                <button
                  type="button"
                  {...multiTouchTap(() => {
                    triggerHaptic();
                    setSpellDrawerOpen(false);
                  })}
                  aria-label="Close spell tray"
                  className="w-5 h-5 rounded-md storybook-well text-[10px] font-bold flex items-center justify-center touch-none cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className={`grid gap-1 ${isLandscapePhone ? 'grid-cols-6' : 'grid-cols-4 gap-1.5'}`}>
              {MAGIC_SPELLS.map((s, idx) => {
                const locked = currentChapter < s.unlockChapter;
                const selected = idx === selectedSpellIdx;
                const affordable = mana >= s.cost;
                const sVariant = getSeasonalSpellVariant(s.id, activeSeason);
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={locked}
                    {...multiTouchTap(
                      () => {
                        triggerHaptic();
                        onCastSpell(idx);
                        if (!spellDrawerPinned) {
                          setSpellDrawerOpen(false);
                        }
                      },
                      { disabled: locked }
                    )}
                    title={
                      sVariant
                        ? `${sVariant.variantName} (${s.cost} MP) — ${sVariant.bonusSummary}`
                        : `${s.name} (${s.cost} MP)`
                    }
                    className={`relative w-11 h-11 rounded-lg flex flex-col items-center justify-center text-base touch-none transition-transform active:scale-90 cursor-pointer border ${
                      locked
                        ? 'opacity-30 grayscale cursor-not-allowed border-transparent'
                        : selected
                        ? 'bg-[#d9b35f]/25 border-[#e6c36e] text-[var(--fg)]'
                        : affordable
                        ? 'storybook-card hover:border-[#e6c36e]/60 text-[var(--fg)]'
                        : 'opacity-50 storybook-well border-transparent'
                    }`}
                  >
                    {!locked && sVariant && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 rounded-xs"
                        style={{ backgroundColor: sVariant.ringColor }}
                      />
                    )}
                    <span className="pointer-events-none leading-none">{s.icon}</span>
                    <span className="pointer-events-none text-[8px] font-mono-num font-bold leading-none mt-0.5">
                      {s.cost}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Contextual Row */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          {nearNpc && (
            <button
              type="button"
              {...multiTouchTap(() => {
                triggerHaptic();
                onTalk();
              })}
              className={`${btnSizeClass} touch-none rounded-full bg-linear-to-b from-[#efd17e] to-[#c4973e] border border-[#fff3ce]/75 text-[#14110a] font-bold flex flex-col items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-90 transition-transform cursor-pointer shrink-0`}
              title="Talk"
            >
              <span className="pointer-events-none leading-none">💬</span>
              {activeNpcName && !isCompactPhone && (
                <span className="pointer-events-none text-[8px] font-extrabold tracking-tight leading-none max-w-[42px] truncate mt-0.5">
                  {activeNpcName}
                </span>
              )}
            </button>
          )}

          {nearbyTownAction && onTownInteract && (!nearNpc || nearbyTownAction.kind === 'stand_up') && (
            <button
              type="button"
              {...multiTouchTap(() => {
                triggerHaptic();
                onTownInteract();
              })}
              className={`${btnSizeClass} touch-none rounded-full bg-linear-to-b from-[#d96993] to-[#b03c68] border border-white/40 text-white font-bold flex flex-col items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-90 transition-transform cursor-pointer shrink-0`}
              title={nearbyTownAction.label}
            >
              <span className="pointer-events-none leading-none">{nearbyTownAction.icon}</span>
              {!isCompactPhone && (
                <span className="pointer-events-none text-[8px] font-bold tracking-tight leading-none max-w-[42px] truncate mt-0.5">
                  {nearbyTownAction.shortLabel || (nearbyTownAction.kind === 'board' ? 'Board' : nearbyTownAction.kind === 'market' ? 'Market' : 'Use')}
                </span>
              )}
            </button>
          )}

          {canFish && (
            <button
              type="button"
              {...multiTouchTap(() => {
                triggerHaptic();
                onFish();
              })}
              className={`${btnSizeClass} touch-none rounded-full bg-linear-to-b from-[#5eb9e6] to-[#2e7fa8] border border-white/40 text-white font-bold flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-90 transition-transform cursor-pointer shrink-0`}
              title="Fish"
            >
              <span className="pointer-events-none">🎣</span>
            </button>
          )}

          {nearbyPortal && onUsePortal && (
            <button
              type="button"
              {...multiTouchTap(() => {
                triggerHaptic();
                onUsePortal();
              })}
              className={`${btnSizeClass} touch-none rounded-full ${
                nearbyPortal.locked
                  ? 'bg-[#363348] border-white/25'
                  : 'bg-linear-to-b from-[#8b63e6] to-[#5e38b8] border-white/45'
              } border text-white font-bold flex flex-col items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-90 transition-transform cursor-pointer shrink-0`}
              title={nearbyPortal.label}
            >
              <span className="pointer-events-none leading-none">{nearbyPortal.icon}</span>
              <span className="pointer-events-none text-[8px] font-bold leading-none max-w-[42px] truncate mt-0.5">
                Enter
              </span>
            </button>
          )}

          {(isFlying || isDiving) && onDescendHoldChange && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                descendPointerIdRef.current = e.pointerId;
                triggerHaptic();
                onDescendHoldChangeRef.current?.(true);
              }}
              onPointerUp={(e) => {
                if (descendPointerIdRef.current === e.pointerId) {
                  descendPointerIdRef.current = null;
                  onDescendHoldChangeRef.current?.(false);
                }
              }}
              onPointerCancel={(e) => {
                if (descendPointerIdRef.current === e.pointerId) {
                  descendPointerIdRef.current = null;
                  onDescendHoldChangeRef.current?.(false);
                }
              }}
              className={`${btnSizeClass} touch-none rounded-full bg-linear-to-b from-[#5d77c9] to-[#394f99] border border-white/40 text-white font-bold flex flex-col items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-90 transition-transform cursor-pointer shrink-0`}
              title={isDiving ? 'Hold to Dive Deeper' : 'Hold to Descend'}
            >
              <span className="pointer-events-none leading-none">▾</span>
              {!isCompactPhone && (
                <span className="pointer-events-none text-[8px] font-bold leading-none mt-0.5">
                  Down
                </span>
              )}
            </button>
          )}

          {(canSail || isSailing) && onSail && !nearbyPortal && !isSky && !isDiving && (
            <button
              type="button"
              {...multiTouchTap(() => {
                triggerHaptic();
                onSail();
              })}
              className={`${btnSizeClass} touch-none rounded-full border border-white/40 text-white font-bold flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-90 transition-transform cursor-pointer shrink-0 ${
                isSailing
                  ? 'bg-linear-to-b from-[#b56f32] to-[#7c4318]'
                  : 'bg-linear-to-b from-[#2f6fa3] to-[#1a4369]'
              }`}
              title={isSailing ? 'Dock Puddle II' : 'Board Puddle II & Sail'}
            >
              <span className="pointer-events-none">{isSailing ? '⚓' : '⛵'}</span>
            </button>
          )}

          {canDive && !nearbyPortal && !isSailing && (
            <button
              type="button"
              {...multiTouchTap(() => {
                triggerHaptic();
                onDive();
              })}
              className={`${btnSizeClass} touch-none rounded-full bg-linear-to-b from-[#4ac2b4] to-[#288c81] border border-white/40 text-white font-bold flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-90 transition-transform cursor-pointer shrink-0`}
              title={isDiving ? 'Surface' : isSky ? 'Land' : 'Dive'}
            >
              <span className="pointer-events-none">{isDiving ? '🌊' : isSky ? '☁️' : '🤿'}</span>
            </button>
          )}

          {canFlightTravel && onFlightAction && (
            <div className="relative shrink-0">
              {flightMenuOpen && !isSky && (
                <div className="absolute right-0 bottom-full mb-2 w-44 storybook-panel rounded-xl p-1.5 shadow-2xl z-50 flex flex-col gap-1 pointer-events-auto">
                  <button
                    type="button"
                    {...multiTouchTap(() => {
                      triggerHaptic();
                      setFlightMenuOpen(false);
                      onFlightAction(isFlying ? 'land' : 'ground_fly');
                    })}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-[11px] font-bold flex items-center gap-2 bg-[var(--season-card-bg)] border border-[var(--season-card-bd)] text-[var(--fg)] active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="pointer-events-none">{isFlying ? '🌿' : '🪽'}</span>
                    <span className="pointer-events-none">{isFlying ? 'Land' : 'Fly Here'}</span>
                  </button>
                  <button
                    type="button"
                    {...multiTouchTap(() => {
                      triggerHaptic();
                      setFlightMenuOpen(false);
                      onFlightAction('to_sky');
                    })}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-[11px] font-bold flex items-center gap-2 bg-linear-to-b from-[#3f8ed6] to-[#2664a8] border border-[#b5e4ff]/50 text-white active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="pointer-events-none">☁️</span>
                    <span className="pointer-events-none">Sky Kingdoms</span>
                  </button>
                </div>
              )}
              <button
                type="button"
                {...multiTouchTap(() => {
                  triggerHaptic();
                  if (isSky) {
                    setFlightMenuOpen(false);
                    onFlightAction('to_ground');
                  } else {
                    setFlightMenuOpen((v) => !v);
                  }
                })}
                className={`${btnSizeClass} touch-none rounded-full border text-white font-bold flex flex-col items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-90 transition-transform cursor-pointer shrink-0 ${
                  isSky
                    ? 'bg-linear-to-b from-[#4da86f] to-[#2e784b] border-[#c2f2d2]/55'
                    : isFlying || flightMenuOpen
                    ? 'bg-linear-to-b from-[#4796e0] to-[#2763a6] border-[#bce8ff]/65'
                    : 'bg-linear-to-b from-[#5c8bd1] to-[#365c9c] border-white/40'
                }`}
                title={isSky ? 'Return to Ground' : 'Flight Travel: Ground or Sky Kingdoms'}
              >
                <span className="pointer-events-none leading-none">{isSky ? '🌿' : '🪽'}</span>
                {!isCompactPhone && (
                  <span className="pointer-events-none text-[8px] font-bold leading-none mt-0.5">
                    {isSky ? 'Ground' : isFlying ? 'Flying' : 'Fly'}
                  </span>
                )}
              </button>
            </div>
          )}
          {isPhone && isPortraitPhone && (
            <button
              type="button"
              {...multiTouchTap(() => {
                triggerHaptic();
                setSpellDrawerOpen((v) => !v);
              })}
              title={spellDrawerOpen ? 'Close spell tray' : 'Choose Spell'}
              className={`w-11 h-11 touch-none rounded-full border shadow-lg flex items-center justify-center text-sm font-bold transition-transform active:scale-90 cursor-pointer shrink-0 ${
                spellDrawerOpen
                  ? 'bg-[#d9b35f] border-[#fff3ce] text-[#14110a]'
                  : 'bg-[#121421]/82 border-white/25 text-white'
              }`}
            >
              <span className="pointer-events-none">{spellDrawerOpen ? '✕' : '✨'}</span>
            </button>
          )}
        </div>

        {/* Primary Action Row */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {isPhone && !isPortraitPhone && (
            <button
              type="button"
              {...multiTouchTap(() => {
                triggerHaptic();
                setSpellDrawerOpen((v) => !v);
              })}
              title={spellDrawerOpen ? 'Close spell tray' : 'Choose Spell'}
              className={`w-11 h-11 touch-none rounded-full border shadow-lg flex items-center justify-center text-sm font-bold transition-transform active:scale-90 cursor-pointer shrink-0 ${
                spellDrawerOpen
                  ? 'bg-[#d9b35f] border-[#fff3ce] text-[#14110a]'
                  : 'bg-[#121421]/82 border-white/25 text-white'
              }`}
            >
              <span className="pointer-events-none">{spellDrawerOpen ? '✕' : '✨'}</span>
            </button>
          )}

          <div className="relative shrink-0">
            <button
              type="button"
              disabled={!hasEnoughMana}
              {...multiTouchTap(
                () => {
                  triggerHaptic();
                  onCastSpell(selectedSpellIdx);
                },
                { disabled: !hasEnoughMana }
              )}
              style={
                hasEnoughMana && activeVariant
                  ? {
                      boxShadow: `0 4px 16px ${activeVariant.ringColor}77`,
                      borderColor: activeVariant.ringColor,
                    }
                  : undefined
              }
              className={`${btnSizeClass} touch-none rounded-full border border-white/35 shadow-[0_8px_20px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center transition-transform cursor-pointer ${
                hasEnoughMana
                  ? 'bg-linear-to-b from-[#6e52c4] to-[#4c3399] text-white active:scale-90'
                  : 'bg-[#1c1e2e]/75 opacity-55 text-white/60 cursor-not-allowed'
              }`}
              title={
                activeVariant
                  ? `${activeVariant.variantName} (${spell.cost} MP) — ${activeVariant.bonusSummary}`
                  : `${spell.name} (${spell.cost} MP)`
              }
            >
              <span className="pointer-events-none leading-none">{spell.icon}</span>
              <span className="pointer-events-none text-[8px] font-mono-num font-bold leading-none mt-0.5 opacity-90">
                {spell.cost}
              </span>
            </button>
            {onCycleSpell && (
              <button
                type="button"
                {...multiTouchTap(() => {
                  triggerHaptic();
                  onCycleSpell();
                })}
                className="absolute -top-1 -right-1 w-6 h-6 touch-none rounded-full bg-[#151828]/95 border border-[#e6c36e]/70 text-[#e6c36e] text-[9px] font-bold flex items-center justify-center shadow-md active:scale-90 cursor-pointer"
                title={`Next Spell (${MAGIC_SPELLS.length} total)`}
              >
                <span className="pointer-events-none">↻</span>
              </button>
            )}
          </div>

          <button
            type="button"
            {...multiTouchTap(() => {
              triggerHaptic();
              onDash();
            })}
            className={`${btnSizeClass} touch-none rounded-full bg-linear-to-b from-[#d95b7a] to-[#a63452] border border-white/35 text-white font-bold flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-90 transition-transform cursor-pointer shrink-0`}
            title="Dash"
          >
            <span className="pointer-events-none">⚡</span>
          </button>

          {onJump && (() => {
            const jumpTap = multiTouchTap(() => {
              triggerHaptic();
              onJump();
            });
            return (
              <button
                type="button"
                onPointerDown={(e) => {
                  jumpPointerIdRef.current = e.pointerId;
                  onJumpHoldChangeRef.current?.(true);
                  jumpTap.onPointerDown(e);
                }}
                onPointerUp={(e) => {
                  if (jumpPointerIdRef.current === e.pointerId) {
                    jumpPointerIdRef.current = null;
                    onJumpHoldChangeRef.current?.(false);
                  }
                }}
                onPointerCancel={(e) => {
                  if (jumpPointerIdRef.current === e.pointerId) {
                    jumpPointerIdRef.current = null;
                    onJumpHoldChangeRef.current?.(false);
                  }
                }}
                onClick={jumpTap.onClick}
                className={`${dashSizeClass} touch-none rounded-full bg-linear-to-b from-[#4da86f] to-[#2e784b] border border-[#c2f2d2]/55 text-white font-bold flex items-center justify-center shadow-[0_10px_24px_rgba(0,0,0,0.5)] active:scale-90 transition-transform cursor-pointer shrink-0`}
                title={
                  isDiving
                    ? 'Hold to Swim Up'
                    : isSwimming
                    ? 'Dolphin Leap'
                    : isFlying || isSky
                    ? 'Hold to Fly / Climb'
                    : 'Jump / Hold to Glide'
                }
              >
                <span className="pointer-events-none">{isDiving || isSwimming ? '🐬' : isFlying || isSky ? '🪽' : '▲'}</span>
              </button>
            );
          })()}
        </div>
      </div>
    </div>
  );
});
