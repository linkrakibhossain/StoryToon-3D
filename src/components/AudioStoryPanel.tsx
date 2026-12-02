import {
  FileAudio,
  Info,
  Mic,
  Pause,
  Play,
  Sparkles,
  Square,
  Upload,
  Wand2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { SAMPLE_STORIES } from '../data/presets';
import type { AudioTrackData } from '../types/studio';
import {
  isSpeechRecognitionSupported,
  startLiveSpeechTranscription,
  type SpeechRecognitionHandle,
} from '../utils/audioAnalyzer';

interface AudioStoryPanelProps {
  audioTrack: AudioTrackData | null;
  audioSourceKind: 'upload' | 'mic' | null;
  storyText: string;
  sceneCount: number;
  usedStoryKeywords: boolean;
  isPlaying: boolean;
  currentTime: number;
  storyboardDuration: number;
  isDecodingAudio: boolean;
  audioError: string | null;
  onUploadFile: (file: File) => void;
  onRecordBlob: (blob: Blob, liveTranscript?: string) => void;
  onStoryTextChange: (text: string) => void;
  onAnalyzeStory: (overrideText?: string) => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenths}`;
}

export const AudioStoryPanel: React.FC<AudioStoryPanelProps> = ({
  audioTrack,
  audioSourceKind,
  storyText,
  sceneCount,
  usedStoryKeywords,
  isPlaying,
  currentTime,
  storyboardDuration,
  isDecodingAudio,
  audioError,
  onUploadFile,
  onRecordBlob,
  onStoryTextChange,
  onAnalyzeStory,
  onTogglePlay,
  onSeek,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement>(null);
  const [dragOver, setDragOver] = useState(false);

  // Microphone recording + live Web Speech transcription
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [micSeconds, setMicSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRef = useRef<SpeechRecognitionHandle | null>(null);
  const liveTranscriptRef = useRef('');
  const micTimerRef = useRef<number>(0);

  const speechSupported = isSpeechRecognitionSupported();

  // Draw waveform canvas whenever peaks or currentTime changes
  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas || !audioTrack) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#0B0E14';
    ctx.fillRect(0, 0, w, h);

    const peaks = audioTrack.waveformPeaks;
    const barWidth = w / peaks.length;
    const progress =
      audioTrack.duration > 0 ? currentTime / audioTrack.duration : 0;

    for (let i = 0; i < peaks.length; i++) {
      const barH = Math.max(4, peaks[i] * (h - 14));
      const x = i * barWidth;
      const y = (h - barH) / 2;
      const barProgress = i / peaks.length;
      ctx.fillStyle = barProgress <= progress ? '#F59E0B' : '#334155';
      ctx.fillRect(x + 1, y, Math.max(1.5, barWidth - 2), barH);
    }

    const headX = Math.max(1, Math.min(w - 2, progress * w));
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(headX - 1, 0, 2, h);
  }, [audioTrack, currentTime]);

  const handleWaveformClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!audioTrack || !waveformCanvasRef.current) return;
    const rect = waveformCanvasRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * audioTrack.duration);
  };

  const startMicRecording = async () => {
    setMicError(null);
    liveTranscriptRef.current = '';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        onRecordBlob(blob, liveTranscriptRef.current || undefined);
      };

      if (speechSupported) {
        speechRef.current = startLiveSpeechTranscription(
          (transcript) => {
            liveTranscriptRef.current = transcript;
            if (transcript.trim()) {
              onStoryTextChange(transcript);
            }
          },
          (msg) => setMicError(msg)
        );
      }

      mediaRecorderRef.current = rec;
      rec.start();
      setIsRecordingMic(true);
      setMicSeconds(0);
      micTimerRef.current = window.setInterval(() => {
        setMicSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setMicError(
        'Microphone permission unavailable. Paste your story above or upload an MP3/WAV file.'
      );
    }
  };

  const stopMicRecording = () => {
    clearInterval(micTimerRef.current);
    setIsRecordingMic(false);
    speechRef.current?.stop();
    speechRef.current = null;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <div className="space-y-6">
      {/* OPTION A: Write or Paste a Story */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Option A · Write or Paste Story
            </h2>
            <p className="text-[11px] text-slate-400">
              Turns each sentence into a matching 3D scene &amp; environment.
            </p>
          </div>
          <span className="text-[11px] text-amber-400 font-mono shrink-0">
            {sceneCount > 0 ? `${sceneCount} scenes` : 'Ready'}
          </span>
        </div>

        {/* Sample story quick testers */}
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_STORIES.map((sample) => (
            <button
              key={sample.title}
              type="button"
              onClick={() => {
                onStoryTextChange(sample.text);
                onAnalyzeStory(sample.text);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161B26] border border-white/10 hover:border-amber-500/60 text-[11px] text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
              <span>{sample.title}</span>
            </button>
          ))}
        </div>

        <textarea
          rows={5}
          value={storyText}
          onChange={(e) => onStoryTextChange(e.target.value)}
          placeholder="Write or paste your full story here... Example: 'Today we are going to work on our farm. Later we planted trees in the garden. At night, we looked at the beautiful moon and stars.'"
          className="w-full px-3 py-2.5 rounded-xl bg-[#0B0E14] border border-white/10 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-y min-h-[112px]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            {usedStoryKeywords && sceneCount > 0
              ? `Story analyzed (${storyboardDuration.toFixed(1)}s)`
              : 'Supports 14 worlds, weather, night/moon & 20 actions'}
          </span>

          <button
            type="button"
            onClick={() => onAnalyzeStory()}
            disabled={!storyText.trim() && !audioTrack}
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              storyText.trim() || audioTrack
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                : 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Analyze Story &amp; Build Scenes</span>
          </button>
        </div>
      </section>

      {/* OPTION B: Upload Narration Audio or Record Live */}
      <section className="space-y-3 pt-4 border-t border-white/10">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Option B · Narration Audio (Optional)
            </h2>
            <p className="text-[11px] text-slate-400">
              Upload MP3/WAV or record voice to sync soundtrack &amp; duration.
            </p>
          </div>
          <span className="text-xs text-slate-400">MP3 / WAV</span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) onUploadFile(file);
          }}
          className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
            dragOver
              ? 'border-amber-400 bg-amber-500/10'
              : 'border-white/15 bg-[#161B26] hover:border-white/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,audio/mpeg,audio/wav,audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file);
              e.target.value = '';
            }}
          />

          <Upload className="w-6 h-6 text-amber-400 mx-auto mb-1.5" />
          <div className="text-xs font-medium text-slate-100">
            {isDecodingAudio
              ? 'Decoding audio & detecting speech pauses...'
              : 'Drop MP3 or WAV narration file here'}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {speechSupported
              ? 'Live mic recording auto-transcribes your speech into Option A.'
              : 'Upload voice audio & pair with your story text above.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 mt-3.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileAudio className="w-3.5 h-3.5 text-amber-400" />
              <span>Upload MP3 / WAV</span>
            </button>

            {!isRecordingMic ? (
              <button
                type="button"
                onClick={startMicRecording}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5 text-rose-400" />
                <span>
                  {speechSupported ? 'Record & Transcribe' : 'Record Voice'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopMicRecording}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-3 h-3" />
                <span className="font-mono">Stop ({micSeconds}s)</span>
              </button>
            )}
          </div>
        </div>

        {audioError && (
          <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {audioError}
          </div>
        )}
        {micError && (
          <div className="px-3 py-2 rounded-lg bg-amber-950/50 border border-amber-500/30 text-xs text-amber-200">
            {micError}
          </div>
        )}
      </section>

      {/* Honest Audio Transcription Notice when uploading MP3/WAV */}
      {audioTrack && audioSourceKind === 'upload' && !storyText.trim() && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200 leading-relaxed">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong>Transcription Unavailable for Pre-recorded Files:</strong>{' '}
            This free offline browser engine cannot auto-transcribe uploaded MP3/WAV files. Please paste your story script in <strong>Option A</strong> above and click <em>Analyze Story &amp; Build Scenes</em> to match every visual event to your audio duration, or record live with your microphone.
          </div>
        </div>
      )}

      {/* Loaded Audio Player & Waveform */}
      {audioTrack && (
        <section className="p-3.5 rounded-xl bg-[#161B26] border border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                {audioTrack.fileName}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {formatTime(currentTime)} / {formatTime(audioTrack.duration)} ·{' '}
                {audioTrack.speechSegments.length} audio pauses
              </div>
            </div>

            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Play</span>
                </>
              )}
            </button>
          </div>

          <canvas
            ref={waveformCanvasRef}
            width={360}
            height={68}
            onClick={handleWaveformClick}
            className="w-full h-17 rounded-lg border border-white/10 cursor-pointer"
            title="Click anywhere on waveform to scrub preview"
          />
        </section>
      )}
    </div>
  );
};
