import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  GeminiServiceError,
  generateSocraticReply,
  startSocraticSession,
} from './server/gemini.ts';
import type {
  ActionMode,
  StartSessionRequest,
  SubjectSelection,
  TutorReplyRequest,
} from './src/types/tutor.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_SUBJECTS = new Set<SubjectSelection>(['Auto', 'Calculus', 'Physics', 'Chemistry']);
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_ACTIONS = new Set<ActionMode>([
  'attempt',
  'gentler_hint',
  'why_concept',
  'reveal_step',
  'full_solution',
]);

async function createServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/tutor/start', async (req, res) => {
    try {
      const body = req.body as Partial<StartSessionRequest>;
      const problemText = typeof body.problemText === 'string' ? body.problemText.trim() : '';
      const subject: SubjectSelection =
        body.subject && ALLOWED_SUBJECTS.has(body.subject) ? body.subject : 'Auto';
      const deepReasoning = body.deepReasoning !== false;

      let validatedImage: StartSessionRequest['image'] | undefined;
      if (body.image) {
        if (
          typeof body.image.data !== 'string' ||
          !body.image.data.length ||
          !ALLOWED_MIME_TYPES.has(body.image.mimeType)
        ) {
          res.status(400).json({ error: 'Unsupported image format. Please upload PNG, JPEG, or WebP.' });
          return;
        }
        validatedImage = {
          mimeType: body.image.mimeType,
          data: body.image.data,
        };
      }

      if (!problemText && !validatedImage) {
        res.status(400).json({ error: 'Please type a STEM problem or upload an image of your homework.' });
        return;
      }

      const result = await startSocraticSession({
        problemText,
        subject,
        image: validatedImage,
        deepReasoning,
      });

      res.json(result);
    } catch (err) {
      const status = err instanceof GeminiServiceError ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Unable to start tutoring session.';
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/tutor/reply', async (req, res) => {
    try {
      const body = req.body as Partial<TutorReplyRequest>;

      if (!body.problemStatement || !Array.isArray(body.steps) || body.steps.length === 0) {
        res.status(400).json({ error: 'Invalid session payload. Please start a fresh problem.' });
        return;
      }

      const actionMode: ActionMode =
        body.actionMode && ALLOWED_ACTIONS.has(body.actionMode) ? body.actionMode : 'attempt';

      const userMessage = typeof body.userMessage === 'string' ? body.userMessage.trim() : '';

      let validatedImage: TutorReplyRequest['userImage'] | undefined;
      if (body.userImage) {
        if (
          typeof body.userImage.data !== 'string' ||
          !body.userImage.data.length ||
          !ALLOWED_MIME_TYPES.has(body.userImage.mimeType)
        ) {
          res.status(400).json({ error: 'Unsupported image format. Please upload PNG, JPEG, or WebP.' });
          return;
        }
        validatedImage = {
          mimeType: body.userImage.mimeType,
          data: body.userImage.data,
        };
      }

      if (!userMessage && !validatedImage && actionMode === 'attempt') {
        res.status(400).json({ error: 'Write your step attempt or attach a photo of your work.' });
        return;
      }

      const result = await generateSocraticReply({
        subject:
          body.subject === 'Physics' || body.subject === 'Chemistry' || body.subject === 'Calculus'
            ? body.subject
            : 'Calculus',
        topic: typeof body.topic === 'string' ? body.topic : 'STEM Problem',
        problemStatement: body.problemStatement,
        steps: body.steps,
        currentStepIndex:
          typeof body.currentStepIndex === 'number' ? body.currentStepIndex : 0,
        history: Array.isArray(body.history) ? body.history : [],
        userMessage,
        userImage: validatedImage,
        actionMode,
        deepReasoning: body.deepReasoning !== false,
      });

      res.json(result);
    } catch (err) {
      const status = err instanceof GeminiServiceError ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Unable to evaluate your step.';
      res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function updateStyle(id, css) {
  let style = document.querySelector('style[data-vite-dev-id="' + id + '"]');
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
  }
  style.textContent = css;
}
export function removeStyle(id) {
  const style = document.querySelector('style[data-vite-dev-id="' + id + '"]');
  if (style) style.remove();
}
export function injectQuery(url) { return url; }
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build artifacts not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Lemma server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
