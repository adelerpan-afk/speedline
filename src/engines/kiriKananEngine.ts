import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { KiriKananSettings } from '../types/animations';
import type { SceneController } from './types';
import { afterDraw, detectSoftwareGl } from './webglUtils';

export function createKiriKananEngine(
  container: HTMLElement,
  initialSettings: KiriKananSettings,
  onContextLost?: (lost: boolean) => void
): SceneController<KiriKananSettings> {
  let settings = { ...initialSettings, palette: [...initialSettings.palette] };
  let paused = false;
  let isExporting = false;
  let frameId = 0;
  let isDisposed = false;
  const isSoftwareGl = detectSoftwareGl();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.bgColor);

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100);
  camera.position.set(0, 0, 14);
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
  controls.autoRotate = false;
  controls.enabled = settings.mouseEnabled;

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(640, 360),
    settings.bloomStrength,
    settings.bloomRadius,
    settings.bloomThreshold
  );
  composer.addPass(bloomPass);

  let allLines: THREE.Line[] = [];
  let lineGeometry: THREE.BufferGeometry | null = null;
  let lineMaterials: THREE.LineBasicMaterial[] = [];

  function clearLines() {
    for (const line of allLines) {
      scene.remove(line);
    }
    allLines = [];
    lineGeometry?.dispose();
    lineGeometry = null;
    for (const mat of lineMaterials) mat.dispose();
    lineMaterials = [];
  }

  function generateLines() {
    clearLines();

    const halfLen = settings.lineLength / 2;
    lineGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-halfLen, 0, 0),
      new THREE.Vector3(halfLen, 0, 0),
    ]);

    const yMin = Math.min(settings.yMin, settings.yMax);
    const yMax = Math.max(settings.yMin, settings.yMax);
    const xMin = Math.min(settings.xMin, settings.xMax);
    const xMax = Math.max(settings.xMin, settings.xMax);
    const rows = Math.max(2, Math.round(settings.verticalLines));
    const perRow = Math.max(1, Math.round(settings.linesPerRow));
    const yStep = Math.max(0.05, (yMax - yMin) / (rows - 1));
    const palette = settings.palette.length ? settings.palette : ['#00aaff'];

    for (let yPos = yMin; yPos <= yMax + 1e-4; yPos += yStep) {
      for (let i = 0; i < perRow; i++) {
        const hex = palette[Math.floor(Math.random() * palette.length)];
        const opMin = Math.min(settings.opacityMin, settings.opacityMax);
        const opMax = Math.max(settings.opacityMin, settings.opacityMax);
        const opacity = opMin + Math.random() * (opMax - opMin);

        const material = new THREE.LineBasicMaterial({
          color: new THREE.Color(hex),
          transparent: true,
          opacity,
        });
        lineMaterials.push(material);

        const line = new THREE.Line(lineGeometry, material);
        const xPos = xMin + Math.random() * (xMax - xMin);
        const zPos = (Math.random() - 0.5) * settings.zSpread;

        line.position.set(xPos, yPos, zPos);
        scene.add(line);
        allLines.push(line);
      }
    }
  }

  generateLines();

  function stepAnimation(dtSeconds: number) {
    const stepX = settings.speed * (dtSeconds * 60);
    const xMin = Math.min(settings.xMin, settings.xMax);
    const xMax = Math.max(settings.xMin, settings.xMax);

    for (const line of allLines) {
      line.position.x += stepX;
      if (line.position.x > xMax) {
        line.position.x = xMin - Math.random() * 2;
      }
    }
    controls.update();
  }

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
      stepAnimation(dt);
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

  return {
    updateSettings(next) {
      const paletteChanged =
        next.palette.length !== settings.palette.length ||
        next.palette.some((c, idx) => c !== settings.palette[idx]);

      const needsRebuild =
        paletteChanged ||
        next.lineLength !== settings.lineLength ||
        next.xMin !== settings.xMin ||
        next.xMax !== settings.xMax ||
        next.yMin !== settings.yMin ||
        next.yMax !== settings.yMax ||
        next.verticalLines !== settings.verticalLines ||
        next.linesPerRow !== settings.linesPerRow ||
        next.opacityMin !== settings.opacityMin ||
        next.opacityMax !== settings.opacityMax ||
        next.zSpread !== settings.zSpread;

      settings = { ...next, palette: [...next.palette] };
      scene.background = new THREE.Color(settings.bgColor);
      controls.enabled = settings.mouseEnabled;
      bloomPass.strength = settings.bloomStrength;
      bloomPass.radius = settings.bloomRadius;
      bloomPass.threshold = settings.bloomThreshold;

      if (needsRebuild) {
        generateLines();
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

    renderExportFrame(_elapsedSeconds, dtSeconds) {
      stepAnimation(dtSeconds);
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
      clearLines();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
