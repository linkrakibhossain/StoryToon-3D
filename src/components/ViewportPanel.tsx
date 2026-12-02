import { Camera, Pause, Play, RotateCcw, Sun } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { ANIMATION_META, ENVIRONMENT_META } from '../data/presets';
import { StageEngine } from '../three/stageEngine';
import type {
  AnimationAction,
  AudioTrackData,
  CameraAngle,
  CharacterConfig,
  EnvironmentId,
  SceneBlock,
  TimeOfDay,
  VideoResolution,
} from '../types/studio';

interface ViewportPanelProps {
  activeCast: CharacterConfig[];
  scenes: SceneBlock[];
  activeSceneIndex: number;
  audioTrack: AudioTrackData | null;
  storyboardTotalDuration: number;
  isPlaying: boolean;
  currentTime: number;
  resolution: VideoResolution;
  previewAction: AnimationAction;
  previewEnv: EnvironmentId;
  previewTimeOfDay: TimeOfDay;
  previewCamera: CameraAngle;
  onEngineReady: (engine: StageEngine | null) => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSelectPreviewAction: (action: AnimationAction) => void;
  onSelectPreviewEnv: (env: EnvironmentId) => void;
  onSelectPreviewTimeOfDay: (tod: TimeOfDay) => void;
  onSelectPreviewCamera: (cam: CameraAngle) => void;
  onTimeSync: (time: number, sceneIndex: number) => void;
}

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const ViewportPanel: React.FC<ViewportPanelProps> = ({
  activeCast,
  scenes,
  activeSceneIndex,
  audioTrack,
  storyboardTotalDuration,
  isPlaying,
  currentTime,
  resolution,
  previewAction,
  previewEnv,
  previewTimeOfDay,
  previewCamera,
  onEngineReady,
  onTogglePlay,
  onSeek,
  onSelectPreviewAction,
  onSelectPreviewEnv,
  onSelectPreviewTimeOfDay,
  onSelectPreviewCamera,
  onTimeSync,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<StageEngine | null>(null);
  const onTimeSyncRef = useRef(onTimeSync);
  onTimeSyncRef.current = onTimeSync;
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new StageEngine(el, {
      onTimeUpdate: (time, idx) => {
        onTimeSyncRef.current(time, idx);
      },
      onContextLostChange: (lost) => {
        setContextLost(lost);
      },
    });
    engineRef.current = engine;
    onEngineReady(engine);

    const observer = new ResizeObserver(() => {
      engine.resizeToContainer();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      onEngineReady(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, [onEngineReady]);

  useEffect(() => {
    engineRef.current?.setCharacters(activeCast);
  }, [activeCast]);

  useEffect(() => {
    engineRef.current?.setScenes(scenes);
  }, [scenes]);

  useEffect(() => {
    engineRef.current?.setManualPreview(
      previewAction,
      previewCamera,
      previewEnv,
      previewTimeOfDay
    );
  }, [previewAction, previewCamera, previewEnv, previewTimeOfDay]);

  useEffect(() => {
    engineRef.current?.setPlaybackState(isPlaying, currentTime);
  }, [isPlaying, currentTime]);

  const aspectRatio = resolution.width / Math.max(1, resolution.height);
  const isPortrait = aspectRatio < 0.9;
  const effectiveDuration = audioTrack?.duration || storyboardTotalDuration;
  const activeScene = scenes[activeSceneIndex];

  return (
    <div className="order-1 lg:order-2 flex-1 min-w-0 flex flex-col bg-[#0B0E14] p-3 sm:p-4 lg:p-5 gap-3 sm:gap-4 overflow-hidden">
      {/* Top Stage Info Line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-slate-100">3D Cartoon Stage</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">
            {activeCast.map((c) => c.name.split(/[\s(]+/)[0]).join(', ')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">
            {resolution.width}×{resolution.height}
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
          <span>Drag stage to orbit · Pinch or scroll to zoom</span>
        </div>
      </div>

      {/* Centered Aspect-Matched 3D Canvas Frame */}
      <div className="h-[34vh] min-h-[220px] sm:h-[40vh] lg:h-auto lg:flex-1 lg:min-h-[340px] flex items-center justify-center bg-[#080A0F] rounded-2xl border border-white/10 p-2 sm:p-3 overflow-hidden relative">
        <div
          ref={mountRef}
          style={{
            aspectRatio: `${resolution.width} / ${resolution.height}`,
            width: isPortrait ? 'auto' : '100%',
            height: isPortrait ? '100%' : 'auto',
            maxWidth: '100%',
            maxHeight: '100%',
          }}
          className="rounded-xl overflow-hidden shadow-2xl border border-white/10 bg-[#7DD3FC]"
        />

        {contextLost && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0E14]/90 p-4 text-center gap-2">
            <div className="text-sm font-semibold text-slate-100">
              Restoring 3D Stage Graphics...
            </div>
            <p className="text-xs text-slate-400 max-w-xs">
              Mobile graphics memory was paused while in the background. It will resume automatically.
            </p>
          </div>
        )}
      </div>

      {/* Stage Controls & Live Storyboard Dock */}
      <div className="rounded-xl bg-[#131822] border border-white/10 p-2.5 sm:p-3 space-y-2.5 shrink-0">
        {/* Active Scene Caption Strip */}
        {activeScene && (
          <div className="px-2.5 py-2 rounded-lg bg-[#0B0E14] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-100 truncate max-w-full sm:max-w-[70%]">
              {activeScene.subtitleText
                ? `"${activeScene.subtitleText}"`
                : activeScene.whatIsHappening}
            </div>
            <div className="text-[11px] text-amber-300/90 capitalize shrink-0">
              {activeScene.environment.replace('_', ' ')} · {activeScene.timeOfDay} ·{' '}
              {activeScene.weather}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={effectiveDuration <= 0}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                effectiveDuration > 0
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
              title={
                effectiveDuration > 0
                  ? 'Play story scenes and 3D animation'
                  : 'Write a story or upload audio to play'
              }
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause Story</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Play Story</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSeek(0)}
              disabled={effectiveDuration <= 0}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#1A202E] text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
              title="Restart from 0:00"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <div className="text-xs font-mono text-slate-300 pl-1">
              {fmt(currentTime)} / {fmt(effectiveDuration)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              value={previewEnv}
              onChange={(e) =>
                onSelectPreviewEnv(e.target.value as EnvironmentId)
              }
              aria-label="Preview Environment"
              className="flex-1 sm:flex-none min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-200 cursor-pointer"
            >
              {ENVIRONMENT_META.map((env) => (
                <option key={env.id} value={env.id}>
                  World: {env.label}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1 min-h-[38px] px-2 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10">
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <select
                value={previewTimeOfDay}
                onChange={(e) =>
                  onSelectPreviewTimeOfDay(e.target.value as TimeOfDay)
                }
                aria-label="Time of Day"
                className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="day" className="bg-[#0B0E14]">
                  Day
                </option>
                <option value="sunset" className="bg-[#0B0E14]">
                  Sunset
                </option>
                <option value="night" className="bg-[#0B0E14]">
                  Night
                </option>
              </select>
            </div>

            <select
              value={previewAction}
              onChange={(e) =>
                onSelectPreviewAction(e.target.value as AnimationAction)
              }
              aria-label="Preview Animation"
              className="flex-1 sm:flex-none min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-200 cursor-pointer"
            >
              {ANIMATION_META.map((act) => (
                <option key={act.id} value={act.id}>
                  Action: {act.label}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1 min-h-[38px] px-2 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10">
              <Camera className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={previewCamera}
                onChange={(e) =>
                  onSelectPreviewCamera(e.target.value as CameraAngle)
                }
                aria-label="Camera Angle"
                className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="medium_stage" className="bg-[#0B0E14]">
                  Medium Shot
                </option>
                <option value="wide_establishing" className="bg-[#0B0E14]">
                  Wide Shot
                </option>
                <option value="close_focus" className="bg-[#0B0E14]">
                  Close Focus
                </option>
                <option value="sky_gaze" className="bg-[#0B0E14]">
                  Sky / Moon Gaze
                </option>
                <option value="tracking_pan" className="bg-[#0B0E14]">
                  Tracking Pan
                </option>
                <option value="low_hero" className="bg-[#0B0E14]">
                  Hero Angle
                </option>
                <option value="slow_orbit" className="bg-[#0B0E14]">
                  Slow Orbit
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Visual Scene Ribbon */}
        {scenes.length > 0 && (
          <div className="flex items-stretch gap-1.5 overflow-x-auto pb-0.5">
            {scenes.map((sc, idx) => {
              const duration = Math.max(0.5, sc.endTime - sc.startTime);
              const total = Math.max(1, effectiveDuration);
              const widthPct = Math.max(12, (duration / total) * 100);
              const isActive = idx === activeSceneIndex;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSeek(sc.startTime)}
                  style={{ flexBasis: `${widthPct}%` }}
                  className={`min-w-[118px] px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-amber-500/18 border-amber-500 text-amber-200'
                      : 'bg-[#1A202E] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                    <span className="truncate">{sc.title}</span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {duration.toFixed(1)}s
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate capitalize">
                    {sc.environment.replace('_', ' ')} · {sc.primaryAction.replace('_', ' ')}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
