import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileCheck2,
  HelpCircle,
  ImagePlus,
  Lightbulb,
  Loader2,
  Maximize2,
  Send,
  X,
} from 'lucide-react';
import { QUICK_MATH_SYMBOLS, SUBJECT_REFERENCES } from '../data/stemContent';
import type {
  ActionMode,
  ChatMessage,
  ImageAttachment,
  StepAssessment,
  TutorSession,
} from '../types/tutor';
import { processImageFile } from '../utils/image';
import { MathMarkdown } from './MathMarkdown';

interface TutorWorkspaceProps {
  session: TutorSession;
  isSending: boolean;
  error: string | null;
  onSendTurn: (params: {
    userMessage: string;
    actionMode: ActionMode;
    userImage?: ImageAttachment;
  }) => void;
  onToggleDeepReasoning: (next: boolean) => void;
  onUpdateScratchpad: (value: string) => void;
  onNewProblem: () => void;
}

function getAssessmentMeta(assessment?: StepAssessment, diagnosticNote?: string) {
  switch (assessment) {
    case 'correct_step':
      return {
        label: diagnosticNote || 'Step verified',
        icon: CheckCircle2,
        className: 'text-emerald-700',
      };
    case 'misconception':
      return {
        label: diagnosticNote || 'Check this step',
        icon: AlertCircle,
        className: 'text-amber-700',
      };
    case 'hint_given':
      return {
        label: 'Focused hint',
        icon: Lightbulb,
        className: 'text-[#0369A1]',
      };
    case 'step_revealed':
      return {
        label: 'Step walkthrough',
        icon: BookOpen,
        className: 'text-slate-700',
      };
    case 'solution_revealed':
      return {
        label: diagnosticNote || 'Full worked solution',
        icon: FileCheck2,
        className: 'text-[#0369A1]',
      };
    case 'solved':
      return {
        label: diagnosticNote || 'Problem solved',
        icon: CheckCircle2,
        className: 'text-emerald-700',
      };
    default:
      return null;
  }
}

function exportSessionMarkdown(session: TutorSession) {
  const lines: string[] = [
    `# ${session.problemTitle}`,
    '',
    `**Subject:** ${session.subject} · **Topic:** ${session.topic}`,
    '',
    '## Problem Statement',
    '',
    session.problemStatement,
    '',
    '## Guided Steps',
    '',
    ...session.steps.map((step, idx) => {
      const status = step.completed ? '[x]' : '[ ]';
      const summary = step.summary ? ` — ${step.summary}` : '';
      return `${idx + 1}. ${status} **${step.title}**${summary}`;
    }),
    '',
    '## Socratic Walkthrough',
    '',
    ...session.messages.flatMap((msg) => {
      const speaker = msg.role === 'tutor' ? '### Lemma (Tutor)' : '### Student';
      return [speaker, '', msg.content, ''];
    }),
  ];

  if (session.scratchpad.trim()) {
    lines.push('## Scratchpad Notes', '', session.scratchpad.trim(), '');
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = session.problemTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${slug || 'lemma-study-notes'}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const TutorWorkspace: React.FC<TutorWorkspaceProps> = ({
  session,
  isSending,
  error,
  onSendTurn,
  onToggleDeepReasoning,
  onUpdateScratchpad,
  onNewProblem,
}) => {
  const [replyText, setReplyText] = useState('');
  const [attachedImage, setAttachedImage] = useState<ImageAttachment | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showSymbols, setShowSymbols] = useState(false);
  const [confirmReveal, setConfirmReveal] = useState(false);
  const [confirmFullSolution, setConfirmFullSolution] = useState(false);
  const [studyTab, setStudyTab] = useState<'scratchpad' | 'formulas'>('scratchpad');
  const [expandedTips, setExpandedTips] = useState<Record<string, boolean>>({});
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const completedCount = session.steps.filter((s) => s.completed).length;
  const activeStep = session.steps[session.currentStepIndex] ?? session.steps[0];
  const subjectFormulas = SUBJECT_REFERENCES[session.subject] ?? SUBJECT_REFERENCES.Calculus;

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [session.messages.length, isSending]);

  useEffect(() => {
    setConfirmReveal(false);
    setConfirmFullSolution(false);
  }, [session.currentStepIndex, session.id]);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage]);

  const insertIntoReply = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setReplyText((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? replyText.length;
    const end = el.selectionEnd ?? replyText.length;
    const next = replyText.slice(0, start) + snippet + replyText.slice(end);
    setReplyText(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleAttachFile = async (file: File | null | undefined) => {
    if (!file) return;
    setLocalError(null);
    try {
      const processed = await processImageFile(file);
      setAttachedImage(processed);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to attach image.');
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
          await handleAttachFile(file);
          return;
        }
      }
    }
  };

  const handleSubmitAttempt = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isSending) return;
    setLocalError(null);

    if (!replyText.trim() && !attachedImage) {
      setLocalError('Write your attempt or attach a photo of your step.');
      return;
    }

    onSendTurn({
      userMessage: replyText.trim(),
      actionMode: 'attempt',
      userImage: attachedImage ?? undefined,
    });
    setReplyText('');
    setAttachedImage(null);
    setConfirmReveal(false);
    setConfirmFullSolution(false);
  };

  const handleQuickAction = (mode: Exclude<ActionMode, 'attempt'>, label: string) => {
    if (isSending) return;
    setLocalError(null);
    setConfirmReveal(false);
    setConfirmFullSolution(false);
    onSendTurn({
      userMessage: label,
      actionMode: mode,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmitAttempt();
    }
  };

  const toggleConceptTip = (msgId: string) => {
    setExpandedTips((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const displayError = localError || error;

  return (
    <main className="min-h-[calc(100vh-60px)] bg-[#F8FAFC]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-5 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[370px_1fr] xl:grid-cols-[410px_1fr] gap-6 items-start">
          {/* Left Rail: Problem Anchor, Guided Roadmap & Study Deck */}
          <aside className="space-y-5 min-w-0 lg:sticky lg:top-[76px]">
            {/* Problem Statement Panel */}
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                <span className="font-medium text-[#0369A1]">{session.subject}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{session.topic}</span>
              </div>
              <h1 className="font-display text-lg font-semibold text-slate-900 leading-snug mb-3">
                {session.problemTitle}
              </h1>
              <MathMarkdown content={session.problemStatement} compact />

              {session.originalImageUrl && (
                <div className="mt-4 pt-3.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        src: session.originalImageUrl!,
                        alt: 'Uploaded homework problem',
                      })
                    }
                    className="group w-full flex items-center gap-3 p-2 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50/70 transition-colors text-left cursor-pointer"
                  >
                    <img
                      src={session.originalImageUrl}
                      alt="Uploaded homework problem thumbnail"
                      className="w-12 h-12 rounded object-cover border border-slate-200 bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-slate-800">
                        Uploaded problem photo
                      </div>
                      <div className="text-xs text-slate-500">Click to inspect full size</div>
                    </div>
                    <Maximize2
                      className="w-4 h-4 text-slate-400 group-hover:text-slate-700 shrink-0 mr-1"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              )}
            </section>

            {/* Guided Step Roadmap */}
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Guided Roadmap
                </h2>
                <span className="font-mono tabular-nums text-xs text-slate-500">
                  {completedCount}/{session.steps.length} completed
                </span>
              </div>

              <ol className="space-y-2.5">
                {session.steps.map((step, idx) => {
                  const isCurrent = !session.solved && idx === session.currentStepIndex;
                  const stepNum = String(idx + 1).padStart(2, '0');

                  return (
                    <li
                      key={step.id}
                      className={`rounded-lg border px-3.5 py-2.5 transition-colors ${
                        isCurrent
                          ? 'bg-sky-50/60 border-sky-200'
                          : step.completed
                            ? 'bg-slate-50/60 border-slate-200/80'
                            : 'bg-white border-slate-100'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`font-mono tabular-nums text-xs font-medium mt-0.5 shrink-0 ${
                            step.completed
                              ? 'text-emerald-700'
                              : isCurrent
                                ? 'text-[#0369A1]'
                                : 'text-slate-400'
                          }`}
                        >
                          {stepNum}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-sm font-medium leading-snug ${
                                step.completed
                                  ? 'text-slate-700'
                                  : isCurrent
                                    ? 'text-slate-900'
                                    : 'text-slate-500'
                              }`}
                            >
                              {step.title}
                            </span>
                            {step.completed && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Done</span>
                              </span>
                            )}
                          </div>
                          {isCurrent && (
                            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                              {step.objective}
                            </p>
                          )}
                          {step.completed && step.summary && (
                            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                              {step.summary}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Study Tools: Scratchpad & Subject Formula Sheet */}
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setStudyTab('scratchpad')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      studyTab === 'scratchpad'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Scratchpad
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudyTab('formulas')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      studyTab === 'formulas'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {session.subject} Formulas
                  </button>
                </div>
              </div>

              {studyTab === 'scratchpad' ? (
                <div>
                  <label htmlFor="session-scratchpad" className="sr-only">
                    Working scratchpad
                  </label>
                  <textarea
                    id="session-scratchpad"
                    value={session.scratchpad}
                    onChange={(e) => onUpdateScratchpad(e.target.value)}
                    rows={5}
                    placeholder="Jot down intermediate algebra, unit conversions, or substitutions here..."
                    className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-xs font-mono text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/15"
                  />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {subjectFormulas.map((item) => (
                    <li
                      key={item.label}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-700 mb-0.5">
                          {item.label}
                        </div>
                        <MathMarkdown content={item.formula} compact />
                      </div>
                      <button
                        type="button"
                        onClick={() => insertIntoReply(item.formula)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-[#0369A1] hover:bg-sky-50 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title="Insert formula into your reply"
                      >
                        Use
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>

          {/* Right Main Stage: Multi-Turn Socratic Conversation */}
          <section
            aria-label="Socratic tutoring conversation"
            className="bg-white border border-slate-200 rounded-xl flex flex-col min-w-0 lg:h-[calc(100vh-104px)]"
          >
            {/* Workspace Sub-Toolbar */}
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="min-w-0 flex items-center gap-2 text-sm">
                {session.solved ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>All steps completed</span>
                  </span>
                ) : (
                  <>
                    <span className="font-mono tabular-nums text-xs font-medium text-[#0369A1] shrink-0">
                      Step {session.currentStepIndex + 1} of {session.steps.length}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      /
                    </span>
                    <span className="font-medium text-slate-800 truncate">
                      {activeStep?.title}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={session.deepReasoning}
                  onClick={() => onToggleDeepReasoning(!session.deepReasoning)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    session.deepReasoning
                      ? 'bg-sky-50 border-sky-200 text-[#0369A1]'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                  title="Toggle high-depth reasoning for checking tricky algebra, signs, and proofs"
                >
                  <Brain className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Deep Reasoning: {session.deepReasoning ? 'On' : 'Standard'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => exportSessionMarkdown(session)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Export Notes</span>
                </button>
              </div>
            </div>

            {/* Scrollable Multi-Turn Thread */}
            <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6 min-h-[380px]">
              {session.messages.map((msg: ChatMessage) => {
                const isTutor = msg.role === 'tutor';
                const assessmentMeta = isTutor
                  ? getAssessmentMeta(msg.assessment, msg.diagnosticNote)
                  : null;
                const AssessmentIcon = assessmentMeta?.icon;
                const isTipExpanded = Boolean(expandedTips[msg.id]);

                if (isTutor) {
                  return (
                    <article key={msg.id} className="max-w-[74ch]">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
                        <span className="font-display font-semibold text-slate-900 text-sm">
                          Lemma
                        </span>
                        {typeof msg.stepIndexAtTurn === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Step {msg.stepIndexAtTurn + 1}
                            </span>
                          </>
                        )}
                        {assessmentMeta && AssessmentIcon && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${assessmentMeta.className}`}
                            >
                              <AssessmentIcon className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{assessmentMeta.label}</span>
                            </span>
                          </>
                        )}
                      </div>

                      <div className="text-slate-800">
                        <MathMarkdown content={msg.content} />
                      </div>

                      {msg.conceptTip && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => toggleConceptTip(msg.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0369A1] hover:text-[#075985] transition-colors cursor-pointer"
                          >
                            <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isTipExpanded ? 'Hide concept note' : 'Concept note'}</span>
                            {isTipExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>

                          {isTipExpanded && (
                            <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-700">
                              <MathMarkdown content={msg.conceptTip} compact />
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                }

                return (
                  <article key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] sm:max-w-[75%] rounded-xl bg-slate-100/90 border border-slate-200/80 px-4 py-3">
                      <div className="flex items-center justify-between gap-3 text-xs text-slate-500 mb-1.5">
                        <span className="font-medium text-slate-700">Your work</span>
                        {msg.actionMode && msg.actionMode !== 'attempt' && (
                          <span>
                            {msg.actionMode === 'gentler_hint'
                              ? 'Requested hint'
                              : msg.actionMode === 'why_concept'
                                ? 'Concept check'
                                : msg.actionMode === 'full_solution'
                                  ? 'Requested full solution'
                                  : 'Step walkthrough'}
                          </span>
                        )}
                      </div>

                      {msg.imagePreviewUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              src: msg.imagePreviewUrl!,
                              alt: 'Student handwritten work',
                            })
                          }
                          className="mb-2.5 block rounded-lg overflow-hidden border border-slate-200 bg-white cursor-pointer"
                        >
                          <img
                            src={msg.imagePreviewUrl}
                            alt="Attached student step work"
                            className="max-h-48 w-auto object-contain"
                          />
                        </button>
                      )}

                      {msg.content && <MathMarkdown content={msg.content} compact />}
                    </div>
                  </article>
                );
              })}

              {isSending && (
                <div className="flex items-center gap-2.5 text-sm text-slate-600 pt-1">
                  <Loader2
                    className="w-4 h-4 animate-spin text-[#0369A1] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {session.deepReasoning
                      ? 'Checking your step with deep reasoning...'
                      : 'Reviewing your step...'}
                  </span>
                </div>
              )}

              <div ref={threadEndRef} />
            </div>

            {/* Bottom Composer & Socratic Actions */}
            <div className="border-t border-slate-200 px-5 py-4 bg-slate-50/50 rounded-b-xl shrink-0">
              {displayError && (
                <div
                  role="alert"
                  className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs sm:text-sm text-red-800"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
                  <span>{displayError}</span>
                </div>
              )}

              {/* Guided Socratic Action Controls */}
              {!session.solved ? (
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() =>
                      handleQuickAction(
                        'gentler_hint',
                        'Could you give me a smaller, gentler hint for this step?'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-[#0369A1]" aria-hidden="true" />
                    <span>Gentler hint</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() =>
                      handleQuickAction(
                        'why_concept',
                        'Why does this principle or formula apply to this step?'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>Why does this apply?</span>
                  </button>

                  {!confirmReveal ? (
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={() => {
                        setConfirmFullSolution(false);
                        setConfirmReveal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:border-amber-300 hover:text-amber-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Walk me through this step</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() =>
                          handleQuickAction(
                            'reveal_step',
                            'I am stuck on this step. Please walk me through only the current step without spoiling later steps.'
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Confirm step walkthrough
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReveal(false)}
                        className="px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {!confirmFullSolution ? (
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={() => {
                        setConfirmReveal(false);
                        setConfirmFullSolution(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:border-slate-400 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Show full solution</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() =>
                          handleQuickAction(
                            'full_solution',
                            'I am unable to solve this problem right now. Please show me the complete step-by-step solution and final answer.'
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Confirm full solution
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmFullSolution(false)}
                        className="px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs sm:text-sm text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>
                      Problem solved. Ask a follow-up concept question or start a new problem.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onNewProblem}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Next Problem
                  </button>
                </div>
              )}

              {/* Optional Collapsible Symbol Toolbar */}
              {showSymbols && (
                <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                  {QUICK_MATH_SYMBOLS.map((sym) => (
                    <button
                      key={sym.label}
                      type="button"
                      disabled={isSending}
                      onClick={() => insertIntoReply(sym.insert)}
                      title={sym.title}
                      className="px-2 py-1 text-xs font-mono text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                    >
                      {sym.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Attached Image Preview */}
              {attachedImage && (
                <div className="mb-2.5 inline-flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2">
                  <img
                    src={attachedImage.previewUrl}
                    alt="Attached step work preview"
                    className="w-10 h-10 rounded object-cover border border-slate-200"
                  />
                  <span className="text-xs text-slate-700 max-w-[180px] truncate">
                    {attachedImage.name || 'Handwritten step'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachedImage(null)}
                    aria-label="Remove attached step image"
                    className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Reply Form */}
              <form onSubmit={handleSubmitAttempt} className="space-y-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void handleAttachFile(file);
                    e.target.value = '';
                  }}
                />

                <div className="flex items-end gap-2.5">
                  <div className="flex-1 min-w-0">
                    <label htmlFor="student-reply-input" className="sr-only">
                      Your step attempt or question
                    </label>
                    <textarea
                      ref={textareaRef}
                      id="student-reply-input"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      onPaste={handlePaste}
                      rows={2}
                      disabled={isSending}
                      placeholder={
                        session.solved
                          ? 'Ask a follow-up conceptual question...'
                          : 'Share your work for this step, or paste a photo of your scratch work...'
                      }
                      className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/15"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSending || (!replyText.trim() && !attachedImage)}
                    className="inline-flex items-center justify-center gap-1.5 h-[44px] px-4 text-sm font-semibold text-white bg-[#0369A1] hover:bg-[#075985] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Send</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Upload work photo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowSymbols((v) => !v)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      {showSymbols ? 'Hide symbols' : 'Math symbols'}
                    </button>
                  </div>

                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    Enter to send · Shift+Enter for new line
                  </span>
                </div>
              </form>
            </div>
          </section>
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.alt}
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[90vh] bg-white rounded-xl p-3 border border-slate-200 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close image preview"
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.alt}
              className="max-h-[82vh] w-auto object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </main>
  );
};
