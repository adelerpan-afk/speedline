import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createCyberGridEngine } from '../engines/cyberGridEngine';
import { createKiriKananEngine } from '../engines/kiriKananEngine';
import { createLightfallEngine } from '../engines/lightfallEngine';
import { createNeonTunnelEngine } from '../engines/neonTunnelEngine';
import { createOrbitalRingsEngine } from '../engines/orbitalRingsEngine';
import { createThreePointEngine } from '../engines/threePointEngine';
import { createWarpStarfieldEngine } from '../engines/warpStarfieldEngine';
import { createWaveRibbonEngine } from '../engines/waveRibbonEngine';
import type { SceneController } from '../engines/types';
import type { AllAnimationSettings, AnimationId } from '../types/animations';
import { exportCanvasToMp4 } from '../utils/mp4Exporter';

export interface AnimationStageHandle {
  capturePng: () => void;
  exportMp4: (params: {
    width: number;
    height: number;
    duration: number;
    fps: number;
    onProgress: (current: number, total: number) => void;
    signal: AbortSignal;
  }) => Promise<void>;
}

interface AnimationStageProps {
  animationId: AnimationId;
  settings: AllAnimationSettings;
  paused: boolean;
}

export const AnimationStage = forwardRef<AnimationStageHandle, AnimationStageProps>(
  function AnimationStage({ animationId, settings, paused }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const controllerRef = useRef<SceneController<never> | null>(null);
    const settingsRef = useRef(settings);
    const pausedRef = useRef(paused);
    const [contextLost, setContextLost] = useState(false);

    settingsRef.current = settings;
    pausedRef.current = paused;

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      setContextLost(false);
      let controller: SceneController<unknown>;

      switch (animationId) {
        case 'lightfall':
          controller = createLightfallEngine(
            container,
            settingsRef.current.lightfall,
            setContextLost
          ) as SceneController<unknown>;
          break;
        case 'three-point':
          controller = createThreePointEngine(
            container,
            settingsRef.current['three-point'],
            setContextLost
          ) as SceneController<unknown>;
          break;
        case 'neon-tunnel':
          controller = createNeonTunnelEngine(
            container,
            settingsRef.current['neon-tunnel'],
            setContextLost
          ) as SceneController<unknown>;
          break;
        case 'kiri-kanan':
          controller = createKiriKananEngine(
            container,
            settingsRef.current['kiri-kanan'],
            setContextLost
          ) as SceneController<unknown>;
          break;
        case 'warp-starfield':
          controller = createWarpStarfieldEngine(
            container,
            settingsRef.current['warp-starfield'],
            setContextLost
          ) as SceneController<unknown>;
          break;
        case 'wave-ribbon':
          controller = createWaveRibbonEngine(
            container,
            settingsRef.current['wave-ribbon'],
            setContextLost
          ) as SceneController<unknown>;
          break;
        case 'cyber-grid':
          controller = createCyberGridEngine(
            container,
            settingsRef.current['cyber-grid'],
            setContextLost
          ) as SceneController<unknown>;
          break;
        case 'orbital-rings':
          controller = createOrbitalRingsEngine(
            container,
            settingsRef.current['orbital-rings'],
            setContextLost
          ) as SceneController<unknown>;
          break;
      }

      controller.setPaused(pausedRef.current);
      controllerRef.current = controller as SceneController<never>;

      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    }, [animationId]);

    useEffect(() => {
      const ctrl = controllerRef.current as SceneController<unknown> | null;
      if (!ctrl) return;
      ctrl.updateSettings(settings[animationId]);
    }, [animationId, settings]);

    useEffect(() => {
      controllerRef.current?.setPaused(paused);
    }, [paused]);

    useImperativeHandle(
      ref,
      () => ({
        capturePng() {
          const dataUrl = controllerRef.current?.capturePng();
          if (!dataUrl) return;
          const link = document.createElement('a');
          link.download = `${animationId}_frame_${Date.now()}.png`;
          link.href = dataUrl;
          link.click();
        },

        async exportMp4({ width, height, duration, fps, onProgress, signal }) {
          const ctrl = controllerRef.current;
          if (!ctrl) {
            throw new Error('Canvas belum siap untuk export.');
          }

          const exportCanvas = ctrl.beginExport(width, height);
          try {
            const blob = await exportCanvasToMp4({
              canvas: exportCanvas,
              width,
              height,
              duration,
              fps,
              renderFrame: (elapsedSeconds, dtSeconds) => {
                ctrl.renderExportFrame(elapsedSeconds, dtSeconds);
              },
              onProgress,
              signal,
            });

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${animationId}_${width}x${height}_${fps}fps_${Date.now()}.mp4`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
          } finally {
            ctrl.endExport();
          }
        },
      }),
      [animationId]
    );

    return (
      <div className="relative w-full aspect-video bg-[#04060d] rounded-xl overflow-hidden border border-[#1d2336] shadow-2xl">
        <div ref={mountRef} className="w-full h-full" />
        {contextLost && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#07090f]/95 text-center p-6">
            <p className="text-sm font-medium text-slate-200">
              Konteks WebGL terputus sementara.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Muat ulang halaman atau pilih animasi lain untuk memulihkan tampilan.
            </p>
          </div>
        )}
      </div>
    );
  }
);
