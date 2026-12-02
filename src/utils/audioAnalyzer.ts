import type { AudioTrackData } from '../types/studio';

function extractWaveformPeaks(buffer: AudioBuffer, barCount = 140): number[] {
  const channel = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(channel.length / barCount));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < barCount; i++) {
    const start = i * step;
    const end = Math.min(channel.length, start + step);
    let peak = 0;
    for (let j = start; j < end; j += Math.max(1, Math.floor(step / 32))) {
      const abs = Math.abs(channel[j]);
      if (abs > peak) peak = abs;
    }
    peaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  return peaks.map((p) => Math.max(0.06, p / maxPeak));
}

function detectSpeechSegments(
  buffer: AudioBuffer
): Array<{ start: number; end: number; energy: number }> {
  const channel = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const duration = buffer.duration;
  const windowSec = 0.25;
  const windowSamples = Math.max(1, Math.floor(sampleRate * windowSec));
  const energies: number[] = [];

  for (let offset = 0; offset < channel.length; offset += windowSamples) {
    let sumSq = 0;
    const end = Math.min(channel.length, offset + windowSamples);
    for (let i = offset; i < end; i++) {
      sumSq += channel[i] * channel[i];
    }
    energies.push(Math.sqrt(sumSq / Math.max(1, end - offset)));
  }

  const avgEnergy =
    energies.reduce((acc, v) => acc + v, 0) / Math.max(1, energies.length);
  const threshold = avgEnergy * 0.35;

  const targetScenes = Math.max(1, Math.min(10, Math.round(duration / 4.2)));
  if (targetScenes === 1 || duration <= 4) {
    return [{ start: 0, end: duration, energy: avgEnergy }];
  }

  const cutTimes: number[] = [0];
  const idealStep = duration / targetScenes;

  for (let k = 1; k < targetScenes; k++) {
    const ideal = k * idealStep;
    const searchStart = Math.max(cutTimes[cutTimes.length - 1] + 1.5, ideal - 1.4);
    const searchEnd = Math.min(duration - 1.5, ideal + 1.4);
    let bestTime = ideal;
    let lowest = Infinity;

    const startWin = Math.floor(searchStart / windowSec);
    const endWin = Math.min(energies.length - 1, Math.ceil(searchEnd / windowSec));
    for (let w = startWin; w <= endWin; w++) {
      const e = energies[w];
      if (e < lowest && (e < threshold || lowest === Infinity)) {
        lowest = e;
        bestTime = w * windowSec;
      } else if (e < lowest) {
        lowest = e;
        bestTime = w * windowSec;
      }
    }
    cutTimes.push(Number(bestTime.toFixed(2)));
  }
  cutTimes.push(duration);

  const segments: Array<{ start: number; end: number; energy: number }> = [];
  for (let i = 0; i < cutTimes.length - 1; i++) {
    const start = cutTimes[i];
    const end = cutTimes[i + 1];
    const wStart = Math.floor(start / windowSec);
    const wEnd = Math.min(energies.length, Math.ceil(end / windowSec));
    let segEnergy = 0;
    for (let w = wStart; w < wEnd; w++) segEnergy += energies[w];
    segEnergy /= Math.max(1, wEnd - wStart);
    segments.push({ start, end, energy: segEnergy });
  }
  return segments;
}

export async function decodeAudioFile(file: File): Promise<AudioTrackData> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const waveformPeaks = extractWaveformPeaks(audioBuffer, 140);
    const speechSegments = detectSpeechSegments(audioBuffer);
    const objectUrl = URL.createObjectURL(file);

    return {
      fileName: file.name,
      duration: audioBuffer.duration,
      sampleRate: audioBuffer.sampleRate,
      waveformPeaks,
      speechSegments,
      audioBuffer,
      objectUrl,
    };
  } finally {
    await ctx.close();
  }
}

export async function decodeAudioBlob(
  blob: Blob,
  fileName: string
): Promise<AudioTrackData> {
  const file = new File([blob], fileName, { type: blob.type || 'audio/webm' });
  return decodeAudioFile(file);
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition
  );
}

export interface SpeechRecognitionHandle {
  stop: () => void;
}

export function startLiveSpeechTranscription(
  onTranscriptUpdate: (fullTranscript: string) => void,
  onError?: (msg: string) => void
): SpeechRecognitionHandle | null {
  if (!isSpeechRecognitionSupported()) return null;

  const SR =
    (window as unknown as Record<string, new () => SpeechRecognitionInstance>)
      .SpeechRecognition ||
    (window as unknown as Record<string, new () => SpeechRecognitionInstance>)
      .webkitSpeechRecognition;

  const recognition = new SR();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  let finalized = '';

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0]?.transcript || '';
      if (event.results[i].isFinal) {
        finalized += piece + ' ';
      } else {
        interim += piece;
      }
    }
    onTranscriptUpdate((finalized + interim).trim());
  };

  recognition.onerror = () => {
    onError?.('Live speech transcription paused or unavailable in this browser.');
  };

  try {
    recognition.start();
  } catch {
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
  };
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  start: () => void;
  stop: () => void;
}
