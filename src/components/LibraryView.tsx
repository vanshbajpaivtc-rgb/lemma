import React, { useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { SAMPLE_PROBLEMS, type SampleProblem } from '../data/stemContent';
import type { StemSubject } from '../types/tutor';
import { MathMarkdown } from './MathMarkdown';

interface LibraryViewProps {
  isLoading: boolean;
  onSelectProblem: (problem: SampleProblem) => void;
}

const FILTERS: Array<'All' | StemSubject> = ['All', 'Calculus', 'Physics', 'Chemistry'];

export const LibraryView: React.FC<LibraryViewProps> = ({ isLoading, onSelectProblem }) => {
  const [subjectFilter, setSubjectFilter] = useState<'All' | StemSubject>('All');
  const [query, setQuery] = useState('');

  const filtered = SAMPLE_PROBLEMS.filter((item) => {
    const matchesSubject = subjectFilter === 'All' || item.subject === subjectFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.topic.toLowerCase().includes(q) ||
      item.statement.toLowerCase().includes(q);
    return matchesSubject && matchesQuery;
  });

  return (
    <main className="min-h-[calc(100vh-60px)] bg-[#F8FAFC]">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10">
        <div className="mb-8">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Problem Library
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Curated calculus, physics, and chemistry exercises designed for step-by-step Socratic
            practice. Select any problem to launch a guided session immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSubjectFilter(f)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subjectFilter === f
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by topic or keyword..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/15"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
            No practice problems match your filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map((problem) => (
              <article
                key={problem.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                    <span className="font-medium text-slate-700">{problem.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{problem.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span>{problem.difficulty}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 mb-3">
                    {problem.title}
                  </h2>
                  <MathMarkdown content={problem.statement} compact />
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => onSelectProblem(problem)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0369A1] hover:bg-sky-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <span>Start guided walkthrough</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
