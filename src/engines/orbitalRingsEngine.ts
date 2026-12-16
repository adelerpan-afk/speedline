import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { OrbitalRingsSettings } from '../types/animations';
import type { SceneController } from './types';
import { afterDraw, detectSoftwareGl } from './webglUtils';

const _colInner = new THREE.Color();
const _colOuter = new THREE.Color();
const _colMix = new THREE.Color();

interface RingEntry {
  group: THREE.Group;
  spinSpeed: number;
  tiltXSpeed: number;
  tiltYSpeed: number;
  baseTiltX: number;
  baseTiltY: number;
}

export function createOrbitalRingsEngine(
  container: HTMLElement,
  initialSettings: OrbitalRingsSettings,
  onContextLost?: (lost: boolean) => void
): SceneController<OrbitalRingsSettings> {
  let settings = { ...initialSettings };
  let paused = false;
  let isExporting = false;
  let frameId = 0;
  let isDisposed = false;
  const isSoftwareGl = detectSoftwareGl();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.bgColor);

  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 120);
  camera.position.set(0, 1.5, 15.5);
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

  let rings: RingEntry[] = [];
  let disposables: { geo: THREE.BufferGeometry; mat: THREE.LineBasicMaterial }[] = [];
  let rootGroup = new THREE.Group();
  scene.add(rootGroup);

  function clearRings() {
    scene.remove(rootGroup);
    rootGroup = new THREE.Group();
    scene.add(rootGroup);
    for (const item of disposables) {
      item.geo.dispose();
      item.mat.dispose();
    }
    disposables = [];
    rings = [];
  }

  function createArcGeometry(radius: number, startAngle: number, arcAngle: number, segments = 64) {
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= segments; s++) {
      const theta = startAngle + (s / segments) * arcAngle;
      pts.push(new THREE.Vector3(Math.cos(theta) * radius, Math.sin(theta) * radius, 0));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }

  function rebuildRings() {
    clearRings();
    const count = Math.max(3, Math.round(settings.ringCount));
    const minR = Math.min(settings.minRadius, settings.maxRadius);
    const maxR = Math.max(settings.minRadius, settings.maxRadius);
    _colInner.set(settings.colorInner);
    _colOuter.set(settings.colorOuter);

    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0;
      const radius = minR + t * (maxR - minR);
      _colMix.copy(_colInner).lerp(_colOuter, t);

      const group = new THREE.Group();
      const baseTiltX = (Math.sin(i * 2.13) * 0.5) * settings.tiltSpread * Math.PI * 0.5;
      const baseTiltY = (Math.cos(i * 1.77) * 0.5) * settings.tiltSpread * Math.PI * 0.5;
      group.rotation.set(baseTiltX, baseTiltY, Math.random() * Math.PI * 2);

      // Split ring into 2-3 sleek luminous arcs
      const arcCount = i % 3 === 0 ? 1 : i % 2 === 0 ? 2 : 3;
      const totalCoverage = Math.min(0.98, Math.max(0.2, settings.arcCoverage)) * Math.PI * 2;
      const eachArc = totalCoverage / arcCount;
      const stepAngle = (Math.PI * 2) / arcCount;

      for (let a = 0; a < arcCount; a++) {
        const geo = createArcGeometry(radius, a * stepAngle, eachArc, 56);
        const mat = new THREE.LineBasicMaterial({
          color: _colMix.clone(),
          transparent: true,
          opacity: 0.45 + 0.55 * (1 - t * 0.35),
        });
        const line = new THREE.Line(geo, mat);
        group.add(line);
        disposables.push({ geo, mat });
      }

      // Subtle dashed tick marks on outer rings
      if (i % 4 === 2) {
        const tickCount = 16;
        const tickPositions = new Float32Array(tickCount * 6);
        for (let k = 0; k < tickCount; k++) {
          const ang = (k / tickCount) * Math.PI * 2;
          const r1 = radius - 0.12;
          const r2 = radius + 0.12;
          tickPositions[k * 6] = Math.cos(ang) * r1;
          tickPositions[k * 6 + 1] = Math.sin(ang) * r1;
          tickPositions[k * 6 + 2] = 0;
          tickPositions[k * 6 + 3] = Math.cos(ang) * r2;
          tickPositions[k * 6 + 4] = Math.sin(ang) * r2;
          tickPositions[k * 6 + 5] = 0;
        }
        const tickGeo = new THREE.BufferGeometry();
        tickGeo.setAttribute('position', new THREE.BufferAttribute(tickPositions, 3));
        const tickMat = new THREE.LineBasicMaterial({
          color: _colMix.clone(),
          transparent: true,
          opacity: 0.55,
        });
        group.add(new THREE.LineSegments(tickGeo, tickMat));
        disposables.push({ geo: tickGeo, mat: tickMat });
      }

      rootGroup.add(group);
      const dir = i % 2 === 0 ? 1 : -1;
      rings.push({
        group,
        spinSpeed: dir * (0.4 + ((i * 0.37) % 1.1)),
        tiltXSpeed: Math.sin(i * 1.3) * 0.22,
        tiltYSpeed: Math.cos(i * 1.9) * 0.22,
        baseTiltX,
        baseTiltY,
      });
    }
  }

  rebuildRings();

  let elapsedTime = 0;

  function stepAnimation(dtSeconds: number) {
    elapsedTime += dtSeconds;
    const speedFactor = settings.speed;

    for (const r of rings) {
      r.group.rotation.z += r.spinSpeed * speedFactor * dtSeconds;
      r.group.rotation.x =
        r.baseTiltX + Math.sin(elapsedTime * speedFactor * 0.8 + r.tiltXSpeed * 10) * 0.25 * settings.tiltSpread;
      r.group.rotation.y =
        r.baseTiltY + Math.cos(elapsedTime * speedFactor * 0.65 + r.tiltYSpeed * 10) * 0.25 * settings.tiltSpread;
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
      const needsRebuild =
        next.ringCount !== settings.ringCount ||
        next.minRadius !== settings.minRadius ||
        next.maxRadius !== settings.maxRadius ||
        next.tiltSpread !== settings.tiltSpread ||
        next.arcCoverage !== settings.arcCoverage ||
        next.colorInner !== settings.colorInner ||
        next.colorOuter !== settings.colorOuter;

      settings = { ...next };
      scene.background = new THREE.Color(settings.bgColor);
      controls.enabled = settings.mouseEnabled;
      bloomPass.strength = settings.bloomStrength;
      bloomPass.radius = settings.bloomRadius;
      bloomPass.threshold = settings.bloomThreshold;

      if (needsRebuild) {
        rebuildRings();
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
      clearRings();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
