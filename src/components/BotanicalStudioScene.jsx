import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FLOWER_DEFS, POINT_COUNT, LINE_SEGMENTS, getFlowerData } from '../flowers/generators.js';

const POINT_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aFromPos;
  attribute vec3 aToPos;
  attribute vec3 aFromCol;
  attribute vec3 aToCol;
  attribute float aFromSize;
  attribute float aToSize;
  attribute float aDelay;

  uniform float uMorph;
  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  float easeInOutCubic(float t) {
    t = clamp(t, 0.0, 1.0);
    return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  }

  float easeOutCubic(float t) {
    float f = 1.0 - clamp(t, 0.0, 1.0);
    return 1.0 - f * f * f;
  }

  vec3 collapseCone(vec3 p, float swirlAmt) {
    float hNorm = clamp((p.y + 2.55) / 5.0, 0.0, 1.0);
    float radius = 0.03 + sin(hNorm * 3.14159) * 0.16;
    float angle = atan(p.z, p.x) + swirlAmt * (1.2 + hNorm * 1.8);
    float yCollapsed = mix(-2.45, 0.25, hNorm);
    return vec3(cos(angle) * radius, yCollapsed, sin(angle) * radius);
  }

  void main() {
    float localT = clamp((uMorph - aDelay * 0.24) / 0.76, 0.0, 1.0);

    vec3 pos;
    vec3 col;
    float sz;

    if (localT < 0.42) {
      float k = easeInOutCubic(localT / 0.42);
      vec3 budFrom = collapseCone(aFromPos, k * 2.2);
      pos = mix(aFromPos, budFrom, k);
      col = mix(aFromCol, aFromCol * 0.85 + vec3(0.12, 0.08, 0.08), k * 0.5);
      sz = mix(aFromSize, 0.85, k);
    } else {
      float k = easeOutCubic((localT - 0.42) / 0.58);
      vec3 budTo = collapseCone(aToPos, (1.0 - k) * 2.2);
      pos = mix(budTo, aToPos, k);
      col = mix(aFromCol * 0.65, aToCol, smoothstep(0.0, 0.45, k));
      sz = mix(0.85, aToSize, k);
    }

    // Gentle living botanical breeze
    float heightMask = clamp((pos.y + 2.5) / 4.5, 0.0, 1.0);
    pos.x += sin(uTime * 1.15 + pos.y * 0.9 + aDelay * 6.28) * 0.022 * heightMask;
    pos.z += cos(uTime * 0.9 + pos.x * 0.8 + aDelay * 4.0) * 0.018 * heightMask;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(1.0, -mvPosition.z);
    gl_PointSize = clamp((sz * 20.0 * uPixelRatio) / dist, 1.25, 11.0);

    vColor = col;
    vAlpha = 0.88;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const POINT_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float r2 = dot(uv, uv);
    if (r2 > 0.25) discard;
    float glow = exp(-r2 * 14.0);
    float core = smoothstep(0.14, 0.0, r2);
    vec3 col = vColor * (0.95 + core * 0.35);
    float alpha = glow * vAlpha;
    if (alpha < 0.03) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const LINE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aFromPos;
  attribute vec3 aToPos;
  attribute vec3 aFromCol;
  attribute vec3 aToCol;
  attribute float aDelay;

  uniform float uMorph;
  uniform float uTime;

  varying vec3 vColor;
  varying float vAlpha;

  float easeInOutCubic(float t) {
    t = clamp(t, 0.0, 1.0);
    return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  }

  float easeOutCubic(float t) {
    float f = 1.0 - clamp(t, 0.0, 1.0);
    return 1.0 - f * f * f;
  }

  vec3 collapseCone(vec3 p, float swirlAmt) {
    float hNorm = clamp((p.y + 2.55) / 5.0, 0.0, 1.0);
    float radius = 0.025 + sin(hNorm * 3.14159) * 0.14;
    float angle = atan(p.z, p.x) + swirlAmt * (1.2 + hNorm * 1.8);
    float yCollapsed = mix(-2.45, 0.25, hNorm);
    return vec3(cos(angle) * radius, yCollapsed, sin(angle) * radius);
  }

  void main() {
    float localT = clamp((uMorph - aDelay * 0.24) / 0.76, 0.0, 1.0);

    vec3 pos;
    vec3 col;
    float alphaFade;

    if (localT < 0.42) {
      float k = easeInOutCubic(localT / 0.42);
      vec3 budFrom = collapseCone(aFromPos, k * 2.2);
      pos = mix(aFromPos, budFrom, k);
      col = aFromCol;
      alphaFade = mix(0.42, 0.22, k);
    } else {
      float k = easeOutCubic((localT - 0.42) / 0.58);
      vec3 budTo = collapseCone(aToPos, (1.0 - k) * 2.2);
      pos = mix(budTo, aToPos, k);
      col = mix(aFromCol * 0.6, aToCol, smoothstep(0.0, 0.45, k));
      alphaFade = mix(0.22, 0.44, k);
    }

    float heightMask = clamp((pos.y + 2.5) / 4.5, 0.0, 1.0);
    pos.x += sin(uTime * 1.15 + pos.y * 0.9 + aDelay * 6.28) * 0.022 * heightMask;
    pos.z += cos(uTime * 0.9 + pos.x * 0.8 + aDelay * 4.0) * 0.018 * heightMask;

    vColor = col;
    vAlpha = alphaFade;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const LINE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    gl_FragColor = vec4(vColor, vAlpha);
  }
`;

function makeBudSeedData(target) {
  const fromPos = new Float32Array(POINT_COUNT * 3);
  const fromCol = new Float32Array(POINT_COUNT * 3);
  const fromSize = new Float32Array(POINT_COUNT);

  for (let i = 0; i < POINT_COUNT; i++) {
    const x = target.pointPos[i * 3 + 0];
    const y = target.pointPos[i * 3 + 1];
    const z = target.pointPos[i * 3 + 2];
    const hNorm = Math.max(0, Math.min(1, (y + 2.55) / 5.0));
    const r = 0.02 + Math.sin(hNorm * Math.PI) * 0.14;
    const ang = Math.atan2(z, x);
    fromPos[i * 3 + 0] = Math.cos(ang) * r;
    fromPos[i * 3 + 1] = -2.45 + hNorm * 2.7;
    fromPos[i * 3 + 2] = Math.sin(ang) * r;
    fromCol[i * 3 + 0] = target.pointCol[i * 3 + 0] * 0.7;
    fromCol[i * 3 + 1] = target.pointCol[i * 3 + 1] * 0.7;
    fromCol[i * 3 + 2] = target.pointCol[i * 3 + 2] * 0.7;
    fromSize[i] = 0.8;
  }

  const lineFromPos = new Float32Array(LINE_SEGMENTS * 6);
  const lineFromCol = new Float32Array(LINE_SEGMENTS * 6);
  for (let i = 0; i < LINE_SEGMENTS * 2; i++) {
    const x = target.linePos[i * 3 + 0];
    const y = target.linePos[i * 3 + 1];
    const z = target.linePos[i * 3 + 2];
    const hNorm = Math.max(0, Math.min(1, (y + 2.55) / 5.0));
    const r = 0.02 + Math.sin(hNorm * Math.PI) * 0.12;
    const ang = Math.atan2(z, x);
    lineFromPos[i * 3 + 0] = Math.cos(ang) * r;
    lineFromPos[i * 3 + 1] = -2.45 + hNorm * 2.7;
    lineFromPos[i * 3 + 2] = Math.sin(ang) * r;
    lineFromCol[i * 3 + 0] = target.lineCol[i * 3 + 0] * 0.6;
    lineFromCol[i * 3 + 1] = target.lineCol[i * 3 + 1] * 0.6;
    lineFromCol[i * 3 + 2] = target.lineCol[i * 3 + 2] * 0.6;
  }

  return { fromPos, fromCol, fromSize, lineFromPos, lineFromCol };
}

export default function BotanicalStudioScene() {
  const containerRef = useRef(null);
  const [selectedId, setSelectedId] = useState('mixed-bouquet');
  const controllerRef = useRef(null);

  const selectedDef = FLOWER_DEFS.find((d) => d.id === selectedId) || FLOWER_DEFS[6];

  const handleSelectFlower = useCallback((id) => {
    setSelectedId(id);
    if (controllerRef.current) {
      controllerRef.current.morphTo(id);
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 1);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      80
    );
    camera.position.set(0.0, 0.85, 8.9);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.05, 0);
    controls.minDistance = 2.5;
    controls.maxDistance = 16.0;

    let userInteracting = false;
    const onControlStart = () => {
      userInteracting = true;
    };
    const onControlEnd = () => {
      userInteracting = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    const initialData = getFlowerData('mixed-bouquet');
    const seedBud = makeBudSeedData(initialData);

    // Points Geometry
    const pointGeo = new THREE.BufferGeometry();
    pointGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(initialData.pointPos), 3));
    const aFromPos = new THREE.BufferAttribute(seedBud.fromPos, 3);
    const aToPos = new THREE.BufferAttribute(new Float32Array(initialData.pointPos), 3);
    const aFromCol = new THREE.BufferAttribute(seedBud.fromCol, 3);
    const aToCol = new THREE.BufferAttribute(new Float32Array(initialData.pointCol), 3);
    const aFromSize = new THREE.BufferAttribute(seedBud.fromSize, 1);
    const aToSize = new THREE.BufferAttribute(new Float32Array(initialData.pointSize), 1);
    const aDelay = new THREE.BufferAttribute(new Float32Array(initialData.pointDelay), 1);

    pointGeo.setAttribute('aFromPos', aFromPos);
    pointGeo.setAttribute('aToPos', aToPos);
    pointGeo.setAttribute('aFromCol', aFromCol);
    pointGeo.setAttribute('aToCol', aToCol);
    pointGeo.setAttribute('aFromSize', aFromSize);
    pointGeo.setAttribute('aToSize', aToSize);
    pointGeo.setAttribute('aDelay', aDelay);

    const pointMat = new THREE.ShaderMaterial({
      uniforms: {
        uMorph: { value: 0.44 },
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: POINT_VERTEX_SHADER,
      fragmentShader: POINT_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const pointsObj = new THREE.Points(pointGeo, pointMat);
    pointsObj.frustumCulled = false;

    // Lines Geometry
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(initialData.linePos), 3));
    const aLineFromPos = new THREE.BufferAttribute(seedBud.lineFromPos, 3);
    const aLineToPos = new THREE.BufferAttribute(new Float32Array(initialData.linePos), 3);
    const aLineFromCol = new THREE.BufferAttribute(seedBud.lineFromCol, 3);
    const aLineToCol = new THREE.BufferAttribute(new Float32Array(initialData.lineCol), 3);
    const aLineDelay = new THREE.BufferAttribute(new Float32Array(initialData.lineDelay), 1);

    lineGeo.setAttribute('aFromPos', aLineFromPos);
    lineGeo.setAttribute('aToPos', aLineToPos);
    lineGeo.setAttribute('aFromCol', aLineFromCol);
    lineGeo.setAttribute('aToCol', aLineToCol);
    lineGeo.setAttribute('aDelay', aLineDelay);

    const lineMat = new THREE.ShaderMaterial({
      uniforms: {
        uMorph: { value: 0.44 },
        uTime: { value: 0 },
      },
      vertexShader: LINE_VERTEX_SHADER,
      fragmentShader: LINE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const linesObj = new THREE.LineSegments(lineGeo, lineMat);
    linesObj.frustumCulled = false;

    const group = new THREE.Group();
    group.add(linesObj);
    group.add(pointsObj);
    scene.add(group);

    let morphProgress = 0.44;
    let morphStartTime = performance.now();
    let morphStartVal = 0.44;
    const morphDuration = 1150;
    let isInitial = true;

    controllerRef.current = {
      morphTo(id) {
        const nextData = getFlowerData(id);

        // Snapshot current target as next source
        aFromPos.array.set(aToPos.array);
        aFromCol.array.set(aToCol.array);
        aFromSize.array.set(aToSize.array);
        aLineFromPos.array.set(aLineToPos.array);
        aLineFromCol.array.set(aLineToCol.array);

        aToPos.array.set(nextData.pointPos);
        aToCol.array.set(nextData.pointCol);
        aToSize.array.set(nextData.pointSize);
        aDelay.array.set(nextData.pointDelay);

        aLineToPos.array.set(nextData.linePos);
        aLineToCol.array.set(nextData.lineCol);
        aLineDelay.array.set(nextData.lineDelay);

        aFromPos.needsUpdate = true;
        aFromCol.needsUpdate = true;
        aFromSize.needsUpdate = true;
        aToPos.needsUpdate = true;
        aToCol.needsUpdate = true;
        aToSize.needsUpdate = true;
        aDelay.needsUpdate = true;

        aLineFromPos.needsUpdate = true;
        aLineFromCol.needsUpdate = true;
        aLineToPos.needsUpdate = true;
        aLineToCol.needsUpdate = true;
        aLineDelay.needsUpdate = true;

        morphProgress = 0.0;
        morphStartVal = 0.0;
        morphStartTime = performance.now();
        isInitial = false;
      },
    };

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

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dur = isInitial ? 1000 : 1450;
      const elapsed = now - morphStartTime;
      if (morphProgress < 1.0) {
        const raw = Math.min(1.0, elapsed / dur);
        morphProgress = morphStartVal + (1.0 - morphStartVal) * raw;
      }

      pointMat.uniforms.uMorph.value = morphProgress;
      lineMat.uniforms.uMorph.value = morphProgress;
      pointMat.uniforms.uTime.value = now * 0.001;
      lineMat.uniforms.uTime.value = now * 0.001;

      if (!userInteracting) {
        group.rotation.y += dt * 0.14;
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      pointGeo.dispose();
      lineGeo.dispose();
      pointMat.dispose();
      lineMat.dispose();
      renderer.dispose();
      controllerRef.current = null;
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="scene-root">
      <div ref={containerRef} className="canvas-mount" />

      {/* Top-center tracked uppercase title matching Video 2 */}
      <div className="studio-header">{selectedDef.header}</div>

      {/* Bottom-center 7-flower pill selector matching Video 2 */}
      <nav className="studio-pill-bar" aria-label="Flower selector">
        {FLOWER_DEFS.map((flower) => (
          <button
            key={flower.id}
            type="button"
            onClick={() => handleSelectFlower(flower.id)}
            className={`studio-pill ${selectedId === flower.id ? 'active' : ''}`}
          >
            {flower.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
