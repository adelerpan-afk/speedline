import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { WaveRibbonSettings } from '../types/animations';
import type { SceneController } from './types';
import { afterDraw, detectSoftwareGl } from './webglUtils';

const _colStart = new THREE.Color();
const _colEnd = new THREE.Color();
const _colTemp = new THREE.Color();

const SEGMENTS = 120;
const RIBBON_WIDTH = 28;

export function createWaveRibbonEngine(
  container: HTMLElement,
  initialSettings: WaveRibbonSettings,
  onContextLost?: (lost: boolean) => void
): SceneController<WaveRibbonSettings> {
  let settings = { ...initialSettings };
  let paused = false;
  let isExporting = false;
  let frameId = 0;
  let isDisposed = false;
  const isSoftwareGl = detectSoftwareGl();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.bgColor);

  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 150);
  camera.position.set(0, 4.5, 14);
  camera.lookAt(0, 0, 0);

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

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.05;
  controls.enabled = settings.mouseEnabled;

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(640, 360),
    settings.bloomStrength,
    settings.bloomRadius,
    settings.bloomThreshold
  );
  composer.addPass(bloomPass);

  let ribbonLines: THREE.Line[] = [];
  let ribbonGeos: THREE.BufferGeometry[] = [];
  let ribbonMats: THREE.LineBasicMaterial[] = [];

  function clearRibbons() {
    for (const line of ribbonLines) scene.remove(line);
    for (const geo of ribbonGeos) geo.dispose();
    for (const mat of ribbonMats) mat.dispose();
    ribbonLines = [];
    ribbonGeos = [];
    ribbonMats = [];
  }

  function rebuildRibbons() {
    clearRibbons();
    const count = Math.max(2, Math.round(settings.lineCount));
    _colStart.set(settings.colorStart);
    _colEnd.set(settings.colorEnd);

    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0;
      _colTemp.copy(_colStart).lerp(_colEnd, t);

      const positions = new Float32Array((SEGMENTS + 1) * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const mat = new THREE.LineBasicMaterial({
        color: _colTemp.clone(),
        transparent: true,
        opacity: 0.35 + (1 - Math.abs(t - 0.5) * 1.4) * 0.65,
      });

      const line = new THREE.Line(geo, mat);
      scene.add(line);
      ribbonLines.push(line);
      ribbonGeos.push(geo);
      ribbonMats.push(mat);
    }

    updateWaveVertices(elapsedTime);
  }

  let elapsedTime = 0;

  function updateWaveVertices(timeSec: number) {
    const count = ribbonGeos.length;
    const halfSpan = ((count - 1) * settings.spacing) / 2;
    const tScaled = timeSec * settings.speed * 1.8;

    for (let i = 0; i < count; i++) {
      const z = i * settings.spacing - halfSpan;
      const phase = i * settings.phaseShift;
      const posAttr = ribbonGeos[i].attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;

      for (let s = 0; s <= SEGMENTS; s++) {
        const u = s / SEGMENTS;
        const x = (u - 0.5) * RIBBON_WIDTH;
        const env = Math.sin(u * Math.PI);
        const wave1 = Math.sin(x * settings.frequency + tScaled + phase);
        const wave2 = Math.cos(x * settings.frequency * 0.55 - tScaled * 0.7 + phase * 1.4);
        const y = (wave1 * 0.65 + wave2 * 0.35) * settings.amplitude * (0.35 + 0.65 * env);

        const idx = s * 3;
        arr[idx] = x;
        arr[idx + 1] = y;
        arr[idx + 2] = z;
      }
      posAttr.needsUpdate = true;
    }
  }

  function refreshColors() {
    const count = ribbonMats.length;
    _colStart.set(settings.colorStart);
    _colEnd.set(settings.colorEnd);
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0;
      _colTemp.copy(_colStart).lerp(_colEnd, t);
      ribbonMats[i].color.copy(_colTemp);
    }
  }

  rebuildRibbons();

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
      elapsedTime += dt;
      updateWaveVertices(elapsedTime);
      controls.update();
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
  let savedControlsEnabled = false;
  let exportBaseTime = 0;

  return {
    updateSettings(next) {
      const countChanged = next.lineCount !== settings.lineCount;
      const colorsChanged =
        next.colorStart !== settings.colorStart || next.colorEnd !== settings.colorEnd;

      settings = { ...next };
      scene.background = new THREE.Color(settings.bgColor);
      controls.enabled = settings.mouseEnabled;
      bloomPass.strength = settings.bloomStrength;
      bloomPass.radius = settings.bloomRadius;
      bloomPass.threshold = settings.bloomThreshold;

      if (countChanged) {
        rebuildRibbons();
      } else {
        if (colorsChanged) refreshColors();
        updateWaveVertices(elapsedTime);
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
      exportBaseTime = elapsedTime;
      savedPixelRatio = renderer.getPixelRatio();
      savedControlsEnabled = controls.enabled;
      controls.enabled = false;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
      bloomPass.resolution.set(width, height);
      return renderer.domElement;
    },

    renderExportFrame(elapsedSeconds) {
      updateWaveVertices(exportBaseTime + elapsedSeconds);
      renderScene(true);
    },

    endExport() {
      isExporting = false;
      controls.enabled = savedControlsEnabled;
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
      controls.dispose();
      clearRibbons();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
