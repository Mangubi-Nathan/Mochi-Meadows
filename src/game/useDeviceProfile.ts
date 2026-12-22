import { useState, useEffect } from 'react';

export type ScreenType = 'phone' | 'tablet' | 'desktop';
export type ControlSchemeOverride = 'auto' | 'touch' | 'keyboard';

export interface DeviceProfile {
  screenType: ScreenType;
  isPhone: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isLandscapePhone: boolean;
  isPortraitPhone: boolean;
  isCompactPhone: boolean;
  isShortHeight: boolean;
  isPortraitViewport: boolean;
  isLowEnd: boolean;
  isTouch: boolean;
  isTouchPrimary: boolean;
  hasHardwareKeyboard: boolean;
  useTouchUI: boolean;
  showKeyboardHints: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  orientation: 'landscape' | 'portrait';
  width: number;
  height: number;
  pixelRatio: number;
  viewScale: number;
}

const PHYSICAL_KEY_RE = /^([a-zA-Z0-9\-= ]|Escape|Enter|Tab|Shift|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/;
let detectedHardwareKeyboard = false;

function syncViewportCssVars(width: number, height: number): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--vvw', `${Math.max(1, Math.round(width))}px`);
  root.style.setProperty('--vvh', `${Math.max(1, Math.round(height))}px`);
}

function computeProfile(): DeviceProfile {
  const isClient = typeof window !== 'undefined';
  const vv = isClient ? window.visualViewport : null;
  const width = isClient ? Math.round(vv?.width || window.innerWidth) : 1280;
  const height = isClient ? Math.round(vv?.height || window.innerHeight) : 800;
  if (isClient) syncViewportCssVars(width, height);
  const rawDpr = isClient ? window.devicePixelRatio || 1 : 1;
  const ua = isClient ? navigator.userAgent || '' : '';

  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isAndroid = /Android|Samsung/i.test(ua);
  const coarsePointer = isClient && typeof window.matchMedia === 'function'
    ? window.matchMedia('(pointer: coarse)').matches
    : false;
  const finePointer = isClient && typeof window.matchMedia === 'function'
    ? window.matchMedia('(pointer: fine)').matches
    : false;
  const canHover = isClient && typeof window.matchMedia === 'function'
    ? window.matchMedia('(hover: hover)').matches
    : !coarsePointer;
  const isTouch = isClient && (
    coarsePointer ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    (navigator as any).msMaxTouchPoints > 0
  );
  const isTouchPrimary = isTouch && (coarsePointer || !finePointer || !canHover);

  const isPortraitViewport = width < height;
  const orientation: 'landscape' | 'portrait' = isPortraitViewport ? 'portrait' : 'landscape';
  const effW = Math.max(width, height);
  const effH = Math.min(width, height);
  const isLandscapePhone = !isPortraitViewport && effH <= 540 && (isTouch || effW < 1050);
  const isPortraitPhone = isPortraitViewport && width < 640;
  const isShortHeight = height <= 620;

  let screenType: ScreenType = 'desktop';
  if (width < 640 || isLandscapePhone) {
    screenType = 'phone';
  } else if (width <= 1080 || (isTouchPrimary && effW <= 1520) || (isTouch && effW <= 1280)) {
    screenType = 'tablet';
  } else {
    screenType = 'desktop';
  }

  const isCompactPhone = (isLandscapePhone && effH <= 430) || (isPortraitPhone && width <= 400);
  const hardwareCores = isClient && typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 8;
  const deviceMemGb = isClient && typeof (navigator as any).deviceMemory === 'number' ? (navigator as any).deviceMemory : 8;
  const isLowEnd =
    screenType === 'phone' ||
    isCompactPhone ||
    hardwareCores <= 4 ||
    deviceMemGb <= 4;

  // Adaptive DPR cap: keeps phones, tablets & integrated-GPU PCs smooth without redundant fill-rate or GPU queue input lag
  const pixelRatio = isClient
    ? screenType === 'phone'
      ? Math.min(rawDpr, isCompactPhone || isLowEnd ? 1.1 : 1.2)
      : screenType === 'tablet'
      ? Math.min(rawDpr, isLowEnd ? 1.2 : 1.3)
      : Math.min(rawDpr, isLowEnd ? 1.35 : 1.65)
    : 1;

  // Proportional camera zoom across portrait/landscape phones, tablets, laptops & 4K monitors
  let viewScale = 1.0;
  if (isPortraitPhone) {
    viewScale = Math.max(0.7, Math.min(0.86, width / 460));
  } else if (isLandscapePhone || screenType === 'phone') {
    viewScale = Math.max(0.76, Math.min(0.92, height / 465));
  } else if (screenType === 'tablet') {
    viewScale = height < 660 ? Math.max(0.88, height / 680) : 1.0;
  } else if (width >= 1560 && height >= 840) {
    viewScale = Math.min(1.24, Math.max(1.0, width / 1460));
  } else if (height < 650) {
    viewScale = Math.max(0.86, height / 680);
  }

  const hasHardwareKeyboard =
    screenType === 'desktop' ||
    detectedHardwareKeyboard ||
    (finePointer && canHover && !coarsePointer);
  const useTouchUI = screenType !== 'desktop' || isTouchPrimary;
  const showKeyboardHints = screenType === 'desktop' || hasHardwareKeyboard;

  return {
    screenType,
    isPhone: screenType === 'phone',
    isTablet: screenType === 'tablet',
    isDesktop: screenType === 'desktop',
    isLandscapePhone,
    isPortraitPhone,
    isCompactPhone,
    isShortHeight,
    isPortraitViewport,
    isLowEnd,
    isTouch,
    isTouchPrimary,
    hasHardwareKeyboard,
    useTouchUI,
    showKeyboardHints,
    isIOS,
    isAndroid,
    orientation,
    width,
    height,
    pixelRatio,
    viewScale: Number(viewScale.toFixed(3)),
  };
}

export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(computeProfile);

  useEffect(() => {
    let timerId: number | null = null;

    const applyUpdate = (isOrientation = false) => {
      const next = computeProfile();
      setProfile((prev) => {
        const sameViewportOrientation = prev.isPortraitViewport === next.isPortraitViewport;
        const dw = Math.abs(prev.width - next.width);
        const dh = Math.abs(prev.height - next.height);
        // Ignore tiny iOS/Android URL bar hide-show vertical jitter when width & orientation are unchanged
        if (
          !isOrientation &&
          sameViewportOrientation &&
          prev.screenType === next.screenType &&
          prev.isPortraitPhone === next.isPortraitPhone &&
          prev.isLandscapePhone === next.isLandscapePhone &&
          prev.hasHardwareKeyboard === next.hasHardwareKeyboard &&
          prev.useTouchUI === next.useTouchUI &&
          (prev.isTouch || next.isTouch) &&
          dw <= 2 &&
          dh < 40 &&
          prev.pixelRatio === next.pixelRatio
        ) {
          return prev;
        }
        if (
          prev.width === next.width &&
          prev.height === next.height &&
          prev.isPortraitViewport === next.isPortraitViewport &&
          prev.screenType === next.screenType &&
          prev.isPortraitPhone === next.isPortraitPhone &&
          prev.isLandscapePhone === next.isLandscapePhone &&
          prev.isLowEnd === next.isLowEnd &&
          prev.isTouch === next.isTouch &&
          prev.isTouchPrimary === next.isTouchPrimary &&
          prev.hasHardwareKeyboard === next.hasHardwareKeyboard &&
          prev.useTouchUI === next.useTouchUI &&
          prev.showKeyboardHints === next.showKeyboardHints &&
          prev.viewScale === next.viewScale &&
          prev.pixelRatio === next.pixelRatio
        ) {
          return prev;
        }
        return next;
      });
    };

    const scheduleUpdate = (delayMs: number, isOrientation = false) => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        timerId = null;
        applyUpdate(isOrientation);
      }, delayMs);
    };

    const onResize = () => scheduleUpdate(140, false);
    const onOrientation = () => scheduleUpdate(60, true);
    const onPhysicalKeyDown = (e: KeyboardEvent) => {
      if (detectedHardwareKeyboard) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase() || '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (!PHYSICAL_KEY_RE.test(e.key)) return;
      detectedHardwareKeyboard = true;
      applyUpdate(false);
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onOrientation, { passive: true });
    window.screen?.orientation?.addEventListener?.('change', onOrientation);
    window.visualViewport?.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('keydown', onPhysicalKeyDown, { passive: true });
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientation);
      window.screen?.orientation?.removeEventListener?.('change', onOrientation);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onPhysicalKeyDown);
    };
  }, []);

  return profile;
}
