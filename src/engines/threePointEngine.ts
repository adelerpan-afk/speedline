import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { ThreePointSettings } from '../types/animations';
import type { SceneController } from './types';
import { afterDraw, detectSoftwareGl } from './webglUtils';

export function createThreePointEngine(
  container: HTMLElement,
  initialSettings: ThreePointSettings,
  onContextLost?: (lost: boolean) => void
): SceneController<ThreePointSettings> {
  let settings = { ...initialSettings };
  let paused = false;
  let isExporting = false;
  let frameId = 0;
  let isDisposed = false;
  const isSoftwareGl = detectSoftwareGl();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.bgColor);

  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 200);
  camera.position.set(0, 1, 10);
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

  let trackLines: THREE.Mesh[][] = [];
  let trackGroups: THREE.Group[] = [];
  let sharedGeometries: THREE.BufferGeometry[] = [];
  let sharedMaterials: THREE.Material[] = [];

  function clearTracks() {
    for (const g of trackGroups) {
      scene.remove(g);
    }
    for (const geo of sharedGeometries) geo.dispose();
    for (const mat of sharedMaterials) mat.dispose();
    trackGroups = [];
    trackLines = [];
    sharedGeometries = [];
    sharedMaterials = [];
  }

  function createTrack(distanceX: number, colorHex: string) {
    const group = new THREE.Group();
    const lines: THREE.Mesh[] = [];
    const geometry = new THREE.PlaneGeometry(settings.lineWidth, settings.lineLength);
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    sharedGeometries.push(geometry);
    sharedMaterials.push(material);

    const count = Math.max(1, Math.round(settings.countPerTrack));
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.rotation.x = -Math.PI / 2;
      const zPos = settings.zNear + Math.random() * (settings.zFar - settings.zNear);
      mesh.position.set(distanceX, 0, zPos);
      group.add(mesh);
      lines.push(mesh);
    }

    scene.add(group);
    trackGroups.push(group);
    trackLines.push(lines);
  }

  function rebuildTracks() {
    clearTracks();
    createTrack(-settings.trackDistanceLeft, settings.colorLeft);
    createTrack(settings.trackDistanceMiddle, settings.colorMiddle);
    createTrack(settings.trackDistanceRight, settings.colorRight);
  }

  rebuildTracks();

  function stepAnimation(dtSeconds: number) {
    const stepZ = settings.speed * (dtSeconds * 60);
    const zFar = settings.zFar;
    const zNear = settings.zNear;

    for (const lines of trackLines) {
      for (const mesh of lines) {
        mesh.position.z += stepZ;
        if (mesh.position.z > zFar) {
          mesh.position.z = zNear - Math.random() * 5;
        }
      }
    }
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

  let savedExportSize: { width: number; height: number; pixelRatio: number } | null = null;

  return {
    updateSettings(next) {
      const needsRebuild =
        next.trackDistanceLeft !== settings.trackDistanceLeft ||
        next.trackDistanceMiddle !== settings.trackDistanceMiddle ||
        next.trackDistanceRight !== settings.trackDistanceRight ||
        next.lineWidth !== settings.lineWidth ||
        next.lineLength !== settings.lineLength ||
        next.countPerTrack !== settings.countPerTrack ||
        next.zFar !== settings.zFar ||
        next.zNear !== settings.zNear ||
        next.colorLeft !== settings.colorLeft ||
        next.colorMiddle !== settings.colorMiddle ||
        next.colorRight !== settings.colorRight;

      settings = { ...next };
      scene.background = new THREE.Color(settings.bgColor);
      bloomPass.strength = settings.bloomStrength;
      bloomPass.radius = settings.bloomRadius;
      bloomPass.threshold = settings.bloomThreshold;

      if (needsRebuild) {
        rebuildTracks();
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
      savedExportSize = {
        width: renderer.domElement.clientWidth || 640,
        height: renderer.domElement.clientHeight || 360,
        pixelRatio: renderer.getPixelRatio(),
      };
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
      if (savedExportSize) {
        renderer.setPixelRatio(savedExportSize.pixelRatio);
        savedExportSize = null;
      }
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
      clearTracks();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
