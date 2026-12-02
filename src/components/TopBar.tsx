import React from 'react';

export type ActiveNav = 'workspace' | 'library' | 'history';

interface TopBarProps {
  activeNav: ActiveNav;
  hasActiveSession: boolean;
  historyCount: number;
  onNavigate: (nav: ActiveNav) => void;
  onNewProblem: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeNav,
  hasActiveSession,
  historyCount,
  onNavigate,
  onNewProblem,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0284C7] rounded-sm"
        >
          Lemma
        </button>

        <nav
          aria-label="Primary"
          className="flex items-center gap-6 sm:gap-8 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0284C7] ${
              activeNav === 'workspace'
                ? 'text-slate-900 after:content-[""] after:absolute after:left-0 after:right-0 after:-bottom-[18px] after:h-[2px] after:bg-[#0369A1]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {hasActiveSession ? 'Active Session' : 'Tutor'}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('library')}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0284C7] ${
              activeNav === 'library'
                ? 'text-slate-900 after:content-[""] after:absolute after:left-0 after:right-0 after:-bottom-[18px] after:h-[2px] after:bg-[#0369A1]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Problem Library
          </button>

          <button
            type="button"
            onClick={() => onNavigate('history')}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0284C7] ${
              activeNav === 'history'
                ? 'text-slate-900 after:content-[""] after:absolute after:left-0 after:right-0 after:-bottom-[18px] after:h-[2px] after:bg-[#0369A1]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Sessions</span>
            {historyCount > 0 && (
              <span className="ml-1.5 font-mono tabular-nums text-xs text-slate-400">
                ({historyCount})
              </span>
            )}
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onNewProblem}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
          >
            New Problem
          </button>
        </div>
      </div>
    </header>
  );
};
