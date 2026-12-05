import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { SeasonId, WeatherId } from '../game/constants';
import { multiTouchTap } from '../utils/touchTap';

export interface CelestialTarget {
  id: string;
  name: string;
  icon: string;
  kind: 'constellation' | 'moon' | 'sun' | 'sky_wonder';
  azimuthDeg: number;
  altitudeDeg: number;
  visibleWhen: 'night' | 'twilight' | 'day' | 'always';
  summary: string;
  color: string;
  starOffsets?: [number, number][]; // [dAzDeg, dAltDeg]
  lines?: [number, number][];
}

export const CELESTIAL_TARGETS: CelestialTarget[] = [
  {
    id: 'lantern_constellation',
    name: 'The Great Lantern',
    icon: '🏮',
    kind: 'constellation',
    azimuthDeg: 42,
    altitudeDeg: 44,
    visibleWhen: 'night',
    color: '#ffe27a',
    summary: 'Seven warm gold stars tracing the canopy of Lantern Isle’s mother tree. Lucky winds follow travelers who chart it.',
    starOffsets: [
      [0, 6],
      [-5, 2],
      [5, 2],
      [-4, -4],
      [4, -4],
      [0, -7],
      [0, 0],
    ],
    lines: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
      [3, 5],
      [4, 5],
      [0, 6],
      [6, 5],
    ],
  },
  {
    id: 'silver_harp',
    name: 'The Silver Harp',
    icon: '🎼',
    kind: 'constellation',
    azimuthDeg: 118,
    altitudeDeg: 54,
    visibleWhen: 'night',
    color: '#a9d8ff',
    summary: 'Four resonant cyan-white strings humming softly above Cirrus Castle. Song Weavers tune melodies by its top star.',
    starOffsets: [
      [-5, 6],
      [5, 4],
      [4, -5],
      [-4, -6],
      [0, 1],
      [1, -5],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [0, 4],
      [4, 5],
    ],
  },
  {
    id: 'dewdrop_crescent',
    name: 'Dewdrop Crescent',
    icon: '💧',
    kind: 'constellation',
    azimuthDeg: 204,
    altitudeDeg: 38,
    visibleWhen: 'twilight',
    color: '#7ef5d8',
    summary: 'Appears clearly from dusk through midnight. Botanists plant conservatory seeds beneath its gentle emerald arc.',
    starOffsets: [
      [-6, 4],
      [-2, 6],
      [3, 4],
      [5, -1],
      [2, -5],
      [-3, -6],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
    ],
  },
  {
    id: 'comet_whisker',
    name: 'Comet Whisker',
    icon: '☄️',
    kind: 'constellation',
    azimuthDeg: 282,
    altitudeDeg: 48,
    visibleWhen: 'night',
    color: '#ff9ec7',
    summary: 'A playful mochi-cat silhouette bounding toward Moon Road with a shimmering rose-pink tail.',
    starOffsets: [
      [-4, 5],
      [-1, 2],
      [3, 5],
      [5, 0],
      [0, -4],
      [-6, -3],
      [-10, -1],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 1],
      [4, 5],
      [5, 6],
    ],
  },
  {
    id: 'silver_moon',
    name: 'Archipelago Full Moon',
    icon: '🌕',
    kind: 'moon',
    azimuthDeg: 156,
    altitudeDeg: 34,
    visibleWhen: 'always',
    color: '#fff4d2',
    summary: 'Pearl craters gleam with quiet silver tide-magic. Even at midday a pale crescent ghost hangs above the southern reefs.',
  },
  {
    id: 'cirrus_spire',
    name: 'Cirrus Castle & Everlasting Sky',
    icon: '🏰',
    kind: 'sky_wonder',
    azimuthDeg: 326,
    altitudeDeg: 18,
    visibleWhen: 'day',
    color: '#bdeeff',
    summary: 'Through high-magnification optics you can glimpse the drifting marble spires of Cirrus Kingdom floating above sunlit clouds.',
  },
  {
    id: 'solar_corona',
    name: 'Solstice Sun & Halos',
    icon: '☀️',
    kind: 'sun',
    azimuthDeg: 92,
    altitudeDeg: 26,
    visibleWhen: 'day',
    color: '#ffd966',
    summary: 'Filtered through brass amber optics, golden solar prominences and high prism halos shimmer across the endless sky.',
  },
  {
    id: 'aurora_veil',
    name: 'Borealis Crown Veil',
    icon: '🌌',
    kind: 'sky_wonder',
    azimuthDeg: 14,
    altitudeDeg: 62,
    visibleWhen: 'twilight',
    color: '#64f5c1',
    summary: 'High-altitude ribbon currents weaving mint-emerald and violet stardust around the polar zenith.',
  },
];

export type SkyTimeBand = 'dawn' | 'day' | 'golden' | 'night';

export function getSkyTimeInfo(
  worldTimeSec: number,
  nightCycleEnabled: boolean
): { band: SkyTimeBand; label: string; icon: string; nightWeight: number; sunsetWeight: number; sunAltDeg: number; sunAzDeg: number } {
  if (!nightCycleEnabled) {
    return {
      band: 'day',
      label: 'Perpetual Sunlit Sky',
      icon: '☀️',
      nightWeight: 0,
      sunsetWeight: 0,
      sunAltDeg: 44,
      sunAzDeg: 108,
    };
  }
  const phase = ((worldTimeSec % 420) + 420) % 420 / 420;
  if (phase > 0.42 && phase < 0.56) {
    const s = Math.sin(((phase - 0.42) / 0.14) * Math.PI);
    return {
      band: 'golden',
      label: 'Golden Sunset',
      icon: '🌇',
      nightWeight: s * 0.28,
      sunsetWeight: s,
      sunAltDeg: 12 + (1 - (phase - 0.42) / 0.14) * 18,
      sunAzDeg: 252,
    };
  }
  if (phase >= 0.56 && phase < 0.86) {
    const n = Math.min(1, Math.sin(((phase - 0.56) / 0.3) * Math.PI) * 1.25);
    return {
      band: 'night',
      label: 'Starlight Night',
      icon: '🌙',
      nightWeight: n,
      sunsetWeight: 0,
      sunAltDeg: -15,
      sunAzDeg: 310,
    };
  }
  if (phase >= 0.86) {
    const d = Math.sin(((phase - 0.86) / 0.14) * Math.PI);
    return {
      band: 'dawn',
      label: 'Rose Dawn Break',
      icon: '🌅',
      nightWeight: (1 - (phase - 0.86) / 0.14) * 0.45,
      sunsetWeight: d * 0.72,
      sunAltDeg: 8 + ((phase - 0.86) / 0.14) * 20,
      sunAzDeg: 78,
    };
  }
  return {
    band: 'day',
    label: 'Bright Archipelago Day',
    icon: '🌤️',
    nightWeight: 0,
    sunsetWeight: 0,
    sunAltDeg: 26 + Math.sin((phase / 0.42) * Math.PI) * 32,
    sunAzDeg: 82 + (phase / 0.42) * 110,
  };
}

function azAltToVec3(azDeg: number, altDeg: number, r: number, out: THREE.Vector3): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(azDeg);
  const alt = THREE.MathUtils.degToRad(altDeg);
  const cosAlt = Math.cos(alt);
  out.set(
    Math.sin(az) * cosAlt * r,
    Math.sin(alt) * r,
    -Math.cos(az) * cosAlt * r
  );
  return out;
}

function angularDistDeg(az1: number, alt1: number, az2: number, alt2: number): number {
  let dAz = ((az1 - az2 + 540) % 360) - 180;
  dAz *= Math.cos(THREE.MathUtils.degToRad((alt1 + alt2) * 0.5));
  const dAlt = alt1 - alt2;
  return Math.hypot(dAz, dAlt);
}

interface TelescopeSkyModalProps {
  playerName: string;
  worldTimeSec: number;
  nightCycleEnabled: boolean;
  season: SeasonId;
  weatherId: WeatherId;
  initialAzimuthDeg: number;
  initialAltitudeDeg: number;
  discoveredIds: string[];
  onAimChange: (azimuthDeg: number, altitudeDeg: number) => void;
  onDiscoverCelestial: (target: CelestialTarget) => void;
  onClose: () => void;
}

export const TelescopeSkyModal: React.FC<TelescopeSkyModalProps> = ({
  worldTimeSec,
  nightCycleEnabled,
  season,
  weatherId,
  initialAzimuthDeg,
  initialAltitudeDeg,
  discoveredIds,
  onAimChange,
  onDiscoverCelestial,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [azimuthDeg, setAzimuthDeg] = useState<number>(() => ((initialAzimuthDeg % 360) + 360) % 360);
  const [altitudeDeg, setAltitudeDeg] = useState<number>(() => Math.max(8, Math.min(82, initialAltitudeDeg)));
  const [zoomed, setZoomed] = useState<boolean>(false);
  const [previewBand, setPreviewBand] = useState<'live' | SkyTimeBand>('live');
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const liveSkyInfo = useMemo(
    () => getSkyTimeInfo(worldTimeSec, nightCycleEnabled),
    [worldTimeSec, nightCycleEnabled]
  );

  const effectiveSky = useMemo(() => {
    if (previewBand === 'live') return liveSkyInfo;
    if (previewBand === 'night') {
      return {
        band: 'night' as SkyTimeBand,
        label: 'Midnight Sky Check',
        icon: '🌙',
        nightWeight: 1,
        sunsetWeight: 0,
        sunAltDeg: -18,
        sunAzDeg: 320,
      };
    }
    if (previewBand === 'golden') {
      return {
        band: 'golden' as SkyTimeBand,
        label: 'Golden Hour Check',
        icon: '🌇',
        nightWeight: 0.25,
        sunsetWeight: 0.95,
        sunAltDeg: 18,
        sunAzDeg: 252,
      };
    }
    if (previewBand === 'dawn') {
      return {
        band: 'dawn' as SkyTimeBand,
        label: 'Rose Dawn Check',
        icon: '🌅',
        nightWeight: 0.35,
        sunsetWeight: 0.72,
        sunAltDeg: 16,
        sunAzDeg: 80,
      };
    }
    return {
      band: 'day' as SkyTimeBand,
      label: 'Everlasting Day Check',
      icon: '☀️',
      nightWeight: 0,
      sunsetWeight: 0,
      sunAltDeg: 42,
      sunAzDeg: 95,
    };
  }, [liveSkyInfo, previewBand]);

  // Keep dynamic sun coordinates synchronized with time of day
  const resolvedTargets = useMemo(
    () =>
      CELESTIAL_TARGETS.map((t) =>
        t.id === 'solar_corona'
          ? {
              ...t,
              azimuthDeg: ((effectiveSky.sunAzDeg % 360) + 360) % 360,
              altitudeDeg: Math.max(10, Math.min(72, effectiveSky.sunAltDeg)),
            }
          : t
      ),
    [effectiveSky.sunAltDeg, effectiveSky.sunAzDeg]
  );

  const isTargetVisibleNow = (t: CelestialTarget) => {
    if (t.visibleWhen === 'always') return true;
    if (t.visibleWhen === 'night') return effectiveSky.nightWeight >= 0.45 || weatherId === 'stardust';
    if (t.visibleWhen === 'twilight')
      return effectiveSky.nightWeight >= 0.2 || effectiveSky.sunsetWeight >= 0.4 || weatherId === 'aurora' || weatherId === 'stardust';
    if (t.visibleWhen === 'day') return effectiveSky.nightWeight < 0.7;
    return true;
  };

  // Find target inside reticle
  const focusedTarget = useMemo(() => {
    let best: CelestialTarget | null = null;
    let bestD = zoomed ? 10 : 14;
    for (const t of resolvedTargets) {
      if (!isTargetVisibleNow(t)) continue;
      const d = angularDistDeg(azimuthDeg, altitudeDeg, t.azimuthDeg, t.altitudeDeg);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }, [azimuthDeg, altitudeDeg, zoomed, resolvedTargets, effectiveSky.nightWeight, effectiveSky.sunsetWeight, weatherId]);

  const aimRef = useRef({ az: azimuthDeg, alt: altitudeDeg, zoomed, sky: effectiveSky, weatherId, season });
  aimRef.current = { az: azimuthDeg, alt: altitudeDeg, zoomed, sky: effectiveSky, weatherId, season };

  useEffect(() => {
    onAimChange(azimuthDeg, altitudeDeg);
  }, [azimuthDeg, altitudeDeg, onAimChange]);

  // Auto-discover when centering a celestial body or constellation in the eyepiece
  const discoveredRef = useRef(discoveredIds);
  discoveredRef.current = discoveredIds;
  useEffect(() => {
    if (focusedTarget && !discoveredRef.current.includes(focusedTarget.id)) {
      onDiscoverCelestial(focusedTarget);
    }
  }, [focusedTarget, onDiscoverCelestial]);

  // Drag aiming state
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  // Initialize Real 3D Three.js Observatory Sky Viewport
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const w = Math.max(240, container.clientWidth || 560);
    const h = Math.max(180, container.clientHeight || 340);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 400);
    camera.position.set(0, 0, 0);

    const ownedGeos: THREE.BufferGeometry[] = [];
    const ownedMats: THREE.Material[] = [];

    // Everlasting gradient Sky Dome Sphere
    const skyGeo = new THREE.SphereGeometry(180, 32, 20);
    const skyUniforms = {
      uZenith: { value: new THREE.Color('#0c143a') },
      uHorizon: { value: new THREE.Color('#273570') },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 1.15 + 0.08, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.68));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    ownedGeos.push(skyGeo);
    ownedMats.push(skyMat);
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyMesh);

    // Horizon Silhouette (distant Cirrus Cloud Kingdom + Archipelago Peaks)
    const cirrusGroup = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
    const spireMat = new THREE.MeshBasicMaterial({ color: 0xffeef8, transparent: true, opacity: 0.88 });
    const puffGeo = new THREE.SphereGeometry(4.2, 12, 10);
    const spireGeo = new THREE.ConeGeometry(1.8, 7.5, 6);
    ownedGeos.push(puffGeo, spireGeo);
    ownedMats.push(cloudMat, spireMat);

    // Cirrus Castle wonder at az=326, alt=18
    const castleAnchor = new THREE.Group();
    const castlePos = new THREE.Vector3();
    azAltToVec3(326, 18, 95, castlePos);
    castleAnchor.position.copy(castlePos);
    castleAnchor.lookAt(0, 0, 0);
    for (let i = -2; i <= 2; i++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(i * 3.1, -1.8 + Math.abs(i) * 0.25, 0);
      puff.scale.set(1.15, 0.58, 0.75);
      castleAnchor.add(puff);
    }
    for (let i = -1; i <= 1; i++) {
      const sp = new THREE.Mesh(spireGeo, spireMat);
      sp.position.set(i * 2.4, i === 0 ? 2.4 : 1.0, 0);
      sp.scale.setScalar(i === 0 ? 1.0 : 0.7);
      castleAnchor.add(sp);
    }
    cirrusGroup.add(castleAnchor);

    // Extra drifting high-altitude clouds across the everlasting sky
    const horizonClouds: THREE.Mesh[] = [];
    for (let i = 0; i < 24; i++) {
      const c = new THREE.Mesh(puffGeo, cloudMat);
      const az = (i / 24) * 360 + (i % 3) * 9;
      const alt = 9 + (i % 5) * 7.5;
      azAltToVec3(az, alt, 110, castlePos);
      c.position.copy(castlePos);
      c.scale.set(2.4 + (i % 3) * 0.9, 0.7, 1.3);
      cirrusGroup.add(c);
      horizonClouds.push(c);
    }
    scene.add(cirrusGroup);

    // Starfield (560 multi-hued stars)
    const starCount = 560;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const palette = [new THREE.Color('#fff9e2'), new THREE.Color('#cfe6ff'), new THREE.Color('#ffe0ee'), new THREE.Color('#b8ffea')];
    for (let i = 0; i < starCount; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 78.233 + 1.5) * 43758.5453;
      const r2 = s2 - Math.floor(s2);
      const az = r1 * 360;
      const alt = 4 + r2 * 82;
      azAltToVec3(az, alt, 140, castlePos);
      starPos[i * 3] = castlePos.x;
      starPos[i * 3 + 1] = castlePos.y;
      starPos[i * 3 + 2] = castlePos.z;
      const col = palette[i % palette.length];
      starCol[i * 3] = col.r;
      starCol[i * 3 + 1] = col.g;
      starCol[i * 3 + 2] = col.b;
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starsGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starsMat = new THREE.PointsMaterial({
      size: 1.55,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      sizeAttenuation: true,
    });
    ownedGeos.push(starsGeo);
    ownedMats.push(starsMat);
    const starPoints = new THREE.Points(starsGeo, starsMat);
    scene.add(starPoints);

    // Moon Disc + Glow Halo
    const moonGroup = new THREE.Group();
    const moonGeo = new THREE.SphereGeometry(5.2, 22, 18);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xfff8df, transparent: true, opacity: 0.96 });
    const moonHaloGeo = new THREE.RingGeometry(5.6, 9.8, 32);
    const moonHaloMat = new THREE.MeshBasicMaterial({
      color: 0xd9e8ff,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ownedGeos.push(moonGeo, moonHaloGeo);
    ownedMats.push(moonMat, moonHaloMat);
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    const moonHalo = new THREE.Mesh(moonHaloGeo, moonHaloMat);
    azAltToVec3(156, 34, 128, castlePos);
    moonGroup.position.copy(castlePos);
    moonGroup.lookAt(0, 0, 0);
    moonGroup.add(moonMesh, moonHalo);
    scene.add(moonGroup);

    // Sun Disc + Corona
    const sunGroup = new THREE.Group();
    const sunGeo = new THREE.SphereGeometry(5.5, 22, 18);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.95 });
    const sunHaloGeo = new THREE.RingGeometry(5.8, 12.2, 32);
    const sunHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffd266,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ownedGeos.push(sunGeo, sunHaloGeo);
    ownedMats.push(sunMat, sunHaloMat);
    sunGroup.add(new THREE.Mesh(sunGeo, sunMat), new THREE.Mesh(sunHaloGeo, sunHaloMat));
    scene.add(sunGroup);

    // Aurora Ribbons
    const auroraGroup = new THREE.Group();
    const aurGeo = new THREE.PlaneGeometry(54, 14, 14, 2);
    const aurMat1 = new THREE.MeshBasicMaterial({
      color: 0x64f5c1,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const aurMat2 = new THREE.MeshBasicMaterial({
      color: 0xa88bff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ownedGeos.push(aurGeo);
    ownedMats.push(aurMat1, aurMat2);
    azAltToVec3(14, 62, 120, castlePos);
    auroraGroup.position.copy(castlePos);
    auroraGroup.lookAt(0, 0, 0);
    const aurRib1 = new THREE.Mesh(aurGeo, aurMat1);
    const aurRib2 = new THREE.Mesh(aurGeo, aurMat2);
    aurRib2.position.set(4, -5, -4);
    auroraGroup.add(aurRib1, aurRib2);
    scene.add(auroraGroup);

    // Constellations (bright nodes + line segments)
    const constellationNodesGroup = new THREE.Group();
    const conStarGeo = new THREE.SphereGeometry(0.95, 10, 8);
    const conLineMats: THREE.LineBasicMaterial[] = [];
    const conStarMats: THREE.MeshBasicMaterial[] = [];
    ownedGeos.push(conStarGeo);
    for (const ct of CELESTIAL_TARGETS) {
      if (ct.kind !== 'constellation' || !ct.starOffsets) continue;
      const pts: THREE.Vector3[] = ct.starOffsets.map(([dAz, dAlt]) =>
        azAltToVec3(ct.azimuthDeg + dAz, ct.altitudeDeg + dAlt, 134, new THREE.Vector3())
      );
      const sMat = new THREE.MeshBasicMaterial({ color: ct.color, transparent: true, opacity: 0.95 });
      const lMat = new THREE.LineBasicMaterial({ color: ct.color, transparent: true, opacity: 0.68 });
      ownedMats.push(sMat, lMat);
      conStarMats.push(sMat);
      conLineMats.push(lMat);
      pts.forEach((p) => {
        const sm = new THREE.Mesh(conStarGeo, sMat);
        sm.position.copy(p);
        constellationNodesGroup.add(sm);
      });
      if (ct.lines) {
        const lineVerts: number[] = [];
        for (const [a, b] of ct.lines) {
          if (pts[a] && pts[b]) {
            lineVerts.push(pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z);
          }
        }
        const lGeo = new THREE.BufferGeometry();
        lGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
        ownedGeos.push(lGeo);
        const lines = new THREE.LineSegments(lGeo, lMat);
        constellationNodesGroup.add(lines);
      }
    }
    scene.add(constellationNodesGroup);

    const lookVec = new THREE.Vector3();
    const colA = new THREE.Color();
    const colB = new THREE.Color();
    const clock = new THREE.Clock();
    let rafId = 0;

    const handleResize = () => {
      if (!renderer || !container) return;
      const nw = Math.max(240, container.clientWidth);
      const nh = Math.max(180, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!renderer) return;
      const elapsed = clock.getElapsedTime();
      const { az, alt, zoomed: isZoomed, sky, weatherId: wId } = aimRef.current;

      // Sky gradient adapts cleanly to time of day & weather
      const dayZenith = colA.set('#277be6');
      const dayHorizon = colB.set('#b9ecff');
      if (sky.sunsetWeight > 0.05) {
        dayZenith.lerp(new THREE.Color('#473578'), sky.sunsetWeight * 0.72);
        dayHorizon.lerp(new THREE.Color('#ff9d70'), sky.sunsetWeight * 0.85);
      }
      if (sky.nightWeight > 0.05) {
        dayZenith.lerp(new THREE.Color('#06071c'), sky.nightWeight * 0.94);
        dayHorizon.lerp(new THREE.Color('#191f4d'), sky.nightWeight * 0.88);
      }
      if (wId === 'aurora') {
        dayZenith.lerp(new THREE.Color('#0c2938'), 0.45);
        dayHorizon.lerp(new THREE.Color('#276a75'), 0.45);
      }
      skyUniforms.uZenith.value.copy(dayZenith);
      skyUniforms.uHorizon.value.copy(dayHorizon);

      // Stars & Constellations intensity depends on time of day
      const starVis = Math.max(0.03, Math.min(1, sky.nightWeight * 0.98 + sky.sunsetWeight * 0.25 + (wId === 'stardust' ? 0.55 : 0)));
      starsMat.opacity = starVis;
      conStarMats.forEach((m) => (m.opacity = starVis));
      conLineMats.forEach((m) => (m.opacity = starVis * 0.65));

      // Moon visibility (bright crisp pearl at night/dusk, delicate daytime ghost moon)
      moonMat.opacity = Math.max(0.26, Math.min(1, 0.26 + sky.nightWeight * 0.74 + sky.sunsetWeight * 0.35));
      moonHaloMat.opacity = 0.08 + sky.nightWeight * 0.26;
      moonGroup.lookAt(0, 0, 0);

      // Sun placement & glow (visible above horizon during Dawn, Day & Sunset)
      const sunAbove = sky.sunAltDeg > -4;
      sunGroup.visible = sunAbove;
      if (sunAbove) {
        azAltToVec3(sky.sunAzDeg, Math.max(4, sky.sunAltDeg), 130, sunGroup.position);
        sunGroup.lookAt(0, 0, 0);
        sunMat.color.set(sky.sunsetWeight > 0.25 ? '#ffaa5e' : '#fff3a8');
      }

      // Clouds tint & drift along the everlasting sky
      cloudMat.color.set(sky.nightWeight > 0.5 ? '#3e4d7a' : sky.sunsetWeight > 0.25 ? '#ffccb8' : '#ffffff');
      cloudMat.opacity = sky.nightWeight > 0.6 ? 0.36 : 0.74;
      spireMat.color.set(sky.nightWeight > 0.5 ? '#c7b8ff' : '#fff2fa');
      for (let i = 0; i < horizonClouds.length; i++) {
        const azC = ((i / horizonClouds.length) * 360 + (i % 3) * 9 + elapsed * 0.45) % 360;
        const altC = 9 + (i % 5) * 7.5;
        azAltToVec3(azC, altC, 110, horizonClouds[i].position);
        horizonClouds[i].lookAt(0, 0, 0);
      }

      // Aurora Crown
      auroraGroup.visible = wId === 'aurora' || sky.nightWeight > 0.38;
      if (auroraGroup.visible) {
        aurMat1.opacity = (wId === 'aurora' ? 0.42 : 0.16) * Math.max(0.35, sky.nightWeight) + Math.sin(elapsed * 1.4) * 0.05;
        aurMat2.opacity = (wId === 'aurora' ? 0.34 : 0.14) * Math.max(0.35, sky.nightWeight) + Math.cos(elapsed * 1.1) * 0.04;
        aurRib1.position.x = Math.sin(elapsed * 0.45) * 4;
      }

      const targetFov = isZoomed ? 22 : 46;
      if (Math.abs(camera.fov - targetFov) > 0.2) {
        camera.fov += (targetFov - camera.fov) * 0.18;
        camera.updateProjectionMatrix();
      }
      azAltToVec3(az, alt, 10, lookVec);
      camera.lookAt(lookVec);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      renderer?.dispose();
    };
  }, []);

  const slewBy = (dAz: number, dAlt: number) => {
    setAzimuthDeg((prev) => ((prev + dAz + 360) % 360));
    setAltitudeDeg((prev) => Math.max(8, Math.min(82, prev + dAlt)));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#0d081c]/75 backdrop-blur-sm">
      <div className="storybook-modal border-2 border-[#a88bff] rounded-3xl w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#ffd3e2]/40 dark:border-[#5e4480] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl sm:text-2xl">🔭</span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-[#4a3550] dark:text-[#fdeeff] truncate">
                Observatory Brass Telescope
              </h2>
              <p className="text-[11px] font-bold text-[#7c5c75] dark:text-[#d5bddb] truncate">
                {effectiveSky.icon} {effectiveSky.label} · Drag eyepiece or slew to chart the sky
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              {...multiTouchTap(() => setZoomed((z) => !z))}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                zoomed ? 'bg-[#7c6bff] text-white' : 'storybook-well text-[#4a3550] dark:text-[#fdeeff]'
              }`}
            >
              {zoomed ? '🔍 2.4x Lens' : '🌌 1x Wide'}
            </button>
            <button
              type="button"
              {...multiTouchTap(onClose)}
              className="w-8 h-8 rounded-xl storybook-well text-sm font-black text-[#4a3550] dark:text-[#fdeeff] flex items-center justify-center cursor-pointer"
              aria-label="Close telescope"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3 sm:p-4 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3">
          {/* Time of Day Optical Check Bar */}
          <div className="flex flex-wrap items-center gap-1.5 justify-between">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'live', label: `Live (${liveSkyInfo.icon} ${liveSkyInfo.band})` },
                  { id: 'dawn', label: '🌅 Dawn' },
                  { id: 'day', label: '☀️ Day' },
                  { id: 'golden', label: '🌇 Sunset' },
                  { id: 'night', label: '🌙 Night' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  {...multiTouchTap(() => setPreviewBand(tab.id))}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-black cursor-pointer transition-colors ${
                    previewBand === tab.id
                      ? 'bg-[#7c6bff] text-white shadow-xs'
                      : 'storybook-well text-[#4a3550] dark:text-[#fdeeff]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-black text-[#7c5c75] dark:text-[#d5bddb] tabular-nums">
              Az {Math.round(azimuthDeg)}° · Alt {Math.round(altitudeDeg)}° · {discoveredIds.length}/{CELESTIAL_TARGETS.length} Charted
            </span>
          </div>

          {/* 3D Telescope Eyepiece Stage */}
          <div
            className="relative w-full h-[220px] sm:h-[290px] rounded-2xl overflow-hidden border-4 border-[#d4a359] shadow-inner bg-[#09081a] select-none touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = e.clientX - dragRef.current.lastX;
              const dy = e.clientY - dragRef.current.lastY;
              dragRef.current.lastX = e.clientX;
              dragRef.current.lastY = e.clientY;
              const scale = zoomed ? 0.14 : 0.28;
              slewBy(-dx * scale, dy * scale);
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onPointerCancel={() => {
              dragRef.current.active = false;
            }}
          >
            {webglUnavailable ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-white/85 p-4 text-center">
                <span className="text-3xl mb-1">🔭✨</span>
                <p className="text-xs font-bold">Stargazing Lens Active · Az {Math.round(azimuthDeg)}° / Alt {Math.round(altitudeDeg)}°</p>
              </div>
            ) : (
              <div ref={mountRef} className="w-full h-full" />
            )}

            {/* Brass Optical Vignette & Crosshair Reticle Overlay */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: 'radial-gradient(circle, transparent 54%, rgba(6,4,16,0.72) 88%, rgba(4,2,10,0.95) 100%)',
              }}
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-[#ffd88a]/65 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-[#ffd88a]/80" />
              </div>
            </div>

            {focusedTarget && (
              <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#19112b]/85 border border-[#ffd88a]/70 text-[#fff6d6] text-[11px] font-black flex items-center gap-1.5 shadow-lg">
                <span>{focusedTarget.icon}</span>
                <span>{focusedTarget.name}</span>
                {discoveredIds.includes(focusedTarget.id) && <span className="text-[#7ef5b8]">✓</span>}
              </div>
            )}
          </div>

          {/* Focused Sky Reading + Slew D-Pad + Celestial Target Quick Slew Chips */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch">
            <div className="sm:col-span-7 storybook-well rounded-2xl p-3 flex flex-col justify-between gap-1.5">
              {focusedTarget ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-black text-[#4a3550] dark:text-[#fdeeff]">
                      {focusedTarget.icon} {focusedTarget.name}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#7c6bff]/20 text-[#5c48c8] dark:text-[#d5caff] uppercase">
                      {focusedTarget.kind.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold leading-snug text-[#5b4462] dark:text-[#e9daf2]">
                    {focusedTarget.summary}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-xs font-black text-[#4a3550] dark:text-[#fdeeff]">
                    ✨ Scanning the Everlasting Sky
                  </div>
                  <p className="text-[11px] font-bold text-[#7c5c75] dark:text-[#d5bddb]">
                    Drag the lens or tap a sky landmark below to align the brass telescope toward stars, constellations, moon, or Cirrus Spire.
                  </p>
                </>
              )}
            </div>

            {/* Brass Slew Controls */}
            <div className="sm:col-span-5 storybook-well rounded-2xl p-2.5 flex items-center justify-between gap-2">
              <div className="grid grid-cols-3 gap-1 mx-auto">
                <div />
                <button
                  type="button"
                  {...multiTouchTap(() => slewBy(0, 8))}
                  className="w-9 h-8 rounded-lg bg-white/80 dark:bg-[#3a2852] text-xs font-black text-[#4a3550] dark:text-[#fdeeff] cursor-pointer active:scale-95"
                >
                  ▲
                </button>
                <div />
                <button
                  type="button"
                  {...multiTouchTap(() => slewBy(-12, 0))}
                  className="w-9 h-8 rounded-lg bg-white/80 dark:bg-[#3a2852] text-xs font-black text-[#4a3550] dark:text-[#fdeeff] cursor-pointer active:scale-95"
                >
                  ◀
                </button>
                <button
                  type="button"
                  {...multiTouchTap(() => {
                    const nextVisible = resolvedTargets.filter(isTargetVisibleNow);
                    const curIdx = nextVisible.findIndex((t) => t.id === focusedTarget?.id);
                    const nxt = nextVisible[(curIdx + 1) % Math.max(1, nextVisible.length)];
                    if (nxt) {
                      setAzimuthDeg(nxt.azimuthDeg);
                      setAltitudeDeg(nxt.altitudeDeg);
                    }
                  })}
                  className="w-9 h-8 rounded-lg bg-[#7c6bff] text-white text-[10px] font-black cursor-pointer active:scale-95"
                  title="Track Next Wonder"
                >
                  ✦
                </button>
                <button
                  type="button"
                  {...multiTouchTap(() => slewBy(12, 0))}
                  className="w-9 h-8 rounded-lg bg-white/80 dark:bg-[#3a2852] text-xs font-black text-[#4a3550] dark:text-[#fdeeff] cursor-pointer active:scale-95"
                >
                  ▶
                </button>
                <div />
                <button
                  type="button"
                  {...multiTouchTap(() => slewBy(0, -8))}
                  className="w-9 h-8 rounded-lg bg-white/80 dark:bg-[#3a2852] text-xs font-black text-[#4a3550] dark:text-[#fdeeff] cursor-pointer active:scale-95"
                >
                  ▼
                </button>
                <div />
              </div>
            </div>
          </div>

          {/* Quick-Slew Celestial Chart Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {resolvedTargets.map((ct) => {
              const vis = isTargetVisibleNow(ct);
              const found = discoveredIds.includes(ct.id);
              const selected = focusedTarget?.id === ct.id;
              return (
                <button
                  key={ct.id}
                  type="button"
                  {...multiTouchTap(() => {
                    setAzimuthDeg(ct.azimuthDeg);
                    setAltitudeDeg(ct.altitudeDeg);
                  })}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-black flex items-center gap-1 cursor-pointer transition-all ${
                    selected
                      ? 'bg-[#7c6bff] text-white shadow-xs scale-[1.02]'
                      : vis
                      ? 'storybook-well text-[#4a3550] dark:text-[#fdeeff] hover:border-[#a88bff]'
                      : 'storybook-well opacity-55 text-[#7c5c75] dark:text-[#a892b5]'
                  }`}
                >
                  <span>{ct.icon}</span>
                  <span>{ct.name}</span>
                  {found && <span className="text-[#2bb673] dark:text-[#7ef5b8]">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
