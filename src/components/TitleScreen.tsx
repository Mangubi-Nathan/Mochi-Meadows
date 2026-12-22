import React, { useRef, useEffect, useState } from 'react';
import { drawMochi } from '../game/characterRenderer';
import { PlayerLook } from '../game/engine';
import { csStage, csLitTree, csFloatingNotes } from '../game/cutscenes';
import { audio } from '../game/audio';
import { SeasonId, WeatherConfig } from '../game/constants';
import { SEASON_THEMES, WEATHER_UI_THEMES, normalizeSeasonId } from '../game/seasons';
import { useDeviceProfile } from '../game/useDeviceProfile';
import { PWAInstallButton } from './PWAInstallButton';

export interface SaveSlotSummary {
  slot: number;
  hasSave: boolean;
  name?: string;
  chapter?: number;
  coins?: number;
}

interface TitleScreenProps {
  hasSavedGame: boolean;
  playerLook: PlayerLook;
  currentSlot: number;
  slotSummaries: SaveSlotSummary[];
  season: SeasonId;
  weather: WeatherConfig;
  onSelectSlot: (slot: number) => void;
  onDeleteSlot: (slot: number) => void;
  onContinue: () => void;
  onNewGame: (preserveEmptySlotLook?: boolean) => void;
  onCustomize: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
  onOpenGazette: () => void;
  onCarryOverMM1: (mm1SaveCode?: string) => void;
  is3DBackdrop?: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedGame,
  playerLook,
  currentSlot,
  slotSummaries,
  season,
  weather,
  onSelectSlot,
  onDeleteSlot,
  onContinue,
  onNewGame,
  onCustomize,
  onOpenSettings,
  onOpenCredits,
  onOpenGazette,
  onCarryOverMM1,
  is3DBackdrop = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showCarryOverModal, setShowCarryOverModal] = useState(false);
  const [mm1CodeInput, setMm1CodeInput] = useState('');
  const [pendingSlotConfirm, setPendingSlotConfirm] = useState<'new' | 'clear' | null>(null);
  const device = useDeviceProfile();
  const deviceRef = useRef(device);
  deviceRef.current = device;
  const seasonRef = useRef(season);
  seasonRef.current = season;
  const weatherRef = useRef(weather);
  weatherRef.current = weather;

  useEffect(() => {
    if (is3DBackdrop) return;
    let animId: number;
    let t = 0;
    const sizeRef = { w: window.innerWidth || 800, h: window.innerHeight || 600, dpr: 1 };

    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const vw = Math.max(1, window.visualViewport?.width ?? window.innerWidth);
      const vh = Math.max(1, window.visualViewport?.height ?? window.innerHeight);
      const maxDpr = deviceRef.current.isPhone ? 1.25 : 1.5;
      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      sizeRef.w = vw;
      sizeRef.h = vh;
      sizeRef.dpr = dpr;
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    handleResize();

    const pipLook: PlayerLook = {
      sp: 'bunny',
      col: '#ffffff',
      c2: '',
      ac: '#ff7aa8',
      hat: 'leaf',
      eyes: 0,
      mouth: 0,
      pat: 0,
      out: 0,
      face: 0,
      aura: 0,
      name: 'Pip',
    };
    const gloomLook: PlayerLook = {
      sp: 'axolotl',
      col: '#b8c4d8',
      c2: '#5f6d85',
      ac: '#ffd23f',
      hat: 'ribbon',
      eyes: 2,
      mouth: 0,
      pat: 6,
      out: 0,
      face: 0,
      aura: 1,
      name: 'Gloom',
    };
    const owlLook: PlayerLook = {
      sp: 'owl',
      col: '#8c765f',
      c2: '#e5d9c5',
      ac: '#ffb347',
      hat: 'beret',
      eyes: 1,
      mouth: 0,
      pat: 4,
      out: 1,
      face: 0,
      aura: 2,
      name: 'Professor Hoot',
    };

    let lastFrameMs = 0;
    let cachedVig: { w: number; h: number; grad: CanvasGradient } | null = null;

    const render = (now: number) => {
      if (document.hidden) {
        animId = requestAnimationFrame(render);
        return;
      }
      const { isLandscapePhone, isPhone, isTablet, isShortHeight } = deviceRef.current;
      const isSplitCanvas = isLandscapePhone || (isTablet && isShortHeight) || sizeRef.w >= 768;
      const minDelta = isPhone ? 32 : 16;
      if (now - lastFrameMs < minDelta) {
        animId = requestAnimationFrame(render);
        return;
      }
      const dtScale = lastFrameMs ? Math.min(2.5, (now - lastFrameMs) / 16.67) : 1;
      lastFrameMs = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = sizeRef.w;
          const H = sizeRef.h;
          const dpr = sizeRef.dpr;
          const u = Math.min(W, H);
          t += 0.02 * dtScale;

          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const activeSeason = normalizeSeasonId(seasonRef.current);
          const activeWeather = weatherRef.current;
          const cycle = Math.floor(t / 8) % 4;
          csStage(ctx, W, H, t, cycle, activeSeason);

          // Stage characters toward center-right so left command rail remains clean
          const treeX = isSplitCanvas ? W * 0.82 : W * 0.78;
          const treeY = isSplitCanvas ? H * 0.73 : H * 0.72;
          const treeScale = Math.max(0.58, u / 780);
          csLitTree(ctx, treeX, treeY, treeScale, 0, activeSeason);

          const charScaleBase = isSplitCanvas ? Math.max(2.7, u * 0.0085) : Math.max(3.1, u * 0.0088);
          const heroScale = isSplitCanvas ? Math.max(3.6, u * 0.0115) : Math.max(3.8, u * 0.0118);

          const xs = isSplitCanvas
            ? [W * 0.48, W * 0.59, W * 0.69, W * 0.86]
            : [W * 0.18, W * 0.38, W * 0.56, W * 0.78];
          const baseY = isSplitCanvas ? H * 0.85 : H * 0.86;

          drawMochi(ctx, xs[0], baseY - H * 0.02, charScaleBase * 0.94, Math.sin(t * 2) * 1.5, 1, t % 4 < 0.12, pipLook, false, t);
          drawMochi(ctx, xs[1], baseY - H * 0.01, charScaleBase, Math.sin(t * 2.8) * 1.8, 1, t % 3.5 < 0.12, gloomLook, false, t);
          drawMochi(ctx, xs[2], baseY + H * 0.01, heroScale, Math.sin(t * 2.5) * 2, 1, t % 3 < 0.12, playerLook, false, t);
          drawMochi(ctx, xs[3], baseY - H * 0.03, charScaleBase, Math.sin(t * 2.2) * 1.5, -1, t % 5 < 0.12, owlLook, false, t);

          const seasonNoteColor =
            activeSeason === 'winter'
              ? '#d8eeff'
              : activeSeason === 'autumn'
              ? '#ffd685'
              : activeSeason === 'summer'
              ? '#fff185'
              : '#ffe27a';
          const noteCount = isPhone ? 8 : 16;
          csFloatingNotes(ctx, W, H, t, noteCount, seasonNoteColor, '♪', isPhone ? 13 : 17);

          const seasonalParticleCount = isPhone ? 8 : 16;
          const particlePalette = SEASON_THEMES[activeSeason].world.moteColors;
          ctx.save();
          for (let i = 0; i < seasonalParticleCount; i++) {
            const prog = ((t * 0.12 + i * 0.137) % 1 + 1) % 1;
            const px =
              ((i * 0.173 + (activeSeason === 'winter' ? Math.sin(t * 0.9 + i) * 0.02 : Math.sin(t * 0.7 + i) * 0.035)) % 1) * W;
            const py = activeSeason === 'summer' ? H * (0.9 - prog * 0.85) : H * (prog * 0.96);
            ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.72;
            ctx.fillStyle = particlePalette[i % particlePalette.length];
            ctx.beginPath();
            if (activeSeason === 'autumn' || activeSeason === 'spring') {
              ctx.ellipse(px, py, 3.8, 2.2, t * 1.5 + i, 0, Math.PI * 2);
            } else {
              ctx.arc(px, py, activeSeason === 'winter' ? 2.4 : 2.8, 0, Math.PI * 2);
            }
            ctx.fill();
          }
          ctx.restore();

          if (activeWeather) {
            ctx.save();
            ctx.fillStyle = activeWeather.tintColor;
            ctx.fillRect(0, 0, W, H);
            if (activeWeather.particleType === 'rain') {
              ctx.strokeStyle = 'rgba(185, 222, 255, 0.5)';
              ctx.lineWidth = 1.3;
              const dropCount = isPhone ? 22 : 44;
              ctx.beginPath();
              for (let i = 0; i < dropCount; i++) {
                const prog = ((t * 1.6 + i * 0.19) % 1 + 1) % 1;
                const rx = ((i * 97.3 - prog * 90) % (W + 80) + (W + 80)) % (W + 80) - 40;
                const ry = prog * (H + 40) - 20;
                ctx.moveTo(rx, ry);
                ctx.lineTo(rx - 4, ry + 13);
              }
              ctx.stroke();
            } else if (activeWeather.particleType === 'snow') {
              ctx.fillStyle = 'rgba(245, 252, 255, 0.85)';
              const flakeCount = isPhone ? 18 : 36;
              for (let i = 0; i < flakeCount; i++) {
                const prog = ((t * 0.18 + i * 0.17) % 1 + 1) % 1;
                const sx = ((i * 0.131 + Math.sin(t * 1.2 + i) * 0.025) % 1) * W;
                const sy = prog * H;
                ctx.beginPath();
                ctx.arc(sx, sy, 1.5 + (i % 3) * 0.75, 0, Math.PI * 2);
                ctx.fill();
              }
            } else if (activeWeather.particleType === 'stardust') {
              const starCount = isPhone ? 14 : 28;
              for (let i = 0; i < starCount; i++) {
                const prog = ((t * 0.14 + i * 0.23) % 1 + 1) % 1;
                const sx = ((i * 0.193 + Math.cos(t * 0.9 + i) * 0.03) % 1) * W;
                const sy = prog * H;
                ctx.globalAlpha = 0.4 + 0.55 * Math.abs(Math.sin(t * 2.5 + i));
                ctx.fillStyle = i % 2 === 0 ? '#ffe89a' : '#d8b4ff';
                ctx.beginPath();
                ctx.arc(sx, sy, 2 + (i % 2), 0, Math.PI * 2);
                ctx.fill();
              }
            } else if (activeWeather.particleType === 'aurora') {
              const bands = ['#64f5c1', '#b48cff'];
              bands.forEach((col, bi) => {
                ctx.fillStyle = col;
                ctx.globalAlpha = 0.09 + 0.04 * Math.sin(t + bi);
                ctx.beginPath();
                const by = H * (0.14 + bi * 0.09);
                ctx.moveTo(0, by);
                for (let x = 0; x <= W + 60; x += 60) {
                  ctx.lineTo(x, by + Math.sin(x * 0.008 + t * 0.9 + bi) * 22);
                }
                for (let x = W + 60; x >= 0; x -= 60) {
                  ctx.lineTo(x, by + 44 + Math.cos(x * 0.007 + t * 0.8 + bi) * 16);
                }
                ctx.closePath();
                ctx.fill();
              });
            }
            ctx.restore();
          }

          // Directional editorial scrim so left-rail typography reads effortlessly
          if (!cachedVig || cachedVig.w !== W || cachedVig.h !== H) {
            const vig = isSplitCanvas
              ? ctx.createLinearGradient(0, 0, W * 0.65, 0)
              : ctx.createRadialGradient(W * 0.5, H * 0.42, u * 0.2, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
            if (isSplitCanvas) {
              vig.addColorStop(0, 'rgba(10, 11, 20, 0.72)');
              vig.addColorStop(0.55, 'rgba(10, 11, 20, 0.34)');
              vig.addColorStop(1, 'rgba(10, 11, 20, 0.0)');
            } else {
              vig.addColorStop(0, 'rgba(10, 11, 20, 0.14)');
              vig.addColorStop(1, 'rgba(10, 11, 20, 0.58)');
            }
            cachedVig = { w: W, h: H, grad: vig };
          }
          ctx.fillStyle = cachedVig.grad;
          ctx.fillRect(0, 0, W, H);
        }
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, [playerLook, is3DBackdrop]);

  const isLandscapePhone = device.isLandscapePhone;
  const isSplitLayout = isLandscapePhone || (device.isTablet && device.isShortHeight);
  const activeTheme = SEASON_THEMES[normalizeSeasonId(season)];
  const weatherMood = WEATHER_UI_THEMES[weather.id];
  const activeSlotInfo = slotSummaries.find((s) => s.slot === currentSlot);

  return (
    <div className="fixed inset-0 w-full h-[var(--vvh,100dvh)] z-20 pointer-events-auto overflow-y-auto overscroll-contain pt-safe pb-safe pl-safe pr-safe">
      {is3DBackdrop ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-10 pointer-events-none"
          style={{
            background: isSplitLayout
              ? 'linear-gradient(90deg, rgba(10, 11, 20, 0.74) 0%, rgba(10, 11, 20, 0.35) 52%, rgba(10, 11, 20, 0.08) 100%)'
              : device.isPortraitPhone
              ? 'linear-gradient(180deg, rgba(10, 11, 20, 0.62) 0%, rgba(10, 11, 20, 0.25) 45%, rgba(10, 11, 20, 0.76) 100%)'
              : 'linear-gradient(90deg, rgba(10, 11, 20, 0.74) 0%, rgba(10, 11, 20, 0.36) 46%, rgba(10, 11, 20, 0.05) 100%)',
          }}
        />
      ) : (
        <canvas ref={canvasRef} className="fixed inset-0 w-full h-full block -z-10" />
      )}

      {/* Asymmetrical Editorial Left Rail on Desktop/Tablet, Clean Balanced Stack on Portrait Phones */}
      <div
        className={`min-h-full w-full flex ${
          isSplitLayout
            ? 'flex-row items-center justify-between px-4 sm:px-8 py-2 gap-4'
            : device.isPortraitPhone
            ? 'flex-col items-center justify-between px-4 py-4 gap-3'
            : 'flex-col items-center md:items-start justify-between md:justify-center px-4 sm:px-8 md:px-12 lg:px-16 py-5 sm:py-8 gap-4 md:gap-6'
        }`}
      >
        {/* AAA Monumental Title Masthead */}
        <div
          className={`text-[#f9f6ee] select-none animate-in fade-in slide-in-from-left-4 duration-700 shrink-0 ${
            isSplitLayout
              ? 'text-left max-w-[46%]'
              : 'text-center md:text-left max-w-xl w-full md:w-auto'
          }`}
        >
          {/* Brass Eyebrow Rule */}
          <div
            className={`inline-flex items-center gap-2.5 text-[10px] sm:text-[11px] font-bold tracking-[0.26em] uppercase text-[#e6c36e] mb-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)] ${
              isSplitLayout ? '' : 'justify-center md:justify-start'
            }`}
          >
            <span className="h-[1px] w-7 bg-linear-to-r from-[#e6c36e] to-transparent" />
            <span>The Dawn Duet</span>
            <span className="h-[1px] w-7 bg-linear-to-l from-[#e6c36e] to-transparent md:hidden" />
          </div>

          <h1
            className={`font-display font-extrabold tracking-wide text-transparent bg-clip-text bg-linear-to-b from-[#fffef8] via-[#f5ebd2] to-[#d9b36c] drop-shadow-[0_8px_24px_rgba(6,5,14,0.88)] leading-[1.04] ${
              isSplitLayout
                ? 'text-3xl sm:text-4xl'
                : 'text-[2.15rem] xs:text-5xl sm:text-6xl'
            }`}
          >
            Mochi Meadows 2
          </h1>

          <p
            className={`font-serif-poetic italic font-semibold mt-1.5 text-[#f2e8cf]/90 drop-shadow-[0_2px_10px_rgba(6,5,14,0.9)] tracking-wide ${
              isSplitLayout ? 'text-xs' : 'text-xs sm:text-sm md:text-base'
            }`}
          >
            “Every dream ends. Every song doesn’t.”
          </p>

          {/* Subtle Unboxed World Status Line */}
          <div
            className={`mt-2.5 flex items-center gap-2 text-[11px] font-semibold text-[#efe7d6]/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
              isSplitLayout ? '' : 'justify-center md:justify-start'
            }`}
            title={`${activeTheme.subtitle} · ${weather.name} (${weatherMood.moodLabel})`}
          >
            <span>{activeTheme.icon} {activeTheme.name}</span>
            <span className="text-[#e6c36e]/60" aria-hidden="true">·</span>
            <span>{weather.icon} {weather.name}</span>
            {hasSavedGame && activeSlotInfo && (
              <>
                <span className="text-[#e6c36e]/60 hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline font-mono-num text-[#e6c36e]">
                  Ch.{activeSlotInfo.chapter ?? 1}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Sleek AAA Command Stack */}
        <div
          className={`flex flex-col w-full animate-in fade-in slide-in-from-bottom-4 duration-700 select-none shrink-0 ${
            isSplitLayout
              ? 'w-[50%] max-w-[348px] max-h-full overflow-y-auto gap-2 py-1 pr-1'
              : 'max-w-[356px] sm:max-w-[376px] gap-2.5'
          }`}
        >
          {/* Architectural Save Slot Tabs */}
          <div className="w-full storybook-panel rounded-xl p-1.5 flex flex-col gap-1.5">
            <div className="grid grid-cols-3 gap-1">
              {[1, 2, 3].map((slotNum) => {
                const info = slotSummaries.find((s) => s.slot === slotNum);
                const isSelected = currentSlot === slotNum;
                return (
                  <button
                    key={slotNum}
                    onClick={() => {
                      audio.noteSpeech?.(75 + slotNum * 2);
                      setPendingSlotConfirm(null);
                      onSelectSlot(slotNum);
                    }}
                    className={`py-1.5 px-2 rounded-lg text-left transition-all cursor-pointer min-w-0 border ${
                      isSelected
                        ? 'bg-[#e6c36e]/18 border-[#e6c36e]/65 text-[var(--fg)] shadow-xs'
                        : 'border-transparent text-[var(--fg)]/75 hover:bg-white/10 hover:text-[var(--fg)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider">Slot {slotNum}</span>
                      {info?.hasSave && (
                        <span className="text-[9.5px] font-mono-num font-bold text-[#c89b3c] dark:text-[#e6c36e]">
                          C{info.chapter ?? 1}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-medium opacity-75 truncate mt-0.5">
                      {info?.hasSave ? info.name || 'Mochi' : 'Empty'}
                    </div>
                  </button>
                );
              })}
            </div>

            {hasSavedGame && activeSlotInfo && (
              <div className="flex items-center justify-between gap-2 px-1.5 pt-1 border-t border-[var(--bd)]/55 text-[10.5px] font-semibold text-[var(--fg)]/80">
                <span className="truncate font-mono-num">
                  {activeSlotInfo.name || 'Mochi'} · Chapter {activeSlotInfo.chapter ?? 1} · {activeSlotInfo.coins ?? 0} Coins
                </span>
                <button
                  onClick={() => {
                    audio.noteSpeech?.(68);
                    setPendingSlotConfirm((prev) => (prev === 'clear' ? null : 'clear'));
                  }}
                  className="text-[10px] font-bold text-[#c84664] dark:text-[#ff8da3] hover:underline cursor-pointer shrink-0 uppercase tracking-wider"
                  title={`Erase save data in Slot ${currentSlot}`}
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {/* Inline Confirmation Banner */}
          {pendingSlotConfirm && (
            <div className="w-full storybook-panel border-[#d64565]! rounded-xl p-2.5 flex flex-col gap-2 text-center animate-in fade-in duration-150">
              <div className="text-[11px] font-semibold text-[var(--fg)] leading-snug">
                {pendingSlotConfirm === 'clear'
                  ? `Erase all saved progress in Slot ${currentSlot}? This cannot be undone.`
                  : `Overwrite Slot ${currentSlot} and begin a brand-new journey?`}
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => {
                    const action = pendingSlotConfirm;
                    setPendingSlotConfirm(null);
                    if (action === 'clear') {
                      audio.noteSpeech?.(62);
                      onDeleteSlot(currentSlot);
                    } else {
                      audio.chime();
                      onNewGame(false);
                    }
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#c83e5b] hover:bg-[#dc4867] text-white text-[11px] font-bold cursor-pointer transition-colors"
                >
                  {pendingSlotConfirm === 'clear' ? 'Confirm Erase' : 'Overwrite & Begin'}
                </button>
                <button
                  onClick={() => setPendingSlotConfirm(null)}
                  className="px-3 py-1.5 rounded-lg storybook-well text-[11px] font-bold text-[var(--fg)] cursor-pointer hover:opacity-80"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Primary Play Action */}
          {hasSavedGame && (
            <button
              onClick={() => {
                audio.chime();
                setPendingSlotConfirm(null);
                onContinue();
              }}
              className={`w-full px-5 bg-linear-to-b from-[#d9b35f] via-[#c4973e] to-[#a37829] hover:brightness-108 text-[#15110a] font-extrabold text-sm sm:text-[15px] tracking-wide rounded-xl border border-[#f5dfa4]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_12px_28px_-8px_rgba(12,10,6,0.72)] transition-all active:scale-[0.98] flex items-center justify-between cursor-pointer ${
                isSplitLayout ? 'py-2' : 'py-2.5 sm:py-3'
              }`}
            >
              <span className="font-display uppercase tracking-wider">Continue Journey</span>
              <span className="text-[11px] font-mono-num opacity-85">SLOT {currentSlot} →</span>
            </button>
          )}

          <button
            onClick={() => {
              if (hasSavedGame) {
                audio.noteSpeech?.(70);
                setPendingSlotConfirm('new');
                return;
              }
              audio.chime();
              onNewGame(true);
            }}
            className={`w-full px-5 font-extrabold text-sm sm:text-[15px] tracking-wide rounded-xl transition-all active:scale-[0.98] flex items-center justify-between cursor-pointer ${
              hasSavedGame
                ? 'storybook-panel text-[var(--fg)] hover:border-[#e6c36e]/70'
                : 'bg-linear-to-b from-[#d9b35f] via-[#c4973e] to-[#a37829] hover:brightness-108 text-[#15110a] border border-[#f5dfa4]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_12px_28px_-8px_rgba(12,10,6,0.72)]'
            } ${isSplitLayout ? 'py-2' : 'py-2.5 sm:py-3'}`}
          >
            <span className="font-display uppercase tracking-wider">
              {hasSavedGame ? 'New Adventure' : 'Begin Dawn Duet'}
            </span>
            <span className="text-[11px] font-mono-num opacity-80">SLOT {currentSlot}</span>
          </button>

          {/* Secondary Utility Actions */}
          <div className="grid grid-cols-2 gap-2 w-full">
            <button
              onClick={() => {
                audio.noteSpeech?.(75);
                onCustomize();
              }}
              className={`px-3 storybook-panel hover:border-[#e6c36e]/65 text-[var(--fg)] font-bold text-xs rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                isSplitLayout ? 'py-1.5' : 'py-2 sm:py-2.5'
              }`}
            >
              <span>Wardrobe</span>
            </button>
            <button
              onClick={() => {
                audio.noteSpeech?.(78);
                setShowCarryOverModal(true);
              }}
              className={`px-3 storybook-panel hover:border-[#e6c36e]/65 text-[var(--fg)] font-bold text-xs rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                isSplitLayout ? 'py-1.5' : 'py-2 sm:py-2.5'
              }`}
            >
              <span>Import MM1</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 w-full">
            <button
              onClick={() => {
                audio.noteSpeech?.(80);
                onOpenGazette();
              }}
              className="py-2 px-2 storybook-panel hover:border-[#e6c36e]/60 text-[var(--fg)]/88 font-semibold text-[11px] rounded-xl transition-all active:scale-[0.98] flex items-center justify-center cursor-pointer whitespace-nowrap"
            >
              Gazette
            </button>
            <button
              onClick={() => {
                audio.noteSpeech?.(82);
                onOpenSettings();
              }}
              className="py-2 px-2 storybook-panel hover:border-[#e6c36e]/60 text-[var(--fg)]/88 font-semibold text-[11px] rounded-xl transition-all active:scale-[0.98] flex items-center justify-center cursor-pointer whitespace-nowrap"
            >
              Settings
            </button>
            <button
              onClick={() => {
                audio.noteSpeech?.(85);
                onOpenCredits();
              }}
              className="py-2 px-2 storybook-panel hover:border-[#e6c36e]/60 text-[var(--fg)]/88 font-semibold text-[11px] rounded-xl transition-all active:scale-[0.98] flex items-center justify-center cursor-pointer whitespace-nowrap"
            >
              Credits
            </button>
          </div>

          <PWAInstallButton variant="title" />
        </div>
      </div>

      {/* Carry Over Modal */}
      {showCarryOverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-modal-safe bg-[#090a12]/84">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto storybook-modal rounded-2xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-[var(--bd)]/60 pb-2.5">
              <h3 className="font-display text-base sm:text-lg font-bold text-[var(--fg)] tracking-wide">
                Mochi Meadows 1 Carry-Over
              </h3>
              <button
                onClick={() => setShowCarryOverModal(false)}
                className="w-8 h-8 rounded-lg storybook-well hover:bg-[var(--ac)] hover:text-white text-xs font-bold flex items-center justify-center cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-[var(--fg)]/85 leading-relaxed font-medium">
              Carry over your original Mochi Meadows character identity and unlock the exclusive{' '}
              <strong>First-Dream Scarf</strong>, <strong>Golden Note</strong>, and 100 bonus Island Coins.
            </p>
            <input
              type="text"
              value={mm1CodeInput}
              onChange={(e) => setMm1CodeInput(e.target.value)}
              placeholder="Paste MM1 Save Code (optional)"
              className="w-full p-2.5 text-xs storybook-well rounded-lg outline-none focus:border-[#e6c36e] font-mono-num"
            />
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => {
                  onCarryOverMM1(mm1CodeInput.trim() || undefined);
                  setShowCarryOverModal(false);
                }}
                className="flex-1 py-2.5 bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#15110a] text-xs font-extrabold rounded-xl shadow-md transition-all hover:brightness-105 active:scale-95 cursor-pointer"
              >
                Import & Begin
              </button>
              <button
                onClick={() => setShowCarryOverModal(false)}
                className="py-2.5 px-4 storybook-well hover:opacity-80 text-xs font-bold rounded-xl cursor-pointer transition-opacity"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
