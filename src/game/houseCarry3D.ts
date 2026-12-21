import * as THREE from 'three';
import { ArchMaterialPack, TrackGeoFn, TrackMatFn } from './architecturePack3D';

export interface HouseCarryPlacement {
  x: number;
  y: number;
  z: number;
  floorY: number;
  rotY?: number;
}

export interface HouseCarryItemDef {
  id: string;
  name: string;
  icon: string;
  defaultPos: HouseCarryPlacement;
  useLabel: string;
  useVerb: 'steam' | 'snow' | 'light' | 'ring' | 'sparkle' | 'bounce' | 'pour';
  useMessage: string;
}

export const HOUSE_CARRY_ITEMS: HouseCarryItemDef[] = [
  { id: 'cocoa_mug', name: 'Cocoa Mug', icon: '☕', defaultPos: { x: -3.72, y: 0.47, z: 4.12, floorY: 0 }, useLabel: 'Sip Cocoa', useVerb: 'steam', useMessage: 'Warm marshmallow cocoa! (+8% ⚡)' },
  { id: 'storybook', name: 'Storybook', icon: '📖', defaultPos: { x: -4.08, y: 0.47, z: 4.65, floorY: 0, rotY: 0.2 }, useLabel: 'Flip Pages', useVerb: 'bounce', useMessage: 'A pressed daisy falls out from Chapter 3!' },
  { id: 'yarn_ball', name: 'Yarn Ball', icon: '🧶', defaultPos: { x: -2.95, y: 0.11, z: 7.42, floorY: 0 }, useLabel: 'Roll Yarn', useVerb: 'bounce', useMessage: 'Miso’s ears perk up at the rolling yarn!' },
  { id: 'brass_lantern', name: 'Brass Lantern', icon: '🏮', defaultPos: { x: 3.45, y: 0.82, z: 12.16, floorY: 0 }, useLabel: 'Brighten', useVerb: 'light', useMessage: 'The brass lantern glows extra warmly!' },
  { id: 'daisy_vase', name: 'Daisy Vase', icon: '🌼', defaultPos: { x: 4.25, y: 0.82, z: 12.16, floorY: 0 }, useLabel: 'Smell Flowers', useVerb: 'sparkle', useMessage: 'Sweet meadow sunshine in a ceramic vase.' },
  { id: 'letter_bundle', name: 'Friend Letters', icon: '💌', defaultPos: { x: 3.85, y: 0.82, z: 12.18, floorY: 0, rotY: -0.15 }, useLabel: 'Read Note', useVerb: 'bounce', useMessage: 'Tied neatly with crimson ribbon.' },
  { id: 'muffin_plate', name: 'Muffin Plate', icon: '🧁', defaultPos: { x: -12.4, y: 0.92, z: 7.85, floorY: 0 }, useLabel: 'Sample', useVerb: 'steam', useMessage: 'Fresh cloud muffins—still soft & warm! (+10% ⚡)' },
  { id: 'berry_basket', name: 'Berry Basket', icon: '🍓', defaultPos: { x: -13.15, y: 0.92, z: 8.55, floorY: 0 }, useLabel: 'Toss Berry', useVerb: 'bounce', useMessage: 'Plump wild strawberries picked this morning.' },
  { id: 'golden_teapot', name: 'Golden Teapot', icon: '🫖', defaultPos: { x: 12.6, y: 0.92, z: 6.75, floorY: 0 }, useLabel: 'Pour Tea', useVerb: 'pour', useMessage: 'Fragrant chamomile steam curls upward.' },
  { id: 'soup_bowl', name: 'Soup Bowl', icon: '🍲', defaultPos: { x: 13.65, y: 0.92, z: 6.9, floorY: 0 }, useLabel: 'Warm Hands', useVerb: 'steam', useMessage: 'Savory hearth broth warms your paws!' },
  { id: 'plush_bunny', name: 'Plush Bunny', icon: '🐰', defaultPos: { x: -12.05, y: 0.86, z: -10.1, floorY: 0 }, useLabel: 'Squeeze', useVerb: 'bounce', useMessage: 'Soft cotton fluff & stitched smile!' },
  { id: 'snow_globe', name: 'Snow Globe', icon: '🔮', defaultPos: { x: -7.52, y: 1.60, z: -3.22, floorY: 0 }, useLabel: 'Shake Globe', useVerb: 'snow', useMessage: 'Shimmery snow swirls inside Lantern Isle!' },
  { id: 'ship_bottle', name: 'Bottle Ship', icon: '⛵', defaultPos: { x: -7.52, y: 1.60, z: -2.55, floorY: 0 }, useLabel: 'Inspect Ship', useVerb: 'sparkle', useMessage: 'A tiny sky-galleon frozen in glass.' },
  { id: 'feather_cloche', name: 'Feather Cloche', icon: '🪶', defaultPos: { x: -7.52, y: 1.60, z: -1.85, floorY: 0 }, useLabel: 'Chime', useVerb: 'ring', useMessage: 'Your first golden feather hums softly!' },
  { id: 'moon_lamp', name: 'Moon Lamp', icon: '🌙', defaultPos: { x: -9.4, y: 0.82, z: -10.25, floorY: 0 }, useLabel: 'Glow', useVerb: 'light', useMessage: 'Soft silver starlight fills the room!' },
  { id: 'crystal_prism', name: 'Crystal Prism', icon: '💎', defaultPos: { x: 0.72, y: 0.84, z: -5.55, floorY: 0 }, useLabel: 'Refract', useVerb: 'sparkle', useMessage: 'Rainbows dance softly across the walls!' },
  { id: 'rubber_duck', name: 'Bath Duck', icon: '🦆', defaultPos: { x: 10.6, y: 0.56, z: -5.8, floorY: 0 }, useLabel: 'Squeak', useVerb: 'ring', useMessage: 'Squeak! Ready for a warm bubble bath!' },
  { id: 'succulent_pot', name: 'Succulent', icon: '🪴', defaultPos: { x: 23.6, y: 0.9, z: 8.2, floorY: 0 }, useLabel: 'Water', useVerb: 'sparkle', useMessage: 'Dewy leaves catch the conservatory sun.' },
  { id: 'brass_bell', name: 'Tea Bell', icon: '🔔', defaultPos: { x: 12.8, y: 0.52, z: -6.4, floorY: 3.55 }, useLabel: 'Ring Bell', useVerb: 'ring', useMessage: 'Ding-a-ling! Sweet echoes ring through the house!' },
  { id: 'picnic_basket', name: 'Patio Basket', icon: '🧺', defaultPos: { x: 31.8, y: 0.08, z: 2.2, floorY: 0 }, useLabel: 'Peek Inside', useVerb: 'bounce', useMessage: 'Packed with gingham cloth & honey scones!' },
];

export interface SurfaceSnapBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  surfaceY: number;
  minFloor?: number;
  maxFloor?: number;
}

// Smart surface heights so placed objects rest cleanly ON tables, counters, desks, nightstands & shelves!
const SURFACE_SNAP_BOXES: SurfaceSnapBox[] = [
  { minX: -4.45, maxX: -3.35, minZ: 3.5, maxZ: 5.3, surfaceY: 0.46, maxFloor: 2.0 }, // Coffee table
  { minX: -14.0, maxX: -10.8, minZ: 7.1, maxZ: 9.3, surfaceY: 0.92, maxFloor: 2.0 }, // Kitchen island
  { minX: -18.7, maxX: -8.3, minZ: 0.45, maxZ: 2.2, surfaceY: 0.96, maxFloor: 2.0 }, // Kitchen north counter
  { minX: 10.8, maxX: 15.2, minZ: 5.4, maxZ: 8.2, surfaceY: 0.92, maxFloor: 2.0 }, // Dining banquet table
  { minX: 9.0, maxX: 12.1, minZ: 0.6, maxZ: 2.0, surfaceY: 0.96, maxFloor: 2.0 }, // Dining sideboard
  { minX: -10.3, maxX: -8.5, minZ: -11.2, maxZ: -9.4, surfaceY: 0.82, maxFloor: 2.0 }, // East nightstand
  { minX: -17.5, maxX: -15.7, minZ: -11.2, maxZ: -9.4, surfaceY: 0.82, maxFloor: 2.0 }, // West nightstand
  { minX: -14.8, maxX: -11.2, minZ: -11.7, maxZ: -7.9, surfaceY: 0.84, maxFloor: 2.0 }, // Canopy bed top
  { minX: -1.6, maxX: 1.6, minZ: -6.6, maxZ: -4.6, surfaceY: 0.84, maxFloor: 2.0 }, // Study desk
  { minX: 22.4, maxX: 24.9, minZ: 7.2, maxZ: 9.5, surfaceY: 0.9, maxFloor: 2.0 }, // Conservatory tea table
  { minX: 3.1, maxX: 4.55, minZ: 11.75, maxZ: 12.55, surfaceY: 0.82, maxFloor: 2.0 }, // Foyer console
  { minX: 11.2, maxX: 14.4, minZ: -7.9, maxZ: -5.3, surfaceY: 3.55 + 0.52, minFloor: 2.0 }, // 2F Tea loft table
  { minX: -25.4, maxX: -21.8, minZ: -8.0, maxZ: -5.2, surfaceY: 0.52, maxFloor: 2.0 }, // Game lounge low table
  { minX: -26.5, maxX: -21.5, minZ: 1.0, maxZ: 3.0, surfaceY: 0.88, maxFloor: 2.0 }, // Mudroom bench/counter
  { minX: 30.8, maxX: 33.4, minZ: -1.8, maxZ: 1.2, surfaceY: 0.82, maxFloor: 2.0 }, // Outdoor Patio table
];

export function resolveHouseCarryPlacement(
  id: string,
  overrides?: Record<string, HouseCarryPlacement> | null
): HouseCarryPlacement {
  const ov = overrides?.[id];
  if (ov && Number.isFinite(ov.x) && Number.isFinite(ov.z) && Number.isFinite(ov.y)) {
    return ov;
  }
  const def = HOUSE_CARRY_ITEMS.find((i) => i.id === id);
  return def ? { ...def.defaultPos } : { x: 0, y: 0, z: 6, floorY: 0 };
}

export function getNearestHouseCarryItem(
  worldLocalX: number,
  worldLocalZ: number,
  floorY: number,
  overrides?: Record<string, HouseCarryPlacement> | null,
  carriedId?: string | null,
  maxDist = 1.65
): HouseCarryItemDef | null {
  let best: HouseCarryItemDef | null = null;
  let bestD = maxDist;
  for (const def of HOUSE_CARRY_ITEMS) {
    if (def.id === carriedId) continue;
    const p = resolveHouseCarryPlacement(def.id, overrides);
    if (Math.abs((p.floorY || 0) - floorY) > 1.95) continue;
    const d = Math.hypot(worldLocalX - p.x, worldLocalZ - p.z);
    if (d <= bestD) {
      bestD = d;
      best = def;
    }
  }
  return best;
}

export function computeHouseDropPlacement(
  playerLocalX: number,
  playerLocalZ: number,
  playerFloorY: number,
  facingYaw: number
): HouseCarryPlacement {
  const reach = 0.88;
  const rawX = Math.max(-27.2, Math.min(35.1, playerLocalX + Math.sin(facingYaw) * reach));
  const rawZ = Math.max(-12.2, Math.min(12.2, playerLocalZ + Math.cos(facingYaw) * reach));
  const zClamped = rawX > 28.0 ? Math.max(-9.6, Math.min(9.6, rawZ)) : rawZ;
  let y = playerFloorY;
  for (const box of SURFACE_SNAP_BOXES) {
    if (box.minFloor !== undefined && playerFloorY < box.minFloor) continue;
    if (box.maxFloor !== undefined && playerFloorY > box.maxFloor) continue;
    if (rawX >= box.minX && rawX <= box.maxX && zClamped >= box.minZ && zClamped <= box.maxZ) {
      y = box.surfaceY;
      break;
    }
  }
  return {
    x: Number(rawX.toFixed(2)),
    y: Number(y.toFixed(2)),
    z: Number(zClamped.toFixed(2)),
    floorY: Number(playerFloorY.toFixed(2)),
    rotY: Number(facingYaw.toFixed(2)),
  };
}

export interface HouseCarrySystemHandle {
  update: (
    time: number,
    nowMs: number,
    overrides: Record<string, HouseCarryPlacement> | null | undefined,
    carriedId: string | null | undefined,
    playerLocalX: number,
    playerLocalZ: number,
    playerFloorY: number,
    playerYaw: number,
    useAnimUntil?: number
  ) => void;
  getRaycastTargets: () => THREE.Object3D[];
  dispose: () => void;
}

export function buildHouseCarrySystem3D(
  root: THREE.Group,
  pack: ArchMaterialPack,
  trackGeo: TrackGeoFn,
  trackMat: TrackMatFn
): HouseCarrySystemHandle {
  const carryGroup = new THREE.Group();
  root.add(carryGroup);

  const targets: THREE.Object3D[] = [];
  const entries = new Map<
    string,
    {
      def: HouseCarryItemDef;
      group: THREE.Group;
      auxMeshes: THREE.Mesh[];
      glowMat?: THREE.MeshStandardMaterial;
    }
  >();

  // Shared tactile materials
  const cupPinkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe0ec, roughness: 0.28 }));
  const ceramicCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8ef, roughness: 0.32 }));
  const berryRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe64d6d, roughness: 0.42 }));
  const clothRoseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xff9bb9, roughness: 0.82 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4fb86d, roughness: 0.65 }));
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6f8ff, roughness: 0.08, transparent: true, opacity: 0.46 })
  );
  const steamMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
  const duckYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe04a, roughness: 0.35 }));
  const crystalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7ef2ff, emissive: 0x26b6e0, emissiveIntensity: 0.42, roughness: 0.12 })
  );
  const lampGlowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfff3b8, emissive: 0xffc642, emissiveIntensity: 0.85, roughness: 0.2 })
  );

  for (const def of HOUSE_CARRY_ITEMS) {
    const g = new THREE.Group();
    g.userData.houseCarryId = def.id;
    const auxMeshes: THREE.Mesh[] = [];
    let glowMat: THREE.MeshStandardMaterial | undefined;

    if (def.id === 'cocoa_mug') {
      const mug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.095, 0.19, 12)), cupPinkMat);
      mug.position.y = 0.095;
      const handle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.055, 0.018, 6, 10)), cupPinkMat);
      handle.position.set(0.11, 0.095, 0);
      const cocoa = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 10)), pack.timber);
      cocoa.position.y = 0.175;
      g.add(mug, handle, cocoa);
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 6, 5)), steamMat);
        g.add(s);
        auxMeshes.push(s);
      }
    } else if (def.id === 'storybook') {
      const cover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.06, 0.24)), berryRedMat);
      cover.position.y = 0.03;
      const pages = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.04, 0.21)), ceramicCreamMat);
      pages.position.y = 0.055;
      const clasp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.07, 0.06)), pack.gold);
      clasp.position.set(0.14, 0.04, 0);
      g.add(cover, pages, clasp);
    } else if (def.id === 'yarn_ball') {
      const ball = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.125, 12, 10)), clothRoseMat);
      ball.position.y = 0.125;
      const wrap = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.122, 0.02, 6, 14)), ceramicCreamMat);
      wrap.position.y = 0.125;
      wrap.rotation.x = 0.9;
      g.add(ball, wrap);
    } else if (def.id === 'brass_lantern') {
      glowMat = lampGlowMat.clone();
      trackMat(glowMat);
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.125, 0.06, 8)), pack.gold);
      base.position.y = 0.03;
      const core = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 8)), glowMat);
      core.position.y = 0.17;
      const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.13, 0.11, 8)), pack.gold);
      cap.position.y = 0.33;
      const bail = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI)), pack.gold);
      bail.position.y = 0.37;
      g.add(base, core, cap, bail);
    } else if (def.id === 'daisy_vase') {
      const vase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.11, 0.24, 10)), cupPinkMat);
      vase.position.y = 0.12;
      g.add(vase);
      for (const [fx, fy, fz] of [[0, 0.32, 0], [-0.07, 0.28, 0.04], [0.07, 0.29, -0.04]]) {
        const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 5)), leafMat);
        stem.position.set(fx * 0.6, 0.22, fz * 0.6);
        const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), duckYellowMat);
        head.position.set(fx, fy, fz);
        g.add(stem, head);
      }
    } else if (def.id === 'letter_bundle') {
      const env = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.055, 0.2)), ceramicCreamMat);
      env.position.y = 0.028;
      const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.062, 0.21)), berryRedMat);
      rib.position.y = 0.028;
      const seal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 8)), berryRedMat);
      seal.position.y = 0.062;
      g.add(env, rib, seal);
    } else if (def.id === 'muffin_plate') {
      const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.16, 0.035, 14)), ceramicCreamMat);
      plate.position.y = 0.018;
      g.add(plate);
      for (const [mx, mz] of [[-0.07, -0.05], [0.08, -0.04], [0, 0.08]]) {
        const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.042, 0.065, 8)), pack.gold);
        cup.position.set(mx, 0.065, mz);
        const top = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.062, 8, 6)), cupPinkMat);
        top.position.set(mx, 0.115, mz);
        g.add(cup, top);
      }
    } else if (def.id === 'berry_basket') {
      const bsk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.125, 0.14, 10)), pack.timber);
      bsk.position.y = 0.07;
      g.add(bsk);
      for (const [bx, bz] of [[-0.06, -0.04], [0.06, -0.03], [0, 0.06], [0, -0.01]]) {
        const br = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 7, 6)), berryRedMat);
        br.position.set(bx, 0.155, bz);
        g.add(br);
      }
    } else if (def.id === 'golden_teapot') {
      const pot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 12, 10)), pack.gold);
      pot.scale.set(1, 0.85, 1);
      pot.position.y = 0.12;
      const spout = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.035, 0.14, 6)), pack.gold);
      spout.position.set(0.15, 0.16, 0);
      spout.rotation.z = -1.1;
      const lid = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 6)), ceramicCreamMat);
      lid.position.y = 0.25;
      g.add(pot, spout, lid);
    } else if (def.id === 'soup_bowl') {
      const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.1, 0.12, 12)), ceramicCreamMat);
      bowl.position.y = 0.06;
      const broth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.02, 10)), pack.gold);
      broth.position.y = 0.115;
      g.add(bowl, broth);
      for (let i = 0; i < 2; i++) {
        const s = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 6, 5)), steamMat);
        g.add(s);
        auxMeshes.push(s);
      }
    } else if (def.id === 'plush_bunny') {
      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 10, 8)), ceramicCreamMat);
      body.scale.set(0.95, 1.05, 0.9);
      body.position.y = 0.145;
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.115, 10, 8)), ceramicCreamMat);
      head.position.y = 0.3;
      const eL = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.032, 0.11, 4, 6)), cupPinkMat);
      eL.position.set(-0.06, 0.44, 0);
      eL.rotation.z = 0.16;
      const eR = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.032, 0.11, 4, 6)), cupPinkMat);
      eR.position.set(0.06, 0.44, 0);
      eR.rotation.z = -0.16;
      g.add(body, head, eL, eR);
    } else if (def.id === 'snow_globe') {
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.145, 0.085, 10)), pack.timber);
      base.position.y = 0.042;
      const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 12, 10)), glassMat);
      orb.position.y = 0.185;
      g.add(base, orb);
      for (let i = 0; i < 4; i++) {
        const sf = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.018, 0)), steamMat);
        g.add(sf);
        auxMeshes.push(sf);
      }
    } else if (def.id === 'ship_bottle') {
      const bottle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.32, 10)), glassMat);
      bottle.rotation.z = Math.PI / 2;
      bottle.position.y = 0.095;
      const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.045, 0.065)), pack.timber);
      hull.position.y = 0.085;
      const sail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.08, 0.015)), ceramicCreamMat);
      sail.position.y = 0.14;
      g.add(bottle, hull, sail);
    } else if (def.id === 'feather_cloche') {
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.13, 0.05, 10)), pack.timber);
      base.position.y = 0.025;
      const dome = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.105, 0.28, 10)), glassMat);
      dome.position.y = 0.18;
      const feather = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.042, 0.22, 5)), pack.gold);
      feather.position.y = 0.175;
      feather.rotation.z = 0.2;
      g.add(base, dome, feather);
    } else if (def.id === 'moon_lamp') {
      glowMat = lampGlowMat.clone();
      trackMat(glowMat);
      const stand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 10)), pack.gold);
      stand.position.y = 0.03;
      const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.135, 12, 10)), glowMat);
      orb.position.y = 0.18;
      g.add(stand, orb);
    } else if (def.id === 'crystal_prism') {
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.05, 8)), pack.gold);
      base.position.y = 0.025;
      const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.125, 0)), crystalMat);
      gem.scale.set(0.85, 1.35, 0.85);
      gem.position.y = 0.21;
      g.add(base, gem);
      auxMeshes.push(gem);
    } else if (def.id === 'rubber_duck') {
      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 10, 8)), duckYellowMat);
      body.scale.set(1.2, 0.8, 0.9);
      body.position.y = 0.095;
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 10, 8)), duckYellowMat);
      head.position.set(0.09, 0.2, 0);
      const bill = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.07, 5)), berryRedMat);
      bill.rotation.z = -Math.PI / 2;
      bill.position.set(0.18, 0.19, 0);
      g.add(body, head, bill);
    } else if (def.id === 'succulent_pot') {
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.085, 0.16, 10)), pack.copper);
      pot.position.y = 0.08;
      const crown = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.115, 0)), leafMat);
      crown.position.y = 0.22;
      g.add(pot, crown);
    } else if (def.id === 'brass_bell') {
      const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.18, 12)), pack.gold);
      cone.position.y = 0.11;
      const top = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 8, 6)), pack.gold);
      top.position.y = 0.21;
      g.add(cone, top);
    } else {
      // picnic_basket
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.24, 0.3)), pack.timber);
      box.position.y = 0.12;
      const cloth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.04, 0.26)), clothRoseMat);
      cloth.position.y = 0.25;
      const arch = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.02, 6, 12, Math.PI)), pack.timber);
      arch.position.y = 0.25;
      g.add(box, cloth, arch);
    }

    carryGroup.add(g);
    targets.push(g);
    entries.set(def.id, { def, group: g, auxMeshes, glowMat });
  }

  return {
    update: (
      time,
      nowMs,
      overrides,
      carriedId,
      playerLocalX,
      playerLocalZ,
      playerFloorY,
      playerYaw,
      useAnimUntil = 0
    ) => {
      const usingNow = useAnimUntil > nowMs;
      for (const [id, entry] of entries.entries()) {
        const isCarried = id === carriedId;
        if (isCarried) {
          const bob = Math.sin(time * 5.2) * 0.035;
          const useHop = usingNow ? Math.abs(Math.sin(time * 14)) * 0.14 : 0;
          const hx = playerLocalX + Math.sin(playerYaw) * 0.62;
          const hz = playerLocalZ + Math.cos(playerYaw) * 0.62;
          entry.group.position.set(hx, playerFloorY + 0.56 + bob + useHop, hz);
          entry.group.rotation.y = playerYaw + (usingNow ? Math.sin(time * 18) * 0.35 : 0);
        } else {
          const p = resolveHouseCarryPlacement(id, overrides);
          entry.group.position.set(p.x, p.y, p.z);
          entry.group.rotation.y = p.rotY || 0;
        }

        // Per-item micro life!
        if (entry.glowMat) {
          entry.glowMat.emissiveIntensity = isCarried && usingNow ? 1.8 : 0.72 + Math.sin(time * 2.8) * 0.16;
        }
        if (id === 'cocoa_mug' || id === 'soup_bowl') {
          entry.auxMeshes.forEach((sm, idx) => {
            const ph = (time * 0.45 + idx * 0.33) % 1;
            sm.position.set(Math.sin(time * 2.2 + idx) * 0.035, 0.22 + ph * 0.26, Math.cos(time * 1.8 + idx) * 0.028);
            sm.scale.setScalar(0.45 + Math.sin(ph * Math.PI) * 0.55);
          });
        } else if (id === 'snow_globe') {
          entry.auxMeshes.forEach((sf, idx) => {
            const speed = isCarried && usingNow ? 2.4 : 0.6;
            const ph = (time * speed + idx * 0.25) % 1;
            sf.position.set(Math.cos(time * 3 + idx * 1.6) * 0.06, 0.26 - ph * 0.16, Math.sin(time * 2.5 + idx) * 0.06);
          });
        } else if (id === 'crystal_prism' && entry.auxMeshes[0]) {
          entry.auxMeshes[0].rotation.y = time * (isCarried && usingNow ? 4.2 : 0.75);
        }
      }
    },
    getRaycastTargets: () => targets,
    dispose: () => {
      root.remove(carryGroup);
    },
  };
}
