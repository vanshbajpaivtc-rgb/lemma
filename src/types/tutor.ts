export type StemSubject = 'Calculus' | 'Physics' | 'Chemistry';

export type SubjectSelection = 'Auto' | StemSubject;

export type ActionMode =
  | 'attempt'
  | 'gentler_hint'
  | 'why_concept'
  | 'reveal_step'
  | 'full_solution';

export type StepAssessment =
  | 'opening'
  | 'progressing'
  | 'correct_step'
  | 'misconception'
  | 'hint_given'
  | 'step_revealed'
  | 'solution_revealed'
  | 'solved';

export interface ImageAttachment {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  data: string; // raw base64 without data URL prefix
  previewUrl?: string; // data URL for UI rendering
  name?: string;
}

export interface RoadmapStep {
  id: string;
  title: string;
  objective: string;
  completed: boolean;
  summary?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'tutor';
  content: string;
  timestamp: number;
  imagePreviewUrl?: string;
  imageMimeType?: 'image/png' | 'image/jpeg' | 'image/webp';
  actionMode?: ActionMode;
  assessment?: StepAssessment;
  diagnosticNote?: string;
  conceptTip?: string;
  stepIndexAtTurn?: number;
  deepReasoningUsed?: boolean;
}

export interface TutorSession {
  id: string;
  createdAt: number;
  updatedAt: number;
  subject: StemSubject;
  topic: string;
  problemTitle: string;
  problemStatement: string;
  originalInputText: string;
  originalImageUrl?: string;
  steps: RoadmapStep[];
  currentStepIndex: number;
  solved: boolean;
  deepReasoning: boolean;
  scratchpad: string;
  messages: ChatMessage[];
}

export interface StartSessionRequest {
  problemText: string;
  subject: SubjectSelection;
  image?: {
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
    data: string;
  };
  deepReasoning: boolean;
}

export interface StartSessionResponse {
  subject: StemSubject;
  topic: string;
  problemTitle: string;
  problemStatement: string;
  steps: Array<{
    id: string;
    title: string;
    objective: string;
  }>;
  openingMessage: string;
  conceptTip: string;
}

export interface TutorReplyRequest {
  subject: StemSubject;
  topic: string;
  problemStatement: string;
  steps: RoadmapStep[];
  currentStepIndex: number;
  history: Array<{
    role: 'user' | 'model';
    text: string;
  }>;
  userMessage: string;
  userImage?: {
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
    data: string;
  };
  actionMode: ActionMode;
  deepReasoning: boolean;
}

export interface TutorReplyResponse {
  reply: string;
  stepAssessment: Exclude<StepAssessment, 'opening'>;
  completedStepIds: string[];
  nextStepIndex: number;
  stepSummary?: string;
  diagnosticNote?: string;
  conceptTip?: string;
  isSolved: boolean;
}
