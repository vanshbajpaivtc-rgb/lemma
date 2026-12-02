import React from 'react';
import { ArrowRight, CheckCircle2, Clock, Trash2 } from 'lucide-react';
import type { TutorSession } from '../types/tutor';

interface HistoryViewProps {
  sessions: TutorSession[];
  activeSessionId: string | null;
  onResumeSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onStartNew: () => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  sessions,
  activeSessionId,
  onResumeSession,
  onDeleteSession,
  onStartNew,
}) => {
  return (
    <main className="min-h-[calc(100vh-60px)] bg-[#F8FAFC]">
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
              Saved Sessions
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Pick up any homework problem right where you left off. Sessions are saved locally in
              your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNew}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0369A1] hover:bg-[#075985] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start New Problem
          </button>
        </div>

        {sessions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              No saved tutoring sessions yet
            </h2>
            <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
              Start a calculus, physics, or chemistry problem and your step roadmap, scratchpad,
              and Socratic conversation will appear here automatically.
            </p>
            <button
              type="button"
              onClick={onStartNew}
              className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              Open Problem Composer
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {sessions.map((session) => {
              const completedCount = session.steps.filter((s) => s.completed).length;
              const isCurrent = session.id === activeSessionId;

              return (
                <div
                  key={session.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
                      <span className="font-medium text-slate-700">{session.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{session.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {completedCount}/{session.steps.length} steps
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(session.updatedAt)}</span>
                      {session.solved ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Solved
                          </span>
                        </>
                      ) : (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-600">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            In progress
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-base font-semibold text-slate-900 truncate">
                      {session.problemTitle}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 line-clamp-1">
                      {session.originalInputText || session.problemStatement}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onResumeSession(session.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>{isCurrent ? 'Continue' : 'Resume'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={`Delete ${session.problemTitle}`}
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
};
