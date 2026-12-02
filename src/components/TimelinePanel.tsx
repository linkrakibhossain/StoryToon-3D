import {
  Film,
  Monitor,
  Play,
  RefreshCw,
  Sliders,
  Smartphone,
} from 'lucide-react';
import React from 'react';
import { ANIMATION_META, ENVIRONMENT_META } from '../data/presets';
import type {
  AnimationAction,
  CameraAngle,
  CharacterConfig,
  EnvironmentId,
  SceneBlock,
  TimeOfDay,
  TransitionType,
  VideoFormatPreset,
  VideoResolution,
  WeatherType,
} from '../types/studio';
import { detectSupportedVideoFormat } from '../utils/videoExporter';

interface TimelinePanelProps {
  scenes: SceneBlock[];
  activeCast: CharacterConfig[];
  activeSceneIndex: number;
  resolution: VideoResolution;
  hasAudio: boolean;
  canGenerateVideo: boolean;
  onUpdateScene: (index: number, updated: SceneBlock) => void;
  onReanalyzeScene: (index: number) => void;
  onSelectScene: (index: number) => void;
  onChangeResolution: (res: VideoResolution) => void;
  onGenerateVideo: () => void;
}

const CAMERA_OPTIONS: Array<{ value: CameraAngle; label: string }> = [
  { value: 'medium_stage', label: 'Medium Stage' },
  { value: 'wide_establishing', label: 'Wide Establishing' },
  { value: 'close_focus', label: 'Close Focus' },
  { value: 'sky_gaze', label: 'Sky / Moon Gaze' },
  { value: 'tracking_pan', label: 'Tracking Pan' },
  { value: 'low_hero', label: 'Hero Angle' },
  { value: 'slow_orbit', label: 'Slow Orbit' },
];

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  scenes,
  activeCast,
  activeSceneIndex,
  resolution,
  hasAudio,
  canGenerateVideo,
  onUpdateScene,
  onReanalyzeScene,
  onSelectScene,
  onChangeResolution,
  onGenerateVideo,
}) => {
  const supportedFormat = detectSupportedVideoFormat();

  const selectPreset = (preset: VideoFormatPreset) => {
    if (preset === '16:9') {
      onChangeResolution({
        preset: '16:9',
        width: 1280,
        height: 720,
        label: 'YouTube 16:9 (1280×720)',
      });
    } else if (preset === '9:16') {
      onChangeResolution({
        preset: '9:16',
        width: 720,
        height: 1280,
        label: 'Shorts 9:16 (720×1280)',
      });
    } else {
      onChangeResolution({
        preset: 'custom',
        width: resolution.width || 1080,
        height: resolution.height || 1080,
        label: 'Custom Resolution',
      });
    }
  };

  const toggleCastMember = (sceneIndex: number, slotIndex: number) => {
    const sc = scenes[sceneIndex];
    if (!sc) return;
    const current = new Set(sc.involvedSlotIndices);
    if (current.has(slotIndex)) {
      if (current.size > 1) {
        current.delete(slotIndex);
      }
    } else {
      current.add(slotIndex);
    }
    onUpdateScene(sceneIndex, {
      ...sc,
      involvedSlotIndices: Array.from(current).sort((a, b) => a - b),
    });
  };

  return (
    <div className="space-y-6">
      {/* Video Format & Resolution */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">
            Video Format &amp; Resolution
          </h2>
          <span className="text-xs text-slate-400 font-mono">
            {supportedFormat.extension.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => selectPreset('16:9')}
            className={`flex flex-col items-center gap-1.5 p-2.5 rounded-lg border text-center transition-colors cursor-pointer ${
              resolution.preset === '16:9'
                ? 'bg-amber-500/12 border-amber-500 text-amber-300'
                : 'bg-[#161B26] border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <Monitor className="w-4 h-4" />
            <span className="text-xs font-semibold">16:9</span>
            <span className="text-[10px] text-slate-400 font-mono">1280×720</span>
          </button>

          <button
            type="button"
            onClick={() => selectPreset('9:16')}
            className={`flex flex-col items-center gap-1.5 p-2.5 rounded-lg border text-center transition-colors cursor-pointer ${
              resolution.preset === '9:16'
                ? 'bg-amber-500/12 border-amber-500 text-amber-300'
                : 'bg-[#161B26] border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span className="text-xs font-semibold">Shorts 9:16</span>
            <span className="text-[10px] text-slate-400 font-mono">720×1280</span>
          </button>

          <button
            type="button"
            onClick={() => selectPreset('custom')}
            className={`flex flex-col items-center gap-1.5 p-2.5 rounded-lg border text-center transition-colors cursor-pointer ${
              resolution.preset === 'custom'
                ? 'bg-amber-500/12 border-amber-500 text-amber-300'
                : 'bg-[#161B26] border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span className="text-xs font-semibold">Custom</span>
            <span className="text-[10px] text-slate-400 font-mono">
              {resolution.width}×{resolution.height}
            </span>
          </button>
        </div>

        {resolution.preset === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-lg bg-[#161B26] border border-white/10">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">
                Width (px)
              </label>
              <input
                type="number"
                min={320}
                max={1920}
                step={2}
                value={resolution.width}
                onChange={(e) =>
                  onChangeResolution({
                    ...resolution,
                    width: Math.max(
                      320,
                      Math.min(1920, Number(e.target.value) || 720)
                    ),
                  })
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#0B0E14] border border-white/10 text-xs font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">
                Height (px)
              </label>
              <input
                type="number"
                min={320}
                max={1920}
                step={2}
                value={resolution.height}
                onChange={(e) =>
                  onChangeResolution({
                    ...resolution,
                    height: Math.max(
                      320,
                      Math.min(1920, Number(e.target.value) || 720)
                    ),
                  })
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#0B0E14] border border-white/10 text-xs font-mono text-slate-100"
              />
            </div>
          </div>
        )}

        <div className="text-[11px] text-slate-400">
          Browser export codec:{' '}
          <span className="text-slate-200">{supportedFormat.label}</span>
        </div>
      </section>

      {/* Storyboard Scene Sequence */}
      <section className="space-y-3 pt-3 border-t border-white/10">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">
            Story Sceneboard ({scenes.length})
          </h3>
          <span className="text-xs text-slate-400">
            {hasAudio
              ? 'Synced to audio'
              : scenes.length > 0
                ? 'Story timing'
                : 'Add story or audio'}
          </span>
        </div>

        {scenes.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#161B26] border border-white/10 text-xs text-slate-400 leading-relaxed">
            Write or paste a story (Option A) or upload MP3/WAV voice audio (Option B) in the Audio &amp; Story tab to generate visual scenes automatically.
          </div>
        ) : (
          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
            {scenes.map((sc, idx) => {
              const active = idx === activeSceneIndex;
              return (
                <div
                  key={sc.id}
                  onClick={() => onSelectScene(idx)}
                  className={`p-3 rounded-xl border space-y-2.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/10 border-amber-500/70'
                      : 'bg-[#161B26] border-white/10 hover:border-white/25'
                  }`}
                >
                  {/* Header Row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold text-slate-100">
                        {sc.title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {sc.startTime.toFixed(1)}s – {sc.endTime.toFixed(1)}s
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReanalyzeScene(idx);
                        }}
                        title="Re-analyze sentence into scene"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0B0E14] border border-white/10 text-[10px] text-slate-300 hover:text-amber-300 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Re-analyze</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectScene(idx);
                        }}
                        title="Preview this scene on 3D stage"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-500 text-slate-950 text-[10px] font-semibold hover:bg-amber-400 cursor-pointer"
                      >
                        <Play className="w-2.5 h-2.5" />
                        <span>Preview</span>
                      </button>
                    </div>
                  </div>

                  {/* Story Event Sentence & What is Happening */}
                  {sc.subtitleText ? (
                    <input
                      type="text"
                      value={sc.subtitleText}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onUpdateScene(idx, {
                          ...sc,
                          subtitleText: e.target.value,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B0E14] border border-white/10 text-[11px] text-slate-200 italic focus:outline-none focus:border-amber-500"
                    />
                  ) : null}

                  <div className="text-[11px] text-slate-400">
                    {sc.whatIsHappening}
                    {sc.propsNeeded.length > 0 && (
                      <span>
                        {' '}
                        · Props: {sc.propsNeeded.map((p) => p.replace('_', ' ')).join(', ')}
                      </span>
                    )}
                  </div>

                  {/* Scene Controls Grid */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">
                        Environment
                      </label>
                      <select
                        value={sc.environment}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateScene(idx, {
                            ...sc,
                            environment: e.target.value as EnvironmentId,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#0B0E14] border border-white/10 text-xs text-slate-100"
                      >
                        {ENVIRONMENT_META.map((env) => (
                          <option key={env.id} value={env.id}>
                            {env.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">
                        Camera Angle
                      </label>
                      <select
                        value={sc.cameraAngle}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateScene(idx, {
                            ...sc,
                            cameraAngle: e.target.value as CameraAngle,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#0B0E14] border border-white/10 text-xs text-slate-100"
                      >
                        {CAMERA_OPTIONS.map((cam) => (
                          <option key={cam.value} value={cam.value}>
                            {cam.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">
                        Time of Day
                      </label>
                      <select
                        value={sc.timeOfDay}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateScene(idx, {
                            ...sc,
                            timeOfDay: e.target.value as TimeOfDay,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#0B0E14] border border-white/10 text-xs text-slate-100"
                      >
                        <option value="day">Daytime</option>
                        <option value="sunset">Sunset / Evening</option>
                        <option value="night">Night (Moon &amp; Stars)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">
                        Weather
                      </label>
                      <select
                        value={sc.weather}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateScene(idx, {
                            ...sc,
                            weather: e.target.value as WeatherType,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#0B0E14] border border-white/10 text-xs text-slate-100"
                      >
                        <option value="clear">Clear Sky</option>
                        <option value="cloudy">Cloudy</option>
                        <option value="rainy">Rainy</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">
                        Lead Action
                      </label>
                      <select
                        value={sc.primaryAction}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateScene(idx, {
                            ...sc,
                            primaryAction: e.target.value as AnimationAction,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#0B0E14] border border-white/10 text-xs text-slate-100"
                      >
                        {ANIMATION_META.map((act) => (
                          <option key={act.id} value={act.id}>
                            {act.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">
                        Partner Action
                      </label>
                      <select
                        value={sc.secondaryAction}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateScene(idx, {
                            ...sc,
                            secondaryAction: e.target.value as AnimationAction,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#0B0E14] border border-white/10 text-xs text-slate-100"
                      >
                        {ANIMATION_META.map((act) => (
                          <option key={act.id} value={act.id}>
                            {act.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Involved Characters + Transition */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] text-slate-400 mr-1">Cast:</span>
                      {activeCast.map((char, cIdx) => {
                        const included = sc.involvedSlotIndices.includes(cIdx);
                        return (
                          <button
                            key={char.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCastMember(idx, cIdx);
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                              included
                                ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                                : 'bg-[#0B0E14] border-white/10 text-slate-500'
                            }`}
                          >
                            {char.name.split(/[\s(]+/)[0]}
                          </button>
                        );
                      })}
                    </div>

                    {idx > 0 && (
                      <select
                        value={sc.transition}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateScene(idx, {
                            ...sc,
                            transition: e.target.value as TransitionType,
                          })
                        }
                        aria-label="Scene Transition"
                        className="px-2 py-0.5 rounded bg-[#0B0E14] border border-white/10 text-[10px] text-slate-200"
                      >
                        <option value="dip_dark">Smooth Fade</option>
                        <option value="cut">Direct Cut</option>
                      </select>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="pt-2">
        <button
          type="button"
          onClick={onGenerateVideo}
          disabled={!canGenerateVideo}
          className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors ${
            canGenerateVideo
              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Film className="w-4 h-4" />
          <span>Generate Video</span>
        </button>
      </div>
    </div>
  );
};
