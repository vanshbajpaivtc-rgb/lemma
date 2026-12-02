import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Brain,
  ImagePlus,
  Loader2,
  X,
} from 'lucide-react';
import { QUICK_MATH_SYMBOLS, SAMPLE_PROBLEMS, type SampleProblem } from '../data/stemContent';
import type { ImageAttachment, StemSubject, SubjectSelection } from '../types/tutor';
import { processImageFile } from '../utils/image';
import { MathMarkdown } from './MathMarkdown';

interface ProblemIntakeProps {
  isLoading: boolean;
  error: string | null;
  deepReasoning: boolean;
  onToggleDeepReasoning: (next: boolean) => void;
  onStartSession: (params: {
    problemText: string;
    subject: SubjectSelection;
    image?: ImageAttachment;
  }) => void;
}

const SUBJECT_OPTIONS: SubjectSelection[] = ['Auto', 'Calculus', 'Physics', 'Chemistry'];
const SAMPLE_FILTERS: Array<'All' | StemSubject> = ['All', 'Calculus', 'Physics', 'Chemistry'];

export const ProblemIntake: React.FC<ProblemIntakeProps> = ({
  isLoading,
  error,
  deepReasoning,
  onToggleDeepReasoning,
  onStartSession,
}) => {
  const [problemText, setProblemText] = useState('');
  const [subject, setSubject] = useState<SubjectSelection>('Auto');
  const [image, setImage] = useState<ImageAttachment | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [sampleFilter, setSampleFilter] = useState<'All' | StemSubject>('All');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleSamples =
    sampleFilter === 'All'
      ? SAMPLE_PROBLEMS
      : SAMPLE_PROBLEMS.filter((p) => p.subject === sampleFilter);

  const handleInsertSymbol = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setProblemText((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? problemText.length;
    const end = el.selectionEnd ?? problemText.length;
    const updated = problemText.slice(0, start) + snippet + problemText.slice(end);
    setProblemText(updated);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setLocalError(null);
    try {
      const processed = await processImageFile(file);
      setImage(processed);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to read image.');
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          await handleFileSelected(file);
          return;
        }
      }
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFileSelected(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!problemText.trim() && !image) {
      setLocalError('Enter a homework problem or attach a photo to begin.');
      return;
    }
    onStartSession({
      problemText: problemText.trim(),
      subject,
      image: image ?? undefined,
    });
  };

  const handlePickSample = (sample: SampleProblem) => {
    setLocalError(null);
    onStartSession({
      problemText: sample.statement,
      subject: sample.subject,
    });
  };

  const displayError = localError || error;
  const hasMathSyntax = problemText.includes('$') || problemText.includes('\\');

  return (
    <main className="drafting-surface min-h-[calc(100vh-60px)]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.9fr] gap-10 xl:gap-14 items-start">
          {/* Left Column: Focal Anchor Problem Composer */}
          <section aria-labelledby="intake-heading" className="min-w-0">
            <div className="mb-6">
              <p className="text-sm font-medium text-[#0369A1] mb-2">
                Calculus · Physics · Chemistry
              </p>
              <h1
                id="intake-heading"
                className="font-display text-3xl sm:text-[40px] font-semibold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance] max-w-xl"
              >
                Work through STEM problems one guided step at a time.
              </h1>
              <p className="mt-3 text-[15px] text-slate-600 leading-relaxed max-w-xl">
                Type an equation or upload a photo of handwritten homework. Lemma maps the
                conceptual steps and coaches you with Socratic questions without spoiling the
                answer.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              {/* Workspace Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div
                  role="group"
                  aria-label="Subject"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                >
                  {SUBJECT_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSubject(opt)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        subject === opt
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={deepReasoning}
                  onClick={() => onToggleDeepReasoning(!deepReasoning)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    deepReasoning
                      ? 'bg-sky-50 border-sky-200 text-[#0369A1]'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                  title="Enables extended multi-step mathematical verification before responding"
                >
                  <Brain className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Deep Reasoning: {deepReasoning ? 'On' : 'Standard'}</span>
                </button>
              </div>

              {/* Problem Textarea */}
              <div className="mt-4">
                <label htmlFor="problem-input" className="sr-only">
                  Homework problem statement
                </label>
                <textarea
                  ref={textareaRef}
                  id="problem-input"
                  value={problemText}
                  onChange={(e) => setProblemText(e.target.value)}
                  onPaste={handlePaste}
                  rows={5}
                  disabled={isLoading}
                  placeholder="Type or paste a calculus, physics, or chemistry problem... (Supports LaTeX like $\int x e^{2x} dx$ and Ctrl+V image paste)"
                  className="w-full resize-y min-h-[124px] rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/15 transition-colors"
                />

                {/* Quick Math Symbol Bar */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-500 mr-1">Insert:</span>
                  {QUICK_MATH_SYMBOLS.map((sym) => (
                    <button
                      key={sym.label}
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleInsertSymbol(sym.insert)}
                      title={sym.title}
                      className="px-2 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {sym.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Math Preview */}
              {hasMathSyntax && problemText.trim() && (
                <div className="mt-4 pt-3.5 border-t border-slate-100">
                  <div className="text-xs font-medium text-slate-500 mb-1.5">
                    Formatted preview
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3.5 py-2.5">
                    <MathMarkdown content={problemText} compact />
                  </div>
                </div>
              )}

              {/* Image Upload Dropzone */}
              <div className="mt-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void handleFileSelected(file);
                    e.target.value = '';
                  }}
                />

                {!image ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={`rounded-lg border border-dashed px-4 py-3.5 transition-colors flex flex-wrap items-center justify-between gap-3 ${
                      isDragging
                        ? 'border-[#0284C7] bg-sky-50/70'
                        : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ImagePlus className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                      <div className="text-xs sm:text-sm text-slate-600">
                        <span className="font-medium text-slate-800">Upload a photo</span> of
                        handwritten work or drop a textbook screenshot (PNG, JPG, WebP)
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Choose Image
                    </button>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={image.previewUrl}
                        alt="Uploaded homework preview"
                        className="w-14 h-14 rounded-md object-cover border border-slate-200 bg-white shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {image.name || 'Attached homework image'}
                        </div>
                        <div className="text-xs text-slate-500">
                          Ready for equation transcription
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setImage(null)}
                      disabled={isLoading}
                      aria-label="Remove attached image"
                      className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Error Feedback */}
              {displayError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
                  <span>{displayError}</span>
                </div>
              )}

              {/* Submit Row */}
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-slate-500">
                  No spoilers — Lemma guides you step by step and verifies each line.
                </p>
                <button
                  type="submit"
                  disabled={isLoading || (!problemText.trim() && !image)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0369A1] hover:bg-[#075985] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Mapping study steps...</span>
                    </>
                  ) : (
                    <>
                      <span>Start Guided Session</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* Right Column: Curated Sample Problems */}
          <aside aria-labelledby="samples-heading" className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2
                id="samples-heading"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Try a Practice Problem
              </h2>
              <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                {SAMPLE_FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSampleFilter(f)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      sampleFilter === f
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {visibleSamples.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  disabled={isLoading}
                  onClick={() => handlePickSample(sample)}
                  className="w-full text-left p-4 sm:p-5 hover:bg-slate-50/90 transition-colors group cursor-pointer disabled:opacity-60 first:rounded-t-xl last:rounded-b-xl focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0284C7]"
                >
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{sample.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sample.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sample.difficulty}</span>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 text-slate-400 group-hover:text-[#0369A1] group-hover:translate-x-0.5 transition-all shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="font-display text-[15px] font-semibold text-slate-900 mb-2">
                    {sample.title}
                  </div>
                  <div className="text-slate-600 pointer-events-none">
                    <MathMarkdown content={sample.statement} compact />
                  </div>
                </button>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
};
