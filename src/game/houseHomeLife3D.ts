import * as THREE from 'three';
import { PlayerLook } from './engine';
import { ArchMaterialPack, TrackGeoFn, TrackMatFn } from './architecturePack3D';
import type { HouseInteractionAction } from './houseInterior3D';

export interface HouseLoreContext {
  playerLook?: PlayerLook | null;
  coins?: number;
  starsFound?: number;
  pearlsFound?: number;
  feathersFound?: number;
  echoesCount?: number;
  diaryCount?: number;
  questsDone?: number;
  catPetUntil?: number;
  portraitAdmireUntil?: number;
  keepsakeInspectUntil?: number;
  playerLocalX?: number;
  playerLocalZ?: number;
  playerFloorY?: number;
  playerYaw?: number;
}

export interface HouseHomeLifeHandle {
  update: (time: number, nowMs: number, eveningGlow: number, ctx?: HouseLoreContext | null) => void;
  dispose: () => void;
}

/**
 * Generates a warm, storybook-quality hand-painted CanvasTexture of the player's actual mochi
 * (species ears, coat colors, markings, hair, hat, eyes, blush, scarf/outfit, and optional wings!).
 */
function paintMochiPortraitCanvas(
  canvas: HTMLCanvasElement,
  look: PlayerLook | null | undefined,
  variant: 'royal' | 'keepsake' | 'atelier'
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  // Background painterly gradient matching portrait theme
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (variant === 'royal') {
    bg.addColorStop(0, '#bfe6ff');
    bg.addColorStop(0.55, '#ffe8d6');
    bg.addColorStop(1, '#9ad99c');
  } else if (variant === 'keepsake') {
    bg.addColorStop(0, '#36336d');
    bg.addColorStop(0.6, '#7661a8');
    bg.addColorStop(1, '#f4b6c2');
  } else {
    bg.addColorStop(0, '#5ec8ff');
    bg.addColorStop(0.5, '#bce9ff');
    bg.addColorStop(1, '#fff8ea');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Sun/moon glow & soft meadow hills or clouds
  if (variant === 'royal') {
    ctx.fillStyle = 'rgba(255, 245, 190, 0.72)';
    ctx.beginPath();
    ctx.arc(W * 0.76, H * 0.22, W * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#73c67d';
    ctx.beginPath();
    ctx.ellipse(W * 0.25, H * 0.88, W * 0.52, H * 0.22, 0, 0, Math.PI * 2);
    ctx.ellipse(W * 0.8, H * 0.9, W * 0.48, H * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiny painted meadow wildflowers
    const fcols = ['#fff5cc', '#ff9ec4', '#ffd86b'];
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = fcols[i % fcols.length];
      ctx.beginPath();
      ctx.arc(((i * 53 + 22) % (W - 24)) + 12, H * 0.76 + (i % 4) * 14, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'keepsake') {
    // Twinkling stars + warm crescent moon
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(W * 0.76, H * 0.22, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f4685';
    ctx.beginPath();
    ctx.arc(W * 0.8, H * 0.19, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 220, 0.9)';
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.arc(((i * 67 + 19) % (W - 18)) + 9, ((i * 39 + 14) % (H * 0.52)) + 10, i % 3 === 0 ? 2.6 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Fluffy Cirrus clouds + tiny castle silhouette
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (const [cx, cy, cr] of [
      [W * 0.22, H * 0.78, 34],
      [W * 0.36, H * 0.74, 40],
      [W * 0.54, H * 0.8, 36],
      [W * 0.74, H * 0.76, 42],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e7f2ff';
    ctx.fillRect(W * 0.62, H * 0.56, 36, 36);
    ctx.fillStyle = '#2f65cc';
    ctx.beginPath();
    ctx.moveTo(W * 0.61, H * 0.56);
    ctx.lineTo(W * 0.69, H * 0.42);
    ctx.lineTo(W * 0.77, H * 0.56);
    ctx.closePath();
    ctx.fill();
  }

  const col = look?.col || '#fff5e9';
  const c2 = look?.c2 || '#ffd6e7';
  const sp = look?.sp || 'cat';
  const hair = look?.hair || 'none';
  const hairCol = look?.hairCol || '#5c3c2e';
  const outCol1 = look?.outCol1 || '#ff9ebb';
  const wingCol1 = look?.wingCol1 || '#9fe5ff';
  const wingCol2 = look?.wingCol2 || '#fff2c2';
  const cx = W * 0.5;
  const cy = variant === 'atelier' ? H * 0.53 : H * 0.55;
  const r = variant === 'atelier' ? W * 0.16 : W * 0.22;

  // Wings behind mochi (always in atelier, subtle shimmer in royal if wings equipped)
  if (variant === 'atelier' || (variant === 'royal' && look?.wingStyle && look.wingStyle !== 'none')) {
    ctx.save();
    const wGrad = ctx.createLinearGradient(cx - r * 2.2, cy - r, cx + r * 2.2, cy + r);
    wGrad.addColorStop(0, wingCol1);
    wGrad.addColorStop(1, wingCol2);
    ctx.fillStyle = wGrad;
    ctx.globalAlpha = 0.85;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + s * r * 1.28, cy - r * 0.16, r * 0.92, r * 0.52, s * -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + s * r * 0.96, cy + r * 0.36, r * 0.62, r * 0.34, s * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Shoulders / outfit bust
  ctx.fillStyle = outCol1;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 1.05, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = look?.outCol2 || '#fff6d6';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.34, cy + r * 0.62);
  ctx.lineTo(cx, cy + r * 1.15);
  ctx.lineTo(cx + r * 0.34, cy + r * 0.62);
  ctx.closePath();
  ctx.fill();

  // Species ears
  ctx.fillStyle = col;
  ctx.strokeStyle = 'rgba(70,45,35,0.18)';
  ctx.lineWidth = 2;
  if (sp === 'bunny') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + s * r * 0.42, cy - r * 1.28, r * 0.22, r * 0.62, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.ellipse(cx + s * r * 0.42, cy - r * 1.25, r * 0.12, r * 0.42, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
    }
  } else if (sp === 'cat' || sp === 'fox' || sp === 'dragon') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * r * 0.28, cy - r * 0.78);
      ctx.lineTo(cx + s * r * 0.78, cy - r * 1.32);
      ctx.lineTo(cx + s * r * 0.85, cy - r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(cx + s * r * 0.42, cy - r * 0.82);
      ctx.lineTo(cx + s * r * 0.72, cy - r * 1.16);
      ctx.lineTo(cx + s * r * 0.76, cy - r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = col;
    }
  } else if (sp === 'bear' || sp === 'otter' || sp === 'mouse') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + s * r * 0.68, cy - r * 0.72, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(cx + s * r * 0.68, cy - r * 0.72, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
    }
  }

  // Round mochi head
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.02, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(72,48,40,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle hair cap / bangs if styled
  if (hair && hair !== 'none') {
    ctx.fillStyle = hairCol;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.24, r * 0.96, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(cx + r * 0.35, cy - r * 0.2, cx, cy - r * 0.45);
    ctx.quadraticCurveTo(cx - r * 0.35, cy - r * 0.2, cx - r * 0.95, cy - r * 0.28);
    ctx.fill();
  }

  // Expressive cozy eyes & sparkles
  ctx.fillStyle = look?.eyeCol || '#2e2230';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * r * 0.34, cy + r * 0.04, r * 0.11, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + s * r * 0.31, cy - r * 0.02, r * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = look?.eyeCol || '#2e2230';
  }

  // Rosy blush cheeks
  ctx.fillStyle = 'rgba(255, 130, 165, 0.55)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * r * 0.58, cy + r * 0.22, r * 0.16, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm smile
  ctx.strokeStyle = '#603b3a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.22, r * 0.16, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Soft portrait hat accent
  if (look?.hat === 'crown') {
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - r * 0.85);
    ctx.lineTo(cx - 14, cy - r * 1.15);
    ctx.lineTo(cx, cy - r * 0.94);
    ctx.lineTo(cx + 14, cy - r * 1.15);
    ctx.lineTo(cx + 22, cy - r * 0.85);
    ctx.closePath();
    ctx.fill();
  } else if (look?.hat === 'flower') {
    ctx.fillStyle = '#ff99be';
    ctx.beginPath();
    ctx.arc(cx + r * 0.52, cy - r * 0.72, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe566';
    ctx.beginPath();
    ctx.arc(cx + r * 0.52, cy - r * 0.72, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Handwritten signature ribbon along bottom of portrait
  const displayName = (look?.name || 'Mochi').slice(0, 14);
  ctx.fillStyle = variant === 'keepsake' ? 'rgba(255,248,232,0.9)' : 'rgba(68,44,32,0.82)';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  const caption =
    variant === 'royal'
      ? `${displayName} · Home`
      : variant === 'keepsake'
      ? 'First Starlight'
      : 'Above Cirrus';
  ctx.fillText(caption, W * 0.5, H - 14);

  // Painterly linen vignette border
  ctx.strokeStyle = 'rgba(130, 88, 42, 0.28)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);
}

/** Paints a warm corkboard packed with pinned Polaroids, postcards, golden feather & red yarn strings. */
function paintMemoryBoardCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  // Warm stippled cork background
  ctx.fillStyle = '#b98555';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(85,50,24,0.12)' : 'rgba(255,228,185,0.1)';
    ctx.fillRect((i * 47) % W, (i * 29) % H, 3, 2);
  }

  // Crisp red yarn connecting memories
  ctx.strokeStyle = 'rgba(210, 62, 82, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(86, 62);
  ctx.lineTo(256, 70);
  ctx.lineTo(426, 62);
  ctx.moveTo(118, 210);
  ctx.lineTo(256, 70);
  ctx.lineTo(394, 214);
  ctx.stroke();

  const drawPolaroid = (
    x: number,
    y: number,
    rot: number,
    sky: string,
    ground: string,
    label: string,
    accent: string
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(30,18,10,0.22)';
    ctx.fillRect(-52, -46, 112, 118);
    ctx.fillStyle = '#fffcf5';
    ctx.fillRect(-56, -50, 112, 118);
    ctx.fillStyle = sky;
    ctx.fillRect(-46, -40, 92, 74);
    ctx.fillStyle = ground;
    ctx.fillRect(-46, 4, 92, 30);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(18, -18, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3d2b';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 56);
    // Thumbtack pin
    ctx.fillStyle = '#e54f6d';
    ctx.beginPath();
    ctx.arc(0, -45, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawPolaroid(86, 98, -0.09, '#9fd9ff', '#74c67a', 'First Meadow', '#ffe066');
  drawPolaroid(256, 102, 0.04, '#83b8ff', '#fff7eb', 'Cirrus Castle', '#ffbe76');
  drawPolaroid(426, 98, 0.08, '#4ba8d1', '#226585', 'Starlight Reef', '#9ff6ff');
  drawPolaroid(118, 240, 0.07, '#302c63', '#6c5ce7', 'Moon Tea', '#fff2aa');
  drawPolaroid(394, 240, -0.07, '#ffb27a', '#b65b45', 'Hearth Night', '#ffe88a');

  // Pinned golden note card in center-bottom
  ctx.save();
  ctx.translate(256, 238);
  ctx.rotate(-0.03);
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(-52, -38, 104, 76);
  ctx.fillStyle = '#6c4732';
  ctx.font = 'italic 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Every star', 0, -10);
  ctx.fillText('leads back', 0, 8);
  ctx.fillText('home ♡', 0, 26);
  ctx.fillStyle = '#48b8d0';
  ctx.beginPath();
  ctx.arc(0, -32, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Paints a vintage Archipelago World Map with islands, dotted sea lanes & glowing red wax seal pins. */
function paintArchipelagoMapCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#f2e1be';
  ctx.fillRect(0, 0, W, H);
  // Subtle aged vignette
  const g = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.65);
  g.addColorStop(0, 'rgba(120,180,200,0.16)');
  g.addColorStop(1, 'rgba(125,86,42,0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Dashed voyage path
  ctx.strokeStyle = 'rgba(148, 56, 48, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(100, 210);
  ctx.quadraticCurveTo(200, 120, 256, 155);
  ctx.quadraticCurveTo(330, 195, 415, 110);
  ctx.stroke();
  ctx.setLineDash([]);

  const drawIsle = (x: number, y: number, r: number, col: string, name: string) => {
    ctx.fillStyle = '#d7c39a';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, r + 5, r * 0.72 + 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c3d22';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, x, y + r * 0.7 + 16);
    // Wax seal pin
    ctx.fillStyle = '#c83e4d';
    ctx.beginPath();
    ctx.arc(x, y - 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
  };

  drawIsle(100, 210, 28, '#80c67e', 'Home Meadow');
  drawIsle(248, 152, 34, '#92cb8a', 'Lantern Isle');
  drawIsle(408, 108, 28, '#bde6ff', 'Cirrus Sky');
  drawIsle(370, 232, 24, '#f3b772', 'Dawn Spire');
  drawIsle(155, 102, 22, '#6ec5d1', 'Starlight Reef');

  ctx.fillStyle = '#5b3920';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ Atlas of Our Journeys ✦', W / 2, 34);
  ctx.strokeStyle = '#8b6232';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);
}

/** Paints a cozy chalk-board family recipe card for the Kitchen wall. */
function paintKitchenRecipeCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#2d453b';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,250,235,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('♡ Home Kitchen ♡', W / 2, 46);
  ctx.fillStyle = '#e8f5ee';
  ctx.font = '16px Georgia, serif';
  const lines = [
    '• Warm Cloud Muffins',
    '• Starlight Chamomile Tea',
    '• Honey Berry Tart',
    '• Pinch of Morning Song',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 92 + i * 32));
  ctx.fillStyle = '#ffb5cc';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText('~ Baked fresh daily ~', W / 2, H - 24);
}

/** Paints a cozy still-life canvas of warm cloud muffins, honey teapot & wildflowers for the Dining wall. */
function paintStillLifeCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fde2c8');
  bg.addColorStop(1, '#d89b72');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // Table surface
  ctx.fillStyle = '#8b573b';
  ctx.fillRect(0, H * 0.68, W, H * 0.32);
  // Teapot
  ctx.fillStyle = '#e6b85c';
  ctx.beginPath();
  ctx.arc(W * 0.44, H * 0.54, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff4e0';
  ctx.beginPath();
  ctx.ellipse(W * 0.44, H * 0.39, 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Muffin on ceramic plate
  ctx.fillStyle = '#fffaf4';
  ctx.beginPath();
  ctx.ellipse(W * 0.68, H * 0.72, 42, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffbf76';
  ctx.beginPath();
  ctx.arc(W * 0.68, H * 0.62, 22, Math.PI, 0);
  ctx.lineTo(W * 0.74, H * 0.72);
  ctx.lineTo(W * 0.62, H * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff96b8';
  ctx.beginPath();
  ctx.arc(W * 0.68, H * 0.56, 8, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Adds lived-in life, personal player-mochi portraits, memory corkboard, heirloom trinket shelf,
 * animated hearth cat ("Miso"), warm fairy lights, fluttering sunroom butterflies, steaming coffee-table
 * cocoa, hanging copper pots & dried herbs, entry mail table, and sunlit dust motes to the house.
 */
export function attachHouseHomeLife3D(
  root: THREE.Group,
  secondFloorGroup: THREE.Group,
  pack: ArchMaterialPack,
  trackGeo: TrackGeoFn,
  trackMat: TrackMatFn,
  tagInteractable: <T extends THREE.Object3D>(obj: T, action: HouseInteractionAction) => T
): HouseHomeLifeHandle {
  const localTextures: THREE.CanvasTexture[] = [];
  const trackTex = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    localTextures.push(tex);
    return tex;
  };

  // --- 1. DYNAMIC PERSONALIZED MOCHI PORTRAITS ---
  const royalCanvas = document.createElement('canvas');
  royalCanvas.width = 256;
  royalCanvas.height = 320;
  paintMochiPortraitCanvas(royalCanvas, null, 'royal');
  const royalTex = trackTex(royalCanvas);

  const keepsakeCanvas = document.createElement('canvas');
  keepsakeCanvas.width = 256;
  keepsakeCanvas.height = 256;
  paintMochiPortraitCanvas(keepsakeCanvas, null, 'keepsake');
  const keepsakeTex = trackTex(keepsakeCanvas);

  const atelierCanvas = document.createElement('canvas');
  atelierCanvas.width = 256;
  atelierCanvas.height = 256;
  paintMochiPortraitCanvas(atelierCanvas, null, 'atelier');
  const atelierTex = trackTex(atelierCanvas);

  const addFramedCanvas = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    rotY: number,
    w: number,
    h: number,
    tex: THREE.CanvasTexture,
    frameMat: THREE.Material,
    action?: HouseInteractionAction,
    inspectId?: string
  ) => {
    const g = action ? tagInteractable(new THREE.Group(), action) : new THREE.Group();
    if (inspectId) g.userData.houseInspectId = inspectId;
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.08)), frameMat);
    const mat = trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 }));
    const art = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
    art.position.z = 0.046;
    const backing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.02)), pack.gold);
    backing.position.z = 0.032;
    g.add(frame, backing, art);
    parent.add(g);
    return g;
  };

  // Grand Living-Room Self Portrait above the Fireplace Chimney Breast (facing East into room!)
  const royalPortraitG = addFramedCanvas(root, -6.58, 2.74, 4.4, Math.PI / 2, 1.32, 1.62, royalTex, pack.gold, 'admire_portrait', 'portrait_royal');
  // Small brass nameplate under portrait
  const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.11, 0.03)), pack.gold);
  plaque.position.set(0, -0.94, 0.05);
  royalPortraitG.add(plaque);

  // Bedroom Keepsake Portrait centered above the Canopy Bed
  addFramedCanvas(root, -13.0, 2.28, -12.76, 0, 1.24, 1.24, keepsakeTex, pack.gold, 'admire_portrait', 'portrait_keepsake');

  // 2F Atelier Sky Portrait on the North wall
  addFramedCanvas(secondFloorGroup, -15.4, 2.08, -12.76, 0, 1.28, 1.28, atelierTex, pack.timber, 'admire_portrait', 'portrait_atelier');

  // --- 2. PINNED MEMORY & PHOTO CORKBOARD (Living Atrium West Wall, north of fireplace) ---
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 512;
  boardCanvas.height = 320;
  paintMemoryBoardCanvas(boardCanvas);
  const boardTex = trackTex(boardCanvas);
  addFramedCanvas(root, -6.82, 1.9, 1.72, Math.PI / 2, 1.88, 1.18, boardTex, pack.timber, 'read_memory_board', 'memory_board');

  // --- 3. STUDY VINTAGE ARCHIPELAGO MAP (Study West Wall) ---
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = 512;
  mapCanvas.height = 320;
  paintArchipelagoMapCanvas(mapCanvas);
  const mapTex = trackTex(mapCanvas);
  addFramedCanvas(root, -6.82, 1.96, -2.55, Math.PI / 2, 2.1, 1.32, mapTex, pack.gold, 'read_adventure_map', 'adventure_map');

  // --- 4. KITCHEN CHALKBOARD RECIPE & DINING STILL-LIFE ---
  const recipeCanvas = document.createElement('canvas');
  recipeCanvas.width = 320;
  recipeCanvas.height = 256;
  paintKitchenRecipeCanvas(recipeCanvas);
  const recipeTex = trackTex(recipeCanvas);
  addFramedCanvas(root, -9.15, 2.1, 0.22, 0, 1.45, 1.12, recipeTex, pack.timber, undefined, 'recipe_chalkboard');

  const stillCanvas = document.createElement('canvas');
  stillCanvas.width = 320;
  stillCanvas.height = 240;
  paintStillLifeCanvas(stillCanvas);
  const stillTex = trackTex(stillCanvas);
  addFramedCanvas(root, 17.0, 2.04, 0.22, 0, 1.48, 1.08, stillTex, pack.gold, undefined, 'dining_still_life');

  // --- 5. HEIRLOOM TRINKET & KEEPSAKE WALL SHELF (Bedroom East Wall, facing West) ---
  const shelfG = tagInteractable(new THREE.Group(), 'inspect_keepsakes');
  shelfG.userData.houseInspectId = 'keepsake_shelf';
  shelfG.position.set(-7.18, 1.56, -2.55);
  shelfG.rotation.y = -Math.PI / 2;
  const shelfWood1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.08, 0.42)), pack.timber);
  shelfWood1.position.set(0, 0, 0.19);
  const shelfWood2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.08, 0.38)), pack.timber);
  shelfWood2.position.set(0, 0.62, 0.17);
  // Brackets
  for (const bx of [-0.82, 0.82]) {
    const br = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.22, 0.28)), pack.gold);
    br.position.set(bx, -0.13, 0.12);
    shelfG.add(br);
  }
  // Upper shelf trinkets: Painted Ceramic Teacup, Ribbon Tin & Mini Potted Succulent
  // (snow_globe, ship_bottle, and feather_cloche live on the lower shelf as real grabbable 3D objects in houseCarry3D!)
  const cupMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe0ec, roughness: 0.28 }));
  const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.06, 0.12, 10)), cupMat);
  cup.position.set(-0.62, 0.72, 0.18);
  const ribbonTin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10)), pack.shingleTeal);
  ribbonTin.position.set(0.02, 0.73, 0.18);
  const potMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd98062, roughness: 0.72 }));
  const plantLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x52b86e, roughness: 0.65 }));
  const sucPot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.07, 0.12, 8)), potMat);
  sucPot.position.set(0.64, 0.72, 0.18);
  const sucLeaf = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.095, 0)), plantLeafMat);
  sucLeaf.position.set(0.64, 0.82, 0.18);

  shelfG.add(shelfWood1, shelfWood2, cup, ribbonTin, sucPot, sucLeaf);
  root.add(shelfG);

  // --- 6. ANIMATED SLEEPY HEARTH CAT ("MISO") curled inside the fireplace pet bed (-5.35, 0.08, 2.15) ---
  const catG = tagInteractable(new THREE.Group(), 'pet_hearth_cat');
  catG.userData.houseInspectId = 'hearth_cat';
  catG.position.set(-5.35, 0.1, 2.15);
  const catFurMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf0ad71, roughness: 0.82 }));
  const catCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff5e8, roughness: 0.84 }));
  const catCollarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6658c, roughness: 0.55 }));
  const catBody = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 12, 10)), catFurMat);
  catBody.scale.set(1.24, 0.68, 0.96);
  catBody.position.set(0, 0.12, 0);
  const catHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 12, 10)), catFurMat);
  catHead.position.set(0.18, 0.21, 0.06);
  const catSnout = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 8, 6)), catCreamMat);
  catSnout.position.set(0.28, 0.19, 0.08);
  const catCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.02, 6, 12)), catCollarMat);
  catCollar.rotation.y = Math.PI / 2;
  catCollar.position.set(0.13, 0.18, 0.05);
  const catEarGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.09, 4));
  const earL = new THREE.Mesh(catEarGeo, catFurMat);
  earL.position.set(0.16, 0.34, 0.0);
  const earR = new THREE.Mesh(catEarGeo, catFurMat);
  earR.position.set(0.22, 0.34, 0.12);
  const catTailPivot = new THREE.Group();
  catTailPivot.position.set(-0.22, 0.1, -0.02);
  const catTail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.04, 0.28, 8)), catFurMat);
  catTail.rotation.z = Math.PI / 2.2;
  catTail.position.set(-0.1, 0.03, 0.06);
  catTailPivot.add(catTail);
  catG.add(catBody, catHead, catSnout, catCollar, earL, earR, catTailPivot);
  root.add(catG);

  // Tiny happy heart motes above Miso when petted
  const heartMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff7da8 }));
  const catHearts: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const hm = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.048, 0)), heartMat);
    hm.visible = false;
    catG.add(hm);
    catHearts.push(hm);
  }

  // --- 7. FOYER ENTRY CONSOLE, MAIL STACK, BRASS KEY BOWL & UMBRELLA STAND ---
  const entryG = tagInteractable(new THREE.Group(), 'inspect_entry_mail');
  entryG.userData.houseInspectId = 'entry_mail_console';
  entryG.position.set(3.85, 0, 12.18);
  const consTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.07, 0.42)), pack.timber);
  consTop.position.y = 0.78;
  for (const lx of [-0.5, 0.5]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.78, 0.34)), pack.timber);
    leg.position.set(lx, 0.39, 0);
    entryG.add(leg);
  }
  const keyBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.07, 0.06, 10)), pack.gold);
  keyBowl.position.set(-0.34, 0.84, 0);
  const goldFeatherMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffd85a, emissive: 0xffb300, emissiveIntensity: 0.45 }));
  // (letter_bundle & daisy_vase live on this console as real grabbable 3D objects in houseCarry3D!)
  // Pastel umbrella stand tucked beside console
  const umbStand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.13, 0.52, 10)), pack.shingleTeal);
  umbStand.position.set(0.84, 0.26, 0.04);
  const umbShaft1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.72, 6)), catCollarMat);
  umbShaft1.position.set(0.81, 0.56, 0.02);
  umbShaft1.rotation.z = 0.16;
  const umbShaft2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.68, 6)), goldFeatherMat);
  umbShaft2.position.set(0.87, 0.54, 0.06);
  umbShaft2.rotation.z = -0.14;
  entryG.add(consTop, keyBowl, umbStand, umbShaft1, umbShaft2);
  root.add(entryG);

  // (cocoa_mug & open storybook live on the coffee table as real grabbable 3D objects in houseCarry3D!)

  // Woven yarn basket tucked neatly beside Hearth Armchair
  const yarnBasket = new THREE.Group();
  yarnBasket.position.set(-3.18, 0, 7.62);
  const ybRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.17, 0.28, 10)), pack.timber);
  ybRim.position.y = 0.14;
  const yarn1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 8, 6)), catCollarMat);
  yarn1.position.set(-0.05, 0.29, 0.03);
  const yarn2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 8, 6)), pack.shingleTeal);
  yarn2.position.set(0.07, 0.28, -0.04);
  yarnBasket.add(ybRim, yarn1, yarn2);
  root.add(yarnBasket);

  // --- 9. KITCHEN HANGING COPPER POTS & DRIED HERB BUNDLE OVER ISLAND ---
  const potRackG = new THREE.Group();
  potRackG.position.set(-12.4, 2.52, 8.2);
  const rackBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.05, 0.45)), pack.timber);
  const copperPotGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.12, 0.22, 10));
  for (const px of [-0.65, 0, 0.65]) {
    const chain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.55, 0.025)), pack.gold);
    chain.position.set(px, 0.28, 0);
    const pot = new THREE.Mesh(copperPotGeo, pack.copper);
    pot.position.set(px, -0.22, 0);
    potRackG.add(chain, pot);
  }
  const herbBundle = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.12, 0.34, 7)), plantLeafMat);
  herbBundle.position.set(0.32, -0.18, 0.16);
  herbBundle.rotation.x = Math.PI;
  potRackG.add(rackBar, herbBundle);
  root.add(potRackG);

  // --- 10. BEDROOM PLUSHIE BUDDY ON THE PILLOW & WARM BEDSIDE STACK ---
  const plushG = new THREE.Group();
  plushG.position.set(-12.25, 0.86, -10.35);
  const plushBody = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), pack.marble);
  plushBody.scale.set(1.0, 0.9, 0.9);
  const pEarL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 6, 5)), cupMat);
  pEarL.position.set(-0.1, 0.14, 0);
  const pEarR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 6, 5)), cupMat);
  pEarR.position.set(0.1, 0.14, 0);
  plushG.add(plushBody, pEarL, pEarR);
  root.add(plushG);

  // --- 11. WARM DRAPED FAIRY-LIGHT GARLANDS (pulsing softly, zero extra PointLights!) ---
  const fairyBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5c0,
      emissive: 0xffc658,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  const wireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4a3b30, roughness: 0.8 }));
  const addFairyGarland = (
    parent: THREE.Object3D,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    sag = 0.28,
    count = 9
  ) => {
    const bulbGeo = trackGeo(new THREE.SphereGeometry(0.048, 6, 5));
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1);
      const bx = x0 + (x1 - x0) * f;
      const bz = z0 + (z1 - z0) * f;
      const by = y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * sag;
      const b = new THREE.Mesh(bulbGeo, fairyBulbMat);
      b.position.set(bx, by, bz);
      parent.add(b);
    }
    const wire = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(Math.max(0.02, Math.abs(x1 - x0)), 0.014, Math.max(0.02, Math.abs(z1 - z0)))),
      wireMat
    );
    wire.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 - sag * 0.45, (z0 + z1) * 0.5);
    parent.add(wire);
  };
  addFairyGarland(root, -6.2, 2.72, 0.26, -3.5, 2.72, 0.26, 0.24, 9);
  addFairyGarland(root, -16.8, 2.86, -12.68, -9.2, 2.86, -12.68, 0.3, 12);
  addFairyGarland(root, -10.8, 2.74, 0.26, -7.2, 2.74, 0.26, 0.22, 8);
  addFairyGarland(secondFloorGroup, 8.2, 2.86, -12.68, 17.6, 2.86, -12.68, 0.32, 12);

  // --- 12. 5 ANIMATED FLUTTERING CONSERVATORY BUTTERFLIES ---
  interface ButterflyEntry {
    g: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    cx: number;
    cz: number;
    cy: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }
  const butterflies: ButterflyEntry[] = [];
  const bfCols = [0xffa3cb, 0x9ce8ff, 0xffe47c, 0xc9a8ff, 0xffc690];
  const bfWingGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.008, 0.14));
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const wm = trackMat(new THREE.MeshBasicMaterial({ color: bfCols[i], side: THREE.DoubleSide }));
    const wingL = new THREE.Mesh(bfWingGeo, wm);
    wingL.position.x = -0.055;
    const wingR = new THREE.Mesh(bfWingGeo, wm);
    wingR.position.x = 0.055;
    g.add(wingL, wingR);
    root.add(g);
    butterflies.push({
      g,
      wingL,
      wingR,
      cx: 23.6 + (i % 2 === 0 ? -1.1 : 1.1),
      cz: -5.5 + i * 3.1,
      cy: 1.55 + (i % 3) * 0.32,
      rx: 1.45 + (i % 2) * 0.5,
      rz: 1.65 + (i % 3) * 0.35,
      speed: 0.72 + (i % 3) * 0.22,
      phase: i * 1.4,
    });
  }

  // --- 13. 18 WARM FLOATING SUNLIT DUST MOTES ACROSS ALL ROOMS ---
  const moteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.58 }));
  const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
  const dustMotes: { m: THREE.Mesh; bx: number; by: number; bz: number; ph: number }[] = [];
  const moteZones: [number, number][] = [
    [-3.5, 4.4], [-1.0, 7.2], [-13.0, 6.2], [13.0, 6.0],
    [-13.0, -7.2], [0.0, -6.5], [23.6, -2.0], [23.6, 4.5],
  ];
  for (let i = 0; i < 18; i++) {
    const [zx, zz] = moteZones[i % moteZones.length];
    const m = new THREE.Mesh(moteGeo, moteMat);
    const bx = zx + Math.sin(i * 4.1) * 2.2;
    const by = 1.05 + (i % 5) * 0.36;
    const bz = zz + Math.cos(i * 3.3) * 2.0;
    m.position.set(bx, by, bz);
    root.add(m);
    dustMotes.push({ m, bx, by, bz, ph: i * 0.9 });
  }

  let lastLookKey = '';

  return {
    update: (time, nowMs, eveningGlow, ctx) => {
      // Repaint personalized portraits ONLY when the player's mochi look actually changes
      const lk = ctx?.playerLook;
      const key = lk
        ? `${lk.name || ''}|${lk.sp}|${lk.col}|${lk.c2}|${lk.hair || ''}|${lk.hairCol || ''}|${lk.hat}|${lk.outCol1 || ''}|${lk.outCol2 || ''}|${lk.wingStyle || ''}|${lk.wingCol1 || ''}|${lk.wingCol2 || ''}`
        : 'default';
      if (key !== lastLookKey) {
        lastLookKey = key;
        paintMochiPortraitCanvas(royalCanvas, lk, 'royal');
        royalTex.needsUpdate = true;
        paintMochiPortraitCanvas(keepsakeCanvas, lk, 'keepsake');
        keepsakeTex.needsUpdate = true;
        paintMochiPortraitCanvas(atelierCanvas, lk, 'atelier');
        atelierTex.needsUpdate = true;
      }

      // Warm fairy-light pulse (brighter at golden hour & night)
      fairyBulbMat.emissiveIntensity = 0.68 + eveningGlow * 0.95 + Math.sin(time * 2.4) * 0.14;

      // Sleepy hearth cat breathing, tail swish & happy pet hearts!
      const pettingCat = Boolean(ctx?.catPetUntil && ctx.catPetUntil > nowMs);
      const breath = 1 + Math.sin(time * (pettingCat ? 6.0 : 2.1)) * (pettingCat ? 0.08 : 0.04);
      catBody.scale.set(1.24, 0.68 * breath, 0.96 * breath);
      catTailPivot.rotation.y = Math.sin(time * (pettingCat ? 6.5 : 1.35)) * (pettingCat ? 0.55 : 0.25);
      earL.rotation.z = Math.sin(time * 0.9) > 0.92 ? 0.24 : 0;
      for (let h = 0; h < catHearts.length; h++) {
        const hm = catHearts[h];
        hm.visible = pettingCat;
        if (pettingCat) {
          const ph = (time * 0.9 + h * 0.33) % 1;
          hm.position.set(0.18 + Math.sin(time * 3 + h) * 0.14, 0.42 + ph * 0.55, 0.04);
          hm.rotation.y = time * 2.6 + h;
          hm.scale.setScalar(0.65 + Math.sin(ph * Math.PI) * 0.5);
        }
      }

      // (Snow globe flakes & cocoa mug steam now animate directly on the grabbable items inside houseCarry3D!)

      // Fluttering Conservatory butterflies
      for (let i = 0; i < butterflies.length; i++) {
        const b = butterflies[i];
        const ang = time * b.speed + b.phase;
        b.g.position.set(
          b.cx + Math.cos(ang) * b.rx,
          b.cy + Math.sin(ang * 2.2) * 0.22,
          b.cz + Math.sin(ang * 1.5) * b.rz
        );
        b.g.rotation.y = ang + Math.PI * 0.5;
        const flap = Math.sin(time * 16 + b.phase) * 0.72;
        b.wingL.rotation.z = flap;
        b.wingR.rotation.z = -flap;
      }

      // Peaceful sunlit dust motes drifting across the home
      for (let i = 0; i < dustMotes.length; i++) {
        const d = dustMotes[i];
        d.m.position.set(
          d.bx + Math.sin(time * 0.42 + d.ph) * 0.28,
          d.by + Math.sin(time * 0.55 + d.ph * 1.3) * 0.16,
          d.bz + Math.cos(time * 0.38 + d.ph) * 0.26
        );
        d.m.rotation.y = time * 0.9 + d.ph;
      }
    },
    dispose: () => {
      for (const tex of localTextures) tex.dispose();
    },
  };
}
