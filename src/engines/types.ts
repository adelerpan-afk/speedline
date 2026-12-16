export interface SceneController<TSettings> {
  updateSettings(next: TSettings): void;
  setPaused(paused: boolean): void;
  resize(): void;
  beginExport(width: number, height: number): HTMLCanvasElement;
  renderExportFrame(elapsedSeconds: number, dtSeconds: number): void;
  endExport(): void;
  capturePng(): string | null;
  dispose(): void;
}
