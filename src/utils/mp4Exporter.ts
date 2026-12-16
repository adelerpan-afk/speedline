import {
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  getFirstEncodableVideoCodec,
} from 'mediabunny';

export interface Mp4ExportOptions {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  duration: number;
  fps: number;
  renderFrame: (elapsedSeconds: number, dtSeconds: number) => void;
  onProgress?: (currentFrame: number, totalFrames: number) => void;
  signal?: AbortSignal;
}

export async function exportCanvasToMp4({
  canvas,
  width,
  height,
  duration,
  fps,
  renderFrame,
  onProgress,
  signal,
}: Mp4ExportOptions): Promise<Blob> {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error(
      'WebCodecs VideoEncoder tidak tersedia di browser ini. Gunakan Chrome, Edge, atau Safari terbaru.'
    );
  }

  const safeFps = Math.min(120, Math.max(1, Math.round(fps)));
  const safeDuration = Math.min(60, Math.max(0.5, duration));
  const totalFrames = Math.max(1, Math.round(safeDuration * safeFps));
  const frameDuration = 1 / safeFps;

  const format = new Mp4OutputFormat({ fastStart: 'in-memory' });
  const quality = new Quality('high');

  const supportedCodecs = format.getSupportedVideoCodecs();
  const preferredOrder = ['avc', 'hevc', 'vp9', 'av1'].filter((c) =>
    supportedCodecs.includes(c as (typeof supportedCodecs)[number])
  ) as typeof supportedCodecs;

  const codec = await getFirstEncodableVideoCodec(preferredOrder, {
    width,
    height,
    frameRate: safeFps,
    quality,
  });

  if (!codec) {
    throw new Error(
      `Tidak ada codec video MP4 yang didukung pada resolusi ${width}×${height} @ ${safeFps} FPS.`
    );
  }

  const output = new Output({
    format,
    target: new BufferTarget(),
  });

  const videoSource = new CanvasSource(canvas, {
    codec,
    quality,
    keyFrameInterval: 2,
  });

  output.addVideoTrack(videoSource, {
    frameRate: safeFps,
  });

  await output.start();

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        await output.cancel();
        throw new DOMException('Export dibatalkan oleh pengguna.', 'AbortError');
      }

      const timestamp = i * frameDuration;
      renderFrame(timestamp, frameDuration);
      await videoSource.add(timestamp, frameDuration);

      onProgress?.(i + 1, totalFrames);

      // Yield to browser UI thread so progress & cancel button remain responsive
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    videoSource.close();
    await output.finalize();

    const buffer = output.target.buffer;
    if (!buffer) {
      throw new Error('Gagal menghasilkan buffer MP4.');
    }

    return new Blob([buffer], { type: 'video/mp4' });
  } catch (err) {
    if (output.state === 'started') {
      await output.cancel().catch(() => {});
    }
    throw err;
  }
}
