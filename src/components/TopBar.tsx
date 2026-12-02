import { Film } from 'lucide-react';
import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';

export type StudioTab = 'cast' | 'audio' | 'timeline';

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  canGenerateVideo: boolean;
  isExporting: boolean;
  onGenerateVideo: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  canGenerateVideo,
  isExporting,
  onGenerateVideo,
}) => {
  const navTabs: Array<{ id: StudioTab; label: string }> = [
    { id: 'cast', label: 'Cast & Outfits' },
    { id: 'audio', label: 'Audio & Story' },
    { id: 'timeline', label: 'Scenes & Format' },
  ];

  return (
    <header className="h-14 shrink-0 border-b border-white/10 bg-[#0F131C] px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3 sm:gap-8">
      <div className="flex items-center gap-2.5 min-w-0">
        <img
          src="/pwa-192x192.png"
          alt=""
          className="w-7 h-7 rounded-md shrink-0"
        />
        <span className="text-sm sm:text-base lg:text-lg font-bold tracking-tight text-slate-100 truncate font-display">
          3D Cartoon Voice Animator
        </span>
      </div>

      <nav className="hidden md:flex items-center gap-6 shrink-0">
        {navTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'text-amber-400 border-amber-400'
                  : 'text-slate-400 border-transparent hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2 shrink-0">
        <PWAInstallButton />

        <button
          type="button"
          onClick={onGenerateVideo}
          disabled={!canGenerateVideo || isExporting}
          className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
            canGenerateVideo && !isExporting
              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
          title={
            canGenerateVideo
              ? 'Render 3D cartoon video matching your story & audio'
              : 'Write a story or upload audio first'
          }
        >
          <Film className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">
            {isExporting ? 'Generating...' : 'Generate Video'}
          </span>
          <span className="sm:hidden">
            {isExporting ? 'Wait...' : 'Generate'}
          </span>
        </button>
      </div>
    </header>
  );
};
