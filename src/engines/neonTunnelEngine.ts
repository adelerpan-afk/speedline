import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { NeonTunnelSettings } from '../types/animations';
import type { SceneController } from './types';
import { afterDraw, detectSoftwareGl } from './webglUtils';

const _camPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _curvePoint = new THREE.Vector3();

function createParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.5, 'rgba(100,200,255,1)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createNeonTunnelEngine(
  container: HTMLElement,
  initialSettings: NeonTunnelSettings,
  onContextLost?: (lost: boolean) => void
): SceneController<NeonTunnelSettings> {
  let settings = { ...initialSettings };
  let paused = false;
  let isExporting = false;
  let frameId = 0;
  let isDisposed = false;
  const isSoftwareGl = detectSoftwareGl();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.bgColor);

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  camera.position.set(0, 0, 10);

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

  const controlPoints = [
    new THREE.Vector3(0, 0, -10),
    new THREE.Vector3(5, 4, -5),
    new THREE.Vector3(-3, -2, 5),
    new THREE.Vector3(6, 5, 15),
    new THREE.Vector3(-4, -3, 25),
  ];
  const curve = new THREE.CatmullRomCurve3(controlPoints);
  const particleTexture = createParticleTexture();

  let tunnelGroup = new THREE.Group();
  let cablesDisposables: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
  let particleGeo: THREE.BufferGeometry | null = null;
  let particleMat: THREE.PointsMaterial | null = null;
  let particles: THREE.Points | null = null;
  let particleProgress = new Float32Array(0);
  let particleSpeeds = new Float32Array(0);

  function clearTunnel() {
    scene.remove(tunnelGroup);
    for (const item of cablesDisposables) {
      item.geo.dispose();
      item.mat.dispose();
    }
    cablesDisposables = [];
    if (particles) {
      scene.remove(particles);
      particles = null;
    }
    particleGeo?.dispose();
    particleGeo = null;
    particleMat?.dispose();
    particleMat = null;
  }

  function rebuildTunnel() {
    clearTunnel();
    tunnelGroup = new THREE.Group();

    const colors = [0x0055ff, 0x0088ff, 0x00aaff, 0x00ffff];
    const numCables = Math.max(4, Math.round(settings.numCables));

    for (let i = 0; i < numCables; i++) {
      const angle = (i / numCables) * Math.PI * 2;
      const offsetX = Math.cos(angle) * settings.tunnelRadius;
      const offsetY = Math.sin(angle) * settings.tunnelRadius;

      const cablePoints = controlPoints.map(
        (p) => new THREE.Vector3(p.x + offsetX, p.y + offsetY, p.z)
      );
      const cableCurve = new THREE.CatmullRomCurve3(cablePoints);
      const pts = cableCurve.getPoints(100);

      const geometry = new THREE.BufferGeometry().setFromPoints(pts);
      const color = colors[Math.floor(Math.random() * colors.length)];
      const material = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: Math.random() * 0.4 + 0.2,
      });
      const line = new THREE.Line(geometry, material);
      tunnelGroup.add(line);
      cablesDisposables.push({ geo: geometry, mat: material });
    }

    const coreGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(150));
    const coreMat = new THREE.LineBasicMaterial({ color: new THREE.Color(settings.colorCore) });
    const coreLine = new THREE.Line(coreGeo, coreMat);
    tunnelGroup.add(coreLine);
    cablesDisposables.push({ geo: coreGeo, mat: coreMat });
    scene.add(tunnelGroup);

    const pCount = Math.max(50, Math.round(settings.particleCount));
    particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(pCount * 3);
    particleProgress = new Float32Array(pCount);
    particleSpeeds = new Float32Array(pCount);

    for (let i = 0; i < pCount; i++) {
      particleProgress[i] = Math.random();
      particleSpeeds[i] = Math.random() * 0.001 + 0.002;
      curve.getPoint(particleProgress[i], _curvePoint);
      positions[i * 3] = _curvePoint.x + (Math.random() - 0.5) * 4;
      positions[i * 3 + 1] = _curvePoint.y + (Math.random() - 0.5) * 4;
      positions[i * 3 + 2] = _curvePoint.z + (Math.random() - 0.5) * 1;
    }

    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleMat = new THREE.PointsMaterial({
      size: settings.particleSize,
      map: particleTexture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      color: 0x88ddff,
    });
    particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);
  }

  rebuildTunnel();

  let progress = 0;

  function stepAnimation(dtSeconds: number) {
    const scale = dtSeconds * 60;
    progress = (progress + settings.speed * scale) % 1.0;

    curve.getPoint(progress, _camPos);
    curve.getPoint((progress + 0.05) % 1.0, _lookTarget);
    camera.position.copy(_camPos);
    camera.lookAt(_lookTarget);

    if (particles && particleGeo) {
      const positionsAttr = particleGeo.attributes.position as THREE.BufferAttribute;
      const posArray = positionsAttr.array as Float32Array;
      const count = particleProgress.length;

      for (let i = 0; i < count; i++) {
        particleProgress[i] = (particleProgress[i] + particleSpeeds[i] * scale) % 1.0;
        curve.getPoint(particleProgress[i], _curvePoint);
        const offsetX = Math.sin(particleProgress[i] * 10 + i) * 1.5;
        const offsetY = Math.cos(particleProgress[i] * 8 + i) * 1.5;

        posArray[i * 3] = _curvePoint.x + offsetX;
        posArray[i * 3 + 1] = _curvePoint.y + offsetY;
        posArray[i * 3 + 2] = _curvePoint.z;
      }
      positionsAttr.needsUpdate = true;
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

  let savedPixelRatio = 1;

  return {
    updateSettings(next) {
      const needsRebuild =
        next.numCables !== settings.numCables ||
        next.tunnelRadius !== settings.tunnelRadius ||
        next.particleCount !== settings.particleCount ||
        next.colorCore !== settings.colorCore;

      settings = { ...next };
      scene.background = new THREE.Color(settings.bgColor);
      bloomPass.strength = settings.bloomStrength;
      bloomPass.radius = settings.bloomRadius;
      bloomPass.threshold = settings.bloomThreshold;

      if (particleMat) {
        particleMat.size = settings.particleSize;
      }

      if (needsRebuild) {
        rebuildTunnel();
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
      stepAnimation(dtSeconds);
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
      clearTunnel();
      particleTexture.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
