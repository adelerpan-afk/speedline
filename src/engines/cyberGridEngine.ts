import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { CyberGridSettings } from '../types/animations';
import type { SceneController } from './types';
import { afterDraw, detectSoftwareGl } from './webglUtils';

const _colGrid = new THREE.Color();
const _colAccent = new THREE.Color();
const _colMix = new THREE.Color();

export function createCyberGridEngine(
  container: HTMLElement,
  initialSettings: CyberGridSettings,
  onContextLost?: (lost: boolean) => void
): SceneController<CyberGridSettings> {
  let settings = { ...initialSettings };
  let paused = false;
  let isExporting = false;
  let frameId = 0;
  let isDisposed = false;
  const isSoftwareGl = detectSoftwareGl();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.bgColor);
  scene.fog = new THREE.FogExp2(settings.bgColor, 0.022);

  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 160);
  camera.position.set(0, 3.2, 12);
  camera.lookAt(0, 1.0, -30);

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

  let geometry: THREE.BufferGeometry | null = null;
  let material: THREE.LineBasicMaterial | null = null;
  let gridSegments: THREE.LineSegments | null = null;
  let horizonLine: THREE.Line | null = null;
  let horizonGeo: THREE.BufferGeometry | null = null;
  let horizonMat: THREE.LineBasicMaterial | null = null;

  let travelZ = 0;

  function sampleTerrainHeight(x: number, worldZ: number): number {
    const absX = Math.abs(x);
    if (absX <= settings.valleyWidth) return 0;
    const ridgeFactor = Math.min(1, (absX - settings.valleyWidth) / 14);
    const wave =
      Math.sin(x * 0.28 + worldZ * 0.12) * 0.6 +
      Math.cos(x * 0.15 - worldZ * 0.2) * 0.4;
    return (0.5 + 0.5 * wave) * settings.waveHeight * ridgeFactor * ridgeFactor;
  }

  function rebuildGrid() {
    if (gridSegments) scene.remove(gridSegments);
    if (horizonLine) scene.remove(horizonLine);
    geometry?.dispose();
    material?.dispose();
    horizonGeo?.dispose();
    horizonMat?.dispose();

    const cols = Math.max(8, Math.round(settings.divisions));
    const rows = Math.max(12, Math.round(settings.divisions * 1.4));
    // Horizontal lines: rows * cols segments; Longitudinal lines: (cols + 1) * (rows - 1) segments
    const totalSegments = rows * cols + (cols + 1) * (rows - 1);
    const positions = new Float32Array(totalSegments * 6);
    const colors = new Float32Array(totalSegments * 6);

    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
    });

    gridSegments = new THREE.LineSegments(geometry, material);
    gridSegments.frustumCulled = false;
    scene.add(gridSegments);

    // Horizon accent line
    const halfW = settings.gridWidth * 0.8;
    horizonGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-halfW, 0.15, -settings.gridDepth + 12),
      new THREE.Vector3(halfW, 0.15, -settings.gridDepth + 12),
    ]);
    horizonMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(settings.colorAccent),
      transparent: true,
      opacity: 0.95,
    });
    horizonLine = new THREE.Line(horizonGeo, horizonMat);
    scene.add(horizonLine);

    updateGridGeometry();
  }

  function updateGridGeometry() {
    if (!geometry) return;
    const posAttr = geometry.attributes.position as THREE.BufferAttribute;
    const colAttr = geometry.attributes.color as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array;

    const cols = Math.max(8, Math.round(settings.divisions));
    const rows = Math.max(12, Math.round(settings.divisions * 1.4));
    const cellW = settings.gridWidth / cols;
    const cellD = settings.gridDepth / (rows - 1);
    const startX = -settings.gridWidth / 2;
    const startZ = -settings.gridDepth + 14;
    const scrollOffset = travelZ % cellD;
    const worldBaseZ = Math.floor(travelZ / cellD) * cellD;

    _colGrid.set(settings.colorGrid);
    _colAccent.set(settings.colorAccent);

    let ptr = 0;

    const writeSeg = (
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number,
      blend1: number,
      blend2: number
    ) => {
      posArr[ptr] = x1;
      posArr[ptr + 1] = y1;
      posArr[ptr + 2] = z1;
      posArr[ptr + 3] = x2;
      posArr[ptr + 4] = y2;
      posArr[ptr + 5] = z2;

      _colMix.copy(_colGrid).lerp(_colAccent, blend1);
      colArr[ptr] = _colMix.r;
      colArr[ptr + 1] = _colMix.g;
      colArr[ptr + 2] = _colMix.b;

      _colMix.copy(_colGrid).lerp(_colAccent, blend2);
      colArr[ptr + 3] = _colMix.r;
      colArr[ptr + 4] = _colMix.g;
      colArr[ptr + 5] = _colMix.b;

      ptr += 6;
    };

    const maxH = Math.max(0.5, settings.waveHeight);

    // Transverse lines
    for (let r = 0; r < rows; r++) {
      const z = startZ + r * cellD + scrollOffset;
      const wz = r * cellD - worldBaseZ;
      for (let c = 0; c < cols; c++) {
        const x1 = startX + c * cellW;
        const x2 = startX + (c + 1) * cellW;
        const y1 = sampleTerrainHeight(x1, wz);
        const y2 = sampleTerrainHeight(x2, wz);
        writeSeg(x1, y1, z, x2, y2, z, Math.min(1, y1 / maxH), Math.min(1, y2 / maxH));
      }
    }

    // Longitudinal lines
    for (let c = 0; c <= cols; c++) {
      const x = startX + c * cellW;
      for (let r = 0; r < rows - 1; r++) {
        const z1 = startZ + r * cellD + scrollOffset;
        const z2 = startZ + (r + 1) * cellD + scrollOffset;
        const wz1 = r * cellD - worldBaseZ;
        const wz2 = (r + 1) * cellD - worldBaseZ;
        const y1 = sampleTerrainHeight(x, wz1);
        const y2 = sampleTerrainHeight(x, wz2);
        writeSeg(x, y1, z1, x, y2, z2, Math.min(1, y1 / maxH), Math.min(1, y2 / maxH));
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  rebuildGrid();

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
      travelZ += settings.speed * dt;
      updateGridGeometry();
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
        next.divisions !== settings.divisions ||
        next.gridWidth !== settings.gridWidth ||
        next.gridDepth !== settings.gridDepth;

      settings = { ...next };
      scene.background = new THREE.Color(settings.bgColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(settings.bgColor);
      }
      if (horizonMat) {
        horizonMat.color.set(settings.colorAccent);
      }
      bloomPass.strength = settings.bloomStrength;
      bloomPass.radius = settings.bloomRadius;
      bloomPass.threshold = settings.bloomThreshold;

      if (needsRebuild) {
        rebuildGrid();
      } else {
        updateGridGeometry();
      }

      if (paused) {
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
      travelZ += settings.speed * dtSeconds;
      updateGridGeometry();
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
      if (gridSegments) scene.remove(gridSegments);
      if (horizonLine) scene.remove(horizonLine);
      geometry?.dispose();
      material?.dispose();
      horizonGeo?.dispose();
      horizonMat?.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
