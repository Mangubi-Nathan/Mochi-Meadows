import React, { useState, useRef } from 'react';
import { CompanionId, HouseDecorThemeId, PlayerLook } from '../game/engine';
import {
  evaluateWingTransform,
  evaluateMerfolkTransform,
  WingPartReveals,
  MerfolkPartReveals,
} from '../game/transformSequence';
import {
  SPECIES_LIST,
  COLOR_PALETTE,
  HUMAN_SKIN_PALETTE,
  isHumanSpecies,
  ACCENT_PALETTE,
  EYE_COLOR_PALETTE,
  PATTERN_COLOR_PALETTE,
  CHEEK_OPTIONS,
  COAT_FINISH_OPTIONS,
  BODY_TYPE_OPTIONS,
  SIZE_OPTIONS,
  HAT_OPTIONS,
  EYE_OPTIONS,
  MOUTH_OPTIONS,
  PATTERN_OPTIONS,
  OUTFIT_PRESETS,
  OUTFIT_TOP_OPTIONS,
  OUTFIT_BOTTOM_OPTIONS,
  OUTFIT_LAYER_OPTIONS,
  OUTFIT_SHOE_OPTIONS,
  OUTFIT_COLOR_PALETTE,
  OUT_PATTERN_OPTIONS,
  FABRIC_FINISH_OPTIONS,
  NECKLINE_OPTIONS,
  SLEEVE_CUT_OPTIONS,
  CustomGarmentDesign,
  resolveOutfitParts,
  HAIR_OPTIONS,
  HAIR_COLOR_PALETTE,
  HAIR_VOLUME_OPTIONS,
  HAIR_FIT_OPTIONS,
  HAIR_TEXTURE_OPTIONS,
  HAIR_GRADIENT_OPTIONS,
  HAIR_OMBRE_OPTIONS,
  HAIR_BRAID_HL_OPTIONS,
  BRAID_HIGHLIGHT_PALETTE,
  resolveHairColor,
  resolveHairFitGender,
  resolveHairTexture,
  isAfroHairId,
  resolveHairOmbrePos,
  MAKEUP_PALETTE,
  EYESHADOW_OPTIONS,
  EYELINER_OPTIONS,
  BROW_OPTIONS,
  LIP_STYLE_OPTIONS,
  FACE_DECAL_OPTIONS,
  HAIR_ACC_OPTIONS,
  EYEWEAR_OPTIONS,
  EYEWEAR_COLOR_PALETTE,
  NECK_ACC_OPTIONS,
  resolveEyewearId,
  HOUSE_DECOR_THEMES,
  AURA_OPTIONS,
  COMPANIONS_LIST,
  MUSIC_TRACKS,
  OutfitCategory,
  PieceStyle,
  WING_STYLE_OPTIONS,
  WING_SHAPE_OPTIONS,
  WING_OUTFIT_OPTIONS,
  WING_COLOR_SWATCHES,
  getWingStyleDef,
  getWingOutfitDef,
  resolveWingForm,
  MERFOLK_TAIL_STYLES,
  MERFOLK_TAIL_SHAPES,
  MERFOLK_OUTFIT_OPTIONS,
  MERFOLK_COLOR_SWATCHES,
  getMerfolkTailStyleDef,
  getMerfolkOutfitDef,
  resolveMerfolkForm,
  MERFOLK_UNLOCK_CHAPTER,
} from '../game/constants';
import {
  getWingStyleLore,
  getWingShapeLore,
  getMerfolkStyleLore,
  getMerfolkShapeLore,
  TRANSFORMATION_ORIGIN_LORE,
} from '../game/transformationLore';
import { audio } from '../game/audio';
import {
  MerfolkPreviewPose,
  MochiStudioPreview3D,
  StudioCameraPreset,
  StudioEmote,
  StudioLightingMood,
  WingPreviewPose,
} from './MochiStudioPreview3D';
import { WinxTransformOverlay } from './WinxTransformOverlay';
import { MerfolkTransformOverlay } from './MerfolkTransformOverlay';
import { useDeviceProfile } from '../game/useDeviceProfile';

interface SavedLookSlot {
  id: string;
  label: string;
  look: PlayerLook;
}

const PRESET_STORAGE_KEY = 'mm2_wardrobe_presets_v1';
const CUSTOM_DESIGNS_KEY = 'mm2_custom_garments_v1';

function loadSavedLookSlots(): SavedLookSlot[] {
  try {
    const raw = localStorage.getItem(PRESET_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function loadCustomDesigns(): CustomGarmentDesign[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DESIGNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 24) : [];
  } catch {
    return [];
  }
}

const FLOOR_LENGTH_BOTTOMS = new Set([
  'floor_ballgown',
  'mermaid_gown',
  'column_maxi',
  'pleated_maxi',
  'hanfu_robe',
  'trench_coat_hem',
]);

const DESIGNER_BLUEPRINTS: { label: string; patch: Partial<PlayerLook> }[] = [
  {
    label: 'Floor Ballgown',
    patch: { outTop: 'velvet_bodice', outBottom: 'floor_ballgown', outLayer: 'sash', outShoes: 'star_heels', outCol1: '#31215e', outCol2: '#e6c36e', outCol3: '#1f232c', outPattern: 'damask', outFabricFinish: 'velvet', outNeckline: 'gold', outSleeveCut: 'puff', outHemScale: 1.0, outFlareScale: 1.12, outPatternScale: 1.0 },
  },
  {
    label: 'Mermaid Gala',
    patch: { outTop: 'sequin_bodice', outBottom: 'mermaid_gown', outLayer: 'none', outShoes: 'star_heels', outCol1: '#1f7a8c', outCol2: '#7bd8ff', outCol3: '#ffd23f', outPattern: 'stars', outFabricFinish: 'silk', outNeckline: 'auto', outSleeveCut: 'sleeveless', outHemScale: 1.0, outFlareScale: 1.04, outPatternScale: 1.0 },
  },
  {
    label: 'Imperial Hanfu',
    patch: { outTop: 'hanfu_top', outBottom: 'hanfu_robe', outLayer: 'sash', outShoes: 'slippers', outCol1: '#d9536f', outCol2: '#f4e3c1', outCol3: '#e6b84c', outPattern: 'floral', outFabricFinish: 'silk', outNeckline: 'auto', outSleeveCut: 'bell', outHemScale: 1.0, outFlareScale: 1.06, outPatternScale: 1.0 },
  },
  {
    label: 'Noir Trench',
    patch: { outTop: 'trench_top', outBottom: 'trench_coat_hem', outLayer: 'scarf', outShoes: 'boots', outCol1: '#2d3250', outCol2: '#7c1d35', outCol3: '#1f2937', outPattern: 'solid', outFabricFinish: 'leather', outNeckline: 'fur', outSleeveCut: 'long', outHemScale: 0.96, outFlareScale: 1.0, outPatternScale: 1.0 },
  },
  {
    label: 'Streetwear Set',
    patch: { outTop: 'bomber_crop', outBottom: 'wide_cargo', outLayer: 'backpack', outShoes: 'platform_boots', outCol1: '#232833', outCol2: '#7bd8a4', outCol3: '#8b5e3c', outPattern: 'checkered', outFabricFinish: 'denim', outNeckline: 'crew', outSleeveCut: 'long', outHemScale: 1.0, outFlareScale: 1.0, outPatternScale: 1.0 },
  },
  {
    label: 'Tailored Suit',
    patch: { outTop: 'tailcoat_top', outBottom: 'trousers', outLayer: 'bowtie', outShoes: 'loafers', outCol1: '#241c38', outCol2: '#c9a24b', outCol3: '#1f2937', outPattern: 'solid', outFabricFinish: 'velvet', outNeckline: 'gold', outSleeveCut: 'long', outHemScale: 1.0, outFlareScale: 1.0, outPatternScale: 1.0 },
  },
];

interface WardrobeModalProps {
  look: PlayerLook;
  onUpdateLook: (updated: Partial<PlayerLook>) => void;
  onClose: () => void;
  onSave: () => void;
  onCopySaveCode: () => void;
  onLoadSaveCode: (code?: string) => void;
  onNewGame: () => void;
  currentTrackIndex: number;
  onSelectTrack: (idx: number) => void;
  cottageDecorTheme?: HouseDecorThemeId;
  onChangeDecorTheme?: (theme: HouseDecorThemeId) => void;
  merfolkUnlocked?: boolean;
  currentChapter?: number;
}

export const WardrobeModal: React.FC<WardrobeModalProps> = ({
  look,
  onUpdateLook,
  onClose,
  onSave,
  onCopySaveCode,
  onLoadSaveCode,
  onNewGame,
  currentTrackIndex,
  onSelectTrack,
  cottageDecorTheme = 'storybook',
  onChangeDecorTheme,
  merfolkUnlocked = true,
  currentChapter = 1,
}) => {
  const device = useDeviceProfile();
  const isCompact = device.isPhone || device.isLandscapePhone || device.isShortHeight;
  const useSidePreview = isCompact ? device.width >= 540 : device.width >= 768;

  const [activeTab, setActiveTab] = useState<
    'body' | 'hair' | 'colors' | 'face' | 'outfits' | 'studio' | 'wings' | 'merfolk' | 'style' | 'companions' | 'music'
  >('body');
  const [showWingsPreview, setShowWingsPreview] = useState(false);
  const [previewWinxActive, setPreviewWinxActive] = useState(false);
  const [previewWingScale, setPreviewWingScale] = useState<number | undefined>(undefined);
  const [previewWingParts, setPreviewWingParts] = useState<WingPartReveals | undefined>(undefined);
  const [previewTxGlow, setPreviewTxGlow] = useState<number | undefined>(undefined);
  const [wingPose, setWingPose] = useState<WingPreviewPose>('hover');
  const [showMerfolkPreview, setShowMerfolkPreview] = useState(false);
  const [previewMerfolkActive, setPreviewMerfolkActive] = useState(false);
  const [previewMerfolkScale, setPreviewMerfolkScale] = useState<number | undefined>(undefined);
  const [previewMerfolkParts, setPreviewMerfolkParts] = useState<MerfolkPartReveals | undefined>(undefined);
  const [merfolkPose, setMerfolkPose] = useState<MerfolkPreviewPose>('float');
  const [hairFilter, setHairFilter] = useState<'all' | PieceStyle | 'afro'>('all');
  const [outfitFilter, setOutfitFilter] = useState<'all' | OutfitCategory | 'floor'>('all');
  const [studioEmote, setStudioEmote] = useState<StudioEmote>('idle');
  const [lightingMood, setLightingMood] = useState<StudioLightingMood>(
    (look.studioBackdrop as StudioLightingMood) || 'day'
  );
  const [cameraPreset, setCameraPreset] = useState<StudioCameraPreset>('three_quarter');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [undoDepth, setUndoDepth] = useState(0);
  const [savedSlots, setSavedSlots] = useState<SavedLookSlot[]>(loadSavedLookSlots);
  const [customDesigns, setCustomDesigns] = useState<CustomGarmentDesign[]>(loadCustomDesigns);
  const [designName, setDesignName] = useState('');
  const [designNotice, setDesignNotice] = useState<string | null>(null);
  const [downloadingIdx, setDownloadingIdx] = useState<number | null>(null);
  const [downloadMsg, setDownloadMsg] = useState<string>('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [loadCodeOpen, setLoadCodeOpen] = useState(false);
  const [loadCodeText, setLoadCodeText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const historyRef = useRef<PlayerLook[]>([]);

  const applyLook = (patch: Partial<PlayerLook>, pushHistory = true) => {
    if (pushHistory) {
      historyRef.current = [...historyRef.current.slice(-29), { ...look }];
      setUndoDepth(historyRef.current.length);
    }
    onUpdateLook(patch);
  };

  const handleUndo = () => {
    const prev = historyRef.current[historyRef.current.length - 1];
    if (!prev) return;
    historyRef.current = historyRef.current.slice(0, -1);
    setUndoDepth(historyRef.current.length);
    audio.noteSpeech?.(66);
    onUpdateLook(prev);
  };

  const handleResetLook = () => {
    applyLook({
      sp: 'cat',
      col: '#ffb3c7',
      c2: '',
      ac: '#ff7aa8',
      eyeCol: '',
      eyeCol2: '',
      noseCol: '',
      patCol: '',
      hatCol: '',
      cheeks: 0,
      coatFinish: 'plush',
      earScale: 1,
      tailScale: 1,
      chonk: 1,
      bodyType: 'balanced',
      size: 'normal',
      hat: 'none',
      eyes: 0,
      mouth: 0,
      pat: 0,
      out: 0,
      outTop: 'none',
      outBottom: 'none',
      outLayer: 'none',
      outShoes: 'none',
      outCol1: '',
      outCol2: '',
      outCol3: '',
      outPattern: 'solid',
      hair: 'none',
      hairCol: '',
      hairTipCol: '',
      hairAcc: 'none',
      hairAccCol: '',
      eyeshadow: 'none',
      eyeshadowCol: '',
      eyeliner: 'none',
      browStyle: 'soft',
      lipStyle: 'none',
      lipCol: '',
      faceDecal: 'none',
      eyewear: 'none',
      eyewearCol: '',
      neckAcc: 'none',
      jewelryCol: '',
      face: 0,
      aura: 0,
      wingStyle: 'cloud',
      wingShape: 'classic',
      wingCol1: '',
      wingCol2: '',
      wingGlowCol: '',
      wingSize: 1,
      wingOpacity: 0.92,
      wingIridescent: false,
      wingTransformOn: true,
    });
  };

  const handleSaveSlot = () => {
    const spLabel = SPECIES_LIST.find(([id]) => id === look.sp)?.[1] || 'Mochi';
    const nextSlot: SavedLookSlot = {
      id: `${Date.now()}`,
      label: `${look.name || 'Mochi'} (${spLabel.replace(/ \(New\)$/, '')})`,
      look: { ...look },
    };
    const next = [nextSlot, ...savedSlots].slice(0, 8);
    setSavedSlots(next);
    try {
      localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
    audio.chime?.();
  };

  const handleDeleteSlot = (id: string) => {
    const next = savedSlots.filter((s) => s.id !== id);
    setSavedSlots(next);
    try {
      localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const selectCamera = (preset: StudioCameraPreset) => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  };

  const resolvedOutfit = resolveOutfitParts(look);

  const persistCustomDesigns = (next: CustomGarmentDesign[]) => {
    setCustomDesigns(next);
    try {
      localStorage.setItem(CUSTOM_DESIGNS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleSaveCustomDesign = () => {
    const cleanName = designName.trim() || `Design #${customDesigns.length + 1}`;
    const entry: CustomGarmentDesign = {
      id: `design_${Date.now()}`,
      name: cleanName,
      createdAt: Date.now(),
      top: resolvedOutfit.top,
      bottom: resolvedOutfit.bottom,
      layer: resolvedOutfit.layer,
      shoes: resolvedOutfit.shoes,
      col1: resolvedOutfit.col1 || '#ff7aa8',
      col2: resolvedOutfit.col2 || '#ffffff',
      col3: resolvedOutfit.col3 || '#5c4338',
      pattern: look.outPattern || 'solid',
      fabricFinish: look.outFabricFinish || 'auto',
      neckline: look.outNeckline || 'auto',
      sleeveCut: look.outSleeveCut || 'auto',
      hemScale: look.outHemScale ?? 1.0,
      flareScale: look.outFlareScale ?? 1.0,
      patternScale: look.outPatternScale ?? 1.0,
    };
    const next = [entry, ...customDesigns].slice(0, 24);
    persistCustomDesigns(next);
    applyLook({ customGarmentId: entry.id });
    setDesignName('');
    setDesignNotice(`Saved "${cleanName}" to your closet.`);
    window.setTimeout(() => setDesignNotice(null), 2600);
  };

  const handleEquipCustomDesign = (d: CustomGarmentDesign) => {
    applyLook({
      out: 0,
      outTop: d.top,
      outBottom: d.bottom,
      outLayer: d.layer,
      outShoes: d.shoes,
      outCol1: d.col1,
      outCol2: d.col2,
      outCol3: d.col3,
      outPattern: d.pattern,
      outFabricFinish: d.fabricFinish,
      outNeckline: d.neckline,
      outSleeveCut: d.sleeveCut,
      outHemScale: d.hemScale,
      outFlareScale: d.flareScale,
      outPatternScale: d.patternScale,
      customGarmentId: d.id,
    });
  };

  const handleDeleteCustomDesign = (id: string) => {
    persistCustomDesigns(customDesigns.filter((d) => d.id !== id));
  };

  const updateMixPiece = (patch: Partial<Pick<PlayerLook, 'outTop' | 'outBottom' | 'outLayer' | 'outShoes'>>) => {
    applyLook({
      outTop: patch.outTop !== undefined ? patch.outTop : resolvedOutfit.top,
      outBottom: patch.outBottom !== undefined ? patch.outBottom : resolvedOutfit.bottom,
      outLayer: patch.outLayer !== undefined ? patch.outLayer : resolvedOutfit.layer,
      outShoes: patch.outShoes !== undefined ? patch.outShoes : resolvedOutfit.shoes,
      outCol1: look.outCol1 !== undefined ? look.outCol1 : resolvedOutfit.col1,
      outCol2: look.outCol2 !== undefined ? look.outCol2 : resolvedOutfit.col2,
      outCol3: look.outCol3 !== undefined ? look.outCol3 : resolvedOutfit.col3,
    });
  };

  const handleRandomMixOutfit = () => {
    const randomItem = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const pool =
      outfitFilter === 'male'
        ? {
            tops: OUTFIT_TOP_OPTIONS.filter((o) => o.style !== 'female' && o.id !== 'none'),
            bottoms: OUTFIT_BOTTOM_OPTIONS.filter((o) => o.style !== 'female'),
            layers: OUTFIT_LAYER_OPTIONS.filter((o) => o.style !== 'female'),
            shoes: OUTFIT_SHOE_OPTIONS.filter((o) => o.style !== 'female'),
          }
        : outfitFilter === 'female'
        ? {
            tops: OUTFIT_TOP_OPTIONS.filter((o) => o.style !== 'male' && o.id !== 'none'),
            bottoms: OUTFIT_BOTTOM_OPTIONS.filter((o) => o.style !== 'male'),
            layers: OUTFIT_LAYER_OPTIONS.filter((o) => o.style !== 'male'),
            shoes: OUTFIT_SHOE_OPTIONS.filter((o) => o.style !== 'male'),
          }
        : {
            tops: OUTFIT_TOP_OPTIONS.filter((o) => o.id !== 'none'),
            bottoms: OUTFIT_BOTTOM_OPTIONS,
            layers: OUTFIT_LAYER_OPTIONS,
            shoes: OUTFIT_SHOE_OPTIONS,
          };

    applyLook({
      out: 0,
      outTop: randomItem(pool.tops).id,
      outBottom: randomItem(pool.bottoms).id,
      outLayer: Math.random() < 0.72 ? randomItem(pool.layers).id : 'none',
      outShoes: randomItem(pool.shoes).id,
      outCol1: randomItem(OUTFIT_COLOR_PALETTE),
      outCol2: randomItem(OUTFIT_COLOR_PALETTE),
      outCol3: randomItem(OUTFIT_COLOR_PALETTE),
    });
  };

  const handleRandomize = () => {
    const randomItem = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const preset = randomItem(OUTFIT_PRESETS);
    const styledHairs = HAIR_OPTIONS.filter((h) => h.id !== 'none');
    const chosenHair = Math.random() < 0.1 ? HAIR_OPTIONS[0] : randomItem(styledHairs);
    const finishes = COAT_FINISH_OPTIONS.map((f) => f[0]);
    const randSp = randomItem(SPECIES_LIST)[0];
    const randCol = isHumanSpecies(randSp) ? randomItem(HUMAN_SKIN_PALETTE) : randomItem(COLOR_PALETTE);
    applyLook({
      sp: randSp,
      col: randCol,
      c2: isHumanSpecies(randSp) ? '' : Math.random() < 0.5 ? '' : randomItem(COLOR_PALETTE),
      ac: randomItem(ACCENT_PALETTE),
      eyeCol: Math.random() < 0.4 ? '' : randomItem(EYE_COLOR_PALETTE),
      noseCol: isHumanSpecies(randSp) ? '' : Math.random() < 0.6 ? '' : randomItem(ACCENT_PALETTE),
      patCol: Math.random() < 0.45 ? '' : randomItem(PATTERN_COLOR_PALETTE),
      hatCol: Math.random() < 0.5 ? '' : randomItem(ACCENT_PALETTE),
      cheeks: randomItem(CHEEK_OPTIONS)[0],
      coatFinish: randomItem(finishes),
      earScale: Number((0.9 + Math.random() * 0.32).toFixed(2)),
      tailScale: Number((0.9 + Math.random() * 0.35).toFixed(2)),
      chonk: Number((0.92 + Math.random() * 0.18).toFixed(2)),
      bodyType: randomItem(BODY_TYPE_OPTIONS)[0],
      size: randomItem(SIZE_OPTIONS)[0],
      hair: chosenHair.id,
      hairCol: Math.random() < 0.2 ? '' : randomItem(HAIR_COLOR_PALETTE),
      hairTipCol: Math.random() < 0.45 ? randomItem(HAIR_COLOR_PALETTE) : '',
      hairAcc: Math.random() < 0.45 ? randomItem(HAIR_ACC_OPTIONS)[0] : 'none',
      hairAccCol: Math.random() < 0.5 ? '' : randomItem(MAKEUP_PALETTE),
      eyes: randomItem(EYE_OPTIONS)[0],
      eyeCol2: Math.random() < 0.18 ? randomItem(EYE_COLOR_PALETTE) : '',
      eyeshadow: Math.random() < 0.5 ? randomItem(EYESHADOW_OPTIONS)[0] : 'none',
      eyeshadowCol: randomItem(MAKEUP_PALETTE),
      eyeliner: Math.random() < 0.55 ? randomItem(EYELINER_OPTIONS)[0] : 'classic',
      browStyle: randomItem(BROW_OPTIONS)[0],
      lipStyle: Math.random() < 0.5 ? randomItem(LIP_STYLE_OPTIONS)[0] : 'none',
      lipCol: randomItem(MAKEUP_PALETTE),
      faceDecal: Math.random() < 0.35 ? randomItem(FACE_DECAL_OPTIONS)[0] : 'none',
      mouth: randomItem(MOUTH_OPTIONS)[0],
      pat: randomItem(PATTERN_OPTIONS)[0],
      hat: randomItem(HAT_OPTIONS)[0],
      out: preset.id,
      outTop: preset.top,
      outBottom: preset.bottom,
      outLayer: preset.layer,
      outShoes: preset.shoes,
      outCol1: preset.defaultCol1,
      outCol2: preset.defaultCol2,
      outCol3: '',
      outPattern: Math.random() < 0.4 ? randomItem(OUT_PATTERN_OPTIONS)[0] : 'solid',
      eyewear: Math.random() < 0.35 ? randomItem(EYEWEAR_OPTIONS)[0] : 'none',
      eyewearCol: randomItem(EYEWEAR_COLOR_PALETTE),
      neckAcc: Math.random() < 0.4 ? randomItem(NECK_ACC_OPTIONS)[0] : 'none',
      jewelryCol: randomItem(ACCENT_PALETTE),
      face: 0,
      aura: randomItem(AURA_OPTIONS)[0],
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    audio.init();
    Array.from(files).forEach((file) => {
      audio.addCustomTrack(file);
    });
    onSelectTrack(16);
  };

  const handleDownloadTrack = async (trackIdx: number) => {
    if (downloadingIdx !== null) return;
    setDownloadingIdx(trackIdx);
    setDownloadMsg(`Rendering "${MUSIC_TRACKS[trackIdx]?.[1] || 'Track'}" to stereo WAV...`);
    try {
      const filename = await audio.downloadTrackAsWav(trackIdx);
      setDownloadMsg(`Saved ${filename} to your device!`);
      audio.chime();
    } catch {
      setDownloadMsg('Could not export audio on this browser.');
    } finally {
      setDownloadingIdx(null);
      setTimeout(() => setDownloadMsg(''), 3500);
    }
  };

  const activeCompanionId = (look.companion ?? 'gloom') as CompanionId;
  const activeCompanionDef = COMPANIONS_LIST.find((c) => c.id === activeCompanionId) ?? null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-modal-safe bg-[#0b0e18]/92 pointer-events-auto wardrobe-backdrop-enter">
      <div
        id="wardrobe-modal"
        className={`relative w-full max-w-[1320px] storybook-modal rounded-xl sm:rounded-2xl flex flex-col wardrobe-modal-enter overflow-hidden ${
          isCompact
            ? 'p-2 sm:p-2.5 h-[97dvh] max-h-[97dvh] gap-1.5'
            : 'p-3 sm:p-4 h-[94dvh] max-h-[94dvh] gap-2 sm:gap-2.5'
        }`}
      >
        {/* Header Bar */}
        <div
          className={`flex items-center justify-between border-b border-[var(--bd)]/55 shrink-0 gap-2 ${
            isCompact ? 'pb-1.5' : 'pb-2.5'
          }`}
        >
          <div className="min-w-0">
            <h2
              className={`font-display font-bold text-[var(--fg)] leading-none truncate ${
                isCompact ? 'text-sm sm:text-base' : 'text-base sm:text-xl'
              }`}
            >
              Mochi Character Atelier
            </h2>
            {!isCompact && (
              <p className="text-[11px] sm:text-xs font-semibold text-[#9c7830] dark:text-[#e6c36e] mt-1 truncate">
                360° 3D turntable · Coat finishes · Custom dyes · Proportions · Couture · Soundtrack
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleUndo}
              disabled={undoDepth === 0}
              title="Undo last change"
              className={`rounded-lg storybook-well hover:border-[#e6c36e] text-[var(--fg)] font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                isCompact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
              }`}
            >
              ↩ Undo{undoDepth > 0 ? ` (${undoDepth})` : ''}
            </button>
            <button
              onClick={onClose}
              title="Close Atelier"
              className="w-8 h-8 rounded-lg storybook-well hover:border-[#e6c36e] text-[var(--fg)] font-bold text-sm flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Responsive Content: Large 3D Turntable Studio & Customization Tabs */}
        <div
          className={`flex-1 min-h-0 flex overflow-hidden ${
            previewExpanded
              ? 'flex-col gap-2'
              : useSidePreview
              ? 'flex-row gap-3'
              : 'flex-col gap-2'
          }`}
        >
          {/* Left / Top Column: Expansive Interactive 3D Character Studio */}
          <div
            className={`flex flex-col shrink-0 storybook-well rounded-xl overflow-hidden ${
              previewExpanded
                ? 'flex-1 w-full min-h-0 p-2.5 gap-2'
                : useSidePreview
                ? isCompact
                  ? 'w-[42%] min-w-[210px] max-w-[330px] h-full p-2 gap-1.5'
                  : 'w-[42%] lg:w-[44%] min-w-[300px] max-w-[520px] h-full p-2.5 gap-2'
                : isCompact
                ? 'w-full p-1.5 gap-1.5'
                : 'w-full p-2 gap-1.5'
            }`}
          >
            {/* Interactive 3D Canvas Stage */}
            <div
              className={`relative rounded-xl border border-[var(--bd)]/75 overflow-hidden shadow-inner ${
                previewExpanded
                  ? 'flex-1 min-h-[240px] w-full'
                  : useSidePreview
                  ? isCompact
                    ? 'flex-1 min-h-[150px] w-full'
                    : 'flex-1 min-h-[260px] w-full'
                  : isCompact
                  ? 'w-full h-[36dvh] min-h-[185px] max-h-[280px]'
                  : 'w-full h-[38dvh] min-h-[225px] max-h-[340px]'
              }`}
            >
              <MochiStudioPreview3D
                look={look}
                emote={studioEmote}
                lightingMood={lightingMood}
                cameraPreset={cameraPreset}
                presetTrigger={presetTrigger}
                forceShowWings={showWingsPreview || activeTab === 'wings' || previewWinxActive}
                wingRevealScale={previewWingScale}
                wingPartReveals={previewWingParts}
                wingPose={
                  !(merfolkUnlocked && (showMerfolkPreview || activeTab === 'merfolk' || previewMerfolkActive)) &&
                  (showWingsPreview || activeTab === 'wings' || previewWinxActive)
                    ? wingPose
                    : 'auto'
                }
                forceShowMerfolk={merfolkUnlocked && (showMerfolkPreview || activeTab === 'merfolk' || previewMerfolkActive)}
                merfolkRevealScale={merfolkUnlocked ? previewMerfolkScale : undefined}
                merfolkPartReveals={merfolkUnlocked ? previewMerfolkParts : undefined}
                transformGlowBoost={previewTxGlow}
                merfolkPose={merfolkUnlocked && (showMerfolkPreview || activeTab === 'merfolk' || previewMerfolkActive) ? merfolkPose : 'auto'}
                className="w-full h-full"
              />

              {/* Top Overlay: Quiet Nameplate & Expand Toggle (solid rgba, zero backdrop-blur) */}
              <div className="pointer-events-none absolute top-2 left-2 right-2 flex items-start justify-between gap-2">
                <div
                  className="px-2.5 py-1 rounded-lg max-w-[65%]"
                  style={{
                    background: 'rgba(13, 16, 28, 0.72)',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                  }}
                >
                  <div className="text-xs font-display font-bold text-white leading-tight truncate">
                    {look.name || 'Mochi'}
                  </div>
                  <div className="text-[10px] font-semibold text-white/80 leading-tight truncate">
                    {(() => {
                      const activePreset = OUTFIT_PRESETS.find(
                        (p) =>
                          p.top === resolvedOutfit.top &&
                          p.bottom === resolvedOutfit.bottom &&
                          p.layer === resolvedOutfit.layer &&
                          p.shoes === resolvedOutfit.shoes
                      );
                      if (activePreset) return activePreset.label.replace(/^[^a-zA-Z]+ /, '');
                      const topLabel = OUTFIT_TOP_OPTIONS.find((o) => o.id === resolvedOutfit.top)?.label.replace(/^[^a-zA-Z]+ /, '');
                      const botLabel = OUTFIT_BOTTOM_OPTIONS.find((o) => o.id === resolvedOutfit.bottom)?.label.replace(/^[^a-zA-Z]+ /, '');
                      const parts = [resolvedOutfit.top !== 'none' ? topLabel : null, resolvedOutfit.bottom !== 'none' ? botLabel : null].filter(Boolean);
                      return parts.length > 0 ? parts.join(' + ') : 'Custom Look';
                    })()}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    audio.noteSpeech?.(previewExpanded ? 66 : 78);
                    setPreviewExpanded((v) => !v);
                  }}
                  title={previewExpanded ? 'Return to styling panel' : 'Expand 3D character preview'}
                  className="pointer-events-auto px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold text-white hover:text-[#f0cf7b] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  style={{
                    background: 'rgba(13, 16, 28, 0.78)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                  }}
                >
                  {previewExpanded ? '⤡ Style' : '⤢ Inspect'}
                </button>
              </div>

              {/* Bottom Overlay: Quick Lighting Mood Swatches & Interaction Hint */}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 px-2 pb-1.5 pt-4 flex items-center justify-between gap-2"
                style={{
                  background: 'linear-gradient(to top, rgba(11, 14, 24, 0.65), transparent)',
                }}
              >
                <div className="pointer-events-auto flex items-center gap-1">
                  {(
                    [
                      ['day', '☀️', 'Daylight Stage'],
                      ['dawn', '🌅', 'Golden Hour Stage'],
                      ['starlight', '🌙', 'Starlight Stage'],
                      ['boutique', '💖', 'Boutique Velvet'],
                      ['sakura', '🌸', 'Sakura Stage'],
                    ] as const
                  ).map(([mood, icon, title]) => (
                    <button
                      key={mood}
                      type="button"
                      onClick={() => {
                        setLightingMood(mood);
                        applyLook({ studioBackdrop: mood }, false);
                      }}
                      title={title}
                      className={`w-6 h-6 rounded-md text-[11px] flex items-center justify-center transition-transform cursor-pointer active:scale-90 ${
                        lightingMood === mood
                          ? 'bg-[#e6c36e] text-[#14110a] ring-1 ring-white/80'
                          : 'bg-[#0d101c]/75 text-white hover:bg-[#1e243a]'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>

                <span className="hidden sm:inline text-[9.5px] font-semibold text-white/80 tracking-wide whitespace-nowrap">
                  Drag · Scroll · Double-click reset
                </span>
              </div>
            </div>

            {/* Compact Docked Studio Controls (keeps canvas large & unobstructed) */}
            <div className="flex flex-col gap-1.5 shrink-0">
              {/* Camera Presets */}
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['three_quarter', 'Full'],
                    ['front', 'Front'],
                    ['side', 'Side'],
                    ['back', 'Back'],
                    ['face', 'Face'],
                    ['hair_side', 'Hair'],
                    ['hair_back', 'Hair Back'],
                    ['outfit', 'Outfit'],
                    ['shoes', 'Shoes'],
                    ['companion', 'Buddy'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectCamera(key)}
                    className={`flex-1 min-w-[42px] py-1 px-1.5 rounded-md border text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      cameraPreset === key
                        ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a]'
                        : 'storybook-card hover:border-[#e6c36e] text-[var(--fg)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Emote / Flight / Underwater Pose Row + Random / Reset */}
              <div className="flex items-center gap-1">
                {merfolkUnlocked && (showMerfolkPreview || activeTab === 'merfolk' || previewMerfolkActive) ? (
                  <div className="flex-1 grid grid-cols-5 gap-1" role="group" aria-label="Underwater preview pose">
                    {(
                      [
                        ['float', 'Float'],
                        ['swim', 'Swim'],
                        ['glide', 'Glide'],
                        ['twirl', 'Spin'],
                        ['wave', 'Wave'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={merfolkPose === key}
                        onClick={() => {
                          audio.noteSpeech?.(key === 'swim' ? 76 : key === 'float' ? 69 : 72);
                          setMerfolkPose(key);
                        }}
                        className={`py-1 px-0.5 rounded-md border text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          merfolkPose === key
                            ? 'bg-linear-to-b from-[#0891b2] to-[#0369a1] border-[#67e8f9] text-white'
                            : 'storybook-card hover:border-[#38bdf8] text-[var(--fg)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                ) : showWingsPreview || activeTab === 'wings' || previewWinxActive ? (
                  <div className="flex-1 grid grid-cols-5 gap-1" role="group" aria-label="Flight preview pose">
                    {(
                      [
                        ['hover', 'Hover'],
                        ['fly', 'Fly'],
                        ['glide', 'Glide'],
                        ['twirl', 'Spin'],
                        ['wave', 'Wave'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={wingPose === key}
                        onClick={() => {
                          audio.noteSpeech?.(key === 'fly' ? 80 : key === 'glide' ? 76 : key === 'hover' ? 72 : 74);
                          setWingPose(key);
                          if (key === 'fly') selectCamera('side');
                          else if (key === 'glide') selectCamera('three_quarter');
                          else if (key === 'hover' || key === 'wave') selectCamera('front');
                        }}
                        className={`py-1 px-0.5 rounded-md border text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          wingPose === key
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a]'
                            : 'storybook-card hover:border-[#e6c36e] text-[var(--fg)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 grid grid-cols-5 gap-1">
                    {(
                      [
                        ['idle', 'Idle'],
                        ['walk', 'Walk'],
                        ['wave', 'Wave'],
                        ['twirl', 'Spin'],
                        ['dance', 'Dance'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStudioEmote(key)}
                        title={`Preview ${key}`}
                        className={`py-1 px-0.5 rounded-md border text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          studioEmote === key
                            ? 'bg-linear-to-b from-[#7a54cf] to-[#5837a6] border-[#a084ee] text-white'
                            : 'storybook-card hover:border-[#e6c36e] text-[var(--fg)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleRandomize}
                  title="Randomize character look"
                  className="py-1 px-2 rounded-md storybook-card hover:border-[#e6c36e] text-[var(--fg)] text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  🎲
                </button>
                <button
                  type="button"
                  onClick={handleResetLook}
                  title="Reset character look to default"
                  className="py-1 px-2 rounded-md storybook-card hover:border-[#e6c36e] text-[var(--fg)] text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  ↺
                </button>
              </div>

              {/* Compact Name + Saved Looks Row (shown on desktop or expanded view to keep mobile canvas tall) */}
              {(previewExpanded || !isCompact) && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={look.name}
                    onChange={(e) => applyLook({ name: e.target.value.slice(0, 12) }, false)}
                    placeholder="Mochi Name"
                    maxLength={12}
                    className="flex-1 min-w-0 font-display font-bold text-[11px] storybook-card focus:border-[#e6c36e] rounded-md px-2 py-1 text-[var(--fg)] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveSlot}
                    className="px-2 py-1 rounded-md bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] text-[10px] font-bold cursor-pointer hover:brightness-105 whitespace-nowrap shrink-0"
                  >
                    + Save ({savedSlots.length}/8)
                  </button>
                </div>
              )}

              {savedSlots.length > 0 && (previewExpanded || useSidePreview) && (
                <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5">
                  {savedSlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="inline-flex items-center rounded-md storybook-card overflow-hidden shrink-0"
                    >
                      <button
                        type="button"
                        onClick={() => applyLook(slot.look)}
                        className="px-2 py-0.5 text-[10px] font-bold text-[var(--fg)] hover:text-[#c89b3c] dark:hover:text-[#e6c36e] truncate max-w-24 cursor-pointer"
                        title={`Load ${slot.label}`}
                      >
                        {slot.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlot(slot.id)}
                        className="px-1 py-0.5 text-[10px] font-bold text-[#c89b3c] dark:text-[#e6c36e] hover:bg-black/15 cursor-pointer"
                        title="Delete saved look"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Category Tabs & Scrollable Content */}
          {!previewExpanded && (
          <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
            {/* Segmented Navigation Tabs */}
            <div className="flex storybook-well p-1 rounded-xl gap-1 w-full overflow-x-auto touch-pan-x select-none scrollbar-none shrink-0">
              {[
                ['body', 'Body'],
                ['hair', 'Hair Salon'],
                ['colors', 'Coat Dyes'],
                ['face', 'Face & Makeup'],
                ['outfits', 'Couture'],
                ['studio', 'Designer'],
                ['wings', 'Wings'],
                ['merfolk', merfolkUnlocked ? 'Merfolk' : `Merfolk 🔒`],
                ['style', 'Glam & Gear'],
                ['companions', 'Buddies'],
                ['music', 'Music'],
              ].map(([tabKey, label]) => {
                const isActive = activeTab === tabKey;
                return (
                  <button
                    key={tabKey}
                    onClick={() => {
                      audio.noteSpeech?.(80);
                      const nextTab = tabKey as typeof activeTab;
                      setActiveTab(nextTab);
                      if (nextTab === 'companions') {
                        selectCamera('companion');
                      } else if (nextTab === 'face') {
                        selectCamera('face');
                      } else if (nextTab === 'hair') {
                        selectCamera('hair_side');
                      } else if (nextTab === 'outfits' || nextTab === 'studio') {
                        selectCamera('outfit');
                      } else if (nextTab === 'wings') {
                        setShowWingsPreview(true);
                        selectCamera('back');
                      } else if (nextTab === 'merfolk') {
                        if (merfolkUnlocked) {
                          setShowMerfolkPreview(true);
                        } else {
                          setShowMerfolkPreview(false);
                        }
                        selectCamera('three_quarter');
                      } else if (cameraPreset === 'companion' || cameraPreset === 'shoes' || cameraPreset === 'face' || cameraPreset === 'hair_side' || cameraPreset === 'hair_back') {
                        selectCamera('three_quarter');
                      }
                    }}
                    className={`flex-1 min-h-[36px] py-1.5 px-2.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap text-center shrink-0 ${
                      isActive
                        ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] shadow-xs'
                        : 'text-[var(--fg)]/75 hover:text-[#c89b3c] dark:hover:text-[#e6c36e] hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Tab Panes Container */}
            <div className="flex-1 min-h-0 overflow-y-auto px-0.5 space-y-2.5 text-left overscroll-contain">
              {/* 1. Body Tab */}
              {activeTab === 'body' && (
                <div className="space-y-2.5">
                  <div className="storybook-card rounded-2xl p-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                      Heroes &amp; Species ({SPECIES_LIST.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SPECIES_LIST.map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => {
                            const nextHuman = isHumanSpecies(id);
                            const prevHuman = isHumanSpecies(look.sp);
                            const patch: Partial<PlayerLook> = { sp: id };
                            if (nextHuman && !prevHuman) {
                              if (!(HUMAN_SKIN_PALETTE as readonly string[]).includes(look.col)) {
                                patch.col = '#e6b99c';
                              }
                              if (!look.hair || look.hair === 'none') {
                                patch.hair = id === 'human_m' ? 'quiff' : 'long_wavy';
                                patch.hairCol = look.hairCol || '#4e3529';
                              }
                              if (!look.bodyType) {
                                patch.bodyType = id === 'human_m' ? 'athletic' : 'curvy';
                              }
                              patch.noseCol = '';
                              patch.pat = 0;
                            } else if (!nextHuman && prevHuman) {
                              if ((HUMAN_SKIN_PALETTE as readonly string[]).includes(look.col)) {
                                patch.col = '#ffb3c7';
                              }
                            } else if (nextHuman && id !== look.sp && (!look.hair || look.hair === 'short_crop' || look.hair === 'long_waves' || look.hair === 'quiff' || look.hair === 'long_wavy')) {
                              patch.hair = id === 'human_m' ? 'quiff' : 'long_wavy';
                              if (!look.bodyType || look.bodyType === 'curvy' || look.bodyType === 'athletic') {
                                patch.bodyType = id === 'human_m' ? 'athletic' : 'curvy';
                              }
                            }
                            applyLook(patch);
                          }}
                          className={`px-3 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                            look.sp === id
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Size & Fur Material Finish */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Body Size
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {SIZE_OPTIONS.map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => applyLook({ size: id })}
                            className={`px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                              (look.size || 'normal') === id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Coat Material Finish
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {COAT_FINISH_OPTIONS.map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => applyLook({ coatFinish: id })}
                            className={`px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                              (look.coatFinish || 'plush') === id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Body Type Build */}
                  <div className="storybook-card rounded-2xl p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Body Type &amp; Build
                      </span>
                      <span className="text-[10px] font-bold text-[#7c6184] dark:text-[#b8a5c4]">
                        Shapes shoulders, waist, hips &amp; limbs
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {BODY_TYPE_OPTIONS.map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => applyLook({ bodyType: id })}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                            (look.bodyType || 'balanced') === id
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Proportion Sliders */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        3D Silhouette Proportions
                      </span>
                      <button
                        onClick={() => applyLook({ chonk: 1, earScale: 1, tailScale: 1 })}
                        className="text-[10px] font-black text-[#9c7830] dark:text-[#e6c36e] hover:underline cursor-pointer"
                      >
                        Reset Sliders
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px] font-black text-[var(--fg)]">
                          <span>Mochi Chonk</span>
                          <span className="font-mono-num">{Math.round((look.chonk ?? 1) * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.85}
                          max={1.18}
                          step={0.01}
                          value={look.chonk ?? 1}
                          onChange={(e) => applyLook({ chonk: parseFloat(e.target.value) }, false)}
                          className="w-full accent-[#c89b3c] cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px] font-black text-[var(--fg)]">
                          <span>Ears / Horns</span>
                          <span className="font-mono-num">{Math.round((look.earScale ?? 1) * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.8}
                          max={1.35}
                          step={0.01}
                          value={look.earScale ?? 1}
                          onChange={(e) => applyLook({ earScale: parseFloat(e.target.value) }, false)}
                          className="w-full accent-[#c89b3c] cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[11px] font-black text-[var(--fg)]">
                          <span>Tail Fluff</span>
                          <span className="font-mono-num">{Math.round((look.tailScale ?? 1) * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.7}
                          max={1.45}
                          step={0.01}
                          value={look.tailScale ?? 1}
                          onChange={(e) => applyLook({ tailScale: parseFloat(e.target.value) }, false)}
                          className="w-full accent-[#c89b3c] cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Coat Patterns + Marking Dye */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Coat Pattern &amp; Markings (10)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PATTERN_OPTIONS.map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => applyLook({ pat: id })}
                          className={`px-3 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                            look.pat === id
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[var(--bd)]/55 flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mr-1">
                        Marking Dye:
                      </span>
                      <button
                        onClick={() => applyLook({ patCol: '' })}
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                          !look.patCol
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                            : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                        }`}
                      >
                        Auto
                      </button>
                      {PATTERN_COLOR_PALETTE.map((c) => (
                        <button
                          key={c}
                          onClick={() => applyLook({ patCol: c })}
                          className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                            look.patCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                      <input
                        type="color"
                        value={look.patCol || '#ffffff'}
                        onChange={(e) => applyLook({ patCol: e.target.value }, false)}
                        className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                        title="Custom Marking Color"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Hair Styling Studio Tab */}
              {activeTab === 'hair' && (
                <div className="space-y-2.5">
                  <div className="storybook-card rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1 storybook-well p-1 rounded-xl">
                      {(
                        [
                          ['all', 'All Cuts'],
                          ['afro', '☁️ Afro / Coily'],
                          ['male', '👔 Male'],
                          ['female', '👗 Female'],
                          ['unisex', '✨ Classic'],
                        ] as const
                      ).map(([filterKey, label]) => (
                        <button
                          key={filterKey}
                          onClick={() => setHairFilter(filterKey)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            hairFilter === filterKey
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] shadow-xs'
                              : 'text-[var(--fg)]/75 hover:text-[#9c7830] dark:hover:text-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          const pool = HAIR_OPTIONS.filter(
                            (h) =>
                              h.id !== 'none' &&
                              (hairFilter === 'all'
                                ? true
                                : hairFilter === 'afro'
                                ? isAfroHairId(h.id)
                                : h.style === hairFilter)
                          );
                          const pick = pool[Math.floor(Math.random() * pool.length)] || HAIR_OPTIONS[1];
                          const dye = HAIR_COLOR_PALETTE[Math.floor(Math.random() * HAIR_COLOR_PALETTE.length)];
                          applyLook({ hair: pick.id, hairCol: dye });
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:border-[#e6c36e] text-[var(--fg)] text-[11px] font-black transition-colors cursor-pointer whitespace-nowrap"
                      >
                        🎲 Random Cut
                      </button>
                      <button
                        onClick={() =>
                          applyLook({ hair: 'none', hairCol: '', hairTipCol: '', hairAcc: 'none', hairAccCol: '' })
                        }
                        className="px-2.5 py-1 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:border-[#e6c36e] text-[var(--fg)] text-[11px] font-black transition-colors cursor-pointer whitespace-nowrap"
                      >
                        ↺ Clear
                      </button>
                    </div>
                  </div>

                  <div className="storybook-card rounded-2xl p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Hairstyles ({HAIR_OPTIONS.length})
                      </span>
                      <span className="text-[10px] font-bold text-[#7c6184] dark:text-[#b8a5c4]">
                        Spring physics &amp; automatic hat clearance
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {HAIR_OPTIONS.filter((h) =>
                        hairFilter === 'all'
                          ? true
                          : h.id === 'none'
                          ? true
                          : hairFilter === 'afro'
                          ? isAfroHairId(h.id)
                          : h.style === hairFilter
                      ).map((h) => {
                        const isSelected = (look.hair || 'none') === h.id;
                        return (
                          <button
                            key={h.id}
                            onClick={() => applyLook({ hair: h.id })}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-[11px] font-black transition-all cursor-pointer truncate text-left ${
                              isSelected
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                            title={h.label}
                          >
                            {h.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Volume &amp; Fullness
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {HAIR_VOLUME_OPTIONS.map(([id, label]) => {
                          const active = (look.hairVol || 'natural') === id;
                          return (
                            <button
                              key={id}
                              onClick={() => applyLook({ hairVol: id })}
                              className={`min-h-[34px] px-2 py-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer truncate ${
                                active
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                  : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="storybook-card rounded-2xl p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                          Hair Fit
                        </span>
                        <span className="text-[10px] font-bold text-[#7c6184] dark:text-[#b8a5c4]">
                          {resolveHairFitGender(
                            look.hairFit,
                            look.sp,
                            look.hair,
                            look.wingGender === 'male' || look.wingGender === 'female'
                              ? look.wingGender
                              : look.merfolkGender === 'male' || look.merfolkGender === 'female'
                              ? look.merfolkGender
                              : undefined
                          ) === 'female'
                            ? 'Female shape'
                            : 'Male shape'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {HAIR_FIT_OPTIONS.map(([id, label]) => {
                          const active = (look.hairFit || 'auto') === id;
                          return (
                            <button
                              key={id}
                              onClick={() => applyLook({ hairFit: id })}
                              className={`min-h-[34px] px-2 py-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer truncate ${
                                active
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                  : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="storybook-card rounded-2xl p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Hair Texture
                      </span>
                      <span className="text-[10px] font-bold capitalize text-[#7c6184] dark:text-[#b8a5c4]">
                        {resolveHairTexture(look.hairTex, look.hair)} strand feel
                      </span>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                      {HAIR_TEXTURE_OPTIONS.map(([id, label]) => {
                        const active = (look.hairTex || 'auto') === id;
                        return (
                          <button
                            key={id}
                            onClick={() => applyLook({ hairTex: id })}
                            className={`min-h-[34px] px-2 py-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer truncate ${
                              active
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Root Hair Dye
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <button
                          onClick={() => applyLook({ hairCol: '' })}
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-black cursor-pointer ${
                            !look.hairCol
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          Auto Match
                        </button>
                        {HAIR_COLOR_PALETTE.map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ hairCol: c })}
                            className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                              look.hairCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                        <input
                          type="color"
                          value={resolveHairColor(look.hairCol, look.col)}
                          onChange={(e) => applyLook({ hairCol: e.target.value }, false)}
                          className="w-6 h-6 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                          title="Custom Hair Dye"
                        />
                      </div>
                    </div>

                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Ombré Tips &amp; Streaks
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <button
                          onClick={() => applyLook({ hairTipCol: '' })}
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-black cursor-pointer ${
                            !look.hairTipCol
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          Match Root
                        </button>
                        {HAIR_COLOR_PALETTE.map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ hairTipCol: c })}
                            className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                              look.hairTipCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                        <input
                          type="color"
                          value={look.hairTipCol || resolveHairColor(look.hairCol, look.col)}
                          onChange={(e) => applyLook({ hairTipCol: e.target.value }, false)}
                          className="w-6 h-6 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                          title="Custom Hair Highlight Color"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Multi-Tone Gradients */}
                  <div className="storybook-card rounded-2xl p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Multi-Tone Gradients
                      </span>
                      <span className="text-[10px] font-bold text-[#7c6184] dark:text-[#b8a5c4]">
                        3-stop color flow
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {HAIR_GRADIENT_OPTIONS.map((g) => {
                        const active = (look.hairGrad || 'none') === g.id;
                        const bgStyle =
                          g.id === 'none'
                            ? `linear-gradient(90deg, ${resolveHairColor(look.hairCol, look.col)}, ${look.hairTipCol || resolveHairColor(look.hairCol, look.col)})`
                            : `linear-gradient(90deg, ${g.root}, ${g.mid}, ${g.tip})`;
                        return (
                          <button
                            key={g.id}
                            onClick={() => {
                              const nextOmbre =
                                g.id !== 'none' && (!look.hairOmbre || look.hairOmbre === 'none')
                                  ? 'classic'
                                  : look.hairOmbre;
                              applyLook({ hairGrad: g.id, hairOmbre: nextOmbre });
                            }}
                            className={`p-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-linear-to-b from-[#d9b35f]/25 to-[#b58932]/20 border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] hover:border-[#e6c36e]'
                            }`}
                          >
                            <div className="h-2.5 w-full rounded-md mb-1 border border-black/10" style={{ background: bgStyle }} />
                            <div className="text-[10px] font-black truncate text-[var(--fg)]">{g.label}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Ombré Dyeing + Mid-Tone + Blend Height */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Ombré Dyeing
                      </span>
                      <span className="text-[10px] font-bold text-[#7c6184] dark:text-[#b8a5c4]">
                        Fade placement
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {HAIR_OMBRE_OPTIONS.map(([id, label, sub]) => {
                        const active = (look.hairOmbre || 'none') === id;
                        return (
                          <button
                            key={id}
                            onClick={() => applyLook({ hairOmbre: id })}
                            className={`px-2 py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            <div className="text-[10px] font-black truncate">{label}</div>
                            <div className={`text-[9px] truncate ${active ? 'text-[#2b200a]' : 'text-[#7c6184] dark:text-[#b8a5c4]'}`}>
                              {sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {(look.hairOmbre && look.hairOmbre !== 'none') || (look.hairGrad && look.hairGrad !== 'none') ? (
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] shrink-0">
                          Blend
                        </span>
                        <input
                          type="range"
                          min={0.2}
                          max={0.8}
                          step={0.02}
                          value={resolveHairOmbrePos(look.hairOmbrePos)}
                          onChange={(e) => applyLook({ hairOmbrePos: parseFloat(e.target.value) }, false)}
                          className="flex-1 accent-[#d9b35f] cursor-pointer"
                        />
                        <span className="text-[10px] font-black tabular-nums w-8 text-right text-[var(--fg)]">
                          {Math.round(resolveHairOmbrePos(look.hairOmbrePos) * 100)}%
                        </span>
                      </div>
                    ) : null}
                    {(!look.hairGrad || look.hairGrad === 'none') && look.hairOmbre && look.hairOmbre !== 'none' && (
                      <div className="pt-1 border-t border-[#d6c299]/40 dark:border-[#3e4866]/70">
                        <div className="text-[10px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-1.5">
                          Mid-Tone Blend
                        </div>
                        <div className="flex flex-wrap gap-1.5 items-center">
                          <button
                            onClick={() => applyLook({ hairMidCol: '' })}
                            className={`px-2 py-0.5 rounded-xl border text-[10px] font-black cursor-pointer ${
                              !look.hairMidCol
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            Auto
                          </button>
                          {HAIR_COLOR_PALETTE.map((c) => (
                            <button
                              key={c}
                              onClick={() => applyLook({ hairMidCol: c })}
                              className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                                look.hairMidCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                              }`}
                              style={{ backgroundColor: c }}
                              title={c}
                            />
                          ))}
                          <input
                            type="color"
                            value={look.hairMidCol || look.hairTipCol || resolveHairColor(look.hairCol, look.col)}
                            onChange={(e) => applyLook({ hairMidCol: e.target.value }, false)}
                            className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                            title="Custom Mid-Tone Color"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Braided Highlights */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Braided Highlights
                      </span>
                      <span className="text-[10px] font-bold text-[#7c6184] dark:text-[#b8a5c4]">
                        {resolveHairFitGender(
                          look.hairFit,
                          look.sp,
                          look.hair,
                          look.wingGender === 'male' || look.wingGender === 'female'
                            ? look.wingGender
                            : look.merfolkGender === 'male' || look.merfolkGender === 'female'
                            ? look.merfolkGender
                            : undefined
                        ) === 'female'
                          ? 'Female placement'
                          : 'Male placement'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {HAIR_BRAID_HL_OPTIONS.map(([id, label, sub]) => {
                        const active = (look.hairBraidHL || 'none') === id;
                        return (
                          <button
                            key={id}
                            onClick={() => applyLook({ hairBraidHL: id })}
                            className={`px-2 py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            <div className="text-[10px] font-black truncate">{label}</div>
                            <div className={`text-[9px] truncate ${active ? 'text-[#2b200a]' : 'text-[#7c6184] dark:text-[#b8a5c4]'}`}>
                              {sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {look.hairBraidHL && look.hairBraidHL !== 'none' && (
                      <div className="flex flex-wrap gap-1.5 items-center pt-1 border-t border-[#d6c299]/40 dark:border-[#3e4866]/70">
                        <button
                          onClick={() => applyLook({ hairBraidCol: '' })}
                          className={`px-2 py-0.5 rounded-xl border text-[10px] font-black cursor-pointer ${
                            !look.hairBraidCol
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          Auto
                        </button>
                        {BRAID_HIGHLIGHT_PALETTE.map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ hairBraidCol: c })}
                            className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                              look.hairBraidCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                        <input
                          type="color"
                          value={look.hairBraidCol || look.hairTipCol || '#f4d06f'}
                          onChange={(e) => applyLook({ hairBraidCol: e.target.value }, false)}
                          className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                          title="Custom Braid Highlight Color"
                        />
                      </div>
                    )}
                  </div>

                  {/* Hair Clips, Tiaras & Ribbons */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Hair Clips, Tiaras &amp; Bows ({HAIR_ACC_OPTIONS.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {HAIR_ACC_OPTIONS.map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => applyLook({ hairAcc: id })}
                          className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                            (look.hairAcc || 'none') === id
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[var(--bd)]/55 flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mr-1">
                        Clip Tone:
                      </span>
                      <button
                        onClick={() => applyLook({ hairAccCol: '' })}
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                          !look.hairAccCol
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                            : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                        }`}
                      >
                        Match Accent
                      </button>
                      {MAKEUP_PALETTE.slice(0, 10).map((c) => (
                        <button
                          key={c}
                          onClick={() => applyLook({ hairAccCol: c })}
                          className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                            look.hairAccCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Full Colors Studio Tab */}
              {activeTab === 'colors' && (
                <div className="space-y-2.5">
                  <div className="storybook-card rounded-2xl p-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                      {isHumanSpecies(look.sp) ? 'Natural Skin Tone' : 'Primary Fur / Coat Color'}
                    </div>
                    <div className="flex flex-wrap gap-1.5 items-center">
                      {(isHumanSpecies(look.sp) ? HUMAN_SKIN_PALETTE : COLOR_PALETTE).map((c) => (
                        <button
                          key={c}
                          onClick={() => applyLook({ col: c })}
                          className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                            look.col === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                      <input
                        type="color"
                        value={look.col}
                        onChange={(e) => applyLook({ col: e.target.value }, false)}
                        className="w-6 h-6 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                        title={isHumanSpecies(look.sp) ? 'Custom Skin Tone' : 'Custom Body Color'}
                      />
                    </div>
                  </div>

                  <div className="storybook-card rounded-2xl p-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                      Belly &amp; Muzzle Color
                    </div>
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <button
                        onClick={() => applyLook({ c2: '' })}
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-black cursor-pointer ${
                          look.c2 === ''
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                            : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                        }`}
                      >
                        Auto
                      </button>
                      {COLOR_PALETTE.map((c) => (
                        <button
                          key={c}
                          onClick={() => applyLook({ c2: c })}
                          className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                            look.c2 === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                      <input
                        type="color"
                        value={look.c2 || '#ffeef4'}
                        onChange={(e) => applyLook({ c2: e.target.value }, false)}
                        className="w-6 h-6 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                        title="Custom Belly Color"
                      />
                    </div>
                  </div>

                  <div className="storybook-card rounded-2xl p-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                      Pattern Marking Color
                    </div>
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <button
                        onClick={() => applyLook({ patCol: '' })}
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-black cursor-pointer ${
                          !look.patCol
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                            : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                        }`}
                      >
                        Auto
                      </button>
                      {PATTERN_COLOR_PALETTE.map((c) => (
                        <button
                          key={c}
                          onClick={() => applyLook({ patCol: c })}
                          className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                            look.patCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                      <input
                        type="color"
                        value={look.patCol || '#ffffff'}
                        onChange={(e) => applyLook({ patCol: e.target.value }, false)}
                        className="w-6 h-6 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                        title="Custom Pattern Dye"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Eye Iris Color
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <button
                          onClick={() => applyLook({ eyeCol: '' })}
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                            !look.eyeCol
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                          }`}
                        >
                          Classic
                        </button>
                        {EYE_COLOR_PALETTE.map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ eyeCol: c })}
                            className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                              look.eyeCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                        <input
                          type="color"
                          value={look.eyeCol || '#3b2a45'}
                          onChange={(e) => applyLook({ eyeCol: e.target.value }, false)}
                          className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                          title="Custom Eye Color"
                        />
                      </div>
                    </div>

                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Nose / Boop Color
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <button
                          onClick={() => applyLook({ noseCol: '' })}
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                            !look.noseCol
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                          }`}
                        >
                          Auto
                        </button>
                        {['#ff7aa8', '#ff9ebb', '#d94862', '#2a1d32', '#6e473b', '#ff9f29', '#ffd23f', '#7bd8ff'].map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ noseCol: c })}
                            className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                              look.noseCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                        <input
                          type="color"
                          value={look.noseCol || '#ff7aa8'}
                          onChange={(e) => applyLook({ noseCol: e.target.value }, false)}
                          className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                          title="Custom Nose Color"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Global Accent Color
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        {ACCENT_PALETTE.map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ ac: c })}
                            className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                              look.ac === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                        <input
                          type="color"
                          value={look.ac}
                          onChange={(e) => applyLook({ ac: e.target.value }, false)}
                          className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                          title="Custom Accent Color"
                        />
                      </div>
                    </div>

                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Independent Hat Dye
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <button
                          onClick={() => applyLook({ hatCol: '' })}
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                            !look.hatCol
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                          }`}
                        >
                          Match Accent
                        </button>
                        {ACCENT_PALETTE.slice(0, 10).map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ hatCol: c })}
                            className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                              look.hatCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b] shadow-sm' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                        <input
                          type="color"
                          value={look.hatCol || look.ac}
                          onChange={(e) => applyLook({ hatCol: e.target.value }, false)}
                          className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                          title="Custom Hat Color"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. Glam Makeup & Face Studio Tab */}
              {activeTab === 'face' && (
                <div className="space-y-2.5">
                  <div className="storybook-card rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Eye Expression ({EYE_OPTIONS.length})
                      </span>
                      <button
                        onClick={() => selectCamera('face')}
                        className="px-2.5 py-0.5 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:border-[#e6c36e] text-[var(--fg)] text-[10px] font-black cursor-pointer"
                      >
                        🔍 Close-Up Camera
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {EYE_OPTIONS.map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => applyLook({ eyes: id })}
                          className={`min-h-[36px] px-3 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                            look.eyes === id
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[var(--bd)]/55 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mr-1">
                          Left Iris:
                        </span>
                        <button
                          onClick={() => applyLook({ eyeCol: '' })}
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                            !look.eyeCol
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                          }`}
                        >
                          Auto
                        </button>
                        {EYE_COLOR_PALETTE.map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ eyeCol: c })}
                            className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                              look.eyeCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mr-1">
                          Right Odd-Eye:
                        </span>
                        <button
                          onClick={() => applyLook({ eyeCol2: '' })}
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                            !look.eyeCol2
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                          }`}
                        >
                          Match Left
                        </button>
                        {EYE_COLOR_PALETTE.map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ eyeCol2: c })}
                            className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                              look.eyeCol2 === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Beauty Salon: Eyeshadow, Eyeliner, Brows */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Beauty Salon · Eyeshadow, Eyeliner &amp; Brows
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3]">
                        Eyeshadow Palette
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {EYESHADOW_OPTIONS.map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => applyLook({ eyeshadow: id })}
                            className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                              (look.eyeshadow || 'none') === id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center pt-1">
                        {MAKEUP_PALETTE.map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ eyeshadowCol: c })}
                            className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                              look.eyeshadowCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--bd)]/55">
                      <div>
                        <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                          Eyeliner &amp; Lashes
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {EYELINER_OPTIONS.map(([id, label]) => (
                            <button
                              key={id}
                              onClick={() => applyLook({ eyeliner: id })}
                              className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                                (look.eyeliner || 'classic') === id
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                  : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                          Eyebrow Sculpt
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {BROW_OPTIONS.map(([id, label]) => (
                            <button
                              key={id}
                              onClick={() => applyLook({ browStyle: id })}
                              className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                                (look.browStyle || 'soft') === id
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                  : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Smile & Lipstick Gloss Studio */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Smile ({MOUTH_OPTIONS.length}) &amp; Lipstick / Gloss
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {MOUTH_OPTIONS.map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => applyLook({ mouth: id })}
                          className={`min-h-[36px] px-3 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                            look.mouth === id
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[var(--bd)]/55 space-y-1.5">
                      <div className="flex flex-wrap gap-1.5">
                        {LIP_STYLE_OPTIONS.map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => applyLook({ lipStyle: id })}
                            className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                              (look.lipStyle || 'none') === id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center pt-1">
                        {MAKEUP_PALETTE.slice(0, 12).map((c) => (
                          <button
                            key={c}
                            onClick={() => applyLook({ lipCol: c })}
                            className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                              look.lipCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                            }`}
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Cheek Blush & Face Gems / Decals */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Cheek Blush Style
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CHEEK_OPTIONS.map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => applyLook({ cheeks: id })}
                            className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                              (look.cheeks ?? 0) === id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        Face Gems, Freckles &amp; Decals
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {FACE_DECAL_OPTIONS.map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => applyLook({ faceDecal: id })}
                            className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                              (look.faceDecal || 'none') === id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. Outfits & Mix-and-Match Studio Tab */}
              {activeTab === 'outfits' && (
                <div className="space-y-3">
                  <div className="storybook-card rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 storybook-well p-1 rounded-xl">
                      {(
                        [
                          ['all', 'All Outfits'],
                          ['floor', 'Floor-Length'],
                          ['male', 'Male'],
                          ['female', 'Female'],
                          ['classic', 'Classic'],
                        ] as const
                      ).map(([filterKey, label]) => (
                        <button
                          key={filterKey}
                          onClick={() => setOutfitFilter(filterKey)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            outfitFilter === filterKey
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] shadow-xs'
                              : 'text-[var(--fg)]/75 hover:text-[#9c7830] dark:hover:text-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setActiveTab('studio')}
                        className="px-2.5 py-1 rounded-lg bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] text-[11px] font-black transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                      >
                        Design Your Own
                      </button>
                      <button
                        onClick={handleRandomMixOutfit}
                        className="px-2.5 py-1 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:border-[#e6c36e] text-[var(--fg)] text-[11px] font-black transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Mix &amp; Match
                      </button>
                      <button
                        onClick={() =>
                          applyLook({
                            out: 0,
                            outTop: 'none',
                            outBottom: 'none',
                            outLayer: 'none',
                            outShoes: 'none',
                            outCol1: '',
                            outCol2: '',
                            outCol3: '',
                            outFabricFinish: 'auto',
                            outHemScale: 1.0,
                            outFlareScale: 1.0,
                            outPatternScale: 1.0,
                            outNeckline: 'auto',
                            outSleeveCut: 'auto',
                          })
                        }
                        className="px-2.5 py-1 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:border-[#e6c36e] text-[var(--fg)] text-[11px] font-black transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {customDesigns.length > 0 && (
                    <div className="storybook-card rounded-2xl p-3">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                        My Custom Designs ({customDesigns.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {customDesigns.map((d) => (
                          <button
                            key={d.id}
                            onClick={() => handleEquipCustomDesign(d)}
                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                              look.customGarmentId === d.id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: d.col1 }}
                            />
                            <span className="truncate max-w-[140px]">{d.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Full Outfit Sets */}
                  <div className="storybook-card rounded-2xl p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Full Outfit Sets ({OUTFIT_PRESETS.length})
                      </span>
                      <span className="text-[10px] font-bold text-[#7c6184] dark:text-[#b8a5c4]">
                        Pick any look, then mix or customize in Designer
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {OUTFIT_PRESETS.filter((p) => {
                        if (outfitFilter === 'all') return true;
                        if (outfitFilter === 'floor') {
                          return FLOOR_LENGTH_BOTTOMS.has(p.bottom) || p.layer === 'royal_train';
                        }
                        return p.category === outfitFilter;
                      }).map((preset) => {
                        const isSelected =
                          resolvedOutfit.top === preset.top &&
                          resolvedOutfit.bottom === preset.bottom &&
                          resolvedOutfit.layer === preset.layer &&
                          resolvedOutfit.shoes === preset.shoes &&
                          (preset.id !== 0 || (look.out ?? 0) === 0);
                        return (
                          <button
                            key={preset.id}
                            onClick={() =>
                              applyLook({
                                out: preset.id,
                                outTop: preset.top,
                                outBottom: preset.bottom,
                                outLayer: preset.layer,
                                outShoes: preset.shoes,
                                outCol1: preset.defaultCol1,
                                outCol2: preset.defaultCol2,
                                outCol3: '',
                              })
                            }
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black transition-all cursor-pointer truncate text-left ${
                              isSelected
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                            title={preset.label}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mix & Match Layers */}
                  <div className="storybook-card rounded-2xl p-3 space-y-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Mix &amp; Match Studio
                    </div>

                    <div>
                      <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                        Tops &amp; Jackets
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {OUTFIT_TOP_OPTIONS.filter(
                          (item) =>
                            outfitFilter === 'all' ||
                            outfitFilter === 'classic' ||
                            outfitFilter === 'floor' ||
                            item.style === 'unisex' ||
                            item.style === outfitFilter
                        ).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => updateMixPiece({ outTop: item.id })}
                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                              resolvedOutfit.top === item.id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                        Pants, Shorts, Skirts &amp; Floor-Length Gowns
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {OUTFIT_BOTTOM_OPTIONS.filter((item) => {
                          if (outfitFilter === 'floor') return FLOOR_LENGTH_BOTTOMS.has(item.id) || item.id === 'none';
                          return (
                            outfitFilter === 'all' ||
                            outfitFilter === 'classic' ||
                            item.style === 'unisex' ||
                            item.style === outfitFilter
                          );
                        }).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => updateMixPiece({ outBottom: item.id })}
                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                              resolvedOutfit.bottom === item.id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                        Capes, Collars, Wings &amp; Packs
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {OUTFIT_LAYER_OPTIONS.filter(
                          (item) =>
                            outfitFilter === 'all' ||
                            outfitFilter === 'classic' ||
                            item.style === 'unisex' ||
                            item.style === outfitFilter
                        ).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => updateMixPiece({ outLayer: item.id })}
                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                              resolvedOutfit.layer === item.id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                        Footwear
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {OUTFIT_SHOE_OPTIONS.filter(
                          (item) =>
                            outfitFilter === 'all' ||
                            outfitFilter === 'classic' ||
                            item.style === 'unisex' ||
                            item.style === outfitFilter
                        ).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => updateMixPiece({ outShoes: item.id })}
                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                              resolvedOutfit.shoes === item.id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Couture Fabric Print Selector */}
                    <div>
                      <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                        Couture Fabric Pattern Print
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {OUT_PATTERN_OPTIONS.map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => applyLook({ outPattern: id })}
                            className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-black transition-all cursor-pointer whitespace-nowrap ${
                              (look.outPattern || 'solid') === id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 3-Channel Outfit Fabric Dye Swatches */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--bd)]/55">
                      <div>
                        <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                          Top &amp; Primary Fabric
                        </div>
                        <div className="flex flex-wrap gap-1 items-center">
                          <button
                            onClick={() => applyLook({ outCol1: '' })}
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                              !look.outCol1
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            Auto
                          </button>
                          {OUTFIT_COLOR_PALETTE.map((c) => (
                            <button
                              key={c}
                              onClick={() => applyLook({ outCol1: c })}
                              className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                                look.outCol1 === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                              }`}
                              style={{ backgroundColor: c }}
                              title={c}
                            />
                          ))}
                          <input
                            type="color"
                            value={resolvedOutfit.col1 || '#ff7aa8'}
                            onChange={(e) => applyLook({ outCol1: e.target.value }, false)}
                            className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                            title="Custom Primary Fabric"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                          Bottoms &amp; Trim
                        </div>
                        <div className="flex flex-wrap gap-1 items-center">
                          <button
                            onClick={() => applyLook({ outCol2: '' })}
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                              !look.outCol2
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            Auto
                          </button>
                          {OUTFIT_COLOR_PALETTE.map((c) => (
                            <button
                              key={c}
                              onClick={() => applyLook({ outCol2: c })}
                              className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                                look.outCol2 === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                              }`}
                              style={{ backgroundColor: c }}
                              title={c}
                            />
                          ))}
                          <input
                            type="color"
                            value={resolvedOutfit.col2 || '#ffffff'}
                            onChange={(e) => applyLook({ outCol2: e.target.value }, false)}
                            className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                            title="Custom Trim Color"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                          Belts, Packs &amp; Boots
                        </div>
                        <div className="flex flex-wrap gap-1 items-center">
                          <button
                            onClick={() => applyLook({ outCol3: '' })}
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                              !look.outCol3
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            Auto
                          </button>
                          {OUTFIT_COLOR_PALETTE.map((c) => (
                            <button
                              key={c}
                              onClick={() => applyLook({ outCol3: c })}
                              className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                                look.outCol3 === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                              }`}
                              style={{ backgroundColor: c }}
                              title={c}
                            />
                          ))}
                          <input
                            type="color"
                            value={resolvedOutfit.col3 || '#5c4338'}
                            onChange={(e) => applyLook({ outCol3: e.target.value }, false)}
                            className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                            title="Custom Boots & Belt Color"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 5b. Custom Clothes Creation & Design Studio Tab */}
              {activeTab === 'studio' && (
                <div className="space-y-3">
                  {/* Save & Name Bar */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Clothes Designer Studio
                      </span>
                      <span className="text-[10px] font-bold text-[#7c6184] dark:text-[#b8a5c4]">
                        Live changes on the 3D preview
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={designName}
                        onChange={(e) => setDesignName(e.target.value)}
                        maxLength={32}
                        placeholder="Name your creation (e.g. Moonlight Gala)..."
                        className="flex-1 min-w-[180px] min-h-[38px] px-3 rounded-xl border border-[#d6c299]/70 dark:border-[#3e4866] bg-[#fffaf2] dark:bg-[#1a1f31] text-xs font-bold text-[var(--fg)] placeholder:text-[var(--fg)]/45 focus:outline-none focus:border-[#d9b35f]"
                      />
                      <button
                        onClick={handleSaveCustomDesign}
                        className="min-h-[38px] px-4 rounded-xl bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] text-xs font-black cursor-pointer whitespace-nowrap shadow-xs"
                      >
                        Save Design
                      </button>
                    </div>
                    {designNotice && (
                      <div className="text-[11px] font-bold text-[#2f5d42] dark:text-[#7bd8a4]">
                        {designNotice}
                      </div>
                    )}
                    <div>
                      <div className="text-[10px] font-bold text-[#7c6184] dark:text-[#c7b4d3] mb-1.5">
                        Start from a silhouette template
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {DESIGNER_BLUEPRINTS.map((bp) => (
                          <button
                            key={bp.label}
                            onClick={() => applyLook(bp.patch)}
                            className="px-2.5 py-1 rounded-lg border border-[#d6c299]/60 dark:border-[#3e4866] bg-[#fffaf2] dark:bg-[#1a1f31] hover:border-[#e6c36e] text-[11px] font-black text-[var(--fg)] cursor-pointer whitespace-nowrap"
                          >
                            {bp.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Silhouette Tailoring & Sliders */}
                  <div className="storybook-card rounded-2xl p-3 space-y-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Cut &amp; Silhouette
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3]">
                          Top / Bodice
                        </span>
                        <select
                          value={resolvedOutfit.top}
                          onChange={(e) => updateMixPiece({ outTop: e.target.value })}
                          className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#d6c299]/70 dark:border-[#3e4866] bg-[#fffaf2] dark:bg-[#1a1f31] text-xs font-bold text-[var(--fg)]"
                        >
                          {OUTFIT_TOP_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3]">
                          Bottom / Skirt / Gown Length
                        </span>
                        <select
                          value={resolvedOutfit.bottom}
                          onChange={(e) => updateMixPiece({ outBottom: e.target.value })}
                          className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#d6c299]/70 dark:border-[#3e4866] bg-[#fffaf2] dark:bg-[#1a1f31] text-xs font-bold text-[var(--fg)]"
                        >
                          {OUTFIT_BOTTOM_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3]">
                          Outer Layer / Train / Cape
                        </span>
                        <select
                          value={resolvedOutfit.layer}
                          onChange={(e) => updateMixPiece({ outLayer: e.target.value })}
                          className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#d6c299]/70 dark:border-[#3e4866] bg-[#fffaf2] dark:bg-[#1a1f31] text-xs font-bold text-[var(--fg)]"
                        >
                          {OUTFIT_LAYER_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3]">
                          Footwear
                        </span>
                        <select
                          value={resolvedOutfit.shoes}
                          onChange={(e) => updateMixPiece({ outShoes: e.target.value })}
                          className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#d6c299]/70 dark:border-[#3e4866] bg-[#fffaf2] dark:bg-[#1a1f31] text-xs font-bold text-[var(--fg)]"
                        >
                          {OUTFIT_SHOE_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Neckline & Sleeve Cut */}
                    <div className="space-y-2 pt-1">
                      <div>
                        <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                          Neckline &amp; Collar Trim
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {NECKLINE_OPTIONS.map((n) => (
                            <button
                              key={n.id}
                              onClick={() => applyLook({ outNeckline: n.id })}
                              className={`px-2.5 py-1 rounded-xl border text-[11px] font-black cursor-pointer ${
                                (look.outNeckline || 'auto') === n.id
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                  : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                              }`}
                            >
                              {n.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                          Sleeve Cut
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {SLEEVE_CUT_OPTIONS.map((s) => (
                            <button
                              key={s.id}
                              onClick={() => applyLook({ outSleeveCut: s.id })}
                              className={`px-2.5 py-1 rounded-xl border text-[11px] font-black cursor-pointer ${
                                (look.outSleeveCut || 'auto') === s.id
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                  : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                              }`}
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Hem Length / Volume / Pattern Scale Sliders */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--bd)]/55">
                      <label className="block space-y-1">
                        <div className="flex justify-between text-[10px] font-black text-[#7c6184] dark:text-[#c7b4d3]">
                          <span>Hem Length</span>
                          <span className="tabular-nums">{Math.round((look.outHemScale ?? 1) * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.45}
                          max={1.05}
                          step={0.02}
                          value={look.outHemScale ?? 1}
                          onChange={(e) => applyLook({ outHemScale: parseFloat(e.target.value) }, false)}
                          className="w-full accent-[#c9a24b]"
                        />
                        <div className="flex justify-between text-[9px] text-[var(--fg)]/55">
                          <span>Mini</span>
                          <span>Floor</span>
                        </div>
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between text-[10px] font-black text-[#7c6184] dark:text-[#c7b4d3]">
                          <span>Skirt Fullness</span>
                          <span className="tabular-nums">{Math.round((look.outFlareScale ?? 1) * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.72}
                          max={1.45}
                          step={0.02}
                          value={look.outFlareScale ?? 1}
                          onChange={(e) => applyLook({ outFlareScale: parseFloat(e.target.value) }, false)}
                          className="w-full accent-[#c9a24b]"
                        />
                        <div className="flex justify-between text-[9px] text-[var(--fg)]/55">
                          <span>Sleek</span>
                          <span>Grand</span>
                        </div>
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between text-[10px] font-black text-[#7c6184] dark:text-[#c7b4d3]">
                          <span>Print Scale</span>
                          <span className="tabular-nums">{(look.outPatternScale ?? 1).toFixed(1)}x</span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={2.0}
                          step={0.1}
                          value={look.outPatternScale ?? 1}
                          onChange={(e) => applyLook({ outPatternScale: parseFloat(e.target.value) }, false)}
                          className="w-full accent-[#c9a24b]"
                        />
                        <div className="flex justify-between text-[9px] text-[var(--fg)]/55">
                          <span>Large</span>
                          <span>Fine</span>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Fabric Finish, Print & Color Studio */}
                  <div className="storybook-card rounded-2xl p-3 space-y-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Fabric Material, Print &amp; Colors
                    </div>

                    <div>
                      <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                        Fabric Finish
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {FABRIC_FINISH_OPTIONS.map((f) => (
                          <button
                            key={f.id}
                            onClick={() => applyLook({ outFabricFinish: f.id })}
                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-black cursor-pointer ${
                              (look.outFabricFinish || 'auto') === f.id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                        Print Pattern ({OUT_PATTERN_OPTIONS.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {OUT_PATTERN_OPTIONS.map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => applyLook({ outPattern: id })}
                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-black cursor-pointer ${
                              (look.outPattern || 'solid') === id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--bd)]/55">
                      {(
                        [
                          ['Primary Fabric', 'outCol1', resolvedOutfit.col1 || '#ff7aa8'],
                          ['Skirt / Secondary', 'outCol2', resolvedOutfit.col2 || '#ffffff'],
                          ['Belt / Boots / Trim', 'outCol3', resolvedOutfit.col3 || '#5c4338'],
                        ] as const
                      ).map(([label, key, val]) => (
                        <div key={key}>
                          <div className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mb-1">
                            {label}
                          </div>
                          <div className="flex flex-wrap gap-1 items-center">
                            {OUTFIT_COLOR_PALETTE.map((c) => (
                              <button
                                key={c}
                                onClick={() => applyLook({ [key]: c })}
                                className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                                  look[key] === c ? 'scale-110 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                                }`}
                                style={{ backgroundColor: c }}
                                title={c}
                              />
                            ))}
                            <input
                              type="color"
                              value={val}
                              onChange={(e) => applyLook({ [key]: e.target.value }, false)}
                              className="w-6 h-6 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Personal Saved Closet */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      My Saved Designs ({customDesigns.length})
                    </div>
                    {customDesigns.length === 0 ? (
                      <p className="text-xs text-[var(--fg)]/65">
                        Create an outfit above and click Save Design to keep it in your closet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {customDesigns.map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between gap-2 p-2 rounded-xl border border-[#d6c299]/60 dark:border-[#3e4866] bg-[#fffaf2] dark:bg-[#1a1f31]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="flex -space-x-1 shrink-0">
                                <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: d.col1 }} />
                                <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: d.col2 }} />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-black text-[var(--fg)] truncate">{d.name}</div>
                                <div className="text-[10px] text-[var(--fg)]/60 truncate">
                                  {d.fabricFinish !== 'auto' ? d.fabricFinish : 'cotton'} · {d.pattern}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => handleEquipCustomDesign(d)}
                                className="px-2.5 py-1 rounded-lg bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] text-[10px] font-black cursor-pointer"
                              >
                                Wear
                              </button>
                              <button
                                onClick={() => handleDeleteCustomDesign(d.id)}
                                className="px-2 py-1 rounded-lg border border-[#d6c299]/60 dark:border-[#3e4866] text-[10px] font-black text-[var(--fg)]/75 hover:text-rose-500 cursor-pointer"
                                title="Delete design"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 6. Eyewear, Jewelry, Hats, Magic Trails & Home Theme Tab */}
              {activeTab === 'style' && (
                <div className="space-y-2.5">
                  {/* Dedicated Eyewear Slot */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Eyewear &amp; Statement Shades ({EYEWEAR_OPTIONS.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {EYEWEAR_OPTIONS.map(([id, label]) => {
                        const activeEw = resolveEyewearId(look) === id;
                        return (
                          <button
                            key={id}
                            onClick={() =>
                              applyLook({
                                eyewear: id,
                                face: look.face === 1 || look.face === 2 ? 0 : look.face,
                              })
                            }
                            className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                              activeEw
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="pt-2 border-t border-[var(--bd)]/55 flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mr-1">
                        Frame / Lens Tint:
                      </span>
                      <button
                        onClick={() => applyLook({ eyewearCol: '' })}
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                          !look.eyewearCol
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                            : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                        }`}
                      >
                        Default
                      </button>
                      {EYEWEAR_COLOR_PALETTE.map((c) => (
                        <button
                          key={c}
                          onClick={() => applyLook({ eyewearCol: c })}
                          className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                            look.eyewearCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Neck Jewelry & Chokers */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Necklaces, Chokers &amp; Lockets ({NECK_ACC_OPTIONS.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {NECK_ACC_OPTIONS.map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => applyLook({ neckAcc: id })}
                          className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                            (look.neckAcc || 'none') === id
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[var(--bd)]/55 flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mr-1">
                        Gem &amp; Ribbon Color:
                      </span>
                      <button
                        onClick={() => applyLook({ jewelryCol: '' })}
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                          !look.jewelryCol
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                            : 'bg-[#fffaf2] dark:bg-[#1a1f31] text-[var(--fg)] border-[#d6c299]/55 dark:border-[#3e4866]'
                        }`}
                      >
                        Classic Gold
                      </button>
                      {ACCENT_PALETTE.slice(0, 10).map((c) => (
                        <button
                          key={c}
                          onClick={() => applyLook({ jewelryCol: c })}
                          className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                            look.jewelryCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="storybook-card rounded-2xl p-3 space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Hats &amp; Headwear ({HAT_OPTIONS.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {HAT_OPTIONS.map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => applyLook({ hat: id })}
                          className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                            look.hat === id
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[var(--bd)]/55 flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] font-black uppercase text-[#7c6184] dark:text-[#c7b4d3] mr-1">
                        Hat Dye:
                      </span>
                      <button
                        onClick={() => applyLook({ hatCol: '' })}
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-black cursor-pointer ${
                          !look.hatCol
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                            : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                        }`}
                      >
                        Match Accent
                      </button>
                      {ACCENT_PALETTE.slice(0, 12).map((c) => (
                        <button
                          key={c}
                          onClick={() => applyLook({ hatCol: c })}
                          className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                            look.hatCol === c ? 'scale-115 border-[#14110a] dark:border-[#f0cf7b]' : 'border-[var(--bd)]'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                      <input
                        type="color"
                        value={look.hatCol || look.ac}
                        onChange={(e) => applyLook({ hatCol: e.target.value }, false)}
                        className="w-5 h-5 rounded-full border border-[var(--bd)] cursor-pointer bg-transparent"
                        title="Custom Hat Dye"
                      />
                    </div>
                  </div>

                  <div className="storybook-card rounded-2xl p-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                      Magic Orbit Trails ({AURA_OPTIONS.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {AURA_OPTIONS.map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => applyLook({ aura: id })}
                          className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                            look.aura === id
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b]'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {onChangeDecorTheme && (
                    <div className="storybook-card rounded-2xl p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                          🏡 House Interior Theme
                        </span>
                        <span className="text-[10px] font-bold text-[#7c6184] dark:text-[#b8a5c4]">
                          Restyles every 3D room
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {HOUSE_DECOR_THEMES.map((theme) => (
                          <button
                            key={theme.id}
                            onClick={() => {
                              onChangeDecorTheme(theme.id);
                              audio.pop();
                            }}
                            title={theme.desc}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-left flex items-center gap-1.5 text-[11px] font-black transition-all cursor-pointer ${
                              cottageDecorTheme === theme.id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: theme.swatch }}
                            />
                            <span className="truncate">{theme.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 7. Adopted Companion Dossier & Selection Tab */}
              {activeTab === 'companions' && (
                <div className="space-y-3">
                  {/* Featured Selected Companion Field Guide */}
                  {activeCompanionDef ? (
                    <div className="storybook-card rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                            Companion Field Guide · {activeCompanionDef.origin}
                          </div>
                          <h3 className="font-display text-base sm:text-lg font-bold text-[var(--fg)] leading-tight mt-0.5">
                            {activeCompanionDef.icon} {activeCompanionDef.name}
                          </h3>
                          <div className="text-xs font-bold opacity-75">
                            Species: {activeCompanionDef.species}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="flex items-center gap-1 pr-1" title="Signature color palette">
                            {activeCompanionDef.palette.map((hex) => (
                              <span
                                key={hex}
                                className="w-3.5 h-3.5 rounded-full border border-black/25"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <button
                            onClick={() => selectCamera('companion')}
                            className="px-2.5 py-1 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:border-[#e6c36e] text-[10px] font-black text-[var(--fg)] cursor-pointer whitespace-nowrap"
                          >
                            🔍 Focus 3D
                          </button>
                          <button
                            onClick={() => setLightingMood(lightingMood === 'starlight' ? 'day' : 'starlight')}
                            className="px-2.5 py-1 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:border-[#e6c36e] text-[10px] font-black text-[var(--fg)] cursor-pointer whitespace-nowrap"
                          >
                            {lightingMood === 'starlight' ? '☀️ Daylight' : '🌙 Starlight'}
                          </button>
                        </div>
                      </div>

                      <p className="text-xs font-semibold leading-relaxed text-[var(--fg)]/90">
                        {activeCompanionDef.desc}
                      </p>

                      <div className="pt-2 border-t border-[var(--bd)]/55 space-y-1 text-[11px]">
                        <div className="text-[var(--fg)]/80">
                          <span className="font-black text-[#9c7830] dark:text-[#e6c36e]">Visual Details: </span>
                          <span className="font-semibold">{activeCompanionDef.anatomy}</span>
                        </div>
                        <div className="text-[var(--fg)]/80">
                          <span className="font-black text-[#2f8c56] dark:text-[#7be39f]">Meadow Perk: </span>
                          <span className="font-bold">{activeCompanionDef.perk}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="storybook-card rounded-2xl p-3.5 space-y-1">
                      <div className="text-sm font-black text-[var(--fg)]">
                        🚫 Exploring Solo
                      </div>
                      <p className="text-xs font-semibold opacity-75">
                        No companion is currently following you. Choose any buddy below to inspect their 3D model, species lore, and meadow perks.
                      </p>
                    </div>
                  )}

                  {/* Companion Roster */}
                  <div className="storybook-card rounded-2xl p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                        Adoptable Companions ({COMPANIONS_LIST.length})
                      </span>
                      <span className="text-[10px] font-bold opacity-70">
                        Drag 3D preview to spin your buddy 360°
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {COMPANIONS_LIST.map((comp) => {
                        const isSelected = activeCompanionId === comp.id;
                        return (
                          <button
                            key={comp.id}
                            onClick={() => {
                              applyLook({ companion: comp.id });
                              selectCamera('companion');
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                              isSelected
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                                : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black truncate">
                                {comp.icon} {comp.name}
                              </span>
                              <span className="flex items-center gap-0.5 shrink-0">
                                {comp.palette.map((hex) => (
                                  <span
                                    key={hex}
                                    className="w-2.5 h-2.5 rounded-full border border-black/20"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </span>
                            </div>
                            <div className={`text-[10px] font-extrabold truncate ${isSelected ? 'text-[#14110a]/80' : 'text-[#9c7830] dark:text-[#e6c36e]'}`}>
                              {comp.species} · {comp.origin.split('·')[0].trim()}
                            </div>
                            <div className={`text-[10px] font-semibold line-clamp-2 ${isSelected ? 'text-[#14110a]/85' : 'text-[var(--fg)]/75'}`}>
                              {comp.perk}
                            </div>
                          </button>
                        );
                      })}

                      <button
                        onClick={() => applyLook({ companion: 'none' })}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                          activeCompanionId === 'none'
                            ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                            : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                        }`}
                      >
                        <div className="text-xs font-black">🚫 No Companion</div>
                        <div className={`text-[10px] font-extrabold ${activeCompanionId === 'none' ? 'text-[#14110a]/80' : 'text-[var(--fg)]/65'}`}>
                          Solo Wanderer
                        </div>
                        <div className={`text-[10px] font-semibold ${activeCompanionId === 'none' ? 'text-[#14110a]/85' : 'text-[var(--fg)]/75'}`}>
                          Explore the meadows quietly on your own
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 7. Music & Save Tab */}
              {activeTab === 'music' && (
                <div className="space-y-3">
                  <div className="storybook-card rounded-2xl p-3">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] mb-2">
                      Background Music
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-left">
                      {MUSIC_TRACKS.map(([icon, name], idx) => (
                        <button
                          key={name}
                          onClick={() => onSelectTrack(idx)}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black transition-all cursor-pointer truncate ${
                            currentTrackIndex === idx
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] text-[#14110a] border-[#f0cf7b] shadow-xs'
                              : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[#d6c299]/55 dark:border-[#3e4866] text-[var(--fg)] hover:border-[#e6c36e]'
                          }`}
                          title={name}
                        >
                          {icon} {name.split('(')[0].trim()}
                        </button>
                      ))}
                    </div>

                    {/* Download Soundtrack to Device (.wav) */}
                    <div className="mt-3 p-3 rounded-2xl storybook-well space-y-2 text-left">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-black uppercase text-[#9c7830] dark:text-[#e6c36e]">
                            🎧 Download Official Soundtrack (.wav)
                          </div>
                          <div className="text-[10px] font-bold opacity-75">
                            Studio-mastered 44.1kHz stereo WAV renders saved straight to your device
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            handleDownloadTrack(currentTrackIndex >= 1 && currentTrackIndex <= 14 ? currentTrackIndex : 1)
                          }
                          disabled={downloadingIdx !== null}
                          className="px-3 py-1.5 rounded-lg bg-linear-to-b from-[#d9b35f] to-[#b58932] border border-[#f0cf7b] hover:brightness-105 text-[#14110a] text-xs font-black shadow-sm transition-transform active:scale-95 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                        >
                          {downloadingIdx !== null ? '⏳ Rendering...' : '⬇️ Download Current Track'}
                        </button>
                      </div>

                      {downloadMsg && (
                        <div className="px-2.5 py-1 rounded-lg bg-[#ffd23f]/25 border border-[#ffd23f] text-[11px] font-black text-center">
                          {downloadMsg}
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {MUSIC_TRACKS.slice(1, 15).map(([icon, name], i) => {
                          const trackNum = i + 1;
                          const shortName = name.split('(')[0].trim();
                          return (
                            <button
                              key={name}
                              onClick={() => handleDownloadTrack(trackNum)}
                              disabled={downloadingIdx !== null}
                              title={`Download ${name} (.wav)`}
                              className={`px-2 py-1.5 rounded-lg border text-[10px] font-black transition-all cursor-pointer truncate text-left disabled:opacity-50 ${
                                downloadingIdx === trackNum
                                  ? 'bg-[#2a7b4f] text-white border-[#46b077]'
                                  : 'bg-[#fffaf2] dark:bg-[#1a1f31] border-[var(--bd)] hover:border-[#e6c36e] text-[var(--fg)]'
                              }`}
                            >
                              ⬇️ {icon} {shortName}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Upload Custom Music */}
                    <div className="mt-2.5">
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-1.5 bg-[#fffaf2] dark:bg-[#1a1f31] hover:border-[#e6c36e] rounded-lg border border-[var(--bd)] text-[var(--fg)] text-xs font-black transition-colors cursor-pointer"
                      >
                        ➕ Upload Your Own Music (MP3, WAV, OGG)
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac"
                        multiple
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                      {audio.customTracks.length > 0 && (
                        <div className="text-[11px] font-bold text-[var(--fg)]/75 mt-1 truncate">
                          🎧 Playlist: {audio.customTracks.length} tracks loaded
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Save & Data Tools */}
                  <div className="storybook-card rounded-2xl p-3 space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                      Game Save Data
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      <button
                        onClick={onSave}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:bg-[#2a7b4f] hover:text-white hover:border-[#46b077] text-[var(--fg)] text-xs font-black transition-colors whitespace-nowrap cursor-pointer"
                      >
                        💾 Save Now
                      </button>
                      <button
                        onClick={onCopySaveCode}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:bg-[#296394] hover:text-white hover:border-[#539bd6] text-[var(--fg)] text-xs font-black transition-colors whitespace-nowrap cursor-pointer"
                      >
                        📋 Copy Code
                      </button>
                      <button
                        onClick={() => {
                          setConfirmResetOpen(false);
                          setLoadCodeOpen((v) => !v);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:bg-[#d9b35f] hover:text-[#14110a] hover:border-[#f0cf7b] text-[var(--fg)] text-xs font-black transition-colors whitespace-nowrap cursor-pointer"
                      >
                        📥 Load Code
                      </button>
                      <button
                        onClick={() => {
                          setLoadCodeOpen(false);
                          setConfirmResetOpen((v) => !v);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--bd)] bg-[#fffaf2] dark:bg-[#1a1f31] hover:bg-[#a63434] hover:text-white hover:border-[#d65c5c] text-[var(--fg)] text-xs font-black transition-colors whitespace-nowrap cursor-pointer"
                      >
                        🗑 Reset Save
                      </button>
                    </div>
                    {loadCodeOpen && (
                      <div className="flex gap-1.5 pt-1">
                        <input
                          type="text"
                          value={loadCodeText}
                          onChange={(e) => setLoadCodeText(e.target.value)}
                          placeholder="Paste your save code here..."
                          className="flex-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-[var(--bd)] bg-[var(--well)] text-[var(--fg)] outline-none focus:border-[#c89b3c]"
                        />
                        <button
                          onClick={() => {
                            if (loadCodeText.trim()) {
                              onLoadSaveCode(loadCodeText.trim());
                              setLoadCodeText('');
                              setLoadCodeOpen(false);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#2a7b4f] text-white text-xs font-black cursor-pointer hover:brightness-105"
                        >
                          Apply
                        </button>
                      </div>
                    )}
                    {confirmResetOpen && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-[#a63434]/15 border border-[#d65c5c] text-xs font-bold">
                        <span>Erase current slot and start a brand-new journey?</span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              setConfirmResetOpen(false);
                              onNewGame();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#a63434] text-white text-xs font-black cursor-pointer hover:brightness-105"
                          >
                            Yes, Start Fresh
                          </button>
                          <button
                            onClick={() => setConfirmResetOpen(false)}
                            className="px-2.5 py-1 rounded-lg storybook-well text-xs font-black cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Merfolk Underwater Form Customization Tab */}
              {activeTab === 'merfolk' && (() => {
                const curForm = resolveMerfolkForm(look);
                const curStyle = getMerfolkTailStyleDef(look.merfolkTailStyle);
                const curShape = look.merfolkTailShape || 'classic';
                const curOutfit = getMerfolkOutfitDef(look.merfolkOutfit, curForm);
                const curCol1 = look.merfolkTailCol1 || curStyle.defaultCol1;
                const curCol2 = look.merfolkTailCol2 || curStyle.defaultCol2;
                const curGlow = look.merfolkGlowCol || curStyle.defaultGlow;
                const curIrid = look.merfolkIridescent ?? curStyle.defaultIridescent;
                const curOpaque = Boolean(look.merfolkOpaqueTail);
                const curOutCol1 = look.merfolkOutfitCol1 || curOutfit.defaultCol1;
                const curOutCol2 = look.merfolkOutfitCol2 || curOutfit.defaultCol2;
                const curTxOn = look.merfolkTransformOn !== false;

                return (
                  <div className="space-y-2.5">
                    {!merfolkUnlocked && (
                      <div className="storybook-card rounded-2xl p-3.5 border border-[#38bdf8]/45 bg-[#0284c7]/10 space-y-1">
                        <div className="text-xs font-black uppercase tracking-wider text-[#0284c7] dark:text-[#7de0ff]">
                          Locked · Unlocks at Chapter {MERFOLK_UNLOCK_CHAPTER}
                        </div>
                        <p className="text-xs opacity-85 leading-snug">
                          You are currently in Chapter {currentChapter}. Early reef dives keep your legs and use your
                          breath meter (O₂) — reach Chapter {MERFOLK_UNLOCK_CHAPTER} to awaken your merfolk tail and
                          breathe freely underwater.
                        </p>
                      </div>
                    )}
                    <fieldset disabled={!merfolkUnlocked} className={`space-y-2.5 border-0 p-0 m-0 ${!merfolkUnlocked ? 'opacity-55 pointer-events-none select-none' : ''}`}>
                    {/* Preview Banner & Transform Replay */}
                    <div className="storybook-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-black uppercase tracking-wider text-[#0284c7] dark:text-[#67e8f9]">
                            {curStyle.icon} {curForm === 'male' ? 'Merman' : 'Mermaid'} · {curStyle.label}
                          </span>
                          <span className="text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border border-[#38bdf8]/40 bg-[#0284c7]/10 text-[#0284c7] dark:text-[#bae6fd]">
                            {getMerfolkStyleLore(curStyle.id).originRealm}
                          </span>
                        </div>
                        <p className="text-[11px] opacity-85 leading-snug">{curStyle.desc}</p>
                        <div className="text-[10.5px] leading-snug text-[#0369a1] dark:text-[#a5f3fc]">
                          <strong>{getMerfolkStyleLore(curStyle.id).lineageTitle}:</strong>{' '}
                          {getMerfolkStyleLore(curStyle.id).whyExists}
                        </div>
                        <p className="text-[10px] italic opacity-75 leading-snug">
                          {getMerfolkStyleLore(curStyle.id).loreText}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (!merfolkUnlocked) return;
                            audio.noteSpeech?.(78);
                            setShowMerfolkPreview((v) => !v);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                            merfolkUnlocked && showMerfolkPreview
                              ? 'bg-linear-to-b from-[#38bdf8] to-[#0284c7] border-[#bae6fd] text-white'
                              : 'storybook-well text-[var(--fg)]'
                          }`}
                        >
                          {merfolkUnlocked && showMerfolkPreview ? 'Tail Shown' : 'Show Tail'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!merfolkUnlocked) return;
                            audio.chime?.();
                            setShowMerfolkPreview(true);
                            setMerfolkPose('twirl');
                            setStudioEmote('twirl');
                            setPreviewMerfolkScale(0.05);
                            setPreviewMerfolkActive(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-linear-to-b from-[#0891b2] to-[#1e3a8a] border border-[#67e8f9] text-white text-[11px] font-black shadow-sm cursor-pointer hover:brightness-110"
                        >
                          Replay Transform
                        </button>
                      </div>
                    </div>

                    <p className="text-[10.5px] leading-snug px-1 text-[#0369a1]/90 dark:text-[#bae6fd]/85">
                      <strong>{TRANSFORMATION_ORIGIN_LORE.merfolkTitle}:</strong>{' '}
                      {TRANSFORMATION_ORIGIN_LORE.merfolkSummary}
                    </p>

                    {/* Underwater Pose Selection Toolbar */}
                    <div className="storybook-card rounded-2xl p-3 space-y-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#0284c7] dark:text-[#67e8f9]">
                        Animation Preview Pose
                      </div>
                      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Underwater animation poses">
                        {(
                          [
                            ['float', 'Float', '🫧'],
                            ['swim', 'Swim', '🌊'],
                            ['glide', 'Glide', '〰️'],
                            ['twirl', 'Spin', '🌀'],
                            ['wave', 'Wave', '👋'],
                          ] as const
                        ).map(([id, label, icon]) => {
                          const active = merfolkPose === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                audio.noteSpeech?.(id === 'swim' ? 76 : id === 'float' ? 69 : 72);
                                setShowMerfolkPreview(true);
                                setMerfolkPose(id);
                                if (id === 'swim') {
                                  selectCamera('side');
                                } else if (id === 'glide') {
                                  selectCamera('three_quarter');
                                } else if (id === 'float' || id === 'wave') {
                                  selectCamera('front');
                                }
                              }}
                              className={`py-2 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                                active
                                  ? 'bg-linear-to-b from-[#0891b2] to-[#0369a1] border-[#67e8f9] text-white shadow-sm'
                                  : 'storybook-well hover:border-[#38bdf8] text-[var(--fg)]'
                              }`}
                            >
                              <span aria-hidden="true" className="text-sm leading-none">{icon}</span>
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Form Selector: Auto / Mermaid / Merman */}
                    <div className="storybook-card rounded-2xl p-3 space-y-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#0284c7] dark:text-[#67e8f9]">
                        Underwater Form
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            ['auto', `Auto (${curForm === 'male' ? 'Merman' : 'Mermaid'})`],
                            ['female', 'Mermaid'],
                            ['male', 'Merman'],
                          ] as const
                        ).map(([id, label]) => {
                          const active = (look.merfolkGender || 'auto') === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                setShowMerfolkPreview(true);
                                applyLook({ merfolkGender: id });
                              }}
                              className={`py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap truncate ${
                                active
                                  ? 'bg-[#0284c7] border-[#7dd3fc] text-white'
                                  : 'storybook-well text-[var(--fg)] hover:border-[#38bdf8]'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Tail Styles & Fin Shapes */}
                    <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#0284c7] dark:text-[#67e8f9]">
                          Tail Styles
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            applyLook({
                              merfolkTailCol1: curStyle.defaultCol1,
                              merfolkTailCol2: curStyle.defaultCol2,
                              merfolkGlowCol: curStyle.defaultGlow,
                              merfolkIridescent: curStyle.defaultIridescent,
                            })
                          }
                          className="px-2 py-0.5 rounded-md storybook-well hover:border-[#38bdf8] text-[10px] font-bold cursor-pointer"
                        >
                          Use Style Colors
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {MERFOLK_TAIL_STYLES.map((st) => {
                          const active = curStyle.id === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => {
                                setShowMerfolkPreview(true);
                                applyLook({
                                  merfolkTailStyle: st.id,
                                  merfolkTailCol1: st.defaultCol1,
                                  merfolkTailCol2: st.defaultCol2,
                                  merfolkGlowCol: st.defaultGlow,
                                  merfolkIridescent: st.defaultIridescent,
                                });
                              }}
                              className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-bold cursor-pointer transition-colors truncate ${
                                active
                                  ? 'bg-[#0284c7]/20 border-[#38bdf8] text-[var(--fg)]'
                                  : 'storybook-well text-[var(--fg)] hover:border-[#38bdf8]/60'
                              }`}
                            >
                              {st.icon} {st.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[10.5px] font-bold opacity-80">Fluke Fin Shape</span>
                          <span className="text-[10px] opacity-75 italic">
                            {getMerfolkShapeLore(curShape).whyExists}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                          {MERFOLK_TAIL_SHAPES.map((sh) => {
                            const active = curShape === sh.id;
                            const sLore = getMerfolkShapeLore(sh.id);
                            return (
                              <button
                                key={sh.id}
                                type="button"
                                title={`${sLore.whyExists} ${sLore.craftNote}`}
                                onClick={() => {
                                  setShowMerfolkPreview(true);
                                  applyLook({ merfolkTailShape: sh.id });
                                }}
                                className={`px-2 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors truncate ${
                                  active
                                    ? 'bg-[#0284c7] border-[#7dd3fc] text-white'
                                    : 'storybook-well text-[var(--fg)]'
                                }`}
                              >
                                {sh.label}
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-[10px] opacity-70 leading-snug">
                          {getMerfolkShapeLore(curShape).craftNote}
                        </p>
                      </div>
                    </div>

                    {/* Tail Colors & Shimmer */}
                    <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {(
                          [
                            ['Scale Color', curCol1, 'merfolkTailCol1'],
                            ['Fin Tip Color', curCol2, 'merfolkTailCol2'],
                            ['Shimmer Glow', curGlow, 'merfolkGlowCol'],
                          ] as const
                        ).map(([label, val, field]) => (
                          <div key={field}>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[10.5px] font-bold">{label}</span>
                              <input
                                type="color"
                                value={val}
                                onChange={(e) => {
                                  setShowMerfolkPreview(true);
                                  applyLook({ [field]: e.target.value }, false);
                                }}
                                className="w-5 h-5 rounded border border-[var(--bd)] bg-transparent cursor-pointer"
                              />
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {MERFOLK_COLOR_SWATCHES.slice(0, 12).map((hex) => (
                                <button
                                  key={hex}
                                  type="button"
                                  aria-label={`${label} ${hex}`}
                                  onClick={() => {
                                    setShowMerfolkPreview(true);
                                    applyLook({ [field]: hex });
                                  }}
                                  className={`w-5 h-5 rounded-md border transition-transform cursor-pointer ${
                                    val.toLowerCase() === hex.toLowerCase()
                                      ? 'border-white scale-110 ring-1 ring-[#38bdf8]'
                                      : 'border-black/20 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <label className="flex items-center gap-2 text-[11px] font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={curIrid}
                            onChange={(e) => applyLook({ merfolkIridescent: e.target.checked })}
                            className="accent-[#0284c7]"
                          />
                          Iridescent Scale Sheen
                        </label>
                        <label className="flex items-center gap-2 text-[11px] font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={curOpaque}
                            onChange={(e) => {
                              setShowMerfolkPreview(true);
                              applyLook({ merfolkOpaqueTail: e.target.checked });
                            }}
                            className="accent-[#0284c7]"
                          />
                          Solid (Opaque) Tail & Fins
                        </label>
                        <label className="flex items-center gap-2 text-[11px] font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={curTxOn}
                            onChange={(e) => applyLook({ merfolkTransformOn: e.target.checked })}
                            className="accent-[#0284c7]"
                          />
                          Play Dive Transformation Sequence
                        </label>
                      </div>
                    </div>

                    {/* Underwater Outfits */}
                    <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#0284c7] dark:text-[#67e8f9]">
                        Underwater Outfits
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {MERFOLK_OUTFIT_OPTIONS.map((o) => {
                          const active = curOutfit.id === o.id;
                          return (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => {
                                setShowMerfolkPreview(true);
                                applyLook({
                                  merfolkOutfit: o.id,
                                  merfolkOutfitCol1: o.defaultCol1,
                                  merfolkOutfitCol2: o.defaultCol2,
                                });
                              }}
                              className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-bold cursor-pointer transition-colors truncate ${
                                active
                                  ? 'bg-[#0284c7]/20 border-[#38bdf8] text-[var(--fg)]'
                                  : 'storybook-well text-[var(--fg)] hover:border-[#38bdf8]/60'
                              }`}
                            >
                              {o.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        {(
                          [
                            ['Outfit Main Color', curOutCol1, 'merfolkOutfitCol1'],
                            ['Outfit Trim Color', curOutCol2, 'merfolkOutfitCol2'],
                          ] as const
                        ).map(([label, val, field]) => (
                          <div key={field}>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[10.5px] font-bold">{label}</span>
                              <input
                                type="color"
                                value={val}
                                onChange={(e) => applyLook({ [field]: e.target.value }, false)}
                                className="w-5 h-5 rounded border border-[var(--bd)] bg-transparent cursor-pointer"
                              />
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {MERFOLK_COLOR_SWATCHES.slice(0, 12).map((hex) => (
                                <button
                                  key={hex}
                                  type="button"
                                  aria-label={`${label} ${hex}`}
                                  onClick={() => applyLook({ [field]: hex })}
                                  className={`w-5 h-5 rounded-md border transition-transform cursor-pointer ${
                                    val.toLowerCase() === hex.toLowerCase()
                                      ? 'border-white scale-110 ring-1 ring-[#38bdf8]'
                                      : 'border-black/20 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    </fieldset>
                  </div>
                );
              })()}

              {/* Wings Customization Tab */}
              {activeTab === 'wings' && (() => {
                const curStyleDef = getWingStyleDef(look.wingStyle);
                const curShape = look.wingShape || 'classic';
                const curCol1 = look.wingCol1 || curStyleDef.defaultCol1;
                const curCol2 = look.wingCol2 || curStyleDef.defaultCol2;
                const curGlow = look.wingGlowCol || curStyleDef.defaultGlow;
                const curSize = look.wingSize ?? 1.0;
                const curOpacity = look.wingOpacity ?? curStyleDef.defaultOpacity;
                const curIridescent = look.wingIridescent ?? curStyleDef.defaultIridescent;
                const curTransformOn = look.wingTransformOn !== false;
                const curWingOutfitDef = getWingOutfitDef(look.wingOutfit, look.wingStyle);
                const curWingForm = resolveWingForm(look);
                const curWingGenderPref = look.wingGender || 'auto';
                const curWingOutCol1 = look.wingOutfitCol1 || curWingOutfitDef.defaultCol1;
                const curWingOutCol2 = look.wingOutfitCol2 || curWingOutfitDef.defaultCol2;
                const curWingOutfitOn = look.wingOutfitOn !== false;
                const curWingAccOn = look.wingAccOn !== false;
                const isWingOutfitAuto = !look.wingOutfit || look.wingOutfit === 'auto';

                return (
                  <div className="space-y-2.5">
                    {/* Top Actions & Preview Banner */}
                    <div className="storybook-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                            {curStyleDef.icon} {curStyleDef.label}
                          </span>
                          <span className="text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border border-[#e6c36e]/45 bg-[#e6c36e]/12 text-[#8a6820] dark:text-[#f5dfa4]">
                            {getWingStyleLore(curStyleDef.id).originRealm}
                          </span>
                        </div>
                        <p className="text-[11px] opacity-85 leading-snug">{curStyleDef.desc}</p>
                        <div className="text-[10.5px] leading-snug text-[#8a6820] dark:text-[#f2d488]">
                          <strong>{getWingStyleLore(curStyleDef.id).lineageTitle}:</strong>{' '}
                          {getWingStyleLore(curStyleDef.id).whyExists}
                        </div>
                        <p className="text-[10px] italic opacity-75 leading-snug">
                          {getWingStyleLore(curStyleDef.id).loreText}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => {
                            audio.noteSpeech?.(82);
                            setShowWingsPreview((v) => !v);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                            showWingsPreview
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a]'
                              : 'storybook-well text-[var(--fg)]'
                          }`}
                        >
                          {showWingsPreview ? '👁 Wings Shown' : '👁 Show Wings'}
                        </button>
                        <button
                          onClick={() => {
                            audio.chime?.();
                            setShowWingsPreview(true);
                            setStudioEmote('twirl');
                            setWingPose('twirl');
                            setPreviewWingScale(0.05);
                            setPreviewWinxActive(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-linear-to-b from-[#a855f7] to-[#6d28d9] border border-[#e9d5ff] text-white text-[11px] font-black shadow-sm cursor-pointer hover:brightness-110"
                        >
                          ✨ Replay Transform
                        </button>
                      </div>
                    </div>

                    <p className="text-[10.5px] leading-snug px-1 text-[#8a6820]/90 dark:text-[#f5dfa4]/85">
                      <strong>{TRANSFORMATION_ORIGIN_LORE.wingTitle}:</strong>{' '}
                      {TRANSFORMATION_ORIGIN_LORE.wingSummary}
                    </p>

                    {/* Flight Pose Selection Toolbar */}
                    <div className="storybook-card rounded-2xl p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                          Flight Preview Pose
                        </span>
                        <span className="text-[10px] font-semibold opacity-70 capitalize">
                          {wingPose === 'twirl' ? 'Spin' : wingPose}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Flight animation pose toolbar">
                        {(
                          [
                            ['hover', 'Hover', 'Gentle aerial hover beat'],
                            ['fly', 'Fly', 'Full cruising wing flight'],
                            ['glide', 'Glide', 'Wind-glider soar & bank'],
                            ['twirl', 'Spin', 'Joyful fluttering spin'],
                            ['wave', 'Wave', 'Friendly poised wave'],
                          ] as const
                        ).map(([id, label, desc]) => {
                          const active = wingPose === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              aria-pressed={active}
                              title={desc}
                              onClick={() => {
                                audio.noteSpeech?.(id === 'fly' ? 80 : id === 'glide' ? 76 : id === 'hover' ? 72 : 74);
                                setShowWingsPreview(true);
                                setWingPose(id);
                                if (id === 'fly') selectCamera('side');
                                else if (id === 'glide') selectCamera('three_quarter');
                                else if (id === 'hover' || id === 'wave') selectCamera('front');
                              }}
                              className={`py-2 px-1 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                                active
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a] shadow-sm'
                                  : 'storybook-well hover:border-[#e6c36e] text-[var(--fg)]'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 12 Wing Sets */}
                    <div className="storybook-card rounded-2xl p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                          Wing Sets (12 Styles)
                        </span>
                        <button
                          onClick={() => {
                            audio.noteSpeech?.(78);
                            applyLook({
                              wingCol1: curStyleDef.defaultCol1,
                              wingCol2: curStyleDef.defaultCol2,
                              wingGlowCol: curStyleDef.defaultGlow,
                              wingOpacity: curStyleDef.defaultOpacity,
                              wingIridescent: curStyleDef.defaultIridescent,
                            });
                          }}
                          className="px-2 py-0.5 rounded-md storybook-well hover:border-[#e6c36e] text-[10px] font-bold cursor-pointer"
                        >
                          Use Style Colors
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {WING_STYLE_OPTIONS.map((opt) => {
                          const isSelected = curStyleDef.id === opt.id;
                          return (
                            <button
                              key={opt.id}
                              onClick={() => {
                                audio.noteSpeech?.(84);
                                setShowWingsPreview(true);
                                applyLook({
                                  wingStyle: opt.id,
                                  wingCol1: opt.defaultCol1,
                                  wingCol2: opt.defaultCol2,
                                  wingGlowCol: opt.defaultGlow,
                                  wingOpacity: opt.defaultOpacity,
                                  wingIridescent: opt.defaultIridescent,
                                  ...(!look.wingOutfit || look.wingOutfit === 'auto'
                                    ? { wingOutfitCol1: undefined, wingOutfitCol2: undefined }
                                    : {}),
                                });
                              }}
                              className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a] shadow-xs'
                                  : 'storybook-well hover:border-[#e6c36e] text-[var(--fg)]'
                              }`}
                            >
                              <span className="text-lg shrink-0">{opt.icon}</span>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-black truncate">{opt.label}</div>
                                <div className="flex gap-1 mt-0.5">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/25"
                                    style={{ backgroundColor: opt.defaultCol1 }}
                                  />
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/25"
                                    style={{ backgroundColor: opt.defaultCol2 }}
                                  />
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/25"
                                    style={{ backgroundColor: opt.defaultGlow }}
                                  />
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Wing Lore Outfits & Accessories */}
                    <div className="storybook-card rounded-2xl p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] block">
                            Wing Outfit &amp; Lore Accessories ({curWingForm === 'male' ? '♂ Male Cut' : '♀ Female Cut'})
                          </span>
                          <p className="text-[10px] opacity-75 leading-snug">
                            {curWingOutfitDef.icon}{' '}
                            {curWingForm === 'male' ? curWingOutfitDef.maleLabel : curWingOutfitDef.femaleLabel} ·{' '}
                            {curWingForm === 'male' ? curWingOutfitDef.maleAccLabel : curWingOutfitDef.femaleAccLabel}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            aria-pressed={curWingOutfitOn}
                            onClick={() => {
                              audio.noteSpeech?.(78);
                              setShowWingsPreview(true);
                              applyLook({ wingOutfitOn: !curWingOutfitOn });
                            }}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                              curWingOutfitOn
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a]'
                                : 'storybook-well text-[var(--fg)]'
                            }`}
                          >
                            Outfit {curWingOutfitOn ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            aria-pressed={curWingAccOn}
                            onClick={() => {
                              audio.noteSpeech?.(80);
                              setShowWingsPreview(true);
                              applyLook({ wingAccOn: !curWingAccOn });
                            }}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                              curWingAccOn
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a]'
                                : 'storybook-well text-[var(--fg)]'
                            }`}
                          >
                            Accs {curWingAccOn ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5" role="group" aria-label="Wing outfit design cut">
                        <span className="text-[10px] font-bold opacity-75 mr-1">Design Cut:</span>
                        {(
                          [
                            ['auto', 'Auto'],
                            ['female', '♀ Female'],
                            ['male', '♂ Male'],
                          ] as const
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            aria-pressed={curWingGenderPref === id}
                            onClick={() => {
                              audio.noteSpeech?.(id === 'male' ? 68 : id === 'female' ? 76 : 72);
                              setShowWingsPreview(true);
                              applyLook({ wingGender: id });
                            }}
                            className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition-colors ${
                              curWingGenderPref === id
                                ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a]'
                                : 'storybook-well hover:border-[#e6c36e] text-[var(--fg)]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            audio.noteSpeech?.(82);
                            setShowWingsPreview(true);
                            applyLook({
                              wingOutfit: 'auto',
                              wingOutfitCol1: undefined,
                              wingOutfitCol2: undefined,
                              wingOutfitOn: true,
                              wingAccOn: true,
                            });
                          }}
                          className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                            isWingOutfitAuto
                              ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a]'
                              : 'storybook-well hover:border-[#e6c36e] text-[var(--fg)]'
                          }`}
                        >
                          <div className="text-[11px] font-black">✨ Match Wing Lore</div>
                          <div className={`text-[10px] ${isWingOutfitAuto ? 'opacity-85' : 'opacity-65'}`}>
                            Auto-pairs with active wings
                          </div>
                        </button>
                        {WING_OUTFIT_OPTIONS.map((o) => {
                          const active = look.wingOutfit === o.id;
                          return (
                            <button
                              key={o.id}
                              type="button"
                              title={curWingForm === 'male' ? o.maleDesc : o.femaleDesc}
                              onClick={() => {
                                audio.noteSpeech?.(78);
                                setShowWingsPreview(true);
                                applyLook({
                                  wingOutfit: o.id,
                                  wingOutfitCol1: o.defaultCol1,
                                  wingOutfitCol2: o.defaultCol2,
                                  wingOutfitOn: true,
                                  wingAccOn: true,
                                });
                              }}
                              className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                                active
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a]'
                                  : 'storybook-well hover:border-[#e6c36e] text-[var(--fg)]'
                              }`}
                            >
                              <span className="text-base shrink-0">{o.icon}</span>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-black truncate">
                                  {curWingForm === 'male' ? o.maleLabel : o.femaleLabel}
                                </div>
                                <div className="flex gap-1 mt-0.5">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/25"
                                    style={{ backgroundColor: o.defaultCol1 }}
                                  />
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/25"
                                    style={{ backgroundColor: o.defaultCol2 }}
                                  />
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-[var(--bd)]/35">
                        {(
                          [
                            ['Outfit Main Color', curWingOutCol1, 'wingOutfitCol1'],
                            ['Trim & Armor Color', curWingOutCol2, 'wingOutfitCol2'],
                          ] as const
                        ).map(([label, val, field]) => (
                          <div key={field} className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-bold">
                              <span>{label}</span>
                              <label className="inline-flex items-center gap-1 cursor-pointer font-mono uppercase opacity-80">
                                <span>{val}</span>
                                <input
                                  type="color"
                                  value={val}
                                  onChange={(e) => applyLook({ [field]: e.target.value }, false)}
                                  className="w-5 h-5 rounded border border-[var(--bd)] bg-transparent p-0 cursor-pointer"
                                />
                              </label>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {WING_COLOR_SWATCHES.slice(0, 12).map((hex) => (
                                <button
                                  key={hex}
                                  type="button"
                                  onClick={() => applyLook({ [field]: hex })}
                                  className={`w-4.5 h-4.5 rounded-md border cursor-pointer transition-transform ${
                                    val.toLowerCase() === hex.toLowerCase()
                                      ? 'border-white scale-110 ring-1 ring-[#e6c36e]'
                                      : 'border-black/20 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 6 Wing Shape Options */}
                    <div className="storybook-card rounded-2xl p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e]">
                          Wing Silhouette &amp; Shape
                        </span>
                        <span className="text-[10px] opacity-75 italic">
                          {getWingShapeLore(curShape).whyExists}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {WING_SHAPE_OPTIONS.map((sh) => {
                          const isSelected = curShape === sh.id;
                          const sLore = getWingShapeLore(sh.id);
                          return (
                            <button
                              key={sh.id}
                              title={`${sLore.whyExists} ${sLore.craftNote}`}
                              onClick={() => {
                                audio.noteSpeech?.(76);
                                applyLook({ wingShape: sh.id });
                              }}
                              className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-linear-to-b from-[#d9b35f] to-[#b58932] border-[#f0cf7b] text-[#14110a]'
                                  : 'storybook-well hover:border-[#e6c36e] text-[var(--fg)]'
                              }`}
                            >
                              <div className="text-[11px] font-black">{sh.label}</div>
                              <div className={`text-[10px] ${isSelected ? 'opacity-85' : 'opacity-65'}`}>
                                {sh.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3-Zone Color Studio (Full Custom Color Picker + Swatches) */}
                    <div className="storybook-card rounded-2xl p-3 space-y-3">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#9c7830] dark:text-[#e6c36e] block">
                        Wing Colors (All Shades)
                      </span>
                      {(
                        [
                          { key: 'wingCol1', label: 'Primary Wing', value: curCol1 },
                          { key: 'wingCol2', label: 'Trim, Bones & Tips', value: curCol2 },
                          { key: 'wingGlowCol', label: 'Vein Glow & Aura', value: curGlow },
                        ] as const
                      ).map((zone) => (
                        <div key={zone.key} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[var(--fg)]">{zone.label}</span>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[10px] font-mono font-bold uppercase opacity-85">
                              <span>{zone.value}</span>
                              <input
                                type="color"
                                value={zone.value}
                                onChange={(e) => applyLook({ [zone.key]: e.target.value }, false)}
                                className="w-6 h-6 rounded border border-[var(--bd)] cursor-pointer bg-transparent p-0"
                                title={`Pick any custom ${zone.label} color`}
                              />
                            </label>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {WING_COLOR_SWATCHES.map((hex) => {
                              const active = zone.value.toLowerCase() === hex.toLowerCase();
                              return (
                                <button
                                  key={hex}
                                  onClick={() => {
                                    audio.noteSpeech?.(72);
                                    applyLook({ [zone.key]: hex });
                                  }}
                                  title={hex}
                                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                                    active ? 'border-[#f0cf7b] scale-115 shadow-sm' : 'border-black/25 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Proportions, Sheerness & Magic Sequence Toggles */}
                    <div className="storybook-card rounded-2xl p-3 space-y-3">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-bold">
                          <span>Wingspan Size</span>
                          <span className="font-mono-num">{Math.round(curSize * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={72}
                          max={142}
                          value={Math.round(curSize * 100)}
                          onChange={(e) => applyLook({ wingSize: Number(e.target.value) / 100 }, false)}
                          className="w-full accent-[#c89b3c] cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-bold">
                          <span>Sheerness / Opacity</span>
                          <span className="font-mono-num">{Math.round(curOpacity * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={42}
                          max={98}
                          value={Math.round(curOpacity * 100)}
                          onChange={(e) => applyLook({ wingOpacity: Number(e.target.value) / 100 }, false)}
                          className="w-full accent-[#c89b3c] cursor-pointer"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                        <button
                          onClick={() => {
                            audio.noteSpeech?.(85);
                            applyLook({ wingIridescent: !curIridescent });
                          }}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                            curIridescent
                              ? 'bg-linear-to-r from-[#f472b6]/25 via-[#c084fc]/25 to-[#38bdf8]/25 border-[#e9d5ff] text-[var(--fg)]'
                              : 'storybook-well text-[var(--fg)]/75'
                          }`}
                        >
                          <span>🌈 Iridescent Shimmer</span>
                          <span className="text-[10px] font-black uppercase">{curIridescent ? 'ON' : 'OFF'}</span>
                        </button>
                        <button
                          onClick={() => {
                            audio.noteSpeech?.(85);
                            applyLook({ wingTransformOn: !curTransformOn });
                          }}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                            curTransformOn
                              ? 'bg-linear-to-r from-[#a855f7]/25 to-[#f59e0b]/25 border-[#f0cf7b] text-[var(--fg)]'
                              : 'storybook-well text-[var(--fg)]/75'
                          }`}
                        >
                          <span>✨ Transform on Takeoff</span>
                          <span className="text-[10px] font-black uppercase">{curTransformOn ? 'ON' : 'OFF'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
          )}
        </div>

        {/* Sticky Done Footer */}
        <div className="pt-2 border-t border-[var(--bd)]/55 w-full flex justify-center shrink-0">
          <button
            onClick={onClose}
            className="w-full sm:w-64 bg-linear-to-b from-[#d9b35f] to-[#b58932] hover:brightness-105 text-[#14110a] font-bold text-sm sm:text-base py-2 rounded-xl shadow-md transition-transform active:scale-95 cursor-pointer"
          >
            Done Customizing ✨
          </button>
        </div>
      </div>

      {previewWinxActive && (
        <WinxTransformOverlay
          look={look}
          destinationLabel="Studio Preview"
          onPhaseChange={(_phase, p) => {
            const ev = evaluateWingTransform(p, resolveWingForm(look), look.wingStyle);
            setPreviewWingScale(ev.parts.wings);
            setPreviewWingParts(ev.parts);
            setPreviewTxGlow(ev.glowBoost);
            if (ev.emote === 'twirl' || ev.emote === 'dance' || ev.emote === 'wave') {
              setStudioEmote(ev.emote);
            } else if (ev.emote === 'cheer') {
              setStudioEmote('wave');
            } else {
              setStudioEmote('idle');
            }
          }}
          onComplete={() => {
            setPreviewWinxActive(false);
            setPreviewWingScale(undefined);
            setPreviewWingParts(undefined);
            setPreviewTxGlow(undefined);
            setStudioEmote('idle');
          }}
          onSkip={() => {
            setPreviewWinxActive(false);
            setPreviewWingScale(undefined);
            setPreviewWingParts(undefined);
            setPreviewTxGlow(undefined);
            setStudioEmote('idle');
          }}
        />
      )}

      {previewMerfolkActive && (
        <MerfolkTransformOverlay
          look={look}
          onPhaseChange={(_phase, p) => {
            const ev = evaluateMerfolkTransform(p, resolveMerfolkForm(look), look.merfolkTailStyle);
            setPreviewMerfolkScale(ev.parts.tail);
            setPreviewMerfolkParts(ev.parts);
            setPreviewTxGlow(ev.glowBoost);
            if (ev.emote === 'twirl' || ev.emote === 'dance' || ev.emote === 'wave') {
              setStudioEmote(ev.emote);
            } else if (ev.emote === 'cheer') {
              setStudioEmote('wave');
            } else {
              setStudioEmote('idle');
            }
          }}
          onComplete={() => {
            setPreviewMerfolkActive(false);
            setPreviewMerfolkScale(undefined);
            setPreviewMerfolkParts(undefined);
            setPreviewTxGlow(undefined);
            setStudioEmote('idle');
          }}
          onSkip={() => {
            setPreviewMerfolkActive(false);
            setPreviewMerfolkScale(undefined);
            setPreviewMerfolkParts(undefined);
            setPreviewTxGlow(undefined);
            setStudioEmote('idle');
          }}
        />
      )}
    </div>
  );
};
