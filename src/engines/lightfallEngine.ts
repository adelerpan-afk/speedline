import { Mesh, Program, Renderer, Triangle } from 'ogl';
import type { LightfallSettings } from '../types/animations';
import type { SceneController } from './types';

const MAX_COLORS = 8;

const VERTEX_SHADER = `
  attribute vec2 position;
  attribute vec2 uv;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  uniform vec3  iResolution;
  uniform vec2  iMouse;
  uniform float iTime;

  uniform vec3  uColor0;
  uniform vec3  uColor1;
  uniform vec3  uColor2;
  uniform vec3  uColor3;
  uniform vec3  uColor4;
  uniform vec3  uColor5;
  uniform vec3  uColor6;
  uniform vec3  uColor7;
  uniform int   uColorCount;

  uniform vec3  uBgColor;
  uniform vec3  uMouseColor;
  uniform float uSpeed;
  uniform int   uStreakCount;
  uniform float uStreakWidth;
  uniform float uStreakLength;
  uniform float uGlow;
  uniform float uDensity;
  uniform float uTwinkle;
  uniform float uZoom;
  uniform float uBgGlow;
  uniform float uOpacity;
  uniform float uMouseEnabled;
  uniform float uMouseStrength;
  uniform float uMouseRadius;

  varying vec2 vUv;

  vec3 palette(float h) {
    int count = uColorCount;
    if (count < 1) count = 1;
    int idx = int(floor(clamp(h, 0.0, 0.999999) * float(count)));
    if (idx <= 0) return uColor0;
    if (idx == 1) return uColor1;
    if (idx == 2) return uColor2;
    if (idx == 3) return uColor3;
    if (idx == 4) return uColor4;
    if (idx == 5) return uColor5;
    if (idx == 6) return uColor6;
    return uColor7;
  }

  vec3 tanhv(vec3 x) {
    vec3 e = exp(-2.0 * x);
    return (1.0 - e) / (1.0 + e);
  }

  vec2 sceneC(vec2 frag, vec2 r) {
    vec2 P = (frag + frag - r) / r.x;
    float z = 0.0;
    float d = 1e3;
    vec4 O = vec4(0.0);
    for (int k = 0; k < 39; k++) {
      if (d <= 1e-4) break;
      O = z * normalize(vec4(P, uZoom, 0.0)) - vec4(0.0, 4.0, 1.0, 0.0) / 4.5;
      d = 1.0 - sqrt(length(O * O));
      z += d;
    }
    return vec2(O.x, atan(O.z, O.y));
  }

  void mainImage(out vec4 o, vec2 C) {
    vec2 r = iResolution.xy;
    vec2 uv0 = (C + C - r) / r.x;
    float T = 0.1 * iTime * uSpeed + 9.0;
    float angRings = max(1.0, floor(6.28318530718 * max(uDensity, 0.05) + 0.5));
    vec2 Y = vec2(5e-3, 6.28318530718 / angRings);

    vec2 c0 = sceneC(C, r);
    vec2 cdx = sceneC(C + vec2(1.0, 0.0), r);
    vec2 cdy = sceneC(C + vec2(0.0, 1.0), r);
    vec2 dCx = cdx - c0;
    vec2 dCy = cdy - c0;
    dCx.y -= 6.28318530718 * floor(dCx.y / 6.28318530718 + 0.5);
    dCy.y -= 6.28318530718 * floor(dCy.y / 6.28318530718 + 0.5);
    vec2 fw = abs(dCx) + abs(dCy);
    C = c0;

    vec2 P = vec2(2.0, 1.0) * uv0 - (r / r.x) * vec2(0.0, 1.0);
    vec4 O = vec4(uBgColor * 90.0 * uBgGlow / (1e3 * dot(P, P) + 6.0), 0.0);

    float mGlow = 0.0;
    if (uMouseEnabled > 0.5) {
      vec2 mN = (iMouse + iMouse - r) / r.x;
      float md = length(uv0 - mN);
      mGlow = exp(-md * md / max(uMouseRadius * uMouseRadius, 1e-4)) * uMouseStrength;
      O.rgb += uMouseColor * mGlow * 0.25;
    }

    float zr = 5e-4 * uStreakWidth;
    vec2 rr = vec2(max(length(fw), 1e-5));
    float tail = 19.0 / max(uStreakLength, 0.05);

    for (int m = 0; m < 16; m++) {
      if (m >= uStreakCount) break;
      float jf = float(m) + 1.0;
      float ic = fract(sin(dot(vec2(jf, floor(C.x / Y.x + 0.5)), vec2(7.0, 11.0)) * 73.0));
      vec2 Pp = C - (T + T * ic) * vec2(0.0, 1.0);
      Pp -= floor(Pp / Y + 0.5) * Y;
      float h = fract(8663.0 * ic);
      vec3 col = palette(h);
      float weight = mix(1.5, 1.0 + sin(T + 7.0 * h + 4.0), uTwinkle);
      weight *= (1.0 + mGlow * 2.0);
      vec2 inner = vec2(length(max(Pp, vec2(-1.0, 0.0))), length(Pp) - zr) - zr;
      vec2 sm = vec2(1.0) - smoothstep(-rr, rr, inner);
      O.rgb += dot(sm, vec2(exp(tail * Pp.y), 3.0)) * col * weight;
      C.x += Y.x / 8.0;
    }

    vec3 colr = sqrt(tanhv(max(O.rgb * uGlow - vec3(0.04, 0.08, 0.02), 0.0)));
    o = vec4(colr, uOpacity);
  }

  void main() {
    vec4 color;
    mainImage(color, vUv * iResolution.xy);
    gl_FragColor = color;
  }
`;

function hexToRGB(hex: string): [number, number, number] {
  const c = hex.replace('#', '').padEnd(6, '0');
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function prepColors(input: string[]) {
  const base = (input.length ? input : ['#A6C8FF', '#5227FF', '#FF9FFC']).slice(0, MAX_COLORS);
  const count = base.length;
  const arr: [number, number, number][] = [];
  for (let i = 0; i < MAX_COLORS; i++) {
    arr.push(hexToRGB(base[Math.min(i, base.length - 1)]));
  }
  const avg: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    avg[0] += arr[i][0];
    avg[1] += arr[i][1];
    avg[2] += arr[i][2];
  }
  avg[0] /= count;
  avg[1] /= count;
  avg[2] /= count;
  return { arr, count, avg };
}

export function createLightfallEngine(
  container: HTMLElement,
  initialSettings: LightfallSettings,
  onContextLost?: (lost: boolean) => void
): SceneController<LightfallSettings> {
  let settings = { ...initialSettings, colors: [...initialSettings.colors] as [string, string, string] };
  let paused = false;
  let rafId = 0;
  let lastTime = 0;
  let elapsedAccum = 0;
  let lastFrameStamp = performance.now();
  const mouseTarget: [number, number] = [0, 0];

  const renderer = new Renderer({
    dpr: 1,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  const gl = renderer.gl;
  gl.canvas.style.display = 'block';
  gl.canvas.style.width = '100%';
  gl.canvas.style.height = '100%';
  gl.canvas.style.touchAction = 'none';
  container.appendChild(gl.canvas);

  const { arr, count, avg } = prepColors(settings.colors);

  const uniforms: Record<string, { value: unknown }> = {
    iResolution: { value: [1, 1, 1] },
    iMouse: { value: [0, 0] },
    iTime: { value: 0 },
    uColor0: { value: arr[0] },
    uColor1: { value: arr[1] },
    uColor2: { value: arr[2] },
    uColor3: { value: arr[3] },
    uColor4: { value: arr[4] },
    uColor5: { value: arr[5] },
    uColor6: { value: arr[6] },
    uColor7: { value: arr[7] },
    uColorCount: { value: count },
    uBgColor: { value: hexToRGB(settings.bgColor) },
    uMouseColor: { value: avg },
    uSpeed: { value: settings.speed },
    uStreakCount: { value: settings.streakCount },
    uStreakWidth: { value: settings.streakWidth },
    uStreakLength: { value: settings.streakLength },
    uGlow: { value: settings.glow },
    uDensity: { value: settings.density },
    uTwinkle: { value: settings.twinkle },
    uZoom: { value: settings.zoom },
    uBgGlow: { value: settings.bgGlow },
    uOpacity: { value: settings.opacity },
    uMouseEnabled: { value: settings.mouseEnabled ? 1 : 0 },
    uMouseStrength: { value: settings.mouseStrength },
    uMouseRadius: { value: settings.mouseRadius },
  };

  const program = new Program(gl, {
    vertex: VERTEX_SHADER,
    fragment: FRAGMENT_SHADER,
    uniforms,
  });
  const geometry = new Triangle(gl);
  const mesh = new Mesh(gl, { geometry, program });

  function resize() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(2, Math.floor(rect.width));
    const h = Math.max(2, Math.floor(rect.height));
    renderer.setSize(w, h);
    uniforms.iResolution.value = [gl.drawingBufferWidth, gl.drawingBufferHeight, 1];
  }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  function onPointerMove(e: PointerEvent) {
    const rect = gl.canvas.getBoundingClientRect();
    const scale = renderer.dpr || 1;
    const x = (e.clientX - rect.left) * scale;
    const y = (rect.height - (e.clientY - rect.top)) * scale;
    mouseTarget[0] = x;
    mouseTarget[1] = y;
    if (settings.mouseDampening <= 0) {
      uniforms.iMouse.value = [x, y];
    }
  }

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost?.(true);
  };
  const handleContextRestored = () => {
    onContextLost?.(false);
  };

  gl.canvas.addEventListener('pointermove', onPointerMove);
  gl.canvas.addEventListener('webglcontextlost', handleContextLost);
  gl.canvas.addEventListener('webglcontextrestored', handleContextRestored);

  let exportState: {
    renderer: Renderer;
    program: Program;
    mesh: Mesh;
    width: number;
    height: number;
    baseTime: number;
  } | null = null;

  function loop(t: number) {
    rafId = requestAnimationFrame(loop);

    const dt = (t - lastFrameStamp) / 1000;
    lastFrameStamp = t;
    if (!paused && !exportState) {
      elapsedAccum += Math.min(dt, 0.1);
    }
    uniforms.iTime.value = elapsedAccum;

    if (settings.mouseDampening > 0) {
      if (!lastTime) lastTime = t;
      const mdt = (t - lastTime) / 1000;
      lastTime = t;
      const tau = Math.max(1e-4, settings.mouseDampening);
      const factor = Math.min(1, 1 - Math.exp(-mdt / tau));
      const cur = uniforms.iMouse.value as [number, number];
      cur[0] += (mouseTarget[0] - cur[0]) * factor;
      cur[1] += (mouseTarget[1] - cur[1]) * factor;
    } else {
      lastTime = t;
    }

    if (!paused && !exportState) {
      try {
        renderer.render({ scene: mesh });
      } catch {
        // Ignore transient WebGL errors during context transitions
      }
    }
  }

  rafId = requestAnimationFrame(loop);

  return {
    updateSettings(next) {
      settings = { ...next, colors: [...next.colors] as [string, string, string] };
      const prepared = prepColors(settings.colors);
      for (let i = 0; i < MAX_COLORS; i++) {
        uniforms[`uColor${i}`].value = prepared.arr[i];
      }
      uniforms.uColorCount.value = prepared.count;
      uniforms.uMouseColor.value = prepared.avg;
      uniforms.uBgColor.value = hexToRGB(settings.bgColor);
      uniforms.uSpeed.value = settings.speed;
      uniforms.uStreakCount.value = Math.round(settings.streakCount);
      uniforms.uStreakWidth.value = settings.streakWidth;
      uniforms.uStreakLength.value = settings.streakLength;
      uniforms.uGlow.value = settings.glow;
      uniforms.uDensity.value = settings.density;
      uniforms.uTwinkle.value = settings.twinkle;
      uniforms.uZoom.value = settings.zoom;
      uniforms.uBgGlow.value = settings.bgGlow;
      uniforms.uOpacity.value = settings.opacity;
      uniforms.uMouseEnabled.value = settings.mouseEnabled ? 1 : 0;
      uniforms.uMouseStrength.value = settings.mouseStrength;
      uniforms.uMouseRadius.value = settings.mouseRadius;
      if (paused) {
        try {
          renderer.render({ scene: mesh });
        } catch {
          // ignore
        }
      }
    },

    setPaused(nextPaused) {
      paused = nextPaused;
      if (!paused) {
        lastFrameStamp = performance.now();
      }
    },

    resize,

    beginExport(width, height) {
      const tempRenderer = new Renderer({
        dpr: 1,
        alpha: false,
        antialias: true,
        width,
        height,
        preserveDrawingBuffer: true,
      });
      const tempGl = tempRenderer.gl;
      const clonedUniforms: Record<string, { value: unknown }> = {};
      for (const key of Object.keys(uniforms)) {
        const val = uniforms[key].value;
        clonedUniforms[key] = { value: Array.isArray(val) ? [...val] : val };
      }
      clonedUniforms.iResolution.value = [width, height, 1];
      const tempGeometry = new Triangle(tempGl);
      const tempProgram = new Program(tempGl, {
        vertex: VERTEX_SHADER,
        fragment: FRAGMENT_SHADER,
        uniforms: clonedUniforms,
      });
      const tempMesh = new Mesh(tempGl, { geometry: tempGeometry, program: tempProgram });
      exportState = {
        renderer: tempRenderer,
        program: tempProgram,
        mesh: tempMesh,
        width,
        height,
        baseTime: elapsedAccum,
      };
      return tempGl.canvas;
    },

    renderExportFrame(elapsedSeconds) {
      if (!exportState) return;
      exportState.program.uniforms.iTime.value = exportState.baseTime + elapsedSeconds;
      const scaleX = exportState.width / Math.max(1, gl.drawingBufferWidth);
      const scaleY = exportState.height / Math.max(1, gl.drawingBufferHeight);
      const curMouse = uniforms.iMouse.value as [number, number];
      exportState.program.uniforms.iMouse.value = [curMouse[0] * scaleX, curMouse[1] * scaleY];
      exportState.renderer.render({ scene: exportState.mesh });
    },

    endExport() {
      if (!exportState) return;
      exportState.renderer.gl.getExtension('WEBGL_lose_context')?.loseContext();
      exportState = null;
    },

    capturePng() {
      renderer.render({ scene: mesh });
      return gl.canvas.toDataURL('image/png');
    },

    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      gl.canvas.removeEventListener('pointermove', onPointerMove);
      gl.canvas.removeEventListener('webglcontextlost', handleContextLost);
      gl.canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      this.endExport();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      gl.canvas.remove();
    },
  };
}
