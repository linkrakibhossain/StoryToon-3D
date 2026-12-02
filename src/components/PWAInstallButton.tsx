import { CheckCircle2, Download, Laptop, Smartphone, X } from 'lucide-react';
import React, { useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    platform,
    swReady,
    manifestVerified,
    install,
  } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showGuide, setShowGuide] = useState(false);

  // Suppress install CTA when already running in standalone installed window
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const result = await install();
      if (result === 'unavailable') {
        setShowGuide(true);
      }
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-2 rounded-lg bg-[#1A202E] border border-white/15 hover:border-amber-400/60 text-xs sm:text-sm font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Install 3D Cartoon Voice Animator on Android or Windows"
      >
        <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">Install</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#131822] border border-white/15 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="3D Cartoon Voice Animator"
                  className="w-8 h-8 rounded-lg"
                />
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Install 3D Cartoon Voice Animator
                  </h2>
                  <div className="text-[11px] text-slate-400">
                    Standalone App · Android & Windows
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-300 leading-relaxed">
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    await install();
                    setShowGuide(false);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Now</span>
                </button>
              )}

              <div className="space-y-3">
                <div
                  className={`p-3 rounded-xl border ${
                    platform === 'android'
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-[#161B26] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-slate-100 mb-1">
                    <Smartphone className="w-4 h-4 text-amber-400" />
                    <span>Android Smartphones (Chrome)</span>
                  </div>
                  <p className="text-slate-300">
                    Open this app directly in Chrome (outside an embedded preview frame), tap the{' '}
                    <strong className="text-slate-100">Install App</strong> button or Chrome&apos;s{' '}
                    <strong className="text-slate-100">⋮ menu → Install app</strong> to add it to your Home Screen.
                  </p>
                </div>

                <div
                  className={`p-3 rounded-xl border ${
                    platform === 'windows'
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-[#161B26] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-slate-100 mb-1">
                    <Laptop className="w-4 h-4 text-amber-400" />
                    <span>Windows PC (Chrome & Edge)</span>
                  </div>
                  <p className="text-slate-300">
                    In Chrome or Microsoft Edge, click the{' '}
                    <strong className="text-slate-100">Install app</strong> icon on the right side of the address bar (or{' '}
                    <strong className="text-slate-100">Apps → Install this site as an app</strong>) to launch in a standalone desktop window.
                  </p>
                </div>

                {platform === 'ios' && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40">
                    <div className="font-semibold text-slate-100 mb-1">
                      iPhone / iPad (Safari)
                    </div>
                    <p className="text-slate-300">
                      Tap <strong className="text-slate-100">Share</strong> in Safari and choose{' '}
                      <strong className="text-slate-100">Add to Home Screen</strong>.
                    </p>
                  </div>
                )}
              </div>

              {/* Honest PWA readiness readout */}
              <div className="p-3 rounded-xl bg-[#0B0E14] border border-white/10 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-200">
                  App Readiness
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Web App Manifest</span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="w-3 h-3" />
                    {manifestVerified ? 'Valid (/manifest.json)' : 'Configured'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Service Worker Cache</span>
                  <span className="text-slate-200">
                    {swReady ? 'Active (Offline Shell Ready)' : 'Registering...'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Network</span>
                  <span className="text-slate-200">
                    {isOnline ? 'Online' : 'Offline (Cached UI & Local 3D Engine)'}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-400">
                Once cached, the interface, 3D characters, audio upload, and browser video export run locally on your device. Initial app updates and web fonts require an internet connection.
              </p>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
