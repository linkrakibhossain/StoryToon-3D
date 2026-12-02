import type { StageEngine } from '../three/stageEngine';
import type { VideoResolution } from '../types/studio';

export interface SupportedVideoFormat {
  mimeType: string;
  extension: 'mp4' | 'webm';
  label: string;
}

export function detectSupportedVideoFormat(): SupportedVideoFormat {
  if (typeof MediaRecorder === 'undefined') {
    return {
      mimeType: 'video/webm',
      extension: 'webm',
      label: 'WebM (fallback)',
    };
  }

  const candidates: SupportedVideoFormat[] = [
    {
      mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      extension: 'mp4',
      label: 'MP4 (H.264 + AAC)',
    },
    {
      mimeType: 'video/mp4;codecs=avc1,mp4a',
      extension: 'mp4',
      label: 'MP4',
    },
    {
      mimeType: 'video/mp4',
      extension: 'mp4',
      label: 'MP4',
    },
    {
      mimeType: 'video/webm;codecs=vp9,opus',
      extension: 'webm',
      label: 'WebM (VP9 + Opus)',
    },
    {
      mimeType: 'video/webm;codecs=vp8,opus',
      extension: 'webm',
      label: 'WebM (VP8 + Opus)',
    },
    {
      mimeType: 'video/webm',
      extension: 'webm',
      label: 'WebM',
    },
  ];

  for (const candidate of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
        return candidate;
      }
    } catch {
      // ignore invalid codec query
    }
  }

  return candidates[candidates.length - 1];
}

export interface ExportJobCallbacks {
  onProgress: (elapsedSec: number, totalSec: number) => void;
  signal: AbortSignal;
  monitorAudio?: boolean;
}

function createSilentAudioBuffer(
  ctx: AudioContext,
  durationSec: number
): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const frameCount = Math.max(1, Math.floor(sampleRate * Math.max(1, durationSec)));
  return ctx.createBuffer(1, frameCount, sampleRate);
}

function createResilientRecorder(
  stream: MediaStream,
  format: SupportedVideoFormat,
  width: number,
  height: number
): MediaRecorder {
  const targetBps = width * height > 900000 ? 5_500_000 : 3_200_000;
  const attempts: MediaRecorderOptions[] = [
    {
      mimeType: format.mimeType,
      videoBitsPerSecond: targetBps,
      audioBitsPerSecond: 128_000,
    },
    { mimeType: format.mimeType },
    {},
  ];

  for (const opts of attempts) {
    try {
      return new MediaRecorder(stream, opts);
    } catch {
      // try next fallback options
    }
  }
  return new MediaRecorder(stream);
}

export async function exportAnimatedVideo(
  engine: StageEngine,
  audioBuffer: AudioBuffer | null,
  durationSec: number,
  resolution: VideoResolution,
  callbacks: ExportJobCallbacks
): Promise<{ blob: Blob; format: SupportedVideoFormat }> {
  const format = detectSupportedVideoFormat();
  const canvas = engine.getCanvas();
  const duration = Math.max(1.5, audioBuffer?.duration || durationSec);

  // Enforce even dimensions for hardware video encoders
  const width = Math.max(256, Math.round(resolution.width / 2) * 2);
  const height = Math.max(256, Math.round(resolution.height / 2) * 2);

  engine.setExportResolution(width, height);
  engine.renderSingleExportFrame(0, 0.016);

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const audioDest = audioCtx.createMediaStreamDestination();
  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer ?? createSilentAudioBuffer(audioCtx, duration);
  source.connect(audioDest);

  if (callbacks.monitorAudio && audioBuffer) {
    source.connect(audioCtx.destination);
  }

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const recorder = createResilientRecorder(combinedStream, format, width, height);
  const actualMime = recorder.mimeType || format.mimeType;
  const actualExt: 'mp4' | 'webm' = actualMime.includes('mp4') ? 'mp4' : 'webm';
  const finalFormat: SupportedVideoFormat = {
    ...format,
    mimeType: actualMime,
    extension: actualExt,
  };

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return new Promise<{ blob: Blob; format: SupportedVideoFormat }>(
    (resolve, reject) => {
      let rafHandle = 0;
      let finished = false;

      const cleanup = async () => {
        cancelAnimationFrame(rafHandle);
        canvasStream.getTracks().forEach((t) => t.stop());
        audioDest.stream.getTracks().forEach((t) => t.stop());
        engine.restoreInteractiveSize();
        try {
          source.stop();
        } catch {
          // ignore if already stopped
        }
        try {
          await audioCtx.close();
        } catch {
          // ignore
        }
      };

      callbacks.signal.addEventListener('abort', async () => {
        if (finished) return;
        finished = true;
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        await cleanup();
        reject(new Error('Video generation was cancelled.'));
      });

      recorder.onerror = async () => {
        if (finished) return;
        finished = true;
        await cleanup();
        reject(new Error('MediaRecorder failed while encoding video.'));
      };

      recorder.onstop = async () => {
        if (finished) return;
        finished = true;
        const blob = new Blob(chunks, { type: actualMime || 'video/webm' });
        await cleanup();
        if (blob.size === 0) {
          reject(new Error('Generated video was empty. Please try a different resolution or browser.'));
          return;
        }
        resolve({ blob, format: finalFormat });
      };

      recorder.start(250);
      const audioStartTime = audioCtx.currentTime;
      source.start(audioStartTime, 0, duration);

      let lastTime = 0;
      const stepFrame = () => {
        if (finished || callbacks.signal.aborted) return;
        const elapsed = audioCtx.currentTime - audioStartTime;
        const clamped = Math.min(duration, Math.max(0, elapsed));
        const delta = Math.max(0.008, Math.min(0.1, clamped - lastTime || 0.033));
        lastTime = clamped;

        engine.renderSingleExportFrame(clamped, delta);
        callbacks.onProgress(clamped, duration);

        if (elapsed >= duration) {
          if (recorder.state === 'recording') {
            try {
              recorder.requestData();
            } catch {
              // ignore if unsupported
            }
            recorder.stop();
          }
          return;
        }

        rafHandle = requestAnimationFrame(stepFrame);
      };

      rafHandle = requestAnimationFrame(stepFrame);
    }
  );
}

export function triggerVideoDownload(blob: Blob, filename: string): void {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Delay URL cleanup so slower mobile download managers finish reading the blob
  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 15_000);
}

export async function shareOrSaveVideoMobile(
  blob: Blob,
  filename: string
): Promise<'shared' | 'unsupported' | 'cancelled'> {
  if (typeof navigator === 'undefined' || !navigator.share) {
    return 'unsupported';
  }
  try {
    const file = new File([blob], filename, {
      type: blob.type || 'video/webm',
    });
    if (navigator.canShare && !navigator.canShare({ files: [file] })) {
      return 'unsupported';
    }
    await navigator.share({
      title: '3D Cartoon Story Video',
      files: [file],
    });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
