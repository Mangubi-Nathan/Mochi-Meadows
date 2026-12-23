/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Mochi Meadows 2: Shared Procedural 3D Gazette Diorama & Emblem Engine
 *
 * Uses ONE shared offscreen WebGLRenderer to bake crisp, studio-lit 3D miniature
 * dioramas for every comic panel, library cover, and Gazette desk emblem—keeping
 * WebGL context count minimal while delivering rich Pixar/Nintendo-style 3D
 * renders across desktop, tablet, and phone. Also exports scene builders for
 * live drag-to-orbit 3D viewing in Gazette3DViewport.
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ComicCharacterPose, ComicPanel, GazetteComic } from './gazetteData';

export type GazetteEmblemKind = 'weather_sun' | 'weather_rain' | 'weather_snow' | 'weather_cloud' | 'astrolabe' | 'riddle_coin' | 'press_quill';

export interface AnimatedDioramaHandle {
  group: THREE.Group;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

// Module-scope reusable scratch objects (zero GC in render ticks)
const _colorTmp = new THREE.Color();

export const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

interface SharedRendererState {
  renderer: THREE.WebGLRenderer;
  envMap: THREE.Texture;
  pmrem: THREE.PMREMGenerator;
}

let sharedState: SharedRendererState | null = null;
const panelCache = new Map<string, string>();
const emblemCache = new Map<string, string>();
let contactShadowTex: THREE.CanvasTexture | null = null;
let paperGrainTex: THREE.CanvasTexture | null = null;
let woodGrainTex: THREE.CanvasTexture | null = null;
let checkerTex: THREE.CanvasTexture | null = null;

function getSharedRenderer(): SharedRendererState | null {
  if (typeof document === 'undefined') return null;
  if (sharedState) return sharedState;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 360;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envMap = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();

    sharedState = { renderer, envMap, pmrem };
    return sharedState;
  } catch {
    return null;
  }
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (contactShadowTex) return contactShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(28, 16, 42, 0.48)');
    grad.addColorStop(0.55, 'rgba(28, 16, 42, 0.18)');
    grad.addColorStop(1, 'rgba(28, 16, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  contactShadowTex = tex;
  return tex;
}

function getWoodTexture(): THREE.CanvasTexture {
  if (woodGrainTex) return woodGrainTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8e5a36';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 42; i++) {
      const y = (i / 42) * 256;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(62, 34, 18, 0.28)' : 'rgba(218, 166, 118, 0.16)';
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const yy = y + Math.sin(x * 0.035 + i * 0.9) * 3.5;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  woodGrainTex = tex;
  return tex;
}

function getCheckerTexture(): THREE.CanvasTexture {
  if (checkerTex) return checkerTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const s = 32;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#fdf3df' : '#f2c1b6';
        ctx.fillRect(x * s, y * s, s, s);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  checkerTex = tex;
  return tex;
}

function getPaperGrainTexture(): THREE.CanvasTexture {
  if (paperGrainTex) return paperGrainTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8f2e4';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const px = (i * 97) % 256;
      const py = (i * 151) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 96, 62, 0.055)' : 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(px, py, 2 + (i % 4), 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  paperGrainTex = tex;
  return tex;
}

function createGradientSkyTexture(topHex: string, midHex: string, botHex: string, stars = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, topHex);
    g.addColorStop(0.55, midHex);
    g.addColorStop(1, botHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    if (stars) {
      for (let i = 0; i < 42; i++) {
        const sx = (i * 73 + 19) % 256;
        const sy = (i * 41 + 11) % 165;
        const sr = 0.8 + (i % 3) * 0.7;
        ctx.fillStyle = i % 5 === 0 ? 'rgba(255, 238, 150, 0.9)' : 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSfxTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 160);
    // Starburst behind text
    ctx.save();
    ctx.translate(128, 80);
    const spikes = 12;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 112 : 70;
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.64;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const grad = ctx.createRadialGradient(0, -10, 8, 0, 0, 110);
    grad.addColorStop(0, '#fff7a8');
    grad.addColorStop(0.55, '#ffd23f');
    grad.addColorStop(1, '#ff8e3c');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#3a2244';
    ctx.stroke();

    ctx.font = '900 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3a2244';
    ctx.fillText(text, 2, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 0, 2);
    ctx.strokeStyle = '#3a2244';
    ctx.lineWidth = 3;
    ctx.strokeText(text, 0, 2);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoundedDioramaBase(radiusX: number, radiusZ: number, height: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radiusX, radiusX * 1.06, height, 36, 1, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(1, 1, radiusZ / radiusX);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.position.y = -height * 0.5;
  return mesh;
}

function createContactShadowDisc(radius: number, opacity = 0.42): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity,
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.016;
  return disc;
}

function build3DMochiCharacter(
  char: ComicCharacterPose,
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] }
): { root: THREE.Group; phaseOffset: number; baseY: number } {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.mats.push(m);
    return m;
  };

  const root = new THREE.Group();
  const baseColor = _colorTmp.set(char.color || '#ffb3c7').clone();
  const bellyColor = baseColor.clone().lerp(new THREE.Color('#fff9f0'), 0.52);

  // Tactile glossy-velvet ceramic Mochi body material
  const bodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: baseColor,
      roughness: char.species === 'rock' ? 0.88 : char.species === 'cloud' ? 0.92 : 0.44,
      metalness: char.species === 'rock' ? 0.06 : 0.02,
      clearcoat: char.species === 'rock' || char.species === 'cloud' ? 0 : 0.35,
      clearcoatRoughness: 0.28,
    })
  );
  const bellyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: bellyColor,
      roughness: 0.72,
      metalness: 0.0,
    })
  );
  const inkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2b1b33',
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const highlightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#ffffff' })
  );
  const blushMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ff7aa8',
      roughness: 0.55,
      transparent: true,
      opacity: 0.68,
    })
  );

  // Soft contact shadow directly grounded on stage
  const shadowDisc = createContactShadowDisc(char.species === 'rock' ? 0.68 : 0.62);
  trackGeo(shadowDisc.geometry);
  trackMat(shadowDisc.material as THREE.Material);
  root.add(shadowDisc);

  // Primary silhouette + species anatomy
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.48;
  root.add(bodyGroup);

  if (char.species === 'rock') {
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(0.56, 1));
    const rock = new THREE.Mesh(rockGeo, bodyMat);
    rock.scale.set(1.16, 0.78, 0.95);
    rock.position.y = -0.06;
    rock.castShadow = true;
    rock.receiveShadow = true;
    bodyGroup.add(rock);

    const mossMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6fd37c', roughness: 0.9 }));
    const moss = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 14, 10)), mossMat);
    moss.scale.set(1.2, 0.42, 0.9);
    moss.position.set(-0.22, 0.34, -0.06);
    bodyGroup.add(moss);
  } else if (char.species === 'cloud') {
    const puffCoords: [number, number, number, number][] = [
      [0, 0.08, 0, 0.48],
      [-0.38, -0.04, 0.04, 0.34],
      [0.38, -0.04, -0.03, 0.34],
      [-0.18, 0.24, -0.08, 0.28],
      [0.2, 0.22, 0.06, 0.29],
    ];
    for (const [px, py, pz, pr] of puffCoords) {
      const m = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(pr, 20, 16)), bodyMat);
      m.position.set(px, py, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      bodyGroup.add(m);
    }
  } else {
    // Classic rounded pear-mochi body
    const torso = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.52, 24, 20)), bodyMat);
    torso.scale.set(1.06, 0.92, 0.94);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    // Cream tummy patch
    const belly = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 18, 14)), bellyMat);
    belly.scale.set(0.95, 0.78, 0.34);
    belly.position.set(0, -0.1, 0.38);
    bodyGroup.add(belly);

    // Chubby stub feet
    const footGeo = trackGeo(new THREE.SphereGeometry(0.14, 12, 10));
    const leftFoot = new THREE.Mesh(footGeo, bodyMat);
    leftFoot.scale.set(0.95, 0.58, 1.3);
    leftFoot.position.set(-0.22, -0.43, 0.14);
    const rightFoot = leftFoot.clone();
    rightFoot.position.x = 0.22;
    bodyGroup.add(leftFoot, rightFoot);

    // Stub arms tilted by mood
    const armGeo = trackGeo(new THREE.CapsuleGeometry(0.095, 0.16, 6, 10));
    const leftArm = new THREE.Mesh(armGeo, bodyMat);
    const rightArm = new THREE.Mesh(armGeo, bodyMat);
    const armTilt = char.mood === 'shocked' ? 0.95 : char.mood === 'smug' ? 0.35 : 0.62;
    leftArm.position.set(-0.52, -0.02, 0.08);
    leftArm.rotation.z = armTilt;
    rightArm.position.set(0.52, -0.02, 0.08);
    rightArm.rotation.z = -armTilt;
    bodyGroup.add(leftArm, rightArm);

    // Bee stripes & translucent wings
    if (char.species === 'bee') {
      const stripeGeo = trackGeo(new THREE.TorusGeometry(0.49, 0.06, 10, 28));
      const s1 = new THREE.Mesh(stripeGeo, inkMat);
      s1.rotation.x = Math.PI / 2;
      s1.position.y = 0.05;
      s1.scale.set(1.03, 0.92, 1);
      const s2 = s1.clone();
      s2.position.y = -0.14;
      s2.scale.set(0.98, 0.88, 1);
      bodyGroup.add(s1, s2);

      const wingMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#ffffff',
          roughness: 0.15,
          metalness: 0.05,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
        })
      );
      const wingGeo = trackGeo(new THREE.SphereGeometry(0.24, 14, 10));
      const wL = new THREE.Mesh(wingGeo, wingMat);
      wL.scale.set(1.3, 0.55, 0.12);
      wL.position.set(-0.28, 0.42, -0.32);
      wL.rotation.z = 0.55;
      const wR = wL.clone();
      wR.position.x = 0.28;
      wR.rotation.z = -0.55;
      bodyGroup.add(wL, wR);
    }

    // Species-specific ears / features
    if (char.species === 'bunny') {
      const earGeo = trackGeo(new THREE.CapsuleGeometry(0.11, 0.44, 8, 12));
      const innerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffa6c9', roughness: 0.65 }));
      const eL = new THREE.Mesh(earGeo, bodyMat);
      eL.position.set(-0.22, 0.64, -0.02);
      eL.rotation.z = 0.18;
      eL.castShadow = true;
      const eR = eL.clone();
      eR.position.x = 0.22;
      eR.rotation.z = -0.18;
      const iGeo = trackGeo(new THREE.CapsuleGeometry(0.055, 0.28, 6, 8));
      const iL = new THREE.Mesh(iGeo, innerMat);
      iL.position.set(-0.22, 0.62, 0.07);
      iL.rotation.z = 0.18;
      const iR = iL.clone();
      iR.position.x = 0.22;
      iR.rotation.z = -0.18;
      bodyGroup.add(eL, eR, iL, iR);
    } else if (char.species === 'cat' || char.species === 'fox') {
      const earGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.36, 4));
      const tipMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: char.species === 'fox' ? '#3a221d' : '#ff9ebb',
          roughness: 0.6,
        })
      );
      const eL = new THREE.Mesh(earGeo, bodyMat);
      eL.position.set(-0.3, 0.46, 0);
      eL.rotation.set(0.12, 0.25, 0.32);
      eL.castShadow = true;
      const eR = new THREE.Mesh(earGeo, bodyMat);
      eR.position.set(0.3, 0.46, 0);
      eR.rotation.set(0.12, -0.25, -0.32);
      eR.castShadow = true;
      const inGeo = trackGeo(new THREE.ConeGeometry(0.09, 0.2, 4));
      const iL = new THREE.Mesh(inGeo, tipMat);
      iL.position.set(-0.29, 0.44, 0.07);
      iL.rotation.copy(eL.rotation);
      const iR = new THREE.Mesh(inGeo, tipMat);
      iR.position.set(0.29, 0.44, 0.07);
      iR.rotation.copy(eR.rotation);
      bodyGroup.add(eL, eR, iL, iR);
      // Fluffy tail behind
      const tailGeo = trackGeo(new THREE.CapsuleGeometry(0.1, char.species === 'fox' ? 0.46 : 0.32, 6, 10));
      const tail = new THREE.Mesh(tailGeo, bodyMat);
      tail.position.set(0.12, -0.1, -0.5);
      tail.rotation.set(-0.85, 0, -0.2);
      bodyGroup.add(tail);
    } else if (char.species === 'bear' || char.species === 'otter') {
      const earGeo = trackGeo(new THREE.SphereGeometry(0.16, 14, 12));
      const eL = new THREE.Mesh(earGeo, bodyMat);
      eL.position.set(-0.36, 0.38, 0.02);
      const eR = eL.clone();
      eR.position.x = 0.36;
      bodyGroup.add(eL, eR);
    } else if (char.species === 'axolotl') {
      const gillMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ff5d9e', roughness: 0.45 }));
      const gGeo = trackGeo(new THREE.CapsuleGeometry(0.045, 0.22, 6, 8));
      [-1, 1].forEach((side) => {
        [-0.36, 0, 0.36].forEach((ang, idx) => {
          const gill = new THREE.Mesh(gGeo, gillMat);
          gill.position.set(side * 0.56, 0.14 - idx * 0.11, -0.02);
          gill.rotation.z = side * (1.28 - ang * 0.65);
          bodyGroup.add(gill);
        });
      });
    } else if (char.species === 'frog') {
      const bumpGeo = trackGeo(new THREE.SphereGeometry(0.17, 14, 12));
      const bL = new THREE.Mesh(bumpGeo, bodyMat);
      bL.position.set(-0.26, 0.42, 0.12);
      const bR = bL.clone();
      bR.position.x = 0.26;
      bodyGroup.add(bL, bR);
    } else if (char.species === 'owl' || char.species === 'penguin') {
      const beakMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.38 }));
      const beak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.09, 0.18, 6)), beakMat);
      beak.rotation.x = Math.PI * 0.5;
      beak.position.set(0, -0.02, 0.54);
      bodyGroup.add(beak);
      const wingMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: baseColor.clone().multiplyScalar(0.84),
          roughness: 0.62,
        })
      );
      const wGeo = trackGeo(new THREE.SphereGeometry(0.24, 12, 10));
      const wL = new THREE.Mesh(wGeo, wingMat);
      wL.scale.set(0.55, 1.05, 0.72);
      wL.position.set(-0.5, -0.02, -0.04);
      wL.rotation.z = 0.25;
      const wR = wL.clone();
      wR.position.x = 0.5;
      wR.rotation.z = -0.25;
      bodyGroup.add(wL, wR);
    }
  }

  // Face coordinates
  const faceZ = char.species === 'rock' ? 0.51 : char.species === 'cloud' ? 0.46 : 0.49;
  const eyeY = char.species === 'frog' ? 0.43 : 0.08;
  const eyeX = char.species === 'frog' ? 0.26 : 0.18;

  // Glossy eyes & mood expressions
  const eyeGeo = trackGeo(new THREE.SphereGeometry(char.mood === 'shocked' ? 0.072 : 0.06, 12, 10));
  const specGeo = trackGeo(new THREE.SphereGeometry(0.022, 8, 8));

  if (char.mood === 'heart' || char.mood === 'sleepy') {
    const arcGeo = trackGeo(new THREE.TorusGeometry(0.065, 0.018, 8, 12, Math.PI));
    const lArc = new THREE.Mesh(arcGeo, inkMat);
    lArc.position.set(-eyeX, eyeY - (char.mood === 'sleepy' ? 0.01 : 0.02), faceZ);
    lArc.rotation.z = char.mood === 'sleepy' ? Math.PI : 0;
    const rArc = lArc.clone();
    rArc.position.x = eyeX;
    bodyGroup.add(lArc, rArc);
  } else if (char.mood === 'dizzy') {
    const barGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.026, 0.03));
    [-eyeX, eyeX].forEach((ex) => {
      const a = new THREE.Mesh(barGeo, inkMat);
      a.position.set(ex, eyeY, faceZ);
      a.rotation.z = Math.PI / 4;
      const b = a.clone();
      b.rotation.z = -Math.PI / 4;
      bodyGroup.add(a, b);
    });
  } else if (char.mood === 'shocked') {
    const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 }));
    const wGeo = trackGeo(new THREE.SphereGeometry(0.088, 12, 10));
    [-eyeX, eyeX].forEach((ex) => {
      const sclera = new THREE.Mesh(wGeo, whiteMat);
      sclera.position.set(ex, eyeY, faceZ - 0.02);
      const pupil = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 10, 8)), inkMat);
      pupil.position.set(ex, eyeY, faceZ + 0.045);
      bodyGroup.add(sclera, pupil);
    });
  } else {
    [-eyeX, eyeX].forEach((ex) => {
      const e = new THREE.Mesh(eyeGeo, inkMat);
      e.position.set(ex, eyeY, faceZ);
      const sp = new THREE.Mesh(specGeo, highlightMat);
      sp.position.set(ex + 0.022, eyeY + 0.024, faceZ + 0.048);
      bodyGroup.add(e, sp);
    });
    if (char.mood === 'smug') {
      const browGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.024, 0.03));
      const bL = new THREE.Mesh(browGeo, inkMat);
      bL.position.set(-eyeX, eyeY + 0.09, faceZ + 0.02);
      bL.rotation.z = -0.26;
      const bR = bL.clone();
      bR.position.x = eyeX;
      bR.rotation.z = 0.26;
      bodyGroup.add(bL, bR);
    }
  }

  // Cheeks
  const cheekGeo = trackGeo(new THREE.SphereGeometry(0.085, 10, 8));
  const cL = new THREE.Mesh(cheekGeo, blushMat);
  cL.scale.set(1.2, 0.65, 0.35);
  cL.position.set(-0.3, -0.05, faceZ - 0.06);
  const cR = cL.clone();
  cR.position.x = 0.3;
  bodyGroup.add(cL, cR);

  // Mouth
  if (char.mood === 'shocked') {
    const oMouth = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.072, 10, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#e65588', roughness: 0.45 }))
    );
    oMouth.scale.set(0.85, 1.15, 0.55);
    oMouth.position.set(0, -0.1, faceZ + 0.01);
    bodyGroup.add(oMouth);
  } else {
    const smile = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.068, 0.016, 8, 12, Math.PI)), inkMat);
    smile.rotation.z = char.mood === 'confused' ? Math.PI * 0.85 : Math.PI;
    smile.position.set(0, -0.05, faceZ + 0.015);
    bodyGroup.add(smile);
  }

  // Floating 3D mood ornament (heart/question/z)
  if (char.mood === 'heart') {
    const heartMat = trackMat(
      new THREE.MeshPhysicalMaterial({ color: '#ff4f8b', roughness: 0.22, clearcoat: 0.8, emissive: '#ff4f8b', emissiveIntensity: 0.28 })
    );
    const h = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 1)), heartMat);
    h.position.set(0.38, 0.72, 0.1);
    h.scale.set(1.05, 1.0, 0.6);
    bodyGroup.add(h);
  } else if (char.mood === 'confused') {
    const qMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ff6b6b', emissive: '#ff6b6b', emissiveIntensity: 0.25, roughness: 0.3 }));
    const qOrb = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.08, 0.025, 8, 14, Math.PI * 1.4)), qMat);
    qOrb.position.set(0.42, 0.76, 0.08);
    qOrb.rotation.z = -0.35;
    bodyGroup.add(qOrb);
  }

  // Sculpted 3D hats
  const hatY = 0.45;
  switch (char.hat) {
    case 'chef': {
      const white = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78 }));
      const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.3, 0.18, 20)), white);
      band.position.y = hatY + 0.06;
      const puff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.31, 18, 14)), white);
      puff.scale.set(1.08, 0.68, 1.05);
      puff.position.y = hatY + 0.22;
      puff.castShadow = true;
      bodyGroup.add(band, puff);
      break;
    }
    case 'captain': {
      const navy = trackMat(new THREE.MeshStandardMaterial({ color: '#1f3a60', roughness: 0.62 }));
      const gold = trackMat(new THREE.MeshStandardMaterial({ color: '#f6c945', metalness: 0.72, roughness: 0.28 }));
      const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.31, 0.27, 0.16, 20)), navy);
      crown.position.y = hatY + 0.08;
      const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.29, 0.29, 0.06, 20)), gold);
      band.position.y = hatY + 0.02;
      const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 20, 1, false, -Math.PI * 0.45, Math.PI * 0.9)), navy);
      brim.position.set(0, hatY - 0.01, 0.09);
      bodyGroup.add(crown, band, brim);
      break;
    }
    case 'crown': {
      const gold = trackMat(new THREE.MeshStandardMaterial({ color: '#ffd23f', metalness: 0.85, roughness: 0.22 }));
      const ruby = trackMat(new THREE.MeshPhysicalMaterial({ color: '#f43f5e', roughness: 0.12, metalness: 0.2, clearcoat: 1 }));
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.12, 16)), gold);
      base.position.y = hatY + 0.06;
      bodyGroup.add(base);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const tip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.06, 0.16, 5)), gold);
        tip.position.set(Math.sin(a) * 0.19, hatY + 0.18, Math.cos(a) * 0.19);
        bodyGroup.add(tip);
      }
      const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.055, 0)), ruby);
      gem.position.set(0, hatY + 0.08, 0.24);
      bodyGroup.add(gem);
      break;
    }
    case 'mushroom': {
      const capMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#a855f7', roughness: 0.42, clearcoat: 0.4 }));
      const dotMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fff6ff', roughness: 0.5 }));
      const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.46, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54)), capMat);
      cap.position.y = hatY - 0.04;
      cap.castShadow = true;
      bodyGroup.add(cap);
      [[0.18, 0.26, 0.2], [-0.2, 0.24, 0.18], [0, 0.36, -0.1]].forEach(([dx, dy, dz]) => {
        const d = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 10, 8)), dotMat);
        d.position.set(dx, hatY + dy, dz);
        bodyGroup.add(d);
      });
      break;
    }
    case 'seashell': {
      const shMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#ff9ebb', roughness: 0.32, iridescence: 0.65 }));
      const shell = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.32, 7)), shMat);
      shell.position.set(0.06, hatY + 0.13, 0.05);
      shell.rotation.z = -0.25;
      bodyGroup.add(shell);
      break;
    }
    case 'moon': {
      const moonMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffd966', metalness: 0.72, roughness: 0.25, emissive: '#ffbe3d', emissiveIntensity: 0.25 }));
      const crescent = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.048, 10, 18, Math.PI * 1.4)), moonMat);
      crescent.position.set(0, hatY + 0.2, 0.02);
      crescent.rotation.z = 0.8;
      bodyGroup.add(crescent);
      break;
    }
    case 'leaf': {
      const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.55 }));
      const leaf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), leafMat);
      leaf.scale.set(1.25, 0.28, 0.68);
      leaf.position.set(0.08, hatY + 0.08, 0.04);
      leaf.rotation.z = -0.35;
      bodyGroup.add(leaf);
      break;
    }
    case 'bow': {
      const bowMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#ff5d9e', roughness: 0.38, clearcoat: 0.4 }));
      const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 10, 8)), bowMat);
      knot.position.set(0, hatY + 0.06, 0.08);
      const lobeL = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.12, 0.22, 8)), bowMat);
      lobeL.rotation.z = -Math.PI * 0.5;
      lobeL.position.set(-0.15, hatY + 0.08, 0.08);
      const lobeR = lobeL.clone();
      lobeR.rotation.z = Math.PI * 0.5;
      lobeR.position.x = 0.15;
      bodyGroup.add(knot, lobeL, lobeR);
      break;
    }
    default:
      break;
  }

  // Face direction slightly toward center / viewer
  root.rotation.y = (char.facing ?? 1) === -1 ? -0.34 : 0.34;
  return { root, phaseOffset: (char.x + char.y) * 0.07, baseY: 0 };
}

function build3DMuffin(
  scale: number,
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] }
): THREE.Group {
  const g = new THREE.Group();
  const cupMat = new THREE.MeshStandardMaterial({ color: '#d48d52', roughness: 0.78 });
  const topMat = new THREE.MeshPhysicalMaterial({ color: '#ff9ec2', roughness: 0.36, clearcoat: 0.55 });
  const cherryMat = new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.16, clearcoat: 1.0 });
  const g1 = new THREE.CylinderGeometry(0.24, 0.17, 0.22, 16);
  const g2 = new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const g3 = new THREE.SphereGeometry(0.065, 10, 8);
  disposables.geos.push(g1, g2, g3);
  disposables.mats.push(cupMat, topMat, cherryMat);
  const cup = new THREE.Mesh(g1, cupMat);
  cup.position.y = 0.11;
  cup.castShadow = true;
  const top = new THREE.Mesh(g2, topMat);
  top.position.y = 0.2;
  top.castShadow = true;
  const cherry = new THREE.Mesh(g3, cherryMat);
  cherry.position.y = 0.48;
  g.add(cup, top, cherry);
  g.scale.setScalar(scale);
  return g;
}

function build3DProp(
  prop: ComicPanel['prop'],
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] },
  animatedRefs: { obj: THREE.Object3D; kind: 'float' | 'spin' | 'bob'; baseY: number; phase: number }[]
): THREE.Group {
  const wrap = new THREE.Group();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.mats.push(m);
    return m;
  };

  switch (prop) {
    case 'muffin': {
      const m = build3DMuffin(1.1, disposables);
      m.position.set(1.25, 0, 0.4);
      const disc = createContactShadowDisc(0.32, 0.35);
      disc.position.set(1.25, 0.016, 0.4);
      trackGeo(disc.geometry);
      trackMat(disc.material as THREE.Material);
      wrap.add(disc, m);
      break;
    }
    case 'muffins_flying': {
      [[-1.35, 1.55, 0.25], [0.05, 1.95, -0.15], [1.4, 1.48, 0.3]].forEach(([x, y, z], i) => {
        const m = build3DMuffin(0.86, disposables);
        m.position.set(x, y, z);
        m.rotation.z = (i - 1) * 0.22;
        wrap.add(m);
        animatedRefs.push({ obj: m, kind: 'float', baseY: y, phase: i * 1.4 });
      });
      break;
    }
    case 'boat': {
      const boat = new THREE.Group();
      const woodMat = trackMat(new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.72 }));
      const sailMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.8, side: THREE.DoubleSide }));
      const hull = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.85, 0.6, 0.34, 16)), woodMat);
      hull.scale.set(1.25, 1, 0.62);
      hull.position.y = 0.17;
      hull.castShadow = true;
      const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 1.15, 10)), woodMat);
      mast.position.y = 0.72;
      const sail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.55, 0.92, 3)), sailMat);
      sail.position.set(0.24, 0.82, 0);
      sail.rotation.y = Math.PI * 0.5;
      sail.scale.set(0.22, 1, 1);
      boat.add(hull, mast, sail);
      boat.position.set(0.1, 0.02, -0.55);
      wrap.add(boat);
      animatedRefs.push({ obj: boat, kind: 'bob', baseY: 0.02, phase: 0.3 });
      break;
    }
    case 'teacup': {
      const cupMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#fffdf8', roughness: 0.18, clearcoat: 0.95 }));
      const teaMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#c084fc', roughness: 0.1, metalness: 0.05 }));
      const saucer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.32, 0.06, 20)), cupMat);
      saucer.position.y = 0.03;
      const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.2, 0.3, 20)), cupMat);
      cup.position.y = 0.2;
      const tea = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.23, 18)), teaMat);
      tea.rotation.x = -Math.PI / 2;
      tea.position.y = 0.34;
      const handle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.03, 8, 14)), cupMat);
      handle.position.set(0.25, 0.2, 0);
      const tc = new THREE.Group();
      tc.add(saucer, cup, tea, handle);
      tc.position.set(0, 0, 0.58);
      wrap.add(tc);
      break;
    }
    case 'ice': {
      const iceMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#b5f2ff',
          roughness: 0.12,
          metalness: 0.06,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.86,
        })
      );
      const sheet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.55, 1.6, 0.09, 24)), iceMat);
      sheet.position.set(0, 0.03, 0.2);
      sheet.receiveShadow = true;
      wrap.add(sheet);
      break;
    }
    case 'gem': {
      const gemMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#ffd23f',
          emissive: '#f59e0b',
          emissiveIntensity: 0.35,
          roughness: 0.1,
          metalness: 0.72,
          clearcoat: 1.0,
        })
      );
      const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.32, 0)), gemMat);
      gem.position.set(0, 1.55, 0.2);
      gem.castShadow = true;
      wrap.add(gem);
      animatedRefs.push({ obj: gem, kind: 'spin', baseY: 1.55, phase: 0 });
      break;
    }
    case 'lantern': {
      const postMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4c385c', roughness: 0.45, metalness: 0.55 }));
      const glowMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ffe580',
          emissive: '#ffbb33',
          emissiveIntensity: 0.85,
          roughness: 0.22,
        })
      );
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 1.4, 10)), postMat);
      post.position.set(1.38, 0.7, -0.1);
      const cage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.42, 0.34)), glowMat);
      cage.position.set(1.38, 1.48, -0.1);
      const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.22, 4)), postMat);
      cap.position.set(1.38, 1.78, -0.1);
      cap.rotation.y = Math.PI / 4;
      wrap.add(post, cage, cap);
      break;
    }
    case 'kite': {
      const kiteMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#ff6ba6', roughness: 0.35, clearcoat: 0.35 }));
      const k = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.38, 0)), kiteMat);
      k.scale.set(0.85, 1.25, 0.16);
      k.position.set(0.95, 1.85, -0.2);
      k.rotation.z = -0.35;
      wrap.add(k);
      animatedRefs.push({ obj: k, kind: 'float', baseY: 1.85, phase: 0.6 });
      break;
    }
    case 'note': {
      const noteMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#ff6fa8', emissive: '#ff4d94', emissiveIntensity: 0.3, roughness: 0.3 })
      );
      [[-1.2, 1.65, 0.1], [1.15, 1.9, -0.1]].forEach(([x, y, z], i) => {
        const g = new THREE.Group();
        const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 12, 10)), noteMat);
        head.scale.set(1.2, 0.85, 0.7);
        const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.48, 8)), noteMat);
        stem.position.set(0.12, 0.24, 0);
        const flag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.08, 0.05)), noteMat);
        flag.position.set(0.22, 0.42, 0);
        g.add(head, stem, flag);
        g.position.set(x, y, z);
        wrap.add(g);
        animatedRefs.push({ obj: g, kind: 'float', baseY: y, phase: i * 1.9 });
      });
      break;
    }
    case 'snow': {
      const flkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#cceeff', emissiveIntensity: 0.35, roughness: 0.3 }));
      for (let i = 0; i < 12; i++) {
        const flk = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.065 + (i % 3) * 0.02, 0)), flkMat);
        flk.position.set(Math.sin(i * 1.9) * 1.65, 1.0 + (i % 4) * 0.38, Math.cos(i * 2.1) * 0.9);
        wrap.add(flk);
        animatedRefs.push({ obj: flk, kind: 'float', baseY: flk.position.y, phase: i * 0.7 });
      }
      break;
    }
    case 'honey': {
      const potMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#f59e0b', roughness: 0.16, clearcoat: 0.9, metalness: 0.08 }));
      const lidMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fff4dc', roughness: 0.75 }));
      const pot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 16, 14)), potMat);
      pot.scale.set(1.0, 0.88, 1.0);
      pot.position.set(0, 0.28, 0.55);
      const lid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.12, 16)), lidMat);
      lid.position.set(0, 0.54, 0.55);
      wrap.add(pot, lid);
      break;
    }
    default:
      break;
  }

  return wrap;
}

const BIOME_PALETTES: Record<
  ComicPanel['bg'],
  { skyTop: string; skyMid: string; skyBot: string; ground: string; rim: string; stars?: boolean; accent: string }
> = {
  meadow: { skyTop: '#5fc4ff', skyMid: '#a9e6ff', skyBot: '#e8faff', ground: '#7bd66b', rim: '#5aa84f', accent: '#ff9ec2' },
  shore: { skyTop: '#56c4ff', skyMid: '#bceeff', skyBot: '#fff0d4', ground: '#f2d399', rim: '#c7a466', accent: '#3bc2e8' },
  sea: { skyTop: '#0d3f75', skyMid: '#1867a3', skyBot: '#2998c9', ground: '#2a8ab5', rim: '#1d658c', accent: '#ff7fa3' },
  sky: { skyTop: '#57a8f2', skyMid: '#9cd4ff', skyBot: '#eef8ff', ground: '#f8fcff', rim: '#cbe2f5', accent: '#ffd23f' },
  glowdeep: { skyTop: '#120d26', skyMid: '#241a4a', skyBot: '#392869', ground: '#2c1e52', rim: '#1f153b', stars: true, accent: '#3ef0c7' },
  moonroad: { skyTop: '#151030', skyMid: '#2b2059', skyBot: '#4c3880', ground: '#3e2d6b', rim: '#2a1d4f', stars: true, accent: '#ffd23f' },
  bakery: { skyTop: '#ffe3c4', skyMid: '#fff0db', skyBot: '#fff8ec', ground: '#c99768', rim: '#8f623d', accent: '#ff8db8' },
  teahouse: { skyTop: '#241b36', skyMid: '#3f2e59', skyBot: '#614878', ground: '#7d5740', rim: '#523626', stars: true, accent: '#ffd23f' },
};

/** Build a complete composite 3D miniature diorama for any ComicPanel */
export function buildComicPanelDiorama(panel: ComicPanel, options?: { includeSfx?: boolean }): AnimatedDioramaHandle {
  const disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[]; texs: THREE.Texture[] } = {
    geos: [],
    mats: [],
    texs: [],
  };
  const animatedRefs: { obj: THREE.Object3D; kind: 'float' | 'spin' | 'bob'; baseY: number; phase: number }[] = [];
  const group = new THREE.Group();
  const pal = BIOME_PALETTES[panel.bg];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.mats.push(m);
    return m;
  };

  // Sky backdrop cyclorama curved shell
  const skyTex = createGradientSkyTexture(pal.skyTop, pal.skyMid, pal.skyBot, pal.stars);
  disposables.texs.push(skyTex);
  const backdrop = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 4.6, 32, 1, true, Math.PI * 0.56, Math.PI * 0.88)),
    trackMat(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }))
  );
  backdrop.position.set(0, 1.55, 0.35);
  group.add(backdrop);

  // Carved walnut-brass museum pedestal ring beneath the diorama
  const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: pal.rim, roughness: 0.72, metalness: 0.08 }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 0.82, roughness: 0.28 }));
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.ground,
      map: panel.bg === 'bakery' ? getWoodTexture() : undefined,
      roughness: panel.bg === 'sea' ? 0.52 : 0.82,
      metalness: 0.04,
    })
  );

  const stageTop = createRoundedDioramaBase(2.6, 1.9, 0.28, groundMat);
  disposables.geos.push(stageTop.geometry);
  stageTop.position.y = -0.14;
  group.add(stageTop);

  const trimRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.66, 0.055, 10, 48)), brassMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.scale.set(1, 1.9 / 2.6, 1);
  trimRing.position.y = -0.26;
  group.add(trimRing);

  const basePlinth = createRoundedDioramaBase(2.74, 2.02, 0.24, rimMat);
  disposables.geos.push(basePlinth.geometry);
  basePlinth.position.y = -0.4;
  group.add(basePlinth);

  // Biome-specific 3D diorama background architecture & set dressing
  if (panel.bg === 'meadow') {
    const hillMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5fbf5a', roughness: 0.88 }));
    const hill = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.4, 20, 14)), hillMat);
    hill.scale.set(1.6, 0.52, 0.7);
    hill.position.set(-0.9, 0.02, -1.25);
    group.add(hill);
    const bushMat = trackMat(new THREE.MeshStandardMaterial({ color: '#45a852', roughness: 0.86 }));
    [[1.65, 0.24, -1.05, 0.36], [1.95, 0.18, -0.78, 0.25], [-1.75, 0.22, -0.82, 0.32]].forEach(([bx, by, bz, r]) => {
      const b = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(r, 12, 10)), bushMat);
      b.position.set(bx, by, bz);
      b.castShadow = true;
      group.add(b);
    });
    const flwMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ff9ebb', roughness: 0.5 }));
    const flwY = trackMat(new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.45 }));
    [[-1.6, 0.5], [1.7, 0.55], [0.2, -1.1]].forEach(([fx, fz]) => {
      const pet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.06, 6)), flwMat);
      pet.position.set(fx, 0.04, fz);
      const mid = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), flwY);
      mid.position.set(fx, 0.08, fz);
      group.add(pet, mid);
    });
  } else if (panel.bg === 'shore') {
    const seaMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#2bb8e6', roughness: 0.12, metalness: 0.05, clearcoat: 1, transparent: true, opacity: 0.86 }));
    const water = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 0.08, 1.3)), seaMat);
    water.position.set(0, 0.03, -1.15);
    group.add(water);
    // Cute starfish
    const starMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ff7a6b', roughness: 0.6 }));
    const sf = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.08, 5)), starMat);
    sf.position.set(1.6, 0.04, 0.65);
    group.add(sf);
  } else if (panel.bg === 'sea') {
    const coralMatA = trackMat(new THREE.MeshStandardMaterial({ color: '#ff7a9d', roughness: 0.65 }));
    const coralMatB = trackMat(new THREE.MeshStandardMaterial({ color: '#fb923c', roughness: 0.65 }));
    [[-1.65, -0.8, coralMatA], [1.65, -0.75, coralMatB], [-0.4, -1.2, coralMatA]].forEach(([cx, cz, m], idx) => {
      const c = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.16, 0.72 + idx * 0.15, 8)), m as THREE.Material);
      c.position.set(cx as number, 0.35, cz as number);
      c.rotation.z = idx === 0 ? 0.18 : -0.15;
      group.add(c);
    });
    const bubMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#dff8ff', roughness: 0.06, transparent: true, opacity: 0.56, clearcoat: 1 }));
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075 + (i % 3) * 0.03, 12, 10)), bubMat);
      b.position.set(Math.sin(i * 1.4) * 1.6, 0.6 + i * 0.25, -0.4 + Math.cos(i) * 0.6);
      group.add(b);
      animatedRefs.push({ obj: b, kind: 'float', baseY: b.position.y, phase: i * 1.1 });
    }
  } else if (panel.bg === 'sky') {
    const cldMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }));
    [[-1.55, 1.45, -1.0], [1.65, 1.75, -1.1]].forEach(([cx, cy, cz], i) => {
      const cg = new THREE.Group();
      [[0, 0, 0, 0.36], [-0.32, -0.08, 0, 0.26], [0.32, -0.08, 0, 0.27]].forEach(([px, py, pz, pr]) => {
        const s = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(pr, 14, 10)), cldMat);
        s.position.set(px, py, pz);
        cg.add(s);
      });
      cg.position.set(cx, cy, cz);
      group.add(cg);
      animatedRefs.push({ obj: cg, kind: 'float', baseY: cy, phase: i * 1.8 });
    });
    // Sun disc
    const sun = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.36, 18, 16)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#ffe57f' }))
    );
    sun.position.set(1.5, 2.25, -1.6);
    group.add(sun);
  } else if (panel.bg === 'glowdeep') {
    const glowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3ef0c7', emissive: '#22c7a4', emissiveIntensity: 0.85, roughness: 0.3 }));
    const stemMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d9d4ff', roughness: 0.72 }));
    [[-1.55, -0.82, 0.95], [1.58, -0.78, 0.75]].forEach(([mx, mz, sc]) => {
      const st = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11 * sc, 0.16 * sc, 0.65 * sc, 10)), stemMat);
      st.position.set(mx, 0.3 * sc, mz);
      const cp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.46 * sc, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), glowMat);
      cp.position.set(mx, 0.55 * sc, mz);
      group.add(st, cp);
    });
    const cryMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#b48cff', emissive: '#8b5cf6', emissiveIntensity: 0.55, roughness: 0.12, clearcoat: 1 }));
    const cry = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.72, 6)), cryMat);
    cry.position.set(-0.2, 0.34, -1.25);
    group.add(cry);
  } else if (panel.bg === 'moonroad') {
    const moon = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.46, 20, 16)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#fff3a8' }))
    );
    moon.position.set(1.45, 2.25, -1.55);
    group.add(moon);
    const tileMat = trackMat(new THREE.MeshStandardMaterial({ color: '#715ca8', roughness: 0.45, metalness: 0.18 }));
    for (let i = -2; i <= 2; i++) {
      const step = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 8)), tileMat);
      step.position.set(i * 0.72, 0.02, -0.95);
      group.add(step);
    }
  } else if (panel.bg === 'bakery') {
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fff3e0', roughness: 0.85 }));
    const checkMat = trackMat(new THREE.MeshStandardMaterial({ map: getCheckerTexture(), roughness: 0.65 }));
    const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.58, 0.55)), checkMat);
    counter.position.set(0, 0.29, -1.15);
    counter.castShadow = true;
    counter.receiveShadow = true;
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.75, 0.09, 0.66)), trackMat(new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.52 })));
    top.position.set(0, 0.62, -1.15);
    const backArch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.9, 1.5, 0.12)), wallMat);
    backArch.position.set(0, 0.95, -1.58);
    group.add(counter, top, backArch);
  } else if (panel.bg === 'teahouse') {
    const screenMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffe5ad', emissive: '#ffbc54', emissiveIntensity: 0.48, roughness: 0.7 }));
    const frameMat = trackMat(new THREE.MeshStandardMaterial({ color: '#452b1e', roughness: 0.65 }));
    const screen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1, 1.65, 0.08)), screenMat);
    screen.position.set(0, 0.88, -1.38);
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 1.78, 0.06)), frameMat);
    frame.position.set(0, 0.88, -1.43);
    group.add(frame, screen);
  }

  // Place characters mapped cleanly from 0..100 comic coordinates to 3D stage space
  const charHandles: { root: THREE.Group; phaseOffset: number; baseY: number }[] = [];
  panel.characters.forEach((ch, idx) => {
    const chHandle = build3DMochiCharacter(ch, disposables);
    const sx = THREE.MathUtils.clamp(((ch.x - 50) / 50) * 1.95, -1.58, 1.58);
    const sz = THREE.MathUtils.clamp(((ch.y - 64) / 28) * 0.65 + (idx % 2 === 0 ? 0.15 : -0.1), -0.55, 0.72);
    chHandle.root.position.set(sx, 0, sz);
    group.add(chHandle.root);
    charHandles.push(chHandle);
  });

  // Build 3D prop
  if (panel.prop) {
    const propGroup = build3DProp(panel.prop, disposables, animatedRefs);
    group.add(propGroup);
  }

  // Floating crisp 3D comic SFX starburst plaque
  if (options?.includeSfx !== false && panel.sfx) {
    const sfxTex = createSfxTexture(panel.sfx);
    disposables.texs.push(sfxTex);
    const sfxPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.55, 0.96)),
      trackMat(new THREE.MeshBasicMaterial({ map: sfxTex, transparent: true, side: THREE.DoubleSide }))
    );
    sfxPlane.position.set(1.28, 1.88, 0.55);
    sfxPlane.rotation.z = -0.14;
    group.add(sfxPlane);
    animatedRefs.push({ obj: sfxPlane, kind: 'float', baseY: 1.88, phase: 2.2 });
  }

  const update = (elapsedSec: number) => {
    for (let i = 0; i < charHandles.length; i++) {
      const h = charHandles[i];
      h.root.position.y = h.baseY + Math.sin(elapsedSec * 2.4 + h.phaseOffset) * 0.035;
    }
    for (let i = 0; i < animatedRefs.length; i++) {
      const a = animatedRefs[i];
      if (a.kind === 'float') {
        a.obj.position.y = a.baseY + Math.sin(elapsedSec * 2.1 + a.phase) * 0.09;
      } else if (a.kind === 'bob') {
        a.obj.position.y = a.baseY + Math.sin(elapsedSec * 1.8 + a.phase) * 0.05;
        a.obj.rotation.z = Math.sin(elapsedSec * 1.4 + a.phase) * 0.04;
      } else if (a.kind === 'spin') {
        a.obj.rotation.y = elapsedSec * 1.2 + a.phase;
        a.obj.position.y = a.baseY + Math.sin(elapsedSec * 2.0 + a.phase) * 0.07;
      }
    }
  };

  const dispose = () => {
    for (const g of disposables.geos) g.dispose();
    for (const m of disposables.mats) m.dispose();
    for (const t of disposables.texs) t.dispose();
  };

  return { group, update, dispose };
}

/** Build a studio 3-point lighting rig tailored for diorama warmth/depth */
export function addGazetteStudioLights(scene: THREE.Scene, darkMood = false): void {
  const hemi = new THREE.HemisphereLight(darkMood ? '#c5d4ff' : '#fff8ec', darkMood ? '#35244f' : '#94a6be', darkMood ? 0.92 : 1.05);
  scene.add(hemi);

  const key = new THREE.DirectionalLight('#fff2db', darkMood ? 1.55 : 1.85);
  key.position.set(4.5, 6.2, 5.2);
  if (!isSoftwareGl) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 16;
    const d = 4.2;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
  }
  scene.add(key);

  const rim = new THREE.DirectionalLight(darkMood ? '#72f0dc' : '#b7e0ff', 0.95);
  rim.position.set(-4.5, 3.8, -4.0);
  scene.add(rim);
}

/** Render a crisp 3D snapshot dataURL for a ComicPanel (cached per comic + panel) */
export function renderComicPanelSnapshot(comic: GazetteComic, panel: ComicPanel, width = 440, height = 330): string | null {
  const key = `${comic.id}:${panel.id}:${width}x${height}`;
  const cached = panelCache.get(key);
  if (cached) return cached;

  const shared = getSharedRenderer();
  if (!shared) return null;

  const { renderer, envMap } = shared;
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  scene.environment = envMap;

  const darkMood = panel.bg === 'glowdeep' || panel.bg === 'moonroad' || panel.bg === 'teahouse';
  addGazetteStudioLights(scene, darkMood);

  const diorama = buildComicPanelDiorama(panel, { includeSfx: true });
  diorama.update(0.4);
  scene.add(diorama.group);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
  camera.position.set(0.28, 2.02, 5.65);
  camera.lookAt(0, 0.72, 0);

  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, camera);

  let dataUrl: string | null = null;
  try {
    dataUrl = renderer.domElement.toDataURL('image/png');
  } catch {
    dataUrl = null;
  }

  diorama.dispose();
  if (dataUrl) panelCache.set(key, dataUrl);
  return dataUrl;
}

/** Build a sculpted 3D desk emblem (Weather Globe, Astrolabe, Golden Coin, or Pressed Broadsheet) */
export function buildGazetteEmblem(kind: GazetteEmblemKind): AnimatedDioramaHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const group = new THREE.Group();

  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f4c552', metalness: 0.85, roughness: 0.2 }));
  const bronzeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#9c6c31', metalness: 0.75, roughness: 0.34 }));

  if (kind === 'weather_sun' || kind === 'weather_cloud' || kind === 'weather_rain' || kind === 'weather_snow') {
    const cloudMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f8fbff', roughness: 0.88 }));
    const cld = new THREE.Group();
    [[0, 0, 0, 0.36], [-0.3, -0.06, 0.02, 0.27], [0.3, -0.06, -0.02, 0.27], [0.1, 0.16, 0, 0.22]].forEach(([x, y, z, r]) => {
      const m = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(r, 16, 12)), cloudMat);
      m.position.set(x, y, z);
      cld.add(m);
    });
    cld.position.y = 0.08;
    group.add(cld);

    if (kind === 'weather_sun') {
      const sunMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffaa00', emissiveIntensity: 0.5, roughness: 0.28 }));
      const sun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 18, 14)), sunMat);
      sun.position.set(0.28, 0.34, -0.22);
      group.add(sun);
    } else if (kind === 'weather_rain') {
      const dropMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#38bdf8', roughness: 0.1, clearcoat: 1 }));
      [-0.22, 0, 0.22].forEach((dx, i) => {
        const drop = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.065, 0.22, 8)), dropMat);
        drop.position.set(dx, -0.35 - (i % 2) * 0.08, 0.08);
        group.add(drop);
      });
    } else if (kind === 'weather_snow') {
      const iceMat = trackMat(new THREE.MeshStandardMaterial({ color: '#dff8ff', emissive: '#7dd3fc', emissiveIntensity: 0.45, roughness: 0.2 }));
      [-0.24, 0.02, 0.26].forEach((dx, i) => {
        const flk = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.08, 0)), iceMat);
        flk.position.set(dx, -0.34 - (i % 2) * 0.09, 0.08);
        group.add(flk);
      });
    }
  } else if (kind === 'astrolabe') {
    const r1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.56, 0.04, 12, 32)), goldMat);
    const r2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.42, 0.032, 12, 28)), bronzeMat);
    r2.rotation.x = Math.PI * 0.32;
    r2.rotation.y = Math.PI * 0.22;
    const moonMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e9d5ff', emissive: '#c084fc', emissiveIntensity: 0.42, roughness: 0.25 }));
    const moon = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.2, 0.055, 10, 20, Math.PI * 1.45)), moonMat);
    moon.rotation.z = 0.7;
    const star = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 0)), goldMat);
    star.position.set(0.16, 0.14, 0);
    group.add(r1, r2, moon, star);
  } else if (kind === 'riddle_coin') {
    const coin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 28)), goldMat);
    coin.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.44, 0.04, 10, 28)), bronzeMat);
    rim.position.z = 0.06;
    const gem = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.18, 0)),
      trackMat(new THREE.MeshPhysicalMaterial({ color: '#ff5d9e', roughness: 0.12, clearcoat: 1, emissive: '#f43f5e', emissiveIntensity: 0.22 }))
    );
    gem.position.z = 0.09;
    gem.scale.set(0.95, 1.15, 0.45);
    group.add(coin, rim, gem);
  } else {
    // 3D Rolled Broadsheet + Gold Seal Press Emblem
    const paperTex = getPaperGrainTexture();
    const paperMat = trackMat(new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.78 }));
    const scroll = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.96, 20)), paperMat);
    scroll.rotation.z = Math.PI * 0.42;
    scroll.rotation.y = 0.25;
    const ribbon = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.195, 0.035, 8, 22)), trackMat(new THREE.MeshStandardMaterial({ color: '#d9487d', roughness: 0.42 })));
    ribbon.rotation.z = Math.PI * 0.42;
    ribbon.rotation.y = Math.PI * 0.5 + 0.25;
    const seal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16)), goldMat);
    seal.position.set(0, 0.04, 0.2);
    seal.rotation.x = Math.PI / 2;
    group.add(scroll, ribbon, seal);
  }

  return {
    group,
    update: (t: number) => {
      group.rotation.y = Math.sin(t * 0.9) * 0.35 + t * 0.35;
      group.position.y = Math.sin(t * 1.8) * 0.05;
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

/** Render a crisp 3D snapshot dataURL for a Gazette Desk Emblem */
export function renderEmblemSnapshot(kind: GazetteEmblemKind, size = 160): string | null {
  const key = `${kind}:${size}`;
  const cached = emblemCache.get(key);
  if (cached) return cached;

  const shared = getSharedRenderer();
  if (!shared) return null;

  const { renderer, envMap } = shared;
  renderer.setSize(size, size, false);
  const scene = new THREE.Scene();
  scene.environment = envMap;
  addGazetteStudioLights(scene, kind === 'astrolabe');

  const emblem = buildGazetteEmblem(kind);
  emblem.group.rotation.set(0.18, -0.35, 0);
  scene.add(emblem.group);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0, 0.25, 2.35);
  camera.lookAt(0, 0, 0);

  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, camera);

  let dataUrl: string | null = null;
  try {
    dataUrl = renderer.domElement.toDataURL('image/png');
  } catch {
    dataUrl = null;
  }

  emblem.dispose();
  if (dataUrl) emblemCache.set(key, dataUrl);
  return dataUrl;
}
