import { useEffect, useState } from 'react';
import { HistoryView } from './components/HistoryView';
import { LibraryView } from './components/LibraryView';
import { ProblemIntake } from './components/ProblemIntake';
import { TopBar, type ActiveNav } from './components/TopBar';
import { TutorWorkspace } from './components/TutorWorkspace';
import type { SampleProblem } from './data/stemContent';
import { requestStartSession, requestTutorReply } from './services/tutorApi';
import type {
  ActionMode,
  ChatMessage,
  ImageAttachment,
  SubjectSelection,
  TutorSession,
} from './types/tutor';

const STORAGE_KEY = 'lemma_socratic_sessions_v1';

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadSavedSessions(): TutorSession[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TutorSession[]) : [];
  } catch {
    return [];
  }
}

function persistSessions(sessions: TutorSession[]) {
  try {
    // Strip oversized base64 previews from older sessions if localStorage nears quota
    const serialized = JSON.stringify(sessions.slice(0, 20));
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    try {
      const stripped = sessions.slice(0, 10).map((s) => ({
        ...s,
        originalImageUrl: undefined,
        messages: s.messages.map((m) => ({ ...m, imagePreviewUrl: undefined })),
      }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
}

export default function App() {
  const [sessions, setSessions] = useState<TutorSession[]>(() => loadSavedSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<ActiveNav>('workspace');
  const [defaultDeepReasoning, setDefaultDeepReasoning] = useState<boolean>(true);
  const [isStarting, setIsStarting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  useEffect(() => {
    persistSessions(sessions);
  }, [sessions]);

  const updateSession = (sessionId: string, updater: (prev: TutorSession) => TutorSession) => {
    setSessions((prev) =>
      prev
        .map((s) => (s.id === sessionId ? updater(s) : s))
        .sort((a, b) => b.updatedAt - a.updatedAt)
    );
  };

  const handleStartSession = async (params: {
    problemText: string;
    subject: SubjectSelection;
    image?: ImageAttachment;
  }) => {
    setError(null);
    setIsStarting(true);

    try {
      const result = await requestStartSession({
        problemText: params.problemText,
        subject: params.subject,
        image: params.image
          ? { mimeType: params.image.mimeType, data: params.image.data }
          : undefined,
        deepReasoning: defaultDeepReasoning,
      });

      const now = Date.now();
      const openingMsg: ChatMessage = {
        id: createId('msg'),
        role: 'tutor',
        content: result.openingMessage,
        timestamp: now,
        assessment: 'opening',
        conceptTip: result.conceptTip || undefined,
        stepIndexAtTurn: 0,
        deepReasoningUsed: defaultDeepReasoning,
      };

      const newSession: TutorSession = {
        id: createId('sess'),
        createdAt: now,
        updatedAt: now,
        subject: result.subject,
        topic: result.topic,
        problemTitle: result.problemTitle,
        problemStatement: result.problemStatement,
        originalInputText: params.problemText,
        originalImageUrl: params.image?.previewUrl,
        steps: result.steps.map((s) => ({
          id: s.id,
          title: s.title,
          objective: s.objective,
          completed: false,
        })),
        currentStepIndex: 0,
        solved: false,
        deepReasoning: defaultDeepReasoning,
        scratchpad: '',
        messages: [openingMsg],
      };

      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(newSession.id);
      setActiveNav('workspace');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start tutoring session.');
    } finally {
      setIsStarting(false);
    }
  };

  const handleSelectLibraryProblem = (problem: SampleProblem) => {
    setActiveNav('workspace');
    void handleStartSession({
      problemText: problem.statement,
      subject: problem.subject,
    });
  };

  const handleSendTurn = async (params: {
    userMessage: string;
    actionMode: ActionMode;
    userImage?: ImageAttachment;
  }) => {
    if (!activeSession) return;
    setError(null);

    const sessionId = activeSession.id;
    const turnTime = Date.now();
    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      content: params.userMessage,
      timestamp: turnTime,
      imagePreviewUrl: params.userImage?.previewUrl,
      imageMimeType: params.userImage?.mimeType,
      actionMode: params.actionMode,
    };

    // Snapshot conversation history prior to this turn for Gemini Chat API
    const historyForApi = activeSession.messages.map((m) => ({
      role: m.role === 'tutor' ? ('model' as const) : ('user' as const),
      text: m.content,
    }));

    updateSession(sessionId, (s) => ({
      ...s,
      updatedAt: turnTime,
      messages: [...s.messages, userMsg],
    }));

    setIsSending(true);

    try {
      const response = await requestTutorReply({
        subject: activeSession.subject,
        topic: activeSession.topic,
        problemStatement: activeSession.problemStatement,
        steps: activeSession.steps,
        currentStepIndex: activeSession.currentStepIndex,
        history: historyForApi,
        userMessage: params.userMessage,
        userImage: params.userImage
          ? { mimeType: params.userImage.mimeType, data: params.userImage.data }
          : undefined,
        actionMode: params.actionMode,
        deepReasoning: activeSession.deepReasoning,
      });

      const replyTime = Date.now();
      const completedSet = new Set(response.completedStepIds);

      updateSession(sessionId, (s) => {
        const updatedSteps = s.steps.map((step, idx) => {
          const isNowCompleted = step.completed || completedSet.has(step.id) || response.isSolved;
          const justCompleted = !step.completed && isNowCompleted && idx === s.currentStepIndex;
          return {
            ...step,
            completed: isNowCompleted,
            summary:
              justCompleted && response.stepSummary
                ? response.stepSummary
                : step.summary,
          };
        });

        const tutorMsg: ChatMessage = {
          id: createId('msg'),
          role: 'tutor',
          content: response.reply,
          timestamp: replyTime,
          assessment: response.stepAssessment,
          diagnosticNote: response.diagnosticNote,
          conceptTip: response.conceptTip,
          stepIndexAtTurn: s.currentStepIndex,
          deepReasoningUsed: s.deepReasoning,
        };

        return {
          ...s,
          updatedAt: replyTime,
          steps: updatedSteps,
          currentStepIndex: response.nextStepIndex,
          solved: response.isSolved,
          messages: [...s.messages, tutorMsg],
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach the tutor right now.');
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleSessionDeepReasoning = (next: boolean) => {
    setDefaultDeepReasoning(next);
    if (activeSession) {
      updateSession(activeSession.id, (s) => ({
        ...s,
        deepReasoning: next,
      }));
    }
  };

  const handleUpdateScratchpad = (value: string) => {
    if (!activeSession) return;
    updateSession(activeSession.id, (s) => ({
      ...s,
      scratchpad: value,
    }));
  };

  const handleNewProblem = () => {
    setError(null);
    setActiveSessionId(null);
    setActiveNav('workspace');
  };

  const handleResumeSession = (sessionId: string) => {
    setError(null);
    setActiveSessionId(sessionId);
    setActiveNav('workspace');
  };

  const handleDeleteSession = (sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (activeSessionId === sessionId) {
      setActiveSessionId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeNav={activeNav}
        hasActiveSession={Boolean(activeSession)}
        historyCount={sessions.length}
        onNavigate={(nav) => {
          setError(null);
          setActiveNav(nav);
        }}
        onNewProblem={handleNewProblem}
      />

      {activeNav === 'library' ? (
        <LibraryView
          isLoading={isStarting}
          onSelectProblem={handleSelectLibraryProblem}
        />
      ) : activeNav === 'history' ? (
        <HistoryView
          sessions={sessions}
          activeSessionId={activeSessionId}
          onResumeSession={handleResumeSession}
          onDeleteSession={handleDeleteSession}
          onStartNew={handleNewProblem}
        />
      ) : activeSession ? (
        <TutorWorkspace
          session={activeSession}
          isSending={isSending}
          error={error}
          onSendTurn={handleSendTurn}
          onToggleDeepReasoning={handleToggleSessionDeepReasoning}
          onUpdateScratchpad={handleUpdateScratchpad}
          onNewProblem={handleNewProblem}
        />
      ) : (
        <ProblemIntake
          isLoading={isStarting}
          error={error}
          deepReasoning={defaultDeepReasoning}
          onToggleDeepReasoning={setDefaultDeepReasoning}
          onStartSession={handleStartSession}
        />
      )}
    </div>
  );
}
