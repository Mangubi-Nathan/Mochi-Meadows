import * as THREE from 'three';
import { ArchMaterialPack, TrackGeoFn, TrackMatFn } from './architecturePack3D';
import type { HouseInteractionAction } from './houseInterior3D';

export interface HouseExpansionHandle {
  update: (
    time: number,
    nowMs: number,
    vinylPlaying: boolean,
    laundryBubblesUntil: number,
    chestOpen: boolean,
    grillHotUntil: number,
    laundryFlutterUntil: number,
    trophySpinUntil: number,
    loungeLampOn: boolean,
    fountainActive: boolean
  ) => void;
  dispose: () => void;
}

/**
 * Expands Mochi Manor Estate with 4 brand-new fully furnished, lived-in home rooms:
 * - Room 11: West Mudroom, Laundry & Pantry (-28..-19, z: 0..+13)
 * - Room 12: West Game & Vinyl Lounge (-28..-19, z: -13..0)
 * - Room 13: 2F Collector's Attic & Trophy Loft (-28..-19, z: -13..-0.2, y = 3.55)
 * - Room 14: East Sunlit Garden Patio Terrace (+28..+36, z: -10.5..+10.5, y = 0)
 */
export function buildHouseExpansion3D(
  root: THREE.Group,
  secondFloorGroup: THREE.Group,
  cutawayWallGroup: THREE.Group,
  pack: ArchMaterialPack,
  trackGeo: TrackGeoFn,
  trackMat: TrackMatFn,
  tagInteractable: <T extends THREE.Object3D>(obj: T, action: HouseInteractionAction) => T,
  tagWalkable: <T extends THREE.Object3D>(obj: T, floorY: number) => T,
  addWallSegment: (
    parent: THREE.Object3D,
    len: number,
    thick: number,
    x: number,
    z: number,
    rotY: number,
    upperMat: THREE.Material,
    customH?: number,
    baseY?: number
  ) => THREE.Group,
  addDoorwayFrame: (parent: THREE.Object3D, x: number, z: number, rotY: number, width?: number, baseY?: number) => void,
  mats: {
    oakFloor: THREE.Material;
    walnutFloor: THREE.Material;
    spaTile: THREE.Material;
    flagstone: THREE.Material;
    warmWall: THREE.Material;
    kitchenWall: THREE.Material;
    atelierWall: THREE.Material;
    pastelPink: THREE.Material;
    emeraldVelvet: THREE.Material;
    creamCabinet: THREE.Material;
    leaf: THREE.Material;
    cherryPetal: THREE.Material;
    iron: THREE.Material;
  }
): HouseExpansionHandle {
  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ==================== ROOM 11: MUDROOM, LAUNDRY & PANTRY (-28..-19, z: 0..+13) ====================
  tagWalkable(addBox(root, 9.0, 0.03, 13.0, -23.5, -0.015, 6.5, mats.spaTile), 0);
  // Open doorway between Mudroom/Laundry and Game Lounge (x = -25.1 .. -21.9)
  addWallSegment(root, 2.9, 0.3, -26.55, 0, 0, mats.kitchenWall);
  addWallSegment(root, 2.9, 0.3, -20.45, 0, 0, mats.kitchenWall);
  addDoorwayFrame(root, -23.5, 0, 0, 3.2, 0); // Arch to Game Lounge!
  addWallSegment(root, 13.0, 0.3, -28.0, 6.5, Math.PI / 2, mats.kitchenWall);
  addBox(cutawayWallGroup, 9.0, 3.55, 0.25, -23.5, 1.775, 13.0, mats.kitchenWall);

  // Laundry Wooden Drying Rack with pastel shirts/towels draped across rails
  const rackG = new THREE.Group();
  rackG.userData.houseInspectId = 'laundry_rack';
  rackG.position.set(-26.1, 0, 9.5);
  for (const lz of [-0.9, 0.9]) {
    addBox(rackG, 0.08, 1.45, 0.08, 0, 0.72, lz, pack.timber);
  }
  for (const ry of [1.05, 1.38]) {
    addBox(rackG, 0.08, 0.06, 1.9, 0, ry, 0, pack.timber);
  }
  const clothBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.85 }));
  const clothMint = trackMat(new THREE.MeshStandardMaterial({ color: 0xaef0c6, roughness: 0.85 }));
  const clothPivots: THREE.Group[] = [];
  const clothDefs: [number, number, THREE.Material][] = [
    [-0.45, 0.62, mats.pastelPink],
    [0.08, 0.56, clothBlue],
    [0.56, 0.66, clothMint],
  ];
  for (const [cz, ch, cmat] of clothDefs) {
    const pv = new THREE.Group();
    pv.position.set(0, 1.38, cz);
    addBox(pv, 0.14, ch, 0.43, 0, -ch * 0.5, 0, cmat);
    rackG.add(pv);
    clothPivots.push(pv);
  }
  root.add(rackG);

  // Copper Wash Basin & Scrub Board (interactive: real foaming soap bubbles!)
  const washG = tagInteractable(new THREE.Group(), 'scrub_laundry');
  washG.position.set(-24.2, 0, 2.0);
  addBox(washG, 2.6, 0.82, 1.0, 0, 0.41, 0, mats.creamCabinet);
  const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.34, 0.28, 14)), pack.copper);
  basin.position.set(-0.55, 0.94, 0);
  const waterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x76e0ff, emissive: 0x1e8cb8, emissiveIntensity: 0.25 }));
  const soapWater = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 12)), waterMat);
  soapWater.position.set(-0.55, 1.02, 0);
  const scrubBoard = addBox(washG, 0.32, 0.55, 0.04, -0.55, 1.12, -0.22, pack.timber);
  scrubBoard.rotation.x = 0.25;
  // Folded towel stack beside basin
  addBox(washG, 0.52, 0.12, 0.42, 0.55, 0.88, 0, mats.pastelPink);
  addBox(washG, 0.48, 0.11, 0.38, 0.55, 0.99, 0, clothMint);
  // Preserved jam jars on pantry shelf above (individually inspectable!)
  const jamShelfG = new THREE.Group();
  jamShelfG.userData.houseInspectId = 'jam_shelf';
  addBox(jamShelfG, 2.4, 0.08, 0.42, 0, 1.65, -0.26, pack.timber);
  const jamCols = [0xe6496b, 0xffb347, 0x7bd389, 0x9b72f2];
  for (let j = 0; j < 4; j++) {
    const jm = trackMat(new THREE.MeshStandardMaterial({ color: jamCols[j], roughness: 0.22 }));
    const jar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 10)), jm);
    jar.position.set(-0.8 + j * 0.52, 1.81, -0.22);
    jamShelfG.add(jar);
  }
  washG.add(jamShelfG);
  const bubbleMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.78 }));
  const laundryBubbles: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const bm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06 + (i % 2) * 0.025, 8, 6)), bubbleMat);
    bm.visible = false;
    washG.add(bm);
    laundryBubbles.push(bm);
  }
  root.add(washG);

  // Mudroom Bench & Garden Boots + Wicker Hamper + Broom
  const benchG = new THREE.Group();
  benchG.userData.houseInspectId = 'mudroom_bench';
  benchG.position.set(-22.2, 0, 11.4);
  addBox(benchG, 2.6, 0.1, 0.72, 0, 0.48, 0, pack.timber);
  for (const bx of [-1.15, 1.15]) {
    addBox(benchG, 0.12, 0.48, 0.62, bx, 0.24, 0, pack.timber);
  }
  const bootMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b6e52, roughness: 0.62 }));
  for (const [bx, rot] of [[-0.55, 0.12], [-0.28, -0.08]]) {
    const boot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.08, 0.34, 8)), bootMat);
    boot.position.set(bx, 0.17, 0.06);
    boot.rotation.y = rot;
    benchG.add(boot);
  }
  root.add(benchG);

  // Wicker Hamper
  const hamper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.26, 0.68, 12)), pack.timber);
  hamper.userData.houseInspectId = 'wicker_hamper';
  hamper.position.set(-20.4, 0.34, 2.2);
  root.add(hamper);

  // Cozy woven runner linking Kitchen arch (-19, 6.5) across Mudroom
  addBox(root, 4.8, 0.025, 1.9, -21.8, 0.014, 6.5, mats.pastelPink);

  // ==================== ROOM 12: GAME & VINYL LOUNGE (-28..-19, z: -13..0) ====================
  tagWalkable(addBox(root, 9.0, 0.03, 13.0, -23.5, -0.015, -6.5, mats.walnutFloor), 0);
  addWallSegment(root, 9.0, 0.3, -23.5, -13.0, 0, mats.warmWall);
  addWallSegment(root, 13.0, 0.3, -28.0, -6.5, Math.PI / 2, mats.warmWall);

  // Checkered cozy rug
  addBox(root, 4.6, 0.028, 4.6, -23.6, 0.016, -6.6, mats.emeraldVelvet);
  addBox(root, 3.8, 0.032, 3.8, -23.6, 0.02, -6.6, mats.creamCabinet);

  // Vintage Vinyl Record Cabinet & Animated Spinning Turntable!
  const vinylG = tagInteractable(new THREE.Group(), 'toggle_vinyl');
  vinylG.userData.houseInspectId = 'vinyl_turntable';
  vinylG.position.set(-23.6, 0, -11.7);
  addBox(vinylG, 2.4, 0.88, 0.86, 0, 0.44, 0, pack.timber);
  const deck = addBox(vinylG, 0.88, 0.14, 0.66, 0, 0.95, 0, mats.iron);
  const platterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d1c24, roughness: 0.25, metalness: 0.3 }));
  const vinylDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 18)), platterMat);
  vinylDisc.position.set(0, 1.04, 0);
  const labelDot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.026, 12)), pack.gold);
  labelDot.position.set(0, 1.045, 0);
  const toneArm = addBox(vinylG, 0.025, 0.025, 0.26, 0.26, 1.07, -0.1, pack.gold);
  toneArm.rotation.y = 0.45;
  const noteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffc84d }));
  const vinylNotes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const nm = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.055, 0)), noteMat);
    nm.visible = false;
    vinylG.add(nm);
    vinylNotes.push(nm);
  }
  vinylG.add(vinylDisc, labelDot);
  root.add(vinylG);

  // Low Board-Game Table with sculpted chess/checker pieces & two floor poufs
  const gameTableG = new THREE.Group();
  gameTableG.userData.houseInspectId = 'board_game_table';
  gameTableG.position.set(-23.6, 0, -6.6);
  addBox(gameTableG, 2.2, 0.12, 1.5, 0, 0.48, 0, pack.timber);
  for (const [lx, lz] of [[-0.95, -0.6], [0.95, -0.6], [-0.95, 0.6], [0.95, 0.6]]) {
    addBox(gameTableG, 0.12, 0.44, 0.12, lx, 0.22, lz, pack.timber);
  }
  // Mini board & pieces
  addBox(gameTableG, 0.92, 0.03, 0.92, 0, 0.555, 0, mats.creamCabinet);
  for (let i = 0; i < 6; i++) {
    const pc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8)),
      i % 2 === 0 ? mats.pastelPink : mats.emeraldVelvet
    );
    pc.position.set(-0.28 + (i % 3) * 0.28, 0.62, i < 3 ? -0.22 : 0.22);
    gameTableG.add(pc);
  }
  root.add(gameTableG);
  // Two plush floor beanbags
  for (const [px, pz, mat] of [[-25.6, -6.6, mats.pastelPink], [-21.6, -6.6, clothBlue]] as const) {
    const pouf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.56, 12, 10)), mat);
    pouf.scale.set(1.1, 0.55, 1.1);
    pouf.position.set(px, 0.28, pz);
    root.add(pouf);
  }

  // Tall Brass Floor Lamp illuminating the lounge (toggleable warm glow!)
  const loungeLampG = new THREE.Group();
  loungeLampG.userData.houseInspectId = 'lounge_floor_lamp';
  loungeLampG.position.set(-26.8, 0, -11.4);
  const lampPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 2.2, 8)), pack.gold);
  lampPost.position.set(0, 1.1, 0);
  const lampShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d8,
      emissive: 0xffc86b,
      emissiveIntensity: 0.72,
      roughness: 0.52,
      side: THREE.DoubleSide,
    })
  );
  const lampShade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 0.46, 12, 1, true)), lampShadeMat);
  lampShade.position.set(0, 2.22, 0);
  const loungeLight = new THREE.PointLight(0xffcf86, 2.4, 11, 1.8);
  loungeLight.position.set(0, 2.05, 0);
  loungeLampG.add(lampPost, lampShade, loungeLight);
  root.add(loungeLampG);

  // ==================== ROOM 13: 2F COLLECTOR'S ATTIC & TROPHY LOFT (-28..-19, z: -13..-0.2, y = 3.55) ====================
  tagWalkable(addBox(secondFloorGroup, 9.0, 0.16, 12.8, -23.5, -0.08, -6.6, mats.oakFloor), 3.55);
  addWallSegment(secondFloorGroup, 9.0, 0.3, -23.5, -13.0, 0, mats.atelierWall, 3.25, 0);
  addWallSegment(secondFloorGroup, 12.8, 0.3, -28.0, -6.6, Math.PI / 2, mats.atelierWall, 3.25, 0);
  // Rail along south mezzanine edge of attic
  addBox(secondFloorGroup, 9.0, 0.92, 0.18, -23.5, 0.46, -0.25, pack.timber);

  // Hinged Heirloom Treasure Chest (interactive: swings lid open revealing sparkling gold!)
  const chestG = tagInteractable(new THREE.Group(), 'toggle_chest');
  chestG.userData.houseInspectId = 'attic_chest';
  chestG.position.set(-24.2, 0, -9.8);
  addBox(chestG, 1.65, 0.68, 0.95, 0, 0.34, 0, pack.timber);
  const goldPile = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.46, 10, 8)), pack.gold);
  goldPile.scale.set(1.3, 0.38, 0.72);
  goldPile.position.set(0, 0.66, 0);
  const chestLidPivot = new THREE.Group();
  chestLidPivot.position.set(0, 0.68, -0.475);
  const chestLid = addBox(chestLidPivot, 1.68, 0.24, 0.98, 0, 0.12, 0.475, pack.timber);
  const chestStrap = addBox(chestLidPivot, 1.72, 0.08, 0.18, 0, 0.26, 0.475, pack.gold);
  chestLidPivot.add(chestLid, chestStrap);
  chestG.add(goldPile, chestLidPivot);
  secondFloorGroup.add(chestG);

  // Glass Trophy Display Pedestals & Vintage Travel Trunk (all individually inspectable & spinnable!)
  const trophyIds = ['trophy_star', 'trophy_crown', 'trophy_emerald'] as const;
  const trophyMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const px = -26.4 + i * 2.6;
    const tGroup = new THREE.Group();
    tGroup.userData.houseInspectId = trophyIds[i];
    tGroup.position.set(px, 0, -3.2);
    addBox(tGroup, 0.68, 1.15, 0.68, 0, 0.575, 0, mats.creamCabinet);
    const trophy = new THREE.Mesh(
      i === 0 ? trackGeo(new THREE.OctahedronGeometry(0.22, 0)) : i === 1 ? trackGeo(new THREE.TorusKnotGeometry(0.14, 0.045, 24, 6)) : trackGeo(new THREE.DodecahedronGeometry(0.2, 0)),
      pack.gold
    );
    trophy.position.set(0, 1.48, 0);
    trophyMeshes.push(trophy);
    tGroup.add(trophy);
    secondFloorGroup.add(tGroup);
  }
  const trunkMesh = addBox(secondFloorGroup, 1.5, 0.62, 0.85, -21.4, 0.31, -11.4, mats.emeraldVelvet);
  trunkMesh.userData.houseInspectId = 'travel_trunk';

  // ==================== ROOM 14: EAST SUNLIT GARDEN PATIO TERRACE (+28..+36, z: -10.5..+10.5) ====================
  tagWalkable(addBox(root, 8.0, 0.06, 21.0, 32.0, -0.02, 0, mats.oakFloor), 0);
  // Decorative low wooden patio deck balustrade railing
  addBox(root, 8.0, 0.68, 0.16, 32.0, 0.34, -10.5, pack.timber);
  addBox(root, 8.0, 0.68, 0.16, 32.0, 0.34, 10.5, pack.timber);
  addBox(root, 0.16, 0.68, 21.0, 36.0, 0.34, 0, pack.timber);

  // Overhead Timber Pergola Draped in Blooming Wisteria!
  for (const [px, pz] of [[29.2, -5.8], [34.8, -5.8], [29.2, 5.8], [34.8, 5.8]]) {
    addBox(root, 0.22, 3.15, 0.22, px, 1.57, pz, pack.timber);
  }
  for (let z = -5.6; z <= 5.7; z += 1.6) {
    addBox(root, 6.2, 0.12, 0.16, 32.0, 3.16, z, pack.timber);
    if (Math.abs(z) < 4.5) {
      const vine = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 8, 6)), mats.cherryPetal);
      vine.scale.set(1.4, 0.55, 1.0);
      vine.position.set(32.0 + Math.sin(z) * 1.4, 3.05, z);
      root.add(vine);
    }
  }

  // Round Patio Umbrella Table & 2 Chairs (interactive: sit_patio!)
  const patioTableG = tagInteractable(new THREE.Group(), 'sit_patio');
  patioTableG.userData.houseInspectId = 'patio_table';
  patioTableG.position.set(32.1, 0, -0.3);
  const pTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 0.08, 16)), mats.creamCabinet);
  pTop.position.y = 0.78;
  const pLeg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 2.75, 10)), pack.timber);
  pLeg.position.y = 1.38;
  const umbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xff8ea8, roughness: 0.65, side: THREE.DoubleSide }));
  const umbCanopy = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.95, 0.62, 12, 1, true)), umbMat);
  umbCanopy.position.y = 2.72;
  patioTableG.add(pTop, pLeg, umbCanopy);
  for (const cx of [-1.55, 1.55]) {
    addBox(patioTableG, 0.55, 0.08, 0.55, cx, 0.44, 0, pack.timber);
    addBox(patioTableG, 0.08, 0.62, 0.55, cx + (cx > 0 ? 0.24 : -0.24), 0.72, 0, pack.timber);
  }
  root.add(patioTableG);

  // Brick Outdoor Grill / Hearth (interactive: grill_patio with rising smoke wisps!)
  const grillG = tagInteractable(new THREE.Group(), 'grill_patio');
  grillG.userData.houseInspectId = 'patio_grill';
  grillG.position.set(33.8, 0, -7.2);
  addBox(grillG, 1.8, 0.92, 1.05, 0, 0.46, 0, pack.masonry);
  addBox(grillG, 1.5, 0.1, 0.78, 0, 0.95, 0, mats.iron);
  const smokeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff5ec, transparent: true, opacity: 0.46 }));
  const grillSmoke: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const sm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 6, 5)), smokeMat);
    sm.visible = false;
    grillG.add(sm);
    grillSmoke.push(sm);
  }
  root.add(grillG);

  // Corner Tiered Stone Garden Fountain (with animated sparkling mist jets!)
  const fountainG = new THREE.Group();
  fountainG.userData.houseInspectId = 'patio_fountain';
  fountainG.position.set(33.6, 0, 7.6);
  const fBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.05, 1.18, 0.42, 14)), pack.masonry);
  fBase.position.y = 0.21;
  const fWater = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.88, 0.88, 0.06, 14)), waterMat);
  fWater.position.y = 0.42;
  const fSpire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 0.72, 10)), pack.marble);
  fSpire.position.y = 0.72;
  const dropMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xcdf6ff, transparent: true, opacity: 0.85 }));
  const fountainDrops: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const dm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 6, 5)), dropMat);
    fountainG.add(dm);
    fountainDrops.push(dm);
  }
  fountainG.add(fBase, fWater, fSpire);
  root.add(fountainG);

  let chestAngle = 0;

  return {
    update: (
      time,
      nowMs,
      vinylPlaying,
      laundryBubblesUntil,
      chestOpen,
      grillHotUntil,
      laundryFlutterUntil,
      trophySpinUntil,
      loungeLampOn,
      fountainActive
    ) => {
      if (vinylPlaying) {
        vinylDisc.rotation.y += 0.065;
        labelDot.rotation.y += 0.065;
      }
      toneArm.rotation.y += ((vinylPlaying ? 0.88 : 0.28) - toneArm.rotation.y) * 0.12;
      for (let i = 0; i < vinylNotes.length; i++) {
        const nm = vinylNotes[i];
        nm.visible = vinylPlaying;
        if (vinylPlaying) {
          const ph = (time * 0.75 + i * 0.25) % 1;
          nm.position.set(Math.sin(time * 2.8 + i) * 0.35, 1.2 + ph * 0.95, Math.cos(time * 2.1 + i) * 0.2);
          nm.rotation.y = time * 3 + i;
        }
      }

      const bubbling = laundryBubblesUntil > nowMs;
      for (let i = 0; i < laundryBubbles.length; i++) {
        const bm = laundryBubbles[i];
        bm.visible = bubbling;
        if (bubbling) {
          const ph = (time * 0.85 + i * 0.17) % 1;
          bm.position.set(-0.55 + Math.sin(time * 3 + i) * 0.26, 1.08 + ph * 0.65, Math.cos(time * 2.4 + i) * 0.2);
          bm.scale.setScalar(0.6 + Math.sin(ph * Math.PI) * 0.6);
        }
      }

      // Pastel linen gentle breeze sway (dramatic flutter when shaken!)
      const flutter = laundryFlutterUntil > nowMs ? 1.0 : 0.14;
      for (let i = 0; i < clothPivots.length; i++) {
        clothPivots[i].rotation.z = Math.sin(time * (flutter > 0.5 ? 10.5 : 1.7) + i * 1.4) * (0.34 * flutter);
      }

      // Attic trophies gentle hover & fast spin when admired
      const trophyBoost = trophySpinUntil > nowMs ? 5.2 : 0.45;
      for (let i = 0; i < trophyMeshes.length; i++) {
        trophyMeshes[i].rotation.y = time * trophyBoost + i * 1.1;
        trophyMeshes[i].position.y = 1.48 + Math.sin(time * 2.0 + i) * (trophySpinUntil > nowMs ? 0.12 : 0.035);
      }

      // Toggleable Lounge Floor Lamp glow
      loungeLight.intensity = loungeLampOn ? 2.4 : 0;
      lampShadeMat.emissiveIntensity = loungeLampOn ? 0.72 : 0.03;

      // Garden Fountain sparkling arc drops
      for (let i = 0; i < fountainDrops.length; i++) {
        const dm = fountainDrops[i];
        dm.visible = fountainActive;
        if (fountainActive) {
          const ang = (i / fountainDrops.length) * Math.PI * 2 + time * 0.6;
          const ph = (time * 1.35 + i * 0.125) % 1;
          const r = 0.08 + ph * 0.62;
          dm.position.set(Math.cos(ang) * r, 1.08 + Math.sin(ph * Math.PI) * 0.48 - ph * 0.56, Math.sin(ang) * r);
          dm.scale.setScalar(0.75 + Math.sin(ph * Math.PI) * 0.45);
        }
      }

      const targetChest = chestOpen ? -1.42 : 0;
      chestAngle += (targetChest - chestAngle) * 0.12;
      chestLidPivot.rotation.x = chestAngle;

      const grilling = grillHotUntil > nowMs;
      for (let i = 0; i < grillSmoke.length; i++) {
        const sm = grillSmoke[i];
        sm.visible = grilling;
        if (grilling) {
          const ph = (time * 0.52 + i * 0.25) % 1;
          sm.position.set(Math.sin(time * 2.1 + i) * 0.22, 1.15 + ph * 1.15, Math.cos(time * 1.7 + i) * 0.18);
          sm.scale.setScalar(0.6 + ph * 1.1);
        }
      }
    },
    dispose: () => {
      // owned geometries/materials are tracked and disposed by houseInterior3D
    },
  };
}
