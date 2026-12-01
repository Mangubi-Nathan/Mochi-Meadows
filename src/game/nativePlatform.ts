/**
 * Native Desktop / Mobile Wrapper & Portable Save Transfer Utilities
 * Enables Mochi Meadows 2 to run identically in:
 *  - Web / Installed PWA
 *  - Electron Desktop Standalone (.exe / .dmg / .AppImage)
 *  - Tauri Desktop Standalone
 *  - Capacitor Mobile Native (.apk / .ipa)
 */

export type NativeRuntimeKind = 'electron' | 'tauri' | 'capacitor' | 'web';

export interface DesktopBridge {
  isDesktop?: boolean;
  platform?: string;
  arch?: string;
  appVersion?: string;
  toggleFullscreen?: () => Promise<boolean>;
  isFullscreen?: () => Promise<boolean>;
}

declare global {
  interface Window {
    mm2Desktop?: DesktopBridge;
    __TAURI_INTERNALS__?: unknown;
    __TAURI__?: unknown;
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
  }
}

const SAVE_EXPORT_PREFIXES = [
  'mochi-meadows-v2-slot-',
  'mochi-meadows-v2-settings',
  'mochi-meadows-v2-active-slot',
  'mochi-meadows-v2-slot-1-cleared',
  'mm2_offline_',
];

const CUSTOM_API_BASE_KEY = 'mm2_custom_api_base';

export function getNativeRuntime(): NativeRuntimeKind {
  if (typeof window === 'undefined') return 'web';
  if (window.mm2Desktop?.isDesktop || navigator.userAgent.includes('Electron')) {
    return 'electron';
  }
  if (window.__TAURI_INTERNALS__ || window.__TAURI__) {
    return 'tauri';
  }
  if (window.Capacitor?.isNativePlatform?.()) {
    return 'capacitor';
  }
  return 'web';
}

export function isNativeApp(): boolean {
  return getNativeRuntime() !== 'web';
}

export function getNativePlatformLabel(): string {
  const runtime = getNativeRuntime();
  if (runtime === 'electron' || runtime === 'tauri') {
    const plat =
      window.mm2Desktop?.platform ||
      (typeof navigator !== 'undefined' ? navigator.platform.toLowerCase() : '');
    if (plat.includes('win')) return 'Windows Desktop App';
    if (plat.includes('mac') || plat.includes('darwin')) return 'macOS Desktop App';
    return 'Linux Desktop App';
  }
  if (runtime === 'capacitor') {
    const capPlat = window.Capacitor?.getPlatform?.() || '';
    if (capPlat === 'android') return 'Android Native App';
    if (capPlat === 'ios') return 'iOS Native App';
    return 'Mobile Native App';
  }
  return 'Web Browser';
}

export function getConfiguredApiBaseUrl(): string {
  const envBase =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_API_BASE_URL === 'string'
      ? import.meta.env.VITE_API_BASE_URL.trim()
      : '';
  let customBase = '';
  try {
    customBase = localStorage.getItem(CUSTOM_API_BASE_KEY)?.trim() || '';
  } catch {
    customBase = '';
  }
  return (customBase || envBase).replace(/\/+$/, '');
}

/**
 * Resolves `/api/...` endpoints cleanly across Web and Native Standalone binaries.
 * Returns `null` when running inside a native standalone binary with no remote server configured,
 * allowing offline-first callers to skip failing local protocol fetches immediately.
 */
export function resolveApiUrl(path: string): string | null {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!isNativeApp()) {
    return normalized;
  }
  const base = getConfiguredApiBaseUrl();
  if (!base) {
    return null;
  }
  return `${base}${normalized}`;
}

export async function toggleNativeFullscreen(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (window.mm2Desktop?.toggleFullscreen) {
    return window.mm2Desktop.toggleFullscreen();
  }
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      return true;
    }
    await document.exitFullscreen();
    return false;
  } catch {
    return false;
  }
}

export function detectVisitorOS(): 'windows' | 'mac' | 'linux' | 'android' | 'ios' {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return 'android';
  if (/iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (ua.includes('win')) return 'windows';
  if (ua.includes('mac')) return 'mac';
  return 'linux';
}

export interface NativeDownloadCatalog {
  windowsUrl: string;
  macUrl: string;
  linuxUrl: string;
  androidUrl: string;
  iosUrl: string;
  releasesPageUrl: string;
}

export function getEnvDownloadCatalog(): NativeDownloadCatalog {
  const env = (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}) as Record<
    string,
    string | undefined
  >;
  return {
    windowsUrl: (env.VITE_DOWNLOAD_WINDOWS_URL || '').trim(),
    macUrl: (env.VITE_DOWNLOAD_MAC_URL || '').trim(),
    linuxUrl: (env.VITE_DOWNLOAD_LINUX_URL || '').trim(),
    androidUrl: (env.VITE_DOWNLOAD_ANDROID_URL || '').trim(),
    iosUrl: (env.VITE_DOWNLOAD_IOS_URL || '').trim(),
    releasesPageUrl: (env.VITE_RELEASES_URL || '').trim(),
  };
}

export function exportAllSavesAsJson(): { count: number; filename: string } {
  const entries: Record<string, string> = {};
  let count = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (SAVE_EXPORT_PREFIXES.some((p) => k.startsWith(p))) {
        const v = localStorage.getItem(k);
        if (v !== null) {
          entries[k] = v;
          count++;
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  const payload = {
    app: 'Mochi Meadows 2: The Dawn Duet',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    entries,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `mochi-meadows-2-save-${dateTag}.json`;
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { count, filename };
}

export async function importSavesFromJsonFile(file: File): Promise<{ importedKeys: number }> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const entries: Record<string, unknown> =
    parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object'
      ? parsed.entries
      : parsed;

  if (!entries || typeof entries !== 'object') {
    throw new Error('Invalid save backup file');
  }

  let importedKeys = 0;
  for (const [k, v] of Object.entries(entries)) {
    if (!SAVE_EXPORT_PREFIXES.some((p) => k.startsWith(p))) continue;
    if (typeof v !== 'string') continue;
    localStorage.setItem(k, v);
    importedKeys++;
  }

  if (importedKeys === 0) {
    throw new Error('No Mochi Meadows 2 save data found in file');
  }

  return { importedKeys };
}
