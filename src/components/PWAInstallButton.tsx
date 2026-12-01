import React, { useEffect, useRef, useState } from 'react';
import { usePWAInstall } from '../game/usePWAInstall';
import { audio } from '../game/audio';
import {
  detectVisitorOS,
  exportAllSavesAsJson,
  getEnvDownloadCatalog,
  getNativePlatformLabel,
  importSavesFromJsonFile,
  isNativeApp,
  NativeDownloadCatalog,
  resolveApiUrl,
  toggleNativeFullscreen,
} from '../game/nativePlatform';

interface PWAInstallButtonProps {
  variant?: 'title' | 'menu';
}

type PlatformKey = 'windows' | 'mac' | 'linux' | 'android' | 'ios';

interface PlatformMeta {
  key: PlatformKey;
  label: string;
  ext: string;
  icon: string;
  urlKey: keyof NativeDownloadCatalog;
}

const PLATFORMS: PlatformMeta[] = [
  { key: 'windows', label: 'Windows', ext: 'Standalone .exe', icon: '🪟', urlKey: 'windowsUrl' },
  { key: 'mac', label: 'macOS', ext: 'Standalone .app / .dmg', icon: '🍎', urlKey: 'macUrl' },
  { key: 'linux', label: 'Linux', ext: '.AppImage / .deb', icon: '🐧', urlKey: 'linuxUrl' },
  { key: 'android', label: 'Android', ext: 'Standalone .apk', icon: '🤖', urlKey: 'androidUrl' },
  { key: 'ios', label: 'iPhone / iPad', ext: 'Home Screen / iOS', icon: '📱', urlKey: 'iosUrl' },
];

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'title' }) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isOnline,
    offlineReady,
    isPreparingOffline,
    install,
    prepareOfflinePlay,
  } = usePWAInstall();

  const nativeMode = isNativeApp();
  const nativeLabel = getNativePlatformLabel();
  const visitorOS = detectVisitorOS();

  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showNativeModal, setShowNativeModal] = useState(false);
  const [packFeedback, setPackFeedback] = useState('');
  const [saveFeedback, setSaveFeedback] = useState('');
  const [saveError, setSaveError] = useState('');
  const [catalog, setCatalog] = useState<NativeDownloadCatalog>(() => getEnvDownloadCatalog());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!showNativeModal || nativeMode) return;
    const downloadsEndpoint = resolveApiUrl('/api/downloads');
    if (!downloadsEndpoint) return;

    let cancelled = false;
    fetch(downloadsEndpoint)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<NativeDownloadCatalog> | null) => {
        if (cancelled || !data) return;
        const envDefaults = getEnvDownloadCatalog();
        setCatalog({
          windowsUrl: (data.windowsUrl || envDefaults.windowsUrl || '').trim(),
          macUrl: (data.macUrl || envDefaults.macUrl || '').trim(),
          linuxUrl: (data.linuxUrl || envDefaults.linuxUrl || '').trim(),
          androidUrl: (data.androidUrl || envDefaults.androidUrl || '').trim(),
          iosUrl: (data.iosUrl || envDefaults.iosUrl || '').trim(),
          releasesPageUrl: (data.releasesPageUrl || envDefaults.releasesPageUrl || '').trim(),
        });
      })
      .catch(() => {
        // Keep env catalog if offline
      });

    return () => {
      cancelled = true;
    };
  }, [showNativeModal, nativeMode]);

  const handlePrepareOffline = async () => {
    audio.chime?.();
    const res = await prepareOfflinePlay();
    if (res.swActive || res.fontsCached) {
      setPackFeedback('All worlds, fonts, music & saves cached for offline play!');
    } else if (!isOnline) {
      setPackFeedback('Running offline — core game & procedural audio ready!');
    } else {
      setPackFeedback('Offline cache refreshed! You can play anytime offline.');
    }
    window.setTimeout(() => setPackFeedback(''), 3500);
  };

  const handleExportSaves = () => {
    audio.chime?.();
    setSaveError('');
    const { count, filename } = exportAllSavesAsJson();
    setSaveFeedback(
      count > 0
        ? `Exported ${count} save entries to ${filename}`
        : `Created backup file ${filename}`
    );
    window.setTimeout(() => setSaveFeedback(''), 4000);
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setSaveError('');
    setSaveFeedback('');
    try {
      const { importedKeys } = await importSavesFromJsonFile(file);
      audio.chime?.();
      setSaveFeedback(`Imported ${importedKeys} save entries! Reloading slots...`);
      window.setTimeout(() => {
        window.location.reload();
      }, 800);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not import save file.');
    }
  };

  const renderSaveTransferSection = () => (
    <div className="rounded-2xl storybook-well p-3 flex flex-col gap-2 border border-[#e6cbe0]/70 dark:border-[#6b4a7a]/60">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-black text-[#4a3550] dark:text-[#fdeeff]">
            💾 Portable Save Transfer (.json)
          </p>
          <p className="text-[11px] font-semibold text-[#6e5474] dark:text-[#cab8d2]">
            Move worlds &amp; mochis between browser and desktop/mobile apps.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleExportSaves}
          className="py-2 px-3 rounded-xl bg-white/85 dark:bg-[#2a1d3d] hover:border-[#ff7aa8] border border-[#dfc3da] dark:border-[#6b4a7a] text-[#4a3550] dark:text-[#fdeeff] font-black text-[11px] transition-all active:scale-95 cursor-pointer"
        >
          ⬇️ Export Backup
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="py-2 px-3 rounded-xl bg-white/85 dark:bg-[#2a1d3d] hover:border-[#7bd88f] border border-[#dfc3da] dark:border-[#6b4a7a] text-[#4a3550] dark:text-[#fdeeff] font-black text-[11px] transition-all active:scale-95 cursor-pointer"
        >
          ⬆️ Import Save
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportFileChange}
        className="hidden"
      />
      {saveFeedback && (
        <div className="text-[11px] font-black text-[#2f8545] dark:text-[#8fe0a3] bg-[#e5f6ea]/90 dark:bg-[#1f3b2c] px-2.5 py-1.5 rounded-xl">
          {saveFeedback}
        </div>
      )}
      {saveError && (
        <div className="text-[11px] font-black text-[#a63452] dark:text-[#ff9cb6] bg-[#fde6ec] dark:bg-[#3f1d29] px-2.5 py-1.5 rounded-xl">
          {saveError}
        </div>
      )}
    </div>
  );

  // Inside standalone native binary (Electron / Tauri / Capacitor): show native controls + save transfer
  if (nativeMode) {
    return (
      <div className="w-full flex flex-col gap-1.5">
        <div
          className={
            variant === 'menu'
              ? 'w-full p-3 bg-white/75 dark:bg-black/25 border-2 border-[#7bd88f]/70 dark:border-[#5ec474]/60 rounded-2xl text-xs font-black flex items-center justify-between gap-2'
              : 'w-full py-1.5 px-3 storybook-panel border border-[#7bd88f]/70 dark:border-[#5ec474]/60 text-[#4a3550] dark:text-[#fdeeff] font-black text-[11px] sm:text-xs rounded-xl flex items-center justify-between gap-2'
          }
        >
          <span className="flex items-center gap-1.5 truncate">
            <span>🎮</span>
            <span className="truncate">{nativeLabel} · Offline Ready</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                audio.noteSpeech?.(90);
                toggleNativeFullscreen();
              }}
              className="px-2 py-1 rounded-lg bg-white/80 dark:bg-[#2a1d3d] border border-[#dfc3da] dark:border-[#6b4a7a] hover:border-[#ff7aa8] text-[10px] font-black cursor-pointer"
            >
              ⛶ Fullscreen
            </button>
            <button
              type="button"
              onClick={() => {
                audio.noteSpeech?.(80);
                setShowNativeModal(true);
              }}
              className="px-2 py-1 rounded-lg bg-linear-to-r from-[#ff7aa8] to-[#f46496] text-white text-[10px] font-black cursor-pointer"
            >
              💾 Saves
            </button>
          </div>
        </div>

        {showNativeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-modal-safe bg-[#160f24]/88">
            <div className="w-full max-w-md storybook-modal rounded-3xl p-5 flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base sm:text-lg font-black text-[#4a3550] dark:text-[#fdeeff] flex items-center gap-2">
                  <span>🎮</span>
                  <span>{nativeLabel}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNativeModal(false)}
                  className="w-8 h-8 rounded-full storybook-well hover:bg-[#ff7aa8] hover:text-white text-xs font-black flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs font-semibold text-[#5a425f] dark:text-[#d4c3db] leading-relaxed">
                Running standalone locally with bundled assets, procedural audio, and local save storage.
              </p>
              {renderSaveTransferSection()}
              <button
                type="button"
                onClick={() => setShowNativeModal(false)}
                className="w-full py-2.5 bg-linear-to-r from-[#ff7aa8] to-[#f46496] text-white text-xs font-black rounded-xl shadow-md cursor-pointer"
              >
                Done ✨
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const hasAnyDownloadUrl =
    Boolean(catalog.windowsUrl) ||
    Boolean(catalog.macUrl) ||
    Boolean(catalog.linuxUrl) ||
    Boolean(catalog.androidUrl) ||
    Boolean(catalog.iosUrl) ||
    Boolean(catalog.releasesPageUrl);

  const renderPrimaryWebAction = () => {
    // Native Chromium / Android / Desktop PWA install flow
    if (isInstallable && !isInstalled) {
      return (
        <button
          type="button"
          onClick={() => {
            audio.chime?.();
            install();
          }}
          className={
            variant === 'menu'
              ? 'w-full p-3.5 bg-linear-to-r from-[#5ea0de] to-[#7b6ef6] hover:brightness-105 text-white font-black text-sm rounded-2xl shadow-md transition-all hover:scale-[1.01] active:scale-95 flex items-center justify-between cursor-pointer'
              : 'w-full py-2 px-3 bg-linear-to-r from-[#5ea0de] via-[#6e8cf2] to-[#8f7bff] hover:brightness-105 text-white font-black text-xs sm:text-sm rounded-2xl border border-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_18px_-6px_rgba(65,80,180,0.45)] transition-all hover:scale-[1.015] active:scale-95 flex items-center justify-center gap-2 cursor-pointer'
          }
        >
          <div className="flex items-center gap-2">
            <span>📲</span>
            <span>Install Browser App (Play Offline)</span>
          </div>
          {variant === 'menu' && <span className="text-xs opacity-90">Full Game</span>}
        </button>
      );
    }

    // iOS Safari Add to Home Screen Flow
    if (isIOS && !isInstalled) {
      return (
        <button
          type="button"
          onClick={() => {
            audio.noteSpeech?.(80);
            setShowGuideModal(true);
            prepareOfflinePlay();
          }}
          className={
            variant === 'menu'
              ? 'w-full p-3.5 bg-linear-to-r from-[#5ea0de] to-[#7b6ef6] hover:brightness-105 text-white font-black text-sm rounded-2xl shadow-md transition-all active:scale-95 flex items-center justify-between cursor-pointer'
              : 'w-full py-2 px-3 storybook-panel border border-[#9fd4ff] dark:border-[#6b4a7a] hover:border-[#ff7aa8] text-[#4a3550] dark:text-[#fdeeff] font-black text-xs rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer'
          }
        >
          <span>📲</span>
          <span>Install on iPhone / iPad (Play Offline)</span>
        </button>
      );
    }

    // Installed PWA or non-prompt browsers: offline pack sync button
    return (
      <button
        type="button"
        onClick={handlePrepareOffline}
        disabled={isPreparingOffline}
        className={
          variant === 'menu'
            ? 'w-full p-3 bg-white/75 dark:bg-black/25 border-2 border-[#7bd88f]/70 dark:border-[#5ec474]/60 hover:border-[#ff7aa8] rounded-2xl text-xs font-black flex items-center justify-between gap-2 cursor-pointer transition-all'
            : 'w-full py-1.5 px-3 storybook-panel border border-[#ffd3e2]/90 dark:border-[#6b4a7a]/90 hover:border-[#7bd88f] text-[#4a3550] dark:text-[#fdeeff] font-black text-[11px] sm:text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer'
        }
      >
        <span>{isPreparingOffline ? '⏳' : offlineReady ? '✅' : '📥'}</span>
        <span>
          {isPreparingOffline
            ? 'Caching Game for Offline Play...'
            : !isOnline
            ? 'Offline Mode Active · Full Game Ready'
            : isInstalled
            ? 'Installed · Offline Mode Ready'
            : offlineReady
            ? 'Offline Mode Ready · Refresh Pack'
            : 'Cache Full Game for Offline Play'}
        </span>
      </button>
    );
  };

  return (
    <div className="w-full flex flex-col gap-1.5">
      {renderPrimaryWebAction()}

      <button
        type="button"
        onClick={() => {
          audio.noteSpeech?.(90);
          setShowNativeModal(true);
        }}
        className={
          variant === 'menu'
            ? 'w-full p-3 bg-white/75 dark:bg-black/25 border border-[#dfc3da] dark:border-[#6b4a7a] hover:border-[#ff7aa8] rounded-2xl text-xs font-black text-[#4a3550] dark:text-[#fdeeff] flex items-center justify-between gap-2 cursor-pointer transition-all'
            : 'w-full py-1.5 px-3 storybook-panel border border-[#e3c8e0]/90 dark:border-[#6b4a7a]/90 hover:border-[#ff7aa8] text-[#4a3550] dark:text-[#fdeeff] font-black text-[11px] sm:text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer'
        }
      >
        <span>💻</span>
        <span>Download Standalone App &amp; Save Backup</span>
      </button>

      {packFeedback && (
        <div className="text-[10.5px] font-black text-center text-[#2f8545] dark:text-[#8fe0a3] bg-[#e5f6ea]/90 dark:bg-[#1f3b2c] px-2.5 py-1 rounded-xl">
          {packFeedback}
        </div>
      )}

      {/* iOS Home Screen Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-modal-safe bg-[#160f24]/88">
          <div className="w-full max-w-sm storybook-modal rounded-3xl p-5 flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base sm:text-lg font-black text-[#4a3550] dark:text-[#fdeeff] flex items-center gap-2">
                <span>📲</span>
                <span>Play Offline on iOS</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-8 h-8 rounded-full storybook-well hover:bg-[#ff7aa8] hover:text-white text-xs font-black flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <ol className="text-xs text-[#5a425f] dark:text-[#d4c3db] space-y-2 font-bold list-decimal list-inside leading-relaxed">
              <li>
                Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and choose <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Launch Mochi Meadows 2 from your Home Screen anytime — full world, music, cottage, Gazette, and saves work offline!
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 bg-linear-to-r from-[#ff7aa8] to-[#f46496] text-white text-xs font-black rounded-xl shadow-md cursor-pointer"
            >
              Got it! ✨
            </button>
          </div>
        </div>
      )}

      {/* Standalone Native Installers & Portable Save Transfer Modal */}
      {showNativeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-modal-safe bg-[#160f24]/88">
          <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto storybook-modal rounded-3xl p-5 flex flex-col gap-3.5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base sm:text-lg font-black text-[#4a3550] dark:text-[#fdeeff] flex items-center gap-2">
                  <span>🖥️</span>
                  <span>Standalone Desktop &amp; Mobile App</span>
                </h3>
                <p className="text-[11px] font-semibold text-[#6e5474] dark:text-[#cab8d2]">
                  Run Mochi Meadows 2 natively outside your browser, fully offline.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNativeModal(false)}
                className="w-8 h-8 rounded-full storybook-well hover:bg-[#ff7aa8] hover:text-white text-xs font-black flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PLATFORMS.map((plat) => {
                const url = catalog[plat.urlKey];
                const isDetected = plat.key === visitorOS;
                return (
                  <div
                    key={plat.key}
                    className={`rounded-2xl p-3 flex items-center justify-between gap-2 border transition-all ${
                      isDetected
                        ? 'bg-[#fff3f8] dark:bg-[#352047] border-[#ff7aa8]'
                        : 'storybook-well border-[#e6cbe0]/70 dark:border-[#6b4a7a]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span>{plat.icon}</span>
                        <span className="text-xs font-black text-[#4a3550] dark:text-[#fdeeff]">
                          {plat.label}
                        </span>
                        {isDetected && (
                          <span className="text-[9px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#ff7aa8] text-white">
                            Your OS
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] font-semibold text-[#6e5474] dark:text-[#cab8d2] truncate">
                        {plat.ext}
                      </p>
                    </div>

                    {url ? (
                      url.startsWith('/') ? (
                        <a
                          href={url}
                          download
                          className="px-3 py-1.5 rounded-xl bg-linear-to-r from-[#5ea0de] to-[#7b6ef6] text-white text-[11px] font-black shrink-0 hover:brightness-105 transition-all"
                        >
                          Download
                        </a>
                      ) : (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-linear-to-r from-[#5ea0de] to-[#7b6ef6] text-white text-[11px] font-black shrink-0 hover:brightness-105 transition-all"
                        >
                          Download
                        </a>
                      )
                    ) : plat.key === 'ios' && isIOS && !isInstalled ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNativeModal(false);
                          setShowGuideModal(true);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-white/85 dark:bg-[#2a1d3d] border border-[#dfc3da] dark:border-[#6b4a7a] text-[10.5px] font-black text-[#4a3550] dark:text-[#fdeeff] cursor-pointer shrink-0"
                      >
                        How-To
                      </button>
                    ) : (plat.key === 'android' || plat.key === 'ios') && isInstallable && !isInstalled ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNativeModal(false);
                          install();
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-white/85 dark:bg-[#2a1d3d] border border-[#dfc3da] dark:border-[#6b4a7a] text-[10.5px] font-black text-[#4a3550] dark:text-[#fdeeff] cursor-pointer shrink-0"
                      >
                        Install App
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold text-[#8b7292] dark:text-[#9f8cb0] shrink-0">
                        GitHub CI
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {hasAnyDownloadUrl && (
              <div className="text-[11px] font-bold text-[#2f8545] dark:text-[#8fe0a3] bg-[#e5f6ea]/90 dark:bg-[#1f3b2c] px-3 py-2 rounded-2xl border border-[#7bd88f]/50">
                ✅ Standalone builds are packaged and ready for direct download above. Extract/launch directly to play offline with local saves!
              </div>
            )}

            {catalog.releasesPageUrl && (
              <a
                href={catalog.releasesPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2 px-3 rounded-xl bg-linear-to-r from-[#5ea0de] to-[#7b6ef6] text-white text-xs font-black text-center hover:brightness-105 transition-all"
              >
                📦 Open Official Releases Page
              </a>
            )}

            {!hasAnyDownloadUrl && (
              <div className="rounded-2xl storybook-well p-3 border border-[#e6cbe0]/70 dark:border-[#6b4a7a]/60 flex flex-col gap-1.5">
                <p className="text-xs font-black text-[#4a3550] dark:text-[#fdeeff]">
                  🛠️ Building Installers (.exe / .dmg / .AppImage / .apk)
                </p>
                <p className="text-[11px] font-semibold text-[#5a425f] dark:text-[#d4c3db] leading-relaxed">
                  No CDN installer URLs are configured on this server yet. You can run the included{' '}
                  <strong>Build Standalone Native Apps</strong> GitHub Actions workflow to generate all installers automatically, or package locally with:
                </p>
                <div className="text-[10.5px] font-mono bg-white/80 dark:bg-[#1e132d] text-[#4a3550] dark:text-[#e9daf2] rounded-xl px-2.5 py-2 border border-[#dfc3da]/70 dark:border-[#6b4a7a]/50 select-all">
                  npm run build:standalone &amp;&amp; npx electron-builder --config electron-builder.yml
                </div>
                {isInstallable && !isInstalled && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowNativeModal(false);
                      install();
                    }}
                    className="mt-1 w-full py-2 rounded-xl bg-linear-to-r from-[#5ea0de] to-[#7b6ef6] text-white text-xs font-black cursor-pointer"
                  >
                    📲 Or Install Instantly via Browser Right Now
                  </button>
                )}
              </div>
            )}

            {renderSaveTransferSection()}

            <button
              type="button"
              onClick={() => setShowNativeModal(false)}
              className="w-full py-2.5 bg-linear-to-r from-[#ff7aa8] to-[#f46496] text-white text-xs font-black rounded-xl shadow-md cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
