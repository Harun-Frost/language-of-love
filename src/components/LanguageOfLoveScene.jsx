import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LANGUAGES, TOTAL_SENTENCES } from '../data/languages.js';

const STAGES = [
  { id: 'bud', label: 'bud', startSec: 0.0 },
  { id: 'stem', label: 'stem', startSec: 4.0 },
  { id: 'bloom', label: 'bloom', startSec: 7.0 },
  { id: 'quote', label: 'quote', startSec: 17.5 },
];

const COLS = 6;
const ROWS = 20;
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

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function vNorm(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function createLanguageAtlas(maxTexSize) {
  const useLarge = maxTexSize >= 4096;
  const width = useLarge ? 4096 : 2048;
  const height = useLarge ? 2048 : 1024;
  const cellW = width / COLS;
  const cellH = height / ROWS;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';

  const baseFontPx = Math.floor(cellH * 0.56);
  const maxTextW = cellW * 0.88;
  const aspects = new Float32Array(LANGUAGES.length);

  LANGUAGES.forEach((item, idx) => {
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    const cx = (col + 0.5) * cellW;
    const cy = (row + 0.5) * cellH;

    let fontPx = baseFontPx;
    const fontFamily = '"Inter", "Noto Sans", "Noto Sans CJK SC", "Noto Sans Devanagari", "Noto Sans Arabic", "Segoe UI", system-ui, sans-serif';
    ctx.font = `500 ${fontPx}px ${fontFamily}`;
    let measured = ctx.measureText(item.text).width;
    if (measured > maxTextW && measured > 0) {
      fontPx = Math.max(12, Math.floor(fontPx * (maxTextW / measured)));
      ctx.font = `500 ${fontPx}px ${fontFamily}`;
      measured = ctx.measureText(item.text).width;
    }

    ctx.fillText(item.text, cx, cy + 1);
    aspects[idx] = Math.max(1.8, Math.min(8.0, (measured + cellH * 0.28) / cellH));
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.flipY = true;
  texture.premultiplyAlpha = false;
  texture.needsUpdate = true;

  return { texture, aspects };
}

function buildFlowerInstances(aspects) {
  const count = TOTAL_SENTENCES;
  const rand = mulberry32(20261214);

  const aStartPos = new Float32Array(count * 3);
  const aBudPos = new Float32Array(count * 3);
  const aBloomPos = new Float32Array(count * 3);

  const aBudRight = new Float32Array(count * 3);
  const aBudUp = new Float32Array(count * 3);
  const aBloomRight = new Float32Array(count * 3);
  const aBloomUp = new Float32Array(count * 3);

  const aColor = new Float32Array(count * 3);
  const aCell = new Float32Array(count * 2);
  const aScale = new Float32Array(count * 2); // [width, height]
  const aMeta = new Float32Array(count * 2); // [part (0=petal, 1=stem, 2=core), delay]

  const stemCount = 2200;
  const coreCount = 350;
  const petalCount = count - stemCount - coreCount;

  let idx = 0;

  // 1) Stem & Sepals (part = 1)
  for (let i = 0; i < stemCount; i++, idx++) {
    const isSepal = i >= stemCount - 480;
    const langIdx = Math.floor(rand() * LANGUAGES.length);
    const colIdx = langIdx % COLS;
    const rowIdx = Math.floor(langIdx / COLS);

    let bx, by, bz;
    let rx, ry, rz;
    let ux, uy, uz;

    if (!isSepal) {
      const t = i / (stemCount - 480);
      const y = -4.5 + t * 4.35;
      const swayX = Math.sin(t * Math.PI * 1.15) * 0.22 - t * 0.08;
      const swayZ = Math.cos(t * Math.PI * 0.9) * 0.14;
      const rad = mix(0.24, 0.16, t) * (0.7 + rand() * 0.5);
      const theta = rand() * Math.PI * 2;
      bx = swayX + Math.cos(theta) * rad;
      by = y;
      bz = swayZ + Math.sin(theta) * rad;

      const tVec = vNorm(-Math.sin(theta), 0.15, Math.cos(theta));
      rx = tVec[0];
      ry = tVec[1];
      rz = tVec[2];
      ux = 0;
      uy = 1;
      uz = 0;
    } else {
      const sepalIdx = i % 6;
      const u = rand();
      const v = rand() * 2 - 1;
      const phi = (sepalIdx / 6) * Math.PI * 2 + 0.2;
      const reach = u * 1.15;
      const flare = 0.25 + Math.pow(u, 1.3) * 0.72;
      const drop = -0.22 + Math.sin(u * Math.PI * 0.7) * 0.28 - u * 0.18;
      const w = Math.sin(u * Math.PI) * 0.24 * v;

      bx = Math.cos(phi) * flare + (-Math.sin(phi)) * w;
      by = drop + reach * 0.12;
      bz = Math.sin(phi) * flare + Math.cos(phi) * w;

      const rVec = vNorm(Math.cos(phi), 0.35, Math.sin(phi));
      const uVec = vNorm(-Math.sin(phi), 0.15, Math.cos(phi));
      rx = rVec[0];
      ry = rVec[1];
      rz = rVec[2];
      ux = uVec[0];
      uy = uVec[1];
      uz = uVec[2];
    }

    // Scattered horizontal start stream
    aStartPos[idx * 3 + 0] = (rand() * 2 - 1) * 11.5;
    aStartPos[idx * 3 + 1] = -5.5 + rand() * 6.5;
    aStartPos[idx * 3 + 2] = (rand() * 2 - 1) * 9.5;

    aBudPos[idx * 3 + 0] = bx;
    aBudPos[idx * 3 + 1] = by;
    aBudPos[idx * 3 + 2] = bz;

    aBloomPos[idx * 3 + 0] = bx;
    aBloomPos[idx * 3 + 1] = by;
    aBloomPos[idx * 3 + 2] = bz;

    aBudRight[idx * 3 + 0] = rx;
    aBudRight[idx * 3 + 1] = ry;
    aBudRight[idx * 3 + 2] = rz;
    aBudUp[idx * 3 + 0] = ux;
    aBudUp[idx * 3 + 1] = uy;
    aBudUp[idx * 3 + 2] = uz;

    aBloomRight[idx * 3 + 0] = rx;
    aBloomRight[idx * 3 + 1] = ry;
    aBloomRight[idx * 3 + 2] = rz;
    aBloomUp[idx * 3 + 0] = ux;
    aBloomUp[idx * 3 + 1] = uy;
    aBloomUp[idx * 3 + 2] = uz;

    const gMix = rand();
    aColor[idx * 3 + 0] = mix(0.14, 0.42, gMix);
    aColor[idx * 3 + 1] = mix(0.84, 1.0, gMix);
    aColor[idx * 3 + 2] = mix(0.45, 0.72, gMix);

    aCell[idx * 2 + 0] = colIdx;
    aCell[idx * 2 + 1] = rowIdx;

    const h = 0.085 + rand() * 0.045;
    aScale[idx * 2 + 0] = h * aspects[langIdx] * 0.85;
    aScale[idx * 2 + 1] = h;

    aMeta[idx * 2 + 0] = 1.0;
    aMeta[idx * 2 + 1] = rand() * 0.85;
  }

  // 2) Inner Turquoise/Mint Core Heart (part = 2)
  for (let i = 0; i < coreCount; i++, idx++) {
    const langIdx = Math.floor(rand() * LANGUAGES.length);
    const colIdx = langIdx % COLS;
    const rowIdx = Math.floor(langIdx / COLS);

    const t = i / coreCount;
    const theta = i * GOLDEN_ANGLE;
    const r = Math.sqrt(t) * 0.34;
    const y = -0.05 + (1 - t) * 0.32 + (rand() - 0.5) * 0.08;
    const px = Math.cos(theta) * r;
    const pz = Math.sin(theta) * r;

    aStartPos[idx * 3 + 0] = (rand() * 2 - 1) * 8.0;
    aStartPos[idx * 3 + 1] = (rand() * 2 - 1) * 4.5;
    aStartPos[idx * 3 + 2] = (rand() * 2 - 1) * 8.0;

    aBudPos[idx * 3 + 0] = px * 0.55;
    aBudPos[idx * 3 + 1] = y + 0.35;
    aBudPos[idx * 3 + 2] = pz * 0.55;

    aBloomPos[idx * 3 + 0] = px;
    aBloomPos[idx * 3 + 1] = y;
    aBloomPos[idx * 3 + 2] = pz;

    const rVec = vNorm(-Math.sin(theta), 0.1, Math.cos(theta));
    const uVec = vNorm(Math.cos(theta) * 0.35, 0.94, Math.sin(theta) * 0.35);
    aBudRight[idx * 3 + 0] = rVec[0];
    aBudRight[idx * 3 + 1] = rVec[1];
    aBudRight[idx * 3 + 2] = rVec[2];
    aBudUp[idx * 3 + 0] = uVec[0];
    aBudUp[idx * 3 + 1] = uVec[1];
    aBudUp[idx * 3 + 2] = uVec[2];

    aBloomRight[idx * 3 + 0] = rVec[0];
    aBloomRight[idx * 3 + 1] = rVec[1];
    aBloomRight[idx * 3 + 2] = rVec[2];
    aBloomUp[idx * 3 + 0] = uVec[0];
    aBloomUp[idx * 3 + 1] = uVec[1];
    aBloomUp[idx * 3 + 2] = uVec[2];

    aColor[idx * 3 + 0] = mix(0.24, 0.56, rand());
    aColor[idx * 3 + 1] = mix(0.92, 1.0, rand());
    aColor[idx * 3 + 2] = mix(0.72, 0.88, rand());

    aCell[idx * 2 + 0] = colIdx;
    aCell[idx * 2 + 1] = rowIdx;

    const h = 0.068 + rand() * 0.032;
    aScale[idx * 2 + 0] = h * aspects[langIdx] * 0.8;
    aScale[idx * 2 + 1] = h;

    aMeta[idx * 2 + 0] = 2.0;
    aMeta[idx * 2 + 1] = rand() * 0.5;
  }

  // 3) Multi-Layered Lush Rose/Peony Petals (part = 0)
  // Build ~112 sculpted petals across concentric layers
  const totalPetals = 112;
  const basePerPetal = Math.floor(petalCount / totalPetals);
  const remainder = petalCount - basePerPetal * totalPetals;

  for (let p = 0; p < totalPetals; p++) {
    const layerT = p / (totalPetals - 1); // 0 inner tight -> 1 outer wide
    const theta = p * GOLDEN_ANGLE;
    const pCount = basePerPetal + (p < remainder ? 1 : 0);

    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    for (let k = 0; k < pCount; k++, idx++) {
      const langIdx = Math.floor(rand() * LANGUAGES.length);
      const colIdx = langIdx % COLS;
      const rowIdx = Math.floor(langIdx / COLS);

      // u: 0 base -> 1 outer ruffled tip, v: -1..1 across petal width
      const u = Math.pow(rand(), 0.72);
      const v = rand() * 2 - 1;
      const widthEnv = Math.sin(Math.pow(u, 0.52) * Math.PI * 0.88) * 0.9 + 0.1;

      // --- BUD STATE: tall, tightly cupped glowing pink bud ---
      const budWrap = v * (0.78 - layerT * 0.16);
      const budPhi = theta + budWrap;
      const budR = (0.14 + layerT * 0.54) + Math.sin(u * Math.PI * 0.88) * (0.28 + layerT * 0.25) * widthEnv;
      const budH = -0.05 + u * (2.35 - layerT * 0.35);
      const budX = Math.cos(budPhi) * budR;
      const budZ = Math.sin(budPhi) * budR;
      const budY = budH;

      const bTangentR = vNorm(-Math.sin(budPhi), (rand() - 0.5) * 0.08, Math.cos(budPhi));
      const bTangentU = vNorm(Math.cos(budPhi) * 0.2, 0.98, Math.sin(budPhi) * 0.2);

      // --- BLOOM STATE: lush unfurled layered peony/carnation ---
      const bloomWrap = v * (0.58 - layerT * 0.16);
      const bloomPhi = theta + bloomWrap;
      const openAngle = mix(0.24, 1.36, Math.pow(layerT, 0.85)); // 0 upright -> ~78 deg outward
      const petalLen = mix(0.95, 3.05, Math.pow(layerT, 0.75));
      const notch = 1.0 - 0.12 * Math.pow(Math.abs(v), 2.4);
      const ruffle = Math.sin(v * 7.5 + p * 1.7) * 0.12 * Math.pow(u, 1.35) * (0.4 + layerT * 0.85);
      const cupCurve = Math.sin(u * Math.PI * 0.85) * 0.36 * (1 - layerT * 0.3);

      const radialDist = (0.12 + layerT * 0.38) + Math.sin(openAngle) * u * petalLen * notch + cupCurve * 0.3;
      const heightDist = -0.04 + Math.cos(openAngle) * u * petalLen * notch + cupCurve + ruffle - Math.pow(u, 2.3) * layerT * 0.55;

      const blX = Math.cos(bloomPhi) * radialDist;
      const blZ = Math.sin(bloomPhi) * radialDist;
      const blY = heightDist;

      // Tangent frame lying flat along the curved petal surface
      const rSpan = vNorm(-Math.sin(bloomPhi), 0.04 * Math.cos(v * 4.0), Math.cos(bloomPhi));
      const uSpan = vNorm(
        Math.cos(bloomPhi) * Math.sin(openAngle),
        Math.cos(openAngle) + 0.15,
        Math.sin(bloomPhi) * Math.sin(openAngle)
      );

      // --- START STATE: wide horizontal scattered text-streams ---
      const spreadX = (rand() * 2 - 1) * 18.0;
      const spreadY = -2.2 + rand() * 11.2;
      const spreadZ = (rand() * 2 - 1) * 14.5;

      aStartPos[idx * 3 + 0] = spreadX;
      aStartPos[idx * 3 + 1] = spreadY;
      aStartPos[idx * 3 + 2] = spreadZ;

      aBudPos[idx * 3 + 0] = budX;
      aBudPos[idx * 3 + 1] = budY;
      aBudPos[idx * 3 + 2] = budZ;

      aBloomPos[idx * 3 + 0] = blX;
      aBloomPos[idx * 3 + 1] = blY;
      aBloomPos[idx * 3 + 2] = blZ;

      aBudRight[idx * 3 + 0] = bTangentR[0];
      aBudRight[idx * 3 + 1] = bTangentR[1];
      aBudRight[idx * 3 + 2] = bTangentR[2];
      aBudUp[idx * 3 + 0] = bTangentU[0];
      aBudUp[idx * 3 + 1] = bTangentU[1];
      aBudUp[idx * 3 + 2] = bTangentU[2];

      aBloomRight[idx * 3 + 0] = rSpan[0];
      aBloomRight[idx * 3 + 1] = rSpan[1];
      aBloomRight[idx * 3 + 2] = rSpan[2];
      aBloomUp[idx * 3 + 0] = uSpan[0];
      aBloomUp[idx * 3 + 1] = uSpan[1];
      aBloomUp[idx * 3 + 2] = uSpan[2];

      // Deep rose-crimson inner folds -> luminous pink midbody -> soft pastel blush rims
      const colorT = clamp01(u * 0.68 + layerT * 0.36);
      let cr, cg, cb;
      if (colorT < 0.45) {
        const k2 = colorT / 0.45;
        cr = mix(0.68, 0.94, k2);
        cg = mix(0.09, 0.34, k2);
        cb = mix(0.32, 0.56, k2);
      } else {
        const k2 = (colorT - 0.45) / 0.55;
        cr = mix(0.94, 1.0, k2);
        cg = mix(0.34, 0.78, k2);
        cb = mix(0.56, 0.88, k2);
      }

      aColor[idx * 3 + 0] = cr;
      aColor[idx * 3 + 1] = cg;
      aColor[idx * 3 + 2] = cb;

      aCell[idx * 2 + 0] = colIdx;
      aCell[idx * 2 + 1] = rowIdx;

      const textH = mix(0.068, 0.135, layerT * 0.55 + u * 0.45) * (0.85 + rand() * 0.32);
      aScale[idx * 2 + 0] = textH * aspects[langIdx];
      aScale[idx * 2 + 1] = textH;

      aMeta[idx * 2 + 0] = 0.0;
      // Stagger convergence & bloom outward by layer + small randomness
      aMeta[idx * 2 + 1] = clamp01(layerT * 0.65 + rand() * 0.35);
    }
  }

  return {
    count,
    aStartPos,
    aBudPos,
    aBloomPos,
    aBudRight,
    aBudUp,
    aBloomRight,
    aBloomUp,
    aColor,
    aCell,
    aScale,
    aMeta,
  };
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aStartPos;
  attribute vec3 aBudPos;
  attribute vec3 aBloomPos;
  attribute vec3 aBudRight;
  attribute vec3 aBudUp;
  attribute vec3 aBloomRight;
  attribute vec3 aBloomUp;
  attribute vec3 aColor;
  attribute vec2 aCell;
  attribute vec2 aScale;
  attribute vec2 aMeta; // x: part (0 petal, 1 stem, 2 core), y: delay

  uniform float uGather;
  uniform float uStem;
  uniform float uBloom;
  uniform float uTime;
  uniform float uCols;
  uniform float uRows;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;

  float easeOutCubic(float t) {
    float f = 1.0 - clamp(t, 0.0, 1.0);
    return 1.0 - f * f * f;
  }

  float easeInOutCubic(float t) {
    t = clamp(t, 0.0, 1.0);
    return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  }

  void main() {
    float part = aMeta.x;
    float delay = aMeta.y;

    float gatherWindow = clamp((uGather - delay * 0.32) / 0.68, 0.0, 1.0);
    float gT = easeOutCubic(gatherWindow);

    float stemWindow = clamp((uStem - delay * 0.25) / 0.75, 0.0, 1.0);
    float sT = easeInOutCubic(stemWindow);

    float bloomWindow = clamp((uBloom - delay * 0.38) / 0.62, 0.0, 1.0);
    float bT = easeInOutCubic(bloomWindow);

    vec3 targetBase = mix(aStartPos, aBudPos, gT);
    vec3 centerPos = mix(targetBase, aBloomPos, bT);

    // Subtle living breeze
    float breath = sin(uTime * 1.15 + delay * 6.2831) * 0.025 * (0.3 + bT * 0.7);
    centerPos.y += breath;
    centerPos.x += cos(uTime * 0.85 + centerPos.y * 0.6) * 0.015 * bT;

    // Horizontal orientation in start cloud -> tangent orientation on bud/bloom
    vec3 flatRight = vec3(1.0, 0.0, 0.0);
    vec3 flatUp = vec3(0.0, 1.0, 0.0);

    vec3 petalRight = normalize(mix(aBudRight, aBloomRight, bT));
    vec3 petalUp = normalize(mix(aBudUp, aBloomUp, bT));

    vec3 rightVec = normalize(mix(flatRight, petalRight, gT));
    vec3 upVec = normalize(mix(flatUp, petalUp, gT));

    // Scale boost slightly during flying stream so wide text bars read clearly
    float streamStretch = mix(1.85, 1.0, gT);
    vec3 localOffset = rightVec * (position.x * aScale.x * streamStretch) + upVec * (position.y * aScale.y);
    vec3 worldPos = centerPos + localOffset;

    // Atlas UV mapping (canvas top row 0 corresponds to v = 1 - 1/uRows .. 1)
    float u0 = aCell.x / uCols;
    float u1 = (aCell.x + 1.0) / uCols;
    float vTop = 1.0 - aCell.y / uRows;
    float vBot = 1.0 - (aCell.y + 1.0) / uRows;
    vUv = vec2(mix(u0, u1, uv.x), mix(vBot, vTop, uv.y));

    vColor = aColor;

    // Stem brightens during stem stage; petals glow gently throughout
    if (part > 0.5 && part < 1.5) {
      vAlpha = mix(0.28, 0.92, sT) * smoothstep(0.0, 0.18, gT + 0.25);
    } else if (part >= 1.5) {
      vAlpha = mix(0.3, 0.96, bT) * smoothstep(0.0, 0.2, gT + 0.2);
    } else {
      vAlpha = mix(0.75, 0.95, gT);
    }

    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 tex = texture2D(uAtlas, vUv);
    float alpha = tex.a * vAlpha;
    if (alpha < 0.06) discard;
    vec3 col = vColor * (0.95 + tex.r * 0.22);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

export default function LanguageOfLoveScene() {
  const containerRef = useRef(null);
  const [sentenceCount, setSentenceCount] = useState(0);
  const [activeStage, setActiveStage] = useState('bud');
  const [showQuote, setShowQuote] = useState(false);

  const timelineRef = useRef({
    elapsed: 0,
    manualStage: null,
    userInteracted: false,
  });

  const handleStageSelect = useCallback((stageId) => {
    const found = STAGES.find((s) => s.id === stageId);
    if (!found) return;
    timelineRef.current.elapsed = found.startSec;
    timelineRef.current.manualStage = stageId;
    setActiveStage(stageId);
    if (stageId === 'bud') {
      setSentenceCount(0);
      setShowQuote(false);
    } else {
      setSentenceCount(TOTAL_SENTENCES);
      setShowQuote(stageId === 'quote');
    }
  }, []);

  const handleReplay = useCallback(() => {
    timelineRef.current.elapsed = 0;
    timelineRef.current.manualStage = null;
    timelineRef.current.userInteracted = false;
    setActiveStage('bud');
    setSentenceCount(0);
    setShowQuote(false);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 1);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.05,
      120
    );
    camera.position.set(0, 1.15, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.target.set(0, -0.35, 0);
    controls.minDistance = 0.85;
    controls.maxDistance = 24.0;
    controls.enablePan = true;

    const onControlStart = () => {
      timelineRef.current.userInteracted = true;
    };
    controls.addEventListener('start', onControlStart);

    const maxTexSize = renderer.capabilities.maxTextureSize || 4096;
    const { texture, aspects } = createLanguageAtlas(maxTexSize);
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const data = buildFlowerInstances(aspects);

    const baseGeo = new THREE.PlaneGeometry(1, 1);
    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseGeo.index;
    instGeo.attributes.position = baseGeo.attributes.position;
    instGeo.attributes.uv = baseGeo.attributes.uv;
    instGeo.instanceCount = data.count;

    instGeo.setAttribute('aStartPos', new THREE.InstancedBufferAttribute(data.aStartPos, 3));
    instGeo.setAttribute('aBudPos', new THREE.InstancedBufferAttribute(data.aBudPos, 3));
    instGeo.setAttribute('aBloomPos', new THREE.InstancedBufferAttribute(data.aBloomPos, 3));
    instGeo.setAttribute('aBudRight', new THREE.InstancedBufferAttribute(data.aBudRight, 3));
    instGeo.setAttribute('aBudUp', new THREE.InstancedBufferAttribute(data.aBudUp, 3));
    instGeo.setAttribute('aBloomRight', new THREE.InstancedBufferAttribute(data.aBloomRight, 3));
    instGeo.setAttribute('aBloomUp', new THREE.InstancedBufferAttribute(data.aBloomUp, 3));
    instGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(data.aColor, 3));
    instGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(data.aCell, 2));
    instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(data.aScale, 2));
    instGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(data.aMeta, 2));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: texture },
        uGather: { value: 0 },
        uStem: { value: 0 },
        uBloom: { value: 0 },
        uTime: { value: 0 },
        uCols: { value: COLS },
        uRows: { value: ROWS },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });

    const flowerMesh = new THREE.Mesh(instGeo, material);
    flowerMesh.frustumCulled = false;
    scene.add(flowerMesh);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();
    let lastShownCount = -1;
    let lastStage = 'bud';
    let lastQuote = false;

    const camTargetPos = new THREE.Vector3();
    const camLookTarget = new THREE.Vector3();

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const state = timelineRef.current;
      state.elapsed += dt;
      const t = state.elapsed;

      // Stage transitions:
      // 0..4s: bud (converge into bud)
      // 4..7s: stem (stem solidifies, camera glides closer)
      // 7..17.5s: bloom (petals unfurl + cinematic close-up sweep)
      // 17.5s+: quote (hero 3/4 view + gentle rotation + bottom quote)
      const gather = smoothstep(0.1, 3.8, t);
      const stem = smoothstep(3.6, 6.8, t);
      const bloom = smoothstep(6.8, 16.5, t);

      material.uniforms.uGather.value = gather;
      material.uniforms.uStem.value = stem;
      material.uniforms.uBloom.value = bloom;
      material.uniforms.uTime.value = now * 0.001;

      // Gentle auto-rotation once bloom starts
      if (t > 6.5) {
        flowerMesh.rotation.y += dt * 0.09;
      }

      // Sync React HUD state cleanly without unnecessary re-renders
      const curCount = t < 3.8
        ? Math.min(TOTAL_SENTENCES, Math.floor(smoothstep(0.0, 3.8, t) * TOTAL_SENTENCES))
        : TOTAL_SENTENCES;
      if (curCount !== lastShownCount) {
        lastShownCount = curCount;
        setSentenceCount(curCount);
      }

      let curStage = 'bud';
      if (t >= 17.5) curStage = 'quote';
      else if (t >= 7.0) curStage = 'bloom';
      else if (t >= 4.0) curStage = 'stem';

      if (curStage !== lastStage) {
        lastStage = curStage;
        setActiveStage(curStage);
      }

      const curQuote = t >= 17.5;
      if (curQuote !== lastQuote) {
        lastQuote = curQuote;
        setShowQuote(curQuote);
      }

      // Choreographed camera (yields cleanly if user grabs OrbitControls)
      if (!state.userInteracted) {
        if (t < 4.5) {
          camTargetPos.set(0, 1.0, 11.2);
          camLookTarget.set(0, -0.4, 0);
        } else if (t < 9.0) {
          const k = smoothstep(4.5, 9.0, t);
          camTargetPos.set(
            mix(0, 0.25, k),
            mix(1.0, 5.4, k),
            mix(11.2, 4.6, k)
          );
          camLookTarget.set(0, mix(-0.4, 0.5, k), 0);
        } else if (t < 13.5) {
          const k = smoothstep(9.0, 13.5, t);
          camTargetPos.set(
            mix(0.25, 0.0, k),
            mix(5.4, 3.1, k),
            mix(4.6, 2.35, k)
          );
          camLookTarget.set(0, mix(0.5, 0.45, k), 0);
        } else {
          const k = smoothstep(13.5, 17.5, t);
          camTargetPos.set(
            mix(0.0, 0.0, k),
            mix(3.1, 3.45, k),
            mix(2.35, 9.4, k)
          );
          camLookTarget.set(0, mix(0.45, -1.05, k), 0);
        }
        camera.position.lerp(camTargetPos, Math.min(1, dt * 2.2));
        controls.target.lerp(camLookTarget, Math.min(1, dt * 2.2));
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      baseGeo.dispose();
      instGeo.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="scene-root">
      <div ref={containerRef} className="canvas-mount" />

      {/* Top-left Video 1 HUD Counters */}
      <div className="lol-hud-top-left" aria-live="polite">
        <div className="lol-metric">
          <div className="lol-metric-label">sentences</div>
          <div className="lol-metric-value">
            <span className="lol-metric-num">{sentenceCount.toLocaleString()}</span>
            <span className="lol-metric-total"> / {TOTAL_SENTENCES.toLocaleString()}</span>
          </div>
        </div>
        <div className="lol-metric">
          <div className="lol-metric-label">languages</div>
          <div className="lol-metric-value">
            <span className="lol-metric-num">{LANGUAGES.length}</span>
            <span className="lol-metric-total"> / {LANGUAGES.length}</span>
          </div>
        </div>
      </div>

      {/* Bottom-center Quote */}
      <div className={`lol-quote ${showQuote ? 'visible' : ''}`}>
        <p>
          Love has no language,
          <br />
          yet every language knows how to express it.
        </p>
      </div>

      {/* Bottom-left Stage Controls */}
      <div className="lol-stage-bar">
        {STAGES.map((stage) => (
          <button
            key={stage.id}
            type="button"
            onClick={() => handleStageSelect(stage.id)}
            className={`lol-stage-btn ${activeStage === stage.id ? 'active' : ''}`}
          >
            <span className="lol-stage-dot">•</span>
            {stage.label}
          </button>
        ))}
        <button
          type="button"
          onClick={handleReplay}
          className="lol-stage-btn lol-replay-btn"
          title="Replay animation"
        >
          ↻ replay
        </button>
      </div>
    </div>
  );
}
