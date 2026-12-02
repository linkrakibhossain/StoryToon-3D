import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioStoryPanel } from './components/AudioStoryPanel';
import { CharacterPanel } from './components/CharacterPanel';
import { ExportModal } from './components/ExportModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TimelinePanel } from './components/TimelinePanel';
import { TopBar, type StudioTab } from './components/TopBar';
import { ViewportPanel } from './components/ViewportPanel';
import {
  PRESET_CHARACTERS,
  SAMPLE_STORIES,
  VIDEO_RESOLUTIONS,
} from './data/presets';
import type { StageEngine } from './three/stageEngine';
import type {
  AnimationAction,
  AudioTrackData,
  CameraAngle,
  CharacterConfig,
  EnvironmentId,
  ExportProgressState,
  SavedCastCombo,
  SceneBlock,
  TimeOfDay,
  VideoResolution,
} from './types/studio';
import { decodeAudioBlob, decodeAudioFile } from './utils/audioAnalyzer';
import {
  buildPredefinedFallbackTimeline,
  buildStoryboardFromStory,
  reanalyzeSingleScene,
} from './utils/storyAnalyzer';
import {
  detectSupportedVideoFormat,
  exportAnimatedVideo,
} from './utils/videoExporter';

const STORAGE_CUSTOM_CHARS_KEY = 'cartoon_animator_custom_chars_v1';
const STORAGE_SAVED_COMBOS_KEY = 'cartoon_animator_saved_combos_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('audio');
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window !== 'undefined') {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (!showSplash) return;
    const timer = window.setTimeout(() => setShowSplash(false), 450);
    return () => clearTimeout(timer);
  }, [showSplash]);

  // Character Library & Saved Combos (persisted in localStorage across devices)
  const [customChars, setCustomChars] = useState<CharacterConfig[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_CHARS_KEY);
      return raw ? (JSON.parse(raw) as CharacterConfig[]) : [];
    } catch {
      return [];
    }
  });

  const [savedCombos, setSavedCombos] = useState<SavedCastCombo[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_COMBOS_KEY);
      return raw ? (JSON.parse(raw) as SavedCastCombo[]) : [];
    } catch {
      return [];
    }
  });

  const library = [...PRESET_CHARACTERS, ...customChars];

  // Default Cast: Raja the Tiger & Tara the Tigress
  const [activeCast, setActiveCast] = useState<CharacterConfig[]>(() => [
    { ...PRESET_CHARACTERS[0] },
    { ...PRESET_CHARACTERS[1] },
  ]);

  // Audio & Story State
  const [audioTrack, setAudioTrack] = useState<AudioTrackData | null>(null);
  const [audioSourceKind, setAudioSourceKind] = useState<'upload' | 'mic' | null>(
    null
  );
  const [storyText, setStoryText] = useState(SAMPLE_STORIES[0].text);
  const [usedStoryKeywords, setUsedStoryKeywords] = useState(true);
  const [isDecodingAudio, setIsDecodingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Storyboard & Playback State (pre-seeded from first sample story so user sees real story-to-scene immediately)
  const [scenes, setScenes] = useState<SceneBlock[]>(() => {
    const initial = buildStoryboardFromStory(SAMPLE_STORIES[0].text, [
      PRESET_CHARACTERS[0],
      PRESET_CHARACTERS[1],
    ]);
    return initial.scenes;
  });
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [previewAction, setPreviewAction] =
    useState<AnimationAction>('waking_up');
  const [previewEnv, setPreviewEnv] = useState<EnvironmentId>('bedroom');
  const [previewTimeOfDay, setPreviewTimeOfDay] = useState<TimeOfDay>('day');
  const [previewCamera, setPreviewCamera] =
    useState<CameraAngle>('medium_stage');

  // Video Format & Export State
  const [resolution, setResolution] = useState<VideoResolution>(
    VIDEO_RESOLUTIONS[0]
  );
  const [monitorAudio, setMonitorAudio] = useState(false);
  const [exportState, setExportState] = useState<ExportProgressState>(() => {
    const fmt = detectSupportedVideoFormat();
    return {
      status: 'idle',
      progress: 0,
      elapsedSec: 0,
      totalSec: 0,
      mimeType: fmt.mimeType,
      extension: fmt.extension,
      videoUrl: null,
      videoBlob: null,
      fileSizeBytes: 0,
      errorMessage: null,
    };
  });

  const engineRef = useRef<StageEngine | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const storyClockStartRef = useRef<number>(0);

  const storyboardTotalDuration =
    scenes.length > 0 ? scenes[scenes.length - 1].endTime : 0;
  const effectiveTotalDuration = audioTrack?.duration || storyboardTotalDuration;
  const canGenerateVideo = Boolean(audioTrack) || scenes.length > 0;

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_CUSTOM_CHARS_KEY,
        JSON.stringify(customChars)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [customChars]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_SAVED_COMBOS_KEY,
        JSON.stringify(savedCombos)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [savedCombos]);

  useEffect(() => {
    const audioEl = new Audio();
    audioEl.preload = 'auto';
    audioElRef.current = audioEl;

    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      audioEl.currentTime = 0;
    };

    audioEl.addEventListener('ended', handleEnded);
    return () => {
      audioEl.removeEventListener('ended', handleEnded);
      audioEl.pause();
      audioElRef.current = null;
    };
  }, []);

  // Playback sync loop (supports both Audio playback AND Story-Only playback timer)
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;

    if (audioTrack && audioElRef.current) {
      const syncAudio = () => {
        if (audioElRef.current) {
          setCurrentTime(audioElRef.current.currentTime);
        }
        raf = requestAnimationFrame(syncAudio);
      };
      raf = requestAnimationFrame(syncAudio);
      return () => cancelAnimationFrame(raf);
    }

    // Story-only timer when no audio uploaded
    storyClockStartRef.current = performance.now() - currentTime * 1000;
    const syncStory = () => {
      const elapsed = (performance.now() - storyClockStartRef.current) / 1000;
      if (elapsed >= storyboardTotalDuration) {
        setIsPlaying(false);
        setCurrentTime(0);
        return;
      }
      setCurrentTime(elapsed);
      raf = requestAnimationFrame(syncStory);
    };
    raf = requestAnimationFrame(syncStory);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, audioTrack, storyboardTotalDuration]);

  const rebuildScenes = useCallback(
    (
      text: string,
      cast: CharacterConfig[],
      track: AudioTrackData | null
    ) => {
      const trimmed = text.trim();
      if (trimmed.length > 0) {
        const result = buildStoryboardFromStory(
          trimmed,
          cast,
          track?.duration,
          track?.speechSegments
        );
        setScenes(result.scenes);
        setUsedStoryKeywords(true);
        setActiveSceneIndex(0);
        if (result.scenes[0]) {
          setPreviewEnv(result.scenes[0].environment);
          setPreviewTimeOfDay(result.scenes[0].timeOfDay);
          setPreviewAction(result.scenes[0].primaryAction);
          setPreviewCamera(result.scenes[0].cameraAngle);
          engineRef.current?.setScenes(result.scenes);
          engineRef.current?.seekTime(result.scenes[0].startTime);
        }
        return;
      }

      if (track) {
        const fallback = buildPredefinedFallbackTimeline(
          track.duration,
          track.speechSegments,
          cast
        );
        setScenes(fallback);
        setUsedStoryKeywords(false);
        setActiveSceneIndex(0);
        if (fallback[0]) {
          setPreviewEnv(fallback[0].environment);
          setPreviewTimeOfDay(fallback[0].timeOfDay);
          setPreviewAction(fallback[0].primaryAction);
          setPreviewCamera(fallback[0].cameraAngle);
          engineRef.current?.setScenes(fallback);
          engineRef.current?.seekTime(0);
        }
      } else {
        setScenes([]);
        setUsedStoryKeywords(false);
      }
    },
    []
  );

  const applyNewAudioTrack = useCallback(
    (
      track: AudioTrackData,
      sourceKind: 'upload' | 'mic',
      overrideText?: string
    ) => {
      if (audioTrack?.objectUrl) {
        URL.revokeObjectURL(audioTrack.objectUrl);
      }
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.src = track.objectUrl;
        audioElRef.current.currentTime = 0;
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setAudioTrack(track);
      setAudioSourceKind(sourceKind);

      const nextText = overrideText !== undefined ? overrideText : storyText;
      if (overrideText !== undefined) {
        setStoryText(overrideText);
      }
      rebuildScenes(nextText, activeCast, track);
      setActiveTab('audio');
    },
    [audioTrack, activeCast, rebuildScenes, storyText]
  );

  const handleUploadFile = async (file: File) => {
    setAudioError(null);
    setIsDecodingAudio(true);
    try {
      const track = await decodeAudioFile(file);
      applyNewAudioTrack(track, 'upload');
    } catch {
      setAudioError(
        'Could not decode audio file. Please upload a valid MP3 or WAV voice recording.'
      );
    } finally {
      setIsDecodingAudio(false);
    }
  };

  const handleRecordBlob = async (blob: Blob, liveTranscript?: string) => {
    setAudioError(null);
    setIsDecodingAudio(true);
    try {
      const track = await decodeAudioBlob(blob, 'recorded-voice.webm');
      applyNewAudioTrack(track, 'mic', liveTranscript);
    } catch {
      setAudioError('Could not process microphone recording.');
    } finally {
      setIsDecodingAudio(false);
    }
  };

  const handleTogglePlay = () => {
    if (audioTrack && audioElRef.current) {
      const audioEl = audioElRef.current;
      if (isPlaying) {
        audioEl.pause();
        setIsPlaying(false);
      } else {
        audioEl.play().catch(() => {
          setAudioError('Audio playback was blocked. Click Play again.');
        });
        setIsPlaying(true);
      }
      return;
    }

    if (scenes.length > 0) {
      setIsPlaying((p) => !p);
    }
  };

  const handleSeek = (time: number) => {
    if (effectiveTotalDuration <= 0) return;
    const clamped = Math.max(0, Math.min(effectiveTotalDuration, time));
    setCurrentTime(clamped);
    if (audioElRef.current && audioTrack) {
      audioElRef.current.currentTime = clamped;
    }
    if (!audioTrack && isPlaying) {
      storyClockStartRef.current = performance.now() - clamped * 1000;
    }
    engineRef.current?.seekTime(clamped);
    const idx = scenes.findIndex(
      (s) => clamped >= s.startTime && clamped <= s.endTime
    );
    if (idx !== -1) {
      setActiveSceneIndex(idx);
      const sc = scenes[idx];
      setPreviewEnv(sc.environment);
      setPreviewTimeOfDay(sc.timeOfDay);
      setPreviewAction(sc.primaryAction);
      setPreviewCamera(sc.cameraAngle);
    }
  };

  const handleGenerateVideo = async () => {
    if (!canGenerateVideo || !engineRef.current) return;
    if (isPlaying && audioElRef.current) {
      audioElRef.current.pause();
    }
    setIsPlaying(false);

    if (exportState.videoUrl) {
      URL.revokeObjectURL(exportState.videoUrl);
    }

    const totalSec = Math.max(1.5, effectiveTotalDuration);
    const abortController = new AbortController();
    exportAbortRef.current = abortController;
    const fmt = detectSupportedVideoFormat();

    setExportState({
      status: 'recording',
      progress: 0,
      elapsedSec: 0,
      totalSec,
      mimeType: fmt.mimeType,
      extension: fmt.extension,
      videoUrl: null,
      videoBlob: null,
      fileSizeBytes: 0,
      errorMessage: null,
    });

    try {
      const { blob, format } = await exportAnimatedVideo(
        engineRef.current,
        audioTrack?.audioBuffer ?? null,
        totalSec,
        resolution,
        {
          signal: abortController.signal,
          monitorAudio,
          onProgress: (elapsedSec, duration) => {
            setExportState((prev) => ({
              ...prev,
              elapsedSec,
              totalSec: duration,
              progress: duration > 0 ? elapsedSec / duration : 0,
            }));
          },
        }
      );

      const url = URL.createObjectURL(blob);
      setExportState({
        status: 'completed',
        progress: 1,
        elapsedSec: totalSec,
        totalSec,
        mimeType: format.mimeType,
        extension: format.extension,
        videoUrl: url,
        videoBlob: blob,
        fileSizeBytes: blob.size,
        errorMessage: null,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Video generation failed.';
      if (abortController.signal.aborted) {
        setExportState((prev) => ({ ...prev, status: 'idle' }));
      } else {
        setExportState((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: msg,
        }));
      }
    }
  };

  const handleEngineReady = useCallback((engine: StageEngine | null) => {
    engineRef.current = engine;
  }, []);

  const handleTimeSync = useCallback((_time: number, sceneIdx: number) => {
    setActiveSceneIndex(sceneIdx);
  }, []);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0B0E14] text-slate-100 overflow-x-hidden lg:overflow-hidden">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        canGenerateVideo={canGenerateVideo}
        isExporting={exportState.status === 'recording'}
        onGenerateVideo={handleGenerateVideo}
      />

      {/* Main Studio Split Layout (Stage first on mobile/tablet, Left Workbench + Right Stage on desktop) */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Right Primary 3D Stage Viewport */}
        <ViewportPanel
          activeCast={activeCast}
          scenes={scenes}
          activeSceneIndex={activeSceneIndex}
          audioTrack={audioTrack}
          storyboardTotalDuration={storyboardTotalDuration}
          isPlaying={isPlaying}
          currentTime={currentTime}
          resolution={resolution}
          previewAction={previewAction}
          previewEnv={previewEnv}
          previewTimeOfDay={previewTimeOfDay}
          previewCamera={previewCamera}
          onEngineReady={handleEngineReady}
          onTogglePlay={handleTogglePlay}
          onSeek={handleSeek}
          onSelectPreviewAction={setPreviewAction}
          onSelectPreviewEnv={setPreviewEnv}
          onSelectPreviewTimeOfDay={setPreviewTimeOfDay}
          onSelectPreviewCamera={setPreviewCamera}
          onTimeSync={handleTimeSync}
        />

        {/* Mobile / Tablet tab switcher */}
        <div className="order-1 lg:hidden border-y border-white/10 bg-[#0F131C] px-3 py-2 flex gap-2 shrink-0">
          {(
            [
              { id: 'cast', label: 'Cast & Outfits' },
              { id: 'audio', label: 'Audio & Story' },
              { id: 'timeline', label: 'Scenes & Format' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 min-h-[40px] py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-[#161B26] text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Left Workbench Panel */}
        <aside className="order-2 lg:order-1 w-full lg:w-[410px] xl:w-[440px] shrink-0 lg:border-r border-white/10 bg-[#10141E] lg:overflow-y-auto p-4 lg:p-5">
          {activeTab === 'cast' && (
            <CharacterPanel
              library={library}
              activeCast={activeCast}
              savedCombos={savedCombos}
              onSetCast={(nextCast) => {
                setActiveCast(nextCast);
                if (storyText.trim() || audioTrack) {
                  rebuildScenes(storyText, nextCast, audioTrack);
                }
              }}
              onUpdateCastMember={(idx, updated) => {
                setActiveCast((prev) =>
                  prev.map((c, i) => (i === idx ? updated : c))
                );
              }}
              onAddToLibrary={(char) =>
                setCustomChars((prev) => [...prev, char])
              }
              onSaveCombo={(name) => {
                const combo: SavedCastCombo = {
                  id: `combo-${Date.now()}`,
                  name,
                  createdAt: Date.now(),
                  characters: activeCast.map((c) => ({ ...c })),
                };
                setSavedCombos((prev) => [combo, ...prev]);
              }}
              onLoadCombo={(combo) => {
                const loaded = combo.characters.map((c) => ({ ...c }));
                setActiveCast(loaded);
                if (storyText.trim() || audioTrack) {
                  rebuildScenes(storyText, loaded, audioTrack);
                }
              }}
              onDeleteCombo={(id) => {
                setSavedCombos((prev) => prev.filter((c) => c.id !== id));
              }}
            />
          )}

          {activeTab === 'audio' && (
            <AudioStoryPanel
              audioTrack={audioTrack}
              audioSourceKind={audioSourceKind}
              storyText={storyText}
              sceneCount={scenes.length}
              usedStoryKeywords={usedStoryKeywords}
              isPlaying={isPlaying}
              currentTime={currentTime}
              storyboardDuration={effectiveTotalDuration}
              isDecodingAudio={isDecodingAudio}
              audioError={audioError}
              onUploadFile={handleUploadFile}
              onRecordBlob={handleRecordBlob}
              onStoryTextChange={(txt) => {
                setStoryText(txt);
              }}
              onAnalyzeStory={(overrideText) => {
                const targetText =
                  overrideText !== undefined ? overrideText : storyText;
                rebuildScenes(targetText, activeCast, audioTrack);
                setActiveTab('timeline');
              }}
              onTogglePlay={handleTogglePlay}
              onSeek={handleSeek}
            />
          )}

          {activeTab === 'timeline' && (
            <TimelinePanel
              scenes={scenes}
              activeCast={activeCast}
              activeSceneIndex={activeSceneIndex}
              resolution={resolution}
              hasAudio={Boolean(audioTrack)}
              canGenerateVideo={canGenerateVideo}
              onUpdateScene={(idx, updated) => {
                setScenes((prev) => {
                  const next = prev.map((s, i) => (i === idx ? updated : s));
                  engineRef.current?.setScenes(next);
                  if (idx === activeSceneIndex) {
                    engineRef.current?.seekTime(updated.startTime);
                  }
                  return next;
                });
              }}
              onReanalyzeScene={(idx) => {
                setScenes((prev) => {
                  const next = prev.map((s, i) =>
                    i === idx ? reanalyzeSingleScene(s, activeCast) : s
                  );
                  engineRef.current?.setScenes(next);
                  if (next[idx]) {
                    engineRef.current?.seekTime(next[idx].startTime);
                  }
                  return next;
                });
              }}
              onSelectScene={(idx) => {
                setActiveSceneIndex(idx);
                if (scenes[idx]) {
                  handleSeek(scenes[idx].startTime);
                }
              }}
              onChangeResolution={setResolution}
              onGenerateVideo={handleGenerateVideo}
            />
          )}
        </aside>
      </main>

      <ExportModal
        exportState={exportState}
        resolution={resolution}
        hasAudioTrack={Boolean(audioTrack)}
        monitorAudio={monitorAudio}
        onToggleMonitor={() => setMonitorAudio((v) => !v)}
        onCancel={() => {
          exportAbortRef.current?.abort();
        }}
        onClose={() => {
          setExportState((prev) => ({ ...prev, status: 'idle' }));
        }}
      />

      <OfflineIndicator />

      {/* Branded Standalone Launch Splash Overlay */}
      {showSplash && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0E14] gap-4 transition-opacity duration-300"
        >
          <img
            src="/pwa-192x192.png"
            alt=""
            className="w-20 h-20 rounded-2xl shadow-2xl"
          />
          <div className="text-lg font-bold tracking-tight text-slate-100 font-display">
            3D Cartoon Voice Animator
          </div>
          <div className="text-xs text-slate-400">
            Loading 3D Cartoon Studio...
          </div>
        </div>
      )}
    </div>
  );
}
