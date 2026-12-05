/**
 * Mochi Meadows 2 — Shared Sculpted 3D Character, Hair & Garment Geometries
 * Built once at module initialization and shared across all Mochi rigs (zero per-rig geometry allocation).
 */

import * as THREE from 'three';

const HEAD_RADIUS = 0.405;

function sculptChibiHeadVertex(v: THREE.Vector3, radialOffset = 0): void {
  const r0 = v.length() || 1;
  const nx = v.x / r0;
  const ny = v.y / r0;
  const nz = v.z / r0;

  // Soft marshmallow chibi head: gentle plush lower cheeks, smooth round dome, clean chin
  const cheekZone = Math.exp(-Math.pow((ny + 0.18) / 0.44, 2));
  const crownSoft = ny > 0.34 ? 1 - (ny - 0.34) * 0.04 : 1;
  const chinSoft = ny < -0.58 ? 1 - (-ny - 0.58) * 0.14 : 1;
  const sideCheek = 1 + cheekZone * 0.068 * Math.abs(nx);
  const frontSoft = nz > 0.45 ? 1 - (nz - 0.45) * 0.032 : 1;

  v.x *= sideCheek * crownSoft * chinSoft;
  v.y *= ny < -0.46 ? 0.94 : 1.0;
  v.z *= frontSoft * (1 + cheekZone * 0.018 * Math.max(0, nz));

  if (radialOffset !== 0) {
    v.x += nx * radialOffset;
    v.y += ny * radialOffset;
    v.z += nz * radialOffset;
  }
}

function createSculptedChibiHeadGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(HEAD_RADIUS, 32, 24);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    sculptChibiHeadVertex(v, 0);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedFaceShellGeometry(): THREE.BufferGeometry {
  // Centered front patch (~79 deg wide x 79 deg tall) so eyes, blush & mouth map cleanly
  const g = new THREE.SphereGeometry(
    HEAD_RADIUS,
    28,
    20,
    Math.PI * 0.28,
    Math.PI * 0.44,
    Math.PI * 0.28,
    Math.PI * 0.44
  );
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    sculptChibiHeadVertex(v, 0.0028);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedHairCapGeometry(): THREE.BufferGeometry {
  // Volumetric crown hair cap with sculpted temple curve & clean forehead arch
  const g = new THREE.SphereGeometry(HEAD_RADIUS, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.47);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r0 = v.length() || 1;
    const nx = v.x / r0;
    const ny = v.y / r0;
    const nz = v.z / r0;

    // Gentle brow arch in front (+Z) and softer sideburn dip at temples (±X)
    if (ny < 0.34 && nz > 0.18) {
      const browArch = Math.exp(-Math.pow(nx / 0.52, 2)) * nz * 0.042;
      v.y += browArch;
    }

    const edgeT = THREE.MathUtils.clamp((0.9 - ny) / 0.78, 0, 1);
    const extraVol = 0.019 + Math.sin(edgeT * Math.PI) * 0.011;
    sculptChibiHeadVertex(v, extraVol);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedBackHairGeometry(): THREE.BufferGeometry {
  // Smooth back-of-head hair shell wrapping crown down to nape with rounded volume
  const g = new THREE.SphereGeometry(
    HEAD_RADIUS,
    24,
    14,
    Math.PI * 0.68,
    Math.PI * 1.64,
    Math.PI * 0.14,
    Math.PI * 0.68
  );
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    sculptChibiHeadVertex(v, 0.022);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function createSculptedTorsoGeometry(): THREE.BufferGeometry {
  // Compact pear-chibi torso with softly filled neck crown (bottom-to-top for outward LatheGeometry winding)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.22),
    new THREE.Vector2(0.185, -0.214),
    new THREE.Vector2(0.288, -0.15),
    new THREE.Vector2(0.316, -0.05),
    new THREE.Vector2(0.306, 0.05),
    new THREE.Vector2(0.27, 0.138),
    new THREE.Vector2(0.21, 0.198),
    new THREE.Vector2(0.148, 0.228),
    new THREE.Vector2(0.0, 0.242),
  ];
  const g = new THREE.LatheGeometry(pts, 26);
  g.computeVertexNormals();
  return g;
}

function createSculptedBellyGeometry(): THREE.BufferGeometry {
  // Plush contoured belly cushion curving smoothly over the front of the torso
  const g = new THREE.SphereGeometry(0.215, 22, 16);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const lowerPlump = y < 0 ? 1 + (-y / 0.215) * 0.1 : 1 - (y / 0.215) * 0.06;
    const backTuck = z < 0 ? z * 0.55 : z * 1.06;
    pos.setXYZ(i, x * lowerPlump, y, backTuck);
  }
  g.computeVertexNormals();
  return g;
}

function createStubbyLegGeometry(): THREE.BufferGeometry {
  // Short rounded chibi leg from hip down to ankle (bottom-to-top)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.095),
    new THREE.Vector2(0.068, -0.09),
    new THREE.Vector2(0.088, -0.03),
    new THREE.Vector2(0.098, 0.045),
    new THREE.Vector2(0.082, 0.09),
    new THREE.Vector2(0.0, 0.095),
  ];
  const g = new THREE.LatheGeometry(pts, 16);
  g.computeVertexNormals();
  return g;
}

function createShoulderArmGeometry(): THREE.BufferGeometry {
  // Pivot is at shoulder (y = 0); points go BOTTOM-TO-TOP with a soft wrist tuck & plush mitten paw
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.228),
    new THREE.Vector2(0.048, -0.223),
    new THREE.Vector2(0.079, -0.202),
    new THREE.Vector2(0.075, -0.184),
    new THREE.Vector2(0.07, -0.165),
    new THREE.Vector2(0.076, -0.12),
    new THREE.Vector2(0.076, -0.065),
    new THREE.Vector2(0.078, -0.022),
    new THREE.Vector2(0.06, 0.028),
    new THREE.Vector2(0.0, 0.04),
  ];
  const g = new THREE.LatheGeometry(pts, 16);
  g.computeVertexNormals();
  return g;
}

function createPuffSleeveGeometry(): THREE.BufferGeometry {
  // Points go BOTTOM-TO-TOP so LatheGeometry normals face OUTWARD!
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.105),
    new THREE.Vector2(0.078, -0.102),
    new THREE.Vector2(0.108, -0.074),
    new THREE.Vector2(0.116, -0.018),
    new THREE.Vector2(0.088, 0.038),
    new THREE.Vector2(0.0, 0.05),
  ];
  const g = new THREE.LatheGeometry(pts, 16);
  g.computeVertexNormals();
  return g;
}

function createChibiFootGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.114, 18, 14);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const toeWide = z > 0 ? 1 + z * 1.48 : 1 + z * 0.42;
    const archLift = z > 0.02 && y > 0 ? Math.sin(((z - 0.02) / 0.1) * Math.PI) * 0.008 : 0;
    const nextY = (y < -0.028 ? -0.028 + (y + 0.028) * 0.36 : y * 0.94) + archLift;
    pos.setXYZ(i, x * toeWide, nextY, z * 1.07);
  }
  g.computeVertexNormals();
  return g;
}

function createPlushEarConeGeometry(): THREE.BufferGeometry {
  // Soft rounded plush cat/fox ear (bottom-to-top for outward normals, gentle rounded apex)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.145),
    new THREE.Vector2(0.13, -0.14),
    new THREE.Vector2(0.136, -0.082),
    new THREE.Vector2(0.114, 0.0),
    new THREE.Vector2(0.08, 0.078),
    new THREE.Vector2(0.04, 0.136),
    new THREE.Vector2(0.014, 0.157),
    new THREE.Vector2(0.0, 0.162),
  ];
  const g = new THREE.LatheGeometry(pts, 18);
  g.computeVertexNormals();
  return g;
}

function createRoundedInnerEarGeometry(): THREE.BufferGeometry {
  // Smooth rounded plush inner ear cushion (replaces raw ConeGeometry)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.095),
    new THREE.Vector2(0.074, -0.09),
    new THREE.Vector2(0.078, -0.045),
    new THREE.Vector2(0.062, 0.012),
    new THREE.Vector2(0.036, 0.062),
    new THREE.Vector2(0.014, 0.092),
    new THREE.Vector2(0.0, 0.098),
  ];
  const g = new THREE.LatheGeometry(pts, 16);
  g.computeVertexNormals();
  return g;
}

function createRoundedRidgeGeometry(): THREE.BufferGeometry {
  // Soft curved dragon crest fin (replaces sharp raw ConeGeometry)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.062),
    new THREE.Vector2(0.048, -0.058),
    new THREE.Vector2(0.052, -0.025),
    new THREE.Vector2(0.038, 0.018),
    new THREE.Vector2(0.018, 0.054),
    new THREE.Vector2(0.0, 0.068),
  ];
  const g = new THREE.LatheGeometry(pts, 14);
  g.computeVertexNormals();
  return g;
}

function createRoundedBeakGeometry(width = 0.072, len = 0.13): THREE.BufferGeometry {
  // Smooth rounded teardrop beak pointing along +Y (bottom-to-top)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -len * 0.42),
    new THREE.Vector2(width * 0.92, -len * 0.36),
    new THREE.Vector2(width, -len * 0.14),
    new THREE.Vector2(width * 0.78, len * 0.14),
    new THREE.Vector2(width * 0.42, len * 0.36),
    new THREE.Vector2(width * 0.14, len * 0.48),
    new THREE.Vector2(0.0, len * 0.52),
  ];
  const g = new THREE.LatheGeometry(pts, 14);
  g.computeVertexNormals();
  return g;
}

function createFluffyCurlGeometry(): THREE.BufferGeometry {
  // Soft sculpted multi-lobe curl puff (replaces sterile billiard-ball spheres on curly hair)
  const g = new THREE.SphereGeometry(0.12, 18, 14);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length() || 1;
    const theta = Math.atan2(v.z, v.x);
    const phi = Math.acos(THREE.MathUtils.clamp(v.y / len, -1, 1));
    const ripple =
      1 +
      0.07 * Math.sin(theta * 3 + phi * 2) * Math.sin(phi) +
      0.04 * Math.cos(theta * 5 - phi * 3) * Math.sin(phi);
    v.multiplyScalar(ripple);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Generates a smooth, parallel-transport (twist-free!) tapered tube along a CatmullRomCurve3
 * with strictly OUTWARD-facing normals and rounded closed tips.
 */
function createTaperedCurveGeometry(
  curvePoints: THREE.Vector3[],
  baseRadius: number,
  tipRadius: number,
  tubularSegs = 12,
  radialSegs = 10,
  flattenZ = 1.0
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= tubularSegs; i++) {
    tangents.push(curve.getTangentAt(i / tubularSegs).normalize());
  }

  // Parallel transport frames (never twists 180 deg at inflection points!)
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const t0 = tangents[0];
  const ref = Math.abs(t0.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const n0 = new THREE.Vector3().crossVectors(ref, t0).normalize();
  const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
  normals.push(n0);
  binormals.push(b0);

  const q = new THREE.Quaternion();
  for (let i = 1; i <= tubularSegs; i++) {
    const prevT = tangents[i - 1];
    const curT = tangents[i];
    q.setFromUnitVectors(prevT, curT);
    const n = normals[i - 1].clone().applyQuaternion(q).normalize();
    n.addScaledVector(curT, -n.dot(curT)).normalize();
    const b = new THREE.Vector3().crossVectors(curT, n).normalize();
    normals.push(n);
    binormals.push(b);
  }

  const p = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, p);
    const n = normals[i];
    const b = binormals[i];

    let rad: number;
    if (i === 0) {
      rad = baseRadius * 0.42;
    } else if (i === tubularSegs) {
      rad = Math.max(0.002, tipRadius * 0.35);
    } else if (u < 0.18) {
      rad = THREE.MathUtils.lerp(baseRadius * 0.65, baseRadius, u / 0.18);
    } else {
      rad = THREE.MathUtils.lerp(baseRadius, tipRadius, Math.pow((u - 0.18) / 0.82, 1.25));
    }

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v) * flattenZ;
      positions.push(
        p.x + rad * (cosV * n.x + sinV * b.x),
        p.y + rad * (cosV * n.y + sinV * b.y),
        p.z + rad * (cosV * n.z + sinV * b.z)
      );
      uvs.push(j / radialSegs, 1 - u);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const bIdx = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, d, bIdx);
      indices.push(bIdx, d, c);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function createSpiralDrillGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 2.4;
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns;
    const rad = THREE.MathUtils.lerp(0.078, 0.018, t);
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, -t * 0.42, Math.sin(ang) * rad));
  }
  return createTaperedCurveGeometry(pts, 0.056, 0.01, 24, 8, 0.88);
}

function createRoundedExtrudeBox(
  w: number,
  h: number,
  depth: number,
  radius: number,
  bevel = 0.014
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const r = Math.min(radius, hw * 0.48, hh * 0.48);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - bevel * 2),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  g.center();
  return g;
}

function createDragonWingGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.18, 0.16, 0.34, 0.24);
  shape.quadraticCurveTo(0.32, 0.08, 0.24, -0.02);
  shape.quadraticCurveTo(0.18, -0.1, 0.12, -0.16);
  shape.quadraticCurveTo(0.06, -0.08, 0, -0.04);
  shape.closePath();

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.006,
    bevelThickness: 0.006,
  });
  g.translate(0, 0, -0.009);
  g.computeVertexNormals();
  return g;
}

function createSculptedWingPetalGeometry(): THREE.BufferGeometry {
  // Graceful tapered feather/fairy-wing petal centered near origin (~0.16 radius)
  const g = new THREE.SphereGeometry(0.16, 16, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = x / 0.16; // -1..1
    const pinch = 1 - Math.abs(u) * 0.22;
    const camber = Math.cos(u * Math.PI * 0.5) * 0.024;
    pos.setXYZ(i, x * 1.04, y * pinch, z + camber);
  }
  g.computeVertexNormals();
  return g;
}

function createFlowerPetalGeometry(): THREE.BufferGeometry {
  // Heart-rounded blossom petal anchored cleanly near origin along +Y
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.044, 0.016, 0.05, 0.072, 0, 0.095);
  shape.bezierCurveTo(-0.05, 0.072, -0.044, 0.016, 0, 0);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.005,
    bevelThickness: 0.005,
  });
  g.translate(0, 0, -0.007);
  g.computeVertexNormals();
  return g;
}

function createNecktieBladeGeometry(): THREE.BufferGeometry {
  // Tailored flat diamond necktie (narrow at -0.085, widest at +0.03, pointed tip at +0.085; Z-flipped by rotation)
  const shape = new THREE.Shape();
  shape.moveTo(-0.018, -0.085);
  shape.lineTo(0.018, -0.085);
  shape.lineTo(0.046, 0.032);
  shape.lineTo(0, 0.088);
  shape.lineTo(-0.046, 0.032);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  g.translate(0, 0, -0.008);
  g.computeVertexNormals();
  return g;
}

function createCurvedWizardHatGeometry(): THREE.BufferGeometry {
  // Whimsical softly drooping witch/wizard hat spire starting at y = 0
  return createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, -0.02, 0),
      new THREE.Vector3(0.015, 0.14, -0.01),
      new THREE.Vector3(0.068, 0.3, -0.035),
      new THREE.Vector3(0.145, 0.4, -0.085),
    ],
    0.225,
    0.012,
    18,
    18
  );
}

function createCrescentMoonGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.075, -Math.PI * 0.45, Math.PI * 0.45, false);
  shape.bezierCurveTo(0.02, 0.045, 0.02, -0.045, Math.cos(-Math.PI * 0.45) * 0.075, Math.sin(-Math.PI * 0.45) * 0.075);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  g.center();
  g.computeVertexNormals();
  return g;
}

function createSculptedTunicGeometry(): THREE.BufferGeometry {
  // Fitted around new torso (bottom-to-top for outward normals)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.165),
    new THREE.Vector2(0.342, -0.16),
    new THREE.Vector2(0.354, -0.11),
    new THREE.Vector2(0.344, -0.01),
    new THREE.Vector2(0.322, 0.08),
    new THREE.Vector2(0.268, 0.155),
    new THREE.Vector2(0.188, 0.185),
    new THREE.Vector2(0.0, 0.188),
  ];
  const g = new THREE.LatheGeometry(pts, 24);
  g.computeVertexNormals();
  return g;
}

function createPleatedSkirtGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.305, 0.455, 0.22, 32, 3, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const ang = Math.atan2(z, x);
      const tLow = THREE.MathUtils.clamp((0.11 - y) / 0.22, 0, 1);
      const pleat = 1 + Math.cos(ang * 10) * 0.062 * tLow;
      pos.setX(i, x * pleat);
      pos.setZ(i, z * pleat);
    }
  }
  g.computeVertexNormals();
  return g;
}

function createFlaredGownGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.135),
    new THREE.Vector2(0.495, -0.13),
    new THREE.Vector2(0.46, -0.07),
    new THREE.Vector2(0.39, 0.025),
    new THREE.Vector2(0.32, 0.1),
    new THREE.Vector2(0.285, 0.135),
    new THREE.Vector2(0.0, 0.135),
  ];
  const g = new THREE.LatheGeometry(pts, 24);
  g.computeVertexNormals();
  return g;
}

function createDrapedCapeGeometry(): THREE.BufferGeometry {
  // Closed thick draped cloak wrapping behind shoulders (-Z) with strictly outward-facing normals
  const cols = 16;
  const rows = 8;
  const halfArc = Math.PI * 0.42;
  const thick = 0.022;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalShell = (u: number, v: number, offset: number): [number, number, number] => {
    const a = (u - 0.5) * 2 * halfArc;
    const y = THREE.MathUtils.lerp(0.19, -0.23, v);
    const baseR = THREE.MathUtils.lerp(0.25, 0.44, Math.pow(v, 0.85));
    const wave = Math.cos(a * 5.2) * 0.024 * v;
    const r = baseR + wave + offset;
    const x = Math.sin(a) * r;
    const z = -Math.cos(a) * r;
    return [x, y, z];
  };

  for (let layer = 0; layer < 2; layer++) {
    const off = layer === 0 ? thick * 0.5 : -thick * 0.5;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const [x, y, z] = evalShell(u, v, off);
        positions.push(x, y, z);
        uvs.push(u, 1 - v);
      }
    }
  }

  const stride = cols + 1;
  const layerVerts = (rows + 1) * stride;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a0 = r * stride + c;
      const b0 = (r + 1) * stride + c;
      const c0 = (r + 1) * stride + (c + 1);
      const d0 = r * stride + (c + 1);
      indices.push(a0, d0, b0);
      indices.push(b0, d0, c0);

      const a1 = layerVerts + a0;
      const b1 = layerVerts + b0;
      const c1 = layerVerts + c0;
      const d1 = layerVerts + d0;
      indices.push(a1, b1, d1);
      indices.push(b1, c1, d1);
    }
  }

  for (let c = 0; c < cols; c++) {
    const oA = rows * stride + c;
    const oB = rows * stride + (c + 1);
    const iA = layerVerts + oA;
    const iB = layerVerts + oB;
    indices.push(oA, oB, iA);
    indices.push(oB, iB, iA);
  }
  for (let r = 0; r < rows; r++) {
    const oL0 = r * stride;
    const oL1 = (r + 1) * stride;
    const iL0 = layerVerts + oL0;
    const iL1 = layerVerts + oL1;
    indices.push(oL0, oL1, iL0);
    indices.push(oL1, iL1, iL0);

    const oR0 = r * stride + cols;
    const oR1 = (r + 1) * stride + cols;
    const iR0 = layerVerts + oR0;
    const iR1 = layerVerts + oR1;
    indices.push(oR0, iR0, oR1);
    indices.push(oR1, iR0, iR1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function createGlassesRimGeometry(): THREE.BufferGeometry {
  return new THREE.TorusGeometry(0.11, 0.012, 8, 22);
}

function createShadesLensGeometry(): THREE.BufferGeometry {
  return createRoundedExtrudeBox(0.2, 0.135, 0.022, 0.048, 0.008);
}

export const MOCHI_GEO = {
  shadow: new THREE.PlaneGeometry(1.12, 1.12),
  ring: new THREE.RingGeometry(0.5, 0.62, 28),
  torso: createSculptedTorsoGeometry(),
  belly: createSculptedBellyGeometry(),
  head: createSculptedChibiHeadGeometry(),
  facePlane: createSculptedFaceShellGeometry(),
  leg: createStubbyLegGeometry(),
  foot: createChibiFootGeometry(),
  arm: createShoulderArmGeometry(),
  earCone: createPlushEarConeGeometry(),
  earInnerCone: createRoundedInnerEarGeometry(),
  earCapsule: new THREE.CapsuleGeometry(0.082, 0.21, 8, 12),
  earDisc: new THREE.SphereGeometry(0.132, 16, 12),
  muzzle: new THREE.SphereGeometry(0.12, 18, 14),
  snoutCone: createRoundedBeakGeometry(0.088, 0.155),
  beakCone: createRoundedBeakGeometry(0.068, 0.125),
  beakLower: createRoundedBeakGeometry(0.052, 0.092),
  dragonHorn: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.07, -0.02),
      new THREE.Vector3(0, 0.145, -0.055),
      new THREE.Vector3(0, 0.21, -0.105),
    ],
    0.044,
    0.009,
    14,
    12
  ),
  frogEyeDome: new THREE.SphereGeometry(0.142, 18, 14),
  frogEyeball: new THREE.SphereGeometry(0.106, 18, 14),
  frogPupil: new THREE.SphereGeometry(0.064, 14, 12),
  frogEyelid: new THREE.SphereGeometry(0.112, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  whisker: new THREE.CylinderGeometry(0.004, 0.0022, 0.14, 6),
  antlerStem: new THREE.CylinderGeometry(0.02, 0.028, 0.23, 8),
  antlerTine: new THREE.CylinderGeometry(0.013, 0.02, 0.14, 8),
  wingMembrane: createDragonWingGeometry(),
  featherBlade: new THREE.CapsuleGeometry(0.06, 0.22, 8, 12),
  dorsalRidge: createRoundedRidgeGeometry(),
  tailCurve: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.07, -0.14),
      new THREE.Vector3(0, 0.23, -0.21),
      new THREE.Vector3(0, 0.34, -0.16),
    ],
    0.065,
    0.042,
    14,
    10
  ),
  foxTailCurve: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0.03),
      new THREE.Vector3(0, 0.12, -0.16),
      new THREE.Vector3(0, 0.26, -0.32),
      new THREE.Vector3(0, 0.35, -0.44),
    ],
    0.105,
    0.056,
    16,
    12
  ),
  dragonTailCurve: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0.02),
      new THREE.Vector3(0, 0.02, -0.14),
      new THREE.Vector3(0, 0.08, -0.29),
      new THREE.Vector3(0, 0.17, -0.4),
    ],
    0.088,
    0.026,
    14,
    10
  ),
  otterTailCurve: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0.02),
      new THREE.Vector3(0, -0.02, -0.15),
      new THREE.Vector3(0, 0.01, -0.31),
      new THREE.Vector3(0, 0.05, -0.42),
    ],
    0.102,
    0.024,
    14,
    10,
    0.46
  ),
  tailPuff: new THREE.SphereGeometry(0.138, 16, 12),
  spotDisc: new THREE.SphereGeometry(0.062, 12, 10),
  scarfTorus: new THREE.TorusGeometry(0.245, 0.058, 12, 24),
  glassesRim: createGlassesRimGeometry(),
  shadesLens: createShadesLensGeometry(),
  glassesBridge: new THREE.CylinderGeometry(0.0085, 0.0085, 0.068, 8),
  // Sculpted Clothing
  outfitCape: createDrapedCapeGeometry(),
  outfitTunic: createSculptedTunicGeometry(),
  outfitBelt: new THREE.TorusGeometry(0.325, 0.034, 10, 24),
  outfitCollar: new THREE.TorusGeometry(0.22, 0.04, 10, 22),
  outfitStrap: createRoundedExtrudeBox(0.07, 0.24, 0.042, 0.022, 0.011),
  outfitBib: createRoundedExtrudeBox(0.265, 0.21, 0.064, 0.04, 0.014),
  outfitFlap: createRoundedExtrudeBox(0.34, 0.165, 0.048, 0.032, 0.012),
  outfitRoll: new THREE.CylinderGeometry(0.068, 0.068, 0.31, 12),
  outfitCuff: new THREE.TorusGeometry(0.084, 0.028, 10, 16),
  outfitPuffSleeve: createPuffSleeveGeometry(),
  packBox: createRoundedExtrudeBox(0.3, 0.32, 0.18, 0.06, 0.022),
  skirtCone: createPleatedSkirtGeometry(),
  skirtPleat: createRoundedExtrudeBox(0.062, 0.2, 0.04, 0.018, 0.009),
  skirtFlare: createFlaredGownGeometry(),
  skirtTutu: new THREE.CylinderGeometry(0.295, 0.44, 0.12, 22),
  pantLeg: new THREE.CylinderGeometry(0.106, 0.094, 0.18, 14),
  shortSleeve: new THREE.SphereGeometry(0.11, 12, 10),
  tieBlade: createNecktieBladeGeometry(),
  wingPetal: createSculptedWingPetalGeometry(),
  flowerPetal: createFlowerPetalGeometry(),
  gemFacet: new THREE.OctahedronGeometry(0.072, 0),
  crescentMoon: createCrescentMoonGeometry(),
  shoeUpper: createChibiFootGeometry(),
  shoeSole: new THREE.CylinderGeometry(0.122, 0.126, 0.04, 18),
  shoeCuff: new THREE.CylinderGeometry(0.094, 0.102, 0.11, 14),
  // Sculpted Hair Strands & Spirals
  hairCap: createSculptedHairCapGeometry(),
  hairBackCap: createSculptedBackHairGeometry(),
  hairLock: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(0.015, -0.02, 0.02),
      new THREE.Vector3(0.008, -0.14, 0.008),
    ],
    0.068,
    0.012,
    12,
    10,
    0.72
  ),
  hairSpike: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, -0.09, 0),
      new THREE.Vector3(0.012, 0.02, 0.016),
      new THREE.Vector3(0, 0.15, -0.008),
    ],
    0.076,
    0.008,
    12,
    9,
    0.75
  ),
  hairCurl: createFluffyCurlGeometry(),
  hairTail: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0.12, 0),
      new THREE.Vector3(0, -0.04, -0.022),
      new THREE.Vector3(0, -0.22, -0.01),
      new THREE.Vector3(0, -0.36, 0.032),
    ],
    0.092,
    0.016,
    16,
    10,
    0.85
  ),
  hairSpiral: createSpiralDrillGeometry(),
  hairAhoge: createTaperedCurveGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.035, 0.085, 0.01),
      new THREE.Vector3(0.095, 0.11, 0.02),
      new THREE.Vector3(0.125, 0.065, 0.02),
    ],
    0.034,
    0.006,
    12,
    8
  ),
  hairBraidBead: new THREE.SphereGeometry(0.078, 12, 10),
  hairBand: new THREE.TorusGeometry(0.1, 0.024, 10, 18),
  // Hats & Companions & Rod
  hatCone: new THREE.ConeGeometry(0.21, 0.4, 20),
  hatWizardCone: createCurvedWizardHatGeometry(),
  hatBrim: new THREE.CylinderGeometry(0.42, 0.44, 0.046, 28),
  hatDome: new THREE.SphereGeometry(0.27, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
  hatCrown: new THREE.CylinderGeometry(0.21, 0.17, 0.17, 12),
  hatTorus: new THREE.TorusGeometry(0.23, 0.03, 10, 26),
  hatCuff: new THREE.TorusGeometry(0.285, 0.044, 12, 26),
  hatGills: new THREE.CylinderGeometry(0.32, 0.25, 0.06, 22),
  pom: new THREE.SphereGeometry(0.075, 14, 12),
  orb: new THREE.SphereGeometry(0.09, 12, 10),
  compRockFacet: new THREE.DodecahedronGeometry(0.28, 0),
  compWingPlane: new THREE.PlaneGeometry(0.42, 0.34),
  compRippleTorus: new THREE.TorusGeometry(0.36, 0.018, 10, 28),
  compButtonDisc: new THREE.CylinderGeometry(0.11, 0.11, 0.032, 20),
  compNeckRing: new THREE.TorusGeometry(0.24, 0.055, 10, 22),
  compFinBlade: new THREE.ConeGeometry(0.085, 0.24, 10),
  rodGrip: new THREE.CylinderGeometry(0.032, 0.036, 0.28, 10),
  rodShaftBase: new THREE.CylinderGeometry(0.018, 0.025, 0.64, 8),
  rodShaftMid: new THREE.CylinderGeometry(0.013, 0.018, 0.58, 8),
  rodShaftTip: new THREE.CylinderGeometry(0.007, 0.013, 0.54, 8),
  rodReelBody: new THREE.CylinderGeometry(0.055, 0.055, 0.055, 12),
  rodReelCrank: new THREE.BoxGeometry(0.016, 0.085, 0.016),
  rodReelKnob: new THREE.SphereGeometry(0.02, 8, 6),
  rodGuide: new THREE.TorusGeometry(0.022, 0.005, 6, 12),
  // Handheld house interaction props (pooled per rig, shared geometries)
  propBookCover: new THREE.BoxGeometry(0.17, 0.22, 0.022),
  propBookPage: new THREE.BoxGeometry(0.145, 0.195, 0.024),
  propBrushHandle: new THREE.CylinderGeometry(0.012, 0.018, 0.28, 8),
  propBrushTip: new THREE.ConeGeometry(0.022, 0.07, 8),
  propPaletteDisc: new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14),
  propPaletteDab: new THREE.SphereGeometry(0.026, 6, 5),
  propCanBody: new THREE.CylinderGeometry(0.095, 0.11, 0.18, 12),
  propCanSpout: new THREE.CylinderGeometry(0.014, 0.028, 0.19, 8),
  propCanHandle: new THREE.TorusGeometry(0.08, 0.015, 6, 12, Math.PI),
  propCupBody: new THREE.CylinderGeometry(0.072, 0.054, 0.095, 12),
  propPokerShaft: new THREE.CylinderGeometry(0.014, 0.016, 0.48, 8),
  propTreatBerry: new THREE.SphereGeometry(0.042, 8, 6),
};

MOCHI_GEO.shadow.rotateX(-Math.PI / 2);
MOCHI_GEO.ring.rotateX(-Math.PI / 2);
MOCHI_GEO.glassesBridge.rotateZ(Math.PI / 2);
MOCHI_GEO.compRippleTorus.rotateX(Math.PI / 2);
MOCHI_GEO.compButtonDisc.rotateX(Math.PI / 2);
MOCHI_GEO.rodGrip.rotateX(Math.PI / 2);
MOCHI_GEO.rodShaftBase.rotateX(Math.PI / 2);
MOCHI_GEO.rodShaftMid.rotateX(Math.PI / 2);
MOCHI_GEO.rodShaftTip.rotateX(Math.PI / 2);
MOCHI_GEO.rodReelBody.rotateZ(Math.PI / 2);
MOCHI_GEO.propBrushHandle.rotateX(Math.PI / 2);
MOCHI_GEO.propBrushTip.rotateX(Math.PI / 2);
MOCHI_GEO.propPokerShaft.rotateX(Math.PI / 2);
