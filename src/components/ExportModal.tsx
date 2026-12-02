import {
  CheckCircle2,
  Download,
  Film,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import type { ExportProgressState, VideoResolution } from '../types/studio';
import {
  formatFileSize,
  shareOrSaveVideoMobile,
  triggerVideoDownload,
} from '../utils/videoExporter';

interface ExportModalProps {
  exportState: ExportProgressState;
  resolution: VideoResolution;
  hasAudioTrack: boolean;
  monitorAudio: boolean;
  onToggleMonitor: () => void;
  onCancel: () => void;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  exportState,
  resolution,
  hasAudioTrack,
  monitorAudio,
  onToggleMonitor,
  onCancel,
  onClose,
}) => {
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  if (exportState.status === 'idle') return null;

  const pct = Math.min(100, Math.round(exportState.progress * 100));
  const downloadFileName = `3d-cartoon-story.${exportState.extension}`;

  const handleDownloadClick = () => {
    if (exportState.videoBlob) {
      triggerVideoDownload(exportState.videoBlob, downloadFileName);
      setDownloadNote(
        'Download started. On mobile, check your Downloads folder or tap Share / Save Video.'
      );
    } else if (exportState.videoUrl) {
      const a = document.createElement('a');
      a.href = exportState.videoUrl;
      a.download = downloadFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleShareSave = async () => {
    if (!exportState.videoBlob) return;
    const res = await shareOrSaveVideoMobile(
      exportState.videoBlob,
      downloadFileName
    );
    if (res === 'unsupported') {
      setDownloadNote(
        'System Share is not available in this browser — use Download Video above.'
      );
    } else if (res === 'shared') {
      setDownloadNote('Video sent to your device Save / Share sheet.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#131822] border border-white/15 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Film className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-semibold text-slate-100">
              {exportState.status === 'recording'
                ? 'Rendering 3D Cartoon Video'
                : exportState.status === 'completed'
                  ? 'Video Ready'
                  : 'Video Generation Error'}
            </h2>
          </div>

          {exportState.status !== 'recording' && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {exportState.status === 'recording' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-300 leading-relaxed">
                Recording 3D WebGL scene sequence{' '}
                {hasAudioTrack ? 'synchronized with your voice audio' : 'from your story scenes'}{' '}
                at{' '}
                <span className="font-mono text-slate-100">
                  {resolution.width}×{resolution.height}
                </span>{' '}
                ({exportState.extension.toUpperCase()}). Please keep this window open until rendering finishes.
              </p>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-amber-400 font-semibold">{pct}%</span>
                  <span className="text-slate-400">
                    {exportState.elapsedSec.toFixed(1)}s /{' '}
                    {exportState.totalSec.toFixed(1)}s
                  </span>
                </div>
                <div className="h-3 rounded-full bg-[#0B0E14] border border-white/10 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-[width] duration-150"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                {hasAudioTrack ? (
                  <button
                    type="button"
                    onClick={onToggleMonitor}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A202E] text-xs text-slate-300 hover:text-white cursor-pointer"
                  >
                    {monitorAudio ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                        <span>Audio Monitor On</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                        <span>Audio Monitor Muted</span>
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-xs text-slate-400">
                    Visual Story Export
                  </span>
                )}

                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  Cancel Render
                </button>
              </div>
            </div>
          )}

          {exportState.status === 'completed' && exportState.videoUrl && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Animated 3D video generated ({exportState.extension.toUpperCase()} ·{' '}
                  {resolution.width}×{resolution.height} ·{' '}
                  {exportState.totalSec.toFixed(1)}s ·{' '}
                  {formatFileSize(exportState.fileSizeBytes)})
                </span>
              </div>

              <div className="rounded-xl overflow-hidden bg-black border border-white/10 flex items-center justify-center max-h-[380px]">
                <video
                  controls
                  playsInline
                  autoPlay
                  src={exportState.videoUrl}
                  className="max-h-[380px] w-full object-contain"
                />
              </div>

              {downloadNote && (
                <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                  {downloadNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  Back to Editor
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {typeof navigator !== 'undefined' && 'share' in navigator && (
                    <button
                      type="button"
                      onClick={handleShareSave}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#1A202E] hover:bg-slate-700 border border-white/10 text-xs font-medium text-slate-100 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>Save / Share Video</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleDownloadClick}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Video ({exportState.extension.toUpperCase()})</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {exportState.status === 'error' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-sm text-rose-200">
                {exportState.errorMessage || 'Failed to render video in this browser.'}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
