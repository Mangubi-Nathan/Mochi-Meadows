import React, { useState } from 'react';
import { CompanionId, PlayerLook } from '../game/engine';
import {
  SPECIES_LIST,
  COLOR_PALETTE,
  HUMAN_SKIN_PALETTE,
  isHumanSpecies,
  ACCENT_PALETTE,
  EYE_COLOR_PALETTE,
  CHEEK_OPTIONS,
  BODY_TYPE_OPTIONS,
  SIZE_OPTIONS,
  HAT_OPTIONS,
  EYE_OPTIONS,
  MOUTH_OPTIONS,
  PATTERN_OPTIONS,
  OUTFIT_PRESETS,
  OUTFIT_COLOR_PALETTE,
  HAIR_OPTIONS,
  HAIR_COLOR_PALETTE,
  HAIR_VOLUME_OPTIONS,
  HAIR_FIT_OPTIONS,
  HAIR_TEXTURE_OPTIONS,
  HAIR_GRADIENT_OPTIONS,
  HAIR_OMBRE_OPTIONS,
  HAIR_BRAID_HL_OPTIONS,
  BRAID_HIGHLIGHT_PALETTE,
  HAIR_ACC_OPTIONS,
  resolveHairColor,
  resolveHairFitGender,
  resolveHairTexture,
  isAfroHairId,
  resolveHairOmbrePos,
  AURA_OPTIONS,
  COMPANIONS_LIST,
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
  OutfitCategory,
  PieceStyle,
} from '../game/constants';
import {
  getWingStyleLore,
  getWingShapeLore,
  getMerfolkStyleLore,
  getMerfolkShapeLore,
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
import { useDeviceProfile } from '../game/useDeviceProfile';

interface CharacterCreatorModalProps {
  look: PlayerLook;
  onUpdateLook: (patch: Partial<PlayerLook>) => void;
  onComplete: (finalName: string) => void;
  onBackToTitle: () => void;
}

type CreatorTab = 'identity' | 'face_hair' | 'outfit' | 'wings_pet' | 'sea';

const STARTER_NAMES = [
  'Mochi',
  'Clover',
  'Sora',
  'Lumi',
  'Taro',
  'Kiki',
  'Hana',
  'Bramble',
  'Yuki',
  'Fern',
  'Nori',
  'Maple',
  'Wren',
  'Pebble',
  'Milo',
  'Zuri',
  'Aoi',
  'Biscuit',
];

const LIGHTING_OPTIONS: { id: StudioLightingMood; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'dawn', label: 'Dawn' },
  { id: 'starlight', label: 'Night' },
  { id: 'sakura', label: 'Blossom' },
];

const EMOTE_OPTIONS: { id: StudioEmote; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'wave', label: 'Wave' },
  { id: 'twirl', label: 'Twirl' },
  { id: 'dance', label: 'Dance' },
];

const CAMERA_OPTIONS: { id: StudioCameraPreset; label: string }[] = [
  { id: 'three_quarter', label: 'Full' },
  { id: 'face', label: 'Face' },
  { id: 'back', label: 'Back' },
  { id: 'companion', label: 'Pet' },
];

const HAIR_CAMERA_OPTIONS: { id: StudioCameraPreset; label: string }[] = [
  { id: 'three_quarter', label: 'Full' },
  { id: 'face', label: 'Front' },
  { id: 'hair_side', label: 'Side' },
  { id: 'hair_back', label: 'Back' },
];

function pickRandom<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export const CharacterCreatorModal: React.FC<CharacterCreatorModalProps> = ({
  look,
  onUpdateLook,
  onComplete,
  onBackToTitle,
}) => {
  const device = useDeviceProfile();
  const isWide = device.width >= 820 && !device.isPortraitViewport;
  const isShort = device.isShortHeight || device.isLandscapePhone;

  const [activeTab, setActiveTab] = useState<CreatorTab>('identity');
  const [nameInput, setNameInput] = useState<string>(look.name || 'Mochi');
  const [hairFilter, setHairFilter] = useState<'all' | PieceStyle | 'afro'>('all');
  const [outfitFilter, setOutfitFilter] = useState<'all' | OutfitCategory>('all');
  const [studioEmote, setStudioEmote] = useState<StudioEmote>('wave');
  const [lightingMood, setLightingMood] = useState<StudioLightingMood>(
    (look.studioBackdrop as StudioLightingMood) || 'day'
  );
  const [cameraPreset, setCameraPreset] = useState<StudioCameraPreset>('three_quarter');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [showWings, setShowWings] = useState(false);
  const [wingPose, setWingPose] = useState<WingPreviewPose>('hover');
  const [showMerfolk, setShowMerfolk] = useState(false);
  const [merfolkPose, setMerfolkPose] = useState<MerfolkPreviewPose>('float');

  const applyPatch = (patch: Partial<PlayerLook>) => {
    audio.noteSpeech?.(70);
    onUpdateLook(patch);
  };

  const focusCamera = (preset: StudioCameraPreset) => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  };

  const handleSelectTab = (tab: CreatorTab) => {
    audio.noteSpeech?.(74);
    setActiveTab(tab);
    if (tab === 'face_hair') {
      focusCamera('face');
      setShowWings(false);
      setShowMerfolk(false);
    } else if (tab === 'wings_pet') {
      setShowWings(true);
      setShowMerfolk(false);
      focusCamera('back');
    } else if (tab === 'sea') {
      setShowWings(false);
      setShowMerfolk(true);
      focusCamera('three_quarter');
    } else {
      setShowWings(false);
      setShowMerfolk(false);
      focusCamera('three_quarter');
    }
  };

  const handleShuffleName = () => {
    const candidates = STARTER_NAMES.filter((n) => n !== nameInput.trim());
    const next = pickRandom(candidates.length > 0 ? candidates : STARTER_NAMES);
    setNameInput(next);
    applyPatch({ name: next });
  };

  const handleRandomize = () => {
    audio.chime();
    const spEntry = pickRandom(SPECIES_LIST);
    const sp = spEntry[0];
    const isHuman = isHumanSpecies(sp);
    const col = isHuman ? pickRandom(HUMAN_SKIN_PALETTE) : pickRandom(COLOR_PALETTE);
    const ac = pickRandom(ACCENT_PALETTE);
    const hairOpt = pickRandom(HAIR_OPTIONS);
    const outfit = pickRandom(OUTFIT_PRESETS);
    const wing = pickRandom(WING_STYLE_OPTIONS);
    const wingShape = pickRandom(WING_SHAPE_OPTIONS);
    const comp = pickRandom(COMPANIONS_LIST);
    const eye = pickRandom(EYE_OPTIONS);
    const eyeCol = pickRandom(EYE_COLOR_PALETTE);
    const mouth = pickRandom(MOUTH_OPTIONS);
    const cheek = pickRandom(CHEEK_OPTIONS);
    const hat = pickRandom(HAT_OPTIONS);
    const body = pickRandom(BODY_TYPE_OPTIONS);
    const size = pickRandom(SIZE_OPTIONS);
    const pat = isHuman ? 0 : pickRandom(PATTERN_OPTIONS)[0];
    const aura = pickRandom(AURA_OPTIONS);

    onUpdateLook({
      sp,
      col,
      c2: '',
      ac,
      pat,
      bodyType: body[0] as PlayerLook['bodyType'],
      size: size[0] as PlayerLook['size'],
      hair: hairOpt.id,
      hairCol: pickRandom(HAIR_COLOR_PALETTE),
      hairTipCol: Math.random() < 0.35 ? pickRandom(HAIR_COLOR_PALETTE) : '',
      hairVol: pickRandom(['sleek', 'natural', 'natural', 'full', 'lush'] as const),
      hairFit: 'auto',
      hairTex: 'auto',
      hairGrad: Math.random() < 0.3 ? pickRandom(HAIR_GRADIENT_OPTIONS).id : 'none',
      hairOmbre: Math.random() < 0.35 ? pickRandom(['classic', 'dip', 'balayage', 'halo'] as const) : 'none',
      hairOmbrePos: 0.52,
      hairMidCol: '',
      hairBraidHL: Math.random() < 0.25 ? pickRandom(['temple_pair', 'side_accent', 'crown_halo', 'viking_rows', 'beaded_plaits'] as const) : 'none',
      hairBraidCol: '',
      eyes: eye[0],
      eyeCol,
      mouth: mouth[0],
      cheeks: cheek[0],
      hat: hat[0],
      out: outfit.id,
      outTop: outfit.top,
      outBottom: outfit.bottom,
      outLayer: outfit.layer,
      outShoes: outfit.shoes,
      outCol1: outfit.defaultCol1 || pickRandom(OUTFIT_COLOR_PALETTE),
      outCol2: outfit.defaultCol2 || pickRandom(OUTFIT_COLOR_PALETTE),
      aura: aura[0],
      wingStyle: wing.id,
      wingShape: wingShape.id,
      wingCol1: wing.defaultCol1,
      wingCol2: wing.defaultCol2,
      wingGlowCol: wing.defaultGlow,
      wingOpacity: wing.defaultOpacity,
      wingIridescent: wing.defaultIridescent,
      companion: comp.id as CompanionId,
    });
    setStudioEmote('twirl');
  };

  const handleConfirm = () => {
    const cleaned = nameInput.trim().slice(0, 20) || 'Mochi';
    audio.chime();
    onUpdateLook({ name: cleaned, studioBackdrop: lightingMood });
    onComplete(cleaned);
  };

  const speciesEntry = SPECIES_LIST.find((s) => s[0] === look.sp) || SPECIES_LIST[2];
  const speciesLabel = speciesEntry[1].replace(/^[^\s]+\s/, '');
  const outfitPreset = OUTFIT_PRESETS.find((o) => o.id === look.out) || OUTFIT_PRESETS[0];
  const outfitLabel = outfitPreset.label.replace(/^[^\s]+\s/, '');
  const companionDef = COMPANIONS_LIST.find((c) => c.id === (look.companion || 'gloom')) || COMPANIONS_LIST[0];
  const wingDef = getWingStyleDef(look.wingStyle);
  const activeColorPalette = isHumanSpecies(look.sp) ? HUMAN_SKIN_PALETTE : COLOR_PALETTE;

  const filteredHairs = HAIR_OPTIONS.filter((h) =>
    hairFilter === 'all' ? true : hairFilter === 'afro' ? isAfroHairId(h.id) : h.style === hairFilter
  );
  const filteredOutfits = OUTFIT_PRESETS.filter((o) => outfitFilter === 'all' || o.category === outfitFilter);
  const fallbackHairForm =
    look.wingGender === 'male' || look.wingGender === 'female'
      ? look.wingGender
      : look.merfolkGender === 'male' || look.merfolkGender === 'female'
      ? look.merfolkGender
      : undefined;
  const activeHairFit = resolveHairFitGender(look.hairFit, look.sp, look.hair, fallbackHairForm);
  const activeCameraOptions = activeTab === 'face_hair' ? HAIR_CAMERA_OPTIONS : CAMERA_OPTIONS;

  const previewLook: PlayerLook = {
    ...look,
    name: nameInput.trim() || 'Mochi',
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col overflow-hidden select-none"
      style={{ background: 'var(--season-modal-bg)', color: 'var(--fg)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Character Creation"
    >
      <div className={`flex-1 min-h-0 flex ${isWide ? 'flex-row' : 'flex-col'}`}>
        {/* Live 3D Character Stage */}
        <section
          className={`relative min-h-0 min-w-0 shrink-0 ${
            isWide ? 'w-[48%] lg:w-[52%] h-full' : isShort ? 'h-[36vh]' : 'h-[38vh]'
          } border-[var(--bd)]/60 ${isWide ? 'border-r' : 'border-b'}`}
        >
          <MochiStudioPreview3D
            look={previewLook}
            emote={studioEmote}
            lightingMood={lightingMood}
            cameraPreset={cameraPreset}
            presetTrigger={presetTrigger}
            forceShowWings={showWings}
            wingPose={showWings && !showMerfolk ? wingPose : 'auto'}
            forceShowMerfolk={showMerfolk}
            merfolkPose={showMerfolk ? merfolkPose : 'auto'}
            className="w-full h-full"
          />

          {/* Top-left quiet nameplate over stage scrim */}
          <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-start justify-between gap-3">
            <div
              className="px-3.5 py-2 rounded-xl"
              style={{
                background: 'rgba(13, 14, 23, 0.54)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
              }}
            >
              <div className="font-display text-base sm:text-lg font-bold leading-tight text-white truncate max-w-[240px]">
                {nameInput.trim() || 'Mochi'}
              </div>
              <div className="text-[11px] text-white/75 mt-0.5 whitespace-nowrap">
                {speciesLabel}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {outfitLabel}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                audio.noteSpeech?.(64);
                onBackToTitle();
              }}
              className="pointer-events-auto px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold text-white/90 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              style={{
                background: 'rgba(13, 14, 23, 0.54)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
              }}
            >
              Back to Title
            </button>
          </div>

          {/* Bottom stage controls: camera, pose, lighting, wings */}
          <div
            className="absolute inset-x-0 bottom-0 p-3 flex flex-wrap items-end justify-between gap-2 pointer-events-none"
            style={{
              background: 'linear-gradient(to top, rgba(10, 12, 20, 0.72), rgba(10, 12, 20, 0.25) 60%, transparent)',
            }}
          >
            <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/12">
              {activeCameraOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    audio.noteSpeech?.(68);
                    focusCamera(opt.id);
                  }}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    cameraPreset === opt.id ? 'bg-white text-slate-900' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  audio.noteSpeech?.(76);
                  setShowWings((prev) => !prev);
                }}
                className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  showWings ? 'bg-[#e6c36e] text-[#17120a]' : 'text-white/80 hover:text-white'
                }`}
              >
                Wings
              </button>
            </div>

            {showMerfolk ? (
              <div
                className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl bg-cyan-950/75 border border-cyan-300/35"
                role="group"
                aria-label="Underwater animation poses"
              >
                {(
                  [
                    ['float', 'Float'],
                    ['swim', 'Swim'],
                    ['glide', 'Glide'],
                    ['twirl', 'Spin'],
                    ['wave', 'Wave'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={merfolkPose === id}
                    onClick={() => {
                      audio.noteSpeech?.(id === 'swim' ? 76 : id === 'float' ? 69 : 72);
                      setMerfolkPose(id);
                      if (id === 'swim') focusCamera('side');
                      else if (id === 'glide') focusCamera('three_quarter');
                    }}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      merfolkPose === id
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-cyan-50/85 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : showWings ? (
              <div
                className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl bg-amber-950/75 border border-amber-300/35"
                role="group"
                aria-label="Flight animation poses"
              >
                {(
                  [
                    ['hover', 'Hover'],
                    ['fly', 'Fly'],
                    ['glide', 'Glide'],
                    ['twirl', 'Spin'],
                    ['wave', 'Wave'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={wingPose === id}
                    onClick={() => {
                      audio.noteSpeech?.(id === 'fly' ? 80 : id === 'glide' ? 76 : id === 'hover' ? 72 : 74);
                      setWingPose(id);
                      if (id === 'fly') focusCamera('side');
                      else if (id === 'glide') focusCamera('three_quarter');
                      else if (id === 'hover' || id === 'wave') focusCamera('front');
                    }}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      wingPose === id
                        ? 'bg-[#e6c36e] text-[#17120a]'
                        : 'text-amber-50/85 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="pointer-events-auto hidden sm:flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/12">
                {EMOTE_OPTIONS.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => {
                      audio.noteSpeech?.(70);
                      setStudioEmote(em.id);
                    }}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      studioEmote === em.id ? 'bg-white/22 text-white' : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {em.label}
                  </button>
                ))}
              </div>
            )}

            <div className="pointer-events-auto hidden md:flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/12">
              {LIGHTING_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    audio.noteSpeech?.(66);
                    setLightingMood(m.id);
                  }}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    lightingMood === m.id ? 'bg-white/22 text-white' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right Customization Panel */}
        <section className="flex-1 min-h-0 min-w-0 flex flex-col">
          {/* Header & Name Field */}
          <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-[var(--bd)]/60 shrink-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1
                  className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Create Your Character
                </h1>
                <p className="text-xs sm:text-[13px] mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  Customize your look before your story begins in Mochi Hamlet.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRandomize}
                className="px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold border border-[var(--bd)] hover:border-[var(--ac-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                style={{ background: 'var(--season-card-bg)', color: 'var(--fg)' }}
              >
                Randomize
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <label htmlFor="creator-name-input" className="text-xs font-semibold shrink-0" style={{ color: 'var(--fg-muted)' }}>
                Name
              </label>
              <input
                id="creator-name-input"
                type="text"
                maxLength={20}
                value={nameInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setNameInput(val);
                  onUpdateLook({ name: val.trim() || 'Mochi' });
                }}
                placeholder="Enter your name"
                className="flex-1 min-w-0 px-3 py-2 min-h-[40px] rounded-lg text-sm font-semibold border border-[var(--bd)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c89b3c]"
                style={{ background: 'var(--season-well-bg)', color: 'var(--fg)' }}
              />
              <button
                type="button"
                onClick={handleShuffleName}
                className="px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold border border-[var(--bd)] hover:border-[var(--ac-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                style={{ background: 'var(--season-card-bg)', color: 'var(--fg)' }}
              >
                Shuffle
              </button>
            </div>

            {/* Category Tabs */}
            <div
              className="mt-3 grid grid-cols-5 gap-1 p-1 rounded-xl border border-[var(--bd)]/55"
              style={{ background: 'var(--season-well-bg)' }}
              role="tablist"
              aria-label="Character customization categories"
            >
              {(
                [
                  ['identity', 'Identity'],
                  ['face_hair', 'Face'],
                  ['outfit', 'Outfit'],
                  ['wings_pet', 'Wings'],
                  ['sea', 'Sea'],
                ] as [CreatorTab, string][]
              ).map(([tabId, label]) => (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tabId}
                  onClick={() => handleSelectTab(tabId)}
                  className={`py-2 px-2 min-h-[38px] rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap truncate ${
                    activeTab === tabId
                      ? 'bg-[#c89b3c] text-[#15110a] shadow-xs'
                      : 'hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                  style={activeTab === tabId ? undefined : { color: 'var(--fg)' }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Customization Controls */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 space-y-5">
            {activeTab === 'identity' && (
              <>
                <section>
                  <div className="flex items-baseline justify-between mb-2">
                    <h2 className="text-sm font-semibold">Species</h2>
                    <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                      {SPECIES_LIST.length} choices
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {SPECIES_LIST.map(([id, rawLabel]) => {
                      const label = rawLabel.replace(/\s*\(New\)\s*/i, '');
                      const active = look.sp === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            const patch: Partial<PlayerLook> = { sp: id };
                            const skinPalette: readonly string[] = HUMAN_SKIN_PALETTE;
                            if (isHumanSpecies(id) && !skinPalette.includes(look.col)) {
                              patch.col = HUMAN_SKIN_PALETTE[1];
                              patch.pat = 0;
                            } else if (!isHumanSpecies(id) && skinPalette.includes(look.col)) {
                              patch.col = COLOR_PALETTE[0];
                            }
                            applyPatch(patch);
                          }}
                          className={`px-3 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-all cursor-pointer truncate ${
                            active
                              ? 'border-[#c89b3c] bg-[#c89b3c]/18'
                              : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45">
                  <div className="flex items-baseline justify-between mb-2">
                    <h2 className="text-sm font-semibold">
                      {isHumanSpecies(look.sp) ? 'Skin Tone' : 'Primary Coat Color'}
                    </h2>
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--fg-muted)' }}>
                      Custom
                      <input
                        type="color"
                        value={look.col || '#ffb3c7'}
                        onChange={(e) => onUpdateLook({ col: e.target.value })}
                        className="w-6 h-6 rounded border border-[var(--bd)] bg-transparent cursor-pointer"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeColorPalette.map((hex) => {
                      const active = look.col?.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Color ${hex}`}
                          onClick={() => applyPatch({ col: hex })}
                          className={`w-8 h-8 rounded-lg border-2 transition-transform cursor-pointer ${
                            active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45">
                  <h2 className="text-sm font-semibold mb-2">Accent Color</h2>
                  <div className="flex flex-wrap gap-2">
                    {ACCENT_PALETTE.map((hex) => {
                      const active = look.ac?.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Accent ${hex}`}
                          onClick={() => applyPatch({ ac: hex })}
                          className={`w-8 h-8 rounded-lg border-2 transition-transform cursor-pointer ${
                            active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                </section>

                {!isHumanSpecies(look.sp) && (
                  <section className="pt-4 border-t border-[var(--bd)]/45">
                    <h2 className="text-sm font-semibold mb-2">Coat Pattern</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {PATTERN_OPTIONS.map(([id, label]) => {
                        const active = (look.pat ?? 0) === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ pat: id })}
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                <section className="pt-4 border-t border-[var(--bd)]/45 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h2 className="text-sm font-semibold mb-2">Build</h2>
                    <div className="grid grid-cols-2 gap-1.5">
                      {BODY_TYPE_OPTIONS.map(([id, label]) => {
                        const active = (look.bodyType || 'balanced') === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ bodyType: id as PlayerLook['bodyType'] })}
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold mb-2">Height</h2>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SIZE_OPTIONS.map(([id, label]) => {
                        const active = (look.size || 'normal') === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ size: id as PlayerLook['size'] })}
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </>
            )}

            {activeTab === 'face_hair' && (
              <>
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h2 className="text-sm font-semibold">Hairstyle</h2>
                    <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-[var(--bd)]/55" style={{ background: 'var(--season-well-bg)' }}>
                      {(
                        [
                          ['all', 'All'],
                          ['afro', 'Afro / Coily'],
                          ['unisex', 'Unisex'],
                          ['male', 'Male'],
                          ['female', 'Female'],
                        ] as ['all' | PieceStyle | 'afro', string][]
                      ).map(([fId, fLabel]) => (
                        <button
                          key={fId}
                          type="button"
                          onClick={() => setHairFilter(fId)}
                          className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            hairFilter === fId ? 'bg-[#c89b3c] text-[#15110a]' : ''
                          }`}
                          style={hairFilter === fId ? undefined : { color: 'var(--fg-muted)' }}
                        >
                          {fLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {filteredHairs.map((h) => {
                      const active = (look.hair || 'none') === h.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => applyPatch({ hair: h.id })}
                          className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                            active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          {h.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <h2 className="text-sm font-semibold">Volume</h2>
                      <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        Sculpted fullness
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {HAIR_VOLUME_OPTIONS.map(([id, label]) => {
                        const active = (look.hairVol || 'natural') === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ hairVol: id })}
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <h2 className="text-sm font-semibold">Hair Fit</h2>
                      <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        {activeHairFit === 'female' ? 'Female shape' : 'Male shape'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {HAIR_FIT_OPTIONS.map(([id, label]) => {
                        const active = (look.hairFit || 'auto') === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ hairFit: id })}
                            className={`px-2 py-2 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45">
                  <div className="flex items-baseline justify-between mb-2">
                    <h2 className="text-sm font-semibold">Hair Texture</h2>
                    <span className="text-[11px] capitalize" style={{ color: 'var(--fg-muted)' }}>
                      {resolveHairTexture(look.hairTex, look.hair)} strand feel
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                    {HAIR_TEXTURE_OPTIONS.map(([id, label]) => {
                      const active = (look.hairTex || 'auto') === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => applyPatch({ hairTex: id })}
                          className={`px-2.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer truncate ${
                            active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45 space-y-4">
                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <h2 className="text-sm font-semibold">Hair Color</h2>
                      <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--fg-muted)' }}>
                        Custom
                        <input
                          type="color"
                          value={look.hairCol || '#6e473b'}
                          onChange={(e) => onUpdateLook({ hairCol: e.target.value })}
                          className="w-6 h-6 rounded border border-[var(--bd)] bg-transparent cursor-pointer"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {HAIR_COLOR_PALETTE.map((hex) => {
                        const active = (look.hairCol || '').toLowerCase() === hex.toLowerCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Hair color ${hex}`}
                            onClick={() => applyPatch({ hairCol: hex })}
                            className={`w-8 h-8 rounded-lg border-2 transition-transform cursor-pointer ${
                              active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <h2 className="text-sm font-semibold">Tips &amp; Highlights</h2>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => applyPatch({ hairTipCol: '' })}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                            !look.hairTipCol ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={!look.hairTipCol ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg-muted)' }}
                        >
                          Match
                        </button>
                        <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--fg-muted)' }}>
                          Custom
                          <input
                            type="color"
                            value={look.hairTipCol || resolveHairColor(look.hairCol, look.col)}
                            onChange={(e) => onUpdateLook({ hairTipCol: e.target.value })}
                            className="w-6 h-6 rounded border border-[var(--bd)] bg-transparent cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {HAIR_COLOR_PALETTE.map((hex) => {
                        const active = (look.hairTipCol || '').toLowerCase() === hex.toLowerCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Hair highlight ${hex}`}
                            onClick={() => applyPatch({ hairTipCol: hex })}
                            className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                              active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Mid-Tone Dye (for custom 3-tone ombre blends) */}
                  {(!look.hairGrad || look.hairGrad === 'none') && look.hairOmbre && look.hairOmbre !== 'none' && (
                    <div>
                      <div className="flex items-baseline justify-between mb-2">
                        <h2 className="text-sm font-semibold">Mid-Tone Blend</h2>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => applyPatch({ hairMidCol: '' })}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                              !look.hairMidCol ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={!look.hairMidCol ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg-muted)' }}
                          >
                            Auto
                          </button>
                          <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--fg-muted)' }}>
                            Custom
                            <input
                              type="color"
                              value={look.hairMidCol || look.hairTipCol || resolveHairColor(look.hairCol, look.col)}
                              onChange={(e) => onUpdateLook({ hairMidCol: e.target.value })}
                              className="w-6 h-6 rounded border border-[var(--bd)] bg-transparent cursor-pointer"
                            />
                          </label>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {HAIR_COLOR_PALETTE.map((hex) => {
                          const active = (look.hairMidCol || '').toLowerCase() === hex.toLowerCase();
                          return (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Hair mid-tone ${hex}`}
                              onClick={() => applyPatch({ hairMidCol: hex })}
                              className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                                active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Multi-Tone Gradient Presets */}
                  <div className="pt-3 border-t border-[var(--bd)]/35">
                    <div className="flex items-baseline justify-between mb-2">
                      <h2 className="text-sm font-semibold">Multi-Tone Gradients</h2>
                      <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        3-stop color flow
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {HAIR_GRADIENT_OPTIONS.map((g) => {
                        const active = (look.hairGrad || 'none') === g.id;
                        const bgStyle =
                          g.id === 'none'
                            ? `linear-gradient(90deg, ${resolveHairColor(look.hairCol, look.col)}, ${look.hairTipCol || resolveHairColor(look.hairCol, look.col)})`
                            : `linear-gradient(90deg, ${g.root}, ${g.mid}, ${g.tip})`;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              const nextOmbre =
                                g.id !== 'none' && (!look.hairOmbre || look.hairOmbre === 'none')
                                  ? 'classic'
                                  : look.hairOmbre;
                              applyPatch({ hairGrad: g.id, hairOmbre: nextOmbre });
                            }}
                            className={`p-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            <div className="h-3 w-full rounded-md mb-1 border border-black/10" style={{ background: bgStyle }} />
                            <div className="text-[11px] font-semibold truncate">{g.label}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Ombré Dyeing Modes + Blend Position */}
                  <div className="pt-3 border-t border-[var(--bd)]/35 space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <h2 className="text-sm font-semibold">Ombré Dyeing</h2>
                      <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        Fade style
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {HAIR_OMBRE_OPTIONS.map(([id, label, sub]) => {
                        const active = (look.hairOmbre || 'none') === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ hairOmbre: id })}
                            className={`px-2.5 py-1.5 min-h-[42px] rounded-lg border text-left transition-colors cursor-pointer ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            <div className="text-[11px] font-semibold truncate">{label}</div>
                            <div className="text-[10px] truncate" style={{ color: 'var(--fg-muted)' }}>
                              {sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {(look.hairOmbre && look.hairOmbre !== 'none') || (look.hairGrad && look.hairGrad !== 'none') ? (
                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-[11px] font-semibold shrink-0">Blend Height</span>
                        <input
                          type="range"
                          min={0.2}
                          max={0.8}
                          step={0.02}
                          value={resolveHairOmbrePos(look.hairOmbrePos)}
                          onChange={(e) => onUpdateLook({ hairOmbrePos: parseFloat(e.target.value) })}
                          className="flex-1 accent-[#c89b3c] cursor-pointer"
                        />
                        <span className="text-[11px] font-semibold tabular-nums w-9 text-right" style={{ color: 'var(--fg-muted)' }}>
                          {Math.round(resolveHairOmbrePos(look.hairOmbrePos) * 100)}%
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {/* Braided Highlights (Male & Female Adapted) */}
                  <div className="pt-3 border-t border-[var(--bd)]/35 space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <h2 className="text-sm font-semibold">Braided Highlights</h2>
                      <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        {activeHairFit === 'female' ? 'Female placement' : 'Male placement'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {HAIR_BRAID_HL_OPTIONS.map(([id, label, sub]) => {
                        const active = (look.hairBraidHL || 'none') === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ hairBraidHL: id })}
                            className={`px-2.5 py-1.5 min-h-[42px] rounded-lg border text-left transition-colors cursor-pointer ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            <div className="text-[11px] font-semibold truncate">{label}</div>
                            <div className="text-[10px] truncate" style={{ color: 'var(--fg-muted)' }}>
                              {sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {look.hairBraidHL && look.hairBraidHL !== 'none' && (
                      <div>
                        <div className="flex items-baseline justify-between mb-1.5">
                          <span className="text-xs font-semibold">Braid Color</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => applyPatch({ hairBraidCol: '' })}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                                !look.hairBraidCol ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                              }`}
                              style={!look.hairBraidCol ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg-muted)' }}
                            >
                              Auto
                            </button>
                            <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--fg-muted)' }}>
                              Custom
                              <input
                                type="color"
                                value={look.hairBraidCol || look.hairTipCol || '#f4d06f'}
                                onChange={(e) => onUpdateLook({ hairBraidCol: e.target.value })}
                                className="w-6 h-6 rounded border border-[var(--bd)] bg-transparent cursor-pointer"
                              />
                            </label>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {BRAID_HIGHLIGHT_PALETTE.map((hex) => {
                            const active = (look.hairBraidCol || '').toLowerCase() === hex.toLowerCase();
                            return (
                              <button
                                key={hex}
                                type="button"
                                aria-label={`Braid highlight ${hex}`}
                                onClick={() => applyPatch({ hairBraidCol: hex })}
                                className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                                  active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Hair Accessories (Afro Pick, Headwrap, Cowrie Crown, Cuffs, Scrunchies & Classics) */}
                  <div className="pt-3 border-t border-[var(--bd)]/35 space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <h2 className="text-sm font-semibold">Hair Accessories</h2>
                      <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        {HAIR_ACC_OPTIONS.length - 1} styles
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {HAIR_ACC_OPTIONS.map(([id, label]) => {
                        const active = (look.hairAcc || 'none') === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ hairAcc: id })}
                            className={`px-2.5 py-2 min-h-[38px] rounded-lg border text-left text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                            title={label}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    {look.hairAcc && look.hairAcc !== 'none' && (
                      <div>
                        <div className="flex items-baseline justify-between mb-1.5">
                          <span className="text-xs font-semibold">Accessory Color</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => applyPatch({ hairAccCol: '' })}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                                !look.hairAccCol ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                              }`}
                              style={!look.hairAccCol ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg-muted)' }}
                            >
                              Auto
                            </button>
                            <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--fg-muted)' }}>
                              Custom
                              <input
                                type="color"
                                value={look.hairAccCol || '#ffd23f'}
                                onChange={(e) => onUpdateLook({ hairAccCol: e.target.value })}
                                className="w-6 h-6 rounded border border-[var(--bd)] bg-transparent cursor-pointer"
                              />
                            </label>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {ACCENT_PALETTE.map((hex) => {
                            const active = (look.hairAccCol || '').toLowerCase() === hex.toLowerCase();
                            return (
                              <button
                                key={hex}
                                type="button"
                                aria-label={`Accessory color ${hex}`}
                                onClick={() => applyPatch({ hairAccCol: hex })}
                                className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                                  active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45">
                  <h2 className="text-sm font-semibold mb-2">Eyes</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {EYE_OPTIONS.map(([id, label]) => {
                      const active = (look.eyes ?? 0) === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => applyPatch({ eyes: id })}
                          className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                            active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {EYE_COLOR_PALETTE.map((hex) => {
                      const active = (look.eyeCol || '').toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Eye color ${hex}`}
                          onClick={() => applyPatch({ eyeCol: hex })}
                          className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                            active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h2 className="text-sm font-semibold mb-2">Expression</h2>
                    <div className="grid grid-cols-2 gap-1.5">
                      {MOUTH_OPTIONS.map(([id, label]) => {
                        const active = (look.mouth ?? 0) === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ mouth: id })}
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold mb-2">Blush</h2>
                    <div className="grid grid-cols-2 gap-1.5">
                      {CHEEK_OPTIONS.map(([id, label]) => {
                        const active = (look.cheeks ?? 0) === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => applyPatch({ cheeks: id })}
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </>
            )}

            {activeTab === 'outfit' && (
              <>
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h2 className="text-sm font-semibold">Starter Outfit</h2>
                    <div className="flex items-center gap-1 p-0.5 rounded-lg border border-[var(--bd)]/55" style={{ background: 'var(--season-well-bg)' }}>
                      {(
                        [
                          ['all', 'All'],
                          ['classic', 'Classic'],
                          ['male', 'Tailored'],
                          ['female', 'Dresses'],
                        ] as ['all' | OutfitCategory, string][]
                      ).map(([fId, fLabel]) => (
                        <button
                          key={fId}
                          type="button"
                          onClick={() => setOutfitFilter(fId)}
                          className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            outfitFilter === fId ? 'bg-[#c89b3c] text-[#15110a]' : ''
                          }`}
                          style={outfitFilter === fId ? undefined : { color: 'var(--fg-muted)' }}
                        >
                          {fLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {filteredOutfits.map((o) => {
                      const active = look.out === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() =>
                            applyPatch({
                              out: o.id,
                              outTop: o.top,
                              outBottom: o.bottom,
                              outLayer: o.layer,
                              outShoes: o.shoes,
                              outCol1: o.defaultCol1,
                              outCol2: o.defaultCol2,
                            })
                          }
                          className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                            active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h2 className="text-sm font-semibold mb-2">Primary Outfit Color</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {OUTFIT_COLOR_PALETTE.map((hex) => {
                        const active = (look.outCol1 || '').toLowerCase() === hex.toLowerCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Outfit primary ${hex}`}
                            onClick={() => applyPatch({ outCol1: hex })}
                            className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                              active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold mb-2">Secondary Trim Color</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {OUTFIT_COLOR_PALETTE.map((hex) => {
                        const active = (look.outCol2 || '').toLowerCase() === hex.toLowerCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Outfit trim ${hex}`}
                            onClick={() => applyPatch({ outCol2: hex })}
                            className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                              active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45">
                  <h2 className="text-sm font-semibold mb-2">Headwear</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {HAT_OPTIONS.map(([id, label]) => {
                      const active = look.hat === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => applyPatch({ hat: id })}
                          className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                            active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45">
                  <h2 className="text-sm font-semibold mb-2">Trail Aura</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {AURA_OPTIONS.map(([id, label]) => {
                      const active = (look.aura ?? 0) === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => applyPatch({ aura: id })}
                          className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                            active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {activeTab === 'wings_pet' && (
              <>
                <section>
                  <div className="flex items-baseline justify-between mb-2">
                    <h2 className="text-sm font-semibold">Wing Style</h2>
                    <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                      {wingDef.transformTitle}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {WING_STYLE_OPTIONS.map((w) => {
                      const active = (look.wingStyle || 'cloud') === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => {
                            setShowWings(true);
                            applyPatch({
                              wingStyle: w.id,
                              wingCol1: w.defaultCol1,
                              wingCol2: w.defaultCol2,
                              wingGlowCol: w.defaultGlow,
                              wingOpacity: w.defaultOpacity,
                              wingIridescent: w.defaultIridescent,
                              ...(!look.wingOutfit || look.wingOutfit === 'auto'
                                ? { wingOutfitCol1: undefined, wingOutfitCol2: undefined }
                                : {}),
                            });
                          }}
                          className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                            active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          {w.icon} {w.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] leading-snug mt-2" style={{ color: 'var(--fg-muted)' }}>
                    <strong>{getWingStyleLore(look.wingStyle).lineageTitle}</strong> ·{' '}
                    {getWingStyleLore(look.wingStyle).originRealm} —{' '}
                    {getWingStyleLore(look.wingStyle).whyExists}
                  </p>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45">
                  <h2 className="text-sm font-semibold mb-2">Wing Shape</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {WING_SHAPE_OPTIONS.map((sh) => {
                      const active = (look.wingShape || 'classic') === sh.id;
                      return (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => {
                            setShowWings(true);
                            applyPatch({ wingShape: sh.id });
                          }}
                          className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                            active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          {sh.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] leading-snug mt-2" style={{ color: 'var(--fg-muted)' }}>
                    {getWingShapeLore(look.wingShape).whyExists}{' '}
                    {getWingShapeLore(look.wingShape).craftNote}
                  </p>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h2 className="text-sm font-semibold mb-2">Wing Color</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {WING_COLOR_SWATCHES.slice(0, 14).map((hex) => {
                        const active = (look.wingCol1 || wingDef.defaultCol1).toLowerCase() === hex.toLowerCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Wing color ${hex}`}
                            onClick={() => {
                              setShowWings(true);
                              applyPatch({ wingCol1: hex });
                            }}
                            className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                              active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold mb-2">Wing Tip Color</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {WING_COLOR_SWATCHES.slice(0, 14).map((hex) => {
                        const active = (look.wingCol2 || wingDef.defaultCol2).toLowerCase() === hex.toLowerCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Wing tip ${hex}`}
                            onClick={() => {
                              setShowWings(true);
                              applyPatch({ wingCol2: hex });
                            }}
                            className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                              active ? 'border-[#c89b3c] scale-110 shadow-sm' : 'border-black/15 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45 space-y-2.5">
                  {(() => {
                    const curWingOut = getWingOutfitDef(look.wingOutfit, look.wingStyle);
                    const curWingForm = resolveWingForm(look);
                    const curWingGenderPref = look.wingGender || 'auto';
                    const outfitOn = look.wingOutfitOn !== false;
                    const accOn = look.wingAccOn !== false;
                    const isAuto = !look.wingOutfit || look.wingOutfit === 'auto';
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2 className="text-sm font-semibold">
                            Wing Outfit ({curWingForm === 'male' ? '♂ Male Cut' : '♀ Female Cut'})
                          </h2>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-pressed={outfitOn}
                              onClick={() => {
                                setShowWings(true);
                                applyPatch({ wingOutfitOn: !outfitOn });
                              }}
                              className={`px-2 py-1 rounded-md border text-[10px] font-bold cursor-pointer ${
                                outfitOn ? 'border-[#c89b3c] bg-[#c89b3c]/20' : 'border-[var(--bd)]/65 opacity-75'
                              }`}
                            >
                              Outfit {outfitOn ? 'On' : 'Off'}
                            </button>
                            <button
                              type="button"
                              aria-pressed={accOn}
                              onClick={() => {
                                setShowWings(true);
                                applyPatch({ wingAccOn: !accOn });
                              }}
                              className={`px-2 py-1 rounded-md border text-[10px] font-bold cursor-pointer ${
                                accOn ? 'border-[#c89b3c] bg-[#c89b3c]/20' : 'border-[var(--bd)]/65 opacity-75'
                              }`}
                            >
                              Accessories {accOn ? 'On' : 'Off'}
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5" role="group" aria-label="Wing outfit design cut">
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
                                setShowWings(true);
                                applyPatch({ wingGender: id });
                              }}
                              className={`px-2.5 py-1 rounded-md border text-[10px] font-bold cursor-pointer ${
                                curWingGenderPref === id
                                  ? 'border-[#c89b3c] bg-[#c89b3c]/22'
                                  : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <p className="text-[11px] leading-snug" style={{ color: 'var(--fg-muted)' }}>
                          {curWingOut.icon}{' '}
                          {curWingForm === 'male' ? curWingOut.maleLabel : curWingOut.femaleLabel} —{' '}
                          {curWingForm === 'male' ? curWingOut.maleAccLabel : curWingOut.femaleAccLabel}.
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setShowWings(true);
                              applyPatch({
                                wingOutfit: 'auto',
                                wingOutfitCol1: undefined,
                                wingOutfitCol2: undefined,
                                wingOutfitOn: true,
                                wingAccOn: true,
                              });
                            }}
                            className={`px-2.5 py-2 min-h-[38px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              isAuto ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={isAuto ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            ✨ Match Wing Lore
                          </button>
                          {WING_OUTFIT_OPTIONS.map((o) => {
                            const active = look.wingOutfit === o.id;
                            return (
                              <button
                                key={o.id}
                                type="button"
                                title={curWingForm === 'male' ? o.maleDesc : o.femaleDesc}
                                onClick={() => {
                                  setShowWings(true);
                                  applyPatch({
                                    wingOutfit: o.id,
                                    wingOutfitCol1: o.defaultCol1,
                                    wingOutfitCol2: o.defaultCol2,
                                    wingOutfitOn: true,
                                    wingAccOn: true,
                                  });
                                }}
                                className={`px-2.5 py-2 min-h-[38px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                                  active ? 'border-[#c89b3c] bg-[#c89b3c]/18' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                                }`}
                                style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                              >
                                {o.icon} {curWingForm === 'male' ? o.maleLabel : o.femaleLabel}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45">
                  <h2 className="text-sm font-semibold mb-2">Starting Companion</h2>
                  <div className="space-y-1.5">
                    {COMPANIONS_LIST.map((comp) => {
                      const active = (look.companion || 'gloom') === comp.id;
                      return (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => {
                            focusCamera('companion');
                            applyPatch({ companion: comp.id as CompanionId });
                          }}
                          className={`w-full px-3.5 py-2.5 rounded-lg text-left border transition-colors cursor-pointer ${
                            active ? 'border-[#c89b3c] bg-[#c89b3c]/16' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                          }`}
                          style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                        >
                          <div className="text-xs font-bold">
                            {comp.icon} {comp.name}
                          </div>
                          <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--fg-muted)' }}>
                            {comp.perk}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {activeTab === 'sea' && (() => {
              const curForm = resolveMerfolkForm(look);
              const curStyle = getMerfolkTailStyleDef(look.merfolkTailStyle);
              const curOutfit = getMerfolkOutfitDef(look.merfolkOutfit, curForm);
              return (
                <>
                  <section>
                    <h2 className="text-sm font-semibold mb-1">Underwater Form</h2>
                    <p className="text-[11px] opacity-75 mb-2">
                      Preview your future look — merfolk transformation and underwater breathing unlock at Chapter 6.
                    </p>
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
                            onClick={() => applyPatch({ merfolkGender: id })}
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#38bdf8] bg-[#0284c7]/20' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="pt-4 border-t border-[var(--bd)]/45">
                    <h2 className="text-sm font-semibold mb-2">Tail Style</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {MERFOLK_TAIL_STYLES.map((st) => {
                        const active = curStyle.id === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() =>
                              applyPatch({
                                merfolkTailStyle: st.id,
                                merfolkTailCol1: st.defaultCol1,
                                merfolkTailCol2: st.defaultCol2,
                                merfolkGlowCol: st.defaultGlow,
                                merfolkIridescent: st.defaultIridescent,
                              })
                            }
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#38bdf8] bg-[#0284c7]/20' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {st.icon} {st.label}
                          </button>
                        );
                      })}
                    </div>
                  <p className="text-[11px] leading-snug mt-2" style={{ color: 'var(--fg-muted)' }}>
                    <strong>{getMerfolkStyleLore(curStyle.id).lineageTitle}</strong> ·{' '}
                    {getMerfolkStyleLore(curStyle.id).originRealm} —{' '}
                    {getMerfolkStyleLore(curStyle.id).whyExists}
                  </p>
                </section>

                <section className="pt-4 border-t border-[var(--bd)]/45">
                  <h2 className="text-sm font-semibold mb-2">Fin Shape</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {MERFOLK_TAIL_SHAPES.map((sh) => {
                        const active = (look.merfolkTailShape || 'classic') === sh.id;
                        return (
                          <button
                            key={sh.id}
                            type="button"
                            onClick={() => applyPatch({ merfolkTailShape: sh.id })}
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#38bdf8] bg-[#0284c7]/20' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {sh.label}
                          </button>
                        );
                      })}
                    </div>
                  <p className="text-[11px] leading-snug mt-2" style={{ color: 'var(--fg-muted)' }}>
                    {getMerfolkShapeLore(look.merfolkTailShape).whyExists}{' '}
                    {getMerfolkShapeLore(look.merfolkTailShape).craftNote}
                  </p>
                </section>

                  <section className="pt-4 border-t border-[var(--bd)]/45 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <h2 className="text-sm font-semibold mb-2">Scale Color</h2>
                      <div className="flex flex-wrap gap-1.5">
                        {MERFOLK_COLOR_SWATCHES.slice(0, 12).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Tail color ${hex}`}
                            onClick={() => applyPatch({ merfolkTailCol1: hex })}
                            className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                              (look.merfolkTailCol1 || curStyle.defaultCol1).toLowerCase() === hex.toLowerCase()
                                ? 'border-[#38bdf8] scale-110'
                                : 'border-black/15 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold mb-2">Fin Tip Color</h2>
                      <div className="flex flex-wrap gap-1.5">
                        {MERFOLK_COLOR_SWATCHES.slice(0, 12).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`Fin tip ${hex}`}
                            onClick={() => applyPatch({ merfolkTailCol2: hex })}
                            className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                              (look.merfolkTailCol2 || curStyle.defaultCol2).toLowerCase() === hex.toLowerCase()
                                ? 'border-[#38bdf8] scale-110'
                                : 'border-black/15 hover:scale-105'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold mb-2">Tail Finish</h2>
                      <div className="grid grid-cols-2 gap-1.5 max-w-xs">
                        {([
                          { opaque: false, label: 'Translucent Fins' },
                          { opaque: true, label: 'Solid (Opaque)' },
                        ] as const).map((opt) => {
                          const active = Boolean(look.merfolkOpaqueTail) === opt.opaque;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => applyPatch({ merfolkOpaqueTail: opt.opaque })}
                              className={`px-2.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                active ? 'border-[#38bdf8] bg-[#0284c7]/20' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                              }`}
                              style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>

                  <section className="pt-4 border-t border-[var(--bd)]/45">
                    <h2 className="text-sm font-semibold mb-2">Underwater Outfit</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {MERFOLK_OUTFIT_OPTIONS.map((o) => {
                        const active = curOutfit.id === o.id;
                        return (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() =>
                              applyPatch({
                                merfolkOutfit: o.id,
                                merfolkOutfitCol1: o.defaultCol1,
                                merfolkOutfitCol2: o.defaultCol2,
                              })
                            }
                            className={`px-2.5 py-2 min-h-[40px] rounded-lg text-left text-xs font-semibold border transition-colors cursor-pointer truncate ${
                              active ? 'border-[#38bdf8] bg-[#0284c7]/20' : 'border-[var(--bd)]/65 hover:border-[var(--bd)]'
                            }`}
                            style={active ? { color: 'var(--fg)' } : { background: 'var(--season-card-bg)', color: 'var(--fg)' }}
                          >
                            {o.label}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </>
              );
            })()}

            <p className="pt-2 text-[11.5px]" style={{ color: 'var(--fg-muted)' }}>
              You can change outfits, makeup, accessories, wings, tails, and companions anytime later from your Wardrobe.
            </p>
          </div>

          {/* Footer CTA */}
          <div
            className="px-5 sm:px-6 py-3.5 border-t border-[var(--bd)]/65 flex items-center justify-between gap-4 shrink-0"
            style={{ background: 'var(--season-panel-bg)' }}
          >
            <div className="hidden sm:flex items-center gap-2 text-xs min-w-0 truncate" style={{ color: 'var(--fg-muted)' }}>
              <span className="truncate">{speciesLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{wingDef.label}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{companionDef.name.split(' ')[0]}</span>
            </div>
            <button
              type="button"
              onClick={handleConfirm}
              className="w-full sm:w-auto px-7 py-2.5 min-h-[44px] bg-linear-to-b from-[#d9b35f] via-[#c4973e] to-[#a37829] hover:brightness-108 text-[#15110a] font-extrabold text-sm tracking-wide rounded-xl border border-[#f5dfa4]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_24px_-8px_rgba(12,10,6,0.65)] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              Start Adventure
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
