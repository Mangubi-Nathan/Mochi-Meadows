import * as THREE from 'three';
import { ArchMaterialPack } from './architecturePack3D';
import { WORLD_ANCHORS } from './worldAnchors';

export interface SkyCastleBuildResult {
  group: THREE.Group;
  update: (t: number) => void;
}

/**
 * Stamps 1:1 walkable/solid collision tiles (`SD = 10` invisible custom solid footprint)
 * directly matching Grand Cirrus Castle's outer curtain walls, corner bastions,
 * gatehouse keeps, and throne dais backdrop — leaving wide arched gates,
 * Fountain Courtyard, Great Hall, West Conservatory, and East Treasury 100% open & explorable.
 */
export function stampGrandCirrusCastleLayout(
  SB: Uint8Array,
  SD: Uint8Array,
  N: number
): void {
  const AS = WORLD_ANCHORS.sky;
  const KX = AS.cirrusCastle.tx;
  const KY = AS.cirrusCastle.ty;

  const setTile = (x: number, y: number, sb: number, sd: number) => {
    if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) return;
    const idx = y * N + x;
    SB[idx] = sb;
    SD[idx] = sd;
  };

  // 1. Gleaming marble castle interior floor (dx -13..+13, dz -15..+13)
  for (let dz = -15; dz <= 13; dz++) {
    for (let dx = -13; dx <= 13; dx++) {
      const isCarpet = Math.abs(dx) <= 1 && dz >= -9 && dz <= 12;
      const isGoldRing =
        Math.abs(Math.hypot(dx, dz - 6) - 4.2) < 0.8 ||
        (Math.abs(dx) <= 3 && dz >= -10 && dz <= -7);
      setTile(KX + dx, KY + dz, isCarpet || isGoldRing ? 4 : 2, 0);
    }
  }

  // 2. Solid Outer Curtain Walls (SD = 10: invisible custom collision block, no box turret drawn!)
  for (let dx = -12; dx <= 12; dx++) {
    // North curtain wall (solid)
    setTile(KX + dx, KY - 14, 2, 10);
    // South curtain wall — leave HUGE 5-tile central Grand Gatehouse arch OPEN (dx -2..+2)
    if (Math.abs(dx) > 2) {
      setTile(KX + dx, KY + 12, 2, 10);
    }
  }
  for (let dz = -14; dz <= 12; dz++) {
    // West & East curtain walls — leave 3-tile Postern Gates OPEN (dz -1..+1) leading to districts!
    if (Math.abs(dz) > 1) {
      setTile(KX - 12, KY + dz, 2, 10);
      setTile(KX + 12, KY + dz, 2, 10);
    }
  }

  // 3. Solid Corner Bastion Towers & Gatehouse Keeps (tight footprints matching 3D geometry)
  const solidBlocks: [number, number][] = [
    [-12, -14], [-11, -14], [-12, -13],
    [12, -14], [11, -14], [12, -13],
    [-12, 12], [-11, 12], [-12, 11],
    [12, 12], [11, 12], [12, 11],
    [-4, 12], [-5, 12], [4, 12], [5, 12], // twin gatehouse keeps flanking arch
    [-5, 6], [5, 6], // twin courtyard fountain pools
    [0, -11], [-1, -11], [1, -11], // throne dais backrest
  ];
  for (const [dx, dz] of solidBlocks) {
    setTile(KX + dx, KY + dz, 4, 10);
  }

  // 4. Open colonnade side pillars (subtle spacing so players weave freely into Conservatory/Treasury)
  for (const dz of [-10, -6, -2, 2]) {
    setTile(KX - 8, KY + dz, 4, 10);
    setTile(KX + 8, KY + dz, 4, 10);
  }

  // 5. Royal South Grand Promenade & Sunbell Plaza avenue
  for (let dz = 13; dz <= 32; dz++) {
    for (let dx = -7; dx <= 7; dx++) {
      const isCenter = Math.abs(dx) <= 2;
      const isBorder = Math.abs(dx) === 7;
      setTile(KX + dx, KY + dz, isCenter ? 4 : 2, isBorder && dz % 6 === 0 ? 2 : 0);
    }
  }
  // Wide Sunbell Plaza circular hub
  const sp = AS.sunbellPlaza;
  for (let dz = -10; dz <= 10; dz++) {
    for (let dx = -10; dx <= 10; dx++) {
      const r = Math.hypot(dx, dz);
      if (r <= 10) {
        setTile(sp.tx + dx, sp.ty + dz, r < 3.5 || Math.abs(r - 7.5) < 0.9 ? 4 : 2, 0);
      }
    }
  }
  // Central Sunbell fountain/bell monument solid core
  setTile(sp.tx, sp.ty, 4, 10);

  // 6. West Royal Road -> Cloudhaven Quarter & East Royal Road -> Starwing Garrison
  for (let dx = -36; dx <= 36; dx++) {
    if (Math.abs(dx) <= 13) continue;
    for (let dz = -2; dz <= 2; dz++) {
      setTile(KX + dx, KY + dz, Math.abs(dz) === 0 ? 4 : 2, 0);
    }
  }
  // Cloudhaven Quarter plaza & Starwing Garrison training ring
  for (const distAnchor of [AS.cloudhavenQuarter, AS.starwingGarrison, AS.celestialGardens]) {
    for (let dz = -11; dz <= 11; dz++) {
      for (let dx = -11; dx <= 11; dx++) {
        const r = Math.hypot(dx, dz);
        if (r <= 11) {
          setTile(
            distAnchor.tx + dx,
            distAnchor.ty + dz,
            r < 3.5 ? 4 : r < 8.5 ? 2 : 1,
            0
          );
        }
      }
    }
  }
  // North Royal Avenue -> Celestial Gardens
  for (let dz = -34; dz <= -15; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      setTile(KX + dx, KY + dz, Math.abs(dx) <= 1 ? 4 : 2, 0);
    }
  }

  // 7. Grand Marble Sky-Bridges connecting the Royal Continent to all outer Sky Kingdoms!
  const carveSkyBridge = (x0: number, y0: number, x1: number, y1: number, halfW = 2) => {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4);
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const cx = Math.round(x0 + (x1 - x0) * f);
      const cy = Math.round(y0 + (y1 - y0) * f);
      for (let dy = -halfW; dy <= halfW; dy++) {
        for (let dx = -halfW; dx <= halfW; dx++) {
          const isEdge = Math.abs(dx) === halfW || Math.abs(dy) === halfW;
          const idx = (cy + dy) * N + (cx + dx);
          if (cx + dx >= 2 && cy + dy >= 2 && cx + dx < N - 2 && cy + dy < N - 2) {
            if (SB[idx] === 0) {
              SB[idx] = isEdge ? 4 : 2;
              SD[idx] = 0;
            }
          }
        }
      }
    }
  };
  carveSkyBridge(AS.cloudhavenQuarter.tx - 8, AS.cloudhavenQuarter.ty + 4, AS.nimbusMarket.tx + 6, AS.nimbusMarket.ty - 4, 2);
  carveSkyBridge(AS.nimbusMarket.tx - 4, AS.nimbusMarket.ty + 8, AS.aetherGarden.tx + 2, AS.aetherGarden.ty - 8, 2);
  carveSkyBridge(AS.starwingGarrison.tx + 8, AS.starwingGarrison.ty + 4, AS.sunriseUpdraftSpire.tx - 8, AS.sunriseUpdraftSpire.ty - 4, 2);
  carveSkyBridge(AS.sunbellPlaza.tx + 6, AS.sunbellPlaza.ty + 6, AS.sunriseUpdraftSpire.tx - 10, AS.sunriseUpdraftSpire.ty - 2, 2);
}

/**
 * Builds the colossal, truly explorable Grand Cirrus Castle (25×27 tiles),
 * featuring towering pearl-marble curtain walls, corner bastions, vaulted gatehouse,
 * twin courtyard fountains, open-air cathedral Great Hall with sapphire carpet & Sun Throne,
 * West Conservatory, East Sun Treasury, soaring golden sun-dome & 3 circling golden sky-galleons.
 */
export function buildGrandCirrusCastle3D(
  pack: ArchMaterialPack,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  mkArchMat: (
    color: number,
    style: 'plaster' | 'shingles' | 'masonry' | 'timber' | 'marble' | 'crystal',
    extra?: Partial<THREE.MeshStandardMaterialParameters>
  ) => THREE.MeshStandardMaterial
): SkyCastleBuildResult {
  const g = new THREE.Group();

  const marbleMat = pack.marble;
  const stoneMat = pack.masonry;
  const goldMat = pack.gold;
  const skyBlueMat = pack.shingleTeal;
  const roseRoofMat = pack.shingleCoral;
  const woodMat = pack.timber;
  const warmWinMat = pack.warmWindow;
  const cyanGlassMat = pack.crystalCyan;

  const royalBlueMat = mkArchMat(0x1f4ca8, 'shingles', { roughness: 0.44, metalness: 0.14 });
  const deepVelvetMat = mkArchMat(0x2856c2, 'plaster', { roughness: 0.78 });
  const goldTrimMat = mkArchMat(0xf5c85b, 'marble', { roughness: 0.24, metalness: 0.78 });
  const fountainWaterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5be3ff,
      emissive: 0x1ea8d8,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.85,
    })
  );
  const bannerMatA = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.62,
      side: THREE.DoubleSide,
    })
  );
  const bannerMatB = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      roughness: 0.62,
      side: THREE.DoubleSide,
    })
  );

  // ==================== 1. POLISHED COURTYARD & GREAT HALL FLOOR INLAYS ====================
  const carpetMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.06, 22.8)), deepVelvetMat);
  carpetMain.position.set(0, 0.05, 1.4);
  carpetMain.receiveShadow = true;
  const carpetTrimL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.075, 22.8)), goldTrimMat);
  carpetTrimL.position.set(-1.32, 0.055, 1.4);
  const carpetTrimR = carpetTrimL.clone();
  carpetTrimR.position.x = 1.32;
  g.add(carpetMain, carpetTrimL, carpetTrimR);

  // ==================== 2. OUTER CURTAIN WALLS & CRENELLATIONS ====================
  const addCurtainWall = (x: number, z: number, len: number, alongX: boolean, height = 3.6) => {
    const wall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(alongX ? len : 0.92, height, alongX ? 0.92 : len)),
      marbleMat
    );
    wall.position.set(x, height / 2, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    // Gold base plinth & top walkway parapet cornice
    const trimTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(alongX ? len + 0.16 : 1.18, 0.24, alongX ? 1.18 : len + 0.16)),
      goldTrimMat
    );
    trimTop.position.set(x, height + 0.12, z);
    g.add(trimTop);

    // Crenellations / merlons along wall top
    const merlonCount = Math.max(2, Math.floor(len / 1.4));
    const merlonGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.56, 0.55));
    for (let i = 0; i < merlonCount; i++) {
      const off = -len / 2 + 0.7 + (i / Math.max(1, merlonCount - 1)) * (len - 1.4);
      const m = new THREE.Mesh(merlonGeo, marbleMat);
      m.position.set(alongX ? x + off : x, height + 0.52, alongX ? z : z + off);
      g.add(m);
    }
  };

  // North Curtain Wall (solid majestic backdrop)
  addCurtainWall(0, -14, 24.4, true, 4.4);
  // South Curtain Wall left & right of 5-tile wide Grand Gatehouse opening
  addCurtainWall(-7.6, 12, 9.2, true, 3.6);
  addCurtainWall(7.6, 12, 9.2, true, 3.6);
  // West Curtain Wall north & south of 3-tile wide West Postern Gate
  addCurtainWall(-12, -8.2, 11.6, false, 3.6);
  addCurtainWall(-12, 6.8, 10.4, false, 3.6);
  // East Curtain Wall north & south of 3-tile wide East Postern Gate
  addCurtainWall(12, -8.2, 11.6, false, 3.6);
  addCurtainWall(12, 6.8, 10.4, false, 3.6);

  // ==================== 3. BASTION TOWERS & GATEHOUSE KEEPS ====================
  const animatedBanners: THREE.Mesh[] = [];
  const addRoyalTower = (x: number, z: number, radius: number, height: number, roofColor: 'blue' | 'rose' | 'royal') => {
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);

    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius * 1.16, radius * 1.28, 0.75, 12)), stoneMat);
    plinth.position.y = 0.375;
    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius, radius * 1.06, height, 12)), marbleMat);
    shaft.position.y = height / 2 + 0.65;
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius * 1.24, radius * 1.1, 0.42, 12)), goldTrimMat);
    collar.position.y = height + 0.65;

    const belfry = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, 1.4, 12)), marbleMat);
    belfry.position.y = height + 1.5;

    const roofMat = roofColor === 'rose' ? roseRoofMat : roofColor === 'royal' ? royalBlueMat : skyBlueMat;
    const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(radius * 1.26, radius * 3.1, 12)), roofMat);
    spire.position.y = height + 2.1 + radius * 1.55;
    spire.castShadow = true;

    const finial = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(radius * 0.3, 0)), goldMat);
    finial.position.y = height + 2.25 + radius * 3.1;

    // Glowing arched lancet windows facing outward
    const winGeo = trackGeo(new THREE.BoxGeometry(0.32, 1.1, 0.14));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const w = new THREE.Mesh(winGeo, warmWinMat);
      w.position.set(Math.sin(a) * (radius + 0.02), height * 0.68, Math.cos(a) * (radius + 0.02));
      w.rotation.y = a;
      tg.add(w);
    }

    // Fluttering heraldic pennant banner
    const banner = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.95, 2.35)),
      roofColor === 'rose' ? bannerMatB : bannerMatA
    );
    banner.position.set(0, height * 0.85, radius + 0.28);
    animatedBanners.push(banner);

    tg.add(plinth, shaft, collar, belfry, spire, finial, banner);
    g.add(tg);
  };

  // 4 Monumental Outer Corner Bastions
  addRoyalTower(-12, -14, 1.55, 8.6, 'royal');
  addRoyalTower(12, -14, 1.55, 8.6, 'royal');
  addRoyalTower(-12, 12, 1.48, 7.2, 'blue');
  addRoyalTower(12, 12, 1.48, 7.2, 'blue');

  // 2 Towering Gatehouse Keeps flanking the open 5-tile South Grand Arch
  addRoyalTower(-4.5, 12, 1.32, 7.8, 'rose');
  addRoyalTower(4.5, 12, 1.32, 7.8, 'rose');

  // Lofty Vaulted Gatehouse Overhead Arch Bridge (high clearance so players & camera stroll straight under!)
  const gateBridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 1.45, 2.1)), marbleMat);
  gateBridge.position.set(0, 5.45, 12);
  gateBridge.castShadow = true;
  const gateTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.28, 2.4)), goldTrimMat);
  gateTrim.position.set(0, 6.26, 12);
  const gateCrest = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.82, 0.14, 10, 24)), goldMat);
  gateCrest.position.set(0, 5.48, 13.08);
  const gateJewel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.45, 0)), cyanGlassMat);
  gateJewel.position.set(0, 5.48, 13.12);
  g.add(gateBridge, gateTrim, gateCrest, gateJewel);

  // Side Postern Gate Overhead Arches (West & East)
  for (const sx of [-12, 12]) {
    const pArch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.15, 4.4)), marbleMat);
    pArch.position.set(sx, 4.85, 0);
    const pCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.24, 4.8)), goldTrimMat);
    pCap.position.set(sx, 5.5, 0);
    g.add(pArch, pCap);
  }

  // ==================== 4. TWIN COURTYARD GOLDEN FOUNTAINS ====================
  const waterJets: THREE.Mesh[] = [];
  const addFountain = (fx: number, fz: number) => {
    const fg = new THREE.Group();
    fg.position.set(fx, 0, fz);
    const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.65, 1.85, 0.56, 16)), marbleMat);
    basin.position.y = 0.28;
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.66, 0.13, 8, 24)), goldTrimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.56;
    const water = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.52, 1.52, 0.08, 16)), fountainWaterMat);
    water.position.y = 0.5;
    const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.36, 1.4, 10)), goldTrimMat);
    pillar.position.y = 1.1;
    const topDish = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.88, 0.36, 0.28, 12)), marbleMat);
    topDish.position.y = 1.72;
    const jet = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.45, 0.95, 10)), fountainWaterMat);
    jet.position.y = 2.25;
    waterJets.push(jet);
    fg.add(basin, rim, water, pillar, topDish, jet);
    g.add(fg);
  };
  addFountain(-5.5, 6);
  addFountain(5.5, 6);

  // ==================== 5. GRAND OPEN-AIR GREAT HALL, COLONNADES & SOARING SUN-DOME ====================
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 7.6, 10));
  const colCapGeo = trackGeo(new THREE.BoxGeometry(1.22, 0.36, 1.22));
  const lampOrbGeo = trackGeo(new THREE.SphereGeometry(0.22, 10, 8));
  for (const dz of [-10, -6, -2, 2]) {
    for (const sx of [-8, 8]) {
      const col = new THREE.Mesh(colGeo, marbleMat);
      col.position.set(sx, 3.8, dz);
      col.castShadow = true;
      const cap = new THREE.Mesh(colCapGeo, goldTrimMat);
      cap.position.set(sx, 7.6, dz);
      const base = new THREE.Mesh(colCapGeo, stoneMat);
      base.position.set(sx, 0.18, dz);
      const lamp = new THREE.Mesh(lampOrbGeo, warmWinMat);
      lamp.position.set(sx + (sx < 0 ? 0.68 : -0.68), 3.3, dz);
      g.add(col, cap, base, lamp);
    }
  }

  // Overhead Vaulted Arch Beams spanning across Great Hall (high sky-clearance at y = 8..10!)
  for (const dz of [-10, -6, -2, 2]) {
    const beam = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(8.0, 0.36, 8, 28, Math.PI)), goldTrimMat);
    beam.position.set(0, 7.6, dz);
    g.add(beam);
  }
  const entabL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.72, 15.6)), marbleMat);
  entabL.position.set(-8, 7.9, -4.5);
  const entabR = entabL.clone();
  entabR.position.x = 8;
  g.add(entabL, entabR);

  // Floating Luminous Crystal Chandeliers hanging along Great Hall center
  const chandeliers: THREE.Group[] = [];
  for (const dz of [-4, 1.5]) {
    const ch = new THREE.Group();
    ch.position.set(0, 9.2, dz);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.55, 0.12, 8, 24)), goldMat);
    ring.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.55, 0)), warmWinMat);
    ch.add(ring, core);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 6)), cyanGlassMat);
      orb.position.set(Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55);
      ch.add(orb);
    }
    chandeliers.push(ch);
    g.add(ch);
  }

  // Towering Central Golden Sun-Dome & Celestial Astrolabe rising above the Great Hall!
  const drum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.8, 6.2, 1.8, 20, 1, true)), marbleMat);
  drum.position.set(0, 9.4, -5);
  const drumCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(6.1, 0.35, 10, 28)), goldTrimMat);
  drumCollar.rotation.x = Math.PI / 2;
  drumCollar.position.set(0, 8.6, -5);
  const grandDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(5.9, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    royalBlueMat
  );
  grandDome.position.set(0, 10.2, -5);
  grandDome.castShadow = true;

  const crownSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.25, 4.4, 10)), goldMat);
  crownSpire.position.set(0, 17.6, -5);
  const astrolabeRingA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.6, 0.16, 8, 28)), goldMat);
  astrolabeRingA.position.set(0, 18.4, -5);
  const astrolabeRingB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.05, 0.12, 8, 24)), cyanGlassMat);
  astrolabeRingB.position.set(0, 18.4, -5);
  g.add(drum, drumCollar, grandDome, crownSpire, astrolabeRingA, astrolabeRingB);

  // North Apse Rose Stained-Glass Window behind the Throne
  const roseHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.6, 0.28, 10, 30)), goldTrimMat);
  roseHalo.position.set(0, 6.2, -13.45);
  const roseGlass = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(3.4, 24)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x93e5ff,
        emissive: 0x56c8ff,
        emissiveIntensity: 0.65,
        roughness: 0.15,
        side: THREE.DoubleSide,
      })
    )
  );
  roseGlass.position.set(0, 6.2, -13.5);
  g.add(roseHalo, roseGlass);

  // ==================== 6. QUEEN NIMBUS'S SUN-GOLD THRONE DAIS ====================
  const dais1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.36, 5.2)), marbleMat);
  dais1.position.set(0, 0.18, -9.6);
  const dais2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.36, 3.4)), goldTrimMat);
  dais2.position.set(0, 0.54, -10.2);
  const throneSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.85, 1.15)), deepVelvetMat);
  throneSeat.position.set(0, 1.12, -10.6);
  const throneBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 2.75, 0.38)), goldMat);
  throneBack.position.set(0, 2.15, -11.05);
  const throneHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.42, 0.14, 8, 24)), goldMat);
  throneHalo.position.set(0, 2.65, -11.15);
  g.add(dais1, dais2, throneSeat, throneBack, throneHalo);

  // ==================== 7. WEST CONSERVATORY & EAST TREASURY PROPS ====================
  // West Conservatory glowing bookshelves & crystal lectern
  for (const dz of [-9, -5.5, -2]) {
    const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 2.6, 2.1)), woodMat);
    shelf.position.set(-10.8, 1.3, dz);
    const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.28, 0)), cyanGlassMat);
    orb.position.set(-10.0, 1.65, dz);
    g.add(shelf, orb);
  }
  // East Sun Treasury gold chests & radiant relics
  for (const dz of [-9, -5.5, -2]) {
    const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 0.9, 10)), marbleMat);
    ped.position.set(10.5, 0.45, dz);
    const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.55, 0.65)), goldMat);
    chest.position.set(10.5, 1.15, dz);
    const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.26, 0)), dz === -5.5 ? roseRoofMat : cyanGlassMat);
    gem.position.set(10.5, 1.72, dz);
    g.add(ped, chest, gem);
  }

  // ==================== 8. CIRCLING GOLDEN SKY GALLEONS (AIRSHIPS!) ====================
  const airships: { group: THREE.Group; radius: number; height: number; speed: number; phase: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const ship = new THREE.Group();
    const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 0.72, 4.4)), woodMat);
    hull.castShadow = true;
    const prow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.88, 1.65, 6)), goldMat);
    prow.rotation.x = Math.PI / 2;
    prow.position.set(0, 0.08, 2.95);
    const stern = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.95, 1.2)), marbleMat);
    stern.position.set(0, 0.48, -1.8);
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8)), goldTrimMat);
    mast.position.set(0, 2.0, 0.2);
    const sail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.8, 2.1, 0.08)),
      i % 2 === 0 ? bannerMatA : trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.5 }))
    );
    sail.position.set(0, 2.15, 0.25);
    const wingL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.12, 0.9)), goldTrimMat);
    wingL.position.set(-1.6, 0.25, 0.2);
    wingL.rotation.z = 0.22;
    const wingR = wingL.clone();
    wingR.position.x = 1.6;
    wingR.rotation.z = -0.22;
    const core = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.42, 0)), cyanGlassMat);
    core.position.set(0, -0.45, 0);
    ship.add(hull, prow, stern, mast, sail, wingL, wingR, core);
    g.add(ship);
    airships.push({
      group: ship,
      radius: 21 + i * 7.5,
      height: 7.5 + i * 2.2,
      speed: (0.14 - i * 0.025) * (i % 2 === 0 ? 1 : -1),
      phase: i * 2.1,
    });
  }

  return {
    group: g,
    update: (t: number) => {
      astrolabeRingA.rotation.x = t * 0.65;
      astrolabeRingA.rotation.y = t * 0.48;
      astrolabeRingB.rotation.y = -t * 0.92;
      astrolabeRingB.rotation.z = t * 0.35;
      for (let i = 0; i < chandeliers.length; i++) {
        chandeliers[i].rotation.y = t * 0.42 * (i % 2 === 0 ? 1 : -1);
        chandeliers[i].position.y = 9.2 + Math.sin(t * 1.4 + i) * 0.12;
      }
      for (let i = 0; i < animatedBanners.length; i++) {
        animatedBanners[i].rotation.x = Math.sin(t * 2.6 + i * 0.9) * 0.08;
      }
      for (let i = 0; i < waterJets.length; i++) {
        waterJets[i].scale.y = 0.9 + Math.sin(t * 5.4 + i * 1.6) * 0.14;
      }
      for (const s of airships) {
        const a = t * s.speed + s.phase;
        const nx = Math.cos(a) * s.radius;
        const nz = Math.sin(a) * s.radius;
        s.group.position.set(nx, s.height + Math.sin(t * 1.3 + s.phase) * 0.48, nz);
        s.group.rotation.y = Math.atan2(-Math.sin(a) * s.speed, Math.cos(a) * s.speed);
      }
    },
  };
}

/**
 * Builds composite multi-part Sky Kingdom District Landmarks:
 * - Sunbell Plaza Golden Bell Tower & Royal Market Pavilions
 * - Cloudhaven Quarter Villas & Sunlit Café Terrace
 * - Starwing Garrison Knight Barracks & Airship Mooring Spire
 * - Celestial Gardens Pergola & Reflecting Pool
 */
export function buildSkyDistrictLandmark3D(
  kind: 'sunbell' | 'cloudhaven' | 'starwing' | 'celestial',
  pack: ArchMaterialPack,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  mkArchMat: (
    color: number,
    style: 'plaster' | 'shingles' | 'masonry' | 'timber' | 'marble' | 'crystal',
    extra?: Partial<THREE.MeshStandardMaterialParameters>
  ) => THREE.MeshStandardMaterial
): SkyCastleBuildResult {
  const g = new THREE.Group();
  const marbleMat = pack.marble;
  const goldMat = pack.gold;
  const stoneMat = pack.masonry;
  const woodMat = pack.timber;
  const blueRoof = mkArchMat(0x2563eb, 'shingles', { roughness: 0.48 });
  const coralRoof = pack.shingleCoral;
  const tealRoof = pack.shingleTeal;
  const warmWin = pack.warmWindow;
  const creamMat = mkArchMat(0xfffaf2, 'plaster', { roughness: 0.72 });

  const addVilla = (vx: number, vz: number, rotY: number, scale: number, roof: THREE.Material) => {
    const vg = new THREE.Group();
    vg.position.set(vx, 0, vz);
    vg.rotation.y = rotY;
    vg.scale.setScalar(scale);
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.35, 2.2)), stoneMat);
    base.position.y = 0.175;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 2.1, 2.0)), creamMat);
    body.position.y = 1.4;
    body.castShadow = true;
    const roofMesh = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.1, 1.55, 4)), roof);
    roofMesh.rotation.y = Math.PI / 4;
    roofMesh.position.y = 3.15;
    roofMesh.castShadow = true;
    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 1.15, 0.14)), woodMat);
    door.position.set(0, 0.92, 1.02);
    const winL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.48, 0.12)), warmWin);
    winL.position.set(-0.72, 1.55, 1.02);
    const winR = winL.clone();
    winR.position.x = 0.72;
    const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.0, 0.32)), marbleMat);
    chimney.position.set(0.65, 3.05, -0.35);
    vg.add(base, body, roofMesh, door, winL, winR, chimney);
    g.add(vg);
  };

  if (kind === 'sunbell') {
    const bell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.78, 1.12, 14)), goldMat);
    bell.position.y = 3.95;
    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.45, 1.7, 0.5, 12)), marbleMat);
    plinth.position.y = 0.25;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const p = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 4.6, 8)), marbleMat);
      p.position.set(Math.cos(a) * 1.05, 2.55, Math.sin(a) * 1.05);
      g.add(p);
    }
    const cupola = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.55, 1.85, 8)), blueRoof);
    cupola.position.y = 5.65;
    const finial = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.32, 0)), goldMat);
    finial.position.y = 6.72;
    g.add(plinth, bell, cupola, finial);

    // Surrounding prosperous villas & market awnings around Sunbell Plaza
    addVilla(-6.8, -3.5, 1.0, 1.05, coralRoof);
    addVilla(6.8, -3.5, -1.0, 1.08, tealRoof);
    addVilla(-6.5, 4.2, 1.4, 0.96, blueRoof);
    addVilla(6.5, 4.2, -1.4, 1.0, coralRoof);

    return {
      group: g,
      update: (t: number) => {
        bell.rotation.z = Math.sin(t * 2.1) * 0.14;
      },
    };
  }

  if (kind === 'cloudhaven') {
    // Cozy prosperous sky residential neighborhood cluster
    addVilla(-5.6, -4.4, 0.35, 1.12, blueRoof);
    addVilla(0.8, -5.8, -0.1, 1.02, coralRoof);
    addVilla(6.0, -3.6, -0.5, 1.08, tealRoof);
    addVilla(-6.2, 3.8, 1.15, 0.98, tealRoof);
    addVilla(5.4, 4.8, -1.25, 1.15, coralRoof);
    // Central cozy tea gazebo
    const floor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 2.3, 0.28, 12)), marbleMat);
    floor.position.y = 0.14;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const p = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6)), goldMat);
      p.position.set(Math.cos(a) * 1.72, 1.32, Math.sin(a) * 1.72);
      g.add(p);
    }
    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.4, 1.3, 12)), coralRoof);
    roof.position.y = 3.15;
    g.add(floor, roof);
    return { group: g, update: () => {} };
  }

  if (kind === 'starwing') {
    // Knight Barracks, Sparring Ring & Airship Mooring Spire
    addVilla(-5.4, -5.0, 0.2, 1.25, blueRoof);
    addVilla(5.4, -4.8, -0.2, 1.18, blueRoof);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.2, 0.18, 8, 28)), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.65, 8.8, 10)), marbleMat);
    mast.position.set(6.2, 4.4, 3.8);
    const beacon = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.55, 0)), pack.crystalCyan);
    beacon.position.set(6.2, 9.25, 3.8);
    g.add(ring, mast, beacon);
    return {
      group: g,
      update: (t: number) => {
        beacon.rotation.y = t * 1.4;
        beacon.position.y = 9.25 + Math.sin(t * 2.2) * 0.16;
      },
    };
  }

  // Celestial Gardens: grand marble pergola & glowing star-pool
  const poolRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.4, 0.26, 8, 28)), marbleMat);
  poolRim.rotation.x = Math.PI / 2;
  poolRim.position.y = 0.18;
  const poolWater = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(3.3, 28)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.42,
        roughness: 0.1,
      })
    )
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.y = 0.16;
  const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.75, 0)), pack.crystalCyan);
  crystal.position.y = 2.05;
  const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.15, 0.09, 8, 24)), goldMat);
  halo.position.y = 2.05;
  g.add(poolRim, poolWater, crystal, halo);

  return {
    group: g,
    update: (t: number) => {
      crystal.rotation.y = t * 0.9;
      crystal.position.y = 2.05 + Math.sin(t * 1.8) * 0.18;
      halo.rotation.x = t * 0.7;
      halo.rotation.y = -t * 0.5;
    },
  };
}
