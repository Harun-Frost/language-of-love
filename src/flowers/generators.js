export const POINT_COUNT = 52000;
export const LINE_SEGMENTS = 14000;

export const FLOWER_DEFS = [
  { id: 'lily', label: 'Lily', header: 'LILY · POINT-LINES' },
  { id: 'rose', label: 'Rose', header: 'ROSE · POINT-LINES' },
  { id: 'spider-lily', label: 'Spider Lily', header: 'SPIDER LILY · POINT-LINES' },
  { id: 'sunflower', label: 'Sunflower', header: 'SUNFLOWER · POINT-LINES' },
  { id: 'lavender', label: 'Lavender', header: 'LAVENDER · POINT-LINES' },
  { id: 'hydrangea', label: 'Hydrangea', header: 'HYDRANGEA · POINT-LINES' },
  { id: 'mixed-bouquet', label: 'Mixed Bouquet', header: 'MIXED BOUQUET · POINT-LINES' },
];

const GOLDEN_ANGLE = 2.399963229728653;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(c1, c2, t) {
  const k = clamp01(t);
  return [
    mix(c1[0], c2[0], k),
    mix(c1[1], c2[1], k),
    mix(c1[2], c2[2], k),
  ];
}

function vAdd(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function vSub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vScale(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function vCross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vNorm(a) {
  const len = Math.hypot(a[0], a[1], a[2]);
  if (len < 1e-8) return [0, 1, 0];
  return [a[0] / len, a[1] / len, a[2] / len];
}

function makeBasis(dir) {
  const forward = vNorm(dir);
  const upRef = Math.abs(forward[1]) > 0.92 ? [0, 0, 1] : [0, 1, 0];
  const right = vNorm(vCross(upRef, forward));
  const up = vNorm(vCross(forward, right));
  return { forward, right, up };
}

function evalBezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const uuu = uu * u;
  const ttt = tt * t;
  const uut = 3 * uu * t;
  const utt = 3 * u * tt;
  return [
    uuu * p0[0] + uut * p1[0] + utt * p2[0] + ttt * p3[0],
    uuu * p0[1] + uut * p1[1] + utt * p2[1] + ttt * p3[1],
    uuu * p0[2] + uut * p1[2] + utt * p2[2] + ttt * p3[2],
  ];
}

function createCollector(seed) {
  const rand = mulberry32(seed);
  const pts = [];
  const lines = [];

  function pushPoint(x, y, z, r, g, b, size = 1.0, delay = null) {
    const d = delay === null ? rand() * 0.7 + clamp01((y + 2.5) / 5.5) * 0.3 : delay;
    pts.push(x, y, z, r, g, b, size, d);
  }

  function pushLine(x0, y0, z0, x1, y1, z1, r0, g0, b0, r1, g1, b1, delay = null) {
    const d = delay === null ? rand() * 0.65 + clamp01((y0 + y1 + 5.0) / 11.0) * 0.35 : delay;
    lines.push(x0, y0, z0, x1, y1, z1, r0, g0, b0, r1, g1, b1, d);
  }

  function addStem(p0, p1, p2, p3, radiusBase = 0.055, radiusTip = 0.032, steps = 42, ringPts = 8, cBase = [0.06, 0.42, 0.14], cTip = [0.18, 0.76, 0.3]) {
    let prevCenter = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const center = evalBezier(p0, p1, p2, p3, t);
      const next = evalBezier(p0, p1, p2, p3, Math.min(1, t + 0.02));
      const tangent = vNorm(i < steps ? vSub(next, center) : vSub(center, prevCenter || p2));
      const { right, up } = makeBasis(tangent);
      const rad = mix(radiusBase, radiusTip, t);
      const col = mixColor(cBase, cTip, t);

      for (let j = 0; j < ringPts; j++) {
        const ang = (j / ringPts) * Math.PI * 2 + t * 0.7 + (rand() - 0.5) * 0.25;
        const rr = rad * (0.75 + rand() * 0.45);
        const px = center[0] + (right[0] * Math.cos(ang) + up[0] * Math.sin(ang)) * rr;
        const py = center[1] + (right[1] * Math.cos(ang) + up[1] * Math.sin(ang)) * rr;
        const pz = center[2] + (right[2] * Math.cos(ang) + up[2] * Math.sin(ang)) * rr;
        const jCol = 0.85 + rand() * 0.3;
        pushPoint(px, py, pz, col[0] * jCol, col[1] * jCol, col[2] * jCol, 0.85 + rand() * 0.55, t * 0.35);
      }

      if (prevCenter) {
        pushLine(
          prevCenter[0], prevCenter[1], prevCenter[2],
          center[0], center[1], center[2],
          col[0] * 0.9, col[1] * 0.9, col[2] * 0.9,
          col[0], col[1], col[2],
          t * 0.35
        );
        if (i % 2 === 0) {
          const ang = t * 5.0;
          const ox = (right[0] * Math.cos(ang) + up[0] * Math.sin(ang)) * rad;
          const oy = (right[1] * Math.cos(ang) + up[1] * Math.sin(ang)) * rad;
          const oz = (right[2] * Math.cos(ang) + up[2] * Math.sin(ang)) * rad;
          pushLine(
            prevCenter[0] + ox, prevCenter[1] + oy, prevCenter[2] + oz,
            center[0] + ox, center[1] + oy, center[2] + oz,
            col[0] * 0.7, col[1] * 0.7, col[2] * 0.7,
            col[0] * 0.9, col[1] * 0.9, col[2] * 0.9,
            t * 0.35
          );
        }
      }
      prevCenter = center;
    }
  }

  function addLeaf(origin, dir, length = 1.2, width = 0.28, droop = 0.35, density = 180, cBase = [0.06, 0.45, 0.14], cTip = [0.24, 0.82, 0.34]) {
    const { forward, right, up } = makeBasis(dir);
    const mid = Math.floor(density * 0.18);
    // Point scatter over blade
    for (let i = 0; i < density; i++) {
      const u = Math.pow(rand(), 0.78);
      const v = (rand() * 2 - 1);
      const halfW = width * Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - u * 0.25);
      const arch = Math.sin(u * Math.PI * 0.85) * length * 0.18 - u * u * droop * length;
      const cup = Math.abs(v) * halfW * 0.22;
      const pos = vAdd(
        origin,
        vAdd(
          vScale(forward, u * length),
          vAdd(vScale(right, v * halfW), vScale(up, arch + cup))
        )
      );
      const col = mixColor(cBase, cTip, u * 0.85 + Math.abs(v) * 0.15);
      const edgeBoost = Math.abs(v) > 0.75 ? 1.15 : 0.95;
      pushPoint(pos[0], pos[1], pos[2], col[0] * edgeBoost, col[1] * edgeBoost, col[2] * edgeBoost, 0.75 + rand() * 0.6, 0.25 + u * 0.4);
    }

    // Center vein + outer border lines
    let prevMid = origin;
    let prevL = origin;
    let prevR = origin;
    const segs = Math.max(8, mid);
    for (let s = 1; s <= segs; s++) {
      const u = s / segs;
      const halfW = width * Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - u * 0.25);
      const arch = Math.sin(u * Math.PI * 0.85) * length * 0.18 - u * u * droop * length;
      const cPos = vAdd(origin, vAdd(vScale(forward, u * length), vScale(up, arch)));
      const lPos = vAdd(cPos, vAdd(vScale(right, -halfW), vScale(up, halfW * 0.2)));
      const rPos = vAdd(cPos, vAdd(vScale(right, halfW), vScale(up, halfW * 0.2)));
      const col = mixColor(cBase, cTip, u);
      pushLine(prevMid[0], prevMid[1], prevMid[2], cPos[0], cPos[1], cPos[2], col[0], col[1], col[2], col[0], col[1], col[2], 0.3 + u * 0.3);
      pushLine(prevL[0], prevL[1], prevL[2], lPos[0], lPos[1], lPos[2], col[0] * 0.8, col[1] * 0.9, col[2] * 0.8, col[0], col[1], col[2], 0.3 + u * 0.3);
      pushLine(prevR[0], prevR[1], prevR[2], rPos[0], rPos[1], rPos[2], col[0] * 0.8, col[1] * 0.9, col[2] * 0.8, col[0], col[1], col[2], 0.3 + u * 0.3);
      prevMid = cPos;
      prevL = lPos;
      prevR = rPos;
    }
  }

  function finalize() {
    const outPos = new Float32Array(POINT_COUNT * 3);
    const outCol = new Float32Array(POINT_COUNT * 3);
    const outSize = new Float32Array(POINT_COUNT);
    const outDelay = new Float32Array(POINT_COUNT);

    const numPts = Math.floor(pts.length / 8);
    for (let i = 0; i < POINT_COUNT; i++) {
      const srcIdx = numPts > 0
        ? (i < numPts ? i : Math.floor(rand() * numPts))
        : 0;
      const o = srcIdx * 8;
      const jitter = i >= numPts ? 0.018 : 0.0;
      outPos[i * 3 + 0] = (pts[o + 0] || 0) + (rand() - 0.5) * jitter;
      outPos[i * 3 + 1] = (pts[o + 1] || 0) + (rand() - 0.5) * jitter;
      outPos[i * 3 + 2] = (pts[o + 2] || 0) + (rand() - 0.5) * jitter;
      outCol[i * 3 + 0] = clamp01(pts[o + 3] || 0);
      outCol[i * 3 + 1] = clamp01(pts[o + 4] || 0);
      outCol[i * 3 + 2] = clamp01(pts[o + 5] || 0);
      outSize[i] = pts[o + 6] || 1.0;
      outDelay[i] = pts[o + 7] ?? rand();
    }

    const linePos = new Float32Array(LINE_SEGMENTS * 6);
    const lineCol = new Float32Array(LINE_SEGMENTS * 6);
    const lineDelay = new Float32Array(LINE_SEGMENTS * 2);

    const numLines = Math.floor(lines.length / 13);
    for (let i = 0; i < LINE_SEGMENTS; i++) {
      const srcIdx = numLines > 0
        ? (i < numLines ? i : Math.floor(rand() * numLines))
        : 0;
      const o = srcIdx * 13;
      const pIdx = i * 6;
      const dIdx = i * 2;
      linePos[pIdx + 0] = lines[o + 0] || 0;
      linePos[pIdx + 1] = lines[o + 1] || 0;
      linePos[pIdx + 2] = lines[o + 2] || 0;
      linePos[pIdx + 3] = lines[o + 3] || 0;
      linePos[pIdx + 4] = lines[o + 4] || 0;
      linePos[pIdx + 5] = lines[o + 5] || 0;

      lineCol[pIdx + 0] = clamp01(lines[o + 6] || 0);
      lineCol[pIdx + 1] = clamp01(lines[o + 7] || 0);
      lineCol[pIdx + 2] = clamp01(lines[o + 8] || 0);
      lineCol[pIdx + 3] = clamp01(lines[o + 9] || 0);
      lineCol[pIdx + 4] = clamp01(lines[o + 10] || 0);
      lineCol[pIdx + 5] = clamp01(lines[o + 11] || 0);

      const d = lines[o + 12] ?? rand();
      lineDelay[dIdx + 0] = d;
      lineDelay[dIdx + 1] = d;
    }

    return {
      pointPos: outPos,
      pointCol: outCol,
      pointSize: outSize,
      pointDelay: outDelay,
      linePos,
      lineCol,
      lineDelay,
    };
  }

  return { rand, pushPoint, pushLine, addStem, addLeaf, finalize };
}

/* ------------------------------------------------------------------
   Shared Botanical Blossom Primitives
------------------------------------------------------------------- */

function stampStargazerLily(c, center, axisDir, scale = 1.0, densityScale = 1.0) {
  const { rand, pushPoint, pushLine } = c;
  const { forward, right, up } = makeBasis(axisDir);

  const petalCount = 6;
  const ptsPerPetal = Math.floor(1400 * densityScale);

  for (let p = 0; p < petalCount; p++) {
    const phi = (p / petalCount) * Math.PI * 2 + (p % 2) * 0.04;
    const isInner = p % 2 === 1;
    const radialDir = vAdd(vScale(right, Math.cos(phi)), vScale(up, Math.sin(phi)));
    const sideDir = vAdd(vScale(right, -Math.sin(phi)), vScale(up, Math.cos(phi)));

    const petalLen = (isInner ? 1.22 : 1.32) * scale;
    const petalW = (isInner ? 0.42 : 0.48) * scale;
    const tilt = isInner ? 0.62 : 0.45;

    const evalPetal = (u, v) => {
      // u in [0, 1], v in [-1, 1]
      const widthEnv = Math.sin(Math.pow(u, 0.62) * Math.PI) * (1 - 0.16 * u);
      const halfW = petalW * widthEnv;
      // Trumpet flare + recurved tip
      const radialDist = petalLen * (u * 0.92 + Math.sin(u * Math.PI * 0.65) * 0.12);
      const fwdDist = petalLen * (Math.pow(u, 0.72) * tilt - Math.pow(Math.max(0, u - 0.55), 2.1) * 1.15);
      const keel = (1 - Math.abs(v)) * 0.08 * scale * Math.sin(u * Math.PI);
      const ruffle = Math.sin(u * 18.0 + p) * 0.028 * scale * Math.abs(v) * Math.sin(u * Math.PI);

      const pos = vAdd(
        center,
        vAdd(
          vScale(radialDir, radialDist),
          vAdd(
            vScale(forward, fwdDist + keel + ruffle),
            vScale(sideDir, v * halfW)
          )
        )
      );

      // Color: lime green base -> deep crimson-magenta center -> blush -> crisp white rim
      let col;
      if (u < 0.14) {
        col = mixColor([0.45, 0.88, 0.25], [0.85, 0.08, 0.35], u / 0.14);
      } else {
        const edgeDist = Math.abs(v);
        const rimT = clamp01((edgeDist - 0.55) / 0.42 + (u - 0.68) * 1.2);
        const magenta = [0.92, 0.06, 0.38];
        const rose = [0.98, 0.32, 0.58];
        const white = [1.0, 0.94, 0.97];
        col = rimT < 0.45
          ? mixColor(magenta, rose, rimT / 0.45)
          : mixColor(rose, white, (rimT - 0.45) / 0.55);
      }

      // Dark burgundy/crimson spots on inner-mid region
      if (u > 0.16 && u < 0.64 && Math.abs(v) < 0.62) {
        const spotHash = Math.sin(u * 78.3 + v * 41.7 + p * 17.1) * Math.cos(u * 53.1 - v * 61.9);
        if (spotHash > 0.72) {
          col = [0.42, 0.02, 0.12];
        }
      }

      return { pos, col };
    };

    for (let i = 0; i < ptsPerPetal; i++) {
      const u = Math.pow(rand(), 0.82);
      const v = (rand() * 2 - 1);
      // Concentrate points slightly toward rims and midrib
      const vBiased = Math.sign(v) * Math.pow(Math.abs(v), 0.78);
      const { pos, col } = evalPetal(u, vBiased);
      const sz = 0.75 + rand() * 0.75 + (Math.abs(vBiased) > 0.85 ? 0.25 : 0);
      pushPoint(pos[0], pos[1], pos[2], col[0], col[1], col[2], sz, 0.35 + u * 0.55);
    }

    // Petal outlines & ribs
    const segs = Math.floor(26 * densityScale) + 10;
    let prevMid = center;
    let prevL = center;
    let prevR = center;
    for (let s = 1; s <= segs; s++) {
      const u = s / segs;
      const m = evalPetal(u, 0);
      const l = evalPetal(u, -0.96);
      const r = evalPetal(u, 0.96);
      pushLine(prevMid[0], prevMid[1], prevMid[2], m.pos[0], m.pos[1], m.pos[2], m.col[0], m.col[1], m.col[2], m.col[0], m.col[1], m.col[2], 0.4 + u * 0.4);
      pushLine(prevL[0], prevL[1], prevL[2], l.pos[0], l.pos[1], l.pos[2], l.col[0], l.col[1], l.col[2], l.col[0], l.col[1], l.col[2], 0.4 + u * 0.4);
      pushLine(prevR[0], prevR[1], prevR[2], r.pos[0], r.pos[1], r.pos[2], r.col[0], r.col[1], r.col[2], r.col[0], r.col[1], r.col[2], 0.4 + u * 0.4);
      prevMid = m.pos;
      prevL = l.pos;
      prevR = r.pos;
    }
  }

  // 6 long curved stamens + golden anthers + 1 central pistil
  for (let s = 0; s < 6; s++) {
    const phi = (s / 6) * Math.PI * 2 + 0.3;
    const radDir = vAdd(vScale(right, Math.cos(phi)), vScale(up, Math.sin(phi)));
    const len = 0.85 * scale;
    let prev = center;
    const stSteps = 14;
    for (let k = 1; k <= stSteps; k++) {
      const t = k / stSteps;
      const pPos = vAdd(
        center,
        vAdd(
          vScale(forward, len * (t * 0.92)),
          vScale(radDir, len * (Math.sin(t * Math.PI * 0.65) * 0.32 + t * 0.12))
        )
      );
      const stCol = mixColor([0.55, 0.9, 0.45], [0.98, 0.72, 0.78], t);
      pushLine(prev[0], prev[1], prev[2], pPos[0], pPos[1], pPos[2], stCol[0], stCol[1], stCol[2], stCol[0], stCol[1], stCol[2], 0.6 + t * 0.3);
      for (let q = 0; q < 3; q++) {
        pushPoint(
          pPos[0] + (rand() - 0.5) * 0.015 * scale,
          pPos[1] + (rand() - 0.5) * 0.015 * scale,
          pPos[2] + (rand() - 0.5) * 0.015 * scale,
          stCol[0], stCol[1], stCol[2], 0.75, 0.65
        );
      }
      prev = pPos;
    }
    // Anther capsule
    for (let a = 0; a < Math.floor(42 * densityScale); a++) {
      const ao = (rand() - 0.5) * 0.14 * scale;
      const ar = (rand() - 0.5) * 0.045 * scale;
      const aPos = vAdd(prev, vAdd(vScale(radDir, ao), vScale(forward, ar)));
      pushPoint(aPos[0], aPos[1], aPos[2], 1.0, 0.72 + rand() * 0.25, 0.08, 1.15 + rand() * 0.65, 0.85);
    }
  }
}

function stampRose(c, center, axisDir, scale = 1.0, densityScale = 1.0, palette = 'crimson') {
  const { rand, pushPoint, pushLine } = c;
  const { forward, right, up } = makeBasis(axisDir);

  const palettes = {
    crimson: {
      inner: [0.68, 0.03, 0.12],
      mid: [0.95, 0.14, 0.28],
      rim: [1.0, 0.76, 0.82],
    },
    blush: {
      inner: [0.78, 0.12, 0.28],
      mid: [0.96, 0.42, 0.56],
      rim: [1.0, 0.86, 0.90],
    },
    deep: {
      inner: [0.55, 0.02, 0.09],
      mid: [0.88, 0.08, 0.22],
      rim: [0.98, 0.52, 0.62],
    },
  };
  const pal = palettes[palette] || palettes.crimson;

  const numPetals = 30;
  const ptsPerPetal = Math.floor(460 * densityScale);

  for (let p = 0; p < numPetals; p++) {
    const layerT = p / (numPetals - 1); // 0 inner tight -> 1 outer wide
    const theta = p * GOLDEN_ANGLE;
    const radDir = vAdd(vScale(right, Math.cos(theta)), vScale(up, Math.sin(theta)));
    const sideDir = vAdd(vScale(right, -Math.sin(theta)), vScale(up, Math.cos(theta)));

    const baseRad = (0.025 + Math.pow(layerT, 0.88) * 0.28) * scale;
    const petalH = (0.34 + layerT * 0.28) * scale;
    const flare = (0.08 + Math.pow(layerT, 1.25) * 0.36) * scale;
    const curlBack = Math.pow(layerT, 1.5) * 0.14 * scale;

    const evalRosePetal = (u, v) => {
      // u: 0 base -> 1 top rim, v: -1..1 width
      const arcAngle = v * (0.72 - layerT * 0.16);
      const wrapDir = vAdd(vScale(radDir, Math.cos(arcAngle)), vScale(sideDir, Math.sin(arcAngle)));
      const widthScale = Math.sin(Math.pow(u, 0.55) * Math.PI * 0.88) * 0.85 + 0.15;
      const r = baseRad + u * flare * widthScale + Math.sin(u * Math.PI) * 0.03 * scale;
      const lipCurl = Math.pow(Math.max(0, u - 0.68) / 0.32, 2.0) * curlBack;
      const h = (u * petalH - lipCurl * 0.45) + (layerT - 0.5) * 0.04 * scale;
      const wave = Math.sin(v * 3.5 + p) * 0.016 * scale * u;

      const pos = vAdd(
        center,
        vAdd(
          vScale(wrapDir, r + lipCurl + wave),
          vScale(forward, h + u * 0.06 * scale)
        )
      );

      // Rich gradient: deep interior base, luminous rim frost
      let col = mixColor(pal.inner, pal.mid, clamp01(layerT * 0.65 + u * 0.55));
      const rimGlow = clamp01((u - 0.72) / 0.28);
      if (rimGlow > 0) {
        col = mixColor(col, pal.rim, rimGlow * (0.48 + layerT * 0.44));
      }
      return { pos, col };
    };

    for (let i = 0; i < ptsPerPetal; i++) {
      const u = Math.pow(rand(), 0.72);
      const v = rand() * 2 - 1;
      const { pos, col } = evalRosePetal(u, v);
      const sz = 0.85 + rand() * 0.75 + (u > 0.8 ? 0.25 : 0);
      pushPoint(pos[0], pos[1], pos[2], col[0], col[1], col[2], sz, 0.3 + layerT * 0.55);
    }

    // Top rim curve line
    const rimSegs = 12;
    let prev = null;
    for (let s = 0; s <= rimSegs; s++) {
      const v = -1 + (s / rimSegs) * 2;
      const { pos, col } = evalRosePetal(0.97, v);
      if (prev) {
        pushLine(prev[0], prev[1], prev[2], pos[0], pos[1], pos[2], col[0], col[1], col[2], col[0], col[1], col[2], 0.4 + layerT * 0.45);
      }
      prev = pos;
    }
  }

  // Green calyx sepals under rose
  for (let s = 0; s < 5; s++) {
    const phi = (s / 5) * Math.PI * 2 + 0.2;
    const sepDir = vNorm(vAdd(vScale(right, Math.cos(phi)), vAdd(vScale(up, Math.sin(phi)), vScale(forward, -0.25))));
    c.addLeaf(vAdd(center, vScale(forward, -0.05 * scale)), sepDir, 0.55 * scale, 0.14 * scale, 0.45, Math.floor(65 * densityScale), [0.06, 0.42, 0.14], [0.22, 0.78, 0.28]);
  }
}

function stampSpiderLily(c, center, axisDir, scale = 1.0, densityScale = 1.0) {
  const { rand, pushPoint, pushLine } = c;
  const { forward, right, up } = makeBasis(axisDir);

  const floretCount = 7;
  for (let f = 0; f < floretCount; f++) {
    const angle = (f / floretCount) * Math.PI * 2;
    const fDir = vNorm(vAdd(vScale(right, Math.cos(angle) * 0.85), vAdd(vScale(up, Math.sin(angle) * 0.85), vScale(forward, 0.52))));
    const fBasis = makeBasis(fDir);
    const fOrigin = vAdd(center, vScale(fDir, 0.18 * scale));

    // Floret pedicel
    pushLine(center[0], center[1], center[2], fOrigin[0], fOrigin[1], fOrigin[2], 0.18, 0.72, 0.26, 0.75, 0.12, 0.12, 0.35);

    // 6 narrow wavy recurved crimson-red petals
    for (let p = 0; p < 6; p++) {
      const phi = (p / 6) * Math.PI * 2 + f * 0.25;
      const rad = vAdd(vScale(fBasis.right, Math.cos(phi)), vScale(fBasis.up, Math.sin(phi)));
      const side = vAdd(vScale(fBasis.right, -Math.sin(phi)), vScale(fBasis.up, Math.cos(phi)));
      const pLen = 0.78 * scale;
      const pW = 0.085 * scale;

      const evalPetal = (u, v) => {
        const wave = Math.sin(u * 22.0 + p) * 0.032 * scale * Math.sin(u * Math.PI);
        const curl = -Math.pow(u, 1.8) * 0.38 * scale;
        const pos = vAdd(
          fOrigin,
          vAdd(
            vScale(rad, u * pLen),
            vAdd(
              vScale(fBasis.forward, Math.sin(u * Math.PI * 0.6) * 0.25 * scale + curl + wave),
              vScale(side, v * pW * Math.sin(Math.pow(u, 0.65) * Math.PI))
            )
          )
        );
        const col = mixColor([0.96, 0.06, 0.08], [1.0, 0.42, 0.14], u * 0.7 + Math.abs(v) * 0.3);
        return { pos, col };
      };

      const pts = Math.floor(210 * densityScale);
      for (let i = 0; i < pts; i++) {
        const u = rand();
        const v = rand() * 2 - 1;
        const { pos, col } = evalPetal(u, v);
        pushPoint(pos[0], pos[1], pos[2], col[0], col[1], col[2], 0.8 + rand() * 0.65, 0.4 + u * 0.45);
      }

      let prev = fOrigin;
      for (let s = 1; s <= 12; s++) {
        const { pos, col } = evalPetal(s / 12, 0);
        pushLine(prev[0], prev[1], prev[2], pos[0], pos[1], pos[2], col[0], col[1], col[2], col[0], col[1], col[2], 0.45);
        prev = pos;
      }
    }

    // 6 ultra-long sweeping fiery red -> golden filaments + bright yellow anthers
    for (let st = 0; st < 6; st++) {
      const phi = (st / 6) * Math.PI * 2 + 0.35 + f * 0.2;
      const rad = vAdd(vScale(fBasis.right, Math.cos(phi)), vScale(fBasis.up, Math.sin(phi)));
      const stLen = (1.35 + rand() * 0.28) * scale;
      let prev = fOrigin;
      const segs = 18;
      for (let k = 1; k <= segs; k++) {
        const t = k / segs;
        // sweeps out then curls up toward sky
        const outR = stLen * Math.sin(t * Math.PI * 0.65) * 0.72;
        const upH = stLen * (t * 0.78 + Math.pow(t, 2.2) * 0.45);
        const pPos = vAdd(
          fOrigin,
          vAdd(vScale(rad, outR), vScale(fBasis.forward, upH * 0.65), ),
        );
        // Add upward global flare for dramatic spider-lily crown
        pPos[1] += Math.pow(t, 1.5) * 0.58 * scale;
        const col = mixColor([0.96, 0.08, 0.08], [1.0, 0.82, 0.16], Math.pow(t, 1.4));
        pushLine(prev[0], prev[1], prev[2], pPos[0], pPos[1], pPos[2], col[0], col[1], col[2], col[0], col[1], col[2], 0.55 + t * 0.35);
        for (let q = 0; q < 8; q++) {
          pushPoint(
            pPos[0] + (rand() - 0.5) * 0.012 * scale,
            pPos[1] + (rand() - 0.5) * 0.012 * scale,
            pPos[2] + (rand() - 0.5) * 0.012 * scale,
            col[0], col[1], col[2], 0.9 + rand() * 0.5, 0.6 + t * 0.35
          );
        }
        prev = pPos;
      }
      // Bright glowing golden pollen anther tip
      for (let a = 0; a < Math.floor(28 * densityScale); a++) {
        pushPoint(
          prev[0] + (rand() - 0.5) * 0.055 * scale,
          prev[1] + (rand() - 0.5) * 0.045 * scale,
          prev[2] + (rand() - 0.5) * 0.055 * scale,
          1.0, 0.86 + rand() * 0.14, 0.14, 1.35 + rand() * 0.6, 0.9
        );
      }
    }
  }
}

function stampSunflower(c, center, axisDir, scale = 1.0, densityScale = 1.0) {
  const { rand, pushPoint, pushLine } = c;
  const { forward, right, up } = makeBasis(axisDir);

  const discRad = 0.52 * scale;
  const seedCount = Math.floor(3800 * densityScale);
  // Fibonacci golden-angle seed core
  for (let i = 0; i < seedCount; i++) {
    const t = i / seedCount;
    const r = discRad * Math.sqrt(t);
    const theta = i * GOLDEN_ANGLE;
    const domeZ = Math.cos(Math.sqrt(t) * Math.PI * 0.45) * 0.11 * scale;
    const pos = vAdd(
      center,
      vAdd(
        vScale(right, Math.cos(theta) * r),
        vAdd(vScale(up, Math.sin(theta) * r), vScale(forward, domeZ))
      )
    );
    // Deep espresso/chocolate core -> warm bronze -> golden pollen ring
    let col;
    if (t < 0.45) {
      col = mixColor([0.16, 0.07, 0.02], [0.36, 0.16, 0.03], t / 0.45);
    } else if (t < 0.82) {
      col = mixColor([0.36, 0.16, 0.03], [0.76, 0.44, 0.05], (t - 0.45) / 0.37);
    } else {
      col = mixColor([0.76, 0.44, 0.05], [1.0, 0.78, 0.08], (t - 0.82) / 0.18);
    }
    pushPoint(pos[0], pos[1], pos[2], col[0], col[1], col[2], 0.85 + rand() * 0.55, 0.3 + t * 0.25);
  }

  // Two staggered rings of golden ray petals
  const numPetals = 36;
  const ptsPerPetal = Math.floor(310 * densityScale);
  for (let p = 0; p < numPetals; p++) {
    const ring = p % 2;
    const phi = (p / numPetals) * Math.PI * 2;
    const radDir = vAdd(vScale(right, Math.cos(phi)), vScale(up, Math.sin(phi)));
    const sideDir = vAdd(vScale(right, -Math.sin(phi)), vScale(up, Math.cos(phi)));
    const pLen = (ring === 0 ? 0.84 : 0.78) * scale;
    const pW = (ring === 0 ? 0.145 : 0.135) * scale;
    const tilt = ring === 0 ? 0.02 : 0.08;

    const evalRay = (u, v) => {
      const wEnv = Math.sin(Math.pow(u, 0.55) * Math.PI) * (1 - u * 0.15);
      const r = discRad * 0.92 + u * pLen;
      const arch = Math.sin(u * Math.PI * 0.75) * 0.06 * scale - Math.pow(u, 2.0) * (ring === 0 ? 0.16 : 0.08) * scale + u * tilt * scale;
      const pos = vAdd(
        center,
        vAdd(
          vScale(radDir, r),
          vAdd(vScale(sideDir, v * pW * wEnv), vScale(forward, arch))
        )
      );
      // Warm saffron/orange-gold base -> vivid sunny yellow -> bright canary tip
      const col = u < 0.3
        ? mixColor([0.92, 0.45, 0.02], [1.0, 0.74, 0.04], u / 0.3)
        : mixColor([1.0, 0.74, 0.04], [1.0, 0.92, 0.22], (u - 0.3) / 0.7);
      return { pos, col };
    };

    for (let i = 0; i < ptsPerPetal; i++) {
      const u = Math.pow(rand(), 0.78);
      const v = rand() * 2 - 1;
      const { pos, col } = evalRay(u, v);
      pushPoint(pos[0], pos[1], pos[2], col[0], col[1], col[2], 0.8 + rand() * 0.65, 0.45 + u * 0.45);
    }

    let prevL = evalRay(0.05, -0.9).pos;
    let prevR = evalRay(0.05, 0.9).pos;
    let prevM = evalRay(0.05, 0).pos;
    for (let s = 1; s <= 10; s++) {
      const u = s / 10;
      const l = evalRay(u, -0.95);
      const r = evalRay(u, 0.95);
      const m = evalRay(u, 0);
      pushLine(prevL[0], prevL[1], prevL[2], l.pos[0], l.pos[1], l.pos[2], l.col[0], l.col[1], l.col[2], l.col[0], l.col[1], l.col[2], 0.5 + u * 0.35);
      pushLine(prevR[0], prevR[1], prevR[2], r.pos[0], r.pos[1], r.pos[2], r.col[0], r.col[1], r.col[2], r.col[0], r.col[1], r.col[2], 0.5 + u * 0.35);
      pushLine(prevM[0], prevM[1], prevM[2], m.pos[0], m.pos[1], m.pos[2], m.col[0], m.col[1], m.col[2], m.col[0], m.col[1], m.col[2], 0.5 + u * 0.35);
      prevL = l.pos;
      prevR = r.pos;
      prevM = m.pos;
    }
  }
}

function stampHydrangea(c, center, radius = 0.92, palette = 'sky', densityScale = 1.0) {
  const { rand, pushPoint, pushLine } = c;
  const palettes = {
    sky: { base: [0.16, 0.56, 0.96], tip: [0.58, 0.86, 1.0], eye: [0.92, 0.98, 1.0] },
    lavender: { base: [0.46, 0.38, 0.94], tip: [0.78, 0.72, 1.0], eye: [0.96, 0.92, 1.0] },
    pink: { base: [0.92, 0.38, 0.62], tip: [1.0, 0.74, 0.86], eye: [1.0, 0.94, 0.97] },
  };
  const pal = palettes[palette] || palettes.sky;

  const floretCount = 52;
  const ptsPerFloret = Math.floor(320 * densityScale);

  for (let f = 0; f < floretCount; f++) {
    // Fibonacci hemisphere distribution (top 72% of globe)
    const t = f / (floretCount - 1);
    const yLocal = 1 - t * 1.15;
    const rHoriz = Math.sqrt(Math.max(0, 1 - yLocal * yLocal));
    const phi = f * GOLDEN_ANGLE;
    const normal = vNorm([Math.cos(phi) * rHoriz, yLocal + 0.15, Math.sin(phi) * rHoriz]);
    const fCenter = vAdd(center, vScale(normal, radius * (0.88 + rand() * 0.15)));
    const { right, up } = makeBasis(normal);

    // Inner stemlet
    pushLine(center[0], center[1], center[2], fCenter[0], fCenter[1], fCenter[2], 0.12, 0.52, 0.22, pal.base[0], pal.base[1], pal.base[2], 0.3);

    const floretR = radius * (0.21 + rand() * 0.05);
    const rotOffset = rand() * Math.PI * 2;

    // 4 rounded sepals per floret
    for (let p = 0; p < 4; p++) {
      const a = rotOffset + (p / 4) * Math.PI * 2;
      const pDir = vAdd(vScale(right, Math.cos(a)), vScale(up, Math.sin(a)));
      const sDir = vAdd(vScale(right, -Math.sin(a)), vScale(up, Math.cos(a)));
      const pts = Math.floor(ptsPerFloret / 4);
      for (let i = 0; i < pts; i++) {
        const u = Math.pow(rand(), 0.72);
        const v = (rand() * 2 - 1);
        const w = Math.sin(Math.pow(u, 0.55) * Math.PI) * floretR * 0.62;
        const pos = vAdd(
          fCenter,
          vAdd(
            vScale(pDir, u * floretR),
            vAdd(vScale(sDir, v * w), vScale(normal, (1 - u * 0.4) * 0.04 * radius))
          )
        );
        const col = mixColor(pal.base, pal.tip, u * 0.75 + rand() * 0.25);
        pushPoint(pos[0], pos[1], pos[2], col[0], col[1], col[2], 0.9 + rand() * 0.65, 0.35 + t * 0.5);
      }

      // Soft curved petal outline
      let prevP = fCenter;
      for (let s = 1; s <= 5; s++) {
        const angArc = (s / 5) * Math.PI;
        const uA = Math.sin(angArc * 0.5);
        const vA = Math.cos(angArc);
        const w = Math.sin(Math.pow(uA, 0.55) * Math.PI) * floretR * 0.6;
        const arcPos = vAdd(fCenter, vAdd(vScale(pDir, uA * floretR), vScale(sDir, vA * w)));
        pushLine(prevP[0], prevP[1], prevP[2], arcPos[0], arcPos[1], arcPos[2], pal.base[0], pal.base[1], pal.base[2], pal.tip[0], pal.tip[1], pal.tip[2], 0.5);
        prevP = arcPos;
      }
    }

    // Glowing eye center
    for (let e = 0; e < 6; e++) {
      pushPoint(
        fCenter[0] + (rand() - 0.5) * 0.03,
        fCenter[1] + (rand() - 0.5) * 0.03,
        fCenter[2] + (rand() - 0.5) * 0.03,
        pal.eye[0], pal.eye[1], pal.eye[2], 1.25, 0.65
      );
    }
  }
}

/* ------------------------------------------------------------------
   Individual Flower & Bouquet Generators (7 total)
------------------------------------------------------------------- */

function buildLily() {
  const c = createCollector(101);
  const blooms = [
    { base: [0.0, -2.5, 0.0], ctrl1: [-0.15, -1.0, 0.1], ctrl2: [-0.45, 0.35, 0.2], head: [-0.55, 1.35, 0.25], dir: [-0.28, 0.85, 0.45], s: 1.02 },
    { base: [0.06, -2.5, -0.05], ctrl1: [0.22, -1.1, -0.05], ctrl2: [0.62, 0.15, 0.12], head: [0.82, 0.92, 0.22], dir: [0.52, 0.72, 0.46], s: 0.96 },
    { base: [-0.05, -2.5, -0.08], ctrl1: [-0.08, -1.2, -0.25], ctrl2: [0.05, 0.1, -0.52], head: [0.15, 0.52, -0.58], dir: [0.08, 0.78, -0.62], s: 0.9 },
  ];

  for (const b of blooms) {
    c.addStem(b.base, b.ctrl1, b.ctrl2, b.head, 0.055, 0.032, 38, 8);
    stampStargazerLily(c, b.head, b.dir, b.s, 1.0);
    // Arching lance leaves along stem
    const mid1 = evalBezier(b.base, b.ctrl1, b.ctrl2, b.head, 0.32);
    const mid2 = evalBezier(b.base, b.ctrl1, b.ctrl2, b.head, 0.58);
    c.addLeaf(mid1, [b.dir[0] * 0.8 - 0.5, 0.7, 0.4], 1.25, 0.22, 0.32, 260);
    c.addLeaf(mid2, [b.dir[0] * 0.8 + 0.5, 0.65, -0.35], 1.15, 0.2, 0.35, 240);
  }

  // Two closed pink-green lily buds at top
  const buds = [
    { head: [-0.05, 2.05, -0.15], dir: [-0.1, 0.96, 0.15] },
    { head: [0.55, 1.72, -0.22], dir: [0.25, 0.92, -0.1] },
  ];
  for (const bud of buds) {
    c.addStem([0, -2.5, 0], [0, -0.8, -0.1], [bud.head[0] * 0.6, 0.7, -0.15], bud.head, 0.04, 0.025, 30, 6);
    const { forward, right, up } = makeBasis(bud.dir);
    for (let i = 0; i < 650; i++) {
      const u = c.rand();
      const ang = c.rand() * Math.PI * 2;
      const r = 0.15 * Math.sin(u * Math.PI) * (1 - u * 0.25);
      const pos = vAdd(bud.head, vAdd(vScale(forward, u * 0.72), vAdd(vScale(right, Math.cos(ang) * r), vScale(up, Math.sin(ang) * r))));
      const col = mixColor([0.36, 0.78, 0.28], [0.95, 0.35, 0.62], Math.pow(u, 0.7));
      c.pushPoint(pos[0], pos[1], pos[2], col[0], col[1], col[2], 0.9, 0.4 + u * 0.4);
    }
  }

  return c.finalize();
}

function buildRose() {
  const c = createCollector(202);
  const roses = [
    { base: [0.0, -2.5, 0.0], ctrl1: [-0.08, -1.0, 0.04], ctrl2: [-0.1, 0.2, 0.1], head: [-0.05, 1.15, 0.12], dir: [-0.06, 0.85, 0.52], s: 1.05, pal: 'crimson' },
    { base: [-0.06, -2.5, -0.04], ctrl1: [-0.25, -1.05, 0.08], ctrl2: [-0.55, 0.0, 0.18], head: [-0.72, 0.55, 0.24], dir: [-0.42, 0.72, 0.55], s: 0.96, pal: 'blush' },
    { base: [0.06, -2.5, -0.06], ctrl1: [0.24, -1.1, -0.04], ctrl2: [0.54, -0.05, -0.06], head: [0.72, 0.48, -0.08], dir: [0.42, 0.76, 0.48], s: 0.94, pal: 'deep' },
  ];

  for (const r of roses) {
    c.addStem(r.base, r.ctrl1, r.ctrl2, r.head, 0.055, 0.032, 40, 8);
    stampRose(c, r.head, r.dir, r.s, 1.0, r.pal);
    const l1 = evalBezier(r.base, r.ctrl1, r.ctrl2, r.head, 0.35);
    const l2 = evalBezier(r.base, r.ctrl1, r.ctrl2, r.head, 0.58);
    c.addLeaf(l1, [r.dir[0] - 0.65, 0.45, 0.45], 0.82, 0.28, 0.25, 240);
    c.addLeaf(l2, [r.dir[0] + 0.65, 0.42, -0.35], 0.78, 0.26, 0.28, 220);
  }
  return c.finalize();
}

function buildSpiderLily() {
  const c = createCollector(303);
  const clusters = [
    { base: [0.0, -2.55, 0.0], ctrl1: [-0.05, -1.0, 0.05], ctrl2: [-0.1, 0.35, 0.08], head: [-0.05, 0.95, 0.08], dir: [0.0, 0.98, 0.18], s: 0.92, d: 1.0 },
    { base: [0.05, -2.55, -0.05], ctrl1: [0.18, -1.1, -0.05], ctrl2: [0.42, 0.1, -0.12], head: [0.58, 0.48, -0.16], dir: [0.35, 0.92, -0.15], s: 0.74, d: 0.72 },
  ];
  for (const sp of clusters) {
    c.addStem(sp.base, sp.ctrl1, sp.ctrl2, sp.head, 0.052, 0.03, 42, 8);
    stampSpiderLily(c, sp.head, sp.dir, sp.s, sp.d);
  }
  // Slender strap leaves at base
  for (let l = 0; l < 7; l++) {
    const a = (l / 7) * Math.PI * 2;
    c.addLeaf([Math.cos(a) * 0.06, -2.2, Math.sin(a) * 0.06], [Math.cos(a) * 0.7, 0.75, Math.sin(a) * 0.7], 1.35, 0.13, 0.35, 180);
  }
  return c.finalize();
}

function buildSunflower() {
  const c = createCollector(404);
  const heads = [
    { base: [0.0, -2.55, 0.0], ctrl1: [-0.05, -1.0, 0.04], ctrl2: [-0.08, 0.35, 0.1], head: [-0.05, 1.08, 0.16], dir: [-0.06, 0.32, 0.94], s: 0.84 },
    { base: [-0.06, -2.55, -0.04], ctrl1: [-0.28, -1.0, 0.04], ctrl2: [-0.68, 0.0, 0.12], head: [-0.88, 0.38, 0.18], dir: [-0.36, 0.25, 0.90], s: 0.72 },
    { base: [0.06, -2.55, -0.04], ctrl1: [0.28, -1.05, -0.02], ctrl2: [0.65, -0.15, 0.04], head: [0.86, 0.18, 0.1], dir: [0.38, 0.24, 0.89], s: 0.70 },
  ];

  for (const h of heads) {
    c.addStem(h.base, h.ctrl1, h.ctrl2, h.head, 0.072, 0.046, 40, 10, [0.08, 0.44, 0.12], [0.22, 0.76, 0.24]);
    stampSunflower(c, h.head, h.dir, h.s, 1.0);
    const l1 = evalBezier(h.base, h.ctrl1, h.ctrl2, h.head, 0.38);
    const l2 = evalBezier(h.base, h.ctrl1, h.ctrl2, h.head, 0.62);
    c.addLeaf(l1, [h.head[0] - 0.75, 0.35, 0.3], 0.95, 0.42, 0.32, 260);
    c.addLeaf(l2, [h.head[0] + 0.75, 0.32, -0.2], 0.9, 0.4, 0.35, 240);
  }
  return c.finalize();
}

function buildLavender() {
  const c = createCollector(505);
  const stalkCount = 11;

  for (let s = 0; s < stalkCount; s++) {
    const ring = s === 0 ? 0 : (s < 5 ? 1 : 2);
    const angle = (s / (stalkCount - 1)) * Math.PI * 2 * 1.618;
    const spread = ring === 0 ? 0.08 : (ring === 1 ? 0.42 : 0.78);
    const topX = Math.cos(angle) * spread;
    const topZ = Math.sin(angle) * spread * 0.75;
    const topY = 1.85 - ring * 0.22 + (c.rand() - 0.5) * 0.25;

    const base = [topX * 0.12, -2.55, topZ * 0.12];
    const ctrl1 = [topX * 0.28, -0.9, topZ * 0.28];
    const ctrl2 = [topX * 0.72, 0.4, topZ * 0.72];
    const head = [topX, topY, topZ];

    c.addStem(base, ctrl1, ctrl2, head, 0.036, 0.018, 36, 6, [0.08, 0.45, 0.16], [0.26, 0.78, 0.34]);

    // Slender lower leaves
    const leafAnchor = evalBezier(base, ctrl1, ctrl2, head, 0.28);
    c.addLeaf(leafAnchor, [topX * 1.1 + 0.35, 0.85, topZ * 1.1], 0.95, 0.09, 0.18, 120);

    // Conical spike of whorled florets along upper 1.15 units
    const spikeLen = 1.25;
    const whorls = 12;
    for (let w = 0; w < whorls; w++) {
      const wt = w / (whorls - 1);
      const tPos = 1 - wt * 0.36;
      const wCenter = evalBezier(base, ctrl1, ctrl2, head, tPos);
      // Extend spike above head slightly
      const spikeCenter = [
        wCenter[0] + topX * (1 - wt) * 0.08,
        wCenter[1] + (1 - wt) * spikeLen * 0.35 - 0.2,
        wCenter[2] + topZ * (1 - wt) * 0.08,
      ];
      const whorlR = (0.045 + Math.sin(wt * Math.PI * 0.92) * 0.14);
      const floretsInWhorl = 6;
      for (let f = 0; f < floretsInWhorl; f++) {
        const fa = (f / floretsInWhorl) * Math.PI * 2 + w * 0.52;
        const fx = spikeCenter[0] + Math.cos(fa) * whorlR;
        const fy = spikeCenter[1] + (c.rand() - 0.5) * 0.05;
        const fz = spikeCenter[2] + Math.sin(fa) * whorlR;

        // Color gradient: royal purple base -> vibrant violet -> pastel lilac tip
        const c1 = [0.38, 0.14, 0.78];
        const c2 = [0.58, 0.34, 0.96];
        const c3 = [0.82, 0.68, 1.0];
        const col = wt > 0.5
          ? mixColor(c2, c1, (wt - 0.5) * 2)
          : mixColor(c3, c2, wt * 2);

        c.pushLine(spikeCenter[0], spikeCenter[1], spikeCenter[2], fx, fy, fz, col[0] * 0.8, col[1] * 0.8, col[2], col[0], col[1], col[2], 0.4 + (1 - wt) * 0.45);
        for (let k = 0; k < 55; k++) {
          const jx = fx + (c.rand() - 0.5) * 0.075;
          const jy = fy + (c.rand() - 0.5) * 0.095;
          const jz = fz + (c.rand() - 0.5) * 0.075;
          c.pushPoint(jx, jy, jz, col[0], col[1], col[2], 0.85 + c.rand() * 0.65, 0.45 + (1 - wt) * 0.45);
        }
      }
    }
  }
  return c.finalize();
}

function buildHydrangea() {
  const c = createCollector(606);
  const globes = [
    { base: [-0.04, -2.55, 0.0], ctrl1: [-0.22, -1.0, 0.08], ctrl2: [-0.5, 0.1, 0.14], head: [-0.6, 0.62, 0.16], r: 0.84, pal: 'sky' },
    { base: [0.04, -2.55, -0.02], ctrl1: [0.24, -1.0, 0.05], ctrl2: [0.54, 0.15, 0.1], head: [0.64, 0.72, 0.12], r: 0.82, pal: 'pink' },
    { base: [0.0, -2.55, -0.06], ctrl1: [0.0, -1.1, -0.22], ctrl2: [0.02, 0.25, -0.38], head: [0.04, 1.15, -0.36], r: 0.80, pal: 'lavender' },
  ];

  for (const g of globes) {
    c.addStem(g.base, g.ctrl1, g.ctrl2, g.head, 0.068, 0.045, 36, 8);
    stampHydrangea(c, g.head, g.r, g.pal, 1.0);
    const l1 = evalBezier(g.base, g.ctrl1, g.ctrl2, g.head, 0.42);
    c.addLeaf(l1, [g.head[0] * 1.1, 0.45, g.head[2] + 0.5], 1.15, 0.52, 0.28, 300);
  }
  return c.finalize();
}

function buildMixedBouquet() {
  const c = createCollector(707);

  // Hand-tied gather waist around (0, -1.0, 0)
  const items = [
    // Spider lily top-left
    { type: 'spider', base: [0.06, -2.5, 0.0], ctrl1: [-0.05, -1.1, 0.0], ctrl2: [-0.58, 0.05, 0.05], head: [-0.88, 0.95, 0.05], dir: [-0.25, 0.95, 0.18], s: 0.74, d: 0.72 },
    // Sunflower top-right
    { type: 'sunflower', base: [-0.08, -2.5, -0.04], ctrl1: [0.06, -1.1, 0.02], ctrl2: [0.46, 0.1, 0.12], head: [0.56, 1.05, 0.16], dir: [0.22, 0.35, 0.91], s: 0.76, d: 0.78 },
    // Sky-blue Hydrangea mid-right
    { type: 'hydrangea', base: [-0.04, -2.5, 0.04], ctrl1: [0.08, -1.1, 0.08], ctrl2: [0.64, -0.15, 0.2], head: [0.92, 0.25, 0.25], r: 0.72, pal: 'sky', d: 0.75 },
    // Stargazer Lily center-left
    { type: 'lily', base: [0.04, -2.5, 0.05], ctrl1: [-0.02, -1.1, 0.12], ctrl2: [-0.22, -0.1, 0.28], head: [-0.28, 0.22, 0.42], dir: [-0.15, 0.38, 0.91], s: 0.82, d: 0.78 },
    // Crimson Rose lower-left
    { type: 'rose', base: [0.08, -2.5, 0.06], ctrl1: [0.02, -1.1, 0.15], ctrl2: [-0.52, -0.45, 0.36], head: [-0.68, -0.2, 0.48], dir: [-0.38, 0.52, 0.76], s: 0.94, pal: 'crimson', d: 0.75 },
    // Blush Rose lower-center-right
    { type: 'rose', base: [-0.06, -2.5, 0.08], ctrl1: [0.0, -1.1, 0.18], ctrl2: [0.25, -0.5, 0.42], head: [0.35, -0.35, 0.56], dir: [0.18, 0.48, 0.86], s: 0.96, pal: 'blush', d: 0.75 },
  ];

  for (const item of items) {
    c.addStem(item.base, item.ctrl1, item.ctrl2, item.head, 0.052, 0.032, 34, 7);
    if (item.type === 'spider') stampSpiderLily(c, item.head, item.dir, item.s, item.d);
    if (item.type === 'sunflower') stampSunflower(c, item.head, item.dir, item.s, item.d);
    if (item.type === 'hydrangea') stampHydrangea(c, item.head, item.r, item.pal, item.d);
    if (item.type === 'lily') stampStargazerLily(c, item.head, item.dir, item.s, item.d);
    if (item.type === 'rose') stampRose(c, item.head, item.dir, item.s, item.d, item.pal);
  }

  // Framing bouquet foliage collar
  const foliageDirs = [
    [-0.95, 0.35, -0.2],
    [0.95, 0.25, -0.25],
    [-0.75, 0.15, 0.55],
    [0.75, 0.1, 0.55],
    [0.0, 0.65, -0.65],
  ];
  for (const fd of foliageDirs) {
    c.addLeaf([0, -0.78, 0.05], fd, 1.25, 0.34, 0.25, 220);
  }

  return c.finalize();
}

const BUILDERS = {
  lily: buildLily,
  rose: buildRose,
  'spider-lily': buildSpiderLily,
  sunflower: buildSunflower,
  lavender: buildLavender,
  hydrangea: buildHydrangea,
  'mixed-bouquet': buildMixedBouquet,
};

const CACHE = new Map();

export function getFlowerData(id) {
  if (CACHE.has(id)) return CACHE.get(id);
  const builder = BUILDERS[id] || buildMixedBouquet;
  const data = builder();
  CACHE.set(id, data);
  return data;
}
