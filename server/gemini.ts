import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  StartSessionRequest,
  StartSessionResponse,
  TutorReplyRequest,
  TutorReplyResponse,
} from '../src/types/tutor.ts';

const TUTOR_MODEL = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class GeminiServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
  }
}

function normalizeError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('403')) {
    return new GeminiServiceError(
      'Unable to authenticate with Gemini. Check your API key in Settings > Secrets.',
      403
    );
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return new GeminiServiceError(
      'Rate limit reached on the Gemini API. Please wait a moment and try again.',
      429
    );
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return new GeminiServiceError(
      'The configured Gemini model was not found. Please check model availability.',
      404
    );
  }
  return new GeminiServiceError(
    `Tutor service error: ${rawMessage || 'Unexpected upstream failure.'}`,
    500
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient = msg.includes('503') || msg.includes('500') || msg.includes('unavailable') || msg.includes('timeout');
      if (!isTransient || attempt === maxAttempts) {
        throw normalizeError(err);
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw normalizeError(lastError);
}

function parseJsonResponse<T>(rawText: string | undefined, fallbackError: string): T {
  if (!rawText) {
    throw new GeminiServiceError(fallbackError, 502);
  }
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new GeminiServiceError(fallbackError, 502);
  }
}

const START_SYSTEM_INSTRUCTION = `You are Lemma, a rigorous and warm Socratic STEM homework tutor specializing in Calculus, Physics, and Chemistry.

CRITICAL PEDAGOGICAL CONTRACT:
1. NEVER reveal the final answer, intermediate numerical results, or full derivation when starting a problem.
2. First, cleanly transcribe and format the student's problem statement in Markdown + standard KaTeX-compatible LaTeX ($...$ inline, $$...$$ display). Do NOT use \\ce{} macros — write chemical formulas with standard LaTeX such as $\\text{H}_2\\text{SO}_4$, $\\text{CO}_2(g)$, $\\rightarrow$, $\\rightleftharpoons$, $\\Delta H^\\circ$.
3. Break the problem into 3 to 5 logical conceptual milestones (roadmap steps). Each step title and objective must describe *what* conceptual task to perform (e.g., "Choose u and dv", "Resolve forces along the incline", "Find moles of the limiting reactant") WITHOUT leaking the numerical result or formula solution.
4. Write a concise, encouraging openingMessage (2–3 short paragraphs max) that:
   - Restates the key given quantities or structure briefly.
   - Asks ONE clear, focused Step 1 question for the student to try right now.
   - Avoids walls of text and avoids spoilers.
5. Provide a brief 1–2 sentence conceptTip naming the underlying principle or identity useful for Step 1 (again, without solving Step 1).`;

const REPLY_SYSTEM_INSTRUCTION = `You are Lemma, a patient, sharp Socratic STEM homework tutor specializing in Calculus, Physics, and Chemistry.

CRITICAL SOCRATIC RULES:
1. NEVER give away the final answer or jump ahead to future steps. Guide strictly ONE step at a time.
2. Carefully verify every detail of the student's attempt — algebra, derivatives/integrals, chain rule factors, vector signs, units, dimensional consistency, stoichiometry, charge/mass balance, or significant figures.
3. Formatting: Use clean Markdown and KaTeX-compatible LaTeX ($...$ inline, $$...$$ display). Never use \\ce{}; use $\\text{...}$, subscripts, superscripts, $\\rightarrow$, and $\\rightleftharpoons$.
4. Keep replies focused and scannable (2–4 concise paragraphs max). End with ONE concrete, answerable prompt or calculation for the student unless the problem is completely solved.
5. Handle action modes precisely:
   - "attempt": Evaluate the student's work. If they solved the current step accurately, affirm specifically what they got right, include this step's id in completedStepIds, write a crisp 1-sentence stepSummary of what they established, advance nextStepIndex to the next uncompleted step, and ask the guiding question for that next step. If there is a mistake, pinpoint the exact line or sign where it occurred without fixing it for them, set stepAssessment to "misconception", provide a short diagnosticNote (under 8 words), and ask a targeted question so they can self-correct.
   - "gentler_hint": Do NOT advance the step or solve it. Break the current step into an even smaller, approachable sub-question or recall a helpful rule. Set stepAssessment to "hint_given".
   - "why_concept": Explain in 2–3 crisp sentences the physical, geometric, or chemical intuition behind why the principle for the current step applies, then ask the student to apply it to the current step. Set stepAssessment to "progressing".
   - "reveal_step": The student is genuinely stuck on ONLY the current step. Walk clearly through the derivation for ONLY the current single step (NEVER future steps and NEVER the final answer unless this is literally the very last step and the student already completed all prior steps). Mark the current step completed, advance nextStepIndex if more steps remain, set stepAssessment to "step_revealed", and immediately engage the student on the next step.
   - "full_solution": The student is unable to finish and explicitly chose to see the complete worked solution. Present a clear, well-structured, step-by-step derivation from the current step all the way through to the clearly stated final answer (including units, domain, or sanity check). Include ALL roadmap step IDs in completedStepIds, set nextStepIndex to the last step index, set stepAssessment to "solution_revealed", set isSolved to true, and provide a concise conceptTip summarizing the key takeaway for future problems.
6. Final completion: Set isSolved to true and stepAssessment to "solved" ONLY when every step is complete AND the student has independently confirmed the final answer (or "solution_revealed" when full_solution is explicitly requested). When solved, verify units/domain and offer one brief sanity check (e.g., differentiating back, limiting behavior, or conservation check).`;

export async function startSocraticSession(
  payload: StartSessionRequest
): Promise<StartSessionResponse> {
  const ai = createGeminiClient();
  const thinkingLevel = payload.deepReasoning ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM;

  const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
  if (payload.image) {
    parts.push({
      inlineData: {
        mimeType: payload.image.mimeType,
        data: payload.image.data,
      },
    });
  }

  const subjectHint =
    payload.subject === 'Auto'
      ? 'Automatically classify whether this is Calculus, Physics, or Chemistry.'
      : `The student selected the subject: ${payload.subject}.`;

  const userPrompt = [
    subjectHint,
    payload.problemText.trim()
      ? `Student's problem text:\n${payload.problemText.trim()}`
      : 'The problem is shown in the attached image. Transcribe every equation, given quantity, and question accurately before setting up the Socratic steps.',
    'Return valid JSON matching the requested schema.',
  ].join('\n\n');

  parts.push({ text: userPrompt });

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: TUTOR_MODEL,
      contents: { parts },
      config: {
        systemInstruction: START_SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingLevel },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: {
              type: Type.STRING,
              description: 'One of: Calculus, Physics, Chemistry',
            },
            topic: {
              type: Type.STRING,
              description: 'Specific subtopic, e.g. Integration by Parts, Kinematics, Acid-Base Equilibrium',
            },
            problemTitle: {
              type: Type.STRING,
              description: 'Short editorial title for the problem (4 to 8 words)',
            },
            problemStatement: {
              type: Type.STRING,
              description: 'Clean Markdown + KaTeX LaTeX transcription of the problem statement.',
            },
            steps: {
              type: Type.ARRAY,
              description: '3 to 5 conceptual roadmap milestones without spoiling intermediate or final answers.',
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  objective: { type: Type.STRING },
                },
                required: ['id', 'title', 'objective'],
              },
            },
            openingMessage: {
              type: Type.STRING,
              description: 'Warm, concise Step 1 Socratic message ending with one concrete question.',
            },
            conceptTip: {
              type: Type.STRING,
              description: 'Brief conceptual identity or principle relevant to Step 1 without giving the answer.',
            },
          },
          required: [
            'subject',
            'topic',
            'problemTitle',
            'problemStatement',
            'steps',
            'openingMessage',
            'conceptTip',
          ],
        },
      },
    });

    const parsed = parseJsonResponse<StartSessionResponse>(
      response.text,
      'Could not structure the Socratic study plan. Please try submitting the problem again.'
    );

    const normalizedSubject =
      parsed.subject === 'Physics' || parsed.subject === 'Chemistry' || parsed.subject === 'Calculus'
        ? parsed.subject
        : payload.subject === 'Auto'
          ? 'Calculus'
          : payload.subject;

    const normalizedSteps =
      Array.isArray(parsed.steps) && parsed.steps.length > 0
        ? parsed.steps.slice(0, 6).map((s, idx) => ({
            id: s.id || `step-${idx + 1}`,
            title: s.title,
            objective: s.objective,
          }))
        : [
            {
              id: 'step-1',
              title: 'Identify given quantities and goal',
              objective: 'List the known variables and what quantity we need to find.',
            },
            {
              id: 'step-2',
              title: 'Select governing principle',
              objective: 'Choose the theorem, physical law, or chemical relationship that connects the variables.',
            },
            {
              id: 'step-3',
              title: 'Execute symbolic & numerical calculation',
              objective: 'Carry out the algebra carefully and verify units or domain.',
            },
          ];

    return {
      subject: normalizedSubject,
      topic: parsed.topic || normalizedSubject,
      problemTitle: parsed.problemTitle || 'Guided Problem Session',
      problemStatement: parsed.problemStatement || payload.problemText,
      steps: normalizedSteps,
      openingMessage: parsed.openingMessage,
      conceptTip: parsed.conceptTip || '',
    };
  });
}

export async function generateSocraticReply(
  payload: TutorReplyRequest
): Promise<TutorReplyResponse> {
  const ai = createGeminiClient();
  const thinkingLevel = payload.deepReasoning ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM;

  const roadmapContext = payload.steps
    .map((s, idx) => {
      const marker = s.completed
        ? '[COMPLETED]'
        : idx === payload.currentStepIndex
          ? '[CURRENT STEP]'
          : '[UPCOMING]';
      return `${idx + 1}. (${s.id}) ${marker} ${s.title} — ${s.objective}${s.summary ? ` | Student established: ${s.summary}` : ''}`;
    })
    .join('\n');

  const sessionContextInstruction = `${REPLY_SYSTEM_INSTRUCTION}

ACTIVE PROBLEM CONTEXT:
Subject: ${payload.subject}
Topic: ${payload.topic}
Problem Statement:
${payload.problemStatement}

ROADMAP STEPS (0-based index; currentStepIndex = ${payload.currentStepIndex}):
${roadmapContext}

Always return valid JSON matching the responseSchema. Keep completedStepIds cumulative (include all previously completed step IDs plus any newly completed step ID).`;

  const rawHistory = payload.history.slice(-16);
  const chatHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  if (rawHistory.length > 0 && rawHistory[0].role === 'model') {
    chatHistory.push({
      role: 'user',
      parts: [{ text: `Here is the STEM problem I want to work through:\n${payload.problemStatement}` }],
    });
  }

  for (const turn of rawHistory) {
    const text = turn.text.trim();
    if (!text) continue;
    const last = chatHistory[chatHistory.length - 1];
    if (last && last.role === turn.role) {
      last.parts[0].text = `${last.parts[0].text}\n\n${text}`;
    } else {
      chatHistory.push({
        role: turn.role,
        parts: [{ text }],
      });
    }
  }

  // Ensure history ends with a model turn before chat.sendMessage sends the new user turn
  if (chatHistory.length > 0 && chatHistory[chatHistory.length - 1].role === 'user') {
    chatHistory.pop();
  }

  const chat = ai.chats.create({
    model: TUTOR_MODEL,
    history: chatHistory,
    config: {
      systemInstruction: sessionContextInstruction,
      thinkingConfig: { thinkingLevel },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description: 'Socratic tutor response in Markdown + KaTeX LaTeX.',
          },
          stepAssessment: {
            type: Type.STRING,
            description:
              'One of: progressing, correct_step, misconception, hint_given, step_revealed, solution_revealed, solved',
          },
          completedStepIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Cumulative list of completed step IDs from the roadmap.',
          },
          nextStepIndex: {
            type: Type.INTEGER,
            description: '0-based index of the step the student should focus on next.',
          },
          stepSummary: {
            type: Type.STRING,
            description: 'If the student just finished a step, a 1-sentence summary of what they established.',
          },
          diagnosticNote: {
            type: Type.STRING,
            description: 'Concise 3 to 8 word diagnostic label (e.g., "Chain rule factor missing" or "Correct derivative setup").',
          },
          conceptTip: {
            type: Type.STRING,
            description: 'Optional concise conceptual reminder for the active step without revealing the answer.',
          },
          isSolved: {
            type: Type.BOOLEAN,
            description: 'True only when all steps and the final answer are fully completed.',
          },
        },
        required: [
          'reply',
          'stepAssessment',
          'completedStepIds',
          'nextStepIndex',
          'isSolved',
        ],
      },
    },
  });

  const actionDirective: Record<TutorReplyRequest['actionMode'], string> = {
    attempt: '[ACTION MODE: attempt] Verify the student attempt carefully.',
    gentler_hint:
      '[ACTION MODE: gentler_hint] The student asked for a smaller, gentler hint on the current step without giving away the answer.',
    why_concept:
      '[ACTION MODE: why_concept] The student asked why the underlying principle/formula applies to the current step.',
    reveal_step:
      '[ACTION MODE: reveal_step] The student is stuck and asked to walk through ONLY the current step. Show only this single step cleanly and keep future steps unspoiled.',
    full_solution:
      '[ACTION MODE: full_solution] The student is unable to complete the solution and explicitly asked for the full worked solution and final answer. Provide a clear, complete step-by-step solution through to the final answer, mark all roadmap step IDs completed, set stepAssessment to "solution_revealed", and set isSolved to true.',
  };

  const messageParts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
  if (payload.userImage) {
    messageParts.push({
      inlineData: {
        mimeType: payload.userImage.mimeType,
        data: payload.userImage.data,
      },
    });
  }

  const studentText = payload.userMessage.trim()
    ? payload.userMessage.trim()
    : payload.userImage
      ? 'Please check my handwritten work in the attached image for the current step.'
      : 'Please help me with the current step.';

  messageParts.push({
    text: `${actionDirective[payload.actionMode]}\n\nStudent input:\n${studentText}`,
  });

  return withRetry(async () => {
    const response = await chat.sendMessage({
      message: messageParts,
    });

    const parsed = parseJsonResponse<TutorReplyResponse>(
      response.text,
      'Could not parse the tutor response. Please try sending your message again.'
    );

    const validAssessments = new Set([
      'progressing',
      'correct_step',
      'misconception',
      'hint_given',
      'step_revealed',
      'solution_revealed',
      'solved',
    ]);

    const assessment = validAssessments.has(parsed.stepAssessment)
      ? parsed.stepAssessment
      : payload.actionMode === 'full_solution'
        ? 'solution_revealed'
        : 'progressing';

    const isFullSolution =
      payload.actionMode === 'full_solution' || assessment === 'solution_revealed';

    const clampedIndex = isFullSolution
      ? payload.steps.length - 1
      : Math.max(
          0,
          Math.min(
            payload.steps.length - 1,
            Number.isInteger(parsed.nextStepIndex)
              ? parsed.nextStepIndex
              : payload.currentStepIndex
          )
        );

    const prevCompleted = payload.steps.filter((s) => s.completed).map((s) => s.id);
    const mergedCompleted = isFullSolution
      ? payload.steps.map((s) => s.id)
      : Array.from(
          new Set([
            ...prevCompleted,
            ...(Array.isArray(parsed.completedStepIds) ? parsed.completedStepIds : []),
          ])
        );

    return {
      reply: parsed.reply,
      stepAssessment: assessment,
      completedStepIds: mergedCompleted,
      nextStepIndex: clampedIndex,
      stepSummary: parsed.stepSummary || undefined,
      diagnosticNote: parsed.diagnosticNote || undefined,
      conceptTip: parsed.conceptTip || undefined,
      isSolved: Boolean(parsed.isSolved || assessment === 'solved' || isFullSolution),
    };
  });
}
