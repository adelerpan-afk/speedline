import { useRef, useState } from 'react';
import { PanelRightClose, PanelRightOpen, Pause, Play } from 'lucide-react';
import { AnimationStage, type AnimationStageHandle } from './components/AnimationStage';
import { ControlSidebar } from './components/ControlSidebar';
import {
  ANIMATION_OPTIONS,
  DEFAULT_SETTINGS,
  EXPORT_RESOLUTIONS,
  type AllAnimationSettings,
  type AnimationId,
  type ExportResolution,
} from './types/animations';

export function App() {
  const stageRef = useRef<AnimationStageHandle | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [animationId, setAnimationId] = useState<AnimationId>('lightfall');
  const [settings, setSettings] = useState<AllAnimationSettings>(() => ({
    lightfall: { ...DEFAULT_SETTINGS.lightfall, colors: [...DEFAULT_SETTINGS.lightfall.colors] },
    'three-point': { ...DEFAULT_SETTINGS['three-point'] },
    'neon-tunnel': { ...DEFAULT_SETTINGS['neon-tunnel'] },
    'kiri-kanan': {
      ...DEFAULT_SETTINGS['kiri-kanan'],
      palette: [...DEFAULT_SETTINGS['kiri-kanan'].palette],
    },
    'warp-starfield': { ...DEFAULT_SETTINGS['warp-starfield'] },
    'wave-ribbon': { ...DEFAULT_SETTINGS['wave-ribbon'] },
    'cyber-grid': { ...DEFAULT_SETTINGS['cyber-grid'] },
    'orbital-rings': { ...DEFAULT_SETTINGS['orbital-rings'] },
  }));

  const [paused, setPaused] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);

  const [exportDuration, setExportDuration] = useState(5);
  const [exportFps, setExportFps] = useState(30);
  const [exportResolution, setExportResolution] = useState<ExportResolution['id']>('1080p');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState({ current: 0, total: 0 });
  const [exportStatus, setExportStatus] = useState<{
    type: 'idle' | 'info' | 'success' | 'error';
    message: string;
  }>({ type: 'idle', message: '' });

  const activeMeta = ANIMATION_OPTIONS.find((item) => item.id === animationId)!;

  const handleExportMp4 = async () => {
    if (isExporting || !stageRef.current) return;

    const res =
      EXPORT_RESOLUTIONS.find((r) => r.id === exportResolution) ?? EXPORT_RESOLUTIONS[1];
    const totalFrames = Math.max(1, Math.round(exportDuration * exportFps));
    if (totalFrames > 3600) {
      setExportStatus({
        type: 'error',
        message: 'Maksimal 3600 frame per export. Turunkan durasi atau FPS.',
      });
      return;
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    setIsExporting(true);
    setExportProgress({ current: 0, total: totalFrames });
    setExportStatus({ type: 'info', message: '' });

    try {
      await stageRef.current.exportMp4({
        width: res.width,
        height: res.height,
        duration: exportDuration,
        fps: exportFps,
        onProgress: (current, total) => setExportProgress({ current, total }),
        signal: abortController.signal,
      });
      setExportStatus({
        type: 'success',
        message: `Berhasil export MP4 (${res.width}×${res.height}, ${exportDuration}s @ ${exportFps} FPS).`,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setExportStatus({ type: 'info', message: 'Export MP4 dibatalkan.' });
      } else {
        const message = err instanceof Error ? err.message : 'Gagal mengekspor MP4.';
        setExportStatus({ type: 'error', message });
      }
    } finally {
      abortControllerRef.current = null;
      setIsExporting(false);
    }
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const handleResetCurrent = () => {
    setSettings((prev) => ({
      ...prev,
      [animationId]:
        animationId === 'lightfall'
          ? { ...DEFAULT_SETTINGS.lightfall, colors: [...DEFAULT_SETTINGS.lightfall.colors] }
          : animationId === 'kiri-kanan'
          ? { ...DEFAULT_SETTINGS['kiri-kanan'], palette: [...DEFAULT_SETTINGS['kiri-kanan'].palette] }
          : { ...DEFAULT_SETTINGS[animationId] },
    }));
  };

  return (
    <div className="min-h-screen bg-[#07090f] text-[#e6eaf2] flex flex-col">
      {/* Clean 3-zone Top Bar */}
      <header className="h-14 px-4 lg:px-6 border-b border-[#181e30] flex items-center justify-between gap-8 shrink-0">
        <span className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
          Speedline Studio
        </span>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 truncate">
          <span className="text-slate-200 font-medium">{activeMeta.label}</span>
          <span aria-hidden="true">·</span>
          <span>{activeMeta.engineLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">16:9</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131828] border border-[#252d46] hover:border-sky-400 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Putar' : 'Jeda'}
          </button>

          <button
            type="button"
            onClick={() => setPanelOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131828] border border-[#252d46] hover:border-sky-400 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {panelOpen ? (
              <>
                <PanelRightClose className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Tutup Panel</span>
              </>
            ) : (
              <>
                <PanelRightOpen className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Buka Panel</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 lg:p-6 flex flex-col lg:flex-row gap-5 items-start">
        <div className="flex-1 w-full min-w-0">
          <AnimationStage
            ref={stageRef}
            animationId={animationId}
            settings={settings}
            paused={paused}
          />
        </div>

        {panelOpen && (
          <ControlSidebar
            animationId={animationId}
            onSelectAnimation={(id) => {
              setExportStatus({ type: 'idle', message: '' });
              setAnimationId(id);
            }}
            settings={settings}
            onUpdateLightfall={(patch) =>
              setSettings((prev) => ({
                ...prev,
                lightfall: { ...prev.lightfall, ...patch },
              }))
            }
            onUpdateThreePoint={(patch) =>
              setSettings((prev) => ({
                ...prev,
                'three-point': { ...prev['three-point'], ...patch },
              }))
            }
            onUpdateNeonTunnel={(patch) =>
              setSettings((prev) => ({
                ...prev,
                'neon-tunnel': { ...prev['neon-tunnel'], ...patch },
              }))
            }
            onUpdateKiriKanan={(patch) =>
              setSettings((prev) => ({
                ...prev,
                'kiri-kanan': { ...prev['kiri-kanan'], ...patch },
              }))
            }
            onUpdateWarpStarfield={(patch) =>
              setSettings((prev) => ({
                ...prev,
                'warp-starfield': { ...prev['warp-starfield'], ...patch },
              }))
            }
            onUpdateWaveRibbon={(patch) =>
              setSettings((prev) => ({
                ...prev,
                'wave-ribbon': { ...prev['wave-ribbon'], ...patch },
              }))
            }
            onUpdateCyberGrid={(patch) =>
              setSettings((prev) => ({
                ...prev,
                'cyber-grid': { ...prev['cyber-grid'], ...patch },
              }))
            }
            onUpdateOrbitalRings={(patch) =>
              setSettings((prev) => ({
                ...prev,
                'orbital-rings': { ...prev['orbital-rings'], ...patch },
              }))
            }
            onResetCurrent={handleResetCurrent}
            exportDuration={exportDuration}
            onChangeDuration={setExportDuration}
            exportFps={exportFps}
            onChangeFps={setExportFps}
            exportResolution={exportResolution}
            onChangeResolution={setExportResolution}
            isExporting={isExporting}
            exportProgress={exportProgress}
            exportStatus={exportStatus}
            onExportMp4={handleExportMp4}
            onCancelExport={handleCancelExport}
            onCapturePng={() => stageRef.current?.capturePng()}
          />
        )}
      </main>
    </div>
  );
}

export default App;
