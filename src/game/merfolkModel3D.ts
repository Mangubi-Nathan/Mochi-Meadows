/**
 * Mochi Meadows 2 — Articulated 3D Mermaid & Merman Tail and Underwater Outfit Builder
 * Builds multi-segment undulating scaled tails (6 styles x 5 fluke shapes) and
 * 8 sculpted underwater outfits tailored for Mermaid and Merman forms.
 */

import * as THREE from 'three';
import {
  MerfolkForm,
  getMerfolkOutfitDef,
  getMerfolkTailStyleDef,
} from './constants';

let _cachedScaleTex: THREE.CanvasTexture | null = null;
let _cachedScaleBump: THREE.CanvasTexture | null = null;

function ensureScaleTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (_cachedScaleTex && _cachedScaleBump) {
    return { map: _cachedScaleTex, bump: _cachedScaleBump };
  }
  const size = 256;

  // Diffuse scale sheen texture (neutral grayscale so material.color tints cleanly)
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4dce6';
    ctx.fillRect(0, 0, size, size);
    const cols = 8;
    const rows = 8;
    const sw = size / cols;
    const sh = size / rows;
    for (let r = -1; r <= rows + 1; r++) {
      const offX = (r % 2 === 0 ? 0 : sw * 0.5);
      for (let col = -1; col <= cols + 1; col++) {
        const cx = col * sw + offX;
        const cy = r * sh;
        const grad = ctx.createRadialGradient(cx, cy - sh * 0.15, sw * 0.08, cx, cy, sw * 0.62);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.55, '#dce5ef');
        grad.addColorStop(0.86, '#96a5b8');
        grad.addColorStop(1, '#718096');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, sw * 0.54, 0, Math.PI, false);
        ctx.lineTo(cx - sw * 0.54, cy - sh * 0.45);
        ctx.lineTo(cx + sw * 0.54, cy - sh * 0.45);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, sw * 0.5, 0.12 * Math.PI, 0.88 * Math.PI, false);
        ctx.stroke();
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.0, 2.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  // Bump map for raised scale overlap edges
  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d');
  if (bctx) {
    bctx.fillStyle = '#404040';
    bctx.fillRect(0, 0, size, size);
    const cols = 8;
    const rows = 8;
    const sw = size / cols;
    const sh = size / rows;
    for (let r = -1; r <= rows + 1; r++) {
      const offX = (r % 2 === 0 ? 0 : sw * 0.5);
      for (let col = -1; col <= cols + 1; col++) {
        const cx = col * sw + offX;
        const cy = r * sh;
        const grad = bctx.createRadialGradient(cx, cy - sh * 0.08, 2, cx, cy, sw * 0.58);
        grad.addColorStop(0, '#c8c8c8');
        grad.addColorStop(0.7, '#909090');
        grad.addColorStop(1, '#262626');
        bctx.fillStyle = grad;
        bctx.beginPath();
        bctx.arc(cx, cy, sw * 0.54, 0, Math.PI, false);
        bctx.lineTo(cx - sw * 0.54, cy - sh * 0.45);
        bctx.lineTo(cx + sw * 0.54, cy - sh * 0.45);
        bctx.closePath();
        bctx.fill();
      }
    }
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.0, 2.2);
  bump.needsUpdate = true;

  _cachedScaleTex = map;
  _cachedScaleBump = bump;
  return { map, bump };
}

export interface MerfolkRigParts {
  tailRoot: THREE.Group;
  hipPivot: THREE.Group;
  midPivot: THREE.Group;
  lowerPivot: THREE.Group;
  flukePivot: THREE.Group;
  hipTrimGroup: THREE.Group;
  upperSegGroup: THREE.Group;
  midSegGroup: THREE.Group;
  lowerSegGroup: THREE.Group;
  flukeMeshGroup: THREE.Group;
  outfitGroup: THREE.Group;
  bracerL: THREE.Group;
  bracerR: THREE.Group;
  scaleMat: THREE.MeshPhysicalMaterial;
  finMat: THREE.MeshPhysicalMaterial;
  glowMat: THREE.MeshStandardMaterial;
  outfitMat1: THREE.MeshPhysicalMaterial;
  outfitMat2: THREE.MeshStandardMaterial;
  pearlMat: THREE.MeshPhysicalMaterial;
  ownedGeos: THREE.BufferGeometry[];
  lastBuildKey: string;
}

function trackGeo<T extends THREE.BufferGeometry>(parts: MerfolkRigParts, geo: T): T {
  parts.ownedGeos.push(geo);
  return geo;
}

function disposeDynamicGeos(parts: MerfolkRigParts): void {
  for (const g of parts.ownedGeos) {
    g.dispose();
  }
  parts.ownedGeos = [];
}

function createFlukeLobeShape(shapeId: string): THREE.Shape {
  const s = new THREE.Shape();
  if (shapeId === 'veil') {
    s.moveTo(0, 0);
    s.bezierCurveTo(0.24, -0.06, 0.56, -0.22, 0.52, -0.58);
    s.bezierCurveTo(0.48, -0.88, 0.34, -1.04, 0.2, -1.16);
    s.bezierCurveTo(0.24, -0.84, 0.16, -0.52, 0.0, -0.34);
    s.closePath();
    return s;
  }
  if (shapeId === 'crescent') {
    s.moveTo(0, 0.02);
    s.bezierCurveTo(0.32, 0.06, 0.68, -0.14, 0.72, -0.46);
    s.bezierCurveTo(0.56, -0.34, 0.36, -0.28, 0.18, -0.28);
    s.bezierCurveTo(0.1, -0.28, 0.04, -0.24, 0, -0.18);
    s.closePath();
    return s;
  }
  if (shapeId === 'fan') {
    s.moveTo(0, 0.02);
    s.bezierCurveTo(0.28, 0.04, 0.64, -0.06, 0.74, -0.36);
    s.quadraticCurveTo(0.62, -0.52, 0.54, -0.48);
    s.quadraticCurveTo(0.46, -0.66, 0.34, -0.6);
    s.quadraticCurveTo(0.24, -0.76, 0.08, -0.64);
    s.lineTo(0, -0.42);
    s.closePath();
    return s;
  }
  if (shapeId === 'dragon_fin') {
    s.moveTo(0, 0.04);
    s.lineTo(0.34, 0.08);
    s.lineTo(0.76, -0.26);
    s.lineTo(0.46, -0.34);
    s.lineTo(0.58, -0.68);
    s.lineTo(0.24, -0.52);
    s.lineTo(0.08, -0.82);
    s.lineTo(0, -0.38);
    s.closePath();
    return s;
  }
  // classic
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.26, 0.02, 0.56, -0.12, 0.6, -0.44);
  s.bezierCurveTo(0.62, -0.6, 0.48, -0.74, 0.32, -0.7);
  s.bezierCurveTo(0.18, -0.64, 0.12, -0.48, 0, -0.34);
  s.closePath();
  return s;
}

function createSideFinShape(styleId: string): THREE.Shape {
  const s = new THREE.Shape();
  if (styleId === 'coral') {
    s.moveTo(0, 0);
    s.bezierCurveTo(0.16, 0.08, 0.28, -0.04, 0.24, -0.18);
    s.quadraticCurveTo(0.16, -0.28, 0.18, -0.38);
    s.quadraticCurveTo(0.06, -0.32, 0, -0.26);
    s.closePath();
    return s;
  }
  s.moveTo(0, 0.04);
  s.bezierCurveTo(0.18, 0.06, 0.32, -0.12, 0.26, -0.38);
  s.bezierCurveTo(0.18, -0.46, 0.06, -0.36, 0, -0.24);
  s.closePath();
  return s;
}

export function createMerfolkRigParts(): MerfolkRigParts {
  const { map, bump } = ensureScaleTextures();

  const scaleMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    map,
    bumpMap: bump,
    bumpScale: 0.022,
    roughness: 0.24,
    metalness: 0.28,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
    iridescence: 0.85,
    iridescenceIOR: 1.45,
    emissive: new THREE.Color(0x0c4a6e),
    emissiveIntensity: 0.14,
  });

  const finMat = new THREE.MeshPhysicalMaterial({
    color: 0xc084fc,
    roughness: 0.22,
    metalness: 0.08,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
    iridescence: 0.75,
    iridescenceIOR: 1.38,
    emissive: new THREE.Color(0x67e8f9),
    emissiveIntensity: 0.18,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: new THREE.Color(0xbae6fd),
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.35,
  });

  const outfitMat1 = new THREE.MeshPhysicalMaterial({
    color: 0xf8e1f4,
    roughness: 0.32,
    metalness: 0.14,
    clearcoat: 0.5,
    clearcoatRoughness: 0.24,
  });

  const outfitMat2 = new THREE.MeshStandardMaterial({
    color: 0xe6c36e,
    roughness: 0.26,
    metalness: 0.74,
  });

  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8fa,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    iridescence: 0.85,
    iridescenceIOR: 1.5,
  });

  const tailRoot = new THREE.Group();
  tailRoot.visible = false;

  const hipPivot = new THREE.Group();
  tailRoot.add(hipPivot);

  const hipTrimGroup = new THREE.Group();
  hipPivot.add(hipTrimGroup);

  const upperSegGroup = new THREE.Group();
  hipPivot.add(upperSegGroup);

  const midPivot = new THREE.Group();
  midPivot.position.set(0, -0.34, 0);
  hipPivot.add(midPivot);

  const midSegGroup = new THREE.Group();
  midPivot.add(midSegGroup);

  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0, -0.32, 0);
  midPivot.add(lowerPivot);

  const lowerSegGroup = new THREE.Group();
  lowerPivot.add(lowerSegGroup);

  const flukePivot = new THREE.Group();
  flukePivot.position.set(0, -0.28, 0);
  lowerPivot.add(flukePivot);

  const flukeMeshGroup = new THREE.Group();
  flukePivot.add(flukeMeshGroup);

  const outfitGroup = new THREE.Group();
  outfitGroup.visible = false;

  const bracerL = new THREE.Group();
  bracerL.visible = false;
  const bracerR = new THREE.Group();
  bracerR.visible = false;

  return {
    tailRoot,
    hipPivot,
    midPivot,
    lowerPivot,
    flukePivot,
    hipTrimGroup,
    upperSegGroup,
    midSegGroup,
    lowerSegGroup,
    flukeMeshGroup,
    outfitGroup,
    bracerL,
    bracerR,
    scaleMat,
    finMat,
    glowMat,
    outfitMat1,
    outfitMat2,
    pearlMat,
    ownedGeos: [],
    lastBuildKey: '',
  };
}

function rebuildMerfolkGeometry(
  parts: MerfolkRigParts,
  styleId: string,
  shapeId: string,
  outfitId: string,
  form: MerfolkForm,
  hipScale: number
): void {
  disposeDynamicGeos(parts);
  parts.hipTrimGroup.clear();
  parts.upperSegGroup.clear();
  parts.midSegGroup.clear();
  parts.lowerSegGroup.clear();
  parts.flukeMeshGroup.clear();
  parts.outfitGroup.clear();
  parts.bracerL.clear();
  parts.bracerR.clear();

  const hw = THREE.MathUtils.clamp(hipScale, 0.85, 1.35);

  // ---- 1. Sculpted Seamless 3-Segment Tapered Tail ----
  const upperGeo = trackGeo(
    parts,
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.06),
        new THREE.Vector2(0.24 * hw, 0.04),
        new THREE.Vector2(0.265 * hw, -0.06),
        new THREE.Vector2(0.235 * hw, -0.2),
        new THREE.Vector2(0.185 * hw, -0.35),
        new THREE.Vector2(0.0, -0.37),
      ],
      28
    )
  );
  upperGeo.scale(1.04, 1.0, 0.86);
  const upperMesh = new THREE.Mesh(upperGeo, parts.scaleMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  parts.upperSegGroup.add(upperMesh);

  const midGeo = trackGeo(
    parts,
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.05),
        new THREE.Vector2(0.19 * hw, 0.02),
        new THREE.Vector2(0.165 * hw, -0.14),
        new THREE.Vector2(0.125 * hw, -0.32),
        new THREE.Vector2(0.0, -0.34),
      ],
      24
    )
  );
  midGeo.scale(0.98, 1.0, 0.84);
  const midMesh = new THREE.Mesh(midGeo, parts.scaleMat);
  midMesh.castShadow = true;
  midMesh.receiveShadow = true;
  parts.midSegGroup.add(midMesh);

  const lowerGeo = trackGeo(
    parts,
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.05),
        new THREE.Vector2(0.13 * hw, 0.02),
        new THREE.Vector2(0.105 * hw, -0.12),
        new THREE.Vector2(0.072 * hw, -0.28),
        new THREE.Vector2(0.0, -0.3),
      ],
      22
    )
  );
  lowerGeo.scale(0.94, 1.0, 0.8);
  const lowerMesh = new THREE.Mesh(lowerGeo, parts.scaleMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  parts.lowerSegGroup.add(lowerMesh);

  // ---- 2. Waist Collar, Pearls & Hip Fins ----
  const beltGeo = trackGeo(parts, new THREE.TorusGeometry(0.245 * hw, 0.032, 12, 32));
  beltGeo.rotateX(Math.PI / 2);
  beltGeo.scale(1.06, 1.0, 0.88);
  const belt = new THREE.Mesh(beltGeo, styleId === 'golden' ? parts.outfitMat2 : parts.glowMat);
  belt.position.y = 0.03;
  parts.hipTrimGroup.add(belt);

  // Pearl/gem waist ring & front medallion
  const beadGeo = trackGeo(parts, new THREE.SphereGeometry(0.024, 10, 8));
  const beadMat = styleId === 'pearl' || styleId === 'coral' ? parts.pearlMat : parts.outfitMat2;
  const beadCount = 10;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    const bead = new THREE.Mesh(beadGeo, beadMat);
    bead.position.set(
      Math.cos(a) * 0.258 * hw,
      0.015 - Math.abs(Math.sin(a)) * 0.025,
      Math.sin(a) * 0.215 * hw
    );
    parts.hipTrimGroup.add(bead);
  }
  const centerGemGeo = trackGeo(parts, new THREE.OctahedronGeometry(0.048, 0));
  const centerGem = new THREE.Mesh(centerGemGeo, parts.glowMat);
  centerGem.position.set(0, 0.005, 0.23 * hw);
  centerGem.scale.set(0.95, 1.15, 0.55);
  parts.hipTrimGroup.add(centerGem);

  // Delicate flared hip fins on left & right sides (and dorsal spine for shark/coral/abyssal/golden)
  const hipFinGeo = trackGeo(
    parts,
    new THREE.ExtrudeGeometry(createSideFinShape(styleId), {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    })
  );
  for (const k of [-1, 1]) {
    const hfin = new THREE.Mesh(hipFinGeo, parts.finMat);
    hfin.position.set(k * 0.22 * hw, 0.02, 0.0);
    hfin.scale.set(k, 1, 1);
    hfin.rotation.set(0.08, -k * 0.26, -k * 0.14);
    parts.hipTrimGroup.add(hfin);
  }

  // Dorsal spine & glowing accent ridges along the back of the tail
  if (styleId === 'shark' || styleId === 'coral' || styleId === 'abyssal' || styleId === 'golden') {
    const ridgeGeo = trackGeo(parts, new THREE.ConeGeometry(0.036, 0.14, 6));
    for (let i = 0; i < 3; i++) {
      const rMesh = new THREE.Mesh(ridgeGeo, styleId === 'abyssal' ? parts.glowMat : parts.finMat);
      rMesh.position.set(0, -0.06 - i * 0.095, -0.175 * hw + i * 0.018);
      rMesh.rotation.x = -Math.PI * 0.62;
      rMesh.scale.set(0.55, 0.9 - i * 0.15, 1.0);
      parts.midSegGroup.add(rMesh);
    }
  }
  if (styleId === 'abyssal' || styleId === 'pearl') {
    const spotGeo = trackGeo(parts, new THREE.SphereGeometry(0.018, 8, 6));
    for (let i = 0; i < 4; i++) {
      for (const k of [-1, 1]) {
        const spot = new THREE.Mesh(spotGeo, parts.glowMat);
        spot.position.set(k * (0.14 - i * 0.018) * hw, -0.05 - i * 0.075, 0.08 - i * 0.012);
        parts.midSegGroup.add(spot);
      }
    }
  }

  // ---- 3. Twin Sculpted Bilateral Fluke Fins ----
  const flukeCollarGeo = trackGeo(parts, new THREE.TorusGeometry(0.078 * hw, 0.022, 10, 22));
  flukeCollarGeo.rotateX(Math.PI / 2);
  const flukeCollar = new THREE.Mesh(flukeCollarGeo, parts.glowMat);
  flukeCollar.position.y = 0.01;
  parts.flukeMeshGroup.add(flukeCollar);

  const lobeShape = createFlukeLobeShape(shapeId);
  const lobeGeo = trackGeo(
    parts,
    new THREE.ExtrudeGeometry(lobeShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    })
  );
  lobeGeo.translate(0, 0, -0.012);

  const ribGeo = trackGeo(parts, new THREE.CylinderGeometry(0.008, 0.016, 0.44, 6));
  for (const k of [-1, 1]) {
    const lobeGrp = new THREE.Group();
    const lobe = new THREE.Mesh(lobeGeo, parts.finMat);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    lobeGrp.add(lobe);

    // Sculpted glowing fin rays fanning inside each fluke lobe
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(ribGeo, parts.glowMat);
      const ang = -0.35 - r * 0.36;
      rib.position.set(Math.sin(-ang) * 0.19 + 0.04, -Math.cos(ang) * 0.18, 0.016);
      rib.rotation.z = -ang;
      rib.scale.set(0.85, 0.8 + r * 0.1, 0.7);
      lobeGrp.add(rib);
    }
    lobeGrp.scale.set(k * (shapeId === 'fan' ? 1.12 : 1.0), 1.0, 1.0);
    lobeGrp.rotation.y = k * 0.08;
    parts.flukeMeshGroup.add(lobeGrp);
  }

  // Trailing ribbon streamers for 'veil' shape
  if (shapeId === 'veil') {
    const veilGeo = trackGeo(parts, new THREE.PlaneGeometry(0.14, 0.56));
    for (const k of [-1, 1]) {
      const rib = new THREE.Mesh(veilGeo, parts.finMat);
      rib.position.set(k * 0.28, -0.58, -0.03);
      rib.rotation.set(0.22, 0, k * 0.24);
      parts.flukeMeshGroup.add(rib);
    }
  }

  // ---- 4. Sculpted Underwater Outfits (Mermaid & Merman) ----
  const isFemale = form === 'female';
  const strapGeo = trackGeo(parts, new THREE.TorusGeometry(0.18, 0.016, 8, 20, Math.PI * 1.15));

  if (outfitId === 'pearl_shell') {
    const shellGeo = trackGeo(parts, new THREE.SphereGeometry(0.115, 16, 12, 0, Math.PI, 0, Math.PI));
    shellGeo.scale(1.08, 0.96, 0.62);
    for (const k of [-1, 1]) {
      const cup = new THREE.Mesh(shellGeo, parts.outfitMat1);
      cup.position.set(k * 0.105, -0.02, 0.215);
      cup.rotation.y = k * 0.22;
      cup.rotation.x = 0.08;
      parts.outfitGroup.add(cup);

      // Scalloped rib ridges across shell
      const rGeo = trackGeo(parts, new THREE.BoxGeometry(0.012, 0.11, 0.018));
      for (let r = -1; r <= 1; r++) {
        const rib = new THREE.Mesh(rGeo, parts.outfitMat2);
        rib.position.set(k * 0.105 + r * 0.032, -0.02, 0.278);
        rib.rotation.z = -r * 0.24;
        parts.outfitGroup.add(rib);
      }
    }
    // Central starfish clasp + pearl halter straps
    const clasp = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.032, 0)), parts.outfitMat2);
    clasp.position.set(0, -0.025, 0.268);
    parts.outfitGroup.add(clasp);
    const halter = new THREE.Mesh(strapGeo, parts.pearlMat);
    halter.position.set(0, 0.16, 0.02);
    halter.rotation.x = Math.PI * 0.45;
    halter.rotation.z = -Math.PI * 0.08;
    parts.outfitGroup.add(halter);
    const backBand = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(0.245, 0.02, 8, 28)),
      parts.pearlMat
    );
    backBand.rotation.x = Math.PI / 2;
    backBand.position.set(0, -0.025, 0);
    backBand.scale.set(1.06, 0.9, 1.0);
    parts.outfitGroup.add(backBand);
  } else if (outfitId === 'triton_harness') {
    // Diagonal crossed ocean-guardian chest straps + trident medallion + shoulder fin guard
    const bandGeo = trackGeo(parts, new THREE.TorusGeometry(0.268, 0.028, 10, 28));
    const s1 = new THREE.Mesh(bandGeo, parts.outfitMat1);
    s1.position.set(0, 0.01, 0);
    s1.rotation.set(0.32, 0.25, 0.72);
    s1.scale.set(1.02, 1.15, 0.92);
    parts.outfitGroup.add(s1);

    const s2 = new THREE.Mesh(bandGeo, parts.outfitMat2);
    s2.position.set(0, 0.01, 0);
    s2.rotation.set(0.32, -0.25, -0.72);
    s2.scale.set(0.98, 1.12, 0.9);
    parts.outfitGroup.add(s2);

    const emblem = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.056, 0)), parts.outfitMat2);
    emblem.position.set(0, 0.02, 0.265);
    emblem.scale.set(1.0, 1.15, 0.45);
    parts.outfitGroup.add(emblem);
    const gem = new THREE.Mesh(trackGeo(parts, new THREE.SphereGeometry(0.026, 10, 8)), parts.glowMat);
    gem.position.set(0, 0.02, 0.286);
    parts.outfitGroup.add(gem);

    // Sculpted layered left shoulder fin pauldron
    const pauldronGeo = trackGeo(parts, new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI, 0, Math.PI * 0.65));
    const pld = new THREE.Mesh(pauldronGeo, parts.outfitMat2);
    pld.position.set(-0.27, 0.16, 0);
    pld.rotation.z = 0.55;
    pld.scale.set(1.1, 0.85, 1.0);
    parts.outfitGroup.add(pld);
  } else if (outfitId === 'coral_wrap' || outfitId === 'kelp_tunic' || outfitId === 'bubble_silk') {
    const bandGeo = trackGeo(
      parts,
      new THREE.CylinderGeometry(0.26, 0.245, isFemale ? 0.22 : 0.25, 24, 1, false)
    );
    bandGeo.scale(1.04, 1.0, 0.86);
    const band = new THREE.Mesh(bandGeo, parts.outfitMat1);
    band.position.set(0, -0.02, 0);
    parts.outfitGroup.add(band);

    const trimTop = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(0.258, 0.02, 8, 28)),
      parts.outfitMat2
    );
    trimTop.rotation.x = Math.PI / 2;
    trimTop.position.set(0, isFemale ? 0.08 : 0.095, 0);
    trimTop.scale.set(1.04, 0.86, 1.0);
    parts.outfitGroup.add(trimTop);

    // Shoulder ornament beads / coral petals
    const orbGeo = trackGeo(parts, new THREE.SphereGeometry(0.036, 10, 8));
    for (const k of [-1, 1]) {
      const sh = new THREE.Mesh(orbGeo, outfitId === 'coral_wrap' ? parts.outfitMat2 : parts.pearlMat);
      sh.position.set(k * 0.24, 0.14, 0.06);
      parts.outfitGroup.add(sh);
    }
    const clasp = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.04, 0)), parts.glowMat);
    clasp.position.set(0, 0.06, 0.24);
    parts.outfitGroup.add(clasp);
  } else if (outfitId === 'golden_regalia' || outfitId === 'abyssal_armor') {
    // Ornate chest armor collar + glowing core gem + twin shoulder wing-guards
    const plateGeo = trackGeo(parts, new THREE.CylinderGeometry(0.258, 0.24, 0.34, 24));
    plateGeo.scale(1.05, 1.0, 0.88);
    const plate = new THREE.Mesh(plateGeo, parts.outfitMat1);
    plate.position.set(0, -0.03, 0);
    parts.outfitGroup.add(plate);

    const collar = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(0.215, 0.028, 10, 26)),
      parts.outfitMat2
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.15, 0.01);
    collar.scale.set(1.06, 0.9, 1.0);
    parts.outfitGroup.add(collar);

    const core = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.052, 0)), parts.glowMat);
    core.position.set(0, 0.04, 0.25);
    core.scale.set(0.95, 1.25, 0.5);
    parts.outfitGroup.add(core);

    const wingGeo = trackGeo(parts, new THREE.ConeGeometry(0.055, 0.2, 6));
    for (const k of [-1, 1]) {
      const sh = new THREE.Mesh(wingGeo, parts.outfitMat2);
      sh.position.set(k * 0.29, 0.18, 0);
      sh.rotation.z = -k * 1.15;
      parts.outfitGroup.add(sh);
    }
  } else {
    // 'minimal': clean shell pendant necklace + pearl cord
    const cord = new THREE.Mesh(
      trackGeo(parts, new THREE.TorusGeometry(0.185, 0.012, 8, 22)),
      parts.pearlMat
    );
    cord.rotation.x = Math.PI / 2 + 0.22;
    cord.position.set(0, 0.13, 0.03);
    parts.outfitGroup.add(cord);
    const pendant = new THREE.Mesh(trackGeo(parts, new THREE.OctahedronGeometry(0.038, 0)), parts.glowMat);
    pendant.position.set(0, 0.04, 0.245);
    parts.outfitGroup.add(pendant);
  }

  // ---- 5. Matching Forearm Bracers with Tiny Finlets ----
  const cuffGeo = trackGeo(parts, new THREE.CylinderGeometry(0.072, 0.068, 0.09, 14));
  const finletGeo = trackGeo(parts, new THREE.ConeGeometry(0.025, 0.11, 5));
  for (const [grp, k] of [
    [parts.bracerL, -1],
    [parts.bracerR, 1],
  ] as const) {
    const cuff = new THREE.Mesh(cuffGeo, outfitId === 'abyssal_armor' ? parts.glowMat : parts.outfitMat2);
    cuff.position.set(0, -0.09, 0);
    grp.add(cuff);
    const fl = new THREE.Mesh(finletGeo, parts.finMat);
    fl.position.set(k * 0.072, -0.07, -0.025);
    fl.rotation.set(0.35, 0, -k * 0.85);
    grp.add(fl);
  }
}

export interface UpdateMerfolkOpts {
  visible: boolean;
  styleId?: string;
  shapeId?: string;
  outfitId?: string;
  form: MerfolkForm;
  tailCol1?: string;
  tailCol2?: string;
  glowCol?: string;
  iridescent?: boolean;
  outfitCol1?: string;
  outfitCol2?: string;
  hipBaseY: number;
  hipWidthScale: number;
  time: number;
  isMoving: boolean;
  studioPreview?: boolean;
  revealScale?: number;
}

/**
 * Updates merfolk tail geometry (cached by key), colors, iridescent shimmer,
 * and sinusoidal dolphin-kick swimming animation. Returns optional vertical lift
 * offset so upright studio previews keep the full fluke cleanly above the plinth.
 */
export function updateMerfolkRigParts(parts: MerfolkRigParts, opts: UpdateMerfolkOpts): number {
  parts.tailRoot.visible = opts.visible;
  parts.outfitGroup.visible = opts.visible;
  parts.bracerL.visible = opts.visible;
  parts.bracerR.visible = opts.visible;
  if (!opts.visible) return 0;

  const styleDef = getMerfolkTailStyleDef(opts.styleId);
  const shapeId = opts.shapeId || 'classic';
  const outfitDef = getMerfolkOutfitDef(opts.outfitId, opts.form);
  const buildKey = `${styleDef.id}|${shapeId}|${outfitDef.id}|${opts.form}|${opts.hipWidthScale.toFixed(2)}`;

  if (parts.lastBuildKey !== buildKey) {
    parts.lastBuildKey = buildKey;
    rebuildMerfolkGeometry(parts, styleDef.id, shapeId, outfitDef.id, opts.form, opts.hipWidthScale);
  }

  const col1 = opts.tailCol1 || styleDef.defaultCol1;
  const col2 = opts.tailCol2 || styleDef.defaultCol2;
  const glow = opts.glowCol || styleDef.defaultGlow;
  const irid = opts.iridescent ?? styleDef.defaultIridescent;
  const oCol1 = opts.outfitCol1 || outfitDef.defaultCol1;
  const oCol2 = opts.outfitCol2 || outfitDef.defaultCol2;

  parts.scaleMat.color.set(col1);
  parts.scaleMat.emissive.set(col1);
  parts.scaleMat.emissiveIntensity = irid ? 0.16 : 0.06;
  parts.scaleMat.iridescence = irid ? 0.9 : 0.1;

  parts.finMat.color.set(col2);
  parts.finMat.emissive.set(glow);
  parts.finMat.emissiveIntensity = irid ? 0.24 : 0.1;
  parts.finMat.iridescence = irid ? 0.85 : 0.1;

  parts.glowMat.color.set(glow);
  parts.glowMat.emissive.set(glow);
  parts.glowMat.emissiveIntensity = 0.58 + Math.sin(opts.time * 3.6) * 0.16;

  parts.outfitMat1.color.set(oCol1);
  parts.outfitMat2.color.set(oCol2);

  // Anchor tail seamlessly to waist/hip line
  parts.tailRoot.position.set(0, opts.hipBaseY + 0.03, 0);

  const reveal = opts.revealScale !== undefined ? THREE.MathUtils.clamp(opts.revealScale, 0.01, 1.25) : 1.0;
  parts.tailRoot.scale.set(
    THREE.MathUtils.lerp(0.25, 1.0, Math.min(1, reveal)) * (reveal > 1 ? 1 + (reveal - 1) * 0.2 : 1),
    reveal,
    THREE.MathUtils.lerp(0.25, 1.0, Math.min(1, reveal)) * (reveal > 1 ? 1 + (reveal - 1) * 0.2 : 1)
  );

  // Graceful traveling-wave dolphin kick (horizontal undulation when swimming, elegant S-curve in studio preview)
  if (opts.studioPreview) {
    const ph = opts.time * 2.1;
    parts.hipPivot.rotation.set(0.18 + Math.sin(ph) * 0.04, 0, Math.sin(ph * 0.7) * 0.08);
    parts.midPivot.rotation.set(0.32 + Math.sin(ph - 0.65) * 0.08, 0, Math.sin(ph * 0.7 - 0.6) * 0.1);
    parts.lowerPivot.rotation.set(0.42 + Math.sin(ph - 1.3) * 0.12, 0, Math.sin(ph * 0.7 - 1.1) * 0.12);
    parts.flukePivot.rotation.set(0.34 + Math.sin(ph - 1.95) * 0.16, Math.sin(ph * 0.6) * 0.08, 0);
    return 0.34;
  }

  const speed = opts.isMoving ? 6.2 : 2.5;
  const amp = opts.isMoving ? 1.0 : 0.42;
  const ph = opts.time * speed;
  parts.hipPivot.rotation.set(Math.sin(ph) * 0.16 * amp, 0, Math.sin(ph * 0.5) * 0.04 * amp);
  parts.midPivot.rotation.set(Math.sin(ph - 0.65) * 0.24 * amp, 0, 0);
  parts.lowerPivot.rotation.set(Math.sin(ph - 1.3) * 0.32 * amp, 0, 0);
  parts.flukePivot.rotation.set(Math.sin(ph - 1.95) * 0.38 * amp, 0, Math.cos(ph * 0.5) * 0.06 * amp);
  return 0;
}

export function disposeMerfolkRigParts(parts: MerfolkRigParts | undefined): void {
  if (!parts) return;
  disposeDynamicGeos(parts);
  parts.scaleMat.dispose();
  parts.finMat.dispose();
  parts.glowMat.dispose();
  parts.outfitMat1.dispose();
  parts.outfitMat2.dispose();
  parts.pearlMat.dispose();
}
