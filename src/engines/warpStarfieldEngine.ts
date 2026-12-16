import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { WarpStarfieldSettings } from '../types/animations';
import type { SceneController } from './types';
import { afterDraw, detectSoftwareGl } from './webglUtils';

const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _colMix = new THREE.Color();

export function createWarpStarfieldEngine(
  container: HTMLElement,
  initialSettings: WarpStarfieldSettings,
  onContextLost?: (lost: boolean) => void
): SceneController<WarpStarfieldSettings> {
  let settings = { ...initialSettings };
  let paused = false;
  let isExporting = false;
  let frameId = 0;
  let isDisposed = false;
  const isSoftwareGl = detectSoftwareGl();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.bgColor);
  scene.fog = new THREE.FogExp2(settings.bgColor, 0.015);

  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 160);
  camera.position.set(0, 0, 12);
  camera.lookAt(0, 0, -40);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(640, 360),
    settings.bloomStrength,
    settings.bloomRadius,
    settings.bloomThreshold
  );
  composer.addPass(bloomPass);

  const Z_MIN = -95;
  const Z_MAX = 16;

  let geometry: THREE.BufferGeometry | null = null;
  let material: THREE.LineBasicMaterial | null = null;
  let lineSegments: THREE.LineSegments | null = null;

  let starX = new Float32Array(0);
  let starY = new Float32Array(0);
  let starZ = new Float32Array(0);
  let starSpeedMult = new Float32Array(0);
  let starColorMix = new Float32Array(0);

  function spawnStar(idx: number, randomZ: boolean) {
    const angle = Math.random() * Math.PI * 2;
    const inner = Math.max(0.2, settings.innerRadius);
    const outer = Math.max(inner + 0.5, settings.spreadRadius);
    const radius = inner + Math.pow(Math.random(), 0.75) * (outer - inner);

    starX[idx] = Math.cos(angle) * radius;
    starY[idx] = Math.sin(angle) * radius;
    starZ[idx] = randomZ ? Z_MIN + Math.random() * (Z_MAX - Z_MIN) : Z_MIN - Math.random() * 15;
    starSpeedMult[idx] = 0.65 + Math.random() * 0.85;
    starColorMix[idx] = Math.random();
  }

  function rebuildLines() {
    if (lineSegments) {
      scene.remove(lineSegments);
      lineSegments = null;
    }
    geometry?.dispose();
    material?.dispose();

    const count = Math.max(20, Math.round(settings.lineCount));
    starX = new Float32Array(count);
    starY = new Float32Array(count);
    starZ = new Float32Array(count);
    starSpeedMult = new Float32Array(count);
    starColorMix = new Float32Array(count);

    const positions = new Float32Array(count * 6);
    const colors = new Float32Array(count * 6);

    _colA.set(settings.colorPrimary);
    _colB.set(settings.colorSecondary);

    for (let i = 0; i < count; i++) {
      spawnStar(i, true);
      _colMix.copy(_colA).lerp(_colB, starColorMix[i]);

      // Tail vertex (dimmer)
      colors[i * 6] = _colMix.r * 0.15;
      colors[i * 6 + 1] = _colMix.g * 0.15;
      colors[i * 6 + 2] = _colMix.b * 0.15;

      // Head vertex (bright)
      colors[i * 6 + 3] = _colMix.r * 1.35;
      colors[i * 6 + 4] = _colMix.g * 1.35;
      colors[i * 6 + 5] = _colMix.b * 1.35;
    }

    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    lineSegments = new THREE.LineSegments(geometry, material);
    lineSegments.frustumCulled = false;
    scene.add(lineSegments);
    updateGeometryPositions(0);
  }

  function updateGeometryPositions(dtSeconds: number) {
    if (!geometry) return;
    const posAttr = geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const count = starX.length;
    const stepBase = settings.speed * (dtSeconds * 60) * 0.65;
    const streakLen = settings.streakLength;

    for (let i = 0; i < count; i++) {
      starZ[i] += stepBase * starSpeedMult[i];
      if (starZ[i] > Z_MAX) {
        spawnStar(i, false);
      }
      const x = starX[i];
      const y = starY[i];
      const zHead = starZ[i];
      const zTail = zHead - streakLen * starSpeedMult[i];

      const base = i * 6;
      arr[base] = x;
      arr[base + 1] = y;
      arr[base + 2] = zTail;
      arr[base + 3] = x;
      arr[base + 4] = y;
      arr[base + 5] = zHead;
    }
    posAttr.needsUpdate = true;
  }

  function refreshColors() {
    if (!geometry) return;
    const colAttr = geometry.attributes.color as THREE.BufferAttribute;
    const arr = colAttr.array as Float32Array;
    const count = starX.length;
    _colA.set(settings.colorPrimary);
    _colB.set(settings.colorSecondary);

    for (let i = 0; i < count; i++) {
      _colMix.copy(_colA).lerp(_colB, starColorMix[i]);
      arr[i * 6] = _colMix.r * 0.15;
      arr[i * 6 + 1] = _colMix.g * 0.15;
      arr[i * 6 + 2] = _colMix.b * 0.15;
      arr[i * 6 + 3] = _colMix.r * 1.35;
      arr[i * 6 + 4] = _colMix.g * 1.35;
      arr[i * 6 + 5] = _colMix.b * 1.35;
    }
    colAttr.needsUpdate = true;
  }

  rebuildLines();

  function renderScene(forceComposer = false) {
    if (isSoftwareGl && !forceComposer) {
      renderer.render(scene, camera);
    } else {
      composer.render();
    }
  }

  function resize() {
    if (isExporting) return;
    const rect = container.getBoundingClientRect();
    const w = Math.max(2, Math.floor(rect.width));
    const h = Math.max(2, Math.floor(rect.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost?.(true);
  };
  const handleContextRestored = () => {
    onContextLost?.(false);
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

  let lastTime = performance.now();

  function tick() {
    if (isDisposed) return;
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    if (!paused && !isExporting) {
      updateGeometryPositions(dt);
      renderScene(false);
    }

    if (isSoftwareGl) {
      afterDraw(renderer, tick, (id) => {
        frameId = id;
      });
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  if (isSoftwareGl) {
    afterDraw(renderer, tick, (id) => {
      frameId = id;
    });
  } else {
    frameId = requestAnimationFrame(tick);
  }

  let savedPixelRatio = 1;

  return {
    updateSettings(next) {
      const needsRebuild =
        next.lineCount !== settings.lineCount ||
        next.spreadRadius !== settings.spreadRadius ||
        next.innerRadius !== settings.innerRadius;

      const colorsChanged =
        next.colorPrimary !== settings.colorPrimary ||
        next.colorSecondary !== settings.colorSecondary;

      settings = { ...next };
      scene.background = new THREE.Color(settings.bgColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(settings.bgColor);
      }
      bloomPass.strength = settings.bloomStrength;
      bloomPass.radius = settings.bloomRadius;
      bloomPass.threshold = settings.bloomThreshold;

      if (needsRebuild) {
        rebuildLines();
      } else if (colorsChanged) {
        refreshColors();
      }

      if (paused) {
        updateGeometryPositions(0);
        renderScene(false);
      }
    },

    setPaused(nextPaused) {
      paused = nextPaused;
      if (!paused) {
        lastTime = performance.now();
      }
    },

    resize,

    beginExport(width, height) {
      isExporting = true;
      savedPixelRatio = renderer.getPixelRatio();
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
      bloomPass.resolution.set(width, height);
      return renderer.domElement;
    },

    renderExportFrame(_elapsedSeconds, dtSeconds) {
      updateGeometryPositions(dtSeconds);
      renderScene(true);
    },

    endExport() {
      isExporting = false;
      renderer.setPixelRatio(savedPixelRatio);
      resize();
    },

    capturePng() {
      renderScene(true);
      return renderer.domElement.toDataURL('image/png');
    },

    dispose() {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (lineSegments) scene.remove(lineSegments);
      geometry?.dispose();
      material?.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
