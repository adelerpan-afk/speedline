import type { ReactNode } from 'react';
import { Download, Film, RotateCcw, Shuffle, X } from 'lucide-react';
import {
  ANIMATION_OPTIONS,
  EXPORT_RESOLUTIONS,
  type AllAnimationSettings,
  type AnimationId,
  type CyberGridSettings,
  type ExportResolution,
  type KiriKananSettings,
  type LightfallSettings,
  type NeonTunnelSettings,
  type OrbitalRingsSettings,
  type ThreePointSettings,
  type WarpStarfieldSettings,
  type WaveRibbonSettings,
} from '../types/animations';

interface ControlSidebarProps {
  animationId: AnimationId;
  onSelectAnimation: (id: AnimationId) => void;
  settings: AllAnimationSettings;
  onUpdateLightfall: (patch: Partial<LightfallSettings>) => void;
  onUpdateThreePoint: (patch: Partial<ThreePointSettings>) => void;
  onUpdateNeonTunnel: (patch: Partial<NeonTunnelSettings>) => void;
  onUpdateKiriKanan: (patch: Partial<KiriKananSettings>) => void;
  onUpdateWarpStarfield: (patch: Partial<WarpStarfieldSettings>) => void;
  onUpdateWaveRibbon: (patch: Partial<WaveRibbonSettings>) => void;
  onUpdateCyberGrid: (patch: Partial<CyberGridSettings>) => void;
  onUpdateOrbitalRings: (patch: Partial<OrbitalRingsSettings>) => void;
  onResetCurrent: () => void;
  exportDuration: number;
  onChangeDuration: (val: number) => void;
  exportFps: number;
  onChangeFps: (val: number) => void;
  exportResolution: ExportResolution['id'];
  onChangeResolution: (id: ExportResolution['id']) => void;
  isExporting: boolean;
  exportProgress: { current: number; total: number };
  exportStatus: { type: 'idle' | 'info' | 'success' | 'error'; message: string };
  onExportMp4: () => void;
  onCancelExport: () => void;
  onCapturePng: () => void;
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  decimals = 2,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  decimals?: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <label className="text-xs text-slate-300 w-24 shrink-0 truncate" title={label}>
        {label}
      </label>
      <input
        type="range"
        className="studio-slider flex-1 min-w-0"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      <span className="font-mono-tabular text-xs text-slate-400 w-12 text-right shrink-0">
        {value.toFixed(decimals)}
      </span>
    </div>
  );
}

function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label className="text-xs text-slate-300">{label}</label>
      <div className="flex items-center gap-2">
        <span className="font-mono-tabular text-xs text-slate-400 uppercase">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-7 h-7 rounded-md border border-[#2a314a] bg-transparent cursor-pointer p-0.5"
        />
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-slate-300">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
          checked ? 'bg-sky-500' : 'bg-[#2a314a]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </div>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="py-4 border-b border-[#1c2234] last:border-b-0">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold text-slate-200 tracking-wide">{title}</h2>
        {action}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function randomHexColor(): string {
  const h = Math.random();
  const s = 0.65 + Math.random() * 0.35;
  const l = 0.52 + Math.random() * 0.3;
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const r = Math.round(hue2rgb(p, q, h + 1 / 3) * 255);
  const g = Math.round(hue2rgb(p, q, h) * 255);
  const b = Math.round(hue2rgb(p, q, h - 1 / 3) * 255);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

export function ControlSidebar({
  animationId,
  onSelectAnimation,
  settings,
  onUpdateLightfall,
  onUpdateThreePoint,
  onUpdateNeonTunnel,
  onUpdateKiriKanan,
  onUpdateWarpStarfield,
  onUpdateWaveRibbon,
  onUpdateCyberGrid,
  onUpdateOrbitalRings,
  onResetCurrent,
  exportDuration,
  onChangeDuration,
  exportFps,
  onChangeFps,
  exportResolution,
  onChangeResolution,
  isExporting,
  exportProgress,
  exportStatus,
  onExportMp4,
  onCancelExport,
  onCapturePng,
}: ControlSidebarProps) {
  const activeMeta = ANIMATION_OPTIONS.find((item) => item.id === animationId)!;
  const pct =
    exportProgress.total > 0
      ? Math.min(100, (exportProgress.current / exportProgress.total) * 100)
      : 0;

  return (
    <aside className="w-full lg:w-[360px] shrink-0 bg-[#0d101b] border border-[#1d2336] rounded-xl flex flex-col lg:max-h-[calc(100vh-104px)] overflow-hidden">
      <div className="px-4 overflow-y-auto flex-1">
        {/* Dropdown Pilihan Animasi */}
        <Section title="Pilih Animasi">
          <div>
            <label htmlFor="animation-select" className="sr-only">
              Pilih Animasi
            </label>
            <select
              id="animation-select"
              value={animationId}
              disabled={isExporting}
              onChange={(e) => onSelectAnimation(e.target.value as AnimationId)}
              className="w-full bg-[#131828] border border-[#27304a] text-slate-100 text-sm rounded-lg px-3 py-2.5 outline-none focus:border-sky-400 transition-colors cursor-pointer disabled:opacity-50"
            >
              {ANIMATION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#131828] text-slate-100">
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              {activeMeta.description}
            </p>
          </div>
        </Section>

        {/* Export MP4 (Mediabunny) */}
        <Section title="Export Video MP4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="export-duration"
                className="block text-xs text-slate-300 mb-1.5"
              >
                Durasi (detik)
              </label>
              <input
                id="export-duration"
                type="number"
                min={0.5}
                max={60}
                step={0.5}
                disabled={isExporting}
                value={exportDuration}
                onChange={(e) =>
                  onChangeDuration(Math.max(0.5, Math.min(60, parseFloat(e.target.value) || 5)))
                }
                className="font-mono-tabular w-full bg-[#131828] border border-[#27304a] text-slate-100 text-xs rounded-lg px-3 py-2 outline-none focus:border-sky-400 disabled:opacity-50"
              />
            </div>

            <div>
              <label htmlFor="export-fps" className="block text-xs text-slate-300 mb-1.5">
                FPS
              </label>
              <input
                id="export-fps"
                type="number"
                min={1}
                max={120}
                step={1}
                disabled={isExporting}
                value={exportFps}
                onChange={(e) =>
                  onChangeFps(Math.max(1, Math.min(120, parseInt(e.target.value, 10) || 30)))
                }
                className="font-mono-tabular w-full bg-[#131828] border border-[#27304a] text-slate-100 text-xs rounded-lg px-3 py-2 outline-none focus:border-sky-400 disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">Preset FPS</span>
            <div className="flex items-center gap-1.5">
              {[24, 30, 60].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={isExporting}
                  onClick={() => onChangeFps(preset)}
                  className={`font-mono-tabular px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    exportFps === preset
                      ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                      : 'bg-[#131828] border-[#252c42] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="export-res" className="block text-xs text-slate-300 mb-1.5">
              Resolusi MP4
            </label>
            <select
              id="export-res"
              value={exportResolution}
              disabled={isExporting}
              onChange={(e) => onChangeResolution(e.target.value as ExportResolution['id'])}
              className="w-full bg-[#131828] border border-[#27304a] text-slate-100 text-xs rounded-lg px-3 py-2 outline-none focus:border-sky-400 cursor-pointer disabled:opacity-50"
            >
              {EXPORT_RESOLUTIONS.map((res) => (
                <option key={res.id} value={res.id} className="bg-[#131828]">
                  {res.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onExportMp4}
              disabled={isExporting}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Film className="w-4 h-4" />
              {isExporting ? 'Mengekspor MP4...' : 'Export MP4'}
            </button>

            <button
              type="button"
              onClick={onCapturePng}
              disabled={isExporting}
              title="Simpan frame saat ini sebagai PNG"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#161c2e] hover:bg-[#1e263d] border border-[#2a334e] text-slate-200 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
          </div>

          {isExporting && (
            <div className="space-y-2 pt-1">
              <div className="w-full h-2 bg-[#171d2f] rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-[width] duration-150"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs text-slate-300">
                  Frame {exportProgress.current}/{exportProgress.total} ({pct.toFixed(0)}%)
                </span>
                <button
                  type="button"
                  onClick={onCancelExport}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:bg-rose-500/25 text-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <X className="w-3 h-3" />
                  Batal
                </button>
              </div>
            </div>
          )}

          {exportStatus.message && !isExporting && (
            <p
              className={`text-xs leading-relaxed ${
                exportStatus.type === 'error'
                  ? 'text-rose-400'
                  : exportStatus.type === 'success'
                  ? 'text-emerald-400'
                  : 'text-slate-400'
              }`}
            >
              {exportStatus.message}
            </p>
          )}
        </Section>

        {/* Pengaturan Dinamis per Animasi */}
        <Section
          title="Parameter Animasi"
          action={
            <button
              type="button"
              onClick={onResetCurrent}
              disabled={isExporting}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          }
        >
          {animationId === 'lightfall' && (
            <LightfallControls
              s={settings.lightfall}
              onChange={onUpdateLightfall}
            />
          )}
          {animationId === 'three-point' && (
            <ThreePointControls
              s={settings['three-point']}
              onChange={onUpdateThreePoint}
            />
          )}
          {animationId === 'neon-tunnel' && (
            <NeonTunnelControls
              s={settings['neon-tunnel']}
              onChange={onUpdateNeonTunnel}
            />
          )}
          {animationId === 'kiri-kanan' && (
            <KiriKananControls
              s={settings['kiri-kanan']}
              onChange={onUpdateKiriKanan}
            />
          )}
          {animationId === 'warp-starfield' && (
            <WarpStarfieldControls
              s={settings['warp-starfield']}
              onChange={onUpdateWarpStarfield}
            />
          )}
          {animationId === 'wave-ribbon' && (
            <WaveRibbonControls
              s={settings['wave-ribbon']}
              onChange={onUpdateWaveRibbon}
            />
          )}
          {animationId === 'cyber-grid' && (
            <CyberGridControls
              s={settings['cyber-grid']}
              onChange={onUpdateCyberGrid}
            />
          )}
          {animationId === 'orbital-rings' && (
            <OrbitalRingsControls
              s={settings['orbital-rings']}
              onChange={onUpdateOrbitalRings}
            />
          )}
        </Section>
      </div>
    </aside>
  );
}

function LightfallControls({
  s,
  onChange,
}: {
  s: LightfallSettings;
  onChange: (patch: Partial<LightfallSettings>) => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-300">Palet Warna</span>
        <div className="flex items-center gap-1.5">
          {s.colors.map((c, idx) => (
            <input
              key={idx}
              type="color"
              value={c}
              onChange={(e) => {
                const next: [string, string, string] = [...s.colors] as [string, string, string];
                next[idx] = e.target.value;
                onChange({ colors: next });
              }}
              className="w-7 h-7 rounded-md border border-[#2a314a] bg-transparent cursor-pointer p-0.5"
            />
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                colors: [randomHexColor(), randomHexColor(), randomHexColor()],
              })
            }
            title="Acak warna"
            className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#161c2e] border border-[#2a334e] text-slate-300 hover:text-white cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <ColorRow label="Bg Color" value={s.bgColor} onChange={(bgColor) => onChange({ bgColor })} />
      <SliderRow label="Speed" value={s.speed} min={0.05} max={2.0} step={0.05} onChange={(speed) => onChange({ speed })} />
      <SliderRow label="Streaks" value={s.streakCount} min={1} max={16} step={1} decimals={0} onChange={(streakCount) => onChange({ streakCount })} />
      <SliderRow label="Width" value={s.streakWidth} min={0.1} max={3.0} step={0.05} onChange={(streakWidth) => onChange({ streakWidth })} />
      <SliderRow label="Length" value={s.streakLength} min={0.05} max={3.0} step={0.05} onChange={(streakLength) => onChange({ streakLength })} />
      <SliderRow label="Density" value={s.density} min={0.05} max={2.0} step={0.05} onChange={(density) => onChange({ density })} />
      <SliderRow label="Zoom" value={s.zoom} min={0.5} max={8.0} step={0.1} decimals={1} onChange={(zoom) => onChange({ zoom })} />
      <SliderRow label="Glow" value={s.glow} min={0.1} max={3.0} step={0.05} onChange={(glow) => onChange({ glow })} />
      <SliderRow label="Twinkle" value={s.twinkle} min={0.0} max={2.0} step={0.05} onChange={(twinkle) => onChange({ twinkle })} />
      <SliderRow label="Bg Glow" value={s.bgGlow} min={0.0} max={2.0} step={0.05} onChange={(bgGlow) => onChange({ bgGlow })} />
      <SliderRow label="Opacity" value={s.opacity} min={0.1} max={1.0} step={0.05} onChange={(opacity) => onChange({ opacity })} />
      <ToggleRow label="Interaksi Mouse" checked={s.mouseEnabled} onChange={(mouseEnabled) => onChange({ mouseEnabled })} />
      <SliderRow label="Mouse Strength" value={s.mouseStrength} min={0.0} max={2.0} step={0.05} onChange={(mouseStrength) => onChange({ mouseStrength })} />
      <SliderRow label="Mouse Radius" value={s.mouseRadius} min={0.1} max={4.0} step={0.05} onChange={(mouseRadius) => onChange({ mouseRadius })} />
      <SliderRow label="Mouse Damping" value={s.mouseDampening} min={0.0} max={0.8} step={0.01} onChange={(mouseDampening) => onChange({ mouseDampening })} />
    </>
  );
}

function ThreePointControls({
  s,
  onChange,
}: {
  s: ThreePointSettings;
  onChange: (patch: Partial<ThreePointSettings>) => void;
}) {
  return (
    <>
      <ColorRow label="Warna Kiri" value={s.colorLeft} onChange={(colorLeft) => onChange({ colorLeft })} />
      <ColorRow label="Warna Tengah" value={s.colorMiddle} onChange={(colorMiddle) => onChange({ colorMiddle })} />
      <ColorRow label="Warna Kanan" value={s.colorRight} onChange={(colorRight) => onChange({ colorRight })} />
      <ColorRow label="Bg Color" value={s.bgColor} onChange={(bgColor) => onChange({ bgColor })} />
      <SliderRow label="Speed" value={s.speed} min={0.05} max={3.0} step={0.05} onChange={(speed) => onChange({ speed })} />
      <SliderRow label="Line Width" value={s.lineWidth} min={0.1} max={2.0} step={0.05} onChange={(lineWidth) => onChange({ lineWidth })} />
      <SliderRow label="Line Length" value={s.lineLength} min={1.0} max={15.0} step={0.5} decimals={1} onChange={(lineLength) => onChange({ lineLength })} />
      <SliderRow label="Garis / Lajur" value={s.countPerTrack} min={5} max={80} step={1} decimals={0} onChange={(countPerTrack) => onChange({ countPerTrack })} />
      <SliderRow label="Jarak Kiri" value={s.trackDistanceLeft} min={0.5} max={12.0} step={0.5} decimals={1} onChange={(trackDistanceLeft) => onChange({ trackDistanceLeft })} />
      <SliderRow label="Jarak Kanan" value={s.trackDistanceRight} min={0.5} max={12.0} step={0.5} decimals={1} onChange={(trackDistanceRight) => onChange({ trackDistanceRight })} />
      <SliderRow label="Bloom Strength" value={s.bloomStrength} min={0} max={3.5} step={0.1} decimals={1} onChange={(bloomStrength) => onChange({ bloomStrength })} />
      <SliderRow label="Bloom Radius" value={s.bloomRadius} min={0} max={1.0} step={0.05} onChange={(bloomRadius) => onChange({ bloomRadius })} />
      <SliderRow label="Bloom Threshold" value={s.bloomThreshold} min={0} max={1.0} step={0.05} onChange={(bloomThreshold) => onChange({ bloomThreshold })} />
    </>
  );
}

function WarpStarfieldControls({
  s,
  onChange,
}: {
  s: WarpStarfieldSettings;
  onChange: (patch: Partial<WarpStarfieldSettings>) => void;
}) {
  return (
    <>
      <ColorRow label="Warna Utama" value={s.colorPrimary} onChange={(colorPrimary) => onChange({ colorPrimary })} />
      <ColorRow label="Warna Kedua" value={s.colorSecondary} onChange={(colorSecondary) => onChange({ colorSecondary })} />
      <ColorRow label="Bg Color" value={s.bgColor} onChange={(bgColor) => onChange({ bgColor })} />
      <SliderRow label="Jumlah Garis" value={s.lineCount} min={50} max={900} step={10} decimals={0} onChange={(lineCount) => onChange({ lineCount })} />
      <SliderRow label="Speed" value={s.speed} min={0.1} max={4.0} step={0.1} decimals={1} onChange={(speed) => onChange({ speed })} />
      <SliderRow label="Panjang Garis" value={s.streakLength} min={1.0} max={18.0} step={0.5} decimals={1} onChange={(streakLength) => onChange({ streakLength })} />
      <SliderRow label="Radius Luar" value={s.spreadRadius} min={6} max={35} step={1} decimals={0} onChange={(spreadRadius) => onChange({ spreadRadius })} />
      <SliderRow label="Radius Dalam" value={s.innerRadius} min={0.3} max={6.0} step={0.1} decimals={1} onChange={(innerRadius) => onChange({ innerRadius })} />
      <SliderRow label="Bloom Strength" value={s.bloomStrength} min={0} max={3.5} step={0.1} decimals={1} onChange={(bloomStrength) => onChange({ bloomStrength })} />
      <SliderRow label="Bloom Radius" value={s.bloomRadius} min={0} max={1.0} step={0.05} onChange={(bloomRadius) => onChange({ bloomRadius })} />
      <SliderRow label="Bloom Threshold" value={s.bloomThreshold} min={0} max={1.0} step={0.05} onChange={(bloomThreshold) => onChange({ bloomThreshold })} />
    </>
  );
}

function WaveRibbonControls({
  s,
  onChange,
}: {
  s: WaveRibbonSettings;
  onChange: (patch: Partial<WaveRibbonSettings>) => void;
}) {
  return (
    <>
      <ColorRow label="Warna Awal" value={s.colorStart} onChange={(colorStart) => onChange({ colorStart })} />
      <ColorRow label="Warna Akhir" value={s.colorEnd} onChange={(colorEnd) => onChange({ colorEnd })} />
      <ColorRow label="Bg Color" value={s.bgColor} onChange={(bgColor) => onChange({ bgColor })} />
      <SliderRow label="Jumlah Garis" value={s.lineCount} min={6} max={60} step={1} decimals={0} onChange={(lineCount) => onChange({ lineCount })} />
      <SliderRow label="Speed" value={s.speed} min={0.1} max={3.5} step={0.1} decimals={1} onChange={(speed) => onChange({ speed })} />
      <SliderRow label="Amplitudo" value={s.amplitude} min={0.2} max={4.5} step={0.1} decimals={1} onChange={(amplitude) => onChange({ amplitude })} />
      <SliderRow label="Frekuensi" value={s.frequency} min={0.1} max={1.2} step={0.05} onChange={(frequency) => onChange({ frequency })} />
      <SliderRow label="Jarak Antar Garis" value={s.spacing} min={0.15} max={1.2} step={0.05} onChange={(spacing) => onChange({ spacing })} />
      <SliderRow label="Pergeseran Fase" value={s.phaseShift} min={0.0} max={0.8} step={0.02} onChange={(phaseShift) => onChange({ phaseShift })} />
      <ToggleRow label="Orbit Mouse" checked={s.mouseEnabled} onChange={(mouseEnabled) => onChange({ mouseEnabled })} />
      <SliderRow label="Bloom Strength" value={s.bloomStrength} min={0} max={3.5} step={0.1} decimals={1} onChange={(bloomStrength) => onChange({ bloomStrength })} />
      <SliderRow label="Bloom Radius" value={s.bloomRadius} min={0} max={1.0} step={0.05} onChange={(bloomRadius) => onChange({ bloomRadius })} />
      <SliderRow label="Bloom Threshold" value={s.bloomThreshold} min={0} max={1.0} step={0.05} onChange={(bloomThreshold) => onChange({ bloomThreshold })} />
    </>
  );
}

function CyberGridControls({
  s,
  onChange,
}: {
  s: CyberGridSettings;
  onChange: (patch: Partial<CyberGridSettings>) => void;
}) {
  return (
    <>
      <ColorRow label="Warna Grid" value={s.colorGrid} onChange={(colorGrid) => onChange({ colorGrid })} />
      <ColorRow label="Warna Aksen" value={s.colorAccent} onChange={(colorAccent) => onChange({ colorAccent })} />
      <ColorRow label="Bg Color" value={s.bgColor} onChange={(bgColor) => onChange({ bgColor })} />
      <SliderRow label="Speed" value={s.speed} min={1} max={35} step={1} decimals={0} onChange={(speed) => onChange({ speed })} />
      <SliderRow label="Kepadatan Grid" value={s.divisions} min={12} max={48} step={2} decimals={0} onChange={(divisions) => onChange({ divisions })} />
      <SliderRow label="Tinggi Gelombang" value={s.waveHeight} min={0.0} max={8.0} step={0.2} decimals={1} onChange={(waveHeight) => onChange({ waveHeight })} />
      <SliderRow label="Lebar Jalur" value={s.valleyWidth} min={1.0} max={14.0} step={0.5} decimals={1} onChange={(valleyWidth) => onChange({ valleyWidth })} />
      <SliderRow label="Lebar Grid" value={s.gridWidth} min={25} max={90} step={5} decimals={0} onChange={(gridWidth) => onChange({ gridWidth })} />
      <SliderRow label="Bloom Strength" value={s.bloomStrength} min={0} max={3.5} step={0.1} decimals={1} onChange={(bloomStrength) => onChange({ bloomStrength })} />
      <SliderRow label="Bloom Radius" value={s.bloomRadius} min={0} max={1.0} step={0.05} onChange={(bloomRadius) => onChange({ bloomRadius })} />
      <SliderRow label="Bloom Threshold" value={s.bloomThreshold} min={0} max={1.0} step={0.05} onChange={(bloomThreshold) => onChange({ bloomThreshold })} />
    </>
  );
}

function OrbitalRingsControls({
  s,
  onChange,
}: {
  s: OrbitalRingsSettings;
  onChange: (patch: Partial<OrbitalRingsSettings>) => void;
}) {
  return (
    <>
      <ColorRow label="Warna Dalam" value={s.colorInner} onChange={(colorInner) => onChange({ colorInner })} />
      <ColorRow label="Warna Luar" value={s.colorOuter} onChange={(colorOuter) => onChange({ colorOuter })} />
      <ColorRow label="Bg Color" value={s.bgColor} onChange={(bgColor) => onChange({ bgColor })} />
      <SliderRow label="Jumlah Cincin" value={s.ringCount} min={4} max={32} step={1} decimals={0} onChange={(ringCount) => onChange({ ringCount })} />
      <SliderRow label="Speed" value={s.speed} min={0.1} max={2.5} step={0.05} onChange={(speed) => onChange({ speed })} />
      <SliderRow label="Radius Min" value={s.minRadius} min={0.5} max={4.0} step={0.1} decimals={1} onChange={(minRadius) => onChange({ minRadius })} />
      <SliderRow label="Radius Max" value={s.maxRadius} min={3.0} max={10.0} step={0.2} decimals={1} onChange={(maxRadius) => onChange({ maxRadius })} />
      <SliderRow label="Kemiringan 3D" value={s.tiltSpread} min={0.0} max={1.5} step={0.05} onChange={(tiltSpread) => onChange({ tiltSpread })} />
      <SliderRow label="Panjang Busur" value={s.arcCoverage} min={0.25} max={0.98} step={0.03} onChange={(arcCoverage) => onChange({ arcCoverage })} />
      <ToggleRow label="Orbit Mouse" checked={s.mouseEnabled} onChange={(mouseEnabled) => onChange({ mouseEnabled })} />
      <SliderRow label="Bloom Strength" value={s.bloomStrength} min={0} max={3.5} step={0.1} decimals={1} onChange={(bloomStrength) => onChange({ bloomStrength })} />
      <SliderRow label="Bloom Radius" value={s.bloomRadius} min={0} max={1.0} step={0.05} onChange={(bloomRadius) => onChange({ bloomRadius })} />
      <SliderRow label="Bloom Threshold" value={s.bloomThreshold} min={0} max={1.0} step={0.05} onChange={(bloomThreshold) => onChange({ bloomThreshold })} />
    </>
  );
}

function NeonTunnelControls({
  s,
  onChange,
}: {
  s: NeonTunnelSettings;
  onChange: (patch: Partial<NeonTunnelSettings>) => void;
}) {
  return (
    <>
      <ColorRow label="Core Color" value={s.colorCore} onChange={(colorCore) => onChange({ colorCore })} />
      <ColorRow label="Bg Color" value={s.bgColor} onChange={(bgColor) => onChange({ bgColor })} />
      <SliderRow label="Speed" value={s.speed} min={0.0002} max={0.006} step={0.0002} decimals={4} onChange={(speed) => onChange({ speed })} />
      <SliderRow label="Jumlah Kabel" value={s.numCables} min={6} max={60} step={2} decimals={0} onChange={(numCables) => onChange({ numCables })} />
      <SliderRow label="Radius Lorong" value={s.tunnelRadius} min={0.8} max={6.0} step={0.1} decimals={1} onChange={(tunnelRadius) => onChange({ tunnelRadius })} />
      <SliderRow label="Partikel" value={s.particleCount} min={100} max={1600} step={50} decimals={0} onChange={(particleCount) => onChange({ particleCount })} />
      <SliderRow label="Ukuran Partikel" value={s.particleSize} min={0.05} max={0.8} step={0.05} onChange={(particleSize) => onChange({ particleSize })} />
      <SliderRow label="Bloom Strength" value={s.bloomStrength} min={0} max={3.5} step={0.1} decimals={1} onChange={(bloomStrength) => onChange({ bloomStrength })} />
      <SliderRow label="Bloom Radius" value={s.bloomRadius} min={0} max={1.0} step={0.05} onChange={(bloomRadius) => onChange({ bloomRadius })} />
      <SliderRow label="Bloom Threshold" value={s.bloomThreshold} min={0} max={1.0} step={0.05} onChange={(bloomThreshold) => onChange({ bloomThreshold })} />
    </>
  );
}

function KiriKananControls({
  s,
  onChange,
}: {
  s: KiriKananSettings;
  onChange: (patch: Partial<KiriKananSettings>) => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-300">Palet Garis</span>
        <button
          type="button"
          onClick={() => {
            const nextPalette = Array.from({ length: 6 }, () => randomHexColor());
            onChange({ palette: nextPalette });
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#161c2e] border border-[#2a334e] text-slate-200 hover:border-sky-400 text-xs cursor-pointer whitespace-nowrap shrink-0"
        >
          <Shuffle className="w-3.5 h-3.5" />
          Acak Warna
        </button>
      </div>
      <ColorRow label="Bg Color" value={s.bgColor} onChange={(bgColor) => onChange({ bgColor })} />
      <SliderRow label="Speed" value={s.speed} min={0.0} max={1.0} step={0.01} onChange={(speed) => onChange({ speed })} />
      <SliderRow label="Line Length" value={s.lineLength} min={1.0} max={10.0} step={0.5} decimals={1} onChange={(lineLength) => onChange({ lineLength })} />
      <SliderRow label="X Min" value={s.xMin} min={-25} max={0} step={1} decimals={0} onChange={(xMin) => onChange({ xMin })} />
      <SliderRow label="X Max" value={s.xMax} min={0} max={25} step={1} decimals={0} onChange={(xMax) => onChange({ xMax })} />
      <SliderRow label="Y Min" value={s.yMin} min={-10} max={0} step={0.5} decimals={1} onChange={(yMin) => onChange({ yMin })} />
      <SliderRow label="Y Max" value={s.yMax} min={0} max={10} step={0.5} decimals={1} onChange={(yMax) => onChange({ yMax })} />
      <SliderRow label="Vertical Rows" value={s.verticalLines} min={5} max={80} step={1} decimals={0} onChange={(verticalLines) => onChange({ verticalLines })} />
      <SliderRow label="Lines / Row" value={s.linesPerRow} min={5} max={40} step={1} decimals={0} onChange={(linesPerRow) => onChange({ linesPerRow })} />
      <SliderRow label="Opacity Min" value={s.opacityMin} min={0} max={1} step={0.05} onChange={(opacityMin) => onChange({ opacityMin })} />
      <SliderRow label="Opacity Max" value={s.opacityMax} min={0} max={1} step={0.05} onChange={(opacityMax) => onChange({ opacityMax })} />
      <SliderRow label="Z Spread" value={s.zSpread} min={0} max={6} step={0.5} decimals={1} onChange={(zSpread) => onChange({ zSpread })} />
      <ToggleRow label="Orbit Mouse" checked={s.mouseEnabled} onChange={(mouseEnabled) => onChange({ mouseEnabled })} />
      <SliderRow label="Bloom Strength" value={s.bloomStrength} min={0} max={3.0} step={0.1} decimals={1} onChange={(bloomStrength) => onChange({ bloomStrength })} />
      <SliderRow label="Bloom Radius" value={s.bloomRadius} min={0} max={1.0} step={0.05} onChange={(bloomRadius) => onChange({ bloomRadius })} />
      <SliderRow label="Bloom Threshold" value={s.bloomThreshold} min={0} max={1.0} step={0.05} onChange={(bloomThreshold) => onChange({ bloomThreshold })} />
    </>
  );
}
